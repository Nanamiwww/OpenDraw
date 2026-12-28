// Synthetic coordinates and inert orbital tables. The parser, graph matching
// and notebook round trip run here, without invoking a quantum engine.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {withMol} from '../frontend/dist/js/rdkit.js';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {recordStates,newRecord} from '../frontend/dist/js/compound-records.js';
import {chemicalIndex} from '../frontend/dist/js/chemical-index.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {readNotebook} from '../frontend/dist/js/notebook-data.js';
import {calculationRecord,xyzText} from '../frontend/dist/js/calculation-data.js';
import {calculationTarget,matchCoordinates,assignedCalculation} from '../frontend/dist/js/calculation-match.js';
import {appendCalculation,calculationBytes} from '../frontend/dist/js/calculation-records.js';
import {readCalculation,readIndependentLog,auEV,xyzData} from '../frontend/dist/js/calculation-log.js';
import {calculationTable} from '../frontend/dist/js/calculation-report.js';
import {orbitalCoordinates} from '../frontend/dist/js/orbital-session.js';
import {provisionalGeometry} from '../frontend/dist/js/orbital-data.js';
import {computedLevels,deskIndex} from '../frontend/dist/js/series-data.js';
import {deskResults} from '../frontend/dist/js/series-pages.js';
import {researchFiles} from '../frontend/dist/js/series-figures.js';
import {checkedBackup} from '../frontend/dist/js/picture-archive.js';

await createRuntime();
const hash=s=>createHash('sha256').update(s).digest('hex');
const xyz=c=>calculationRecord({engine:'XYZ',geometry:'XYZ',charge:0,multiplicity:1,
  centres:xyzData(xyzText(c)).centres,frontiers:[],digest:hash(xyzText(c)),label:''});
const target=smiles=>calculationTarget({smiles});
const pair=(a,b)=>[target(a),target(b)];
const alkene=pair('F/C=C/F','F/C=C\\F');
const tetra=pair('F[C@@H](Cl)Br','F[C@H](Cl)Br');
const sulfoxide=pair('F[S@@](=O)Cl','F[S@](=O)Cl');
const diff=/坐标与所选结构/;
let accepted=0,rejected=0;
function check(targets,r,index){
  for(const [i,t] of targets.entries()){
    assert.ok(t);
    if(i===index){
      assert.deepEqual(assignedCalculation(t,r).centres,r.centres);
      assert.deepEqual(matchCoordinates(t,r).conformers[0].xyz,r.centres.map(p=>p.slice(1)));
      accepted++;
    }else{
      assert.throws(()=>matchCoordinates(t,r),diff);
      // Confirming an electronic state cannot override a geometry mismatch.
      assert.throws(()=>assignedCalculation(t,r,true),diff);
      rejected++;
    }
  }
}
// Proper rotations, a translation larger than V2000 fields, and a change
// of atom order. The transformed structures must retain their handedness.
function moved(c){
  return c.map(([el,x,y,z])=>[el,12345+(.8*x-.6*y),-23456+(.36*x+.48*y-.8*z),34567+(.48*x+.64*y+.6*z)]).reverse();
}
function cases(targets,c,index){
  for(const coordinates of [c,c.toReversed(),moved(c)])check(targets,xyz(coordinates),index);
}
const df=(y,z)=>[['C',-.66,0,0],['C',.66,0,0],['F',-1.30,1.15,0],
  ['F',1.30,y,z],['H',-1.20,-.92,0],['H',1.20,-.8*y,-.8*z]];
const c4=x=>[['C',0,0,0],['H',1,0,0],['F',0,1.2,0],['Cl',0,0,1.77],['Br',x,-1.1,-1.2]];
const s3=z=>[['F',1.1,.9,.5],['S',0,0,0],['O',-1.1,.9,.5],['Cl',0,-1.2,z]];
const reflected=c=>c.map(([e,x,y,z])=>[e,-x,y,z]);
const cb=[[1,2,2],[1,3,1],[2,4,1],[1,5,1],[2,6,1]];
const ct=[[1,2,1],[1,3,1],[1,4,1],[1,5,1]];
const cs=[[2,1,1],[2,3,2],[2,4,1]];
const field=n=>String(n).padStart(3);
function sdf(c,bonds){
  return ['geometry','     RDKit          3D','',field(c.length)+field(bonds.length)+'  0  0  0  0  0  0  0  0999 V2000',
    ...c.map(([el,...p])=>p.map(x=>x.toFixed(4).padStart(10)).join('')+' '+el.padEnd(3)+' 0  0  0  0  0  0  0  0  0  0  0  0'),
    ...bonds.map(b=>b.map(field).join('')+'  0'),'M  END','$$$$',''].join('\n');
}
function preview(block,uncertain){
  const m=orbitalCoordinates(block,'sdf');
  assert.equal(m.unassigned,Number(uncertain));
  assert.equal(!!provisionalGeometry(m),uncertain);
  if(uncertain)assert.throws(()=>orbitalCoordinates(block+block,'sdf'),/候选预览/);
  else assert.equal(orbitalCoordinates(block+block,'sdf').conformers.length,2);
}

