// Synthetic, inert log text. Optional public regression files are checked
// against cclib-data fe0f0f7fa4a36e3693a6ec36c5ce6250627bd7cf before parsing.
// Neither Gaussian nor ORCA is invoked by this test.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {readCalculation,readEnergyLog,readLogCoordinates,readXyz,auEV} from '../frontend/dist/js/calculation-log.js';
import {exportDeck,xyzText,calculationRecord,localCalculation,readCalculations} from '../frontend/dist/js/calculation-data.js';
import {relativeEnergies,vibrationSummary} from '../frontend/dist/js/calculation-evidence.js';
import {calculationTable} from '../frontend/dist/js/calculation-report.js';
import {calculationTarget,assignedCalculation,matchCoordinates} from '../frontend/dist/js/calculation-match.js';
import {computedLevels} from '../frontend/dist/js/series-data.js';
import {protectedDrawing,openEnvelope,verifyReadback} from '../frontend/dist/js/native-file.js';
import {readNotebook} from '../frontend/dist/js/notebook-data.js';
import {appendCalculation} from '../frontend/dist/js/calculation-records.js';
import {computedData,channelData} from '../frontend/dist/js/orbital-data.js';
await createRuntime();
const hash=b=>createHash('sha256').update(b).digest('hex');
const gaussianEnd='Normal termination of Gaussian 16';
const water=['O 0 0 0','H 0.964 0 0','H -0.24 0.92 0'];
const orientation=[' Standard orientation:','----------',' Center Atomic Atomic Coordinates (Angstroms)',
  ' Number Number Type X Y Z','----------','1 8 0 0 0 0','2 1 0 0.964 0 0','3 1 0 -0.24 0.92 0','----------'];
const rhf=[' Alpha occ. eigenvalues -- -20.10000 -6.50000 -3.00000 -0.65000 -0.50000',' Alpha virt. eigenvalues -- 0.10000 0.20000'];
const thermal=(energy,temperature=298.15)=>[
 ' Harmonic frequencies (cm**-1)', '             1  2  3',' A A B',' Frequencies -- 35.25 1100.0 3000.0',
 ' Temperature '+temperature+' Kelvin. Pressure   1.00000 Atm.',
 ' Zero-point correction= 0.012345 (Hartree/Particle)',' Thermal correction to Energy= 0.020000',
 ' Thermal correction to Enthalpy= 0.021000',' Thermal correction to Gibbs Free Energy= 0.003210',
 ' Sum of electronic and zero-point Energies= '+(energy+.012345).toFixed(6),
 ' Sum of electronic and thermal Energies= '+(energy+.020).toFixed(6),
 ' Sum of electronic and thermal Enthalpies= '+(energy+.021).toFixed(6),
 ' Sum of electronic and thermal Free Energies= '+(energy+.00321).toFixed(6)];
