import { tr } from './locale-core.js';
import {sourceBlock} from './source-3d.js';
import {graphBudget} from './graph-limits.js';
import {reservedDataName,readAtomData,recoverAtomData,needsV3000Data} from './atom-data.js';
import { inspectUnits, recoverRepeats,repeatBox,validRepeatLabel,validRepeatConnect,MAX_SRU } from './repeat-units.js';
// MDL Molfile reader / writer (V2000, and V3000 for structures of more than
// 999 atoms or bonds, which V2000's three-digit counts cannot hold) and SDF
// helpers.

import { ELEMENTS, isElement, MAX_ISO, MAX_ATOM_CHARGE, MAX_ATOM_H } from './elements.js';
import { parseLabel, resolveAbbr, abbrMol } from './abbrev.js';
import { matchTopology } from './naming-graph-pattern.js';
import { kekulize, valenceList } from './smiles.js';
import { median } from './util.js';
import { definiteWedge, MAX_ATOM_LABEL } from './model.js';
import { halometalateElements } from './naming-halometalates.js';
import { bondValenceSums } from './bond-valence.js';

export class MolfileError extends Error {}

// A corrupt connection table must not be repaired by a permissive fallback:
// the resulting graph could have different atoms or connectivity.
function invalidMol(message) {
  const e = new MolfileError(tr('{0}，未导入该结构', message));
  e.integrity = true;
  return e;
}
const integer = (s) => typeof s === 'string' && /^[+-]?\d+$/.test(s.trim()) && Number.isSafeInteger(Number(s));
const numeric = (s) => typeof s === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s.trim()) && Number.isFinite(Number(s));

// Validate before coercion: parseInt must never turn a malformed property
// into a different, apparently valid molecule. Empty V2000 columns mean 0.
function intField(raw, field, min, max, empty = true) {
  if (raw == null || String(raw).trim() === '') {
    if (empty) return 0;
    throw invalidMol(tr('{0} 缺失', field));
  }
  const s = String(raw), n = Number(s);
  if (integer(s) && n > max && /\b(ISO|MASS)\b/.test(field)) throw invalidMol(tr('{0} 质量数 {1} 无效（可读入 1–{2}）', field, s.trim(), max));
  if (!integer(s) || n < min || n > max) throw invalidMol(tr('{0} 无效（{1}）', field, s.trim()));
  return n;
}
function unsupportedMol(feature) {
  const e = new MolfileError(tr('文件含{0}，无法完整保留此信息，未导入该结构', feature));
  e.unsupported = true;
  return e;
}
function queryField(value, field) {
  if (value) throw unsupportedMol(tr('查询条件 {0}', field));
}
function radicalValue(value, field) {
  if (value === 1) throw unsupportedMol(tr('{0} 单重态自由基', field));
  return value === 2 ? 1 : value === 3 ? 2 : 0;
}
function chargeValue(value, field) {
  // The native document supports -8..8. Reject instead of clamping on reopen.
  if (Math.abs(value) > MAX_ATOM_CHARGE) throw unsupportedMol(tr('{0} 超出 −{1} 至 +{2} 的电荷', field, MAX_ATOM_CHARGE, MAX_ATOM_CHARGE));
  return value;
}
function querySymbol(sym) {
  return ['A', 'Q', 'L', 'NOT'].includes(sym) || /^(?:NOT\s*)?\[/.test(sym);
}

function checkAlias(text) {
  if (text.length > MAX_ATOM_LABEL) throw unsupportedMol(tr('超过 {0} 个字符的原子标签', MAX_ATOM_LABEL));
  if (/[\x00-\x1f\x7f]/.test(text)) throw invalidMol(tr('原子标签含控制字符'));
}

// a mass number beyond what an atom can hold (see MAX_ISO) refuses the
// structure: it is not cut down to another isotope (the SMILES path reads
// RDKit's molblock, so it is checked here as well)
function checkIsotopes(atoms) {
  atoms.forEach((a, i) => {
    if (!a.iso || (Number.isSafeInteger(a.iso) && a.iso > 0 && a.iso <= MAX_ISO)) return;
    const e = new MolfileError(tr('第 {0} 个原子的质量数 {1} 无效（可读入 1–{2}），未导入该结构', i + 1, a.iso, MAX_ISO));
    e.unsupported = true;
    throw e;
  });
}

const CHG_CODE = { 1: 3, 2: 2, 3: 1, 4: 0, 5: -1, 6: -2, 7: -3 };

// Ordinary and aromatic bonds, and directional coordination bonds (type 9).
const BOND_TYPE_NAME = { 5: '“单键或双键”查询键', 6: '“单键或芳香键”查询键', 7: '“双键或芳香键”查询键', 8: '“任意键”查询键', 9: '配位键', 10: '氢键' };
function bondTypeError(t, n) {
  const what = BOND_TYPE_NAME[t] ? tr('{0}（键型 {1}）', tr(BOND_TYPE_NAME[t]), t) : Number.isFinite(t) ? tr('未知的键型 {0}', t) : tr('无法读取的键型');
  const e = new MolfileError(tr('第 {0} 根键是{1}，暂不支持此格式，未导入该结构', n, what));
  e.unsupported = true;
  return e;
}
const okBondType = (t) => t === 1 || t === 2 || t === 3 || t === 4 || t === 9;

// A metal atom's explicit parity cannot be reconstructed from the flat
// ordinary-bond representation of a homohalide ion.
function checkMetalParity(marked, atoms, bonds) {
  if (!marked.size) return;
  const neighbours = new Map([...marked].map(i => [i, [atoms[i]]]));
  for (const { a, b, order } of bonds) {
    if (order === 9 && (marked.has(a) || marked.has(b))) throw unsupportedMol(tr('配位中心或给体的原子立体标注'));
    neighbours.get(a)?.push(atoms[b]);
    neighbours.get(b)?.push(atoms[a]);
  }
  for (const group of neighbours.values()) {
    if (halometalateElements(group)) throw unsupportedMol(tr('配位金属中心的原子立体标注'));
  }
}

// A valence written in the file (V2000 vvv, V3000 VAL=) fixes the hydrogen
// count when it differs from the usual one (e.g. RDKit writes it for [PH]
// or a metal with no hydrogens): kept as a specified hydrogen count.
function applyValences(mol) {
  if (!mol.atoms.some((a) => a.val != null)) return;
  const sum = bondValenceSums(mol);
  mol.atoms.forEach((a, i) => {
    if (a.val == null) return;
    const val = a.val;
    delete a.val;
    if (a.label) return;
    const radAdj = a.rad === 1 ? 1 : a.rad === 2 ? 2 : 0;
    const h = val < 0 ? 0 : Math.max(0, val - sum[i]);
    if (h > MAX_ATOM_H) throw unsupportedMol(tr('显式氢数超过 {0} 的原子', MAX_ATOM_H));
    // the hydrogens a reader would give the atom by itself
    let def = 0;
    const vl = valenceList(a.el, a.charge || 0);
    if (vl && vl.length) for (const v of vl) if (v >= sum[i] + radAdj) { def = v - sum[i] - radAdj; break; }
    // Explicit zero valence on an isolated atom is meaningful even when
    // our implicit-H table also gives zero (e.g. RDKit's metal-ion state).
    // Without it a write/read can change the inferred radical electrons.
    if (h !== def || (val < 0 && sum[i] === 0)) a.hc = h;
  });
}

export const isCountsLine = line => !!line && /V[23]000\s*$/.test(line) && integer(line.slice(0, 3)) && integer(line.slice(3, 6));
export const isSdfSeparator = line => /^\$\$\$\$[ \t]*$/.test(line);

function molTitle(value) {
  const name = String(value || '').replace(/[\r\n]+/g, ' ');
  // Older readers may treat a marker in column one as a container header.
  return isSdfSeparator(name) || name==='OpenDraw Query' || /^\$(?:MDL|RXN|RGP)\b/.test(name) ? ' ' + name : name;
}

// Container signatures matter outside the connection table. A molecule
// with a normal three-line header may have exactly the same title.
function checkContainer(lines, ci) {
  if (ci === 3 && isCountsLine(lines[3])) return;
  const head = lines.slice(0, ci + 1).find(l => l.trim()) || '';
  if (/^\s*\$RXN\b/.test(head)) throw unsupportedMol(tr(' RXN 反应文件'));
  if (/^\s*\$(?:MDL|RGP)\b/.test(head)) throw unsupportedMol(tr(' R 基团查询文件（Rgfile）'));
}

// index of the counts line: normally line 4, but files whose empty header
// lines were stripped (or that carry extra lines) are common
function countsLineIndex(lines) {
  if (isCountsLine(lines[3])) return 3;
  for (let k = 0; k < Math.min(lines.length, 12); k++) if (isCountsLine(lines[k])) return k;
  return 3;
}

export function molEndIndex(lines) {
  const ci = countsLineIndex(lines);
  return lines.findIndex((line, i) => i > ci && /^M {2}END\s*$/.test(line));
}

export function isV3000(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  return /V3000/.test(lines[countsLineIndex(lines)] || '');
}

export function v2000ChiralFlag(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  return intField(lines[countsLineIndex(lines)]?.slice(12, 15), tr('计数行手性标志'), 0, 1);
}

export const mappingError = () => new MolfileError(tr('无法保留原子映射。请检查元素、同位素和每侧编号（1–999，不重复）。'));

function rxnNumber(raw) {
  if (!integer(raw) || Number(raw) < 0 || Number(raw) > 999) throw mappingError();
  return Number(raw);
}

function molLines(text, work) {
  work.check();
  work.take('chars', text.length);
  work.take('lines');
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) work.take('lines');
  return text.replace(/\r/g, '').split('\n');
}

