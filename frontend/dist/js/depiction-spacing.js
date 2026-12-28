import {median} from './util.js';
import {depictionQuality} from './depiction.js';

// Resolve close contacts by moving the fewest nearby atoms. Keep ring
// diagonals as soft constraints and the original covalent edges rigid.
export function relaxCrowding(mol,rings=[]) {
  const {atoms,bonds}=mol,n=atoms.length;
  if(n<5||n>160||bonds.some(e=>e.order===9||e.stereo))return null;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const L=median(bonds.map(e=>dist(atoms[e.a],atoms[e.b])));
  if(!L||bonds.some(e=>Math.abs(dist(atoms[e.a],atoms[e.b])/L-1)>.08))return null;
  const p=atoms.map(a=>({x:a.x/L,y:a.y/L}));
  const nb=p.map(()=>new Set());
  for(const {a,b} of bonds){nb[a].add(b);nb[b].add(a);}
  const contacts=[],angles=[];
  for (let a=0;a<n;a++){
    for(let b=0;b<a;b++)if(!nb[a].has(b)){
      const d=dist(p[a],p[b]);
      if(d<.2)return null;
      if(d<1.2)contacts.push({a,b,len:.755,start:d});
    }
    for(const i of nb[a])for(const j of nb[a])if(i<j){
      const d=dist(p[i],p[j]);
      angles.push({a:i,b:j,len:d,w:nb[a].size===4?.12:1});
    }
  }
  // Several simultaneous contacts can force large angle changes. A
  // separate ring-system layout is safer for that situation.
  if(contacts.filter(c=>c.start<.68).length!==1)return null;
  const chords=[];
  for(const ring of rings){
    for(const [i,a] of ring.entries())for(let j=i+2;j<ring.length;j++)if(i||j<ring.length-1){
      chords.push({a,b:ring[j],len:Math.sin(Math.PI*(j-i)/ring.length)/Math.sin(Math.PI/ring.length)});
    }
  }
  function project({a,b,len=1},weight,minimum=false) {
    const u=p[a],v=p[b],dx=u.x-v.x,dy=u.y-v.y,d=Math.hypot(dx,dy);
    if(d<1e-8||minimum&&d>=len)return;
    const k=(len/d-1)*weight*.5;
    u.x+=dx*k;u.y+=dy*k;v.x-=dx*k;v.y-=dy*k;
  }
  for(let step=0;step<216;step++){
    const k=.10*Math.max(0,1-step/196);
    if(k)for(const a of angles)project(a,a.w*k);
    if(k)for(const a of chords)project(a,k*5);
    for(const c of contacts)project(c,.65,true);
    for(const e of bonds)project(e,1);
    for(let j=bonds.length-1;j>=0;j--)project(bonds[j],1);
  }
  if(bonds.some(e=>Math.abs(dist(p[e.a],p[e.b])-1)>.008))return null;
  return {...mol,atoms:atoms.map((a,i)=>({...a,x:p[i].x*L,y:p[i].y*L}))};
}

// Large ortho substituents can push two otherwise regular ring systems
// several bond lengths apart. Search the two attachment angles at a long
// non-ring link. Both halves move rigidly, without reflection or rescaling.
export function fitLongLinks(mol) {
  const {atoms,bonds}=mol;
  if(atoms.length<7||atoms.length>84||bonds.some(b=>b.order===9||b.stereo)||
      atoms.some(a=>a.mdlRelative||a.rad||a.label||a.dummy))return null;
  const distance=({a,b})=>Math.hypot(atoms[a].x-atoms[b].x,atoms[a].y-atoms[b].y);
  const scale=median(bonds.map(distance));
  if(!(scale>0))return null;
  const edges=bonds.filter(e=>e.order===1&&distance(e)>1.17*scale).sort((a,b)=>distance(b)-distance(a));
  if(!edges.length||edges.length>4)return null;
  const adj=atoms.map(()=>[]);
  for(const {a,b}of bonds){adj[a].push(b);adj[b].push(a);}
  const points=atoms.map(a=>({x:a.x/scale,y:a.y/scale}));
  const cost=p=>depictionQuality({atoms:p,bonds});
  let changed=false;
  for(const e of edges){
    let {a,b}=e;
    if(adj[a].length<2||adj[b].length<2)continue;
    const moving=new Set([b]);
    for(const i of moving)for(const j of adj[i])if(i!==b||j!==a)moving.add(j);
    if(moving.has(a))continue;
    const outward=(i,j)=>{
      let x=0,y=0;
      for(const k of adj[i])if(k!==j){
        const dx=points[i].x-points[k].x,dy=points[i].y-points[k].y;
        const d=Math.hypot(dx,dy)||1;
        x+=dx/d;y+=dy/d;
      }
      return adj[i].length===3&&x*x+y*y>.1 ? Math.atan2(y,x) :
        Math.atan2(points[j].y-points[i].y,points[j].x-points[i].x);
    };
    const left=outward(a,b),right=outward(b,a);
    let low=cost(points),best=null;
    const offsets=[0,-15,15,-30,30,-43,43];
    const trial=points.map(p=>({...p}));
    for(const len of [1,1.17,1.34,1.55]){
      if(20*(len-1)**2>low)break;
      for(const alpha of offsets)for(const beta of offsets){
        const penalty=.0015*(alpha**2+beta**2);
        if(penalty>=low)continue;
        const t=left+alpha*Math.PI/180,turn=t+Math.PI-right-beta*Math.PI/180;
        const x=points[a].x+len*Math.cos(t),y=points[a].y+len*Math.sin(t);
        const c=Math.cos(turn),s=Math.sin(turn);
        for(const i of moving){
          const u=points[i].x-points[b].x,v=points[i].y-points[b].y;
          trial[i].x=x+u*c-v*s;trial[i].y=y+u*s+v*c;
        }
        const score=cost(trial)+penalty;
        if(score+.01<low){low=score;best=trial.map(p=>({...p}));}
      }
    }
    if(best){changed=true;for(const i of moving)points[i]=best[i];}
  }
  return changed?{...mol,atoms:atoms.map((a,i)=>({...a,x:points[i].x*scale,y:points[i].y*scale}))}:null;
}
