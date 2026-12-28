// Abbreviations (superatoms), atom-label parsing and label token layout.

import { PSEUDO, isElement, atomicNumber, MAX_ISO, MAX_ATOM_CHARGE, MAX_ATOM_H } from './elements.js';
import { SYMBOL, readLabel } from './label-order.js';
import { parseSmiles, composition, valenceList } from './smiles.js';

// key: [smiles from the attachment atom, left-facing form (optional), aliases]
const DEF = {
  Me: ['C'], Et: ['CC'], Pr: ['CCC', null, ['nPr', 'n-Pr']], iPr: ['C(C)C', null, ['i-Pr']],
  Bu: ['CCCC', null, ['nBu', 'n-Bu']], iBu: ['CC(C)C', null, ['i-Bu']], sBu: ['C(C)CC', null, ['s-Bu', 'secBu']],
  tBu: ['C(C)(C)C', null, ['t-Bu', 'tertBu']], Cy: ['C1CCCCC1'], Ph: ['c1ccccc1'], Bn: ['Cc1ccccc1'],
  Bz: ['C(=O)c1ccccc1', null, ['COPh']], Ac: ['C(C)=O', null, ['COMe', 'COCH3']], Piv: ['C(=O)C(C)(C)C', null, ['Pv']],
  Ts: ['S(=O)(=O)c1ccc(C)cc1', null, ['Tos']], Ms: ['S(=O)(=O)C', null, ['SO2Me', 'SO2CH3']], Tf: ['S(=O)(=O)C(F)(F)F'],
  Ns: ['S(=O)(=O)c1ccc([N+](=O)[O-])cc1'], Boc: ['C(=O)OC(C)(C)C'], Cbz: ['C(=O)OCc1ccccc1'],
  Fmoc: ['C(=O)OCC1c2ccccc2-c2ccccc12'], Alloc: ['C(=O)OCC=C'], Troc: ['C(=O)OCC(Cl)(Cl)Cl'],
  TMS: ['[Si](C)(C)C', null, ['SiMe3']], TES: ['[Si](CC)(CC)CC', null, ['SiEt3']], TBS: ['[Si](C)(C)C(C)(C)C', null, ['TBDMS']],
  TIPS: ['[Si](C(C)C)(C(C)C)C(C)C'], TBDPS: ['[Si](c1ccccc1)(c1ccccc1)C(C)(C)C'], PMB: ['Cc1ccc(OC)cc1'],
  MOM: ['COC'], SEM: ['COCC[Si](C)(C)C'], THP: ['C1CCCCO1'], Tr: ['C(c1ccccc1)(c1ccccc1)c1ccccc1', null, ['Trt']],
  Mes: ['c1c(C)cc(C)cc1C'], Tol: ['c1ccc(C)cc1', null, ['pTol', 'p-Tol']], Bpin: ['B1OC(C)(C)C(C)(C)O1', 'pinB'],
  OMe: ['OC', null, ['OCH3']], OEt: ['OCC'], OiPr: ['OC(C)C'], OtBu: ['OC(C)(C)C'], OPh: ['Oc1ccccc1'], OBn: ['OCc1ccccc1'],
  OAc: ['OC(C)=O'], OBz: ['OC(=O)c1ccccc1'], OPiv: ['OC(=O)C(C)(C)C'], OTs: ['OS(=O)(=O)c1ccc(C)cc1'],
  OMs: ['OS(=O)(=O)C'], OTf: ['OS(=O)(=O)C(F)(F)F'], OTMS: ['O[Si](C)(C)C'], OTES: ['O[Si](CC)(CC)CC'],
  OTBS: ['O[Si](C)(C)C(C)(C)C', null, ['OTBDMS']], OTIPS: ['O[Si](C(C)C)(C(C)C)C(C)C'],
  OTBDPS: ['O[Si](c1ccccc1)(c1ccccc1)C(C)(C)C'], OPMB: ['OCc1ccc(OC)cc1'], OMOM: ['OCOC'], OTHP: ['OC1CCCCO1'],
  OBoc: ['OC(=O)OC(C)(C)C'], OCF3: ['OC(F)(F)F'], NHMe: ['NC'], NMe2: ['N(C)C'], NEt2: ['N(CC)CC'],
  NHAc: ['NC(C)=O'], NHBoc: ['NC(=O)OC(C)(C)C'], NHCbz: ['NC(=O)OCc1ccccc1'], NHFmoc: ['NC(=O)OCC1c2ccccc2-c2ccccc12'],
  NHTs: ['NS(=O)(=O)c1ccc(C)cc1'], NHPh: ['Nc1ccccc1'], NPhth: ['N1C(=O)c2ccccc2C1=O'], NBoc2: ['N(C(=O)OC(C)(C)C)C(=O)OC(C)(C)C'],
  SMe: ['SC'], SPh: ['Sc1ccccc1'], SAc: ['SC(C)=O'], SCF3: ['SC(F)(F)F'], SO2Ph: ['S(=O)(=O)c1ccccc1'],
  SO3H: ['S(=O)(=O)O'], SO2Cl: ['S(=O)(=O)Cl'], SO2NH2: ['S(=O)(=O)N'], SO3Na: ['S(=O)(=O)[O-].[Na+]'],
  CN: ['C#N'], 'N2+': ['[N+]#N', 'N2+'], SCN: ['SC#N', 'NCS'], OCN: ['OC#N', 'NCO'], NO2: ['[N+](=O)[O-]'], NO: ['N=O'], N3: ['N=[N+]=[N-]', 'N3'], NCO: ['N=C=O'], NCS: ['N=C=S'],
  CF3: ['C(F)(F)F'], CCl3: ['C(Cl)(Cl)Cl'], C2F5: ['C(F)(F)C(F)(F)F'], CHO: ['C=O'],
  COOH: ['C(=O)O'], CO2H: ['C(=O)O'], COOMe: ['C(=O)OC'], CO2Me: ['C(=O)OC'], COOEt: ['C(=O)OCC'], CO2Et: ['C(=O)OCC'],
  CO2tBu: ['C(=O)OC(C)(C)C'], CO2Bn: ['C(=O)OCc1ccccc1'], CONH2: ['C(N)=O'], CONMe2: ['C(=O)N(C)C'], COCl: ['C(=O)Cl'],
  'B(OH)2': ['B(O)O', '(HO)2B'], PPh2: ['P(c1ccccc1)c1ccccc1'], 'P(O)Ph2': ['P(=O)(c1ccccc1)c1ccccc1', 'Ph2(O)P'],
  'P(O)(OEt)2': ['P(=O)(OCC)OCC', '(EtO)2(O)P'], PPh3: ['[P](c1ccccc1)(c1ccccc1)c1ccccc1'], SnBu3: ['[Sn](CCCC)(CCCC)CCCC'],
  CH2OH: ['CO'], CH2OMe: ['COC'], CH2Cl: ['CCl'], CH2Br: ['CBr'], CH2NH2: ['CN'], CH2CH3: ['CC'], CH2Ph: ['Cc1ccccc1'],
  CH2CN: ['CC#N'], CH2CO2Me: ['CC(=O)OC'], OCH2Ph: ['OCc1ccccc1'], NHNH2: ['NN'], NHOH: ['NO'],
  Pent: ['CCCCC', null, ['nPent', 'n-Pent', 'n-C5H11', 'nC5H11']], Hex: ['CCCCCC', null, ['nHex', 'n-Hex', 'n-C6H13', 'nC6H13']], Hept: ['CCCCCCC', null, ['nHept', 'n-Hept', 'n-C7H15', 'nC7H15']],
  Oct: ['CCCCCCCC', null, ['nOct', 'n-Oct', 'n-C8H17', 'nC8H17']], Non: ['CCCCCCCCC', null, ['nNon', 'n-C9H19', 'nC9H19']], Dec: ['CCCCCCCCCC', null, ['nDec', 'n-Dec', 'n-C10H21', 'nC10H21']],
  nC12H25: ['CCCCCCCCCCCC', 'nC12H25', ['n-C12H25']], nC14H29: ['CCCCCCCCCCCCCC', 'nC14H29', ['n-C14H29']],
  nC16H33: ['CCCCCCCCCCCCCCCC', 'nC16H33', ['n-C16H33']], nC18H37: ['CCCCCCCCCCCCCCCCCC', 'nC18H37', ['n-C18H37']],
  tPent: ['C(C)(C)CC', null, ['t-Pent', 'tAm', 't-Am']], neoPent: ['CC(C)(C)C', 'neoPent', ['neo-Pent']],
  cPr: ['C1CC1', null, ['c-Pr', 'cyPr']], cBu: ['C1CCC1', null, ['c-Bu']], cPent: ['C1CCCC1', null, ['c-Pent', 'c-C5H9']], Ad: ['C12CC3CC(CC(C3)C1)C2', null, ['1-Ad']], '2-Ad': ['C1C2CC3CC(C2)CC1C3', '2-Ad'],
  Dipp: ['c1c(C(C)C)cccc1C(C)C', null, ['DIPP', '2,6-iPr2C6H3']], Xyl: ['c1c(C)cccc1C', null, ['2,6-Me2C6H3']], Trip: ['c1c(C(C)C)cc(C(C)C)cc1C(C)C', null, ['2,4,6-iPr3C6H2']],
  PMP: ['c1ccc(OC)cc1', null, ['4-MeOC6H4', 'p-MeOC6H4', 'p-Anis']], DMB: ['Cc1ccc(OC)cc1OC', null, ['2,4-DMB']], NAP: ['Cc1ccc2ccccc2c1'],
  MEM: ['COCCOC'], BOM: ['COCc1ccccc1'], MTM: ['CSC'], Teoc: ['C(=O)OCC[Si](C)(C)C'], OMEM: ['OCOCCOC'],
  All: ['CC=C', null, ['Allyl', 'allyl']], OAll: ['OCC=C'], Vinyl: ['C=C', null, ['vinyl']], 'CH=CH2': ['C=C', 'CH2=CH', ['H2C=CH']], 'C≡CH': ['C#C', 'HC≡C'],
  Cp: ['C1C=CC=C1'], 'Cp*': ['C1(C)C(C)=C(C)C(C)=C1C', 'Cp*'], SnMe3: ['[Sn](C)(C)C'], COCF3: ['C(=O)C(F)(F)F', 'F3COC', ['CF3CO', 'Tfa']],
  BMIDA: ['B1OC(=O)CN(C)CC(=O)O1', 'MIDAB', ['B(MIDA)', 'Bmida']], Bcat: ['B1Oc2ccccc2O1', 'catB'], Bneo: ['B1OCC(C)(C)CO1', 'neoB'], BF3K: ['[B-](F)(F)F.[K+]', 'KF3B'],
  NHTf: ['NS(=O)(=O)C(F)(F)F'], NHMs: ['NS(=O)(=O)C'], C6F5: ['c1c(F)c(F)c(F)c(F)c1F', 'C6F5'],
  '1-Naph': ['c1cccc2ccccc12', '1-Naph', ['1-Np', 'α-Naph']], '2-Naph': ['c1ccc2ccccc2c1', '2-Naph', ['2-Np', 'β-Naph']],
  '2-Py': ['c1ccccn1', '2-Py', ['2-pyridyl', '2-Pyr']], '3-Py': ['c1cccnc1', '3-Py', ['3-pyridyl', '3-Pyr']], '4-Py': ['c1ccncc1', '4-Py', ['4-pyridyl', '4-Pyr']],
  '2-thienyl': ['c1cccs1', '2-thienyl'], '3-thienyl': ['c1ccsc1', '3-thienyl'], '2-furyl': ['c1ccco1', '2-furyl'],
  // aryl groups written with their locant read the same from both sides
  ...Object.fromEntries(Object.entries({
    '4-FC6H4': 'c1ccc(F)cc1', '3-FC6H4': 'c1cccc(F)c1', '2-FC6H4': 'c1ccccc1F', '4-ClC6H4': 'c1ccc(Cl)cc1', '3-ClC6H4': 'c1cccc(Cl)c1', '2-ClC6H4': 'c1ccccc1Cl',
    '4-BrC6H4': 'c1ccc(Br)cc1', '3-BrC6H4': 'c1cccc(Br)c1', '2-BrC6H4': 'c1ccccc1Br', '4-IC6H4': 'c1ccc(I)cc1', '3-IC6H4': 'c1cccc(I)c1', '2-IC6H4': 'c1ccccc1I',
    '3-MeC6H4': 'c1cccc(C)c1', '2-MeC6H4': 'c1ccccc1C', '3-MeOC6H4': 'c1cccc(OC)c1', '2-MeOC6H4': 'c1ccccc1OC', '4-O2NC6H4': 'c1ccc([N+](=O)[O-])cc1',
    '3-O2NC6H4': 'c1cccc([N+](=O)[O-])c1', '2-O2NC6H4': 'c1ccccc1[N+](=O)[O-]', '4-NCC6H4': 'c1ccc(C#N)cc1', '3-NCC6H4': 'c1cccc(C#N)c1', '2-NCC6H4': 'c1ccccc1C#N',
    '4-F3CC6H4': 'c1ccc(C(F)(F)F)cc1', '3-F3CC6H4': 'c1cccc(C(F)(F)F)c1', '2-F3CC6H4': 'c1ccccc1C(F)(F)F', '4-tBuC6H4': 'c1ccc(C(C)(C)C)cc1',
    '3-tBuC6H4': 'c1cccc(C(C)(C)C)c1', '2-tBuC6H4': 'c1ccccc1C(C)(C)C', '4-PhC6H4': 'c1ccc(-c2ccccc2)cc1', '3-PhC6H4': 'c1cccc(-c2ccccc2)c1',
    '2-PhC6H4': 'c1ccccc1-c2ccccc2', '4-HOC6H4': 'c1ccc(O)cc1', '3-HOC6H4': 'c1cccc(O)c1', '2-HOC6H4': 'c1ccccc1O', '4-H2NC6H4': 'c1ccc(N)cc1', '3-H2NC6H4': 'c1cccc(N)c1',
    '2-H2NC6H4': 'c1ccccc1N', '4-Me2NC6H4': 'c1ccc(N(C)C)cc1', '3-Me2NC6H4': 'c1cccc(N(C)C)c1', '2-Me2NC6H4': 'c1ccccc1N(C)C',
    '3,5-(F3C)2C6H3': 'c1cc(C(F)(F)F)cc(C(F)(F)F)c1',
  }).map(([k, smi]) => [k, [smi, k]])),
};

