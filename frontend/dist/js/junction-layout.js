// Draw each ring system independently with its joint still present. In
// particular, an isolated bipyridine can point its two donors away from
// each other. Rejoin by rotation and translation only. The caller verifies
// the entire drawing, including atom indices, before using any coordinates.
import {parseMolfile,writeMolfile} from './molfile.js';
import {relayoutCandidates} from './rdkit.js';
import {depictionQuality} from './depiction.js';
import {median} from './util.js';
import {clusterLayout} from './cluster-layout.js';

function ringPart(mol,ids,donors,cache) {
  const index=new Map(ids.map((i,j)=>[i,j]));
  const atoms=ids.map(i=>mol.atoms[i]);
  const bonds=mol.bonds.filter(b=>index.has(b.a)&&index.has(b.b))
    .map(b=>({...b,a:index.get(b.a),b:index.get(b.b)}));
  const key=JSON.stringify([donors.map(i=>index.get(i)),atoms.map(a=>[a.el,a.charge,a.iso,a.hc,a.rad]),bonds.map(b=>[b.a,b.b,b.order])]);
  if(cache.has(key))return cache.get(key);
  const block=writeMolfile({atoms,bonds},{version:'V3000',bondLength:1.5});
  const edges=bonds.map(b=>[Math.min(b.a,b.b),Math.max(b.a,b.b)].join(':'));
  let best=null;
  for(const raw of relayoutCandidates(block)){
    const part=parseMolfile(raw.molblock);
    if(part.atoms.length!==atoms.length||part.bonds.length!==bonds.length||
       part.atoms.some((a,i)=>a.el!==atoms[i].el||a.iso!==atoms[i].iso||a.charge!==atoms[i].charge)||
       part.bonds.some(b=>!edges.includes([Math.min(b.a,b.b),Math.max(b.a,b.b)].join(':'))))continue;
    const score=depictionQuality(part);
    if(!Number.isFinite(score)||best&&score>best.score+1e-4)continue;
    const scale=median(part.bonds.map(e=>Math.hypot(part.atoms[e.a].x-part.atoms[e.b].x,
      part.atoms[e.a].y-part.atoms[e.b].y)));
    if(!(scale>0))continue;
    const joint=part.atoms[0],ends=donors.map(i=>part.atoms[index.get(i)]);
    let a=ends[0],b=ends[0],span=0;
    for(const p of ends)for(const q of ends){
      const len=Math.hypot(q.x-p.x,q.y-p.y);
      if(len>span){span=len;a=p;b=q;}
    }
    const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
    const dx=ends.length===1 ? cy-joint.y : b.x-a.x,dy=ends.length===1 ? joint.x-cx : b.y-a.y;
    const mid=ends.find(p=>p!==a&&p!==b);
    // In an open tridentate ligand the centre donor belongs beyond the
    // other two; a compact raw depiction may have put the metal inside it.
    const side=mid?dx*(mid.y-cy)-dy*(mid.x-cx):dy*(joint.x-cx)-dx*(joint.y-cy);
    const length=Math.hypot(dx,dy);
    if(length<scale*.4||!side)continue;
    const u=Math.sign(side)*dx/(length*scale),v=Math.sign(side)*dy/(length*scale);
    const points=part.atoms.slice(1).map(p=>({x:u*(p.x-cx)+v*(p.y-cy),y:u*(p.y-cy)-v*(p.x-cx)}));
    best={points,depth:Math.abs(side)/(length*scale),score};
  }
  if(best)cache.set(key,best);
  return best;
}

function branches(nb,root) {
  const donors=new Set(nb[root]),seen=new Set([root]),groups=[];
  for(const start of donors){
    if(seen.has(start))continue;
    const nodes=[start];seen.add(start);
    for(const i of nodes)for(const j of nb[i])if(!seen.has(j)){seen.add(j);nodes.push(j);}
    nodes.sort((a,b)=>a-b);
    const pair=nodes.filter(i=>donors.has(i));
    if(pair.length>3)return null;
    groups.push({nodes,pair});
  }
  // Do not repack a second molecule. Isolated counterions are spaced later.
  if(groups.length<2||groups.some(g=>g.pair.length!==groups[0].pair.length)||nb.some((n,i)=>n.length&&!seen.has(i)))return null;
  return groups;
}

