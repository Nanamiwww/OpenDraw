import { tr } from './locale-core.js';
import {graphBudget,GraphLimitError} from './graph-limits.js';
// Minimal SMILES parser / writer used for abbreviation expansion, offline
// fallbacks and tests. Full canonicalisation and stereo come from RDKit.

import { ELEMENTS } from './elements.js';

const ORGANIC = new Set(['B', 'C', 'N', 'O', 'P', 'S', 'F', 'Cl', 'Br', 'I']);
const AROM_ORGANIC = new Set(['b', 'c', 'n', 'o', 'p', 's']);
const AROM_BRACKET = new Set(['b', 'c', 'n', 'o', 'p', 's', 'se', 'as', 'te']);

export class SmilesError extends Error {}

// Nonstandard bonding numbers in neutral, single-centre hydrides.
// Keep this separate from charged, oxo and heterocyclic parents.
export function hydrideLambda(el,n) {
  return ['P','As','Sb','Bi'].includes(el)?n===5:
    ['S','Se','Te'].includes(el)&&(n===4||n===6);
}

// Default valence (lowest allowed) for an element with a given formal charge.
export function valenceList(el, charge = 0) {
  const e = ELEMENTS[el];
  if (!e || !e.valences) return null;
  const g = e.group;
  if (el === 'P' && charge === 1) return [4];
  if (['Si','Ge','Sn'].includes(el) && charge === -2) return [2,6];
  if (el === 'Xe' && !charge) return [0,2,4,6,8];
  const out = e.valences.map((v) => {
    if (charge === 0) return v;
    if (g === 13) return v - charge; // B-: 4
    if (g === 14) return v - Math.abs(charge); // C+: 3, C-: 3
    if (g >= 15 && g <= 17) return v + charge; // N+: 4, O-: 1
    if (g === 1 || g === 2) return Math.max(0, v - Math.abs(charge));
    return v;
  }).filter((v) => v >= 0 && !(e.z >= 5 && e.z <= 9 && v > 4));
  // An isolated main-group metal does not denote its hydride. Explicit H
  // counts retain drawn metal hydrides independently of this default.
  if (!charge && ['Li','Na','K','Mg','Al','Ga'].includes(el)) out.unshift(0);
  // (a hypervalent anion of a heavier group-15 element: PF6⁻, SbF6⁻ – 6)
  if (g === 15 && charge === -1 && el !== 'N') for (const v of e.valences) if (!out.includes(v + 1)) out.push(v + 1);
  return out.sort((a, b) => a - b);
}

