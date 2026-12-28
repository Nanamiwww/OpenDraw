// A camera aimed at the plane of a drawing, not a conformer. The stored x/y
// are the actual editable paper positions (including for older readers). The
// only additional data is a bounded, common view on a connected structure.
// No alternate graph, hidden coordinates or stereochemical flags are stored.
const RAD = Math.PI / 180;
export const MAX_TILT = 67.5;
const FORESHORTEN = .21;
const EPS = 1e-9;
const views = new WeakMap();

export function readTilt(p) {
  if (!p || ![p.x,p.y,p.k].every(Number.isFinite)) return null;
  const angle = Math.hypot(p.x,p.y);
  if (angle < EPS || angle > MAX_TILT + EPS || p.k < 0 || p.k > FORESHORTEN*Math.sin(angle*RAD)+EPS) return null;
  return { x:p.x, y:p.y, k:p.k, ...(p.plain===true ? {plain:true} : {}) };
}

function basis(points,x,y) {
  const angle=Math.hypot(x,y), u=x/angle, v=y/angle;
  let first=Infinity,last=-Infinity,bottom=-Infinity,top=Infinity,mean=0;
  const coords=points.map(p=>{
    const a=p.x*u+p.y*v, b=p.y*u-p.x*v;
    first=Math.min(first,a); last=Math.max(last,a);
    top=Math.min(top,b); bottom=Math.max(bottom,b); mean+=b;
    return {id:p.id, a, b};
  });
  return {u,v,coords,mid:(first+last)/2,r:(last-first)/2,s:(bottom-top)/2,
    mean:mean/points.length,cos:Math.cos(angle*RAD),sin:Math.sin(angle*RAD)};
}

function point(id,u,v,a,b) {
  return {id, x:u*a-v*b, y:v*a+u*b};
}

// In a basis along the drag and perpendicular to it, apply a positive
// projective map. Subtract the midpoint shift of the two extreme rays to
// keep the molecule centred. 1-k*t is always positive, as is the determinant.
// In particular neither the side of a double bond nor the order of ligands
// around a wedge centre can flip.
export function projectPlane(flat,x,y,plain=false) {
  const norm=Math.hypot(x,y);
  if (!Number.isFinite(norm)) throw new RangeError('Invalid view angle');
  if (norm < EPS) return flat.map(({id,x,y})=>({id,x,y}));
  const m=Math.min(1,MAX_TILT/norm);
  x*=m; y*=m;
  const {u,v,coords,mid,r,s,mean,cos,sin}=basis(flat,x,y);
  const k=r<EPS ? 0 : FORESHORTEN*sin*r/Math.max(r,s);
  const tilt={x,y,k,...(plain?{plain:true}:{})};
  const shift=r*cos*k/(1-k*k);
  return coords.map(({id,a,b})=>{
    const w=1-(r<EPS ? 0 : k*(a-mid)/r);
    return {...point(id,u,v,mid+cos*(a-mid)/w-shift,mean+(b-mean)/w),tilt};
  });
}

// Recover the front view analytically even after saving, translation or
// editing a vertex. Repeated drags are based on this plane, never on a
// succession of increasingly squashed screen coordinates.
export function frontPlane(points,tilt) {
  const {x,y,k}=tilt;
  const {u,v,coords,mid,r,cos}=basis(points,x,y);
  let sum=0,weight=0;
  for (const t of coords) {
    const q=t.a-mid+r*k;
    t.w=r<EPS ? 1 : (1-k*k)/(1+k*(t.a-mid)/r);
    t.q=q*t.w/cos;
    sum+=t.b*t.w; weight+=t.w;
    t.depth=r<EPS ? 0 : (1-t.w)/FORESHORTEN;
  }
  const mean=sum/weight;
  return coords.map(({id,b,w,q,depth})=>({
    ...point(id,u,v,mid+q,mean+(b-mean)*w),depth,tilt,
  }));
}

const sameTilt=(a,b)=>a.x===b.x && a.y===b.y && a.k===b.k && !!a.plain===!!b.plain;

// All points of one connected component always use one inverse. Newly drawn
// atoms inherit the same view. Conflicting views joined by a new bond are
// treated as ordinary paper coordinates rather than spliced across the bond.
export function viewIndex(doc) {
  const prev=views.get(doc);
  if (prev && prev.version===doc.version) return prev.map;
  const map=new Map(), seen=new Set();
  for (const atom of doc.atoms.values()) {
    if (!atom.tilt || seen.has(atom.id)) continue;
    const members=doc.fragmentOf(atom.id).map(id=>doc.atoms.get(id));
    for (const p of members) seen.add(p.id);
    const tilt=readTilt(atom.tilt);
    if (!tilt || members.some(p=>p.tilt && !sameTilt(p.tilt,tilt))) continue;
    const flat=frontPlane(members,tilt);
    if (!flat.every(inside)) continue;
    for (const p of flat) map.set(p.id,p);
  }
  views.set(doc,{version:doc.version,map});
  return map;
}

function inside(p) {
  return Math.abs(p.x)<1e7 && Math.abs(p.y)<1e7;
}

export function perspectiveSelection(doc,ids) {
  if (!ids?.size) return null;
  const seen=new Set(), groups=[], index=viewIndex(doc);
  for (const id of ids) {
    if (seen.has(id)) continue;
    if (!doc.atoms.has(id)) return null;
    const frag=doc.fragmentOf(id);
    if (frag.some(i=>!ids.has(i))) return null;
    for (const i of frag) seen.add(i);
    if (frag.length<2) continue;
    const flat=frag.map(i=>{
      const {x,y}=index.get(i)||doc.atoms.get(i);
      return {id:i,x,y};
    });
    groups.push({flat,tilt:index.get(id)?.tilt});
  }
  return groups.length ? groups : null;
}

export function tiltTargets(groups,dx,dy) {
  return groups.flatMap(({flat,tilt})=>projectPlane(flat,dx+(tilt?.x||0),dy+(tilt?.y||0),tilt?.plain));
}

export function setPaperPositions(doc,points) {
  if (points.some(p=>!inside(p) || !doc.atoms.has(p.id))) return false;
  let changed=false;
  for (const p of points) {
    const a=doc.atoms.get(p.id);
    if (Math.abs(a.x-p.x)<EPS && Math.abs(a.y-p.y)<EPS &&
        (p.tilt ? a.tilt && sameTilt(p.tilt,a.tilt) : !a.tilt)) continue;
    a.x=p.x; a.y=p.y;
    if (p.tilt) a.tilt=p.tilt; else delete a.tilt;
    changed=true;
  }
  if (changed) doc.touchGeometry();
  return changed;
}

export function transformTilt(tilt,fn) {
  const o=fn({x:0,y:0}), q=fn(tilt);
  const x=q.x-o.x,y=q.y-o.y, scale=Math.hypot(tilt.x,tilt.y)/Math.hypot(x,y);
  return Number.isFinite(scale) ? {...tilt,x:x*scale,y:y*scale} : tilt;
}

// Use one weight per ordinary bond. A taper on a plain single bond would
// resemble a stereochemical wedge. Authored wedge/hash and line styles win.
export function depthWeight(index,bond) {
  if (bond.stereo || bond.order===9) return 1;
  const a=index.get(bond.a), b=index.get(bond.b);
  if (!a || !b || a.tilt.plain) return 1;
  const z=(a.depth+b.depth)*.5;
  return 1 + (z>0 ? (bond.order===1 ? 1.7 : .88) : .43)*z;
}
