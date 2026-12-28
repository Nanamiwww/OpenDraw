// Offline application-input ring development checks; no browser/Office.
import {ringRevisions} from './rule22/revisions.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {makeSame} from './naming-acceptance/classify.mjs';
const toolRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),root=path.resolve(process.env.OPENDRAW_NAMING_SOURCE||toolRoot),req=createRequire(import.meta.url);
const mod=f=>import(pathToFileURL(path.join(root,'frontend/dist/js',f)).href);
const RD=await req(path.join(root,'frontend/dist/lib/RDKit_minimal.js'))({locateFile:()=>path.join(root,'frontend/dist/lib/RDKit_minimal.wasm')});
(await mod('rdkit.js')).setRDKit(RD);
const {Doc}=await mod('model.js'),io=await mod('io.js'),namer=await mod('namer.js'),{nameStructure,NAMING_VERSION}=await mod('naming.js');
const rows=JSON.parse(fs.readFileSync(path.join(toolRoot,'tools/naming-major-acceptance/oracles-R01-R05.json'),'utf8')).rows;
if(rows.some(r=>r.split==='holdout'))throw Error('Development runner must not expose frozen holdout structures');
const {assessLanguage}=await import('./naming-major-acceptance/contract.mjs');
const results=[],checks=[];
const check=(ok,why)=>checks.push({ok,why});
// These same development graphs acquired exact bilingual references in
// repair137/naming-matrix-frozen.json, B-23, B-27 and B-25. Keep the old
// refusal fixture intact for historical engine comparisons. The additional
// adjacent-graph control below includes B-23 a second time.
const bridge137 = new Map([
 ['C1=CC2OC1c1ccccc12',{en:'1,4-dihydro-1,4-epoxynaphthalene',zh:'1,4-二氢-1,4-氧桥萘'}],
 ['C1=CC2NC1c1ccccc12',{en:'1,4-dihydro-1,4-epiminonaphthalene',zh:'1,4-二氢-1,4-亚氨桥萘'}],
 ['C1=CC2SC1c1ccccc12',{en:'1,4-dihydro-1,4-epithionaphthalene',zh:'1,4-二氢-1,4-硫桥萘'}],
]);
const newerReference = smiles => (NAMING_VERSION >= 22 && ringRevisions.get(smiles)) ||
  (NAMING_VERSION >= 13 ? bridge137.get(smiles) : null);
