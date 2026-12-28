// Signed charges, electrostatic potential samples and molecular dipoles are
// distinct quantities. The latter is projected in the same frame as xyz.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function chargeColor(q,scale=.6){
  const w=Math.min(1,Math.abs(q)/scale);
  return (q<0?[198,55,50]:[25,94,188]).map((v,i)=>Math.round((1-w)*[201,206,211][i]+w*v));
}
export function dipoleProjection(axis,v){
  const mag=Math.hypot(...v);
  if(!Number.isFinite(mag)||mag<.0001)return null;
  return [dot(axis[0],v)/mag,-dot(axis[1],v)/mag,dot(axis[2],v)/mag,mag*2.54174647];
}
export function potentialPoints(image,depth,w,h,axis,center,scale,layer){
  const points=layer.potential,limit=layer.espLimit,radius=Math.max(2,Math.min(scale*.225,Math.min(w,h)*.043));
  const mask=new Float32Array(depth),colors=new Int32Array(depth.length);
  for(const [i,s] of points.entries()){
    const p=[0,1,2].map(k=>s[k]*.529177210903-center[k]);
    const x=w*.5+dot(p,axis[0])*scale,y=h*.5-dot(p,axis[1])*scale,z=dot(p,axis[2])*scale;
    const hiX=Math.min(w-1,Math.floor(x+radius)),hiY=Math.min(h-1,Math.floor(y+radius));
    for(let j=Math.max(0,Math.ceil(y-radius));j<=hiY;j++)for(let k=Math.max(0,Math.ceil(x-radius));k<=hiX;k++){
      const n=k+j*w;
      if(z>mask[n]&&(k-x)**2+(j-y)**2<=radius**2){mask[n]=z;colors[n]=i+1;}
    }
  }
  const palette=points.map(p=>chargeColor(p[3],limit));
  for(let i=0;i<colors.length;i++){
    if(!colors[i])continue;
    const c=palette[colors[i]-1],opacity=layer.opacity,old=image[4*i+3]/255;
    const alpha=opacity+old*(1-opacity);
    for(let k=0;k<3;k++)image[4*i+k]=(opacity*c[k]+(1-opacity)*old*image[4*i+k])/alpha;
    image[4*i+3]=alpha*255;
  }
}
export function drawOverlays(ctx,w,h,ratio,axis,layer,coords,visible,ball){
  const font=Math.max(9,Math.min(13,w/ratio/32))*ratio;
  ctx.save();ctx.font='600 '+font+'px Arial, sans-serif';
  ctx.textAlign='center';ctx.lineJoin='round';ctx.lineCap='round';
  function glyph(text,x,y){
    ctx.strokeStyle='rgba(255,255,255,.95)';ctx.lineWidth=ratio*3;
    ctx.strokeText(text,x,y);ctx.fillStyle='#20384b';ctx.fillText(text,x,y);
  }
  if(layer.labels&&layer.charges){
    const boxes=[];
    const order=coords.map((p,i)=>i).sort((a,b)=>coords[b][2]-coords[a][2]);
    for(const i of order){
      if(!visible(i))continue;
      const [x,y]=coords[i],q=layer.charges[i];
      const label=(q>=.0005?'+':'')+(Math.abs(q)<.0005?0:q).toFixed(3).replace('-','−');
      const a=ctx.measureText(label).width/2+2*ratio;
      // The full table remains accessible when projected labels overlap.
      for(const dy of [-ball(i)-.35*font,ball(i)+font]){
        const b=y+dy;
        if(x<a||x>w-a||b<font||b>h-ratio||
          boxes.some(([u,v,z])=>Math.abs(u-x)<a+z&&Math.abs(v-b)<font*1.16))continue;
        glyph(label,x,b);boxes.push([x,b,a]);break;
      }
    }
  }
  const v=layer.showDipole&&layer.dipole&&dipoleProjection(axis,layer.dipole);
  if(v){
    const [u,z,d]=v,len=Math.min(w,h)*.53,tip=8*ratio;
    const x=w*.5-u*len*.5,y=h*.5-z*len*.5,X=x+u*len,Y=y+z*len;
    const angle=Math.atan2(z,u);
    ctx.beginPath();
    if(Math.hypot(u,z)*len>tip*1.7){
      ctx.moveTo(x,y);ctx.lineTo(X,Y);
      for(const side of [-1,1]){
        ctx.moveTo(X,Y);ctx.lineTo(X-tip*Math.cos(angle+side*.48),Y-tip*Math.sin(angle+side*.48));
      }
    }else{
      ctx.arc(w*.5,h*.5,tip,0,Math.PI*2);
      if(d>0){ctx.moveTo(w*.5+1,h*.5);ctx.arc(w*.5,h*.5,ratio,0,Math.PI*2);}
      else for(const s of [-1,1]){ctx.moveTo(w*.5-tip*.6,h*.5+s*tip*.6);ctx.lineTo(w*.5+tip*.6,h*.5-s*tip*.6);}
    }
    ctx.strokeStyle='#fff';ctx.lineWidth=4*ratio;ctx.stroke();ctx.strokeStyle='#146451';ctx.lineWidth=2.2*ratio;ctx.stroke();
    glyph('μ',X+tip*1.3,Y-.5*tip);
  }
  ctx.restore();
}
