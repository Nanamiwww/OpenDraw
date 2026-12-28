// A direction describes an undirected line. Reversing the storage order of
// a bond (including a stereobond) must therefore produce the same drawing.
import {tr} from './locale-core.js';
import {bboxOfPoints, v, DEG} from './util.js';
import {objectsOn} from './cleanup-objects.js';
import {graphicAtoms} from './graphics.js';
import {labelRoom} from './label-places.js';
import {stereoSignature} from './stereo-signature.js';
import {transformTilt} from './perspective.js';
import {reflowTransformedNames} from './name-layout.js';
import {buildScene} from './render.js';
import {Cells} from './hit-index.js';
import {MERGE_TOL} from './layout.js';

const halfTurn=Math.PI;
const nearest=r=>r-halfTurn*Math.floor(r/halfTurn+.5+1e-12);
const angle=(d,[a,b])=>{
  const p=d.atoms.get(a),q=d.atoms.get(b);
  return Math.hypot(q.x-p.x,q.y-p.y)>1e-7 ? Math.atan2(q.y-p.y,q.x-p.x) : NaN;
};
function directions(doc,plan){
  const angles=new Map();
  if(!plan.axis)return angles;
  let geom;
  for(const part of plan.fragments){
    const b=part.count===1&&doc.bondBetween(...part.refs);
    if(!b?.ends){
      angles.set(part,angle(doc,part.refs));
      continue;
    }
    geom??=buildScene(doc).bondGeom;
    const g=geom.get(b.id);
    if(!g?.main||v.dist(g.main.p,g.main.q)<1e-6)conflict();
    angles.set(part,Math.atan2(g.b.y-g.a.y,g.b.x-g.a.x));
  }
  return angles;
}
const centre=points=>{
  const {x1,y1,x2,y2}=bboxOfPoints(points);
  return {x:(x1+x2)/2,y:(y1+y2)/2};
};

// Keep references in pick order. Different structures may share a target
// line, never an implicit pivot that would move them around the sheet.
export function orientationPlan(doc,sel){
  if(sel.arrows.size||sel.graphics.size||!sel.atoms.size&&!sel.bonds.size)return null;
  const fragments=[],byId=new Map();
  const visit=id=>{
    if(byId.has(id))return byId.get(id);
    if(!doc.atoms.has(id))return null;
    const ids=doc.fragmentOf(id),part={ids,refs:[],count:0};
    fragments.push(part);
    for(const i of ids)byId.set(i,part);
    return part;
  };
  for(const id of sel.bonds){
    const b=doc.bonds.get(id),part=b&&visit(b.a);
    if(!part)return null;
    part.count++;
    if(part.count===1)part.refs=[b.a,b.b];
  }
  for(const id of sel.atoms){
    const part=visit(id);
    if(!part)return null;
    if(!part.count)part.refs.push(id);
    else if(!part.refs.includes(id))part.count++;
  }
  for(const id of sel.texts){
    const ids=doc.texts.get(id)?.gen?.atoms;
    if(!ids?.length||ids.some(i=>!byId.has(i)))return null;
  }
  if(fragments.some(p=>p.ids.length<2))return null;
  const axis=fragments.every(p=>p.count<=1&&p.refs.length===2&&Number.isFinite(angle(doc,p.refs)));
  // Reject arbitrary partial selections. A single atom already has a
  // precise, pivot-based command. A branch must never turn its parent.
  if(!axis&&fragments.some(p=>!p.ids.every(i=>sel.atoms.has(i))))return null;
  return {fragments,axis};
}

const stop=msg=>{throw Error(msg);};
const uncertain=()=>stop(tr('无法核对立体化学，未调整结构。'));
const conflict=()=>stop(tr('调整会造成重叠或改变立体化学，已恢复原位。'));
const locked=()=>stop(tr('锁定位置冲突，请调整间距或解除锁定。'));

// Within a rigid component the interatomic distances are unchanged.
// Between components a rotation can otherwise place an atom directly on
// another, making two structures appear joined. Check the actual settled
// positions and ignore any contact already present on the original page.
function guardContacts(doc,moved,turns){
  if(turns.length===1&&moved.size===doc.atoms.size)return ()=>{};
  const before=new Map();
  let reach=0;
  const radius=a=>Math.min(5,doc.styleOf(a).bondLength*MERGE_TOL);
  for(const id of moved.keys()){
    const a=doc.atoms.get(id);
    before.set(id,{x:a.x,y:a.y});
    reach=Math.max(reach,radius(a));
  }
  return ()=>{
    const grid=new Cells(Math.max(1,2*reach));
    const add=a=>grid.add(a,a.x,a.y,a.x,a.y);
    for(const a of doc.atoms.values())if(!moved.has(a.id))add(a);
    for(const {part} of turns){
      const atoms=part.ids.map(i=>doc.atoms.get(i));
      for(const a of atoms){
        const ra=radius(a);
        for(const b of grid.at(a,ra)||[]){
          const limit=Math.min(ra,radius(b));
          if(v.dist(a,b)<limit-1e-7&&v.dist(before.get(a.id),before.get(b.id)||b)>=limit-1e-7)
            stop(tr('旋转后原子会重叠，请先移开相邻结构。'));
        }
      }
      for(const a of atoms)add(a);
    }
  };
}

// A pointer turn is one rigid transform, even if it moves several
// complete fragments around a point outside their bounding box.
export function guardPivotTurn(doc,ids,anchor){
  if(!anchor||!ids.size)return null;
  const moved=new Map([...ids].map(id=>[id,true]));
  const check=guardContacts(doc,moved,[{part:{ids:[...ids]}}]);
  return ()=>{
    if(anchor.atom!=null&&ids.has(anchor.atom)&&v.dist(doc.atoms.get(anchor.atom),anchor)>1e-6)conflict();
    check();
  };
}

