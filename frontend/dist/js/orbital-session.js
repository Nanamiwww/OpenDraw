import {engineDigest,orbitalError,checkedOrbitals,computedData,channelData,frontierTitle,provisionalGeometry} from './orbital-data.js';
import {readCoordinateFile,checkedModel} from './conformer-data.js';
import {xyzData} from './calculation-log.js';
import {tr} from './locale-core.js';
import {compact,decimals,displayNumber} from './display-precision.js';
import {parseCentres} from './quantum-analysis.js';
import {labelWidth,plotName} from './lab-ticks.js';

// Per-dialog LRU, never persisted. Exact coordinates, order, isotopes,
// charge, method, options and the pinned engine all participate in identity.
export function orbitalSession({limit=12,bytes=16*1024*1024,lifetime=15*60*1000,now=Date.now}={}){
  let items=new Map(),size=0;
  // Cancelled batches must not become cache hits in the next run.
  // Values are immutable JSON strings, so copying the LRU only copies
  // references. Resolve a batch in the same turn as the result table.
  let generation=0;
  function begin(){
    const previous=items,oldSize=size,token=++generation;
    items=new Map(items);
    return commit=>{
      if(token!==generation)return;
      generation++;
      if(!commit){items=previous;size=oldSize;}
      purge();
    };
  }
  function remove(key){const v=items.get(key);if(v){items.delete(key);size-=v.bytes;}}
  function purge(){
    const cutoff=now()-lifetime;
    for(const [k,v] of items)if(v.time<=cutoff)remove(k);
    while(size>bytes||items.size>limit)remove(items.keys().next().value);
  }
  const key=(model,job)=>JSON.stringify([engineDigest,300,model.method,model.smiles||'',model.atoms,model.bonds,model.unassigned,!!model.candidate,job]);
  return {
    begin,
    lookup(model,conf,job){
      purge();
      const k=key(model,job),v=items.get(k);
      if(!v)return null;
      items.delete(k);items.set(k,v);
      return {...computedData(model,conf,checkedOrbitals(JSON.parse(v.text),job),job),cached:true};
    },
    accept(model,conf,job,text){
      if(typeof text!=='string'||text.length>4*1024*1024)throw Error(orbitalError('output'));
      const r=checkedOrbitals(JSON.parse(text),job);
      const k=key(model,job),n=2*(k.length+text.length);
      remove(k);if(n<=bytes){items.set(k,{text,bytes:n,time:now()});size+=n;}
      purge();return computedData(model,conf,r,job);
    },
    clear(){generation++;items.clear();size=0;},
    get length(){purge();return items.size;},
  };
}

