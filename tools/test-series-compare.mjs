import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {chemicalIndex,relation,fitCore} from '../frontend/dist/js/series-compare.js';
import {canvasStructures} from '../frontend/dist/js/structure-order.js';
import {stereoFingerprint} from '../frontend/dist/js/branch-edit.js';
await createRuntime();
const index=s=>{
  const doc=new Doc();
  addMolToDoc(doc,smilesToMol(s));
  return chemicalIndex(doc,canvasStructures(doc)[0]);
};
for(const [a,b,type] of [
  ['CCO','OCC','duplicate'],['CCO','COC','constitutional'],
  ['C[C@H](F)O','C[C@@H](F)O','stereo'],['C/C=C/C','C/C=C\\C','stereo'],
  ['C[C@H](F)O','CC(F)O','unresolved'],['[13CH3]CO','CCO','isotope'],
  ['[Cl-].C[NH3+]','[Br-].C[NH3+]','component']
]){
  const x=index(a),y=index(b);
  assert.equal(relation(x,y),type,JSON.stringify({a,b,x,y}));
}
for(const smi of ['CCc1ccccc1','C[C@H](F)CO','C/C=C/C','[13CH3]CO']){
  const d=new Doc(),sets=[];
  for(const x of [0,130]){
    const f=addMolToDoc(d,smilesToMol(smi),{center:{x,y:0}});
    if(x)for(const id of f.atoms){const a=d.atoms.get(id);[a.x,a.y]=[x-a.y,a.x-x];}
    sets.push(f.atoms);
  }
  d.touchGeometry();
  const original=JSON.stringify(d.toJSON()),rows=sets.map(atoms=>({atoms}));
  const result=fitCore(d,rows,sets,0);
  assert.ok(result&&result.moves.length,smi);
  assert.ok(result.deviations[1]<1e-5);
  assert.equal(stereoFingerprint(result.copy,sets[1]),stereoFingerprint(d,sets[1]));
  assert.ok(result.moves.every(p=>sets[1].includes(p.id)));
  assert.equal(JSON.stringify(d.toJSON()),original);
}
console.log('Core alignment, duplicate, constitutional, cis/trans, enantiomer, ambiguous stereo, salt and isotope checks passed.');
