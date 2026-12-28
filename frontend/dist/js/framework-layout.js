// Conventional 2D projections for rigid scaffolds. Determine the ring
// skeleton from bonds; no dependence on a name, SMILES order or numbering.
// The caller must still check the mapped chemistry after projection.
import {mappedDepictionIdentity} from './rdkit.js';
import {writeMolfile} from './molfile.js';
import {donorProjection} from './donor-layout.js';
import {rimProjection} from './macrocycle-layout.js';
import {axisProjection} from './axis-projection.js';
import {median} from './util.js';
import {depictionQuality} from './depiction.js';

function graph(mol) {
  const adj=mol.atoms.map(()=>[]);
  for(const {a,b}of mol.bonds){adj[a].push(b);adj[b].push(a);}
  return adj;
}

// Four bridgeheads, each pair joined via a distinct one-carbon bridge.
// Separate the chair's near rail from the back rail. The front upright
// crosses the back rail away from both of its ends. All edges have unit
// length and the projected chair has three parallel verticals.
function adamantane(atoms,adj,bonds){
  const carbon=i=>atoms[i].el==='C'&&!atoms[i].charge;
  const candidates=[];
  for(const [i,nb]of adj.entries()){
    if(carbon(i)&&nb.length>=3&&nb.length<=4&&nb.filter(carbon).length>=3)candidates.push(i);
  }
  if(candidates.length<4||candidates.length>28)return null;
  const paths=new Map();
  for(const a of candidates){
    const edges=new Map();
    for(const b of candidates)if(a!==b){
      const via=adj[a].filter(i=>carbon(i)&&adj[b].includes(i));
      if(via.length===1)edges.set(b,via[0]);
    }
    paths.set(a,edges);
  }
  const heads=candidates.filter(i=>paths.get(i).size>=3);
  if(heads.length!==4||heads.some(i=>heads.some(j=>i!==j&&!paths.get(i).has(j))))return null;
  const bridge=(a,b)=>paths.get(a).get(b);
  const core=new Set(heads);
  for(const i of heads)for(const j of heads)if(i!==j)core.add(bridge(i,j));
  if(core.size!==10)return null;
  const internal=bonds.filter(b=>core.has(b.a)&&core.has(b.b));
  if(internal.length!==12||internal.some(b=>b.order!==1))return null;
  const substituted=i=>adj[i].filter(j=>!core.has(j)).length;
  heads.sort((i,j)=>substituted(j)-substituted(i)||i-j);
  // Place a substituted bridge on an outer edge, away from the crossing.
  const pairs=[];
  for(const a of heads)for(const b of heads)if(a!==b&&substituted(bridge(a,b)))pairs.push([a,b]);
  if(pairs.length){
    const [a,b]=pairs[0];
    heads.splice(0,4,a,b,...heads.filter(i=>i!==a&&i!==b));
  }
  const [top,left,right,front]=heads;
  const rise=.31,run=Math.sqrt(1-rise*rise),depth=Math.sqrt(3)/2;
  return new Map([
    [top,[0,0,-90]], [left,[-run,1+rise,-163]], [right,[run,1+rise,-17]], [front,[-.5,1+depth,60]],
    [bridge(top,left),[-run,rise,-143]], [bridge(top,right),[run,rise,-37]],
    [bridge(top,front),[-.5,depth,-152]], [bridge(left,right),[0,1+rise*2,80]],
    [bridge(front,left),[-run-.5,1+rise+depth,132]], [bridge(front,right),[run-.5,1+rise+depth,60]],
  ]);
}