export function orbitalCoordinates(text,kind){
  if(typeof text!=='string'||text.length>6*1024*1024)throw Error(orbitalError('scope'));
  if(kind==='xyz'){
    const {centres,candidate}=xyzData(text),atoms=centres.map(([el])=>[el,0,0]),xyz=centres.map(r=>r.slice(1));
    return checkedModel({atoms,bonds:[],method:'XYZ',unassigned:0,candidate,conformers:[{xyz}],imported:true});
  }
  if(!['mol','sdf'].includes(kind))throw Error(orbitalError('scope'));
  const all=readCoordinateFile(text,{ensemble:true}),first=all[0];
  const incomplete=all.find(m=>m.missingHs);
  if(incomplete)throw Error(tr('有 {0} 个氢原子缺少坐标。计算前请补全氢原子坐标。',incomplete.missingHs));
  if(!first||first.atoms.length>320||all.length>6||
    all.some(x=>JSON.stringify([x.atoms,x.bonds])!==JSON.stringify([first.atoms,first.bonds])))throw Error(orbitalError('scope'));
  return {...first,method:'SDF',name:'',conformers:all.map(x=>x.conformers[0])};
}
export function choicesForState(model,declared){
  const sites=(model.radicalSites||[]).filter(n=>n>0);
  if(sites.length>1||sites[0]>2||model.imported)return null;
  return declared===null?null:declared??(sites[0]||0)+1;
}
export function resultRows(data,source,medium){
  const {full:r,job,model}=data;
  const atoms=model.atoms,elementSums=Object.create(null);
  for(const [i,[element]] of atoms.entries())elementSums[element]=(elementSums[element]||0)+r.charges[i];
  const geometryKey=JSON.stringify([model.method,job.atoms,r.xyz||null]);
  // A replay's optional source digest is an assertion from the file.
  // It cannot authorize subtraction between otherwise independent geometries.
  const structure=data.replay?'record:'+data.replay.recordSHA256:model.imported?model.sourceDigest:model.smiles;
  const composition=JSON.stringify(atoms.map(a=>a.slice(0,2).join(':')).sort());
  return (r.beta?[channelData(r),channelData(r,'β')]:[r]).map(b=>({
    source:source+(b.channel?' '+b.channel:''),medium,candidate:provisionalGeometry(model),digest:data.replay?.sha256||model?.sourceDigest||'',
    method:r.engine,stage:r.optimized?'Opt':'SP',charge:job.charge,multiplicity:(r.unpaired||0)+1,
    title:frontierTitle(b),homo:b.levels[b.homo],lumo:b.levels[b.homo+1],gap:b.gap,energy:r.energy,
    occupation:b.occupation[b.homo],index:b.homo+1,spin:b.channel||'shared',
    solvent:r.solvent,geometryKey,composition,structure,elementSums,sourceGeometry:model.method,
    startKey:JSON.stringify(job.atoms.map(({el,xyz},i)=>[el,atoms[i][1]||0,...xyz])),
    orderToken:atoms,atomKeys:atoms.map(([el,iso])=>iso?iso+el:el),atomCharges:r.charges,
    engineDigest:r.engineDigest,temperature:r.temperature,fractional:!!b.fractional,
    fractionalCalculation:!!(r.fractional||r.beta?.fractional),
  }));
}
// A completed calculation, including all of its spin channels, is the
// atomic unit of insertion, duplicate suppression and eviction. Publish
// a new array so a previous dialog/export closure cannot see future rows.
export function comparisonHistory(limit=48){
  const groups=new Map();
  const identity=group=>JSON.stringify(group.map(r=>[r.source,r.medium,r.spin,r.stage,r.digest,r.candidate,
    r.multiplicity,r.charge,r.method,r.index,r.homo,r.lumo,r.energy,r.geometryKey,r.engineDigest,
    r.structure,r.solvent,r.temperature,r.fractional,r.fractionalCalculation,r.review]));
  let serial=0,trimmed=0;
  return {
    commit(batch){
      const entries=batch.filter(g=>g.length).map(g=>[identity(g),g]);
      for(const [key,group] of entries){
        if(groups.has(key))continue;
        const calculation=++serial;
        groups.set(key,group.map(row=>({...row,calculation})));
      }
      let count=Array.from(groups.values()).reduce((n,g)=>n+g.length,0);
      while(count>limit&&groups.size){
        const key=groups.keys().next().value;
        count-=groups.get(key).length;groups.delete(key);trimmed++;
      }
      return Array.from(groups.values()).flat();
    },
    get trimmed(){return trimmed;},
    clear(){groups.clear();trimmed=0;},
  };
}
export const comparisonLabel=row=>[row.source,row.candidate&&tr('候选'),row.review?.length&&tr('待核对')].filter(Boolean).join(' · ');
// Only like-for-like electronic results admit a difference. Comparing
// orbital gaps of analogues is useful, but subtracting total energies of
// different molecules is not. Do not match independent logs by formula.
export function eligibleReference(v){
  return !!v&&!v.candidate&&!v.external&&!v.fractional&&!v.fractionalCalculation&&!v.review?.length&&v.engineDigest===engineDigest&&
    v.temperature===300&&!!v.geometryKey&&!!v.sourceGeometry&&['Opt','SP'].includes(v.stage)&&
    Number.isSafeInteger(v.charge)&&Number.isInteger(v.multiplicity)&&typeof v.solvent==='string'&&
    Number.isFinite(v.gap)&&Number.isFinite(v.energy);
}
export function differences(v,ref,element=''){
  const q=v.elementSums?.[element];
  if(!eligibleReference(ref)||!eligibleReference(v)||['method','engineDigest','sourceGeometry','solvent','charge',
    'multiplicity','spin','temperature'].some(k=>v[k]!==ref[k]))return {q};
  const same=v.structure&&v.structure===ref.structure&&v.composition===ref.composition;
  // A fixed point and an optimization can be paired only when every
  // ordered input coordinate is identical. Equal formulae do not suffice.
  const relaxation=v.stage!==ref.stage;
  if(relaxation&&(!same||!ref.startKey||v.startKey!==ref.startKey))return {q};
  const q0=ref.elementSums?.[element];
  return {q,dq:Number.isFinite(q)&&Number.isFinite(q0)?q-q0:null,gap:v.gap-ref.gap,
    energy:same?v.energy-ref.energy:null,matched:true,relaxation};
}

