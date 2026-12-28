import { docToMolfile } from './io.js';
import { tooLarge } from './rdkit.js';

const pairId=(a,b)=>a<b?a+'-'+b:b+'-'+a;
export function matchSelection(graph,match) {
  if (!match || match.limit) return null;
  // Atoms in an expanded abbreviation all belong to the same visible label.
  let id;
  const owners=graph.atoms.map(a=>id=a.docId??id);
  const bondIds=new Map(graph.bonds.filter(b=>b.docBond!=null).map(b=>[pairId(b.a,b.b),b.docBond]));
  if (match.atoms.some(i=>owners[i]==null)) return null;
  return {atoms:[...new Set(match.atoms.map(i=>owners[i]))],
    bonds:match.edges.map(([i,j])=>bondIds.get(pairId(i,j))).filter(b=>b!=null)};
}

// A live inspector may retain a *finished* descriptor worker between edits.
// Busy, failed and query workers are never pooled. No document or row is
// retained by the slot, which is emptied as soon as its panel closes.
export function descriptorSlot() {
  let idle,expiry;
  function take(){
    clearTimeout(expiry);
    const w=idle;idle=null;return w;
  }
  function clear(){take()?.terminate();}
  function put(worker){
    clear();
    worker.onmessage=worker.onerror=worker.onmessageerror=null;
    idle=worker;
    expiry=setTimeout(clear,30000);
  }
  return {take,put,clear};
}

export function runAnalysis(doc,rows,mode,text,progress,finish,slot=null) {
  let worker, timer, i=-1, current, graph, closed=false;
  const stop=()=>{closed=true;clearTimeout(timer);worker?.terminate();};
  const end=status=>{
    if (closed) return;
    if (status==='ok'&&slot&&mode==='compare'&&worker) {
      slot.put(worker);worker=null;
    }
    stop();finish(status);
  };
  const timeout=ms=>{clearTimeout(timer);timer=setTimeout(()=>end('timeout'),ms);};
  const isSearch=mode!=='compare';
  const next=()=>{
    if (closed) return;
    while (++i<rows.length) {
      current=rows[i];
      if (current.mass && (isSearch || !current.multi)) {
        try {
          const ids=new Set(current.atoms);
          const mol=docToMolfile(doc,ids,{incidentBonds:doc.bondsWithin(ids)});
          if (!mol.graph.warnings.length && !tooLarge(mol.molblock)) {
            graph=mol.graph;
            timeout(5000);
            worker.postMessage({block:mol.molblock});
            return;
          }
        } catch { /* keep composition, leave other cells unavailable */ }
      }
      progress(current,null);
    }
    end('ok');
  };
  try {
    const ready=!isSearch&&slot?.take();
    worker=ready||new Worker(new URL('./analysis-worker.js',import.meta.url));
    worker.onmessage=({data})=>{
      clearTimeout(timer);
      if (closed) return;
      if (data.status && data.status!=='ok') return end(data.status);
      if (isSearch && data.data?.limit) return end('limit');
      if (current) progress(current,isSearch?matchSelection(graph,data.data):data.data);
      next();
    };
    worker.onerror=e=>{e.preventDefault();end('engine');};
    worker.onmessageerror=()=>end('engine');
    if(ready){queueMicrotask(next);return stop;}
    timeout(20000);
    worker.postMessage({mode,text});
  } catch { queueMicrotask(()=>end('engine')); }
  return stop;
}
