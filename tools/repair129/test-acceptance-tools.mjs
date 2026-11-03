import fs from'node:fs';import path from'node:path';import{fileURLToPath,pathToFileURL}from'node:url';import{spawnSync}from'node:child_process';
const here=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),opt=(k,d)=>args.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)||d;
const src=path.resolve(opt('source',path.join(here,'../..'))),workspace=path.resolve(src,'../../../..'),out=path.resolve(opt('out',''));
if(!opt('out','')||fs.existsSync(out))throw Error('Provide a new --out directory');fs.mkdirSync(out,{recursive:true});
const mod=f=>import(pathToFileURL(path.join(src,'tools',f)).href),{makeClassifier}=await mod('naming-acceptance/classify.mjs'),{assessLanguage}=await mod('naming-major-acceptance/contract.mjs');
const classify=makeClassifier({judgements:{entries:[],errata:[]},opsin:{methane:'C'},sameStructure:(a,b)=>a===b});
const rows=[],check=(id,ok,details={})=>rows.push({id,pass:!!ok,...details});
const boundary={id:'boundary',smiles:'[Fe]',expect:'refuse',en:null,zh:null},positive={id:'positive',smiles:'C',expect:'name',en:'methane',zh:'甲烷'};
const inputs=[
 ['normal-refusal',{ok:false,reason:'Unsupported Fe'},'complete'],
 ['exception',{ok:false,error:true,reason:'synthetic exception'},'program-error'],
 ['timeout',{ok:false,timeout:true,reason:'timeout'},'interrupted'],
 ['timedOut',{ok:false,timedOut:true,reason:'timeout'},'interrupted'],
 ['cancelled',{ok:false,cancelled:true,reason:'cancelled'},'interrupted'],
 ['stopped',{ok:false,stopped:true,reason:'cancelled'},'interrupted'],
 ['aborted',{ok:false,aborted:true,reason:'aborted'},'interrupted'],
 ['status-cancel',{ok:false,status:'cancelled',reason:'cancelled'},'interrupted'],
 ['missing-reason',{ok:false},'missing-result'],['empty-reason',{ok:false,reason:''},'missing-result'],
 ['missing-ok',{reason:'unknown'},'missing-result'],['non-boolean',{ok:0,reason:'unknown'},'missing-result'],
 ['missing-result',null,'missing-result'],['success-no-name',{ok:true},'missing-result'],
 ['normal-name',{ok:true,name:'methane'},'complete'],
];
for(const [label,result,state]of inputs)for(const lang of['en','zh'])for(const entry of[boundary,positive]){
 let actual,error=null;try{actual=classify(entry,lang,result);}catch(e){error=e.message;}
 const expected=state==='program-error'?'error':state==='complete'?null:state;
 const good=state==='complete'?actual?.status===(label==='normal-refusal'?(entry.expect==='refuse'?'refused-ok':'refused'):(entry.expect==='refuse'?'wrong':lang==='en'?'match':'unconfirmed')):actual?.status===expected;
 check('TEST-28-02/'+label+'/'+lang+'/'+entry.expect,good,{expectedState:state,actual,error});
 const plan={languagePlan:{[lang]:{role:entry.expect==='refuse'?'reject':'target',expectedStatus:entry.expect==='refuse'?'refuse':'name',baselineStatus:'refused',normativeExpected:{name:lang==='en'?'methane':'甲烷',reviewState:'verified'}}}};
 const modern=assessLanguage(plan,lang,result);
 check('TEST-28-02/shared/'+label+'/'+lang+'/'+entry.expect,state==='complete'||modern.status===state,{actual:modern});
}
for(const [expected,got,shouldMatch]of[
 ['甲酚','甲醇',false],['4-甲基苯酚','4-甲基苯醇',false],
 ['(1M)-联苯','联苯',false],['二(十二基)磷烷','二十二基磷烷',false],
 ['二(十二基)硅烷','二十二基硅烷',false],['甲烷','甲烷',true],
 ['苄基氯','苯甲基氯',true],['丁烷-2-胺','丁-2-胺',true],
]){const a=classify({...positive,zh:expected},'zh',{ok:true,name:got,units:0});check('TEST-28-03/'+expected+'/'+got,['match','variant'].includes(a.status)===shouldMatch,{actual:a});}
const sourced=makeClassifier({judgements:{entries:[],errata:[]},opsin:{},sameStructure:()=>false});
check('TEST-28-03/explicit-sourced-alternative',sourced({...positive,zh:'原先特定写法',zh_alt:[{name:'有独立依据的特定变体',basis:'fixture-specific explicit alternative; not a global rewrite'}]},'zh',{ok:true,name:'有独立依据的特定变体'}).status==='match');
let selector=null;try{selector=(await mod('naming-major-acceptance/opsin-input.mjs')).selectOpsinEntries;}catch{}
const expected={name:'ethanimidamide',reviewState:'verified',sourceRefs:['IUPAC/CCS-existing-amidine-oracle']};
const unified=name=>({rows:[{id:'adapter-amidine',smiles:'CC(=N)N',split:'dev',languagePlan:{en:{normativeExpected:expected}},baseline:{en:{ok:false,reason:'old unsupported'}},languages:{en:{executed:true,result:{ok:true,name}}}}]});
for(const [label,input,accepted]of[
 ['unified',unified('ethanimidamide'),true],
 ['missing-actual',{rows:[{id:'missing',smiles:'CC',languages:{en:{executed:true}}}]},false],
 ['unknown-shape',{rows:[{id:'unknown',smiles:'CC',arbitraryName:'ethane'}]},false],
 ['missing-structure',{rows:[{id:'missing-graph',languagePlan:{en:{normativeExpected:expected}}}]},false],
 ['interrupted',unified('ethanimidamide'),false],
 ['sealed',{rows:[{...unified('ethanimidamide').rows[0],split:'holdout'}]},false],
]){
 if(label==='interrupted')input.rows[0].languages.en.result={ok:false,timeout:true,reason:'timeout'};
 let got=null,error=null;try{if(!selector)throw Error('missing new schema selector');got=selector(input);}catch(e){error=e.message;}
 check('TEST-28-01/schema/'+label,accepted?!!got:!!error,{selection:got?.counts,error});
}
const java=path.join(workspace,'work/toolchain/opsin-2.9.0/jre/jdk-17.0.20.1+1-jre/bin/java.exe'),jar=path.join(workspace,'work/toolchain/opsin-2.9.0/opsin-cli-2.9.0-jar-with-dependencies.jar');
for(const [label,name,shouldFail]of[['actual-correct','ethanimidamide',false],['actual-deliberately-wrong','ethane',true]]){
 const input=path.join(out,label+'.input.json'),prefix=path.join(out,label);fs.writeFileSync(input,JSON.stringify(unified(name),null,2));
 const run=spawnSync(process.execPath,[path.join(src,'tools/naming-major-acceptance/opsin-offline.mjs'),input,prefix,'--java='+java,'--jar='+jar],{windowsHide:true,encoding:'utf8',timeout:120000,maxBuffer:4*1024*1024});
 fs.writeFileSync(prefix+'.adapter-stdout.txt',run.stdout||'');fs.writeFileSync(prefix+'.adapter-stderr.txt',run.stderr||'');
 const result=fs.existsSync(prefix+'.json')?JSON.parse(fs.readFileSync(prefix+'.json','utf8')):null,candidate=result?.results.filter(r=>r.kind==='candidate-output')||[];
 check('TEST-28-01/actual-offline/'+label,!run.error&&run.status===(shouldFail?1:0)&&candidate.length===1&&candidate[0].name===name&&candidate[0].status===(shouldFail?'graph-difference':'exact-graph'),{exitCode:run.status,candidate,selection:result?.inputSelection?.counts,error:run.error?.message});
}
if(selector){const selected=selector({cases:[{id:'manifest',input:{smiles:'CC(=N)N'},languagePlan:{en:{normativeExpected:expected}},observed:{en:{ok:true,name:'ethane'}}}]});check('TEST-28-01/observed-never-candidate',selected.counts.candidateNames===0&&selected.counts.baselineNames===1,{selection:selected.counts});}
else check('TEST-28-01/observed-never-candidate',false,{error:'old adapter has no schema selector'});
const report={scope:'Acceptance-tool unit/error/variant and actual offline OPSIN adapter tests. Deliberately wrong output is a fixture, not a product name. Not new chemical coverage, PIN, Chinese certification or Office testing.',source:src,total:rows.length,passed:rows.filter(x=>x.pass).length,failed:rows.filter(x=>!x.pass).length,rows};
fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({total:report.total,passed:report.passed,failed:report.failed}));process.exitCode=report.failed?1:0;
