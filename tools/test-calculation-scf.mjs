// Read-only, no network. Raw logs stay outside the distribution. A
// derivative is never recorded as another external calculation.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {readCalculation,readLogCoordinates,readIndependentLog,readEnergyLog,readOrbitalTables} from '../frontend/dist/js/calculation-log.js';
import {relativeEnergies,vibrationSummary} from '../frontend/dist/js/calculation-evidence.js';
import {calculationTarget,assignedCalculation} from '../frontend/dist/js/calculation-match.js';
import {calculationRecord,readCalculations} from '../frontend/dist/js/calculation-data.js';
import {calculationTable} from '../frontend/dist/js/calculation-report.js';
import {atomicNumber} from '../frontend/dist/js/elements.js';

const manifest=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const samples=manifest('calculation-scf-samples.json'),pairs=manifest('calculation-paired-samples.json');
const previous=manifest('calculation-public-samples.json').concat(pairs);
assert.equal(samples.length,6);
assert.equal(new Set([...samples,...previous].map(v=>v.sha256)).size,226);
for(const s of samples){
  assert.match(s.url,/^https:\/\/github\.com\/patonlab\/Kinisot\/blob\/[a-f0-9]{40}\/[\w./-]+$/);
  assert.equal(s.url.split('/').at(-1),s.file);assert.match(s.file,/^\w+\.out$/);
  assert.match(s.sha256,/^[a-f0-9]{64}$/);
  assert.ok(s.bytes>0&&s.bytes<1e6);
}
const dir=process.env.OPENDRAW_TEST_QC_SUPPLEMENT,root=process.env.OPENDRAW_TEST_QC_PAIRS;
if(!dir&&!root){
  console.log('Six new manifest entries checked. Set OPENDRAW_TEST_QC_SUPPLEMENT and OPENDRAW_TEST_QC_PAIRS for actual log tests.');
  process.exit(0);
}
await createRuntime();
const sha=b=>createHash('sha256').update(b).digest('hex');
function read(folder,s){
  const path=join(folder,s.file);
  assert.equal(statSync(path).size,s.bytes);
  const bytes=readFileSync(path);assert.equal(sha(bytes),s.sha256);
  return bytes.toString('utf8');
}
const reopen=r=>readCalculations(JSON.parse(JSON.stringify([r])),{records:0,centres:0})[0];
const rows=(s,n,f)=>{const lines=s.split(/\r?\n/);lines[n-1]=f(lines[n-1]);return lines.join('\n');};
let controls=0;
function negative(t,text,ref){
  const r=assignedCalculation(t,readCalculation(text,sha(text)),true),copy=reopen(r);
  assert.notEqual(copy.digest,ref.digest);assert.deepEqual(copy,r);
  assert.equal(copy.analysis.settings.checked,undefined);assert.ok(copy.analysis.warnings?.length);
  assert.equal(copy.analysis.scf,undefined);assert.equal(copy.analysis.protocol,undefined);
  assert.deepEqual(copy.centres,ref.centres);
  for(const [a,b] of [[copy,ref],[ref,copy]]){
    assert.equal(relativeEnergies(a,b),null);
    for(const csv of [false,true])assert.doesNotMatch(calculationTable(a,{reference:b,csv}),/[EG] - [EG]_ref/);
  }
  controls++;
}
if(root){
  const t=calculationTarget({smiles:'CCCCC'});
  for(const spec of pairs.slice(2)){
    const text=read(root,spec),r=assignedCalculation(t,readCalculation(text,spec.sha256)),a=r.analysis,p=a.scf;
    const line=n=>text.split(/\r?\n/)[n-1];
    assert.deepEqual(reopen(r),r);
    assert.ok(Math.abs(p.total[1]+p.d4[1]+p.gcp[1]-a.energy)<1.001e-9);
    for(const key of ['total','d4','gcp']){
      const [n,v]=p[key];
      assert.equal(+line(n).trim().split(/\s+/)[key==='total'?3:2],v);
    }
    for(const n of [p.basisLine,p.inputLine,p.settingsLine,p.convergedLine,p.headerLine,p.total[0],
      p.modelLine,p.compositeLine,p.d4[0],p.gcp[0]]){
      negative(t,rows(text,n,()=>''),r);
      if([p.basisLine,p.settingsLine].includes(n))continue;
      negative(t,rows(text,n,l=>l+'\n'+l),r);
    }
    for(const [n,edit] of [
      [p.total[0],s=>s.replace('Eh','eV')],[p.total[0],s=>s.replace(/[\d.]+ eV/,'0.00000 eV')],
      [p.convergedLine,s=>s.replace(/\d+ CYCLES/,'0 CYCLES')],
      [p.modelLine,l=>l.replace('DFTD4','DFTD3')],[p.modelLine,l=>l.replace('V3.4.0','V3.9.0')],
      [p.compositeLine+1,()=>''],[p.compositeLine+2,l=>l.replace(/5\s*$/,'9')],
      [p.settingsLine+11,l=>l.replace('6.670000e-01','6.770000e-01')],
      [p.d4[0],s=>s+' eV'],[p.gcp[0],s=>s.replace(/\d+\.\d+/,'0.000000000')]
    ])negative(t,rows(text,n,edit),r);
    const moved=rows(text,p.d4[0],()=>''),early=rows(moved,p.total[0],s=>s+'\n'+line(p.d4[0]));
    negative(t,early,r);
    for(const n of [a.stateLine-1,a.stateLine]){
      for(const fault of [()=>'',l=>l+'\n'+l.replace(/\d+\s*$/,'3')]){
        const bad=rows(text,n,fault);
        assert.throws(()=>readLogCoordinates(bad));assert.throws(()=>readIndependentLog(bad,sha(bad),true));
      }
    }
    for(const mutate of [a=>delete a.scf,a=>delete a.scf.total,a=>a.scf.total[1]+=.001,a=>a.scf.eV*=2,
      a=>a.scf.gcp[0]=a.energyLine,a=>a.scf.d4[1]=0,a=>a.scf.headerLine=a.levelLine,a=>a.scf.raw='arbitrary']){
      const bad=structuredClone(r);mutate(bad.analysis);
      assert.throws(()=>reopen(bad));assert.equal(relativeEnergies(r,bad),null);
    }
  }
}
if(dir)for(const s of samples){
  const text=read(dir,s),lines=text.split(/\r?\n/),line=n=>lines[n-1],g=s.file.startsWith('claisen_');
  assert.match(line(s.geometry),g?/Standard orientation:/:/CARTESIAN COORDINATES \(ANGSTROEM\)/);
  const raw=line(s.energy[0]).match(g?/SCF Done:.*=\s*(\S+)\s+A.U./:/FINAL SINGLE POINT ENERGY\s+(\S+)/);
  assert.equal(+raw[1],s.energy[1]);
  if(s.flip){
    assert.match(line(s.state),/Multiplicity\s+Mult\s+\.+\s+3\s*$/);
    assert.match(line(255),/FinalMs 0\.0/);assert.match(line(s.flip),/After flipping/);
    assert.match(line(s.flip+1),/Multiplicity\s+\.+\s+1\s*$/);
    // Ms=0 does not establish a spin-pure singlet.
    for(const header of [s.levels,s.beta]){
      assert.match(line(header),/OCC.*E\(Eh\)/);
      for(let i=0;i<52;i++)assert.deepEqual(line(header+1+i).trim().split(/\s+/).slice(0,2).map(Number),[i,+(i<51)]);
    }
    for(const read of [readCalculation,readLogCoordinates,readEnergyLog,readOrbitalTables,readIndependentLog,
      t=>readIndependentLog(t,s.sha256,true)])assert.throws(()=>read(text),/破缺对称/);
    continue;
  }
  const r=readCalculation(text,s.sha256),a=r.analysis;
  assert.deepEqual([r.charge,r.multiplicity,a.wave,r.geometry,r.centres.length],[0,1,'R','final',s.atoms]);
  assert.equal(a.optLine,undefined);
  assert.deepEqual([a.geometryLine,a.stateLine,a.levelLine,a.energyLine,a.energy],[s.geometry,s.state,s.levels,...s.energy]);
  assert.match(line(s.state),g?/Charge =\s+0 Multiplicity = 1/:/Multiplicity\s+Mult\s+\.+\s+1/);
  assert.match(line(a.settings.routeLine),g?/B3LYP\/6-31G\(d\) freq/i:/M062X 6-31G\(d,p\) TightSCF Freq/i);
  assert.deepEqual([a.settings.method,a.settings.basis,a.settings.version],g?['B3LYP','6-31G(D)','09 D.01']:['M06-2X','6-31G(D,P)','6.1.0']);
  for(const [i,[el,...xyz]] of r.centres.entries()){
    const row=line(s.geometry+i+(g?5:2)).trim().split(/\s+/);
    assert.deepEqual(row.slice(-3).map(Number),xyz);
    if(g)assert.deepEqual(row.slice(0,3).map(Number),[i+1,atomicNumber(el),0]);
    else assert.equal(row[0],el);
  }
  assert.deepEqual(a.thermal.g,s.g);
  assert.ok(line(s.g[0]).trim().split(/\s+/).map(Number).includes(s.g[1]));
  assert.ok(line(s.minimum[0]).trim().split(/\s+/).map(Number).includes(s.minimum[1]));
  assert.deepEqual(a.modes.find(([,v])=>v===s.minimum[1]),s.minimum);
  assert.deepEqual(vibrationSummary(r),{complete:true,minimum:s.minimum[1],imaginary:+(s.minimum[1]<0),projected:g?0:6});
  assert.deepEqual(readOrbitalTables(text,s.sha256).item,r);
  assert.deepEqual(readLogCoordinates(text).centres,r.centres);
  assert.deepEqual(calculationRecord(JSON.parse(JSON.stringify(r))),r);
  if(s.smiles){
    const t=calculationTarget({smiles:s.smiles}),entry=assignedCalculation(t,r);
    assert.deepEqual(reopen(entry),entry);assert.deepEqual(relativeEnergies(entry,entry),{energy:0});
    if(!g){
      const p=a.scf;
      for(const n of [p.integrated[0],p.total[0],p.convergedLine,p.headerLine])
        negative(t,rows(text,n,()=>''),entry);
      negative(t,rows(text,p.integrated[0],l=>l.replace('436.566','436.567')),entry);
      negative(t,rows(text,a.energyLine,l=>l.replace('436.566','436.567')),entry);
    }
  }else if(g)assert.throws(()=>assignedCalculation(calculationTarget({smiles:'C=COCC=C'}),r,true));
}
console.log(JSON.stringify({newPublicLogs:dir?6:0,originalPentanes:root?2:0,syntheticControls:controls,
  note:'Frequency-only outputs do not establish optimized minima. A broken-symmetry result has no inferred multiplicity.'}));
