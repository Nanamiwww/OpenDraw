// Place bridges on the line between two metal centres or on its normal.
// Rigid ligand coordinates are local to each part. The caller still tests
// the complete drawing with original labels, directed bonds and CTfile IDs.
import {parseMolfile,writeMolfile} from './molfile.js';
import {relayoutCandidates} from './rdkit.js';
import {depictionQuality} from './depiction.js';
import {median} from './util.js';
const tau=Math.PI*2;
const polar=(d,t)=>({x:d*Math.cos(t),y:d*Math.sin(t)});
const add=(p,q)=>({x:p.x+q.x,y:p.y+q.y});
const avg=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const length=p=>Math.hypot(p.x,p.y);

function split(mol,metals) {
  const {atoms,bonds}=mol,adj=atoms.map(()=>[]),seen=new Set(metals);
  for(const e of bonds){
    if(e.order===9){
      if(!seen.has(e.b)||seen.has(e.a))return;
    }else{
      if(seen.has(e.a)||seen.has(e.b))return;
      adj[e.a].push(e.b);adj[e.b].push(e.a);
    }
  }
  const out=[];
  for(let first=0;first<atoms.length;first++){
    if(seen.has(first))continue;
    const set=new Set([first]);
    for(const id of set){seen.add(id);for(const j of adj[id])set.add(j);}
    const arrows=bonds.filter(b=>b.order===9&&set.has(b.a)).sort((a,b)=>a.b-b.b);
    const roots=[...new Set(arrows.map(b=>b.b))],ends=[...new Set(arrows.map(b=>b.a))];
    if(!roots.length||ends.length>2||(roots.length>1&&roots.length!==arrows.length))return;
    const nodes=[...set],index=new Map(nodes.map((id,i)=>[id,i]));
    const edges=bonds.filter(e=>set.has(e.a)&&set.has(e.b))
      .map(e=>({...e,a:index.get(e.a),b:index.get(e.b)}));
    out.push({nodes,roots,ends,edges});
  }
  return out;
}

// The long axis is the actual donor pair. Face the rest of the ligand
// away from the metal–metal axis, independent of input atom numbering.
function bridge(mol,g){
  const {nodes,ends,edges}=g;
  if(nodes.length===1)return {points:[{x:0,y:0}],span:0,height:0};
  if(ends.length!==2)return;
  const atoms=nodes.map(i=>mol.atoms[i]);
  const block=writeMolfile({atoms,bonds:edges},{version:'V3000',bondLength:1.5});
  const conn=new Set(edges.map(e=>[e.a,e.b].sort().join('/')));
  let best;
  for(const choice of relayoutCandidates(block)){
    const m=parseMolfile(choice.molblock);
    if(m.atoms.length!==atoms.length||m.bonds.length!==edges.length||
      m.atoms.some((a,i)=>a.el!==atoms[i].el||a.charge!==atoms[i].charge||a.iso!==atoms[i].iso)||
      m.bonds.some(e=>!conn.has([e.a,e.b].sort().join('/'))))continue;
    const score=depictionQuality(m);
    if(!Number.isFinite(score)||best&&score>best.score+.0001)continue;
    const [a,b]=ends.map(i=>m.atoms[nodes.indexOf(i)]),c=avg(a,b),dx=b.x-a.x,dy=b.y-a.y;
    const span=Math.hypot(dx,dy),scale=median(m.bonds.map(e=>Math.hypot(
      m.atoms[e.a].x-m.atoms[e.b].x,m.atoms[e.a].y-m.atoms[e.b].y)));
    if(!(scale>0&&span>.6*scale))continue;
    const points=m.atoms.map(p=>({x:((p.x-c.x)*dx+(p.y-c.y)*dy)/(span*scale),
      y:((p.y-c.y)*dx-(p.x-c.x)*dy)/(span*scale)}));
    if(points.reduce((s,p)=>s+p.y,0)<0)for(const p of points)p.y=-p.y;
    const height=Math.max(...points.map(p=>p.y)),below=Math.max(...points.map(p=>-p.y));
    // Give carboxylate oxygen labels a little breathing room.
    const factor=ends.every(i=>mol.atoms[i].el==='O')&&span/scale<1.84?1.11:1;
    for(const p of points){p.x*=factor;p.y*=factor;}
    best={points,span:span/scale*factor,height:height*factor,below:below*factor,score};
  }
  return best;
}

