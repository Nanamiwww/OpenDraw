import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const S=process.argv[2],out=process.argv[3],rounds=+(process.argv[4]||1);
const {createRuntime,permuteInput}=await import(pathToFileURL(path.join(S,'tools/naming-major-acceptance/runtime.mjs')));
const R=await createRuntime(S), matrix=JSON.parse(fs.readFileSync(path.join(S,'tools/repair135/naming-matrix-frozen.json'),'utf8')).cases;
const adjud=JSON.parse(fs.readFileSync(path.join(S,'tools/repair135/naming-reference-adjudications.json'),'utf8'));
for(const x of adjud.changes){const row=matrix.find(r=>r.id===x.id);row.en=x.acceptedExact.en;row.zh=x.acceptedExact.zh;}matrix.push(...adjud.additionalCases);
const results=[];
for(const row of matrix){let inp;try{inp=R.input(row.smiles);}catch(e){results.push({id:row.id,expected:row.expected,inputError:String(e)});continue;}
 const outputs=[];
 for(const lang of ['en','zh'])for(let n=0;n<rounds;n++){
  const actual=inp.input?R.nameStructure(n?permuteInput(inp.input,0x35ab+n):inp.input,lang):{ok:false,reason:inp.reason,inputGuard:true};
  const status=actual.error?'exception':actual.ok?(row.expected==='name'?(actual.name===row[lang]?'exact':'different-name'):'unexpected-name'):(row.expected==='refuse'?'refused':'unexpected-refusal');
  outputs.push({lang,permutation:n,status,actual});
 }
 results.push({id:row.id,expected:row.expected,reference:{en:row.en,zh:row.zh},outputs});
}
fs.writeFileSync(out,JSON.stringify(results,null,2));const counts={};for(const r of results)for(const o of r.outputs||[])counts[o.status]=(counts[o.status]||0)+1;
console.log(JSON.stringify({counts,inputErrors:results.filter(x=>x.inputError),differences:results.filter(x=>x.outputs?.some(o=>!['exact','refused'].includes(o.status))).map(x=>({id:x.id,results:x.outputs.filter(o=>o.permutation===0).map(o=>({lang:o.lang,status:o.status,...o.actual}))}))},null,2));
