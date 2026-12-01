// The acceptance classifier (classify.mjs) on wrong answers: each case gives
// an entry, an engine answer that is wrong in one way (a necessary locant
// left out, a positional isomer, the opposite configuration, an isotope left
// out, another tautomer / N–H position, a wrong salt ratio, a judged variant
// that OPSIN parses to another structure) and, for English, what OPSIN would
// parse the wrong name to. The classifier must never count such an answer as
// a success: with an OPSIN parse it must say "wrong"; without one (Chinese,
// or no parse) at least "unconfirmed". Correct answers are checked alongside.
//
//   node tools/naming-acceptance/classifier-test.mjs
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
import { makeClassifier, makeSame } from './classify.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });

// [what, entry, lang, answer, units, OPSIN parse of the answer (en; undefined:
//  none), judgement for the answer or null, statuses allowed]
const E = (id, smiles, en, zh, extra = {}) => ({ id, smiles, en, zh, expect: 'name', ...extra });
const cases = [
  // necessary locants
  ['locant left out (zh, two stereo units)', E('T01', 'OC(=O)/C=C/C=CC', '(2E)-hexa-2,4-dienoic acid', '(2E)-己-2,4-二烯酸'), 'zh', '(E)-己-2,4-二烯酸', 2, undefined, null, ['unconfirmed']],
  ['locant left out (en)', E('T02', 'OC(=O)/C=C/C=CC', '(2E)-hexa-2,4-dienoic acid', null), 'en', '(E)-hexa-2,4-dienoic acid', 2, 'OC(=O)C=CC=CC', null, ['wrong']],
  ['locant left out (en, ring)', E('T03', 'Cc1ccc(Cl)cc1', '1-chloro-4-methylbenzene', '1-氯-4-甲基苯'), 'en', 'chloromethylbenzene', 0, null, null, ['unconfirmed']],
  // positional isomers
  ['positional isomer (en, parsed)', E('T04', 'Clc1cccnc1', '3-chloropyridine', '3-氯吡啶'), 'en', '2-chloropyridine', 0, 'Clc1ccccn1', null, ['wrong']],
  ['positional isomer (en, not parsed)', E('T05', 'Clc1cccnc1', '3-chloropyridine', '3-氯吡啶'), 'en', '2-chloropyridine', 0, undefined, null, ['unconfirmed']],
  ['positional isomer (zh)', E('T06', 'Clc1cccnc1', '3-chloropyridine', '3-氯吡啶'), 'zh', '2-氯吡啶', 0, undefined, null, ['unconfirmed']],
  // configuration
  ['configuration inverted (en)', E('T07', 'C[C@@H](O)CC', '(2R)-butan-2-ol', '(R)-丁-2-醇'), 'en', '(2S)-butan-2-ol', 1, 'C[C@H](O)CC', null, ['wrong']],
  ['configuration inverted (zh)', E('T08', 'C[C@@H](O)CC', '(2R)-butan-2-ol', '(R)-丁-2-醇'), 'zh', '(S)-丁-2-醇', 1, undefined, null, ['unconfirmed']],
  ['E/Z inverted (en)', E('T09', 'C/C=C/C', '(2E)-but-2-ene', '(E)-丁-2-烯'), 'en', '(2Z)-but-2-ene', 1, 'C/C=C\\C', null, ['wrong']],
  ['configuration left out (en)', E('T10', 'C[C@@H](O)CC', '(2R)-butan-2-ol', '(R)-丁-2-醇'), 'en', 'butan-2-ol', 1, 'CC(O)CC', null, ['wrong']],
  // isotopes
  ['isotope left out (en)', E('T11', '[2H]C([2H])([2H])O', '(²H₃)methanol', '(²H₃)甲醇'), 'en', 'methanol', 0, 'CO', null, ['wrong']],
  ['isotope on the wrong atom (en)', E('T12', '[2H]OC', '(O-²H)methanol', null), 'en', '(²H₁)methanol', 0, '[2H]CO', null, ['wrong']],
  // tautomers and N–H position
  ['tautomer (en)', E('T13', 'O=c1cccc[nH]1', 'pyridin-2(1H)-one', '吡啶-2(1H)-酮'), 'en', 'pyridin-2-ol', 0, 'Oc1ccccn1', null, ['wrong']],
  ['N–H position (en)', E('T14', 'Cc1c[nH]cn1', '4-methyl-1H-imidazole', '4-甲基-1H-咪唑'), 'en', '5-methyl-1H-imidazole', 0, 'Cc1cnc[nH]1', null, ['wrong']],
  ['tautomer (zh)', E('T15', 'O=c1cccc[nH]1', 'pyridin-2(1H)-one', '吡啶-2(1H)-酮'), 'zh', '吡啶-2-醇', 0, undefined, null, ['unconfirmed']],
  // salts
  ['salt ratio (en)', E('T16', '[Na+].[Na+].[O-]C(=O)CC([O-])=O', 'disodium propanedioate', '丙二酸二钠'), 'en', 'sodium hydrogen propanedioate', 0, '[Na+].OC(=O)CC([O-])=O', null, ['wrong']],
  ['salt ratio (zh)', E('T17', '[Na+].[Na+].[O-]C(=O)CC([O-])=O', 'disodium propanedioate', '丙二酸二钠'), 'zh', '丙二酸钠', 0, undefined, null, ['unconfirmed']],
  ['charge moved (en)', E('T18', 'C[NH3+].[Cl-]', 'methanaminium chloride', '氯化甲铵'), 'en', 'methanamine', 0, 'CN', null, ['wrong']],
  // 1.0.25 variant rules never cover a different structure
  ['isotope position (zh, iso rule)', E('T30', 'C[13CH2]O', '(1-13C)ethan-1-ol', '(1-13C)乙-1-醇'), 'zh', '(2-¹³C)乙醇', 0, undefined, null, ['unconfirmed']],
  ['isotope count (zh, count rule)', E('T31', '[2H]C([2H])Cl', 'chloro(2H2)methane', '氯(2H2)甲烷'), 'zh', '氯(²H₁)甲烷', 0, undefined, null, ['unconfirmed']],
  ['isotope count (en, count rule, OPSIN other)', E('T32', '[2H]C([2H])Cl', 'chloro(2H2)methane', null), 'en', 'chloro(²H₁)methane', 0, '[2H]CCl', null, ['wrong']],
  ['ring heteroatom positions (zh, 杂 rule)', E('T33', 'C1COCO1', '1,3-dioxolane', '1,3-二氧杂环戊烷'), 'zh', '1,2-二氧杂环戊烷', 0, undefined, null, ['unconfirmed']],
  ['mononuclear parentheses (en, OPSIN other)', E('T34', 'C[Si](C)(C)Cl', 'chlorotrimethylsilane', null), 'en', 'chlorotri(ethyl)silane', 0, 'CC[Si](CC)(CC)Cl', null, ['wrong']],
  ['salt multiplier (zh, record)', E('T35', '[Ca+2].CC(=O)[O-].CC(=O)[O-]', 'calcium diacetate', '二乙酸钙'), 'zh', '乙酸钙', 0, undefined, null, ['unconfirmed']],
  ['axial descriptor dropped, another descriptor changed (zh)', E('T36', 'C[C@@H](O)C=C=CC', '(2R,3P)-hexa-3,4-dien-2-ol', '(2R,3P)-己-3,4-二烯-2-醇'), 'zh', '(2S)-己-3,4-二烯-2-醇', 2, undefined, null, ['unconfirmed']],
  ['axial descriptor dropped, substituent changed (zh)', E('T37', 'COc1ccc2ccccc2c1-c1c(OC)ccc2ccccc12', '(1M)-2,2′-dimethoxy-1,1′-binaphthalene', '(1M)-2,2′-二甲氧基-1,1′-联萘'), 'zh', '2,2′-二乙氧基-1,1′-联萘', 1, undefined, null, ['unconfirmed']],
  ['R/S descriptor dropped is not an axial rule (zh)', E('T38', 'C[C@@H](O)CC', '(2R)-butan-2-ol', '(2R)-丁-2-醇'), 'zh', '丁-2-醇', 1, undefined, null, ['unconfirmed']],
  // Grouping is chemical information when Chinese numerals would join.
  ['dodecyl grouping is not docosyl (zh phosphane)', E('T40', 'CCCCCCCCCCCCPCCCCCCCCCCCC', null, '二(十二基)磷烷'), 'zh', '二十二基磷烷', 0, undefined, null, ['unconfirmed']],
  ['undecyl grouping is not henicosyl (zh phosphane)', E('T41', 'CCCCCCCCCCCPCCCCCCCCCCC', null, '二(十一基)磷烷'), 'zh', '二十一基磷烷', 0, undefined, null, ['unconfirmed']],
  ['dodecyl grouping is not docosyl (zh silane)', E('T42', 'CCCCCCCCCCCC[SiH2]CCCCCCCCCCCC', null, '二(十二基)硅烷'), 'zh', '二十二基硅烷', 0, undefined, null, ['unconfirmed']],
  ['numeral grouping in reverse direction (zh)', E('T43', 'CCCCCCCCCCCCCCCCCCCCCCP', null, '二十二基磷烷'), 'zh', '二(十二基)磷烷', 0, undefined, null, ['unconfirmed']],
  ['different simple group is not a parenthesis variant (zh)', E('T44', 'CP', null, '甲基磷烷'), 'zh', '乙基磷烷', 0, undefined, null, ['unconfirmed']],
  ['nested numeral grouping retained (zh)', E('T45', 'CP(CCCCCCCCCCCC)CCCCCCCCCCCC', null, '甲基(二(十二基))磷烷'), 'zh', '甲基(二十二基)磷烷', 0, undefined, null, ['unconfirmed']],
  // a judged variant never covers a structure conflict (TEST-24-02)
  ['judged variant, OPSIN another structure', E('T19', 'Clc1nc(Cl)nc(Cl)n1', '2,4,6-trichloro-1,3,5-triazine', null), 'en', 'trichloro-1,3,5-triazine', 0, 'CCO', { verdict: 'variant', basis: 'test' }, ['wrong']],
  ['judged variant, OPSIN not parsed', E('T20', 'Clc1nc(Cl)nc(Cl)n1', '2,4,6-trichloro-1,3,5-triazine', null), 'en', 'trichloro-1,3,5-triazine', 0, null, { verdict: 'variant', basis: 'test' }, ['unconfirmed']],
  ['should be refused, named', { id: 'T21', smiles: 'C[CH2]', expect: 'refuse' }, 'en', 'ethyl', 0, undefined, null, ['wrong']],
  // correct answers (controls)
  ['correct (en)', E('T22', 'Clc1cccnc1', '3-chloropyridine', '3-氯吡啶'), 'en', '3-chloropyridine', 0, 'Clc1cccnc1', null, ['match']],
  ['correct, resonance form from OPSIN (en)', E('T23', 'CC[n+]1ccn(C)c1', '1-ethyl-3-methyl-1H-imidazol-3-ium', null), 'en', '1-ethyl-3-methyl-1H-imidazol-3-ium', 0, 'C(C)N1C=[N+](C=C1)C', null, ['match']],
  ['correct, one stereo unit, locant dropped (zh)', E('T24', 'C/C=C/C(O)=O', '(2E)-but-2-enoic acid', '(2E)-丁-2-烯酸'), 'zh', '(E)-丁-2-烯酸', 1, undefined, null, ['variant']],
  ['correct but not parsed (en)', E('T25', 'O[C@H]1CC[C@H](CC1)C(C)(C)C', '(1r,4r)-4-tert-butylcyclohexan-1-ol', null), 'en', '(1r,4r)-4-tert-butylcyclohexan-1-ol', 2, null, null, ['unconfirmed']],
  // TEST-28-03: missing model information is not automatic name equivalence.
  ['axial descriptor not carried by the drawing (zh)', E('T39', 'CC(=O)C=C=CC', '(3M)-hexa-3,4-dien-2-one', '(3M)-己-3,4-二烯-2-酮'), 'zh', '己-3,4-二烯-2-酮', 1, undefined, null, ['unconfirmed']],
  ['correct dodecyl grouping (zh phosphane)', E('T46', 'CCCCCCCCCCCCPCCCCCCCCCCCC', null, '二(十二基)磷烷'), 'zh', '二(十二基)磷烷', 0, undefined, null, ['match']],
  ['correct dodecyl grouping (zh silane)', E('T47', 'CCCCCCCCCCCC[SiH2]CCCCCCCCCCCC', null, '二(十二基)硅烷'), 'zh', '二(十二基)硅烷', 0, undefined, null, ['match']],
  ['safe trimethyl grouping (zh)', E('T48', 'C[Si](C)(C)Cl', null, '氯(三甲基)硅烷'), 'zh', '氯三甲基硅烷', 0, undefined, null, ['variant']],
  ['safe phenyl grouping (zh)', E('T49', 'C[P+](c1ccccc1)(c1ccccc1)c1ccccc1', null, '甲基(三苯基)鏻'), 'zh', '甲基三苯基鏻', 0, undefined, null, ['variant']],
  ['safe outside multiplier (zh)', E('T50', 'CPC', null, '二(甲基)磷烷'), 'zh', '二甲基磷烷', 0, undefined, null, ['variant']],
  ['alternative listed in the set (en)', E('T26', 'CN.Cl', 'methanamine—hydrogen chloride (1/1)', null, { en_alt: [{ name: 'methanamine hydrochloride', basis: 'P-73.? adduct style' }] }), 'en', 'methanamine hydrochloride', 0, 'CN.Cl', null, ['match']],
];

const same = makeSame(RD);
const or = 'F[C@H](Cl)[C@@H](Br)I |o1:1,3|';
if (!same(or, 'F[C@@H](Cl)[C@H](Br)I |o1:1,3|') ||
    same(or, or.replace('o1', '&1')) || same(or, or.split(' ')[0]) ||
    same(or, or.replace('o1:1,3', 'o1:1,o2:3'))) {
  throw Error('Enhanced stereo comparison lost group type, membership or joint inversion');
}
let fail = 0;
for (const [what, e, lang, answer, units, parse, judgement, allowed] of cases) {
  const opsin = parse === undefined ? {} : { [answer]: parse };
  const J = { entries: judgement ? [{ id: e.id, lang, got: answer, ...judgement }] : [], errata: [] };
  const classify = makeClassifier({ judgements: J, opsin, sameStructure: same });
  const r = classify(e, lang, { ok: true, name: answer, units });
  const good = allowed.includes(r.status);
  if (!good) fail++;
  console.log(`${good ? '✓' : '✗'} ${what}: ${r.status}${r.basis ? '（' + r.basis + '）' : ''}`);
}
console.log(`${cases.length} 项检查：通过 ${cases.length - fail}，失败 ${fail}`);
process.exitCode = fail ? 1 : 0;
