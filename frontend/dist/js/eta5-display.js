// Paper depiction of a declared bis(η5-Cp) sandwich. Only the display
// list uses a ring circle and centroid line. Individual charges and
// double bonds stay on the editable atoms and in the exported SDF.
import {cpCycle,isEta5,metallocenes} from './naming-metallocenes-r22.js';
import {declaredScopes} from './record-declarations.js';
import {analyze} from './chem.js';

function core(doc,ids,an) {
  const index=new Map(ids.map((id,i)=>[id,i]));
  const array=ids.map(id=>doc.atoms.get(id));
  if(array.some(a=>a.iso||a.rad||a.label||an.info.get(a.id)?.err))return;
  const at=array.map(a=>({el:a.el,charge:a.charge||0,h:an.info.get(a.id)?.h,
    nb:doc.neighbors(a.id).map(x=>({to:index.get(x.atom.id),o:x.bond.order,b:x.bond}))}));
  if(at.some(a=>a.nb.some(b=>b.to==null||![1,2,3].includes(b.o))))return;
  const metal=array.find(a=>metallocenes.has(a.el)&&a.charge===2&&!doc.degree(a.id));
  if(!metal||an.info.get(metal.id)?.h||at.filter(a=>a.charge).length!==3)return;
  const cp=at.flatMap((a,i)=>a.charge===-1?[cpCycle(at,i)]:[]);
  if(cp.length!==2||cp.some(c=>!c)||new Set(cp.flat()).size!==10)return;
  const ringBonds=[];
  for(const c of cp)for(const i of c)for(const b of at[i].nb){
    if(b.b.stereo||(!c.includes(b.to)&&b.o!==1))return;
    if(c.includes(b.to)&&i<b.to)ringBonds.push(b.b.id);
  }
  const covered=new Set(cp.flat());
  for(const i of covered)for(const b of at[i].nb)covered.add(b.to);
  if(covered.size!==at.length-1)return;
  return {metal,rings:cp.map(c=>c.map(i=>array[i])),ringBonds};
}
const center=ring=>({x:ring.reduce((x,a)=>x+a.x,0)/5,y:ring.reduce((y,a)=>y+a.y,0)/5});
const angle=(c,a)=>Math.atan2(a.y-c.y,a.x-c.x);

// New insertions only. Never change the supplied coordinates of native
// drawings or an imported MOL/SDF, nor rotate one arm of a tethered ligand.
export function arrangeEta5(doc,ids) {
  const scopes=declaredScopes(doc,ids);
  if(scopes.length!==1||!isEta5(scopes[0].claim)||scopes[0].mixed||scopes[0].atoms.length!==ids.length)return;
  const group=core(doc,ids,analyze(doc));
  if(!group)return;
  const {metal,rings}=group,fragments=doc.fragments(ids);
  const bl=doc.styleOf(metal).bondLength;
  if(fragments.length===3) {
    const order=rings.map(r=>({r,f:fragments.find(f=>f.includes(r[0].id))})).sort((a,b)=>b.f.length-a.f.length);
    let offset=1.94*bl;
    const transformed=order.map(({r,f},j)=>{
      const c=center(r),side=j?1:-1;
      const seed=r.find(a=>doc.degree(a.id)===3)||r[0];
      const theta=(doc.degree(seed.id)===3?side*Math.PI/10:side*Math.PI/2)-angle(c,seed);
      const cos=Math.cos(theta),sin=Math.sin(theta);
      return f.map(id=>{
        const a=doc.atoms.get(id),x=a.x-c.x,y=a.y-c.y,dx=x*cos-y*sin,dy=x*sin+y*cos;
        if(Math.abs(dx)<1.25*bl)offset=Math.max(offset,1.05*bl-side*dy);
        return {a,dx,dy,side};
      });
    });
    for(const {a,dx,dy,side} of transformed.flat()){
      a.x=metal.x+dx;a.y=metal.y+side*offset+dy;
    }
  } else if(!arrangeBridge(doc,group,ids,bl)) {
    const [a,b]=rings.map(center);
    metal.x=(a.x+b.x)/2;metal.y=(a.y+b.y)/2;
  }
  doc.touchGeometry();
}

