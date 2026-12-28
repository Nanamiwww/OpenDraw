// Optical material series. Geometry must be consistent across variants
// and must never overwrite the orientation in an authored document.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {series} from './rule22/series.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {makeSdf,makeSvg} from '../frontend/dist/js/exporter.js';
import {conventionalPose} from '../frontend/dist/js/diagram-conventions.js';
import {inkQuality} from '../frontend/dist/js/depiction-ink.js';

await createRuntime();
const drawing=m=>{const d=new Doc();addMolToDoc(d,m,{});return d;};
const axis=d=>{
  const boron=[...d.atoms.values()].filter(a=>a.el==='B'&&d.neighbors(a.id)
    .some(n=>['N','S','Se'].includes(n.atom.el)||n.atom.el==='O'&&
        d.neighbors(n.atom.id).some(k=>k.atom.el==='C'&&d.degree(k.atom.id)===3)));
  assert.equal(boron.length,1);
  const b=boron[0],c=d.neighbors(b.id).find(n=>n.atom.el==='C').atom;
  return Math.atan2(c.y-b.y,c.x-b.x);
};
let orientations=0,wide=0,authored=0;
for(const [kind,s] of series()){
  if(kind!=='innerBoron')continue;
  const d=drawing(smilesToMol(s));
  assert.equal(conventionalPose(d)?.kind,'Borabenzo',s);
  assert.ok(Math.abs(axis(d)-Math.PI/2)<.001,s);
  const ink=inkQuality(d,d.style.bondLength);
  assert.deepEqual([ink.hidden,ink.collisions,ink.short],[0,0,0],s);
  if(s.includes('[Se]'))wide++;
  if(orientations++%13!==0)continue;
  // Manually rotate the whole drawing off-axis. The file loaders must
  // retain that direction, even when a preferred upright view exists.
  const t=.58,c=Math.cos(t),k=Math.sin(t),before=axis(d);
  for(const a of d.atoms.values())[a.x,a.y]=[c*a.x-k*a.y,k*a.x+c*a.y];
  d.touchGeometry();
  const copy=Doc.fromJSON(d.toJSON());
  assert.equal(makeSvg(copy),makeSvg(d));
  for(const version of ['auto','V3000']){
    const saved=drawing(parseMolfile(makeSdf(copy,undefined,{version})));
    assert.ok(Math.abs(axis(saved)-before-t)<.001,s+' '+version);
    authored++;
  }
}
assert.deepEqual([orientations,wide,authored],[924,77,144]);
for(const peripheral of ['OB(O)c1ccccc1','CC1(C)OB(c2ccccc2)OC1(C)C']){
  const d=drawing(smilesToMol(peripheral));
  assert.notEqual(conventionalPose(d)?.kind,'Borabenzo');
}
console.log({orientations,wide,authored,peripheral:2});
