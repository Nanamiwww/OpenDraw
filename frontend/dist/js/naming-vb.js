// Von Baeyer polycycles (tricyclo, tetracyclo …), polyspiro systems of
// monocycles and spiro unions with a polycyclic component for the naming
// engine: the parent's descriptor ('stem') and all of its numberings that
// are equally good by the hydrocarbon rules, in the shape describeRing
// (naming-rings.js) gives its ring systems. The engine chooses among the
// numberings by heteroatoms, suffixes, unsaturation and prefixes (P-14.4),
// and writes the replacement ('a') prefixes and the alkane ending.
// No DOM (Web Worker, Node).
//
// Rule basis (IUPAC 2013 recommendations, which take over the 1999 von Baeyer
// and spiro recommendations):
//   P-23.1, P-23.2 (VB-1 … VB-7): main ring, main bridge, symmetric division,
//     secondary bridges, superscript locants, numbering of secondary bridges;
//   P-23.3 (VB-8.1): heteroatoms only after the hydrocarbon numbering;
//   P-23.7: adamantane, cubane (given as a hint);
//   P-24.2.1 … P-24.2.3: monospiro and linear / branched polyspiro systems of
//     monocycles; P-24.2.4.1: heteroatoms after the hydrocarbon numbering;
//   P-24.3, P-24.5: one spiro atom joining two components, one of them
//     polycyclic ('spirobi', spiro[A-x,y′-B]).
// See docs/naming-vb.md for the method, the limits and the doubts.
//
// Exports
//   vonBaeyer(atoms, rnb, el)  → { kind: 'vb', stem: { en, zh }, numberings,
//                                  nRings, descriptor, fusedPair, retained,
//                                  zv } | null | { refuse: '…' }
//   polySpiro(atoms, rnb, el)  → { kind: 'spiro', stem: { en, zh },
//                                  numberings, spiro: [ids], zv } | null
//                                  | { refuse: '…' }
//   spiroComponents(atoms, rnb, el, nameComponent) → { kind: 'spiroc',
//                                  name: { en, zh }, numberings, … } (see there)
// atoms: atom ids of one ring system; rnb: Map(id → ring neighbours inside
// the system); el(id) → 'C' | 'N' | 'O' | 'S'. A numbering is
// { order: [ids in locant order], key: Map(id → locant 1, 2, …) }.
// null: not this kind of ring system (or not covered); { refuse }: this kind,
// but not named (the reason in Chinese, for the user).

const SUP_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const sup = (n) => String(n).split('').map((d) => SUP_DIGITS[+d]).join('');

// numerical terms (P-14.2.1): 3 tri … 10 deca, 11 undeca, 20 icosa, 21 henicosa
const EN_UNIT = ['', 'hen', 'do', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona'];
const EN_TENS = ['', 'deca', 'icosa', 'triaconta', 'tetraconta', 'pentaconta', 'hexaconta', 'heptaconta', 'octaconta', 'nonaconta'];
function enNum(n) {
  if (n === 1) return 'mono';
  if (n === 2) return 'di';
  if (n < 10) return EN_UNIT[n];
  if (n === 11) return 'undeca';
  if (n === 20) return 'icosa';
  const t = Math.floor(n / 10), u = n % 10;
  if (t === 2) return u === 1 ? 'henicosa' : EN_UNIT[u] + 'cosa';
  return EN_UNIT[u] + EN_TENS[t];
}
const ZH_DIGIT = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function zhNum(n) {
  if (n < 10) return ZH_DIGIT[n];
  const t = Math.floor(n / 10), u = n % 10;
  return (t === 1 ? '' : ZH_DIGIT[t]) + '十' + ZH_DIGIT[u];
}
// bicyclo, tricyclo … (P-23.1.9; 'bicyclo', not 'dicyclo'); 二环, 三环 …
const enRings = (r) => (r === 2 ? 'bicyclo' : enNum(r) + 'cyclo');
const zhRings = (r) => zhNum(r) + '环';
// spiro, dispiro, trispiro … (P-24.2.2); 螺, 二螺, 三螺 …
const enSpiro = (s) => (s === 1 ? 'spiro' : enNum(s) + 'spiro');
const zhSpiro = (s) => (s === 1 ? '螺' : zhNum(s) + '螺');

// lexicographic comparison of number arrays (a shorter prefix is lower)
const cmp = (a, b) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
};

// limits: the searches are exhaustive; beyond these the system is refused
const MAX_ATOMS = 60;
const BUDGET = 400000;
// and a time limit for one call (ms): past it the system is refused (the
// ring systems of real molecules take a few ms; cages like dodecahedrane
// some tens)
const TIME_LIMIT = 100;
let deadline = 0;
const late = () => Date.now() > deadline;

// the ring system as indices 0 … n-1
function graphOf(atoms, rnb) {
  const n = atoms.length;
  const idx = new Map(atoms.map((a, i) => [a, i]));
  const adj = atoms.map((a) => (rnb.get(a) || []).map((b) => idx.get(b)).filter((j) => j != null));
  let m = 0;
  for (const l of adj) m += l.length;
  m /= 2;
  // edge ids
  const eid = new Map();
  const edges = [];
  for (let i = 0; i < n; i++) for (const j of adj[i]) if (i < j) { eid.set(i * 4096 + j, edges.length); edges.push([i, j]); }
  const E = (i, j) => eid.get(i < j ? i * 4096 + j : j * 4096 + i);
  return { n, m, adj, idx, edges, E, r: m - n + 1 };
}

