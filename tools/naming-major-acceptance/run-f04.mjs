// Development-only author checks, first used for F04 and adjacent X01 controls. Independent expectations are committed
// in oracle files first. No sealed holdout/coverage directory is read here.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {createRuntime,permuteInput} from './runtime.mjs';
import {normalizeOracleBundle} from './normalize-oracles.mjs';
import {assessLanguage} from './contract.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)), [input,out]=process.argv.slice(2);
if(!input||!out||fs.existsSync(out)||fs.existsSync(out+'.baseline.json'))throw Error('Provide independent oracle and NEW output path');
const raw=fs.readFileSync(input),bundle=normalizeOracleBundle(path.basename(input),JSON.parse(raw));
if(bundle.rows.some(r=>r.split==='holdout'))throw Error('Development runner cannot expose holdouts');
const rt=await createRuntime(),baseRoot=process.env.NAMING_BASELINE_ROOT||path.resolve(here,'../../../../baseline127/OpenDraw'),old=await createRuntime(baseRoot),rows=[],baselineRows=[],checks=[];
const check=(ok,why)=>checks.push({ok,why});
for(const r of bundle.rows){
 const inp=rt.input(r.smiles),canonical=rt.canonical(r.smiles),row={id:r.id,smiles:r.smiles,canonical,languages:{}},observed={};
 if(r.package==='X01'){
  const sourceNuclides=[...r.smiles.matchAll(/\[(\d+)([A-Z][a-z]?)/g)].map(m=>m[2]+':'+Number(m[1])).sort();
  const sourceCharge=[...r.smiles.matchAll(/\[([^\]]+)\]/g)].reduce((sum,m)=>{const q=m[1].match(/([+-])(\d*)/);return sum+(q?(q[1]==='+'?1:-1)*Number(q[2]||1):0);},0);
  const atoms=inp.input?.atoms||[],nuclides=atoms.filter(a=>a.iso).map(a=>a.el+':'+a.iso).sort(),charge=atoms.reduce((v,a)=>v+(a.charge||0),0);
  check(!!inp.input,r.id+' real source enters the atomic naming contract');
  check(JSON.stringify(nuclides)===JSON.stringify(sourceNuclides),r.id+' exact explicit nuclides retained by application input');
  check(charge===sourceCharge,r.id+' complete charge retained by application input');
  check(atoms.every(a=>a.origin?.docId!=null)&&new Set(atoms.map(a=>a.origin.docId)).size===atoms.length,r.id+' every input atom has unique document origin');
  row.inputEvidence={nuclides,sourceNuclides,charge,sourceCharge,atoms:atoms.length,bonds:inp.input?.bonds?.length||0,radicals:atoms.filter(a=>a.rad).map(a=>({el:a.el,iso:a.iso,rad:a.rad,origin:a.origin})),originPreserved:atoms.every(a=>a.origin?.docId!=null)};
 }
 for(const l of ['en','zh']){
  const actual=inp.input?rt.nameStructure(inp.input,l):{ok:false,reason:inp.reason},b=old.name(r.smiles,l),role=r.roles?.[l]||r.role||'target',expectedStatus=r.expectedStatus||(role==='reject'?'refuse':'name'),norm=r[l],p={role,expectedStatus,baselineStatus:b.ok?'named':'refused',normativeExpected:norm};
  observed[l]=b;
  const assessed=assessLanguage({languagePlan:{[l]:p}},l,actual);
  const verified=expectedStatus==='refuse'||norm?.reviewState==='verified';
  if(verified)check(['correct','correct-refusal'].includes(assessed.status),r.id+' '+l+' independent '+assessed.status);
  if(role==='control')check(b.ok&&[norm?.name,...norm?.acceptedAlternatives||[]].includes(b.name),r.id+' '+l+' real1.0.27 independently accepted control');
  if(role==='reject')check(!b.ok,r.id+' '+l+' boundary must not revoke an existing correct capability');
  if(inp.input)for(let seed=1;seed<=8;seed++){
   const a=rt.nameStructure(permuteInput(inp.input,seed),l);
   check(a.ok===actual.ok&&(a.ok?a.name===actual.name:a.reason===actual.reason),r.id+' '+l+' atom/bond order '+seed);
  }
  for(const w of r.negativeAnswers[l])check(assessLanguage({languagePlan:{[l]:p}},l,{ok:true,name:w.name}).status==='wrong',r.id+' '+l+' deliberately wrong name');
  row.languages[l]={...actual,expected:norm?.name,expectedStatus,normativeVerified:verified,judgement:assessed.status};
 }
 rows.push(row);baselineRows.push({id:'BASE127-'+r.id,caseId:r.id,canonical,smiles:r.smiles,observed});
}
const failures=checks.filter(c=>!c.ok),pending=rows.flatMap(r=>Object.entries(r.languages).filter(([,l])=>!l.normativeVerified).map(([l])=>r.id+' '+l)),report={scope:'Authored development checks for '+[...new Set(bundle.rows.map(r=>r.package))].join('/')+'; no holdouts, UI, Office, network or clipboard. Oracle proofMode retains independent-before-probe vs post-probe reviews separately.',input,inputSHA256:createHash('sha256').update(raw).digest('hex'),rows,checks,summary:{structures:rows.length,checks:checks.length,failed:failures.length,pendingLanguageOracles:pending}};
fs.writeFileSync(out,JSON.stringify(report,null,2));
fs.writeFileSync(out+'.baseline.json',JSON.stringify({scope:'Actual isolated1.0.27 observations, not normative name evidence',baselineRoot:baseRoot,baselineNamingSHA256:createHash('sha256').update(fs.readFileSync(path.join(baseRoot,'frontend/dist/js/naming.js'))).digest('hex'),rows:baselineRows},null,2));
console.log(JSON.stringify(report.summary));for(const f of failures)console.log('FAIL '+f.why);for(const r of rows.filter(r=>Object.values(r.languages).some(l=>!['correct','correct-refusal'].includes(l.judgement))))console.log(JSON.stringify(r));
process.exitCode=failures.length?1:0;
