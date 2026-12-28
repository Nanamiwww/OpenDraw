// Ring cations whose ring is partly or fully hydrogenated: the added hydrogen
// of "-ium" takes no part in the hydro prefixes (P-73.1.1). Up to the original
// 1.0.44 two positions were left out of the name.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, smilesToMol } from '../frontend/dist/js/io.js';
import { rdkit } from '../frontend/dist/js/rdkit.js';
import { nameStructure, legacyIumHydroIssue } from '../frontend/dist/js/naming.js';
import { namingGroups, namingInputGroup } from '../frontend/dist/js/namer.js';
import { nameSrc, nameStale } from '../frontend/dist/js/identity.js';
import { readName } from '../frontend/dist/js/opsin.js';

await createRuntime();
const read = async (name) => new Uint8Array(readFileSync(new URL(`../frontend/dist/lib/opsin/${name}`, import.meta.url)));
const canonical = (s) => { const m = rdkit().get_mol(s); try { return m.get_smiles(); } finally { m.delete(); } };
// [structure, English, Chinese, English name up to the original 1.0.44 where it was wrong]
const cases = [
  ['C[NH+]1CCc2ccccc2C1', '2-methyl-1,2,3,4-tetrahydroisoquinolin-2-ium', '2-甲基-1,2,3,4-四氢异喹啉-2-正离子', '2-methyl-3,4-dihydroisoquinolin-2-ium'],
  ['CN1CCc2ccccc2C1', '2-methyl-1,2,3,4-tetrahydroisoquinoline', '2-甲基-1,2,3,4-四氢异喹啉'],
  ['C[N+]1(C)CCc2ccccc2C1', '2,2-dimethyl-1,2,3,4-tetrahydroisoquinolin-2-ium', '2,2-二甲基-1,2,3,4-四氢异喹啉-2-正离子', '2,2-dimethyl-3,4-dihydroisoquinolin-2-ium'],
  ['C[NH+]1CC=CCC1', '1-methyl-1,2,3,6-tetrahydropyridin-1-ium', '1-甲基-1,2,3,6-四氢吡啶-1-正离子', '1-methyl-3,6-dihydropyridin-1-ium'],
  ['CN1CC=CCC1', '1-methyl-1,2,3,6-tetrahydropyridine', '1-甲基-1,2,3,6-四氢吡啶'],
  ['Clc1ccccc1C[NH+]1CCc2sccc2C1', '5-[(2-chlorophenyl)methyl]-4,5,6,7-tetrahydrothieno[3,2-c]pyridin-5-ium', '5-[(2-氯苯基)甲基]-4,5,6,7-四氢噻吩并[3,2-c]吡啶-5-正离子', '5-[(2-chlorophenyl)methyl]-6,7-dihydrothieno[3,2-c]pyridin-5-ium'],
  ['Clc1ccccc1CN1CCc2sccc2C1', '5-[(2-chlorophenyl)methyl]-4,5,6,7-tetrahydrothieno[3,2-c]pyridine', '5-[(2-氯苯基)甲基]-4,5,6,7-四氢噻吩并[3,2-c]吡啶'],
  ['C[NH+]1CCC2CCCCC2C1', '2-methyldecahydroisoquinolin-2-ium', '2-甲基十氢异喹啉-2-正离子', '2-methyloctahydroisoquinolin-2-ium'],
  ['C[NH+]1CCCC2CCCCC21', '1-methyldecahydroquinolin-1-ium', '1-甲基十氢喹啉-1-正离子', '1-methyloctahydroquinolin-1-ium'],
  ['C[NH+]1CCc2[nH]c3ccccc3c2C1', '2-methyl-2,3,4,5-tetrahydro-1H-pyrido[4,3-b]indol-2-ium', '2-甲基-2,3,4,5-四氢-1H-吡啶并[4,3-b]吲哚-2-正离子', '2-methyl-1,3,4,5-tetrahydro-2H-pyrido[4,3-b]indol-2-ium'],
  ['C[N+]1=CC=CC=C1', '1-methylpyridin-1-ium', '1-甲基吡啶-1-正离子'],
  ['[NH2+]1CCc2ccccc2C1', '1,2,3,4-tetrahydroisoquinolin-2-ium', '1,2,3,4-四氢异喹啉-2-正离子', '3,4-dihydroisoquinolin-2-ium'],
  ['C[NH+]1CCC=C1', '1-methyl-2,3-dihydro-1H-pyrrol-1-ium', '1-甲基-2,3-二氢-1H-吡咯-1-正离子'],
  ['Cl.CN1CCc2ccccc2C1', '2-methyl-1,2,3,4-tetrahydroisoquinoline hydrochloride', '2-甲基-1,2,3,4-四氢异喹啉盐酸盐(1/1)'],
  ['[Cl-].C[NH+]1CCc2ccccc2C1', '2-methyl-1,2,3,4-tetrahydroisoquinolin-2-ium chloride', '氯化-2-甲基-1,2,3,4-四氢异喹啉-2-正离子', '2-methyl-3,4-dihydroisoquinolin-2-ium chloride'],
  ['C[NH+]1CCc2ccccc21', '1-methyl-2,3-dihydro-1H-indol-1-ium', '1-甲基-2,3-二氢-1H-吲哚-1-正离子'],
  ['CC[NH+]1CCN2CCCCC2C1', '2-ethyloctahydro-2H-pyrido[1,2-a]pyrazin-2-ium', '2-乙基八氢-2H-吡啶并[1,2-a]吡嗪-2-正离子'],
  ['C[N+]1(CC)CCc2ccccc2C1', '2-ethyl-2-methyl-1,2,3,4-tetrahydroisoquinolin-2-ium', '2-乙基-2-甲基-1,2,3,4-四氢异喹啉-2-正离子', '2-ethyl-2-methyl-3,4-dihydroisoquinolin-2-ium'],
  ['COC(=O)[C@H](c1ccccc1Cl)[NH+]1CCc2sccc2C1', '5-[(1S)-1-(2-chlorophenyl)-2-methoxy-2-oxoethyl]-4,5,6,7-tetrahydrothieno[3,2-c]pyridin-5-ium', '5-[(1S)-1-(2-氯苯基)-2-甲氧基-2-氧亚基乙基]-4,5,6,7-四氢噻吩并[3,2-c]吡啶-5-正离子', '5-[(1S)-1-(2-chlorophenyl)-2-methoxy-2-oxoethyl]-6,7-dihydrothieno[3,2-c]pyridin-5-ium'],
  ['C[NH+]1CCCCC1', '1-methylpiperidin-1-ium', '1-甲基哌啶-1-正离子'],
  ['C[NH+]1CCOCC1', '4-methylmorpholin-4-ium', '4-甲基吗啉-4-正离子'],
  ['O=C1CC[NH2+]CC1', '4-oxopiperidin-1-ium', '4-氧亚基哌啶-1-正离子'],
  ['C[NH+]1CCc2ccccc2CC1', '3-methyl-2,3,4,5-tetrahydro-1H-3-benzazepin-3-ium', '3-甲基-2,3,4,5-四氢-1H-3-苯并氮杂䓬-3-正离子', '3-methyl-1,2,4,5-tetrahydro-3H-3-benzazepin-3-ium'],
  ['[NH2+]1CCCc2ccccc21', '1,2,3,4-tetrahydroquinolin-1-ium', '1,2,3,4-四氢喹啉-1-正离子', '3,4-dihydroquinolin-1-ium'],
  ['C[N+]1(C)CC=CC1', '1,1-dimethyl-2,5-dihydro-1H-pyrrol-1-ium', '1,1-二甲基-2,5-二氢-1H-吡咯-1-正离子'],
  ['C[n+]1ccc2ccccc2c1', '2-methylisoquinolin-2-ium', '2-甲基异喹啉-2-正离子'],
  ['CC[NH+]1CCC(=O)c2ccccc21', '1-ethyl-4-oxo-1,2,3,4-tetrahydroquinolin-1-ium', '1-乙基-4-氧亚基-1,2,3,4-四氢喹啉-1-正离子', '1-ethyl-4-oxo-3,4-dihydroquinolin-1-ium'],
  ['C[NH+]1C=CC=CC1', '1-methyl-1,2-dihydropyridin-1-ium', '1-甲基-1,2-二氢吡啶-1-正离子', '1-methylpyridin-1-ium'],
  ['[NH2+]1CC=CC=C1', '1,2-dihydropyridin-1-ium', '1,2-二氢吡啶-1-正离子', 'pyridin-1-ium'],
  ['C[NH+]1CCc2cc(O)ccc2C1', '6-hydroxy-2-methyl-1,2,3,4-tetrahydroisoquinolin-2-ium', '6-羟基-2-甲基-1,2,3,4-四氢异喹啉-2-正离子', '6-hydroxy-2-methyl-3,4-dihydroisoquinolin-2-ium'],
  ['C[NH+]1CCc2cc(C(=O)O)ccc2C1', '6-carboxy-2-methyl-1,2,3,4-tetrahydroisoquinolin-2-ium', '6-羧基-2-甲基-1,2,3,4-四氢异喹啉-2-正离子', '6-carboxy-2-methyl-3,4-dihydroisoquinolin-2-ium'],
  ['C1C[NH2+]CC2=C1SC=C2', '4,5,6,7-tetrahydrothieno[3,2-c]pyridin-5-ium', '4,5,6,7-四氢噻吩并[3,2-c]吡啶-5-正离子', '6,7-dihydrothieno[3,2-c]pyridin-5-ium'],
];
for (const [smiles, en, zh, old] of cases) {
  const doc = new Doc(); addMolToDoc(doc, smilesToMol(smiles), {});
  const group = namingGroups(doc, doc.atoms.keys())[0], { input } = namingInputGroup(doc, group);
  assert.equal(nameStructure(input, 'en').name, en, smiles);
  assert.equal(nameStructure(input, 'zh').name, zh, smiles);
  // read back by an independent program
  assert.equal(canonical((await readName(en, read)).smiles), canonical(smiles), en);
  if (!old) { assert.equal(legacyIumHydroIssue(input, 'en', en), false); continue; }
  // a name from before, still in a drawing, is marked as out of date; today's is not
  assert.equal(legacyIumHydroIssue(input, 'en', old), true, old);
  const atoms = group.frags.flat(), src = nameSrc(doc, atoms);
  const text = (t) => doc.addText(0, 60, t, { gen: { lang: 'en', ver: 21, eng: 'OpenDraw 1.0.44', atoms, src } });
  assert.equal(nameStale(doc, text(old)), 'rules', old);
  assert.equal(nameStale(doc, text(en)), null, en);
}
console.log(`Ring cations: ${cases.length} names in both languages, read back by OPSIN; names with missing hydro prefixes are marked as out of date.`);
