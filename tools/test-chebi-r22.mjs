// Public regression set originally held out from development. See rule22/README.md.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {readName} from '../frontend/dist/js/opsin.js';
const {values}=parseArgs({options:{baseline:{type:'string'}}});
const raw=readFileSync(new URL('./rule22/chebi-258.json',import.meta.url));
assert.equal(createHash('sha256').update(raw).digest('hex'),'89eef24351845f385432d5e2e6cf288be312e9f2d8ba16d8913bc8c8f1ccb9b9');
const rows=JSON.parse(raw);
const firstRaw=readFileSync(new URL('./rule22/chebi-first.json',import.meta.url));
assert.equal(createHash('sha256').update(firstRaw).digest('hex'),'7286b9e55dbf29fc92fa3ae20bd6795817c074a97cd6f61411ee1d14106533f5');
const first=JSON.parse(firstRaw);
const old=readFileSync(new URL('./rule22/unnamed-regression.json',import.meta.url));
assert.equal(createHash('sha256').update(old).digest('hex'),'e446d5b36ea0753b41726636443e32680536f829f7df47d4cdaffa7eb2ecd2a0');
const unavailable=new Set(JSON.parse(old).chebi);
assert.equal(unavailable.size,237);
const keys=['notNamed','onlyEn','unreadZh','unreadEn'];
const initial=Object.fromEntries(keys.map(k=>[k,new Set(first[k])]));
const ids=new Set(rows.map(([id])=>id));
assert.deepEqual(keys.map(k=>initial[k].size),[273,6,169,70]);
for(const k of keys)for(const id of initial[k])assert(ids.has(id),id);
for(const id of initial.onlyEn)assert(!initial.notNamed.has(id));
for(const id of [...initial.unreadZh,...initial.unreadEn])
  assert(!initial.notNamed.has(id)&&!initial.onlyEn.has(id));
assert.equal(rows.length,5493);
for(const i of [0,1])assert.equal(new Set(rows.map(row=>row[i])).size,rows.length);
const data=async file=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
const {input,canonical}=await createRuntime();
const pair=(r,name)=>r.input?['zh','en'].map(lang=>{
  const v=name(r,lang);
  return v.ok?v.name:null;
}):[null,null];
let original;
if(values.baseline){
  const root=path.resolve(values.baseline);
  const rt=await createRuntime(root);
  const mod=await import(pathToFileURL(path.join(root,'frontend/dist/js/naming.js')));
  assert.equal(mod.NAMING_VERSION,21);
  original=s=>{
    try{return pair(rt.input(s),mod.namePreparedStructure).every(Boolean);}
    catch(e){if(e?.integrity)return false;throw e;}
  };
}
const results={total:rows.length,bilingual:0,onlyEn:0,exact:[0,0],unread:[0,0],resonance:[0,0]};
const base={bilingual:0,added:0,lost:[]};
for(const [id,s] of rows){
  const r=input(s),names=pair(r,namePreparedStructure),ok=names.every(Boolean);
  if(original){
    const prev=original(s);
    if(prev)base.bilingual++;
    if(ok&&!prev)base.added++;
    if(prev&&!ok)base.lost.push(id);
  }
  const newPair=initial.notNamed.has(id)||initial.onlyEn.has(id);
  if(['68666','70779','70780','70790','70809'].includes(id))assert.ok(ok,id+' lost a shared fusion carbon');
  if(!ok){
    assert(newPair&&unavailable.has(id),id+' lost a previously available name');
    if(initial.onlyEn.has(id))assert(names[1],id+' lost the English name');
    if(names[1])results.onlyEn++;
    continue;
  }
  results.bilingual++;
  assert.deepEqual(pair({...r,input:permuteInput(r.input,184511)},namePreparedStructure),names,id);
  const expected=canonical(s);
  for(const [i,n] of names.entries()){
    if(id==='70790'||id==='70809'){
      assert.ok(n.includes('[1,6a-c]'),n);
      for(const wrong of ['1,1,6a-c','1,6a,6a-c']){
        const bad=await readName(n.replace('1,6a-c',wrong),data);
        assert.ok(!bad.smiles&&bad.code==='locants',n+' '+wrong);
      }
    }
    const p=await readName(n,data);
    if(!p.smiles){
      assert(newPair||initial[i?'unreadEn':'unreadZh'].has(id),id+' no longer readable: '+n);
      results.unread[i]++;continue;
    }
    const actual=canonical(p.smiles);
    if(expected===actual){results.exact[i]++;continue;}
    // Count separately, even though both structures have the same standard
    // InChIKey. Require this exact pair, including stereochemistry.
    assert.equal(id,'17825',[id,n,expected,actual].join(' '));
    assert.equal(expected,'C[n+]1cn([C@@H]2O[C@H](COP(=O)(O)O)[C@@H](O)[C@H]2O)c2nc(N)[nH]c(=O)c21');
    assert.equal(actual,'Cn1c[n+]([C@@H]2O[C@H](COP(=O)(O)O)[C@@H](O)[C@H]2O)c2nc(N)[nH]c(=O)c21');
    results.resonance[i]++;
  }
}
console.log({results,...(original&&{base})});
assert(results.bilingual>=5262);
assert.deepEqual(results,{total:5493,bilingual:results.bilingual,onlyEn:0,
  exact:[results.bilingual-1,results.bilingual-1],unread:[0,0],resonance:[1,1]});
if(original)assert.deepEqual(base,{bilingual:4925,added:results.bilingual-4925,lost:[]});
