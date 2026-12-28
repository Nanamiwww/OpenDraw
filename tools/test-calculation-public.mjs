// Read-only corpus check. Files are independently obtained public text,
// named by manifest ID. No file is passed to a shell or QC executable.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {readCalculation,readEnergyLog,readOrbitalTables,readLogCoordinates,readIndependentLog} from '../frontend/dist/js/calculation-log.js';
import {calculationRecord} from '../frontend/dist/js/calculation-data.js';
import {atomicNumber} from '../frontend/dist/js/elements.js';
import {levelReviews,vibrationSummary,relativeEnergies} from '../frontend/dist/js/calculation-evidence.js';

const samples=JSON.parse(readFileSync(new URL('./calculation-public-samples.json',import.meta.url),'utf8'));
const reasons={
  'isotope-mass':'Explicit isotopes. No ordinary record, coordinate fallback or level-only result. A separate read-only mass preview is available.',
  'guess-only':'Only fragment guesses are printed, without a converged final SCF reference.',
  'incomplete-fragment':'The fragment cannot identify a normally terminated job.',
  'convergence-failure':'An explicit failure, stopped optimization or exceeded step count was printed.',
  'no-normal-end':'No final normal-termination marker was found.',
  'no-scf-reference':'No supported SCF reference for this CASSCF job.',
  'mixed-trailer':'An external scheduler transcript follows the ORCA termination block.',
  'masked-level':'Asterisks replace numeric orbital energies.',
  'stale-levels':'The available orbital table belongs to an earlier geometry or step.',
  'no-canonical-table':'No complete final canonical occupied/virtual table. Natural occupations are not orbital energies.',
  'multiconfiguration':'A CASSCF result cannot be interpreted as a single-reference frontier table.',
  'no-virtual':'The printout lacks the first virtual level.',
  'fractional-occupation':'Fractional spatial occupations do not determine the integer SOMO list.',
  'dummy-centres':'Coordinates include unsupported dummy centres.',
  'no-state':'The output lacks independently printed charge and multiplicity.'
};
assert.equal(samples.length,216);
for(const key of ['sha256','url','id'])assert.equal(new Set(samples.map(s=>s[key])).size,samples.length,key);
for(const s of samples){
  assert.match(s.id,/^[rbso]\d{3}$/);
  assert.match(s.url,/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/blob\/[0-9a-f]{40}\/[^\s?#]+$/);
  assert.match(s.sha256,/^[a-f0-9]{64}$/);
  assert.ok(Number.isSafeInteger(s.bytes)&&s.bytes>0&&s.bytes<=1024*1024);
  assert.ok(['full','levels','coords','reject'].includes(s.expect));
  assert.ok(s.expect==='full'?s.reason===undefined:Object.hasOwn(reasons,s.reason));
}
const dir=process.env.OPENDRAW_TEST_QC_CORPUS;
if(!dir){
  if(process.argv.includes('--json'))throw Error('Set OPENDRAW_TEST_QC_CORPUS to the directory containing ID.log files.');
  console.log('Public calculation manifest checked. External log checks skipped (OPENDRAW_TEST_QC_CORPUS unset).');
  process.exit(0);
}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const scalar=x=>Number(x?.replace(/d/i,'e'))+0;
const results=[],summary={full:0,coords:0,levels:0,reject:0};
const close=(a,b)=>Math.abs(a-b)<1e-10;
function checkFull(s,text,r){
  const {engine,geometry,charge,multiplicity,frontiers,analysis:a}=r;
  const lines=text.split(/\r\n?|\n/),line=n=>lines[n-1];
  const g=engine==='Gaussian';
  const total=g?/SCF Done:\s+E\([^)]+\)\s*=\s*(\S+)/i:/FINAL SINGLE POINT ENERGY\s+(\S+)/;
  assert.equal(a.energy,scalar(line(a.energyLine).match(total)?.[1]),s.id+' energy');
  assert.match(line(a.stateLine),g?/Charge\s*=.*Multiplicity\s*=/i:/Multiplicity\s+Mult/i);
  assert.match(line(a.geometryLine),g?/orientation:\s*$/i:/CARTESIAN COORDINATES \(ANGSTROEM\)/i);
  assert.match(line(a.levelLine),g?/Alpha\s+occ\.\s+eigenvalues/i:/NO\s+OCC\s+E\(Eh\)/i);
  assert.equal(a.reviewRevision,g?1:2);
  if(g){
    const m=line(a.stateLine).match(/Charge\s*=\s*(-?\d+)\s+Multiplicity\s*=\s*(\d+)/i);
    assert.deepEqual([charge,multiplicity],[+m[1],+m[2]],s.id+' electronic state');
    assert.match(line(a.geometryLine+2),/Coordinates\s*\(Angstroms\)/i);
  }else{
    const segment=lines.slice(a.geometryLine,a.levelLine-1);
    const block=segment.findLastIndex(t=>t.trim()==='SCF SETTINGS');
    assert.ok(block>=0&&a.geometryLine+block+1<a.stateLine&&a.stateLine<a.levelLine,s.id+' final SCF block');
    const printed=key=>+segment.slice(block).findLast(t=>key.test(t)).trim().split(/\s+/).at(-1);
    assert.equal(printed(/Total Charge\s+Charge/i),charge);
    assert.equal(printed(/Multiplicity\s+Mult/i),multiplicity);
    assert.equal(printed(/Number of Electrons\s+NEL/i),2*frontiers[0][0]-multiplicity+1);
  }
  if(a.optLine)assert.match(line(a.optLine),g?/Optimization completed\./i:/THE OPTIMIZATION HAS CONVERGED/i);
  for(const [i,[el,...xyz]] of r.centres.entries()){
    const row=line(a.geometryLine+(g?5:2)+i).trim().split(/\s+/);
    if(g)assert.deepEqual(row.slice(0,3).map(Number),[i+1,atomicNumber(el),0]);
    else assert.equal(row[0].toLowerCase(),el.toLowerCase());
    assert.deepEqual(row.slice(-3).map(scalar),xyz,s.id+' Cartesian centre '+(i+1));
  }
  assert.equal(frontiers.length,a.wave==='U'?2:1);
  assert.ok(a.mass);
  if(a.mass.rows){
    assert.equal(a.mass.rows.length,r.centres.length);
    for(const [at,m] of a.mass.rows){
      const values=line(at).trim().split(/\s+/);
      assert.ok((g?values.map(Number):[+values[4]]).includes(m),s.id+' atomic mass at '+at);
    }
  }
  if(a.wave==='RO')assert.equal(a.somo.length,multiplicity-1);
  for(const [n,value] of a.modes??[]){
    const values=g?line(n).trim().split(/\s+/).slice(2):[line(n).trim().split(/\s+/)[1]];
    assert.ok(values.map(scalar).includes(value),s.id+' frequency line '+n);
  }
  for(const [n,index,,ev,,f,source] of a.transitions??[]){
    const row=line(n);
    assert.equal(+row.match(/\bState\s+(\d+):/i)?.[1],index);
    assert.equal(scalar(row.match(/(\S+)\s+eV\b/i)?.[1]),ev);
    if(f==null){assert.equal(source,null);continue;}
    const cols=line(source).trim().split(/\s+/);
    assert.equal(scalar(g?line(source).match(/\bf=\s*(\S+)/)?.[1]:cols[1]==='->'?cols[6]:cols[3]),f);
  }
  assert.deepEqual(calculationRecord(JSON.parse(JSON.stringify(r))),r,s.id+' round trip');
  return {engine,geometry,centres:r.centres.length,charge,multiplicity,frontiers,analysis:a,vibrations:vibrationSummary(r)};
}
const records=new Map(),derived=[];
for(const s of samples){
  const file=join(dir,s.id+'.log');
  assert.equal(statSync(file).size,s.bytes,s.id+' byte length');
  const bytes=readFileSync(file);
  assert.equal(sha(bytes),s.sha256,s.id+' SHA-256');
  const text=bytes.toString('utf8'),detail={...s};
  if(s.expect==='full'){
    const r=readCalculation(text,s.sha256);
    detail.data=checkFull(s,text,r);records.set(s.id,r);
    const quick=readOrbitalTables(text,s.sha256);
    assert.deepEqual(quick.item,r);
    assert.equal(quick.tableLines.length,r.frontiers.length);
    assert.equal(quick.tableLines[0],r.analysis.levelLine);
    if(r.frontiers.length===2){
      const [a,b]=quick.tableLines;
      assert.ok(b>a);
      const source=text.split(/\r\n?|\n/);
      assert.match(source[b-1],r.engine==='Gaussian'?/^\s*Beta\s+occ\.\s+eigenvalues/i:/^\s*NO\s+OCC\s+E\(Eh\)/i);
      if(s.id==='s014')assert.deepEqual([a,b],[4090,4109]);
    }
    if(s.id==='s015'){
      // Known M06-2X declarations in the final SCF block. Test synthetic
      // contradictions separately from the unmodified public output.
      assert.equal(r.analysis.settings.method,'M06-2X');
      assert.deepEqual(levelReviews(r.analysis),[]);
      for(const [from,to] of [[5274,5297],[5274,5293],[5278,5279],[5294,5294]]){
        const copy=text.split(/\r\n?|\n/);
        copy.splice(from-1,to-from+1);
        const altered=copy.join('\n'),test=readCalculation(altered,sha(altered));
        assert.equal(test.analysis.settings.checked,undefined);
        assert.equal(!!test.analysis.warnings?.includes('output-state'),to===5297);
        assert.deepEqual(test.centres,r.centres);
        assert.equal(test.analysis.energy,r.analysis.energy);
      }
      for(const row of [5282,5283,5284,5285]){
        const copy=text.split(/\r\n?|\n/);
        assert.match(copy[row-1],/Scal(?:HFX|DFX|DFC|LDAC)/);
        copy[row-1]=copy[row-1].replace(/[\d.]+\s*$/,'0.200000');
        const changed=copy.join('\n'),item=readCalculation(changed,sha(changed));
        assert.deepEqual(item.analysis.sourceReview.settingsLines,[row]);
        assert.equal(item.analysis.settings.checked,undefined);
        assert.deepEqual(levelReviews(item.analysis),['settings-unverified']);
        assert.deepEqual(calculationRecord(JSON.parse(JSON.stringify(item))),item);
        for(const invalid of [[0],[row,row],[item.analysis.levelLine],[row,'x']]){
          const copy=structuredClone(item);copy.analysis.sourceReview.settingsLines=invalid;
          assert.throws(()=>calculationRecord(copy));
        }
      }
      for(const replacement of ['0.20','not-a-number',undefined]){
        const amended=text.split(/\r\n?|\n/).map(l=>l.includes('ScalHFX')?
          (replacement?l.replace('0.540000',replacement):''):l).join('\n');
        assert.notEqual(amended,text);
        const item=readCalculation(amended,sha(amended));
        assert.deepEqual(levelReviews(item.analysis),['settings-unverified']);
      }
      const earlier=text.replace('0.540000','0.200000');
      assert.notEqual(earlier,text);
      assert.deepEqual(levelReviews(readCalculation(earlier,sha(earlier)).analysis),[]);
      for(const row of [5278,5279]){
        const copy=text.split(/\r\n?|\n/);
        assert.match(copy[row-1],/M062X/);
        copy[row-1]=copy[row-1].replace('M062X','B3LYP');
        const amended=copy.join('\n'),read=readCalculation(amended,sha(amended));
        assert.deepEqual(levelReviews(read.analysis),['settings-unverified']);
        assert.equal(read.analysis.settings.checked,undefined);
        assert.equal(relativeEnergies(read,r),null);
        assert.equal(read.analysis.energy,r.analysis.energy);
      }
    }
    if(s.id==='r013'){
      // Remove the last pair of input/standard tables and their post-SCF
      // copies. Do not relabel the previous cycle as the converged geometry.
      const cuts=[[2529,2554],[2616,2641],[3080,3105],[3167,3192]];
      for(const ranges of [cuts,cuts.slice(0,2)]){
        const broken=text.split(/\r?\n/).filter((_,i)=>!ranges.some(([a,b])=>i+1>=a&&i+1<=b)).join('\n');
        for(const read of [readCalculation,readLogCoordinates,readOrbitalTables,readEnergyLog])
          assert.throws(()=>read(broken,sha(broken)),read.name);
        assert.throws(()=>readIndependentLog(broken,sha(broken),true));
      }
      // An earlier conflicting print in this job cannot be erased merely
      // by another copy of the expected basis on a subsequent line.
      const clash=text.replace('Standard basis: STO-3G','Standard basis: 6-31G');
      assert.notEqual(clash,text);
      const review=readCalculation(clash,sha(clash));
      assert.deepEqual(levelReviews(review.analysis),['basis-unverified']);
      assert.equal(review.analysis.settings.checked,undefined);
      assert.equal(relativeEnergies(review,r),null);
      for(const prefix of ['R','U','RO']){
        const copy=text.split(/\r\n?|\n/);
        assert.match(copy[85],/b3lyp\//i);
        copy[85]=copy[85].replace(/b3lyp\//i,prefix+'B3LYP/');
        const job=copy.join('\n'),a=readCalculation(job,sha(job)).analysis;
        assert.equal(a.wave,'R');
        assert.equal(a.energy,r.analysis.energy);
        assert.equal(a.settings.method,'B3LYP');
        assert.equal(!!a.settings.checked,prefix==='R');
        assert.deepEqual(levelReviews(a),prefix==='R'?[]:['settings-unverified']);
      }
    }
  }else{
    assert.throws(()=>readCalculation(text,s.sha256),s.id+' must not be archived');
    detail.explanation=reasons[s.reason];
    if(s.expect==='levels'){
      detail.levels=readEnergyLog(text);
      const only=readOrbitalTables(text,s.sha256);
      assert.deepEqual(only.levels,detail.levels);
      assert.equal(only.tableLines.length,detail.levels.spins?.length??1);
      assert(!only.item);
    }else{
      assert.throws(()=>readEnergyLog(text),s.id+' must not supply frontier levels');
      assert.throws(()=>readOrbitalTables(text),s.id+' must not supply quick rows');
    }
    if(s.expect==='coords'){
      const c=readLogCoordinates(text,s.sha256);
      assert.deepEqual(c.frontiers,[]);
      assert.throws(()=>calculationRecord(c));
      detail.coordinates={engine:c.engine,line:c.geometryLine,centres:c.centres.length,charge:c.charge,multiplicity:c.multiplicity};
    }else assert.throws(()=>readLogCoordinates(text,s.sha256),s.id+' must not supply coordinates');
    if(s.reason==='isotope-mass'){
      const preview=readIndependentLog(text,s.sha256),m=preview.massReview;
      assert.equal(m.line,103);
      const sites=m.isotopes.flatMap((a,i)=>a?[i+1]:[]);
      assert.deepEqual(sites,[1,2,3,4,5,6,11,12,15,16]);
      for(const site of sites){
        assert.equal(m.isotopes[site-1],13);
        assert.equal(m.rows[site-1][1],13.0033548);
      }
      assert.throws(()=>calculationRecord(preview));
      detail.independentOnly={sites,sourceLine:m.line,rows:m.rows};
    }
  }
  summary[s.expect]++;results.push(detail);
  // Keep each unmodified wrapper rejected above. Separately exercise
  // a derived, in-memory ORCA text ending at the recorded termination.
  if(s.reason==='mixed-trailer'){
    const stop=text.indexOf('\n',text.indexOf('ORCA TERMINATED NORMALLY'));
    assert.ok(stop>0);
    const cut=text.slice(0,stop),hash=sha(cut),entry={parent:s.id,sha256:hash};
    if(s.id==='s008'){
      // A doubly occupied level lies above the first singly occupied one.
      assert.throws(()=>readCalculation(cut,hash));
      entry.outcome='occupied-order-unsupported';
    }else{
      const r=readCalculation(cut,hash);
      assert.equal(r.analysis.wave,'RO');
      assert.equal(r.multiplicity,3);
      assert.equal(r.analysis.somo.length,2);
      entry.outcome='derived-only';entry.data=checkFull(s,cut,r);
    }
    derived.push(entry);
  }
}
// Independently read anchors for representative formats. Check both
// present and deliberately absent fields, in addition to the ledger above.
const get=id=>records.get(id),analysis=id=>get(id).analysis;
for(const [id,energy,minimum,g] of [
  ['r003',-2633.87767153,129.5512,-2633.811851],['r067',-74.9659011806,2169.7613,-74.959254],
  ['s012',-115.696606657377,320.94,-115.66833236],['s013',-114.376594190443,1188.7,-114.37110994],
  ['s014',-39.807569409846,378.73,-39.79746587],['s015',-117.838519450594,211.54,-117.78265278],
  ['s016',-153.818735794895,-200.77,-153.78742471]
]){
  const r=get(id),v=vibrationSummary(r);
  assert.equal(r.geometry,'opt');assert.ok(v.complete&&close(v.minimum,minimum),id);
  assert.equal(v.imaginary,minimum<0?1:0);assert.ok(close(r.analysis.energy,energy)&&close(r.analysis.thermal.g[1],g),id);
}
for(const [id,version] of [['r003','09 D.01'],['r067','16 A.03'],['r076','6.0.0']]){
  assert.equal(analysis(id).settings.version,version);
  if(id!=='r076')assert.equal(analysis(id).settings.medium,'unknown');
}
assert.equal(analysis('r076').job,2);
for(const [id,n,minimum] of [['r006',30,370.7936],['b010',54,52.7882],['b036',54,53.1981],
  ['b037',54,53.2048],['b069',60,45.66],['b094',60,43.87]]){
  assert.equal(analysis(id).modes.length,n);assert.equal(vibrationSummary(get(id)).minimum,minimum);
}
assert.equal(vibrationSummary(get('r032')).complete,false);
for(const [id,m] of [['s000',3],['s002',3],['s003',2],['o001',2]]){
  assert.equal(analysis(id).wave,'RO');assert.equal(analysis(id).somo.length,m-1);
}
assert.deepEqual(analysis('o001').somo,[-6.1676]);
for(const id of ['s014','r004'])assert.equal(analysis(id).wave,'U');
for(const [id,model,solvent] of [['r004','PCM','water'],['b053','CPCM','toluene'],['b055','PCM','toluene'],
  ['b057','SMD','toluene'],['b086','SMD','toluene'],['b113','SMD','toluene'],['b085','CPCM/COSMO'],
  ['b112','CPCM/COSMO'],['b084','CPCM'],['b111','CPCM'],['b054','unknown'],['b056','unknown']]){
  assert.equal(analysis(id).settings.medium,model,id);assert.equal(analysis(id).settings.solvent,solvent,id);
}
for(const [id,count,ev,f,at] of [['r005',10,5.2862,.0008,630],['r007',20,5.4086,0,7021],['b044',5,5.3351,.1707,643],
  ['b081',10,5.352,.005267213,3923],['b108',10,5.352,.00503839,3216],['s009',15,4.317,.000380032,1870],
  ['s010',30,1.907,.449817074,2752],['s011',4,4.025,0,1134]]){
  const a=analysis(id),p=a.transitions[0];
  assert.equal(a.transitions.length,count,id);assert.equal(p[3],ev);assert.equal(p[5],f);assert.equal(p[6],at);
}
assert.equal(analysis('r007').settings.response.type,'TDA');
assert.equal(analysis('b003').settings.response.states,12);
assert.equal(analysis('b003').transitions.length,24);
assert.equal(analysis('b081').transitions[5][5],null);
assert.deepEqual(analysis('b108').transitions[5],[3165,6,'triplet',3.129,396.2,0,3211]);
assert.equal(analysis('b034').transitions,undefined);
assert.equal(analysis('r046').settings.response,undefined);
assert.equal(analysis('r046').energyKind,'SCF');
assert.equal(analysis('r071').root,1);
for(const id of ['r074','s010']){
  assert.equal(analysis(id).root,undefined);assert.equal(analysis(id).energyKind,'final');
  assert.ok(analysis(id).warnings.includes('state'));
}
assert.equal(derived.length,5);
assert.deepEqual(summary,{full:171,coords:27,levels:3,reject:15});
if(process.argv.includes('--json'))console.log(JSON.stringify({summary,results,derived},null,2));
else console.log('216 SHA-256 checked public logs. Archive records 171, coordinates only 27, levels only 3, ordinary paths rejected 15 (2 support restricted isotope previews). Five separately derived inputs checked.');
