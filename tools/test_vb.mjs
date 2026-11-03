// Von Baeyer polycycles, polyspiro systems and spiro unions with a polycyclic
// component (frontend/dist/js/naming-vb.js): descriptors and numberings
// checked against the IUPAC examples, without the naming engine.
//
//   node tools/test_vb.mjs            (offline: OPSIN results in test_vb_opsin.json)
//   node tools/test_vb.mjs --names    (the names to send to OPSIN, one per line)
//
// For each ring system (given as SMILES, read with the bundled RDKit):
//  1. the descriptor ('stem') is the expected one;
//  2. every numbering returned maps the structure exactly onto the structure
//     that the descriptor itself describes (built here, independently of the
//     module, from the descriptor text by P-23.2.3, P-23.2.6.3 and P-24.2.2);
//  3. the numberings are all the equally good ones: as many as the
//     automorphisms of the skeleton (the best descriptor fixes the locants up
//     to symmetry);
//  4. heteroatom names: the numbering with the lowest heteroatom locants
//     (P-23.3.2, P-24.2.4.1.2 – what the engine does) gives the expected name;
//  5. OPSIN: the name of the skeleton and of derivatives that pin the
//     numbering (a methyl on one atom; three halogens on three atoms), as
//     parsed by OPSIN (EBI web service, Unicode superscripts accepted;
//     results saved in test_vb_opsin.json so this runs offline), give the
//     same structure as the SMILES (RDKit canonical SMILES compared);
//  6. descriptor round trips of the Blue Book / 1999 examples, including the
//     rejected alternatives ('not …'): the structure built from the
//     descriptor is named back with the correct descriptor (one Blue Book
//     example is given differently, see the comment there);
//  7. spiro unions with a polycyclic component: OPSIN's structures for 22
//     Blue Book names are named back (parent names), and a chloro / methyl
//     derivative pins both components' numbering (skeletons compared);
//  8. time per call under 100 ms.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
const { vonBaeyer, polySpiro, spiroComponents } = await import(pathToFileURL(path.join(root, 'frontend/dist/js/naming-vb.js')).href);
const OPSIN_FILE = path.join(here, 'test_vb_opsin.json');
const OPSIN = fs.existsSync(OPSIN_FILE) ? JSON.parse(fs.readFileSync(OPSIN_FILE, 'utf8')) : {};
const LIST_NAMES = process.argv.includes('--names'); // print the names to send to OPSIN

let total = 0, bad = 0;
const check = (ok, label, extra = '') => { total++; if (!ok) { bad++; console.log(`✘ ${label}${extra ? '：' + extra : ''}`); } else if (!LIST_NAMES) console.log(`✓ ${label}`); };

// ---------------------------------------------------------------- structures
const ELEM = { 6: 'C', 7: 'N', 8: 'O', 16: 'S' };
function molGraph(smi) {
  const mol = RD.get_mol(smi);
  if (!mol) throw new Error('SMILES ' + smi);
  const j = JSON.parse(mol.get_json());
  mol.delete();
  const m = j.molecules[0];
  const els = m.atoms.map((a) => ELEM[a.z ?? 6] || '?');
  const atoms = els.map((_, i) => i);
  const rnb = new Map(atoms.map((a) => [a, []]));
  const bonds = m.bonds.map((b) => b.atoms);
  for (const [x, y] of bonds) { rnb.get(x).push(y); rnb.get(y).push(x); }
  return { atoms, rnb, el: (i) => els[i], els, bonds };
}
const canon = (smi) => { const m = RD.get_mol(smi); if (!m) return null; const s = m.get_smiles(); m.delete(); return s; };
// a structure (elements, bonds, substituents) as canonical SMILES via a molfile
function smilesOf(els, bonds, subs = []) {
  const at = [...els], bd = bonds.map(([a, b]) => [a, b, 1]);
  for (const [a, s] of subs) {
    if (s === 'oxo') { at.push('O'); bd.push([a, at.length - 1, 2]); } else { at.push(s); bd.push([a, at.length - 1, 1]); }
  }
  const p = (x, w) => String(x).padStart(w);
  const lines = ['', '  test', '', `${p(at.length, 3)}${p(bd.length, 3)}  0  0  0  0  0  0  0  0999 V2000`];
  for (const e of at) lines.push(`    0.0000    0.0000    0.0000 ${e.padEnd(3)} 0  0  0  0  0  0  0  0  0  0  0  0`);
  for (const [a, b, o] of bd) lines.push(`${p(a + 1, 3)}${p(b + 1, 3)}${p(o, 3)}  0`);
  lines.push('M  END');
  return canon(lines.join('\n'));
}

