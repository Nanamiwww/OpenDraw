// Run from any location. Independently check the two bundled drawings,
// their reference records, and the names printed in the user guide.
import { readFileSync } from 'node:fs';
import {currentExample} from './rule22/revisions.mjs';
import assert from 'node:assert/strict';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { namingGroups, namingInputGroup } from '../frontend/dist/js/namer.js';
import { bilingualName } from '../frontend/dist/js/naming-pair.js';
import { analysisGroups, material, roleAt, evaluate, displayFormula } from '../frontend/dist/js/stoichiometry.js';
import { callTool } from '../mcp/chemistry.mjs';
import { Doc } from '../frontend/dist/js/model.js';

await createRuntime();
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const examples=JSON.parse(read('rule21/showcase.json')).map(currentExample);
const guide=read('../docs/naming-144.md');
assert.equal(examples.length,8);
for (const bio of [false,true]) {
  const doc=Doc.fromJSON(JSON.parse(read('../examples/rule-21'+(bio?'-biochemical':'')+'.chemdoc')));
  const groups=namingGroups(doc,doc.atoms.keys());
  const refs=examples.filter(r=>!!r.biochemical===bio);
  assert.equal(groups.length,4);
  assert.equal(refs.length,4);
  for (const [i,group] of groups.entries()) {
    const {zh,en,smiles,id}=refs[i];
    const p=namingInputGroup(doc,group,{biochemical:bio});
    const r=bilingualName(p,bio);
    assert.deepEqual(r.names,{zh,en},id);
    assert.ok(guide.includes('| '+zh+' | '+en+' |'),id+' in guide');
    const reply=await callTool('opendraw_name_structure',
      {format:'smiles',structure:smiles,mode:bio?'biochemical':'systematic'});
    assert.deepEqual(reply.structuredContent.names,{zh,en},id+' via MCP');
  }
}

const load=id=>Doc.fromJSON(JSON.parse(read('../examples/'+id+'.chemdoc')));
const entries=doc=>analysisGroups(doc).map(r=>({...r,...material(doc,r)}));
// Check that every molecular drawing uses distinct coordinates, ordinary
// bonds have a reasonable length and no non-adjacent edges intersect.
function geometry(d) {
  const atoms=[...d.atoms.values()], bonds=[...d.bonds.values()].map(b=>[d.atoms.get(b.a),d.atoms.get(b.b)]);
  const len=d.style.bondLength;
  const apart=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/len;
  const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  for(const a of atoms)for(const b of atoms)if(a!==b)assert.ok(apart(a,b)>.66,a.id+' and '+b.id);
  for(const [a,b] of bonds){
    assert.ok(apart(a,b)<2.15);
    for(const [u,v] of bonds)assert.ok(cross(a,b,u)*cross(a,b,v)>=0||cross(u,v,a)*cross(u,v,b)>=0,'bond crossing');
  }
}
for(const id of ['rule-21','rule-21-biochemical','series','esterification','spectra'])geometry(load(id));
assert.deepEqual(entries(load('spectra')).map(r=>r.formula),['C4H8O2','C6H4Br2','C18H15OP','C6H5F']);
assert.deepEqual(entries(load('series')).map(r=>r.formula),['C7H5FO2','C7H5ClO2','C8H8O3','C7H6O2','C9H10O3','C7H5BrO2']);
assert.equal(displayFormula('C¹³CH5O2²−'),'C¹³CH₅O₂²⁻');
const d=load('esterification'),arrow=[...d.arrows.values()][0];
const rows=entries(d).map((r,i)=>({...r,role:roleAt(r,arrow),coeff:1,unit:['mmol','mL','mg','mg'][i],
  amount:['1','3','75',''][i],strength:'.5'}));
assert.deepEqual(rows.map(r=>r.role),['in','in','out','out']);
const result=evaluate(rows);
assert.equal(result.state,'ok');
assert.equal(result.byRow.get(rows[2]).yield.toFixed(2),'85.12');
// The example documents use synthetic measurements. Check their chemistry
// independently of the labels printed in the quick start.
const sample=load('reaction-worksheet'),measurements=sample.toJSON().measurements;
assert.equal(measurements.length,4);
const work=entries(sample).map(r=>({...r,...measurements.find(m=>m.ids.length===r.atoms.length&&m.ids.every(id=>r.atoms.includes(id)))}));
const measured=evaluate(work);
assert.equal(measured.state,'ok');
assert.equal(measured.byRow.get(work[2]).mg.toFixed(2),'88.11');
assert.equal(measured.byRow.get(work[2]).yield.toFixed(1),'85.1');
assert([...sample.texts.values()].some(t=>t.arrowAnchor?.side==='below'&&t.text.includes('85.1%')));
const {parseRxn}=await import('../frontend/dist/js/rxn.js');
const reaction=parseRxn(read('../examples/reaction-worksheet.rxn'));
assert.deepEqual([reaction.reactants.length,reaction.agents.length,reaction.products.length],[2,0,2]);
const ends=read('../examples/esterification.rsmi').trim().split('>>');
assert.equal(ends.length,2);
for(const [i,group] of [reaction.reactants,reaction.products].entries()){
  const mapped=group.flatMap(m=>m.atoms.map(a=>[a.rxnMap,a.el])).sort((a,b)=>a[0]-b[0]);
  const source=[...ends[i].matchAll(/\[([CO])(?:H\d?)?:(\d+)\]/g)].map(m=>[Number(m[2]),m[1]]).sort((a,b)=>a[0]-b[0]);
  assert.equal(source.length,7);
  assert.deepEqual(mapped,source);
}
console.log('8 bilingual desktop/MCP pairs, six editable documents, row order, bond layout, saved worksheet and RXN OK');