// connected and without a cut atom (a spiro atom splits a ring system)
function biconnected(g) {
  const { n, adj } = g;
  if (!n) return false;
  const disc = new Array(n).fill(-1), low = new Array(n).fill(0);
  let t = 0, cut = false, rootKids = 0;
  const stack = [[0, -1, 0]];
  disc[0] = low[0] = t++;
  while (stack.length) {
    const top = stack[stack.length - 1];
    const [u, p] = top;
    if (top[2] < adj[u].length) {
      const v = adj[u][top[2]++];
      if (v === p) continue;
      if (disc[v] < 0) { disc[v] = low[v] = t++; if (u === 0) rootKids++; stack.push([v, u, 0]); }
      else low[u] = Math.min(low[u], disc[v]);
    } else {
      stack.pop();
      if (p >= 0) {
        low[p] = Math.min(low[p], low[u]);
        if (p !== 0 && low[u] >= disc[p]) cut = true;
      }
    }
  }
  if (disc.some((d) => d < 0)) return false;
  return !cut && rootKids <= 1;
}

// heteroatoms that cannot be where the drawing puts them without a charge
// or a nonstandard bonding number (λ convention, P-23.6 – not named here)
function heteroCheck(atoms, rnb, el) {
  for (const a of atoms) {
    const e = el(a), d = (rnb.get(a) || []).length;
    if (!['C', 'N', 'O', 'S'].includes(e)) return `环中含本阶段不支持的元素：${e}`;
    if ((e === 'O' && d > 2) || (e === 'S' && d > 2) || (e === 'N' && d > 3)) return '桥头或螺原子是非标准键合数的杂原子（λ 标记），本阶段暂不支持';
  }
  return null;
}

// ======================================================================
// von Baeyer systems (P-23.2)
// ======================================================================

// All cycles with the most atoms (P-23.2.1: the main ring), each as a list
// of atom indices in ring order; null when the search is too long.
// The cycles of exactly L atoms are searched for L = n, n - 1, …: a path
// from its lowest atom s through higher ones, cut off when the atoms that
// can still join it (each needs two neighbours that are free, the end of the
// path or s) are too few to reach L.
function longestCycles(g, budget) {
  const { n, adj } = g;
  let steps = 0;
  const on = new Uint8Array(n);
  for (let L = n; L >= 3; L--) {
    const out = [];
    for (let s = 0; s <= n - L; s++) {
      const path = [s];
      on[s] = 1;
      // how many atoms could still join a cycle through s and the path end
      const reach = (end) => {
        let c = 0;
        for (let u = s + 1; u < n; u++) {
          if (on[u]) continue;
          let k = 0;
          for (const w of adj[u]) if (w === s || w === end || (w > s && !on[w])) { if (++k === 2) break; }
          if (k >= 2) c++;
        }
        return c;
      };
      const dfs = (v) => {
        if (++steps > budget || ((steps & 255) === 0 && late())) return false;
        if (path.length + reach(v) < L) return true;
        for (const w of adj[v]) {
          if (w === s) {
            // each cycle once: the second atom lower than the last
            if (path.length === L && path[1] < path[L - 1]) out.push([...path]);
            continue;
          }
          if (w < s || on[w] || path.length === L) continue;
          on[w] = 1; path.push(w);
          const ok = dfs(w);
          on[w] = 0; path.pop();
          if (!ok) return false;
        }
        return true;
      };
      const ok = dfs(s);
      on[s] = 0;
      if (!ok) return null;
    }
    if (out.length) return out;
  }
  return [];
}

// The bridges of a main ring C: paths between two different atoms of C whose
// inner atoms are outside C (a bond between two atoms of C that are not
// neighbours in C: a bridge without atoms). [u, …inner, w]
function bridgesOf(g, C, budget) {
  const { n, adj } = g;
  const inC = new Uint8Array(n);
  for (const a of C) inC[a] = 1;
  const pos = new Map(C.map((a, i) => [a, i]));
  const L = C.length;
  const out = [];
  let steps = 0;
  const on = new Uint8Array(n);
  for (const u of C) {
    for (const w of adj[u]) {
      if (inC[w]) {
        const d = Math.abs(pos.get(u) - pos.get(w));
        if (u < w && d !== 1 && d !== L - 1) out.push([u, w]);
        continue;
      }
      // a path through atoms outside C
      const path = [u, w];
      on[w] = 1;
      const dfs = (x) => {
        if (++steps > budget || ((steps & 255) === 0 && late())) return false;
        for (const y of adj[x]) {
          if (y === path[path.length - 2]) continue;
          if (inC[y]) {
            if (y !== u && u < y) out.push([...path, y]);
            continue;
          }
          if (on[y]) continue;
          on[y] = 1; path.push(y);
          const ok = dfs(y);
          on[y] = 0; path.pop();
          if (ok === false) return false;
        }
        return true;
      };
      const ok = dfs(w);
      on[w] = 0;
      if (ok === false) return null;
    }
  }
  return out;
}

