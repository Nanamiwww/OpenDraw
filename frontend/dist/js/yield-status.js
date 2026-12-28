// A link is an audit trail for the visible yield, never a second copy
// of the balance or an instruction to overwrite editable text.
import { tr } from './locale-core.js';
import {percentage,boundedYieldLabel} from './display-precision.js';
import { readParts } from './condition-parts.js';
import { analysisGroups, worksheetConflict, reactionDefaults, material, evaluate, displayFormula, MAX_COMPONENTS } from './stoichiometry.js';
import { documentMeasurements } from './worksheet-data.js';

export function readYieldLinks(doc,input){
  const result=[],seen=new Set();
  if(!Array.isArray(input))return result;
  for(const r of input.slice(0,512)){
    if(!r||!Number.isSafeInteger(r.id)||!Number.isSafeInteger(r.step)||seen.has(r.id))continue;
    const t=doc.texts.get(r.id);
    if(!doc.arrows.has(r.step)||t?.arrowAnchor?.id!==r.step||
       typeof r.value!=='string'||(!boundedYieldLabel(r.value)&&!/^(?:100|[0-9]{1,2})\.\d%$/.test(r.value))||
       readParts(t)?.yield!==r.value||!Array.isArray(r.ids)||!r.ids.length||r.ids.length>4096||
       r.ids.some(id=>!Number.isSafeInteger(id)||id<=0)||new Set(r.ids).size!==r.ids.length)continue;
    seen.add(r.id);
    result.push({id:r.id,step:r.step,value:r.value,ids:r.ids.slice().sort((a,b)=>a-b)});
  }
  return result;
}

// One complete, balanced saved step and one measured product are required.
// Keep the identity of the product as well as its rounded display value.
export function savedYield(doc,arrow,snapshot,all){
  if(!doc.measurements.size||!arrow)return null;
  const stored=[...doc.measurements.values()].filter(r=>r.step===arrow.id&&r.role!=='omit');
  if(!stored.length||stored.length>MAX_COMPONENTS)return null;
  const saved=(snapshot??documentMeasurements(doc)).filter(r=>r.step===arrow.id&&r.role!=='omit');
  if(saved.length!==stored.length||saved.reduce((s,r)=>s+r.ids.length,0)>4096)return null;
  const cols=new Map(saved.map(r=>[r.ids.join(','),r]));
  all??=analysisGroups(doc);
  if(worksheetConflict(doc,arrow,saved,arrow.rxn&&reactionDefaults(doc,arrow,all).source))return null;
  const chosen=new Set(saved.flatMap(r=>r.ids));
  const groups=all.filter(row=>row.atoms.some(id=>chosen.has(id)));
  if(groups.length!==saved.length)return null;
  const rows=[];
  for(const row of groups){
    const r=cols.get([...row.atoms].sort((a,b)=>a-b).join(','));
    if(!r)return null;
    rows.push({...r,...material(doc,row)});
  }
  const result=evaluate(rows);
  if(result.state!=='ok')return null;
  const products=rows.filter(r=>Number.isFinite(result.byRow.get(r)?.yield));
  if(products.length!==1)return null;
  const r=products[0],value=result.byRow.get(r).yield;
  if(!Number.isFinite(value)||value<0||value>100+1e-8)return null;
  return {formula:displayFormula(r.formula),value:percentage(value)+'%',ids:r.ids.slice()};
}

export const yieldMessage=(link,current)=>{
  if(!link)return '';
  if(!current||link.ids.join(',')!==current.ids.join(','))
    return tr('收率来源已变化，请核对计量表和产物。');
  return current.value===link.value?'':tr('图中收率为 {0}，计量表为 {1}。',link.value,current.value);
};
export function yieldAlerts(doc,only){
  if(!doc.yieldLinks?.length)return [];
  const saved=documentMeasurements(doc),alerts=[],byStep=new Map();
  let all;
  for(const link of readYieldLinks(doc,doc.yieldLinks)){
    if(only&&!only.has(link.id))continue;
    if(!byStep.has(link.step)){
      if(saved.length)all??=analysisGroups(doc);
      byStep.set(link.step,byStep.size>=64?null:savedYield(doc,doc.arrows.get(link.step),saved,all));
    }
    const label=yieldMessage(link,byStep.get(link.step));
    if(label)alerts.push({label,refs:['r'+link.step,'t'+link.id]});
  }
  return alerts;
}