const metals=new Set(['Mo','W','Cr','Mn','Fe','Co','Ni','Cu','Zn','Ru','Rh','Pd','Cd','Os','Ir','Pt','Y','Eu','Tb','Sm','Dy','La','Gd','Ag','Al']);
// Trial angles at the two ends of the attachment and (only when needed)
// an extended link. Test the least-distorted poses first.
const bends=[
  [0,0],[0,15],[0,-15],[-12,22],[-12,36],[12,-18],[12,0],[22,0],[30,0],
  [38,0],[45,0],[-12,0],[15,15],[20,25],[25,32],[32,22],[36,36],[44,28],[44,38],
];
const spiroBends=[...bends,[30,-15,1.16],[35,-25,1.2],[38,-35,1.22],[42,0,1.18],
  [45,30,1.3],[50,30,1.3],[50,40,1.35],[55,35,1.4],[50,46,1.5],[45,50,1.65],
  [59,35,1.55],[60,30,1.7]];
// Rotate only pendant groups reached by a single acyclic bond. Keep each
// aromatic ring rigid and move equivalent arms by the same angle. This also
// recovers a normal length where a depictor stretched a crowded biaryl link.
function fanBranches(mol,g,half,other) {
  const lookup=new Map(g.nodes.map((id,i)=>[id,i]));
  const atoms=g.nodes.map(id=>mol.atoms[id]),n=atoms.length;
  if(n<4||n>90)return;
  const bonds=mol.bonds.filter(b=>lookup.has(b.a)&&lookup.has(b.b))
    .map(b=>({a:lookup.get(b.a),b:lookup.get(b.b),order:b.order}));
  const adj=atoms.map(()=>[]);
  for(const {a,b} of bonds){adj[a].push(b);adj[b].push(a);}
  const pivots=new Set(g.pair.map(i=>lookup.get(i)));
  const points=g.points;
  const arms=[];
  for(const {a,b,order} of bonds)if(order===1){
    for(const [i,j]of [[a,b],[b,a]]){
      if(adj[i].length!==3||pivots.has(j))continue;
      const branch=new Set([j]);
      for(const u of branch)for(const w of adj[u])if(!(u===j&&w===i))branch.add(w);
      if(branch.has(i)||[...pivots].some(k=>branch.has(k)))continue;
      // Select only the attachment to a ring. This excludes rotations
      // inside the hanging group and keeps its geometry unchanged.
      const [a,b]=adj[i].filter(k=>k!==j);
      const seen=new Set([a]);
      for(const u of seen)for(const w of adj[u])if(w!==i)seen.add(w);
      if(!seen.has(b))continue;
      const origin=points[i];
      const dir=id=>Math.atan2(points[id].y-origin.y,points[id].x-origin.x);
      const bearing=Math.atan2(-Math.sin(dir(a))-Math.sin(dir(b)),-Math.cos(dir(a))-Math.cos(dir(b)));
      const next=adj[j].filter(k=>k!==i);
      const base=next.length===2?Math.atan2(next.reduce((s,k)=>s+points[k].y-points[j].y,0),
        next.reduce((s,k)=>s+points[k].x-points[j].x,0)):dir(j);
      const sign=-Math.sign((origin.x||1)*Math.sin(bearing));
      arms.push({i,j,branch,bearing,base,sign});
    }
  }
  // Disjoint subtrees only. Prefer the outermost attachment in each arm.
  const movable=arms.filter(a=>!arms.some(b=>b!==a&&b.branch.has(a.i)));
  if(!movable.length)return;
  const padding=trial=>{
    let r=0;
    if(other){
      for(const p of trial)for(const q of other.points){
        const dx=p.x+q.x;
        if(Math.abs(dx)<.755)r=Math.max(r,(Math.sqrt(.755**2-dx**2)-p.y-q.y-g.depth-other.depth)/2);
      }
    }else{
      for(const p of trial)r=Math.max(r,(Math.abs(p.x)*Math.cos(half)+.52)/Math.sin(half)-p.y);
    }
    return r;
  };
  const loss=trial=>{
    const need=padding(trial);
    const gap=other?62*Math.max(0,need-.23)**2:Math.max(0,need-2.15)**2;
    let congestion=0;
    if(!other){
      const y0=-Math.max(1.6,need);
      for(const i of pivots){
        const q=trial[i],dx=q.x,dy=q.y-y0,L2=dx*dx+dy*dy;
        for(const [k,p]of trial.entries())if(!pivots.has(k)&&atoms[k].el!=='C'){
          const t=(p.x*dx+(p.y-y0)*dy)/L2;
          if(t<=0||t>=1)continue;
          const dist=Math.abs(dx*(p.y-y0)-dy*p.x)/Math.sqrt(L2);
          congestion+=100*Math.max(0,.57-dist)**2;
        }
      }
    }
    return gap+congestion+depictionQuality({atoms:trial,bonds});
  };
  let low=loss(points);
  if(low<.07)return;
  for(const [theta,extra,length=1] of other?spiroBends:bends){
    const trial=points.slice();
    for(const {i,j,branch,bearing,base,sign} of movable){
      const angle=bearing+theta*sign*Math.PI/180;
      const bend=angle+extra*sign*Math.PI/180-base;
      const c=Math.cos(bend),s=Math.sin(bend);
      for(const k of branch){
        const x=points[k].x-points[j].x,y=points[k].y-points[j].y;
        trial[k]={x:points[i].x+length*Math.cos(angle)+x*c-y*s,y:points[i].y+length*Math.sin(angle)+x*s+y*c};
      }
    }
    if(other&&extra>0)for(const {i,j,branch}of movable){
      if(adj[j].length!==3||branch.size<10)continue;
      const A=trial[i],B=trial[j];
      for(const start of adj[j].filter(k=>k!==i)){
        const arm=new Set([start]);
        for(const u of arm)for(const k of adj[u])if(k!==j)arm.add(k);
        if(arm.size>branch.size-2)continue;
        const D=trial[start],vx=B.x-A.x,vy=B.y-A.y;
        const delta=-Math.sign(vx*(D.y-B.y)-vy*(D.x-B.x))*23*Math.PI/180;
        const c=Math.cos(delta),s=Math.sin(delta);
        for(const k of arm){
          const x=trial[k].x-B.x,y=trial[k].y-B.y;
          trial[k]={x:B.x+x*c-y*s,y:B.y+x*s+y*c};
        }
      }
    }
    const score=loss(trial)+.05*((theta/10)**2+(extra/10)**2);
    if(score+.015<low){low=score;g.points=trial;}
  }
}

