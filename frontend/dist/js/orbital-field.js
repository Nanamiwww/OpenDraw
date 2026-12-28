import {atomicNumber} from './elements.js';
// GFN2-xTB 6.8.0 native Cartesian Molden writer. Coordinates below are in
// bohr, field ψ in bohr^(-3/2). The reported orbital sign is conventional.
const bohr=.529177210903;
const axes=[0,1,2];
const ldim={s:1,p:3,d:6};
export function gridShape(model,conf,step=.28,budget=1300000,padding=6){
  const xyz=model.conformers[conf].xyz.map(p=>p.map(x=>x/bohr));
  if(!xyz.length||!Number.isFinite(step)||step<.06||step>.8)throw Error('field');
  if(!Number.isSafeInteger(budget)||budget<1000||budget>3200000||
     !Number.isFinite(padding)||padding<3||padding>15||xyz.length>600||
     xyz.some(row=>row.length!==3||row.some(v=>!Number.isFinite(v)||Math.abs(v)>1e4)))throw Error('resolution');
  const requested=step;
  const low=axes.map(j=>Math.min(...xyz.map(p=>p[j]))-padding);
  const span=axes.map(j=>Math.max(...xyz.map(p=>p[j]))+padding-low[j]);
  const size=()=>span.map(w=>Math.ceil(w/step)+1);
  let n=size();
  while(n[0]*n[1]*n[2]>budget){step*=1.06;if(step>.86)throw Error("resolution");n=size();}
  if(step>.86)throw Error('resolution');
  const origin=low.map((x,j)=>x-(step*(n[j]-1)-span[j])/2);
  return {xyz,n,step,requested,origin};
}
export function orbitalGrid(model,conf,result,orbital,step=.28,budget=1300000,padding=6){
  const mo=result.mos[orbital-result.start];
  if(!mo)throw Error('field');
  const shape=gridShape(model,conf,step,budget,padding);
  const {xyz,n,requested,origin}=shape;
  step=shape.step;
  const [nx,ny,nz]=n,field=new Float32Array(nx*ny*nz);
  let offset=0;
  // Evaluate the separable primitive exponentials only once per axis.
  // Drop far tails only below exp(-24). x is the fast index.
  for(const {kind,atom,terms} of result.shells){
    const a=xyz[atom],length=ldim[kind];
    const c=mo.slice(offset,offset+length);
    offset+=length;
    if(!length||!a||c.length!==length)throw Error('basis');
    if(c.every(v=>Math.abs(v)<1e-11))continue;
    if(kind==='d')for(let i=3;i<6;i++)c[i]*=Math.sqrt(3);
    const delta=axes.map(j=>Float64Array.from({length:n[j]},(_,i)=>origin[j]+step*i-a[j]));
    for(const [alpha,f] of terms){
      const radius=Math.sqrt(24/alpha);
      const lo=axes.map(j=>Math.max(0,Math.ceil((-radius-delta[j][0])/step)));
      const hi=axes.map(j=>Math.min(n[j],1+Math.floor((radius-delta[j][0])/step)));
      const e=delta.map(d=>d.map(x=>Math.exp(-alpha*x*x)));
      const ex=e[0],dx=delta[0];
      for(let k=lo[2];k<hi[2];k++){
        const z=delta[2][k],gz=f*e[2][k];
        for(let j=lo[1];j<hi[1];j++){
          const y=delta[1][j],g=gz*e[1][j],base=nx*(j+ny*k);
          if(Math.abs(g)<1e-13)continue;
          const q=length===1?c[0]:length===3?c[1]*y+c[2]*z:c[1]*y*y+c[2]*z*z+c[5]*y*z;
          const r=length===1?0:length===3?c[0]:c[3]*y+c[4]*z,t=length===6?c[0]:0;
          for(let i=lo[0];i<hi[0];i++){
            const x=dx[i];
            field[base+i]+=g*ex[i]*(q+x*(r+t*x));
          }
        }
      }
    }
  }
  if(offset!==mo.length)throw Error('basis');
  return {field,n,origin,step,padding,requested};
}

