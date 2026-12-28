// Offline evaluation of preselected literature structures. The input file
// has no OpenDraw names. Each output is exclusive; never overwrite a first run.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createRuntime,permuteInput} from '../naming-major-acceptance/runtime.mjs';
const [sample,file,location,jar]=process.argv.slice(2),root=path.resolve(location||'.');
assert(sample&&file&&!fs.existsSync(file),'Specify a sample JSON and a new result filename');
const lib=key=>import(pathToFileURL(path.join(root,'frontend/dist/js',key+'.js')));
const rt=await createRuntime(root);
const {namePreparedStructure}=await lib('naming');
const {readName}=await lib('opsin');
const read=async f=>new Uint8Array(fs.readFileSync(path.join(root,'frontend/dist/lib/opsin',f)));
const records=JSON.parse(fs.readFileSync(sample,'utf8'));
const results=[],english=[];
for(const {id,smiles} of records){
  const row={id,smiles};results.push(row);
  try{
    const p=rt.input(smiles);
    if(!p.input){row.missing=p.reason;continue;}
    for(const lang of ['zh','en']){
      const r=namePreparedStructure(p,lang);
      if(!r.ok){
        row[lang+'Reason']=r.reason;
        if(r.error)row.bug=true;
        continue;
      }
      row[lang]=r.name;
      if(lang==='en')english.push(row);
      const rev=await readName(r.name,read);
      if(rev.smiles)row[lang+'Reverse']=rev.smiles;
      if(rev.ambiguous)row[lang+'Ambiguous']=true;
    }
    const test={...p,input:permuteInput(p.input,20261222)};
    for(const lang of ['zh','en']){
      const r=namePreparedStructure(test,lang);
      if((r.name||null)!==(row[lang]||null))row[lang+'Permutation']=r.name||'-';
    }
  }catch(e){row.failure=String(e.message).slice(0,160);}
}
if(jar&&english.length){
  const child=spawnSync('java',['-Dfile.encoding=UTF-8','-jar',jar,'-o','smi'],{
    input:english.map(row=>row.en).join('\n')+'\n',encoding:'utf8',maxBuffer:64*1024*1024});
  assert.equal(child.status,0,child.stderr?.slice(-500));
  const lines=child.stdout.replace(/\r/g,'').split('\n');
  assert.equal(lines.length,english.length+1);
  english.forEach((row,i)=>{row.external=lines[i];});
}
fs.writeFileSync(file,JSON.stringify(results,null,1)+'\n',{flag:'wx'});
console.log({count:results.length,named:results.filter(x=>x.zh&&x.en).length,
  exceptions:results.filter(x=>x.failure||x.bug).length,
  permutations:results.filter(x=>x.zhPermutation||x.enPermutation).length});
