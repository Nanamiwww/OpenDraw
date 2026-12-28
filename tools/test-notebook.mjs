import assert from 'node:assert/strict';
import {nearestSample,sampleCurve} from '../frontend/dist/js/measured-plot.js';
import {ticks,plotName} from '../frontend/dist/js/lab-ticks.js';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {nativeText,legacyDrawing} from '../frontend/dist/js/native-file.js';
import {readNotebook,BATCH_FIELDS,emptyFields} from '../frontend/dist/js/notebook-data.js';
import {compoundStamp,serialCode,recordStates,newRecord,writeNumbers} from '../frontend/dist/js/compound-records.js';
import {curveView,curveStats,readXY,bandSummary,spectrumText,opticalPair,stokesShift,massDeviation,multiplets,validateBatch,protonCount,protonTarget} from '../frontend/dist/js/research-values.js';
import {composition,hrmsIons} from '../frontend/dist/js/chem.js';
await createRuntime();
const d=new Doc(),ids=addMolToDoc(d,smilesToMol('CCO')).atoms,comp=composition(d,ids);
const record=newRecord(d,ids,'1a');
const sample={...emptyFields(BATCH_FIELDS),batch:'sample A',source:'synthetic',appearance:'colorless liquid',amount:'70',unit:'mg',yield:'88.5'};
record.batches.push(sample);
const xy=readXY('Wavelength_nm\tIntensity\r\n400\t0.2\r\n399\t0.5\r\n398\t0.3');
record.spectra.push({name:'sample.csv',kind:'em',medium:'film',batch:'A',xy,digest:''});
d.notebook=[record];
const encoded=nativeText(d);
assert(encoded.includes('sample A'));
const round=Doc.fromJSON(JSON.parse(encoded));
assert.deepEqual(round.notebook,d.notebook);
assert.equal(recordStates(round)[0].stale,false);
assert.equal(d.extract({atoms:ids}).notebook,undefined);
assert.equal(legacyDrawing(d.toJSON()).notebook,undefined);
for(const id of ids)round.atoms.get(id).x+=49;
round.touchGeometry();assert.equal(recordStates(round)[0].stale,false);
round.atoms.get(ids[0]).iso=13;round.touch();
assert.equal(recordStates(round)[0].stale,true);
round.removeAtom(ids[0]);assert.equal(recordStates(round)[0].stale,true);
for(const i of ids.slice(1))round.removeAtom(i);
assert(recordStates(round)[0].orphan);assert(!round.isEmpty());
assert.throws(()=>readNotebook([record,record]));
assert.throws(()=>readNotebook([{...record,future:true}]));
assert.throws(()=>readNotebook([{...record,spectra:[{...record.spectra[0],xy:[1,2,3,NaN]}]}]));
for(const xy of [[1,2,1,3],[10,22,11,23,9,12]])
  assert.throws(()=>readNotebook([{...record,spectra:[{...record.spectra[0],xy}]}]));
const legacyBatch={...sample};delete legacyBatch.ionSource;delete legacyBatch.procedure;
assert.deepEqual(readNotebook([{...record,batches:[legacyBatch]}])[0].batches,[sample]);
for(const [first,num,expected] of [['A1',10,'A11'],['009',1,'010'],['2z',1,'2aa'],['1a',5,'1f']])
  assert.equal(serialCode(first,num),expected);
for(const smiles of ['COc1ccc(C(=O)O)cc1','CC(C)CCC(O)=O','C[C@H](O)C(=O)O','C/C=C/C','O=C1CCCC1']){
  const doc=new Doc(),ids=addMolToDoc(doc,smilesToMol(smiles)).atoms;
  doc.notebook=[newRecord(doc,ids,'Demo')];doc.touch();
  for(const mol of [doc,Doc.fromJSON(JSON.parse(nativeText(doc)))]){
    const valid=()=>assert.equal(recordStates(mol)[0].stale,false,smiles);
    valid();assert.equal(mol.notebook[0].stamp,compoundStamp(mol,ids.slice().reverse()));
    for(const a of mol.atoms.values())[a.x,a.y]=[a.y+12,-a.x+100];
    mol.touchGeometry();valid();
    mol.atoms.get(ids[0]).iso=13;mol.touch();assert(recordStates(mol)[0].stale,smiles);
  }
}
const r=recordStates(d)[0];
writeNumbers(d,[{row:r,code:'2c',locked:true}],false);
assert.equal(d.notebook[0].batches[0].source,'synthetic');
assert.deepEqual(readXY('x,y\n399,1\n400,2'),[399,1,400,2]);
assert.deepEqual(readXY('400,5;0,8\n401,5;1,2'),[400.5,.8,401.5,1.2]);
for(const bad of ['1,2,3\n2,3,4','1,2\n2,','1 7\n2 4\n1 6','λ (µm),I\n1,2\n2,3','1 7\n1 8','1 NaN\n2 4'])assert.throws(()=>readXY(bad),bad);
assert.deepEqual(curveView(xy,true),[400,.4,399,1,398,.6]);assert.equal(curveStats(xy).peak,399);
assert.equal(xy[3],.5);assert.throws(()=>curveView([5,-2,6,0],true));
for(const h of ['Time (s),Counts','Wavelength (um),AU','波数,信号','NaN,NaN','x_cm^-1,y','Mass (m/z),I','Energy (keV),Counts']){
  assert.throws(()=>readXY(h+'\n400,2\n401,3'),h);
}
assert.deepEqual(readXY(spectrumText(Buffer.from('\uFEFF波长,强度\n400,2\n401,3','utf16le'))),[400,2,401,3]);
assert.throws(()=>spectrumText(new Uint8Array([0xc0,0xee,0x80])));
const ideal=[400,0,410,.5,420,1,430,.5,440,0];
assert.deepEqual(bandSummary(ideal),{peak:420,max:1,width:20});
assert.deepEqual(bandSummary([440,0,420,1,400,0]),{peak:420,max:1,width:20});
for(const a of [[1,0,2,1,3,1,4,0],[1,0,2,1],[1,-2,2,-1,3,-3]])assert.equal(bandSummary(a).peak,null);
for(const a of [[1,0,2,1,3,.9],[1,0,2,1,3,0,4,.9,5,0],[1,0,2,.5,3,.5,4,1,5,0]])
  assert.equal(bandSummary(a).width,null);