function gaussian(energy=-74.91,temp=298.15){
  return ['Gaussian 16, Revision A.03,','#P HF/STO-3G Opt Freq SCF=Tight','------',
    ' Charge = 0 Multiplicity = 1',...orientation,' Standard basis: STO-3G (5D, 7F)',
    ' 5 alpha electrons 5 beta electrons',' NBasis= 7 RedAO= T',' SCF Done:  E(RHF) = '+energy+' A.U.',
    ' Optimization completed.',...rhf,' Dipole moment (field-independent basis, Debye):',
    ' X= 0.00 Y= 0.00 Z= 1.30 Tot= 1.30',...thermal(energy,temp),gaussianEnd].join('\n');
}
const base=gaussian(),target=smiles=>calculationTarget({smiles}),w=target('O');
for(const [s,m] of [['[CH3]',2],['[CH2]',3],['[CH2][CH2]',null],['[CH2][CH][CH2]',null],['[CH]',null],['[O][O]',null],['O',1]]){
  assert.equal(target(s).multiplicity,m,s);
}
const raw=readCalculation(base,hash(base)),r=assignedCalculation(w,raw);
assert.equal(r.analysis.settings.checked,true);
assert.deepEqual(r.analysis.dipoles[0].vector,[0,0,1.3]);
assert.equal(r.analysis.energy,-74.91);
assert.equal(r.analysis.thermal.g[1],-74.90679);
assert.deepEqual(vibrationSummary(r),{projected:0,complete:true,imaginary:0,minimum:35.25});
const make=t=>assignedCalculation(w,readCalculation(t,hash(t)));
const a=make(gaussian(-74.909)),delta=relativeEnergies(a,r);
assert.ok(Math.abs(delta.energy-.62750947)<1e-7);
// A free-energy total alone gives no per-site masses or scaling evidence.
assert.equal(delta.gibbs,undefined);
assert.equal(r.analysis.mass.kind,'unreported');
assert.doesNotMatch(calculationTable(a,{reference:r}),/G - G_ref/);
assert.ok(calculationTable(a,{reference:r}).includes(r.digest));
assert.match(calculationTable(a,{csv:true}),/^\uFEFFSource,Gaussian\r\n/);
for(const t of [gaussian(-74.909,320),base.replace('35.25','-35.25'),base.replace('35.25 ',''),
  base.replace('0.003210','0.003211').replace('-74.906790','-72.909000'),
  base.replace('Pressure   1.00000','Pressure   2.00000'),
  base.replace(gaussianEnd,' Temperature 310 Kelvin. Pressure 1 Atm.\n'+gaussianEnd)]){
  assert.equal(relativeEnergies(make(t),r)?.gibbs,undefined);
}
for(const t of [base.replace('HF/STO','PBE0/STO'),base.replaceAll('STO-3G','def2-SVP'),
  base.replace('SCF=Tight','SCRF=(SMD,Solvent=Water)'),base.replace('SCF=Tight','SCRF=Check'),
  base.replace('Opt Freq','Opt Freq TD(NStates=3)'),base.replace('Revision A.03','Revision C.01')]){
  assert.equal(relativeEnergies(make(t),r),null);
}
assert.equal(relativeEnergies({...a,archivedFrom:'older'},r),null);
assert.equal(relativeEnergies({...a,digest:''},r),null);
const repeat=base.replace(' Harmonic frequencies',' SCF Done:  E(RHF) = -74.91 A.U.\n Harmonic frequencies');
assert.equal(readCalculation(repeat).analysis.repeatLine,readCalculation(repeat).analysis.energyLine);
for(const t of [repeat.replace('-74.91 A.U.\n Harmonic','-74.92 A.U.\n Harmonic'),
  repeat.replace('-74.91 A.U.\n Harmonic','-74.91 A.U.\n Alpha virt. eigenvalues -- 0.10000\n Harmonic'),
  repeat.replace('-74.91 A.U.\n Harmonic','-74.91 A.U.\n --Link1--\n Harmonic'),
  repeat.replace(' Dipole moment',orientation.join('\n').replace('0.964','0.99')+'\n Dipole moment'),
  base+'\n'+base.replace(rhf.join('\n'),''),base.replace('Normal termination','Error termination'),
  base.replace('STO-3G (5D, 7F)','STO-3G (5D, 7F)\n Optimization stopped.')]){
  assert.throws(()=>readCalculation(t));
}
const missing=base.replace(rhf.join('\n'),'');
const only=readLogCoordinates(missing);
assert.deepEqual(only.centres,raw.centres);assert.throws(()=>calculationRecord(only));
assert.throws(()=>readLogCoordinates(missing.replace('Angstroms','Bohr')));
assert.throws(()=>readLogCoordinates(base.replace('1 8 0','1 8 1')));
assert.equal(readCalculation(base+'\n'+base.replace('Opt Freq','Freq')).geometry,'final');
const linked=base+'\n Link1: Proceeding to internal job step number 2.\n'+base.replace('Opt Freq','Freq');
assert.equal(readCalculation(linked).geometry,'opt');
assert.equal(readCalculation(linked.replace(/0\.964(?=[\s\S]*?Normal termination[^\n]*$)/,'1.019')).geometry,'final');
const td=make(base.replace(gaussianEnd,' Excited State   1:   Singlet-A   3.1000 eV 399.95 nm f=0.0123 <S**2>=0.000\n'+gaussianEnd));
assert.equal(td.analysis.transitions[0][5],.0123);assert.equal(relativeEnergies(td,r),null);
assert.equal(td.analysis.energyKind,'SCF');
const tdaLog=base.replace('HF/STO-3G Opt Freq','B3LYP/STO-3G TDA=(Singlets,NStates=6)').replace('E(RHF)','E(RB3LYP)')
  .replace(gaussianEnd,' Excited State   1:   Singlet-A   3.1000 eV 399.95 nm\n'+gaussianEnd);
