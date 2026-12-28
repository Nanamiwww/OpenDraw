import {orbitalGrid} from './orbital-field.js';
import {gridStats} from './orbital-sampling.js';

export const angstrom=.529177210903;
export const groupTolerance=.001; // eV; analytical grouping, not an imposed model symmetry
const coefficient=(r,i)=>i<r.start?r.core?.[i]:r.mos?.[i-r.start];
// Within a spin channel, distinct MOs cannot have identical coefficients
// even up to an overall sign. No dot-product orthogonality assumption is
// made for the nonorthogonal AO basis.
export function distinctVectors(vectors){
  const keys=new Set();
  for(const row of vectors){
    const sign=row.find(x=>x!==0)<0?-1:1;
    const k=JSON.stringify(row.map(x=>sign*x));
    if(keys.has(k))return false;
    keys.add(k);
  }
  return true;
}
export function subspace(r,at,threshold=groupTolerance){
  const v=r.levels;
  if(!Number.isSafeInteger(at)||at<0||at>=v.length||!Number.isFinite(threshold)||threshold<0)throw Error('field');
  let a=at,b=at;
  while(a>0&&Math.abs(v[a]-v[a-1])<=threshold)a--;
  while(b+1<v.length&&Math.abs(v[b+1]-v[b])<=threshold)b++;
  const members=Array.from({length:b-a+1},(_,i)=>a+i);
  return {members,complete:members.every(i=>coefficient(r,i)?.length>0)};
}
export function jointGrid(model,conf,r,left,right,step=.28){
  if(![.28,.20].includes(step)||left>=right)throw Error('field');
  const groups=[left,right].map(i=>subspace(r,i));
  if(groups.some(g=>!g.complete||g.members.length>12))throw Error('incomplete');
  if(groups[0].members.includes(right))throw Error('same-subspace');
  if(!distinctVectors(groups.flatMap(g=>g.members.map(i=>coefficient(r,i)))))throw Error('field');
  let grid=null;
  for(const g of groups){
    g.integral=0;g.boundary=0;g.norms=[];
    // A separate orbital grid is discarded after its contribution. Never
    // retain N grids for a large manifold or replace an absent MO with zero.
    for(const i of g.members){
      const basis={shells:r.shells,mos:[coefficient(r,i)],start:i};
      const raw=orbitalGrid(model,conf,basis,i,step,3000000,8);
      const stats=gridStats(raw),{n,origin,field}=raw;
      if(!grid)grid={n,origin,step:raw.step,requested:step,padding:8};
      if(raw.step!==grid.step||n.some((x,k)=>x!==grid.n[k]||origin[k]!==grid.origin[k]))throw Error('resolution');
      if(Math.abs(stats.integral-1)>.015||stats.boundary>.003||raw.step>.36)throw Error('resolution');
      g.norms.push(stats.integral);g.integral+=stats.integral;g.boundary=Math.max(g.boundary,stats.boundary);
      if(g.members.length===1){g.values=field;g.kind='psi';}
      else{
        g.kind='sum';
        g.values??=new Float32Array(field.length);
        for(let j=0;j<field.length;j++)g.values[j]+=field[j]*field[j];
      }
    }
  }
  // Singletons give integral |psi_i psi_j|. For a complete manifold use
  // sqrt(sum |psi|^2) to remove the choice of basis inside that manifold.
  const [a,b]=groups;
  let product=0;
  for(let i=0;i<a.values.length;i++){
    const x=a.values[i],y=b.values[i];
    product+=(a.kind==='psi'?Math.abs(x):Math.sqrt(x))*(b.kind==='psi'?Math.abs(y):Math.sqrt(y));
  }
  const overlap=product*grid.step**3/Math.sqrt(a.integral*b.integral);
  if(!(overlap>=0&&overlap<=1.000001))throw Error('field');
  return {...grid,groups,overlap:Math.min(1,overlap),threshold:groupTolerance};
}

const at=(n,x,y,z)=>x+n[0]*(y+n[1]*z);
export function planeSection(grid,k,slice){
  const {origin,n,step}=grid;
  if(![0,1,2].includes(k)||!Number.isSafeInteger(slice)||slice<0||slice>=n[k])throw Error('field');
  const [u,v]=[0,1,2].filter(i=>i!==k);
  const p=[0,0,0],nx=n[u],ny=n[v];
  p[k]=slice;
  const images=grid.groups.map(g=>{
    const values=new Float32Array(nx*ny);
    let limit=0;
    for(let y=0;y<ny;y++){
      p[v]=y;
      for(let x=0;x<nx;x++){
        p[u]=x;
        const f=g.values[at(n,...p)];
        values[x+nx*y]=f;limit=Math.max(limit,Math.abs(f));
      }
    }
    return {values,limit,kind:g.kind};
  });
  return {nx,ny,u,v,k,slice,coordinate:(origin[k]+step*slice)*angstrom,images};
}
function interpolate(grid,q,values){
  const d=q.map((v,j)=>(v/angstrom-grid.origin[j])/grid.step);
  const base=d.map(Math.floor),w=d.map((v,j)=>v-base[j]);
  if(base.some((v,j)=>v<0||v+1>=grid.n[j]))throw Error('field');
  let sum=0;
  for(let z=0;z<2;z++)for(let y=0;y<2;y++)for(let x=0;x<2;x++){
    const m=at(grid.n,base[0]+x,base[1]+y,base[2]+z);
    sum+=values[m]*(x?w[0]:1-w[0])*(y?w[1]:1-w[1])*(z?w[2]:1-w[2]);
  }
  return sum;
}
export function lineProfile(grid,start,end,count=161){
  const width=Math.hypot(...start.map((v,i)=>v-end[i]));
  if(!(width>0)||!Number.isFinite(width)||!Number.isSafeInteger(count)||count<2||count>2001)throw Error('field');
  const xs=Array.from({length:count},(_,i)=>width*i/(count-1));
  const curves=grid.groups.map(g=>({kind:g.kind,ys:xs.map(x=>{
    const f=interpolate(grid,start.map((v,i)=>v+(end[i]-v)*x/width),g.values);
    return g.kind==='psi'?f*f:f;
  })}));
  return {xs,curves};
}
export function espStatistics(points){
  if(!Array.isArray(points)||!points.length||points.length>32000||
     !points.every(p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)))throw Error('potential');
  const order=points.map((_,i)=>i).sort((a,b)=>points[a][3]-points[b][3]);
  const lo=order[0],hi=order.at(-1);
  const quantiles=[0,.05,.25,.5,.75,.95,1].map(f=>{
    const at=f*(order.length-1),i=Math.floor(at),r=at-i;
    return [f,points[order[i]][3]*(1-r)+points[order[Math.ceil(at)]][3]*r];
  });
  return {lo,hi,quantiles,limit:Math.max(.00001,Math.abs(points[lo][3]),Math.abs(points[hi][3]))};
}
