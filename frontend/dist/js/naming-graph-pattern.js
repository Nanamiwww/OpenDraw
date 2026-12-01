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
  if (candidates.some(c => !c.length)) return false;
  const order = candidates.map((_,i)=>i).sort((a,b)=>candidates[a].length-candidates[b].length || pattern.edges[b].size-pattern.edges[a].size);
  const mapping = new Map(), used = new Set();
  function match(depth) {
    if (depth === order.length) return true;
    const i = order[depth];
    for (const j of candidates[i]) {
      if (used.has(j)) continue;
      let ok = true;
      for (const [k,l] of mapping) {
        const e = pattern.edges[i].get(k), actual = edges.get(j).get(l);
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
