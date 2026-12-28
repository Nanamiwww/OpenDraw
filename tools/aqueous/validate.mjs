import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRuntime} from '../naming-major-acceptance/runtime.mjs';
import {rdkit} from '../../frontend/dist/js/rdkit.js';
import {aqueousEstimates,loadAqueous} from '../../frontend/dist/js/aqueous.js';

const dir=process.argv[2],sha=b=>createHash('sha256').update(b).digest('hex');
await createRuntime();
const rd=rdkit();
const bytes=fs.readFileSync(process.argv[3]||new URL('../../frontend/dist/models/aqueous.json.gz',import.meta.url));
const model=await loadAqueous(()=>bytes);
const names={acid:'acidPka',base:'basePka',logS:'logS'};
const result={sha256:sha(bytes)},seen=new Map();
for(const split of ['fit','calibration','holdout']){
  const source=fs.readFileSync(path.join(dir,split+'.json'));
  const rows=JSON.parse(source);
  const stat={sha256:sha(source),structures:rows.length,scaffolds:new Set(rows.map(r=>r[1])).size};
  const tasks=Object.fromEntries(Object.keys(names).map(key=>[key,{total:0,error:[],inside:0}]));
  for(const [s,scaffold,truth] of rows){
    if(seen.has(scaffold))assert.equal(seen.get(scaffold),split);
    seen.set(scaffold,split);
    if(split==='fit')continue;
    let mol,est;
    try{mol=rd.get_mol(s);est=aqueousEstimates(mol,model);}finally{mol?.delete();}
    for(const [task,v] of Object.entries(truth)){
      const a=tasks[task],q=est[names[task]];
      a.total++;
      if(!q)continue;
      a.error.push(Math.abs(q.value-v));
      if(q.lower<=v&&v<=q.upper)a.inside++;
    }
  }
  if(split!=='fit')for(const [task,item] of Object.entries(tasks)){
    const {total,error,inside}=item,n=error.length;
    const mean=f=>error.reduce((sum,x)=>sum+f(x),0)/n;
    const q90=error.sort((a,b)=>a-b)[Math.min(n,Math.ceil(.9*(n+1)))-1];
    if(split==='calibration'){
      assert.equal(n,model[task].ncal);
      assert.ok(Math.abs(q90-model[task].interval)<.0001,task+' calibration mismatch');
    }
    stat[task]={total,n,mae:mean(x=>x),rmse:Math.sqrt(mean(x=>x*x)),q90,
      halfWidth:model[task].interval,inside,coverage:inside/n};
  }
  result[split]=stat;
}
console.log(JSON.stringify(result,null,2));