// The ways to divide what is left after the main ring and the main bridge
// into secondary bridges (P-23.1.6 … P-23.1.8): every atom left is an inner
// atom of exactly one bridge; a bridge joins two different atoms already
// placed (an ear decomposition). Each atom left with three or more bonds
// chooses the two bonds its own bridge passes through; the other bonds end
// bridges there. → [{ bridges: [{ ends: [a, b], inner: [...], dep }], … }]
function decompositions(g, main, budget) {
  const { n, adj, edges, E } = g;
  const usedE = new Uint8Array(edges.length);
  for (let i = 0; i < main.cycle.length; i++) usedE[E(main.cycle[i], main.cycle[(i + 1) % main.cycle.length])] = 1;
  for (let i = 0; i + 1 < main.bridge.length; i++) usedE[E(main.bridge[i], main.bridge[i + 1])] = 1;
  const inMain = new Uint8Array(n);
  for (const a of main.cycle) inMain[a] = 1;
  for (const a of main.bridge) inMain[a] = 1;
  const rest = [];
  for (let a = 0; a < n; a++) if (!inMain[a]) rest.push(a);
  // the choices of each atom left: pairs of its bonds
  const choices = rest.map((a) => {
    const es = adj[a].map((b) => E(a, b));
    const pairs = [];
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) pairs.push([es[i], es[j]]);
    return pairs;
  });
  let combos = 1;
  for (const c of choices) { combos *= c.length; if (combos > budget) return null; }
  const restEdges = [];
  for (let e = 0; e < edges.length; e++) if (!usedE[e]) restEdges.push(e);
  const out = [];
  const pick = new Array(rest.length).fill(0);
  const through = new Map();
  for (let c = 0; c < combos; c++) {
    if ((c & 63) === 63 && late()) return null;
    let x = c;
    for (let i = 0; i < rest.length; i++) { pick[i] = x % choices[i].length; x = Math.floor(x / choices[i].length); }
    through.clear();
    rest.forEach((a, i) => through.set(a, choices[i][pick[i]]));
    const seen = new Uint8Array(edges.length);
    const bridges = [];
    let ok = true;
    for (const e0 of restEdges) {
      if (seen[e0]) continue;
      // follow the bridge both ways from this bond
      const walk = (from, e) => {
        const chain = [];
        let v = from, cur = e;
        for (;;) {
          const t = through.get(v);
          if (!t || (t[0] !== cur && t[1] !== cur)) return { end: v, chain };
          chain.push(v);
          const nx = t[0] === cur ? t[1] : t[0];
          if (seen[nx]) return null; // a closed loop of atoms left over
          seen[nx] = 1;
          const [p, q] = edges[nx];
          v = p === v ? q : p;
          cur = nx;
        }
      };
      seen[e0] = 1;
      const [a, b] = edges[e0];
      const fwd = walk(b, e0), back = walk(a, e0);
      if (!fwd || !back) { ok = false; break; }
      if (fwd.end === back.end) { ok = false; break; }
      bridges.push({ ends: [back.end, fwd.end], inner: [...[...back.chain].reverse(), ...fwd.chain] });
    }
    if (!ok) continue;
    // each atom left must be inside a bridge; dependencies without a loop
    const owner = new Map();
    bridges.forEach((br, i) => br.inner.forEach((a) => owner.set(a, i)));
    if (owner.size !== rest.length) continue;
    const deps = bridges.map((br) => br.ends.filter((a) => !inMain[a]).map((a) => owner.get(a)));
    const state = new Array(bridges.length).fill(0);
    const acyclic = (i) => {
      if (state[i] === 1) return false;
      if (state[i] === 2) return true;
      state[i] = 1;
      for (const j of deps[i]) if (!acyclic(j)) return false;
      state[i] = 2;
      return true;
    };
    if (!bridges.every((_, i) => acyclic(i))) continue;
    bridges.forEach((br, i) => { br.dep = deps[i].length > 0; });
    out.push(bridges);
  }
  return out;
}

// The numberings of the main ring and the main bridge (P-23.2.3): from a
// main bridgehead along the longer segment to the other one, back along the
// shorter, then the main bridge from the atom next to atom 1.
function mainNumberings(main) {
  const C = main.cycle, B = main.bridge, L = C.length;
  const pos = new Map(C.map((a, i) => [a, i]));
  const out = [];
  for (const [first, second] of [[B[0], B[B.length - 1]], [B[B.length - 1], B[0]]]) {
    const p1 = pos.get(first), p2 = pos.get(second);
    const fwdLen = (p2 - p1 + L) % L - 1; // inner atoms going +1 from first to second
    const backLen = L - 2 - fwdLen;
    const dirs = fwdLen > backLen ? [1] : fwdLen < backLen ? [-1] : [1, -1];
    const inner = B[0] === first ? B.slice(1, -1) : B.slice(1, -1).reverse();
    for (const d of dirs) {
      const order = [];
      for (let k = 0; k < L; k++) order.push(C[(p1 + d * k + L * L) % L]);
      out.push([...order, ...inner]);
    }
  }
  return out;
}

