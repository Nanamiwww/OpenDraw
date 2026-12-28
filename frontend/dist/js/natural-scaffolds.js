// Numbered parent graphs in CCS 2017 §8.2. Only parent hydrides for
// which the bare name does not prescribe a particular enantiomer here.
// Numbers in this module and in the name are one-based; editor IDs are
// never used for numbering. A path may explicitly close a ring.
function core(zh,en,page,paths){
  const edges=[],seen=new Set(),ns=[null];
  for(const p of paths)for(let j=1;j<p.length;j++){
    const a=Math.min(p[j-1],p[j]), b=Math.max(p[j-1],p[j]);
    if(seen.has(a*100+b))continue;
    seen.add(a*100+b);
    (ns[a]??=[]).push(b);(ns[b]??=[]).push(a);
    edges.push([a,b]);
  }
  const n=ns.length-1,order=[];
  const missing=new Set(ns.slice(1).map((_,i)=>i+1));
  while(missing.size){
    const score=i=>ns[i].length+10*ns[i].filter(x=>!missing.has(x)).length;
    const best=[...missing].sort((a,b)=>score(b)-score(a)||a-b)[0];
    missing.delete(best);order.push(best);
  }
  const deg=ns.slice(1).map(row=>row.length).sort().join('');
  return {zh,en,page,edges,ns,order,n,deg};
}
const path=n=>Array.from({length:n},(_,i)=>i+1);
const ring=n=>[...path(n),1];
const c6=ring(6);
export const terpeneParents=[
  core('对-薄荷','p-menth',338,[c6,[7,1],[9,8,10],[8,4]]),
  core('蒎','pin',339,[c6,[1,7,5],[8,6,9],[2,10]]),
  core('莰','born',339,[c6,[1,7,4],[8,7,9],[1,10]]),
  core('葑','fench',339,[c6,[1,7,4],[8,3,9],[1,10]]),
  core('蒈','car',340,[c6,[1,7,6],[8,7,9],[3,10]]),
  core('苎','thuj',340,[ring(5),[1,6,5],[8,7,9],[1,7],[4,10]]),
  core('金合欢','farnes',341,[path(12),[13,11],[14,7],[15,3]]),
  core('环金合欢','cyclofarnes',341,[c6,[12,1,13],[5,14],[6,7,8,9,10,11],[9,15]]),
  // First (IUPAC) numbering in §8.2.2.2.2. Link the C10 centre to C1.
  core('没药','bisabol',341,[c6,[1,10,9,8,7,11,12],[11,13],[4,14],[10,15]]),
  core('榄','elem',342,[[5,6,7,8,9,10,5],[2,1,10,14],[3,4,5],[15,4],[7,11,12],[11,13]]),
  core('葎草','humul',343,[ring(11),[12,11,13],[7,14],[3,15]]),
  core('苦味毒','picrotox',345,[c6,[1,13,12,11,6],[7,1],[4,8,9],[10,8],[13,14],[5,15]]),
  core('绿苔','pinguis',346,[[1,2,3,9,8,1],[8,9,4,5,6,7,8],[5,10,11],[8,12],[1,13],[9,14],[4,15]]),
  core('石竹','caryophyll',349,[ring(9),[8,10,11,9],[12,11,13],[3,14],[7,15]]),
  core('花柏','chamigr',350,[c6,[6,7,8,9,10,11,6],[12,11,13],[14,7],[15,3]]),
  core('植','phyt',358,[path(16),[17,15],[18,11],[19,7],[20,3]]),
  core('烟草','cembr',358,[ring(14),[1,15,16],[15,17],[18,4],[19,8],[20,12]])
];

// Enumerate isomorphisms including equivalent methyls, ring reversals
// and bridge orientations. Substituents and unsaturations subsequently
// determine the preferred numbering. Never return a partial search.
export function carbonMappings(parent,c,adj,visit){
  const used=new Set(), map=[];
  const choices=parent.order.map(i=>c.filter(j=>adj[j].length===parent.ns[i].length));
  let budget=5000;
  function next(d){
    if(d===parent.n){visit(map);return;}
    const i=parent.order[d];
    for(const j of choices[d]){
      if(--budget<0)return;
      if(used.has(j)||parent.ns[i].some(k=>map[k]!=null&&!adj[j].includes(map[k])))continue;
      map[i]=j; used.add(j);next(d+1);used.delete(j);map[i]=null;
    }
  }
  next(0);
  return budget>=0;
}