// Every non-core component must hang from exactly one core atom. Keep it
// rigid and turn only around the attachment, preserving IDs and bond order.
function project(mol,adj,frame,type,spokes=null) {
  const sideChains=[];
  const atoms=mol.atoms.map(a=>({...a})),seen=new Set(frame.keys());
  const length=b=>Math.hypot(atoms[b.a].x-atoms[b.b].x,atoms[b.a].y-atoms[b.b].y);
  const scale=median(mol.bonds.map(length))||1;
  for(const [i,[x,y,deg]]of frame){
    atoms[i].x=x;atoms[i].y=y;
    const arms=adj[i].filter(k=>!frame.has(k));
    if(arms.length>2)return null;
    for(const [idx,j]of arms.entries()){
      const p=mol.atoms[i],u=mol.atoms[j];
      const t=(deg+(arms.length===2?(idx?52:-52):0))*Math.PI/180;
      const delta=t-Math.atan2(u.y-p.y,u.x-p.x),c=Math.cos(delta),s=Math.sin(delta);
      const branch=new Set([j]);
      if(type==='Peptide')sideChains.push({i,j,branch});
      for(const k of branch){
        if(seen.has(k))return null;
        seen.add(k);
        for(const n of adj[k])if(k!==j||n!==i)branch.add(n);
        const dx=(mol.atoms[k].x-u.x)/scale,dy=(mol.atoms[k].y-u.y)/scale;
        atoms[k].x=x+Math.cos(t)+dx*c-dy*s;
        atoms[k].y=y+Math.sin(t)+dx*s+dy*c;
      }
    }
  }
  if(seen.size!==atoms.length)return null;
  if(sideChains.length)arrangeSideChains(atoms,sideChains);
  // Confirm each arm clears the framework. Only the intended bridge
  // crossing is exempt from the general acyclic overlap penalty.
  const bonds=(spokes&&sugarStereo(mol,atoms,spokes,scale))||projectStereo(mol,atoms,adj);
  if(!bonds)return null;
  const out={...mol,atoms,bonds,framework:type};
  const limit={Adamantane:46,BCP:16,Norbornane:66,Bicyclo222:76,Bicyclo321:70,Cubane:114,Paracyclophane:56}[type]??6;
  if(type==='Carbazoles'){
    // Compare the residual cost after accounting for the deliberate
    // extension of crowded links. A crossing still costs forty points.
    const extension=bonds.reduce((s,b)=>s+20*(length(b)-1)**2,0);
    return depictionQuality(out)<extension+2?out:null;
  }
  return depictionQuality(out)<limit?out:null;
}


// Peel pending trees without using a particular cycle basis. A fused or
// bridged system may have several equally short sets of constituent rings.
function ringCore(adj){
  const degree=adj.map(a=>a.length),removed=new Set();
  degree.forEach((n,i)=>{if(n<=1)removed.add(i);});
  for(const i of removed)for(const j of adj[i])if(--degree[j]===1)removed.add(j);
  const ids=adj.map((_,i)=>i).filter(i=>!removed.has(i));
  const nb=i=>adj[i].filter(j=>!removed.has(j));
  return {ids,nb};
}

function bicycle(mol,adj,{ids,nb}){
  if(![5,7,8].includes(ids.length))return null;
  if(ids.some(i=>!['C','N','O','S','P','Si'].includes(mol.atoms[i].el)))return null;
  const heads=ids.filter(i=>nb(i).length===3);
  if(heads.length!==2||ids.some(i=>![2,3].includes(nb(i).length)))return null;
  if(mol.bonds.some(b=>ids.includes(b.a)&&ids.includes(b.b)&&
    (b.order>2||b.order===2&&(heads.includes(b.a)||heads.includes(b.b)))))return null;
  heads.sort((a,b)=>adj[b].length-adj[a].length||a-b);
  const [rear,front]=heads,paths=[];
  for(const start of nb(rear)){
    let prev=rear,i=start;
    const path=[];
    while(i!==front){
      if(i===rear||path.length>=3)return null;
      path.push(i);
      const next=nb(i).find(j=>j!==prev);
      prev=i;i=next;
    }
    if(!path.length)return null;
    paths.push(path);
  }
  const priority=p=>p.reduce((s,i)=>s+adj[i].length+(mol.atoms[i].el==='C'?0:4),0)+
    (p.length===2&&mol.bonds.some(b=>b.order===2&&p.includes(b.a)&&p.includes(b.b))?12:0);
  paths.sort((a,b)=>a.length-b.length||priority(a)-priority(b));
  if(paths[0].length===1&&paths[2].length===1){
    const [[middle],[left],[right]]=paths;
    return ['BCP',new Map([[rear,[0,-.88,-90]],[front,[0,.88,90]],
      [middle,[-.31,0,180]],[left,[-.97,0,180]],[right,[.97,0,0]]])];
  }
  if(paths[1].length!==2)return null;
  if(paths[2].length===3){
    if(paths[0].length!==1)return null;
    // The three-atom bridge bends outwards. A carbonyl at its middle
    // projects freely to the right, never through the other two arms.
    const [[apex],[left,nearLeft],[right,middle,nearRight]]=paths;
    return ['Bicyclo321',new Map([
      [rear,[0,0,-55]],[front,[-.43,1.02,90]],[apex,[-.43,-.85,-23]],
      [left,[-.94,.38,-141]],[nearLeft,[-1.37,1.4,138]],
      [right,[.94,.38,-27]],[middle,[1.36,1.27,27]],[nearRight,[.46,1.46,90]]
    ])];
  }
  const [bridge,[left,nearLeft],[right,nearRight]]=paths;
  const single=bridge.length===1;
  // Reserve a visible stub between a clipped bridgehead N and the
  // back-rail opening (DABCO). Keep the same view for the carbon isostere.
  const x=single?-.38:-.67,y=single?.92:1.12;
  const a=single?.91:1.08,h=.42;
  const frame=new Map([[rear,[0,0,-55]],[front,[x,y,90]],
    [left,[-a,h,-141]],[nearLeft,[x-a,y+h,138]],
    [right,[a,h,-25]],[nearRight,[x+a,y+h,53]]]);
  if(single)frame.set(bridge[0],[x,-.67,-112]);
  else{
    frame.set(bridge[0],[0,-1,-66]);
    frame.set(bridge[1],[x,-.39,-148]);
  }
  return [single?'Norbornane':'Bicyclo222',frame];
}

