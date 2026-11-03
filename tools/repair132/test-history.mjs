import fs from'node:fs';import path from'node:path';import{fileURLToPath,pathToFileURL}from'node:url';import{createRuntime,permuteInput}from'../naming-major-acceptance/runtime.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),mod=f=>import(pathToFileURL(path.join(root,'frontend/dist/js',f))),out=process.argv[2]==='--out'?process.argv[3]:process.argv[2];if(!out||fs.existsSync(out))throw Error('Supply new output path');
const rt=await createRuntime(root),{Doc}=await mod('model.js'),RDK=await mod('rdkit.js'),{nameStale,nameRuleCheckPending}=await mod('identity.js'),RD=RDK.rdkit(),checks=[];const check=(id,actual,expected)=>checks.push({id,ok:JSON.stringify(actual)===JSON.stringify(expected),actual,expected});
for(const file of fs.readdirSync(path.join(here,'fixtures')).filter(f=>f.endsWith('.chemdoc'))){
 const load=()=>Doc.fromJSON(JSON.parse(fs.readFileSync(path.join(here,'fixtures',file))));const d=load(),wrong=/sulfur-wrong|ion-0[12567]|ion-1[01]/.test(file);
 for(const t of d.texts.values())if(t.gen){
  const label=file+'/'+t.gen.lang;check(label+'/stale',nameStale(d,t),wrong?'rules':null);
  RDK.setRDKit(null);try{check(label+'/pending',nameRuleCheckPending(t,d),wrong||/ion-0[34]/.test(file));}finally{RDK.setRDKit(RD);}
  for(const mode of['unbound','edited','unmatched-engine','unmatched-version','unmatched-text']){
   const doc=load(),text=doc.texts.get(t.id);
   if(mode==='unbound'||mode==='edited'){delete text.gen;if(mode==='edited')text.text+=' edited';}
   if(mode==='unmatched-engine')text.gen.eng='Other engine';
   if(mode==='unmatched-version')text.gen.ver=11;
   if(mode==='unmatched-text')text.text+=' manually changed';
   doc.touch();check(label+'/'+mode,nameStale(doc,text),null);
  }
 }
}
const structures=['O=C(N)NNC(=S)NN','O=C(N)NNC(=O)NN','NNC(=S)NN','[NH3+]NC=O','[Cl-].[NH3+]NC=O','[O+](C)(C)C=O','[NH3+]NC(=O)NN','[Cl-].[NH3+]NC(=O)NN','NNC(=O)[O-]','[Na+].NNC(=O)[O-]'];
for(const smiles of structures){const p=rt.input(smiles);for(const lang of['en','zh']){const base=rt.nameStructure(p.input,lang);check(smiles+'/'+lang+'/no-error',!!base.error,false);for(let seed=1;seed<=32;seed++){const r=rt.nameStructure(permuteInput(p.input,seed),lang);check(smiles+'/'+lang+'/'+seed,r.error?'ERROR':r.ok?r.name:'refused',base.ok?base.name:'refused');}}}
fs.writeFileSync(out,JSON.stringify({checks,failed:checks.filter(c=>!c.ok)},null,2),{flag:'wx'});console.log(JSON.stringify({checks:checks.length,failed:checks.filter(c=>!c.ok).length}));if(checks.some(c=>!c.ok))process.exitCode=1;
