import fs from 'node:fs';
import { createRuntime,permuteInput } from './runtime.mjs';
import { assessLanguage } from './contract.mjs';
const oracle=JSON.parse(fs.readFileSync(new URL('./oracles-I-dev.json',import.meta.url)));
const observe=process.argv.includes('--observe-baseline'),out=process.argv.find((s,i)=>i>1&&!s.startsWith('--'));
const rt=await createRuntime(process.env.OPENDRAW_NAMING_ROOT),rows=[];let checks=0,failures=0;
const check=(ok,msg)=>{checks++;if(!ok){failures++;console.error('FAIL '+msg);}};
for(const c of oracle.rows){
 const p=rt.input(c.smiles);check(!!p.input,c.id+' input');
 for(const lang of ['en','zh']){
  const result=p.input?rt.nameStructure(p.input,lang):{ok:false,reason:p.reason},role=c.roles?.[lang]||c.role||'target';
  const expectedStatus=role==='reject'?'refuse':role==='model-gate'?'gated-name':'name';
  const entry={languagePlan:{[lang]:{role,expectedStatus,baselineStatus:'not-run',normativeExpected:c[lang]}}},judgement=assessLanguage(entry,lang,result);
  if(!observe&&role!=='model-gate'&&c[lang])check(judgement.status==='correct',c.id+' '+lang+' '+JSON.stringify(result));
  if(!observe&&role==='reject')check(!result.ok,c.id+' '+lang+' reject');
  const negative=[];
  if(c[lang])for(const name of c.negativeAnswers?.[lang]||[]){const j=assessLanguage(entry,lang,{ok:true,name});check(j.status==='wrong',c.id+' negative '+name);negative.push({name,judgement:j});}
  const permutations=[];
  if(p.input)for(let seed=1;seed<=4;seed++){const r=rt.nameStructure(permuteInput(p.input,seed),lang),same=r.ok===result.ok&&(r.ok?r.name===result.name:r.reason===result.reason);check(same,c.id+' '+lang+' permutation'+seed);permutations.push({seed,same,result:r});}
  rows.push({id:c.id,package:c.package,smiles:c.smiles,lang,role,expected:c[lang],result,judgement,negative,permutations});
 }
}
const summary={observe,structures:oracle.rows.length,languages:rows.length,statuses:Object.fromEntries([...new Set(rows.map(r=>r.judgement.status))].map(s=>[s,rows.filter(r=>r.judgement.status===s).length])),checks,failures};
if(out)fs.writeFileSync(out,JSON.stringify({summary,rows},null,2));console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