// A local notebook entry contains charge, occupation and ordered centres,
// never a guessed correspondence to an atom in another record. Only pass
// entries matched against the same currently selected notebook structure.
export function archiveRows(r,structure,source,medium,calculation){
  const l=r?.local;
  if(!structure||!l||r.archivedFrom||!r.assignment||r.massReview||!l.source||!l.geometry||
     !l.levels||!l.occupation||!l.charges||!r.frontiers?.length)return [];
  const atoms=r.centres.map(([symbol])=>symbol),elementSums=Object.create(null);
  for(const [i,symbol] of atoms.entries())elementSums[symbol]=(elementSums[symbol]||0)+l.charges[i];
  const common={source,medium,method:r.engine,stage:l.geometry==='opt'?'Opt':'SP',charge:r.charge,
    multiplicity:r.multiplicity,energy:r.energy,solvent:r.solvent,geometryKey:JSON.stringify(r.centres),
    structure,composition:JSON.stringify(atoms.slice().sort()),sourceGeometry:l.source,engineDigest:l.engineDigest,
    startKey:l.geometry==='opt'&&!l.initialXYZ?null:JSON.stringify(r.centres.map(([symbol,...xyz],i)=>
      [symbol,0,...(l.geometry==='opt'?l.initialXYZ[i]:xyz)])),
    temperature:l.temperature,calculation,fractional:false,elementSums,atomKeys:atoms,atomCharges:l.charges,orderToken:r.centres};
  return r.frontiers.map(([index,homo,lumo],i)=>{
    const band=i?l.beta:l,channel=l.beta?i?'β':'α':'';
    return {...common,source:source+(channel?' '+channel:''),spin:channel||'shared',
      title:frontierTitle({unpaired:l.unpaired,channel}),homo,lumo,index,gap:lumo-homo,
      occupation:band.occupation[index-1]};
  }).filter(eligibleReference);
}