function putEdge(out,g,midpoint,u,v,off,side) {
  for(const [k,id] of g.nodes.entries()){
    const {x,y}=g.part.points[k],h=off+side*y;
    out[id]={x:midpoint.x+x*u-h*v,y:midpoint.y+x*v+h*u};
  }
}
function endGroups(out,mol,m,groups,angle,reserve,ringPart,cache,spans) {
  if(!groups.length)return true;
  if(groups.length>6)return false;
  // Keep the largest groups apart. A bidentate group uses two slots of
  // the fan, with its two donor sites equidistant from the metal.
  groups.sort((a,b)=>b.ends.length-a.ends.length||b.nodes.length-a.nodes.length);
  if(groups.length>2)groups.push(groups.splice(1,1)[0]);
  const slots=groups.reduce((s,g)=>s+g.ends.length,0),step=(tau-reserve)/slots;
  let theta=angle-(tau-reserve)/2;
  for(const g of groups) {
    const t=theta+step*g.ends.length/2;
    theta+=step*g.ends.length;
    let reach=2.26;
    if(g.nodes.length===1){
      reach=Math.max(reach,1.52+(spans?.[g.nodes[0]]||0));
      out[g.nodes[0]]=add(out[m],polar(reach,t));continue;
    }
    const part=ringPart(mol,[m,...g.nodes],g.ends,cache);
    if(!part)return false;
    const half=step*g.ends.length/2;
    if(half<Math.PI/2){
      for(const p of part.points)reach=Math.max(reach,(Math.abs(p.x)*Math.cos(half)+.47)/Math.sin(half)-p.y);
    }
    if(reach>5.8)return false;
    const u=Math.cos(t),v=Math.sin(t);
    for(const [k,id] of g.nodes.entries()){
      const {x,y}=part.points[k],h=reach+y;
      out[id]=add(out[m],{x:u*h+v*x,y:v*h-u*x});
    }
  }
  return true;
}
function dinuclear(out,metals,shared){
  if(!shared.length||shared.length>4)return;
  const [a,b]=metals,n=shared.length;
  shared.sort((a,b)=>a.part.height-b.part.height);
  const single=shared.every(g=>g.nodes.length===1);
  const radius=Math.max(...shared.map(g=>g.part.span))/2+
    (single?(n===1?2.26:n===2?1.60:2.30):(n===2?1.78:2.28));
  out[a]={x:-radius,y:0};out[b]={x:radius,y:0};
  let height=0;
  for(const [i,g] of shared.entries()){
    const side=(n-i)%2?-1:1;
    const base=i===0&&n%2?0:n===2?1.62:n===4&&i<2?.70:Math.max(2.10,height+1.04);
    const y=base+(g.part.below||0);
    if(n===3&&i===0&&g.part.height>1.3)return;
    putEdge(out,g,{x:0,y:0},1,0,side*y,side);
    if(n===4&&i<2||n===3&&i===0)height=Math.max(height,y+g.part.height);
  }
  const reserve=n===1?tau/6:n===2?Math.PI:tau*.45;
  return [[Math.PI,reserve],[0,reserve]];
}
// The four centres, all six pairwise bridges and a common μ₄ donor
// contain a subdivision of K5. Route the single necessary crossing well
// inside two shafts, away from the arrowheads and all atom labels.
function tetrahedral(out,metals,hub,sides){
  if(sides.length!==6||new Set(sides.map(g=>g.roots.join('/'))).size!==6||
     sides.some(g=>g.part.height>1.72||g.part.span<1.65||g.part.span>2.02))return false;
  const r=6.22,h=1.26,l=6.72,d=.44;
  const [a,b,c,m]=metals;
  out[a]={x:-r,y:0};out[b]={x:r,y:0};out[c]={x:0,y:l};out[m]={x:0,y:-d};
  out[hub.nodes[0]]={x:0,y:3.16};
  for(const g of sides){
    const [i,j]=g.roots,p=out[i],q=out[j],theta=Math.atan2(q.y-p.y,q.x-p.x);
    const def=i===a&&j===b?[0,-4.72,-1,0]:
      j===c?[(r/2+h)*(i===a?-1:1),l/2+h,i===a?1:-1,theta]:
      i===c?[2.31,3.88,1,-Math.PI/2]:
      i===a?[-r/2,-d,1,0]:[r/2,-d,-1,Math.PI];
    const [x,y,side,t]=def;
    putEdge(out,g,{x,y},Math.cos(t),Math.sin(t),0,side);
  }
  return true;
}
function polygon(out,metals,shared) {
  const n=metals.length,hub=shared.filter(g=>g.roots.length===n);
  if(hub.length>1||hub.some(g=>g.nodes.length!==1)||shared.some(g=>g.roots.length!==n&&g.roots.length!==2))return;
  if(hub.length)out[hub[0].nodes[0]]={x:0,y:0};
  const sides=shared.filter(g=>g.roots.length===2);
  if(n===4&&hub.length&&tetrahedral(out,metals,hub[0],sides))
    return metals.map(()=>[0,tau/4]);
  const radius=sides.length?(Math.max(...sides.map(g=>g.part.span))/2+2.23)/Math.sin(Math.PI/n):2.34;
  const angles=metals.map((m,i)=>i*tau/n-Math.PI/2);
  metals.forEach((m,i)=>{out[m]=polar(radius,angles[i]);});
  const layers=new Map();
  for(const g of sides){
    const [a,b]=g.roots.map(i=>out[i]),mid=avg(a,b),dx=b.x-a.x,dy=b.y-a.y,r=Math.hypot(dx,dy);
    const u=dx/r,v=dy/r,key=g.roots.join('/'),side=length(mid)<.01?1:Math.sign(-mid.x*v+mid.y*u);
    const h=layers.get(key)??(length(mid)<.01?radius+1.82:n===3?.24:.75);
    putEdge(out,g,mid,u,v,side*h,side);
    layers.set(key,h+g.part.height+1.06);
  }
  return angles.map(t=>[t,sides.length?Math.PI*1.06:tau/4]);
}
export function clusterLayout(mol,metals,ringPart,spans){
  if(metals.length<2||metals.length>4)return null;
  const parts=split(mol,metals);
  if(!parts)return null;
  const out=Array(mol.atoms.length).fill(null),shared=parts.filter(g=>g.roots.length>1);
  for(const g of shared){
    g.part=bridge(mol,g);
    if(!g.part)return null;
  }
  const fans=metals.length===2?dinuclear(out,metals,shared):polygon(out,metals,shared);
  if(!fans)return null;
  const cache=new Map();
  for(const [i,m] of metals.entries())if(!endGroups(out,mol,m,parts.filter(g=>g.roots.length===1&&g.roots[0]===m),
    ...fans[i],ringPart,cache,spans))return null;
  if(out.some(p=>!p||!Number.isFinite(p.x+p.y)))return null;
  return {...mol,radial:true,cluster:true,atoms:mol.atoms.map((a,i)=>({...a,x:1.5*out[i].x,y:1.5*out[i].y}))};
}
