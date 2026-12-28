// Exercise explicit valence preservation in drawing, DOC, V2000 and V3000.
// The original SMILES is the authority, not a round-trip through CTfile.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {mappedDepictionIdentity,smilesToMolblock} from '../frontend/dist/js/rdkit.js';
import {Doc} from '../frontend/dist/js/model.js';
import {parseMolfile,writeMolfile} from '../frontend/dist/js/molfile.js';
import {addMolToDoc,buildGraph} from '../frontend/dist/js/io.js';

await createRuntime();
let count=0,stibanes=0;
for(const el of 'B C N O F Si P S Cl Ge As Se Br Sn Sb Te I Bi Pb'.split(' '))
for(const q of ['','+','-'])for(let h=0;h<=6;h++)for(let k=0;k<=3;k++){
  const s='['+el+(h?'H'+(h===1?'':h):'')+q+']'+'(C)'.repeat(k);
  const id=mappedDepictionIdentity(s);
  if(!id||JSON.parse(id).atoms.some(a=>a[3]))continue;
  const raw=smilesToMolblock(s);
  assert.ok(raw,s);
  const doc=new Doc();
  addMolToDoc(doc,parseMolfile(raw),{});
  for(const current of [doc,Doc.fromJSON(doc.toJSON())]){
    const g=buildGraph(current);
    for(const version of ['V2000','V3000']){
      const block=writeMolfile(g,{version});
      assert.equal(mappedDepictionIdentity(block),id,s+' via '+version);
    }
  }
  if(el==='Sb'&&q==='+'&&h+k===4)stibanes++;
  count++;
}
assert.equal(stibanes,4);
assert.equal(count,419);
console.log({mainGroup:count,stibanes,checks:4*count});
