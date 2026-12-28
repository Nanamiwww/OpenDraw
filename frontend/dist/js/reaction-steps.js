import {tr} from './locale-core.js';
import {analysisGroups,reactionDefaults,worksheetConflict} from './stoichiometry.js';
import { matchesSourceRoles } from './reaction-source.js';

export function stepParticipants(doc,step,all=null){
  const rows=step.work?.filter(r=>['in','out'].includes(r.role))||[];
  const arrow=doc.arrows.get(step.id);
  const invalid=()=>{throw Error(tr('请核对计量表'));};
  if(!arrow||!rows.some(r=>r.role==='out')||!rows.some(r=>r.role==='in'))invalid();
  const numbers=new Map();
  if(arrow.rxn){
    const groups=all||analysisGroups(doc);
    const {source}=reactionDefaults(doc,arrow,groups);
    if(!matchesSourceRoles(source,rows))invalid();
    for(const [g,role] of source.roles)if(role==='agent')rows.push({...g,role});
    for(const [id,n] of source.numbers)numbers.set(id,n);
    const order=new Map(arrow.rxn.flat().map(([id],i)=>[id,i]));
    return {rows:rows.map(r=>({...r,atoms:[...r.atoms].sort((a,b)=>order.get(a)-order.get(b))}))
      .sort((a,b)=>order.get(a.atoms[0])-order.get(b.atoms[0])),numbers};
  }
  if(worksheetConflict(doc,arrow,rows))invalid();
  return {rows,numbers};
}