// The near and far faces of cubane are squares translated along the same
// diagonal. Put 1,4-substituents at the ends of the visible long diagonal.
function cubane(mol,adj,{ids,nb}){
  if(ids.length!==8||ids.some(i=>mol.atoms[i].el!=='C'||nb(i).length!==3))return null;
  if(mol.bonds.some(b=>ids.includes(b.a)&&ids.includes(b.b)&&b.order!==1))return null;
  const corner=ids.sort((a,b)=>adj[b].length-adj[a].length||a-b)[0];
  const [above,right,back]=nb(corner).sort((a,b)=>adj[b].length-adj[a].length||a-b);
  const opposite=(i,j)=>nb(i).find(k=>k!==corner&&nb(j).includes(k));
  const top=opposite(above,right),left=opposite(above,back),base=opposite(back,right);
  if([top,left,base].some(i=>i==null))return null;
  const end=nb(top).find(i=>nb(left).includes(i)&&nb(base).includes(i));
  if(end==null)return null;
  const d=.55;
  const frame=new Map([[corner,[0,1,135]],[above,[0,0,-135]],[top,[1,0,-55]],[right,[1,1,45]],
    [back,[d,1-d,135]],[left,[d,-d,-135]],[end,[1+d,-d,-45]],[base,[1+d,1-d,45]]]);
  return frame.size===8?frame:null;
}

function crown(mol,adj){
  const {atoms,bonds}=mol,n=atoms.length/3;
  if(!Number.isInteger(n)||n<4||n>8||adj.some(a=>a.length!==2)||bonds.some(b=>b.order!==1))return null;
  const start=atoms.findIndex(a=>a.el==='O');
  if(start<0)return null;
  const step=2*Math.PI/n,bend=Math.PI/3+(step-Math.PI/3)/3;
  const radius=(1+2*Math.cos(bend))/(2*Math.sin(step/2));
  const frame=new Map();
  let i=start,prev=-1;
  for(let k=0;k<n;k++){
    const t=k*step-Math.PI/2,theta=t+Math.PI/2+step/2;
    let x=radius*Math.cos(t),y=radius*Math.sin(t);
    for(let j=0;j<3;j++){
      if(atoms[i].el!==(j?'C':'O')||atoms[i].charge||frame.has(i))return null;
      frame.set(i,[x,y,0]);
      x+=Math.cos(theta+(j-1)*bend);y+=Math.sin(theta+(j-1)*bend);
      const next=adj[i].find(a=>a!==prev);
      prev=i;i=next;
    }
  }
  return i===start?frame:null;
}


