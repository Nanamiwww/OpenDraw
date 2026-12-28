// Synthetic drawing geometry. No desktop, clipboard, network or disk writes.
import assert from 'node:assert/strict';
import {Doc,History} from '../frontend/dist/js/model.js';
import {GraphLimitError,checkDrawingGeometry} from '../frontend/dist/js/graph-limits.js';
import {transformGraphic} from '../frontend/dist/js/graphics.js';
import {commitLayout} from '../frontend/dist/js/live-route.js';
import {PROTECTED,checkedText,nativeText,protectedDrawing,legacyDrawing,clipboardDrawing,clipboardText,
  checkSnapshot,parseDrawingText,recoveryText,openEnvelope} from '../frontend/dist/js/native-file.js';
import {officeData,officeDrawingText,officeWriteText} from '../frontend/dist/js/office-copy.js';

const invalid=e=>e instanceof GraphLimitError&&e.limit==='geometry'&&e.integrity;
const select=d=>Object.fromEntries(['atoms','bonds','texts','arrows','graphics'].map(k=>[k,[...d[k].keys()]]));
const load=s=>Doc.fromJSON(parseDrawingText(s));
const graphic=(d,kind)=>[...d.graphics.values()].find(g=>g.kind===kind);
const text=d=>d.texts.values().next().value;
const arrow=d=>d.arrows.values().next().value;
function drawing(protectedFile){
  const d=new Doc(),c=d.addAtom(0,0),o=d.addAtom(14,0,{el:'O'});
  const bond=d.addBond(c.id,o.id);
  const r=d.addRecord('CO',[['source','A'],['source','B']]);
  c.rec=o.rec=r.id;
  d.addText(7,16,'Sample',{size:12});
  d.addArrow(28,0,58,0,{kind:'curved',curv:.4});
  d.addGraphic('line',{x1:0,y1:30,x2:20,y2:30});
  d.addGraphic('path',{pts:[0,30,4,34,16,34,20,30]});
  for(const kind of ['rect','bracket','ellipse'])d.addGraphic(kind,{x:30,y:40,w:10,h:20});
  d.addGraphic('symbol',{x:38,y:40,size:9,type:'ddagger'});
  d.addGraphic('orbital',{x:50,y:40,size:15,type:'p'});
  d.addGraphic('link',{a:[c.id],b:[o.id]});
  if(protectedFile)d.editRules={pins:[c.id],locks:{bonds:[bond.id]}};
  const s=nativeText(d,Doc.fromJSON);
  assert.equal(JSON.parse(s).format===PROTECTED,protectedFile);
  return load(s);
}
function application(doc,office=false){
  const events=[];
  const a={doc,events,editSeq:0,embedLive:()=>office,checkEdit(p){return commitLayout(this,p);},
    editor:{sel:Object.fromEntries(Object.entries(select(doc)).map(([k,v])=>[k,new Set(v)]))},
    ui:{toast(message,kind){events.push([message,kind]);}},
    replaceDoc(next){this.doc=next;for(const s of Object.values(this.editor.sel))s.clear();},
    onDocChanged(){this.editSeq++;}};
  a.history=new History(a);
  return a;
}
function state(a){
  const h=a.history;
  return structuredClone([JSON.parse(h.snapshot()),a.doc.version,a.doc.chemVersion,a.editSeq,
    h.serial,h.savedMark,h.position(),h.clickCheckpoint(),a.editor.sel]);
}
function rejectEdit(a,fn){
  const old=state(a),n=a.events.length;
  assert.equal(a.history.run(fn),false);
  assert.equal(a.history.pending,null);
  assert.deepEqual(state(a),old);
  assert.equal(a.events.length,n+1);
  assert.equal(a.events.at(-1)[1],'err');
  assert.match(a.events.at(-1)[0],/位置或尺寸/);
}

