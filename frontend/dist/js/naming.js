// Structure → general systematic name, in English or Chinese.
//
// What is named: one connected organic molecule of C, H, N, O, S and the
// halogens (docs/naming-scope.md has the full scope and what is refused):
// chains; rings and ring systems of any number – carbocycles, benzene,
// heteromonocycles (retained, Hantzsch–Widman and replacement names),
// fused parents with fixed numbering (naphthalene, indole, quinoline …),
// von Baeyer bicycles, monospiro systems, adamantane and ring assemblies of
// two identical rings – in any state of hydrogenation (indicated, added
// hydrogen and hydro prefixes); characteristic groups from carboxylic and
// sulfonic acids and their esters, halides, amides and anhydrides,
// carbamates, carbonates and ureas, nitriles, aldehydes, ketones and
// pseudoketones (lactones, lactams, cyclic imides and anhydrides), thiones,
// alcohols, phenols and thiols, amines, imines and oximes, ethers,
// sulfides, sulfoxides and sulfones, halogens, nitro and isocyanato groups.
// Anything else is refused with its reason: no name is guessed, and no
// Chinese name is translated from the English one. The finite F/I/R/X
// extensions, including P/B/Si and salts, are documented with their actual
// combination limits in docs; naming a class never implies every member.
//
// English: a general systematic name by the IUPAC 2013 recommendations (Blue
// Book), written as preferred IUPAC names are where this engine implements
// the rule, without being marked as PINs. Chinese: the same analysis written
// by CCS 2017 (《有机化合物命名原则 2017》) where its rules are known; forms
// not established by the implemented Chinese rules are refused. Normative
// limits and development review states belong in the validation documents,
// not in ordinary naming-result notices.
//
// Specified stereo (R/S, E/Z, from RDKit's CIP labeller) is written for
// centres and double bonds of the parent and of substituents (inside their
// prefix); unspecified or unknown ones get no descriptor, notice or count.
// Every explicit descriptor and nuclide must be covered or naming refuses.
//
// Runs without the DOM: in a Web Worker and in Node tests.

import { chainStem, zhNum, zhStem, requiresBis } from './naming-stems.js';
import {
  RingRefusal, locStr, J, bk, heteroVec, replacementPrefix, findRingSystems,
  cmpArr, hydroState, hydroWays, ordinaryRingPB, ringOxide,
} from './naming-rings.js';
import { describeRing2 } from './naming-rings2.js';
import { parseSolvate, SOLVENTS, sameSolvateSpecies, solventMatches, MAX_SOLVATE_COMPONENTS } from './solvate.js';
import { nameRadical } from './naming-radicals.js';
import { spinCentre } from './naming-spin-r22.js';
import { benzoFusionRank } from './naming-rings-major.js';
import { ChemicalInformationError, atomInformation, foldHydrogenInformation, createAtomOwnership, elementLocant, renderLocant, numericLocantFromRingKey, locantSortKey } from './naming-contract.js';
import { namePBSIMajor } from './naming-pbsi-major.js';
import { molecularReagent } from './naming-reagents-r21.js';
import { polyaza } from './naming-polyaza-r22.js';
import { chainHydrides, mixedHydride } from './naming-hydrides-r22.js';
import { polyether } from './naming-polyethers-r22.js';
import { carbonNitrogenClass } from './naming-cyanides-r22.js';
import { chalcogenOxoacid, replacementAcids, markChalcogenBranches, chalcogenBranch } from './naming-acids-r22.js';
import { benzenoidSite } from './naming-aryl-sites.js';
import { chargeName } from './naming-charge-r22.js';
import { repeatedIons, hydrohalideSites } from './naming-ionic-roots.js';
import { nameMaterialParent, nameMainGroupReagent } from './naming-materials.js';
import { nameCarbonothio, sulfonicAnhydride } from './naming-carbonothio.js';
import { nameCovalentReagent } from './naming-organometallic.js';
import { additionalSpecies, isolatedSpecies, hydratedSodiumTetraborate } from './naming-inorganic.js';
import { nucleosideName, nucleotideSaltName } from './naming-nucleosides.js';
import { halometalate } from './naming-halometalates.js';
import { dativeComplex } from './naming-coordination.js';
import { amidiniumPrefix, inorganicIsotopeInfo, nameOrganicIonMajor, hasSubstitutedOnium } from './naming-ions-major.js';

// rule revisions (docs/naming-scope.md, section 8): 1 – 1.0.21; 2 – 1.0.22,
// Chinese stereodescriptors keep their locants when there is more than one
// stereogenic unit; 3 – 1.0.23, heteromonocycles; 4 – 1.0.24, ring systems,
// hydrogenation, further characteristic groups, stereo in substituents;
// 5 – 1.0.25, isotopes, ions and salts, P, B, Si, N–N / N–O / O–O / S–S
// links, fusion and von Baeyer ring systems beyond the fixed list;
// 6 – 1.0.27, salt component multipliers keep compound names grouped;
// 7 – 1.0.28, finite F/I/R/X combinations and complete chemical-info
// mapping, typed locants; only proven old salt-order names expire.
// 8 – 1.0.29, audited formatting, partial N–N classification repair and
// guarded ring stems; only structurally proven old formatting expires.
// 9 – 1.0.30, nitrogen-chain membership survives every naming stage;
// complete parent-scope coverage and precise old lost-fragment migration.
// 10 – 1.0.31, refuse unsupported Chinese multi-centre hydrazide networks
// instead of dropping nitrogen branches; precise isotope/old-name protection.
// 11 – 1.0.32: hydrazide identity repairs and neutral two-fused-component spiro scope.
// 12 – 1.0.35: bounded ionic/spiro neighbours, five Chinese closures and
// isotope-sensitive mixed-ester locants; exact old omission migration only.
// 13 – 1.0.37: finite charged/fused B-N systems, composite hetero bridges,
// N-substituted spirolactams, labelled salts, thiohydrazide prefixes and
// Chinese mixed esters / ring-chain parent choice. Existing valid names stay valid.
// 14 – 1.0.38: preserve specified input stereo through depiction and refuse
// unreadable definite wedges; no new naming scope or unspecified count.
// 15 – 1.0.40: cumulated groups, materials, solvates and relative stereochemistry.
// 16 – 1.0.41: functional families, radical states, adducts and coordination.
// 17 – OpenDraw 1.0.41 expanded naming revision.
// 18 – equivalent Kekulé drawings and corrected abbreviation chemistry.
// 19 – covalent reagents, materials, coordination and nucleosides.
// 20–21 – materials, complex ions, main-group reagents and biochemical names.
// 22 – orbital materials, extended functional groups and bilingual name reading.
export const NAMING_VERSION = 22;
// the engine that made a name (recorded with it beside the rule revision)
import {APP_VERSION} from './build-id.js';
export const NAMING_ENGINE = 'OpenDraw ' + APP_VERSION;

const MAX_ATOMS = 150; // heavy atoms
export const NAMING_MAX_ATOMS = MAX_ATOMS;
const MAX_STEPS = 6e6; // work budget (the worker is also stopped from outside)

export class Refusal extends Error {
  constructor(message, zhOnly = false) { super(message); this.name = 'Refusal'; this.zhOnly = zhOnly; }
}
const refuse = (m) => { throw new Refusal(m); };

// ---------------------------------------------------------------- words
function enStem(n) {
  return chainStem(n) || refuse('链或环过长（最多 99 个原子）');
}
// multiplying prefixes: di, tri, tetra … deca, undeca …; bis, tris, tetrakis …
const EN_MULT = ['', '', 'di', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona', 'deca'];
function enMult(n) {
  if (n < EN_MULT.length) return EN_MULT[n];
  if (n > 99) refuse('同一种取代基或官能团的数目过多');
  return enStem(n) + 'a';
}
function enBis(n) { return n === 2 ? 'bis' : n === 3 ? 'tris' : enMult(n) + 'kis'; }

const zhMult = (n) => (n > 1 ? zhNum(n) : '');
// a multiplied Chinese name that itself begins with a numeral goes in
// parentheses, or the numerals run together: 二(十二基), not 二十二基 (docosyl);
// 丙-1,2,3-三醇三(十六酸)酯, not 三十六酸酯 (CCS 2017: parentheses against ambiguity)
const zhNumStart = (s) => /^[一二三四五六七八九十]/.test(s || '');
// CCS pp.249, 270 distinguish 甲硅基 (SiH3) and 三甲基硅基
// (SiMe3). Keep a multiplier outside the entire hydride substituent.
// 三(甲硅基) includes three Si atoms, even on a nested ester arm.
const zhCountGroup = s => zhNumStart(s) || isoStart(s) || /^[甲乙丙丁戊己庚辛壬癸][硅锗锡铅](?:烷)?基$/.test(s);

const HALO = { F: ['fluoro', '氟', 'fluoride'], Cl: ['chloro', '氯', 'chloride'], Br: ['bromo', '溴', 'bromide'], I: ['iodo', '碘', 'iodide'] };
const VALENCE = { C: 4, N: 3, O: 2, S: 2, Se: 2, Te: 2, F: 1, Cl: 1, Br: 1, I: 1, Si: 4, P: 3, B: 3 };
// parent hydrides of the other elements, as chains (P-21.2, P-68.2): the
// senior atom decides between rings and chains when no principal group does
// (P-44.1.2: N > P > … > Si > … > B > O > S > C)
const ELEM_RANK = { N: 10, P: 9, Si: 8, B: 7, O: 6, S: 5, Se: 4, Te: 3, C: 1 };
const HETERO_CHAIN = {
  Si: { en: 'silane', zh: '硅烷', yl: ['silyl', '硅基'], yl1: '甲硅基', ylN: (n) => zhStemSi(n) + '硅基' },
  // siloxanes: Si–O–Si … alternating, the ends Si (P-21.2.3.1: disiloxane,
  // numbered Si1–O2–Si3; CCS 2017 6.6.1.2: 二硅氧烷, 三硅氧烷)
  SiO: { en: 'siloxane', zh: '硅氧烷', alt: true },
  // CCS2017 6.6.1.2 / IUPAC P-21.2.3.1: sulfur analogue of siloxane.
  SiS: { en: 'silathiane', zh: '硅硫烷', alt: true },
  // nitrogen chains (P-68.3.1.2–4): hydrazine, diazene, triazane, triaz-1-ene;
  // CCS 2017: 乙氮烷(肼), 乙氮烯, 肼基, 乙氮烯基 (names: nChainWords)
  N: { en: 'azane', zh: '氮烷', nitrogen: true },
  // sulfur chains: trisulfane and longer are parent hydrides (P-68.4.1);
  // disulfides are named with R-disulfanyl prefixes in English (P-63.3.1),
  // on 二硫烷 in Chinese (CCS 2017 p. 195: 二苯基二硫烷, 乙基二硫烷)
  S: { en: 'sulfane', zh: '硫烷', sulfur: true },
};
// the shortest sulfur chain named as a parent hydride, by language
const S_CHAIN_MIN = { en: 3, zh: 2 };
const zhStemSi = (n) => (n <= 10 ? ['', '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'][n] : zhNum(n));

// Chinese forms not confirmed against the CCS 2017 text, by kind (the note
// names them: docs/naming-scope.md, section 2)
const ZV = {
  fused: '稠环母体名', hw: '杂环母体名', hydro: '氢化前缀与指示氢、加成氢的写法', vb: '二环（桥环）写法', spiro: '螺环写法',
  repl: '置换（氧杂、氮杂）写法', asm: '环集合（联）写法', sulfur: '含硫基团的写法', acid: '酰卤、酸酐、碳酸衍生物的写法',
  imine: '亚胺、肟的写法', nsup: 'N 位次的上标写法', stsub: '取代基内立体描述的写法', mult: '复合取代基的“二(…)”写法',
  phenol: '稠环、环集合上羟基的“酚”写法',
  si: '含硅化合物的写法',
  locless: '不写位次时括号的用法',
  nchain: '肼、偶氮、三氮烯等氮链化合物的写法',
  hydrazide: '酰肼及肼甲酸衍生物的写法',
  peroxy: '过氧化物、过氧酸及其酯的写法',
  ss: '二硫化物、多硫烷的写法',
  hxl: '羟胺类化合物的写法',
  ion: '离子、两性离子与盐的写法',
};
// fused parents whose Chinese name appears with that spelling in CCS-labelled
// examples (萘-1-基, 1-溴-4-甲基萘; 3-甲基-1H-吲哚); the others are the
// common names, noted (docs/naming-scope.md, section 2)
const HYDRO_WITH_PREFIXES = '\u0000hydro';
const ZH_FUSED_CCS = new Set(['naphthalene', 'indole']);

// classes that can be the principal characteristic group, most senior first
// (P-41: acids – carboxylic, sulfonic; anhydrides; esters of carboxylic,
// sulfonic and carbonic acids; acid halides; amides of the same acids;
// nitriles; aldehydes; ketones, then thiones; hydroxy compounds, then
// thiols; amines; imines)
// (peroxy acids directly after the acids, P-41 7a; hydrazides after the
// amides, 12; hydroperoxides after the hydroxy compounds, 18; O-substituted
// hydroxylamines among the nitrogen compounds after the imines, 21)
// (anions before cations before the neutral classes, P-41: carboxylates,
// sulfonates, olates, thiolates; aminium, iminium, then a ring N⁺ alone)
// (phosphorus and boron centres – P-41, P-42: anions, cations, acids of
// C, S, then P and B, esters likewise; λ⁵-phosphanones with the ketones,
// as heterones: pboranuide, phosphonium, pacid, pester, pone)
const SENIORITY = ['carboxylate', 'sulfonate', 'sulfinate', 'olate', 'thiolate', 'selenolate', 'tellurolate', 'boranuide', 'aminium', 'iminium', 'ium', 'phosphonium', 'acid', 'peracid', 'thioOacid', 'thioSacid', 'dithioacid', 'sacid', 'selenonic', 'telluronic', 'sfinacid', 'seleninic', 'tellurinic', 'pacid', 'sfaacid', 'anhydride', 'ester', 'iester', 'sester', 'sfinester', 'cester', 'sulfate', 'pester', 'sfaester', 'halide', 'shalide', 'amide', 'thioamide', 'samide', 'sfinamide', 'sfadiamide', 'urea', 'guanidine', 'amidine', 'hydrazonamide', 'imidohydrazide', 'hydrazide', 'shydrazide', 'nitrile', 'nitrileOxide', 'aldehyde', 'thial', 'selenal', 'tellural', 'ketone', 'thione', 'selone', 'tellone', 'pone', 'alcohol', 'thiol', 'selenol', 'tellurol', 'hydroperoxide', 'sothiol', 'ssh', 'amine', 'imine', 'hydroxylamine', 'sfen'];
// classes that are never the principal group in Chinese (CCS 2017: the
// hydroperoxides are named with the prefix 过羟基 – 1-过羟基-1,2,3,4-四氢萘;
// 过氧醇 only a reference name, p. 194)
// (R–S–SH: ethanedithioperoxol in English, 乙基二硫烷 in Chinese – p. 195)
const ZH_PREFIX_ONLY = new Set(['hydroperoxide', 'ssh']);
// the ones on a carbon that ends a chain, or that hang on a ring or chain
// atom (-carboxylic acid …)
const TERMINAL = new Set(['carboxylate', 'acid', 'thioSacid', 'thioOacid', 'dithioacid', 'peracid', 'peresterAcid', 'ester', 'amide', 'thioamide', 'amidine', 'hydrazonamide', 'imidohydrazide', 'hydrazide', 'thiohydrazide', 'nitrile', 'nitrileOxide', 'aldehyde', 'thial', 'selenal', 'tellural', 'halide']);
// on a sulfur that always hangs on its atom (-sulfonic acid …)
const SULFUR = new Set(['selenonic','telluronic','seleninic','tellurinic','sacid', 'sfinacid', 'sulfonate', 'sulfinate', 'sester', 'sfinester', 'shalide', 'samide', 'sfinamide', 'shydrazide']);
// anion classes (the Chinese name of a lone anion ends in 根离子: 乙酸根离子)
const ANION = new Set(['carboxylate', 'sulfonate', 'sulfinate', 'olate', 'thiolate', 'selenolate', 'tellurolate', 'boranuide']);
const PB_CLASSES = new Set(['boranuide', 'phosphonium', 'pacid', 'pester', 'pone']);

// suffixes: [chain, attached to a ring or to a chain of three or more] × language
const SUFFIX = {
  acid: { en: ['oic acid', 'carboxylic acid'], zh: ['酸', '甲酸'] },
  thioSacid: { en: ['thioic S-acid', 'carbothioic S-acid'], zh: ['硫代-S-酸', '硫代甲-S-酸'] },
  thioOacid: { en: ['thioic O-acid', 'carbothioic O-acid'], zh: ['硫代-O-酸', '硫代甲-O-酸'] },
  dithioacid: { en: ['dithioic acid', 'carbodithioic acid'], zh: ['二硫代酸', '二硫代甲酸'] },
  dithioesterAcid: { en: ['dithioate', 'carbodithioate'], zh: ['二硫代酸', '二硫代甲酸'] },
  esterAcid: { en: ['oate', 'carboxylate'], zh: ['酸', '甲酸'] },
  // (S-esters: S-methyl ethanethioate, P-65.6.3.3.7; no Chinese name)
  thioesterAcid: { en: ['thioate', 'carbothioate'], zh: ['硫代酸', '硫代甲酸'] },
  amide: { en: ['amide', 'carboxamide'], zh: ['酰胺', '甲酰胺'] },
  // (thioamides: IUPAC 2013 P-66.1.4 – ethanethioamide, benzenecarbothioamide;
  // the Chinese form is not settled: no Chinese name)
  thioamide: { en: ['thioamide', 'carbothioamide'], zh: ['硫代酰胺', '硫代甲酰胺'] },
  amidine: { en: ['imidamide', 'carboximidamide'], zh: ['脒', '甲脒'] },
  hydrazonamide: { en: ['hydrazonamide', 'carbohydrazonamide'], zh: [null, null] },
  imidohydrazide: { en: ['imidohydrazide', 'carboximidohydrazide'], zh: [null, null] },
  imidateAcid: { en: ['imidate', 'carboximidate'], zh: ['亚氨酸', '亚氨甲酸'] },
  imidothioateAcid: { en: ['imidothioate', 'carboximidothioate'], zh: ['亚氨硫代酸', '亚氨硫代甲酸'] },
  nitrile: { en: ['nitrile', 'carbonitrile'], zh: ['腈', '甲腈'] },
  nitrileOxide: { en: ['nitrile oxide', 'carbonitrile oxide'], zh: ['腈氧化物', '甲腈氧化物'] },
  // CCS §6.4.1, §6.4.2. The counts of carbon neighbours and
  // attached hydrogens distinguish terminal –CH=X from –C(=X)–.
  aldehyde: { en: ['al', 'carbaldehyde'], zh: ['醛', '甲醛'] },
  thial: { en: ['thial', 'carbothialdehyde'], zh: ['硫醛', '甲硫醛'] },
  selenal: { en: ['selenal', 'carboselenaldehyde'], zh: ['硒醛', '甲硒醛'] },
  tellural: { en: ['tellural', 'carbotelluraldehyde'], zh: ['碲醛', '甲碲醛'] },
  selone: { en: ['selone', 'selone'], zh: ['硒酮', '硒酮'] },
  tellone: { en: ['tellone', 'tellone'], zh: ['碲酮', '碲酮'] },
  ketone: { en: ['one', 'one'], zh: ['酮', '酮'] },
  thione: { en: ['thione', 'thione'], zh: ['硫酮', '硫酮'] },
  alcohol: { en: ['ol', 'ol'], zh: ['醇', '醇'] },
  thiol: { en: ['thiol', 'thiol'], zh: ['硫醇', '硫醇'] },
  selenol: { en:['selenol','selenol'], zh:['硒醇','硒醇'] },
  tellurol: { en:['tellurol','tellurol'], zh:['碲醇','碲醇'] },
  selenolate: { en:['selenolate','selenolate'], zh:['硒醇','硒醇'] },
  tellurolate: { en:['tellurolate','tellurolate'], zh:['碲醇','碲醇'] },
  amine: { en: ['amine', 'amine'], zh: ['胺', '胺'] },
  imine: { en: ['imine', 'imine'], zh: ['亚胺', '亚胺'] },
  yl: { en: ['yl', 'yl'], zh: ['基', '基'] },
  ylidene: { en: ['ylidene', 'ylidene'], zh: ['亚基', '亚基'] },
  acyl: { en: ['oyl', 'carbonyl'], zh: ['酰基', '甲酰基'] },
  amido: { en: ['amido', 'carboxamido'], zh: ['酰氨基', '甲酰氨基'] },
  halide: { en: ['oyl', 'carbonyl'], zh: ['酰', '甲酰'] },
  selenonic: {en:['selenonic acid','selenonic acid'],zh:['硒酸','硒酸']},
  telluronic: {en:['telluronic acid','telluronic acid'],zh:['碲酸','碲酸']},
  seleninic: {en:['seleninic acid','seleninic acid'],zh:['亚硒酸','亚硒酸']},
  tellurinic: {en:['tellurinic acid','tellurinic acid'],zh:['亚碲酸','亚碲酸']},
  sacid: { en: ['sulfonic acid', 'sulfonic acid'], zh: ['磺酸', '磺酸'] },
  sfinacid: { en: ['sulfinic acid', 'sulfinic acid'], zh: ['亚磺酸', '亚磺酸'] },
  sfinesterAcid: { en: ['sulfinate', 'sulfinate'], zh: ['亚磺酸', '亚磺酸'] },
  sfinamide: { en: ['sulfinamide', 'sulfinamide'], zh: ['亚磺酰胺', '亚磺酰胺'] },
  sothiol: { en: ['SO-thioperoxol', 'SO-thioperoxol'], zh: ['O-硫代过氧醇', 'O-硫代过氧醇'] },
  sesterAcid: { en: ['sulfonate', 'sulfonate'], zh: ['磺酸', '磺酸'] },
  samide: { en: ['sulfonamide', 'sulfonamide'], zh: ['磺酰胺', '磺酰胺'] },
  shalide: { en: ['sulfonyl', 'sulfonyl'], zh: ['磺酰', '磺酰'] },
  sulfonyl: { en: ['sulfonyl', 'sulfonyl'], zh: [null, null] },
  sulfinyl: { en: ['sulfinyl', 'sulfinyl'], zh: [null, null] },
  // peroxy acids and their esters (P-65.1.4: ethaneperoxoic acid,
  // benzenecarboperoxoic acid; Chinese with 过氧 before the acid name –
  // 过氧丙酸, 环己烷过氧甲酸, CCS 2017 pp. 149, 219: parentWords)
  peracid: { en: ['peroxoic acid', 'carboperoxoic acid'], zh: ['酸', '甲酸'] },
  peresterAcid: { en: ['peroxoate', 'carboperoxoate'], zh: ['酸', '甲酸'] },
  // hydrazides (P-66.3: pentanehydrazide, cyclohexanecarbohydrazide;
  // CCS 2017 p. 244: 戊酰肼, 环己烷甲酰肼)
  hydrazide: { en: ['hydrazide', 'carbohydrazide'], zh: ['酰肼', '甲酰肼'] },
  thiohydrazide: { en: ['thiohydrazide', 'carbothiohydrazide'], zh: ['硫代酰肼', '硫代甲酰肼'] },
  shydrazide: { en: ['sulfonohydrazide', 'sulfonohydrazide'], zh: ['磺酰肼', '磺酰肼'] },
  // hydroperoxides (P-63.4: 2-methylpropane-2-peroxol; in Chinese a prefix only)
  hydroperoxide: { en: ['peroxol', 'peroxol'], zh: [null, null] },
  ssh: { en: ['dithioperoxol', 'dithioperoxol'], zh: [null, null] },
  // the organyl group of a polyol ester (ethane-1,2-diyl, propane-1,2,3-triyl)
  diyl: { en: ['yl', 'yl'], zh: [null, null] },
  // ions (P-72, P-73; CCS 2017 6.7: 乙酸根离子, 甲醇根离子, 甲铵, 乙烷亚铵 –
  // 根离子 is added to a lone anion's name, not in a salt: 乙酸钠)
  carboxylate: { en: ['oate', 'carboxylate'], zh: ['酸', '甲酸'] },
  sulfinate: { en: ['sulfinate', 'sulfinate'], zh: ['亚磺酸', '亚磺酸'] },
  sulfonate: { en: ['sulfonate', 'sulfonate'], zh: ['磺酸', '磺酸'] },
  olate: { en: ['olate', 'olate'], zh: ['醇', '醇'] },
  thiolate: { en: ['thiolate', 'thiolate'], zh: ['硫醇', '硫醇'] },
  aminium: { en: ['aminium', 'aminium'], zh: ['铵', '铵'] },
  iminium: { en: ['iminium', 'iminium'], zh: ['亚铵', '亚铵'] },
};
// suffixes written after the parent hydride with its final 'e' (propane-1-
// sulfonyl, methanesulfonamide): "carbo"-type
const CARBO_KIND = new Set(['sulfinate', 'sfinacid', 'sfinesterAcid', 'sfinamide', 'sothiol', 'sacid', 'sulfonate', 'sesterAcid', 'samide', 'shalide', 'shydrazide', 'sulfonyl', 'sulfinyl']);
// retained names (IUPAC 2013 names used for preferred names; Chinese alike)
const BENZENE_ONE = {
  acid: ['benzoic acid', '苯甲酸'], esterAcid: ['benzoate', '苯甲酸'], carboxylate: ['benzoate', '苯甲酸'], aminium: ['anilinium', '苯铵'], olate: ['phenoxide', '苯酚'], thiolate: ['benzenethiolate', '苯硫酚'], amide: ['benzamide', '苯甲酰胺'], nitrile: ['benzonitrile', '苯甲腈'], nitrileOxide: ['benzonitrile oxide', '苯甲腈氧化物'],
  aldehyde: ['benzaldehyde', '苯甲醛'], alcohol: ['phenol', '苯酚'], amine: ['aniline', '苯胺'], yl: ['phenyl', '苯基'],
  acyl: ['benzoyl', '苯甲酰基'], amido: ['benzamido', '苯甲酰氨基'], halide: ['benzoyl', '苯甲酰'], hydrazide: ['benzohydrazide', '苯甲酰肼'],
};
const C1_ONE = { acid: ['formic acid', '甲酸'], esterAcid: ['formate', '甲酸'], carboxylate: ['formate', '甲酸'], amide: ['formamide', '甲酰胺'], aldehyde: ['formaldehyde', '甲醛'], acyl: ['formyl', '甲酰基'], amido: ['formamido', '甲酰氨基'], oxy: ['formyloxy', '甲酰氧基'], halide: ['formyl', '甲酰'], hydrazide: ['formohydrazide', '甲酰肼'] };
const C2_ONE = { acid: ['acetic acid', '乙酸'], esterAcid: ['acetate', '乙酸'], carboxylate: ['acetate', '乙酸'], amide: ['acetamide', '乙酰胺'], nitrile: ['acetonitrile', '乙腈'], nitrileOxide: ['acetonitrile oxide', '乙腈氧化物'], aldehyde: ['acetaldehyde', '乙醛'], acyl: ['acetyl', '乙酰基'], amido: ['acetamido', '乙酰氨基'], halide: ['acetyl', '乙酰'], hydrazide: ['acetohydrazide', '乙酰肼'] };

const vowelStart = (s) => /^[aeiouy]/.test(s);

// enclosing marks by depth, from the inside: ( ), [ ], { }, then ( ), [ ]…
// again – {[({[( )]})]} (P-16.5.4); the brackets of ring assembly, spiro and
// von Baeyer names do not count (P-16.5.4.1.2)
function enclose(s) {
  let depth = 0, max = 0;
  // (nor those of fusion descriptors, [3,2-c], [b,d], [1,2-a], [3,2-b:4,5-b′],
  // and of [7]annulene – P-16.5.4.1.2)
  // (added hydrogen, pyridin-5(4H)-yl, does not count either)
  const t = s.replace(/\(\d+[a-z]?′*H(?:,\d+[a-z]?′*H)*\)/g, '').replace(/\[(?:[\d′″]+(?:,[\d′″]+)*-)?[a-z′″]+(?:,[a-z′″]+)*(?::[\d′″,]*-?[a-z′″,]+)*\]/g, '').replace(/\[\d+\](?=annulen|轮烯)/g, '').replace(/\[\d+(\.\d+)+\]/g, '').replace(/\[\d+,\d+′\]-?/g, '').replace(/\[[\d,′″‴:]+-(b?i|ter|quater|quinque|sexi|septi|octi|novi|deci|[三四五六七八九十]?联)[^\]]*\]/g, '');
  for (const ch of t) {
    if (ch === '(' || ch === '[' || ch === '{') max = Math.max(max, ++depth);
    else if (ch === ')' || ch === ']' || ch === '}') depth--;
  }
  const m = ['()', '[]', '{}'][max % 3];
  return m[0] + s + m[1];
}
// True only when the first bracket pair encloses the entire name, not just
// an isotope/stereo descriptor or a fusion locant at its beginning.
function wholeEnclosed(s) {
  const close = { '(': ')', '[': ']', '{': '}' }, stack = [];
  if (!close[s?.[0]]) return false;
  for (let i = 0; i < s.length; i++) {
    if (close[s[i]]) stack.push(close[s[i]]);
    else if (')]}'.includes(s[i])) {
      if (stack.pop() !== s[i]) return false;
      if (!stack.length) return i === s.length - 1;
    }
  }
  return false;
}
// superscript digits (N¹)
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (s) => String(s).replace(/\d/g, (d) => SUP[d]);

// ---------------------------------------------------------------- isotopes
// Isotopically substituted compounds (P-82): the nuclides in parentheses
// before the part of the name they are in – (²H₃)methanol, ethan(²H)ol,
// 1-phenyl(1,2-¹³C₂)ethan-1-one, (2,4-²H₂,¹⁵N)pyridine, 2-(³⁵Cl)chloro; the
// mass number as a left superscript, the number of atoms as a right
// subscript (P-81); nuclides in alphabetical order of their symbols, then by
// mass number (P-82.3). CCS 2017 ch. 9 alike: (1-²H₁)乙醇, (2,2,2-²H₃)乙(²H)醇.
const SUBD = '₀₁₂₃₄₅₆₇₈₉';
const subN = (n) => String(n).replace(/\d/g, (d) => SUBD[+d]);
const ATNO = { H: 1, B: 5, C: 6, N: 7, O: 8, F: 9, Si: 14, P: 15, S: 16, Cl: 17, Se: 34, Br: 35, Te: 52, I: 53 };
// (an isotopic descriptor in a name: not a locant, not an enclosing mark of
// the prefix, ignored in alphanumerical order – P-14.5)
const ISO_RE = /\([^()]*[⁰¹²³⁴⁵⁶⁷⁸⁹][A-Z][^()]*\)/g;
const isoStart = (s) => /^\([^()]*[⁰¹²³⁴⁵⁶⁷⁸⁹][A-Z][^()]*\)/.test(s || '');
const isIso = (ctx, a) => !!(ctx.at[a].iso || (ctx.at[a].hiso && Object.keys(ctx.at[a].hiso).length));
// does what hangs on u at v carry a nuclide
function subtreeIso(ctx, v, u) {
  const key = `iso:${v}>${u}`;
  if (ctx.memo.has(key)) return ctx.memo.get(key);
  let r = false;
  for (const a of subtree(ctx, v, u)) if (isIso(ctx, a)) { r = true; break; }
  ctx.memo.set(key, r);
  return r;
}
// The descriptor of the nuclides on some atoms (and their hydrogen):
// { text: '(1,1-²H₂,2-¹³C)', needLoc, atoms } – locants left out for a
// nuclide when the atoms leave no choice: one atom of the element; and in a
// name without locants (cite false), every atom of it modified alike, all
// hydrogen of the part on one atom or all of it modified alike ((²H₆)-
// benzene, dichloro(²H₂)methane, (2,4-²H₂,¹⁵N)pyridine; but 1-phenyl(1,2-
// ¹³C₂)ethan-1-one, 1,1,1-trifluoro(2-²H₁)ethane – P-82.6.1); otherwise
// every locant, numerals repeated for each atom ((1,1,1,3,3-²H₅)pentan-2-
// one), letter locants once ((N-²H₂)aniline).
// locOf(atom, forH): { s, k } or null (no locant: { fail: true }).
function isoDescriptor(ctx, atoms, locOf, cite = false, qualifiedElements = new Set(), countedElements = qualifiedElements, qualifyHydrogenAt = null) {
  const nuc = new Map();
  const add = (el, mass, a, n) => {
    if (!n) return;
    const key = el + ':' + mass;
    if (!nuc.has(key)) nuc.set(key, { el, mass, items: [] });
    nuc.get(key).items.push({ a, n });
  };
  for (const a of atoms) {
    const A = ctx.at[a];
    if (A.iso) add(A.el, A.iso, a, 1);
    for (const [m, c] of Object.entries(A.hiso || {})) add('H', +m, a, c);
  }
  if (!nuc.size) return null;
  const list = [...nuc.values()].sort((x, y) => (x.el < y.el ? -1 : x.el > y.el ? 1 : x.mass - y.mass));
  const hAtoms = atoms.filter((a) => ctx.at[a].h > 0);
  const totalH = hAtoms.reduce((t, a) => t + ctx.at[a].h, 0);
  let needLoc = false;
  const parts = [];
  for (const N of list) {
    const count = N.items.reduce((t, x) => t + x.n, 0);
    const isH = N.el === 'H';
    let omit;
    // (every atom of the element, every hydrogen, in the whole structure
    // modified alike: (²H₆)propan-2-one, (²H₆)benzene)
    const whole = isH ? ctx.at.every((a) => !a.h || (a.hiso?.[N.mass] || 0) === a.h) : ctx.at.every((a) => a.el !== N.el || a.iso === N.mass);
    if (isH) omit = !N.items.some(x=>x.a===qualifyHydrogenAt) &&
      (whole || (!cite && (count === totalH || hAtoms.length === 1)));
    else {
      const same = atoms.filter((a) => ctx.at[a].el === N.el);
      omit = qualifiedElements.has(N.el) || whole || same.length === 1 || (!cite && same.every((a) => ctx.at[a].iso === N.mass));
    }
    let locs = '';
    if (!omit) {
      const ls = [];
      for (const x of N.items) {
        const l = locOf(x.a, isH);
        if (l == null) return { fail: true };
        if (l.letter) ls.push(l);
        else for (let i = 0; i < x.n; i++) ls.push(l);
      }
      ls.sort((p, q) => (p.letter ? -1 : 0) - (q.letter ? -1 : 0) || p.k - q.k);
      locs = ls.map((l) => l.s).join(',') + '-';
      needLoc = needLoc || ls.some((l) => !l.letter);
    }
    const sub = isH ? count > 1 || N.items.some((x) => ctx.at[x.a].h >= 2) : count > 1 || countedElements.has(N.el);
    parts.push(locs + sup(N.mass) + N.el + (sub ? subN(count) : ''));
  }
  return { text: '(' + parts.join(',') + ')', needLoc, atoms: atoms.filter((a) => isIso(ctx, a)) };
}

// ---------------------------------------------------------------- hashing
function hash(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}
// a key of a labelled graph independent of atom order (colour refinement)
function graphKey(nodes) {
  let lab = nodes.map((x) => x.lab);
  let classes = new Set(lab).size;
  for (let r = 0; r < nodes.length; r++) {
    lab = nodes.map((x, i) => hash(lab[i] + '|' + x.nb.map((e) => e.o + ':' + lab[e.to]).sort().join(',')));
    const c = new Set(lab).size;
    if (c === classes && r > 0) break;
    classes = c;
  }
  return hash(nodes.length + '/' + [...lab].sort().join(' '));
}

// ---------------------------------------------------------------- input

// input: { atoms: [{el, h, charge, iso, rad}], bonds: [{a, b, order}],
//          cip: { atoms: [[i, '(R)']], bonds: [[i, j, '(E)']] }, unknownStereo }
function readInput(input, allowRadical = false) {
  const src = Array.isArray(input?.atoms) ? input.atoms : [];
  if (!src.length) refuse('没有可命名的原子');
  const at = src.map(atomInformation);
  const seenBonds = new Set();
  for (const b of input.bonds || []) {
    if (![1, 2, 3, 9].includes(b?.order) || !Number.isInteger(b.a) || !Number.isInteger(b.b) || !at[b.a] || !at[b.b] || b.a === b.b) refuse('含无法命名的键（如未定域的芳香键）');
    const key = bk(b.a, b.b);
    if (seenBonds.has(key)) refuse('同一对原子之间有重复的键');
    seenBonds.add(key);
    at[b.a].nb.push({ to: b.b, o: b.order, ...(b.order === 9 ? { donates: true } : {}) });
    at[b.b].nb.push({ to: b.a, o: b.order });
  }
  for (const a of at) {
    if (!a.el || a.el === '*') refuse('含未知原子、R 基、缩写或查询原子');
    if (a.rad && (!allowRadical || a.el === 'H')) refuse('含尚未支持的自由基');
  }
  // explicit hydrogens join the atom they are bonded to (²H, ³H counted
  // there: the isotopes are named, P-82)
  const keep = at.map((a) => a.el !== 'H');
  at.forEach((a) => {
    if (a.el !== 'H') return;
    if (a.charge || a.h) refuse('含带电荷的氢或氢分子');
    if (a.nb.length !== 1 || a.nb[0].o !== 1 || at[a.nb[0].to].el === 'H') refuse('含无法归属的氢原子（如氢分子、桥连氢）');
    foldHydrogenInformation(at[a.nb[0].to], a);
  });
  const map = new Map();
  const atoms = [];
  at.forEach((a, i) => { if (keep[i]) { map.set(i, atoms.length); atoms.push({ ...a, nb: [] }); } });
  if (!atoms.length) refuse('不含碳原子');
  if (atoms.length > MAX_ATOMS) refuse(`结构过大（${atoms.length} 个非氢原子）：最多命名 ${MAX_ATOMS} 个`);
  at.forEach((a, i) => { if (keep[i]) for (const x of a.nb) if (keep[x.to]) atoms[map.get(i)].nb.push({ ...x, to: map.get(x.to) }); });
  const strip = (d) => String(d || '').replace(/[()]/g, '');
  const cipA = new Map(), cipB = new Map();
  // ('?': a possible centre whose configuration is not given – no
  // descriptor, but it counts among the stereogenic units: see stereoText)
  let unspecified = 0;
  for (const [i, d] of input.cip?.atoms || []) {
    const s = strip(d);
    if (s === '?') { unspecified++; continue; }
    if (!/^[RSrs]$/.test(s)) refuse(`含不支持的原子立体描述（${s}）`);
    if (!map.has(i)) refuse('立体中心在氢原子上');
    if (cipA.has(map.get(i)) && cipA.get(map.get(i)) !== s) refuse('同一原子的立体描述相互矛盾');
    cipA.set(map.get(i), s);
  }
  for (const [i, j, d] of input.cip?.bonds || []) {
    const s = strip(d);
    if (s === '?') { unspecified++; continue; }
    if (!/^[EZ]$/.test(s)) refuse(`含不支持的键立体描述（${s}）`);
    if (!map.has(i) || !map.has(j)) refuse('立体双键连在氢原子上');
    if (!at[i].nb.some((x) => x.to === j && x.o === 2)) refuse('立体双键的原子映射无效');
    const key = bk(map.get(i), map.get(j));
    if (cipB.has(key) && cipB.get(key) !== s) refuse('同一双键的立体描述相互矛盾');
    cipB.set(key, s);
  }
  // every stereogenic unit, specified or not: counted by the caller (namer.js:
  // RDKit labels neither crossed double bonds nor centres with wavy bonds);
  // without that count, the labels given plus one for any unknown stereo
  const units = Number.isInteger(input.stereoUnits) ? Math.max(input.stereoUnits, cipA.size + cipB.size + unspecified) : cipA.size + cipB.size + unspecified + (input.unknownStereo ? 1 : 0);
  const soleUnassigned=units===1 && unspecified===1 && !cipA.size && !cipB.size && input.cip?.atoms?.length===1 ?
    map.get(input.cip.atoms[0][0]) : undefined;
  const metalCandidates=units&&units===unspecified&&!cipA.size&&!cipB.size&&input.cip?.atoms?.length===units?
    input.cip.atoms.map(([i])=>map.get(i)):null;
  return { at: atoms, cipA, cipB, units, soleUnassigned, metalCandidates, unknownStereo: !!input.unknownStereo, inputMap: map, squarePlanar: input.squarePlanar };
}

// ---------------------------------------------------------------- perception
// What every atom is: ring systems (naming-rings.js), and the characteristic
// groups – carbon centres (fc), sulfur centres (fs), the roles of the other
// heteroatoms – with the reasons for what is not named.
function perceive(G, legacyIsotopeProof, legacyConnections = false,organylChalcogens=false,formerBridge=false) {
  const at = G.at, n = at.length;
  const el = (i) => at[i].el;
  const ord = (i, j) => { for (const x of at[i].nb) if (x.to === j) return x.o; return 0; };
  // one connected molecule
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) { const i = stack.pop(); for (const x of at[i].nb) if (!seen.has(x.to)) { seen.add(x.to); stack.push(x.to); } }
  if (seen.size !== n) refuse('所选结构包含多个未连接的组分');
  // Ring topology is also needed to distinguish an ordinary P=C/B=C ring
  // bond from an unsupported acyclic ylide before valence perception.
  const RS = findRingSystems(at);
  const special = specialPrefixes(at);
  markChalcogenBranches(G,RS.ringNb,special);
  // R–CO–N=S(R')R''. Distinguish an N-acyl sulfilimine from a sulfoxide,
  // a ring sulfur and an unassigned S=N. Both directions of substitution
  // must preserve the complete substituents on the λ⁴ centre.
  const acylSulfilimines = new Set();
  function isAcylSulfilimine(s) {
    const a=at[s];
    if(legacyConnections||a.h||a.rad||a.nb.length!==3||RS.ringNb[s]?.length)return false;
    const n=a.nb.find(x=>x.o===2&&el(x.to)==='N')?.to;
    if(n==null||at[n].charge||at[n].h||at[n].nb.length!==2)return false;
    const c=at[n].nb.find(x=>x.o===1&&el(x.to)==='C')?.to;
    if(c==null||RS.ringNb[c]?.length||at[c].charge||
       !at[c].nb.some(x=>x.o===2&&el(x.to)==='O')||
       !(at[c].h===1||at[c].nb.some(x=>x.o===1&&el(x.to)==='C')))return false;
    const arms=a.nb.filter(x=>x.o===1);
    return arms.length===2&&arms.some(x=>el(x.to)==='C')&&arms.every(({to:t})=>
      !at[t].charge&&(el(t)==='C'||el(t)==='N'&&RS.ringNb[t]?.length===2&&
        at[t].nb.length===3&&at[t].nb.every(x=>x.o===1)));
  }
  // elements, valence, charges
  const val = (a) => a.nb.reduce((t, x) => t + x.o, 0) + a.h;
  for (const [atomIndex, a] of at.entries()) {
    if (!(a.el in VALENCE)) refuse(`含不支持的元素：${a.el}`);
    const s = val(a);
    if (special.has(atomIndex)) continue;
    if (a.el === 'Se' || a.el === 'Te') {
      // A terminal Se/Te doubly bonded to C is checked at that carbon.
      if (!a.charge && !a.h && a.nb.length===1 && a.nb[0].o===2 && at[a.nb[0].to].el==='C')continue;
      // §6.3.1.2 –SeH, –TeH and the corresponding anions.
      if(a.nb.length===1&&a.nb[0].o===1&&at[a.nb[0].to].el==='C'&&
        ((!a.charge&&a.h===1)||(a.charge===-1&&!a.h)) &&
        !at[a.nb[0].to].nb.some(x=>x.o>1&&at[x.to].el!=='C')) continue;
      // §6.5.9.2: only an explicitly bound cyano terminus.
      if(!a.h&&!a.charge&&s===2&&a.nb.length===2&&a.nb.every(x=>at[x.to].el==='C')&&
        a.nb.filter(x=>at[x.to].nb.some(b=>b.o===3&&at[b.to].el==='N'&&!at[b.to].charge)).length===1)continue;
      // CCS 2017 pp.152, 192. Alkyl/aryl–Se–C and –Te–C are also
      // substituents on a more senior parent. Never recast a selenoester
      // or an inorganic chain as an ether. Ring sites keep their ring role.
      if(organylChalcogens&&!a.h&&!a.charge&&!a.rad&&a.nb.length===2&&!RS.ringNb[atomIndex]?.length&&
         a.nb.every(x=>x.o===1&&at[x.to].el==='C'&&!at[x.to].charge&&
           !at[x.to].nb.some(y=>y.o>1&&at[y.to].el!=='C')))continue;
      // Otherwise only neutral divalent ring sites enter Hantzsch–Widman naming.
      if (a.h || a.charge || s !== 2 || a.nb.length !== 2 || RS.ringNb[atomIndex]?.length !== 2)
        refuse('该硒、碲中心的连接方式或价态尚未覆盖');
      continue;
    }
    // (phosphorus: P(III) – phosphanes, phosphinous to phosphorous acids and
    // their esters; P(V) with one P=O or P=S – λ⁵-phosphanones, phosphinic to
    // phosphoric acids; P⁺ with four single bonds – phosphanium. Boron: B(III),
    // B⁻ with four single bonds – boranuide)
    if (a.el === 'P' || a.el === 'B') {
      const dbl = a.nb.filter((x) => x.o > 1);
      const ok = a.el === 'B'
        ? (a.charge === 0 && s === 3 && !dbl.length) || (a.charge === -1 && s === 4 && !dbl.length)
        : (a.charge === 0 && s === 3 && !dbl.length) || (a.charge === 1 && s === 4 && !dbl.length)
          || (a.charge === 0 && s === 5 && dbl.length === 1 && dbl[0].o === 2 && ['O', 'S'].includes(at[dbl[0].to].el) && at[dbl[0].to].nb.length === 1 && !at[dbl[0].to].charge);
      if (!ok && !ordinaryRingPB(atomIndex, at, RS)) refuse(a.el === 'P' ? '该磷中心的键级、价态或电荷组合尚未覆盖' : '该硼中心的键级、价态或电荷组合尚未覆盖');
      continue;
    }
    if (a.el === 'S' && a.charge === 0) {
      const dO = a.nb.filter((x) => x.o === 2 && at[x.to].el === 'O' && at[x.to].nb.length === 1).length;
      if(s===4&&!dO&&isAcylSulfilimine(atomIndex)){acylSulfilimines.add(atomIndex);continue;}
      if (s === 4 && dO !== 1) refuse('该四价硫的连接方式尚未覆盖');
      if (s === 6 && dO !== 2) refuse('该六价硫的连接方式尚未覆盖');
      if (![2, 4, 6].includes(s)) refuse('含价态异常的硫');
      continue;
    }
    // Only an isocyanide terminus may enter as a triply bound C⁻.
    if(a.el==='C'&&a.charge===-1&&!a.h&&a.nb.length===1&&a.nb[0].o===3){
      const n=at[a.nb[0].to];
      if(n.el==='N'&&n.charge===1&&!n.h&&n.nb.length===2&&
        n.nb.some(x=>x.o===1&&at[x.to].el==='C'&&!at[x.to].charge))continue;
    }
    if (a.charge === 0) { if (s !== VALENCE[a.el]) refuse('含价态异常的原子（如碳正离子、卡宾、多余或缺少的氢）'); }
    else if (!((a.el === 'N' && a.charge === 1 && s === 4) || ((a.el === 'O' || a.el === 'S') && a.charge === -1 && s === 1))) refuse('该带电原子的局部成键环境尚未覆盖');
  }
  // CCS 2017 §6.6.1.1, p.249. The parent and its branches
  // may consist entirely of saturated silicon atoms.
  if (!at.some(a=>a.el==='C') && !(at.length>=3 && at.every(a=>a.el==='Si'&&!a.charge&&!a.rad&&
      a.nb.every(b=>b.o===1)) && at.reduce((n,a)=>n+a.nb.length,0)===2*(at.length-1)))
    refuse('不含碳原子');
  const role = new Array(n).fill(null); // heteroatoms
  for (const [i,r] of special)role[i]=r;
  const fc = new Array(n).fill(null); // carbons: functional class
  const fs = new Array(n).fill(null); // sulfur: what it is
  // nitro: N⁺(=O)O⁻ on carbon, the only charges allowed
  for (let i = 0; i < n; i++) {
    const a = at[i];
    if (a.el !== 'N' || a.charge !== 1) continue;
    const os = a.nb.filter((x) => el(x.to) === 'O');
    const om = os.find((x) => at[x.to].charge === -1 && x.o === 1 && at[x.to].nb.length === 1);
    const od = os.find((x) => at[x.to].charge === 0 && x.o === 2 && at[x.to].nb.length === 1);
    const cs = a.nb.filter((x) => el(x.to) === 'C' && x.o === 1);
    // §6.5.9.2–3. R–N⁺≡C⁻ and R–C≡N⁺–O⁻ have distinct attachment
    // atoms and must not be conflated with a nitrile or amine oxide.
    const triple=a.nb.find(x=>x.o===3 && el(x.to)==='C')?.to;
    if (triple!=null&&!a.h&&a.nb.length===2) {
      if (at[triple].charge===-1 && cs.length===1) {
        role[i]='isocyano'; role[triple]='isocyanoC'; fc[triple]='iso'; continue;
      }
      if (om && !at[triple].charge && at[triple].nb.some(x=>x.o===1&&el(x.to)==='C')) {
        role[i]='nitrileOxideN';role[om.to]='nitrileOxideO';continue;
      }
    }
    if (om && od && a.nb.length===3 && !a.h && !cs.length) {
      // CCS p. 173. R–O–NO2 (nitrooxy) contains two distinct O
      // environments. Neither linkage is an amine N-oxide or a nitrite.
      const link=a.nb.find(x=>x!==om&&x!==od), b=at[link.to];
      if(link.o!==1||b.charge||b.rad||!['N','O'].includes(b.el)||
        !b.nb.some(y=>y.o<=2&&el(y.to)==='C')||
        b.el==='O'&&(b.nb.length!==2||b.h||b.nb.some(y=>y.o!==1)))
        refuse('该硝基与杂原子的连接方式暂不支持');
      cs.push(link);
    }
    if (!om || !od || cs.length !== 1 || a.nb.length !== 3 || a.h) continue;
    role[i] = 'nitroN'; role[om.to] = 'nitroO'; role[od.to] = 'nitroO';
  }
  // nitroso: –N=O on carbon or on nitrogen (nitrosobenzene, N-methyl-N-
  // nitrosomethanamine, 1-nitrosopiperidine), a prefix only (亚硝基)
  for (let i = 0; i < n; i++) {
    const a = at[i];
    if (a.el !== 'N' || a.charge || a.h || a.nb.length !== 2) continue;
    const od = a.nb.find((x) => x.o === 2 && el(x.to) === 'O' && at[x.to].nb.length === 1 && !at[x.to].h && !at[x.to].charge);
    const other = a.nb.find((x) => x !== od);
    if (!od || other.o !== 1 || !(el(other.to) === 'C' || el(other.to) === 'N')) continue;
    role[i] = 'nitrosoN'; role[od.to] = 'nitrosoO';
  }
  // ring systems
  const ringBond = new Set();
  for (let i = 0; i < n; i++) for (const j of RS.ringNb[i]) ringBond.add(bk(i, j));
  const ringOf = RS.sysOf;
  const ringSet = new Set();
  for (let i = 0; i < n; i++) if (ringOf[i] >= 0) ringSet.add(i);
  const ctx0 = { at, el, ord, ringBond, legacyIsotopeProof, legacyConnections, formerBridge };
  const rings = [];
  try {
    for (const sys of RS.systems) rings.push(describeRing2(sys, ctx0));
  } catch (e) {
    if (e instanceof RingRefusal) refuse(e.message);
    throw e;
  }
  rings.forEach((r, i) => { r.idx = i; });
  const composite=rings.find(r=>r.twoFused);
  if (composite && at.some(a=>a.charge)) {
    const charged=at.map((a,i)=>({a,i})).filter(x=>x.a.charge);
    const approved=composite.componentPlan.map(c=>c.parent).join('|')==='2-benzofuran|xanthene';
    const xanthene=composite.componentPlan.find(c=>c.parent==='xanthene');
    if(!approved||charged.length<1||charged.length>2||charged.some(({a})=>a.el!=='O'||a.charge!==-1||a.h!==0||a.nb.length!==1||a.nb[0].o!==1||!xanthene?.atoms.includes(a.nb[0].to)||el(a.nb[0].to)!=='C'||!at[a.nb[0].to].nb.some(b=>b.o===2&&el(b.to)==='C')))
      refuse('此类带电复合螺环仅支持一个或两个酚氧负离子');
  }
  const inRing = (i) => ringOf[i] >= 0;
  const ringN = (i) => inRing(i) && el(i) === 'N';
  // ions (P-72, P-73): N⁺ – an aminium (acyclic, single bonds), an iminium
  // (C=N⁺, with the imines below), a ring N⁺ (a cationic centre of its ring
  // parent: pyridin-1-ium, 1H-imidazol-3-ium); O⁻ – carboxylate, sulfonate
  // (with the carbonyls and the sulfur centres below), olate; S⁻ – thiolate.
  // N-oxides were taken off before (nameStructure). Others are not named.
  const ionGrp = { aminium: [], olate: [], thiolate: [], selenolate:[], tellurolate:[], ium: [] };
  for (let i = 0; i < n; i++) {
    const a = at[i];
    if (!a.charge || role[i] || a.el === 'P' || a.el === 'B') continue;
    if (a.el === 'N') {
      if(rings[ringOf[i]]?.encodedCharges?.has(i)){role[i]='ring';continue;}
      if (a.nb.some((x) => x.o === 3)) refuse('含重氮正离子、腈正离子等，当前命名规则暂不支持');
      if (a.nb.some((x) => !(el(x.to) === 'C' || el(x.to) === 'Si'))) refuse('含连有杂原子的氮正离子（如肼正离子、N-氨基吡啶正离子），当前命名规则暂不支持');
      if (inRing(i)) { role[i] = 'iumN'; ionGrp.ium.push(i); continue; }
      if (a.nb.some((x) => x.o === 2)) continue; // (an iminium: with the imines)
      if (a.nb.some((x) => at[x.to].nb.some((y) => y.o === 2 && el(y.to) !== 'C'))) refuse('含质子化的酰胺、亚胺等正离子，当前命名规则暂不支持');
      role[i] = 'aminiumN'; ionGrp.aminium.push(i);
      continue;
    }
    // O⁻ / S⁻ (charge −1, one bond)
    const w = a.nb[0].to;
    if (el(w) === 'Si' && a.el === 'O' && !inRing(w)) {
      if (at.filter((x) => x.el === 'Si').length > 2 || at.filter((x) => x.el === 'O' && x.charge === -1 && x.nb.some((y) => el(y.to) === 'Si')).length > 2)
        refuse('硅醇盐只支持至多两个硅和两个氧负离子');
      role[i] = 'olateO'; ionGrp.olate.push(i); continue;
    }
    if (el(w) === 'C' && !at[w].nb.some((x) => x.o === 2 && el(x.to) !== 'C')) {
      if(a.el==='Se'||a.el==='Te'){
        const kind=a.el==='Se'?'selenolate':'tellurolate';
        role[i]=kind; ionGrp[kind].push(i);
      } else if (a.el === 'O') { role[i] = 'olateO'; ionGrp.olate.push(i); } else { fs[i] = 'thiolate'; ionGrp.thiolate.push(i); }
      continue;
    }
    if (el(w) === 'C' && a.el === 'O' && !inRing(w)) continue; // (a carboxylate: with the carbonyls)
    if (el(w) === 'S' && a.el === 'O' && !inRing(w)) continue; // (a sulfonate: with the sulfur centres)
    refuse('该负离子的电荷位置与官能团组合尚未覆盖');
  }
  // halogens: on carbon, or on a sulfonyl group
  for (let i = 0; i < n; i++) {
    if (!HALO[el(i)] || special.has(i)) continue;
    if (at[i].nb.length !== 1) refuse('含无法识别的卤素');
    const w = at[i].nb[0].to;
    if (el(w)==='N'&&!at[w].charge&&at[w].nb.every(x=>x.o===1&&(el(x.to)==='C'||HALO[el(x.to)]))&&
        at[w].nb.some(x=>el(x.to)==='C'&&at[x.to].nb.some(y=>y.o===2&&el(y.to)==='O'))) {
      role[i]='halo';continue;
    }
    if (el(w) === 'S') { if (val(at[w]) !== 6) refuse('含连在硫上的卤素（磺酰卤以外），当前命名规则暂不支持'); }
    else if (el(w) !== 'C' && el(w) !== 'Si' && el(w) !== 'P' && el(w) !== 'B') refuse('含连在氮、氧等原子上的卤素，当前命名规则暂不支持');
    role[i] = 'halo';
  }
  // phosphorus and boron centres outside rings (pb: atom → class): the O
  // atoms on them – P=O 'pOx', P/B–OH 'pOH', P/B–O–C 'pOR' – and P=S;
  // classes: phosphanium, boranuide, an oxoacid (pacid) or its ester
  // (pester; phosphonic, phosphinic, phosphoric, phosphonous …, boronic,
  // borinic, boric – P-67.1), a λ⁵-phosphanone or -thione (pone), or a
  // phosphane / borane (hydride: a parent hydride or a prefix)
  const pb = new Map();
  for (let i = 0; i < n; i++) {
    const e = el(i);
    if (e !== 'P' && e !== 'B') continue;
    const a = at[i];
    if (inRing(i)) {
      if(rings[ringOf[i]]?.encodedCharges?.has(i))continue;
      const oxide = ringOxide(i, at, RS, rings[ringOf[i]]);
      if (oxide) {
        const rs=rings[ringOf[i]];
        // Retain the CIP label on the ring atom of a phosphine oxide.
        // Exocyclic O does not receive its own locant (CCS pp.233–234).
        if(G.cipA.has(i)&&!(e==='P'&&['mono','fused'].includes(rs.kind)&&
          ['R','S'].includes(G.cipA.get(i))))refuse('该高价环中心的指定构型映射暂不支持');
        if(rs.oxides?.length>=2)refuse('一个环内的多个高价中心组合暂不支持');
        (rs.oxides??=[]).push(oxide);for(const o of oxide.oxygens)role[o]='ringOxideO';
      } else if (a.charge || (a.nb.some((x) => x.o !== 1) && !ordinaryRingPB(i, at, RS))) refuse('环中含带电或五价（λ⁵）的磷、硼原子，当前命名规则暂不支持');
      continue;
    }
    const oxo = a.nb.find((x) => x.o === 2 && el(x.to) === 'O'), thio = a.nb.find((x) => x.o === 2 && el(x.to) === 'S');
    if (oxo) role[oxo.to] = 'pOx';
    if (thio) fs[thio.to] = 'pS';
    let nOH = 0, nOR = 0, nX = 0, nN = 0;
    for (const x of a.nb) {
      if (x.o !== 1) continue;
      const w = x.to;
      if (el(w) === 'O' && !inRing(w)) {
        const W = at[w];
        if (W.charge) refuse('含磷、硼上的氧负离子（磷酸根、硼酸根等），当前命名规则暂不支持');
        if (W.h === 1 && W.nb.length === 1) { role[w] = 'pOH'; nOH++; continue; }
        const r = W.nb.find((y) => y.to !== i)?.to;
        if (W.nb.length === 2 && r != null && el(r) === 'C' && !at[r].nb.some((y) => y.o === 2 && el(y.to) === 'O' && !inRing(y.to))) { role[w] = 'pOR'; nOR++; continue; }
        refuse('含 P–O–P、B–O–B 等酸酐，或与酰基、杂原子相连的磷、硼的酯，当前命名规则暂不支持');
      }
      if (HALO[el(w)]) nX++;
      else if (el(w) === 'N') nN++;
      else if (el(w) !== 'C') refuse('含 P–P、P–S、B–B 等键，当前命名规则暂不支持');
    }
    let kind;
    if (a.charge === 1) kind = 'phosphonium';
    else if (a.charge === -1) kind = 'boranuide';
    else if (oxo || thio) kind = nOH + nOR ? 'acidlike' : 'pone';
    else kind = nOH + nOR ? 'acidlike' : 'hydride';
    if (kind === 'acidlike') {
      if (thio) refuse('含硫代磷酸、硫代膦酸及其酯，当前命名规则暂不支持');
      if (nX || nN) refuse('含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），当前命名规则暂不支持');
      kind = nOR ? 'pester' : 'pacid';
    }
    if ((kind === 'phosphonium' || kind === 'boranuide' || kind === 'pone') && (nOH || nOR || nN || (kind !== 'boranuide' && nX))) refuse('含带杂原子取代基的磷正离子、硼负离子或磷氧化物，当前命名规则暂不支持');
    pb.set(i, kind);
  }
  // sulfur centres outside rings: thiol, sulfide, sulfoxide, sulfone and the
  // sulfonic acid family
  const grp = { carboxylate: [], sulfonate: [], sulfinate: [], olate: ionGrp.olate, thiolate: ionGrp.thiolate, selenolate:ionGrp.selenolate,tellurolate:ionGrp.tellurolate,selenol:[],tellurol:[], ium: ionGrp.ium, aminium: ionGrp.aminium, iminium: [], acid: [], thioSacid: [], thioOacid: [], dithioacid: [], peracid: [], sacid: [], sfinacid: [], sfinester: [], sfinamide: [], sothiol: [], anhydride: [], ester: [], iester: [], amidine: [], hydrazonamide: [], imidohydrazide: [], sester: [], cester: [], halide: [], shalide: [], amide: [], thioamide: [], samide: [], urea: [], guanidine: [], hydrazide: [], shydrazide: [], nitrile: [], nitrileOxide: [], aldehyde: [], thial: [], selenal: [], tellural: [], ketone: [], thione: [], selone: [], tellone: [], alcohol: [], thiol: [], hydroperoxide: [], ssh: [], amine: [], imine: [], hydroxylamine: [], boranuide: [], phosphonium: [], pacid: [], pester: [], pone: [] };
  for (const [i, kind] of pb) if (grp[kind]) grp[kind].push(i);
  for(const unit of ['selenonic','telluronic','seleninic','tellurinic'])grp[unit]=[];
  for(const [s,kind] of special)if(['selenonic','telluronic','seleninic','tellurinic'].includes(kind))
    grp[kind].push({s,c:at[s].nb.find(x=>el(x.to)==='C').to});
  grp.sfen = []; grp.sulfate = []; grp.sfaacid = []; grp.sfaester = []; grp.sfadiamide = [];
  // nitrogen chains: acyclic N atoms bonded to each other – hydrazine,
  // diazene, triazane, triaz-1-ene (P-68.3.1.2–4) – a chain parent of their
  // own (HETERO_CHAIN.N), never amines; hydrazones and azines are ylidene
  // hydrazines, azo compounds diazenes. Their other neighbours: carbon,
  // silicon, ring nitrogen
  const nFree = (i) => el(i) === 'N' && !inRing(i) && !at[i].charge && !role[i];
  for (let i = 0; i < n; i++) {
    if (!nFree(i) || !at[i].nb.some((x) => nFree(x.to))) continue;
    const comp = [i];
    const inC = new Set(comp);
    for (let k = 0; k < comp.length; k++) for (const x of at[comp[k]].nb) if (nFree(x.to) && !inC.has(x.to)) { inC.add(x.to); comp.push(x.to); }
    if (comp.length > 4) refuse('含四个以上氮原子相连的无环氮链，当前命名规则暂不支持');
    for (const p of comp) {
      if (at[p].nb.filter((x) => inC.has(x.to)).length > 2) refuse('含带支链的无环氮链，当前命名规则暂不支持');
      for (const x of at[p].nb) {
        if (inC.has(x.to)) continue;
        const sulfonyl = el(x.to) === 'S' && x.o === 1 && !inRing(x.to) && at[x.to].nb.filter((y) => y.o === 2 && el(y.to) === 'O').length === 2;
        const no = x.o === 1 && el(x.to) === 'O' && !inRing(x.to) && !at[x.to].charge && at[x.to].nb.every((y) => y.o === 1) && (at[x.to].h === 1 || at[x.to].nb.length === 2);
        if (!(el(x.to) === 'C' || el(x.to) === 'Si' || sulfonyl || no || (ringN(x.to) && x.o === 1))) refuse('该氮链上杂原子的连接组合暂不支持');
      }
    }
    for (const p of comp) role[p] = 'hydN';
  }
  // sulfur chains: acyclic divalent S atoms bonded to each other (disulfides,
  // trisulfanes, R–S–SH); their other neighbours carbon or silicon
  const sFree = (i) => el(i) === 'S' && !inRing(i) && !at[i].charge && at[i].nb.every((x) => x.o === 1) && val(at[i]) === 2;
  for (let i = 0; i < n; i++) {
    if (!sFree(i) || fs[i] || !at[i].nb.some((x) => sFree(x.to))) continue;
    const comp = [i];
    const inC = new Set(comp);
    for (let k = 0; k < comp.length; k++) for (const x of at[comp[k]].nb) if (sFree(x.to) && !inC.has(x.to)) { inC.add(x.to); comp.push(x.to); }
    if (comp.length > 6) refuse('含六个以上硫原子相连的硫链，当前命名规则暂不支持');
    for (const p of comp) for (const x of at[p].nb) if (!inC.has(x.to) && !(el(x.to) === 'C' || el(x.to) === 'Si')) refuse('含连有氧、氮等杂原子的二硫键或多硫链，当前命名规则暂不支持');
    // (R–S–SH: two sulfur atoms, one with hydrogen – ethanedithioperoxol)
    // (three or more: a parent hydride, hydrogen allowed – methyltrisulfane)
    if (comp.length === 2 && comp.every((p) => at[p].h)) refuse('含 HS–SH 结构');
    for (const p of comp) fs[p] = 'ss';
    const sh = comp.length === 2 ? comp.find((p) => at[p].h) : null;
    if (sh != null) { const s1 = comp.find((p) => p !== sh); grp.ssh.push({ o: s1, oh: sh, anchor: at[s1].nb.find((y) => y.to !== sh).to }); }
  }
  // N–O single bonds outside rings: on an amine or amide N, –OH is the
  // prefix hydroxy (N-hydroxymethanamine, N-hydroxyacetamide – P-68.3.1.1.1)
  // and –OR alkoxy (N-methoxymethanamine); H2N–O–R is an O-substituted
  // hydroxylamine (O-methylhydroxylamine); on a ring N, –OH is the suffix -ol
  // (piperidin-1-ol) and –OR alkoxy (1-methoxypiperidine)
  for (let i = 0; i < n; i++) {
    if (el(i) !== 'O' || at[i].charge || inRing(i)) continue;
    for (const x of at[i].nb) {
      const N = x.to;
      if (el(N) !== 'N' || role[N] === 'nitroN' || role[N] === 'nitrosoN') continue;
      if (x.o !== 1) continue;
      if (role[N] === 'hydN') {
        if (at[N].nb.some((y) => y.o !== 1) || at[N].nb.filter((y) => el(y.to) === 'O').length !== 1) refuse('该氮链上的含氧组合暂不支持');
        if (at[i].h === 1 && at[i].nb.length === 1) role[i] = 'nOH';
        continue;
      }
      if (inRing(N)) continue;
      // (=N–O: oximes, with the imines)
      if (at[N].nb.some((y) => y.o === 2)) continue;
      const others = at[N].nb.filter((y) => y.to !== i);
      if (others.some((y) => el(y.to) === 'O')) refuse('含连有两个氧原子的氮（如 N,O-二取代以外的羟胺衍生物），当前命名规则暂不支持');
      if (at[i].h === 1 && at[i].nb.length === 1) {
        if (!others.length) refuse('羟胺本身（不含碳）不命名');
        role[i] = 'nOH';
      } else if (at[i].nb.length === 2 && !others.length) {
        // H2N–O–R
        if (at[N].h !== 2) refuse('含无法识别的羟胺结构');
        role[N] = 'hxN';
        grp.hydroxylamine.push({ n: N, o: i, r: at[i].nb.find((y) => y.to !== N).to });
      }
    }
  }
  // O–O bonds outside rings: R–O–O–R′ (peroxides, the prefix R-peroxy –
  // P-63.3.1), R–O–OH (hydroperoxides, the suffix peroxol – P-63.4); on an
  // acyl carbon peroxy acids and their esters (P-65.1.4), with the carbonyls
  // below
  const acylC = (c) => el(c) === 'C' && !inRing(c) && at[c].nb.some((y) => y.o === 2 && el(y.to) === 'O');
  for (let i = 0; i < n; i++) {
    if (el(i) !== 'O' || at[i].charge || inRing(i)) continue;
    const oo = at[i].nb.filter((x) => el(x.to) === 'O');
    if (!oo.length) continue;
    if (oo.length > 1 || oo[0].o !== 1 || at[oo[0].to].nb.some((y) => el(y.to) === 'O' && y.to !== i)) refuse('含三个以上氧原子相连的链（如三氧烷），当前命名规则暂不支持');
    if (at[i].nb.length > 2) refuse('含无法识别的过氧结构');
    if (role[i]) continue;
    const j = oo[0].to;
    const wI = at[i].nb.find((y) => y.to !== j)?.to, wJ = at[j].nb.find((y) => y.to !== i)?.to;
    if (wI == null && wJ == null) refuse('含过氧化氢结构');
    for (const w of [wI, wJ]) if (w != null && !(el(w) === 'C' || el(w) === 'Si' || ringN(w))) refuse('含连在氮、硫等杂原子上的过氧基，当前命名规则暂不支持');
    if ((wI != null && acylC(wI)) || (wJ != null && acylC(wJ))) continue; // (peroxy acids, esters, anhydrides)
    if (wI == null || wJ == null) {
      const [oh, o] = wI == null ? [i, j] : [j, i];
      role[o] = 'ooL'; role[oh] = 'ooH';
      grp.hydroperoxide.push({ o, oh, anchor: at[o].nb.find((y) => y.to !== oh).to });
    } else { role[i] = 'perO'; role[j] = 'perO'; }
  }
  for (let s = 0; s < n; s++) {
    if (el(s) !== 'S' || role[s] === 'chalcogenEnd' || inRing(s) || fs[s] === 'ss' || fs[s] === 'thiolate' || fs[s] === 'pS') continue;
    const a = at[s];
    if (a.nb.length === 1 && a.nb[0].o === 2 && el(a.nb[0].to) === 'C') continue; // (C=S: thione, thiourea, isothiocyanate)
    if(acylSulfilimines.has(s)){fs[s]='sulfilimine';continue;}
    const v = val(a);
    const dO = a.nb.filter((x) => x.o === 2 && el(x.to) === 'O');
    const single = a.nb.filter((x) => x.o === 1);
    if (a.nb.some((x) => x.o === 2 && el(x.to) !== 'O')) refuse('含 C=S、S=N 以外不支持的硫双键结构');
    for (const x of dO) role[x.to] = 'sO';
    const sC = single.filter((x) => el(x.to) === 'C').map((x) => x.to);
    const sRN = single.filter((x) => ringN(x.to)).map((x) => x.to);
    const sN = single.filter((x) => el(x.to) === 'N' && !ringN(x.to)).map((x) => x.to);
    const sO = single.filter((x) => el(x.to) === 'O').map((x) => x.to);
    const sX = single.filter((x) => HALO[el(x.to)]).map((x) => x.to);
    const sS = single.filter((x) => el(x.to) === 'S').map((x) => x.to);
    if (sS.length) refuse('含二硫键或多硫链（S–S），当前命名规则暂不支持');
    if (v === 2) {
      const sSi = single.filter((x) => el(x.to) === 'Si').map((x) => x.to);
      if (sSi.length && !sN.length && !sRN.length && !sO.length && !sX.length) {
        if (a.h === 1 && sSi.length + sC.length === 1) { fs[s] = 'thiol'; grp.thiol.push(s); continue; }
        if (!a.h && sSi.length + sC.length === 2) { fs[s] = 'sulfide'; continue; }
      }
      if (sO.length === 1 && sC.length === 1 && !sN.length && !sRN.length && at[sO[0]].nb.length === 1 && at[sO[0]].h === 1) {
        const o = sO[0]; fs[s] = 'sothiol'; role[o] = 'sOH'; grp.sothiol.push({ o: s, oh: o, anchor: sC[0] }); continue;
      }
      if (sC.length === 1 && sO.length + sN.length === 1 && !sRN.length && single.length === 2 && !a.h) {
        const x = (sO[0] ?? sN[0]), X = at[x];
        if (!X.charge && X.nb.every((y) => y.o === 1 && (y.to === s || el(y.to) === 'C'))) {
          fs[s] = 'sfen'; role[x] = 'sfenLigand'; grp.sfen.push({ s, c: sC[0], x }); continue;
        }
      }
      if (sN.length || sO.length || sRN.length) refuse('该二价硫的 S–N、S–O 组合暂不支持');
      if (a.h === 1 && sC.length === 1) { fs[s] = 'thiol'; grp.thiol.push(s); }
      else if (sC.length === 2) fs[s] = 'sulfide';
      else refuse('含无法识别的硫原子');
      continue;
    }
    if (v === 4) {
      // N in a saturated ring stays part of that parent, as in its
      // sulfonyl analogue. The substituent retains the S descriptor.
      const ringAmine=sRN.length===1&&sC.length===1&&dO.length===1&&
        !at[sRN[0]].charge&&!at[sRN[0]].h&&at[sRN[0]].nb.length===3&&
        at[sRN[0]].nb.every(x=>x.o===1&&(x.to===s||el(x.to)==='C'));
      if ((sC.length === 2 || ringAmine) && single.length === 2) { fs[s] = 'sulfoxide'; continue; }
      if (dO.length !== 1 || sC.length !== 1 || single.length !== 2) refuse('该亚磺酰中心的组合暂不支持');
      const c = sC[0];
      if (sO.length === 1) {
        const o = sO[0], O = at[o];
        if (O.charge===-1 && !O.h && O.nb.length===1) {
          fs[s]='sulfinate'; role[o]='sOminus'; grp.sulfinate.push({s,c}); continue;
        }
        if (O.charge) refuse('亚磺酸酯/酸的此电荷组合暂不支持');
        if (O.h === 1 && O.nb.length === 1) { fs[s] = 'sfinacid'; role[o] = 'sOH'; grp.sfinacid.push({ s, c }); continue; }
        const r = O.nb.find((x) => x.to !== s)?.to;
        if (O.h || O.nb.length !== 2 || r == null || el(r) !== 'C') refuse('亚磺酸酯的氧上连接暂不支持');
        fs[s] = 'sfinester'; role[o] = 'sesterO'; grp.sfinester.push({ s, c, o, r }); continue;
      }
      if (sN.length === 1 && !at[sN[0]].charge && role[sN[0]] !== 'hydN') { fs[s] = 'sfinamide'; grp.sfinamide.push({ s, c, n: sN[0] }); continue; }
      refuse('该亚磺酰中心的连接组合暂不支持');
    }
    // S(=O)2: on one carbon or ring nitrogen (the anchor), with one more
    if (sC.length + sRN.length === 2 && !sN.length && !sO.length && !sX.length) { fs[s] = 'sulfone'; continue; }
    const anchors = [...sC, ...sRN];
    if (!anchors.length && dO.length === 2 && single.length === 2 && sN.length && sN.length + sO.length === 2) {
      if (sN.some((n) => inRing(n) || at[n].charge || at[n].nb.some((x) => x.to !== s && (x.o !== 1 || el(x.to) !== 'C')))) refuse('该硫酰胺的氮上连接暂不支持');
      if (sN.length === 2) { fs[s] = 'sfadiamide'; for (const n of sN) role[n] = 'sfamideN'; grp.sfadiamide.push({ s, ns: sN }); continue; }
      const o = sO[0], O = at[o], r = O.nb.find((x) => x.to !== s)?.to;
      const ionic=r==null && O.charge===-1 && !O.h && O.nb.length===1;
      if (!ionic&&(O.charge || (r == null ? O.h !== 1 || O.nb.length !== 1 : O.h || O.nb.length !== 2 || el(r) !== 'C'))) refuse('该氨基替硫酸的氧上连接暂不支持');
      const kind = r == null ? 'sfaacid' : 'sfaester';
      fs[s] = kind; role[o] = 'sfamideO'; role[sN[0]] = 'sfamideN'; grp[kind].push({ s, n: sN[0], o, r, ionic }); continue;
    }
    if (!anchors.length && dO.length === 2 && sO.length === 2 && single.length === 2) {
      const ligands = sO.map((o) => ({ o, r: at[o].nb.find((x) => x.to !== s)?.to }));
      const oximino=l=>el(l.r)==='N'&&!at[l.r].charge&&!at[l.r].h&&!inRing(l.r)&&
        at[l.r].nb.length===2&&at[l.r].nb.some(x=>x.o===2&&el(x.to)==='C');
      const hydroxamate=l=>el(l.r)==='N'&&!at[l.r].charge&&!at[l.r].h&&at[l.r].nb.length===3&&
        at[l.r].nb.every(x=>x.o===1&&(x.to===l.o||el(x.to)==='C'))&&at[l.r].nb.some(x=>el(x.to)==='C'&&at[x.to].nb.some(y=>y.o===2&&el(y.to)==='O'));
      for(const l of ligands){
        const a=at[l.o];
        if(l.r==null){
          if(a.nb.length!==1||!(a.h===1&&!a.charge||a.charge===-1&&!a.h))refuse('该硫酸酯中心的连接暂不支持');
        }else if(a.h||a.charge||a.nb.length!==2||a.nb.some(x=>x.o!==1)||el(l.r)!=='C'&&!oximino(l)&&!hydroxamate(l))
          refuse('该硫酸酯中心的连接暂不支持');
      }
      fs[s] = 'sulfate';
      for(const l of ligands) role[l.o] = 'sulfateO';
      grp.sulfate.push({s,ligands,ionic:ligands.some(l=>at[l.o].charge===-1)}); continue;
    }
    if (anchors.length !== 1) refuse('含硫酸酯、磺酰二胺等硫原子上有两个杂原子的结构，当前命名规则暂不支持');
    const c = anchors[0];
    if (sO.length === 1 && !sN.length && !sX.length) {
      const o = sO[0];
      if (at[o].h === 1 && at[o].nb.length === 1) { fs[s] = 'sacid'; role[o] = 'sOH'; grp.sacid.push({ s, c }); }
      else if (at[o].charge === -1) { fs[s] = 'sulfonate'; role[o] = 'sOminus'; grp.sulfonate.push({ s, c }); }
      else {
        const r = at[o].nb.find((x) => x.to !== s)?.to;
        if (r == null || el(r) !== 'C') refuse('含磺酸酐或 S–O–杂原子结构，当前命名规则暂不支持');
        fs[s] = 'sester'; role[o] = 'sesterO'; grp.sester.push({ s, o, r, c });
      }
    } else if (sN.length === 1 && !sO.length && !sX.length && role[sN[0]] === 'hydN') {
      // a sulfonohydrazide R–SO2–NH–NH2 (P-66.3: 4-methylbenzene-1-
      // sulfonohydrazide; 磺酰肼)
      const ch = at[sN[0]].nb.filter((y) => role[y.to] === 'hydN');
      if (ch.length !== 1 || ch[0].o !== 1 || at[ch[0].to].nb.some((y) => role[y.to] === 'hydN' && y.to !== sN[0])) refuse('含连在偶氮或多氮链上的磺酰基，当前命名规则暂不支持');
      fs[s] = 'shydrazide'; grp.shydrazide.push({ s, n: sN[0], n2: ch[0].to, c });
    } else if (sN.length === 1 && !sO.length && !sX.length) { fs[s] = 'samide'; grp.samide.push({ s, n: sN[0], c }); }
    else if (sX.length === 1 && !sO.length && !sN.length) { fs[s] = 'shalide'; grp.shalide.push({ s, x: sX[0], c }); }
    else refuse('含无法识别的磺酰基结构');
  }
  // F04 adds only finite combinations of one or two external sulfur
  // functional centres. Do not silently generalize its new suffix families
  // to arbitrary S networks, or revoke existing multi-sulfide/sulfone/
  // sulfonic-acid capabilities that do not use any new family.
  const addedSulfur = new Set(['sothiol', 'sfen', 'sfinacid', 'sfinester', 'sfinamide', 'sfaacid', 'sfaester', 'sfadiamide', 'sulfate']);
  const sf=fs.filter(f=>f && f!=='pS' && f!=='ringOxide');
  // An additional pendant O–SO3H/O–SO3⁻ is confined to one ligand
  // and cannot link two sulfur units or two alcohol fragments.
  const pendant=grp.sulfate.filter(g=>g.ligands.filter(l=>l.r!=null).length===1).length;
  if(sf.some(f=>addedSulfur.has(f)) && (sf.length-pendant>2 || sf.length>8))
    refuse('该组合的环外含硫功能中心过多');
  for (let i = 0; i < n; i++) if (el(i) === 'S' && inRing(i) && val(at[i]) !== 2) {
    const rs=rings[ringOf[i]],oxide=ringOxide(i,at,RS,rs);
    if(!oxide||rs.oxides?.length>=2)refuse('该高价硫环的组合暂不支持');
    if (G.cipA.has(i) && !(['mono','fused'].includes(rs.kind) && oxide.oxygens.length === 1 &&
        ['R','S'].includes(G.cipA.get(i)))) refuse('该高价环中心的指定构型映射暂不支持');
    (rs.oxides??=[]).push(oxide);fs[i]='ringOxide';for(const o of oxide.oxygens)role[o]='ringOxideO';
  }
  // bonds between heteroatoms: within a ring; nitro; the sulfonyl family
  // (S–O, S–N, S–X); the N–O of an oxime (checked with the imines below)
  for (let i = 0; i < n; i++) for (const x of at[i].nb) {
    const j = x.to;
    if (el(i) === 'C' || el(j) === 'C' || HALO[el(i)] || HALO[el(j)]) continue;
    // (phosphorus, boron: P/B–O, P=O, P=S, P/B–N single – sorted out above;
    // ring bonds)
    if (['P', 'B'].includes(el(i)) || ['P', 'B'].includes(el(j))) {
      if (inRing(i) && inRing(j) && (ringBond.has(bk(i, j)) || x.o === 1)) continue; // (a ring bond; two rings joined: 2,2′-bi(1,3,2-dioxaborinane))
      const o2 = ['P', 'B'].includes(el(i)) ? j : i;
      if ((x.o === 1 && ['O', 'N'].includes(el(o2))) || (x.o === 2 && (role[o2] === 'pOx' || role[o2] === 'ringOxideO' || fs[o2] === 'pS'))) continue;
      refuse('含 P–P、P–S、B–B 等键，当前命名规则暂不支持');
    }
    // (silicon: Si–O, Si–N, Si–Si single bonds – silyl ethers, silanols,
    // silanamines, polysilanes; Si=X is not named)
    if (el(i) === 'Si' || el(j) === 'Si') {
      if (inRing(i) && inRing(j) && ringBond.has(bk(i, j))) continue;
      if (x.o !== 1) refuse('含 Si=X 双键，当前命名规则暂不支持');
      const s = el(i) === 'S' ? i : el(j) === 'S' ? j : null;
      if (s != null && (at.filter((a) => a.el === 'Si').length > 2 || at[s].nb.some((y) => el(y.to) === 'S')))
        refuse('硅硫组合只支持至多两个硅，不含连续硫链');
      continue;
    }
    if (special.has(i)&&special.has(j))continue;
    if (role[i] === 'nitroN' || role[j] === 'nitroN' || role[i] === 'nitrosoN' || role[j] === 'nitrosoN') continue;
    // N–OH on an acyclic amide-type N (N-hydroxyacetamide, P-65.1.3.4):
    // hydroxy on that N
    {
      const [nI, oI] = el(i) === 'N' ? [i, j] : [j, i];
      const N = at[nI], O = at[oI];
      if (el(nI) === 'N' && el(oI) === 'O' && x.o === 1 && O.h === 1 && O.nb.length === 1 && !N.charge && !inRing(nI) && N.nb.every((y) => y.o === 1)
        && N.nb.some((y) => el(y.to) === 'C' && at[y.to].nb.some((z) => z.o === 2 && el(z.to) === 'O'))) { role[oI] = 'nOH'; continue; }
    }
    if (inRing(i) && inRing(j) && ringBond.has(bk(i, j))) continue;
    // N–N between two different ring systems is an exocyclic bond.
    // Each neutral three-coordinate N retains its two ring neighbours.
    if(!legacyConnections&&x.o===1&&ringN(i)&&ringN(j)&&ringOf[i]!==ringOf[j]&&
       [i,j].every(u=>!at[u].charge&&!at[u].h&&at[u].nb.length===3&&
          at[u].nb.every(b=>b.o===1)&&at[u].nb.filter(b=>ringBond.has(bk(u,b.to))).length===2))continue;
    // (nitrogen and sulfur chains, and what hangs on a ring N by N–N)
    if (role[i] === 'hydN' && (role[j] === 'hydN' || ringN(j))) continue;
    if (role[j] === 'hydN' && ringN(i)) continue;
    if (fs[i] === 'ss' && fs[j] === 'ss') continue;
    // (an exocyclic N on a ring N: piperidin-1-amine, N-(piperidin-1-yl)-
    // acetamide, N-(propan-2-ylidene)piperidin-1-amine)
    if (x.o === 1 && ((ringN(i) && el(j) === 'N' && !inRing(j)) || (ringN(j) && el(i) === 'N' && !inRing(i)))) continue;
    // (N–O: N-hydroxy and N-alkoxy amines and amides, ring N-ols and ethers,
    // O-substituted hydroxylamines – sorted out above)
    if (x.o === 1 && ((el(i) === 'N' && el(j) === 'O') || (el(i) === 'O' && el(j) === 'N'))) continue;
    // (O–O: peroxides, hydroperoxides, peroxy acids and esters)
    if (x.o === 1 && el(i) === 'O' && el(j) === 'O') continue;
    if ((el(i) === 'S' && fs[i]) || (el(j) === 'S' && fs[j])) continue;
    if (el(i) === 'N' && el(j) === 'O' && x.o === 1 && at[i].nb.some((y) => y.o === 2 && el(y.to) === 'C') && !inRing(i)) continue;
    if (el(i) === 'O' && el(j) === 'N' && x.o === 1 && at[j].nb.some((y) => y.o === 2 && el(y.to) === 'C') && !inRing(j)) continue;
    refuse('含 N–N、N–O、O–O 等杂原子之间的键（如肼、腙、羟胺、过氧化物、偶氮、N-氨基或 N-羟基杂环），当前命名规则暂不支持');
  }
  // Freeze graph-derived nitrogen-chain membership. Carbonyl/imidic group
  // recognition below may refine role[], but must not erase a fact needed
  // by a later carbon simply because its atom index comes later.
  const hydN = new Set(role.flatMap((r, i) => r === 'hydN' ? [i] : []));
  // carbons: what each one is
  const carbonylO = (c) => at[c].nb.find((x) => el(x.to) === 'O' && x.o === 2 && !inRing(x.to))?.to;
  for (let c = 0; c < n; c++) {
    if (el(c) !== 'C') continue;
    const nb = at[c].nb;
    const dbl = nb.filter((x) => x.o === 2);
    if(role[c]==='chalcogenBranch'){fc[c]='chalcogenBranch';continue;}
    if(role[c]==='isocyanoC')continue;
    const dO = dbl.filter((x) => el(x.to) === 'O');
    const dS = dbl.filter((x) => el(x.to) === 'S');
    const heavy=dbl.find(x=>el(x.to)==='Se'||el(x.to)==='Te');
    if (heavy) {
      if (nb.length===2 && el(heavy.to)==='Se') {
        const n=nb.find(x=>x.o===2&&el(x.to)==='N')?.to;
        if(n!=null && !at[n].charge && !at[n].h && at[n].nb.length===2 && !inRing(n) &&
          at[n].nb.some(x=>x.o===1 && el(x.to)==='C')){
          fc[c]='iso'; role[n]='isoNSe'; role[heavy.to]='iso';continue;
        }
      }
      if (nb.some(x=>x!==heavy && (x.o!==1||el(x.to)!=='C')))
        refuse('该硒代或碲代羰基的连接方式尚未覆盖');
      const kind=el(heavy.to)==='Se'?(at[c].h?'selenal':'selone'):(at[c].h?'tellural':'tellone');
      fc[c]=kind; role[heavy.to]='heavyChalcogen'; grp[kind].push(c);
      continue;
    }
    const dN = dbl.filter((x) => el(x.to) === 'N' && role[x.to]!=='diazo' && !(inRing(c) && inRing(x.to) && ringBond.has(bk(c, x.to))));
    const tN = nb.filter((x) => el(x.to) === 'N' && x.o === 3);
    // isocyanate / isothiocyanate: R–N=C=O, R–N=C=S (prefix only)
    if (dN.length === 1 && (dO.length === 1 || dS.length === 1) && nb.length === 2) {
      const nn = dN[0].to, x = (dO[0] || dS[0]).to;
      if (at[nn].nb.length !== 2 || inRing(nn)) refuse('含无法识别的累积双键结构');
      fc[c] = 'iso'; role[nn] = dO.length ? 'isoN' : 'isoNS'; role[x] = 'iso';
      continue;
    }
    if (dO.length + dS.length + dN.length > 1) refuse('含 O=C=O、C=C=O（烯酮）等累积双键结构，当前命名规则暂不支持');
    if ((dO.length || dS.length || dN.length) && nb.some((x) => el(x.to) === 'C' && x.o >= 2)) {
      // P-64.2.2.4: a ketene is named as an unsaturated ketone. The
      // thione and imine analogues use their normal suffix/ownership paths.
      // Exocyclic ring atoms and longer cumulenes need different rules.
      const alpha = nb.find((x) => el(x.to) === 'C' && x.o === 2)?.to;
      const unsupportedN = dN.some(({ to }) => inRing(to) || at[to].charge || at[to].nb.some((x) =>
        x.to !== c && (x.o !== 1 || el(x.to) !== 'C')));
      if (alpha == null || unsupportedN || inRing(alpha) || at[alpha].nb.some((x) =>
        x.to !== c && (x.o !== 1 || !(el(x.to) === 'C' || HALO[el(x.to)]))))
        refuse('含烯酮、烯亚胺等累积双键结构（C=C=O、C=C=N），当前命名规则暂不支持');
      if (G.cipA.has(c) || nb.some((x) => G.cipA.has(x.to) || G.cipB.has(bk(c, x.to))))
        refuse('该累积双键中心标注的立体构型暂不能命名');
    }
    const hetero = nb.filter((x) => x.o === 1 && el(x.to) !== 'C').map((x) => x.to);
    if ((dO.length || dS.length || dN.length || tN.length) && nb.some((x) => role[x.to] === 'nitroN' || role[x.to] === 'nitrosoN')) refuse('含连在羰基或氰基碳上的硝基、亚硝基，当前命名规则暂不支持');
    if (tN.length) {
      if(hetero.length===1&&['Se','Te'].includes(el(hetero[0]))&&!inRing(hetero[0])) {
        const e=hetero[0];
        if(at[e].nb.length!==2||at[e].charge||at[tN[0].to].charge)refuse('该硒氰酸酯或碲氰酸酯的连接方式尚未覆盖');
        fc[c]='iso';role[e]='cyanatoX';role[tN[0].to]='nitrileN';continue;
      }
      if(role[tN[0].to]==='nitrileOxideN'){
        fc[c]='nitrileOxide';grp.nitrileOxide.push(c);continue;
      }
      // (on a nitrogen chain: phenyldiazenecarbonitrile, P-68.3.1.3)
      if (hetero.length === 1 && ['N', 'O', 'S'].includes(el(hetero[0])) && !hydN.has(hetero[0]) && !inRing(c)) {
        const x = hetero[0], X = at[x];
        if (X.charge || inRing(x)) refuse('该氰酸衍生物的电荷或环连接暂不支持');
        if (el(x) === 'N') {
          if (X.nb.some((y) => y.to !== c && (y.o !== 1 || el(y.to) !== 'C'))) refuse('该氰胺的氮上连接暂不支持');
          fc[c] = 'cester'; role[x] = 'amideN'; role[tN[0].to] = 'nitrileN'; grp.cester.push({ c, kind: 'cyanamide', n: x }); continue;
        }
        const r = X.nb.find((y) => y.to !== c)?.to;
        if (X.h || X.nb.length !== 2 || r == null || el(r) !== 'C') refuse('该氰酸酯的连接暂不支持');
        fc[c] = 'cester'; role[x] = 'cesterO'; role[tN[0].to] = 'nitrileN'; grp.cester.push({ c, kind: el(x) === 'O' ? 'cyanate' : 'thiocyanate', o: x, r }); continue;
      }
      if (hetero.length === 1 && HALO[el(hetero[0])]) refuse('含卤化氰，当前命名规则暂不支持');
      if (hetero.length && !(hetero.length === 1 && hydN.has(hetero[0]))) refuse('该氰酸衍生物的组合暂不支持');
      if (at[c].h) refuse('氰化氢当前规则暂不命名');
      fc[c] = 'nitrile'; role[tN[0].to] = 'nitrileN'; grp.nitrile.push(c);
      continue;
    }
    // CCS 2017 p. 223. In piperidine-1-carbodithioic acid, the
    // ring N belongs to the parent, as in the oxygen analogue. Do
    // not count it a second time as a substituent of the acid carbon.
    if ((dS.length || dO.length) && !inRing(c) && hetero.length===2 && hetero.some(ringN)) {
      const x=hetero.find(i=>el(i)==='S'||dS.length&&el(i)==='O');
      if (x!=null && !at[x].charge && at[x].nb.length===1 && at[x].h===1) {
        const kind=dO.length?'thioSacid':el(x)==='S'?'dithioacid':'thioOacid';
        fc[c]=kind;
        if (dO.length) role[dO[0].to]='co';
        else role[dS[0].to]='thioS';
        role[x]=dO.length?'acidSH':'acidOH';
        grp[kind].push(c);
        continue;
      }
    }
    if (dS.length) {
      if (!inRing(c) && hetero.length === 2 && hetero.every((x) => ['O', 'S'].includes(el(x)))) {
        const ligands = hetero.map((x) => ({ atom: x, element: el(x), r: at[x].nb.find((y) => y.to !== c)?.to }));
        if (ligands.some((l) => at[l.atom].h || at[l.atom].charge || at[l.atom].nb.length !== 2 || l.r == null || el(l.r) !== 'C')) refuse('该硫代碳酸衍生物的连接暂不支持');
        fc[c] = 'cester'; role[dS[0].to] = 'thioS'; for (const l of ligands) role[l.atom] = 'cesterO';
        grp.cester.push({ c, kind: 'chalcogen-carbonate', doubleElement: 'S', ligands }); continue;
      }
      if (!inRing(c) && hetero.length === 1 && ['O', 'S'].includes(el(hetero[0]))) {
        const x = hetero[0], X = at[x], kind = el(x) === 'S' ? 'dithioacid' : 'thioOacid';
        if (X.charge) refuse('该硫代羧酸盐的组合暂不支持');
        if (X.h === 1 && X.nb.length === 1) { fc[c] = kind; role[dS[0].to] = 'thioS'; role[x] = 'acidOH'; grp[kind].push(c); continue; }
        const r = X.nb.find((y) => y.to !== c)?.to;
        if (X.h || X.nb.length !== 2 || r == null || el(r) !== 'C') refuse('该硫代酸酯的连接暂不支持');
        fc[c] = 'ester'; role[dS[0].to] = 'thioS'; role[x] = 'esterO'; grp.ester.push({ c, o: x, r, thio: el(x) === 'S', thiono: true }); continue;
      }
      // C=S: a thione (ring or chain), or thiourea; thioamides, thioesters
      // and thioacids are later
      const sAt = dS[0].to;
      if (inRing(sAt)) refuse('环中的 C=S 结构无法识别');
      // (on a nitrogen chain: hydrazinecarbothioamide, P-68.3.1.2.4 – a
      // thioamide whose carbon hangs on the chain)
      const hz = hetero.filter((x) => hydN.has(x));
      if (hz.length) {
        const am = hetero.filter((x) => !hydN.has(x));
        if(hz.length===1&&!am.length&&!inRing(c)){
          const h=hz[0],chain=at[h].nb.filter(y=>hydN.has(y.to));
          if(chain.length!==1||chain[0].o!==1||at[chain[0].to].nb.some(y=>hydN.has(y.to)&&y.to!==h))refuse('该硫代酰肼的氮链暂不支持');
          grp.hydrazide.push({c,n:h,n2:chain[0].to,thio:true});fc[c]='hydrazide';role[sAt]='thioS';continue;
        }
        if (hz.length === 2 && !am.length && !inRing(c)) {
          // This new carbonic dihydrazide path is bounded to two related
          // carbonyl centres. Do not restrict the older independent
          // tri-/tetra-acyl derivatives of an ordinary hydrazine parent.
          const centres = at.filter((a) => a.el === 'C' && a.nb.some((x) => x.o === 2 && ['O', 'S'].includes(el(x.to))) && a.nb.some((x) => x.o === 1 && hydN.has(x.to))).length;
          if (centres > 2) refuse('该碳酰二肼网络超过两个相关羰基中心，暂不支持');
          for (const h of hz) {
            const chain = at[h].nb.filter((y) => hydN.has(y.to));
            if (chain.length !== 1 || chain[0].o !== 1 || at[chain[0].to].nb.some((y) => hydN.has(y.to) && y.to !== h)) refuse('该硫代碳酰肼的氮链暂不支持');
            grp.hydrazide.push({ c, n: h, n2: chain[0].to, thio: true });
          }
          fc[c] = 'hydrazide'; role[sAt] = 'thioS'; continue;
        }
        if (hz.length !== 1 || am.length !== 1 || el(am[0]) !== 'N' || inRing(am[0]) || inRing(c)) refuse('含硫代酰肼等连在肼上的硫代羰基，当前命名规则暂不支持');
        fc[c] = 'thioamide'; role[sAt] = 'thioS'; grp.thioamide.push({ c, n: am[0], x: sAt });
        continue;
      }
      const hN = hetero.filter((x) => el(x) === 'N' && !ringN(x));
      // a thioamide R–C(=S)–N (P-66.1.4); thioesters and thioacids are later
      if (hetero.length === 1 && hN.length === 1 && !inRing(c)) { fc[c] = 'thioamide'; role[sAt] = 'thioS'; grp.thioamide.push({ c, n: hN[0], x: sAt }); continue; }
      if (hetero.length === 2 && hN.length === 2 && !inRing(c)) { fc[c] = 'urea'; role[sAt] = 'ureaS'; grp.urea.push({ c, n1: hN[0], n2: hN[1], S: true }); continue; }
      if (hetero.some((x) => !(ringN(x) || (inRing(c) && inRing(x))))) refuse('含硫代酰胺、硫代酸及其酯等 C=S 衍生物，当前命名规则暂不支持');
      if(at[c].h && !hetero.length) {
        fc[c]='thial'; role[sAt]='thialS'; grp.thial.push(c); continue;
      }
      fc[c] = 'thione'; role[sAt] = 'thioneS'; grp.thione.push(c);
      continue;
    }
    if (dN.length) {
      // C=N outside a ring: imine (N–H, N–C) or oxime (N–O–H, N–O–C)
      const nn = dN[0].to;
      // (=N–N: a hydrazone or azine – an ylidene on the nitrogen chain,
      // propylidenehydrazine, P-68.3.1.2.2; =N–N< on a ring N: an ylidene on
      // the amine of that ring, N-(propan-2-ylidene)piperidin-1-amine)
      // An amidrazone retains the double-bond and hydrogen placement drawn.
      // P-66.4.2.1: the two tautomers have distinct suffixes.
      if (!inRing(c) && !inRing(nn) && hetero.length === 1 && el(hetero[0]) === 'N' && !inRing(hetero[0]) && (hydN.has(nn) || hydN.has(hetero[0]))) {
        const sn = hetero[0], hn = hydN.has(nn) ? nn : sn;
        const link = at[hn].nb.filter((x) => x.to !== c && el(x.to) === 'N');
        if (link.length !== 1 || link[0].o !== 1 || at[link[0].to].nb.some((y) => y.to !== hn && (y.o !== 1 || el(y.to) !== 'C'))) refuse('该脒腙末端氮的取代组合暂不支持');
        if ([nn, sn, link[0].to].some((x) => at[x].charge)) refuse('该脒腙的电荷组合暂不支持');
        const kind = hn === nn ? 'hydrazonamide' : 'imidohydrazide';
        fc[c] = kind; role[nn] = 'amidineN'; role[sn] = 'amidineN'; role[link[0].to] = 'amidineTerminalN';
        grp[kind].push({ c, n: sn, nd: nn, terminal: link[0].to });
        continue;
      }
      if (hydN.has(nn) || at[nn].nb.some((x) => x.to !== c && ringN(x.to))) {
        // A cyclic acetal carbon doubly attached to -N-N(ring) is
        // named from the separate ring; both heteroatoms belong to it.
        const diox=hetero.length===2&&inRing(c)&&!hydN.has(nn)&&
          hetero.every(x=>inRing(x)&&['O','S'].includes(el(x))&&at[x].nb.length===2&&at[x].nb.every(y=>y.o===1&&inRing(y.to)));
        if ((hetero.length&&!diox) || inRing(nn)) refuse('含脒腙、甲臜等 C=N–N 衍生物，当前命名规则暂不支持');
        continue;
      }
      // Acyclic =NH2+ attached to an amidine or guanidine carbon
      // in an internal salt or protonated amino acid/ester. CCS 2017 pp.266–267 and
      // P-73.6: azanium + ylidene. No neutralisation or proton moves.
      if(!inRing(c)&&at[nn].charge===1&&at[nn].h===2&&at[nn].nb.length===1&&
         hetero.length&&hetero.every(x=>el(x)==='N'&&!at[x].charge&&!inRing(x)&&
            at[x].nb.every(y=>y.o===1&&el(y.to)==='C'))&&amidiniumPrefix(at)){
        role[nn]='azaniumylideneN';continue;
      }
      // guanidine (H2N)2C=NH and its hydrocarbyl (and N-acyl) derivatives
      // (P-66.4.1.2.1); amidines, imidic esters and the like later
      if (!inRing(c) && !inRing(nn) && hetero.length === 2 && nb.length === 3 && hetero.every((x) => el(x) === 'N' && !inRing(x))) {
        if (![nn, ...hetero].every(x=>!at[x].charge && at[x].nb.every(y=>y.to===c ||
            y.o===1&&(el(y.to)==='C'||['nitroN','nitrosoN'].includes(role[y.to])))))
          refuse('该胍基氮上的取代方式暂不支持');
        fc[c] = 'guanidine';
        for (const x of [nn, ...hetero]) role[x] = 'guanN';
        grp.guanidine.push({ c, nd: nn, n1: hetero[0], n2: hetero[1] });
        continue;
      }
      if (!inRing(c) && !inRing(nn) && hetero.length === 1 && el(hetero[0]) === 'N' && !inRing(hetero[0])) {
        const sn = hetero[0];
        if ([nn, sn].some(x=>at[x].charge || at[x].nb.some(y=>y.to!==c &&
          (y.o!==1||el(y.to)!=='C'&&role[y.to]!=='nitroN')))) refuse('该脒的氮上连接组合暂不支持');
        if (grp.amidine.length >= 2) refuse('超过两个脒基暂不支持');
        fc[c] = 'amidine'; role[nn] = 'amidineN'; role[sn] = 'amidineN';
        grp.amidine.push({ c, n: sn, nd: nn });
        continue;
      }
      if (!inRing(c) && !inRing(nn) && hetero.length === 1 && ['O', 'S'].includes(el(hetero[0]))) {
        const o = hetero[0], r = at[o].nb.find((x) => x.to !== c)?.to;
        if (r == null || el(r) !== 'C' || at[o].charge || at[o].h || at[nn].charge ||
            at[nn].nb.some(y=>y.to!==c && (y.o!==1 || el(y.to)!=='C'&&role[y.to]!=='sulfateO')))
          refuse('该亚氨酸酯的连接或电荷组合暂不支持');
        fc[c] = 'iester'; role[nn] = 'imidateN'; role[o] = 'esterO';
        grp.iester.push({ c, o, r, nd: nn, imidate: true, thio: el(o) === 'S' });
        continue;
      }
      if (!inRing(c) && !inRing(nn) && hetero.length === 2 && hetero.filter((x) => ['O','S'].includes(el(x))).length === 1 && hetero.filter((x) => el(x) === 'N').length === 1) {
        const o = hetero.find((x) => ['O','S'].includes(el(x))), sn = hetero.find((x) => el(x) === 'N'), r = at[o].nb.find((x) => x.to !== c)?.to;
        if (r == null || el(r) !== 'C' || at[o].h || at[o].nb.length !== 2 || [o, sn, nn].some((x) => at[x].charge) || [sn, nn].some((n) => at[n].nb.some((y) => y.to !== c && (y.o !== 1 || el(y.to) !== 'C' || inRing(n))))) refuse('该异脲的氮取代或电荷组合暂不支持');
        fc[c] = 'cester'; role[o] = 'cesterO'; role[nn] = 'isoureaN'; role[sn] = 'isoureaN';
        grp.cester.push({ c, kind: 'isourea', o, r, n: sn, nd: nn, thio: el(o)==='S' }); continue;
      }
      if(inRing(c)&&!inRing(nn)&&hetero.length===2&&hetero.every(x=>inRing(x)&&el(x)==='N')&&
          !at[nn].charge&&at[nn].nb.length===2&&at[nn].nb.some(x=>x.o===1&&role[x.to]==='nitroN')){
        // Exocyclic C=N–NO2 on a cyclic guanidine. The N is not a
        // ring atom. Both atoms of C=N stay in the imino descriptor.
        role[nn]='imineN';continue;
      }
      const cyclicImine=inRing(c)&&!inRing(nn)&&!at[nn].charge&&hetero.every(x=>inRing(x)&&!at[x].charge&&['N','O','S'].includes(el(x)));
      if (hetero.length&&!cyclicImine) refuse('该异脲或多中心 C=N 组合暂不支持');
      const others = at[nn].nb.filter((x) => x.to !== c);
      if (inRing(nn)) refuse('环上的 C=N 无法识别');
      // CCS 2017 p.240. A sulfonamide N may carry a divalent substituent:
      // name it as N-ylidene on the parent, or keep C=N as an imino
      // prefix when the principal group is on the opposite side.
      if(!legacyConnections&&!at[nn].charge&&!at[nn].h&&others.length===1&&others[0].o===1&&
         ['samide','sfinamide'].includes(fs[others[0].to])&&
         grp[fs[others[0].to]].some(g=>g.s===others[0].to&&g.n===nn)){
        role[nn]='imineN';continue;
      }
      if (others.some((x) => x.o !== 1 || !(el(x.to) === 'C' || el(x.to) === 'O'))) refuse('含腙、偶氮等 C=N–N 结构，当前命名规则暂不支持');
      const o = others.find((x) => el(x.to) === 'O')?.to;
      if (o != null) {
        const r = at[o].nb.find((x) => x.to !== nn);
        if (r && el(r.to) !== 'C' && role[o]!=='sulfateO') refuse('含无法识别的肟结构');
        role[o] = 'oximeO';
      }
      // (C=N⁺: an iminium, N-methylethaniminium, P-73.1.2)
      if (at[nn].charge === 1) { if (o != null) refuse('含 N-羟基亚铵等正离子，当前命名规则暂不支持'); fc[c] = 'iminium'; role[nn] = 'iminiumN'; grp.iminium.push({ c, n: nn }); continue; }
      fc[c] = 'imine'; role[nn] = 'imineN'; grp.imine.push({ c, n: nn, oxime: o != null });
      continue;
    }
    if (!dO.length) continue;
    // C=O
    const oAt = dO[0].to;
    if (inRing(oAt)) refuse('环中的羰基无法识别');
    role[oAt] = 'co';
    // in a ring: a ketone or pseudoketone (lactone, lactam, cyclic imide,
    // anhydride, carbonate, urea: named on the heterocycle, P-64.3.1)
    if (inRing(c)) { fc[c] = 'ketone'; grp.ketone.push(c); continue; }
    if (hetero.length === 2 && hetero.every((x) => ['O', 'S'].includes(el(x))) && hetero.some((x) => el(x) === 'S')) {
      const ligands = hetero.map((x) => ({ atom: x, element: el(x), r: at[x].nb.find((y) => y.to !== c)?.to }));
      if (ligands.some((l) => at[l.atom].h || at[l.atom].charge || at[l.atom].nb.length !== 2 || l.r == null || el(l.r) !== 'C')) refuse('该硫代碳酸衍生物的连接暂不支持');
      fc[c] = 'cester'; for (const l of ligands) role[l.atom] = 'cesterO';
      grp.cester.push({ c, kind: 'chalcogen-carbonate', doubleElement: 'O', ligands }); continue;
    }
    if (nb.some((x) => el(x.to) === 'S')) {
      // an S-ester R–CO–S–R′ (S-methyl ethanethioate, P-65.6.3.3.7); the
      // sulfur stays a sulfide for the names of its other side ((acetyl-
      // sulfanyl), 4-(methylsulfanyl)-4-oxobutanoic acid). Thioacids, the
      // others with a C–S bond, later
      const sx = nb.filter((x) => el(x.to) === 'S');
      const s1 = sx[0].to;
      const r = at[s1].nb.find((x) => x.to !== c)?.to;
      if (sx.length === 1 && sx[0].o === 1 && hetero.length === 1 && !inRing(s1) && at[s1].h === 1 && at[s1].nb.length === 1) { fc[c] = 'thioSacid'; role[s1] = 'acidSH'; grp.thioSacid.push(c); continue; }
      if (sx.length === 1 && sx[0].o === 1 && hetero.length === 1 && !inRing(s1) && fs[s1] === 'sulfide' && r != null && el(r) === 'C' && !(carbonylO(r) != null && !inRing(r))) {
        fc[c] = 'ester'; role[s1] = 'esterO'; grp.ester.push({ c, o: s1, r, thio: true });
        continue;
      }
      refuse('含硫代酸、硫代酸酐等与硫相连的羰基结构，当前命名规则暂不支持');
    }
    // on a nitrogen chain: R–CO–NH–NH2 is a hydrazide (P-66.3; also on a
    // ring N, piperidine-1-carbohydrazide); HO–CO–, RO–CO–, H2N–CO– on the
    // chain are the -carboxylic acid, -carboxylate, -carboxamide of the chain
    // (hydrazinecarboxylic acid, tert-butyl hydrazinecarboxylate,
    // hydrazinecarboxamide = semicarbazide, diethyl diazenedicarboxylate)
    {
      const hz = hetero.filter((x) => hydN.has(x));
      if (hz.length) {
        if (hz.length > 1) {
          if (hz.length !== 2 || hetero.length !== 2) refuse('该多肼基羰基的连接暂不支持');
          const centres = at.filter((a) => a.el === 'C' && a.nb.some((x) => x.o === 2 && ['O', 'S'].includes(el(x.to))) && a.nb.some((x) => x.o === 1 && hydN.has(x.to))).length;
          if (centres > 2) refuse('该碳酰二肼网络超过两个相关羰基中心，暂不支持');
          for (const h of hz) {
            const chain = at[h].nb.filter((y) => hydN.has(y.to));
            if (chain.length !== 1 || chain[0].o !== 1 || at[chain[0].to].nb.some((y) => hydN.has(y.to) && y.to !== h)) refuse('该碳酰肼的氮链暂不支持');
            grp.hydrazide.push({ c, n: h, n2: chain[0].to });
          }
          fc[c] = 'hydrazide'; continue;
        }
        const h = hz[0];
        const rest = hetero.filter((x) => x !== h);
        const cs0 = nb.filter((x) => el(x.to) === 'C');
        if (!rest.length || (rest.length === 1 && ringN(rest[0]) && !cs0.length)) {
          const chain = at[h].nb.filter((y) => hydN.has(y.to));
          if (chain.length !== 1 || chain[0].o !== 1 || at[chain[0].to].nb.some((y) => hydN.has(y.to) && y.to !== h)) {
            // (HCO– on a diazene or longer chain: diazenedicarbaldehyde)
            if (!rest.length && !cs0.length && at[c].h === 1) { fc[c] = 'aldehyde'; grp.aldehyde.push(c); continue; }
            refuse('含连在偶氮或多氮链上的酰基，当前命名规则暂不支持');
          }
          if (!rest.length && !cs0.length && !at[c].h) refuse('含无法识别的羰基结构');
          fc[c] = 'hydrazide'; grp.hydrazide.push({ c, n: h, n2: chain[0].to });
          continue;
        }
        if (rest.length !== 1 || cs0.length || at[c].h) refuse('含无法识别的羰基结构');
        const y = rest[0];
        if (el(y) === 'O' && !at[y].nb.some((z) => z.to !== c && el(z.to) === 'O')) {
          if (at[y].h === 1) { fc[c] = 'acid'; role[y] = 'acidOH'; grp.acid.push(c); continue; }
          const r = at[y].nb.find((z) => z.to !== c)?.to;
          if (r == null) refuse('该肼甲酸根的连接暂不支持');
          if ((el(r) !== 'C' && el(r) !== 'Si') || (carbonylO(r) != null && !inRing(r))) refuse('含肼甲酸的酸酐或 O-杂原子酯，当前命名规则暂不支持');
          fc[c] = 'ester'; role[y] = 'esterO'; grp.ester.push({ c, o: y, r });
          continue;
        }
        if (el(y) === 'N' && !inRing(y) && !role[y]) { fc[c] = 'amide'; grp.amide.push({ c, n: y }); continue; }
        refuse('含肼基上的其他碳酸衍生物（如酰卤、过氧酸），当前命名规则暂不支持');
      }
    }
    const sO = hetero.filter((x) => el(x) === 'O');
    const sN = hetero.filter((x) => el(x) === 'N' && !ringN(x));
    const sRN = hetero.filter((x) => ringN(x));
    const sX = hetero.filter((x) => HALO[el(x)]);
    const cs = nb.filter((x) => el(x.to) === 'C').map((x) => x.to);
    // on a ring nitrogen (P-66.1.3): with a carbon – a pseudoketone, the
    // "hidden amide" 1-(piperidin-1-yl)ethan-1-one; with H, OH, OR, NR2, a
    // halogen – the -carbaldehyde, -carboxylic acid, -carboxylate,
    // -carboxamide, -carbonyl chloride of that ring (piperidine-1-carboxamide)
    if (sRN.length === 2 || (sRN.length && cs.length)) { fc[c] = 'ketone'; grp.ketone.push(c); continue; }
    if (sO.length + sN.length + sX.length + sRN.length > 2) refuse('含无法识别的羰基结构');
    if (sRN.length === 1 || sO.length + sN.length + sX.length <= 1) {
      // an ordinary acyl carbon (one heteroatom at most, or a ring N with one)
      if (sX.length) { fc[c] = 'halide'; grp.halide.push({ c, x: sX[0] }); continue; }
      if (sO.length) {
        const o = sO[0];
        if (at[o].h === 1) { fc[c] = 'acid'; role[o] = 'acidOH'; grp.acid.push(c); continue; }
        // (a carboxylate: acetate, P-72.2.2.2.1)
        if (at[o].charge === -1) { fc[c] = 'carboxylate'; role[o] = 'cooMinus'; grp.carboxylate.push(c); continue; }
        const r = at[o].nb.find((x) => x.to !== c).to;
        if (el(r) === 'O') {
          // C(=O)–O–OH: a peroxy acid; C(=O)–O–O–R: its ester (tert-butyl
          // benzenecarboperoxoate); diacyl peroxides (peroxyanhydrides) later
          if (at[r].h === 1 && at[r].nb.length === 1) { fc[c] = 'peracid'; role[o] = 'perOL'; role[r] = 'perOH'; grp.peracid.push(c); continue; }
          const r2 = at[r].nb.find((x) => x.to !== o)?.to;
          if (r2 != null && carbonylO(r2) != null && !inRing(r2)) {
            // a diacyl peroxide: a peroxyanhydride (acetic peroxyanhydride,
            // P-65.7.4)
            if (at[r2].nb.some((x) => x.o === 1 && el(x.to) !== 'C' && x.to !== r) || at[c].nb.some((x) => x.o === 1 && el(x.to) !== 'C' && x.to !== o)) refuse('含碳酸衍生物的过氧酸酐，当前命名规则暂不支持');
            role[o] = 'anhO'; role[r] = 'anhO';
            if (!grp.anhydride.some((g) => g.o === r)) grp.anhydride.push({ c1: c, c2: r2, o, oo: r, peroxy: true });
            fc[c] = 'anhydride';
            continue;
          }
          if (r2 == null || !(el(r2) === 'C' || el(r2) === 'Si')) refuse('含无法识别的过氧酯结构，当前命名规则暂不支持');
          fc[c] = 'ester'; role[o] = 'esterO'; role[r] = 'perEsterO'; grp.ester.push({ c, o, oo: r, r: r2, peroxy: true });
          continue;
        }
        // (C(=O)–O–N: on a ring N an ester of that N-ol – 2,5-dioxopyrrolidin-
        // 1-yl acetate; on an acyclic N a pseudoketone with an aminooxy-type
        // prefix – 1-[(dimethylamino)oxy]ethan-1-one, P-65.6.3.4)
        if (el(r) === 'N' && !ringN(r)) {
          // (an O-acyl oxime as well: 1-({[(1E)-1-phenylethylidene]amino}oxy)ethan-1-one)
          if (!cs.length) refuse('含 O-甲酰基羟胺等结构，当前命名规则暂不支持');
          fc[c] = 'ketone'; grp.ketone.push(c);
          continue;
        }
        // (esters of silanols are named as esters: trimethylsilyl acetate,
        // P-65.6.3.1.2)
        if (el(r) !== 'C' && el(r) !== 'Si' && !ringN(r)) refuse('含 C(=O)–O–杂原子结构，当前命名规则暂不支持');
        if (carbonylO(r) != null && !inRing(r)) {
          // an anhydride (acyclic; cyclic ones are ring ketones)
          role[o] = 'anhO';
          if (!grp.anhydride.some((g) => g.o === o)) grp.anhydride.push({ c1: c, c2: r, o });
          fc[c] = 'anhydride';
          continue;
        }
        fc[c] = 'ester'; role[o] = 'esterO'; grp.ester.push({ c, o, r });
        continue;
      }
      if (sN.length) { fc[c] = 'amide'; grp.amide.push({ c, n: sN[0] }); continue; }
      if (at[c].h >= 1) { fc[c] = 'aldehyde'; grp.aldehyde.push(c); continue; }
      fc[c] = 'ketone'; grp.ketone.push(c);
      continue;
    }
    // two heteroatoms on an acyclic C=O: carbonic acid derivatives
    if (sX.length === 1 && sN.length + sO.length === 1 && !sRN.length) {
      const x = sX[0];
      if (sN.length) { fc[c] = 'cester'; grp.cester.push({ c, kind: 'carbamoylhalide', n: sN[0], x }); continue; }
      const o = sO[0], r = at[o].nb.find((y) => y.to !== c)?.to;
      if (r == null || el(r) !== 'C' || at[o].h || at[o].charge) refuse('该卤替碳酸酯的氧上连接暂不支持');
      fc[c] = 'cester'; role[o] = 'cesterO'; grp.cester.push({ c, kind: 'carbonohalidate', o, r, x }); continue;
    }
    if (sX.length) refuse('该含卤碳酸衍生物的组合暂不支持');
    if (sN.length === 2) { fc[c] = 'urea'; grp.urea.push({ c, n1: sN[0], n2: sN[1] }); continue; }
    if (sO.length === 2 || (sO.length === 1 && sN.length === 1)) {
      if (sO.length === 1 && sN.length === 1 && at[sO[0]].h === 1 && at[sO[0]].nb.length === 1) {
        fc[c] = 'cester'; role[sO[0]] = 'acidOH'; grp.cester.push({ c, kind: 'carbamicacid', o: sO[0], n: sN[0] }); continue;
      }
      const rs = sO.map((o) => ({ o, r: at[o].nb.find((x) => x.to !== c)?.to }));
      // Neutral partial ester, R–O–C(=O)–OH. One terminal hydroxyl
      // and one ester bond are both required. A carboxylate, peroxide,
      // anhydride, carbonate salt or isotopic acid needs its own rule.
      if (sO.length === 2 && !sN.length) {
        const acid = rs.find(x => x.r == null && at[x.o].h === 1 && at[x.o].nb.length === 1);
        const arm = rs.find(x => x.r != null && el(x.r) === 'C' && !at[x.o].h && at[x.o].nb.length === 2);
        if (acid && arm && at.every((a,i) => !a.charge && !a.iso && !Object.values(a.hiso||{}).some(Boolean) &&
            (i === oAt || sO.includes(i) || el(i) === 'C' || Object.hasOwn(HALO,el(i))))) {
          fc[c] = 'cester'; role[acid.o] = 'acidOH'; role[arm.o] = 'cesterO';
          grp.cester.push({ c, kind: 'hydrogencarbonate', o: arm.o, r: arm.r }); continue;
        }
      }
      if (rs.some((x) => x.r == null || el(x.r) !== 'C' || at[x.o].h)) refuse('含碳酸、氨基甲酸（未成酯）或其酸酐，当前命名规则暂不支持');
      if (rs.some((x) => carbonylO(x.r) != null && !inRing(x.r))) refuse('含碳酸衍生物的酸酐，当前命名规则暂不支持');
      for (const x of rs) role[x.o] = 'cesterO';
      fc[c] = 'cester';
      grp.cester.push(sN.length ? { c, kind: 'carbamate', o: rs[0].o, r: rs[0].r, n: sN[0] } : { c, kind: 'carbonate', o: rs[0].o, r: rs[0].r, o2: rs[1].o, r2: rs[1].r });
      continue;
    }
    refuse('含无法识别的羰基结构');
  }
  // NC–COOH and its esters and amides: a formic acid carrying a cyano group
  for (let c = 0; c < n; c++) {
    if (['acid', 'ester', 'amide', 'halide'].includes(fc[c]) && at[c].nb.some((x) => fc[x.to] === 'nitrile')) refuse('含氰基甲酸及其酯、酰胺，当前命名规则暂不支持');
  }
  // the other oxygens and nitrogens (those of a ring belong to it)
  for (let i = 0; i < n; i++) {
    if (role[i] || el(i) === 'C' || el(i) === 'S') continue;
    if (inRing(i)) { role[i] = 'ring'; continue; }
    const a = at[i];
    if(a.el==='Se'||a.el==='Te'){
      if(organylChalcogens&&a.nb.length===2&&a.nb.every(x=>x.o===1&&el(x.to)==='C')){
        role[i]='heavyEther';continue;
      }
      if(a.h!==1||a.nb.length!==1)refuse('该硒、碲中心的连接方式或价态尚未覆盖');
      const kind=a.el==='Se'?'selenol':'tellurol';
      role[i]=kind;grp[kind].push(i);continue;
    }
    if (a.el === 'O') {
      if (a.h === 1 && a.nb.length === 1) { role[i] = 'oh'; grp.alcohol.push(i); continue; }
      if (a.h === 0 && a.nb.length === 2) { role[i] = 'etherO'; continue; }
      refuse('含无法识别的氧原子');
    } else if (a.el === 'N') {
      const acyl = a.nb.filter((x) => ['amide', 'thioamide', 'urea', 'cester'].includes(fc[x.to]) || ['samide', 'sfinamide'].includes(fs[x.to]));
      if (acyl.length) { role[i] = 'amideN'; continue; }
      role[i] = 'amineN'; grp.amine.push(i);
    }
  }
  // an amide N with two acyl groups (an acyclic imide, N-acetylacetamide):
  // each is an amide of that N
  const amidrazones = grp.hydrazonamide.length + grp.imidohydrazide.length;
  const imidicCores = grp.amidine.length + grp.iester.length + amidrazones + grp.cester.filter((g) => g.kind === 'isourea').length;
  if (amidrazones > 1 || imidicCores > 2) refuse('亚氨类中心只支持至多两个，其中脒腙至多一个');
  const P = SENIORITY.find((k) => grp[k].length) || null;
  const isoN = at.filter((a) => a.iso || (a.hiso && Object.keys(a.hiso).length)).length;
  return { G, at, n, el, ord, val, rings, ringOf, ringSet, ringBond, role, hydN, fc, fs, grp, P, carbonylO, steps: 0, memo: new Map(), zhWhy: null, zv: new Set(), isoN, isoWhy: null, pb, ownership: createAtomOwnership(n) };
}

const tick = (ctx, k = 1) => { ctx.steps += k; if (ctx.steps > MAX_STEPS) refuse('结构过于复杂，超出计算预算'); };

// the atoms reachable from v without passing u
function subtree(ctx, v, u) {
  const out = new Set([v]);
  const st = [v];
  while (st.length) {
    const i = st.pop();
    for (const x of ctx.at[i].nb) if (x.to !== u && !out.has(x.to)) { out.add(x.to); st.push(x.to); }
  }
  tick(ctx, out.size);
  return out;
}

// ---------------------------------------------------------------- scopes
// A scope is the part being named: the whole molecule ('parent'), the acid
// part of an ester ('esterAcid'), a substituent ('sub': free valence at
// root, bond order k to the atom it hangs on; sfx: 'sulfonyl' / 'sulfinyl'
// for R–SO2– / R–SO– named from R), an acyl group ('acyl': root is its C=O
// carbon; anchor, when on a ring, the ring atom it is bonded to).

// may atom i be a chain atom in this scope
function skeletal(ctx, scope, i) {
  if (ctx.el(i) !== 'C' || ctx.ringSet.has(i)) return false;
  if (scope.mode === 'acyl' && i === scope.root) return true;
  const f = ctx.fc[i];
  if (f === 'chalcogenBranch' || f === 'urea' || f === 'guanidine' || f === 'cester' || f === 'anhydride' || f === 'iso') return false;
  const pmode = scope.mode === 'parent' || scope.mode === 'esterAcid';
  if (f === 'nitrile'||f==='nitrileOxide') return pmode && scope.P === f && !scope.carbo;
  // (a COOH or COO⁻ that is not principal is a prefix, carboxy – 5-carboxy-
  // pentanoate, P-72.2.2.2.1)
  if (f === 'acid' || f === 'carboxylate') return scope.mode === 'parent' && !scope.carbo && scope.P === f;
  if (['thioSacid', 'thioOacid', 'dithioacid'].includes(f)) return !(pmode && scope.P === f && scope.carbo);
  if (f === 'peracid') return scope.mode === 'parent' && !scope.carbo;
  if (f === 'iester') return scope.mode === 'esterAcid' ? !scope.carbo : true;
  if (['amidine', 'hydrazonamide', 'imidohydrazide'].includes(f)) return !(pmode && scope.P === f && scope.carbo);
  if (f === 'ester') return scope.mode === 'esterAcid' ? !scope.carbo : true;
  if (f === 'amide' || f === 'thioamide' || ['aldehyde','thial','selenal','tellural'].includes(f) || f === 'halide' || f === 'hydrazide') return !(pmode && scope.P === f && scope.carbo) && !ctx.at[i].nb.some((x) => ctx.ringSet.has(x.to) && ctx.el(x.to) === 'N');
  return true;
}

// the atom a terminal group hangs on: a carbon of the scope, or a ring
// nitrogen (piperidine-1-carboxylic acid)
// (or, when it has none of those, an atom of a silicon or nitrogen chain:
// trimethylsilanecarboxylic acid, hydrazinecarboxamide)
function cAnchor(ctx, scope, c) {
  const nb = ctx.at[c].nb.filter((x) => scope.atoms.has(x.to));
  return nb.find((x) => ctx.el(x.to) === 'C' || (ctx.el(x.to) === 'N' && ctx.ringSet.has(x.to)))?.to
    ?? nb.find((x) => ctx.el(x.to) === 'Si' || ctx.hydN.has(x.to))?.to;
}
// P and B bonded directly to an acyl carbon are substituents.
// Claiming them as part of COOH / COOR / COX silently drops even
// an entire PH2 or BH2 group from a retained formate name.
const heteroOf = (ctx, c) => ctx.at[c].nb.filter((x) => !['C','Si','P','B'].includes(ctx.el(x.to)) &&
  !ctx.hydN.has(x.to) && !ctx.ringSet.has(x.to)).map((x) => x.to);

// principal groups of a scope: { kind, c (functional atom or null), site
// (the atom that must be in the unit, chain form), anchors (atoms it hangs
// on, ring or carbo form), owned (atoms of the group), nAtom, nBase, exo
// (=O / =S / =N on the site: a double bond to accommodate) }
function scopeGroups(ctx, scope) {
  const out = [];
  // (the organyl part of a polyol ester: its free valences, on the ester O atoms)
  if (scope.mode === 'esterAlc') return scope.roots.map(({ r, o }) => ({ kind: 'diyl', c: null, anchors: [r], owned: o == null ? [] : [o] }));
  if (scope.mode !== 'parent' && scope.mode !== 'esterAcid') return out;
  const P = scope.P;
  if (!P) return out;
  const at = ctx.at;
  if (P === 'iester') {
    for (const e of ctx.grp.iester) if (scope.atoms.has(e.c) && (!scope.only || scope.only.has(e.c))) out.push({ kind: P, c: e.c, anchors: [cAnchor(ctx, scope, e.c)].filter((x) => x != null), owned: [e.c, e.o, e.nd], nAtom: e.nd, nBase: e.c });
  } else if (['amidine', 'hydrazonamide', 'imidohydrazide'].includes(P)) {
    for (const e of ctx.grp[P]) if (scope.atoms.has(e.c)) {
      const nAtoms = P === 'amidine' ? [{ atom: e.n, prime: 0 }, { atom: e.nd, prime: 1 }] : P === 'hydrazonamide' ? [{ atom: e.n, prime: 0 }, { atom: e.terminal, prime: 1 }] : [{ atom: e.n, prime: 0 }, { atom: e.terminal, prime: 1 }, { atom: e.nd, prime: 2 }];
      out.push({ kind: P, c: e.c, anchors: [cAnchor(ctx, scope, e.c)].filter((x) => x != null), owned: [e.c, e.n, e.nd, ...(e.terminal == null ? [] : [e.terminal])], nAtom: e.n, nBase: e.c, nAtoms });
    }
  } else if (P === 'ester') {
    for (const e of ctx.grp.ester) if (scope.atoms.has(e.c) && (!scope.only || scope.only.has(e.c))) out.push({ kind: P, c: e.c, anchors: [cAnchor(ctx, scope, e.c)].filter((x) => x != null), owned: [e.c, ...heteroOf(ctx, e.c)] });
  } else if (P === 'sester' || P === 'sfinester') {
    for (const e of ctx.grp[P]) if (scope.atoms.has(e.s)) out.push({ kind: P, c: e.s, sulfur: true, anchors: [e.c], owned: [e.s, ...at[e.s].nb.filter((x) => ctx.el(x.to) === 'O').map((x) => x.to)] });
  } else if (SULFUR.has(P)) {
    for (const g of ctx.grp[P]) {
      if (!scope.atoms.has(g.s)) continue;
      const o = { kind: P, c: g.s, sulfur: true, anchors: [g.c], owned: [g.s, ...at[g.s].nb.filter((x) => x.to !== g.c).map((x) => x.to)] };
      if (P === 'samide' || P === 'sfinamide') { o.nAtom = g.n; o.nBase = g.s; }
      if (P === 'shydrazide') { o.nAtom = g.n; o.nBase = g.s; o.nAtom2 = g.n2; o.owned.push(g.n2); }
      out.push(o);
    }
  } else if (TERMINAL.has(P)) {
    const list = P === 'amide' || P === 'thioamide' || P === 'halide' || P === 'hydrazide' ? ctx.grp[P].map((g) => g.c) : ctx.grp[P];
    for (let gi = 0; gi < list.length; gi++) {
      const c = list[gi];
      if (!scope.atoms.has(c) || (scope.only && !scope.only.has(c))) continue;
      const g = { kind: P, c, anchors: [cAnchor(ctx, scope, c)].filter((x) => x != null), owned: [c, ...heteroOf(ctx, c)] };
      if(P==='nitrileOxide') {
        if (list.length>1)refuse('暂不支持同一母体上的多个腈氧化物基团');
        const N=at[c].nb.find(x=>ctx.role[x.to]==='nitrileOxideN').to;
        g.owned.push(at[N].nb.find(x=>ctx.role[x.to]==='nitrileOxideO').to);
      }
      if (P === 'amide') { g.nAtom = ctx.grp.amide.find((x) => x.c === c).n; g.nBase = c; g.owned = [c, ctx.carbonylO(c), g.nAtom]; }
      if (P === 'thioamide') { const t = ctx.grp.thioamide.find((x) => x.c === c); g.nAtom = t.n; g.nBase = c; g.owned = [c, t.x, t.n]; }
      // (a hydrazide: N next to the C=O, N′ the other; never on its own chain)
      if (P === 'hydrazide') {
        const t = ctx.grp.hydrazide[gi];
        const ox = at[c].nb.find((x) => x.o === 2 && ['O', 'S'].includes(ctx.el(x.to)))?.to;
        g.nAtom = t.n; g.nBase = c; g.nAtom2 = t.n2; g.owned = [c, ox, t.n, t.n2];
        g.thio = !!t.thio;
        g.anchors = at[c].nb.filter((x) => x.to !== t.n && scope.atoms.has(x.to) && (ctx.el(x.to) === 'C' || (ctx.el(x.to) === 'N' && (ctx.ringSet.has(x.to) || ctx.hydN.has(x.to))))).map((x) => x.to);
      }
      if (P === 'peracid') g.owned.push(...g.owned.flatMap((o) => at[o].nb.filter((x) => ctx.el(x.to) === 'O' && ctx.role[x.to] === 'perOH').map((x) => x.to)));
      out.push(g);
    }
  } else if (['ketone','thione','selone','tellone'].includes(P)) {
    for (const c of ctx.grp[P]) {
      if (!scope.atoms.has(c) || scope.only&&!scope.only.has(c)) continue;
      const x = at[c].nb.find((y) => y.o === 2 && ctx.el(y.to) === ({ketone:'O',thione:'S',selone:'Se',tellone:'Te'})[P]).to;
      out.push({ kind: P, c, site: c, anchors: [], owned: [x], exo: true });
    }
  } else if (P === 'imine' || P === 'iminium') {
    for (const g of ctx.grp[P]) if (scope.atoms.has(g.c)) out.push({ kind: P, c: g.c, site: g.c, anchors: [], owned: [g.n], nAtom: g.n, nBase: g.c, exo: true });
  } else if (P === 'noxide') {
    // (the N of an N-oxide: the principal group, with no suffix of its own)
    for (const a of ctx.grp.noxide || []) if (scope.atoms.has(a)) out.push({ kind: P, c: null, anchors: [a], owned: [] });
  } else if (P === 'ium') {
    // (a ring N⁺: a cationic centre of the ring itself, pyridin-1-ium)
    for (const a of ctx.grp.ium) if (scope.atoms.has(a)) out.push({ kind: P, c: null, anchors: [a], owned: [] });
  } else if (['alcohol','thiol','selenol','tellurol','olate','thiolate','selenolate','tellurolate'].includes(P)) {
    for (const o of ctx.grp[P]) if (scope.atoms.has(o) && (!scope.only || scope.only.has(o))) out.push({ kind: P, c: null, anchors: [at[o].nb[0].to], owned: [o] });
  } else if (P === 'hydroperoxide' || P === 'sothiol' || P === 'ssh') {
    for (const g of ctx.grp[P]) if (scope.atoms.has(g.o)) out.push({ kind: P, c: null, anchors: [g.anchor], owned: [g.o, g.oh] });
  } else if (P === 'amine' || P === 'aminium') {
    // (on a carbon, a silicon or a ring nitrogen: piperidin-1-amine)
    for (const nn of ctx.grp[P]) if (scope.atoms.has(nn)&&(!scope.only||scope.only.has(nn))) out.push({ kind: P, c: null, anchors: at[nn].nb.filter((x) => x.o === 1 && (ctx.el(x.to) === 'C' || ctx.el(x.to) === 'Si' || (ctx.el(x.to) === 'N' && ctx.ringSet.has(x.to)))).map((x) => x.to), owned: [nn], nAtom: nn });
  }
  return out;
}

// is group g on unit U (atom set inU); returns the atom whose locant it takes
function groupSite(scope, U, inU, g) {
  if (['ketone','thione','selone','tellone'].includes(g.kind) || g.kind === 'imine' || g.kind === 'iminium') return inU.has(g.c) ? g.c : null;
  if (g.c != null && (TERMINAL.has(g.kind) || g.kind === 'iester') && !g.sulfur) {
    if (U.type === 'chain' && !U.elem && !scope.carbo && inU.has(g.c)) return g.c;
    if (U.type === 'chain' && !U.elem && !scope.carbo) return null;
    return g.anchors.find((a) => inU.has(a)) ?? null;
  }
  return g.anchors.find((a) => inU.has(a)) ?? null;
}

// ---------------------------------------------------------------- ring units
// a ring unit: one ring system, or an assembly of two identical ones joined
// by a single bond (P-28.2.1)
const ringUnit = (rs) => ({ type: 'ring', rs, atoms: rs.atoms });

// the parent identity of a ring system, for ring assemblies: two systems
// are identical when they have the same parent hydride (a benzene and a
// cyclohexane are not: cyclohexylbenzene, P-54.3)
function ringIdentity(ctx, rs) {
  if (rs.kind === 'benzene') return 'benzene';
  if (rs.kind === 'mono' && !rs.hetero) return rs.atoms.every((a) => rs.rnb.get(a).every((b) => ctx.ord(a, b) === 1)) ? `c${rs.k}` : null;
  if (rs.kind === 'mono' && rs.style === 'mancude') return `h${rs.hw.key}`;
  if (rs.kind === 'fused') return `f${rs.T.en}`;
  return null;
}
// the assemblies of identical ring systems within a set of atoms: every
// linear run of two or more identical systems, each joined to the next by
// one single bond (P-28.2: biphenyl, 1,1′:4′,1″-terphenyl); a branched
// arrangement gives its longest runs, the other rings are substituents
// (5′-phenyl-1,1′:3′,1″-terphenyl). The more rings, the senior (P-44.2.1 (d)).
function assemblies(ctx, atoms, scope) {
  // Adding a new partially hydrogenated assembly must not displace an
  // existing valid substitutive candidate and then refuse its suffix.
  const allowHydrogenated=scope?.mode==='parent'&&['alcohol','amine','acid'].includes(scope.P)&&scopeGroups(ctx,scope).length===1;
  const key = [...atoms].sort((a, b) => a - b).join(',')+'|hydro'+Number(allowHydrogenated);
  ctx.asmMemo ||= new Map();
  if (ctx.asmMemo.has(key)) return ctx.asmMemo.get(key);
  const inside = ctx.rings.filter((A) => A.atoms.every((a) => atoms.has(a)));
  // the links: identical systems joined by exactly one single bond
  const links = new Map(); // idx → [{ to, ja, jb }]
  for (const A of inside) {
    const ia = ringIdentity(ctx, A);
    if (!ia) continue;
    for (const a of A.atoms) for (const x of ctx.at[a].nb) {
      const r = ctx.ringOf[x.to];
      if (r < 0 || r === A.idx || x.o !== 1 || !atoms.has(x.to)) continue;
      const B = ctx.rings[r];
      if (!B.atoms.every((b) => atoms.has(b)) || ringIdentity(ctx, B) !== ia) continue;
      let n = 0;
      for (const p of A.atoms) for (const y of ctx.at[p].nb) if (B.set.has(y.to)) n++;
      if (n !== 1) continue;
      if (!links.has(A.idx)) links.set(A.idx, []);
      links.get(A.idx).push({ to: r, ja: a, jb: x.to });
    }
  }
  // every simple path of linked systems (both directions give the same
  // assembly: kept once)
  const out = [];
  const seenPath = new Set();
  const walk = (path, joints) => {
    if (out.length > 300) refuse('相同环系连成的环集合过于复杂，当前命名规则暂不支持');
    if (path.length >= 2) {
      const k1 = path.join('>'), k2 = [...path].reverse().join('>');
      if (!seenPath.has(k1) && !seenPath.has(k2)) {
        seenPath.add(k1);
        const asm = makeAssembly(ctx, path.map((i) => ctx.rings[i]), joints, allowHydrogenated);
        if (asm) out.push(asm);
      }
    }
    if (path.length >= 10) return;
    for (const l of links.get(path[path.length - 1]) || []) {
      if (path.includes(l.to)) continue;
      walk([...path, l.to], [...joints, [l.ja, l.jb]]);
    }
  };
  for (const i of links.keys()) walk([i], []);
  ctx.asmMemo.set(key, out);
  return out;
}
const ASM_MULT = { en: ['', '', 'bi', 'ter', 'quater', 'quinque', 'sexi', 'septi', 'octi', 'novi', 'deci'], zh: ['', '', '联', '三联', '四联', '五联', '六联', '七联', '八联', '九联', '十联'] };
// comps: the ring systems in their order along the assembly; joints[i]:
// [atom of comps[i], atom of comps[i + 1]] bonded to each other
function makeAssembly(ctx, comps, joints, allowHydrogenated=false) {
  const A = comps[0];
  const atoms = comps.flatMap((C) => C.atoms);
  const rnb = new Map(comps.flatMap((C) => [...C.rnb]));
  const extDeg = new Map();
  for (const [p, q] of joints) { extDeg.set(p, (extDeg.get(p) || 0) + 1); extDeg.set(q, (extDeg.get(q) || 0) + 1); }
  const rs = { kind: 'assembly', comps, joints, junction: joints.flat(), atoms, set: new Set(atoms), rnb, k: atoms.length, hetero: A.hetero, nRings: comps.reduce((t, C) => t + C.nRings, 0), id: ringIdentity(ctx, A), extDeg };
  const allSingle = atoms.every((a) => rnb.get(a).every((b) => ctx.ord(a, b) === 1));
  if (comps.every((C) => C.style === 'benzene')) rs.style = 'benzene';
  else if (A.kind === 'mono' && !A.hetero) rs.style = 'sat';
  else if (A.kind === 'mono' && A.hw.s && allSingle) rs.style = 'sat';
  else {
    // (identical rings in the same state only: all mancude as drawn – the
    // junctions taken into account, 1,1′-bipyrrole needs no indicated
    // hydrogen – or all saturated; a mancude ring with a hydrogenated one
    // is named substitutively, 2-(piperidin-2-yl)pyridine)
    rs.style = 'mancude';
    let hs;
    try { hs = hydroState(rs, ctx); } catch { return null; }
    if ((hs.sat.length !== hs.i0 || hs.exo.size) && !(allowHydrogenated && comps.length===2 && comps.every(C=>C.atoms.every(a=>['C','N','O','S'].includes(ctx.el(a)))))) return null;
    rs.hs = hs;
  }
  // numberings: each component in its own numbering (heteroatoms first for
  // a heteromonocycle), with 0, 1, 2 … primes along the assembly from one
  // end; the junction locants as low as possible, component by component
  // (as a set, then the one to the previous component first: 1,1′:3′,1″)
  const own = (C) => {
    if (C.kind === 'mono' && C.hetero) {
      const vs = C.numberings.map((nbg) => ({ nbg, hv: heteroVec(ctx.el, nbg.order, nbg.key) }));
      let best = vs;
      best = keepMin(best, (x) => x.hv.first);
      best = keepMin(best, (x) => x.hv.all);
      best = keepMin(best, (x) => x.hv.ord);
      return best.map((x) => x.nbg);
    }
    return C.numberings;
  };
  const m = comps.length;
  const nums = [];
  for (const dir of [1, -1]) {
    const cs = dir === 1 ? comps : [...comps].reverse();
    const js = dir === 1 ? joints : [...joints].reverse().map(([p, q]) => [q, p]);
    // the junction atoms of each component: [to the previous, to the next]
    const jAt = cs.map((C, i) => [i > 0 ? js[i - 1][1] : null, i < m - 1 ? js[i][0] : null]);
    const choices = cs.map((C, i) => {
      const jv = (nbg) => { const l = jAt[i].filter((x) => x != null).map((x) => nbg.key.get(x)); return [[...l].sort((a, b) => a - b), l]; };
      let best = own(C);
      best = keepMin(best, (nbg) => jv(nbg)[0]);
      best = keepMin(best, (nbg) => jv(nbg)[1]);
      return best;
    });
    let combos = [[]];
    for (const ch of choices) {
      const next = [];
      for (const c of combos) for (const x of ch) next.push([...c, x]);
      combos = next;
      if (combos.length > 4096) refuse('相同环系连成的环集合编号选择过多，当前命名规则暂不支持');
    }
    for (const combo of combos) {
      const key = new Map();
      combo.forEach((nbg, i) => { for (const [a, k] of nbg.key) key.set(a, k + i * 0.001); });
      const pairs = js.map(([p, q]) => [key.get(p), key.get(q)]);
      nums.push({ order: [...key.entries()].sort((x, y) => x[1] - y[1]).map(([a]) => a), key, junction: pairs.flat(), pairs });
    }
  }
  const jmin = keepMin(nums, (x) => [...x.junction].sort((p, q) => p - q));
  rs.numberings = keepMin(jmin, (x) => x.junction);
  return rs;
}

// candidate units: ring systems and assemblies, and chains (paths between ends)
function candidates(ctx, scope) {
  const out = [];
  const ringAt = (a) => {
    const r = ctx.ringOf[a];
    // (the longest assembly through that ring system: [1,1′:4′,1″-terphenyl]-4-yl)
    let asm = null;
    for (const u of assemblies(ctx, scope.atoms, scope)) if (u.comps.some((c) => c.idx === r) && (!asm || u.comps.length > asm.comps.length)) asm = u;
    return ringUnit(asm || ctx.rings[r]);
  };
  if (scope.mode === 'sub') {
    if (ctx.ringSet.has(scope.root)) return [ringAt(scope.root)];
  } else if (scope.mode === 'acyl') {
    if (scope.anchor != null) return [ringAt(scope.anchor)];
  } else {
    const asms = assemblies(ctx, scope.atoms, scope);
    const inAsm = new Set(asms.flatMap((u) => u.comps.map((c) => c.idx)));
    for (const rs of ctx.rings) if (rs.atoms.every((a) => scope.atoms.has(a))) out.push(ringUnit(rs));
    for (const u of asms) out.push(ringUnit(u));
    void inAsm;
  }
  // chains: of carbon, and of the elements with chain parent hydrides
  // (silane, disilane …: HETERO_CHAIN) – a chain has atoms of one element
  for (const E of ['C', ...Object.keys(HETERO_CHAIN)]) chainCandidates(ctx, scope, E, out);
  return out;
}
function chainCandidates(ctx, scope, E, out) {
  // (a siloxane: silicon atoms and the oxygen atoms between two of them;
  // only Si–O bonds join it, and it ends in Si)
  const alternating = E === 'SiO' || E === 'SiS';
  // Membership is structural. Whether a nitrogen is already expressed by
  // a suffix is checked for each candidate parent in chooseUnit: the two
  // sides of carbohydrazide are alternatives, not simultaneous suffixes.
  const siloxO = (i) => ctx.el(i) === E.slice(2) && !ctx.ringSet.has(i) && ctx.at[i].nb.length === 2 && ctx.at[i].nb.every((x) => ctx.el(x.to) === 'Si' && x.o === 1);
  const inSkel = (i) => (E === 'C' ? skeletal(ctx, scope, i) : alternating ? (ctx.el(i) === 'Si' && !ctx.ringSet.has(i)) || siloxO(i) : E === 'N' ? ctx.hydN.has(i) : E === 'S' ? ctx.fs[i] === 'ss' : ctx.el(i) === E && !ctx.ringSet.has(i));
  const skel = new Set([...scope.atoms].filter(inSkel));
  if (!skel.size) return;
  if (alternating && ![...skel].some(siloxO)) return;
  const nbs = alternating ? (i) => ctx.at[i].nb.filter((x) => skel.has(x.to) && ctx.el(x.to) !== ctx.el(i)).map((x) => x.to) : (i) => ctx.at[i].nb.filter((x) => skel.has(x.to)).map((x) => x.to);
  const done = new Set();
  for (const s of skel) {
    if (done.has(s)) continue;
    const comp = [];
    const st = [s];
    done.add(s);
    while (st.length) { const i = st.pop(); comp.push(i); for (const j of nbs(i)) if (!done.has(j)) { done.add(j); st.push(j); } }
    const cset = new Set(comp);
    if ((scope.mode === 'sub' || scope.mode === 'acyl') && !cset.has(scope.root)) continue;
    const leaves = comp.filter((i) => nbs(i).length <= 1);
    const starts = scope.mode === 'acyl' ? [scope.root] : leaves;
    for (const x of starts) {
      const par = new Map([[x, -1]]);
      const q = [x];
      while (q.length) { const i = q.shift(); for (const j of nbs(i)) if (!par.has(j)) { par.set(j, i); q.push(j); } }
      tick(ctx, comp.length);
      for (const y of leaves) {
        if (scope.mode !== 'acyl' && y < x) continue;
        if (scope.mode === 'acyl' && y === x && comp.length > 1) continue;
        const path = [];
        for (let k = y; k !== -1; k = par.get(k)) path.push(k);
        if (scope.mode === 'sub' && !path.includes(scope.root)) continue;
        if (alternating && (path.length < 3 || ctx.el(path[0]) !== 'Si' || ctx.el(path[path.length - 1]) !== 'Si')) continue;
        // (sulfur chains: whole chains only, from three atoms on in English)
        if (E === 'S' && (path.length !== comp.length || path.length < S_CHAIN_MIN[ctx.lang || 'en'])) continue;
        out.push(E === 'C' ? { type: 'chain', atoms: path.reverse() } : { type: 'chain', elem: E, atoms: path.reverse() });
      }
    }
  }
}

// is the ring system drawn fully saturated (every ring bond single)
const ringSat = (ctx, rs) => rs.atoms.every((a) => rs.rnb.get(a).every((b) => ctx.ord(a, b) === 1));

// what a unit carries, before numbering
function unitInfo(ctx, scope, U, groups) {
  tick(ctx, U.atoms.length);
  const inU = new Set(U.atoms);
  const on = [];
  for (const g of groups) {
    const site = groupSite(scope, U, inU, g);
    if (site != null) on.push({ g, site });
  }
  const owned = new Set();
  for (const { g } of on) for (const a of g.owned) owned.add(a);
  if(U.type==='ring')for(const g of U.rs.oxides||[])for(const a of g.oxygens)owned.add(a);
  if (scope.mode === 'acyl') {
    owned.add(ctx.carbonylO(scope.root));
    if (U.type === 'ring') owned.add(scope.root);
  }
  const br = [], nbr = [];
  for (const u of U.atoms) for (const x of ctx.at[u].nb) {
    const v = x.to;
    if (inU.has(v) || owned.has(v) || !scope.atoms.has(v)) continue;
    br.push({ u, v, o: x.o });
  }
  for (const { g, site } of on) {
    if (g.nAtom == null) continue;
    const base = g.nBase != null ? g.nBase : site;
    const nAtoms = g.nAtoms || [{ atom: g.nAtom, prime: 0 }, ...(g.nAtom2 == null ? [] : [{ atom: g.nAtom2, prime: 1 }])];
    for (const N of nAtoms) for (const x of ctx.at[N.atom].nb) {
      const w = x.to;
      if (w === base || owned.has(w) || inU.has(w) || !scope.atoms.has(w)) continue;
      nbr.push({ u: N.atom, v: w, o: x.o, g, prime: N.prime });
    }
  }
  const k = U.atoms.length;
  const info = { U, inU, owned, on, pg: on.length, br, nbr, len: k, rs: U.rs || null };
  // (ring N⁺ atoms of the unit not already a principal group: cationic
  // centres of the parent, the cumulative suffix ium – pyridin-1-ium-2-
  // carboxylate, P-74.1.1)
  info.iumAt = U.type === 'ring' ? U.atoms.filter((a) => ctx.role[a] === 'iumN' && !on.some((x) => x.site === a)) : [];
  if (U.type === 'chain') {
    const bonds = [];
    for (let i = 0; i < k - 1; i++) bonds.push(ctx.ord(U.atoms[i], U.atoms[i + 1]));
    info.nMult = bonds.filter((o) => o > 1).length;
    info.nDouble = bonds.filter((o) => o === 2).length;
    return info;
  }
  // a ring unit: its style as drawn, and its hydrogenation on the parent
  const rs = U.rs;
  info.benzene = rs.style === 'benzene' && rs.kind === 'benzene';
  info.style = rs.style;
  if (rs.kind === 'mono' && rs.style === 'mancude' && rs.hw.s && ringSat(ctx, rs)) info.style = 'sat';
  info.arom = info.style !== 'ene';
  let nd = 0;
  for (const a of rs.atoms) for (const b of rs.rnb.get(a)) if (a < b && ctx.ord(a, b) > 1) nd++;
  info.ringDouble = nd;
  if (info.style === 'mancude') {
    // the suffix sites that need their own hydrogen on the parent (P-58.2):
    // =O, =S, =N, ylidene; a single bond at an atom without hydrogen in the
    // mancude ring (a fusion atom, a pyridine-type nitrogen)
    const hs = rs.hs || (rs.hs = hydroState(rs, ctx));
    const E = new Set();
    const noH = (a) => (ctx.el(a) === 'C' && rs.rnb.get(a).length >= 3) || ctx.el(a) === 'N';
    // (-ium on a ring nitrogen adds H⁺ to its lone pair and takes nothing from
    // the ring: 1,2,3,4-tetrahydroisoquinolin-2-ium, P-73.1.1)
    // The N-oxide suffix also uses the lone pair. Its O is already
    // accounted for, and cannot replace the two hydrogen locants
    // differentiating e.g. 1,2- and 1,4-dihydropyridine 1-oxide.
    const sites = on.filter(({g}) => (ctx.legacyIumHydro || g.kind !== 'ium') &&
      (ctx.formerGroupSites || g.kind !== 'noxide')).map((x) => ({ a: x.site, exo: !!x.g.exo }));
    if (scope.mode === 'sub' && inU.has(scope.root)) sites.push({ a: scope.root, exo: scope.k === 2 });
    if (scope.mode === 'acyl' && scope.anchor != null) sites.push({ a: scope.anchor, exo: false });
    for (const s of sites) {
      if (!hs.capSet.has(s.a)) continue;
      if (s.exo) { if (hs.exo.has(s.a)) E.add(s.a); }
      else if (hs.sat.includes(s.a) && noH(s.a)) E.add(s.a);
    }
    info.E = E;
    info.hs = hs;
    info.ways = hydroWays(rs, ctx, hs, [...E]);
    if (!info.ways.length) refuse('无法用指示氢、加成氢或氢化前缀表示该环系的氢化状态');
  }
  return info;
}

const keepMin = (list, f) => {
  let best = [];
  for (const x of list) {
    if (!best.length) { best = [x]; continue; }
    const c = cmpArr(f(x), f(best[0]));
    if (c < 0) best = [x]; else if (c === 0) best.push(x);
  }
  return best;
};
const keepMax = (list, f) => {
  const m = Math.max(...list.map(f));
  return list.filter((x) => f(x) === m);
};

// the numberings of a unit: { order: atoms in locant order, key: Map(atom → locant) }
function numberings(ctx, scope, info) {
  const A = info.U.atoms;
  if (info.U.type === 'chain') {
    const mk = (o) => ({ order: o, key: new Map(o.map((a, i) => [a, i + 1])) });
    const rev = [...A].reverse();
    if (scope.mode === 'acyl') return [mk(A[0] === scope.root ? A : rev)];
    return A.length === 1 ? [mk(A)] : [mk(A), mk(rev)];
  }
  const rs = info.rs;
  // (a carbocycle's free valence or acyl carbon takes locant 1, P-31.1.4)
  if (rs.kind === 'mono' && !rs.hetero) {
    const s = scope.mode === 'sub' ? scope.root : scope.mode === 'acyl' ? scope.anchor : null;
    if (s != null) return rs.numberings.filter((nb) => nb.key.get(s) === 1);
  }
  return rs.numberings;
}

const STEREO_RANK = { Z: 0, E: 1, R: 0, S: 1, r: 0, s: 1 };

// the locant vectors of one numbering (several for a mancude ring system:
// one per way of writing its hydrogenation)
function numVecs(ctx, scope, info, nb) {
  const pos = nb.key, order = nb.order;
  // (the oxide of an azoxy compound does not decide the numbering of its
  // diazene: 1-(4-methylphenyl)-2-phenyldiazene 2-oxide, P-68.3.1.3.3)
  const suffix = info.on.filter((x) => !(x.g.kind === 'noxide' && info.U.elem)).map((x) => pos.get(x.site));
  if (scope.mode === 'sub') suffix.push(pos.get(scope.root));
  if (scope.mode === 'acyl') suffix.push(info.U.type === 'ring' ? pos.get(scope.anchor) : pos.get(scope.root));
  suffix.sort((a, b) => a - b);
  const ene = [], yne = [];
  let compound = 0;
  const k = order.length;
  if (info.U.type === 'chain') {
    for (let i = 0; i < k - 1; i++) {
      const o = ctx.ord(order[i], order[i + 1]);
      if (o === 2) ene.push(i + 1); else if (o === 3) yne.push(i + 1);
    }
  } else if (info.style === 'ene') {
    // ring double bonds: the lower locant, the higher one in parentheses when
    // they are not consecutive (bicyclo[2.2.1]hept-1(6)-ene, P-31.1.4.2)
    const rs = info.rs;
    for (const a of rs.atoms) for (const b of rs.rnb.get(a)) {
      if (a > b) continue;
      const o = ctx.ord(a, b);
      if (o < 2) continue;
      const pa = pos.get(a), pb = pos.get(b);
      const lo = Math.min(pa, pb), hi = Math.max(pa, pb);
      // (a ring's closing bond: k and 1 – the locant 1 with (k) as it is
      // read from 1, not compound in a monocycle)
      const consecutive = hi - lo === 1 || (rs.kind === 'mono' && lo === 1 && hi === k);
      const loc = rs.kind === 'mono' && lo === 1 && hi === k ? k : lo;
      if (!consecutive) compound++;
      (o === 2 ? ene : yne).push(consecutive ? loc : { loc: lo, hi, toString() { return `${locStr(lo)}(${locStr(hi)})`; } });
    }
    ene.sort((x, y) => +x - +y || (x.hi || 0) - (y.hi || 0));
    yne.sort((x, y) => +x - +y || (x.hi || 0) - (y.hi || 0));
  }
  const num = (x) => (typeof x === 'number' ? x : x.loc);
  const enyne = [...ene, ...yne].map(num).sort((a, b) => a - b);
  const prefix = info.br.map((b) => pos.get(b.u)).sort((a, b) => a - b);
  // N-prefixes of a part with several N-bearing principal groups: N¹, N³ …
  const nsites = info.on.filter((x) => x.g.nAtom != null);
  const nsup = nsites.length > 1 ? info.nbr.map((b) => [pos.get(nsites.find((x) => x.g === b.g).site),b.prime||0]).sort(cmpArr).flat() : [];
  // stereo: centres of the unit, its double bonds and the double bonds from
  // it to its own groups or substituents (exocyclic C=C, C=N: the locant of
  // the unit atom, P-93.4.2.1.3, P-93.5.1.4.2.1)
  const stereo = [];
  const used = [];
  for (const a of order) if (ctx.G.cipA.has(a)) { stereo.push([pos.get(a), STEREO_RANK[ctx.G.cipA.get(a)], ctx.G.cipA.get(a)]); used.push('a' + a); }
  const ringStyle = info.U.type === 'ring';
  for (const a of order) for (const x of ctx.at[a].nb) {
    if (x.o !== 2) continue;
    const key = bk(a, x.to);
    const d = ctx.G.cipB.get(key);
    if (!d) continue;
    const inUnit = info.inU.has(x.to);
    if (inUnit) {
      if (a > x.to) continue;
      // (chain: the lower locant; a two-atom chain cites none)
      if (ringStyle) {
        if (info.style !== 'ene') continue;
        const pa = pos.get(a), pb = pos.get(x.to);
        const lo = Math.min(pa, pb), hi = Math.max(pa, pb);
        stereo.push([info.rs.kind === 'mono' && lo === 1 && hi === k ? k : lo, STEREO_RANK[d], d]);
      } else stereo.push([k <= 2 ? '' : Math.min(pos.get(a), pos.get(x.to)), STEREO_RANK[d], d]);
      used.push('b' + key);
    } else if (scope.atoms.has(x.to) && !(scope.mode === 'sub' && x.to === scope.from)) {
      stereo.push([pos.get(a), STEREO_RANK[d], d]);
      used.push('b' + key);
    }
  }
  stereo.sort((a, b) => (a[0] || 0) - (b[0] || 0));
  const ium = (info.iumAt || []).map((a) => pos.get(a)).sort((a, b) => a - b);
  // P-14.4 (j): compare preferred descriptors first. A remaining
  // R/r or S/s tie must not depend on atom insertion order.
  const stereoRanks=stereo.map(s=>s[1]);
  if(!ctx.legacyConnections && stereo.some(s=>/[rs]/.test(s[2])))
    stereoRanks.push(...stereo.map(s=>/[rs]/.test(s[2])?0:1));
  const base = { order, pos, suffix, ium, ene, yne, eneNum: ene.map(num), enyne, compound, prefix, nsup, stereo, stUsed: used, stereoLocs: stereo.map((s) => s[0] || 0), stereoRanks };
  // isotopically modified atoms and groups, as a set, then the nuclide of
  // higher atomic number and mass number first (P-14.4 (i), P-82.5)
  if (ctx.isoN) {
    const mods = [];
    // (each nuclide counts: (3-¹⁴C,2,2-²H₂)butane, not (2-¹⁴C,3,3-²H₂)-)
    for (const a of order) {
      if (!isIso(ctx, a)) continue;
      const A = ctx.at[a];
      if (A.iso) mods.push([pos.get(a), -((ATNO[A.el] || 0) * 1000 + A.iso)]);
      for (const [m, c] of Object.entries(A.hiso || {})) for (let i = 0; i < c; i++) mods.push([pos.get(a), -(1000 + +m)]);
    }
    for (const b of info.br) if (subtreeIso(ctx, b.v, b.u)) mods.push([pos.get(b.u), 0]);
    for (const { g, site } of info.on) if (g.owned.some((x) => !info.inU.has(x) && isIso(ctx, x))) mods.push([pos.get(site), 0]);
    mods.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    base.isoLocs = mods.map((m) => m[0]);
    base.isoRanks = mods.map((m) => m[1]);
  }
  // heteroatom locants: of a heteromonocycle (its senior heteroatom at 1)
  // and of replacement names; an assembly's junction locants
  if (info.U.type === 'ring') {
    const rs = info.rs;
    base.het = rs.hetero ? heteroVec(ctx.el, order, pos) : { first: [], all: [], ord: [] };
    // CCS 2017 §3.3.3.3, p. 57. Replacement monocyclic parents also
    // start with the senior heteroatom, before comparing all locants.
    base.hwFirst = rs.kind === 'mono' && rs.hetero ? base.het.first : [];
    base.junction = rs.kind === 'assembly' ? [...nb.junction].sort((a, b) => a - b) : [];
    if (rs.kind === 'assembly') base.junctionPairs = nb.pairs;
  }
  if (info.style !== 'mancude') return [{ ...base, ih: [], ihE: 0, added: [], hydro: [] }];
  return info.ways.map((w) => {
    const ih = w.I.map((a) => pos.get(a)).sort((a, b) => a - b);
    // (added hydrogen cited in ascending order, P-58.2.2: pyrimidine-
    // 2,4,6(1H,3H,5H)-trione)
    const added = w.P.map(([e, p]) => [pos.get(e), pos.get(p)]).sort((a, b) => a[1] - b[1]);
    const hydro = w.H.map((a) => pos.get(a)).sort((a, b) => a - b);
    const dehydro=(info.hs.dehydro||[]).map(a=>pos.get(a)).sort((a,b)=>a-b);
    return { ...base, way: w, dehydro, ih, ihE: info.E.size <= info.hs.i0 ? -w.I.filter((a) => info.E.has(a)).length : 0, added, addedLocs: added.map((x) => x[1]).sort((a, b) => a - b), hydro, enyne: dehydro.length?dehydro:hydro };
  });
}

// alphanumerical order (P-14.5): letters first (multiplying and italic
// prefixes aside), then italics, then lowest locants
function alphaKey(name) { return name.en.replace(ISO_RE, '').replace(/tert-/g, '').replace(/\([^()]*[RSEZrs]\)-/g, '').replace(/[^a-z]/g, ''); }
function alphaCmp(a, b) {
  const x = alphaKey(a), y = alphaKey(b);
  if (x !== y) return x < y ? -1 : 1;
  const ix = /tert-/.test(a.en) ? 1 : 0, iy = /tert-/.test(b.en) ? 1 : 0;
  if (ix !== iy) return ix - iy;
  return a.en < b.en ? -1 : a.en > b.en ? 1 : 0;
}

// the prefixes of a numbered unit as they will be written ('1-(…)…'), in
// alphanumerical order, and the order of two such strings: letters first
// (P-14.5), then the locants at the first point of difference, then the rest
function prefixKey(ctx, info) {
  const items = [...info.br.map((b) => [locStr(info.best.pos.get(b.u)), nameSub(ctx, b.v, b.u, b.o)]), ...info.nbr.map((b) => ['N', nameSub(ctx, b.v, b.u, b.o)])];
  items.sort((x, y) => alphaCmp(x[1], y[1]) || (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
  return items.map(([l, nm]) => `${l}-${nm.en}`).join(';');
}
function alnumCmp(a, b) {
  const la = a.replace(/[^a-z]/g, ''), lb = b.replace(/[^a-z]/g, '');
  if (la !== lb) return la < lb ? -1 : 1;
  const na = (a.match(/\d+/g) || []).map(Number), nb = (b.match(/\d+/g) || []).map(Number);
  const c = cmpArr(na, nb);
  if (c) return c;
  return a < b ? -1 : a > b ? 1 : 0;
}

// lowest locants to the prefix cited first (and so on), for numberings of one unit
function firstCitedKey(ctx, info, vec) {
  const groups = new Map();
  const add = (nm, l) => { if (!groups.has(nm.en)) groups.set(nm.en, { nm, locs: [] }); groups.get(nm.en).locs.push(l); };
  info.br.forEach((b) => add(nameSub(ctx, b.v, b.u, b.o), [1,vec.pos.get(b.u),0]));
  // (N-prefixes too, with the locant of their N: N¹ before N², and before
  // any numeral – N¹-ethyl-N²-methylethane-1,2-diamine)
  info.nbr.forEach((b) => {
    const site = info.on.find((x) => x.g === b.g)?.site;
    const L = site != null ? vec.pos.get(site) : 0;
    add(nameSub(ctx, b.v, b.u, b.o), [0,L,b.prime||0]);
  });
  const gs = [...groups.values()].sort((a, b) => alphaCmp(a.nm, b.nm));
  const key = [];
  for (const g of gs) key.push(...g.locs.sort(cmpArr).flat());
  return key;
}

function oxideLocants(rs,v) {
  return rs.oxides.flatMap(g=>g.oxygens.map(()=>v.pos.get(g.atom))).sort((a,b)=>a-b);
}
function bestNumbering(ctx, scope, info) {
  if (info.best) return info.best;
  let vs = numberings(ctx, scope, info).flatMap((nb) => numVecs(ctx, scope, info, nb));
  if (!vs.length) refuse('无法确定该结构的编号');
  tick(ctx, vs.length * info.len);
  // the parent's own numbering first: assembly junctions, heteroatoms (the
  // senior one at 1 in a Hantzsch–Widman ring; as a set, then O, S, N),
  // indicated hydrogen – where it can take a suffix group first, P-58.2.3.1
  // – then the principal groups and free valence, added hydrogen, hydro
  // prefixes or ene / yne, prefixes (P-14.4, P-31.1.4)
  if (info.U.type === 'ring') {
    vs = keepMin(vs, (v) => v.junction);
    vs = keepMin(vs, (v) => v.hwFirst);
    vs = keepMin(vs, (v) => v.het.all);
    vs = keepMin(vs, (v) => v.het.ord);
    vs = keepMin(vs, (v) => [v.ihE]);
    vs = keepMin(vs, (v) => v.ih);
    // (cationic centres of the ring before the other suffixes, P-74.1.1)
    vs = keepMin(vs, (v) => v.ium || []);
  }
  vs = keepMin(vs, (v) => v.suffix);
  vs = keepMin(vs, (v) => v.addedLocs || []);
  vs = keepMin(vs, (v) => [v.compound]);
  vs = keepMin(vs, (v) => v.enyne);
  vs = keepMin(vs, (v) => v.eneNum);
  vs = keepMin(vs, (v) => v.prefix);
  vs = keepMin(vs, (v) => v.nsup);
  // Otherwise equivalent ring orientations can put a single dioxide on
  // either of two sulfur atoms. Use the lower oxide locants on a tie.
  if(vs.length>1&&info.rs?.oxides?.length)vs=keepMin(vs,v=>oxideLocants(info.rs,v));
  if (vs.length > 1 && (info.br.length || info.nbr.length)) vs = keepMin(vs, (v) => firstCitedKey(ctx, info, v));
  if (vs.length > 1 && scope.anionOrder) vs = keepMin(vs, (v) => scope.anionOrder.flatMap((rs) => rs.map((r) => v.pos.get(r)).sort((a, b) => a - b)));
  // (then the nuclides – P-14.4 (i) before (j))
  if (vs.length > 1 && ctx.isoN) {
    vs = keepMin(vs, (v) => v.isoLocs || []);
    vs = keepMin(vs, (v) => v.isoRanks || []);
  }
  // (still a tie: lower locants to the specified stereogenic units, then Z
  // before E and R before S – P-14.4 (j); with only one of two equivalent
  // centres given, (2R)-2,3-dibromobutane whatever the atom order)
  if (vs.length > 1) vs = keepMin(vs, (v) => v.stereoLocs);
  if (vs.length > 1) vs = keepMin(vs, (v) => v.stereoRanks);
  // In a mixed ester, reversing an otherwise equivalent numbering of
  // the acid must not exchange the named alcohols' locants according to
  // input atom order. Resolve this only after the acid itself is tied.
  if(vs.length>1&&scope.esterOrder){
    const sites=new Map(info.on.map(x=>[x.g.c,x.site]));
    if(scope.esterOrder.every(ids=>ids.every(id=>sites.has(id))))
      vs=keepMin(vs,v=>scope.esterOrder.flatMap(ids=>ids.map(id=>v.pos.get(sites.get(id))).sort((a,b)=>a-b)));
  }
  info.best = vs[0];
  return info.best;
}

// the seniority of a ring unit (P-44.2.1 (a)–(g), P-44.2.2.2 types, P-44.4.1
// (a), (b)): larger is senior
const FUSED_RANK = {
  anthracene: 2, phenanthrene: 1, phenazine: 2, '1,10-phenanthroline': 1, quinoline: 2, isoquinoline: 1,
  '1-benzofuran': 2, '2-benzofuran': 1, '1-benzothiophene': 2, '2-benzothiophene': 1, indole: 2, isoindole: 1,
  '1-benzopyran': 2, '2-benzopyran': 1,
};
function ringSeniority(ctx, info) {
  const rs = info.rs;
  const het = rs.atoms.map((a) => ctx.el(a)).filter((e) => e !== 'C');
  const has = (e) => het.includes(e);
  const cnt = (e) => het.filter((x) => x === e).length;
  const type = { spiro: 5, fused: 4, adamantane: 3, vb: 3, assembly: 1 }[rs.kind] || 0;
  const sizes = rs.kind === 'fused' ? fusedRingSizes(rs) : [];
  // (then, between fused systems alike so far, P-44.2.2.2.3 (b)–(e) for the
  // pairs of the template library it decides: anthracene > phenanthrene,
  // benzo[b] > benzo[c] (1-benzofuran > 2-benzofuran, indole > isoindole),
  // quinoline > isoquinoline – FUSED_RANK)
  const fr = rs.kind === 'fused' ? FUSED_RANK[rs.base?.en] || 0 : 0;
  return [het.length ? 1 : 0, has('N') ? 1 : 0, has('N') ? 0 : has('O') ? 2 : has('S') ? 1 : 0, rs.nRings, rs.k, het.length, cnt('O'), cnt('S'), cnt('N'), type, ...sizes, fr, info.ringDouble];
}
// the ring sizes of a fused system, largest first (P-44.2.2.2.3 (a))
function fusedRingSizes(rs) {
  if (rs.sizes) return rs.sizes;
  // smallest cycles through each fusion bond side: a simple SSSR by BFS
  const rings = new Set();
  for (const s of rs.atoms) for (const t of rs.rnb.get(s)) {
    if (s > t) continue;
    // shortest path from s to t not using the edge s–t
    const prev = new Map([[s, -1]]);
    const q = [s];
    while (q.length && !prev.has(t)) {
      const i = q.shift();
      for (const j of rs.rnb.get(i)) { if ((i === s && j === t) || prev.has(j)) continue; prev.set(j, i); q.push(j); }
    }
    if (!prev.has(t)) continue;
    const cyc = [];
    for (let x = t; x !== -1; x = prev.get(x)) cyc.push(x);
    rings.add([...cyc].sort((a, b) => a - b).join(','));
  }
  const sizes = [...rings].map((r) => r.split(',').length).sort((a, b) => b - a).slice(0, rs.nRings);
  rs.sizes = sizes;
  return sizes;
}

// choose the unit of a scope
function chooseUnit(ctx, scope) {
  const groups = scopeGroups(ctx, scope);
  const nn = scope.top && scope.mode === 'parent' ? ctx.acylHydrazine : null;
  const infos = candidates(ctx, scope)
    .filter(U => !nn || U.type === 'chain' && U.elem === 'N' && U.atoms.length === 2 && U.atoms.every(i=>nn.has(i)))
    .map((U) => unitInfo(ctx, scope, U, groups))
    .filter(info => ![...info.inU].some(i => ctx.el(i) === 'N' && info.owned.has(i)));
  if (!infos.length) refuse('未找到可作为母体的链或环');
  const pmode = scope.mode === 'parent' || scope.mode === 'esterAcid' || scope.mode === 'esterAlc';
  let rings = infos.filter((x) => x.U.type === 'ring');
  let chains = infos.filter((x) => x.U.type === 'chain');
  // the most principal groups (P-44.1.1); then a ring before a chain
  // (P-44.1.2.2); then the senior ring (P-44.2, P-44.4)
  let best = null;
  if (pmode) {
    const maxPg = Math.max(...infos.map((x) => x.pg));
    rings = rings.filter((x) => x.pg === maxPg);
    chains = chains.filter((x) => x.pg === maxPg);
  }
  // the senior atom decides between chains of different elements and
  // between a ring and a chain (P-44.1.2: tetramethylsilane, trimethyl-
  // (phenyl)silane; 1-(trimethylsilyl)-1H-imidazole – N before Si); with the
  // same senior atom a ring comes first (P-44.1.2.2); between rings it is not
  // used (P-44.2)
  if (chains.length) {
    const rk = (x) => (x.U.type === 'ring' ? Math.max(...x.U.atoms.map((a) => ELEM_RANK[ctx.el(a)] || 0)) : ELEM_RANK[x.U.elem === 'SiO' || x.U.elem === 'SiS' ? 'Si' : x.U.elem || 'C']);
    const cRank = Math.max(...chains.map(rk));
    const rRank = rings.length ? Math.max(...rings.map(rk)) : -1;
    chains = chains.filter((x) => rk(x) === cRank);
    if (cRank > rRank) rings = [];
  }
  if (rings.length) {
    let rr = rings;
    if (rr.length > 1) {
      const sen = new Map(rr.map((x) => [x, ringSeniority(ctx, x)]));
      let top = rr[0];
      for (const x of rr) if (cmpArr(sen.get(x), sen.get(top)) > 0) top = x;
      rr = rr.filter((x) => cmpArr(sen.get(x), sen.get(top)) === 0);
      // Resolve only when every tied parent has a derived benzo-fusion
      // descriptor. Other fused systems keep the explicit refusal below.
      const fusionRank=new Map(rr.map(x=>[x,benzoFusionRank(x.rs)]));
      if(rr.length>1&&rr.every(x=>fusionRank.get(x).length)){
        const best=rr.reduce((a,b)=>cmpArr(fusionRank.get(a),fusionRank.get(b))>=0?a:b);
        rr=rr.filter(x=>cmpArr(fusionRank.get(x),fusionRank.get(best))===0);
      }
      // two different fused parents still alike (quinazoline / quinoxaline,
      // 1,3- / 1,2-benzoxazole): P-44.2.2.2.3 (c)–(e) compare the fusion
      // descriptors and the components (P-25.8.1), which for these retained
      // names do not agree with each other in the sources – not decided
      const fb = new Set(rr.filter((x) => x.rs.kind === 'fused').map((x) => x.rs.base?.en));
      if (fb.size > 1) refuse('含两种不同的稠环母体，二者谁作母体的次序当前规则只对部分母体对实现（如蒽与菲、喹啉与异喹啉），不命名');
    }
    if (rr.length > 1) {
      for (const c of rr) bestNumbering(ctx, scope, c);
      rr = keepMin(rr, (x) => x.best.ih);
      rr = keepMin(rr, (x) => x.best.suffix);
      rr = keepMin(rr, (x) => x.best.enyne);
      rr = keepMax(rr, (x) => x.br.length);
      rr = keepMin(rr, (x) => x.best.prefix);
      if (rr.length > 1) rr = keepMin(rr, (x) => firstCitedKey(ctx, x, x.best));
      if (rr.length > 1) rr = keepMin(rr, (x) => x.best.stereoLocs);
      if (rr.length > 1) rr = keepMin(rr, (x) => x.best.stereoRanks);
      if (rr.length > 1) rr = [[...rr].sort((a, b) => alnumCmp(prefixKey(ctx, a), prefixKey(ctx, b)))[0]];
    }
    best = rr[0];
  } else best = pickChain(ctx, scope, chains);
  // Chinese (CCS 2017 5.3.3, p. 159: "IUPAC—2013 … 环总是优先于链，对此本
  // 建议暂不采用"): between a ring and a chain with as many principal groups,
  // compare the number of atoms – 8-(3-甲酰基环己基)辛醛. The
  // heterocycle preference in §5.3.2 compares two *rings*; it
  // does not extend to a longer carbon chain in §5.3.3.
  if (pmode && scope.top && best.U.type === 'ring') {
    const all = infos.filter((x) => x.U.type === 'chain' && !x.U.elem && x.pg === best.pg);
    if (all.length) {
      const longest = Math.max(...all.map((x) => x.len));
      if (ctx.lang === 'zh' && longest > best.len) best = pickChain(ctx, scope, all);
      else if (ctx.lang === 'zh' && best.pg > 0 && longest === best.len) {
        const chain=pickChain(ctx,scope,all);
        if(chain.br.length>best.br.length)best=chain;
        else if(chain.br.length===best.br.length)ctx.zhWhy='环与链的主特性基团数、骨架原子数和取代基数都相同，暂无法唯一选取中文母体';
      }
    }
  }
  bestNumbering(ctx, scope, best);
  return best;
}
function pickChain(ctx, scope, chains) {
  {
    if (!chains.length) refuse('未找到可作为母体的链或环');
    chains = keepMax(chains, (x) => x.len);
    chains = keepMax(chains, (x) => x.nMult);
    chains = keepMax(chains, (x) => x.nDouble);
    if (chains.length > 1) {
      for (const c of chains) bestNumbering(ctx, scope, c);
      chains = keepMin(chains, (x) => x.best.suffix);
      chains = keepMin(chains, (x) => x.best.enyne);
      chains = keepMin(chains, (x) => x.best.eneNum);
      chains = keepMax(chains, (x) => x.br.length);
      chains = keepMin(chains, (x) => x.best.prefix);
      if (chains.length > 1) chains = keepMin(chains, (x) => firstCitedKey(ctx, x, x.best));
      if (chains.length > 1) chains = keepMin(chains, (x) => x.best.stereoLocs);
      if (chains.length > 1) chains = keepMin(chains, (x) => x.best.stereoRanks);
      // still a tie (two equal chains carrying the principal groups, one on
      // a ring N and one on a C): the name first in alphanumerical order –
      // letters, then the locants at the first difference – never the atom
      // order: 2-[1-(2-hydroxyethyl)-1H-pyrrol-2-yl]ethan-1-ol
      if (chains.length > 1) chains = [[...chains].sort((a, b) => alnumCmp(prefixKey(ctx, a), prefixKey(ctx, b)))[0]];
    }
    return chains[0];
  }
}

// ---------------------------------------------------------------- locants
// Are the locants needed (P-14.3.4)? Not when moving any prefix, suffix or
// multiple bond of this part elsewhere on its parent gives the same compound.
function needLocants(ctx, scope, info) {
  const v = info.best;
  const kind = suffixKind(ctx, scope, info);
  if (info.U.elem === 'SiS' && info.br.length) return true;
  // (several stereodescriptors of this part, or one while the compound has
  // other stereogenic units: they need their locants – (1E,2E)-1,2-
  // dibenzylidenehydrazine, (1E,2E)-N¹,N²-dihydroxyethane-1,2-diimine)
  if (v.stereo.length && v.stereo.some((x) => x[0] !== '') && (v.stereo.length > 1 || (scope.top && ctx.G.units > 1))) return true;
  // (a ring N⁺: its locant always – pyridin-1-ium)
  if (info.iumAt?.length || kind === 'ium') return true;
  // hydrazine as the parent: locants with two or more substituents
  // (1,1-dimethylhydrazine, 1,1-dimethyl-2-(propan-2-ylidene)hydrazine),
  // except in English for two ylidenes (di(propan-2-ylidene)hydrazine,
  // (butan-2-ylidene)(cyclohexylidene)hydrazine – P-68.3.1.2.3) and when
  // every position carries the same group; Chinese always (1,2-二异丙亚基
  // 乙氮烷, CCS 2017 p. 207)
  if (info.U.type === 'chain' && info.U.elem === 'N' && info.len === 2 && !v.ene.length && scope.mode === 'parent' && info.br.length >= 2) {
    const names = new Set(info.br.map((b) => nameSub(ctx, b.v, b.u, b.o).en));
    const full = info.U.atoms.every((a) => ctx.at[a].h === 0);
    if (full && names.size === 1 && info.br.every((b) => b.o === info.br[0].o) && !(ctx.lang === 'zh' && info.br[0].o === 2)) return false;
    if (ctx.lang === 'zh' || !info.br.every((b) => b.o === 2)) return true;
    return false;
  }
  if (info.U.type === 'ring') {
    const rs = info.rs;
    // (ring assemblies: always, P-14.3.3; hydro prefixes short of full
    // hydrogenation and added hydrogen: always)
    if (rs.kind === 'assembly') return true;
    if (v.added.length) return true;
    if (v.dehydro?.length || v.hydro.length && info.hs && info.hs.covered.size) return true;
    if (rs.kind !== 'mono' && (v.ene.length || v.yne.length)) return true;
    // (=O and the like on a mancude ring: the graph moves below need two
    // hydrogens at the new place, which a mancude ring does not offer)
    if (info.style === 'mancude' && (info.E.size || info.on.some((x) => x.g.exo) || info.br.some((b) => b.o === 2))) return true;
    // Heterocycles and ring systems other than benzene and the cycloalkanes:
    // locants are cited for anything attached (pyrazine-2-carboxylic acid,
    // 2-methyloxirane, adamantan-2-one, 2-[(pyridin-3-yl)oxy]pyrazine – the
    // examples of P-14.3.4.3 and of the PINs elsewhere do not agree on
    // single substitution of a symmetric heterocycle; a locant is never
    // wrong) – except when every substitutable position carries the same
    // group and nothing substitutable is left anywhere in the compound
    // (P-14.3.4.5: dichlorotrioxetane, trichloro-1,3,5-triazine; hydrogen on
    // O / S and of a formyl group does not count, every other does:
    // 1,5-dimethyl-1H-tetrazole, 1,3,5-triazine-2,4,6-triamine)
    // (a replacement-named ring with double bonds: their locants always –
    // 1-oxacyclododec-2-ene; omission is for cycloalkenes only)
    if (rs.kind === 'mono' && rs.hetero && (v.ene.length || v.yne.length)) return true;
    if (rs.kind !== 'benzene' && !(rs.kind === 'mono' && !rs.hetero)) {
      const any = info.br.length || info.on.length || scope.mode === 'sub' || scope.mode === 'acyl';
      if (!any) return false;
      const formyl = (a) => ctx.el(a) === 'C' && ctx.at[a].h === 1 && ctx.at[a].nb.some((x) => x.o === 2 && ctx.el(x.to) === 'O');
      const left = [...scope.atoms].some((a) => ctx.at[a].h > 0 && !['O', 'S', 'Se', 'Te'].includes(ctx.el(a)) && !formyl(a));
      const full = !left && info.U.atoms.every((a) => ctx.at[a].h === 0);
      const names = new Set([...info.br.map((b) => nameSub(ctx, b.v, b.u, b.o).en), ...info.on.map((x) => 's:' + x.g.kind)]);
      return !(full && names.size === 1 && scope.mode !== 'sub' && scope.mode !== 'acyl');
    }
  }
  // Multiple bonds (ene / yne endings, not prefixes or suffixes) are always
  // located (but-1-en-3-yne, prop-2-enoic acid, propa-1,2-diene), except in
  // a two-atom chain (chloroethene, 1,1-dichloroethene: never cited, see
  // the words below) and in unsubstituted propene, propyne and rings with
  // one multiple bond (cyclohexene) – P-14.3.4.2
  // Exchanging one double attachment and a single group plus H can
  // evade the graph moves below. Cite distinct occupied chain positions
  // explicitly, including the two internal sites of a substituted diacid.
  if(!ctx.legacyConnections&&info.U.type==='chain'&&!info.U.elem&&
     info.br.some(b=>b.o===2&&info.br.some(x=>x.u!==b.u&&x.o===1)))return true;
  const multi = v.ene.length + v.yne.length;
  if (multi && !(info.U.type === 'chain' && info.len <= 2)) {
    const bare = !info.br.length && !info.nbr.length && !kind && multi === 1;
    if (!(bare && (info.U.type === 'ring' || info.len === 3))) return true;
  }
  // the part as a graph
  const ids = [...scope.atoms];
  const loc = new Map(ids.map((a, i) => [a, i]));
  const nodes = ids.map((a) => ({ lab: `${ctx.el(a)}${ctx.at[a].charge || ''}`, h: ctx.at[a].h, nb: ctx.at[a].nb.filter((x) => loc.has(x.to)).map((x) => ({ to: loc.get(x.to), o: x.o })) }));
  const pseudo = (lab, to, o) => { const p = nodes.length; nodes.push({ lab, h: 0, nb: [{ to, o }] }); nodes[to].nb.push({ to: p, o }); return p; };
  let star = -1;
  if (scope.mode === 'sub') star = pseudo('*' + (scope.sfx || ''), loc.get(scope.root), scope.k);
  if (scope.mode === 'acyl') star = pseudo('*', loc.get(scope.root), 1);
  if (scope.mode === 'esterAcid') for (const e of [...ctx.grp.ester, ...ctx.grp.sester]) if (loc.has(e.o)) pseudo('R', loc.get(e.o), 1);
  const key = () => graphKey(nodes.map((x) => ({ lab: x.lab + ':' + x.h, nb: x.nb })));
  const base = key();
  const unit = info.U.atoms.map((a) => loc.get(a));
  // terminal functional carbons take no substituent
  const fixed = new Set(info.on.filter((x) => x.g.c != null && TERMINAL.has(x.g.kind) && x.site === x.g.c).map((x) => loc.get(x.g.c)));
  const targets = unit.filter((t) => !fixed.has(t));
  const nTargets = info.on.flatMap((x) => [x.g.nAtom, x.g.nAtom2]).filter((a) => a != null).map((a) => loc.get(a));
  const unlink = (a, b) => { nodes[a].nb = nodes[a].nb.filter((e) => e.to !== b); nodes[b].nb = nodes[b].nb.filter((e) => e.to !== a); };
  const link = (a, b, o) => { nodes[a].nb.push({ to: b, o }); nodes[b].nb.push({ to: a, o }); };
  // move what hangs on `from` by bond (from, x, o) to each target; true if
  // that gives another compound
  const tryMove = (from, x, o, tg) => {
    for (const t of tg) {
      if (t === from || nodes[t].h < o) continue;
      tick(ctx, nodes.length);
      unlink(from, x); nodes[from].h += o;
      link(t, x, o); nodes[t].h -= o;
      const k2 = key();
      unlink(t, x); nodes[t].h += o;
      link(from, x, o); nodes[from].h -= o;
      if (k2 !== base) return true;
    }
    return false;
  };
  for (const b of info.br) if (tryMove(loc.get(b.u), loc.get(b.v), b.o, [...targets, ...nTargets])) return true;
  for (const { g, site } of info.on) {
    if (g.c != null && TERMINAL.has(g.kind) && site === g.c && !g.sulfur) continue;
    if (g.c == null && !g.owned.length) continue; // (ium, N-oxide: the atom itself)
    if (g.exo) { if (tryMove(loc.get(g.c), loc.get(g.owned[0]), 2, targets)) return true; continue; }
    const x = g.c != null ? g.c : g.owned[0];
    if (tryMove(loc.get(site), loc.get(x), 1, targets)) return true;
  }
  // (the free valence of an alkyl-type name – propyl, cyclohexyl, phenyl,
  // propylidene – is at 1 by the name itself: heptafluoropropyl is not
  // heptafluoropropan-2-yl, so it does not call for locants)
  const sat = !v.ene.length && !v.yne.length;
  const alkylType = scope.mode === 'sub' && !scope.sfx && (info.benzene || (sat && v.suffix[0] === 1 && (info.U.type === 'chain' || (info.rs.kind === 'mono' && !info.rs.hetero))));
  if (alkylType) star = -1;
  if (star >= 0) {
    const from = loc.get(scope.mode === 'acyl' && info.U.type === 'ring' ? scope.anchor : scope.root);
    const x = scope.mode === 'acyl' && info.U.type === 'ring' ? loc.get(scope.root) : star;
    if (scope.mode === 'sub' || info.U.type === 'ring') if (tryMove(from, x, scope.mode === 'sub' ? scope.k : 1, targets)) return true;
  }
  // multiple bonds moved along the unit (chains and monocycles)
  if (!info.arom && (info.U.type === 'chain' || info.rs.kind === 'mono')) {
    const k = unit.length;
    const nb = info.U.type === 'ring' ? k : k - 1;
    const getO = (a, b) => nodes[a].nb.find((e) => e.to === b)?.o || 0;
    const setO = (a, b, o) => { nodes[a].nb.find((e) => e.to === b).o = o; nodes[b].nb.find((e) => e.to === a).o = o; };
    const cyc = info.U.type === 'ring' ? info.rs.cycle.map((a) => loc.get(a)) : unit;
    for (let i = 0; i < nb; i++) {
      const a = cyc[i], b = cyc[(i + 1) % k];
      const o = getO(a, b);
      if (o < 2) continue;
      for (let j = 0; j < nb; j++) {
        if (j === i) continue;
        const c = cyc[j], d = cyc[(j + 1) % k];
        if (getO(c, d) !== 1) continue;
        const add = o - 1;
        setO(a, b, 1); nodes[a].h += add; nodes[b].h += add;
        let k2 = null;
        if (nodes[c].h >= add && nodes[d].h >= add) {
          setO(c, d, o); nodes[c].h -= add; nodes[d].h -= add;
          k2 = key();
          setO(c, d, 1); nodes[c].h += add; nodes[d].h += add;
        }
        setO(a, b, o); nodes[a].h -= add; nodes[b].h -= add;
        tick(ctx, nodes.length);
        if (k2 && k2 !== base) return true;
      }
    }
  }
  // Fully substituted parents: no hydrogen to move a group to, but two
  // different groups can trade places (a suffix and a prefix, the free
  // valence and a prefix, a prefix on N and one on C; =O against two single
  // groups on another atom): heptafluoropropan-2-ol and -1-ol,
  // 3,4,5,6-tetrachlorobenzene-1,2-diol and its 1,3- and 1,4-isomers,
  // (heptafluoropropan-2-yl), 2,2-dichloro-N,N-dimethylacetamide. Locants
  // are omitted only when no such exchange gives another compound
  // (P-14.3.4). A chain's own end groups (butanoic acid) do not take part.
  const att = [];
  for (const b of [...info.br, ...info.nbr]) att.push({ u: loc.get(b.u), x: loc.get(b.v), o: b.o, n: 'p:' + nameSub(ctx, b.v, b.u, b.o).en });
  for (const { g, site } of info.on) {
    if (g.c != null && TERMINAL.has(g.kind) && site === g.c && !g.sulfur) continue;
    if (g.c == null && !g.owned.length) continue;
    if (g.exo) att.push({ u: loc.get(g.c), x: loc.get(g.owned[0]), o: 2, n: 's:' + g.kind });
    else att.push({ u: loc.get(site), x: loc.get(g.c != null ? g.c : g.owned[0]), o: 1, n: 's:' + g.kind });
  }
  if (star >= 0 && (scope.mode === 'sub' || info.U.type === 'ring')) {
    const ring = scope.mode === 'acyl' && info.U.type === 'ring';
    att.push({ u: loc.get(ring ? scope.anchor : scope.root), x: ring ? loc.get(scope.root) : star, o: scope.mode === 'sub' ? scope.k : 1, n: '*' });
  }
  // (two groups that touch – a prefix on the N of the principal amine and
  // that amine – or would end up bonded twice do not trade places)
  const bonded = (a, b) => nodes[a].nb.some((e) => e.to === b);
  const apart = (A, B) => A.u !== B.u && A.u !== B.x && A.x !== B.u && A.x !== B.x && !bonded(A.u, B.x) && !bonded(B.u, A.x);
  const swapKey = (A, B) => {
    unlink(A.u, A.x); unlink(B.u, B.x); link(A.u, B.x, B.o); link(B.u, A.x, A.o);
    const k2 = key();
    unlink(A.u, B.x); unlink(B.u, A.x); link(A.u, A.x, A.o); link(B.u, B.x, B.o);
    tick(ctx, nodes.length);
    return k2;
  };
  for (let i = 0; i < att.length; i++) for (let j = i + 1; j < att.length; j++) {
    const A = att[i], B = att[j];
    if (A.n === B.n || A.o !== B.o || !apart(A, B)) continue;
    if (swapKey(A, B) !== base) return true;
  }
  for (const A of att) {
    if (A.o !== 2) continue;
    const at = new Map();
    for (const B of att) if (B.o === 1 && apart(A, B)) { if (!at.has(B.u)) at.set(B.u, []); at.get(B.u).push(B); }
    for (const [w, list] of at) for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) {
      const B = list[p], C = list[q];
      if (B.x === C.x || bonded(A.u, C.x)) continue;
      unlink(A.u, A.x); unlink(w, B.x); unlink(w, C.x);
      link(w, A.x, 2); link(A.u, B.x, 1); link(A.u, C.x, 1);
      const k2 = key();
      unlink(w, A.x); unlink(A.u, B.x); unlink(A.u, C.x);
      link(A.u, A.x, 2); link(w, B.x, 1); link(w, C.x, 1);
      tick(ctx, nodes.length);
      if (k2 !== base) return true;
    }
  }
  return false;
}

function suffixKind(ctx, scope, info) {
  if (scope.mode === 'sub') return scope.sfx || (scope.k === 2 ? 'ylidene' : 'yl');
  if (scope.mode === 'acyl') return 'acyl';
  if (scope.mode === 'esterAlc') return 'diyl';
  if (scope.mode === 'esterAcid') return scope.P === 'iester' ? (scope.thio ? 'imidothioateAcid' : 'imidateAcid') : scope.dithio ? 'dithioesterAcid' : scope.thiono ? 'thioesterAcid' : scope.P === 'sfinester' ? 'sfinesterAcid' : scope.P === 'sester' ? 'sesterAcid' : scope.thio ? 'thioesterAcid' : scope.peroxy ? 'peresterAcid' : 'esterAcid';
  if (scope.P === 'hydrazide' && info.on.some((x) => x.g.thio)) {
    if (!info.on.every((x) => x.g.thio)) refuse('羰基与硫代羰基酰肼的该组合暂不支持');
    return 'thiohydrazide';
  }
  return info.pg ? scope.P : null;
}

// ---------------------------------------------------------------- parts
// a named part: unit, numbering, suffix, prefixes – then words
// A chosen parent, its suffix atoms and its explicitly named branches must
// account for the whole scope. In particular, owning the N at a carbonyl
// cannot silently swallow the rest of an attached nitrogen chain.
function checkPartCoverage(ctx, scope, info) {
  if ([...info.inU].some(i => ctx.el(i) === 'N' && info.owned.has(i))) refuse('名称中的氮原子归属重复');
  const covered = new Set([...info.inU, ...info.owned]);
  const owners = new Map([...covered].map(i => [i, 0]));
  const attachments = new Set();
  let branch = 0;
  for (const b of [...info.br, ...info.nbr]) {
    branch++;
    attachments.add(bk(b.u, b.v));
    for (const atom of subtree(ctx, b.v, b.u)) if (scope.atoms.has(atom)) {
      if (covered.has(atom)) refuse('名称中的连接片段归属重复');
      covered.add(atom);
      owners.set(atom, branch);
    }
  }
  if ([...scope.atoms].some(atom => !covered.has(atom))) refuse('该结构有无法完整命名的连接片段');
  for (const i of scope.atoms) for (const x of ctx.at[i].nb) {
    if (scope.atoms.has(x.to) && owners.get(i) !== owners.get(x.to) && !attachments.has(bk(i, x.to))) refuse('该结构有无法完整命名的连接键');
  }
}

function buildPart(ctx, scope) {
  const info = chooseUnit(ctx, scope);
  checkPartCoverage(ctx, scope, info);
  const v = info.best;
  const kind = suffixKind(ctx, scope, info);
  const carbo = !!kind && (info.U.type === 'ring' || !!info.U.elem || scope.carbo || CARBO_KIND.has(kind)) && !['yl', 'ylidene', 'ketone', 'thione', 'selone', 'tellone', 'alcohol', 'thiol', 'selenol', 'tellurol', 'hydroperoxide', 'sothiol', 'ssh', 'amine', 'imine', 'diyl', 'noxide', 'ium', 'olate', 'thiolate', 'selenolate', 'tellurolate', 'aminium', 'iminium'].includes(kind);
  const cite = needLocants(ctx, scope, info);
  const prefixes = info.br.map((b) => ({ name: nameSub(ctx, b.v, b.u, b.o), loc: v.pos.get(b.u) }));
  // N-prefixes: N, or N¹, N³ … with several N-bearing principal groups
  // (P-16.9.2). For geminal groups P-62.2.4.1.2 / P-66.1.1.3.1.2
  // combine a primed element locant with the attachment-position superscript.
  const nsites = info.on.filter((x) => x.g.nAtom != null);
  const geminalPrimes = new Map(), nBySite = new Map();
  for (const x of nsites) {
    const L = v.pos.get(x.site);
    if (!nBySite.has(L)) nBySite.set(L, []);
    nBySite.get(L).push(x);
  }
  for (const same of nBySite.values()) if (same.length > 1 && info.nbr.some((b) => same.some((x) => x.g === b.g))) {
    if (same.some((x) => x.g.nAtoms?.length > 1 || x.g.nAtom2 != null)) refuse('同位点多个多氮特性基团的复合位次暂不支持');
    const rows = same.map((x) => ({ ...x, branches: info.nbr.filter((b) => b.g === x.g).map((b) => nameSub(ctx, b.v, b.u, b.o)).sort(alphaCmp) }));
    rows.sort((a, b) => {
      const degree = b.branches.length - a.branches.length;
      if (degree) return degree;
      const ak = a.branches.map(alphaKey).join(';'), bk = b.branches.map(alphaKey).join(';');
      return ak < bk ? -1 : ak > bk ? 1 : 0;
    });
    rows.forEach((x, prime) => geminalPrimes.set(x.g, prime));
  }
  const nprefixes = info.nbr.map((b) => {
    const prime = geminalPrimes.has(b.g) ? geminalPrimes.get(b.g) : (b.prime || 0);
    const N = renderLocant(elementLocant('N', { primes: prime }));
    // (an ylidene on that N carries the descriptor of its C=N: N′-[(E)-
    // benzylidene]benzohydrazide)
    const name = b.o === 2 ? withBondStereo(ctx, nameSub(ctx, b.v, b.u, b.o), b.u, b.v) : nameSub(ctx, b.v, b.u, b.o);
    if (nsites.length < 2) return { name, loc: N, typedLoc: elementLocant('N', { primes: prime }) };
    const L = v.pos.get(nsites.find((x) => x.g === b.g).site);
    const typedLoc = elementLocant('N', { primes: prime, superscript: numericLocantFromRingKey(L) });
    return { name, loc: renderLocant(typedLoc), typedLoc, nkey: L };
  });
  // (the cumulative suffix ium of ring N⁺ atoms: -1-ium, -1,4-diium; 吡啶-1-
  // 正离子, -1,2-双正离子 – CCS 2017 p. 265)
  const iumL = [...(v.ium || []), ...(kind === 'ium' ? v.suffix : [])].sort((a, b) => a - b);
  const iumEn = iumL.length ? `-${J(iumL)}-${iumL.length > 1 ? enMult(iumL.length) : ''}ium` : '';
  const iumZh = iumL.length ? `-${J(iumL)}-${iumL.length > 1 ? (iumL.length === 2 ? '双' : iumL.length === 3 ? '叁' : zhNum(iumL.length)) : ''}正离子` : '';
  return { scope, info, kind, carbo, cite, v, prefixes, nprefixes, size: info.len, type: info.U.type, elem: info.U.elem || null, benzene: !!info.benzene, rs: info.rs, style: info.style, iumEn, iumZh };
}

// the stereo units a name cites (atom 'a…', bond 'b…'), gathered up
const uni = (...xs) => { const s = new Set(); for (const x of xs) if (x?.st) for (const y of x.st) s.add(y); return s; };

// hydride + endings + suffix, English (chains, cycloalkanes and other
// saturated parents: cyclo-, spiro[…]-, bicyclo[…]- with replacement prefixes)
function enWord(part, sfxCount, kindWord, locs) {
  const n = part.size;
  const cite = part.cite;
  const v = part.v;
  // (the final 'a' of tetra, penta… goes before a suffix in a vowel:
  // butane-1,2,3,4-tetrol, benzenehexol, benzene-1,2,4,5-tetramine –
  // P-63.1.2, P-62.2.4.1.2; not before the endings ene, yne: octatetraene)
  let mult = kindWord == null ? '' : enMult(sfxCount);
  if (kindWord != null && mult.endsWith('a') && /^[aeiou]/.test(kindWord)) mult = mult.slice(0, -1);
  const sfx = kindWord == null ? null : { word: mult + kindWord, text: (cite && locs ? `-${J(locs)}-` : '') + mult + kindWord };
  if (part.benzene) return 'benzene' + (sfx ? sfx.text : '');
  // (cubane: a retained von Baeyer name, P-23.7 – its own stem)
  const stem = part.rs?.retainedStem ? part.rs.retainedStem.en : (part.type === 'ring' ? ringStem(part).en : '') + enStem(n);
  const ends = [];
  if (v.ene.length) ends.push({ locs: v.ene, w: 'en' });
  if (v.yne.length) ends.push({ locs: v.yne, w: 'yn' });
  let s;
  // (a ring N⁺: -1-ium before the suffix – 1-methyl-1-azabicyclo[2.2.1]-
  // heptan-1-ium)
  const ium = part.iumEn || '';
  const iumV = ium && vowelStart(ium.replace(/^-[^-]*-/, ''));
  if (!ends.length) s = stem + 'an' + (iumV || (!ium && sfx && vowelStart(sfx.word)) ? '' : 'e');
  else {
    s = stem + (ends[0].locs.length > 1 ? 'a' : '');
    ends.forEach((e, i) => {
      const next = i + 1 < ends.length ? enMult(ends[i + 1].locs.length) + ends[i + 1].w : ium ? 'ium' : sfx?.word;
      s += (cite && n > 2 ? `-${J(e.locs)}-` : '') + enMult(e.locs.length) + e.w + (next && vowelStart(next) ? '' : 'e');
    });
  }
  return s + ium + (sfx ? sfx.text : '');
}

// the stem in front of the alkane name of a ring unit named with ene / yne
// endings: cyclo, spiro[4.5], bicyclo[2.2.1], with replacement prefixes
// (1-oxa, 2-oxa-5-aza) from the numbering
function ringStem(part) {
  const rs = part.rs;
  if (!rs || rs.kind === 'benzene') return { en: 'cyclo', zh: '环' };
  const rp = rs.hetero ? replacementPrefix(part.ctxEl, part.v.order, part.v.pos) : { en: '', zh: '' };
  // (one heteroatom and no other locant in the name: its '1' is omitted,
  // azacycloundecane – P-22.2.3.2.1)
  if (rs.kind === 'mono' && !part.cite && part.v.order.filter((a) => part.ctxEl(a) !== 'C').length === 1) return { en: rp.en.replace(/^1-/, '') + 'cyclo', zh: rp.zh.replace(/^1-/, '') + '环' };
  if (rs.kind === 'mono') return { en: rp.en + 'cyclo', zh: rp.zh + '环' };
  return { en: rp.en + rs.stem.en, zh: rp.zh + rs.stem.zh };
}

// CCS §6.3.1.2. Distinguish the aromatic site, including fused parents.
const phenolEnding=kind=>({alcohol:'酚',olate:'酚',thiol:'硫酚',thiolate:'硫酚',
  selenol:'硒酚',selenolate:'硒酚',tellurol:'碲酚',tellurolate:'碲酚'})[kind];

// hydride + endings + suffix, Chinese
function zhWord(part, sfxCount, kindWord, locs, keepAne) {
  const n = part.size;
  const cite = part.cite;
  const v = part.v;
  const sfx = kindWord == null ? '' : (cite && locs ? `-${J(locs)}-` : '') + zhMult(sfxCount) + kindWord;
  if (part.benzene) return '苯' + sfx;
  let s = part.rs?.retainedStem ? part.rs.retainedStem.zh : (part.type === 'ring' ? ringStem(part).zh : '') + zhStem(n);
  // (an unsaturated parent of more than ten atoms: 十一碳-1-烯, 环十二碳烯)
  if ((v.ene.length || v.yne.length) && n > 10) s += '碳';
  if (!v.ene.length && !v.yne.length) { if (!kindWord || keepAne || (n>10 && !part.rs?.retainedStem)) s += '烷'; }
  else {
    if (v.ene.length) s += (cite && n > 2 ? `-${J(v.ene)}-` : '') + zhMult(v.ene.length) + '烯';
    if (v.yne.length) s += (cite && n > 2 ? `-${J(v.yne)}-` : '') + zhMult(v.yne.length) + '炔';
  }
  return s + (part.iumZh || '') + sfx;
}

// why a suffix has no Chinese form
const zhNoSuffix = (kind) => (kind === 'thioamide' ? '硫代酰胺的中文名称当前规则暂不给出，只给英文名' : '该基团的中文写法');

// the parent word of a part (with its suffix) in both languages;
// variant: for acyl parts 'acyl' | 'amido' | 'oxy' | 'acid' | 'halide'
function parentWords(ctx, part, variant = null) {
  let r = parentWords0(ctx, part, variant);
  const kind = part.kind === 'acyl' && variant ? variant : part.kind;
  // CCS 2017 p. 223, P-65.1.5. Two terminal –C(O)SH groups
  // cannot be written as dithioic acid: that describes one –C(S)SH.
  // Keep the multiplier outside the element-replacement descriptor.
  if (!ctx.formerGroupSites && part.info.pg > 1 && ['thioSacid','thioOacid','dithioacid'].includes(kind)) {
    const n=part.info.pg, form=part.carbo?1:0, suffix=SUFFIX[kind];
    if (r.zh) {
      const tail=zhMult(n)+suffix.zh[form];
      if (!r.zh.endsWith(tail)) refuse('请核对硫代羧基的数量与位次');
      r.zh=r.zh.slice(0,-tail.length)+zhMult(n)+suffix.zh[form].replace(/^(二?硫代甲?)/,'($1)');
    }
    if (!part.carbo) {
      const tail=enMult(n)+suffix.en[0];
      if (n!==2 || !r.en.endsWith(tail)) refuse('请核对硫代羧基的数量与位次');
      r.en=r.en.slice(0,-tail.length)+'bis('+suffix.en[0]+')';
    }
  }
  if (kind === 'sothiol') {
    if (part.info.pg > 1) refuse('多个 SO-过氧硫醇基的组合暂不支持');
    r = { ...r, en: r.en.replace(/([^-])SO-thioperoxol$/, '$1-SO-thioperoxol'), zh: r.zh?.replace(/([^-])O-硫代过氧醇$/, '$1-O-硫代过氧醇') };
  }
  // (bis, tris before the compound suffixes olate, thiolate, aminium,
  // iminium: benzene-1,2-bis(olate), ethane-1,2-bis(aminium) – P-70.3.2)
  if (['olate', 'thiolate', 'selenolate', 'tellurolate', 'aminium', 'iminium'].includes(kind) && part.info.pg > 1) {
    const m = r.en.match(/(di|tri|tetr|tetra|pent|penta|hex|hexa)(olate|thiolate|selenolate|tellurolate|aminium|iminium)$/);
    if (m) r = { ...r, en: r.en.slice(0, -m[0].length) + enBis(part.info.pg) + '(' + m[2] + ')' };
    // CCS 2017 pp. 14 and 268–269. Count the actual deprotonated
    // groups, including in salts. A residual OH/SH remains a prefix.
    if (kind.endsWith('olate') && r.zh) {
      const count=part.info.pg, multiplier=repeatedIons[count];
      if (multiplier) r={...r, zh:r.zh.replace(new RegExp(zhMult(count)+'([硫硒碲]?[醇酚])$'),multiplier+'$1')};
    }
  }
  if ((kind === 'peracid' || kind === 'peresterAcid') && r.zh) {
    // peroxy acids in Chinese: 过氧 before the acid name – 过氧乙酸,
    // 过氧丙酸, 过氧苯甲酸; before 甲酸 of a carbo name – 环己烷过氧甲酸
    // (CCS 2017 pp. 149, 219–220); several peroxy groups later
    if (part.info.pg > 1) return { ...r, zh: null, zhWhy: '多个过氧羧基的中文写法（单过氧、二过氧），当前规则暂不给中文名' };
    const zh = part.benzene ? '过氧苯甲酸' : part.carbo && /甲酸$/.test(r.zh) ? r.zh.replace(/甲酸$/, '过氧甲酸') : '过氧' + r.zh;
    return { ...r, zh, zv: [...(r.zv || []), ZV.peroxy] };
  }
  return r;
}
function parentWords0(ctx, part, variant = null) {
  const kind = part.kind === 'acyl' && variant ? variant : part.kind;
  const v = part.v;
  if(kind==='diyl'&&part.scope.carbonIon){
    const loc=part.size>1?'-'+J(v.suffix)+'-':'';
    return {en:enWord(part,0,null,null)+loc,zh:(part.size===1&&!part.elem?'甲':zhWord(part,0,null,null,false))+loc};
  }
  // (methylene, 1,4-phenylene: P-29.6.2.3)
  if (kind === 'diyl' && part.info.pg === 2 && part.benzene) return { en: `${J(v.suffix)}-phenylene`, zh: `苯-${J(v.suffix)}-叉基` };
  if (kind === 'diyl' && part.info.pg === 2 && part.type === 'chain' && part.size === 1 && !v.ene.length) return { en: 'methylene', zh: '甲叉基' };
  // CCS 2017 1.2.3.2, pp. 10–11: two single attachments use 叉基.
  // partName checks each numbered prefix separately on the saturated C1–C10 chain.
  if (kind === 'diyl' && part.info.pg === 2 && part.type === 'chain' && !part.elem && part.size <= 10 && !v.ene.length && !v.yne.length && !part.nprefixes.length) {
    return { en: enWord(part, 2, SUFFIX.diyl.en[0], v.suffix), zh: `${zhStem(part.size)}-${J(v.suffix)}-叉基` };
  }
  // (a chain's own end carbon: butanoic acid, propanoyl – never a locant)
  const terminal = part.type === 'chain' && !part.carbo && (TERMINAL.has(kind) || ['esterAcid', 'thioesterAcid', 'dithioesterAcid', 'imidateAcid', 'imidothioateAcid', 'acyl', 'amido', 'oxy'].includes(kind));
  // (nor on a one-atom chain: 1-phenylmethanamine, P-14.3.4.2)
  const sufLocs = part.kind && !terminal && !(part.type === 'chain' && part.size === 1) ? v.suffix : null;
  const count = part.kind && part.scope.mode !== 'acyl' && !['yl', 'ylidene', 'acyl', 'amido', 'oxy', 'sulfonyl', 'sulfinyl'].includes(kind) ? part.info.pg : 1;
  const sat = !v.ene.length && !v.yne.length;
  const pref = part.prefixes.length + part.nprefixes.length;
  if (part.type === 'ring' && (part.rs.kind === 'assembly' || (part.style !== 'benzene' && !(part.rs.kind === 'mono' && part.style === 'ene' && !part.rs.repl)))) return ringWords(ctx, part, kind, count, sufLocs);
  if (part.type === 'chain' && part.elem) return heteroChainWords(ctx, part, kind, count, sufLocs);
  // retained names
  if (kind && part.benzene && count === 1 && BENZENE_ONE[kind] && !part.noRetained) return { en: BENZENE_ONE[kind][0], zh: BENZENE_ONE[kind][1], retained: true, alk: kind === 'yl' ? 'phenyl' : null };
  if (kind && part.type === 'chain' && !part.carbo && count === 1 && !part.noRetained) {
    if (part.size === 1 && C1_ONE[kind]) return { en: C1_ONE[kind][0], zh: C1_ONE[kind][1], retained: true };
    if (part.size === 2 && C2_ONE[kind]) return { en: C2_ONE[kind][0], zh: C2_ONE[kind][1], retained: true };
  }
  if (kind === 'acid' && part.type === 'chain' && !part.carbo && count === 2 && part.size === 2) return { en: 'oxalic acid', zh: '乙二酸', retained: true };
  if ((kind === 'esterAcid' || kind === 'carboxylate') && part.type === 'chain' && !part.carbo && count === 2 && part.size === 2) return { en: 'oxalate', zh: '乙二酸', retained: true };
  if (kind === 'halide' && part.type === 'chain' && !part.carbo && count === 2 && part.size === 2) return { en: 'oxalyl', zh: '乙二酰', retained: true };
  if (!kind && part.type === 'chain' && part.size === 2 && v.yne.length === 1 && !pref) return { en: 'acetylene', zh: '乙炔', retained: true };
  // substituent forms: alkyl (free valence at C1 of a saturated chain or ring)
  if (kind === 'yl' || kind === 'ylidene') {
    const atOne = v.suffix[0] === 1;
    if (part.benzene) return { en: 'phenyl', zh: '苯基', alk: 'phenyl' };
    if (sat && atOne) {
      const stem = (part.type === 'ring' ? 'cyclo' : '') + enStem(part.size);
      const zs = (part.type === 'ring' ? '环' : '') + zhStem(part.size) + (part.size>10?'烷':'');
      if (kind === 'yl') return { en: stem + 'yl', zh: zs + '基', alk: part.type === 'chain' && part.size <= 4 ? 'alkyl' : null };
      // (环丙亚基环己烷, 环己亚基甲酮: CCS 2017 pp. 115, 202)
      return { en: stem + 'ylidene', zh: part.type === 'chain' && part.size <= 2 ? zs + '亚基' : part.type === 'chain' ? zs + '-1-亚基' : zs + '亚基' };
    }
  }
  const S = SUFFIX[kind] || null;
  const form = part.carbo ? 1 : 0;
  const en = enWord(part, count, S ? S.en[form] : null, sufLocs);
  if (S && S.zh[form] == null) return { en, zh: null, zhWhy: zhNoSuffix(kind) };
  // (phenols and benzenethiols: 酚, 硫酚)
  const zs = (part.benzene&&phenolEnding(kind)) || (S ? S.zh[form] : null);
  const zh = zhWord(part, count, zs, sufLocs, (part.type === 'ring' && (part.carbo || ['thiolate','selenolate','tellurolate'].includes(kind))) || kind === 'imine' || kind === 'iminium' || kind === 'sothiol');
  const zv = part.type === 'ring' && part.rs?.kind === 'mono' && part.rs.repl ? [ZV.repl] : [];
  if (['sacid', 'sesterAcid', 'samide', 'shalide', 'thiol', 'thione'].includes(kind)) zv.push(ZV.sulfur);
  if (kind === 'imine') zv.push(ZV.imine);
  return { en, zh, zv };
}

// A chain parent hydride of another element (P-21.2, P-68.2): silane,
// disilane …; as a substituent silyl, disilanyl, trisilan-2-yl; with a
// suffix trimethylsilanol, diphenylsilanediol, ethyl(methyl)(propyl)-
// silanecarboxylic acid. Chinese (CCS 2017 6.6.1.1: 硅烷, 戊硅烷, 甲硅基,
// 乙硅基; 三甲基硅基 p. 270; 二硅烷甲酸 p. 213)
function heteroChainWords(ctx, part, kind, count, sufLocs) {
  if (part.elem === 'N') return nChainWords(ctx, part, kind, count, sufLocs);
  if (part.elem === 'S') return sChainWords(ctx, part, kind, count, sufLocs);
  const H = HETERO_CHAIN[part.elem];
  const n = part.size, v = part.v;
  if (v.ene.length || v.yne.length) refuse('含不饱和的硅链等，当前命名规则暂不支持');
  // (siloxanes count their Si atoms with plain numerals: 二硅氧烷)
  const nSi = H.alt ? (n + 1) / 2 : n;
  const enBase = H.alt ? enMult(nSi) + H.en : (n > 1 ? enMult(n) : '') + H.en;
  const zhBase = H.alt ? zhNum(nSi) + H.zh : n > 1 ? zhStemSi(n) + H.zh : H.zh;
  if (H.alt && kind === 'yl') {
    if (v.suffix[0] === 1) return { en: enBase.replace(/e$/, '') + 'yl', zh: zhBase + '基', zv: [ZV.si] };
    return { en: `${enBase.replace(/e$/, '')}-${J(sufLocs)}-yl`, zh: `${zhBase}-${J(sufLocs)}-基`, zv: [ZV.si] };
  }
  const zv = [ZV.si];
  if (kind === 'yl') {
    if (n === 1) return { en: H.yl[0], zh: part.prefixes.length ? H.yl[1] : H.yl1, zv };
    if (v.suffix[0] === 1) return { en: enBase.replace(/e$/, '') + 'yl', zh: H.ylN(n), zv };
    return { en: `${enBase.replace(/e$/, '')}-${J(sufLocs)}-yl`, zh: `${zhBase}-${J(sufLocs)}-基`, zv };
  }
  if (kind === 'ylidene') refuse('含硅亚基等取代基，当前命名规则暂不支持');
  const S = SUFFIX[kind] || null;
  if (!S) return { en: enBase, zh: zhBase, zv };
  const form = TERMINAL.has(kind) || part.carbo ? 1 : 0;
  let mult = enMult(count);
  const w = S.en[form];
  if (mult.endsWith('a') && /^[aeiou]/.test(w)) mult = mult.slice(0, -1);
  const sw = mult + w;
  const loc = part.cite && sufLocs && n > 1 ? `-${J(sufLocs)}-` : '';
  const en = (vowelStart(sw) ? enBase.replace(/e$/, '') : enBase) + loc + sw;
  const zw = S.zh[form];
  if (zw == null) return { en, zh: null, zhWhy: zhNoSuffix(kind), zv };
  // (醇, 胺: in place of 烷 – 三甲基硅醇; 甲酸, 甲酰胺: after it – 二硅烷甲酸)
  const zh = (/^甲/.test(zw) ? zhBase : zhBase.replace(/烷$/, '')) + loc + zhMult(count) + zw;
  return { en, zh, zv };
}

// A nitrogen chain (P-68.3.1.2–4): hydrazine (numbered 1, 2), diazene,
// triazane, triaz-1-ene, tetraazane; as substituents hydrazinyl,
// 2-phenylhydrazin-1-yl, hydrazinylidene, phenyldiazenyl, triaz-1-en-1-yl;
// with carbo suffixes hydrazinecarboxylic acid, hydrazinecarboxamide,
// diazenedicarboxylate. Chinese (CCS 2017 pp. 46, 173–175, 207, 245): 肼
// (乙氮烷), 肼基, 肼亚基, 2-乙酰基-2-乙基乙氮烷基 (no "-1-"), 乙氮烯,
// 苯基乙氮烯基; triazane and the like with the stems 丙, 丁 as for
// 丙硅烷 (CCS 2017 p. 46: chains of one element like the alkanes).
function nChainWords(ctx, part, kind, count, sufLocs) {
  const n = part.size, v = part.v;
  if (v.yne.length || v.ene.length > 1) refuse('含多个 N=N 双键的氮链，当前命名规则暂不支持');
  const zv = [ZV.nchain];
  let en, zh;
  if (n === 2) { en = v.ene.length ? 'diazene' : 'hydrazine'; zh = v.ene.length ? '乙氮烯' : '肼'; }
  else {
    const st = n === 3 ? 'triaz' : 'tetraaz', zs = n === 3 ? '丙氮' : '丁氮';
    if (!v.ene.length) { en = st + 'ane'; zh = zs + '烷'; } else { en = `${st}-${J(v.ene)}-ene`; zh = `${zs}-${J(v.ene)}-烯`; }
  }
  if (!kind || kind === 'noxide') return { en, zh, zv };
  if (kind === 'yl' || kind === 'ylidene') {
    const w = kind === 'yl' ? 'yl' : 'ylidene', zw = kind === 'yl' ? '基' : '亚基';
    const base = en.replace(/e$/, '');
    if (n === 2 && !part.cite) return { en: base + w, zh: zh + zw, zv };
    if (!sufLocs?.length) refuse('该氮链上的取代位置暂不支持');
    return { en: `${base}-${J(sufLocs)}-${w}`, zh: n === 2 ? zh + zw : `${zh}-${J(sufLocs)}-${zw}`, zv };
  }
  const S = SUFFIX[kind];
  if (!S || !(TERMINAL.has(kind) || kind === 'esterAcid')) refuse('氮链上的该后缀，当前命名规则暂不支持');
  let mult = enMult(count);
  const w = S.en[1];
  if (mult.endsWith('a') && /^[aeiou]/.test(w)) mult = mult.slice(0, -1);
  const loc = part.cite && sufLocs ? `-${J(sufLocs)}-` : '';
  zv.push(ZV.hydrazide);
  return { en: en + loc + mult + w, zh: S.zh[1] == null ? null : zh + loc + zhMult(count) + S.zh[1], zhWhy: zhNoSuffix(kind), zv };
}

// A sulfur chain (P-68.4.1; CCS 2017 p. 195): disulfane (Chinese only, as a
// parent: 二苯基二硫烷), trisulfane, tetrasulfane; methyltrisulfanyl,
// 甲基二硫烷基 (the 烷 is kept before 基, CCS 2017 p. 254)
function sChainWords(ctx, part, kind, count, sufLocs) {
  const n = part.size;
  const en = enMult(n) + 'sulfane', zh = zhNum(n) + '硫烷';
  const zv = [ZV.ss];
  if (!kind) return { en, zh, zv };
  if (kind === 'yl') {
    if (!part.cite) return { en: en.replace(/e$/, '') + 'yl', zh: zh + '基', zv };
    return { en: `${en.replace(/e$/, '')}-${J(sufLocs)}-yl`, zh: `${zh}-${J(sufLocs)}-基`, zv };
  }
  refuse('硫链上的该后缀或取代基形式，当前命名规则暂不支持');
}

// A ring unit other than benzene and plain cycloalkanes: Hantzsch–Widman,
// retained and fused parents with indicated hydrogen, hydro prefixes and
// added hydrogen (2,3-dihydro-1H-indole, quinolin-2(1H)-one, 3,4-dihydro-
// naphthalen-1(2H)-one); spiro, von Baeyer and replacement names with ene
// endings; adamantane; ring assemblies (1,1′-biphenyl, 2,2′-bipyridine).
function ringWords(ctx, part, kind, count, sufLocs) {
  const rs = part.rs, v = part.v, st = part.style;
  const S = SUFFIX[kind] || null;
  const form = part.carbo ? 1 : 0;
  const zv = [];
  if (st === 'ene') {
    // spiro, von Baeyer, replacement-named monocycles
    if (rs.kind === 'spiro') zv.push(ZV.spiro); else if (rs.kind === 'vb') zv.push(ZV.vb);
    if (rs.hetero) zv.push(ZV.repl);
    if (kind === 'yl' || kind === 'ylidene') {
      const en = enWord(part, count, S.en[0], sufLocs);
      const zh = zhWord(part, count, S.zh[0], sufLocs, false);
      // (CCS 2017 pp. 19, 98: 二环[6.5.1]十四碳-1(13)-烯, 二环[7.3.1]十三碳-4,10-
      // 二烯-2,6-二炔 – zhWord writes 碳 after a stem of more than ten)
      return { en, zh, zv, aPrefix: !!rs.hetero };
    }
    const en = enWord(part, count, S ? S.en[form] : null, sufLocs);
    if (S && S.zh[form] == null) return { en, zh: null, zhWhy: zhNoSuffix(kind), zv, aPrefix: !!rs.hetero };
    const zh = zhWord(part, count, S ? S.zh[form] : null, sufLocs, part.carbo);
    return { en, zh, zv, aPrefix: !!rs.hetero };
  }
  // the parent name, the suffix and its added hydrogen
  let mult = S ? enMult(count) : '';
  const wEn = S ? S.en[form] : '';
  if (S && mult.endsWith('a') && /^[aeiou]/.test(wEn)) mult = mult.slice(0, -1);
  const sufWord = S ? mult + wEn : '';
  const added = v.added?.length ? '(' + v.added.map(([, p]) => locStr(p) + 'H').join(',') + ')' : '';
  const locTxt = part.cite && sufLocs && S ? `-${J(sufLocs)}${added}-` : '';
  const zhSufWord = S ? S.zh[form] : '';
  let baseEn, baseZh, baseZs = null, bracket = false, junction = '';
  if (rs.kind === 'assembly') {
    zv.push(ZV.asm);
    const A = rs.comps[0];
    const nC = rs.comps.length;
    if (nC > 10) refuse('超过十个相同环系的环集合，当前命名规则暂不支持');
    // (the junctions as locant pairs, in order along the assembly: 1,1′:4′,1″)
    junction = v.junctionPairs.map((p) => J(p)).join(':');
    const mEn = ASM_MULT.en[nC], mZh = ASM_MULT.zh[nC];
    if (A.kind === 'benzene') { baseEn = `${junction}-${mEn}phenyl`; baseZh = `${junction}-${mZh}苯`; }
    // (parentheses against a von Baeyer reading only for bi: 1,1′-bi(cyclo-
    // hexane), but 1,1′:4′,1″-tercyclohexane – P-28.2.1, P-28.3)
    else if (A.kind === 'mono' && !A.hetero) { baseEn = nC === 2 ? `${junction}-${mEn}(cyclo${enStem(A.k)}ane)` : `${junction}-${mEn}cyclo${enStem(A.k)}ane`; baseZh = nC === 2 ? `${junction}-${mZh}(环${zhStem(A.k)}烷)` : `${junction}-${mZh}环${zhStem(A.k)}烷`; }
    else {
      const cn = A.kind === 'fused' ? { en: A.base.en, zh: A.base.zh } : st === 'sat' ? { en: A.hw.s.en, zh: A.hw.s.zh } : { en: A.hw.m.en, zh: A.hw.m.zh };
      if (A.kind === 'fused') zv.push(ZV.fused); else zv.push(ZV.hw);
      // (a component name that starts with locants in parentheses: 2,2′-
      // bi(1,3,2-dioxaborinane), 联(1,3,2-二氧硼杂环己烷))
      // bi + dibenzo… can otherwise be parsed as a doubled fusion prefix.
      const groupFusion=A.kind==='fused' && /^dibenzo\[/.test(cn.en);
      baseEn = `${junction}-${mEn}${groupFusion || /^\d/.test(cn.en) ? `(${cn.en})` : cn.en}`;
      baseZh = cn.zh ? `${junction}-${mZh}${groupFusion || /^\d/.test(cn.zh) ? `(${cn.zh})` : cn.zh}` : null;
    }
    if (S) {
      if ((v.ih.length || v.hydro.length) && !(nC===2 && count===1 && (['alcohol','amine','acid'].includes(kind)||kind==='yl'&&!v.hydro.length&&
          part.scope.mode==='sub'&&ctx.el(part.scope.root)==='N'&&ctx.el(part.scope.from)==='N'))) refuse('该带指示氢或氢化前缀的环集合后缀组合暂不支持');
      bracket = true;
    }
  } else if (rs.kind === 'spiroComposite' || rs.kind === 'bridgedFused') {
    baseEn = rs.base.en; baseZh = rs.base.zh;
  } else if (rs.kind === 'adamantane') {
    baseEn = 'adamantane'; baseZh = '金刚烷'; baseZs = '金刚烷';
  } else if (rs.kind === 'fused') {
    baseEn = rs.base.en; baseZh = rs.base.zh;
    if (rs.base.zhWeak || !ZH_FUSED_CCS.has(rs.base.en)) zv.push(ZV.fused);
  } else if (st === 'sat') {
    baseEn = rs.hw.s.en; baseZh = rs.hw.s.zh; baseZs = rs.hw.s.zs;
    if (rs.hw.s.zv) zv.push(ZV.hw);
  } else {
    baseEn = rs.hw.m.en; baseZh = rs.hw.m.zh;
    if (rs.hw.m.zv) zv.push(ZV.hw);
  }
  const hydroN = v.hydro?.length || 0;
  const full = hydroN && part.info.hs && !part.info.hs.covered.size;
  const hydroEn = hydroN ? (full ? '' : J(v.hydro) + '-') + enMult(hydroN) + 'hydro' : '';
  const hydroZh = hydroN ? (full ? '' : J(v.hydro) + '-') + zhNum(hydroN) + '氢' : '';
  const ih = v.ih?.length ? v.ih.map((l) => locStr(l) + 'H').join(',') + '-' : '';
  // P-25.3.2.5.2. The λ descriptor is part of the fused parent.
  // Hydrogenation and indicated hydrogen therefore precede it.
  const oxide=kind==='yl'&&rs.oxides?.[0];
  const lambda=oxide?locStr(v.pos.get(oxide.atom))+(oxide.oxygens.length===1?'λ⁴-':'λ⁶-'):'';
  // (CCS-labelled: 1,4-二氢萘, 3-甲基-1H-吲哚 – hydro prefixes alone and
  // indicated hydrogen in front; added hydrogen, and hydro prefixes beside
  // other prefixes – their order – are not: noted, see partName)
  if (added) zv.push(ZV.hydro);
  else if (hydroN) zv.push(HYDRO_WITH_PREFIXES);
  const joinH = (h, rest) => (h ? h + (/^\d/.test(rest) ? '-' : '') : '') + rest;
  // English: the final e of the parent goes before a vowel (pyridin-2-ol,
  // naphthalen-1-yl, [2,2′-bipyridin]-5-yl)
  let pe = baseEn;
  const ium = part.iumEn || '';
  // (a cationic centre on an assembly: [4,4′-bipyridine]-1,1′-diium)
  if (ium && rs.kind === 'assembly') { if (S) refuse('环集合中的环正离子再带后缀，当前命名规则暂不支持'); bracket = true; }
  const iumV = ium && vowelStart(ium.replace(/^-[^-]*-/, ''));
  if (ium && rs.kind === 'assembly') { /* bracketed: the parent keeps its e */ }
  else if ((iumV || (!ium && S && vowelStart(sufWord))) && pe.endsWith('e')) pe = pe.slice(0, -1);
  else if (S && vowelStart(sufWord) && pe.endsWith('e)')) pe = pe.slice(0, -2) + ')'; // ([1,1′-bi(cyclohexan)]-4-ol)
  else if (S && vowelStart(sufWord) && pe.endsWith('e]')) pe = pe.slice(0, -2) + ']';
  let en = bracket ? `[${pe}]${locTxt || '-'}${sufWord}` : pe + ium + locTxt + sufWord;
  if (bracket && !locTxt) en = `[${pe}]${sufWord}`;
  if (bracket && ium) en = `[${pe}]${ium}`;
  en = joinH(v.dehydro?.length ? J(v.dehydro)+'-didehydro' : hydroEn, ih + lambda + en);
  // Chinese: the same order (1,2,3,4-四氢萘, 2,3-二氢-1H-吲哚, 喹啉-2(1H)-酮)
  let zh = null, zhWhy = null;
  if (baseZh == null) zhWhy = '该环系的中文名称当前规则暂不给出';
  else if (S && zhSufWord == null) zhWhy = zhNoSuffix(kind);
  else {
    // The shortened alkyl stem in §3 (CCS 2017 p.127) is optional.
    // Use the full saturated heterocycle for a substituent, as in the
    // explicit oxolan-2-yl groups on pp.424–425.
    let pz = S && baseZs && !part.carbo && (kind!=='yl'||ctx.legacyConnections) ? baseZs : baseZh;
    let zs = zhSufWord;
    // CCS §6.3.1.1, quinolin-8-ol is 喹啉-8-酚. Test only the cycle
    // at each OH site, not whether another ring contains a heteroatom.
    if(rs.aryne && phenolEnding(kind))zs=phenolEnding(kind);
    else if (rs.hetero && phenolEnding(kind) && part.info.on.length &&
        part.info.on.every(({site})=>benzenoidSite(ctx.at,site,part.info.inU))) {
      zs = phenolEnding(kind);
    } else if (phenolEnding(kind) && !rs.hetero) {
      const sites = part.info.on.map((x) => x.site);
      const arom = (rs.kind === 'fused' || rs.kind === 'bridgedFused') ? !!part.info.hs && sites.every((a) => part.info.hs.covered.has(a))
        : rs.kind === 'assembly' && !v.hydro.length && !v.ih.length && rs.comps?.every((c) => c.kind === 'benzene' || (c.kind === 'fused' && !c.hetero));
      if (arom) { zs = phenolEnding(kind); zv.push(ZV.phenol); }
    }
    const zloc = part.cite && sufLocs && S ? `-${J(sufLocs)}${added}-` : '';
    let body = bracket ? `[${pz}]${zloc}${zhMult(count)}${zs}` : pz + (part.iumZh || '') + zloc + (S ? zhMult(count) + zs : '');
    if (bracket && !zloc) body = `[${pz}]${zhMult(count)}${zs}`;
    if (bracket && ium) body = `[${pz}]${part.iumZh}`;
    zh = joinH(v.dehydro?.length ? J(v.dehydro)+'-双脱氢' : hydroZh, ih + lambda + body);
  }
  // CCS 2017 §1.2.3.2: the exocyclic double bond has a single -亚基
  // attachment site. Retain its locant and the indicated H of the parent
  // hydride (e.g. the dithiole components of tetrathiafulvalene).
  if (kind === 'ylidene' && rs.kind !== 'assembly' &&
      !(['mono', 'fused', 'bridgedFused', 'spiroComposite'].includes(rs.kind) && part.cite && sufLocs?.length === 1 &&
        rs.atoms.some(a => v.pos.get(a) === sufLocs[0] && ctx.el(a) === 'C'))) {
    zh = null; zhWhy = '环亚基（中文写法）';
  }
  if (['sacid', 'sesterAcid', 'samide', 'shalide', 'thiol', 'thione'].includes(kind)) zv.push(ZV.sulfur);
  if (kind === 'imine') zv.push(ZV.imine);
  // (X-甲酰氯 on a ring: the CCS suffix rule, labelled – no note)
  // ('a' prefixes in the name – a Hantzsch–Widman or replacement name:
  // bis(1,2-oxazol-3-yl), P-16.3.6 (c); retained names keep di: di(morpholin-4-yl))
  const aPrefix = !!rs.hetero && (rs.kind === 'mono' ? !RETAINED_RING.has(baseEn) : rs.kind === 'fused' ? FUSED_HW.has(baseEn) : false);
  if(rs.oxides?.length){
    const g=rs.oxides[0],locs=oxideLocants(rs,v);
    if (kind === 'yl' || kind === 'ylidene') {
      if (rs.oxides.length!==1 || !['mono','fused'].includes(rs.kind) || ctx.el(g.atom) !== 'S' || kind !== 'yl')
        refuse('环氧化物作为复杂基团的该连接组合暂不支持');
      const n = g.oxygens.length;
      en = J(locs) + '-' + (n === 1 ? 'oxo-' : 'dioxo-') + en;
      if (zh) zh = J(locs) + '-' + zhMult(n) + '氧亚基-' + zh;
    } else {
      en+=' '+J(locs)+'-'+enMult(locs.length)+'oxide';
      if(zh){
        // §6.5.5 joins the class to the heterocycle in sultones,
        // sultines and sultams. Ordinary ring oxides use §6.3.
        const cyclic=rs.oxides.length===1&&ctx.el(g.atom)==='S'&&
          rs.rnb.get(g.atom).some(j=>ctx.el(j)==='O'||g.oxygens.length===2&&ctx.el(j)==='N');
        zh+=(cyclic?'-':' ')+J(locs)+'-'+zhMult(locs.length)+'氧化物';
      }
    }
  }
  return { en, zh, zhWhy, zv, aPrefix };
}
// fused parents named from a Hantzsch–Widman component (bis before them too)
const FUSED_HW = new Set(['1,3-benzoxazole', '1,3-benzothiazole', '1,2-benzoxazole', '1,2-benzothiazole', '2,1-benzoxazole', '2,1,3-benzoxadiazole', '2,1,3-benzothiadiazole', '1,3-benzodioxole', '1,4-benzodioxine', '1,4-benzoxazine', '1,4-benzothiazine', '1-benzazepine', '3-benzazepine', '1,4-benzodiazepine', '1,5-benzodiazepine', 'benzotriazole', 'dibenzo[b,f]azepine']);
const RETAINED_RING = new Set(['pyridine', 'pyrimidine', 'pyrazine', 'pyridazine', 'pyrrole', 'pyrrolidine', 'piperidine', 'piperazine', 'imidazole', 'imidazolidine', 'pyrazole', 'pyrazolidine', 'furan', 'thiophene', 'pyran', 'thiopyran', 'morpholine', 'thiomorpholine']);

// the whole name of a part: prefixes + parent word (+ its stereodescriptors
// when it is a substituent: [(1R)-1-phenylethyl], P-91.3)
// A part with nuclides (P-82): the descriptors of its parent hydride and of
// its suffix, or one in front of a retained name; a descriptor with
// locants calls for all locants of the English name (P-82.6: (2-¹³C)ethan-
// 1-ol, not (2-¹³C)ethanol) – the Chinese keeps its own (CCS 2017 p. 441:
// (1-²H₁)乙醇)
function partName(ctx, part, variant = null) {
  if (!ctx.isoN) return partName0(ctx, part, variant, null);
  const iso = isoPlan(ctx, part, variant);
  if (!iso) return partName0(ctx, part, variant, null);
  const p = iso.noRetained ? { ...part, noRetained: true } : part;
  if (iso.needLoc && !part.cite) {
    part.isoCite = true;
    // (Chinese: the prefixes located for the descriptor, the suffix as the
    // unmodified name – 1-甲基(4-³H)苯, (1-²H₁)乙醇)
    const zhN = partName0(ctx, { ...p, isoPrefixCite: true }, variant, iso);
    const enN = partName0(ctx, { ...p, cite: true }, variant, iso);
    return { ...zhN, en: enN.en, hasLoc: enN.hasLoc, compound: enN.compound };
  }
  return partName0(ctx, p, variant, iso);
}

// A characteristic group consisting of one exocyclic atom can be
// qualified independently of the skeleton that bears it (P-82.2.2.2).
const isotopeSuffix=new Set(['alcohol','thiol','amine','ketone','thione','selone','tellone','selenol','tellurol']);
function characteristicIsotopeProfile(ctx, g, inU) {
  const atoms = g.owned.filter((a) => !inU.has(a)), owned = new Set(g.owned), mods = [];
  const signature = atoms.map((i) => {
    const a = ctx.at[i];
    if (a.iso) mods.push((ATNO[a.el] || 0) * 1000 + a.iso);
    for (const [mass, count] of Object.entries(a.hiso || {})) for (let k = 0; k < count; k++) mods.push(1000 + +mass);
    return [a.el, a.nb.filter((x) => owned.has(x.to)).map((x) => [ctx.el(x.to), x.o]).sort(), a.h, a.charge, a.iso || 0, Object.entries(a.hiso || {}).sort()];
  }).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  mods.sort((a, b) => b - a);
  return { atoms, signature: JSON.stringify(signature), rank: [mods.length, ...mods] };
}

// what the descriptors of a part are: { pre, sfx } of a systematic name, or
// { front } of a retained one; null when the part has no nuclide or they
// cannot be written (then they stay uncited: checkStereo refuses)
function isoPlan(ctx, part, variant) {
  const info = part.info, v = part.v, scope = part.scope;
  part.ctxEl = ctx.el;
  const skel = v.order;
  const sufSet = new Set();
  for (const { g } of info.on) for (const a of g.owned) if (!info.inU.has(a)) sufSet.add(a);
  if (scope.mode === 'acyl') {
    const o = ctx.carbonylO(scope.root);
    if (o != null) sufSet.add(o);
    if (info.U.type === 'ring') sufSet.add(scope.root);
  }
  const suf = [...sufSet];
  if (![...skel, ...suf].some((a) => isIso(ctx, a))) return null;
  const skLoc = (a) => { const q = v.pos.get(a); return q == null ? null : { s: locStr(q), k: q }; };
  // P-82.6.3.1: an unnumbered oxygen can use its actual functional
  // prefix as a word locant. This is general nomenclature, not a PIN
  // assertion. Never move the oxygen or its hydrogen to fit a name.
  let acidOLoc = null;
  if (part.kind === 'acid' && info.pg === 1) {
    const g = info.on[0].g, os = g.owned.filter((a) => ctx.el(a) === 'O');
    const carbonyl = os.find((a) => ctx.at[g.c].nb.some((b) => b.to === a && b.o === 2));
    const hydroxy = os.find((a) => ctx.at[g.c].nb.some((b) => b.to === a && b.o === 1) && ctx.at[a].h === 1);
    // P-82.2.4 / P-82.6.4 explicitly distinguish O-D from 18O-D.
    // The H qualifier identifies which actual acid O is labelled. This
    // descriptor belongs to the acid parent word, so a separate hydroxy
    // prefix cannot acquire the acid deuterium by accident.
    if (os.length === 2 && carbonyl != null && hydroxy != null &&
        Object.values(ctx.at[hydroxy].hiso || {}).reduce((n, x) => n + x, 0) === 1 &&
        ctx.at[carbonyl].iso !== ctx.at[hydroxy].iso && os.some((a) => ctx.at[a].iso)) {
      const loc = (a, forH) => info.inU.has(a) ? skLoc(a) : forH && a === hydroxy ? { s: (ctx.at[a].iso ? sup(ctx.at[a].iso) : '') + 'O', k: -1, letter: true } : null;
      // Even full deuteration must distinguish 18O–D from 18O=C.
      const d = isoDescriptor(ctx, [...skel, ...suf], loc, part.cite, new Set(['O']), new Set(), hydroxy);
      if (d && !d.fail) return { front: d, atoms: d.atoms, needLoc: d.needLoc };
    }
    if (os.length === 2 && carbonyl != null && hydroxy != null &&
        ctx.at[carbonyl].iso !== ctx.at[hydroxy].iso && os.some((a) => ctx.at[a].iso) &&
        !os.some((a) => Object.values(ctx.at[a].hiso || {}).some(Boolean))) {
      acidOLoc = (a) => a === carbonyl ? { s: 'carbonyl', k: 0, letter: true } : a === hydroxy ? { s: 'hydroxy', k: 1, letter: true } : null;
    }
  }
  let noRetained = false;
  if (scope.isoFunctionalO) noRetained = true;
  if (!scope.isoFunctionalO && parentWords(ctx, part, variant).retained) {
    // (acetic acid, aniline, phenol: letter locants for the atoms of the
    // characteristic group – (O-²H)acetic acid, (N-²H₂)aniline, P-82.6.3)
    const letter = (a, forH) => {
      if (info.inU.has(a)) return skLoc(a);
      const e = ctx.el(a);
      if (e === 'C') return null;
      if (e === 'O' && !forH && acidOLoc) return acidOLoc(a);
      const rivals = suf.filter((x) => ctx.el(x) === e && (!forH || ctx.at[x].h > 0));
      return rivals.length === 1 ? { s: e, k: -1, letter: true } : null;
    };
    const d = isoDescriptor(ctx, [...skel, ...suf], letter, part.cite);
    if (d && !d.fail) return { front: d, atoms: d.atoms, needLoc: d.needLoc };
    // (else the systematic name: benzene(¹³C)carboxylic acid, P-82.6.3.1)
    noRetained = true;
  }
  // (every hydrogen of the compound the same nuclide and all of them on the
  // parent and its suffix groups: one descriptor for the whole name, as
  // (²H₆)benzene – (²H₆)ethanol, not (²H₅)ethan(²H)ol, P-82.6.1.2)
  if (scope.mode === 'parent' && !noRetained) {
    const pAll = new Set([...skel, ...suf]);
    const masses = new Set();
    let heavy = false, onlyHere = true;
    ctx.at.forEach((A, i) => {
      if (A.iso) heavy = true;
      for (const m of Object.keys(A.hiso || {})) masses.add(m);
      if (A.h && !pAll.has(i)) onlyHere = false;
    });
    if (!heavy && masses.size === 1 && onlyHere && ctx.at.every((A) => !A.h || (A.hiso?.[[...masses][0]] || 0) === A.h)) {
      const d = isoDescriptor(ctx, [...skel, ...suf], () => null);
      if (d && !d.fail) return { front: d, atoms: d.atoms, needLoc: false };
    }
  }
  const pre = isoDescriptor(ctx, skel, skLoc, part.cite);
  if (pre?.fail) { ctx.isoWhy = ctx.isoWhy || '同位素位于无法编号的位置'; return null; }
  let sfx = null, repeatedSuffix = 0;
  if (suf.some((a) => isIso(ctx, a))) {
    // (identical principal groups modified alike or not: cyclohexane-1,1-
    // di[(¹⁴C)carboxylic acid], 1-carboxycyclohexane-1-(¹³C)carboxylic acid –
    // P-82.2.2.2)
    let descriptorAtoms = suf;
    if (info.pg !== 1 && scope.mode !== 'acyl') {
      const profiles = info.on.map(({ g }) => characteristicIsotopeProfile(ctx, g, info.inU));
      if (!(part.kind==='acid'&&part.carbo || isotopeSuffix.has(part.kind)&&profiles.every(p=>p.atoms.length===1)) ||
          !profiles.every((p) => p.signature === profiles[0].signature)) {
        ctx.isoWhy = ctx.isoWhy || '多个主特性基团的核素位置暂不支持';
        return pre ? { pre, sfx: null, atoms: pre.atoms, needLoc: pre.needLoc, noRetained } : null;
      }
      descriptorAtoms = profiles[0].atoms; repeatedSuffix = info.pg;
    }
    sfx = isoDescriptor(ctx, descriptorAtoms, (a, forH) => !forH && acidOLoc ? acidOLoc(a) : null, false, scope.isoFunctionalO ? new Set(['O']) : new Set());
    if (sfx && !sfx.fail && repeatedSuffix) sfx = { ...sfx, atoms: suf.filter((a) => isIso(ctx, a)) };
    if (sfx?.fail) { ctx.isoWhy = ctx.isoWhy || '同位素在特性基团中的位置需要元素符号位次（如酯基中的 ¹⁸O），当前命名规则暂不支持'; sfx = null; }
  }
  if (!pre && !sfx) return null;
  return { pre, sfx, atoms: [...(pre?.atoms || []), ...(sfx?.atoms || [])], needLoc: !!pre?.needLoc, noRetained, repeatedSuffix };
}

// the descriptors put into the parent words (null: they do not fit)
const HYDRO_EN = /^(\d+[a-z]?′*(?:,\d+[a-z]?′*)*-(?:di|tetra|hexa|octa|deca|dodeca)hydro)/;
const HYDRO_ZH = /^(\d+[a-z]?′*(?:,\d+[a-z]?′*)*-[二四六八十]+氢)/;
const isotopeZhText = text => text.replace(/(^|[(,])carbonyl(?=-)/g,'$1羰基').replace(/(^|[(,])hydroxy(?=-)/g,'$1羟基');
function isoApply(ctx, part, variant, pw, iso) {
  let en = pw.en, zh = pw.zh, zhWhy = pw.zhWhy;
  if (iso.front) {
    const t = iso.front.text;
    return { ...pw, en: t + (/^\d/.test(en) ? '-' : '') + en, zh: zh == null ? zh : isotopeZhText(t) + (/^\d/.test(zh) ? '-' : '') + zh };
  }
  if (iso.sfx) {
    const kind = part.kind === 'acyl' && variant ? variant : part.kind;
    const S = SUFFIX[kind];
    const w = S?.en[part.carbo ? 1 : 0];
    if (!w || !en.endsWith(w)) return null;
    if (iso.repeatedSuffix) {
      const m = enMult(iso.repeatedSuffix), head = en.slice(0, -w.length);
      const present=head.endsWith(m)?m:m.endsWith('a')&&/^[ao]/.test(w)&&head.endsWith(m.slice(0,-1))?m.slice(0,-1):null;
      if (!present) return null;
      en = head.slice(0, -present.length) + m + enclose(iso.sfx.text + w);
    } else en = en.slice(0, -w.length) + iso.sfx.text + w;
    if (zh != null) {
      const wz = [S.zh[part.carbo ? 1 : 0], '硫酚', '硒酚', '碲酚', '酚'].find((x) => x && zh.endsWith(x));
      if (wz) {
        const head = zh.slice(0, -wz.length), m = iso.repeatedSuffix ? zhMult(iso.repeatedSuffix) : '';
        if (m && !head.endsWith(m)) return null;
        zh = m ? head.slice(0, -m.length) + m + enclose(isotopeZhText(iso.sfx.text) + wz) : head + isotopeZhText(iso.sfx.text) + wz;
      }
      else { zh = null; zhWhy = '同位素描述符在该中文名称中的位置未定'; }
    }
  }
  if (iso.pre) {
    const t = iso.pre.text;
    const put = (x, re, descriptor = t) => {
      const m = x.match(re);
      const head = m ? m[1] : '', rest = x.slice(head.length);
      return head + descriptor + (/^\d/.test(rest) ? '-' : '') + rest;
    };
    en = put(en, HYDRO_EN);
    if (zh != null) zh = put(zh, HYDRO_ZH, isotopeZhText(t));
  }
  return { ...pw, en, zh, zhWhy };
}

function partName0(ctx, part, variant, iso) {
  part.ctxEl = ctx.el;
  let pw = parentWords(ctx, part, variant);
  let isoSt = null;
  if (iso) {
    const r = isoApply(ctx, part, variant, pw, iso);
    if (r) { pw = r; isoSt = iso.atoms; } else ctx.isoWhy = ctx.isoWhy || '同位素描述符在名称中的位置无法确定';
  }
  const items = [...part.prefixes, ...part.nprefixes];
  const groups = new Map();
  for (const it of items) {
    if (!groups.has(it.name.en)) groups.set(it.name.en, { name: it.name, locs: [] });
    groups.get(it.name.en).locs.push(it.loc);
  }
  const typed = new Map(part.nprefixes.filter(x=>x.typedLoc).map(x=>[x.loc,x.typedLoc]));
  const locKey = x => {
    if(typeof x!=='string')return [1,x,0,0,0];
    // The single-amidrazone Chinese adapter supplies bare N/N′; every
    // compound N locant from buildPart above carries its complete AST.
    const fallback=['N','N′','N″','N‴'].indexOf(x);
    const value=typed.get(x)||(fallback>=0?elementLocant('N',{primes:fallback}):null);
    if(!value)refuse('复合氮位次缺少完整映射');
    return locantSortKey(value);
  };
  const gs = [...groups.values()];
  for (const g of gs) g.locs.sort((a,b)=>cmpArr(locKey(a),locKey(b)));
  gs.sort((a, b) => alphaCmp(a.name, b.name) || cmpArr(a.locs.flatMap(locKey), b.locs.flatMap(locKey)));
  let en = '', zh = '';
  let zhWhy = pw.zh == null ? pw.zhWhy || '当前命名规则暂不支持该结构的中文命名' : null;
  const zv = new Set(pw.zv || []);
  if (zv.delete(HYDRO_WITH_PREFIXES) && items.length) zv.add(ZV.hydro);
  // Even an unlocanted complete isotope set (e.g. acetic acid-d3)
  // occupies the available parent hydrogens. Name the carbon bearing
  // the prefix explicitly so a reader cannot attach it to the acid O.
  const labeledAcetate=!ctx.legacyConnections && iso?.front && pw.retained && part.size===2 &&
    /\([^()]*[²³]H₃(?:,[^()]*)?\)acet(?:ic acid|ate)$/.test(pw.en);
  const locless = !part.cite && !part.isoPrefixCite && !labeledAcetate && gs.length > 1;
  gs.forEach((g, i) => {
    const nm = g.name;
    const n = g.locs.length;
    for (const z of nm.zv || []) zv.add(z);
    const hasN = g.locs.some((x) => typeof x === 'string' && x[0] === 'N');
    const locs = part.cite || part.isoPrefixCite || labeledAcetate || (hasN && g.locs.some((x) => typeof x === 'number')) ? g.locs : g.locs.filter((x) => typeof x === 'string' && x[0] === 'N');
    if (locs.some((x) => typeof x === 'string' && x !== 'N')) zv.add(ZV.nsup);
    const ls = locs.length ? J(locs) + '-' : '';
    const encl = nm.compound || nm.hasLoc;
    // (Chinese may have a locant English has not: 丙-1-亚基 / propylidene)
    const enclZh = !nm.zhPlain && (encl || nm.zhEncl || /\d/.test((nm.zh || '').replace(ISO_RE, '')));
    // English: di/tri for simple prefixes, bis/tris for compound ones
    // (di-tert-butyl: a hyphen before an italic prefix)
    // (1,2-di[(¹³C)methyl]benzene, P-16.5.4.1.3)
    let pe = englishPrefix(nm, n, encl);
    // without locants, a later prefix is set off in parentheses:
    // trichloro(fluoro)methane
    // (P-16.5.1.3.1: the multiplying prefix stays outside – ethyldi(methyl)-
    // phosphane, chlorodi(methyl)borane, tert-butyldi(methyl)silyl)
    const later = i > 0 && !ls && locless;
    const grouped = n > 1 ? wholeEnclosed(pe.slice((nm.compound || nm.aPrefix ? enBis(n) : enMult(n)).length)) : wholeEnclosed(pe);
    const needsEnclosure = ctx.legacy128Formatting
      ? !/^[([{]/.test(pe) && !/^(di|tri|tetra|penta|hexa|bis|tris|tetrakis)[([{]/.test(pe)
      : !grouped;
    if (later && needsEnclosure) pe = n > 1 && !nm.compound ? enMult(n) + enclose(nm.en) : enclose(pe);
    en += (i > 0 && ls ? '-' : '') + ls + pe;
    // Chinese (several identical compound prefixes: 二(…), CCS 2017)
    if (nm.zh == null) { zhWhy = zhWhy || nm.zhWhy || '当前命名规则暂不支持该结构的中文命名'; return; }
    if (n > 1 && nm.compound) zv.add(ZV.mult);
    // (without locants, as in English: the second and later prefixes in
    // parentheses, a multiplying prefix outside – 乙基(甲基)氧烷, CCS 2017
    // p. 192; halogens alone stay plain, 溴二氯甲烷)
    // (CCS 2017 p. 185: 苄基(三甲基)铵 – the multiplier inside)
    const groupZh = n > 1 && (ctx.formerGroupSites ? zhNumStart(nm.zh) : zhCountGroup(nm.zh));
    if (later && !gs.every((x) => x.name.halo)) {
      zv.add(ZV.locless);
      zh += enclose(zhMult(n) + ((n>1 && enclZh || groupZh) ? enclose(nm.zh) : nm.zh));
      return;
    }
    zh += (i > 0 && ls ? '-' : '') + ls + zhMult(n) + (enclZh || groupZh ? enclose(nm.zh) : nm.zh);
  });
  // the hyphen between a prefix and a parent that starts with a locant or
  // an enclosing mark of a ring assembly: 4-methyl-1,1′-biphenyl,
  // 3,3′-dimethyl[1,1′-biphenyl]-4,4′-diamine
  en += (en && /^\d/.test(pw.en) ? '-' : '') + pw.en;
  if (!zhWhy) zh += (zh && /^\d/.test(pw.zh) ? '-' : '') + pw.zh;
  const st = uni(...items.map((it) => it.name));
  for (const s of part.v.stUsed) st.add(s);
  if (isoSt) for (const a of isoSt) st.add('i' + a);
  // a substituent's own stereodescriptors, in front of its name
  const mode = part.scope.mode;
  if ((mode === 'sub' || mode === 'acyl') && part.v.stereo.length) {
    let sv = part.v.stereo,cite=part.cite;
    // The imine and a second stereogenic bond may both be attached
    // to this substituent. Cite (1E,2Z)- on its own carbon numbering
    // instead of printing two unlocanted descriptors side by side.
    const {root,from,k}=part.scope;
    if(mode==='sub'&&k===2&&ctx.role[from]==='imineN'&&
       ctx.at[from].nb.some(x=>['samide','sfinamide'].includes(ctx.fs[x.to]))){
      const key=bk(root,from),loc=part.v.pos.get(root),d=ctx.G.cipB.get(key);
      if(d&&loc&&sv.every(s=>s[0]&&s[0]!==loc)){
        sv=[...sv,[loc,STEREO_RANK[d],d]].sort((a,b)=>a[0]-b[0]);
        cite=true;st.add('b'+key);
      }
    }
    // (one descriptor in a name without locants: [(E)-(hydroxyimino)methyl])
    if (!cite && sv.length > 1 && sv.some((s) => s[0] !== '')) refuse('取代基名称不写位次而其中有立体描述，当前命名规则暂不支持');
    const d = '(' + sv.map((s) => (cite ? locStr(s[0]) : '') + s[2]).join(',') + ')-';
    en = d + en;
    if (!zhWhy) zh = d + zh;
    zv.add(ZV.stsub);
  }
  return { en, zh: zhWhy ? null : zh, zhWhy, hasLoc: /\d/.test(en.replace(/^\([^)]*\)-/, '').replace(ISO_RE, '')), compound: items.length > 0 || (mode === 'sub' && part.v.stereo.length > 0), alk: pw.alk || null, retained: !!pw.retained, st, zv: [...zv], aPrefix: !!pw.aPrefix };
}

// ---------------------------------------------------------------- substituents
const simpleName = (en, zh, extra = {}) => ({ en, zh, hasLoc: false, compound: false, st: new Set(), zv: [], ...extra });

// a prefix with the stereodescriptor of the double bond it is attached by,
// when no locant of its parent can carry it: [(E)-benzylidene]
function withBondStereo(ctx, nm, a, b) {
  const key = bk(a, b);
  const d = ctx.G.cipB.get(key);
  if (!d || nm.st?.has('b' + key)) return nm;
  const st = new Set(nm.st || []); st.add('b' + key);
  return { ...nm, en: `(${d})-${nm.en}`, zh: nm.zh ? `(${d})-${nm.zh}` : null, compound: true, hasLoc: nm.hasLoc, st, zv: [...(nm.zv || []), ZV.stsub] };
}

// the prefix for what hangs on atom u at atom v (bond order k)
function nameSub(ctx, v, u, k) {
  const key = `${v}>${u}`;
  if (ctx.memo.has(key)) return ctx.memo.get(key);
  tick(ctx);
  let r = nameSub0(ctx, v, u, k);
  if (!ctx.legacyConnections && requiresBis(r.en)) r={...r,aPrefix:true};
  // CCS pp. 153, 159 and 187. Contract the complete hydroxyalkyl
  // prefix only, never arbitrary substrings or labels with isotopes.
  if (r.en==='hydroxymethyl' && r.zh==='羟基甲基') r={...r,zh:'羟甲基'};
  if (r.en==='2-hydroxyethyl' && r.zh==='2-羟基乙基') r={...r,zh:'2-羟乙基'};
  if (ctx.isoN && subtreeIso(ctx, v, u)) r = isoSub(ctx, r, v, u, k);
  ctx.memo.set(key, r);
  return r;
}

// the nuclides of a prefix not cited by its own parts: one descriptor in
// front of a simple prefix – (³⁵Cl)chloro, (²H)hydroxy, (¹⁵N)amino, (²H₉)-
// tert-butyl; a retained carbon group named systematically when that is
// not enough (benzyl → phenyl(²H₂)methyl, P-82.6.3.1)
function isoSub(ctx, r, v, u, k) {
  const S = [...subtree(ctx, v, u)];
  const left = S.filter((a) => isIso(ctx, a) && !r.st?.has('i' + a));
  if (!left.length) return r;
  const cited = [...(r.st || [])].some((x) => x[0] === 'i');
  if (!cited && !r.compound && !r.hasLoc) {
    const d = isoDescriptor(ctx, S, () => null);
    if (d && !d.fail) {
      const st = new Set(r.st || []);
      for (const a of left) st.add('i' + a);
      return { ...r, en: d.text + r.en, zh: r.zh == null ? null : d.text + r.zh, st };
    }
  }
  if (ctx.el(v) === 'C') {
    try {
      const s = subPart(ctx, v, u, k);
      if (S.every((a) => !isIso(ctx, a) || s.st?.has('i' + a))) return s;
    } catch (e) { if (!(e instanceof Refusal)) throw e; }
  }
  return r;
}

const subPart = (ctx, v, u, k, sfx) => partName(ctx, buildPart(ctx, { mode: 'sub', root: v, from: u, k, sfx, atoms: subtree(ctx, v, u) }));

function nameSub0(ctx, v, u, k) {
  const at = ctx.at, a = at[v], el = ctx.el;
  // (bonded by a ring atom – piperidin-1-yl as well as pyridin-2-yl)
  if (ctx.ringSet.has(v)) {
    if (k === 3) refuse('含次基（≡C 连在母体上）的取代基，当前命名规则暂不支持');
    // benzyl's ring: phenyl; a ring CH2 joined to an unsubstituted benzene
    return subPart(ctx, v, u, k);
  }
  if (specialWords.has(ctx.role[v]))return simpleName(...specialWords.get(ctx.role[v]));
  if (HALO[a.el]) return simpleName(HALO[a.el][0], HALO[a.el][1], { halo: true });
  if (a.el === 'P' || a.el === 'B') return pbPrefix(ctx, v, u, k);
  if (a.el === 'O') {
    if (k === 2) return simpleName('oxo', '氧亚基');
    if (a.h === 1) return simpleName('hydroxy', '羟基');
    if (a.charge === -1) return simpleName('oxido', '氧根离子基', { zhEncl: true, zv: [ZV.ion] });
    const w = a.nb.find((x) => x.to !== u)?.to;
    if (w == null) refuse('含无法识别的氧原子');
    if (el(w) === 'O') {
      // –O–OH hydroperoxy (过羟基); –O–O–R R-peroxy ((methylperoxy),
      // 乙基过氧基 – P-63.3.1, CCS 2017 p. 194)
      if (at[w].h === 1 && at[w].nb.length === 1) return simpleName('hydroperoxy', '过羟基', { zv: [ZV.peroxy] });
      const r = at[w].nb.find((x) => x.to !== v)?.to;
      if (r == null || (el(r) === 'C' && ctx.fc[r] === 'ester')) refuse('含作取代基的过氧酯基，当前命名规则暂不支持');
      const R = nameSub(ctx, r, w, 1);
      const cz = R.compound || R.hasLoc;
      return { en: (cz ? enclose(R.en) : R.en) + 'peroxy', zh: R.zh ? (cz ? enclose(R.zh) : R.zh) + '过氧基' : null, zhWhy: R.zhWhy, hasLoc: R.hasLoc, compound: true, st: R.st, zv: [...(R.zv || []), ZV.peroxy] };
    }
    if (el(w) === 'C' && ctx.fc[w] === 'ester') return acylName(ctx, w, v, 'oxy');
    if (el(w) === 'C' && ctx.fc[w] === 'anhydride') refuse('酸酐不作取代基，当前命名规则暂不支持');
    // RO–SO2–, RO–CO–X: (methanesulfonyl)oxy, [(methoxycarbonyl)oxy]
    return alkoxyName(nameSub(ctx, w, v, 1));
  }
  if (a.el === 'S') return sulfurSub(ctx, v, u, k);
  if(ctx.role[v]==='heavyEther'){
    const other=a.nb.find(x=>x.to!==u);
    if(!other||k!==1)refuse('该硒、碲中心的连接方式或价态尚未覆盖');
    const sub=nameSub(ctx,other.to,v,1),encloseGroup=sub.compound||sub.hasLoc;
    const [en,zh]=a.el==='Se'?['selanyl','硒基']:['tellanyl','碲基'];
    return {en:(encloseGroup?enclose(sub.en):sub.en)+en,
      zh:sub.zh?(encloseGroup?enclose(sub.zh):sub.zh.replace(/基$/,''))+zh:null,compound:true,
      hasLoc:sub.hasLoc,st:sub.st,zv:sub.zv,zhWhy:sub.zhWhy};
  }
  if (ctx.role[v]==='selenol')return simpleName('selanyl','氢硒基');
  if (ctx.role[v]==='tellurol')return simpleName('tellanyl','氢碲基');
  if (ctx.role[v]==='cyanatoX')return a.el==='Se'?simpleName('selenocyanato','氰硒基'):simpleName('tellurocyanato','氰碲基');
  if ((a.el==='Se'||a.el==='Te') && k===2 && ctx.role[v]==='heavyChalcogen')
    return a.el==='Se'?simpleName('selenoxo','硒亚基'):simpleName('telluroxo','碲亚基');
  if (a.el === 'N') {
    if (ctx.role[v] === 'isocyano')return simpleName('isocyano','异氰基');
    if (ctx.role[v] === 'nitroN') return simpleName('nitro', '硝基');
    // (a nitrogen chain: hydrazinyl, phenyldiazenyl, hydrazinylidene …; the
    // N of H2N–O–R: amino, in aminooxy)
    if (ctx.hydN.has(v)) { if (k === 3) refuse('含以三键相连的氮链取代基'); return subPart(ctx, v, u, k); }
    if (ctx.role[v] === 'hxN') return simpleName('amino', '氨基');
    if(ctx.role[v]==='azaniumylideneN'&&k===2)
      return simpleName('azaniumylidene','铵亚基',{zv:[ZV.ion]});
    if (ctx.role[v] === 'aminiumN') {
      // (a cationic centre as a prefix: azaniumyl, trimethylazaniumyl –
      // P-73.6; 铵基, 三甲基铵基 – CCS 2017 p. 266)
      const subs = a.nb.filter((x) => x.to !== u).map((x) => nameSub(ctx, x.to, v, 1));
      if (!subs.length) return simpleName('azaniumyl', '铵基', { zv: [ZV.ion] });
      const mono = mononuclear(subs);
      return { en: mono.en + 'azaniumyl', zh: mono.zh == null ? null : mono.zh + '铵基', zhWhy: mono.zhWhy, hasLoc: mono.hasLoc, compound: true, st: uni(...subs), zv: [ZV.ion, ...subs.flatMap((x) => x.zv || [])] };
    }
    if (ctx.role[v] === 'nitrosoN') return simpleName('nitroso', '亚硝基');
    if (ctx.role[v] === 'isoN') return simpleName('isocyanato', '异氰氧基', { zv: [ZV.acid] });
    if (ctx.role[v] === 'isoNSe')return simpleName('isoselenocyanato','异氰硒基');
    if (ctx.role[v] === 'isoNS') return simpleName('isothiocyanato', '异氰硫基', { zv: [ZV.acid] });
    // A C=N–N(ring) group is deliberately not classified as an imine
    // parent. When seen from that ring the C=N order is still essential
    // (e.g. 1-ethylideneaminoimidazolidine-2,4-dione).
    // The same holds for a substituted amidine attached via its
    // imino N, e.g. Ar–N=CH–NMe2 in a phenyl carbamate.
    const ylideneAmine=!ctx.legacyConnections&&k===1&&a.nb.length===2&&
      (ctx.ringSet.has(u)&&el(u)==='N'||ctx.role[v]==='amidineN')&&
      a.nb.some(x=>x.to!==u&&x.o===2&&el(x.to)==='C');
    const sulfilimineN=k===1&&a.nb.some(x=>x.o===2&&ctx.fs[x.to]==='sulfilimine');
    if (sulfilimineN || ylideneAmine || ctx.role[v] === 'imineN' || ctx.role[v] === 'imidateN' && k===2 || ctx.role[v] === 'amidineN' && k === 2) {
      // =N–R seen from the carbon (imino, (methylimino), (hydroxyimino)), or
      // R–N= seen from R ((propan-2-ylidene)amino)
      if (k === 2) {
        const o = a.nb.find((x) => x.to !== u);
        if (!o) return simpleName('imino', '氨亚基', { zv: [ZV.imine] });
        const R = nameSub(ctx, o.to, v, 1);
        // (羟氨亚基, 乙氧氨亚基: CCS 2017 p. 206)
        const zh = R.zh && !R.compound && !R.hasLoc ? (ctx.role[v] === 'amidineN' || R.en==='nitro' || R.en==='tert-butyl' ? R.zh : R.zh.replace(/基$/, '')) + '氨亚基' : R.zh ? enclose(R.zh) + '氨亚基' : null;
        return { en: (R.compound || R.hasLoc ? enclose(R.en) : R.en) + 'imino', zh, zhWhy: R.zhWhy, hasLoc: R.hasLoc, compound: true, st: R.st, zv: [...(R.zv || []), ZV.imine] };
      }
      const c = a.nb.find((x) => x.o === 2).to;
      const Y = withBondStereo(ctx, nameSub(ctx, c, v, 2), v, c);
      return { en: enclose(Y.en) + 'amino', zh: Y.zh ? enclose(Y.zh) + '氨基' : null, zhWhy: Y.zhWhy, hasLoc: Y.hasLoc, compound: true, st: Y.st, zv: [...(Y.zv || []), ZV.imine] };
    }
    if (ctx.role[v] === 'guanN') return guanidinoSub(ctx, v, u);
    // A higher-priority acid/ester can leave both amidine nitrogens as
    // prefixes. Their actual attachment order is essential: =NH is imino,
    // never a second amino group. Do not silently flatten other unsupported
    // multiply bonded nitrogen roles through the ordinary amine path.
    if (k !== 1 || !ctx.legacyConnections && a.nb.some(x=>x.o!==1)) refuse('该氮取代基的连接键级暂不支持');
    const others = a.nb.filter((x) => x.to !== u).map((x) => x.to);
    if (!others.length) return simpleName('amino', '氨基');
    // an acyl group on this N: acetamido (one), else as substituents of
    // amino: [acetyl(methyl)amino], (carbamoylamino), [(methoxycarbonyl)amino],
    // [(methanesulfonyl)amino]
    const acylC = others.filter((w) => ctx.fc[w] === 'amide' && ctx.grp.amide.some((g) => g.c === w && g.n === v));
    if (acylC.length === 1 && others.length === 1) return acylName(ctx, acylC[0], v, 'amido');
    return aminoName(others.map((w) => nameSub(ctx, w, v, 1)), a.h, !!ctx.zhFullAmino || ctx.role[v] === 'amidineN');
  }
  // silicon (and the other chain elements): silyl, trimethylsilyl, disilanyl
  if (HETERO_CHAIN[a.el]) { if (k !== 1) refuse('含以双键相连的硅取代基，当前命名规则暂不支持'); return subPart(ctx, v, u, k); }
  // carbon
  if (k === 3) refuse('含次基（≡C 连在母体上）的取代基，当前命名规则暂不支持');
  const f = ctx.fc[v];
  if (f && k === 1) {
    // CCS 2017 pp. 223–224. Describe the actual single-bonded
    // chalcogen even when a higher-ranking acid takes the suffix.
    if (f === 'chalcogenBranch') return simpleName(...chalcogenBranch(ctx.at,v),{compound:true});
    if (f === 'thioSacid') return simpleName('sulfanylcarbonyl','巯基羰基',{compound:true});
    if (f === 'thioOacid') return simpleName('hydroxy(thiocarbonyl)','羟基(硫代羰基)',{compound:true});
    if (f === 'dithioacid') return simpleName('sulfanyl(thiocarbonyl)','巯基(硫代羰基)',{compound:true});
    if (f === 'acid') return simpleName('carboxy', '羧基');
    if (f === 'peracid') return simpleName('carbonoperoxoyl', '过氧羧基', { zv: [ZV.peroxy] });
    // (anionic prefixes, P-72.6; CCS 2017 p. 269: 甲酸根离子基, 磺酸根离子基, 氧根离子基)
    if (f === 'carboxylate') return simpleName('carboxylato', '甲酸根离子基', { zhEncl: true, zv: [ZV.ion] });
    if (f === 'iminium') refuse('含作取代基的亚铵正离子，当前命名规则暂不支持');
    if (f === 'hydrazide') {
      // A carbonyl between two N-N chains has two directional records.
      // Viewed from one N, it is the OTHER chain that the prefix owns.
      // Taking the first record made both its meaning and the formyl fast
      // path depend on atom order.
      const groups = ctx.grp.hydrazide.filter((x) => x.c === v);
      const g = ctx.legacy130Hydrazide ? (groups.find((x) => x.n === ctx.legacy130Directions?.get(v)) || groups[0]) : groups.find((x) => x.n !== u) || groups[0];
      // The carbonyl shortcut below cannot express a thiocarbonyl. Keep
      // ordinary thiocarbohydrazide parents; refuse only this prefix path.
      if (g.thio) {
        if (ctx.legacy131Sulfur) ctx.legacyProof.lost = true;
        else {
          if(u!==g.n&&at[g.n].nb.length===2&&at[g.n2].nb.length===1)return simpleName('hydrazinecarbothioyl','肼基硫羰基',{zhEncl:true,zv:[ZV.hydrazide]});
          refuse('该带取代基的硫代酰肼前缀暂不支持');
        }
      }
      // (seen from its own N: the acyl group – N′-acetyl; on another atom,
      // –CO–NH–NH2: hydrazinecarbonyl, P-66.3.2)
      if (u === g.n) return acylName(ctx, v, u, 'acyl');
      if (at[g.n].nb.length === 2 && at[g.n2].nb.length === 1) return simpleName('hydrazinecarbonyl', '肼基羰基', { zhEncl: true, zv: [ZV.hydrazide] });
      refuse('含带取代基的肼羰基，当前命名规则暂不支持');
    }
    if (f === 'nitrileOxide')return simpleName('oxidonitriliomethyl','氧氰基',{compound:true,zhPlain:true});
    if (f === 'nitrile') return simpleName('cyano', '氰基');
    if (f === 'aldehyde') return simpleName('formyl', '甲酰基');
    if (f === 'thial') return simpleName('thioformyl','硫代甲酰基',{zhEncl:true});
    if (f === 'selenal') return simpleName('selenoformyl','硒代甲酰基',{zhEncl:true});
    if (f === 'tellural') return simpleName('telluroformyl','碲代甲酰基',{zhEncl:true});
    if (f === 'halide') {
      const x = ctx.grp.halide.find((g) => g.c === v).x;
      return simpleName(`carbono${HALO[el(x)][2].replace(/e$/, '')}oyl`, HALO[el(x)][1] + '羰基', { zhEncl: true, zv: [ZV.acid] });
    }
    if (f === 'ester') {
      const e = ctx.grp.ester.find((x) => x.c === v);
      // (an S-ester seen from its sulfur: the acyl group, acetylsulfanyl)
      if (u===e.o) return acylName(ctx,v,u,'acyl');
      if (e.thio || e.thiono && !ctx.formerGroupSites) {
        // –C(=S)OR and –C(=O)SR have the same composition but
        // different attachment. Keep both chalcogen sites explicit.
        const side=e.thio ? nameSub(ctx,e.o,v,1) : alkoxyName(nameSub(ctx,e.r,e.o,1));
        const wrap=s=>side.compound || side.hasLoc ? enclose(s) : s;
        return {...side, en:wrap(side.en)+(e.thiono?'(thiocarbonyl)':'carbonyl'),
          zh:side.zh ? wrap(side.zh)+(e.thiono?'(硫代羰基)':'羰基') : null,
          compound:true,hasLoc:false};
      }
      return oxycarbonyl(nameSub(ctx, e.r, e.o, 1));
    }
    if (f === 'amide') {
      const g = ctx.grp.amide.find((x) => x.c === v);
      // (seen from its own N: the acyl group, N-acetyl)
      if (u === g.n) return acylName(ctx, v, u, 'acyl');
      return carbamoylName(ctx, g.n, v, false);
    }
    if (f === 'thioamide') {
      const g = ctx.grp.thioamide.find((x) => x.c === v);
      if (u === g.n) return acylName(ctx,v,u,'acyl');
      return carbamoylName(ctx, g.n, v, true);
    }
    if (f === 'guanidine') {
      // H2N–C(=NH)– on an N of the parent (N-carbamimidoylacetamide)
      const g = ctx.grp.guanidine.find((x) => x.c === v);
      const o = u === g.n1 ? g.n2 : u === g.n2 ? g.n1 : null;
      if (o != null && at[o].nb.length === 1 && at[o].h === 2 && at[g.nd].nb.length === 1 && at[g.nd].h === 1) return simpleName('carbamimidoyl','甲脒基'); // CCS 2017, Table 4-1, p. 145
      refuse('含带取代基的胍基，当前命名规则暂不支持');
    }
    if (f === 'urea') {
      const g = ctx.grp.urea.find((x) => x.c === v);
      if (u !== g.n1 && u !== g.n2) refuse('含无法识别的脲结构');
      return carbamoylName(ctx, u === g.n1 ? g.n2 : g.n1, v, !!g.S);
    }
    if (f === 'cester') {
      const g = ctx.grp.cester.find((x) => x.c === v);
      if (['cyanamide', 'cyanate', 'thiocyanate'].includes(g.kind)) return simpleName('cyano', '氰基');
      if (!['carbamate', 'carbonate'].includes(g.kind)) refuse('该碳酸衍生物作前缀的组合暂不支持');
      if (g.kind === 'carbamate') {
        if (u === g.n) return oxycarbonyl(nameSub(ctx, g.r, g.o, 1));
        if (u === g.o) return carbamoylName(ctx, g.n, v, false);
      } else {
        const [o2, r2] = u === g.o ? [g.o2, g.r2] : [g.o, g.r];
        return oxycarbonyl(nameSub(ctx, r2, o2, 1));
      }
      refuse('含无法识别的碳酸衍生物结构');
    }
    if (f === 'ketone' || f==='thione') return acylName(ctx, v, u, 'acyl');
    if (['selone','tellone'].includes(f)) refuse('含硫代酰基等取代基，当前命名规则暂不支持');
    // (an imine carbon: (hydroxyimino)methyl, 1-(methylimino)ethyl)
    if (f === 'imine') return subPart(ctx, v, u, k);
  }
  const retained = retainedCarbonSub(ctx, v, u, k);
  if (retained) return retained;
  return subPart(ctx, v, u, k);
}

// Shared structural retained-prefix recognition. Boundary modules pass the
// actual attachment carbon's H count, before their perception cap was added.
function retainedCarbonSub(ctx, v, u, k, h = ctx.at[v].h) {
  const a = ctx.at[v], at = ctx.at, el = ctx.el;
  // The boundary can be silicon, even if all three neighbours are
  // methyls. Only a neutral carbon can form tert-butyl or benzyl.
  if (el(v) !== 'C' || a.charge) return null;
  if (k === 1 && h === 0) {
    const ms = a.nb.filter((x) => x.to !== u);
    if (ms.length === 3 && ms.every((x) => el(x.to) === 'C' && x.o === 1 && at[x.to].h === 3)) return simpleName('tert-butyl', '叔丁基', { alk: 'tert' });
  }
  if (k === 1 && h === 2) {
    const ms = a.nb.filter((x) => x.to !== u);
    const r = ms.length === 1 ? ctx.ringOf[ms[0].to] : -1;
    if (r >= 0 && ctx.rings[r].kind === 'benzene' && ctx.rings[r].atoms.every((x) => x === ms[0].to || (at[x].nb.length === 2 && at[x].h === 1))) return simpleName('benzyl', '苄基', { esterZh: '苯甲' });
  }
  if (k === 2 && h === 1) {
    const ms = a.nb.filter((x) => x.to !== u);
    const r = ms.length === 1 && ms[0].o === 1 ? ctx.ringOf[ms[0].to] : -1;
    if (r >= 0 && ctx.rings[r].kind === 'benzene' && ctx.rings[r].atoms.every((x) => x === ms[0].to || (at[x].nb.length === 2 && at[x].h === 1))) return simpleName('benzylidene', '苯甲亚基');
  }
  return null;
}

// what hangs on a sulfur outside a ring, seen from u: sulfanyl,
// (methylsulfanyl), (methanesulfinyl), (methanesulfonyl), sulfo, sulfamoyl,
// (chlorosulfonyl), sulfanylidene
function sulfurSub(ctx, s, u, k) {
  const at = ctx.at, el = ctx.el;
  const f = ctx.fs[s];
  if(f==='sulfilimine'){
    if(ctx.ord(s,u)!==k)refuse('该硫氮双键的连接方式尚未覆盖');
    const subs=at[s].nb.filter(x=>x.to!==u).map(({to:t,o})=>{
      if(o===1)return nameSub(ctx,t,s,1);
      const c=at[t].nb.find(x=>x.to!==s).to;
      const ac=acylName(ctx,c,t,'acyl');
      return {en:(ac.compound||ac.hasLoc?enclose(ac.en):ac.en)+'imino',
        zh:ac.zh?enclose(ac.zh)+'氨亚基':null,zhWhy:ac.zhWhy,hasLoc:ac.hasLoc,
        compound:true,st:ac.st,zv:[...(ac.zv||[]),ZV.imine]};
    });
    const p=mononuclear(subs),st=uni(...subs),d=ctx.G.cipA.get(s);
    const prefix=d==='R'||d==='S'?'('+d+')-':'';
    if(prefix)st.add('a'+s);
    return {...p,en:prefix+p.en+(k===2?'-λ⁴-sulfanylidene':'-λ⁴-sulfanyl'),
      zh:p.zh?prefix+p.zh+(k===2?'-λ⁴-硫烷亚基':'-λ⁴-硫烷基'):null,compound:true,
      st,zv:[...subs.flatMap(r=>r.zv||[]),ZV.sulfur,...(prefix?[ZV.stsub]:[])]};
  }
  if (k === 2) return simpleName('sulfanylidene', '硫亚基', { zv: [ZV.sulfur] });
  const zv = [ZV.sulfur];
  if (f === 'thiolate') return simpleName('sulfido', '硫根离子基', { zhEncl: true, zv: [ZV.ion] });
  if (f === 'ss') {
    // a sulfur chain: as a parent hydride (trisulfanyl …; in Chinese from
    // two atoms on, 甲基二硫烷基), or in English –S–S–R: R-disulfanyl,
    // –S–SH: disulfanyl (P-63.3.1, P-63.4.2.2)
    const chain = [s];
    for (let k2 = 0; k2 < chain.length; k2++) for (const x of at[chain[k2]].nb) if (ctx.fs[x.to] === 'ss' && !chain.includes(x.to)) chain.push(x.to);
    if (chain.length >= S_CHAIN_MIN[ctx.lang || 'en']) return subPart(ctx, s, u, k);
    const s2 = chain[1];
    const w = at[s2].nb.find((x) => x.to !== s)?.to;
    if (w == null) return simpleName('disulfanyl', '二硫烷基', { zv: [ZV.ss] });
    const R = nameSub(ctx, w, s2, 1);
    const cz = R.compound || R.hasLoc;
    return { en: (cz ? enclose(R.en) : R.en) + 'disulfanyl', zh: R.zh ? (cz ? enclose(R.zh) : R.zh) + '二硫烷基' : null, zhWhy: R.zhWhy, hasLoc: R.hasLoc, compound: true, st: R.st, zv: [...(R.zv || []), ZV.ss] };
  }
  if (f === 'thiol') return simpleName('sulfanyl', '巯基', { zv });
  if (f === 'sulfide') {
    const w = at[s].nb.find((x) => x.to !== u).to;
    const R = nameSub(ctx, w, s, 1);
    const plain = !R.compound && !R.hasLoc;
    return { en: (plain ? R.en : enclose(R.en)) + 'sulfanyl', zh: R.zh ? (plain && R.zh.endsWith('基') ? R.zh.slice(0, -1) + '硫基' : enclose(R.zh) + '硫基') : null, zhWhy: R.zhWhy, hasLoc: R.hasLoc, compound: true, st: R.st, zv: [...(R.zv || []), ...zv] };
  }
  // an acyl-type group named from the hydride it hangs on: methanesulfonyl,
  // benzenesulfonyl, piperidine-1-sulfonyl (P-65.3.2.2.2; in parentheses)
  const acylS = (w, word) => {
    const nm = subPart(ctx, w, s, 1, word);
    const R = nameSub(ctx, w, s, 1);
    const zh = R.zh ? (R.compound || R.hasLoc ? enclose(R.zh) : R.zh) + (word === 'sulfonyl' ? '磺酰基' : '亚磺酰基') : null;
    return { en: nm.en, zh, zhWhy: R.zhWhy, hasLoc: nm.hasLoc, compound: true, st: uni(nm, R), zv: [...(nm.zv || []), ...zv] };
  };
  if (f === 'sulfoxide') {
    const nm = acylS(at[s].nb.find((x) => x.to !== u && el(x.to) !== 'O').to, 'sulfinyl');
    const d = ctx.G.cipA.get(s);
    if (!d) return nm;
    // (a configuration at the sulfur: before the prefix, no locant – [(R)-methanesulfinyl]benzene)
    const st = new Set(nm.st); st.add('a' + s);
    return { ...nm, en: `(${d})-${nm.en}`, zh: nm.zh ? `(${d})-${nm.zh}` : null, st, zv: [...(nm.zv || []), ZV.stsub] };
  }
  if (f === 'sulfone') return acylS(at[s].nb.find((x) => x.to !== u && x.o === 1).to, 'sulfonyl');
  const g = ctx.grp[f]?.find((x) => x.s === s);
  if (!g) refuse('含无法识别的硫原子');
  if (f === 'sfen') {
    const other = at[s].nb.find((x) => x.to !== u);
    if (!other) refuse('二价硫的取代基边界不完整');
    const R = nameSub(ctx, other.to, s, 1), plain = !R.compound && !R.hasLoc;
    return { en: (plain ? R.en : enclose(R.en)) + 'sulfanyl', zh: R.zh == null ? null : (plain && !/氧基$|氨基$/.test(R.zh) ? R.zh.replace(/基$/, '') : plain ? R.zh : enclose(R.zh)) + '硫基', zhWhy: R.zhWhy, hasLoc: R.hasLoc, compound: true, st: R.st, zv: R.zv || [] };
  }
  if(f==='sulfate'){
    // CCS 2017 pp. 224, 229, 269. An O–SO3(H/−) branch keeps
    // the linking O. A second organic O substituent is not an acid.
    const other=g.ligands.find(l=>l.o!==u);
    if(!g.ligands.some(l=>l.o===u)||!other)refuse('该硫酸酯的连接位置不完整');
    if(other.r==null)return g.ionic?simpleName('sulfonato','磺酸根离子基',{zv:[...zv,ZV.ion]}):simpleName('sulfo','磺酸基',{zv});
    if(el(other.r)!=='C')refuse('该硫酸酯作前缀的组合暂不支持');
    const R=alkoxyName(nameSub(ctx,other.r,other.o,1));
    const enc=R.compound||R.hasLoc;
    return {en:(enc?enclose(R.en):R.en)+'sulfonyl',zh:R.zh?(enc?enclose(R.zh):R.zh)+'磺酰基':null,
      st:R.st,zhWhy:R.zhWhy,hasLoc:R.hasLoc,compound:true,zv:[...zv,...(R.zv||[])]};
  }
  if(f==='sfaacid'&&u===g.n)return g.ionic?simpleName('sulfonato','磺酸根离子基',{zv:[...zv,ZV.ion]}):simpleName('sulfo','磺酸基',{zv});
  if (['sfaacid', 'sfaester', 'sfadiamide'].includes(f)) refuse('该氨基替硫酸衍生物作前缀的组合暂不支持');
  if (['sfinacid', 'sfinamide', 'sfinester'].includes(f) && u !== g.c) return acylS(g.c, 'sulfinyl');
  // reached from a heteroatom (the N of a sulfonamide, the O of a sulfonate):
  // the sulfonyl group of the carbon it is on
  if (u !== g.c) return acylS(g.c, 'sulfonyl');
  if (f === 'sfinacid') return simpleName('sulfino', '亚磺酸基', { zv });
  if (f === 'sfinamide' || f === 'sfinester' || f === 'sothiol') refuse('该含硫基团的取代前缀组合暂不支持');
  if (f === 'sacid') return simpleName('sulfo', '磺酸基', { zv });
  if (f === 'sulfinate') return simpleName('sulfinato', '亚磺酸根离子基', { zhEncl: true, zv: [...zv, ZV.ion] });
  if (f === 'sulfonate') return simpleName('sulfonato', '磺酸根离子基', { zhEncl: true, zv: [...zv, ZV.ion] });
  if (f === 'shalide') return simpleName(`${HALO[el(g.x)][0]}sulfonyl`, HALO[el(g.x)][1] + '磺酰基', { compound: true, zv });
  if (f === 'samide') {
    const subs = at[g.n].nb.filter((x) => x.to !== s).map(x=>x.o===2?
      withBondStereo(ctx,nameSub(ctx,x.to,g.n,2),g.n,x.to):nameSub(ctx,x.to,g.n,1));
    if (!subs.length) return simpleName('sulfamoyl', '氨磺酰基', { zv });
    const am = aminoName(subs, at[g.n].h, true);
    return { ...am, en: am.en.replace(/amino$/, 'sulfamoyl').replace(/^anilino$/, 'phenylsulfamoyl'), zh: nSubstitutedAcylZh(subs, am, '磺酰基'), compound: true, zv: [...(am.zv || []), ...zv] };
  }
  if (f === 'sester') {
    const R = nameSub(ctx, g.r, g.o, 1);
    const ax = alkoxyName(R);
    return { ...ax, en: (ax.compound ? enclose(ax.en) : ax.en) + 'sulfonyl', zh: oxyPrefixZh(ax, '磺酰基'), compound: true, zv: [...(ax.zv || []), ...zv] };
  }
  refuse('含无法识别的硫原子');
}

// R–O–CO–: methoxycarbonyl, (propan-2-yloxy)carbonyl → [(propan-2-yl)oxy]carbonyl
function oxycarbonyl(R) {
  const ax = alkoxyName(R);
  return { ...ax, en: (ax.compound ? enclose(ax.en) : ax.en) + 'carbonyl', zh: oxyPrefixZh(ax, '羰基'), hasLoc: false, compound: true };
}

function oxyPrefixZh(alkoxy, end) {
  if (!alkoxy.zh) return null;
  return (alkoxy.compound ? enclose(alkoxy.zh) : alkoxy.zh.replace(/基$/, '')) + end;
}

// H2N–CO– with what is on its N: carbamoyl, (methylcarbamoyl),
// [methyl(phenyl)carbamoyl]; carbamothioyl
function carbamoylName(ctx, nn, c, thio) {
  const subs = ctx.at[nn].nb.filter((x) => x.to !== c)
    .map(x=>nameSub(ctx,x.to,nn,ctx.fs[x.to]==='sulfilimine'?x.o:1));
  const w = thio ? 'carbamothioyl' : 'carbamoyl';
  if (!subs.length) return simpleName(w, thio ? '氨基硫羰基' : '氨基羰基', { zhEncl: true, zv: thio ? [ZV.sulfur] : [] });
  const am = aminoName(subs, ctx.at[nn].h, true);
  return { ...am, en: am.en.replace(/amino$/, w).replace(/^anilino$/, 'phenyl' + w), zh: nSubstitutedAcylZh(subs, am, thio ? '硫羰基' : '羰基'), compound: true, zv: [...(am.zv || []), ...(thio ? [ZV.sulfur] : [])] };
}

// CCS 2017 §6.5.1.2.2: the single N-located prefix (printed p. 219)
// and the complete disubstituted amino group before carbonyl (p. 218).
function nSubstitutedAcylZh(subs, amino, end) {
  if (!amino.zh) return null;
  if (subs.length === 1) return locantedPrefixes([{ nm: subs[0], loc: 'N' }], 'zh') + '氨基' + end;
  return enclose(amino.zh) + end;
}

// RO– from the name of R
function alkoxyName(R) {
  const contractEn = R.alk === 'alkyl' || R.alk === 'phenyl' || R.alk === 'tert';
  let en, compound;
  if (contractEn) { en = R.en.replace(/yl$/, 'oxy'); compound = R.compound; }
  else { en = (R.compound || R.hasLoc ? enclose(R.en) : R.en) + 'oxy'; compound = true; }
  let zh = null, zhWhy = R.zhWhy || null;
  // (an amino group: 氨基氧基, (二甲基氨基)氧基 – not contracted)
  if (R.zh) zh = R.zh === '氨基' ? '氨基氧基' : ['膦酸基','硼酸基','磺酸基','磺酸根离子基','硝基'].includes(R.zh) ? R.zh + '氧基' : /-\d+(,\d+)*-基$/.test(R.zh) || /亚基$/.test(R.zh) || (R.hasLoc && /肼基$/.test(R.zh)) || /[磺羰膦]酰基$|羰基$|氨基$|膦酸基$|亚膦基$|硼酸基$|硼烷基$/.test(R.zh) ? enclose(R.zh) + '氧基' : R.zh.replace(/基$/, '氧基');
  return { en, zh, zhWhy, hasLoc: R.hasLoc, compound, st: R.st, zv: R.zv || [] };
}

function englishPrefix(nm, count, enclosed, compound = nm.compound || nm.aPrefix) {
  if (count === 1) return enclosed ? enclose(nm.en) : nm.en;
  if (compound) return enBis(count) + enclose(nm.en);
  const body = enclosed || isoStart(nm.en) ? enclose(nm.en) :
    (nm.en.startsWith('tert-') ? '-' : '') + nm.en;
  return enMult(count) + body;
}

// Substituents on a mononuclear parent (P-16.5.1.3.1) are alphanumerical.
// Later prefixes are enclosed: ethyldi(methyl)azaniumyl.
function mononuclear(subs,compactRepeats=false) {
  const groups = new Map();
  for (const x of subs) { if (!groups.has(x.en)) groups.set(x.en, { nm: x, n: 0 }); groups.get(x.en).n++; }
  const gl = [...groups.values()].sort((a, b) => alphaCmp(a.nm, b.nm));
  let en = '', zh = '', zhWhy = null;
  gl.forEach((g, i) => {
    // Separate repeats of EH groups from an E–E chain. Diselanyl,
    // for example, is not a pair of independent selanyl groups.
    const twice=g.n>1&&/^(?:sulfanyl|selanyl|tellanyl|boranyl|phosphanyl|arsanyl|silyl|germyl|stannyl|plumbyl|thioacetyl|thiopropionyl|[a-z]+anethioyl)$/.test(g.nm.en);
    const nm=twice?{...g.nm,compound:true}:g.nm, cz=nm.compound||nm.hasLoc;
    en += englishPrefix(nm, g.n, cz || (i > 0 && !(compactRepeats && g.n>1)));
    if (nm.zh == null) { zhWhy = zhWhy || nm.zhWhy || '中文写法'; return; }
    // (二(2,2,2-三氟乙氧基): a multiplied compound prefix keeps its own marks)
    const zb = g.n > 1 && zhCountGroup(nm.zh) ? enclose(nm.zh) : nm.zh;
    zh += cz ? (g.n > 1 ? zhMult(g.n) + enclose(nm.zh) : enclose(nm.zh)) : i > 0 ? enclose(zhMult(g.n) + zb) : zhMult(g.n) + zb;
  });
  return { en, zh: zhWhy ? null : zh, zhWhy, hasLoc: gl.some((g) => g.nm.hasLoc) };
}

function locantedPrefixes(items, lang) {
  const groups = new Map();
  for (const { nm, loc } of items) {
    if (!groups.has(nm.en)) groups.set(nm.en, { nm, locs: [] });
    groups.get(nm.en).locs.push(loc);
  }
  return [...groups.values()].sort((a, b) => alphaCmp(a.nm, b.nm)).map(({ nm, locs }) => {
    const n = locs.length, ls = locs.sort((a,b)=>String(a).localeCompare(String(b),'en',{numeric:true})).join(',') + '-', word = nm[lang];
    if (word == null) throw new Refusal(nm.zhWhy || '该取代基暂不给中文名', true);
    const complex = nm.compound || nm.hasLoc;
    if (lang === 'en') return ls + englishPrefix(nm,n,complex,complex || nm.aPrefix);
    const enclosed = complex || (!nm.zhPlain && nm.zhEncl) || (n > 1 && zhCountGroup(word));
    return ls + zhMult(n) + (enclosed ? enclose(word) : word);
  }).join('-');
}

// ---------------------------------------------------------------- P and B
// A phosphorus or boron centre (perceive: ctx.pb) as the parent – P-67.1,
// P-68.1.3, P-68.3.2, P-73, P-74: phosphanes and boranes with their
// substituents (triphenylphosphane, chlorodi(cyclohexyl)borane), λ⁵-
// phosphanones (triphenyl-λ⁵-phosphanone), phosphanium and boranuide ions,
// the mononuclear oxoacids and their esters (phenylphosphonic acid, diethyl
// phenylphosphonate, triethyl phosphate, methyl dihydrogen phosphate,
// phenylboronic acid, diphenylborinic acid, tributyl borate). Chinese (CCS
// 2017 pp. 43, 147–149, 229–230, 252, 268): 磷烷, 苯基膦酸, 甲基膦酸二乙酯,
// 磷酸三甲酯, 膦酸二甲酯, 硼烷, 鏻; 苯基硼酸, 次硼酸 as in current use.
const PB_ACID = {
  // element : P=O : number of O – [acid, ester or anion, Chinese]
  'P:1:3': ['phosphoric acid', 'phosphate', '磷酸'], 'P:1:2': ['phosphonic acid', 'phosphonate', '膦酸'], 'P:1:1': ['phosphinic acid', 'phosphinate', '次膦酸'],
  'P:0:3': ['phosphorous acid', 'phosphite', '亚磷酸'], 'P:0:2': ['phosphonous acid', 'phosphonite', '亚膦酸'], 'P:0:1': ['phosphinous acid', 'phosphinite', '次亚膦酸'],
  'B:0:3': ['boric acid', 'borate', '硼酸'], 'B:0:2': ['boronic acid', 'boronate', '硼酸'], 'B:0:1': ['borinic acid', 'borinate', '次硼酸'],
};
// the phosphane or borane that is the parent hydride when no characteristic
// group is (P-44.1.2: N > P > Si > B > O, S > C – 2-(diphenylphosphanyl)-
// pyridine, but diphenylphosphane, tri(furan-2-yl)phosphane); several of
// them: named as prefixes (1,2-bis(diphenylphosphanyl)ethane)
function pbParent(ctx) {
  const hs = [...ctx.pb].filter(([, k]) => k === 'hydride').map(([i]) => i);
  if (hs.length !== 1) return null;
  const X = hs[0], e = ctx.el(X);
  const senior = e === 'P' ? ['N'] : ['N', 'P', 'Si'];
  for (let i = 0; i < ctx.n; i++) {
    if (i === X || !senior.includes(ctx.el(i))) continue;
    if (ctx.ringSet.has(i) || ctx.hydN.has(i) || (ctx.el(i) !== 'N' && (ctx.pb.has(i) || ctx.el(i) === 'Si'))) return null;
  }
  return X;
}
function nameCenter(ctx, lang, X, kind) {
  const at = ctx.at, A = at[X], E = ctx.el(X);
  const oxo = A.nb.find((x) => x.o === 2);
  const subs = [], OH = [], OR = [];
  for (const x of A.nb) {
    if (x.o !== 1) continue;
    const w = x.to;
    if (ctx.role[w] === 'pOH') OH.push(w);
    else if (ctx.role[w] === 'pOR') OR.push(w);
    else subs.push(nameSub(ctx, w, X, 1));
  }
  // P-93.2.1: the local mononuclear parent has no numerical stereolocant.
  // Other specified units are cited inside their separately nested prefixes;
  // fin/checkStereo below still requires coverage of every original unit.
  let stx = '';
  const st = uni(...subs);
  if (ctx.G.cipA.has(X)) {
    stx = `(${ctx.G.cipA.get(X)})-`;
    st.add('a' + X);
  }
  const pre = subs.length ? mononuclear(subs) : { en: '', zh: '', zhWhy: null };
  for (const z of subs.flatMap((x) => x.zv || [])) ctx.zv.add(z);
  const fin = (en, zh, extra = []) => {
    const all = uni({ st }, ...extra);
    checkStereo(ctx, all);
    if (lang === 'zh') { if (zh == null) throw new Refusal(pre.zhWhy || '该磷、硼化合物的中文写法', true); return zh; }
    return en;
  };
  const zhPre = pre.zh;
  if (kind === 'hydride' || kind === 'pone' || kind === 'phosphonium' || kind === 'boranuide') {
    const w = { hydride: E === 'P' ? ['phosphane', '磷烷'] : ['borane', '硼烷'], phosphonium: ['phosphanium', '磷正离子'], boranuide: ['boranuide', '硼酸'] }[kind]
      || (ctx.el(oxo.to) === 'O' ? ['λ⁵-phosphanone', 'λ⁵-磷烷酮'] : ['λ⁵-phosphanethione', 'λ⁵-磷烷硫酮']);
    const hy = kind === 'pone' && pre.en ? '-' : '';
    return fin(stx + pre.en + hy + w[0], zhPre == null ? null : stx + zhPre + (kind === 'pone' && zhPre ? '-' : '') + w[1]);
  }
  const W = PB_ACID[`${E}:${oxo ? 1 : 0}:${OH.length + OR.length}`];
  if (!W) refuse('含无法识别的磷、硼含氧酸');
  if (!OR.length) return fin(stx + pre.en + W[0], zhPre == null ? null : stx + zhPre + W[2]);
  // esters: the organyl groups (alphanumerical, multiplied), hydrogen for
  // the acid OH left (methyl dihydrogen phosphate, P-65.6.3.2.3), the anion
  const Rs = OR.map((o) => nameSub(ctx, at[o].nb.find((y) => y.to !== X).to, o, 1));
  for (const z of Rs.flatMap((x) => x.zv || [])) ctx.zv.add(z);
  const species = new Map();
  for (const r of Rs) { if (!species.has(r.en)) species.set(r.en, { nm: r, n: 0 }); species.get(r.en).n++; }
  const sp = [...species.values()].sort((a, b) => alphaCmp(a.nm, b.nm));
  // (tri(propan-2-yl), tris(2-chloroethyl) – P-16.9.4)
  const words = sp.map(({ nm, n }) => (n === 1 ? nm.en : nm.compound ? enBis(n) + enclose(nm.en) : nm.hasLoc ? enMult(n) + enclose(nm.en) : enMult(n) + nm.en));
  if (OH.length) words.push((OH.length > 1 ? enMult(OH.length) : '') + 'hydrogen');
  const anion = pre.en + W[1];
  words.push(stx ? stx + enclose(anion) : anion);
  let zh = null;
  if (zhPre != null && Rs.every((r) => r.zh)) {
    const simple = (r) => !r.compound && !r.hasLoc && !/\d/.test(r.zh);
    const org = sp.length === 1
      ? (sp[0].n === 1 ? esterOrganylZh(sp[0].nm) : zhMult(sp[0].n) + (zhNumStart(sp[0].nm.zh) ? enclose(sp[0].nm.zh) : esterZh(sp[0].nm) || enclose(sp[0].nm.zh)))
      : sp.map(({ nm, n }) => zhMult(n) + (simple(nm) && !(n > 1 && zhNumStart(nm.zh)) ? nm.zh : enclose(nm.zh))).join('');
    zh = stx + zhPre + W[2] + (OH.length ? (OH.length > 1 ? zhMult(OH.length) : '') + '氢' : '') + org + '酯';
  }
  return fin(words.join(' '), zh, Rs);
}

// a phosphorus or boron centre as a prefix: phosphanyl, (diphenylphosphanyl),
// phosphono, (diethoxyphosphoryl), (diphenylphosphoryl), borono, boranyl
// (P-67.1.4, P-68.1.3; CCS 2017 pp. 147–148: 亚膦基, 二甲氧基亚膦基, 膦酸基,
// 二乙氧基膦酰基 – (二羟基)膦酰基; 硼酸基)
function pbPrefix(ctx, X, u, k) {
  const kind = ctx.pb.get(X);
  if (k !== 1) refuse('含以双键相连的磷、硼取代基（如磷叶立德），当前命名规则暂不支持');
  if (kind === 'phosphonium' || kind === 'boranuide') refuse('含作取代基的磷正离子、硼负离子，当前命名规则暂不支持');
  const A = ctx.at[X], E = ctx.el(X);
  const oxo = A.nb.find((x) => x.o === 2);
  if (oxo && ctx.el(oxo.to) === 'S') refuse('含硫代膦酰基等取代基，当前命名规则暂不支持');
  const others = A.nb.filter((x) => x.to !== u && x.o === 1);
  const allOH = others.length === 2 && others.every((x) => ctx.role[x.to] === 'pOH');
  if (allOH && (oxo || E === 'B')) return E === 'B' ? simpleName('borono', '硼酸基') : simpleName('phosphono', '膦酸基');
  // CCS 2017 table 4-2 (p. 148), P-67.1. A single free valence
  // on PH(O)(OH) is distinct from >P(O)OH. Never delete P-H when
  // converting the former to a monovalent prefix.
  const ph=!ctx.legacyConnections && E==='P' && oxo && A.h>0;
  const word = E === 'B' ? ['boranyl', '硼烷基'] : ph ? ['phosphinoyl','二氢膦酰基'] :
    oxo ? ['phosphoryl', '膦酰基'] : ['phosphanyl', '亚膦基'];
  if (!others.length) return simpleName(word[0], word[1]);
  const subs = others.map((x) => nameSub(ctx, x.to, X, 1));
  const mono = mononuclear(subs);
  const st = uni(...subs), stx = ctx.G.cipA.has(X) ? `(${ctx.G.cipA.get(X)})-` : '';
  if (stx) st.add('a' + X);
  const zh=ph&&mono.zh?(mono.en==='hydroxy'?'次膦酸基':'氢'+enclose(subs[0].zh)+'膦酰基'):mono.zh?mono.zh+word[1]:null;
  return { en: stx + mono.en + word[0], zh: zh?stx+zh:null, zhWhy: mono.zhWhy, hasLoc: mono.hasLoc, compound: true, st, zv: subs.flatMap((x) => x.zv || []) };
}

// R2N– (amino with substituents)
function aminoName(subs, h, fullZh = false) {
  const s = [...subs].sort(alphaCmp);
  if (s.length === 1 && s[0].en === 'phenyl' && h === 1) return simpleName('anilino', '苯氨基');
  // (乙酰氨基, 甲氨基 – but 氨基羰基氨基, CCS 书正文 “(氨基羰基氨基)”)
  // (羟基氨基, 甲氧基氨基: CCS 2017 p. 184 – not contracted)
  const zhOne = (x) => (x.zh && !x.hasLoc && !x.compound ? (fullZh || /羰基$|羟基$|氧基$|^硝基$|^磺酸(根离子)?基$/.test(x.zh) ? x.zh : x.zh.replace(/基$/, '')) : null);
  let en, zh = null;
  let zhWhy = s.find((x) => x.zhWhy)?.zhWhy || null;
  if (s.length === 1) {
    const x = s[0];
    en = (x.compound || x.hasLoc ? enclose(x.en) : x.en) + 'amino';
    zh = zhOne(x) != null ? zhOne(x) + '氨基' : x.zh ? enclose(x.zh) + '氨基' : null;
  } else if (s[0].en === s[1].en) {
    const x = s[0];
    en = (x.compound || x.aPrefix ? enBis(2) + enclose(x.en) : enMult(2) + (x.hasLoc ? enclose(x.en) : x.en)) + 'amino';
    zh = x.zh ? '二' + (zhOne(x) != null && !zhNumStart(x.zh) ? zhOne(x) : enclose(x.zh)) + '氨基' : null;
  } else {
    const [x, y] = s;
    en = (x.compound || x.hasLoc ? enclose(x.en) : x.en) + enclose(y.en) + 'amino';
    zh = x.zh && y.zh ? (x.compound || x.hasLoc ? enclose(x.zh) : x.zh) + enclose(y.zh) + '氨基' : null;
  }
  return { en, zh: zhWhy ? null : zh, zhWhy: zh ? zhWhy : zhWhy || '中文写法', hasLoc: s.some((x) => x.hasLoc), compound: true, st: uni(...s), zv: [...new Set(s.flatMap((x) => x.zv || []))] };
}

// an acyl group at carbonyl carbon c bonded to `from`; variant 'acyl'
// (acetyl), 'amido' (acetamido, bonded by N), 'oxy' (acetyloxy, by O),
// 'acid' (acetic acid, for anhydride names)
function acylName(ctx, c, from, variant) {
  const at = ctx.at;
  // CCS 2017 pp. 239–240, 261. A C=S contributes the thioacyl
  // suffix itself. Never append a second oxygen-containing suffix.
  const thio = at[c].nb.find(x=>x.o===2&&ctx.el(x.to)==='S');
  if (thio && (variant==='acyl'||variant==='oxy')) {
    const invalid=()=>refuse('含硫代酰基（N-硫代酰基）取代基，当前命名规则暂不支持');
    const seen=new Set([thio.to]);
    if (at[thio.to].nb.length!==1||at[thio.to].charge||isIso(ctx,thio.to)) invalid();
    let prev=from, i=c;
    for (;;) {
      if (seen.has(i)||ctx.el(i)!=='C'||at[i].charge||isIso(ctx,i)) invalid();
      seen.add(i);
      const next=at[i].nb.filter(x=>x.to!==prev&&x.to!==thio.to);
      if (next.length>1||at[i].h!==(i===c?1:3)-next.length) invalid();
      if (!next.length) break;
      if (next[0].o!==1) invalid();
      prev=i; i=next[0].to;
    }
    const n=seen.size-1;
    const en=['','thioformyl','thioacetyl','thiopropionyl'][n]||enStem(n)+'anethioyl';
    const zh=zhStem(n)+(n>10?'烷':'')+'硫代酰基';
    if(variant==='oxy')return simpleName(en+'oxy',zh.slice(0,-1)+'氧基',{compound:true});
    return simpleName(en,zh,{zhEncl:true});
  }
  const others = at[c].nb.filter((x) => x.to !== from && (ctx.el(x.to) === 'C' || ctx.ringSet.has(x.to)) && x.o === 1);
  if (!others.length) {
    // A genuine formyl carbon bears one H and just its carbonyl oxygen
    // beside the attachment. An unimplemented N/O/S branch is not H.
    const rest = at[c].nb.filter((x) => x.to !== from);
    if (at[c].h !== 1 || rest.length !== 1 || rest[0].o !== 2 || ctx.el(rest[0].to) !== 'O') {
      if (!ctx.legacy130Hydrazide) refuse('该杂原子酰基的连接暂不能完整命名');
      ctx.legacy130LostBranch = true;
      if (ctx.legacyProof) ctx.legacyProof.lost = true;
    }
    const t = C1_ONE[variant === 'acyl' ? 'acyl' : variant];
    // (formyloxy, as acetyloxy, is set off in parentheses: 4-(formyloxy)benzoic acid)
    return simpleName(t[0], t[1], variant === 'oxy' ? { compound: true } : {});
  }
  const q = others[0].to;
  const scope = { mode: 'acyl', root: c, atoms: subtree(ctx, c, from) };
  if (ctx.ringSet.has(q)) scope.anchor = q;
  const part = buildPart(ctx, scope);
  if (variant === 'oxy') {
    // RC(=O)O–: acyl name + 'oxy' (acetyloxy)
    const base = partName(ctx, part, 'acyl');
    const en = (base.compound || base.hasLoc ? enclose(base.en) : base.en) + 'oxy';
    const zh = base.zh && (base.compound || base.hasLoc ? enclose(base.zh) + '氧基' : base.zh.replace(/基$/, '氧基'));
    return { en, zh, zhWhy: base.zhWhy, hasLoc: base.hasLoc, compound: true, st: base.st, zv: base.zv };
  }
  return partName(ctx, part, variant);
}

// ---------------------------------------------------------------- whole names
function render(ctx, part, lang) {
  const nm = partName(ctx, part);
  // CCS 2017 pp.240,284. A single sulfinamide has one central S.
  // The C=N descriptor of the divalent N substituent stays in its
  // brackets, distinct from R or S at sulfur. Leave the normal
  // completeness check in force for multiple possible parent sites.
  if(part.kind==='sfinamide'&&ctx.grp.sfinamide.length===1&&!part.v.stereo.length){
    const s=ctx.grp.sfinamide[0].s,d=ctx.G.cipA.get(s);
    if(d==='R'||d==='S'){
      const marked={...nm,st:new Set([...(nm.st||[]),'a'+s])};
      return '('+d+')-'+finish(ctx,marked,[],false,lang);
    }
  }
  // ((R)-phenyl(pyridin-2-yl)methanol: no locant on a one-atom parent)
  return finish(ctx, nm, part.v.stereo, part.cite || (lang === 'en' && part.isoCite), lang, part.type === 'chain' && part.size === 1);
}

// The N atom of an N-substituted aziridine can be considered a second
// stereocentre by a name reader even when the molecular graph excludes
// the amide N. Keep the carbon locant explicit (CCS 2017 §7.3, pp.284–287).
function threeMemberedNitrogen(G) {
  if(G.cipA.size!==1)return false;
  const i=G.cipA.keys().next().value, a=G.at[i];
  return a.el==='C' && a.nb.some(({to:j,o})=>{
    const n=G.at[j];
    return o===1 && n.el==='N' && n.nb.length===3 && !n.charge &&
      n.nb.some(x=>x.o===1&&x.to!==i&&a.nb.some(y=>y.to===x.to&&y.o===1));
  });
}

// The stereodescriptors with their locants: (2R,3S)-, (5E)-. Without the
// locant only when the structure has one stereogenic unit in all (specified
// or not): Chinese (R)-丁-2-醇. With another unit whose configuration is not
// given, the locant says which one is meant – (5E)- and (2E)-1-chlorohepta-
// 2,5-diene are not the same compound (P-91.3, P-93.4.2.1.2).
function stereoText(ctx, stereo, cite, lang, oneAtom = false) {
  if (!stereo.length) return '';
  const alone = stereo.length === 1 && ctx.G.units <= 1;
  if (lang === 'zh' && alone) {
    const locant=stereo[0][0];
    const citeRing=locant!=null&&locant!==''&&threeMemberedNitrogen(ctx.G);
    return `(${citeRing?locStr(locant):''}${stereo[0][2]})-`;
  }
  if (!cite) {
    if (!alone) refuse('立体描述需要位次，而名称不写位次，当前命名规则暂不支持');
    // (English: the locant of the unit when it has one – (8aS)-octahydro-
    // pyrrolo[1,2-a]pyrazine, methyl (2S)-…acetate, as the PIN examples)
    return lang === 'en' && !oneAtom && stereo[0][0] !== '' && stereo[0][0] != null && /^[RSrs]$/.test(stereo[0][2]) ? `(${locStr(stereo[0][0])}${stereo[0][2]})-` : `(${stereo[0][2]})-`;
  }
  return '(' + stereo.map((s) => locStr(s[0]) + s[2]).join(',') + ')-';
}

// every specified stereogenic unit must be cited somewhere in the name
// (and every nuclide: 'i…' – P-82; never named without it)
function checkStereo(ctx, st) {
  const all = ctx.G.cipA.size + ctx.G.cipB.size;
  let ns = 0, ni = 0;
  for (const x of st) if (x[0] === 'i') ni++; else ns++;
  if (ns !== all) refuse('指定了构型的立体单元位于无法写出描述符的位置（如硫、氮原子或稠环内的双键），当前命名规则暂不支持');
  if (ni !== (ctx.isoN || 0)) refuse(`含同位素标记，${ctx.isoWhy || '标记位于当前规则无法写出同位素描述符的位置（如酯基氧、连接基团中的杂原子）'}`);
}

function finish(ctx, nm, stereo, cite, lang, oneAtom = false) {
  checkStereo(ctx, nm.st);
  for (const z of nm.zv || []) ctx.zv.add(z);
  if (lang === 'zh') {
    if (ctx.zhWhy) throw new Refusal(ctx.zhWhy, true);
    if (nm.zh == null) throw new Refusal(nm.zhWhy || '当前命名规则暂不支持该结构的中文命名', true);
    return stereoText(ctx, stereo, cite, 'zh') + nm.zh;
  }
  return stereoText(ctx, stereo, cite, 'en', oneAtom) + nm.en;
}

// the Chinese alcohol part of an ester: 乙酸乙酯, 乙酸苯酯, 乙酸叔丁酯
function esterZh(R) {
  if (R.esterZh) return R.esterZh;
  if (R.compound || !R.zh) return null;
  // (异氰酸环己酯, CCS 2017 p. 248)
  if (R.alk === 'alkyl' || /^环?[甲乙丙丁戊己庚辛壬癸十一二三四五六七八九]+烷?基$/.test(R.zh)) return R.zh.replace(/基$/, '');
  if (R.en === 'phenyl') return '苯';
  if (R.en === 'ethenyl') return '乙烯';
  if (R.en === 'tert-butyl') return '叔丁';
  return null;
}

// CCS 2017 §6.5.4.2: a complex alcohol residue retains 基 and its
// enclosure. A numeral-initial chain next to a multiplier keeps its boundary.
function esterOrganylZh(nm, separateNumeral = false, keepGroup = false) {
  if (!nm.zh) throw new Refusal(nm.zhWhy || '该酯基暂不给中文名', true);
  const full = nm.compound || nm.hasLoc || (keepGroup && isoStart(nm.zh)) ? enclose(nm.zh) : nm.zh;
  const word = keepGroup ? full : esterZh(nm) || full;
  return separateNumeral && zhNumStart(word) ? enclose(nm.zh) : word;
}

// Omitting both 基 can hide the bond boundary between alcohol residues.
// 乙烯丙 can be read as 乙烯 + 丙 or 乙 + 烯丙. Keep the full groups
// instead of making the inverse reader guess from their sort order.
function keepEsterBoundary(left, right) {
  return esterZh(left) === '乙烯' && esterZh(right) === '丙';
}

// Esters (P-65.6.3): the organyl groups as separate words before the anion –
// ethyl acetate, dimethyl butanedioate, ethyl methyl propanedioate, 1-ethyl
// 4-methyl 2-methylbutanedioate; esters of a polyol with one organyl group
// of several free valences – ethane-1,2-diyl diacetate, propane-1,3-diyl
// bis(chloroacetate), 1,4-phenylene acetate dichloroacetate, propane-1,2,3-
// triyl 1,2-diacetate 3-propanoate (P-65.6.3.3.3); with esters of different
// acids, the senior acid is the parent ester and the others are prefixes –
// methyl 2-(acetyloxy)benzoate, 2-(acetyloxy)ethyl methyl butanedioate
// (P-65.6.3.3.4). Chinese (CCS 2017 6.5.4.2): 乙酸乙酯, 丙二酸二甲酯,
// 丙二酸乙甲酯 (the 基 of the organyl groups left out); polyol esters as the
// polyol + 二乙酸酯 (5α-胆甾烷-3β,6α-二醇二乙酸酯)
// Multiple independently nameable groups can tie at the same rank. Try
// each complete choice, retaining all other groups as explicit prefixes.
// Only alternatives on the same level of seniority are compared here.
function equivalentParents(ctx, candidates, describe) {
  if (candidates.length>12 || ctx.legacyProof) return null;
  const names=[];
  for(const candidate of candidates){
    try {
      const n=describe(candidate);
      if(n && !/undefined|null/.test(n)) names.push(n);
    } catch(e) { if(!(e instanceof Refusal)) throw e; }
  }
  return names.sort((a,b)=>a.length-b.length||alnumCmp(a,b)||(a<b?-1:a>b?1:0))[0]||null;
}
function nameEster(ctx, lang, tie = -1, assign = false) {
  const P = ctx.P;
  let es = ctx.grp[P];
  const cOf = (e) => e.s ?? e.c;
  // P-65.6.3.3.7.1, CCS 2017 §6.5.4. An ordinary carboxylate
  // bearing –S–C(=O)R on its acid component is named with an
  // acylsulfanyl prefix. Retain every ester in the underlying graph:
  // the direction from which S is reached is chemically significant.
  if(P==='ester'&&es.length>1&&es.some(e=>e.thio)&&!es.some(e=>e.peroxy||e.thiono)){
    const ordinary=es.filter(e=>!e.thio);
    if(ordinary.length===1){
      const acid=ordinary[0],alcohol=subtree(ctx,acid.r,acid.o);
      if(es.filter(e=>e.thio).every(e=>!alcohol.has(e.o)&&subtree(ctx,e.r,e.o).has(acid.c)))
        es=ordinary;
    }
  }
  const thio = es.some((e) => e.thio);
  const thiono = es.some((e) => e.thiono), dithio = thio && thiono;
  if (thio && (es.length > 1)) refuse('含多个酯基且其中有硫酯，当前命名规则暂不支持');
  const imidate = P === 'iester';
  if (imidate && es.length > 2) refuse('超过两个亚氨酸酯基暂不支持');
  const peroxy = es.some((e) => e.peroxy);
  if (peroxy && es.some((e) => !e.peroxy)) refuse('含过氧酯基与普通酯基，当前命名规则暂不支持');
  if (thiono && es.length > 1) refuse('多个硫代酸酯基的该组合暂不支持');
  // the acid components: what is reached from each ester carbon without
  // crossing an O–(alcohol) bond of any ester
  const cut = new Set(es.map((e) => bk(e.peroxy ? e.oo : e.o, e.r)));
  const comp = (start) => {
    const out = new Set([start]);
    const st = [start];
    while (st.length) { const i = st.pop(); for (const x of ctx.at[i].nb) if (!out.has(x.to) && !cut.has(bk(i, x.to))) { out.add(x.to); st.push(x.to); } }
    return out;
  };
  const acidComp = es.map((e) => comp(cOf(e)));
  const alcSide = es.map((e) => subtree(ctx, e.peroxy ? e.oo : e.r, e.o));
  const nested = es.some((e, i) => es.some((f, j) => i !== j && alcSide[j].has(cOf(e))));
  if (nested && !peroxy && P === 'ester') {
    const poly = polyolEster(ctx, lang, es, acidComp);
    if (poly) return poly;
  }
  // the principal esters: those of the senior acid component
  let chosen = es;
  if (nested) {
    const keys = new Map();
    const groupsOf = new Map();
    es.forEach((e, i) => { const k = [...acidComp[i]].sort((a, b) => a - b).join(','); if (!groupsOf.has(k)) groupsOf.set(k, []); groupsOf.get(k).push(e); keys.set(e, k); });
    // the senior acid component (P-65.6.3.3.4.2): (a) more ester groups (a
    // dicarboxylic acid before two monocarboxylic ones), (b) the senior
    // parent – a ring before a chain, the senior ring, the longer chain –
    // (c) more substituents (phenyl 3-(benzoyloxy)benzoate); otherwise not
    // decided here
    const rank = (g) => {
      const alk = new Set();
      for (const e of g) for (const x of alcSide[es.indexOf(e)]) alk.add(x);
      if (g.some((e) => alk.has(cOf(e)))) return null;
      const atoms = new Set([...Array(ctx.n).keys()].filter((i) => !alk.has(i)));
      let info;
      try { info = chooseUnit(ctx, { mode: 'esterAcid', atoms, P, carbo: carboMode(ctx, 'ester', atoms), thio, peroxy, only: new Set(g.map(cOf)) }); } catch (e) { if (e instanceof Refusal) return null; throw e; }
      if (info.pg !== g.length) return null;
      const ring = info.U.type === 'ring';
      return [g.length, ring ? 1 : 0, ...(ring ? ringSeniority(ctx, info) : [info.len, info.nMult, info.nDouble]), info.br.length + info.nbr.length];
    };
    // (d) the same acid: the senior organyl group – a ring before a chain,
    // the senior ring, the longer chain (6-[4-(acetyloxy)phenyl]pyridin-3-yl
    // acetate, 2-{2-[(acetyloxy)methyl]phenyl}ethyl acetate)
    const orgRank = (g) => {
      if (g.length !== 1) return [];
      const e = g[0];
      const info = chooseUnit(ctx, { mode: 'sub', root: e.r, from: e.o, k: 1, atoms: subtree(ctx, e.r, e.o) });
      return info.U.type === 'ring' ? [1, ...ringSeniority(ctx, info)] : [0, info.len];
    };
    const ranked = [...groupsOf.values()].map((g) => ({ g, k: rank(g) })).filter((x) => x.k).map((x) => ({ ...x, k: [...x.k, ...orgRank(x.g)] }));
    if (!ranked.length) refuse('一个酯基位于另一个酯基的醇部分上，当前命名规则暂不支持');
    let best = [ranked[0]];
    for (const x of ranked.slice(1)) { const c = cmpArr(x.k, best[0].k); if (c > 0) best = [x]; else if (c === 0) best.push(x); }
    if (best.length > 1 && tie<0) {
      if (!peroxy && !thio && !thiono && !ctx.isoN && ['ester','sester'].includes(P) &&
          best.every(x=>x.g.length===1)){
        const result=equivalentParents(ctx,best.map((_,i)=>i),i=>nameEster(ctx,lang,i));
        if(result)return result;
      }
      refuse('含多种酸的酯，哪一个作母体酯当前规则无法确定，当前命名规则暂不支持');
    }
    chosen = best[Math.max(tie,0)].g;
  }
  // (the esters on the parent of the acid part; others on a side chain are
  // prefixes there – methyl 4-(8-methoxy-8-oxooctyl)benzoate)
  let atoms, part;
  for (let round = 0; round < 2; round++) {
    const alkyl = new Set();
    for (const e of chosen) for (const x of alcSide[es.indexOf(e)]) alkyl.add(x);
    for (const e of chosen) if (alkyl.has(cOf(e)) || alkyl.has(e.o)) refuse('一个酯基位于另一个酯基的醇部分上，当前命名规则暂不支持');
    atoms = new Set([...Array(ctx.n).keys()].filter((i) => !alkyl.has(i)));
    const only = new Set(chosen.map(cOf));
    const carbo = (P === 'ester' || P === 'iester') && !thio ? carboMode(ctx, P, atoms) : false;
    const isoFunctionalO = P === 'ester' && !thio && !peroxy && chosen.length === 1 && (() => {
      const e = chosen[0], o = ctx.carbonylO(e.c);
      return o != null && ctx.el(e.o) === 'O' && (ctx.at[o].iso || ctx.at[e.o].iso) && ctx.at[o].iso !== ctx.at[e.o].iso;
    })();
    part = buildPart(ctx, { mode: 'esterAcid', atoms, P, carbo, top: true, thio, thiono, dithio, peroxy, only, isoFunctionalO });
    if (part.info.pg === chosen.length) break;
    const on = chosen.filter((e) => part.info.on.some((x) => x.g.c === cOf(e)));
    if (round || !on.length) refuse('酯基不在同一个母体上，当前命名规则暂不支持');
    chosen = on;
  }
  const Rs = chosen.map((e) => (e.peroxy ? nameSub(ctx, e.r, e.oo, 1) : nameSub(ctx, e.r, e.o, 1)));
  // the organyl groups: identical ones multiplied, different ones in
  // alphanumerical order, with the locants of their ester groups when moving
  // them between the ester groups gives another compound
  const byName = new Map();
  chosen.forEach((e, i) => { const R = Rs[i]; if (!byName.has(R.en)) byName.set(R.en, { R, es: [] }); byName.get(R.en).es.push(e); });
  const list = [...byName.values()].sort((a, b) => alphaCmp(a.R, b.R));
  const locOf = (e) => { const g = part.info.on.find((x) => x.g.c === cOf(e)); return part.v.pos.get(g.site); };
  let cite = false;
  if (list.length > 1) cite = esterSwapMatters(ctx, atoms, chosen.map((e, i) => ({ o: e.o, lab: Rs[i].en })));
  if (cite && list.some((g) => g.es.some((e) => !Number.isInteger(locOf(e))))) refuse('酯基的位次带字母或撇号，当前命名规则暂不支持');
  // (with the organyl groups located, every locant of the acid too: 1-ethyl
  // 4-methyl 2-methylidenebutanedioate)
  if (cite) {
    if (!ctx.legacy135Ester && P==='ester') {
      const esterOrder=list.map(g=>g.es.map(cOf));
      part=buildPart(ctx,{...part.scope,esterOrder});
      if(part.info.pg!==chosen.length || !chosen.every(e=>part.info.on.some(x=>x.g.c===cOf(e))))
        refuse('酯基不在同一个母体上，当前命名规则暂不支持');
    }
    part.cite = true;
  }
  // The acid and each alcohol have separate numberings. Capture the
  // chosen scope and the actual output spans, never a second search
  // for a locant in an adjacent molecule or inside another fragment.
  const link=assign&&P==='ester'&&!nested&&!peroxy&&chosen.length===es.length;
  const labels=[];
  function joined(acidWord,ending){
    const name=lang==='zh'?acidWord+ending+'酯':ending+' '+acidWord;
    if(link){
      const start=lang==='zh'?0:ending.length+1;
      const arms=list.map((g,i)=>({
        ...labels[i],offset:labels[i].offset+(lang==='zh'?acidWord.length:0),
        ids:g.es.flatMap(e=>[...alcSide[es.indexOf(e)]])
      }));
      ctx.esterPart=part;
      ctx.esterLink={name,start,end:start+acidWord.length,arms};
    }
    return name;
  }
  let acid = partName(ctx, part);
  // On an aryl carboximidate both C and N of the external C=N are
  // outside the ring. A single suffix has no competing E/Z locant.
  if(imidate&&chosen.length===1&&part.carbo&&!part.v.stereo.length)
    acid=withBondStereo(ctx,acid,chosen[0].c,chosen[0].nd);
  checkStereo(ctx, uni(acid, ...Rs));
  for (const z of [...(acid.zv || []), ...Rs.flatMap((R) => R.zv || [])]) ctx.zv.add(z);
  if (lang === 'zh') {
    if (ctx.zhWhy) throw new Refusal(ctx.zhWhy, true);
    if (acid.zh == null) throw new Refusal(acid.zhWhy || '当前命名规则暂不支持该结构的中文命名', true);
    // CCS 2017 §6.5.4.2, pp. 229–231. Give the acid first, then
    // attach each alkyl name to its own ester site in English order.
    if (cite && (imidate || peroxy || P !== 'ester' || part.scope.isoFunctionalO))
      throw new Refusal('混合酯需要位次（中文写法），当前规则暂不给中文名', true);
    // (a complex organyl group in parentheses with its 基, the others then
    // with 基 too: 丁二酸(2-乙酰氧基乙基)甲基酯, CCS 2017 p. 231)
    const simple = list.every((g) => esterZh(g.R) != null);
    let rz = '';
    for (const g of list) {
      if (g.R.zh == null) throw new Refusal(g.R.zhWhy || '酯的醇部分（中文写法），当前规则暂不给中文名', true);
      const r = g.es.length > 1 && zhNumStart(g.R.zh) ? enclose(g.R.zh) : simple ? esterZh(g.R) : g.R.compound || g.R.hasLoc || /\d/.test(g.R.zh) ? enclose(g.R.zh) : g.R.zh;
      if (!simple) ctx.zv.add(ZV.acid);
      if (cite) rz += '-' + g.es.map(locOf).sort((a,b)=>a-b).join(',') + '-';
      if(link)labels.push({offset:rz.length,label:zhMult(g.es.length)+r});
      rz += zhMult(g.es.length) + r;
    }
    const oxLoc = part.scope.isoFunctionalO ? '-' + (ctx.at[chosen[0].o].iso ? sup(ctx.at[chosen[0].o].iso) : '') + 'O-' : '';
    return joined(stereoText(ctx, part.v.stereo, part.cite, 'zh')+acid.zh+oxLoc+
      (thio && !dithio ? '-S-' : thiono && !dithio ? '-O-' : ''),rz);
  }
  const words = list.map((g) => {
    const R = g.R, n = g.es.length;
    const ls = cite ? g.es.map(locOf).sort((a, b) => a - b).join(',') + '-' : '';
    if (part.scope.isoFunctionalO) return (ctx.at[g.es[0].o].iso ? sup(ctx.at[g.es[0].o].iso) : '') + 'O-' + (R.compound || R.hasLoc ? enclose(R.en) : R.en);
    if ((thio || thiono) && !imidate && !dithio) return (thio ? 'S-' : 'O-') + (R.compound || R.hasLoc ? enclose(R.en) : R.en);
    const one=cite && !ctx.legacy135Ester && (R.hasLoc || R.compound || /^(?:\d|\()/.test(R.en)) ? enclose(R.en) : R.en;
    return ls + (n > 1 ? (R.compound || R.aPrefix ? enBis(n) + enclose(R.en) : enMult(n) + (R.hasLoc ? enclose(R.en) : R.en)) : one);
  });
  if(link){
    let offset=0;
    for(const label of words){
      labels.push({offset,label});offset+=label.length+1;
    }
  }
  return joined(stereoText(ctx, part.v.stereo, part.cite || part.isoCite, 'en')+acid.en,words.join(' '));
}

// does trading the groups on two ester (or anion) positions give another
// compound: atoms of the named part, each ester O with a pseudo atom for
// what is on its other side
function esterSwapMatters(ctx, atoms, ends) {
  if(!ctx.legacy135Ester&&(ctx.G.cipA.size||ctx.G.cipB.size))return true;
  const ids = [...atoms];
  const loc = new Map(ids.map((a, i) => [a, i]));
  const nodes = ids.map((a) => ({ lab: ctx.legacy135Ester?`${ctx.el(a)}${ctx.at[a].charge||''}:${ctx.at[a].h}`:JSON.stringify([ctx.el(a),ctx.at[a].charge||0,ctx.at[a].h,ctx.at[a].iso||0,Object.entries(ctx.at[a].hiso||{}).sort(),ctx.G?.cipA?.get(a)||'']), nb: ctx.at[a].nb.filter((x) => loc.has(x.to)).map((x) => ({ to: loc.get(x.to), o: x.o })) }));
  const ps = ends.map((e) => { const p = nodes.length; nodes.push({ lab: 'R:' + e.lab, nb: [{ to: loc.get(e.o), o: 1 }] }); nodes[loc.get(e.o)].nb.push({ to: p, o: 1 }); return p; });
  const base = graphKey(nodes);
  for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
    if (ends[i].lab === ends[j].lab) continue;
    const a = nodes[ps[i]].lab, b = nodes[ps[j]].lab;
    nodes[ps[i]].lab = b; nodes[ps[j]].lab = a;
    const k = graphKey(nodes);
    nodes[ps[i]].lab = a; nodes[ps[j]].lab = b;
    tick(ctx, nodes.length);
    if (k !== base) return true;
  }
  return false;
}

// esters of a polyol (one organyl group with several free valences, each
// on the O of one ester whose acid part carries no other ester): English
// with the multivalent organyl group (ethane-1,2-diyl, 1,4-phenylene,
// methylene); Chinese as the polyol + n 酸酯 when all the anions are the same
function polyolEster(ctx, lang, es0, acidComp) {
  if (es0.some((e) => e.thio || e.peroxy || e.s != null)) return null;
  const oSet = new Set(es0.map((e) => e.o));
  // the alcohol component: from the first ester's organyl atom, not through
  // the ester O atoms
  const K = new Set([es0[0].r]);
  const st = [es0[0].r];
  while (st.length) { const i = st.pop(); for (const x of ctx.at[i].nb) if (!K.has(x.to) && !oSet.has(x.to)) { K.add(x.to); st.push(x.to); } }
  if (!es0.every((e) => K.has(e.r)) || es0.some((e) => K.has(e.c))) return null;
  // every acid component carries one ester and none of the polyol
  for (let i = 0; i < es0.length; i++) {
    const ac = acidComp[i];
    if (es0.some((f, j) => j !== i && ac.has(f.c)) || [...ac].some((a) => K.has(a))) return null;
  }
  const atomsAlc = new Set([...K, ...oSet]);
  // (the free valences not all on one ring or chain: the most of them on
  // the senior one – oxane-2,3,4,5-tetrayl tetraacetate with a 6-[(acetyl-
  // oxy)methyl] prefix; fewer than two – one ester is the parent and the
  // others are prefixes, 2-[2-(acetyloxy)ethyl]phenyl acetate)
  const unit = chooseUnit(ctx, { mode: 'esterAlc', atoms: atomsAlc, P: 'diyl', roots: es0.map((e) => ({ r: e.r, o: e.o })) });
  const onR = new Set(unit.on.map((x) => x.g.anchors[0]));
  const es = es0.filter((e) => onR.has(e.r));
  if (es.length < 2) return null;
  const partial = es.length < es0.length;
  const roots = es.map((e) => ({ r: e.r, o: e.o }));
  // the anions, one by one
  const anions = es.map((e) => {
    const i = es0.indexOf(e);
    const atoms = new Set([...acidComp[i]].filter((a) => a !== e.r));
    atoms.add(e.o);
    const carbo = carboMode(ctx, 'ester', atoms);
    const part = buildPart(ctx, { mode: 'esterAcid', atoms, P: 'ester', carbo, only: new Set([e.c]) });
    if (part.info.pg !== 1) refuse('含无法识别的多元醇酯结构');
    const nm = partName(ctx, part);
    const stx = stereoText(ctx, part.v.stereo, part.cite || part.isoCite, 'en');
    return { e, part, nm, en: stx + nm.en, compound: nm.compound || nm.hasLoc || !!stx };
  });
  const byName = new Map();
  for (const a of anions) { if (!byName.has(a.en)) byName.set(a.en, []); byName.get(a.en).push(a); }
  const groups = [...byName.values()].sort((x, y) => alphaCmp(x[0].nm, y[0].nm));
  // CCS2017 6.5.4.2: use the complete acyloxy-substituted ester route
  // below for mixed/partial polyols. It owns every acid, alcohol and isotope
  // atom; it does not infer a Chinese functional-class name by translation.
  if(lang==='zh'&&(groups.length>1||partial))return null;
  // (the polyvalent group numbered with the lowest locants to the free
  // valences, then to the anion cited first: propane-1,2,3-triyl
  // 1,2-diacetate 3-propanoate)
  const anionOrder = groups.map((g) => g.map((a) => a.e.r));
  const pAlc = buildPart(ctx, { mode: 'esterAlc', atoms: atomsAlc, P: 'diyl', roots, anionOrder });
  if (pAlc.info.pg !== es.length) refuse('含无法识别的多元醇酯结构');
  const alc = partName(ctx, pAlc);
  checkStereo(ctx, uni(alc, ...anions.map((a) => a.nm)));
  for (const z of [...(alc.zv || []), ...anions.flatMap((a) => a.nm.zv || [])]) ctx.zv.add(z);
  if (lang === 'zh') {
    if (groups.length > 1 || partial) throw new Refusal('多元醇与不同酸形成的混合酯（中文写法），当前规则暂不给中文名', true);
    const a = groups[0][0];
    if (a.nm.zh == null) throw new Refusal(a.nm.zhWhy || '中文写法', true);
    if (a.part.v.stereo.length) return null;
    // the polyol: the ester O atoms with their hydrogen back
    const polyolInput = subInput(ctx.G, atomsAlc, new Map(es.map((e) => [e.o, 1])));
    let r = nameStructure(polyolInput, 'zh', true);
    const n = es.length;
    if (pAlc.rs?.twoFused && r.ok && !new RegExp(`${zhMult(n)}(醇|酚)$`).test(r.name)) {
      // CCS 6.5.4.2: name the polyol in a functional-class polyol ester.
      // Its lactone remains an oxo prefix, not a deleted oxygen. Limit the
      // alternate parent choice to all OH groups esterified here.
      const G = readInput(polyolInput), c = perceive(G);
      if (c.grp.alcohol.length === n) {
        const polyol = nameGraph(G, 'zh', { force: { P: 'alcohol', keep: () => true } });
        r = { ok: true, name: polyol.name, zv: polyol.zv };
      }
    }
    // CCS 6.5.4.2 (pp. 230–231). When free OH groups remain, a bare
    // “polyol diester” would lose their positions. Cite the other ester
    // sites as acyloxy groups in the principal ester instead.
    if (!r.ok || !new RegExp(`${zhMult(n)}(醇|酚)$`).test(r.name)) return null;
    for (const z of r.zv || []) ctx.zv.add(z);
    return r.name + zhMult(n) + (a.compound || (n > 1 && zhNumStart(a.nm.zh)) ? enclose(a.nm.zh) : a.nm.zh) + '酯';
  }
  // the anions in alphanumerical order, with the locants of their organyl
  // atoms when trading them gives another compound
  const cite = groups.length > 1 && esterSwapMatters(ctx, atomsAlc, anions.map((a) => ({ o: a.e.o, lab: a.en })));
  const locOf = (a) => pAlc.v.pos.get(pAlc.info.on.find((x) => x.g.anchors[0] === a.e.r).site);
  const words = groups.map((g) => {
    const n = g.length, x = g[0];
    const ls = cite ? g.map(locOf).sort((p, q) => p - q).map(locStr).join(',') + '-' : '';
    const body = x.compound ? (n > 1 ? enBis(n) : '') + (n > 1 || cite ? enclose(x.en) : x.en) : enMult(n) + x.en;
    return ls + body;
  });
  return stereoText(ctx, pAlc.v.stereo, pAlc.cite || pAlc.isoCite, 'en') + alc.en + ' ' + words.join(' ');
}

// the input for a part of the structure (atoms kept, hydrogen added on
// some), stereo labels carried over
function subInput(G, keep, addH = new Map()) {
  const idx = new Map();
  const atoms = [];
  G.at.forEach((a, i) => { if (keep.has(i)) { idx.set(i, atoms.length); atoms.push({ el: a.el, h: a.h + (addH.get(i) || 0), charge: a.charge, iso: a.iso || 0, hiso: a.hiso, origin: a.origin }); } });
  const bonds = [];
  G.at.forEach((a, i) => { for (const x of a.nb) if (x.to > i && keep.has(i) && keep.has(x.to)) bonds.push({ a: idx.get(i), b: idx.get(x.to), order: x.o }); });
  const cip = { atoms: [...G.cipA].filter(([i]) => keep.has(i)).map(([i, d]) => [idx.get(i), d]), bonds: [...G.cipB].map(([k, d]) => [Math.floor(k / 4096), k % 4096, d]).filter(([i, j]) => keep.has(i) && keep.has(j)).map(([i, j, d]) => [idx.get(i), idx.get(j), d]) };
  return { atoms, bonds, cip, stereoUnits: cip.atoms.length + cip.bonds.length };
}

// Boundary API for narrowly scoped characteristic-centre modules. Only the
// attached component is delegated to the existing substituent engine. The
// cut valence is capped for perception; those hydrogens are not new input
// isotope/stereo facts. Returned coverage keys refer to the original graph.
function attachedFragmentName(G, root, from, order = 1, suffix = null, mode = 'sub', migration = {}) {
  const keep = new Set([root]), stack = [root];
  while (stack.length) {
    const a = stack.pop();
    for (const x of G.at[a].nb) if (x.to !== from && !keep.has(x.to)) { keep.add(x.to); stack.push(x.to); }
  }
  const original = [...G.at.keys()].filter((i) => keep.has(i));
  const map = new Map(original.map((i, k) => [i, k]));
  const cutEdges = original.flatMap((i) => G.at[i].nb.filter((x) => !keep.has(x.to)).map((x) => [i, x.to, x.o]));
  // A single explicit radical has one open valence instead of
  // a cut bond. The same fragment rules choose its chain and locant.
  if (mode==='spin') {
    if (order!==1 || from!==-1 || G.at[root].rad!==1 || keep.size!==G.at.length ||
        original.some(i=>i!==root&&G.at[i].rad)) refuse('自由基中心不能唯一归属');
  } else if (cutEdges.length !== 1 || cutEdges[0][0] !== root || cutEdges[0][1] !== from || cutEdges[0][2] !== order) refuse('取代基边界不能无损分开');
  // A heteroatom prefix (e.g. methoxy, silyl) depends on the bond
  // to the parent. A temporary carbon keeps that bond explicit for
  // nameSub, which stops at the boundary. The cap is never returned
  // as part of the substituent or mapped onto a document atom.
  const bonded = mode === 'bonded', site = map.get(root);
  const input = subInput(G, keep, bonded ? new Map() : new Map([[root, order]]));
  const cap = input.atoms.length;
  if (bonded) {
    if (order !== 1 || suffix) refuse('取代基边界不能无损分开');
    input.atoms.push({ el: 'C', h: 3, charge: 0 });
    input.bonds.push({ a: site, b: cap, order: 1 });
  }
  const H = readInput(input), ctx = perceive(H,false,false,bonded);
  // Capping is for perception only. An acyl radical must be rendered with
  // the original carbon's H count; the cut bond does not create formyl H.
  if (mode === 'acyl') H.at[map.get(root)].h = G.at[root].h;
  ctx.legacy130Hydrazide = migration.legacy130Hydrazide === true;
  ctx.legacyProof = migration.legacyProof;
  ctx.formerGroupSites = migration.formerGroupSites === true;
  ctx.lang = 'en';
  const plain = !ctx.isoN && !H.cipA.size && !H.cipB.size;
  let nm;
  if (bonded) nm = nameSub(ctx, site, cap, order);
  else if (mode === 'acyl') nm = acylName(ctx, site, -1, suffix || 'acyl');
  else {
    const retained = !suffix && plain ? retainedCarbonSub(ctx, site, -1, order, G.at[root].h) : null;
    nm = retained || partName(ctx, buildPart(ctx, { mode: 'sub', root: site, from: -1, k: order, sfx: suffix, atoms: new Set(H.at.keys()) }));
  }
  checkStereo(ctx, nm.st);
  const st = new Set();
  for (const key of nm.st || []) {
    if (key[0] === 'b') { const n = +key.slice(1), a = original[Math.floor(n / 4096)], b = original[n % 4096]; st.add('b' + bk(a, b)); }
    else if (key[0] === 'a' || key[0] === 'i') st.add(key[0] + original[+key.slice(1)]);
    else refuse('取代基信息映射无效');
  }
  return { ...nm, st, atoms: original };
}

function attachedLinkerName(G, keep, attachments) {
  const original = [...G.at.keys()].filter((i) => keep.has(i));
  if (!original.length || attachments.length < 2) refuse('多价连接基的边界不完整');
  const map = new Map(original.map((i, k) => [i, k]));
  const actual = original.flatMap((i) => G.at[i].nb.filter((x) => !keep.has(x.to)).map((x) => `${i}:${x.to}:${x.o}`)).sort();
  const declared = attachments.map((a) => `${a.atom}:${a.from}:${a.order}`).sort();
  if (actual.length !== declared.length || actual.some((s, i) => s !== declared[i]) || attachments.some((a) => a.order !== 1 || !map.has(a.atom))) refuse('多价连接基的边界不能无损分开');
  const caps = new Map();
  for (const a of attachments) caps.set(a.atom, (caps.get(a.atom) || 0) + a.order);
  const H = readInput(subInput(G, keep, caps)), ctx = perceive(H);
  ctx.lang = 'en';
  const roots = attachments.map((a) => ({ r: map.get(a.atom), o: null }));
  const part = buildPart(ctx, { mode: 'esterAlc', atoms: new Set(H.at.keys()), P: 'diyl', roots });
  if (part.info.pg !== attachments.length) refuse('多价连接基不能用一个母体表示');
  // A capped perception graph no longer contains its two boundary edges.
  // Their positions must therefore be cited explicitly (1,1 versus 1,2),
  // even when the ordinary substituent omission heuristic sees no isomer.
  if (part.size > 1) part.cite = true;
  const nm = partName(ctx, part); checkStereo(ctx, nm.st);
  const st = new Set();
  for (const key of nm.st || []) {
    if (key[0] === 'b') { const n = +key.slice(1); st.add('b' + bk(original[Math.floor(n / 4096)], original[n % 4096])); }
    else if (key[0] === 'a' || key[0] === 'i') st.add(key[0] + original[+key.slice(1)]);
    else refuse('多价连接基信息映射无效');
  }
  return { ...nm, st, atoms: original, locants: attachments.map((a) => part.v.pos.get(map.get(a.atom))) };
}

// The ion module may supply a separately validated neutral perception graph.
// It keeps ownership of that transformation and verifies complete coverage;
// unlike attachedFragmentName this callback does not add another cap.
function directSubName(G, root, from, order = 1) {
  const ctx = perceive(G); ctx.lang = 'en';
  return nameSub(ctx, root, from, order);
}

// CCS 2017 pp. 265–267: name a cation/anion using the attachment
// sites of a neutral hydride. Only this private graph gets the H caps.
function carbonIonParent(G,roots,lang) {
  const at=G.at.map(a=>({...a,h:a.h+Math.abs(a.charge),charge:0}));
  const H={...G,at},ctx=perceive(H),atoms=new Set(at.keys());ctx.lang=lang;
  if(roots.length===1 && G.at[roots[0]].charge===1 && at[roots[0]].nb.some(b=>b.o===2&&at[b.to].el==='O')){
    const c=roots[0];at[c].h=G.at[c].h;
    const nm=acylName(ctx,c,-1,'acyl');checkStereo(ctx,nm.st);
    return {...nm,acyl:true};
  }
  const part=roots.length===1
    ?buildPart(ctx,{mode:'sub',root:roots[0],from:-1,k:1,atoms})
    :buildPart(ctx,{mode:'esterAlc',P:'diyl',carbonIon:true,atoms,roots:roots.map(r=>({r,o:null}))});
  if(roots.length>1){
    if(part.type!=='chain'&&!part.benzene&&part.rs?.kind!=='mono')return;
    if(part.elem||part.rs?.hetero||part.info.pg!==roots.length)return;
    if(part.size>1)part.cite=true;
  }
  const nm=partName(ctx,part);checkStereo(ctx,nm.st);
  return {...nm,part};
}

function sulfonylium(G,i,lang){
  const at=[...G.at],s=at[i];
  if(s.el!=='S'||s.nb.length!==3||s.charge!==1||s.h||s.iso||Object.keys(s.hiso||{}).length||G.cipA.has(i))return;
  const oxy=s.nb.filter(b=>b.o===2&&at[b.to].el==='O'&&at[b.to].nb.length===1);
  if(oxy.length!==2||!s.nb.some(b=>b.o===1&&at[b.to].el==='C'))return;
  // Restore OH on a copy of the ion and require exactly one sulfonic
  // acid suffix. No real input atom may disappear in the conversion.
  at[i]={...s,charge:0,nb:[...s.nb,{to:at.length,o:1}]};
  at.push({...at[oxy[0].to],h:1,hiso:{},iso:0,nb:[{o:1,to:i}]});
  const acid=nameOrdinaryGraph({...G,at},lang);
  if(acid.P!=='sacid'||acid.ctx?.grp.sacid.length!==1)return;
  const name=acid.name.replace(/sulfonic acid$/,'sulfonylium').replace(/磺酸$/,'磺酰基正离子');
  if(name!==acid.name)return {name,P:'sulfonylium',anion:false,zv:acid.zv};
}

function nameXantheneCation(H, centre, lang) {
  const ctx=perceive(H);ctx.lang=lang;
  const ring=ctx.rings.find(r=>r.kind==='fused'&&r.base.en==='xanthene'&&r.atoms.includes(centre));
  if(!ring||!ring.numberings.every(n=>n.key.get(centre)===9))refuse('此类碳正离子仅支持呫吨 9 位带正电荷的结构');
  const part=buildPart(ctx,{mode:'sub',root:centre,from:-1,k:1,atoms:new Set(H.at.keys())});
  if(part.rs!==ring||part.v.pos.get(centre)!==9)refuse('呫吨正离子的母体定位失败');
  const nm=partName(ctx,part);checkStereo(ctx,nm.st);
  const text=lang==='en'?nm.en:nm.zh;
  if(!text||(lang==='en'?!/xanthen-9-yl$/.test(text):!/呫吨-9-基$/.test(text)))refuse('呫吨正离子的名称未覆盖指定位置');
  return {name:lang==='en'?text.replace(/yl$/,'ylium'):text+'正离子',P:'xanthylium',anion:false,zv:ctx.zv};
}

// carbonates and carbamates (esters of carbonic and carbamic acid,
// P-65.2.1, P-65.6.3.2.1): dimethyl carbonate, ethyl methyl carbonate,
// tert-butyl methylcarbamate, ethyl phenylcarbamate
function nameSulfurMajor(ctx, lang, family, selected) {
  const groups = ctx.grp[family];
  if (!selected && groups.length !== 1) {
    if(family==='sulfate'&&groups.every(g=>g.ionic===groups[0].ionic&&g.ligands.filter(l=>l.r!=null).length===1)){
      const name=equivalentParents(ctx,groups,g=>nameSulfurMajor(ctx,lang,family,g));
      if(name)return name;
    }
    refuse('该类多个硫中心的组合暂不支持');
  }
  const g = selected || groups[0];
  if (['sfaacid', 'sfaester', 'sfadiamide'].includes(family)) {
    const ns = g.ns || [g.n];
    const subs = ns.map((n) => ctx.at[n].nb.filter((x) => x.to !== g.s).map((x) => nameSub(ctx, x.to, n, 1)).sort(alphaCmp));
    subs.sort((a, b) => b.length - a.length || (() => { const ka = a.map(alphaKey).join(';'), kb = b.map(alphaKey).join(';'); return ka < kb ? -1 : ka > kb ? 1 : 0; })());
    const items = subs.flatMap((xs, i) => xs.map((nm) => ({ nm, loc: i ? 'N′' : 'N' })));
    const R = g.r != null ? nameSub(ctx, g.r, g.o, 1) : null;
    checkStereo(ctx, uni(R, ...items.map((x) => x.nm)));
    if (lang === 'zh') {
      if (family === 'sfadiamide') {
        // CCS2017 6.6.2.1 (p251) explicitly permits amides named from an
        // N-parent hydride; p242 gives acylazane examples. This Chinese
        // general route does not add an English azane alias (P-66.1.2).
        const S = ctx.at[g.s], oxy = S.nb.filter((x) => x.o === 2 && ctx.el(x.to) === 'O').map((x) => x.to);
        if (ns.length !== 2 || new Set(ns).size !== 2 || S.charge || S.h || S.nb.length !== 4 || oxy.length !== 2 || S.nb.some((x) => !(x.o === 2 && oxy.includes(x.to) || x.o === 1 && ns.includes(x.to))) || oxy.some((o) => ctx.at[o].charge || ctx.at[o].h || ctx.at[o].nb.length !== 1)) refuse('该硫酰二胺的连接或氢状态暂不支持');
        const subctx = { ...ctx, memo: new Map(), zhFullAmino: true }, covered = new Set([g.s, ...ns, ...oxy]);
        const sides = ns.map((n) => {
          const N = ctx.at[n], bonds = N.nb.filter((x) => x.to !== g.s);
          if (N.charge || N.h + N.nb.length !== 3 || bonds.some((x) => x.o !== 1 || ctx.el(x.to) !== 'C')) refuse('该硫酰二胺的氮上连接或氢状态暂不支持');
          const names = bonds.map((x) => {
            for (const a of subtree(ctx, x.to, n)) { if (covered.has(a)) refuse('该硫酰二胺的取代基不能无损分开'); covered.add(a); }
            return nameSub(subctx, x.to, n, 1);
          }).sort(alphaCmp);
          return { n, names };
        });
        if (covered.size !== ctx.n) refuse('该硫酰二胺的原子归属不完整');
        // Compound prefixes are alphabetized by their complete names;
        // their internal di is retained (CCS p167), unlike an external
        // multiplier on repeated simple methyl/dodecyl groups.
        const zhPrefixes = (values, nParent = false) => {
          const byName = new Map();
          for (const nm of values) { if (!byName.has(nm.en)) byName.set(nm.en, { nm, count: 0 }); byName.get(nm.en).count++; }
          const sorted = [...byName.values()].sort((a, b) => alphaCmp(a.nm, b.nm));
          return sorted.map(({ nm, count }, i) => {
            if (nm.zh == null) throw new Refusal(nm.zhWhy || '该氮取代基暂不给中文名', true);
            const compound = nm.compound || nm.hasLoc;
            const word = compound || count > 1 && zhNumStart(nm.zh) ? enclose(nm.zh) : nm.zh;
            const text = zhMult(count) + word;
            // CCS amine examples separate an intervening simple prefix;
            // an already enclosed complex prefix separates its neighbors.
            return nParent && !compound && i > 0 && i < sorted.length - 1 ? enclose(text) : text;
          }).join('');
        };
        const choices = sides.map((parent, i) => {
          const remote = sides[1 - i];
          let am = remote.names.length ? aminoName(remote.names, ctx.at[remote.n].h, true) : simpleName('amino', '氨基');
          // 二(十二基) cannot collapse to 二十二基. Keep the required
          // quantity enclosure within the embedded amino prefix itself.
          if (remote.names.length === 2 && remote.names[0].en === remote.names[1].en && !remote.names[0].compound && !remote.names[0].hasLoc && remote.names[0].zh && zhNumStart(remote.names[0].zh)) am = { ...am, zh: zhMult(2) + enclose(remote.names[0].zh) + '氨基' };
          const sulfurValues = [am, simpleName('oxo', '氧亚基'), simpleName('oxo', '氧亚基')];
          const sf = { en: mononuclear(sulfurValues).en + '-lambda6-sulfanyl', zh: zhPrefixes(sulfurValues) + '-λ⁶-硫烷基', compound: true, st: am.st };
          const values = [...parent.names, sf];
          checkStereo(ctx, uni(...values));
          // en is an internal ordering key only, never an emitted alias.
          return { degree: parent.names.length, en: mononuclear(values).en, zh: zhPrefixes(values, true) + '氮烷' };
        });
        choices.sort((a, b) => b.degree - a.degree || alphaCmp(a, b) || (a.zh < b.zh ? -1 : a.zh > b.zh ? 1 : 0));
        return choices[0].zh;
      }
      if (R && R.zh == null) throw new Refusal(R.zhWhy || '该酯基暂不给中文名', true);
      return locantedPrefixes(items, 'zh') + '氨基替硫酸' + (R ? (esterZh(R) || enclose(R.zh)) + '酯' : '');
    }
    const core = locantedPrefixes(items, 'en') + (family === 'sfadiamide' ? 'sulfuric diamide' : family === 'sfaester' || g.ionic ? 'sulfamate' : 'sulfamic acid');
    return R ? R.en + ' ' + core : core;
  }
  if (family === 'sfen') {
    const subctx = { ...ctx, memo: new Map(), zhFullAmino: true };
    if (ctx.el(g.x) === 'N') {
      // P-62.2.1.3: the principal amino group bonded to a heteroatom
      // cannot be demoted to amino merely to keep sulfane as the parent.
      // Use the independently allowed azane route, including N-side
      // carbon substituents (CCS2017 pp.178–182,190,251).
      const N = ctx.at[g.x], S = ctx.at[g.s];
      if (N.charge || N.nb.length + N.h !== 3 || N.nb.some((x) => x.o !== 1 || (x.to !== g.s && ctx.el(x.to) !== 'C')) || S.charge || S.h || S.nb.length !== 2 || S.nb.some((x) => x.o !== 1)) refuse('该硫氮母体的价态或连接暂不支持');
      const subs = [nameSub(subctx, g.s, g.x, 1), ...N.nb.filter((x) => x.to !== g.s).map((x) => nameSub(subctx, x.to, g.x, 1))];
      const m = mononuclear(subs), st = uni(...subs);
      // The sole parent N has an unambiguous isotope/H descriptor.
      // Sulfur/fragment nuclides and all CIP units must still be covered
      // by the original fragment mapper, otherwise checkStereo refuses.
      const iso = isoDescriptor(ctx, [g.x], () => null);
      if (iso?.fail) refuse('该氮母体的核素位次暂不支持');
      for (const a of iso?.atoms || []) st.add('i' + a);
      checkStereo(ctx, st);
      if (lang === 'zh') { if (m.zh == null) throw new Refusal(m.zhWhy || '该含硫取代基暂不给中文名', true); return m.zh + (iso?.text || '') + '氮烷'; }
      return m.en + (iso?.text || '') + 'azane';
    }
    const subs = ctx.at[g.s].nb.map((x) => nameSub(subctx, x.to, g.s, 1));
    const m = mononuclear(subs); checkStereo(ctx, uni(...subs));
    if (lang === 'zh') { if (m.zh == null) throw new Refusal(m.zhWhy || '该含硫取代基暂不给中文名', true); return m.zh + '硫烷'; }
    return m.en + 'sulfane';
  }
  const sides = g.ligands.filter((l) => l.r != null).map((l) => nameSub(ctx, l.r, l.o, 1));
  const h = g.ligands.filter((l) => l.r == null&&ctx.at[l.o].h===1).length;
  if (!sides.length) refuse('该无机酸不单独命名');
  checkStereo(ctx, uni(...sides));
  const byName = new Map();
  for (const nm of sides) { if (!byName.has(nm.en)) byName.set(nm.en, { nm, count: 0 }); byName.get(nm.en).count++; }
  const sorted = [...byName.values()].sort((a, b) => alphaCmp(a.nm, b.nm));
  if (lang === 'zh') {
    const keep = !ctx.legacy128Formatting && sorted.length === 2 && keepEsterBoundary(sorted[0].nm, sorted[1].nm);
    const words = sorted.map(({ nm, count }) => {
      // Keep the complete organyl word when numerical chain length could
      // merge with its multiplier or the adjacent organyl (CCS2017 1.3.5.5.1
      // and 6.5.4.2). 基 is normally omissible, not obligatorily omitted.
      return zhMult(count) + esterOrganylZh(nm, !ctx.legacy128Formatting && (count > 1 || sorted.length > 1), keep);
    }).join('');
    return '硫酸' + (h ? zhMult(h) + '氢' : '') + words + '酯';
  }
  const words = sorted.map(({ nm, count }) => count > 1 ? (nm.compound ? enBis(count) + enclose(nm.en) : enMult(count) + (nm.hasLoc ? enclose(nm.en) : nm.en)) : nm.en).join(' ');
  return words + (h ? ' ' + enMult(h) + 'hydrogen' : '') + ' sulfate';
}

// CCS2017 table4-1 and N-substitution: a single amidrazone can be
// expressed as an N-amino-substituted amidine. The N–N attachment stays
// on its actual amino/imino N; no hydrogen or double bond is moved.
function nameAmidrazoneZh(ctx) {
  const groups = ctx.grp[ctx.P];
  if (groups.length !== 1) refuse('多个脒腙中心的该中文组合暂不支持');
  const g = groups[0], all = new Set(ctx.at.keys());
  const p = buildPart(ctx, { mode: 'parent', atoms: all, P: ctx.P, carbo: carboMode(ctx, ctx.P, all), top: true });
  const subctx = { ...ctx, role: [...ctx.role], hydN: new Set([...ctx.hydN].filter(i => i !== g.terminal)), memo: new Map(), zhFullAmino: true };
  subctx.role[g.terminal] = null;
  p.kind = 'amidine';
  p.info = { ...p.info, on: p.info.on.map((x) => ({ ...x, g: { ...x.g, kind: 'amidine', owned: x.g.owned.filter((a) => a !== g.terminal) } })) };
  p.nprefixes = [];
  for (const [n, loc] of [[g.n, 'N'], [g.nd, 'N′']]) for (const x of ctx.at[n].nb) {
    if (x.to === g.c) continue;
    if (x.o !== 1) refuse('该脒腙氮上的不饱和取代暂不支持');
    p.nprefixes.push({ name: nameSub(subctx, x.to, n, 1), loc });
  }
  return render(ctx, p, 'zh');
}

function nameCester(ctx, lang) {
  const gs = ctx.grp.cester;
  if (gs.length > 1) {
    if(!ctx.isoN&&!ctx.grp.urea.length&&!ctx.grp.guanidine.length&&
      gs.every(g=>['carbonate','cyanate','thiocyanate','cyanamide','carbamate'].includes(g.kind)&&
      !ctx.ringSet.has(g.c)&&!gs.some(other=>other!==g && [g.o,g.o2,g.n].some(i=>i!=null&&[other.o,other.o2,other.n].includes(i))))){
      const result=equivalentParents(ctx,gs,g=>singleCester(ctx,lang,g));
      if(result)return result;
    }
    refuse('含多个碳酸酯或氨基甲酸酯基，当前命名规则暂不支持');
  }
  return singleCester(ctx,lang,gs[0]);
}
function singleCester(ctx,lang,g) {
  ctx.zv.add(ZV.acid);
  if (g.kind === 'carbamicacid' || g.kind === 'carbamoylhalide') {
    const subs = ctx.at[g.n].nb.filter((x) => x.to !== g.c).map((x) => nameSub(ctx, x.to, g.n, 1)).sort(alphaCmp);
    const m = mononuclear(subs); checkStereo(ctx, uni(...subs));
    if (lang === 'en') return m.en + (g.kind === 'carbamicacid' ? 'carbamic acid' : 'carbamoyl ' + HALO[ctx.el(g.x)][2]);
    if (subs.some((x) => x.zh == null)) throw new Refusal('该氮取代基暂不给中文名', true);
    const grouped = new Map();
    for (const nm of subs) { if (!grouped.has(nm.en)) grouped.set(nm.en, { nm, count: 0 }); grouped.get(nm.en).count++; }
    const pre = [...grouped.values()].map(({ nm, count }) => Array(count).fill('N').join(',') + '-' + zhMult(count) + (nm.compound || nm.hasLoc || (count > 1 && zhNumStart(nm.zh)) ? enclose(nm.zh) : nm.zh)).join('-');
    return pre + (g.kind === 'carbamicacid' ? '氨基甲酸' : '氨基甲酰' + HALO[ctx.el(g.x)][1]);
  }
  if (g.kind === 'hydrogencarbonate') {
    // CCS 2017 §6.5.4.2 (pp. 229–231), IUPAC P-65.6.3.3.5.
    const R = nameSub(ctx, g.r, g.o, 1);
    checkStereo(ctx, R.st);
    for (const z of R.zv || []) ctx.zv.add(z);
    return lang === 'zh' ? '碳酸氢' + esterOrganylZh(R) + '酯' : R.en + ' hydrogen carbonate';
  }
  if (g.kind === 'carbonohalidate') {
    const R = nameSub(ctx, g.r, g.o, 1); checkStereo(ctx, R.st);
    if (lang === 'en') return R.en + ' carbono' + HALO[ctx.el(g.x)][2].replace(/ide$/, 'idate');
    if (R.zh == null) throw new Refusal(R.zhWhy || '该取代基暂不给中文名', true);
    return HALO[ctx.el(g.x)][1] + '替碳酸' + (esterZh(R) || (R.compound || R.hasLoc ? enclose(R.zh) : R.zh)) + '酯';
  }
  if (g.kind === 'chalcogen-carbonate') {
    const ligands = g.ligands.map((l) => ({ ...l, nm: nameSub(ctx, l.r, l.atom, 1) }));
    checkStereo(ctx, uni(...ligands.map((l) => l.nm)));
    const sulfurCount = (g.doubleElement === 'S' ? 1 : 0) + ligands.filter((l) => l.element === 'S').length;
    const groups = new Map();
    for (const l of ligands) { if (!groups.has(l.nm.en)) groups.set(l.nm.en, { nm: l.nm, elements: [] }); groups.get(l.nm.en).elements.push(l.element); }
    const sorted = [...groups.values()].sort((a, b) => alphaCmp(a.nm, b.nm));
    if (lang === 'zh') {
      let z = (sulfurCount > 1 ? zhMult(sulfurCount) : '') + '硫代碳酸';
      for (const item of sorted) {
        if (item.nm.zh == null) throw new Refusal(item.nm.zhWhy || '该取代基暂不给中文名', true);
        const grouped=item.nm.compound||item.nm.hasLoc||isoStart(item.nm.zh)||item.elements.length>1&&zhCountGroup(item.nm.zh);
        const word = grouped ? enclose(item.nm.zh) : esterZh(item.nm)||item.nm.zh;
        z += '-' + item.elements.sort().join(',') + '-' + zhMult(item.elements.length) + word;
      }
      return z + '酯';
    }
    return sorted.map(item=>{
      const count=item.elements.length,group=item.nm.compound||item.nm.hasLoc||isoStart(item.nm.en);
      return item.elements.sort().join(',')+'-'+englishPrefix(item.nm,count,group);
    }).join(' ') + ' carbono' + (sulfurCount > 1 ? enMult(sulfurCount) : '') + 'thioate';
  }
  if (g.kind === 'cyanamide') {
    const subs = ctx.at[g.n].nb.filter((x) => x.to !== g.c).map((x) => nameSub(ctx, x.to, g.n, 1));
    const m = mononuclear(subs); checkStereo(ctx, uni(...subs));
    if (lang === 'zh') { if (m.zh == null) throw new Refusal(m.zhWhy || '该取代基暂不给中文名', true); return m.zh + '氰胺'; }
    return m.en + 'cyanamide';
  }
  if (g.kind === 'cyanate' || g.kind === 'thiocyanate') {
    const R = nameSub(ctx, g.r, g.o, 1); checkStereo(ctx, R.st);
    if (lang === 'zh') { if (R.zh == null) throw new Refusal(R.zhWhy || '该取代基暂不给中文名', true); const z = esterZh(R); return (g.kind === 'cyanate' ? '氰酸' : '硫氰酸') + (z || (R.compound || R.hasLoc ? enclose(R.zh) : R.zh)) + '酯'; }
    return R.en + ' ' + g.kind;
  }
  if (g.kind === 'isourea') {
    const R = nameSub(ctx, g.r, g.o, 1);
    const nsubs = [[g.n, 'N'], [g.nd, 'N′']].flatMap(([n, loc]) => ctx.at[n].nb.filter((x) => x.to !== g.c).map((x) => ({ nm: nameSub(ctx, x.to, n, 1), loc })));
    const st = uni(R, ...nsubs.map((s) => s.nm)), core = ctx.G.cipB.get(bk(g.c, g.nd)), stx = core ? `(${core})-` : '';
    if (core) st.add('b' + bk(g.c, g.nd));
    checkStereo(ctx, st);
    if (lang === 'zh') {
      if (R.zh == null) throw new Refusal(R.zhWhy || '该取代基暂不给中文名', true);
      return stx + locantedPrefixes([...nsubs, { nm: R, loc: g.thio?'S':'O' }], 'zh') + (g.thio?'异硫脲':'异脲');
    }
    return (g.thio?'S-':'') + (g.thio&&/^\d/.test(R.en)?enclose(R.en):R.en) + ' ' + stx + locantedPrefixes(nsubs, 'en') + (g.thio?'carbamimidothioate':'carbamimidate');
  }
  if (g.kind === 'carbonate') {
    const A = nameSub(ctx, g.r, g.o, 1), B = nameSub(ctx, g.r2, g.o2, 1);
    checkStereo(ctx, uni(A, B));
    for (const z of [...(A.zv || []), ...(B.zv || [])]) ctx.zv.add(z);
    if (lang === 'zh') {
      const sides = [A, B].sort(alphaCmp);
      const keepGroup = sides.some((nm) => !esterZh(nm) || nm.esterZh || isoStart(nm.zh)) ||
        (!ctx.legacy128Formatting && keepEsterBoundary(...sides));
      const groups = A.en === B.en ? '二' + esterOrganylZh(A, true, isoStart(A.zh))
        : sides.map((nm) => esterOrganylZh(nm, true, keepGroup)).join('');
      return '碳酸' + groups + '酯';
    }
    if (A.en === B.en) return (A.compound || A.aPrefix ? enBis(2) + enclose(A.en) : enMult(2) + (A.hasLoc ? enclose(A.en) : A.en)) + ' carbonate';
    return [A, B].sort(alphaCmp).map((x) => x.en).join(' ') + ' carbonate';
  }
  const R = nameSub(ctx, g.r, g.o, 1);
  const subs = ctx.at[g.n].nb.filter((x) => x.to !== g.c).map((x) => nameSub(ctx, x.to, g.n, 1)).sort(alphaCmp);
  checkStereo(ctx, uni(R, ...subs));
  for (const z of [R, ...subs].flatMap((x) => x.zv || [])) ctx.zv.add(z);
  if (lang === 'zh') {
    const r = esterOrganylZh(R);
    let pre = '';
    if (subs.length === 1) pre = 'N-' + (subs[0].compound || subs[0].hasLoc ? enclose(subs[0].zh || '') : subs[0].zh);
    else if (subs.length === 2 && subs[0].en === subs[1].en) pre = 'N,N-' + (subs[0].compound || subs[0].hasLoc ? '双' + enclose(subs[0].zh || '') : '二' + subs[0].zh);
    else if (subs.length === 2) pre = 'N-' + (subs[0].compound || subs[0].hasLoc ? enclose(subs[0].zh || '') : subs[0].zh) + '-N-' + (subs[1].compound || subs[1].hasLoc ? enclose(subs[1].zh || '') : subs[1].zh);
    if (subs.some((x) => x.zh == null)) throw new Refusal(subs.find((x) => x.zh == null).zhWhy || '中文写法', true);
    return pre + '氨基甲酸' + r + '酯';
  }
  let npart = 'carbamate';
  if (subs.length === 1) npart = (subs[0].compound || subs[0].hasLoc ? enclose(subs[0].en) : subs[0].en) + 'carbamate';
  else if (subs.length === 2 && subs[0].en === subs[1].en) npart = (subs[0].compound || subs[0].aPrefix ? enBis(2) + enclose(subs[0].en) : enMult(2) + (subs[0].hasLoc ? enclose(subs[0].en) : subs[0].en)) + 'carbamate';
  else if (subs.length === 2) npart = (subs[0].compound || subs[0].hasLoc ? enclose(subs[0].en) : subs[0].en) + enclose(subs[1].en) + 'carbamate';
  return R.en + ' ' + npart;
}

// Hydroxylamines in Chinese (CCS 2017 6.2.4, p. 184): on the functional
// parent 羟胺 with the locants N- and O- – N-苯基羟胺, O-乙酰-N-甲基羟胺 –
// when the N–O is the principal part (an amine with N–OH or N–OR, an
// O-substituted hydroxylamine, an O-acyl hydroxylamine), one N–O only;
// otherwise the prefixes 羟基氨基, 甲氧基氨基 (4-(羟基氨基)苯酚)
// Isotopes on the N–O parent belong immediately before the
// parent name. Atom labels on the attached groups remain separate.
function hydroxylamineLabels(ctx,n,o,st){
  // On R–NH–OH, an H isotope needs the attachment letter even
  // though each heteroatom occurs only once in the parent.
  const iso=isoDescriptor(ctx,[n,o],a=>({letter:true,s:a===n?'N':'O',k:a===n?0:1}));
  if(iso?.fail)refuse('无法确定羟胺的同位素标记位置');
  for(const i of iso?.atoms||[])st.add('i'+i);
  checkStereo(ctx,st);
  return iso?.text||'';
}
function functionalHydroxylamine(ctx,lang) {
  const { at, el, role } = ctx;
  const cand = [];
  for (let i = 0; i < ctx.n; i++) {
    if (el(i) !== 'N' || ctx.ringSet.has(i) || ctx.hydN.has(i) || role[i] === 'nitroN' || role[i] === 'nitrosoN' || at[i].charge) continue;
    const os = at[i].nb.filter((x) => el(x.to) === 'O' && x.o === 1 && !ctx.ringSet.has(x.to));
    if (os.length === 1) cand.push({ N: i, O: os[0].to });
  }
  if (cand.length !== 1) return null;
  const { N, O } = cand[0];
  if (at[N].nb.some((x) => x.o !== 1)) return null;
  const r = at[O].nb.find((x) => x.to !== N)?.to;
  const acylO = r != null && ctx.fc[r] === 'ketone' && !ctx.ringSet.has(r);
  const P = ctx.P;
  if (P === 'amine') { if (ctx.grp.amine.length !== 1 || ctx.grp.amine[0] !== N) return null; }
  else if (P === 'hydroxylamine') { if (ctx.grp.hydroxylamine[0].n !== N) return null; }
  else if (P === 'ketone') { if (!acylO || ctx.grp.ketone.length !== 1) return null; }
  else return null;
  if (r != null && !(el(r) === 'C' || el(r) === 'Si')) return null;
  const subs = at[N].nb.filter((x) => x.to !== O).map((x) => ({ nm: nameSub(ctx, x.to, N, 1), loc: 'N' }));
  if (r != null) {
    let nm = acylO ? acylName(ctx, r, O, 'acyl') : nameSub(ctx, r, O, 1);
    // (an acyl on O without 基: O-乙酰, as in CCS 2017 p. 184)
    if (acylO && nm.zh && !nm.compound && !nm.hasLoc) nm = { ...nm, zh: nm.zh.replace(/基$/, '') };
    subs.push({ nm, loc: 'O' });
  }
  // An O-acyl substituent is attached through the ester oxygen.
  // Calling that carbonyl a ketone at C-1 obscures this relationship.
  if(lang==='en'){
    const labels=hydroxylamineLabels(ctx,N,O,uni(...subs.map(x=>x.nm)));
    for(const x of subs)for(const z of x.nm.zv||[])ctx.zv.add(z);
    return locantedPrefixes(subs,'en')+labels+'hydroxylamine';
  }
  const groups = new Map();
  for (const x of subs) { if (!groups.has(x.nm.en)) groups.set(x.nm.en, { nm: x.nm, locs: [] }); groups.get(x.nm.en).locs.push(x.loc); }
  const gl = [...groups.values()].sort((a, b) => alphaCmp(a.nm, b.nm));
  let zh = '';
  for (const g of gl) {
    if (g.nm.zh == null) throw new Refusal(g.nm.zhWhy || '中文写法', true);
    zh += (zh ? '-' : '') + g.locs.sort().join(',') + '-' + zhMult(g.locs.length) + (g.nm.compound || g.nm.hasLoc || (g.locs.length > 1 && zhCountGroup(g.nm.zh)) ? enclose(g.nm.zh) : g.nm.zh);
  }
  const labels=hydroxylamineLabels(ctx,N,O,uni(...subs.map(x=>x.nm)));
  ctx.zv.add(ZV.hxl);
  for (const x of subs) for (const z of x.nm.zv || []) ctx.zv.add(z);
  return zh + labels + '羟胺';
}

// O-substituted hydroxylamines H2N–O–R (P-68.3.1.1.1: O-methylhydroxylamine,
// O-phenylhydroxylamine; CCS 2017 p. 184: O-…羟胺)
function nameHydroxylamine(ctx, lang) {
  const gs = ctx.grp.hydroxylamine;
  if (gs.length > 1) refuse('含多个 O-取代羟胺基，当前命名规则暂不支持');
  const g = gs[0];
  const R = nameSub(ctx, g.r, g.o, 1);
  const labels=hydroxylamineLabels(ctx,g.n,g.o,uni(R));
  for (const z of [...(R.zv || []), ZV.hxl]) ctx.zv.add(z);
  const cz = R.compound || R.hasLoc;
  if (lang === 'zh') {
    if (R.zh == null) throw new Refusal(R.zhWhy || '中文写法', true);
    return 'O-' + (cz ? enclose(R.zh) : R.zh) + labels + '羟胺';
  }
  return 'O-' + (cz ? enclose(R.en) : R.en) + labels + 'hydroxylamine';
}

// urea and thiourea with substituents on N and N′ (P-66.1.6.1):
// methylurea, N,N′-dimethylurea, N-methyl-N′-phenylurea, tetramethylurea
// the guanidine groups seen from outside (P-66.4.1.2.1.3): R–NH–C(=NH)–NH2
// carbamimidoylamino (胍基), R–N=C(NH2)2 (diaminomethylidene)amino;
// substituted ones later
function guanidinoSub(ctx, v, u) {
  const at = ctx.at;
  const g = ctx.grp.guanidine.find((x) => x.nd === v || x.n1 === v || x.n2 === v);
  const plain = (x, h) => at[x].nb.length === 1 && at[x].h === h;
  const others = at[v].nb.filter((x) => x.to !== u).map((x) => x.to);
  if (others.length === 1 && others[0] === g.c) {
    if (v === g.nd && plain(g.n1, 2) && plain(g.n2, 2)) return { en: '(diaminomethylidene)amino', zh: '(二氨基甲亚基)氨基', zhEncl: true, hasLoc: false, compound: true, st: new Set(), zv: [ZV.acid] };
    const o = v === g.n1 ? g.n2 : g.n1;
    if(v!==g.nd&&at[v].h===1&&at[o].h===1&&at[o].nb.length===2&&plain(g.nd,1)&&at[o].nb.some(x=>ctx.role[x.to]==='nitroN'))
      return simpleName('(N-nitrocarbamimidoyl)amino','(N-硝基甲脒基)氨基',{compound:true,zv:[ZV.acid]});
    if (v !== g.nd && at[v].h === 1 && plain(o, 2) && plain(g.nd, 1)) return { en: 'carbamimidoylamino', zh: '胍基', zhPlain: true, hasLoc: false, compound: true, st: new Set(), zv: [ZV.acid] };
  }
  refuse('含带取代基的胍基，当前命名规则暂不支持');
}

// guanidine as the parent (P-66.4.1.2.1): substituents on N, N′ (the two
// amino nitrogens, the unprimed one carrying more substituents, then the
// prefix cited first) and N″ (the imino nitrogen): N-methylguanidine,
// N,N′-diphenylguanidine, N,N,N′,N′-tetramethyl-N″-phenylguanidine
function nameGuanidine(ctx, lang) {
  const gs = ctx.grp.guanidine;
  if (gs.length > 1) refuse('含多个胍基，当前命名规则暂不支持');
  const g = gs[0];
  const subsOf = (nn) => ctx.at[nn].nb.filter((x) => x.to !== g.c).map((x) => nameSub(ctx, x.to, nn, 1));
  const s1 = subsOf(g.n1), s2 = subsOf(g.n2), s3 = subsOf(g.nd);
  const all = [...s1, ...s2, ...s3];
  const imineKey=bk(g.c,g.nd),d=ctx.G.cipB.get(imineKey);
  const st=uni(...all);
  if(d)st.add('b'+imineKey);
  checkStereo(ctx,st);
  for (const z of all.flatMap((x) => x.zv || [])) ctx.zv.add(z);
  ctx.zv.add(ZV.acid);
  const orient = (A, B) => [...A.map((x) => ({ x, l: 'N' })), ...B.map((x) => ({ x, l: 'N′' })), ...s3.map((x) => ({ x, l: 'N″' }))];
  const rank = { N: 0, 'N′': 1, 'N″': 2 };
  const cands = [orient(s1, s2), orient(s2, s1)];
  const vec = (c) => c.map((y) => rank[y.l]).sort((a, b) => a - b);
  const firstKey = (c) => [...c].sort((p, q) => alphaCmp(p.x, q.x) || rank[p.l] - rank[q.l]).map((y) => rank[y.l]);
  let best = cands[0];
  const c1 = cmpArr(vec(cands[1]), vec(cands[0]));
  if (c1 < 0 || (c1 === 0 && cmpArr(firstKey(cands[1]), firstKey(cands[0])) < 0)) best = cands[1];
  // locants always (N or N″), except when all five positions carry the same
  const cite = !(all.length === 5 && new Set(all.map((x) => x.en)).size === 1);
  const groups = new Map();
  for (const y of best) { if (!groups.has(y.x.en)) groups.set(y.x.en, { nm: y.x, locs: [] }); groups.get(y.x.en).locs.push(y.l); }
  const gl = [...groups.values()].sort((p, q) => alphaCmp(p.nm, q.nm));
  let en = '', zh = '', zhWhy = null;
  gl.forEach((G, i) => {
    const n = G.locs.length, nm = G.nm;
    const ls = cite ? G.locs.sort((a, b) => rank[a] - rank[b]).join(',') + '-' : '';
    const encl = nm.compound || nm.hasLoc;
    const pe = n > 1 ? (nm.compound || nm.aPrefix ? enBis(n) + enclose(nm.en) : enMult(n) + (encl ? enclose(nm.en) : nm.en)) : encl ? enclose(nm.en) : nm.en;
    en += (i > 0 && ls ? '-' : '') + ls + (i > 0 && !ls && !/^[([{]/.test(pe) ? enclose(pe) : pe);
    if (nm.zh == null) { zhWhy = zhWhy || nm.zhWhy || '中文写法'; return; }
    if (n > 1 && nm.compound) ctx.zv.add(ZV.mult);
    zh += (i > 0 && ls ? '-' : '') + ls + zhMult(n) + (encl || /\d/.test(nm.zh) || (n > 1 && zhNumStart(nm.zh)) ? enclose(nm.zh) : nm.zh);
  });
  if (lang === 'zh') {
    if (zhWhy) throw new Refusal(zhWhy, true);
    return (d?'('+d+')-':'') + zh + '胍';
  }
  return (d?'('+d+')-':'') + en + 'guanidine';
}

function nameUrea(ctx, lang) {
  const gs = ctx.grp.urea;
  if (gs.length > 1) refuse('含多个脲基，当前命名规则暂不支持');
  const g = gs[0];
  const subsOf = (nn) => ctx.at[nn].nb.filter((x) => x.to !== g.c).map((x) => nameSub(ctx, x.to, nn, 1));
  const s1 = subsOf(g.n1), s2 = subsOf(g.n2);
  const all = [...s1, ...s2];
  checkStereo(ctx, uni(...all));
  for (const z of all.flatMap((x) => x.zv || [])) ctx.zv.add(z);
  ctx.zv.add(ZV.acid);
  // which N is unprimed: the one with more substituents, then the one
  // carrying the prefix cited first (lowest locants, P-14.4)
  const orient = (A, B) => [...A.map((x) => ({ x, l: 'N' })), ...B.map((x) => ({ x, l: 'N′' }))];
  const cands = [orient(s1, s2), orient(s2, s1)];
  const vec = (c) => c.map((y) => (y.l === 'N' ? 0 : 1)).sort();
  const firstKey = (c) => [...c].sort((p, q) => alphaCmp(p.x, q.x) || (p.l < q.l ? -1 : 1)).map((y) => (y.l === 'N' ? 0 : 1));
  let best = cands[0];
  const c1 = cmpArr(vec(cands[1]), vec(cands[0]));
  if (c1 < 0 || (c1 === 0 && cmpArr(firstKey(cands[1]), firstKey(cands[0])) < 0)) best = cands[1];
  const word = g.S ? ['thiourea', '硫脲'] : ['urea', '脲'];
  // locants: none with one substituent or all four positions substituted
  const cite = !(all.length === 1 || all.length === 4 && new Set(all.map((x) => x.en)).size === 1);
  const groups = new Map();
  for (const y of best) { if (!groups.has(y.x.en)) groups.set(y.x.en, { nm: y.x, locs: [] }); groups.get(y.x.en).locs.push(y.l); }
  const gl = [...groups.values()].sort((p, q) => alphaCmp(p.nm, q.nm));
  let en = '', zh = '', zhWhy = null;
  gl.forEach((G, i) => {
    const n = G.locs.length, nm = G.nm;
    const ls = cite ? G.locs.sort().join(',') + '-' : '';
    const encl = nm.compound || nm.hasLoc;
    const pe = n > 1 ? (nm.compound || nm.aPrefix ? enBis(n) + enclose(nm.en) : enMult(n) + (encl ? enclose(nm.en) : nm.en)) : encl ? enclose(nm.en) : nm.en;
    en += (i > 0 && ls ? '-' : '') + ls + (i > 0 && !ls && !/^[([{]/.test(pe) ? enclose(pe) : pe);
    if (nm.zh == null) { zhWhy = zhWhy || nm.zhWhy || '中文写法'; return; }
    zh += (i > 0 && ls ? '-' : '') + ls + zhMult(n) + (encl || /\d/.test(nm.zh) || (n > 1 && zhNumStart(nm.zh)) ? enclose(nm.zh) : nm.zh);
  });
  if (lang === 'zh') {
    if (zhWhy) throw new Refusal(zhWhy, true);
    return zh + word[1];
  }
  return en + word[0];
}

// acyclic anhydrides (P-65.7.1, P-65.7.2): acetic anhydride, acetic
// propanoic anhydride, chloroacetic anhydride
function nameAnhydride(ctx, lang) {
  const gs = ctx.grp.anhydride;
  if (gs.length > 1) refuse('含多个酸酐基，当前命名规则暂不支持');
  const g = gs[0];
  const A = acylName(ctx, g.c1, g.o, 'acid'), B = acylName(ctx, g.c2, g.peroxy ? g.oo : g.o, 'acid');
  checkStereo(ctx, uni(A, B));
  for (const z of [...(A.zv || []), ...(B.zv || []), ZV.acid]) ctx.zv.add(z);
  const strip = (s) => s.replace(/ acid$/, '');
  // (diacyl peroxides: benzoic peroxyanhydride; no form in CCS 2017)
  if (g.peroxy) {
    if (lang === 'zh') throw new Refusal('二酰基过氧化物（过氧酸酐）在 CCS 2017 中无对应写法，当前规则只给英文名', true);
    if (A.en === B.en) return strip(A.en) + ' peroxyanhydride';
    return [A, B].sort(alphaCmp).map((x) => strip(x.en)).join(' ') + ' peroxyanhydride';
  }
  if (lang === 'zh') {
    if (A.zh == null || B.zh == null) throw new Refusal((A.zh == null ? A : B).zhWhy || '中文写法', true);
    if (A.en === B.en) return A.zh + '酐';
    const [x, y] = [A, B].sort(alphaCmp);
    return x.zh + y.zh + '酐';
  }
  if (A.en === B.en) return strip(A.en) + ' anhydride';
  return [A, B].sort(alphaCmp).map((x) => strip(x.en)).join(' ') + ' anhydride';
}

// three or more principal acid-like groups on the chains of one part: they
// are named as -carboxylic acid etc. on the chain (P-65.1.2)
function carboMode(ctx, P, atoms) {
  if (P === 'hydrazide' && ctx.grp.hydrazide.some((g, i, gs) => atoms.has(g.c) && gs.some((h, j) => j !== i && h.c === g.c))) return true;
  if (!TERMINAL.has(P)) return false;
  const cs = P === 'ester' ? ctx.grp.ester.map((e) => e.c) : P === 'amide' || P === 'thioamide' || P === 'halide' ? ctx.grp[P].map((g) => g.c) : ctx.grp[P];
  const cset = new Set(cs.filter((c) => atoms.has(c)));
  if (cset.size < 3) return false;
  // carbons connected without the ring, counted per piece
  const seen = new Set();
  for (const s of cset) {
    if (seen.has(s)) continue;
    let cnt = 0;
    const st = [s];
    seen.add(s);
    while (st.length) {
      const i = st.pop();
      if (cset.has(i)) cnt++;
      for (const x of ctx.at[i].nb) {
        const j = x.to;
        if (seen.has(j) || !atoms.has(j) || ctx.el(j) !== 'C' || ctx.ringSet.has(j)) continue;
        seen.add(j); st.push(j);
      }
    }
    if (cnt >= 3) return true;
  }
  return false;
}

// ---------------------------------------------------------------- entry
// lang: 'en' | 'zh'. Returns { ok: true, name, notes } or { ok: false,
// reason, zhOnly } – never throws for a structure it cannot name.
// An oxime that is the principal group, in Chinese: named as the carbonyl
// compound with 肟 after it – the CCS 2017 form (戊-3-酮肟, CCS-labelled;
// English keeps the IUPAC 2013 N-hydroxy…imine). Only one =N–OH (no O- or
// N-substituent), and no stereodescriptor besides that of the C=N itself
// (with one, it goes in front: (E)-乙醛肟); otherwise the N-羟基…亚胺 name
// stays.
function zhOxime(G, ctx) {
  if (ctx.isoN) return null;
  const gs = ctx.grp.imine;
  if (!gs.length || gs.some((g) => !g.oxime)) return null;
  const at = G.at;
  const os = [];
  for (const { n } of gs) {
    if (at[n].nb.length !== 2 || at[n].h || at[n].charge) return null;
    const o = at[n].nb.find((x) => at[x.to].el === 'O')?.to;
    if (o == null || at[o].h !== 1 || at[o].nb.length !== 1 || at[o].charge) return null;
    os.push(o);
  }
  const kCN = gs.map(({ c, n }) => bk(c, n));
  const dCN = gs.length === 1 ? G.cipB.get(kCN[0]) || null : null;
  const others = G.cipA.size + [...G.cipB.keys()].filter((k) => !kCN.includes(k)).length;
  // (several oximes: only with no configuration given at all)
  if (gs.length > 1 && G.cipB.size + G.cipA.size) return null;
  if (dCN && others) return null;
  // the carbonyl compound: N → O, the OH dropped
  const drop = new Set(os), nAt = new Set(gs.map((g) => g.n));
  const idx = new Map();
  const atoms = [];
  at.forEach((a, i) => { if (!drop.has(i)) { idx.set(i, atoms.length); atoms.push(nAt.has(i) ? { el: 'O', h: 0 } : { el: a.el, h: a.h, charge: a.charge }); } });
  const bonds = [];
  at.forEach((a, i) => { for (const x of a.nb) if (x.to > i && !drop.has(i) && !drop.has(x.to)) bonds.push({ a: idx.get(i), b: idx.get(x.to), order: x.o }); });
  const cip = { atoms: [...G.cipA].map(([i, d]) => [idx.get(i), d]), bonds: [...G.cipB].filter(([k]) => !kCN.includes(k)).map(([k, d]) => { const i = Math.floor(k / 4096), j = k % 4096; return [idx.get(i), idx.get(j), d]; }) };
  const units = G.units - (dCN ? 1 : 0);
  const r = nameStructure({ atoms, bonds, cip, stereoUnits: units }, 'zh', true);
  // (one C=O per oxime by construction: anything that outranks an imine is absent)
  if (!r.ok || !/(酮|醛)$/.test(r.name)) return null;
  const zv = new Set(r.zv);
  // (丁-2,3-二酮二肟: several oximes, the form not seen in CCS examples – noted)
  if (gs.length > 1) zv.add(ZV.imine);
  return { name: (dCN ? `(${dCN})-` : '') + r.name + zhMult(gs.length) + '肟', zv };
}

function completeName(name) {
  if (typeof name !== 'string' || !name.trim() || /undefined|NaN|\[object Object\]/.test(name)) refuse('该结构名称暂无法完整生成');
  return name;
}

// Two naphthalene rings linked through their 1 positions. Both hydroxy
// groups must be ortho to that bond on the 2 positions (unsubstituted BINOL).
function isBinolAxis(g) {
  if (g.at.length !== 22 || g.units || g.unknownStereo ||
      g.at.some(a=>a.charge || a.iso || a.rad || Object.keys(a.hiso || {}).length)) return false;
  const edges=[];
  for (const start of [0,10]) {
    for (const [a,b] of [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9],[9,0],[9,4]])
      edges.push([start+a,start+b,1]);
  }
  edges.push([0,10,1],[1,20,1],[11,21,1]);
  const atoms=Array.from({length:22},(_,i)=>i>=20 ? ['O',1,0] :
    ['C',3-edges.filter(([a,b])=>a===i||b===i).length,0]);
  if (g.at.some(a=>a.el === 'C' && (a.nb.filter(e=>e.o===2 && g.at[e.to].el==='C').length!==1 ||
      a.nb.some(e=>![1,2].includes(e.o))))) return false;
  const topology={at:g.at.map(a=>({...a,nb:a.nb.map(e=>({...e,o:1}))}))};
  return matchesIonGraph(topology,{atoms,bonds:edges});
}

import { isEta5, metalloceneName } from './naming-metallocenes-r22.js';
// The boundary carbon supplied to nameSub cannot belong to the Cp ring
// in this projection. Cap only its three unused valences; the prefix is
// built from the exact connected arm, with no group-name substitution.
function cpSubstituent(G,root,anchor,arm) {
  const keep=new Set([...arm,anchor]);
  const H=subInput(G,keep);
  const original=[...G.at.keys()].filter(i=>keep.has(i));
  const a=original.indexOf(anchor);
  H.atoms[a]={el:'C',h:3,charge:0,rad:0,iso:0};
  const ctx=perceive(readInput(H));ctx.lang='en';
  return nameSub(ctx,original.indexOf(root),a,1);
}
import {stereoElement,codeText,isAxisField} from './stereo-axes.js';
export function bridgeTarget(input) {
  if(!input?.bonds||new Set(input.bonds.filter(b=>b.order===9).map(b=>b.b)).size<2)return;
  try{
    const g=readInput(input,true),match=dativeComplex(g,refuse);
    if(!match?.bridged)return;
    const source=[...g.inputMap.keys()],map=i=>source[i];
    return {metals:match.metals.map(map),out:match.shared.map(b=>({
      kind:'bridge',...b.text,ids:b.nodes.map(map),via:[...new Set(b.via)].map(map),ligand:b.nodes.map(map)
    }))};
  }catch{return;}
}
export function stereoTarget(input) {
  if(!input||input.squarePlanar||input.relativeConfiguration||input.components||input.solvate)return null;
  try {
    const g=readInput(input),found=stereoElement(g);
    if(!found)return null;
    const map=[...g.inputMap.keys()];
    return {...found,sites:found.sites.map(i=>map[i])};
  }catch{return null;}
}
function nameDeclaredCompound(input,lang,opts) {
  const {field,value}=input.declaration;
  if (input.solvate || input.squarePlanar || input.relativeConfiguration) refuse('不能同时表达所给化学声明');
  // CCS §9.2–9.3.1. Regenerate the locants from the graph on
  // every edit. Only the sample's labelling convention is stored.
  if (field==='OPENDRAW_ISOTOPE_LABEL'){
    if(value!=='specific'||input.components||!input.atoms?.length||
       !input.atoms.some(a=>a.iso||Object.values(a.hiso||{}).some(Boolean)))
      refuse('请核对同位素标记的位置和原子数');
    const result=renderStructure({...input,declaration:null},lang,true,opts);
    if(!result.ok)refuse(result.reason||'请核对同位素标记的位置和原子数');
    // E.g. N⁶ and fusion superscripts are locants, not nuclides.
    const nuclide=/(?:^|[-,])(?:[⁰¹²³⁴⁵⁶⁷⁸⁹]{2,3}[A-Z][a-z]?|[²³]H)[₀-₉]*(?:,|$)/u;
    const name=result.name.replace(/\(([^()[\]]+)\)/gu,(m,part)=>nuclide.test(part)?'['+part+']':m)
      .replace(/\[([^[\]()]*\[([^[\]]+)\][^[\]()]*)\]/gu,(m,part,id)=>nuclide.test(id)?'('+part+')':m);
    if(name===result.name)refuse('请核对同位素标记的位置和原子数');
    return {name,zv:result.zv};
  }
  if (isEta5(input.declaration)) {
    const name=metalloceneName(input,lang,readInput,cpSubstituent,materialAPI());
    if(!name)refuse('η⁵ 声明需要一个二价金属和两个环戊二烯基负离子，且所有取代基均可识别');
    return {name,zv:new Set()};
  }
  if (field === 'OPENDRAW_COCRYSTAL') {
    if (!/^[1-9](\/[1-9]){1,3}$/.test(value) || !Array.isArray(input.components) || input.components.length>12) refuse('请注明共晶各组分的最简整数比');
    const species=[];
    for (const part of input.components) {
      if (part.squarePlanar || part.relativeConfiguration || part.declaration || part.components) refuse('该共晶含不能完整表达的构型或组分');
      const g=readInput(part);
      if(g.unknownStereo || g.at.some(a=>a.charge || a.nb.some(e=>e.o===9))) refuse('共晶目前限明确声明的中性分子');
      const same=species.find(s=>sameSolvateSpecies(s.graph,g,bk));
      if(same){same.count++;continue;}
      if(species.length===4) refuse('共晶支持两至四种分子');
      const en=renderStructure(part,'en',true,opts), local=lang==='en'?en:renderStructure(part,lang,true,opts);
      if(!en.ok || !local.ok) refuse(en.reason || local.reason);
      if(species.some(s=>s.en===en.name)) refuse('不同共晶组分的名称不能唯一对应');
      species.push({graph:g,count:1,en:en.name,name:local.name,zv:local.zv});
    }
    const gcd=(a,b)=>b?gcd(b,a%b):a;
    if (species.length<2) refuse('共晶需要至少两种不同的主体分子');
    species.sort((a,b)=>a.en.localeCompare(b.en,'en'));
    const divisor=species.reduce((n,s)=>gcd(n,s.count),0);
    const ratio=species.map(s=>s.count/divisor).join('/');
    if(ratio!==value) refuse('共晶声明的比例与按英文名称排序的实际组分不符');
    const names=species.map(s=>s.name);
    return {name:lang==='zh'?names.join('·')+'共晶('+ratio+')':names.join('—')+' cocrystal ('+ratio+')',zv:new Set(species.flatMap(s=>[...s.zv]))};
  }
  if (isAxisField(field)) {
    const target=stereoTarget(input);
    if (!target||target.field!==field||!target.values.some(v=>v.toLowerCase()===value))
      refuse('构型标记与结构不符，或存在多个立体单元');
    const descriptor='('+codeText(value)+')-';
    if(target.kind==='biaryl'&&isBinolAxis(readInput(input)))
      return {name:descriptor+(lang==='zh'?'1,1′-联萘-2,2′-二酚':'[1,1′-binaphthalene]-2,2′-diol'),zv:new Set()};
    const base=renderStructure({...input,declaration:null},lang,true,opts);
    if(!base.ok)refuse(base.reason);
    return {name:descriptor+base.name,zv:base.zv};
  }
  if (field==='OPENDRAW_SPIN_MULTIPLICITY') refuse('已保留声明的自旋多重度，暂不能生成包含该自旋态的系统名称');
  if (field==='OPENDRAW_OCCUPANCY') refuse('记录声明占位不确定，不能给出确定的计量名称');
  if(field==='OPENDRAW_MULTICENTRE'&&value==='mu'&&!input.components){
    const complex=dativeComplex(readInput(input,true),refuse);
    if(complex?.bridged){
      const result=renderStructure({...input,declaration:null},lang,true,opts);
      if(!result.ok)refuse(result.reason);
      return {name:result.name,zv:result.zv};
    }
  }
  if (field==='OPENDRAW_MULTICENTRE') refuse('多中心或 π 配位的声明已保留，命名需要可核对的桥联端点或 η 配位原子组');
  refuse('无法完整表达记录中的化学声明');
}

export function nameStructure(input, lang = 'en', inner = false) {
  return renderStructure(input, lang, inner, {});
}

// Only the record preparer supplies the isomeric SMILES of this same graph.
// Keep ordinary systematic names when available. Fall back to fully
// identified nucleotide and glycan structures with explicit stereochemistry.
import { extendedSugar } from './naming-carbohydrates.js';
import {namePhane} from './naming-phanes.js';
import {multiplicative} from './naming-multiplicative-r22.js';
import {mixedAnhydride} from './naming-anhydrides-r22.js';
import { nitrogenResonance, specialPrefixes, specialWords } from './naming-prefixes-r22.js';
import { atomAssignments } from './naming-assignments.js';
export function namePreparedStructure(prepared, lang, withAssignments=false) {
  if (prepared.nucleotideSalt) {
    const salt=nucleotideSaltName(prepared.input,prepared.smiles);
    return salt ? {ok:true,name:salt[lang],notes:[],meta:{zhUnverified:[]},version:NAMING_VERSION,engine:NAMING_ENGINE}
      : {ok:false,reason:'无法确认核苷酸盐。请核对糖构型、磷酸位置和反离子配比'};
  }
  const result = withAssignments ? renderStructure(prepared.input,lang,false,{withAssignments}) : nameStructure(prepared.input, lang);
  const g = prepared.input;
  if (result.ok || result.error || !prepared.smiles || g.components || g.declaration ||
      g.squarePlanar || g.solvate || g.relativeConfiguration || g.unknownStereo) return result;
  let name = nucleosideName(g, prepared.smiles)?.[lang];
  if(!name&&g.atoms.length>=16&&g.cip?.atoms?.length>=4&&g.atoms.filter(a=>a.el==='O').length>=7&&
      g.atoms.every(a=>(a.el==='C'||a.el==='O')&&!a.rad&&!a.iso&&!a.charge)){
    name=extendedSugar(g,prepared.smiles)?.[lang];
  }
  return name ? {ok:true, name, notes:[], meta:{zhUnverified:[]},
    version:NAMING_VERSION, engine:NAMING_ENGINE} : result;
}

function renderStructure(input, lang, inner, opts) {
  try {
    if (input?.declaration) {
      const result=nameDeclaredCompound(input,lang,opts);
      if(inner)return {ok:true,...result};
      return {ok:true,name:completeName(result.name),notes:[],meta:{zhUnverified:lang==='zh'?[...result.zv]:[]},version:NAMING_VERSION,engine:NAMING_ENGINE};
    }
    // (a record of several structures – a salt: its components together)
    if (Array.isArray(input?.components)) {
      if (input.squarePlanar != null || input.components.filter(c => c?.squarePlanar != null).length > 1)
        refuse('配位几何声明须唯一对应一个完整配合物');
      const r = input.solvate == null ? nameRecord(input.components, lang, false, false, opts) : nameSolvate(input, lang, opts);
      completeName(r.name);
      if (inner) return { ok: true, name: r.name, zv: r.zv };
      const meta = { zhUnverified: lang === 'zh' ? [...r.zv] : [] };
      return { ok: true, name: r.name, notes: [], meta, version: NAMING_VERSION, engine: NAMING_ENGINE };
    }
    const radical = input?.atoms?.some(a => a.rad);
    const dative = input?.bonds?.some(b => b.order === 9);
    if (input?.squarePlanar != null && !dative) refuse('配位几何声明须用于带显式配位键的配合物');
    const G = readInput(input, radical);
    let r;
    if (radical && !dative) {
      try { r=nameRadical(G, lang, { matchGraph:matchesIonGraph, nameParent:nameGraph, refuse }); }
      catch (e) {
        const api=materialAPI();
        if(!api.isRefusal(e))throw e;
        try { r=spinCentre(G,lang,api,nameGraph); }
        catch (e2) { if(!api.isRefusal(e2))throw e2; }
        if(!r)throw e;
      }
    } else {
      try { r=nameGraph(G,lang,{...opts,inner,...(input.relativeConfiguration?{withAssignments:true}:{})}); }
      catch(error) {
        const api=materialAPI();
        if(!api.isRefusal(error)||dative||opts?.force||opts?.legacyProof||input.relativeConfiguration)throw error;
        try { r=mixedHydride(G,lang,api); }
        catch(cause) { if(!api.isRefusal(cause))throw cause; }
        if(!r)throw error;
      }
    }
    // (a lone anion or a zwitterion in Chinese: 根离子 – 乙酸根离子,
    // 1,1,1-三甲基肼-1-正离子-2-磺酸根离子, CCS 2017 6.7.3, 6.7.4)
    // (a lone boranuide: 四甲基硼(烷)负离子, CCS 2017 p. 268)
    let name = lang === 'zh' && r.anion ? (r.P === 'boranuide' ? r.name.replace(/硼酸$/, '硼负离子') : r.name + '根离子') : r.name;
    if(input.relativeConfiguration && input.equivalentRingPair) {
      const prefix=/^\(\d+[RSrs],\d+[RSrs]\)-/.exec(name);
      if(!prefix||!['cis','trans'].includes(input.equivalentRingPair)||G.cipA.size!==2||
          G.units!==2||r.ctx?.assignmentPart?.rs?.kind!=='mono')
        refuse('无法确定单环的顺反构型');
      name=input.equivalentRingPair+'-'+name.slice(prefix[0].length);
    } else if (input.relativeConfiguration) {
      // CCS 2017 pp. 291–292, 297 and P-93.1.2. Never invert E/Z,
      // nor an absolute stereocentre outside the one declared OR group.
      const block=/^\(((?:\d+[a-z]?[RSEZ],)+\d+[a-z]?[RSEZ])\)-/.exec(name);
      const descriptors=block?.[1].split(','),why='相对构型的全部位次暂无法核对';
      if(!descriptors||G.unknownStereo||G.units!==descriptors.length||G.cipA.size<2||
          descriptors.filter(d=>/[RS]$/.test(d)).length!==G.cipA.size||
          descriptors.filter(d=>/[EZ]$/.test(d)).length!==G.cipB.size||
          new Set(descriptors.map(d=>d.slice(0,-1))).size!==descriptors.length)refuse(why);
      const marked=input.atoms.flatMap((a,i)=>a.relativeSite?[G.inputMap.get(i)]:[]);
      if(marked.length && (marked.length<2||marked.some(i=>!G.cipA.has(i))))refuse(why);
      const partial=marked.length>0&&marked.length<G.cipA.size;
      const selected=new Set();
      if(partial){
        const pos=r.ctx?.assignmentPart?.v.pos;
        for(const [i,d] of G.cipA){
          if(!pos?.has(i))refuse(why);
          const word=locStr(pos.get(i))+d;
          if(!descriptors.includes(word))refuse(why);
          if(marked.includes(i))selected.add(word);
        }
      }else for(const d of descriptors)if(/[RS]$/.test(d))selected.add(d);
      const swap=descriptors.find(d=>selected.has(d))?.endsWith('S');
      const canonical=descriptors.map(d=>!selected.has(d)?d:
        (swap?d.slice(0,-1)+(d.endsWith('S')?'R':'S'):d)+(partial?'*':'')).join(',');
      name=(partial?'':'rel-')+'('+canonical+')-'+name.slice(block[0].length);
    }
    completeName(name);
    if (inner) return { ok: true, name, zv: r.zv };
    // (1.0.25: no notes in daily use – unspecified stereo units are simply
    // left without a descriptor, and which Chinese forms are not confirmed in
    // the CCS 2017 text is kept for the acceptance material only: meta)
    const meta = { zhUnverified: lang === 'zh' ? [...r.zv] : [] };
    if (input.chelateResonance && dative) meta.chelateResonance=true;
    if (opts.withAssignments) meta.assignment=atomAssignments(input,G,r);
    return { ok: true, name, notes: [], meta, version: NAMING_VERSION, engine: NAMING_ENGINE };
  } catch (e) {
    if (e instanceof Refusal || e instanceof ChemicalInformationError || e?.name === 'Refusal') return { ok: false, reason: e.message, zhOnly: !!e.zhOnly, version: NAMING_VERSION };
    if (typeof process !== 'undefined' && process?.env?.NAMING_DEBUG) console.error(e.stack);
    return { ok: false, reason: `命名程序出错：${e?.message || e}`, error: true, version: NAMING_VERSION };
  }
}

// HN=C=NH and its N-organyl derivatives (Blue Book P-62.3.1.4).
// Keep this centre out of ordinary monoimine perception: cutting each N–R
// single bond leaves independently nameable substituents on the diimine.
function nameMethanediimine(G, lang, saltComponent) {
  const cores = G.at.flatMap((a, i) => a.el === 'C' && a.nb.length === 2 &&
    a.nb.every((x) => x.o === 2 && G.at[x.to].el === 'N') ? [i] : []);
  if (!cores.length) return null;
  if (cores.length !== 1) refuse('多碳二亚胺中心暂不支持');
  const c = cores[0], nitrogens = G.at[c].nb.map((x) => x.to);
  const core = new Set([c, ...nitrogens]);
  const charged = G.at.flatMap((a, i) => a.charge ? [i] : []);
  if (G.at[c].h) refuse('该碳二亚胺的碳价态暂不支持');
  if (charged.length) {
    const i = charged[0], a = G.at[i];
    if (!saltComponent || charged.length !== 1 || core.has(i) || a.el !== 'N' ||
        a.charge !== 1 || a.h < 1 || a.h + a.nb.length !== 4 ||
        !a.nb.every((x) => x.o === 1 && G.at[x.to].el === 'C'))
      refuse('碳二亚胺盐需要一个明确质子化的侧链胺和配平的反离子');
  }
  // The arms may contain hydrocarbons, halogens, ethers and amines.
  // A senior acid, amide or other functional centre needs a different parent.
  for (const [i, a] of G.at.entries()) {
    if (core.has(i) || a.el === 'C' || HALO[a.el]) continue;
    if (a.el === 'O' && !a.h && a.nb.length === 2 && a.nb.every((x) => x.o === 1 && G.at[x.to].el === 'C')) continue;
    if (a.el === 'N' && a.nb.every((x) => x.o === 1 && G.at[x.to].el === 'C')) continue;
    refuse('该碳二亚胺侧链的官能团组合暂不支持');
  }
  const covered = new Set(core), subs = [];
  for (const n of nitrogens) {
    const a = G.at[n], rest = a.nb.filter((x) => x.to !== c);
    if (!rest.length && a.h === 1) continue;
    if (a.h || rest.length !== 1 || rest[0].o !== 1 || G.at[rest[0].to].el !== 'C')
      refuse('该碳二亚胺末端氮的连接暂不支持');
    const nm = attachedFragmentName(G, rest[0].to, n);
    for (const i of nm.atoms) {
      if (covered.has(i)) refuse('环状碳二亚胺暂不支持');
      covered.add(i);
    }
    subs.push(nm);
  }
  if (covered.size !== G.at.length) refuse('碳二亚胺取代基未覆盖完整结构');
  checkStereo({ G, isoN: G.at.filter((a) => a.iso || Object.keys(a.hiso || {}).length).length }, uni(...subs));
  const zv = new Set(subs.flatMap((s) => s.zv || []));
  subs.sort(alphaCmp);
  let prefix;
  if (subs.length === 2 && subs[0].en !== subs[1].en) {
    prefix = locantedPrefixes(subs.map((nm, i) => ({ nm, loc: i ? 'N′' : 'N' })), lang);
  } else {
    const combined = mononuclear(subs);
    prefix = combined[lang];
    if (prefix == null) throw new Refusal(combined.zhWhy || '该碳二亚胺取代基的中文写法暂不支持', true);
  }
  return { name: prefix + (lang === 'en' ? 'methanediimine' : '碳二亚胺'), P: 'methanediimine', anion: false, zv };
}

// P-68.4.3.6 permits substitutive naming on the functional parent
// sulfoximide. Explicit N/S locants distinguish the three attachment sites.
// Chinese functional-parent usage: CN110698431A, examples 1 and 7.
function nameSulfoximide(G, lang) {
  const at = G.at;
  const cores = at.flatMap((a, i) => a.el === 'S' && a.nb.length === 4 &&
    a.nb.some(b => b.o === 2 && at[b.to].el === 'N') &&
    a.nb.some(b => b.o === 2 && at[b.to].el === 'O') &&
    a.nb.filter(b => b.o === 1 && at[b.to].el === 'C').length === 2 ? [i] : []);
  if (!cores.length) return null;
  if (cores.length !== 1 || at.some(a => a.charge || a.rad)) refuse('暂支持单中心中性亚砜亚胺');
  const s = cores[0], n = at[s].nb.find(b => b.o === 2 && at[b.to].el === 'N').to;
  const o = at[s].nb.find(b => b.o === 2 && at[b.to].el === 'O').to;
  const covered = new Set([s, n, o]);
  if (at[s].h || at[o].h || at[o].nb.length !== 1) refuse('该亚砜亚胺的硫氧价态暂不支持');
  const items = [];
  const add = (nm, loc, atoms) => {
    for (const i of atoms) {
      if (covered.has(i)) refuse('环内或桥连的亚砜亚胺暂不支持');
      covered.add(i);
    }
    items.push({ nm, loc });
  };
  for (const b of at[s].nb.filter(b => b.o === 1)) {
    const nm = attachedFragmentName(G, b.to, s);
    add(nm, 'S', nm.atoms);
  }
  const nArm = at[n].nb.filter(b => b.to !== s);
  if (nArm.length === 1 && !at[n].h && nArm[0].o === 1 && at[nArm[0].to].el === 'C') {
    const c = nArm[0].to, carbon = at[c];
    const oxo = carbon.nb.find(b => b.o === 2 && at[b.to].el === 'O');
    const ether = carbon.nb.find(b => b.o === 1 && at[b.to].el === 'O');
    if (oxo && ether) {
      const link = at[ether.to], tail = link.nb.find(b => b.to !== c);
      if (carbon.h || carbon.nb.length !== 3 || at[oxo.to].h || at[oxo.to].nb.length !== 1 ||
          link.h || link.nb.length !== 2 || tail?.o !== 1 || at[tail.to].el !== 'C')
        refuse('该亚砜亚胺的氮保护基连接暂不支持');
      const nm = attachedFragmentName(G, tail.to, ether.to);
      add(oxycarbonyl(nm), 'N', [c, oxo.to, ether.to, ...nm.atoms]);
    } else {
      const nm = oxo ? attachedFragmentName(G, c, n, 1, 'acyl', 'acyl') : attachedFragmentName(G, c, n);
      add(nm, 'N', nm.atoms);
    }
  } else if (nArm.length || at[n].h !== 1) refuse('该亚砜亚胺的亚胺氮连接暂不支持');
  if (covered.size !== at.length) refuse('亚砜亚胺取代基未覆盖完整结构');
  const st = uni(...items.map(item => item.nm));
  const marked = [n,o].filter(id => at[id].iso);
  const isotope = isoDescriptor({at},marked,()=>null);
  for (const id of marked) st.add('i'+id);
  const d = G.cipA.get(s);
  if (d) {
    if (G.units > 1 || !['R','S'].includes(d)) refuse('多个立体单元中的亚砜亚胺硫构型暂不支持');
    st.add('a' + s);
  }
  checkStereo({G, isoN: at.filter(a => a.iso || Object.keys(a.hiso || {}).length).length}, st);
  const prefix = locantedPrefixes(items, lang);
  return {name: (d ? '(' + d + ')-' : '') + prefix + (isotope?.text || '') + (lang === 'en' ? 'sulfoximide' : '亚砜亚胺'),
    P: 'sulfoximide', anion: false, zv: new Set(items.flatMap(({nm}) => nm.zv || []))};
}

// One structure: { name, zv, anion (its Chinese name takes 根离子 when
// alone), charge, P }. opts.force: { P, keep } – the principal group given
// from outside (N-oxides: the amine, imine or ring N that carries the oxide)
function materialAPI() {
  return {
      stem:enStem,stemZh:zhStem,chain:n=>zhStem(n)+(n>10?'烷':''),sub:attachedFragmentName, prefix:locantedPrefixes, alpha:alphaCmp, mono:mononuclear, ester:esterZh,
      alkoxy:alkoxyName, enMult, enBis, zhMult, enclose, isotope:(graph,atoms,locOf)=>isoDescriptor({at:graph.at},atoms,locOf,true),
      validate:(graph,st)=>checkStereo({G:graph,isoN:graph.at.filter(a=>a.iso||Object.keys(a.hiso||{}).length).length},st),
      refuse, isRefusal:error=>error instanceof Refusal || error?.name==='Refusal'
  };
}

function nameGraph(G, lang, opts = {}) {
  if(!opts.legacyProof)G=nitrogenResonance(G);
  if(!opts.force&&!opts.legacyProof){
    const phane=namePhane(G,lang);
    if(phane)return phane;
    const repeated=multiplicative(G,lang,materialAPI());
    if(repeated)return repeated;
  }
  if(!opts.force&&!opts.legacyProof&&G.at.some(a=>
      ['S','Se','Te'].includes(a.el)&&a.nb.length>=3&&a.nb.some(x=>
        x.o===2&&['N','S'].includes(G.at[x.to].el)||x.o===1&&G.at[x.to].el==='S'))){
    try {
      const result=chalcogenOxoacid(G,lang,({id,convert,omit})=>{
        const keep=new Set(G.at.keys());
        for(const i of omit)keep.delete(i);
        const input=subInput(G,keep);
        let k=0;
        for(const i of keep){
          const atom=input.atoms[k++];
          if(i===id)atom.el='S';
          if(convert.includes(i)){
            atom.el='O';
            atom.h=G.at[id].nb.find(x=>x.to===i).o===1?1:0;
          }
        }
        return nameOrdinaryGraph(readInput(input),lang);
      });
      if(result)return result;
    }catch(e){if(!(e instanceof Refusal||e?.name==='Refusal'))throw e;}
  }
  if(!opts.force&&!opts.legacyProof&&G.at.some(a=>a.el==='S')){
    const anhydride=mixedAnhydride(G,lang,(keep,i,type)=>{
      const arm=new Set(keep);arm.add(i);
      const input=subInput(G,arm,new Map([[i,1]]));
      const bridge=[...G.at.keys()].filter(k=>arm.has(k)).indexOf(i);
      input.atoms[bridge].el='O';
      const words={};
      for(const l of ['en','zh']){
        let a;
        try{a=nameOrdinaryGraph(readInput(input),l);}
        catch(e){if(e instanceof Refusal||e?.name==='Refusal')return;throw e;}
        if(a.P!==type||a.ctx?.grp[type]?.length!==1)return;
        words[l]=a.name;
      }
      return words;
    },alphaCmp);
    if(anhydride)return anhydride;
  }
  // Keep the established locants of retained material parents. Only an
  // unmatched ring is delegated to general fusion / Hantzsch–Widman rules.
  if (!opts.force && !opts.legacyProof && G.at.some(a=>a.el==='As'||a.el==='O'||a.el==='Se'||a.el==='Te')) {
    const api=materialAPI();
    try {
      const acid=replacementAcids(G,lang,api);
      if (acid) return acid;
    } catch (error) { if (!api.isRefusal(error)) throw error; }
  }
  if(!opts.force && !opts.legacyProof && G.at.length>=3) {
    if(G.at.some(a=>a.el==='N'&&a.nb.some(x=>x.o>=2&&G.at[x.to].el==='C'))){
      try {
        const cyanide=carbonNitrogenClass(G,lang,materialAPI());
        if(cyanide)return cyanide;
      } catch(error) { if (!(error instanceof Refusal || error?.name==='Refusal'))throw error; }
    }
    const hydride=G.at.some(a=>['Si','Ge','Sn','Pb','As'].includes(a.el)) &&
      G.at.some(a=>a.el!=='C'&&a.nb.some(x=>G.at[x.to].el!=='C'));
    const chain=G.at.length>=5 && G.at.filter(a=>['O','S','Se','Te','N','Si'].includes(a.el)&&a.nb.length>=2).length>=2;
    if (hydride || chain) {
      const api=materialAPI();
      try {
        const candidate=(hydride&&chainHydrides(G,lang,api))||(chain&&polyether(G,lang,api));
        if (candidate) return candidate;
      } catch (error) { if (!api.isRefusal(error))throw error; }
    }
  }
  // Cationic parents outrank neutral characteristic groups. Require
  // one positively charged two-coordinate chalcogen. Explicit anions
  // are verified separately. Resolve counterions in the record parser.
  if(!opts.force&&!opts.legacyProof&&G.at.some(a=>a.charge===1&&a.nb.length===2&&
    ['O','S','Se','Te'].includes(a.el))&&G.at.filter(a=>a.charge>0).length===1){
    const ion=nameMaterialParent(G,lang,materialAPI(),'ylium');
    if(ion)return ion;
  }
  // An imide/anhydride of naphthalene is fully fused. Do not detach
  // its C(=O)–O–C(=O) arc as a three-atom bridge (CCS p.83 §3.5.5).
  if(!opts.force&&!opts.legacyProof&&G.at.length>=20&&G.at.some(a=>a.el==='N')&&
      G.at.filter(a=>a.el==='O'&&a.nb.some(x=>x.o===2&&G.at[x.to].el==='C')).length>=4){
    const fused=nameMaterialParent(G,lang,materialAPI(),'imideAnhydride');
    if(fused)return fused;
  }
  const macroCandidate=!opts.force&&!opts.legacyProof&&G.at.length>=15&&
    (G.at.filter(a=>a.el==='C'&&a.nb.some(b=>b.o===2)).length>=12||
      G.at.filter(a=>a.el==='O'&&!a.h&&a.nb.length===2).length>=4);
  if (macroCandidate) {
    const macrocycle=nameMaterialParent(G,lang,materialAPI(),'macrocycles');
    if (macrocycle) return macrocycle;
  }
  if(!opts.force&&!opts.legacyProof&&G.at.length>=9&&G.at.some(a=>
      (a.el==='P'||a.el==='S')&&a.nb.some(x=>x.o===2&&G.at[x.to].el==='O'))){
    const parent=nameMaterialParent(G,lang,materialAPI(),'fusedOxides');
    if(parent)return parent;
  }
  // The established material parent specifies both indicated hydrogens.
  // Give it the same priority it had before general exocyclic N–N links.
  if(!opts.force&&!opts.legacyProof&&G.at.length>=26&&G.at.some(a=>
    a.el==='N'&&a.nb.length===3&&a.nb.some(b=>b.o===1&&G.at[b.to].el==='N'&&G.at[b.to].nb.length===3))){
    const pair=nameMaterialParent(G,lang,materialAPI(),'linkedCarbazoles');
    if(pair)return pair;
  }
  const retained=!opts.force && !opts.legacyProof && G.at.some(a=>a.el==='Se' || a.el==='Te');
  if (retained) {
    const result=nameMaterialParent(G,lang,materialAPI());
    if (result) return result;
    // A single saturated onium centre is handled below by the
    // one-boundary checks. It is not a fused Se/Te ring parent.
    const onium=hasSubstitutedOnium(G.at);
    if (!onium&&G.at.some(a=>['B','Si','Sn','Ge','P'].includes(a.el)))
      refuse('该硒、碲杂环与主族取代基的组合尚未覆盖');
  }
  try { return nameOrdinaryGraph(G,lang,opts); }
  catch (error) {
    if (opts.force || opts.legacyProof || !(error instanceof Refusal || error?.name === 'Refusal')) throw error;
    const api = materialAPI();
    const result = (!opts.saltComponent && isolatedSpecies(G,lang,inorganicIon)) ||
      chargeName(G,lang,api,carbonIonParent,sulfonylium,opts.saltComponent) ||
      nameMainGroupReagent(G,lang,api,opts.saltComponent) || (!retained && nameMaterialParent(G,lang,api)) ||
      nameCovalentReagent(G,lang,api) || nameCarbonothio(G,lang,api) || molecularReagent(G,lang,api) || polyaza(G,lang,api) || chainHydrides(G,lang,api) ||
      sulfonicAnhydride(G,lang,(ids,oxygen)=>{
        const input=subInput(G,ids,new Map([[oxygen,1]]));
        try {
          return {en:nameOrdinaryGraph(readInput(input),'en').name,zh:nameOrdinaryGraph(readInput(input),'zh').name};
        } catch (e) { if (api.isRefusal(e)) return null; throw e; }
      });
    if (result) return result;
    // Keep established functional-class and material names stable.
    if(retained&&!opts.legacyConnections&&G.at.some(a=>['Se','Te'].includes(a.el)&&
       a.nb.length===2&&a.nb.every(b=>b.o===1&&G.at[b.to].el==='C')))
      return nameOrdinaryGraph(G,lang,{...opts,organylChalcogens:true});
    throw error;
  }
}

function nameOrdinaryGraph(G, lang, opts = {}) {
  if (!opts.force) {
    const complex = dativeComplex(G, refuse) || halometalate(G, refuse);
    if (complex) return { name: complex[lang] + (lang === 'zh' && complex.charge > 0 && !opts.saltComponent ? '离子' : ''), anion: complex.charge < 0, P: 'coordination', zv: new Set() };
    const diimine = nameMethanediimine(G, lang, opts.saltComponent);
    if (diimine) return diimine;
    const sulfoximide = nameSulfoximide(G, lang);
    if (sulfoximide) return sulfoximide;
    const fragment = (graph, root, from, order, suffix, mode) => attachedFragmentName(graph, root, from, order, suffix, mode, opts);
    const iso = (graph, atoms, locOf, cite = false) => isoDescriptor({ at: graph.at }, atoms, locOf, cite);
    // A neutral phosphorus arm on a cation cannot be the parent.
    const major = !hasSubstitutedOnium(G.at) && namePBSIMajor(G, lang, { sub: attachedFragmentName, linker: attachedLinkerName, acyl: (graph, c, from, variant = 'oxy') => attachedFragmentName(graph, c, from, 1, variant, 'acyl'), iso, refuse, enMult, enBis, zhMult, enclose, cmpArr, mononuclear, esterZh, alphaCmp, alkoxyName });
    if (major) return major;
    const ion = nameOrganicIonMajor(G, lang, { legacyAmidinium: opts.legacyAmidinium, carbonCation: nameXantheneCation, sub: fragment, directSub: directSubName, mono: mononuclear, neutral: (graph, language, force) => nameGraph(graph, language, { ...opts, ...(force ? { force } : {}) }), iso, refuse, enMult, enBis, zhMult, enclose });
    if (ion) return ion;
  }
  const ox = opts.force ? null : findNOxides(G);
  if (ox) return nameNOxide(G, ox, lang, opts.formerGroupSites);
  // (a ring amidinium – 1H-imidazol-3-ium: the charge drawn on either N is
  // the same ion; the form with the lower locants to the prefixes in order
  // of citation is named – 1-ethyl-3-methyl-1H-imidazol-3-ium, not 3-ethyl-
  // 1-methyl-, P-31.1.4)
  if (!opts.noResonance) {
    const alt = amidiniumAlternative(G);
    if (alt) {
      let a = null, b = null;
      try { a = nameGraph(G, lang, { ...opts, noResonance: true }); } catch (e) { if (!(e instanceof Refusal)) throw e; }
      try { b = nameGraph(alt, lang, { ...opts, noResonance: true }); } catch (e) { if (!(e instanceof Refusal)) throw e; }
      if (a && b && a.name.replace(/\d+/g, '#') === b.name.replace(/\d+/g, '#')) {
        const digits = (x) => (x.name.match(/\d+/g) || []).map(Number);
        return cmpArr(digits(b), digits(a)) < 0 ? b : a;
      }
      if (a) return a;
      if (b) return b;
    }
  }
  const ctx = perceive(G, opts.legacyIsotopeProof, opts.legacyConnections,opts.organylChalcogens,opts.formerBridge);
  ctx.lang = lang;
  ctx.legacy130Hydrazide = opts.legacy130Hydrazide === true;
  ctx.legacy130Directions = opts.legacy130Directions;
  ctx.legacy131Sulfur = opts.legacy131Sulfur === true;
  ctx.legacyProof = opts.legacyProof;
  if (!ctx.legacy130Hydrazide && [...hydrazideCentres(ctx).values()].some(groups =>
    groups.length > 1 && groups.some(g => [g.n, g.n2].some(n => ctx.at[n].iso)))) {
    // Both hydrazine arms are alternative parent paths. The present isotope
    // renderer does not consistently number every N on the unchosen arm.
    // Refuse this exact graph class before atom-order-dependent parent choice.
    refuse('共享酰肼中心的氮同位素定位暂不支持');
  }
  if (lang === 'zh' && !ctx.legacy130Hydrazide) {
    const hydrazides = hydrazideCentres(ctx);
    // The existing Chinese single-centre carbonohydrazide and ordinary
    // diacylhydrazine paths do not implement a network of these centres.
    // Refuse structurally before choosing an order-dependent N parent;
    // never label an unrendered chain as formyl or claim new CN coverage.
    if (hydrazides.size > 1 && [...hydrazides.values()].some(groups => groups.length > 1)) refuse('含多个酰肼中心的碳酰二肼网络，中文命名暂不支持');
  }
  ctx.legacy128Formatting = opts.legacy128Formatting === true;
  ctx.legacyConnections = opts.legacyConnections === true;
  ctx.legacy135Ester = opts.legacy135Ester === true;
  ctx.formerGroupSites = opts.formerGroupSites === true;
  ctx.legacyIumHydro = opts.legacyIumHydro === true;
  if (opts.force) {
    ctx.P = opts.force.P;
    if (opts.force.P === 'noxide') ctx.grp.noxide = opts.force.atoms;
    else ctx.grp[opts.force.P] = ctx.grp[opts.force.P].filter(opts.force.keep);
  }
  // (in Chinese some classes are prefixes only: the principal group is
  // the next one)
  if (lang === 'zh' && ctx.P && ZH_PREFIX_ONLY.has(ctx.P)) ctx.P = SENIORITY.find((k) => ctx.grp[k].length && !ZH_PREFIX_ONLY.has(k)) || null;
  // (diacyl hydrazines in Chinese: on 肼 with acyl prefixes – 1,2-二苯甲
  // 酰基乙氮烷(肼), CCS 2017 p. 245 – not N′-acyl hydrazides)
  if (lang === 'zh' && ctx.P === 'hydrazide' && ctx.grp.hydrazide.some((g) => ctx.grp.hydrazide.some((h) => h !== g && (h.n === g.n2 || h.n === g.n)))) {
    // Keep the two adjacent nitrogens as the parent even when an acyl
    // fragment contains a lower-priority substituent, e.g. OH or NH2.
    const groups = ctx.grp.hydrazide;
    const nn = new Set(groups.flatMap(g=>[g.n,g.n2]));
    if(nn.size===2 && new Set(groups.map(g=>g.c)).size===groups.length){
      ctx.acylHydrazine=nn;
      ctx.P=null;
    }else ctx.P = SENIORITY.find((k) => ctx.grp[k].length && k !== 'hydrazide' && !ZH_PREFIX_ONLY.has(k)) || null;
  }
  let name;
  const P = ctx.P;
  const hx = !opts.force && (lang==='zh' || P==='ketone') ? functionalHydroxylamine(ctx,lang) : null;
  const zhQ = lang === 'zh' && P === 'aminium' ? zhQuaternary(ctx) : null;
  if (hx) name = hx;
  else if (zhQ) name = zhQ;
  else if (lang === 'zh' && ['hydrazonamide', 'imidohydrazide'].includes(P)) name = nameAmidrazoneZh(ctx);
  else if (P === 'ester' || P === 'iester' || P === 'sester' || P === 'sfinester') name = nameEster(ctx, lang, -1, opts.withAssignments);
  else if (P === 'cester') name = nameCester(ctx, lang);
  else if (['sfen', 'sulfate', 'sfaacid', 'sfaester', 'sfadiamide'].includes(P)) name = nameSulfurMajor(ctx, lang, P);
  else if (P === 'urea') name = nameUrea(ctx, lang);
  else if (P === 'guanidine') name = nameGuanidine(ctx, lang);
  else if (P === 'anhydride') name = nameAnhydride(ctx, lang);
  else if (P === 'hydroxylamine') name = nameHydroxylamine(ctx, lang);
  else if (PB_CLASSES.has(P)) {
    if(ctx.grp[P].length===1)name=nameCenter(ctx,lang,ctx.grp[P][0],P);
    else {
      // Distinct phosphate esters (no P–O–P). Only expose equivalent
      // dihydrogen phosphate groups here. Other sites stay phosphonooxy
      // substituents, with their own carbon locants on the same molecule.
      if(P==='pester'&&ctx.grp[P].every(i=>ctx.el(i)==='P'&&ctx.at[i].nb.length===4&&
         ctx.at[i].nb.some(x=>ctx.role[x.to]==='pOH')&&
         ctx.at[i].nb.some(x=>ctx.role[x.to]==='pOR')&&ctx.at[i].nb.some(x=>ctx.role[x.to]==='pOx'))){
        const ends=ctx.grp[P].filter(i=>ctx.at[i].nb.filter(x=>ctx.role[x.to]==='pOH').length===2);
        if(ends.length)name=equivalentParents(ctx,ends,i=>nameCenter(ctx,lang,i,P));
      }
      if(!name)refuse('含多个同类的磷、硼主体（如双膦酸），当前命名规则暂不支持');
    }
  } else if (!P && pbParent(ctx) != null) name = nameCenter(ctx, lang, pbParent(ctx), 'hydride');
  else {
    const all = new Set([...Array(ctx.n).keys()]);
    let part = buildPart(ctx, { mode: 'parent', atoms: all, P, carbo: carboMode(ctx, P, all), top: true });
    if (ctx.isoN && (P === 'acid' && part.carbo || P === 'olate' || isotopeSuffix.has(P)) && part.info.pg > 1) {
      const profiles = part.info.on.map(({ g }) => ({ g, ...characteristicIsotopeProfile(ctx, g, part.info.inU) }));
      if (!profiles.every((p) => p.signature === profiles[0].signature)) {
        // P-82.2.2.2: differing modifications are separate groups. The more
        // modified group, then higher-Z/higher-mass nuclide, owns the suffix.
        const best = keepMin(profiles, (p) => p.rank.map((x) => -x));
        if (best.length !== 1) refuse('不同核素特性基团的主后缀优先次序暂不支持');
        part = buildPart(ctx, { mode: 'parent', atoms: all, P, carbo: part.carbo, top: true, only: new Set([best[0].g.c ?? best[0].g.owned[0]]) });
      }
    }
    if (opts.part) opts.part(part);
    if (opts.withAssignments) ctx.assignmentPart=part;
    name = render(ctx, part, lang);
    if (P === 'halide' || P === 'shalide') {
      const xs = (P === 'halide' ? ctx.grp.halide.map((g) => g.x) : ctx.grp.shalide.map((g) => g.x)).map((x) => ctx.el(x));
      if (new Set(xs).size > 1) refuse('含不同卤素的多酰卤，当前命名规则暂不支持');
      // P-65.5.1 counts the groups expressed by the parent suffix.
      // A chlorosulfonyl or carbonochloridoyl prefix already names its X.
      const n = opts.formerHalideCount ? xs.length : part.info.pg;
      // (丙二酰二氯: the Chinese for several acyl halides of one parent is noted)
      if (lang === 'zh' && n > 1) ctx.zv.add(ZV.acid);
      name += lang === 'zh' ? zhMult(n) + HALO[xs[0]][1] : ' ' + enMult(n) + HALO[xs[0]][2];
    }
    // (retained names of alkoxides: methoxide … tert-butoxide, P-63.8)
    if (lang === 'en' && P === 'olate') name = { methanolate: 'methoxide', ethanolate: 'ethoxide', 'propan-1-olate': 'propoxide', 'butan-1-olate': 'butoxide', '2-methylpropan-2-olate': 'tert-butoxide' }[name] || name;
  }
  // Chinese oximes: the carbonyl compound + 肟 (CCS 2017: 戊-3-酮肟)
  if (lang === 'zh' && P === 'imine' && !opts.inner && !opts.force) {
    const ox = zhOxime(G, ctx);
    if (ox) { name = ox.name; ctx.zv = ox.zv; delete ctx.assignmentPart; }
  }
  if (P && (ANION.has(P) || ['aminium', 'iminium', 'ium'].includes(P))) ctx.zv.add(ZV.ion);
  if(P==='sfaacid'&&ctx.grp.sfaacid[0].ionic)return {name,zv:ctx.zv,anion:true,P,ctx};
  if(P==='sulfate'&&ctx.grp.sulfate[0].ionic)
    return {name,zv:ctx.zv,anion:true,P,ctx,...(lang==='zh'?{zhSalt:{prefix:'硫酸',suffix:name.slice(2)}}:{})};
  return { name, zv: ctx.zv, anion: !!P && ANION.has(P), P, ctx, boundedCompositeIon: ctx.rings.some(r=>r.twoFused)&&G.at.some(a=>a.charge) };
}

// N⁺=C–N (in one ring, N single-bonded): the same cation with the double
// bond and the charge on the other N, or null
function amidiniumAlternative(G) {
  const at = G.at;
  const ord = (i, j) => at[i].nb.find((x) => x.to === j)?.o || 0;
  for (let n1 = 0; n1 < at.length; n1++) {
    const A = at[n1];
    if (A.el !== 'N' || A.charge !== 1) continue;
    const dC = A.nb.filter((x) => x.o === 2 && at[x.to].el === 'C');
    if (dC.length !== 1) continue;
    const c = dC[0].to;
    for (const y of at[c].nb) {
      const n2 = y.to;
      if (n2 === n1 || y.o !== 1 || at[n2].el !== 'N' || at[n2].charge || at[n2].nb.some((z) => z.o !== 1)) continue;
      if (at[n2].nb.length + at[n2].h !== 3) continue;
      // (the two N in one ring: not an exocyclic amino group)
      const ringPath = (() => { const seen = new Set([c]); const st = [n1]; seen.add(n1); while (st.length) { const i = st.pop(); for (const x of at[i].nb) { if (x.to === n2 && i !== c) return true; if (!seen.has(x.to)) { seen.add(x.to); st.push(x.to); } } } return false; })();
      if (!ringPath) continue;
      const B = { ...G, at: at.map((a) => ({ ...a, nb: a.nb.map((x) => ({ ...x })) })) };
      const set = (i, j, o) => { B.at[i].nb.find((x) => x.to === j).o = o; B.at[j].nb.find((x) => x.to === i).o = o; };
      set(n1, c, 1); set(c, n2, 2);
      B.at[n1].charge = 0; B.at[n2].charge = 1;
      if (ord(n1, c) !== 2) return null;
      return B;
    }
  }
  return null;
}

// A quaternary ammonium ion in Chinese: the four groups on 铵 (四甲基铵,
// 苄基(三甲基)铵 – CCS 2017 pp. 185, 264); an N⁺ with hydrogen keeps the
// amine name with 铵 (甲铵, N-甲基苯铵)
function zhQuaternary(ctx) {
  if (ctx.grp.aminium.length !== 1) return null;
  const N = ctx.grp.aminium[0];
  if (ctx.at[N].h) return null;
  const subs = ctx.at[N].nb.map((x) => nameSub(ctx, x.to, N, 1));
  const m = mononuclear(subs);
  if (m.zh == null) throw new Refusal(m.zhWhy || '中文写法', true);
  checkStereo(ctx, uni(...subs));
  for (const z of subs.flatMap((x) => x.zv || [])) ctx.zv.add(z);
  return m.zh + '铵';
}

// a copy of a structure without some atoms (and with changed charges)
function withoutAtoms(G, drop, charge = new Map(), capturedIsotopes = new Set()) {
  const idx = new Map();
  const at = [];
  for (const i of drop) if ((G.at[i].iso && !capturedIsotopes.has(i)) || Object.keys(G.at[i].hiso || {}).length) refuse('移除的原子含无法保留的核素信息');
  G.at.forEach((a, i) => { if (!drop.has(i)) { idx.set(i, at.length); at.push({ ...a, charge: charge.has(i) ? charge.get(i) : a.charge, hiso: { ...a.hiso }, nb: [] }); } });
  G.at.forEach((a, i) => { if (!drop.has(i)) for (const x of a.nb) if (!drop.has(x.to)) at[idx.get(i)].nb.push({ to: idx.get(x.to), o: x.o }); });
  const cipA = new Map([...G.cipA].filter(([i]) => idx.has(i)).map(([i, d]) => [idx.get(i), d]));
  const cipB = new Map();
  for (const [k, d] of G.cipB) { const i = Math.floor(k / 4096), j = k % 4096; if (idx.has(i) && idx.has(j)) cipB.set(bk(idx.get(i), idx.get(j)), d); }
  return { G2: { at, cipA, cipB, units: G.units }, idx };
}

// N-oxides: an N⁺ with an O⁻ that has no other bond (not a nitro group):
// amine and imine oxides, heteroarene N-oxides, azoxy compounds (P-62.5,
// P-74.2; ranked with the zwitterions, before acids)
function findNOxides(G) {
  const at = G.at;
  const out = [];
  at.forEach((a, i) => {
    if (a.el !== 'O' || a.charge !== -1 || a.h || a.nb.length !== 1 || a.nb[0].o !== 1) return;
    const N = a.nb[0].to;
    if (at[N].el !== 'N' || at[N].charge !== 1) return;
    if (at[N].nb.some(x=>x.o===3&&at[x.to].el==='C'))return; // nitrile oxide
    const otherO=at[N].nb.filter(x=>x.to!==i&&at[x.to].el==='O');
    if(otherO.length){
      // In an isoxazole or furazan N-oxide, the second oxygen is
      // a divalent *ring* atom. Keep it in the parent. Exclude nitro,
      // aci-nitro, nitrates and open-chain O-alkyl derivatives.
      const o=at[otherO[0].to];
      if(otherO.length!==1||otherO[0].o!==1||o.charge||o.h||o.nb.length!==2||
          o.nb.some(x=>x.o!==1)||at[N].nb.length!==3||at[N].h||
          !at[N].nb.some(x=>x.o===2&&['C','N'].includes(at[x.to].el)))return;
      const ring=findRingSystems(at).ringNb[N];
      if(!ring.includes(otherO[0].to))return;
    }
    out.push({ o: i, n: N });
  });
  return out.length ? out : null;
}
function nameNOxide(G, ox, lang, formerGroupSites = false) {
  const drop = new Set(ox.map((x) => x.o));
  const labelled = ox.filter((x) => G.at[x.o].iso);
  if (labelled.length && ox.length !== 1) refuse('多个氮氧化物的不同核素位置暂不支持');
  const oid = labelled.length ? '(' + sup(G.at[labelled[0].o].iso) + 'O)' : '';
  // This is an explicit owned descriptor for the oxide O, not an isotope
  // silently discarded while perceiving the neutral amine/ring parent.
  const { G2, idx } = withoutAtoms(G, drop, new Map(ox.map((x) => [x.n, 0])), new Set(labelled.map((x) => x.o)));
  const Ns = ox.map((x) => idx.get(x.n));
  // what kind: from the neutral structure
  const probe = perceive(G2);
  const kinds = Ns.map((N) => (probe.ringSet.has(N) ? 'ring' : probe.hydN.has(N) ? 'azoxy' : probe.grp.imine.some((g) => g.n === N) ? 'imine' : probe.grp.amine.includes(N) ? 'amine' : null));
  if (kinds.some((k) => k == null) || new Set(kinds).size > 1) refuse('含无法识别或多种类型的 N-氧化物，当前命名规则暂不支持');
  if (ANION.has(probe.P)) refuse('含 N-氧化物的负离子，当前命名规则暂不支持');
  const kind = kinds[0];
  const zv = new Set([ZV.ion]);
  if (kind === 'amine' || kind === 'imine') {
    // (one amine or imine oxide: … N-oxide, P-62.5; CCS 2017 p. 184: 三甲胺
    // 氧化物 – the class name 氧化物 after the amine)
    if (Ns.length > 1) refuse('含多个胺氧化物，当前命名规则暂不支持');
    const r = nameGraph(G2, lang, { force: { P: kind, keep: kind === 'amine' ? (n) => n === Ns[0] : (g) => g.n === Ns[0] } });
    for (const z of r.zv) zv.add(z);
    return { name: lang === 'zh' ? r.name + oid + '氧化物' : r.name + ' N-' + oid + 'oxide', zv, anion: false, P: 'noxide' };
  }
  // ring N-oxides (pyridine 1-oxide, pyrazine 1,4-dioxide; 吡啶 1-氧化物) and
  // azoxy compounds (diphenyldiazene oxide, 1-(4-methylphenyl)-2-phenyl-
  // diazene 2-oxide; 二苯基乙氮烯氧化物, …乙氮烯-2-氧化物)
  let part = null;
  const r = nameGraph(G2, lang, { formerGroupSites, force: { P: 'noxide', atoms: Ns }, part: (p) => {
    part = p;
    if (kind === 'azoxy') {
      // (which N carries the O: cited unless both N carry the same group)
      const sides = p.info.U.atoms.map((a) => p.prefixes.filter((x) => x.loc === p.v.pos.get(a)).map((x) => x.name.en).sort().join('|'));
      if (sides[0] !== sides[1]) p.cite = true;
    }
  } });
  for (const z of r.zv) zv.add(z);
  const locs = Ns.map((N) => part.v.pos.get(N)).sort((a, b) => a - b);
  if (!locs.every(Number.isInteger)) refuse('N-氧化物的位次带字母，当前命名规则暂不支持');
  const n = locs.length;
  if (kind === 'azoxy') {
    const sym = !part.cite;
    if (lang === 'zh') return { name: r.name + (sym ? '' : '-' + J(locs) + '-') + oid + '氧化物', zv, anion: false, P: 'noxide' };
    return { name: r.name + ' ' + (sym ? '' : J(locs) + '-') + oid + 'oxide', zv, anion: false, P: 'noxide' };
  }
  if (lang === 'zh') return { name: `${r.name} ${J(locs)}-${n > 1 ? zhMult(n) : ''}${oid}氧化物`, zv, anion: false, P: 'noxide' };
  return { name: `${r.name} ${J(locs)}-${n > 1 ? enMult(n) : ''}${oid}oxide`, zv, anion: false, P: 'noxide' };
}

// ---------------------------------------------------------------- salts
// Simple inorganic ions of salts (P-77; Chinese as in inorganic chemistry:
// 氯化甲铵, 硫酸氢钠, 四氟硼酸…). Formula/charge only select a candidate;
// its complete graph must match an explicitly supported electronic form.
const INORGANIC = [
  // [formula key, charge, en, zh, zh style: 'ate' (acid name before the
  // cation: 硫酸钠) or 'ide' (…化 before it: 氯化钠); cations: zh]
  ['Li', 1, 'lithium', '锂'], ['Na', 1, 'sodium', '钠'], ['K', 1, 'potassium', '钾'], ['Rb', 1, 'rubidium', '铷'], ['Cs', 1, 'caesium', '铯'],
  ['Mg', 2, 'magnesium', '镁'], ['Ca', 2, 'calcium', '钙'], ['Sr', 2, 'strontium', '锶'], ['Ba', 2, 'barium', '钡'], ['Zn', 2, 'zinc', '锌'],
  ['Al', 3, 'aluminium', '铝'], ['Ag', 1, 'silver', '银'], ['NH4', 1, 'ammonium', '铵'],
  ['F', -1, 'fluoride', '氟', 'ide'], ['Cl', -1, 'chloride', '氯', 'ide'], ['Br', -1, 'bromide', '溴', 'ide'], ['I', -1, 'iodide', '碘', 'ide'],
  ['OH', -1, 'hydroxide', '氢氧', 'ide'], ['CN', -1, 'cyanide', '氰', 'ide'], ['N3', -1, 'azide', '叠氮', 'ide'],
  ['O4S', -2, 'sulfate', '硫酸', 'ate'], ['HO4S', -1, 'hydrogen sulfate', '硫酸氢', 'ate'], ['NO3', -1, 'nitrate', '硝酸', 'ate'],
  ['ClO4', -1, 'perchlorate', '高氯酸', 'ate'], ['BF4', -1, 'tetrafluoroborate', '四氟硼酸', 'ate'], ['F6P', -1, 'hexafluorophosphate', '六氟磷酸', 'ate'],
  ['CO3', -2, 'carbonate', '碳酸', 'ate'], ['CHO3', -1, 'hydrogen carbonate', '碳酸氢', 'ate'], ['O4P', -3, 'phosphate', '磷酸', 'ate'],
  ['HO4P', -2, 'hydrogen phosphate', '磷酸氢', 'ate'], ['H2O4P', -1, 'dihydrogen phosphate', '磷酸二氢', 'ate'], ['CNS', -1, 'thiocyanate', '硫氰酸', 'ate'],
];
function formulaKey(G) {
  const cnt = new Map();
  let h = 0, q = 0;
  for (const a of G.at) { cnt.set(a.el, (cnt.get(a.el) || 0) + 1); h += a.h; q += a.charge; }
  if (h) cnt.set('H', (cnt.get('H') || 0) + h);
  // (Hill order: C, H first when there is carbon; else alphabetical)
  const els = [...cnt.keys()].sort((a, b) => (cnt.has('C') ? (a === 'C' ? -1 : b === 'C' ? 1 : a === 'H' ? -1 : b === 'H' ? 1 : 0) : 0) || a.localeCompare(b));
  return { key: els.map((e) => e + (cnt.get(e) > 1 ? cnt.get(e) : '')).join(''), charge: q };
}
// Atoms: [element, hydrogen count, formal charge]; bonds: [a, b, order].
// Hydrogens were attached to their actual heavy atoms by readInput. Templates
// omit isotopes only so that a matched labelled ion can be explicitly refused,
// rather than silently receiving its unlabelled name.
const ionGraph = (atoms, bonds = []) => ({ atoms, bonds });
const ionStar = (centre, leaves) => ionGraph([centre, ...leaves.map((a) => a.slice(0, 3))], leaves.map((a, i) => [0, i + 1, a[3]]));
const INORGANIC_GRAPHS = new Map();
for (const [key, charge] of INORGANIC) {
  if (/^[A-Z][a-z]?$/.test(key)) INORGANIC_GRAPHS.set(key, [ionGraph([[key, 0, charge]])]);
}
INORGANIC_GRAPHS.set('NH4', [ionGraph([['N', 4, 1]])]);
INORGANIC_GRAPHS.set('OH', [ionGraph([['O', 1, -1]])]);
INORGANIC_GRAPHS.set('CN', [ionGraph([['C', 0, -1], ['N', 0, 0]], [[0, 1, 3]])]);
INORGANIC_GRAPHS.set('N3', [
  ionGraph([['N', 0, -1], ['N', 0, 1], ['N', 0, -1]], [[0, 1, 2], [1, 2, 2]]),
  ionGraph([['N', 0, -2], ['N', 0, 1], ['N', 0, 0]], [[0, 1, 1], [1, 2, 3]]),
]);
INORGANIC_GRAPHS.set('CNS', [
  ionGraph([['S', 0, -1], ['C', 0, 0], ['N', 0, 0]], [[0, 1, 1], [1, 2, 3]]),
  ionGraph([['S', 0, 0], ['C', 0, 0], ['N', 0, -1]], [[0, 1, 2], [1, 2, 2]]),
]);
INORGANIC_GRAPHS.set('BF4', [ionStar(['B', 0, -1], Array.from({ length: 4 }, () => ['F', 0, 0, 1]))]);
INORGANIC_GRAPHS.set('F6P', [ionStar(['P', 0, -1], Array.from({ length: 6 }, () => ['F', 0, 0, 1]))]);
// Only these star connectivities and electronic forms are equivalent here.
// Changing which equivalent terminal oxygen carries a double bond or charge
// is accepted. Oxygen-oxygen bonds and hydrogen on the centre are not.
for (const [key, el, count, hydrogens, doubles, centreCharge] of [
  ['NO3', 'N', 3, 0, [1], 2],
  ['CO3', 'C', 3, 0, [1], 1], ['CHO3', 'C', 3, 1, [1], 1],
  ['O4S', 'S', 4, 0, [0, 1, 2], 2], ['HO4S', 'S', 4, 1, [0, 1, 2], 2],
  ['O4P', 'P', 4, 0, [0, 1], 1], ['HO4P', 'P', 4, 1, [0, 1], 1], ['H2O4P', 'P', 4, 2, [0, 1], 1],
  ['ClO4', 'Cl', 4, 0, [0, 1, 2, 3], 3],
]) {
  INORGANIC_GRAPHS.set(key, doubles.map((d) => ionStar([el, 0, centreCharge - d], [
    ...Array.from({ length: hydrogens }, () => ['O', 1, 0, 1]),
    ...Array.from({ length: d }, () => ['O', 0, 0, 2]),
    ...Array.from({ length: count - hydrogens - d }, () => ['O', 0, -1, 1]),
  ])));
}
function matchesIonGraph(G, T) {
  if (G.at.length !== T.atoms.length) return false;
  const n = T.atoms.length;
  const edges = Array.from({ length: n }, () => new Map());
  for (const [a, b, o] of T.bonds) { edges[a].set(b, o); edges[b].set(a, o); }
  // Reject duplicate bonds too: a template edge is one actual bond.
  if (G.at.reduce((s, a) => s + a.nb.length, 0) !== 2 * T.bonds.length) return false;
  const candidates = T.atoms.map(([el, h, q], i) => G.at.map((a, j) =>
    a.el === el && a.h === h && a.charge === q && a.nb.length === edges[i].size ? j : -1).filter((j) => j >= 0));
  if (candidates.some((c) => !c.length)) return false;
  const order = [...Array(n).keys()].sort((a, b) => candidates[a].length - candidates[b].length);
  const map = new Map(), used = new Set();
  const search = (depth) => {
    if (depth === n) return true;
    const i = order[depth];
    for (const j of candidates[i]) {
      if (used.has(j)) continue;
      if ([...map].some(([a, b]) => (edges[i].get(a) || 0) !== (G.at[j].nb.find((x) => x.to === b)?.o || 0))) continue;
      map.set(i, j); used.add(j);
      if (search(depth + 1)) return true;
      map.delete(i); used.delete(j);
    }
    return false;
  };
  return search(0);
}
function inorganicIon(G, legacyCheck = false) {
  if (!legacyCheck) {
    const complex = dativeComplex(G, refuse) || halometalate(G, refuse);
    if (complex) return complex;
  }
  const { key, charge } = formulaKey(G);
  const k2 = key.replace(/^H(\d*)N$/, 'NH$1').replace(/^HO$/, 'OH');
  const row = INORGANIC.find((r) => (r[0] === key || r[0] === k2) && r[1] === charge);
  if (!row) return !legacyCheck ? additionalSpecies(G,true) : null;
  const graphMatches = (INORGANIC_GRAPHS.get(row[0]) || []).some((t) => matchesIonGraph(G, t));
  const labelled = G.at.some((a) => a.iso || Object.keys(a.hiso || {}).length);
  if (!legacyCheck) {
    if (!graphMatches) refuse('无机组分的连接、键级、电荷或氢位置暂不支持');
    if (G.cipA.size || G.cipB.size) refuse('暂不支持无机组分的立体描述');
  }
  // This flag is used only to identify an exact bad automatic name made by
  // the old formula lookup. It never enables unchecked name generation.
  const isotope = legacyCheck ? { en:row[2],zh:row[3] }
    : inorganicIsotopeInfo(G,{key:row[0],en:row[2],zh:row[3]},refuse);
  return { ...isotope, simpleIonName: row[2], style: row[4] || null, charge: row[1], inorganic: true, legacyUnsafe: !graphMatches || labelled };
}

// The new-document preview and the offline reader must identify
// declared solvents by their graph, even for a grouped chiral host.
function solventTerm(graph, terms) {
  return terms.find(t => solventMatches(graph, SOLVENTS.get(t.solvent), matchesIonGraph));
}
export function solventForComponent(input, terms) {
  try { return solventTerm(readInput(input, true), terms); }
  catch { return; }
}

function nameSolvate({ components, solvate }, lang, opts) {
  const declaration = parseSolvate(solvate);
  if (!declaration || components.length < 2 || components.length > MAX_SOLVATE_COMPONENTS) refuse('溶剂合物的声明或组分数无效');
  const { hosts: unitCount, solvents } = declaration;
  const counts = new Map(solvents.map(t => [t.solvent, 0]));
  const hostSpecies = [];
  for (const component of components) {
    const graph = readInput(component, true);
    const term = solventTerm(graph, solvents);
    if (term) {
      if (component.squarePlanar) refuse('溶剂组分不能携带金属顺反声明');
      counts.set(term.solvent, counts.get(term.solvent) + 1);
      continue;
    }
    if (unitCount > 1 && (component.relativeConfiguration || graph.unknownStereo || component.bonds?.some(b => b.order > 3)))
      refuse('分数溶剂比暂不支持相对构型、未定立体标记或配位键主体');
    const same = unitCount > 1 && hostSpecies.find(s => sameSolvateSpecies(s.graph, graph, bk));
    if (same) same.count++;
    else hostSpecies.push({ component, graph, count: 1 });
  }
  if (!hostSpecies.length || solvents.some(t => counts.get(t.solvent) !== t.count) ||
      hostSpecies.some(s => s.count % unitCount)) refuse('声明的比例与实际画出的主体或溶剂个数不符');
  if(solvents.length===1&&solvents[0].solvent==='water'){
    const {count}=solvents[0];
    if(unitCount===1&&(count===3||count===8)&&hydratedSodiumTetraborate(hostSpecies)){
      const zh=count===8?'十':'五',en=count===8?'deca':'penta';
      return {name:lang==='zh'?'四硼酸钠'+zh+'水合物':'sodium tetraborate '+en+'hydrate',zv:new Set()};
    }
  }
  const hosts = hostSpecies.flatMap(s => Array(s.count / unitCount).fill(s.component));
  let host;
  if (hosts.length === 1) {
    const graph = readInput(hosts[0], true);
    if (graph.at.reduce((sum, a) => sum + a.charge, 0) !== 0) refuse('溶剂合物主体的净电荷须为零');
    host = renderStructure(hosts[0], lang, true, opts);
    if (!host.ok) refuse(host.reason);
  } else host = nameRecord(hosts, lang, false, false, { ...opts, singleFormulaUnit: true });
  const { solvent, count } = solvents[0];
  if (solvents.length === 1 && solvent === 'water' && (unitCount === 1 || unitCount === 2 && count === 1)) {
    if (unitCount === 2) return { name: host.name + (lang === 'zh' ? '半水合物' : ' hemihydrate'), zv: host.zv };
    const prefix = count === 1 ? 'mono' : enMult(count);
    return { name: lang === 'zh' ? host.name + zhNum(count) + '水合物' : host.name + ' ' + prefix + 'hydrate', zv: host.zv };
  }
  const ratio = [unitCount, ...solvents.map(t => t.count)].join('/');
  const labels = solvents.map(t => lang === 'zh' ? SOLVENTS.get(t.solvent).zh : SOLVENTS.get(t.solvent).en || t.solvent);
  const name = solvents.length === 1 ? (lang === 'zh' ? host.name + '·' + labels[0] + '溶剂合物(' + ratio + ')' :
    host.name + ' ' + labels[0] + ' solvate (' + ratio + ')') :
    [host.name, ...labels].join(lang === 'zh' ? '·' : '—') + (lang === 'zh' ? '(' : ' (') + ratio + ')';
  return { name, zv: host.zv };
}

// For the interactive declaration editor. Only complete, drawn solvent
// molecules can be offered; the user still decides their role in the record.
export function solventInComponent(input) {
  if (!input || input.atoms?.length > 25 || input.squarePlanar || input.relativeConfiguration) return null;
  try {
    const g = readInput(input);
    for (const [key,entry] of SOLVENTS) if (solventMatches(g,entry,matchesIonGraph)) return key;
  } catch (e) {
    if (!(e instanceof Refusal || e instanceof ChemicalInformationError)) throw e;
  }
  return null;
}

// A record of several structures (a salt; P-77, CCS 2017 6.2.6, 6.5.4.1):
// cations, then anions, each with the multiplying prefix of its count –
// sodium acetate, calcium diacetate, disodium butanedioate, bis(methan-
// aminium) sulfate, 1-ethyl-3-methyl-1H-imidazol-3-ium tetrafluoroborate; a
// neutral base with HCl, HBr, HI or HF: … hydrochloride. Chinese: 乙酸钠,
// 二乙酸钙, 丁二酸二钠, 丁二酸钾钠, 氯化甲铵, 溴化-N-甲基苯铵, … 盐酸盐(1/1).
// The components are kept as given: charges, hydrogens, stoichiometry.
function nameRecord(comps, lang, legacyCheck = false, legacySortOnly = false, opts = {}) {
  if (comps.length < 2) refuse('多组分记录至少要有两个结构');
  if (comps.length > 12) refuse('组分过多：最多命名 12 个组分');
  const zv = new Set([ZV.ion]);
  let legacyUnsafe = false;
  const items = comps.map((c) => {
    if (c.relativeConfiguration) refuse('暂不支持含相对立体组分的盐');
    const hasRadical = !legacyCheck && c.atoms?.some(a => a.rad);
    const G = readInput(c, hasRadical);
    if (c.squarePlanar != null && !c.bonds?.some(b=>b.order === 9))
      refuse('配合物几何声明须归属于具有配位键的金属组分');
    if (hasRadical && !c.bonds?.some(b => b.order === 9)) {
      const charge = G.at.reduce((n,a) => n + a.charge,0);
      if (!charge) refuse('中性自由基不能作为盐的反离子');
      const result = nameStructure(c,lang,true);
      const english = lang === 'en' ? result : nameStructure(c,'en',true);
      if (!result.ok || !english.ok) refuse(result.reason || english.reason);
      for (const z of result.zv) zv.add(z);
      return {charge, en:english.name, zh:result.name, organic:true, radicalIon:true, key:'r:'+english.name};
    }
    // (an isotopically modified inorganic ion or acid: not in the table)
    const labelledInorganic = !G.at.some((x) => x.el === 'C') && G.at.some((x) => x.iso || Object.keys(x.hiso || {}).length);
    if (legacyCheck && labelledInorganic) refuse('暂不支持同位素标记的无机组分');
    const inorg = inorganicIon(G, legacyCheck);
    if (inorg) { legacyUnsafe ||= inorg.legacyUnsafe; return { ...inorg, key: 'i:' + (inorg.isotopeKey || inorg.en) }; }
    // Isotopic HX/water or an unknown inorganic graph must not fall through
    // to the old unlabelled adduct path after the recognized-ion check.
    if (labelledInorganic) refuse('暂不支持该同位素无机组分');
    const q = G.at.reduce((t, a) => t + a.charge, 0);
    if (q === 0 && G.at.length === 1 && HALO[G.at[0].el] && G.at[0].h === 1) return { hx: G.at[0].el, charge: 0, key: 'hx:' + G.at[0].el };
    if (q === 0 && G.at.length === 1 && G.at[0].el === 'O' && G.at[0].h === 2) refuse('记录含水分子。命名水合物需要给出完整主体及结晶水的计量声明');
    if (!G.at.some((a) => a.el === 'C')) refuse('当前规则尚未覆盖记录中的一种无机组分');
    // The coefficient of two phenylmethanolate ions must not become
    // the di- of a single diphenylmethanolate ion. Use the structured
    // prefixes to distinguish substitution from a simple retained stem.
    let prefixedAnion=false;
    const saltOpts = { ...opts, saltComponent: true, part(p) {
      if(q<0&&!legacyCheck&&!legacySortOnly&&!opts.oldIonGrouping)
        prefixedAnion=!!(p.prefixes?.length||p.nprefixes?.length);
      opts.part?.(p);
    }};
    const r = nameGraph(G, lang, saltOpts);
    for (const z of r.zv) zv.add(z);
    if (lang === 'zh' && r.zhSaltUnsupported) throw new Refusal('该有机离子的中文盐名暂不支持', true);
    // Chinese component order is based on the English component names,
    // not locale ordering of the rendered Chinese characters (CCS 6.5.4).
    const orderName = !legacyCheck && lang === 'zh' ? nameGraph(G, 'en', saltOpts).name : r.name;
    // (a zwitterion has no net charge but is not a counter-ion)
    // With R–X(H) groups, a bare leading "di" would also name a
    // second substituent on X. Scope the multiplier to the whole ion.
    if(q<0&&(r.P==='boranuide'||/(?:borinate|boronate|phosphinate|arsinate)$/.test(orderName))&&
       !legacyCheck&&!legacySortOnly&&!opts.oldIonGrouping)prefixedAnion=true;
    // Retain the hydrogen in a substituted borohydride. Otherwise
    // 甲基硼酸 would be read as a salt containing B–O bonds.
    const hydride=lang==='zh'&&r.P==='boranuide'&&!legacyCheck&&!legacySortOnly&&!opts.oldBoronSalt&&!opts.oldIonGrouping&&
      G.at.some(x=>x.el==='B'&&x.charge===-1&&x.h>0&&x.nb.length>0);
    return { prefixedAnion, en: orderName, zh: r.zhAnionSalt || (hydride?r.name.replace(/硼酸$/,'硼氢化'):r.name), zhSalt: r.zhSalt || null, zhCationSalt: r.zhCationSalt || null, zhSaltUnsupported: !!r.zhSaltUnsupported, boundedCompositeIon: !!r.boundedCompositeIon, diimine: r.P === 'methanediimine', hxSites: q === 0 ? hydrohalideSites(G.at) : 0, charge: q, organic: true, anion: r.anion, key: 'o:' + orderName };
  });
  const total = items.reduce((t, x) => t + x.charge, 0);
  if (total !== 0) refuse('各组分的电荷之和不为零，无法作为一个盐命名');
  // count identical components
  const byKey = new Map();
  for (const x of items) { if (!byKey.has(x.key)) byKey.set(x.key, { ...x, n: 0 }); byKey.get(x.key).n++; }
  const species = [...byKey.values()];
  if (opts.singleFormulaUnit && species.some(x => x.n > 1)) {
    const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
    if (species.reduce((n, x) => gcd(n, x.n), 0) > 1) refuse('请按一个最简盐化学式单元填写溶剂个数；暂不支持分数溶剂比');
  }
  const hx = species.filter((x) => x.hx);
  const neutral = species.filter((x) => !x.hx && x.charge === 0);
  if (hx.length) {
    if (neutral.some((x) => x.diimine)) refuse('碳二亚胺与中性卤化氢并列不能确定侧链胺的质子化位置');
    // a base with a hydrogen halide: … hydrochloride (P-77.1.3 (3)); 盐酸盐(1/1) (CCS 2017 p. 185)
    if (hx.length > 1 || neutral.length !== 1 || species.some((x) => x.charge)) refuse('含多种中性组分或酸与离子共存的记录，当前命名规则暂不支持');
    const b = neutral[0], h = hx[0];
    if (b.n !== 1) refuse('碱与氢卤酸之比不是 1 : n，当前命名规则暂不支持');
    if (!legacyCheck && !opts.legacyHydrohalide) {
      if (!b.hxSites) refuse('未识别到可成盐的碱性氮。请核对结构，或明确标出离子和电荷');
      if (h.n > b.hxSites) refuse('卤化氢的数量超过可识别的碱性位点数。请核对成盐比例');
    }
    const word = { F: ['hydrofluoride', '氢氟酸盐'], Cl: ['hydrochloride', '盐酸盐'], Br: ['hydrobromide', '氢溴酸盐'], I: ['hydroiodide', '氢碘酸盐'] }[h.hx];
    if (lang === 'zh') return { name: `${b.zh}${word[1]}(${b.n}/${h.n})`, zv };
    return { name: `${b.en} ${h.n > 1 ? enMult(h.n) : ''}${word[0]}`, zv };
  }
  if (neutral.length) refuse('记录同时含有中性分子和离子。请核对各组分及溶剂合物或共晶的计量声明');
  // Keep the historical reconstruction exact; modern composition order
  // ignores isotope descriptors and locants in the primary alphabetic key.
  const componentOrder = legacyCheck || legacySortOnly ? (a, b) => a.en.localeCompare(b.en) : alphaCmp;
  const cations = species.filter((x) => x.charge > 0).sort(componentOrder);
  const anions = species.filter((x) => x.charge < 0).sort(componentOrder);
  const gcd = (x,y)=>y===0 ? x : gcd(y,x%y);
  if (species.some(x => x.radicalIon)) {
    const [cation] = cations, [anion] = anions;
    const counter = cation?.radicalIon ? anion : cation;
    if (species.length !== 2 || !counter?.simpleIonName)
      refuse('自由基离子盐需有一种已核对的无机反离子与明确配比');
    const ionZh = x => {
      if (x.radicalIon) return x.zh;
      const usesRoot = x.style === 'ate' || ['hydroxide','cyanide','azide'].includes(x.simpleIonName);
      if(x.simpleIonName==='tricyanomethanide')return x.zh+'负离子';
      return x.zh + (usesRoot ? '根离子' : '离子');
    };
    let a = cation.n, b = anion.n;
    while (b) [a,b] = [b,a % b];
    const ratio = '(' + cation.n / a + '/' + anion.n / a + ')';
    const name = lang === 'en' ? cation.en + '—' + anion.en + ' ' + ratio : ionZh(cation) + '·' + ionZh(anion) + ratio;
    return {name,zv,legacyUnsafe};
  }
  if (cations.some(x=>x.stock)) {
    const [c] = cations, [a] = anions;
    // In a metal salt of a partial borate ester, name and count the
    // whole anion. A Stock descriptor identifies charge, not the number of B centres.
    if (cations.length===1&&anions.length===1&&/(?<!次)硼酸氢?$/.test(a.zhSalt?.prefix||'')&&
        / (?:(?:hydrogen )?borate|\S+boronate)$/.test(a.en)&&!a.isotope&&!a.radicalIon&&
        c.n<=2&&a.n<=4&&gcd(c.n,a.n)===1){
      const en=(c.n===1?'':enMult(c.n))+c.en+' '+(a.n===1?a.en:enBis(a.n)+enclose(a.en));
      const zh=a.n===1?a.zhSalt.prefix+zhMult(c.n)+c.zh+a.zhSalt.suffix:
        repeatedIons[a.n]+enclose(a.zh+'根')+zhMult(c.n)+c.zh;
      return {name:lang==='en'?en:zh,zv,legacyUnsafe};
    }
    if (cations.length!==1 || anions.length!==1 || a.radicalIon || a.zhSalt || a.boundedCompositeIon ||
        a.halometalate || a.cyanidometalate || a.isotope || a.dativeComplex) {
      refuse('该金属盐须含一种金属阳离子和一种可识别的阴离子');
    }
    if (gcd(c.n,a.n)!==1) refuse('金属盐请按最简整数比绘制');
    const name = lang==='en' ? c.en+' '+a.en : a.zh+(a.style==='ide'?'化':'')+c.zh;
    return {name,zv,legacyUnsafe};
  }
  if (cations.some(x => x.dativeComplex)) {
    if (cations.length !== 1 || anions.length !== 1 || !anions[0].inorganic ||
        gcd(cations[0].n,anions[0].n)!==1) refuse('请使用一种无机反离子，并按最简整数比绘制配阳离子盐');
    if (lang === 'zh') {
      const a = anions[0];
      return { name: a.zh + (a.style === 'ide' ? '化' : '') + cations[0].zh, zv, legacyUnsafe };
    }
  }
  if (!cations.length || !anions.length) refuse('无法识别的盐组成');
  if (cations.some((x) => x.diimine) && (cations.length !== 1 || anions.length !== 1 ||
      !anions[0].inorganic || anions[0].n !== 1))
    refuse('碳二亚胺盐暂支持单一种类的无机反离子及最简配平比');
  if (anions.some(x => x.halometalate || x.cyanidometalate)) {
    const [anion] = anions, [cation] = cations;
    if (anions.length !== 1 || cations.length !== 1 || gcd(anion.n,cation.n)!==1)
      refuse('请使用一种配阴离子和一种反离子，并按最简整数比绘制');
    // In conventional Chinese additive salt names the named charged units
    // determine this ratio, e.g. K2[ZnCl4] 四氯合锌(II)酸钾.
    if (lang === 'zh' && cation.inorganic && !cation.isotope)
      return { name: anion.zh + cation.zh, zv, legacyUnsafe };
  }
  if(species.some(x=>x.boundedCompositeIon)&&
     (anions.length!==1||anions[0].n>2||cations.length>2||cations.some(x=>!x.inorganic||!['lithium','sodium','potassium','magnesium','calcium'].some(e=>x.en===e||x.en.endsWith(')'+e)))))
    refuse('该闭环酚氧负离子盐暂支持配平的锂、钠、钾、镁、钙及两种反离子组合');
  // P-16.3.6(a),(e), P-16.5: the number of components must not merge with
  // a component's own hydrogen/di... prefix. The single component's name
  // is unchanged; only repeated compound names take bis(...), tris(...).
  const simple = (x) => x.inorganic
    ? !/[\s([{]/.test(x.en) && !/^(?:di|tri|tetra|penta|hexa|hepta|octa|nona|deca)/.test(x.en)
    : !/[\d([{′]/.test(x.en) && !/ium$/.test(x.en) && !/\s/.test(x.en);
  if (legacyCheck && lang === 'en' && species.some((x) => x.inorganic && x.n > 1 && !simple(x))) legacyUnsafe = true;
  // IUPAC Brief Guide table 4: disulfate/diphosphate name condensed
  // anions; two separate sulfate/phosphate ions take bis(...).
  const simpleForOutput = (x) => legacyCheck && x.inorganic ||
    (simple(x) && !x.prefixedAnion && !(x.inorganic && /^(sulfate|phosphate)$/.test(x.en)));
  const mult = (x) => (x.n === 1 ? x.en : simpleForOutput(x) ? enMult(x.n) + x.en : enBis(x.n) + enclose(x.en));
  if (lang === 'en') return { name: [...cations, ...anions].map(mult).join(' '), zv, legacyUnsafe, cationKinds: cations.length };
  // The Chinese concatenation below has no component delimiter. Isotopologues
  // of the same ion must be distinguished; identical copies were grouped above.
  if (!legacyCheck && species.some(x => x.isotope && x.simpleIonName &&
      species.some(y => x !== y && x.simpleIonName === y.simpleIonName))) {
    if (!opts.legacyIsotopeProof) throw new Refusal('同种无机离子的不同同位素组成需分别列出，暂不能确定其中文盐名写法', true);
    opts.legacyIsotopeProof.affected = true;
  }
  if (!legacyCheck && anions.length===1 && anions[0].en==='sulfate' && anions[0].n===2 &&
      cations.length===2 && cations.every(c=>c.n===1) && cations[0].en==='aluminium' && cations[1].en==='potassium')
    return {name:'硫酸铝钾',zv,legacyUnsafe};
  // Chinese: explicit complete component names, not a net-formula shortcut.
  // The old path is retained solely for exact known-error migration checks.
  if (legacyCheck && anions.length > 1) throw new Refusal('含多种负离子的盐（中文写法），当前规则暂不给中文名', true);
  if (!legacyCheck && (cations.length > 2 || anions.length > 2)) throw new Refusal('中文盐名暂支持至多两种正离子和两种负离子', true);
  const A = anions[0];
  if (legacyCheck && cations.some((x) => x.organic && x.n > 1)) throw new Refusal('两个以上有机正离子的盐（中文写法），当前规则暂不给中文名', true);
  const cz = cations.map((x) => { const name = !legacyCheck && x.zhCationSalt || x.zh; return x.n === 1 ? name : zhMult(x.n)
    + (!legacyCheck && (x.organic || x.isotope || zhNumStart(name) || /[\d([{]/.test(name)) ? enclose(name) : name); }).join('');
  // CCS2017 1.3.5.4/6.2.6: connect a following numeral or Western
  // letter to the preceding Chinese salt portion with a hyphen.
  // Keep the old numeric space only inside exact historical checks.
  const legacyZhNumericSeparator = /^\d/.test(cz) && (legacyCheck || legacySortOnly);
  const sep = /^\d/.test(cz) ? (legacyZhNumericSeparator ? ' ' : '-') : /^[A-Z]/.test(cz) ? '-' : '';
  // A partial ester keeps cations between its acid/hydrogen portion and
  // the organyl-ester portion (CCS 2017 6.5.4, printed p.230).
  if (anions.some((x) => x.zhSalt)) {
    if(anions.length===1&&[2,3].includes(A.n)&&A.charge===-1&&cations.length===1&&
       cations[0].inorganic&&cations[0].n===1&&cations[0].charge===A.n)
      return {name:repeatedIons[A.n]+enclose(A.zh+'根')+cz,zv,legacyUnsafe,legacyZhNumericSeparator};
    if (anions.length !== 1 || A.n !== 1) throw new Refusal('多个偏酯阴离子的中文计量暂不支持', true);
    return { name: A.zhSalt.prefix + sep + cz + A.zhSalt.suffix, zv, legacyUnsafe, legacyZhNumericSeparator };
  }
  const az = anions.map((x) => {
    const name = x.inorganic && x.style === 'ide' ? x.zh + '化' : x.zh;
    if(x.boundedCompositeIon&&x.n===2)return '双('+name+'根)';
    const grouped = x.n > 1 && (x.prefixedAnion || /[\d([{]/.test(name) || zhNumStart(name)) ? enclose(name) : name;
    return zhMult(x.n) + grouped;
  }).join('');
  // CCS 2017 p. 267: the detached carbon anion is 甲基负离子. In
  // the ammonium salt make the ionic reading explicit, since the same
  // unqualified text also reads as a substituted ammonium cation.
  const salt = !legacyCheck && az==='三氰基甲基' && cz==='铵' ? '盐' : '';
  return { name: az + sep + cz + salt, zv, legacyUnsafe, legacyZhNumericSeparator };
}

// A narrowly scoped migration predicate. Reconstruct only the known old salt
// paths, and flag only their exact historical text when the current structure
// demonstrates a formula-lookup or component-multiplier defect. The public
// nameStructure path never uses legacyCheck, and this function returns no name.
export function legacySaltNameIssue(input, lang, text) {
  if (!Array.isArray(input?.components) || input.components.length < 2 || !['en', 'zh'].includes(lang) || typeof text !== 'string') return false;
  try {
    const old = nameRecord(input.components, lang, true);
    return !!old.legacyUnsafe && old.name === text;
  } catch { return false; }
}

// Reproduce the old spelling strictly for an existing automatic name.
// An ordinary text object or a user-edited label does not qualify.
export function legacyIonGroupingIssue(input,lang,text){
  if(!['zh','en'].includes(lang)||!Array.isArray(input?.components)||input.components.length<2)return false;
  try{
    // A substituted borohydride may have had just one counterion.
    // Read the exact former caption with and without grouped multipliers.
    const boron=lang==='zh'&&text.includes('硼酸');
    const matches=boron&&nameRecord(input.components,lang,false,false,{oldBoronSalt:true}).name===text ||
      input.components.length>=3&&nameRecord(input.components,lang,false,false,{oldIonGrouping:true}).name===text;
    return matches&&nameRecord(input.components,lang).name!==text;
  }catch{return false;}
}

export function legacyHydrohalideIssue(input, lang, text) {
  if (!Array.isArray(input?.components) || input.components.length<2 || !['zh','en'].includes(lang)) return false;
  try {
    const old = nameRecord(input.components,lang,false,false,{legacyHydrohalide:true});
    return old.name===text && !nameStructure(input,lang).ok;
  } catch { return false; }
}

// Only a bound automatic name can be expired by identity.js. Reconstruct
// the old text and require proof that one of the two affected rules fired.
export function legacyIsotopeCompositionIssue(input, lang, text) {
  if (!['en','zh'].includes(lang) || typeof text !== 'string') return false;
  const legacyIsotopeProof = { affected:false };
  const old = renderStructure(input,lang,false,{legacyIsotopeProof});
  return legacyIsotopeProof.affected && old.ok && old.name === text && nameStructure(input,lang).name !== text;
}

// Revision-6 English ordering / Chinese numeric salt separator. Full
// modern graph/isotope checks stay enabled; only historical composition
// presentation is reconstructed. Provenance and unchanged automatic
// binding are verified by identity.js, never inferred from ordinary text.
export function legacySaltOrderIssue(input, lang, text) {
  if(!['en','zh'].includes(lang)||!Array.isArray(input?.components)||input.components.length<2||typeof text!=='string')return false;
  try {
    const old=nameRecord(input.components,lang,false,true);
    if(old.name!==text || (lang==='en' ? old.cationKinds<2 : !old.legacyZhNumericSeparator))return false;
    const current=nameRecord(input.components,lang);
    return current.name!==text && (lang==='zh'||current.cationKinds>=2);
  } catch { return false; }
}

// Exact, structure-derived historical formatting only. The caller must also
// prove unchanged automatic provenance/version; ordinary text is never a
// migration candidate. No old graph/isotope/salt checks are re-enabled.
export function legacy128FormattingIssue(input, lang, text) {
  if (!['en', 'zh'].includes(lang) || typeof text !== 'string') return false;
  try {
    const current = nameStructure(input, lang);
    if (!current.ok || current.name === text) return false;
    let old;
    if (Array.isArray(input?.components)) old = nameRecord(input.components, lang, false, false, { legacy128Formatting: true }).name;
    else {
      const r = nameGraph(readInput(input), lang, { legacy128Formatting: true });
      old = lang === 'zh' && r.anion ? (r.P === 'boranuide' ? r.name.replace(/硼酸$/, '硼负离子') : r.name + '根离子') : r.name;
    }
    return completeName(old) === text;
  } catch { return false; }
}

// Reconstruct only the proven revision-8 lost-N-chain acid/ester output.
// Provenance and unchanged binding are checked by identity.js. This helper
// never returns the reconstructed name and is not on the naming output path.
export function legacy129NitrogenIssue(input, lang, text) {
  if (Array.isArray(input?.components) || !['en', 'zh'].includes(lang) || typeof text !== 'string') return false;
  try {
    const G = readInput(input), ctx = perceive(G), P = ctx.P;
    if (!['acid', 'ester'].includes(P) || ctx.grp[P].length !== 1) return false;
    const c = P === 'acid' ? ctx.grp.acid[0] : ctx.grp.ester[0].c;
    const lostN = ctx.at[c].nb.filter(x => x.o === 1 && ctx.hydN.has(x.to) &&
      ['amidineN', 'amidineTerminalN'].includes(ctx.role[x.to]));
    if (lostN.length !== 1 || ctx.at[c].h || ctx.at[c].nb.some(x => ctx.el(x.to) !== 'O' && x.to !== lostN[0].to)) return false;
    const retained = subtree(ctx, c, lostN[0].to);
    if (retained.has(lostN[0].to)) return false;
    const drop = new Set(ctx.at.map((_, i) => i).filter(i => !retained.has(i)));
    // Old stereo/isotope checks would have refused, not emitted a small name.
    if ([...G.cipA.keys()].some(i => drop.has(i)) || [...G.cipB.keys()].some(k => drop.has(Math.floor(k / 4096)) || drop.has(k % 4096))) return false;
    const { G2, idx } = withoutAtoms(G, drop);
    G2.at[idx.get(c)].h = 1; // the old bare acid parent had an implicit H here
    return nameGraph(G2, lang).name === text;
  } catch { return false; }
}

function hydrazideCentres(ctx) {
  const centres = new Map();
  for (const group of ctx.grp.hydrazide) {
    if (!centres.has(group.c)) centres.set(group.c, []);
    centres.get(group.c).push(group);
  }
  return centres;
}

// Reconstruct only the proven revision-9 Chinese lost-N formyl branch.
// The old direction of each shared carbonyl could vary with atom order.
// Perception supports at most two such centres, so enumerate their finite
// directional records; never expire a complete old hydrazinecarbonyl name.
// This option is private to migration and never enables naming output.
export function legacy130NitrogenIssue(input, lang, text) {
  if (!['en', 'zh'].includes(lang) || typeof text !== 'string' || !/甲酰基|formyl/.test(text)) return false;
  try {
    // Charged fragment routes used the same formyl shortcut in revision 9.
    // Reconstruct the complete old ion/salt, and require proof that an
    // actual non-H branch was lost, not merely that a modern name differs.
    const comps = input?.components || [input];
    if (comps.some(c => readInput(c).at.some(a => a.charge))) {
      const proof = { lost: false }, opts = { legacy130Hydrazide: true, legacyProof: proof };
      const old = input?.components ? nameRecord(comps, lang, false, false, opts) : nameGraph(readInput(input), lang, opts);
      return proof.lost && completeName(old.name) === text;
    }
    if (lang !== 'zh') return false;
    const G = readInput(input), groups = hydrazideCentres(perceive(G));
    if (groups.size < 1 || groups.size > 2 || ![...groups.values()].some(gs => gs.length > 1)) return false;
    let choices = [new Map()];
    for (const [carbon, records] of groups) {
      if (records.length > 2) return false;
      choices = choices.flatMap(choice => records.map(record => new Map([...choice, [carbon, record.n]])));
    }
    for (const directions of choices) {
      try {
        const old = nameGraph(G, 'zh', { legacy130Hydrazide: true, legacy130Directions: directions });
        if (old.ctx.legacy130LostBranch && completeName(old.name) === text) return true;
      } catch (e) { if (!(e instanceof Refusal || e instanceof ChemicalInformationError)) throw e; }
    }
    return false;
  } catch { return false; }
}

// Revision 10 rendered a thiohydrazide prefix as hydrazinecarbonyl.
// Only the private historical renderer may omit that S. Exact source,
// unchanged binding and complete stored-text matching are required.
// Previous acid-group ownership could include a phosphanyl or
// boranyl substituent. Recreate the omitted terminal EH2 only for
// comparison with an unchanged, linked, automatically generated label.
export function formerAcylCaption(input,lang,text){
  if(!input||input.declaration||input.solvate||!['en','zh'].includes(lang))return false;
  try{
    let changed=false;
    const omit=part=>{
      if(!part.atoms?.some(a=>a.el==='P'||a.el==='B'))return part;
      const G=readInput(part),at=G.at,keep=new Set(at.keys()),addH=new Map();
      for(const [i,a]of at.entries()){
        if(!['P','B'].includes(a.el)||a.h!==2||a.charge||a.iso||a.nb.length!==1||
          a.nb[0].o!==1||Object.values(a.hiso||{}).some(Boolean))continue;
        const c=a.nb[0].to,b=at[c];
        if(b.el!=='C'||b.charge||b.h||b.nb.length!==3||!b.nb.some(x=>x.o===2&&at[x.to].el==='O'))continue;
        if(!b.nb.some(x=>x.o===1&&['O','F','Cl','Br','I'].includes(at[x.to].el)))continue;
        keep.delete(i);addH.set(c,1);
      }
      if(!addH.size)return part;
      changed=true;
      return subInput(G,keep,addH);
    };
    const prior=input.components?{...input,components:input.components.map(omit)}:omit(input);
    if(!changed)return false;
    const now=nameStructure(input,lang);
    return now.ok&&now.name!==text&&nameStructure(prior,lang).name===text;
  }catch{return false;}
}

export function legacy131SulfurIssue(input, lang, text) {
  if (!['en', 'zh'].includes(lang) || typeof text !== 'string') return false;
  try {
    const proof = { lost: false }, opts = { legacy131Sulfur: true, legacyProof: proof };
    const old = input?.components ? nameRecord(input.components, lang, false, false, opts) : nameGraph(readInput(input), lang, opts);
    return proof.lost && completeName(old.name) === text;
  } catch { return false; }
}


// Only reconstruct the exact historical omission of acid-side locants in
// isotopically asymmetric mixed polyol esters. Other old names remain valid.
export function legacy135MixedEsterIssue(input, lang, text) {
  if(lang!=='en'||typeof text!=='string'||input?.components)return false;
  try {
    const G=readInput(input);
    if(!G.at.some(a=>a.iso||Object.values(a.hiso||{}).some(Boolean)))return false;
    const old=nameGraph(G,lang,{legacy135Ester:true});
    if(old.name!==text)return false;
    const now=nameGraph(readInput(input),lang);
    return old.name!==now.name;
  }catch{return false;}
}

// Only a generated, still-bound caption with the exact old rendering of an
// affected ion or salt is obsolete. Re-run both paths on the same graph.
// Hydro prefixes of a partly hydrogenated ring cation left two positions out:
// 2-methyl-3,4-dihydroisoquinolin-2-ium for a 1,2,3,4-tetrahydro compound.
export function legacyIumHydroIssue(input, lang, text) {
  try {
    const render = (opts) => input?.components
      ? nameRecord(input.components, lang, false, false, opts).name
      : nameGraph(readInput(input), lang, opts).name;
    return render({ legacyIumHydro: true }) === text && render({}) !== text;
  } catch { return false; }
}

// A larger fused parent can shorten a composite bridge (CCS 2017,
// §3.5.5.1). Recover an older name only when this very graph generates
// the whole original description including all stereochemical locants.
export function matchesFormerBridge(input,lang,text){
  if(!input||!text||input.components||
      !/\d+[a-z]?[¹²³⁴⁵⁶⁷⁸⁹]?,\d+[a-z]?[¹²³⁴⁵⁶⁷⁸⁹]?-\((?:[a-z]+(?:methano|ethano)|[甲氧硫亚氨]+[甲乙]叉基)\)/.test(text))return false;
  const old=renderStructure(input,lang,false,{formerBridge:true});
  return old.ok&&old.name===text;
}

// An old automatic name may omit the thiono S, or collapse three
// SiH3 groups into the spelling of one trimethylsilyl substituent.
// Render the actual graph both ways. A partial text match is never proof.
export function formerSiteCaption(input,lang,text){
  if(!input || input.declaration || !text)return false;
  const current=renderStructure(input,lang,false,{});
  if(!current.ok || current.name===text)return false;
  const before=renderStructure(input,lang,false,{formerGroupSites:true});
  return before.ok && before.name===text;
}

// Compare old and new behaviour only for linked, unchanged structures.
// Never expose the historical path as a user-selectable naming option.
export function formerHalideCaption(input,lang,text) {
  if(!input||!text||!['en','zh'].includes(lang))return false;
  const current=renderStructure(input,lang,false,{});
  if(!current.ok||current.name===text)return false;
  const old=renderStructure(input,lang,false,{formerHalideCount:true});
  return old.ok&&old.name===text;
}

export function legacyConnectionIssue(input,lang,text) {
  if(!input||!text)return false;
  try {
    const render = opts=>input.components?nameRecord(input.components,lang,false,false,opts).name:
      nameGraph(readInput(input),lang,opts).name;
    if(!matchesFormerBridge(input,lang,text)&&render({legacyConnections:true})!==text)return false;
    return render({})!==text;
  } catch {return false;}
}

export function legacy140AmidiniumIssue(input, lang, text) {
  if (lang !== 'en' || typeof text !== 'string' || !text.includes('imidamidium')) return false;
  try {
    const render = (opts) => input?.components
      ? nameRecord(input.components, lang, false, false, opts).name
      : nameGraph(readInput(input), lang, opts).name;
    return render({ legacyAmidinium: true }) === text && render({}) !== text;
  } catch { return false; }
}
