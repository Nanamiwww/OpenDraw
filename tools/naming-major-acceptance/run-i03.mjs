import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRuntime, permuteInput } from './runtime.mjs';
import { assessLanguage } from './contract.mjs';
const root=process.env.OPENDRAW_NAMING_ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const oracle=JSON.parse(fs.readFileSync(new URL('./i03-oracles.json',import.meta.url)));
const baseline=process.argv.includes('--baseline'),out=process.argv.find((s,i)=>i>1&&!s.startsWith('--'));
const rt=await createRuntime(root),rows=[],boundaries=[];
let checks=0,failures=0;
const check=(ok,label)=>{checks++;if(!ok){failures++;console.error('FAIL '+label);}};
for(const c of oracle.rows){
  const prep=rt.input(c.smiles);check(!!prep.input,c.id+' application input');
  for(const lang of ['en','zh']){
    const result=prep.input?rt.nameStructure(prep.input,lang):{ok:false,reason:prep.reason};
    const entry={languagePlan:{[lang]:{role:'target',expectedStatus:'name',baselineStatus:'refused',normativeExpected:c[lang]}}};
    const judgement=assessLanguage(entry,lang,result),negative=(c.negativeAnswers[lang]||[]).map(name=>({name,judgement:assessLanguage(entry,lang,{ok:true,name})}));
    check(baseline?!result.ok:judgement.status==='correct',c.id+' '+lang+' '+JSON.stringify(result));
    for(const n of negative)check(n.judgement.status==='wrong'&&!n.judgement.countsAsNewSuccess,c.id+' wrong answer '+n.name);
    const permutations=[];
    if(prep.input)for(let seed=1;seed<=8;seed++){
      const r=rt.nameStructure(permuteInput(prep.input,seed),lang);
      const same=r.ok===result.ok&&(r.ok?r.name===result.name:r.reason===result.reason);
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
// These are preservation tests, not additional independently named positives.
// Different nuclides must remain different species after salt grouping.
const grouping=[];
for(const [id,smiles,required]of[
  ['different-CN-nuclides','[Ca+2].[13C-]#N.[12C-]#N',['¹³C','¹²C']],
  ['different-Na-nuclides','[22Na+].[23Na+].[O-]C(=O)[O-]',['²²Na','²³Na']],
  ['labelled-and-unlabelled-CN','[Ca+2].[13C-]#N.[C-]#N',['¹³C']]
]){
  const p=rt.input(smiles),result={};
  for(const lang of ['en','zh']){result[lang]=p.input?rt.nameStructure(p.input,lang):{ok:false,reason:p.reason};if(!baseline){check(result[lang].ok,id+' '+lang+' names');for(const s of required)check(result[lang].name?.includes(s),id+' '+lang+' retains '+s);}}
  grouping.push({id,smiles,result});
}
const summary={baseline,oracleStructures:oracle.rows.length,languageTargets:rows.length,languageCorrect:rows.filter(r=>r.judgement.status==='correct').length,baselineTargetRefusals:rows.filter(r=>!r.result.ok).length,wrongAnswerChecks:rows.reduce((n,r)=>n+r.negative.length,0),permutations:rows.reduce((n,r)=>n+r.permutations.length,0),boundaries:boundaries.length,informationPreservationCases:grouping.length,checks,failures};
const report={scope:'Offline application input and naming rules; independent pre-implementation oracle commitments; no desktop/Office/network structure request.',oracleSha256:crypto.createHash('sha256').update(fs.readFileSync(new URL('./i03-oracles.json',import.meta.url))).digest('hex'),root,summary,rows,boundaries,grouping};
if(out)fs.writeFileSync(out,JSON.stringify(report,null,2));
console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
