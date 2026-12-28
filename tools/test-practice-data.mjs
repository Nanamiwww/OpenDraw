// Synthetic practice files are part of the user-facing workflow.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText} from '../frontend/dist/js/native-file.js';
import {seriesProducts} from '../frontend/dist/js/substituents.js';
import {recordStates} from '../frontend/dist/js/compound-records.js';
import {composition,hrmsIons} from '../frontend/dist/js/chem.js';
import {savedYield,yieldAlerts} from '../frontend/dist/js/yield-status.js';
import {readCoordinateFile} from '../frontend/dist/js/conformer-data.js';
import {fitTitration,speciation} from '../frontend/dist/js/ionization.js';
import {bandSummary,massDeviation,protonCount,validateBatch,readXY,stokesShift} from '../frontend/dist/js/research-values.js';

await createRuntime();
const read=f=>fs.readFileSync(new URL('../examples/'+f,import.meta.url));
function drawing(name){
  const json=JSON.parse(read(name+'.chemdoc')),doc=Doc.fromJSON(json);
  assert.deepEqual(JSON.parse(nativeText(doc)),json);
  return doc;
}
const core=drawing('series-sites');
const products=seriesProducts(core,[...core.atoms.keys()],'ID R1 R2\n1a H H\n1b F H\n1c Cl H\n1d Br H\n1e OMe H\n1f CN H');
assert.deepEqual(products.map(p=>p.formula),['C6H6','C6H5F','C6H5Cl','C6H5Br','C7H8O','C7H5N']);
const record=drawing('synthetic-record'),[state]=recordStates(record),rec=state.record;
assert(!state.stale&&!state.orphan);
const batch=rec.batches[0],ion=hrmsIons(composition(record,rec.ids)).find(i=>i.label===batch.ion);
validateBatch(batch);
assert.equal(protonCount(batch.proton),8);assert(Math.abs(massDeviation(ion.mz,batch.found)-2)<.005);
for(const [i,s] of rec.spectra.entries()){
  const raw=read(s.name);
  assert.equal(createHash('sha256').update(raw).digest('hex'),s.digest);
  assert.deepEqual(readXY(raw.toString('utf8')),s.xy);
  assert.deepEqual(bandSummary(s.xy),[{peak:400,width:36,max:.8},{peak:500,width:56,max:1.2}][i]);
}
assert.equal(stokesShift(...rec.spectra.map(s=>bandSummary(s.xy).peak)).wavenumber,5000);
const route=drawing('linked-yield'),arrow=[...route.arrows.values()][0];
assert.equal(savedYield(route,arrow).value,'85.1%');
assert.equal(yieldAlerts(route).length,0);
[...route.measurements.values()].find(r=>r.amount==='75').amount='70';
route.touch();
assert.equal(savedYield(route,arrow).value,'79.4%');
assert.match(yieldAlerts(route)[0].label,/85\.1%.*79\.4%/);
const fit=fitTitration(read('simulated-titration.tsv').toString());
assert(Math.abs(fit.pKa-4.65)<.0001);
assert.equal(speciation('acid',4.65,4.65,2).logD.toFixed(3),'1.699');
const [mol]=readCoordinateFile(read('lactic-acid-3d.sdf').toString());
assert.equal(mol.atoms.length,12);assert.equal(mol.bonds.length,11);
assert.equal(read('carbon-skeleton.png').subarray(0,8).toString('hex'),'89504e470d0a1a0a');
console.log('Practice cases verified: series, record, spectra, yield, titration and 3D coordinates.');