// Number the secondary bridges (P-23.2.6.3, P-23.2.6.4): independent ones
// first, each time the bridge linked to the highest-numbered bridgehead,
// then (P-23.2.6.4.1) to the higher other bridgehead, then (P-23.2.6.4.2)
// the longer one; each from the atom next to its higher-numbered end.
// Dependent bridges next in the same way, once both their ends have
// locants. Bridges equal in all of this are taken in every order. null:
// too many orders.
function numberSecondary(base, bridges, n) {
  const results = [];
  let over = false;
  const go = (loc, order, left) => {
    if (results.length > 5000) { over = true; return; }
    if (!left.length) { results.push(order); return; }
    // the bridges that can be numbered now: independent ones first
    const ready = left.filter((br) => br.ends.every((a) => loc[a] > 0));
    const indep = ready.filter((br) => !br.dep);
    const pool = indep.length ? indep : ready;
    if (!pool.length) return; // (cannot happen for an ear decomposition)
    const key = (br) => {
      const l = br.ends.map((a) => loc[a]).sort((x, y) => y - x);
      return [l[0], l[1], br.inner.length];
    };
    let best = null;
    for (const br of pool) {
      const k = key(br);
      if (!best || cmp(k, best) > 0) best = k;
    }
    const top = pool.filter((br) => cmp(key(br), best) === 0);
    // (bridges without atoms take no locants: their order does not matter)
    const firsts = top[0].inner.length ? top : [top[0]];
    for (const br of firsts) {
      const hiEnd = loc[br.ends[0]] > loc[br.ends[1]] ? 0 : 1;
      const atoms = hiEnd === 0 ? br.inner : [...br.inner].reverse();
      const loc2 = loc.slice();
      let next = order.length;
      for (const a of atoms) loc2[a] = ++next;
      go(loc2, [...order, ...atoms], left.filter((x) => x !== br));
    }
  };
  const loc = new Array(n).fill(0);
  base.forEach((a, i) => { loc[a] = i + 1; });
  go(loc, base, bridges);
  return over ? null : results;
}

// Two rings of five or more atoms sharing exactly one bond (ortho-fused;
// each ring a cycle without a chord): then a fusion or bridged fused name
// may be the preferred one (P-52.2.4.1, P-52.2.5.2) – a hint for the
// engine; the von Baeyer name is still given. null: not decided in time.
function hasFusedPair(g, budget) {
  const { n, adj } = g;
  let steps = 0, over = false;
  for (let u = 0; u < n; u++) {
    if (adj[u].length < 3) continue;
    for (const v of adj[u]) {
      if (v < u || adj[v].length < 3) continue;
      // chordless paths u → v (other than the bond u–v) through three or
      // more atoms; two of them with no atom in common make the pair
      const found = [];
      let hit = false;
      const on = new Uint8Array(n);
      on[u] = 1;
      const path = [];
      const dfs = (x) => {
        if (hit || over) return;
        if (++steps > budget || ((steps & 255) === 0 && late())) { over = true; return; }
        for (const y of adj[x]) {
          if (y === v) {
            if (x !== u && path.length >= 3) {
              const set = new Set(path);
              if (found.some((f) => ![...f].some((a) => set.has(a)))) { hit = true; return; }
              if (found.length < 200) found.push(set);
            }
            continue;
          }
          if (on[y]) continue;
          // no chord: y bonded to no atom of the ring so far but x (and to v
          // only as the last atom before it)
          if (adj[y].some((z) => on[z] && z !== x)) continue;
          if (x !== u && adj[x].includes(v)) continue;
          on[y] = 1; path.push(y);
          dfs(y);
          on[y] = 0; path.pop();
          if (hit || over) return;
        }
      };
      dfs(u);
      if (hit) return true;
      if (over) return null;
    }
  }
  return false;
}

export function vonBaeyer(atoms, rnb, el) {
  deadline = Date.now() + TIME_LIMIT;
  return vonBaeyerIn(atoms, rnb, el);
}

