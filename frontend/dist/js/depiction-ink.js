import {atomsBox} from './arrange.js';
import {mirrorWedge} from './cdx-details.js';
// Measure the same labels and clipped bond strokes the renderer exports.
// Geometry alone misses a superscript masking a bond and colliding NH₂ groups.
import {buildScene,segHitsBox,itemBBox} from './render.js';
import {openLabels} from './label-places.js';
import {analyze} from './chem.js';
import {conventionalPose} from './diagram-conventions.js';
import {v,DEG} from './util.js';

const inflate=(b,r)=>({x1:b.x1-r,y1:b.y1-r,x2:b.x2+r,y2:b.y2+r});
const gap=(a,b)=>Math.max(a.x1-b.x2,b.x1-a.x2,a.y1-b.y2,b.y1-a.y2);

// A terminal group facing another ligand can occupy a full bond length on
// one side of its anchor. Use the longer side even if the label later flips.
export function ligandSpans(doc,ids,bl,scene=buildScene(doc)){
  return ids.map(id=>{
    const b=scene.labels.get(id)?.box;
    if(!b||doc.degree(id)!==1)return 0;
    const x=doc.atoms.get(id).x;
    return Math.max(x-b.x1,b.x2-x)/bl+.075;
  });
}

export function inkQuality(doc,bl,scene=buildScene(doc)){
  const labels=[];
  let score=0,hidden=0,collisions=0,short=0,cramped=0;
  for(const [id,l] of scene.labels){
    const atom=doc.atoms.get(id),m=doc.styleOf(atom).marginWidth;
    const sign=l.runs?.at(-1);
    // A horizontal charge is a last resort. Prefer a rotation with room
    // for a superscript near the donor or the metal symbol.
    if(atom.charge&&sign?.kind==='sup'&&sign.y>atom.y)score+=1.2;
    const boxes=l.shapes.map(b=>inflate(b,-m));
    for(const it of l.items)if(it.t!=='text'||l.hidden)boxes.push(itemBBox(it));
    if(boxes.length)labels.push({id,box:l.box,boxes});
  }
  const margin=bl*.105;
  for(const [i,l] of labels.entries())for(let j=0;j<i;j++){
    const r=labels[j];
    if(gap(l.box,r.box)>=margin)continue;
    let d=margin;
    for(const a of l.boxes)for(const b of r.boxes)d=Math.min(d,gap(a,b));
    if(d<0)collisions++;
    score+=Math.min(90,4*(1-d/margin)**2)+(d<0?18:0);
  }
  for(const b of doc.bonds.values()){
    const g=scene.bondGeom.get(b.id);
    if(!g?.main||!g.items.length){hidden++;score+=200;continue;}
    const len=v.dist(g.main.p,g.main.q)/bl,minimum=b.order===9?.62:.22;
    const preferred=(g.main.inlineLength ?? g.main.fullMarginLength ?? v.dist(g.main.p,g.main.q))/bl;
    // A stroke recovered by narrowing its label margins is readable in
    // an authored drawing. During layout it still needs room. Otherwise
    // Se–B–Se rings can skip label clearance and lose their upright pose.
    const compactSingle=b.order===1&&!b.stereo&&g.main.fullMarginLength!==undefined&&len>=minimum;
    if((g.main.inlineLength!==undefined||compactSingle)&&preferred<minimum)cramped++;
    // Reserve a small fixed preference for a complete stroke. Otherwise
    // the least-squares length penalty can outweigh restoring the last
    // fraction of visible ink, particularly for a clipped arrowhead.
    if(len<minimum)short++;
    if(preferred<minimum)score+=(b.order===9?1.4:.36)+16*(1-preferred/minimum)**2;
    if(!labels.length)continue;
    const box={x1:Math.min(g.a.x,g.b.x),y1:Math.min(g.a.y,g.b.y),
      x2:Math.max(g.a.x,g.b.x),y2:Math.max(g.a.y,g.b.y)};
    for(const l of labels){
      if(l.id===b.a||l.id===b.b||gap(l.box,box)>bl*.28)continue;
      let hit=0;
      for(const it of g.items){
        // Double lines, patterned bonds and arrowheads have their own ink.
        const line=it.t==='line',p=line?{x:it.x1,y:it.y1}:g.main.p,q=line?{x:it.x2,y:it.y2}:g.main.q;
        const pad=line?it.w/2:bl*.06;
        for(const b of l.boxes){
          if(segHitsBox(p,q,inflate(b,pad))){hit=2;break;}
          if(segHitsBox(p,q,inflate(b,pad+margin)))hit=1;
        }
        if(hit===2)break;
      }
      if(hit===2){collisions++;score+=45;}
      else if(hit)score+=1.5;
    }
  }
  return {score,hidden,collisions,short,cramped};
}