// Whole words, as drawn for teaching and patents. They are shown as typed.
const WORDS = {
  Methyl: 'Me', Ethyl: 'Et', Propyl: 'Pr', Isopropyl: 'iPr', Butyl: 'Bu', Isobutyl: 'iBu', 'tert-Butyl': 'tBu', Pentyl: 'Pent', Hexyl: 'Hex', Heptyl: 'Hept',
  Octyl: 'Oct', Nonyl: 'Non', Decyl: 'Dec', Cyclopropyl: 'cPr', Cyclobutyl: 'cBu', Cyclopentyl: 'cPent', Cyclohexyl: 'Cy', Phenyl: 'Ph', Benzyl: 'Bn',
  Benzoyl: 'Bz', Acetyl: 'Ac', Tosyl: 'Ts', Mesyl: 'Ms', Triflyl: 'Tf', Mesityl: 'Mes', Adamantyl: 'Ad', '1-Naphthyl': '1-Naph', '2-Naphthyl': '2-Naph',
  '2-Pyridyl': '2-Py', '3-Pyridyl': '3-Py', '4-Pyridyl': '4-Py', '2-Thienyl': '2-thienyl', '3-Thienyl': '3-thienyl', '2-Furyl': '2-furyl',
};

export const GENERIC_RE = /^(R\d*'*|R['′″]*\d*|Ar\d*'*|X\d*|Y\d*|Z\d*|Nu|E|Het|Q\d*|L\d*|M|Ln|PG\d*|LG|EWG|EDG|G\d*|\*)$/;

