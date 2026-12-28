import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {rigidFit,parseCentres,internalChange,internalValue,fragmentData,levelDensity,frontierSpacings} from '../frontend/dist/js/quantum-analysis.js';
import {jointGrid,espStatistics,lineProfile,planeSection,subspace} from '../frontend/dist/js/quantum-spatial.js';
import {checkedOrbitals,computedData,makeJob,orbitalTable} from '../frontend/dist/js/orbital-data.js';
import {localCalculation,calculationRecord} from '../frontend/dist/js/calculation-data.js';
import {fragmentComparison,archiveRows,comparisonHistory,comparisonRange,comparisonText,differences,eligibleReference,resultRows} from '../frontend/dist/js/orbital-session.js';
import {readMolden} from '../frontend/dist/js/orbital-import.js';
const close=(v,ref,eps=1e-10)=>assert(Math.abs(v-ref)<eps,v+' vs '+ref);
const xyz=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],indices=[0,1,2,3];
close(rigidFit(xyz,xyz.map(([x,y,z])=>[-y+5,x+8,z-1])).rmsd,0);
close(rigidFit(xyz,xyz.map(([x,y,z])=>[x,y,-z])).rmsd,.5);
assert.equal(rigidFit(xyz,xyz.slice(1)),null);
const torsion=t=>[[1,0,0],[0,0,0],[0,0,1],[Math.cos(t*Math.PI/180),Math.sin(t*Math.PI/180),1]];
close(internalValue(xyz,[1,0,2]),90);
close(internalValue(xyz,[1,2]),Math.SQRT2);
close(internalChange(torsion(179),torsion(-179),indices).delta,2);
assert.equal(internalValue([[0,0,0],[1,0,0],[2,0,0],[1,1,0]],indices),null);
assert.deepEqual(parseCentres('1, ３–5',5),[0,2,3,4]);
for(const text of ['','1,1','1-4,2','4-2','2:3','0','9999','1,','4,,3'])assert.equal(parseCentres(text,5),null);
const band={levels:[-3,-1,1,2],occupation:[1.7,1.5,.8,0],homo:1};
assert.deepEqual(frontierSpacings(band).map(x=>x.gap),[2,2,1]);
for(const weighted of [false,true])close(levelDensity([band],{weighted}).curves[0].area,4,.003);
assert.equal(levelDensity([{levels:[-1,2]}],{weighted:true}),null);
for(const n of [45,46,47,48,49,50]){
  const history=comparisonHistory();
  const groups=[[{source:'radical α',spin:'α'},{source:'radical β',spin:'β'}]];
  const two=history.commit(groups);
  const batch=Array.from({length:n},(_,i)=>[{source:'s'+i}]),all=history.commit(batch);
  assert.equal(two.length,2);assert.equal(all.length,n<=46?n+2:Math.min(n,48));
  assert.equal(all.filter(x=>x.spin).length,n<=46?2:0);
  assert.equal(comparisonText(all).trim().split('\r\n').length,all.length+1);
}
const history=comparisonHistory(),rows=history.commit([[{source:'α'},{source:'β'}],...Array.from({length:11},(_,i)=>[{source:'s'+i}])]);
assert(comparisonRange(rows).includes('3–13'));
for(const [caption,energy,expected] of [['Natural spin orbitals',1,null],['Ene = occupation numbers',1,null],
  ['NTO',1,null],['Canonical orbitals',.4,1],['Orbitals',-.7,-1]]){
  const text=['[Molden Format]','[Title]',caption,'[Atoms] Angs','H 1 1 0 0 0','[GTO]','1 0','s 1 1.0',
   '1D0 1.0','[MO]','Sym= 1a','Ene= '+energy,'Spin= Alpha','Occup= 1.0','1 1.0',''].join('\n');
  const row=readMolden(text).entries[0];assert.equal(row.eneRaw,energy);
  if(expected===null)assert.equal(row.energy,null);else assert.equal(Math.sign(row.energy),expected);
}
import {quantumNumber} from '../frontend/dist/js/display-precision.js';
assert.equal(quantumNumber(-0,3),'0.000');
assert.equal(quantumNumber(-1e-13,4),'≈0');
assert.equal(quantumNumber(-.0000093,4),'−9.3 × 10⁻⁶');
assert.equal(quantumNumber(1.285e-6,4),'1.3 × 10⁻⁶');
assert.equal(quantumNumber(null),'—');
const dir=process.env.OPENDRAW_TEST_ORBITALS;
if(dir){
 const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8'));
 const fractionalPairs=['field-hydroxyl','field-mercapto'].map(name=>{
   const {job,result:r}=read(name);
   const model={method:'XYZ',imported:true,atoms:job.atoms.map(a=>[a.el,0,0]),charge:job.charge,
     bonds:[],conformers:[{xyz:job.atoms.map(a=>a.xyz)}],unassigned:0};
   const j=makeJob(model,0,r.solvent,{unpaired:r.unpaired,spinPolarized:true,confirmed:true,charge:job.charge});
   const rows=resultRows(computedData(model,0,checkedOrbitals(r,j),j),name,'gas');
   assert.deepEqual(rows.map(row=>row.fractional),[false,true]);
   assert(rows.every(row=>!eligibleReference(row)));
   return rows;
 });
 const [[a0],[b0]]=fractionalPairs;
 assert(!differences(a0,b0,'H').matched);
 assert.equal(fragmentComparison(a0,b0,new Map()).status,'not comparable');
 const actual=comparisonText([{...a0,candidate:true},...fractionalPairs.flat()],{ref:a0});
 const t=actual.trim().split('\r\n').map(s=>s.split('\t'));
 assert.equal(t[1][t[0].indexOf('Row')],'2');
 assert.equal(t[1][t[0].indexOf('Eligibility')],'fractional in other spin channel');
 assert.equal(t[2][t[0].indexOf('Eligibility')],'fractional');
 assert(!t[0].includes('Interval delta (eV)'));
 for(const name of ['ndi','benzene','ethanol-opt','water-opt']){
   const {model,result:r}=read(name),raw=JSON.stringify([model,r]);
   const job=makeJob(model,0,r.solvent,{optimize:!!r.optimized});
   const data=computedData(model,0,checkedOrbitals(r,job),job),arch=localCalculation(data);
   const round=calculationRecord(JSON.parse(JSON.stringify(arch)));
   assert.deepEqual(round.local.wbo,r.wbo);assert.deepEqual(round.local.initialPoint,r.initialPoint);
   const broken={...r,wbo:[[0,1,.8],[0,1,.4]]};
   assert.throws(()=>checkedOrbitals(broken,job));
   assert.throws(()=>calculationRecord({...arch,local:{...arch.local,wbo:[[0,999,1]]}}));
   if(r.wbo)assert(orbitalTable(data).includes('Wiberg bond order'));
   if(r.initialPoint)assert(orbitalTable(data).includes('Initial single point'));
   const [a]=resultRows(data,name,'gas'),b={...a,source:'new',energy:a.energy-.001,gap:a.gap+.01};
   const diff=differences(b,a);close(diff.gap,.01);close(diff.energy,-.001);
   for(const change of [{fractional:true},{external:true},{temperature:200},{candidate:true},{spin:'β'},{solvent:'other'},{charge:4},{stage:'unknown'}])
     assert.equal(differences({...b,...change},a).gap,undefined);
   assert.equal(differences({...b,structure:'other'},a).energy,null);
   assert.equal(differences({...b,composition:'other'},a).energy,null);
   const indices=model.atoms.map((_,i)=>i),frag=fragmentData(arch.centres,r.charges,indices);
   close(frag.total,job.charge,1e-4);assert.equal(frag.formal,null);
   const dos=levelDensity([r],{weighted:true});
   close(dos.curves[0].area,r.occupation.reduce((a,b)=>a+b,0),.16);
   if(name==='ndi'){
     assert.equal(r.levels.length,98);
     assert.deepEqual(frontierSpacings(r).map(x=>x.gap.toFixed(4)),['0.1744','1.8973','1.7744']);
     close(frag.elements.find(t=>t.name==='O').charge,-1.567,.001);
   }
   const test=(x,step=.28)=>jointGrid(data.model,0,x,x.homo,x.homo+1,step);
   const coarse=test(r),fine=test(r,.20);
   if(name==='ndi'){close(coarse.overlap,.54099,.0001);close(fine.overlap,.54189,.0001);}
   const clone=structuredClone(r),i=r.homo-r.start;
   clone.mos[i]=clone.mos[i].map(x=>-x);
   if(name==='benzene'){
     assert.deepEqual(coarse.groups.map(g=>g.members.length),[2,2]);
     const x=clone.mos[i],y=clone.mos[i-1];
     clone.mos[i]=x.map((v,k)=>(v+y[k])/Math.SQRT2);clone.mos[i-1]=x.map((v,k)=>(v-y[k])/Math.SQRT2);
     const missing={...r,mos:r.mos.slice(i),start:r.homo,core:undefined};
     assert.equal(subspace(missing,r.homo).complete,false);
     assert.throws(()=>test(missing),/incomplete/);
   }
   close(test(clone).overlap,coarse.overlap,.00001);
   const plane=planeSection(coarse,2,Math.floor(coarse.n[2]/2));
   assert.equal(plane.images[0].values.length,plane.nx*plane.ny);
   const [p,q]=data.model.conformers[0].xyz,profile=lineProfile(coarse,p,q);
   assert.equal(profile.xs.length,161);assert(profile.curves.every(c=>c.ys.every(v=>v>=0)));
   assert.equal(raw,JSON.stringify([model,r]));
   console.log(name,'co-localisation',coarse.overlap,fine.overlap,'DOS',dos.curves[0].area);
 }
 const hexane=read('meta-series').filter(o=>o.model.smiles==='CCCCCC');
 assert(hexane.length>=2);const rows=hexane.map(({job,model,index,result},i)=>{
   const d=computedData(model,index,result,job),ref=localCalculation(d);
   const row=archiveRows({...ref,assignment:{source:'engine'}},model.smiles,'#'+(i+1),'gas',i)[0];
   assert.equal(archiveRows(ref,model.smiles,'#0','gas',i).length,0);
   assert.equal(archiveRows({...ref,archivedFrom:'old',assignment:{source:'engine'}},model.smiles,'#0','gas',i).length,0);
   assert.equal(row.energy,d.full.energy);return row;
 });
 const [first,last]=rows,selection=new Map([[first.orderToken,'2, 3']]);
 assert.equal(fragmentComparison(last,first,selection).status,'not assigned');
 const shared={...last,orderToken:first.orderToken};
 assert.equal(fragmentComparison(shared,first,selection).status,'same atom list');
 const text=()=>comparisonText(rows,{ref:first,fragment:selection});
 for(const invalid of ['3','3, 7','1, 1','101','3,4,5']){
   selection.set(last.orderToken,invalid);
   assert.equal(fragmentComparison(last,first,selection).invalid,true);assert.equal(text(),'');
 }
 selection.set(last.orderToken,'3,2');
 const pair=fragmentComparison(last,first,selection);assert.equal(pair.status,'user mapping');
 close(pair.dq,last.atomCharges[1]+last.atomCharges[2]-first.atomCharges[1]-first.atomCharges[2]);
 assert.equal(fragmentComparison({...last,spin:'β'},first,selection).status,'not comparable');
 assert.equal(fragmentComparison({...last,atomKeys:last.atomKeys.map(x=>'13'+x)},first,selection).invalid,true);
 assert(text().includes('user mapping'));assert(text().includes('not assigned'));
 if(process.env.OPENDRAW_TEST_POINT_OUTPUT)for(const name of ['water-opt','ethanol-opt','ndi']){
   const {model}=read(name);
   const pair=['start','opt'].map(phase=>{
     const r=JSON.parse(fs.readFileSync(path.join(process.env.OPENDRAW_TEST_POINT_OUTPUT,name+'-'+phase+'.json'),'utf8'));
     const job=makeJob(model,0,r.solvent,{optimize:phase==='opt'});
     const data=computedData(model,0,checkedOrbitals(r,job),job);
     const archived=localCalculation(data);
     const row=archiveRows({...archived,assignment:{source:'engine'}},model.smiles,phase,'m',0)[0];
     return [resultRows(data,phase,'m')[0],row];
   });
   for(const index of [0,1]){
     const [sp,opt]=pair.map(p=>p[index]);
     const d=differences(opt,sp);
     assert(d.relaxation);assert.equal(d.gap,opt.gap-sp.gap);assert.equal(d.energy,opt.energy-sp.energy);
     close(differences(sp,opt).gap,-d.gap);
     for(const change of [{startKey:null},{startKey:sp.startKey+'0'},{structure:'other'},{solvent:'other'},
       {temperature:120},{engineDigest:''},{charge:1},{multiplicity:2},{spin:'β'}])
       assert.equal(differences(opt,{...sp,...change}).gap,undefined);
     const lines=comparisonText([{...sp,candidate:true},sp,opt],{ref:sp}).trim().split('\r\n').map(s=>s.split('\t'));
     assert.equal(lines.length,3);
     for(const [header,value] of [['Row','3'],['Reference row','2'],['Eligibility','same starting geometry (SP/Opt)']])
       assert.equal(lines[2][lines[0].indexOf(header)],value);
   }
 }
 const esp=read('field-potential').result.esp,original=JSON.stringify(esp),stats=espStatistics(esp);
 assert.equal(stats.quantiles[0][1],Math.min(...esp.map(p=>p[3])));
 assert.equal(stats.quantiles.at(-1)[1],Math.max(...esp.map(p=>p[3])));
 assert.equal(JSON.stringify(esp),original);
}
console.log('Rigid fit, profiles, DOS, fragments, spin groups, non-energy titles and comparison conditions passed.');
