// Reactions entered as text that follow from one another become one route: a
// compound made in one step and used in another is drawn once. This module
// only decides what connects to what and gives every compound a rough cell;
// route-layout.js sets the drawing out.

// steps: {left, agents, right: [SMILES], next: follows the step before it}.
// Returns {nodes: [[SMILES]], edges: [{from, to, step, agents, extra, also,
// side}]}, or null when the steps have nothing in common.
export function linkSteps(steps, canon) {
  const nodes = [], edges = [], madeBy = new Map(), key = (s) => (/:\d+\]/.test(s) ? null : canon(s));
  const add = (parts) => { nodes.push(parts); return nodes.length - 1; };
  const product = steps.map((s) => add(s.right));
  steps.forEach((s, i) => { const k = s.right.length === 1 && key(s.right[0]); if (k && !madeBy.has(k)) madeBy.set(k, i); });
  // i is reached from j already: a link back would close a circle
  // An explicit A >> B >> A is a sequence with repeated material.
  // Register all explicit dependencies before inferring any across lines.
  // Otherwise the first A can be joined to its own later product.
  const before = steps.map((s,i) => new Set(s.next && i ? [i-1] : []));
  const follows = (i,j,seen=new Set()) => {
    if(i===j)return true;
    if(seen.has(j))return false;
    seen.add(j);
    return [...before[j]].some(k=>follows(i,k,seen));
  };
  let linked = false;
  steps.forEach((s, i) => {
    const from = [], rest = [];
    if (s.next) from.push(i - 1); // (what stands between two > is one group, drawn once)
    else for (const r of s.left) {
      const k = key(r), j = k ? madeBy.get(k) : undefined;
      if (j != null && !from.includes(j) && !follows(i, j)) from.push(j); else rest.push(r);
    }
    for (const j of from) before[i].add(j);
    if (!from.length) { edges.push({ from: add(s.left), to: product[i], step: i, agents: s.agents, left: s.left.length }); return; }
    linked = true;
    // (reactants that join a later step stand over its arrow; `also` are the
    // other compounds made before, which have arrows of their own)
    from.forEach((j, n) => edges.push({ from: product[j], to: product[i], step: i, agents: n ? [] : [...rest, ...s.agents], extra: n ? 0 : rest.length, also: n ? [] : from.slice(1).map((k) => product[k]), side: n > 0 }));
  });
  return linked ? { nodes, edges } : null;
}

// Rough places in rows and columns: the longest way through runs level, what
// branches off or joins goes on above or below it.
export function cells(count, edges) {
  const out = Array.from({ length: count }, () => []), into = Array.from({ length: count }, () => []), at = new Map(), taken = new Set();
  for (const e of edges) { out[e.from].push(e.to); into[e.to].push(e.from); }
  const longest = (i, next, memo = new Map()) => {
    if (memo.has(i)) return memo.get(i);
    let best = [];
    for (const j of next[i]) if (!at.has(j)) { const w = longest(j, next, memo); if (w.length > best.length) best = w; }
    memo.set(i, [i, ...best]);
    return memo.get(i);
  };
  const free = (r, c) => !taken.has(r + ',' + c), put = (i, r, c) => { at.set(i, { r, c }); taken.add(r + ',' + c); };
  let base = 0;
  while (at.size < count) {
    const starts = [...Array(count).keys()].filter((i) => !at.has(i) && into[i].every((j) => !at.has(j)) && !into[i].length);
    const main = starts.map((i) => longest(i, out)).sort((a, b) => b.length - a.length)[0] || [[...Array(count).keys()].find((i) => !at.has(i))];
    main.forEach((i, c) => put(i, base, c));
    for (let again = true; again;) {
      again = false;
      for (const [i, { r, c }] of [...at]) for (const [list, dir] of [[out, 1], [into, -1]]) for (const j of list[i]) {
        if (at.has(j)) continue;
        const way = longest(j, list);
        for (const d of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8]) {
          const clear = way.every((_, k) => free(r + d, c + dir * k)) && Array.from({ length: Math.abs(d) - 1 }, (_, k) => free(r + Math.sign(d) * (k + 1), c)).every(Boolean);
          if (!clear) continue;
          way.forEach((k, n) => put(k, r + d, c + dir * n));
          again = true;
          break;
        }
      }
    }
    base = Math.max(...[...at.values()].map((p) => p.r)) + 20;
  }
  return at;
}
