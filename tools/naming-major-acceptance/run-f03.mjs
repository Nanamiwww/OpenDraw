import fs from 'node:fs';
import {createRuntime,permuteInput} from './runtime.mjs';
import {normalizeOracleBundle} from './normalize-oracles.mjs';
import {assessLanguage} from './contract.mjs';
const observe=process.argv.includes('--observe-baseline'),out=process.argv.find((x,i)=>i>1&&!x.startsWith('--'));
const all=['f03-oracles.json','oracles-F03-dev.json'].flatMap(f=>normalizeOracleBundle(f,JSON.parse(fs.readFileSync(new URL('./'+f,import.meta.url)))).rows);
const rt=await createRuntime(process.env.OPENDRAW_NAMING_ROOT),rows=[];let checks=0,failures=0;
const check=(ok,label)=>{checks++;if(!ok){failures++;console.error('FAIL '+label);}};
for(const c of all){
 const p=rt.input(c.smiles);check(!!p.input,c.id+' input');
 for(const lang of ['en','zh']){
  const role=c.roles?.[lang]||c.role||'target',r=p.input?rt.nameStructure(p.input,lang):{ok:false,reason:p.reason},entry={languagePlan:{[lang]:{role,expectedStatus:role==='reject'?'refuse':'name',baselineStatus:'not-run',normativeExpected:c[lang]}}},judgement=assessLanguage(entry,lang,r);
  if(!observe)check(judgement.status===(role==='reject'?'correct-refusal':'correct'),c.id+' '+lang+' '+JSON.stringify(r));
  const bad=[];for(const n of c.negativeAnswers?.[lang]||[]){const j=assessLanguage(entry,lang,{ok:true,name:n.name});check(j.status==='wrong',c.id+' '+lang+' bad '+n.name);bad.push({name:n.name,judgement:j});}
  const permutations=[];if(p.input)for(let seed=1;seed<=8;seed++){const x=rt.nameStructure(permuteInput(p.input,seed),lang),same=x.ok===r.ok&&(x.ok?x.name===r.name:x.reason===r.reason);check(same,c.id+' '+lang+' order '+seed);permutations.push({seed,same,result:x});}
  rows.push({id:c.id,smiles:c.smiles,role,lang,expected:c[lang],result:r,judgement,bad,permutations});
 }
}
const summary={observe,structures:all.length,languages:rows.length,statuses:Object.fromEntries([...new Set(rows.map(r=>r.judgement.status))].map(s=>[s,rows.filter(r=>r.judgement.status===s).length])),checks,failures};
if(out)fs.writeFileSync(out,JSON.stringify({summary,rows},null,2));console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
