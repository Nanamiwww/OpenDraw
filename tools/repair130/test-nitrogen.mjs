import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createRuntime,permuteInput} from '../naming-major-acceptance/runtime.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const args=process.argv.slice(2),arg=k=>args[args.indexOf(k)+1];
const out=path.resolve(arg('--out'));
if(fs.existsSync(out))throw Error('Existing output protected');
fs.mkdirSync(out,{recursive:true});
const rt=await createRuntime(root),rows=[],failures=[];
const fragments=['C','CC','C(=O)C','C(=O)N','C(=O)O','C(=O)OC','C(=S)N','C(=S)C','C(=N)C','C(=N)N','C(=N)OC','C#N'];
const samples=new Set(['N=CNNC(C)=O','N=C(NN)N','N=C(NN)NN','N=C(N(N)C(C)=O)N','N=C(NN)NNC(C)=O','N=C(N(N)C(C)=O)C','N=C(N(N)C(N)=O)N','NNC(=O)NN','NNC(=S)NN']);
for(const a of fragments)for(const b of fragments){samples.add('N('+a+')N'+b);samples.add('N(N'+a+')(C)'+b);}
const controls=['CC(=N)NNC(=O)O','CC(=N)NNC(=O)OC','CC(=N)N(C)NC(=O)O','CC(=N)NN(C)C(=O)O','CC(=N)N(C)NC(=O)OC','CC(=N)NN(C)C(=O)OC','NNC(=O)O','NNC(=O)OC','OC=O','COC=O','N(C(=N)C)NC#N','N(C#N)NC(=N)C'];
for(const s of controls)samples.add(s);
let comparisons=0,reasonOnly=0;
for(const smiles of samples){
  const prepared=rt.input(smiles);if(!prepared.input)throw Error(prepared.reason);
  const result=Object.fromEntries(['en','zh'].map(l=>[l,rt.nameStructure(prepared.input,l)]));
  for(let seed=1;seed<=24;seed++)for(const lang of ['en','zh']){
    const r=rt.nameStructure(permuteInput(prepared.input,seed),lang),base=result[lang];comparisons++;
    if(r.error||base.error||r.ok!==base.ok||(r.ok&&r.name!==base.name))failures.push({smiles,seed,lang,base,result:r});
    else if(!r.ok&&r.reason!==base.reason)reasonOnly++;
  }
  if(controls.includes(smiles)&&(!result.en.ok||!result.zh.ok))failures.push({smiles,issue:'Required repaired/control structure refused',result});
  rows.push({smiles,canonical:rt.canonical(smiles),result});
}
const named=rows.filter(r=>r.result.en.ok),names=path.join(out,'actual.names.txt'),parsed=path.join(out,'actual.smiles.txt');
fs.writeFileSync(names,named.map(r=>r.result.en.name).join('\n')+'\n');
let oracle={executed:false};
if(args.includes('--java')&&args.includes('--opsin')){
  const p=spawnSync(arg('--java'),['-Xmx256m','-Dfile.encoding=UTF-8','-jar',arg('--opsin'),'-n','-o','smi',names,parsed],{encoding:'utf8',windowsHide:true,timeout:60000});
  fs.writeFileSync(path.join(out,'opsin.stderr.txt'),p.stderr||'');
  if(p.status!==0)throw Error(p.error?.message||p.stderr);
  const smi=fs.readFileSync(parsed,'utf8').trimEnd().split(/\r?\n/);
  const checks=named.map((r,i)=>{const parsedSmiles=smi[i]?.split('\t')[0]||'';let canonical;try{canonical=rt.canonical(parsedSmiles);}catch{}return{smiles:r.smiles,name:r.result.en.name,canonical:r.canonical,parsedSmiles,parsedCanonical:canonical,status:!canonical?'unparsed':canonical===r.canonical?'exact':'graph-difference'};});
  oracle={executed:true,total:checks.length,exact:checks.filter(r=>r.status==='exact').length,rows:checks};
  failures.push(...checks.filter(r=>r.status!=='exact'));
}
const report={scope:'Cross-functional nitrogen chains, actual names, graph permutations. Refusal wording differences separated; OPSIN is graph correspondence, not PIN/Chinese certification.',inputs:rows.length,comparisons,reasonOnly,oracle,failures,rows};
fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({inputs:rows.length,comparisons,reasonOnly,oracleExecuted:oracle.executed,oracleTotal:oracle.total,oracleExact:oracle.exact,failures:failures.length}));
if(failures.length||!oracle.executed)process.exitCode=1;