export function parseSmiles(str, { keepAromatic = false, limits, signal } = {}) {
  if (typeof str !== 'string' || str.length > 200000) throw new SmilesError(tr('SMILES 为空或超出读取长度上限'));
  const work = graphBudget({limits,signal});
  work.take('chars', str.length);
  const s = str.trim().split(/\s+/)[0];
  if (!s) throw new SmilesError(tr('空 SMILES'));
  const atoms = [];
  const bonds = [];
  const ringOpen = new Map();
  const stack = [];
  let prev = -1;
  let pendingBond = null; // '-', '=', '#', '$', ':', '/', '\\'
  let i = 0;
  let lastPosition = -1;
  const pairs = new Set();

  const addBond = (a, b, sym) => {
    const pair = a < b ? `${a},${b}` : `${b},${a}`;
    if (a === b || pairs.has(pair)) throw new SmilesError(tr('环闭合形成自连接或重复键'));
    if (bonds.length >= 20000) throw new SmilesError(tr('SMILES 超出读取键数上限'));
    work.take('bonds');
    pairs.add(pair);
    let order = 1, arom = false, dir = null;
    if (sym === '=') order = 2;
    else if (sym === '#') order = 3;
    else if (sym === '$') order = 4;
    else if (sym === ':') { order = 1; arom = true; }
    else if (sym === '/' || sym === '\\') dir = sym;
    else if (sym == null && atoms[a].aromatic && atoms[b].aromatic) arom = true;
    bonds.push({ a, b, order, aromatic: arom, dir, sym });
    atoms[a].nbrs.push(b);
    atoms[b].nbrs.push(a);
  };

  while (i < s.length) {
    if (i <= lastPosition) throw new SmilesError(tr('SMILES 读取位置无效'));
    lastPosition = i;
    const c = s[i];
    if (c === '(') { if (prev < 0 || pendingBond || stack.length >= 256) throw new SmilesError(tr('分支位置错误或嵌套过深')); stack.push(prev); i++; continue; }
    if (c === ')') { if (!stack.length || prev < 0 || pendingBond || s[i - 1] === '(') throw new SmilesError(tr('括号不匹配或分支为空')); prev = stack.pop(); i++; continue; }
    if ('-=#$:/\\'.includes(c)) { if (prev < 0 || pendingBond) throw new SmilesError(tr('键符号位置错误')); pendingBond = c; i++; continue; }
    if (c === '.') { if (prev < 0 || pendingBond || i === s.length - 1) throw new SmilesError(tr('组分分隔位置错误')); prev = -1; i++; continue; }
    if (c === '%' || (c >= '0' && c <= '9')) {
      let num;
      if (c === '%') {
        if (s[i + 1] === '(') {
          const j = s.indexOf(')', i + 2);
          const digits = j < 0 ? '' : s.slice(i + 2, j);
          if (!/^\d{1,5}$/.test(digits)) throw new SmilesError(tr('扩展环号未闭合或无效'));
          num = Number(digits); i = j + 1;
        } else {
          const digits = s.slice(i + 1, i + 3);
          if (!/^\d{2}$/.test(digits)) throw new SmilesError(tr('百分号后须为两位环号'));
          num = Number(digits); i += 3;
        }
      } else { num = +c; i++; }
      if (prev < 0) throw new SmilesError(tr('环闭合位置错误'));
      if (ringOpen.has(num)) {
        const { atom, bond } = ringOpen.get(num);
        const bondType = x => '-/\\'.includes(x) ? '-' : x;
        if (pendingBond && bond && bondType(pendingBond) !== bondType(bond)) throw new SmilesError(tr('环两端的键型不一致'));
        ringOpen.delete(num);
        const sym = pendingBond || bond;
        addBond(atom, prev, sym);
        // ring-closure neighbour order: replace placeholder
        const ph = atoms[atom].ringPlaceholders?.get(num);
        if (ph != null) {
          // the neighbour was appended at the end; move it to the placeholder slot
          const nb = atoms[atom].nbrs;
          nb.pop();
          nb[ph] = prev;
        }
      } else {
        ringOpen.set(num, { atom: prev, bond: pendingBond });
        const at = atoms[prev];
        at.ringPlaceholders = at.ringPlaceholders || new Map();
        at.ringPlaceholders.set(num, at.nbrs.length);
        at.nbrs.push(-1); // placeholder for chirality ordering
      }
      pendingBond = null;
      continue;
    }
    // atoms
    let atom = null;
    if (c === '[') {
      const j = s.indexOf(']', i);
      if (j < 0) throw new SmilesError(tr('方括号不匹配'));
      atom = parseBracket(s.slice(i + 1, j));
      i = j + 1;
    } else if (c === '*') {
      atom = { el: '*', aromatic: false, charge: 0, iso: 0, hcount: 0, bracket: false };
      i++;
    } else {
      let sym = s.slice(i, i + 2);
      if (sym === 'Cl' || sym === 'Br') { i += 2; atom = { el: sym, aromatic: false }; }
      else {
        sym = c; i++;
        if (ORGANIC.has(sym)) atom = { el: sym, aromatic: false };
        else if (AROM_ORGANIC.has(sym)) atom = { el: sym.toUpperCase(), aromatic: true };
        else throw new SmilesError(tr('无法识别的字符“{0}”', sym));
      }
      Object.assign(atom, { charge: 0, iso: 0, hcount: null, bracket: false });
    }
    atom.nbrs = [];
    if (atoms.length >= 10000) throw new SmilesError(tr('SMILES 超出读取原子数上限'));
    atom.idx = atoms.length;
    atoms.push(atom);
    const cur = atoms.length - 1;
    if (prev >= 0) addBond(prev, cur, pendingBond);
    pendingBond = null;
    prev = cur;
  }
  if (ringOpen.size) throw new SmilesError(tr('环闭合数字未配对'));
  if (stack.length) throw new SmilesError(tr('括号不匹配'));
  if (pendingBond) throw new SmilesError(tr('SMILES 末尾缺少键端原子'));
  // clean placeholders
  for (const a of atoms) a.nbrs = a.nbrs.filter((x) => x >= 0);
  const mol = { atoms, bonds };
  work.take('atoms', atoms.length);
  if (!kekulize(mol, keepAromatic, {graphBudget:work})) throw new SmilesError(tr('芳香键无法形成有效的单双键排列'));
  assignImplicitH(mol);
  return mol;
}

