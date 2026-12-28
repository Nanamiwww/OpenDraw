// Real native reader and writer, mixed across unrelated document features.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc,FORMAT} from '../frontend/dist/js/model.js';
import {readRegions} from '../frontend/dist/js/publication-data.js';
import {newRecord,recordStates} from '../frontend/dist/js/compound-records.js';
import {readNotebook} from '../frontend/dist/js/notebook-data.js';
import {features,nativeText,legacyDrawing} from '../frontend/dist/js/native-file.js';
import {officeData,officeOptions,officeWriteText} from '../frontend/dist/js/office-copy.js';
import {templateDrawing} from '../frontend/dist/js/reaction-templates.js';
import {yieldAlerts} from '../frontend/dist/js/yield-status.js';

await createRuntime();
const load=name=>Doc.fromJSON(JSON.parse(readFileSync(new URL('../examples/'+name+'.chemdoc',import.meta.url))));
const route=load('linked-yield'),[sample]=load('synthetic-record').notebook;
const ids=route.yieldLinks[0].ids;
const rec=newRecord(route,ids,'P01');
rec.batches=[{...sample.batches[0],notes:'PRIVATE-NOTE'}];
rec.optical=sample.optical;
rec.spectra=sample.spectra.map(s=>({...s,name:'PRIVATE-CURVE'}));
route.notebook=readNotebook([rec]);
route.regions=readRegions([{atoms:ids,texts:[],arrows:[],graphics:[],name:'PRIVATE-CROP',
  format:'svg',white:false,width:4,dpi:600}]);
route.touch();

const source=JSON.parse(nativeText(route));
assert.deepEqual(source.requires,['worksheet','conditions','reaction','notebook','regions','yields']);
let d=route;
for(let i=0;i<10;i++){
  d=Doc.fromJSON(JSON.parse(nativeText(d)));
  assert.deepEqual(JSON.parse(nativeText(d)),source);
  assert.equal(yieldAlerts(d).length,0);
  assert.equal(recordStates(d).find(r=>r.record).stale,false);
}
const fragment=d.extract(Object.fromEntries(['atoms','texts','arrows','graphics'].map(k=>[k,[...d[k].keys()]])));
const part=d.extract({atoms:ids});
assert.equal(officeWriteText(d),null);
const copy=Doc.fromJSON(structuredClone(source));
copy.regions=[];
assert.equal(officeWriteText(copy),null);
copy.notebook=[newRecord(copy,ids,'Label-01')];
assert(!JSON.parse(officeWriteText(copy)).drawing.notebook);
assert.doesNotMatch(JSON.stringify(officeData(d,{...fragment,...d.toJSON()},{})),/PRIVATE-/);
const compatible=legacyDrawing(d.toJSON());
assert.deepEqual(features(compatible),[]);
assert.deepEqual(compatible.texts.map(t=>t.text),source.drawing.texts.map(t=>t.text));
assert.equal(Doc.fromJSON(compatible).atoms.size,d.atoms.size);
const template=templateDrawing(fragment);
assert(!JSON.stringify(template).includes('85.1%'));
for(const v of [compatible,template,part,fragment])assert.doesNotMatch(JSON.stringify(v),/PRIVATE-|"(?:measurements|yieldLinks|regions|notebook)":/);
assert(officeOptions(d,fragment,false).older);
assert(officeOptions(d,fragment).table);
assert(!officeOptions(d,part).table);
for(const records of [false,true])for(const table of [false,true])for(const legacy of [false,true]){
  for(const data of [fragment,part]){
    const result=officeData(d,data,{records,table,legacy});
    for(const v of [result.doc,result.fragment])assert.doesNotMatch(v,/PRIVATE-|"(?:notebook|regions)":/);
    const object=Doc.fromJSON(JSON.parse(result.doc));
    const attached=data===fragment&&table&&!legacy;
    assert.equal(object.measurements.size,attached?4:0);
    assert.equal(object.yieldLinks.length,attached?1:0);
    assert.equal(object.atoms.size,data.atoms.length);
    assert.equal(JSON.parse(result.doc).format===FORMAT,legacy||data===part);
    assert.doesNotMatch(result.fragment,/"(?:measurements|yieldLinks)":/);
  }
}
assert.deepEqual(JSON.parse(nativeText(d)),source);
const changed=Doc.fromJSON(structuredClone(source));
changed.atoms.get(ids[0]).iso=13;
changed.touch();
assert(recordStates(changed).find(r=>r.record).stale);
assert.equal(yieldAlerts(changed).length,1);
assert.equal(changed.texts.get(changed.yieldLinks[0].id).text,d.texts.get(d.yieldLinks[0].id).text);
for(const id of ids)changed.removeAtom(id);
assert(recordStates(changed).find(r=>r.record).orphan);
assert.deepEqual(Doc.fromJSON(JSON.parse(nativeText(changed))).notebook,d.notebook);
for(const k of ['measurements','yieldLinks','regions','notebook']){
  const bad=structuredClone(source);
  bad.drawing[k][0].future={data:'unknown'};
  assert.throws(()=>Doc.fromJSON(bad),k);
}
for(const change of [
  r=>r.notebook[0].batches[0].unrecognized=true,
  r=>r.notebook[0].spectra[0].xy[0]=r.notebook[0].spectra[0].xy[2],
  r=>r.yieldLinks[0].value='32.5%',
  r=>r.measurements[0].ids.push(987654),
  r=>r.arrows[0].rxn[0][0][0]=987654,
  r=>r.texts.find(t=>t.parts).parts.push(0),
]){
  const bad=structuredClone(source);
  change(bad.drawing);
  assert.throws(()=>Doc.fromJSON(bad));
}
console.log('Mixed document passed 10 save cycles, 16 Office transfers, template, identity and loss checks.');