for(const sign of [-1,1]){
  const expected=sign===-1?0:1;
  // Well-defined but strongly twisted controls exclude a fixed angular cutoff.
  for(const [y,z] of [[1.15*sign,0],[.15*sign,1.14],[.002*sign,1.15]]){
    cases(alkene,df(y,z),expected);preview(sdf(df(y,z),cb),false);
  }
  for(const y of [0,1e-5,-1e-5,.0001,-.0001]){
    const c=df(y,1.15*sign);
    cases(alkene,c,-1);preview(sdf(c,cb),true);
  }
  const axis=df(sign*1.15,0);
  axis[3]=['F',1.98,sign*1e-5,0];
  cases(alkene,axis,-1);preview(sdf(axis,cb),true);
}
// For these four different substituents the defining pair is Br / I,
// independent of the order in which the lower-priority atoms are written.
const substituted=pair('F/C(Br)=C(I)/Cl','F/C(Br)=C(I)\\Cl');
for(const [y,z,index] of [[1,0,0],[-1,0,1],[0,1,-1],[.00003,-1,-1]]){
  const c=[['C',-.66,0,0],['C',.66,0,0],['F',-1.3,1.15,0],['Br',-1.62,-1.62,0],
    ['I',1.725,1.79*y,1.79*z],['Cl',1.54,-1.485*y,-1.485*z]];
  cases(substituted,c,index);
  preview(sdf(c,[[1,2,2],[1,3,1],[1,4,1],[2,5,1],[2,6,1]]),index<0);
}
// Retain the higher precision of V3000 records. A tiny nonzero displacement
// is still ambiguous at the conversion precision used for association.
const v3=withMol(sdf(df(0,1.15),cb),m=>m.get_v3Kmolblock(),{removeHs:false})
  .replace('1.300000 0.000000 1.150000','1.300000 0.0000167 1.150000');
assert.match(v3,/0\.0000167/);preview(v3.trimEnd()+'\n$$$$\n',true);

for(const [i,c] of [c4(-1),reflected(c4(-1))].entries()){
  cases(tetra,c,i);preview(sdf(c,ct),false);
}
// Three ligands in the plane of the central atom, or a fourth ligand
// on the same side of a face, can still produce a definite toolkit tag.
for(const x of [0,-1e-5,.0001,.001,1]){
  cases(tetra,c4(x),-1);preview(sdf(c4(x),ct),true);
}
for(const [i,c] of [s3(-1.65),s3(1.65)].entries()){
  cases(sulfoxide,c,i);preview(sdf(c,cs),false);
}
for(const z of [-2/3,-2/3+1e-5]){
  cases(sulfoxide,s3(z),-1);preview(sdf(s3(z),cs),true);
}
const lactic=JSON.parse(readFileSync('tools/fixtures/conformers/lactic.json','utf8'));
const centres=lactic.atoms.map(([el],i)=>[el,...lactic.conformers[0].xyz[i]]);
const twins=pair(lactic.smiles,'C[C@@H](O)C(=O)O');
cases(twins,centres,0);cases(twins,reflected(centres),1);