// Prefer undistorted small rings and regular, legible zigzags. Coordination
// polygons and cage projections are not planar aromatic rings.
export function anglePenalty(doc){
  const rings=analyze(doc).rings;
  let score=0;
  for(const [idx,r] of rings.list.entries()){
    if(r.size>7||r.bonds.some(i=>doc.bonds.get(i).order===9))continue;
    // A bridge spanning two or more shared edges is a projection, so
    // forcing its apparent angles to those of a flat polygon is misleading.
    const fused=r.bonds.flatMap(id=>rings.byBond.get(id)).filter(i=>i!==idx);
    if(new Set(fused).size!==fused.length)continue;
    const target=Math.PI-2*Math.PI/r.size;
    const points=r.atoms.map(i=>doc.atoms.get(i));
    for(const [i,p] of points.entries()){
      const a=v.norm(v.sub(points[(i+r.size-1)%r.size],p)),b=v.norm(v.sub(points[(i+1)%r.size],p));
      const angle=Math.atan2(Math.abs(v.cross(a,b)),v.dot(a,b));
      score+=Math.min(1.5,10*(angle-target)**2);
    }
  }
  for(const [id,p] of doc.atoms){
    if(rings.byAtom.has(id)||doc.bondIdsOf(id).length!==2||!['C','O','N','S'].includes(p.el))continue;
    const [a,b]=doc.neighbors(id);
    if(a.bond.order===9||b.bond.order===9)continue;
    const u=v.sub(a.atom,p),w=v.sub(b.atom,p);
    const target=a.bond.order+b.bond.order>=4?Math.PI:2*Math.PI/3;
    score+=Math.min(2,3*(Math.atan2(Math.abs(v.cross(u,w)),v.dot(u,w))-target)**2);
  }
  return score;
}

// A single salt record should read left-to-right even if the main component
// has just rotated. Use drawn bounds (including subscripts and charges).
function packRecord(doc,bl,apply){
  const fragments=doc.fragments();
  if(fragments.length<2)return 0;
  const scene=buildScene(doc);
  const boxes=fragments.map(ids=>({ids,box:atomsBox(doc,scene,ids)}));
  const mid=b=>(b.y1+b.y2)/2;
  const gap=bl*.72;
  if(!apply){
    const ordered=boxes.map(x=>x.box).sort((a,b)=>a.x1-b.x1);
    let penalty=0;
    for(let i=1;i<ordered.length;i++){
      const a=ordered[i-1],b=ordered[i];
      const d=(b.x1-a.x2)/bl;
      penalty+=Math.min(4,((mid(a)-mid(b))/bl)**2+Math.max(0,.45-d,d-1.4)**2);
    }
    return penalty;
  }
  boxes.sort((a,b)=>b.ids.length-a.ids.length||a.ids[0]-b.ids[0]);
  let x=0,offsetX=0,offsetY=0;
  for(const item of boxes){
    const {ids,box}=item;
    item.dx=x-box.x1;item.dy=-mid(box);
    offsetX+=ids.length*item.dx;offsetY+=ids.length*item.dy;
    x+=box.x2-box.x1+gap;
  }
  for(const {ids,dx,dy}of boxes)for(const id of ids){
    const a=doc.atoms.get(id);
    a.x+=dx-offsetX/doc.atoms.size;
    a.y+=dy-offsetY/doc.atoms.size;
  }
  doc.touchGeometry();return 0;
}

