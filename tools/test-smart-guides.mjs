import assert from 'node:assert/strict';
import {Doc} from '../frontend/dist/js/model.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {svgDocument} from '../frontend/dist/js/svgout.js';
import {guideSource,snapMove,guideMarkup} from '../frontend/dist/js/smart-guides.js';
import {alignUnits,distributeUnits,layoutUnits,PLUS_CENTRE} from '../frontend/dist/js/arrange.js';
import {alignmentUnits} from '../frontend/dist/js/rigid-units.js';
import {gridStep,graduation} from '../frontend/dist/js/drafting-aids.js';

const eq=(a,b)=>assert(Math.abs(a-b)<1e-7, a+' differed from '+b);
const refs=(atoms=[],texts=[],arrows=[])=>({atoms:new Set(atoms),texts:new Set(texts),arrows:new Set(arrows)});
const box=(x,y,w=20,h=20,kind='fragment')=>({kind,x,y,box:{x1:x-w/2,x2:x+w/2,y1:y-h/2,y2:y+h/2}});
const model={source:box(0,0),fixed:[box(100,100,60,60)]};
const pan={x:100,y:100};

for (const z of [1/3,1,1.3333,2,4,20]) {
  const model={source:box(0,0),fixed:[box(100,100,120,120)]};
  const {spacing,minor}=graduation(z,false);
  assert(spacing>=56 && spacing/minor>=7);
  assert(graduation(z,true).spacing>=56);
  const snap=snapMove(model,100+4/z,100-4/z,z);
  eq(snap.x,100);eq(snap.y,100);
  assert.equal(snap.guides.x.id,'center');
  const prev=snap.guides;
  const held=snapMove(model,100+7/z,100-7/z,z,{previous:prev});
  eq(held.x,100);eq(held.y,100);
  assert.equal(guideMarkup(model,held,pan,z).match(/smart-guide/g).length,2);
  const far=snapMove(model,100+9/z,100-9/z,z,{previous:prev});
  assert.notEqual(far.guides.x?.id,'center');
  const free=snapMove(model,100+4/z,100-4/z,z,{alt:true,previous:prev,grid:10,crosshair:{x:100,y:100}});
  eq(free.x,100+4/z);eq(free.y,100-4/z);assert.equal(guideMarkup(model,free,pan,z),'');
}
assert.equal(gridStep(20,1),10);assert.equal(gridStep(20,.4),40);
const edges=snapMove(model,82,118,1);
eq(edges.x,80);eq(edges.y,120);
assert.equal(edges.guides.x.id,'start');assert.equal(edges.guides.y.id,'end');
assert.deepEqual(snapMove(null,5,26,2,{shift:true}),{x:0,y:26,guides:{}});
const axis=snapMove(model,102,12,2,{shift:true});
eq(axis.x,100);eq(axis.y,0);
const view={x1:-80,y1:-80,x2:42,y2:40};
assert.deepEqual(snapMove(model,96,96,1,{view}),{x:96,y:96,guides:{}});
const grid=snapMove(model,99,87,1,{smart:false,grid:10});
eq(grid.x,100);eq(grid.y,90);assert.equal(grid.guides.x.id,'grid');
const crosshair={x:34,y:43};
const cross=snapMove(model,31,45,1,{crosshair});
eq(cross.x,34);eq(cross.y,43);
assert.equal(cross.guides.x.one.kind,'crosshair');
assert.equal(snapMove(model,31,45,1,{view,crosshair}).guides.y,undefined);
assert.equal(snapMove(model,31,45,1,{smart:false,crosshair}).guides.x,undefined);
assert.equal(snapMove(model,28,43,1,{crosshair,previous:cross.guides}).x,34);

for (const axis of ['x','y']) {
  const x=axis==='x';
  const item=(at,w)=>x?box(at,0,w,16):box(0,at,16,w);
  for (const [left,right,expect,id] of [[0,50,100,'after'],[50,100,0,'before'],[0,100,50,'between']]){
    const m={source:item(-200,20),fixed:[item(left,20),item(right,20),box(310,310)]};
    const off=expect+203;
    const mv=snapMove(m,x?off:1,x?1:off,1);
    eq(mv[axis],expect+200);
    assert.equal(mv.guides[axis].id,id);
    const lengths=mv.guides[axis].spaces.map(([lo,hi])=>hi-lo);
    lengths.forEach(len=>eq(len,30));
    assert.match(guideMarkup(m,mv,pan,1),/data-snap="(between|after|before)"/);
  }
  const diff={source:item(0,30),fixed:[item(0,10),item(100,40)]};
  const exact=snapMove(diff,x?41:0,x?0:41,1);
  eq(exact[axis],42.5);
}

