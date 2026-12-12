// Curated reference SMILES use atom maps only as labels: 1 is a coordinating
// donor and 2 is an explicit single-electron centre. Match the whole subgraph.
import { parseSmiles } from './smiles.js';

export function chemicalPattern(smiles) {
  const {atoms,bonds} = parseSmiles(smiles, {keepAromatic:true});
  const edges = atoms.map(() => new Map());
  for (const b of bonds) {
    edges[b.a].set(b.b,b);
    edges[b.b].set(b.a,b);
  }
  return {atoms,edges};
}

export function matchesPattern(at, ids, pattern, donors = new Set()) {
  if (ids.length !== pattern.atoms.length) return false;
  const included = new Set(ids);
  const edges = new Map(ids.map(i => [i,new Map(at[i].nb.filter(e=>included.has(e.to)).map(e=>[e.to,e.o]))]));
  const candidates = pattern.atoms.map((p,i) => {
    const reference = pattern.edges[i];
    const total = [...reference.values()].reduce((s,e)=>s+e.order,0);
    return ids.filter(j => {
      const a = at[j], links = edges.get(j);
      return p.el === a.el && p.h === a.h && (p.charge || 0) === a.charge &&
        (p.iso || 0) === (a.iso || 0) && (p.map === 2 ? 1 : 0) === (a.rad || 0) &&
        (p.map === 1) === donors.has(j) && links.size === reference.size &&
        [...links.values()].reduce((s,o)=>s+o,0) === total;
    });
  });
  return matchTopology(candidates, pattern.edges, edges);
}

// Atom compatibility and attachment constraints are supplied by the caller.
// The edge sets must describe exactly the induced graph under comparison.
export function matchTopology(candidates, reference, edges) {
  if (candidates.some(c => !c.length)) return false;
  // Grow a connected match, avoiding permutations of unrelated peripheral
  // atoms on highly symmetric ligands. Cap the search on adversarial graphs.
  const remaining = candidates.map((_,i)=>i).sort((a,b)=>candidates[a].length-candidates[b].length || reference[b].size-reference[a].size);
  const order = [], frontier = new Set();
  while (remaining.length) {
    const next = remaining.findIndex(i=>frontier.has(i));
    const [i] = remaining.splice(Math.max(0,next),1);
    order.push(i);
    for (const j of reference[i].keys()) frontier.add(j);
  }
  const mapping = new Map(), used = new Set();
  let budget = 100000;
  function match(depth) {
    if (depth === order.length) return true;
    const i = order[depth];
    for (const j of candidates[i]) {
      if (--budget<0) return false;
      if (used.has(j)) continue;
      let ok = true;
      for (const [k,l] of mapping) {
        const e = reference[i].get(k), actual = edges.get(j).get(l);
        if (e?.aromatic ? actual !== 1 && actual !== 2 : e?.order !== actual) { ok=false; break; }
      }
      if (!ok) continue;
      mapping.set(i,j); used.add(j);
      if (match(depth+1)) return true;
      used.delete(j); mapping.delete(i);
    }
    return false;
  }
  return match(0);
}