// ---------------------------------------------------------------- descriptors
// 'tricyclo[5.2.1.0²,⁶]' → { kind, count, parts: [{ n, sup: [..] }] }
const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
function parseStem(stem) {
  const m = stem.match(/^([a-z]*?)(cyclo|spiro)\[(.*)\]$/);
  if (!m) throw new Error('stem ' + stem);
  const parts = m[3].split('.').map((t) => {
    const mm = t.match(/^(\d+)(.*)$/);
    const supTxt = [...mm[2]].map((c) => (SUPS.includes(c) ? String(SUPS.indexOf(c)) : c)).join('');
    return { n: +mm[1], sup: supTxt ? supTxt.split(',').map(Number) : [] };
  });
  return { kind: m[2], parts };
}
// The structure a von Baeyer descriptor describes, atoms numbered by its
// locants (1-based): main ring and main bridge (P-23.2.3), secondary bridges
// numbered from the highest-numbered bridgehead, then the higher other
// bridgehead, then the longer bridge, each from its higher-numbered end
// (P-23.2.6.3, P-23.2.6.4); dependent bridges after independent ones.
function buildVB(parts) {
  const [x, y, z] = parts.map((p) => p.n);
  const bonds = [];
  const nMain = x + y + 2;
  for (let i = 1; i <= nMain; i++) bonds.push([i, i === nMain ? 1 : i + 1]);
  let next = nMain;
  if (z === 0) bonds.push([1, x + 2]);
  else {
    let prev = 1;
    for (let k = 0; k < z; k++) { next++; bonds.push([prev, next]); prev = next; }
    bonds.push([prev, x + 2]);
  }
  const mainCount = next;
  let left = parts.slice(3).map((p) => ({ len: p.n, lo: Math.min(...p.sup), hi: Math.max(...p.sup) }));
  for (const s of left) if (s.hi > mainCount + left.reduce((t, q) => t + q.len, 0)) throw new Error('bad superscript');
  const isIndep = (s) => s.hi <= mainCount;
  while (left.length) {
    const ready = left.filter((s) => s.hi <= next);
    const indep = ready.filter(isIndep);
    const pool = indep.length ? indep : ready;
    if (!pool.length) throw new Error('descriptor cannot be built');
    pool.sort((p, q) => q.hi - p.hi || q.lo - p.lo || q.len - p.len);
    const s = pool[0];
    left = left.filter((q) => q !== s);
    if (s.len === 0) { bonds.push([s.lo, s.hi]); continue; }
    let prev = s.hi;
    for (let k = 0; k < s.len; k++) { next++; bonds.push([prev, next]); prev = next; }
    bonds.push([prev, s.lo]);
  }
  return { n: next, bonds };
}
// The structure a spiro descriptor describes (P-24.2.1 … P-24.2.3): the walk
// round the system, each number the atoms passed, a spiro atom after it (new,
// or the one in the superscript), back to atom 1 at the end.
function buildSpiro(parts) {
  let segs = parts.map((p) => [p.n, p.sup[0] || 0]);
  if (segs.length === 2 && !segs[1][1]) segs = [[segs[0][0], 0], [segs[1][0], segs[0][0] + 1]]; // spiro[a.b]
  const walk = [];
  let n = 0;
  for (const [c, s] of segs) {
    for (let k = 0; k < c; k++) walk.push(++n);
    walk.push(s || ++n);
  }
  const bonds = [];
  for (let i = 0; i + 1 < walk.length; i++) bonds.push([walk[i], walk[i + 1]]);
  bonds.push([walk[walk.length - 1], 1]);
  return { n, bonds };
}
const buildOf = (stem) => {
  const d = parseStem(stem);
  return d.kind === 'cyclo' ? buildVB(d.parts) : buildSpiro(d.parts);
};
const bondKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
// does the numbering map the structure onto the descriptor's structure?
function mapsOnto(G, numbering, built) {
  if (built.n !== G.atoms.length || built.bonds.length !== G.bonds.length) return false;
  const want = new Set(built.bonds.map(([a, b]) => bondKey(a, b)));
  const locs = new Set(numbering.order.map((a) => numbering.key.get(a)));
  if (locs.size !== G.atoms.length) return false;
  return G.bonds.every(([a, b]) => want.has(bondKey(numbering.key.get(a), numbering.key.get(b))));
}
// automorphisms of the skeleton (elements ignored)
function autCount(n, bonds) {
  const adj = Array.from({ length: n }, () => new Set());
  for (const [a, b] of bonds) { adj[a].add(b); adj[b].add(a); }
  const deg = adj.map((s) => s.size);
  const map = new Array(n).fill(-1), used = new Uint8Array(n);
  // order: BFS from atom 0 so that each atom after the first has a mapped neighbour
  const order = [0], seen = new Uint8Array(n);
  seen[0] = 1;
  for (let i = 0; i < order.length; i++) for (const b of adj[order[i]]) if (!seen[b]) { seen[b] = 1; order.push(b); }
  let count = 0;
  const go = (k) => {
    if (k === n) { count++; return; }
    const a = order[k];
    const mappedNb = [...adj[a]].filter((b) => map[b] >= 0);
    const pool = mappedNb.length ? [...adj[map[mappedNb[0]]]] : [...Array(n).keys()];
    for (const c of pool) {
      if (used[c] || deg[c] !== deg[a]) continue;
      if (!mappedNb.every((b) => adj[c].has(map[b]))) continue;
      // non-neighbours must stay non-neighbours
      let ok = true;
      for (let j = 0; j < k && ok; j++) { const b = order[j]; if (adj[a].has(b) !== adj[c].has(map[b])) ok = false; }
      if (!ok) continue;
      map[a] = c; used[c] = 1;
      go(k + 1);
      map[a] = -1; used[c] = 0;
    }
  };
  go(0);
  return count;
}