const ta=make(tdaLog);
assert.deepEqual(ta.analysis.settings.response,{type:'TDA',line:2,states:6,statesLine:2});
assert.deepEqual(ta.analysis.transitions[0].slice(5),[null,null]);
assert.equal(relativeEnergies(ta,ta),null);
assert.match(calculationTable(ta),/Requested roots\t6\t2/);
assert.throws(()=>assignedCalculation(w,readCalculation(tdaLog.replace('------','------\n OpenDraw - Unassigned candidate geometry')),true));
assert.equal(readCalculation(base+'\n'+base.replace('Gaussian 16, Revision A.03,','')).analysis.settings.version,undefined);
const noBanner=linked.replace('number 2.\nGaussian 16, Revision A.03,','number 2.');
assert.equal(readCalculation(noBanner).analysis.settings.version,'16 A.03');
assert.equal(readCalculation(noBanner.replace('Link1:','External:')).analysis.settings.version,undefined);
// Gaussian 09/16 response tables often precede the population analysis.
const responseBlock=' Excitation energies and oscillator strengths:\n Excited State 1: Singlet-BU 5.3351 eV 232.39 nm f=0.1707\n';
const preTable=base.replace('Opt Freq','Opt TDA=(Nstates=5, Singlets)').replace(rhf[0],responseBlock+rhf[0]);
const before=readCalculation(preTable);
assert.equal(before.analysis.settings.response.states,5);
assert.ok(before.analysis.energyLine<before.analysis.transitions[0][0]&&before.analysis.transitions[0][0]<before.analysis.levelLine);
assert.equal(before.analysis.transitions[0][5],.1707);
assert.deepEqual(calculationRecord(JSON.parse(JSON.stringify(before))),before);
assert.equal(readCalculation(preTable.replace('Excitation energies and oscillator strengths:','Iteration report')).analysis.transitions,undefined);
assert.equal(readCalculation(preTable.replace('Nstates=5','Nstates=5,NStates=7')).analysis.settings.response,undefined);
assert.equal(readCalculation(preTable.replace('Nstates=5','Root=8,Nstates=5')).analysis.settings.response,undefined);
assert.equal(readCalculation(preTable.replace('Nstates=5, Singlets','50-50, Nstates = 12')).analysis.settings.response.states,12);
const mistimed=structuredClone(before);
mistimed.analysis.transitions[0][0]=mistimed.analysis.transitions[0][6]=mistimed.analysis.energyLine;
assert.throws(()=>calculationRecord(mistimed));
const hpPrint=' Harmonic frequencies (cm**-1)\n 1 2 3\n A A B\n Frequencies --- 35.25 1100.0 3000.0\n';
const doublePrint=base.replace(' Harmonic frequencies',hpPrint+' Harmonic frequencies');
assert.deepEqual(readCalculation(doublePrint).analysis.modes.map(r=>r[1]),[35.25,1100,3000]);
for(const fault of ['--- -35.25','--- 35.26','--- 35.25 35.25']){
  assert.equal(readCalculation(doublePrint.replace('--- 35.25',fault)).analysis.modes,undefined);
}
const receipt='\n Read checkpoint file sample.chk\n Write formatted file sample.fchk\n FChkPn:  Coordinates translated and rotated.'+
  '\n FChkPn:  Coordinates match /B/ after translation and rotation.';
assert.deepEqual(readLogCoordinates(missing+receipt),only);
assert.throws(()=>readLogCoordinates(missing+receipt+'\nNext job'));
const pcm=base.replace('SCF=Tight','SCRF=(CPCM, Solvent=Toluen\n e)').replace(' SCF Done',' Model : C-PCM.\n Solvent : Toluene, Eps= 2.3741\n SCF Done');
assert.equal(readCalculation(pcm).analysis.settings.solvent,'toluene');
assert.equal(readCalculation(pcm.replace('Solvent : Toluene','Solvent : Water')).analysis.settings.medium,'unknown');
assert.equal(readCalculation(pcm.replace('Model : C-PCM','Model : PCM')).analysis.settings.medium,'unknown');
const carbene=base.replace('1 8 0','1 6 0').replace('0.964','1.100').replace('-0.24 0.92','-0.60 0.93')
  .replace('5 alpha electrons 5 beta','5 alpha electrons 3 beta').replace('Multiplicity = 1','Multiplicity = 3')
  .replace('E(RHF)','E(ROHF)');
const trip=readCalculation(carbene);
assert.equal(trip.analysis.wave,'RO');assert.deepEqual(trip.analysis.somo,[-.65*auEV,-.5*auEV]);assert.equal(trip.frontiers.length,1);
assert.equal(assignedCalculation(target('[CH2]'),trip).assignment.canvasMultiplicity,3);
assert.equal(computedLevels({rec:{calculations:[trip]}})[0].spin,'SOMO');
assert.throws(()=>readCalculation(carbene.replace('5 alpha electrons 3 beta electrons','')));
const singlet=readCalculation(carbene.replace('5 alpha electrons 3 beta','4 alpha electrons 4 beta')
  .replace('Multiplicity = 3','Multiplicity = 1').replace('E(ROHF)','E(RHF)')
  .replace(' -0.50000\n Alpha virt. eigenvalues --','\n Alpha virt. eigenvalues -- -0.50000'));
assert.throws(()=>assignedCalculation(target('[CH2]'),singlet));
const reviewed=calculationRecord(assignedCalculation(target('[CH2]'),singlet,true));
assert.equal(reviewed.assignment.declaredMultiplicity,1);
assert.equal(reviewed.assignment.canvasMultiplicity,3);
assert.equal(reviewed.multiplicity,1);
assert.throws(()=>calculationRecord({...reviewed,assignment:{...reviewed.assignment,declaredMultiplicity:3}}));
const dirad={engine:'XYZ',label:'',digest:'',geometry:'XYZ',charge:0,multiplicity:3,
  centres:[['O',0,0,0],['O',0,0,1.21]],frontiers:[]};
