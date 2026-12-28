import {tr} from './locale-core.js';
import {conditionKeys,readParts} from './condition-parts.js';
import {layoutText} from './caption-layout.js';
import {replaceTextRuns} from './text-runs.js';

export const sides=['above','below'];
export const rows=()=>({
  reagent:[tr('试剂'),'NaBH4'],catalyst:[tr('催化剂'),'Pd/C'],
  solvent:[tr('溶剂'),'EtOH'],temperature:[tr('温度')+' (°C)','25'],
  time:[tr('时间')+' (h)','2'],yield:[tr('收率')+' (%)','85']
});
const unit={temperature:' °C',time:' h',yield:'%'};
export const withUnit=(key,raw)=>{
  const v=raw.trim();
  return unit[key]&&/^[+\-−]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(v)?v+unit[key]:v;
};
const widthOf=(doc,t,text)=>{
  const g=layoutText(doc,{...t,x:0,y:0,text,maxWidth:undefined,rotation:0,runs:undefined});
  return g.box.x2-g.box.x1;
};
// Align by field rather than treating all edits as one large replacement.
// A time or yield can carry a style even if both surrounding fields change.
// Work backwards so the saved offsets of earlier fields remain valid.
function adjustRuns(t,text,side,chunks){
  if(!t?.runs?.length)return [];
  if(t.text===text)return t.runs;
  const prev=readParts(t)||{note:t.text},old=[];
  let pos=0;
  for(const key of conditionKeys(side)){
    const value=prev[key]||'';
    const sep=value&&pos?(t.text[pos]==='\n'?'\n':', '):'';
    old.push(sep,value);
    pos+=sep.length+value.length;
  }
  let raw=t.text,runs=t.runs;
  for(let i=old.length-1;i>=0;i--){
    const a=old[i],b=chunks[i];
    pos-=a.length;
    if(a===b)continue;
    let begin=0,n=Math.min(a.length,b.length),suffix=0;
    while(begin<n&&a[begin]===b[begin])begin++;
    while(suffix<n-begin&&a[a.length-1-suffix]===b[b.length-1-suffix])suffix++;
    const start=pos+begin,end=pos+a.length-suffix,insert=b.slice(begin,b.length-suffix);
    runs=replaceTextRuns(raw,runs,start,end,insert);
    raw=raw.slice(0,start)+insert+raw.slice(end);
  }
  return runs;
}

// Insert real line breaks between fields only. A single chemical formula,
// stereochemical label or user-entered note is never cut to force a fit.
export function format(doc,arrow,side,fields,old,wrap){
  const target=Math.max(36,Math.hypot(arrow.x2-arrow.x1,arrow.y2-arrow.y1));
  const sizes=[],chunks=[],before=readParts(old);
  let text='',line='';
  for(const key of conditionKeys(side)){
    const raw=fields[key]||'';
    const value=raw===before?.[key]?raw:key==='note'?(raw.trim()?raw:''):withUnit(key,raw);
    sizes.push(value.length);
    if(!value){chunks.push('','');continue;}
    const br=key==='note'||(wrap&&line&&widthOf(doc,old||arrow,line+', '+value)>target);
    const sep=text?(br?'\n':', '):'';
    chunks.push(sep,value);
    line=br?value:line+sep+value;
    text+=sep+value;
  }
  const runs=adjustRuns(old,text,side,chunks);
  return {text,runs,parts:sizes.slice(0,-1).some(Boolean)?sizes:null};
}
export function apply(doc,arrow,old,values){
  applyConditions(doc,[{arrow,old,values}]);
}
export function applyConditions(doc,plans){
  const create=[];
  for(const {arrow,old,values} of plans)for(const side of sides){
    const prev=old[side],v=values[side];
    if(!v)continue;
    if(!v.text.trim()){
      if(prev){doc.texts.delete(prev.id);doc.arrowCaptions.delete(prev.id);}
      continue;
    }
    if(!prev){
      const props={align:'center',arrowAnchor:{id:arrow.id,side}};
      if(arrow.sid!=null)props.sid=arrow.sid;
      if(v.runs.length)props.runs=v.runs;
      if(v.parts)props.parts=v.parts;
      create.push({x:0,y:0,text:v.text,props});
      continue;
    }
    prev.text=v.text;
    if(v.runs.length)prev.runs=v.runs;else delete prev.runs;
    if(v.parts)prev.parts=v.parts;else delete prev.parts;
  }
  if(create.length)doc.addTexts(create);else doc.touchGeometry();
}
