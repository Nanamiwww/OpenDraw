// Frozen second panel. Names were first computed after the source freeze.
// Keep discoveries from that run visible after subsequent fixes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {readName} from '../frontend/dist/js/opsin.js';
const rt=await createRuntime();
const bytes=async f=>readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url));
const hash=s=>createHash('sha256').update(s).digest('hex');
const load=(file,digest)=>{
  const data=readFileSync(new URL('./rule22/'+file,import.meta.url));
  if(digest)assert.equal(hash(data),digest,file);
  return file.endsWith('.json')?JSON.parse(data):data.toString('utf8').trim().split(/\r?\n/);
};
const first=load('literature-next-first.json','abe3c36d89c2bbc8c4d8e0aa0578c88b9c3a24b66204b2607170cdb4b7e9ebf2');
const older=load('literature.json');
const missing=new Set(load('unnamed-regression.json','e446d5b36ea0753b41726636443e32680536f829f7df47d4cdaffa7eb2ecd2a0').literatureNext);
assert.equal(missing.size,60);
for(const id of missing)assert(first.unnamed.includes(id));
const current=load('literature-next.json','e5ef2908fa0d0c0ea5c402451fd3e7e8c829d085487b8c44cc68431af4b6c5e8');
const excluded=new Set(load('literature-next-excluded.sha256','3e8a215732a95bb9ea05c0b09cd1e4e4216df5a6facc2b8da227aef41ae643db'));
assert.deepEqual([current.length,excluded.size,first.uploadedBilingual.length,first.unnamed.length,first.unparsed.length],[1408,17553,1250,73,57]);
assert.deepEqual(first.conflict,['L0534a']);
assert.deepEqual(first.uploadedConflicts,['L0098a','L0534a']);
assert.deepEqual([first.zhUnread.length,first.enUnread.length,first.externalUnread.length],[56,12,13]);
for(const [field,n] of [['id',1408],['smiles',1408],['core',1216],['doi',997]]){
  const a=new Set(older.map(r=>r[field])),b=new Set(current.map(r=>r[field]));
  assert.equal(b.size,n,field);
  if(field!=='id')for(const value of b)assert(!a.has(value),field);
}
const results=new Map();
let named=0;
for(const {id,smiles,core} of current){
  assert(!excluded.has(hash(core)));
  const p=rt.input(smiles),row={};
  assert(p.input||missing.has(id),id);
  for(const lang of ['zh','en']){
    if(!p.input)continue;
    const r=namePreparedStructure(p,lang);
    assert(!r.error,id);
    const perm=namePreparedStructure({...p,input:permuteInput(p.input,20261222)},lang);
    assert.equal(perm.name,r.name,id);
    if(!r.ok)continue;
    const z=await readName(r.name,bytes);
    assert.ok(z.smiles&&!z.ambiguous,id+' '+r.name);
    assert.equal(rt.canonical(z.smiles),rt.canonical(smiles),id+' '+r.name);
    row[lang]=r.name;
  }
  assert.equal(!!row.zh,!!row.en,id);
  if(row.zh)named++;
  else assert(missing.has(id),id+' lost its name');
  results.set(id,row);
}
const pairs={I:0,S:0};
for(const [id,a] of results){
  if(!(id[0] in pairs)||!id.endsWith('a')||!a.zh)continue;
  const b=results.get(id.slice(0,-1)+'b');
  if(!b.zh)continue;
  for(const l of ['zh','en'])assert.notEqual(a[l],b[l],id);
  pairs[id[0]]++;
}
for(const id of first.uploadedBilingual)assert.ok(results.get(id)?.zh,id+' lost a bilingual output from the uploaded version');
assert.ok(results.get('L0016a')?.zh?.includes('氧杂环辛熳并'));
for(const id of ['L0622a','L0661a'])assert.ok(results.get(id)?.zh&&results.get(id)?.en,id);
assert(named>=1351&&pairs.I>=124&&pairs.S===64);
console.log({named,bothReversed:named,unnamed:current.length-named,pairs});
