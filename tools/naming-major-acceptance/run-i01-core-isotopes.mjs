import fs from 'node:fs';
import {createRuntime,permuteInput} from './runtime.mjs';
import {assessLanguage} from './contract.mjs';
const oracle=JSON.parse(fs.readFileSync(new URL('./oracles-I01-core-isotopes.json',import.meta.url)));
const observe=process.argv.includes('--observe-baseline'),out=process.argv.find((s,i)=>i>1&&!s.startsWith('--'));
const rt=await createRuntime(process.env.OPENDRAW_NAMING_ROOT),rows=[];let checks=0,failures=0;
const check=(ok,label)=>{checks++;if(!ok){failures++;console.error('FAIL '+label);}};
for(const c of oracle.rows){
 const prep=rt.input(c.smiles);check(!!prep.input,c.id+' actual application input');
 const before=JSON.stringify(prep.input);
 for(const lang of ['en','zh']){
  const entry={id:c.id,input:{smiles:c.smiles},languagePlan:{[lang]:{role:'target',expectedStatus:'name',baselineStatus:'refused',normativeExpected:c[lang]}}};
  const result=prep.input?rt.nameStructure(prep.input,lang):{ok:false,reason:prep.reason},judgement=assessLanguage(entry,lang,result);
  if(!observe)check(judgement.status==='correct',c.id+' '+lang+' '+JSON.stringify(result));
  check(JSON.stringify(prep.input)===before,c.id+' '+lang+' input unchanged');
  const negative=c.negativeAnswers[lang].map(name=>({name,judgement:assessLanguage(entry,lang,{ok:true,name})}));
  for(const n of negative)check(n.judgement.status==='wrong',c.id+' '+lang+' wrong answer '+n.name);
  const permutations=[];for(let seed=1;seed<=8;seed++){
   const r=rt.nameStructure(permuteInput(prep.input,seed),lang),same=r.ok===result.ok&&(r.ok?r.name===result.name:r.reason===result.reason);
   check(same,c.id+' '+lang+' permutation '+seed);permutations.push({seed,same,result:r});
  }
  rows.push({id:c.id,lang,smiles:c.smiles,result,judgement,negative,permutations});
 }
}
const equivalences=[];
for(const [id,a,b]of[
 ['labelled-amidinium','CC(=[15NH2+])N(C)C','CC([15NH2])=[N+](C)C'],
 ['labelled-guanidinium','C[15N](C)C(N)=[NH2+]','C[15N+](C)=C(N)N'],
 ['labelled-monothioate','CC(=O)[34S-]','CC([O-])=[34S]'],
 ['all-labelled-dithioate','CC(=[34S])[34S-]','CC([34S-])=[34S]'],
])for(const lang of ['en','zh']){
 const x=rt.name(a,lang),y=rt.name(b,lang);if(!observe)check(x.ok&&y.ok&&x.name===y.name,id+' '+lang+' same-H resonance');
 equivalences.push({id,lang,a,b,resultA:x,resultB:y});
}
// This is an unfinished positive target, not a success just for refusing.
const unfinished=oracle.boundaries.filter(c=>c.expectedStatus==='unimplemented').map(c=>({...c,result:Object.fromEntries(['en','zh'].map(l=>[l,rt.name(c.smiles,l)]))}));
const summary={mode:observe?'pre-change-observation':'independent-coverage',structures:oracle.rows.length,languages:rows.length,correct:rows.filter(r=>r.judgement.status==='correct').length,refused:rows.filter(r=>!r.result.ok).length,wrongAnswerChecks:rows.reduce((n,r)=>n+r.negative.length,0),permutations:rows.reduce((n,r)=>n+r.permutations.length,0),unfinishedTargets:unfinished.length,checks,failures};
if(out)fs.writeFileSync(out,JSON.stringify({scope:'Offline application import/preparation/engine, no desktop/Office/network structure requests; coverage does not alter formal budget.',summary,rows,equivalences,unfinished},null,2));
console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
