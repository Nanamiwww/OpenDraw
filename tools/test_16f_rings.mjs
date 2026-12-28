// Chair placement and ordinary ring contact checks. All molecules are
// local fixtures, with no browser, user data or storage.
import assert from 'node:assert/strict';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { Editor } from '../frontend/dist/js/editor.js';
import { buildScene } from '../frontend/dist/js/render.js';
import { v, normAngle, DEG } from '../frontend/dist/js/util.js';
import { analyze } from '../frontend/dist/js/chem.js';
import { cleanDocument } from '../frontend/dist/js/cleanup.js';
import { hitCandidates, CACHE_ATOM_COUNT } from '../frontend/dist/js/hit-index.js';
import { chairDirections, chairAnchors } from '../frontend/dist/js/ring-directions.js';
import { ringAt, ringOnBond } from '../frontend/dist/js/layout.js';
import { stamp, templateInk } from '../frontend/dist/js/template-ink.js';
import { availableSites, SiteError } from '../frontend/dist/js/template-site.js';
import { automaticBond, bondAngle } from '../frontend/dist/js/bond-placement.js';
import { docToMolfile, identifiers } from '../frontend/dist/js/io.js';
import { canonicalSmiles } from '../frontend/dist/js/rdkit.js';
await createRuntime();

const make=(doc=new Doc(),variant='chairL')=>Object.assign(Object.create(Editor.prototype),{
  app:{doc},tool:{kind:'ring',size:6,variant}
});
const near=(a,b,why)=>assert.ok(Math.abs(a-b)<1e-7,[a,b,why].join(' / '));
const angular=(actual,expected)=>near(normAngle(actual-expected),0,'bond angle');
const put=(ed,at,hit,guide)=>{
  const pl=ed.computePlacement(at,hit,guide);
  assert.ok(pl&&!pl.blocked);
  return stamp(ed.doc,pl,...ed.placementStyle(pl,hit));
};
const graph=d=>JSON.stringify(d.toJSON());
const identity=d=>canonicalSmiles(docToMolfile(d).molblock);
const signs=['chairL','chairR'];
const center={x:-23,y:15};
const eq=[162,-120,18,-18,60,-162];
let arms=0;
for(const side of signs)for(const deg of [0,90,-37.5]){
  const ed=make(new Doc(),side),sign=side==='chairL'?1:-1;
  const {map}=put(ed,center,null,{angle:DEG*deg});
  const d=ed.doc;
  assert.equal(identity(d),'C1CCCCC1');
  assert.equal(identifiers(d).stereo.atoms.length,0);
  const pos=map.map(id=>d.atoms.get(id));
  assert.ok(v.rot(v.sub(pos[0],pos[3]),-deg*DEG).y*sign<0);
  for(let i=0;i<6;i++){
    const a=pos[i],b=pos[(i+1)%6],c=pos[(i+3)%6],z=pos[(i+4)%6];
    near(v.dist(a,b),ed.bl,'unit bond');
    near(v.dist(v.sub(a,b),v.sub(z,c)),0,'parallel opposite bonds');
    const doc=Doc.fromJSON(d.toJSON()),test=make(doc,side);
    const before=graph(doc);
    const expected=[eq[i],i%2===0?-90:90].map(t=>(deg+sign*t)*DEG);
    assert.equal(chairDirections(doc,a.id).length,2);
    assert.equal(graph(doc),before,'probe must be read only');
    for(let j=0;j<2;j++){
      const directions=chairDirections(doc,a.id);
      assert.equal(directions.length,2-j);
      const theta=expected[j];
      angular(directions[0],theta);
      angular(bondAngle(doc,a.id,theta+4*DEG,1),theta);
      test.scene=buildScene(doc);
      const plan=automaticBond(test,a.id);
      assert.ok(plan&&!plan.target);angular(plan.angle,theta);
      const extra=doc.addAtom(plan.p.x,plan.p.y);
      doc.addBond(a.id,extra.id);
      arms++;
    }
    assert.equal(chairDirections(doc,a.id),null);
    const anchors=chairAnchors(doc,analyze(doc).rings.list[0]);
    assert.deepEqual(new Set(anchors),new Set(doc.atoms.keys()));
    const snapshot=graph(doc);
    const result=cleanDocument(doc,doc.fragments());
    assert.deepEqual([result.changed,result.unchanged,result.failed.length],[0,1,0]);
    assert.equal(graph(doc),snapshot);
    assert.equal(availableSites(doc,doc.atoms.get(a.id)),0);
    assert.equal(automaticBond(test,a.id),null);
    assert.ok([...doc.bonds.values()].every(b=>!b.stereo&&b.order===1));
    assert.equal(identity(doc),canonicalSmiles('CC1(C)CCCCC1'));
    assert.deepEqual(map.map(id=>[doc.atoms.get(id).x,doc.atoms.get(id).y]),pos.map(q=>[q.x,q.y]));
  }
}

// Reject even a close impostor, and do not trigger inside a planar
// regular ring, a distorted chain or a ring already carrying a double.
for(const change of ['planar','perturbed','missing','hetero','wedge','double']){
  const ed=make(),d=ed.doc;
  if(change==='planar')ed.tool={kind:'ring',size:6};
  const {map}=put(ed,center,null);
  const pair=d.bondBetween(map[0],map[1]);
  if(change==='perturbed')d.atoms.get(map[4]).x+=.08*ed.bl;
  if(change==='missing')d.removeBond(pair.id);
  if(change==='hetero')d.atoms.get(map[2]).el='N';
  if(change==='wedge')pair.stereo='wedge';
  if(change==='double')pair.order=2;
  d.touch();
  for(const id of map)assert.equal(chairDirections(d,id),null,change);
  for(const ring of analyze(d).rings.list)assert.deepEqual(chairAnchors(d,ring),[],change);
}

