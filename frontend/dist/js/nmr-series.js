// Spectra share editor atom IDs. An automatic correspondence is provisional,
// constrained to connected, conserved portions of both structures. A changed
// element, isotope or absent peak never supplies a chemical shift difference.
import {researchGraph} from './research-graph.js';
import {advancedSites,shiftEstimate} from './nmr-advanced.js';
import {structureDifference} from './structure-difference.js';
export const keys=['1H','13C'];
export const places=k=>k==='1H'?2:1;
export const validPoints=a=>a.filter(t=>Number.isFinite(t.delta));

export function seriesEntry(doc,row,models){
  const graph=row.mass&&!row.multi?researchGraph(doc,row.atoms):null;
  if(!graph)return;
  const base={};
  for(const k of keys){
    base[k]=advancedSites(graph,models[k]);
    if(!base[k])return;
  }
  const byId=new Map(graph.nodes.map(a=>[a.id,a]));
  const available=new Set(keys.flatMap(k=>validPoints(base[k]).flatMap(v=>v.ids)));
  const atoms=graph.nodes.filter(a=>available.has(a.id));
  if(atoms.length)return {row,graph,models,byId,base,atoms};
}
export function seriesShifts(entry,weights,medium){
  const {models,graph,base}=entry,shifts={};
  for(const k of keys){
    shifts[k]=validPoints(shiftEstimate(graph,models[k],weights,medium,{base:base[k],pairs:true}));
  }
  return {...entry,shifts};
}
export function correspondence(doc,source,target){
  const atoms=new Map();
  if(source.row===target.row){
    for(const a of source.atoms)atoms.set(a.id,a.id);
    return {atoms,kind:'reference'};
  }
  const info=structureDifference(doc,source.row,doc,target.row);
  if(!info)return {atoms,kind:'missing'};
  const {A,B,map,alternate,bounded,uncertain}=info;
  const left=A.atoms,right=B.atoms,allowed=new Set();
  const same=(a,b)=>b&&a.el===b.el&&a.iso===b.iso;
  for(const [i,a] of left.entries())if(same(a,right[map[i]]))allowed.add(i);
  const cutoff=Math.min(3,Math.min(left.length,right.length));
  const seen=new Set();
  for(const i of allowed)if(!seen.has(i)){
    const connected=[i];seen.add(i);
    for(const s of connected)for(const {to,o} of left[s].nb){
      if(!allowed.has(to)||seen.has(to)||B.table[map[s]][map[to]]!==o)continue;
      seen.add(to);connected.push(to);
    }
    if(connected.length<cutoff||connected.length<.45*Math.min(left.length,right.length))continue;
    for(const s of connected)atoms.set(left[s].id,right[map[s]].id);
  }
  // Distinguish ambiguity at this atom from symmetry elsewhere in the graph.
  const multiple=new Set();
  if(alternate)for(const [i,a] of left.entries()){
    if(info.more||info.alternatives?.some(m=>m[i]!==map[i]))multiple.add(a.id);
  }
  return {atoms,multiple,kind:bounded?'limited':uncertain?'alternate':'proposed'};
}
export function equivalentNucleus(source,target){
  return !!source&&!!target&&source.z===target.z&&source.iso===target.iso;
}
export function assigned(entry,id,key){
  const points=entry.shifts[key].filter(p=>p.ids.includes(id));
  const generic=points.some(p=>p.generic);
  // Compare site centres. Peak rank a / b does not imply a shared pro-R / pro-S assignment.
  const centre=points.length&&!generic?points.reduce((s,p)=>s+p.delta,0)/points.length:null;
  return {points,centre,generic};
}

export function changeRows(entries,relationships,ref,id,user=new Map()){
  const source=entries[ref];
  const refValues=Object.fromEntries(keys.map(k=>[k,assigned(source,id,k).centre]));
  return entries.map((entry,i)=>{
    const relation=relationships[i];
    const override=i!==ref&&user.has(i);
    let current=override?user.get(i):relation?.atoms.get(id);
    const node=entry.byId.get(current);
    if(!equivalentNucleus(source.byId.get(id),node))current=null;
    const kind=current==null?'missing':override?'manual':
      relation.kind==='proposed'&&relation.multiple?.has(id)?'alternate':relation.kind;
    const shifts={};
    for(const k of keys){
      const item=assigned(entry,current,k);
      const delta=Number.isFinite(item.centre)&&Number.isFinite(refValues[k])?item.centre-refValues[k]:null;
      shifts[k]={...item,delta};
    }
    return {i,entry,id:current,kind,number:current==null?null:node.index+1,shifts};
  });
}

export function seriesBounds(entries,k){
  const values=entries.flatMap(e=>e.shifts[k].map(p=>p.delta));
  const low=Math.min(0,...values),high=Math.max(k==='1H'?10:180,...values);
  const pad=(high-low)*.035;
  return [low-pad,high+pad];
}
export function zoomBand(full,current,anchor,factor,k){
  const [lo,hi]=current,total=full[1]-full[0],old=hi-lo;
  const span=Math.max(k==='1H'?.04:.5,Math.min(total,old*factor));
  const left=Math.min(full[1]-span,Math.max(full[0],anchor-(anchor-lo)/old*span));
  return [left,left+span];
}
