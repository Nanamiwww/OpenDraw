// Undo snapshots are exact JSON. Split large drawings near stable object
// identifiers and reuse equal parts. Each snapshot owns all its parts, so
// dropping an old undo branch cannot invalidate another snapshot.
const threshold=128*1024,block=32*1024;
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{ignoreBOM:true});
function independent(s){
  // A retained substring may otherwise retain a multi-megabyte backing
  // string. JSON.stringify escapes lone surrogates; do not split a pair.
  return decoder.decode(encoder.encode(s));
}
export function packHistory(s,previous){
  if(s.length<threshold)return s;
  const parts=[],prev=previous?.parts;
  let start=0;
  const put=end=>{
    while(end-start>block){
      let i=start+block;
      if((s.charCodeAt(i)&0xfc00)===0xdc00)i--;
      add(i);
    }
    if(end>start)add(end);
  };
  const add=end=>{
    const value=s.slice(start,end),old=prev?.[parts.length];
    parts.push(old?.value===value?old:{value:independent(value)});
    start=end;
  };
  // The boundary is only for sharing. Neither JSON syntax nor a particular
  // object order is needed for successful reconstruction.
  const ids=/"id":\d*(?:00|50)\b/g;
  for(let m;(m=ids.exec(s));)if(m.index-start>=2048)put(m.index);
  put(s.length);
  return {parts};
}
export const unpackHistory=s=>typeof s==='string'?s:s.parts.map(p=>p.value).join('');

// Count independent UTF-16 text and use conservative per-reference costs.
// This is a budget for saved snapshots, not a claim about process memory.
export function historyBudget(stack,limit=Infinity){
  const seen=new Set();
  let size=0;
  for(let j=stack.length-1;j>=0;j--){
    const item=stack[j];
    if(typeof item==='string')size+=item.length*2+32;
    else{
      size+=64+item.parts.length*8;
      for(const p of item.parts)if(!seen.has(p)){
        seen.add(p);
        size+=p.value.length*2+48;
      }
    }
    if(size>limit&&j<stack.length-1)return {drop:j+1,size};
  }
  return {drop:0,size};
}
