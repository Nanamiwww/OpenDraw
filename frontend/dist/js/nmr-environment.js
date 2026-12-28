// This exact transform is also used when extracting the scaffold benchmark.
// Only graph invariants enter a descriptor. Aromatic and Kekulé inputs are
// sanitised before use. Electronegativity is a feature, not a partial charge.
import {features,prepareFeatures} from './nmr-features.js';

const EN={1:220,5:204,6:255,7:304,8:344,9:398,14:190,15:219,16:258,17:316,34:255,35:296,53:266};
const nsum=(items,f)=>items.reduce((v,a)=>v+f(a),0);
const clamp=x=>Number.isFinite(x)?Math.max(0,Math.min(255,Math.round(x))):0;
const order=(a,b)=>{
  for(let j=0;j<a.length;j++)if(a[j]!==b[j])return b[j]-a[j];
  return 0;
};
const all=(g,a)=>a.nb.map(b=>g.nodes[b.to]);
const typed=(a,z)=>a.z===z;
const acyl=a=>a.z===6&&a.local[7];
const donor=a=>[7,8,16].includes(a.z)&&a.q<=0&&a.hyb===3;
const halogen=a=>[9,17,35,53].includes(a.z);
const cis=b=>['cis','trans'].includes(b.stereo)&&b.stereoAtoms?.length===2;
// Relative alkene geometry with respect to a specified arm. The defining
// atoms chosen by the input reader need not be the same after reordering.
function doubleEnvironment(g,n){
  const result=[];
  for(const e of g.edges){
    if(e.o!==2||!cis(e))continue;
    for(const [j,k,l,r] of [[e.u,e.v,...e.stereoAtoms],[e.v,e.u,...e.stereoAtoms.slice().reverse()]]){
      const c=g.nodes[j];
      if(j!==n.index&&!c.nb.some(b=>b.to===n.index&&k!==b.to))continue;
      const near=j===n.index?c.h===1&&g.nodes[l].z===1:l===n.index;
      if(j===n.index&&c.h!==1)continue;
      for(const t of g.nodes[k].nb)if(t.to!==j){
        const same=(near===(t.to===r))===(e.stereo==='cis');
        const m=g.nodes[t.to];
        result.push([same?1:2,m.z,m.ar,m.h,m.hyb,m.local[7]]);
      }
    }
  }
  return result.sort(order).slice(0,2).flat().concat(Array(12).fill(0)).slice(0,12);
}

export function prepareEnvironment(g){
  prepareFeatures(g);
  const {nodes}=g;
  for(const a of nodes){
    const nb=all(g,a);
    a.electrons=(EN[a.z]||255)-255+18*a.q+(a.z===6?(a.hyb===1?28:a.hyb===2||a.ar?12:0):0);
    a.descriptors=[a.z,a.hyb,a.h,a.nb.length,a.q+2,a.minRing,a.rings.length,
      a.ar,a.local[7],+a.nb.some(b=>b.o===3),+donor(a),+nb.some(halogen),
      +nb.some(acyl),+nb.some(n=>n.z===6&&n.h===3),
      nb.filter(n=>n.z===6&&n.h===0).length,+!!a.cip];
  }
  // Polarisation of the atom and the first three shells; repeated
  // propagation uses normalised bond weights without coordinate information.
  let v=nodes.map(a=>a.electrons);
  for(const a of nodes)a.polar=[];
  for(let step=0;step<3;step++){
    const prev=v;
    v=nodes.map(a=>{
      const incoming=nsum(a.nb,b=>Math.round((prev[b.to]-prev[a.index])*(b.o===1?1:1.25)));
      a.polar.push(clamp(126+incoming*(step?.8:.5)));
      return prev[a.index]+incoming/(2+2*a.nb.length);
    });
  }
  for(const a of nodes){
    const n=all(g,a),z=a.z;
    a.neighbourDescriptors=[...a.descriptors,...a.polar,clamp(a.electrons+85),
      ...[6,7,8,9,14,15,16,17,35,53].map(v=>n.filter(b=>b.z===v).length),
      ...[1,1.5,2,3].map(o=>a.nb.filter(b=>b.o===o).length),
      n.filter(donor).length,n.filter(b=>b.ar).length,n.filter(acyl).length,
      n.filter(b=>b.hyb===1).length,nsum(n,b=>b.h),
      +n.some(b=>b.minRing>0&&a.minRing===0), +(z===7&&n.some(acyl))];
    a.shell=[+donor(a),+halogen(a),+acyl(a),+!!a.cip,+!!a.hD,
      +!!(a.rings.length>1),+!!(a.ar&&z!==6),+!!(z===7&&a.hyb===2),
      +!!(z===7&&a.hyb===3),+!!(z===8&&a.hyb===3),+!!(z===8&&a.hyb===2),
      +!!(z===8&&a.h),+!!(z===6&&a.hyb===1),+!!(z===6&&a.hyb===2),
      +!!(z===6&&a.hyb===3&&a.h===0),+!!(z===6&&a.hyb===3&&a.h===1),
      +!!(z===6&&a.ar&&!a.h),+!!(a.ar&&n.some(donor)),+!!(a.ar&&n.some(acyl)),
      +!!(a.ar&&n.some(halogen)),+!!(a.ar&&n.some(b=>b.z===6&&!b.ar)),
      +!!(n.some(b=>b.z===9)&&z===6),+!!(z===6&&a.nb.some(e=>e.o===3&&nodes[e.to].z===7)),
      +!!(z===7&&n.some(acyl)),+!!(a.q<0),+!!(a.q>0),+!!(z===5),+!!(z===14),
      +!!(z===15),+!!(z===34),+!!(z===53),+!!(a.minRing===3),+!!(a.minRing===4),
      +!!(a.minRing===7),+!!(a.h===3&&n.some(b=>b.ar)),+!!(a.z===6&&a.local[12]===2)];
  }
  return g;
}