// Chinese names derived from CCS 2017 sections 2.3, 3.3.3.1 (table 3-5),
// 3.5 and 5.4.3. English names were separately parsed by OPSIN 2.10.0.
const r18 = new Map([
 ['M0-R01-boundary-06',{en:'1-methyl-1H-1-benzophosphole',zh:'1-甲基-1H-1-苯并磷杂环戊熳',parsed:'CP1C=CC2=C1C=CC=C2'}],
 ['M0-R05-boundary-03',{en:'1-(1H-pyrrol-2-yl)azet-2(1H)-one',zh:'1-(1H-吡咯-2-基)氮杂环丁熳-2(1H)-酮',parsed:'N1C(=CC=C1)N1C(C=C1)=O'}],
]);
const sameStructure=makeSame(RD);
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
 const reference18=NAMING_VERSION>=18&&r18.get(r.id);
 if(NAMING_VERSION>=22 && ringRevisions.has(r.smiles))
  check(sameStructure(r.smiles,ringRevisions.get(r.smiles).parsed),r.id+' OPSIN structural identity');
 if(reference18)check(sameStructure(r.smiles,reference18.parsed),r.id+' OPSIN structure');
 for(const l of ['en','zh']){
  const a=inp.input?nameStructure(inp.input,l):{ok:false,reason:inp.reason};
  // The old boundary predates the phosphole family. OPSIN 2.10 returns
  // the same graph for the English reference. The Chinese oracle is separate.
  const phosphole = NAMING_VERSION >= 17 && r.smiles === 'CP1C=CC2=CC=CC=C12' && l === 'en';
  const later = reference18 || (phosphole ? {en:'1-methyl-1H-1-benzophosphole'} : newerReference(r.smiles));
  const expected = later ? {name:later[l],reviewState:'verified'} : r[l];
  const role=r.languagePlan?.[l]?.role||r.roles?.[l]||r.role;
  const reject=!later&&(role==='reject'||r.languagePlan?.[l]?.expectedStatus==='refuse'||r.expectedStatus==='refuse'&&role!=='control');
  const match=reject?!a.ok&&!a.error:a.ok&&a.name===expected?.name;
  result.languages[l]={...a,expected:expected?.name,expectedStatus:reject?'refuse':'name',match};
  check(match,r.id+' '+l+' normative '+(reject?'refusal':'literal'));
  if(inp.input)for(const t of[1,2,3,5,7,11]){const b=nameStructure(permute(inp.input,t),l);check(b.ok===a.ok&&b.name===a.name,r.id+' '+l+' atom/bond reorder '+t);}
  const c={languagePlan:{[l]:{role:reject?'reject':'target',expectedStatus:reject?'refuse':'name',baselineStatus:'refused',normativeExpected:expected}}};
  for(const w of r.negativeAnswers[l])check(assessLanguage(c,l,{ok:true,name:w.name}).status==='wrong',r.id+' '+l+' deliberate wrong answer');
 }
 results.push(result);
}
for(const s of['P1C=CC=CC=CC1','B1C=CC=CC=CC1','[SiH2]1C=CC=CC=CC1','P1C=CPCC=C1','O=S1(=O)CCS(=O)(=O)CC1','O=S1CCCCCCC1','[18O]=S1CCCC1','C[P+]1(C)C=CC=C1','C1=CC2OC1c1ccccc12','O=[S@]1CC(C)CC1',...(NAMING_VERSION>=18?['C1=CC2[17O]C1c1ccccc12']:[])]){
 const d=new Doc();let inp;
 try{io.addMolToDoc(d,io.smilesToMol(s),{});const g=namer.namingGroups(d,[...d.atoms.keys()]);inp=namer.namingInputGroup(d,g[0]);}catch(e){check(false,'boundary valid input '+s+': '+e.message);continue;}
 const later=newerReference(s);
 for(const l of['en','zh']){const a=inp.input?nameStructure(inp.input,l):{ok:false,reason:inp.reason};check(later?a.ok&&a.name===later[l]:!a.ok&&!a.error,'adjacent graph '+(later?'literal ':'refusal ')+l+' '+s);}
}
// Rebuild the supported Chinese and English names through the same offline path as
// Ctrl+Shift+N and compare molecular graphs with the original inputs.
if(NAMING_VERSION>=22){
 const {readName}=await mod('opsin.js');
 const read=async f=>fs.readFileSync(path.join(root,'frontend/dist/lib/opsin',f));
 const named=results.filter(r=>r.languages.zh.ok&&r.languages.en.ok);
 check(named.length>=167,'development ring coverage');
 for(const r of named)for(const lang of ['zh','en']){
  const rev=await readName(r.languages[lang].name,read);
  check(!!rev.smiles&&!rev.ambiguous&&sameStructure(r.smiles,rev.smiles),r.id+' '+lang+' structural round trip');
 }
}
const failures=checks.filter(c=>!c.ok),report={scope:'Development checks, not a holdout result or PIN proof',source:root,rows:results,checks,summary:{cases:results.length,checks:checks.length,failed:failures.length}};
const out=process.argv[2];if(out)fs.writeFileSync(out,JSON.stringify(report,null,2));
for(const r of results)console.log(r.id,JSON.stringify(r.languages));
console.log(JSON.stringify(report.summary));for(const c of failures)console.log('FAIL '+c.why);process.exitCode=failures.length?1:0;
