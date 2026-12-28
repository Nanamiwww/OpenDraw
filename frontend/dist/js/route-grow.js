// Ctrl+arrow, as in ChemDraw: a reaction arrow on that side of the selected
// structures and a copy of them behind it, selected and ready to be changed
// into the product of the next step. Where that place is taken, the copy goes
// beside it, for another product of the same compound.
import { arrowBox, atomsBox, graphicBox, textBox } from './arrange.js';
import { graphicAtoms } from './graphics.js';
import { chemicalRecord } from './record-declarations.js';
import { tr } from './locale-core.js';

// boxes of everything but the compound itself and what surrounds it
function others(doc, scene, atoms, pad) {
  const list = [], seen = new Set(atoms), own = atomsBox(doc, scene, atoms);
  for (const id of doc.atoms.keys()) if (!seen.has(id)) { const f = doc.fragmentOf(id); f.forEach((x) => seen.add(x)); list.push(atomsBox(doc, scene, f)); }
  for (const id of doc.texts.keys()) list.push(textBox(doc, scene, id));
  for (const id of doc.arrows.keys()) list.push(arrowBox(doc, scene, id));
  for (const g of doc.graphics.values()) {
    const q = !graphicAtoms(g) && graphicBox(doc, scene, g.id);
    if (q && !(q.x1 <= own.x1 && q.y1 <= own.y1 && q.x2 >= own.x2 && q.y2 >= own.y2)) list.push(q);
  }
  return list.filter(Boolean).map((q) => ({ x1: q.x1 - pad, y1: q.y1 - pad, x2: q.x2 + pad, y2: q.y2 + pad }));
}

// Segment vs. the padded ink rectangles. Test the segment itself so an
// inclined arrow can still pass through the open corner of a crowded row.
function crosses([x,y],[u,v],box) {
  let lo=0,hi=1;
  for (const [a,b,l,h] of [[x,u,box.x1,box.x2],[y,v,box.y1,box.y2]]) {
    const d=b-a;
    if (Math.abs(d)<1e-8) {if(a<l||a>h)return false;continue;}
    const s=(l-a)/d,t=(h-a)/d;
    lo=Math.max(lo,Math.min(s,t));
    hi=Math.min(hi,Math.max(s,t));
    if(lo>hi)return false;
  }
  return true;
}

// Try the central line first, then a parallel shaft beside a caption,
// then the neighbouring lanes. Never fall back to an occupied position.
function placement(ux,uy,c,b,bl,from,to,move,across,taken){
  const at=(along,side)=>[c.x+ux*along+Math.abs(uy)*side,c.y+uy*along+Math.abs(ux)*side];
  for(const lane of [0,1,-1,2,-2,3,-3,4,-4,5,-5,6,-6]){
    const side=lane*across, dx=ux*move+Math.abs(uy)*side,dy=uy*move+Math.abs(ux)*side;
    if(taken.some(q=>b.x1+dx<q.x2&&b.x2+dx>q.x1&&b.y1+dy<q.y2&&b.y2+dy>q.y1))continue;
    const lean=Math.sign(side)*across*.3;
    const range=Math.min(1.5*bl,Math.max(.85*bl,(across-1.5*bl)*.48));
    for(const delta of [0,.25,-.25,.5,-.5,.8,-.8,1,-1]){
      const shift=delta*range, tail=at(from,lean+shift),head=at(to,side-lean+shift);
      if(!taken.some(q=>crosses(tail,head,q)))return {tail,head,dx,dy};
    }
  }
  return null;
}

const WAY = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };
export function continueReaction(app, way) {
  const ed = app.editor, doc = app.doc, frags = ed.selectedFragments();
  if (!frags.length) return false;
  ed.finishEditing(true);
  const atoms = new Set(frags.flat()), b = atomsBox(doc, ed.currentScene(), atoms), bl = doc.style.bondLength;
  const bonds = new Set(doc.bondsWithin(atoms).map((x) => x.id));
  const frag = app.extractForCopy({ atoms, bonds, texts: [], arrows: [], graphics: [...doc.graphicsWith(atoms, new Set())] });
  if (!frag) return false;
  // Carry only chemical declarations to the new step. The source record
  // title and inventory fields stay with the original compound. Do not drop
  // a pending stereo / import review. Extraction has already removed the
  // source file name and any private 3D block; insertFragment remaps the IDs.
  frag.records=frag.records.map(chemicalRecord).filter(r=>r.props.length);
  const declared=new Set(frag.records.map(r=>r.id));
  for(const a of frag.atoms)if(!declared.has(a.rec))delete a.rec;
  const [ux, uy] = WAY[way], half = Math.abs(ux) * (b.x2 - b.x1) / 2 + Math.abs(uy) * (b.y2 - b.y1) / 2;
  const c = { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }, gap = bl * 0.8, shaft = bl * 3.25;
  // the number under the structure lies between it and an arrow downwards
  let below = 0;
  if (uy > 0) for (const t of doc.texts.values()) {
    const q = !t.arrowAnchor && ed.currentScene().textGeom.get(t.id)?.box;
    if (q && q.y1 > b.y2 - bl * 0.4 && q.y1 - b.y2 < bl * 3.6 && q.x1 < b.x2 && q.x2 > b.x1) below = Math.max(below, q.y2 - b.y2);
  }
  const from = half + below + gap, to = from + shaft, move = to + gap + half;
  const across = (Math.abs(uy) * (b.x2 - b.x1) + Math.abs(ux) * (b.y2 - b.y1)) + bl * 1.5;
  const taken = others(doc, ed.currentScene(), atoms, bl * 0.3);
  const plan=placement(ux,uy,c,b,bl,from,to,move,across,taken);
  if(!plan){
    app.ui.toast(tr('周围空间不足，请移开相邻对象后重试'),'info');
    return false;
  }
  try{
    if(!app.history.run(()=>{
      doc.addArrow(...plan.tail,...plan.head,{kind:'arrow'});
      const made=doc.insertFragment(frag,plan.dx,plan.dy);
      ed.clearSelection(false);
      for(const id of made.atoms)ed.sel.atoms.add(id);
      for(const id of made.bonds)ed.sel.bonds.add(id);
    }))return false;
  }catch(error){
    app.ui.toast(error.message||tr('选区无法完整复制'),'err');
    return false;
  }
  ed.selectionChanged();
  ed.requestRender();
  ed.revealBox(atomsBox(doc, ed.currentScene(), ed.selectedAtomIds()), 36);
  return true;
}
