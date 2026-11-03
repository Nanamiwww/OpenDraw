import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';import {createRuntime} from '../naming-major-acceptance/runtime.mjs';
const [input,java,jar]=process.argv.slice(2),R=await createRuntime(),d=JSON.parse(fs.readFileSync(input));
const rows=d.rows.filter(x=>x.en.ok);const base=input+'.reverse';
fs.writeFileSync(base+'.names',rows.map(x=>x.en.name).join('\n')+'\n',{flag:'wx'});
const p=spawnSync(java,['-jar',jar,'-osmi',base+'.names',base+'.smi'],{encoding:'utf8',windowsHide:true,timeout:120000});
fs.writeFileSync(base+'.log',(p.stdout||'')+(p.stderr||''));if(p.status!==0)throw Error('OPSIN process failed '+p.status);
const lines=fs.readFileSync(base+'.smi','utf8').split(/\r?\n/),out=rows.map((x,i)=>{let canonical=null,status;try{canonical=lines[i]?R.canonical(lines[i]):null;status=!canonical?'parser-refusal':canonical===R.canonical(x.smiles)?'same-graph':'different-graph';}catch(e){status='parser-invalid-graph';}return{id:x.id,name:x.en.name,zh:x.zh.name,input:x.smiles,parsed:lines[i],canonical,status};});
fs.writeFileSync(base+'.json',JSON.stringify({status:'English graph identity only; neither PIN nor Chinese verification',rows:out},null,2),{flag:'wx'});
console.log(JSON.stringify({counts:out.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{}),issues:out.filter(x=>x.status!=='same-graph')}));
