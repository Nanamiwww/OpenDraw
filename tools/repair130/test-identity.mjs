import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRuntime} from '../naming-major-acceptance/runtime.mjs';
import {Doc,History} from '../../frontend/dist/js/model.js';
import * as RDK from '../../frontend/dist/js/rdkit.js';
import {nameStale,nameRuleCheckPending,nameSrc} from '../../frontend/dist/js/identity.js';
import {namingInputGroup} from '../../frontend/dist/js/namer.js';
const here=path.dirname(fileURLToPath(import.meta.url)),fixtures=path.join(here,'fixtures');
const rt=await createRuntime(path.resolve(here,'../..')),RD=RDK.rdkit();
const rows=JSON.parse(fs.readFileSync(path.join(fixtures,'provenance.json'))).rows,checks=[];
function check(id,actual,expected){checks.push({id,actual,expected,ok:JSON.stringify(actual)===JSON.stringify(expected)});}
const load=row=>Doc.fromJSON(JSON.parse(fs.readFileSync(path.join(fixtures,row.file))));
for(const row of rows)for(const lang of ['en','zh']){
  const id=row.file+'/'+lang, find=d=>[...d.texts.values()].find(t=>t.gen?.lang===lang);
  let doc=load(row),t=find(doc),before=JSON.stringify(doc.toJSON());
  check(id+'/provenance',[t.gen.ver,t.gen.eng],[8,'OpenDraw 1.0.29']);
  check(id+'/loaded',nameStale(doc,t),row.expectedStale);
  check(id+'/read-only-load',JSON.stringify(doc.toJSON()),before);
  if(row.expectedStale){
    const app={doc,replaceDoc(d){this.doc=d;},onDocChanged(){}},history=new History(app);
    const prepared=namingInputGroup(doc,{frags:doc.fragments()}),r=rt.nameStructure(prepared.input,lang);
    check(id+'/new-name-success',r.ok,true);
    history.begin();t.text=r.name;t.gen={lang,atoms:[...doc.atoms.keys()],src:nameSrc(doc,[...doc.atoms.keys()]),ver:r.version,eng:r.engine};doc.touch();history.commit();
    check(id+'/regenerated',nameStale(doc,t),null);
    history.undo();check(id+'/undo',nameStale(app.doc,find(app.doc)),'rules');
    history.redo();check(id+'/redo',nameStale(app.doc,find(app.doc)),null);
  }
  doc=load(row);t=find(doc);const ordinary=doc.addText(0,150,t.text);
  check(id+'/ordinary-text',nameStale(doc,ordinary),null);
  t.text+=' edited';delete t.gen;doc.touch();check(id+'/manual-edit',nameStale(doc,t),null);
  for(const variant of ['engine','revision','text']){
    doc=load(row);t=find(doc);
    if(variant==='engine')t.gen.eng='Other engine';else if(variant==='revision')t.gen.ver=9;else t.text='different hand-written text';
    doc.touch();check(id+'/unmatched-'+variant,nameStale(doc,t),null);
  }
  doc=load(row);t=find(doc);RDK.setRDKit(null);
  try{check(id+'/cold-pending',nameRuleCheckPending(t,doc),!!row.expectedStale);}finally{RDK.setRDKit(RD);}
  check(id+'/after-ready',nameStale(doc,t),row.expectedStale);
  if(row.expectedStale){
    doc=load(row);t=find(doc);[...doc.atoms.values()].find(a=>a.el==='C').iso=13;doc.touch();
    check(id+'/structure-changed-first',nameStale(doc,t),'changed');
  }
}
const failures=checks.filter(x=>!x.ok),report={scope:'Frozen actual 1.0.29 modules generated fixtures; current Doc, identity, naming, History, RDKit readiness. No native GUI claim.',fixtures:rows.length,checks:checks.length,failures,results:checks};
const out=process.argv[process.argv.indexOf('--out')+1];fs.writeFileSync(out,JSON.stringify(report,null,2),{flag:'wx'});
console.log(JSON.stringify({fixtures:rows.length,checks:checks.length,failed:failures.length}));if(failures.length)process.exitCode=1;