// Pick an orientation on the conventional 30° grid. A spiro pair takes its
// common angle bisector as an axis. Exclude counterions from the principal
// axis so the direction cannot depend on how an SDF ordered its components.
function axes(doc,pose) {
  if(pose){
    // A horizontal phosphate label on a rotated nucleotide may land on
    // a neighbouring bond. Try nearby views in order of increasing tilt.
    // orient() stops spending render work once a clear drawing is found.
    const alternatives=[pose.angle];
    for(const d of [6,12,18,24,30,45,60,75,90])alternatives.push(pose.angle+d*DEG,pose.angle-d*DEG);
    for(let k=-2;k<=3;k++)alternatives.push(k*30*DEG);
    return {cost:t=>7*(1-Math.cos(t-pose.angle))+(pose.flip?12:0),alternatives};
  }
  const group=doc.fragments().sort((a,b)=>b.length-a.length)[0];
  const points=group.map(id=>doc.atoms.get(id));
  const cx=points.reduce((v,a)=>v+a.x,0)/points.length;
  const cy=points.reduce((v,a)=>v+a.y,0)/points.length;
  let xx=0,xy=0,yy=0;
  for(const a of points){
    const x=a.x-cx,y=a.y-cy;
    xx+=x*x;xy+=x*y;yy+=y*y;
  }
  const edges=doc.bondsWithin(new Set(group));
  const metal=edges.some(b=>b.order===9);
  const principal=Math.atan2(2*xy,xx-yy)/2;
  const aspect=Math.hypot(xx-yy,2*xy)/(xx+yy||1);
  const grid=30*DEG;
  const alternatives=[0,-1,1,-2,2,3].map(i=>i*grid);
  if(metal)return {cost:t=>0,alternatives};
  // In an isolated large ring the best compact outline is often circular.
  // A 30° grid must not turn it into a lopsided zigzag polygon.
  if(group.length>=9&&group.every(id=>doc.bondIdsOf(id).length===2)){
    const radii=points.map(p=>Math.hypot(p.x-cx,p.y-cy));
    const loss=8*(Math.max(...radii)-Math.min(...radii))/(Math.max(...radii)||1);
    return {cost:()=>loss,alternatives};
  }
  const {byAtom,list}=analyze(doc).rings;
  for(const id of group){
    const rings=byAtom.get(id);
    if(rings?.length!==2||doc.bondIdsOf(id).length!==4)continue;
    const [a,b]=rings.map(i=>list[i]);
    if(a.atoms.some(i=>i!==id&&b.atoms.includes(i)))continue;
    const p=doc.atoms.get(id);
    const dir=r=>v.norm(doc.neighbors(id).filter(n=>r.atoms.includes(n.atom.id))
      .reduce((s,n)=>v.add(s,v.norm(v.sub(n.atom,p))),{x:0,y:0}));
    const axis=v.sub(dir(a),dir(b));
    if(v.len(axis)<1.5)continue;
    const upright=Math.PI/2-v.angle(axis);
    const closest=upright-Math.PI*Math.round(upright/Math.PI);
    return {cost:t=>4*Math.sin(t-upright)**2,alternatives:[closest,0,closest+Math.PI,closest+Math.PI/2]};
  }
  // Small changes in MOL coordinate rounding must not switch a symmetrical
  // picture by 180°. Prefer the smallest rotation when costs are tied.
  const weight=5*Math.max(0,aspect-.28);
  let cosine=0,sine=0;
  for(const b of edges){
    const theta=12*v.angle(v.sub(doc.atoms.get(b.b),doc.atoms.get(b.a)));
    cosine+=Math.cos(theta);sine+=Math.sin(theta);
  }
  const n=edges.length||1;
  const cost=t=>weight*Math.sin(t+principal)**2+.8*(1-(cosine*Math.cos(12*t)-sine*Math.sin(12*t))/n);
  const k=-Math.atan2(sine,cosine)/12;
  if(Math.abs(k)>.3*DEG&&Math.hypot(cosine,sine)>.6*n)alternatives.push(...alternatives.map(a=>a+k));
  return {cost,alternatives};
}


// When clipping two wide labels leaves only a dot for a bond, open that
// connection locally. Propagate its offset to the whole pendant subtree.
// Every edge of a rigid ring gets the same factor, or we abandon the trial.
function clearLabels(doc,bl) {
  const scene=buildScene(doc),extra=new Map(),rings=analyze(doc).rings;
  const visible=id=>scene.labels.has(id)&&!scene.labels.get(id).hidden;
  for(const e of doc.bonds.values()){
    if(!visible(e.a)||!visible(e.b))continue;
    const g=scene.bondGeom.get(e.id),len=g?.main?(g.main.inlineLength ?? g.main.fullMarginLength ?? v.dist(g.main.p,g.main.q))/bl:0;
    const target=e.order===9?.68:.25;
    if(len>=(e.order===9?.62:.22))continue;
    const distance=v.dist(doc.atoms.get(e.a),doc.atoms.get(e.b))/bl;
    if(distance<.7)continue;
    extra.set(e.id,Math.min(.34,(target-len)/distance));
  }
  if(!extra.size)return false;
  // Keep a shell of labelled ligands symmetric.
  for(const id of doc.atoms.keys()){
    const ids=doc.bondIdsOf(id);
    if(ids.length<3||!ids.every(i=>{
      const e=doc.bonds.get(i);
      return e.order!==9&&visible(e.a)&&visible(e.b)&&!rings.byBond.has(i);
    }))continue;
    const gap=Math.max(...ids.map(i=>extra.get(i)||0));
    if(gap)for(const i of ids)extra.set(i,gap);
  }
  const seen=new Set();
  for(const [i] of extra){
    if(seen.has(i)||!rings.byBond.has(i))continue;
    const connected=new Set([i]);
    let d=0;
    for(const j of connected){
      d=Math.max(d,extra.get(j)||0);
      for(const k of rings.byBond.get(j))for(const e of rings.list[k].bonds)connected.add(e);
    }
    for(const j of connected){extra.set(j,Math.min(.24,d));seen.add(j);}
  }
  const moves=new Map();
  for(const ids of doc.fragments()){
    const queue=new Set([ids[0]]);
    moves.set(ids[0],{x:0,y:0});
    for(const i of queue)for(const {bond,atom}of doc.neighbors(i)){
      const offset=v.mul(v.sub(atom,doc.atoms.get(i)),extra.get(bond.id)||0);
      const shift=v.add(moves.get(i),offset);
      if(moves.has(atom.id)){
        if(v.dist(moves.get(atom.id),shift)>1e-5)return false;
      }else{
        moves.set(atom.id,shift);queue.add(atom.id);
      }
    }
    const mean=v.mul(ids.reduce((s,i)=>v.add(s,moves.get(i)),{x:0,y:0}),1/ids.length);
    for(const i of ids)moves.set(i,v.sub(moves.get(i),mean));
  }
  for(const [id,a]of doc.atoms)Object.assign(a,v.add(a,moves.get(id)));
  doc.touchGeometry();return true;
}

