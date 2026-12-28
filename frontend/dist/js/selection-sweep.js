// Use the same geometry for the live highlight and the final selection.
// Hover, history, clipboard and model selection stay untouched until release.
import {inBox,bboxOfPoints} from './util.js';
import {expandGroups} from './graphic-tools.js';

export const sweeping=d=>d?.kind==='rubber'||d?.kind==='lasso';

function contains(poly) {
  const bounds=bboxOfPoints(poly);
  // Cast a horizontal ray. Ignore edges in other rows when the outline
  // has hundreds of samples. The parity test itself is unchanged.
  const count=Math.min(64,1+Math.floor(poly.length/32));
  const rows=Array.from({length:count},()=>[]);
  const slot=y=>Math.min(count-1,Math.floor(count*(y-bounds.y1)/Math.max(1e-10,bounds.y2-bounds.y1)));
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const p=poly[i],q=poly[j];
    if(p.y===q.y)continue;
    const row=slot(Math.max(p.y,q.y));
    for(let k=slot(Math.min(p.y,q.y));k<=row;k++)rows[k].push(i);
  }
  return point=>{
    if(!inBox(point,bounds))return false;
    let inside=false;
    for(const i of rows[slot(point.y)]){
      const a=poly[i],b=poly[i?i-1:poly.length-1];
      if((a.y>point.y)!==(b.y>point.y) && point.x<((b.x-a.x)*(point.y-a.y))/(b.y-a.y)+a.x) inside=!inside;
    }
    return inside;
  };
}

export function sweepSelection(ed,d,individual) {
  const {doc,scene}=ed,box=d.kind==='rubber';
  const sel=Object.fromEntries(Object.entries(ed.sel).map(([k,ids])=>[k,new Set(d.add?ids:[])]));
  if(!d.moved||!box&&d.pts.length<3)return sel;
  const rect=box?bboxOfPoints([d.start,d.cur]):null;
  const inside=box?q=>inBox(q,rect):contains(d.pts);
  const fits=b=>box ? b.x1>=rect.x1&&b.y1>=rect.y1&&b.x2<=rect.x2&&b.y2<=rect.y2 :
    inside({x:(b.x1+b.x2)/2,y:(b.y1+b.y2)/2});
  const hidden=ed.history.hidden;
  for(const a of doc.atoms.values())if(inside(a))sel.atoms.add(a.id);
  for(const id of hidden?.atoms||[])sel.atoms.delete(id);
  for(const b of doc.bonds.values())if(sel.atoms.has(b.a)&&sel.atoms.has(b.b))sel.bonds.add(b.id);
  for(const t of doc.texts.values()){
    const b=scene.textGeom.get(t.id)?.box;
    if(b&&fits(b))sel.texts.add(t.id);
  }
  for(const r of doc.arrows.values())
    if(inside({x:r.x1,y:r.y1})&&inside({x:r.x2,y:r.y2}))sel.arrows.add(r.id);
  if(doc.graphics.size){
    const tied=doc.graphicsWith(sel.atoms);
    for(const g of doc.graphics.values()){
      const b=scene.graphicGeom.get(g.id)?.box;
      if(tied.has(g.id)||b&&g.kind!=='ring'&&g.kind!=='link'&&fits(b))sel.graphics.add(g.id);
    }
  }
  const hide=()=>{if(hidden)for(const [k,ids]of Object.entries(sel))for(const i of hidden[k]||[])ids.delete(i);};
  hide();
  if(!individual){
    const view=Object.create(ed);
    view.sel=sel;
    expandGroups(view);
    hide();
  }
  return sel;
}

// Moving the outline with Space never changes the document or the zoom.
export function moveSweep(d,p) {
  const lasso=d.kind==='lasso';
  if(d.reposition){
    const last=lasso?d.pts.at(-1):d.cur;
    const dx=p.x-last.x,dy=p.y-last.y;
    if(lasso)d.pts=d.pts.map(q=>({x:q.x+dx,y:q.y+dy}));
    else {d.start={x:d.start.x+dx,y:d.start.y+dy};d.cur=p;}
    return true;
  }
  return false;
}

// Thousands of dots and halos should not become thousands of DOM nodes.
export function bulkSweep(ed,sel) {
  const paths=[],doc=ed.doc;
  for(const id of sel.bonds){
    const b=doc.bonds.get(id);if(!b)continue;
    const [u,w]=ed.bondLine(b);
    paths.push('M'+u.x+' '+u.y+'L'+w.x+' '+w.y);
  }
  for(const id of sel.atoms){
    const a=doc.atoms.get(id);if(a)paths.push('M'+a.x+' '+a.y+'h0.001');
  }
  return '<path class="sweep-ink" fill="none" stroke="#357ca9" opacity=".28" stroke-linecap="round" vector-effect="non-scaling-stroke" stroke-width="8" d="'+paths.join('')+'"/>';
}
