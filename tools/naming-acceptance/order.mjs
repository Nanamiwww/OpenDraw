// Equivalent drawings: every structure of the frozen set is named again with
// its atoms and bonds in random orders (and each bond's direction reversed at
// random); the name – or the refusal – must not change.
//
//   node tools/naming-acceptance/order.mjs [permutations per structure, default 8]
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const mod = (f) => import(pathToFileURL(path.join(root, 'frontend/dist/js', f)).href);
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
(await mod('rdkit.js')).setRDKit(RD);
const { Doc } = await mod('model.js');
const io = await mod('io.js');
const { namingInput, namingTargets } = await mod('namer.js');
const { nameStructure } = await mod('naming.js');
const K = +process.argv[2] || 8;
let seed = 2024;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
function perm(inp) {
  const n = inp.atoms.length;
  const p = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const atoms = new Array(n);
  inp.atoms.forEach((a, i) => { atoms[p[i]] = { ...a }; });
  const bonds = inp.bonds.map((b) => (rnd() < 0.5 ? { ...b, a: p[b.a], b: p[b.b] } : { ...b, a: p[b.b], b: p[b.a] }));
  for (let i = bonds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bonds[i], bonds[j]] = [bonds[j], bonds[i]]; }
  return { ...inp, atoms, bonds, cip: { atoms: inp.cip.atoms.map(([i, l]) => [p[i], l]), bonds: inp.cip.bonds.map(([a, b, l]) => [p[a], p[b], l]) } };
}
// (--set=set-ext-v1.json: the 1.0.25 extension set; all of its entries, the
// holdout included – only the counts are printed)
const setArg = process.argv.find((a) => a.startsWith('--set='))?.slice(6) || 'set-v1.json';
const set = JSON.parse(fs.readFileSync(path.join(here, setArg), 'utf8'));
const out = (r) => (r.ok ? r.name : '✗');
let n = 0, runs = 0, diff = 0;
const bad = [];
const t0 = Date.now();
for (const e of set) {
  let r;
  try {
    const d = new Doc();
    io.addMolToDoc(d, io.smilesToMol(e.smiles), {});
    const fr = namingTargets(d, [...d.atoms.keys()]);
    if (fr.length !== 1) continue;
    r = namingInput(d, fr[0]);
  } catch { continue; }
  if (!r.input) continue;
  n++;
  const base = { en: out(nameStructure(r.input, 'en')), zh: out(nameStructure(r.input, 'zh')) };
  for (let k = 0; k < K; k++) {
    const inp = perm(r.input);
    runs++;
    for (const l of ['en', 'zh']) {
      const g = out(nameStructure(inp, l));
      if (g !== base[l]) { diff++; if (bad.length < 30) bad.push(`${e.id} ${l}: ${base[l]} ≠ ${g}`); }
    }
  }
}
console.log(`${n} structures × ${K} orders = ${runs} permuted inputs (English and Chinese each): ${diff} different results, ${Date.now() - t0} ms`);
for (const b of bad) console.log('  ' + b);
