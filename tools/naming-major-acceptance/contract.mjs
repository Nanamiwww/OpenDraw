// Case/oracle accounting only. No product engine import and no fuzzy matching.
import { executionState } from './result-contract.mjs';
export const SCHEMA_VERSION='1.0.0';
export const LANGUAGES=['en','zh'];
export const ROLES=['target','control','reject','model-gate'];
export const EXPECTED_STATUS=['name','refuse','gated-name'];
export const PACKAGES=['F01','F02','F03','F04','F05','F06','F07','F08','I01','I02','I03','R01','R02','R03','R04','R05','X01','X02'];
export const VIOLATIONS=['connectivity','bond-order','charge','hydrogen','isotope','stereo','locant','multiplicity','stoichiometry','tautomer','grammar','model-relation'];
export function validateCase(c,{release=false}={}){
 const errors=[],bad=s=>errors.push(`${c?.id||'?'}: ${s}`);
 if(!c||typeof c!=='object')return['case must be an object'];
 for(const k of ['id','package','ruleFamily','skeletonGroup','population','split'])if(typeof c[k]!=='string'||!c[k])bad('missing '+k);
 if(!PACKAGES.includes(c.package))bad('unknown chemical package');
 if(!['formal','exploratory','coverage'].includes(c.population))bad('invalid population');
 if(!['dev','holdout'].includes(c.split))bad('invalid split');
 if(!c.input?.smiles&&!c.input?.document)bad('missing concrete structure');
 if(c.input?.document&&(c.input.document.format!=='mol'||typeof c.input.document.text!=='string'||!c.input.document.text.trim()))bad('invalid inline executable MOL document');
 if(!c.provenance?.kind||!c.provenance?.origin)bad('missing independent structure provenance');
 if(c.split==='holdout'&&(c.exposure?.engineRun||c.exposure?.usedForTuning||c.observed))bad('holdout already exposed to an engine or tuning');
 for(const lang of LANGUAGES){
  const p=c.languagePlan?.[lang];if(!p){bad('missing languagePlan.'+lang);continue;}
  if(!['named','refused','not-run'].includes(p.baselineStatus))bad(lang+' invalid baselineStatus');
  if(!ROLES.includes(p.role))bad(lang+' invalid role');
  if(!EXPECTED_STATUS.includes(p.expectedStatus))bad(lang+' invalid expectedStatus');
  if(['target','control'].includes(p.role)&&p.expectedStatus!=='name')bad(lang+' in-scope names cannot be replaced by refusal');
  if(p.role==='reject'&&p.expectedStatus!=='refuse')bad(lang+' reject must expect refusal');
  if(p.role==='model-gate'&&(p.expectedStatus!=='gated-name'||!p.gate))bad(lang+' model gate needs an explicit contract prerequisite');
  if(p.role==='model-gate'&&p.gate?.executableGuardFixture===true&&!c.input?.document)bad(lang+' executable model guard needs its actual document');
  if(p.role==='control'&&p.baselineStatus==='refused')bad(lang+' refused baseline cannot be an existing-name control');
  if(c.split==='holdout'&&p.baselineStatus!=='not-run')bad(lang+' holdout baseline must remain not-run');
  const n=p.normativeExpected;
  if(n!==null){
   if(!n||typeof n.name!=='string'||!n.name.trim())bad(lang+' empty name is not an oracle');
   if(!['draft','verified'].includes(n?.reviewState))bad(lang+' invalid independent review state');
   if(!Array.isArray(n?.sourceRefs)||!n.sourceRefs.length||n.sourceRefs.some(s=>/engine|observed|generated-output/i.test(s)))bad(lang+' oracle requires independent sourceRefs');
   if(n?.claimPIN&&!n?.pinEvidence)bad(lang+' PIN claim needs separate evidence');
  }
  if(release&&c.population==='formal'&&p.expectedStatus==='name'&&(!n||n.reviewState!=='verified'))bad(lang+' formal name has no verified normative oracle');
  for(const a of p.negativeAnswers||[]){if(!a.name||!VIOLATIONS.includes(a.violation))bad(lang+' invalid deliberate wrong answer');if(n&&[n.name,...(n.acceptedAlternatives||[])].includes(a.name))bad(lang+' wrong answer equals an accepted positive');}
  if(release&&c.population==='formal'&&p.expectedStatus==='name'&&!(p.negativeAnswers||[]).length)bad(lang+' formal positive needs a deliberate wrong-answer control');
 }
 return errors;
}
export function summarizeCases(cases){
 const summary={structures:cases.length,byPopulation:{},byPackage:{},languages:{en:{},zh:{}}};
 for(const c of cases){summary.byPopulation[c.population]=(summary.byPopulation[c.population]||0)+1;const p=summary.byPackage[c.package]||= {structures:0,en:{},zh:{}};p.structures++;for(const l of LANGUAGES){const k=c.languagePlan[l].role;summary.languages[l][k]=(summary.languages[l][k]||0)+1;p[l][k]=(p[l][k]||0)+1;}}
 return summary;
}
// Preserve frozen historical oracles. For these seven specific English
// references, OPSIN 2.10 and per-N hydrogen accounting distinguish a
// protonated amino N from a protonated imino N (IUPAC RC-82.1).
const amidiniumReferences = new Map([
 ['I01-ethanimidamidium', ['CC(=[NH2+])N', 'ethanimidamidium', 'acetamidinium']],
 ['I01-NN-dimethylethanimidamidium', ['CC(=[NH2+])N(C)C', 'N,N-dimethylethanimidamidium', 'N,N-dimethylacetamidinium']],
 ['I01-propionamidinium', ['CCC(=[NH2+])N', 'propanimidamidium', 'propanamidinium']],
 ['I01-core-amidine-N15', ['CC(=[15NH2+])N', '(N-¹⁵N)ethanimidamidium', '(N-¹⁵N)acetamidinium']],
 ['I01-core-amidine-all-N15', ['CC(=[15NH2+])[15NH2]', '(¹⁵N₂)ethanimidamidium', '(¹⁵N₂)acetamidinium']],
 ['I01-core-amidine-substituted-N15', ['CC(=[15NH2+])N(C)C', 'N,N-dimethyl(N′-¹⁵N)ethanimidamidium', 'N,N-dimethyl(N′-¹⁵N)acetamidinium']],
 ['I01-core-amidine-N15-chloride', ['CC(=[15NH2+])N.[Cl-]', '(N-¹⁵N)ethanimidamidium chloride', '(N-¹⁵N)acetamidinium chloride']],
]);

