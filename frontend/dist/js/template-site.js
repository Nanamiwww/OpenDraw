// Automatic stamp operations should not turn a filled carbon into a
// higher-valent atom, or silently reduce a double bond in the template.
import { analyze } from './chem.js';
import { valenceList } from './smiles.js';
import { tr } from './locale-core.js';
import { MERGE_TOL, tplAtomPlain } from './layout.js';
import { bboxOfPoints, expandBox, inBox, pointSegDist, v } from './util.js';

export class SiteError extends Error {
  constructor(conflict){
    super(conflict?tr('与已有结构重叠，请调整方向。'):tr('此处没有可用的连接位点。'));
    this.conflict=conflict;
  }
}

// Number of replaceable implicit hydrogens. An explicit hydrogen count
// is a constraint. For a labelled atom respect free attachment points,
// including the non-root atom in an abbreviation with several ports.
export function availableSites(doc,a) {
  if(a.hc!=null || a.cdElements)return 0;
  const info=analyze(doc).info.get(a.id);
  if(!info||info.err||info.unlocated)return 0;
  if(a.label){
    if(a.nick?.links)return Math.max(0,a.nick.links.length-doc.degree(a.id));
    if(doc.degree(a.id)||info.kind==='formula')return 0;
    return info.kind==='abbr'&&info.h===0 ? 0 : 1;
  }
  // Do not infer a maximum coordination number for transition metals.
  return valenceList(a.el,a.charge)==null ? 1 : info.h;
}

export function shareSite(doc,a,tpl,capacity){
  const i=tpl.attach||0;
  if(doc.degree(a.id)>1||!tplAtomPlain(a)||!tplAtomPlain(tpl.atoms[i])||a.cdElements)return false;
  const orders=tpl.bonds.filter(b=>b.a===i||b.b===i).map(b=>b.order||1);
  if(!orders.length||orders.some(o=>o>3)||doc.neighbors(a.id).some(n=>n.bond.order>3))return false;
  return orders.reduce((sum,n)=>sum+n,0)<=capacity;
}

// A stamp started on blank paper is independent. Drawing from a specific
// atom/bond can also close another gap on that scaffold (angular rings).
// It must not silently absorb a nearby solvent/counterion or make a false
// junction with a different molecule. Check before any mutation.
export function unrelatedContact(doc,pl,bl,grid){
  const anchors=new Set(Object.values(pl.forced||{}));
  if(pl.linkFrom!=null)anchors.add(pl.linkFrom);
  if(doc.atoms.size===anchors.size)return null;
  const pts=pl.pts, tol=bl*MERGE_TOL, r=.16*bl;
  const box=expandBox(bboxOfPoints(pts),tol);
  const c={x:(box.x1+box.x2)/2,y:(box.y1+box.y2)/2};
  const radius=Math.max(box.x2-box.x1,box.y2-box.y1)/2;
  const vertices=pts.filter((p,i)=>pl.forced?.[i]==null);
  let host;
  const unrelated=id=>{
    if(!anchors.size)return true;
    host??=new Set(doc.fragmentOf(anchors.values().next().value));
    return !host.has(id);
  };
  const touches=p=>{
    if(vertices.some(q=>v.dist(p,q)<tol))return true;
    if(pl.tpl)return pl.tpl.bonds.some(b=>pointSegDist(p,pts[b.a],pts[b.b]).d<r);
    return pts.some((q,i)=>pointSegDist(p,q,pts[(i+1)%pts.length]).d<r);
  };
  for(const a of grid?.atoms.at(c,radius)??doc.atoms.values()){
    if(anchors.has(a.id)||host?.has(a.id)||!inBox(a,box))continue;
    if(touches(a)&&unrelated(a.id))return a;
  }
  for(const b of grid?.bonds.at(c,radius)??doc.bonds.values()){
    if(anchors.has(b.a)||anchors.has(b.b)||host?.has(b.a))continue;
    const p=doc.atoms.get(b.a),q=doc.atoms.get(b.b);
    if(Math.min(p.x,q.x)>box.x2||Math.max(p.x,q.x)<box.x1||
       Math.min(p.y,q.y)>box.y2||Math.max(p.y,q.y)<box.y1)continue;
    const hit=vertices.find(x=>pointSegDist(x,p,q).d<r);
    if(hit&&unrelated(b.a))return hit;
  }
  return null;
}

// A second contact can land on an existing atom even when the intended
// anchor is free. Test the actual result of fusion including Kekulé bonds.
export function checkJoinedSites(doc,merged,from){
  if(from==null && merged.created.length===merged.map.length)return;
  const info=analyze(doc).info;
  if(from!=null&&info.get(from)?.err||merged.map.some(id=>info.get(id)?.err))throw new SiteError();
}
