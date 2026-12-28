// Pure topological features shared verbatim by model training and inference.
// No coordinates, database identifiers, names or measured shifts are features.
const atoms=new Set([1,5,6,7,8,9,14,15,16,17,34,35,53]);
export const nuclei={'1H':1,'13C':6,'19F':9,'31P':15};
const en={1:22,5:20,6:25,7:30,8:34,9:40,14:19,15:22,16:26,17:32,34:26,35:30,53:27};
export function supportsNMR(g) {
  return g.nodes.length<=256 && g.nodes.every(n=>atoms.has(n.z) && !n.rad && Math.abs(n.q)<=1 &&
    n.nb.length<=5 && (n.z!==1 || n.nb.length===1 && !n.q) && n.all.every(b=>[1,1.5,2,3].includes(b.o)));
}
export function validSite(n,key) {
  if (!n || n.z===1) return false;
  if (key==='1H') return n.h>n.hD && [6,7,8,16].includes(n.z);
  return nuclei[key]===n.z && (!n.iso || n.iso===parseInt(key,10));
}
const count=(n,z,g)=>n.nb.filter(e=>g.nodes[e.to].z===z).length;
const oxo=(n,g)=>+n.nb.some(e=>e.o===2&&g.nodes[e.to].z===8);
const unsat=n=>n.hyb!==3?1:0;
const compare=(a,b)=>{
  for (let i=0;i<a.length;i++) if (a[i]!==b[i])return b[i]-a[i];
  return 0;
};
function local(n,g) {
  const near=n.nb.map(b=>g.nodes[b.to]);
  return [n.z,n.hyb,n.h,n.nb.length,n.q+2,n.minRing,n.rings.length,
    oxo(n,g),near.filter(a=>a.ar).length,near.filter(a=>a.z!==6).length,
    near.filter(a=>a.hyb===2).length,near.reduce((s,a)=>s+en[a.z],0),
    count(n,8,g),count(n,7,g),count(n,9,g),+n.nb.some(b=>b.o>=2&&g.nodes[b.to].z===7)];
}

export function prepareFeatures(g) {
  for (const n of g.nodes) {
    n.local=local(n,g);
    n.stats=[1,n.h,n.ar,n.hyb===1,n.hyb===2,n.z===6&&n.hyb===3,n.z!==6,
      n.z===6,n.z===7,n.z===8,n.z===9,n.z===16,n.z===17,n.z===35,n.z===53,n.z===14,n.z===15,
      n.z===5,n.q>0,n.q<0,n.h===3,n.h===2,n.h===1,n.nb.length===1,n.nb.length===3,n.nb.length===4,
      n.rings.length>0,n.rings.length>1,n.minRing===5,n.minRing===6,n.ar&&n.z!==6,
      oxo(n,g),n.z===6&&n.ar&&!n.h,n.z===8&&!!n.h,n.z===7&&!!n.h,n.z!==6&&n.nb.length===1,
      n.z===6&&unsat(n)&&n.local[9]>0,n.z===6&&n.local[9]>0,n.local[9]];
  }
  return g;
}
export function features(g,index) {
  const root=g.nodes[index], x=[...root.local];
  // Lexicographic ordering gives identical vectors under atom renumbering.
  const env=root.nb.map(b=>[b.o*2,...g.nodes[b.to].local]).sort(compare);
  const coarse=[...root.local.slice(0,5),...env.map(a=>a[0]+'-'+a[1])].join('.');
  for(let i=0;i<5;i++) {
    if(i<env.length)x.push(...env[i]);
    else for(let j=0;j<1+root.local.length;j++)x.push(0);
  }
  let wave=[root];
  const visited=new Set([index]);
  for(let layer=1;layer<=6;layer++) {
    const next=[], stats=Array(root.stats.length).fill(0);
    for (const n of wave) for (const b of n.nb) {
      if (visited.has(b.to)) continue;
      visited.add(b.to);
      const a=g.nodes[b.to];next.push(a);
      for (let j=0;j<stats.length;j++)stats[j]+=+a.stats[j];
    }
    x.push(...stats);
    wave=next;
  }
  const fine=coarse+'|'+env.map(a=>a.slice(0,11).join('-')).join('.');
  return {values:Uint8Array.from(x,t=>Math.min(t,255)),coarse,fine};
}
