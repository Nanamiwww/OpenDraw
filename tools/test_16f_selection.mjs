// Selection parity, group masking and real history budgets. The pointer
// equivalent is exercised in test_16f_sweep_ui and test_16f_workflow.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Doc,History} from '../frontend/dist/js/model.js';
import {sweepSelection,moveSweep,bulkSweep} from '../frontend/dist/js/selection-sweep.js';
import {visibleSequence} from '../frontend/dist/js/fragment-step.js';
import {noteTurn,repeatedAngle} from '../frontend/dist/js/drawing-orientation.js';
const example=id=>JSON.parse(readFileSync(new URL('../examples/'+id+'.chemdoc',import.meta.url),'utf8'));
const blank=()=>Object.fromEntries(['atoms','bonds','texts','arrows','graphics'].map(k=>[k,new Set()]));
const ring=example('aspirin');
const sheet={...ring,atoms:[],bonds:[],nextId:12000};
for(let i=0;i<110;i++){
  const k=100*i;
  for(const a of ring.atoms)sheet.atoms.push({...a,id:a.id+k,x:a.x+(i%11)*200,y:a.y+Math.floor(i/11)*180});
  for(const b of ring.bonds)sheet.bonds.push({...b,id:b.id+k,a:b.a+k,b:b.b+k});
}
const doc=Doc.fromJSON(sheet);
const raw=JSON.stringify(doc.toJSON());
const ed={doc,sel:blank(),history:{},bondLine:b=>[doc.atoms.get(b.a),doc.atoms.get(b.b)]};
assert.equal(visibleSequence(doc).length,110);
const sequence=visibleSequence(doc,{atoms:[ring.atoms[0].id],bonds:[ring.bonds[0].id+100]});
assert.equal(sequence.length,108);assert(sequence[0].every(i=>i>=200&&i<300));
const rect={kind:'rubber',start:{x:5000,y:5000},cur:{x:-300,y:-300},moved:true};
const all=sweepSelection(ed,rect,false);
assert.equal(all.atoms.size,1430);assert.equal(all.bonds.size,1430);
const ink=bulkSweep(ed,all);
assert.equal(ink.match(/<path /g).length,1);
assert.equal(ink.match(/M[-0-9]/g).length,2860);
assert(!/Infinity|NaN|undefined/.test(ink));
ed.history.hidden={atoms:[ring.atoms[0].id],bonds:[ring.bonds[0].id+100]};
const visible=sweepSelection(ed,rect,false);
assert(!visible.bonds.has(ring.bonds[0].id+100));assert(!visible.atoms.has(ring.atoms[0].id));
for(const bid of visible.bonds){
  const b=doc.bonds.get(bid);assert(visible.atoms.has(b.a)&&visible.atoms.has(b.b));
}
ed.history.hidden=null;
// Reference implementation of the original even-odd rule without row bins.
const hit=(q,nodes)=>{
 let on=false;
 for(let i=0,j=nodes.length-1;i<nodes.length;j=i++){
   const a=nodes[i],b=nodes[j];
   if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)on=!on;
 }
 return on;
};
const paths=[
  [{x:-100,y:-100},{x:2120,y:1900},{x:2120,y:-100},{x:-100,y:1900}],
  [1,2,3,4,5].map(x=>({x:x*200,y:300})),
  Array.from({length:384},(_,i)=>({x:920+670*Math.cos(i*Math.PI/192),y:780+800*Math.sin(i*Math.PI/192)}))
];
for(const pts of paths){
  const d={kind:'lasso',moved:true,pts,reposition:true};
  const last=pts.at(-1);
  for(const count of [0,1]){
    if(count)assert(moveSweep(d,{x:last.x+500,y:last.y+321}));
    const expected=[...doc.atoms.values()].filter(q=>hit(q,d.pts)).map(a=>a.id);
    const result=sweepSelection(ed,d,false);
    assert.deepEqual([...result.atoms],expected);
  }
}
assert.equal(JSON.stringify(doc.toJSON()),raw);
assert.deepEqual(ed.sel,blank());
const app={doc:Doc.fromJSON(ring),replaceDoc(next){this.doc=next;}};
const history=new History(app),id=ring.atoms[0].id;
const move=(dx,mark=null)=>{
  history.begin();app.doc.atoms.get(id).x+=dx;app.doc.touchGeometry();
  return history.commit({extendMark:mark});
};
const start=history.snapshot();
assert(move(1));const first=history.position();
assert(move(1,first));assert.equal(history.undoStack.length,1);
const saved=history.snapshot(),savedMark=history.position();
assert.notEqual(savedMark,first);
history.savedMark=savedMark;
noteTurn(history,30);assert.equal(repeatedAngle(history),30);
assert(move(1,savedMark));assert.equal(history.undoStack.length,2);
assert.equal(repeatedAngle(history),null);
for(let i=0;i<30;i++)assert(move(1,history.lastMark()));
const end=history.snapshot();
assert.equal(history.undoStack.length,2);
history.undo();assert.equal(history.snapshot(),saved);assert.equal(history.position(),savedMark);
history.undo();assert.equal(history.snapshot(),start);
history.redo();history.redo();assert.equal(history.snapshot(),end);
history.undo();assert(move(9,history.lastMark()));assert(!history.canRedo());
app.checkEdit=()=>false;
const prior=history.snapshot(),m=history.position();
assert(!move(1,m));assert.equal(history.snapshot(),prior);assert.equal(history.position(),m);
console.log('Live selection matches unindexed outlines, 110 structures, one highlight path; held nudge, saved state, rejection and undo/redo verified.');
