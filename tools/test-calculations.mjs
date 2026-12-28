import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {molecularAxes} from '../frontend/dist/js/conformer-scene.js';
import {dot,cross} from '../frontend/dist/js/conformer-data.js';
import {readCalculation,readEnergyLog,readLogCoordinates,readXyz,auEV} from '../frontend/dist/js/calculation-log.js';
import {exportDeck,xyzText,stateCheck,localCalculation,calculationRecord} from '../frontend/dist/js/calculation-data.js';
import {calculationTarget,matchCoordinates} from '../frontend/dist/js/calculation-match.js';
import {appendCalculation} from '../frontend/dist/js/calculation-records.js';
import {readNotebook} from '../frontend/dist/js/notebook-data.js';
import {protectedDrawing,openEnvelope} from '../frontend/dist/js/native-file.js';
await createRuntime();
const gauss=['#P HF/STO-3G Opt','------',' Charge = 0 Multiplicity = 1',' Standard orientation:',
 '----------',' Center Atomic Atomic Coordinates (Angstroms)',' Number Number Type X Y Z','----------',
 '  1 8 0 0 0 0',' 2 1 0 0.964 0 0',' 3 1 0 -0.24 0.92 0','----------',
 'SCF Done:  E(RHF) = -74.9 A.U.','Optimization completed.',
 ' Alpha  occ. eigenvalues --  -20.12345-10.23456 -6.00000  -1.01234  -0.50000',
 ' Alpha virt. eigenvalues --    0.02000  1.00000','Normal termination of Gaussian 16'].join('\n');
const orca=['CARTESIAN COORDINATES (ANGSTROEM)','--------','O 0 0 0','H 0.964 0 0','H -0.24 0.92 0','',
 ' Total Charge           Charge .... 0',' Multiplicity          Mult .... 1','ORBITAL ENERGIES',' NO   OCC   E(Eh)   E(eV)',
 ...[-20.12345,-10.23456,-6,-1.01234,-.5,.02,1].map((v,i)=>[i,i<5?2:0,v,v*auEV].join(' ')),
 '','FINAL SINGLE POINT ENERGY  -74.9','   ****ORCA TERMINATED NORMALLY****','TOTAL RUN TIME: 1 s'].join('\n');
const g=readCalculation(gauss),o=readCalculation(orca);
for(const read of [readCalculation,readEnergyLog,readLogCoordinates]){
  for(const [text,token] of [[gauss,'-74.9 A.U.'],[orca,'-74.9']]){
    for(const unit of [' eV',' kJ/mol',' kcal/mol',' Eh extra',' A.U. eV',' Hartree / particle',' [eV]'])
      assert.throws(()=>read(text.replace(token,'-74.9'+unit)),unit);
    for(const unit of [' Eh',' E_h',' Hartree',' A.U.'])
      assert.deepEqual(read(text.replace(token,'-74.9'+unit)),read(text),unit);
    assert.throws(()=>read(text.replace(token,'')));
  }
  for(const label of ['SCF  Done:','SCF Done :','SCF\tDone :']){
    assert.throws(()=>read(gauss.replace(' A.U.',' A.U.\n '+label+' E(RHF) = -2000.3 eV')));
    assert.deepEqual(read(gauss.replace('SCF Done:',label)),read(gauss));
  }
  assert.deepEqual(read(gauss.replace(' A.U.',' A.U. after   11 cycles')),read(gauss));
  assert.throws(()=>read(orca.replace('   ****ORCA','FINAL SINGLE POINT ENERGY\n   ****ORCA')));
}
assert.deepEqual(g.centres,o.centres);assert.deepEqual(g.frontiers,o.frontiers);
assert.equal(g.geometry,'opt');assert.equal(o.geometry,'final');
assert.equal(g.frontiers[0][0],5);assert.equal(g.frontiers[0][1],-.5*auEV);
// A deletion can leave a monotone eigenvalue table with the wrong HOMO/LUMO.
// Count declarations belong to the last job, including a reduced MO basis.
const counted=gauss.replace('SCF Done:',[
  '8 basis functions, 12 primitive gaussians, 9 cartesian basis functions',
  '5 alpha electrons  5 beta electrons','NBasis= 8 RedAO= T','NBsUse= 7 1.0D-6','SCF Done:'
].join('\n')).replace('Optimization completed.','NBasis= 8 NAE= 5 NBE= 5 NFC= 1 NFV= 0\nOptimization completed.');
for(const good of [counted,counted.replace('NBsUse','NBFUse'),counted.replace('8 basis','7 basis').replaceAll('NBasis= 8','NBasis= 7').replace('NBsUse= 7',''),
  counted.replace('5 alpha electrons  5 beta electrons',''),counted.replace('NBasis= 8 NAE= 5 NBE= 5',''),
  counted.replace('8 Red','10 Red')+'\n'+gauss]){
  assert.deepEqual(readCalculation(good).frontiers,g.frontiers);
  assert.deepEqual(readEnergyLog(good),readEnergyLog(gauss));
}
const countedOrca=orca.replace('ORBITAL ENERGIES','Number of Electrons NEL .... 10\nORBITAL ENERGIES');
assert.deepEqual(readCalculation(countedOrca),{...o,analysis:{...o.analysis,
  levelLine:o.analysis.levelLine+1,energyLine:o.analysis.energyLine+1,lastLine:o.analysis.lastLine+1}});
