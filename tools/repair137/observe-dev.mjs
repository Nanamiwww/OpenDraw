// Development observations only: success is not correctness. Frozen holdout
// rows are deliberately excluded. OPSIN identity and Chinese rule adjudication
// are separate required acceptance steps.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {createRuntime} from '../naming-major-acceptance/runtime.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),R=await createRuntime();
const matrix=JSON.parse(fs.readFileSync(path.join(here,'naming-matrix-frozen.json')));
const rows=[];for(const x of matrix.cases.filter(x=>x.split==='dev')){const en=R.name(x.smiles,'en'),zh=R.name(x.smiles,'zh');rows.push({id:x.id,category:x.category,family:x.family,smiles:x.smiles,expected:x.expected,en,zh});}
fs.writeFileSync(process.argv[2],JSON.stringify({status:'development observations, not normative acceptance',rows},null,2),{flag:'wx'});
const groups={};for(const r of rows){const k=r.id.split('-')[0],g=groups[k]??={rows:0,en:0,zh:0};g.rows++;g.en+=+r.en.ok;g.zh+=+r.zh.ok;}
console.log(JSON.stringify(groups));console.log(JSON.stringify(rows.filter(r=>r.expected==='name'&&(!r.en.ok||!r.zh.ok)).map(r=>({id:r.id,en:r.en.reason,zh:r.zh.reason}))));
