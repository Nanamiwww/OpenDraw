// Independent parent traversals, isomeric reference structures, systematic
// inversion, shuffled atom IDs and native/SDF round trips. Substitution
// series test the graph rules; they are not a collection of natural isolates.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {biochemicalName} from '../frontend/dist/js/naming-biochemical.js';
import {parseSmiles,writeSmiles} from '../frontend/dist/js/smiles.js';
import {parseTerpene} from '../frontend/dist/js/naming-terpenes.js';
import {Doc} from '../frontend/dist/js/model.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {namingInputGroup,namingGroups} from '../frontend/dist/js/namer.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {readName} from '../frontend/dist/js/opsin.js';
const rt=await createRuntime();
const bytes=async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const parents=[
 ['CC1CCC(C(C)C)CC1','对-薄荷烷','p-menthane',1],
 ['CC1CCC2CC1C2(C)C','蒎烷','pinane',1],
 ['CC12CCC(CC1)C2(C)C','莰烷','bornane',1],
 ['CC12CCC(C1)C(C)(C)C2','葑烷','fenchane'],
 ['CC1CCC2C(C1)C2(C)C','蒈烷','carane',1],
 ['CC1CCC2(C(C)C)CC12','苎烷','thujane',1],
 ['CCC(C)CCCC(C)CCCC(C)C','金合欢烷','farnesane'],
 ['CCC(C)CCC1C(C)CCCC1(C)C','环金合欢烷','cyclofarnesane'],
 ['CC(C)CCCC(C)C1CCC(C)CC1','没药烷','bisabolane'],
 ['CCC1(C)CCC(C(C)C)CC1C(C)C','榄烷','elemane'],
 ['CC1CCCC(C)CCC(C)(C)CCC1','葎草烷','humulane'],
 ['CC(C)C1CCC2(C)C(C)CCC2C1C','苦味毒烷','picrotoxane'],
 ['CCC1CCC2(C)C(C)CCC2(C)C1C','绿苔烷','pinguisane'],
 ['CC1CCCC(C)C2CC(C)(C)C2CC1','石竹烷','caryophyllane'],
 ['CC1CCC2(CC1)C(C)CCCC2(C)C','花柏烷','chamigrane'],
 ['CCC(C)CCCC(C)CCCC(C)CCCC(C)C','植烷','phytane'],
 ['CC1CCCC(C)CCC(C(C)C)CCC(C)CCC1','烟草烷','cembrane']
];
const tests=[
 ['C1(=CC[C@H](CC1=O)C(=C)C)C','(4R)-对-薄荷-1,8-二烯-6-酮','(4R)-p-mentha-1,8-dien-6-one',1],
 ['[C@@H]12C(=CC[C@@H](C1(C)C)C2)CO','(1S,5R)-蒎-2-烯-10-醇','(1S,5R)-pin-2-en-10-ol',1],
 ['[C@]12(C(C[C@@H](CC1)C2(C)C)=O)C','(1R,4R)-莰烷-2-酮','(1R,4R)-bornan-2-one',1],
 ['[C@]12(C(C([C@@H](CC1)C2)(C)C)=O)C','(1R,4S)-葑烷-2-酮','(1R,4S)-fenchan-2-one'],
 ['[C@H]12CC(=CC[C@H]1C2(C)C)C','(1S,6R)-蒈-3-烯','(1S,6R)-car-3-ene',1],
 ['[C@@]12(CCC([C@H]1C2)=C)C(C)C','(1R,5R)-苎-4(10)-烯','(1R,5R)-thuj-4(10)-ene',1],
 ['C=C[C@@](C)(O)CC/C=C(\\C)CCC=C(C)C','(3S,6E)-金合欢-1,6,10-三烯-3-醇','(3S,6E)-farnesa-1,6,10-trien-3-ol'],
 ['[C@@H]1(C=CC(CC1)=C)[C@H](CC(C=C(C)C)=O)C','(1S,10S)-没药-2,4(14),7(11)-三烯-8-酮','(1S,10S)-bisabola-2,4(14),7(11)-trien-8-one'],
 ['C(=C)[C@@]1(CC[C@H](C[C@H]1C(=C)C)C(C)(C)O)C','(5S,7R,10S)-榄-1,3-二烯-11-醇','(5S,7R,10S)-elema-1,3-dien-11-ol'],
 ['C1\\C=C(\\CC\\C=C(C(\\C=C\\C1(C)C)=O)/C)C','(2E,6E,9E)-葎草-2,6,9-三烯-8-酮','(2E,6E,9E)-humula-2,6,9-trien-8-one'],
 ['[C@H]1(CC[C@@]2([C@]1(CC=C([C@H]2C)C=C)C)C)C','(1R,4R,8S,9S)-绿苔-5,10-二烯','(1R,4R,8S,9S)-pinguisa-5,10-diene'],
 ['C1C\\C(=C\\CCC([C@@H]2[C@@H]1C(C2)(C)C)=C)C','(3E,8S,9R)-石竹-3,7(15)-二烯','(3E,8S,9R)-caryophylla-3,7(15)-diene'],
 ['C1C=C(CC[C@@]11C(CCCC1(C)C)=C)C','(6R)-花柏-2,7(14)-二烯','(6R)-chamigra-2,7(14)-diene'],
 ['C(\\C=C(\\CCC[C@@H](CCC[C@@H](CCCC(C)C)C)C)C)O','(2E,7R,11R)-植-2-烯-1-醇','(2E,7R,11R)-phyt-2-en-1-ol'],
 ['[C@]1(C\\C=C(\\CC\\C=C(\\CC\\C=C(\\CC1)C)C)C)(C(C)C)O','(1S,3E,7E,11E)-烟草-3,7,11-三烯-1-醇','(1S,3E,7E,11E)-cembra-3,7,11-trien-1-ol']
];
const seen=new Set(),errs=[],external=[];
let again=0;
const from=mol=>{const d=new Doc();addMolToDoc(d,mol,{});return d;};
const bio=d=>biochemicalName(namingInputGroup(d,namingGroups(d,[...d.atoms.keys()])[0],{biochemical:true}));
async function check(s,zh,en,opsin) {
  const c=rt.canonical(s);
  if(seen.has(c))return;
  seen.add(c);
  try{
    const r={...rt.input(s),smiles:c},name=biochemicalName(r);
    assert.ok(name.ok,name.reason);
    if(zh){assert.equal(name.zh,zh);assert.equal(name.en,en);}
    const other=biochemicalName({...r,input:permuteInput(r.input,seen.size*43)});
    assert.deepEqual(other,name);
    for(const word of [name.zh,name.en]){
      assert.ok(parseTerpene(word),word);
      const got=await readName(word,bytes);
      assert.equal(got.source,'biochemical');
      assert.equal(rt.canonical(got.smiles),c,word);
    }
    if(zh||seen.size%29===1){
      const d=from(smilesToMol(s)),data=JSON.parse(JSON.stringify(d.toJSON()));
      data.atoms.reverse();data.bonds.reverse();
      assert.deepEqual(bio(Doc.fromJSON(data)),name);
      assert.deepEqual(bio(from(parseMolfile(makeSdf(d).split('$$$$')[0]))),name);
      again++;
    }
    if(opsin)external.push([name.en,c]);
  }catch(e){errs.push([s,e.message]);}
}
for(const row of tests)await check(...row);
for(const [s,zh,en,opsin] of parents){
  await check(s,zh,en,opsin);
  const g=parseSmiles(s);
  const choices=[];
  g.atoms.forEach(({h},i)=>{
    for(const bonds of [[1],[2],[1,2]])if(h>=bonds.reduce((a,b)=>a+b))choices.push({i,bonds});
  });
  for(const x of choices)for(const y of [null,...choices]){
    if(y&&x.i>=y.i)continue;
    const h=structuredClone(g);
    for(const m of [x,y].filter(Boolean)){
      for(const order of m.bonds){
        h.atoms[m.i].h-=order;h.bonds.push({a:m.i,b:h.atoms.length,order});h.atoms.push({el:'O',h:2-order});
      }
    }
    await check(writeSmiles(h),null,null,opsin);
  }
}
if(process.argv[2]){
  const run=spawnSync('java',['-Dfile.encoding=UTF-8','-jar',process.argv[2],'-o','smi'],{
    input:external.map(([en])=>en).join('\n')+'\n',encoding:'utf8',maxBuffer:64*1024*1024});
  assert.equal(run.status,0);
  const result=run.stdout.replace(/\r/g,'').split('\n');
  assert.equal(result.length,external.length+1);
  external.forEach(([en,c],i)=>{
    if(!result[i]||rt.canonical(result[i])!==c)errs.push(['external',en,c,result[i]]);
  });
}
for(const bad of ['蒎烷-1-酮','莰烷-2,3-醇','葑烷-14-酸','莰-6,6-二烯','蒈-1(9)-烯','花柏-2(16)-烯','(2S,2R)-莰烷-2-醇']){
  assert.equal(parseTerpene(bad),null,bad);
}
for(const bad of ['(10S)-蒎烷','(8E)-对-薄荷-1,8-二烯','(2E)-莰烷']){
  assert.ok(!(await readName(bad,bytes)).smiles,bad);
}
for(const s of ['CC1CCC(C(C)C)CC1N','CC1CCC(C(C)C)CC1OC','CC1CCC(C(C)C)CC1OO','CC1CCC(C(C)C)CC1[O-]','[13CH3]C1CCC(C(C)C)CC1']){
  const r=rt.input(s);assert.ok(!biochemicalName({...r,smiles:rt.canonical(s)}).ok);
}
console.log({parents:parents.length,fixed:tests.length,unique:seen.size,reruns:again,opsin:process.argv[2]?external.length:0,errors:errs.length});
for(const e of errs.slice(0,12))console.error(JSON.stringify(e));
assert.equal(errs.length,0);
