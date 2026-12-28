// Positive exponential decay with an optional measured impulse response.
// The tail model uses the start of the chosen interval as its time origin.
// With a response, retain the entire history up to the first fitted bin.
const invalid=code=>{throw RangeError(code);};
const clamp=(x,a,b)=>Math.min(Math.max(x,a),b);
const sum=a=>a.reduce((s,x)=>s+x,0);
const maximum=a=>a.reduce((s,x)=>Math.max(s,x),-Infinity);
const minimum=a=>a.reduce((s,x)=>Math.min(s,x),Infinity);
const vector=n=>new Float64Array(n);
const matrix=n=>Array.from({length:n},()=>vector(n));
const dot=(a,b,w)=>{
  let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i]*w[i];
  return s;
};

// Scale before pivoting. Small pivots also flag unidentifiable lifetimes.
function solve(a,y,lambda=0){
  const n=y.length,d=a.map((r,i)=>Math.sqrt(r[i]));
  if(!d.every(x=>Number.isFinite(x)&&x>0))return null;
  const b=a.map((r,i)=>[...r.map((v,j)=>v/(d[i]*d[j])+(i===j?lambda:0)),y[i]/d[i]]);
  for(let i=0;i<n;i++){
    let pos=i;
    for(let j=i+1;j<n;j++)if(Math.abs(b[j][i])>Math.abs(b[pos][i]))pos=j;
    [b[i],b[pos]]=[b[pos],b[i]];
    const p=b[i][i];
    if(!(Math.abs(p)>1e-11))return null;
    for(let k=i;k<=n;k++)b[i][k]/=p;
    for(let j=0;j<n;j++)if(j!==i){
      const q=b[j][i];
      for(let k=i;k<=n;k++)b[j][k]-=q*b[i][k];
    }
  }
  const x=b.map((r,i)=>r[n]/d[i]);
  return x.every(Number.isFinite)?x:null;
}

function curve(data,tau,gradient=false){
  const {x,offset,irf,n}=data,c=vector(n),g=gradient?vector(n):null;
  if(irf){
    let y=0,d=0;
    for(let i=0;i<x.length;i++){
      const z=i?(x[i]-x[i-1])/tau:0,f=Math.exp(-z);
      d=(d+y*z)*f;
      y=y*f+irf[i];
      if(i>=offset){c[i-offset]=y;if(g)g[i-offset]=d;}
    }
  }else{
    for(let i=0;i<n;i++){
      const t=(x[i]-x[0])/tau;
      c[i]=Math.exp(-t);
      if(g)g[i]=t*c[i];
    }
  }
  return [c,g];
}

function prepare(xy,{from=-Infinity,to=Infinity,response=null,counts=false,background=true}){
  if(!Array.isArray(xy)||xy.length<32||xy.length%2||xy.length>100000||
    !xy.every(v=>Number.isFinite(v)&&Math.abs(v)<1e25))invalid('decay');
  const x=[],y=[],irf=response?[]:null;
  if(response&&(!Array.isArray(response)||response.length!==xy.length))invalid('irf');
  let offset=0,dt=Infinity,peak=0,top=-1,step=xy[2]-xy[0];
  for(let i=0;i<xy.length;i+=2){
    const t=xy[i],v=xy[i+1];
    if(i&&!(t>xy[i-2]))invalid('decay');
    if(response&&(!(Math.abs(response[i]-t)<=step*1e-6)||!(Number.isFinite(response[i+1])&&response[i+1]>=0&&response[i+1]<1e25)||
      i&&Math.abs(t-xy[i-2]-step)>step*1e-5))invalid('irf');
    if(t>to||t<from&&!irf)continue;
    x.push(t);
    if(irf)irf.push(response[i+1]);
    if(t<from){offset++;continue;}
    if(i&&y.length)dt=Math.min(dt,t-xy[i-2]);
    if(v>peak){peak=v;top=y.length;}
    if(counts&&(v<0||!Number.isInteger(v)||!Number.isSafeInteger(v)))invalid('counts');
    y.push(v);
  }
  const n=y.length;
  if(n<16||top<0||top>=n-5||!(peak>1e-25))invalid('interval');
  const span=x.at(-1)-x[offset];
  if(!(span>1e-15&&span<1e18&&dt>0))invalid('interval');
  if(irf){
    const total=sum(irf);
    if(!(total>0)||irf.at(-1)>.05*maximum(irf))invalid('irf');
    for(let i=0;i<irf.length;i++)irf[i]/=total;
  }
  const z=y.map(v=>v/peak);
  if(z.some(v=>v< -5)||maximum(z)-minimum(z)<1e-7)invalid('interval');
  return {x,y,offset,irf,n,peak,z,counts,background,span,dt};
}

