import assert from 'node:assert/strict';
import { createRuntime, permuteInput } from './runtime.mjs';

// The aromatic acid supplies the senior suffix. Each row explicitly names the
// attachment atom (carbonyl carbon, sulfonyl sulfur, or ester oxygen); the
// three ring positions give separate positional isomers with known locants.
const benzoates = [
  ['C(=O)NC', '(methylcarbamoyl)', '(N-甲基氨基羰基)'],
  ['C(=O)NCC', '(ethylcarbamoyl)', '(N-乙基氨基羰基)'],
  ['C(=O)Nc2ccccc2', '(phenylcarbamoyl)', '(N-苯基氨基羰基)'],
  ['C(=O)N(C)C', '(dimethylcarbamoyl)', '[(二甲基氨基)羰基]'],
  ['C(=O)N(C)CC', '[ethyl(methyl)carbamoyl]', '{[乙基(甲基)氨基]羰基}'],
  ['C(=O)NCCN', '[(2-aminoethyl)carbamoyl]', '[N-(2-氨基乙基)氨基羰基]'],
  ['C(=O)N(CCF)CCF', '[bis(2-fluoroethyl)carbamoyl]', '{[二(2-氟乙基)氨基]羰基}'],
  ['C(=S)NC', '(methylcarbamothioyl)', '(N-甲基氨基硫羰基)'],
  ['S(=O)(=O)NC', '(methylsulfamoyl)', '(N-甲基氨基磺酰基)'],
  ['S(=O)(=O)N(C)C', '(dimethylsulfamoyl)', '[(二甲基氨基)磺酰基]'],
  ['S(=O)(=O)Nc2ccccc2', '(phenylsulfamoyl)', '(N-苯基氨基磺酰基)'],
  ['S(=O)(=O)OCC', '(ethoxysulfonyl)', '(乙氧磺酰基)'],
  ['S(=O)(=O)OCCCl', '[(2-chloroethoxy)sulfonyl]', '[(2-氯乙氧基)磺酰基]'],
  ['C(=O)OC(C)C', '{[(propan-2-yl)oxy]carbonyl}', '{[(丙-2-基)氧基]羰基}'],
  ['OC(=O)CO', '[(hydroxyacetyl)oxy]', '[(羟基乙酰基)氧基]'],
];

const examples = [
  // Direct printed example, CCS 2017 §6.5.1.2.2 p. 219; p. 218's
  // para dimethyl analogue is one of the aromatic positional series above.
  ['O=C(O)c1ccccc1C(=O)Nc2cccc([N+](=O)[O-])c2', '2-[(3-nitrophenyl)carbamoyl]benzoic acid', '2-[N-(3-硝基苯基)氨基羰基]苯甲酸'],
  ['CCNC(=O)NS(=O)(=O)c1ccccc1', 'N-(ethylcarbamoyl)benzenesulfonamide', 'N-(N-乙基氨基羰基)苯磺酰胺'],
  ['CCNC(=S)NS(=O)(=O)c1ccccc1', 'N-(ethylcarbamothioyl)benzenesulfonamide', 'N-(N-乙基氨基硫羰基)苯磺酰胺'],
  ['CCN(CC)C(=O)NS(=O)(=O)c1ccccc1', 'N-(diethylcarbamoyl)benzenesulfonamide', 'N-[(二乙基氨基)羰基]苯磺酰胺'],
  ['C[C@@H](Cl)CNC(=O)NS(=O)(=O)c1ccccc1', 'N-{[(2R)-2-chloropropyl]carbamoyl}benzenesulfonamide', 'N-{N-[(2R)-2-氯丙基]氨基羰基}苯磺酰胺'],
  ['C[C@H](Cl)CNC(=O)NS(=O)(=O)c1ccccc1', 'N-{[(2S)-2-chloropropyl]carbamoyl}benzenesulfonamide', 'N-{N-[(2S)-2-氯丙基]氨基羰基}苯磺酰胺'],
  ['[13CH3]NC(=O)NS(=O)(=O)c1ccccc1', 'N-[(¹³C)methylcarbamoyl]benzenesulfonamide', 'N-[N-(¹³C)甲基氨基羰基]苯磺酰胺'],
  ['O=C([O-])c1ccc(C(=O)N(CCF)CCF)cc1.[Na+]', 'sodium 4-[bis(2-fluoroethyl)carbamoyl]benzoate', '4-{[二(2-氟乙基)氨基]羰基}苯甲酸钠'],
  ['CCOC(=O)OC', 'ethyl methyl carbonate', '碳酸乙甲酯'],
  ['O=C(OCCCl)OCCCl', 'bis(2-chloroethyl) carbonate', '碳酸二(2-氯乙基)酯'],
  ['O=C(OCCCl)OCCF', '2-chloroethyl 2-fluoroethyl carbonate', '碳酸(2-氯乙基)(2-氟乙基)酯'],
  ['COC(=O)OCCCl', '2-chloroethyl methyl carbonate', '碳酸(2-氯乙基)甲基酯'],
  ['COC(=O)O[13CH3]', '(¹³C)methyl methyl carbonate', '碳酸[(¹³C)甲基]甲基酯'],
  ['CCOC(=O)OCc1ccccc1', 'benzyl ethyl carbonate', '碳酸苯甲基乙基酯'],
  ['O=C(OC(C)C)Nc1ccccc1', 'propan-2-yl phenylcarbamate', 'N-苯基氨基甲酸(丙-2-基)酯'],
  ['NCCOC(=O)NC', '2-aminoethyl methylcarbamate', 'N-甲基氨基甲酸(2-氨基乙基)酯'],
];
const rings = [
  [2, 'c1c(*)cccc1'], [3, 'c1cc(*)ccc1'], [4, 'c1ccc(*)cc1'],
];
for (const [pos, ring] of rings) {
  for (const [sub, en, zh] of benzoates) {
    examples.push(['O=C(O)' + ring.replace('*', sub), pos + '-' + en + 'benzoic acid', pos + '-' + zh + '苯甲酸']);
  }
}

const runtime = await createRuntime();
for (const [smiles, en, zh] of examples) {
  const { input } = runtime.input(smiles);
  assert.ok(input, smiles);
  for (const graph of [input, permuteInput(input, 41491)]) {
    for (const [lang, expected] of [['zh', zh], ['en', en]]) {
      const got = runtime.nameStructure(graph, lang);
      assert.equal(got.name, expected, [smiles, lang, got.name || got.reason].join(' '));
    }
  }
}

// An unrepresentable isotope on the linking N/O/C must not silently take
// the unlabelled name. These siblings exercise different ownership paths.
const excluded = ['C[15NH]C(=O)NS(=O)(=O)c1ccccc1', 'CN[13C](=O)NS(=O)(=O)c1ccccc1',
  'CNC(=[18O])NS(=O)(=O)c1ccccc1', 'CC[18O]C(=O)OC', 'O=C(O)c1ccc(S(=O)(=[18O])NC)cc1'];
for (const smiles of excluded) {
  for (const lang of ['zh', 'en']) {
    const result = runtime.name(smiles, lang);
    assert.equal(result.ok, false, smiles);
    assert.match(result.reason, /同位素/, smiles);
  }
}
console.log(`Chinese compound-prefix regressions: ${examples.length} named structures and ${excluded.length} isotope boundaries passed`);
