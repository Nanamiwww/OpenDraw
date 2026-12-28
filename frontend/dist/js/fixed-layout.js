// Constrained 2D drawing. Indices come from the *original* atom mapping,
// never a substructure search: equivalent ring positions are not swappable.
import {Doc} from './model.js';
import {docToMolfile} from './io.js';
import {relayoutCandidates} from './rdkit.js';
import {parseMolfile} from './molfile.js';
import {anglePenalty,inkQuality} from './depiction-ink.js';
import {cleanupPlacement} from './cleanup-placement.js';
import {depictionQuality} from './depiction.js';
import {median} from './util.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const centre=(points,ids)=>{
  let x=0,y=0;
  for(const i of ids){x+=points[i].x;y+=points[i].y;}
  return {x:x/ids.length,y:y/ids.length};
};

// Each movable piece has its own join to the fixed atoms. Two separate
// arms can therefore follow an intentionally nonstandard core drawing.
function pieces(adj,pins){
  const seen=new Set(pins),out=[];
  for(let i=0;i<adj.length;i++){
    if(seen.has(i))continue;
    const movable=[i],boundary=new Set();
    seen.add(i);
    for(const a of movable)for(const b of adj[a]){
      if(pins.has(b))boundary.add(b);
      else if(!seen.has(b)){movable.push(b);seen.add(b);}
    }
    if(!boundary.size)return [];
    const fixed=[...boundary],fit=new Set(fixed);
    if(fixed.length===1)for(const b of adj[fixed[0]])if(pins.has(b))fit.add(b);
    out.push({movable,fixed,fit:fit.size>1?[...fit]:movable});
  }
  return out;
}

function align(input,template,blocks,scale,flip){
  const points=input.map(({x,y})=>({x,y}));
  for(const {movable,fixed,fit} of blocks){
    const q=centre(template,fixed),p=centre(input,fixed);
    let dot=0,cross=0;
    for(const i of fit){
      const x=template[i].x-q.x,y=(template[i].y-q.y)*flip;
      const u=input[i].x-p.x,v=input[i].y-p.y;
      dot+=x*u+y*v;cross+=x*v-y*u;
    }
    const a=Math.atan2(cross,dot),c=scale*Math.cos(a),s=scale*Math.sin(a);
    for(const i of movable){
      const x=template[i].x-q.x,y=(template[i].y-q.y)*flip;
      points[i]={x:p.x+x*c-y*s,y:p.y+y*c+x*s};
    }
  }
  return points;
}

// Project bond lengths and 1–3 distances, so a partially fixed ring can
// close without moving the anchors. The latter encode ring-specific angles
// and linear centres. They have less weight than the covalent lengths.
function relax(points,pins,adj,bonds,ref,scale,bl){
  const constraints=[];
  for(const [i,list] of adj.entries()){
    for(let a=1;a<list.length;a++)for(let b=0;b<a;b++){
      const j=list[a],k=list[b];
      if(!pins.has(j)||!pins.has(k))constraints.push([j,k,distance(ref[j],ref[k])*scale,.29]);
    }
  }
  for(const {a,b} of bonds)if(!pins.has(a)||!pins.has(b))constraints.push([a,b,bl,.8]);
  for(let pass=0;pass<64;pass++){
    let moved=0;
    for(const [j,k,d,w] of constraints){
      const a=points[j],b=points[k],len=distance(a,b);
      if(len<1e-8)return false;
      const fixedA=pins.has(j),fixedB=pins.has(k);
      const f=(len-d)*w/len*(fixedA||fixedB?1:.5);
      const dx=(b.x-a.x)*f,dy=(b.y-a.y)*f;
      if(!fixedA){a.x+=dx;a.y+=dy;}
      if(!fixedB){b.x-=dx;b.y-=dy;}
      moved=Math.max(moved,Math.abs(dx),Math.abs(dy));
    }
    if(moved<bl*1e-5)break;
  }
  return true;
}