export const ABBR = Object.create(null);
// labels that collide with element symbols but almost always mean a group
const PREFER_ABBR = new Set(['Ac', 'Pr', 'Ar', 'Ts']);
const ALIAS = Object.create(null);
const ALKYL_AFTER_PREFIX = /^(Bu|Pr|Am|Pent|Pe|Hex|Hept|Hep|Oct|Non|Dec)(?![a-z])/;
const ELEMENT_BEFORE_PREFIX = new Set(['Sn', 'Si', 'Zn', 'Li', 'In', 'Bi', 'As', 'Cs', 'Os', 'Mn', 'Sc', 'Ac', 'Tc', 'Ts']);

function countEnd(text, i) {
  const mark = markAt(text, i);
  if (mark?.down) return mark.end;
  while (i < text.length && /\d/.test(text[i])) i++;
  return i;
}

function tokenizeDisplay(text) {
  // Tokens for reversing / rendering: abbreviation names, element symbols and
  // parenthesised groups, each followed by an optional count.
  const out = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '(') {
      let depth = 1, j = i + 1;
      while (j < text.length && depth) { if (text[j] === '(') depth++; else if (text[j] === ')') depth--; j++; }
      const k = groupCount(text, j);
      out.push({ t: text.slice(i, j), n: text.slice(j, k), group: true, inner: tokenizeDisplay(text.slice(i + 1, depth ? j : j - 1)) });
      i = k;
      continue;
    }
    let matched = null;
    for (const nm of TOKEN_NAMES) if (text.startsWith(nm, i)) { matched = nm; break; }
    if (!matched) {
      const two = text.slice(i, i + 2);
      if (/^[A-Z][a-z]$/.test(two) && isElement(two) && !isAlkylPrefix(text, i + 1)) matched = two;
      else matched = c === 'R' ? /^R['′″]*/.exec(text.slice(i))[0] : c;
    }
    let end = i + matched.length;
    while (markAt(text, end)?.up) end = markAt(text, end).end;
    const k = countEnd(text, end);
    out.push({ t: text.slice(i, end), n: text.slice(end, k) });
    i = k;
  }
  return out;
}

// names used as single tokens when reversing condensed labels
const ABBR_NAMES = {};
['Me', 'Et', 'Pr', 'nPr', 'iPr', 'Bu', 'nBu', 'iBu', 'sBu', 'tBu', 'Cy', 'Ph', 'Bn', 'Bz', 'Ac', 'Piv', 'Ts', 'Ms', 'Tf', 'Ns',
  'Boc', 'Cbz', 'Fmoc', 'Alloc', 'Troc', 'TMS', 'TES', 'TBS', 'TBDMS', 'TIPS', 'TBDPS', 'PMB', 'MOM', 'SEM', 'THP', 'Tr', 'Trt',
  'Mes', 'Tol', 'pin', 'Phth', 'Ar', 'Pent', 'Hex', 'Hept', 'Oct', 'Non', 'Dec', 'Ad', 'Dipp', 'DIPP', 'Xyl', 'Trip', 'PMP', 'DMB', 'NAP', 'MEM', 'BOM', 'MTM', 'Teoc', 'All', 'Allyl', 'Vinyl', 'Cp',
  'Tfa', 'Tos', 'Pv', 'cyPr', 'secBu', 'tertBu', 'neoPent', 'neo-Pent', 'oTol', 'mTol', 'pTol', 'o-Tol', 'm-Tol', 'p-Tol'].forEach((n) => { ABBR_NAMES[n] = true; });
// the letter in front of an alkyl name belongs to it: cPr, tAm, n-Bu
for (const p of 'nistc') for (const n of ['Pr', 'Bu', 'Am', 'Pent', 'Hex', 'Hept', 'Oct', 'Non', 'Dec']) ABBR_NAMES[p + n] = ABBR_NAMES[p + '-' + n] = true;
const NAMES_BY_LENGTH = Object.keys(ABBR_NAMES).sort((a, b) => b.length - a.length);
const TOKEN_NAMES = [...Object.keys(ABBR_NAMES), 'EWG', 'EDG', 'Het', 'Hal', 'PG', 'LG', 'Nu', 'Ln'].sort((a, b) => b.length - a.length);
// A count with a letter in it: the n of (CH2)nOH and MLn, (CH2)n-1, CnH2n+1; not
// the n of (CH2)nBu. Returns where it ends, or 0.
function letterCount(text, i) {
  const c = text[i - 1];
  if (c !== ')' && !(c === 'L' && text.length > 2) && !(c === 'C' && /^[nmxy]H/.test(text.slice(i))) && !(c === 'H' && /C[nmxy]$/.test(text.slice(0, i - 1)))) return 0;
  const m = /^(\d*)[nmxy](?![a-z])(?:[+-]\d+(?![\d-]))?/.exec(text.slice(i));
  return m && !isAlkylPrefix(text, i + m[1].length) && !(c === 'L' && i === 1 && m[0].length > 1) ? i + m[0].length : 0;
}
// (CH2)1-3 and the count of any other bracket: where it ends
const RANGE = /^\d+-\d+(?![\d-]|[a-z])/;
const groupCount = (text, j) => letterCount(text, j) || (RANGE.test(text.slice(j)) ? j + RANGE.exec(text.slice(j))[0].length : countEnd(text, j));
// 2n+1 lowered: its letter is italic
const countRuns = (s, at) => [...s.matchAll(/[nmxy]|[^nmxy]+/g)].map((m) => ({ s: m[0].replace('-', '−'), at: at + m.index, sub: true, ...(/[nmxy]/.test(m[0]) ? { italic: true } : {}) }));
const WITH_LETTER = /^\d*[nmxy](?:[+−-]\d+)?$/;

export function reverseLabel(text) {
  const toks = tokenizeDisplay(text).reverse();
  // the substituents of NR1R2 and NR^aR^b keep their order: R1R2N
  for (let i = 0, j; i < toks.length; i = j + 1) {
    for (j = i; (toks[j]?.n || toks[j]?.t.includes('^')) && SYMBOL.test(toks[j].t);) j++;
    toks.splice(i, j - i, ...toks.slice(i, j).reverse());
  }
  // OCOR is RCOO there: ROCO would be another group
  for (let i = toks.length - 4; i >= 0; i--) if (toks[i].t !== 'O' && toks[i].t !== 'H' && 'O1,C1,O1|O1,C1,S1'.split('|').includes(toks.slice(i + 1, i + 4).map((tk) => tk.t + (tk.n || 1)).join())) toks.splice(i + 1, 2, toks[i + 2], toks[i + 1]);
  const rev = toks.map((tk) => {
    if (tk.group) {
      const inner = tk.t.slice(1, -1); // (OEt) turns round, (MIDA) and (dppf) are names
      return '(' + (readLabel(tk.inner, ABBR_NAMES) ? reverseLabel(inner) : inner) + ')' + tk.n;
    }
    return tk.t + tk.n;
  });
  return rev.join('');
}

// How a group's label reads on the left of a structure. A name (t-Bu, DIPP) and
// a label with a locant or prefix (4-FC6H4, n-C8H17) are the same on both sides.
export function leftLabel(label, ab) {
  if (label === ab.key) return ab.left;
  if (label === 'Bmida') return 'midaB';
  return ABBR_NAMES[label] || fromFarEnd(label) || /^(?:[nc]-?C\d|[\dα-ω]|[omp]-)|C6H\d|^[A-Za-z][a-z]{3,}$|^tert-/.test(label) ? label : reverseLabel(label);
}

for (const [word, key] of Object.entries(WORDS)) for (const w of [word, word.toLowerCase()]) ALIAS[w] = key;
for (const [key, [smi, left, aliases]] of Object.entries(DEF)) {
  ABBR[key] = { key, smiles: smi, left: left || reverseLabel(key), mol: null, comp: null };
  ALIAS[key] = key;
  for (const a of aliases || []) ALIAS[a] = key;
}
// left-facing forms also resolve to the abbreviation
for (const [key, ab] of Object.entries(ABBR)) if (!ALIAS[ab.left]) ALIAS[ab.left] = key;
// common alternative spellings
Object.assign(ALIAS, { MeO: 'OMe', EtO: 'OEt', AcO: 'OAc', HOOC: 'COOH', HO2C: 'CO2H', MeO2C: 'CO2Me', EtO2C: 'CO2Et', NC: 'CN', O2N: 'NO2', F3C: 'CF3', OHC: 'CHO' });

