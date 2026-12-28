// A chair is ordinary drawing geometry: no private flags in the document,
// and no changes to atom parity or stereobonds. Opposite edges are equal
// and parallel. The upturned end is on the left in chairL.
import { DEG, v, normAngle } from './util.js';

export function chairVertices(variant) {
  const f=variant==='chairR' ? -1 : 1;
  const x=Math.cos(18*DEG), y=f*Math.sin(18*DEG), h=f*Math.sqrt(3)/4;
  const half=[{x:-x-.25,y:-h},{x:-.25,y:y-h},{x:x-.25,y:-h}];
  return [...half,...half.map(p=>v.mul(p,-1))];
}

// Express a chair in the frame of each possible first edge. Opposite
// origins differ by a half turn, so only three starts per pose are needed.
const poses=[];
for(const form of ['chairL','chairR']){
  const pts=chairVertices(form);
  for(let i=0;i<3;i++)for(const step of [1,-1]){
    const at=k=>pts[(i+k*step+6)%6];
    const angle=v.angle(v.sub(at(1),at(0)));
    const fit=[0,1,2,3,4,5].map(k=>v.rot(v.sub(at(k),at(0)),-angle));
    const axial=((form==='chairL')===(i%2===0)?-1:1)*Math.PI/2;
    // An equatorial bond is parallel to the pair of ring edges not
    // incident on that site. Axial bonds alternate up and down.
    poses.push({fit,eq:v.angle(v.sub(fit[1],fit[2])),ax:axial-angle});
  }
}

const carbon=a=>a?.el==='C'&&!a.label&&!a.charge&&!a.rad&&!a.cdElements;
const edge=b=>b?.order===1&&(!b.stereo||b.stereo==='bold');
const tolerance=.003;

// Recognise only exact (up to file precision) placed chairs, including a
// rotation, reflection or rescale. A distorted ring, a non-chair hexagon,
// a substituted multiple bond or an ambiguous fused site keeps the usual
// angle rules. The search touches only the six local vertices.
export function chairDirections(doc,id) {
  const root=doc.atoms.get(id);
  if(!carbon(root)||doc.degree(id)<2||doc.degree(id)>3)return null;
  const neighbors=doc.neighbors(id);
  if(neighbors.some(n=>n.bond.order!==1))return null;
  const arms=neighbors.filter(n=>edge(n.bond)&&carbon(n.atom)&&doc.degree(n.atom.id)>=2);
  let result=null;
  for(let i=0;i<arms.length;i++)for(let j=i+1;j<arms.length;j++){
    const a=arms[i].atom, b=arms[j].atom;
    const axis=v.sub(a,root),len=Math.hypot(axis.x,axis.y);
    if(len<1e-5||Math.abs(v.dist(root,b)-len)>tolerance*len)continue;
    const angle=v.angle(axis);
    const near=(p,expected)=>v.dist(v.sub(p,root),v.mul(v.rot(expected,angle),len))<=tolerance*len;
    for(const pose of poses){
      if(!near(b,pose.fit[5]))continue;
      const seen=new Set([id,a.id,b.id]);
      let p=a;
      for(let k=2;k<=4;k++){
        if(doc.degree(p.id)>4){p=null;break;}
        const hits=doc.neighbors(p.id).filter(n=>edge(n.bond)&&carbon(n.atom)&&
          !seen.has(n.atom.id)&&near(n.atom,pose.fit[k]));
        if(hits.length!==1){p=null;break;}
        p=hits[0].atom;seen.add(p.id);
      }
      if(!p||!edge(doc.bondBetween(p.id,b.id)))continue;
      if(result)return null;
      result=[normAngle(pose.eq+angle),normAngle(pose.ax+angle)];
      const extra=neighbors.find(n=>!seen.has(n.atom.id));
      if(extra){
        const t=v.angle(v.sub(extra.atom,root));
        const used=result.findIndex(q=>Math.abs(normAngle(t-q))<=24*DEG);
        if(used<0)return null;
        result.splice(used,1);
      }
    }
  }
  return result;
}

// Cleanup already knows the ordered cycles. Freeze an exact projection
// and only those first substituent atoms that also land at the expected
// axial or equatorial endpoint. Distorted side chains stay free to move.
export function chairAnchors(doc,ring) {
  if(ring.size!==6||ring.bonds.length!==6||ring.bonds.some(id=>!edge(doc.bonds.get(id))))return [];
  const p=ring.atoms.map(id=>doc.atoms.get(id));
  if(p.some(a=>!carbon(a)||a.tilt||doc.degree(a.id)>4))return [];
  const len=v.dist(p[0],p[1]),angle=v.angle(v.sub(p[1],p[0]));
  if(len<1e-5)return [];
  const fit=p.map(a=>v.rot(v.mul(v.sub(a,p[0]),1/len),-angle));
  const pose=poses.find(q=>q.fit.every((a,i)=>v.dist(a,fit[i])<=tolerance));
  if(!pose)return [];
  const ids=[...ring.atoms];
  for(let i=0;i<6;i++){
    const eq=v.sub(p[(i+1)%6],p[(i+2)%6]);
    const ax=v.fromAngle(pose.ax+angle+i*Math.PI,len);
    for(const {atom,bond} of doc.neighbors(p[i].id)){
      if(ring.atoms.includes(atom.id))continue;
      if(bond.order!==1)return [];
      const dir=v.sub(atom,p[i]);
      if(Math.min(v.dist(dir,eq),v.dist(dir,ax))<=len*tolerance)ids.push(atom.id);
    }
  }
  return ids;
}