// Follow four pyrroles around an intact porphine core. The nitrogens
// face inwards and meso substituents extend radially on the diagonals.
function porphyrin(mol,adj){
  const nids=mol.atoms.flatMap((a,i)=>a.el==='N'&&adj[i].length===2?[i]:[]);
  if(mol.atoms.length<24||nids.length!==4)return null;
  const carbon=i=>mol.atoms[i]?.el==='C';
  const side=new Map();
  for(const n of nids){
    const [a,b]=adj[n];
    for(const [alpha,other] of [[a,b],[b,a]]){
      if(!carbon(alpha)||adj[alpha].length!==3||side.has(alpha))return null;
      const rest=adj[alpha].filter(i=>i!==n);
      const beta=rest.filter(i=>carbon(i)&&adj[i].some(j=>j!==alpha&&carbon(j)&&adj[other].includes(j)));
      if(beta.length!==1)return null;
      const meso=rest.find(i=>i!==beta[0]);
      if(!carbon(meso))return null;
      side.set(alpha,{n,other,beta:beta[0],meso});
    }
  }
  const R=.5/Math.sin(Math.PI/5),q=R*Math.sin(.6*Math.PI),p=q+Math.sqrt(1.5);
  const c=p+R*Math.cos(.4*Math.PI),m=(p+q)/Math.sqrt(2)+.5;
  const frame=new Map();
  const put=(i,x,y)=>frame.set(i,[x,y,Math.atan2(y,x)*180/Math.PI]);
  // Keep the NH pair on the left and right when present.
  const nh=nids.find(i=>mol.bonds.every(b=>b.a!==i&&b.b!==i||b.order===1))??nids[0];
  let current=adj[nh][0];
  for(let k=0;k<4;k++){
    const a=side.get(current),b=side.get(a?.other);
    if(!a||!b||frame.has(a.n)||!adj[a.beta].includes(b.beta))return null;
    const angle=k*Math.PI/2,x=Math.cos(angle),y=Math.sin(angle);
    const loc=(i,r,t)=>put(i,r*x-t*y,r*y+t*x);
    loc(a.n,c-R,0);loc(current,p,-q);loc(a.other,p,q);
    loc(a.beta,c+R*Math.cos(Math.PI/5),-.5);loc(b.beta,c+R*Math.cos(Math.PI/5),.5);
    put(b.meso,m*Math.cos(angle+Math.PI/4),m*Math.sin(angle+Math.PI/4));
    current=adj[b.meso].find(i=>i!==a.other&&side.has(i));
  }
  if(current!==adj[nh][0]||frame.size!==24)return null;
  return frame;
}


// Match the carbon nucleus by its fused edges, not by coordinates or
// stereochemical assumptions. Positions below use steroid numbering.
const steroidRings=[[1,2,3,4,5,10],[5,6,7,8,9,10],[8,9,11,12,13,14],[13,14,15,16,17]];
const neighbours=Array.from({length:18},()=>new Set());
for(const ring of steroidRings)for(const [k,i]of ring.entries()){
  neighbours[i].add(ring[(k+1)%ring.length]);
  neighbours[i].add(ring[(k+ring.length-1)%ring.length]);
}

