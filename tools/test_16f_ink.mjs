// Run from a clean checkout with node tools/test_16f_ink.mjs.
// The companion browser test uses the live drawing, Object and file menus.
import assert from 'node:assert/strict';
import {v} from '../frontend/dist/js/util.js';
import {Doc} from '../frontend/dist/js/model.js';
import {analyze} from '../frontend/dist/js/chem.js';
import {PRESETS,makeStyle} from '../frontend/dist/js/styles.js';
import {buildScene,doublePlacement} from '../frontend/dist/js/render.js';
import {crossingPairs,crossingChoices,crossingLevel} from '../frontend/dist/js/bond-crossings.js';
import {clipboardText,nativeText,recoveryText,parseDrawingText,legacyDrawing} from '../frontend/dist/js/native-file.js';
import {inBondGap} from '../frontend/dist/js/hit-index.js';
import {sceneFor,makeSvg} from '../frontend/dist/js/svg-export.js';
import {perspectiveSelection,tiltTargets,setPaperPositions} from '../frontend/dist/js/perspective.js';
import {itemsToEmf} from '../frontend/dist/js/emf.js';

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,[x,y]);
const center={x:0,y:0};
const all=(d)=>({atoms:new Set(d.atoms.keys()),bonds:new Set(d.bonds.keys()),texts:new Set(),arrows:new Set(),graphics:new Set()});
function proof(d){
  const raw=nativeText(d,Doc.fromJSON),sc=buildScene(d),svg=makeSvg(d);
  assert.deepEqual(sc.items,sceneFor(d).items);
  assert.equal(svg,makeSvg(Doc.fromJSON(parseDrawingText(raw))));
  assert.doesNotMatch(svg,/crossingOrder|bondStacking|\s(?:id|data-[^\s=]+|href|xlink:href)=/);
  assert(itemsToEmf(sc.items,sc.bbox).byteLength>100);
  assert.equal(nativeText(d,Doc.fromJSON),raw);
}
function crossing(mark={},join=true,s=PRESETS[0]){
 const d=new Doc();d.style=makeStyle(s);
 const scale=s.bondLength/14.4;
 const [a,b,c,h]=[[-16,-16],[16,16],[16,-16],[-16,16]].map(([x,y])=>d.addAtom(x*scale,y*scale).id);
 const rear=d.addBond(a,b);
 if(join)d.addBond(b,c);
 const front=d.addBond(c,h,mark);
 const scene=()=>buildScene(d);
 const choices=b=>crossingChoices(d,analyze(d).rings,scene(),b);
 return {d,rear,front,scene,choices};
}

// One stroke or multiple parallel rails. A reversed crossing still has a
// transparent gap on *every* rear rail. A selection alone must have no gap.
for(const s of PRESETS)for(const order of [1,2,3]){
  const {d,rear,front,choices,scene}=crossing({order},true,s);
  const expected=[{front:front.id,rear:rear.id}];
  assert.deepEqual(crossingPairs(scene()),expected);
  assert.deepEqual(choices(rear),{front:1});
  assert.deepEqual(choices(front),{back:-1});
  rear.crossingOrder=1;
  assert.deepEqual(choices(rear),{normal:0,back:-1});
  assert.deepEqual(choices(front),{front:2});
  const sc=scene(),obscured=sc.bondGeom.get(front.id);
  assert.deepEqual(crossingPairs(sc),[{front:rear.id,rear:front.id}]);
  assert(inBondGap(obscured,center));
  assert(!inBondGap(sc.bondGeom.get(rear.id),center));
  assert.equal(obscured.items.length,2*order);
  assert(!makeSvg(d).includes('<rect'));
  const one={...all(d),atoms:new Set([front.a,front.b]),bonds:new Set([front.id])};
  const alone=sceneFor(d,one);
  assert.deepEqual(crossingPairs(alone),[]);
  assert.equal(alone.bondGeom.get(front.id).items.length,order);
  for(const changed of [all(d).atoms,new Set()]){
    const result=buildScene(d,{moving:{prior:sc,changed}});
    assert.deepEqual(result.items,sc.items);
    assert.deepEqual(crossingPairs(result),crossingPairs(sc));
  }
  proof(d);
  delete rear.crossingOrder;
  assert.deepEqual(crossingPairs(scene()),expected);
}
// Never reinterpret stereochemistry, coordination, an explicit projection,
// a disconnected stroke or a shared carbon as a manual crossing.
for(const [mark,join] of [[{},false],[{order:9},true],[{order:2,stereo:'either'},true],
 ...['wedge','hashw','hash','bold','wavy'].map(stereo=>[{stereo},true])]){
  const {d,front,rear,choices,scene}=crossing(mark,join);
  const svg=makeSvg(d);
  assert.deepEqual(choices(front),{});
  assert.deepEqual(choices(rear),{});
  assert.deepEqual(crossingPairs(scene()),[]);
  rear.crossingOrder=9;
  assert.equal(makeSvg(d),svg);
  assert.deepEqual(choices(rear),{normal:0});
}
{
  const {d,rear,front,scene,choices}=crossing();
  for(const id of [front.a,front.b]){const atom=d.atoms.get(id);atom.x*=.07;atom.y*=.07;}
  assert.equal(crossingPairs(scene()).length,1);
  assert.deepEqual(choices(front),{});assert.deepEqual(choices(rear),{});
  const old=makeSvg(d);rear.crossingOrder=1;assert.equal(makeSvg(d),old);
}
{
  const {d,rear,front,scene,choices}=crossing();
  const ref=makeSvg(d);
  d.editRules={locks:{atoms:[front.a]}};
  assert.deepEqual(choices(rear),{});
  assert.deepEqual(choices(front),{});
  delete d.editRules;assert.equal(makeSvg(d),ref);
  d.atoms.get(rear.a).x=-9;d.atoms.get(rear.a).y=-9;
  assert(setPaperPositions(d,tiltTargets(perspectiveSelection(d,all(d).atoms),39,0)));
  assert.deepEqual(crossingPairs(scene()),[]);
  const tilted=makeSvg(d);rear.crossingOrder=8;front.crossingOrder=-8;
  assert.equal(makeSvg(d),tilted);
}

