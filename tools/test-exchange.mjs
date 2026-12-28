import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {exportScope,makeSmilesFile} from '../frontend/dist/js/exporter.js';
import {exchangeDiff,decodeExchange,encodeExchange,verifyExchange} from '../frontend/dist/js/exchange.js';
import {withMol} from '../frontend/dist/js/rdkit.js';
import {defineUnit} from '../frontend/dist/js/polymer.js';
await createRuntime();
const scope=doc=>exportScope({doc},false);
function draw(smi,extra={}){
  const d=new Doc();
  addMolToDoc(d,{...smilesToMol(smi),...extra});
  return d;
}
const ex=(d,f,o)=>encodeExchange(d,scope(d),f,o);
const row=(res,key='graph')=>res.rows.find(r=>r.key===key);
const compare=(a,b,key='graph')=>row(exchangeDiff(a,scope(a),{doc:b}),key)?.state;
const series=['CC(=O)Oc1ccccc1C(=O)O','[NH3]->[Pt+2](<-[NH3])(Cl)Cl','[H]C([37Cl])=C([2H])F',
  '[13CH3][C@@H](O)C(=O)O','O=C([O-])C.[Na+]','Cl/C=C/Cl','NC=CF','[CH2]CC','[2H]O[2H]'];
for(const group of ['&1:1,3','o1:1,3','o1:1,&2:3','a:1,o1:3','&1:1,&2:3','o1:1,o2:3']){
  for(const s of ['C[C@H](F)[C@H](Br)Cl','N[C@@H](Cl)[C@H](F)CO','O[C@H](C)[C@@H](C)O']){
    series.push(s+' |'+group+'|');
  }
}
let checked=0;
for(const s of series){
  const d=draw(s);
  const before=JSON.stringify(d.toJSON());
  for(const [fmt,options] of [['mol'],['sdf'],['sdf',{molVersion:'V3000'}],['smi',{cx:true}]]){
    const result=verifyExchange(d,scope(d),fmt,options);
    assert.equal(row(result).state,'same',JSON.stringify({s,fmt,result}));
    if(s.includes('|')){
      const encoded=ex(d,fmt,options).data;
      assert.ok(fmt==='smi'? !/[;()]?,w[DU]:/.test(encoded)&&/\|[^|]*[&o]\d+:/.test(encoded) : encoded.includes('V3000'));
      const n=withMol(encoded.split('\n$$$$')[0].trimEnd(),m=>JSON.parse(m.get_json()).molecules[0].stereoGroups?.filter(g=>g.type!=='abs').length);
      assert.equal(n,row(result,'groups').before,s+' '+fmt);
    }
    checked++;
  }
  assert.equal(JSON.stringify(d.toJSON()),before);
}
const single=draw('C[C@H](F)[C@H](Br)Cl |&1:1,3|');
assert.ok(ex(single,'mol',{molVersion:'V2000'}).data.includes('V2000'));
assert.throws(()=>makeSmilesFile(single));
assert.throws(()=>makeSmilesFile(draw('CCO',{name:'|&1:1,3|'})));
const same=draw('C[C@H](F)[C@H](Br)Cl |o1:1,3|');
assert.equal(compare(same,single),'changed');
for(const [s,t] of [['CCO','COC'],['[2H]O','O'],['F/C=C/Cl','F/C=C\\Cl'],['F[C@](Cl)(Br)I','F[C@@](Cl)(Br)I'],
  ['N[C@@H](Cl)[C@H](F)CO |o1:1,&2:3|','N[C@@H](Cl)[C@H](F)CO |&1:1,o2:3|']]){
  assert.equal(compare(draw(s),draw(t)),'changed',s+' / '+t);
}
const rec=draw('CCO',{name:'试样',props:[['Batch','A']]});
const cut=scope(rec);cut.atoms.delete([...cut.atoms][0]);
assert.equal(row(verifyExchange(rec,cut,'mol')).state,'unknown');
assert.equal(row(verifyExchange(rec,scope(rec),'sdf'),'fields').state,'same');
assert.equal(row(verifyExchange(rec,scope(rec),'mol'),'fields').state,'changed');
assert.equal(compare(rec,draw('CCO',{props:[['Batch','B']]}),'fields'),'changed');
const output=ex(rec,'mol');
assert.ok(decodeExchange(output,rec.style).doc);
assert.throws(()=>decodeExchange({...output,data:'not a file\n  V3000'}));
console.log('Exchange ✓',checked,'graph round trips plus opposite isomers, CX text, split selection, SDF fields, stereogroup operators and membership');