const assumedOxygen=assignedCalculation(target('O=O'),{...dirad,multiplicity:1});
for(const csv of [false,true]){
  const table=calculationTable(assumedOxygen,{csv});
  assert.match(table,/Input multiplicity[,\t]1/);
  assert.doesNotMatch(table,/Confirmed (?:charge|multiplicity)/);
  assert.match(calculationTable(dirad,{csv}),/State source[,\t]input/);
}
assert.throws(()=>assignedCalculation(target('[O][O]'),dirad));
assert.equal(assignedCalculation(target('[O][O]'),dirad,true).assignment.canvasMultiplicity,null);
const orcaTable=(occ,energies=[-20,-7,-4,-.7,-.4,.08,.15])=>[
 ' NO OCC E(Eh) E(eV) Irrep',...energies.map((e,i)=>[i,occ[i]??0,e,e*auEV,(i+1)+'-Ag'].join(' ')),''];
const orca=['Program Version 6.1.1 - RELEASE -','| 1> ! ROHF STO-3G SP','CARTESIAN COORDINATES (ANGSTROEM)',
  '--------',...water,'','Total Charge Charge .... 1','Multiplicity Mult .... 2','Number of Electrons NEL .... 9',
  'ORBITAL ENERGIES',...orcaTable([2,2,2,2,1]),'FINAL SINGLE POINT ENERGY -74.3','****ORCA TERMINATED NORMALLY****'].join('\n');
const ro=readCalculation(orca);assert.equal(ro.analysis.wave,'RO');assert.deepEqual(ro.analysis.somo,[-.4*auEV]);
const runTime='\nTOTAL RUN TIME: 0 days 0 hours 0 minutes 1 seconds 879 msec';
assert.equal(readCalculation(orca+runTime+'\nslurmID: 2415\ntotalRuntime[s]: 1.9').analysis.energy,ro.analysis.energy);
const stamp='\n Finished at Wed Nov 19 22:51:21 MSK 2025';
assert.equal(readCalculation(orca+runTime+stamp).analysis.energy,ro.analysis.energy);
assert.equal(readCalculation(orca.replace('6.1.1','6.1.1-f.0')).analysis.settings.version,'6.1.1-f.0');
assert.equal(readCalculation(orca.replace('6.1.1','6.1.1-unknown')).analysis.settings.version,undefined);
for(const tail of ['\nProgram Version 6.1.0',runTime+'\nORBITAL ENERGIES',runTime+'\nslurmID: unknown\ntotalRuntime[s]: 1.9',
  stamp,runTime+stamp+'\nProgram Version 6.1.1',runTime+stamp+' UNCONVERGED',runTime+stamp.replace('22:51','26:51')]){
  for(const read of [readCalculation,readLogCoordinates,readEnergyLog])assert.throws(()=>read(orca+tail));
}
// Synthetic ORCA 6.1 §5.4 format. The STATE index and per-spin
// transition index differ for the second multiplicity.
const modern=orca.replace('ROHF STO-3G SP','PBE0 STO-3G SP\n| 2> %tddft\n| 3> nroots 1\n| 4> tda false\n| 5> end')
  .replace('Charge .... 1','Charge .... 0').replace('Mult .... 2','Mult .... 1').replace('NEL .... 9','NEL .... 10')
  .replace('4 1 -','4 2 -').replace('FINAL SINGLE',[
    'TD-DFT EXCITED STATES (SINGLETS)','STATE 1: E= 0.113923 au 3.100 eV 25003.2 cm**-1 Mult 1',
    'TD-DFT EXCITED STATES (TRIPLETS)','STATE 2: E= 0.146997 au 4.000 eV 32262.2 cm**-1 Mult 3',
    'ABSORPTION SPECTRUM VIA TRANSITION ELECTRIC DIPOLE MOMENTS','--------',
    'Transition Energy Energy Wavelength fosc(D2) D2 DX DY DZ','(eV) (cm-1) (nm) (au**2) (au) (au) (au)','--------',
    '0-1A -> 1-1A 3.100000 25003.2 399.9 0.123 1.62 1.273 0 0',
    '0-1A -> 1-3A 4.000000 32262.2 310.0 0.0 0 0 0 0','','FINAL SINGLE'].join('\n'));
const modernData=readCalculation(modern).analysis;
assert.equal(modernData.settings.response.type,'TD');assert.equal(modernData.settings.response.states,1);
assert.deepEqual(modernData.transitions.map(p=>[p[1],p[2],p[5]]),[[1,'singlet',.123],[2,'triplet',0]]);
assert.equal(readCalculation(modern.replace('1-1A 3.100000','1-1A 3.130000')).analysis.transitions[0][5],null);
assert.equal(readCalculation(modern.replace('1-3A 4.000000','1-1A 4.000000')).analysis.transitions[1][5],null);
assert.equal(readCalculation(modern.replace('TRANSITION ELECTRIC','TRANSITION VELOCITY')).analysis.transitions[0][5],null);
const sym=modern.replace(' Mult 1',' Sym: Bu Mult 1').replace(' Mult 3',' Sym: Ag Mult 3')
  .replaceAll('0-1A ->','0-1Ag ->').replace('1-1A 3.','1-1Bu 3.').replace('1-3A 4.','1-3Ag 4.');