const doc=new Doc();
const a=doc.addAtom(-80,55),b=doc.addAtom(-60,55);
doc.addBond(a.id,b.id);
const arrow=doc.addArrow(90,20,150,20);
const t=doc.addText(0,0,'Long condition, 10 mol%\nΔ, 40 °C',{arrowAnchor:{id:arrow.id,side:'above'},size:12,align:'center'});
const plus=doc.addText(-22,40,'+',{size:16,chem:false,align:'center'});
const mol=doc.addAtom(300,16,{el:'O'});
const atoms=[a.id,b.id], scene=buildScene(doc);
assert.equal(guideSource(doc,scene,refs([a.id])),null);
const m=guideSource(doc,scene,refs(atoms));
assert.equal(m.fixed.length,3);
const shaft=m.fixed.find(u=>u.kind==='arrow');
eq(shaft.y,20);assert(shaft.box.y1<t.y+5 && shaft.box.x1<90);
const snap=snapMove(m,6,shaft.y-m.source.y+2,1);
eq(m.source.y+snap.y,20);
assert.equal(snap.guides.y.one,shaft);
const sel=refs([...atoms,mol.id],[t.id,plus.id],[arrow.id]);
const group=guideSource(doc,scene,sel);
assert.equal(group.source.kind,'selection');assert.equal(group.fixed.length,0);
const crossSource=guideSource(doc,scene,refs(),{x:93,y:75});
assert.equal(crossSource.source.kind,'crosshair');
assert.equal(crossSource.fixed.length,4);
const arrowSel=guideSource(doc,scene,refs([],[],[arrow.id]));
eq(arrowSel.source.box.y1,shaft.box.y1);
const units=layoutUnits(doc,scene,sel);
assert.equal(units.length,4);
assert(alignUnits(doc,units,'vcenter'));doc.touchGeometry();
eq(arrow.y1,20);eq(plus.y+PLUS_CENTRE*plus.size,20);
for(const u of units.filter(u=>u.kind==='frag'))eq((u.box.y1+u.box.y2)/2,20);
const next=layoutUnits(doc,buildScene(doc),sel);
assert.equal(alignUnits(doc,next,'vcenter'),false);
assert(distributeUnits(doc,next,'h'));doc.touchGeometry();
const arranged=layoutUnits(doc,buildScene(doc),sel).sort((a,b)=>a.box.x1-b.box.x1);
const gaps=arranged.slice(1).map((u,i)=>u.box.x1-arranged[i].box.x2);
assert(gaps[0]>0);gaps.forEach(g=>eq(g,gaps[0]));
assert.equal(distributeUnits(doc,arranged,'h'),false);
assert.deepEqual(t.arrowAnchor,{id:arrow.id,side:'above'});
// groups, linked partners, a shared bracket and a structure's own bracket move as one
{
  const g=new Doc(), pair=(x,y)=>{const p=g.addAtom(x,y),q=g.addAtom(x+14.4,y);g.addBond(p.id,q.id);return [p,q];};
  const m=[[0,0],[60,20],[120,-10],[180,40],[240,5],[300,60]].map(([x,y])=>pair(x,y)), grp=g.newGroup();
  const label=g.addText(5,20,'1',{grp});for(const p of m[0])p.grp=grp;
  g.addGraphic('link',{a:[m[1][1].id],b:[m[2][0].id],style:'hbond'});
  const both=g.addGraphic('bracket',{x:217,y:22,w:100,h:80}), own=g.addGraphic('bracket',{x:307,y:60,w:30,h:30});
  const orbital=g.addGraphic('orbital',{x:60,y:20,size:14,type:'p'});
  g.touch();
  const all={atoms:new Set(g.atoms.keys()),texts:new Set(g.texts.keys()),arrows:new Set(),graphics:new Set(g.graphics.keys())};
  const rel=()=>[label.x-m[0][0].x,label.y-m[0][0].y,m[2][0].x-m[1][0].x,m[2][0].y-m[1][0].y,orbital.y-m[1][0].y,m[3][0].y-both.y,m[4][0].y-both.y,m[5][0].y-own.y];
  const was=rel(), list=alignmentUnits(g,buildScene(g),all);
  assert.equal(list.length,4);
  assert(alignUnits(g,list,'top'));g.touch();
  rel().forEach((x,i)=>eq(x,was[i]));
  alignmentUnits(g,buildScene(g),all).forEach((u,i,l)=>eq(u.box.y1,l[0].box.y1));
  // a structure and its bracket alone can be centred on each other
  const two={atoms:new Set(m[5].map(a=>a.id)),texts:new Set(),arrows:new Set(),graphics:new Set([own.id])};
  own.x+=5;g.touch();
  const alone=alignmentUnits(g,buildScene(g),two);
  assert.equal(alone.length,2);assert(alignUnits(g,alone,'hcenter'));
  eq(own.x,(m[5][0].x+m[5][1].x)/2);
}
const doc2=new Doc(), t1=doc2.addText(-100,30,'Test',{size:18}), t2=doc2.addText(120,70,'Type',{size:10});
const texts=guideSource(doc2,buildScene(doc2),refs([],[t1.id]));
const by=texts.fixed[0].baseline-texts.source.baseline;
const aligned=snapMove(texts,15,by+.15,2);
eq(aligned.y,by);assert.equal(aligned.guides.y.id,'baseline');
t2.rotation=25;
assert.equal(guideSource(doc2,buildScene(doc2),refs([],[t1.id])).fixed[0].baseline,undefined);
const result=buildScene(doc);
assert.doesNotMatch(svgDocument(result.items,result.bbox)+JSON.stringify(doc.toJSON()),/smart-guide|paper-ruler|crosshair/);
console.log('Smart guides: zoom, edges, lock, release, grid, crosshair, baselines, equal ink gaps, captioned reaction axes, partial selections, idempotence and clean output passed.');
