// Unified isolated engine/application-input acceptance. Never a native
// Windows/Office test, a PIN proof, or an English→Chinese translation check.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
import {createRuntime,permuteInput} from './runtime.mjs';
import {validateCase,assessLanguage,summarizeCases} from './contract.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),opt=(k,d)=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)||d;
const output=args.find(a=>!a.startsWith('--'));if(!output)throw Error('Provide a new evidence JSON output path');if(fs.existsSync(output))throw Error('Existing output protected: '+output);
const root=path.resolve(opt('source',path.resolve(here,'../..'))),input=path.resolve(opt('cases',path.join(here,'cases-dev.json'))),selection=opt('package','').split(',').filter(Boolean),population=opt('population','all');
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),js=path.join(root,'frontend/dist/js');
const paths=fs.readdirSync(js).filter(f=>f.endsWith('.js')).concat(['../lib/RDKit_minimal.js','../lib/RDKit_minimal.wasm']).sort();
const sourceHashes=Object.fromEntries(paths.map(f=>[f,hash(path.join(js,f))]));
const manifest=JSON.parse(fs.readFileSync(input,'utf8')),inputSHA256=hash(input);
const cases=manifest.cases.filter(c=>(!selection.length||selection.includes(c.package))&&(population==='all'||c.population===population));
if(cases.some(c=>c.split==='holdout'))throw Error('Development runner refuses holdout input; keep the sealed/frozen population separate');
for(const c of cases){const errors=validateCase(c);if(errors.length)throw Error(errors.join('\n'));}
const rt=await createRuntime(root),rows=[],executionErrors=[];
const same=(a,b)=>JSON.stringify([a?.ok,a?.name,a?.reason,!!a?.error,!!a?.stopped,!!a?.timeout])===JSON.stringify([b?.ok,b?.name,b?.reason,!!b?.error,!!b?.stopped,!!b?.timeout]);
for(const c of cases){
  const row={id:c.id,package:c.package,crossPackages:c.crossPackages,population:c.population,split:c.split,canonical:c.input.canonical,smiles:c.input.smiles,languagePlan:c.languagePlan,baseline:c.observed||null,languages:{}};
  // A plain graph can test the explicit salt/adduct safety boundary. It
  // cannot stand in for rel/rac/axis or AND/OR information it never carries.
  const executable=['en','zh'].filter(l=>c.languagePlan[l].role!=='model-gate'||c.languagePlan[l].gate?.plainDisconnectedGraphMustRefuse===true||c.languagePlan[l].gate?.executableGuardFixture===true&&c.input.document);
  let generated=null,inputError=null;try{if(executable.length)generated=c.input.document?rt.inputDocument(c.input.document):rt.input(c.input.smiles);}catch(e){inputError=e;executionErrors.push({id:c.id,phase:'application-input',message:e.message});}
  if(generated?.importEvidence)row.importEvidence=generated.importEvidence;
  if(c.input.document)row.documentSHA256=c.input.documentSHA256;
  for(const l of ['en','zh']){
    const p=c.languagePlan[l];
    if(!executable.includes(l)){row.languages[l]={status:'model-gated',gate:p.gate,executed:false,countsAsNewSuccess:false,notRunReason:'The supplied plain SMILES does not carry this model relationship. A real executable document/import guard fixture is required.'};continue;}
    let result;try{result=generated?.input?rt.nameStructure(generated.input,l):inputError?{ok:false,reason:inputError.message,error:true}:generated?.reason?{ok:false,reason:generated.reason}:null;}catch(e){result={ok:false,reason:e.message,error:true};executionErrors.push({id:c.id,phase:l,message:e.message});}
    const judgement=assessLanguage(c,l,result),negativeJudgements=[];
    if(p.normativeExpected?.reviewState==='verified')for(const bad of p.negativeAnswers||[]){const a=assessLanguage(c,l,{ok:true,name:bad.name});negativeJudgements.push({name:bad.name,violation:bad.violation,...a,rejected:a.status==='wrong'&&!a.countsAsNewSuccess});}
    const permutations=[];
    if(generated?.input)for(let seed=1;seed<=8;seed++){let actual;try{actual=rt.nameStructure(permuteInput(generated.input,seed),l);}catch(e){actual={ok:false,reason:e.message,error:true};}permutations.push({seed,same:same(result,actual),result:actual});}
    row.languages[l]={executed:true,...(p.role==='model-gate'?{gate:p.gate,gateProbe:c.input.document?'actual MOL import through Doc/import-checks and namingInputGroup':'plain supplied graph without new relationship metadata'}:{}),result,...judgement,negativeJudgements,permutations};
  }
  rows.push(row);
}
const totals={};
for(const pop of ['formal','coverage','exploratory']){
  const rr=rows.filter(r=>r.population===pop);if(!rr.length)continue;
  const langs={};for(const l of ['en','zh']){const results=rr.map(r=>r.languages[l]),counts={};for(const r of results)counts[r.status]=(counts[r.status]||0)+1;
    langs[l]={counts,newSuccesses:new Set(rr.filter(r=>r.languages[l].countsAsNewSuccess).map(r=>r.canonical)).size,wrongAnswerChecks:results.flatMap(r=>r.negativeJudgements||[]).length,wrongAnswerLeaks:results.flatMap(r=>r.negativeJudgements||[]).filter(r=>!r.rejected).length,permutationChecks:results.flatMap(r=>r.permutations||[]).length,permutationDifferences:results.flatMap(r=>r.permutations||[]).filter(r=>!r.same).length};}
  for(const l of ['en','zh']){langs[l].classifierCounterexampleStringChecks=langs[l].wrongAnswerChecks;langs[l].classifierCounterexampleStringLeaks=langs[l].wrongAnswerLeaks;}
  totals[pop]={structures:rr.length,structureEntries:rr.length,languages:langs};
}
const normalizedGraphs=new Map(),normalizationErrors=[];
for(const c of cases){try{const key=rt.canonical(c.input.smiles);if(!normalizedGraphs.has(key))normalizedGraphs.set(key,[]);normalizedGraphs.get(key).push({id:c.id,population:c.population});}catch(e){normalizationErrors.push({id:c.id,message:e.message});}}
const populationIdentity={scope:'Case-sensitive normalized isomeric SMILES graph count, not names/languages/permutations or unrepresented AND/OR/model relationships.',structureEntries:cases.length,uniqueNormalizedSMILESGraphs:normalizedGraphs.size,repeatedNormalizedGraphEntries:[...normalizedGraphs.values()].reduce((n,v)=>n+v.length-1,0),duplicates:[...normalizedGraphs].filter(([,v])=>v.length>1).map(([canonical,entries])=>({canonical,entries})),normalizationErrors};
const endSourceHashes=Object.fromEntries(paths.map(f=>[f,hash(path.join(js,f))]));
const sourceChanged=paths.filter(f=>sourceHashes[f]!==endSourceHashes[f]);
const notCorrect=rows.flatMap(r=>['en','zh'].filter(l=>!['correct','correct-refusal'].includes(r.languages[l].status)).map(l=>({id:r.id,population:r.population,language:l,status:r.languages[l].status})));
const invariantFailures=rows.flatMap(r=>['en','zh'].flatMap(l=>[...(r.languages[l].negativeJudgements||[]).filter(x=>!x.rejected).map(x=>({id:r.id,language:l,kind:'wrong-answer-leak',name:x.name})),...(r.languages[l].permutations||[]).filter(x=>!x.same).map(x=>({id:r.id,language:l,kind:'permutation',seed:x.seed}))]));
const complete=!notCorrect.length&&!invariantFailures.length&&!executionErrors.length&&!sourceChanged.length;
const report={scope:'Isolated offline current engine and actual application-input/CIP path; not native Windows EXE, Office, normative proof or English parse-back proof.',negativeTestScope:'Classifier counterexample string self-test only: negativeAnswers are passed as synthetic result.name strings to assessLanguage, not sent through the naming engine as perturbed structures. Legacy wrongAnswerChecks/Leaks fields are compatibility aliases.',permutationTestScope:'Actual naming-engine calls after semantic-preserving atom/bond/component storage permutations, counted separately from graph entities.',populationIdentity,input,inputSHA256,sourceRoot:root,sourceHashes,endSourceHashes,sourceChanged,selection:{packages:selection,population},summary:summarizeCases(cases),totals,complete,notCorrect,invariantFailures,executionErrors,rows};
fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2));
console.log(JSON.stringify({structures:rows.length,totals,complete,notCorrect: notCorrect.length,invariantFailures:invariantFailures.length,executionErrors:executionErrors.length,sourceChanged}));process.exitCode=complete?0:1;
