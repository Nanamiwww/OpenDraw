// Mouse and keyboard both build the same transient path. Only the
// release creates atoms, bonds and a single history entry.
import {DEG, v, snapAngle, normAngle} from './util.js';
import {chainFirstSign, chainCount, chainPoints, MERGE_TOL} from './layout.js';
import {hitCandidates} from './hit-index.js';
import {canExtend,bondAngle,placementAngles,obstructingLabel,alkyneAxis,alongAxis,bondAtTip,atomOnSegment,crossesInk} from './bond-placement.js';
import {linkedLabel} from './template-ink.js';
import {Doc} from './model.js';
import {buildScene} from './render.js';

// A repeated length belongs to this tab's committed history. Do not store
// it in the chemical document or turn a cancelled gesture into a preset.
// Undo/redo replace the document, but retain that history and its marks.
const lengths = new WeakMap();

export function rememberChain(history,{added}) {
  if(!Number.isInteger(added)||added<1||added>200)return;
  const mark=history.lastMark();
  if(mark==null)return;
  const retained=new Set(history.marks);
  const counts=lengths.get(history)??new Map();
  for(const key of counts.keys())if(!retained.has(key))counts.delete(key);
  counts.set(mark,String(added));
  lengths.set(history,counts);
}

export function chainLength(history) {
  const counts=lengths.get(history);
  if(counts)for(let i=history.marks.length-1;i>=0;i--){
    const n=counts.get(history.marks[i]);
    if(n)return n;
  }
  return '';
}

// Alt-click repeats the *number of new carbons*, never a target atom.
// A real drag immediately returns Alt to free-angle drawing. Explicit
// numeric input always takes priority over this transient shortcut.
export function recallChain(history,d,e) {
  if(d.digits&&!d.recalled)return false;
  const count=!d.moved&&!d.snake&&e.altKey&&!e.ctrlKey&&!e.metaKey&&chainLength(history);
  if(count||d.recalled){
    d.digits=count||'';
    d.recalled=!!count;
  }
  return !!count;
}

const advance=(p,a,r)=>({x:p.x+r*Math.cos(a),y:p.y+r*Math.sin(a)});
const direction=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const offset=30*DEG, run=Math.cos(offset), rise=Math.sin(offset);
const span=(n)=>Math.hypot(n*run,(n%2)*rise);

function walk(start,p,bl,d,incoming,linear) {
  const path=d.path??=[{x:start.x,y:start.y}];
  // A retraced gesture removes vertices instead of doubling the chain.
  for (let i=path.length-2;i>=0;i--) {
    if (v.dist(path[i],p)<bl*.45) {
      path.length=i+1;
      return path.slice(1);
    }
  }
  // More than one vertex may be needed if the pointer moved quickly, or
  // the last sample was delivered together with the release event.
  while (path.length<=200) {
    const end=path.at(-1), distance=v.dist(end,p);
    if (distance<bl*.58) break;
    const prev=path.length>1 ? direction(path.at(-2),end) : incoming;
    const toward=direction(end,p);
    const choices=prev==null ? [snapAngle(toward,15)] :
      linear && path.length===1 ? [prev] : [prev-Math.PI/3,prev+Math.PI/3];
    const options=choices.map(a=>advance(end,a,bl)).sort((a,b)=>v.dist(a,p)-v.dist(b,p));
    const q=options.find(q=>v.dist(q,p)<distance-bl*.08 &&
      !path.some(r=>v.dist(q,r)<bl*.5));
    if (!q) break;
    path.push(q);
  }
  return path.slice(1);
}

// A number counts new carbons, including the first atom on bare paper.
// The pending digits own no undo step and never dispatch atom hotkeys.
export function chainNumber(d,e) {
  if(d?.kind!=='chain'||d.snake||e.type!=='keydown'||e.ctrlKey||e.metaKey||
      e.altKey||e.isComposing||e.keyCode===229)return false;
  if(e.key==='Backspace')d.digits=d.digits?.slice(0,-1)||'';
  else {
    const digit=/^[0-9]$/.test(e.key) ? e.key : /^Digit[0-9]$/.test(e.code) ? e.code.at(-1) : null;
    if(digit==null)return false;
    // A fourth digit is unconditionally out of range. Do not truncate
    // e.g. 201 to 20, or leave a valid preview on an invalid request.
    if(!e.repeat)d.digits=((d.digits||'')+digit).replace(/^0+(?=\d)/,'').slice(0,4);
  }
  return true;
}

function endAtom(doc,index,p,bl,scale,from,hidden) {
  // A long label may overlap multiple chains. Require a deliberate hit
  // near one anchor, independent of label width or chemical contents.
  const radius=Math.min(bl*.33,14/scale);
  let target=null;
  for(const a of index?.at(p,radius)??doc.atoms.values()) {
    if(a.id===from||hidden?.includes(a.id)||v.dist(p,a)>=radius)continue;
    if(target)return null;
    target=a;
  }
  return target;
}

