import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {readCube,readMolden,cubeSurface} from '../frontend/dist/js/orbital-import.js';
import {sampledOrbital,gridStats,densityGrid,canSampleDensity} from '../frontend/dist/js/orbital-sampling.js';
import {orbitalGrid,cubeText,surface} from '../frontend/dist/js/orbital-field.js';
import {orbitalSession,orbitalCoordinates,choicesForState,resultRows,comparisonText} from '../frontend/dist/js/orbital-session.js';
import {makeJob,checkedOrbitals,computedData,stateLabel,channelData,electronCount,orbitalTable,quantumInput} from '../frontend/dist/js/orbital-data.js';
import {xyzData,readXyz} from '../frontend/dist/js/calculation-log.js';
import {chargeColor,dipoleProjection} from '../frontend/dist/js/orbital-annotations.js';
import {drawLobes} from '../frontend/dist/js/orbital-render.js';
import {molecularAxes,turnAxes} from '../frontend/dist/js/conformer-scene.js';

const cube=['test','multi','-1 1 -2 3','4 .4 .1 0','3 0 .3 0','5 0 0 .2','1 0 0 0 0','2 17 19',
  Array.from({length:60},(_,i)=>[i-24,2*i+1]).flat().join(' '),''].join('\n');
const c=readCube(cube);
assert.deepEqual(c.ids,[17,19]);
for(let i=0;i<4;i++)for(let j=0;j<3;j++)for(let k=0;k<5;k++){
  const n=i+4*(j+3*k),m=(i*3+j)*5+k;
  assert.equal(c.fields[0][n],m-24);assert.equal(c.fields[1][n],2*m+1);
}
const poly=cubeSurface(c,0,5.25);assert(poly.faces.length&&poly.vertices.every(Number.isFinite));
// Check the lattice and transformed normals with a scalar function linear
// in all three index coordinates on a sheared, shifted grid.
for(let k=0;k<poly.vertices.length;k+=6){
  const [x,y,z,a,b,d]=poly.vertices.slice(k,k+6),i=(x/.529177210903-1)/.4,j=(y/.529177210903+2-.1*i)/.3,t=(z/.529177210903-3)/.2;
  assert(Math.abs(15*i+5*j+t-29.25)<1e-4);
  assert(Math.abs((a*.4+b*.1)/(b*.3)-3)<1e-4);
  assert(Math.abs(b*.3/(d*.2)-5)<1e-4);
}
for(const input of [cube+'2',cube.replace('2 17 19','2 17 17'),cube.replace('4 .4','-4 .4'),cube.replace('4 .4','1400 .4').replace('3 0 .3','1200 0 .3'),
  cube.replace('3 0 .3 0','3 0 0 0'),cube.replace('17 19','17 A'),cube.trim().slice(0,-4),cube.replace('1 -2 3','NaN 2 3')])assert.throws(()=>readCube(input));
const ang=cube.replace('4 .4','-4 .4').replace('3 0 .3','-3 0 .3').replace('5 0 0 .2','-5 0 0 .2');
assert.throws(()=>readCube(ang));
assert(Math.abs(readCube(ang,{lengthUnit:'angstrom'}).origin[0]*.529177210903-1)<1e-10);

const single=['[Molden Format]','[Atoms] Angs','H 1 1 0 0 0','[GTO]','1 0','s 1 1.0','1D0 1.0','[MO]','Sym= 1a',
  'Ene= -0.5','Spin= Alpha','Occup= 1.0','1 1.0',''].join('\n');
