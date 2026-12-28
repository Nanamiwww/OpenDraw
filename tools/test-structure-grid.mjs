import assert from 'node:assert/strict';
import { Doc } from '../frontend/dist/js/model.js';
import { buildScene } from '../frontend/dist/js/render.js';
import { gridSource, planGrid, applyGrid, fitGridColumns } from '../frontend/dist/js/structure-grid.js';
import { atomsBox, selectionInk, graphicBox } from '../frontend/dist/js/arrange.js';

const d=new Doc();
const rec=d.addRecord('hydrate',[['Batch','A1']]);
const left=d.addAtom(-10,4,{el:'O',iso:18,charge:-1,rec:rec.id});
const c=d.addAtom(5,4,{rec:rec.id}), ion=d.addAtom(-6,20,{el:'Na',charge:1,rec:rec.id});
const r1=d.addAtom(34,12), r2=d.addAtom(44,0,{el:'Cl'});
d.addBond(c.id,left.id,{stereo:'wedge'});
d.addBond(r1.id,r2.id,{stereo:'hashw'});
const r3=d.addAtom(64,4,{el:'F'});
function attach(atoms,text,opts={}) {
  return d.addText(20,75,text,{chem:false,align:'center',gen:{lang:'zh',atoms:atoms.map(a=>a.id)},...opts});
}
const first=attach([left,c,ion],'甲醇钠'), second=attach([r1,r2],'长名称需要合理折行，避免盖住邻近结构',{maxWidth:75,italic:true});
const extra=attach([c,left,ion],'sodium methoxide',{gen:{lang:'en',atoms:[c.id,left.id,ion.id]},rotation:7});
const scene=buildScene(d), orig=JSON.stringify(d.toJSON());
const source=gridSource(d,scene);
assert.equal(source.blocks.length,3);
assert.throws(()=>gridSource(d,scene,{atoms:new Set([left.id,c.id,r1.id,r2.id])}));
assert.throws(()=>gridSource(d,scene,{atoms:new Set([r1.id,r3.id])}));
for (const [n,g] of [[0,10],[2.1,5],[4,10],[2,0],[2,Infinity]]) assert.throws(()=>planGrid(source,n,g));
assert.equal(fitGridColumns(source,10,1),0);
assert.equal(fitGridColumns(source,10,1000),3);
const plan=planGrid(source,2,15);
assert.equal(plan.rows,2);
assert.equal(plan.columns,2);
assert.equal(fitGridColumns(source,15,plan.w),2);
assert.equal(JSON.stringify(d.toJSON()),orig);
const cv=d.chemVersion;
assert(applyGrid(d,plan));
assert.equal(d.chemVersion,cv);
assert.throws(()=>planGrid(source,2,15));
assert.equal(first.y,second.y);
assert.equal(c.x-left.x,15);
assert.equal(ion.y-left.y,16);
assert.equal(d.bonds.get([...d.bonds.keys()][0]).stereo,'wedge');
assert.deepEqual(JSON.parse(orig).records,d.toJSON().records);
assert.equal(applyGrid(d,plan),false);
const sc=buildScene(d), bb=t=>sc.textGeom.get(t.id).box;
assert(bb(second).x1-bb(extra).x2>=15-1e-6);
assert(bb(extra).y1>bb(first).y2);
assert(atomsBox(d,sc,[r3.id]).y1>=Math.max(bb(extra).y2,bb(second).y2)+15-1e-6);
const repeat=gridSource(d,sc);
assert.equal(applyGrid(d,planGrid(repeat,2,15)),false);
const fixed=d.addText(20,20,'manual note',{rotation:20});
const arrow=d.addArrow(-10,15,120,15);
const cap=d.addText(0,0,'H2O',{arrowAnchor:{id:arrow.id,side:'above'}});
const scene2=buildScene(d), stationary=JSON.stringify([fixed,arrow,cap,r3]);
assert.throws(()=>gridSource(d,scene2));
assert.throws(()=>gridSource(d,scene2,{atoms:new Set(d.atoms.keys()),arrows:new Set([arrow.id])}));
const partial=gridSource(d,scene2,{atoms:new Set([left.id,c.id,ion.id,r1.id,r2.id])});
const p=planGrid(partial,1,8);
for (const b of partial.fixed) assert(p.box.x1>=b.x2 || p.box.x2<=b.x1 || p.box.y2<=b.y1 || p.box.y1>=b.y2);
applyGrid(d,p);
assert.equal(JSON.stringify([fixed,arrow,cap,r3]),stationary);
const ink=selectionInk(d,buildScene(d),partial.only);
assert(ink.x1>=p.box.x1-1 && ink.y2<=p.box.y2+1);
const d2=new Doc();
const ids=[0,1,2,3].map(i=>d2.addAtom(i*30,0,{el:'I'}).id);
for (const pair of [[0,1],[1,2]]) d2.addText(10,20,'salt',{gen:{lang:'en',atoms:pair.map(i=>ids[i])}});
assert.deepEqual(gridSource(d2,buildScene(d2)).blocks.map(b=>b.ids),[ids.slice(0,3),[ids[3]]]);
// What belongs together stays together: a group with its label, a pair in one
// bracket, hydrogen-bonded partners; a frame around everything follows the grid.
{
  const g=new Doc(), ring=(x,y)=>{const at=[0,1,2,3,4,5].map(i=>g.addAtom(x+14*Math.cos(i*Math.PI/3),y+14*Math.sin(i*Math.PI/3)));at.forEach((a,i)=>g.addBond(a.id,at[(i+1)%6].id));return at;};
  const rings=[[0,0],[70,25],[140,-20],[230,10],[310,0],[400,30]].map(([x,y])=>ring(x,y)), group=g.newGroup();
  const label=g.addText(0,36,'1a',{align:'center'});
  for (const o of [...rings[0],label]) o.grp=group;
  const pair=g.addGraphic('bracket',{x:105,y:0,w:130,h:90,sup:'2+'}), bond=g.addGraphic('link',{a:[rings[3][0].id],b:[rings[4][3].id],style:'hbond'});
  const frame=g.addGraphic('rect',{x:200,y:10,w:500,h:140}), free=g.addText(700,0,'note',{});
  g.touch();
  const held=()=>[label.x-rings[0][0].x,label.y-rings[0][0].y,...[rings[1],rings[2]].flatMap(r=>[r[0].x-pair.x,r[0].y-pair.y]),rings[4][3].x-rings[3][0].x,rings[4][3].y-rings[3][0].y].map(v=>v.toFixed(6));
  const before=held(), note={x:free.x,y:free.y};
  const scene=buildScene(g), plan=planGrid(gridSource(g,scene),2,15);
  assert.deepEqual([plan.rows,plan.columns],[2,2]);
  assert(applyGrid(g,plan));
  assert.deepEqual(held(),before);assert.deepEqual({x:free.x,y:free.y},note);
  assert(bond);
  const drawn=buildScene(g), box=graphicBox(g,drawn,frame.id);
  for (const r of rings) { const b=atomsBox(g,drawn,r.map(a=>a.id)); assert(b.x1>box.x1&&b.x2<box.x2&&b.y1>box.y1&&b.y2<box.y2); }
  assert.equal(applyGrid(g,planGrid(gridSource(g,drawn),2,15)),false);
  // some of the structures in a frame: the frame and the others stay
  const rim=JSON.stringify(g.graphics.get(frame.id)), some=gridSource(g,drawn,{atoms:new Set([...rings[0],...rings[3],...rings[4]].map(a=>a.id)),arrows:new Set()});
  const copy=g.clone();assert(applyGrid(copy,planGrid({...some,doc:copy,version:copy.version},1,10)));
  assert.equal(JSON.stringify(copy.graphics.get(frame.id)),rim);
  // only the pair: two blocks inside their bracket, which is not cut apart
  assert.equal(gridSource(g,drawn,{atoms:new Set([...rings[1],...rings[2]].map(a=>a.id)),arrows:new Set()}).blocks.length,2);
}
console.log('Structure grid: record and caption groups, alignment, wrapping, stereo, idempotence, width fitting and obstacles, own groups, brackets, links and frames passed.');
