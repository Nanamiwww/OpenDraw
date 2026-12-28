// Screen-independent atom numbers for analytical previews and vector export.
// Search in the largest angular gap first. A direction alone cannot account
// for a long H label, an isotope or an adjacent numbering label.
import {itemsBBox} from './render.js';

const overlap=(a,b)=>a.x1<b.x2&&a.x2>b.x1&&a.y1<b.y2&&a.y2>b.y1;
function crosses(b,left,right) {
  let lo=0,hi=1;
  for(const k of ['x','y']){
    const d=right[k]-left[k],a=b[k+'1']-left[k],z=b[k+'2']-left[k];
    if(Math.abs(d)<1e-8){if(a>0||z<0)return false;continue;}
    lo=Math.max(lo,Math.min(a/d,z/d));hi=Math.min(hi,Math.max(a/d,z/d));
    if(hi<lo)return false;
  }
  return true;
}
function openAngle(doc,id,atoms) {
  const centre=doc.atoms.get(id);
  const angles=doc.neighbors(id).filter(v=>atoms.has(v.atom.id))
    .map(v=>Math.atan2(v.atom.y-centre.y,v.atom.x-centre.x)).sort((a,b)=>a-b);
  let preferred=-Math.PI/2,max=0;
  for(let i=0;i<angles.length;i++){
    const end=angles[i+1]??angles[0]+2*Math.PI;
    if(end-angles[i]>max){max=end-angles[i];preferred=(angles[i]+end)/2;}
  }
  return preferred;
}

export function annotationLayout(doc,scene,atoms,bonds) {
  const len=doc.style.bondLength,occupied=[],segments=[],positions=[];
  for(const id of atoms){
    const a=doc.atoms.get(id);
    positions.push(a);
    for(const item of scene.labels.get(id)?.items||[]){
      const box=itemsBBox([item]);
      if(box)occupied.push(box);
    }
  }
  // The inner line of an aromatic or double bond is offset from its
  // centreline. Also reserve the visible axes and stereo annotations.
  for(const item of scene.items||[]){
    if(item.axis){
      const box=itemsBBox([item]);if(box)occupied.push(box);
    }
    if(item.t!=='line'||item.w>len*.18||!item.ref?.startsWith('b'))continue;
    const {x1,y1,x2,y2}=item;
    segments.push({a:{x:x1,y:y1},z:{x:x2,y:y2},
      x1:Math.min(x1,x2),x2:Math.max(x1,x2),y1:Math.min(y1,y2),y2:Math.max(y1,y2)});
  }
  for(const id of bonds){
    const b=doc.bonds.get(id);
    if(!b||!atoms.has(b.a)||!atoms.has(b.b))continue;
    const a=doc.atoms.get(b.a),z=doc.atoms.get(b.b);
    segments.push({a,z,x1:Math.min(a.x,z.x),x2:Math.max(a.x,z.x),y1:Math.min(a.y,z.y),y2:Math.max(a.y,z.y)});
  }
  return (a,text,size)=>{
    const start=openAngle(doc,a.id,atoms);
    const hw=size*(String(text).length*.30+.16)+len*.045,hh=size*.51+len*.065;
    const reach=2.4*len+hw;
    const area={x1:a.x-reach,x2:a.x+reach,y1:a.y-reach,y2:a.y+reach};
    const labels=occupied.filter(q=>overlap(q,area));
    const lines=segments.filter(q=>overlap(q,area));
    const others=positions.filter(t=>t!==a&&Math.hypot(t.x-a.x,t.y-a.y)<reach);
    const base=scene.labels.get(a.id)?.hidden===false?.69:.49;
    let best=null;
    for(const distance of [base,base+.12,base+.25,base+.42,base+.65,base+.92]){
      if(best && distance>best.cost)break;
      for(let i=0;i<24;i++){
        const delta=Math.ceil(i/2)*Math.PI/12;
        const angle=start+(i%2?delta:-delta),x=a.x+len*distance*Math.cos(angle),y=a.y+len*distance*Math.sin(angle);
        const bounds={x1:x-hw,x2:x+hw,y1:y-hh,y2:y+hh};
        let cost=distance+.13*delta;
        if(best&&cost>=best.cost)continue;
        for(const box of labels)if(overlap(bounds,box))cost+=12;
        if(best&&cost>=best.cost)continue;
        for(const line of lines)if(crosses(bounds,line.a,line.z))cost+=5;
        for(const t of others) {
          const d=Math.hypot(t.x-x,t.y-y)/len;
          if(d<distance)cost+=Math.min(1.4,2*(distance-d));
          if(d<.28)cost+=4;
        }
        if(!best||cost<best.cost)best={x,y,cost,bounds};
      }
    }
    occupied.push(best.bounds);
    return best;
  };
}
