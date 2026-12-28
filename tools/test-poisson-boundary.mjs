// Synthetic photon counts only. The reference below solves the score
// equations in B/A and tau. It uses neither the production fit, its grid,
// nor the curvature routines to obtain the independent estimates.
import assert from 'node:assert/strict';
import {decayFit} from '../frontend/dist/js/photo-decay.js';

function trace(seed,b=0,n=81){
  let state=seed;
  const uniform=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return (state+.5)/4294967296;};
  function poisson(lambda){
    let v=0;
    while(lambda>0){
      const chunk=Math.min(20,lambda);
      lambda-=chunk;
      const edge=Math.exp(-chunk);
      let p=1;
      while((p*=uniform())>edge)v++;
    }
    return v;
  }
  return Array.from({length:n},(_,i)=>[i*.1,poisson(b+1000*Math.exp(-i*.1/2))]);
}
const sum=(data,fn)=>data.reduce((s,v,i)=>s+fn(v,i),0);
const near=(a,b,tolerance)=>assert(Math.abs(a-b)<=tolerance,JSON.stringify({a,b,tolerance}));
function reference(data,t){
  const n=data.length,y=sum(data,v=>v[1]),g=data.map(v=>Math.exp(-v[0]/t)),area=sum(g,v=>v);
  const score=r=>sum(data,(v,i)=>v[1]*(area-n*g[i])/(g[i]+r));
  let lo=0,hi=1;
  if(score(0)>0){
    assert(score(hi)<0);
    for(let j=0;j<54;j++){
      const r=(lo+hi)/2;
      if(score(r)>0)lo=r;else hi=r;
    }
  }
  const a=y/(area+n*lo),b=lo*a;
  const slope=sum(data,([x,y],i)=>x*g[i]*(y/(g[i]+lo)-a));
  const d=2*sum(data,([x,y],i)=>{
    const mu=a*g[i]+b;
    return mu-y+(y?y*Math.log(y/mu):0);
  });
  return {a,b,t,d,slope};
}
function referenceFit(data){
  let lo=1.4,hi=2.5;
  assert(reference(data,lo).slope>0&&reference(data,hi).slope<0);
  for(let k=0;k<44;k++){
    const t=(lo+hi)/2;
    if(reference(data,t).slope>0)lo=t;else hi=t;
  }
  return reference(data,(lo+hi)/2);
}
function conditionalSE(points,t){
  const m=sum(points,p=>p[2]),u=sum(points,p=>p[0]*p[2]),v=sum(points,p=>p[0]**2*p[2]);
  return t*t/Math.sqrt(v-u*u/m);
}
const options={counts:true,order:1,background:true};
let boundary=0,covered=0,first40=0;
for(let seed=1;seed<=320;seed++){
  const data=trace(seed),raw=data.flat(),r=decayFit(raw,options),{a,t,se}=r.parts[0];
  assert(r.backgroundFit&&r.backgroundBoundary===(r.background===0));
  assert.deepEqual(raw,data.flat());
  near(r.deviance,sum(r.points,p=>p[3]**2),1e-8);
  near(r.reduced,r.deviance/(data.length-3),1e-10);
  near(r.aicc,r.deviance+6+24/(data.length-4),1e-10);
  if(seed<=40){
    const check=referenceFit(data);
    near(t,check.t,2e-6);
    near(a,check.a,.001);
    near(r.background,check.b,.0001);
    near(r.deviance,check.d,1e-7);
    assert.equal(r.backgroundBoundary,check.b===0);
    const fixed=decayFit(raw,{...options,background:false});
    assert(!fixed.backgroundFit&&!fixed.backgroundBoundary&&!fixed.profileTau);
    assert.equal(fixed.seBasis,'conditional-fixed');
    near(fixed.parts[0].se,conditionalSE(fixed.points,fixed.parts[0].t),1e-12);
  }
  const slope=sum(r.points,p=>p[1]===0?-1:p[1]/p[2]-1);
  if(!r.backgroundBoundary){
    near(slope,0,1e-4);
    assert.equal(r.seBasis,'joint');
    assert.equal(r.profileTau,null);
    continue;
  }
  boundary++;
  if(seed<=40)first40++;
  assert(slope<=1e-5);
  assert.equal(r.seBasis,'conditional-boundary');
  near(se,conditionalSE(r.points,t),1e-12);
  const {lo,hi,delta}=r.profileTau;
  assert(lo<t&&t<hi&&delta===3.84);
  if(lo<=2&&2<=hi)covered++;
  if(seed<=40){
    near(reference(data,lo).d-r.deviance,delta,1e-5);
    near(reference(data,hi).d-r.deviance,delta,1e-5);
  }
}
assert.equal(first40,20);
assert(boundary>100&&boundary<220&&covered>0);
for(const b of [3,10,20])for(const seed of [2,9,16,23]){
  const data=trace(seed,b),r=decayFit(data.flat(),options),other=referenceFit(data);
  near(r.parts[0].t,other.t,2e-6);near(r.background,other.b,1e-4);near(r.deviance,other.d,1e-7);
}
for(const n of [51,81,101,151,251,501,1001]){
  const xy=Array.from({length:n},(_,i)=>[i*.1,Math.floor(1000*Math.exp(-i*.1/2))]).flat();
  const fit=decayFit(xy,options);
  assert(fit.backgroundBoundary&&fit.points.every(p=>p.every(Number.isFinite)));
  near(fit.parts[0].se,conditionalSE(fit.points,fit.parts[0].t),1e-12);
}
const response=[],counts=[];
for(let i=0;i<50000;i++){
  const x=i*.001;
  response.push(x,i===2?1:0);
  counts.push(x,i>=2?Math.floor(1000*Math.exp(-(x-.002)/2)):0);
}
const long=decayFit(counts,{...options,response});
assert(long.backgroundBoundary&&long.irf&&long.points.length===50000);
assert(long.profileTau&&long.profileTau.lo<long.parts[0].t&&long.parts[0].t<long.profileTau.hi);
assert(long.points.every(p=>p.every(Number.isFinite)));
near(long.parts[0].t,2,.04);
assert.throws(()=>decayFit([...counts,50,0],options),/decay/);
const two=Array.from({length:401},(_,i)=>[i*.1,Math.floor(8000*Math.exp(-i*.1/1.2)+2000*Math.exp(-i*.1/4.5))]).flat();
const multi=decayFit(two,{...options,order:2});
assert(multi.backgroundBoundary&&!multi.profileTau&&multi.parts.every(c=>c.se>0));
near(multi.parts[0].t,1.2,.04);near(multi.parts[1].t,4.5,.1);
console.log('Poisson fits passed. Seeds 1–40: 20 boundary, 20 interior. Reference scores, SE, profile roots, positive backgrounds, two components, IRF with 50,000 bins and 50,001 rejection.');
console.log('Synthetic B=0, tau=2, A=1000, 81 samples: profile range contained 2 for '+covered+'/'+boundary+' boundary fits among 320 draws. This is a scenario check only.');
