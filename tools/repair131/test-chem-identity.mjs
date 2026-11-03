import fs from'node:fs';import path from'node:path';import crypto from'node:crypto';import{fileURLToPath,pathToFileURL}from'node:url';import{createRuntime,permuteInput}from'../naming-major-acceptance/runtime.mjs';
const args=process.argv.slice(2),here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(args.includes('--source')?args[args.indexOf('--source')+1]:path.join(here,'../..')),mod=f=>import(pathToFileURL(path.join(root,'frontend/dist/js',f)).href);
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),sourceHashes=()=>Object.fromEntries(['naming.js','identity.js','model.js','namer.js'].map(f=>[f,hash(path.join(root,'frontend/dist/js',f))]));const sourceBefore=sourceHashes();
const {Doc,History}=await mod('model.js'),RDK=await mod('rdkit.js'),{nameStale,nameRuleCheckPending,nameSrc}=await mod('identity.js'),{namingInputGroup}=await mod('namer.js');
const rt=await createRuntime(root),RD=RDK.rdkit(),fixtures=JSON.parse(fs.readFileSync(path.join(here,'fixtures/provenance.json'))),checks=[];
const check=(id,actual,expected)=>checks.push({id,ok:JSON.stringify(actual)===JSON.stringify(expected),actual,expected});
for(const row of fixtures.rows)for(const lang of['en','zh']){
 if(!row.names[lang].ok)continue;
 const load=()=>Doc.fromJSON(JSON.parse(fs.readFileSync(path.join(here,'fixtures',row.file)))),find=d=>[...d.texts.values()].find(t=>t.gen?.lang===lang);let doc=load(),t=find(doc),saved=JSON.stringify(doc.toJSON());const label=row.id+'/'+lang;
 check(label+'/real129-provenance',[t.gen.ver,t.gen.eng],[8,'OpenDraw 1.0.29']);check(label+'/loaded',nameStale(doc,t),row.expectedStale);check(label+'/load-is-read-only',JSON.stringify(doc.toJSON()),saved);
 RDK.setRDKit(null);try{check(label+'/cold',nameRuleCheckPending(t,doc),!!row.expectedStale);}finally{RDK.setRDKit(RD);}check(label+'/ready',nameStale(doc,t),row.expectedStale);
 if(row.expectedStale){
  const app={doc,replaceDoc(d){this.doc=d;},onDocChanged(){}},history=new History(app),prepared=namingInputGroup(doc,{frags:doc.fragments()}),result=rt.nameStructure(prepared.input,lang);check(label+'/regenerate-supported',result.ok,true);
  if(result.ok){history.begin();t.text=result.name;t.gen={lang,atoms:[...doc.atoms.keys()],src:nameSrc(doc,[...doc.atoms.keys()]),ver:result.version,eng:result.engine};doc.touch();history.commit();check(label+'/regenerated',nameStale(doc,t),null);history.undo();check(label+'/undo',nameStale(app.doc,find(app.doc)),'rules');history.redo();check(label+'/redo',nameStale(app.doc,find(app.doc)),null);}
  for(const attribute of['iso','charge']){doc=load();t=find(doc);const atom=[...doc.atoms.values()].find(a=>a.el==='C');atom[attribute]=attribute==='iso'?(atom.iso===13?14:13):1;doc.touch();check(label+'/changed-first-'+attribute,nameStale(doc,t),'changed');}
 }
 doc=load();t=find(doc);const ordinary=doc.addText(0,200,t.text);check(label+'/ordinary',nameStale(doc,ordinary),null);t.text+=' edited';delete t.gen;doc.touch();check(label+'/manual-edit',nameStale(doc,t),null);
 for(const change of['engine','revision','text']){doc=load();t=find(doc);if(change==='engine')t.gen.eng='Other engine';else if(change==='revision')t.gen.ver=10;else t.text='different manually entered label';doc.touch();check(label+'/unmatched-'+change,nameStale(doc,t),null);}
}
const controls=['NNC(=O)NN','NNC(=S)NN','CC(=O)NNC(C)=O','CCC(=O)NNC(=O)CC','NNC(=O)O','NNC(=O)OC','CC(=N)NNC(=O)O'];
const networks=['NNC(=O)NNC(=O)NN','CNNC(=O)NNC(=O)NN','NN(C)C(=O)NNC(=O)NN','NNC(=O)NN(C)C(=O)NN','[15NH2]NC(=O)NNC(=O)NN','NNC(=O)NN[13C](=O)NN'];
const naming=[];let comparisons=0;
for(const smiles of[...controls,...networks]){
 const p=rt.input(smiles);if(!p.input)throw Error('Invalid test structure '+smiles);const result=Object.fromEntries(['en','zh'].map(l=>[l,rt.nameStructure(p.input,l)]));
 if(controls.includes(smiles))for(const lang of['en','zh'])check('control/'+smiles+'/'+lang,result[lang].ok,true);
 else check('network-CN-refusal/'+smiles,result.zh.ok,false);
 if(smiles==='NNC(=O)NNC(=O)NN')check('network-original-English-preserved',result.en.ok,true);
 for(let seed=1;seed<=64;seed++)for(const lang of['en','zh']){const r=rt.nameStructure(permuteInput(p.input,seed),lang),baseline=result[lang];comparisons++;check('permutation/'+smiles+'/'+seed+'/'+lang,r.error||baseline.error?'execution-error':r.ok?r.name:'refused',baseline.ok?baseline.name:'refused');}
 naming.push({smiles,result});
}
const sourceAfter=sourceHashes(),sourceChanged=Object.keys(sourceBefore).filter(f=>sourceBefore[f]!==sourceAfter[f]),failed=checks.filter(x=>!x.ok),report={scope:'Actual previous129 generated documents; isotope-position migration and normal/manual/cold controls. Structure-based rejection of unsupported CN multicentre carbonohydrazide networks; no new naming scope and no Office claim. Running against old source is failure evidence, not product acceptance.',source:root,sourceBefore,sourceAfter,sourceChanged,fixtures:fixtures.rows.length,checks:checks.length,comparisons,failed,naming,results:checks};const output=args[args.indexOf('--out')+1];fs.writeFileSync(output,JSON.stringify(report,null,2),{flag:'wx'});console.log(JSON.stringify({fixtures:report.fixtures,checks:checks.length,comparisons,failed:failed.length,sourceChanged}));if(failed.length||sourceChanged.length)process.exitCode=1;