function normOfMo(s){
  const m=readMolden(s);
  return gridStats(sampledOrbital(m.model,0,{mos:[m.entries[0].coeff],shells:m.shells,start:0},0,.02)).integral;
}
assert(Math.abs(normOfMo(single)-1)<1e-5);
const alpha=single.split('[MO]\n')[1],beta=alpha.replace('Alpha','Beta');
const interleaved=readMolden(single+beta+alpha+beta);
assert.deepEqual(interleaved.entries.map(e=>e.spin+e.ordinal),['α1','β1','α2','β2']);
assert.equal(interleaved.ambiguousEnergy,false);
const natural=readMolden(single.replace('Ene= -0.5','Ene= 0.5')+beta.replace('Ene= -0.5','Ene= 0.5'));
assert(natural.ambiguousEnergy&&natural.entries.every(e=>e.energy===null&&e.eneRaw===.5));
assert(readMolden(single.replace('[Atoms]','[Title]\nNatural transition orbitals\n[Atoms]')).ambiguousEnergy);
const pyscf=single.replace('[Atoms]','made by pyscf v[2.14.0]\n[Atoms]').replace('[MO]','[6d]\n[10f]\n[15g]\n[MO]');
assert(Math.abs(normOfMo(pyscf)-1)<1e-5);
assert.throws(()=>readMolden(pyscf.replace('[10f]','[5d]')));
assert.throws(()=>readMolden(pyscf.replace('s 1 1.0','f 1 1.0')));
assert.throws(()=>readMolden(pyscf.replace('made by pyscf','another comment')));
for(const n of [5,6])for(let k=0;k<n;k++){
  const s=single.replace('s 1 1.0','d 1 1.0').replace('[MO]','['+n+'D]\n[MO]').replace('\n1 1.0\n','\n'+Array.from({length:n},(_,i)=>(i+1)+' '+Number(i===k)).join('\n')+'\n');
  assert(Math.abs(normOfMo(s)-1)<1e-5);
  if(n===5){
    const convention=s.replace('[Atoms]','[Title]\nMolden file created by orca_2mkl\n[Atoms]')
      .replace('1D0 1.0','1D0 '+(4*(2/Math.PI)**.75));
    assert(Math.abs(normOfMo(convention)-1)<1e-5);
    assert.throws(()=>readMolden(convention.replace('orca_2mkl','unspecified')));
  }
}
for(const pair of [['s 1','f 1'],['1D0','-3'],['1D0','1e900'],['[GTO]','[INVALID]'],['Occup= 1.0','Occup= 3'],['Spin= Alpha','Spin= Beta'],['1D0 1.0','1D0 .1'],['\n1 1.0\n','\n2 1.0\n']])
  assert.throws(()=>readMolden(single.replace(...pair)));
