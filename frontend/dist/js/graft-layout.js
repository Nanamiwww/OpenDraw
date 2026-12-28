// Layout after substitution. The core is immovable, including all ring
// atoms, stereochemical markers and any unmodified substituent. Rotate only
// the newly placed group about its attachment point. No reflection.
import {Doc} from './model.js';
import {inkQuality} from './depiction-ink.js';
import {stereoFingerprint} from './branch-edit.js';

const rad=Math.PI/180;
const side=(o,p,q)=>(p.x-o.x)*(q.y-o.y)-(p.y-o.y)*(q.x-o.x);
function crossings(edges,moved){
  let n=0;
  for(const [a,b] of moved)for(const [p,q] of edges){
    if(a===p||a===q||b===p||b===q)continue;
    if(side(a,b,p)*side(a,b,q)<-1e-6&&side(p,q,a)*side(p,q,b)<-1e-6)n++;
  }
  return n;
}
function configuration(doc,ids,sites){
  const bl=doc.style.bondLength,placed=new Set(sites.flatMap(([,atoms])=>atoms));
  const points=ids.map(i=>doc.atoms.get(i));
  const edges=[...doc.bonds.values()].map(b=>[doc.atoms.get(b.a),doc.atoms.get(b.b)]);
  const moved=edges.filter(([a,b])=>placed.has(a.id)||placed.has(b.id));
  // Only inspect pairs affected by these grafts. Bonded atoms are
  // deliberately close. Angles within a pendant ring never change.
  const pairs=[];
  for(const a of points)if(placed.has(a.id))for(const b of points){
    if(a===b||placed.has(b.id)&&a.id>b.id||doc.bondBetween(a.id,b.id))continue;
    pairs.push([a,b]);
  }
  return ()=>{
    let close=0,cost=0;
    for(const [p,q] of pairs){
      const d2=((p.x-q.x)**2+(p.y-q.y)**2)/(bl*bl);
      if(d2<.45**2)close++;
      if(d2<1)cost+=28*(1-Math.sqrt(d2))**2;
    }
    const cut=crossings(edges,moved);
    const ink=inkQuality(doc,bl);
    const defects=close+cut+ink.hidden+ink.collisions+ink.short;
    return {defects,score:cost+ink.score+150*(cut+close+ink.hidden+ink.collisions)+16*ink.short};
  };
}

function arm(doc,[site,atoms]){
  const pivot=doc.atoms.get(site.pivot),root=doc.atoms.get(site.start);
  const points=atoms.map(id=>doc.atoms.get(id));
  const orig=points.map(q=>[q.x-pivot.x,q.y-pivot.y]);
  const dx=root.x-pivot.x,dy=root.y-pivot.y;
  const fixed=doc.neighbors(pivot.id).filter(n=>n.atom!==root);
  const bends=fixed.every(n=>n.bond.order!==3);
  const allowed=angle=>{
    if(!angle)return true;
    const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
    const x=dx*c-dy*s,y=dy*c+dx*s;
    return bends&&fixed.every(({atom:p})=>{
      const u=p.x-pivot.x,v=p.y-pivot.y;
      return (x*u+y*v)<=Math.hypot(x,y)*Math.hypot(u,v)*Math.cos(72*rad);
    });
  };
  return {pivot,points,allowed,place(angle=0,extra=0){
    const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
    points.forEach((p,i)=>{
      const x=orig[i][0]+dx*extra,y=orig[i][1]+dy*extra;
      p.x=pivot.x+x*c-y*s;
      p.y=pivot.y+x*s+y*c;
    });
  }};
}

// Keep the initial positions whenever they are legible. Try small matched
// rotations first for neighbouring bulky groups, then individual changes.
// Cap search cost and verify the final atom-indexed stereo fingerprint.
export function spaceGrafts(source,ids,joined){
  const fragment=new Set(ids);
  const sites=[...joined].filter(([site,group])=>group.length&&fragment.has(site.pivot));
  if(!sites.length)return true;
  if(ids.length>320||sites.length>12)return false;
  const d=Doc.fromJSON(source.extract({atoms:ids}));
  const quality=configuration(d,ids,sites);
  let best=quality();
  if(!best.defects)return true;
  const fingerprint=stereoFingerprint(d,ids);
  if(!fingerprint||ids.some(id=>d.atoms.get(id).tilt))return false;
  const arms=sites.map(item=>arm(d,item));
  const bestPoints=new Map();
  let tries=Math.max(16,Math.min(120,Math.floor(3800/ids.length)));
  const attempt=(pair,turns)=>{
    if(tries<=0)return;
    let winner=null;
    const poses=pair.map(a=>a.points.map(p=>({x:p.x,y:p.y})));
    for(const trial of turns){
      if(!pair.every((a,i)=>a.allowed(trial[i][0])))continue;
      if(--tries<0)break;
      pair.forEach((a,i)=>a.place(...trial[i]));
      d.touchGeometry();
      const q=quality();
      q.score+=trial.reduce((s,[angle,extra])=>s+(angle/14)**2+(extra/.1)**2,0);
      if(q.defects<=best.defects&&q.score<best.score-.001){
        winner=trial;best=q;
      }
    }
    pair.forEach((a,i)=>{
      if(winner)a.place(...winner[i]);
      else a.points.forEach((p,j)=>Object.assign(p,poses[i][j]));
    });
    d.touchGeometry();
  };
  const offsets=[0,7.5,-7.5,15,-15,22.5,-22.5,30,-30];
  for(let i=0;i<arms.length&&best.defects;i++)for(let j=0;j<i&&best.defects;j++){
    const a=arms[i],b=arms[j];
    if(Math.hypot(a.pivot.x-b.pivot.x,a.pivot.y-b.pivot.y)>2.3*d.style.bondLength)continue;
    attempt([a,b],[0,.16,.30].flatMap(extra=>offsets.map(angle=>[[angle,extra],[-angle,extra]])));
  }
  for(const a of arms)if(best.defects&&tries>0)
    attempt([a],[0,.16,.30].flatMap(extra=>offsets.map(angle=>[[angle,extra]])));
  if(stereoFingerprint(d,ids)!==fingerprint)return false;
  for(const a of arms)for(const {id,x,y} of a.points)bestPoints.set(id,{x,y});
  for(const [id,point] of bestPoints)Object.assign(source.atoms.get(id),point);
  source.touchGeometry();
  return !best.defects;
}