assert.deepEqual(readCalculation(sym).analysis.transitions.map(p=>p[5]),[.123,0]);
assert.equal(readCalculation(sym.replace('1-1Bu 3.','1-1Ag 3.')).analysis.transitions[0][5],null);
assert.equal(readCalculation(sym.replace('Bu Mult 1','Bu Mult 3')).analysis.transitions,undefined);
const conflicting=sym.replace('0-1Ag -> 1-3Ag','0-1Ag -> 1-1Bu 3.100000 25003.2 399.9 0.321 1.62 1.273 0 0\n0-1Ag -> 1-3Ag');
assert.equal(readCalculation(conflicting).analysis.transitions[0][5],null);
const excitedTotal=sym.replace('FINAL SINGLE POINT ENERGY -74.3',[
  'CIS/TD-DFT TOTAL ENERGY','E(SCF) = -74.500000 Eh','DE(CIS) = 0.113923 Eh (Root 1)',
  'E(tot) = -74.386077 Eh','FINAL SINGLE POINT ENERGY -74.386077'].join('\n'));
assert.equal(readCalculation(excitedTotal).analysis.root,1);
assert.equal(readCalculation(excitedTotal.replace('Root 1','Root 2')).analysis.root,undefined);
const corrected=readCalculation(excitedTotal.replace('ENERGY -74.386077','ENERGY -74.386177')).analysis;
assert.equal(corrected.energyKind,'final');assert.equal(corrected.root,undefined);
assert.ok(corrected.warnings.includes('state'));
const smd=orca.replace('STO-3G SP','STO-3G SP CPCM\n| 2> %cpcm\n| 3> smd True\n| 4> smdsolvent "Toluene"\n| 5> end')
  .replace('ORBITAL ENERGIES','CPCM SOLVATION MODEL\nSolvent: ... TOLUENE\nSMD-CDS solvent descriptors:\nORBITAL ENERGIES');
assert.equal(readCalculation(smd).analysis.settings.medium,'SMD');
assert.equal(readCalculation(smd).analysis.settings.solvent,'toluene');
assert.equal(readCalculation(smd.replace('... TOLUENE','... WATER')).analysis.settings.medium,'unknown');
assert.equal(readCalculation(smd.replace('SMD-CDS','Unknown')).analysis.settings.medium,'unknown');
const vib=orca.replace('****ORCA',['VIBRATIONAL FREQUENCIES','Irrep',
  ...[0,0,0,0,0,0,-35.23,1300,3020].map((v,i)=>i+': '+v+' cm**-1  '+(i+1)+'-Bu'),'NORMAL MODES','****ORCA'].join('\n'));
assert.deepEqual(vibrationSummary(readCalculation(vib)),{projected:6,complete:true,imaginary:1,minimum:-35.23});
assert.equal(readCalculation(vib.replace(' 7-Bu',' 7-Bu unexpected')).analysis.modes,undefined);
assert.equal(readCalculation(vib.replace('\nIrrep\n','\n')).analysis.modes,undefined);
const unsorted=es=>orca.replace(orcaTable([2,2,2,2,1]).join('\n'),orcaTable([2,2,2,2,1],[-20,-7,-4,-.7,-.4,...es]).join('\n'));
assert.deepEqual(readCalculation(unsorted([.08,.15,.14])).frontiers,ro.frontiers);
assert.throws(()=>readCalculation(unsorted([.08,.15,.05])));
assert.deepEqual(readCalculation(unsorted([.08,.15,.14]).replace(' Irrep','').replace(/ \d+-Ag/g,'')).frontiers,ro.frontiers);
assert.throws(()=>readCalculation(unsorted([.08,.15,.14]).replace('ROHF','RHF').replace('4 1 -','4 2 -')
  .replace('Charge .... 1','Charge .... 0').replace('Mult .... 2','Mult .... 1').replace('NEL .... 9','NEL .... 10')));
assert.equal(readEnergyLog(orca).somo.length,1);
for(const bad of [orca.replace('1-Ag','x y'),orca.replace('1-Ag','0'),orca.replace('4 1 -','4 1.5 -'),
  orca.replace('1-Ag',''),orca.replace('NEL .... 9','NEL .... 10'),orca.replace('ROHF','HF'),
  orca.replace('Mult .... 2','Mult .... 4')])assert.throws(()=>readCalculation(bad));
const unrestricted=orca.replace('ROHF','UHF').replace(orcaTable([2,2,2,2,1]).join('\n'),[
  'SPIN UP ORBITALS',...orcaTable([1,1,1,1,1]),'SPIN DOWN ORBITALS',...orcaTable([1,1,1,1])].join('\n'));
