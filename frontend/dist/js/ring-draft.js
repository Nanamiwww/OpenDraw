// Position a six-vertex chair on blank paper, an atom or a bond.
import { v, normAngle } from './util.js';
import { chairVertices } from './ring-directions.js';
import { freeDirection, MERGE_TOL, ringOnBond, tplAtomPlain } from './layout.js';
import { availableSites } from './template-site.js';
import { hitCandidates } from './hit-index.js';
import { atomOnSegment, bondAtTip, obstructingLabel, sproutConflict, placementAngles } from './bond-placement.js';

function place(form,anchor,scale,angle,pivot={x:0,y:0}) {
  return form.map(p=>v.add(anchor,v.rot(v.mul(v.sub(p,pivot),scale),angle)));
}

// No implicit third meeting point in this perspective: it could turn a
// chair into a bridge or swallow an isolated atom. An attached ring also
// needs room for the newly exposed label on the host.
function checked(ed,pts,forced,bl,linkFrom) {
  const grid=hitCandidates(ed), doc=ed.doc;
  if(linkFrom!=null) {
    const conflict=sproutConflict(ed,pts,bl,linkFrom);
    if(conflict)return {blocked:true,conflict};
  } else {
    for(let i=0;i<6;i++){
      const j=(i+1)%6, a=forced[i], b=forced[j];
      if(a!=null&&b!=null)continue;
      const conflict=(a==null&&bondAtTip(doc,grid?.bonds,pts[i],bl))||
        atomOnSegment(doc,grid?.atoms,pts[i],pts[j],bl*MERGE_TOL,a,b)||
        obstructingLabel(ed,grid?.atoms,pts[i],pts[j],a,b);
      if(conflict)return {blocked:true,conflict};
    }
  }
  return {pts,forced,n:6,chair:true,kekule:false,linkFrom};
}

// A substituted chair can meet the incoming single bond at any of its
// equatorial sites, or at an axial end for a vertical bond. Choose the
// closest to a horizontal chair. Only the new points are transformed.
function substituted(form,dir) {
  const poses=[];
  for(const i of [0,3,2,5,1,4]){
    const ring=[...form.slice(i),...form.slice(0,i)];
    const eq=v.angle(v.sub(ring[2],ring[1]));
    poses.push({ring,angle:normAngle(dir-eq)});
    if(i===0||i===3){
      const ax=ring[0].y<0?Math.PI/2:-Math.PI/2;
      poses.push({ring,angle:normAngle(dir-ax)});
    }
  }
  return poses.sort((a,b)=>Math.abs(a.angle)-Math.abs(b.angle))[0];
}

export function chairPlacement(ed,at,hit,guide,variant) {
  const doc=ed.doc,form=chairVertices(variant);
  if(hit?.type==='bond'){
    const b=doc.bonds.get(hit.id);
    if(!b||b.order!==1)return {blocked:true,site:true};
    const A=doc.atoms.get(b.a), B=doc.atoms.get(b.b), axis=v.sub(B,A);
    const len=v.dist(A,B),bl=ed.bondLengthFor(A.id);
    if(len<bl*MERGE_TOL || !availableSites(doc,A) || !availableSites(doc,B))
      return {blocked:true,site:true};
    // Fuse along a full outer edge. Reversing the traversal changes
    // sides without changing the chosen chair or the host bond.
    const side=guide?.side || Math.sign(v.cross(axis,v.sub(ringOnBond(doc,b,6)[2],A)));
    const attach=side=>{
      const edge=[...form.slice(2),...form.slice(0,2)];
      if(side*(variant==='chairL'?1:-1)<0)edge.splice(0,6,edge[1],edge[0],...edge.slice(2).reverse());
      const rot=v.angle(axis)-v.angle(v.sub(edge[1],edge[0]));
      return checked(ed,place(edge,A,len,rot,edge[0]),{0:b.a,1:b.b},bl);
    };
    const first=attach(side);
    if(!first.blocked||guide?.side)return first;
    const second=attach(-side);
    return second.blocked?first:second;
  }
  if(hit?.type==='atom'){
    const A=doc.atoms.get(hit.id),bl=ed.bondLengthFor(hit.id);
    const capacity=availableSites(doc,A);
    if(!capacity)return {blocked:true,site:true};
    const viaBond=guide?.sprout||capacity<2||!tplAtomPlain(A);
    const degree=doc.degree(A.id);
    const fallback=degree?v.angle(freeDirection(doc,A.id)):0;
    const dirs=guide?.angle!=null?[guide.angle]:viaBond&&degree?placementAngles(doc,A.id):[fallback];
    let first;
    for(const dir of dirs){
      const anchor=viaBond?v.add(A,v.fromAngle(dir,bl)):A;
      let ring=form,angle=dir;
      if(viaBond||degree===1)({ring,angle}=substituted(form,dir));
      else if(degree>1){
        // Center the two new spiro bonds in the free sector.
        angle-=v.angle(v.sub(v.mid(form[1],form[5]),form[0]));
      }
      const candidate=checked(ed,place(ring,anchor,bl,angle,ring[0]),viaBond?{}:{0:A.id},bl,viaBond?A.id:undefined);
      if(!candidate.blocked)return candidate;
      first??=candidate;
    }
    return first;
  }
  return checked(ed,place(form,at,ed.bl,guide?.angle||0),{},ed.bl);
}
