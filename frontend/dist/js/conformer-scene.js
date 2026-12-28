// Orthographic ray intersections with spheres and finite cylinders. A single
// depth buffer resolves crossings even in a WebView without GPU acceleration.
import { sub,dot,cross,norm,geometryValue } from './conformer-data.js';
import {drawOverlays,chargeColor,potentialPoints} from './orbital-annotations.js';
import { tr } from './locale-core.js';

const colors={
  C:[69,82,95],H:[221,227,233],O:[212,55,48],N:[40,93,189],S:[222,170,24],
  F:[78,182,94],Cl:[44,155,66],Br:[158,65,35],I:[115,64,168],P:[233,119,34],
  B:[212,138,121],Si:[165,139,117],
};
const radius={H:1.2,C:1.7,O:1.52,N:1.55,S:1.8,Cl:1.75,F:1.47,Br:1.85,I:1.98,P:1.8};
const initial=()=>[[1,0,0],[0,1,0],[0,0,1]];
export function turnAxes(matrix,dx,dy){
  const a=Math.hypot(dx,dy);
  if(a<1e-8)return matrix;
  const axis=[dy/a,dx/a,0],c=Math.cos(a),s=Math.sin(a);
  const rotated=[0,1,2].map(i=>{
    const row=matrix.map(r=>r[i]),v=cross(axis,row),u=dot(row,axis)*(1-c);
    return row.map((x,j)=>x*c+s*v[j]+u*axis[j]);
  });
  return [0,1,2].map(i=>rotated.map(r=>r[i]));
}
// Look into the molecular plane rather than straight along an edge. Input
// coordinates, orbital grids and any measured distances stay in the same frame.
export function molecularAxes(xyz,bonds){
  if(!xyz||xyz.length<2)return initial();
  let a=0,b=1,length=0;
  for(let i=1;i<xyz.length;i++)for(let j=0;j<i;j++){
    const d=sub(xyz[i],xyz[j]),v=dot(d,d);
    if(v>length){length=v;a=j;b=i;}
  }
  const u=norm(sub(xyz[b],xyz[a]));
  if(!u)return initial();
  let height=0,v=null;
  for(const p of xyz){
    const d=sub(p,xyz[a]),x=dot(d,u);
    const perp=d.map((s,k)=>s-x*u[k]),h=dot(perp,perp);
    if(h>height){height=h;v=norm(perp);}
  }
  if(!v||height<1e-8)v=norm(cross(Math.abs(u[2])<.9?[0,0,1]:[0,1,0],u));
  const basis=[u,v,cross(u,v)];
  if(xyz.length<=3||height<1e-8)return basis;
  // Slight tilts can separate the projections of substituents behind a ring.
  const score=axes=>{
    let penalty=0;
    const p=xyz.map(x=>[dot(x,axes[0]),dot(x,axes[1])]);
    for(let i=1;i<p.length;i++)for(let j=0;j<i;j++){
      const x=p[i][0]-p[j][0],y=p[i][1]-p[j][1],d=x*x+y*y;
      if(d<.42)penalty+=(.42-d)*2;
    }
    for(const [i,j] of bonds){
      const d=sub(xyz[i],xyz[j]),z=dot(d,axes[2]),f=z*z/Math.max(.001,dot(d,d));
      penalty+=f*.06+Math.max(0,f-.68)*3;
    }
    return penalty;
  };
  let winner=basis,cost=score(winner);
  if(cost<.02)return winner;
  for(const [x,y] of [[.16,.24],[-.27,.13],[.17,-.37],[-.24,-.32],[0,.67],[.43,.2],[-.1,-.75],[0,1.13]]){
    const tilt=turnAxes(basis,x,y),s=score(tilt);
    if(s<cost){winner=tilt;cost=s;}
  }
  return winner;
}
const light=norm([-.38,-.52,.76]);
const half=norm([light[0],light[1],light[2]+1]);
function shade(image,zbuf,pick,w,x,y,z,nx,ny,nz,rgb,id){
  const i=y*w+x;
  if(z<=zbuf[i])return;
  zbuf[i]=z;pick[i]=id;
  const d=Math.max(0,nx*light[0]+ny*light[1]+nz*light[2]);
  const spec=68*Math.pow(Math.max(0,nx*half[0]+ny*half[1]+nz*half[2]),35);
  const k=.51+.55*d+.06*(1-nz),at=i*4;
  image[at]=rgb[0]*k+spec;image[at+1]=rgb[1]*k+spec;image[at+2]=rgb[2]*k+spec;image[at+3]=255;
}