// Keep a fragment mapping transient. Only re-use indices when the two
// rows point to the very same ordered atom list from a single source.
// Otherwise the user must supply an ordered correspondence, including
// for symmetry-related centres. Blank rows are not zero-charge fragments.
export function fragmentComparison(row,ref,inputs){
  if(!ref||!inputs||!row.orderToken||!ref.orderToken||!row.atomCharges||!ref.atomCharges||
     !differences(row,ref).matched)return {status:'not comparable'};
  const first=inputs.get(ref.orderToken)||'',current=inputs.get(row.orderToken)||'';
  const same=row.orderToken===ref.orderToken;
  const a=parseCentres(first,ref.atomKeys.length);
  if(!same&&!current.trim())return {status:'not assigned'};
  const b=parseCentres(current,row.atomKeys.length);
  if(!a||!b||a.length!==b.length||!a.every((i,k)=>ref.atomKeys[i]===row.atomKeys[b[k]]))
    return {status:'invalid',invalid:true};
  const total=(indices,values)=>indices.reduce((s,i)=>s+values[i],0);
  const q=total(b,row.atomCharges),q0=total(a,ref.atomCharges);
  if(!Number.isFinite(q)||!Number.isFinite(q0))return {status:'invalid',invalid:true};
  return {q,dq:q-q0,indices:b.map(i=>i+1).join(', '),symbols:b.map(i=>row.atomKeys[i]).join(' '),
    status:row===ref?'reference':same?'same atom list':'user mapping'};
}
function differenceStatus(v,ref,d){
  if(v.external)return 'external';
  if(v.fractional)return 'fractional';
  if(v.fractionalCalculation)return 'fractional in other spin channel';
  if(v.review?.length)return 'review';
  if(!eligibleReference(v))return 'incomplete settings';
  if(!ref)return 'eligible';
  if(v===ref)return 'reference';
  if(d.relaxation)return 'same starting geometry (SP/Opt)';
  return d.matched?d.energy==null?'different or unverified molecule':'matched':'different conditions';
}
export function comparisonText(rows,{ref=null,element='',fragment=null}={}){
  // This is a separate save entry point. Keep provisional coordinates out of
  // numerical exports even when a batch or a spin split produced many rows.
  const visible=rows;
  rows=rows.filter(row=>!row.candidate);
  if(!rows.length)return '';
  if(!rows.includes(ref)||!eligibleReference(ref))ref=null;
  if(fragment&&(!ref||element||rows.some(r=>fragmentComparison(r,ref,fragment).invalid)))return '';
  const heads=['Structure','Method','Geometry','Solvent','Charge','Multiplicity','Spin','Frontier or pair','MO index','Occupation',
    'E(i) (eV)','E(i+1) (eV)','Interval (eV)','Total (Eh)'];
  const withDigest=rows.some(v=>v.digest);
  const withLog=rows.some(v=>v.external);
  if(withLog)heads.push('Source scope','Mass evidence','Orbital table line');
  if(withDigest)heads.push('Source SHA-256');
  const withReview=rows.some(v=>v.review?.length);
  const basics=!ref&&!element;
  if(basics)heads.push('Row','Fractional','Eligibility');
  if(withReview)heads.push('Review');
  if(ref||element)heads.push('Engine SHA-256','Geometry source','T (K)','Fractional','Row','Reference row','Reference','Interval delta (eV)','Total delta (Eh)','Eligibility');
  if(fragment)heads.push('Local atom numbers (1-based)','Atoms in mapping order','Correspondence','Fragment partial charge (e)','Fragment delta (e)');
  if(element)heads.push(element+' partial charge sum (e)',element+' delta (e)');
  const extra=v=>{
    if(!ref&&!element)return [];
    const d=differences(v,ref,element);
    const f=fragment?fragmentComparison(v,ref,fragment):null;
    return [v.engineDigest,v.sourceGeometry,v.temperature,v.fractional,visible.indexOf(v)+1,ref?visible.indexOf(ref)+1:'',ref?.source,d.gap,d.energy,differenceStatus(v,ref,d),
      ...(f?[f.indices,f.symbols,f.status,f.q,f.dq]:[]),...(element?[d.q,d.dq]:[])];
  };
  const cell=x=>Number.isFinite(x)?String(x):String(x??'').replace(/[\r\n\t]/g,' ').replace(/^[=+\-@]/,"'$&");
  return '\uFEFF'+[heads,...rows.map(v=>[v.source,v.method,v.stage,v.medium,v.charge,v.multiplicity,v.spin,
    v.title,v.index,v.occupation,v.homo,v.lumo,v.gap,v.energy,...(withLog?[v.scope??'local',v.massKind,v.levelLine]:[]),
    ...(withDigest?[v.digest]:[]),...(basics?[visible.indexOf(v)+1,v.fractional,differenceStatus(v,null,{})]:[]),
    ...(withReview?[v.review?.join('; ')]:[]),...extra(v)])].map(line=>line.map(cell).join('\t')).join('\r\n')+'\r\n';
}
const chartLimit=12;
function chartStart(rows){
  const n=typeof rows==='number'?rows:rows.length;
  let i=Math.max(0,n-chartLimit);
  if(Array.isArray(rows)&&i&&rows[i].calculation!=null)
    while(i<n&&rows[i].calculation===rows[i-1].calculation)i++;
  return i;
}
export const comparisonRange=rows=>{
  const i=chartStart(rows),n=typeof rows==='number'?rows:rows.length;
  return i?tr('图示第 {0}–{1} 行，共 {2} 行',i+1,n,n):String(n);
};
export const energyDisplay=v=>displayNumber(v&&Math.abs(v)<.005?compact(v,2):decimals(v,2));

