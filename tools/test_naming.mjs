// Structure naming (测试版): expected English and Chinese names, refusals,
// and names that must not change with atom order, position, turning and
// mirroring (with the wedges swapped), through the app's own path (SMILES →
// drawing → engine input → engine).
//
// The English names of this list were also parsed back with OPSIN (through
// the NCI/CADD Chemical Identifier Resolver, resolver=name_by_opsin; a few
// through the EBI OPSIN service) and compared with the structure each was made
// for, stereo included: 339 of the 340 different names gave that structure, none another one
// (chloromethane: the service answered with an error) – among them all 120
// names of the heterocycles added in 1.0.23 (HET_NAMES). The Chinese ones
// follow CCS 2017 as described in docs/naming-scope.md (not independently
// certified).
//
//   node tools/test_naming.mjs
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const mod = (f) => import(pathToFileURL(path.join(root, 'frontend/dist/js', f)).href);
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
(await mod('rdkit.js')).setRDKit(RD);
const { Doc } = await mod('model.js');
const io = await mod('io.js');
const { namingInput, namingTargets, namingGroups, namingInputGroup } = await mod('namer.js');
const { nameStructure } = await mod('naming.js');

// Exact, independently reviewed scope upgrades. The original old tables
// below are retained verbatim; this is not "accept any now-named result".
const legacyReview = JSON.parse(fs.readFileSync(path.join(here,'fixtures/legacy128-assertion-upgrades.json'),'utf8'));
const legacyUpgrades = new Map(legacyReview.rows.filter(x=>x.kind!=='retained-refusal').map(x=>[x.smiles,x]));
// Historical tables remain intact. These two changes have explicit current
// references: the Chinese acid-oxygen target and CCS 2017 p.265 (-ylium).
const current135=JSON.parse(fs.readFileSync(path.join(here,'repair135/naming-reference-current.json'),'utf8')).cases.find(x=>x.id==='C-acid-O18-carbonyl');
legacyUpgrades.set(current135.smiles,{id:current135.id,expected:{en:{status:'name',name:current135.en},zh:{status:'name',name:current135.zh}}});
legacyUpgrades.set('C[C+](C)C',{id:'144-saturated-ylium',expected:{en:{status:'name',name:'2-methylpropan-2-ylium'},zh:{status:'name',name:'2-甲基丙-2-基正离子'}}});
for(const x of JSON.parse(fs.readFileSync(path.join(here,'repair137/legacy-scope-upgrades.json'),'utf8')).rows)legacyUpgrades.set(x.smiles,{id:'137-explicit-scope',expected:{...(x.en?{en:{status:'name',name:x.en}}:{}),zh:{status:'name',name:x.zh.replace('十六酰氧基','十六烷酰氧基')}}});
for (const [smiles,en,zh] of [
  ['CC(=O)[O-].CC(=O)[O-].[Fe+2]','iron(II) acetate','乙酸铁(II)'],
  ['N','ammonia','氨'], ['NN','hydrazine','肼'], ['OO','hydrogen peroxide','过氧化氢'], ['COOOC','1,3-dimethyltrioxidane','1,3-二甲基丙氧烷'],
]) legacyUpgrades.set(smiles,{id:'143-inorganic',expected:{en:{status:'name',name:en},zh:{status:'name',name:zh}}});
// CCS 2017 pp. 145 and 229–231. The old English-only cases also
// have a Chinese name once the ester sites / carbamimidoyl are explicit.
for(const [smiles,en,zh] of [
  ['CC(=O)NC(N)=N','N-carbamimidoylacetamide','N-甲脒基乙酰胺'],
  ['CCOC(=O)C(CC(C)C(=O)OC)C(=O)OCC','1,1-diethyl 3-methyl butane-1,1,3-tricarboxylate','丁-1,1,3-三甲酸-1,1-二乙-3-甲酯'],
]) legacyUpgrades.set(smiles,{id:'144-acyl-substituents',expected:{en:{status:'name',name:en},zh:{status:'name',name:zh}}});
const expectedUpgrade = (row,lang,result) => {
  const expected=row.expected[lang];
  return expected.status==='name' ? result.ok&&result.name===expected.name
    : !result.ok&&new RegExp(expected.reasonRegex).test(result.reason||'');
};
// CCS 2017 §5.3.3 pp. 159–160. A longer chain and a heterocycle.
// Keep historical shortened references intact. CCS 2017 pp. 424–425.
for (const [smiles,zh] of [
  ['OCC1CCCO1','(氧杂环戊烷-2-基)甲醇'],
  ['[14CH2]1CCSC1c1ccncc1','4-[(3-¹⁴C)硫杂环戊烷-2-基]吡啶'],
  ['CC1(C)OB(OC1(C)C)c1ccc(N)cc1','4-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基)苯胺']
]) legacyUpgrades.set(smiles,{id:'144-saturated-substituents',expected:{zh:{status:'name',name:zh}}});
legacyUpgrades.set('CCCCCCCC1CCCCN1',{id:'144-ring-chain-amine',expected:{zh:{status:'name',name:'1-(哌啶-2-基)庚烷'}}});
legacyUpgrades.set('CCCCCCCCc1ccccn1',{id:'144-ring-chain',expected:{zh:{status:'name',name:'1-(吡啶-2-基)辛烷'}}});
// P-64.2.2.4 / CCS 2017 section 6.4.3: the old refusal is now a named ketene.
legacyUpgrades.set('C=C=O', { id: '140-ketene', expected: {
  en: { status: 'name', name: 'ethenone' }, zh: { status: 'name', name: '乙烯酮' },
} });
legacyUpgrades.set('C=P(c1ccccc1)(c1ccccc1)c1ccccc1', { id:'methylidenephosphorane', expected:{
  en:{status:'name',name:'methylidenetriphenylphosphorane'},zh:{status:'name',name:'甲亚基三苯基磷烷'},
} });

let total = 0, bad = 0;
const check = (ok, label, extra = '') => { total++; if (!ok) { bad++; console.log(`✘ ${label}${extra ? '：' + extra : ''}`); } else console.log(`✓ ${label}`); };

const docOf = (text) => {
  const d = new Doc();
  const r = io.parseChemText(text);
  const mols = r.kind === 'smiles' ? [io.smilesToMol(text)] : r.mols;
  for (const m of mols) io.addMolToDoc(d, m, {});
  return d;
};
// (as the app: a record of several structures – a salt – is named as one)
const nameDoc = (d, lang) => {
  const groups = namingGroups(d, [...d.atoms.keys()]);
  return groups.map((g) => {
    const r = namingInputGroup(d, g);
    if (!r.input) return { ok: false, reason: r.reason };
    return nameStructure(r.input, lang);
  });
};
const name1 = (d, lang) => nameDoc(d, lang)[0];
const show = (r) => (r.ok ? r.name : `✗ ${r.reason}`);