assert.equal(readCalculation(unrestricted).analysis.wave,'U');
assert.deepEqual(readEnergyLog(unrestricted.replace(/CARTESIAN[\s\S]*?(?=Total Charge)/,'')).spins.map(v=>v.spin),['α','β']);
const old={...r};delete old.assignment;delete old.analysis;
assert.deepEqual(calculationRecord(old),old);
const book={ids:[1],code:'W1',stamp:'A',locked:false,caption:0,name:'',batches:[],optical:[],spectra:[]};
appendCalculation(book,r);appendCalculation(book,a);
assert.deepEqual(readNotebook([book]),[book]);
const obj={format:'StructureStudio',atoms:[],bonds:[],texts:[],arrows:[],notebook:[book]};
const env=protectedDrawing(obj);
assert.ok(env.requires.includes('calculationDetails'));
const previousSource=process.env.OPENDRAW_TEST_QC_PREVIOUS;
const previous=previousSource&&await import(pathToFileURL(path.join(previousSource,'frontend/dist/js/native-file.js')).href);
if(previous){
  assert.throws(()=>previous.openEnvelope(env));
  assert.doesNotThrow(()=>previous.openEnvelope(protectedDrawing({...obj,notebook:[{...book,calculations:[old]}]})));
}
assert.throws(()=>openEnvelope({...env,requires:env.requires.filter(v=>v!=='calculationDetails')}));
assert.throws(()=>verifyReadback(env,{toJSON:()=>({...obj,notebook:[{...book,calculations:[old,a]}]})}));
assert.throws(()=>readCalculations([r],{records:0,centres:0,properties:400000}));
for(const extra of [{energy:Infinity},{energyLine:0},{geometryLine:1e9},{settings:{...r.analysis.settings,method:'HF\nrun'}},
  {thermal:{g:[1,NaN]}},{modes:Array(10).fill([1,1])},{unexpected:'x'},{transitions:[[1,2,'other',1,2,1,1]]}]){
  assert.throws(()=>calculationRecord({...r,analysis:{...r.analysis,...extra}}));
}
let n=0;
for(const ext of ['gjf','inp'])for(const task of ['sp','opt','freq','optfreq'])for(const method of ['HF','B3LYP','PBE0','M06-2X',ext==='gjf'?'wB97X-D':'r2SCAN-3c'])
  for(const solvent of ['','water','toluene','thf','acetonitrile','chcl3','dmso']){
    const dispersion=['PBE0','B3LYP'].includes(method)?'D3BJ':'';
    const text=exportDeck(r.centres,{ext,task,method,solvent,dispersion,nproc:4,memoryMB:2048,charge:0,multiplicity:1});
    assert.ok(text.includes(ext==='gjf'?'%Mem=2048MB':'%maxcore 2048'));
    if(solvent)assert.ok(text.includes(ext==='gjf'?'SCRF=(SMD,Solvent=':'CPCM('));
    if(task.includes('freq'))assert.match(text,/Freq/);
    if(method==='r2SCAN-3c')assert.doesNotMatch(text,/def2|D3BJ/i);
    n++;
  }
assert.equal(n,280);
let vertical=0;
for(const ext of ['gjf','inp'])for(const task of ['td','tda'])for(const method of ['B3LYP','PBE0'])
  for(const basis of ['def2-SVP','def2-TZVP'])for(const states of [1,10,100]){
    const opts={ext,task,states,method,basis,charge:0,multiplicity:1};
    const text=exportDeck(r.centres,opts);
    if(ext==='gjf')assert.ok(text.includes(task.toUpperCase()+'=(Singlets,NStates='+states+')'));
    else assert.ok(text.includes('%tddft\n  nroots '+states+'\n  tda '+(task==='tda')+'\n  triplets false\nend'));
    assert.doesNotMatch(text,/Opt|Freq|SCRF|CPCM|D3BJ/i);
    for(const bad of [{states:0},{states:101},{states:.5},{states:'10'},{states:NaN},{task:'sp'},{multiplicity:3},{method:'HF'},
      {method:'r2SCAN-3c',basis:''},{solvent:'water'},{dispersion:'D3BJ'}])assert.throws(()=>exportDeck(r.centres,{...opts,...bad}));
    vertical++;
  }
assert.equal(vertical,48);
for(const bad of [{method:'wB97X-D',dispersion:'D3BJ'},{method:'r2SCAN-3c',basis:'def2-SVP',ext:'inp'},
  {method:'wB97X-D',ext:'inp'},{method:'HF',dispersion:'D3BJ'},{solvent:'water\n! Opt'},{task:'__proto__'},
  {memoryMB:'5'},{memoryMB:0},{nproc:1.1},{nproc:1,ext:'inp'},{method:'constructor'},{route:'custom'}])
  assert.throws(()=>exportDeck(r.centres,{ext:'gjf',multiplicity:1,charge:0,...bad}));
const candidate=xyzText(r.centres,true);
assert.match(candidate,/Unassigned candidate geometry/);assert.deepEqual(readXyz(candidate),r.centres);
for(const ext of ['gjf','inp'])assert.match(exportDeck(r.centres,{ext,charge:0,multiplicity:1,candidate:true}),/Unassigned candidate geometry/);
console.log('Archive evidence: spin, RO/U, jobs, source lines, vibrational and thermochemical comparisons, 280 ground-state and 48 TD/TDA deck recipes, protected round trips passed.');

