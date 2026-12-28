import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {makeJob,checkedOrbitals,readEnergyLog,quantumInput,orbitalTable} from '../frontend/dist/js/orbital-data.js';
import {orbitalGrid,surface,cubeText} from '../frontend/dist/js/orbital-field.js';
const gaussian=['SCF Done:  E(RB3LYP) = -10.4 A.U.','Alpha  occ. eigenvalues --   -0.57200  -0.23050',' Alpha virt. eigenvalues --    0.02500 0.07300','Normal termination of Gaussian 16'].join('\n');
const orca=['ORBITAL ENERGIES',' NO   OCC   E(Eh)   E(eV)',' 0    2.000   -0.23050  -6.2722',' 1   0.000   0.02500   0.6803','','FINAL SINGLE POINT ENERGY  -10.4','   ****ORCA TERMINATED NORMALLY****','TOTAL RUN TIME: 1 s'].join('\n');
assert(Math.abs(readEnergyLog(gaussian).gap-readEnergyLog(orca).gap)<.001);
for(const sample of [gaussian,orca]){
  assert(!readEnergyLog(sample).candidate);
  assert.equal(readEnergyLog('OpenDraw - Unassigned candidate geometry\n'+sample).candidate,true);
}
for(const bad of [gaussian.replace('Normal','Error'),gaussian.replace('RB3','UB3'),gaussian.replace('0.02500','******'),orca.replace('2.000','1.000'),orca.replace('-6.2722','-6.1234'),orca.replace('1   0.000','2   0.000')])assert.throws(()=>readEnergyLog(bad));
const dir=process.env.OPENDRAW_TEST_ORBITALS;
if(dir){
 for(const name of ['benzene','ndi','amine','thio','iodochloro','pboron','ethanol']){
  const {model,result:r}=JSON.parse(fs.readFileSync(path.join(dir,name+'.json')));
  const job=makeJob(model,0,'');
  checkedOrbitals(r,job);
  assert.throws(()=>checkedOrbitals({...r,gap:r.gap+.05},job));
  assert.throws(()=>checkedOrbitals({...r,mos:r.mos.slice(0,1)},job));
  assert(!orbitalTable({model,conf:0,result:r}).includes('\\'));
  assert(quantumInput(model,0,'gjf').includes('\n'+job.charge+' 1\n'));
  assert(quantumInput(model,0,'inp').includes('* xyz '+job.charge+' 1\n'));
  let maxDeviation=0;
  for(const i of [r.homo,r.homo+1,r.start+r.mos.length-1]){
   const grid=orbitalGrid(model,0,r,i,.22,2300000);
   const norm=grid.field.reduce((a,v)=>a+v*v,0)*grid.step**3;
   assert(Math.abs(norm-1)<.002,name+' '+norm);
   maxDeviation=Math.max(maxDeviation,Math.abs(norm-1));
   const a=surface(grid,.02),b=surface(grid,-.02);
   assert(a.faces.length+b.faces.length>600);
   assert(a.vertices.every(Number.isFinite)&&b.vertices.every(Number.isFinite));
   assert(a.faces.every(k=>k<a.vertices.length/6));
  }
  console.log(name,'max |integral − 1|',maxDeviation);
  if(name==='benzene'){
   const grid=orbitalGrid(model,0,r,r.homo,.4);
   const raw=cubeText(model,0,r,r.homo,grid).trim().split('\n');
   const xyz=raw.slice(6+model.atoms.length).join(' ').trim().split(/\s+/).map(Number);
   assert.equal(xyz.length,grid.field.length);
   const [nx,ny,nz]=grid.n;
   for(let i=0;i<nx;i+=5)for(let j=0;j<ny;j+=3)for(let k=0;k<nz;k+=4)
     assert(Math.abs(xyz[(i*ny+j)*nz+k]-grid.field[i+nx*(j+ny*k)])<1e-6);
  }
 }
}
console.log('Restricted energy logs, units and orbital tests passed.');
