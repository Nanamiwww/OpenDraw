import fs from 'node:fs';import path from 'node:path';import {fileURLToPath}from'node:url';import{createRequire}from'node:module';import{spawnSync}from'node:child_process';
import{createRuntime,permuteInput}from'../naming-major-acceptance/runtime.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),S=path.resolve(here,'../..'),a=process.argv.slice(2),arg=(k,d)=>a.includes(k)?a[a.indexOf(k)+1]:d;
const out=path.resolve(arg('--out','naming135-results.json')),java=arg('--java'),opsin=arg('--opsin');if(fs.existsSync(out)||!java||!opsin)throw Error('Need fresh --out and explicit --java --opsin');
const reference=JSON.parse(fs.readFileSync(arg('--reference',path.join(here,'naming-reference-current.json')),'utf8')),rows=reference.cases,R=await createRuntime(S);
const RD=await createRequire(import.meta.url)(path.join(S,'frontend/dist/lib/RDKit_minimal.js'))({locateFile:()=>path.join(S,'frontend/dist/lib/RDKit_minimal.wasm')});
const parserLimits=JSON.parse(fs.readFileSync(path.join(here,'opsin-limitations.json'),'utf8')).cases,oracleLimitations=[];
const checks=[],calls=[],permutations=[],guards=[],check=(id,ok,detail)=>checks.push({id,ok,...(detail?{detail}:{})});
export function classify(result,row,lang){
 if(!result||typeof result.ok!=='boolean')return'missing';if(result.cancelled)return'cancelled';if(result.timeout||/超时|时间预算/.test(result.reason||''))return'timeout';if(result.error)return'exception';
 if(result.ok)return row.expected==='name'?(result.name===row[lang]?'exact':'wrong-name'):'unexpected-name';
 return row.expected==='refuse'&&new RegExp(row.reasonRegex).test(result.reason||'')?'refused':'unexpected-refusal';
}
const shuffle=(array,seed)=>{let s=seed>>>0;const x=[...array];for(let i=x.length-1;i;i--){s=(Math.imul(s,1664525)+1013904223)>>>0;const j=s%(i+1);[x[i],x[j]]=[x[j],x[i]];}return x;};
function permuteV3(text,seed){let lines=text.split(/\r?\n/);for(const block of['ATOM','BOND']){const start=lines.indexOf('M  V30 BEGIN '+block),end=lines.indexOf('M  V30 END '+block);if(start<0||end<0)throw Error('Missing V3000 block');lines.splice(start+1,end-start-1,...shuffle(lines.slice(start+1,end),seed));}return lines.join('\n');}
const unique=new Set();let permutationsCount=0;
for(const row of rows){
 const canon=R.canonical(row.smiles);check(row.id+'/unique',!unique.has(canon));unique.add(canon);
 let prepared;try{prepared=R.input(row.smiles);}catch(e){check(row.id+'/prepare',false,String(e));continue;}
 let guardMol;if(row.inputGuard){const m=RD.get_mol(row.smiles);guardMol=m.get_v3Kmolblock();m.delete();}
 check(row.id+'/prepare',row.inputGuard?!prepared.input:!!prepared.input,prepared.reason);
 for(const lang of['en','zh']){
  const first=prepared.input?R.nameStructure(prepared.input,lang):{ok:false,reason:prepared.reason,inputGuard:true};
  calls.push({id:row.id,lang,smiles:row.smiles,expected:row[lang]||row.reasonRegex,result:first,status:classify(first,row,lang)});
  check(row.id+'/'+lang+'/reference',['exact','refused'].includes(classify(first,row,lang)),{expected:row[lang]||row.reasonRegex,result:first});
  for(let seed=1;seed<=32;seed++){
   let result;
   if(guardMol){const text=permuteV3(guardMol,seed);const imported=R.inputDocument({format:'mol',text});result=imported.input?R.nameStructure(imported.input,lang):{ok:false,reason:imported.reason,inputGuard:true};if(lang==='en')guards.push({id:row.id,seed,text,importEvidence:imported.importEvidence});}
   else result=R.nameStructure(permuteInput(prepared.input,0x3500+seed),lang);
   permutationsCount++;const status=classify(result,row,lang),stable=result.ok===first.ok&&(result.ok?result.name===first.name:new RegExp(row.reasonRegex||'^$').test(result.reason||''));
   check(row.id+'/'+lang+'/shuffle'+seed,['exact','refused'].includes(status)&&stable,{status,result});permutations.push({id:row.id,lang,seed,status,result});
  }
  if(first.ok)check(row.id+'/'+lang+'/quiet',Array.isArray(first.notes)&&first.notes.length===0);
 }
}
// The classifier must not promote errors, budget exhaustion, cancellation,
// missing output or an unrelated refusal to a successful negative result.
const neg=rows.find(x=>x.id==='N-unbalanced'),pos=rows.find(x=>x.expected==='name');
for(const [label,result,expected]of[['missing',null,'missing'],['exception',{ok:false,error:true,reason:'各组分的电荷之和不为零'},'exception'],['timeout',{ok:false,timeout:true,reason:'各组分的电荷之和不为零'},'timeout'],['cancelled',{ok:false,cancelled:true},'cancelled'],['unrelated',{ok:false,reason:'陌生功能暂不支持'},'unexpected-refusal']])check('classifier/'+label,classify(result,neg,'en')===expected);
for(const [label,name]of[['prime-loss',pos.en.replaceAll('′','')],['label-loss',pos.en.replace('hydroxy','')],['bracket-loss',pos.en.replaceAll('[','').replaceAll(']','')]])check('classifier/'+label,classify({ok:true,name},pos,'en')==='wrong-name');
const get=id=>rows.find(x=>x.id===id),bad=[
 {id:'dropped-hydroxy',name:get('B-thio-lactone-base').en,smiles:get('B-thio-lactone-diOH').smiles},
 {id:'lost-S-element',name:get('B-connection-isomer-base').en,smiles:get('B-thio-lactone-base').smiles},
 {id:'lost-N-element',name:get('B-thio-lactone-base').en,smiles:get('B-iso-lactam-base').smiles},
 {id:'13C-moved',name:get('B-thio-lactone-13C').en.replace('3-¹³C','5-¹³C'),smiles:get('B-thio-lactone-13C').smiles},
 {id:'prime-locant-lost',name:get('A-mono-hydroxy-ion').en.replace('3′-olate','3-olate'),smiles:get('A-mono-hydroxy-ion').smiles},
 {id:'counterion-lost',name:get('A-mono-hydroxy-ion').en,smiles:get('A-mono-hydroxy-Na').smiles},
 {id:'counterion-changed',name:get('A-mono-hydroxy-K').en,smiles:get('A-mono-hydroxy-Na').smiles},
 {id:'charge-lost',name:get('A-mono-hydroxy-ion').en.replace('olate','ol'),smiles:get('A-mono-hydroxy-ion').smiles},
 {id:'acid-O-isotope-role',name:get('C-acid-O18-hydroxy').en,smiles:get('C-acid-O18-carbonyl').smiles},
 {id:'phosphate-cation',name:'sodium dimethyl phosphate',smiles:get('C-phosphate-repeat').smiles},
];
const all=[...calls.filter(x=>x.lang==='en'&&x.result.ok).map(x=>({id:x.id,name:x.result.name,smiles:x.smiles,expectedSame:true})),...bad.map(x=>({...x,expectedSame:false}))];
fs.writeFileSync(out+'.names',all.map(x=>x.name).join('\n')+'\n',{flag:'wx'});const parsed=out+'.opsin.smi';
const proc=spawnSync(java,['-jar',opsin,'-osmi',out+'.names',parsed],{encoding:'utf8',timeout:120000,windowsHide:true});fs.writeFileSync(out+'.opsin.log',(proc.stdout||'')+(proc.stderr||''));check('opsin/exited',proc.status===0,proc.error?.message);
const lines=fs.existsSync(parsed)?fs.readFileSync(parsed,'utf8').split(/\r?\n/):[],reverse=all.map((x,i)=>{let status,canonical=null,error=null;try{if(!lines[i])status='parser-refusal';else{canonical=R.canonical(lines[i]);status=canonical===R.canonical(x.smiles)?'same-graph':'different-graph';}}catch(e){status='invalid-parse';error=String(e);}const limit=parserLimits.find(l=>l.id===x.id),knownLimit=!!limit&&x.expectedSame&&limit.name===x.name&&limit.smiles===x.smiles&&limit.status===status&&limit.parsed===lines[i];if(knownLimit)oracleLimitations.push({id:x.id,status,parsed:lines[i],basis:limit.basis,reverseConfirmed:false});check((knownLimit?'opsin-known-limitation/':'opsin/')+x.id,knownLimit||(x.expectedSame?status==='same-graph':['different-graph','parser-refusal'].includes(status)),{status,error,reverseConfirmed:status==='same-graph'});return{...x,parsed:lines[i],canonical,status,error};});
check('opsin/explicit-limitation-count',oracleLimitations.length===parserLimits.length);
const result={oracleLimitations,reverseConfirmed:reverse.filter(x=>x.expectedSame&&x.status==='same-graph').length,structures:rows.length,scope:'84 independently frozen graph references plus five explicitly adjudicated historical Chinese targets. Exact text checks, explicit rule-derived alternatives, no prime/bracket normalization. Two document guards are permuted at the V3000 atom/bond-record level.',positive:rows.filter(x=>x.expected==='name').length,negative:rows.filter(x=>x.expected==='refuse').length,permutationsCount,calls,permutations,guards,reverse,checks,failed:checks.filter(x=>!x.ok)};
fs.writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({structures:result.structures,permutationsCount,reverse:reverse.length,reverseConfirmed:result.reverseConfirmed,oracleLimitations:oracleLimitations.length,checks:checks.length,failed:result.failed.length,firstFailures:result.failed.slice(0,10)},null,2));if(result.failed.length)process.exitCode=1;
