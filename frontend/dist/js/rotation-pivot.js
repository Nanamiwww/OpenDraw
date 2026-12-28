// A drawing pivot belongs to the active selection. It is never part of a
// drawing, clipboard payload, recovery snapshot or generated output.
import {v} from './util.js';
import {activeBranch} from './branch-edit.js';

export function resetPivot(ed){
  ed.customPivot=null;
  ed.pivotMode=false;
  ed.svg?.classList?.remove('pivot-ready');
}

export function canPlacePivot(ed){
  if(ed.tiltMode||ed.tool?.kind!=='select'||!ed.selectionFramed()||activeBranch(ed))return false;
  // Do not turn the ordinary Alt-drag on an individual bond into an
  // accidental rigid-body operation on part of a larger structure.
  if(!ed.sel.atoms.size&&!ed.sel.bonds.size)return !!(ed.sel.texts.size+ed.sel.arrows.size+ed.sel.graphics.size);
  const view=ed.selectionView();
  if(view.canPivot==null){
    const whole=view.whole??ed.wholeSelectedAtoms();
    view.canPivot=whole.size>0 && whole.size===ed.selectedAtomIds().size;
  }
  return view.canPivot;
}

export function chosenPivot(ed){
  if(!ed.customPivot)return null;
  const {x,y,atom}=ed.customPivot;
  if(atom==null)return {x,y};
  const a=ed.doc.atoms.get(atom);
  if(!a||ed.history.hidden?.atoms?.includes(atom))return null;
  return {x:a.x,y:a.y,atom};
}

export function rotationCentre(ed,box,side){
  const pivot=side?ed.doc.atoms.get(side.pivot):chosenPivot(ed);
  if(pivot)return {x:pivot.x,y:pivot.y,atom:pivot.atom??pivot.id};
  // The angle dialog also respects a single pinned atom.
  if(ed.doc.editRules?.pins?.length){
    const ids=ed.doc.editRules.pins.filter(id=>ed.sel.atoms.has(id));
    if(ids.length===1){
      const atom=ed.doc.atoms.get(ids[0]);
      if(atom)return {x:atom.x,y:atom.y,atom:atom.id};
    }
  }
  return {x:(box.x1+box.x2)/2,y:(box.y1+box.y2)/2};
}

export function pivotMode(ed,enabled){
  ed.pivotMode=!!enabled&&canPlacePivot(ed);
  ed.svg.classList.toggle('pivot-ready',ed.pivotMode);
  ed.app.ui?.updateHint();
  ed.requestOverlay();
}

function target(ed,p,free){
  if(!free){
    const r=Math.min(ed.bl*.45,10/ed.zpx);
    const hit=ed.hitTest(p,{atomsOnly:true,radius:r});
    const atom=hit?.type==='atom'&&ed.doc.atoms.get(hit.id);
    if(atom)return {atom:atom.id,x:atom.x,y:atom.y};
  }
  return {x:p.x,y:p.y};
}

export function beginPivot(ed,base,e){
  if(e.ctrlKey||e.metaKey||(!e.altKey&&!ed.pivotMode)||!canPlacePivot(ed))return false;
  const center=rotationCentre(ed,ed.selectionBox());
  const direct=ed.pivotMode;
  if(!direct&&v.dist(ed.toScreen(center),base.startScreen)>7)return false;
  ed.drag={...base,kind:'pivot',center,direct,point:direct?target(ed,base.start,e.shiftKey):center};
  ed.suppressDbl=true;
  ed.svg.classList.add('pivot-ready');
  ed.requestOverlay();
  return true;
}

export function movePivot(ed,d,p,e){
  d.point=target(ed,p,e.shiftKey);
  ed.requestOverlay();
}

export function endPivot(ed,d,sp){
  const {width,height,left,top}=ed.svg.getBoundingClientRect();
  const el=document.elementFromPoint(left+sp.x,top+sp.y);
  if(sp.x>=0&&sp.y>=0&&sp.x<width&&sp.y<height&&ed.svg.contains(el)){
    ed.customPivot=d.moved||d.direct?d.point:null;
  }
  pivotMode(ed,false);
}

export function pivotInk(ed,box){
  const d=ed.drag,placing=d?.kind==='pivot',inTurn=d?.kind==='rotate';
  const explicit=chosenPivot(ed);
  if(!placing&&!inTurn&&!ed.pivotMode&&!explicit&&!(ed.cursor?.altKey&&!d))return '';
  if(!placing&&!inTurn&&!canPlacePivot(ed))return '';
  const point=placing?d.point:inTurn?d.center:ed.pivotMode&&ed.mouseDoc?
    target(ed,ed.mouseDoc,ed.cursor?.shiftKey):explicit||rotationCentre(ed,ed.selectionBox()||box);
  if(!point)return '';
  const {x,y}=ed.toScreen(point);
  const active=placing||ed.pivotMode;
  const cross=active||(!explicit&&!inTurn);
  const ink=point.atom!=null?'#136e70':'#355f86';
  // Keep the printed atom completely legible even at publication zoom.
  const l=point.atom!=null&&ed.scene?.labels.get(point.atom);
  if(l&&!l.hidden&&l.box){
    const a=ed.toScreen({x:l.box.x1,y:l.box.y1}),b=ed.toScreen({x:l.box.x2,y:l.box.y2});
    const w=b.x-a.x+7,h=b.y-a.y+7;
    return `<g class="rotation-pivot" pointer-events="none"><rect x="${a.x-3.5}" y="${a.y-3.5}" width="${w}" height="${h}" rx="4" fill="none" stroke="${ink}" stroke-width="1.35"/></g>`;
  }
  // A thin ring and four short marks leave the point itself free.
  const shape=cross&&point.atom==null?'M-6 0H6M0 -6V6':'M-8 0H-5 M5 0H8 M0 -8V-5 M0 5V8';
  return `<g class="rotation-pivot" pointer-events="none" transform="translate(${x} ${y})" fill="none" stroke-linecap="round"><circle r="5.5" stroke="#fff" stroke-opacity=".72" stroke-width="2.4"/><circle r="5.5" stroke="${ink}" stroke-width="1.15"/><path d="${shape}" stroke="${ink}" stroke-width="1.35"/></g>`;
}
