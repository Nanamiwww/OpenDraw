// Offline regression. An optional argument names the unmodified official CIE
// standard illuminant D65 CSV, DOI 10.25039/CIE.DS.hjfjmt59. No downloads.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {emission,parseObserver,regression,sternVolmer,quantumYield} from '../frontend/dist/js/photometry.js';
import {decayFit} from '../frontend/dist/js/photo-decay.js';
import {photoPairs} from '../frontend/dist/js/photo-input.js';
import {readOpticalBatch} from '../frontend/dist/js/uv-import.js';
import {parseOptical,emissionText} from '../frontend/dist/js/uv-file.js';
import {curveTable,stokesShift,multiplets} from '../frontend/dist/js/research-values.js';
import {spinTransitions} from '../frontend/dist/js/spin-system.js';
import {solvents} from '../frontend/dist/js/nmr-solvents.js';
import {fineStructure} from '../frontend/dist/js/isotope-spectrum.js';
const close=(a,b,tol)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=tol,JSON.stringify({a,b,tol}));
let seed=0x162301;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const counters={flat:0,slope:0,yield:0,decay:0,optical:0,spin:0,ms:0,derived:0,metadata:0,bounds:0};
const xy=[450,0,475,1,500,0],numbers='\n450,0\n475,1\n500,0';
const batch=text=>readOpticalBatch([new File([text],'trace-abs.csv')],{kind:'abs',batch:'1',medium:'test'},()=>true);

// A qualified derived measurement must not become the absorption peak
// used for a Stokes shift, or be fed to the colour integrator.
for(const signal of ['Absorbance derivative','Second derivative of absorbance','d(Absorbance)/dλ',
  'Absorbance ratio','ΔAbsorbance','Absorption cross section','Transient absorption',
  'Absorbance difference','Absorbance STD','Absorbance change','Abs 1st derivative',
  '吸光度变化','吸收截面','一阶导数吸收光谱','光学密度比','Optical density ratio']){
  for(const sep of [',',';','\t'])for(const prefix of ['','# ']){
    const raw=prefix+'Wavelength (nm)'+sep+signal+numbers.replaceAll(',',sep);
    const [read]=await batch(raw);
    assert.equal(read.spectrum.kind,'other',raw);
    assert.ok(read.review);assert.deepEqual(read.spectrum.xy,xy);
    assert.throws(()=>emissionText(Buffer.from(raw)));
    assert.throws(()=>photoPairs(curveTable(read.spectrum),'em'));
    counters.derived++;
  }
}
for(const caption of ['Y Axis (Lifetime)','Y-axis (Absorbance)','Y 轴（荧光寿命）','Y1 (τ)',
  'Y [Fluorescence anisotropy]','Y (ΔA)','Y1 (Lifetime [ns])','Y [T%]','ΔA','ΔOD','∆Absorbance']){
  const prefix='# '+caption+'\n';
  assert.throws(()=>photoPairs(prefix+'Wavelength_nm,Y'+numbers,'em'),caption);
  assert.throws(()=>photoPairs(prefix+'C (mM),I'+numbers,'sv','mM','I'),caption);
  assert.throws(()=>photoPairs(prefix+'Time(ns),Counts'+numbers,'time','ns'),caption);
  assert.throws(()=>photoPairs(prefix+'A,I'+numbers,'qy'),caption);
  counters.metadata+=4;
}
assert.deepEqual(photoPairs('# Y Axis (Emission)\nWavelength_nm,Y'+numbers,'em'),xy);
assert.deepEqual(photoPairs('# Y (τ)\nC (mM),Y'+numbers,'sv','mM','τ').flat(),xy);
const template='Measurement type: Wavelength scan\nScan mode: Emission\nEM Start WL: 450 nm\nEM End WL: 500 nm\nData points\nWavelength_nm,Intensity'+numbers;
for(const label of ['450 nm','500 nm'])for(const unit of ['nM','m','µm','μm','um','mm','ns','nmol/L','cm⁻¹','keV']){
  const s=template.replace(label,label.replace('nm',unit));
  assert.throws(()=>parseOptical(s),s);assert.throws(()=>photoPairs(s,'em'));
  await assert.rejects(batch(s));counters.bounds++;
}
for(const [from,to] of [['450 nm','450 nm\nEM Start WL: 450 nm'],['500 nm','501 nm'],
  ['500 nm','500 nm\nEM End WL: 510 nm'],['450 nm','449']])assert.throws(()=>parseOptical(template.replace(from,to)));
