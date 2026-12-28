import {aqueousFeatures} from './aqueous-features.js';

export const propertyFields=[['acidPka','pKₐ (HA)',1],['basePka','pKₐ (BH⁺)',1],['logS','log S',1]];
export const aqueousSource='OpenDraw AQ1';
const keys={acid:'acidPka',base:'basePka',logS:'logS'};
let pending;
export async function loadAqueous(read){
  if(pending)return pending;
  pending=(async()=>{
    let bytes;
    if(read)bytes=await read();
    else {
      const r=await fetch(new URL('../models/aqueous.json.gz',import.meta.url));
      if(!r.ok)throw Error();
      bytes=new Uint8Array(await r.arrayBuffer());
    }
    if(bytes[0]===31&&bytes[1]===139)
      bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const data=JSON.parse(new TextDecoder().decode(bytes));
    if(data.version!==1||Object.keys(keys).some(k=>!data.models?.[k]?.trees?.length||
      data.models[k].width!==1865||!(data.models[k].interval>0)))throw Error();
    return data.models;
  })().catch(e=>{pending=null;throw e;});
  return pending;
}
export function estimateWater(model,features){
  const results={};
  if(!model||!features)return results;
  const {vector,sites,heavy,logP}=features;
  for(const [task,key] of Object.entries(keys)){
    const {width,domain,trees,models,offsets,interval}=model[task];
    if(vector.length!==width)throw Error();
    if(heavy<domain.n[0]||heavy>domain.n[1]||logP<domain.lp[0]||logP>domain.lp[1])continue;
    const kinds=new Set((sites[task]||[]).map(x=>x.kind)),kind=[...kinds][0]||'';
    if(domain.families&&(kinds.size!==1||!domain.families.includes(kind)))continue;
    if(!Number.isFinite(offsets[kind]))continue;
    let sum=0;
    for(let node of trees){
      while(Array.isArray(node)){
        node=Math.fround(vector[node[0]])<=node[1]?node[2]:node[3];
      }
      sum+=node;
    }
    const value=offsets[kind]+sum/models;
    if(Number.isFinite(value))results[key]={value,lower:value-interval,upper:value+interval,
      kind,sites:sites[task]?.length||0};
  }
  return results;
}
export const aqueousEstimates=(mol,model,desc)=>model?estimateWater(model,aqueousFeatures(mol,desc)):{};
export function propertyValues(mol,model,desc){
  const result=aqueousEstimates(mol,model,desc);
  return Object.fromEntries(propertyFields.map(([k])=>[k,result[k]?.value??null]));
}
