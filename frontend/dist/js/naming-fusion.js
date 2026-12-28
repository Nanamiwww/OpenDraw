// Fusion nomenclature for the naming engine: a parent hydride for an
// ortho-fused or ortho- and peri-fused ring system that is not among the
// fixed templates of naming-rings.js (FUSED), built on the fly – the fusion
// name (English, Chinese) and the numbering of the whole system, returned as
// a template of the same shape as an element of FUSED, so that the engine
// matches it onto the system and handles hydro prefixes, indicated hydrogen,
// substituents and numbering choices exactly as for a built-in parent.
// Runs without the DOM (Web Worker, Node tests).
//
// Rule basis (IUPAC 2013 recommendations P-25, and the 1998 fused ring
// recommendations FR-2 … FR-5 they are based on):
// - components: retained hydrocarbon and heterocyclic parents (P-25.1.1,
//   P-25.2.1, tables 2.7, 2.8; MORE_FUSED_DEF below adds those not in
//   naming-rings.js), monocycles (benzene, [n]annulenes, retained and
//   Hantzsch–Widman heteromonocycles, P-25.3.2.1), benzoheterocycles
//   (P-25.2.2.4, P-25.3.5, FR-3.5);
// - parent component by P-25.3.2.4 (a)–(j); its location, the attached
//   components and their order by P-25.3.4.2.1, P-25.3.4.2.2 (FR-3.3.1,
//   FR-3.4.1); multiparent systems with one interparent component
//   (P-25.3.7.1); multiplied identical components (P-25.3.6);
// - prefixes (P-25.3.2.2), fusion descriptors and the choice of letters and
//   locants (P-25.3.1.3, P-25.3.4.2.4, FR-4.1 … FR-4.5), omission of locants
//   (P-25.3.8), no elision between components (FR-4.7), citation order
//   (P-25.3.4.2.3);
// - orientation and numbering (P-25.3.2.3, P-25.3.3, FR-5.1 … FR-5.4): the
//   rings are drawn on the idealised hexagonal grid (five-membered rings as a
//   hexagon with one atom removed, seven- and eight-membered rings with
//   inserted bonds; the elongated or inserted bonds are not used for fusion),
//   every drawing and every rotation and reflection is scored by the rings in
//   the horizontal row, in the upper right and lower left quadrants and
//   above the row, the periphery is numbered clockwise from the most
//   counterclockwise non-fusion atom of the upper right ring, and the
//   remaining numberings are compared by heteroatom locants, fusion carbon
//   locants and fusion heteroatom locants.
//   Interior carbon atoms are numbered in the CAS style still described in
//   FR-5.5.2 (pyrene 10b, 10c): the engine's locants have letters but no
//   superscripts; the 2013 superscript form (pyrene 3a¹, 5a¹, P-25.3.3.3.1)
//   is given as `sup` on each interior atom of a generated template.
// Indicated hydrogen is not part of the template (the engine adds it).
// What is refused (null or { refuse }) is listed in docs/naming-fusion.md.

import { FUSED, LOC, locStr, heteroVec, monoHetero, cmpArr, zhStemN, ringMultiplicity, largeHeterocycle } from './naming-rings.js';

const refusal = (m) => ({ refuse: m });

