import {DEG,normAngle,snapAngle,v,pointSegDist} from './util.js';
import {MERGE_TOL,newBondAngles} from './layout.js';
import {chairDirections} from './ring-directions.js';
import {hitCandidates} from './hit-index.js';
import {segHitsBox} from './render.js';
import {CAP_HEIGHT} from './textmetrics.js';
import {tr} from './locale-core.js';
import {analyze} from './chem.js';
import {valenceList} from './smiles.js';
import {availableSites} from './template-site.js';
import {linkedLabel} from './template-ink.js';

// A terminal carbon is linear for C≡C–, –C≡C and =C= alike. Use
// the actual atom anchors, not the grid point that triggered the snap.
function linearAxis(doc,id,order) {
  if(id==null||order<1||order>3||doc.degree(id)!==1)return null;
  const a=doc.atoms.get(id);
  if(a.el!=='C'||a.label||a.cdElements)return null;
  const {atom,bond}=doc.neighbors(id)[0];
  if(bond.order+order!==4||v.dist(a,atom)<1e-6)return null;
  return Math.atan2(a.y-atom.y,a.x-atom.x);
}

export function alkyneAxis(doc,id) {
  return linearAxis(doc,id,1);
}

export function alongAxis(axis,origin,tip) {
  return axis==null || (v.dist(origin,tip)>1e-6 &&
    Math.abs(normAngle(Math.atan2(tip.y-origin.y,tip.x-origin.x)-axis))<=.5*DEG);
}

export function straightConnection(doc,a,b,order=1) {
  return alongAxis(linearAxis(doc,a.id,order),a,b) && alongAxis(linearAxis(doc,b.id,order),b,a);
}

// Keep the same local directions for a click, a dragged bond and the
// first bond of a chain. Only recognised chairs supply axial candidates.
export function placementAngles(doc,id,order=1) {
  if(order===1&&id!=null){
    const chair=chairDirections(doc,id);
    if(chair)return chair;
  }
  return newBondAngles(doc,id,order);
}

// Keep a rotated chain, alkyne or ring substituent exactly aligned with
// its local geometry. The rest of the circle still uses the 15° grid.
export function bondAngle(doc,id,angle,order) {
  if (id!=null && doc.degree(id)>0 && order!==9) {
    const straight=linearAxis(doc,id,order);
    if(straight!=null)return straight;
    for (const t of placementAngles(doc,id,order))
      if (Math.abs(normAngle(t-angle))<=6*DEG) return t;
  }
  return snapAngle(angle,15);
}

// Automatic growth must not silently overfill either end. Keep ordinary
// manual edits possible, including coordination and expanded valences.
export function canExtend(doc,id,order=1) {
  const a=doc.atoms.get(id);
  if(!a)return false;
  if(order===9)return true;
  if(a.label || a.cdElements)return availableSites(doc,a)>=order;
  const limits=valenceList(a.el,a.charge);
  if(!limits)return true;
  const info=analyze(doc).info.get(id);
  if(!info || info.err || info.unlocated)return false;
  if(a.hc==null && info.h>=order)return true;
  const total=info.bondSum+(a.hc??0)+(a.rad===1?1:a.rad===2?2:0)+order;
  return limits.some(limit=>total<=limit);
}

// An automatic addition should not cross another atom's printed name.
// The existing hit grid includes the whole label. Inspect actual ink runs,
// excluding the clipping margin and the empty space between rows. An
// attachment site is different: its own hydrogen count may be changing.
export function crossesInk(label,p,q,clearance=0){
  for(const r of label?.runs||[]){
    if(r.w<=0||!r.s?.trim())continue;
    const pad=clearance>0 ? -Math.min(clearance,.075*r.size) : Math.min(.035*r.size,.15*r.w);
    const ink={x1:r.x+pad,x2:r.x+r.w-pad,y1:r.y-CAP_HEIGHT*r.size+pad,y2:r.y-pad};
    if(segHitsBox(p,q,ink))return true;
  }
  return false;
}

export function obstructingLabel(ed,index,p,q,from,to){
  const labels=ed.scene?.labels;
  if(!labels?.size)return null;
  const mid=v.mid(p,q),reach=v.dist(p,q)/2+.01;
  for(const a of index?.at(mid,reach)??ed.doc.atoms.values()){
    if(a.id===from||a.id===to)continue;
    const l=labels.get(a.id),box=l?.box;
    if(!box||l.hidden||box.x1>mid.x+reach||box.x2<mid.x-reach||
        box.y1>mid.y+reach||box.y2<mid.y-reach||ed.history?.hidden?.atoms?.includes(a.id))continue;
    if(crossesInk(l,p,q))return a;
  }
  return null;
}

// An atom on another bond reads as a junction. Check both directions,
// keeping legitimate crossings of two bond interiors available.
export function bondAtTip(doc,index,p,bl,hidden) {
  const r=bl*.16;
  for(const b of index?.at(p,r)??doc.bonds.values()){
    if(hidden?.bonds?.includes(b.id))continue;
    const a=doc.atoms.get(b.a),z=doc.atoms.get(b.b);
    if(p.x<Math.min(a.x,z.x)-r||p.x>Math.max(a.x,z.x)+r||
       p.y<Math.min(a.y,z.y)-r||p.y>Math.max(a.y,z.y)+r)continue;
    const h=pointSegDist(p,a,z);
    if(h.t>0&&h.t<1&&h.d<r)return p;
  }
  return null;
}

