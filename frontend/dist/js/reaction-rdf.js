// MDL RDfile. Each $RFMT owns a complete RXN (including catalysts
// and its own mapping numbers). Shared intermediates are copied once per
// participating step. No experiment fields are included on output.
import {tr} from './locale-core.js';
import {Doc} from './model.js';
import {parseRxn} from './rxn.js';
import {writeRxn} from './rxn-output.js';
import {readReaction} from './reaction-source.js';
import {reactionRecordsDrawing} from './reaction-input.js';
import {analysisGroups} from './stoichiometry.js';
import {routeReview} from './route-review.js';
import {stepParticipants} from './reaction-steps.js';

const bad=()=>new Error(tr('请使用仅含反应记录的 MDL RDfile。'));
const incomplete=()=>new Error(tr('请选取完整步骤并核对计量表或导入的反应角色。'));
const large=()=>new Error(tr('反应集过大，请分批处理。'));
export const isRdfile=s=>/^\uFEFF?\$RDFILE +1 *\r?\n\$DATM\b/.test(s);
export function readRdfile(text,style,source='RDF'){
  if(typeof text!=='string'||text.length>16*1024*1024)throw large();
  const lines=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
  if(!/^\$RDFILE +1 *$/.test(lines[0])||!/^\$DATM(?: |$)/.test(lines[1]))throw bad();
  const reactions=[];
  let pos=2,fields=false,total=0;
  while(pos<lines.length){
    const line=lines[pos++];
    if(!line.trim())continue;
    if(!/^\$RFMT(?:\s+\$(?:RIREG|REREG)\s+[^$]+)*\s*$/.test(line))throw bad();
    if(!/^\$RXN\b/.test(lines[pos]))throw bad();
    const at=pos++;
    while(pos<lines.length&&!/^\$(?:RFMT|MFMT|DTYPE|RDFILE)\b/.test(lines[pos]))pos++;
    const r=parseRxn(lines.slice(at,pos).join('\n'));
    total+=[...r.reactants,...r.products,...r.agents].reduce((n,m)=>n+m.atoms.length,0);
    if(total>6144||reactions.length>=96)throw large();
    reactions.push(r);
    // Data fields are not participants. Never treat a nested molecule or
    // reaction in a property as another top-level step.
    while(/^\$DTYPE\b/.test(lines[pos])){
      fields=true;pos++;
      if(!/^\$DATUM(?: |$)/.test(lines[pos++]))throw bad();
      while(pos<lines.length&&!/^\$/.test(lines[pos]))pos++;
    }
  }
  if(!reactions.length)throw bad();
  const scene=reactionRecordsDrawing(reactions,style,source);
  if(fields)scene.notes=[...(scene.notes||[]),tr('已读取反应步骤，未导入 RDfile 附加字段。')];
  return scene;
}

export function rdSteps(doc,only){
  if(!only.atoms.size||!only.arrows.size)throw incomplete();
  if(only.atoms.size>6144||only.arrows.size>96)throw large();
  const review=routeReview(doc,null,{details:true});
  const steps=review.steps.filter(step=>only.arrows.has(step.id));
  if(steps.length!==only.arrows.size)throw incomplete();
  const used=new Set(),items=[],groups=analysisGroups(doc);
  let total=0;
  for(const step of steps){
    if(step.guessed||!step.work)throw incomplete();
    const {rows,numbers}=stepParticipants(doc,step,groups);
    const refs=['in','agent','out'].map(k=>rows.filter(r=>r.role===k).flatMap(r=>r.atoms.map(id=>[id,numbers.get(id)||0])));
    const rxn=readReaction(refs,doc.atoms);
    if(!rxn)throw incomplete();
    const ids=rxn.flat().map(([id])=>id);
    if(ids.some(id=>!only.atoms.has(id)))throw incomplete();
    total+=ids.length;
    if(total>6144)throw large();
    for(const id of ids)used.add(id);
    items.push({id:step.id,rows,numbers,rxn,ids});
  }
  if(used.size!==only.atoms.size)throw incomplete();
  return items;
}

// Build the reference from original atoms without going through the RXN
// writer. Each independent record needs independent atom and arrow IDs.
export function rdReference(doc,steps){
  const reference=new Doc();reference.style={...doc.style};
  for(const step of steps){
    const f=doc.extract({atoms:step.ids,arrows:[step.id]});
    f.texts=[];f.graphics=[];f.arrows[0].rxn=step.rxn;
    reference.insertFragment(f,0,0,{keepSourceStyle:true});
  }
  return reference;
}
export function writeRdfile(doc,only,version='auto'){
  const steps=rdSteps(doc,only);
  const d=new Date(),pad=n=>String(n).padStart(2,'0');
  const date=[d.getUTCMonth()+1,d.getUTCDate(),d.getUTCFullYear()%100].map(pad).join('/')+' '+[d.getUTCHours(),d.getUTCMinutes()].map(pad).join(':');
  const parts=['$RDFILE 1\n$DATM    '+date+'\n'];
  for(const step of steps)parts.push('$RFMT\n',writeRxn(doc,step.rows,step.numbers,version).data);
  return {data:parts.join(''),steps:steps.length};
}
