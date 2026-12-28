// No QC program or network. Optional pinned inputs are read, hashed and
// checked in memory. None of the derivatives is an ab initio calculation.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {readCalculation,readEnergyLog,readLogCoordinates,readIndependentLog} from '../frontend/dist/js/calculation-log.js';
import {calculationTarget,assignedCalculation,matchCoordinates} from '../frontend/dist/js/calculation-match.js';
import {calculationRecord} from '../frontend/dist/js/calculation-data.js';
import {appendCalculation} from '../frontend/dist/js/calculation-records.js';
import {relativeEnergies,hartreeKcal} from '../frontend/dist/js/calculation-evidence.js';
import {calculationTable} from '../frontend/dist/js/calculation-report.js';
import {orcaBalance,checkedOrcaBalance} from '../frontend/dist/js/calculation-thermal.js';

await createRuntime();
const sha=b=>createHash('sha256').update(b).digest('hex');
const target=smiles=>calculationTarget({smiles});
const parse=(t,text)=>assignedCalculation(t,readCalculation(text,sha(text)));
let blocked=0,variants=0;
function rejectsMass(text,label){
  for(const read of [readCalculation,readLogCoordinates,readEnergyLog])
    assert.throws(()=>read(text,sha(text)),e=>e.massIssue===true&&e.line>0,label+' '+read.name);
  blocked++;
}
function onlyPreview(t,text,expected){
  for(const coordinatesOnly of [false,true]){
    const r=readIndependentLog(text,sha(text),coordinatesOnly);
    assert.deepEqual(r.massReview.isotopes,expected);
    assert.deepEqual(r.frontiers,[]);assert.equal(r.analysis,undefined);
    assert.throws(()=>matchCoordinates(t,r));
    assert.throws(()=>assignedCalculation(t,r,true));
    assert.throws(()=>calculationRecord(r));
    assert.throws(()=>appendCalculation({},r));
    assert.equal(relativeEnergies(r,r),null);
    for(const csv of [false,true])assert.throws(()=>calculationTable(r,{csv,independent:true}));
  }
}
function legacyCheck(t,r){
  const legacy=structuredClone(r);
  delete legacy.analysis.mass;delete legacy.analysis.protocol;
  assert.deepEqual(calculationRecord(legacy),legacy);
  assert.throws(()=>assignedCalculation(t,legacy,true));
  assert.equal(relativeEnergies(legacy,r),null);
  assert.equal(relativeEnergies(r,legacy),null);
  assert.match(calculationTable(legacy,{reference:r}),/Legacy record: atomic masses not checked/);
  assert.doesNotMatch(calculationTable(legacy,{reference:r,csv:true}),/[EG] - [EG]_ref/);
}

const weights=[' Isotopes and Nuclear Properties:',' Atom 1 2 3',' IAtWgt= 16 1 1',
  ' AtmWgt= 15.9949146 1.0078250 1.0078250',' NucSpn= 0 1 1'].join('\n');
const water=['Gaussian 16, Revision A.03,','#P HF/STO-3G Opt Freq SCF=Tight','------',' Charge = 0 Multiplicity = 1',
  ' O 0 0 0',' H 0.964 0 0',' H -0.24 0.92 0','',weights,
  ' Standard orientation:','----------',' Center Atomic Atomic Coordinates (Angstroms)',' Number Number Type X Y Z','----------',
  ' 1 8 0 0 0 0',' 2 1 0 0.964 0 0',' 3 1 0 -0.24 0.92 0','----------',
  ' Standard basis: STO-3G (5D, 7F)',' 5 alpha electrons 5 beta electrons',' NBasis= 7 RedAO= T',
  ' SCF Done:  E(RHF) = -74.9 A.U.',' Optimization completed.',
  ' Alpha occ. eigenvalues -- -20.10000 -6.50000 -3.00000 -0.65000 -0.50000',
  ' Alpha virt. eigenvalues -- 0.10000 0.20000','Normal termination of Gaussian 16'].join('\n');