// Three regularly spaced donors in a saturated nine-membered ring.
// Draw the closing ethylene bridge behind the central coordination line.
function macrocycle(mol,g){
  if(g.nodes.length!==9||g.pair.length!==3)return null;
  const nb=new Map(g.nodes.map(i=>[i,[]]));
  for(const {a,b,order}of mol.bonds)if(nb.has(a)&&nb.has(b)){
    if(order!==1)return null;
    nb.get(a).push(b);nb.get(b).push(a);
  }
  if([...nb.values()].some(a=>a.length!==2))return null;
  const order=[g.pair[0]];
  while(order.length<9){
    const next=nb.get(order.at(-1)).find(i=>!order.includes(i));
    if(next==null||g.pair.includes(next)!==(order.length%3===0))return null;
    order.push(next);
  }
  const h=Math.sqrt(1-.13**2),k=Math.sqrt(3)/2,y=h+Math.sqrt(1-(1.5-k)**2);
  const z=Math.sqrt(1-.87**2);
  const path=[[-1.37,0],[-1.5,h],[-k,y],[0,y+.5],[k,y],[1.5,h],[1.37,0],[.5,z],[-.5,z]];
  return {points:g.nodes.map(i=>{const [x,y]=path[order.indexOf(i)];return {x,y};})};
}

// A terminal triple bond on the donor must continue the metal–donor axis.
// Generic depiction may have bent it as if it were a single bond.
function linearDonor(mol,g){
  if(g.nodes.length!==2||g.pair.length!==1)return null;
  const [a,b]=g.nodes;
  if(!mol.bonds.some(e=>e.order===3&&((e.a===a&&e.b===b)||(e.a===b&&e.b===a))))return null;
  return {linear:true,points:g.nodes.map(i=>({x:0,y:i===g.pair[0]?0:1.12}))};
}