for(const unit of ['nm','NM',''])assert.deepEqual(photoPairs(template.replaceAll(' nm',unit),'em'),xy);

// IUPAC S06004. A constant trace has no signal variance, regardless of
// concentration unit, intercept mode or number of repeat blanks.
for(const base of [.1,.3,100.1,1e-12,1.25,1.02e9])for(const n of [1,3,7,17,131]){
  const rows=[...Array.from({length:n},()=>[0,base]),[1,base],[2,base]];
  for(const unit of ['M','mM','µM','nM'])for(const free of [true,false]){
    const fit=sternVolmer(rows,{unit,free,tau0:1});
    assert.equal(fit.base,base);assert.equal(fit.k,0);assert.equal(fit.kq,null);
    assert.equal(fit.r2,null);assert.equal(fit.seM,0);assert.equal(fit.belowMean,false);
    const raw=regression(rows,free?null:0);
    assert.equal(raw.r2,null);assert.equal(raw.belowMean,false);
    if(free)assert.equal(raw.slope,0);
    counters.flat++;
  }
}
assert.ok(sternVolmer([[0,1],[1,1-1e-12],[2,1-2e-12]],{unit:'M'}).k>0);
for(const [unit,scale] of [['M',1],['mM',1e-3],['µM',1e-6],['nM',1e-9]]){
  for(let i=0;i<40;i++){
    const tau=1+50*random(),k=1e3+1e5*random(),y=.05+random()*1e6;
    const rows=[0,.08,.12,.3,.5,.7,1].map(f=>[f/k/scale,y/(1+f)]);
    const r=sternVolmer(rows,{unit,tau0:tau,free:!!(i%2)});
    close(r.k/k,1,2e-14);close(r.kq/(k*1e9/tau),1,2e-14);counters.slope++;
    const n=1.2+random()*.4,refN=1.2+random()*.4,ratio=.2+random()*.8;
    const ref=[.01,.02,.04,.08].map(a=>[a,y*(1-10**(-a))]);
    const q=quantumYield(ref.map(([a,s])=>[a,s*ratio]),ref,{standard:48,n,refN,fit:!!(i%2)});
    close(q.phi,48*ratio*(n/refN)**2,2e-11);counters.yield++;
  }
}
for(let i=0;i<40;i++){
  const tau=(.5+random())*10**(i%6-3),start=random()*tau,base=i%2?0:3.51,amp=100+random()*2000;
  const t=Array.from({length:120},(_,j)=>[start+j*tau/12,base+amp*Math.exp(-j/12)]);
  const fit=decayFit(t.flat(),{order:1,background:!Boolean(i%2)});
  close(fit.intMean/tau,1,1e-6);close(fit.ampMean/tau,1,1e-6);
  close(fit.background,base,1e-4);counters.decay++;
}
const observer=parseObserver(readFileSync(new URL('../frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv',import.meta.url),'ascii'));
for(let i=0;i<180;i++){
  const a=360+random()*310,b=a+.05+random()*50,c=b+.05+random()*70,h=1e-4+random()*400;
  const trace=i%2?[a,0,b,h,c,0]:[c,0,b,h,a,0];
  const r=emission(trace,observer);
  close(r.centroid,(a+b+c)/3,1e-10);close(r.area,(c-a)*h/2,1e-8);
  close(r.width,(c-a)/2,1e-10);assert.equal(r.peak,b);
  close(stokesShift(a,b).wavenumber,1e7*(b-a)/(b*a),1e-10);
  assert.deepEqual(photoPairs(curveTable({kind:'em',xy:trace}),'em'),trace);counters.optical++;
}
// Fulmer et al., DOI 10.1021/om100106e, Tables 1–2. These are reference
// positions, never a benchmark of the accuracy of the prediction model.
for(const [key,h,c] of [['CDCl3',7.26,77.16],['DMSO-d6',2.50,39.52]]){
  assert.deepEqual(solvents[key]['1H'],[h]);assert.deepEqual(solvents[key]['13C'],[c]);
}
for(let i=0;i<96;i++){
  const mid=random()*2000-500,d=2+random()*400,j=(i%2?1:-1)*(1+random()*14);
  const ab=spinTransitions([mid+d/2,mid-d/2],[[0,1,j]]);
  const gap=Math.hypot(d,j),a=Math.abs(j);
  assert.equal(ab.length,4);
  for(const [n,p] of ab.entries()){
    const sign=n===0||n===3?1:-1;
    close(p.x,mid+(n<2?-1:1)*(gap+sign*a)/2,2e-10);
    close(p.y,(1-sign*a/gap)/2,1e-11);
  }
  const mhz=40+1600*random(),s=multiplets('4.25 3 '+a+'x2',mhz);
  assert.deepEqual(s.map(r=>r.y),[.75,1.5,.75]);close((s[0].x-s[2].x)*mhz,2*a,1e-10);counters.spin++;
}
// Compare the bundled RDKit values with NIST compositions for chlorine.
// Use the stated abundance uncertainty and allow the tabulation precision.
for(const z of [-3,-2,-1,1,2,3]){
  const ref=fineStructure({z,atoms:{Cl:1}}).lines;
  for(const [i,[m,p]] of [[34.968852682,.7576],[36.965902602,.2424]].entries()){
    close(ref[i].x*Math.abs(z)+z*.000548579909,m,1e-7);
    close(ref[i].p,p,.001);counters.ms++;
  }
  const pair=fineStructure({z,atoms:{Cl:2}}).lines;
  close(pair[1].p,2*ref[0].p*ref[1].p,1e-14);
  close(pair[1].x-pair[0].x,ref[1].x-ref[0].x,1e-12);
}
console.log(JSON.stringify({seed:'0x162301',...counters}));
if(process.argv[2]){
  const raw=readFileSync(process.argv[2]);
  assert.equal(createHash('sha256').update(raw).digest('hex'),'e76f210bffff3d552ef7113025da5f325d5dfec200dd4b878b1a2f3a507032cb');
  const data=raw.toString('ascii').trim().split(/\r?\n/).map(s=>s.split(',').map(Number));
  assert.equal(data.length,531);assert.ok(data.every(([w,v],i)=>w===300+i&&v>0));
  const input=photoPairs(emissionText(raw),'em');assert.deepEqual(input,data.flat());
  const output=emission(input,observer),photons=emission(data.flatMap(([w,s])=>[w,s*w]),observer,{unit:'photon'});
  // Independent 1 nm summation, without the program's piecewise interpolation.
  const xyz=observer.reduce((s,[w,...cm])=>s.map((v,i)=>v+cm[i]*data[w-300][1]),[0,0,0]);
  const reference=xyz.map(v=>v/xyz.reduce((a,b)=>a+b));
  for(let i=0;i<3;i++){
    close(output.chroma[i],reference[i],4e-6);
    close(photons.chroma[i],reference[i],4e-6);
  }
  console.log(JSON.stringify({D65:data.length,reference,energy:output.chroma,photon:photons.chroma}));
}else console.log('Optional CIE standard illuminant D65 reference was not supplied.');