function steroidFrame(mol,adj,core){
  const {atoms}=mol,{ids,nb}=core;
  if(ids.length!==17||ids.some(i=>atoms[i].el!=='C'))return null;
  const order=[13,14,17,16,15,12,11,9,8,10,5,6,7,1,2,3,4];
  const at=[],used=new Set();
  const find=k=>{
    if(k===order.length)return true;
    const pos=order[k];
    const assigned=[...neighbours[pos]].filter(j=>at[j]!=null);
    const options=assigned.length?nb(at[assigned[0]]):ids;
    for(const i of options){
      if(used.has(i)||nb(i).length!==neighbours[pos].size||
          assigned.some(j=>!nb(i).includes(at[j])))continue;
      at[pos]=i;used.add(i);
      if(find(k+1))return true;
      used.delete(i);at[pos]=null;
    }
    return false;
  };
  if(!find(0))return null;
  const s=Math.sqrt(3)/2;
  const points=[null,[0,-1,-90],[-s,-.5,-150],[-s,.5,150],[0,1,90],[s,.5,90],
    [2*s,1,90],[3*s,.5,30],[3*s,-.5,-90],[2*s,-1,90],[s,-.5,-90],
    [2*s,-2,-150],[3*s,-2.5,-90],[4*s,-2,-90],[4*s,-1,90],
    [4*s+1,-1,57],[4*s+1.5,-1.86,0],[4*s+.8,-2.52,-90]];
  const frame=new Map(order.map(i=>[at[i],points[i]]));
  const outer=adj[at[17]].filter(i=>!used.has(i));
  const [x,y]=points[17];
  const h=outer.find(i=>atoms[i].el==='H');
  if(h!=null&&outer.length===2)frame.set(h,[x+1,y-.16,0]);
  const chain=outer.filter(i=>atoms[i].el==='C');
  if(chain.length!==1)return frame;
  const c20=chain[0];
  const branches=adj[c20].filter(i=>i!==at[17]);
  const methyl=branches.find(i=>atoms[i].el==='C'&&adj[i].length===1);
  const rest=branches.filter(i=>i!==methyl&&atoms[i].el!=='H');
  if(methyl==null||rest.length!==1||atoms[rest[0]].el!=='C')return frame;
  frame.set(c20,[x,y-1,-30]);frame.set(methyl,[x-s,y-1.5,-150]);
  for(const i of branches)if(atoms[i].el==='H')frame.set(i,[x,y-2,-90]);
  // Extend an unbranched side chain to the right. Stop at a ring or
  // another stereocentre so the existing pendant geometry is retained.
  let prev=c20,j=rest[0];
  for(let k=1;k<=9;k++){
    if(frame.has(j)||atoms[j].el!=='C')return null;
    const more=adj[j].filter(i=>i!==prev);
    if(more.length>1){
      if(more.length!==2||more.some(i=>adj[i].length!==1||atoms[i].el!=='C'))break;
      const q=x+k*s,r=y-1-(k%2)*.5;
      frame.set(j,[q,r,0]);
      frame.set(more[0],[q+s,r+(k%2?.5:-.5),0]);
      frame.set(more[1],[q,r+(k%2?-1:1),0]);
      break;
    }
    if(more.some(i=>atoms[i].el!=='C'))break;
    frame.set(j,[x+k*s,y-1-(k%2)*.5,k%2?30:-30]);
    if(!more.length)break;
    prev=j;j=more[0];
  }
  return frame;
}

// A side chain drawn towards the previous carbonyl can land directly
// on its O. Compare the two views about the alpha-to-beta single bond.
// Small extra turns are allowed if an NH2 or OH needs clearance. Parity
// is evaluated on the final positions, including side-chain stereocentres.
function arrangeSideChains(atoms,arms){
  const span=a=>a.el==='C'?.46:a.el==='N'?.8:.65;
  for(const {i,j,branch}of arms){
    if(branch.size<2)continue;
    const root=atoms[i];
    const outside=atoms.filter((a,k)=>k!==i&&!branch.has(k));
    const points=[...branch].map(k=>({a:atoms[k],x:atoms[k].x-root.x,y:atoms[k].y-root.y}));
    let best=Infinity,pick;
    const apply=({deg,sign})=>{
      const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180);
      for(const {a,x,y}of points){
        a.x=root.x+sign*x*c-y*s;
        a.y=root.y+sign*x*s+y*c;
      }
    };
    for(const deg of [0,9,-9,16,-16])for(const sign of [1,-1]){
      const view={deg,sign};
      apply(view);
      let cost=.001*deg*deg;
      for(const {a}of points)for(const p of outside){
        const dist=Math.hypot(a.x-p.x,a.y-p.y);
        cost+=24*Math.max(0,span(a)+span(p)-dist)**2;
      }
      // Straight N-to-C reading direction when both views fit.
      if(points.some(({a})=>a!==atoms[j]&&a.x<root.x-.1))cost+=.01;
      if(cost<best-.0001){best=cost;pick=view;}
    }
    apply(pick);
  }
}

