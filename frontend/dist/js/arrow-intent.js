// Dative bonds are chemical objects, even when their ends have no visible
// labels. Only suggest a correction for an isolated pair of default carbons.
// No import, drawing or save operation ever performs this conversion itself.
import {tr} from './locale-core.js';
import {graphicAtoms} from './graphics.js';

export function reverseBend(arrow){
  if(arrow.curv)arrow.curv=-arrow.curv;
  else if(arrow.kind==='fishhook'){
    if(arrow.flatHeadRight)delete arrow.flatHeadRight;
    else arrow.flatHeadRight=true;
  }
}

const atomKeys=new Set(['id','x','y','el','hc','charge','label','iso','rad']);
const bondKeys=new Set(['id','a','b','order','stereo','dbl']);
const plain=a=>a?.el==='C'&&!a.charge&&!a.iso&&!a.rad&&!a.label&&a.hc==null;
export function possibleArrow(doc,b){
  if(b?.order!==9||doc.degree(b.a)!==1||doc.degree(b.b)!==1)return false;
  return plain(doc.atoms.get(b.a))&&plain(doc.atoms.get(b.b));
}
export function loneDative(doc,ids){
  if(ids.length!==2)return null;
  const b=doc.bondBetween(ids[0],ids[1]);
  return possibleArrow(doc,b)?b:null;
}
export const dativeWarning=()=>tr('这条配位键连接了两个独立的碳原子。请核对是否要画反应箭头。');
export const convertLabel=()=>tr('改为反应箭头');