export function parseMolfile(text, opts = {}) {
  const work = graphBudget(opts);
  const lines = molLines(text, work);
  const ci = countsLineIndex(lines);
  checkContainer(lines, ci);
  if (lines.length < ci + 2) throw new MolfileError(tr('MOL 文件不完整'));
  const name = ci >= 3 ? (lines[ci - 3] || '').trim() : '';
  const counts = lines[ci];
  if (/V3000/.test(counts)) return readV3000(lines, opts, work, ci);
  if (!/V2000\s*$/.test(counts) || !integer(counts.slice(0, 3)) || !integer(counts.slice(3, 6))) throw invalidMol(tr('无法读取 MOL 计数行'));
  const na = parseInt(counts.slice(0, 3), 10);
  const nb = parseInt(counts.slice(3, 6), 10);
  if (!(na >= 0) || !(nb >= 0)) throw new MolfileError(tr('无法读取原子/键数量'));
  work.take('atoms',na);
  work.take('bonds',nb);
  work.take('entities',na+nb);
  queryField(intField(counts.slice(6, 9), tr('计数行原子列表数'), 0, 999), tr('原子列表'));
  const chiralFlag = intField(counts.slice(12, 15), tr('计数行手性标志'), 0, 1);
  const L0 = ci + 1; // first atom line
  if (!lines.slice(L0 + na + nb).some(l => /^M {2}END\s*$/.test(l))) throw invalidMol(tr('MOL 文件缺少记录或结束标记'));
  const atoms = [], symbolIsotopes = [], rSymbols = new Set(), metalParity = new Set(), placeholders = new Set();
  let has3d = false;
  for (let i = 0; i < na; i++) {
    const l = lines[L0 + i] || '';
    let x = parseFloat(l.slice(0, 10)), y = parseFloat(l.slice(10, 20));
    if (Math.abs(parseFloat(l.slice(20, 30)) || 0) > 0) has3d = true;
    let sym = l.slice(31, 34).trim();
    let fields = [l.slice(34, 36), ...Array.from({ length: 11 }, (_, j) => l.slice(36 + j * 3, 39 + j * 3))];
    let validCoordinates = [l.slice(0, 10), l.slice(10, 20), l.slice(20, 30)].every(numeric);
    if (!sym || !validCoordinates) {
      const p = l.trim().split(/\s+/);
      x = Number(p[0]); y = Number(p[1]); sym = p[3]; fields = p.slice(4);
      if (numeric(p[2]) && Math.abs(Number(p[2])) > 0) has3d = true;
      validCoordinates = p.slice(0, 3).length === 3 && p.slice(0, 3).every(numeric);
    }
    if (!validCoordinates || !sym || /^\d/.test(sym) || /^M\s/.test(l)) throw invalidMol(tr('第 {0} 个原子行缺失或无效', i + 1));
    const f = (j, name, min, max) => intField(fields[j], tr('第 {0} 个原子 {1}', i + 1, name), min, max);
    const dd = f(0, 'mass difference', -3, 4), ccc = f(1, 'charge code', 0, 7), vvv = f(5, 'VAL', 0, 15);
    if (f(2, 'parity', 0, 3)) metalParity.add(i);
    queryField(f(3, 'HCOUNT', 0, 5), 'HCOUNT');
    queryField(f(4, 'STBOX', 0, 1), 'STBOX');
    queryField(f(6, 'H0', 0, 1), 'H0');
    if (opts.rxn && /^\s*\d{4,}/.test(l.slice(60))) throw mappingError(); // overflowing fixed-width map
    const map = opts.rxn ? rxnNumber(fields[9]?.trim() || '0') : f(9, 'atom mapping', 0, 999);
    const inv = f(10, 'INVRET', 0, 2), exact = f(11, 'EXACHG', 0, 1);
    if (opts.rxn) { if (inv || exact) opts.rxn.flags = true; }
    else if (map || inv || exact) throw unsupportedMol(tr('反应原子映射或反应标记'));
    if (querySymbol(sym)) throw unsupportedMol(tr('查询原子 {0}', sym));
    const a = { el: 'C', x, y: -y, charge: CHG_CODE[ccc] || 0, iso: 0, rad: ccc === 4 ? 1 : 0, label: null };
    if (map) a.rxnMap = map;
    if (vvv > 0 && vvv <= 15) a.val = vvv === 15 ? -1 : vvv;
    if (sym === 'D') { a.el = 'H'; a.iso = 2; }
    else if (sym === 'T') { a.el = 'H'; a.iso = 3; }
    else if (isElement(sym)) {
      a.el = sym;
      // mass difference is relative to the most common isotope (as RDKit reads it)
      if (dd) {
        a.iso = Math.round(ELEMENTS[sym].mono) + dd;
        if (a.iso < 1) throw invalidMol(tr('质量差产生了无效的同位素质量数'));
      }
    } else {
      a.label = sym === 'R#' ? 'R' : sym === '*' || sym === 'A' || sym === 'Q' || sym === 'L' ? (sym === '*' ? 'R' : sym) : sym;
    }
    atoms.push(a);
    if (sym === '*') placeholders.add(i);
    if (sym === 'R#') rSymbols.add(i + 1);
    symbolIsotopes.push(sym === 'D' ? 2 : sym === 'T' ? 3 : 0);
  }
  const bonds = [];
  const bondPairs = new Set();
  let aromatic = false;
  for (let i = 0; i < nb; i++) {
    const l = lines[L0 + na + i] || '';
    let a = parseInt(l.slice(0, 3), 10), b = parseInt(l.slice(3, 6), 10);
    let t = parseInt(l.slice(6, 9), 10), fields = [l.slice(9, 12), l.slice(15, 18), l.slice(18, 21)];
    let validBondFields = [l.slice(0,3),l.slice(3,6),l.slice(6,9)].every(integer);
    if (!validBondFields) {
      const p = l.trim().split(/\s+/);
      a = +p[0]; b = +p[1]; t = +p[2]; fields = [p[3], p[5], p[6]];
      validBondFields = p.length >= 3 && p.slice(0,3).every(integer);
    }
    if (!validBondFields || ![a, b, t].every(Number.isSafeInteger) || !atoms[a - 1] || !atoms[b - 1] || a === b) throw invalidMol(tr('第 {0} 根键的原子编号无效', i + 1));
    const pair = a < b ? `${a},${b}` : `${b},${a}`;
    if (bondPairs.has(pair)) throw invalidMol(tr('第 {0} 根键重复', i + 1));
    bondPairs.add(pair);
    if (!okBondType(t)) throw bondTypeError(t, i + 1);
    const s = intField(fields[0], tr('第 {0} 根键 stereo', i + 1), 0, 6);
    if (!(t === 1 ? [0, 1, 4, 6] : t === 2 ? [0, 3] : [0]).includes(s)) throw invalidMol(tr('第 {0} 根键的 stereo 与键型不符', i + 1));
    queryField(intField(fields[1], tr('第 {0} 根键 TOPO', i + 1), 0, 2), 'TOPO');
    if (intField(fields[2], tr('第 {0} 根键 RXCTR', i + 1), -1, 13)) {
      if (!opts.rxn) throw unsupportedMol(tr('反应中心标记 RXCTR'));
      opts.rxn.flags = true;
    }
    const bd = { a: a - 1, b: b - 1, order: 1, stereo: '', aromatic: false };
    if (t === 2) bd.order = 2;
    else if (t === 3) bd.order = 3;
    else if (t === 9) bd.order = 9;
    else if (t === 4) { bd.aromatic = true; aromatic = true; }
    if (bd.order === 1 && !bd.aromatic) {
      if (s === 1) bd.stereo = 'wedge';
      else if (s === 6) bd.stereo = 'hashw';
      else if (s === 4) bd.stereo = 'wavy';
    } else if (bd.order === 2 && s === 3) bd.stereo = 'either'; // cis / trans unknown (not to be read from the coordinates)
    bonds.push(bd);
  }
  // properties block
  const properties = { CHG: new Map(), RAD: new Map(), ISO: new Map() };
  const seenProperties = new Set();
  const rLabels = new Set();
  const aliases = new Set();
  let ignoredAliases = 0;
  const sgroups = new Map();
  for (let i = L0 + na + nb; i < lines.length; i++) {
    const l = lines[i];
    if (/^M {2}END\s*$/.test(l) || isSdfSeparator(l)) break;
    if (/^\$RGP\b/.test(l)) throw unsupportedMol(tr(' R 基团查询文件（Rgfile）'));
    if (/^[+-]?(?:\d|\.\d)/.test(l.trim())) throw invalidMol(tr('MOL 计数之后仍有未声明的原子或键记录'));
    if (l.startsWith('A  ')) {
      const idx = intField(l.slice(3, 6), tr('原子别名编号'), 1, na, false) - 1;
      const txt = (lines[i + 1] || '').trim();
      if (!atoms[idx] || !txt || /^M {2}/.test(txt) || isSdfSeparator(txt)) throw invalidMol(tr('原子别名记录无效'));
      if (aliases.has(idx)) throw invalidMol(tr('同一原子含多个别名'));
      aliases.add(idx);
      checkAlias(txt);
      // An A record on an element is a display alias. Parsing it as an
      // element or abbreviation would replace the connection-table atom.
      if (placeholders.has(idx)) atoms[idx].label = txt;
      else ignoredAliases++;
      i++;
      continue;
    }
    const tag = l.slice(0, 6);
    // " aaa vvv" pairs, read as words: a value wider than three digits (RDKit
    // writes [1500C] as "   1 1500") is read whole, not cut to "150"
    const entries = () => {
      const fields = l.slice(6).trim().split(/\s+/);
      if (!fields.every(integer)) throw invalidMol(tr('{0} 属性记录无效', tag.trim()));
      const w = fields.map(Number);
      if (w[0] < 0 || w.length !== 1 + 2 * w[0]) throw invalidMol(tr('{0} 属性数量不匹配', tag.trim()));
      const out = [];
      for (let k = 0; k < w[0]; k++) {
        if (!atoms[w[1 + 2 * k] - 1]) throw invalidMol(tr('{0} 引用了不存在的原子', tag.trim()));
        out.push([w[1 + 2 * k], w[2 + 2 * k]]);
      }
      return out;
    };
    if (['M  CHG', 'M  RAD', 'M  ISO'].includes(tag)) {
      const key = tag.slice(3), limits = { CHG: [-15, 15], RAD: [0, 3], ISO: [1, MAX_ISO] }[key];
      seenProperties.add(key);
      for (const [ai, val] of entries()) {
        intField(String(val), tr('原子 {0} {1}', ai, key), ...limits, false);
        if (properties[key].has(ai)) throw invalidMol(tr('原子 {0} 的 {1} 属性重复', ai, key));
        properties[key].set(ai, val);
      }
    } else if (['M  ALS', 'M  SUB', 'M  UNS', 'M  RBC', 'M  LIN', 'M  APO', 'M  AAL', 'M  LOG'].includes(tag)) {
      throw unsupportedMol(tr('查询或 R 基团条件 {0}', tag.trim()));
    } else if (tag === 'M  RGP') {
      for (const [ai, val] of entries()) {
        if (!rSymbols.has(ai) || val <= 0) throw invalidMol(tr('RGP 原子或 R 基团编号无效'));
        if (rLabels.has(ai)) throw unsupportedMol(tr('同一原子的多个 R 基团候选'));
        rLabels.add(ai); atoms[ai - 1].label = 'R' + val;
      }
    } else if (tag === 'M  STY') {
      const n = intField(l.slice(6, 9), tr('STY 分组数'), 1, 8, false);
      for (let k = 0; k < n; k++) {
        const id = intField(l.slice(10 + k * 8, 13 + k * 8), tr('STY 分组编号'), 1, 999, false);
        const type = l.slice(14 + k * 8, 17 + k * 8).trim();
        if (!/^[A-Z]{3}$/.test(type) || sgroups.has(id)) throw invalidMol(tr('STY 分组类型或编号无效'));
        sgroups.set(id, { type, atoms: [], bonds: [], label: null });
      }
    } else if (tag === 'M  SAL' || tag === 'M  SBL') {
      const id = intField(l.slice(7, 10), tr('{0} 分组编号', tag.trim()), 1, 999, false);
      const n = intField(l.slice(10, 13), tr('{0} 成员数', tag.trim()), 1, 15, false);
      const g = sgroups.get(id);
      if (!g) throw invalidMol(tr('{0} 引用了不存在的分组', tag.trim()));
      for (let k = 0; k < n; k++) (tag === 'M  SAL' ? g.atoms : g.bonds).push(intField(l.slice(14 + k * 4, 17 + k * 4), tr('{0} 成员编号', tag.trim()), 1, tag === 'M  SAL' ? na : nb, false) - 1);
    } else if(tag==='M  SCN'||tag==='M  SPL'){
      const n=intField(l.slice(6,9),tag,1,8,false);
      for(let k=0;k<n;k++){
        const id=intField(l.slice(10+k*8,13+k*8),tag,1,999,false),g=sgroups.get(id);
        if(!g)throw invalidMol(tr('STY 分组类型或编号无效'));
        const value=l.slice(14+k*8,17+k*8).trim();
        if(tag==='M  SPL'){
          if(g.parent!=null)g.unsupported=true;
          g.parent=intField(value,tag,1,999,false);
        }
        else {if(g.connect!=null||!validRepeatConnect(value))g.unsupported=true;g.connect=value;}
      }
    } else if (tag==='M  SDT'||tag==='M  SCD'||tag==='M  SED'){
      const id=intField(l.slice(7,10),tag,1,999,false),g=sgroups.get(id);
      if(!g||g.type!=='DAT')throw invalidMol(tr('{0} 引用了不存在的分组', tag.trim()));
      if(tag==='M  SDT'){
        // Field widths are in bytes. Decode a multibyte label only if the
        // descriptor still ends at a field boundary in UTF-8.
        const raw=new TextEncoder().encode(l.slice(11)),part=(a,b)=>new TextDecoder().decode(raw.slice(a,b)).trim();
        if(g.field!==undefined)throw invalidMol(tr('原子数据或关联原子无效。'));
        g.field=part(0,30);
        if(part(52)||reservedDataName(g.field))throw unsupportedMol(tr('查询或 R 基团条件 {0}',tag.trim()));
        if(!['','T'].includes(part(30,32))||part(32,52)||g.field.includes('\ufffd'))g.unsupported=true;
      }else{
        if(g.data!==undefined||!g.field)g.unsupported=true;
        const text=l.slice(11);
        if(text.length>69)g.unsupported=true;
        if(!g.unsupported){
          if(tag==='M  SCD'){
            g.chunk=(g.chunk||'')+text.padEnd(69);
            if(g.chunk.length>200)g.unsupported=true;
          }else{
            g.data=((g.chunk||'')+text).trimEnd();
            delete g.chunk;
          }
        }
      }
    } else if (tag === 'M  SMT') {
      const id = intField(l.slice(7, 10), tr('SMT 分组编号'), 1, 999, false);
      const g = sgroups.get(id);
      if (!g) throw invalidMol(tr('SMT 引用了不存在的分组'));
      g.label = l.slice(11).trim();
    } else if (/^M  /.test(l) && !['M  SDI','M  SDD','M  SCN','M  SST','M  SPL','M  SNC','M  SDS','M  SPA','M  SBT','M  SAP','M  SCL'].includes(tag)) {
      throw unsupportedMol(tr('MOL 属性 {0}', tag.trim()));
    }
  }
  // CHG and RAD together supersede the entire old charge/radical column,
  // regardless of property order or which atoms occur in each record.
  if (seenProperties.has('CHG') || seenProperties.has('RAD')) for (const a of atoms) { a.charge = 0; a.rad = 0; }
  // M ISO supersedes the mass-difference column, not the D/T atom symbols.
  // An explicit M ISO entry for that atom still takes precedence below.
  if (seenProperties.has('ISO')) atoms.forEach((a, i) => { a.iso = symbolIsotopes[i]; });
  for (const [ai, val] of properties.CHG) atoms[ai - 1].charge = chargeValue(val, tr('原子 {0} CHG', ai));
  for (const [ai, val] of properties.RAD) atoms[ai - 1].rad = radicalValue(val, tr('原子 {0} RAD', ai));
  for (const [ai, val] of properties.ISO) atoms[ai - 1].iso = val;
  const mol = { name, atoms, bonds, props: dataItems(lines) };
  if (ignoredAliases) mol.ignoredAliases = ignoredAliases;
  // RDKit uses a V2000 block as the depiction of a SMILES. Its flag is
  // incidental there: the SMILES itself already specifies the stereoisomer.
  if (!opts.smilesDepiction) {
    const absolute = opts.sourceChiralFlag ?? chiralFlag;
    const centers = [...new Set(bonds.filter(definiteWedge).map(b => b.a))];
    if (!absolute && centers.length) {
      for (const i of centers) atoms[i].mdlRelative = 1;
      mol.notes = ['stereo-groups'];
      mol.stereoGroups = [{ kind: 'and', n: 1, size: centers.length }];
    } else if (absolute && !centers.length) {
      for (const a of atoms) a.mdlChiral = true;
    }
  }
  checkMetalParity(metalParity, atoms, bonds);
  // Report nonrepresentable S-groups before any superatom collapse.
  if (has3d) mol.notes = [...(mol.notes || []), '3d'];
  recoverAtomData(mol,sgroups);
  recoverRepeats(mol,sgroups);
  const lost = [...new Set([...sgroups.values()].filter(g=>!g.retained).map((g) => g.type).filter((t) => t && t !== 'SUP'))];
  if (lost.length) {
    mol.notes = [...(mol.notes || []), 'sgroups'];
    mol.lostSgroups = lost;
    // atoms the dropped groups covered, to point at them later
    for (const g of sgroups.values()) if (!g.retained && g.type && g.type !== 'SUP') for (const i of g.atoms) if (atoms[i]) atoms[i].sgLost = true;
  }
  checkIsotopes(atoms);
  if (aromatic) kekulizeMol(mol, work);
  applyValences(mol);
  collapseSuperatoms(mol, sgroups);
  if(has3d&&!opts.rxn){
    const block=sourceBlock(lines,ci,mol.atoms.length);
    if(block)mol.source3d=block;
  }
  return mol;
}

