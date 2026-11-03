import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {createRuntime} from '../naming-major-acceptance/runtime.mjs';
const [source,inventory,out]=process.argv.slice(2);if(fs.existsSync(out))throw Error('preserve evidence');
const inv=JSON.parse(fs.readFileSync(inventory)),checked=[];for(const [f,v]of Object.entries(inv))if(f.startsWith('frontend/dist/')||['go.mod','go.sum'].includes(f)){
 const actual=crypto.createHash('sha256').update(fs.readFileSync(path.join(source,f))).digest('hex');if(actual!==v.sha256)throw Error('baseline drift '+f);checked.push(f);
}
const R=await createRuntime(source),rows=[];for(const f of ['naming-matrix-frozen.json','naming-supplement-frozen.json'])for(const x of JSON.parse(fs.readFileSync(new URL(f,import.meta.url))).cases){rows.push({id:x.id,smiles:x.smiles,en:R.name(x.smiles,'en'),zh:R.name(x.smiles,'zh')});}
fs.writeFileSync(out,JSON.stringify({source,checked,rows},null,2),{flag:'wx'});console.log(JSON.stringify({rows:rows.length,en:rows.filter(x=>x.en.ok).length,zh:rows.filter(x=>x.zh.ok).length,zinc:rows.find(x=>x.id==='BOUND-20')}));