const ea={s:{...record.spectra[0],kind:'abs',xy:ideal,name:'a.csv'},owner:record};
const eb={s:{...record.spectra[0],name:'b.csv'},owner:record};
assert.deepEqual(opticalPair([eb,ea],record),{absorption:'420',emission:'399',batch:'A',medium:'film',source:'a.csv + b.csv'});
for(const entry of [{...eb,owner:{}},...['batch','medium'].map(key=>({...eb,s:{...eb.s,[key]:'diff'}})),ea])
  assert.equal(opticalPair([ea,entry],record),null);
assert.equal(stokesShift(400,500).wavenumber,5000);
assert.equal(stokesShift('',500),null);
assert.ok(Math.abs(massDeviation(500,500.002)-4)<1e-8);assert.equal(massDeviation(100,''),null);
const peaks=multiplets('7.2 4 8x2',400);
assert.deepEqual(peaks.map(p=>p.y),[1,2,1]);
assert.ok(Math.abs(peaks[0].x-peaks[1].x-.02)<1e-9);
assert.equal(multiplets('3.2 2 8.7 2.4',500).length,4);
assert.throws(()=>multiplets('3.2 2 8.7x13',500));
assert.equal(protonCount('1.0 (t, 3H), 3.4 (q, J = 6.7 Hz, 2H)'),5);
assert.equal(protonCount('δ 7.32（d，J = 8.4 Hz，2H），3.4（s，1H）。'),3);
assert.equal(protonCount('7,11 (dd, 1,5 H), 6,12 (m, 2,5H)'),4);
assert.deepEqual(multiplets('7,2 4 8,0x2','400,0'),peaks);
assert.deepEqual(stokesShift('400,5','500,5'),stokesShift(400.5,500.5));
assert.equal(massDeviation(100,'100,001'),massDeviation(100,'100.001'));
assert.equal(massDeviation(100,'1,0,0'),null);
const ion=hrmsIons(comp)[0],b={...sample,ion:ion.label,found:(ion.mz*1.000002).toFixed(8),proton:'3.4 (q, J=6.7Hz, 2H)'};
assert.ok(Math.abs(massDeviation(ion.mz,b.found)-2)<.0002);
assert.equal(protonCount(b.proton),2);
assert.equal(protonTarget(comp),6);
assert.equal(protonTarget({counts:{H:8},isoMass:[{el:'H',iso:2},{el:'H',iso:3},{el:'C',iso:13}]}),6);
assert.equal(protonTarget({counts:{H:2},isoMissing:['10H']}),null);
assert.throws(()=>validateBatch({...b,purity:'105'}));
for(const reverse of [true,false]){
  const pairs=Array.from({length:100000},(_,i)=>[i+10,i===45678?9:i===45679?-7:0]);
  const xy=(reverse?pairs.reverse():pairs).flat();
  for(const w of [0,10,12.51,1024,45688,99994.22,200000]){
    assert.equal(xy[nearestSample(xy,w)],Math.max(10,Math.min(100009,Math.round(w))));
  }
  const kept=sampleCurve(xy,x=>x/180);
  assert(kept.length<2300&&kept.every((k,j)=>j===0||k>kept[j-1]));
  for(const y of [-7,9])assert(kept.some(k=>xy[k+1]===y));
}
assert.deepEqual(ticks(0,14,7),[0,2,4,6,8,10,12,14]);
assert.deepEqual(ticks(-.01,.01,4),[-.01,-.005,0,.005,.01]);
for(const [a,b] of [[2.9302,7.253],[1e-8,1e-7],[-2e8,3e9],[1,1.000001]]){
  const labels=ticks(a,b,5);
  assert(labels.length>=2&&labels.length<=9&&labels.every((v,i)=>v>=a&&v<=b&&(!i||v>labels[i-1])));
}
assert.match(plotName('S12-'+'sample'.repeat(19)+'-B02.tsv',200),/^S12.+….*B02\.tsv$/u);
console.log('Notebook, archives, numbering, data isolation, HRMS, NMR, spectra and data guards passed.');
