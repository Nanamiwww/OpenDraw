import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {exchangeBranches,resizeArm,terminalArm,transformAtom} from '../frontend/dist/js/fine-edit.js';
import {stereoFingerprint} from '../frontend/dist/js/branch-edit.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
await createRuntime();
const make=s=>{const d=new Doc();addMolToDoc(d,smilesToMol(s));return d;};
const key=d=>JSON.parse(stereoFingerprint(d,[...d.atoms.keys()])).smiles;
const roundtrip=d=>Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
for(const s of ['F[C@](Cl)(Br)C1CCCCC1','C/C=C/C','CC[C@@H](C)[C@H](O)Cl','C1CCCCC1']){
  const d=make(s),truth=key(d),center={...d.atoms.get(2)};
  for(const [mode,deg] of [['rotate',48],['h'],['v'],['rotate',-100]]){
    transformAtom(d,2,mode,deg);
    assert.deepEqual(center,d.atoms.get(2));assert.equal(key(d),truth);assert.equal(key(roundtrip(d)),truth);
  }
}
const ar=make('Cc1ccc(F)c(O)c1');
const bond=(d,i,j)=>d.bondBetween(i,j).id;
const pair=[bond(ar,1,2),bond(ar,5,6)];
const original=key(ar);exchangeBranches(ar,pair);
assert.notEqual(key(ar),original);
assert.equal(key(ar),key(make('Fc1ccc(C)c(O)c1')));
assert.equal(key(roundtrip(ar)),key(ar));exchangeBranches(ar,pair);assert.equal(key(ar),original);
assert.throws(()=>exchangeBranches(ar,[bond(ar,1,2),bond(ar,2,3)]));
const br=make('CC(Cl)Br'),was=key(br),at={...br.atoms.get(1)};
exchangeBranches(br,[bond(br,1,2),bond(br,2,3)]);
assert.equal(key(br),was);assert.equal(br.atoms.get(3).x,at.x);
const ch=make('F[C@](Cl)(Br)C1CCCCC1');
assert.throws(()=>exchangeBranches(ch,[bond(ch,2,3),bond(ch,2,4)]));
const d=make('CCCc1ccc(OC)cc1');
assert.deepEqual(terminalArm(d,1),{ids:[3,2,1],pivot:4});
let id=1;
for(const count of [8,2,3,1,10,4]){
  resizeArm(d,id,count);
  id=[...d.atoms.keys()].find(i=>d.degree(i)===1&&d.neighbors(i)[0].atom.el==='C');
  assert.equal(terminalArm(d,id).ids.length,count);
  assert.equal(key(roundtrip(d)),key(make('C'.repeat(count)+'c1ccc(OC)cc1')));
}
assert.throws(()=>terminalArm(make('C1CCCCC1'),1));
assert.throws(()=>resizeArm(make('CC[C@H](Cl)C'),1,1));
assert.throws(()=>resizeArm(make('CCC'),1,2.3));
assert.throws(()=>resizeArm(make('CCC'),1,201));
const rx=make('CCC');
rx.addArrow(70,0,90,0,{rxn:[[[1,1]],[],[[3,1]]]});
assert.throws(()=>resizeArm(rx,1,3));
console.log('16 transforms and reloads, 2 kinds of swap, 6 chain sizes, stereo, ring and mapping guards passed');
