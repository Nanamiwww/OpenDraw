// Reflow a single, already drawn reaction. No bonds are redrawn, no
// reactant/product assignments are written and no text is deleted.
import { tr } from './locale-core.js';
import { unionBox, trimNum } from './util.js';
import { atomsBox, arrowBox, textBox, separatorCentre, movedGraphic, placeGraphics, PLUS_CENTRE } from './arrange.js';
import { textWidth } from './textmetrics.js';
import { layoutBlocks } from './structure-grid.js';
import { rigidUnits } from './rigid-units.js';
import { readReaction } from './reaction-source.js';
import { checkLayoutDirections } from './route-source.js';
import { sharedRingAxes } from './route-rings.js';
import { buildScene } from './render.js';

const cx=b=>(b.x1+b.x2)/2, cy=b=>(b.y1+b.y2)/2, width=b=>b.x2-b.x1;
const selectStep=()=>new Error(tr('请框选一步反应，包括完整结构、加号和一支水平反应箭头。'));
const sides=()=>new Error(tr('请将两侧的结构移到箭头两端之外，试剂放在箭头上方。'));
const across=(b,dx,dy)=>({x1:b.x1+dx,y1:b.y1+dy,x2:b.x2+dx,y2:b.y2+dy});
const intersects=(a,b)=>a.x1<b.x2 && a.x2>b.x1 && a.y1<b.y2 && a.y2>b.y1;
const inRange=x=>Number.isFinite(x) && Math.abs(x)<1e7;
const byX=(a,b)=>a.x-b.x;
const band=()=>({items:[],signs:[]});

// A double-click can extend the arrow selection only when we can isolate
// the step. Imported reactions keep their own participant IDs, including
// reagents. Two hand-drawn arrows on the same canvas need a marquee.
export function stepSelection(doc,scene,id) {
  const arrow=doc.arrows.get(id);
  if(!arrow||!['arrow','equil'].includes(arrow.kind))return null;
  const rxn=readReaction(arrow.rxn,doc.atoms);
  if(!rxn&&(arrow.rxn||doc.arrows.size!==1))return null;
  let sel=null;
  if(rxn){
    const groups=rxn.map(part=>part.map(([atom])=>atom));
    const bounds=groups.map(ids=>doc.atomBox(ids)).filter(Boolean);
    sel={atoms:new Set(groups.flat()),texts:new Set(),arrows:new Set([id])};
    for(const t of doc.texts.values()){
      if(t.arrowAnchor||t.gen)continue;
      const y=separatorCentre(t,scene);
      if(y==null){
        // reactionSource below only accepts a uniquely placed caption.
        if(t.align==='center')sel.texts.add(t.id);
        continue;
      }
      const x=cx(textBox(doc,scene,t.id));
      if(bounds.some(b=>x>b.x1&&x<b.x2&&y>=b.y1-doc.style.bondLength&&y<=b.y2+doc.style.bondLength))
        sel.texts.add(t.id);
    }
  }
  let src;
  try { src=reactionSource(doc,scene,sel); }
  catch(e) { if(e instanceof TypeError||e instanceof ReferenceError)throw e;return null; }
  for(const row of src.rows){
    for(const s of row.signs)src.only.texts.add(s.id);
    for(const b of row.items)for(const note of b.notes)src.only.texts.add(note);
  }
  return src.only;
}