// Both orbital-table readers retain the original geometry for independent
// inspection. None of these artificial values is reference physical data.
const levels=Array.from({length:16},(_,i)=>i-16);
function logs(c){
  const z={C:6,F:9,H:1};
  return [
    ['#P HF/STO-3G SP','------',' Charge = 0 Multiplicity = 1',' Standard orientation:',
      '----------',' Center Atomic Atomic Coordinates (Angstroms)',' Number Number Type X Y Z','----------',
      ...c.map(([el,...p],i)=>[i+1,z[el],0,...p].join(' ')),'----------',' SCF Done:  E(RHF) = -250.0 A.U.',
      ...[0,4,8,12].map(i=>' Alpha occ. eigenvalues -- '+levels.slice(i,i+4).map(v=>v.toFixed(5)).join(' ')),
      ' Alpha virt. eigenvalues -- 0.5','Normal termination of Gaussian 16'].join('\n'),
    ['CARTESIAN COORDINATES (ANGSTROEM)','--------',...c.map(p=>p.join(' ')),'',
      ' Total Charge Charge .... 0',' Multiplicity Mult .... 1','ORBITAL ENERGIES',' NO OCC E(Eh) E(eV)',
      ...[...levels,.5].map((v,i)=>[i,i<16?2:0,v,v*auEV].join(' ')),'','FINAL SINGLE POINT ENERGY -250.0',
      '   ****ORCA TERMINATED NORMALLY****','TOTAL RUN TIME: 1 s'].join('\n')
  ];
}
for(const [y,z,index] of [[-1.15,0,0],[1.15,0,1],[0,1.15,-1],[0,-1.15,-1],[1e-5,1.15,-1]]){
  for(const text of logs(df(y,z))){
    const r=readCalculation(text,hash(text));
    check(alkene,r,index);
    for(const only of [false,true]){
      const p=readIndependentLog(text,r.digest,only);
      assert.deepEqual(p.centres,r.centres);
      assert.match(calculationTable(p,{independent:true}),/Unassigned candidate only/);
    }
  }
}

function drawing(smiles){
  const doc=new Doc();
  addMolToDoc(doc,smilesToMol(smiles),{center:{x:0,y:0}});
  const row=recordStates(doc)[0];
  return {doc,row,t:calculationTarget(chemicalIndex(doc,row))};
}
assert.equal(drawing('FC=CF').t,null);
const reopen=doc=>Doc.fromJSON(parseDrawingText(nativeText(doc,Doc.fromJSON)));
for(const [i,{smiles}] of alkene.entries()){
  const {doc,row,t}=drawing(smiles),record=newRecord(doc,row.atoms,'T1');
  const normal=xyz(df(i?1.15:-1.15,0)),old=xyz(df(0,1.15));
  const {text,digest}=await calculationBytes(new File([xyzText(old.centres)],'geometry.xyz'));
  assert.deepEqual(xyzData(text),{centres:old.centres,candidate:false});
  assert.equal(digest,old.digest);
  appendCalculation(record,assignedCalculation(t,normal));
  assert.throws(()=>appendCalculation(record,assignedCalculation(t,old,true)),diff);
  assert.equal(record.calculations.length,1);
  // Simulate an older document with a questionable record. Never discard
  // or rewrite that evidence on load. Rechecking it must fail closed.
  record.calculations.push({...old,assignment:{...record.calculations[0].assignment}});
  doc.notebook=readNotebook([record]);doc.touch();
  const back=reopen(doc),saved=recordStates(back)[0];
  assert.equal(saved.stale,false);
  assert.deepEqual(saved.record.calculations,record.calculations);
  const actual=calculationTarget(chemicalIndex(back,saved));
  matchCoordinates(actual,saved.record.calculations[0]);
  assert.throws(()=>matchCoordinates(actual,saved.record.calculations[1]),diff);
  assert.throws(()=>assignedCalculation(actual,saved.record.calculations[1],true),diff);
}
console.log('Stereo assignments, candidate isolation, log previews and archive round trips passed.',{accepted,rejected});

