// Use the actual editor, history and serializers. Only the DOM input is synthetic.
import assert from 'node:assert/strict';
import {Doc,History,editTextValue} from '../frontend/dist/js/model.js';
import {Editor} from '../frontend/dist/js/editor.js';
import {scaleSelection} from '../frontend/dist/js/graphic-tools.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {docToMolfile,setImportedH} from '../frontend/dist/js/io.js';
import {nativeText,clipboardText} from '../frontend/dist/js/native-file.js';
import {officeData,officeWriteText} from '../frontend/dist/js/office-copy.js';

const selection=d=>Object.fromEntries(['atoms','bonds','texts','arrows','graphics'].map(k=>[k,[...d[k].keys()]]));
function editor(doc){
  const app={doc,replaceDoc(next){this.doc=next;}};
  const history=app.history=new History(app);
  const e=Object.assign(Object.create(Editor.prototype),{
    app,tool:{kind:'select'},svg:{focus(){}},scene:buildScene(doc),
    begin:()=>history.begin(),commit:()=>history.commit(),currentScene(){return buildScene(this.doc);},
    render(){},selectionChanged(){},requestRender(){},
    sel:Object.fromEntries(Object.entries(selection(doc)).map(([k,v])=>[k,new Set(v)]))
  });
  return e;
}
let transfers=0;
function check(d,inspect){
  inspect(d);
  const f=d.extract(selection(d)),office=officeData(d,f,{records:true});
  for(const content of [nativeText(d,Doc.fromJSON),clipboardText(f,Doc.fromJSON,true),officeWriteText(d),office.doc,office.fragment]){
    assert(content);
    inspect(Doc.fromJSON(JSON.parse(content)));
    transfers++;
  }
}
for(const factor of [.05,.1,.5,2,15,20])for(const keep of [false,true]){
  const d=new Doc(),arrow=d.addArrow(-25,0,25,0);
  const above=d.addText(0,0,'NaBH4',{size:10,align:'center',arrowAnchor:{id:arrow.id,side:'above'},parts:[5,0,0]});
  const t=d.addText(25,20,'caption',{size:25,maxWidth:2});
  const line=d.addGraphic('line',{x1:0,y1:10,x2:14,y2:18,lw:.2});
  const wide=d.addGraphic('rect',{x:5,y:0,w:1,h:12,lw:4});
  const ring=d.addGraphic('orbital',{x:10,y:10,type:'s',size:1});
  const e=editor(d);
  scaleSelection(e,factor,keep);
  const k=keep?1:factor;
  check(d,out=>{
    const label=out.texts.get(above.id);
    assert.deepEqual(label.parts,[5,0,0]);
    assert.equal(label.size,Math.max(2,10*k));
    assert.equal(label.x,above.x);assert.equal(label.y,above.y);
    assert.equal(out.texts.get(t.id).size,Math.max(2,Math.min(400,25*k)));
    assert.equal(out.texts.get(t.id).maxWidth,Math.max(1,2*k));
    assert.equal(out.graphics.get(line.id).lw,Math.max(.05,Math.round(20*k)/100));
    assert.equal(out.graphics.get(wide.id).lw,Math.min(40,4*k));
    assert(Math.abs(out.graphics.get(wide.id).w-Math.max(.5,factor))<1e-6);
    assert(Math.abs(out.graphics.get(ring.id).size-Math.max(.5,factor))<1e-6);
  });
  e.history.undo();assert.equal(e.doc.texts.get(above.id).size,10);
  e.history.redo();assert.equal(e.doc.texts.get(above.id).size,Math.max(2,10*k));
}
for(const method of ['type','replace','merge','number']){
  const d=new Doc(),a=d.addAtom(0,0),b=d.addAtom(20,0);
  const t=d.addText(10,10,'a',{panelFor:a.id,chem:false}),e=editor(d);
  if(method==='type'||method==='number'){
    e.editing={type:'text',id:t.id,input:{value:method==='type'?'A-1':'23',remove(){}},formattedRuns:()=>[]};
    e.finishEditing(true);
  }else e.history.run(()=>{
    if(method==='merge')assert(d.mergeAtom(a.id,b.id).ok);
    else{editTextValue(t,'A-1');d.touchGeometry();}
  });
  check(d,out=>{
    assert.equal(out.texts.get(t.id).text,method==='merge'?'a':method==='number'?'23':'A-1');
    assert.equal(out.texts.get(t.id).panelFor,method==='number'?a.id:undefined);
  });
  e.history.undo();assert.equal(e.doc.texts.get(t.id).panelFor,a.id);
  e.history.redo();assert.equal(e.doc.texts.get(t.id).text,t.text);
}
for(const [el,n] of [['P',5],['S',4],['Se',4],['As',5],['Te',4],['Sb',5],['Bi',5]])for(const reverse of [false,true]){
  const d=new Doc(),a=d.addAtom(0,0,{el}),b=d.addAtom(30,0);
  setImportedH(a,n);
  const rec=d.addRecord('sample',[['X','1'],['X','2']]),hint=d.addCheck('file.sdf',[{kind:'3d',text:'check'}],[a.id]);
  a.rec=rec.id;a.chk=hint.id;d.touch();
  const last=reverse?a:b,first=reverse?b:a;
  const e=editor(d);
  e.history.run(()=>assert(d.mergeAtom(first.id,last.id).ok));
  const again=Doc.fromJSON(JSON.parse(nativeText(d,Doc.fromJSON)));
  for(const out of [d,again]){
    assert.equal(out.atoms.size,1);assert.equal(out.atoms.get(last.id).valenceH,n);
    assert.deepEqual(out.usedRecords()[0].props,rec.props);
    assert.deepEqual(out.usedChecks()[0].focus,[last.id]);
    assert.match(docToMolfile(out,null,{version:'V3000'}).molblock,/M  V30 COUNTS 1 0 /);
  }
  e.history.undo();assert.equal(e.doc.atoms.size,2);assert.deepEqual(e.doc.usedChecks()[0].focus,[a.id]);
  e.history.redo();assert.equal(e.doc.atoms.size,1);assert.equal(e.doc.atoms.get(last.id).valenceH,n);
}
for(const kind of ['rect','ellipse','bracket','orbital']){
  const d=new Doc(),g=d.addGraphic(kind,{x:10,y:10,w:20,h:15,size:10,type:'p',style:'square'});
  for(const angle of [-540,-180,180,540,360,0,37]){
    g.rot=angle;
    const before=officeWriteText(d),copy=Doc.fromJSON(JSON.parse(before));
    assert.equal(copy.graphics.get(g.id).rot,angle===37?37:angle%360?180:undefined);
    assert.equal(officeWriteText(copy),before);
  }
}
for(const field of ['rec','chk']){
  const d=new Doc(),a=d.addAtom(0,0),b=d.addAtom(15,0);
  d.addBond(a.id,b.id);
  for(const p of [a,b])p[field]=(field==='rec'?d.addRecord('source '+p.id):d.addCheck('f',[{kind:'3d'}],[p.id])).id;
  const before=nativeText(d,Doc.fromJSON),version=d.version;
  assert.equal(d.mergeAtom(a.id,b.id).ok,false);
  assert.equal(nativeText(d,Doc.fromJSON),before);assert.equal(d.version,version);
}
console.log('Scaling, panel labels, atomic provenance, conflict refusal, undo/redo and '+transfers+' persistence routes passed.');