// (the time limit already set)
function vonBaeyerIn(atoms, rnb, el) {
  const g = graphOf(atoms, rnb);
  if (g.r < 2 || g.n < 3) return null;
  if (!biconnected(g)) return null; // (a spiro atom: polySpiro / spiroComponents)
  const bad = heteroCheck(atoms, rnb, el);
  if (bad) return { refuse: bad };
  if (g.n > MAX_ATOMS) return { refuse: `桥环原子过多（${g.n} 个，本阶段最多 ${MAX_ATOMS} 个）` };
  const tooBig = { refuse: '桥环结构过于复杂，无法在时限内确定主环与主桥' };
  // P-23.2.1 the main ring: as many atoms as possible
  const cycles = longestCycles(g, BUDGET);
  if (!cycles || !cycles.length) return tooBig;
  // P-23.2.4 the main bridge: as many atoms as possible; P-23.2.6.2.1 the
  // main ring divided as symmetrically as possible
  let mains = [];
  let bestBridge = -1, bestAsym = Infinity;
  for (const C of cycles) {
    const bs = bridgesOf(g, C, BUDGET);
    if (!bs) return tooBig;
    const pos = new Map(C.map((a, i) => [a, i]));
    for (const B of bs) {
      const z = B.length - 2;
      const d = (pos.get(B[B.length - 1]) - pos.get(B[0]) + C.length) % C.length;
      const asym = Math.abs((d - 1) - (C.length - d - 1));
      if (z > bestBridge || (z === bestBridge && asym < bestAsym)) { bestBridge = z; bestAsym = asym; mains = []; }
      if (z === bestBridge && asym === bestAsym) mains.push({ cycle: C, bridge: B });
    }
  }
  if (!mains.length) return null;
  const L = mains[0].cycle.length;
  const x = (L - 2 + bestAsym) / 2, y = (L - 2 - bestAsym) / 2, z = bestBridge;
  // P-23.2.6.2.2 independent secondary bridges as long as possible, the first
  // cited first; P-23.2.6.2.3 as few dependent secondary bridges as possible
  let cands = [];
  let bestK = null;
  const indepKey = (bridges) => bridges.filter((b) => !b.dep).map((b) => b.inner.length).sort((p, q) => q - p);
  const cmpIndep = (a, b) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const p = i < a.length ? a[i] : -1, q = i < b.length ? b[i] : -1;
      if (p !== q) return q - p; // longer first: the larger is better
    }
    return 0;
  };
  for (const main of mains) {
    const decs = decompositions(g, main, BUDGET);
    if (!decs) return tooBig;
    for (const bridges of decs) {
      const k = { ind: indepKey(bridges), dep: bridges.filter((b) => b.dep).length };
      const c = !bestK ? -1 : cmpIndep(k.ind, bestK.ind) || k.dep - bestK.dep;
      if (c < 0) { bestK = k; cands = []; }
      if (c <= 0) cands.push({ main, bridges });
    }
  }
  if (!cands.length) return null;
  // number each candidate; P-23.2.6.2.4 superscripts as low as possible as a
  // set, P-23.2.6.2.5 then in order of citation
  let best = null;
  let results = [];
  let work = 0;
  for (const cand of cands) {
    for (const base of mainNumberings(cand.main)) {
      const orders = numberSecondary(base, cand.bridges, g.n);
      if (!orders) return tooBig;
      for (const order of orders) {
        if (++work > BUDGET / 10 || ((work & 63) === 0 && late())) return tooBig;
        const loc = new Array(g.n).fill(0);
        order.forEach((a, i) => { loc[a] = i + 1; });
        const sec = cand.bridges.map((b) => {
          const l = b.ends.map((a) => loc[a]).sort((p, q) => p - q);
          return { len: b.inner.length, lo: l[0], hi: l[1], dep: b.dep };
        });
        // citation: independent bridges, then dependent ones, each in
        // decreasing length; equal lengths with the lower superscripts first
        const byCite = (p, q) => q.len - p.len || p.lo - q.lo || p.hi - q.hi;
        const cited = [...sec.filter((s) => !s.dep).sort(byCite), ...sec.filter((s) => s.dep).sort(byCite)];
        const k = {
          set: sec.flatMap((s) => [s.lo, s.hi]).sort((p, q) => p - q),
          seq: cited.flatMap((s) => [s.lo, s.hi]),
          // (not in the rules: dependent bridges longer first, as P-23.2.6.2.2
          // for independent ones – only decides when all else is equal)
          dl: cited.filter((s) => s.dep).map((s) => -s.len),
        };
        const c = !best ? -1 : cmp(k.set, best.set) || cmp(k.seq, best.seq) || cmp(k.dl, best.dl);
        if (c < 0) { best = k; results = []; }
        if (c <= 0) results.push({ order, cited });
      }
    }
  }
  if (!results.length) return null;
  // the numberings (equal ones once)
  const seen = new Set();
  const numberings = [];
  for (const r of results) {
    const order = r.order.map((i) => atoms[i]);
    const s = order.join(',');
    if (seen.has(s)) continue;
    seen.add(s);
    numberings.push({ order, key: new Map(order.map((a, i) => [a, i + 1])) });
  }
  const cited = results[0].cited;
  const desc = [x, y, z].join('.') + cited.map((s) => `.${s.len}${sup(s.lo)},${sup(s.hi)}`).join('');
  const fused = hasFusedPair(g, BUDGET);
  // the retained names of P-23.7 (with the von Baeyer numbering)
  const stemEn = `${enRings(g.r)}[${desc}]`;
  const retained = RETAINED[stemEn] && !atoms.some((a) => el(a) !== 'C') ? RETAINED[stemEn] : null;
  return {
    kind: 'vb',
    stem: { en: stemEn, zh: `${zhRings(g.r)}[${desc}]` },
    numberings,
    nRings: g.r,
    descriptor: { main: [x, y, z], secondary: cited.map((s) => ({ len: s.len, at: [s.lo, s.hi], dependent: s.dep })) },
    fusedPair: fused,
    retained,
    zv: true,
  };
}
const RETAINED = {
  'tricyclo[3.3.1.1³,⁷]': { en: 'adamantane', zh: '金刚烷' },
  'pentacyclo[4.2.0.0²,⁵.0³,⁸.0⁴,⁷]': { en: 'cubane', zh: '立方烷' },
};

// ======================================================================
// spiro systems of monocycles (P-24.2.1 … P-24.2.3)
// ======================================================================

// the biconnected blocks of a connected graph (lists of atom indices)
function blocksOf(g) {
  const { n, adj } = g;
  const disc = new Array(n).fill(-1), low = new Array(n).fill(0);
  const out = [];
  const estack = [];
  let t = 0;
  disc[0] = low[0] = t++;
  const stack = [[0, -1, 0]];
  while (stack.length) {
    const top = stack[stack.length - 1];
    const [u, p] = top;
    if (top[2] < adj[u].length) {
      const v = adj[u][top[2]++];
      if (v === p) continue;
      if (disc[v] < 0) { estack.push([u, v]); disc[v] = low[v] = t++; stack.push([v, u, 0]); }
      else if (disc[v] < disc[u]) { estack.push([u, v]); low[u] = Math.min(low[u], disc[v]); }
    } else {
      stack.pop();
      if (p >= 0) {
        low[p] = Math.min(low[p], low[u]);
        if (low[u] >= disc[p]) {
          const comp = new Set();
          for (;;) { const e = estack.pop(); comp.add(e[0]); comp.add(e[1]); if (e[0] === p && e[1] === u) break; }
          out.push([...comp]);
        }
      }
    }
  }
  return disc.some((d) => d < 0) ? null : out;
}

