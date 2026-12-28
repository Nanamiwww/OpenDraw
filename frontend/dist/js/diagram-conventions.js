// Preferred viewing directions are applied to the entire drawing. Reflect
// only with wedge reversal followed by the caller's independent CIP check.
import {analyze} from './chem.js';
import {v} from './util.js';


const countShared=(a,b)=>a.bonds.filter(i=>b.bonds.includes(i)).length;

function steroid(doc,rings){
  if(rings.length<4||rings.length>18)return null;
  const all=rings.filter(r=>[5,6].includes(r.size)&&r.atoms.every(i=>doc.atoms.get(i).el==='C'));
  const adjacent=r=>all.filter(p=>p!==r&&p.size===6&&countShared(p,r)===1);
  for(const d of all.filter(r=>r.size===5)){
    const [c]=adjacent(d);
    if(!c||adjacent(d).length!==1)continue;
    const [b]=adjacent(c);
    if(!b||adjacent(c).length!==1)continue;
    const [a]=adjacent(b).filter(r=>r!==c);
    if(!a||adjacent(b).length!==2||adjacent(a).length!==1)continue;
    const ids=new Set([a,b,c,d].flatMap(r=>r.atoms));
    if(ids.size!==17)continue;
    const ab=v.norm(v.sub(b.center,a.center)),bc=v.norm(v.sub(c.center,b.center));
    const cd=v.norm(v.sub(d.center,c.center));
    if(Math.abs(v.dot(ab,bc)-.5)>.21||v.dot(ab,cd)<.87)continue;
    return {kind:'Steroid',source:v.angle(ab),target:0,flip:v.cross(ab,bc)>0};
  }
  return null;
}

function sugar(doc,rings){
  for(const r of rings.filter(r=>r.size===6||r.size===5).sort((a,b)=>b.size-a.size)){
    const o=r.atoms.filter(i=>doc.atoms.get(i).el==='O');
    if(o.length!==1||r.atoms.some(i=>!['C','O'].includes(doc.atoms.get(i).el))||
        r.bonds.some(i=>doc.bonds.get(i).order!==1))continue;
    const side=i=>doc.neighbors(i).filter(n=>!r.atoms.includes(n.atom.id)&&n.bond.order===1).map(n=>n.atom);
    const candidates=doc.neighbors(o[0]).filter(n=>side(n.atom.id).some(a=>['O','N','S'].includes(a.el)));
    if(candidates.length!==1)continue;
    const anomeric=candidates[0].atom;
    const tail=doc.neighbors(o[0]).find(n=>n.atom!==anomeric)?.atom;
    if(!tail||!side(tail.id).some(c=>c.el==='C'&&doc.neighbors(c.id).some(n=>n.atom.el==='O')))continue;
    if(!r.atoms.some(i=>i!==anomeric.id&&side(i).some(a=>a.el==='O')))continue;
    const dir=v.sub(doc.atoms.get(o[0]),r.center),right=v.sub(anomeric,r.center);
    return {kind:'Sugar',source:v.angle(dir),target:r.size===6?-Math.PI/3:-Math.PI/2,flip:v.cross(dir,right)<0};
  }
  return null;
}

// An unsubstituted heterocycle has no chain to determine its reading
// direction. Put the characteristic atom on the vertical axis. Leave a
// square sitting on an edge and keep each pentagon's base horizontal.
function heterocycle(doc,rings){
  const r=rings[0];
  if(rings.length!==1||r.size!==doc.atoms.size||r.size>6)return null;
  const rank=id=>{
    const a=doc.atoms.get(id);
    if(a.el==='N'&&doc.neighbors(id).every(n=>n.bond.order===1))return 2;
    return {O:5,S:4,Se:3,N:1}[a.el]||0;
  };
  const ids=[...r.atoms].sort((a,b)=>rank(b)-rank(a));
  if(!rank(ids[0]))return null;
  // Sort equal candidates by their surroundings rather than input order.
  const best=ids.filter(i=>rank(i)===rank(ids[0]));
  const turn=id=>v.angle(v.sub(doc.atoms.get(id),r.center));
  const groupScore=id=>ids.reduce((s,i)=>s+rank(i)*Math.cos(turn(id)-turn(i)),0);
  best.sort((a,b)=>Math.round(100*(groupScore(b)-groupScore(a))));
  return {kind:'Heterocycle',source:turn(best[0]),target:r.size===4?-Math.PI/4:-Math.PI/2,flip:false};
}

