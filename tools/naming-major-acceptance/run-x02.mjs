import fs from 'node:fs';
import {createRuntime,permuteInput} from './runtime.mjs';
import {normalizeOracleBundle} from './normalize-oracles.mjs';
import {assessLanguage} from './contract.mjs';
const observe=process.argv.includes('--observe-baseline'),out=process.argv.find((x,i)=>i>1&&!x.startsWith('--'));
const all=['x02-oracles.json','oracles-X02-dev.json'].flatMap(f=>normalizeOracleBundle(f,JSON.parse(fs.readFileSync(new URL('./'+f,import.meta.url)))).rows);
const rt=await createRuntime(process.env.OPENDRAW_NAMING_ROOT),rows=[];let checks=0,failures=0;
const check=(ok,msg)=>{checks++;if(!ok){failures++;console.error('FAIL '+msg);}};
for(const c of all){const p=c.inputDocument?rt.inputDocument(c.inputDocument):rt.input(c.smiles);check(!!p.input||(c.role==='model-gate'&&!!p.reason),c.id+' actual input or explicit source-guard refusal');for(const lang of ['en','zh']){
 const role=c.roles?.[lang]||c.role||'target',expectedStatus=role==='reject'?'refuse':role==='model-gate'?'gated-name':'name',result=p.input?rt.nameStructure(p.input,lang):{ok:false,reason:p.reason};
 const entry={languagePlan:{[lang]:{role,expectedStatus,baselineStatus:'not-run',normativeExpected:c[lang]}}},judgement=assessLanguage(entry,lang,result),bad=[];
 if(!observe)check(judgement.status===(role==='reject'?'correct-refusal':role==='model-gate'?'model-gated':'correct'),c.id+' '+lang+' '+JSON.stringify(result));
 for(const n of c.negativeAnswers?.[lang]||[]){const j=assessLanguage(entry,lang,{ok:true,name:n.name});check(j.status==='wrong',c.id+' bad '+n.name);bad.push({name:n.name,judgement:j});}
 const permutations=[];if(p.input)for(let seed=1;seed<=8;seed++){const r=rt.nameStructure(permuteInput(p.input,seed),lang),same=r.ok===result.ok&&(r.ok?r.name===result.name:r.reason===result.reason);check(same,c.id+' '+lang+' permutation'+seed);permutations.push({seed,same,result:r});}
 rows.push({id:c.id,smiles:c.smiles,population:c.population||'formal',role,lang,expected:c[lang],result,judgement,bad,permutations,...(p.importEvidence?{importEvidence:p.importEvidence}:{}),documentInput:!!c.inputDocument});
}}
const summary={observe,structures:all.length,formal:all.filter(c=>c.population!=='coverage').length,coverage:all.filter(c=>c.population==='coverage').length,statuses:Object.fromEntries([...new Set(rows.map(r=>r.judgement.status))].map(s=>[s,rows.filter(r=>r.judgement.status===s).length])),checks,failures};
if(out)fs.writeFileSync(out,JSON.stringify({scope:'Offline exact independent oracles and unchanged-order controls; model-gated projections are not named-target successes.',summary,rows},null,2));console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