function checkGroups(doc,owners){
  const groups=new Map();
  for(const [id,part] of owners){
    const grp=doc.atoms.get(id).grp;
    if(!grp)continue;
    groups.set(grp,part);
  }
  const blocked=()=>stop(tr('请先取消编组。'));
  if(groups.size)for(const kind of ['atoms','arrows','texts','graphics']){
    for(const o of doc[kind].values()){
      const part=groups.get(o.grp);
      if(part&&(kind!=='atoms'||owners.get(o.id)!==part))blocked();
    }
  }
  for(const g of doc.graphics.values()){
    const a=graphicAtoms(g);
    if(a?.some(i=>owners.has(i))&&!a.every(i=>owners.get(i)===owners.get(a[0])))blocked();
  }
}

const priorTurns=new WeakMap();
export function noteTurn(history,angle){
  if(!history || !Number.isFinite(angle)||Math.abs(angle%360)<1e-7)return;
  const mark=history.lastMark?.();
  if(mark!=null)priorTurns.set(history,{angle,mark});
}
export function repeatedAngle(history){
  const prev=priorTurns.get(history);
  return prev&&history.lastMark()===prev.mark ? prev.angle : null;
}

export function rotateDrawing(doc,plan,mode,degrees=0,onTurn){
  if(!plan||!['turn','axis','parallel'].includes(mode)||mode!=='turn'&&!plan.axis||
    mode==='parallel'&&plan.fragments.length<2||!Number.isFinite(degrees)||Math.abs(degrees)>360){
    stop(tr('请输入 −360 到 360 之间的角度。'));
  }
  const pivot=plan.pivot;
  if(pivot&&(!Number.isFinite(pivot.x)||!Number.isFinite(pivot.y)))conflict();
  const initial=directions(doc,plan);
  const goal=mode==='parallel'?initial.get(plan.fragments[0]):degrees*DEG;
  const pins=new Set(doc.editRules?.pins||[]),moved=new Map(),turns=[];
  for(const part of plan.fragments){
    const {ids}=part;
    const delta=mode==='turn'?goal%(2*Math.PI):nearest(goal-initial.get(part));
    if(!Number.isFinite(delta))conflict();
    if(Math.abs(delta)<1e-10)continue;
    const anchors=ids.filter(i=>pins.has(i));
    if(anchors.length>1)locked();
    const atoms=ids.map(i=>doc.atoms.get(i));
    if(pivot&&anchors.length&&v.dist(pivot,doc.atoms.get(anchors[0]))>1e-7)locked();
    const c=pivot|| (anchors.length?{...doc.atoms.get(anchors[0])}:centre(atoms));
    // Retain the bounding-box centre, including for asymmetric substituents.
    const raw=p=>v.rotAround(p,c,delta);
    const off=pivot||anchors.length?{x:0,y:0}:v.sub(c,centre(atoms.map(raw)));
    const pin=pivot?.atom!=null&&ids.includes(pivot.atom)?pivot.atom:anchors[0];
    turns.push({part,pin,c,delta,fn:p=>v.add(raw(p),off)});
    for(const i of ids)moved.set(i,part);
  }
  if(!moved.size)return false;
  checkGroups(doc,moved);
  const checkContacts=guardContacts(doc,moved,turns);
  const set=new Set(moved.keys()),bonds=doc.bondsWithin(set);
  const sensitive=bonds.some(b=>b.order===2||b.stereo==='wedge'||b.stereo==='hashw');
  if(sensitive)for(const i of set)if(doc.degree(i)>16)uncertain();
  const identity=sensitive?stereoSignature(doc,bonds):null;
  const follow=objectsOn(doc,[...set]);
  const rooms=[];
  for(const turn of turns){
    const {part,fn}=turn;
    const isView=part.ids.some(i=>doc.atoms.get(i).tilt);
    if(!isView&&part.ids.some(i=>doc.atoms.get(i).label))rooms.push([labelRoom(doc,new Set(part.ids)),turn]);
    for(const id of part.ids){
      const a=doc.atoms.get(id),p=fn(a);
      if(a.tilt)a.tilt=transformTilt(a.tilt,fn);
      a.x=p.x;a.y=p.y;
    }
  }
  doc.touch();
  for(const [room,{part,fn,pin,c}] of rooms){
    if(!room)continue;
    room.settle(fn,false,mode==='turn'||part.count===1);
    if(pin!=null){
      const d=v.sub(c,doc.atoms.get(pin));
      for(const id of part.ids){
        const a=doc.atoms.get(id);
        a.x+=d.x;a.y+=d.y;
      }
      doc.touchGeometry();
    }
  }
  checkContacts();
  const final=directions(doc,plan);
  if(turns.some(({part,delta})=>{
    if(!plan.axis||mode==='turn'&&!part.count)return false;
    const r=nearest((mode==='turn'?initial.get(part)+delta:goal)-final.get(part));
    return !Number.isFinite(r)||Math.abs(r)>1e-7;
  }))conflict();
  if(sensitive&&stereoSignature(doc,bonds)!==identity)conflict();
  if([...doc.texts.values()].some(t=>t.gen?.atoms?.some(id=>set.has(id)))){
    reflowTransformedNames(doc,buildScene(doc),set);
  }
  follow();
  if(mode==='turn'||plan.fragments.length===1)onTurn?.(turns[0].delta/DEG);
  return true;
}
