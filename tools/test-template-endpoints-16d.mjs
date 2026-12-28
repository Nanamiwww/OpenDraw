// Real editor transaction and chemistry engine. UI hit testing, preview
// and toast delivery are checked in test-template-endpoints-16d-ui.cjs.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {TEMPLATE_GROUPS} from '../frontend/dist/js/templates.js';
import {Doc,History} from '../frontend/dist/js/model.js';
import {Editor} from '../frontend/dist/js/editor.js';
import {analyze} from '../frontend/dist/js/chem.js';
import {smilesToMol,addMolToDoc,docToMolfile} from '../frontend/dist/js/io.js';
import {nativeText} from '../frontend/dist/js/native-file.js';
import {canonicalSmiles} from '../frontend/dist/js/rdkit.js';
import {templateFromAtoms} from '../frontend/dist/js/usertemplates.js';
await createRuntime();
const catalogue=TEMPLATE_GROUPS.flatMap(g=>g.items);
const pyr='吡啶',ad='金刚烷',nb='降冰片烷',thr='L-苏氨酸';
const accepted=[
  ['CC',0,pyr,'merge','Cc1ccccn1'],
  ['CCC',1,pyr,'link','CC(C)c1ccccn1'],
  ['C=C',0,pyr,'link','C=Cc1ccccn1'],
  ['C#C',0,pyr,'link','C#Cc1ccccn1'],
  ['N#C',1,pyr,'link','N#Cc1ccccn1'],
  ['C=C',0,ad,'link','C=CC12CC3CC(CC(C3)C1)C2'],
  ['C=C',0,nb,'merge','C=C1CC2CCC1C2'],
  ['C#C',0,nb,'link','C#CC1CC2CCC1C2'],
  ['[13CH]#C',0,pyr,'link','C#[13C]c1ccccn1'],
  ['[13CH3]C',0,pyr,'link','C[13CH2]c1ccccn1'],
  ['C[NH2+]C',1,pyr,'link','C[NH+](C)c1ccccn1'],
  ['CO',1,pyr,'link','COc1ccccn1'],
  ['C/C=C/C',0,pyr,'merge','C/C=C/c1ccccn1'],
  ['C/C=C\\C',0,pyr,'merge','C/C=C\\c1ccccn1'],
  ['C[C@H](F)Cl',0,pyr,'merge','c1cccnc1[C@H](F)Cl'],
  ['N[C@@H](C)C(=O)O',2,pyr,'merge','N[C@@H](c1ccccn1)C(=O)O'],
  ['CC',1,thr,'link','CCN[C@@H]([C@H](O)C)C(=O)O'],
  ['C',0,pyr,'link','c1ccccc1-c1ccccn1',{label:'Ph'}],
  ['C',0,pyr,'link','COc1ccccn1',{label:'OMe'}]
];
const blocked=[
  ['CC(C)(C)C',1,pyr],['[13C](C)(C)(C)C',0,ad],['C[13C]#C',1,pyr],
  ['C[N+](C)(C)C',1,pyr],['COC',1,pyr],['C[O-]',1,pyr],['[C-]#N',0,pyr],
  ['N#C',0,pyr],['[2H]C',0,pyr],['[C](F)(F)F',0,pyr],
  ['C[C@](F)(Cl)Br',1,pyr],['Cc1ccccc1',1,pyr],['CC',0,pyr,{hc:3}],
  ['CC',0,pyr,{label:'Ph'}],['CC',0,pyr,{label:'Me'}],['CC',0,pyr,{label:'OMe'}]
];
function setup(s,index,name,props={}){
  const doc=new Doc();
  addMolToDoc(doc,smilesToMol(s));
  const atom=[...doc.atoms.values()][index];
  Object.assign(atom,props);doc.touch();
  const app={doc,notices:[],undoAction:()=>null,replaceDoc(d){this.doc=d;},onDocChanged(){}};
  app.ui={toast:t=>app.notices.push(t)};
  app.history=new History(app);app.history.clear();
  const tpl=catalogue.find(t=>t.name===name);
  const ed=app.editor=Object.assign(Object.create(Editor.prototype),{
    app,tool:{kind:'tpl',tpl},requestRender(){},selectionChanged(){},
    sel:{atoms:new Set([atom.id]),bonds:new Set(),texts:new Set(),arrows:new Set(),graphics:new Set()}
  });
  return {app,ed,tpl,atom,hit:{type:'atom',id:atom.id}};
}
const json=doc=>JSON.parse(nativeText(doc));
const identity=doc=>canonicalSmiles(docToMolfile(doc).molblock);
const hostAtoms=(doc,ids)=>ids.map(id=>{
  const {el,charge,iso,rad,label,hc,x,y}=doc.atoms.get(id);
  return [id,el,charge,iso,rad,label,hc,x,y];
});
const hostBonds=(doc,ids)=>ids.map(id=>{
  const {a,b,order,stereo}=doc.bonds.get(id);
  return [id,a,b,order,stereo];
});
function snapshot({app,ed}){
  const h=app.history;
  return {doc:json(ed.doc),mark:h.position(),saved:h.savedMark,serial:h.serial,undo:h.undoStack.length,redo:h.redoStack.length,
    pending:!!h.pending,selection:[...ed.sel.atoms]};
}
for(const [s,i,name,action,expected,props] of accepted){
  const context=setup(s,i,name,props),{ed,tpl,hit,atom,app}=context;
  const why=[s,i,name,props?.label].join(' ');
  const original=json(ed.doc),target=canonicalSmiles(expected);
  assert(target,why);
  const aids=[...ed.doc.atoms.keys()],bids=[...ed.doc.bonds.keys()];
  const atoms=hostAtoms(ed.doc,aids),bonds=hostBonds(ed.doc,bids);
  const p=ed.computePlacement(atom,hit);
  assert(!p.blocked,why);assert.equal(p.linkFrom!=null,action==='link',why);
  ed.finishTemplate({start:atom,hit},atom);
  assert.equal(identity(ed.doc),target,why);
  assert.equal(ed.doc.atoms.size,atoms.length+tpl.atoms.length-(action==='merge'?1:0),why);
  assert.equal(ed.doc.fragments().length,1,why);
  assert.deepEqual(hostAtoms(ed.doc,aids),atoms,why);
  assert.deepEqual(hostBonds(ed.doc,bids),bonds,why);
  assert([...analyze(ed.doc).info.values()].every(v=>!v.err),why);
  const attached=json(ed.doc);
  assert.equal(app.history.undoStack.length,1,why);
  app.history.undo();assert.deepEqual(json(ed.doc),original,why);
  app.history.redo();assert.deepEqual(json(ed.doc),attached,why);
}
for(const [s,i,name,props] of blocked){
  const context=setup(s,i,name,props),{ed,hit,app}=context;
  const why=[s,i,name,props?.label].join(' ');
  // Both a clean document with a redo branch and an existing dirty edit.
  app.history.run(()=>ed.doc.addAtom(300,300));
  app.history.undo();
  for(let trial=0;trial<2;trial++){
    const before=snapshot(context),atom=ed.doc.atoms.get(hit.id);
    ed.finishTemplate({start:atom,hit},atom);
    assert.deepEqual(snapshot(context),before,why);
    assert.match(app.notices.at(-1)??'',/没有可用的连接位点/,why);
    if(!trial)app.history.redo();
  }
}
// A saved template may have an occupied anchor. It remains useful when
// placed independently, but the editor must not add a second port to Me.
const custom=[
  ['CC',0,{label:'Me'}],['CC',0,{label:'Ph'}],['CC',0,{hc:3}],['CC',0,{hc:0}],
  ['CC(C)(C)C',1,{}],['C[O-]',1,{}],['C[C@](F)(Cl)Br',1,{}],['CCO',2,{},'CCOCC']
];
for(const [s,i,patch,product] of custom){
  const src=new Doc();
  addMolToDoc(src,smilesToMol(s));
  const ids=[...src.atoms.keys()];
  Object.assign(src.atoms.get(ids[i]),patch);src.touch();
  const context=setup('CC',0,pyr),{ed,atom,hit,app}=context;
  const label=s+' '+JSON.stringify(patch);
  ed.tool.tpl=templateFromAtoms(src,ids,ids[i],label);
  const before=snapshot(context);
  ed.finishTemplate({start:atom,hit},atom);
  if(product){
    assert.equal(identity(ed.doc),canonicalSmiles(product),label);
    app.history.undo();
  }else{
    assert.deepEqual(snapshot(context),before,label);
    assert.match(app.notices.at(-1)??'',/没有可用的连接位点/,label);
  }
  const point={x:200,y:200};
  ed.finishTemplate({start:point,hit:null},point);
  assert.equal(ed.doc.fragments().length,2,label);
  assert.equal(ed.doc.atoms.size,ids.length+2,label);
  app.history.undo();
  assert.deepEqual(json(ed.doc),before.doc,label);
}
console.log(accepted.length,'allowed template endpoints,',2*blocked.length,'blocked endpoints,',custom.length,'custom anchors and independent placements passed. Bond order, charge, labels, implicit and fixed H, isotope, E/Z, wedges and history verified.');
