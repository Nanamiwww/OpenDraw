import {orbitalGrid} from './orbital-field.js';

export function edgeMaximum({field,n:[nx,ny,nz]}){
  let max=0;
  const check=i=>{max=Math.max(max,Math.abs(field[i]));};
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++){
    const start=nx*(j+k*ny);
    if(k===0||k===nz-1||j===0||j===ny-1)for(let i=0;i<nx;i++)check(start+i);
    else {check(start);check(start+nx-1);}
  }
  if(!Number.isFinite(max))throw Error('field');
  return max;
}
export function gridStats(g){
  const boundary=edgeMaximum(g);
  let sum=0;
  for(const x of g.field)sum+=g.kind?x:x*x;
  const integral=sum*(g.volume??g.step**3);
  if(!Number.isFinite(integral))throw Error('field');
  return {n:g.n,step:g.step,requested:g.requested,padding:g.padding,boundary,integral,kind:g.kind};
}
export function sampledOrbital(model,conf,r,index,level,fine=false,step=fine?.17:.28){
  const charge=model.charge??model.atoms.reduce((s,a)=>s+a[2],0);
  let padding=charge<0||level<.02?8:6;
  let g;
  for(;;){
    const next=orbitalGrid(model,conf,r,index,step,fine?3000000:1300000,padding);
    g=next;
    if(edgeMaximum(g)<level*.82||padding>=12)break;
    padding+=2;
  }
  // Fine export is a direct resampling of the wavefunction, never a
  // rescale of the preview. Refuse silently coarsened high precision.
  if(fine&&(g.step>.29||edgeMaximum(g)>=level))throw Error('resolution');
  return g;
}
export function canSampleDensity(r){
  if(!r||r.external||!Array.isArray(r.shells))return false;
  const channels=r.beta?[r,r.beta]:[r];
  return channels.every(b=>b.levels.length<=128&&(b.core?.length||0)===b.start&&
    b.occupation.slice(b.start+b.mos.length).every(x=>x<1e-8))&&
    r.shells.length*channels.reduce((a,c)=>a+c.homo+1,0)<=6200;
}
// Valence density on the exact same Cartesian basis as the orbital
// display. The independent spin density requires *both* spin channels.
// Never approximate a spin density by colouring the partial charges.
export function densityGrid(model,conf,r,kind,fine=false){
  if(!canSampleDensity(r)||!['valence','spin'].includes(kind)||kind==='spin'&&!r.beta)throw Error('density');
  const channels=r.beta?[r,r.beta]:[r];
  let g=null,target=0;
  for(const [s,b] of channels.entries()){
    const coeff=[...(b.core||[]),...b.mos];
    const basis={shells:r.shells,mos:coeff,start:0};
    const sign=s&&kind==='spin'?-1:1;
    for(const [i,row] of coeff.entries()){
      const occ=b.occupation[i]*sign;
      if(Math.abs(occ)<1e-8)continue;
      if(!row.length)throw Error('density');
      const mo=orbitalGrid(model,conf,basis,i,fine?.16:.23,fine?2600000:900000,6);
      if(!g)g={...mo,kind,field:new Float32Array(mo.field.length)};
      if(g.step>.36||mo.field.length!==g.field.length)throw Error('resolution');
      let norm=0;
      for(let k=0;k<mo.field.length;k++){
        const square=mo.field[k]*mo.field[k];
        norm+=square;g.field[k]+=occ*square;
      }
      if(Math.abs(norm*mo.step**3-1)>.015)throw Error('density');
      target+=occ;
    }
  }
  if(!g||!Number.isFinite(target)||Math.abs(gridStats(g).integral-target)>Math.max(.025,Math.abs(target)*.003))throw Error('density');
  return g;
}
