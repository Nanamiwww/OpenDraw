import {tr} from './locale-core.js';
import {mirrorWedge} from './cdx-details.js';
import {stereoFingerprint,cutSide} from './branch-edit.js';
import {objectsOn} from './cleanup-objects.js';
import {reflowTransformedNames} from './name-layout.js';
import {buildScene} from './render.js';
import {graphicAtoms} from './graphics.js';
import {v,DEG} from './util.js';
import {analyze} from './chem.js';
import {depictionQuality} from './depiction.js';
import {chainPoints} from './layout.js';
const blocked=()=>{throw Error(tr('无法保持原结构，请检查原子价态或立体键'));};
const conflict=()=>{throw Error(tr('调整会造成重叠或改变立体化学，已恢复原位。'));};
const plain=b=>b?.order===1&&!b.stereo&&!b.ends;
// Any loss or inversion of an existing stereodescriptor during a graph
// edit needs a manual decision. Map RDKit indices back to stable atom IDs.
function configurations(raw,ids){
  const {atomsCIP,bondsCIP}=JSON.parse(raw);
  return JSON.stringify([...atomsCIP.map(([i,c])=>[ids[i],c]),
    ...bondsCIP.map(([i,j,c])=>[Math.min(ids[i],ids[j]),Math.max(ids[i],ids[j]),c])].sort());
}
const vector=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const graphCost=(d,ids)=>{
  const by=new Map(ids.map((id,i)=>[id,i]));
  return depictionQuality({atoms:ids.map(i=>d.atoms.get(i)),bonds:d.bondsWithin(new Set(ids))
    .map(b=>({a:by.get(b.a),b:by.get(b.b),order:b.order}))});
};
function safeGroup(doc,ids,changing=false){
  if(!ids.length||ids.length>500||ids.some(id=>doc.atoms.get(id).tilt))blocked();
  const set=new Set(ids);
  if(changing){
    if(doc.repeatUnits.some(r=>r.atoms.some(i=>set.has(i)))||
      [...doc.arrows.values()].some(r=>r.rxn?.some(side=>side.some(([id])=>set.has(id)))))blocked();
    if([...doc.graphics.values()].some(g=>graphicAtoms(g)?.some(i=>set.has(i))))blocked();
  }
  if(!stereoFingerprint(doc,ids))blocked();
}
export function transformAtom(doc,id,mode,degrees){
  const ids=doc.fragmentOf(id),point=doc.atoms.get(id),set=new Set(ids);
  safeGroup(doc,ids);
  if(!['h','v','rotate'].includes(mode)||mode==='rotate'&&(!Number.isFinite(degrees)||Math.abs(degrees)>360))blocked();
  const identity=stereoFingerprint(doc,ids),follow=objectsOn(doc,ids);
  for(const i of ids){
    if(i===id)continue;
    const a=doc.atoms.get(i);
    if(mode==='h')a.x=2*point.x-a.x;
    else if(mode==='v')a.y=2*point.y-a.y;
    else {const p=v.rotAround(a,point,degrees*DEG);a.x=p.x;a.y=p.y;}
  }
  if(mode!=='rotate')for(const b of doc.bondsWithin(set)){
    mirrorWedge(b);
    if(['left','right'].includes(b.dbl))b.dbl=b.dbl==='left'?'right':'left';
  }
  doc.touch();follow();reflowTransformedNames(doc,buildScene(doc),set);
  if(stereoFingerprint(doc,ids)!==identity)conflict();
  return ids;
}