for(const bad of [counted.replace('0.02000',''),counted.replace('-0.50000',''),
  counted.replace(' 1.00000',''),counted.replace('5 alpha','4 alpha'),counted.replace('5 beta','4 beta'),
  counted.replace('NBE= 5','NBE= 4'),counted.replace('NAE= 5','NAE= 4'),
  counted.replace('NBsUse= 7','NBsUse= 6'),counted.replace('NBsUse= 7','NBFUse= 9'),
  counted.replace('NBsUse= 7',''),counted.replace('8 RedAO','7 RedAO'),
  counted.replace('Multiplicity = 1','Multiplicity = 3'),countedOrca.replace('Mult .... 1','Mult .... 3'),
  countedOrca.replace('NEL .... 10','NEL .... 12'),
  orca.replace('   ****ORCA','COMPOUND JOB 2\n   ****ORCA')]){
  for(const read of [readCalculation,readEnergyLog])assert.throws(()=>read(bad));
}
for(const text of [gauss.replace('Normal','Error'),gauss.replace('E(R','E(U'),gauss.replace('occ.','???'),
  gauss.replace('0.02000','*********'),gauss.replace('0.02000','-1.02000'),gauss.replace('Multiplicity = 1','Multiplicity = 3'),
  gauss.replace('Charge = 0','Charge = -1'),gauss.replace('3 1 0','4 1 0'),gauss.replace('Angstroms','Bohrs'),gauss+'\nSCF failed',
  orca.replace('0 2 -','1 2 -'),orca.replace('1 2 -','1 1.3 -'),orca.replace('TERMINATED NORMALLY','ABORTED'),
  orca.replace('FINAL SINGLE','SCF NOT CONVERGED\nFINAL SINGLE'),orca.replace('FINAL SINGLE','The optimization did not converge\nFINAL SINGLE'),
  orca.replace('ORBITAL ENERGIES','SPIN DOWN ORBITALS'),orca.replace('FINAL SINGLE','CARTESIAN COORDINATES (ANGSTROEM)\nFINAL SINGLE'),
  orca.replace('Mult .... 1','Mult .... 4'),orca+'\n'+orca,gauss+'\n\0'])assert.throws(()=>readCalculation(text));
for(const xyz of [[[0,0,0],[0,0,1],[0,0,-1]],[[0,0,1],[0,1,0],[0,-1,0]]]){
  const [x,y,z]=molecularAxes(xyz,[[0,1],[0,2]]);
  assert(Math.abs(1-dot(cross(x,y),z))<1e-7);
  assert(xyz.every(p=>Math.abs(dot(p,z))<1e-7));
}
const xyz=xyzText(g.centres);
assert.deepEqual(readXyz(xyz),g.centres);
for(const text of [xyz.replace('3\n','2\n'),xyz.replace('Angstrom','Bohr'),xyz.replace('0.00000000','Infinity'),
  xyz.replace('O  ','CB '),xyz+xyz])assert.throws(()=>readXyz(text));