// Test each end of each axis including the internal Bezier controls. Do
// not apply the coordinate limit to a derived bounding box or rendered ink.
const positions=[];
for(const [get,keys] of [[d=>d.atoms.get(2),['x','y']],[text,['x','y']],
    [arrow,['x1','y1','x2','y2']],[d=>graphic(d,'line'),['x1','y1','x2','y2']],
    ...['rect','ellipse','bracket','symbol','orbital'].map(k=>[d=>graphic(d,k),['x','y']]),
    [d=>graphic(d,'path').pts,[0,1,2,3,4,5,6,7]]]){
  for(const key of keys)positions.push((d,value)=>{get(d)[key]=value;});
}
let checks=0;
for(const protectedFile of [false,true]){
  const d=drawing(protectedFile),original=nativeText(d);
  for(const set of positions){
    for(const n of [9999999.999999998,-9999999.999999998]){
      const copy=load(original);set(copy,n);
      const s=nativeText(copy,Doc.fromJSON);
      assert.deepEqual(load(s).toJSON(),copy.toJSON());
      checkSnapshot(s);
    }
    for(const n of [1e7,-1e7,1e7+.01,-1e7-.01,NaN,Infinity,-Infinity,null,undefined,'7']){
      const copy=load(original);set(copy,n);
      const body=copy.toJSON(),raw=JSON.parse(original);
      Object.assign(openEnvelope(raw),body);
      const fragment=copy.extract(select(copy));
      for(const write of [
        ()=>nativeText(copy),()=>nativeText(copy,Doc.fromJSON),()=>recoveryText(body),
        ()=>protectedDrawing(body),()=>legacyDrawing(body),()=>checkedText(raw,Doc.fromJSON),
        ()=>checkSnapshot(JSON.stringify(raw)),()=>new History({doc:copy}).snapshot(),()=>copy.clone(),
        ()=>clipboardDrawing(fragment),()=>clipboardText(fragment,Doc.fromJSON),()=>clipboardText(fragment,Doc.fromJSON,true),
        ()=>officeDrawingText(copy),()=>officeDrawingText(copy,Doc.fromJSON),
        ()=>officeData(copy,fragment,{}),()=>officeData(copy,fragment,{legacy:true}),
        ()=>new Doc().insertFragment(fragment)
      ]){
        assert.throws(write,invalid);
        checks++;
      }
      let reason;
      assert.equal(officeWriteText(copy,e=>{reason=e;}),null);
      assert(invalid(reason));
    }
  }
  // A prior edit with a saved position and a redo branch survives rejected
  // transforms, insertion, layout-generated coordinates and thrown callbacks.
  for(const office of [false,true]){
    const a=application(load(original),office),h=a.history;
    assert(h.run(()=>{a.doc.atoms.get(2).x=9999999;a.doc.touchGeometry();}));
    h.savedMark=h.position();
    assert(h.run(()=>a.doc.addText(30,12,'saved redo branch')));
    h.undo();a.editor.sel.atoms.add(2);a.editor.sel.graphics.add(graphic(a.doc,'path').id);
    for(const op of [
      d=>{d.atoms.get(2).x++;},
      d=>{text(d).y=Infinity;},
      d=>{arrow(d).x1=-1e7;},
      d=>transformGraphic(graphic(d,'path'),p=>({x:p.x===4?1e7:p.x,y:p.y})),
      d=>transformGraphic(graphic(d,'line'),p=>({x:p.x,y:NaN})),
      d=>{graphic(d,'rect').w=100001;},
      d=>{d.addAtom(14,1e7);},
      d=>{const r=d.addArrow(5,-9999999,40,-9999999);d.addText(0,0,'NaOH',{arrowAnchor:{id:r.id,side:'above'}});}
    ])rejectEdit(a,()=>{op(a.doc);a.doc.touchGeometry();a.editor.sel.atoms.clear();});
    rejectEdit(a,()=>{a.doc.atoms.get(2).x=NaN;}); // no touch()
    const before=state(a);
    assert.throws(()=>h.run(()=>{
      a.doc.atoms.get(2).x=Infinity;a.editor.sel.atoms.clear();
      throw Error('interrupted');
    }),/interrupted/);
    assert.deepEqual(state(a),before);
    const bad=JSON.parse(original);
    openEnvelope(bad).texts[0].y=1e7;
    for(const [stack,fn] of [[h.undoStack,()=>h.undo()],[h.redoStack,()=>h.redo()]]){
      const clean=stack.at(-1);
      stack[stack.length-1]=JSON.stringify(openEnvelope(bad));
      const current=state(a);
      assert.throws(fn,invalid);assert.deepEqual(state(a),current);
      stack[stack.length-1]=clean;
    }
    h.redo();assert.equal(a.doc.texts.size,2);
    h.undo();assert.equal(a.doc.atoms.get(2).x,9999999);
    h.undo();assert.equal(a.doc.atoms.get(2).x,14);
    h.redo();assert.equal(a.doc.bonds.size,1);
    assert.deepEqual(a.doc.editRules,d.editRules);
  }
}