function join(mol,root,groups,metal,clearance,spans) {
  const origin=mol.atoms[root],sweep=2*Math.PI/groups.length,half=sweep/2;
  const cache=new Map();
  let reach=metal?clearance:0,tilt=0;
  for(const g of groups){
    const part=metal&&(macrocycle(mol,g)||linearDonor(mol,g))||ringPart(mol,[root,...g.nodes],g.pair,cache);
    if(!part)return null;
    if(part.linear)clearance=Math.max(clearance,2.02);
    g.points=part.points;g.depth=metal?0:part.depth;
  }
  for(const [i,g]of groups.entries()){
    if(!metal||groups.length<4)fanBranches(mol,g,half,metal?null:groups[1-i]);
  }
  if(metal){
    // Find a common angular allowance. An ortho substituent can use more
    // space on one side if its neighbour leaves that side free.
    reach=Infinity;
    for(let i=-7;i<=7;i++){
      const tilt=half*i/16;
      let r=clearance;
      for(const side of [-1,1]){
        const angle=half+side*tilt,c=Math.cos(angle),s=Math.sin(angle);
        for(const g of groups)for(const [k,p] of g.points.entries()){
          const reserve=Math.max(.52,spans?.[g.nodes[k]]||0);
          r=Math.max(r,(side*p.x*c+reserve)/s-p.y);
        }
      }
      reach=Math.min(reach,r);
    }
  }else{
    // Align both angle bisectors. Where the peri atoms approach each other,
    // move both ring systems equally outwards, keeping their edges intact.
    // Put the more substituted half below the joint.
    groups.sort((a,b)=>b.nodes.length-a.nodes.length);
    const [a,b]=groups;
    // Only a crowded ortho substituent justifies a slight bend about the
    // joint. Move the two intact ring systems through equal opposite angles.
    let cost=Infinity;
    for(const deg of [0,3,-3,6,-6,9,-9,12,-12]){
      if(deg&&cost<=.28)break;
      const angle=deg*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
      let depth=0;
      for(const p of a.points)for(const q of b.points){
        const y=p.y+a.depth,z=q.y+b.depth;
        const dx=(p.x+q.x)*c+(z-y)*s;
        if(Math.abs(dx)<.755)depth=Math.max(depth,((Math.sqrt(.755**2-dx**2)-(p.x-q.x)*s)/c-y-z)/2);
      }
      const loss=depth+angle**2*5;
      if(loss<cost){cost=loss;tilt=angle;reach=depth;}
    }
  }
  if(!Number.isFinite(reach)||reach>(metal?5.8:1.18))return null;
  const out={...mol,atoms:mol.atoms.map(a=>({...a})),radial:metal};
  for(const [i,g] of groups.entries()){
    const direction=i*sweep+(i===0?tilt:-tilt);
    const cos=Math.cos(direction),sin=Math.sin(direction);
    for(const [k,id] of g.nodes.entries()){
      const {x,y}=g.points[k],h=y+g.depth+reach;
      out.atoms[id].x=origin.x+1.5*(cos*x-sin*h);
      out.atoms[id].y=origin.y+1.5*(sin*x+cos*h);
    }
  }
  return out;
}

function arrange(mol,metal,spans) {
  const {atoms,bonds}=mol,dative=bonds.filter(b=>b.order===9);
  if((metal?![4,6].includes(dative.length):!!dative.length)||atoms.length>160||
    bonds.some(b=>b.stereo)||atoms.some((a,i)=>(a.rad&&(!metal||i!==dative[0].b))||a.mdlRelative||a.label||a.dummy))return null;
  const nb=atoms.map(()=>[]);
  for(const {a,b} of bonds){nb[a].push(b);nb[b].push(a);}
  if(metal){
    const pivot=dative[0].b;
    if(!metals.has(atoms[pivot].el)||dative.some(b=>b.b!==pivot)||nb[pivot].length!==dative.length)return null;
    const groups=branches(nb,pivot);
    if(groups&&!groups.every(g=>g.nodes.length===1)){
      const amine=groups.some(g=>g.pair.some(i=>atoms[i].el==='N'&&nb[i].length===2&&atoms[i].hc!==0));
      return join(mol,pivot,groups,true,amine?2.12:groups[0].pair.length===3?1.98:1.6,spans);
    }
  }else{
    for(let i=0;i<atoms.length;i++){
      if(atoms[i].el!=='C'||atoms[i].charge||nb[i].length!==4||nb[i].some(j=>nb[j].length<2))continue;
      if(bonds.some(b=>(b.a===i||b.b===i)&&b.order!==1))continue;
      const groups=branches(nb,i);
      if(groups&&groups.every(g=>g.pair.length===2&&g.nodes.length>=3))return join(mol,i,groups,false,0);
    }
  }
  return null;
}

