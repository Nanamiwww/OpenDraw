// Separate non-incident bonds of the same structure in the shared display
// list. Split the rear strokes themselves. White paint would cover artwork
// on coloured paper and show up in a transparent export.
import {v} from './util.js';

// Only the final, visible gaps are meaningful. Keep their source geometry
// off the public display list so a preview can test a reversal without
// editing the model, serialized artwork or the live hit-test cache.
const bridges=new WeakMap();
const MAX_ORDER=0x7fffffff;
export function crossingLevel(b) {
  const n=b?.crossingOrder;
  return Number.isInteger(n) && Math.abs(n)<=MAX_ORDER ? n : 0;
}
function sortable(a,b) {
  return !a.b.stereo && !b.b.stereo && !a.b.ends && !b.b.ends &&
    !a.shaft && !b.shaft && Math.abs(a.weight-b.weight)<=1e-5;
}
function* visiblePairs(geometry) {
  for (const [rear,g] of geometry) {
    const data=bridges.get(g);
    if (data) for (const {id,manual} of data.above) yield {front:id,rear,manual};
  }
}
export function crossingPairs(scene) {
  return [...visiblePairs(scene.bondGeom)].filter(p=>p.manual).map(({front,rear})=>({front,rear}));
}

// A menu choice must actually reverse a visible pair. Re-run only this
// fragment on uncut rails. Reversing a short shaft, for example, may
// leave too little ink, or close a different gap in a dense projection.
export function crossingChoices(doc,rings,scene,b) {
  const g=scene.bondGeom.get(b.id),normal=crossingLevel(b)?{normal:0}:{};
  const locks=doc.editRules?.locks;
  const lockedBonds=locks?.bonds && new Set(locks.bonds),lockedAtoms=locks?.atoms && new Set(locks.atoms);
  const locked=mark=>lockedBonds?.has(mark.id) || lockedAtoms?.has(mark.a) || lockedAtoms?.has(mark.b);
  if (!g || locked(b)) return {};
  if ((!g.cutBands&&!g.overpass) || b.stereo || b.ends || b.order===9) return normal;
  const initial=new Map();
  for (const other of doc.bondsWithin(new Set(doc.fragmentOf(b.a)))) {
    const geom=scene.bondGeom.get(other.id);
    if (geom) initial.set(other.id,geom);
  }
  const before=[...visiblePairs(initial)];
  const pairs=before.filter(p=>p.manual && (p.front===b.id || p.rear===b.id));
  if (!pairs.length) return normal;
  // A long foreground line can bridge more peers than can safely be
  // passed as function arguments. Check their locks and ranks in one pass.
  let high=0,low=0;
  for (const p of pairs) {
    const peer=doc.bonds.get(p.front===b.id?p.rear:p.front);
    if (locked(peer)) return {};
    const level=crossingLevel(peer);
    high=Math.max(high,level);low=Math.min(low,level);
  }
  for (const [side,n] of [['front',high+1],['back',low-1]]) {
    if (Math.abs(n)>MAX_ORDER) continue;
    const reverse=p=>p.manual && (side==='front'?p.rear:p.front)===b.id;
    if (!pairs.some(reverse)) continue;
    const trial=new Map();
    for (const [id,geom] of initial) {
      const items=bridges.get(geom)?.items||geom.items;
      trial.set(id,{main:geom.main,items:items.slice()});
    }
    separateBridges(doc,rings,trial,{id:b.id,level:n});
    const seen=new Set();
    for (const p of visiblePairs(trial)) seen.add(p.front+'/'+p.rear);
    if (seen.size===before.length && before.every(p=>seen.has(reverse(p)?p.rear+'/'+p.front:p.front+'/'+p.rear)))
      normal[side]=n;
  }
  return normal;
}