// Place the sole C=O of a cyclic ketone above the ring. An even-membered
// regular polygon (not a puckered macrocycle) rests on a horizontal edge.
function simpleRing(doc,rings){
  const r=rings[0];
  if(rings.length!==1||r.size<4||r.atoms.some(i=>doc.atoms.get(i).el!=='C'))return null;
  if(doc.atoms.size===r.size+1){
    const o=[...doc.atoms.values()].find(a=>a.el==='O');
    const e=o&&doc.neighbors(o.id)[0];
    if(e?.bond.order===2)return {kind:'CyclicKetone',source:v.angle(v.sub(o,e.atom)),target:-Math.PI/2,flip:false};
  }
  if(doc.atoms.size!==r.size||r.size===6||r.size>24)return null;
  const points=r.atoms.map(i=>v.sub(doc.atoms.get(i),r.center));
  const radii=points.map(v.len);
  if(Math.min(...radii)<.98*Math.max(...radii))return null;
  const phase=-Math.PI/2+(r.size%2?0:Math.PI/r.size);
  const start=points.sort((a,b)=>Math.abs(v.angle(a)-phase)-Math.abs(v.angle(b)-phase))[0];
  return {kind:'Carbocycle',source:v.angle(start),target:phase,flip:false};
}

// Face a tetraaryl alkene broadside to the reader. For a tetraaryl
// methane the four arms instead occupy the four quadrants. Only use
// distinct pendant rings, never four bonds inside a spiro junction.
function arylHub(doc,rings){
  if(rings.length<4||rings.length>16)return null;
  const ring=id=>rings.find(r=>r.atoms.includes(id));
  const aryl=n=>n.bond.order===1&&n.atom.el==='C'&&ring(n.atom.id);
  for(const a of doc.atoms.values()){
    if(!['C','Si','Ge'].includes(a.el))continue;
    const nb=doc.neighbors(a.id);
    if(nb.length===4){
      const core=ring(a.id);
      if(core){
        if(core.size!==5||!['Si','Ge'].includes(a.el))continue;
        const external=nb.filter(n=>!core.atoms.includes(n.atom.id));
        if(external.length!==2||!external.every(aryl)||aryl(external[0])===aryl(external[1]))continue;
        if(rings.filter(r=>countShared(core,r)===1).length!==2)continue;
        return {kind:'Silole',source:v.angle(v.sub(core.center,a)),target:-Math.PI/2,flip:false};
      }
      if(!nb.every(aryl)||new Set(nb.map(aryl)).size!==4)continue;
      const source=v.angle(v.sub(nb[0].atom,a));
      const target=Math.PI/4+Math.PI/2*Math.round((source-Math.PI/4)/(Math.PI/2));
      return {kind:'Tetraaryl',source,target,flip:false};
    }
    if(nb.length!==3||a.el!=='C'||ring(a.id))continue;
    const b=nb.find(n=>n.bond.order===2&&n.atom.el==='C')?.atom;
    if(!b||ring(b.id))continue;
    const arms=[...nb,...doc.neighbors(b.id)].filter(n=>n.atom!==a&&n.atom!==b);
    if(arms.length!==4||!arms.every(aryl)||new Set(arms.map(aryl)).size!==4)continue;
    const source=v.angle(v.sub(b,a));
    return {kind:'Tetraarylethene',source,target:Math.PI*Math.round(source/Math.PI),flip:false};
  }
  return null;
}

