// Local placement for a structure and its complete generated names. A
// cleaner molecule must not overwrite a neighbour on the reaction canvas.
import { buildScene, layoutText } from './render.js';
import { atomsBox, arrowBox, textBox, unionOf } from './arrange.js';
import { roleAt } from './stoichiometry.js';
import { boxesOverlap } from './util.js';
import { atomTexts } from './cleanup-objects.js';

const centre = b => ({x:(b.x1+b.x2)/2, y:(b.y1+b.y2)/2});
const shift = (b,x,y) => ({x1:b.x1+x,y1:b.y1+y,x2:b.x2+x,y2:b.y2+y});
const inside = (b,x,y) => x>b.x1 && x<b.x2 && y>b.y1 && y<b.y2;

// In displacement space each obstacle excludes a rectangle. An optimum
// sits at zero or on an edge. Sweep nearby edges and try the nearest free
// y-interval at each x, including diagonal escapes from a corner.
function nearest(blocks, obstacles, limit, gap, target, lanes, accepts) {
  const forbidden=[];
  for(const b of blocks)for(const o of obstacles){
    const x1=o.x1-b.x2-gap,x2=o.x2-b.x1+gap;
    if(x1>limit||x2< -limit)continue;
    const y1=o.y1-b.y2-gap,y2=o.y2-b.y1+gap;
    if(y1>limit||y2< -limit)continue;
    forbidden.push({x1,x2,y1,y2});
  }
  if(!forbidden.some(b=>inside(b,0,0))&&lanes.every(r=>r.edge>=0)&&accepts(0,0))return {x:0,y:0};
  const xs=new Set([0,target.x]);
  for(const {u,v,edge}of lanes)if(edge<0){
    xs.add(u*edge);
    if(Math.abs(u)>1e-6)xs.add(edge/u);
  }
  if(forbidden.length<=160)for(const b of forbidden){xs.add(b.x1);xs.add(b.x2);}
  let best=null,loss=Infinity;
  const consider=(x,y)=>{
    const cost=x*x+y*y;
    if(cost>limit*limit||cost>=loss||!accepts(x,y))return;
    loss=cost;best={x,y};
  };
  forbidden.sort((a,b)=>a.y1-b.y1);
  for(const x of xs){
    if(Math.abs(x)>limit||x*x>=loss)continue;
    let lo=-limit,upper=limit;
    for(const {u,v,edge}of lanes){
      if(Math.abs(v)<1e-8){if(u*x>edge+1e-6)upper=-Infinity;}
      else if(v>0)upper=Math.min(upper,(edge-u*x)/v);
      else lo=Math.max(lo,(edge-u*x)/v);
    }
    const span=hi=>{
      hi=Math.min(hi,upper);
      if(hi<lo)return;
      consider(x,Math.max(lo,Math.min(0,hi)));
      consider(x,Math.max(lo,Math.min(target.y,hi)));
    };
    for(const b of forbidden)if(b.x1<x&&x<b.x2){
      span(b.y1);
      lo=Math.max(lo,b.y2);
    }
    span(upper);
  }
  return best;
}

// A reactant tucked just under the shaft would escape a box-intersection
// test while still reading as a condition. In the arrow's own row reserve
// the entire interval between tail and head, including for oblique arrows.
function lane(arrow,role,old,body,bl){
  if(role==='omit')return null;
  const dx=arrow.x2-arrow.x1,dy=arrow.y2-arrow.y1,len=Math.hypot(dx,dy);
  if(len<1e-6)return null;
  const sign=role==='in'?1:-1,u=sign*dx/len,v=sign*dy/len;
  const anchor=role==='in'?{x:arrow.x1,y:arrow.y1}:{x:arrow.x2,y:arrow.y2};
  const half=(b,x,y)=>(Math.abs(x)*(b.x2-b.x1)+Math.abs(y)*(b.y2-b.y1))/2;
  const sameRow=b=>Math.abs((centre(b).x-anchor.x)*v-(centre(b).y-anchor.y)*u)<=half(b,v,u)+.5*bl;
  if(!sameRow(old)&&!sameRow(body))return null;
  const edge=(anchor.x-centre(body).x)*u+(anchor.y-centre(body).y)*v-half(body,u,v)-.4*bl;
  return {u,v,edge};
}