for(const [charge,spin] of [[-1,1],[1,3],[1,0],[0,2],[0,13],[16,1],[0,.5],['0',1],[NaN,1]])assert.throws(()=>stateCheck(g.centres,charge,spin));
for(const ext of ['gjf','inp'])for(const method of ['B3LYP','PBE0','HF'])for(const task of ['sp','opt'])
 for(const [charge,multiplicity] of [[0,1],[1,2],[-1,2],[0,3]])for(const basis of ['def2-SVP','def2-TZVP']){
  const text=exportDeck(g.centres,{ext,method,task,charge,multiplicity,basis});
  const state=charge+' '+multiplicity,recipe=ext==='gjf'?(method==='PBE0'?'PBE1PBE':method):method;
  assert.ok(text.includes(recipe)&&text.includes(task==='sp'?'SP':'Opt'));
  if(ext==='gjf')assert(text.includes('\n\nOpenDraw\n\n'+state+'\n')&&text.endsWith('\n\n'));
  else assert(text.includes('* xyz '+state+'\n')&&text.endsWith('\n*\n'));
  assert.deepEqual(text.trimEnd().split('\n').slice(ext==='gjf'?5:2,ext==='gjf'?undefined:-1)
   .map(row=>row.trim().split(/\s+/).map((s,i)=>i?Number(s):s)),g.centres);
 }
for(const bad of [{method:'x\n%chk=a'},{task:'a'},{basis:'x'},{multiplicity:0}])
  assert.throws(()=>exportDeck(g.centres,{ext:'gjf',charge:0,multiplicity:1,...bad}));
const target=s=>calculationTarget({smiles:s});
const match=(s,r)=>matchCoordinates(target(s),r);
assert.equal(match('O',o).bonds.length,2);
assert.equal(match('O',{...o,centres:o.centres.slice().reverse()}).bonds.length,2);
assert.throws(()=>match('N',o));assert.equal(target('[13CH4]'),null);
assert.equal(target('C.O'),null);assert.equal(calculationTarget({smiles:'O',claims:{stereo:'axis'}}),null);
const hand={...g,centres:[['C',0,0,0],['H',1,0,0],['F',0,1.2,0],['Cl',0,0,1.77],['Br',-1,-1.1,-1.2]]};
assert.equal(match('F[C@@H](Cl)Br',hand).bonds.length,4);assert.throws(()=>match('F[C@H](Cl)Br',hand));
const ez={...g,centres:[['F',-1.34,1.17,0],['C',-.67,0,0],['C',.67,0,0],['F',1.34,-1.17,0],['H',-1.21,-.93,0],['H',1.21,.93,0]]};
assert.equal(match('F/C=C/F',ez).bonds.length,5);assert.throws(()=>match('F/C=C\\F',ez));
const rec={ids:[1],code:'W1',stamp:'A',locked:false,caption:0,name:'',batches:[],optical:[],spectra:[]};
appendCalculation(rec,g);appendCalculation(rec,o);assert.throws(()=>appendCalculation(rec,{...g,label:'name'}));
assert.deepEqual(readNotebook([rec]),[rec]);
for(const bad of [{engine:'??'},{digest:'123'},{energy:42},{geometry:'sdf'},{label:'a\tb'},
  {path:'unexpected'},{frontiers:[[5,-2,-3]]},{centres:[['Unknown',0,0,1]]},{frontiers:[[30,0,2]]}])
  assert.throws(()=>calculationRecord({...g,...bad}));
