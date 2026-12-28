// A cut is valid only for a plain bridge. No index renumbering, mirror,
// valence change, or stereobond rewrite is allowed in a coordinate edit.
import { tr } from './locale-core.js';
import { docToMolfile } from './io.js';
import { mappedDepictionIdentity } from './rdkit.js';
import { objectsOn } from './cleanup-objects.js';
import { graphicAtoms } from './graphics.js';
import { fixedLayout } from './fixed-layout.js';

export function cutSide(doc,b,pivot){
  if(!b||b.order!==1||b.stereo||b.ends||![b.a,b.b].includes(pivot))return null;
  const start=pivot===b.a?b.b:b.a, seen=new Set([start]),stack=[start];
  while(stack.length){
    const id=stack.pop();
    for(const n of doc.bondIdsOf(id)){
      if(n===b.id)continue;
      const edge=doc.bonds.get(n),other=edge.a===id?edge.b:edge.a;
      if(other===pivot)return null;
      if(!seen.has(other)){seen.add(other);stack.push(other);}
    }
  }
  return {pivot,start,atoms:[...seen],bond:b.id};
}

export function sideOptions(doc,b){
  const a=cutSide(doc,b,b.a);
  if(!a)return [];
  return [a,cutSide(doc,b,b.b)].sort((x,y)=>x.atoms.length-y.atoms.length);
}

export function stereoFingerprint(doc,ids){
  try{
    if(ids.some(i=>doc.atoms.get(i)?.tilt))return null;
    const {molblock}=docToMolfile(doc,ids,{expand:false,geometryInRecord:true,tell:true});
    return mappedDepictionIdentity(molblock)||null;
  }catch{return null;}
}

function forbidden(doc,ids){
  // A partial group or tilted projection must never be torn apart.
  const set=new Set(ids),groups=new Set(ids.map(id=>doc.atoms.get(id).grp).filter(Boolean));
  if(ids.some(id=>doc.atoms.get(id).tilt))return true;
  if(groups.size)for(const kind of ['atoms','arrows','texts','graphics'])
    for(const o of doc[kind].values())if(groups.has(o.grp)&&!set.has(o.id))return true;
  for(const g of doc.graphics.values()){
    const atoms=graphicAtoms(g)||[];
    if(atoms.some(id=>set.has(id))&&!atoms.every(id=>set.has(id)))return true;
  }
  return false;
}

export function armBranch(ed,side){
  const {doc,app}=ed;
  if(!side||ed.drag||app.history.pending||forbidden(doc,side.atoms))return app.ui.toast(tr('请先取消编组或还原透视。'),'info');
  const all=doc.fragmentOf(side.pivot);
  const identity=stereoFingerprint(doc,all);
  if(!identity)return app.ui.toast(tr('无法核对立体化学，未调整结构。'),'info');
  ed.setTool(app.selectTool());
  ed.clearSelection(false);
  side.atoms.forEach(id=>ed.sel.atoms.add(id));
  for(const b of doc.bondsWithin(ed.sel.atoms))ed.sel.bonds.add(b.id);
  ed.selectionChanged();
  ed.branch={...side,doc,all,identity,version:doc.version};
  ed.requestRender();ed.svg.focus({preventScroll:true});
  app.ui.toast(tr('拖动旋转手柄调整支链。按住 Alt 可自由旋转。'),'info');
}
export function activeBranch(ed){
  const b=ed.branch;
  if(!b||b.doc!==ed.doc||b.version!==ed.doc.version&&ed.drag?.branch!==b||
    b.atoms.length!==ed.sel.atoms.size||b.atoms.some(id=>!ed.sel.atoms.has(id)))return null;
  return b;
}
export function branchGuard(ed,b){
  if(!b)return true;
  const {doc}=ed;
  if(stereoFingerprint(doc,b.all)!==b.identity)return false;
  const moving=new Set(b.atoms),bl=doc.style.bondLength;
  for(const id of b.atoms){
    const p=doc.atoms.get(id);
    for(const j of b.all)if(!moving.has(j)){
      const q=doc.atoms.get(j);
      if(Math.hypot(p.x-q.x,p.y-q.y)<.28*bl)return false;
    }
  }
  b.version=doc.version;
  return true;
}
export function rejectBranch(ed){
  ed.branch=null;
  ed.history.cancel(true);
  ed.requestRender();
  ed.app.ui.toast(tr('调整会造成重叠或改变立体化学，已恢复原位。'),'info');
}

