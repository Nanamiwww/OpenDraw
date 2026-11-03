// Offline application-input ring development checks; no browser/Office.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
const toolRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),root=path.resolve(process.env.OPENDRAW_NAMING_SOURCE||toolRoot),req=createRequire(import.meta.url);
const mod=f=>import(pathToFileURL(path.join(root,'frontend/dist/js',f)).href);
const RD=await req(path.join(root,'frontend/dist/lib/RDKit_minimal.js'))({locateFile:()=>path.join(root,'frontend/dist/lib/RDKit_minimal.wasm')});
(await mod('rdkit.js')).setRDKit(RD);
const {Doc}=await mod('model.js'),io=await mod('io.js'),namer=await mod('namer.js'),{nameStructure}=await mod('naming.js');
const rows=JSON.parse(fs.readFileSync(path.join(toolRoot,'tools/naming-major-acceptance/oracles-R01-R05.json'),'utf8')).rows;
if(rows.some(r=>r.split==='holdout'))throw Error('Development runner must not expose frozen holdout structures');
const {assessLanguage}=await import('./naming-major-acceptance/contract.mjs');
const results=[],checks=[];
const check=(ok,why)=>checks.push({ok,why});
function permute(input,turn){
 const n=input.atoms.length,order=Array.from({length:n},(_,i)=>(i+turn)%n);if(turn%2)order.reverse();
 const map=new Map(order.map((i,j)=>[i,j])),p={...input,atoms:order.map(i=>input.atoms[i]),bonds:[...input.bonds].reverse().map((b,i)=>({...b,a:map.get(i%2?b.b:b.a),b:map.get(i%2?b.a:b.b)})),cip:{...input.cip,atoms:(input.cip?.atoms||[]).map(([i,d])=>[map.get(i),d]),bonds:(input.cip?.bonds||[]).map(([a,b,d])=>[map.get(a),map.get(b),d])}};
 return p;
}
for(const r of rows){
 const d=new Doc();io.addMolToDoc(d,io.smilesToMol(r.smiles),{});
 const group=namer.namingGroups(d,[...d.atoms.keys()]);if(group.length!==1)throw Error(r.id+' group count');
 const inp=namer.namingInputGroup(d,group[0]);
 const result={id:r.id,smiles:r.smiles,input:!!inp.input,languages:{}};
 for(const l of ['en','zh']){
  const a=inp.input?nameStructure(inp.input,l):{ok:false,reason:inp.reason},role=r.languagePlan?.[l]?.role||r.roles?.[l]||r.role,reject=role==='reject'||r.languagePlan?.[l]?.expectedStatus==='refuse'||r.expectedStatus==='refuse'&&role!=='control';result.languages[l]={...a,expected:r[l]?.name,expectedStatus:reject?'refuse':'name',match:reject?!a.ok:a.ok&&a.name===r[l]?.name};
  check(reject?!a.ok:a.ok&&a.name===r[l]?.name,r.id+' '+l+' normative '+(reject?'refusal':'literal'));
  if(inp.input)for(const t of[1,2,3,5,7,11]){const b=nameStructure(permute(inp.input,t),l);check(b.ok===a.ok&&b.name===a.name,r.id+' '+l+' atom/bond reorder '+t);}
  const c={languagePlan:{[l]:{role:reject?'reject':'target',expectedStatus:reject?'refuse':'name',baselineStatus:'refused',normativeExpected:r[l]}}};
  for(const w of r.negativeAnswers[l])check(assessLanguage(c,l,{ok:true,name:w.name}).status==='wrong',r.id+' '+l+' deliberate wrong answer');
 }
 results.push(result);
}
for(const s of['P1C=CC=CC=CC1','B1C=CC=CC=CC1','[SiH2]1C=CC=CC=CC1','P1C=CPCC=C1','O=S1(=O)CCS(=O)(=O)CC1','O=S1CCCCCCC1','[18O]=S1CCCC1','C[P+]1(C)C=CC=C1','C1=CC2OC1c1ccccc12','O=[S@]1CC(C)CC1']){
 const d=new Doc();let inp;
 try{io.addMolToDoc(d,io.smilesToMol(s),{});const g=namer.namingGroups(d,[...d.atoms.keys()]);inp=namer.namingInputGroup(d,g[0]);}catch(e){check(false,'boundary valid input '+s+': '+e.message);continue;}
 for(const l of['en','zh']){const a=inp.input?nameStructure(inp.input,l):{ok:false,reason:inp.reason};check(!a.ok,'unsupported adjacent graph refused '+l+' '+s);}
}
const failures=checks.filter(c=>!c.ok),report={scope:'Development checks, not a holdout result or PIN proof',source:root,rows:results,checks,summary:{cases:results.length,checks:checks.length,failed:failures.length}};
const out=process.argv[2];if(out)fs.writeFileSync(out,JSON.stringify(report,null,2));
for(const r of results)console.log(r.id,JSON.stringify(r.languages));
console.log(JSON.stringify(report.summary));for(const c of failures)console.log('FAIL '+c.why);process.exitCode=failures.length?1:0;
