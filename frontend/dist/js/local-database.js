// IndexedDB is private to the local application profile. Payloads stay in a
// second object store, so listing versions never decodes whole drawings.
import { tr } from './locale-core.js';

const openDatabases=new Map();
function database(name){
  if(!globalThis.indexedDB)throw Error(tr('本机存储不可用。'));
  if(!openDatabases.has(name)){
    const task=new Promise((resolve,reject)=>{
      const request=indexedDB.open('OpenDraw.'+name,1);
      let blocked=false;
      request.onupgradeneeded=()=>{
        for(const key of ['index','data'])request.result.createObjectStore(key);
      };
      request.onsuccess=()=>{
        const db=request.result;
        if(blocked){db.close();return;}
        db.onversionchange=()=>{db.close();openDatabases.delete(name);};
        db.onclose=()=>openDatabases.delete(name);
        resolve(db);
      };
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>{blocked=true;reject(Error(tr('请关闭其他窗口后重试。')));};
    });
    openDatabases.set(name,task);
    task.catch(()=>openDatabases.delete(name));
  }
  return openDatabases.get(name);
}
export async function contentID(text){
  if(!globalThis.crypto?.subtle)throw Error(tr('请在桌面版或 HTTPS、本机地址中使用本机存储。'));
  const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('');
}
export function localStore(name){
  const run=async(mode,work)=>{
    const db=await database(name);
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['index','data'],mode);
      let output,error;
      tx.oncomplete=()=>error?reject(error):resolve(output);
      tx.onabort=()=>reject(error||tx.error||Error(tr('本机存储不可用。')));
      const guard=fn=>e=>{
        try{output=fn(e?.target?.result);}catch(err){
          error??=err;
          // A request may already have aborted the transaction. Preserve the
          // first error and let onabort deliver it instead of throwing twice.
          try{tx.abort();}catch(abortError){
            if(abortError.name!=='InvalidStateError')reject(err);
          }
        }
      };
      guard(()=>work(tx.objectStore('index'),tx.objectStore('data'),guard))();
    });
  };
  return {
    list:()=>run('readonly',(index,_,guard)=>{index.getAll().onsuccess=guard(rows=>rows);}),
    get:id=>run('readonly',(index,data,guard)=>{
      const m=index.get(id);
      data.get(id).onsuccess=guard(value=>({meta:m.result,value}));
    }),
    mutate:(fn,verify=[])=>run('readwrite',(index,data,guard)=>{
      // Read the expected payloads *inside* this transaction, ahead of
      // the index read. A stale cross-window migration must roll back.
      for(const [id,check] of verify)data.get(id).onsuccess=guard(check);
      index.getAll().onsuccess=guard(rows=>fn(rows,{
        put(meta,value){index.put(meta,meta.id);data.put(value,meta.id);},
        remove(id){index.delete(id);data.delete(id);},
      }));
    }),
  };
}