const w=target('O'),r=parse(w,water);
assert.equal(r.analysis.mass.kind,'principal');
assert.deepEqual(r.analysis.mass.rows,[[12,15.9949146],[12,1.007825],[12,1.007825]]);
assert.deepEqual(r.analysis.mass,readLogCoordinates(water).mass);
assert.deepEqual(relativeEnergies(r,r),{energy:0});
assert.equal(parse(w,water.replace(weights,'')).analysis.mass.kind,'unreported');
assert.deepEqual(readEnergyLog(water.replace(weights,' D   1 1.00 0.0000000000')),readEnergyLog(water));
assert.equal(readEnergyLog(water.replace('------','------\n OpenDraw - Unassigned candidate geometry')).candidate,true);
assert.match(calculationTable(r),/Mass \(u\)\tSource line/);
legacyCheck(w,r);
for(const [i,idx,values] of [[1,'16 2 1','2.0141018 1.0078250'],[2,'16 1 2','1.0078250 2.0141018']]){
  // The two labelled sites have the same total mass.
  const isotope=water.replace('16 1 1',idx).replace('1.0078250 1.0078250',values);
  rejectsMass(isotope,'labelled water');
  onlyPreview(w,isotope,[0,+(i===1)*2,+(i===2)*2]);
  assert.equal(parse(w,isotope+'\n'+water).analysis.mass.kind,'principal');
  rejectsMass(water+'\n'+isotope,'last independent job');
  rejectsMass(isotope+'\n Link1: Proceeding to internal job step number 2.\n'+water,'inherited isotope');
  rejectsMass(isotope+'\n\n\n\n\n\n Link1: Proceeding to internal job step number 2.\n'+water.replace(weights,''),'delayed continuation');
}
const continued=water+'\n Link1: Proceeding to internal job step number 2.\n'+water.replace(weights,'');
assert.deepEqual(readEnergyLog(continued),readEnergyLog(water));
const labelled=water.replace('16 1 1','18 2 2').replace('15.9949146 1.0078250 1.0078250','17.9991596 2.0141018 2.0141018');
rejectsMass(labelled,'all sites labelled');onlyPreview(w,labelled,[18,2,2]);
onlyPreview(w,water.replace(' O 0 0',' O(Iso=16) 0 0'),[16,0,0]);
assert.throws(()=>readIndependentLog(water.replace(' O 0 0',' O(Iso=18) 0 0')));
// Atom order can change, but each table must describe its own geometry.
const reordered=water.replace(' 1 8 0 0 0 0\n 2 1 0 0.964 0 0',' 1 1 0 0.964 0 0\n 2 8 0 0 0 0');
rejectsMass(reordered,'stale atom order');
const matched=reordered.replace('16 1 1','1 16 1').replace('15.9949146 1.0078250','1.0078250 15.9949146');
assert.deepEqual(parse(w,matched).analysis.mass.rows.map(([,m])=>m),[1.007825,15.9949146,1.007825]);
for(const [label,from,to] of [
  ['specified principal',' O 0 0',' O(Iso=16) 0 0'],['deuterium',' H 0.964',' D 0.964'],
  ['read masses','Opt Freq','Opt Freq=ReadIsotopes'],['integer only','16 1 1','16 2 1'],
  ['missing integer',' IAtWgt= 16 1 1',''],['mass missing',' AtmWgt=',' Deleted='],
  ['missing block',weights,' Isotopes and Nuclear Properties:'],['orphan marker',weights,' NucSpn= 0 1 1'],
  ['renumbered','Atom 1 2 3','Atom 1 1 3'],['fractional ID','16 1 1','16 1.1 1'],
  ['mismatched total','Normal termination',' Molecular mass: 20.0141 amu.\nNormal termination'],
  ['nondefault weight','15.9949146','16.0149146'],['explicit only',weights,' H(Iso=2)'],
  ['inconsistent reprint',weights,weights+'\n'+weights.replace('15.9949146','16.0149146')]
])rejectsMass(water.replace(from,to),label);
const thermo=[' Atom 1 has atomic number 8 and mass 15.99491',' Atom 2 has atomic number 1 and mass 1.00783',
  ' Atom 3 has atomic number 1 and mass 1.00783',' Molecular mass: 18.01056 amu.'].join('\n');