// Envelopes are required only when needed. Older unprotected drawings,
// calculated layout, Office payloads, recovery and editable clipboard data.
{
  const {d,rear,front}=crossing(),before=JSON.parse(nativeText(d,Doc.fromJSON));
  assert.equal(before.version,1);assert.equal(before.requires,undefined);
  assert.equal(crossingLevel(front),0);
  rear.crossingOrder=1;
  const text=nativeText(d,Doc.fromJSON),packet=JSON.parse(text);
  assert.deepEqual(packet.requires,['bondStacking']);
  assert.equal(packet.drawing.version,2);
  assert.equal(nativeText(d,Doc.fromJSON,{office:true}),text);
  assert.equal(recoveryText(d.toJSON()),text);
  assert.deepEqual(legacyDrawing(d.toJSON()),before);
  const read=obj=>Doc.fromJSON(parseDrawingText(JSON.stringify(obj)));
  assert.throws(()=>read(packet.drawing));
  assert.throws(()=>read({...packet,requires:[]}));
  assert.throws(()=>read({...packet,minimumReader:'2.0.0.2300'}));
  for(const bad of [null,true,0,.5,'-2',2147483648,-2147483648]){
    const damaged=structuredClone(packet);
    damaged.drawing.bonds[0].crossingOrder=bad;
    assert.throws(()=>read(damaged));
  }
  const clip=clipboardText(d.extract({atoms:[...d.atoms.keys()]}),Doc.fromJSON,true);
  const copy=Doc.fromJSON(parseDrawingText(clip,{clipboard:true}));
  assert.equal(makeSvg(copy),makeSvg(d));
  const twice=d.clone();twice.insertFragment(copy.toJSON(),100,0);
  assert.equal(crossingPairs(sceneFor(twice)).length,2);
  proof(twice);
  assert.equal(nativeText(d,Doc.fromJSON),text);
}