const angle=(p,q)=>Math.atan2(q.y-p.y,q.x-p.x);
const length=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y);
const rad=Math.PI/180;
const gap=a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
function fitBranch(doc,side,all){
  const p=doc.atoms.get(side.pivot),a=doc.atoms.get(side.start);
  const bl=doc.styleOf(a).bondLength,initial=angle(p,a);
  const fixed=doc.neighbors(p.id).filter(n=>n.atom.id!==a.id);
  const turns=fixed.map(n=>angle(p,n.atom));
  const target=fixed.some(n=>n.bond.order===3)?180*rad:fixed.length>=3?90*rad:120*rad;
  const inner=side.atoms.map(id=>doc.atoms.get(id)),moving=new Set(side.atoms);
  const other=all.filter(id=>!moving.has(id)&&id!==p.id).map(id=>doc.atoms.get(id));
  const candidates=[initial];
  for(const f of turns)candidates.push(f+target,f-target);
  for(let i=0;i<12;i++)candidates.push(i*30*rad);
  const measure=(dir,len)=>{
    const s=Math.sin(dir-initial),c=Math.cos(dir-initial);
    const x=p.x+len*Math.cos(dir),y=p.y+len*Math.sin(dir);
    const pts=inner.map(q=>({x:x+c*(q.x-a.x)-s*(q.y-a.y),y:y+s*(q.x-a.x)+c*(q.y-a.y)}));
    let score=gap(dir-initial)*.08 + Math.abs(len/bl-1)*4;
    for(const f of turns){
      const d=gap(dir-f);
      score+=(d-target)**2*5+Math.max(0,70*rad-d)**2*60;
    }
    for(const q of pts)for(const t of other){
      const d=length(q,t)/bl;
      if(d<1.25)score+=Math.max(0,1.25-d)**2*55;
    }
    return {pts,score};
  };
  let best=measure(initial,length(p,a)),change=false;
  for(const dir of candidates){
    const test=measure(dir,bl);
    if(test.score<best.score-1e-5){best=test;change=true;}
  }
  if(change)inner.forEach((q,i)=>Object.assign(q,best.pts[i]));
  return change;
}

// Try rigid branch rotation first. Ring segments and linkers can also
// be fitted to two or more independently selected anchor atoms.
export function planFixed(doc,locked){
  const fixed=new Set(locked);
  if(!fixed.size||!doc.atoms.has(fixed.values().next().value))return null;
  const ids=doc.fragmentOf(fixed.values().next().value);
  if(ids.length>320||ids.length===fixed.size||[...fixed].some(id=>!ids.includes(id)))return null;
  const identity=stereoFingerprint(doc,ids);
  if(!identity||forbidden(doc,ids))return null;
  const copy=doc.clone(),queue=[...fixed],visited=new Set(queue),targets=[];
  for(let i=0;i<queue.length;i++){
    const id=queue[i];
    for(const n of copy.neighbors(id)){
      if(visited.has(n.atom.id))continue;
      visited.add(n.atom.id);queue.push(n.atom.id);
      const side=cutSide(copy,n.bond,id);
      if(side&&!side.atoms.some(j=>fixed.has(j))&&!forbidden(copy,side.atoms))targets.push(side);
    }
  }
  let changed=false;
  for(const side of targets)if(fitBranch(copy,side,ids))changed=true;
  if(changed)copy.touchGeometry();
  try{return fixedLayout(doc,ids,fixed,changed?copy:null,identity,stereoFingerprint);}
  catch{return null;}
}

export function planLocalCleanup(doc,locked){
  return planFixed(doc,locked)?.changes??null;
}

export function cleanBranches(app,fixed){
  const {doc,editor:ed}=app;
  if(app.history.pending||ed.drag)return;
  const chosen=[...fixed],group=chosen.length?doc.fragmentOf(chosen[0]):[];
  if(!chosen.length||group.length<=chosen.length||chosen.some(id=>!group.includes(id)))
    return app.ui.toast(tr('请在同一个结构中选取部分原子。'),'info');
  if(forbidden(doc,group))return app.ui.toast(tr('请先取消编组或还原透视。'),'info');
  const plan=planFixed(doc,[...new Set([...fixed,...(doc.editRules?.pins||[]).filter(i=>group.includes(i)),...(doc.editRules?.locks?.atoms||[]).filter(i=>group.includes(i))])]);
  if(!plan)return app.ui.toast(tr('无法核对立体化学，未调整结构。'),'info');
  const {changes,move}=plan;
  if(!changes.length)return app.ui.toast(tr('无法在固定选区的同时改善布局。'),'info');
  app.history.run(()=>{
    const follow=objectsOn(doc,changes.map(p=>p.id));
    for(const {id,x,y} of changes)Object.assign(doc.atoms.get(id),{x,y});
    doc.touchGeometry();move?.apply();follow();
  });
  ed.requestRender();app.ui.refresh();
}