// ---------------------------------------------------------------- names
// alkane stems (P-21.2.1): undec, dodec … icos, henicos … triacont, hentetracont
const ALK = Array.from({ length: 60 }, (_, n) => {
  const first = ['', 'meth', 'eth', 'prop', 'but', 'pent', 'hex', 'hept', 'oct', 'non', 'dec', 'undec', 'dodec'];
  if (n < first.length) return first[n];
  const unit = ['', 'hen', 'do', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona'];
  const tens = ['', 'dec', 'cos', 'triacont', 'tetracont', 'pentacont'];
  const t = Math.floor(n / 10), u = n % 10;
  if (n === 20) return 'icos';
  if (t === 2) return u === 1 ? 'henicos' : unit[u] + 'cos';
  return unit[u] + tens[t];
});
const MULT = ['', '', 'di', 'tri', 'tetra', 'penta', 'hexa'];
const REPL = { O: 'oxa', S: 'thia', N: 'aza' };
// the numbering the engine would take for heteroatoms: lowest locants for all
// of them, then in the order O, S, N (P-23.3.2, P-24.2.4.1.2)
function heteroBest(G, nbs) {
  const vec = (nb) => {
    const h = G.atoms.filter((a) => G.el(a) !== 'C');
    const all = h.map((a) => nb.key.get(a)).sort((p, q) => p - q);
    const ord = ['O', 'S', 'N'].flatMap((e) => h.filter((a) => G.el(a) === e).map((a) => nb.key.get(a)).sort((p, q) => p - q));
    return [...all, ...ord];
  };
  const cmp = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
  let best = null;
  const out = [];
  for (const nb of nbs) {
    const v = vec(nb);
    const c = best ? cmp(v, best) : -1;
    if (c < 0) { best = v; out.length = 0; }
    if (c <= 0) out.push(nb);
  }
  return out;
}
function replPrefix(G, nb) {
  const parts = [];
  for (const e of ['O', 'S', 'N']) {
    const l = G.atoms.filter((a) => G.el(a) === e).map((a) => nb.key.get(a)).sort((p, q) => p - q);
    if (l.length) parts.push(`${l.join(',')}-${MULT[l.length]}${REPL[e]}`);
  }
  return parts.join('-');
}
const parentName = (G, nb, stem) => {
  const rp = replPrefix(G, nb);
  return `${rp}${stem}${ALK[G.atoms.length]}ane`;
};

// ---------------------------------------------------------------- cases
// [label, SMILES, expected stem, expected full name of the parent (with
//  replacement prefixes) or null]
const CASES = [
  // bicycles (the engine names them itself; the module must agree)
  ['norbornane', 'C1CC2CCC1C2', 'bicyclo[2.2.1]', 'bicyclo[2.2.1]heptane'],
  ['bicyclo[2.2.2]octane', 'C1CC2CCC1CC2', 'bicyclo[2.2.2]', null],
  ['bicyclo[3.2.1]octane (P-23.2.2)', 'C1CC2CCC(C1)C2', 'bicyclo[3.2.1]', null],
  ['bicyclo[4.4.2]dodecane (P-23.2.3)', 'C1CCC2CCCCC(C1)CC2', 'bicyclo[4.4.2]', null],
  ['7-oxabicyclo[2.2.1]heptane', 'C1CC2CCC1O2', 'bicyclo[2.2.1]', '7-oxabicyclo[2.2.1]heptane'],
  ['3-oxabicyclo[3.2.1]octane (P-23.3.1)', 'C1C2CCC(C2)CO1', 'bicyclo[3.2.1]', '3-oxabicyclo[3.2.1]octane'],
  ['3,6,8-trioxabicyclo[3.2.2]nonane (P-23.3.2.1)', 'C1OCC2OCC1OC2', 'bicyclo[3.2.2]', '3,6,8-trioxabicyclo[3.2.2]nonane'],
  ['2-oxa-4-thiabicyclo[3.2.1]octane (P-23.3.2.2)', 'C1CC2CC1SCO2', 'bicyclo[3.2.1]', '2-oxa-4-thiabicyclo[3.2.1]octane'],
  ['2-oxa-4-azabicyclo[3.2.1]octane (VB-8.1.1)', 'C1CC2CC1NCO2', 'bicyclo[3.2.1]', '2-oxa-4-azabicyclo[3.2.1]octane'],
  ['quinuclidine', 'C1CN2CCC1CC2', 'bicyclo[2.2.2]', '1-azabicyclo[2.2.2]octane'],
  ['DABCO', 'C1CN2CCN1CC2', 'bicyclo[2.2.2]', '1,4-diazabicyclo[2.2.2]octane'],
  // tricycles and larger
  ['nortricyclene (P-23.2.5.1)', 'C1C2CC3C1C3C2', 'tricyclo[2.2.1.0²,⁶]', 'tricyclo[2.2.1.0²,⁶]heptane'],
  ['3-oxatricyclo[2.2.1.0²,⁶]heptane (VB-8.1)', 'C1C2OC3C1C3C2', 'tricyclo[2.2.1.0²,⁶]', '3-oxatricyclo[2.2.1.0²,⁶]heptane'],
  ['tetrahydrodicyclopentadiene', 'C1CC2CC1C1CCCC21', 'tricyclo[5.2.1.0²,⁶]', 'tricyclo[5.2.1.0²,⁶]decane'],
  ['adamantane skeleton', 'C1C2CC3CC1CC(C2)C3', 'tricyclo[3.3.1.1³,⁷]', 'tricyclo[3.3.1.1³,⁷]decane'],
  ['2-azaadamantane', 'C1C2CC3CC1NC(C2)C3', 'tricyclo[3.3.1.1³,⁷]', '2-azatricyclo[3.3.1.1³,⁷]decane'],
  ['1-azaadamantane', 'C1C2CC3CC1CN(C2)C3', 'tricyclo[3.3.1.1³,⁷]', '1-azatricyclo[3.3.1.1³,⁷]decane'],
  ['2,4,10-trioxaadamantane', 'C1C2CC3CC1OC(O2)O3', 'tricyclo[3.3.1.1³,⁷]', '2,4,10-trioxatricyclo[3.3.1.1³,⁷]decane'],
  ['methenamine', 'C1N2CN3CN1CN(C2)C3', 'tricyclo[3.3.1.1³,⁷]', '1,3,5,7-tetraazatricyclo[3.3.1.1³,⁷]decane'],
  ['noradamantane', 'C1C2CC3CC1CC3C2', 'tricyclo[3.3.1.0³,⁷]', 'tricyclo[3.3.1.0³,⁷]nonane'],
  ['homoadamantane', 'C1CC2CC3CC1CC(C2)C3', 'tricyclo[4.3.1.1³,⁸]', 'tricyclo[4.3.1.1³,⁸]undecane'],
  ['twistane', 'C1CC2CC3CCC2CC13', 'tricyclo[4.4.0.0³,⁸]', 'tricyclo[4.4.0.0³,⁸]decane'],
  ['tricyclo[4.2.2.2²,⁵]dodecane (P-23.2.5.2)', 'C1CC2CCC1C1CCC2CC1', 'tricyclo[4.2.2.2²,⁵]', 'tricyclo[4.2.2.2²,⁵]dodecane'],
  ['tricyclo[4.3.1.1²,⁵]undecane (P-23.2.6.2.1)', 'C1CC2CC1C1CCCC2C1', 'tricyclo[4.3.1.1²,⁵]', 'tricyclo[4.3.1.1²,⁵]undecane'],
  ['bullvalane', 'C1CC2C3CCC1CCC23', 'tricyclo[3.3.2.0²,⁸]', 'tricyclo[3.3.2.0²,⁸]decane'],
  ['prismane skeleton (P-23.7)', 'C12C3C1C1C2C31', 'tetracyclo[2.2.0.0²,⁶.0³,⁵]', 'tetracyclo[2.2.0.0²,⁶.0³,⁵]hexane'],
  ['quadricyclane', 'C1C2C3C2C2C1C32', 'tetracyclo[3.2.0.0²,⁷.0⁴,⁶]', 'tetracyclo[3.2.0.0²,⁷.0⁴,⁶]heptane'],
  ['cubane skeleton (P-23.7)', 'C12C3C4C1C5C2C3C45', 'pentacyclo[4.2.0.0²,⁵.0³,⁸.0⁴,⁷]', 'pentacyclo[4.2.0.0²,⁵.0³,⁸.0⁴,⁷]octane'],
  ['basketane', 'C1CC2C3C4C1C1C2C3C41', 'pentacyclo[4.4.0.0²,⁵.0³,⁸.0⁴,⁷]', 'pentacyclo[4.4.0.0²,⁵.0³,⁸.0⁴,⁷]decane'],
  ['diamantane', 'C1C2CC3C4CC5CC(C14)C(C2)C3C5', 'pentacyclo[7.3.1.1⁴,¹².0²,⁷.0⁶,¹¹]', 'pentacyclo[7.3.1.1⁴,¹².0²,⁷.0⁶,¹¹]tetradecane'],
  ['triamantane', 'C1C2C3CC4CC2C2C5CC6CC(C15)C3C2(C4)C6', 'heptacyclo[7.7.1.1³,¹⁵.0¹,¹².0²,⁷.0⁴,¹³.0⁶,¹¹]', 'heptacyclo[7.7.1.1³,¹⁵.0¹,¹².0²,⁷.0⁴,¹³.0⁶,¹¹]octadecane'],
  ['dodecahedrane', 'C12C3C4C5C1C1C6C2C2C3C3C4C4C5C1C1C6C2C3C41', 'undecacyclo[9.9.0.0²,⁹.0³,⁷.0⁴,²⁰.0⁵,¹⁸.0⁶,¹⁶.0⁸,¹⁵.0¹⁰,¹⁴.0¹²,¹⁹.0¹³,¹⁷]', 'undecacyclo[9.9.0.0²,⁹.0³,⁷.0⁴,²⁰.0⁵,¹⁸.0⁶,¹⁶.0⁸,¹⁵.0¹⁰,¹⁴.0¹²,¹⁹.0¹³,¹⁷]icosane'],
  // spiro systems of monocycles
  ['spiro[4.5]decane (P-24.2.1)', 'C1CCC2(CC1)CCCC2', 'spiro[4.5]', 'spiro[4.5]decane'],
  ['6-oxaspiro[4.5]decane (P-24.2.4.1.1)', 'C1CCC2(C1)CCCCO2', 'spiro[4.5]', '6-oxaspiro[4.5]decane'],
  ['9-oxa-6-azaspiro[4.5]decane (P-24.2.4.1.2)', 'C1CCC2(C1)NCCOC2', 'spiro[4.5]', '9-oxa-6-azaspiro[4.5]decane'],
  ['7-thia-9-azaspiro[4.5]decane (P-24.2.4.1.2)', 'C1CCC2(C1)CSCNC2', 'spiro[4.5]', '7-thia-9-azaspiro[4.5]decane'],
  ['dispiro[3.2.3⁷.2⁴]dodecane (P-24.2.2)', 'C1CC2(C1)CCC1(CCC1)CC2', 'dispiro[3.2.3⁷.2⁴]', 'dispiro[3.2.3⁷.2⁴]dodecane'],
  ['dispiro[4.2.4⁸.2⁵]tetradecane', 'C1CCC2(C1)CCC1(CC2)CCCC1', 'dispiro[4.2.4⁸.2⁵]', 'dispiro[4.2.4⁸.2⁵]tetradecane'],
  ['6,7,13,14-tetraoxadispiro[4.2.4⁸.2⁵]tetradecane (P-24.2.4.1.1)', 'C1CCC2(C1)OOC1(CCCC1)OO2', 'dispiro[4.2.4⁸.2⁵]', '6,7,13,14-tetraoxadispiro[4.2.4⁸.2⁵]tetradecane'],
  ['dispiro[4.1.4⁷.2⁵]tridecane (P-24.2.2.1)', 'C1CCC2(C1)CC1(CCCC1)CC2', 'dispiro[4.1.4⁷.2⁵]', 'dispiro[4.1.4⁷.2⁵]tridecane'],
  ['trispiro[2.2.2.2⁹.2⁶.2³]pentadecane (P-24.2.2)', 'C1CC12CCC1(CC2)CCC2(CC1)CC2', 'trispiro[2.2.2.2⁹.2⁶.2³]', 'trispiro[2.2.2.2⁹.2⁶.2³]pentadecane'],
  ['trispiro[2.2.2⁶.2.2¹¹.2³]pentadecane (P-24.2.3)', 'C1CC12CCC1(CC1)CCC1(CC1)CC2', 'trispiro[2.2.2⁶.2.2¹¹.2³]', 'trispiro[2.2.2⁶.2.2¹¹.2³]pentadecane'],
];

// von Baeyer and spiro descriptors from the Blue Book (P-23, P-24) and the
// 1999 recommendations: [correct, …rejected alternatives for the same ring
// system]. The structure is built from each descriptor and named back.
const ROUND = [
  ['bicyclo[3.2.1]', 'bicyclo[3.1.2]'],
  ['tricyclo[4.4.1.1³,⁹]', 'tricyclo[4.3.2.1³,⁸]'],
  ['tricyclo[3.2.1.0²,⁴]', 'tricyclo[4.1.0.1²,⁵]'],
  ['tricyclo[2.2.1.0²,⁶]'],
  ['tricyclo[9.3.3.1¹,¹¹]'],
  ['tricyclo[4.2.2.2²,⁵]'],
  ['tricyclo[4.3.1.1²,⁵]', 'tricyclo[5.2.1.1²,⁶]'],
  ['tetracyclo[8.6.6.5²,⁹.1²³,²⁶]', 'tetracyclo[8.6.6.4²,⁹.2²³,²⁵]'],
  ['tetracyclo[5.3.2.1²,⁴.0³,⁶]', 'tetracyclo[5.3.2.1²,⁴.0⁶,¹³]', 'tetracyclo[5.3.2.1⁴,⁶.0²,⁵]'],
  ['tricyclo[5.5.1.0³,¹¹]', 'tricyclo[5.5.1.0⁵,⁹]'],
  ['tricyclo[4.4.1.1¹,⁵]', 'tricyclo[4.4.1.1¹,⁷]', 'tricyclo[5.3.1.1¹,⁶]'],
  ['pentacyclo[4.4.0.0²,⁴.0³,⁷.0⁸,¹⁰]', 'pentacyclo[4.4.0.0²,⁸.0³,⁵.0⁷,⁹]', 'pentacyclo[4.4.0.0²,⁴.0⁵,⁹.0⁸,¹⁰]', 'pentacyclo[4.4.0.0³,⁵.0⁴,¹⁰.0⁷,⁹]'],
  ['tetracyclo[5.5.2.2²,⁶.1⁸,¹²]', 'tetracyclo[5.5.2.2⁸,¹².1²,⁶]'],
  ['pentacyclo[3.3.0.0²,⁴.0³,⁷.0⁶,⁸]', 'pentacyclo[3.3.0.0²,⁸.0³,⁷.0⁴,⁶]'],
  ['tetracyclo[14.7.5.4³,¹⁴.1⁸,³¹]', 'tetracyclo[14.7.5.4⁸,¹⁴.1³,³¹]', 'tetracyclo[14.7.5.4³,⁹.1¹⁴,³⁰]', 'tetracyclo[14.7.5.4³,¹⁴.1⁹,³⁰]'],
  ['pentacyclo[18.8.6.5²,¹⁴.1⁷,³⁸.1¹⁹,³⁶]', 'pentacyclo[18.8.6.5²,¹⁹.1⁷,³⁸.1¹⁴,³⁶]', 'pentacyclo[18.8.6.5⁷,¹⁴.1²,³⁸.1¹⁹,³⁶]', 'pentacyclo[18.8.6.5⁷,¹⁹.1²,³⁸.1¹⁴,³⁶]', 'pentacyclo[18.8.6.3²,⁷.3¹⁴,¹⁹.1³⁶,³⁹]'],
  ['tetracyclo[4.4.2.2²,⁵.2⁷,¹⁰]'],
  ['tetracyclo[5.4.2.2²,⁶.1⁸,¹¹]'],
  ['tetracyclo[15.2.2.2⁴,⁷.1¹⁰,¹⁴]'],
  ['tetracyclo[6.4.3.1³,⁶.1¹³,¹⁵]'],
  ['pentacyclo[13.7.4.3³,⁸.0¹⁸,²⁰.1¹³,²⁸]', 'pentacyclo[13.7.4.3³,¹³.0¹⁸,²⁰.1⁸,²⁸]'],
  ['tetracyclo[6.3.3.2³,⁶.1²,⁶]'],
  ['tetracyclo[6.3.3.2²,⁶.1³,⁶]'],
  ['tetracyclo[7.4.3.2³,⁷.1³,⁷]'],
  ['tricyclo[5.3.1.1²,⁶]'],
  ['pentacyclo[4.2.0.0²,⁵.0³,⁸.0⁴,⁷]'],
  ['tetracyclo[2.2.0.0²,⁶.0³,⁵]'],
  ['tetracyclo[7.7.1.1³,⁷.1¹¹,¹⁵]'],
  ['tricyclo[9.3.1.1⁴,⁸]'],
  ['tricyclo[12.3.1.0⁵,¹⁰]'],
  ['tetracyclo[5.5.1.1³,¹¹.1⁵,⁹]'],
  // spiro
  ['spiro[4.5]', 'spiro[5.4]'],
  ['dispiro[3.2.3⁷.2⁴]'],
  ['dispiro[2.2.3⁶.2³]'],
  ['trispiro[2.2.2.2⁹.2⁶.2³]'],
  ['dispiro[4.1.4⁷.2⁵]', 'dispiro[4.2.4⁸.1⁵]'],
  ['dispiro[5.1.8⁸.2⁶]', 'dispiro[5.2.8⁹.1⁶]'],
  ['trispiro[2.2.2.2⁹.2⁶.3³]', 'trispiro[2.2.2.2⁹.3⁶.2³]'],
  ['trispiro[2.2.2⁶.2.2¹¹.2³]'],
  ['nonaspiro[2.0.0.0.2⁶.0.2⁹.0⁵.0.0.2¹³.0.2¹⁶.0¹².0⁴.0.2¹⁹.0³]'],
  ['trispiro[3.0.3⁵.1.3¹⁰.1⁴]', 'trispiro[3.1.3⁶.0.3¹⁰.1⁴]'],
  ['tetraspiro[2.2.2.2⁹.2.2¹⁴.2⁶.2³]', 'tetraspiro[2.2.2.2⁹.2⁶.2.2¹⁶.2³]', 'tetraspiro[2.2.2⁶.2.2.2¹⁴.2¹¹.2³]'],
  ['pentaspiro[2.0.2⁴.1.1.2¹⁰.0.2¹³.1⁸.2³]', 'pentaspiro[2.0.2⁴.1.1.2¹⁰.0.2¹³.2⁸.1³]'],
  ['dispiro[4.2.4⁸.2⁵]'],
  ['hexaspiro[2.0.2.0.2⁸.2.2¹³.0⁷.2⁴.0.2¹⁸.2³]'],
  ['pentaspiro[4.0.4⁶.1.1.4¹⁴.0.4¹⁹.1¹².1⁵]'],
];

const nameOf = (r) => r && !r.refuse ? r : null;
const describe = (G) => vonBaeyer(G.atoms, G.rnb, G.el) || polySpiro(G.atoms, G.rnb, G.el);
const timed = (fn) => { const t = performance.now(); const r = fn(); return [r, performance.now() - t]; };
let maxMs = 0, maxWhat = '';
const opsinNames = [];
const opsinCheck = (name, smiles, label) => {
  opsinNames.push(name);
  const alt = name.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+),([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, a, b) => `^${[...a].map((c) => SUPS.indexOf(c)).join('')},${[...b].map((c) => SUPS.indexOf(c)).join('')}`);
  const got = name in OPSIN ? OPSIN[name] : alt in OPSIN ? OPSIN[alt] : undefined;
  if (got === undefined) { if (!LIST_NAMES) console.log(`· ${label}: ${name} – no OPSIN result saved`); return; }
  const c = got ? canon(got) : null;
  check(c === smiles, `OPSIN ${name}`, c === smiles ? '' : `OPSIN ${got ?? '(not parsed)'} ≠ ${smiles}`);
};