export function reactionSource(doc,scene,sel=null) {
  const keys=sel?[...sel.arrows]:[...doc.arrows.keys()];
  const arrow=keys.length===1 && doc.arrows.get(keys[0]);
  if (!arrow || !['arrow','equil'].includes(arrow.kind) || arrow.curv ||
      Math.abs(arrow.x2-arrow.x1)<1e-6 ||
      Math.abs(arrow.y2-arrow.y1)>Math.abs(arrow.x2-arrow.x1)*Math.tan(Math.PI/12)) throw selectStep();
  if (sel && !sel.atoms.size) {
    if (doc.arrows.size!==1 || sel.texts.size) throw selectStep();
    sel=null;
  }
  if ((sel?sel.atoms.size:doc.atoms.size)<2) throw selectStep();
  const {only,blocks}=layoutBlocks(doc,scene,sel);
  only.arrows.add(arrow.id);
  const bl=doc.style.bondLength, x=cx(arrow), y=cy(arrow);
  // Groups, linked structures, a shared bracket and electron arrows move as one:
  // the route layout (route-source.js) knows them.
  const {units,frames}=rigidUnits(doc,scene,blocks,bl,(o,kind)=>!sel?.[kind]||sel[kind].has(o.id));
  if (frames.length || units.length<blocks.length || units.some(u=>u.texts.length||u.arrows.length)) throw selectStep();
  const lo=Math.min(arrow.x1,arrow.x2),hi=Math.max(arrow.x1,arrow.x2);
  const side=(u,v)=>u<=lo?0:u>=hi?2:v<y-.25*bl?1:-1;
  const rows=[band(),band(),band()], fixed=[], captions=[];
  // Retain source map membership, including a deliberate reversal, without
  // reinterpreting a participant which was dragged through the shaft.
  const rxn=readReaction(arrow.rxn,doc.atoms), membership=new Map();
  if (arrow.rxn && !rxn) throw selectStep();
  if (rxn) for (const [i,part] of rxn.entries()) for (const [id] of part) {
    if (!only.atoms.has(id)) throw selectStep();
    membership.set(id,i);
  }
  let reversed=null;
  for (const b of blocks) {
    const bounds=doc.atomBox(b.ids);
    b.x=cx(bounds); b.y=cy(b.box);
    const i=side(b.x,cy(bounds));
    if (i<0 || (!sel && i!==1 && Math.abs(b.y-y)>(b.box.y2-b.box.y1)/2+bl*3)) throw sides();
    if (rxn) {
      const k=membership.get(b.ids[0]);
      if (k==null || b.ids.some(id=>membership.get(id)!==k) || (i===1)!==(k===1)) throw selectStep();
      if (i!==1) {
        const rev=(i===0)!==(k===0);
        if (reversed!=null && reversed!==rev) throw sides();
        reversed=rev;
      }
    }
    b.names=b.labels.map(l=>l.id);
    b.notes=[];
    rows[i].items.push(b);
  }
  if (!rows[0].items.length || !rows[2].items.length) throw sides();
  for (const [id,r] of doc.arrows) if (r!==arrow) fixed.push(arrowBox(doc,scene,id));
  const left=Math.min(...blocks.map(b=>b.x)),right=Math.max(...blocks.map(b=>b.x));
  for (const t of doc.texts.values()) {
    if (only.texts.has(t.id)) continue;
    const box=textBox(doc,scene,t.id);
    if (!box) continue;
    if (t.arrowAnchor?.id===arrow.id) {
      only.texts.add(t.id); captions.push(box);continue;
    }
    const picked=!sel || sel.texts.has(t.id);
    const plus=separatorCentre(t,scene);
    if (!t.arrowAnchor && !t.gen && plus!=null) {
      const i=side(cx(box),plus);
      if (picked) {
        if (i<0) throw selectStep();
        rows[i].signs.push({id:t.id,x:cx(box),y:plus,box});
        only.texts.add(t.id); continue;
      }
      if (cx(box)>left && cx(box)<right && (Math.abs(plus-y)<bl ||
          (i===1 && rows[1].items.some(b=>Math.abs(b.y-plus)<bl)))) throw selectStep();
    }
    // A short, centred label immediately below just one structure can
    // optionally travel with it. Never change its stored relationship.
    if (picked && !t.arrowAnchor && !t.gen && !t.rotation && t.align==='center' && plus==null) {
      const nearby=blocks.filter(b=>box.y1>=b.box.y2 && box.y1-b.box.y2<1.8*bl &&
        Math.abs(cx(box)-cx(b.box))<Math.max(.55*bl,width(b.box)*.26));
      if (nearby.length===1) { nearby[0].notes.push(t.id);continue; }
    }
    fixed.push(box);
  }
  let missing=0;
  for (const row of rows) {
    row.items.sort(byX); row.signs.sort(byX);
    const room=Math.max(0,row.items.length-1);
    if (row.signs.length>room) throw selectStep();
    missing+=room-row.signs.length;
  }
  // Pick the slot nearest each original separator in reading order; no
  // existing + is deleted, even when insertion of missing + is disabled.
  for (const row of rows) {
    let next=0;
    row.signs.forEach((sign,i)=>{
      const end=row.items.length-1-(row.signs.length-i);
      const distance=j=>Math.abs((row.items[j].x+row.items[j+1].x)/2-sign.x);
      while(next<end && distance(next+1)<distance(next)) next++;
      row.items[next++].sign=sign;
    });
  }
  const obstacles=[];
  if (sel) for (const g of doc.recordGroups()) {
    const ids=g.frags.flat();
    if (!only.atoms.has(ids[0])) obstacles.push(ids);
  }
  return {doc,version:doc.version,scene,arrow,bl,x,y,rows,only,fixed,obstacles,missing,
    selected:!!sel,captionWidth:Math.max(0,...captions.map(width)),
    hasNotes:blocks.some(b=>b.notes.length)};
}

function measure(source,row,gap,fill,notes,fixed,axes) {
  const {doc,bl,scene}=source, parts=[];
  for (const [index,b] of row.items.entries()) {
    const labels=notes?b.names.concat(b.notes):b.names;
    if (!notes) for (const id of b.notes) fixed.push(textBox(doc,scene,id));
    const box=labels.reduce((u,id)=>unionBox(u,textBox(doc,scene,id)),b.box);
    parts.push({box,mid:axes?.get(b)??b.y,ids:b.ids,labels,graphics:b.graphics});
    if (b.sign) {
      const s=b.sign;
      parts.push({box:s.box,mid:s.y,ids:[],labels:[s.id]});
    } else if (fill && index<row.items.length-1) {
      const size=Math.round(bl*8)/10, w=textWidth('+',size);
      parts.push({size,mid:0,box:{x1:-w/2,x2:w/2,y1:-size/2,y2:size/2}});
    }
  }
  return {parts,w:parts.reduce((w,p)=>w+width(p.box),0)+gap*Math.max(0,parts.length-1)};
}

