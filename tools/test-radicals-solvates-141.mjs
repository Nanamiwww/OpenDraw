import assert from 'node:assert/strict';
import { createRuntime, permuteInput } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, smilesToMol } from '../frontend/dist/js/io.js';
import { makeSdf } from '../frontend/dist/js/exporter.js';
import { parseMolfile } from '../frontend/dist/js/molfile.js';
import { namingGroups, namingInputGroup, namingSnapshot } from '../frontend/dist/js/namer.js';
import { SOLVATE_FIELD, parseSolvate } from '../frontend/dist/js/solvate.js';
import { nameSrc, nameStale } from '../frontend/dist/js/identity.js';

const rt = await createRuntime();
const cases = [
  ['CC1(C)CCCC(C)(C)N1[O]', '2,2,6,6-tetramethylpiperidin-1-oxyl', '(2,2,6,6-四甲基哌啶-1-基)氧基自由基'],
  ['CC1(C)CC(O)CC(C)(C)N1[O]', '4-hydroxy-2,2,6,6-tetramethylpiperidin-1-oxyl', '(4-羟基-2,2,6,6-四甲基哌啶-1-基)氧基自由基'],
  ['CC1(C)CC(=O)CC(C)(C)N1[O]', '2,2,6,6-tetramethyl-4-oxopiperidin-1-oxyl', '(2,2,6,6-四甲基-4-氧代哌啶-1-基)氧基自由基'],
  ['CC1(C)CCCC(C)(C)N1O', '2,2,6,6-tetramethylpiperidin-1-ol', '2,2,6,6-四甲基哌啶-1-醇'],
  ['[O]c1ccccc1[O-]', 'cyclohexa-3,5-diene-1,2-dione radical anion', '环己-3,5-二烯-1,2-二酮自由基阴离子'],
  ['[O]c1ccc([O-])cc1', 'cyclohexa-2,5-diene-1,4-dione radical anion', '环己-2,5-二烯-1,4-二酮自由基阴离子'],
  ['[O-][C]1C=CC(=O)C=C1', 'cyclohexa-2,5-diene-1,4-dione radical anion', '环己-2,5-二烯-1,4-二酮自由基阴离子'],
  ['O=C1C=CC(=O)C=C1', 'cyclohexa-2,5-diene-1,4-dione', '环己-2,5-二烯-1,4-二酮'],
  ['[O-]c1ccc([O-])cc1', 'benzene-1,4-bis(olate)', '苯-1,4-二酚根离子'],
  ['CCN1[C]([O-])c2cc(Br)c3c4c(cc(I)c(c24)C1=O)C(=O)N(C)C3=O',
   '4-bromo-7-ethyl-9-iodo-2-methylbenzo[lmn][3,8]phenanthroline-1,3,6,8(2H,7H)-tetrone radical anion',
   '4-溴-7-乙基-9-碘-2-甲基苯并[lmn][3,8]菲咯啉-1,3,6,8(2H,7H)-四酮自由基阴离子'],
  ['CCN1[C]([O-])c2ccc3c4ccc5c6c(ccc(c7ccc(c2c37)C1=O)c46)C(=O)N(C)C5=O',
   '2-ethyl-9-methylanthra[2,1,9-def:6,5,10-d′e′f′]diisoquinoline-1,3,8,10(2H,9H)-tetrone radical anion',
   '2-乙基-9-甲基蒽并[2,1,9-def:6,5,10-d′e′f′]二异喹啉-1,3,8,10(2H,9H)-四酮自由基阴离子'],
];
const benzoic = 'O=C(O)c1ccccc1';
const solvates = [
  [benzoic + '.' + benzoic + '.O', 'water 1/2', 'benzoic acid hemihydrate', '苯甲酸半水合物'],
  ['[Na+].[Cl-].[Na+].[Cl-].O', 'water 1/2', 'sodium chloride hemihydrate', '氯化钠半水合物'],
  ['CC(=O)[O-].[Na+].O.CCO', 'water 1; ethanol 1', 'sodium acetate—ethanol—water (1/1/1)', '乙酸钠·乙醇·水(1/1/1)'],
  ['CC.CC.O.CCO.CCO', 'ethanol 1; water 1/2', 'ethane—ethanol—water (2/2/1)', '乙烷·乙醇·水(2/2/1)'],
  ['CC.CC.CCO', 'ethanol 1/2', 'ethane ethanol solvate (2/1)', '乙烷·乙醇溶剂合物(2/1)'],
];
const failures = [
  ['[O]c1cccc([O-])c1'], ['CC([O-])[CH2]'], ['CC1(C)CCCC(C)(C)N1[18O]'],
  ['CC.CCC.O','water 1/2'], ['C[C@H](Cl)Br.C[C@@H](Cl)Br.O','water 1/2'],
  ['[Na+].[K+].[Cl-].[Cl-].O','water 1/2'], ['CC.CC.O.CCO','water 1/2; ethanol 1'],
  ['CC.O.CCO','water 1; water 1'], ['CC.[18OH2].CCO','water 1; ethanol 1'],
];
const from = mol => { const doc = new Doc(); addMolToDoc(doc,mol,{}); return doc; };
const group = doc => namingGroups(doc,[...doc.atoms.keys()])[0];
function check(smiles, declaration, expected) {
  const mol = smilesToMol(smiles);
  assert.ok(mol, smiles);
  if (declaration) mol.props = [[SOLVATE_FIELD, declaration]];
  const doc = from(mol);
  for (const copy of [doc, doc.clone(), Doc.fromJSON(namingSnapshot(doc, group(doc)).snapshot), from(parseMolfile(makeSdf(doc)))]) {
    const input = namingInputGroup(copy,group(copy)).input;
    if (!input) { assert.deepEqual(expected,[null,null],smiles); continue; }
    for (const graph of [input,permuteInput(input,141)]) {
      const results = ['en','zh'].map(lang => rt.nameStructure(graph,lang));
      assert.ok(results.every(r => !r.error),smiles + ': ' + results.map(r=>r.reason));
      assert.deepEqual(results.map(r=>r.name || null),expected,smiles);
    }
  }
}
for (const [s,en,zh] of cases) check(s,null,[en,zh]);
for (const [s,d,en,zh] of solvates) check(s,d,[en,zh]);
for (const [s,d] of failures) check(s,d,[null,null]);
// Joining atoms belonging to different records must not select one solvent
// declaration by atom majority, or lose the minority field on full SDF export.
const source = smilesToMol('CCC.O');
source.props = [[SOLVATE_FIELD,'water 1']];
const mixed = from(source), ids = [...mixed.atoms.keys()];
const label = mixed.addText(0,0,'propane monohydrate',{gen:{lang:'en',ver:16,atoms:ids,src:nameSrc(mixed,ids)}});
const atom = mixed.atoms.get(ids[1]), originalRec = atom.rec;
atom.rec = mixed.addRecord('',[[SOLVATE_FIELD,'ethanol 1']]).id; mixed.touch();
for (const copy of [mixed,mixed.clone()]) {
  const g = group(copy);
  assert.match(namingInputGroup(copy,g).reason,/记录/);
  assert.match(namingSnapshot(copy,g).reason,/记录/);
  assert.throws(() => makeSdf(copy),/归属/);
  const water=[...copy.atoms.values()].find(a=>a.el==='O');
  assert.throws(()=>copy.extract({atoms:[water.id]}),/归属/);
  assert.equal(copy.extract({atoms:ids}).records.filter(r=>r.props.some(([k])=>k===SOLVATE_FIELD)).length,2);
  assert.equal(nameStale(copy,copy.texts.get(label.id)),'changed');
}
atom.rec = originalRec; mixed.touch();
assert.equal(rt.nameStructure(namingInputGroup(mixed,group(mixed)).input,'en').name,'propane monohydrate');
assert.ok(makeSdf(mixed).includes('water 1'));
for (const d of ['water 2/4','water 0','water 2/0','water 1;unknown 1','water 1; methanol 1; ethanol 1; acetone 1'])
  assert.equal(parseSolvate(d), null,d);
console.log('Radical states and declared solvate compositions passed bilingual, permutation, native and SDF checks.');