Object.assign(ALIAS, { C6H5: 'Ph', cHex: 'Cy', 'c-Hex': 'Cy', 'c-C6H11': 'Cy', '4-MeC6H4': 'Tol', '3,5-(CF3)2C6H3': '3,5-(F3C)2C6H3' });

// p-ClC6H4, 4-(OMe)C6H4 and C6H4-4-OMe name the same group. Only listed
// substituents are read; anything else stays an undefined label.
const ARYL_SUB = { F: 'F', Cl: 'Cl', Br: 'Br', I: 'I', Me: 'Me', CH3: 'Me', OMe: 'MeO', MeO: 'MeO', OCH3: 'MeO', CH3O: 'MeO', NO2: 'O2N', O2N: 'O2N', CN: 'NC', NC: 'NC', CF3: 'F3C', F3C: 'F3C', tBu: 'tBu', 't-Bu': 'tBu', Ph: 'Ph', OH: 'HO', HO: 'HO', NH2: 'H2N', H2N: 'H2N', NMe2: 'Me2N', Me2N: 'Me2N' };
function arylKey(text) {
  const m = /^([2-4]|[omp])-\(?([A-Za-z0-9-]+?)\)?C6H4$/.exec(text) || /^C6H4-?([2-4]|[omp])-\(?([A-Za-z0-9-]+?)\)?$/.exec(text);
  if (!m || !Object.hasOwn(ARYL_SUB, m[2])) return null;
  const key = `${{ o: 2, m: 3, p: 4 }[m[1]] || m[1]}-${ARYL_SUB[m[2]]}C6H4`;
  return ALIAS[key] || null;
}

// OME, NHBOC, NET2 typed in capitals: accepted only where the text is neither
// a known label nor a readable formula (see parseLabel), nor a reagent's name
const LOOSE = Object.create(null), REAGENTS = new Set(['TFA', 'TRIP', 'TAM']);
for (const k of Object.keys(ALIAS)) {
  const up = k.toUpperCase();
  if (k.length < 3 || up === k || ALIAS[up] || REAGENTS.has(up)) continue;
  LOOSE[up] = LOOSE[up] && LOOSE[up] !== ALIAS[k] ? '' : ALIAS[k];
}

export function resolveAbbr(text) {
  if (text === 'PPh3+' || text === 'Ph3P+') return ABBR.PPh3;
  const k = ALIAS[text] || (text?.includes('C6H4') ? arylKey(text) : null) || ALIAS[fromFarEnd(text)];
  return k ? ABBR[k] : null;
}

// CH3O, Me3Si and PhCO start at the far end of the group: the same text from
// the bond outwards (OCH3, SiMe3, COPh), or null.
function fromFarEnd(text) {
  if (text === 'H2C=CH') return 'CH=CH2';
  if (!text || text.length < 3 || /[+-]/.test(text)) return null;
  const order = labelOrder(text, 0, 1);
  return order?.read && order.back ? order.forward : null;
}

// ------------------------------------------------------------------
// Nicknames defined by the user. The definition travels with the atom
// ({atoms: [[el, charge, iso, x, y], …], bonds: [[i, j, order, stereo], …], left}),
// so a document means the same on another computer. Atom 0 is the attachment
// atom at (1, 0); the neighbour sits at (0, 0), as in abbrcoords.js.
const nickCache = new WeakMap();
// what a bond of a definition may say about stereochemistry, by its order
export const NICK_STEREO = { 1: ['wedge', 'hashw', 'wavy'], 2: ['either'] };
export function cleanNick(n) {
  if (!n || typeof n !== 'object' || !Array.isArray(n.atoms) || !Array.isArray(n.bonds) || !n.atoms.length || n.atoms.length > 200 || n.bonds.length > 400) return undefined;
  const real = (x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) < 1e4;
  const atoms = [];
  for (const a of n.atoms) {
    if (!Array.isArray(a) || !isElement(a[0]) || !Number.isInteger(a[1]) || Math.abs(a[1]) > MAX_ATOM_CHARGE || !Number.isInteger(a[2]) || a[2] < 0 || a[2] > MAX_ISO || !real(a[3]) || !real(a[4])) return undefined;
    atoms.push(a.slice(0, 5));
  }
  const bonds = [], seen = new Set();
  for (const b of n.bonds) {
    if (!Array.isArray(b) || ![b[0], b[1]].every((i) => Number.isInteger(i) && i >= 0 && i < atoms.length) || b[0] === b[1] || ![1, 2, 3].includes(b[2])) return undefined;
    const key = Math.min(b[0], b[1]) + '-' + Math.max(b[0], b[1]);
    if (seen.has(key)) return undefined;
    seen.add(key);
    bonds.push(b.slice(0, NICK_STEREO[b[2]]?.includes(b[3]) ? 4 : 3));
  }
  const out = { atoms, bonds };
  if (typeof n.left === 'string' && n.left.trim() && n.left.length <= 60) out.left = n.left.trim();
  // a label made for several bonds: the atom each of them leads to
  if (Array.isArray(n.links) && n.links.length > 1 && n.links.length <= 12 && n.links.every((i) => Number.isInteger(i) && i >= 0 && i < atoms.length)) out.links = n.links.slice();
  return out;
}

// A contracted label between two bonds is read left to right (IUPAC
// GR-2.3.2). When the ports swap sides keep CH2 and NH together. Only
// infer an alternate for a simple saturated path with both ports known.
// The caller must also match the lettering of the original drawing.
export function linkerText(nick) {
  if (nick?.links?.length !== 2 || !nick.links.includes(0)) return null;
  const { atoms, bonds, links } = nick;
  const last = links[0] || links[1];
  if (!last || atoms.length > 60 || bonds.length !== atoms.length - 1) return null;
  const adjacent = atoms.map(() => []);
  for (const [i, j, order, stereo] of bonds) {
    if (order !== 1 || stereo) return null;
    adjacent[i].push(j);
    adjacent[j].push(i);
  }
  let at = 0, prev = -1;
  const parts = [];
  for (let i = 0; i < atoms.length; i++) {
    const [el, charge, iso] = atoms[at];
    const part = { C: 'CH2', N: 'NH', O: 'O', S: 'S' }[el];
    if (!part || charge || iso || adjacent[at].length !== (at === 0 || at === last ? 1 : 2)) return null;
    parts.push(part);
    if (at === last) return parts.length === atoms.length && parts.join('').length <= 60 ? [parts.join(''), parts.reverse().join('')] : null;
    const next = adjacent[at].find(j => j !== prev);
    if (next == null) return null;
    prev = at; at = next;
  }
  return null;
}

export function nickAbbr(label, nick) {
  let ab = nickCache.get(nick);
  if (!ab || ab.key !== label) {
    const mol = { atoms: nick.atoms.map(([el, charge, iso]) => ({ el, charge, iso, hcount: null, bracket: false, aromatic: false })),
      bonds: nick.bonds.map(([a, b, order]) => ({ a, b, order })) };
    const pair = nick.left ? null : linkerText(nick);
    ab = { key: label, left: nick.left || (pair?.[0] === label ? pair[1] : label), nick: true, coords: nick, smiles: null, mol, comp: null };
    nickCache.set(nick, ab);
  }
  return ab;
}

// the group an atom's label stands for: its own definition first
export const abbrOf = (a) => (a?.label ? (a.nick ? nickAbbr(a.label, a.nick) : resolveAbbr(a.label)) : null);