function parseBracket(t) {
  const m = /^(\d+)?(\*|[A-Z][a-z]?|se|as|te|[bcnops])(@@|@(?:TH[12]|AL[12]|SP[123]|TB\d+|OH\d+)?)?(?:H(\d*))?((?:[+-]\d*)|\++|-+)?(?::(\d+))?$/.exec(t);
  if (!m) throw new SmilesError(tr('无法解析方括号原子 [{0}]', t));
  const iso = m[1] ? +m[1] : 0;
  let sym = m[2];
  let aromatic = false;
  if (AROM_BRACKET.has(sym)) { aromatic = true; sym = sym.length === 1 ? sym.toUpperCase() : sym[0].toUpperCase() + sym[1]; }
  if (sym !== '*' && !ELEMENTS[sym]) throw new SmilesError(tr('未知元素 {0}', sym));
  let hcount = 0;
  if (m[4] !== undefined) hcount = m[4] === '' ? 1 : +m[4];
  let charge = 0;
  if (m[5]) {
    const q = m[5];
    if (/^\++$/.test(q)) charge = q.length;
    else if (/^-+$/.test(q)) charge = -q.length;
    else charge = (q[0] === '+' ? 1 : -1) * (q.length > 1 ? +q.slice(1) : 1);
  }
  return { el: sym, aromatic, iso, hcount, charge, chiral: m[3] || null, map: m[6] ? +m[6] : 0, bracket: true };
}

// Assign Kekulé double bonds to aromatic systems.
export function kekulize(mol, keepAromatic = false, options) {
  const { atoms, bonds } = mol;
  const aromBonds = bonds.filter((b) => b.aromatic);
  if (!aromBonds.length) return true;
  const adjB = atoms.map(() => []);
  bonds.forEach((b, k) => { adjB[b.a].push(k); adjB[b.b].push(k); });
  const need = atoms.map((a, i) => {
    if (!a.aromatic) return false;
    let nonArom = 0, arom = 0;
    for (const k of adjB[i]) { const b = bonds[k]; if (b.aromatic) arom++; else nonArom += b.order === 9 ? Number(b.b === i) : b.order; }
    const vl = valenceList(a.el, a.charge) || [];
    const h = a.bracket ? a.hcount : 0;
    for (const v of vl) {
      const free = v - nonArom - arom - h;
      if (free >= 0) return free >= 1;
    }
    return false;
  });
  // organic-subset atoms: implicit H fills remaining valence; an aromatic c with
  // two aromatic neighbours needs exactly one double bond.
  const cand = new Map();
  for (const b of aromBonds) {
    if (need[b.a] && need[b.b]) {
      if (!cand.has(b.a)) cand.set(b.a, []);
      if (!cand.has(b.b)) cand.set(b.b, []);
      cand.get(b.a).push(b);
      cand.get(b.b).push(b);
    }
  }
  const matched = new Map();
  const needed = atoms.flatMap((_, i) => need[i] ? [i] : []);
  for (const i of needed) if (!cand.has(i)) cand.set(i, []);
  mol.nhGuessed = [];
  const work = graphBudget(options);
  // Publish only complete assignments. On a limit error preserve the
  // source bond flags, so neither a retry nor the UI sees a partial guess.
  mol.kekuleFailed = true;
  const r = work.search((tick) => mol.guessNH ?
    guessNH(atoms, bonds, adjB, need, needed, cand, matched, work, tick) :
    {ok:solveMatching(needed, cand, matched, tick), nh:[]});
  if (!r.ok) return false;
  mol.nhGuessed = r.nh;
  for (const b of aromBonds) { b.order = 1; }
  for (const b of new Set(matched.values())) b.order = 2;
  mol.kekuleFailed = false;
  if (!keepAromatic) for (const b of aromBonds) b.aromatic = false;
  return true;
}

