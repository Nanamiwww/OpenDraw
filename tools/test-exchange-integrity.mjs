import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {reactionDrawing} from '../frontend/dist/js/reaction-input.js';
import {smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {exportScope} from '../frontend/dist/js/exporter.js';
import {encodeExchange,exportConcern,exchangeDiff,verifyExchange,prepareExchangeCheck,chemicalLoss} from '../frontend/dist/js/exchange.js';
import {imageWithGraph,embeddedGraph} from '../frontend/dist/js/image-graph.js';
import {defineUnit} from '../frontend/dist/js/polymer.js';
import {samePositions} from '../frontend/dist/js/exchange-layout.js';
await createRuntime();
const scope=doc=>exportScope({doc},false);
function drawing(s){
  const d=new Doc();addMolToDoc(d,smilesToMol(s));return d;
}
const clone=d=>Doc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
const diff=(a,b)=>exchangeDiff(a,scope(a),{doc:b});
const state=(d,key)=>d.rows.find(r=>r.key===key)?.state;
const step=reactionDrawing(['[CH3:1][CH2:2]O>Cl>[CH3:1][CH:2]=O']).doc;
for(const v of ['V2000','V3000']){
  const report=verifyExchange(step,scope(step),'rxn',{molVersion:v});
  assert.ok(!chemicalLoss(report,'rxn'),JSON.stringify(report));
  for(const k of ['graph','mapped','assigned','participants'])assert.equal(state(report,k),'same',k);
}
// Reversing a single arrow changes the exported roles, not the stored
// source map. Check the bytes against a snapshot, including stale data
// in the PREVIOUS direction and same-element endpoint swaps.
for(const input of ['[CH3:1][CH2:2][OH:3]>>[CH3:1][CH:2]=[O:3]',
   '[CH3:31][CH2:4]O>Cl>[CH3:31][CH:4]=O','CCO>Cl>CC=O','CCO>>CC=O']){
 for(const vertical of [false,true])for(const molVersion of ['V2000','V3000']){
  const source=reactionDrawing([input]).doc,arrow=[...source.arrows.values()][0];
  if(vertical){
    for(const atom of source.atoms.values())[atom.x,atom.y]=[-atom.y,atom.x];
    [arrow.x1,arrow.y1,arrow.x2,arrow.y2]=[-arrow.y1,arrow.x1,-arrow.y2,arrow.x2];
  }
  const reverse=()=>{
    [arrow.x1,arrow.x2]=[arrow.x2,arrow.x1];
    [arrow.y1,arrow.y2]=[arrow.y2,arrow.y1];source.touch();
  };
  const bytes=d=>encodeExchange(d,scope(d),'rxn',{molVersion}).data;
  const old=bytes(source);reverse();
  const spec=JSON.stringify(source.toJSON()),read=prepareExchangeCheck(source,scope(source),'rxn');
  const current=bytes(source),plain=clone(source);
  delete [...plain.arrows.values()][0].rxn;plain.touch();
  const manual=prepareExchangeCheck(plain,scope(plain),'rxn');
  const drawn=manual(bytes(plain));
  assert.equal(state(drawn,'participants'),'same','roles inferred from the hand drawing');
  assert.equal(exportConcern(drawn),false);
  assert.ok(chemicalLoss(manual(old),'rxn'),'wrong direction after drawing by hand');
  const numbered=!!arrow.rxn[0][0][1];
  if(numbered){
    const changed=clone(source),side=[...changed.arrows.values()][0].rxn[0];
    [side[0][1],side[1][1]]=[side[1][1],side[0][1]];
    const bad=read(bytes(changed));
    assert.equal(state(bad,'assigned'),'changed');assert.equal(state(bad,'mapped'),'same');
    assert.equal(state(bad,'participants'),'same');assert.ok(chemicalLoss(bad,'rxn'));
  }
  assert.equal(JSON.stringify(source.toJSON()),spec,'export must preserve the source');
  reverse(); // e.g. undo while a native save dialog was open
  const same=read(current),stale=read(old);
  assert.equal(state(same,'participants'),'same');
  if(numbered)assert.equal(state(same,'assigned'),'same');
  assert.equal(exportConcern(same),false);assert.equal(chemicalLoss(same,'rxn'),false);
  assert.equal(state(stale,'participants'),'changed');assert.ok(chemicalLoss(stale,'rxn'));
  assert.equal(state(prepareExchangeCheck(source,scope(source),'rxn')(old),'participants'),'same');
 }
}
console.log('RXN V2000/V3000: reverse, undo during save, manual roles, stale files and endpoint swaps passed.');
const changed=clone(step),rxn=[...changed.arrows.values()][0].rxn;
[rxn[2][0][1],rxn[2][1][1]]=[rxn[2][1][1],rxn[2][0][1]];
let result=diff(step,changed);
assert.equal(state(result,'mapped'),'same');
assert.equal(state(result,'assigned'),'changed');
assert.equal(state(result,'graph'),'same');
assert.ok(chemicalLoss(result,'rxn'));
rxn[0].push(...rxn[1].splice(0));
assert.equal(state(diff(step,changed),'participants'),'changed');
const d=drawing('[13CH3][C@H](Br)Cl');
d.addText(0,35,'88%',{align:'center',bold:true});d.addText(42,35,'88%',{align:'center'});
d.addText(0,65,'18 °C',{align:'right',rotation:30});
const other=clone(d);
for(const a of [...other.atoms.values(),...other.texts.values()]){a.x+=87.55;a.y-=5;}
assert.equal(state(diff(d,other),'positions'),'same');
const t=[...other.texts.values()][0];
t.x+=.26;
assert.equal(state(diff(d,other),'positions'),'changed');
t.x-=.26;t.rotation=1;
assert.equal(state(diff(d,other),'positions'),'changed');
t.rotation=0;t.bold=false;
assert.equal(state(diff(d,other),'typography'),'changed');
assert.equal(state(diff(d,other),'positions'),'same');
const p=x=>({x,y:0,angle:0,line:0,text:'n',align:'center'});
assert.ok(samePositions([p(.2),p(0)],[p(0),p(.4)]));
assert.ok(!samePositions([p(.3),p(.3)],[p(0),p(.4)]));
assert.ok(chemicalLoss(diff(d,drawing('[13CH3][C@@H](Br)Cl')),'sdf'));
assert.ok(chemicalLoss(diff(d,drawing('C[C@H](Br)Cl')),'sdf'));
assert.ok(chemicalLoss(diff(drawing('[NH4+]'),drawing('N')),'mol'));
assert.ok(chemicalLoss(diff(drawing('N->[Pt+2]'),drawing('N.[Pt+2]')),'sdf'));
const plain=new Doc();plain.addText(0,0,'ethanol');
assert.ok(chemicalLoss(diff(d,plain),'cdxml'));
const polymer=drawing('OCCOCCOCCO');
const atoms=[...polymer.atoms.keys()];
for(const [left,right,label,shape] of [[1,9,'n','round'],[3,6,'m','curly']]){
  polymer.repeatUnits.push({...defineUnit(polymer,atoms.slice(left,right),label,'HT'),shape});
}
const rec=[...polymer.records.values()][0]||polymer.addRecord('example');
rec.name='PRIVATE_FIELD';rec.props=[['Batch','PRIVATE_FIELD']];polymer.addText(0,0,'PRIVATE_FIELD');
const svg=imageWithGraph('svg','<svg></svg>',polymer,scope(polymer));
const read=prepareExchangeCheck(polymer,scope(polymer),'svg',{editableImage:true});
const decoded=embeddedGraph(new TextEncoder().encode(svg));
assert.deepEqual(decoded.repeatUnits,polymer.repeatUnits);
assert.ok(!JSON.stringify(decoded.toJSON()).includes('PRIVATE_FIELD'));
polymer.repeatUnits.length=0;
assert.equal(state(read(svg),'units'),'same','compare against the snapshot saved, not later edits');
assert.throws(()=>read(svg.replace('<svg>','<svg> ')));
assert.throws(()=>read('<svg/>'));
console.log('Verified RXN V2/V3 assignments, roles, position, rotation, typography, charge, isotope, dative, stereo, editability, private fields and nested SRU snapshot.');
