// naming time of large structures (heavy atoms up to the 150 limit; the
// limit and the work budget in naming.js rest on these measurements:
// docs/naming-scope.md, section 5)
//   node tools/naming-acceptance/bench.mjs
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
// (the project root from this file's place: runs wherever the sources are)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const mod = (f) => import(pathToFileURL(path.join(root, 'frontend/dist/js', f)).href);
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
(await mod('rdkit.js')).setRDKit(RD);
const { Doc } = await mod('model.js');
const io = await mod('io.js');
const { namingInput, namingTargets } = await mod('namer.js');
const { nameStructure } = await mod('naming.js');
const cases = [];
// branched alkanes
let s = 'C'; for (let k = 0; k < 4; k++) s = s.replace(/C(?![(\d])/g, 'C(C)C'); cases.push(['branched alkane', s]);
cases.push(['C99 chain', 'C'.repeat(99)]);
cases.push(['polyol C40', 'OC' + 'C(O)'.repeat(38) + 'CO']);
cases.push(['polyene', 'C' + '=CC'.repeat(30)]);
cases.push(['peptide-like 10', 'NCC(=O)' + 'NC(C)C(=O)'.repeat(9) + 'O']);
cases.push(['many rings sep.', 'c1ccccc1CC' + 'c2ccc(cc2)CC'.repeat(10) + 'c1ccccc1']);
cases.push(['steroid', 'C[C@]12CC[C@H]3[C@@H](CC=C4C[C@@H](O)CC[C@]34C)[C@@H]1CC[C@@H]2O']);
cases.push(['fused polyhet', 'Cn1c(=O)c2c(ncn2CCCCCCCCCCCCO)n(C)c1=O']);
cases.push(['glucose x stereo', 'OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O']);
cases.push(['big ester', 'CCCCCCCCCCCCCCCC(=O)OC[C@H](COC(=O)CCCCCCCCCCCCCCC)OC(=O)CCCCCCCCCCCCCCC']);
cases.push(['dendritic amine', 'N(CCN(CCN(C)C)CCN(C)C)CCN(CCN(C)C)CCN(C)C']);
cases.push(['spiro-bicyclo mix', 'O=C1CCC2(CC1)CC1CCC2C1']);
cases.push(['adamantyl many', 'C1C2CC3CC1CC(C2)(C3)c1ccc(cc1)C12CC3CC(CC(C3)C1)C2']);
cases.push(['long polyether', 'C' + 'OCC'.repeat(45) + 'O']);
cases.push(['aryl ladder', 'c1ccc2cc3ccccc3cc2c1CCCCc1ccc2ccccc2c1']);
cases.push(['multi stereo chain', 'C' + '[C@H](C)'.repeat(20) + 'O']);
cases.push(['sym dendrimer rings', 'c1cc(cc(c1)C(c1ccc(Cl)cc1)c1ccc(Cl)cc1)C(c1cc(C(c2ccc(Cl)cc2)c2ccc(Cl)cc2)cc(C(c2ccc(Cl)cc2)c2ccc(Cl)cc2)c1)c1cc(C(c2ccc(Cl)cc2)c2ccc(Cl)cc2)cc(C(c2ccc(Cl)cc2)c2ccc(Cl)cc2)c1']);
cases.push(['macrocycle stereo', 'C1' + '[C@H](C)C[C@@H](O)'.repeat(7) + 'CCC1']);
cases.push(['cyclohexyl star', 'C(C1CCCCC1)(C1CCCCC1)(C1CCC(CC1)C1CCCCC1)C1CCC(CC1)C1CCC(CC1)C1CCCCC1']);
cases.push(['146 branched', 'C' + 'C(C)(C)'.repeat(48) + 'C']);
cases.push(['bipyridine chain', 'c1ccc(nc1)-c1cccc(n1)CCCCCCCCCCCCc1cccc(n1)-c1ccccn1']);
// per case: the part before the engine (drawing model, valence check, RDKit
// CIP labels – what the app does on the page before the Worker) and the
// engine itself, each language
for (const [label, smi] of cases) {
  let d;
  const t0 = performance.now();
  try { d = new Doc(); io.addMolToDoc(d, io.smilesToMol(smi), {}); } catch (e) { console.log(label, 'read error', e.message); continue; }
  const fr = namingTargets(d, [...d.atoms.keys()]);
  const r = namingInput(d, fr[0]);
  const tIn = performance.now() - t0;
  const heavy = r.input ? r.input.atoms.filter((a) => a.el !== 'H').length : '?';
  if (!r.input) { console.log(label.padEnd(22), 'input ✗', r.reason); continue; }
  for (const lang of ['en', 'zh']) {
    const t1 = performance.now();
    const x = nameStructure(r.input, lang);
    const dt = performance.now() - t1;
    console.log(label.padEnd(22), lang, String(heavy).padStart(4), 'heavy atoms', 'input', tIn.toFixed(0).padStart(5), 'ms', 'engine', dt.toFixed(0).padStart(6), 'ms', x.ok ? x.name.slice(0, 70) : '✗ ' + x.reason);
  }
}
