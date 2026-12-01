import fs from 'node:fs';
import { createRuntime,permuteInput } from './runtime.mjs';
import { assessLanguage } from './contract.mjs';
const oracle=JSON.parse(fs.readFileSync(new URL('./i01-oracles.json',import.meta.url)));
const observe=process.argv.includes('--observe-baseline'),out=process.argv.find((s,i)=>i>1&&!s.startsWith('--'));
const rt=await createRuntime(process.env.OPENDRAW_NAMING_ROOT),rows=[],boundaries=[];
let checks=0,failures=0;
const check=(ok,msg)=>{checks++;if(!ok){failures++;console.error('FAIL '+msg);}};
for(const c of oracle.rows){
 const prep=rt.input(c.smiles);check(!!prep.input,c.id+' input');
 for(const lang of ['en','zh']){
  const result=prep.input?rt.nameStructure(prep.input,lang):{ok:false,reason:prep.reason};
  const expected={...c[lang],acceptedAlternatives:c[lang].acceptedAlternatives||c[lang].allowedAlternatives||[]};
  const entry={id:c.id,input:{smiles:c.smiles},languagePlan:{[lang]:{role:'target',expectedStatus:'name',baselineStatus:'refused',normativeExpected:expected}}};
  const judgement=assessLanguage(entry,lang,result);
  if(!observe)check(judgement.status==='correct',c.id+' '+lang+' '+JSON.stringify(result));
  const negative=(c.negativeAnswers[lang]||[]).map(name=>({name,judgement:assessLanguage(entry,lang,{ok:true,name})}));
  for(const n of negative)check(n.judgement.status==='wrong',c.id+' '+lang+' negative '+n.name);
  const permutations=[];
  if(prep.input)for(let seed=1;seed<=8;seed++){
   const r=rt.nameStructure(permuteInput(prep.input,seed),lang),same=r.ok===result.ok&&(r.ok?r.name===result.name:r.reason===result.reason);
   check(same,c.id+' '+lang+' permutation'+seed);permutations.push({seed,same,result:r});
  }
  rows.push({id:c.id,smiles:c.smiles,lang,result,judgement,negative,permutations});
 }
}
for(const c of oracle.boundaries){const prep=rt.input(c.smiles),result={};for(const lang of ['en','zh']){result[lang]=prep.input?rt.nameStructure(prep.input,lang):{ok:false,reason:prep.reason};check(!result[lang].ok,c.id+' '+lang+' boundary');}boundaries.push({...c,result});}
const summary={mode:observe?'baseline-observation':'independent-oracle-subset',oracleStructures:oracle.rows.length,languageTargets:rows.length,languageCorrect:rows.filter(r=>r.judgement.status==='correct').length,refused:rows.filter(r=>!r.result.ok).length,wrongAnswerChecks:rows.reduce((n,r)=>n+r.negative.length,0),permutations:rows.reduce((n,r)=>n+r.permutations.length,0),checks,failures};
if(out)fs.writeFileSync(out,JSON.stringify({scope:'Offline application input/engine; no desktop, Office, clipboard or network requests.',summary,rows,boundaries},null,2));
console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