for (const [label, smi, stem, full] of CASES) {
  const G = molGraph(smi);
  const [r, ms] = timed(() => describe(G));
  if (ms > maxMs) { maxMs = ms; maxWhat = label; }
  const R = nameOf(r);
  if (!R) { check(false, label, `no result (${JSON.stringify(r)})`); continue; }
  if (stem) check(R.stem.en === stem, `${label}: ${R.stem.en}`, `expected ${stem}`);
  else console.log(`· ${label}: ${R.stem.en} (${R.stem.zh})`);
  const built = buildOf(R.stem.en);
  check(R.numberings.every((nb) => mapsOnto(G, nb, built)), `${label}: ${R.numberings.length} numberings fit the descriptor`);
  const aut = autCount(G.atoms.length, G.bonds);
  check(R.numberings.length === aut, `${label}: all equally good numberings (${R.numberings.length} = automorphisms ${aut})`);
  const hb = heteroBest(G, R.numberings);
  const nb0 = hb[0];
  const parent = parentName(G, nb0, R.stem.en);
  if (full) check(parent === full, `${label}: ${parent}`, `expected ${full}`);
  // OPSIN: the parent; a methyl on the highest-numbered carbon (its lowest
  // locant among the numberings left after the heteroatoms); halogens on
  // three carbons spread over the numbering
  const sk = smilesOf(G.els, G.bonds);
  opsinCheck(parent, sk, label);
  const carbons = nb0.order.filter((a) => G.el(a) === 'C' && G.rnb.get(a).length < 4);
  const target = carbons[carbons.length - 1];
  const tl = Math.min(...hb.map((nb) => nb.key.get(target)));
  const tnb = hb.find((nb) => nb.key.get(target) === tl);
  const join = (pre, rest) => pre + (/^\d/.test(rest) ? '-' : '') + rest;
  const m1 = join(`${tl}-methyl`, parentName(G, tnb, R.stem.en));
  opsinCheck(m1, smilesOf(G.els, G.bonds, [[target, 'C']]), label);
  const n = G.atoms.length;
  const pick = [];
  for (const want of [Math.ceil(n / 3), Math.ceil((2 * n) / 3), n]) {
    let i = want;
    while (i > 0 && (G.el(nb0.order[i - 1]) !== 'C' || G.rnb.get(nb0.order[i - 1]).length > 3 || pick.includes(i))) i--;
    if (i > 0) pick.push(i);
  }
  if (pick.length === 3) {
    const [p1, p2, p3] = pick; // bromo, chloro, fluoro (alphabetical)
    const subs = [[nb0.order[p1 - 1], 'Br'], [nb0.order[p2 - 1], 'Cl'], [nb0.order[p3 - 1], 'F']];
    const nm = join(`${p1}-bromo-${p2}-chloro-${p3}-fluoro`, parentName(G, nb0, R.stem.en));
    opsinCheck(nm, smilesOf(G.els, G.bonds, subs), label);
  }
}