// Work only on the scratch drawing. The caller serializes and verifies the
// final candidate before applying any change to the real document.
export function orient(doc,bl,rotate=true,allowReflection=true) {
  let pose=conventionalPose(doc);
  if(pose?.flip&&!allowReflection)pose=null;
  if(rotate&&pose?.flip){
    const mid=[...doc.atoms.values()].reduce((s,a)=>s+a.y,0)/doc.atoms.size;
    for(const atom of doc.atoms.values())atom.y=2*mid-atom.y;
    for(const b of doc.bonds.values())mirrorWedge(b);
    pose.flip=false;
    doc.touch();
  }
  const {cost,alternatives}=axes(doc,pose);
  const points=[...doc.atoms.values()],multi=doc.fragments().length>1;
  const center={x:0,y:0};
  for(const a of points){center.x+=a.x/points.length;center.y+=a.y/points.length;}
  // (the new layout shows labels such as CH2CH2O in a chain as points)
  const original=points.map(a=>v.sub(a,center)),room=rotate&&[...doc.bonds.values()].some(b=>b.ends);
  let current=room?NaN:0;
  const turn=t=>{
    if(t===current)return;
    for(const [i,p] of points.entries())Object.assign(p,v.add(center,v.rot(original[i],t)));
    current=t;doc.touchGeometry();
    if(room)openLabels(doc);
  };
  const choices=rotate?[...alternatives,...alternatives.map(t=>t+Math.PI)]:[0];
  choices.sort((a,b)=>Math.round(100*cost(a))-Math.round(100*cost(b)));
  let best;
  for(const t of choices){
    const direction=cost(t);
    if(best&&direction>=best.score-.01)continue;
    turn(t);
    const spacing=multi?packRecord(doc,bl,rotate):0;
    const ink=inkQuality(doc,bl);
    const score=direction+ink.score+spacing;
    if(!best||score<best.score-.01)best={score,t,ink};
  }
  if(current!==best.t){turn(best.t);if(multi&&rotate)packRecord(doc,bl,true);}
  if(rotate&&(best.ink.short||best.ink.hidden||best.ink.cramped)){
    const saved=points.map(a=>({x:a.x,y:a.y}));
    if(clearLabels(doc,bl)){
      if(multi)packRecord(doc,bl,true);
      const ink=inkQuality(doc,bl);
      if(ink.score<best.ink.score&&ink.collisions<=best.ink.collisions&&ink.hidden<=best.ink.hidden){
        best.score+=ink.score-best.ink.score;best.ink=ink;
        // Opening a ring to make room for wide labels (e.g. Se–B–Se)
        // may also make its original upright pose readable. Re-evaluate
        // the enlarged coordinates, never the pre-clearance snapshot.
        if(pose&&!multi&&!room&&Math.abs(pose.angle-best.t)>.001){
          const opened=points.map(({x,y})=>({x,y}));
          for(const p of points)Object.assign(p,v.add(center,v.rot(v.sub(p,center),pose.angle-best.t)));
          doc.touchGeometry();
          const aligned=inkQuality(doc,bl);
          const score=cost(pose.angle)+aligned.score;
          if(aligned.short<=ink.short&&aligned.hidden<=ink.hidden&&aligned.collisions<=ink.collisions&&
              score<best.score-.001)best={score,t:pose.angle,ink:aligned};
          else{
            for(const [i,p] of points.entries())Object.assign(p,opened[i]);
            doc.touchGeometry();
          }
        }
      }else{
        for(const [i,p] of points.entries())Object.assign(p,saved[i]);
        doc.touchGeometry();
      }
    }
  }
  return {...best,score:best.score+anglePenalty(doc)};
}
