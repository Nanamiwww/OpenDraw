// Third DOI-disjoint holdout. The initial score is frozen, separately
// from the list of inputs which the present implementation cannot name.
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
const first=load('literature-third-first.json','c2142d1ef6fd3d3618218d418231c80695b93ac0fa06253caf0ca02ff87d3651');
const guard=load('literature-third-check.json','088a6ab841c5210a5ed6ce1135d6471d774a440852a49ae422343ff97440a524');
const current=load('literature-third.json','8c92ee8cdcb9d57b6c5e909ba105f39befcd78d35ee66e1037908243afc656f2');
const excluded=new Set(load('literature-third-excluded.sha256','d7af58adfa43c3ff2cd1ab50b00205e63d892015452463bf4633ceac7619c330'));
const older=[...load('literature.json'),...load('literature-next.json')];
assert.deepEqual([current.length,excluded.size,first.uploadedBilingual.length,first.uploadedOnlyEn.length],[1408,19588,1229,17]);
assert.deepEqual([first.initial.unnamed.length,first.initial.unparsed.length],[75,22]);
assert.deepEqual(first.initial.conflict,['L0032a','L0106a']);
assert.deepEqual(first.initial['same-key'],['I0007a','I0007b']);
assert.deepEqual([first.unread.zh.length,first.unread.en.length,first.unread.external.length],[17,10,15]);
const missing=new Set(guard.unavailable);
assert.equal(missing.size,67);
for(const id of missing)assert(first.initial.unnamed.includes(id));
for(const [field,n] of [['id',1408],['smiles',1408],['core',1216],['doi',981]]){
  const a=new Set(older.map(r=>r[field])),b=new Set(current.map(r=>r[field]));
  assert.equal(b.size,n,field);
  if(field!=='id')for(const value of b)assert(!a.has(value),field);
}
let named=0,same=0;
const results=new Map(),differences={};
for(const {id,smiles,core} of current){
  assert(!excluded.has(hash(core)),id);
  const p=rt.input(smiles),row={};
  assert(p.input||missing.has(id),id);
  const original=rt.canonical(smiles);
  let matched=0;
  for(const lang of ['zh','en']){
    if(!p.input)continue;
    const r=namePreparedStructure(p,lang,true);
    assert(!r.error,id);
    const perm=namePreparedStructure({...p,input:permuteInput(p.input,20261223)},lang);
    assert.equal(perm.name,r.name,id);
    if(!r.ok)continue;
    const z=await readName(r.name,bytes);
    assert.ok(z.smiles&&!z.ambiguous,id+' '+r.name);
    const resolved=rt.canonical(z.smiles);
    if(resolved===original)matched++;
    else{
      const check=guard.different[id];
      assert.ok(check,id+' '+r.name);
      assert.equal(check[lang],r.name,id);
      assert.equal(resolved,rt.canonical(check.structure),id);
      differences[id]=check.status;
    }
    row[lang]=r.name;
  }
  assert.equal(!!row.zh,!!row.en,id);
  assert.notEqual(matched,1,id);
  if(row.zh){named++;if(matched===2)same++;}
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
assert(named>=1341&&same>=1338&&pairs.I>=122&&pairs.S>=61);
assert(!differences.L0106a);
console.log({named,same,unnamed:current.length-named,pairs,differences});
