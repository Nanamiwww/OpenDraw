// node tools/gen_templates.mjs  — regenerates frontend/dist/js/templates.js
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const { GROUPS, KEYWORDS } = await import('./templates_def.mjs');
const { parseMolfile } = await import(pathToFileURL(path.join(root, 'frontend/dist/js/molfile.js')).href); // file URL: plain paths fail on Windows
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
const MACRO = new Set(['18-冠-6', '卟啉', '荧光素', '罗丹明 B']);
const NOFUSE = new Set(['金刚烷', '降冰片烷']);
// attach through the outermost bridgehead (1-adamantyl, "Ad") instead of atom 0,
// which RDKit draws inside the cage, so a linked atom would land on the drawing
const OUTER_BRIDGEHEAD = new Set(['金刚烷']);
// Textbook porphyrin layout: four regular pyrroles (N inward) on the square's sides,
// meso carbons on the diagonals, every bond length 1 and every angle 108–129°.
function porphyrinCoords(mol) {
  const nb = mol.atoms.map(() => []);
  for (const b of mol.bonds) { nb[b.a].push(b.b); nb[b.b].push(b.a); }
  const Ns = mol.atoms.map((_, i) => i).filter((i) => mol.atoms[i].el === 'N');
  if (Ns.length !== 4) return false;
  const info = new Map(); // alpha -> { n, beta, meso, other }
  for (const n of Ns) {
    const [a1, a2] = nb[n];
    for (const [a, o] of [[a1, a2], [a2, a1]]) {
      const rest = nb[a].filter((x) => x !== n);
      const beta = rest.find((x) => nb[x].some((z) => z !== a && nb[o].includes(z)));
      const meso = rest.find((x) => x !== beta);
      info.set(a, { n, beta, meso, other: o });
    }
  }
  const R = 1 / (2 * Math.sin(Math.PI / 5));
  const q = R * Math.sin((108 * Math.PI) / 180), p = q + Math.sqrt(1.5);
  const cc = p + R * Math.cos((72 * Math.PI) / 180); // pyrrole centre distance
  const mr = Math.SQRT2 * ((p + q) / 2 + 0.5 / Math.SQRT2);
  const set = (i, x, y) => { mol.atoms[i].x = x; mol.atoms[i].y = y; };
  let aMinus = nb[Ns[0]][0];
  for (let k = 0; k < 4; k++) {
    const th = (k * Math.PI) / 2, ux = Math.cos(th), uy = Math.sin(th), vx = -uy, vy = ux;
    const P = (r, t) => [r * ux + t * vx, r * uy + t * vy];
    const im = info.get(aMinus), aPlus = im.other, ip = info.get(aPlus);
    set(im.n, ...P(cc - R, 0));
    set(aMinus, ...P(p, -q)); set(aPlus, ...P(p, q));
    set(im.beta, ...P(cc + R * Math.cos(Math.PI / 5), -0.5)); set(ip.beta, ...P(cc + R * Math.cos(Math.PI / 5), 0.5));
    const tm = th + Math.PI / 4;
    set(ip.meso, mr * Math.cos(tm), mr * Math.sin(tm));
    aMinus = nb[ip.meso].find((x) => x !== aPlus);
  }
  return true;
}
// Bond used when the template is clicked onto an existing bond (ring fusion).
// Prefer a ring edge whose two atoms both carry H (degree 2), both carbon, close
// to the attachment atom — e.g. the 2,3-bond of furan, C4–C5 of imidazole, a
// C–H edge of NDI — so fusion never swallows a heteroatom or a carbonyl.
function fusionBond(atoms, bonds) {
  const nb = atoms.map(() => []);
  bonds.forEach((b) => { nb[b.a].push(b.b); nb[b.b].push(b.a); });
  const connectedWithout = (x, y) => {
    const seen = new Set([x]); const st = [x];
    while (st.length) { const u = st.pop(); for (const w of nb[u]) { if ((u === x && w === y) || (u === y && w === x)) continue; if (w === y) return true; if (!seen.has(w)) { seen.add(w); st.push(w); } } }
    return false;
  };
  const dist = new Array(atoms.length).fill(Infinity); dist[0] = 0; const q = [0];
  while (q.length) { const u = q.shift(); for (const w of nb[u]) if (dist[w] === Infinity) { dist[w] = dist[u] + 1; q.push(w); } }
  let best = null, bestS = -Infinity;
  for (const b of bonds) {
    if (!connectedWithout(b.a, b.b)) continue; // not a ring bond
    let s = 0;
    if (nb[b.a].length === 2 && nb[b.b].length === 2) s += 4;
    if (atoms[b.a].el === 'C' && atoms[b.b].el === 'C') s += 2;
    if (b.a === 0 || b.b === 0) s += 1;
    s -= 0.1 * Math.min(dist[b.a], dist[b.b]);
    if (s > bestS) { bestS = s; best = dist[b.a] <= dist[b.b] ? [b.a, b.b] : [b.b, b.a]; }
  }
  if (best) return best;
  const b01 = bonds.find((b) => (b.a === 0 && b.b === 1) || (b.a === 1 && b.b === 0));
  return b01 ? [0, 1] : [bonds[0].a, bonds[0].b];
}

