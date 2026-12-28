import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readReplay,writeReplay,recordKey,maxReplayBytes,replayDigest} from '../frontend/dist/js/orbital-sidecar.js';
import {makeJob,computedData,checkedOrbitals,orbitalTable} from '../frontend/dist/js/orbital-data.js';
import {localCalculation} from '../frontend/dist/js/calculation-data.js';
import {turnAxes} from '../frontend/dist/js/conformer-scene.js';

const root=process.env.OPENDRAW_TEST_ORBITALS;
await assert.rejects(()=>readReplay('x'.repeat(maxReplayBytes+1)));
for(const text of ['',null,'{"version":1}','{"format":"OpenDraw-MO","version":1,"payload":null,"sha256":""}'])await assert.rejects(()=>readReplay(text));
if(!root)console.log('Set OPENDRAW_TEST_ORBITALS for real local xTB results.');
else{
 let count=0,total=0,archives=0;
 for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.json')&&!n.startsWith('meta-'))){
   const {model,job,result:r}=JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
   if(!r)continue;
   const input=model||{method:'XYZ',imported:true,atoms:job.atoms.map(a=>[a.el,0,0]),charge:job.charge,
     bonds:[],conformers:[{xyz:job.atoms.map(a=>a.xyz)}],unassigned:0,sourceDigest:'c'.repeat(64)};
   input.name='PRIVATE_SAMPLE';input.path='PRIVATE_PATH';
   const j=makeJob(input,0,r.solvent,{optimize:!!r.optimized,unpaired:r.unpaired||0,spinPolarized:!!r.beta,
     charge:job?.charge,esp:!!r.esp,confirmed:true,metalConfirmed:true});
   const x=computedData(input,0,checkedOrbitals(r,j),j),band=r.beta||r;
   const view={level:'0.030',opacity:'70',palette:'red',picture:'pair',pixel:'1440',field:r.esp?'esp':'mo',spin:r.beta?'β':'α',
     hyd:true,paint:true,labels:false,dipole:false,transparent:true,caption:true,fine:false,
     camera:{axes:turnAxes([[1,0,0],[0,1,0],[0,0,1]],.4,-.5),zoom:1.3},orbitals:[band.homo,band.homo+1],
     lock:r.esp?.11:null,section:{axis:1,step:.28,slice:16,line:'1,2',tolerance:.001}};
   const raw=JSON.stringify(x);
   const out=await writeReplay(x,view);
   assert(!out.includes('PRIVATE_'));assert(!out.includes('smiles'));assert(!out.includes('M  END'));
   const replay=await readReplay(out);
   assert.equal(replay.data.replay.sha256,createHash('sha256').update(out).digest('hex'));
   assert.equal(replay.data.replay.payloadSHA256,JSON.parse(out).sha256);
   if(name==='water-opt.json'){
     const bytes='\uFEFF'+out+'\r\n';
     const bom=await readReplay(new Blob([bytes]));
     assert.equal(bom.data.replay.sha256,createHash('sha256').update(bytes).digest('hex'));
     assert.equal(bom.data.replay.recordSHA256,replay.data.replay.recordSHA256);
     await assert.rejects(()=>readReplay(new Blob([new Uint8Array([255]),out])));
   }
   assert.equal(orbitalTable(x),orbitalTable(replay.data));
   assert.deepEqual(replay.view,view);assert.deepEqual(replay.data.full,r);
   assert.deepEqual(replay.data.initial,x.initial);assert.deepEqual(replay.data.model.conformers[0].xyz,x.model.conformers[0].xyz);
   assert.deepEqual(replay.data.model.atoms,input.atoms);
   assert.equal(await writeReplay(replay.data,view),out);
   assert.equal(raw,JSON.stringify(x));
   if(model&&!r.fractional&&!input.atoms.some(a=>a[1])){
     const unlinked=localCalculation(x);
     assert.equal(await readReplay(out,unlinked),null);
     const record=localCalculation({...x,local:{...x.local,replayDigest:await replayDigest(x)}});
     assert.equal(await recordKey(record),replay.data.replay.recordSHA256);
     assert((await readReplay(out,JSON.parse(JSON.stringify(record)))).data);
     assert.equal(await readReplay(out,{...record,energy:record.energy+.00001}),null);archives++;
   }
   if(name==='water-opt.json'){
     await assert.rejects(()=>writeReplay({...x,model:{...x.model,candidate:true}},view));
     await assert.rejects(()=>writeReplay({...x,model:{...x.model,unassigned:1}},view));
     const bound=localCalculation({...x,local:{...x.local,replayDigest:await replayDigest(x)}});
     for(const alter of [m=>m.model.atoms[0][1]=18,m=>m.model.bonds=[[1,2,1]],m=>m.full.mos[0][0]+=.1]){
       const changed=structuredClone(x);alter(changed);
       const other=await writeReplay(changed,view);
       assert.equal(await readReplay(other,bound),null);
     }
     for(const sign of [-1,1]){
       const repeated=structuredClone(x);
       repeated.full.mos[0]=repeated.full.mos[1].map(x=>x*sign);
       await assert.rejects(()=>writeReplay(repeated,view));
     }
     await assert.rejects(()=>writeReplay(x,{...view,section:{...view.section,slice:1000}}));
     assert((await readReplay(await writeReplay(x,{...view,level:'0.050'}),bound)).data);
     assert.throws(()=>localCalculation({...x,local:{...x.local,replayDigest:'incomplete'}}));
     const altered=JSON.parse(out);altered.payload.full.mos[0][0]+=.1;
     await assert.rejects(()=>readReplay(JSON.stringify(altered)));
     await assert.rejects(()=>readReplay(out.replace('"version":2','"version":1')));
     for(const tamper of [p=>p.origin.conformer=0,p=>p.origin.kind='coordinates',p=>p.origin.unassigned=1,
       p=>p.origin.count=0,p=>p.origin.count=65,p=>p.origin.path='x',p=>p.origin.conformer=1.5,
       p=>p.atoms.reverse(),p=>p.full.xyz[0][2]+=1,p=>p.units='eV',p=>p.full.path='x',p=>p.view.camera.zoom=-1,
       p=>p.view.camera.axes[2]=[0,0,0],p=>p.view.camera.axes[0]=p.view.camera.axes[0].map(v=>-v),
       p=>p.view.spin='β',p=>p.full.core=[[0]],p=>p.full.mos=[],p=>p.full.mos[0][0]=1e45,p=>p.charge=20,
       p=>p.full.engineDigest='3'.repeat(64),p=>p.bonds.push(p.bonds[0]),p=>p.view.orbitals.reverse(),p=>p.full.occupation[0]=.2,
       p=>p.view.section.line='=1+1',p=>p.view.lock=1e9,p=>p.view.level='0.012',p=>p.full.shells[0].extra='x']){
       const a=JSON.parse(out);tamper(a.payload);
       a.sha256=createHash('sha256').update(JSON.stringify(a.payload)).digest('hex');
       await assert.rejects(()=>readReplay(JSON.stringify(a)),String(tamper));
     }
   }
   total+=out.length;count++;
 }
 // Conformer numbering belongs to the calculation, not the one-entry
 // replay container. Compare the complete table, including imported data.
 const series=JSON.parse(fs.readFileSync(path.join(root,'meta-series.json'),'utf8'));
 const hex=series.filter(x=>x.model.smiles==='CCCCCC'&&x.model.conformers.length===3);
 assert(hex.length>=3);const seen=new Set();
 for(const {model,index:i,result:r} of hex){
   const view={level:'0.030',opacity:'85',palette:'default',picture:'pair',pixel:'1440',field:'mo',spin:'α',
     hyd:true,paint:false,labels:false,dipole:false,transparent:false,caption:false,fine:false,
     camera:{axes:[[1,0,0],[0,1,0],[0,0,1]],zoom:1},orbitals:[r.homo,r.homo+1],
     lock:null,section:{axis:2,step:.28,slice:null,line:null,tolerance:.001}};
   for(const imported of [false,true]){
     const m=imported?{...model,method:'SDF',imported:true,sourceDigest:'d'.repeat(64)}:model;
     const j=makeJob(m,i,r.solvent,{confirmed:true,charge:0,optimize:!!r.optimized});
     const data=computedData(m,i,checkedOrbitals(r,j),j);
     const text=await writeReplay(data,view);
     const x=await readReplay(text);
     assert.equal(x.data.replayOrigin.conformer,i+1);
     assert.equal(x.data.replayOrigin.count,3);assert.equal(x.data.replayOrigin.kind,imported?'coordinates':'ETKDGv3');
     assert.equal(x.data.model.imported,true);assert.equal(x.data.conf,0);
     assert.equal(orbitalTable(data),orbitalTable(x.data));
     assert.equal(await writeReplay(x.data,x.view),text);
     const old=await writeReplay({...data,replayOrigin:null},view),legacy=await readReplay(old);
     assert.equal(JSON.parse(old).version,1);
     assert.equal(await writeReplay(legacy.data,legacy.view),old);
     const table=orbitalTable(legacy.data);
     assert(table.includes('Conformer\tUnknown\r\n'));assert(table.includes('Unassigned stereocentres\tUnknown\r\n'));
     const changed=JSON.parse(text);changed.payload.origin.conformer=1+(i+1)%3;
     changed.sha256=createHash('sha256').update(JSON.stringify(changed.payload)).digest('hex');
     await assert.rejects(()=>readReplay(JSON.stringify(changed)));
     seen.add(i);
   }
 }
 assert.deepEqual([...seen].sort(),[0,1,2]);
 console.log('Three conformers, native and coordinate provenance, old unnumbered files and table round trips passed.');
 assert(count>=35);assert(archives>=16);console.log({count,total,archives});
}