// Variable projection on a coarse log grid. Fit the linear coefficients
// once per candidate using a precomputed Gram matrix.
function seeds(data,order){
  const {n,z,peak,counts,dt,span,background}=data;
  const min=Math.max(.45*dt,span/1e5),max=span*1.6;
  const ts=Array.from({length:29},(_,i)=>min*(max/min)**(i/28));
  const basis=ts.map(t=>curve(data,t)[0]);
  if(background)basis.push(vector(n).fill(1));
  const w=Float64Array.from(z,v=>counts?1/Math.max(v,2/peak):1);
  const gram=basis.map((r,i)=>basis.map((s,j)=>i<=j?dot(r,s,w):0));
  for(let i=0;i<basis.length;i++)for(let j=0;j<i;j++)gram[i][j]=gram[j][i];
  const rhs=basis.map(r=>dot(r,z,w));
  const candidates=[];
  function visit(indices,start){
    if(indices.length<order){
      for(let k=start;k<=ts.length-(order-indices.length);k++)visit([...indices,k],k+1);
      return;
    }
    const ids=background?[...indices,ts.length]:indices;
    const y=ids.map(i=>rhs[i]),a=ids.map(i=>ids.map(j=>gram[i][j]));
    let b=solve(a,y);
    if(!b)return;
    if(counts&&background&&b[order]<0){
      b=solve(a.slice(0,order).map(r=>r.slice(0,order)),y.slice(0,order));
      if(!b)return;
      b.push(0);
    }
    if(indices.some((_,i)=>b[i]<1e-7||b[i]>1000))return;
    const score=-sum(b.map((v,i)=>v*y[i]));
    const params=indices.flatMap((j,i)=>[Math.log(b[i]),Math.log(ts[j])]);
    if(background)params.push(b[order]);
    candidates.push({score,params,indices});
  }
  visit([],0);
  candidates.sort((a,b)=>a.score-b.score);
  const chosen=[];
  for(const row of candidates){
    if(chosen.some(s=>s.indices.every((k,i)=>Math.abs(k-row.indices[i])<2)))continue;
    chosen.push(row);
    if(chosen.length===(order===1?1:3))break;
  }
  return chosen;
}

// Poisson deviance, including a zero observation with a zero model mean.
// Use log1p near equality and keep impossible observations out of the fit.
function deviance(y,mu){
  if(y===0)return 2*mu;
  if(!(mu>0))return Infinity;
  const e=(mu-y)/y;
  return 2*Math.max(0,Math.abs(e)<.5?y*(e-Math.log1p(e)):mu-y+y*(Math.log(y)-Math.log(mu)));
}

function evaluate(data,p){
  const {z,n,background,counts}=data;
  const yhat=vector(n).fill(background?p.at(-1):0);
  const cols=[];
  for(let k=0;k+1<p.length;k+=2){
    const [c,d]=curve(data,Math.exp(p[k+1]),true);
    const a=Math.exp(p[k]);
    for(let i=0;i<n;i++){
      c[i]*=a;d[i]*=a;yhat[i]+=c[i];
    }
    cols.push(c,d);
  }
  if(background)cols.push(vector(n).fill(1));
  const w=vector(n),errors=vector(n);
  let score=0;
  for(let i=0;i<n;i++){
    const v=yhat[i],r=z[i]-v;
    errors[i]=r;
    if(counts){
      score+=deviance(z[i],v);
      // Only bound the reciprocal in the linear solver, never the likelihood.
      w[i]=1/Math.max(1e-250,v);
    }else{w[i]=1;score+=r*r;}
  }
  const h=matrix(p.length),rhs=vector(p.length);
  for(let i=0;i<p.length;i++){
    rhs[i]=dot(cols[i],errors,w);
    for(let j=0;j<=i;j++)h[i][j]=h[j][i]=dot(cols[i],cols[j],w);
  }
  return {score,yhat,h,rhs,errors};
}