assert.throws(()=>readNotebook([{...rec,calculations:Array(49).fill(o)}]));
const env=protectedDrawing({format:'StructureStudio',atoms:[],bonds:[],texts:[],arrows:[],notebook:[rec]});
assert.ok(env.requires.includes('calculations'));assert.deepEqual(openEnvelope(env).notebook,[rec]);
assert.throws(()=>openEnvelope({...env,requires:['notebook']}));
console.log('96 Gaussian/ORCA input combinations, fragments, spin, matching, coordinate order, enantiomers, E/Z, XYZ and archive checks passed.');
const orbitalDir=process.env.OPENDRAW_TEST_ORBITALS;
if(orbitalDir){
  for(const name of ['benzene','ndi','amine','thio','iodochloro','pboron','ethanol']){
    const data=JSON.parse(fs.readFileSync(path.join(orbitalDir,name+'.json'))),r=localCalculation({...data,conf:0});
    assert.equal(match(data.model.smiles,r).atoms.length,data.model.atoms.length);
    assert.equal(match(data.model.smiles,{...r,centres:r.centres.slice().reverse()}).atoms.length,r.centres.length);
    if(name==='ethanol')assert.throws(()=>match('COC',r));
  }
  console.log('7 actual GFN2-xTB results assigned in original and reversed orders. Ethanol did not match dimethyl ether.');
}
const dir=process.env.OPENDRAW_TEST_QC;
if(dir){
  const ref=JSON.parse(fs.readFileSync(path.join(dir,'reference.json'),'utf8'));
  const reject=new Set(['1177.out','co_cosmo.out','dvb_gopt_unconverged.log','dvb_gopt_unconverged.out','H2-_CASSCF_opt.out']);
  const compound={
    '1618.out':'F[CH]F','650.out':'[H][H]','947.out':'[H][H]','anthracene.log':'c1ccc2cc3ccccc3cc2c1',
    'benzene_freq.log':'c1ccccc1','Benzene_opt_etsyms.log':'c1ccccc1','chelpg.out':'CCO','CO2_freqs.out':'O=C=O',
    'co_pbe1pbe_631ppGss.log':'[C-]#[O+]','qmspeedtest_hf.out':'CC(=O)Oc1ccccc1C(=O)O',
    'water.log':'O','water_cation_nbo_opt.out':'O','water_mp2.out':'O','water_neutral_nbo_opt.out':'O'
  };
  let accepted=0,blocked=0,peaks=0,energyDiff=0,coords=0,xyzDiff=0,linked=0,missingRows=0;
  for(const [name,truth] of Object.entries(ref)){
    assert.equal(path.basename(name),name);
    const bytes=fs.readFileSync(path.join(dir,name)),text=bytes.toString('utf8');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),truth.sha256);
    if(reject.has(name)){assert.throws(()=>readCalculation(text),name);blocked++;continue;}
    const r=readCalculation(text);accepted++;
    if(r.engine==='Gaussian'){
      const lines=text.split(/\r?\n/);
      const start=lines.findLastIndex(line=>line.includes('SCF Done:'));
      const first=lines.findIndex((line,i)=>i>start&&/^\s*Alpha\s+occ\.\s+eigenvalues/.test(line));
      assert.ok(first>start&&start>0);
      // Omit each real row in turn, covering short final rows, virtuals
      // on either side of the gap, and the beta spin block.
      for(let i=first;/^\s*(Alpha|Beta)\s+(?:occ|virt)\.\s+eigenvalues/.test(lines[i]);i++){
        const broken=lines.slice(0,i).concat(lines.slice(i+1)).join('\n');
        assert.throws(()=>readCalculation(broken),name+' row '+i);
        if(r.frontiers.length===1)assert.throws(()=>readEnergyLog(broken),name+' energy row '+i);
        missingRows++;
      }
    }
    if(truth.frontiers){
      assert.equal(r.charge,truth.charge);assert.equal(r.multiplicity,truth.mult);
      assert.equal(r.frontiers.length,truth.frontiers.length);assert.equal(r.centres.length,truth.xyz.length);
      for(const [i,row] of r.frontiers.entries()){
        for(const [j,x] of row.entries())energyDiff=Math.max(energyDiff,Math.abs(x-truth.frontiers[i][j]));
        peaks+=2;
      }
      for(const [i,row] of r.centres.entries()){
        for(const [j,x] of row.slice(1).entries())xyzDiff=Math.max(xyzDiff,Math.abs(x-truth.xyz[i][j]));
        coords++;
      }
    }else if(name==='1618.out')assert.deepEqual(r.frontiers,[[13,-11.6538,4.7619],[12,-16.7133,3.4118]]);
    else if(name==='co_pbe1pbe_631ppGss.log')assert.deepEqual(r.frontiers,[[7,-.39530*auEV,-.03034*auEV]]);
    else assert.fail('Missing expected reference '+name);
    if(compound[name]){
      assert.equal(match(compound[name],r).atoms.length,r.centres.length);linked++;
      if(name==='chelpg.out')assert.throws(()=>match('COC',r));
    }
  }
  assert.ok(energyDiff<.0001&&xyzDiff<.00001);
  assert.equal(accepted,14);assert.equal(blocked,5);
  assert.ok(missingRows>30);
  console.log({accepted,blocked,peaks,energyDiff,coords,xyzDiff,linked,missingRows});
}