// Molfiles with aromatic bonds (type 4) carry no hydrogen counts, so which ring N
// bears an H has to be inferred. The rule is Hückel's: every aromatic ring (the
// individual rings of a fused system: chordless cycles of 3–8 aromatic bonds)
// should end up with 4n+2 π electrons, counted per atom as
//   1  an atom that takes a ring double bond,
//   2  a lone pair: O, S, Se, N–R, bridgehead N, N–H, C⁻,
//   0  an atom whose double bond is exocyclic to O/S/N (the C=O of a lactam), C⁺.
// "Optional" atoms can go either way: a two-connected N or P (pyridine-type =N– or
// pyrrole-type N–H), C⁻ (double bond or lone pair), C⁺ (double bond or empty).
// Ring by ring, the count fixes how many optional atoms switch to the lone-pair
// form (pyrrole 1, imidazol-2-one 2, oxazole/BTD 0, 2-pyridone 1, uracil 2…);
// which ones follows chemical preference (1H-azoles next to carbon, lactam N–H
// next to C=O, amino-imine C(NH₂)=N, 9H-purine, 1H-indazole).
// Porphyrin-like macrocycles are aromatic only as a whole: their pyrrole N get two
// N–H on opposite rings (three for corroles), N bonded to a metal or a substituent
// counting toward the total; when that count gives no Kekulé structure the nearest
// other count is used (porphycene-type isomers also have direct pyrrole–pyrrole bonds).
// Returns { ok, nh: [N/P atoms given an H] } and leaves the Kekulé matching in `matched`.
function guessNH(atoms, bonds, adjB, need, needed, cand, matched, work, tick) {
  const n = atoms.length;
  const other = (b, u) => (b.a === u ? b.b : b.a);
  const aromSet = atoms.map(() => new Set());
  for (const b of bonds) if (b.aromatic) { aromSet[b.a].add(b.b); aromSet[b.b].add(b.a); }
  const neighbors = adjB.map((bs, u) => bs.map((k) => other(bonds[k], u)));
  const nbrs = (u) => neighbors[u];
  const isNP = (i) => atoms[i].el === 'N' || atoms[i].el === 'P';
  // +1: may keep a lone pair instead of a double bond (N–H, P–H, C⁻); −1: may stay empty (C⁺)
  const delta = atoms.map((a, i) => {
    if (!need[i] || adjB[i].length !== 2 || aromSet[i].size !== 2) return 0;
    if (isNP(i) && !a.charge) return 1;
    if (a.el === 'C' && a.charge === -1) return 1;
    if (a.el === 'C' && a.charge === 1) return -1;
    return 0;
  });
  const lonePair = (i) => {
    if (need[i]) return false;
    const a = atoms[i];
    if (a.el === 'O' || a.el === 'S' || a.el === 'Se' || a.el === 'Te') return a.charge <= 0;
    if ((isNP(i) || a.el === 'As') && !a.charge) return adjB[i].length >= 3;
    return a.charge === -1;
  };
  const pi0 = atoms.map((a, i) => (need[i] ? 1 : lonePair(i) ? 2 : 0));

  // the individual aromatic rings: chordless cycles of 3–8 atoms
  const rings = [];
  const seenRing = new Set();
  for (let s = 0; s < n; s++) {
    if (!aromSet[s].size) continue;
    const path = [s];
    const onPath = new Set(path);
    const walk = (u) => {
      for (const w of aromSet[u]) {
        tick();
        if (w < s || onPath.has(w)) continue; // s is the smallest atom of the rings found from it
        let chord = false, closes = false;
        for (const p of path) {
          if (p === u || !aromSet[w].has(p)) continue;
          if (p === s) closes = true; else { chord = true; break; }
        }
        if (chord) continue;
        path.push(w); onPath.add(w);
        if (closes) {
          const key = [...path].sort((x, y) => x - y).join(',');
          if (!seenRing.has(key)) { work.take('rings'); seenRing.add(key); rings.push([...path]); }
        } else if (path.length < 8) walk(w);
        path.pop(); onPath.delete(w);
      }
    };
    walk(s);
  }

  // distances through the organic framework only (not through a coordinated metal)
  const ORGANIC = new Set(['C', 'N', 'O', 'S', 'P', 'Se', 'Te', 'B', 'Si', 'H']);
  const dist = (a, b, cutoff = Infinity) => {
    const seen = new Map([[a, 0]]); const q = [a];
    for (let head = 0; head < q.length; head++) {
      const u = q[head];
      if (u === b) return seen.get(u);
      if (seen.get(u) >= cutoff) continue;
      tick(1 + nbrs(u).length);
      for (const w of nbrs(u)) if (!seen.has(w) && ORGANIC.has(atoms[w].el)) { seen.set(w, seen.get(u) + 1); q.push(w); }
    }
    return 99;
  };
  // independent aromatic systems (solved one by one below)
  const compOf = new Array(n).fill(-1);
  const comps = [];
  for (let s = 0; s < n; s++) {
    if (compOf[s] >= 0 || !aromSet[s].size) continue;
    const c = []; const st = [s]; compOf[s] = comps.length;
    while (st.length) { const u = st.pop(); c.push(u); for (const w of aromSet[u]) if (compOf[w] < 0) { compOf[w] = comps.length; st.push(w); } }
    comps.push(c);
  }
  // porphyrin-like macrocycles: N of different five-membered rings of one aromatic
  // system, each within 5 bonds of at least two others around a central cavity
  // (4 across a one-atom meso bridge, 3 across a direct bond as in corroles,
  // 5 across the two-carbon bridges of porphycene-type isomers)
  const ring5 = rings.filter((r) => r.length === 5);
  const ring5N = [...new Set(ring5.flat())].filter((i) => isNP(i) && !atoms[i].charge && aromSet[i].size === 2);
  const byComponent = comps.map(() => ({five:[], rings:[], macros:[]}));
  for (const r of rings) byComponent[compOf[r[0]]].rings.push(r);
  const together = new Map();
  for (const x of ring5N) { byComponent[compOf[x]].five.push(x); together.set(x, new Set()); }
  for (const r of ring5) for (const x of r) if (together.has(x)) for (const y of r) together.get(x).add(y);
  const close = new Map(ring5N.map((x) => [x, byComponent[compOf[x]].five.filter((y) => {
    tick();
    return !together.get(x).has(y) && dist(x, y, 5) <= 5;
  })]));
  const inMacro = new Set();
  for (const x of ring5N) {
    if (inMacro.has(x) || close.get(x).length < 2) continue;
    const comp = []; const st = [x]; const seen = new Set([x]);
    while (st.length) { const u = st.pop(); comp.push(u); for (const w of close.get(u)) if (!seen.has(w) && close.get(w).length >= 2) { seen.add(w); st.push(w); } }
    if (comp.length < 4) continue;
    comp.forEach((c) => inMacro.add(c));
    const corrole = comp.some((a) => comp.some((b) => a !== b && dist(a, b, 3) === 3));
    const base = comp.length === 4 ? (corrole ? 3 : 2) : Math.ceil(comp.length / 2);
    const taken = comp.filter((c) => adjB[c].length >= 3).length;
    const free = comp.filter((c) => delta[c] === 1);
    // N–H counts to try, preferred first: a direct pyrrole–pyrrole bond suggests a
    // corrole (3), but porphycene-type isomers with such bonds have 2; parity decides
    const pref = Math.max(0, Math.min(free.length, base - taken));
    const counts = [pref];
    for (let d = 1; d <= free.length; d++) for (const c of [pref - d, pref + d]) if (c >= 0 && c <= free.length) counts.push(c);
    byComponent[compOf[x]].macros.push({ all: comp, free, counts });
  }

  // preference among equivalent choices
  const exoDouble = (c) => adjB[c].some((k) => { const b = bonds[k]; return !b.aromatic && b.order === 2 && ['O', 'S', 'Se', 'N'].includes(atoms[other(b, c)].el); });
  const exoAmino = (c) => adjB[c].some((k) => { const b = bonds[k]; const o = other(b, c); return !b.aromatic && b.order === 1 && atoms[o].el === 'N' && !aromSet[o].size; });
  const weight = (x, S) => {
    tick();
    if (!isNP(x)) return 0;
    let w = 0, nextToN = false;
    for (const y of nbrs(x)) {
      if (atoms[y].el === 'C') w += 2;                       // 1H-triazole / tetrazole: N–H next to carbon
      if (isNP(y) && aromSet[y].size) nextToN = true;        // …and next to a ring N (1H-1,2,4-triazole, 1H-indazole)
      if (aromSet[y].size >= 3) {                            // next to a ring fusion
        w += 1;
        tick(nbrs(y).length);
        const zs = nbrs(y).filter((z) => z !== x);
        if (zs.some((z) => isNP(z) && delta[z] === 1 && !S.has(z))) w += 1; // fusion C next to a pyridine-type N: 9H-purine
        if (zs.some(exoDouble)) w += 1;                      // fusion C next to C=O: 7H-xanthine, theophylline
      }
      if (exoDouble(y)) w += 3;                              // lactam / thiolactam N–H
      if (exoAmino(y)) w -= 1;                               // keep C(NH2)=N rather than an imine
    }
    return nextToN ? w + 3 : w;
  };
  const score = (S, ms) => {
    let sc = 0;
    for (const x of S) sc += weight(x, S);
    // macrocycles: inner H / substituents / metal bonds as far apart as possible
    for (const m of ms) {
      const inner = m.all.filter((x) => S.has(x) || adjB[x].length >= 3);
      for (let i = 0; i < inner.length; i++) for (let j = i + 1; j < inner.length; j++) sc += 0.5 * dist(inner[i], inner[j]);
    }
    return sc;
  };

  const matchWithout = (nodes, S, m) => {
    tick(nodes.length + 1);
    const ns = nodes.filter((i) => !S.has(i));
    if (ns.length % 2) return false;
    const c = new Map();
    for (const i of ns) c.set(i, (cand.get(i) || []).filter((b) => !S.has(b.a) && !S.has(b.b)));
    return solveMatching(ns, c, m, tick);
  };

  const neededSet = new Set(needed);
  const nh = [];
  let ok = true;
  matched.clear();
  for (const comp of comps) {
    const {macros:ms, rings:componentRings} = byComponent[compOf[comp[0]]];
    const nodes = comp.filter((i) => neededSet.has(i)).sort((a,b) => a-b);
    const opt = comp.filter((i) => delta[i] !== 0);
    // an optional atom with no possible double-bond partner keeps its lone pair (N3–H of uracil)
    const forced = opt.filter((i) => !neededSet.has(i));
    const macroAtoms = new Set(ms.flatMap((m) => m.all));
    const pool = opt.filter((i) => neededSet.has(i) && !macroAtoms.has(i));
    const poolSet = new Set(pool);
    const hRings = componentRings.filter((r) => !r.some((x) => macroAtoms.has(x)));
    const huckel = (r, S) => {
      tick();
      const e = r.reduce((s, i) => s + pi0[i] + (S.has(i) ? delta[i] : 0), 0);
      return ((e - 2) % 4 + 4) % 4 === 0;
    };
    // macrocycle N–H choices at a given preference level (0 = preferred count)
    const levels = ms.reduce((n,m) => Math.max(n,m.counts.length), 1);
    const macroChoices = (level) => {
      let out = [[]];
      for (const m of ms) {
        const k = m.counts[Math.min(level, m.counts.length - 1)];
        if (!k) continue;
        const next = [];
        for (const o of out) for (const combo of combinations(m.free, k)) {
          tick(1 + o.length + combo.length);
          if (next.length >= 5000) throw new GraphLimitError('steps');
          next.push([...o, ...combo]);
        }
        out = next;
      }
      return out;
    };
    let found = null;
    const attempt = (S) => { const m = new Map(); return matchWithout(nodes, S, m) ? { S, m } : null; };

    // 1) ring by ring: the fewest optional atoms that give each ring 4n+2 π electrons
    let options = [{ on: new Set(forced), off: new Set() }];
    for (const r of hRings) {
      const cs = r.filter((i) => poolSet.has(i));
      if (!cs.length) continue;
      let choices = null;
      for (let k = 0; k <= cs.length && !choices; k++) {
        const fit = [];
        for (const sub of combinations(cs, k)) {
          tick(1 + forced.length);
          if (huckel(r, new Set([...forced, ...sub]))) fit.push(sub);
        }
        if (fit.length) choices = fit;
      }
      if (!choices) continue; // no choice makes this ring 4n+2 (azulene-like); leave it to the matching
      const next = [];
      for (const o of options) {
        for (const sub of choices) {
          tick(1 + o.on.size + o.off.size);
          const on = new Set(o.on), off = new Set(o.off);
          let clash = false;
          for (const x of cs) {
            const pick = sub.includes(x);
            if (pick ? off.has(x) : on.has(x)) { clash = true; break; }
            (pick ? on : off).add(x);
          }
          if (!clash) {
            if (next.length >= 5000) throw new GraphLimitError('steps');
            next.push({ on, off });
          }
        }
      }
      options = next;
      if (!options.length) break;
    }
    let tries = 0;
    for (let level = 0; level < levels && !found && tries <= 3000; level++) {
      const ranked = [], mc = macroChoices(level);
      for (const o of options) for (const c of mc) {
        tick(1 + o.on.size + c.length);
        if (ranked.length >= 20000) throw new GraphLimitError('steps');
        const S = new Set([...o.on, ...c]); ranked.push([S, score(S, ms)]);
      }
      ranked.sort((a, b) => b[1] - a[1]);
      for (const [S] of ranked) { if (++tries > 3000) break; if ((found = attempt(S))) break; }
    }

    // 2) fallback (rings that cannot all be 4n+2, e.g. a non-aromatic ring written with
    //    aromatic bonds): any subset of the optional atoms, fewest first, then the one
    //    with most 4n+2 rings
    tries = 0;
    for (let level = 0; level < levels && !found && tries <= 6000; level++) {
      const maxK = Math.min(pool.length, pool.length > 14 ? 4 : 7);
      const all = [];
      const mc = macroChoices(level);
      outer: for (let k = 0; k <= maxK; k++) {
        for (const sub of combinations(pool, k)) {
          for (const c of mc) {
            tick(1 + forced.length + sub.length + c.length);
            const S = new Set([...forced, ...sub, ...c]);
            all.push([S, hRings.filter((r) => huckel(r, S)).length, k, score(S, ms)]);
            if (all.length > 20000) break outer;
          }
        }
      }
      all.sort((a, b) => a[2] - b[2] || b[1] - a[1] || b[3] - a[3]);
      for (const [S] of all) { if (++tries > 6000) break; if ((found = attempt(S))) break; }
    }
    if (!found) { ok = false; continue; }
    for (const [k, v] of found.m) matched.set(k, v);
    for (const x of found.S) if (isNP(x)) nh.push(x);
  }
  return { ok, nh };
}