// Long branches change the overall inertia axes. Orient fluorene and
// aromatic diimides by their fused skeleton alone; a series stays aligned
// when one N-alkyl group is replaced or an aryl halide is added.
function optoelectronic(doc,rings){
  if(rings.length<3||rings.length>24)return null;
  const benzene=r=>r.size===6&&r.atoms.every(i=>doc.atoms.get(i).el==='C'&&
      doc.neighbors(i).some(n=>n.bond.order===2&&n.atom.el==='C'));
  // In benzo[fg]tetracenes the two heterocycles share the central
  // B–C edge. Use it as the vertical axis. Pinacol boronates on the
  // outside have a single five-membered ring and must not set the pose.
  const centers=[];
  if(rings.length>=5)for(const b of doc.atoms.values()){
    if(b.el!=='B'||b.charge||doc.degree(b.id)!==3)continue;
    const nb=doc.neighbors(b.id);
    const c=nb.find(n=>n.atom.el==='C')?.atom;
    if(!c||!nb.every(n=>n.bond.order===1&&(n.atom===c||
       !n.atom.charge&&['N','O','S','Se'].includes(n.atom.el))))continue;
    const central=rings.filter(r=>r.atoms.includes(b.id));
    if(central.length!==2||!central.every(r=>r.size===6&&r.atoms.includes(c.id))||
        countShared(...central)!==1)continue;
    const sides=rings.filter(r=>benzene(r)&&central.some(p=>countShared(r,p)===1));
    if(sides.length!==3||!sides.some(r=>r.atoms.includes(c.id))||
        !central.every(p=>sides.filter(r=>countShared(r,p)===1).length===2))continue;
    centers.push({kind:'Borabenzo',source:v.angle(v.sub(c,b)),target:Math.PI/2,flip:false});
  }
  if(centers.length===1)return centers[0];
  const core=[];
  for(const ring of rings){
    if(ring.size!==5)continue;
    const sides=rings.filter(r=>benzene(r)&&countShared(ring,r)===1);
    if(sides.length!==2||sides[0].atoms.some(i=>sides[1].atoms.includes(i)))continue;
    const lone=ring.atoms.filter(i=>sides.every(r=>!r.atoms.includes(i)));
    if(lone.length!==1||rings.some(r=>r!==ring&&r.atoms.includes(lone[0])))continue;
    const a=doc.atoms.get(lone[0]);
    if(!['C','N','S','O','Si'].includes(a.el))continue;
    if(a.el==='C'&&doc.degree(a.id)===4&&doc.neighbors(a.id).filter(n=>!ring.atoms.includes(n.atom.id))
      .some(n=>rings.some(r=>r.atoms.includes(n.atom.id))))continue;
    const below=a.el==='N'||(a.el==='C'&&doc.degree(a.id)===2);
    core.push({kind:'Fluorene',source:v.angle(v.sub(a,ring.center)),target:(below?1:-1)*Math.PI/2,flip:false});
  }
  if(core.length===1)return core[0];
  const imides=[];
  for(const r of rings){
    if(r.size!==6)continue;
    for(const i of r.atoms){
      const a=doc.atoms.get(i);
      if(a.el!=='N')continue;
      const n=doc.neighbors(i).filter(b=>r.atoms.includes(b.atom.id));
      if(n.length===2&&n.every(b=>b.atom.el==='C'&&doc.neighbors(b.atom.id).some(
        e=>e.bond.order===2&&e.atom.el==='O')))imides.push([r,a]);
    }
  }
  if(imides.length===2){
    const [[l,a],[r,b]]=imides;
    const visit=new Set([l]);
    for(const inside of visit)for(const other of rings)
      if((other===r||benzene(other))&&countShared(inside,other)===1)visit.add(other);
    if(visit.size>=4&&visit.has(r)){
      const direction=v.sub(b,a);
      const angle=v.angle(direction);
      const x=v.rot(v.sub(a,l.center),-angle),y=v.rot(v.sub(b,r.center),-angle);
      if(x.x<0&&y.x>0&&Math.abs(x.y)+Math.abs(y.y)<.3*doc.styleOf(a).bondLength)
        return {kind:'Diimide',source:angle,target:direction.x>=0?0:Math.PI,flip:false};
    }
  }
  return null;
}