// Reject unknown metadata as well as explicit references. A graphically
// separate pair can still participate in a record, numbered panel or step.
export function convertible(doc,b){
  if(!possibleArrow(doc,b)||doc.bonds.get(b.id)!==b||b.stereo||b.dbl!=='auto'||
      Object.keys(b).some(k=>!bondKeys.has(k)))return false;
  const a=doc.atoms.get(b.a),z=doc.atoms.get(b.b);
  if([a,z].some(o=>Object.keys(o).some(k=>!atomKeys.has(k)))||
     Math.hypot(a.x-z.x,a.y-z.y)<1e-5)return false;
  const hit=id=>id===b.a||id===b.b,has=ids=>ids?.some(hit);
  const {locks,route,pins}=doc.editRules||{};
  if(has(pins)||[locks,route?.scope].some(v=>has(v?.atoms)||v?.bonds?.includes(b.id)))return false;
  if(doc.notebook.some(n=>has(n.ids)||has(n.design?.ids)||n.design?.core?.some(pair=>has(pair)))||
    doc.regions.some(r=>has(r.atoms)||r.bonds?.includes(b.id))||
    doc.dataGroups.some(d=>has(d.atoms))||doc.repeatUnits.some(u=>has(u.atoms))||
    doc.yieldLinks.some(l=>has(l.ids)))return false;
  for(const v of doc.measurements.values())if(has(v.ids))return false;
  for(const v of doc.checks.values())if(has(v.focus))return false;
  for(const v of doc.texts.values())if(hit(v.panelFor)||has(v.gen?.atoms))return false;
  for(const v of doc.graphics.values())if(has(graphicAtoms(v)))return false;
  for(const v of doc.arrows.values())if(v.rxn?.some(group=>group.some(([id])=>hit(id))))return false;
  return true;
}
// A restored arrow needs the same handles as the one just drawn. Keep
// focus outside document data, scoped to its tab and exact history step.
// A discarded redo branch cannot collide with an ID reused in a later step.
const arrowFocus=new WeakMap();
function rememberStep(history,mark,entry){
  let steps=arrowFocus.get(history);
  if(!steps){steps=new Map();arrowFocus.set(history,steps);}
  steps.set(mark,entry);
  if(steps.size>history.limit)steps.delete(steps.keys().next().value);
}
export function syncArrowFocus(ed,kind,drop=null){
  const selecting=ed?.tool?.kind==='select';
  if(ed?.tool?.kind!=='arrow'&&!selecting)return;
  const {history,sel,doc}=ed,mark=history?.lastMark?.();
  if(!history)return;
  const steps=arrowFocus.get(history);
  if(kind==='edit'){
    if(selecting||mark==null)return;
    if(sel.arrows.size!==1||sel.atoms.size||sel.bonds.size||sel.texts.size||sel.graphics.size)return;
    const [id]=sel.arrows,r=doc.arrows.get(id);
    if(!r||r.grp)return;
    // Creation has no previous arrow, even if its ID is later reused.
    rememberStep(history,mark,{id,drop});
  }else{
    // An opened drawing has no previous edit mark. When undoing a
    // handle drag, the arrow belongs to both sides of that exact edit.
    // Creating an arrow does not qualify, even if an ID is later reused.
    const undone=kind==='undo'&&steps?.get(history.redoMarks?.at(-1));
    const restored=steps?.get(mark);
    // In selection mode keep handle edits and the immediate redo
    // of a pointer-drawn arrow. Don't refocus an unrelated paste.
    if(selecting){
      const recent=restored?.drop;
      const drawn=recent&&recent.mark===history.position()&&performance.now()-recent.time<=1500;
      if(!undone?.adjusted&&!(kind==='redo'&&(restored?.adjusted||drawn)))return;
    }
    const id=undone?.adjusted?undone.id:restored?.id;
    const r=doc.arrows.get(id);
    if(r&&!r.grp&&!history.hidden?.arrows?.includes(id)){
      activateArrow(ed,r,false);
      // Undo/redo recreates the document, but a valid pointer release
      // belongs to the same history and the exact restored edit only.
      ed.restoreTip?.(undone?.adjusted?undone.previousDrop:steps?.get(mark)?.drop);
    }
  }
}
export function markArrowAdjustment(history,previousDrop,drop){
  const mark=history.lastMark();
  if(mark==null)return;
  const entry=arrowFocus.get(history)?.get(mark);
  if(entry)Object.assign(entry,{adjusted:true,previousDrop,drop});
  else if(drop&&drop.mark===history.position())
    rememberStep(history,mark,{id:drop.id,adjusted:true,previousDrop,drop});
}
export function activateArrow(ed,r,remember=true,release=null){
  ed.clearSelection(false);
  ed.sel.arrows.add(r.id);
  if(remember)syncArrowFocus(ed,'edit',release?ed.rememberTip(r.id,2,release):null);
  ed.selectionChanged();
  ed.requestRender();
}
// Captured from the original gesture, valid only for this unchanged drawing.
const intent=new WeakMap();
export function convertDative(ed,b){
  const {app,doc}=ed;
  if(ed.drag||ed.editing||ed.history.pending||app.ui?.modal||app.ui?.editLocked||!convertible(doc,b))return false;
  const a=doc.atoms.get(b.a),z=doc.atoms.get(b.b),last=intent.get(b);
  const end=last&&last.version===doc.version?last.end:z;
  let r;
  const ok=ed.history.run(()=>{
    ed.history.pending.skipLayout=true;
    doc.removeAtom(a.id);doc.removeAtom(z.id);
    r=doc.addArrow(a.x,a.y,end.x,end.y);
  });
  if(!ok||ed.doc!==doc)return false;
  // The live panel stays open across tool changes. Visible handles must
  // never inherit an eraser, text insertion or another drawing gesture.
  if(!['select','arrow'].includes(ed.tool.kind))ed.setTool({kind:'arrow',variant:'arrow'});
  activateArrow(ed,r);
  ed.svg.focus({preventScroll:true});
  return true;
}
export function suggestArrow(ed,b,end){
  const {app,doc}=ed;
  if(!app.ui?.toast||!convertible(doc,b))return;
  const version=doc.version;
  if(end&&Math.hypot(end.x-doc.atoms.get(b.a).x,end.y-doc.atoms.get(b.a).y)>1e-5)
    intent.set(b,{end,version});
  const notice=app.ui.toast(dativeWarning(),'info',{label:convertLabel(),run:()=>{
    if(doc!==ed.doc||doc.version!==version||!convertDative(ed,b))
      app.ui.toast(tr('请重新选择这条配位键。'),'info');
  }},8500,{owner:doc,revision:version});
  if(notice)notice._dative=b;
}
// A visible inspector action supersedes the temporary canvas action. Keep
// the notice if the panel is hidden, scrolled away, or the user is on it.
export function inlineArrowOffer(b,button){
  if(!button)return;
  requestAnimationFrame(()=>{
    if(!button.isConnected)return;
    const box=button.getBoundingClientRect();
    if(!box.width||!button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))return;
    for(const t of document.querySelectorAll('#toasts .toast')){
      if(t._dative===b&&!t.matches(':hover,:focus-within'))t._retire?.();
    }
  });
}
