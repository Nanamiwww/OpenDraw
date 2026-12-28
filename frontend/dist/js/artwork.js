import {normalizeTextRuns} from './text-runs.js';
import {viewIndex} from './perspective.js';
import {median} from './util.js';
import {objectsOn} from './cleanup-objects.js';
import {labelRoom} from './label-places.js';
import {buildScene} from './render.js';
import {reflowTransformedNames} from './name-layout.js';
import {tr} from './locale-core.js';

// Each caller supplies a complete connected component. Measure a tilted
// molecule on its front plane, then scale the editable paper coordinates
// uniformly. Visiting each outgoing edge once avoids rescanning every bond
// on the sheet for every molecule. Open label spacing after assigning styles.
export function scaleArtworkFragment(doc,ids,front,style,scale=1,origin=null){
  const target=style.bondLength, tilted=front.has(ids[0]);
  let room=tilted?null:labelRoom(doc,ids,{forStyle:true});
  // Measure the point representation without changing any paper coordinates.
  // Even closing and reopening the very same multi-port label would round them.
  const points=tilted?front:(room?.closed??doc.atoms);
  const atoms=[],bonds=[],lengths=[],backbone=[];
  let x=0,y=0,extent=0;
  for(const id of ids){
    const atom=doc.atoms.get(id),point=points.get(id);
    // A tilted fragment scales around its paper centre, not the front plane.
    const centre=room?point:atom;
    atoms.push(atom);x+=centre.x;y+=centre.y;
    extent=Math.max(extent,Math.abs(point.x),Math.abs(point.y));
    for(const bid of doc.bondIdsOf(id)){
      const b=doc.bonds.get(bid);
      if(b.a!==id)continue;
      const a=points.get(id),q=points.get(b.b);
      lengths.push(Math.hypot(a.x-q.x,a.y-q.y));
      if(room && !room.labelled.has(id) && !room.labelled.has(b.b))backbone.push(lengths.at(-1));
      bonds.push(b);
    }
  }
  // A pair of ordinary bonds gives an independent length reference.
  // Use it for the backbone and leave room to translate a whole branch
  // beyond a printed abbreviation without stretching the other bonds.
  const separate=backbone.length>=2;
  const length=median(separate?backbone:lengths);
  const measured=length>1e-6&&Number.isFinite(length);
  // Subtracting two distant paper coordinates limits the precision of the
  // measured length. This bound applies only to automated normalization.
  const tolerance=Math.max(1e-12*target,8*Number.EPSILON*extent);
  // A label spanning a ring cannot open either arm independently.
  // The new distance between its printed ports fixes the common scale.
  const k=room?.inRing?1:measured?(Math.abs(target-length)<=tolerance?1:target/length):scale;
  const move=origin&&scale!==1;
  const resize=!!move||k!==1;
  const unchanged=room&&!move&&atoms.every(atom=>{
    if(!atom.label)return true;
    const old=doc.styleOf(atom);
    return old.labelFont===style.labelFont&&old.labelSize===style.labelSize&&old.bondLength===target&&
      (!atom.nick?.links||(old.marginWidth===style.marginWidth&&old.lineWidth===style.lineWidth));
  });
  if(unchanged&&!resize)room=null;
  x/=atoms.length;y/=atoms.length;
  const cx=move?origin.x+(x-origin.x)*scale:x,cy=move?origin.y+(y-origin.y)*scale:y;
  if(!room&&resize){
    for(const p of atoms){p.x=cx+(p.x-x)*k;p.y=cy+(p.y-y)*k;}
  }
  // Restyle first, then measure label widths at the original bond angles.
  const reflow=room?()=>room.rescale((p,factor)=>{
    return move||factor!==1?{x:cx+(p.x-x)*factor,y:cy+(p.y-y)*factor}:p;
  },{k,unchanged,separate,target}):null;
  return {atoms,bonds,reflow,resize};
}

// Keep the centre and orientation of every structure. This does not run
// coordinate generation or infer connectivity. Scripts and emphases survive.
export function normalizeArtwork(doc,only){
  const follow=objectsOn(doc,[...only.atoms]),style=doc.style;
  const view=viewIndex(doc);
  const all=doc.fragments(only.atoms);
  const membership=new Set(only.atoms);
  for(const b of doc.bonds.values())if(membership.has(b.a)!==membership.has(b.b))
    throw Error(tr('请选择完整结构，同一记录中的组分需一起排版。'));
  let rearranged=false;
  for(const ids of all){
    const {atoms,bonds,reflow,resize}=scaleArtworkFragment(doc,ids,view,style);
    if(reflow||resize||atoms.some(a=>a.sid)||bonds.some(b=>b.sid))rearranged=true;
    for(const p of atoms)delete p.sid;
    for(const b of bonds)delete b.sid;
    reflow?.();
    for(const p of atoms)if(Math.abs(p.x)>1e7||Math.abs(p.y)>1e7)
      throw Error(tr('排版范围过大，请减少结构数量或间距。'));
  }
  for(const id of only.texts){
    const t=doc.texts.get(id);
    if(!t)continue;
    if(!t.panelFor)t.size=null;
    delete t.font;delete t.sid;
    if(t.runs){
      const runs=normalizeTextRuns(t.text,t.runs.map(({font,size,...rest})=>rest));
      if(runs.length)t.runs=runs;else delete t.runs;
    }
  }
  for(const k of ['arrows','graphics'])for(const id of only[k]){
    const o=doc[k].get(id);if(o)delete o.sid;
  }
  doc.pruneStyles();doc.touch();
  if(rearranged)follow();
  reflowTransformedNames(doc,buildScene(doc),only.atoms);
}
