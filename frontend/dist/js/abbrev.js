// Abbreviations (superatoms), atom-label parsing and label token layout.

import { PSEUDO, isElement, atomicNumber, MAX_ISO, MAX_ATOM_CHARGE, MAX_ATOM_H } from './elements.js';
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
  CN: ['C#N'], NO2: ['[N+](=O)[O-]'], NO: ['N=O'], N3: ['N=[N+]=[N-]', 'N3'], NCO: ['N=C=O'], NCS: ['N=C=S'],
  CF3: ['C(F)(F)F'], CCl3: ['C(Cl)(Cl)Cl'], C2F5: ['C(F)(F)C(F)(F)F'], CHO: ['C=O'],
  COOH: ['C(=O)O'], CO2H: ['C(=O)O'], COOMe: ['C(=O)OC'], CO2Me: ['C(=O)OC'], COOEt: ['C(=O)OCC'], CO2Et: ['C(=O)OCC'],
  CO2tBu: ['C(=O)OC(C)(C)C'], CO2Bn: ['C(=O)OCc1ccccc1'], CONH2: ['C(N)=O'], CONMe2: ['C(=O)N(C)C'], COCl: ['C(=O)Cl'],
  'B(OH)2': ['B(O)O', '(HO)2B'], PPh2: ['P(c1ccccc1)c1ccccc1'], 'P(O)Ph2': ['P(=O)(c1ccccc1)c1ccccc1', 'Ph2(O)P'],
  'P(O)(OEt)2': ['P(=O)(OCC)OCC', '(EtO)2(O)P'], PPh3: ['[P](c1ccccc1)(c1ccccc1)c1ccccc1'], SnBu3: ['[Sn](CCCC)(CCCC)CCCC'],
  CH2OH: ['CO'], CH2OMe: ['COC'], CH2Cl: ['CCl'], CH2Br: ['CBr'], CH2NH2: ['CN'], CH2CH3: ['CC'], CH2Ph: ['Cc1ccccc1'],
  CH2CN: ['CC#N'], CH2CO2Me: ['CC(=O)OC'], OCH2Ph: ['OCc1ccccc1'], NHNH2: ['NN'], NHOH: ['NO'],
};

export const GENERIC_RE = /^(R\d*'*|R['′″]*\d*|Ar\d*'*|X\d*|Y\d*|Z\d*|Nu|E|Het|Q\d*|L\d*|M|Ln|PG\d*|LG|EWG|EDG|G\d*|\*)$/;

export const ABBR = Object.create(null);
// labels that collide with element symbols but almost always mean a group
const PREFER_ABBR = new Set(['Ac', 'Pr', 'Ar', 'Ts']);
const ALIAS = Object.create(null);
const ALKYL_AFTER_PREFIX = /^(Bu|Pr|Am|Pent|Pe|Hex|Hept|Hep|Oct|Non|Dec)(?![a-z])/;
const ELEMENT_BEFORE_PREFIX = new Set(['Sn', 'Si', 'Zn', 'Li', 'In', 'Bi', 'As', 'Cs', 'Os', 'Mn', 'Sc', 'Ac', 'Tc', 'Ts']);

function tokenizeDisplay(text) {
  // Tokens for reversing / rendering: abbreviation names, element symbols and
  // parenthesised groups, each followed by an optional count.
  const out = [];
  let i = 0;
  const names = Object.keys(ABBR_NAMES).sort((a, b) => b.length - a.length);
  while (i < text.length) {
    const c = text[i];
    if (c === '(') {
      let depth = 1, j = i + 1;
      while (j < text.length && depth) { if (text[j] === '(') depth++; else if (text[j] === ')') depth--; j++; }
      let k = j;
      while (k < text.length && /\d/.test(text[k])) k++;
      out.push({ t: text.slice(i, j), n: text.slice(j, k), group: true });
      i = k;
      continue;
    }
    let matched = null;
    for (const nm of names) if (text.startsWith(nm, i)) { matched = nm; break; }
    if (!matched) {
      const two = text.slice(i, i + 2);
      if (/^[A-Z][a-z]$/.test(two) && isElement(two) && !isAlkylPrefix(text, i + 1)) matched = two;
      else matched = c;
    }
    let k = i + matched.length;
    while (k < text.length && /\d/.test(text[k])) k++;
    out.push({ t: matched, n: text.slice(i + matched.length, k) });
    i = k;
  }
  return out;
}

// names used as single tokens when reversing condensed labels
const ABBR_NAMES = {};
['Me', 'Et', 'Pr', 'nPr', 'iPr', 'Bu', 'nBu', 'iBu', 'sBu', 'tBu', 'Cy', 'Ph', 'Bn', 'Bz', 'Ac', 'Piv', 'Ts', 'Ms', 'Tf', 'Ns',
  'Boc', 'Cbz', 'Fmoc', 'Alloc', 'Troc', 'TMS', 'TES', 'TBS', 'TBDMS', 'TIPS', 'TBDPS', 'PMB', 'MOM', 'SEM', 'THP', 'Tr', 'Trt',
  'Mes', 'Tol', 'pin', 'Phth', 'Ar'].forEach((n) => { ABBR_NAMES[n] = true; });

export function reverseLabel(text) {
  const toks = tokenizeDisplay(text);
  const rev = toks.reverse().map((tk) => {
    if (tk.group) {
      const inner = tk.t.slice(1, -1);
      return '(' + reverseLabel(inner) + ')' + tk.n;
    }
    return tk.t + tk.n;
  });
  return rev.join('');
}

