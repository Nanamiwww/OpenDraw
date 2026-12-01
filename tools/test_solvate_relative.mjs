import assert from 'node:assert/strict';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, smilesToMol } from '../frontend/dist/js/io.js';
import { namingGroups, namingInputGroup, namingSnapshot } from '../frontend/dist/js/namer.js';
import { makeSdf, makeMol } from '../frontend/dist/js/exporter.js';
import { parseMolfile } from '../frontend/dist/js/molfile.js';
import { nameSrc, nameStale } from '../frontend/dist/js/identity.js';
import { SOLVATE_FIELD } from '../frontend/dist/js/solvate.js';

const rt = await createRuntime();
const hosts = [
  ['CC(=O)[O-].[Na+]', 'sodium acetate', '乙酸钠'],
  ['[Na+].[Cl-]', 'sodium chloride', '氯化钠'],
  ['[K+].[Br-]', 'potassium bromide', '溴化钾'],
  ['O=C(O)c1ccccc1', 'benzoic acid', '苯甲酸'],
];
const solvents = [
  ['O', 'water', '水'], ['CO', 'methanol', '甲醇'], ['CCO', 'ethanol', '乙醇'],
  ['CC#N', 'acetonitrile', '乙腈'], ['CC(=O)C', 'acetone', '丙酮'],
];
const group = doc => namingGroups(doc, [...doc.atoms.keys()])[0];
function fromMol(mol) {
  const doc = new Doc();
  addMolToDoc(doc, mol);
  return doc;
}
function entry(smiles, declaration) {
  const mol = smilesToMol(smiles);
  if (declaration != null) mol.props = [[SOLVATE_FIELD, declaration]];
  return fromMol(mol);
}
function names(doc) {
  const prepared = namingInputGroup(doc, group(doc));
  if (!prepared.input) return [null, null];
  return ['en', 'zh'].map(lang => {
    const result = rt.nameStructure(prepared.input, lang);
    assert(!result.error, result.reason);
    return result.name || null;
  });
}
let records = 0;
for (const [smiles, en, zh] of hosts) for (const [fragment, solvent, solventZh] of solvents) {
  for (const [i, n] of [1, 2, 3].entries()) {
    const doc = entry([smiles, ...Array(n).fill(fragment)].join('.'), solvent + ' ' + n);
    const expected = solvent === 'water'
      ? [en + ' ' + ['mono', 'di', 'tri'][i] + 'hydrate', zh + ['一', '二', '三'][i] + '水合物']
      : [en + ' ' + solvent + ' solvate (1/' + n + ')', zh + '·' + solventZh + '溶剂合物(1/' + n + ')'];
    assert.deepEqual(names(doc), expected);
    const snapshot = namingSnapshot(doc, group(doc));
    assert.deepEqual(names(Doc.fromJSON(snapshot.snapshot)), expected);
    assert.deepEqual(names(fromMol(parseMolfile(makeSdf(doc)))), expected);
    assert.deepEqual(names(doc.clone()), expected);
    records++;
  }
}
const hyd = entry('CC(=O)[O-].[Na+].O.O', 'water 2');
const ids = [...hyd.atoms.keys()], source = nameSrc(hyd, ids);
const text = hyd.addText(0, 0, 'sodium acetate dihydrate', { gen: { atoms: ids, src: source, lang: 'en', ver: 15 } });
assert.equal(nameStale(hyd, text), null);
const rec = [...hyd.records.values()][0], clone = hyd.clone();
assert.equal(nameStale(clone, clone.texts.get(text.id)), null);
rec.props = []; hyd.touch();
assert.equal(nameStale(hyd, text), 'changed');
assert.deepEqual(names(hyd), [null, null]);
rec.props = [[SOLVATE_FIELD, 'water 2']]; hyd.touch();
assert.equal(nameStale(hyd, text), null);
const partial = new Set(group(hyd).frags[0]);
assert.doesNotMatch(makeSdf(hyd, { atoms: partial }), /OPENDRAW_SOLVATE/);
for (const [s, d] of [
  ['CC.O', null], ['CC.O', 'water 2'], ['CC.O', 'water 0'], ['CC.O', 'water 12'],
  ['CC.O', 'methanol 1'], ['[Na+].O', 'water 1'], ['CC.[18OH2]', 'water 1'],
  ['CC.COC', 'ethanol 1'], ['O.O', 'water 1'], ['CC', 'water 1'],
  ['[Na+].[Na+].[Cl-].[Cl-].O', 'water 1'],
]) assert.deepEqual(names(entry(s, d)), [null, null], s + ' ' + d);
rec.props.push(['opendraw_solvate', 'water 2']); hyd.touch();
assert.deepEqual(names(hyd), [null, null]);

const stereo = 'F[C@H](Cl)[C@@H](Br)I';
const rel = s => entry(s + ' |o1:1,3|');
const result = names(rel(stereo));
assert.deepEqual(result, ['rel-(1R,2S)-1-bromo-2-chloro-2-fluoro-1-iodoethane', 'rel-(1R,2S)-1-溴-2-氯-2-氟-1-碘乙烷']);
assert.deepEqual(names(rel('F[C@@H](Cl)[C@H](Br)I')), result);
assert.deepEqual(names(fromMol(parseMolfile(makeMol(rel(stereo), null, { version:'V3000' })))), result);
assert.match(names(rel('F[C@H](Cl)[C@H](Br)I'))[0], /^rel-\(1R,2R\)/);
for (const s of [stereo + ' |o1:1,o2:3|', stereo + ' |o1:1|', stereo + ' |&1:1,3|',
  'C[C@H](O)[C@H](O)C |o1:1,3|']) assert.deepEqual(names(entry(s)), [null, null], s);
const split = rel(stereo);
const extra = split.addAtom(20, 20, { el: 'C' });
extra.mdlRelative = [...split.atoms.values()].find(a => a.mdlRelative)?.mdlRelative;
assert(!namingSnapshot(split, group(split)).snapshot);
console.log(records + ' distinct declared solvate records × two languages, file/worker snapshots, stereo and refusal controls passed');