// One vertex per intersected grid cell, at the mean of its edge crossings.
// Shared vertices with gradient normals give smooth positive/negative lobes.
const edges=[];
for(let a=0;a<8;a++)for(const bit of [1,2,4])if(!(a&bit))edges.push([a,a|bit]);
// Twice the index-space derivative. Keep the same scale on each
// axis, including two-point axes and one-sided boundary stencils.
function deltaAt(f,p,s,i,n){
  if(n===2)return 2*(i?f[p]-f[p-s]:f[p+s]-f[p]);
  if(i===0)return 4*f[p+s]-3*f[p]-f[p+2*s];
  if(i===n-1)return 3*f[p]-4*f[p-s]+f[p-2*s];
  if(i>=2&&i+2<n)return (8*(f[p+s]-f[p-s])+f[p-2*s]-f[p+2*s])/6;
  return f[p+s]-f[p-s];
}
export function surface(grid,level){
  const {field:f,n:[nx,ny,nz],origin:o,step:h}=grid;
  if(!Number.isFinite(level)||Math.abs(level)<1e-10)throw Error('iso');
  const row=nx,plane=nx*ny;
  const ofs=[0,1,row,row+1,plane,plane+1,plane+row,plane+row+1];
  const vertices=[],faces=[],index=new Uint32Array(f.length),d=new Float64Array(8);
  const quad=(p,u,v)=>{
    const a=index[p],b=index[p-u],c=index[p-u-v],d=index[p-v];
    if(a&&b&&c&&d)faces.push(a-1,b-1,c-1,a-1,c-1,d-1);
  };
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++){
    for(let i=0,p=nx*(j+ny*k);i<nx-1;i++,p++){
      let mask=0;
      for(let a=0;a<8;a++){
        d[a]=f[p+ofs[a]]-level;
        if(d[a]>0)mask|=1<<a;
      }
      if(!mask||mask===255)continue;
      if(vertices.length>=6*320000||faces.length>=3*700000)throw Error('resolution');
      let x=0,y=0,z=0,hits=0;
      for(const [a,b] of edges){
        if((d[a]>0)===(d[b]>0))continue;
        const t=d[a]/(d[a]-d[b]);
        x+=(a&1)+((b-a)===1?t:0);
        y+=((a>>1)&1)+((b-a)===2?t:0);
        z+=((a>>2)&1)+((b-a)===4?t:0);
        hits++;
      }
      // Interpolate unnormalised grid gradients at the actual crossing
      // centroid. This affects shading only, not positions or topology.
      const tx=x/hits,ty=y/hits,tz=z/hits;
      let u=0,v=0,w=0;
      for(let a=0;a<8;a++){
        const ax=a&1,ay=(a>>1)&1,az=(a>>2)&1,q=p+ofs[a];
        const weight=(ax?tx:1-tx)*(ay?ty:1-ty)*(az?tz:1-tz);
        u+=weight*deltaAt(f,q,1,i+ax,nx);
        v+=weight*deltaAt(f,q,row,j+ay,ny);
        w+=weight*deltaAt(f,q,plane,k+az,nz);
      }
      if(!(u||v||w)){
        u=d[1]+d[3]+d[5]+d[7]-d[0]-d[2]-d[4]-d[6];
        v=d[2]+d[3]+d[6]+d[7]-d[0]-d[1]-d[4]-d[5];
        w=d[4]+d[5]+d[6]+d[7]-d[0]-d[1]-d[2]-d[3];
      }
      const scale=-Math.sign(level)/(Math.hypot(u,v,w)||1);
      vertices.push((o[0]+(i+x/hits)*h)*bohr,(o[1]+(j+y/hits)*h)*bohr,(o[2]+(k+z/hits)*h)*bohr,u*scale,v*scale,w*scale);
      index[p]=vertices.length/6;
      if(j&&k&&(d[0]>0)!==(d[1]>0))quad(p,row,plane);
      if(i&&k&&(d[0]>0)!==(d[2]>0))quad(p,1,plane);
      if(i&&j&&(d[0]>0)!==(d[4]>0))quad(p,1,row);
    }
  }
  return {vertices:Float32Array.from(vertices),faces:Uint32Array.from(faces)};
}
export function cubeText(model,conf,result,orbital,grid){
  if(model.atoms.some(a=>a[1]))throw Error('scope');
  const {field,n:[nx,ny,nz],origin:o,step:h}=grid;
  const row=(i,...p)=>String(i).padStart(5)+p.map(x=>' '+x.toFixed(7).padStart(13)).join('');
  const kind=grid.kind,spin=result.channel==='α'?'alpha ':result.channel==='β'?'beta ':'';
  const serial=result.external?result.orbitalOrdinal??orbital+1:orbital+1;
  const label=kind?kind+' density (e/bohr^3)':spin+'MO '+serial+'    '+
    (result.external&&result.levels[orbital]===null?'Ene='+result.eneRaw+' (unverified)':result.levels[orbital].toFixed(6)+' eV');
  const origin=result.external?'external':result.solvent?'ALPB '+result.solvent:'gas';
  const lines=['OpenDraw    '+result.engine+'    '+label,
    (kind?'Scalar field':'Wavefunction (bohr^-3/2)')+'    '+origin+'    X outer / Y middle / Z inner',
    row(model.atoms.length,...o),row(nx,h,0,0),row(ny,0,h,0),row(nz,0,0,h)];
  for(const [i,a] of model.atoms.entries()){
    const z=atomicNumber(a[0]);if(!z)throw Error('atom');
    lines.push(row(z,z,...model.conformers[conf].xyz[i].map(q=>q/bohr)));
  }
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
    let line='';
    for(let k=0;k<nz;k++){
      line+=' '+field[i+nx*(j+ny*k)].toExponential(6).replace('e','E').padStart(13);
      if(k%6===5||k===nz-1){lines.push(line);line='';}
    }
  }
  return lines.join('\n')+'\n';
}