function* combinations(list, k) {
  if (k < 0 || k > list.length) return;
  // Lexicographic order, without recursive prefixes that cannot reach k.
  const index = Array.from({length:k}, (_,i) => i);
  for (;;) {
    yield index.map(i => list[i]);
    let i = k - 1;
    while (i >= 0 && index[i] === list.length - k + i) i--;
    if (i < 0) return;
    index[i]++;
    for (let j = i + 1; j < k; j++) index[j] = index[j - 1] + 1;
  }
}

// Perfect matching of `nodes` over candidate bonds (cand: node -> bonds, tried in
// list order). Fills `matched` (node -> bond); returns false if none exists or the
// search budget runs out.
export function perfectMatching(nodes, cand, matched = new Map()) { return solveMatching(nodes, cand, matched); }

function solveMatching(nodes, cand, matched, tick) {
  // A long list of unconnected aromatic molecules must not consume one
  // recursive frame per molecule or repeatedly scan all the other rings.
  if (tick && nodes.length > 256) {
    const seen = new Set(), components = [];
    for (const start of nodes) {
      if (seen.has(start)) continue;
      const part = [start];
      seen.add(start);
      for (const i of part) {
        const edges = cand.get(i);
        tick(1 + edges.length);
        for (const b of edges) {
          const j = b.a === i ? b.b : b.a;
          if (!seen.has(j)) { part.push(j); seen.add(j); }
        }
      }
      if (part.length % 2) return false;
      components.push(part);
    }
    if (components.length > 1) {
      for (const part of components) {
        part.sort((a,b) => a-b);
        if (!solveMatching(part, cand, matched, tick)) return false;
      }
      return true;
    }
  }
  // backtracking with propagation; good enough for organic molecules
  const order = [...nodes];
  let budget = 200000;
  const free = (i) => !matched.has(i);
  const options = (i) => {
    tick?.(cand.get(i).length);
    return cand.get(i).filter((b) => free(b.a === i ? b.b : b.a));
  };
  const rec = (depth) => {
    if (tick && depth > 512) throw new GraphLimitError('steps');
    if (--budget < 0) return false;
    // propagate forced choices
    const forced = [];
    let changed = true;
    while (changed) {
      changed = false;
      tick?.(order.length);
      for (const i of order) {
        if (!free(i)) continue;
        const op = options(i);
        if (op.length === 0) { for (const [x, y] of forced) { matched.delete(x); matched.delete(y); } return false; }
        if (op.length === 1) {
          const b = op[0];
          const j = b.a === i ? b.b : b.a;
          matched.set(i, b); matched.set(j, b);
          forced.push([i, j]);
          changed = true;
        }
      }
    }
    // pick the unmatched node with fewest options
    let best = -1, bestN = Infinity;
    tick?.(order.length);
    for (const i of order) {
      if (!free(i)) continue;
      const n = options(i).length;
      if (n < bestN) { bestN = n; best = i; }
    }
    if (best < 0) return true;
    for (const b of options(best)) {
      const j = b.a === best ? b.b : b.a;
      matched.set(best, b); matched.set(j, b);
      if (depth < 4000 && rec(depth + 1)) return true;
      matched.delete(best); matched.delete(j);
    }
    for (const [x, y] of forced) { matched.delete(x); matched.delete(y); }
    return false;
  };
  return rec(0);
}

