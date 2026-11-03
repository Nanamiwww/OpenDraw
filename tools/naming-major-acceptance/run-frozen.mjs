// One evaluation of a sealed population against a previously frozen product.
// Never a tuning tool. The input's independent commitments are not rewritten.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createRuntime,permuteInput} from './runtime.mjs';
import {assessLanguage,validateCase} from './contract.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
const args=process.argv.slice(2),opt=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3),pos=args.filter(a=>!a.startsWith('--'));
if(pos.length!==2||!opt('sha')||!opt('freeze'))throw Error('Usage: run-frozen.mjs sealed.json NEW-results.json --sha=SEALED_SHA --freeze=PRODUCT_FREEZE_JSON [--kind=formal|coverage]');
const [input,output]=pos.map(p=>path.resolve(p)),freezePath=path.resolve(opt('freeze')),kind=opt('kind')||'formal';
if(!['formal','coverage'].includes(kind)||fs.existsSync(output))throw Error('Invalid kind or protected existing output');
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
if(sha(input)!==opt('sha'))throw Error('Sealed population hash differs');
const freeze=JSON.parse(fs.readFileSync(freezePath,'utf8'));
if(freeze.namingVersion!==7||!freeze.productFiles||Object.keys(freeze.productFiles).length<20)throw Error('Requires an explicit rule7 product freeze');
const drift=()=>Object.entries(freeze.productFiles).filter(([p,h])=>sha(path.join(root,p))!==h).map(([p])=>p);
if(drift().length)throw Error('Product already differs from freeze: '+drift().join(','));
const bundle=JSON.parse(fs.readFileSync(input,'utf8')),cases=Array.isArray(bundle)?bundle:bundle.cases||bundle.rows;
if(!Array.isArray(cases)||cases.length!==(kind==='formal'?198:120)||cases.some(c=>c.split!=='holdout'))throw Error('Expected complete sealed population');
const rt=await createRuntime(root),baselineRoot=path.resolve(opt('baseline')||path.join(root,'../../baseline127/OpenDraw')),old=kind==='formal'?await createRuntime(baselineRoot):null;
const rows=[],errors=[];
const same=(a,b)=>JSON.stringify([a?.ok,a?.name,a?.reason,!!a?.error])===JSON.stringify([b?.ok,b?.name,b?.reason,!!b?.error]);
for(const c of cases){
 if(kind==='formal'){const e=validateCase(c);if(e.length)throw Error(e.join('\n'));}
 const row={id:c.id,package:c.package||c.primaryPackage,stratum:c.stratum,population:kind,split:'holdout',input:c.input,languagePlan:c.languagePlan,semanticPrerequisite:c.semanticPrerequisite,languages:{}};
 let prepared=null,prepareError=null;
 const plan=l=>{const p=c.languagePlan[l];return{...p,role:p.role||(p.expectedStatus==='refuse'?'reject':p.expectedStatus==='gated-name'?'model-gate':'control')};};
 const executable=l=>{const p=plan(l);return p.role!=='model-gate'||p.gate?.plainDisconnectedGraphMustRefuse===true||p.gate?.executableGuardFixture===true&&c.input.document?.format==='mol';};
 try{if(['en','zh'].some(executable))prepared=c.input.document?.format==='mol'?rt.inputDocument(c.input.document):rt.input(c.input.smiles);}catch(e){prepareError=e.message;errors.push({id:c.id,phase:'application-input',message:e.message});}
 if(prepared?.importEvidence)row.importEvidence=prepared.importEvidence;
 for(const lang of ['en','zh']){
  const p=plan(lang);
  if(!executable(lang)){row.languages[lang]={executed:false,status:'model-gated',countsAsNewSuccess:false,reason:'No executable relationship-bearing input; a plain graph cannot test this model fact.'};continue;}
  let result,baseline=null;
  try{result=prepareError?{ok:false,reason:prepareError,error:true}:prepared?.input?rt.nameStructure(prepared.input,lang):{ok:false,reason:prepared?.reason||'Missing actual application input',...(!prepared?.reason?{error:true}:{})};}catch(e){result={ok:false,reason:e.message,error:true};errors.push({id:c.id,phase:lang,message:e.message});}
  if(old)try{const v=c.input.document?.format==='mol'?old.inputDocument(c.input.document):old.input(c.input.smiles);baseline=v.input?old.nameStructure(v.input,lang):{ok:false,reason:v.reason};}catch(e){baseline={ok:false,reason:e.message,error:true};}
  const evaluationPlan={...p,baselineStatus:baseline&&!baseline.error?(baseline.ok?'named':'refused'):p.baselineStatus},entry={languagePlan:{[lang]:evaluationPlan}};
  const judgement=assessLanguage(entry,lang,result);
  if(kind==='coverage')judgement.countsAsNewSuccess=false;
  const oracle=p.normativeExpected,baselineMatchesOracle=baseline?.ok&&oracle?.reviewState==='verified'&&[oracle.name,...oracle.acceptedAlternatives||[]].includes(baseline.name);
  const roleContradiction=kind==='formal'&&(p.role==='control'&&!baselineMatchesOracle||p.role==='target'&&baselineMatchesOracle);
  if(roleContradiction)judgement.countsAsNewSuccess=false;
  const negatives=oracle?.reviewState==='verified'?(p.negativeAnswers||[]).map(b=>{const j=assessLanguage(entry,lang,{ok:true,name:b.name});return{...b,...j,rejected:j.status==='wrong'&&!j.countsAsNewSuccess};}):[];
  const permutations=prepared?.input?Array.from({length:8},(_,i)=>{let actual;try{actual=rt.nameStructure(permuteInput(prepared.input,i+1),lang);}catch(e){actual={ok:false,reason:e.message,error:true};}return{seed:i+1,same:same(result,actual),result:actual};}):[];
  row.languages[lang]={executed:true,result,baseline,baselineMatchesOracle,roleContradiction,...judgement,negativeJudgements:negatives,permutations};
 }
 rows.push(row);
}
const summary={};
for(const l of ['en','zh']){const rr=rows.map(r=>r.languages[l]),counts={};for(const r of rr)counts[r.status]=(counts[r.status]||0)+1;summary[l]={counts,newSuccesses:kind==='formal'?rr.filter(r=>r.countsAsNewSuccess).length:0,roleContradictions:rr.filter(r=>r.roleContradiction).length,wrongAnswerChecks:rr.flatMap(r=>r.negativeJudgements||[]).length,wrongAnswerLeaks:rr.flatMap(r=>r.negativeJudgements||[]).filter(r=>!r.rejected).length,permutationChecks:rr.flatMap(r=>r.permutations||[]).length,permutationDifferences:rr.flatMap(r=>r.permutations||[]).filter(r=>!r.same).length};}
const sourceChanged=drift(),report={scope:'Frozen isolated offline application-input/engine evaluation. Not native EXE/Office, PIN or Chinese normative proof. Coverage names without independently verified oracles never count as passes.',kind,input,inputSHA256:sha(input),freezePath,freezeSHA256:sha(freezePath),sourceChanged,structures:rows.length,summary,errors,rows};
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2));
console.log(JSON.stringify({kind,structures:rows.length,summary,errors:errors.length,sourceChanged}));
process.exitCode=errors.length||sourceChanged.length||Object.values(summary).some(s=>s.wrongAnswerLeaks||s.permutationDifferences||s.counts.wrong||s.counts['unexpected-name']||s.counts['program-error'])?1:0;