// ------------------------------------------------------------------
// V3000: the connection table as "M  V30" records (a record may go on over
// several lines ending in "-"). Atoms, bonds, charges, isotopes, radicals,
// wedges and superatom abbreviations are read as from V2000.

// the words of a V3000 record; quoted strings and "(n …)" lists stay whole
function v30Words(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (i >= s.length) break;
    let j = i, depth = 0, q = false;
    for (; j < s.length; j++) {
      const c = s[j];
      if (c === '"') q = !q;
      else if (!q && c === '(') depth++;
      else if (!q && c === ')') { if (--depth < 0) throw invalidMol(tr('V3000 列表括号不匹配')); }
      else if (!q && depth <= 0 && /\s/.test(c)) break;
    }
    if (q || depth !== 0) throw invalidMol(tr('V3000 引号或列表未闭合'));
    out.push(s.slice(i, j));
    i = j;
  }
  return out;
}

const v30List = (v) => {
  if (v == null) return [];
  if (!/^\(.*\)$/.test(v)) throw invalidMol(tr('V3000 列表格式无效'));
  const words = v.slice(1, -1).trim().split(/\s+/);
  if (!words.every(integer) || Number(words[0]) !== words.length - 1) throw invalidMol(tr('V3000 列表数量不匹配'));
  return words.slice(1).map(Number);
};
const v30Str = (v) => (v && v.startsWith('"') && v.endsWith('"') ? v.slice(1, -1).replace(/""/g, '"') : v || '');

