// Tab moves through complete visible structures only while the canvas has
// focus. Both ends of the list lead back to normal keyboard navigation.
import {expandGroups} from './graphic-tools.js';

export function visibleSequence(doc,hidden) {
  const excluded=new Set(hidden?.atoms);
  for(const id of hidden?.bonds||[]){
    const b=doc.bonds.get(id);
    if(b)excluded.add(b.a);
  }
  const rows=[];
  for(const ids of doc.fragments()){
    if(ids.some(id=>excluded.has(id)))continue;
    const b=doc.atomBox(ids);
    rows.push({ids, x:b.x1, y:(b.y1+b.y2)/2});
  }
  rows.sort((a,b)=>a.y-b.y || a.x-b.x);
  const ordered=[];
  const band=doc.style.bondLength*1.5;
  for(let i=0;i<rows.length;){
    let j=i+1;
    while(j<rows.length&&rows[j].y-rows[i].y<=band)j++;
    for(const entry of rows.slice(i,j).sort((a,b)=>a.x-b.x))ordered.push(entry.ids);
    i=j;
  }
  return ordered;
}

export function stepStructure(ed,e){
  if(e.key!=='Tab'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.keyCode===229||
    ed.tool.kind!=='select'||ed.drag||ed.editing||ed.spaceDown||ed.tiltMode||ed.pivotMode||
    ed.history.pending||ed.app.ui.popup||ed.app.ui.modal||ed.svg!==document.activeElement)return false;
  const doc=ed.doc, seq=visibleSequence(doc,ed.history.hidden);
  const s=ed.selectedAtomIds(),hover=ed.hover;
  const id=hover?.type==='atom'?hover.id:hover?.type==='bond'?doc.bonds.get(hover.id)?.a:null;
  const dir=e.shiftKey?-1:1;
  let i=-1;
  if(id!=null&&!s.has(id))i=seq.findIndex(ids=>ids.includes(id));
  if(i<0){
    i=dir===1?0:seq.length-1;
    let j=-1;
    for(let k=i;seq[k];k+=dir)if(seq[k].some(id=>s.has(id)))j=k;
    if(j>=0)i=j+dir;
  }
  if(!seq[i])return false;
  ed.cursor=ed.mouseDoc=ed.preview=null;
  ed.setHover(null);
  ed.clearSelection(false);
  for(const id of seq[i])ed.sel.atoms.add(id);
  for(const b of doc.bondsWithin(ed.sel.atoms))ed.sel.bonds.add(b.id);
  expandGroups(ed);
  ed.selectionChanged();
  const bounds=ed.frameBox(ed.currentScene());
  if(bounds)ed.revealBox(bounds,40);
  ed.requestOverlay();
  return true;
}
