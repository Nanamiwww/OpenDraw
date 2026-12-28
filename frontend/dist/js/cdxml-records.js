// Optional public record fields. Tags are NOT emitted by clipboard, by
// ordinary CDX/CDXML export, or for part of a record. No experimental
// notes or file history are included. Reserved chemistry declarations
// retain their own SDF rules; never accept them from a hidden tag.
import {tr} from './locale-core.js';
import {escapeXml} from './util.js';
import {MAX_FIELDS,recordName,fieldKey,fieldValue} from './model.js';
import {exportRecord} from './identity.js';
import {chemicalField} from './record-declarations.js';
import {cxSmiles} from './cxsmiles.js';

export const RECORD_TAG='/OpenDraw/RecordV1';
const allowed=k=>!chemicalField(k)&&!/^OPENDRAW_/i.test(k.trim());
const LIMIT=60000;
const tagText=v=>JSON.stringify(v).replace(/[^\x20-\x7e]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const sameSet=(a,b)=>a.length===b.size&&a.every(id=>b.has(id));

export function shareableRecords(doc,ids){
  const complete=doc.recordAtomSets(),records=new Map();
  for(const {rec,frags} of doc.recordGroups(ids)){
    const atoms=frags.flat();
    if(rec==null||!complete.has(rec)||!sameSet(atoms,complete.get(rec)))continue;
    if(atoms.some(i=>doc.atoms.get(i).rec!=null&&doc.atoms.get(i).rec!==rec))continue;
    const {name,props}=exportRecord(doc,doc.records.get(rec));
    const fields=props.filter(([k])=>allowed(k));
    if(name||fields.length)records.set(rec,{name,fields,atoms});
  }
  return records;
}

export function recordTags(doc,atomIds,frags,nid){
  const records=shareableRecords(doc,atomIds),tags=new Map(),where=new Map();
  for(const f of frags)for(const i of f)where.set(i,f);
  let seq=0,bytes=0;
  const fail=()=>{throw Error(tr('无法随结构保留这些字段，请改用完整记录 SDF。'));};
  for(const {name,fields,atoms} of records.values()){
    const set=new Set(atoms),parts=[...new Set(atoms.map(i=>where.get(i)))];
    if(parts.some(f=>!f||f.some(i=>!set.has(i))))fail();
    let identity;
    try{identity=cxSmiles(doc,atoms);}catch{fail();}
    const address=++seq;
    for(const [index,f] of parts.entries()){
      const value=tagText([address,index,parts.length,...(index?[]:[identity,name,fields])]);
      if(value.length>LIMIT||(bytes+=value.length)>4000000)fail();
      tags.set(f,'<objecttag id="'+nid()+'" Name="'+RECORD_TAG+'" TagType="String" Visible="no" Persistent="yes" Value="'+escapeXml(value)+'"/>');
    }
  }
  return tags;
}

export function receiveRecords(doc,objects,ctx){
  const groups=new Map(),taken=new Set();
  const lost=()=>ctx.note('recdata');
  for(const [node,ids] of objects){
    const tags=[...node.children].filter(child=>child.localName==='objecttag'&&child.getAttribute('Name')===RECORD_TAG);
    if(!tags.length)continue;
    if(tags.length!==1||!ids.length||ids.some(i=>taken.has(i))){lost();continue;}
    const el=tags[0],raw=el.getAttribute('Value');
    if(!raw||raw.length>LIMIT||el.getAttribute('TagType')!=='String'){lost();continue;}
    let p;
    try{p=JSON.parse(raw);}catch{lost();continue;}
    if(!Array.isArray(p)||!p.slice(0,3).every(Number.isSafeInteger)||p[0]<1||p[0]>8000||
       p[2]<1||p[2]>8000||p[1]<0||p[1]>=p[2]||p.length!==(p[1]?3:6)){lost();continue;}
    for(const i of ids)taken.add(i);
    if(!groups.has(p[0]))groups.set(p[0],[]);
    groups.get(p[0]).push({p,ids});
  }
  for(const entries of groups.values()){
    const part=entries.find(e=>e.p[1]===0);
    if(!part||entries.some(e=>e.p[2]!==entries.length)||new Set(entries.map(e=>e.p[1])).size!==entries.length){lost();continue;}
    const [,,,identity,name,fields]=part.p,ids=entries.flatMap(e=>e.ids);
    if(typeof identity!=='string'||typeof name!=='string'||name!==recordName(name)||!Array.isArray(fields)||fields.length>MAX_FIELDS||
       !fields.every(v=>Array.isArray(v)&&v.length===2&&typeof v[0]==='string'&&typeof v[1]==='string'&&v[0]&&
         v[0]===fieldKey(v[0])&&allowed(v[0])&&v[1]===fieldValue(v[1]))||(!name&&!fields.length)||
       ids.some(i=>!doc.atoms.has(i)||doc.atoms.get(i).rec)){lost();continue;}
    try{
      if(identity!==cxSmiles(doc,ids)){lost();continue;}
    }catch{lost();continue;}
    const rec=doc.addRecord(name,fields);
    if(!rec){lost();continue;}
    for(const id of ids)doc.atoms.get(id).rec=rec.id;
    doc.touch();
  }
}