// Symmetric fused rings such as fluorene sit between grid directions.
// Use the principal axis only if there is an actual matching partner
// across the perpendicular bisector for every atom. Never treat a spiro
// junction, a pair of separate rings or a bridge as a fused edge.
function fused(doc,rings){
  if(rings.length<2||rings.length>12||rings.some(r=>![5,6].includes(r.size)))return null;
  const visited=new Set([rings[0]]);
  for(const a of visited)for(const b of rings)if(a!==b){
    const common=countShared(a,b);
    if(common>1||!common&&a.atoms.some(i=>b.atoms.includes(i)))return null;
    if(common)visited.add(b);
  }
  if(visited.size!==rings.length)return null;
  if(rings.length===2&&doc.atoms.size<=rings[0].size+rings[1].size){
    const benzo=r=>r.size===6&&r.atoms.every(i=>doc.atoms.get(i).el==='C'&&
      !doc.neighbors(i).some(n=>n.atom.el==='O'&&n.bond.order===2));
    const left=rings.filter(benzo),right=rings.find(r=>!benzo(r));
    if(left.length===1&&right)
      return {kind:'Benzo',source:v.angle(v.sub(right.center,left[0].center)),target:0,flip:false};
  }
  const atoms=[...doc.atoms.values()];
  const center={x:0,y:0};
  for(const p of atoms){center.x+=p.x/atoms.length;center.y+=p.y/atoms.length;}
  let xx=0,xy=0,yy=0;
  for(const p of atoms){
    const {x,y}=v.sub(p,center);
    xx+=x*x;xy+=x*y;yy+=y*y;
  }
  if(Math.hypot(xx-yy,2*xy)<.12*(xx+yy)||xx+yy<1e-8)return null;
  const angle=Math.atan2(2*xy,xx-yy)/2;
  const pts=atoms.map(a=>({...v.rot(v.sub(a,center),-angle),el:a.el,degree:doc.degree(a.id)}));
  const eps=.025*doc.styleOf(atoms[0]).bondLength;
  if(!pts.every(p=>pts.some(q=>p.el===q.el&&p.degree===q.degree&&Math.hypot(p.x+q.x,p.y-q.y)<eps)))return null;
  // Show the carbonyl above fluorenone and the NH below carbazole.
  const upright=pts.find(p=>Math.abs(p.x)<eps&&['O','S','Se','B'].includes(p.el));
  const base=pts.find(p=>Math.abs(p.x)<eps&&p.degree===2&&p.el==='N');
  const inverted=upright?upright.y>eps:base&&base.y<-eps;
  return {kind:'Fused',source:angle,target:inverted?Math.PI:0,flip:false};
}

export function conventionalPose(doc){
  if(doc.atoms.size<3||doc.atoms.size>180||doc.fragments().length!==1)return null;
  if([...doc.bonds.values()].some(b=>b.order===9||b.stereo&&!['wedge','hashw','either'].includes(b.stereo)))return null;
  const rings=analyze(doc).rings.list;
  if(!rings.length)return null;
  const pose=heterocycle(doc,rings)||simpleRing(doc,rings)||steroid(doc,rings)||
    sugar(doc,rings)||arylHub(doc,rings)||optoelectronic(doc,rings)||fused(doc,rings);
  if(!pose)return null;
  // For a reflected drawing the target's angle is also mirrored. Account
  // for that before rotating, without ever inferring a new stereocentre.
  if(pose.flip){
    if([...doc.atoms.values()].some(a=>a.mdlRelative||a.rad||a.label))return null;
  }
  pose.angle=pose.target-(pose.flip?-pose.source:pose.source);
  return pose;
}

export function poseCoordinates(mol,{angle,flip}){
  const c=Math.cos(angle),s=Math.sin(angle);
  const atoms=mol.atoms.map(a=>{
    const y=flip?-a.y:a.y;
    return {...a,x:a.x*c-y*s,y:a.x*s+y*c};
  });
  const bonds=mol.bonds.map(b=>{
    if(!flip||!['wedge','hashw'].includes(b.stereo))return b;
    return {...b,stereo:b.stereo==='wedge'?'hashw':'wedge'};
  });
  return {...mol,atoms,bonds};
}
