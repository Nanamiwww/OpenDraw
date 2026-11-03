import fs from 'node:fs';import {createRuntime} from '../naming-major-acceptance/runtime.mjs';
const R=await createRuntime(),m=JSON.parse(fs.readFileSync(new URL('./naming-supplement-frozen.json',import.meta.url))),rows=[];
for(const x of m.cases.filter(x=>x.split==='dev')){rows.push({...x,en:R.name(x.smiles,'en'),zh:R.name(x.smiles,'zh')});}
fs.writeFileSync(process.argv[2],JSON.stringify({status:'Development observation only',rows},null,2),{flag:'wx'});console.log(rows.map(x=>({id:x.id,en:x.en.ok?x.en.name:x.en.reason,zh:x.zh.ok?x.zh.name:x.zh.reason})));
