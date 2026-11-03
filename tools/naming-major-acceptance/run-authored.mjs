// Small author's oracle probe. The release population/role accounting is in
// run-dev; this tool never relabels a failing authored target as a refusal.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRuntime,permuteInput} from './runtime.mjs';
import {assessLanguage} from './contract.mjs';
const [input,out]=process.argv.slice(2);
if(!input||!out||fs.existsSync(out))throw Error('Usage: run-authored.mjs <oracle-json> <new-result-json>');
const bundle=JSON.parse(fs.readFileSync(input)),cases=bundle.cases||bundle.rows;
if(cases.some(c=>c.split==='holdout'))throw Error('Development probe cannot read a holdout');
const rt=await createRuntime(),baseline=await createRuntime(process.env.NAMING_BASELINE_ROOT||path.resolve('../../baseline127/OpenDraw')),rows=[];
for(const c of cases){
 let prepared;try{prepared=rt.input(c.smiles);}catch(e){rows.push({id:c.id,inputError:e.message});continue;}
 const languages={};
 for(const lang of ['en','zh']){
  const actual=prepared.input?rt.nameStructure(prepared.input,lang):{ok:false,reason:prepared.reason};
  const old=baseline.name(c.smiles,lang),role=c.roles?.[lang]||c.role||'target',expectedStatus=c.expectedStatus||(role==='reject'?'refuse':'name');
  const expected={languagePlan:{[lang]:{role,expectedStatus,baselineStatus:old.ok?'named':'refused',normativeExpected:c[lang]?{name:c[lang],acceptedAlternatives:c[lang+'_alt']||[],reviewState:'verified'}:null}}};
  const judgement=assessLanguage(expected,lang,actual),negativeAnswers=(c[lang==='en'?'bad':'badZh']||[]).map(n=>({name:typeof n==='string'?n:n.name,...assessLanguage(expected,lang,{ok:true,name:typeof n==='string'?n:n.name})}));
  const permutations=prepared.input?Array.from({length:8},(_,i)=>{const p=rt.nameStructure(permuteInput(prepared.input,i+1),lang);return{seed:i+1,result:p,same:p.ok===actual.ok&&(p.ok?p.name===actual.name:p.reason===actual.reason)};}):[];
  languages[lang]={actual,baseline:old,expected,judgement,negativeAnswers,permutations};
 }
 rows.push({id:c.id,smiles:c.smiles,canonical:rt.canonical(c.smiles),languages});
}
const failures=rows.filter(r=>r.inputError||Object.values(r.languages).some(l=>!['correct','correct-refusal'].includes(l.judgement.status)||l.permutations.some(p=>!p.same)||l.negativeAnswers.some(n=>n.status!=='wrong'||n.countsAsNewSuccess)));
const report={input,inputSHA256:createHash('sha256').update(fs.readFileSync(input)).digest('hex'),structures:rows.length,failures:failures.length,rows};
fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify({structures:rows.length,failures:failures.map(r=>({id:r.id,inputError:r.inputError,languages:r.languages&&Object.fromEntries(Object.entries(r.languages).filter(([,l])=>!['correct','correct-refusal'].includes(l.judgement.status)).map(([k,l])=>[k,{status:l.judgement.status,expected:l.expected.languagePlan[k].normativeExpected?.name,actual:l.actual}]))}))}));process.exitCode=failures.length?1:0;
