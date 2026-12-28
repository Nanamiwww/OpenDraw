// node tools/gen_templates.mjs  — regenerates frontend/dist/js/templates.js
// node tools/gen_templates.mjs --check  — validates without writing
import { createRequire } from 'module';
import { Doc } from '../frontend/dist/js/model.js';
import { implicitH } from '../frontend/dist/js/chem.js';
import { addMolToDoc, docToMolfile, smilesToMol } from '../frontend/dist/js/io.js';
import { cleanDocument } from '../frontend/dist/js/cleanup.js';
import { mappedDepictionIdentity, setRDKit } from '../frontend/dist/js/rdkit.js';
import { inkQuality } from '../frontend/dist/js/depiction-ink.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const { GROUPS, KEYWORDS } = await import('./templates_def.mjs');
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
setRDKit(RD);
const NOFUSE = new Set(['金刚烷', '降冰片烷']);
// attach through the outermost bridgehead (1-adamantyl, "Ad") instead of atom 0,
// which RDKit draws inside the cage, so a linked atom would land on the drawing
const OUTER_BRIDGEHEAD = new Set(['金刚烷']);
// Indices in the authored SMILES. These structures start at a filled N,
// a carbonyl O or a charged O. Use a carbon bearing H for substitution,
// keeping all drawn charges, heteroatoms and the published fusion edges.
const SUBSTITUTION_SITE = new Map([
  ['1,10-菲咯啉', 1],            // C2, equivalent to C9
  ['蒽醌', 4],                   // C2 on the outer ring
  ['吡咯并吡咯二酮 (DPP)', 3],    // C3, equivalent to C6
  ['荧光素（二负离子）', 21],     // same benzoate ring site as the lactone
]);
// Bond used when the template is clicked onto an existing bond (ring fusion).
// Prefer a ring edge whose two atoms both carry H (degree 2), both carbon, close
// to source atom 0 — e.g. the 2,3-bond of furan, C4–C5 of imidazole, a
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

// Published template drawings also define orientation and the displayed
// Kekulé form. Preserve those choices across cleanup-engine updates.
const geometry = JSON.parse(fs.readFileSync(path.join(here, 'template-geometry.json'), 'utf8'));
const out = [];
for (const g of GROUPS) {
  const items = [];
  for (const [name, smi] of g.items) {
    // Freeze the same drawing that import + Clean Up places on the canvas.
    // Reconstruct in source index order, including the directed wedge end.
    const scratch=new Doc();
    const ids=addMolToDoc(scratch,smilesToMol(smi));
    const r=cleanDocument(scratch,scratch.fragments());
    if(r.failed.length)throw Error('Template cleanup failed: '+name);
    const bl=scratch.style.bondLength;
    const index=new Map(ids.atoms.map((id,i)=>[id,i]));
    const atoms=ids.atoms.map(id=>{
      const a=scratch.atoms.get(id);
      const o={el:a.el,x:+(a.x/bl).toFixed(4),y:+(a.y/bl).toFixed(4)};
      if(a.charge)o.charge=a.charge;
      return o;
    });
    const bonds=ids.bonds.map(id=>{
      const b=scratch.bonds.get(id);
      const o={a:index.get(b.a),b:index.get(b.b),order:b.order};
      if(b.stereo&&b.stereo!=='either')o.stereo=b.stereo;
      return o;
    });
    const saved = geometry[name];
    if (saved?.smiles === smi) {
      if (saved.xy.length !== atoms.length || (saved.orders && saved.orders.length !== bonds.length)) throw Error('Template geometry: ' + name);
      atoms.forEach((a,i) => { [a.x, a.y] = saved.xy[i]; });
      if (saved.orders) bonds.forEach((b,i) => { b.order = saved.orders[i]; });
    }
    const check=new Doc();
    const placed=addMolToDoc(check,structuredClone({atoms,bonds}));
    const ref=mappedDepictionIdentity(smi),q=inkQuality(check,bl);
    if(!ref||mappedDepictionIdentity(docToMolfile(check).molblock)!==ref)throw Error('Template identity: '+name);
    if(q.hidden||q.collisions||q.short)throw Error('Template readability: '+name);
    let attach = SUBSTITUTION_SITE.get(name) ?? 0;
    if (OUTER_BRIDGEHEAD.has(name)) {
      const deg = atoms.map(() => 0);
      for (const b of bonds) { deg[b.a]++; deg[b.b]++; }
      let far = -1;
      atoms.forEach((a, i) => { const r = Math.hypot(a.x, a.y); if (deg[i] === 3 && r > far + 1e-6) { far = r; attach = i; } });
    }
    if (!atoms[attach] || !(implicitH(check,placed.atoms[attach])>0)) throw Error('No replaceable H at the default attachment: '+name);
    const it = { name, smiles: smi, atoms, bonds, attach, attachBond: fusionBond(atoms, bonds) };
    // Keep existing favourites and recent picks tied to the original
    // lactone when adding the open forms as separate choices.
    if (name.endsWith('（内酯）')) it.key = name.slice(0, -4);
    if (KEYWORDS[name]) it.kw = KEYWORDS[name].split('|'); else console.error('no search keywords for', name);
    if (NOFUSE.has(name)) it.fuse = false; // cage drawings overlap when fused onto a bond
    items.push(it);
  }
  out.push({ id: g.id, name: g.name, items });
}
const js = '// Generated by tools/gen_templates.mjs (RDKit 2D coordinates, bond length 1).\nexport const TEMPLATE_GROUPS = ' + JSON.stringify(out) + ';\n';
const destination=path.join(root,'frontend/dist/js/templates.js');
if(process.argv.includes('--check')) {
  if(fs.readFileSync(destination,'utf8').replace(/\r\n/g,'\n')!==js)throw Error('Generated templates differ from the checked-in library');
} else fs.writeFileSync(destination,js);
console.log('templates', out.reduce((s, g) => s + g.items.length, 0), 'bytes', Buffer.byteLength(js));
