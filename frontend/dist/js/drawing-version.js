import {viewIndex,depthWeight} from './perspective.js';
import {NUM_RANGE} from './styles.js';

// Use the smallest reader which preserves both objects and edit semantics.
// Called on a live model (maps) and on a sanitized standalone copy (arrays).
export const V1_ARROWS=['arrow','equil','resonance','retro','curved','fishhook','noreact','dashed'];
export const V2_MARK=['grp','z','cdLabel','arrowAnchor'];
const V2_ATOM=['color','hl','lp','nick','grp','tilt','cdElements','cdAutoH','valenceH'];
const V2_BOND=['color','hl','ends','cdBond','crossingOrder'];
// Arrow ink and the head side of straight fishhooks predate schema 2.
const V2_ARROW=['grp','z','bias'];
const usesAny=(items,keys)=>{
  for(const o of items.values())for(const k of keys)if(o[k]!==undefined)return true;
  return false;
};
export function drawingVersion(d){
  if(d.dataGroups?.length||d.repeatUnits?.length||d.graphics?.size||d.graphics?.length||
     usesAny(d.atoms,V2_ATOM)||usesAny(d.bonds,V2_BOND)||usesAny(d.texts,V2_MARK)||
     usesAny(d.arrows,V2_ARROW))return 2;
  for(const r of d.arrows.values())if(!V1_ARROWS.includes(r.kind))return 2;
  return 1;
}

// Work only on a detached copy. A partial selection has a different centre
// and depth range, so its own inverse projection would change stroke widths.
function fixStrokes(out,index,components){
  const [min,max]=NUM_RANGE.lineWidth;
  let serial=0;
  const used=new Map();
  for(const [i,b] of out.bonds.entries()){
    if(!components.has(b.a))continue;
    const weight=depthWeight(index,b);
    if(weight===1)continue;
    const base=b.sid&&Object.hasOwn(out.styles,b.sid)?out.styles[b.sid]:out.style,lineWidth=base.lineWidth*weight;
    if(!(lineWidth>=min&&lineWidth<=max))return false;
    const key=(b.sid||'')+'/'+lineWidth;
    let sid=used.get(key);
    if(!sid){
      do{sid='view_'+(++serial);}while(Object.hasOwn(out.styles,sid));
      out.styles[sid]={...base,lineWidth};used.set(key,sid);
    }
    out.bonds[i]={...b,sid};
  }
  return true;
}

function componentsOf(doc,ids){
  const all=new Set();
  for(const id of ids)if(!all.has(id))for(const member of doc.fragmentOf(id))all.add(member);
  return all;
}

// Full selected molecules retain their editable view, including when a
// second, disconnected molecule in the same selection was cut in half.
export function fixPartialViews(fragment,doc,boundary){
  if(!boundary.size)return true;
  const index=viewIndex(doc);
  if(!index.size&&!fragment.atoms.some(a=>a.tilt))return true;
  const split=componentsOf(doc,boundary);
  for(const a of fragment.atoms)if(split.has(a.id))delete a.tilt;
  return fixStrokes(fragment,index,split);
}

// Compatibility copies also detach complete views and linked captions.
// Skip components already detached by extraction to avoid double weighting.
export function fixedPaperCopy(drawing,doc){
  if(drawing.version===1)return drawing;
  const out={...drawing,atoms:drawing.atoms.map(({tilt,...a})=>a),
    texts:drawing.texts.map(({arrowAnchor,...t})=>t)};
  out.version=drawingVersion(out);
  if(out.version!==1)return null;
  const views=drawing.atoms.filter(a=>a.tilt).map(a=>a.id);
  if(!views.length)return out;
  out.styles={...drawing.styles};
  out.bonds=drawing.bonds.slice();
  return fixStrokes(out,viewIndex(doc),componentsOf(doc,views))?out:null;
}
