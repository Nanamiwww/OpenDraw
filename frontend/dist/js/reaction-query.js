import {reactionEquation} from './reaction-catalog.js';
import {displayFormula} from './stoichiometry.js';
import {tr} from './locale-core.js';

// Restrict roles before matching. Within a step use the best Tanimoto
// score on that side, never the sum over repeated participants.
export function librarySearch(entries,role,mode,raw,complete,fail){
  const q=raw.trim(),pick=r=>r.items.filter(v=>role==='all'||v.role===role);
  const candidates=entries.filter(r=>pick(r).length);
  if(mode==='text'||!q){
    const key=q.toLowerCase();
    const hit=s=>s.toLowerCase().includes(key);
    complete(candidates.filter(r=>!q||[r.title,r.above,r.below,r.yieldText,
      ...(role==='all'?[reactionEquation(r),reactionEquation(r,true)]:[])].some(hit)||
      pick(r).some(p=>[p.formula,displayFormula(p.formula),p.smiles,p.mapped].some(hit))).map(meta=>({meta})));
    return ()=>{};
  }
  const words=[...new Set(candidates.flatMap(r=>pick(r).map(v=>v.smiles).filter(Boolean)))];
  if(!words.length){complete([]);return ()=>{};}
  let timer,worker,closed=false,i=0;
  const stop=()=>{closed=true;clearTimeout(timer);worker?.terminate();};
  const error=message=>{if(!closed){stop();fail(message);}};
  const timeout=()=>error(tr('检索未完成，请缩小范围重试。'));
  const scores=new Map();
  try{
    worker=new Worker(new URL('./library-worker.js',import.meta.url));
    const run=()=>worker.postMessage({query:q,mode,smiles:words.slice(i,i+4000)});
    worker.onerror=e=>{e.preventDefault();timeout();};
    worker.onmessageerror=timeout;
    worker.onmessage=({data})=>{
      if(closed)return;
      if(data.error)return error(tr('无法识别检索式，请检查后重试。'));
      if(data.skipped)return timeout();
      for(const [j,score] of data.result)scores.set(words[i+j],score);
      if((i+=4000)<words.length)return run();
      stop();
      const result=[];
      for(const meta of candidates){
        const score=Math.max(...pick(meta).map(m=>scores.get(m.smiles)??-1));
        if(score>=0)result.push({meta,score:mode==='similar'?score:null});
      }
      if(mode==='similar')result.sort((a,b)=>b.score-a.score);
      complete(result);
    };
    timer=setTimeout(timeout,20000);run();
  }catch{timeout();}
  return stop;
}
