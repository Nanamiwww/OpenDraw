// Verify browser storage failures with a synthetic localStorage, never with
// a user's browser profile or the native recovery directory.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recoveryStore, recoveryTime } from '../frontend/dist/js/recovery.js';
import { Doc } from '../frontend/dist/js/model.js';
import { checkSnapshot, parseDrawingText } from '../frontend/dist/js/native-file.js';
import { readBrowserFile, checkDocumentSize } from '../frontend/dist/js/backend.js';
const data=new Map(), INDEX='ss.rec.index',DOC='ss.rec.doc.',COPY='ss.rec.copy.';
let refused='';
globalThis.window={};
globalThis.localStorage={
  get length(){return data.size;},
  key:i=>[...data.keys()][i],
  getItem:key=>data.get(key)??null,
  setItem(key,value){if(refused && key.startsWith(refused))throw new Error('full');data.set(key,value);},
  removeItem:key=>data.delete(key),
};
// A retry hint is optional and only useful for a different desktop
// window. Missing or damaged transports must preserve ordinary recovery.
const activeWindow='sexample1234';
assert.equal(await recoveryStore.identifyWindow(activeWindow),'');
window.go={main:{App:{}}};
assert.equal(await recoveryStore.identifyWindow(activeWindow),'');
for(const response of ['solder67890',activeWindow,'../bad','',null]){
  window.go.main.App.RecoveryWindow=async id=>{assert.equal(id,activeWindow);return response;};
  assert.equal(await recoveryStore.identifyWindow(activeWindow),response==='solder67890'?response:'');
}
window.go.main.App.RecoveryWindow=async()=>{throw Error('unavailable');};
assert.equal(await recoveryStore.identifyWindow(activeWindow),'');
delete window.go;
const meta=id=>({id,t:200,t0:100,session:'sess'+id});
const d=new Doc();d.addAtom(0,0,{el:'O'});
const sample=JSON.stringify(d.toJSON());
await recoveryStore.put(meta('one'),sample);
refused=COPY;
await assert.rejects(recoveryStore.put(meta('one'),sample+' '),/full/);
assert.equal(await recoveryStore.get('one'),sample);
await assert.rejects(recoveryStore.put(meta('two'),sample),/full/);
assert.equal(data.has(DOC+'two'),false);
assert.equal(data.has(COPY+'two'),false);
assert.equal(data.size,1);
refused='';
await assert.rejects(recoveryStore.put(meta('two'),'x'.repeat(1500001)),/空间不足/);
assert.equal(await recoveryStore.get('one'),sample);
// New headers cannot be displaced by a stale writer of the old index.
data.set(INDEX,'malformed');
refused=INDEX;
assert.equal((await recoveryStore.list())[0].session,'sessone');
const stale=(await recoveryStore.list())[0];
const moved=await recoveryStore.put({...meta('one'),revision:2,state:'open'},sample+' ');
assert.notEqual(moved.id,'one');
assert.equal(await recoveryStore.change(stale),false);
assert.equal((await recoveryStore.list())[0].state,'open');
assert.equal(await recoveryStore.get(moved.id),sample+' ');
assert.equal(await recoveryStore.change((await recoveryStore.list()).find(m=>m.id===moved.id)),true);
assert.equal(data.get(INDEX),'malformed');
assert.equal(data.size,1);
refused='';
// Preserve genuine pre-transaction documents, including a damaged index.
data.set(DOC+'one',sample);
data.set(DOC+'bad','invalid');
const before=[...data.entries()];
const orphans=await recoveryStore.list();
assert.deepEqual([...data.entries()],before);
assert.equal(orphans.length,1);
assert.equal(orphans[0].unindexed,true);
assert.equal(recoveryTime(orphans[0].t),'时间未知');
assert.equal(orphans[0].atoms,1);
await recoveryStore.put(meta('two'),sample);
assert.equal((await recoveryStore.list()).length,2);
assert.equal(await recoveryStore.change(orphans[0]),true);
assert.equal((await recoveryStore.list()).length,1);
assert.equal(await recoveryStore.get('two'),sample);
data.set(COPY+'two','invalid metadata\n'+sample);
assert.equal((await recoveryStore.list())[0].unindexed,true);
assert.equal(await recoveryStore.get('two'),sample);
data.set(INDEX,JSON.stringify([meta('three')]));
data.set(DOC+'three',sample);
const legacy=(await recoveryStore.list()).find(m=>m.id==='three');
assert.equal(legacy.session,'sessthree');
refused='ss.rec.notice.';
await assert.rejects(recoveryStore.change(legacy,{prompted:true}),/full/);
assert.equal(data.get(DOC+'three'),sample);
refused=INDEX;
assert.ok(await recoveryStore.change(legacy,{prompted:true}));
assert.ok((await recoveryStore.list()).find(m=>m.id==='three').prompted);
// No migration on acknowledgement: an old renderer must never
// republish a legacy body that may already have been removed elsewhere.
assert.equal(data.get(DOC+'three'),sample);
assert.equal(data.has(COPY+'three'),false);
assert.equal(await recoveryStore.get('three'),sample);
assert.equal(await recoveryStore.change((await recoveryStore.list()).find(m=>m.id==='three')),true);
assert.equal(data.has('ss.rec.notice.three'),false);
await recoveryStore.put({...meta('four'),state:'open',revision:1},sample);
const original=data.get(COPY+'four'),four=(await recoveryStore.list()).find(m=>m.id==='four');
assert.equal(await recoveryStore.readObserved(four),sample);
refused=COPY;
assert(await recoveryStore.change(four,{prompted:true}));
assert.equal(await recoveryStore.change(four),false);
const marked=(await recoveryStore.list()).find(m=>m.id==='four');
assert.equal(marked.prompted,true);
assert(await recoveryStore.change(marked,{state:'restored'}));
assert.equal((await recoveryStore.list()).find(m=>m.id==='four').state,'restored');
assert.equal(data.get(COPY+'four'),original);
data.set(COPY+'four',JSON.stringify({...meta('four'),state:'open',revision:2})+'\n'+sample);
const replaced=(await recoveryStore.list()).find(m=>m.id==='four');
assert.equal(await recoveryStore.readObserved(four),null);
assert.equal(await recoveryStore.readObserved(replaced),sample);
assert.equal(await recoveryStore.readObserved({...replaced}),null);
assert.equal(replaced.state,'open');
assert(!replaced.prompted);
assert.equal(await recoveryStore.change(replaced),true);
assert(![...data.keys()].some(k=>k.endsWith('.four')));
refused='';
// A legacy key and a per-copy key may have the same ID. A stale row
// cannot switch between them, even when their visible fields are equal.
data.clear();
data.set(INDEX,JSON.stringify([meta('duplicate')]));
data.set(DOC+'duplicate',sample);
const [firstKey]=await recoveryStore.list();
data.set(COPY+'duplicate',JSON.stringify(meta('duplicate'))+'\n'+sample);
assert.equal(await recoveryStore.change(firstKey),false);
assert.equal(await recoveryStore.readObserved(firstKey),null);
assert.equal(await recoveryStore.change((await recoveryStore.list())[0]),true);
assert.equal(data.has(COPY+'duplicate'),false);
assert.equal(data.get(DOC+'duplicate'),sample);
assert.equal(await recoveryStore.readObserved((await recoveryStore.list())[0]),sample);
assert.equal(recoveryStore.remove,undefined);

