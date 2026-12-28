import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {geometryValue,readCoordinateFile,checkedModel,writeCoordinates,dot,cross} from '../frontend/dist/js/conformer-data.js';
import {turnAxes} from '../frontend/dist/js/conformer-scene.js';
import {withMol} from '../frontend/dist/js/rdkit.js';
import {orbitalCoordinates} from '../frontend/dist/js/orbital-session.js';
import {makeJob,provisionalGeometry,quantumInput,orbitalTable} from '../frontend/dist/js/orbital-data.js';
import {xyzText} from '../frontend/dist/js/calculation-data.js';
import {readXyz} from '../frontend/dist/js/calculation-log.js';
await createRuntime();
const sample=k=>JSON.parse(fs.readFileSync('tools/fixtures/conformers/'+k+'.json','utf8'));
const lactic=checkedModel(sample('lactic'),'C[C@H](O)C(=O)O'),undetermined=sample('achiral');
assert.throws(()=>checkedModel(lactic,'C[C@@H](O)C(=O)O'));
assert.throws(()=>checkedModel({...lactic,bonds:[[0,10000,1]]}));
assert.throws(()=>writeCoordinates(undetermined,0,'sdf'));
assert.throws(()=>writeCoordinates(undetermined,0,'xyz'));
const xyz=writeCoordinates(lactic,0,'xyz'),sdf=writeCoordinates(lactic,0,'sdf');
assert.equal(Number(xyz.split('\n')[0]),lactic.atoms.length);
assert.equal(withMol(lactic.conformers[0].block,m=>m.get_smiles(),{removeHs:true}),lactic.smiles);
const files=readCoordinateFile(sdf+sdf);
assert.equal(files.length,2);assert.equal(files[0].atoms.length,lactic.atoms.length);
assert.throws(()=>readCoordinateFile('this is not an SD file'));
assert.equal(orbitalCoordinates(sdf+sdf,'sdf').conformers.length,2);
// Derive stereo from 3D coordinates only. A reflection is a different
// stereoisomer and must not be grouped as another pose of the same molecule.
const withoutWedges=mirror=>sdf.split('\n').map((s,i)=>{
  const j=i-4;
  if(j<0)return s;
  if(j<lactic.atoms.length)return (mirror?(-Number(s.slice(0,10))).toFixed(4).padStart(10):s.slice(0,10))+s.slice(10,39)+'  0'+s.slice(42);
  if(j<lactic.atoms.length+lactic.bonds.length)return s.slice(0,9)+'  0'+s.slice(12);
  return s;
}).join('\n');
const right=withoutWedges(false),left=withoutWedges(true);
const stereoid=block=>withMol(block.split('M  END')[0]+'M  END\n',m=>m.get_smiles(),{removeHs:true});
assert.match(stereoid(right),/@/);
assert.notEqual(stereoid(right),stereoid(left));
assert.equal(readCoordinateFile(right+left).length,2);
assert.equal(orbitalCoordinates(right+right,'sdf').conformers.length,2);
assert.throws(()=>orbitalCoordinates(right+left,'sdf'),/立体构型/);
// Even retaining the old wedges and parity cannot make reflected
// coordinates a second conformer of the original stereoisomer.
const inverted=sdf.split('\n').map((s,i)=>i>=4&&i<16?(-Number(s.slice(0,10))).toFixed(4).padStart(10)+s.slice(10):s).join('\n');
assert.throws(()=>orbitalCoordinates(sdf+inverted,'sdf'),/立体构型不同/);
// Opposite R/S and E/Z geometries can have the same isomeric SMILES
// after a wavy single bond or crossed double bond suppresses assignment.
const alkene=side=>{
  const row=(el,x,y,z)=>[x,y,z].map(n=>n.toFixed(4).padStart(10)).join('')+' '+el+'   0  0  0  0  0  0  0  0  0  0  0  0';
  return ['1,2-difluoroethene','     RDKit          3D','','  6  5  0  0  0  0  0  0  0  0999 V2000',
    row('C',-.66,0,0),row('C',.66,0,0),row('F',-1.3,1.15,.1),row('F',1.3,side*1.15,side*.1),
    row('H',-1.2,-.92,-.08),row('H',1.2,-side*.92,-side*.08),'  1  2  2  0','  1  3  1  0',
    '  2  4  1  0','  1  5  1  0','  2  6  1  0','M  END','$$$$',''].join('\n');
};
const v3=raw=>withMol(raw,m=>m.get_v3Kmolblock(),{removeHs:false}).trimEnd()+'\n$$$$\n';
const unknown=raw=>{
  const m=orbitalCoordinates(raw,'sdf');
  assert.equal(m.unassigned,1);assert(provisionalGeometry(m));
  assert.equal(readCoordinateFile(raw)[0].unassigned,1);
  assert.throws(()=>checkedModel({...m,conformers:[...m.conformers,...m.conformers]}));
  assert.throws(()=>makeJob(m,0,'',{charge:0}));
  const job=makeJob(m,0,'',{charge:0,confirmed:true});
  assert.throws(()=>orbitalTable({model:m}),/元素/);
  assert.throws(()=>writeCoordinates(m,0,'xyz'));
  for(const ext of ['gjf','inp']){
    assert.throws(()=>quantumInput(m,0,ext));
    assert.match(quantumInput(m,0,ext,{candidate:true}),/Unassigned candidate geometry/);
  }
  const marked=xyzText(job.atoms.map(a=>[a.el,...a.xyz]),provisionalGeometry(m));
  const back=orbitalCoordinates(marked,'xyz');
  assert(provisionalGeometry(back));assert.throws(()=>writeCoordinates(back,0,'xyz'));
  assert.throws(()=>orbitalCoordinates(raw+raw,'sdf'),/候选预览/);
};
for(const [a,b,from,to,v3row] of [
  [right,left,'  2 10  1  0','  2 10  1  4','9 1 2 10'],
  [alkene(1),alkene(-1),'  1  2  2  0','  1  2  2  3','1 2 1 2']
]){
  const mark=raw=>raw.replace(from,to);
  const cfg=(x,flag)=>x.replace(new RegExp('^M  V30 '+v3row+'.*$','m'),'M  V30 '+v3row+' '+flag);
  for(const [known,other,first,second] of [
    [a,b,mark(a),mark(b)],
    [v3(a),v3(b),cfg(v3(mark(a)),'CFG=2'),cfg(v3(mark(b)),'CFG=2')]
  ]){
    assert.equal(orbitalCoordinates(known+known,'sdf').unassigned,0);
    assert.throws(()=>orbitalCoordinates(known+other,'sdf'),/立体构型不同/);
    assert.deepEqual(readCoordinateFile(known+first+second).map(v=>v.unassigned),[0,1,1]);
    unknown(first);unknown(second);
    assert.throws(()=>orbitalCoordinates(first+second,'sdf'),/第 1 条.*候选预览/);
    assert.throws(()=>orbitalCoordinates(known+first,'sdf'),/第 2 条.*候选预览/);
    assert.throws(()=>orbitalCoordinates(first+known,'sdf'),/第 1 条.*候选预览/);
  }
  // A definite atom parity cannot cancel an explicit unknown bond. Check
  // V3000 continuations inside the attribute and across CRLF boundaries.
  unknown(cfg(v3(a),'CF-\nM  V30 G=2').replaceAll('\n','\r\n'));
  unknown(cfg(v3(a),'CFG=2 CFG=1'));
}
const given=v3(sdf);
assert.match(given,/M  V30 2 C .* CFG=2/);
assert.equal(orbitalCoordinates(given+given,'sdf').unassigned,0);
const sparse=given.replace('M  V30 10 H ','M  V30 100 H ').replace(' 2 10 CFG=1',' 2 100 CFG=1');
assert.equal(orbitalCoordinates(sparse+sparse,'sdf').unassigned,0);
unknown(sparse.replace(' 2 100 CFG=1',' 2 100 CFG=2'));
unknown(given.replace(' CFG=2',' CFG=3'));
unknown(sdf.replace('  2 10  1  1','  2 10  1  4'));
unknown(sdf.split('\n').map((s,i)=>i===5?s.slice(0,39)+'  3'+s.slice(42):s).join('\n'));
// A flattened stereocentre yields a RDKit (?) even without an explicit
// flag. It is previewable but this distorted geometry also fails makeJob.
const flat=right.split('\n').map((s,i)=>i>=4&&i<16?s.slice(0,20)+'    1.0000'+s.slice(30):s).join('\n');
const flatModel=orbitalCoordinates(flat,'sdf');
assert.equal(flatModel.unassigned,1);
assert.throws(()=>makeJob(flatModel,0,'',{charge:0,confirmed:true}));
assert.throws(()=>orbitalCoordinates(flat+flat,'sdf'),/候选预览/);
// RDKit can propagate a wavy substituent to the double bond. One
// undetermined E/Z site must not become two in the displayed count.
for(const wavy of ['  1  3  1  4','  3  1  1  4'])unknown(alkene(1).replace('  1  3  1  0',wavy));
const twisted=alkene(1).split('\n').map((s,i)=>i===7||i===9?s.slice(0,10)+'    0.0000'+s.slice(10,20)+s.slice(30):
  i===6||i===8?s.slice(0,20)+'    0.0000'+s.slice(30):s).join('\n');
