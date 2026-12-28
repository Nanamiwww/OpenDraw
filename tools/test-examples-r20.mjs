// Run from any location. Independently check the two bundled drawings,
// their reference records, and the names printed in the user guide.
import { readFileSync } from 'node:fs';
import {currentExample} from './rule22/revisions.mjs';
import assert from 'node:assert/strict';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { namingGroups, namingInputGroup } from '../frontend/dist/js/namer.js';
import { bilingualName } from '../frontend/dist/js/naming-pair.js';
import { additionalLigands } from '../frontend/dist/js/naming-coordination-library.js';
import { callTool } from '../mcp/chemistry.mjs';
import { Doc } from '../frontend/dist/js/model.js';

const runtime=await createRuntime();
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const examples=JSON.parse(read('rule20/showcase.json')).map(currentExample);
const guide=read('../docs/naming-143.md');
assert.equal(examples.length,8);
for (const bio of [false,true]) {
  const doc=Doc.fromJSON(JSON.parse(read('../examples/rule-20'+(bio?'-biochemical':'')+'.chemdoc')));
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

// Library wiring test. A synthetic cobalt centre and water complete the
// coordination number for each donor pattern. Do not count these mechanical
// checks as independently sourced reference structures or stable compounds.
assert.equal(additionalLigands.length,86);
for (const [s,en,zh] of additionalLigands) {
  let site=10;
  const ligand=s.replaceAll(':1]',()=>']->%'+site++);
  assert.ok(site>10 && site<=16,s);
  const rest=Array.from({length:16-site},()=>'.O->%'+site++).join('');
  const test='[Co+3]%10%11%12%13%14%15.'+ligand+rest;
  for (const [language,token] of [['zh',zh],['en',en]]) {
    const r=runtime.name(test,language);
    assert.ok(r.ok && r.name.includes(token),s+' '+token+' '+(r.name||r.reason));
  }
}
console.log('8 editable examples and matching guide/MCP names, 86 bilingual ligand patterns OK');
