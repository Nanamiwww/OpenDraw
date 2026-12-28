// Deliberately deform rings and linkers, leaving the pinned atoms in place.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {planLocalCleanup,stereoFingerprint,cleanBranches} from '../frontend/dist/js/branch-edit.js';
import {anglePenalty} from '../frontend/dist/js/depiction-ink.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {svgDocument} from '../frontend/dist/js/svgout.js';
await createRuntime();
const make=s=>{const d=new Doc();addMolToDoc(d,smilesToMol(s));return d;};
export const shapes=[
  ['c1ccccc1',[0,1,2],4],
  ['C1CCCC1',[0,1],3],
  ['C1CCCCC1',[0,3],4],
  ['CCCOCC',[0,5],2],
  ['CC#CCCO',[0,1,5],3],
  ['O=C(O)c1ccccc1OC(C)=O',[0,1,2,3,4],6],
  ['Cc1cccc2ccccc12',[1,2,3],7],
  ['Clc1ccc(C[C@H](F)C)cc1',[0,1,2],9],
  ['C/C=C/Cc1ccccc1',[0,1,2,3,4],6],
  ['[13CH3]C1CCOC1',[0,1,2],4],
  ['C[NH+]1CCC(C)CC1',[0,1,2],6],
];
for(const [smiles,pins,index] of shapes){
  const d=make(smiles),ids=[...d.atoms.keys()],fixed=new Set(pins.map(i=>ids[i]));
  const bl=d.style.bondLength,a=d.atoms.get(ids[index]);
  a.x+=bl*.56;a.y-=bl*.37;d.touchGeometry();
  const src=d.toJSON(),before=JSON.stringify(src),identity=stereoFingerprint(d,ids);
  const metrics=()=>anglePenalty(d)+[...d.bonds.values()].reduce((sum,b)=>{
    const p=d.atoms.get(b.a),q=d.atoms.get(b.b);
    return sum+12*(Math.hypot(p.x-q.x,p.y-q.y)/bl-1)**2;
  },0);
  const bad=metrics();
  const plan=planLocalCleanup(d,fixed);
  assert(identity&&plan?.length,smiles);
  assert.equal(JSON.stringify(d.toJSON()),before);
  for(const p of plan)assert(!fixed.has(p.id));
  cleanBranches({doc:d,editor:{requestRender(){}},history:{run:fn=>fn()},ui:{refresh(){}}},fixed);
  const result=d.toJSON();
  assert.deepEqual(result.bonds,src.bonds);
  for(const id of fixed)assert.deepEqual(result.atoms.find(x=>x.id===id),src.atoms.find(x=>x.id===id));
  assert.equal(stereoFingerprint(d,ids),identity);
  assert.equal(stereoFingerprint(Doc.fromJSON(result),ids),identity);
  assert(metrics()<bad*.72,smiles+' '+bad+' → '+metrics());
  const scene=buildScene(d);
  assert(!/NaN|Infinity/.test(svgDocument(scene.items,scene.bbox)));
}
const mixed=make('c1ccccc1');
addMolToDoc(mixed,smilesToMol('CCC'));
const [a,b]=mixed.fragments();
assert.equal(planLocalCleanup(mixed,[a[0],b[0]]),null);
assert.equal(planLocalCleanup(mixed,a),null);
assert.equal(planLocalCleanup(mixed,[]),null);
console.log('Fixed coordinates, identities, native and SVG:',shapes.length,'ring and linker layouts');
