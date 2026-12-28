// Derived analyses use copies of the original measurements. All subscripts
// here are zero-based except for the explicit user-entered centre numbers.
const sum=a=>a.reduce((s,v)=>s+v,0);
const diff=(p,q)=>p.map((x,i)=>x-q[i]);
const dot=(p,q)=>sum(p.map((x,i)=>x*q[i]));
const scale=(p,x)=>p.map(v=>v*x);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const norm=p=>Math.hypot(...p);
const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const average=rows=>[0,1,2].map(j=>sum(rows.map(p=>p[j]))/rows.length);
const signed=v=>((v+540)%360)-180;
function rotate(q,p){
  const u=q.slice(1),k=2*dot(u,p),x=2*q[0],v=cross(u,p),t=q[0]**2-dot(u,u);
  return p.map((y,i)=>y*t+u[i]*k+v[i]*x);
}
// Largest algebraic eigenpair of a 4 by 4 real symmetric matrix.
// Jacobi rotations avoid the largest-magnitude ambiguity of power iteration
// and keep the solution in SO(3), even for a reflected input geometry.
function largestAxis(a){
  const v=a.map((r,i)=>r.map((_,j)=>Number(i===j)));
  for(let n=0;n<96;n++){
    let p=0,q=1;
    for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(Math.abs(a[i][j])>Math.abs(a[p][q])){p=i;q=j;}
    if(Math.abs(a[p][q])<1e-14)break;
    const theta=Math.atan2(2*a[p][q],a[q][q]-a[p][p])/2,c=Math.cos(theta),s=Math.sin(theta);
    for(const row of [...a,...v]){
      const x=row[p],y=row[q];
      row[p]=x*c-y*s;row[q]=x*s+y*c;
    }
    for(let j=0;j<4;j++){
      const x=a[p][j],y=a[q][j];
      a[p][j]=x*c-y*s;a[q][j]=x*s+y*c;
    }
    a[p][q]=a[q][p]=0;
  }
  const eigen=a.map((r,i)=>r[i]),i=eigen.indexOf(Math.max(...eigen));
  const u=v.map(r=>r[i]);return scale(u,1/norm(u));
}
export function rigidFit(before,after){
  if(!Array.isArray(before)||!Array.isArray(after)||!before.length||before.length!==after.length||
     !before.every(point)||!after.every(point))return null;
  const a=average(before),b=average(after);
  const left=before.map(x=>diff(x,a)),right=after.map(y=>diff(y,b));
  const [[xx,xy,xz],[yx,yy,yz],[zx,zy,zz]]=[0,1,2].map(i=>[0,1,2].map(j=>sum(left.map((x,k)=>x[i]*right[k][j]))));
  const q=largestAxis([
    [xx+yy+zz,yz-zy,zx-xz,xy-yx],[yz-zy,xx-yy-zz,xy+yx,zx+xz],
    [zx-xz,xy+yx,yy-xx-zz,yz+zy],[xy-yx,zx+xz,yz+zy,zz-xx-yy]]);
  const displacements=left.map((x,i)=>norm(diff(rotate(q,x),right[i])));
  return {rmsd:Math.sqrt(sum(displacements.map(x=>x*x))/left.length),displacements};
}
export function internalValue(xyz,indices){
  if(!Array.isArray(xyz)||indices.length<2||indices.length>4||new Set(indices).size!==indices.length||
     !indices.every(i=>Number.isInteger(i)&&point(xyz[i])))return null;
  const [a,b,c,d]=indices.map(i=>xyz[i]);
  const u=diff(a,b);
  if(!c)return norm(u);
  const v=diff(c,b);
  if(Math.min(norm(u),norm(v))<1e-9)return null;
  if(!d)return 180/Math.PI*Math.atan2(norm(cross(u,v)),dot(u,v));
  const z=scale(v,1/norm(v)),w=diff(d,c);
  const t=diff(u,scale(z,dot(z,u))),s=diff(w,scale(z,dot(z,w)));
  if(Math.min(norm(t),norm(s))<1e-9)return null;
  return 180/Math.PI*Math.atan2(dot(cross(t,s),z),dot(t,s));
}
export function internalChange(before,after,indices){
  const start=internalValue(before,indices),end=internalValue(after,indices);
  return {start,end,delta:start==null||end==null?null:indices.length===4?signed(end-start):end-start};
}
export function parseCentres(text,n){
  if(!Number.isSafeInteger(n)||n<1||n>320||typeof text!=='string'||text.length>1500)return null;
  const ids=[];
  for(const token of text.normalize('NFKC').trim().replace(/[–−]/g,'-').replace(/\s*[,;]\s*/g,',').split(/,|\s+/)){
    const m=/^([1-9]\d{0,2})(?:-([1-9]\d{0,2}))?$/.exec(token);
    if(!m)return null;
    const a=Number(m[1]),b=Number(m[2]||a);
    if(a>b||b>n||ids.length+b-a>=n)return null;
    for(let i=a;i<=b;i++)ids.push(i-1);
  }
  return new Set(ids).size===ids.length?ids:null;
}
export function fragmentData(centres,charges,indices,formal=null){
  if(!Array.isArray(charges)||charges.length!==centres.length||!indices?.length||new Set(indices).size!==indices.length||
    !indices.every(i=>Number.isInteger(i)&&Number.isFinite(charges[i])&&centres[i]))return null;
  const sums=new Map(),hasFormal=formal?.length===charges.length&&formal.every(Number.isSafeInteger);
  for(const i of indices){
    const symbol=centres[i][0],r=sums.get(symbol)||{name:symbol,n:0,charge:0,formal:hasFormal?0:null};
    r.n++;r.charge+=charges[i];if(hasFormal)r.formal+=formal[i];
    sums.set(symbol,r);
  }
  return {elements:[...sums.values()],total:sum(indices.map(i=>charges[i])),formal:hasFormal?sum(indices.map(i=>formal[i])):null};
}
export function frontierSpacings(b){
  if(!Array.isArray(b?.levels)||!Number.isInteger(b.homo)||b.homo<0||b.homo+1>=b.levels.length)return [];
  const {levels,homo:h}=b;
  return [h-1,h,h+1].filter(i=>i>=0&&i+1<levels.length).map(i=>({i,gap:levels[i+1]-levels[i]}));
}
// Integral of the standard normal over [start, start + span] within ±6σ.
// Integrate the midpoint series directly, even for narrow windows in one
// tail where subtracting two rounded CDF values could give zero. In each
// segment x = m + h*t, |t| <= 1. The coefficients of exp(-mh*t-h²t²/2)
// follow from its derivative. Odd terms integrate to zero. With |mh| <= 3,
// h <= 1/2 the omitted terms are bounded by exp(14)/4^42 < 7e-20.
function gaussianMass(start,span){
  if(!(span>0))return 0;
  const n=Math.ceil(span),h=span/(2*n);
  let mass=0;
  for(let i=0;i<n;i++){
    const m=start+(2*i+1)*h,a=-m*h,b=-h*h;
    let prev=1,term=a,value=1;
    for(let k=2;k<=40;k++){
      const next=(a*term+b*prev)/k;
      prev=term;term=next;
      if(k%2===0)value+=term/(k+1);
    }
    mass+=value*Math.exp(-.5*m*m);
  }
  return mass*2*h/Math.sqrt(2*Math.PI);
}
const cutoff=6,fullMass=gaussianMass(-cutoff,2*cutoff);
// A unit Gaussian represents one state (or its given occupation). Apply
// the same finite support to the reported integral and the sampled plot.
// Do not renormalize cropped peaks or change the discrete energies.
export function levelDensity(bands,{sigma=.15,weighted=false,window=null}={}){
  if(!(sigma>=.01&&sigma<=5)||!Number.isFinite(sigma)||!Array.isArray(bands)||![1,2].includes(bands.length)||
     bands.some(b=>!Array.isArray(b?.levels)||!b.levels.length||b.levels.length>2000)||
     window!=null&&(!Array.isArray(window)||window.length!==2||!window.every(Number.isFinite)))return null;
  const all=bands.flatMap(b=>b.levels);
  if(all.length>2000||!all.every(Number.isFinite)||
      weighted&&bands.some(b=>!Array.isArray(b.occupation)||b.occupation.length!==b.levels.length||
        !b.occupation.every(v=>Number.isFinite(v)&&v>=-1e-6)))return null;
  const radius=cutoff*sigma;
  const [min,max]=window||[Math.min(...all)-radius,Math.max(...all)+radius];
  if(!(max>min)||!Number.isFinite(max-min))return null;
  // Keep each line resolved even for a compact state on an extended scale.
  // Combine a uniform scaffold with exact neighbourhoods of every state.
  const ticks=new Set(Array.from({length:601},(_,i)=>min+(max-min)*i/600));
  for(const e of all)for(let j=-6*cutoff;j<=6*cutoff;j++){
    const x=e+j*sigma/6;if(x>min&&x<max)ticks.add(x);
  }
  const xs=[...ticks].sort((a,b)=>a-b);
  const factor=1/(sigma*Math.sqrt(2*Math.PI));
  const curves=bands.map(b=>{
    const ys=new Float64Array(xs.length);
    let area=0,correction=0;
    for(const [i,e] of b.levels.entries()){
      const weight=weighted?Math.max(0,b.occupation[i]):1,amp=factor*weight;
      const left=e-radius,right=e+radius;
      if(!amp||right<min||left>max)continue;
      const start=Math.max(left,min),end=Math.min(right,max);
      const mass=start===left&&end===right?fullMass:gaussianMass((start-e)/sigma,(end-start)/sigma);
      const add=mass*weight-correction,total=area+add;
      correction=(total-area)-add;area=total;
      let lo=0,hi=xs.length;
      while(lo<hi){const m=(lo+hi)>>1;if(xs[m]<left)lo=m+1;else hi=m;}
      for(let j=lo;j<xs.length&&xs[j]<=right;j++)ys[j]+=amp*Math.exp(-.5*((xs[j]-e)/sigma)**2);
    }
    let gridArea=0,peak=0;
    for(let i=1;i<xs.length;i++)gridArea+=(xs[i]-xs[i-1])*(ys[i]+ys[i-1])/2;
    for(const y of ys)peak=Math.max(y,peak);
    return {label:b.channel||'MO',ys,area,gridArea,peak};
  });
  return {min,max,xs,curves,sigma,weighted,cutoff};
}
