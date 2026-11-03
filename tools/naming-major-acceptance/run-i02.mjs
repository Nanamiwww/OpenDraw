import fs from 'node:fs';
import { createRuntime, permuteInput } from './runtime.mjs';
import { assessLanguage } from './contract.mjs';
const oracle=JSON.parse(fs.readFileSync(new URL('./i02-oracles.json',import.meta.url)));
const observe=process.argv.includes('--observe-baseline'),out=process.argv.find((s,i)=>i>1&&!s.startsWith('--'));
const rt=await createRuntime(process.env.OPENDRAW_NAMING_ROOT),rows=[],boundaries=[],unresolved=[];
let checks=0,failures=0;
const check=(ok,label)=>{checks++;if(!ok){failures++;console.error('FAIL '+label);}};
for(const c of oracle.rows){
  const prep=rt.input(c.smiles);check(!!prep.input,c.id+' application input');
  for(const lang of ['en','zh']){
    const result=prep.input?rt.nameStructure(prep.input,lang):{ok:false,reason:prep.reason};
    const entry={languagePlan:{[lang]:{role:'target',expectedStatus:'name',baselineStatus:'refused',normativeExpected:c[lang]}}};
    const judgement=assessLanguage(entry,lang,result),negative=(c[lang==='en'?'badEn':'badZh']||[]).map(name=>({name,judgement:assessLanguage(entry,lang,{ok:true,name})}));
    if(!observe)check(judgement.status==='correct',c.id+' '+lang+' '+JSON.stringify(result));
    for(const n of negative)check(n.judgement.status==='wrong'&&!n.judgement.countsAsNewSuccess,c.id+' wrong answer '+n.name);
    const permutations=[];
    if(prep.input)for(let seed=1;seed<=8;seed++){
      const r=rt.nameStructure(permuteInput(prep.input,seed),lang),same=r.ok===result.ok&&(r.ok?r.name===result.name:r.reason===result.reason);
      check(same,c.id+' '+lang+' permutation '+seed);permutations.push({seed,same,result:r});
    }
    rows.push({id:c.id,lang,smiles:c.smiles,expected:c[lang].name,result,judgement,negative,permutations});
  }
}
for(const c of oracle.boundaries){
  const prep=rt.input(c.smiles),result={};
  for(const lang of ['en','zh']){result[lang]=prep.input?rt.nameStructure(prep.input,lang):{ok:false,reason:prep.reason};check(!result[lang].ok,c.id+' '+lang+' retained boundary');}
  boundaries.push({...c,result});
}
// Unfinished normative targets stay in the denominator. Their refusal is
// recorded as unfinished, never converted into a passing reject/model gate.
for(const c of oracle.unresolvedTargets){
  const result=rt.name(c.smiles,c.language);
  unresolved.push({...c,result,status:result.ok?'unconfirmed':'unimplemented',countsAsNewSuccess:false});
}
const summary={mode:observe?'baseline-observation':'implemented-oracle-subset',oracleStructures:oracle.rows.length,languageTargets:rows.length,languageCorrect:rows.filter(r=>r.judgement.status==='correct').length,refused:rows.filter(r=>!r.result.ok).length,wrongAnswerChecks:rows.reduce((n,r)=>n+r.negative.length,0),permutations:rows.reduce((n,r)=>n+r.permutations.length,0),boundaries:boundaries.length,unresolvedTargetCount:unresolved.length,checks,failures,packageComplete:!unresolved.length&&!failures};
if(out)fs.writeFileSync(out,JSON.stringify({scope:'Offline application/engine; independent rule-derived bilingual oracles; unresolved targets explicitly retained. Not desktop/Office.',summary,rows,boundaries,unresolved},null,2));
console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
