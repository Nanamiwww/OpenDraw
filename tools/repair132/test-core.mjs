// Portable audit assertions, not a product fix or a list of preferred names.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
const args=process.argv.slice(2),o={};
for(let i=0;i<args.length;i+=2){if(!['--source','--fixtures','--out'].includes(args[i])||!args[i+1])throw Error('Usage: node core-reproduce131.mjs --source <OpenDraw> --fixtures <actual130-ion-fixtures> --out <new.json>');o[args[i]]=args[i+1];}
if(Object.keys(o).length!==3)throw Error('All explicit arguments are required');
const source=fs.realpathSync(o['--source']),fixtures=fs.realpathSync(o['--fixtures']),output=path.resolve(o['--out']);
const inside=(p,r)=>{const rel=path.relative(r,p);return !rel||!rel.startsWith('..')&&!path.isAbsolute(rel);};
if(inside(output,source)||inside(output,fixtures)||fs.existsSync(output))throw Error('Protect original source, fixtures and existing output');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const fingerprints=()=>Object.fromEntries(fs.readdirSync(path.join(source,'frontend/dist/js')).filter(f=>f.endsWith('.js')).sort().map(f=>[f,sha(fs.readFileSync(path.join(source,'frontend/dist/js',f)))]));
const before=fingerprints(),mod=f=>import(pathToFileURL(path.join(source,f)).href);
const {createRuntime}=await mod('tools/naming-major-acceptance/runtime.mjs'),rt=await createRuntime(source);
const {Doc}=await mod('frontend/dist/js/model.js'),{nameStale}=await mod('frontend/dist/js/identity.js');
const results=[];
function record(id,assertion,passed,observed){results.push({id,assertion,status:passed?'assertion-met':'assertion-unmet',observed});}
function attempt(id,fn){try{fn();}catch(e){results.push({id,status:'exception',error:e.stack});}}
for(const lang of ['en','zh'])attempt('sulfur-'+lang,()=>{
 const sulfur=rt.name('O=C(N)NNC(=S)NN',lang),oxygen=rt.name('O=C(N)NNC(=O)NN',lang);
 record('sulfur-'+lang,'Distinct S/O graphs must not both succeed with identical names; no unique PIN/Chinese gold assumed.',!(sulfur.ok&&oxygen.ok&&sulfur.name===oxygen.name),{sulfur,oxygen});
});
for(const smiles of ['[NH3+]NC=O','[Cl-].[NH3+]NC=O','[O+](C)(C)C=O'])for(const lang of ['en','zh'])attempt('formyl-'+smiles+'-'+lang,()=>{
 const actual=rt.name(smiles,lang);record('formyl-'+smiles+'-'+lang,'Actual130 supported true-formyl boundary should remain supported; old control evidence is packaged separately.',actual.ok===true,{smiles,lang,actual});
});
for(const smiles of ['NNC(=O)[O-]','[Na+].NNC(=O)[O-]'])for(const lang of ['en','zh'])attempt('anion-'+smiles+'-'+lang,()=>{
 const actual=rt.name(smiles,lang);record('anion-'+smiles+'-'+lang,'Unsupported valid input may refuse normally, but must not return an internal error.',actual.error!==true,{smiles,lang,actual});
});
for(let n=1;n<=4;n++)attempt('legacy-'+n,()=>{
 const f=path.join(fixtures,`actual130-ion-${String(n).padStart(2,'0')}.chemdoc`),bytes=fs.readFileSync(f),doc=Doc.fromJSON(JSON.parse(bytes));
 for(const t of doc.texts.values())if(t.gen){
  const stale=nameStale(doc,t),wrong=n<=2;
  record(`legacy-${n}-${t.gen.lang}`,wrong?'Known actual130 wrong ion name must expire for its unchanged graph.':'Same-text actual130 true-formyl control must remain valid.',wrong?stale==='rules':stale===null,{file:f,sha256:sha(bytes),text:t.text,language:t.gen.lang,stale});
  const plainDoc=Doc.fromJSON(doc.toJSON()),plain=plainDoc.texts.get(t.id);delete plain.gen;const plainStale=nameStale(plainDoc,plain);
  record(`plain-${n}-${t.gen.lang}`,'Ordinary unbound same-text control must remain valid.',plainStale===null,{stale:plainStale});
 }
});
for(const smiles of ['NNC(=S)NN','O=CNNC=O','[NH3+]NC(C)=O'])for(const lang of ['en','zh'])attempt('control-'+smiles+'-'+lang,()=>{
 const actual=rt.name(smiles,lang);record('control-'+smiles+'-'+lang,'Independently preserved supported neighboring control.',actual.ok===true,{smiles,lang,actual});
});
const after=fingerprints(),changed=Object.keys(before).filter(k=>before[k]!==after[k]);
const counts=Object.fromEntries(['assertion-met','assertion-unmet','exception'].map(s=>[s,results.filter(x=>x.status===s).length]));
const report={scope:'Original engine/model audit with explicit source/fixture/output paths. No source mutation, EXE/Office/desktop/registry/clipboard or molecule upload. Exit1 indicates unmet original131 assertions, not a release pass.',source,fixtures,results,counts,sourceBefore:before,sourceAfter:after,sourceChanged:changed};
fs.writeFileSync(output,JSON.stringify(report,null,2),{flag:'wx'});console.log(JSON.stringify({counts,sourceChanged:changed}));process.exitCode=counts['assertion-unmet']||counts.exception||changed.length?1:0;