// Shared with the Windows recovery scanner. Reopen the original bytes in
// the actual page model; a valid array envelope alone does not count.
const fixtures=JSON.parse(readFileSync(new URL('../testdata/recovery/legacy-geometry.json',import.meta.url),'utf8'));
const pathOf=n=>({graphics:[{kind:'path',pts:Array.from({length:n},(_,i)=>i/10)}]});
fixtures.valid['path-limit']=pathOf(6002);
fixtures.invalid['path-excess']=pathOf(6008);
for(const [set,cases] of Object.entries(fixtures)) for(const [name,drawing] of Object.entries(cases)){
  const text=JSON.stringify(drawing),valid=set==='valid';
  for(const [key,value] of [[DOC+'old',text],[COPY+'old','{\n'+text]]){
    data.clear();data.set(key,value);data.set(INDEX,'{');
    const list=await recoveryStore.list();
    assert.equal(list.length,valid?1:0,name);
    assert.equal(data.get(key),value,name);
    assert.equal(data.get(INDEX),'{',name);
    if(!valid)continue;
    assert.ok(list[0].unindexed,name);
    const observed=await recoveryStore.readObserved(list[0]);
    assert.equal(observed,text,name);
    checkSnapshot(observed);
    const doc=Doc.fromJSON(parseDrawingText(observed));
    assert.ok(!doc.isEmpty(),name);
    assert.deepEqual(Array.from(doc.graphics.values(),g=>g.kind),(drawing.graphics||[]).map(g=>g.kind),name);
    assert.equal(list[0].arrows,doc.graphics.size+doc.arrows.size,name);
    const original=drawing.graphics?.[0],read=doc.graphics.values().next().value;
    if(original?.kind==='path')assert.deepEqual(read.pts,original.pts,name);
    if(original?.kind==='symbol')assert.equal(read.type,original.type,name);
  }
}
console.log('Legacy native shapes verified:',Object.keys(fixtures.valid).length,'accepted,',
  Object.keys(fixtures.invalid).length,'rejected, in both browser storage formats.');
assert.throws(()=>Doc.fromJSON({...d.toJSON(),version:999}),/版本/);
for(const version of [undefined,0,1]) assert.equal(Doc.fromJSON(JSON.parse(JSON.stringify({...d.toJSON(),version}))).atoms.size,1);
assert.throws(()=>checkDocumentSize('界'.repeat(22369622)),/64 MiB/);
for(const bytes of [[0xff,0xfe,0x59,0x4e],[0xfe,0xff,0x4e,0x59],[0xe4,0xb9,0x99]])
  assert.equal((await readBrowserFile(new Blob([Uint8Array.from(bytes)]))).Text,'乙');
for(const bytes of [[0xff,0xfe,0x32],[0xff,0xfe,0x00,0xd8],[0xfe,0xff,0xdc,0x00],[0xc0,0xaf]])
  await assert.rejects(readBrowserFile(new Blob([Uint8Array.from(bytes)])),/编码/);
await assert.rejects(readBrowserFile({size:67108865}),/64 MiB/);
console.log('Browser recovery, corrupt index, rollback, future format, size and encoding checks passed');