// Trace a single free-ended alpha-amino acid or peptide from N to C.
// Match the backbone through carbonyls, not by the longest path (which
// may follow a lysine or phenylalanine side chain). Ambiguous, capped,
// branched and cyclic backbones keep the general depiction.
function peptide(mol,adj){
  const {atoms,bonds}=mol;
  if(!atoms.some(a=>a.el==='N')||atoms.filter(a=>a.el==='O').length<2)return null;
  const edges=adj.map(()=>new Map());
  for(const {a,b,order}of bonds){edges[a].set(b,order);edges[b].set(a,order);}
  const is=(i,el)=>atoms[i]?.el===el;
  const trace=(start,alpha,pro)=>{
    const frame=new Map();
    const s=Math.sqrt(3)/2;
    const point=k=>[s*k,(k%2)*.5,k%2?90:-90];
    let n=start,a=alpha;
    for(let k=0;k<30;k+=3){
      if(frame.has(n)||frame.has(a)||!is(a,'C')||adj[a].length>3||adj[a].some(j=>edges[a].get(j)!==1))return null;
      const acids=[];
      for(const c of adj[a]){
        if(!is(c,'C')||adj[c].length!==3)continue;
        const o=adj[c].find(j=>is(j,'O')&&adj[j].length===1&&edges[c].get(j)===2);
        if(o==null)continue;
        const t=adj[c].find(j=>j!==a&&j!==o);
        if(edges[c].get(t)===1&&(is(t,'N')||is(t,'O')))acids.push({c,o,t});
      }
      if(acids.length!==1)return null;
      const {c,o,t}=acids[0];
      if(frame.has(c)||frame.has(t)||t===n)return null;
      frame.set(n,point(k));frame.set(a,point(k+1));frame.set(c,point(k+2));
      const [x,y,deg]=point(k+2);
      frame.set(o,[x,y+Math.sign(deg),deg]);
      if(is(t,'O')){
        if(adj[t].length!==1)return null;
        frame.set(t,point(k+3));
        if(pro){
          let [u,v]=point(1);
          for(const [idx,i]of pro.entries()){
            if(frame.has(i))return null;
            const angle=(30+72*(idx+1))*Math.PI/180;
            u+=Math.cos(angle);v+=Math.sin(angle);
            frame.set(i,[u,v,90]);
          }
        }
        return frame;
      }
      if(adj[t].length!==2)return null;
      n=t;a=adj[t].find(j=>j!==c);
    }
    return null;
  };
  const frames=[];
  for(const [i,nb]of adj.entries()){
    if(!is(i,'N')||nb.length>2)continue;
    if(nb.length===1){
      const f=trace(i,nb[0]);
      if(f)frames.push(f);
    }else if(nb.length===2){
      // N-terminal proline: the three CH2 groups close onto the alpha C.
      for(const a of nb){
        const path=[];
        let j=nb.find(k=>k!==a),prev=i;
        while(j!==a&&path.length<3&&is(j,'C')&&adj[j].length===2&&edges[prev].get(j)===1){
          path.push(j);const next=adj[j].find(k=>k!==prev);
          prev=j;j=next;
        }
        if(j!==a||path.length!==3)continue;
        const f=trace(i,a,path.reverse());
        if(f)frames.push(f);
      }
    }
  }
  return frames.length===1?frames[0]:null;
}

// Use a uniform convention for an explicitly assigned glycoside. In
// densely folded input drawings some wedges are on the ring and some
// are on the OH bonds. A missing/mixed assignment never gets filled in.
function sugarStereo(mol,atoms,spokes,scale){
  try{
    const key=mappedDepictionIdentity(writeMolfile(mol,{bondLength:scale}));
    if(!key)return;
    const sites=new Map(JSON.parse(key).atomsCIP);
    if(sites.size!==spokes.size||!sites.size||[...sites].some(([i,v])=>!spokes.has(i)||!/^\([RS]\)$/.test(v)))return;
    const bonds=mol.bonds.map(b=>{
      if(spokes.get(b.a)===b.b)return {...b,stereo:'wedge'};
      if(spokes.get(b.b)===b.a)return {...b,a:b.b,b:b.a,stereo:'wedge'};
      return {...b,stereo:null};
    });
    const indexed=version=>mappedDepictionIdentity(writeMolfile({...mol,atoms,bonds},{bondLength:1,version}));
    const first=indexed('auto');
    if(!first)return;
    const test=new Map(JSON.parse(first).atomsCIP);
    for(const b of bonds)if(b.stereo&&test.get(b.a)!==sites.get(b.a))b.stereo='hashw';
    if(indexed('auto')===key&&indexed('V3000')===key)return bonds;
  }catch{/* The caller can still use the original wedge positions. */}
}