// The numbering walks round the spiro system (P-24.2.2, P-24.2.3): from an
// atom next to the spiro atom of a terminal ring round that ring to the
// spiro atom, then into the next ring, each spiro atom reached for the first
// time leading into its other ring, until the walk is back at the first
// spiro atom. A walk is fixed by its terminal ring and the direction taken
// in each ring; the descriptor cites the atoms between spiro atoms, with the
// locant of a spiro atom reached for the second time as a superscript.
export function polySpiro(atoms, rnb, el) {
  deadline = Date.now() + TIME_LIMIT;
  const g = graphOf(atoms, rnb);
  if (g.r < 2) return null;
  const bl = blocksOf(g);
  if (!bl || bl.length < 2) return null;
  // every block a ring (a monocycle), every spiro atom in two of them
  const ringOf = new Map(); // atom → rings
  const rings = [];
  for (const b of bl) {
    const S = new Set(b);
    if (!b.every((a) => g.adj[a].filter((x) => S.has(x)).length === 2)) return null; // (a polycyclic component)
    // the ring in order
    const cyc = [b[0]];
    let prev = -1, cur = b[0];
    for (;;) {
      const nx = g.adj[cur].find((x) => S.has(x) && x !== prev);
      if (nx === b[0]) break;
      prev = cur; cur = nx; cyc.push(cur);
      if (cyc.length > b.length) return null;
    }
    if (cyc.length !== b.length) return null;
    const ri = rings.length;
    rings.push({ cyc, pos: new Map(cyc.map((a, i) => [a, i])) });
    for (const a of cyc) { if (!ringOf.has(a)) ringOf.set(a, []); ringOf.get(a).push(ri); }
  }
  const spiro = [...ringOf.keys()].filter((a) => ringOf.get(a).length >= 2);
  if (spiro.some((a) => ringOf.get(a).length > 2)) return null;
  const bad = heteroCheck(atoms, rnb, el);
  if (bad) return { refuse: bad };
  if (spiro.some((a) => el(atoms[a]) !== 'C')) return { refuse: '螺原子是杂原子，本阶段暂不支持' };
  const R = rings.length;
  if (R > 30) return { refuse: `螺环中的环过多（${R} 个）` };
  const terminal = rings.map((_, i) => i).filter((i) => rings[i].cyc.filter((a) => ringOf.get(a).length === 2).length === 1);
  const isSpiro = new Uint8Array(g.n);
  for (const a of spiro) isSpiro[a] = 1;
  const other = (a, ri) => ringOf.get(a).find((x) => x !== ri);
  // The walks, branching where a ring is entered (two directions), cut off
  // as soon as the spiro locants so far (they grow along the walk, so the
  // sequence is the set in ascending order) are above the best found.
  // P-24.2.2.1, P-24.2.3.1 low locants for the spiro atoms; P-24.2.2.2,
  // P-24.2.3.2 then the descriptor numbers in order of citation.
  let best = null;
  let results = [];
  let work = 0, over = false;
  // the walk so far (shared, undone on the way back)
  const order = [], desc = [], sp = [];
  const loc = new Int32Array(g.n);
  let count = 0;
  const num = (a) => { order.push(a); loc[a] = order.length; };
  const done = () => {
    if (order.length !== g.n) return;
    const k = { sp: [...sp], dn: desc.map(([c]) => c), ds: desc.map(([, x]) => x) };
    const c = !best ? -1 : cmp(k.sp, best.sp) || cmp(k.dn, best.dn) || cmp(k.ds, best.ds);
    if (c < 0) { best = k; results = []; }
    if (c <= 0) results.push(order.slice());
  };
  // a spiro atom a reached for the first time (from ring 'from'): number
  // it, then go round its other ring both ways; then(…) continues the walk
  const enter = (a, from, then) => {
    if (over) return;
    if (++work > BUDGET || ((work & 255) === 0 && late())) { over = true; return; }
    const c0 = count;
    desc.push([count, 0]); count = 0;
    num(a);
    sp.push(order.length);
    if (!best || cmp(sp, best.sp.slice(0, sp.length)) <= 0) {
      const ri = other(a, from);
      for (const d of [1, -1]) round(ri, a, d, 1, then);
    }
    sp.pop(); order.pop(); desc.pop(); count = c0;
  };
  // go on round ring ri (entered at e, direction d) from its k-th atom;
  // back at e (reached for the second time) the walk goes on with then()
  const round = (ri, e, d, k, then) => {
    if (over) return;
    const { cyc, pos } = rings[ri];
    const L = cyc.length;
    const n0 = order.length, c0 = count;
    for (; k < L; k++) {
      const a = cyc[(pos.get(e) + d * k + L * L) % L];
      if (isSpiro[a]) {
        const k1 = k + 1;
        enter(a, ri, () => round(ri, e, d, k1, then));
        break;
      }
      num(a); count++;
    }
    if (k === L) {
      const c1 = count;
      desc.push([count, loc[e]]); count = 0;
      then();
      desc.pop(); count = c1;
    }
    order.length = n0; count = c0;
  };
  for (const t0 of terminal) {
    const s0 = rings[t0].cyc.find((a) => isSpiro[a]);
    const { cyc, pos } = rings[t0];
    const L = cyc.length;
    for (const d of [1, -1]) {
      // round the terminal ring to its spiro atom, then into the next ring
      for (let k = 1; k < L; k++) { num(cyc[(pos.get(s0) + d * k + L * L) % L]); count++; }
      enter(s0, t0, done);
      order.length = 0; count = 0;
    }
  }
  if (over) return { refuse: '螺环结构过于复杂' };
  if (!results.length) return null;
  // (each walk gives its own order: no two are the same)
  const numberings = results.map((r) => {
    const order = r.map((i) => atoms[i]);
    return { order, key: new Map(order.map((a, i) => [a, i + 1])) };
  });
  const d = best.dn.map((c, i) => [c, best.ds[i]]);
  // (a monospiro descriptor has no superscripts and its numbers ascending:
  // spiro[4.5], P-24.2.1)
  const descTxt = spiro.length === 1 ? `${d[0][0]}.${d[1][0]}` : d.map(([c, s]) => c + (s ? sup(s) : '')).join('.');
  return {
    kind: 'spiro',
    stem: { en: `${enSpiro(spiro.length)}[${descTxt}]`, zh: `${zhSpiro(spiro.length)}[${descTxt}]` },
    numberings,
    spiro: spiro.map((a) => atoms[a]),
    zv: true,
  };
}