export function parseMolfileV3000(text, opts = {}) {
  const work = graphBudget(opts);
  const lines = molLines(text, work);
  const ci = countsLineIndex(lines);
  checkContainer(lines, ci);
  return readV3000(lines, opts, work, ci);
}

function readV3000(lines, opts, work, ci) {
  const name = ci >= 3 ? (lines[ci - 3] || '').trim() : '';
  const recs = [];
  let cur = null;
  let ended = false;
  for (let i = ci + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^M {2}END\s*$/.test(l)) { ended = true; break; }
    if (isSdfSeparator(l)) break;
    if (!l.startsWith('M  V30 ')) { if (l.trim()) throw invalidMol(tr('V3000 记录前缀无效')); continue; }
    let body = l.slice(7);
    const more = /-\s*$/.test(body);
    if (more) body = body.replace(/-\s*$/, '');
    cur = cur == null ? body : cur + body;
    if (!more) { recs.push(cur.trim()); cur = null; }
  }
  if (!ended || cur != null) throw invalidMol(tr('V3000 记录未完整结束'));
  const atoms = [], bonds = [], metalParity = new Set();
  const index = new Map(); // V3000 atom index → our index
  const placeholders = new Set();
  const bondIndices = new Map(), bondPairs = new Set(), blocks = [];
  let declared = null, atomBlocks = 0, bondBlocks = 0;
  const sgroups = new Map();
  const stereoGroups = []; // AND (STERAC) / OR (STEREL) groups: {kind, n, atoms}
  const groupByName = new Map(), stereoMembers = new Set();
  let mode = null, has3d = false, aromatic = false, seenAtoms = false, ctabs = 0, nBond = 0;
  for (const r of recs) {
    const m = /^(BEGIN|END)\s+(\w+)/.exec(r);
    if (m) {
      if (m[1] === 'BEGIN') {
        // R-group definitions and templates hold further structures: not read
        if (m[2] === 'RGROUP' || m[2] === 'TEMPLATE') { const e = new MolfileError(tr('文件含 V3000 {0}，暂不支持此格式，未导入该结构', m[2] === 'RGROUP' ? tr('R 基团定义（RGROUP）') : tr('模板（TEMPLATE）'))); e.unsupported = true; throw e; }
        if (!['CTAB', 'ATOM', 'BOND', 'SGROUP', 'COLLECTION'].includes(m[2])) throw unsupportedMol(tr('V3000 {0} 块', m[2]));
        if (m[2] === 'CTAB' && ++ctabs > 1) { const e = new MolfileError(tr('同一记录含多个 V3000 连接表，暂不支持此格式，未导入该结构')); e.unsupported = true; throw e; }
        if (m[2] !== 'CTAB' && blocks.at(-1) !== 'CTAB') throw invalidMol(tr('V3000 块嵌套无效'));
        if (m[2] === 'ATOM' && ++atomBlocks > 1 || m[2] === 'BOND' && ++bondBlocks > 1) throw invalidMol(tr('V3000 原子或键块重复'));
        blocks.push(m[2]);
      } else {
        if (blocks.pop() !== m[2]) throw invalidMol(tr('V3000 块结束不匹配'));
      }
      mode = m[1] === 'BEGIN' && ['ATOM', 'BOND', 'SGROUP', 'COLLECTION'].includes(m[2]) ? m[2] : null;
      if (m[1] === 'BEGIN' && m[2] === 'ATOM') seenAtoms = true;
      continue;
    }
    if (/^COUNTS\b/.test(r)) {
      const fields = r.split(/\s+/);
      if (declared || blocks.at(-1) !== 'CTAB' || fields.length < 6 || !fields.slice(1, 6).every(integer) || fields.slice(1, 6).some(x => Number(x) < 0) || Number(fields[5]) > 1) throw invalidMol(tr('V3000 COUNTS 记录无效'));
      if (Number(fields[4])) throw unsupportedMol(tr('V3000 三维约束'));
      if (fields.slice(6).some(x => !/^REGNO=\d+$/.test(x))) throw invalidMol(tr('V3000 COUNTS 附加字段无效'));
      declared = { atoms: Number(fields[1]), bonds: Number(fields[2]), sgroups: Number(fields[3]), chiral: Number(fields[5]) };
      work.fit('atoms',declared.atoms);
      work.fit('bonds',declared.bonds);
      work.fit('entities',declared.atoms+declared.bonds+declared.sgroups);
      continue;
    }
    if (!mode) {
      if (/^[+-]?(?:\d|\.\d)/.test(r)) throw invalidMol(tr('V3000 连接记录不在原子或键块内'));
      throw unsupportedMol(tr('V3000 记录 {0}', r.split(/\s/)[0]));
    }
    work.take('entities');
    if (mode === 'ATOM') work.take('atoms');
    if (mode === 'BOND') work.take('bonds');
    const w = v30Words(r);
    const kv = Object.create(null);
    const attrStart = mode === 'ATOM' ? 6 : mode === 'BOND' ? 4 : mode === 'SGROUP' ? 3 : 1;
    for (const x of w.slice(attrStart)) {
      const e = x.indexOf('='), key = x.slice(0, e).toUpperCase();
      if(mode==='SGROUP'&&key==='BRKXYZ'&&w[1]==='SRU'){
        const value=x.slice(e+1), list=value.slice(1,-1).trim().split(/\s+/);
        if(!value.startsWith('(')||!value.endsWith(')')||list[0]!=='9'||list.length!==10||
          list.slice(1).some(n=>!Number.isFinite(Number(n))))throw invalidMol(tr('V3000 列表数量不匹配'));
        continue; // regenerate bracket geometry at the live bond positions
      }
      if (e <= 0 || Object.hasOwn(kv, key)) throw invalidMol(tr('V3000 属性格式无效或重复'));
      kv[key] = x.slice(e + 1);
    }
    const propInt = (key, min, max) => kv[key] == null ? 0 : intField(kv[key], `V3000 ${mode} ${w[0]} ${key}`, min, max, false);
    if (mode === 'ATOM') {
      const idx = +w[0];
      let sym = v30Str(w[1]);
      if (querySymbol(sym)) throw unsupportedMol(tr('查询原子 {0}', sym));
      const x = parseFloat(w[2]), y = parseFloat(w[3]), z = parseFloat(w[4]);
      if (!declared || !integer(w[0]) || idx <= 0 || index.has(idx) || !sym || /^\d/.test(sym) || ![w[2],w[3],w[4]].every(numeric)) throw invalidMol(tr('V3000 原子行或编号无效'));
      const map = opts.rxn ? rxnNumber(w[5]) : intField(w[5], tr('V3000 原子 {0} mapping', idx), 0, Number.MAX_SAFE_INTEGER, false);
      if (map && !opts.rxn) throw unsupportedMol(tr('反应原子映射'));
      for (const key of Object.keys(kv)) if (!['CHG', 'RAD', 'MASS', 'VAL', 'CFG', 'RGROUPS', 'HCOUNT', 'SUBST', 'UNSAT', 'RBCNT', 'STBOX', 'INVRET', 'EXACHG'].includes(key)) throw unsupportedMol(tr('V3000 原子属性 {0}', key));
      for (const [key, min, max] of [['HCOUNT',-1,Number.MAX_SAFE_INTEGER], ['SUBST',-2,Number.MAX_SAFE_INTEGER], ['UNSAT',0,1], ['RBCNT',-2,Number.MAX_SAFE_INTEGER], ['STBOX',0,1]]) queryField(propInt(key,min,max), key);
      const inv = propInt('INVRET',0,2), exact = propInt('EXACHG',0,1);
      if (inv || exact) {
        if (!opts.rxn) throw unsupportedMol(tr('反应原子标记'));
        opts.rxn.flags = true;
      }
      if (propInt('CFG', 0, 3)) metalParity.add(atoms.length);
      if (Math.abs(z || 0) > 0) has3d = true;
      const a = { el: 'C', x, y: -y, charge: chargeValue(propInt('CHG', -15, 15), tr('原子 {0} CHG', idx)), iso: 0, rad: radicalValue(propInt('RAD', 0, 3), tr('原子 {0} RAD', idx)), label: null };
      if (map) a.rxnMap = map;
      const mass = propInt('MASS', 1, MAX_ISO), val = propInt('VAL', -1, 14);
      const rgroups = v30List(kv.RGROUPS);
      if (kv.RGROUPS != null && (sym !== 'R#' || !rgroups.length || rgroups.some(n => n <= 0))) throw invalidMol(tr('V3000 RGROUPS 原子或编号无效'));
      if (rgroups.length > 1) throw unsupportedMol(tr('同一原子的多个 R 基团候选'));
      if (val) a.val = val;
      if (sym === 'D') { a.el = 'H'; a.iso = mass || 2; }
      else if (sym === 'T') { a.el = 'H'; a.iso = mass || 3; }
      else if (isElement(sym)) { a.el = sym; if (mass) a.iso = mass; }
      else if (sym === 'R#') a.label = 'R' + (rgroups[0] || '');
      else a.label = sym === '*' ? 'R' : sym;
      if (a.label) checkAlias(a.label);
      if (sym === '*') placeholders.add(atoms.length);
      index.set(idx, atoms.length);
      atoms.push(a);
    } else if (mode === 'BOND') {
      const t = +w[1], ia = index.get(+w[2]), ib = index.get(+w[3]);
      nBond++;
      if (!declared || !w.slice(0,4).every(integer) || +w[0] <= 0 || bondIndices.has(+w[0]) || ia == null || ib == null || ia === ib) throw invalidMol(tr('第 {0} 根 V3000 键的编号或端点无效', nBond));
      bondIndices.set(+w[0], bonds.length);
      const pair = ia < ib ? `${ia},${ib}` : `${ib},${ia}`;
      if (bondPairs.has(pair)) throw invalidMol(tr('V3000 重复连接键'));
      bondPairs.add(pair);
      if (!okBondType(t)) throw bondTypeError(t, nBond);
      const bd = { a: ia, b: ib, order: 1, stereo: '', aromatic: false };
      if (t === 2) bd.order = 2;
      else if (t === 3) bd.order = 3;
      else if (t === 9) bd.order = 9;
      else if (t === 4) { bd.aromatic = true; aromatic = true; }
      for (const key of Object.keys(kv)) if (!['CFG', 'TOPO', 'STBOX', 'RXCTR'].includes(key)) throw unsupportedMol(tr('V3000 键属性 {0}', key));
      queryField(propInt('TOPO', 0, 2), 'TOPO');
      queryField(propInt('STBOX', 0, 1), 'STBOX');
      if (propInt('RXCTR', -1, 13)) {
        if (!opts.rxn) throw unsupportedMol(tr('反应中心标记 RXCTR'));
        opts.rxn.flags = true;
      }
      const cfg = propInt('CFG', 0, 3);
      if (!(t === 1 ? [0, 1, 2, 3] : t === 2 ? [0, 2] : [0]).includes(cfg)) throw invalidMol(tr('第 {0} 根 V3000 键的 CFG 与键型不符', nBond));
      if (bd.order === 1 && !bd.aromatic) bd.stereo = cfg === 1 ? 'wedge' : cfg === 3 ? 'hashw' : cfg === 2 ? 'wavy' : '';
      else if (bd.order === 2 && cfg === 2) bd.stereo = 'either'; // cis / trans unknown
      bonds.push(bd);
    } else if (mode === 'SGROUP') {
      if (!integer(w[0]) || +w[0] <= 0 || sgroups.has(+w[0])) throw invalidMol(tr('V3000 S-group 编号无效或重复'));
      intField(w[2], tr('V3000 S-group 外部编号'), 0, Number.MAX_SAFE_INTEGER, false);
      const type = (w[1] || '').toUpperCase();
      if (!['SUP','MUL','SRU','MON','COP','CRO','MOD','MER','COM','MIX','FOR','DAT','ANY','GEN','GRA'].includes(type)) throw unsupportedMol(tr('V3000 S-group 类型 {0}', type));
      for (const key of Object.keys(kv)) if (!['ATOMS','XBONDS','CBONDS','PARENT','LABEL'].includes(key)&&
        !(type==='DAT'&&['FIELDNAME','FIELDDATA','FIELDDISP'].includes(key))&&
        !(type==='SRU'&&['CONNECT','BRKTYP','SUBTYPE'].includes(key))) throw unsupportedMol(tr('V3000 S-group 属性 {0}', key));
      const members = v30List(kv.ATOMS);
      if (members.some(n => !index.has(n)) || new Set(members).size !== members.length) throw invalidMol(tr('V3000 S-group 原子引用无效或重复'));
      const bondsFor = key => {
        const ids = v30List(kv[key]);
        if (ids.some(n => !bondIndices.has(n)) || new Set(ids).size !== ids.length) throw invalidMol(tr('V3000 S-group {0} 键引用无效或重复', key));
        return ids.map(n => bondIndices.get(n));
      };
      const crossing = bondsFor('XBONDS'), contained = bondsFor('CBONDS'), memberSet = new Set(members.map(n => index.get(n)));
      if (crossing.some(i => memberSet.has(bonds[i].a) === memberSet.has(bonds[i].b)) || contained.some(i => !memberSet.has(bonds[i].a) || !memberSet.has(bonds[i].b))) throw invalidMol(tr('V3000 S-group 键不符合交叉或包含关系'));
      if (contained.length && type !== 'DAT') throw invalidMol(tr('V3000 CBONDS 仅用于数据分组'));
      const g = { type, atoms: [...memberSet], bonds: crossing, parent: kv.PARENT == null ? null : propInt('PARENT', 1, Number.MAX_SAFE_INTEGER), label: kv.LABEL ? v30Str(kv.LABEL) : null };
      if(type==='DAT'){
        g.field=v30Str(kv.FIELDNAME);
        if(reservedDataName(g.field))throw unsupportedMol(tr('查询或 R 基团条件 {0}',g.field));
        if(kv.FIELDDATA!=null)g.data=v30Str(kv.FIELDDATA);
        if(contained.length)g.unsupported=true;
      }
      if(type==='SRU'){
        g.connect=kv.CONNECT==null?'EU':v30Str(kv.CONNECT);
        if(kv.SUBTYPE||!validRepeatConnect(g.connect))g.unsupported=true;
      }
      sgroups.set(+w[0], g);
    } else if (mode === 'COLLECTION') {
      // Positive native group IDs denote AND groups, negative IDs denote OR.
      const sm = /^MDLV30\/STE(ABS|RAC|REL)(\d*)$/i.exec(w[0] || '');
      if (!sm || Object.keys(kv).some(k => k !== 'ATOMS')) throw unsupportedMol(tr('V3000 COLLECTION 属性'));
      const members = v30List(kv.ATOMS);
      if (!members.length || members.some(n => !index.has(n)) || new Set(members).size !== members.length) throw invalidMol(tr('V3000 COLLECTION 原子编号无效'));
      for (const n of members) {
        if (stereoMembers.has(n)) throw invalidMol(tr('立体中心属于多个增强立体分组'));
        stereoMembers.add(n);
      }
      const type = sm[1].toUpperCase(), n = Number(sm[2] || 0);
      if (type !== 'ABS') {
        const name = type + n;
        let group = groupByName.get(name);
        if (!group) {
          group = { kind: type === 'RAC' ? 'and' : 'or', n, atoms: [], id: (type === 'RAC' ? 1 : -1) * (stereoGroups.length + 1) };
          groupByName.set(name, group);
          stereoGroups.push(group);
        }
        for (const atom of members) {
          const i = index.get(atom);
          group.atoms.push(i);
          atoms[i].mdlRelative = group.id;
        }
      }
    }
  }
  if (!seenAtoms || ctabs !== 1 || blocks.length || !declared || declared.atoms !== atoms.length || declared.bonds !== bonds.length || declared.sgroups !== sgroups.size || declared.bonds > 0 && bondBlocks !== 1) throw invalidMol(tr('V3000 计数、原子/键记录或必需块不匹配'));
  for (const [id, g] of sgroups) {
    const seen = new Set([id]);
    for (let p = g.parent; p != null; p = sgroups.get(p).parent) {
      if (!sgroups.has(p) || seen.has(p)) throw invalidMol(tr('V3000 S-group PARENT 引用不存在或形成循环'));
      seen.add(p);
    }
  }
  const mol = { name, atoms, bonds, props: dataItems(lines) };
  if (has3d) mol.notes = [...(mol.notes || []), '3d'];
  recoverAtomData(mol,sgroups);
  recoverRepeats(mol,sgroups);
  const lost = [...new Set([...sgroups.values()].filter(g=>!g.retained).map((g) => g.type).filter((t) => t && t !== 'SUP'))];
  if (lost.length) {
    mol.notes = [...(mol.notes || []), 'sgroups'];
    mol.lostSgroups = lost;
    for (const g of sgroups.values()) if (!g.retained && g.type && g.type !== 'SUP') for (const i of g.atoms) if (atoms[i]) atoms[i].sgLost = true;
  }
  if (stereoGroups.length) {
    mol.notes = [...(mol.notes || []), 'stereo-groups'];
    mol.stereoGroups = stereoGroups.map((g) => ({ kind: g.kind, n: g.n, size: g.atoms.length }));
  }
  if (declared.chiral && !stereoGroups.length && !bonds.some(definiteWedge)) for (const a of atoms) a.mdlChiral = true;
  checkMetalParity(metalParity, atoms, bonds);
  checkIsotopes(atoms);
  if (aromatic) kekulizeMol(mol, work);
  applyValences(mol);
  collapseSuperatoms(mol, sgroups, placeholders);
  if(has3d&&!opts.rxn){
    const block=sourceBlock(lines,ci,mol.atoms.length);
    if(block)mol.source3d=block;
  }
  return mol;
}