export function abbrComposition(ab) {
  if (!ab.comp) {
    try {
      if (!ab.nick) ab.mol = parseSmiles(ab.smiles);
      ab.comp = composition(ab.mol, [0]);
      const root = ab.mol.atoms[0];
      ab.rootBondSum = ab.mol.bonds.filter(b => b.a === 0 || b.b === 0).reduce((sum, b) => sum + b.order, 0);
      const occupied = ab.rootBondSum + 1;
      ab.attachedRootH = root.bracket ? root.hcount || 0 : (valenceList(root.el, root.charge)?.find(v => v >= occupied) ?? occupied) - occupied;
    } catch (e) {
      ab.comp = { counts: {}, charge: 0, error: e.message };
    }
  }
  return ab.comp;
}

export function abbrMol(ab) { abbrComposition(ab); return ab.mol; }

// A single covalent substituent gives Ph3P–R its phosphonium charge.
// Free/donor phosphines and the Ph3P=C depiction of an ylide are neutral.
export function abbreviationAnchorCharge(doc, atom, abbr, templateCharge) {
  if (atom.charge) return atom.charge;
  if (abbr.key !== 'PPh3') return templateCharge || 0;
  if (atom.label === 'PPh3+' || atom.label === 'Ph3P+') return 1;
  const neighbours = doc.neighbors(atom.id);
  if (neighbours.length !== 1 || neighbours[0].bond.order !== 1) return 0;
  const z = atomicNumber(neighbours[0].atom.el);
  const metal = (z >= 21 && z <= 30) || (z >= 39 && z <= 48) || (z >= 57 && z <= 80) || (z >= 89 && z <= 112);
  return metal ? 0 : 1;
}

export function allAbbreviations() { return Object.values(ABBR); }

// ------------------------------------------------------------------
// Condensed-formula composition, e.g. "CH2CH2OH" or "C(CH3)3"
export function formulaComposition(text) {
  let i = 0;
  const parseGroup = () => {
    const counts = {};
    while (i < text.length && text[i] !== ')') {
      let sub;
      if (/[=≡]/.test(text[i]) && /[A-Z]/.test(text[i + 1] || '') && (i > 0 && text[i - 1] !== '(' || /^[=≡][OS]\)/.test(text.slice(i)))) { i++; continue; }
      if (text[i] === '(') {
        i++;
        sub = parseGroup();
        if (text[i] !== ')') return null;
        i++;
      } else {
        const m = /^[A-Z][a-z]?/.exec(text.slice(i));
        let name = null;
        // abbreviation tokens inside condensed formulas (e.g. CO2Me, CH2OAc)
        for (const nm of NAMES_BY_LENGTH) {
          if (!text.startsWith(nm, i) || !resolveAbbr(nm)) continue;
          const elemWins = m && isElement(m[0]) && m[0].length >= nm.length && !PREFER_ABBR.has(nm);
          if (!elemWins) { name = nm; break; }
        }
        if (name) {
          sub = { ...abbrComposition(resolveAbbr(name)).counts };
          i += name.length;
        } else {
          if (!m) return null;
          let sym = m[0];
          if (sym.length === 2 && isAlkylPrefix(text, i + 1)) sym = sym[0];
          // D and T (deuterium/tritium) are counted as their own symbols: CD3, OD, ND2
          if (!PSEUDO[sym] && !isElement(sym)) {
            if (sym.length === 2 && (isElement(sym[0]) || PSEUDO[sym[0]])) sym = sym[0];
            else return null;
          }
          sub = { [sym]: 1 };
          i += sym.length;
        }
      }
      const d = /^\d+/.exec(text.slice(i));
      const n = d ? +d[0] : 1;
      if (d) i += d[0].length;
      for (const [k, c] of Object.entries(sub)) counts[k] = (counts[k] || 0) + c * n;
    }
    return counts;
  };
  const r = parseGroup();
  if (!r || i !== text.length) return null;
  return r;
}

// Words in capitals also spell element symbols: NDI = N + D + I, COD, THF,
// PCC. Reading them as a formula gives a wrong mass without any warning, so
// a label counts as a formula only if it is written like one, from the bond
// outwards or the way it reads on the left.
const CAPITAL_GROUP = /^(?:(?:NH|CH|CO|CS|SO|O|S|CHN|NCH|NN)+(?:OH|SH|OK|SK|CHO|CHS|CN|NC|NCO|NCS|SCN|OCN|NO|NOH|COF|COI|COOH|F|I|H)?|NCO|NCS|SCN|OCN|CNO|ONO|CHO|CCH|PHO|COF|COI|HCO|OCH|OHC|HNO|HOCO|NOH|CNOH|NCN|BOH|POH)$/;
const CAPITAL_LEFT = /^(?:HO|HS|KO|KS|OHC|SHC|NC|OCN|SCN|NCS|NCO|ON|HON|FOC|IOC|HOOC|HC|HN)?(?:HN|NH|HC|CH|OC|CO|SC|CS|OS|SO|O|S|HCN|NN)+$|^(?:HON|HOC|HSC|HCC|HOB|HOP)$/;
// … or as atoms with one of the groups that are written in capitals: NHPMB, COOTBS, TMSCN
const CAPITALS = '(?:TBDPS|TBDMS|TIPS|TMS|TES|TBS|PMB|PMP|DMB|MOM|MEM|SEM|BOM|MTM|THP)';
const CAPITAL_MIXED = new RegExp(`^[HCNOS]{1,4}${CAPITALS}$|^${CAPITALS}[HCNOSFI]{1,4}$|^(?:O|NH)NAP$|^NAP(?:O|HN)$`);
const CAPITAL_SPECIES = new Set('KOH KCN KSCN KOCN HCN HNCO HNCS HSCN HOCN HCOOH HCHO HOOH COS OCS HCOOK KHS HOF HOI ICN IF'.split(' '));
const DEUTERATED = /^(?:[CNOSBP]H?D|D[OSNCFI]H?|CDO|HDO|HOD|CDH|NHD)$/;
export function plausibleFormula(text, counts) {
  if (/[A-Za-z)\]]1(?!\d)/.test(text)) return false; // N1, C1: numbered atoms, not a count
  if (/^C\d+$/.test(text)) return text === 'C60' || text === 'C70'; // C8 is a chain length or a position
  if (counts.Ar && Object.keys(counts).length > 1) return false; // OAr: an aryl group, not argon
  if (/NHS$|^SHN|OAt$|^S?I(?:Pr|Mes|Cy|Ad|tBu|Dipp|Xyl)/.test(text)) return false; // CO2NHS, OAt; IPr and SIMes are carbenes, not iodine
  const one = /^([A-Z][a-z]?[a-z]*)\d+$/.exec(text);
  if (one && resolveAbbr(one[1]) && !isElement(one[1])) return false; // Cy3, Ph3: several groups with nothing to hold them
  if (/[A-Z]DI/.test(text)) return false; // NDI2, PDI: an imide
  const plain = !/[a-z\d()[\]]/.test(text);
  if ((counts.D || counts.T) && plain) return DEUTERATED.test(text);
  return !plain || text.length < 3 || CAPITAL_GROUP.test(text) || CAPITAL_LEFT.test(text) || CAPITAL_MIXED.test(text) || CAPITAL_SPECIES.has(text);
}

// The charge at the end of a condensed label: CO2-, NMe3+, SO4-2, and SO42-
// where the last figure can only belong to the charge.
export function splitCharge(text) {
  if (/(?:\)|C[nmxy]H|[A-Za-z]L)\d*[nmxy][+-]\d+$/.test(text)) return { body: text, charge: 0 }; // (CH2)n-1
  const raised = /\^(?:\{(\d*)([+-])\}|(\d*)([+-]))$/.exec(text);
  if (raised) return { body: text.slice(0, raised.index), charge: ((raised[2] || raised[4]) === '+' ? 1 : -1) * Number(raised[1] || raised[3] || 1) };
  const ion = /^(\[.*\])([2-9])([+-])$/.exec(text);
  if (ion) return { body: ion[1], charge: (ion[3] === '+' ? 1 : -1) * +ion[2] }; // [Ru(bpy)3]2+
  const two = /^(.*(?:O[2-9]|(?:F|Cl|Br|I|\)|\])[2-6]))([2-4])([+-])$/.exec(text);
  const range = /(\d+)-(\d+)$/.exec(text);
  if (range && +range[2] > +range[1]) return { body: text, charge: 0 }; // R1-6, X1-3
  if (two && !/ArF2$/.test(two[1])) return { body: two[1], charge: (two[3] === '+' ? 1 : -1) * +two[2] };
  const m = /([+-])(\d?)$/.exec(text);
  return m && !(m[2] && SYMBOL.test(text.slice(0, m.index))) /* X-1, Y-27632 */ ? { body: text.slice(0, m.index), charge: (m[1] === '+' ? 1 : -1) * Number(m[2] || 1) } : { body: text, charge: 0 };
}

