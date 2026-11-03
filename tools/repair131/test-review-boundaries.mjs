import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRuntime, permuteInput } from '../naming-major-acceptance/runtime.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)), args=process.argv.slice(2);
const arg=(key,def)=>args.includes(key)?args[args.indexOf(key)+1]:def;
const root=path.resolve(arg('--source',path.join(here,'../..'))), out=arg('--out','review-boundaries.json');
const mod=f=>import(pathToFileURL(path.join(root,'frontend/dist/js',f)));
const rt=await createRuntime(root), {Doc}=await mod('model.js'), ID=await mod('identity.js'), RDK=await mod('rdkit.js'), RD=RDK.rdkit();
const checks=[], check=(id,actual,expected)=>checks.push({id,actual,expected,ok:JSON.stringify(actual)===JSON.stringify(expected)});
const dir=path.join(here,'fixtures-review'), fixtures=JSON.parse(fs.readFileSync(path.join(dir,'provenance.json')));
for(const row of fixtures.rows){
 const bytes=fs.readFileSync(path.join(dir,row.file));
 if(crypto.createHash('sha256').update(bytes).digest('hex')!==row.sha256)throw Error('Fixture hash mismatch');
 const d=Doc.fromJSON(JSON.parse(bytes)),t=[...d.texts.values()][0],before=JSON.stringify(d.toJSON());
 check(row.file+'/actual130',[t.gen.ver,t.gen.eng],[9,'OpenDraw 1.0.30']);
 check(row.file+'/loaded',ID.nameStale(d,t),row.expectedStale);
 check(row.file+'/read-only',JSON.stringify(d.toJSON()),before);
 RDK.setRDKit(null);try{if(row.expectedStale)check(row.file+'/cold',ID.nameRuleCheckPending(t,d),true);}finally{RDK.setRDKit(RD);}
 check(row.file+'/after-ready',ID.nameStale(d,t),row.expectedStale);
 const normal=d.addText(0,200,t.text);check(row.file+'/ordinary-same-text',ID.nameStale(d,normal),null);
 for(const mismatch of ['engine','revision','text']){
  const c=Doc.fromJSON(JSON.parse(bytes)),label=[...c.texts.values()][0];
  if(mismatch==='engine')label.gen.eng='Other engine';
  if(mismatch==='revision')label.gen.ver=10;
  if(mismatch==='text')label.text+=' edited';
  c.touch();check(row.file+'/'+mismatch,ID.nameStale(c,label),null);
 }
}
const unsupported=['[15NH2]NC(=O)NN','[15NH2]NC(=S)NN','[15NH2]N[13C](=O)NN','[15NH2]NC(=[18O])NN'];
const controls=['NNC(=O)NN','NNC(=S)NN','NN[13C](=O)NN','C[15NH2]','[15NH2]NC(N)=O'];
const outputs=[];
for(const smi of [...unsupported,...controls]){
 const input=rt.input(smi).input;if(!input)throw Error('bad fixture');
 for(const lang of ['en','zh']){
  const initial=rt.nameStructure(input,lang);check(smi+'/'+lang+'/support',initial.ok,!unsupported.includes(smi));
  for(let seed=1;seed<=64;seed++){
   const result=rt.nameStructure(permuteInput(input,seed),lang);
   check(smi+'/'+lang+'/'+seed,result.ok?result.name:result.reason,initial.ok?initial.name:initial.reason);
  }
  outputs.push({smi,lang,result:initial});
 }
}
const failed=checks.filter(x=>!x.ok);
fs.writeFileSync(out,JSON.stringify({scope:'Independent review regressions: authentic130 wrong and correct same-text files, provenance/manual controls, four N15 boundaries and positive isotope controls. No Office or PIN certification.',fixtures:fixtures.rows.length,checks:checks.length,failed,outputs,results:checks},null,2),{flag:'wx'});
console.log(JSON.stringify({fixtures:fixtures.rows.length,checks:checks.length,failed:failed.length}));if(failed.length)process.exitCode=1;