// [SMILES, English, Chinese (null: refused for Chinese only)]
const NAMES = [
  ['C', 'methane', '甲烷'], ['C[CH2]', 'ethyl radical', '乙基自由基'], ['CC(C)C', '2-methylpropane', '2-甲基丙烷'], ['CC(C)(C)C', '2,2-dimethylpropane', '2,2-二甲基丙烷'],
  ['CCCCCCCCCCCC', 'dodecane', '十二烷'], ['CCC(C(C)C)C(C)CC', '3-ethyl-2,4-dimethylhexane', '3-乙基-2,4-二甲基己烷'],
  ['C=C', 'ethene', '乙烯'], ['CC=C', 'propene', '丙烯'], ['CCC=C', 'but-1-ene', '丁-1-烯'], ['C/C=C/C', '(2E)-but-2-ene', '(E)-丁-2-烯'],
  ['C/C=C\\C', '(2Z)-but-2-ene', '(Z)-丁-2-烯'], ['C=CC=C', 'buta-1,3-diene', '丁-1,3-二烯'], ['CC(=C)C=C', '2-methylbuta-1,3-diene', '2-甲基丁-1,3-二烯'],
  ['C#C', 'acetylene', '乙炔'], ['CC#C', 'propyne', '丙炔'], ['C=CCC#C', 'pent-1-en-4-yne', '戊-1-烯-4-炔'], ['C#CC=C', 'but-1-en-3-yne', '丁-1-烯-3-炔'],
  ['C=C=C', 'propa-1,2-diene', '丙-1,2-二烯'], ['C=CC(CCC)CCCC', '4-ethenyloctane', '4-乙烯基辛烷'], ['C=C(CC)CC', '3-methylidenepentane', '3-甲亚基戊烷'],
  ['ClC=C', 'chloroethene', '氯乙烯'], ['ClC(Cl)=C', '1,1-dichloroethene', '1,1-二氯乙烯'], ['Cl/C=C/Cl', '(E)-1,2-dichloroethene', '(E)-1,2-二氯乙烯'],
  ['ClC=C(Cl)Cl', 'trichloroethene', '三氯乙烯'],
  ['C1CCCCC1', 'cyclohexane', '环己烷'], ['C1=CCCCC1', 'cyclohexene', '环己烯'], ['C1=CC=CCC1', 'cyclohexa-1,3-diene', '环己-1,3-二烯'],
  ['CC1CCCCC1', 'methylcyclohexane', '甲基环己烷'], ['CC1=CCCCC1', '1-methylcyclohex-1-ene', '1-甲基环己-1-烯'], ['CC1CCC=CC1', '4-methylcyclohex-1-ene', '4-甲基环己-1-烯'],
  ['C=C1CCCCC1', 'methylidenecyclohexane', '甲亚基环己烷'], ['CC(C)=C1CCCCC1', '(propan-2-ylidene)cyclohexane', '(丙-2-亚基)环己烷'],
  ['C1=CC=CC=CC=C1', 'cycloocta-1,3,5,7-tetraene', '环辛-1,3,5,7-四烯'],
  ['c1ccccc1', 'benzene', '苯'], ['Cc1ccccc1', 'methylbenzene', '甲基苯'], ['Cc1ccccc1C', '1,2-dimethylbenzene', '1,2-二甲基苯'],
  ['CC(C)c1ccccc1', '(propan-2-yl)benzene', '(丙-2-基)苯'], ['C=Cc1ccccc1', 'ethenylbenzene', '乙烯基苯'], ['CC(C)(C)c1ccc(cc1)C(C)(C)C', '1,4-di-tert-butylbenzene', '1,4-二叔丁基苯'],
  ['Cc1c(cc(cc1[N+](=O)[O-])[N+](=O)[O-])[N+](=O)[O-]', '2-methyl-1,3,5-trinitrobenzene', '2-甲基-1,3,5-三硝基苯'],
  ['CCCCCCCCCCC1CC1', 'decylcyclopropane', null], ['CCC1CC1', 'ethylcyclopropane', '乙基环丙烷'],
  // alcohols, phenols, ethers
  ['CO', 'methanol', '甲醇'], ['CCO', 'ethanol', '乙醇'], ['CC(C)O', 'propan-2-ol', '丙-2-醇'], ['CC(C)(C)O', '2-methylpropan-2-ol', '2-甲基丙-2-醇'],
  ['OCCO', 'ethane-1,2-diol', '乙-1,2-二醇'], ['OCC(O)CO', 'propane-1,2,3-triol', '丙-1,2,3-三醇'], ['C=CCO', 'prop-2-en-1-ol', '丙-2-烯-1-醇'],
  ['ClCCO', '2-chloroethan-1-ol', '2-氯乙-1-醇'], ['OCc1ccccc1', 'phenylmethanol', '苯基甲醇'], ['OC1CCCCC1', 'cyclohexanol', '环己醇'],
  ['Oc1ccccc1', 'phenol', '苯酚'], ['Oc1ccc(Cl)cc1', '4-chlorophenol', '4-氯苯酚'], ['Oc1ccccc1O', 'benzene-1,2-diol', '苯-1,2-二酚'],
  ['Oc1c(Cl)c(Cl)c(Cl)c(Cl)c1Cl', 'pentachlorophenol', '五氯苯酚'], ['C=CO', 'ethenol', '乙烯醇'],
  ['CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O', '(1R,2S,5R)-5-methyl-2-(propan-2-yl)cyclohexan-1-ol', '(1R,2S,5R)-5-甲基-2-(丙-2-基)环己-1-醇'],
  ['COC', 'methoxymethane', '甲氧基甲烷'], ['CCOC', 'methoxyethane', '甲氧基乙烷'], ['CCOCC', 'ethoxyethane', '乙氧基乙烷'], ['COc1ccccc1', 'methoxybenzene', '甲氧基苯'],
  ['CC(C)(C)OC', '2-methoxy-2-methylpropane', '2-甲氧基-2-甲基丙烷'], ['COCCOCCOC', '1-methoxy-2-(2-methoxyethoxy)ethane', '1-甲氧基-2-(2-甲氧基乙氧基)乙烷'],
  ['OCCOCCOc1ccc(Cl)cc1', '2-[2-(4-chlorophenoxy)ethoxy]ethan-1-ol', '2-[2-(4-氯苯氧基)乙氧基]乙-1-醇'], ['CCCCCCCCCCOc1ccccc1', '(decyloxy)benzene', null],
  // amines
  ['CN', 'methanamine', '甲胺'], ['CC(C)N', 'propan-2-amine', '丙-2-胺'], ['CNC', 'N-methylmethanamine', 'N-甲基甲胺'], ['CN(C)C', 'N,N-dimethylmethanamine', 'N,N-二甲基甲胺'],
  ['CCN(CC)CC', 'N,N-diethylethanamine', 'N,N-二乙基乙胺'], ['CCN(C)CCC', 'N-ethyl-N-methylpropan-1-amine', 'N-乙基-N-甲基丙-1-胺'],
  ['Nc1ccccc1', 'aniline', '苯胺'], ['CNc1ccccc1', 'N-methylaniline', 'N-甲基苯胺'], ['Cc1ccc(N)cc1', '4-methylaniline', '4-甲基苯胺'],
  ['Nc1ccc(N)cc1', 'benzene-1,4-diamine', '苯-1,4-二胺'], ['NCCN', 'ethane-1,2-diamine', '乙-1,2-二胺'], ['NCc1ccccc1', '1-phenylmethanamine', '1-苯基甲胺'],
  ['NCCO', '2-aminoethan-1-ol', '2-氨基乙-1-醇'], ['CCN(CC)CCO', '2-(diethylamino)ethan-1-ol', '2-(二乙氨基)乙-1-醇'], ['NC(CO)(CO)CO', '2-amino-2-(hydroxymethyl)propane-1,3-diol', '2-氨基-2-(羟甲基)丙-1,3-二醇'],
  ['CCCCCCCCCCNc1ccccc1', 'N-decylaniline', 'N-苯基癸-1-胺'],
  // aldehydes, ketones
  ['C=O', 'formaldehyde', '甲醛'], ['CC=O', 'acetaldehyde', '乙醛'], ['CC(C)C=O', '2-methylpropanal', '2-甲基丙醛'], ['O=CCCC=O', 'butanedial', '丁二醛'],
  ['O=Cc1ccccc1', 'benzaldehyde', '苯甲醛'], ['O=CC1CCCCC1', 'cyclohexanecarbaldehyde', '环己烷甲醛'], ['C=CC=O', 'prop-2-enal', '丙-2-烯醛'],
  ['COc1cc(C=O)ccc1O', '4-hydroxy-3-methoxybenzaldehyde', '4-羟基-3-甲氧基苯甲醛'], ['O=CCc1ccccc1', 'phenylacetaldehyde', '苯基乙醛'],
  ['CC(C)=O', 'propan-2-one', '丙-2-酮'], ['CCC(C)=O', 'butan-2-one', '丁-2-酮'], ['CC(=O)CC(C)=O', 'pentane-2,4-dione', '戊-2,4-二酮'],
  ['O=C1CCCCC1', 'cyclohexanone', '环己酮'], ['CC(=O)c1ccccc1', '1-phenylethan-1-one', '1-苯基乙-1-酮'], ['CC(=O)CCO', '4-hydroxybutan-2-one', '4-羟基丁-2-酮'],
  ['O=C1C=CC(=O)C=C1', 'cyclohexa-2,5-diene-1,4-dione', '环己-2,5-二烯-1,4-二酮'], ['CC1=CC(=O)CC(C)(C)C1', '3,5,5-trimethylcyclohex-2-en-1-one', '3,5,5-三甲基环己-2-烯-1-酮'],
  ['CC1=CC[C@@H](CC1=O)C(C)=C', '(5S)-2-methyl-5-(prop-1-en-2-yl)cyclohex-2-en-1-one', '(S)-2-甲基-5-(丙-1-烯-2-基)环己-2-烯-1-酮'],
  // acids
  ['OC=O', 'formic acid', '甲酸'], ['CC(=O)O', 'acetic acid', '乙酸'], ['CCC(=O)O', 'propanoic acid', '丙酸'], ['CC(C)C(=O)O', '2-methylpropanoic acid', '2-甲基丙酸'],
  ['OC(=O)CC(=O)O', 'propanedioic acid', '丙二酸'], ['OC(=O)C(=O)O', 'oxalic acid', '乙二酸'], ['OC(=O)c1ccccc1', 'benzoic acid', '苯甲酸'],
  ['OC(=O)c1ccccc1C(=O)O', 'benzene-1,2-dicarboxylic acid', '苯-1,2-二甲酸'], ['OC(=O)C1CCCCC1', 'cyclohexanecarboxylic acid', '环己烷甲酸'],
  ['OC(=O)C1CCC(CC1)C(=O)O', 'cyclohexane-1,4-dicarboxylic acid', '环己烷-1,4-二甲酸'], ['OC(=O)C1CC=CCC1', 'cyclohex-3-ene-1-carboxylic acid', '环己-3-烯-1-甲酸'],
  ['ClCC(=O)O', 'chloroacetic acid', '氯乙酸'], ['FC(F)(F)C(=O)O', 'trifluoroacetic acid', '三氟乙酸'], ['OC(=O)Cc1ccccc1', 'phenylacetic acid', '苯基乙酸'],
  ['CC(O)C(=O)O', '2-hydroxypropanoic acid', '2-羟基丙酸'], ['CC(=O)C(=O)O', '2-oxopropanoic acid', '2-氧亚基丙酸'], ['CC(=O)CC(=O)O', '3-oxobutanoic acid', '3-氧亚基丁酸'],
  ['OC(=O)CC(O)(CC(=O)O)C(=O)O', '2-hydroxypropane-1,2,3-tricarboxylic acid', '2-羟基丙-1,2,3-三甲酸'], ['C=CC(=O)O', 'prop-2-enoic acid', '丙-2-烯酸'],
  ['OC(=O)/C=C/C(=O)O', '(2E)-but-2-enedioic acid', '(E)-丁-2-烯二酸'], ['OC(=O)C#CC(=O)O', 'but-2-ynedioic acid', '丁-2-炔二酸'],
  ['CCCCCCCC/C=C\\CCCCCCCC(=O)O', '(9Z)-octadec-9-enoic acid', '(Z)-十八碳-9-烯酸'], ['NCC(=O)O', 'aminoacetic acid', '氨基乙酸'],
  ['C[C@H](N)C(=O)O', '(2S)-2-aminopropanoic acid', '(S)-2-氨基丙酸'], ['N[C@@H](CCC(=O)O)C(=O)O', '(2S)-2-aminopentanedioic acid', '(S)-2-氨基戊二酸'],
  ['OC(=O)[C@@H](O)[C@H](O)C(=O)O', '(2S,3S)-2,3-dihydroxybutanedioic acid', '(2S,3S)-2,3-二羟基丁二酸'], ['FC(F)(F)C(F)(F)C(F)(F)C(=O)O', 'heptafluorobutanoic acid', '七氟丁酸'],
  ['CC(C)Cc1ccc(C(C)C(=O)O)cc1', '2-[4-(2-methylpropyl)phenyl]propanoic acid', '2-[4-(2-甲基丙基)苯基]丙酸'],
  ['CC(=O)Oc1ccccc1C(=O)O', '2-(acetyloxy)benzoic acid', '2-(乙酰氧基)苯甲酸'], ['OC(=O)c1ccc(C(=O)OC)cc1', 'methyl hydrogen benzene-1,4-dicarboxylate', '苯-1,4-二甲酸氢甲酯'],
  ['OC(=O)c1ccc(C(N)=O)cc1', '4-carbamoylbenzoic acid', '4-(氨基羰基)苯甲酸'], ['OC(=O)c1ccc(CC(=O)O)cc1', '4-(carboxymethyl)benzoic acid', '4-(羧基甲基)苯甲酸'],
  ['OC(=O)c1ccc(NC(C)=O)cc1', '4-acetamidobenzoic acid', '4-乙酰氨基苯甲酸'], ['OC(=O)c1ccc(N(C)C)cc1', '4-(dimethylamino)benzoic acid', '4-(二甲氨基)苯甲酸'],
  ['OC(=O)c1ccc(C(C)=O)cc1', '4-acetylbenzoic acid', '4-乙酰基苯甲酸'], ['OC(=O)CCC#N', '3-cyanopropanoic acid', '3-氰基丙酸'],
  ['COC(=O)CCC(=O)O', 'methyl hydrogen butanedioate', '丁二酸氢甲酯'], ['OC(=O)CCC(N)=O', '4-amino-4-oxobutanoic acid', '4-氨基-4-氧亚基丁酸'],
  ['OC(=O)C(=O)c1ccccc1', 'oxo(phenyl)acetic acid', '氧亚基(苯基)乙酸'],
  // esters
  ['CC(=O)OC', 'methyl acetate', '乙酸甲酯'], ['CC(=O)OCC', 'ethyl acetate', '乙酸乙酯'], ['O=COC', 'methyl formate', '甲酸甲酯'], ['COC(=O)c1ccccc1', 'methyl benzoate', '苯甲酸甲酯'],
  ['CC(=O)Oc1ccccc1', 'phenyl acetate', '乙酸苯酯'], ['CC(=O)OC=C', 'ethenyl acetate', '乙酸乙烯酯'], ['CCOC(=O)CC(=O)OCC', 'diethyl propanedioate', '丙二酸二乙酯'],
  ['CC(=O)OC(C)C', 'propan-2-yl acetate', '乙酸(丙-2-基)酯'], ['CC(C)(C)OC(=O)c1ccccc1', 'tert-butyl benzoate', '苯甲酸叔丁酯'], ['CCOC(=O)CC(C)=O', 'ethyl 3-oxobutanoate', '3-氧亚基丁酸乙酯'],
  ['COC(=O)c1ccc(O)cc1', 'methyl 4-hydroxybenzoate', '4-羟基苯甲酸甲酯'], ['CCOC(=O)c1ccccc1C(=O)OCC', 'diethyl benzene-1,2-dicarboxylate', '苯-1,2-二甲酸二乙酯'],
  ['CCOC(=O)CC(O)(CC(=O)OCC)C(=O)OCC', 'triethyl 2-hydroxypropane-1,2,3-tricarboxylate', '2-羟基丙-1,2,3-三甲酸三乙酯'], ['COC(=O)C=C', 'methyl prop-2-enoate', '丙-2-烯酸甲酯'],
  ['O=C(OCc1ccccc1)C', 'benzyl acetate', '乙酸苯甲酯'],
  // amides, nitriles
  ['NC=O', 'formamide', '甲酰胺'], ['CN(C)C=O', 'N,N-dimethylformamide', 'N,N-二甲基甲酰胺'], ['CC(N)=O', 'acetamide', '乙酰胺'], ['CNC(C)=O', 'N-methylacetamide', 'N-甲基乙酰胺'],
  ['CC(=O)Nc1ccccc1', 'N-phenylacetamide', 'N-苯基乙酰胺'], ['NC(=O)c1ccccc1', 'benzamide', '苯甲酰胺'], ['NC(=O)CC(N)=O', 'propanediamide', '丙二酰胺'],
  ['NC(=O)CCl', '2-chloroacetamide', '2-氯乙酰胺'], ['CC(=O)Nc1ccc(O)cc1', 'N-(4-hydroxyphenyl)acetamide', 'N-(4-羟基苯基)乙酰胺'], ['CC(=O)N(C)C', 'N,N-dimethylacetamide', 'N,N-二甲基乙酰胺'],
  ['CNC(=O)C1CCCCC1', 'N-methylcyclohexanecarboxamide', 'N-甲基环己烷甲酰胺'], ['C=CC(=O)N', 'prop-2-enamide', '丙-2-烯酰胺'],
  ['CC#N', 'acetonitrile', '乙腈'], ['CCC#N', 'propanenitrile', '丙腈'], ['N#Cc1ccccc1', 'benzonitrile', '苯甲腈'], ['N#CCC#N', 'propanedinitrile', '丙二腈'],
  ['C=CC#N', 'prop-2-enenitrile', '丙-2-烯腈'], ['ClCC#N', 'chloroacetonitrile', '氯乙腈'], ['N#Cc1ccc(cc1)C#N', 'benzene-1,4-dicarbonitrile', '苯-1,4-二甲腈'],
  // halides, nitro
  ['CCl', 'chloromethane', '氯甲烷'], ['ClC(Cl)Cl', 'trichloromethane', '三氯甲烷'], ['FC(Cl)(Cl)Cl', 'trichloro(fluoro)methane', '三氯氟甲烷'], ['CC(C)Cl', '2-chloropropane', '2-氯丙烷'],
  ['ClCCCl', '1,2-dichloroethane', '1,2-二氯乙烷'], ['Clc1ccccc1Cl', '1,2-dichlorobenzene', '1,2-二氯苯'], ['ClC(Cl)(Cl)C(Cl)(Cl)Cl', 'hexachloroethane', '六氯乙烷'],
  ['C[C@H](Cl)Br', '(1R)-1-bromo-1-chloroethane', '(R)-1-溴-1-氯乙烷'], ['C[N+](=O)[O-]', 'nitromethane', '硝基甲烷'], ['O=[N+]([O-])c1ccccc1', 'nitrobenzene', '硝基苯'],
  ['FC(F)(F)c1ccccc1', '(trifluoromethyl)benzene', '(三氟甲基)苯'], ['Clc1ccc(cc1)C(Cl)(Cl)Cl', '1-chloro-4-(trichloromethyl)benzene', '1-氯-4-(三氯甲基)苯'],
  // 1.0.21 independent review (rev121a): parents with no hydrogen left keep
  // their locants when groups could trade places (E1, E2); the free valence
  // of an alkyl-type name is implied; elision tetrol / tetramine / tetrone
  // (E3); enclosing marks by depth (E4); Chinese 丙-1-亚基 enclosed (E5);
  // (formyloxy) (E6); 碳 in unsaturated parents over ten carbons
  ['Oc1c(O)c(Cl)c(Cl)c(Cl)c1Cl', '3,4,5,6-tetrachlorobenzene-1,2-diol', '3,4,5,6-四氯苯-1,2-二酚'], ['Oc1c(Cl)c(O)c(Cl)c(Cl)c1Cl', '2,4,5,6-tetrachlorobenzene-1,3-diol', '2,4,5,6-四氯苯-1,3-二酚'],
  ['OC(F)(C(F)(F)F)C(F)(F)F', '1,1,1,2,3,3,3-heptafluoropropan-2-ol', '1,1,1,2,3,3,3-七氟丙-2-醇'], ['OC(F)(F)C(F)(F)C(F)(F)F', '1,1,2,2,3,3,3-heptafluoropropan-1-ol', '1,1,2,2,3,3,3-七氟丙-1-醇'],
  ['FC(F)(F)C(=O)C(F)(F)C(F)(F)C(F)(F)F', '1,1,1,3,3,4,4,5,5,5-decafluoropentan-2-one', '1,1,1,3,3,4,4,5,5,5-十氟戊-2-酮'], ['FC(F)(F)C(=O)C(F)(F)F', '1,1,1,3,3,3-hexafluoropropan-2-one', '1,1,1,3,3,3-六氟丙-2-酮'],
  ['N#Cc1c(Cl)c(Cl)c(Cl)c(C#N)c1Cl', '2,4,5,6-tetrachlorobenzene-1,3-dicarbonitrile', '2,4,5,6-四氯苯-1,3-二甲腈'], ['OC(=O)c1c(F)c(F)c(C(O)=O)c(F)c1F', '2,3,5,6-tetrafluorobenzene-1,4-dicarboxylic acid', '2,3,5,6-四氟苯-1,4-二甲酸'],
  ['O=C1C(Cl)(Cl)C(=O)C(Cl)(Cl)C(Cl)(Cl)C1(Cl)Cl', '2,2,4,4,5,5,6,6-octachlorocyclohexane-1,3-dione', '2,2,4,4,5,5,6,6-八氯环己-1,3-二酮'], ['ClC(Cl)C(=O)N(C)C', '2,2-dichloro-N,N-dimethylacetamide', '2,2-二氯-N,N-二甲基乙酰胺'],
  ['FC(F)(F)C(F)(C(F)(F)F)c1ccccc1', '(1,1,1,2,3,3,3-heptafluoropropan-2-yl)benzene', '(1,1,1,2,3,3,3-七氟丙-2-基)苯'], ['FC(F)(F)C(F)(F)C(F)(F)c1ccccc1', '(heptafluoropropyl)benzene', '(七氟丙基)苯'],
  ['FC(F)(F)C(=C1CCCCC1)C(F)(F)F', '(1,1,1,3,3,3-hexafluoropropan-2-ylidene)cyclohexane', '(1,1,1,3,3,3-六氟丙-2-亚基)环己烷'],
  ['OC(=O)C(F)(F)F', 'trifluoroacetic acid', '三氟乙酸'], ['OC(=O)c1c(F)c(F)c(F)c(F)c1F', 'pentafluorobenzoic acid', '五氟苯甲酸'], ['FC(F)(F)C(F)(F)C(F)(F)C(F)(F)C(=O)O', 'nonafluoropentanoic acid', '九氟戊酸'],
  ['OCC(O)C(O)CO', 'butane-1,2,3,4-tetrol', '丁-1,2,3,4-四醇'], ['Oc1c(O)c(O)c(O)c(O)c1O', 'benzenehexol', '苯六酚'], ['Nc1cc(N)c(N)cc1N', 'benzene-1,2,4,5-tetramine', '苯-1,2,4,5-四胺'],
  ['CC(=O)C(=O)C(=O)C(=O)C', 'hexane-2,3,4,5-tetrone', '己-2,3,4,5-四酮'], ['C=CC=CC=CC=C', 'octa-1,3,5,7-tetraene', '辛-1,3,5,7-四烯'],
  ['COCCOCCOCCOCCOCCOCCO', '3,6,9,12,15,18-hexaoxanonadecan-1-ol', '3,6,9,12,15,18-六氧杂十九烷-1-醇'],
  ['CCC=C1CCCCC1', 'propylidenecyclohexane', '(丙-1-亚基)环己烷'], ['CCC=C(CCCC)CCCC', '5-propylidenenonane', '5-(丙-1-亚基)壬烷'],
  ['O=COc1ccc(cc1)C(=O)O', '4-(formyloxy)benzoic acid', '4-(甲酰氧基)苯甲酸'], ['CCCCCCCCC=CC', 'undec-2-ene', '十一碳-2-烯'], ['C1CCCCCC=CCCCC1', 'cyclododecene', '环十二碳烯'],
  ['CC=C=CC', 'penta-2,3-diene', '戊-2,3-二烯'], ['C=C=C=C(C)C', '4-methylpenta-1,2,3-triene', '4-甲基戊-1,2,3-三烯'],
  // 1.0.22 (CHEM-21-01): one of two stereogenic units given – the locant
  // says which; without one only when the structure has a single unit
  ['C/C=C/CC=CCCl', '(5E)-1-chlorohepta-2,5-diene', '(5E)-1-氯庚-2,5-二烯'], ['CC=CC/C=C/CCl', '(2E)-1-chlorohepta-2,5-diene', '(2E)-1-氯庚-2,5-二烯'],
  ['C[C@H](F)CC(Cl)CC', '(2S)-4-chloro-2-fluorohexane', '(2S)-4-氯-2-氟己烷'], ['CC(F)C[C@@H](Cl)CC', '(4S)-4-chloro-2-fluorohexane', '(4S)-4-氯-2-氟己烷'],
  ['C[C@@H](F)CC(Cl)CC', '(2R)-4-chloro-2-fluorohexane', '(2R)-4-氯-2-氟己烷'], ['CC(F)C[C@H](Cl)CC', '(4R)-4-chloro-2-fluorohexane', '(4R)-4-氯-2-氟己烷'],
  ['C/C=C/CC(O)CC', '(5E)-hept-5-en-3-ol', '(5E)-庚-5-烯-3-醇'], ['C[C@@H](O)CC', '(2R)-butan-2-ol', '(R)-丁-2-醇'],
];
// 1.0.23 (scope A of the naming expansion): heteromonocycles – the
// parents, indicated hydrogen by the structure as drawn (1H / 2H / 4H …),
// substituents on C and on N, the heterocycle as parent and as substituent,
// with the groups of the first stage; positional and N–H pairs that must not
// share a name
const HET_NAMES = [
  // parents
  ['c1ccncc1', 'pyridine', '吡啶'], ['c1cncnc1', 'pyrimidine', '嘧啶'], ['c1cnccn1', 'pyrazine', '吡嗪'], ['c1ccnnc1', 'pyridazine', '哒嗪'],
  ['c1cc[nH]c1', '1H-pyrrole', '1H-吡咯'], ['c1c[nH]cn1', '1H-imidazole', '1H-咪唑'], ['c1cn[nH]c1', '1H-pyrazole', '1H-吡唑'],
  ['c1nn[nH]c1', '1H-1,2,3-triazole', '1H-1,2,3-三唑'], ['c1cn[nH]n1', '2H-1,2,3-triazole', '2H-1,2,3-三唑'],
  ['c1nc[nH]n1', '1H-1,2,4-triazole', '1H-1,2,4-三唑'], ['c1nnc[nH]1', '4H-1,2,4-triazole', '4H-1,2,4-三唑'],
  ['c1nnn[nH]1', '1H-tetrazole', '1H-四唑'], ['c1nn[nH]n1', '2H-tetrazole', '2H-四唑'],
  ['c1ccoc1', 'furan', '呋喃'], ['c1ccsc1', 'thiophene', '噻吩'], ['c1cocn1', '1,3-oxazole', '1,3-噁唑'], ['c1cnoc1', '1,2-oxazole', '1,2-噁唑'],
  ['c1cscn1', '1,3-thiazole', '1,3-噻唑'], ['c1cnsc1', '1,2-thiazole', '1,2-噻唑'],
  ['C1CCNC1', 'pyrrolidine', '吡咯烷'], ['C1CCNCC1', 'piperidine', '哌啶'], ['C1CNCCN1', 'piperazine', '哌嗪'], ['C1COCCN1', 'morpholine', '吗啉'],
  ['C1CSCCN1', 'thiomorpholine', '硫代吗啉'], ['C1CCOC1', 'oxolane', '氧杂环戊烷'], ['C1CCOCC1', 'oxane', '氧杂环己烷'],
  // indicated hydrogen on carbon (the tautomer as drawn)
  ['C1C=CC=N1', '2H-pyrrole', '2H-吡咯'], ['C1=CN=CC1', '3H-pyrrole', '3H-吡咯'], ['C1N=CC=N1', '2H-imidazole', '2H-咪唑'], ['C1N=CN=C1', '4H-imidazole', '4H-咪唑'],
  ['C1N=NC=C1', '3H-pyrazole', '3H-吡唑'], ['C1C=NN=C1', '4H-pyrazole', '4H-吡唑'],
  // positional isomers, N–H position (pairs)
  ['Cc1ccccn1', '2-methylpyridine', '2-甲基吡啶'], ['Cc1cccnc1', '3-methylpyridine', '3-甲基吡啶'], ['Cc1ccncc1', '4-methylpyridine', '4-甲基吡啶'],
  ['Cc1nc[nH]c1', '4-methyl-1H-imidazole', '4-甲基-1H-咪唑'], ['Cc1cnc[nH]1', '5-methyl-1H-imidazole', '5-甲基-1H-咪唑'], ['Cc1ncc[nH]1', '2-methyl-1H-imidazole', '2-甲基-1H-咪唑'],
  ['Cn1ccnc1', '1-methyl-1H-imidazole', '1-甲基-1H-咪唑'], ['Cn1cccc1', '1-methyl-1H-pyrrole', '1-甲基-1H-吡咯'], ['Cc1ccc[nH]1', '2-methyl-1H-pyrrole', '2-甲基-1H-吡咯'],
  ['Cc1nnn[nH]1', '5-methyl-1H-tetrazole', '5-甲基-1H-四唑'], ['Cc1nn[nH]n1', '5-methyl-2H-tetrazole', '5-甲基-2H-四唑'], ['Cc1nnnn1C', '1,5-dimethyl-1H-tetrazole', '1,5-二甲基-1H-四唑'],
  ['Cc1occc1', '2-methylfuran', '2-甲基呋喃'], ['Cc1ccoc1', '3-methylfuran', '3-甲基呋喃'], ['Brc1cccs1', '2-bromothiophene', '2-溴噻吩'], ['Brc1ccsc1', '3-bromothiophene', '3-溴噻吩'],
  ['CC1CCOCC1', '4-methyloxane', '4-甲基氧杂环己烷'], ['CC1COCCN1', '3-methylmorpholine', '3-甲基吗啉'], ['CC1CNCCO1', '2-methylmorpholine', '2-甲基吗啉'], ['CN1CCOCC1', '4-methylmorpholine', '4-甲基吗啉'],
  ['Cc1cc(C)on1', '3,5-dimethyl-1,2-oxazole', '3,5-二甲基-1,2-噁唑'], ['Cc1nc(C)sc1', '2,4-dimethyl-1,3-thiazole', '2,4-二甲基-1,3-噻唑'], ['Clc1ccc(Cl)nc1', '2,5-dichloropyridine', '2,5-二氯吡啶'],
  // principal groups on the ring
  ['Nc1ccccn1', 'pyridin-2-amine', '吡啶-2-胺'], ['Oc1cccnc1', 'pyridin-3-ol', '吡啶-3-醇'], ['Oc1ccc(Cl)cn1', '5-chloropyridin-2-ol', '5-氯吡啶-2-醇'],
  ['OC(=O)c1cccnc1', 'pyridine-3-carboxylic acid', '吡啶-3-甲酸'], ['c1ccc(nc1)C(=O)O', 'pyridine-2-carboxylic acid', '吡啶-2-甲酸'],
  ['OC(=O)c1ccc(cn1)C(=O)O', 'pyridine-2,5-dicarboxylic acid', '吡啶-2,5-二甲酸'], ['N#Cc1ccncc1', 'pyridine-4-carbonitrile', '吡啶-4-甲腈'],
  ['NC(=O)c1cnccn1', 'pyrazine-2-carboxamide', '吡嗪-2-甲酰胺'], ['Nc1ncccn1', 'pyrimidin-2-amine', '嘧啶-2-胺'], ['N#Cc1ncccn1', 'pyrimidine-2-carbonitrile', '嘧啶-2-甲腈'],
  ['Oc1cc(O)ncn1', 'pyrimidine-4,6-diol', '嘧啶-4,6-二醇'], ['OC(=O)c1cncnc1', 'pyrimidine-5-carboxylic acid', '嘧啶-5-甲酸'],
  ['O=Cc1ccc[nH]1', '1H-pyrrole-2-carbaldehyde', '1H-吡咯-2-甲醛'], ['O=Cc1ccco1', 'furan-2-carbaldehyde', '呋喃-2-甲醛'], ['OC(=O)c1cccs1', 'thiophene-2-carboxylic acid', '噻吩-2-甲酸'],
  ['Cc1ccc(o1)C(=O)O', '5-methylfuran-2-carboxylic acid', '5-甲基呋喃-2-甲酸'], ['O=[N+]([O-])c1ccc(o1)C=O', '5-nitrofuran-2-carbaldehyde', '5-硝基呋喃-2-甲醛'],
  ['O=Cc1nccs1', '1,3-thiazole-2-carbaldehyde', '1,3-噻唑-2-甲醛'], ['CCCc1nc(cs1)C(=O)O', '2-propyl-1,3-thiazole-4-carboxylic acid', '2-丙基-1,3-噻唑-4-甲酸'],
  ['OC(=O)c1nnn[nH]1', '1H-tetrazole-5-carboxylic acid', '1H-四唑-5-甲酸'],
  ['O=C1CCNCC1', 'piperidin-4-one', '哌啶-4-酮'], ['O=C1CCCN(C)C1', '1-methylpiperidin-3-one', '1-甲基哌啶-3-酮'], ['CN1CCC(O)CC1', '1-methylpiperidin-4-ol', '1-甲基哌啶-4-醇'],
  ['NC(=O)C1CCNCC1', 'piperidine-4-carboxamide', '哌啶-4-甲酰胺'], ['CN(C)C(=O)C1CCNCC1', 'N,N-dimethylpiperidine-4-carboxamide', 'N,N-二甲基哌啶-4-甲酰胺'],
  ['O=C1CCOCC1', 'oxan-4-one', '氧杂环己-4-酮'], ['OC(=O)C1CCOCC1', 'oxane-4-carboxylic acid', '氧杂环己烷-4-甲酸'],
  ['CNc1ccccn1', 'N-methylpyridin-2-amine', 'N-甲基吡啶-2-胺'], ['CN(C)c1ccncc1', 'N,N-dimethylpyridin-4-amine', 'N,N-二甲基吡啶-4-胺'],
  // substituents on N, several kinds
  ['CN1CCCCC1', '1-methylpiperidine', '1-甲基哌啶'], ['CN1CCNCC1', '1-methylpiperazine', '1-甲基哌嗪'], ['CCN1CCN(C)CC1', '1-ethyl-4-methylpiperazine', '1-乙基-4-甲基哌嗪'],
  ['OC1CCN(CC1)C(C)(C)C', '1-tert-butylpiperidin-4-ol', '1-叔丁基哌啶-4-醇'], ['CC1(C)CCNCC1', '4,4-dimethylpiperidine', '4,4-二甲基哌啶'], ['C=C1CCNCC1', '4-methylidenepiperidine', '4-甲亚基哌啶'],
  ['COc1ccccn1', '2-methoxypyridine', '2-甲氧基吡啶'], ['CCOc1ncccn1', '2-ethoxypyrimidine', '2-乙氧基嘧啶'], ['CC(C)c1ccccn1', '2-(propan-2-yl)pyridine', '2-(丙-2-基)吡啶'],
  // the heterocycle as a substituent
  ['OCCc1ccccn1', '2-(pyridin-2-yl)ethan-1-ol', '2-(吡啶-2-基)乙-1-醇'], ['OC(=O)CCc1ccccn1', '3-(pyridin-2-yl)propanoic acid', '3-(吡啶-2-基)丙酸'],
  ['CC(=O)c1cccs1', '1-(thiophen-2-yl)ethan-1-one', '1-(噻吩-2-基)乙-1-酮'], ['NCc1cccnc1', '1-(pyridin-3-yl)methanamine', '1-(吡啶-3-基)甲胺'],
  ['CC(=O)Nc1ccccn1', 'N-(pyridin-2-yl)acetamide', 'N-(吡啶-2-基)乙酰胺'], ['OC(=O)CN1CCOCC1', '(morpholin-4-yl)acetic acid', '(吗啉-4-基)乙酸'],
  ['OCCn1cccc1', '2-(1H-pyrrol-1-yl)ethan-1-ol', '2-(1H-吡咯-1-基)乙-1-醇'], ['OCCn1ccnc1', '2-(1H-imidazol-1-yl)ethan-1-ol', '2-(1H-咪唑-1-基)乙-1-醇'],
  ['OCCn1cncn1', '2-(1H-1,2,4-triazol-1-yl)ethan-1-ol', '2-(1H-1,2,4-三唑-1-基)乙-1-醇'], ['OCCn1nncc1', '2-(1H-1,2,3-triazol-1-yl)ethan-1-ol', '2-(1H-1,2,3-三唑-1-基)乙-1-醇'],
  ['OCCn1nccn1', '2-(2H-1,2,3-triazol-2-yl)ethan-1-ol', '2-(2H-1,2,3-三唑-2-基)乙-1-醇'], ['NCCc1c[nH]cn1', '2-(1H-imidazol-4-yl)ethan-1-amine', '2-(1H-咪唑-4-基)乙-1-胺'],
  ['NCCc1cnc[nH]1', '2-(1H-imidazol-5-yl)ethan-1-amine', '2-(1H-咪唑-5-基)乙-1-胺'], ['OCC1CCCO1', '(oxolan-2-yl)methanol', '(氧杂环戊-2-基)甲醇'],
  ['OCc1cccc(CO)n1', '[6-(hydroxymethyl)pyridin-2-yl]methanol', '[6-(羟甲基)吡啶-2-基]甲醇'], ['OCCOc1ccccn1', '2-[(pyridin-2-yl)oxy]ethan-1-ol', '2-[(吡啶-2-基)氧基]乙-1-醇'],
  ['OC(=O)C(N)Cc1c[nH]cn1', '2-amino-3-(1H-imidazol-4-yl)propanoic acid', '2-氨基-3-(1H-咪唑-4-基)丙酸'],
  // esters: the heterocycle in the acid part (Chinese for the alcohol part refused, as before)
  ['CCOC(=O)c1cccnc1', 'ethyl pyridine-3-carboxylate', '吡啶-3-甲酸乙酯'], ['COC(=O)c1cccn1C', 'methyl 1-methyl-1H-pyrrole-2-carboxylate', '1-甲基-1H-吡咯-2-甲酸甲酯'],
  ['CC(=O)Oc1cccnc1', 'pyridin-3-yl acetate', '乙酸(吡啶-3-基)酯'],
  // stereo on a saturated ring
  ['OC(=O)[C@@H]1CCCN1', '(2S)-pyrrolidine-2-carboxylic acid', '(S)-吡咯烷-2-甲酸'], ['OC(=O)[C@H]1CCCN1', '(2R)-pyrrolidine-2-carboxylic acid', '(R)-吡咯烷-2-甲酸'],
  ['O[C@@H]1CCCNC1', '(3R)-piperidin-3-ol', '(R)-哌啶-3-醇'], ['C[C@@H]1CCCCN1', '(2R)-2-methylpiperidine', '(R)-2-甲基哌啶'],
  ['C[C@@H]1CCC[C@H](C)N1', '(2R,6S)-2,6-dimethylpiperidine', '(2R,6S)-2,6-二甲基哌啶'], ['C[C@@H]1CCCC(C)N1', '(2R)-2,6-dimethylpiperidine', '(2R)-2,6-二甲基哌啶'],
  // ring or chain: English takes the ring (P-44.1.2.2); Chinese not decided here
  ['CCCCCCCC1CCCCN1', '2-heptylpiperidine', null],
];
for (const [smi, en, zh] of HET_NAMES) NAMES.push([smi, en, zh]);
// 1.0.24 (naming revision 4): structures refused before, now named – sulfur
// groups, Hantzsch–Widman and replacement names, hydro prefixes, indicated
// and added hydrogen, fused ring systems, ring assemblies, spiro and von
// Baeyer systems, acid derivatives, N¹ superscripts, a substituent's own
// stereodescriptor. English: the IUPAC 2013 forms (PINs where the Blue Book
// gives one); Chinese: the CCS 2017 forms where labelled, the others named
// with a note (the notes are tested apart below)
// 1.0.25 (naming revision 5): silicon parents and silyl prefixes (P-68.2,
// P-44.1.2 senior atom, P-16.5.1.3.1 parentheses for mononuclear parents);
// ring assemblies of three or more identical systems (P-28)
const NAMES_V5 = [
  ['C[Si](C)(C)C', 'tetramethylsilane', '四甲基硅烷'], ['C[Si](C)(C)O', 'trimethylsilanol', '三甲基硅醇'],
  ['CC(C)(C)[Si](C)(C)OCCO', '2-{[tert-butyldi(methyl)silyl]oxy}ethan-1-ol', '2-[叔丁基(二甲基)硅氧基]乙-1-醇'],
  ['C[Si](C)(C)N1C=CN=C1', '1-(trimethylsilyl)-1H-imidazole', '1-(三甲基硅基)-1H-咪唑'], ['C[Si](C)(C)c1ccccc1', 'trimethyl(phenyl)silane', '三甲基(苯基)硅烷'],
  ['C[Si](C)(C)Cl', 'chlorotri(methyl)silane', '氯(三甲基)硅烷'], ['C[Si](C)(C)[Si](C)(C)C', 'hexamethyldisilane', '六甲基乙硅烷'],
  ['O[Si](c1ccccc1)(c1ccccc1)O', 'diphenylsilanediol', '二苯基硅二醇'], ['CC(C)[Si](C(C)C)(C(C)C)OC1CCCCC1', '(cyclohexyloxy)tri(propan-2-yl)silane', '(环己氧基)[三(丙-2-基)]硅烷'],
  ['c1ccc(cc1)-c1ccc(cc1)-c1ccccc1', '1,1′:4′,1″-terphenyl', '1,1′:4′,1″-三联苯'], ['c1ccc(cc1)-c1cccc(c1)-c1ccccc1', '1,1′:3′,1″-terphenyl', '1,1′:3′,1″-三联苯'],
  ['s1cccc1-c1ccc(s1)-c1cccs1', '2,2′:5′,2″-terthiophene', '2,2′:5′,2″-三联噻吩'], ['n1ccccc1-c1cccc(n1)-c1ccccn1', '2,2′:6′,2″-terpyridine', '2,2′:6′,2″-三联吡啶'],
  ['c1ccc(cc1)-c1cc(cc(c1)-c1ccccc1)-c1ccccc1', '5′-phenyl-1,1′:3′,1″-terphenyl', '5′-苯基-1,1′:3′,1″-三联苯'],
  ['OC(=O)c1ccc(cc1)-c1ccc(cc1)-c1ccccc1', '[1,1′:4′,1″-terphenyl]-4-carboxylic acid', '[1,1′:4′,1″-三联苯]-4-甲酸'],
  ['c1ccc(cc1)-c1ccc(cc1)-c1ccc(cc1)-c1ccccc1', '1,1′:4′,1″:4″,1‴-quaterphenyl', '1,1′:4′,1″:4″,1‴-四联苯'],
  ['BrC(Cl)Cl', 'bromodi(chloro)methane', '溴二氯甲烷'],
  // (a multiplier before a Chinese name that begins with a numeral: in
  // parentheses, or 二十二烷基 would read as docosyl)
  ['CCCCCCCCCCCCN(CCCCCCCCCCCC)CCCCCCCCCCCC', 'N,N-didodecyldodecan-1-amine', 'N,N-二(十二烷基)十二烷-1-胺'],
  ['CCCCCCCCCCCCCCCC(=O)OCC(COC(=O)CCCCCCCCCCCCCCC)OC(=O)CCCCCCCCCCCCCCC', 'propane-1,2,3-triyl trihexadecanoate', '丙-1,2,3-三醇三(十六烷酸)酯'],
  ['CCCCCCCCCCCCCCCC(=O)[O-].CCCCCCCCCCCCCCCC(=O)[O-].[Ca+2]', 'calcium dihexadecanoate', '二(十六烷酸)钙'],
  ['O=C(OCCCCCCCCCCCC)c1ccccc1C(=O)OCCCCCCCCCCCC', 'didodecyl benzene-1,2-dicarboxylate', '苯-1,2-二甲酸二(十二烷基)酯'],
  ['CCCCCCCCCCCOP(=O)(OCCCCCCCCCCC)OCCCCCCCCCCC', 'triundecyl phosphate', '磷酸三(十一烷基)酯'],
  ['CCCCCCCCCCCC[Si](CCCCCCCCCCCC)(Cl)Cl', 'dichlorodi(dodecyl)silane', '二氯[二(十二烷基)]硅烷'],
];
// 1.0.25: N–N, N–O, O–O, S–S compounds (Blue Book P-63.3, P-63.4, P-65.1.4,
// P-66.3, P-68.3.1, P-68.4 examples; Chinese CCS 2017 pp. 46, 173–175, 184,
// 194–195, 206–210, 219, 244–245)
const NAMES_V6 = [
  ['CNN', 'methylhydrazine', '甲基肼'], ['NNc1ccccc1', 'phenylhydrazine', '苯基肼'], ['CN(C)N', '1,1-dimethylhydrazine', '1,1-二甲基肼'],
  ['NCNN', '1-hydrazinylmethanamine', '1-肼基甲胺'], ['NNC(=O)O', 'hydrazinecarboxylic acid', '肼甲酸'], ['NNCC#N', 'hydrazinylacetonitrile', '肼基乙腈'],
  ['CNNN', '1-methyltriazane', '1-甲基丙氮烷'], ['c1ccc(cc1)NN=Nc1ccccc1', '1,3-diphenyltriaz-1-ene', '1,3-二苯基丙氮-1-烯'],
  ['CN(N=Nc1ccccc1)c1ccccc1', '3-methyl-1,3-diphenyltriaz-1-ene', '3-甲基-1,3-二苯基丙氮-1-烯'], ['OC(=O)c1ccc(cc1)NN=N', '4-(triaz-2-en-1-yl)benzoic acid', '4-(丙氮-2-烯-1-基)苯甲酸'],
  ['CCCCC(=O)NN', 'pentanehydrazide', '戊酰肼'], ['NNC(=O)C1CCCCC1', 'cyclohexanecarbohydrazide', '环己烷甲酰肼'], ['NNC(=O)N1CCCCC1', 'piperidine-1-carbohydrazide', '哌啶-1-甲酰肼'],
  ['CC(=O)NN', 'acetohydrazide', '乙酰肼'], ['NNC(=O)c1ccccc1', 'benzohydrazide', '苯甲酰肼'], ['CC(=O)N(C)N', 'N-methylacetohydrazide', 'N-甲基乙酰肼'],
  ['CC(Cl)C(=O)N(C)N(C)C', '2-chloro-N,N′,N′-trimethylpropanehydrazide', '2-氯-N,N′,N′-三甲基丙酰肼'],
  ['O=C(NNC(=O)c1ccccc1)c1ccccc1', 'N′-benzoylbenzohydrazide', '1,2-二苯甲酰基肼'],
  ['CCC(=O)N(C)N(CC)C(C)=O', 'N′-acetyl-N′-ethyl-N-methylpropanehydrazide', '1-乙酰基-1-乙基-2-甲基-2-丙酰基肼'],
  ['NNC(=O)CC(=O)O', '3-hydrazinyl-3-oxopropanoic acid', '3-肼基-3-氧亚基丙酸'], ['CS(=O)(=O)NN', 'methanesulfonohydrazide', '甲磺酰肼'],
  ['CCC=NN', 'propylidenehydrazine', '(丙-1-亚基)肼'], ['CC(C)=NN(C)C', '1,1-dimethyl-2-(propan-2-ylidene)hydrazine', '1,1-二甲基-2-(丙-2-亚基)肼'],
  ['CC(C)=NNc1ccccc1C(=O)O', '2-[(propan-2-ylidene)hydrazinyl]benzoic acid', '2-[(丙-2-亚基)肼基]苯甲酸'],
  ['OC(=O)C1CCC(CC1)=NNc1ccccc1', '4-(phenylhydrazinylidene)cyclohexane-1-carboxylic acid', '4-(苯基肼亚基)环己烷-1-甲酸'],
  ['CC(C)=NN=C(C)C', 'di(propan-2-ylidene)hydrazine', '1,2-二(丙-2-亚基)肼'], ['CCC(C)=NN=C1CCCCC1', '(butan-2-ylidene)(cyclohexylidene)hydrazine', '1-(丁-2-亚基)-2-环己亚基肼'],
  ['CC(C)=NN=C1CCC(CC1)C(=O)O', '4-[(propan-2-ylidene)hydrazinylidene]cyclohexane-1-carboxylic acid', '4-[(丙-2-亚基)肼亚基]环己烷-1-甲酸'],
  ['NNC(N)=O', 'hydrazinecarboxamide', '肼甲酰胺'], ['NNC(=O)Nc1ccccc1', 'N-phenylhydrazinecarboxamide', 'N-苯基肼甲酰胺'], ['CNC(=O)N(C)N', 'N,1-dimethylhydrazine-1-carboxamide', 'N,1-二甲基肼-1-甲酰胺'],
  ['CCCC(CC)=NNC(=O)N(c1ccccc1)c1ccccc1', '2-(hexan-3-ylidene)-N,N-diphenylhydrazine-1-carboxamide', '2-(己-3-亚基)-N,N-二苯基肼-1-甲酰胺'],
  ['CC(C)(C)OC(=O)NN', 'tert-butyl hydrazinecarboxylate', '肼甲酸叔丁酯'],
  ['CN=NC', 'dimethyldiazene', '二甲基乙氮烯'], ['c1ccccc1N=Nc1ccccc1', 'diphenyldiazene', '二苯基乙氮烯'],
  ['Clc1cccc(c1)N=Nc1ccc(Cl)cc1', '(3-chlorophenyl)(4-chlorophenyl)diazene', '(3-氯苯基)(4-氯苯基)乙氮烯'], ['C=CN=NC', 'ethenyl(methyl)diazene', '乙烯基(甲基)乙氮烯'],
  ['O=CN=NC=O', 'diazenedicarbaldehyde', '乙氮烯二甲醛'], ['N#CN=Nc1ccccc1', 'phenyldiazenecarbonitrile', '苯基乙氮烯甲腈'],
  ['OS(=O)(=O)c1ccc(cc1)N=Nc1ccccc1', '4-(phenyldiazenyl)benzene-1-sulfonic acid', '4-(苯基乙氮烯基)苯-1-磺酸'],
  ['Cc1cc(Cl)ccc1N=Nc1c(N)ccc2ccccc12', '1-[(4-chloro-2-methylphenyl)diazenyl]naphthalen-2-amine', '1-[(4-氯-2-甲基苯基)乙氮烯基]萘-2-胺'],
  ['CN=NCC(=O)O', '(methyldiazenyl)acetic acid', '(甲基乙氮烯基)乙酸'],
  ['CNO', 'N-hydroxymethanamine', 'N-甲基羟胺'], ['CN(C)O', 'N-hydroxy-N-methylmethanamine', 'N,N-二甲基羟胺'], ['ONc1ccccc1', 'N-hydroxyaniline', 'N-苯基羟胺'],
  ['CON', 'O-methylhydroxylamine', 'O-甲基羟胺'], ['NOc1ccccc1', 'O-phenylhydroxylamine', 'O-苯基羟胺'], ['CNOC', 'N-methoxymethanamine', 'N,O-二甲基羟胺'],
  ['CC(=O)ONC', 'O-acetyl-N-methylhydroxylamine', 'O-乙酰-N-甲基羟胺'], ['ONc1ccc(O)cc1', '4-(hydroxyamino)phenol', '4-(羟基氨基)苯酚'],
  ['NCCON', '2-(aminooxy)ethan-1-amine', '2-(氨基氧基)乙-1-胺'], ['CNON', 'N-(aminooxy)methanamine', 'N-(氨基氧基)甲胺'],
  ['ON1CCCCC1', 'piperidin-1-ol', '哌啶-1-醇'], ['NN1CCCC1', 'pyrrolidin-1-amine', '吡咯烷-1-胺'], ['CON(C)C(C)=O', 'N-methoxy-N-methylacetamide', 'N-甲氧基-N-甲基乙酰胺'],
  ['CCOOC', '(methylperoxy)ethane', '(甲基过氧基)乙烷'], ['CC(C)OOC', '2-(methylperoxy)propane', '2-(甲基过氧基)丙烷'], ['CCOOc1ccccc1', '(ethylperoxy)benzene', '(乙基过氧基)苯'],
  ['OOC1CCCc2ccccc12', '1,2,3,4-tetrahydronaphthalene-1-peroxol', '1-过羟基-1,2,3,4-四氢萘'], ['CN(C)CCC(C)(C)OO', '4-(dimethylamino)-2-methylbutane-2-peroxol', '3-过羟基-N,N,3-三甲基丁-1-胺'],
  ['OON1CCCC1', 'pyrrolidine-1-peroxol', '1-过羟基吡咯烷'], ['OOCC(=O)c1ccccc1', '2-hydroperoxy-1-phenylethan-1-one', '2-过羟基-1-苯基乙-1-酮'], ['OCCOO', '2-hydroperoxyethan-1-ol', '2-过羟基乙-1-醇'],
  ['O=COO', 'methaneperoxoic acid', '过氧甲酸'], ['CC(=O)OO', 'ethaneperoxoic acid', '过氧乙酸'], ['OOC(=O)c1ccccc1', 'benzenecarboperoxoic acid', '过氧苯甲酸'],
  ['OOC(=O)C1CCCCC1', 'cyclohexanecarboperoxoic acid', '环己烷过氧甲酸'],
  ['OOC(=O)CCCCC(=O)O', '6-hydroperoxy-6-oxohexanoic acid', '6-过羟基-6-氧亚基己酸'], ['OOC(=O)c1ccccc1C(=O)O', '2-carbonoperoxoylbenzoic acid', '2-过氧羧基苯甲酸'],
  ['CC(=O)OOC(C)=O', 'acetic peroxyanhydride', null], ['O=C(OOC(=O)c1ccccc1)c1ccccc1', 'benzoic peroxyanhydride', null],
  ['CSSC', '(methyldisulfanyl)methane', '二甲基二硫烷'],
  // 1.0.25: ions, zwitterions, N-oxides, salts (P-62.5, P-72–P-77; CCS 2017 6.2.5, 6.2.6, 6.5.4.1, 6.7)
  ['CC[N+](C)(C)C', 'N,N,N-trimethylethanaminium', '乙基(三甲基)铵'], ['CC(=O)[O-]', 'acetate', '乙酸根离子'], ['C[n+]1ccccc1', '1-methylpyridin-1-ium', '1-甲基吡啶-1-正离子'],
  ['[O-][n+]1ccccc1', 'pyridine 1-oxide', '吡啶 1-氧化物'], ['[O-][n+]1cc[n+]([O-])cc1', 'pyrazine 1,4-dioxide', '吡嗪 1,4-二氧化物'], ['C[N+](C)(C)[O-]', 'N,N-dimethylmethanamine N-oxide', 'N,N-二甲基甲胺氧化物'],
  ['CN(C)CCCCC[N+](C)(C)[O-]', '5-(dimethylamino)-N,N-dimethylpentan-1-amine N-oxide', '5-(二甲氨基)-N,N-二甲基戊-1-胺氧化物'],
  ['c1ccc(cc1)N=[N+]([O-])c1ccccc1', 'diphenyldiazene oxide', '二苯基乙氮烯氧化物'], ['Clc1c(ccc2ccccc12)N=[N+]([O-])c1ccccc1', '1-(1-chloronaphthalen-2-yl)-2-phenyldiazene 2-oxide', '1-(1-氯萘-2-基)-2-苯基乙氮烯-2-氧化物'],
  ['OC(=O)c1c(ccc2ccccc12)N=[N+]([O-])c1ccccc1', '1-(1-carboxynaphthalen-2-yl)-2-phenyldiazene 2-oxide', '1-(1-羧基萘-2-基)-2-苯基乙氮烯-2-氧化物'],
  ['C[NH3+]', 'methanaminium', '甲铵'], ['C[N+](C)(C)C', 'N,N,N-trimethylmethanaminium', '四甲基铵'], ['c1cc[nH+]cc1', 'pyridin-1-ium', '吡啶-1-正离子'],
  ['CCn1cc[n+](C)c1', '1-ethyl-3-methyl-1H-imidazol-3-ium', '1-乙基-3-甲基-1H-咪唑-3-正离子'], ['C1CC[N+](C)(C)CC1', '1,1-dimethylpiperidin-1-ium', '1,1-二甲基哌啶-1-正离子'],
  ['CC=[NH+]C', 'N-methylethaniminium', 'N-甲基乙烷亚铵'], ['[NH3+]CC[NH3+]', 'ethane-1,2-bis(aminium)', '乙-1,2-二铵'],
  ['CC(C)[O-]', 'propan-2-olate', '丙-2-醇根离子'], ['C[O-]', 'methoxide', '甲醇根离子'], ['[O-]S(=O)(=O)c1ccccc1', 'benzenesulfonate', '苯磺酸根离子'],
  ['OC(=O)CCCCC(=O)[O-]', 'hydrogen hexanedioate', '己二酸氢根离子'], ['[O-]c1ccccc1[O-]', 'benzene-1,2-bis(olate)', '苯-1,2-双酚根离子'],
  ['[NH3+]CC(=O)[O-]', 'azaniumylacetate', '铵基乙酸根离子'], ['C[N+](C)(C)CC(=O)[O-]', '(trimethylazaniumyl)acetate', '(三甲基铵基)乙酸根离子'],
  ['C[n+]1ccccc1C(=O)[O-]', '1-methylpyridin-1-ium-2-carboxylate', '1-甲基吡啶-1-正离子-2-甲酸根离子'],
  ['CC(=O)[O-].[Na+]', 'sodium acetate', '乙酸钠'], ['CC(=O)[O-].CC(=O)[O-].[Ca+2]', 'calcium diacetate', '二乙酸钙'],
  ['[O-]C(=O)CCC(=O)[O-].[Na+].[Na+]', 'disodium butanedioate', '丁二酸二钠'], ['[O-]C(=O)CCC(=O)[O-].[K+].[Na+]', 'potassium sodium butanedioate', '丁二酸钾钠'],
  ['C[NH3+].[Cl-]', 'methanaminium chloride', '氯化甲铵'], ['C[NH3+].C[NH3+].[O-]S(=O)(=O)[O-]', 'bis(methanaminium) sulfate', null],
  ['CCn1cc[n+](C)c1.F[B-](F)(F)F', '1-ethyl-3-methyl-1H-imidazol-3-ium tetrafluoroborate', '四氟硼酸 1-乙基-3-甲基-1H-咪唑-3-正离子'],
  ['C[O-].[Na+]', 'sodium methoxide', '甲醇钠'], ['CN.Cl', 'methanamine hydrochloride', '甲胺盐酸盐(1/1)'], ['NCCN.Cl.Cl', 'ethane-1,2-diamine dihydrochloride', '乙-1,2-二胺盐酸盐(1/2)'],
  ['C[NH2+]c1ccccc1.[Br-]', 'N-methylanilinium bromide', '溴化-N-甲基苯铵'], ['OC(=O)CCC(=O)[O-].[K+]', 'potassium hydrogen butanedioate', '丁二酸氢钾'],
  ['CCCC[N+](CCCC)(CCCC)CCCC.[OH-]', 'N,N,N-tributylbutan-1-aminium hydroxide', '氢氧化四丁基铵'], ['CC(=O)[O-].[NH4+]', 'ammonium acetate', '乙酸铵'],
  ['CC(=O)ON=C(C)C', '1-{[(propan-2-ylidene)amino]oxy}ethan-1-one', '1-{[(丙-2-亚基)氨基]氧基}乙-1-酮'], ['O/N=C/c1ccc(cc1)C(=O)O', '4-[(E)-(hydroxyimino)methyl]benzoic acid', '4-[(E)-(羟氨亚基)甲基]苯甲酸'],
  ['O=C(N/N=C/c1ccccc1)c1ccccc1', 'N′-[(E)-benzylidene]benzohydrazide', 'N′-[(E)-苯甲亚基]苯甲酰肼'], ['c1ccc(cc1)/C=N/N=C/c1ccccc1', '(1E,2E)-1,2-dibenzylidenehydrazine', '(1E,2E)-1,2-二苯甲亚基肼'],
  ['CC(C)=NOCc1ccccc1', 'N-(benzyloxy)propan-2-imine', 'N-(苄氧基)丙烷-2-亚胺'], ['COC(=O)CCCCCCCc1ccc(cc1)C(=O)OC', 'methyl 4-(8-methoxy-8-oxooctyl)benzoate', '8-[4-(甲氧羰基)苯基]辛酸甲酯'],
  // 1.0.25: esters of polyols, mixed esters, esters with ester prefixes (P-65.6.3.3; CCS 2017 6.5.4.2)
  ['CC(=O)OCCOC(C)=O', 'ethane-1,2-diyl diacetate', '乙-1,2-二醇二乙酸酯'], ['CC(=O)OCC(COC(C)=O)OC(C)=O', 'propane-1,2,3-triyl triacetate', '丙-1,2,3-三醇三乙酸酯'],
  ['ClCC(=O)OCCCOC(=O)CCl', 'propane-1,3-diyl bis(chloroacetate)', '丙-1,3-二醇二(氯乙酸)酯'], ['CCCC(=O)OC(C)OC(=O)CCC', 'ethane-1,1-diyl dibutanoate', '乙-1,1-二醇二丁酸酯'],
  ['CC(=O)OCOC=O', 'methylene acetate formate', null], ['CC(=O)Oc1ccc(cc1)OC(=O)C(Cl)Cl', '1,4-phenylene acetate dichloroacetate', null],
  ['CCC(=O)OCC(COC(C)=O)OC(C)=O', 'propane-1,2,3-triyl 1,2-diacetate 3-propanoate', null],
  ['CCCCCCCCCCCCCCCC(=O)OCC(OC(C)=O)COC(=O)CCCCCCC/C=C\\CCCCCCCC', 'propane-1,2,3-triyl 2-acetate 1-hexadecanoate 3-[(9Z)-octadec-9-enoate]', null],
  ['CCOC(=O)CC(=O)OC', 'ethyl methyl propanedioate', '丙二酸乙甲酯'], ['CCOC(=O)C(CC(C)C(=O)OC)C(=O)OCC', '1,1-diethyl 3-methyl butane-1,1,3-tricarboxylate', null],
  ['CC(=O)Oc1ccccc1C(=O)OC', 'methyl 2-(acetyloxy)benzoate', '2-(乙酰氧基)苯甲酸甲酯'], ['CC(=O)OCCOC(=O)CCC(=O)OC', '2-(acetyloxy)ethyl methyl butanedioate', '丁二酸[2-(乙酰氧基)乙基]甲基酯'],
  ['O=C(Oc1ccccc1)c1cccc(c1)OC(=O)c1ccccc1', 'phenyl 3-(benzoyloxy)benzoate', '3-(苯甲酰氧基)苯甲酸苯酯'],
  ['COC(=O)c1cccc(c1)OC(=O)CCC(=O)Oc1cccc(c1)C(=O)OC', 'bis[3-(methoxycarbonyl)phenyl] butanedioate', '丁二酸二[3-(甲氧羰基)苯基]酯'],
  ['COC(=O)COC(=O)CCC(=O)Oc1cccc(c1)C(=O)OC', '3-(methoxycarbonyl)phenyl 2-methoxy-2-oxoethyl butanedioate', '丁二酸[3-(甲氧羰基)苯基](2-甲氧基-2-氧亚基乙基)酯'],
  ['CC(=O)Oc1ccc(cc1)-c1ccc(OC(C)=O)cn1', '6-[4-(acetyloxy)phenyl]pyridin-3-yl acetate', '乙酸{6-[4-(乙酰氧基)苯基]吡啶-3-基}酯'], ['CC(=O)OCCc1ccccc1OC(C)=O', '2-[2-(acetyloxy)ethyl]phenyl acetate', '乙酸{2-[2-(乙酰氧基)乙基]苯基}酯'],
  ['CC(=O)OCCc1ccccc1COC(C)=O', '2-{2-[(acetyloxy)methyl]phenyl}ethyl acetate', '乙酸(2-{2-[(乙酰氧基)甲基]苯基}乙基)酯'], ['CC(=O)OC1CCCCC1', 'cyclohexyl acetate', '乙酸环己酯'],
  // Chinese ring or chain by CCS 2017 5.3.3 (as many principal groups: more atoms)
  ['O=CCCCCCCCC1CCCC(C=O)C1', '3-(8-oxooctyl)cyclohexane-1-carbaldehyde', '8-(3-甲酰基环己基)辛醛'], ['OC(CCCCCO)C1CCC(O)CC1', '1-(4-hydroxycyclohexyl)hexane-1,6-diol', '1-(4-羟基环己基)己-1,6-二醇'],
  ['O=Cc1ccc(CCCCCCC=O)cc1', '4-(7-oxoheptyl)benzaldehyde', '7-(4-甲酰基苯基)庚醛'], ['CCCCCCCCc1ccccn1', '2-octylpyridine', null], ['CCCCCCCCc1ccccc1', 'octylbenzene', null],
  ['CC(=O)ON1C(=O)CCC1=O', '2,5-dioxopyrrolidin-1-yl acetate', '乙酸(2,5-二氧亚基吡咯烷-1-基)酯'], ['CC(=O)ON(C)C', 'O-acetyl-N,N-dimethylhydroxylamine', 'O-乙酰-N,N-二甲基羟胺'], ['c1ccccc1SSc1ccccc1', '(phenyldisulfanyl)benzene', '二苯基二硫烷'], ['CCSS', 'ethanedithioperoxol', '乙基二硫烷'],
  ['CSSS', 'methyltrisulfane', '甲基三硫烷'], ['CSSSC', 'dimethyltrisulfane', '二甲基三硫烷'], ['OC(=O)CSS', 'disulfanylacetic acid', '二硫烷基乙酸'],
  // 1.0.25 isotopically substituted compounds (IUPAC 2013 P-82 examples; CCS
  // 2017 ch. 9: (1-²H₁)乙醇, (2,2,2-²H₃)乙(²H)醇)
  ['[14CH4]', '(¹⁴C)methane', '(¹⁴C)甲烷'], ['Cl[12CH](Cl)Cl', 'trichloro(¹²C)methane', '三氯(¹²C)甲烷'], ['[2H]C', '(²H₁)methane', '(²H₁)甲烷'],
  ['[2H]C([2H])(Cl)Cl', 'dichloro(²H₂)methane', '二氯(²H₂)甲烷'], ['[2H]C([2H])([2H])Oc1ccccc1', '(²H₃)methoxybenzene', '(²H₃)甲氧基苯'],
  ['[13CH3][13C](=O)c1ccccc1', '1-phenyl(1,2-¹³C₂)ethan-1-one', '1-苯基(1,2-¹³C₂)乙-1-酮'], ['[13CH3]c1ccccc1[13CH3]', '1,2-di[(¹³C)methyl]benzene', '1,2-二[(¹³C)甲基]苯'],
  ['[2H]CCO', '(2-²H₁)ethan-1-ol', '(2-²H₁)乙醇'], ['[13CH3]CO', '(2-¹³C)ethan-1-ol', '(2-¹³C)乙醇'], ['N[14CH2]C1(O)CCCC1', '1-[amino(¹⁴C)methyl]cyclopentan-1-ol', '1-[氨基(¹⁴C)甲基]环戊-1-醇'],
  ['NCC1([18OH])CCCC1', '1-(aminomethyl)cyclopentan-1-(¹⁸O)ol', '1-(氨基甲基)环戊-1-(¹⁸O)醇'], ['CC(=O)Nc1ccc2c(c1)Cc1cc(ccc1-2)[131I]', 'N-[7-(¹³¹I)iodo-9H-fluoren-2-yl]acetamide', 'N-[7-(¹³¹I)碘-9H-芴-2-基]乙酰胺'],
  ['CCOC(=O)[14CH2][14CH2]C(=O)[O-].[Na+]', 'sodium 4-ethoxy-4-oxo(2,3-¹⁴C₂)butanoate', '4-乙氧基-4-氧亚基(2,3-¹⁴C₂)丁酸钠'], ['[14CH2]1CCSC1c1ccncc1', '4-[(3-¹⁴C)thiolan-2-yl]pyridine', '4-[(3-¹⁴C)硫杂环戊-2-基]吡啶'],
  ['[2H]CC([35Cl])C(CC)C([2H])([2H])[2H]', '2-(³⁵Cl)chloro-3-(²H₃)methyl(1-²H₁)pentane', '2-(³⁵Cl)氯-3-(²H₃)甲基(1-²H₁)戊烷'], ['[13CH3]c1ncccc1C', '2-(¹³C)methyl-3-methylpyridine', '2-(¹³C)甲基-3-甲基吡啶'],
  ['OCC(CC([2H])[2H])C(CC)CCC', '2-(2,2-²H₂)ethyl-3-ethylhexan-1-ol', '2-(2,2-²H₂)乙基-3-乙基己-1-醇'], ['[15nH]1ccc2ccccc12', '(¹⁵N)-1H-indole', '(¹⁵N)-1H-吲哚'],
  ['[15NH]1CCc2ccccc12', '2,3-dihydro(¹⁵N)-1H-indole', '2,3-二氢(¹⁵N)-1H-吲哚'], ['[2H]CC(=O)O', '(2-²H₁)acetic acid', '(2-²H₁)乙酸'], ['CC(=O)O[2H]', '(O-²H)acetic acid', '(O-²H)乙酸'],
  ['CCCC[14C](=O)O[3H]', '(1-¹⁴C)pentan(³H)oic acid', '(1-¹⁴C)戊(³H)酸'], ['[14CH](=O)[O-].[Na+]', 'sodium (¹⁴C)formate', '(¹⁴C)甲酸钠'], ['[2H]OC(=O)C1CCCCC1', 'cyclohexane(²H)carboxylic acid', '环己烷(²H)甲酸'],
  ['[14CH3]Cc1ccc(cc1)C(=O)O', '4-(2-¹⁴C)ethylbenzoic acid', '4-(2-¹⁴C)乙基苯甲酸'], ['CCC(=O)O[14CH2]C', '(1-¹⁴C)ethyl propanoate', '丙酸(1-¹⁴C)乙酯'], ['C[14CH2]C(=O)OCC', 'ethyl (2-¹⁴C)propanoate', '(2-¹⁴C)丙酸乙酯'],
  ['CC(=O)N[2H]', '(N-²H₁)acetamide', '(N-²H₁)乙酰胺'], ['[2H]N([2H])c1ccccc1', '(N-²H₂)aniline', '(N-²H₂)苯胺'], ['[2H]C([2H])([2H])O', '(²H₃)methanol', '(²H₃)甲醇'], ['CO[2H]', 'methan(²H)ol', '甲(²H)醇'],
  ['[2H]C([2H])([2H])O[2H]', '(²H₄)methanol', '(²H₄)甲醇'], ['[2H]C([2H])([2H])CO[2H]', '(2,2,2-²H₃)ethan-1-(²H)ol', '(2,2,2-²H₃)乙(²H)醇'], ['[2H]C([2H])([2H])C#N', '(²H₃)acetonitrile', '(²H₃)乙腈'],
  ['[15n]1c([2H])cc([2H])cc1', '(2,4-²H₂,¹⁵N)pyridine', '(2,4-²H₂,¹⁵N)吡啶'], ['[2H]c1c([2H])c([2H])c([2H])c([2H])c1[2H]', '(²H₆)benzene', '(²H₆)苯'], ['N#[13C]c1ccccc1', 'benzene(¹³C)carbonitrile', '苯(¹³C)甲腈'],
  ['O[13C](=O)c1ccccc1', 'benzene(¹³C)carboxylic acid', '苯(¹³C)甲酸'], ['NN[13CH2]c1ccccc1', '[phenyl(¹³C)methyl]hydrazine', '[苯基(¹³C)甲基]肼'],
  ['[2H]CC(F)(F)F', '1,1,1-trifluoro(2-²H₁)ethane', '1,1,1-三氟(2-²H₁)乙烷'], ['[2H]c1c(Cl)cccc1F', '1-chloro-3-fluoro(2-²H)benzene', '1-氯-3-氟(2-²H)苯'], ['Oc1c(OC)c([3H])c([3H])c([3H])c1[3H]', '2-methoxy(3,4,5,6-³H₄)phenol', '2-甲氧基(3,4,5,6-³H₄)苯酚'],
  ['C[14CH2]CC', '(2-¹⁴C)butane', '(2-¹⁴C)丁烷'], ['CC([2H])([2H])[14CH2]C', '(3-¹⁴C,2,2-²H₂)butane', '(3-¹⁴C,2,2-²H₂)丁烷'], ['C[14CH2]C([2H])C', '(2-¹⁴C,3-²H₁)butane', '(2-¹⁴C,3-²H₁)丁烷'], ['Oc1cc([3H])ccc1', '(3-³H)phenol', '(3-³H)苯酚'],
  ['C[C@@H]([2H])O', '(1R)-(1-²H₁)ethan-1-ol', '(R)-(1-²H₁)乙醇'], ['[2H]/C=C/C', '(1E)-(1-²H₁)prop-1-ene', '(E)-(1-²H₁)丙烯'], ['CC[C@@](C)([2H])O', '(2S)-(2-²H)butan-2-ol', '(S)-(2-²H)丁-2-醇'],
  ['ClC/C([2H])=C/C', '(2E)-1-chloro(2-²H)but-2-ene', '(E)-1-氯(2-²H)丁-2-烯'], ['C[C@@H](Cl)[C@](C)([2H])O', '(2R,3R)-3-chloro(2-²H)butan-2-ol', '(2R,3R)-3-氯(2-²H)丁-2-醇'],
  ['c1ccccc1[C@H](C)[2H]', '[(1S)-(1-²H₁)ethyl]benzene', '[(S)-(1-²H₁)乙基]苯'], ['[2H]C[C@@H](C)O', '(2R)-(1-²H₁)propan-2-ol', '(R)-(1-²H₁)丙-2-醇'], ['IC[C@@H](O)C[131I]', '(2R)-1-(¹³¹I)iodo-3-iodopropan-2-ol', '(R)-1-(¹³¹I)碘-3-碘丙-2-醇'],
  ['C[C@@H]([2H])C[C@@H]([3H])C', '(2S,4R)-(4-²H₁,2-³H₁)pentane', '(2S,4R)-(4-²H₁,2-³H₁)戊烷'], ['OC[C@@H](O[2H])C([2H])=O', '(2R)-2-(²H)hydroxy-3-hydroxy(1-²H)propanal', '(R)-2-(²H)羟基-3-羟基(1-²H)丙醛'],
  ['[2H]C([2H])(Cl)C(=O)O', '2-chloro(2,2-²H₂)acetic acid', '2-氯(2,2-²H₂)乙酸'],
  // 1.0.25 phosphorus and boron (P-67.1, P-68.1, P-68.3.2, P-73; CCS 2017 pp. 147–149, 229–230, 252)
  ['c1ccc(cc1)Pc1ccccc1', 'diphenylphosphane', '二苯基磷烷'], ['c1coc(c1)P(c1ccco1)c1ccco1', 'tri(furan-2-yl)phosphane', '三(呋喃-2-基)磷烷'], ['Nc1ccccc1P', '2-phosphanylaniline', '2-亚膦基苯胺'],
  ['c1ccc(cc1)P(c1ccccc1)c1ccccn1', '2-(diphenylphosphanyl)pyridine', '2-(二苯基亚膦基)吡啶'], ['OC(=O)c1ccc(cc1)P(c1ccccc1)c1ccccc1', '4-(diphenylphosphanyl)benzoic acid', '4-(二苯基亚膦基)苯甲酸'],
  ['O=P(c1ccccc1)(c1ccccc1)c1ccccc1', 'triphenyl-λ⁵-phosphanone', '三苯基-λ⁵-磷烷酮'], ['CCCCP(=S)(CCCC)CCCC', 'tributyl-λ⁵-phosphanethione', '三丁基-λ⁵-磷烷硫酮'], ['O=[PH](c1ccccc1)c1ccccc1', 'diphenyl-λ⁵-phosphanone', '二苯基-λ⁵-磷烷酮'],
  ['COc1ccccc1[P@](C)(=O)c1ccccc1', '(R)-(2-methoxyphenyl)(methyl)(phenyl)-λ⁵-phosphanone', '(R)-(2-甲氧基苯基)(甲基)(苯基)-λ⁵-磷烷酮'], ['[Br-].c1ccc(cc1)[P+](c1ccccc1)(c1ccccc1)c1ccccc1', 'tetraphenylphosphanium bromide', '溴化四苯基磷正离子'],
  ['Nc1ccc(cc1)P(=O)(O)O', '(4-aminophenyl)phosphonic acid', '(4-氨基苯基)膦酸'], ['OC(=O)CCP(=O)(O)O', '3-phosphonopropanoic acid', '3-膦酸基丙酸'], ['CCO[PH](=O)OCC', 'diethyl phosphonate', '膦酸二乙酯'],
  ['CCOP(=O)(Cc1ccc(cc1)[N+](=O)[O-])OCC', 'diethyl [(4-nitrophenyl)methyl]phosphonate', '[(4-硝基苯基)甲基]膦酸二乙酯'], ['CCOC(=O)CP(=O)(OCC)OCC', 'ethyl (diethoxyphosphoryl)acetate', '(二乙氧基膦酰基)乙酸乙酯'],
  ['COC(=O)CP(=O)(OCC(F)(F)F)OCC(F)(F)F', 'methyl [bis(2,2,2-trifluoroethoxy)phosphoryl]acetate', '[二(2,2,2-三氟乙氧基)膦酰基]乙酸甲酯'], ['O[PH](=O)c1ccccc1', 'phenylphosphinic acid', '苯基次膦酸'],
  ['CC(CC(C)(C)C)CP(=O)(O)CC(C)CC(C)(C)C', 'bis(2,4,4-trimethylpentyl)phosphinic acid', '二(2,4,4-三甲基戊基)次膦酸'], ['COP(c1ccccc1)c1ccccc1', 'methyl diphenylphosphinite', '二苯基次亚膦酸甲酯'],
  ['CCOP(OCC)c1ccccc1', 'diethyl phenylphosphonite', '苯基亚膦酸二乙酯'], ['OP(c1ccccc1)c1ccccc1', 'diphenylphosphinous acid', '二苯基次亚膦酸'], ['CCCCC(CC)COP(=O)(Oc1ccccc1)Oc1ccccc1', '2-ethylhexyl diphenyl phosphate', '磷酸(2-乙基己基)二苯基酯'],
  ['ClCCOP(=O)(OCCCl)OCCCl', 'tris(2-chloroethyl) phosphate', '磷酸三(2-氯乙基)酯'], ['CCOP(=O)(OCC)Oc1ccc(cc1)[N+](=O)[O-]', 'diethyl 4-nitrophenyl phosphate', '磷酸二乙基(4-硝基苯基)酯'],
  ['Cc1ncc(COP(=O)(O)O)c(C=O)c1O', '(4-formyl-5-hydroxy-6-methylpyridin-3-yl)methyl dihydrogen phosphate', '磷酸二氢[(4-甲酰基-5-羟基-6-甲基吡啶-3-基)甲基]酯'], ['CCO[P@](C)(=O)c1ccccc1', 'ethyl (S)-[methyl(phenyl)phosphinate]', '(S)-甲基(苯基)次膦酸乙酯'],
  ['CN(C)c1ccc(cc1)B(O)O', '[4-(dimethylamino)phenyl]boronic acid', '[4-(二甲氨基)苯基]硼酸'], ['OC(=O)c1cccc(c1)B(O)O', '3-boronobenzoic acid', '3-硼酸基苯甲酸'], ['CCCCB(O)O', 'butylboronic acid', '丁基硼酸'],
  ['CCOB(OCC)c1ccccc1', 'diethyl phenylboronate', '苯基硼酸二乙酯'], ['CCCCOB(OCCCC)OCCCC', 'tributyl borate', '硼酸三丁酯'], ['CCB(CC)CC', 'triethylborane', '三乙基硼烷'], ['OB(c1ccccc1)c1ccccc1', 'diphenylborinic acid', '二苯基次硼酸'],
  ['O=[N+]([O-])n1cccn1','1-nitro-1H-pyrazole','1-硝基-1H-吡唑'],
  ['NCCOB(c1ccccc1)c1ccccc1', '2-aminoethyl diphenylborinate', '二苯基次硼酸(2-氨基乙基)酯'], ['[Na+].c1ccc(cc1)[B-](c1ccccc1)(c1ccccc1)c1ccccc1', 'sodium tetraphenylboranuide', '四苯基硼酸钠'],
  ['COc1ccc(cc1)B1OC(C)(C)C(C)(C)O1', '2-(4-methoxyphenyl)-4,4,5,5-tetramethyl-1,3,2-dioxaborolane', '2-(4-甲氧基苯基)-4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷'],
  ['CC1(C)OB(OC1(C)C)c1ccc(N)cc1', '4-(4,4,5,5-tetramethyl-1,3,2-dioxaborolan-2-yl)aniline', '4-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊-2-基)苯胺'], ['c1ccc(cc1)B1C2CCCC1CCC2', '9-phenyl-9-borabicyclo[3.3.1]nonane', '9-苯基-9-硼杂二环[3.3.1]壬烷'],
  ['CB1NB(C)NB(C)N1', '2,4,6-trimethyl-1,3,5,2,4,6-triazatriborinane', '2,4,6-三甲基-1,3,5,2,4,6-三氮三硼杂环己烷'], ['CC1(C)COB(OC1)B1OCC(C)(C)CO1', '5,5,5′,5′-tetramethyl-2,2′-bi(1,3,2-dioxaborinane)', '5,5,5′,5′-四甲基-2,2′-联(1,3,2-二氧硼杂环己烷)'],
  ['C1CP2CCC1CC2', '1-phosphabicyclo[2.2.2]octane', '1-磷杂二环[2.2.2]辛烷'], ['ClP1OCCO1', '2-chloro-1,3,2-dioxaphospholane', '2-氯-1,3,2-二氧磷杂环戊烷'], ['C[Si]1(C)CCCC1', '1,1-dimethylsilolane', '1,1-二甲基硅杂环戊烷'], ['C1=CC=C(C=C1)[15N+](=O)[O-]', '(¹⁵N)nitrobenzene', '(¹⁵N)硝基苯'], ['C[15NH2]', 'methan(¹⁵N)amine', '甲(¹⁵N)胺'],
];
for (const [smi, en, zh] of NAMES_V6) NAMES.push([smi, en, zh]);
const NAMES_V4 = [
  // CHEM-24-01: carbocyclic monocycles with a triple bond, named again as up to 1.0.23
  ['C1CCCC#CCC1', 'cyclooctyne', '环辛炔'], ['C1CCCC#CCCC1', 'cyclononyne', '环壬炔'], ['C1CCCC#CCCCC1', 'cyclodecyne', '环癸炔'],
  ['OC1CCCC#CCC1', 'cyclooct-4-yn-1-ol', '环辛-4-炔-1-醇'], ['C1=CC=CCC1', 'cyclohexa-1,3-diene', '环己-1,3-二烯'], ['O=C1CCCCC#CCC1', 'cyclonon-4-yn-1-one', '环壬-4-炔-1-酮'],
  // fused parents ranked by P-44.2.2.2.3 / P-25.8.1 (FUSED_RANK): quinoline > isoquinoline, anthracene > phenanthrene
  ['c1ccc2ncccc2c1-c1ccc2cnccc2c1', '5-(isoquinolin-6-yl)quinoline', '5-(异喹啉-6-基)喹啉'],
  ['c1ccc2c(c1)ccc1cc(ccc12)-c1ccc2cc3ccccc3cc2c1', '2-(phenanthren-2-yl)anthracene', '2-(菲-2-基)蒽'],
  ['CCS', 'ethanethiol', '乙硫醇'], ['CSC', '(methylsulfanyl)methane', '(甲硫基)甲烷'], ['CS(C)=O', '(methanesulfinyl)methane', '(甲基亚磺酰基)甲烷'],
  ['CSc1ccccc1', '(methylsulfanyl)benzene', '(甲硫基)苯'], ['CS(=O)(=O)c1ccccc1', '(methanesulfonyl)benzene', '(甲基磺酰基)苯'],
  ['NS(=O)(=O)c1ccc(C)cc1', '4-methylbenzene-1-sulfonamide', '4-甲基苯-1-磺酰胺'], ['CS(=O)(=O)Cl', 'methanesulfonyl chloride', '甲磺酰氯'],
  ['C1CCNCCC1', 'azepane', '氮杂环庚烷'], ['C1COCCO1', '1,4-dioxane', '1,4-二氧杂环己烷'], ['C1CNCN1', 'imidazolidine', '咪唑烷'],
  ['C1CCOC1', 'oxolane', '氧杂环戊烷'], ['CN1CCN(C)CC1', '1,4-dimethylpiperazine', '1,4-二甲基哌嗪'], ['O=C1OCCN1', '1,3-oxazolidin-2-one', '1,3-噁唑烷-2-酮'],
  ['C1=COC=CC1', '4H-pyran', '4H-吡喃'], ['C1=CNCC1', '2,3-dihydro-1H-pyrrole', '2,3-二氢-1H-吡咯'], ['C1=CCNCC1', '1,2,3,6-tetrahydropyridine', '1,2,3,6-四氢吡啶'],
  ['O=c1cccc[nH]1', 'pyridin-2(1H)-one', '吡啶-2(1H)-酮'], ['O=c1cccco1', '2H-pyran-2-one', '2H-吡喃-2-酮'],
  ['CC(=O)N1CCCCC1', '1-(piperidin-1-yl)ethan-1-one', '1-(哌啶-1-基)乙-1-酮'], ['O=C1CCCCN1', 'piperidin-2-one', '哌啶-2-酮'],
  ['O=C1CCCO1', 'oxolan-2-one', '氧杂环戊-2-酮'], ['O=C1CCCS1', 'thiolan-2-one', '硫杂环戊-2-酮'],
  ['Cc1nnnn1C', '1,5-dimethyl-1H-tetrazole', '1,5-二甲基-1H-四唑'], ['Nc1nc(N)nc(N)n1', '1,3,5-triazine-2,4,6-triamine', '1,3,5-三嗪-2,4,6-三胺'],
  ['Clc1nc(Cl)nc(Cl)n1', 'trichloro-1,3,5-triazine', '三氯-1,3,5-三嗪'], ['Cc1nnc(C)nn1', '3,6-dimethyl-1,2,4,5-tetrazine', '3,6-二甲基-1,2,4,5-四嗪'],
  ['c1ccc(cc1)-c1ccccn1', '2-phenylpyridine', '2-苯基吡啶'], ['c1ccc(cc1)c1ccccc1', '1,1′-biphenyl', '1,1′-联苯'],
  ['OC(=O)c1ccc(cc1)-c1ccccc1', '[1,1′-biphenyl]-4-carboxylic acid', '[1,1′-联苯]-4-甲酸'], ['c1ccc(nc1)-c1ccccn1', '2,2′-bipyridine', '2,2′-联吡啶'],
  ['Cc1ccc(cc1)-c1ccc(C)cc1', '4,4′-dimethyl-1,1′-biphenyl', '4,4′-二甲基-1,1′-联苯'], ['Oc1ccc(cc1)-c1ccccc1', '[1,1′-biphenyl]-4-ol', '[1,1′-联苯]-4-酚'],
  ['c1ccc2[nH]ccc2c1', '1H-indole', '1H-吲哚'], ['Cn1ccc2ccccc21', '1-methyl-1H-indole', '1-甲基-1H-吲哚'], ['Cc1c[nH]c2ccccc12', '3-methyl-1H-indole', '3-甲基-1H-吲哚'],
  ['Oc1ccc2[nH]ccc2c1', '1H-indol-5-ol', '1H-吲哚-5-酚'], ['N#Cc1ccc2[nH]ccc2c1', '1H-indole-5-carbonitrile', '1H-吲哚-5-甲腈'],
  ['COc1ccc2[nH]cc(CCN)c2c1', '2-(5-methoxy-1H-indol-3-yl)ethan-1-amine', '2-(5-甲氧基-1H-吲哚-3-基)乙-1-胺'],
  ['O=C1Nc2ccccc2C1', '1,3-dihydro-2H-indol-2-one', '1,3-二氢-2H-吲哚-2-酮'],
  ['Cc1ccc2ccccc2c1', '2-methylnaphthalene', '2-甲基萘'], ['OC(=O)c1ccc2ccccc2c1', 'naphthalene-2-carboxylic acid', '萘-2-甲酸'],
  ['Oc1cccc2ccccc12', 'naphthalen-1-ol', '萘-1-酚'], ['C1CCC2CCCCC2C1', 'decahydronaphthalene', '十氢萘'], ['C1CCc2ccccc2C1', '1,2,3,4-tetrahydronaphthalene', '1,2,3,4-四氢萘'],
  ['C1=Cc2ccccc2CC1', '1,2-dihydronaphthalene', '1,2-二氢萘'], ['Oc1ccc2CCCCc2c1', '5,6,7,8-tetrahydronaphthalen-2-ol', '5,6,7,8-四氢萘-2-酚'],
  ['O=C1C=Cc2ccccc2C1', 'naphthalen-2(1H)-one', '萘-2(1H)-酮'], ['O=C1CCCc2ccccc12', '3,4-dihydronaphthalen-1(2H)-one', '3,4-二氢萘-1(2H)-酮'],
  ['c1ccc2cc3ccccc3cc2c1', 'anthracene', '蒽'], ['c1ccc2c(c1)ccc1ccccc12', 'phenanthrene', '菲'], ['O=C1c2ccccc2C(=O)c2ccccc12', 'anthracene-9,10-dione', '蒽-9,10-二酮'],
  ['c1ccc2c(c1)Cc1ccccc1-2', '9H-fluorene', '9H-芴'], ['c1ccc2c(c1)[nH]c1ccccc12', '9H-carbazole', '9H-咔唑'],
  ['c1ccc2c(c1)oc1ccccc12', 'dibenzo[b,d]furan', '二苯并[b,d]呋喃'], ['c1ccc2c(c1)sc1ccccc12', 'dibenzo[b,d]thiophene', '二苯并[b,d]噻吩'],
  ['Clc1ccc2ncccc2c1', '6-chloroquinoline', '6-氯喹啉'], ['Nc1ccnc2ccccc12', 'quinolin-4-amine', '喹啉-4-胺'], ['O=c1ccc2ccccc2[nH]1', 'quinolin-2(1H)-one', '喹啉-2(1H)-酮'],
  ['CCOC(=O)c1ccc2ccccc2n1', 'ethyl quinoline-2-carboxylate', '喹啉-2-甲酸乙酯'], ['O=c1cccc2ccccn12', '4H-quinolizin-4-one', '4H-喹嗪-4-酮'],
  ['O=c1ccc2ccccc2o1', '2H-1-benzopyran-2-one', '2H-1-苯并吡喃-2-酮'], ['O=Cc1ccc2OCOc2c1', '2H-1,3-benzodioxole-5-carbaldehyde', '2H-1,3-苯并二氧杂环戊烯-5-甲醛'],
  ['c1cnc2ncncc2c1', 'pyrido[2,3-d]pyrimidine', '吡啶并[2,3-d]嘧啶'],
  ['Cn1cnc2c1c(=O)n(C)c(=O)n2C', '1,3,7-trimethyl-3,7-dihydro-1H-purine-2,6-dione', '1,3,7-三甲基-3,7-二氢-1H-嘌呤-2,6-二酮'],
  ['C1CCC2(CC1)CCCC2', 'spiro[4.5]decane', '螺[4.5]癸烷'], ['O=C1CCCC12CCCCC2', 'spiro[4.5]decan-1-one', '螺[4.5]癸-1-酮'],
  ['C1CC2CCC1C2', 'bicyclo[2.2.1]heptane', '二环[2.2.1]庚烷'], ['C1CC2CCC1CC2', 'bicyclo[2.2.2]octane', '二环[2.2.2]辛烷'],
  ['C1CC2CCC1O2', '7-oxabicyclo[2.2.1]heptane', '7-氧杂二环[2.2.1]庚烷'],
  ['OC12CC3CC(CC(C3)C1)C2', 'adamantan-1-ol', '金刚烷-1-醇'], ['O=C1C2CC3CC(C2)CC1C3', 'adamantan-2-one', '金刚烷-2-酮'],
  ['CC(=O)OC(C)=O', 'acetic anhydride', '乙酸酐'], ['O=C(OC(=O)c1ccccc1)c1ccccc1', 'benzoic anhydride', '苯甲酸酐'],
  ['CC(=O)Cl', 'acetyl chloride', '乙酰氯'], ['O=C(Cl)c1cccnc1', 'pyridine-3-carbonyl chloride', '吡啶-3-甲酰氯'],
  ['NC(N)=O', 'urea', '脲'], ['CCOC(=O)N', 'ethyl carbamate', '氨基甲酸乙酯'], ['CN=C', 'N-methylmethanimine', 'N-甲基甲烷亚胺'],
  ['NCCN(C)C', 'N¹,N¹-dimethylethane-1,2-diamine', 'N¹,N¹-二甲基乙-1,2-二胺'],
  ['C[C@H](O)c1ccc(cc1)C(=O)O', '4-[(1S)-1-hydroxyethyl]benzoic acid', '4-[(1S)-1-羟基乙基]苯甲酸'],
  ['CN1CCC[C@H]1c1cccnc1', '3-[(2S)-1-methylpyrrolidin-2-yl]pyridine', '3-[(2S)-1-甲基吡咯烷-2-基]吡啶'],
  ['O=C(O)[C@@H]1CCCN1', '(2S)-pyrrolidine-2-carboxylic acid', '(S)-吡咯烷-2-甲酸'],
  ['OC(=O)c1ccc(cc1)C(N)=S', '4-carbamothioylbenzoic acid', '4-(氨基硫羰基)苯甲酸'], ['OC(=O)CCC(N)=S', '4-amino-4-sulfanylidenebutanoic acid', '4-氨基-4-硫亚基丁酸'],
  ['CC(=O)SCC(=O)O', '(acetylsulfanyl)acetic acid', '(乙酰硫基)乙酸'], ['CSC(=O)CCC(=O)O', '4-(methylsulfanyl)-4-oxobutanoic acid', '4-(甲硫基)-4-氧亚基丁酸'],
  ['NC(N)=N', 'guanidine', '胍'], ['CNC(N)=N', 'N-methylguanidine', 'N-甲基胍'], ['NC(N)=NC', 'N″-methylguanidine', 'N″-甲基胍'],
  ['N=C(Nc1ccccc1)Nc1ccccc1', 'N,N′-diphenylguanidine', 'N,N′-二苯基胍'], ['CN(C)C(=N)N(C)C', 'N,N,N′,N′-tetramethylguanidine', 'N,N,N′,N′-四甲基胍'],
  ['CN(C)C(=Nc1ccccc1)N(C)C', 'N,N,N′,N′-tetramethyl-N″-phenylguanidine', 'N,N,N′,N′-四甲基-N″-苯基胍'], ['NC(=N)NCCO', 'N-(2-hydroxyethyl)guanidine', 'N-(2-羟乙基)胍'],
  ['N[C@@H](CCCNC(N)=N)C(=O)O', '(2S)-2-amino-5-(carbamimidoylamino)pentanoic acid', '(S)-2-氨基-5-胍基戊酸'], ['NC(N)=NCCCC(=O)O', '4-[(diaminomethylidene)amino]butanoic acid', '4-[(二氨基甲亚基)氨基]丁酸'],
  ['O=Nc1ccccc1', 'nitrosobenzene', '亚硝基苯'], ['CN(C)N=O', 'N-methyl-N-nitrosomethanamine', 'N-甲基-N-亚硝基甲胺'], ['O=NN1CCCCC1', '1-nitrosopiperidine', '1-亚硝基哌啶'],
  ['Oc1ccc(N=O)cc1', '4-nitrosophenol', '4-亚硝基苯酚'], ['CN(N=O)C(N)=O', 'N-methyl-N-nitrosourea', 'N-甲基-N-亚硝基脲'],
  ['CC(=O)NO', 'N-hydroxyacetamide', 'N-羟基乙酰胺'], ['CC(=O)N(C)O', 'N-hydroxy-N-methylacetamide', 'N-羟基-N-甲基乙酰胺'], ['NC(=O)NO', 'hydroxyurea', '羟基脲'],
  ['CC(C)=NO', 'N-hydroxypropan-2-imine', '丙-2-酮肟'], ['CCC(=NO)CC', 'N-hydroxypentan-3-imine', '戊-3-酮肟'], ['C/C=N/O', '(E)-N-hydroxyethanimine', '(E)-乙醛肟'],
  ['ON=C1CCCCC1', 'N-hydroxycyclohexanimine', '环己酮肟'], ['O/N=C/c1ccccc1', '(1E)-N-hydroxy-1-phenylmethanimine', '(E)-苯甲醛肟'],
  ['C[C@@H](Cl)/C(C)=N/O', '(2E,3R)-3-chloro-N-hydroxybutan-2-imine', '(2E,3R)-3-氯-N-羟基丁烷-2-亚胺'],
  ['Oc1ccc2ccccc2c1-c1c(O)ccc2ccccc12', '[1,1′-binaphthalene]-2,2′-diol', '[1,1′-联萘]-2,2′-二酚'],
  // (independent review of revision 4: heteroatom locants in prefix order,
  // ene locants of replacement-named rings, added hydrogen in ascending
  // order, N¹ to the prefix cited first, fused seniority, bis before 'a'
  // prefix names, bi(cyclohexan)-, azacycloundecane, 氨基羰基氨基, dioxime)
  ['O1NCCCOC1', '1,6,2-dioxazepane', '1,6,2-二氧氮杂环庚烷'], ['C1OSOC1', '1,3,2-dioxathiolane', '1,3,2-二氧硫杂环戊烷'],
  ['C1SCON1', '1,4,2-oxathiazolidine', '1,4,2-氧硫氮杂环戊烷'], ['N1COSC1', '1,2,4-oxathiazolidine', '1,2,4-氧硫氮杂环戊烷'],
  ['O1C=CCCCCCCCCC1', '1-oxacyclododec-2-ene', '1-氧杂环十二碳-2-烯'], ['O1CC=CCCCC=CCCC1', '1-oxacyclododeca-3,8-diene', '1-氧杂环十二碳-3,8-二烯'],
  ['O=C1CC(=O)NC(=O)N1', 'pyrimidine-2,4,6(1H,3H,5H)-trione', '嘧啶-2,4,6(1H,3H,5H)-三酮'], ['O=c1[nH]c(=O)c2ccccc2[nH]1', 'quinazoline-2,4(1H,3H)-dione', '喹唑啉-2,4(1H,3H)-二酮'],
  ['CCNCCNC', 'N¹-ethyl-N²-methylethane-1,2-diamine', 'N¹-乙基-N²-甲基乙-1,2-二胺'], ['CNc1ccc(Nc2ccccc2)cc1', 'N¹-methyl-N⁴-phenylbenzene-1,4-diamine', 'N¹-甲基-N⁴-苯基苯-1,4-二胺'],
  ['c1ccc2c(c1)ccnc2-c1cnc2ccccc2c1', '3-(isoquinolin-1-yl)quinoline', '3-(异喹啉-1-基)喹啉'], ['c1ccc2cc3ccccc3c(-c3cc4ccccc4c4ccccc34)c2c1', '9-(phenanthren-9-yl)anthracene', '9-(菲-9-基)蒽'],
  ['c1oc2ccccc2c1-c1occ2ccccc12', '3-(2-benzofuran-1-yl)-1-benzofuran', '3-(2-苯并呋喃-1-基)-1-苯并呋喃'],
  ['O=C(c1ccon1)c1ccon1', 'bis(1,2-oxazol-3-yl)methanone', '二(1,2-噁唑-3-基)甲酮'], ['O=C(n1ccnc1)n1ccnc1', 'di(1H-imidazol-1-yl)methanone', '二(1H-咪唑-1-基)甲酮'],
  ['OC1CCC(CC1)C1CCCCC1', '[1,1′-bi(cyclohexan)]-4-ol', '[1,1′-联(环己烷)]-4-醇'], ['C1CCCCCNCCCC1', 'azacycloundecane', '氮杂环十一烷'],
  ['NC(=O)CCNC(N)=O', '3-(carbamoylamino)propanamide', '3-(氨基羰基氨基)丙酰胺'], ['CC(=NO)C(C)=NO', 'N²,N³-dihydroxybutane-2,3-diimine', '丁-2,3-二酮二肟'],
  ['OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O', '(2R,3R,4S,5S,6R)-6-(hydroxymethyl)oxane-2,3,4,5-tetrol', '(2R,3R,4S,5S,6R)-6-(羟甲基)氧杂环己-2,3,4,5-四醇'],
];
for (const [smi, en, zh] of NAMES_V4) NAMES.push([smi, en, zh]);
for (const [smi, en, zh] of NAMES_V5) NAMES.push([smi, en, zh]);
// English names with the Chinese refused (the Chinese form is not settled):
// thioamides and S-esters
const EN_ONLY = [
  ['CC(N)=S', 'ethanethioamide', /硫代酰胺/], ['NC(=S)c1ccccc1', 'benzenecarbothioamide', /硫代酰胺/], ['CNC(=S)C', 'N-methylethanethioamide', /硫代酰胺/],
  ['NC(=S)CCC(N)=S', 'butanedithioamide', /硫代酰胺/], ['NC(=S)c1ccncc1', 'pyridine-4-carbothioamide', /硫代酰胺/],
  ['CSC(C)=O', 'S-methyl ethanethioate', /硫代酸酯/], ['CSC(=O)c1ccccc1', 'S-methyl benzenecarbothioate', /硫代酸酯/],
  ['CC(=O)Sc1ccc(Cl)cc1', 'S-(4-chlorophenyl) ethanethioate', /硫代酸酯/], ['CC(=O)NC(N)=N', 'N-carbamimidoylacetamide', /胍/],
];
for (const [smi, en, re] of EN_ONLY) {
  const d = docOf(smi);
  const e = name1(d, 'en'), z = name1(d, 'zh');
  const upgrade=legacyUpgrades.get(smi);
  if(upgrade)check(expectedUpgrade(upgrade,'en',e)&&expectedUpgrade(upgrade,'zh',z),`规范范围升级 ${upgrade.id} ${smi}`,`${show(e)} | ${show(z)}`);
  else check(e.ok && e.name === en && !z.ok && z.zhOnly && re.test(z.reason), `${smi} → ${en}（中文拒绝）`, `${show(e)} | ${show(z)}`);
}