// All dimension checks use the reader's own ranges. A required value cannot
// turn into a missing object, a clipped dimension or a truncated freehand path.
for(const [get,key,lo,hi] of [
  [text,'size',2,400],[text,'maxWidth',1,10000],[text,'lineHeight',.5,5],[arrow,'curv',-1.5,1.5],
  [d=>graphic(d,'rect'),'r',0,10000],[d=>graphic(d,'line'),'lw',.05,40],
  ...['rect','ellipse','bracket'].flatMap(k=>['w','h'].map(field=>[d=>graphic(d,k),field,.5,100000])),
  ...['orbital','symbol'].map(k=>[d=>graphic(d,k),'size',.5,10000])
]){
  const d=drawing(true);
  for(const v of [lo,hi]){
    get(d)[key]=v;
    assert.equal(get(load(nativeText(d,Doc.fromJSON)))[key]??0,v);
  }
  for(const v of [lo-.0001,hi+.0001,Infinity,NaN,'5']){
    get(d)[key]=v;
    assert.throws(()=>nativeText(d),invalid);
  }
}
{
  const d=drawing(false),g=graphic(d,'path');
  g.pts=Array.from({length:6002},(_,i)=>i);
  assert.deepEqual(graphic(load(nativeText(d,Doc.fromJSON)),'path').pts,g.pts);
  for(const pts of [null,[1,2],new Array(8),new Array(9).fill(0),new Array(6008).fill(0)]){
    g.pts=pts;assert.throws(()=>nativeText(d,Doc.fromJSON),invalid);
  }
}
for(const op of [d=>{graphic(d,'rect').rot=Infinity;},d=>{text(d).rotation=NaN;},
  d=>{d.atoms.get(1).tilt={x:15,y:0,k:NaN};}]){
  const d=drawing(false);op(d);assert.throws(()=>nativeText(d),invalid);
}
// Fragment preflight runs before IDs, styles or records are allocated.
for(const set of positions){
  const target=drawing(true),source=drawing(false);
  const a=application(target),old=state(a);
  set(source,9999999);
  const f=source.extract(select(source));
  f.style={...f.style,lineWidth:2};
  for(const [dx,dy] of [[1,1],[Infinity,0],[0,NaN]]){
    assert.throws(()=>target.insertFragment(f,dx,dy,{keepSourceStyle:true}),invalid);
    assert.deepEqual(state(a),old);
  }
  const made=target.insertFragment(f,-1,-1);
  assert.equal(made.graphics.length,f.graphics.length);
  assert.equal(load(nativeText(target,Doc.fromJSON)).atoms.size,4);
}
// An ordinary writer may not hand off an incomplete readback, even if no
// notebook, rules or other features require a protected container.
for(const lose of [d=>d.atoms.delete(2),d=>d.bonds.clear(),d=>{d.bonds.get(3).b=1;},
  d=>{graphic(d,'path').pts[3]++;},d=>{text(d).x++;}]){
  assert.throws(()=>nativeText(drawing(false),raw=>{const copy=Doc.fromJSON(raw);lose(copy);return copy;}));
}
// Legacy recovery without a format, version, IDs or optional sections remains
// readable. A recoverable old record is normalized once before the next save.
const old='{"atoms":[{"x":5,"y":6,"el":"N"}],"texts":[{"x":-1,"y":2,"text":"old"}]}';
checkSnapshot(old);
const legacy=load(old);
assert.equal(load(nativeText(legacy,Doc.fromJSON)).atoms.size,1);
assert.equal(load(recoveryText(legacy.toJSON())).texts.size,1);
const repaired=Doc.fromJSON({atoms:[{x:4,y:5},{x:null,y:3}],graphics:[{kind:'rect',x:1,y:2,w:1e6,h:.1}]});
assert.equal(repaired.atoms.size,1);
assert.equal(graphic(load(nativeText(repaired,Doc.fromJSON)),'rect').w,1e5);
console.log('Drawing geometry passed:',checks,'invalid writer/insert cases, valid boundaries, rollback, history, Office and legacy input.');

if(process.argv.includes('--full')){
  const d=new Doc();
  for(let i=0;i<300000;i++)d.addAtom(i*10,0);
  const body=d.toJSON(),times=[];
  for(let i=0;i<11;i++){
    const start=performance.now();
    checkDrawingGeometry(body);
    times.push(performance.now()-start);
  }
  const a=application(d);
  a.editor.sel.atoms=new Set([300000]);
  assert.equal(a.history.run(()=>{a.doc.atoms.get(300000).x=1e7;a.doc.touchGeometry();}),false);
  assert.equal(a.doc.atoms.size,300000);
  assert.equal(a.doc.atoms.get(300000).x,2999990);
  assert(!a.history.canUndo()&&a.editor.sel.atoms.has(300000));
  console.log('300,000 atoms, last coordinate rollback. Median geometry scan (ms):',times.sort((a,b)=>a-b)[5].toFixed(2));
}