// SD data items after "M  END":  "> <KEY>" (optionally with DTn / (ext. id)),
// value lines, blank line.
// CTfile Formats 2020, ch. 10. Registry numbers can directly abut
// <FIELD>; a following DT number does not replace that field's name.
export const sdfTaggedHeader = line => /^>[^<>\r\n]*<([^<>\r\n]*)>/.exec(line);
export const sdfNumberedHeader = line => /^>\s*(?:\d+\s*)?(?:\([^()]*\)\s*)*(DT\d+)\s*(?:\([^()]*\)\s*)*$/.exec(line);
// An empty line ends an item. A nonempty row can contain just spaces or
// tab separators (including a final empty column). Some writers pad the
// item separator with spaces immediately before a new SD header.
export const sdfValueLine = line => line.length>0;
export const paddedSdfBreak = (line,next) => /^ +$/.test(line)&&!!(sdfTaggedHeader(next)||sdfNumberedHeader(next));
function dataItems(lines, strict = true) {
  let i = molEndIndex(lines);
  let extraTable = false, orphan = 0;
  const props = [];
  if (i < 0) return props;
  for (i++; i < lines.length; i++) {
    const l = lines[i];
    if (isSdfSeparator(l)) break;
    // A missing $$$$ must never give the previous structure the following
    // record's identifiers. Lines inside an SD field are consumed below.
    if (strict && /^\$RGP\b/.test(l)) throw unsupportedMol(tr(' R 基团查询文件（Rgfile）'));
    if (isCountsLine(l)) extraTable = true;
    if (strict && extraTable && (/^M {2}END\s*$/.test(l) || l.startsWith('M  V30 BEGIN CTAB')))
      throw invalidMol(tr('同一记录含多个连接表。请用单独一行 $$$$ 分隔 SDF 记录'));
    if (!l.startsWith('>')) {
      if(l.trim()&&!orphan)orphan=i+1;
      continue;
    }
    const m = sdfTaggedHeader(l);
    const key = m ? m[1].trim() : (sdfNumberedHeader(l)?.[1] || /\bDT\d+\b/.exec(l)?.[0] || '');
    const vals = [];
    if (strict && !key) throw invalidMol(tr('{0} 属性记录无效','SDF'));
    while (i + 1 < lines.length && sdfValueLine(lines[i + 1]) && !isSdfSeparator(lines[i + 1])) {
      // A tag in a value without an intervening blank line is ambiguous.
      // Never turn a line from a free-text note into a chemical declaration.
      const next=lines[i+1];
      if(paddedSdfBreak(next,lines[i+2]||''))break;
      if(sdfTaggedHeader(next)||sdfNumberedHeader(next)){
        if(strict)throw invalidMol(tr('{0} 属性记录无效','SDF'));
        break;
      }
      vals.push(lines[++i]);
    }
    if (key) props.push([key, vals.join('\n')]);
  }
  if(strict&&orphan)throw invalidMol(tr('{0} 属性记录无效','SDF')+' ('+tr('第 {0} 行',orphan)+')');
  return props;
}