export function atomOnSegment(doc,index,a,b,r,from,to,hidden) {
  const mid=v.mid(a,b),reach=v.dist(a,b)/2+r;
  for(const q of index?.at(mid,reach)??doc.atoms.values()) {
    if(q.id===from||q.id===to||hidden?.includes(q.id))continue;
    if(Math.abs(q.x-mid.x)>reach||Math.abs(q.y-mid.y)>reach)continue;
    if(pointSegDist(q,a,b).d<r)return q;
  }
  return null;
}

// A forced sp extension can put its end well away from the pointer.
// Never merge an unrelated fragment or cross a label just because the
// projected point is occupied. The editor checks a direct hit first.
export function axisOccupied(ed,start,tip,order,bl) {
  if(linearAxis(ed.doc,start.id,order)==null)return false;
  const grid=hitCandidates(ed),hidden=ed.history?.hidden;
  return !!(atomOnSegment(ed.doc,grid?.atoms,start,tip,bl*MERGE_TOL,start.id,null,hidden?.atoms)||
    bondAtTip(ed.doc,grid?.bonds,tip,bl,hidden)||
    obstructingLabel(ed,grid?.atoms,start,tip,start.id));
}

// A separate substituent may touch only its parent. A second contact
// could otherwise be fused by mergeTemplate, even on a hidden atom.
export function sproutConflict(ed,pts,bl,from,tpl=null) {
  const grid=hitCandidates(ed),index=grid?.atoms,r=bl*MERGE_TOL;
  for (const p of pts) {
    for (const a of index?.at(p,r)??ed.doc.atoms.values())
      if (v.dist(p,a)<r)return a;
    if(bondAtTip(ed.doc,grid?.bonds,p,bl))return p;
  }
  const at=ed.doc.atoms.get(from),anchor=pts[tpl?.attach||0];
  const link=at&&(atomOnSegment(ed.doc,index,at,anchor,r,from)||
    obstructingLabel(ed,index,at,anchor,from));
  if(link)return link;
  // The old NH₂⁺ label can occupy the future ring edge even though
  // NH⁺ will be on the other side. All other atoms keep their labels.
  const projected=at&&linkedLabel(ed,from,anchor,bl);
  const check=(p,q)=>atomOnSegment(ed.doc,index,p,q,r)||
    obstructingLabel(ed,index,p,q,from)||(projected&&crossesInk(projected,p,q)?at:null);
  if(tpl){
    for(const b of tpl.bonds){
      const hit=check(pts[b.a],pts[b.b]);
      if(hit)return hit;
    }
  }else for(let i=0;i<pts.length;i++){
    const hit=check(pts[i],pts[(i+1)%pts.length]);
    if(hit)return hit;
  }
  return null;
}

// Settle a click or a sprout key by atom *positions*. A label may extend
// well beyond the atom and must never cause an accidental connection.
// A closure within the same molecule is allowed. Joining two separate
// molecules requires an explicit drag to the other atom.
export function automaticBond(ed,id,order=1,fixed=null) {
  const doc=ed.doc, a=doc.atoms.get(id), bl=ed.bondLengthFor(id);
  if(!canExtend(doc,id,order))return null;
  const choices=fixed==null ? placementAngles(doc,id,order) : [fixed];
  const grid=hitCandidates(ed),index=grid?.atoms,hidden=ed.history?.hidden?.atoms;
  const limit=bl*MERGE_TOL;
  let fallback=null;
  for(const angle of choices){
    const p={x:a.x+bl*Math.cos(angle),y:a.y+bl*Math.sin(angle)};
    let gap=bl*.48, close=null,ambiguous=false;
    for (const b of index?.at(p,gap)??doc.atoms.values()){
      if (id===b.id||hidden?.includes(b.id))continue;
      const r=v.dist(b,p);
      if(r<limit) {
        if(close){ambiguous=true;break;}
        close=b;
      }
      gap=Math.min(gap,r);
    }
    if(ambiguous || (!close&&bondAtTip(doc,grid?.bonds,p,bl,ed.history?.hidden)) ||
       atomOnSegment(doc,index,a,close||p,limit,id,close?.id,hidden) ||
       obstructingLabel(ed,index,a,close||p,id,close?.id))continue;
    if(close){
      if(!doc.bondBetween(id,close.id)&&canExtend(doc,close.id,order)&&
         straightConnection(doc,a,close,order)&&doc.fragmentOf(id).includes(close.id))
        return {angle,p:close,target:close};
      continue;
    }
    const plan={angle,p,target:null};
    if(gap>=bl*.48)return plan;
    if(!fallback||gap>fallback.gap)fallback={gap,plan};
  }
  return fallback?.plan??null;
}

export function blockedBond(ed){
  ed.app.ui?.toast(tr('接键位置已占用，请拖动指定终点。'),'info');
}
