import fs from 'node:fs';import {createRuntime,permuteInput} from '../naming-major-acceptance/runtime.mjs';
import {rdkit} from '../../frontend/dist/js/rdkit.js';import {classify} from './classifier.mjs';
const [split,out]=process.argv.slice(2);if(!['dev','holdout','all'].includes(split)||!out||fs.existsSync(out))throw Error('Fresh output and explicit split required');
const R=await createRuntime(),changes=JSON.parse(fs.readFileSync(new URL('reference-corrections.json',import.meta.url))).changes,cases=['naming-matrix-frozen.json','naming-supplement-frozen.json'].flatMap(f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url))).cases).map(x=>({...x,...changes.find(y=>y.id===x.id)})).filter(x=>split==='all'||x.split===split),rows=[],failures=[];let calls=0;
function shuffledV3(text,seed){let state=seed,ls=text.split(/\r?\n/);for(const block of ['ATOM','BOND']){const b=ls.indexOf('M  V30 BEGIN '+block),e=ls.indexOf('M  V30 END '+block),xs=ls.slice(b+1,e);for(let i=xs.length-1;i;i--){state=(Math.imul(state,1664525)+1013904223)>>>0;const j=state%(i+1);[xs[i],xs[j]]=[xs[j],xs[i]];}ls.splice(b+1,e-b-1,...xs);}return ls.join('\n');}
for(const x of cases){
 const ir=R.input(x.smiles);if(!ir.input){
  const result={ok:false,reason:ir.reason},m=rdkit().get_mol(x.smiles),text=m.get_v3Kmolblock();m.delete();
  for(let seed=1;seed<=32;seed++)for(const lang of ['en','zh']){const g=R.inputDocument({format:'mol',text:shuffledV3(text,seed)}),r=g.input?R.nameStructure(g.input,lang):{ok:false,reason:g.reason};calls++;if(classify(r,x)!=='expected-refusal')failures.push({id:x.id,lang,seed,base:r,changes:[],stage:'input guard permutation'});}
  rows.push({id:x.id,smiles:x.smiles,expected:x.expected,en:result,zh:result,inputGuard:true,permutations:32});
  if(classify(result,x)!=='expected-refusal')failures.push({id:x.id,base:result,changes:[],stage:'unexpected input guard'});continue;
 }
 const results={};for(const lang of ['en','zh']){
  const base=R.nameStructure(ir.input,lang),changes=[];
  for(let seed=1;seed<=32;seed++){
   const got=R.nameStructure(permuteInput(ir.input,seed*2141),lang);calls++;
   if(!['named','expected-refusal'].includes(classify(got,x,base.name)))changes.push({seed,got});
  }
  if(changes.length||!['named','expected-refusal'].includes(classify(base,x)))failures.push({id:x.id,lang,expected:x.expected,base,changes});
  results[lang]=base;
 }
 rows.push({id:x.id,category:x.category,family:x.family,smiles:x.smiles,expected:x.expected,...results});
}
const negative={id:'BOUND-1',expected:'refuse'};for(const [kind,r]of [['missing',null],['exception',{ok:false,error:true,reason:'各组分的电荷之和不为零，无法作为一个盐命名'}],['cancelled',{ok:false,cancelled:true}],['timeout-or-retry',{ok:false,timeout:true}],['unexpected-refusal',{ok:false,reason:'陌生规则不支持'}]])if(classify(r,negative)!==kind)failures.push({id:'classifier/'+kind,base:r,changes:[]});
fs.writeFileSync(out,JSON.stringify({split,unique:cases.length,permutations:32,calls,failures,rows},null,2),{flag:'wx'});console.log(JSON.stringify({unique:cases.length,calls,failures:failures.map(f=>({id:f.id,lang:f.lang,base:f.base,changes:f.changes.slice(0,1)}))}));process.exitCode=failures.length?1:0;