// A simple -(CH2)n- tether should run outside the sandwich, never
// through the metal label. Both Cp rings keep their existing orientation.
function arrangeBridge(doc,{metal,rings},ids,bl){
  const ringIds=new Set(rings.flat().map(a=>a.id));
  const anchors=rings.map(c=>c.filter(a=>doc.degree(a.id)===3));
  if(anchors.some(l=>l.length!==1))return false;
  const [start,finish]=anchors.map(l=>l[0]);
  const chain=[],used=new Set([start.id]);
  let v=start;
  while(v!==finish){
    const next=doc.neighbors(v.id).find(x=>!used.has(x.atom.id)&&(!ringIds.has(x.atom.id)||x.atom===finish));
    if(!next||next.bond.order!==1)return false;
    v=next.atom;
    if(v===finish)break;
    if(v.el!=='C'||doc.degree(v.id)!==2||chain.length===8)return false;
    chain.push(v);used.add(v.id);
  }
  if(!chain.length||chain.length+11!==ids.length)return false;
  const height=bl*Math.max(1.88,1.12+.435*(chain.length-1));
  for(const [j,ring] of rings.entries()){
    const side=j?1:-1,c=center(ring);
    const theta=-side*.3*Math.PI-angle(c,anchors[j][0]);
    const cos=Math.cos(theta),sin=Math.sin(theta);
    for(const a of ring){
      const x=a.x-c.x,y=a.y-c.y;
      a.x=metal.x+x*cos-y*sin;
      a.y=metal.y+side*height+x*sin+y*cos;
    }
  }
  chain.forEach((a,i)=>{
    a.x=metal.x+(1.38+.5*(i%2))*bl;
    a.y=metal.y+(i-(chain.length-1)/2)*.87*bl;
  });
  return true;
}

export function etaDepictions(doc,an,only){
  if(!doc.records.size)return;
  const result={neutral:new Set(),bonds:new Set(),groups:[]};
  for(const scope of declaredScopes(doc,only?.atoms)){
    if(!isEta5(scope.claim)||scope.mixed||only&&!scope.atoms.every(id=>only.atoms.has(id)))continue;
    const group=core(doc,scope.atoms,an);
    if(!group||only?.bonds&&group.ringBonds.some(id=>!only.bonds.has(id)))continue;
    const {metal,rings}=group;
    const faces=rings.map(r=>{
      const p=center(r);
      const radius=Math.min(...r.map(a=>Math.hypot(a.x-p.x,a.y-p.y)));
      const distance=Math.hypot(metal.x-p.x,metal.y-p.y);
      return {...p,radius,distance};
    });
    if(faces.some(p=>p.radius<=.1||p.distance<p.radius+doc.styleOf(metal).labelSize*.7))continue;
    result.neutral.add(metal.id);
    for(const r of rings)for(const a of r)result.neutral.add(a.id);
    for(const b of group.ringBonds)result.bonds.add(b);
    result.groups.push({metal,faces});
  }
  return result.groups.length?result:null;
}
export function centroidLines(doc,groups,labels,items,ink){
  for(const {metal:m,faces} of groups){
    const st=doc.styleOf(m),w=st.lineWidth,box=labels.get(m.id)?.box;
    for(const p of faces) {
      const dx=(p.x-m.x)/p.distance,dy=(p.y-m.y)/p.distance;
      const toX=(dx>0?box?.x2-m.x:m.x-box?.x1)/Math.max(1e-5,Math.abs(dx));
      const toY=(dy>0?box?.y2-m.y:m.y-box?.y1)/Math.max(1e-5,Math.abs(dy));
      const gap=(box?Math.max(0,Math.min(toX,toY)):st.labelSize*.52)+w*2.1;
      items.push({t:'circle',cx:p.x,cy:p.y,r:p.radius*.60,stroke:ink,w,ref:'a'+m.id});
      if(gap<p.distance)items.push({t:'line',x1:m.x+gap*dx,y1:m.y+gap*dy,x2:p.x,y2:p.y,
        w,c:ink,cap:'round',ref:'a'+m.id});
    }
  }
}
