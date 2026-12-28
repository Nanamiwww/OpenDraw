// Relative *spectral* power, not a reflectance curve. Keep photon and
// radiant-energy units explicit. All coordinates and integrals are local.
import {bandSummary} from './research-values.js';
import {signalBasis,validSignalUnit} from './optical-units.js';
export const cieSource='CIE 2019, 1931 standard observer (2°). DOI 10.25039/CIE.DS.xvudnb9b, CC BY-SA 4.0';
const sum=a=>a.reduce((v,x)=>v+x,0);
const invalid=code=>{throw RangeError(code);};
const ascending=xy=>{
  if(xy[0]<xy[2])return xy;
  const out=[];
  for(let i=xy.length-2;i>=0;i-=2)out.push(xy[i],xy[i+1]);
  return out;
};
export function parseObserver(text){
  const rows=text.trim().split(/\r?\n/).map(s=>s.split(',').map(Number));
  const sums=[280245,106.865469489595,106.8569171011719,106.892251278636];
  if(rows.length!==471||rows.some((r,i)=>r.length!==4||r[0]!==360+i||!r.every(v=>Number.isFinite(v)&&v>=0))||
    sums.some((v,j)=>Math.abs(sum(rows.map(r=>r[j]))-v)>1e-9))invalid('observer');
  return rows;
}
let dataset;
export async function observer(){
  if(!dataset){
    const reply=await fetch(new URL('../lib/cie1931/CIE_xyz_1931_2deg.csv',import.meta.url));
    if(!reply.ok)invalid('observer');
    dataset=parseObserver(await reply.text());
  }
  return dataset;
}

// Describe the actual integration nodes. At most two nodes can be
// interpolated window endpoints. Do not clamp, shift or rewrite samples.
function negativeDetails(crop){
  let count=0,first=null,last=null,minimum=Infinity,minimumAt=null;
  for(let i=0;i<crop.length;i+=2){
    if(crop[i+1]>=0)continue;
    count++;
    first??=crop[i];last=crop[i];
    if(crop[i+1]<minimum){minimum=crop[i+1];minimumAt=crop[i];}
  }
  return count?{count,total:crop.length/2,minimum,minimumAt,first,last}:null;
}