const frequencies=water.replace('Normal termination',thermo+'\nNormal termination');
assert.equal(parse(w,frequencies).analysis.mass.total[1],18.01056);
rejectsMass(frequencies.replace('1 and mass 1.00783','1 and mass 2.01410'),'contradictory thermal row');
rejectsMass(frequencies.replace('Atom 3 has','Atom 4 has'),'thermal row identity');
rejectsMass(frequencies.replace('8 and mass','7 and mass'),'atomic number');
const withoutWeights=frequencies.replace(weights,'');
assert.equal(parse(w,withoutWeights).analysis.mass.rows[0][1],15.99491);
const tampered=structuredClone(r);tampered.analysis.mass.rows[0][1]=18;
assert.throws(()=>calculationRecord(tampered));assert.equal(relativeEnergies(tampered,r),null);
console.log('Gaussian mass checks passed. Three ordinary routes blocked for '+blocked+' synthetic isotope, conflicting or incomplete inputs. Independent review, job scope and legacy restrictions checked.');

// Arithmetic fixture, intentionally independent of optional public logs.
// Generate totals from their physical definitions, then round in the text.
// No claim about a computed molecule, minimum, or point-group assignment.
function balanceFixture(linear){
  const rows=[],row=text=>rows.push(text);
  const p={projected:linear?5:6},t={},a={thermal:t,modes:[],energy:-25};
  const kelvin=298.15,kt=kelvin*(1.380649e-23/4.359744722206e-18);
  const nu=linear?[800]:[700,1400,1600],freq=nu.map(x=>x/219474.63136314);
  const total=xs=>xs.reduce((x,y)=>x+y,0);
  const zpe=.5*total(freq),v=freq.map(x=>x/Math.expm1(x/kt)),vib=total(v);
  const rotation=(linear?1:1.5)*kt,translation=1.5*kt,heat=vib+rotation+translation;
  const u=a.energy+zpe+heat,h=u+kt,ts=.001+.007+.02,g=h-ts;
  const term=(name,x,key)=>{
    const v=x.toFixed(8),n=row(name+' ... '+v+' Eh');
    if(key)t[key]=[n,+v];
  };
  for(const x of [...Array(p.projected).fill(0),...nu])a.modes.push([row(x.toFixed(2)+' cm**-1'),x]);
  row('The first frequency considered to be a vibration is '+p.projected);
  row('The total number of vibrations considered is '+nu.length);
  const header=row('THERMOCHEMISTRY AT 298.15K');
  t.temperature=[row('Temperature ... 298.15 K'),kelvin];
  p.cutoff=[row('Cut-Off Frequency ... 1.00 cm^-1'),1];
  nu.forEach((x,i)=>row('freq. '+x.toFixed(2)+' E(vib) ... '+(v[i]*hartreeKcal).toFixed(2)));
  term('Electronic energy',a.energy,'electronic');term('Zero point energy',zpe,'zpe');
  term('Thermal vibrational correction',vib);term('Thermal rotational correction',rotation);
  term('Thermal translational correction',translation);term('Total thermal energy',u,'u');
  term('Total thermal correction',heat);term('Non-thermal (ZPE) correction',zpe);
  term('Total correction',zpe+heat,'dU');term('Total thermal energy',u);
  term('Thermal Enthalpy correction',kt);term('Total Enthalpy',h,'h');
  row('Point Group: '+(linear?'Cinfv, Symmetry Number: 1':'C2v, Symmetry Number: 2'));
  p.reference=[row('using a reference frequency of 100.0 cm-1'),100];
  term('Electronic entropy',0);term('Vibrational entropy',.001);
  term('Rotational entropy',.007);term('Translational entropy',.02);
  term('Final entropy term',ts);
  row('| sn= 1 | S(rot)= 0.00765446 Eh |');
  row('| sn= 2 | S(rot)= 0.00700000 Eh |');
  row('| Cinfv | S(rot)= 0.00700000 Eh |');
  term('Total Enthalpy',h);term('Total entropy correction',-ts);
  term('Final Gibbs free energy',g,'g');term('G-E(el)',g-a.energy,'dG');
  a.lastLine=rows.length;
  const good=orcaBalance(rows,rows.length,a,p,header);
  assert.ok(good);assert.equal(good.symmetry[2],linear?1:2);assert.equal(good.vibrations.length,nu.length);
  assert.deepEqual(checkedOrcaBalance(a,p,structuredClone(good)),good);
  for(const key of Object.keys(good)){
    const bad=structuredClone(good);delete bad[key];assert.equal(checkedOrcaBalance(a,p,bad),null,key);
  }
  const altered=structuredClone(a);
  altered.thermal.g[1]+=.001;altered.thermal.dG[1]+=.001;
  assert.equal(checkedOrcaBalance(altered,p,good),null);
  const changed=rows.slice();changed[good.first[0]-1]='The first frequency considered to be a vibration is 7';
  assert.equal(orcaBalance(changed,changed.length,a,p,header),null);
}
balanceFixture(false);balanceFixture(true);
console.log('Synthetic ORCA balance checked for linear and nonlinear tables, selected symmetry rows, missing evidence and inconsistent totals.');