const xyz=orbitalCoordinates('2\nexternal\nO 0 0 0\nO 1.21 0 0\n','xyz');
assert.throws(()=>makeJob(xyz,0,'',{unpaired:2}));
assert.deepEqual(makeJob(xyz,0,'',{confirmed:true,charge:0,unpaired:2}).atoms[1].xyz,[1.21,0,0]);
assert.equal(choicesForState({radicalSites:[1,1]},1),null);
assert.equal(choicesForState({radicalSites:[2]},undefined),3);
assert.equal(stateLabel(4,3,{unpaired:2}),'SOMO 1');
assert.equal(stateLabel(4,4,{fractional:true}),'MO 5');
assert.throws(()=>orbitalCoordinates('2\nbad\nO 0 0 0\nO NaN 0 0\n','xyz'));
for(const info of ['Bohr','a.u.','Atomic units','units = nm','coordinates (pm)','原子单位']){
  const input='2\n'+info+'\nO 0 0 0\nO 2.32 0 0\n';
  assert.throws(()=>orbitalCoordinates(input,'xyz'));
  assert.throws(()=>readXyz(input));
}
const draftFile='2\nOpenDraw | Angstrom | Unassigned candidate geometry\nH 0 0 0\nH 7.45D-1 0 0\n';
const draftModel=orbitalCoordinates(draftFile,'xyz');
assert(draftModel.candidate&&xyzData(draftFile).candidate);
assert.throws(()=>quantumInput(draftModel,0,'gjf'));
assert.match(quantumInput(draftModel,0,'gjf',{candidate:true}),/Unassigned candidate geometry/);
const axes=[[1,0,0],[0,1,0],[0,0,1]];
assert.equal(dipoleProjection(axes,[0,0,0]),null);
assert.equal(dipoleProjection(axes,[1,0,0])[3],2.54174647);
assert(Math.abs(dipoleProjection(turnAxes(axes,Math.PI/2,0),[1,0,0])[0])<1e-9);
assert(chargeColor(-.3)[0]>chargeColor(-.3)[2]&&chargeColor(.3)[2]>chargeColor(.3)[0]);
for(const points of [[[0,0,0],[0,0,2]],[[0,1,0],[0,0,1],[0,-1,0],[0,0,-1]]]){
  const a=molecularAxes(points,[]);
  assert(a.flat().every(Number.isFinite));assert(Math.abs(a[2][2])<1e-10);
}
const triangle=z=>({vertices:Float32Array.from([-.5,-.5,z,0,0,1,.5,-.5,z,0,0,1,0,.5,z,0,0,1]),faces:Uint32Array.from([0,1,2])});
const canvas=new Uint8ClampedArray(20*20*4),depth=new Float32Array(20*20).fill(-Infinity);
drawLobes(canvas,depth,20,20,axes,[0,0,0],14,[triangle(1),triangle(0)],.5);
assert(Math.abs(canvas[4*210+3]-191)<=1);
depth.fill(7);canvas.fill(0);drawLobes(canvas,depth,20,20,axes,[0,0,0],14,[triangle(1),triangle(0)],.5);
assert.equal(canvas[4*210+3],128);
const dir=process.env.OPENDRAW_TEST_ORBITALS;
if(dir){
  const files=fs.readdirSync(dir).filter(n=>n.endsWith('.json')&&!n.startsWith('meta-'));
  let integrated=0,streams=0,maxErr=0;
  for(const file of files){
    const {model,result:r,job:input}=JSON.parse(fs.readFileSync(path.join(dir,file)));
    if(!r||!model&&!input)continue;
    const job=input||makeJob(model,0,r.solvent,{unpaired:r.unpaired,optimize:!!r.optimized,esp:!!r.esp});
    const base=model||{atoms:job.atoms.map(a=>[a.el,0,0]),bonds:[],conformers:[{xyz:job.atoms.map(a=>a.xyz)}],method:'XYZ',unassigned:0};
    const data=computedData(base,0,checkedOrbitals(r,job),job);
    assert.throws(()=>checkedOrbitals({...r,engineDigest:'0'.repeat(64)},job));
    assert.throws(()=>checkedOrbitals({...r,occupation:r.occupation.map((x,i)=>i?x:x-.05)},job));
    if(r.optimized)assert.deepEqual(data.model.conformers[0].xyz,r.xyz);
    const table=orbitalTable(data);
    assert(table.includes(r.engineDigest)&&!table.includes('\\'));
    if(r.beta){assert(table.includes('β'));assert.equal(channelData(r,'β').homo,r.beta.homo);}
    if(r.esp)assert(table.includes('ESP VdW'));
    const rows=resultRows(data,'1 #1','gas');
    assert.equal(rows.length,r.beta?2:1);assert(comparisonText(rows).includes('Total (Eh)'));
    for(const kind of ['unassigned','candidate']){
      const marked={...data,model:{...data.model,[kind]:kind==='unassigned'?1:true}};
      assert.throws(()=>orbitalTable(marked));
      const provisional=resultRows(marked,'unconfirmed','gas');
      assert.equal(comparisonText(provisional),'');
      const parts=a=>comparisonText(a).trimEnd().split('\r\n').map(line=>line.split('\t'));
      const actual=parts([...provisional,...rows]),expected=parts(rows),at=actual[0].indexOf('Row');
      assert(at>0);assert.equal(actual.length,rows.length+1);
      for(let i=1;i<actual.length;i++){
        assert.equal(actual[i][at],String(provisional.length+i));
        expected[i][at]=String(provisional.length+i);
      }
      assert.deepEqual(actual,expected);
    }
    const digest='f'.repeat(64),tagged={...data,model:{...data.model,sourceDigest:digest}};
    assert(orbitalTable(tagged).includes(digest));
    assert(comparisonText(resultRows(tagged,'imported','gas')).includes(digest));
    if(canSampleDensity(r)){
      for(const kind of r.beta?['valence','spin']:['valence']){
        const grid=densityGrid(data.model,0,r,kind);
        const target=kind==='spin'?r.unpaired:electronCount(job),err=Math.abs(gridStats(grid).integral-target);
        maxErr=Math.max(maxErr,err);assert(err<.025,file+' '+kind+' '+err);
        integrated++;if(kind==='spin')streams++;
      }
    }
    let clock=1;
    const cache=orbitalSession({limit:2,lifetime:10,now:()=>clock});
    cache.accept(base,0,job,JSON.stringify(r));assert(cache.lookup(base,0,job)?.cached);
    assert(!cache.lookup(base,0,{...job,charge:1+job.charge}));
    const next=structuredClone(job);next.atoms[0].xyz[0]+=.00001;assert(!cache.lookup(base,0,next));
    clock=11;assert.equal(cache.length,0);
    if(file==='methyl.json'){
      const g=sampledOrbital(base,0,r,r.homo,.03,true);
      const c=readCube(cubeText(base,0,r,r.homo,g));
      assert(Math.abs(g.step-.17)<1e-6);assert.deepEqual(g.n,c.n);
      assert(Math.abs(c.fields[0][123]-g.field[123])<1e-6);
      assert(surface(g,.03).faces.length>0);
      assert.throws(()=>orbitalGrid(base,0,r,r.homo,.2,0));
    }
  }
  console.log(JSON.stringify({files:files.length,integrated,streams,maxErr}));
}
console.log('Affine CUBE and multi-value order, Molden s/5D/6D normalization, state, camera, overlays and depth passed.');
