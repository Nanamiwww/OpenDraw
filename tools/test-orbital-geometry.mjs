// Integration check for TestOrbitalGeometryReferences. The reference
// wavefunction is evaluated point by point, without grid separability,
// to catch coordinate transposition, unit conversion and old-geometry reuse.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {checkedOrbitals,computedData,orbitalTable} from '../frontend/dist/js/orbital-data.js';
import {sampledOrbital,gridStats} from '../frontend/dist/js/orbital-sampling.js';
import {cubeText} from '../frontend/dist/js/orbital-field.js';
import {readCube} from '../frontend/dist/js/orbital-import.js';
import {calculationTarget,matchCoordinates,assignedCalculation} from '../frontend/dist/js/calculation-match.js';
import {calculationRecord,localCalculation} from '../frontend/dist/js/calculation-data.js';

const folder=process.env.OPENDRAW_TEST_ORBITALS;
if(!folder){console.log('SKIP: set OPENDRAW_TEST_ORBITALS and run TestOrbitalGeometryReferences.');process.exit(0);}
await createRuntime();
const suite=JSON.parse(readFileSync(join(folder,'meta-geometry.json'),'utf8'));
assert.deepEqual(suite.map(v=>v.name),['biaryl','ortho-hydroxyacid','flexible','acetate','methylammonium','small-ring','lactic-A','lactic-B']);
const bohr=.529177210903;
function at(r,position,orbital){
  let idx=0,value=0;
  const c=r.mos[orbital-r.start];
  for(const {kind,atom,terms} of r.shells){
    const [x,y,z]=position.map((v,k)=>v-r.xyz[atom][k]/bohr);
    const d=x*x+y*y+z*z;
    const p=kind==='s'?[1]:kind==='p'?[x,y,z]:[x*x,y*y,z*z,Math.sqrt(3)*x*y,Math.sqrt(3)*x*z,Math.sqrt(3)*y*z];
    const ang=p.reduce((s,v)=>s+v*c[idx++],0);
    for(const [alpha,scale] of terms)value+=ang*scale*Math.exp(-alpha*d);
  }
  assert.equal(idx,c.length);
  return value;
}
let vertices=0,worst=0,integral=0,boundary=0,deltaGap=0;
for(const test of suite){
  const {name,model,job,result:r}=test;
  const data=computedData(model,0,checkedOrbitals(r,job),job);
  assert.equal(data.model.conformers[0].xyz,r.xyz);
  assert(!data.model.conformers[0].block);
  assert(!('energy' in data.model.conformers[0]));
  assert.deepEqual(job.atoms.map(a=>a.xyz),data.initial);
  const raw=localCalculation(data),target=calculationTarget({smiles:model.smiles});
  const checked=calculationRecord(assignedCalculation(target,raw));
  assert.deepEqual(checked.local.initialXYZ,data.initial);
  assert.deepEqual(checked.centres.map(([el,...p])=>p),r.xyz);
  assert.throws(()=>localCalculation({...data,model}));
  const rows=orbitalTable(data).trim().split('\r\n').slice(-model.atoms.length);
  for(let i=0;i<model.atoms.length;i++){
    const q=rows[i].split('\t');
    assert.deepEqual(q.slice(4,7).map(Number),r.xyz[i]);
    assert.deepEqual(q.slice(7,10).map(Number),data.initial[i]);
  }
  if(name.startsWith('lactic-')){
    const mirror={...checked,centres:checked.centres.map(([e,x,y,z])=>[e,-x,y,z])};
    assert.throws(()=>matchCoordinates(target,mirror));
    const other=suite.find(v=>v.name!==name&&v.name.startsWith('lactic-'));
    matchCoordinates(calculationTarget({smiles:other.model.smiles}),mirror);
  }
  deltaGap=Math.max(deltaGap,Math.abs(test.finalGap-r.gap));
  assert(Math.abs(test.finalSP-r.energy)<2e-6);
  for(const id of [r.homo,r.homo+1]){
    const g=sampledOrbital(data.model,0,r,id,.015);
    const stats=gridStats(g);
    assert(stats.boundary<.015&&Math.abs(stats.integral-1)<.015,name);
    integral=Math.max(integral,Math.abs(stats.integral-1));
    boundary=Math.max(boundary,stats.boundary);
    for(const [atom,point] of r.xyz.entries())for(let n=1;n<=3;n++){
      const v=point.map((x,i)=>Math.round((x/bohr+(i===n-1?1.21:-.37)-g.origin[i])/g.step));
      const actual=g.field[v[0]+g.n[0]*(v[1]+g.n[1]*v[2])];
      const expect=at(r,v.map((x,i)=>g.origin[i]+x*g.step),id);
      const err=Math.abs(actual-expect);
      assert(err<2e-6,name+' '+atom+' '+err);worst=Math.max(worst,err);vertices++;
    }
    if(name==='acetate'&&id===r.homo+1){
      const fine=sampledOrbital(data.model,0,r,id,.015,true);
      const fineStats=gridStats(fine);
      assert(fine.step<g.step&&fine.padding>=8&&fineStats.boundary<.015);
      assert(Math.abs(fineStats.integral-1)<.004);
      const back=readCube(cubeText(data.model,0,r,id,g));
      for(const [i,p] of r.xyz.entries())for(let j=0;j<3;j++)
        assert(Math.abs(back.model.conformers[0].xyz[i][j]-p[j])<5e-7);
      assert.deepEqual(back.n,g.n);
      for(let i=0;i<g.field.length;i+=149)assert(Math.abs(back.fields[0][i]-g.field[i])<1e-6);
    }
  }
}
console.log('Final coordinates, mirror rejection, valence wavefunction, refined anion and CUBE',JSON.stringify({cases:suite.length,vertices,worst,integral,boundary,deltaGap}));
