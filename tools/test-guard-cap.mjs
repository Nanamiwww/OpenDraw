// Regression for the edit-rule reference cap. Use an ordinary drawing well
// below its byte and entity limits. Only the per-kind reference count changes.
import assert from 'node:assert/strict';
import {Doc,History} from '../frontend/dist/js/model.js';
import {guardCommands} from '../frontend/dist/js/object-guards.js';
import {nativeText,parseDrawingText,recoveryText} from '../frontend/dist/js/native-file.js';
import {commitLayout,rememberLayout} from '../frontend/dist/js/live-route.js';
import {MAX_RULE_REFS,referenceSets} from '../frontend/dist/js/edit-rules.js';

const max=MAX_RULE_REFS;
assert.equal(max,100000);
const ids=Array.from({length:max+1},(_,i)=>i+1);
const read=s=>Doc.fromJSON(parseDrawingText(s));
function fixture(){
  const doc=Doc.fromJSON({format:'StructureStudio',version:1,
    atoms:ids.map(id=>({id,x:id%500*20,y:Math.floor(id/500)*20,el:'C'})),bonds:[]});
  const notes=[];
  const ui={doc,refresh(){},toast(message,kind){notes.push([message,kind]);}};
  const ed=ui.ed={doc,requestRender(){},sel:referenceSets(),
    hasSelection(){return !!this.sel.atoms.size;},selectedAtomIds(){return new Set(this.sel.atoms);}};
  const app={doc,editor:ed,ui,checkEdit(p){return commitLayout(this,p);},
    replaceDoc(next){this.doc=ed.doc=ui.doc=next;}};
  const history=app.history=ed.history=new History(app);
  const run=(name,atoms)=>{
    ed.sel.atoms=new Set(atoms);
    const entry=guardCommands(ui).find(c=>c.search===name);
    assert(entry&&!entry.disabled,name);entry.run();
  };
  return {app,run,notes,ed,history};
}
function check(pin){
  const {app,run,notes,ed,history}=fixture();
  const what=pin?'pin atoms scaffold':'lock objects';
  const count=d=>(pin?d.editRules?.pins:d.editRules?.locks?.atoms)?.length||0;
  run(what,ids.slice(0,max-1));
  assert.equal(count(app.doc),max-1);
  run(what,[max]);assert.equal(count(app.doc),max);
  const bytes=nativeText(app.doc,Doc.fromJSON),version=app.doc.version;
  const depth=history.undoStack.length;
  run(what,[max,max+1]);
  assert.deepEqual([...ed.sel.atoms],[max,max+1]);
  assert.equal(count(app.doc),max);assert.equal(history.undoStack.length,depth);
  assert.equal(history.canRedo(),false);assert.equal(app.doc.version,version);
  assert.equal(notes.length,1);assert.equal(notes[0][1],'err');assert.match(notes[0][0],/100000/);
  assert.equal(nativeText(app.doc,Doc.fromJSON),bytes);
  for(const s of [bytes,recoveryText(app.doc.toJSON())]){
    assert.equal(JSON.parse(s).format,'OpenDraw.Document');
    assert.equal(count(read(s)),max);
  }
  history.undo();assert.equal(count(app.doc),max-1);
  history.redo();assert.equal(count(app.doc),max);
  const restoredVersion=app.doc.version;
  run(what,[max]);assert.equal(notes.length,1);assert.equal(app.doc.version,restoredVersion);
  if(pin){
    run('pin bond angle',[max+1]);assert.equal(notes.length,2);assert.equal(count(app.doc),max);
    run('unpin atoms',[]);
  }else{
    run('unlock selection',ids.slice(0,max-1));assert.equal(count(app.doc),1);
    run('unlock selection',[max]);
  }
  assert.equal(app.doc.editRules,null);
  assert.equal(read(nativeText(app.doc,Doc.fromJSON)).editRules,null);
  run(what,[1,2]);
  const old=app.doc.editRules;
  assert.throws(()=>rememberLayout(app.doc,referenceSets({atoms:[1]}),{}));
  assert.strictEqual(app.doc.editRules,old);
  assert.equal(count(app.doc),2);
}
check(false);globalThis.gc?.();check(true);
console.log('100,001 atoms: lock and pin limits, overlapping selections, rollback, undo/redo, unlock, native and recovery readback passed.');
