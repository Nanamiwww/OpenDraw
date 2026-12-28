// Re-run after the blind panel was opened. Initial decisions are immutable.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {nameSrc,nameStale} from '../frontend/dist/js/identity.js';
import {readName} from '../frontend/dist/js/opsin.js';

const rt=await createRuntime();
const file=f=>readFileSync(new URL('./rule22/'+f,import.meta.url));
const bytes=async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const raw=file('literature.json');
assert.equal(hash(raw),'b7aaf2134fef46aefba883d2fcbe6bfc41a55db7684c3c877405dd39a2064444');
assert.equal(hash(file('literature-excluded.sha256')),'b3d43e42497d9aad13ed975ebc408fd018cd88d5791580152bbd06c913f00c5f');
const excluded=new Set(file('literature-excluded.sha256').toString().trim().split('\n'));
const rows=JSON.parse(raw),first=JSON.parse(file('literature-first.json'));
const refs=new Map(file('literature-check.txt').toString().trim().split(/\r?\n/).map(line=>{
  const [id,zh,en]=line.split('|');return [id,{en,zh}];
}));
assert.deepEqual([rows.length,new Set(rows.map(r=>r.core)).size,new Set(rows.map(r=>r.id)).size,refs.size,excluded.size],[1408,1216,1408,38,16080]);
const {initial}=first;
assert.equal(hash(file('literature-first.json')),'9e79b6fdcaaac7c150ee30106226cf2a1d61470c8532ce6aecdc7e14c6569420');
const exceptions=file('unnamed-regression.json');
assert.equal(hash(exceptions),'e446d5b36ea0753b41726636443e32680536f829f7df47d4cdaffa7eb2ecd2a0');
const unnamed=new Set(JSON.parse(exceptions).literature);
assert.equal(unnamed.size,56);
assert.deepEqual(['unnamed','unparsed','partial','conflict'].map(k=>initial[k].length),[114,87,1,1]);
assert.deepEqual(initial.conflict,['L0548a']);
assert.equal(first.uploadedBilingual.length,1247);
const counters={bilingual:0,exact:0,unread:0,unnamed:0,isomer:0,stereo:0};
const groups=new Map();
const inverse=async(name,key)=>{
  const test=await readName(name,bytes);
  assert(test.smiles&&!test.ambiguous,name);
  assert.equal(rt.canonical(test.smiles),key,name);
};
for(const {smiles,core,id,formula,graph} of rows){
  assert(!excluded.has(hash(core))&&parseInt(hash(core).slice(-1),16)>=3);
  const set=id.slice(0,-1);
  if(!groups.has(set))groups.set(set,[]);
  const p=rt.input(smiles),key=rt.canonical(smiles);
  assert(p.input&&key,id);
  const perm={...p,input:permuteInput(p.input,20261222)};
  const row={formula,graph,core,ok:true,exact:true};
  for(const lang of ['zh','en']){
    const r=namePreparedStructure(p,lang);
    assert(!r.error,id);
    assert.equal(r.name,namePreparedStructure(perm,lang).name,id);
    if(!r.ok){
      assert.notEqual(id,'L0471a','shared peripheral carbon');
      assert(unnamed.has(id)&&initial.unnamed.includes(id)&&!first.uploadedBilingual.includes(id),id);
      row.ok=false;row.exact=false;
      continue;
    }
    row[lang]=r.name;
    await inverse(r.name,key);
    if(refs.has(id))await inverse(refs.get(id)[lang],key);
    if(id==='L0548a'){
      const fixed=lang==='zh'?'N-(9H-三苯并[a,c,e][7]轮烯-9-亚基)-1H-吲哚-1-胺':
        'N-(9H-tribenzo[a,c,e][7]annulen-9-ylidene)-1H-indol-1-amine';
      assert.equal(r.name,fixed);
      const doc=new Doc();addMolToDoc(doc,smilesToMol(smiles),{});
      const atoms=[...doc.atoms.keys()],src=nameSrc(doc,atoms);
      for(const ver of [21,22])for(const [name,status] of [[fixed,null],[fixed.replace(/9/g,'13'),'rules']]){
        const t=doc.addText(0,10,name,{gen:{lang,ver,eng:'OpenDraw 1.0.44',atoms,src}});
        assert.equal(nameStale(doc,t),status);
        assert.equal(t.text,name);
      }
    }
  }
  assert.equal(!!row.zh,!!row.en,id);
  if(row.ok)counters.bilingual++;
  if(row.exact)counters.exact++;else counters[row.ok?'unread':'unnamed']++;
  groups.get(set).push(row);
}
for(const [id,pair] of groups){
  if(id[0]==='L'){assert.equal(pair.length,1);continue;}
  assert.equal(pair.length,2);
  const [a,b]=pair;
  assert.equal(a.core,b.core);
  assert.equal(a.formula,b.formula);
  assert.equal(a.graph===b.graph,id[0]==='S');
  for(const lang of ['zh','en'])if(a[lang]&&b[lang])assert.notEqual(a[lang],b[lang],id);
  if(a.exact&&b.exact)counters[id[0]==='S'?'stereo':'isomer']++;
}
// Test all 13 hydrogen-bearing sites by substituting into the independent
// parent graph. The symmetry-related locants are not counted as unique graphs.
const ring='C1c2ccccc2c2ccccc2c2ccccc21';
for(const el of ['F','Br','Cl']){
  let sites=0;
  for(let i=0;i<ring.length;i++){
    if(i!==0&&!(ring[i]==='c'&&ring[i+1]==='c'))continue;
    const j=i===0?2:i+1;
    const s=ring.slice(0,j)+'('+el+')'+ring.slice(j);
    for(const lang of ['zh','en']){
      const {name}=rt.name(s,lang);
      assert(name,s);
      if(!i)assert.match(name,/^9-/);
      await inverse(name,rt.canonical(s));
    }
    ++sites;
  }
  assert.equal(sites,13);
}
console.log(counters);
assert(counters.bilingual>=1353&&counters.exact===counters.bilingual&&counters.isomer>=124&&counters.stereo>=62);
