import {withMol} from './rdkit.js';
import {moleculeGraph} from './research-graph.js';

// Drawing just one of several ordinary hydrogens can give its parent a
// different RDKit or fallback symmetry rank. Read ranks on a hydrogen-
// folded copy only. Keep original IDs, atom order, alkene references
// and coordinate indices for the actual prediction and export.
export function nmrSiteGraph(g){
  if(!g.block)return g;
  const keep=g.nodes.filter(n=>n.z!==1||n.iso||n.q||n.rad||n.all.length!==1||
    n.all[0].o!==1||g.nodes[n.all[0].to].z===1);
  if(keep.length===g.nodes.length)return g;
  const folded=withMol(g.block,moleculeGraph,{removeHs:true});
  if(folded?.nodes.length!==keep.length)return g;
  const nodes=g.nodes.slice(),index=new Map(keep.map((n,i)=>[n.index,i]));
  for(const [i,n] of keep.entries()){
    const f=folded.nodes[i],links=n.all.filter(b=>index.has(b.to));
    if(f.z!==n.z||f.iso!==n.iso||f.q!==n.q||f.rad!==n.rad||f.h!==n.h||f.hD!==n.hD||
       f.ar!==n.ar||f.cip!==n.cip||f.all.length!==links.length||
       links.some(b=>!f.all.some(e=>e.to===index.get(b.to)&&e.o===b.o)))return g;
    nodes[n.index]={...n,rank:f.rank};
  }
  // One explicit H on one of two methyl groups can also create a
  // spurious E/Z flag on (CH3)2C=CHR. The two methyl environments still
  // have separate assignments below. Do not feed the artificial flag
  // into the shift model, or infer new stereochemistry from the copy.
  const edges=g.edges.map(e=>{
    if(e.o!==2||!['cis','trans'].includes(e.stereo))return e;
    const u=index.get(e.u),v=index.get(e.v);
    const ref=folded.edges.find(b=>b.u===u&&b.v===v||b.u===v&&b.v===u);
    return ref&&ref.stereo==='unspecified'?{...e,stereo:'unspecified',stereoAtoms:[]}:e;
  });
  return {...g,nodes,edges};
}

// Constitutionally identical groups at one end of C=C need not be
// interchangeable. Replacing just one of them can create distinguishable
// E/Z isomers. Partition the assignments, never the model's shift values.
// This is not an assignment of pro-E/pro-Z or a new δ prediction.
export function alkeneSiteClasses(g){
  const {nodes,edges}=g,tags=nodes.map(()=>[]);
  const arm=(start,stop)=>{
    const set=new Set([start]);
    for(const i of set)for(const {to} of nodes[i].nb)if(to!==stop)set.add(to);
    return set;
  };
  const signature=n=>[n.z,n.iso,n.q,n.rank??n.index].join(':');
  function inspect(u,v){
    const a=nodes[u],b=nodes[v];
    if(a.z!==6||b.z!==6||a.ar||b.ar||a.h||a.nb.length!==3||b.nb.length+b.h!==3)return;
    const pair=a.nb.filter(e=>e.to!==v),opp=b.nb.filter(e=>e.to!==u);
    if(pair.some(e=>e.o!==1)||opp.some(e=>e.o!==1))return;
    const [i,j]=pair.map(e=>e.to);
    if(signature(nodes[i])!==signature(nodes[j]))return;
    // Count attached hydrogen once, whether implicit or drawn. There must
    // be two distinguishable groups across the double bond.
    const adjacent=opp.map(e=>signature(nodes[e.to]));
    if(b.h)adjacent.push(...b.all.filter(e=>nodes[e.to].z===1).map(e=>'H'+Math.max(1,nodes[e.to].iso||0)));
    while(adjacent.length<2)adjacent.push('H1');
    if(adjacent.length!==2||adjacent[0]===adjacent[1])return;
    const first=arm(i,u);
    if(first.has(j)||first.has(v))return; // cyclic or rejoining arms
    const second=arm(j,u);
    if(second.has(v))return;
    // A repeated motif can occur more than once. Relate each arm to the
    // same ranked reference on the other end, invariant to page reflection.
    const ref=opp.map(e=>e.to).sort((l,r)=>signature(nodes[l]).localeCompare(signature(nodes[r])))[0];
    const side=k=>{
      const p=g.plane?.[u],q=g.plane?.[v],r=g.plane?.[k];
      if(!p||!q||!r)return 0;
      const d=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
      return Number.isFinite(d)&&Math.abs(d)>1e-8?Math.sign(d):0;
    };
    const refSide=side(ref),left=side(i),right=side(j);
    const oriented=refSide&&left*right===-1;
    const token=k=>oriented?(k*refSide>0?'s':'o'):null;
    // With no useful projection retain separate, local assignments rather
    // than making an inter-alkene match from arbitrary atom ordering.
    const prefix=signature(a)+'/'+signature(b)+'/';
    for(const x of first)tags[x].push(prefix+(token(left)??'a'+i));
    for(const x of second)tags[x].push(prefix+(token(right)??'a'+j));
  }
  for(const {u,v,o} of edges)if(o===2){inspect(u,v);inspect(v,u);}
  return tags.map(t=>t.sort().join('|'));
}
