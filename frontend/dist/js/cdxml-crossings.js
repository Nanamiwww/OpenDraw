// CrossingBonds is an undirected list. Only the graphical Z property
// establishes front/back order. Neither encodes a stereochemical mark.
import {crossingLevel,crossingPairs} from './bond-crossings.js';

export function crossingAttributes(doc,scene,bondId){
  const links=new Map(),levels=new Set([0]);
  const level=id=>crossingLevel(doc.bonds.get(id));
  const link=(id,to)=>{
    if(!links.has(id))links.set(id,[]);
    links.get(id).push(to);
    levels.add(level(id));
  };
  // Use the selected scene after clipping. Never emit a pointer into an
  // omitted structure, a protected stereo stroke, or a stale former gap.
  for(const {front,rear} of crossingPairs(scene)){
    if(level(front)<=level(rear))continue;
    link(front,rear);link(rear,front);
  }
  // Preserve ties and the automatic zero level in the signed CDX INT16.
  const sorted=[...levels].sort((a,b)=>a-b),zero=sorted.indexOf(0);
  const rank=new Map(sorted.map((n,i)=>[n,i-zero]));
  return bond=>{
    const peers=links.get(bond.id);
    if(!peers)return '';
    const ids=peers.map(id=>bondId(doc.bonds.get(id)));
    return ' Z="'+rank.get(level(bond.id))+'" CrossingBonds="'+ids.join(' ')+'"';
  };
}

export function restoreCrossings(doc,scene,levels,rebuild,ctx){
  if(!levels.size)return scene;
  const level=id=>levels.get(id)||0,wanted=[];
  // CrossingBonds may be absent, redundant, or stale. Re-derive eligible
  // pairs geometrically. Arbitrary object stacking on unrelated bonds
  // must not become a hidden override when the user later moves an atom.
  for(const {front,rear} of crossingPairs(scene)){
    const a=level(front),b=level(rear);
    if(a===b)continue;
    if(a)doc.bonds.get(front).crossingOrder=a;
    if(b)doc.bonds.get(rear).crossingOrder=b;
    wanted.push(a>b?[front,rear]:[rear,front]);
  }
  if(!wanted.length)return scene;
  doc.touch();
  const after=rebuild();
  const visible=new Set(crossingPairs(after).map(({front,rear})=>front+'/'+rear));
  if(wanted.some(([front,rear])=>!visible.has(front+'/'+rear)))ctx.note('bond');
  return after;
}