// Identify the established cage projections independently of substituents.
// Only rings sharing an edge belong to the same fused/bridged system.
function ringFamilies(rings) {
  const owner=new Map();
  for (const ring of rings.list) {
    const keys=new Set(ring.bonds.map(i=>owner.get(i)).filter(Boolean));
    const group=keys.size?[...keys].sort((a,b)=>b.size-a.size)[0]:new Set();
    for (const x of keys) if (x!==group) for (const i of x) {owner.set(i,group);group.add(i);}
    for (const i of ring.bonds) {owner.set(i,group);group.add(i);}
  }
  const counts=new Map();
  for (const [id,group] of owner) {
    if (!counts.has(group)) counts.set(group,{atoms:new Set(),bonds:0});
    owner.set(id,counts.get(group));
  }
  return owner;
}

function stroke(doc,b,g,family) {
  const mark=b.stereo||'';
  const protectedMark=mark==='wedge'||mark==='hashw'||mark==='bold'||mark==='hash';
  if (!g.main || !g.items.length || (mark && !protectedMark) || ![1,2,3,9].includes(b.order)) return null;
  const {p,q}=g.main,d=v.sub(q,p),length=v.dist(p,q);
  if (!(length>1e-6)) return null;
  const style=doc.styleOf(b),w=protectedMark?style.lineWidth:g.items[0].w;
  const shaft=b.order===9;
  // Stereo strokes and arrowheads are never broken into new marks.
  const lines=protectedMark?[]:shaft?[g.items[0]]:g.items;
  if (lines.some(i=>i.t!=='line')) return null;
  if (family && !mark && (b.order===1||shaft)) {
    family.atoms.add(b.a);family.atoms.add(b.b);family.bonds++;
  }
  return {b,g,family,p,q,d,length,w,lines,style,shaft,protectedMark,
    head:shaft?Math.min(length*.4,style.bondLength*.23):0,
    weight:w/style.lineWidth,x0:Math.min(p.x,q.x),x1:Math.max(p.x,q.x),
    y0:Math.min(p.y,q.y),y1:Math.max(p.y,q.y)};
}

export function separateBridges(doc,rings,geometry,trial=null) {
  if (geometry.size<2) return;
  const families=ringFamilies(rings),members=new Map(),systems=[];
  for (const [id,g] of geometry) {
    const s=stroke(doc,doc.bonds.get(id),g,families.get(id));
    if (!s) continue;
    s.level=id===trial?.id ? trial.level : crossingLevel(s.b);
    // Work on whole molecules, like the editor's incremental move cache.
    // An unrelated ring elsewhere must not change a crossing in this one.
    let group=members.get(s.b.a);
    if (!group) {
      group=[];
      for (const i of doc.fragmentOf(s.b.a)) members.set(i,group);
      systems.push(group);
    }
    group.push(s);
  }
  for (const strokes of systems) {
    if (strokes.length<2) continue;
    findCrossings(strokes);
    for (const s of strokes) if (s.gaps) splitLines(s);
  }
}

// A balanced AABB tree keeps long bonds in a single leaf, regardless of
// page size or zoom. Always split by count, even for coincident centres.
function boundsTree(items) {
  const box={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity,last:-1};
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for (const s of items) {
    box.x0=Math.min(box.x0,s.x0);box.y0=Math.min(box.y0,s.y0);
    box.x1=Math.max(box.x1,s.x1);box.y1=Math.max(box.y1,s.y1);
    box.last=Math.max(box.last,s.rank);
    const x=s.x0+s.x1,y=s.y0+s.y1;
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);
    minY=Math.min(minY,y);maxY=Math.max(maxY,y);
  }
  if (items.length<=8) box.items=items;
  else {
    items.sort(maxX-minX>=maxY-minY ?
      (a,b)=>(a.x0+a.x1)-(b.x0+b.x1) : (a,b)=>(a.y0+a.y1)-(b.y0+b.y1));
    const mid=items.length>>1;
    box.left=boundsTree(items.slice(0,mid));
    box.right=boundsTree(items.slice(mid));
  }
  return box;
}