// record name and data fields of one SDF record (V2000 or V3000; also used
// when the structure had to be read through RDKit, which drops the data items)
export function sdfMeta(text, strict = false) {
  const lines = text.replace(/\r/g, '').split('\n');
  const ci = countsLineIndex(lines);
  return { name: ci >= 3 ? (lines[ci - 3] || '').trim() : '', props: dataItems(lines, strict) };
}

function kekulizeMol(mol, work) {
  const km = {
    atoms: mol.atoms.map((a) => ({ el: a.el, charge: a.charge, aromatic: false, bracket: false, hcount: 0 })),
    bonds: mol.bonds.map((b) => ({ a: b.a, b: b.b, order: b.order, aromatic: b.aromatic })),
    guessNH: true,
  };
  for (const b of km.bonds) if (b.aromatic) { km.atoms[b.a].aromatic = true; km.atoms[b.b].aromatic = true; }
  if (!kekulize(km, false, {graphBudget:work})) {
    const err = new MolfileError(tr('无法确定芳香键（键型 4）的双键位置，请在原程序中以 Kekulé 式（单双键交替）保存后再导入'));
    err.aromatic = true;
    throw err;
  }
  km.bonds.forEach((b, i) => { mol.bonds[i].order = b.order; mol.bonds[i].aromatic = false; });
  if (km.nhGuessed.length) {
    mol.notes = [...(mol.notes || []), 'nh-guess'];
    for (const i of km.nhGuessed) if (mol.atoms[i]) mol.atoms[i].nhGuess = true;
  }
}

// A SUP label is display metadata. Only replace a drawn subgraph if expanding
// that abbreviation recreates the same graph *at the same attachment atom*.
function matchesSuperatom(mol, g, links) {
  const p = parseLabel(g.label);
  if (p?.kind !== 'abbr' || p.charge || p.key === 'PPh3') return null;
  const ab = resolveAbbr(p.key), ref = ab && abbrMol(ab);
  if (!ref || ref.atoms.length !== g.atoms.length) return null;
  const members = new Set(g.atoms), edges = new Map();
  let root = null;
  for (const i of members) {
    const a = mol.atoms[i];
    if (a.label || a.iso || a.charge || a.rad || a.hc != null || a.nhGuess ||
        a.mdlRelative || a.mdlChiral || a.sgLost || a.rxnMap) return null;
    const entry = new Map();
    for (const b of links[i]) {
      if (b.stereo || b.order === 9) return null;
      const j = b.a === i ? b.b : b.a;
      if (members.has(j)) entry.set(j, b.order);
      else if (root == null && b.order === 1) root = i;
      else return null;
    }
    edges.set(i,entry);
  }
  if (root == null) return null;
  const reference = ref.atoms.map(()=>new Map());
  for (const {a,b,order} of ref.bonds) {
    reference[a].set(b,{order}); reference[b].set(a,{order});
  }
  const candidates = ref.atoms.map((a,k)=>{
    if (a.charge || a.iso || a.rad) return [];
    if (a.bracket) {
      const occupied = [...reference[k].values()].reduce((sum,b)=>sum+b.order, k === 0 ? 1 : 0);
      const valence = valenceList(a.el,0)?.find(n=>n>=occupied);
      if (valence == null || valence-occupied !== (a.hcount || 0)) return [];
    }
    return g.atoms.filter(i=>(k===0)===(i===root) && mol.atoms[i].el===a.el && edges.get(i).size===reference[k].size);
  });
  return matchTopology(candidates,reference,edges) ? root : null;
}

function collapseSuperatoms(mol, sgroups, placeholders = null) {
  if (!sgroups.size) return;
  const remove = new Set();
  const owner = new Set(), shared = new Set();
  const annotated=new Set((mol.dataGroups||[]).flatMap(g=>g.atoms));
  for (const g of sgroups.values()) {
    if(g.type==='DAT'&&g.retained)continue;
    for (const i of g.atoms) { if (owner.has(i)) shared.add(i); owner.add(i); }
  }
  const links = mol.atoms.map(()=>[]);
  for (const b of mol.bonds) { links[b.a].push(b); links[b.b].push(b); }
  for (const g of sgroups.values()) {
    // (atom numbers past the end of the atom block are ignored)
    g.atoms = g.atoms.filter((i) => Number.isInteger(i) && i >= 0 && i < mol.atoms.length);
    if (g.type !== 'SUP' || !g.label || !g.atoms.length) continue;
    if (g.atoms.some(i=>shared.has(i))) continue;
    // A single alias keeps its identity. Larger abbreviations could swallow
    // an individual annotated atom, so retain their full structure instead.
    if(g.atoms.length>1&&g.atoms.some(i=>annotated.has(i)))continue;
    const first = g.atoms[0];
    // Also support our V3000 writer's placeholder (*) with a single label.
    const pseudoAlias = g.atoms.length === 1 && placeholders?.has(first);
    if (pseudoAlias) checkAlias(g.label);
    const attach = pseudoAlias ? first : matchesSuperatom(mol,g,links);
    if (attach == null) { mol.expandedSup = (mol.expandedSup || 0) + 1; continue; }
    const at = mol.atoms[attach];
    at.label = g.label; at.el = 'C';
    for (const ai of g.atoms) if (ai !== attach) remove.add(ai);
  }
  if (!remove.size) return;
  const map = new Map();
  const atoms = [];
  mol.atoms.forEach((a, i) => { if (!remove.has(i)) { map.set(i, atoms.length); atoms.push(a); } });
  mol.bonds = mol.bonds.filter((b) => map.has(b.a) && map.has(b.b)).map((b) => ({ ...b, a: map.get(b.a), b: map.get(b.b) }));
  mol.atoms = atoms;
  for(const g of mol.dataGroups||[])g.atoms=g.atoms.map(i=>map.get(i));
  for(const unit of mol.repeatUnits||[])unit.atoms=unit.atoms.map(i=>map.get(i));
}

// split on "$$$$" lines without eating the next record's (often empty) name line
export function splitSdf(text) {
  return splitSdfNumbered(text).map((r) => r.text);
}

// the same, each record with its number in the file (counting records without
// a structure, which are left out, so that a message names the right one)
export function splitSdfNumbered(text, options) {
  const work = graphBudget(options), recs = [];
  work.fit('chars', text.length);
  const source = text.replace(/\r/g, '');
  let start = 0, n = 0;
  const add = (end) => {
    work.check();
    while(end>start&&source[end-1]==='\n')end--;
    const entry = source.slice(start, end);
    n++;
    if (!entry.trim()) return;
    work.take('records');
    recs.push({text:entry,n});
  };
  // Slice by separators, preserving the blank name at the start of a
  // molecule and its physical record number, without splitting every line.
  for (const m of source.matchAll(/^\$\$\$\$[ \t]*$/gm)) {
    add(m.index);
    start = m.index + m[0].length + 1;
  }
  if (start < source.length) add(source.length);
  return recs;
}

// Normalise a parsed molecule to the target bond length and centre.
export function normalizeMol(mol, bondLength, center = { x: 0, y: 0 }) {
  const ls = mol.bonds.map((b) => Math.hypot(mol.atoms[b.a].x - mol.atoms[b.b].x, mol.atoms[b.a].y - mol.atoms[b.b].y)).filter((x) => x > 1e-6);
  const m = ls.length ? median(ls) : 1.5;
  const k = bondLength / (m || 1.5);
  let cx = 0, cy = 0;
  for (const a of mol.atoms) { cx += a.x; cy += a.y; }
  cx /= mol.atoms.length || 1; cy /= mol.atoms.length || 1;
  for (const a of mol.atoms) { a.x = (a.x - cx) * k + center.x; a.y = (a.y - cy) * k + center.y; }
  return mol;
}

// ------------------------------------------------------------------
// writer: graph = {atoms:[{el,x,y,charge,iso,rad,dummy,alias}], bonds:[{a,b,order,stereo}]}
const pad = (s, n) => String(s).padStart(n, ' ');
const padR = (s, n) => String(s).padEnd(n, ' ');