const ORDERS = new Map();
function labelOrder(body, charge, bonds) {
  const key = [body, charge, bonds].join(' ');
  let order = ORDERS.get(key);
  if (order === undefined) {
    if (ORDERS.size > 2000) ORDERS.clear();
    ORDERS.set(key, order = body.length > 60 ? null : readLabel(tokenizeDisplay(body), ABBR_NAMES, charge, bonds));
  }
  return order;
}

// C5H4N, C7H4NS, C5H9O: the sum formula of a ring, written the same on both
// sides. (C6H4NO2 is one group behind another and turns round, as C6H5O does.)
const SUM = /^C(?!6H5)\d+H\d+(?:(?:[NOSPB]|Se|Si)\d*)+$/;

// How a label is written beside its bond: {text, charge, numbers}. The text is
// the label without its charge, turned round where the bond is at the other
// end; numbers: 'count' CO₂R, 'index' R¹, 'plain' Cy5, a word.
// kind: what atomKind says of the atom; bonds: the sum of its bond orders, 0 for
// a dative one; free: a molecule of its own, left as typed; typed: the drawing
// asks for the text as it is.
// a number behind R, Ar, X or L that is a name (O-R1, (R2)n, R1-6, L1-Pd), and
// figures that count atoms ((CH2)n, CO2NHS, N=CPh2, C1-6alkyl)
const NAMED = /(?:^|[^A-Za-z])(?:R['′″]*|Ar|[XYZLQEG])\d/, COUNTED = /C[nmxy]H|[CN]H\d|[CSPN]O\d|(?:[CPB]|As|Sb)F\d|C\d+H\d|ArF\d|\)\d|=[A-Z][a-zA-Z]*\d|C\d+-C?\d+[- ]?[a-z]{3}/;
const CAPITAL_R = /^(?:(?:NH|CH|CO|CS|SO|O|S|N|C)+R|R(?:HN|HC|OC|SC|OS|NH|CH|CO|SO|O|S|N|C)+)$/;
export function labelText(label, kind, left = false, { bonds = 1, free = false, typed = false } = {}) {
  if (kind.kind === 'abbr') {
    const text = left ? leftLabel(label, kind.abbr) : (label !== kind.abbr.key && fromFarEnd(label)) || label;
    const numbers = kind.abbr.nick && (GENERIC_RE.test(label) || labelOrder(label, 0, 1)?.index) ? 'index' : 'count'; // an own Ar1 is written like R1
    return text.endsWith('+') ? { text: text.slice(0, -1), charge: 1, numbers } : { text, charge: 0, numbers };
  }
  if (GENERIC_RE.test(label)) return { text: label, charge: 0, numbers: 'index' };
  const { body, charge } = splitCharge(label), order = labelOrder(body, charge, free ? 0 : bonds);
  if (SUM.test(body) && (order?.back || !order?.read || order.tokens === 1)) return { text: body, charge, numbers: 'count' };
  const words = /^[A-Z]+$/.test(body);
  const letters = body.replace(/EWG|EDG|PG|LG/g, '');
  if (kind.kind === 'generic') {
    // a formula with R, Ar or X in it, not a word or name that has such letters
    const formula = order?.read && (order.symbol || /\)_?\{?\d*[nmxy]/.test(body)) && order.whole && (words && body.length > 2 ? CAPITAL_R.test(body.replace(/PG|LG/, 'R')) : /[a-z]|R/.test(letters) || /^[CHNOSPBFIXYZML\d()]+$/.test(letters));
    if (!formula) {
      const numbers = NAMED.test(label) || order?.index ? 'index' : order && order.tokens > 1 && /[a-z(]/.test(body) || COUNTED.test(body) ? 'count' : 'plain';
      return charge && numbers === 'count' && /[)\]]\d*$/.test(body) ? { text: body, charge, numbers } : { text: label, charge: 0, numbers }; // Ru(bpy)32+
    }
    if (words && order.back && !left) return { text: body, charge, numbers: 'count' };
  }
  const text = free || typed || order?.stays ? body : !order ? (left ? reverseLabel(body) : body) : order.back ? (left ? body : order.forward) : left ? reverseLabel(body) : body;
  return { text, charge, numbers: order?.index ? 'index' : 'count' };
}

// ------------------------------------------------------------------
// ^a raises and _4 lowers in a label as in a text: R^a, BAr^F_4, C_{1-6}alkyl;
// \^ is the sign itself. What labels raise and lower anyway (CO2Me, 13C, R1)
// needs no marks.
export function markAt(text, i) {
  const c = text[i];
  if (c === '\\' && /[\\^_{}]/.test(text[i + 1] || '')) return { s: text[i + 1], at: i + 1, end: i + 2 };
  if (c !== '^' && c !== '_') return null;
  const up = c === '^', rest = text.slice(i + 1), m = /^\{([^{}]+)\}/.exec(rest);
  if (m) return { up, down: !up, s: m[1], at: i + 2, end: i + 1 + m[0].length };
  const short = (up ? /^(?:\d+[+−-]?|[+−-]|[A-Za-z*])/ : /^(?:\d+|[a-z]{1,3}(?![a-z])|[A-Z](?![a-z]))/).exec(rest); // (not my_label)
  return short && { up, down: !up, s: short[0], at: i + 1, end: i + 1 + short[0].length };
}
// text raised (up: true), lowered (false) or on the line (null), in marks;
// next: what follows it
export function marked(text, up, next = '') {
  if (up === null) { let out = ''; for (let i = 0; i < text.length; i++) out += (markAt(text + next, i) ? '\\' : '') + text[i]; return out; }
  if (/[{}]/.test(text)) return marked(text, null);
  const short = (up ? '^' : '_') + text;
  return markAt(short + next, 0)?.s === text ? short : `${short[0]}{${text}}`;
}
// the letters of a label alone
export const withoutMarks = (text) => { let out = ''; for (let i = 0; i < text.length;) { const m = markAt(text, i); out += m ? m.s : text[i]; i = m ? m.end : i + 1; } return out; };
// Pasted labels may carry real raised and lowered characters: ¹⁵N, CO₂Me, Rᵃ.
const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂᵅᵝᵞᵟᶿᵠᵡ', RAISED_AS = '0123456789+-=()abcdefghijklmnoprstuvwxyzABDEGHIJKLMNOPRTUVWαβγδθφχ';
const LOWERED = '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵦᵧᵨᵩᵪ', LOWERED_AS = '0123456789+-=()aehijklmnoprstuvxβγρφχ';
const SCRIPTS = new RegExp(`[${RAISED}]+|[${LOWERED}]+`, 'g');
// how a label looks, as one string
const look = (text, opts) => labelRuns(text, opts).map((r) => (r.sup ? '^' : r.sub ? '_' : '') + r.s.replace(/–/g, '−')).join('|');
const sides = (text) => [false, true].map((left) => { const t = labelText(text, { kind: 'generic' }, left); return look(t.text, t) + t.charge; }).join(' ');
// an element with its mass number, hydrogens and charge
const ELEMENT_MARKS = /^(?:\^\{?\d+\}?)?(?:H(?:_?\{?\d+\}?)?)?[A-Z][a-z]?(?:H(?:_?\{?\d+\}?)?)?(?:\^\{?\d*[+-]\d*\}?|\d*[+-]\d*)?$/;
// The same label without the marks it does not need. house: R with a lowered
// figure, as ChemDraw writes it, is R¹ here.
export function plainScripts(text, { house = false } = {}) {
  let out = text.replace(SCRIPTS, (s, at) => { const up = RAISED.includes(s[0]); return marked([...s].map((c) => (up ? RAISED_AS : LOWERED_AS)[(up ? RAISED : LOWERED).indexOf(c)]).join(''), up, text[at + s.length]); });
  if (!/[\^_]/.test(out)) return out;
  out = out.replace(/−/g, '-').replace(/^H(?:_?\{?(\d+)\}?)?\^\{?(\d+)\}?([A-Z][a-z]?)$/, (all, n, iso, el) => iso + el + 'H' + (n || '')); // H₂¹⁵N
  out = out.replace(/\^(?:\{(\d*)([+-])\}|(\d*)([+-]))$/, (all, n, sign, m, plus, at) => { const q = n || m || '', c = sign || plus; return q && /[\d}]/.test(out[at - 1]) ? c + q : q + c; }); // SO4^{2-}
  const front = /^\^\{?(\d?[+-])\}?(?=.)/.exec(out); // ⁻O₃S, as it reads on the left
  if (front) return front[1] + plainScripts(out.slice(front[0].length), { house });
  const strip = (t, from) => { const m = markAt(t, from); return m ? t.slice(0, from) + m.s + t.slice(m.end) : t; };
  const marks = (t) => { const at = []; for (let i = 0; i < t.length; i++) { const m = markAt(t, i); if (m) { if (m.up || m.down) at.push(i); i = m.end - 1; } } return at; };
  let plain = out;
  if (marks(out).length > 24) return out;
  for (let at = marks(plain); at.length; at = marks(plain)) plain = strip(plain, at.at(-1));
  if (plain === out) return out;
  const kind = parseLabel(plain);
  if (!kind) return out;
  const known = (t) => { const { body, charge } = splitCharge(t); return look(body, { numbers: 'count' }).replace(/\|?\^\*/g, '*') + charge; };
  if (kind.kind === 'element' ? ELEMENT_MARKS.test(out) : kind.kind === 'generic' ? sides(plain) === sides(out) : known(plain) === known(out)) return plain;
  // one mark after the other, until none can go
  const needless = (at) => {
    const m = markAt(out, at), less = strip(out, at);
    return m.up && m.s.length === 1 && isAlkylPrefix(less, at) || m.down && house && /^\d+$/.test(m.s) && SYMBOL.test(INDEXED.exec(out.slice(0, at))?.[0] || '') || sides(less) === sides(out);
  };
  for (let at; (at = marks(out).findLast(needless)) !== undefined;) out = strip(out, at);
  return out;
}

