import { localStore,contentID } from './local-database.js';
import { tr } from './locale-core.js';
import { Doc } from './model.js';
import { parseDrawingText,checkSnapshot } from './native-file.js';
import { newSessionId } from './recovery.js';

const store=localStore('History');
const MAX_SIZE=64*1024*1024;
export const historyGroup=(path,session)=>contentID(path?'path/'+String(path).replace(/\\/g,'/'):'session/'+session);
export function historyPolicy(rows,next){
  const prior=rows.filter(r=>r.group===next.group&&r.auto).sort((a,b)=>b.time-a.time||b.order-a.order);
  if(next.auto&&prior[0]?.hash===next.hash)return null;
  const remove=next.auto?prior.slice(9).map(r=>r.id):[];
  const kept=rows.filter(r=>!remove.includes(r.id));
  if(kept.length>=250||kept.reduce((n,r)=>n+r.bytes,next.bytes)>MAX_SIZE)
    throw Error(tr('本机历史空间不足，请先移除不需要的快照。'));
  return remove;
}
export async function addSnapshot({path,session,name,json,label='',auto=false}){
  checkSnapshot(json);
  const time=Date.now();
  const [hash,group]=await Promise.all([contentID(json),historyGroup(path,session)]);
  const meta={id:newSessionId()+'_'+newSessionId(),time,hash,group,bytes:new Blob([json]).size,
    name:String(name||'').split(/[\\/]/).pop().slice(0,200),label:String(label).trim().slice(0,64),auto};
  return store.mutate((rows,ops)=>{
    meta.order=Math.max(0,...rows.map(r=>r.order||0))+1;
    const remove=historyPolicy(rows,meta);
    if(remove===null)return null;
    for(const id of remove)ops.remove(id);
    ops.put(meta,json);return meta;
  });
}
export async function listSnapshots(){
  const rows=await store.list();
  return rows.sort((a,b)=>b.time-a.time||b.order-a.order);
}
export async function snapshotDoc(id){
  const {meta,value}=await store.get(id);
  if(!meta||typeof value!=='string'||await contentID(value)!==meta.hash)throw Error(tr('备份已损坏，无法打开'));
  return Doc.fromJSON(parseDrawingText(value));
}
export const removeSnapshot=id=>store.mutate((rows,ops)=>{
  if(rows.some(r=>r.id===id))ops.remove(id);
});
