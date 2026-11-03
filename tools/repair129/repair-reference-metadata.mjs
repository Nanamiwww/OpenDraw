// Explicit metadata-only repair. Product output is never read; no oracle
// names, alternatives, roles, inputs or negative answers are modified.
import fs from'node:fs';import path from'node:path';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
import{normalizeOracleBundle}from'../naming-major-acceptance/normalize-oracles.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),dir=path.resolve(here,'../naming-major-acceptance'),reportPath=path.join(here,'reference-repair-original-fields.json');
if(fs.existsSync(reportPath))throw Error('Metadata repair already applied; preserve its original fields');
const hash=b=>createHash('sha256').update(b).digest('hex'),changes=[],beforeHashes={},afterHashes={};
const read=file=>{const bytes=fs.readFileSync(path.join(dir,file));beforeHashes[file]=hash(bytes);return JSON.parse(bytes);};
const write=(file,value)=>{fs.writeFileSync(path.join(dir,file),JSON.stringify(value,null,2)+'\n');afterHashes[file]=hash(fs.readFileSync(path.join(dir,file)));};
const obsolete='Chinese expectations are gated pending the required CCS pages.';
const updated='Chinese commitments were subsequently completed in the existing chineseSources CCS2017 chapter/page references; these are rule-derived commitments, not literal book examples or fresh independent certification.';
const author=read('f01-oracles.json');if(!author.provenance.includes(obsolete)||!author.chineseSources?.length)throw Error('Expected original pending/evidence relationship changed');
const old=author.provenance;author.provenanceHistory=[...author.provenanceHistory||[],{state:'original-before-Chinese-evidence-completed',text:old}];author.provenance=old.replace(obsolete,updated);changes.push({file:'f01-oracles.json',pointer:'/provenance',before:old,after:author.provenance,kind:'stale-present-tense-only'});write('f01-oracles.json',author);
const current=read('cases-dev.json'),protectedFields=value=>JSON.stringify(value.cases.map(c=>({id:c.id,input:c.input,population:c.population,split:c.split,languages:Object.fromEntries(['en','zh'].map(l=>[l,{...c.languagePlan[l],normativeExpected:c.languagePlan[l].normativeExpected?{name:c.languagePlan[l].normativeExpected.name,acceptedAlternatives:c.languagePlan[l].normativeExpected.acceptedAlternatives,reviewState:c.languagePlan[l].normativeExpected.reviewState,sourceRefs:c.languagePlan[l].normativeExpected.sourceRefs}:null}]))}))),protectedBefore=protectedFields(current);
for(const file of ['oracles-F01-dev.json','oracles-F02-dev.json']){
 const original=read(file),normalized=normalizeOracleBundle(file,original),key=file+':Chinese',source=normalized.sources[key];
 if(!source.evidence?.length||!source.sharedSourceFallback)throw Error('Missing shared CCS fallback '+file);
 changes.push({file:'cases-dev.json',pointer:'/sources/'+key,before:current.sources[key],after:source,kind:'restore-shared-original-author-CCS-reference'});current.sources[key]=source;
}
const enKey='f01-oracles.json:English';if(current.sources[enKey].scope.includes(obsolete)){const prev=current.sources[enKey].scope;current.sources[enKey].scope=prev.replace(obsolete,updated);changes.push({file:'cases-dev.json',pointer:'/sources/'+enKey+'/scope',before:prev,after:current.sources[enKey].scope,kind:'stale-present-tense-only'});}
const pendingCaseIDs=[];
function fix(node,pointer,id){if(!node||typeof node!=='object')return;for(const [k,v]of Object.entries(node)){const p=pointer+'/'+k;if(k==='derivation'&&typeof v==='string'&&v.includes(obsolete)){node[k]=v.replace(obsolete,updated);changes.push({file:'cases-dev.json',id,pointer:p,before:v,after:node[k],kind:'stale-present-tense-only'});if(!pendingCaseIDs.includes(id))pendingCaseIDs.push(id);}else if(v&&typeof v==='object')fix(v,p,id);}}
for(const c of current.cases)fix(c.languagePlan,'/cases/'+c.id+'/languagePlan',c.id);
if(pendingCaseIDs.length!==17)throw Error('Expected17 obsolete present-tense rows, got'+pendingCaseIDs.length);
if(protectedBefore!==protectedFields(current))throw Error('Names/roles/inputs/negative answers changed');write('cases-dev.json',current);
const report={scope:'Reference chain/present-tense metadata maintenance only. 121 existing resolvable entries are not removed; 16 shared-source entries restored. No independent certification of all553 names; no chemical gold/role/input/negative answer changes.',changedSourceObjects:2,affectedSharedSourceRows:16,stalePresentTenseRows:17,pendingCaseIDs,beforeHashes,afterHashes,changes,protectedChemicalCommitmentsUnchanged:true,historicalFrozenPopulationsUntouched:true};
fs.writeFileSync(reportPath,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({changedSourceObjects:2,affectedSharedSourceRows:16,stalePresentTenseRows:17,protectedChemicalCommitmentsUnchanged:true}));