function overlaps(a,b) {
  return a.x0<b.x1 && a.x1>b.x0 && a.y0<b.y1 && a.y1>b.y0;
}

function findCrossings(strokes) {
  // A pair belongs to its first rail. Reserve explicit layer choices first,
  // then query short rails against long ones, not one huge box against all.
  strokes.sort((a,b)=>Number(!!b.level)-Number(!!a.level) || a.length-b.length || a.b.id-b.b.id);
  strokes.forEach((s,i)=>{s.rank=i;});
  const root=strokes.length>48?boundsTree(strokes.slice()):{items:strokes,last:strokes.length-1};
  // Bound even deliberately superimposed artwork. Count both nodes and
  // leaf candidates. A crowded patch cannot take away the local allowance
  // of a later rail. Isolated long queries can borrow from a linear pool.
  const allowance=160;
  let spare=strokes.length*16;
  const stack=[];
  for (const a of strokes) {
    let left=allowance+spare;
    stack.push(root);
    while (stack.length && left>0) {
      const box=stack.pop();
      left--;
      if (box.last<=a.rank || (box!==root && !overlaps(a,box))) continue;
      if (!box.items) {stack.push(box.right,box.left);continue;}
      for (const b of box.items) {
        if (left<=0) break;
        left--;
        if (b.rank<=a.rank || !overlaps(a,b)) continue;
        // Keep the original left-to-right convention for cage projections.
        if (a.x0<b.x0 || (a.x0===b.x0 && a.b.id<b.b.id)) intersect(a,b);
        else intersect(b,a);
      }
    }
    stack.length=0;
    spare=Math.min(spare,left);
  }
}

function intersect(a,b) {
  if (a.b.a===b.b.a||a.b.a===b.b.b||a.b.b===b.b.a||a.b.b===b.b.b) return;
  const cross=v.cross(a.d,b.d),sine=Math.abs(cross)/(a.length*b.length);
  if (!(sine>.42)) return;
  const delta=v.sub(b.p,a.p),t=v.cross(delta,b.d)/cross,u=v.cross(delta,a.d)/cross;
  if (t<=0||u<=0||t>=1||u>=1) return;
  const usual=rearStroke(a,b,t,u);
  if (!usual) return;
  const manual=sortable(a,b);
  const rear=manual && a.level!==b.level ? (a.level<b.level?a:b) : usual;
  // A changed view can make a previously valid override too short.
  // Prefer the automatic gap to publishing a false junction.
  if (!reserveGap(rear,rear===a?b:a,rear===a?u:t,manual) && rear!==usual)
    reserveGap(usual,usual===a?b:a,usual===a?u:t,manual);
}

function rearStroke(a,b,t,u) {
  if (a.protectedMark||b.protectedMark) return a.protectedMark?(b.protectedMark?null:b):a;
  // Perspective and plane emphasis already change the visible line weight.
  // Local journals can have different base pen widths, so compare the ratio.
  if (Math.abs(a.weight-b.weight)>1e-5) return a.weight<b.weight?a:b;
  if (a.shaft!==b.shaft) return a.shaft?a:b;
  if (a.lines.length!==b.lines.length) return a.lines.length<b.lines.length?a:b;
  const family=a.family===b.family?a.family:null;
  if (family?.bonds===12&&family.atoms.size===8) return a.p.y+a.q.y<b.p.y+b.q.y?a:b;
  if (family && family.atoms.size<=8 && Math.abs(a.length-b.length)>.28*Math.max(a.length,b.length)) return a.length<b.length?a:b;
  // On the chair projection the back rail crosses nearer its midpoint.
  if (Math.abs(Math.abs(t-.5)-Math.abs(u-.5))>=1e-5) return Math.abs(t-.5)<Math.abs(u-.5)?a:b;
  return a.b.id<b.b.id?a:b;
}