// The valence to write for each atom (0: none), the total of its bonds and
// hydrogens, so that the hydrogen count survives (-1: zero valence):
//  - an atom whose count was set (by hand, or by a valence in a file it was
//    read from: hFixed) or got explicit H atoms (hExplicit): always, as readers
//    differ in what they would assume (and a count above the usual one, after
//    explicit H, would otherwise be topped up to the next usual valence);
//  - an atom with fewer hydrogens than a reader would give it (a bare [Si]);
//  - main-group elements with no valence data here (Pb, Bi, In, Tl, Ca …): no
//    hydrogens are added to them here, while other readers add some; tin, whose
//    usual valence other readers take as 2 before 4.
// Never for an atom at the edge of a part (a bond to outside it left out,
// `cut`): its open valence is the reader's to fill, as before.
function writtenValences(graph) {
  const sum = bondValenceSums(graph);
  return graph.atoms.map((a, i) => {
    if (a.dummy || a.h == null || a.cut) return 0;
    const vl = valenceList(a.el, a.charge || 0);
    const g = ELEMENTS[a.el]?.group;
    // Some CTfile readers assume valence 2 for Sb⁺ before 4. Always
    // encode it, even if it matches our implicit-H calculation.
    let need = !!(a.hFixed || a.hExplicit) || a.el === 'Sn' || (a.el==='Sb'&&a.charge===1) ||
      (!sum[i] && !a.charge && !a.h && ['Li','Na','K','Mg','Al','Ga'].includes(a.el)) ||
      (a.el==='B' && !a.charge && graph.bonds.some(b=>b.b===i && b.order===9));
    if (!need && (!vl || !vl.length)) need = g === 1 || g === 2 || (g >= 13 && g <= 16);
    if (!need && vl && vl.length) {
      const radAdj = a.rad === 1 ? 1 : a.rad === 2 ? 2 : 0;
      let def = null;
      for (const v of vl) if (v >= sum[i] + radAdj) { def = v - sum[i] - radAdj; break; }
      need = def != null && a.h < def;
    }
    if (!need) return 0;
    const val = sum[i] + a.h;
    return val === 0 ? -1 : val;
  });
}

function stereoScope(graph) {
  const wedged = new Set(graph.bonds.filter(definiteWedge).map(b => b.a));
  const absolute = [...wedged].filter(i => !graph.atoms[i].mdlRelative);
  const groups = new Map();
  let unwedge = false;
  graph.atoms.forEach((a, i) => {
    if (!a.mdlRelative) return;
    if (!wedged.has(i)) unwedge = true;
    if (!groups.has(a.mdlRelative)) groups.set(a.mdlRelative, []);
    groups.get(a.mdlRelative).push(i + 1);
  });
  // V2000 can encode one global AND group or one absolute configuration.
  const enhanced = groups.size > 1 || (groups.size && (absolute.length || unwedge || [...groups.keys()][0] < 0));
  const flag = !groups.size && (absolute.length || graph.atoms.some(a => a.mdlChiral)) ? 1 : 0;
  return { groups, absolute, enhanced, flag };
}

export function writeMolfile(graph, opts = {}) {
  validateWriteGraph(graph);
  const version = opts.version || 'auto';
  if (!['auto', 'V2000', 'V3000'].includes(version)) throw new MolfileError(tr('未知的 MOL 版本'));
  const stereo = stereoScope(graph);
  const reason = stereo.enhanced ? tr('立体分组超出 V2000 手性标志的表示范围') : v2000Limit(graph, opts);
  if (version === 'V2000' && reason) throw new MolfileError(tr('无法写成 V2000：{0}。请选择自动或 V3000', reason));
  // A single AND group fits the legacy "chiral flag off" convention.
  // Many readers (including the default RDKit reader) do not recreate an
  // enhanced group from that flag. Prefer explicit membership in Auto.
  if (version === 'V3000' || reason || (version==='auto'&&stereo.groups.size)) return writeMolfileV3000(graph, opts);
  const bl = opts.bondLength || 14.4;
  const k = 1.5 / bl;
  let cx = 0, cy = 0;
  for (const a of graph.atoms) { cx += a.x; cy += a.y; }
  cx /= graph.atoms.length || 1; cy /= graph.atoms.length || 1;
  const out = [];
  // name line: one line, and never read as the SDF record separator
  out.push(molTitle(opts.name));
  // IIPPPPPPPPMMDDYYHHmmdd: 2-char initials, 8-char program name, date, "2D"
  out.push('  OpenDraw' + dateStamp() + '2D'); // program name: 8 characters
  out.push('');
  out.push(`${pad(graph.atoms.length, 3)}${pad(graph.bonds.length, 3)}  0  0${pad(stereo.flag, 3)}  0  0  0  0  0999 V2000`);
  const vals = writtenValences(graph);
  graph.atoms.forEach((a, i) => {
    let sym = a.dummy ? rNumber(a)?'R#':'*' : a.el;
    if (!a.dummy && a.el === 'H' && a.iso === 2 && opts.useD) sym = 'D';
    const x = ((a.x - cx) * k).toFixed(4), y = (-(a.y - cy) * k).toFixed(4);
    const vvv = vals[i] < 0 ? 15 : vals[i]; // valence field: 15 = zero
    out.push(`${pad(x, 10)}${pad(y, 10)}${pad('0.0000', 10)} ${padR(sym, 3)} 0  0  0  0  0${pad(vvv, 3)}  0  0  0${pad(opts.reactionMap?.get(a.docId) || 0, 3)}  0  0`);
  });
  for (const b of graph.bonds) {
    let st = 0;
    if (b.order === 1) st = b.stereo === 'wedge' ? 1 : b.stereo === 'hashw' ? 6 : b.stereo === 'wavy' ? 4 : 0;
    else if (b.order === 2 && b.stereo === 'either') st = 3;
    out.push(`${pad(b.a + 1, 3)}${pad(b.b + 1, 3)}${pad(b.aromatic ? 4 : b.order || 1, 3)}${pad(st, 3)}`);
  }
  const prop = (tag, list) => {
    for (let i = 0; i < list.length; i += 8) {
      const chunk = list.slice(i, i + 8);
      out.push(`M  ${tag}${pad(chunk.length, 3)}` + chunk.map(([ai, val]) => ` ${pad(ai + 1, 3)} ${pad(val, 3)}`).join(''));
    }
  };
  const chg = [], iso = [], rad = [], rgp=[];
  graph.atoms.forEach((a, i) => {
    if (a.charge) chg.push([i, a.charge]);
    if (a.iso) iso.push([i, a.iso]);
    if (a.rad) rad.push([i, a.rad === 1 ? 2 : 3]);
    if(rNumber(a))rgp.push([i,rNumber(a)]);
  });
  prop('CHG', chg); prop('ISO', iso); prop('RAD', rad); prop('RGP',rgp);
  graph.atoms.forEach((a, i) => {
    if (a.alias&&!rNumber(a)) { out.push(`A  ${pad(i + 1, 3)}`); out.push(a.alias); }
  });
  const hierarchy=inspectUnits(graph).sort((a,b)=>a.depth-b.depth);
  for(const [i,n] of hierarchy.entries()){
    const {unit,cross}=n,id=pad(i+1,3);
    out.push('M  STY  1 '+id+' SRU','M  SCN  1 '+id+' '+padR(unit.connect,3));
    if(n.parent)out.push('M  SPL  1 '+id+' '+pad(hierarchy.indexOf(n.parent)+1,3));
    for(const [tag,list] of [['SAL',unit.atoms],['SBL',cross.map(x=>x.id)]]){
      for(let j=0;j<list.length;j+=15){
        const row=list.slice(j,j+15);
        out.push('M  '+tag+' '+id+pad(row.length,3)+row.map(k=>' '+pad(k+1,3)).join(''));
      }
    }
    for(const [l,r] of repeatBox(n,j=>graph.atoms[j],bl)?.bars||[]){
      const coords=[(l.x-cx)*k,(cy-l.y)*k,(r.x-cx)*k,(cy-r.y)*k].map(x=>x.toFixed(4));
      if(coords.every(s=>s.length<=10))out.push('M  SDI '+id+'  4'+coords.map(s=>pad(s,10)).join(''));
    }
    out.push('M  SMT '+id+' '+unit.label);
  }
  for(const [i,g] of (graph.dataGroups||[]).entries()){
    const id=pad(hierarchy.length+i+1,3);
    out.push('M  STY  1 '+id+' DAT');
    for(let j=0;j<g.atoms.length;j+=15){
      const row=g.atoms.slice(j,j+15);
      out.push('M  SAL '+id+pad(row.length,3)+row.map(k=>' '+pad(k+1,3)).join(''));
    }
    out.push('M  SDT '+id+' '+padR(g.name,30)+' T');
    for(let j=0;j<g.value.length;j+=69)
      out.push((j+69<g.value.length?'M  SCD ':'M  SED ')+id+' '+g.value.slice(j,j+69));
  }
  out.push('M  END');
  return out.join('\n') + '\n';
}