export function assignImplicitH(mol) {
  const { atoms, bonds } = mol;
  const sum = atoms.map(() => 0);
  for (const b of bonds) { sum[b.a] += b.order; sum[b.b] += b.order; }
  atoms.forEach((a, i) => {
    if (a.bracket || a.el === '*') { a.h = a.hcount || 0; return; }
    const vl = valenceList(a.el, a.charge) || [];
    a.h = 0;
    for (const v of vl) if (v >= sum[i]) { a.h = v - sum[i]; break; }
  });
}

// Deuterium and tritium are counted apart in a formula.
export const formulaKey = (a) => (a.el === 'H' && a.iso === 2 ? 'D' : a.el === 'H' && a.iso === 3 ? 'T' : a.el);

// Element composition of a parsed molecule; `attach` lists atom indices that
// carry one extra external bond (abbreviation attachment points).
export function composition(mol, attach = []) {
  const counts = {};
  const extra = new Map();
  for (const i of attach) extra.set(i, (extra.get(i) || 0) + 1);
  const sum = mol.atoms.map(() => 0);
  for (const b of mol.bonds) { sum[b.a] += b.order; sum[b.b] += b.order; }
  mol.atoms.forEach((a, i) => {
    if (a.el === '*') return;
    const el = formulaKey(a);
    counts[el] = (counts[el] || 0) + 1;
    let h;
    if (a.bracket) h = a.hcount || 0;
    else {
      const used = sum[i] + (extra.get(i) || 0);
      const vl = valenceList(a.el, a.charge) || [];
      h = 0;
      for (const v of vl) if (v >= used) { h = v - used; break; }
    }
    if (h) counts.H = (counts.H || 0) + h;
  });
  const charge = mol.atoms.reduce((s, a) => s + (a.charge || 0), 0);
  return { counts, charge };
}

