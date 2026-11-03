// Data adapter only: original independent expectations remain in their author
// files. This does not consult the product engine or infer name equivalence.
const postExposureCoverageFiles = new Set(['postblind-sulfenamide-oracles.json', 'postblind-sulfenamide-adjacent-oracles.json']);
export const oracleFiles=names=>names.filter(f=>!/holdout|heldout|sealed/i.test(f)&&(f==='first-oracles.json'||/^oracles-.*\.json$/.test(f)||/^[fix]\d\d-oracles\.json$/.test(f)||postExposureCoverageFiles.has(f))).sort((a,b)=>a==='first-oracles.json'?-1:b==='first-oracles.json'?1:a.localeCompare(b));
const negatives=(xs,violation='connectivity')=>(xs||[]).map(x=>typeof x==='string'?{name:x,violation,reason:'Independent deliberate wrong answer preserved from author fixture.'}:x);
export function normalizeOracleBundle(file,o){
  const sources=Array.isArray(o.sources)?{}:{...o.sources};
  const enRef=file+':English',zhRef=file+':Chinese';
  if(!o.rows){
    sources[enRef]={origin:file,urls:Array.isArray(o.sources)?o.sources:[],scope:o.provenance||o.scope||'Independent author English commitment',verificationOwner:'original oracle author; adapter does not verify chemistry'};
    // Some author bundles use a shared English/Chinese sources array. Keep
    // its CCS entries when no Chinese-only array exists; dropping this field
    // loses a reference chain, while copying it is not fresh certification.
    const sharedCCS=Array.isArray(o.sources)?o.sources.filter(s=>typeof s==='string'&&/CCS|中国化学会/.test(s)):[];
    sources[zhRef]={origin:file,evidence:o.chineseSources||(sharedCCS.length?sharedCCS.map(reference=>({reference,scope:'Shared original-author source restored by the adapter; not a new independent review.'})):o.provenance||o.scope),...(sharedCCS.length&&!o.chineseSources?{sharedSourceFallback:true}:{}),verificationOwner:'original oracle author; adapter does not verify chemistry'};
  }
  const zhs=(o.chineseOracles||[]).map(c=>({smiles:c.smiles,zh:{name:c.zh,acceptedAlternatives:c.zh_alt||[],sourceRefs:[zhRef],reviewState:'verified',claimPIN:false,proofMode:'independent-author-rule-commitment',derivation:c.proof||o.provenance},negativeAnswers:negatives(c.badZh)}));
  const rows=(o.rows||o.cases||[]).map(c=>{
    const packageId=c.package||o.package||c.id?.match(/^([FIXR]\d{2})(?:-|:)/)?.[1]||file.match(/([fixr]\d{2})/i)?.[1]?.toUpperCase();
    const norm=(l)=>{const n=c[l];if(!n)return null;if(typeof n==='object')return{...n,acceptedAlternatives:n.acceptedAlternatives||n.allowedAlternatives||[]};return{name:n,acceptedAlternatives:c[l+'_alt']||[],sourceRefs:[l==='en'?enRef:zhRef],reviewState:'verified',claimPIN:false,proofMode:'independent-author-rule-commitment',derivation:c.proof||o.provenance};};
    const z=zhs.find(x=>x.smiles===c.smiles),en=norm('en'),zh=norm('zh')||z?.zh||null;
    return{...c,package:packageId,ruleFamily:c.ruleFamily||c.family||packageId+'-combination',skeletonGroup:c.skeletonGroup||c.family||c.ruleFamily||packageId+'-authored-graph',en,zh,negativeAnswers:{en:negatives(c.negativeAnswers?.en||c.badEn||c.bad),zh:negatives(c.negativeAnswers?.zh||c.badZh||z?.negativeAnswers)}};
  });
  return{sources,rows,chineseCommitments:zhs};
}
export function mergeIndependentLanguage(existing,addition,id,language){
  if(!addition)return existing;
  if(!existing||existing.reviewState!=='verified')return addition;
  if(addition.reviewState!=='verified')return existing;
  const a=new Set([existing.name,...existing.acceptedAlternatives||[]]),b=[addition.name,...addition.acceptedAlternatives||[]];
  if(!b.some(n=>a.has(n)))throw Error(id+' conflicting independent '+language+' names: '+existing.name+' / '+addition.name);
  return{...existing,sourceRefs:[...new Set([...existing.sourceRefs,...addition.sourceRefs])],independentEvidence:[...existing.independentEvidence||[],addition]};
}
