import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {fixedPaperCopy} from '../frontend/dist/js/drawing-version.js';
import {Doc} from '../frontend/dist/js/model.js';
import * as IO from '../frontend/dist/js/io.js';
import * as R from '../frontend/dist/js/rdkit.js';
import {cleanDocument} from '../frontend/dist/js/cleanup.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {frontPlane,projectPlane,perspectiveSelection,tiltTargets,viewIndex,setPaperPositions,transformTilt,readTilt} from '../frontend/dist/js/perspective.js';
const lib=new URL('../frontend/dist/lib/',import.meta.url);
R.setRDKit(await createRequire(import.meta.url)(fileURLToPath(new URL('RDKit_minimal.js',lib)))({
  locateFile:()=>fileURLToPath(new URL('RDKit_minimal.wasm',lib))
}));
const d=Doc.fromJSON(JSON.parse(fs.readFileSync(new URL('../examples/perspective-before.chemdoc',import.meta.url),'utf8')));
const atoms=[...d.atoms.values()];
const side=(a,b,c)=>Math.sign((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x));
const near=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)<1e-8;
for(let n=1;n<=1400;n++){
  const projected=projectPlane(atoms,Math.cos(n*.2)*n*.07,Math.sin(n*.2)*n*.07);
  const tilt=projected[0].tilt;
  assert(readTilt(tilt));
  const back=frontPlane(projected,tilt);
  assert(atoms.every((a,i)=>near(a,back[i])));
  for (const t of [[0,1,2],[0,5,7],[4,5,6],[3,4,6]])
    assert.equal(side(...t.map(i=>atoms[i])),side(...t.map(i=>projected[i])));
}
for(const tilt of [{x:100,y:0,k:0},{x:0,y:0,k:.3},{x:50,y:0,k:-1},{x:1,y:0,k:999},{x:'5',y:4,k:.1},null]) assert.equal(readTilt(tilt),null);
const ids=new Set(d.atoms.keys());
assert.equal(perspectiveSelection(d,new Set([1,2])),null);
const snapshot=JSON.stringify(d.toJSON()), targets=tiltTargets(perspectiveSelection(d,ids),-16,57);
assert.equal(setPaperPositions(d,[...targets,{id:-1,x:0,y:0}]),false);
assert.equal(JSON.stringify(d.toJSON()),snapshot);
assert(setPaperPositions(d,targets));
assert.equal(viewIndex(d).size,8);
const widths=[...buildScene(d).bondGeom.values()].slice(0,6).map(g=>g.items[0].w);
assert(Math.max(...widths)>1.75*Math.min(...widths));
for(const s of [
  'C[C@@H]1CCC[C@@H](C)C1','N[C@@H](C)C(=O)O','F[C@](Cl)(Br)I',
  'C/C=C/C','C/C=C\\C','CC/C=C\\C[C@@H](O)Cl','[13CH3][C@@H](O)Cl',
  'c1ccc2cc3cc4ccccc4cc3cc2c1','C1C2CC3CC1CC(C2)C3','C1CCCCC1']){
  const input=IO.smilesToMol(s);
  assert(input,s);
  const doc=new Doc(), {atoms}=IO.addMolToDoc(doc,input);
  const before=IO.identifiers(doc), bonds=JSON.stringify([...doc.bonds]);
  const identity=R.mappedDepictionIdentity(before.molblock);
  assert(before.smiles && identity);
  const initial=[...doc.atoms.values()].map(a=>({...a}));
  const select=()=>perspectiveSelection(doc,new Set(atoms));
  for(const [x,y] of [[15,54],[-56,0],[17,-35],[130,-47],[-104,125],[0,120]]){
    setPaperPositions(doc,tiltTargets(select(),x,y));
    const duplicate=Doc.fromJSON(fixedPaperCopy(doc.toJSON(),doc));
    const fixed=IO.identifiers(duplicate);
    assert.equal(fixed.smiles,before.smiles,s+' fixed perspective');
    assert.equal(fixed.inchi,before.inchi,s+' fixed perspective');
    assert.equal(R.mappedDepictionIdentity(fixed.molblock),identity,s+' fixed perspective');
    for(const target of [doc,doc.clone()]){
      const after=IO.identifiers(target);
      assert.equal(after.smiles,before.smiles,s);assert.equal(after.inchi,before.inchi,s);
      assert.deepEqual(after.stereo,before.stereo,s);
      assert.equal(R.mappedDepictionIdentity(after.molblock),identity,s);
      assert.deepEqual([...target.bonds],JSON.parse(bonds));
      assert(initial.every(a=>near(viewIndex(target).get(a.id)||target.atoms.get(a.id),a)));
    }
  }
  const turn=p=>({x:25-p.y,y:15+p.x});
  for(const a of doc.atoms.values()){
    Object.assign(a,turn(a));a.tilt=transformTilt(a.tilt,turn);
  }
  doc.touchGeometry();
  assert(initial.every(a=>near(viewIndex(doc).get(a.id),turn(a))));
  const {atoms:copy}=doc.insertFragment(doc.extract({atoms,texts:[],arrows:[]}),100,100);
  assert.equal(IO.identifiers(doc,copy).smiles,before.smiles);
  assert(copy.every(id=>viewIndex(doc).has(id)));
  const result=cleanDocument(doc,doc.fragments());
  assert.equal(IO.identifiers(doc,atoms).smiles,before.smiles,s+JSON.stringify(result));
  assert(atoms.every(id=>viewIndex(doc).has(id)));
}
// The circle of a delocalised ring is drawn in the plane of the ring: level with
// it, inside it, and round again when the view is taken back.
{
  const doc=new Doc(), atoms=IO.addMolToDoc(doc,IO.smilesToMol('c1ccccc1'),{center:{x:0,y:0}}).atoms;
  const ring=doc.addGraphic('ring',{atoms,circle:true}), shape=()=>buildScene(doc).graphicGeom.get(ring.id).items[0];
  assert.equal(shape().t,'circle');
  const flat=atoms.map(id=>({...doc.atoms.get(id)}));
  setPaperPositions(doc,projectPlane(flat,0,50));
  const it=shape(), pts=atoms.map(id=>doc.atoms.get(id)), on=it.d.filter(c=>c.length>2).map(c=>({x:c.at(-2),y:c.at(-1)}));
  assert.equal(it.t,'path');
  const span=(list,k)=>Math.max(...list.map(p=>p[k]))-Math.min(...list.map(p=>p[k]));
  assert(span(on,'y')/span(on,'x')<0.8);
  for(const p of on) for(let i=0;i<6;i++) assert(side(pts[i],pts[(i+1)%6],p)===side(pts[0],pts[1],pts[3]));
  setPaperPositions(doc,flat.map(({id,x,y})=>({id,x,y})));
  assert.equal(shape().t,'circle');
}
console.log('Perspective: reversible projection, ink, redraw, copy, stereo, isotopes and E/Z checks passed.');
