// Spatial features shared by the offline trainer and the desktop predictor.
// Distances are in angstrom. Geometric terms are inputs to the model, not
// assumed chemical shifts. The centre of a methyl or methylene is a mean.
import {sub,dot,cross,norm} from './conformer-data.js';
import {symbolOf} from './elements.js';
import {withMol} from './rdkit.js';

const norm2=u=>dot(u,u);
const average=ps=>[0,1,2].map(j=>ps.reduce((s,p)=>s+p[j],0)/ps.length);
const sum=a=>a.reduce((s,v)=>s+v,0);
const bounded=v=>Math.max(0,Math.min(255,Math.round(v)));
export const spatialWidth=1+3*28;

// Use the heavy-atom ordering of the SMILES passed to ETKDG. Check against
// the actual returned graph, even though this is a local source.
export function matchGeometry(g,model){
  if(!g.block||!model?.smiles||model.unassigned)return;
  return withMol(g.block,m=>withMol(model.smiles,q=>{
    const r=JSON.parse(m.get_substruct_match(q,'{"useChirality":true}'));
    if(!r.atoms?.length||r.atoms.length!==g.nodes.filter(a=>a.z!==1).length)return;
    return prepareSpatial(g,model,r.atoms);
  }),{removeHs:false});
}

export function prepareSpatial(g,model,order){
  const {atoms,bonds,conformers}=model;
  if(!order||!conformers?.length||model.unassigned||order.length>48||conformers.length>3)return;
  const map=new Map(order.map((n,i)=>[n,i]));
  if(map.size!==order.length||atoms.length<order.length)return;
  const hs=order.map(()=>[]),links=order.map(()=>new Set()),seen=new Set();
  for(const [i,j] of bonds){
    if(i<order.length&&j<order.length){links[i].add(j);links[j].add(i);continue;}
    const h=Math.max(i,j),parent=Math.min(i,j);
    if(!hs[parent]||atoms[h][0]!=='H'||seen.has(h))return;
    seen.add(h);hs[parent].push(h);
  }
  if(seen.size+order.length!==atoms.length)return;
  for(const [i,n] of order.entries()){
    const a=g.nodes[n];
    if(!a||a.z===1||a.rad||a.iso||a.hD||a.q!==atoms[i][2]||symbolOf(a.z)!==atoms[i][0]||
       a.h!==hs[i].length||a.nb.length!==links[i].size||a.nb.some(b=>!links[i].has(map.get(b.to))))return;
  }
  if(g.nodes.some(a=>a.z!==1&&!map.has(a.index)||a.iso))return;
  const rings=g.rings.filter(r=>[5,6,7].includes(r.length)&&r.every(n=>g.nodes[n].ar));
  const energies=conformers.map(c=>c.energy);
  const lowest=Math.min(...energies);
  const raw=energies.map(x=>Math.exp(-(x-lowest)/(.00198720425864*298.15)));
  if(!Number.isFinite(lowest)||!Number.isFinite(sum(raw)))return;
  const views=conformers.map(({xyz},j)=>{
    const coils=rings.map(r=>{
      const p=r.map(n=>xyz[map.get(n)]),centre=average(p);
      const normal=norm(average(p.map((a,k)=>cross(sub(a,centre),sub(p[(k+1)%p.length],centre)))));
      return {members:new Set(r),centre,normal};
    }).filter(c=>c.normal);
    return {xyz,coils,weight:raw[j]/sum(raw)};
  });
  return {views,hs,map,order,method:model.method};
}

function spaceAt(g,atom,index,view,order,distances){
  const {xyz,coils}=view,p=xyz[index];
  let negative=0,positive=0,nearest=9,cos=0;
  // Point-dipole angular factor, applied only to other aromatic rings.
  // Separate contributions above the face and near the edge.
  for(const {members,centre,normal} of coils){
    if(members.has(atom))continue;
    const v=sub(p,centre),d=Math.sqrt(norm2(v));
    if(!(d>1.8&&d<10))continue;
    const c=Math.abs(dot(v,normal))/d;
    const field=(1-3*c*c)/d**3;
    if(d<nearest){nearest=d;cos=c;}
    if(field<0)negative+=field;else positive+=field;
  }
  const dmin=[9,9,9,9,9,9],density=[0,0,0,0,0,0];
  let hetero=0,carbons=0,field=0,polar=0,oxygen=0,gauss=0,close=0,d3=0,d4=0,other=0;
  for(const [i,j] of order.entries()){
    const step=distances.get(j);
    if(step==null||step<2)continue;
    const b=g.nodes[j],d=Math.sqrt(norm2(sub(p,xyz[i])));
    if(!(d>=.5&&d<=9))continue;
    const type=b.z===8?0:b.z===7?1:b.z!==6?2:b.ar?3:b.hyb===3?4:5;
    if(step>=3){
      dmin[type]=Math.min(dmin[type],d);
      density[type]+=1/d**3;
      if(b.z===6)carbons+=1/d**4;else hetero+=1/d**4;
      if(b.z===8)oxygen+=1/d**6;
      if(d<3.5)close++;
      gauss+=Math.exp(-.5*((d-3.1)/.38)**2);
      if(step===3)d3+=1/d**3;else if(step===4)d4+=1/d**3;else other+=1/d**3;
    }
    field+=b.electrons/d**2;
    if(b.z!==6)polar+=b.electrons/d**3;
  }
  return [-negative*2500,positive*2500,nearest*25,cos*240,
    ...dmin.map(d=>d*25),...density.map(x=>x*800),hetero*2600,carbons*1800,
    100+field,90+polar*4,oxygen*25000,gauss*30,close*25,d3*600,d4*600,other*600,
    Math.abs(negative+positive)*1600,coils.length*22];
}
export function spatialFeatures(g,index,key,space,distances,viewIndex=-1){
  if(!space)return new Uint8Array(spatialWidth);
  const {views,hs,map,order}=space;
  const i=map.get(index),ids=key==='1H'?hs[i]:[i];
  if(!ids.length||!Number.isInteger(i)||viewIndex>=views.length)throw Error('Conformer site mismatch');
  const selected=viewIndex<0?views:[views[viewIndex]];
  const rows=selected.map(v=>{
    const sample=ids.map(j=>spaceAt(g,index,j,v,order,distances));
    const mean=sample[0].map((_,j)=>sum(sample.map(x=>x[j]))/sample.length);
    const spread=mean.map((_,j)=>Math.max(...sample.map(x=>x[j]))-Math.min(...sample.map(x=>x[j])));
    return {mean,spread,w:viewIndex<0?v.weight:1};
  });
  const mean=rows[0].mean.map((_,j)=>sum(rows.map(r=>r.mean[j]*r.w)));
  const spread=mean.map((_,j)=>sum(rows.map(r=>r.spread[j]*r.w)));
  const sd=mean.map((x,j)=>Math.sqrt(sum(rows.map(r=>r.w*(r.mean[j]-x)**2))));
  if(mean.length!==28)throw Error('Unexpected spatial descriptor length');
  return Uint8Array.from([1,...mean,...spread,...sd],bounded);
}
