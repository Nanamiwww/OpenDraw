// Condensed labels such as CH2CO2Et, EtO2CCH2, ArSO2, Me3P or NR1R2. A walk
// along the text with the usual valences tells which end holds the bond, and
// whether a number behind R counts groups (NR2) or tells them apart (OR2).
import { isElement } from './elements.js';

const VALENCE = { C: [4], N: [3], O: [2], S: [2, 4, 6], P: [3, 5], Si: [4], B: [3], Se: [2, 4, 6], Te: [2, 4], Ge: [4], Sn: [4], Pb: [4], Al: [3], As: [3, 5], Sb: [3, 5], Mg: [2], Zn: [2], Cd: [2], Hg: [2] };
const SINGLE = new Set(['F', 'Cl', 'Br', 'I', 'At', 'Li', 'Na', 'K', 'Rb', 'Cs', 'Ag']);
const HALOGEN = new Set(['F', 'Cl', 'Br', 'I']);
const PAIR = { pin: 2, Phth: 2 };
// (R^a, R^{a'}: raised letters are part of the name)
export const SYMBOL = /^(?:R['′″]*|Ar|X|Y|Z|E|Q|L|Ln|PG|LG|EWG|EDG|Nu|Het|Hal)(?:\^(?:\{[^{}]+\}|\w))*$/;
const MOST = 14, LIMIT = 400; // tokens, and ways to read a text backwards
const HETARYL = /^(?:C5H4N|C4H3(?:[OS]|Se)|C4H4N|C[89]H6N)$/; // pyridyl, thienyl, furyl … as a formula, one unit at the end of a chain

// What each token can do in a chain.
//   h: hydrogens   one: a group with one bond   group: (…)n   atom: a chain atom
//   link: a unit with `open` bonds left, such as C6H4   metal: takes any number
//   multi: 2 or 3 where the text writes = or ≡ in front of it
function classify(list, names) {
  const out = [];
  let multi = 0;
  list = list.map((tok) => (tok.n[0] === '_' ? { ...tok, n: tok.n.replace(/[_{}]/g, ''), raw: tok.n } : tok)); // (CH2)_n, N(R^a)_2
  for (let i = 0; i < list.length; i++) {
    if (list[i].t === '=' || list[i].t === '≡') {
      if (multi || i === list.length - 1) return null;
      multi = list[i].t === '=' ? 2 : 3;
      continue;
    }
    if (multi) {
      if (!VALENCE[list[i].t] || list[i].inner || /^\d+$/.test(list[i].n)) return null;
      out.push({ k: 'atom', n: 1, t: list[i].t, s: '', multi });
      multi = 0;
      continue;
    }
    const { t, n, inner, raw = n } = list[i], count = /^\d+$/.test(n) ? +n : 1, next = list[i + 1];
    if (inner) out.push({ k: 'group', inner: classify(inner, names), n: count, t, s: raw });
    else if (t === 'H' || t === 'D' || t === 'T') out.push({ k: 'h', n: count, t, s: raw });
    else if (t === 'C' && count > 1 && ['H', 'F', 'D'].includes(next?.t)) {
      // C6H4, C6H13, C4F9, C6H10: one unit with the bonds its formula leaves open
      const m = next.n === '' ? 1 : +next.n, ring = { 5: 6, 6: 6, 10: 8 }[count], end = list[i + 2];
      if (end && i + 3 === list.length && HETARYL.test(t + n + next.t + next.n + end.t + end.n)) { out.push({ k: 'one', open: 1, n: 1, t: t + n + next.t + next.n + end.t, s: '' }); i += 2; continue; }
      const saturated = 2 * count + 2 - m, open = ring && m < ring ? ring - m : saturated === 4 && count > 2 ? 2 : saturated;
      out.push({ k: open > 1 && open < 4 && m !== 2 * count - 1 ? 'link' : 'one', open, n: 1, t: t + n + next.t, s: next.n });
      i++;
    } else if (t === 'N' && count === 3) out.push({ k: 'one', n: 1, t, s: raw }); // azide
    else if (SYMBOL.test(t)) out.push({ k: 'one', n: count, t, s: raw, symbol: true });
    else if (SINGLE.has(t) || names[t]) out.push({ k: 'one', n: count * (PAIR[t] || 1), t, s: raw });
    else if (VALENCE[t]) out.push({ k: 'atom', n: count, t, s: raw });
    else if (t === 'M' || isElement(t)) out.push({ k: 'metal', n: count, t, s: raw });
    else return null;
  }
  return out;
}

// el '*' is a unit with one bond left to make, 'M' a metal
const fits = (el, used) => el === 'M' || (el === '*' ? used === 1 : VALENCE[el].includes(used));
const ionic = (el) => el.length === 1 && 'NPOS'.includes(el);

// The cost of reading the tokens from the bond outwards: open valences and
// unusual multiple bonds count, Infinity means it cannot be read that way.
// bonds: [order of the bond to the structure, its cost]
function cost(list, charge, index, bonds) {
  let best = Infinity, steps = 0;
  const minus = Math.max(0, -charge), plus = charge > 0;
  const full = (el, used, p) => fits(el, used) || (p && ionic(el) && fits(el, used - 1)) || (minus > 0 && el === 'B' && used === 4);
  const num = (tok) => (index && tok.symbol ? 1 : tok.n);
  // el has made `used` bonds, list[i] comes next, p: a positive charge is left
  const at = (i, el, used, c, p) => {
    if (c >= best || ++steps > 4000) return;
    const metal = el === 'M', max = metal ? 20 : el === '*' ? 1 : Math.max(...VALENCE[el]);
    if (used > max + (p && ionic(el) ? 1 : 0) && !full(el, used, p)) return;
    if (i === list.length) {
      const open = full(el, used, p) ? 0 : el === '*' ? 1 - used : Math.min(...VALENCE[el].filter((x) => x > used)) - used;
      if (open >= 0) best = Math.min(best, c + 2 * Math.max(0, open - minus));
      return;
    }
    const tok = list[i];
    // the atom makes b more bonds and is done; the next one takes over
    const go = (b, nextEl, nextUsed, extra = 0) => {
      if (full(el, used + b, false)) at(i + 1, nextEl, nextUsed, c + extra, p);
      else if (full(el, used + b, p)) at(i + 1, nextEl, nextUsed, c + extra, false);
    };
    if (tok.k === 'h' || tok.k === 'one') at(i + 1, el, used + num(tok), c + (tok.k !== 'h' ? 0 : el === 'C' && list[i - 1].t === 'O' ? 0.1 : list[i - 1].k === 'h' ? 0.2 : 0), p); // CHO, not COH; CH2HC is CH2 and CH
    else if (tok.k === 'metal') go(1, 'M', 1);
    else if (tok.k === 'link') go(1, '*', 2 - tok.open);
    else if (tok.multi) {
      if (['O', 'S', 'Se'].includes(tok.t) && tok.multi === 2) at(i + 1, el, used + 2, c, p); // =O, more on this atom follows
      go(tok.multi, tok.t, tok.multi);
    } else if (tok.k === 'group') {
      const inner = tok.inner;
      if (!inner?.length) { if (metal) at(i + 1, el, used + tok.n, c, p); return; } // (dppf)
      if (inner.length === 1 && ['O', 'S'].includes(inner[0].t) && inner[0].n === 1) { at(i + 1, el, used + 2 * tok.n, c, p); return; }
      const closed = metal ? 0 : Math.min(...[inner, ...backwards(inner)].map((o) => cost(o, 0, index, ONE)));
      if (closed < 2) at(i + 1, el, used + tok.n, c + closed, p);
      else if (unit(tok)) go(1, '*', 0);
    } else {
      const { t, n } = tok, double = ['O', 'S', 'Se'].includes(t);
      if (n === 1) {
        if (double && (metal || ['C', 'S', 'P', 'N', 'Se'].includes(el))) at(i + 1, el, used + (metal ? 0 : 2), c + (el === 'N' || tok.apart ? 1 : 0), p);
        go(1, t, 1);
        if (metal && (t === 'P' || t === 'N')) at(i + 1, t, 0, c, p); // a phosphine on a metal
        if (t === 'C' || t === 'N') go(2, t, 2, 1);
        if (t === 'C') go(3, t, 3, el === 'C' ? 1 : used ? 4 : 0); // MeCN as a ligand
        if (t === 'N') go(3, t, 3, el === 'C' ? 0 : 4);
      } else if (double && n === 2) {
        if (el === 'C' || el === 'P') go(3, t, 1);
        else if (el === 'N') go(2, '*', 1); // nitro
        else if (el === 'S' || el === 'Se') at(i + 1, el, used + 4, c, p);
      } else if (t === 'O' && n === 3) {
        if (el === 'S') go(5, t, 1);
        if (el === 'P') go(4, '*', -1);
      }
    }
  };
  const first = list[0];
  if (first?.multi) return best; // (=CH2: which atom has the double bond is not in the text)
  if (!first || (num(first) !== 1 && first.k !== 'group')) return best;
  if (first.k === 'one' || first.k === 'h') return list.length === 1 ? 0 : best;
  if (first.k === 'group') {
    if (unit(first)) at(1, '*', 0, 0, plus);
    return best;
  }
  for (const [order, c] of bonds) if (order < 3 || c === 0 || ['C', 'N'].includes(first.t)) at(1, first.k === 'metal' ? 'M' : first.k === 'link' ? '*' : first.t, first.k === 'link' ? 2 - first.open : order, c, plus);
  return best;
}
const ONE = [[1, 0]];
// (CH2)5, a repeated piece of a chain; (CO)5 is five ligands
const unit = (tok) => tok.k === 'group' && tok.s !== '' && !!tok.inner?.length && tok.inner.map((x) => x.t).join('') !== 'CO' && cost(tok.inner, 0, false, ONE) === 2;

// The same tokens read from the other end: the atoms in reverse, each with its
// hydrogens and groups behind it. Those may stand on either side of the atom in
// the text (HOCH2, HOH2C), so every way of sharing them out is returned.
function backwards(list) {
  const out = [];
  if (list.length > MOST) return out;
  const atom = (tok) => ['atom', 'metal', 'link'].includes(tok.k), rank = (tok) => (tok.k === 'h' ? 0 : tok.k === 'group' && tok.inner?.length === 1 && tok.inner[0].t === 'O' ? 1 : 2);
  // R1R2N is NR1R2, tBuMe2Si is SiMe2tBu
  const behind = (left) => (left.every((tok) => tok.symbol || tok.k === 'h') ? [...left] : [...left].reverse()).sort((p, q) => rank(p) - rank(q));
  const walk = (i, blocks, waiting) => {
    if (out.length >= LIMIT) return;
    const last = blocks.at(-1), tok = list[i];
    if (!tok) {
      // the bond is at the end of the text: only hydrogens, halogens and =O may follow its atom
      if (!waiting.length && blocks.length && last.right.every((x) => x.k === 'h' || x.k === 'atom' || rank(x) === 1 || HALOGEN.has(x.t))) {
        const turned = [...blocks].reverse(); // (a double bond is named by its other atom now)
        out.push(turned.flatMap((b, k) => [{ ...b.head, multi: turned[k - 1]?.head.multi }, ...b.right, ...behind(b.left)]));
      }
      return;
    }
    if (atom(tok) || unit(tok)) {
      // =O written behind its atom: ArSO2, MeCO
      const right = last && !waiting.length && !last.right.length && (tok.t === 'O' || tok.t === 'S') ? last.head.t : '', one = { ...tok, n: 1, s: '' };
      const behindIt = () => walk(i + 1, [...blocks.slice(0, -1), { ...last, right: [tok] }], []);
      if (tok.t === 'O' && i === list.length - 1 && ((right === 'C' && tok.n === 2) || (right === 'S' && tok.n === 3))) { // RCO2, RSO3: bound by an oxygen
        walk(i + 1, [...blocks.slice(0, -1), { ...last, right: [right === 'C' ? one : { ...tok, n: 2, s: '2' }] }, { head: one, right: [], left: [] }], []);
        return;
      }
      if (right === 'S' || right === 'Se' || (right === 'C' && tok.n === 1)) behindIt();
      walk(i + 1, [...blocks, { head: tok.t === 'O' && tok.n === 1 ? { ...tok, apart: true } : tok, right: [], left: waiting }], []);
      if (right === 'P') behindIt();
    }
    if (!atom(tok)) {
      if (last && !waiting.length) walk(i + 1, [...blocks.slice(0, -1), { ...last, right: [...last.right, tok] }], []);
      walk(i + 1, blocks, [...waiting, tok]);
    }
  };
  walk(0, [], []);
  return out;
}

// the text of tokens in order, brackets from their own bond outwards:
// (EtO)2P is P(OEt)2
const spell = (list, index) => list.map((tok) => {
  if (tok.k !== 'group' || !tok.inner?.length) return (tok.multi ? (tok.multi === 2 ? '=' : '≡') : '') + tok.t + tok.s;
  let inner = tok.inner, low = inner[0].multi ? -1 : cost(inner, 0, index, ONE); // (=O) stays
  for (const o of backwards(inner)) { const c = cost(o, 0, index, ONE); if (c < low) { low = c; inner = o; } }
  return '(' + spell(inner, index) + ')' + tok.s;
}).join('');

// {back: the bond is at the end of the text, forward: the text from the bond
// outwards, index: numbers behind R, Ar, X … are names and not counts, read: it
// is a condensed formula, symbol: one with R, Ar, X …, whole: every bracket was
// understood, stays: a text to leave as it is}; null for text made of other words.
// list: [{t, n, inner}] as the tokeniser of abbrev.js gives them; order: the sum
// of the bond orders at the atom, 0 for a molecule of its own (R4N+).
export function readLabel(list, names, charge = 0, order = 1) {
  const toks = classify(list, names);
  if (!toks?.length) return null;
  const numbers = [];
  let symbol = false, whole = true;
  (function find(l) { for (const tok of l) { if (tok.symbol) symbol = true; if (tok.symbol && tok.s) numbers.push(tok.s); if (tok.k === 'group' && !tok.inner?.length) whole = false; if (tok.inner) find(tok.inner); } })(toks);
  const modes = !numbers.length ? [false] : numbers.length > 1 || numbers[0] === '1' ? [true] : [false, true];
  let best = { c: Infinity, back: false, forward: null, index: modes[0] };
  const bonds = [[order, 0], ...[1, 2, 0, 3].filter((o) => o !== order).map((o) => [o, 1])];
  for (const index of modes) { const c = cost(toks, charge, index, bonds); if (c < best.c) best = { c, back: false, forward: null, index }; }
  const end = toks.slice(toks.findLastIndex((tok) => tok.k === 'atom') + 1), limit = end.some((tok) => HALOGEN.has(tok.t)) ? 1 : Infinity; // (PhCHCl is a group, PhCF3 a molecule)
  if (best.c) for (const index of modes) for (const o of backwards(toks)) { const c = cost(o, charge, index, bonds); if (c < best.c && c < limit) best = { c, back: true, forward: spell(o, index), index }; }
  // EtOH and i-Pr2NEt are molecules: not turned round on either side
  const stays = best.back ? best.c >= 1 && best.forward[0] === 'O' : best.c === Infinity && toks.length > 1 && !!names[toks[0].t];
  return { back: best.back, forward: best.forward, index: best.index, read: best.c < 3, stays, symbol, whole, tokens: toks.length };
}