// The desk must independently recheck historical entries when a user opens
// the levels tab or exports it. The source document stays byte-for-byte intact.
{
  const {doc,row,t}=drawing(alkene[0].smiles),record=newRecord(doc,row.atoms,'E1');
  const sample=logs(df(-1.15,0))[1];
  const source=['Program Version 6.1.1 - RELEASE -','| 1> ! HF STO-3G SP','| 2> * xyz 0 1',
    '---- Orbital basis set information ----','Your calculation utilizes the basis: STO-3G',sample].join('\n');
  const attach=txt=>assignedCalculation(t,readCalculation(txt,hash(txt)),true);
  const normal=attach(source);
  const legacy=structuredClone(normal);
  delete legacy.analysis;delete legacy.assignment;
  const changed=source.replace('* xyz 0 1','* xyz -1 2').replace('basis: STO-3G','basis: def2-SVP');
  const discrepancy=txt=>txt.replace('****ORCA','Electronic energy ... -249.999 Eh\n****ORCA');
  const wrong=readCalculation(logs(df(0,1.15))[1]);
  wrong.assignment={...normal.assignment};
  const second=attach(logs(df(-.15,1.14))[0]);
  const archived={...second,archivedFrom:'other'};
  const list=[normal,wrong,attach(changed),attach(discrepancy(source)),attach(discrepancy(changed)),legacy,archived,second];
  function prepare(calculations){
    doc.notebook=readNotebook([{...record,calculations}]);doc.touch();
    const loaded=reopen(doc),rows=deskIndex(loaded).rows;
    assert.equal(rows.length,1);
    Object.assign(rows[0],{names:{},ions:[],properties:{}});
    return {loaded,rows};
  }
  async function exported({loaded,rows}){
    const bytes=Buffer.from(await researchFiles(loaded,rows,{measurements:true,levels:true}));
    checkedBackup(bytes,'Compounds.tsv');
    const at=bytes.indexOf('Orbitals.tsv')-30;
    assert.ok(at>0);assert.equal(bytes.readUInt32LE(at),0x04034b50);
    const start=at+30+bytes.readUInt16LE(at+26);
    const text=bytes.toString('utf8',start,start+bytes.readUInt32LE(at+18));
    return text.replace(/^\uFEFF/,'').trimEnd().split('\r\n').map(s=>s.split('\t'));
  }
  const flagged=prepare([attach(source.replace('basis: STO-3G','basis: ma-def2-SVP')),
    attach(source.replace('* xyz 0 1','*xyz 0 1\n| 3> *xyz -1 2')),
    attach(source.replace('* xyz 0 1','*xyzfile 1 2 example.xyz'))]);
  const unresolved=await exported(flagged);
  assert.deepEqual(unresolved.slice(1).map(v=>v.at(-1)),['basis-unverified','state-unverified','state-conflict']);
  for(const v of unresolved.slice(1))assert.deepEqual(v.slice(8,12),['','','','']);
  const valid=await exported(prepare([normal,legacy,second]));
  assert.deepEqual(valid[0],['ID','Calculation','Engine','Geometry','Solvent','Charge','Multiplicity','Spin',
    'HOMO_eV','LUMO_eV','Gap_eV','Method_basis_dispersion','Mass_evidence']);
  assert.equal(valid[2].at(-1),'legacy-unverified');
  const {loaded,rows}=prepare(list),before=nativeText(loaded,Doc.fromJSON);
  const values=computedLevels(rows[0],loaded);
  assert.deepEqual(values.map(v=>v.index),[1,2,3,4,5,6,8]);
  assert.deepEqual(values.map(v=>v.review),[undefined,['geometry-unverified'],['basis-conflict','state-conflict'],
    ['energy-conflict'],['basis-conflict','state-conflict','energy-conflict'],undefined,undefined]);
  assert.equal(values[5].mass,'legacy-unverified');
  for(const v of values)assert.equal(Number.isFinite(v.h),!v.review);
  const h=(tag,attrs,...args)=>({tag,attrs,children:args.flat(Infinity)});
  const page=deskResults({doc:loaded,rows,h,tab:'levels',active:()=>true});
  const labels=JSON.stringify(page);
  for(const key of ['待核对','基组','电子态','能量','旧记录未核对原子质量'])assert.ok(labels.includes(key),key);
  assert.equal(labels.match(/"class":"warntext"/g)?.length,4);
  const mixed=await exported({loaded,rows});
  assert.deepEqual(mixed[0],[...valid[0],'Review']);
  assert.deepEqual(mixed.slice(1).map(r=>+r[1]),values.map(v=>v.index));
  for(const [i,v] of values.entries()){
    const line=mixed[i+1];
    if(v.review){
      assert.deepEqual(line.slice(4,12),Array(8).fill(''));
      assert.equal(line[13],v.review.join(', '));
    }else{
      const plain=valid[[1,6,8].indexOf(v.index)+1];
      assert.deepEqual(line.slice(2,13),plain.slice(2));
    }
  }
  assert.equal(nativeText(loaded,Doc.fromJSON),before);
}
console.log('Series levels, review warnings, unchanged valid TSV fields and mixed-record ZIP checked.');