export function createViewer(canvas,readout,layer=null,{quiet=false}={}){
  const ctx=canvas.getContext('2d',{alpha:true});
  let model,xyz,coords=[],axis=initial(),zoom=1,hydrogen=true,style='sticks',ids=[],drag,frame;
  let ratio=1,image,depth,pick,renderWidth=0,transparent=false;
  const redraw=()=>{if(!frame)frame=requestAnimationFrame(draw);};
  const symbol=i=>{
    const [s,iso,q]=model.atoms[i];
    return (iso||'')+s+(q?(Math.abs(q)===1?'':Math.abs(q))+(q>0?'+':'−'):'')+' '+(i+1);
  };
  const changed=()=>{redraw();layer?.onView?.(axis,zoom);};
  const visible=i=>hydrogen||model.atoms[i][0]!=='H';
  function draw(){
    frame=null;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    ratio=Math.min(2,Math.max(1.4,devicePixelRatio),Math.sqrt(1200000/(rect.width*rect.height)));
    if(renderWidth)ratio=Math.min(renderWidth/rect.width,Math.sqrt(6800000/(rect.width*rect.height)));
    const w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
    if(!image||canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;
      image=ctx.createImageData(w,h);depth=new Float32Array(w*h);pick=new Int16Array(w*h);
    }
    image.data.fill(transparent?0:255);depth.fill(-Infinity);pick.fill(-1);
    if(!model){ctx.putImageData(image,0,0);return;}
    const center=[0,1,2].map(j=>xyz.reduce((s,p)=>s+p[j],0)/xyz.length);
    const points=xyz.map(p=>sub(p,center));
    const bound=Math.max(...points.map(p=>Math.hypot(...p)))+(layer?1.65:style==='space'?1.75:.55);
    const fits=layer?Math.min(w*.46/(Math.max(...points.map(p=>Math.abs(dot(p,axis[0]))))+1.45),
      h*.46/(Math.max(...points.map(p=>Math.abs(dot(p,axis[1]))))+1.45)):Infinity;
    let scale=layer?zoom*Math.min(1.55*Math.min(w,h)*.47/bound,fits):zoom*Math.min(w,h)*.465/bound;
    // Include the actual sample extent. Both views use the union, so that
    // changing the visible field cannot imply a change in molecular size.
    if(layer){
      let ex=.01,ey=.01;
      const include=(x,y,z,pad=0)=>{
        x-=center[0];y-=center[1];z-=center[2];
        ex=Math.max(ex,Math.abs(x*axis[0][0]+y*axis[0][1]+z*axis[0][2])+pad);
        ey=Math.max(ey,Math.abs(x*axis[1][0]+y*axis[1][1]+z*axis[1][2])+pad);
      };
      for(const l of layer.linked?.()||[layer]){
        if(l.potential)for(const p of l.potential)include(p[0]*.529177210903,p[1]*.529177210903,p[2]*.529177210903,.235);
        else if(!l.hideSurface)for(const {vertices:v} of l.meshes||[])for(let i=0;i<v.length;i+=6)include(v[i],v[i+1],v[i+2]);
      }
      scale=Math.min(scale,zoom*w*.465/ex,zoom*h*.465/ey);
    }
    const ball=i=>{
      const s=model.atoms[i][0];
      if(style==='space')return (radius[s]||1.75)*scale;
      return Math.max(1.7,(style==='wire'?.072:s==='H'?.152:.25)*scale);
    };
    const color=i=>layer?.paintCharges&&layer.charges?chargeColor(layer.charges[i]):colors[model.atoms[i][0]]||[113,133,152];
    coords=points.map(p=>[w/2+dot(p,axis[0])*scale,h/2-dot(p,axis[1])*scale,dot(p,axis[2])*scale]);
    const sphere=(i)=>{
      const [x,y,z]=coords[i],r=ball(i),c=color(i);
      const left=Math.max(0,Math.ceil(x-r)),right=Math.min(w-1,Math.floor(x+r));
      const top=Math.max(0,Math.ceil(y-r)),bottom=Math.min(h-1,Math.floor(y+r));
      for(let py=top;py<=bottom;py++)for(let px=left;px<=right;px++){
        const u=px-x,v=py-y,q=r*r-u*u-v*v;
        if(q<0)continue;
        const t=Math.sqrt(q);
        shade(image.data,depth,pick,w,px,py,z+t,u/r,v/r,t/r,c,i);
      }
    };
    const rod=(i,j,n)=>{
      const a=coords[i],b=coords[j],delta=sub(b,a),len=Math.hypot(...delta);
      const projected=Math.hypot(delta[0],delta[1]);
      if(projected<.02)return;
      const ux=delta[0]/projected,uy=delta[1]/projected,s=delta[2]/len,c=projected/len;
      const r=Math.max(1.2,(style==='wire'?.037:n>1?.054:.092)*scale);
      const rgb1=color(i),rgb2=color(j);
      for(let k=0;k<n;k++){
        const off=(k-(n-1)/2)*r*2.65;
        const ax=a[0]-uy*off,ay=a[1]+ux*off;
        const left=Math.max(0,Math.floor(Math.min(ax,ax+delta[0])-r)),right=Math.min(w-1,Math.ceil(Math.max(ax,ax+delta[0])+r));
        const top=Math.max(0,Math.floor(Math.min(ay,ay+delta[1])-r)),bottom=Math.min(h-1,Math.ceil(Math.max(ay,ay+delta[1])+r));
        for(let py=top;py<=bottom;py++)for(let px=left;px<=right;px++){
          const u=px-ax,v=py-ay,d=v*ux-u*uy;
          if(Math.abs(d)>r)continue;
          const h0=Math.sqrt(r*r-d*d),m=u*ux+v*uy,foot=(m+s*h0)/c;
          if(foot<0||foot>len)continue;
          shade(image.data,depth,pick,w,px,py,a[2]+(h0+s*m)/c,(-s*h0*ux-d*uy)/r,
            (-s*h0*uy+d*ux)/r,c*h0/r,foot<len/2?rgb1:rgb2,-1);
        }
      }
    };
    if(style!=='space')for(const [i,j,n] of model.bonds)if(visible(i)&&visible(j))rod(i,j,n);
    for(let i=0;i<coords.length;i++)if(visible(i))sphere(i);
    if(layer?.potential)potentialPoints(image.data,depth,w,h,axis,center,scale,layer);
    else if(layer?.meshes&&!layer.hideSurface)layer.draw(image.data,depth,w,h,axis,center,scale,layer.meshes,layer.opacity,layer.palette);
    ctx.putImageData(image,0,0);
    if(layer)drawOverlays(ctx,w,h,ratio,axis,layer,coords,visible,ball);
    if(renderWidth)return;
    ctx.save();ctx.strokeStyle='#165884';ctx.fillStyle='#183f5c';ctx.lineWidth=ratio*1.5;
    ctx.font='bold '+12*ratio+'px sans-serif';
    ctx.beginPath();
    for(const i of ids)ctx.lineTo(coords[i][0],coords[i][1]);
    ctx.setLineDash([ratio*3,ratio*3]);ctx.stroke();ctx.setLineDash([]);
    for(const [n,i] of ids.entries()){
      const [x,y]=coords[i],r=ball(i)+3*ratio;
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.fillText(String(n+1),x+r,y-r);
    }
    ctx.restore();
    if(!readout)return;
    readout.textContent=ids.length?[ids.map(symbol).join(' – '),geometryValue(ids.map(i=>xyz[i]))].filter(Boolean).join('   '):
      canvas.matches(':focus-visible')?canvas.getAttribute('aria-label'):
      quiet?'':tr('拖动旋转，滚轮缩放。依次点选 2–4 个原子测量距离、键角或二面角。');
  }
  const hit=e=>{
    const b=canvas.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*ratio),y=Math.floor((e.clientY-b.top)*ratio);
    return x>=0&&x<canvas.width&&y>=0&&y<canvas.height?(pick?.[y*canvas.width+x]??-1):-1;
  };
  function reset(){
    zoom=1;
    const heavy=layer&&xyz?.filter((_,i)=>model.atoms[i][0]!=='H');
    const aligned=heavy?.length>=4?molecularAxes(heavy,[]):molecularAxes(xyz,model?.bonds||[]);
    axis=layer&&xyz?.length>3?turnAxes(aligned,.08,-.27):aligned;
    ids=[];changed();
  }
  function magnify(k){zoom=Math.max(.3,Math.min(5,zoom*k));changed();}
  canvas.onpointerdown=e=>{
    if(!model||e.button!==0||drag)return;
    canvas.setPointerCapture(e.pointerId);canvas.focus();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,d:0};
  };
  canvas.onpointermove=e=>{
    if(!drag){const id=hit(e);canvas.title=id>=0&&model?symbol(id)+(layer?.charges?'     '+layer.charges[id].toFixed(3)+' e':''):'';return;}
    if(e.pointerId!==drag.id)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    drag.x=e.clientX;drag.y=e.clientY;drag.d+=Math.hypot(x,y);
    axis=turnAxes(axis,x*.012,y*.012);changed();
  };
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.d<4&&readout){
      const i=hit(e);
      if(i<0)ids=[];else if(ids.includes(i))ids=ids.filter(n=>n!==i);else if(ids.length===4)ids=[i];else ids.push(i);
    }
    drag=null;redraw();
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001));};
  canvas.ondblclick=reset;
  // Only the idle hint changes with the input method. Selected atoms and
  // measurements remain visible when the canvas receives or loses focus.
  canvas.onfocus=canvas.onblur=()=>redraw();
  canvas.onkeydown=e=>{
    const d={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowDown:[0,.16],ArrowUp:[0,-.16]}[e.key];
    if(d){axis=turnAxes(axis,...d);changed();}
    else if(e.key==='+'||e.key==='=')magnify(1.15);
    else if(e.key==='-')magnify(1/1.15);
    else if(e.key==='Home'||e.key==='0')reset();else return;
    e.stopPropagation();e.preventDefault();
  };
  const observer=new ResizeObserver(redraw);observer.observe(canvas);
  return {
    set(data,index=0){
      xyz=data?.conformers[index]?.xyz;
      if(model!==data){model=data;reset();}
      redraw();
    },
    configure(h,s){hydrogen=h;style=s;ids=ids.filter(visible);redraw();},
    camera(){return {axes:axis.map(row=>row.slice()),zoom};},
    setCamera(axes,magnification){axis=axes;zoom=magnification;redraw();},
    snapshot(width,alpha=false){
      if(frame)cancelAnimationFrame(frame);
      const copy=document.createElement('canvas');
      try{
        transparent=alpha;renderWidth=width;draw();
        copy.width=canvas.width;copy.height=canvas.height;
        copy.getContext('2d').drawImage(canvas,0,0);
        return copy;
      }finally{renderWidth=0;transparent=false;draw();}
    },
    redraw,reset,dispose(){observer.disconnect();cancelAnimationFrame(frame);},
  };
}