function aromaticEffects(g,root){
  // Keep ortho, meta and para substitution distinct, including an
  // exocyclic oxygen or nitrogen donor vs a carbonyl acceptor.
  const bins=Array.from({length:4},()=>Array(15).fill(0));
  const centers=root.ar?[root]:all(g,root).filter(a=>a.ar);
  for(const a of centers)for(const ring of g.rings){
    const from=ring.indexOf(a.index);
    if(from<0||ring.length!==6||ring.some(i=>!g.nodes[i].ar))continue;
    for(const [i,j] of ring.entries()){
      const n=g.nodes[j],step=Math.min(Math.abs(i-from),6-Math.abs(i-from)),bin=bins[step];
      bin[0]+=n.z!==6;bin[1]+=n.rings.length>1;bin[2]+=!n.h;
      for(const t of n.nb){
        if(ring.includes(t.to)||t.to===root.index)continue;
        const b=g.nodes[t.to];
        const fx=[+donor(b),+acyl(b),+halogen(b),+b.ar,+!!b.q,+(b.hyb===1),+(b.hyb===2),+typed(b,6),
          +typed(b,7),+typed(b,8),+typed(b,9),Math.max(0,b.electrons)];
        for(let k=0;k<fx.length;k++)bin[3+k]+=fx[k];
      }
    }
  }
  return bins.flat();
}

export function environment(g,index){
  const n=g.nodes[index],{values,coarse,fine}=features(g,index);
  const x=[...values,...n.neighbourDescriptors,...aromaticEffects(g,n),...doubleEnvironment(g,n)];
  const ns=n.nb.map(e=>[e.o*2,...g.nodes[e.to].neighbourDescriptors.filter((_,i)=>i!==15)]).sort(order);
  for(let i=0;i<4;i++)x.push(...(ns[i]||Array(n.neighbourDescriptors.length).fill(0)));
  const seen=new Set([index]);
  let wave=[n],chiral=9,distances=new Map([[index,0]]);
  for(let d=1;d<=6;d++){
    const shell=Array(n.shell.length).fill(0),next=[];
    for(const a of wave)for(const {to} of a.nb){
      if(seen.has(to))continue;
      seen.add(to);distances.set(to,d);
      const b=g.nodes[to];
      if(b.cip)chiral=Math.min(chiral,d);
      for(let j=0;j<shell.length;j++)shell[j]+=b.shell[j];
      next.push(b);
    }
    const electrons=next.map(b=>b.electrons);
    x.push(...shell,100+Math.max(0,...electrons),100+Math.min(0,...electrons),
      100+nsum(next,b=>b.electrons)*.5,nsum(next,b=>b.h));
    wave=next;
  }
  x.push(chiral);
  const stereo=geminal(g,n,chiral);
  // Index reference environments by the immediate group and nearest
  // outward shell, omitting site id, handedness and all shift labels.
  const context=ns.map(v=>v.slice(0,16).join('.')).join('/');
  const local=coarse+'|'+context;
  return {values:Uint8Array.from(x,clamp),coarse,fine,local,stereo,distances};
}

function geminal(g,n,chiral){
  if(n.z!==6||n.h!==2||n.hD||n.iso||n.rad||n.q)return '';
  if(n.hyb===2&&n.nb.length===1&&n.nb[0].o===2){
    const other=g.nodes[n.nb[0].to];
    if(other.z!==6||other.hyb!==2)return '';
    const arms=other.nb.filter(b=>b.to!==n.index).map(b=>g.nodes[b.to].rank);
    if(other.h===1&&arms.length===1||arms.length===2&&arms[0]!==arms[1])return 'vinyl';
  }
  if(n.hyb===3&&n.nb.length===2&&chiral<=3&&g.nodes[n.nb[0].to].rank!==g.nodes[n.nb[1].to].rank)
    return 'chiral';
  return '';
}
