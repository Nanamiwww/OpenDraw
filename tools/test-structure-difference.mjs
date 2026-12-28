import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol,addMolToDoc,docToMolfile} from '../frontend/dist/js/io.js';
import {chemicalIndex,claimKey} from '../frontend/dist/js/series-compare.js';
import {structureDifference} from '../frontend/dist/js/structure-difference.js';
import {canvasStructures} from '../frontend/dist/js/structure-order.js';
import {researchGraph} from '../frontend/dist/js/research-graph.js';

await createRuntime();
function sample(smiles,field,value){
  const d=new Doc();
  addMolToDoc(d,smilesToMol(smiles));
  if(field){
    const r=d.addRecord('private',[['Sample','private'],['OPENDRAW_'+field,value]]);
    for(const a of d.atoms.values())a.rec=r.id;
    d.touch();
  }
  return d;
}
const entry=d=>canvasStructures(d)[0];
let total=0;
function compare(a,b,shared=false){
  const before=JSON.stringify([a.toJSON(),b.toJSON()]);
  const delta=structureDifference(a,entry(a),b,entry(b),shared);
  assert.equal(JSON.stringify([a.toJSON(),b.toJSON()]),before);
  if(delta){
    assert.ok(!JSON.stringify(delta.changes).includes('private'));
    const matched=delta.map.filter(i=>i>=0);
    assert.equal(new Set(matched).size,matched.length);
    for(const {left,right} of delta.changes){
      for(const [d,side] of [[a,left],[b,right]])if(side){
        for(const id of side.atoms)assert.ok(d.atoms.has(id));
        for(const id of side.bonds)assert.ok(d.bonds.has(id));
      }
    }
  }
  total++;
  return delta;
}
for(const [a,b,kind,types] of [
  ['CCO','OCC','duplicate',[]],
  ['C1=CC=CC=C1','c1ccccc1','duplicate',[]],
  ['[H]OC','OC','duplicate',[]],
  ['C[C@H](F)CO','OC[C@@H](F)C','duplicate',[]],
  ['CCO','COC','constitutional',['h','h','break','form']],
  ['COc1ccc(Br)cc1','COc1cc(Br)ccc1','positional',['h','h','break','form']],
  ['C[C@H](O)F','C[C@@H](O)F','enantiomers',['cip']],
  ['CC(O)F','C[C@@H](O)F','unresolved',['cip']],
  ['C[C@H](F)[C@H](Br)Cl','C[C@H](F)[C@@H](Br)Cl','diastereomers',['cip']],
  ['C/C=C/C','C/C=C\\C','geometry',['bondStereo']],
  ['[13CH3]CO','C[13CH2]O','isotope',['iso','iso']],
  ['CCl','CF','',['element']],
  ['Clc1ccccc1','Brc1ccccc1','',['element']],
  ['CC=O','CCO','',['order','h','h']],
  ['[CH2]C','CC','',['rad','h']],
  ['CC[NH3+]','CCN','',['q','h']],
  ['[Cl-].C[NH3+]','[Br-].C[NH3+]','component',['added','removed']]
]){
  for(const [x,y] of [[a,b],[b,a]]){
    const delta=compare(sample(x),sample(y));
    assert.equal(delta.kind,kind,x);
    assert.deepEqual(delta.changes.map(c=>c.type).sort(),types.slice().sort(),x);
    if(kind==='enantiomers')assert.match(delta.changes[0].right.value,/[RS]$/);
    if(kind==='geometry')assert.match(delta.changes[0].right.value,/[EZ]$/);
  }
}
for(const [s,f,x,y,n] of [
  ['CC=C=CC','AXIAL_STEREO','Ra','Sa',3],
  ['O=C(O)c1cccc(Br)c1-c1c(Br)cccc1C(=O)O','AXIAL_STEREO','Ra','Sa',2],
  ['Brc1cc2ccc1CCc1ccc(cc1)CC2','PLANAR_STEREO','Rp','Sp',6],
  ['c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12','HELICITY','P','M',5]
]){
  const a=sample(s,f,x),b=sample(s,f,y);
  assert.equal(chemicalIndex(a,entry(a)),null);
  assert.equal(researchGraph(a,entry(a).atoms),null);
  assert.throws(()=>docToMolfile(a,entry(a).atoms));
  assert.equal(compare(a,sample(s)).kind,'unresolved');
  assert.equal(compare(a,sample(s,f,x)).kind,'duplicate');
  for(const shared of [true,false]){
    const delta=compare(a,b,shared);
    assert.equal(delta.source,shared?'id':'graph');
    assert.equal(delta.kind,'stereo');
    assert.deepEqual(delta.changes.map(v=>v.type),['configuration']);
    assert.equal(delta.changes[0].left.atoms.length,n);
  }
}
const geometry=(field,value)=>{
  const d=sample('N[Pt](N)(Cl)Cl',field,value);
  return claimKey(d,entry(d).atoms);
};
assert.deepEqual(geometry('PT_GEOMETRY','cis'),geometry('COORD_GEOMETRY','square-cis'));
assert.notDeepEqual(geometry('COORD_GEOMETRY','square-trans'),geometry('COORD_GEOMETRY','square-cis'));
assert.equal(compare(sample('CC','AXIAL_STEREO','invalid'),sample('CC')),undefined);
assert.notEqual(compare(sample('CC','AXIAL_STEREO','Ra'),sample('CC','AXIAL_STEREO','Ra')).kind,'duplicate');
assert.equal(compare(sample('CC','SPIN_MULTIPLICITY','1'),sample('CC','SPIN_MULTIPLICITY','3')).kind,'claim');
{
  const a=sample('C[C@@H](O)F'),atom=[...a.atoms.values()][1];
  atom.mdlRelative=1;a.touch();
  const b=a.clone();b.atoms.get(atom.id).mdlRelative=-1;b.touch();
  const result=compare(a,b,true);
  assert.ok(result.uncertain);
  assert.deepEqual(result.changes.map(v=>v.type),['group']);
  b.atoms.get(atom.id).mdlRelative=4;b.touch();
  assert.equal(compare(a,b,true).changes.length,0);
}
{
  const a=sample('C'.repeat(88)),b=a.clone();
  for(const atom of b.atoms.values())atom.x+=10;
  b.touchGeometry();
  assert.equal(compare(a,b),undefined);
  assert.equal(compare(a,b,true).changes.length,0);
}
console.log('Non-mutating atom, bond, stereo, claim and snapshot comparisons passed',total);
