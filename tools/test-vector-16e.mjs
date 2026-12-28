// One display list for the drawing, editable vector objects, and print.
// No desktop bridge, system clipboard or installed font required.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {Doc} from '../frontend/dist/js/model.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {inBondGap,inkDistance} from '../frontend/dist/js/hit-index.js';
import {perspectiveSelection,tiltTargets,setPaperPositions} from '../frontend/dist/js/perspective.js';
import {charAdvances,textWidth} from '../frontend/dist/js/textmetrics.js';
import {svgDocument} from '../frontend/dist/js/svgout.js';
import {makeSvg,sceneFor} from '../frontend/dist/js/svg-export.js';
import {outlineDisplay} from '../frontend/dist/js/svg-outline.js';
import {outlinedSvg} from '../frontend/dist/js/exporter.js';
import {itemsToEmf} from '../frontend/dist/js/emf.js';

const length=l=>Math.hypot(l.x2-l.x1,l.y2-l.y1);
const near=(x,y,epsilon=.0001)=>assert(Math.abs(x-y)<epsilon,[x,y]);
const raw=svg=>svg.replace(/<\/?g>/g,'');
function samePrimitives(d,sc){
  const svg=makeSvg(d);
  assert.doesNotMatch(svg,/\s(?:id|data-[^\s=]+|href|xlink:href)=/);
  assert.equal(raw(svg),raw(svgDocument(sc.items,sc.bbox,{title:'OpenDraw'})));
  return svg;
}
function cross(front={},back={},joined=true){
  const d=new Doc();
  const [a,b,c,h]=[[-9,-9],[21,21],[15,-15],[-15,15]].map(([x,y])=>d.addAtom(x,y).id);
  const x=d.addBond(a,b,front);
  if(joined)d.addBond(b,c);
  const y=d.addBond(c,h,back);
  const pieces=(sc=buildScene(d))=>[x,y].map(b=>sc.bondGeom.get(b.id).items);
  return {d,x,y,pieces};
}

// The unbroken bond remains available to the editor. Do not cut a
// stereo mark, an intentionally crossed alkene, or an arrowhead.
for(const [front,expected] of [
  [{},[1,2]], [{order:2},[2,2]], [{order:2,dbl:'center'},[2,2]],
  [{order:3},[3,2]], [{order:9},[4,1]], [{order:2,stereo:'either'},[2,1]],
  [{stereo:'wedge'},[1,2]], [{stereo:'bold'},[1,2]],
  [{stereo:'hash'},[null,2]], [{stereo:'hashw'},[null,2]],
]){
  const {d,x,y,pieces}=cross(front);
  const before=JSON.stringify(d.toJSON()),sc=sceneFor(d);
  const [u,v]=pieces(sc);
  if(expected[0]===null)assert(u.length>=4);
  else assert.equal(u.length,expected[0]);
  assert.equal(v.length,expected[1]);
  assert(sc.bondGeom.get(y.id).main && sc.bondGeom.get(x.id).main);
  if(expected[1]===2){
    const [a,b]=v;
    assert(length(a)>1 && length(b)>1);
    assert(Math.hypot(b.x1-a.x2,b.y1-a.y2)>2);
    assert.equal(a.ref,b.ref);
    const back=sc.bondGeom.get(y.id),top=sc.bondGeom.get(x.id);
    assert.equal(top.overpass,true);
    assert(inBondGap(back,{x:0,y:0}));
    assert(!inBondGap(top,{x:0,y:0}));
    for(const part of v){
      const mid={x:(part.x1+part.x2)/2,y:(part.y1+part.y2)/2};
      assert(!inBondGap(back,mid));
      assert.equal(inkDistance(back,mid,.01),0);
    }
    assert(inkDistance(back,{x:0,y:0},20)>1);
  }
  if(front.order===9){
    for(const head of u.slice(-2)){
      near(head.x2,21);near(head.y2,21);
    }
  }
  const svg=samePrimitives(d,sc);
  assert(!svg.includes('<rect'));
  if(expected[1]===2)assert.match(svg,/<g><line [^>]*\/><line [^>]*\/><\/g>/);
  assert.equal(JSON.stringify(d.toJSON()),before);
  assert.equal(makeSvg(Doc.fromJSON(JSON.parse(before))),svg);
  const changed=new Set(d.atoms.keys());
  assert.deepEqual(buildScene(d,{moving:{prior:sc,changed}}).items,sc.items);
  assert.deepEqual(buildScene(d,{moving:{prior:sc,changed:new Set()}}).items,sc.items);
}
assert.deepEqual(cross({}, {}, false).pieces().map(v=>v.length),[1,1]);
assert.deepEqual(cross({stereo:'wedge'},{stereo:'wedge'}).pieces().map(v=>v.length),[1,1]);
{
  const d=new Doc(),o=d.addAtom(0,0);
  for(const [x,y]of [[-12,-12],[12,12],[12,-12],[-12,12]])d.addBond(o.id,d.addAtom(x,y).id);
  assert.equal(buildScene(d).items.length,4); // shared carbon stays connected
}
for(const degrees of [-39,39]){
  const {d,pieces}=cross();
  assert(setPaperPositions(d,tiltTargets(perspectiveSelection(d,new Set(d.atoms.keys())),degrees,0)));
  const [u,v]=pieces();
  assert.deepEqual([u.length,v.length],degrees>0?[1,2]:[2,1]);
  assert((u.length===1)===(u[0].w>v[0].w));
  samePrimitives(d,sceneFor(d));
}