// Parse what the user typed for an atom label.
// Returns { kind: 'element'|'abbr'|'generic'|'formula', ... }
export function parseLabel(raw) {
  let text = (raw || '').trim().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/([+-])\1+$/, (s, sign) => sign + s.length);
  if (!text) return null;
  // N+H: the charge before the hydrogen that stands under it (the - of N-H may be a bond)
  text = text.replace(/^(\d*)([A-Z][a-z]?)\+(H\d*)$/, (all, mass, el, h) => (isElement(el) ? mass + el + h + '+' : all));
  // Brackets explicitly select an element when an organic nickname such as
  // Ar (aryl), Ac (acetyl) or Ts (tosyl) uses the same spelling.
  const elemental = /^\[([A-Z][a-z]?)\]$/.exec(text);
  if (elemental && PREFER_ABBR.has(elemental[1])) return {kind:'element', el:elemental[1], iso:0, charge:0, hc:0};
  // lowercase single elements typed quickly: o, n, cl, br
  if (/^[a-z]{1,2}$/.test(text)) {
    const cap = text[0].toUpperCase() + text.slice(1);
    if (isElement(cap)) text = cap;
  }
  const ion = /^([DT])([+-])$/.exec(text);
  if (ion) return { kind: 'element', el: PSEUDO[ion[1]].el, iso: PSEUDO[ion[1]].iso, charge: ion[2] === '+' ? 1 : -1, hc: 0 };
  if (Object.hasOwn(PSEUDO, text)) return { kind: 'element', el: PSEUDO[text].el, iso: PSEUDO[text].iso, charge: 0, hc: null };
  const chargedPhosphine = /^(PPh3|Ph3P)\+$/.test(text);
  if (chargedPhosphine) return {kind:'abbr',key:'PPh3',charge:1};
  if (PREFER_ABBR.has(text)) {
    const ab0 = resolveAbbr(text);
    return ab0 ? { kind: 'abbr', key: ab0.key } : { kind: 'generic', text };
  }
  if (text === 'N2+' || text === '+N2') return { kind: 'abbr', key: 'N2+' }; // diazonium, not a nitrogen with two charges
  // azide, triiodide, ozonide, H3+: one atom cannot carry that charge
  if (/^(?:[NO]3-|(?:F|Cl|Br|I)[2-9]-|H[23]\+|O2\+)$/.test(text)) return { kind: 'formula', text, counts: formulaComposition(text.slice(0, -1)), charge: text.endsWith('+') ? 1 : -1 };
  // element with optional isotope, H count and charge: 13CH3, NH2, N+, NH3+, O-, S2-
  let m = /^(\d+)?([A-Z][a-z]?)(?:H(\d*))?(?:(\d*)([+-])|([+-])(\d*))?$/.exec(text);
  if (m && isElement(m[2])) {
    const el = m[2];
    const iso = m[1] ? +m[1] : 0;
    // (a mass number no atom can hold: kept as typed, as a label – not an
    // isotope cut down to another number, see MAX_ISO)
    if (iso > MAX_ISO || (m[1] && !iso)) return { kind: 'generic', text };
    const hc = m[3] !== undefined ? (m[3] === '' ? 1 : +m[3]) : null;
    // NH32+ is ambiguous. NH3+2 explicitly separates H count from charge.
    if (hc > 9 && m[5]) return {kind:'generic',text};
    let charge = 0;
    if (m[5]) charge = (m[5] === '+' ? 1 : -1) * (m[4] ? +m[4] : 1);
    else if (m[6]) charge = (m[6] === '+' ? 1 : -1) * (m[7] ? +m[7] : 1);
    if (hc > MAX_ATOM_H || Math.abs(charge) > MAX_ATOM_CHARGE) return { kind: 'generic', text };
    // "H" alone means hydrogen atom
    return { kind: 'element', el, iso, charge, hc, explicit: el === 'C' };
  }
  // left-facing hydrogens: HO, H2N, H3C, HS
  m = /^H(\d*)([A-Z][a-z]?)(?:([+-])(\d*))?$/.exec(text);
  if (m && isElement(m[2]) && m[2] !== 'H') {
    const hc = m[1] === '' ? 1 : +m[1];
    const charge = m[3] ? (m[3] === '+' ? 1 : -1) * (m[4] ? +m[4] : 1) : 0;
    if (hc > MAX_ATOM_H || Math.abs(charge) > MAX_ATOM_CHARGE) return { kind: 'generic', text };
    return { kind: 'element', el: m[2], iso: 0, charge, hc, explicit: m[2] === 'C' };
  }
  const ab = resolveAbbr(text);
  if (ab) return { kind: 'abbr', key: ab.key };
  if (GENERIC_RE.test(text)) return { kind: 'generic', text };
  const { body, charge } = splitCharge(text);
  const comp = formulaComposition(body);
  if (comp && Object.keys(comp).length && plausibleFormula(body, comp)) {
    if (Math.abs(charge) > MAX_ATOM_CHARGE) return { kind: 'generic', text };
    return { kind: 'formula', text, counts: comp, ...(charge ? { charge } : {}) };
  }
  if (LOOSE[text]) return { kind: 'abbr', key: LOOSE[text], loose: true };
  return { kind: 'generic', text };
}