for (const [key, [smi, left, aliases]] of Object.entries(DEF)) {
  ABBR[key] = { key, smiles: smi, left: left || reverseLabel(key), mol: null, comp: null };
  ALIAS[key] = key;
  for (const a of aliases || []) ALIAS[a] = key;
}
// left-facing forms also resolve to the abbreviation
for (const [key, ab] of Object.entries(ABBR)) if (!ALIAS[ab.left]) ALIAS[ab.left] = key;
// common alternative spellings
Object.assign(ALIAS, { MeO: 'OMe', EtO: 'OEt', AcO: 'OAc', HOOC: 'COOH', HO2C: 'CO2H', MeO2C: 'CO2Me', EtO2C: 'CO2Et', NC: 'CN', O2N: 'NO2', F3C: 'CF3', OHC: 'CHO' });

export function resolveAbbr(text) {
  if (text === 'PPh3+' || text === 'Ph3P+') return ABBR.PPh3;
  const k = ALIAS[text];
  return k ? ABBR[k] : null;
}

export function abbrComposition(ab) {
  if (!ab.comp) {
    try {
      ab.mol = parseSmiles(ab.smiles);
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
      if (text[i] === '(') {
        i++;
        sub = parseGroup();
        if (text[i] !== ')') return null;
        i++;
      } else {
        const m = /^[A-Z][a-z]?/.exec(text.slice(i));
        let name = null;
        // abbreviation tokens inside condensed formulas (e.g. CO2Me, CH2OAc)
        for (const nm of Object.keys(ABBR_NAMES).sort((a, b) => b.length - a.length)) {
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

// ------------------------------------------------------------------
// Parse what the user typed for an atom label.
// Returns { kind: 'element'|'abbr'|'generic'|'formula', ... }
export function parseLabel(raw) {
  let text = (raw || '').trim().replace(/\s+/g, '').replace(/[−–]/g, '-');
  if (!text) return null;
  // Brackets explicitly select an element when an organic nickname such as
  // Ar (aryl), Ac (acetyl) or Ts (tosyl) uses the same spelling.
  const elemental = /^\[([A-Z][a-z]?)\]$/.exec(text);
  if (elemental && PREFER_ABBR.has(elemental[1])) return {kind:'element', el:elemental[1], iso:0, charge:0, hc:0};
  // lowercase single elements typed quickly: o, n, cl, br
  if (/^[a-z]{1,2}$/.test(text)) {
    const cap = text[0].toUpperCase() + text.slice(1);
    if (isElement(cap)) text = cap;
  }
  if (Object.hasOwn(PSEUDO, text)) return { kind: 'element', el: PSEUDO[text].el, iso: PSEUDO[text].iso, charge: 0, hc: null };
  const chargedPhosphine = /^(PPh3|Ph3P)\+$/.test(text);
  if (chargedPhosphine) return {kind:'abbr',key:'PPh3',charge:1};
  if (PREFER_ABBR.has(text)) {
    const ab0 = resolveAbbr(text);
    return ab0 ? { kind: 'abbr', key: ab0.key } : { kind: 'generic', text };
  }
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
  const ionic = /([+-])(\d*)$/.exec(text);
  const comp = formulaComposition(ionic ? text.slice(0, ionic.index) : text);
  if (comp && Object.keys(comp).length) {
    const formula = {kind:'formula', text, counts:comp};
    if (ionic) formula.charge = (ionic[1] === '+' ? 1 : -1) * Number(ionic[2] || 1);
    if (Math.abs(formula.charge || 0) > MAX_ATOM_CHARGE) return { kind: 'generic', text };
    return formula;
  }
  return { kind: 'generic', text };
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
export function labelRuns(text, opts = {}) {
  const runs = [];
  const numSup = !!opts.generic; // R1 → R¹ (IUPAC: superscript for R-group numbers)
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (/\d/.test(c) && i > 0 && /[A-Za-z)\]]/.test(text[i - 1])) {
      let j = i;
      while (j < text.length && /\d/.test(text[j])) j++;
      // trailing "2+" style charge
      if (j < text.length && /[+-]/.test(text[j]) && j === text.length - 1) {
        runs.push({ s: text.slice(i, j) + (text[j] === '-' ? '−' : '+'), sup: true });
        i = j + 1;
        continue;
      }
      runs.push(numSup ? { s: text.slice(i, j), sup: true } : { s: text.slice(i, j), sub: true });
      i = j;
      continue;
    }
    if (/[+-]/.test(c) && i === text.length - 1 && i > 0) {
      runs.push({ s: c === '-' ? '−' : '+', sup: true });
      i++;
      continue;
    }
    if (isAlkylPrefix(text, i)) {
      runs.push({ s: c, italic: true });
      i++;
      continue;
    }
    let j = i + 1;
    while (j < text.length && !/\d/.test(text[j]) && !isAlkylPrefix(text, j) && !(/[+-]/.test(text[j]) && j === text.length - 1)) j++;
    runs.push({ s: text.slice(i, j) });
    i = j;
  }
  // merge adjacent plain runs
  const merged = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && !last.sub && !last.sup && !last.italic && !r.sub && !r.sup && !r.italic) last.s += r.s;
    else merged.push({ ...r });
  }
  return merged;
}

// Index range [start, end) of the attachment element symbol within a label
// display string. For right-facing labels it's the first element symbol, for
// left-facing labels the last one.
export function anchorRange(text, leftFacing) {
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