// Measure the occupied strip perpendicular to the foreground axis. A
// side-set double bond has an asymmetric strip. Cutting about its centre
// line alone would leave one apparent junction on the second stroke.
function reserveGap(rear,front,at,manual) {
  if (rear.gaps?.[0].length>=16) return;
  if (Math.min(at*front.length,(1-at)*front.length-front.head)<front.w) return;
  const side=(x,y)=>(front.d.x*(y-front.p.y)-front.d.y*(x-front.p.x))/front.length;
  let lo=-front.w/2,hi=front.w/2;
  if (front.protectedMark) {
    const taper=front.b.stereo==='wedge'||front.b.stereo==='hashw';
    const fraction=taper?front.g.main.t0+at*(front.g.main.t1-front.g.main.t0):1;
    hi=front.style.boldWidth*fraction/2+front.w/2;lo=-hi;
  } else for (const l of front.lines) {
    const offset=side(l.x1,l.y1);
    lo=Math.min(lo,offset-l.w/2);hi=Math.max(hi,offset+l.w/2);
  }
  const w=Math.max(rear.w,front.w);
  const margin=Math.max(2.25*w,rear.style.bondLength*.088)-front.w/2;
  const spans=[];
  for (const l of rear.lines) {
    const from=side(l.x1,l.y1),to=side(l.x2,l.y2),len=Math.hypot(l.x2-l.x1,l.y2-l.y1);
    if (!(from*to<0)) return;
    const a=(lo-margin-from)/(to-from),b=(hi+margin-from)/(to-from);
    const left=Math.min(a,b),right=Math.max(a,b);
    // A cut must leave identifiable stubs, all rails of a multiple bond,
    // and the complete head of a coordination arrow.
    if (left*len<1.7*w || (1-right)*len<1.7*w+rear.head) return;
    spans.push([left,right]);
  }
  // The space cut out of each rail is the same strip in page coordinates.
  // Keep its normal so pointing, including at an oblique crossing, can
  // distinguish a real stroke from the invisible axis behind the bridge.
  const nx=-front.d.y/front.length,ny=front.d.x/front.length;
  const origin=nx*front.p.x+ny*front.p.y;
  const explicit=manual && rear.level<front.level;
  (rear.bands??=[]).push({front:front.g,id:front.b.id,manual,explicit,nx,ny,lo:origin+lo-margin,hi:origin+hi+margin});
  rear.gaps??=rear.lines.map(()=>[]);
  spans.forEach((pair,i)=>rear.gaps[i].push(pair));
  return true;
}

function splitLines({g,lines,gaps,bands}) {
  const result=[];
  for (const [i,l] of lines.entries()) {
    const p={x:l.x1,y:l.y1},q={x:l.x2,y:l.y2},length=v.dist(p,q);
    let start=0,visible=0;
    for (const [x,y] of gaps[i].concat([[1,1]]).sort((a,b)=>a[0]-b[0])) {
      if ((x-start)*length>l.w) {
        const a=v.lerp(p,q,start),b=v.lerp(p,q,x);
        result.push({...l,x1:a.x,y1:a.y,x2:b.x,y2:b.y});
        visible+=x-start;
      }
      start=Math.max(y,start);
    }
    if (visible<.3) {
      // A row of automatic crossings can consume most of a short rail.
      // Retry only the explicit gaps, subject to the very same ink floor.
      const chosen=bands.filter(b=>b.explicit);
      if (chosen.length && chosen.length<bands.length)
        splitLines({g,lines,bands:chosen,gaps:gaps.map(row=>row.filter((_,k)=>bands[k].explicit))});
      return;
    }
  }
  // Keep g.main intact so a suspended stroke remains a single editable bond.
  bridges.set(g,{items:g.items.slice(),above:bands.map(({id,manual})=>({id,manual}))});
  g.items.splice(0,lines.length,...result);
  // Only successful cuts participate in hit testing. These are scene data,
  // independent of bond ids, document order and any previous perspective.
  g.cutBands=bands.map(({front,nx,ny,lo,hi})=>{
    front.overpass=true;
    return {nx,ny,lo,hi};
  });
}