unknown(twisted);
for(const control of [twisted.replace(' F ',' H '),twisted.replaceAll(' F ',' H '),
  twisted.replace(' H ',' F '),twisted.split('\n').map((s,i)=>i===7?s.replace(' F ',' H '):i===8?s.replace(' H ',' F '):s).join('\n')]){
  const plain=orbitalCoordinates(control+control,'sdf');
  assert.equal(plain.conformers.length,2);assert.equal(plain.unassigned,0);
}
const group=tag=>given.replace('M  V30 END CTAB','M  V30 BEGIN COLLECTION\nM  V30 MDLV30/'+tag+' ATOMS=(1 2)\nM  V30 END COLLECTION\nM  V30 END CTAB');
for(const tag of ['STEREL1','STERAC1'])unknown(group(tag));
assert.equal(orbitalCoordinates(group('STEABS'),'sdf').unassigned,0);
const annotated=given.replace(/^\n/,'CFG=2\n').replace('M  END\n','M  END\n>  <note>\nM  V30 9 1 2 10 CFG=2\n\n');
assert.equal(orbitalCoordinates(annotated,'sdf').unassigned,0);
const hexane=sample('hexane');
assert.equal(orbitalCoordinates(hexane.conformers.map((_,i)=>writeCoordinates(hexane,i,'sdf')).join(''),'sdf').conformers.length,3);
const reordered=right.split('\n');
[reordered[4],reordered[6]]=[reordered[6],reordered[4]];
for(let i=16;i<27;i++)reordered[i]=reordered[i].slice(0,6).replace(/  [13]/g,c=>c==='  1'?'  3':'  1')+reordered[i].slice(6);
assert.equal(stereoid(right),stereoid(reordered.join('\n')));
assert.throws(()=>orbitalCoordinates(right+reordered.join('\n'),'sdf'));
const isotope=sdf.replace('M  END','M  ISO  1   1  13\nM  END');
const labelled=readCoordinateFile(isotope)[0];
assert.equal(labelled.atoms[0][1],13);
assert.throws(()=>writeCoordinates(labelled,0,'xyz'),/同位素/);
assert.throws(()=>orbitalCoordinates(sdf+isotope,'sdf'));
assert.throws(()=>readCoordinateFile(sdf.replace('$$$$','')+sdf));
assert.throws(()=>readCoordinateFile('$$$$\n'.repeat(66)+sdf));
const rows=sdf.split('\n');
const ethane=[...rows.slice(0,3),'  2  1  0  0  0  0  0  0  0  0999 V2000',...rows.slice(4,6),'  1  2  1  0','M  END',''].join('\n');
const [incomplete]=readCoordinateFile(ethane);
assert.equal(incomplete.missingHs,6);
assert.throws(()=>orbitalCoordinates(ethane,'mol'));
const partial=writeCoordinates(incomplete,0,'xyz');
assert.match(partial,/Incomplete hydrogen/);
assert.throws(()=>readXyz(partial));
assert.throws(()=>orbitalCoordinates(partial,'xyz'));
for(const [i,p] of lactic.conformers[0].xyz.entries())for(const [j,x] of p.entries())
 assert(Math.abs(x-files[0].conformers[0].xyz[i][j])<.0001);
assert.equal(geometryValue([[0,0,0],[1,1,1]]),'1.732 Å');
assert.equal(geometryValue([[1,0,0],[0,0,0],[0,1,0]]),'90.0°');
assert.equal(geometryValue([[1,0,0],[0,0,0],[0,1,0],[1,1,0]]),'0.0°');
assert.equal(geometryValue([[1,0,0],[0,0,0],[0,1,0],[0,1,1]]),'−90.0°'.replace('−','-'));
let basis=[[1,0,0],[0,1,0],[0,0,1]];
for(let i=0;i<2000;i++)basis=turnAxes(basis,Math.sin(i)*.002,.04);
const [x,y,z]=basis;
assert(Math.abs(dot(cross(x,y),z)-1)<1e-9);
assert(Math.abs(dot(x,y))<1e-9);
console.log('3D file round trip, V2000/V3000 candidate isolation, R/S and E/Z controls, marked exports, angular measurements and proper rotations passed.');