// The same motifs used in the manual drawing replay. Reflect and reverse
// endpoint order without changing which chemical face receives a short rail.
function trace(d,points,order=[]) {
  const nodes=points.map(p=>Array.isArray(p)?d.addAtom(...p):p);
  return nodes.slice(1).map((at,i)=>d.addBond(nodes[i].id,at.id,{order:order.includes(i)?2:1}));
}
{
  const d=new Doc(),o=d.addAtom(0,0);
  const edges=[[-12,-12],[12,12],[-12,12],[12,-12]].map(([x,y])=>d.addBond(o.id,d.addAtom(x,y).id));
  const sc=buildScene(d);assert.equal(sc.items.length,4);
  assert.deepEqual(crossingPairs(sc),[]);
  for(const b of edges)assert.deepEqual(crossingChoices(d,analyze(d).rings,sc,b),{});
}
{
  // Two crossings on one bond. The middle line must move to the requested
  // side of *both* neighbours or the action must be refused.
  const d=new Doc(),[rail,,a,,b]=trace(d,[[-21,0],[21,0],[9,-16],[9,16],[-9,16],[-9,-16]]);
  const choices=()=>crossingChoices(d,analyze(d).rings,buildScene(d),rail);
  a.crossingOrder=4;b.crossingOrder=-2;
  assert.deepEqual(choices(),{front:5,back:-3});
  d.editRules={locks:{bonds:[b.id]}};
  assert.deepEqual(choices(),{});
  delete d.editRules;
  rail.crossingOrder=choices().front;
  assert.deepEqual(crossingPairs(buildScene(d)),[a,b].map(edge=>({front:rail.id,rear:edge.id})));
  rail.crossingOrder=choices().back;
  const cut=buildScene(d).bondGeom.get(rail.id);
  assert.equal(cut.items.length,3);
  assert([-9,9].every(x=>inBondGap(cut,{x,y:0})));
  assert(!inBondGap(cut,center));proof(d);
}
{
  // Original large-drawing regression: adding one remote zigzag segment
  // used to drop both the display and saved SVG gaps at 1,801 bonds.
  const d=new Doc(),[first,,second]=trace(d,[[-16,-16],[16,16],[16,-16],[-16,16]]);
  first.crossingOrder=crossingChoices(d,analyze(d).rings,buildScene(d),first).front;
  assert.equal(first.crossingOrder,1);
  let tail=second.b;
  for(const n of [1799,1800,1801,1802]){
    while(d.bonds.size<n){
      const i=d.bonds.size,next=d.addAtom(-16-12.47*(i-2),16+7.2*(i%2)).id;
      d.addBond(tail,next);tail=next;
    }
    const sc=buildScene(d);
    assert.deepEqual(crossingPairs(sc),[{front:first.id,rear:second.id}]);
    assert(inBondGap(sc.bondGeom.get(second.id),center));
    assert.deepEqual(crossingChoices(d,analyze(d).rings,sc,first),{normal:0,back:-1});
    const reloaded=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
    assert.deepEqual(crossingPairs(buildScene(reloaded)),crossingPairs(sc));
    const svg=makeSvg(reloaded);
    assert.equal(svg.match(/<line\b/g).length,n+1);
    assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
  }
  const part=all(d);
  part.atoms=new Set([first.a,first.b]);part.bonds=new Set([first.id]);
  assert.deepEqual(crossingPairs(sceneFor(d,part)),[]);
  delete first.crossingOrder;
  assert.deepEqual(crossingPairs(buildScene(d)),[{front:second.id,rear:first.id}]);
}
{
  // Nearly coincident diagonals have mutually overlapping boxes. Count
  // narrow-phase tests instead of timing a particular machine. A sparse
  // orthogonal crossing beyond them must still get its own search budget.
  const n=3600,d=new Doc(),stack=Array.from({length:n+1},(_,i)=>{
    const z=i%2?16:-16;
    return [z-100,z+.001*i];
  });
  const chain=trace(d,[...stack,[-140,-60],[-42,-60],[-42,0],[42,0],[42,32],[0,32],[0,-32]]);
  const under=chain.at(-4),over=chain.at(-1);
  const cross=v.cross;
  let calls=0,sc;
  try{
    v.cross=(a,b)=>{calls++;return cross(a,b);};
    sc=buildScene(d);
  }finally{v.cross=cross;}
  assert(calls<220*d.bonds.size,'unbounded pair scan: '+calls);
  assert.deepEqual(crossingPairs(sc),[{front:over.id,rear:under.id}]);
  const choices=crossingChoices(d,analyze(d).rings,sc,under);
  assert.deepEqual(choices,{front:1});
  under.crossingOrder=choices.front;
  const swapped=buildScene(d);
  assert.deepEqual(crossingPairs(swapped),[{front:under.id,rear:over.id}]);
  assert(inBondGap(swapped.bondGeom.get(over.id),center));
}
{
  // Nine closely spaced double bonds would remove most of the horizontal
  // line. Preserve its selected bridge without weakening the ink floor.
  const d=new Doc(),pts=[[-20,0],[20,0],[20,-13]],double=[];
  for(let i=0;i<9;i++){
    const x=16-i*4,y=i%2?13:-13;
    double.push(pts.length);pts.push([x,y],[x,-y]);
  }
  const edges=trace(d,pts,double),bar=edges[0],tooth=edges[double[4]];
  tooth.crossingOrder=1;
  const sc=buildScene(d);
  assert.deepEqual(crossingPairs(sc),[{front:tooth.id,rear:bar.id}]);
  assert.equal(sc.bondGeom.get(bar.id).items.length,2);
  assert(inBondGap(sc.bondGeom.get(bar.id),center));
  assert(edges.filter(b=>b.order===2).every(b=>sc.bondGeom.get(b.id).items.length===2));
  proof(d);
}
const zig=[[0,0],[2,0],[3,1],[2,2],[0,2],[-1,3],[-3,3],[-4,2],[-3,1],[-4,0],
  [-6,0],[-7,-1],[-6,-2],[-7,-3],[-6,-4],[-4,-4],[-3,-3],[-1,-3],[0,-2],[-1,-1]];