// ======================================================================
// spiro unions with a polycyclic component (P-24.3, P-24.5)
// ======================================================================

// alkane names (P-21.2.1) for the components named here
const EN_ALK = ['', 'meth', 'eth', 'prop', 'but', 'pent', 'hex', 'hept', 'oct', 'non', 'dec', 'undec', 'dodec'];
function enAlkane(n) {
  if (n < EN_ALK.length) return EN_ALK[n] + 'ane';
  if (n === 20) return 'icosane';
  return enNum(n).replace(/a$/, '') + 'ane';
}
const ZH_STEM = ['', '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const zhAlkane = (n) => (n <= 10 ? ZH_STEM[n] : zhNum(n)) + '烷';
// a locant as text: n + letter × 0.01 + primes × 0.001 (as LOC in naming-rings.js)
function locText(k) {
  const n = Math.floor(k + 1e-9);
  const r = Math.round((k - n) * 1000);
  const letter = Math.floor(r / 10), primes = r % 10;
  return String(n) + (letter ? String.fromCharCode(96 + letter) : '') + '′'.repeat(primes);
}
const PRIME = 0.001;

// A component named here when the engine leaves it to this module: a
// carbocyclic monocycle (cyclohexane), a monocycle of more than ten atoms
// (heteroatoms by 'a' prefixes, P-22.2.3), or a von Baeyer system (P-23;
// adamantane and cubane by their retained names, P-23.7). Heteroatoms of
// these are cited by 'a' prefixes in front of the whole spiro name
// (P-24.3.4, P-24.5.2, P-24.5.4), so they are named as hydrocarbons.
function ownComponent(ids, rnb, el) {
  const set = new Set(ids);
  const sub = new Map(ids.map((a) => [a, rnb.get(a).filter((b) => set.has(b))]));
  let e = 0;
  for (const a of ids) e += sub.get(a).length;
  const rings = e / 2 - ids.length + 1;
  const k = ids.length;
  if (rings === 1) {
    if (ids.some((a) => el(a) !== 'C') && k <= 10) return null; // (a Hantzsch–Widman or retained name: the engine's)
    const cyc = [ids[0]];
    let prev = null, cur = ids[0];
    for (;;) {
      const nx = sub.get(cur).find((x) => x !== prev);
      if (nx === ids[0]) break;
      prev = cur; cur = nx; cyc.push(cur);
      if (cyc.length > k) return null;
    }
    const numberings = [];
    for (let s0 = 0; s0 < k; s0++) for (const d of [1, -1]) {
      const order = Array.from({ length: k }, (_, j) => cyc[(s0 + d * j + 2 * k) % k]);
      numberings.push({ order, key: new Map(order.map((a, i) => [a, i + 1])) });
    }
    return { en: 'cyclo' + enAlkane(k), zh: '环' + zhAlkane(k), numberings, repl: true };
  }
  const r = vonBaeyerIn(ids, sub, el);
  if (!r || r.refuse) return r;
  if (r.fusedPair !== false) return null; // (a fusion or bridged fused name may be due)
  const ret = RETAINED[r.stem.en];
  return {
    en: ret ? ret.en : r.stem.en + enAlkane(k),
    zh: ret ? ret.zh : r.stem.zh + zhAlkane(k),
    numberings: r.numberings, repl: true,
  };
}

// alphanumerical order of component names (P-14.5, P-24.5.1, P-24.5.3,
// P-24.5.4): Roman letters first (locants and bracketed parts left out),
// then the italic letters in brackets, then the numbers in order
// (von Baeyer descriptors, locants)
function alnum(a, b) {
  const norm = (s) => s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => ' ' + SUP_DIGITS.indexOf(c));
  const roman = (s) => s.replace(/\[[^\]]*\]/g, '').replace(/[^a-z]/g, '');
  const italic = (s) => (s.match(/\[[^\]]*\]/g) || []).join('').replace(/[^a-z]/g, '');
  const nums = (s) => (norm(s).match(/\d+/g) || []).map(Number);
  for (const f of [roman, italic]) { const x = f(a), y = f(b); if (x !== y) return x < y ? -1 : 1; }
  return cmp(nums(a), nums(b));
}
// the locants of a component name in brackets inside a spiro name
// (P-24.5.1, P-24.5.3): 1,3-dioxolane → [1,3]dioxolane, 1-benzofuran →
// [1]benzofuran
const bracketLocants = (s) => (s ? s.replace(/^(\d+[a-z]?(?:,\d+[a-z]?)*)-(?=\D)/, '[$1]') : s);

