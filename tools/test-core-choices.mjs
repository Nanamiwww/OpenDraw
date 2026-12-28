import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {layoutChoices} from '../frontend/dist/js/layout-choices.js';
import {cleanDocument,fittedCore} from '../frontend/dist/js/cleanup.js';
import {stereoFingerprint} from '../frontend/dist/js/branch-edit.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
await createRuntime();
const make=s=>{const d=new Doc();addMolToDoc(d,smilesToMol(s));return d;};
const ndi='CCCCN1C(=O)c2ccc3c4c(ccc(c24)C1=O)C(=O)N(CCCC)C3=O';
const coords=(d,ids)=>ids.map(i=>{const a=d.atoms.get(i);return [a.x,a.y];});
for(const mode of ['smart','pinned','local']){
  const d=make(ndi),f=d.fragments()[0],core=fittedCore(d,f);
  assert.equal(core.length,20);
  const side=f.filter(i=>!core.includes(i));
  for(const a of d.atoms.values()){
    const {x,y}=a;
    a.x=Math.cos(.416)*x-Math.sin(.416)*y+28;
    a.y=Math.cos(.416)*y+Math.sin(.416)*x-7;
  }
  d.atoms.get(side[0]).x+=13;
  d.touchGeometry();
  const truth=stereoFingerprint(d,f);
  if(mode==='pinned')d.editRules={pins:core};
  const anchors=mode==='local'?f.filter(id=>!side.slice(0,3).includes(id)):core;
  const fixed=coords(d,anchors),was=coords(d,side);
  const opts=mode==='local'?{only:new Set(side.slice(0,3))}:{};
  const result=cleanDocument(d,[f],opts);
  assert.equal(result.changed,1,mode+JSON.stringify(result));
  assert.deepEqual(coords(d,anchors),fixed);assert.notDeepEqual(coords(d,side),was);
  const reopen=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
  assert.equal(stereoFingerprint(reopen,f),truth);
  assert.deepEqual(coords(reopen,anchors),fixed);
  assert.equal(cleanDocument(d,[f],opts).changed,0,mode);
}
for(const smiles of [ndi,'c1ccc2cc3ccccc3cc2c1','F[C@](Cl)(Br)C1CCCCC1','F/C=C/c1ccccc1','Cc1ccc2c3ccccc3ccc2c1']){
  const d=make(smiles),ids=d.fragments()[0],before=nativeText(d,Doc.fromJSON),truth=stereoFingerprint(d,ids);
  const c=layoutChoices(d,ids);
  assert(c.length>=1,smiles);if(smiles===ndi)assert(c.length>=3);
  assert.equal(nativeText(d,Doc.fromJSON),before);
  for(const [i,proposed] of c.entries()){
    assert(proposed.svg.includes('<svg')&&!/NaN|Infinity/.test(proposed.svg));
    const draft=Doc.fromJSON(parseDrawingText(before));
    layoutChoices(draft,ids)[i].apply();
    assert.equal(stereoFingerprint(draft,ids),truth,smiles+' '+i);
  }
  console.log(smiles.slice(0,13),c.length);
}
console.log('NDI 20 core atoms at a nonstandard angle: smart, pinned and local only. Alternatives and stereo readback passed.');