for (const [smi, en, zh] of NAMES) {
  const d = docOf(smi);
  const e = name1(d, 'en'), z = name1(d, 'zh');
  check(e.ok && e.name === en, `${smi} → ${en}`, show(e));
  const upgrade=legacyUpgrades.get(smi);
  if(upgrade)check(expectedUpgrade(upgrade,'zh',z),`规范范围升级 ${upgrade.id} ${smi} 中文`,show(z));
  else if (zh == null) check(!z.ok && z.zhOnly, `${smi} → 中文名拒绝（只拒绝中文）`, show(z));
  else check(z.ok && z.name === zh, `${smi} → ${zh}`, show(z));
}

// refused: [SMILES or molfile, reason pattern]
const REFUSED = [
  ['OC(=O)C1(CCCCC1)[13C](=O)O', /同位素/], ['OP(=O)(O)CP(=O)(O)O', /多个同类/], ['CCOP(=S)(OCC)Oc1ccccc1', /硫代/], ['CCOP(=O)(Cl)OCC', /酰卤/], ['C=P(c1ccccc1)(c1ccccc1)c1ccccc1', /磷/], ['CC(=[18O])O', /同位素/], ['CC[18O]C(C)=O', /同位素/], ['C[N+](C)(C)[18O-]', /同位素/], ['CC(=O)[O-].[2H][N+]([2H])([2H])[2H]', /同位素/], ['C[C+](C)C', /带电原子/], ['C[N-]C', /负离子|带电/],
  ['c1ccc2cccc[n+]2c1', /带电原子|正离子/], ['CC(=O)[O-].CC(=O)[O-].[Fe+2]', /无机组分/], ['CC(=O)[O-].[Na+].[Na+]', /电荷之和/], ['CC(=O)ONNC(C)=O', /O-酰基肼|杂原子/],
  ['NN', /不含碳/], ['ClN1CCCCC1', /连在氮、氧等原子上的卤素/],
  ['ONNC', /肼、偶氮/], ['OO', /不含碳|杂原子之间/], ['C=C=O', /烯酮/], ['CC(=O)OC(=O)OC(C)=O', /酸酐|碳酸/], ['C/C=C/C=C=C=C/C', /累积双键/], ['CC=C=C=CC', /累积双键/],
  ['N', /不含碳/], ['CC(=O)S', /硫代酸/], ['CC(=O)OOC(=O)OC', /碳酸衍生物的过氧酸酐/], ['CS(=O)SC', /硫/], ['CS(=O)(=O)OO', /杂原子上的过氧基/], ['CC(N)=N', /脒/], ['O=NC(C)=O', /亚硝基/],
  // a C≡N or C=O carbon with one more heteroatom (the heteroatom must not
  // silently drop out of the name: methyl cyanate is not methanenitrile)
  ['COC#N', /氰酸酯|氰胺/], ['NC#N', /氰酸酯|氰胺/], ['CN(C)C#N', /氰酸酯|氰胺/], ['ClC#N', /卤化氰/], ['N#C[N+](=O)[O-]', /硝基/],
  ['CC(=O)[N+](=O)[O-]', /硝基/], ['OC(=O)C#N', /氰基甲酸/], ['NC(=O)C#N', /氰基甲酸/], ['CCOC(=O)C#N', /氰基甲酸/],
  // two different fused parents not ranked by the implemented criteria
  // (P-44.2.2.2.3 (c)–(e) undecided for these retained names), whatever the atom order
];
// R02/R05 refusal-to-name upgrades have independent preimplementation
// oracles in naming-major-acceptance/oracles-R01-R05.json; the engine's
// output is never used as the expected answer here.
for(const [smi,en,zh] of [
 ['O=P1(OCCO1)c1ccccc1','2-phenyl-1,3,2-dioxaphospholane 2-oxide','2-苯基-1,3,2-二氧磷杂环戊烷 2-氧化物'],
 ['O=S1(=O)CCCC1','thiolane 1,1-dioxide','硫杂环戊烷 1,1-二氧化物'],
 ['c1ccc2nc(ncc2c1)-c1cnc2ccccc2n1','2-(quinazolin-2-yl)quinoxaline','2-(喹唑啉-2-基)喹喔啉'],
 ['n1c(-c2nc3ccccc3cn2)cnc2ccccc12','2-(quinazolin-2-yl)quinoxaline','2-(喹唑啉-2-基)喹喔啉'],
 ['c1ccc2oc(nc2c1)-c1noc2ccccc12','3-(1,3-benzoxazol-2-yl)-1,2-benzoxazole','3-(1,3-苯并噁唑-2-基)-1,2-苯并噁唑'],
])for(const [lang,want]of [['en',en],['zh',zh]]){const r=name1(docOf(smi),lang);check(r.ok&&r.name===want,'R upgrade '+smi+' '+lang,show(r));}
for (const [smi, re] of REFUSED) {
  const d = docOf(smi);
  const e = name1(d, 'en'), z = name1(d, 'zh');
  const upgrade=legacyUpgrades.get(smi);
  if(upgrade)check(expectedUpgrade(upgrade,'en',e)&&expectedUpgrade(upgrade,'zh',z),`规范范围升级 ${upgrade.id} ${smi}`,`${show(e)} | ${show(z)}`);
  else check(!e.ok && re.test(e.reason) && !z.ok && re.test(z.reason), `拒绝 ${smi}`, `${show(e)} | ${show(z)}`);
}
// the Chinese note names exactly the forms not confirmed in CCS 2017 (none
// for CCS-labelled forms: 萘, 3-甲基-1H-吲哚, 1,4-二氢萘 / 1,2,3,4-四氢萘)
for (const [smi, want] of [
  ['Cc1ccc2ccccc2c1', null], ['Cc1c[nH]c2ccccc12', null], ['C1CCc2ccccc2C1', null], ['Oc1ccccc1', null], ['CCO', null],
  ['Clc1ccc2ncccc2c1', /稠环母体名/], ['Cc1ccc2NCCc2c1', /氢化前缀/], ['O=c1ccc2ccccc2[nH]1', /加成氢|氢化前缀/], ['Oc1cccc2ccccc12', /“酚”写法/],
  ['c1ccc(cc1)c1ccccc1', /环集合/], ['C1CCC2(CC1)CCCC2', /螺环/], ['C1CC2CCC1C2', /二环/], ['C1CC2CCC1O2', /置换/], ['O=C1OCCN1', /杂环母体名/],
  ['CSc1ccccc1', /含硫基团/], ['CC(=O)Cl', null], ['O=C(Cl)c1cccnc1', null], ['NC(N)=O', /碳酸衍生物/], ['CN=C', /亚胺/], ['NCCN(C)C', /N 位次的上标/], ['CN1CCC[C@H]1c1cccnc1', /取代基内立体/],
]) {
  const z = name1(docOf(smi), 'zh');
  // (1.0.25: not shown in daily use – kept in meta for the acceptance material)
  const note = (z.meta?.zhUnverified || []).join('、');
  check(z.ok && !(z.notes || []).length && (want ? want.test(note) : note === ''), `中文未核定项（只记在 meta）${smi}：${want ? want.source : '无'}`, `${show(z)} ${JSON.stringify(z.meta)}`);
}
// ring systems: the same name whatever the atom order of the drawing
for (const [a, b] of [['Cc1ccc2ccccc2c1', 'c1ccc2cc(C)ccc2c1'], ['Clc1ccc2ncccc2c1', 'n1cccc2cc(Cl)ccc12'], ['O=C1CCCC12CCCCC2', 'C1CCC2(CC1)CCCC2=O'],
  ['O=C1CC2CCC1C2', 'C1C2CCC1C(=O)C2'], ['O=C1C2CC3CC(C2)CC1C3', 'C1C2CC3CC1CC(C2)C3=O'], ['OC(=O)c1ccc(cc1)-c1ccccc1', 'c1ccccc1-c1ccc(C(O)=O)cc1'],
  ['Cn1cnc2c1c(=O)n(C)c(=O)n2C', 'Cn1c(=O)c2c(ncn2C)n(C)c1=O'], ['O=C1CCCc2ccccc12', 'c1cccc2C(=O)CCCc12'],
  ['O=C1CC(=O)NC(=O)N1', 'N1C(=O)NC(=O)CC1=O'], ['CCNCCNC', 'CNCCNCC'], ['CNc1cccc(NCC)c1', 'CCNc1cccc(NC)c1'], ['O=C1Cc2ccccc2C(=O)N1', 'N1C(=O)c2ccccc2CC1=O']]) {
  const x = name1(docOf(a), 'en'), y = name1(docOf(b), 'en'), xz = name1(docOf(a), 'zh'), yz = name1(docOf(b), 'zh');
  check(x.ok && y.ok && x.name === y.name && xz.ok && yz.ok && xz.name === yz.name, `环系：与原子顺序无关 ${a} / ${b}`, `${show(x)} | ${show(y)} | ${show(xz)} | ${show(yz)}`);
}
// a salt (one record, two structures): named as one compound; the same two
// structures drawn as separate molecules (no record): each named alone, never
// put together by where they are
{
  const d = docOf('CC(=O)[O-].[Na+] sodium acetate');
  const recs = new Set([...d.atoms.values()].map((a) => a.rec));
  const r = nameDoc(d, 'en'), rz = nameDoc(d, 'zh');
  check(recs.size === 1 && r.length === 1 && r[0].ok && r[0].name === 'sodium acetate' && rz[0].ok && rz[0].name === '乙酸钠', '同一条记录里的盐：作为一个化合物命名', r.map(show).join(' | '));
  const d2 = new Doc();
  io.addMolToDoc(d2, io.smilesToMol('CC(=O)[O-]'), { record: false });
  io.addMolToDoc(d2, io.smilesToMol('[Na+]'), { record: false, center: { x: 1, y: 0 } });
  const r2 = nameDoc(d2, 'en');
  check(r2.length === 2 && r2.some((x) => x.ok && x.name === 'acetate') && r2.some((x) => x.ok && x.name === 'sodium ion'), '不在同一条记录的离子：分别命名，不按位置合并', r2.map(show).join(' | '));
  // the components of a record are named as one also when only one of them is selected
  const one = [...d.atoms.values()].find((a) => a.el === 'Na').id;
  const g = namingGroups(d, [one]);
  check(g.length === 1 && g[0].frags.length === 2, '只选中盐的一个组分：整条记录一起命名', String(g.map((x) => x.frags.length)));
}
// enhanced stereo (AND / OR) read from a file: refused, also once marked checked
{
  const d = docOf(fs.readFileSync(path.join(root, 'tools/office-check/样本/增强立体-AND.mol'), 'utf8'));
  // (the import keeps its checks, as an import into the app does)
  const ck = d.addCheck('test', [{ kind: 'stereo-groups', text: 'AND' }], [...d.atoms.keys()]);
  for (const a of d.atoms.values()) a.chk = ck.id;
  const r1 = name1(d, 'en');
  ck.done = true;
  const r2 = name1(d, 'en');
  check(!r1.ok && /AND \/ OR/.test(r1.reason) && !r2.ok && /AND \/ OR/.test(r2.reason), 'AND / OR 立体分组：待核对和已核对都拒绝', `${show(r1)} | ${show(r2)}`);
  const d2 = docOf('Cc1ccccc1');
  const c2 = d2.addCheck('test', [{ kind: 'nh-guess', text: 'N–H' }], [...d2.atoms.keys()]);
  for (const a of d2.atoms.values()) a.chk = c2.id;
  const q1 = name1(d2, 'en');
  c2.done = true;
  const q2 = name1(d2, 'en');
  check(!q1.ok && /尚未核对/.test(q1.reason) && q2.ok && q2.name === 'methylbenzene', '其他导入检查：核对前拒绝，核对后命名', `${show(q1)} | ${show(q2)}`);
}
// unknown stereo: no descriptor (a valid general name), a note
{
  const d = docOf(fs.readFileSync(path.join(root, 'tools/office-check/样本/顺反未定-2-丁烯.mol'), 'utf8'));
  const r = name1(d, 'en'), z = name1(d, 'zh');
  check(r.ok && r.name === 'but-2-ene' && z.ok && z.name === '丁-2-烯' && !r.notes.length && !('unspecifiedStereo' in r.meta), '交叉双键（顺反未定）：不补造 E/Z，不加提示（无未指定构型统计）', `${show(r)} ${JSON.stringify(r.notes)}`);
  const w = docOf('CC(O)CC');
  for (const b of w.bonds.values()) { const A = w.atoms.get(b.a), B = w.atoms.get(b.b); if ((A.el === 'O' || B.el === 'O')) continue; }
  const cen = [...w.atoms.values()].find((a) => w.neighbors(a.id).some((n) => n.atom.el === 'O'));
  const me = w.neighbors(cen.id).find((n) => n.atom.el === 'C' && w.degree(n.atom.id) === 1);
  me.bond.stereo = 'wavy'; if (me.bond.a !== cen.id) { const t = me.bond.a; me.bond.a = me.bond.b; me.bond.b = t; }
  w.touch();
  const rw = name1(w, 'en');
  check(rw.ok && rw.name === 'butan-2-ol' && !rw.notes.length && !('unspecifiedStereo' in rw.meta), '波浪键（构型未定）：不给 R/S，不加提示（无未指定构型统计）', `${show(rw)} ${JSON.stringify(rw.notes)}`);
}
// a stereogenic unit drawn plainly (no configuration) gets the same note as
// a wavy bond on it; a wavy bond where nothing is stereogenic, none
{
  const r = name1(docOf('CC(O)C(=O)O'), 'en');
  check(r.ok && r.name === '2-hydroxypropanoic acid' && !r.notes.length && !('unspecifiedStereo' in r.meta), '未指定的手性中心（普通单键画出）：不补描述符、不加提示', `${show(r)} ${JSON.stringify(r.notes)}`);
  const r2 = name1(docOf('C[C@H](O)C[C@@H](C)O'), 'en');
  check(r2.ok && r2.notes.length === 0, '全部指定：没有提示', `${show(r2)} ${JSON.stringify(r2.notes)}`);
  const w = docOf('C[C@@H](O)CC');
  const ch2 = [...w.atoms.values()].find((a) => a.el === 'C' && w.degree(a.id) === 2);
  const me = w.neighbors(ch2.id).find((n) => w.degree(n.atom.id) === 1);
  me.bond.stereo = 'wavy'; if (me.bond.a !== ch2.id) { const t = me.bond.a; me.bond.a = me.bond.b; me.bond.b = t; }
  w.touch();
  const rw = name1(w, 'en');
  check(rw.ok && rw.name === '(2R)-butan-2-ol' && rw.notes.length === 0, '不是立体中心处的波浪键：不误报构型未定', `${show(rw)} ${JSON.stringify(rw.notes)}`);
  const u = name1(docOf('C[C@@H]1CCCC(C)N1'), 'en');
  check(u.ok && !u.notes.length && !('unspecifiedStereo' in u.meta), '部分指定（一个中心未指定）：只写已指定的', `${show(u)} ${JSON.stringify(u.notes)}`);
}
// the same name whatever the atom order, position, turning; mirrored with
// the wedges swapped (as 左右翻转 does) stays the same molecule
// (1.0.23 review: two equal chains with the principal group, one on a ring
// N and one on a C – the parent chain no longer follows the atom order)
for (const [a, b] of [['OCCn1cccc1CCO', 'OCCc1cccn1CCO'], ['OCCN1CCC(CCO)CC1', 'OCCC1CCN(CCO)CC1'], ['OCCc1cccnc1CCO', 'OCCc1ncccc1CCO'],
  ['OCCc1ccc(Cl)cc1CCO', 'OCCc1cc(Cl)ccc1CCO'], ['c1c(CCO)n(CCO)nn1', 'OCCn1nncc1CCO'], ['c1c(CCO)c(CCO)c(CC)o1', 'OCCc1coc(CC)c1CCO']]) {
  const x = name1(docOf(a), 'en'), y = name1(docOf(b), 'en'), xz = name1(docOf(a), 'zh'), yz = name1(docOf(b), 'zh');
  check(x.ok && y.ok && x.name === y.name && xz.ok && yz.ok && xz.name === yz.name, `两条相同的链：与原子顺序无关 ${a} / ${b}`, `${show(x)} | ${show(y)} | ${show(xz)} | ${show(yz)}`);
}
for (const [a, b] of [['Cc1cnc[nH]1', '[nH]1cncc1C'], ['OC(=O)c1cccnc1', 'n1cccc(C(=O)O)c1'], ['CN1CCOCC1', 'O1CCN(C)CC1'], ['OCCn1nccn1', 'n1ccnn1CCO'], ['C[C@@H]1CCCCN1', 'N1CCCC[C@H]1C'],
  ['CCO', 'OCC'], ['CC(=O)Oc1ccccc1C(=O)O', 'OC(=O)c1ccccc1OC(C)=O'], ['C[C@@H](O)CC', 'CC[C@@H](C)O'], ['CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O', 'O[C@@H]1C[C@H](C)CC[C@H]1C(C)C']]) {
  const x = name1(docOf(a), 'en'), y = name1(docOf(b), 'en');
  check(x.ok && y.ok && x.name === y.name, `原子顺序无关：${a} / ${b}`, `${show(x)} | ${show(y)}`);
}
{
  const d = docOf('C[C@@H](O)CC');
  const n0 = name1(d, 'en').name;
  for (const at of d.atoms.values()) { const x = at.x, y = at.y; at.x = -y + 40; at.y = x - 7; }
  d.touch();
  const n1 = name1(d, 'en').name;
  for (const at of d.atoms.values()) at.x = -at.x;
  for (const bd of d.bonds.values()) if (bd.stereo === 'wedge') bd.stereo = 'hashw'; else if (bd.stereo === 'hashw') bd.stereo = 'wedge';
  d.touch();
  const n2 = name1(d, 'en').name;
  for (const bd of d.bonds.values()) if (bd.stereo === 'wedge') bd.stereo = 'hashw'; else if (bd.stereo === 'hashw') bd.stereo = 'wedge';
  d.touch();
  const n3 = name1(d, 'en').name;
  check(n0 === '(2R)-butan-2-ol' && n1 === n0 && n2 === n0 && n3 === '(2S)-butan-2-ol', '旋转、平移不变；镜像并交换楔键不变；只镜像得对映体', [n0, n1, n2, n3].join(' / '));
}
// axial chirality (1.0.24): an allene with two different groups at each end
// gets the note for an open configuration; a wedge drawn on a double-bond or
// aromatic atom (a biaryl axis) is refused – RDKit keeps no such configuration
{
  const a1 = name1(docOf('CC=C=CC'), 'en'), a2 = name1(docOf('CC(C)=C=CC'), 'en');
  check(a1.ok && a1.name === 'penta-2,3-diene' && !a1.notes.length && !('unspecifiedStereo' in a1.meta) && a2.ok && !('unspecifiedStereo' in a2.meta), '累积二烯：保留无描述符名称，不生成未指定构型统计或提示', `${show(a1)} ${JSON.stringify(a1.meta)} | ${show(a2)} ${JSON.stringify(a2.meta)}`);
  const d = docOf('Cc1cccc(C(=O)O)c1-c1c(C)cccc1C(=O)O');
  const w = [...d.bonds.values()].find((b) => b.order === 1 && d.atoms.get(b.a).el === 'C' && d.neighbors(b.a).length === 3 && d.neighbors(b.a).some((n) => n.bond.order === 2));
  w.stereo = 'wedge'; d.touch();
  const r = name1(d, 'en');
  check(!r.ok && /楔形键/.test(r.reason), '芳环原子上的楔形键（联芳基轴手性）：拒绝', show(r));
}
// E / Z from the drawing: a methyl dragged across the double bond
{
  const d = docOf('C/C=C/C');
  const e1 = name1(d, 'en').name;
  const dbl = [...d.bonds.values()].find((b) => b.order === 2);
  const A = d.atoms.get(dbl.a), B = d.atoms.get(dbl.b);
  const me = d.neighbors(dbl.b).find((n) => n.atom.id !== dbl.a).atom;
  // reflect that methyl across the line of the double bond
  const dx = B.x - A.x, dy = B.y - A.y, L = dx * dx + dy * dy;
  const t = ((me.x - A.x) * dx + (me.y - A.y) * dy) / L;
  const px = A.x + t * dx, py = A.y + t * dy;
  me.x = 2 * px - me.x; me.y = 2 * py - me.y;
  d.touch();
  const e2 = name1(d, 'en').name;
  check(e1 === '(2E)-but-2-ene' && e2 === '(2Z)-but-2-ene', '把甲基拖到双键另一侧：E 变 Z', `${e1} → ${e2}`);
}
// several structures in one selection: each named
{
  const d = new Doc();
  for (const s of ['CCO', 'CC(C)=O']) io.addMolToDoc(d, io.smilesToMol(s), {});
  const r = nameDoc(d, 'zh').map(show);
  check(r.join(' | ') === '乙醇 | 丙-2-酮', '一次选中两个结构：分别命名', r.join(' | '));
}
// a big structure stays within the work budget
{
  let s = 'C';
  for (let k = 0; k < 4; k++) s = s.replace(/C(?![(\d])/g, 'C(C)C');
  const t0 = Date.now();
  const r = name1(docOf(s), 'en');
  check(r.ok && Date.now() - t0 < 5000, `较大的支链烷烃在时间内命名（${Date.now() - t0} ms）`, show(r));
}
console.log(`${total} 项检查：通过 ${total - bad}，失败 ${bad}`);
process.exit(bad ? 1 : 0);