export function planReaction(source,{gap,length=null,fill=true,notes=true,ringAxis=false}) {
  const {doc,arrow,scene,version,x,y,bl,only}=source;
  if (version!==doc.version) throw new Error(tr('文档已变化，请重新打开'));
  if (!Number.isFinite(gap)||gap<1||gap>500) throw new Error(tr('间距范围为 1–500 pt。'));
  const fixed=source.fixed.slice();
  const axes=ringAxis?sharedRingAxes(source):null;
  const [left,agents,right]=source.rows.map(row=>measure(source,row,gap,fill,notes,fixed,axes));
  const min=Math.ceil(Math.max(1.5*bl,source.captionWidth+.5*bl,agents.w+.75*bl)*10)/10;
  const automatic=Math.max(Math.abs(arrow.x2-arrow.x1),3.25*bl,min);
  const w=length??automatic;
  if (!Number.isFinite(w) || w<min || w>1e6)
    throw new Error(tr('箭长范围为 {0}–{1} pt。',trimNum(min),1000000));
  const dir=Math.sign(arrow.x2-arrow.x1);
  const plan={atoms:[],texts:[],graphics:[],add:[],automatic,
    arrow:{id:arrow.id,x1:x-dir*w/2,x2:x+dir*w/2,y1:y,y2:y}};
  const ink=[];
  const draw=(row,start,mid)=>{
    for (const p of row.parts) {
      const dx=start-p.box.x1,dy=mid-p.mid;
      if (p.size) {
        plan.add.push({size:p.size,x:dx,y:mid-PLUS_CENTRE*p.size});
      } else for (const [layer,ids] of [['atoms',p.ids],['texts',p.labels]]) {
        for (const id of ids) {
          const t=doc[layer].get(id);
          plan[layer].push({id,x:t.x+dx,y:t.y+dy});
        }
      }
      for (const id of p.graphics||[]) plan.graphics.push(movedGraphic(doc,id,dx,dy));
      ink.push(across(p.box,dx,dy));
      start+=width(p.box)+gap;
    }
  };
  const edge=doc.style.lineWidth/2+gap;
  draw(left,x-w/2-edge-left.w,y);draw(right,x+w/2+edge,y);
  // Build the preview on a private copy so wrapped, slanted labels are
  // measured at their final positions and a cancelled preview is inert.
  const temp=doc.clone();
  Object.assign(temp.arrows.get(arrow.id),plan.arrow);
  temp.touchGeometry();
  const shaft=buildScene(temp,{only:{atoms:new Set(),bonds:new Set(),texts:new Set(),arrows:only.arrows}});
  ink.push(shaft.bbox);
  if (agents.parts.length) {
    const below=Math.max(...agents.parts.map(p=>p.box.y2-p.mid));
    draw(agents,x-agents.w/2,shaft.bbox.y1-Math.max(.5*bl,gap*.6)-below);
  }
  for (const p of [...plan.atoms,...plan.texts,...plan.add]) {
    if (!inRange(p.x)||!inRange(p.y)) throw new Error(tr('排版范围过大，请减少结构数量或间距。'));
  }
  if (![plan.arrow.x1,plan.arrow.x2,plan.arrow.y1].every(inRange))
    throw new Error(tr('排版范围过大，请减少结构数量或间距。'));
  const texts=applyReaction(temp,plan);
  checkLayoutDirections(doc,temp);
  const preview=buildScene(temp,{only:{...only,texts}});
  plan.preview=preview;plan.box=preview.bbox;
  for (const ids of source.obstacles) {
    // Check unselected molecules separately. The space between them can
    // legitimately contain the selected step.
    const box=atomsBox(doc,scene,ids);
    if (box) fixed.push(box);
  }
  if (fixed.some(f=>intersects(f,plan.box) && ink.some(b=>intersects(f,b))))
    throw new Error(tr('排版后会与其他对象重叠。请减小间距或移开相邻对象。'));
  return plan;
}

export function applyReaction(doc,plan) {
  const kept=new Set(plan.texts.map(t=>t.id));
  const a=doc.arrows.get(plan.arrow.id);
  const differs=(p,t,keys)=>keys.some(k=>Math.abs(p[k]-t[k])>1e-7);
  if (differs(a,plan.arrow,['x1','x2','y1','y2']) ||
      ['atoms','texts'].some(layer=>plan[layer].some(p=>differs(p,doc[layer].get(p.id),['x','y'])))) {
    Object.assign(a,plan.arrow);
    for (const layer of ['atoms','texts']) for (const p of plan[layer]) Object.assign(doc[layer].get(p.id),p);
    placeGraphics(doc,plan.graphics);
    doc.touchGeometry();
  }
  for (const {x,y,size} of plan.add)
    kept.add(doc.addText(x,y,'+',{size,align:'center',chem:false}).id);
  for (const id of doc.arrowCaptions) if (doc.texts.get(id).arrowAnchor.id===a.id) kept.add(id);
  return kept;
}