// descriptor round trips
for (const [good, ...alts] of ROUND) {
  for (const d of [good, ...alts]) {
    const built = buildOf(d);
    const els = Array(built.n).fill('C');
    const smi = smilesOf(els, built.bonds.map(([a, b]) => [a - 1, b - 1]));
    const G = molGraph(smi);
    const [r, ms] = timed(() => describe(G));
    if (ms > maxMs) { maxMs = ms; maxWhat = d; }
    const R = nameOf(r);
    check(R && R.stem.en === good, `${d === good ? '' : 'not '}${d} → ${R ? R.stem.en : JSON.stringify(r)}`, `expected ${good}`);
    if (R && d === good) {
      check(R.numberings.every((nb) => mapsOnto(G, nb, buildOf(R.stem.en))), `${d}: ${R.numberings.length} numberings fit`);
      const aut = autCount(G.atoms.length, G.bonds);
      check(R.numberings.length === aut, `${d}: all equally good numberings (${R.numberings.length} = automorphisms ${aut})`);
      if (alts.length || /[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(d)) opsinCheck(`${d}${ALK[built.n]}ane`, canon(smi), d);
    }
  }
}

// A Blue Book example (P-23.2.6.3, given for the citation of a dependent
// bridge, not marked as a PIN) that P-23.2.6.2.4 read literally does not
// give: the same structure has a lower set of superscripts with the
// independent two-atom bridge between 7 and 11 and the dependent bridge from
// 3 (…,24 against …,25). The module gives the lower set; both names are
// checked with OPSIN to be the same structure.
{
  const bb = 'hexacyclo[15.3.2.2³,⁷.1²,¹².0¹³,²¹.0¹¹,²⁵]', ours = 'hexacyclo[15.3.2.2⁷,¹¹.1²,¹².0¹³,²¹.0³,²⁴]';
  const built = buildOf(bb);
  const smi = smilesOf(Array(built.n).fill('C'), built.bonds.map(([a, b]) => [a - 1, b - 1]));
  const G = molGraph(smi);
  const R = nameOf(describe(G));
  check(R && R.stem.en === ours, `${bb} (Blue Book) → ${R?.stem.en}`, `expected ${ours}`);
  check(R && R.numberings.every((nb) => mapsOnto(G, nb, buildOf(ours))), `${ours}: numberings fit, same structure as ${bb}`);
  const set = (d) => parseStem(d).parts.slice(3).flatMap((p) => p.sup).sort((x, y) => x - y);
  const lower = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
  check(lower(set(ours), set(bb)), `superscripts ${set(ours)} lower than ${set(bb)}`);
  opsinCheck(`${bb}pentacosane`, canon(smi), bb);
  opsinCheck(`${ours}pentacosane`, canon(smi), ours);
}

// the hint for fusion names (two ortho-fused rings of five or more atoms)
// and the retained names of P-23.7
for (const [smi, fused, label] of [
  ['C1CCC2CCCCC2C1', true, 'bicyclo[4.4.0]decane'], ['C1CC2CCCC2C1', true, 'bicyclo[3.3.0]octane'],
  ['C1CCC2CCC2C1', false, 'bicyclo[4.2.0]octane'], ['C1CC2CC1C1CCCC21', true, 'tricyclo[5.2.1.0²,⁶]decane'],
  ['C1C2CC3C1C3C2', false, 'nortricyclene'], ['C12C3C4C1C5C2C3C45', false, 'cubane'], ['C1C2CC3CC1CC(C2)C3', false, 'adamantane'],
  ['C1CC2CCC1C2', false, 'norbornane'],
]) {
  const G = molGraph(smi);
  const r = vonBaeyer(G.atoms, G.rnb, G.el);
  check(r && r.fusedPair === fused, `${label}: fusedPair ${r?.fusedPair}`, `expected ${fused}`);
}
{
  const ad = molGraph('C1C2CC3CC1CC(C2)C3'), cu = molGraph('C12C3C4C1C5C2C3C45'), az = molGraph('C1C2CC3CC1NC(C2)C3');
  check(vonBaeyer(ad.atoms, ad.rnb, ad.el).retained?.en === 'adamantane', 'adamantane: retained name given as a hint');
  check(vonBaeyer(cu.atoms, cu.rnb, cu.el).retained?.en === 'cubane', 'cubane: retained name given as a hint');
  check(vonBaeyer(az.atoms, az.rnb, az.el).retained === null, '2-azaadamantane: no retained-name hint (replacement name)');
}

// ---------------------------------------------------------------- spiro unions with polycyclic components
// The structures are OPSIN's for the Blue Book names (P-24.3, P-24.5,
// P-31.1.5.2.1; test_vb_opsin.json); the module must give back the parent
// name (indicated hydrogen and hydro prefixes are the engine's). The
// components with retained, fusion or Hantzsch–Widman names are named by a
// small stand-in for the engine (nameComponent, below); cycloalkanes and
// von Baeyer components by the module itself.
const TPL = [
  ['indene', '茚', 'C1 C2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['naphthalene', '萘', 'C1 C2 C3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['azulene', '薁', 'C1 C2 C3 C3a C4 C5 C6 C7 C8 C8a', '3a-8a'],
  ['fluorene', '芴', 'C1 C2 C3 C4 C4a C4b C5 C6 C7 C8 C8a C9 C9a', '4a-9a 4b-8a'],
  ['xanthene', '呫吨', 'C1 C2 C3 C4 C4a O10 C10a C5 C6 C7 C8 C8a C9 C9a', '4a-9a 8a-10a'],
  ['quinoxaline', '喹喔啉', 'N1 C2 C3 N4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['1-benzothiophene', '1-苯并噻吩', 'S1 C2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['1-benzopyran', '1-苯并吡喃', 'O1 C2 C3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['piperidine', '哌啶', 'N1 C2 C3 C4 C5 C6', ''],
  ['imidazolidine', '咪唑烷', 'N1 C2 N3 C4 C5', ''],
  ['1,3-dioxolane', '1,3-二氧杂环戊烷', 'O1 C2 O3 C4 C5', ''],
].map(([en, zh, ring, fuse]) => {
  const atoms = ring.split(' ').map((t) => { const m = t.match(/^([A-Z])(\d+)([a-z]?)$/); return { el: m[1], key: +m[2] + (m[3] ? (m[3].charCodeAt(0) - 96) * 0.01 : 0), lab: m[2] + m[3] }; });
  const idx = new Map(atoms.map((a, i) => [a.lab, i]));
  const nb = atoms.map(() => []);
  const bond = (i, j) => { nb[i].push(j); nb[j].push(i); };
  for (let i = 0; i < atoms.length; i++) bond(i, (i + 1) % atoms.length);
  for (const f of fuse.split(' ').filter(Boolean)) { const [a, b] = f.split('-'); bond(idx.get(a), idx.get(b)); }
  return { en, zh, atoms, nb };
});
function nameComponentStub(G) {
  return (ids) => {
    const set = new Set(ids);
    const nbOf = (a) => G.rnb.get(a).filter((b) => set.has(b));
    for (const T of TPL) {
      if (T.atoms.length !== ids.length) continue;
      const out = [];
      const map = new Array(T.atoms.length).fill(-1), used = new Set();
      const go = (i) => {
        if (i === T.atoms.length) { out.push(new Map(T.atoms.map((t, k) => [map[k], t.key]))); return; }
        for (const a of ids) {
          if (used.has(a) || G.el(a) !== T.atoms[i].el || nbOf(a).length !== T.nb[i].length) continue;
          if (!T.nb[i].every((j) => map[j] < 0 || nbOf(a).includes(map[j]))) continue;
          map[i] = a; used.add(a); go(i + 1); map[i] = -1; used.delete(a);
        }
      };
      go(0);
      if (out.length) return { en: T.en, zh: T.zh, numberings: out.map((key) => ({ order: [...key.keys()].sort((x, y) => key.get(x) - key.get(y)), key })), repl: false };
    }
    return undefined;
  };
}
const locText = (k) => {
  const n = Math.floor(k + 1e-9), r = Math.round((k - n) * 1000);
  return String(n) + (Math.floor(r / 10) ? String.fromCharCode(96 + Math.floor(r / 10)) : '') + '′'.repeat(r % 10);
};
// the engine's part for this test: 'a' prefixes for the heteroatoms of the
// components named as hydrocarbons, the numbering with the lowest locants
// for them (all, then O, S, N)
function spiroParent(G, R) {
  const het = R.replAtoms.filter((a) => G.el(a) !== 'C');
  const vec = (nb) => [...het.map((a) => nb.key.get(a)).sort((p, q) => p - q), ...['O', 'S', 'N'].flatMap((e) => het.filter((a) => G.el(a) === e).map((a) => nb.key.get(a)).sort((p, q) => p - q))];
  const lower = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
  let best = null, nb0 = null;
  for (const nb of R.numberings) {
    const v = vec(nb);
    if (!best || lower(v, best)) { best = v; nb0 = nb; }
  }
  const parts = [];
  for (const e of ['O', 'S', 'N']) {
    const l = het.filter((a) => G.el(a) === e).map((a) => nb0.key.get(a)).sort((p, q) => p - q);
    if (l.length) parts.push(`${l.map(locText).join(',')}-${MULT[l.length]}${REPL[e]}`);
  }
  const pre = parts.join('-');
  const name = pre ? pre + (/^\d/.test(R.name.en) ? '-' : '') + R.name.en : R.name.en;
  return { name, nb0 };
}
// skeleton SMILES (all bonds single, no charges) of a structure with substituents
function skeletonOf(smi) {
  const mol = RD.get_mol(smi);
  if (!mol) return null;
  const j = JSON.parse(mol.get_json());
  mol.delete();
  const m = j.molecules[0];
  const E = { ...ELEM, 9: 'F', 17: 'Cl', 35: 'Br', 53: 'I' };
  return smilesOf(m.atoms.map((a) => E[a.z ?? 6] || '?'), m.bonds.map((b) => b.atoms));
}
const SPC = [
  // [name given to OPSIN for the structure, expected parent name]
  ['spiro[cyclohexane-1,1′-indene]', 'spiro[cyclohexane-1,1′-indene]'],
  ['spiro[piperidine-4,9′-xanthene]', 'spiro[piperidine-4,9′-xanthene]'],
  ['4′a,5′,6′,7′,8′,8′a-hexahydro-1′H-spiro[imidazolidine-4,2′-quinoxaline]', 'spiro[imidazolidine-4,2′-quinoxaline]'],
  ['7,7′-spirobi[bicyclo[4.1.0]heptane]', '7,7′-spirobi[bicyclo[4.1.0]heptane]'],
  ['1,1′-spirobi[indene]', '1,1′-spirobi[indene]'],
  ['1H,1′H-2,2′-spirobi[naphthalene]', '2,2′-spirobi[naphthalene]'],
  ['3H,3′H-2,2′-spirobi[[1]benzothiophene]', '2,2′-spirobi[[1]benzothiophene]'],
  ['1′H,2H-1,2′-spirobi[azulene]', '1,2′-spirobi[azulene]'],
  ['2′H,3H-2,3′-spirobi[[1]benzothiophene]', '2,3′-spirobi[[1]benzothiophene]'],
  ['2,4′-spirobi[[1]benzopyran]', '2,4′-spirobi[[1]benzopyran]'],
  ['spiro[bicyclo[2.2.2]octane-2,3′-bicyclo[3.2.1]octane]', 'spiro[bicyclo[2.2.2]octane-2,3′-bicyclo[3.2.1]octane]'],
  ['3,3′-dioxaspiro[bicyclo[2.2.2]octane-2,6′-bicyclo[3.2.1]octane]', '3,3′-dioxaspiro[bicyclo[2.2.2]octane-2,6′-bicyclo[3.2.1]octane]'],
  ['3-thiaspiro[bicyclo[2.2.2]octane-2,9′-fluorene]', '3-thiaspiro[bicyclo[2.2.2]octane-2,9′-fluorene]'],
  ['2′,12′-dioxaspiro[bicyclo[2.2.1]heptane-2,1′-cyclododecane]', '2′,12′-dioxaspiro[bicyclo[2.2.1]heptane-2,1′-cyclododecane]'],
  ['5,6′-dithia-2,2′-spirobi[bicyclo[2.2.2]octane]', '5,6′-dithia-2,2′-spirobi[bicyclo[2.2.2]octane]'],
  ['6,6′-dioxa-3,3′-spirobi[bicyclo[3.2.1]octane]', '6,6′-dioxa-3,3′-spirobi[bicyclo[3.2.1]octane]'],
  ['6-oxa-6′-thia-2,2′-spirobi[bicyclo[2.2.1]heptane]', '6-oxa-6′-thia-2,2′-spirobi[bicyclo[2.2.1]heptane]'],
  ['spiro[bicyclo[2.2.1]heptane-2,2′-[1,3]dioxolane]', 'spiro[bicyclo[2.2.1]heptane-2,2′-[1,3]dioxolane]'],
  ['spiro[adamantane-2,1′-cyclohexane]', 'spiro[adamantane-2,1′-cyclohexane]'],
  ['2,2′-spirobi[bicyclo[2.2.1]heptane]', '2,2′-spirobi[bicyclo[2.2.1]heptane]'],
  ['3,3′-spirobi[bicyclo[3.3.1]nonane]', '3,3′-spirobi[bicyclo[3.3.1]nonane]'],
  ['5,6′-dioxa-2,2′-spirobi[bicyclo[2.2.2]octane]', '5,6′-dioxa-2,2′-spirobi[bicyclo[2.2.2]octane]'],
];
for (const [src, want] of SPC) {
  opsinNames.push(src);
  const got = OPSIN[src];
  if (!got) { if (!LIST_NAMES) console.log(`· ${src}: no OPSIN structure saved`); continue; }
  const G = molGraph(got);
  const [r, ms] = timed(() => spiroComponents(G.atoms, G.rnb, G.el, nameComponentStub(G)));
  if (ms > maxMs) { maxMs = ms; maxWhat = src; }
  if (!r || r.refuse) { check(false, `spiro union: ${src}`, JSON.stringify(r)); continue; }
  const { name, nb0 } = spiroParent(G, r);
  check(name === want, `spiro union: ${name}`, `expected ${want}`);
  // the numbering: a chlorine on the highest-numbered carbon with a hydrogen
  // of the first component, a methyl on that of the second, in the Blue
  // Book name (with its indicated hydrogen) – OPSIN's skeleton
  const pick = (comp) => { const c = nb0.order.filter((a) => comp.ids.includes(a) && a !== r.spiro[0] && G.el(a) === 'C' && G.rnb.get(a).length === 2); return c[c.length - 1]; };
  const t1 = pick(r.components[0]), t2 = pick(r.components[1]);
  const mname = `${locText(nb0.key.get(t1))}-chloro-${locText(nb0.key.get(t2))}-methyl${/^\d/.test(src) ? '-' : ''}${src}`;
  opsinNames.push(mname);
  const og = OPSIN[mname];
  if (og === undefined) { if (!LIST_NAMES) console.log(`· ${mname} – no OPSIN result saved`); continue; }
  check(og && skeletonOf(og) === smilesOf(G.els, G.bonds, [[t1, 'Cl'], [t2, 'C']]), `OPSIN ${mname}`, `${og}`);
}
{
  const S = molGraph('C1CCC2(CC1)CCC1(CC2)C2CCCC12'); // two spiro atoms, a bicyclic component (P-24.6): not named
  check(spiroComponents(S.atoms, S.rnb, S.el) === null, 'dispiro with a polycyclic component: null');
  const D = molGraph('C1CCC2(CC1)CCC1CCCCC12'); // decalin component: a fusion name is due
  check(spiroComponents(D.atoms, D.rnb, D.el) === null, 'spiro with a decalin component: null (fusion name)');
}

// refusals and things left to others
{
  const G = molGraph('C1CCC2CC3CCCCC3CC2C1'); // perhydroanthracene: von Baeyer name given, fusion flagged
  const r = vonBaeyer(G.atoms, G.rnb, G.el);
  check(r && r.stem.en === 'tricyclo[8.4.0.0³,⁸]' && r.fusedPair === true, `perhydroanthracene: ${r?.stem.en}, fusedPair ${r?.fusedPair}`);
  const S = molGraph('C1CCC2(CC1)CCC1(CC2)C2CCCC12'); // spiro union with a bicyclic component
  check(polySpiro(S.atoms, S.rnb, S.el) === null && vonBaeyer(S.atoms, S.rnb, S.el) === null, 'spiro system with a polycyclic component: not named here');
  const H = molGraph('C1CC2CCC1[S]2'); // (an S bridgehead would need λ)
  const P = molGraph('C1CC[N+]2(C1)CCCC2'); // spiro N – a cation
  check(nameOf(vonBaeyer(H.atoms, H.rnb, H.el)) !== null, '7-thiabicyclo[2.2.1]heptane named (S with two ring bonds)');
  const Q = molGraph('C1CCS2(C1)CCCC2'); // S with four ring bonds (λ⁴)
  check(vonBaeyer(Q.atoms, Q.rnb, Q.el) === null || !!vonBaeyer(Q.atoms, Q.rnb, Q.el)?.refuse || !!polySpiro(Q.atoms, Q.rnb, Q.el)?.refuse, 'spiro S refused');
  const r2 = polySpiro(P.atoms, P.rnb, P.el);
  check(r2 && !!r2.refuse, 'spiro N refused');
}

if (LIST_NAMES) {
  for (const nm of [...new Set(opsinNames)]) console.log(nm);
} else {
  check(maxMs < 100, `slowest call ${maxMs.toFixed(1)} ms (${maxWhat})`);
  console.log(`\n${total - bad} / ${total} passed`);
  if (bad) process.exitCode = 1;
}
