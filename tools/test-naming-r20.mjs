// Exact bilingual strings, complete record preparation, reindexing invariance
// and optional comparison with the previous release and OPSIN 2.10.
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { createRuntime, permuteInput } from './naming-major-acceptance/runtime.mjs';
import { inchiInfo } from '../frontend/dist/js/rdkit.js';
import { NAMING_VERSION } from '../frontend/dist/js/naming.js';

const {values} = parseArgs({options:{baseline:{type:'string'},opsin:{type:'string'},only:{type:'string'}}});
assert.ok(NAMING_VERSION>=20);
const tests=['materials','organic','inorganic','nucleotides','peptides'];
if (values.only && !tests.includes(values.only)) throw Error('Unknown suite');
async function load(root) {
  const rt=await createRuntime(root);
  const from=file=>import(root?pathToFileURL(path.resolve(root,'frontend/dist/js',file)).href:'../frontend/dist/js/'+file);
  const {namingInputGroup,namingSnapshot,namingGroups}=await from('namer.js');
  const {Doc}=await from('model.js'), {addMolToDoc,smilesToMol}=await from('io.js');
  const {namePreparedStructure,NAMING_VERSION:version}=await from('naming.js');
  const {biochemicalName}=await from('naming-biochemical.js');
  const prepare=(s,bio)=>{
    const d=new Doc(), m=smilesToMol(s);
    assert.ok(m,'SMILES import '+s);
    addMolToDoc(d,m,{});
    const groups=namingGroups(d,[...d.atoms.keys()]);
    assert.equal(groups.length,1,s);
    const p=namingSnapshot(d,groups[0]);
    if (!p.snapshot) return {reason:p.reason};
    const clean=Doc.fromJSON(p.snapshot);
    const ready=namingInputGroup(clean,p.group,{biochemical:bio});
    if (ready.nucleotideSalt) assert.equal(ready.input.components.length,groups[0].frags.length,s);
    return ready;
  };
  const name=(ready,bio)=>{
    if (!ready.input) return {reason:ready.reason};
    if (bio) return biochemicalName(ready);
    const zh=namePreparedStructure(ready,'zh'), en=namePreparedStructure(ready,'en');
    if (zh.error || en.error) throw Error('Internal error in systematic naming');
    return {zh:zh.name,en:en.name,reason:zh.reason || en.reason};
  };
  return {rt,prepare,name,version};
}
const current=await load(), old=values.baseline?await load(values.baseline):null;
if (old) assert.equal(old.version,19,'The comparison requires a rule 19 source tree');
// Preserve the original rule-20 fixtures. Table 8-1 continues on
// p. 413 and includes selenocysteine. Under CCS §8.5.3.3 the Chinese
// peptide name omits L here. Both the old and the current spelling
// must read back to the same stereochemical graph.
const secNames=new Map([
  ['O=C(O)CNC(=O)[C@H](C[SeH])N',['L-硒代半胱氨酰甘氨酸','硒代半胱氨酰甘氨酸']],
  ['OC(=O)[C@H](C[SeH])NC(=O)CN',['甘氨酰-L-硒代半胱氨酸','甘氨酰硒代半胱氨酸']]
]);
const secChecked=new Set();
const unique=new Set(), reverse=[], failures=[];
let total=0, mismatches=0, oldNeither=0, oldMissingZh=0, oldBoth=0, rejected=0, keys=0;
function check(condition,...issue) {
  if (condition) return;
  mismatches++;
  if (failures.length<32) failures.push(issue);
}
for (const group of tests) {
  if (values.only && group!==values.only) continue;
  const before=total, declined=rejected, delta=oldMissingZh, none=oldNeither;
  const {cases,negatives}=await import('./rule20/'+group+'.mjs');
  for (const [s,en,zh,opts={}] of cases) {
    total++;
    try {
      const canon=current.rt.canonical(s);
      check(!unique.has(canon),'duplicate',s,canon);
      unique.add(canon);
      const bio=!!opts.bio, prepared=current.prepare(s,bio);
      if (opts.key) { keys++; check(inchiInfo(s)?.key===opts.key,'InChIKey',s,opts.key,inchiInfo(s)?.key); }
      let expectedZh=zh;
      if(group==='peptides'&&secNames.has(s)){
        const [oldZh,newZh]=secNames.get(s);
        assert.equal(zh,oldZh);
        expectedZh=newZh;
        const {readName}=await import('../frontend/dist/js/opsin.js');
        for(const word of [oldZh,newZh]){
          const hit=await readName(word);
          check(hit.smiles&&!hit.ambiguous&&current.rt.canonical(hit.smiles)===canon,'Sec',word,s,hit);
        }
        secChecked.add(s);
      }
      const assertPair=(p,b,label)=>{
        const r=current.name(p,b);
        check(r.zh===expectedZh && r.en===en,label,s,{en,zh:expectedZh},r);
      };
      assertPair(prepared,bio,'name');
      if (prepared.input) assertPair({...prepared,input:permuteInput(prepared.input,0x2043+total)},bio,'reindex');
      if (opts.both) assertPair(current.prepare(s,!bio),!bio,'second mode');
      if (old) {
        const r=old.name(old.prepare(s,bio),bio);
        if (!r.zh) oldMissingZh++;
        if (!r.zh && !r.en) oldNeither++;
        if (r.zh && r.en) oldBoth++;
      }
      if (opts.opsin) reverse.push([s,en,canon]);
    } catch (error) { check(false,'exception',s,error.message); }
  }
  // Previously unsupported structures now covered by additional
  // nomenclature. Keep the original inputs and check the exact promotion.
  const promoted = new Map([
    ['C[TeH]',['methanetellurol','甲碲醇']],
    ['O=[Se]1c2ccccc2C(=O)c2ccccc21',['9H-selenoxanthen-9-one 10-oxide','9H-硒杂蒽-9-酮 10-氧化物']],
    ['C[Zn]OC',['methoxy(methyl)zinc','甲氧基(甲基)锌']],
    ['C[Sn](C)(C)OCC',['ethoxytrimethylstannane','乙氧基(三甲基)锡烷']]
  ]);
  for (const [s,bio=false] of negatives) {
    if (promoted.has(s) && NAMING_VERSION>=21) {
      const r=current.name(current.prepare(s,bio),bio);
      assert.deepEqual([r.en,r.zh],promoted.get(s));
      continue;
    }
    rejected++;
    try {
      const ready=current.prepare(s,bio);
      const r=current.name(ready,bio);
      check(!r.zh && !r.en && !!r.reason,'refusal',s,r);
      if (ready.input) {
        const p=current.name({...ready,input:permuteInput(ready.input,67)},bio);
        check(!p.zh && !p.en && !!p.reason,'reindexed refusal',s,p);
      }
    } catch (error) { check(false,'uncontrolled refusal',s,error.message); }
  }
  console.log(JSON.stringify({group,structures:total-before,negatives:rejected-declined,
    ...(old && {previouslyNoChinese:oldMissingZh-delta,previouslyNoName:oldNeither-none})}));
}
if (values.opsin && reverse.length) {
  const r=spawnSync('java',['-Dfile.encoding=UTF-8','-jar',values.opsin,'-o','smi'],
    {input:reverse.map(([,en])=>en).join('\n')+'\n',encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024});
  assert.equal(r.status,0,r.stderr);
  const smiles=r.stdout.split(/\r?\n/);
  reverse.forEach(([s,en,canon],i)=>{
    let decoded=null;
    if (smiles[i]) try { decoded=current.rt.canonical(smiles[i]); } catch {}
    check(canon===decoded,'OPSIN',s,en,canon,decoded);
  });
}
for (const f of failures) console.error(JSON.stringify(f));
const counts={total,unique:unique.size,rejected,keys,...(old && {oldNeither,oldMissingZh,oldBoth}),
  ...(values.opsin && {opsin:reverse.length}),mismatches};
console.log(JSON.stringify(counts));
if(!values.only||values.only==='peptides')assert.equal(secChecked.size,2);
assert.equal(mismatches,0,'Rule 20 regression');