for(const side of signs)for(const requested of [-1,1]){
  const ed=make(new Doc(),side),d=ed.doc;
  const a=d.addAtom(0,0),b=d.addAtom(ed.bl,0),bd=d.addBond(a.id,b.id);
  const hit={type:'bond',id:bd.id};
  const pl=ed.computePlacement(v.mid(a,b),hit,{side:requested});
  assert.ok(!pl.blocked);
  assert.ok(pl.pts.slice(2).every(q=>requested*q.y>0));
  const before={...bd};
  stamp(d,pl,ed.bl);
  assert.deepEqual(d.bonds.get(bd.id),before);
  assert.equal(identity(d),'C1CCCCC1');
  const tip=pl.pts[3],atom=[...d.atoms.values()].find(q=>v.dist(tip,q)<1e-5);
  assert.ok(atom);
  assert.equal(chairDirections(d,atom.id).length,2);
}

// Directed fusion must not incorporate a separate water, spectator ion,
// isotope or fragment. The same drawing is still legal if the obstacle
// is absent. Contact refusal must leave all atoms, bonds and IDs intact.
for(const props of [{el:'O'},{el:'Cl',charge:-1},{el:'C',iso:13},{el:'C',label:'Me'}]){
  const d=new Doc(),bl=d.style.bondLength;
  stamp(d,{n:6,pts:ringAt(center,6,bl),forced:{}},bl);
  const bd=[...d.bonds.values()][1];
  const pts=ringOnBond(d,bd,6),at=pts[3];
  d.addAtom(at.x+.04*bl,at.y,props);
  const before=graph(d);
  assert.throws(()=>stamp(d,{n:6,pts,forced:{0:bd.a,1:bd.b}},bl),e=>e instanceof SiteError&&!!e.conflict);
  assert.equal(graph(d),before);
  assert.equal(d.fragments().length,2);
}
// A blank stamp also must not consume a separate fragment, including
// either orientation of a misleading T junction. Long bonds can have
// both ends outside the preview. Repeat with and without a spatial index.
for(const indexed of [false,true])for(const kind of ['vertex','midpoint','crossbar']){
  const ed=make(),d=ed.doc,bl=ed.bl,pts=ringAt(center,6,bl);
  const p=kind==='midpoint'?v.mid(pts[0],pts[1]):pts[0];
  if(kind==='crossbar'){
    const a=d.addAtom(p.x-6*bl,p.y),b=d.addAtom(p.x+6*bl,p.y);
    d.addBond(a.id,b.id);
  }else d.addAtom(p.x,p.y,{el:'O'});
  if(indexed)for(let j=0;j<CACHE_ATOM_COUNT;j++)d.addAtom(-200-20*j,175);
  ed.scene={...buildScene(d),doc:d,version:d.version};
  hitCandidates(ed);
  assert.equal(!!hitCandidates(ed),indexed);
  const state=graph(d),pl={n:6,pts,forced:{}};
  assert.equal(templateInk(ed,pl,bl,undefined,'#234'),false);
  assert.ok(pl.conflict);
  assert.throws(()=>stamp(d,pl,bl),e=>e instanceof SiteError&&!!e.conflict);
  assert.equal(graph(d),state);
}

// Smart cleanup may still correct an overlong side chain and tidy other
// molecules on the same page. A regular hexagon stays a normal candidate.
{
  const ed=make(),d=ed.doc,bl=ed.bl;
  const {map}=put(ed,center,null);
  const fixed=map.map(id=>d.atoms.get(id));
  const a=fixed[0],b=d.addAtom(a.x-3*bl,a.y-.42*bl);
  d.addBond(a.id,b.id);
  const c=d.addAtom(10*bl,0),f=d.addAtom(14*bl,0);d.addBond(c.id,f.id);
  const ring=analyze(d).rings.list[0];
  assert.deepEqual(new Set(chairAnchors(d,ring)),new Set(map));
  const old=fixed.map(p=>[p.x,p.y]);
  const original=identity(d),res=cleanDocument(d,d.fragments());
  assert.equal(res.failed.length,0);
  assert.equal(res.changed,2);
  assert.ok(res.methods.includes('Chair projection'));
  assert.deepEqual(fixed.map(p=>[p.x,p.y]),old);
  assert.ok(Math.abs(v.dist(a,b)/bl-1)<.05);
  assert.ok(Math.abs(v.dist(c,f)/bl-1)<.05);
  assert.equal(identity(d),original);
}
for(const type of ['wedge','hashw']){
  const ed=make(),d=ed.doc;
  const a=d.addAtom(0,0),b=d.addAtom(ed.bl,0),c=d.addAtom(1.5*ed.bl,ed.bl);
  d.addBond(a.id,b.id,{stereo:type});d.addBond(b.id,c.id);
  const old=[...d.bonds.values()].map(x=>({...x}));
  put(ed,a,{type:'atom',id:a.id});
  assert.deepEqual([...d.bonds.values()].slice(0,2),old);
  assert.equal([...d.bonds.values()].filter(q=>q.stereo).length,1);
  assert.ok(![...analyze(d).info.values()].some(q=>q.err));
}
console.log('Chair projection, fused edges, alternative directional bonds:',arms,
  'substitution steps, false-positive, non-target fragment and stereobond checks passed.');
