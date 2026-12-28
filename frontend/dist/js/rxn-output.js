// File export takes one complete step. The mapping window can instead
// supply its own reviewed roles and current (possibly partial) mapping.
import { tr } from './locale-core.js';
import { docToMolfile } from './io.js';
import { mappingError } from './molfile.js';
import { parseRxn } from './rxn.js';
import { readReaction } from './reaction-source.js';
import { analysisGroups, reactionArrow, reactionDefaults } from './stoichiometry.js';
import { recordSolvate, conflictingSolvateRecord } from './solvate.js';
import { openStereoGroupChecks, stereoGroupNote } from './stereo-export.js';

const scopeError=()=>new Error(tr('请选择一根反应箭头和该步的完整结构，或在反应原子映射窗口指定角色。'));
const limit=()=>new Error(tr('每个 RXN 反应最多 36 个组分，反应物、试剂和产物各最多 2048 个原子。'));

function participants(doc,only){
  const arrow=reactionArrow(doc,only.arrows);
  if(!arrow||only.arrows.size!==1||!only.atoms.size)throw scopeError();
  if(only.atoms.size>6144)throw limit();
  const rows=analysisGroups(doc,only.atoms);
  if(rows.some(r=>r.atoms.some(id=>!only.atoms.has(id)))||rows.reduce((n,r)=>n+r.atoms.length,0)!==only.atoms.size)throw scopeError();
  const {role,source}=reactionDefaults(doc,arrow,rows);
  // Do not silently discard an original map when the user selected only
  // part of it, or assign nearby drawings to an imported step.
  if(arrow.rxn&&!source)throw scopeError();
  if(source){
    const order=new Map(arrow.rxn.flat().map(([id],i)=>[id,i]));
    for(const r of rows)r.atoms.sort((a,b)=>order.get(a)-order.get(b));
    rows.sort((a,b)=>order.get(a.atoms[0])-order.get(b.atoms[0]));
  }
  for(const r of rows){
    r.role=role(r);
    if(r.role==='omit') {
      if(source)throw scopeError();
      const dx=arrow.x2-arrow.x1,dy=arrow.y2-arrow.y1;
      const dist=Math.abs((r.x-arrow.x1)*dy-(r.y-arrow.y1)*dx)/Math.hypot(dx,dy);
      if(!Number.isFinite(dist)||dist>doc.style.bondLength*5)throw scopeError();
      r.role='agent';
    }
  }
  return {rows,numbers:source?.numbers??new Map()};
}

// Use the actual selection and current arrow direction, including steps
// drawn by hand. The file reader checks the serialized roles independently.
export function rxnReference(doc,only){
  const {rows,numbers}=participants(doc,only);
  return ['in','agent','out'].map(role=>rows.filter(row=>row.role===role)
    .flatMap(row=>row.atoms.map(id=>[id,numbers.get(id)??0])));
}

export function scopeRxn(doc,only,version='auto'){
  const {rows,numbers}=participants(doc,only);
  return writeRxn(doc,rows,numbers,version);
}

export function writeRxn(doc,rows,numbers=new Map(),version='auto'){
  const parts=['in','out','agent'].map(role=>rows.filter(r=>r.role===role));
  if(!parts[0].length||!parts[1].length||rows.some(r=>!['in','out','agent','omit'].includes(r.role)))throw scopeError();
  if(parts.flat().length>36||parts.some(part=>part.reduce((n,r)=>n+r.atoms.length,0)>2048))throw limit();
  const ids=new Set(parts.flat().flatMap(r=>r.atoms));
  const lost=openStereoGroupChecks(doc,{atoms:ids},{includeChecked:true});
  if(lost)throw new Error(stereoGroupNote(lost));
  const refs=parts.map(part=>part.flatMap(r=>r.atoms.map(id=>[id,numbers.get(id)??0])));
  if(!readReaction([refs[0],refs[2],refs[1]],doc.atoms)||[...numbers.keys()].some(id=>!ids.has(id)))throw mappingError();
  for(const r of parts.flat()){
    const inside=new Set(r.atoms);
    if(!inside.size||r.atoms.some(id=>doc.neighbors(id).some(({atom})=>!inside.has(atom.id))))throw scopeError();
    if(conflictingSolvateRecord(doc,r.atoms)||r.atoms.some(id=>recordSolvate(doc.records.get(doc.atoms.get(id).rec))))
      throw new Error(tr('RXN 无法保留结晶溶剂比例，请使用 SDF。'));
  }
  const blocks=ver=>parts.map(part=>part.map(r=>{
    const {molblock,graph}=docToMolfile(doc,r.atoms,{version:ver,reactionMap:numbers});
    if(graph.warnings.length)throw new Error(tr('请展开缩写，拆分多组分记录或排除不支持的结构。'));
    return molblock.trimEnd();
  }));
  let mols=blocks(version);
  const v3=version==='V3000'||mols.flat().some(m=>m.split('\n',4)[3].endsWith('V3000'));
  if(v3&&version==='auto'&&mols.flat().some(m=>m.split('\n',4)[3].endsWith('V2000')))mols=blocks('V3000');
  const counts=parts.map(p=>p.length);
  const sizes=counts[2]?counts:counts.slice(0,2);
  const lines=[v3?'$RXN V3000':'$RXN','','  OpenDraw',''];
  if(v3){
    lines.push('M  V30 COUNTS '+sizes.join(' '));
    mols.forEach((group,i)=>{
      if(!group.length)return;
      const tag=['REACTANT','PRODUCT','AGENT'][i];
      lines.push('M  V30 BEGIN '+tag);
      for(const m of group)lines.push(m.split('\n').slice(4,-1).join('\n'));
      lines.push('M  V30 END '+tag);
    });
    lines.push('M  END');
  }else{
    lines.push(sizes.map(n=>String(n).padStart(3)).join(''));
    for(const m of mols.flat())lines.push('$MOL',m);
  }
  const data=lines.join('\n')+'\n';
  // Check the final expanded CTABs, including any explicit H atoms, before
  // offering a save path. Never silently renumber a sparse or partial map.
  const rxn=parseRxn(data);
  for(const [i,group] of [rxn.reactants,rxn.products,rxn.agents].entries()){
    for(const [j,m] of group.entries()){
      const expected=parts[i][j].atoms.map(id=>numbers.get(id)||0).filter(Boolean);
      const actual=m.atoms.map(a=>a.rxnMap).filter(Boolean);
      if(actual.join()!==expected.join())throw mappingError();
    }
  }
  return {data,version:v3?'V3000':'V2000',counts,mapped:numbers.size>0};
}