// spiroComponents: one spiro atom joining two ring components, at least one
// of them polycyclic (P-24.3 'spirobi' for two identical components, P-24.5
// for different ones). nameComponent(ids) is the engine's: for the atoms of
// one component it returns { en, zh, numberings: [{ order, key }], repl }
// (en: the component's name without indicated hydrogen – 'indene',
// 'piperidine', '1,3-dioxolane', 'bicyclo[2.2.1]heptane'; key: Map(atom →
// locant, LOC values: 3a = 3.01); repl: true when its heteroatoms are cited
// as 'a' prefixes in front of the spiro name), or null when it cannot name
// it (the whole system is then not named), or undefined to leave the
// component to this module (cycloalkanes, monocycles of more than ten atoms,
// von Baeyer systems). → { kind: 'spiroc', name: { en, zh }, numberings
// (the second component's locants primed: + 0.001), spiro: [id],
// spiroLocants, components: [{ ids, en, zh, repl, primed }], replAtoms, zv }
// | null | { refuse }.
// Numbering: each component keeps its own numbering, the one that gives the
// spiro atom the lowest locant (P-24.3.3, P-24.3.4, P-24.5.2: spiro atoms
// before heteroatoms); all such numberings are returned for the engine to
// choose by heteroatoms, hydro prefixes and the rest.
export function spiroComponents(atoms, rnb, el, nameComponent) {
  deadline = Date.now() + TIME_LIMIT;
  const g = graphOf(atoms, rnb);
  if (g.r < 2) return null;
  const bl = blocksOf(g);
  if (!bl || bl.length !== 2) return null; // (one spiro atom only; P-24.6, P-24.7 are not done)
  const comps = bl.map((b) => b.map((i) => atoms[i]));
  const ringsOf = (ids) => {
    const set = new Set(ids);
    let e = 0;
    for (const a of ids) e += rnb.get(a).filter((b) => set.has(b)).length;
    return e / 2 - ids.length + 1;
  };
  if (comps.every((c) => ringsOf(c) === 1)) return null; // (two monocycles: spiro[a.b])
  const sp = comps[0].find((a) => comps[1].includes(a));
  const bad = heteroCheck(atoms, rnb, el);
  if (bad) return { refuse: bad };
  if (el(sp) !== 'C') return { refuse: '螺原子是杂原子，本阶段暂不支持' };
  const named = [];
  for (const ids of comps) {
    let c = nameComponent ? nameComponent(ids) : undefined;
    if (c === undefined) c = ownComponent(ids, rnb, el);
    if (!c) return null;
    if (c.refuse) return c;
    if (!c.numberings?.length || !c.numberings.every((nb) => nb.key.has(sp))) return null;
    const lo = Math.min(...c.numberings.map((nb) => nb.key.get(sp)));
    named.push({ ...c, ids, lo, best: c.numberings.filter((nb) => nb.key.get(sp) === lo) });
  }
  // which component is cited first (unprimed): alphanumerical order; two
  // identical ones ('spirobi'): the one with the lower spiro locant (P-24.3.3)
  const same = named[0].en === named[1].en;
  let orders;
  if (same) orders = named[0].lo < named[1].lo ? [[0, 1]] : named[0].lo > named[1].lo ? [[1, 0]] : [[0, 1], [1, 0]];
  else orders = [alnum(named[0].en, named[1].en) <= 0 ? [0, 1] : [1, 0]];
  const numberings = [];
  const seen = new Set();
  for (const [i, j] of orders) {
    const A = named[i], B = named[j];
    for (const na of A.best) for (const nb of B.best) {
      const key = new Map();
      for (const a of A.ids) key.set(a, na.key.get(a));
      for (const b of B.ids) if (b !== sp) key.set(b, nb.key.get(b) + PRIME);
      const order = [...key.keys()].sort((x, y) => key.get(x) - key.get(y));
      const s = order.join(',');
      if (seen.has(s)) continue;
      seen.add(s);
      numberings.push({ order, key });
    }
  }
  const [i0, j0] = orders[0];
  const A = named[i0], B = named[j0];
  const la = locText(A.lo), lb = locText(B.lo + PRIME);
  const en = same ? `${la},${lb}-spirobi[${bracketLocants(A.en)}]` : `spiro[${bracketLocants(A.en)}-${la},${lb}-${bracketLocants(B.en)}]`;
  // (Chinese: the same form, not checked against CCS 2017; 'spirobi' not given)
  const zh = same || !A.zh || !B.zh ? null : `螺[${bracketLocants(A.zh)}-${la},${lb}-${bracketLocants(B.zh)}]`;
  return {
    kind: 'spiroc',
    name: { en, zh },
    numberings,
    spiro: [sp],
    spiroLocants: [A.lo, B.lo + PRIME],
    components: [{ ids: A.ids, en: A.en, zh: A.zh, repl: !!A.repl, primed: false }, { ids: B.ids, en: B.en, zh: B.zh, repl: !!B.repl, primed: true }],
    replAtoms: [...(A.repl ? A.ids : []), ...(B.repl ? B.ids.filter((b) => b !== sp) : [])],
    zv: true,
  };
}