// A terminal abbreviation may borrow spare space from its own straight
// single bond. The tip, atom anchor, and exported text must all stay clear.
function folded(tip=27.2,dir=1){
  const d=new Doc(),points=[[0,0],[-18,0],[-31,-12],[-24,-28],[-5,-31],[14,-29],[tip,-15],[tip,15],[12,24]];
  const atoms=points.map(([x,y])=>d.addAtom(x*dir,y)),a=atoms[0];
  a.label='NHBoc';
  const bonds=atoms.slice(1).map((p,i)=>d.addBond(atoms[i].id,p.id));
  return {d,a,bonds,atoms};
}
// The y=.5 input was a negative in 16E. A shallow incoming single bond
// can now give up length without changing direction, even under reflection.
for(const dir of [1,-1])for(const rise of [0,.5]){
  const {d,a,bonds,atoms}=folded(27.2,dir);
  atoms[1].y=rise;
  const before=JSON.stringify(d.toJSON()),sc=buildScene(d),l=sc.labels.get(a.id);
  const b=l.box;
  assert(l.unfitted);
  assert(b.x1<a.x && b.x2>a.x);
  assert(27.2-dir*(dir>0?b.x2:b.x1)>1);
  const entry=sc.bondGeom.get(bonds[0].id).items[0];
  assert(length(entry)>7.2);
  assert(Math.abs(entry.x1*rise-entry.y1*atoms[1].x)<1e-7);
  const only={atoms:new Set([a.id]),bonds:new Set(),arrows:new Set(),texts:new Set()};
  assert.deepEqual(buildScene(d,{only}).labels.get(a.id).box,b);
  samePrimitives(d,sc);
  assert.equal(JSON.stringify(d.toJSON()),before);
}
for(const configure of [
  ({atoms})=>{atoms[6].x=atoms[7].x=26}, // cannot fit
  ({atoms})=>{atoms[6].x=atoms[7].x=31}, // already clear
  ({atoms})=>{atoms[1].y=18}, // too steep to move a horizontal label
  ({bonds})=>{bonds[0].stereo='wedge'},
  ({bonds})=>{bonds[2].order=9},
  ({bonds,a})=>{bonds[0].ends=[[a.id,0,2]]},
  ({a})=>{a.iso=15},
  ({d,a})=>{d.addBond(a.id,d.addAtom(10,8).id)},
]){
  const c=folded();configure(c);
  assert(!buildScene(c.d).labels.get(c.a.id).unfitted);
}

{
  const {d,a,bonds}=folded();a.label=null;
  const sc=buildScene(d);
  assert(!sc.labels.has(a.id));
  const line=sc.bondGeom.get(bonds[0].id).items[0];
  assert.deepEqual([line.x1,line.y1],[a.x,a.y]);
}

// Mixed scientific captions and the exported EMF character spacing.
for(const [bold,italic,width] of [[false,false,798],[true,false,821],[false,true,837],[true,true,822]]){
  const opts={bold,italic};near(textWidth('Φ',1000,opts),width);
  for(const s of ['Φ μµ λ ε ξ ζ Ψ π ΔΓ','O   AgNO','Å ½ ≈ ¼','To AV']){
    near(charAdvances(s,10,opts).reduce((a,b)=>a+b,0),textWidth(s,10,opts));
  }
}
const d=new Doc();
d.addText(0,0,'Φ_{PL}   τ_{av}\nH2O   AgNO3   SO4^{2−}',{size:10,chem:true});
d.addArrow(0,30,42,30);
const sc=sceneFor(d),svg=samePrimitives(d,sc);
assert.match(svg,/<g><text [\s\S]*?<\/text><text [\s\S]*?<\/text><\/g>/);
assert.match(svg,/>Φ<\/tspan>/);
const emf=Buffer.from(itemsToEmf(sc.items,sc.bbox)),texts=[];
for(let at=0;at<emf.length;){
  const r=emf.subarray(at),size=r.readUInt32LE(4);
  assert(size>0 && size<=r.length);
  if(r.readUInt32LE()===84){
    const n=r.readUInt32LE(44),start=r.readUInt32LE(48),dx=r.readUInt32LE(72);
    texts.push({text:r.toString('utf16le',start,start+2*n),x:r.readInt32LE(36),
      advances:Array.from({length:n},(_,i)=>r.readInt32LE(dx+4*i))});
  }
  at+=size;
}
assert.equal(texts[0].text,'Φ');assert.equal(texts[1].text,'PL');
near(texts[0].advances[0]/20,7.98,.026);
near((texts[1].x-texts[0].x)/20,7.98,.051);
const part=texts.find(t=>t.text==='O   AgNO');
near(part.advances.reduce((a,b)=>a+b,0)/20,42.8,.026);

const file=path.join(process.env.OD_TEST_FONTS || path.join(process.env.SystemRoot||'C:/Windows','Fonts'),'arial.ttf');
if(fs.existsSync(file)){
  const data=new Uint8Array(fs.readFileSync(file));
  const fonts={find:async name=>name==='Arial'?{key:'Arial',read:async(o,n)=>data.slice(o,o+n)}:null};
  const paths=await outlineDisplay(sc.items,sc.bbox,fonts);
  const outline=(await outlinedSvg(d,null,{fonts})).svg;
  assert.equal(raw(outline),raw(svgDocument(paths.items,paths.bbox,{title:'OpenDraw'})));
  assert.match(outline,/<g><path [^>]*\/><path /);
  assert(!/<text|\sid=/.test(outline));
}
console.log('16E display-list, perspective, gaps, terminal labels, SVG objects and EMF spacing passed. Arial outlines:',fs.existsSync(file));
