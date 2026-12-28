import assert from 'node:assert/strict';
import {createRuntime, permuteInput} from './naming-major-acceptance/runtime.mjs';

// Each SMILES ends at its metal-bonded carbon. Gold stems are specified
// separately from the naming implementation and the equivalent drawings.
const arms = [
  ['C','methyl','甲基'], ['CC','ethyl','乙基'], ['CCC','propyl','丙基'],
  ['CCCC','butyl','丁基'], ['CCCCC','pentyl','戊基'], ['CCCCCC','hexyl','己基'],
  ['C1CC1','cyclopropyl','环丙基'], ['C1CCCC1','cyclopentyl','环戊基'],
  ['C1CCCCC1','cyclohexyl','环己基'], ['c1ccccc1','phenyl','苯基'],
];
const halides = [['F','fluoride','氟化'],['Cl','chloride','氯化'],['Br','bromide','溴化'],['I','iodide','碘化']];
const cases = [];
for (const [r,en,zh] of arms) {
  cases.push([r+'[Li]', en+'lithium', zh+'锂']);
  for (const [x,word,han] of halides) cases.push([r+'[Mg]'+x, en+'magnesium '+word, han+zh+'镁']);
}
// The roots in these symmetrical examples can be read in either direction.
for (const [r,en,zh] of arms) {
  cases.push([r+'[Mg]'+r, 'di'+en+'magnesium', '二'+zh+'镁'],
    [r+'[Zn]'+r, 'di'+en+'zinc', '二'+zh+'锌'],
    [r+'[Sn]('+r+')('+r+')'+r, 'tetra'+en+'stannane', '四'+zh+'锡烷'],
    [r+'[Se]'+r, 'di'+en+' selenide', '二'+zh+'硒醚'],
    [r+'[Se][Se]'+r, 'di'+en+' diselenide', '二'+zh+'二硒醚']);
}
cases.push(['Fc1ccc([Mg]Cl)cc1','(4-fluorophenyl)magnesium chloride','氯化(4-氟苯基)镁'],
  ['CC(C)[Mg]Cl','(propan-2-yl)magnesium chloride','氯化(丙-2-基)镁']);

const rt = await createRuntime(), seen = new Set();
for (const [s,en] of [
  ['CC(C)(C)[Mg]C(C)(C)C','di-tert-butylmagnesium'],
  ['CC(C)(C)[Zn]C(C)(C)C','di-tert-butylzinc'],
  ['CC(C)(C)[Sn](C(C)(C)C)(C(C)(C)C)C(C)(C)C','tetra-tert-butylstannane'],
  ['CC(C)(C)[Se][Se]C(C)(C)C','di-tert-butyl diselenide'],
  ['CC(C)(C)P(C(C)(C)C)C(C)(C)C','tri-tert-butylphosphane'],
  ['CC(C)(C)B(C(C)(C)C)C(C)(C)C','tri-tert-butylborane'],
]) assert.equal(rt.name(s,'en').name,en,s);
assert.match(rt.name('Cl[Mg]c1ccc([N+](=O)[O-])cc1','en').reason,/配体含形式电荷/);
const baseline = process.argv[2] ? await createRuntime(process.argv[2]) : null;
let prior = 0;
for (const [smiles,en,zh] of cases) {
  const canonical = rt.canonical(smiles);
  assert(!seen.has(canonical),smiles);
  seen.add(canonical);
  if (baseline && ['en','zh'].every(l => baseline.name(smiles,l).ok)) prior++;
  const {input} = rt.input(smiles);
  for (const g of [input, permuteInput(input,19)]) {
    assert.equal(rt.nameStructure(g,'en').name,en,smiles);
    assert.equal(rt.nameStructure(g,'zh').name,zh,smiles);
  }
}
for (const [s,en,zh] of [
  ['C[Mg]CC','ethyl(methyl)magnesium','乙基(甲基)镁'],
  ['C[Zn]CC','ethyl(methyl)zinc','乙基(甲基)锌'],
  ['C[Sn](C)(C)CC','ethyltrimethylstannane','乙基(三甲基)锡烷'],
  ['C[Se]CC','ethyl methyl selenide','乙基甲基硒醚'],
  ['C[Se][Se]CC','ethyl methyl diselenide','乙基甲基二硒醚'],
  ['C[Se][Se][Se]C','dimethyltriselane','二甲基三硒烷'],
  // Former exclusions, now covered by the mixed alkoxide rules in 21.
  ['C[Mg]OCC','ethoxy(methyl)magnesium','乙氧基(甲基)镁'],
  ['C[Zn]OCC','ethoxy(methyl)zinc','乙氧基(甲基)锌'],
  ['C[Sn](C)(C)OCC','ethoxytrimethylstannane','乙氧基(三甲基)锡烷'],
]) for (const [lang,expect] of Object.entries({en,zh})) assert.equal(rt.name(s,lang).name,expect,s);
const excluded = ['[Li+].[CH2-]C','C[Se]OCC',
  'C[Se][Se]OCC','C[Mg]O','[6Li]C','C[Mg][81Br]','[13CH3][Li]'];
for (const smiles of excluded) {
  const {input} = rt.input(smiles);
  assert(input,smiles);
  for (const lang of ['en','zh']) assert.equal(rt.nameStructure(input,lang).ok,false,smiles);
}
console.log(seen.size+' distinct bilingual covalent reagents, shuffled graphs and '+excluded.length+' exclusions passed');
if (baseline) console.log('Previous engine returned both names for '+prior+' of '+seen.size);