// ================================================================ retained parents
// More retained or standard parents (P-25.1.1, P-25.1.2, P-25.2.1, P-25.2.2)
// in the format of FUSED_DEF in naming-rings.js: English, Chinese, the
// peripheral atoms with their locants in order round the periphery (from
// atom 1, clockwise), the other ring bonds, Chinese name not checked against
// CCS 2017, interior atoms (CAS-style letter locants, see above).
// The numberings were computed with the orientation rules of this module and
// checked against the Blue Book text (P-25.1.1, P-25.3.3) and with OPSIN
// (tools/test_fusion.mjs); cyclopenta[a]phenanthrene keeps its traditional
// steroid numbering (P-25.3.3: "Anthracene, phenanthrene, acridine,
// carbazole, xanthene …, purine, and cyclopenta[a]phenanthrene are
// exceptions; traditional numberings are retained"; steroid
// recommendations 3S-1.1, Blue Book P-101.2: 13-methyl-…-cyclopenta[a]-
// phenanthrene-3,17-diol = estradiol).
export const MORE_FUSED_DEF = [
  ['pyrene', '芘', 'C1 C2 C3 C3a C4 C5 C5a C6 C7 C8 C8a C9 C10 C10a', '3a-10b 10a-10b 10b-10c 5a-10c 8a-10c', true, 'C10b C10c'],
  ['fluoranthene', '荧蒽', 'C1 C2 C3 C3a C4 C5 C6 C6a C6b C7 C8 C9 C10 C10a C10b', '6b-10a 3a-10c 6a-10c 10b-10c', true, 'C10c'],
  ['perylene', '苝', 'C1 C2 C3 C3a C4 C5 C6 C6a C6b C7 C8 C9 C9a C10 C11 C12 C12a C12b', '3a-12c 6a-12c 12b-12c 6b-12d 9a-12d 12a-12d', true, 'C12c C12d'],
  ['phenalene', '莒', 'C1 C2 C3 C3a C4 C5 C6 C6a C7 C8 C9 C9a', '3a-9b 6a-9b 9a-9b', true, 'C9b'],
  ['acenaphthylene', '苊', 'C1 C2 C2a C3 C4 C5 C5a C6 C7 C8 C8a', '2a-8b 5a-8b 8a-8b', true, 'C8b'],
  ['aceanthrylene', '苊蒽', 'C1 C2 C2a C3 C4 C5 C5a C6 C6a C7 C8 C9 C10 C10a C10b', '6a-10a 2a-10c 5a-10c 10b-10c', true, 'C10c'],
  ['acephenanthrylene', '苊菲', 'C1 C2 C3 C3a C4 C5 C5a C6 C6a C7 C8 C9 C10 C10a C10b', '6a-10a 3a-10c 5a-10c 10b-10c', true, 'C10c'],
  ['chrysene', '䓛', 'C1 C2 C3 C4 C4a C4b C5 C6 C6a C7 C8 C9 C10 C10a C10b C11 C12 C12a', '4a-12a 4b-10b 6a-10a', true],
  ['triphenylene', '联三苯叉', 'C1 C2 C3 C4 C4a C4b C5 C6 C7 C8 C8a C8b C9 C10 C11 C12 C12a C12b', '4a-12b 4b-8a 8b-12a', true],
  ['tetracene', '并四苯', 'C1 C2 C3 C4 C4a C5 C5a C6 C6a C7 C8 C9 C10 C10a C11 C11a C12 C12a', '4a-12a 5a-11a 6a-10a', true],
  ['pentacene', '并五苯', 'C1 C2 C3 C4 C4a C5 C5a C6 C6a C7 C7a C8 C9 C10 C11 C11a C12 C12a C13 C13a C14 C14a', '4a-14a 5a-13a 6a-12a 7a-11a', true],
  ['hexacene', '并六苯', 'C1 C2 C3 C4 C4a C5 C5a C6 C6a C7 C7a C8 C8a C9 C10 C11 C12 C12a C13 C13a C14 C14a C15 C15a C16 C16a', '4a-16a 5a-15a 6a-14a 7a-13a 8a-12a', true],
  ['picene', '苉', 'C1 C2 C3 C4 C4a C5 C6 C6a C6b C7 C8 C8a C9 C10 C11 C12 C12a C12b C13 C14 C14a C14b', '4a-14b 6a-14a 6b-12b 8a-12a', true],
  ['pleiadene', '昴苯', 'C1 C2 C3 C3a C4 C5 C6 C6a C7 C7a C8 C9 C10 C11 C11a C12 C12a', '7a-11a 3a-12b 6a-12b 12a-12b', true, 'C12b'],
  ['coronene', '蒄', 'C1 C2 C2a C3 C4 C4a C5 C6 C6a C7 C8 C8a C9 C10 C10a C11 C12 C12a', '12a-12b 2a-12c 4a-12d 6a-12e 8a-12f 10a-12g 12b-12c 12c-12d 12d-12e 12e-12f 12f-12g 12g-12b', true, 'C12b C12c C12d C12e C12f C12g'],
  ['as-indacene', 'as-二环戊熳并苯', 'C1 C2 C3 C3a C4 C5 C5a C6 C7 C8 C8a C8b', '3a-8b 5a-8a', true],
  ['s-indacene', 's-二环戊熳并苯', 'C1 C2 C3 C3a C4 C4a C5 C6 C7 C7a C8 C8a', '3a-8a 4a-7a', true],
  ['heptalene', '并庚轮', 'C1 C2 C3 C4 C5 C5a C6 C7 C8 C9 C10 C10a', '5a-10a', true],
  ['tetraphene', '四芬', 'C1 C2 C3 C4 C4a C5 C6 C6a C7 C7a C8 C9 C10 C11 C11a C12 C12a C12b', '4a-12b 6a-12a 7a-11a', true],
  ['pentaphene', '五芬', 'C1 C2 C3 C4 C4a C5 C5a C6 C7 C7a C8 C8a C9 C10 C11 C12 C12a C13 C13a C13b C14 C14a', '4a-14a 5a-13b 7a-13a 8a-12a', true],
  ['hexaphene', '六芬', 'C1 C2 C3 C4 C4a C5 C5a C6 C7 C7a C8 C8a C9 C9a C10 C11 C12 C13 C13a C14 C14a C15 C15a C15b C16 C16a', '4a-16a 5a-15b 7a-15a 8a-14a 9a-13a', true],
  ['rubicene', '荭', 'C1 C2 C3 C3a C3b C4 C5 C6 C7 C7a C7b C7c C8 C9 C10 C10a C10b C11 C12 C13 C14 C14a C14b C14c', '3b-7a 10a-14e 10b-14a 3a-14d 7b-14d 14c-14d 7c-14e 14b-14e', true, 'C14d C14e'],
  ['trinaphthylene', '联三萘叉', 'C1 C2 C3 C4 C4a C5 C5a C5b C6 C6a C7 C8 C9 C10 C10a C11 C11a C11b C12 C12a C13 C14 C15 C16 C16a C17 C17a C17b C18 C18a', '4a-18a 5a-17b 5b-11a 6a-10a 11b-17a 12a-16a', true],
  ['phenanthridine', '菲啶', 'C1 C2 C3 C4 C4a N5 C6 C6a C7 C8 C9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['perimidine', '白啶', 'N1 C2 N3 C3a C4 C5 C6 C6a C7 C8 C9 C9a', '3a-9b 6a-9b 9a-9b', true, 'C9b'],
  ['1,7-phenanthroline', '1,7-菲咯啉', 'N1 C2 C3 C4 C4a C5 C6 C6a N7 C8 C9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['1,8-phenanthroline', '1,8-菲咯啉', 'N1 C2 C3 C4 C4a C5 C6 C6a C7 N8 C9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['1,9-phenanthroline', '1,9-菲咯啉', 'N1 C2 C3 C4 C4a C5 C6 C6a C7 C8 N9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['2,7-phenanthroline', '2,7-菲咯啉', 'C1 N2 C3 C4 C4a C5 C6 C6a N7 C8 C9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['2,8-phenanthroline', '2,8-菲咯啉', 'C1 N2 C3 C4 C4a C5 C6 C6a C7 N8 C9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['2,9-phenanthroline', '2,9-菲咯啉', 'C1 N2 C3 C4 C4a C5 C6 C6a C7 C8 N9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['3,7-phenanthroline', '3,7-菲咯啉', 'C1 C2 N3 C4 C4a C5 C6 C6a N7 C8 C9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['3,8-phenanthroline', '3,8-菲咯啉', 'C1 C2 N3 C4 C4a C5 C6 C6a C7 N8 C9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['4,7-phenanthroline', '4,7-菲咯啉', 'C1 C2 C3 N4 C4a C5 C6 C6a N7 C8 C9 C10 C10a C10b', '4a-10b 6a-10a', true],
  ['thianthrene', '二硫杂蒽', 'C1 C2 C3 C4 C4a S5 C5a C6 C7 C8 C9 C9a S10 C10a', '4a-10a 5a-9a', true],
  ['phenoxathiine', '氧硫杂蒽', 'C1 C2 C3 C4 C4a O5 C5a C6 C7 C8 C9 C9a S10 C10a', '4a-10a 5a-9a', true],
  ['oxanthrene', '二氧杂蒽', 'C1 C2 C3 C4 C4a O5 C5a C6 C7 C8 C9 C9a O10 C10a', '4a-10a 5a-9a', true],
  // the steroid numbering (not a fusion component): rings A 1-2-3-4-5-10,
  // B 5-6-7-8-9-10, C 8-9-11-12-13-14, D 13-14-15-16-17
  ['cyclopenta[a]phenanthrene', '环戊并[a]菲', 'C1 C2 C3 C4 C5 C6 C7 C8 C14 C15 C16 C17 C13 C12 C11 C9 C10', '5-10 8-9 13-14', true],
];

// ================================================================ templates
function parseLabel(t) {
  const m = t.match(/^(C|N|O|S)(\d+)([a-z]?)$/);
  if (!m) throw new Error('template label ' + t);
  return { el: m[1], key: LOC(+m[2], m[3] ? m[3].charCodeAt(0) - 96 : 0), lab: m[2] + m[3] };
}
// a FUSED_DEF-style row → a template like the elements of FUSED
function rowTemplate([en, zh, ring, fuse, zhWeak, extra]) {
  const per = ring.split(' ').map(parseLabel);
  const ext = extra ? extra.split(' ').map(parseLabel) : [];
  const atoms = [...per, ...ext];
  const idx = new Map(atoms.map((a, i) => [a.lab, i]));
  const bonds = [];
  for (let i = 0; i < per.length; i++) bonds.push([i, (i + 1) % per.length]);
  for (const f of fuse ? fuse.split(' ') : []) {
    const [a, b] = f.split('-');
    if (!idx.has(a) || !idx.has(b)) throw new Error(`template ${en}: ${f}`);
    bonds.push([idx.get(a), idx.get(b)]);
  }
  const nb = atoms.map(() => []);
  for (const [a, b] of bonds) { nb[a].push(b); nb[b].push(a); }
  return { en, zh, zhWeak: !!zhWeak, atoms, bonds, nb, nPer: per.length };
}
export const MORE_FUSED = MORE_FUSED_DEF.map(rowTemplate);
// The extra side in this central heptagon lies between the two
// terminal benzenes. Hexagonal projections which put the last peripheral
// locant there change the constitution. Use the complete perimeter only,
// not a new retained component when naming still larger systems.
// CCS 2017 pp. 78–82; compare Org. Lett. 2021, ol1c00520, SI pp. 13–16.
const tribenzoSeven=rowTemplate(['tribenzo[a,c,e][7]annulene','三苯并[a,c,e][7]轮烯',
  'C1 C2 C3 C4 C4a C4b C5 C6 C7 C8 C8a C9 C9a C10 C11 C12 C13 C13a C13b',
  '4a-13b 4b-8a 9a-13a',true]);

// all ways a template maps onto a graph (atoms: ids; nbr: Map id → ids;
// el: id → element), as Map(template index → atom id); at most `cap`
function templateMaps(T, atoms, nbr, el, cap = 64) {
  const n = T.atoms.length;
  if (n !== atoms.length) return [];
  const deg = (a) => nbr.get(a).length;
  const order = [];
  const seen = new Set([0]);
  const q = [0];
  while (q.length) { const i = q.shift(); order.push(i); for (const j of T.nb[i]) if (!seen.has(j)) { seen.add(j); q.push(j); } }
  if (order.length !== n) return [];
  const out = [];
  const map = new Array(n).fill(-1), used = new Set();
  const go = (d) => {
    if (out.length >= cap) return;
    if (d === n) { out.push(map.slice()); return; }
    const ti = order[d];
    const t = T.atoms[ti];
    const mappedNb = T.nb[ti].filter((j) => map[j] >= 0);
    const pool = mappedNb.length ? nbr.get(map[mappedNb[0]]) : atoms;
    for (const a of pool) {
      if (used.has(a) || el(a) !== t.el || deg(a) !== T.nb[ti].length) continue;
      if (!mappedNb.every((j) => nbr.get(a).includes(map[j]))) continue;
      map[ti] = a; used.add(a);
      go(d + 1);
      map[ti] = -1; used.delete(a);
    }
  };
  go(0);
  return out;
}

// ================================================================ ring perception
// The rings of an ortho- or ortho- and peri-fused system are the faces of its
// planar drawing: a minimum cycle basis (from Horton's candidate cycles), then
// checked to be a disc – every bond in one ring (periphery) or two, one
// periphery cycle, interior atoms in three rings, two rings sharing at most
// one bond, the rings orientable so that shared bonds run opposite ways.
function perceive(ids, nbrOf) {
  const n = ids.length;
  const ix = new Map(ids.map((a, i) => [a, i]));
  const adj = ids.map((a) => nbrOf(a).map((b) => ix.get(b)));
  for (const l of adj) {
    if (l.some((x) => x == null)) return refusal('环系数据不完整');
    if (l.length < 2) return refusal('环系无法识别');
    if (l.length > 4) return refusal('该环系的连接数超出稠合命名范围');
  }
  const edges = [], eOf = new Map();
  const ek = (i, j) => (i < j ? i * 4096 + j : j * 4096 + i);
  for (let i = 0; i < n; i++) for (const j of adj[i]) if (i < j) { eOf.set(ek(i, j), edges.length); edges.push([i, j]); }
  const E = edges.length, R = E - n + 1;
  if (R < 2) return refusal('环系无法识别');
  // Horton candidates: for each atom v and bond (x, y), the cycle of the two
  // shortest paths v…x, v…y and the bond, when the paths meet only at v
  const W = Math.ceil(E / 30);
  const cand = new Map();
  for (let v = 0; v < n; v++) {
    const dist = new Array(n).fill(-1), par = new Array(n).fill(-1);
    dist[v] = 0;
    const q = [v];
    for (let h = 0; h < q.length; h++) {
      const x = q[h];
      for (const y of [...adj[x]].sort((p, r) => p - r)) if (dist[y] < 0) { dist[y] = dist[x] + 1; par[y] = x; q.push(y); }
    }
    const path = (x) => { const p = [x]; while (x !== v) { x = par[x]; p.push(x); } return p; };
    for (const [x, y] of edges) {
      if (par[x] === y || par[y] === x) continue;
      if (Math.abs(dist[x] - dist[y]) > 1) continue;
      const px = path(x), py = path(y);
      const s = new Set(px);
      if (py.some((z) => z !== v && s.has(z))) continue;
      const cyc = [...px.reverse(), ...py.slice(0, -1)];
      const bits = new Array(W).fill(0);
      for (let i = 0; i < cyc.length; i++) { const e = eOf.get(ek(cyc[i], cyc[(i + 1) % cyc.length])); bits[Math.floor(e / 30)] |= 1 << (e % 30); }
      const key = bits.join(',');
      if (!cand.has(key)) cand.set(key, { bits, cyc });
    }
  }
  const cl = [...cand.values()].sort((a, b) => a.cyc.length - b.cyc.length || (a.bits.join(',') < b.bits.join(',') ? -1 : 1));
  // Gaussian elimination over GF(2): the shortest independent cycles
  const basis = [];   // { bits, piv }
  const chosen = [];
  for (const c of cl) {
    if (chosen.length === R) break;
    const b = c.bits.slice();
    for (const r of basis) if (b[Math.floor(r.piv / 30)] & (1 << (r.piv % 30))) for (let k = 0; k < W; k++) b[k] ^= r.bits[k];
    let piv = -1;
    for (let k = 0; k < W && piv < 0; k++) if (b[k]) for (let t = 0; t < 30; t++) if (b[k] & (1 << t)) { piv = k * 30 + t; break; }
    if (piv < 0) continue;
    // keep the basis reduced on its pivots
    for (const r of basis) if (r.bits[Math.floor(piv / 30)] & (1 << (piv % 30))) for (let k = 0; k < W; k++) r.bits[k] ^= b[k];
    basis.push({ bits: b, piv });
    chosen.push(c.cyc);
  }
  if (chosen.length !== R) return refusal('环系无法识别');
  // orient the rings: bonds shared by two rings run opposite ways
  const rings = chosen.map((c) => c.slice());
  const edgeRings = edges.map(() => []);
  const ringBonds = rings.map((c) => c.map((a, j) => eOf.get(ek(a, c[(j + 1) % c.length]))));
  ringBonds.forEach((bs, r) => bs.forEach((e, j) => edgeRings[e].push([r, j])));
  for (const er of edgeRings) if (er.length < 1 || er.length > 2) return refusal('环系不是邻位或迫位稠合（桥环）');
  for (let r = 0; r < rings.length; r++) for (let s = r + 1; s < rings.length; s++) {
    const S = new Set(rings[s]);
    if (rings[r].filter((a) => S.has(a)).length > 2) return refusal('两个环共用两个以上原子（桥环），不是邻位或迫位稠合');
  }
  const dirOf = (r, j) => [rings[r][j], rings[r][(j + 1) % rings[r].length]];
  const flip = (r) => {
    rings[r].reverse();
    ringBonds[r] = rings[r].map((a, j) => eOf.get(ek(a, rings[r][(j + 1) % rings[r].length])));
    for (const er of edgeRings) for (const p of er) if (p[0] === r) p[1] = -1;
    ringBonds[r].forEach((e, j) => { for (const p of edgeRings[e]) if (p[0] === r && p[1] === -1) { p[1] = j; break; } });
  };
  const done = new Array(rings.length).fill(false);
  done[0] = true;
  const rq = [0];
  while (rq.length) {
    const r = rq.shift();
    for (let j = 0; j < rings[r].length; j++) {
      const e = ringBonds[r][j];
      for (const [s] of edgeRings[e]) {
        if (s === r) continue;
        const [a, b] = dirOf(r, j);
        const js = edgeRings[e].find((p) => p[0] === s)[1];
        const [c, d] = dirOf(s, js);
        if (!done[s]) { if (c === a && d === b) flip(s); done[s] = true; rq.push(s); }
        else if (c === a && d === b) return refusal('环系无法画成平面稠环');
      }
    }
  }
  if (done.some((x) => !x)) return refusal('环系无法识别');
  // the periphery, counterclockwise when the rings are
  const next = new Map();
  for (let e = 0; e < E; e++) {
    if (edgeRings[e].length !== 1) continue;
    const [r, j] = edgeRings[e][0];
    const [a, b] = dirOf(r, j);
    if (next.has(a)) return refusal('环系无法画成平面稠环');
    next.set(a, b);
  }
  const per = [];
  let cur = next.keys().next().value;
  while (per.length <= n) { per.push(cur); cur = next.get(cur); if (cur === per[0]) break; }
  if (per.length !== next.size || cur !== per[0]) return refusal('环系的外周不是一个环，不是邻位或迫位稠合');
  const perSet = new Set(per);
  const ringsOf = ids.map(() => []);
  rings.forEach((c, r) => c.forEach((a) => ringsOf[a].push(r)));
  for (let i = 0; i < n; i++) {
    const d = adj[i].length, k = ringsOf[i].length;
    if (perSet.has(i) ? k !== d - 1 : (d !== 3 || k !== 3)) return refusal('环系无法画成平面稠环');
  }
  // CCS 2017 p. 77, IUPAC FR-4.4. Two components can be fused on adjacent
  // edges of a linking ring and meet at just one peripheral carbon.
  // Require three faces there, two distinct fused bonds and one boundary.
  const corner=adj.findIndex(ns=>ns.length===4);
  if(corner>=0 && (adj.some((ns,i)=>i!==corner && ns.length===4) || per.length!==n ||
      rings.some(c=>c.length<5||c.length>6) || ringsOf[corner].length!==3 ||
      adj[corner].filter(b=>edgeRings[eOf.get(ek(corner,b))].length===2).length!==2)){
    return refusal('该共顶点环系的稠合方式暂不支持');
  }
  return { ids, ix, n, adj, edges, eOf, ek, rings, ringBonds, edgeRings, per, perSet, ringsOf, corner };
}

// ================================================================ drawing on the hexagonal grid
// Each ring takes a cell of the grid; its bonds take the six sides of the
// cell in counterclockwise order (0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE) – a
// five-membered ring has one elongated bond over two sides, seven- and
// eight-membered rings one or two inserted bonds between two sides (-1:
// not a side, not used for fusion). Two fused rings sit in neighbouring cells,
// their common bond on opposite sides.
const HEX = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const PATTERNS = {
  5: [[0, 1, 2, 3, -1]],
  6: [[0, 1, 2, 3, 4, 5]],
  7: [[0, 1, 2, 3, 4, 5, -1]],
  8: [[0, 1, 2, -1, 3, 4, 5, -1], [0, 1, 2, 3, 4, 5, -1, -1], [0, 1, 2, 3, 4, -1, 5, -1], [0, 1, 2, 3, -1, 4, 5, -1]],
};
const variantCache = new Map();
function variants(n) {
  if (variantCache.has(n)) return variantCache.get(n);
  let pats = PATTERNS[n];
  if (!pats) {
    // larger rings (only two-ring systems): the inserted bonds split
    // between top and bottom
    const ins = n - 6, top = Math.ceil(ins / 2);
    pats = [[0, 1, ...new Array(top).fill(-1), 2, 3, 4, ...new Array(ins - top).fill(-1), 5]];
  }
  const out = new Map();
  for (const p of pats) for (let t = 0; t < n; t++) for (let k = 0; k < 6; k++) {
    const v = Array.from({ length: n }, (_, j) => { const s = p[(j + t) % n]; return s < 0 ? -1 : (s + k) % 6; });
    out.set(v.join(','), v);
  }
  const list = [...out.values()];
  variantCache.set(n, list);
  return list;
}

// all drawings: { cell: [[q, r]…] per ring, side: side arrays }
function drawings(S, cap = 4000) {
  const R = S.rings.length;
  const big = S.rings.some((c) => c.length > 8);
  if (S.rings.some((c) => c.length < 5)) return null;
  if (big && R > 2) return null;
  // ring order: breadth first over shared bonds
  const order = [0], seen = new Set([0]);
  for (let h = 0; h < order.length; h++) {
    const r = order[h];
    for (const e of S.ringBonds[r]) for (const [s] of S.edgeRings[e]) if (!seen.has(s)) { seen.add(s); order.push(s); }
  }
  const cell = new Array(R).fill(null), side = new Array(R).fill(null);
  const occ = new Map();
  const out = [];
  let steps = 0;
  const go = (t) => {
    if (out.length >= cap || ++steps > 200000) return;
    if (t === R) { out.push({ cell: cell.map((c) => c.slice()), side: side.map((s) => s.slice()) }); return; }
    const r = order[t];
    const cons = [];   // [position in ring r, required side, cell]
    for (let j = 0; j < S.rings[r].length; j++) {
      const e = S.ringBonds[r][j];
      for (const [s, js] of S.edgeRings[e]) {
        if (s === r || !side[s]) continue;
        const ss = side[s][js];
        if (ss < 0) return;
        cons.push([j, (ss + 3) % 6, [cell[s][0] + HEX[ss][0], cell[s][1] + HEX[ss][1]]]);
      }
    }
    let c = [0, 0];
    if (cons.length) {
      c = cons[0][2];
      if (cons.some((x) => x[2][0] !== c[0] || x[2][1] !== c[1])) return;
    }
    if (occ.has(c[0] + ',' + c[1])) return;
    for (const v of variants(S.rings[r].length)) {
      if (!cons.length) {
        // the first ring: its first regular bond on side 0 (rotations are
        // tried later)
        if (v.find((s) => s >= 0) !== 0) continue;
      } else if (!cons.every(([j, need]) => v[j] === need)) continue;
      cell[r] = c; side[r] = v; occ.set(c[0] + ',' + c[1], r);
      go(t + 1);
      cell[r] = null; side[r] = null; occ.delete(c[0] + ',' + c[1]);
    }
  };
  go(0);
  if (steps > 200000) return null;
  return out;
}

// rings in neighbouring cells that are not fused: overlapping bonds (FR-5.1.3)
function overlaps(S, d) {
  const at = new Map(d.cell.map((c, r) => [c[0] + ',' + c[1], r]));
  const fused = new Set();
  S.edgeRings.forEach((er) => { if (er.length === 2) fused.add(Math.min(er[0][0], er[1][0]) * 1000 + Math.max(er[0][0], er[1][0])); });
  let k = 0;
  d.cell.forEach((c, r) => {
    for (const h of HEX) {
      const s = at.get((c[0] + h[0]) + ',' + (c[1] + h[1]));
      if (s != null && s > r && !fused.has(r * 1000 + s)) {
        if(S.corner>=0 && S.rings[r].includes(S.corner) && S.rings[s].includes(S.corner))continue;
        k++;
      }
    }
  });
  return k;
}

// atom positions of a drawing (cell centres at x = √3(q + r/2), y = 1.5 r;
// a vertex between sides s and s+1 at angle 60s + 30 degrees)
function atomPositions(S, d) {
  const pos = new Array(S.n).fill(null);
  S.rings.forEach((cyc, r) => {
    const [q, rr] = d.cell[r];
    const cx = Math.sqrt(3) * (q + rr / 2), cy = 1.5 * rr;
    const sd = d.side[r], m = cyc.length;
    for (let j = 0; j < m; j++) {
      if (pos[cyc[j]]) continue;
      // the atom at the start of bond j: the start of a regular side, or the
      // end of the previous one (inserted atoms are moved a little along
      // the ring so that they do not coincide)
      const sNext = sd[j], sPrev = sd[(j - 1 + m) % m];
      let ang, off = 0;
      if (sNext >= 0) { ang = sNext * 60 - 30; if (sPrev < 0) off = 0.2; } else if (sPrev >= 0) { ang = sPrev * 60 + 30; off = -0.2; } else {
        let k = 2, s = sd[(j - k + m) % m];
        while (s < 0 && k < m) { k++; s = sd[(j - k + m) % m]; }
        ang = s * 60 + 30;
      }
      const t = (ang * Math.PI) / 180;
      pos[cyc[j]] = [cx + Math.cos(t) + off * -Math.sin(t), cy + Math.sin(t) + off * Math.cos(t)];
    }
  });
  return pos;
}

// ================================================================ orientation and numbering
const SYM = [];
for (const m of [0, 1]) for (let k = 0; k < 6; k++) SYM.push({ m, k });
const symCell = ({ m, k }, [q, r]) => {
  if (m) [q, r] = [-q - r, r];
  for (let i = 0; i < k; i++) [q, r] = [-r, q + r];
  return [q, r];
};
const symPos = ({ m, k }, [x, y]) => {
  if (m) x = -x;
  const a = (k * Math.PI) / 3;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};

const ELORD = { O: 0, S: 1, Se: 2, Te: 3, N: 4, P: 5, Si: 6, B: 7 };   // F > Cl > Br > I > O > S > … > N (P-25.3.3.1.2 b)

// CCS 2017 pp. 79–81. Three or four simple outer rings on alternating
// edges of a regular octagon lie at right angles. Compressing the octagon
// into one hexagonal cell makes two of them appear to share a bond.
// Enumerate only horizontal three-ring rows. The other two directions
// are perpendicular to that row. Use the same axial coordinates as below.
function octagonRows(S) {
  const R = S.rings.length;
  if (R !== 4 && R !== 5) return null;
  const hub = S.rings.findIndex(r => r.length === 8);
  if (hub < 0 || S.per.length !== S.n) return null;
  const side = S.ringBonds[hub].map(e => S.edgeRings[e].find(([r]) => r !== hub)?.[0]);
  const arms = side.filter(r => r != null);
  if (arms.length !== R - 1 || new Set(arms).size !== R - 1) return null;
  for (const r of arms) {
    if (![5,6].includes(S.rings[r].length) || S.ringBonds[r].filter(e => S.edgeRings[e].length > 1).length !== 1) return null;
  }
  const start = side.findIndex(r => r != null);
  if (side.some((r, i) => r != null && (i - start) % 2 !== 0)) return null;
  const rows = [];
  for (let i = 0; i < 8; i++) {
    const [east, north, west, south] = [0, 2, 4, 6].map(delta => side[(i + delta) % 8]);
    if (east == null || west == null || north == null) continue;
    const cell = new Array(R);
    cell[hub] = [0, 0];
    cell[east] = [1, 0]; cell[west] = [-1, 0];
    cell[north] = [-0.5, 1];
    if (south != null) cell[south] = [0.5, -1];
    rows.push({cell});
  }
  return rows.length ? rows : null;
}

// Numbers the whole ring system: every preferred orientation (P-25.3.2.3.3,
// FR-5.2), its peripheral numbering (P-25.3.3.1.1, FR-5.3), the choice
// between them (P-25.3.3.1.2, FR-5.4 a–d), interior atoms. Returns
// { list: [{ key: locant keys by atom index, …}] } (equally good numberings)
// or a refusal.
function numberSystem(S, el, legacy=false) {
  const rightAngles = !legacy && octagonRows(S);
  let ds = rightAngles || drawings(S);
  if (!ds) return refusal('环系含三元、四元环或过大的环，或无法画在六角网格上');
  if (!ds.length) return refusal('环系无法按规定的环形画出（需要变形的环），当前规则无法命名');
  // CCS 2017 pp. 79–81, 3.5.4. An undistorted octagon has
  // opposite edges four bonds apart. A hexagonal-grid projection
  // must not make a b,g pair collinear by collapsing the extra
  // edges together. Distort only if no ordinary orientation exists.
  if(!legacy && !rightAngles && S.rings.some(r=>r.length===8)){
    const standard=ds.filter(d=>S.rings.every((ring,r)=>{
      if(ring.length!==8)return true;
      const sides=d.side[r],fused=S.ringBonds[r].map((e,i)=>S.edgeRings[e].length>1?i:-1).filter(i=>i>=0);
      return fused.every((a,i)=>fused.slice(i+1).every(b=>
        (b-a===4)===(Math.abs(sides[a]-sides[b])===3)));
    }));
    if(standard.length)ds=standard;
  }
  const ov = ds.map((d) => overlaps(S, d));
  const minOv = Math.min(...ov);
  if (minOv > 0) return refusal('环系画出时有键重叠（如螺旋烃），当前规则无法命名');
  const R = S.rings.length;
  const fusedPair = new Set();
  S.edgeRings.forEach((er) => { if (er.length === 2) { fusedPair.add(er[0][0] * 1000 + er[1][0]); fusedPair.add(er[1][0] * 1000 + er[0][0]); } });
  // candidates: drawing, symmetry, horizontal row
  let cands = [];
  const seenCells = new Set();
  ds.forEach((d, di) => {
    if (ov[di] !== minOv) return;
    for (const g of SYM) {
      // Already oriented above. A reflection still changes the numbering.
      if (rightAngles && g.k !== 0) continue;
      const cells = d.cell.map((c) => symCell(g, c));
      const sig = cells.map((c) => c.join(',')).join(';') + '|' + di + '|' + g.m;
      if (seenCells.has(sig)) continue;
      seenCells.add(sig);
      const at = new Map(cells.map((c, r) => [c[0] + ',' + c[1], r]));
      // horizontal rows: runs of fused rings in neighbouring cells of one row
      const rows = [];
      for (let r = 0; r < R; r++) {
        const [q, y] = cells[r];
        const left = at.get((q - 1) + ',' + y);
        if (left != null && fusedPair.has(left * 1000 + r)) continue;
        const run = [r];
        let cur = r;
        for (;;) {
          const nx = at.get((cells[cur][0] + 1) + ',' + y);
          if (nx == null || !fusedPair.has(cur * 1000 + nx)) break;
          run.push(nx); cur = nx;
        }
        rows.push(run);
      }
      const L = Math.max(...rows.map((x) => x.length));
      for (const run of rows) {
        if (run.length !== L) continue;
        // quadrants (in quarters): centre of the row; X = 2q + r, Y = r
        const X = (c) => 2 * c[0] + c[1];
        const xc2 = X(cells[run[0]]) + X(cells[run[run.length - 1]]);   // 2 × centre
        const yc = cells[run[0]][1];
        let ur = 0, ll = 0, ab = 0;
        for (const c of cells) {
          const dx = 2 * X(c) - xc2, dy = c[1] - yc;
          const fx = (s) => (dx * s > 0 ? 2 : dx === 0 ? 1 : 0), fy = (s) => (dy * s > 0 ? 2 : dy === 0 ? 1 : 0);
          ur += fx(1) * fy(1); ll += fx(-1) * fy(-1); ab += dy > 0 ? 2 : dy === 0 ? 1 : 0;
        }
        cands.push({ di, g, cells, run, score: [L, ur, -ll, ab] });
      }
    }
  });
  const best = cands.reduce((b, c) => (!b || cmpArr(c.score, b.score) > 0 ? c : b), null).score;
  cands = cands.filter((c) => cmpArr(c.score, best) === 0);
  // numberings
  const isFusion = (i) => S.ringsOf[i].length > 1;
  const nums = [];
  const seenNum = new Set();
  for (const c of cands) {
    const d = ds[c.di];
    // clockwise periphery: the counterclockwise one reversed, unless mirrored
    const cw = c.g.m ? S.per.slice() : S.per.slice().reverse();
    const m = cw.length;
    // the uppermost ring (furthest right if several)
    let top = 0;
    for (let r = 1; r < R; r++) {
      const a = c.cells[r], b = c.cells[top];
      if (a[1] > b[1] || (a[1] === b[1] && 2 * a[0] + a[1] > 2 * b[0] + b[1])) top = r;
    }
    const inTop = new Set(S.rings[top]);
    const nf = cw.map((a) => inTop.has(a) && !isFusion(a));
    let starts = [];
    for (let i = 0; i < m; i++) if (nf[i] && !nf[(i - 1 + m) % m]) starts.push(i);
    if (!starts.length) {
      // no non-fusion atom: the next one clockwise round the system
      let i0 = cw.findIndex((a, i) => inTop.has(a) && !inTop.has(cw[(i + 1) % m]));
      if (i0 < 0) i0 = 0;
      for (let k = 1; k <= m; k++) { const i = (i0 + k) % m; if (!isFusion(cw[i])) { starts = [i]; break; } }
      if (!starts.length) continue;
    }
    // Each outer ring of octagonRows has a single non-fused run.
    if (starts.length > 1) {
      const pos = atomPositions(S, d).map((p) => symPos(c.g, p));
      const ymax = Math.max(...starts.map((i) => pos[cw[i]][1]));
      starts = starts.filter((i) => pos[cw[i]][1] > ymax - 1e-6);
    }
    for (const st of starts) {
      const order = [...cw.slice(st), ...cw.slice(0, st)];
      const key = new Array(S.n).fill(null);
      let num = 0, let_ = 0;
      for (const a of order) {
        if (!isFusion(a) || el(S.ids[a]) !== 'C') { num++; let_ = 0; key[a] = LOC(num, 0); } else { let_++; key[a] = LOC(num, let_); }
      }
      const sig = key.join(',');
      if (seenNum.has(sig)) continue;
      seenNum.add(sig);
      nums.push({ order, key, cand: c });
    }
  }
  if (!nums.length) return refusal('环系无法编号');
  // FR-5.4 / P-25.3.3.1.2: (a) heteroatoms as a set, (b) in the order O, S, N,
  // (c) fusion carbon atoms, (d) fusion heteroatoms
  const hetAtoms = [];
  for (let i = 0; i < S.n; i++) if (el(S.ids[i]) !== 'C') hetAtoms.push(i);
  const innerHet=hetAtoms.filter(i=>!S.perSet.has(i));
  if(legacy&&innerHet.length)return refusal('环系含内部杂原子，当前规则无法命名');
  for(const nb of nums){
    const nearest=i=>closestPeripheral(i,S.adj,v=>S.perSet.has(v),v=>nb.key[v]);
    const near=innerHet.map(i=>({i,...nearest(i)})).sort((a,b)=>a.lo-b.lo||ELORD[el(S.ids[a.i])]-ELORD[el(S.ids[b.i])]);
    for(let j=0;j<near.length;j++)nb.key[near[j].i]=Math.floor(Math.max(...S.per.map(i=>nb.key[i]))+1e-9)+1+j;
    nb.heteroDistances=near.map(n=>n.lo);
  }
  const vec = (nb) => {
    const k = nb.key;
    const a = hetAtoms.map((i) => k[i]).sort((x, y) => x - y);
    const b = [...hetAtoms].sort((x, y) => ELORD[el(S.ids[x])] - ELORD[el(S.ids[y])] || k[x] - k[y]).map((i) => k[i]);
    const c = S.per.filter((i) => isFusion(i) && el(S.ids[i]) === 'C').map((i) => k[i]).sort((x, y) => x - y);
    const dd = S.per.filter((i) => isFusion(i) && el(S.ids[i]) !== 'C').map((i) => k[i]).sort((x, y) => x - y);
    return [a, b, c, dd, nb.heteroDistances];
  };
  const cmpV = (x, y) => { for (let i = 0; i < x.length; i++) { const t = cmpArr(x[i], y[i]); if (t) return t; } return 0; };
  const vs = nums.map((nb) => ({ nb, v: vec(nb) }));
  const bv = vs.reduce((b, x) => (!b || cmpV(x.v, b.v) < 0 ? x : b), null).v;
  const win = vs.filter((x) => cmpV(x.v, bv) === 0).map((x) => x.nb);
  // interior atoms
  for (const nb of win) interiorNumbering(S, nb);
  return { list: win, rows: best[0] };
}

// CCS 2017 §3.5.4.4, P-25.3.3.2–3. Count bonds, not edges
// of a particular SSSR. Resolve ties using the lower peripheral
// number. Both fixed and generated parents use the same path.
function closestPeripheral(start,adj,isPer,loc) {
  let front=[start];const seen=new Set(front);
  for(let d=1;d<=adj.length;d++){
    const next=[];
    for(const v of front)for(const w of adj[v]){
      if(seen.has(w))continue;
      next.push(w);seen.add(w);
    }
    const per=next.filter(isPer);
    if(per.length)return {d,lo:Math.min(...per.map(loc))};
    front=next;
  }
  throw new Error('Disconnected fused template');
}
// Convert the numbering of the complete parent only. Component
// fusion letters, structural template indexes and the surrounding
// perimeter stay unchanged. Never mutate the shared template.
export function interiorLocants(T) {
  if(!T.nPer||T.nPer===T.atoms.length)return T;
  const used=new Set();
  const atoms=T.atoms.map((a,i)=>{
    if(i<T.nPer||a.el!=='C')return a;
    const {d,lo}=closestPeripheral(i,T.nb,v=>v<T.nPer,v=>T.atoms[v].key);
    const key=lo+d/100000;
    return {...a,key,lab:locStr(key),sup:locStr(key)};
  });
  for(const a of atoms){
    if(used.has(a.lab))return refusal('该稠环的内部位次不能唯一确定');
    used.add(a.lab);
  }
  return {...T,atoms};
}

// OPSIN 2.10 gives the interiors of some constructed parents
// the reverse terminal letters from some CAS-indexed sources. Use
// the sites established from the *connectivity* of each parent.
// The caller must not guess which numbering an old plain letter uses.
const readerFused=[
  ['as-indaceno[3,4-cd]pyran','as-二环戊熳并苯并[3,4-cd]吡喃',{'2a¹':'9c'},true],
  ['[1]benzopyrano[4,3,2-ij]isoquinoline','[1]苯并吡喃并[4,3,2-ij]异喹啉',{'3a¹':'11c'},true],
  ['phenanthro[1,10-de][1,3]dioxin','菲并[1,10-de][1,3]二氧杂环己熳',{'3a¹':'11c'},true],
  ['cyclopenta[cd]indene','环戊熳并[cd]茚',{'2a¹':'7b'},true],
  ['[1,3]dioxolo[4,5-j]pyrrolo[3,2,1-de]phenanthridin','[1,3]二氧杂环戊熳并[4,5-j]吡咯并[3,2,1-de]菲啶',{'3a¹':'12c'},true],
  ['dipyrido[2,1-f:3′,2′,1′-ij][1,6]naphthyridine','二吡啶并[2,1-f:3′,2′,1′-ij][1,6]萘啶',{'4¹':'13c'},true],
  ['phenanthro[10,1-bc]furan','菲并[10,1-bc]呋喃',{'3a¹':'10c'},true],
  ['phenanthro[10,1-bc]pyran','菲并[10,1-bc]吡喃',{'3a¹':'11c'},true],
  ['phenanthro[3,2-b:10,1-b′c′]difuran','菲并[3,2-b:10,1-b′c′]二呋喃',{'3b¹':'11b'},true],
  ['phenanthro[4,5-bcd]furan','菲并[4,5-bcd]呋喃',{'3a¹':'9c'},true],
  ['cyclohepta[bc]acenaphthylene','环庚熳并[bc]苊',{'3a¹':'10c','4a¹':'10b'}],
  ['furo[2′,3′,4′:4,5]naphtho[2,1-c]pyran','呋喃并[2′,3′,4′:4,5]萘并[2,1-c]吡喃',{'3a¹':'10c'},true],
  ['acenaphthyleno[8,1-cd]oxepin','苊并[8,1-cd]氧杂䓬',{'4a¹':'10b','5a¹':'10c'},true],
  ['naphtho[1,8-bc]furan','萘并[1,8-bc]呋喃',{'2a¹':'8b'},true],
  ['furo[4′,3′,2′:4,5]naphtho[1,2-b][1,4]dioxine','呋喃并[4′,3′,2′:4,5]萘并[1,2-b][1,4]二氧杂环己熳',{'3a¹':'10c'},true],
  ['indolo[3,2,1-de]pyrido[3,2,1-ij][1,5]naphthyridine','吲哚并[3,2,1-de]吡啶并[3,2,1-ij][1,5]萘啶',{'4¹':'13c','6a¹':'13b'}]
];
export function readerFusionLocants(name){
  const s=name.toLowerCase().trim();
  const primed=s.replace(/[’']/g,'′');
  const special=readerFused.find(([en,zh,,suffix])=>suffix?
    [en,zh].some(parent=>primed.includes(parent+'-')||primed.endsWith(parent)):s.endsWith(en)||s.endsWith(zh));
  if(special){
    const entries=special[2];
    if(Object.values(entries).some(loc=>s.includes(loc)))return null;
    let ok=true;
    const word=name.replace(/\d+[a-z]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,x=>{
      if(!entries[x])ok=false;
      return entries[x]||x;
    });
    return ok?{word,confirm:!!special[3]}:null;
  }
  // An inflected parent (e.g. pyren-4-ol) must not retarget an
  // interior locant of an unrelated parent in the same name.
  const pyreneSuffix=/(?:pyren-|芘-)\d/.test(s);
  const candidates=MORE_FUSED.filter(t=>t.atoms.length>t.nPer && (s.endsWith(t.en)||s.endsWith(t.zh)||pyreneSuffix&&t.en==='pyrene'));
  const t=candidates.sort((a,b)=>b.atoms.length-a.atoms.length)[0];
  if(!t||/\b(?:dibenzo|cyclo[a-z]+)\[/.test(s))return null;
  const modern=interiorLocants(t);
  if(modern.refuse)return null;
  const map=new Map(modern.atoms.map((a,i)=>[a.lab,t.atoms[i].lab]));
  let failed=false;
  const translated=name.replace(/\d+[a-z][⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,x=>{
    if(!map.has(x)){failed=true;return x;}
    return map.get(x);
  });
  return failed?null:{word:translated,confirm:pyreneSuffix};
}

// Interior atoms (CAS style, FR-5.5.2 a–c): from the highest-numbered atom
// with an unnumbered interior neighbour, the longest path of unnumbered
// interior atoms takes the letters following the highest locant; at a branch
// the atom nearer to the lower-numbered peripheral atom first. The 2013
// superscript locant (P-25.3.3.3.1): the nearest peripheral atom (lowest
// locant if several) and the number of bonds to it.
function interiorNumbering(S, nb) {
  const key = nb.key;
  const interior = [];
  for (let i = 0; i < S.n; i++) if (!S.perSet.has(i)) interior.push(i);
  nb.sup = new Map();
  if (!interior.length) return;
  const inter = new Set(interior);
  // distance to the periphery and the lowest peripheral locant at that distance
  const near = new Map();
  for (const v of interior) {
    const dist = new Map([[v, 0]]);
    let fr = [v], found = [];
    while (fr.length && !found.length) {
      const nf = [];
      for (const u of fr) for (const w of S.adj[u]) if (!dist.has(w)) { dist.set(w, dist.get(u) + 1); nf.push(w); }
      found = nf.filter((w) => S.perSet.has(w));
      fr = nf;
    }
    const lo = Math.min(...found.map((w) => key[w]));
    near.set(v, { d: dist.get(found[0]), lo });
  }
  const maxKey = Math.max(...key.filter(k=>k!=null));
  const base = Math.floor(maxKey + 1e-9);
  let letter = Math.round((maxKey - base) * 100);
  const cmpNear = (a, b) => near.get(a).lo - near.get(b).lo;
  // the longest path of unnumbered interior atoms from v
  const longest = (v, used) => {
    let best = [v];
    for (const w of [...S.adj[v]].filter((x) => inter.has(x) && key[x] == null && !used.has(x)).sort(cmpNear)) {
      used.add(w);
      const p = longest(w, used);
      used.delete(w);
      if (p.length + 1 > best.length) best = [v, ...p];
    }
    return best;
  };
  let guard = 0;
  while (interior.some((v) => key[v] == null) && guard++ < 100) {
    const numbered = [];
    for (let i = 0; i < S.n; i++) if (key[i] != null) numbered.push(i);
    numbered.sort((a, b) => key[b] - key[a]);
    let start = null;
    for (const a of numbered) {
      const cs = S.adj[a].filter((x) => inter.has(x) && key[x] == null).sort(cmpNear);
      if (cs.length) {
        let bp = null;
        for (const c of cs) { const p = longest(c, new Set([c])); if (!bp || p.length > bp.length) bp = p; }
        start = bp;
        break;
      }
    }
    if (!start) break;
    for (const v of start) { letter++; key[v] = LOC(base, letter); }
  }
  // superscript form
  const supTaken = new Set();
  for (const v of [...interior].sort((a, b) => near.get(a).lo - near.get(b).lo || key[a] - key[b])) {
    if(Number.isInteger(key[v]))continue; // numbered interior heteroatoms
    const { d } = near.get(v);
    // candidates: peripheral atoms at distance d, lowest first
    const dist = new Map([[v, 0]]);
    let fr = [v];
    for (let k = 0; k < d; k++) { const nf = []; for (const u of fr) for (const w of S.adj[u]) if (!dist.has(w)) { dist.set(w, k + 1); nf.push(w); } fr = nf; }
    const ps = fr.filter((w) => S.perSet.has(w)).sort((a, b) => key[a] - key[b]);
    for (const w of ps) {
      const s = locStr(key[w]) + String(d).replace(/\d/g, (x) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+x]);
      if (!supTaken.has(s)) { supTaken.add(s); nb.sup.set(v, s); break; }
    }
  }
}

// the template of one numbering: atoms in locant order, periphery first
function templateOf(S, el, nb, en, zh, zhWeak) {
  const idxs = [...nb.order, ...[...Array(S.n).keys()].filter((i) => !S.perSet.has(i)).sort((a, b) => nb.key[a] - nb.key[b])];
  const pos = new Map(idxs.map((a, i) => [a, i]));
  const atoms = idxs.map((a) => {
    const t = { el: el(S.ids[a]), key: nb.key[a], lab: locStr(nb.key[a]) };
    if (nb.sup?.has(a)) t.sup = nb.sup.get(a);
    return t;
  });
  const bonds = [];
  const m = nb.order.length;
  for (let i = 0; i < m; i++) bonds.push([i, (i + 1) % m]);
  const perE = new Set();
  for (let i = 0; i < m; i++) perE.add(S.ek(nb.order[i], nb.order[(i + 1) % m]));
  for (const [a, b] of S.edges) if (!perE.has(S.ek(a, b))) bonds.push([pos.get(a), pos.get(b)]);
  const nbr = atoms.map(() => []);
  for (const [a, b] of bonds) { nbr[a].push(b); nbr[b].push(a); }
  return { en, zh, zhWeak, atoms, bonds, nb: nbr, nPer: m };
}

// a template as a FUSED_DEF-style row (for MORE_FUSED_DEF and the tests)
export function templateRow(T) {
  const lab = (i) => T.atoms[i].el + T.atoms[i].lab;
  const per = T.atoms.slice(0, T.nPer).map((a, i) => lab(i)).join(' ');
  const fuse = T.bonds.slice(T.nPer).map(([a, b]) => T.atoms[a].lab + '-' + T.atoms[b].lab).join(' ');
  const ext = T.atoms.slice(T.nPer).map((a, i) => lab(T.nPer + i)).join(' ');
  return [T.en, T.zh, per, fuse, T.zhWeak, ext || undefined];
}

// ================================================================ components
// The components a fusion name is built from (P-25.3.1.2.1): monocycles,
// retained and systematic polycyclic parents, benzoheterocycles. Each
// occurrence in the ring system: its rings, its atoms, its own numberings
// ({ key: Map(atom → locant), per: atoms of its periphery from locant 1,
// fus: its own fusion atoms }).
const ELRANK = { N: 0, O: 1, S: 2, Se: 3, Te: 4, P: 5, Si: 6, B: 7 };          // P-25.3.2.4 (a): N > O > S
const ALK = ['', '', '', 'prop', 'but', 'pent', 'hex', 'hept', 'oct', 'non', 'dec', 'undec', 'dodec', 'tridec', 'tetradec', 'pentadec', 'hexadec', 'heptadec', 'octadec', 'nonadec', 'icos'];
// Both carbon and heterocarbon components must have an implemented stem.
// Reject a missing stem before forming a prefix, not after interpolation.
const carbonStem = (n) => Number.isInteger(n) && n >= 3 && n < ALK.length ? ALK[n] : null;
const PRE_SPECIAL = { benzene: 'benzo', furan: 'furo', imidazole: 'imidazo', pyridine: 'pyrido', pyrimidine: 'pyrimido', thiophene: 'thieno', naphthalene: 'naphtho', anthracene: 'anthra', phenanthrene: 'phenanthro' };
const PRIME = (k) => '′'.repeat(k);

// '1,3-oxazole' → ['1,3', 'oxazole']; 'as-indacene' keeps its prefix
const splitLoc = (name) => { const m = name?.match(/^(\d+[a-z]?(?:,\d+[a-z]?)*)-(.*)$/); return m ? [m[1], m[2]] : [null, name]; };
// prefix form of a component (P-25.3.2.2): retained contractions (also at
// the end of a benzo name: benzofuro, benzothieno), else e → o or + o
function enPrefix(stem) {
  if (PRE_SPECIAL[stem]) return PRE_SPECIAL[stem];
  if (stem.startsWith('benz')) for (const k of ['furan', 'thiophene', 'imidazole', 'pyridine', 'pyrimidine']) if (stem.endsWith(k)) return stem.slice(0, -k.length) + PRE_SPECIAL[k];
  return stem.endsWith('e') ? stem.slice(0, -1) + 'o' : stem + 'o';
}
// the forms of a component name: as a whole name, as the parent of a fusion
// name (heteroatom locants in brackets, FR-4.8), as a prefix
export function forms(en, zh) {
  const [l, s] = splitLoc(en);
  const [zl, zs] = splitLoc(zh);
  return {
    en, zh,
    enP: l ? `[${l}]${s}` : s,
    enPre: (l ? `[${l}]` : '') + enPrefix(s),
    zhP: zh == null ? null : zl ? `[${zl}]${zs}` : zs,
    zhPre: zh == null ? null : (zl ? `[${zl}]` : '') + zs + '并',
    brk: !!l,
  };
}

// seniority data of a component (P-25.3.2.4): elements, ring sizes, rings in
// the horizontal row, heteroatom and fusion carbon locants in its numbering
function seniority(els, sizes, rows, hetLocs, hetOrd, fusLocs) {
  const cnt = Object.fromEntries(Object.keys(ELORD).map(e=>[e,0]));
  for (const e of els) if (e !== 'C') cnt[e]++;
  const het = els.filter((e) => e !== 'C');
  return {
    top: het.length ? Math.min(...het.map((e) => ELRANK[e])) : 9,
    nR: sizes.length, sizes: [...sizes].sort((a, b) => b - a), nHet: het.length,
    variety: new Set(het).size, cnt: Object.values(cnt), rows, hetLocs, hetOrd, fusLocs,
  };
}
// negative when component a is the more senior (P-25.3.2.4 a–j)
function cmpSen(a, b) {
  const x = (a.def || a).sen, y = (b.def || b).sen;
  if (x.top !== y.top) return x.top - y.top;                                    // (a)
  if (x.nR !== y.nR) return y.nR - x.nR;                                        // (b)
  for (let i = 0; i < x.sizes.length; i++) if (x.sizes[i] !== y.sizes[i]) return y.sizes[i] - x.sizes[i];   // (c)
  if (x.nHet !== y.nHet) return y.nHet - x.nHet;                                // (d)
  if (x.variety !== y.variety) return y.variety - x.variety;                    // (e)
  for (let i = 0; i < x.cnt.length; i++) if (x.cnt[i] !== y.cnt[i]) return y.cnt[i] - x.cnt[i];   // (f) O, S, Se, Te, N…
  if (x.rows !== y.rows) return y.rows - x.rows;                                // (g)
  return cmpArr(x.hetLocs, y.hetLocs) || cmpArr(x.hetOrd, y.hetOrd) || cmpArr(x.fusLocs, y.fusLocs);   // (h)–(j)
}

// retained polycyclic components (from FUSED and MORE_FUSED) and the
// benzoheterocycles among the built-in templates (used only as units, FR-3.5)
const POLY_NAMES = new Set(['naphthalene', 'anthracene', 'phenanthrene', 'indene', 'azulene', 'pentalene', 'fluorene',
  'indole', 'isoindole', 'indolizine', 'indazole', 'quinoline', 'isoquinoline', 'quinazoline', 'quinoxaline', 'cinnoline', 'phthalazine',
  '1,5-naphthyridine', '1,6-naphthyridine', '1,7-naphthyridine', '1,8-naphthyridine', '2,6-naphthyridine', '2,7-naphthyridine',
  'pteridine', 'quinolizine', 'pyrrolizine', 'carbazole', 'acridine', 'phenazine', 'phenothiazine', 'phenoxazine', 'xanthene',
  'thioxanthene', '1,10-phenanthroline', 'purine']);
const UNIT_NAMES = new Set(['benzimidazole', 'benzotriazole', '1,3-benzoxazole', '1,3-benzothiazole', '1,2-benzoxazole', '1,2-benzothiazole',
  '2,1-benzoxazole', '2,1,3-benzoxadiazole', '2,1,3-benzothiadiazole', '1-benzofuran', '2-benzofuran', '1-benzothiophene', '2-benzothiophene',
  '1,3-benzodioxole', '1-benzopyran', '2-benzopyran', '1,4-benzodioxine', '1,4-benzoxazine', '1,4-benzothiazine', '1-benzazepine',
  '3-benzazepine', '1,4-benzodiazepine', '1,5-benzodiazepine']);
const NOT_COMPONENT = new Set(['cyclopenta[a]phenanthrene']);

const nPerOf = (T) => { if (T.nPer) return T.nPer; let p = 0; while (p < T.bonds.length && T.bonds[p][0] === p) p++; return p; };
let LIB = null;
function library() {
  if (LIB) return LIB;
  LIB = { byKey: new Map(), maxRings: 1, units: [] };
  const add = (T, kind) => {
    const ids = T.atoms.map((_, i) => i);
    const S = perceive(ids, (a) => T.nb[a]);
    if (S.refuse) return;
    const el = (i) => T.atoms[i].el;
    const nPer = nPerOf(T);
    const els = T.atoms.map((a) => a.el);
    const het = ids.filter((i) => els[i] !== 'C');
    const def = {
      id: T.en, kind, T, nPer, ...forms(T.en, T.zh), zhWeak: T.zhWeak,
      sen: seniority(els, S.rings.map((r) => r.length), null,
        het.map((i) => T.atoms[i].key).sort((x, y) => x - y),
        [...het].sort((x, y) => ELRANK[els[x]] - ELRANK[els[y]] || 0).map((i) => T.atoms[i].key),
        ids.filter((i) => i < nPer && T.nb[i].length === 3 && els[i] === 'C').map((i) => T.atoms[i].key).sort((x, y) => x - y)),
    };
    // rings in the horizontal row (P-25.3.2.4 g): only when needed
    let rows = null;
    Object.defineProperty(def.sen, 'rows', { get: () => { if (rows == null) { const N = numberSystem(S, el); rows = N.refuse ? 1 : N.rows; } return rows; } });
    // (the O, S, N order of P-25.3.2.4 (i) is O > S > … > N)
    def.sen.hetOrd = [...het].sort((x, y) => (els[x] === els[y] ? T.atoms[x].key - T.atoms[y].key : ELORD[els[x]] - ELORD[els[y]])).map((i) => T.atoms[i].key);
    const key = `${S.rings.length}|${ids.length}|${['C', 'N', 'O', 'S', 'P', 'B'].map((e) => els.filter((x) => x === e).length).join(',')}`;
    if (!LIB.byKey.has(key)) LIB.byKey.set(key, []);
    LIB.byKey.get(key).push(def);
    LIB.maxRings = Math.max(LIB.maxRings, S.rings.length);
  };
  for (const T of FUSED) if (POLY_NAMES.has(T.en)) add(T, 'poly'); else if (UNIT_NAMES.has(T.en)) add(T, 'unit');
  for (const T of MORE_FUSED) if (!NOT_COMPONENT.has(T.en)) add(T, 'poly');
  return LIB;
}

// a monocycle: benzene, [n]annulene (cyclopenta…, cyclohepta… as prefixes),
// a retained or Hantzsch–Widman heteromonocycle (heteroatoms numbered as in
// P-22.2.2 / P-31.1.4.2.4), or a larger heteroring with an "ine" name
// (P-25.2.2.1.2)
function monoOcc(S, el, r) {
  const cyc = S.rings[r], k = cyc.length;
  const E = (a) => el(S.ids[a]);
  const orders = [];
  for (let s = 0; s < k; s++) for (const d of [1, -1]) orders.push(Array.from({ length: k }, (_, j) => cyc[(s + d * j + 2 * k) % k]));
  const mk = (order) => ({ key: new Map(order.map((a, i) => [a, LOC(i + 1)])), per: order, fus: new Set() });
  const els = cyc.map(E);
  let def;
  let nums;
  if (els.every((e) => e === 'C')) {
    if (!carbonStem(k)) return null;
    const id = k === 6 ? 'benzene' : `[${k}]annulene`;
    def = {
      id, kind: 'mono', hc: true, benzene: k === 6,
      en: k === 6 ? 'benzene' : k >= 7 ? id : null, enP: k === 6 ? 'benzene' : k >= 7 ? id : null,
      enPre: k === 6 ? 'benzo' : `cyclo${carbonStem(k)}a`,
      zh: k === 6 ? '苯' : k >= 7 ? `[${k}]轮烯` : null, zhP: k === 6 ? '苯' : k >= 7 ? `[${k}]轮烯` : null,
      zhPre: k === 6 ? '苯并' : `环${zhStemN(k)}${k>10?'碳':''}熳并`,
      sen: seniority(els, [k], 1, [], [], []),
    };
    nums = orders.map(mk);
  } else {
    let best = null, bestOrders = [];
    const better = (hv, b) => (k <= 10 ? cmpArr(hv.first, b.first) || cmpArr(hv.all, b.all) || cmpArr(hv.ord, b.ord) : cmpArr(hv.all, b.all) || cmpArr(hv.ord, b.ord));
    for (const o of orders) {
      const hv = heteroVec(E, o, new Map(o.map((a, i) => [a, i + 1])));
      if (!best || better(hv, best) < 0) { best = hv; bestOrders = [o]; } else if (better(hv, best) === 0) bestOrders.push(o);
    }
    let en, zh;
    if (k <= 10) {
      const H = monoHetero(k, best, E);
      en = H.m.en; zh = H.m.zh;
    } else {
      // e.g. 1,4,7,10,13-pentaoxacyclopentadecine
      const by = Object.fromEntries(Object.keys(ELORD).map(e=>[e,[]]));
      const o = bestOrders[0];
      o.forEach((a, i) => { if (E(a) !== 'C') by[E(a)].push(i + 1); });
      if (!carbonStem(k)||k>99) return null;
      const locs = Object.values(by).flat().join(',');
      const pre=largeHeterocycle(o.map(E),k);
      en = `${locs}-${pre.en}cyclo${carbonStem(k)}ine`;
      zh = `${locs}-${pre.zh}`;
    }
    const o0 = bestOrders[0];
    const hetIdx = o0.map((a, i) => [E(a), i + 1]).filter(([e]) => e !== 'C');
    def = {
      id: en, kind: 'mono', hc: false, hetMono: true, ...forms(en, zh),
      sen: seniority(els, [k], 1, hetIdx.map(([, i]) => LOC(i)), [...hetIdx].sort((x, y) => ELORD[x[0]] - ELORD[y[0]] || x[1] - y[1]).map(([, i]) => LOC(i)), []),
    };
    nums = bestOrders.map(mk);
  }
  return { def, rings: [r], atoms: new Set(cyc), nums };
}

// the atoms and bonds of a set of rings
function subGraph(S, rings) {
  const atoms = new Set();
  const nbr = new Map();
  for (const r of rings) for (const a of S.rings[r]) { atoms.add(a); if (!nbr.has(a)) nbr.set(a, new Set()); }
  for (const r of rings) {
    const c = S.rings[r];
    for (let j = 0; j < c.length; j++) { const a = c[j], b = c[(j + 1) % c.length]; nbr.get(a).add(b); nbr.get(b).add(a); }
  }
  return { atoms, nbr: new Map([...nbr].map(([a, s]) => [a, [...s]])) };
}

// occurrences of the template components in a set of rings
function templateOccs(S, el, rings, kinds) {
  const lib = library();
  const { atoms, nbr } = subGraph(S, rings);
  const arr = [...atoms];
  const E = (a) => el(S.ids[a]);
  const key = `${rings.length}|${arr.length}|${['C', 'N', 'O', 'S', 'P', 'B'].map((e) => arr.filter((a) => E(a) === e).length).join(',')}`;
  const out = [];
  for (const def of lib.byKey.get(key) || []) {
    if (!kinds.includes(def.kind)) continue;
    const maps = templateMaps(def.T, arr, nbr, E, 64);
    if (!maps.length) continue;
    const nums = maps.map((mp) => ({
      key: new Map(mp.map((a, ti) => [a, def.T.atoms[ti].key])),
      per: mp.slice(0, def.nPer),
      fus: new Set(mp.filter((a, ti) => def.T.nb[ti].length === 3)),
    }));
    out.push({ def, rings: [...rings].sort((a, b) => a - b), atoms, nums });
  }
  return out;
}

// connected sets of rings (fused through bonds), 2 … max rings
function ringSets(S, max) {
  const R = S.rings.length;
  const nb = S.rings.map(() => new Set());
  for (const er of S.edgeRings) if (er.length === 2) { nb[er[0][0]].add(er[1][0]); nb[er[1][0]].add(er[0][0]); }
  const seen = new Set(), out = [];
  let frontier = [...Array(R).keys()].map((r) => [r]);
  for (let size = 2; size <= Math.min(max, R); size++) {
    const nf = [];
    for (const set of frontier) {
      const s = new Set(set);
      for (const r of set) for (const x of nb[r]) {
        if (s.has(x)) continue;
        const t = [...set, x].sort((a, b) => a - b);
        const k = t.join(',');
        if (seen.has(k)) continue;
        seen.add(k);
        nf.push(t);
        if (seen.size > 20000) return null;
      }
    }
    out.push(...nf);
    frontier = nf;
  }
  return out;
}

// a benzoheterocycle (P-25.2.2.4): a built-in template, or locants of the
// heteroatoms in the bicycle's own numbering + benzo + the heteroring's name
function unitOcc(S, el, rb, rh, hetDef) {
  const t = templateOccs(S, el, [rb, rh], ['unit']);
  if (t.length) return t[0];
  const { atoms, nbr } = subGraph(S, [rb, rh]);
  const arr = [...atoms];
  const E = (a) => el(S.ids[a]);
  const S2 = perceive(arr, (a) => nbr.get(a));
  if (S2.refuse) return null;
  const N = numberSystem(S2, (i) => E(i));
  if (N.refuse) return null;
  const nums = N.list.map((nb) => ({ key: new Map(nb.order.map((i) => [S2.ids[i], nb.key[i]])), per: nb.order.map((i) => S2.ids[i]), fus: new Set(S2.ids.filter((a, i) => S2.ringsOf[i].length > 1)) }));
  const k0 = nums[0].key;
  const het = arr.filter((a) => E(a) !== 'C');
  const ord = [...het].sort((x, y) => ELORD[E(x)] - ELORD[E(y)] || k0.get(x) - k0.get(y));
  const locs = ord.map((a) => locStr(k0.get(a))).join(',');
  const stem = splitLoc(hetDef.en)[1];
  const zstem = hetDef.zh == null ? null : splitLoc(hetDef.zh)[1];
  const en = `${locs}-${/^[aeiouy]/.test(stem) ? 'benz' : 'benzo'}${stem}`;
  const zh = zstem == null ? null : `${locs}-苯并${zstem}`;
  const def = {
    id: en, kind: 'unit', ...forms(en, zh),
    sen: seniority(arr.map(E), [S.rings[rb].length, S.rings[rh].length], N.rows,
      het.map((a) => k0.get(a)).sort((x, y) => x - y), ord.map((a) => k0.get(a)),
      [...nums[0].fus].filter((a) => E(a) === 'C').map((a) => k0.get(a)).sort((x, y) => x - y)),
  };
  return { def, rings: [rb, rh].sort((a, b) => a - b), atoms, nums };
}

// ================================================================ decompositions
// A decomposition: the parent component and the attached components, fused
// together as a tree (a third component fused to two components fused
// together cannot be named, P-25.5, FR-7); each attached component has its
// base (the component of the next lower order it is fused to), its shared
// atoms with it a path round both peripheries.
function shared(a, b) { const s = new Set(); for (const x of a.atoms) if (b.atoms.has(x)) s.add(x); return s; }
function contiguous(per, sh) {
  const m = per.length;
  let st = -1;
  for (let i = 0; i < m; i++) if (sh.has(per[i]) && !sh.has(per[(i - 1 + m) % m])) { if (st >= 0) return null; st = i; }
  if (st < 0) return null;
  for (let j = 0; j < sh.size; j++) if (!sh.has(per[(st + j) % m])) return null;
  return st;
}
function buildTree(occs, root, corner) {
  const n = occs.length;
  const adj = occs.map(() => []);
  const sh = new Map();
  let edges = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const s = shared(occs[i], occs[j]);
    if (s.size === 1 && !(corner>=0 && s.has(corner) && occs.some((link,k)=>
        k!==i && k!==j && link.atoms.has(corner) &&
        shared(link,occs[i]).size===2 && shared(link,occs[j]).size===2))) return null;
    if (s.size >= 2) { adj[i].push(j); adj[j].push(i); sh.set(i * 1000 + j, s); sh.set(j * 1000 + i, s); edges++; }
  }
  if (edges !== n - 1) return null;
  const base = new Array(n).fill(-1), order = new Array(n).fill(-1);
  order[root] = 0;
  const q = [root];
  while (q.length) { const i = q.shift(); for (const j of adj[i]) if (order[j] < 0) { order[j] = order[i] + 1; base[j] = i; q.push(j); } }
  if (order.some((o) => o < 0)) return null;
  const comps = occs.map((occ, i) => ({ occ, base: base[i], order: order[i], kids: [], sh: base[i] >= 0 ? sh.get(i * 1000 + base[i]) : null }));
  comps.forEach((c, i) => { if (c.base >= 0) comps[c.base].kids.push(i); });
  for (const c of comps) {
    if (c.base < 0) continue;
    if (contiguous(c.occ.nums[0].per, c.sh) == null || contiguous(comps[c.base].occ.nums[0].per, c.sh) == null) return null;
  }
  return { comps, root, corner };
}

// identical attached components on one base, without components of their
// own: cited with a multiplying prefix (P-25.3.6)
function groupsOf(D, i) {
  const c = D.comps[i];
  const g = new Map();
  const out = [];
  for (const k of c.kids) {
    const kc = D.comps[k];
    if (kc.kids.length) { out.push([k]); continue; }
    if (!g.has(kc.occ.def.id)) { g.set(kc.occ.def.id, []); out.push(g.get(kc.occ.def.id)); }
    g.get(kc.occ.def.id).push(k);
  }
  return out;
}

// structure criteria between decompositions (P-25.3.4.2.1 b–d, f; FR-3.3.1,
// FR-3.4): no higher-order components, more first-order (then second-order…)
// components, more multiplied components, the senior attached components
function structInfo(D) {
  const maxO = Math.max(...D.comps.map((c) => c.order));
  const counts = [];
  for (const c of D.comps) if (c.order > 0) counts[c.order - 1] = (counts[c.order - 1] || 0) + 1;
  let mult = 0;
  D.comps.forEach((c, i) => { for (const g of groupsOf(D, i)) if (g.length > 1) mult += g.length; });
  const lv = [];
  for (const c of D.comps) if (c.order > 0) (lv[c.order - 1] ||= []).push(c.occ);
  for (const l of lv) l.sort(cmpSen);
  return { higher: maxO > 1, counts, mult, lv };
}
function cmpStruct(A, B) {
  const a = A.info, b = B.info;
  if (a.higher !== b.higher) return a.higher ? 1 : -1;
  for (let i = 0; i < Math.max(a.counts.length, b.counts.length); i++) if ((a.counts[i] || 0) !== (b.counts[i] || 0)) return (b.counts[i] || 0) - (a.counts[i] || 0);
  if (a.mult !== b.mult) return b.mult - a.mult;
  for (let i = 0; i < a.lv.length; i++) for (let j = 0; j < a.lv[i].length; j++) { const t = cmpSen(a.lv[i][j], b.lv[i][j]); if (t) return t; }
  return 0;
}

// exact covers of a set of rings by component occurrences
function covers(occs, rings, cap = 5000) {
  const out = [];
  const left = new Set(rings);
  const pick = [];
  const byRing = new Map();
  for (const o of occs) for (const r of o.rings) { if (!byRing.has(r)) byRing.set(r, []); byRing.get(r).push(o); }
  const go = () => {
    if (out.length >= cap) return;
    if (!left.size) { out.push(pick.slice()); return; }
    const r = Math.min(...left);
    for (const o of byRing.get(r) || []) {
      if (!o.rings.every((x) => left.has(x))) continue;
      for (const x of o.rings) left.delete(x);
      pick.push(o);
      go();
      pick.pop();
      for (const x of o.rings) left.add(x);
    }
  };
  go();
  return out.length >= cap ? null : out;
}

// ================================================================ fusion descriptors
const letterOf = (i) => (i < 26 ? String.fromCharCode(97 + i) : null);
const alphaKey = (s) => s.replace(/\[[^\]]*\]/g, '').replace(/^(as|s)-/, '').replace(/[^a-z]/g, '');
// The best numbering of every component (P-25.3.4.2.4 a–h, FR-4.5) and the
// name it gives: { tuple, en, zh } or null.
function nameDecomp(D, cap = 30000) {
  const comps = D.comps;
  const n = comps.length;
  // numberings that make a difference: the locants at the fusions
  const cand = comps.map((c, i) => {
    const touch = new Set();
    if (c.sh) for (const a of c.sh) touch.add(a);
    for (const k of c.kids) for (const a of comps[k].sh) touch.add(a);
    const terminalHc = c.occ.def.hc && !c.kids.length && i !== D.root;
    if (terminalHc) return [c.occ.nums[0]];
    const seen = new Map();
    for (const nb of c.occ.nums) {
      const sig = [...touch].map((a) => nb.key.get(a)).join(',') + (i === D.root ? '|' + [...touch].map((a) => nb.per.indexOf(a)).join(',') : '');
      if (!seen.has(sig)) seen.set(sig, nb);
    }
    return [...seen.values()];
  });
  let total = 1;
  for (const c of cand) total *= c.length;
  if (total > cap) return null;
  let best = null;
  const choice = new Array(n);
  const evalChoice = () => {
    const r = describe(D, choice);
    if (r && (!best || compareFusion(r,best) < 0)) best = r;
  };
  const go = (i) => { if (i === n) { evalChoice(); return; } for (const nb of cand[i]) { choice[i] = nb; go(i + 1); } };
  go(0);
  return best;
}
// Prefer the retained base component when the FR-4.5 locant
// vectors tie, then make any equivalent spelling deterministic.
function compareFusion(a,b) {
  const v=cmpTuple(a.tuple,b.tuple);
  if(v)return v;
  const expanded=r=>r.expandedParent?1:0;
  return expanded(a)-expanded(b)||(a.en<b.en?-1:a.en>b.en?1:0);
}
const cmpTuple = (x, y) => {
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const t = cmpArr(x[i], y[i]);
    if (t) return t;
  }
  return x.length - y.length;
};

function describe(D, choice) {
  const comps = D.comps;
  const desc = comps.map(() => null);
  for (let i = 0; i < comps.length; i++) {
    const c = comps[i];
    if (c.base < 0) continue;
    const b = choice[c.base], own = choice[i];
    const st = contiguous(b.per, c.sh);
    if (st == null) return null;
    const m = b.per.length;
    const arc = Array.from({ length: c.sh.size }, (_, j) => b.per[(st + j) % m]);
    const peri = arc.length > 2;
    const keep = (occ, nb, a) => !(peri && nb.fus.has(a) && D.el(a) === 'C');
    if (c.base === D.root) {
      const letters = Array.from({ length: arc.length - 1 }, (_, j) => (st + j) % m);
      if (letters.some((x) => x >= 26)) return null;
      const ownA = arc.filter((a) => keep(c.occ, own, a));
      desc[i] = { letters, own: ownA.map((a) => own.key.get(a)) };
    } else {
      let a1 = arc;
      const bl = (arr) => arr.filter((a) => keep(comps[c.base].occ, b, a)).map((a) => b.key.get(a));
      const ol = (arr) => arr.filter((a) => keep(c.occ, own, a)).map((a) => own.key.get(a));
      const rev = [...arc].reverse();
      if (cmpArr(bl(rev), bl(arc)) < 0 || (cmpArr(bl(rev), bl(arc)) === 0 && cmpArr(ol(rev), ol(arc)) < 0)) a1 = rev;
      desc[i] = { base: bl(a1), own: ol(a1) };
    }
  }
  // citation order: groups at each base alphabetically (multiplying prefixes
  // not counted), then by their locants
  const cited = (i) => !(comps[i].occ.def.hc && !comps[i].kids.length);
  const textOf = (i) => {
    // name of the component with its own attached components, no locants
    const parts = groupsOf(D, i).map((g) => g.map(textOf)[0]);
    return parts.join('') + comps[i].occ.def.enPre;
  };
  const groupKey = (g) => {
    const d = desc[g[0]];
    return d.letters ? [...g.flatMap((k) => desc[k].letters)] : [...g.flatMap((k) => desc[k].base)];
  };
  const sortedGroups = (i) => {
    const gs = groupsOf(D, i).map((g) => {
      const gg = [...g].sort((x, y) => cmpArr(desc[x].letters || desc[x].base, desc[y].letters || desc[y].base) || cmpArr(desc[x].own, desc[y].own));
      return gg;
    });
    return gs.sort((x, y) => {
      const ax = alphaKey(textOf(x[0])), ay = alphaKey(textOf(y[0]));
      if (ax !== ay) return ax < ay ? -1 : 1;
      const ix = textOf(x[0]).replace(/[^a-z-]/g, ''), iy = textOf(y[0]).replace(/[^a-z-]/g, '');
      if (ix !== iy) return ix < iy ? -1 : 1;
      return cmpArr(groupKey(x), groupKey(y)) || cmpArr(x.flatMap((k) => desc[k].own), y.flatMap((k) => desc[k].own));
    });
  };
  // tuple (P-25.3.4.2.4 a–h) and text, in citation order
  const T = { a: [], b: [], c: [], d: [] };
  // At a shared corner, settle the attachments on the linking ring
  // before considering the next tier. A primed locant of a remote
  // attachment must not renumber that ring (CCS p. 77, FR-4.2).
  const tiers = [];
  const tier = order => (tiers[D.corner >= 0 ? order - 2 : 0] ??= { e: [], f: [], g: [], h: [] });
  const lab = (k, p) => locStr(k) + PRIME(p);
  const build = (i, zhMode) => {
    let s = '';
    for (const g of sortedGroups(i)) {
      const c0 = comps[g[0]];
      const def = c0.occ.def;
      const m = c0.order;
      const parts = g.map((k, j) => {
        const d = desc[k];
        const pOwn = m - 1 + j, pBase = Math.max(0, m - 2);
        const kids = build(k, zhMode);
        if (!zhMode) {
          if (d.letters) { T.b.push(...d.letters); if (cited(k)) T.d.push(...d.own); }
          else {
            const t = tier(m);
            t.f.push(...d.base);
            if (cited(k)) t.h.push(...d.own);
          }
        }
        const ownTxt = cited(k) ? d.own.map((x) => lab(x, pOwn)).join(',') : null;
        if (d.letters) {
          const L = d.letters.map(letterOf).join('');
          return { kids, txt: ownTxt ? `${ownTxt}-${L}` : L, full: !!ownTxt };
        }
        const B = d.base.map((x) => lab(x, pBase)).join(',');
        return { kids, txt: ownTxt ? `${ownTxt}:${B}` : B, full: !!ownTxt };
      });
      const sep = g.length > 1 ? (parts[0].full ? (desc[g[0]].letters ? ':' : ';') : (desc[g[0]].letters ? ',' : ':')) : '';
      const pre = zhMode ? def.zhPre : def.enPre;
      if (pre == null) return null;
      const countWord = ringMultiplicity(g.length, 6);
      const mult = g.length > 1 ? (zhMode ? (def.brk ? (g.length === 2 ? '双' : countWord.zh) + '(' + pre + ')' : countWord.zh + pre) : (def.brk ? `${countWord.bis}(${pre})` : countWord.en + pre)) : pre;
      if (parts.some((p) => p.kids == null)) return null;
      s += parts.map((p) => p.kids).join('') + mult + '[' + parts.map((p) => p.txt).join(sep) + ']';
    }
    return s;
  };
  for (let i = 0; i < comps.length; i++) {
    const d = desc[i];
    if (!d) continue;
    if (d.letters) { T.a.push(...d.letters); if (cited(i)) T.c.push(...d.own); }
    else {
      const t = tier(comps[i].order);
      t.e.push(...d.base);
      if (cited(i)) t.g.push(...d.own);
    }
  }
  const en0 = build(D.root, false);
  const zh0 = build(D.root, true);
  const root = comps[D.root].occ.def;
  const asc = (x, y) => x - y;
  const tuple = [T.a.sort(asc), T.b, T.c.sort(asc), T.d];
  for (const t of tiers) tuple.push(t.e.sort(asc), t.f, t.g.sort(asc), t.h);
  return {
    tuple, expandedParent:root.kind==='unit',
    en: en0 == null || root.enP == null ? null : en0 + root.enP,
    zh: zh0 == null || root.zhP == null ? null : zh0 + root.zhP,
  };
}

// Multiparent systems with one interparent component (P-25.3.7.1):
// benzo[1,2-b:4,5-b′]dithiophene
function nameMultiparent(S, el, parents, inter) {
  const n = parents.length;
  let best = null;
  // A regular octagon can carry four disjoint pyridine parents. Keep
  // the factorial search bounded to this small single-ring case.
  if (n > 3 && !(n === 4 && parents[0].def.enP === 'pyridine' &&
      inter.rings.length === 1 && octagonRows(S))) return null;
  let perms = [[0, 1], [1, 0]];
  for (let k = 2; k < n; k++) {
    perms = perms.flatMap(p => Array.from({length: k + 1}, (_, i) => [...p.slice(0, i), k, ...p.slice(i)]));
  }
  const shs = parents.map((p) => shared(p, inter));
  const peri = (sh) => sh.size > 2;
  const go = (i, ch) => {
    if (i === n) {
      for (const iNb of inter.nums) for (const pm of perms) {
        const parts = [];
        let ok = true;
        for (let j = 0; j < n; j++) {
          const p = pm[j];
          const pn = ch[p];
          const st = contiguous(pn.per, shs[p]);
          if (st == null) { ok = false; break; }
          const m = pn.per.length;
          const arc = Array.from({ length: shs[p].size }, (_, t) => pn.per[(st + t) % m]);
          const letters = Array.from({ length: arc.length - 1 }, (_, t) => (st + t) % m);
          const il = arc.filter((a) => !(peri(shs[p]) && iNb.fus.has(a) && el(S.ids[a]) === 'C')).map((a) => iNb.key.get(a));
          parts.push({ letters, il, j });
        }
        if (!ok || parts.some((x) => x.letters.some((l) => l >= 26))) continue;
        const tuple = [parts.flatMap((x) => x.letters).sort((a, b) => a - b), parts.flatMap((x) => x.letters), parts.flatMap((x) => x.il).sort((a, b) => a - b), parts.flatMap((x) => x.il)];
        if (!best || cmpTuple(tuple, best.tuple) < 0) best = { tuple, parts };
      }
      return;
    }
    const seen = new Set();
    for (const nb of parents[i].nums) {
      const sig = [...shs[i]].map((a) => nb.key.get(a) + ':' + nb.per.indexOf(a)).join(',');
      if (seen.has(sig)) continue;
      seen.add(sig);
      ch[i] = nb; go(i + 1, ch);
    }
  };
  go(0, []);
  if (!best) return null;
  const txt = best.parts.map((x) => `${x.il.map((k) => locStr(k)).join(',')}-${x.letters.map((l) => letterOf(l) + PRIME(x.j)).join('')}`).join(':');
  const P = parents[0].def, I = inter.def;
  const m = ringMultiplicity(n, 6);
  const en = P.enP == null ? null : `${I.enPre}[${txt}]${P.brk ? `${m.bis}(${P.enP})` : m.en + P.enP}`;
  const zh = P.zhP == null || I.zhPre == null ? null : `${I.zhPre}[${txt}]${P.brk ? `${n === 2 ? '双' : m.zh}(${P.zhP})` : m.zh + P.zhP}`;
  return { en, zh };
}

// ================================================================ the fusion name
function fusionName(S, el) {
  const R = S.rings.length;
  const E = (a) => el(S.ids[a]);
  // components found in the system (benzoheterocycles come later, FR-3.5)
  const monos = S.rings.map((_, r) => monoOcc(S, el, r));
  if (monos.some((m) => !m)) return refusal('含过大的杂环，当前规则无法命名');
  const sets = ringSets(S, library().maxRings);
  if (!sets) return refusal('环系过于复杂');
  const polys = [];
  for (const rs of sets) polys.push(...templateOccs(S, el, rs, ['poly']));
  const occs = [...monos, ...polys];
  // two monocyclic hydrocarbons: benzo[8]annulene, cyclopenta[8]annulene
  if (R === 2 && monos.every((m) => m.def.hc) && !polys.length) {
    const [a, b] = [...monos].sort(cmpSen);
    if (!a.def.en) return refusal('未知的稠环母体');
    if (a.def.id === b.def.id) return refusal('两个相同大环稠合（polyalene），当前规则无法命名');
    return { en: b.def.enPre + a.def.enP, zh: a.def.zhP && b.def.zhPre ? b.def.zhPre + a.def.zhP : null };
  }
  // the parent component (P-25.3.2.4)
  const top = occs.reduce((x, y) => (cmpSen(y, x) < 0 ? y : x));
  const pOccs = occs.filter((o) => o.def.id === top.def.id);
  if (top.def.enP == null) return refusal('未知的稠环母体');
  // multiparent systems (P-25.3.7.1): parents fused to one interparent
  // component and together the whole system
  const mps = [];
  for (const I of occs) {
    const ps = pOccs.filter((p) => !p.rings.some((r) => I.rings.includes(r)) && shared(p, I).size >= 2);
    if (ps.length < 2) continue;
    const cover = new Set([...I.rings, ...ps.flatMap((p) => p.rings)]);
    const disjoint = ps.every((p, i) => ps.every((q, j) => i === j || (!p.rings.some((r) => q.rings.includes(r)) && shared(p, q).size === 0)));
    if (!disjoint || cover.size !== R || ps.reduce((s, p) => s + p.rings.length, I.rings.length) !== R) continue;
    if (ps.some((p) => contiguous(p.nums[0].per, shared(p, I)) == null || contiguous(I.nums[0].per, shared(p, I)) == null)) continue;
    mps.push([ps, I]);
  }
  if (mps.length) {
    // the senior interparent component (P-25.3.4.2.1 e)
    mps.sort((x, y) => cmpSen(x[1], y[1]));
    const r = nameMultiparent(S, el, ...mps[0]);
    if (r) return r;
    return refusal('多母体稠环无法命名');
  }
  // single parent: every location, every cover of the other rings
  let cands = [];
  for (const P of pOccs) {
    const rest = [...Array(R).keys()].filter((r) => !P.rings.includes(r));
    const cv = rest.length ? covers(occs.filter((o) => o !== P && o.rings.every((r) => rest.includes(r))), rest) : [[]];
    if (!cv) return refusal('环系过于复杂');
    for (const cover of cv) {
      const D = buildTree([P, ...cover], 0, S.corner);
      if (!D) continue;
      D.info = structInfo(D);
      cands.push(D);
    }
  }
  if (!cands.length) return refusal('该稠环需要桥环或其他命名法（三个组分彼此迫位稠合），当前规则无法命名');
  const bestS = cands.reduce((b, d) => (cmpStruct(d, b) < 0 ? d : b));
  cands = cands.filter((d) => cmpStruct(d, bestS) === 0);
  // benzoheterocycles (FR-3.5, P-25.3.5): an isolated benzo ring fused to a
  // heteromonocycle of five or more members becomes one component, unless
  // it is one of several identical benzo rings on one component
  const finals = [];
  for (const D of cands) {
    const opts = [];
    D.comps.forEach((c, i) => {
      if (!c.occ.def.benzene || i === D.root) return;
      const g = groupsOf(D, c.base).find((x) => x.includes(i));
      if (g.length > 1) return;
      const nbs = [c.base, ...c.kids].filter((j) => D.comps[j].occ.def.hetMono && S.rings[D.comps[j].occ.rings[0]].length >= 5);
      if (nbs.length) opts.push([i, nbs]);
    });
    const combos = [[]];
    for (const [i, nbs] of opts) {
      const nc = [];
      for (const cb of combos) for (const j of nbs) if (!cb.some(([, t]) => t === j)) nc.push([...cb, [i, j]]);
      combos.splice(0, combos.length, ...nc);
    }
    for (const cb of combos) {
      const used = new Set(cb.flat());
      const list = D.comps.map((c) => c.occ).filter((_, i) => !used.has(i));
      let ok = true;
      for (const [i, j] of cb) {
        const u = unitOcc(S, el, D.comps[i].occ.rings[0], D.comps[j].occ.rings[0], D.comps[j].occ.def);
        if (!u) { ok = false; break; }
        list.push(u);
      }
      if (!ok) continue;
      // the parent: the most senior component (FR-3.5)
      const top2 = list.reduce((x, y) => (cmpSen(y, x) < 0 ? y : x));
      for (let r = 0; r < list.length; r++) {
        if (cmpSen(list[r], top2) !== 0) continue;
        const D2 = buildTree(list, r, S.corner);
        if (!D2) continue;
        D2.info = structInfo(D2);
        finals.push(D2);
      }
    }
  }
  if (!finals.length) return refusal('该稠环无法用稠合命名法命名');
  const cmpRoot = (a, b) => cmpSen(a.comps[a.root].occ, b.comps[b.root].occ);
  const b1 = finals.reduce((b, d) => (cmpRoot(d, b) < 0 || (cmpRoot(d, b) === 0 && cmpStruct(d, b) < 0) ? d : b));
  const fin = finals.filter((d) => cmpRoot(d, b1) === 0 && cmpStruct(d, b1) === 0);
  // the whole system is one component (a benzoheterocycle: 1,5-benzodioxepine)
  if (fin[0].comps.length === 1) { const d = fin[0].comps[0].occ.def; return { en: d.en, zh: d.zh }; }
  let best = null;
  for (const D of fin) {
    D.el = E;
    const r = nameDecomp(D);
    if (!r) continue;
    if (!best || compareFusion(r,best)<0) best = r;
  }
  if (!best || !best.en) return refusal('该稠环的组分无法命名');
  return best;
}

// ================================================================ the template
// fusionTemplate(atoms, rnb, el): the parent of one ring system as a
// template like the elements of FUSED (built-in and MORE_FUSED parents
// first), or null / { refuse } when it is not named here.
export function fusionTemplate(atoms, rnb, el, legacy=false) {
  const nbrOf = (a) => rnb.get(a) || [];
  for (const a of atoms) if (!['C', 'N', 'O', 'S', 'Se', 'Te', 'P', 'B'].includes(el(a))) return refusal(`环中含当前规则不支持的元素：${el(a)}`);
  // a parent with a retained name or a fixed numbering
  if(!legacy&&atoms.length===19&&templateMaps(tribenzoSeven, atoms, new Map(atoms.map(a=>[a,nbrOf(a)])),el,1).length)
    return tribenzoSeven;
  for (const T of [...FUSED, ...MORE_FUSED]) {
    if (T.sat || T.atoms.length !== atoms.length) continue;
    if (templateMaps(T, atoms, new Map(atoms.map((a) => [a, nbrOf(a)])), el, 1).length) return T;
  }
  if (atoms.length > 60) return refusal('环系过大');
  const S = perceive(atoms, nbrOf);
  if (S.refuse) return S;
  for (let i = 0; i < S.n; i++) if (el(S.ids[i]) !== 'C' && el(S.ids[i]) !== 'N' && S.adj[i].length > 2) return refusal('氧或硫原子在稠合位置');
  if(S.corner>=0 && (legacy || el(S.ids[S.corner])!=='C'))return refusal('该共顶点环系暂不支持');
  const N = numberSystem(S, el, legacy);
  if (N.refuse) return N;
  // all remaining numberings must give the same template (else the choice
  // would depend on indicated hydrogen, P-25.3.3.1.2 f)
  const ts = N.list.map((nb) => templateOf(S, el, nb, '', null, true));
  const sig = (T) => T.atoms.map((a) => a.el + a.lab).join(' ') + '|' + T.bonds.map(([a, b]) => [T.atoms[a].lab, T.atoms[b].lab].sort().join('-')).sort().join(' ');
  if (new Set(ts.map(sig)).size > 1) return refusal('稠环的编号取决于指示氢，当前规则无法命名');
  const name = fusionName(S, el);
  if (name.refuse) return name;
  const T = ts[0];
  T.en = name.en; T.zh = name.zh; T.zhWeak = true;
  return T;
}

export const _internal = { perceive, numberSystem, templateOf, drawings, templateMaps, rowTemplate, fusionName, library };

// CCS 2017 pp.79–81. The structures below have a seven-membered
// ring in the horizontal row. For several of these templates the
// reader chooses a different starting atom and, for some annulations,
// the opposite direction. Translate only peripheral locants using the
// common edges of the two numberings. Preserve fusion descriptors and
// branch locants and require the complete original name on re-entry.
const offsetParents=[
  ['dibenzo[c,e][1,3]oxazolo[3,4-a]azepine',13,4],
  ['pyrido[3′,2′:4,5]imidazo[1,2-d][1,2,3]triazolo[1,5-a][1,4]benzodiazepine',15,9,-1],
  ['[1,3]dioxolo[4,5-h]imidazo[1,2-d][1,2,3]triazolo[1,5-a][1,4]benzodiazepine',14],
  ['pyrazino[2,1-a]pyrido[2,3-c][2]benzazepine',14],
  ['pyrrolo[2,1-c]quinazolino[3,2-a][1,4]benzodiazepine',16]
];

export function readerOuterLocants(word){
  const primed=word.replace(/[’']/g,'′');
  const row=offsetParents.find(([parent])=>primed.endsWith(parent)||primed.includes(parent+'-'));
  if(!row)return null;
  const [parent,count,start=5,step=1]=row,at=primed.indexOf(parent),tail=word.slice(at+parent.length);
  if(tail&&!/^-\d+(?:,\d+)*-[a-z]+$/.test(tail))return null;
  const rotate=digits=>+digits<1||+digits>count?null:String((step*Number(digits)+start-1+count)%count+1);
  const src=word.slice(0,at);
  let depth=0,out='';
  for(let i=0;i<src.length;){
    const s=src[i];
    if(!i&&s==='('){
      const group=/^\(\d+[ab]?[RSrs](?:,\d+[ab]?[RSrs])*\)-/.exec(src);
      if(group){
        out+=group[0].replace(/\d+/g,rotate);
        i+=group[0].length;continue;
      }
    }
    if(!depth&&/\d/.test(s)){
      const loc=/^(\d+)([ab]?)(?=H?[,-])/.exec(src.slice(i));
      if(!loc||!rotate(loc[1]))return null;
      out+=rotate(loc[1])+loc[2];i+=loc[0].length;continue;
    }
    if('([{'.includes(s))depth++;
    if(')]}'.includes(s)){
      depth--;
      if(depth<0)return null;
    }
    out+=s;i++;
  }
  const result=out+parent+tail.replace(/\d+/g,rotate);
  return depth||result===word||result.includes('null')?null:result;
}
