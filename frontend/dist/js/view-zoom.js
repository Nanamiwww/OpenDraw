// Per-drawing navigation, independent of molecular edits and undo history.
import { clamp, PX_PER_PT } from './util.js';

export const MIN_ZOOM=.05, MAX_ZOOM=16;
const previous=new WeakMap();

function snapshot(ed,r) {
  const tab=ed.app.tabs?.active;
  return { zoom:ed.zoom, pan:{...ed.pan}, width:r.width, height:r.height,
    manual:tab?.manualZoom===ed.zoom };
}
export function rememberView(ed,r,zoom,x,y,wheel=false) {
  const doc=ed.app.doc;
  if (!doc || !r.width || !r.height || ed.drag || ed.editing ||
      (Math.abs(ed.zoom-zoom)<1e-12 && Math.abs(ed.pan.x-x)<1e-6 && Math.abs(ed.pan.y-y)<1e-6)) return;
  // A sequence of wheel events is one trip from the original view.
  const last=previous.get(doc), now=performance.now();
  if(wheel&&last?.wheelTime!=null&&now-last.wheelTime<350){
    last.wheelTime=now;
    return;
  }
  previous.set(doc,{...snapshot(ed,r),wheelTime:wheel?now:null});
}
// Undo, redo and cancelled edits replace the model of the same drawing.
// Keep its viewport pair local to that drawing, ending any wheel burst.
export function carryViewHistory(before, after) {
  if (!before || !after || before===after) return;
  const last=previous.get(before);
  if (last) previous.set(after,{...last,wheelTime:null});
  previous.delete(before);
}

export function hasPreviousView(ed) {
  return previous.has(ed.app.doc);
}
export function previousView(ed) {
  const doc=ed.app.doc, last=previous.get(doc);
  if(!last || ed.drag || ed.editing || ed.app.ui?.editLocked || ed.app.ui?.modal)return;
  const r=ed.viewRectScreen();
  if(!r.width||!r.height)return;
  previous.set(doc,snapshot(ed,r));
  const tab=ed.app.tabs?.active;
  if(tab)tab.manualZoom=last.manual?last.zoom:undefined;
  ed.zoom=last.zoom;
  ed.pan.x=last.pan.x+(r.width-last.width)/2;
  ed.pan.y=last.pan.y+(r.height-last.height)/2;
  ed.updateTransform();
  ed.renderOverlay();
}

// The rectangle lives in CSS pixels. A click targets the pointer even at
// high DPI. A drag may go in any direction, including along one axis.
export function zoomRegion(ed,start,end) {
  const r=ed.viewRectScreen();
  if(!r.width||!r.height)return;
  const w=Math.abs(end.x-start.x),h=Math.abs(end.y-start.y);
  const small=Math.max(w,h)<5;
  const factor=small?2:Math.max(1,Math.min(
    (r.width-2*Math.min(32,.07*r.width))/Math.max(w,1),
    (r.height-2*Math.min(32,.07*r.height))/Math.max(h,1)));
  const z=clamp(ed.zoom*factor,MIN_ZOOM,MAX_ZOOM);
  const p=small?start:{x:(start.x+end.x)/2,y:(start.y+end.y)/2};
  const target=ed.toDoc(p.x,p.y);
  const x=r.width/2-target.x*z*PX_PER_PT, y=r.height/2-target.y*z*PX_PER_PT;
  rememberView(ed,r,z,x,y);
  ed.zoom=z;
  ed.pan.x=x;ed.pan.y=y;
  ed.updateTransform();
  ed.renderOverlay();
}