// The label to keep for a text that a file shows on the left of its bond:
// MeO2C is CO2Me, −O2C is CO2-, a word such as PEG stays what it is.
export function labelFromLeft(shown) {
  const front = /^(\d?)([+-])(?=.)/.exec(shown), cut = front ? null : splitCharge(shown);
  const body = front ? shown.slice(front[0].length) : cut.body, sign = front ? front[2] + front[1] : shown.slice(cut.body.length);
  const turned = reverseLabel(body) + sign, known = resolveAbbr(turned);
  if (known) return known.left === shown && shown !== known.key ? known.key : shown === known.key && turned === known.left ? shown : turned;
  if (resolveAbbr(shown) || LOOSE[shown]) return shown;
  const order = labelOrder(body, splitCharge('C' + sign).charge, 1);
  if (SUM.test(body) && (order?.back || !order?.read || order.tokens === 1)) return shown;
  const kind = parseLabel(turned)?.kind;
  if (order?.read && order.back) return reverseLabel(order.forward) === body ? order.forward + sign : !front && kind === 'formula' && parseLabel(shown)?.kind === 'generic' ? turned : body + sign;
  if (!order?.read && kind !== 'formula') return body + sign;
  // NHS and MMTrO are words: kept as written unless they read that way turned round
  return kind !== 'generic' || labelText(turned, { kind }, true).text === body ? turned : shown;
}

// What a typed text is as a label: without marks it does not need, and a charge
// in front of its group (⁻O₃S, +H3N, not the dash of -OMe) kept behind it.
export function typedLabel(text) {
  const plain = plainScripts(text).replace(/^−/, '-'), raised = /^\s*(?:\^\{?\d?[+−-]|[²³]?[⁺⁻])/.test(text);
  if (!(raised ? /^\d?[+-]./ : /^(?:\+[A-Z(]|-(?:O[2-4][CSPB]|OOC|S2C))/).test(plain)) return plain;
  const label = labelFromLeft(plain);
  return parseLabel(label)?.kind !== 'generic' ? label : raised ? '^' + plain : plain;
}

// n-, i-, s-, t-, c- (cyclo) are italic only in front of an alkyl name
// (nBu, iPr, tBu, cHex…), never in TsO, MsO, SnBu3, SiMe3 or CsF.
// element symbols that win over a prefix reading (SnBu3 = Sn(Bu)3, SiPr3);
// others such as Pt in "PtBu3" or Ni in "NiPr2" are read as P(tBu)3, N(iPr)2
export function isAlkylPrefix(text, i) {
  const c = text[i];
  if (!'intsc'.includes(c) || !ALKYL_AFTER_PREFIX.test(text.slice(i + 1))) return false;
  const prev = text[i - 1];
  if (prev == null) return true;
  if (/[a-z]/.test(prev)) {
    // allowed right after a complete two-letter element: SitBu, SiiPr3
    const two = text.slice(i - 2, i);
    return i >= 2 && /^[A-Z][a-z]$/.test(two) && isElement(two);
  }
  if (/[A-Z]/.test(prev)) return !ELEMENT_BEFORE_PREFIX.has(prev + c);
  return true; // after a digit, bracket or start of a group
}

// Display tokens for an atom label string → runs with sub/superscripts.
// Digits directly after a letter or ')' become subscripts, a trailing
// charge becomes superscript, and alkyl prefixes (nBu, iPr, tBu) are italic.
// numbers (see labelText): 'index' raises those behind R, Ar, X … (R¹, as
// IUPAC writes them), 'plain' leaves all of them on the line.
// at: where a run begins in the text.
const INDEXED = /(?:R['′″]*|Ar|[A-Z]|PG|LG|EWG|EDG|Nu|Het|Hal)$/;
export function labelRuns(text, { numbers = 'count' } = {}) {
  const runs = [], plain = numbers === 'plain';
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    const mark = markAt(text, i);
    if (mark) {
      const s = mark.s.replace(/(\d)-(?=\d)/g, '$1–').replace(/-/g, '−'); // C₁₋₆, M⁻
      if (mark.down && WITH_LETTER.test(mark.s)) runs.push(...countRuns(mark.s, mark.at));
      else runs.push(mark.up ? { s, at: mark.at, sup: true } : mark.down ? { s, at: mark.at, sub: true } : { s: mark.s, at: mark.at });
      i = mark.end;
      continue;
    }
    const count = (!plain || text[i - 1] === ')') && letterCount(text, i);
    if (count) { runs.push(...countRuns(text.slice(i, count), i)); i = count; continue; }
    if (/\d/.test(c) && i > 0 && /[A-Za-z)\]'′″}]/.test(text[i - 1])) {
      let j = i;
      while (j < text.length && /\d/.test(text[j])) j++;
      // trailing "2+" style charge
      if (j === i + 1 && /[+-]/.test(text[j]) && j === text.length - 1) {
        runs.push({ s: text.slice(i, j) + (text[j] === '-' ? '−' : '+'), at: i, sup: true });
        i = j + 1;
        continue;
      }
      const symbol = numbers === 'index' && SYMBOL.test(INDEXED.exec(text.slice(0, i))?.[0] || '');
      const range = symbol && /^-\d+(?![A-Za-z])/.exec(text.slice(j)); // R1-6: R¹⁻⁶
      if (range) { runs.push({ s: text.slice(i, j) + range[0].replace('-', '–'), at: i, sup: true }); i = j + range[0].length; continue; }
      if (symbol && /^[a-z](?![A-Za-z])/.test(text.slice(j))) j++; // R1a
      const chain = !symbol && (text[i - 1] === ')' ? RANGE.test(text.slice(i)) && /^-\d+/ : !plain && /^-\d+(?=[- ]?[a-z]{3})/)?.exec?.(text.slice(j)); // (CH2)1-3, C1-6alkyl: C₁₋₆
      if (chain) { runs.push({ s: text.slice(i, j) + chain[0].replace('-', '–'), at: i, sub: true }); i = j + chain[0].length; continue; }
      runs.push({ s: text.slice(i, j), at: i, ...(plain ? {} : symbol ? { sup: true } : { sub: true }) });
      i = j;
      continue;
    }
    if (/[+-]/.test(c) && i === text.length - 1 && i > 0) {
      runs.push({ s: c === '-' ? '−' : '+', at: i, sup: true });
      i++;
      continue;
    }
    if (isAlkylPrefix(text, i)) {
      runs.push({ s: c, at: i, italic: true });
      i++;
      continue;
    }
    let j = i + 1;
    while (j < text.length && !/\d/.test(text[j]) && !markAt(text, j) && !isAlkylPrefix(text, j) && !letterCount(text, j) && !(/[+-]/.test(text[j]) && j === text.length - 1)) j++;
    runs.push({ s: text.slice(i, j), at: i });
    i = j;
  }
  // merge adjacent plain runs
  const merged = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && !last.sub && !last.sup && !last.italic && !r.sub && !r.sup && !r.italic && last.at + last.s.length === r.at) last.s += r.s;
    else merged.push({ ...r });
  }
  return merged;
}

// Index range [start, end) of the attachment element symbol within a label
// display string. For right-facing labels it's the first element symbol, for
// left-facing labels the last one.
export function anchorRange(text, leftFacing, numbers = 'count') {
  if (leftFacing && numbers !== 'index' && /(?:\d|_(?:\{[^{}]+\}|\w))$/.test(text)) { const at = text.length - (text.endsWith('}') ? 2 : 1); return [at, at + 1]; } // typed EtO2CCH2, C6F5: nothing over the bond
  const toks = tokenizeDisplay(text);
  let pos = 0;
  const spans = toks.map((tk) => { const s = { start: pos, len: tk.t.length, t: tk.t }; pos += tk.t.length + tk.n.length; return s; });
  const pick = leftFacing ? spans[spans.length - 1] : spans[0];
  if (!pick) return [0, 1];
  if (pick.t.startsWith('(')) return leftFacing ? [pick.start + pick.len - 1, pick.start + pick.len] : [pick.start, pick.start + 1];
  // multi-letter abbreviation: anchor on its first (right-facing) or last letter
  if (ABBR_NAMES[pick.t] && pick.t.length > 1) {
    return leftFacing ? [pick.start + pick.len - 1, pick.start + pick.len] : [pick.start, pick.start + 1];
  }
  return [pick.start, pick.start + pick.len];
}