// SI exact constants. I is a spectral *density* per nm, and the existing
// first moment uses wavelength in nm. The integral dλ is already in nm:
// apply 1e-9 just once to the wavelength in the energy per photon hc/λ.
const hc=6.62607015e-34*299792458;
const watts={'W/nm':1,'mW/nm':1e-3,'μW/nm':1e-6,'nW/nm':1e-9};
function photonIntegral(source,unit,area){
  if(!source||signalBasis(source)!==unit)return null;
  if(Object.hasOwn(watts,source)){
    const factor=watts[source]*1e-9/hc;
    return {value:area*factor,unit:'photons/s',factor};
  }
  if(source==='photons/nm'||source==='photons/s/nm')
    return {value:area,unit:source.slice(0,-3),factor:1};
  // Bare W, counts and photons/s may instead describe complete bins.
  return null;
}
const firstMoment=(a,b,u,v)=>(b-a)*((2*a+b)*u+(a+2*b)*v)/6;
const integral=(a,b,u,v)=>(b-a)*(u+v)/2;
// TSV audit columns: density at the actual (possibly interpolated)
// node, then photons in the preceding wavelength interval. λ·I is
// quadratic on a linear power segment; its endpoint trapezoid is biased.
export function photonRow({crop,unit,photonIntegral:q},i){
  const x=crop[i],y=crop[i+1],power=unit==='energy';
  const segment=power?firstMoment:integral;
  return [x,y,(power?x*y:y)*q.factor,
    i?segment(crop[i-2],x,crop[i-1],y)*q.factor:null];
}
export function emission(xy,cmf,{sourceUnit=xy?.signalUnit||'',unit=signalBasis(sourceUnit)||'energy',baseline=0,from,to}={}){
  if(!xy||xy.length%2||xy.length<4||xy.length>200000||!['energy','photon'].includes(unit)||
    !(Math.abs(baseline)<1e30))invalid('emission');
  const a=ascending(xy);
  const lo=from??a[0],hi=to??a.at(-2);
  if(!(lo>=a[0]&&hi<=a.at(-2)&&lo<hi))invalid('window');
  let area=0,photonArea=0,moment=0,largestStep=0;
  const xyz=[0,0,0],crop=[];
  for(let i=0;i<a.length;i+=2){
    const w=a[i],v=a[i+1]-baseline;
    if(!(w>0&&w<1e7&&Math.abs(v)<2e30)||i&&w<=a[i-2])invalid('emission');
    if(!i||w<=lo||a[i-2]>=hi)continue;
    const start=Math.max(lo,a[i-2]),end=Math.min(hi,w);
    const leftValue=a[i-1]-baseline;
    // Preserve exact sample values at both ends. Back-extrapolating one
    // interval can turn a zero baseline into a spurious negative sample.
    const y=x=>x===a[i-2]?leftValue:x===w?v:
      ((w-x)*leftValue+(x-a[i-2])*v)/(w-a[i-2]);
    if(!crop.length)crop.push(start,y(start));
    crop.push(end,y(end));
    const seg=integral(start,end,y(start),y(end));
    // Exact first moment of a piecewise linear spectrum.
    const m=firstMoment(start,end,y(start),y(end));
    area+=seg;moment+=m;
    photonArea+=unit==='energy'?m:seg;
    let x=Math.max(360,start);
    const stop=Math.min(830,end);
    if(!(stop>x))continue;
    largestStep=Math.max(largestStep,w-a[i-2]);
    while(x<stop){
      const k=Math.floor(x),z=Math.min(k+1,stop),mid=(x+z)/2;
      const left=cmf[k-360],right=cmf[k-359];
      // Convert photon samples at their actual wavelengths first. Linear
      // interpolation of photon counts divided by the evaluation wavelength
      // gives a different result from interpolating the corresponding power.
      const power=t=>unit==='photon'?
        ((w-t)*(leftValue/a[i-2])+(t-a[i-2])*(v/w))/(w-a[i-2]):y(t);
      // Each segment lies in one 1 nm CMF interval and one sample
      // interval. Simpson is exact for linear power x linear CMF.
      for(let j=0;j<3;j++){
        const cm=t=>left[j+1]+(right[j+1]-left[j+1])*(t-k);
        xyz[j]+=(z-x)*(power(x)*cm(x)+4*power(mid)*cm(mid)+power(z)*cm(z))/6;
      }
      x=z;
    }
  }
  const stats=bandSummary(crop);
  const details=negativeDetails(crop),neg=!!details;
  if(!(area>0&&stats.max>0&&photonArea>0))
    throw Object.assign(RangeError('emission'),{negativeDetails:details});
  const total=sum(xyz);
  const chroma=total>0&&xyz.every(x=>x>=0)&&!neg?xyz.map(n=>n/total):null;
  return {lo,hi,unit,baseline,crop,...stats,area,photonArea,centroid:neg?null:moment/area,
    photonIntegral:neg?null:photonIntegral(sourceUnit,unit,photonArea),
    chroma,xyz,negative:neg,negativeDetails:details,coarse:largestStep>10,
    truncated:Math.max(crop[1],crop.at(-1))>.02*stats.max};
}

// Conversion for a relative screen swatch only. Keep chromaticity values
// untouched, including colours outside the display gamut.
export function swatch([x,y,z]){
  const linear=[3.24096994*x-1.53738318*y-.49861076*z,-.96924364*x+1.8759675*y+.04155506*z,
    .05563008*x-.20397696*y+1.05697151*z];
  const m=Math.max(...linear);
  if(!(m>0))return null;
  return {clipped:linear.some(c=>c<0),rgb:linear.map(c=>{
    const v=Math.max(0,c/m);
    return Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
  })};
}

// Preserve an exactly constant column. Summing identical floating-point
// blanks and then dividing can manufacture a slope in I0/I, amplified
// again by the molarity and lifetime conversions. Do not threshold small
// genuine changes or round the raw measurements.
function columnMean(rows,column){
  const first=rows[0][column];
  if(rows.every(r=>r[column]===first))return first;
  let total=0,correction=0;
  for(const row of rows){
    const v=row[column],next=total+v;
    correction+=Math.abs(total)>=Math.abs(v)?(total-next)+v:(v-next)+total;
    total=next;
  }
  return (total+correction)/rows.length;
}

