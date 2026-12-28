// Public output files are data only. Compare against the raw-column Decimal
// calculation in check-calculation-pairs.py, not another call to this parser.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {orbitalCoordinates} from '../frontend/dist/js/orbital-session.js';
import {xyzData,xyzScaleHint,readCalculation,readLogCoordinates,readIndependentLog,readOrbitalTables,readEnergyLog} from '../frontend/dist/js/calculation-log.js';
import {calculationRecord,readCalculations,checkCalculationLimits} from '../frontend/dist/js/calculation-data.js';
import {calculationTarget,assignedCalculation} from '../frontend/dist/js/calculation-match.js';
import {comparisonText,comparisonLabel} from '../frontend/dist/js/orbital-session.js';
import {levelReviews,inputStateReview,relativeEnergies,vibrationSummary,comparisonDetails} from '../frontend/dist/js/calculation-evidence.js';
import {calculationTable} from '../frontend/dist/js/calculation-report.js';
const json=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const pairs=json('calculation-paired-samples.json'),earlier=json('calculation-public-samples.json');
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(pairs.length,4);
assert.equal(new Set(pairs.map(p=>p.sha256)).size,4);
for(const [i,p] of pairs.entries()){
  assert.ok(!earlier.some(q=>q.sha256===p.sha256));
  assert.equal(p.file,'pair-'+i+'.out');
  assert.match(p.url,/^https:\/\/github\.com\/(?:patonlab\/Kinisot|miroi\/open-collection)\/blob\/[a-f0-9]{40}\//);
  assert.match(p.sha256,/^[a-f0-9]{64}$/);
  assert.ok(p.bytes>0&&p.bytes<1e6);
}
// A chemical symbol in the comment and the units of the coordinates are
// different declarations. Keep both input routes in sync.
const xyz=title=>'5\n'+title+'\nAu 0 0 0\nCl 2.3 0 0\nCl -2.3 0 0\nCl 0 2.3 0\nCl 0 -2.3 0\n';
const gold=xyzData(xyz('gold complex | Angstrom'));
for(const s of ['Au complex | Angstrom','Au complex · coordinates in Å','Au(III) chlorocomplex, Angstrom',
  '[AuCl4]- | Angstrom','Au cluster | Å','Au(I) ligand, Ångström',
  'Au complex | Å | excitation 520 nm','5 pm | PM6 | Å','absorption (510 nm), Å','7PM | Angstrom',
  'Geometry in Å | collected at 2:30 pm','PM7 model · Å','坐标单位是 Å PM6 计算','坐标单位是 Å 峰值 405 nm','XYZ at 5 pm','XYZ collected using PM7','坐标单位为 Å，峰值 405 nm','Cartesian positions (Å), λ=610 nm']){
  assert.deepEqual(xyzData(xyz(s)),gold,s);
  assert.ok(orbitalCoordinates(xyz(s),'xyz'),s);
}
for(const s of ['au','AU','Au','a.u','units=a.u.','units: AU | Å','coordinates in Au (Angstrom)',
  'au complex | Å','units=Au complex | Å','Au complex','Au(III) complex | Bohr','Au complex | Å | a.u.',
  'XYZ (pm)','XYZ [nm]','Length=nm','XYZ [a0]','XYZ [a₀]','XYZ [a_0]','Length / a0',
  'XYZ [㎚]','XYZ / pm','XYZ pm','Au complex | Å | nm','Au complex | Å | (pm)','Au(III) complex | Å | XYZ [a₀]',
  '坐标单位换成了 nm','原子位置为pm','坐标都以 pm 计','座標的單位現已轉換為nm','长度统一换算至 nm','Coordinates were reported as pm','XYZ dimensions are now nm','坐标按nm给出','座標按 pm 給出','坐标用的是 pm','坐标统一为 pm','单位由 Å 改为 pm','Units (xyz): pm','坐标以 pm 表示','单位用pm','coord_unit=pm','Coordinates - pm','XYZ [µm]','Units=μm','XYZ coordinates: mm',
  'Coordinates: nm','units=pm','unit = "pm"','Cartesian coordinates, units are pm','XYZ coordinate unit is nm',
  'XYZ / “nm”','单位为pm','單位為pm','坐标单位是「pm」','XYZ (㎚)','单位为 a₀','坐标单位：皮米','座標單位為奈米','座標（原子單位）','长度＝nm','玻爾半徑',
  'in units of pm','XYZ / units of pm','以pm为单位','以「pm」作為長度單位','单位设为pm','單位設定為pm',
  'pm coordinates','已将单位切换为 pm','已將單位切換為 pm','单位转换成 nm','units switched to pm',
  'pm Cartesian coordinates','pm 坐标','nm positions','pm_xyz','XYZ | nm-coordinates | Å',
  '坐标单位设置为 nm','长度单位定为 nm','unit = {pm}','xyz (pm, periodic)','positions given in pm',
  'coordinates expressed in nm','(nm) units','coordinates in units of a₀','coordinates, unit set to “pm”',
  'Au complex | Å | units=nm','Au complex | units=pm','Au complex | angstrom | atomic units']){
  assert.throws(()=>xyzData(xyz(s)),s);
  assert.throws(()=>orbitalCoordinates(xyz(s),'xyz'),s);
}
assert.throws(()=>xyzData(xyz('Au complex | Angstrom').replace('Au 0','Ag 0')));
assert.equal(xyzData(xyz('Au complex | Å | Unassigned candidate geometry')).candidate,true);
assert.match(xyzScaleHint([['H',0,0,0],['H',74,0,0]]),/H1–H2.*74\.000 Å/);
assert.match(xyzScaleHint([['H',0,0,0],['H',.74,0,0]]),/H1–H2.*0\.740 Å/);
assert.match(xyzScaleHint([['O',8,9,0],['H',1,0,0],['H',1,.8,0]]),/H2–H3.*0\.800 Å/);
assert.match(xyzScaleHint([['He',0,0,0]]),/Å/);
const root=process.env.OPENDRAW_TEST_QC_PAIRS;
if(!root){
  console.log('Four distinct manifest entries checked. Set OPENDRAW_TEST_QC_PAIRS to test the original outputs.');process.exit(0);
}
await createRuntime();
const originals=[],reports=[],out=[];
for(const [i,p] of pairs.entries()){
  const path=join(root,p.file);
  assert.equal(statSync(path).size,p.bytes);
  const file=readFileSync(path);
  assert.equal(sha(file),p.sha256);
  const text=file.toString('utf8'),target=calculationTarget({smiles:i<2?'C=C(C)C':'CCCCC'});
  originals.push(text);
  const r=assignedCalculation(target,readCalculation(text,p.sha256)),a=r.analysis,s=a.settings;
  assert.equal(r.geometry,'opt');assert.equal(a.wave,'R');assert.equal(r.charge,0);assert.equal(r.multiplicity,1);
  assert.equal(r.centres.length,i<2?12:17);
  assert.deepEqual(calculationRecord(JSON.parse(JSON.stringify(r))),r);
  assert.equal(a.geometryLine,p.lines.geometry);assert.equal(a.levelLine,p.lines.orbitalHeader);
  assert.equal(a.energyLine,p.lines.energy);assert.equal(a.thermal.g[0],p.lines.gibbs);
  assert.deepEqual(readLogCoordinates(text,p.sha256).centres,r.centres);
  assert.ok(readEnergyLog(text));
  assert.ok(vibrationSummary(r).complete);assert.equal(vibrationSummary(r).imaginary,0);
  assert.equal(a.thermal.temperature[1],298.15);assert.equal(a.thermal.pressure[1],1);
  assert.equal(s.statistical,'QRRHO');assert.equal(s.medium,'gas');
  if(i<2){
    assert.equal(s.version,'6.1.0-f.0');assert.equal(s.dispersion,'D4');assert.equal(s.method,'B3LYP');
    assert.equal(a.thermal.g[1],-157.10596834);assert.equal(relativeEnergies(r,r),null);
    // Reprints with an arbitrary tail may instead be another incomplete job.
    for(const read of [readCalculation,readEnergyLog,readLogCoordinates])
      assert.throws(()=>read(text+'\nSCF NOT CONVERGED\n'));
    const missing=text.replace(/^\s*DFTD4 V.+$/gm,'');
    const check=readCalculation(missing,sha(missing)).analysis;
    assert.ok(check.warnings.includes('settings'));assert.equal(check.settings.dispersion,undefined);
  }else{
    assert.equal(s.version,'6.1.0');assert.equal(s.method,'r2SCAN-3c');assert.equal(s.basis,'def2-mTZVPP');
    assert.equal(s.dispersion,'intrinsic');assert.equal(s.checked,true);
    assert.equal(a.protocol.balance.count[1],45);assert.equal(a.protocol.balance.first[1],6);
    assert.equal(vibrationSummary(r).minimum,i===2?111.89:97.44);
  }
  reports.push({id:p.id,sourceSHA256:p.sha256,E_Eh:a.energy,H_Eh:a.thermal.h[1],TS_Eh:a.protocol?.balance?.ts[1],
    G_Eh:a.thermal.g[1],lines:p.lines,version:s.version,method:s.method,basis:s.basis,dispersion:s.dispersion,
    modes:vibrationSummary(r),canCompare:!!relativeEnergies(r,r)});
  out.push(r);
}
const [run1,run2,tt,gg]=out;
assert.equal(relativeEnergies(run1,run2),null);assert.equal(relativeEnergies(gg,run1),null);
const load={records:0,centres:0},pre={...load};
checkCalculationLimits(out,pre);
assert.deepEqual(readCalculations(JSON.parse(JSON.stringify(out)),load),out);
assert.deepEqual(load,pre);
for(const check of [readCalculations,checkCalculationLimits]){
  check(out,{records:2044,centres:60000-load.centres,properties:400000-load.properties});
  for(const [key,end] of [['records',2048],['centres',60000],['properties',400000]]){
    assert.throws(()=>check(out,{records:0,centres:0,[key]:end-load[key]+1}));
  }
}
// A record saved by an earlier development build does not include the
// primary energy suffix or the full echoed input. Do not presume either.
for(const stale of [structuredClone(tt),structuredClone(gg)]){
  delete stale.analysis.energyLineChecked;
  const old=calculationRecord(JSON.parse(JSON.stringify(stale)));
  assert.deepEqual(old,stale);
  assert.equal(relativeEnergies(old,gg),null);assert.equal(relativeEnergies(tt,old),null);
  assert.ok(levelReviews(old.analysis).includes('source-unverified'));
  for(const csv of [false,true]){
    const text=calculationTable(old,{csv});
    assert.match(text,/unit unverified/);
    assert.doesNotMatch(text,/Reported energy \(Eh\)|E - E_ref|G - G_ref/);
  }
  stale.analysis.energyLineChecked=1;
  assert.throws(()=>calculationRecord(stale));
}
const compare=relativeEnergies(gg,tt);
// Prior previews can carry both checked flags, yet lack the rules that
// inspect the final SCF block. A JSON round trip must never upgrade them.
for(const orig of [gg,tt]){
  const previous=structuredClone(orig);
  assert.equal(previous.analysis.reviewRevision,2);
  delete previous.analysis.scf;
  previous.analysis.reviewRevision=1;
  assert.deepEqual(calculationRecord(previous),previous);
  assert.deepEqual(levelReviews(previous.analysis),[]); // v1 checked the levels, not the final balance
  assert.equal(relativeEnergies(previous,tt),null);
  delete previous.analysis.reviewRevision;
  const [archived]=readCalculations(JSON.parse(JSON.stringify([previous])),{records:0,centres:0});
  assert.deepEqual(archived,previous);assert.ok(archived.analysis.settings.checked&&archived.analysis.energyLineChecked);
  assert.deepEqual(levelReviews(archived.analysis),['source-unverified']);
  assert.equal(relativeEnergies(archived,tt),null);assert.equal(relativeEnergies(gg,archived),null);
  for(const csv of [true,false]){
    const text=calculationTable(archived,{csv,reference:tt});
    assert.match(text,/Earlier verification rules/);assert.doesNotMatch(text,/[EG] - [EG]_ref/);
  }
  for(const rev of [0,-1,null,'1',2,3]){
    const copy=structuredClone(archived);copy.analysis.reviewRevision=rev;
    assert.throws(()=>calculationRecord(copy));
  }
}
for(const [a,b,sign] of [[gg,tt,1],[tt,gg,-1]]){
  const {energy,gibbs}=relativeEnergies(a,b);
  assert.deepEqual(comparisonDetails(a,b),{delta:{energy,gibbs}});
  assert.ok(Math.abs(energy-sign*.8534738604489202)<3e-10);
  assert.ok(Math.abs(gibbs-sign*1.44655366489448)<3e-10);
  for(const csv of [true,false]){
    const s=calculationTable(a,{csv,reference:b});
    assert.ok(s.includes(b.digest)&&s.includes(a.digest));
    assert.ok(s.includes('E - E_ref')&&s.includes('G - G_ref'));
  }
}
const alter=fn=>{
  const s=fn(originals[3]);assert.notEqual(s,originals[3]);
  const target=calculationTarget({smiles:'CCCCC'}),r=readCalculation(s,sha(s));
  if(inputStateReview(r.analysis)){
    assert.throws(()=>assignedCalculation(target,r));
    assert.throws(()=>readCalculations([r],{records:0,centres:0}));
    return assignedCalculation(target,r,true);
  }
  return assignedCalculation(target,r);
};
// Two different printed electronic energies invalidate both differences.
// In contrast, an inconsistent rotational correction blocks only delta G.
const mainConflict=s=>s.replace('-197.691399911975','-197.690399911975');
const twice=at=>s=>{
  const lines=s.split('\n');lines.splice(at,0,lines[at-1]);return lines.join('\n');
};
// Keep earlier guesses separate. Cross-check the final SCF settings against
// the spin tables, job route, electron count and duplicate state lines.
const changeLine=(i,f)=>s=>{
  const v=s.split('\n');v[i-1]=f(v[i-1]);return v.join('\n');
};
for(const change of [
  changeLine(4811,l=>l.replace('RHF','UHF')),
  changeLine(4811,l=>l.replace('RHF','R-O')),
  changeLine(4784,l=>l.replace('Re-regularized SCAN exchange','other')),
  s=>s.replace('! r2SCAN-3c','! UKS r2SCAN-3c')
]){
  const changed=alter(change);
  assert.deepEqual(levelReviews(changed.analysis),['settings-unverified']);
  assert.deepEqual(changed.frontiers,gg.frontiers);
  assert.equal(relativeEnergies(changed,tt),null);
  assert.equal(relativeEnergies(tt,changed),null);
  assert.doesNotMatch(calculationTable(changed,{reference:tt}),/[EG] - [EG]_ref/);
}
for(const i of [4812,4813,4814]){
  const changed=alter(changeLine(i,l=>l.replace(/\d+\s*$/,'7')+'\n'+l));
  assert.deepEqual(levelReviews(changed.analysis),['state-conflict']);
  assert.ok(inputStateReview(changed.analysis));
  const key=['charge','multiplicity','electrons'][i-4812];
  assert.deepEqual(changed.analysis.sourceReview.outputState,[[key,i,7,i+1]]);
  assert.equal(changed.assignment.declaredMultiplicity,1);
  assert.match(calculationTable(changed,{reference:tt}),new RegExp('Conflicting final SCF output\\t'+key+'\\t7\\t'+i+'\\t\\d+\\t'+(i+1)));
  assert.deepEqual(readCalculations(JSON.parse(JSON.stringify([changed])),{records:0,centres:0})[0],changed);
  for(const upd of [r=>r[0]='other',r=>r[1]=0,r=>r[2]=1.25,r=>r[3]=r[1]]){
    const copy=structuredClone(changed);upd(copy.analysis.sourceReview.outputState[0]);
    assert.throws(()=>calculationRecord(copy));
  }
  assert.equal(relativeEnergies(changed,tt),null);
  assert.deepEqual(relativeEnergies(alter(twice(i)),tt),compare);
}
for(const l of ['',' Multiplicity Mult .... ???']){
  const bad=alter(changeLine(4813,()=>l));
  assert.ok(inputStateReview(bad.analysis));
  assert.equal(relativeEnergies(bad,tt),null);
}
// A conflicting declaration after the orbitals still precedes the
// reported total. Preserve both source lines, with comparison disabled.
for(const [key,field,at] of [['multiplicity','Multiplicity Mult',4813],['charge','Total Charge Charge',4812],['electrons','Number of Electrons NEL',4814]]){
  const r=alter(changeLine(5439,line=>field+' .... 3\n'+line));
  assert.deepEqual(r.analysis.sourceReview.outputState,[[key,5439,3,at]]);
  assert.equal(relativeEnergies(r,tt),null);
  assert.deepEqual(calculationRecord(JSON.parse(JSON.stringify(r))),r);
}
// A partial output must not associate cycle 6 with the last SCF.
for(const [from,to] of [[4514,4554],[4514,4531],[4514,4814],[4262,4778]]){
  const rows=originals[3].split(/\r?\n/);rows.splice(from-1,to-from+1);
  const text=rows.join('\n'),digest=sha(text);
  for(const read of [readCalculation,readLogCoordinates,readOrbitalTables,readEnergyLog])
    assert.throws(()=>read(text,digest),read.name+' '+from);
  assert.throws(()=>readIndependentLog(text,digest,true));
}
for(const marker of ['THE OPTIMIZATION HAS CONVERGED','*** FINAL ENERGY EVALUATION AT THE STATIONARY POINT ***',
  'GEOMETRY OPTIMIZATION CYCLE 7','FINAL SINGLE POINT ENERGY  -197.692']){
  const text=changeLine(4778,l=>l+'\n'+marker)(originals[3]);
  assert.throws(()=>readCalculation(text,sha(text)),marker);
  assert.throws(()=>readLogCoordinates(text,sha(text)),marker);
}
// Do not borrow the first geometry's state or functional declarations
// when a section is missing from the final optimized geometry.
for(const [from,to] of [[4779,4814],[4779,4810],[4784,4784],[4797,4797],[4811,4811]]){
  const incomplete=alter(s=>{
    const rows=s.split('\n');rows.splice(from-1,to-from+1);return rows.join('\n');
  });
  assert.equal(inputStateReview(incomplete.analysis),to===4814);
  assert.equal(incomplete.analysis.settings.checked,undefined);
  assert.equal(relativeEnergies(incomplete,tt),null);
  assert.equal(relativeEnergies(tt,incomplete),null);
  assert.deepEqual(incomplete.centres,gg.centres);
  assert.equal(incomplete.analysis.energy,gg.analysis.energy);
  assert.deepEqual(readCalculations(JSON.parse(JSON.stringify([incomplete])),{records:0,centres:0})[0],incomplete);
}
assert.deepEqual(relativeEnergies(alter(s=>s.replace('! r2SCAN-3c','! RKS r2SCAN-3c')),tt),compare);
assert.deepEqual(relativeEnergies(alter(s=>s.replace(/(HFTyp\s+\.{2,}\s*)RHF/,'$1UHF')),tt),compare);
for(const f of [
  s=>s.replace('----- Orbital basis set information -----','Orbital basis set information').replace('basis: def2-mTZVPP','basis: def2-SVP'),
  changeLine(191,l=>l+'\nYour calculation utilizes the basis: ma-def2-SVP')
])assert.equal(relativeEnergies(alter(f),tt),null);
const repeatZpe=s=>s.replace(/^(Zero point energy.+)$/m,'$&\nZero point energy ... 0.16022299 Eh');
const reprint=(s,first)=>{
  const bad='Electronic energy ... -197.69139992 Eh';
  return s.replace(/^Electronic energy.+$/m,first?bad+'\n$&':'$&\n'+bad);
};
for(const conflict of [
  alter(mainConflict),
  alter(s=>s.replace(/(Electronic energy +\.{3}\s+)-197\.69139991 Eh/,(_,p)=>p+'-197.69138991 Eh')),
  ...[6234,6237,6238,6313].map(at=>alter(s=>mainConflict(twice(at)(s)))),
  alter(s=>mainConflict(repeatZpe(s))),
  alter(s=>reprint(s,false)),alter(s=>reprint(s,true)),alter(s=>reprint(twice(6238)(s),false))
]){
  assert.ok(conflict.analysis.warnings.includes('thermo'));
  assert.equal(conflict.analysis.protocol?.balance,undefined);
  for(const [a,b] of [[conflict,tt],[tt,conflict]]){
    assert.equal(relativeEnergies(a,b),null);
    assert.equal(comparisonDetails(a,b),null);
  }
  const stored=calculationRecord(JSON.parse(JSON.stringify(conflict)));
  assert.equal(relativeEnergies(stored,tt),null);
  for(const csv of [false,true]){
    const body=calculationTable(stored,{csv,reference:tt});
    assert.match(body,/Electronic energy conflict/);assert.match(body,/Reported energy \(Eh\)/);
    assert.doesNotMatch(body,/[EG] - [EG]_ref/);
  }
}
for(const change of [twice(6234),twice(6237),twice(6238),repeatZpe]){
  const uncertain=alter(change);
  assert.deepEqual(relativeEnergies(uncertain,tt),{energy:compare.energy});
  assert.equal(uncertain.analysis.thermal,undefined);
}
const numberOnly=alter(s=>s.replace(/(Electronic energy +.*) Eh/,(_,p)=>p+' kJ'));
assert.equal(relativeEnergies(numberOnly,tt),null);
assert.equal(numberOnly.analysis.thermal.electronic,undefined);
assert.ok(relativeEnergies(alter(twice(6313)),tt));
const disputed=alter(s=>s.replace('basis: def2-mTZVPP','basis: def2-SVP').replace('* xyz 0 1','* xyz -1 2'));
assert.equal(disputed.assignment.declaredCharge,0);
assert.equal(disputed.assignment.declaredMultiplicity,1);
assert.deepEqual(readCalculations([disputed],{records:0,centres:0}),[disputed]);
assert.deepEqual(disputed.analysis.sourceReview,{basis:[194,'def2-SVP'],state:[226,-1,2,4812]});
for(const row of [disputed,calculationRecord(JSON.parse(JSON.stringify(disputed)))]){
  assert.ok(!row.analysis.settings.checked);assert.equal(row.analysis.settings.basis,'def2-mTZVPP');
  assert.equal(row.charge,0);assert.equal(row.multiplicity,1);
  for(const csv of [true,false]){
    const body=calculationTable(row,{csv,reference:tt});
    for(const x of ['Basis conflict','Charge conflict','Multiplicity conflict','def2-SVP','def2-mTZVPP',194,223,226,4812,4813])
      assert.ok(body.includes(String(x)),x);
    assert.doesNotMatch(body,/[EG] - [EG]_ref/);
  }
  assert.equal(relativeEnergies(row,tt),null);assert.equal(relativeEnergies(tt,row),null);
}
for(const f of [a=>a.sourceReview.basis[0]=0,a=>a.sourceReview.basis[1]='def2-mTZVPP',
  a=>a.sourceReview.basis[1]='raw text',a=>a.sourceReview.state[3]=a.lastLine+1,
  a=>a.sourceReview.state[2]=0,a=>a.sourceReview.state[1]='0',a=>a.sourceReview.state=[226,0,1,4812],
  a=>a.settings.checked=true,a=>delete a.warnings]){
  const bad=structuredClone(disputed);f(bad.analysis);assert.throws(()=>calculationRecord(bad));
}
// An AuxJ fitting basis is not the primary orbital basis. Read only the
// two numeric state fields, including compact and external XYZ echoes.
for(const change of [
  s=>s.replace('basis: def2-mTZVPP/J','basis: def2-SVP/J'),
  s=>s.replace('basis: def2-mTZVPP/J','basis: def2-SVP'),
  s=>s.replace('basis: def2-mTZVPP','basis: DEF2-MTZVPP'),
  s=>s.replace('* xyz 0 1','* xyz +0 1')
])assert.deepEqual(relativeEnergies(alter(change),tt),compare);
for(const input of ['*xyz 0 1','*xYz # neutral # 0 1','* xyz 0 1 # example','*xyzfile 0 1 example.xyz',
  '*xyzfile 0 1 example.xyz **                         ****END OF INPUT****',
  '*xyzfile 0 1','* xyzfile 0 1 "local data.xyz"','*int 0 1','*gzmt 0 1']){
  const a=alter(s=>s.replace('* xyz 0 1',input));
  assert.deepEqual(relativeEnergies(a,tt),compare,input);
  assert.deepEqual(levelReviews(a.analysis),[]);
  assert.doesNotMatch(JSON.stringify(a),/example\.xyz|local data/);
}
for(const input of ['*xyz -1 2 # charge','* xyz -1 2 # spin','*xyz -1 # spin # 2','* xyzfile -1 2 example.xyz',
  '* xyzfile -1 2 example.xyz **    ****END OF INPUT****',
  '* xyzfile -1 2','*XYZFILE -1 2 "local data.xyz"','*int -1 2','*gzmt -1 2']){
  const a=alter(s=>s.replace('* xyz 0 1',input));
  assert.deepEqual(a.analysis.sourceReview?.state,[226,-1,2,4812],input);
  assert.equal(relativeEnergies(a,tt),null);assert.equal(a.assignment.declaredMultiplicity,1);
  assert.deepEqual(levelReviews(a.analysis),['state-conflict']);
  assert.doesNotMatch(JSON.stringify(a),/example\.xyz|local data/);
}
for(const input of ['* xyz 0 1 (1 2)','*xyz 0','*XYZ 0 0','*xyzfile -1 2 (3 4)','*xyz 100000 2',
  '* xyzfile 0 1 unknown.xyz ** ****END OF INPUT**** 1 2','* xyzfile 0 1 a.xyz (0 1) ** ****END OF INPUT****',
  '* xyz 0 1\n| 99> *xyz -1 2','%coords charge 0 mult 1 end']){
  const a=alter(s=>s.replace('* xyz 0 1',input));
  assert.equal(a.analysis.sourceReview,undefined);
  assert.deepEqual(levelReviews(a.analysis),['state-unverified']);
  assert.equal(relativeEnergies(a,tt),null);
  assert.deepEqual(calculationRecord(JSON.parse(JSON.stringify(a))),a);
  const invalid=structuredClone(a);invalid.analysis.settings.checked=true;
  assert.throws(()=>calculationRecord(invalid));
}
for(const changed of ['def2-QZVP','ma-def2-SVP']){
  const primary='Your calculation utilizes the basis: def2-mTZVPP';
  for(const invert of [false,true]){
    const lines=[primary,'Your calculation utilizes the basis: '+changed];
    const a=alter(s=>s.replace(primary,(invert?lines.reverse():lines).join('\n\n')));
    assert.equal(relativeEnergies(a,tt),null);
    assert.deepEqual(levelReviews(a.analysis),[changed==='def2-QZVP'?'basis-conflict':'basis-unverified']);
  }
}
const loose=alter(s=>s.replace('basis: def2-mTZVPP','basis: ma-def2-SVP'));
assert.deepEqual(levelReviews(loose.analysis),['basis-unverified']);
const auditRows=[tt,loose,disputed].map((r,i)=>({source:'ORCA #'+i,digest:r.digest,
  review:levelReviews(r.analysis),external:true,levelLine:r.analysis.levelLine}));
assert.match(comparisonLabel(auditRows[1]),/待核对/);
assert.equal(comparisonLabel(auditRows[0]),'ORCA #0');
const reviewText=comparisonText(auditRows).trimEnd().split('\r\n').map(s=>s.split('\t').at(-1));
assert.deepEqual(reviewText,['Review','','basis-unverified','basis-conflict; state-conflict']);
for(const unit of ['kJ/mol','eV'])for(const read of [readCalculation,readEnergyLog,readLogCoordinates])
  assert.throws(()=>read(originals[3].replace('-197.691399911975','-197.691399911975 '+unit)));
for(const change of [s=>s.replace('The R2SCAN3C composite','The B973C composite'),
  s=>s.replace('basis: def2-mTZVPP','basis: unknown'),twice(226)])
  assert.equal(relativeEnergies(alter(change),tt),null);
for(const bad of ['9.77 kcal/mol','7.77 kJ/mol','7.77 kcal/mol extra']){
  const alt=alter(s=>s.replace(/(sn= 1 \| S\(rot\)=\s+0\.01238869 Eh\s+)7\.77 kcal\/mol/,(_,p)=>p+bad));
  assert.ok(alt.analysis.warnings.includes('thermo'));assert.equal(alt.analysis.protocol?.balance,undefined);
  assert.deepEqual(relativeEnergies(alt,tt),{energy:compare.energy});
}
const unused=alter(s=>s.replace(/(sn= 2 \| S\(rot\)=\s+0\.01173424 Eh\s+)7\.36 kcal\/mol/,(_,p)=>p+'8.50 kcal/mol'));
assert.deepEqual(relativeEnergies(unused,tt),compare);
const other=alter(s=>s.replace('Program Version 6.1.0 ','Program Version 6.1.0-f.0 '));
assert.equal(relativeEnergies(other,tt),null);
for(const [altered,issue] of [
  [alter(s=>s.replace('reference frequency of 100.0','reference frequency of 75.0')),'model'],
  [alter(s=>s.replace('vibrations considered is 45','vibrations considered is 44')),'thermal'],
  [alter(s=>s.replace(/(Pressure\s+\.{3}\s+)1\.00 atm/,(_,prefix)=>prefix+'2.00 atm')),'environment'],
  [alter(s=>s.replace(/(^\s*Total entropy correction\s+\.{3}\s+)-0\.03731993/m,(_,prefix)=>prefix+'-0.03999999')),'thermal']
]){
  assert.deepEqual(relativeEnergies(altered,tt),{energy:compare.energy});
  for(const [a,b,side] of [[altered,tt,'current'],[tt,altered,'reference']]){
    const result=comparisonDetails(a,b);
    assert.equal(result.issue,issue);
    assert.equal(result.side,issue==='thermal'?side:undefined);
    assert.deepEqual(result.delta,relativeEnergies(a,b));
  }
  assert.doesNotMatch(calculationTable(altered,{csv:true,reference:tt}),/G - G_ref/);
}
// In-memory negative controls exercise the display gate, independently of
// whether the external log importer would accept a missing or changed field.
for(const [issue,edit] of [
  ['optimization',a=>delete a.optLine],
  ['modes',a=>delete a.modes],
  ['nonpositive',a=>a.modes[6][1]=-.001],
  ['nonpositive',a=>a.modes[6][1]=0],
  ['conditions',a=>delete a.thermal.pressure],
  ['protocol',a=>delete a.protocol.balance],
  ['mass',a=>a.mass.total[1]+=.0001]
]){
  const variant=structuredClone(gg);edit(variant.analysis);
  assert.equal(comparisonDetails(variant,tt).issue,issue);
  assert.deepEqual(relativeEnergies(variant,tt),{energy:compare.energy});
}
const solvated=[gg,tt].map(r=>{
  const copy=structuredClone(r);
  Object.assign(copy.analysis.settings,{medium:'CPCM',solvent:'water'});
  return copy;
});
assert.equal(comparisonDetails(...solvated).issue,'medium');
assert.deepEqual(relativeEnergies(...solvated),{energy:compare.energy});
if(process.argv.includes('--json'))console.log(JSON.stringify({reports,ggMinusTt:compare},null,2));
else console.log('Four original ORCA files passed. GG minus TT, kcal/mol',compare,
  'Reversed reference, negative controls, source lines, field budgets, CSV/TSV and archive round trip checked.');
