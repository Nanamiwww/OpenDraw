// Post-unblinding developer regression. The first independent score is immutable.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {assessLanguage} from './naming-major-acceptance/contract.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),fixture=JSON.parse(fs.readFileSync(path.join(root,'tools/fixtures/legacy128-r03-component-brackets.json'),'utf8'));
const rt=await createRuntime(root),checks=[],rows=[];const check=(ok,why)=>checks.push({ok,why});
for(const c of fixture.cases){
 const input=rt.input(c.smiles).input,actual={en:rt.nameStructure(input,'en'),zh:rt.nameStructure(input,'zh')};
 const expectedZh=c.zhNormativeAfter||c.frozenBefore.zh.name;
 check(actual.en.ok&&actual.en.name===c.en,c.id+' English exact current2013 component convention');
 check(actual.zh.ok&&actual.zh.name===expectedZh,c.id+(c.zhNormativeAfter?' Chinese exact second component CCS rule':' Chinese pre-existing spelling preserved'));
 if(c.id.endsWith('plain-control'))check(actual.en.name===c.frozenBefore.en.name,c.id+' plain English unchanged');
 for(const lang of ['en','zh'])for(let seed=1;seed<=8;seed++){
  const x=rt.nameStructure(permuteInput(input,seed),lang);check(x.ok===actual[lang].ok&&x.name===actual[lang].name&&x.reason===actual[lang].reason,c.id+' '+lang+' input order '+seed);
 }
 const negatives={};for(const lang of ['en','zh']){
  const expected=lang==='en'?c.en:c.zhNormativeAfter;
  if(!expected)continue;
  const lp={[lang]:{role:'target',expectedStatus:'name',normativeExpected:{name:expected,reviewState:'verified',claimPIN:false}}};
  negatives[lang]=(lang==='en'?c.wrongAnswers:c.wrongChinese||[]).map(name=>({name,...assessLanguage({languagePlan:lp},lang,{ok:true,name})}));
  for(const x of negatives[lang])check(x.status==='wrong',c.id+' '+lang+' wrong format/changed component must fail: '+x.name);
 }
 rows.push({id:c.id,smiles:c.smiles,expectedEnglish:c.en,expectedChinese:c.zhNormativeAfter||null,ChinesePreservationOnly:!c.zhNormativeAfter,actual,negatives});
}
for(const c of fixture.legacyExactCorrections){
 check(c.originalExpectedAlreadyCorrect===c.correctedExpected,c.id+' historical main expected unchanged');
 for(const a of c.withdrawnExactAlternatives){
  const p={en:{role:'target',expectedStatus:'name',normativeExpected:{name:c.correctedExpected,reviewState:'verified',claimPIN:false}}};
  check(assessLanguage({languagePlan:p},'en',{ok:true,name:a.name}).status==='wrong',c.id+' exact unbracketed alternative withdrawn');
 }
}
const failures=checks.filter(c=>!c.ok),report={scope:'Post-unblinding developer regression only. No new blind pass, broad bracket equivalence, UI or Office claim.',rows,checks,summary:{structures:rows.length,checks:checks.length,failures}};
const arg=process.argv.slice(2).find(x=>x.startsWith('--evidence='));if(arg){const p=path.resolve(arg.slice(11));if(fs.existsSync(p))throw Error('Existing evidence protected');fs.writeFileSync(p,JSON.stringify(report,null,2));}
console.log(JSON.stringify(report.summary));process.exitCode=failures.length?1:0;