// Optional candidates. An unsupported subgraph must never block a regular layout.
export function chelateLayout(mol,spans=null) {
  if(!mol.bonds.some(b=>b.order===9))return null;
  try{
    const m=[...new Set(mol.bonds.filter(b=>b.order===9).map(b=>b.b))].sort((a,b)=>a-b);
    if(m.length>1&&mol.atoms.length<=160&&m.every(i=>metals.has(mol.atoms[i].el))&&
       !mol.bonds.some(b=>b.stereo)&&!mol.atoms.some(a=>a.mdlRelative||a.dummy||a.label))
      return clusterLayout(mol,m,ringPart,spans);
    return arrange(mol,true,spans);
  }catch{return null;}
}
export function spiroLayout(mol) {
  if(mol.atoms.length<7||mol.bonds.length<mol.atoms.length)return null;
  try{return arrange(mol,false,0);}catch{return null;}
}

// Monoatomic ligands have no conventional covalent edge from which to infer
// the scale. Keep enough room for NH₃, terminal charges and the arrowheads.
// Follow the existing circular order unless an explicit record gives the
// relative positions of two equal ligands. Never infer a declaration here.
export function coordinationStar(mol,geometry=null) {
  const {atoms,bonds}=mol,n=bonds.length;
  if(n<2||n>6||(!geometry&&atoms.length!==n+1)||bonds.some(b=>b.order!==9||b.stereo||b.b!==bonds[0].b)||
    atoms.some(a=>a.mdlRelative||a.rad||a.dummy||a.label))return null;
  const center=atoms[bonds[0].b];
  if(!metals.has(center.el))return null;
  const angle=i=>Math.atan2(atoms[i].y-center.y,atoms[i].x-center.x);
  const ids=bonds.map(b=>b.a).sort((i,j)=>angle(i)-angle(j)||i-j);
  if(new Set(ids).size!==n||ids.includes(bonds[0].b))return null;
  // Fix the cyclic starting point so a second cleanup cannot rotate the
  // entire complex by one ligand (atan2 has a branch cut at −π).
  ids.push(...ids.splice(0,ids.indexOf(Math.min(...ids))));
  let declared=false,reordered=false;
  if(geometry&&[4,6].includes(n)){
    const groups=new Map();
    for(const i of ids){
      const a=atoms[i],key=[a.el,a.charge,a.iso,a.hc].join(':');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(i);
    }
    if(groups.size===2){
      const [minor,major]=[...groups.values()].sort((a,b)=>a.length-b.length);
      minor.sort((a,b)=>a-b);major.sort((a,b)=>a-b);
      const mask=minor.length===2?['trans','square-trans','oct-trans'].includes(geometry)?[0,n/2]
        :['cis','square-cis','oct-cis'].includes(geometry)?[0,1]:null
        :minor.length===3?geometry==='fac'?[0,2,4]:geometry==='mer'?[0,1,3]:null:null;
      if(mask){
        declared=true;
        const positions=minor.map(i=>ids.indexOf(i));
        reordered=!positions.some(start=>mask.every(k=>positions.includes((start+k)%n)));
        for(let j=0;j<n;j++)ids[j]=(mask.includes(j)?minor:major).shift();
      }
    }
  }
  const out={...mol,atoms:atoms.map(a=>({...a})),star:true,declared,reordered};
  const start=n===4?Math.PI/4:n===6&&geometry?Math.PI/6:0;
  for(const [j,i] of ids.entries()){
    const t=start+2*Math.PI*j/n;
    out.atoms[i].x=center.x+1.5*Math.cos(t);
    out.atoms[i].y=center.y+1.5*Math.sin(t);
  }
  return out;
}

export function starLength(mol,bl,size) {
  if(mol.radial){
    // When half of the bonds are arrows their median would shrink the
    // covalent triple bonds into dots. Joint layouts use a known 1.5 unit.
    const lengths=mol.bonds.map(e=>Math.hypot(mol.atoms[e.a].x-mol.atoms[e.b].x,mol.atoms[e.a].y-mol.atoms[e.b].y));
    return bl*median(lengths)/1.5;
  }
  if(!mol.star)return bl;
  const n=mol.bonds.length;
  return Math.max(bl*(n===6?1.7:1.55),size*(n===6?2.75:2.4));
}