const publicDir=process.env.OPENDRAW_TEST_QC_PUBLIC;
if(publicDir){
  const hashes={
    '1177.out':'9a01415c72f49a07131492f11ba69bddd83241ced9eae2333de3dbc5b5aaab0c',
    '1509.out':'12873a94bf34d6fbd7eb975876f0d95ba9a396ba26cadf355d05e2ee627198d8',
    'Benzene_opt_etsyms.log':'0cc81388f21704531ea5ecb4606ee831866946ee1c1b7e56708a9a5f6538d383',
    'BSL_opt_freq_DFT.out':'369c9199fc32c4209477932e04e68b6a480b2245cd7cd6e5ce2c2c4189482355',
    'commercial_version.out':'ca194174631acf700a1f1667915a608f99d41f30bb7e1e9d653a127327f20a7e',
    'dvb_sp_un.out':'ac642e2baa15926471242b57bd3118c2b6c81d6148dba4e0fca8c68a3df0fcdd',
    'hydrogen_fluoride_numfreq.out':'e3569ee690d0c2e16a31212400bc4bc2409ab6cef8387b67413d0b369a61fc97',
    'water_cation_nbo_opt.out':'660375668f311f1995ab8efdc520af95018c6ee85a5858bfecdb02c3e72031bb',
    'water_neutral_nbo_opt_freq.out':'9493d24655fb261a2c945d292ad517567f3024996594a25f678199df74017519'
  };
  const corpus={};
  for(const [name,digest] of Object.entries(hashes)){
    const raw=fs.readFileSync(path.join(publicDir,name));assert.equal(hash(raw),digest,name);
    corpus[name]=raw.toString('utf8');
  }
  const get=name=>readCalculation(corpus[name],hashes[name]);
  const d=get('dvb_sp_un.out');
  assert.deepEqual(d.frontiers,[[35,-9.9603,-4.7292],[34,-10.4751,-8.0732]]);
  assert.equal(d.analysis.levelLine,1534);
  assert.throws(()=>readCalculation(corpus['dvb_sp_un.out'].replace('1-Bu','1-??')));
  for(const [name,frequency,line,min] of [['BSL_opt_freq_DFT.out',33,4513,129.5512],['water_neutral_nbo_opt_freq.out',3,1197,2169.7613]]){
    const c=get(name),s=c.analysis;
    assert.equal(c.geometry,'opt');assert.equal(s.energyLine,line);assert.equal(s.job,2);
    assert.equal(s.modes.length,frequency);assert.equal(vibrationSummary(c).minimum,min);assert.equal(s.thermal.temperature[1],298.15);
    const lines=corpus[name].split(/\r?\n/);
    assert.ok(lines[s.energyLine-1].includes(String(s.energy)));
    assert.equal(s.settings.medium,'unknown');
    assert.equal(s.settings.checked,undefined);
    for(let i=s.levelLine-1;/^\s*(Alpha|Beta)\s+(?:occ|virt)\.\s+eigenvalues/.test(lines[i]);i++)
      assert.throws(()=>readCalculation(lines.slice(0,i).concat(lines.slice(i+1)).join('\n')),name+' missing orbital line '+(i+1));
  }
  const benz=get('Benzene_opt_etsyms.log').analysis;
  assert.equal(benz.energyKind,'excited');assert.equal(benz.root,1);assert.equal(benz.transitions.length,10);
  assert.equal(benz.settings.response.type,'TDA');assert.equal(benz.settings.response.states,10);
  assert.deepEqual(benz.transitions[2],[5077,3,'singlet',7.421,167.1,1.087369886,5326]);
  assert.equal(benz.dipoles.length,2);
  const hf=get('hydrogen_fluoride_numfreq.out');
  assert.equal(hf.geometry,'final');assert.equal(hf.analysis.thermal.g[1],-98.57847396);
  assert.deepEqual(vibrationSummary(hf),{complete:true,imaginary:0,projected:5,minimum:4473.96});
  assert.ok(hf.analysis.warnings.includes('entropy'));
  assert.equal(get('water_cation_nbo_opt.out').frontiers.length,2);
  assert.equal(readEnergyLog(corpus['1509.out']).homo,10.1915);assert.throws(()=>get('1509.out'));
  assert.equal(readLogCoordinates(corpus['commercial_version.out']).centres[0][0],'He');
  for(const method of [readCalculation,readEnergyLog]){
    assert.throws(()=>method(corpus['1177.out']));assert.throws(()=>method(corpus['commercial_version.out']));
  }
  console.log('Public outputs: nine hash-matched logs, six full, one levels-only, one coordinates-only and one rejected unconverged job passed.');
}
const localDir=process.env.OPENDRAW_TEST_QC_LOCAL;
if(localDir){
  const names=['amine','arsine','benzene','dioxygen','ethanol-opt','ethanol','germane','hydroxyl','iodochloro','methyl',
    'methylene','ndi','pboron','selenide','stannane','telluride','thio','water-opt'];
  for(const name of names){
    const {model,result}=JSON.parse(fs.readFileSync(path.join(localDir,name+'.json')));
    const data=computedData(model,0,result);
    const make=()=>localCalculation(data);
    if(name==='hydroxyl'){assert.ok(result.fractional);assert.throws(make);continue;}
    const item=make(),t=target(model.smiles);
    matchCoordinates(t,item);
    if(result.unpaired)assert.throws(()=>assignedCalculation(t,item));
    const checked=calculationRecord(assignedCalculation(t,item,true));
    assert.equal(checked.multiplicity,(result.unpaired??0)+1);assert.equal(checked.frontiers.length,1);
    if(result.optimized){
      assert.equal(checked.geometry,'GFN2-xTB');
      assert.deepEqual(checked.local.initialXYZ,model.conformers[0].xyz);
      assert.deepEqual(checked.centres.map(p=>p.slice(1)),result.xyz);
      assert.match(calculationTable(checked),/Initial X/);
      assert.throws(()=>localCalculation({...data,initial:result.xyz}));
      assert.throws(()=>calculationRecord({...checked,local:{...checked.local,initialXYZ:[[0,0,0]]}}));
    }else assert.throws(()=>calculationRecord({...checked,local:{...checked.local,initialXYZ:model.conformers[0].xyz}}));
    assert.match(calculationTable(checked),/Partial charge/);
    if(result.unpaired)assert.match(calculationTable(checked),/SOMO/);
    for(const bad of [{unpaired:6},{temperature:-1},{charges:[]},{levels:[]},{occupation:[2,1,0]},{dipoleAU:[99,99,99]}])
      assert.throws(()=>calculationRecord({...checked,local:{...checked.local,...bad}}));
  }
  console.log('xTB records: 17 actual results including heavy main-group systems, optimization and open shells; one fractional case excluded.');
  // Coordinates and energies really come from these jobs. The minimal
  // canvas fixture supplies an element and a charge for each input atom.
  for(const [name,smiles] of [['oxygen','[O][O]'],['methyl','[CH3]'],['hydroxyl','[OH]'],['mercapto','[SH]']]){
    const {job,result}=JSON.parse(fs.readFileSync(path.join(localDir,'field-'+name+'.json')));
    const model={method:'XYZ',atoms:job.atoms.map(a=>[a.el,0,0]),conformers:[{xyz:job.atoms.map(a=>a.xyz)}]};
    const data=computedData(model,0,result,job),t=target(smiles);
    if(name==='hydroxyl'||name==='mercapto'){
      assert.ok(result.beta.fractional && !result.fractional);
      assert.throws(()=>localCalculation(data));
      assert.throws(()=>localCalculation({...data,full:{...result,beta:{...result.beta,fractional:false}}}));
      continue;
    }
    const item=localCalculation(data);
    assert.equal(item.frontiers.length,2);
    assert.equal(item.frontiers[0][0]-item.frontiers[1][0],job.unpaired);
    assert.throws(()=>assignedCalculation(t,item));
    assert.throws(()=>readCalculations([item],{records:0,centres:0}));
    assert.throws(()=>localCalculation({...data,model:{...model,imported:true}}));
    const checked=calculationRecord(assignedCalculation(t,item,true));
    assert.equal(checked.assignment.declaredMultiplicity,job.unpaired+1);
    assert.equal(checked.local.beta.levels[result.beta.homo],checked.frontiers[1][1]);
    assert.deepEqual(localCalculation({...data,result:channelData(result,'β')}),item);
    const qbook={...book,calculations:[checked]};
    const e=protectedDrawing({...obj,notebook:[qbook]});
    assert.ok(e.requires.includes('calculationDetails'));
    assert.deepEqual(readNotebook(openEnvelope(JSON.parse(JSON.stringify(e))).notebook),JSON.parse(JSON.stringify([qbook])));
    if(previous)assert.throws(()=>previous.openEnvelope(e));
    const table=calculationTable(checked);
    assert.match(table,/α MO/);assert.match(table,/β MO/);assert.doesNotMatch(table,/SOMO/);
    assert.deepEqual(computedLevels({rec:qbook}).map(x=>x.spin),['α','β']);
    for(const patch of [{beta:null},{beta:{...item.local.beta,occupation:item.local.occupation}},
      {beta:{...item.local.beta,levels:item.local.levels}},{engineDigest:'f'.repeat(64)},{temperature:42}]){
      assert.throws(()=>calculationRecord({...checked,local:{...checked.local,...patch}}));
    }
    for(const patch of [{solvent:'water'},{engine:'GFN2-xTB 6.8.0'},{frontiers:[item.frontiers[0]]},
      {geometry:'GFN2-xTB'},{centres:item.centres.map((p,i)=>i?p:['Fe',...p.slice(1)])}])
      assert.throws(()=>calculationRecord({...checked,...patch}));
  }
  console.log('Spin-polarized jobs: methyl and oxygen alpha/beta archives, hydroxyl and mercapto fractional beta exclusions passed.');
}
