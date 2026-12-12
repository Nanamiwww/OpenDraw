// Verify browser storage failures with a synthetic localStorage, never with
// a user's browser profile or the native recovery directory.
import assert from 'node:assert/strict';
import { recoveryStore, recoveryTime } from '../frontend/dist/js/recovery.js';
import { Doc } from '../frontend/dist/js/model.js';
import { readBrowserFile, checkDocumentSize } from '../frontend/dist/js/backend.js';
const data=new Map(), INDEX='ss.rec.index',DOC='ss.rec.doc.';
let refused='';
globalThis.window={};
globalThis.localStorage={
  get length(){return data.size;},
  key:i=>[...data.keys()][i],
  getItem:key=>data.get(key)??null,
  setItem(key,value){if(key===refused)throw new Error('full');data.set(key,value);},
  removeItem:key=>data.delete(key),
};
const meta=id=>({id,t:200,t0:100,session:'sess'+id});
const d=new Doc();d.addAtom(0,0,{el:'O'});
const sample=JSON.stringify(d.toJSON());
await recoveryStore.put(meta('one'),sample);
refused=INDEX;
await assert.rejects(recoveryStore.put(meta('one'),sample+' '),/full/);
assert.equal(await recoveryStore.get('one'),sample);
await assert.rejects(recoveryStore.put(meta('two'),sample),/full/);
assert.equal(data.has(DOC+'two'),false);
refused='';
await assert.rejects(recoveryStore.put(meta('two'),'x'.repeat(1500001)),/空间不足/);
assert.equal(await recoveryStore.get('one'),sample);
data.set(INDEX,'malformed');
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
await recoveryStore.remove('one');
assert.equal((await recoveryStore.list()).length,1);
assert.equal(await recoveryStore.get('two'),sample);
assert.throws(()=>Doc.fromJSON({...d.toJSON(),version:999}),/版本/);
for(const version of [undefined,0,1]) assert.equal(Doc.fromJSON(JSON.parse(JSON.stringify({...d.toJSON(),version}))).atoms.size,1);
assert.throws(()=>checkDocumentSize('界'.repeat(22369622)),/64 MiB/);
for(const bytes of [[0xff,0xfe,0x59,0x4e],[0xfe,0xff,0x4e,0x59],[0xe4,0xb9,0x99]])
  assert.equal((await readBrowserFile(new Blob([Uint8Array.from(bytes)]))).Text,'乙');
for(const bytes of [[0xff,0xfe,0x32],[0xff,0xfe,0x00,0xd8],[0xfe,0xff,0xdc,0x00],[0xc0,0xaf]])
  await assert.rejects(readBrowserFile(new Blob([Uint8Array.from(bytes)])),/编码/);
await assert.rejects(readBrowserFile({size:67108865}),/64 MiB/);
console.log('Browser recovery, corrupt index, rollback, future format, size and encoding checks passed');