for(const sign of [1,-1])for(const reverse of [false,true]){
  function ringCheck(d,b,side){
    if(reverse)[b.a,b.b]=[b.b,b.a];
    const layout=()=>doublePlacement(d,b,analyze(d));
    assert.equal(layout().mode,'side');
    assert.equal(layout().n.y*layout().side,side);
    proof(d);
    b.dbl='left';assert.equal(layout().side,1);
    b.dbl='right';assert.equal(layout().side,-1);
    b.dbl='center';assert.equal(layout().mode,'center');
  }
  {
    const d=new Doc(),nodes=zig.map(([x,y])=>d.addAtom(x*7.2,y*sign*Math.sqrt(3)*7.2));
    const [edge]=trace(d,nodes.concat(nodes[0]),[0]);
    ringCheck(d,edge,sign);
  }
  {
    const d=new Doc(),a=d.addAtom(-7.2,0),b=d.addAtom(7.2,0);
    const arc=(n,dir)=>{
      let x=b.x,y=0;
      return Array.from({length:n-2},(_,i)=>{
        const angle=(i+1)*2*Math.PI/n;
        x+=14.4*Math.cos(angle);y+=14.4*dir*Math.sin(angle);
        return [x,y];
      });
    };
    const [edge]=trace(d,[a,b,...arc(6,sign),a],[0,2,4]);
    trace(d,[b,...arc(8,-sign),a],[1,3,5]);
    ringCheck(d,edge,sign);
  }
  {
    const d=new Doc(),a=d.addAtom(0,0),b=d.addAtom(0,14.4*sign);
    trace(d,[[-12.47,-7.2*sign],a,[12.47,-7.2*sign]]);
    const edge=reverse?d.addBond(b.id,a.id,{order:2}):d.addBond(a.id,b.id,{order:2});
    const geom=buildScene(d).bondGeom.get(edge.id).items;
    assert.equal(geom.length,2);
    near(geom[0].x1,-geom[1].x1);near(geom[0].y2,geom[1].y2);
    proof(d);
  }
}
{
  const d=new Doc(),[edge]=trace(d,[[-14.4,0],[0,0],[7.2,12.47]],[0]);
  assert.equal(doublePlacement(d,edge,analyze(d)).mode,'side');
}

// Two abbreviations and an oxygen label in the same folded chain. The
// letter adjacent to the attachment stays on its original projection, and
// at least one line width of white space separates the far edge and rail.
for (const dir of [1,-1])for (const s of PRESETS)for(const name of ['NHBoc','OTBDMS']){
 const d=new Doc();d.style=makeStyle(s);const k=s.labelSize/10,tip=name==='NHBoc'?27.2:38;
 const pts=[[0,0],[-16.4,9.6],[-30,-3.2],[-20,-25],[-4,-29],[13,-25],[tip,-8],[tip,8],[tip-12,19.2]].map(([x,y])=>d.addAtom(dir*k*x,k*y));
 pts[0].label=name;pts[4].el='O';pts.at(-1).label='OAc';
 const bb=pts.slice(1).map((b,i)=>d.addBond(pts[i].id,b.id));
 const t=buildScene(d),l=t.labels.get(pts[0].id);
 const pt=pts[0],box=l.box;
 assert(l.unfitted,s.id+' '+name);
 assert(box.x1<pt.x&&pt.x<box.x2&&box.y1<pt.y&&pt.y<box.y2);
 const right=dir>0?box.x2:-box.x1;
 assert(tip*k-right>=1.5*s.lineWidth);
 const incoming=t.bondGeom.get(bb[0].id).items[0];
 near(incoming.x1*pts[1].y,incoming.y1*pts[1].x);
 assert(Math.hypot(incoming.x2-incoming.x1,incoming.y2-incoming.y1)>=.45*s.bondLength);
 const only={...all(d),atoms:new Set([pt.id]),bonds:new Set()};
 assert.deepEqual(sceneFor(d,only).labels.get(pt.id).box,box);
 const before=makeSvg(d);proof(d);
 const reversed=d.toJSON();reversed.atoms.reverse();reversed.bonds.reverse();
 assert.deepEqual(buildScene(Doc.fromJSON(reversed)).labels.get(pt.id).box,box);
 assert.equal(makeSvg(d),before);
}
console.log('16F rail placement, label fitting, crossing choices, hit gaps, clipboard, drawing and recovery passed across',PRESETS.length,'styles.');
