import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc, FORMAT, FORMAT_VERSION} from '../frontend/dist/js/model.js';
import {nativeText, openEnvelope, legacyDrawing, features, parseDrawingText} from '../frontend/dist/js/native-file.js';
import {analysisGroups,material} from '../frontend/dist/js/stoichiometry.js';
import {formulaDifference} from '../frontend/dist/js/structure-order.js';
import {inspectorScope,ratioComposition} from '../frontend/dist/js/composition-scope.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {SOLVATE_FIELD} from '../frontend/dist/js/solvate.js';
await createRuntime();
const d=Doc.fromJSON(JSON.parse(fs.readFileSync('examples/reaction-worksheet.chemdoc')));
const saved=JSON.parse(nativeText(d));
assert.equal(FORMAT_VERSION,2);
assert.deepEqual(parseDrawingText(JSON.stringify(saved)),saved);
assert.deepEqual(parseDrawingText('{"texts":[]}'),{texts:[]});
for(const input of [{},{format:'FutureDrawing',atoms:[]},{format:FORMAT,atoms:'invalid'},
  {format:FORMAT,atoms:[],texts:null},{atoms:[],version:99},{format:'OpenDraw.Document'}])
  assert.throws(()=>parseDrawingText(JSON.stringify(input)));
assert(!saved.atoms && saved.format!==FORMAT);
assert(features(saved.drawing).includes('worksheet'));
assert.deepEqual(JSON.parse(JSON.stringify(Doc.fromJSON(saved).toJSON())),saved.drawing);
assert.throws(()=>openEnvelope({...saved,requires:['future']}));
assert.throws(()=>openEnvelope({...saved,requires:[]}));
assert.throws(()=>openEnvelope({...saved,additionalMetadata:{}}));
assert.throws(()=>openEnvelope({...saved,drawing:{...saved.drawing,atoms:null}}));
const legacy=legacyDrawing(saved.drawing);
assert.deepEqual(features(legacy),[]);
assert.equal(legacy.format,FORMAT);
assert.deepEqual(legacy.texts.map(t=>t.text),saved.drawing.texts.map(t=>t.text));
assert.equal(d.toJSON().measurements.length,4);
assert.equal(JSON.parse(nativeText(new Doc())).format,FORMAT);
assert.equal(inspectorScope(d).sum,undefined);
const groups=analysisGroups(d);
assert.deepEqual(groups.map(r=>r.ordinal),[1,2,3,4]);
assert.deepEqual(analysisGroups(d,[groups[2].atoms[0]]).map(r=>r.key),[groups[2].key]);
assert.equal(analysisGroups(d,[groups[2].atoms[0]])[0].ordinal,3);
assert.equal(formulaDifference({C:2,H:3,Cl:1},{C:2,H:4}),'−H +Cl');
assert.equal(formulaDifference({'13C':1,charge:1},{C:1}),'−C +[13C] Δq +1');
assert.equal(ratioComposition(d,d.fragments(),[0,1,1,1]),null);
function record(s,ratio){
  const doc=new Doc(),m=smilesToMol(s);
  m.props=ratio?[[SOLVATE_FIELD,ratio]]:[['Batch','demo']];
  addMolToDoc(doc,m,{});
  return doc;
}
for(const [s,decl,formula] of [
  ['CC.O','water 1','C2H8O'],['CC.CC.O','water 1/2','C4H14O'],['CC.O','water 1/2',undefined],
  ['CC.O','water 2',undefined],['CC.O','water 3/2',undefined],['CC.O',null,undefined],
  ['[Na+].[Cl-]',null,'ClNa'],['[Ca+2].[Cl-]',null,undefined],['[Ca+2].[Cl-].[Cl-]',null,'CaCl2']
]){
  const doc=record(s,decl),entry=analysisGroups(doc)[0];
  assert.equal(material(doc,entry).formula,formula,s+' '+decl);
  assert.equal(!!inspectorScope(doc).sum,!!formula,s+' '+decl);
}
console.log('Document scope, explicit salts/solvates, ordinal identity, legacy and protected files passed.');