// For an odd number of bonds the last vertex is half a bond off the
// chain axis. Rotate about the start to fit both fixed atoms exactly,
// allowing slight uniform scaling instead of kinking the last bond.
function bridge(start,end,bl,n,sign) {
  if(n<1||n>201)return null;
  const size=v.dist(start,end)/span(n);
  // The step count changes discontinuously only for very short chains.
  // Keep the first three transition ranges continuous.
  const limit=n===1 ? .33 : n===2 ? .25 : n===3 ? .22 : .16;
  if(Math.abs(size/bl-1)>limit)return null;
  const axis=direction(start,end)-Math.atan2((n%2)*sign*rise,n*run);
  return chainPoints(start,axis,n,size,sign);
}

// Holding Ctrl partway through a drag keeps the actual preview, including
// a flipped or rotated zigzag. Ignore uncommitted targets and blocked
// routes. Wheel/keyboard refreshes use synthetic positions, not pen input.
function continueChain(d,startP,p,e) {
  if(d.snake||!d.moved)return;
  const prev=d.chain,last=d.straightPointer;
  d.straightPointer=p;
  if(!(e.ctrlKey||e.metaKey)||e.altKey||d.digits||
      (e.type!=='pointermove'&&e.type!=='pointerup'))return;
  // A snapped chain tip can be a full bond away from the pointer.
  // Pressing Ctrl then releasing in place must not add a hidden turn.
  if(last&&(v.dist(p,last)<1e-6||!prev||prev.blocked||prev.targets.length))return;
  d.path=[{x:startP.x,y:startP.y},...(last?prev.pts:[])];
  d.snake=true;
}

export function planChain(ed,d,p,e) {
  const doc=ed.doc, from=d.from, startP=from!=null ? doc.atoms.get(from) : d.start;
  const bl=ed.bondLengthFor(from), nb=from!=null && doc.degree(from)===1 ? doc.neighbors(from)[0] : null;
  const incoming=nb ? direction(nb.atom,startP) : null;
  continueChain(d,startP,p,e);
  const startAxis=e.altKey&&d.moved?null:alkyneAxis(doc,from);
  const linear=startAxis!=null;
  const grid=hitCandidates(ed),index=grid?.atoms,hidden=ed.history.hidden?.atoms;
  const targets=[],empty=from==null?1:0,count=d.digits?Number(d.digits):null;
  if(count!=null&&(count<1||count>200))
    return {startP,pts:[],targets,blocked:'count',at:p};
  let target=d.moved?endAtom(doc,index,p,bl,ed.zpx,from,hidden):null;
  const endAxis=e.altKey||!target?null:alkyneAxis(doc,target.id);
  const aligned=points=>alongAxis(startAxis,startP,points.length===1&&target?target:points[0]) &&
    alongAxis(endAxis,target,points.at(-2)??startP);
  let pts,missed;
  if(d.snake&&d.moved) {
    pts=walk(startP,p,bl,d,e.altKey&&alkyneAxis(doc,from)!=null?null:incoming,linear);
    if(target&&(!pts.length||v.dist(pts.at(-1),target)>bl*MERGE_TOL)) {
      missed=target;
      target=null;
    }
  } else {
    const dir=d.moved ? direction(startP,p) : 0;
    const length=target?v.dist(startP,target):v.dist(startP,p);
    const n=count!=null ? count-empty : d.moved ? chainCount(length,bl) : 3;
    let axis=e.altKey ? dir : snapAngle(dir,15);
    let sign=chainFirstSign(doc,from,axis);
    const choices=from!=null&&(!d.moved||!target&&!e.altKey&&!linear&&doc.degree(from))
      ? placementAngles(doc,from) : null;
    if(linear)sign=normAngle(axis-incoming)>=0 ? -1 : 1;
    // A branch drawn from the upper or lower side of an aromatic ring
    // should start on the same radial line. Pick its other zigzag phase
    // only near a valid direction. Shift deliberately reverses the phase.
    if(d.moved&&choices&&doc.degree(from)>1){
      for(const t of choices){
        const delta=normAngle(dir-t);
        if(Math.abs(Math.abs(delta)-offset)<=6*DEG){sign=delta<0?1:-1;break;}
      }
    }
    if(e.shiftKey)sign=-sign;
    if(!d.moved&&from!=null) {
      const first=choices[e.shiftKey?1:0]??choices[0];
      // Keep every second bond parallel to the incoming zigzag, even
      // when it was rotated or the user is extending it to the left.
      if(incoming!=null&&!linear) {
        sign=normAngle(first-incoming)>0?1:-1;
      }
      axis=first-sign*offset;
    } else if(linear) {
      axis=incoming-sign*offset;
    } else if(n===1&&(from!=null||count!=null)) {
      axis=(e.altKey?dir:bondAngle(doc,from,dir,1))-sign*offset;
    } else if(choices) {
      // Respect a non-grid attachment angle on a rotated chain or ring.
      const first=dir+sign*offset;
      for(const t of choices) {
        if(Math.abs(normAngle(t-first))<=6*DEG) {axis=t-sign*offset;break;}
      }
    }
    if(target) {
      const bonds=count==null?n:n+1;
      pts=bridge(startP,target,bl,bonds,sign);
      // An approach from the other end may need the opposite zigzag.
      // Shift explicitly requests one side, so never silently reverse it.
      if(pts&&!aligned(pts)&&!e.shiftKey&&bonds>1)
        pts=bridge(startP,target,bl,bonds,-sign);
      if(!pts) {
        missed=target;
        target=null;
      }
    }
    pts??=chainPoints(startP,axis,n,bl,sign);
  }

  if(target) {
    targets[pts.length-1]=target.id;
    pts[pts.length-1]={x:target.x,y:target.y};
  }
  const plan={pts,startP,targets,added:pts.length+empty-(target?1:0)};
  if(missed)return {...plan,blocked:'end',at:missed};
  if(from==null&&bondAtTip(doc,grid?.bonds,startP,bl,ed.history.hidden))
    return {...plan,blocked:'occupied',at:startP};
  if(!pts.length)return plan;
  if(!aligned(pts))return {...plan,blocked:'end',at:target??startP};
  const filled=from!=null&&!canExtend(doc,from) ? startP :
    target&&!canExtend(doc,target.id) ? target : null;
  if(filled)return {...plan,blocked:'site',at:filled};
  for(let i=0;i<pts.length;i++){
    const a=i?pts[i-1]:startP,b=pts[i];
    const conflict=atomOnSegment(doc,index,a,b,bl*MERGE_TOL,i?null:from,targets[i],hidden);
    if(conflict)return {...plan,blocked:'overlap',at:conflict};
    if(targets[i]==null&&bondAtTip(doc,grid?.bonds,b,bl,ed.history.hidden))
      return {...plan,blocked:'occupied',at:b};
    const at=obstructingLabel(ed,index,a,b,from,target?.id);
    if(at)return {...plan,blocked:'label',at};
  }
  if(pts.length>1&&ed.scene?.labels?.size&&(from!=null||target)){
    plan.projected=chainLabels(ed,from,plan);
    const at=foldContact(ed,plan,from,target?.id,bl);
    if(at){plan.blocked='label';plan.at=at;}
  }
  return plan;
}