const dir=process.env.OPENDRAW_TEST_QC_CORPUS;
if(!dir){console.log('Set OPENDRAW_TEST_QC_CORPUS to add four pinned logs and in-memory ORCA derivatives.');process.exit(0);}
const manifest=JSON.parse(readFileSync(new URL('./calculation-public-samples.json',import.meta.url),'utf8'));
function original(id){
  const bytes=readFileSync(join(dir,id+'.log')),source=manifest.find(s=>s.id===id);
  assert.equal(bytes.length,source.bytes);assert.equal(sha(bytes),source.sha256);
  return bytes.toString('utf8');
}
for(const id of ['b011','b038']){
  const text=original(id),t=target('C=Cc1ccc(C=C)cc1');
  rejectsMass(text,id);
  onlyPreview(t,text,[13,13,13,13,13,13,0,0,0,0,13,13,0,0,13,13,0,0,0,0]);
  const noIso=text.replaceAll('(Iso=13)','');
  assert.notEqual(noIso,text);rejectsMass(noIso,id+' integer/mass only');
  const noRows=text.replace(/^ *(?:IAtWgt|AtmWgt)=.*$/gmi,'');
  assert.notEqual(noRows,text);rejectsMass(noRows,id+' absent weight pairs');
}
function changedLine(rows,at,to){
  const copy=rows.slice();copy[at-1]=to;return copy.join('\n');
}
function shifted(rows,a){
  // Arithmetic control only. Shift all printed totals, not corrections.
  // ORCA prints enthalpy twice. Shift its matching reprint as well.
  rows=rows.slice();
  const p=a.scf,v=p.total[1]+.001;
  rows[p.integrated[0]-1]='Total energy after final integration : '+v.toFixed(9)+' Eh';
  rows[p.total[0]-1]='Total Energy : '+v.toFixed(14)+' Eh '+(v*27.2113834).toFixed(5)+' eV';
  const totals=[a.energy,...['electronic','u','h','g'].map(k=>a.thermal[k][1])];
  return rows.map((line,i)=>i+1<a.energyLine?line:line.replace(/-\d+\.\d+/g,
    s=>totals.includes(Number(s))?(Number(s)+.001).toFixed(s.split('.')[1].length):s)).join('\n');
}
const actual=[];
for(const [id,smiles,scale,total,reference] of [['s014','[CH3]',4551,4630,4706],['s015','CC=C',5935,6158,6248]]){
  const text=original(id),lines=text.split('\n'),t=target(smiles),r=parse(t,text),a=r.analysis;
  actual.push(r);
  assert.equal(a.settings.checked,true);assert.equal(a.mass.kind,'average');assert.ok(a.mass.aligned);
  for(const [issue,changed] of [
    ['basis',text.replace('basis: 6-31+G*','basis: def2-SVP')],
    ['state',text.replace(/\* xyz 0 (1|2)\s*\n/,'* xyz +1 3\n')]
  ]){
    assert.notEqual(changed,text);
    const preview=readCalculation(changed,sha(changed));
    if(issue==='state')assert.throws(()=>assignedCalculation(t,preview));
    const bad=assignedCalculation(t,preview,issue==='state'),check=calculationRecord(JSON.parse(JSON.stringify(bad)));
    assert.equal(check.analysis.sourceReview[issue][0],issue==='basis'?193:id==='s014'?230:226);
    assert.equal(check.analysis.settings.checked,undefined);
    assert.ok(check.analysis.warnings.includes(issue));
    assert.equal(relativeEnergies(check,r),null);assert.equal(relativeEnergies(r,check),null);
    assert.doesNotMatch(calculationTable(check,{reference:r,csv:true}),/[EG] - [EG]_ref/);
  }
  assert.equal(a.mass.total[0],total);
  const {balance:b,...protocol}=a.protocol;
  assert.deepEqual(protocol,{scale:[scale,1],cutoff:[total+2,1],reference:[reference,100],quasiLine:total+1,projected:6});
  assert.ok(b,id+' consistent printed QRRHO totals and vibrational interval');
  assert.deepEqual(b.first,[total-10,6]);
  assert.deepEqual(b.count,[total-9,3*r.centres.length-6]);
  assert.deepEqual(b.symmetry,[reference-4,'C1',1]);
  assert.deepEqual(b.vibrations.map(v=>v[1]),a.modes.slice(6).map(v=>v[1]));
  assert.equal(b.ts[1],-b.minusTS[1]);
  for(const [key,pair] of Object.entries(b)){
    if(key==='vibrations')continue;
    assert.ok(lines[pair[0]-1].includes(String(pair[1])),key);
  }
  assert.deepEqual(calculationRecord(JSON.parse(JSON.stringify(r))),r);
  legacyCheck(t,r);
  const legacy=structuredClone(r);
  delete legacy.analysis.protocol.balance;
  assert.deepEqual(calculationRecord(legacy),legacy);
  assert.deepEqual(relativeEnergies(legacy,r),{energy:0});
  assert.deepEqual(relativeEnergies(r,legacy),{energy:0});
  const plus=parse(t,shifted(lines,a));
  const atomic={};appendCalculation(atomic,r);appendCalculation(atomic,plus);
  assert.equal(atomic.calculations.length,2);
  for(const [x,y,sign] of [[plus,r,1],[r,plus,-1]]){
    const d=relativeEnergies(x,y);
    for(const key of ['energy','gibbs'])assert.ok(Math.abs(d[key]-sign*.001*hartreeKcal)<1e-8,key);
    for(const csv of [false,true]){
      const exportText=calculationTable(x,{csv,reference:y});
      for(const label of ['G - G_ref','Frequency scale (applied)','QRRHO reference (cm^-1)','Mass (u)',
        'Vibrations considered','Rotational symmetry number','T*S (Eh)','H - U (Eh)'])assert.ok(exportText.includes(label),label);
    }
  }
  const n=r.centres.filter(p=>p[0]==='C').length;
  const mass=text.replaceAll('12.011','13.003').replace(/(Total Mass\s*\.\.\.\s*)(\d+\.\d+)/g,
    (_,prefix,total)=>prefix+(Number(total)+n*.992).toFixed(2));
  rejectsMass(mass,id+' mass and adjusted total');
  onlyPreview(t,mass,r.centres.map(()=>0));
  rejectsMass(changedLine(lines,total,'Total Mass ... 99.99 amu'),id+' conflicting total');
  rejectsMass(changedLine(lines,a.mass.rows[0][0],''),id+' missing centre');
  rejectsMass(text.replace(/NO\s+LB\s+ZA\s+FRAG\s+MASS/,'NO LB ZA FRAG'),id+' missing heading');
  rejectsMass(text.replace(/(\|\s*\d+>)/,'$1 ! Mass2016'),id+' alternate masses');
  rejectsMass(text.replace(/(\|\s*\d+>)/,'$1 C 0 0 0 M=13'),id+' mass override');
  const replaceRow=([line],pattern,to)=>changedLine(lines,line,lines[line-1].replace(pattern,to));
  const raise=([line])=>changedLine(lines,line,lines[line-1].replace(/[+-]?\d+\.\d+(?=\s+Eh\b)/,
    x=>(Number(x)+.001).toFixed(8)));
  const conflicts={
    first:replaceRow(b.first,/is\s+\d+/,'is 5'),count:replaceRow(b.count,/is\s+\d+/,'is 5'),
    extraCount:changedLine(lines,b.count[0],lines[b.count[0]-1]+'\n'+lines[b.count[0]-1]),
    missingFirst:changedLine(lines,b.first[0],''),missingMode:changedLine(lines,b.vibrations[0][0],''),
    otherFrequency:replaceRow(b.vibrations[0],/\d+\.\d+/,'184.21'),
    thermalContribution:replaceRow(b.vibrations[0],/[\d.]+\s*$/,'9.50'),
    symmetry:replaceRow(b.symmetry,/C1,\s+Symmetry Number:\s*1/,'C2, Symmetry Number: 2'),
    symmetryFactor:replaceRow(b.factor,/1\.0/,'2.0'),
    missingNote:changedLine(lines,b.note[0],''),
    extraSymmetry:changedLine(lines,b.symmetry[0],lines[b.symmetry[0]-1]+'\n'+lines[b.symmetry[0]-1]),
    zpe:raise(a.thermal.zpe),changedBothG:text.replace(/(^ *(?:Final Gibbs free energy|G-E\(el\)) +\.\.\. +)([-\d.]+) Eh/gmi,
      (_,s,n)=>s+(+n+.001).toFixed(8)+' Eh'),
    missingWork:changedLine(lines,b.work[0],''),missingH:changedLine(lines,b.hAgain[0],''),
    missingU:changedLine(lines,b.uAgain[0],''),
    mismatchedSignedTotals:text.replace(/(^ *(?:Final Gibbs free energy|G-E\(el\)) +\.\.\. +)([-\d.]+) Eh.*$/gmi,
      (_,s,n)=>s+(+n+.001).toFixed(8)+' Eh')
  };
  for(const key of ['selectedRot','work','zpeAgain','vib','rot','trans','heat','rotTS','transTS','vibTS','elecTS','ts','minusTS'])
    conflicts[key]=raise(b[key]);
  const changed={
    ...conflicts,
    missingTask:changedLine(lines,a.settings.routeLine,lines[a.settings.routeLine-1].replace(/\bfreq\b/i,' ')),
    scale:text.replace(/(Scaling factor for frequencies\s*=\s*)1\.000000000/i,(_,s)=>s+'0.950000000'),
    reference:text.replace(/(reference frequency of\s*)100\.0/i,(_,s)=>s+'50.0'),
    cutoff:text.replace(/(Cut-Off Frequency\s*\.\.\.\s*)1\.00/i,(_,s)=>s+'10.00'),
    pressure:text.replace(/(Pressure\s*\.\.\.\s*)1\.00\s*atm/i,(_,s)=>s+'2.00 atm'),
    projectOff:changedLine(lines,scale-1,'ProjectTR FALSE'),missingScale:changedLine(lines,scale,''),
    noProjection:changedLine(lines,a.modes[0][0],'0: 0.25 cm**-1'),
    imaginaryMode:changedLine(lines,a.modes[6][0],'6: -34.56 cm**-1'),
    missingReference:changedLine(lines,reference,''),missingCutoff:changedLine(lines,total+2,''),
    noQRRHO:changedLine(lines,total+1,'Quasi RRHO ... False'),missingModel:changedLine(lines,total+1,''),
    badScale:changedLine(lines,scale,'Scaling factor for frequencies = 0.0 (already applied!)'),
    ambiguousCutoff:changedLine(lines,total+2,lines[total+1]+'\n'+lines[total+1]),
    badTemperature:changedLine(lines,a.thermal.temperature[0],'Temperature ... 303.15 K'),
    inconsistentG:changedLine(lines,a.thermal.g[0],'Final Gibbs free energy ... -1.12345 Eh')
  };
  for(const [field,input] of Object.entries(changed)){
    const label=id+' '+field;assert.notEqual(input,text,label);
    const alt=parse(t,input);
    assert.notEqual(alt.digest,r.digest);
    if(Object.hasOwn(conflicts,field)){
      assert.ok(alt.analysis.warnings?.includes('thermo'),label+' warning');
      assert.equal(alt.analysis.protocol?.balance,undefined,label+' evidence');
      assert.equal(alt.analysis.thermal.g[0]>0,true,label+' printed G still readable');
    }
    const d=relativeEnergies(alt,r);
    assert.deepEqual(d,{energy:0},label);
    assert.deepEqual(relativeEnergies(r,alt),{energy:0},label+' reversed');
    for(const csv of [true,false])assert.doesNotMatch(calculationTable(alt,{reference:r,csv}),/G - G_ref/,label);
    if(['scale','reference','cutoff'].includes(field))assert.notDeepEqual(alt.analysis.protocol[field],a.protocol[field],label);
    variants++;
  }
  for(const mutate of [
    a=>{a.protocol.balance.first[1]++;},a=>{a.protocol.balance.count[1]--;},
    a=>{a.protocol.balance.symmetry[1]='C2';},a=>{a.protocol.balance.symmetry[2]=3;},
    a=>{a.protocol.balance.selectedRot[1]+=.001;},a=>{a.protocol.balance.vibrations.pop();},
    a=>{a.protocol.balance.vibrations[0][1]+=.01;},a=>{a.protocol.balance.vibrations[0][0]=1;},
    a=>{delete a.protocol.balance.work;},a=>{a.protocol.balance.note.push(2);},
    a=>{a.protocol.balance.ts[1]*=-1;},a=>{a.thermal.g[1]+=.001;a.thermal.dG[1]+=.001;},
    a=>{a.protocol.balance.first[0]=a.protocol.balance.count[0];},a=>{a.protocol.balance.hAgain[1]+=.001;},
    a=>{a.protocol.balance.extra='unexpected';},a=>{a.protocol.balance=null;},
    a=>{a.protocol.scale[0]=a.energyLine;},a=>{a.protocol.cutoff[1]=-1;},a=>{a.protocol.projected=5;},
    a=>{a.protocol.quasiLine=a.protocol.reference[0];},a=>{a.mass.rows[1][1]=2.014;},
    a=>{a.mass.total[1]=99;},a=>{delete a.mass;},a=>{delete a.mass.aligned;}
  ]){
    const bad=structuredClone(r);mutate(bad.analysis);
    assert.throws(()=>calculationRecord(bad));assert.equal(relativeEnergies(bad,r)?.gibbs,undefined);
  }
  console.log(id+' verified. Genuine source lines scale/total/cutoff/reference '+[scale,total,total+2,reference].join('/')+
    '. Positive and negative 0.001 Eh shifts are synthetic. Both TSV and CSV checked.');
}
assert.equal(relativeEnergies(actual[0],actual[1]),null);
console.log('Four pinned SHA-256 matches. Three ordinary routes blocked on '+blocked+' total cases. '+variants+' thermal changes suppressed delta G without losing delta E.');