export function fixedLayout(doc,ids,locked,branch,identity,verify) {
  const edges=doc.bondsWithin(new Set(ids));
  const bl=doc.styleOf(doc.atoms.get(ids[0])).bondLength;
  const view=new Doc();
  view.style=doc.style;view.styles=doc.styles;view.settings=doc.settings;
  view.records=doc.records;view.checks=doc.checks;
  for(const i of ids)view.atoms.set(i,{...doc.atoms.get(i)});
  for(const b of edges)view.bonds.set(b.id,{...b});
  const {molblock,graph}=docToMolfile(doc,ids,{expand:false,geometryInRecord:true,tell:true});
  const indices=graph.atoms.map(a=>a.docId);
  if(indices.length!==ids.length||new Set(indices).size!==ids.length||indices.some(i=>!view.atoms.has(i)))return null;
  const pins=new Set(),index=new Map();
  indices.forEach((id,i)=>{index.set(id,i);if(locked.has(id))pins.add(i);});
  const input=indices.map(id=>doc.atoms.get(id)),adj=indices.map(()=>[]);
  const bonds=edges.map(b=>({a:index.get(b.a),b:index.get(b.b),order:b.order}));
  for(const {a,b} of bonds){adj[a].push(b);adj[b].push(a);}
  const blocks=pieces(adj,pins);
  if(!blocks.length)return null;
  const points=indices.map(id=>view.atoms.get(id));
  const score=()=>{
    const ink=inkQuality(view,bl);
    let lengths=0,extreme=0;
    for(const b of bonds){
      if(pins.has(b.a)&&pins.has(b.b))continue;
      const d=distance(points[b.a],points[b.b])/bl;
      lengths+=(1-d)**2;
      extreme+=Number(d<.64||d>1.48);
    }
    return {ink,extreme,value:depictionQuality({atoms:points,bonds})+ink.score+anglePenalty(view)+lengths*12};
  };
  const start=score(),place=cleanupPlacement(doc,[ids])?.(ids,bl);
  let best=null;
  const test=coords=>{
    let change=0;
    for(const [i,p] of coords.entries())if(!pins.has(i)){
      points[i].x=p.x;points[i].y=p.y;
      change+=distance(p,input[i])/bl;
    }
    if(!Number.isFinite(change)||change<.001)return;
    view.touchGeometry();
    const next=score();
    if(!Number.isFinite(next.value)||next.value>=start.value-.02||next.extreme>start.extreme||
       next.ink.collisions>start.ink.collisions||next.ink.hidden>start.ink.hidden)return;
    const cost=next.value+.002*change;
    if(best&&best.cost<=cost+1e-5)return;
    // Verify the result with the original wedges, their endpoint order,
    // isotopes and E/Z bonds. Never copy RDKit stereo flags into the drawing.
    if(verify(view,ids)!==identity)return;
    const move=place?.(view);
    if(place&&(!move||Math.hypot(move.x,move.y)>.0001))return;
    const changes=points.flatMap((p,i)=>!pins.has(i)&&distance(input[i],p)>1e-6?[{id:p.id,x:p.x,y:p.y}]:[]);
    if(changes.length)best={changes,cost,move};
  };
  if(branch)test(indices.map(id=>branch.atoms.get(id)));
  // Preserve purposeful projections and noncovalent coordination layouts.
  // Bridge fitting can still move a complete, rigid branch.
  if(edges.every(b=>b.order!==9&&!b.ends)&&input.every(a=>!a.label&&!a.rad)){
    const pairs=new Set(bonds.map(b=>Math.min(b.a,b.b)+':'+Math.max(b.a,b.b)));
    for(const candidate of relayoutCandidates(molblock)){
      if(candidate.unsanitized)continue;
      const layout=parseMolfile(candidate.molblock),ref=layout.atoms;
      if(ref.length!==input.length||layout.bonds.length!==bonds.length||
         layout.bonds.some(b=>!pairs.has(Math.min(b.a,b.b)+':'+Math.max(b.a,b.b))))continue;
      const scale=bl/median(layout.bonds.map(b=>distance(ref[b.a],ref[b.b])));
      if(!Number.isFinite(scale))continue;
      for(const flip of [1,-1]){
        const fitted=align(input,ref,blocks,scale,flip);
        test(fitted);
        if(relax(fitted,pins,adj,bonds,ref,scale,bl))test(fitted);
      }
    }
  }
  return best||{changes:[]};
}