// A returning chain can look cyclic if its free end disappears into H₂N.
// Check only non-incident segments, using the actual projected H count.
// A small gap in drawing units is independent of screen zoom.
function foldContact(ed,{startP,pts,projected},from,to,bl) {
  const last=pts.length-1;
  for(const [id,next,skip] of [[from,pts[0],0],[to,pts[last-1],last]]){
    if(id==null)continue;
    const old=ed.scene.labels.get(id);
    if(!old?.runs?.length||old.hidden)continue;
    const label=projected?.get(id)??linkedLabel(ed,id,next,bl);
    if(!label||label===old||label.hidden)continue;
    for(let i=0;i<=last;i++){
      if(i===skip)continue;
      if(crossesInk(label,i?pts[i-1]:startP,pts[i],bl*.05))return ed.doc.atoms.get(id);
    }
  }
  return null;
}

// Project implicit H only on uncomplicated, visible terminal atoms. Work
// on their immediate neighbourhood so a large drawing does not have to
// be cloned on every mouse move. The source graph stays unchanged.
export function chainLabels(ed,from,plan,order=1) {
  if(plan.projected!==undefined)return plan.projected;
  const doc=ed.doc,{pts,targets,startP,blocked}=plan;
  if((blocked&&blocked!=='end')||!pts.length||doc.settings.showAtomNumbers||doc.repeatUnits?.length)return null;
  const target=targets[pts.length-1], ends=[];
  if(from!=null&&target!=null&&pts.length===1&&doc.bondBetween(from,target))return null;
  for(const [id,next] of [[from,pts[0]],[target,pts.at(-2)??startP]]) {
    if(id==null)continue;
    const a=doc.atoms.get(id),L=ed.scene?.labels?.get(id);
    if(!L||L.hidden||!L.items.length||doc.degree(id)>1||a.label||a.cdElements||
       a.hc!=null||a.rad||a.charge||a.iso||a.tilt||a.map||a.chk||a.rec)continue;
    ends.push([id,next]);
  }
  if(!ends.length)return null;
  const draft=new Doc();
  draft.style=doc.style;
  draft.styles=doc.styles;
  draft.settings={...doc.settings,showStereo:false};
  for(const [id] of ends) {
    draft.atoms.set(id,structuredClone(doc.atoms.get(id)));
    for(const {atom,bond} of doc.neighbors(id)) {
      draft.atoms.set(atom.id,structuredClone(atom));
      draft.bonds.set(bond.id,structuredClone(bond));
    }
  }
  for(const [id,next] of ends) {
    const stub=draft.addAtom(next.x,next.y);
    draft.addBond(id,stub.id,{order});
  }
  const labels=buildScene(draft).labels;
  return new Map(ends.map(([id])=>[id,labels.get(id)]));
}