function refine(data,seed,order,boundary=false){
  const {counts,dt,span,n,peak,z,x,offset,irf,background}=data;
  const lower=Math.log(Math.max(.15*dt,span/1e6)),upper=Math.log(span*6);
  let p=seed.slice(),lambda=1e-3,fit=evaluate(data,p),settled=false;
  if(!Number.isFinite(fit.score))return null;
  for(let iter=0;iter<100;iter++){
    const step=solve(fit.h,fit.rhs,lambda);
    if(!step)break;
    const next=p.map((v,i)=>{
      if(i===2*order)return clamp(v+step[i],counts?0:-5,5);
      const t=v+clamp(step[i],-1,1);
      return i%2?clamp(t,lower,upper):clamp(t,-25,8);
    });
    const mag=Math.max(...next.map((v,i)=>Math.abs(v-p[i])));
    if(mag<1e-9&&lambda<.1){settled=true;break;}
    const trial=evaluate(data,next);
    if(trial.score<fit.score){
      const improvement=fit.score-trial.score;
      p=next;fit=trial;lambda=Math.max(1e-10,lambda*.25);
      if(improvement<1e-12*fit.score||fit.score<1e-22){settled=true;break;}
    }else{
      if(mag<1e-6&&lambda<1){settled=true;break;}
      lambda*=6;
      if(lambda>1e10)break;
    }
  }
  if(!settled||!Number.isFinite(fit.score))return null;
  if(counts&&background){
    // A projected step at B=0 is not an interior solution. Refit that face
    // separately and check its one-sided score with the other parameters free.
    if(!(p.at(-1)>0)||Math.abs(fit.rhs.at(-1))>1e-5*n)return null;
  }
  if(boundary){
    let slope=0;
    for(let i=0;i<n;i++)slope+=z[i]===0?-1:z[i]/fit.yhat[i]-1;
    if(!(slope<=1e-7*n))return null;
  }
  const variance=counts?1/peak:fit.score/(n-p.length);
  const parts=[];
  for(let i=0;i<order;i++){
    const a=Math.exp(p[2*i])*peak,t=Math.exp(p[2*i+1]);
    const basis=vector(p.length);basis[2*i+1]=1;
    const row=solve(fit.h,basis);
    if(!row||row[2*i+1]<=0||!(t>Math.exp(lower)*1.001&&t<span*5.99))return null;
    const se=t*Math.sqrt(variance*row[2*i+1]);
    if(!Number.isFinite(se)||a<peak*1e-5)return null;
    parts.push({a,t,se});
  }
  parts.sort((a,b)=>a.t-b.t);
  const total=sum(parts.map(c=>c.a)),area=sum(parts.map(c=>c.a*c.t));
  for(const [i,c] of parts.entries()){
    c.fraction=c.a/total;
    c.weight=c.a*c.t/area;
    if(c.fraction<1e-5||c.weight<1e-5||i&&c.t<1.035*parts[i-1].t)return null;
  }
  // Keep the nominal parameter penalty when the fitted background is active.
  const k=p.length+(boundary?1:0)+(counts?0:1);
  const score=counts?fit.score*peak:n*Math.log(Math.max(1e-28,fit.score/n));
  const aicc=score+2*k+2*k*(k+1)/(n-k-1);
  let err=0,sse=0,ss=0,serial=0,denom=0;
  const avg=sum(z)/n;
  const points=Array.from(fit.errors,(v,i)=>{
    const obs=data.y[i],pred=peak*fit.yhat[i];
    sse+=v*v;ss+=(z[i]-avg)**2;
    let residual=v*peak;
    if(counts)residual=Math.sign(v)*Math.sqrt(deviance(obs,pred));
    serial+=err*residual;denom+=residual**2;err=residual;
    return [x[i+offset],obs,pred,residual];
  });
  const ampMean=area/total,intMean=sum(parts.map(c=>c.weight*c.t));
  return {parts,order,points,ampMean,intMean,aicc,counts,irf:!!irf,r2:1-sse/ss,
    background:background?p.at(-1)*peak:0,backgroundFit:background||boundary,
    backgroundBoundary:boundary,seBasis:boundary?'conditional-boundary':background?'joint':'conditional-fixed',
    deviance:counts?score:null,reduced:counts?score/(n-k):null,rmse:Math.sqrt(sse/n)*peak,
    lag:denom>1e-20?serial/denom:0,weak:parts.some(c=>c.se>.3*c.t||c.t>span)};
}

