// CCS 2017 pp.308 and 311–312. ChEBI reference IDs are documented in
// docs/naming-144-r22.md. Independent OPSIN round trips where supported.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {biochemicalName} from '../frontend/dist/js/naming-biochemical.js';
import {alkaloidName} from '../frontend/dist/js/naming-alkaloids.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {Doc} from '../frontend/dist/js/model.js';
import {namingInputGroup,namingGroups} from '../frontend/dist/js/namer.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {readName} from '../frontend/dist/js/opsin.js';
const rt=await createRuntime();
const bytes=async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const fixed=[
 ['COc1cc2c(cc1O)[C@H](Cc1ccc(O)cc1)NCC2','(8S)-3-甲氧基-苄基四氢异喹啉-2,12-二醇'], // 15950
 ['COc1cc2c(cc1OC)[C@@H]1Cc3ccc(OC)c(OC)c3CN1CC2','(13aS)-2,3,9,10-四甲氧基-小檗烷'], // 16563
 ['CN1CCc2cc3c(cc2C(=O)Cc2ccc4c(c2C1)OCO4)OCO3','N-甲基-2,3:9,10-双甲叉二氧基-7,13a-断-小檗烷'], // 16415
 ['COC1=C2C[C@@H]3N(CCC4=CC5=C(C(C2=CC=C1)=C43)OCO5)C','(6aS)-8-甲氧基-1,2-甲叉二氧基-阿朴菲烷'],
 ['COc1cc2c(cc1O)[C@@H](Cc1ccc(O)cc1)NCC2','(8R)-3-甲氧基-苄基四氢异喹啉-2,12-二醇'],
 ['COc1cc2c(cc1OC)[C@H]1Cc3ccc(OC)c(OC)c3CN1CC2','(13aR)-2,3,9,10-四甲氧基-小檗烷']
];
const seen=new Set(),errs=[],external=[];
let again=0;
const from=mol=>{const d=new Doc();addMolToDoc(d,mol,{});return d;};
const bio=d=>biochemicalName(namingInputGroup(d,namingGroups(d,[...d.atoms.keys()])[0],{biochemical:true}));
async function check(s,zh) {
  const c=rt.canonical(s);
  if(seen.has(c))return;
  seen.add(c);
  try{
    const r={...rt.input(s),smiles:c},name=biochemicalName(r);
    assert.ok(name.ok,name.reason);
    if(zh)assert.equal(name.zh,zh);
    const other=biochemicalName({...r,input:permuteInput(r.input,seen.size*31)});
    assert.deepEqual(other,name);
    for(const word of [name.zh,name.en]){
      const got=await readName(word,bytes);
      assert.equal(got.source,'biochemical',word);
      assert.equal(rt.canonical(got.smiles),c,word);
    }
    if(zh||seen.size%31===1){
      const d=from(smilesToMol(s)),data=JSON.parse(JSON.stringify(d.toJSON()));
      data.atoms.reverse();data.bonds.reverse();
      assert.deepEqual(bio(Doc.fromJSON(data)),name);
      assert.deepEqual(bio(from(parseMolfile(makeSdf(d).split('$$$$')[0]))),name);
      again++;
    }
    if(/berbin|aporphin/.test(name.en)&&!name.en.includes('seco'))external.push([name.en,c]);
  }catch(e){errs.push([s,e.message]);}
}
for(const row of fixed)await check(...row);
// Construct substitution series independently, starting at the other ring.
const series=[
 ['c1#c#c#c#c2c1CN1CCc3c#c#c#c#c3$1C2',['C','[C@H]','[C@@H]']],
 ['CN1CCc2c#c#c#c3c2$1Cc1c#c#c#c#c1-3',['C','[C@H]','[C@@H]']],
 ['c1#c#c#c#c#c1C$1N%CCc2c#c#c#c#c21',['C','[C@H]','[C@@H]']],
 ['CN1CCc2c#c#c#c#c2C(=O)Cc2c#c#c#c#c2C1',['']]
];
for(const [shape,sites] of series)for(const pos of sites){
  for(let v=0;v<256;v++){
    const sub=['','(OC)','(O)','(OCC)'];
    let k=0;
    const z=shape.replace('$',pos).replace('%',v%2?'(C)':'');
    const mod=z.replace(/#/g,()=>v>>k++&1?sub[1+(v+k)%3]:'');
    await check(mod);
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
for(const s of ['Clc1ccc2c(c1)C[C@@H]1c3ccccc3CCN1C2','COc1cc2c(cc1O)[C@H](Cc1ccc(O)cc1)N(CCC)CC2',
    'COc1cc2c(cc1O)[C@H](CCc1ccc(O)cc1)NCC2','COc1cc2c(cc1O)[C@H](Cc1ccc(O)cc1)[NH2+]CC2']){
  assert.ok(!alkaloidName(rt.input(s).input,s));
}
console.log({fixed:fixed.length,unique:seen.size,reruns:again,opsin:process.argv[2]?external.length:0,errors:errs.length});
for(const e of errs.slice(0,8))console.log(JSON.stringify(e));
assert.equal(errs.length,0);
