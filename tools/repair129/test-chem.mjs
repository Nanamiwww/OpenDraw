import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {productHashes,sourceChanges} from './source-hashes.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const arg=(name,def)=>{const k=process.argv.indexOf(name);return k<0?def:process.argv[k+1];};
const src=path.resolve(arg('--src',path.join(here,'../..'))), out=arg('--out',null);
const baseline=process.argv.includes('--baseline');
const sourceBefore=productHashes(src);
const cases=JSON.parse(fs.readFileSync(path.join(here,'chem-cases.json'),'utf8'));
const {createRuntime,permuteInput}=await import(pathToFileURL(path.join(src,'tools/naming-major-acceptance/runtime.mjs')));
const {Doc}=await import(pathToFileURL(path.join(src,'frontend/dist/js/model.js')));
const rt=await createRuntime(src),checks=[],names=[];
const check=(id,ok,actual,expected)=>checks.push({id,satisfied:!!ok,actual,expected});
const same=(a,b)=>JSON.stringify([a.ok,a.name,a.reason,a.error])===JSON.stringify([b.ok,b.name,b.reason,b.error]);
function run(id,smiles,expected={}){
 const raw=rt.input(smiles);check(id+'/input',!!raw.input,raw.reason,'valid independent graph');
 if(!raw.input)return;
 const before=JSON.stringify(raw.input),result={en:rt.nameStructure(raw.input,'en'),zh:rt.nameStructure(raw.input,'zh')};
 names.push({id,smiles,canonical:rt.canonical(smiles),...result});
 for(const [lang,value]of Object.entries(expected))check(id+'/'+lang,value===false?!result[lang].ok&&!result[lang].error:result[lang].ok&&result[lang].name===value,result[lang],value);
 for(let seed=1;seed<=16;seed++)for(const lang of ['en','zh']){
  const r=rt.nameStructure(permuteInput(raw.input,seed),lang);check(id+`/permute/${seed}/${lang}`,same(result[lang],r),r,result[lang]);
 }
 check(id+'/immutable',JSON.stringify(raw.input)===before,'original input preserved','original input preserved');
 return result;
}
for(const [id,smiles,en]of cases.isotopeSilicon)run(id,smiles,{en});
for(const [id,smiles,zh]of cases.sulfate)run('sulfate/'+id,smiles,{zh});
for(const [id,a,b]of cases.nitrogenEquivalentGroups){
 check('nn/'+id+'/canonical',rt.canonical(a)===rt.canonical(b),[rt.canonical(a),rt.canonical(b)],'same exact canonical graph');
 const one=run('nn/'+id+'/a',a),two=run('nn/'+id+'/b',b);
 for(const lang of ['en','zh'])check('nn/'+id+'/'+lang+'/same',same(one[lang],two[lang]),[one[lang],two[lang]],'same result for same graph');
}
for(const count of [9,10,11,12,15])for(const el of ['O','N']){
 const atoms=(el+'CC').repeat(count),smi=atoms[0]+'1'+atoms.slice(1)+'1';
 const r=run(`macro/${el}/${count}`,smi,count>10?{en:false,zh:false}:{});
 if(count<=10)for(const lang of ['en','zh'])check(`macro/${el}/${count}/${lang}/normal`,r[lang].ok&&!/undefined|NaN|\[object Object\]/.test(r[lang].name),r[lang],'normal existing supported count');
}
for(const n of [18,19,20,21,22]){
 const r=run(`fusion/${n}`,'c1nccc2c1'+'C'.repeat(n-2)+'2',n>20?{en:false,zh:false}:{});
 if(n<=20)check(`fusion/${n}/en/normal`,r.en.ok&&!r.en.name.includes('undefined'),r.en,'existing supported stem');
}
const mergeCases=[
 ['isotope',{iso:13},{},{iso:13}],['charge',{charge:1},{},{charge:1}],['radical',{rad:1},{},{rad:1}],['hydrogen',{hc:2},{},{hc:2}],['zero-fixed-H',{hc:0},{},{hc:0}],
 ['all',{iso:13,charge:1,rad:1,hc:1},{},{iso:13,charge:1,rad:1,hc:1}],['reverse-isotope',{},{iso:13},{iso:13}],['different-independent',{iso:13},{charge:1},{iso:13,charge:1}],
 ['nitrogen-source',{el:'N'},{},{el:'N'}],['nitrogen-target',{},{el:'N'},{el:'N'}],['both-same',{iso:13,charge:1,hc:2},{iso:13,charge:1,hc:2},{iso:13,charge:1,hc:2}],
 ['isotope-conflict',{iso:13},{iso:14},false],['charge-conflict',{charge:1},{charge:-1},false],['radical-conflict',{rad:1},{rad:2},false],['H-conflict',{hc:1},{hc:2},false],['element-conflict',{el:'N'},{el:'O'},false],['label-conflict',{label:'Me'},{label:'Et'},false],
 ['isotopic-C-into-N',{iso:13},{el:'N'},false],['N-into-isotopic-C',{el:'N'},{iso:13},false],
];
for(const [id,source,target,want]of mergeCases){
 const d=new Doc(),s=d.addAtom(0,0,source),t=d.addAtom(20,0,target),o=d.addAtom(-20,0,{el:'O'});d.addBond(s.id,o.id);
 const snap=()=>JSON.stringify({atoms:[...d.atoms.values()],bonds:[...d.bonds.values()],version:d.version,nextId:d.nextId}),before=snap();
 const result=d.mergeAtom(s.id,t.id),after=d.atoms.get(t.id);
 if(want===false){check(`merge/${id}/rejected`,result?.ok===false&&typeof result.reason==='string',result,'explicit rejection');check(`merge/${id}/unchanged`,snap()===before,JSON.parse(snap()),JSON.parse(before));}
 else{check(`merge/${id}/attributes`,Object.entries(want).every(([k,v])=>after[k]===v),after,want);check(`merge/${id}/connectivity`,!d.atoms.has(s.id)&&d.atoms.size===2&&d.bonds.size===1&&!!d.bondBetween(t.id,o.id),[...d.bonds.values()],'source removed and old bond repointed');}
}
const failures=checks.filter(x=>!x.satisfied);
const sourceAfter=productHashes(src),sourceChanged=sourceChanges(sourceBefore,sourceAfter);
const report={scope:baseline?'Old-product defect reproduction and controls; satisfied is not release PASS':'Actual current model/SMILES-to-document/name regression; no Office/UI operations',source:src,sourceBefore,sourceAfter,sourceChanged,baseline,checks:checks.length,satisfied:checks.length-failures.length,failed:failures.length,failures,names,results:checks};
if(out){fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2));}
console.log(JSON.stringify({scope:report.scope,checks:report.checks,satisfied:report.satisfied,failed:report.failed,failedIDs:failures.map(x=>x.id)},null,2));
if(sourceChanged.length||!baseline&&failures.length)process.exitCode=1;
