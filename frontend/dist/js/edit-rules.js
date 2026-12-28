// Plain document references, never executable callbacks or cached geometry.
// Old readers must reject a protected file rather than losing its locks.
export const MAX_RULE_REFS=100000;
const kinds=['atoms','bonds','arrows','texts','graphics'];
const valid=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
function refs(doc,v,strict){
  if(!v||typeof v!=='object'||Array.isArray(v))return null;
  const out={};
  for(const kind of Object.keys(v)){
    const a=v[kind];
    if(!kinds.includes(kind)||!Array.isArray(a)||a.length>MAX_RULE_REFS)return null;
    const ids=[...new Set(a)].filter(id=>Number.isSafeInteger(id)&&id>0&&doc[kind].has(id));
    if(strict&&ids.length!==a.length)return null;
    if(ids.length)out[kind]=ids;
  }
  return Object.keys(out).length?out:null;
}
export function editRules(doc,raw,strict=false){
  if(raw==null)return null;
  const r={};
  const invalid=()=>{if(strict)throw Error('OpenDraw.Document (editRules)');return null;};
  if(typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['locks','pins','route'].includes(k)))return invalid();
  if(raw.locks){
    const v=refs(doc,raw.locks,strict);
    if(v)r.locks=v;else if(strict)return invalid();
  }
  if(raw.pins){
    const ids=refs(doc,{atoms:raw.pins},strict)?.atoms;
    if(ids)r.pins=ids;else if(strict)return invalid();
  }
  if(raw.route){
    const {scope,gap,length,width,wrap,align,fill,fold,parallel,compact}=raw.route;
    const next=refs(doc,scope,strict);
    if(!next?.arrows||!next.atoms||next.arrows.length>96||next.atoms.length>5000||
      !valid(gap,1,500)||length!==null&&!valid(length,1,1e6)||width!==null&&!valid(width,1,1e6)||
      !['start','end','snake','keep'].includes(wrap)||!['left','center','justify'].includes(align)||
      !['stack','axis','row'].includes(parallel)||![fill,fold,compact].every(x=>typeof x==='boolean')){
      if(strict)return invalid();
    }else r.route={scope:next,gap,length,width,wrap,align,fill,fold,parallel,compact,
      ...(raw.route.ringAxis===true?{ringAxis:true}:{})};
  }
  if(strict&&(!Object.keys(r).length||!sameEditValue(r,raw)))return invalid();
  return Object.keys(r).length?r:null;
}
export function sameEditValue(a,b){
  return a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
    Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&sameEditValue(a[k],b[k]));
}
export function referenceList(scope){
  return Object.fromEntries(kinds.filter(k=>scope[k]?.size||scope[k]?.length).map(k=>[k,[...scope[k]]]));
}
export const referenceSets=refs=>Object.fromEntries(kinds.map(k=>[k,new Set(refs?.[k])]));
export function lockChanged(doc,before,locks){
  if(!locks)return false;
  const saved=(kind,item)=>JSON.parse(JSON.stringify(doc.snapshotItem(kind,item)));
  if(locks.atoms?.length){
    const ids=new Set(locks.atoms),old=new Map((before.bonds||[]).filter(b=>ids.has(b.a)||ids.has(b.b)).map(b=>[b.id,b]));
    for(const b of doc.bonds.values())if(ids.has(b.a)||ids.has(b.b)){
      if(!sameEditValue(old.get(b.id),saved('bonds',b)))return true;
      old.delete(b.id);
    }
    if(old.size)return true;
  }
  for(const k of kinds){
    if(!locks[k]?.length)continue;
    const old=new Map((before[k]||[]).map(r=>[r.id,r]));
    for(const id of locks[k]){
      const obj=doc[k].get(id);
      // Match the actual snapshot representation. Runtime-only undefined
      // properties must not make an unrelated edit look like a move.
      if(!obj||!sameEditValue(old.get(id),saved(k,obj)))return true;
    }
  }
  return false;
}