const out = [];
for (const g of GROUPS) {
  const items = [];
  for (const [name, smi] of g.items) {
    RD.prefer_coordgen(MACRO.has(name));
    const m = RD.get_mol(smi);
    if (!m) { console.error('bad smiles', name, smi); continue; }
    if (['荧光素', '罗丹明 B'].includes(name)) m.set_new_coords(true);
    else m.set_new_coords();
    try { m.straighten_depiction(); } catch {}
    const nRings = JSON.parse(m.get_descriptors()).NumRings || 0;
    const mol = parseMolfile(m.get_molblock(JSON.stringify({ kekulize: true })));
    m.delete();
    if (name === '卟啉' && !porphyrinCoords(mol)) console.error('porphyrin layout failed');
    const ls = mol.bonds.map((b) => Math.hypot(mol.atoms[b.a].x - mol.atoms[b.b].x, mol.atoms[b.a].y - mol.atoms[b.b].y)).sort((a, b) => a - b);
    const bl = ls[ls.length >> 1] || 1.5;
    let cx = 0, cy = 0;
    for (const a of mol.atoms) { cx += a.x; cy += a.y; }
    cx /= mol.atoms.length; cy /= mol.atoms.length;
    // orient multi-ring systems with their long axis horizontal (only if clearly better)
    const ext = (th) => {
      const c = Math.cos(th), s = Math.sin(th);
      let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
      for (const a of mol.atoms) { const x = (a.x - cx) * c - (a.y - cy) * s, y = (a.x - cx) * s + (a.y - cy) * c; x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); }
      return (x2 - x1) / Math.max(1e-6, y2 - y1);
    };
    let best = 0, bestR = ext(0);
    if (nRings >= 2) for (const deg of [30, 60, 90, 120, 150]) { const r = ext((deg * Math.PI) / 180); if (r > bestR * 1.25 && r > bestR + 0.15) { bestR = r; best = (deg * Math.PI) / 180; } }
    const cs = Math.cos(best), sn = Math.sin(best);
    const atoms = mol.atoms.map((a) => {
      const rx = (a.x - cx) * cs - (a.y - cy) * sn, ry = (a.x - cx) * sn + (a.y - cy) * cs;
      const o = { el: a.el, x: +(rx / bl).toFixed(4), y: +(ry / bl).toFixed(4) };
      if (a.charge) o.charge = a.charge;
      return o;
    });
    // (RDKit marks ring double bonds of 8+ rings, e.g. porphyrin meso bonds, as
    // cis / trans unknown; a template is a drawing aid: plain double bonds)
    const bonds = mol.bonds.map((b) => { const o = { a: b.a, b: b.b, order: b.order }; if (b.stereo && b.stereo !== 'either') o.stereo = b.stereo; return o; });
    let attach = 0;
    if (OUTER_BRIDGEHEAD.has(name)) {
      const deg = atoms.map(() => 0);
      for (const b of bonds) { deg[b.a]++; deg[b.b]++; }
      let far = -1;
      atoms.forEach((a, i) => { const r = Math.hypot(a.x, a.y); if (deg[i] === 3 && r > far + 1e-6) { far = r; attach = i; } });
    }
    const it = { name, smiles: smi, atoms, bonds, attach, attachBond: fusionBond(atoms, bonds) };
    if (KEYWORDS[name]) it.kw = KEYWORDS[name].split('|'); else console.error('no search keywords for', name);
    if (NOFUSE.has(name)) it.fuse = false; // cage drawings overlap when fused onto a bond
    items.push(it);
  }
  out.push({ id: g.id, name: g.name, items });
}
const js = '// Generated by tools/gen_templates.mjs (RDKit 2D coordinates, bond length 1).\nexport const TEMPLATE_GROUPS = ' + JSON.stringify(out) + ';\n';
fs.writeFileSync(path.join(root, 'frontend/dist/js/templates.js'), js);
console.log('templates', out.reduce((s, g) => s + g.items.length, 0), 'bytes', js.length);
