// Materializes independently authored graphs, never budget slots. No product
// naming engine import; bundled RDKit checks only concrete graph validity.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {validateCase,summarizeCases} from './contract.mjs';
import {oracleFiles,normalizeOracleBundle,mergeIndependentLanguage} from './normalize-oracles.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),req=createRequire(import.meta.url);
const RD=await req(path.join(root,'frontend/dist/lib/RDKit_minimal.js'))({locateFile:()=>path.join(root,'frontend/dist/lib/RDKit_minimal.wasm')});
const baselineAt=process.argv.indexOf('--baseline'),baseline=baselineAt<0?[]:JSON.parse(fs.readFileSync(process.argv[baselineAt+1],'utf8')).rows;
const files=oracleFiles(fs.readdirSync(here)),cases=[],sources={},ids=new Set(),byCanonical=new Map(),chineseCommitments=[];
for(const f of files){
  const o=normalizeOracleBundle(f,JSON.parse(fs.readFileSync(path.join(here,f),'utf8')));Object.assign(sources,o.sources);chineseCommitments.push(...o.chineseCommitments);
  for(const r of o.rows){
    if(ids.has(r.id))throw Error('duplicate ID '+r.id);ids.add(r.id);
    let m;
    try{
      m=RD.get_mol(r.smiles);if(!m)throw Error(r.id+' invalid structure');
      const canonical=m.get_smiles(),document=r.inputDocument||null,documentSHA256=document?crypto.createHash('sha256').update(JSON.stringify(document)).digest('hex'):null;
      const old=baseline.find(b=>b.canonical===canonical&&(document?b.documentSHA256===documentSHA256:!b.documentSHA256)),split=r.split||'dev',languagePlan={};
      if(split==='holdout'&&old)throw Error(r.id+' holdout duplicates the exposed old probe pool');
      for(const l of ['en','zh']){
        const b=old?.observed?.[l],normal=b&&typeof b.ok==='boolean'&&!b.error&&!b.stopped&&!b.timeout&&(b.ok?typeof b.name==='string'&&b.name.trim():typeof b.reason==='string'&&b.reason.trim()),status=normal?(b.ok?'named':'refused'):'not-run',declared=r.languagePlan?.[l]||{};
        const n=r[l],accepted=n?.reviewState==='verified'?[n.name,...n.acceptedAlternatives||[]]:[],baselineCorrect=b?.ok&&accepted.includes(b.name);
        const role=declared.role||r.roles?.[l]||r.role||(baselineCorrect?'control':'target');
        languagePlan[l]={baselineStatus:status,role,roleSource:declared.role||r.roles?.[l]||r.role?'explicit':'baseline-and-independent-oracle',expectedStatus:declared.expectedStatus||r.expectedStatus||(role==='reject'?'refuse':role==='model-gate'?'gated-name':'name'),normativeExpected:r[l]||null,negativeAnswers:r.negativeAnswers?.[l]||[],...(l==='zh'&&r.zhDraft?{draftExpected:r.zhDraft}:{}),...(declared.gate?{gate:declared.gate}:{})};
      }
      const c={id:r.id,package:r.package,crossPackages:r.crossPackages||[],ruleFamily:r.ruleFamily,skeletonGroup:r.skeletonGroup,population:r.population||'formal',split,input:{smiles:r.smiles,canonical,grouping:r.smiles.includes('.')?'single-record':'connected',chemicalInterfaceVersion:1,...(document?{document,documentSHA256,canonicalMeaning:'SMILES projection only; enhanced document semantics are retained separately'}:{})},provenance:r.provenance||{kind:r.en?.proofMode?.startsWith('rule-derived')?'rule-derived':'primary-rule-example',origin:f,selection:'independently authored before corresponding product probe'},exposure:{engineRun:!!old,usedForTuning:split==='dev'},languagePlan,...(old?{baselineProbeId:old.id,observed:old.observed}:{})};
      const errors=validateCase(c);if(errors.length)throw Error(errors.join('\n'));
      const existing=byCanonical.get(canonical);
      if(existing&&existing.population==='formal'&&c.population==='formal'){
        if(existing.input.document||c.input.document)throw Error(c.id+' imported document semantics collide with '+existing.id+'; do not silently merge enhanced stereochemical entities by a plain projection');
        if(existing.split==='holdout'||c.split==='holdout')throw Error(c.id+' holdout duplicates an authored structure');
        for(const l of ['en','zh']){
          existing.languagePlan[l].normativeExpected=mergeIndependentLanguage(existing.languagePlan[l].normativeExpected,c.languagePlan[l].normativeExpected,c.id,l);
          existing.languagePlan[l].negativeAnswers.push(...c.languagePlan[l].negativeAnswers);
        }
        existing.crossPackages=[...new Set([...existing.crossPackages,c.package,...c.crossPackages])].filter(p=>p!==existing.package);
        existing.duplicateSources=[...existing.duplicateSources||[],{id:c.id,package:c.package,origin:f}];
      }else{cases.push(c);if(c.population==='formal')byCanonical.set(canonical,c);}
    }finally{m?.delete();}
  }
}
for(const z of chineseCommitments){let m;try{m=RD.get_mol(z.smiles);if(!m)throw Error('invalid Chinese commitment graph');const c=byCanonical.get(m.get_smiles());if(c){c.languagePlan.zh.normativeExpected=mergeIndependentLanguage(c.languagePlan.zh.normativeExpected,z.zh,c.id,'zh');c.languagePlan.zh.negativeAnswers.push(...z.negativeAnswers);}}finally{m?.delete();}}
for(const c of cases)for(const l of ['en','zh']){const p=c.languagePlan[l],n=p.normativeExpected,b=c.observed?.[l];if(p.roleSource==='baseline-and-independent-oracle'&&p.expectedStatus==='name')p.role=b?.ok&&n?.reviewState==='verified'&&[n.name,...n.acceptedAlternatives||[]].includes(b.name)?'control':'target';}
const summary=summarizeCases(cases),formal=cases.filter(c=>c.population==='formal'),readiness={};
for(const l of ['en','zh'])readiness[l]={verified:formal.filter(c=>c.languagePlan[l].normativeExpected?.reviewState==='verified').length,pending:formal.filter(c=>c.languagePlan[l].expectedStatus==='name'&&c.languagePlan[l].normativeExpected?.reviewState!=='verified').length};
fs.writeFileSync(path.join(here,'cases-dev.json'),JSON.stringify({schemaVersion:'1.0.0',sources,readiness,summary,cases},null,2));
const budget=JSON.parse(fs.readFileSync(path.join(here,'budget.json'),'utf8'));
budget.materializedFormalCases=formal.length;
budget.materializedCoverageCases=cases.filter(c=>c.population==='coverage').length;
budget.normativelyCompleteBilingualCases=formal.filter(c=>['en','zh'].every(l=>c.languagePlan[l].expectedStatus==='refuse'||c.languagePlan[l].normativeExpected?.reviewState==='verified')).length;
for(const p of budget.packages)p.materializedFormalCases=formal.filter(c=>c.package===p.package).length;
fs.writeFileSync(path.join(here,'budget.json'),JSON.stringify(budget,null,2));
console.log(JSON.stringify({structures:cases.length,formalStructures:formal.length,coverageStructures:budget.materializedCoverageCases,readiness,bilingualComplete:budget.normativelyCompleteBilingualCases,remainingStructuralConstruction:900-formal.length},null,2));
