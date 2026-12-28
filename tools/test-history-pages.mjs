import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { packHistory, unpackHistory, historyBudget } from '../frontend/dist/js/history-pages.js';
import { Doc,History } from '../frontend/dist/js/model.js';

let seed=935;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
const pad='🧪β\ufeff\u0302\u0000长文字 \t,:"id":12,';
const blocks=Array.from({length:12000},(_,id)=>({id,info:pad.slice(0,Math.floor(rand()*pad.length)),x:rand()}));
let prev;
const stack=[];
for(let i=0;i<55;i++){
  const slot=blocks[Math.floor(rand()*blocks.length)];
  slot.x+=rand();
  if(i%13===0)slot.note=pad.repeat(4400);
  const input=JSON.stringify({blocks});
  const compressed=packHistory(input,prev);
  assert.equal(unpackHistory(compressed),input);
  stack.push(prev=compressed);
}
assert(historyBudget(stack).size<unpackHistory(prev).length*stack.length/2);
assert(historyBudget(stack,50).drop===54);
const special=JSON.stringify({long:'x'.repeat(32758)+'😀'+pad.repeat(15000)});
assert.equal(unpackHistory(packHistory(special)),special);

const mol=JSON.parse(readFileSync(new URL('../examples/aspirin.chemdoc',import.meta.url),'utf8'));
const sheet={...mol,atoms:[],bonds:[],nextId:mol.nextId*120};
for(let n=0;n<120;n++){
  const k=mol.nextId*n;
  for(const a of mol.atoms)sheet.atoms.push({...a,id:a.id+k,x:a.x+n*200});
  for(const b of mol.bonds)sheet.bonds.push({...b,id:b.id+k,a:b.a+k,b:b.b+k});
}
const app={doc:Doc.fromJSON(sheet),replaceDoc(next){this.doc=next;}};
const hs=new History(app);
const shift=i=>hs.run(()=>{app.doc.atoms.get(1).x=i;app.doc.touchGeometry();});
const base=hs.snapshot();
for(let i=1;i<=200;i++)shift(i);
assert.equal(hs.undoStack.length,200);
assert(hs.bytesHeld()<base.length*30);
const full=hs.snapshot();
const checkpoint=hs.clickCheckpoint();shift(201);assert(hs.baseMark>0);
hs.revertClick(checkpoint);
assert.equal(hs.snapshot(),full);assert.equal(hs.baseMark,0);
for(let i=200;i>0;i--){assert.equal(app.doc.atoms.get(1).x,i);hs.undo();}
assert.equal(hs.snapshot(),base);assert(!hs.canUndo());assert(hs.canRedo());
for(let i=1;i<=200;i++){hs.redo();assert.equal(app.doc.atoms.get(1).x,i);}
assert.equal(hs.snapshot(),full);assert(!hs.canRedo());
hs.undo();shift(201);assert(!hs.canRedo());
hs.byteLimit=1;
shift(202);assert.equal(hs.undoStack.length,1);
const parent=hs.baseMark;
hs.undo();assert.equal(hs.position(),parent);assert.equal(app.doc.atoms.get(1).x,201);
hs.redo();assert.equal(app.doc.atoms.get(1).x,202);
assert.throws(()=>hs.run(()=>{app.doc.addAtom(17,17);throw Error('abort');}));
assert.equal(app.doc.atoms.size,120*13);
hs.clear();assert.equal(hs.bytesHeld(),0);

// Confirming an unchanged property must not create an edit. The same
// contract holds for a protected drawing with locks and plain drawings.
for(const locked of [false,true]){
  const doc=Doc.fromJSON(mol),events=[];
  if(locked)doc.editRules={pins:[doc.atoms.keys().next().value]};
  const owner={doc,replaceDoc(d){this.doc=d;},onDocChanged:k=>events.push(k)};
  const history=new History(owner),id=[...doc.atoms.keys()].at(-1);
  const change=delta=>history.run(()=>{
    owner.doc.atoms.get(id).x+=delta;owner.doc.touchGeometry();
  });
  assert.ok(change(1));history.undo();
  const start=history.snapshot(),position=history.position();
  const undo=history.undoStack.length,redo=history.redoStack.length,bytes=history.bytesHeld(),count=events.length;
  for(let i=0;i<3;i++)assert.equal(change(0),false);
  history.begin();owner.doc.touchGeometry();
  assert.equal(history.commit({acceptUnchanged:true}),true);
  assert.equal(history.position(),position);assert.equal(events.length,count);
  assert.equal(history.bytesHeld(),bytes);assert.equal(history.undoStack.length,undo);
  assert.equal(history.redoStack.length,redo);assert.ok(history.canRedo());
  history.redo();assert.notEqual(history.snapshot(),start);history.undo();
  assert.ok(change(1e-10));assert.ok(!history.canRedo());
  history.undo();assert.equal(history.snapshot(),start);
}
console.log('History: shared large JSON, Unicode boundaries, 200 undo/redo, cancelled edits and branch eviction passed.');