export function energyChart(rows){
  // One consistent eV scale. Pair only the levels from the same record.
  const ns='http://www.w3.org/2000/svg',items=rows.slice(chartStart(rows));
  const node=(tag,attrs,label)=>{
    const x=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));
    if(label!=null)x.textContent=label;
    return x;
  };
  const lo=Math.floor(Math.min(...items.map(v=>v.homo)))-.5,hi=Math.ceil(Math.max(...items.map(v=>v.lumo)))+.5;
  // Keep the unit on its own line. Measure the widest tick, not just
  // the highest energy (negative values can occupy more horizontal space).
  const ticks=Array.from({length:5},(_,k)=>lo+(hi-lo)*k/4);
  const tick=v=>displayNumber(v.toFixed(1));
  const left=Math.max(54,Math.ceil(Math.max(...ticks.map(v=>labelWidth(tick(v)))))+18);
  const labels=items.map((v,i)=>[
    energyDisplay(v.lumo),energyDisplay(v.homo),
    ['#'+(rows.length-items.length+i+1),v.spin==='shared'?'':v.spin,
      v.candidate&&tr('候选'),v.review?.length&&tr('待核对')].filter(Boolean).join(' '),
    plotName(v.medium||'',224)
  ]);
  const column=Math.max(118,Math.ceil(Math.max(...labels.flat().map(labelWidth)))+20);
  const width=Math.max(440,left+items.length*column+8),y=v=>34+146*(hi-v)/(hi-lo);
  const svg=node('svg',{viewBox:'0 0 '+width+' 242',width,height:242,role:'img',
    'aria-label':tr('轨道能级')+' / eV · '+comparisonRange(rows)});
  const line=(x1,x2,y,stroke='currentColor',size=1)=>node('line',{x1,x2,y1:y,y2:y,stroke,'stroke-width':size});
  const txt=(x,y,label,anchor='middle')=>node('text',{x,y,'text-anchor':anchor,'font-size':11,fill:'currentColor'},label);
  svg.append(txt(left-7,15,'eV','end'));
  for(const v of ticks)svg.append(txt(left-7,y(v)+4,tick(v),'end'),line(left,width-8,y(v),'var(--rule)'));
  for(const [i,v] of items.entries()){
    const x=left+(width-left-8)*(i+.5)/items.length,top=y(v.lumo),bottom=y(v.homo);
    const [upper,lower,number,medium]=labels[i];
    const group=node('g',{});
    group.append(node('title',{},comparisonLabel(v)+' / '+(v.medium||'—')+' / '+(v.title||'')+' '+v.gap.toFixed(5)+' eV'),
      line(x-28,x+28,top,'#b26740',2.5),line(x-28,x+28,bottom,'#397aa7',2.5),
      txt(x,top-6,upper),txt(x,bottom+16,lower),txt(x,215,number),txt(x,234,medium));
    svg.append(group);
  }
  return svg;
}