// The same structure as a V3000 record. A free-text label (an alias in V2000)
// is written as the atom type, quoted when needed, as V3000 does for pseudo
// atoms; readers that do not know it take a dummy atom carrying the text. A
// label that reads as an element (Ar, Y, Pd…) or as D / T / R# is written as
// "*" with a one-atom abbreviation S-group carrying the text, so it is not
// taken for that element.
const v30Quote = (t) => (/^[^\s"=()]+$/.test(t) ? t : '"' + t.replace(/"/g, '""') + '"');
// An unconditioned single R position has a standard encoding in both
// CTfile versions. Literal aliases R, R# and mixed labels stay literal.
const rNumber=a=>a.dummy&&!a.charge&&!a.iso&&!a.rad&&/^R[1-9]\d{0,2}$/.test(a.alias||'')?Number(a.alias.slice(1)):0;
const v30Clash = (t) => /^\d/.test(t) || isElement(t) || ['D', 'T', 'R#', '*'].includes(t) || querySymbol(t);
function wrapV30(line) {
  if (!line.startsWith('M  V30 ') || /^[\x20-\x7e]{0,80}$/.test(line)) return line;
  const parts = [];
  let part = '', bytes = 0;
  for (const c of line.slice(7)) {
    const code = c.codePointAt(0);
    const width = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    if (bytes + width > 72) {
      parts.push('M  V30 ' + part + '-');
      part = '';
      bytes = 0;
    }
    part += c;
    bytes += width;
  }
  return [...parts, 'M  V30 ' + part].join('\n');
}
export function writeMolfileV3000(graph, opts = {}) {
  validateWriteGraph(graph);
  const bl = opts.bondLength || 14.4;
  const k = 1.5 / bl;
  let cx = 0, cy = 0;
  for (const a of graph.atoms) { cx += a.x; cy += a.y; }
  cx /= graph.atoms.length || 1; cy /= graph.atoms.length || 1;
  const out = [];
  out.push(molTitle(opts.name));
  out.push('  OpenDraw' + dateStamp() + '2D');
  out.push('');
  out.push('  0  0  0     0  0            999 V3000');
  out.push('M  V30 BEGIN CTAB');
  const sup = []; // [atom number, label]
  const alias = (a, i) => {
    const t = String(a.alias || '').replace(/[\r\n]+/g, ' ').trim();
    if (!t) return '*';
    if (v30Clash(t)) { sup.push([i + 1, t]); return '*'; }
    return v30Quote(t);
  };
  const vals = writtenValences(graph);
  const atomLines = graph.atoms.map((a, i) => {
    let sym = a.dummy ? rNumber(a)?'R#':alias(a, i) : a.el;
    if (!a.dummy && a.el === 'H' && a.iso === 2 && opts.useD) sym = 'D';
    const x = ((a.x - cx) * k).toFixed(4), y = (-(a.y - cy) * k).toFixed(4);
    let l = `M  V30 ${i + 1} ${sym} ${x} ${y} 0 ${opts.reactionMap?.get(a.docId) || 0}`;
    if(rNumber(a))l+=` RGROUPS=(1 ${rNumber(a)})`;
    if (a.charge) l += ` CHG=${a.charge}`;
    if (a.rad) l += ` RAD=${a.rad === 1 ? 2 : 3}`;
    if (a.iso && !(sym === 'D')) l += ` MASS=${a.iso}`;
    if (vals[i]) l += ` VAL=${vals[i]}`;
    return l;
  });
  const stereo = stereoScope(graph);
  out.push(`M  V30 COUNTS ${graph.atoms.length} ${graph.bonds.length} ${sup.length+(graph.repeatUnits?.length||0)+(graph.dataGroups?.length||0)} 0 ${stereo.flag}`);
  out.push('M  V30 BEGIN ATOM');
  out.push(...atomLines);
  out.push('M  V30 END ATOM');
  if (graph.bonds.length) {
    out.push('M  V30 BEGIN BOND');
    graph.bonds.forEach((b, i) => {
      let l = `M  V30 ${i + 1} ${b.aromatic ? 4 : b.order || 1} ${b.a + 1} ${b.b + 1}`;
      if (b.order === 2 && b.stereo === 'either') l += ' CFG=2';
      if (b.order === 1) {
        const cfg = b.stereo === 'wedge' ? 1 : b.stereo === 'hashw' ? 3 : b.stereo === 'wavy' ? 2 : 0;
        if (cfg) l += ` CFG=${cfg}`;
      }
      out.push(l);
    });
    out.push('M  V30 END BOND');
  }
  if (sup.length||graph.repeatUnits?.length||graph.dataGroups?.length) {
    out.push('M  V30 BEGIN SGROUP');
    sup.forEach(([n, t], j) => out.push(`M  V30 ${j + 1} SUP 0 ATOMS=(1 ${n}) LABEL="${t.replace(/"/g, '""')}"`));
    const hierarchy=inspectUnits(graph).sort((a,b)=>a.depth-b.depth);
    for(const [i,n] of hierarchy.entries()){
      const {unit,cross}=n;
      const list=ids=>'('+ids.length+' '+ids.map(j=>j+1).join(' ')+')';
      let line='M  V30 '+(sup.length+i+1)+' SRU 0 ATOMS='+list(unit.atoms)+' XBONDS='+list(cross.map(x=>x.id))+
        ' CONNECT='+unit.connect+' LABEL='+unit.label;
      if(n.parent)line+=' PARENT='+(sup.length+hierarchy.indexOf(n.parent)+1);
      for(const [l,r] of repeatBox(n,j=>graph.atoms[j],bl)?.bars||[]){
        const xyz=p=>((p.x-cx)*k).toFixed(4)+' '+((cy-p.y)*k).toFixed(4)+' 0';
        line+=' BRKXYZ=(9 '+xyz(l)+' '+xyz(r)+' 0 0 0)';
      }
      out.push(line);
    }
    for(const [i,g] of (graph.dataGroups||[]).entries()){
      const value='"'+g.value.replace(/"/g,'""')+'"';
      out.push('M  V30 '+(sup.length+hierarchy.length+i+1)+' DAT 0 ATOMS=('+g.atoms.length+' '+
        g.atoms.map(n=>n+1).join(' ')+') FIELDNAME='+v30Quote(g.name)+' FIELDDATA='+value);
    }
    out.push('M  V30 END SGROUP');
  }
  if (stereo.groups.size) {
    out.push('M  V30 BEGIN COLLECTION');
    const collection = (type, members) => {
      let line = `M  V30 MDLV30/${type} ATOMS=(${members.length}`;
      for (const n of members) {
        if (line.length + String(n).length > 74) { out.push(line + ' -'); line = 'M  V30'; }
        line += ' ' + n;
      }
      out.push(line + ')');
    };
    let n = 0;
    for (const [id, members] of stereo.groups) collection((id > 0 ? 'STERAC' : 'STEREL') + ++n, members);
    if (stereo.absolute.length) collection('STEABS', stereo.absolute.map(i => i + 1));
    out.push('M  V30 END COLLECTION');
  }
  out.push('M  V30 END CTAB');
  out.push('M  END');
  return out.map(wrapV30).join('\n') + '\n';
}

function validateWriteGraph(graph) {
  const fail = (msg) => { throw new MolfileError(tr('无法导出 MOL：{0}', msg)); };
  if(graph.dataGroups!==undefined)readAtomData(graph.dataGroups,graph.atoms);
  if(graph.partialRepeat||graph.repeatUnits?.length>MAX_SRU||
    inspectUnits(graph).some(n=>!n.valid||!validRepeatLabel(n.unit.label)||!validRepeatConnect(n.unit.connect)))
    fail(tr('请检查重复单元及其两条跨界键'));
  for (const [i, a] of graph.atoms.entries()) {
    if (a.alias && /[\x00-\x1f\x7f]/.test(a.alias)) fail(tr('原子 {0} 的别名含有 MOL 不支持的控制字符', i + 1));
    if (a.alias && a.alias.length > MAX_ATOM_LABEL) fail(tr('原子 {0} 的别名超过 {1} 个字符', i + 1, MAX_ATOM_LABEL));
    if (![a.x, a.y].every(Number.isFinite)) fail(tr('原子 {0} 的坐标无效', i + 1));
    if (!a.dummy && !isElement(a.el)) fail(tr('原子 {0} 的元素无效', i + 1));
    for (const [key, min, max] of [['charge', -8, 8], ['iso', 0, MAX_ISO], ['rad', 0, 2]]) {
      const n = a[key] ?? 0;
      if (!Number.isSafeInteger(n) || n < min || n > max) fail(tr('原子 {0} 的 {1} 无效', i + 1, key));
    }
  }
  const pairs = new Set();
  for (const [i, b] of graph.bonds.entries()) {
    if (![b.a,b.b].every(n => Number.isSafeInteger(n) && graph.atoms[n]) || b.a === b.b || !okBondType(b.order ?? 1)) fail(tr('键 {0} 的端点或键型无效', i + 1));
    const pair = [b.a,b.b].sort((a,b)=>a-b).join(',');
    if (pairs.has(pair)) fail(tr('键 {0} 重复', i + 1));
    pairs.add(pair);
  }
  if (writtenValences(graph).some(v => !Number.isSafeInteger(v) || v < -1 || v > 14)) fail(tr('指定价态超出 MOL 可表示的范围'));
}

function v2000Limit(graph, opts) {
  if(needsV3000Data(graph))return tr('这些原子数据需要 V3000');
  if (graph.atoms.some(a => a.alias && (/^M {2}/.test(a.alias.trim()) || isSdfSeparator(a.alias.trim())))) return tr('此原子别名需要 V3000');
  if (graph.bonds.some(b => b.order === 9)) return tr('有向配位键需要 V3000');
  if (graph.atoms.length > 999 || graph.bonds.length > 999) return tr('原子或键超过 999 个');
  if (graph.atoms.some(a => a.iso > 999)) return tr('同位素质量数超出 V2000 字段宽度');
  if (!graph.atoms.length) return '';
  const k = 1.5 / (opts.bondLength || 14.4);
  const cx = graph.atoms.reduce((s,a)=>s+a.x,0) / graph.atoms.length;
  const cy = graph.atoms.reduce((s,a)=>s+a.y,0) / graph.atoms.length;
  if (graph.atoms.some(a => [k*(a.x-cx), k*(a.y-cy)].some(n => n.toFixed(4).length > 10))) return tr('坐标超出 V2000 字段宽度');
  return '';
}

function dateStamp() {
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  return p2(d.getMonth() + 1) + p2(d.getDate()) + String(d.getFullYear()).slice(2) + p2(d.getHours()) + p2(d.getMinutes());
}