// Orient both terminal subgraphs into the vacated attachment vectors.
// Cuts at two positions change connectivity. Two arms on one centre are
// a depiction edit and must preserve the mapped configuration exactly.
export function exchangeBranches(doc,keys){
  const fail=()=>{throw Error(tr('请选择同一骨架上的两条取代基单键。'));};
  const [b,c]=keys.map(i=>doc.bonds.get(i));
  if(keys.length!==2||!plain(b)||!plain(c)||b===c)fail();
  const ids=doc.fragmentOf(b.a);
  if(!ids.includes(c.a))fail();
  const get=(b,c)=>[cutSide(doc,b,b.a),cutSide(doc,b,b.b)].find(s=>s&&!s.atoms.includes(c.a)&&!s.atoms.includes(c.b));
  const p=get(b,c),q=get(c,b);
  if(!p||!q)fail();
  const positional=p.pivot===q.pivot;
  safeGroup(doc,ids,!positional);
  const identity=stereoFingerprint(doc,ids),prior=graphCost(doc,ids);
  const atom=i=>doc.atoms.get(i);
  if(!positional&&[p.pivot,q.pivot,p.start,q.start].some(i=>atom(i).mdlRelative||
    doc.neighbors(i).some(n=>n.bond.stereo||n.bond.order===9)))blocked();
  const follow=objectsOn(doc,[...p.atoms,...q.atoms]);
  const poses=[p,q].map(k=>({...k,angle:vector(atom(k.pivot),atom(k.start)),at:{...atom(k.start)}}));
  for(const [j,s] of poses.entries()){
    const dest=poses[1-j];
    for(const id of s.atoms){
      const a=atom(id),pt=v.rotAround(a,s.at,dest.angle-s.angle);
      a.x=pt.x+dest.at.x-s.at.x;a.y=pt.y+dest.at.y-s.at.y;
    }
    if(!positional){
      const edge=doc.bonds.get(s.bond);
      edge[edge.a===s.pivot?'a':'b']=dest.pivot;
    }
  }
  doc.touch();follow();
  const after=stereoFingerprint(doc,ids);
  if(!after||(positional?after!==identity:configurations(identity,ids)!==configurations(after,ids))||graphCost(doc,ids)>Math.max(prior+1,8))conflict();
  if(!positional&&ids.some(i=>analyze(doc).info.get(i)?.err))blocked();
  reflowTransformedNames(doc,buildScene(doc),new Set(ids));
  return ids;
}

// Stop at the first heteroatom, substitution, unsaturation, explicit
// hydrogen count or decorated bond. The fixed junction is not counted.
export function terminalArm(doc,id){
  const fail=()=>{throw Error(tr('请选择直链烷基的末端碳原子。'));};
  if(!doc.atoms.has(id)||doc.degree(id)!==1)fail();
  const ids=[];
  let here=id,prior=null;
  for(;;){
    const a=doc.atoms.get(here),edges=doc.neighbors(here),path=edges.filter(n=>n.atom.id!==prior);
    if(a.el!=='C'||a.charge||a.iso||a.rad||a.label||a.hc!=null||a.tilt||a.cshow||path.length!==1||
      !edges.every(n=>plain(n.bond)))break;
    ids.unshift(here);prior=here;here=path[0].atom.id;
    if(ids.length>200)fail();
  }
  if(!ids.length)fail();
  return {ids,pivot:here};
}
export function resizeArm(doc,id,count){
  const {ids,pivot}=terminalArm(doc,id);
  if(!Number.isSafeInteger(count)||count<1||count>200)throw Error(tr('碳数范围为 1–200。'));
  const all=doc.fragmentOf(id);
  if(count===ids.length)return all;
  safeGroup(doc,all,true);
  const prior=graphCost(doc,all),stereo=configurations(stereoFingerprint(doc,all),all);
  if(count<ids.length){
    for(const i of ids.slice(count).reverse())doc.removeAtom(i);
  }else{
    const a=doc.atoms.get(id),b=doc.neighbors(id)[0].atom;
    const base=vector(b,a),bl=doc.styleOf(a).bondLength;
    const c=doc.neighbors(b.id).find(n=>n.atom.id!==id)?.atom;
    const turn=c?Math.sign(Math.sin(vector(c,b)-base))||1:1;
    const choices=[turn,-turn].map(sign=>{
      const pts=chainPoints(a,base+sign*30*DEG,count-ids.length,bl,sign);
      let cost=sign===turn?0:3;
      for(const p of pts)for(const q of doc.atoms.values()){
        if(q.id===id)continue;
        const d=Math.hypot(q.x-p.x,q.y-p.y)/bl;
        if(d<1.1)cost+=80*(1.1-d)**2;
      }
      return {pts,cost};
    }).sort((a,b)=>a.cost-b.cost);
    if(choices[0].cost>8)conflict();
    let last=id;
    for(const p of choices[0].pts){
      const extras={};
      for(const k of ['sid','grp','rec','color'])if(a[k]!=null)extras[k]=a[k];
      const tail=doc.addAtom(p.x,p.y,extras);
      doc.addBond(last,tail.id,a.sid?{sid:a.sid}:{});last=tail.id;
    }
  }
  doc.touch();
  const result=doc.fragmentOf(pivot);
  const after=stereoFingerprint(doc,result);
  if(!after||configurations(after,result)!==stereo||graphCost(doc,result)>Math.max(prior+1,8))conflict();
  return result;
}
