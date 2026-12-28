import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {cutSide,sideOptions,planLocalCleanup,stereoFingerprint} from '../frontend/dist/js/branch-edit.js';
await createRuntime();
const make=s=>{const d=new Doc();addMolToDoc(d,smilesToMol(s),{});return d;};
for (const smiles of ['C1CCCCC1','c1ccccc1','C#C','C=C']){
  const doc=make(smiles);
  for(const b of doc.bonds.values())assert.equal(sideOptions(doc,b).length,0,smiles);
}
for(const smiles of ['CCCCO','CCc1ccccc1','COCC[C@H](O)C','CC/C=C/CC','[13CH3]CC[NH3+]']){
  const doc=make(smiles),keys=[...doc.atoms.keys()],first=keys[0];
  const b=doc.neighbors(first)[0].bond;
  const fixed=new Set(keys.slice(1));
  const side=cutSide(doc,b,keys[1]);assert.deepEqual(side.atoms,[first]);
  const a=doc.atoms.get(first),p=doc.atoms.get(keys[1]);
  a.x=p.x+1.65*(a.x-p.x);a.y=p.y+1.65*(a.y-p.y);doc.touchGeometry();
  const before=JSON.stringify(doc.toJSON()),identity=stereoFingerprint(doc,keys);
  assert.ok(identity,smiles);
  const result=planLocalCleanup(doc,fixed);
  assert.equal(JSON.stringify(doc.toJSON()),before);
  assert.deepEqual(result?.map(q=>q.id),[first],smiles);
  for(const q of result)Object.assign(doc.atoms.get(q.id),q);
  doc.touchGeometry();
  assert.ok(Math.abs(Math.hypot(a.x-p.x,a.y-p.y)-doc.style.bondLength)<1e-5);
  assert.equal(stereoFingerprint(doc,keys),identity);
  assert.equal(planLocalCleanup(doc,keys),null);
}
console.log('Locked scaffold, rigid rings, branches, stereochemistry, charge and isotope checks passed.');