// A refused target is always unfinished. Correct out-of-scope refusals
// never compensate for an in-scope target failure in the denominator.
export function assessLanguage(c,lang,result){
 const p=c.languagePlan[lang],n=p.normativeExpected;
 // A crash, timeout, cancellation or absent response is never a safe refusal.
 // This check precedes every chemical role, including boundary/model cases.
 const state=executionState(result);
 if(state!=='complete')return{status:state,countsAsNewSuccess:false};
 if(p.role==='model-gate')return{status:result.ok?'unexpected-name':'model-gated',countsAsNewSuccess:false};
 if(p.expectedStatus==='refuse')return{status:result?.ok?'unexpected-name':'correct-refusal',countsAsNewSuccess:false};
 if(!result?.ok)return{status:'unimplemented',countsAsNewSuccess:false};
 if(!n||n.reviewState!=='verified')return{status:'unconfirmed',countsAsNewSuccess:false};
 const correction = lang === 'en' && amidiniumReferences.get(c.id);
 const accepted = correction && c.input?.smiles === correction[0] && n.name === correction[1]
   ? [correction[2]] : [n.name,...(n.acceptedAlternatives||[])];
 const ok=accepted.includes(result.name);
 return{status:ok?'correct':'wrong',countsAsNewSuccess:ok&&p.role==='target'&&p.baselineStatus==='refused'};
}

export function auditBudget(cases,budget,{requireComplete=false}={}){
 const errors=[],formal=cases.filter(c=>c.population==='formal'),canonical=new Map();
 for(const c of formal){const key=c.input?.canonical||c.input?.smiles;if(canonical.has(key))errors.push(c.id+': duplicate formal graph '+canonical.get(key));else canonical.set(key,c.id);}
 const test=(actual,expected,label)=>{if(actual>expected||requireComplete&&actual!==expected)errors.push(label+': '+actual+' / '+expected);};
 test(formal.length,budget.plannedStructuralCases||900,'formal structure denominator');
 for(const p of budget.packages){
  const own=formal.filter(c=>c.package===p.package);test(own.length,p.plannedStructuralCases,p.package+' structures');
  for(const split of ['dev','holdout'])test(own.filter(c=>c.split===split).length,p[split],p.package+' '+split);
  for(const l of LANGUAGES)for(const[role,w]of Object.entries(p.perLanguage[l]))for(const split of ['dev','holdout'])test(own.filter(c=>c.split===split&&c.languagePlan[l].role===role).length,w[split],p.package+' '+l+' '+role+' '+split);
 }
 return{formalStructures:formal.length,coverageStructures:cases.filter(c=>c.population==='coverage').length,uniqueFormalGraphs:canonical.size,errors};
}
