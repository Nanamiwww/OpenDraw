import {pointSegDist} from './util.js';
import {itemsBBox} from './render.js';

// Multi-structure sheets already benefit at a few dozen small molecules.
// The editor still falls back to a full scene for broad or unsafe edits.
export const CACHE_ATOM_COUNT = 128;

// At high magnification a wide wedge or the outer stroke of a triple
// bond may be tens of pixels from its axis. Pick the actual ink while
// keeping the same short pointing tolerance in otherwise empty space.
const boxes=new WeakMap();
function bounds(g) {
  if (!g?.items?.length) return null;
  if (!boxes.has(g)) boxes.set(g,itemsBBox(g.items));
  return boxes.get(g);
}
export function inBondGap(g,p) {
  return g?.cutBands?.some(({nx,ny,lo,hi})=>{
    const t=nx*p.x+ny*p.y;
    return lo<t && t<hi;
  })??false;
}
export function inkDistance(g,p,radius) {
  const b=bounds(g);
  if (!b || p.x<b.x1-radius || p.x>b.x2+radius ||
      p.y<b.y1-radius || p.y>b.y2+radius) return Infinity;
  let best=Infinity;
  for (const it of g.items) {
    const half=(it.w||0)/2;
    if (it.t==='line') {
      best=Math.min(best,pointSegDist(p,{x:it.x1,y:it.y1},{x:it.x2,y:it.y2}).d-half);
    } else if (it.t==='polyline' || it.t==='poly') {
      const pts=it.pts, closed=it.t==='poly';
      let inside=false;
      for (let i=closed ? 0 : 2,j=closed ? pts.length-2 : 0; i<pts.length; j=i,i+=2) {
        const a={x:pts[j],y:pts[j+1]}, z={x:pts[i],y:pts[i+1]};
        if (closed && (a.y>p.y)!==(z.y>p.y) && p.x<(z.x-a.x)*(p.y-a.y)/(z.y-a.y)+a.x) inside=!inside;
        best=Math.min(best,pointSegDist(p,a,z).d-half);
      }
      if (inside) return 0;
    }
  }
  return Math.max(0,best);
}

// Narrow the hit-test candidates, preserving document order and the editor's
// exact distance checks (including labels, very long bonds and tie breaks).
export class Cells {
  constructor(size){
    this.size=size;this.rows=new Map();this.outside=[];this.serial=0;
  }
  add(value,x1,y1,x2,y2){
    const size=this.size,row={value,rank:this.serial++};
    const left=Math.floor(x1/size),right=Math.floor(x2/size),top=Math.floor(y1/size),bottom=Math.floor(y2/size);
    if(![left,right,top,bottom].every(Number.isSafeInteger)||left>right||top>bottom||
        (right-left+1)*(bottom-top+1)>48){this.outside.push(row);return;}
    for(let i=top;i<=bottom;i++){
      if(!this.rows.has(i))this.rows.set(i,new Map());
      const line=this.rows.get(i);
      for(let j=left;j<=right;j++){
        if(!line.has(j))line.set(j,[]);
        line.get(j).push(row);
      }
    }
  }
  at(p,radius){
    const size=this.size;
    const left=Math.floor((p.x-radius)/size),right=Math.floor((p.x+radius)/size);
    const top=Math.floor((p.y-radius)/size),bottom=Math.floor((p.y+radius)/size);
    if(![left,right,top,bottom].every(Number.isSafeInteger)||(right-left+1)*(bottom-top+1)>96)return null;
    // A single cell is already in document order. Common when magnified.
    if(!this.outside.length && left===right && top===bottom)
      return this.rows.get(top)?.get(left)?.map(r=>r.value) ?? [];
    const result=new Set(this.outside);
    for(let i=top;i<=bottom;i++){
      const line=this.rows.get(i);
      if(!line)continue;
      for(let j=left;j<=right;j++){
        const matches=line.get(j);
        if(matches)for(const r of matches)result.add(r);
      }
    }
    return [...result].sort((a,b)=>a.rank-b.rank).map(r=>r.value);
  }
}
function build(editor){
  const size=Math.max(1,editor.bl*2);
  const atoms=new Cells(size),bonds=new Cells(size);
  for(const a of editor.doc.atoms.values()){
    const L=editor.scene?.labels.get(a.id),b=L&&!L.hidden&&L.box;
    if(b)atoms.add(a,Math.min(a.x,b.x1-1),Math.min(a.y,b.y1-1),Math.max(a.x,b.x2+1),Math.max(a.y,b.y2+1));
    else atoms.add(a,a.x,a.y,a.x,a.y);
  }
  for(const b of editor.doc.bonds.values()){
    const [a,z]=editor.bondLine(b);
    const box=bounds(editor.scene?.bondGeom?.get(b.id));
    bonds.add(b,Math.min(a.x,z.x,box?.x1??a.x),Math.min(a.y,z.y,box?.y1??a.y),
      Math.max(a.x,z.x,box?.x2??a.x),Math.max(a.y,z.y,box?.y2??a.y));
  }
  return {atoms,bonds};
}
// Erasing changes implicit hydrogen labels, clips neighbouring bonds and
// may uncover objects. Keep the target map from pointer-down until release.
// Erasure removes entries without moving the original points. Retain those
// entries and the rendered geometry, not an extra copy of the project data.
export function eraserTargets(editor){
  const {doc,scene}=editor,adj=doc.adjacency();
  const index=doc.atoms.size>=CACHE_ATOM_COUNT ? hitCandidates(editor)??build(editor) : null;
  return {
    scene,index,bondIdsOf:id=>adj.get(id)??[],
    atoms:new Map(doc.atoms),bonds:new Map(doc.bonds),texts:new Map(doc.texts),
    arrows:new Map(doc.arrows),graphics:new Map(doc.graphics)
  };
}

const cache=new WeakMap();
export function hitCandidates(editor){
  const doc=editor.doc;
  if(doc.atoms.size<CACHE_ATOM_COUNT||editor.history?.pending)return null;
  const prev=cache.get(doc);
  // A single hit after an edit costs less than a rebuild. Never cache a
  // moving preview or a scene carried over from a different document.
  if(!editor.scene||editor.scene.doc!==doc||editor.scene.version!==doc.version)return null;
  if(prev&&prev.scene===editor.scene&&prev.version===doc.version)return prev.index??=build(editor);
  cache.set(doc,{scene:editor.scene,version:doc.version});
  return null;
}
