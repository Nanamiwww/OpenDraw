// Shared by the offline estimator and the training tools. Coordinates,
// dataset membership, compound names and measured results are excluded.
import {moleculeGraph} from './research-graph.js';

const elements=[6,7,8,9,15,16,17,35,53];
const descriptors=['amw','NumRotatableBonds','NumHBD','NumHBA','NumHeavyAtoms','NumAtoms','NumHeteroatoms',
  'NumAmideBonds','FractionCSP3','NumRings','NumAromaticRings','NumAliphaticRings','NumSaturatedRings',
  'NumHeterocycles','NumAromaticHeterocycles','NumSaturatedHeterocycles','NumSpiroAtoms','NumBridgeheadAtoms',
  'labuteASA','tpsa','CrippenClogP','CrippenMR','chi0v','chi1v','chi2v','chi3v','chi4v','kappa1','kappa2','kappa3','Phi'];
const acidKinds=['carboxyl','sulfonic','phosphoric','phenol','thiol','sulfonamide','imide','azole','hydroxamate'];
const baseKinds=['amine','aniline','aza','imine','amidine'];
const halide=z=>z===9||z===17||z===35||z===53;
const unsaturated=n=>n.hyb!==3;
const oxygen=n=>n.z===8;
const nitrogen=n=>n.z===7;
const acyl=n=>n.z===6&&n.oxo>0;
const sulfonyl=n=>n.z===16&&n.oxo>=2;
const amidine=n=>n.z===6&&n.hyb===2&&n.near.filter(nitrogen).length>=2&&n.imino;
function acidic(n){
  if(n.h!==1||n.q)return;
  const a=n.near[0];
  if(n.z===8&&a&&n.nb.length===1){
    if(acyl(a))return 'carboxyl';
    if(a.z===15&&a.oxo)return 'phosphoric';
    if(sulfonyl(a))return 'sulfonic';
    if(a.ar&&a.z===6)return 'phenol';
    if(a.z===7&&a.near.some(acyl))return 'hydroxamate';
  }
  if(n.z===16&&n.nb.length===1&&a.z===6)return 'thiol';
  if(n.z===7){
    if(n.near.filter(acyl).length===2)return 'imide';
    if(n.ar&&n.minRing===5&&n.near.some(m=>m.z===7||m.near.some(k=>k!==n&&k.ar&&k.z===7)))return 'azole';
  }
}
function basic(n){
  if(n.z!==7||n.q||n.hyb===1||n.near.some(k=>k.oxo&&k.z!==6))return;
  if(n.ar){
    if(!n.h&&n.nb.length===2&&!n.near.some(acyl))return 'aza';
    return;
  }
  if(n.near.some(acyl)||n.near.some(k=>k.z===16||k.z===15))return;
  if(n.near.some(amidine))return 'amidine';
  if(n.hyb===2)return n.near.some(a=>a.z===6)?'imine':undefined;
  if(n.near.some(oxygen)||n.near.some(k=>halide(k.z)))return;
  return n.near.some(k=>k.ar||k.hyb===2)?'aniline':'amine';
}
function distances(nodes,site){
  const d=new Map([[site,0]]);
  for(const [a,t] of d)for(const v of a.near)if(!d.has(v))d.set(v,t+1);
  return nodes.map(n=>d.get(n));
}
function chemicalRoles(n){
  const aromatic=n.ar&&n.z===6;
  const halo=halide(n.z),alkyl=n.z===6&&n.hyb===3;
  const no2=n.z===7&&n.q>0&&n.near.filter(oxygen).length===2;
  const nitrile=n.hyb===1&&n.z===7;
  const methoxy=n.z===8&&!n.h&&n.nb.length===2;
  const nh=n.z===7&&n.h>0;
  const nAr=n.z===7&&n.ar;
  return [n.z===6,n.z===7,n.z===8,n.z===16,halo,n.z===9,n.z===17,aromatic,alkyl,
    !!n.q,acyl(n),sulfonyl(n),no2,nitrile,methoxy,nh,nAr,n.z===8&&n.h>0,
    n.z===7&&n.hyb===3&&!n.q,n.ar||n.hyb===2,n.rings.length>0,n.nb.length>=3,n.nb.length===1,
    n.gem,n.acid,n.base,!!n.oxo&&n.near.some(k=>k.z===8&&k.h),n.z===8&&n.hyb===2,
    n.z===6&&n.near.some(unsaturated)&&alkyl].map(x=>+!!x);
}
const counts=(nodes,fn)=>nodes.reduce((s,n)=>s+(fn(n)?1:0),0);
function local(nodes,n){
  const ds=distances(nodes,n),width=n.roles.length,features=[n.h,n.nb.length,n.minRing,n.ar,
    counts(n.near,m=>m.z===6),counts(n.near,m=>m.z===7),counts(n.near,m=>m.hyb!==3),counts(n.near,m=>!m.h),
    counts(n.near,m=>m.ar),counts(n.near,m=>m.z!==6),n.near.reduce((s,k)=>s+k.h,0)];
  // Distances to amides, halogens, carbonyls, electron-rich heteroatoms
  // and additional candidate sites, with counts in five local shells.
  const nearest=Array(width).fill(10),shells=Array(width*5).fill(0);
  let effect=0,inductive=0;
  for(const [i,m] of nodes.entries()){
    if(m===n)continue;
    const d=ds[i];
    const en=({6:0,7:.49,8:.89,9:1.43,15:-.36,16:.03,17:.61,35:.41,53:.11})[m.z];
    effect+=(en+m.q)*Math.pow(.57,d);
    inductive+=(en+m.q)*Math.pow(.38,d);
    for(const [j,bit] of m.roles.entries())if(bit){
      nearest[j]=Math.min(nearest[j],d);
      if(d<=5)shells[(d-1)*width+j]++;
    }
  }
  return [...features,...nearest,...shells,effect,inductive];
}
function circular(nodes){
  // Circular neighbourhood counts through radius three. Integer mixing
  // and sorted neighbours make the vector independent of the MOL order.
  const mix=(x,y)=>Math.imul(x^y,16777619)>>>0;
  const out=Array(1024).fill(0);
  let labels=new Map(nodes.map(n=>[n,[n.z,n.h,n.hyb,n.q+2,n.nb.length,n.rings.length>0?1:0].reduce(mix,2166136261)]));
  for(let r=0;r<4;r++){
    const next=new Map();
    for(const n of nodes){
      const tag=labels.get(n);
      out[(tag^(tag>>>14))&1023]++;
      if(r===3)continue;
      const neighbors=n.near.map((v,i)=>mix(labels.get(v),2*n.nb[i].o)).sort((a,b)=>a-b);
      next.set(n,neighbors.reduce(mix,tag));
    }
    labels=next;
  }
  return out;
}
export function aqueousFeatures(mol,desc=null){
  if(!mol||!mol.is_valid())return null;
  const {nodes:all,edges}=moleculeGraph(mol);
  const nodes=all.filter(n=>n.z!==1);
  if(nodes.length<2||nodes.length>58||!nodes.some(n=>n.z===6)||
    all.some(n=>n.iso||n.rad||n.z===1&&(n.q||n.all.length!==1))||
    nodes.some(n=>!elements.includes(n.z))||
    nodes.reduce((s,n)=>s+n.q,0)!==0||edges.some(e=>![1,1.5,2,3].includes(e.o)))return null;
  for(const n of nodes){
    n.near=n.nb.map(e=>all[e.to]);
    n.oxo=n.nb.filter(e=>e.o===2&&all[e.to].z===8).length;
    n.imino=n.nb.some(e=>e.o===2&&all[e.to].z===7);
    n.gem=n.near.filter(k=>halide(k.z)).length>=2;
  }
  const nitro=n=>n.z===7&&n.q===1&&n.oxo===1&&n.near.some(k=>k.z===8&&k.q===-1);
  if(nodes.some(n=>n.q&&!nitro(n)&&!(n.z===8&&n.q===-1&&n.near.some(nitro))))return null;
  if(nodes.some(n=>n.nb.length===0)||distances(nodes,nodes[0]).some(d=>d==null))return null;
  for(const n of nodes){
    n.acid=acidic(n)||(n.z===7&&n.h&&n.near.some(sulfonyl)?'sulfonamide':null);
    n.base=basic(n);
  }
  for(const n of nodes)n.roles=chemicalRoles(n);
  const data=desc||JSON.parse(mol.get_descriptors());
  const vector=descriptors.map(d=>data[d]);
  if(vector.some(x=>!Number.isFinite(x)))return null;
  const fraction=x=>x/nodes.length;
  vector.push(...elements.map(z=>counts(nodes,n=>n.z===z)),
    fraction(data.NumAromaticRings),fraction(data.NumHeteroatoms),fraction(data.tpsa),
    fraction(data.NumRotatableBonds),fraction(data.CrippenClogP),data.CrippenClogP*data.amw,
    fraction(counts(nodes,n=>n.ar)),counts(nodes,n=>n.rings.length>1));
  for(let j=0;j<nodes[0].roles.length;j++)vector.push(counts(nodes,n=>n.roles[j]));
  const sites={};
  for(const [task,kinds] of [['acid',acidKinds],['base',baseKinds]]){
    const eligible=nodes.filter(n=>n[task]);
    sites[task]=eligible.map(n=>({kind:n[task],index:n.index}));
    vector.push(eligible.length,...kinds.map(key=>counts(nodes,n=>n[task]===key)));
    const rows=eligible.map(n=>local(nodes,n));
    // Fixed length even for a neutral molecule without ionisation sites.
    const width=11+6*nodes[0].roles.length+2;
    for(let j=0;j<width;j++){
      const col=rows.map(x=>x[j]);
      vector.push(rows.length?Math.min(...col):0,rows.length?Math.max(...col):0);
    }
  }
  vector.push(...circular(nodes));
  return {vector:vector.map(x=>Math.round(x*1e5)/1e5),sites,heavy:nodes.length,logP:data.CrippenClogP};
}