export function regression(rows,intercept=null){
  if(!Array.isArray(rows)||rows.length<2||rows.length>20000||
    rows.some(r=>!Array.isArray(r)||r.length!==2||r.some(v=>!Number.isFinite(v)||Math.abs(v)>=1e60))||intercept!==null&&!Number.isFinite(intercept))invalid('pairs');
  const n=rows.length,free=intercept===null;
  const mean=columnMean(rows,1);
  const x0=free?columnMean(rows,0):0,y0=free?mean:intercept;
  let xx=0,xy=0,ss=0;
  for(const [x,y] of rows){
    xx+=(x-x0)**2;xy+=(x-x0)*(y-y0);ss+=(y-mean)**2;
  }
  if(!(xx>0)||!Number.isFinite(xy)||!rows.some(r=>r[0]!==rows[0][0]))invalid('pairs');
  const slope=xy/xx,b=y0-x0*slope;
  const points=rows.map(([x,y])=>[x,y,slope*x+b,y-(slope*x+b)]);
  const sse=sum(points.map(p=>p[3]**2)),df=n-(free?2:1);
  const se=df>0?Math.sqrt(sse/df/xx):null;
  const r2=ss>0?1-sse/ss:null;
  if(![slope,b,sse].every(Number.isFinite)||se!=null&&!Number.isFinite(se)||r2!=null&&!Number.isFinite(r2))invalid('pairs');
  return {slope,intercept:b,se,r2,points,df,
    fixedIntercept:!free,belowMean:!free&&ss>0&&sse>ss};
}

function series(rows,fit){
  if(!rows.length||rows.some(([a,s])=>!(a>0&&a<=4&&s>0&&s<1e30)))invalid('yield');
  const points=rows.map(([a,s])=>[-Math.expm1(-Math.LN10*a),s]);
  if(points.length===1){
    if(fit)invalid('free');
    const [f,s]=points[0];
    return {slope:s/f,intercept:0,se:null,r2:null,points:[[f,s,s,0]]};
  }
  if(points.length<3)invalid('series');
  return regression(points,fit?null:0);
}
export function quantumYield(sample,reference,{n=1,refN=1,standard,fit=false}={}){
  // Here the first column is absorbance, not wavelength. Neither a
  // monochromatic excitation wavelength nor a peak position supplies
  // the missing first moment of a broad emission spectrum.
  const units=[sample.signalUnit,reference.signalUnit];
  for(const u of units)if(u){
    if(!validSignalUnit(u)||u==='mAU')invalid('pairs');
    if(signalBasis(u)==='energy'||u.endsWith('/nm'))
      throw Object.assign(RangeError('yieldIntegral'),{signalUnit:u});
  }
  if(units.every(Boolean)&&units[0]!==units[1])
    throw Object.assign(RangeError('yieldUnits'),{signalUnit:units.join(' ≠ ')});
  if(!(n>=1&&n<5&&refN>=1&&refN<5&&standard>0&&standard<=100))invalid('yield');
  const a=series(sample,fit),b=series(reference,fit);
  const phi=standard*(a.slope/b.slope)*(n/refN)**2;
  if(!(a.slope>0&&b.slope>0&&Number.isFinite(phi)&&phi>0))invalid('yield');
  const se=a.se==null||b.se==null?null:phi*Math.hypot(a.se/a.slope,b.se/b.slope);
  if(se!=null&&!Number.isFinite(se))invalid('yield');
  return {phi,sample:a,reference:b,se,dense:[...sample,...reference].some(r=>r[0]>.1)};
}

const units={'M':1,'mM':1e-3,'µM':1e-6,'nM':1e-9};
export function sternVolmer(rows,{unit='mM',free=false,tau0=null}={}){
  if(!Object.hasOwn(units,unit)||rows.length<3||rows.some(r=>r.length!==2||
    !(r[0]>=0&&r[0]<1e15&&r[1]>0&&r[1]<1e30))||
    new Set(rows.map(r=>r[0])).size<3||tau0!==null&&!(tau0>0&&tau0<1e15))invalid('sv');
  const zero=rows.filter(r=>r[0]===0);
  if(!zero.length)invalid('blank');
  const base=columnMean(zero,1);
  const result=regression(rows.map(([x,v])=>[x,base/v]),free?null:1);
  const k=result.slope/units[unit];
  const kq=tau0&&k>0?k*1e9/tau0:null;
  const seM=result.se==null?null:result.se/units[unit];
  if(!Number.isFinite(k)||kq!=null&&!Number.isFinite(kq)||seM!=null&&!Number.isFinite(seM))invalid('sv');
  return {...result,base,k,seM,kq};
}