// For one lifetime and Poisson counts, the fitted total equals the observed
// total. At each fixed tau the remaining nuisance parameter is the fraction
// of that total due to background. Its log likelihood is concave on [0,1].
function profileAt(data,tau){
  const {n,y}=data,[g]=curve(data,tau);
  const total=sum(y),area=sum(g),flat=1/n;
  if(!(area>0))return {deviance:Infinity};
  for(let i=0;i<n;i++)g[i]/=area;
  function score(b){
    let s=0;
    for(let i=0;i<n;i++)if(y[i]){
      const m=(1-b)*g[i]+b*flat;
      if(!m)return Infinity;
      s+=y[i]*(flat-g[i])/m;
    }
    return s;
  }
  let b=0;
  if(score(0)>0){
    let lo=0,hi=1;
    for(let k=0;k<44;k++){
      const mid=(lo+hi)/2;
      if(score(mid)>0)lo=mid;else hi=mid;
    }
    b=(lo+hi)/2;
  }
  let d=0;
  for(let i=0;i<n;i++)d+=deviance(y[i],total*((1-b)*g[i]+b*flat));
  return {deviance:d,a:total*(1-b)/area,t:tau,b:total*b*flat};
}

function singlePoissonFit(data){
  let lo=Math.log(Math.max(.15*data.dt,data.span/1e6)),hi=Math.log(6*data.span);
  const ratio=(Math.sqrt(5)-1)/2;
  let left=profileAt(data,Math.exp(hi-ratio*(hi-lo))),right=profileAt(data,Math.exp(lo+ratio*(hi-lo)));
  for(let k=0;k<41;k++){
    if(left.deviance<right.deviance){
      hi=Math.log(right.t);right=left;left=profileAt(data,Math.exp(hi-ratio*(hi-lo)));
    }else{
      lo=Math.log(left.t);left=right;right=profileAt(data,Math.exp(lo+ratio*(hi-lo)));
    }
    if(!Number.isFinite(lo+hi))return null;
  }
  const {a,t,b}=left.deviance<right.deviance?left:right;
  if(!(a>0&&Number.isFinite(a)))return null;
  const seed=[Math.log(a/data.peak),Math.log(t)];
  return b===0?refine({...data,background:false},seed,1,true):refine(data,[...seed,b/data.peak],1);
}

function profileRange(data,result){
  const {t,se}=result.parts[0],delta=3.84;
  const threshold=result.deviance+delta;
  function edge(direction,limit){
    const max=Math.abs(Math.log(limit/t));
    let lo=0,hi=Math.min(max,Math.max(1e-7,2*se/t));
    const above=h=>profileAt(data,t*Math.exp(direction*h)).deviance>=threshold;
    while(!above(hi)){
      if(hi>=max)return null;
      lo=hi;hi=Math.min(max,2*hi);
    }
    for(let k=0;k<25;k++){
      const mid=(lo+hi)/2;
      if(above(mid))hi=mid;else lo=mid;
    }
    const value=t*Math.exp(direction*(lo+hi)/2);
    // A numerical discontinuity is not a likelihood crossing.
    return Math.abs(profileAt(data,value).deviance-threshold)<1e-3?value:null;
  }
  const lo=edge(-1,Math.max(.15*data.dt,data.span/1e6)),hi=edge(1,6*data.span);
  return lo&&hi?{lo,hi,delta}:null;
}

export function decayFit(xy,options={}){
  const {order=0}=options;
  if(![0,1,2,3].includes(order))invalid('decay');
  const data=prepare(xy,options);
  let best;
  const candidates=[];
  for(const k of order?[order]:[1,2,3]){
    const fits=seeds(data,k).map(({params})=>refine(data,params,k)).filter(Boolean);
    if(data.counts&&data.background){
      const fixed={...data,background:false};
      for(const {params} of seeds(fixed,k)){
        const r=refine(fixed,params,k,true);
        if(r)fits.push(r);
      }
      if(!fits.length&&k===1){
        const r=singlePoissonFit(data);
        if(r)fits.push(r);
      }
    }
    const r=fits.sort((a,b)=>a.aicc-b.aicc)[0];
    if(!r)continue;
    candidates.push({order:k,aicc:r.aicc});
    if(!best||r.aicc<best.aicc-2)best=r;
  }
  if(!best||best.r2<=0||!Number.isFinite(best.r2))invalid('unresolved');
  const profileTau=best.backgroundBoundary&&best.order===1?profileRange(data,best):null;
  return {...best,candidates,profileTau};
}
