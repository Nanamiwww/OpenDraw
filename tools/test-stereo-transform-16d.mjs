// Exercise the editor's actual layout commands with a real history and
// the bundled chemistry engine. The canvas event paths are tested in
// test-stereo-transform-16d-ui.cjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc,History} from '../frontend/dist/js/model.js';
import {Editor} from '../frontend/dist/js/editor.js';
import {scaleSelection} from '../frontend/dist/js/graphic-tools.js';
import {captureStereoTransform,allowStereoTransform} from '../frontend/dist/js/stereo-transform-guard.js';
import {smilesToMol,addMolToDoc,docToMolfile,identifiers} from '../frontend/dist/js/io.js';
import {makeSmiles,makeSmilesFile,makeSvg} from '../frontend/dist/js/exporter.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {reviewWedges,reviewStructure} from '../frontend/dist/js/structure-checks.js';
import {inspectScope} from '../frontend/dist/js/preflight.js';
import {researchGraph} from '../frontend/dist/js/research-graph.js';
import {reactionSmiles} from '../frontend/dist/js/mapped-smiles.js';
import {chemicalIndex} from '../frontend/dist/js/chemical-index.js';
import {mappedDepictionIdentity,rdkit,setRDKit} from '../frontend/dist/js/rdkit.js';
import {projectPlane,setPaperPositions} from '../frontend/dist/js/perspective.js';
import {nativeText} from '../frontend/dist/js/native-file.js';
await createRuntime();
const sample=()=>Doc.fromJSON(JSON.parse(fs.readFileSync(new URL('../examples/perspective-before.chemdoc',import.meta.url),'utf8')));
function make(s){
  const d=new Doc();addMolToDoc(d,smilesToMol(s));return d;
}
function edit(doc,ids=[...doc.atoms.keys()]){
  const notices=[],events=[];
  const app={doc,events,notices,replaceDoc(d){this.doc=d;},onDocChanged(t){events.push(t);},ui:{toast:t=>notices.push(t)}};
  app.history=new History(app);app.history.clear();
  const ed=app.editor=Object.assign(Object.create(Editor.prototype),{
    app,requestRender(){},selectionChanged(){},
    sel:{atoms:new Set(ids),bonds:new Set(),texts:new Set(),arrows:new Set(),graphics:new Set()}
  });
  for(const b of doc.bondsWithin(ed.sel.atoms))ed.sel.bonds.add(b.id);
  return ed;
}
const key=d=>mappedDepictionIdentity(docToMolfile(d).molblock);
const selected=ed=>Object.entries(ed.sel).map(([kind,ids])=>[kind,[...ids]]);
const record=ed=>({
  text:JSON.parse(nativeText(ed.doc)),selected:selected(ed),version:ed.doc.version,chem:ed.doc.chemVersion,mark:ed.history.position(),
  saved:ed.history.savedMark,serial:ed.history.serial,undo:ed.history.undoStack.length,redo:ed.history.redoStack.length,
  events:ed.app.events.slice(),pending:ed.history.pending
});
let denied=0,allowed=0;
function reject(ed,run,label){
  const state=record(ed),n=ed.app.notices.length,identity=key(ed.doc);
  run(ed);
  assert.deepEqual(record(ed),state,label);
  assert.equal(key(ed.doc),identity,label);
  assert.equal(ed.app.notices.length,n+1,label);
  assert.equal(ed.history.pending,null,label);
  denied++;
}
function permit(ed,run,label){
  const before=record(ed),identity=key(ed.doc),n=ed.app.notices.length;
  run(ed);
  assert.equal(ed.app.notices.length,n,label);
  assert.equal(ed.history.pending,null,label);
  assert.notEqual(ed.history.position(),before.mark,label);
  assert.equal(key(ed.doc),identity,label);
  const after=JSON.parse(nativeText(ed.doc));
  assert.notDeepEqual(after,before.text,label);
  assert.equal(key(Doc.fromJSON(after)),identity,label);
  ed.history.undo();assert.deepEqual(JSON.parse(nativeText(ed.doc)),before.text,label);
  ed.history.redo();assert.deepEqual(JSON.parse(nativeText(ed.doc)),after,label);
  allowed++;
}
const flip=e=>e.flipSelection('v'),turn=e=>e.rotateSelection(90),scale=e=>scaleSelection(e,2);
for(const tilted of [false,true]){
  for(const s of ['c1ccccc1','c1ccc2ccccc2c1','c1ccc2cc3ccccc3cc2c1','CC=C=CC','C/C=C/C','C/C=C\\C','C/C=C/C=C/C',
    'C/C=C\\C=C/C','F[C@](Cl)(Br)I','N[C@@H](C)C(=O)O','[13CH3][C@@H](F)Cl','C[C@@H]1CCC[C@@H](C)C1',
    'C[C@H](Cl)/C=C/[C@@H](Br)I','C[C@H](O)C(=O)O','C[C@H](O)[C@@H](N)C','CC/C=C\\CC[C@H](F)Cl']){
    const doc=make(s);
    if(tilted)setPaperPositions(doc,projectPlane([...doc.atoms.values()],24,-41));
    const ed=edit(doc);
    for(const run of [flip,e=>e.flipSelection('h'),turn,e=>e.rotateSelection(-32),e=>scaleSelection(e,.75,true)])
      permit(ed,run,s+' '+tilted+' '+run.name);
  }
  const ring=sample();
  if(tilted)setPaperPositions(ring,projectPlane([...ring.atoms.values()],7,29));
  reject(edit(ring,[1,15]),flip,'one wedge of two centres');
  for(const run of [flip,turn]){
    const d=make('C/C=C/C');
    if(tilted)setPaperPositions(d,projectPlane([...d.atoms.values()],12,21));
    reject(edit(d,[1,2]),run,'alkene end '+run.name);
  }
}
for(const sign of [1,-1]){
  const d=sample();assert.ok(d.setStereoGroup([1,5],sign));
  permit(edit(d.clone()),flip,'whole enhanced group');
  reject(edit(d,[1,15]),flip,'one member of enhanced group');
}
for(const s of ['C[C@H](O)C(=O)O','[13CH3][C@H](F)Cl','N[C@@H](C)C(=O)O']){
  const d=make(s),w=[...d.bonds.values()].find(b=>b.stereo==='hashw'||b.stereo==='wedge');
  reject(edit(d,[w.a,w.b]),scale,s+' partial 200%');
}
for(const s of ['C/C=C/C=C/C','C/C=C\\C=C/C']){
  for(const run of [flip,turn])reject(edit(make(s),[1,2]),run,s+' partial');
}
// A small edit at one side preserves the configuration. A collinear
// substituent is not a substitute for an assigned E/Z bond.
{
  const ed=edit(make('C/C=C/C'),[1,2]);
  permit(ed,e=>e.rotateSelection(8),'safe alkene rotation');
  permit(ed,e=>scaleSelection(e,.95,true),'safe alkene scaling');
  ed.history.undo();
  assert.ok(ed.history.canRedo());
  reject(ed,e=>{
    const guard=captureStereoTransform(e);
    const [a,b,c]=[1,2,3].map(id=>e.doc.atoms.get(id));
    e.begin();a.x=2*b.x-c.x;a.y=2*b.y-c.y;e.doc.touchGeometry();
    if(allowStereoTransform(e,guard))e.commit();
  },'ambiguous alkene and existing redo');
  ed.history.redo();assert.ok(!ed.history.canRedo());
}
{
  const combined=make('C/C=C/C.c1ccccc1');
  reject(edit(combined,[1,2,5,6,7,8,9,10]),flip,'mixed entire ring and one alkene end');
}
{
  const ed=edit(make('CCC'),[1,2]);
  assert.equal(captureStereoTransform(ed),null);
  permit(ed,turn,'non-stereogenic partial turn');
}
{
  const d=make('CC=CC');
  assert.ok([...d.bonds.values()].some(b=>b.stereo==='either'));
  const ed=edit(d,[1,2]);
  permit(ed,flip,'unassigned crossed double bond');
  assert.ok([...ed.doc.bonds.values()].some(b=>b.stereo==='either'));
}
{
  // A local edit cannot silently fall back to guessing when a chemical
  // reader is unavailable. Whole-molecule geometry is still usable.
  const ed=edit(sample(),[1,15]),whole=edit(sample()),rd=rdkit();
  setRDKit(null);
  try{
    const state=record(ed);flip(ed);
    assert.deepEqual(state,record(ed));assert.equal(ed.app.notices.length,1);
    flip(whole);assert.equal(whole.app.notices.length,0);assert.ok(whole.history.canUndo());
  }finally{setRDKit(rd);}
  assert.equal(key(whole.doc),key(sample()));
}
// The same stereobonds must be checked on file, clipboard, preview and
// ordinary identifier paths. No automatic assignment or edits to the graph.
function radialWedges(angles,wedges,els=['Cl','O','F','Br'],reverse=false) {
  const d=new Doc(),center=d.addAtom(0,0),L=d.style.bondLength;
  const ends=angles.map((v,i)=>d.addAtom(L*Math.cos(v*Math.PI/180),L*Math.sin(v*Math.PI/180),{el:els[i]}));
  const order=ends.map((_,i)=>i);if(reverse)order.reverse();
  for(const i of order)d.addBond(center.id,ends[i].id,{stereo:wedges[i]||''});
  return d;
}
const both=['wedge','hashw'];
let checked=0;
for(const [angles,wedges,els,expected] of [
  [[30,150,-90],both,null,'unreadable'],
  [[30,150,-90],both.slice().reverse(),null,'unreadable'],
  [[30,91,-90],both,null,'unreadable'],
  [[0,180,-90,90],both,null,'unreadable'],
  [[0,180,-90,90],both,['Cl','O','F','H'],'unreadable'],
  [[30,150,-90],[],null,'plain'],
  [[30,150,-90],both,['Cl','F','F'],'plain'],
  [[30,150,-90],['wedge'],null,'assigned'],
  [[30,150,-90],['','hashw'],null,'assigned'],
  [[-15,45,-90],both,null,'assigned'],
  [[30,90,-90],both,null,'assigned'],
  [[30,89,-90],both,null,'assigned'],
  [[60,120,-30,-150],both,null,'assigned'],
  [[0,60,-90,150],both,['Cl','O','F','H'],'assigned']
])for(const reverse of [false,true]){
  const d=radialWedges(angles,wedges,els||undefined,reverse),saved=nativeText(d,Doc.fromJSON);
  const unreadable=expected==='unreadable',scene=buildScene(d);
  const msg=reviewStructure(d,scene).items.filter(t=>t.code==='wedge-ambiguity');
  assert.equal(msg.length,Number(unreadable),angles.join(','));
  const only={atoms:new Set(d.atoms.keys()),bonds:new Set(d.bonds.keys()),texts:new Set()};
  const preflight=inspectScope(d,only,scene).filter(t=>t[0]==='wedge-ambiguity');
  assert.equal(preflight.length,msg.length);
  const full=identifiers(d),lite=identifiers(d,null,{lite:true});
  assert.equal(full.smiles,lite.smiles);
  const group=[...d.atoms.keys()],g=researchGraph(d,group);
  assert.ok(g);assert.equal(!!g.unreadableWedge,unreadable);
  const rx=reactionSmiles([{role:'in',graph:g},{role:'out',graph:g}],new Map(),new Map());
  assert.equal(rx===null,unreadable,JSON.stringify({angles,wedges,els,reverse,rx,expected}));
  assert.equal(chemicalIndex(d,{atoms:group})===null,unreadable);
  if(unreadable){
    assert.equal(full.unreadableWedge,true);
    assert.equal(msg[0].error,false);assert.deepEqual(msg[0].refs,['a1']);
    assert.equal(full.smiles,null);assert.equal(full.inchi,null);assert.equal(full.key,null);
    for(const fn of [()=>makeSmiles(d),()=>makeSmilesFile(d),()=>makeSmilesFile(d,null,{cx:true})]){
      assert.throws(fn,e=>e.message===full.reason);
    }
    assert.ok(makeSvg(d).includes('<polygon'));
    assert.ok(docToMolfile(d).molblock.includes('M  END'));
    only.partial=true;only.atoms.delete(2);
    assert.equal(reviewWedges(d,only).refs.length,0);
  }else{
    assert.equal(full.smiles.includes('@'),expected==='assigned');
    assert.ok(full.inchi);
    assert.equal(makeSmiles(d),full.smiles);
    assert.ok(makeSmilesFile(d,null,{cx:true}).length);
  }
  assert.equal(nativeText(d,Doc.fromJSON),saved);checked++;
}
// Both substituents are drawn to the right of a vertical C=C in the
// first case. Using the first carbon instead of the oxygen reverses E/Z.
// Compare to a separately built, explicit graph, including the wedge pair.
{
  const {cleanNick}=await import('../frontend/dist/js/abbrev.js');
  const {setEnd}=await import('../frontend/dist/js/label-ends.js');
  const {PRESETS,makeStyle}=await import('../frontend/dist/js/styles.js');
  const {scaleArtworkFragment}=await import('../frontend/dist/js/artwork.js');
  const {drawnPlaces}=await import('../frontend/dist/js/label-places.js');
  const form=(mode,contract)=>{
    const d=new Doc(),f=d.addAtom(-15.588,9,{el:'F'});
    const nick=cleanNick({atoms:[['C',0,0,1,0],['C',0,0,1.5,.866],['O',0,0,2.5,.866]],
      bonds:[[0,1,1],[1,2,1]],links:[0,2]});
    const c=d.addAtom(0,0,contract?{label:'CH2CH2O',nick}:{});
    d.addBond(f.id,c.id);
    const x=28.1664, y=15.588, v=d.addAtom(x,y);
    if(contract)setEnd(d.addBond(c.id,v.id),c.id,2,0);
    else{
      const inner=d.addAtom(18.58,-10.73),o=d.addAtom(37.1664,0,{el:'O'});
      d.addBond(c.id,inner.id);d.addBond(inner.id,o.id);d.addBond(o.id,v.id);
    }
    if(mode==='same'||mode==='opposite'){
      const q=d.addAtom(x,y+18),cl=d.addAtom(x+(mode==='same'?1:-1)*15.588,y+27,{el:'Cl'});
      d.addBond(v.id,q.id,{order:2});d.addBond(q.id,cl.id);
    }else{
      const cl=d.addAtom(x,y+18,{el:'Cl'}),br=d.addAtom(x-15.588,y+9,{el:'Br'});
      d.addBond(v.id,cl.id,{stereo:mode});d.addBond(v.id,br.id);
    }
    d.touch();return d;
  };
  const id=d=>{const {smiles,inchi}=identifiers(d);assert.ok(smiles&&inchi);return [smiles,inchi];};
  const expected=new Set();
  for(const mode of ['same','opposite','wedge','hashw']){
    const ref=id(form(mode,false));expected.add(ref[0]);
    for(const preset of PRESETS){
      const d=form(mode,true),st=makeStyle(preset);
      const apply=()=>{
        const f=scaleArtworkFragment(d,[...d.atoms.keys()],new Map(),st,st.bondLength/d.style.bondLength,{x:0,y:0});
        d.style=st;d.touch();f.reflow?.();
      };
      const inspect=()=>{
        const b=[...d.bonds.values()].find(t=>t.ends);
        const scene=buildScene(d),g=scene.bondGeom.get(b.id);
        assert.ok(g.main&&g.a.x>g.b.x);
        assert.ok(Math.abs(drawnPlaces(d)(b.a,b).x-g.a.x)<1e-7);
        assert.deepEqual(id(d),ref,mode+' '+preset.id);
      };
      inspect();apply();inspect();
      const saved=nativeText(d,Doc.fromJSON);
      assert.deepEqual(id(Doc.fromJSON(JSON.parse(saved))),ref);
      apply();assert.equal(nativeText(d,Doc.fromJSON),saved);
    }
  }
  assert.equal(expected.size,4);
  console.log('Stereo at the far letter:',expected.size*PRESETS.length,'style and native round trips');
}

console.log(checked,'wedge cases across chemical identifiers, structure check and artwork preflight');
console.log('Layout transforms:',allowed,'accepted with identity, native, undo and redo;',denied,'rejected with unchanged content, selection and history.');
