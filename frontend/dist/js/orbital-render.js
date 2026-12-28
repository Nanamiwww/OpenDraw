// Orthographic rasterizer sharing the depth buffer with the 3D atom viewer.
// Retain the nearest visible surface of each sign before compositing.
 // Opacity is independent of triangle order and of mesh tessellation.
export const palettes={
  default:[[31,116,191],[227,101,52]],
  red:[[196,55,55],[36,101,191]],
  violet:[[128,80,186],[24,144,112]],
};
export function drawLobes(image,bondDepth,w,h,axis,center,scale,meshes,opacity,palette='default'){
  const hues=Object.hasOwn(palettes,palette)?palettes[palette]:palettes.default;
  const count=w*h;
  const buffer=new Float32Array(count*2);
  buffer.fill(-Infinity);
  const ink=new Uint8ClampedArray(count*6),[a,b,c]=axis;
  for(const [part,{vertices:v,faces:f}] of meshes.entries()){
    const r=new Float32Array(v.length),rgb=hues[part];
    for(let t=0;t<v.length;t+=6){
      const x=v[t]-center[0],y=v[t+1]-center[1],z=v[t+2]-center[2];
      r[t]=w*.5+(x*a[0]+y*a[1]+z*a[2])*scale;
      r[t+1]=h*.5-(x*b[0]+y*b[1]+z*b[2])*scale;
      r[t+2]=(x*c[0]+y*c[1]+z*c[2])*scale;
      const u=v[t+3],q=v[t+4],s=v[t+5];
      r[t+3]=u*a[0]+q*a[1]+s*a[2];
      r[t+4]=-(u*b[0]+q*b[1]+s*b[2]);
      r[t+5]=u*c[0]+q*c[1]+s*c[2];
    }
    for(let t=0;t<f.length;t+=3){
      const A=f[t]*6,B=f[t+1]*6,C=f[t+2]*6;
      const x=r[A],y=r[A+1],dx=r[B]-x,dy=r[B+1]-y,ex=r[C]-x,ey=r[C+1]-y;
      const det=dx*ey-ex*dy;
      if(Math.abs(det)<1e-8)continue;
      const x0=Math.max(0,Math.ceil(Math.min(x,r[B],r[C]))),x1=Math.min(w-1,Math.floor(Math.max(x,r[B],r[C])));
      const y0=Math.max(0,Math.ceil(Math.min(y,r[B+1],r[C+1]))),y1=Math.min(h-1,Math.floor(Math.max(y,r[B+1],r[C+1])));
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        const u=((i-x)*ey-(j-y)*ex)/det,v=((j-y)*dx-(i-x)*dy)/det,q=1-u-v;
        if(u< -1e-6||v< -1e-6||q< -1e-6)continue;
        const pixel=j*w+i,p=part*count+pixel,z=q*r[A+2]+u*r[B+2]+v*r[C+2];
        if(z<=bondDepth[pixel]||z<=buffer[p])continue;
        buffer[p]=z;
        const nx=q*r[A+3]+u*r[B+3]+v*r[C+3],ny=q*r[A+4]+u*r[B+4]+v*r[C+4],nz=q*r[A+5]+u*r[B+5]+v*r[C+5];
        const k=(nz<0?-1:1)/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-10);
        const diff=Math.max(0,k*(-.42*nx-.52*ny+.74*nz));
        const spec=Math.pow(Math.max(0,k*(-.226*nx-.28*ny+.933*nz)),31);
        const tone=.48+.55*diff,shine=66*spec+17*Math.pow(1-nz*k,3);
        ink[p*3]=rgb[0]*tone+shine;ink[p*3+1]=rgb[1]*tone+shine;ink[p*3+2]=rgb[2]*tone+shine;
      }
    }
  }
  function over(i,p){
    if(buffer[p]===-Infinity)return;
    const old=image[i*4+3]/255,alpha=opacity+old*(1-opacity);
    if(!alpha)return;
    for(let k=0;k<3;k++)image[i*4+k]=(ink[p*3+k]*opacity+image[i*4+k]*old*(1-opacity))/alpha;
    image[i*4+3]=255*alpha;
  }
  for(let i=0;i<count;i++){
    if(buffer[i]===-Infinity&&buffer[count+i]===-Infinity)continue;
    const front=buffer[i]>=buffer[count+i];
    over(i,front?count+i:i);
    over(i,front?i:count+i);
  }
}
