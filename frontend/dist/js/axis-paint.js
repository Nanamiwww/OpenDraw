import {layoutText} from './caption-layout.js';
import {stereoElement,isAxisField,stereoPair} from './stereo-axes.js';
import {recordDeclaration} from './record-declarations.js';
import {unionBox} from './util.js';

// Lightweight drawing check. Stale assignments must not turn into an
// apparently valid mark on another molecule after the user edits a record.
export function axisSites(doc,an,ids){
  if(ids.length>200||ids.some(i=>an.info.get(i)?.err||doc.atoms.get(i).mdlRelative))return;
  const map=new Map(),at=[];
  for(const i of ids){
    const a=doc.atoms.get(i);
    if(a.el==='H'&&!a.iso&&!a.charge&&!a.rad)continue;
    map.set(i,at.length);
    at.push({...a,h:an.info.get(i)?.h||0,nb:[]});
  }
  for(const b of doc.bondsWithin(new Set(ids))){
    if(['either','wavy','wedge','hashw'].includes(b.stereo))return;
    const i=map.get(b.a),j=map.get(b.b);
    if(i==null||j==null){if(at[i??j])at[i??j].h++;continue;}
    at[i].nb.push({to:j,o:b.order});
    at[j].nb.push({to:i,o:b.order});
  }
  const target=stereoElement({at});
  if(target)target.atomIds=target.sites.map(i=>at[i].id);
  if(target?.perimeter){const map=at.map(a=>a.id);target.ids=target.perimeter.map(i=>map[i]);}
  return target;
}
// A conventional parallel projection has two faces on each phenyl
// ring. For the Sp example on CCS p. 289, with substituent at lower
// right, the lower rails face the viewer. Mirroring an existing drawing
// must move the emphasis to the opposite face (same named configuration).
function planeWeight(doc,ids,m,code,weights){
  const key=m.slice(0,12).findIndex(i=>doc.neighbors(i).some(n=>!m.includes(n.atom.id)));
  if(key<0||m.some(i=>doc.atoms.get(i).tilt))return;
  const xy=i=>doc.atoms.get(m[i]), s=key<6?0:6;
  const p=xy(s), q=xy(s+3), o=xy(6-s);
  const dx=p.x-q.x,dy=p.y-q.y;
  const u=p.x-o.x,v=p.y-o.y;
  const size=dx*dx+dy*dy;
  if(Math.abs(u*dy-v*dx)<.2*size||Math.abs(dx*u+dy*v)>.24*size)return;
  for(const k of [0,6]){
    const a=xy(k),b=xy(k+3),ux=a.x-b.x,uy=a.y-b.y;
    if(Math.hypot(ux-dx,uy-dy)>.2*Math.sqrt(size))return;
  }
  const side=(i,base)=>dx*(xy(i).y-xy(base).y)-dy*(xy(i).x-xy(base).x);
  const end=[1,5].includes(key%6)?1:-1;
  const near=(code==='Sp'?1:-1)*end*Math.sign(dx*v-dy*u)*Math.sign(side(key,s));
  for(const b of doc.bondsWithin(new Set(ids))){
    const i=m.indexOf(b.a),j=m.indexOf(b.b);
    if(i<0||j<0||i>=12||j>=12)continue;
    const base=i<6?0:6;
    if(near*(side(i,base)+side(j,base))>.05*size)
      weights.set(b.id,b.order===2?1.55:2.15);
  }
}
export function drawingAxes(doc,an,only) {
  if(!doc.records.size)return;
  const fields=new Map();
  for(const r of doc.records.values()){
    const c=recordDeclaration(r);
    if(c&&isAxisField(c.field))fields.set(r.id,c);
  }
  if(!fields.size)return;
  const marked=[];
  for(const group of doc.recordGroups()){
    const c=fields.get(group.rec);
    if(!c||group.frags.length!==1)continue;
    const ids=group.frags[0];
    if(only&&ids.some(i=>!only.atoms.has(i)))continue;
    if(ids.some(i=>doc.atoms.get(i).rec!==group.rec))continue;
    const target=axisSites(doc,an,ids);
    if(target?.field!==c.field)continue;
    marked.push({ids,code:stereoPair(c.value)[1],target});
  }
  if(!marked.length)return;
  const weights=new Map();
  for(const {target,ids,code} of marked)
    if(target.kind==='plane')planeWeight(doc,ids,target.ids,code,weights);
  return {weights,marked};
}
export function paintAxes(doc,axes,items,itemBox){
  const {marked}=axes;
  const boxes=[],local=new Map();
  for(const it of items){
    const b=itemBox(it);if(!b)continue;
    boxes.push(b);
    if(it.ref?.startsWith('a')||it.ref?.startsWith('b'))local.set(it.ref,unionBox(local.get(it.ref)||null,b));
  }
  for(const {ids,code} of marked){
    let box=null;
    const add=b=>{if(b)box=unionBox(box,b);};
    for(const id of ids)add(local.get('a'+id));
    for(const b of doc.bondsWithin(new Set(ids)))add(local.get('b'+b.id));
    if(!box)continue;
    const a=doc.atoms.get(ids[0]),size=doc.styleOf(a).captionSize, pad=0.32*size;
    const stamp={sid:a.sid,id:'ax'+ids[0],size,align:'left',italic:true,chem:true,
      text:'('+code[0]+(code[1]?'_{'+code[1]+'}':'')+')'};
    const d=layoutText(doc,{...stamp,x:0,y:0}).box;
    let chosen, best=Infinity;
    const {x1,x2,y1,y2}=box;
    for(const [x,y] of [[x1,y1],[x2-d.x2,y1],[x1,y2-d.y2],[x2-d.x2,y2-d.y2],
      [x1,y1-d.y2-pad],[x2-d.x2,y1-d.y2-pad],[x1-d.x2-pad,y1],[x2+pad,y1],[x1,y2+pad]]){
      const label=layoutText(doc,{...stamp,x,y}),r=label.box;
      const cost=boxes.reduce((t,b)=>t+Math.max(0,Math.min(r.x2+pad,b.x2)-Math.max(r.x1-pad,b.x1))*
          Math.max(0,Math.min(r.y2+pad,b.y2)-Math.max(r.y1-pad,b.y1)),0);
      if(cost<best){chosen=label;best=cost;}
      if(!cost)break;
    }
    boxes.push(chosen.box);
    for(const it of chosen.items){it.ref='a'+ids[0];it.axis=code;items.push(it);}
  }
}
