// A document may contain arrows, captions and neighbouring structures.
// A scratch SMILES import uses the same coordinate engine without placement.
import {analyze} from './chem.js';
import {planFixed} from './branch-edit.js';
import {tr} from './locale-core.js';
import {docToMolfile} from './io.js';
import { cleanCoordinates } from './cleanup-core.js';
import { cleanupPlacement } from './cleanup-placement.js';
import { objectsOn } from './cleanup-objects.js';
import { chairAnchors } from './ring-directions.js';

export { cleanupGroups } from './cleanup-core.js';

// A clean fused conjugated core is often an intentionally drawn orientation.
// Accept only regular, readable 5/6-membered rings on the current bond scale.
// Keep conjugated terminal heteroatom double bonds with an imide skeleton.
export function fittedCore(doc,ids){
  if(ids.length<11||ids.length>320)return [];
  const set=new Set(ids),bl=doc.styleOf(doc.atoms.get(ids[0])).bondLength;
  if(ids.some(i=>doc.atoms.get(i).tilt))return [];
  const rings=analyze(doc).rings.list.filter(r=>r.atoms.every(i=>set.has(i)));
  const edges=doc.bondsWithin(set);
  if(rings.length<2||edges.some(b=>b.order===9||b.ends))return [];
  const sp2=new Set(edges.filter(b=>b.order===2).flatMap(b=>[b.a,b.b]));
  const good=rings.filter(r=>{
    if(![5,6].includes(r.size)||r.atoms.filter(i=>sp2.has(i)).length<r.size-1)return false;
    const radius=bl/(2*Math.sin(Math.PI/r.size));
    const p=r.atoms.map(id=>doc.atoms.get(id));
    const x=p.reduce((s,a)=>s+a.x,0)/p.length,y=p.reduce((s,a)=>s+a.y,0)/p.length;
    return p.every(a=>Math.abs(Math.hypot(a.x-x,a.y-y)/radius-1)<.1)&&
      r.bonds.every(i=>{
        const b=doc.bonds.get(i),a=doc.atoms.get(b.a),c=doc.atoms.get(b.b);
        return Math.abs(Math.hypot(a.x-c.x,a.y-c.y)/bl-1)<.08;
      });
  });
  if(good.length<2)return [];
  const systems=[];
  for(const r of good){
    const group=new Set(r.atoms);
    for(let j=systems.length-1;j>=0;j--)if(r.atoms.filter(i=>systems[j].has(i)).length>=2){
      for(const id of systems[j])group.add(id);
      systems.splice(j,1);
    }
    systems.push(group);
  }
  const core=systems.sort((a,b)=>b.size-a.size)[0];
  if(systems[1]?.size===core.size||core.size<9||[...core].some(i=>!['C','N','O','S','B','P'].includes(doc.atoms.get(i).el))||rings.some(r=>r.atoms.some(i=>core.has(i))&&!r.atoms.every(i=>core.has(i))))return [];
  for(const i of [...core])for(const {atom,bond} of doc.neighbors(i))
    if(bond.order===2&&doc.degree(atom.id)===1)core.add(atom.id);
  if(core.size===ids.length)return [];
  for(const i of core)for(const j of core)if(i<j){
    const a=doc.atoms.get(i),b=doc.atoms.get(j);
    if(Math.hypot(a.x-b.x,a.y-b.y)<bl*.71)return [];
  }
  return [...core];
}

// A placed chair is a deliberate drawing projection. Preserve it on
// smart cleanup just like a fitted fused core, without changing the
// document's explicit pins or overriding a local cleanup request.
function placedChairs(doc,ids){
  if(ids.length<6||ids.length>320||ids.some(i=>doc.atoms.get(i).tilt))return [];
  const {rings}=analyze(doc);
  const indices=new Set(ids.flatMap(id=>rings.byAtom.get(id)||[]));
  return [...indices].flatMap(i=>chairAnchors(doc,rings.list[i]));
}

// Only re-fit a retained core when a side chain shows a concrete defect.
// Rotating an already clean branch a second time breaks idempotence.
function distortedArms(doc,ids,anchors){
  const bl=doc.styleOf(doc.atoms.get(ids[0])).bondLength;
  const arms=ids.filter(i=>!anchors.has(i));
  for(const id of arms){
    const a=doc.atoms.get(id);
    for(const j of ids)if(id!==j){
      const b=doc.atoms.get(j),r=Math.hypot(a.x-b.x,a.y-b.y)/bl;
      if(r<.68||Math.abs(r-1)>.14&&doc.bondBetween(id,j))return true;
    }
    const near=doc.neighbors(id);
    if(near.length===2&&a.el==='C'&&near.every(n=>n.bond.order===1)){
      const angles=near.map(n=>Math.atan2(n.atom.y-a.y,n.atom.x-a.x));
      const angle=Math.acos(Math.cos(angles[0]-angles[1]));
      if(angle<1.47||angle>2.68)return true;
    }
  }
  return false;
}
export function cleanDocument(doc,fragments,{only=null,smart=true}={}){
  const pins=new Set([...(doc.editRules?.pins||[]),...(doc.editRules?.locks?.atoms||[])]);
  const groups=[],fixed=[];
  for(const ids of fragments){
    const anchors=ids.filter(i=>pins.has(i)||only&&!only.has(i));
    const auto=smart&&!only&&!anchors.length;
    const chairs=auto?placedChairs(doc,ids):[];
    const core=auto?fittedCore(doc,ids):[];
    const keep=chairs.length?[...new Set([...core,...chairs])]:core;
    if(anchors.length||keep.length)fixed.push({ids,anchors:anchors.length?anchors:keep,implicit:!anchors.length,chair:!!chairs.length});
    else groups.push(ids);
  }
  const regular=groups;
  const follow=regular.length&&objectsOn(doc,regular.flat());
  const result=regular.length?cleanCoordinates(doc,regular,docToMolfile,cleanupPlacement,{separate:!!only||!!fixed.length||!!pins.size}):
    {changed:0,unchanged:0,single:0,failed:[],methods:[]};
  if(result.changed){
    follow();
    if(smart&&!only)for(const ids of regular){
      const anchors=fittedCore(doc,ids);
      if(anchors.length)fixed.push({ids,anchors,implicit:true,polish:true});
    }
  }
  for(const {ids,anchors,implicit,polish,chair} of fixed){
    if(polish&&!distortedArms(doc,ids,new Set(anchors)))continue;
    if(anchors.length===ids.length){result.unchanged++;continue;}
    if(implicit&&!distortedArms(doc,ids,new Set(anchors))){result.unchanged++;continue;}
    const plan=planFixed(doc,anchors);
    if(polish&&!plan?.changes.length)continue;
    if(!plan){
      if(implicit)result.unchanged++;
      else result.failed.push({ids,reason:tr('无法核对立体化学，未调整结构。')});
      continue;
    }
    if(!plan.changes.length){result.unchanged++;continue;}
    const move=objectsOn(doc,plan.changes.map(p=>p.id));
    for(const p of plan.changes)Object.assign(doc.atoms.get(p.id),{x:p.x,y:p.y});
    doc.touchGeometry();plan.move?.apply();move();
    if(polish)continue;
    result.methods.push(chair?'Chair projection':implicit?'Fused core':'Pinned');
    result.changed++;
  }
  return result;
}