// A wedge describes a local orientation. Compare the signed areas of the
// three remaining neighbours, using the centre for an implicit substituent.
// No new wedge is ever introduced. The full molecule still has to pass the
// upstream isomeric and indexed identity checks.
function projectStereo(mol,atoms,adj){
  const bonds=[];
  for(const e of mol.bonds){
    if(!['wedge','hashw'].includes(e.stereo)){bonds.push(e);continue;}
    const ns=adj[e.a].filter(i=>i!==e.b);
    if(ns.length===2)ns.push(e.a);
    if(ns.length!==3)return null;
    const parity=points=>{
      const [a,b,c]=ns.map(i=>points[i]);
      return (b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);
    };
    let p=parity(mol.atoms),q=parity(atoms);
    if(ns[2]===e.a&&Math.abs(p)<1e-5){
      // Two collinear plain bonds can still have a defined order relative
      // to the wedge. Compare the three explicit ends. Every projected
      // structure must retain its mapped CIP identity in both CTfile writers.
      ns[2]=e.b;p=parity(mol.atoms);q=parity(atoms);
    }
    if(Math.min(Math.abs(p),Math.abs(q))<1e-5)return null;
    bonds.push(p*q>0?e:{...e,stereo:e.stereo==='wedge'?'hashw':'wedge'});
  }
  return bonds;
}

export function frameworkLayout(mol) {
  const {atoms,bonds}=mol;
  if(atoms.length<5||atoms.length>150||bonds.length<atoms.length-1||
    bonds.some(b=>b.stereo&&!['either','wedge','hashw'].includes(b.stereo)||b.order===9)||atoms.some(a=>a.mdlRelative||a.label||a.dummy))return null;
  const adj=graph(mol);
  if(atoms.length>=19&&bonds.length>=atoms.length+2){
    const fan=donorProjection(mol,adj);
    if(fan){
      const out=project(mol,adj,...fan);
      if(out)return out;
    }
  }
  if(atoms.some(a=>a.rad))return null;
  // Linear cumulated C=C=C, leaving its configuration to a declared
  // descriptor. A sloping pair of offset double bonds obscures the centre.
  if(bonds.length===atoms.length-1&&bonds.filter(b=>b.order===2).length===2){
    const middle=adj.findIndex((nb,i)=>nb.length===2&&atoms[i].el==='C'&&
      nb.every(j=>atoms[j].el==='C'&&adj[j].length>=2&&adj[j].length<=3)&&
      bonds.filter(b=>(b.a===i||b.b===i)&&b.order===2).length===2);
    if(middle>=0){
      const [l,r]=adj[middle];
      const frame=new Map([[middle,[0,0,0]],[l,[-1,0,adj[l].length===2?-120:180]],[r,[1,0,adj[r].length===2?60:0]]]);
      const out=project(mol,adj,frame,'Allene');
      if(out)return out;
    }
  }
  if(atoms.length>=32&&bonds.length>=atoms.length+4&&bonds.length<=atoms.length+10){
    const wheel=rimProjection(mol,adj,ringCore(adj));
    if(wheel){
      const out=project(mol,adj,...wheel);
      if(out)return out;
    }
  }
  if(atoms.length>96)return null;
  const chain=peptide(mol,adj);
  if(chain)return project(mol,adj,chain,'Peptide');
  if(bonds.length<atoms.length)return null;
  if(bonds.length===atoms.length+3&&atoms.length>=17){
    const frame=steroidFrame(mol,adj,ringCore(adj));
    if(frame)return project(mol,adj,frame,'Steroid');
  }
  if(bonds.length>=atoms.length+3){
    const frame=porphyrin(mol,adj);
    if(frame)return project(mol,adj,frame,'Porphyrin');
  }
  if(bonds.some(b=>b.stereo==='either'))return null;
  if(bonds.length===atoms.length){
    const frame=crown(mol,adj);
    return frame?project(mol,adj,frame,'Crown'):null;
  }
  if(bonds.length===atoms.length+1){
    const bike=bicycle(mol,adj,ringCore(adj));
    return bike?project(mol,adj,bike[1],bike[0]):null;
  }
  if(atoms.length>=16&&bonds.length>=atoms.length+2){
    const axis=axisProjection(mol,adj,ringCore(adj).ids);
    if(axis)return project(mol,adj,...axis);
  }
  if(bonds.length===atoms.length+4){
    const cube=cubane(mol,adj,ringCore(adj));
    if(cube)return project(mol,adj,cube,'Cubane');
  }
  if(atoms.length>=10&&bonds.length>=atoms.length+2){
    const cage=adamantane(atoms,adj,bonds);
    if(cage)return project(mol,adj,cage,'Adamantane');
  }
  return null;
}