function captions(doc,names,box,bl){
  // Keep the order the user sees, including a pair of system and common
  // names. The anchor of a rotated or right-aligned caption is not its top.
  const labels=[];
  let y=box.y2+.55*bl;
  for(const text of names){
    const b=layoutText(doc,text).box;
    const dx=centre(box).x-centre(b).x,dy=y-b.y1;
    const next=shift(b,dx,dy);
    labels.push({text,dx,dy,box:next});
    y=next.y2+.2*bl;
  }
  return labels;
}

export function cleanupPlacement(doc,groups) {
  if(!groups.length||(!doc.texts.size&&!doc.arrows.size&&groups.length===1&&groups[0].length===doc.atoms.size))return null;
  const scene=buildScene(doc),parts=new Map(),first=new Map(),labels=new Map(),bindings=new Map();
  for(const ids of doc.fragments()){
    parts.set(ids,atomsBox(doc,scene,ids));
    for(const id of ids)first.set(id,ids);
  }
  for(const t of doc.texts.values()){
    const b=textBox(doc,scene,t.id);
    if(b)labels.set(t,b);
    const ids=t.gen?.atoms;
    if(!ids?.length)continue;
    const own=new Set(ids),fs=new Set(ids.map(id=>first.get(id)));
    if([...fs].some(f=>!f||f.some(id=>!own.has(id))))continue;
    bindings.set(t,fs);
  }
  const numbers=atomTexts(doc,scene); // these follow their atoms
  const arrows=[...doc.arrows.values()],staticBoxes=arrows.map(a=>arrowBox(doc,scene,a.id)).filter(Boolean);
  const shapes=[...scene.graphicGeom.values()].map(g=>g.box).filter(Boolean);
  const reaction=arrows.filter(a=>!a.curv&&(a.kind==='arrow'||a.kind==='equil'));
  return (ids,bl)=>{
    const own=new Set(ids.map(id=>first.get(id)));
    const names=[...bindings.keys()].filter(t=>[...bindings.get(t)].every(f=>own.has(f)))
      .sort((a,b)=>a.y-b.y||a.id-b.id);
    const moving=new Set(names),obstacles=[...staticBoxes];
    for(const [f,b] of parts)if(!own.has(f))obstacles.push(b);
    for(const [t,b]of labels)if(!moving.has(t)&&!own.has(first.get(numbers.get(t)?.atom.id)))obstacles.push(b);
    const original=centre(doc.atomBox(ids));
    const old=unionOf([...own].map(f=>parts.get(f)));
    // a bracket or frame already over the structure does not hold it back
    for(const b of shapes)if(!old||!boxesOverlap(b,old))obstacles.push(b);
    const roles=reaction.map(a=>roleAt(original,a));
    return copy=>{
      const after=buildScene(copy);
      const boxes=[...own].map(f=>({f,box:atomsBox(copy,after,f)}));
      const body=unionOf(boxes.map(p=>p.box));
      const namesToMove=captions(doc,names,body,bl);
      const next=centre(copy.atomBox(ids));
      const delta={x:original.x-next.x,y:original.y-next.y};
      const accepts=(x,y)=>reaction.every((a,i)=>roleAt({x:next.x+x,y:next.y+y},a)===roles[i]);
      const growth=Math.max(0,body.x2-old.x2,old.x1-body.x1,body.y2-old.y2,old.y1-body.y1);
      const limit=Math.min(5*bl,Math.max(1.75*bl,growth+.65*bl));
      const lanes=reaction.map((a,i)=>lane(a,roles[i],old,body,bl)).filter(Boolean);
      const offset=nearest([body,...namesToMove.map(t=>t.box)],obstacles,limit,.2*bl,delta,lanes,accepts);
      if(!offset)return null;
      const {x,y}=offset;
      return {x,y,apply(){
        for(const p of boxes)parts.set(p.f,shift(p.box,x,y));
        for(const {text,dx,dy,box}of namesToMove){
          text.x+=dx+x;text.y+=dy+y;
          labels.set(text,shift(box,x,y));
        }
      }};
    };
  };
}