// ------------------------------------------------------------------
// Non-canonical Kekulé SMILES writer. Optional stereo callbacks see the
// exact DFS neighbor order used for an atom or a directed bond. Generic
// graph {atoms:[{el,charge,iso,h,dummy}], bonds:[{a,b,order}]}.
export function writeSmiles(graph, stereo = null) {
  const n = graph.atoms.length;
  const adj = Array.from({ length: n }, () => []);
  graph.bonds.forEach((b, k) => { adj[b.a].push(k); adj[b.b].push(k); });
  const visited = new Array(n).fill(false);
  const parts = [];
  let ringNum = 0;
  const freeNums = [];
  const ringLabel = n => n < 10 ? String(n) : n < 100 ? '%' + n : '%(' + n + ')';
  const takeNum = () => (freeNums.length ? freeNums.sort((a, b) => a - b).shift() : ++ringNum);

  const atomStr = (i, tag) => {
    const a = graph.atoms[i];
    if (a.dummy || a.el === '*') return '*';
    let bondSum = 0;
    for (const k of adj[i]) bondSum += graph.bonds[k].order;
    const vl = valenceList(a.el, a.charge || 0);
    let implicit = null;
    if (vl) for (const v of vl) if (v >= bondSum) { implicit = v - bondSum; break; }
    const organic = ORGANIC.has(a.el) && !a.charge && !a.iso && implicit === a.h && (valenceList(a.el, 0) || []).length;
    if (organic && !a.rad && !tag) return a.el;
    let t = '[';
    if (a.iso) t += a.iso;
    t += a.el + tag;
    if (a.h) t += 'H' + (a.h > 1 ? a.h : '');
    if (a.charge) t += (a.charge > 0 ? '+' : '-') + (Math.abs(a.charge) > 1 ? Math.abs(a.charge) : '');
    return t + ']';
  };
  const bondStr = (k, from) => {
    const b = graph.bonds[k];
    return b.order === 2 ? '=' : b.order === 3 ? '#' : stereo?.direction(k, from) || '';
  };

  // find ring-closure bonds via DFS tree
  for (let start = 0; start < n; start++) {
    if (visited[start]) continue;
    const closures = new Map(); // atom -> [{bond, num}]
    const treeParent = new Map();
    const order = [];
    const seenBond = new Set();
    const tmpVisited = new Set();
    // first pass DFS to classify bonds
    const dfs1 = (u, pb) => {
      tmpVisited.add(u);
      order.push(u);
      for (const k of adj[u]) {
        if (k === pb || seenBond.has(k)) continue;
        seenBond.add(k);
        const b = graph.bonds[k];
        const w = b.a === u ? b.b : b.a;
        if (tmpVisited.has(w)) {
          if (!closures.has(w)) closures.set(w, []);
          if (!closures.has(u)) closures.set(u, []);
          const rec = { bond: k, num: null, opener: w };
          closures.get(w).push(rec);
          closures.get(u).push(rec);
        } else {
          treeParent.set(w, k);
          dfs1(w, k);
        }
      }
    };
    dfs1(start, -1);
    const out = [];
    const dfs2 = (u, pb) => {
      visited[u] = true;
      const other = k => graph.bonds[k].a === u ? graph.bonds[k].b : graph.bonds[k].a;
      const kids = adj[u].filter(k => treeParent.get(other(k)) === k && k !== pb);
      if (pb >= 0) out.push(bondStr(pb, other(pb)));
      const tag = stereo ? stereo.atom(u, [
        ...(pb < 0 ? [] : [other(pb)]), ...(closures.get(u) || []).map(r => other(r.bond)), ...kids.map(other)
      ]) : '';
      out.push(atomStr(u, tag));
      for (const rec of closures.get(u) || []) {
        if (rec.opener === u && rec.num == null) {
          rec.num = takeNum();
          out.push(bondStr(rec.bond, u) + ringLabel(rec.num));
        } else if (rec.opener !== u && rec.num != null) {
          out.push(ringLabel(rec.num));
          freeNums.push(rec.num);
        }
      }
      kids.forEach((k, idx) => {
        const b = graph.bonds[k];
        const w = b.a === u ? b.b : b.a;
        if (idx < kids.length - 1) { out.push('('); dfs2(w, k); out.push(')'); }
        else dfs2(w, k);
      });
    };
    // openers must be the earlier-visited atom: fix opener by DFS order
    const pos = new Map(order.map((a, i) => [a, i]));
    for (const recs of closures.values()) for (const r of recs) {
      const b = graph.bonds[r.bond];
      r.opener = pos.get(b.a) < pos.get(b.b) ? b.a : b.b;
    }
    dfs2(start, -1);
    parts.push(out.join(''));
  }
  return parts.join('.');
}

// Convert a parsed SMILES molecule to the generic graph used by writeSmiles.
export function molToGraph(mol) {
  return {
    atoms: mol.atoms.map((a) => ({ el: a.el, charge: a.charge, iso: a.iso, h: a.h, dummy: a.el === '*' })),
    bonds: mol.bonds.map((b) => ({ a: b.a, b: b.b, order: b.order })),
  };
}
