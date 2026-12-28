// A pointer gesture owns a draft, never the document being saved/recovered.
// Only the accepted positions are installed, together in one history step.
import { tr } from './i18n.js';
import { buildScene } from './render.js';
import { inkQuality } from './depiction-ink.js';
import { perspectiveSelection, setPaperPositions, tiltTargets, viewIndex } from './perspective.js';

export function canTilt(ed) {
  const ids=ed.selectedAtomIds();
  if (ids.size<2) return false;
  let bonded=false;
  for (const id of ids) for (const bid of ed.doc.bondIdsOf(id)) {
    const b=ed.doc.bonds.get(bid);
    if (!b || !ids.has(b.a) || !ids.has(b.b)) return false;
    bonded=true;
  }
  return bonded;
}

export function selectionTilt(ed) {
  const view=viewIndex(ed.doc);
  let tilted=false, shaded=false;
  for (const id of ed.selectedAtomIds()) {
    const tilt=view.get(id)?.tilt;
    if (!tilt) continue;
    tilted=true;
    if (!tilt.plain) shaded=true;
  }
  return {tilted,shaded};
}

export function setTiltMode(ed,on) {
  if (on && !canTilt(ed)) {
    ed.app.ui.toast(tr('请先选中完整的分子结构。'),'info');
    return;
  }
  if (on && ed.tool.kind!=='select') ed.setTool(ed.app.selectTool());
  if(on&&ed.pivotMode)ed.placePivot(false);
  ed.tiltMode=!!on;
  ed.hoverTilt=false;
  ed.svg.classList.remove('over-tilt');
  ed.svg.classList.toggle('tilt-ready',!!on);
  ed.svg.classList.remove('tilting');
  ed.app.ui?.updateHint();
  ed.app.ui?.refreshProps();
  ed.requestOverlay();
  if (on) ed.svg.focus({preventScroll:true});
}

export function changeTilt(ed, action) {
  if (ed.drag) return;
  const doc=ed.doc, ids=ed.selectedAtomIds(), groups=perspectiveSelection(doc,ids);
  if (!groups) return;
  const shaded=selectionTilt(ed).shaded;
  const points=[];
  for (const {flat,tilt} of groups) {
    if (!tilt) continue;
    if (action==='reset') points.push(...flat);
    else {
      const next={x:tilt.x,y:tilt.y,k:tilt.k,...(shaded?{plain:true}:{})};
      for (const {id} of flat) {
        const {x,y}=doc.atoms.get(id);
        points.push({id,x,y,tilt:next});
      }
    }
  }
  setTiltMode(ed,false);
  if (points.length) ed.history.run(()=>setPaperPositions(doc,points));
  ed.requestRender();
}

export function beginTilt(ed,base) {
  const doc=ed.app.doc, ids=ed.selectedAtomIds(), groups=perspectiveSelection(doc,ids);
  if (!groups) return false;
  const scene=ed.currentScene(), bl=doc.style.bondLength;
  const visible=[];
  for (const b of doc.bondsWithin(ids)) {
    const g=scene.bondGeom.get(b.id);
    if (g?.main && g.items.length) visible.push([b.id,Math.min(bl*.16,
      Math.hypot(g.main.p.x-g.main.q.x,g.main.p.y-g.main.q.y)*.85)]);
  }
  // The full label/bond proximity check is quadratic. Large drawings keep
  // the linear, per-bond visibility guard throughout the mouse gesture.
  const ink=doc.atoms.size<=400 ? inkQuality(doc,bl,scene) : null;
  ed.drag={...base,kind:'tilt',source:doc,version:doc.version,groups,visible,ink};
  ed.svg.classList.add('tilting');
  ed.hover=null;
  ed.app.ui.updateHint();
  return true;
}

function readable(d,scene) {
  for (const [id,min] of d.visible) {
    const g=scene.bondGeom.get(id);
    if (!g?.main || !g.items.length || Math.hypot(g.main.p.x-g.main.q.x,g.main.p.y-g.main.q.y)<min) return false;
  }
  return !d.ink || inkQuality(d.draft,d.draft.style.bondLength,scene).collisions<=d.ink.collisions;
}

export function dragTilt(ed,d,sp,e) {
  if (ed.app.doc!==d.source || d.version!==d.source.version) return;
  // One screen-space sensitivity at every zoom. Both axes can move together.
  let dx=sp.x-d.startScreen.x,dy=sp.y-d.startScreen.y;
  if (e.shiftKey) { if (Math.abs(dx)>Math.abs(dy)) dy=0; else dx=0; }
  const gain=e.altKey ? .16 : .54;
  dx*=gain; dy*=gain;
  d.draft ||= d.source.clone();
  const tryPose=f=>{
    const points=tiltTargets(d.groups,dx*f,dy*f);
    if (points.some(p=>!(Math.abs(p.x)<1e7 && Math.abs(p.y)<1e7))) return false;
    setPaperPositions(d.draft,points);
    const scene=buildScene(d.draft);
    if (!readable(d,scene)) return false;
    d.points=points;
    d.scene=scene;
    d.angle=points.reduce((n,p)=>p.tilt ? Math.max(n,Math.hypot(p.tilt.x,p.tilt.y)) : n,0);
    return true;
  };
  // A label may swallow a short bond before the angular limit. Stop at
  // the nearest readable view, leaving the gesture reversible.
  d.limited=!tryPose(1);
  if (d.limited) {
    let lo=0,hi=1;
    for (let i=0;i<5;i++) {
      const mid=(lo+hi)/2;
      if (tryPose(mid)) lo=mid;
      else hi=mid;
    }
    if (!lo || !tryPose(lo)) {
      d.draft=null; d.scene=null; d.points=null;
      d.angle=d.groups.reduce((n,g)=>Math.max(n,Math.hypot(g.tilt?.x||0,g.tilt?.y||0)),0);
    }
  }
  ed.requestRender();
}

export function endTilt(ed,d) {
  if (!d.moved) { setTiltMode(ed,!ed.tiltMode); return; }
  setTiltMode(ed,false);
  if (ed.app.doc!==d.source || d.version!==d.source.version || !d.points) return;
  ed.history.run(()=>setPaperPositions(d.source,d.points));
}

export function nudgeTilt(ed,dx,dy) {
  const gesture={startScreen:{x:0,y:0},moved:true};
  if (!beginTilt(ed,gesture)) return;
  const d=ed.drag;
  try { dragTilt(ed,d,{x:dx/.54,y:dy/.54},{}); }
  finally { ed.drag=null; ed.svg.classList.remove('tilting'); }
  if (d.points) ed.history.run(()=>setPaperPositions(d.source,d.points));
  ed.requestRender();
}
