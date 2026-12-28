// Check the shipped library against the source SMILES. The four references
// below specify methyl substitution independently of the placement code.
// Real mouse placement and file downloads are covered by the companion UI test.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {GROUPS} from './templates_def.mjs';
import {TEMPLATE_GROUPS} from '../frontend/dist/js/templates.js';
import {Doc} from '../frontend/dist/js/model.js';
import {Editor} from '../frontend/dist/js/editor.js';
import {stamp} from '../frontend/dist/js/template-ink.js';
import {tplAlongDirection} from '../frontend/dist/js/layout.js';
import {implicitH} from '../frontend/dist/js/chem.js';
import {docToMolfile} from '../frontend/dist/js/io.js';
import {nativeText} from '../frontend/dist/js/native-file.js';
import {canonicalSmiles,mappedDepictionIdentity} from '../frontend/dist/js/rdkit.js';
await createRuntime();
const sites=new Map([
  ['1,10-菲咯啉',[1,'n1c(C)ccc2ccc3cccnc3c12']],
  ['蒽醌',[4,'O=C1c2cc(C)ccc2C(=O)c2ccccc21']],
  ['吡咯并吡咯二酮 (DPP)',[3,'O=C1NC(C)=C2C1=CNC2=O']],
  ['荧光素（二负离子）',[21,'[O-]C=1C=C2OC3=CC(C=CC3=C(C2=CC1)C1=C(C(=O)[O-])C=C(C)C=C1)=O']],
  ['金刚烷',[5,'C1C2CC3CC1(C)CC(C2)C3']]
]);
const source=GROUPS.flatMap(g=>g.items);
const library=TEMPLATE_GROUPS.flatMap(g=>g.items);
assert.deepEqual(library.map(t=>[t.name,t.smiles]),source);
const raw=doc=>docToMolfile(doc).molblock;
const smi=doc=>canonicalSmiles(raw(doc));
const wedge=b=>b.stereo==='wedge'||b.stereo==='hashw';
const counts={templates:library.length,placements:0,fused:0,linked:0,wedges:0,mirroredWedges:0};
for(const t of library){
  const [index,reference]=sites.get(t.name)??[0,null];
  assert.equal(t.attach,index,t.name);
  const anchor=t.atoms[t.attach];
  const expected=canonicalSmiles(t.smiles);
  const substitute=canonicalSmiles(reference??((anchor.el==='C'?'C':'CC')+t.smiles.replace(/^\[nH\]/,'n')));
  assert(expected&&substitute,t.name);
  const identity=mappedDepictionIdentity(t.smiles);
  assert(identity,t.name);
  for(const mode of ['free','mirror','atom','bond']){
    const doc=new Doc(),bl=doc.style.bondLength;
    const ed=Object.assign(Object.create(Editor.prototype),{app:{doc},tool:{kind:'tpl',tpl:t}});
    let point={x:0,y:0},hit=null;
    if(mode==='atom'||mode==='bond'){
      const a=doc.addAtom(-bl,0),b=doc.addAtom(0,0),edge=doc.addBond(a.id,b.id,{order:1});
      if(mode==='atom')hit={type:'atom',id:b.id};
      else{hit={type:'bond',id:edge.id};point={x:-bl/2,y:0};}
    }
    const pl=mode==='mirror'?{tpl:t,pts:tplAlongDirection(t,point,{x:1,y:0},bl,true),forced:{},mirror:true}:ed.computePlacement(point,hit);
    const why=t.name+' '+mode;
    assert(pl&&!pl.blocked,why);
    const made=stamp(doc,pl,...ed.placementStyle(pl,hit));
    assert.equal(made.unmerged,0,why);
    assert.equal(doc.fragments().length,1,why);
    const independent=mode==='free'||mode==='mirror';
    if(independent){
      assert(implicitH(doc,made.map[t.attach])>0,why);
      assert.equal(mappedDepictionIdentity(raw(doc)),identity,why);
    }else if(pl.fused)counts.fused++;
    else counts.linked++;
    const target=independent||pl.fused?expected:substitute;
    assert.equal(smi(doc),target,why);
    const reopened=Doc.fromJSON(JSON.parse(nativeText(doc)));
    assert.equal(smi(reopened),target,why);
    assert.equal([...doc.bonds.values()].filter(wedge).length,t.bonds.filter(wedge).length,why);
    for(const b of t.bonds.filter(wedge)){
      const bond=doc.bondBetween(made.map[b.a],made.map[b.b]);
      assert.equal(bond.a,made.map[b.a],why);
      assert.equal(bond.b,made.map[b.b],why);
      const expected=pl.mirror?(b.stereo==='wedge'?'hashw':'wedge'):b.stereo;
      assert.equal(bond.stereo,expected,why);
      assert.equal(reopened.bonds.get(bond.id).stereo,expected,why);
      counts.wedges++;if(pl.mirror)counts.mirroredWedges++;
    }
    counts.placements++;
  }
}
console.log('Template SMILES, substitution sites, fusion, wedge direction and native round trips passed.',JSON.stringify(counts));
