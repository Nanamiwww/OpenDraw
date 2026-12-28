// Compare the DOS integral to a normal CDF reference and independent
// composite Simpson integration. No xTB binary or browser required.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {levelDensity} from '../frontend/dist/js/quantum-analysis.js';

const mass6=.9999999980268247;
let checked=0;
function close(x,y,tol=5e-13){
  assert(Number.isFinite(x)&&Math.abs(x-y)<=tol*Math.abs(y),x+' != '+y);
  checked++;
}
function reference(energy,sigma,lo,hi){
  const a=Math.max(energy-6*sigma,lo),b=Math.min(energy+6*sigma,hi);
  if(b<=a)return 0;
  const start=(a-energy)/sigma,n=8192,step=(b-a)/sigma/n;
  let total=0;
  for(let i=0;i<=n;i++){
    const x=start+i*step;
    total+=(i===0||i===n?1:i%2===0?2:4)*Math.exp(-x*x/2);
  }
  return total*step/(3*Math.sqrt(2*Math.PI));
}
function checkGrid(d,curve){
  let area=0;
  for(let j=1;j<d.xs.length;j++){
    assert(d.xs[j]>d.xs[j-1]);
    area+=(d.xs[j]-d.xs[j-1])*(curve.ys[j]+curve.ys[j-1])/2;
  }
  assert.equal(curve.gridArea,area);assert(curve.ys.every(y=>Number.isFinite(y)&&y>=0));
}
const peak=[{levels:[0],occupation:[1]}];
const integral=window=>levelDensity(peak,{sigma:1,window}).curves[0].area;
const masses=[0,.6826894921370859,.9544997361036416,.9973002039367398,.9999366575163338,.9999994266968563,mass6];
for(let i=1;i<=6;i++){
  close(integral([-i,i]),masses[i],5e-15);
  close(integral([0,i]),masses[i]/2,5e-15);
  close(integral([-i,0]),masses[i]/2,5e-15);
}
assert.equal(integral([-7,-6]),0);
assert.equal(integral([6,7]),0);
close(integral([-7,12]),mass6,5e-15);
close(integral([5.8,7]),reference(0,1,5.8,7));
for(const sigma of [.01,.05,.10,.15,.20,.30,.50,5])for(const centre of [0,-17.37,42]){
  for(const [l,r] of [[-5.999,-5.998],[-5.91,4.13],[-1.45,-.59],[.1,.100001],[5.4,5.400000001]]){
    const window=[centre+sigma*l,centre+sigma*r];
    const d=levelDensity([{levels:[centre]}],{sigma,window});
    close(d.curves[0].area,reference(centre,sigma,...window),9e-13);
    assert(d.curves[0].area>0);
  }
}
const bands=[
  {channel:'α',levels:[-20,-3,-2,-1,.2,.2,1.6],occupation:[1,1,1,.75,.25,0,0]},
  {channel:'β',levels:[-17,-3,-1,0,.9,3],occupation:[1,1,.65,.35,0,0]}
];
const snapshot=structuredClone(bands);
for(const sigma of [.05,.10,.15,.20,.30,.50])for(const weighted of [false,true]){
  const full=levelDensity(bands,{sigma,weighted});
  for(const [i,b] of bands.entries()){
    const c=full.curves[i],n=weighted?b.occupation.reduce((s,x)=>s+x,0):b.levels.length;
    close(c.area,n*mass6,4e-15);assert.equal(c.label,b.channel);checkGrid(full,c);
  }
  for(const window of [[-2.4,1.2],[-.025,.05],[-22,-20],[-20,8],[4,4.89],[40,50]]){
    const d=levelDensity(bands,{sigma,window,weighted});
    for(const [i,b] of bands.entries()){
      const target=b.levels.reduce((a,e,k)=>a+(weighted?b.occupation[k]:1)*reference(e,sigma,...window),0);
      close(d.curves[i].area,target);checkGrid(d,d.curves[i]);
    }
  }
}
assert.deepEqual(bands,snapshot);
for(const window of [[1,1],[2,1],[NaN,1],[-Infinity,0],[0,'1'],[0,1,2],'12',{}])
  assert.equal(levelDensity(peak,{window}),null);
for(const invalid of [[],[null],[{levels:[]}],[{levels:[1,2],occupation:[1]}],[{levels:[2],occupation:[NaN]}],
  [{levels:[1],occupation:[-1]}],[{levels:[NaN],occupation:[0]}],[...bands,...peak]])
  assert.equal(levelDensity(invalid,{weighted:true}),null);
const dir=process.env.OPENDRAW_TEST_ORBITALS;
if(dir){
  for(const name of ['benzene','ndi','field-hydroxyl','field-oxygen','ion-Ir']){
    const {result:r}=JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8'));
    const all=r.beta?[r,r.beta]:[r];
    for(const sigma of [.05,.10,.15,.20,.30,.50])for(const weighted of [false,true]){
      const d=levelDensity(all,{sigma,weighted});
      all.forEach((b,i)=>{
        const n=weighted?b.occupation.reduce((s,x)=>s+Math.max(x,0),0):b.levels.length;
        close(d.curves[i].area,n*mass6,5e-15);checkGrid(d,d.curves[i]);
        if(name==='benzene'&&weighted&&sigma===.15){
          assert.equal(d.curves[i].area.toFixed(3),'30.000');
          assert.equal(d.curves[i].gridArea.toFixed(3),'29.996');
        }
      });
    }
  }
}
console.log('DOS passed',checked,'window/reference integrals, independent trapezoids, unchanged raw levels and occupations, spin and fractional weights. Stored xTB inputs:',dir?'5':'not supplied');
