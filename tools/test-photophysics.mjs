// Synthetic inputs generated here; no personal instrument files or network.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {parseObserver,emission,regression,quantumYield,sternVolmer,swatch} from '../frontend/dist/js/photometry.js';
import {decayFit} from '../frontend/dist/js/photo-decay.js';
import {photoNumber,photoPairs} from '../frontend/dist/js/photo-input.js';
const near=(a,b,tol=1e-8)=>assert(Number.isFinite(a)&&Math.abs(a-b)<=tol,[a,b,tol].join(' / '));
const file=fs.readFileSync(new URL('../frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv',import.meta.url));
assert.equal(createHash('sha256').update(file).digest('hex'),'fa663e3535a7e0763a745993a1f0a192eb0275ac46ad2d1befd7626841e713c1');
const cmf=parseObserver(file.toString('ascii'));
assert.throws(()=>parseObserver(file.toString('ascii').replace('360,','361,')),/observer/);
const white=emission([360,1,830,1],cmf);
for(const x of white.chroma)near(x,1/3,.00009);
assert(white.coarse&&white.truncated&&!white.negative);
assert.equal(white.width,null);assert.equal(white.peak,null);
assert.equal(white.area,470);assert.equal(white.centroid,595);
const photons=emission([360,360,830,830],cmf,{unit:'photon'});
photons.xyz.forEach((v,i)=>near(v,white.xyz[i]));
near(photons.photonArea,white.photonArea);
assert.deepEqual(swatch([.3127,.329,.3583]).rgb,[255,255,255]);
assert(swatch([.7,.3,0]).clipped);
for(const w of [410,471,526,555,612,670]){
  const band=emission([w-.0001,0,w,1,w+.0001,0],cmf);
  const weights=cmf[w-360].slice(1);
  for(const [i,x] of band.chroma.entries())near(x,weights[i]/weights.reduce((a,b)=>a+b),.000003);
  near(band.width,.0001);
}
const triangle=[498,0,500,6,502,0];
for(const a of [triangle,[502,0,500,6,498,0]]){
  const r=emission(a,cmf);
  near(r.peak,500);near(r.centroid,500);near(r.area,12);near(r.width,2);
  const clip=emission(a,cmf,{from:499.5,to:501});
  near(clip.area,7.125);
  assert.equal(clip.width,null);
}
const uneven=emission([451,0,458,2.3,477,0],cmf);
assert(!uneven.negative&&uneven.chroma);
near(uneven.centroid,(451+458+477)/3);
near(uneven.area,26*2.3/2);
assert.equal(emission([810,0,845,1,882,0],cmf,{from:831}).chroma,null);
assert.equal(emission(triangle,cmf,{baseline:1}).chroma,null);
assert.equal(emission([500,0,510,3,520,0,540,2,550,0],cmf).width,null);
assert.throws(()=>emission([500,0,500,1,501,0],cmf));
assert.throws(()=>emission([500,0,501,-1],cmf));
assert.throws(()=>emission(triangle,cmf,{from:320}),/window/);
assert.throws(()=>emission(triangle,cmf,{unit:'counts'}));
assert.equal(photoNumber(' 1,2E-3 '),.0012);
assert.equal(photoNumber('',true),undefined);
assert.deepEqual(photoPairs('A;S\n0,08;12,5','qy'),[[.08,12.5]]);
assert.deepEqual(photoPairs('C (µM),I\n0,7\n2,5','sv','µM'),[[0,7],[2,5]]);
assert.deepEqual(photoPairs('Header\nData points\nWavelength (nm)\tIntensity\n520\t0\n530\t1','em'),[520,0,530,1]);
for(const [bad,key,unit] of [['Time (ms),I\n1,4','time','µs'],['C (µM),I\n1,4','sv','mM'],
  ['h\nData points\nTime (s)\tIntensity\n1\t0\n2\t1','em'],['Energy (eV)\tCounts\n1\t2\n2\t4','em'],
  ['A  I\nNaN  4','qy'],['1\t2\t3','time','ns'],['0.2 Infinity','qy']])
  assert.throws(()=>photoPairs(bad,key,unit),undefined,bad);
// A pristine exponential can have R²=1 even when a skipped ps label
// makes the lifetime wrong by a factor of 1000. Check before fitting.
{
  const trace='\n'+Array.from({length:41},(_,i)=>[5*i,1+1000*Math.exp(-5*i/40)].join(',')).join('\n');
  for(const x of ['Time(ps)','Time (ps)','t(ps)','t [ps]','t/ps','Delay(ps)','时间（ps）','Zeit (ps)','時間_ps']){
    for(const sep of [',',';','\t',' ','   ']){
      const raw='# '+x+sep+'Counts'+trace;
      assert.throws(()=>photoPairs(raw,'time','ns'),raw);
      const rows=photoPairs(raw,'time','ps');assert.equal(rows.length,41);
      if(sep===',')near(decayFit(rows.flat(),{order:0,counts:false,background:true}).intMean*.001,.04,1e-7);
    }
  }
  for(const h of ['# Wavelength(nm),Intensity','# F1 (ppm),I','# Time ps','# t (ps)',
    '# Time(ps),Detector: 1','# Channel    Fluorescence','# Time(ps) I\nTime (ns),I',
    '# Time(ns),I\n# Time(ps),Counts','## Time(ps),Counts','# "Time(ps)","Counts"']){
    assert.throws(()=>photoPairs(h+trace,'time','ns'),h);
  }
  assert.deepEqual(photoPairs('# Exposure time (ms): 50\n# Time(ns),Counts\n1,4\n2,3','time','ns'),[[1,4],[2,3]]);
  const dilution='\n0,120\n1,60\n2,40\n3,30';
  for(const x of ['[Q] (µM)','[Q] (μM)','[Q](uM)','Q(µM)','Q (µM)','C(µM)',
    'Concentration(µM)','Conc (µM)','浓度(µM)','濃度（μM）']){
    for(const sep of [',',';','\t',' ','   ']){
      const raw='# '+x+sep+'I'+dilution;
      assert.throws(()=>photoPairs(raw,'sv','mM'),raw);
      near(sternVolmer(photoPairs(raw,'sv','µM'),{unit:'µM'}).k,1e6);
    }
  }
  for(const h of ['# [Q] µM','# Q (nM)','# [Q](M),I','# Time(ns),I','# Concentration(µM)  Intensity'])
    assert.throws(()=>photoPairs(h+dilution,'sv','mM'),h);
  near(sternVolmer(photoPairs('# [Q] (mM),I'+dilution,'sv','mM'),{unit:'mM'}).k,1000);
  assert.throws(()=>photoPairs('# [Q] (µM),I'+dilution,'qy'));
  assert.deepEqual(photoPairs('# A;S\n0,08;12,5','qy'),[[.08,12.5]]);
  console.log('Commented units: 45 time and 50 concentration pairs. 40 ps and 1000000 per molar recovered.');
}
const ref=[.01,.04,.06,.08].map(a=>[a,(1-10**(-a))*7400]);
const sample=ref.map(([a,v])=>[a,v*.66]);
for(const fit of [true,false]){
  const r=quantumYield(sample,ref,{standard:55,n:1.36,refN:1.33,fit});
  near(r.phi,55*.66*(1.36/1.33)**2);
  near(r.se,0);near(r.sample.r2,1);
}
const mono=quantumYield([[.08,40]],[[.08,50]],{standard:50});
assert.throws(()=>quantumYield([[.08,40]],[[.08,50]],{standard:50,fit:true}),/free/);
near(mono.phi,40);assert.equal(mono.se,null);assert.equal(mono.sample.r2,null);
assert.throws(()=>quantumYield(sample.slice(0,2),ref,{standard:50}),/series/);
assert.throws(()=>quantumYield([[.06,3]],[[.03,0]],{standard:30}),/yield/);
assert.throws(()=>quantumYield([[0,3]],ref,{standard:30}),/yield/);
assert.throws(()=>regression([[1,3],[1,5],[1,6]]),/pairs/);
for(const [unit,m] of [['M',1],['mM',1e-3],['µM',1e-6],['nM',1e-9]]){
  const a=[0,1,3,6,9].map(i=>[i*1e-4/m,200/(1+i*.2)]);
  for(const free of [true,false]){
    const r=sternVolmer(a,{unit,free,tau0:100});
    near(r.k,2000);near(r.intercept,1);near(r.r2,1);near(r.kq,2e10,.0001);near(r.seM,0);
  }
  assert.equal(sternVolmer(a,{unit}).kq,null);
  assert.throws(()=>sternVolmer(a.slice(1),{unit}),/blank/);
}
assert.throws(()=>sternVolmer([[0,2],[0,3],[1,4]]),/sv/);
assert.equal(sternVolmer([[0,2],[1,3],[2,4]],{tau0:3}).kq,null);

// Test against a direct discrete convolution (independent of the analytic recurrence).
const n=504,t=Array.from({length:n},(_,i)=>i*.08);
const weights=t.map(v=>Math.exp(-.5*((v-1.8)/.26)**2));
const irf=weights.map(y=>y/weights.reduce((a,b)=>a+b));
const response=t.flatMap((v,i)=>[v,irf[i]*97]);
let seed=13831;
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)+.5)/4294967296;
function poisson(rate){
  let total=0;
  for(let r=rate;r>0;r-=450){
    let x=random(),min=Math.exp(-Math.min(r,450));
    while(x>min){x*=random();total++;}
  }
  return total;
}
// Exporters can align a unit with a tab or punctuation even if the
// following detector uses only one space. The unit still belongs to X.
{
  const trace='\n'+Array.from({length:41},(_,i)=>5*i+','+(1+1000*Math.exp(-i/8))).join('\n');
  const dilution='\n0,120\n1,60\n2,40\n3,30';
  let tested=0;
  for(const [kind,axes,correct,wrong,points] of [
    ['time',['Time\t(ps)','time, (ps)','tₚₛ','Timeps','T\tps','时间\t（ps）'],'ps','ns',trace],
    ['sv',['[Q]\t(µM)','[Q], (μM)','CµM','CuM','C\tμM','浓度\t（µM）'],'µM','mM',dilution]
  ])for(const axis of axes)for(const prefix of ['# ','## ',''])for(const sep of [' ','   ','\t',';',','])for(const y of ['Intensity','Counts','I','F']){
    const raw=prefix+axis+sep+y+points;
    // Repeat all 180 historic IRF cases with the role of the input
    // explicit. An instrument response is never a sample signal.
    if(y==='Intensity'){
      const irf=prefix+axis+sep+'IRF'+points;
      assert.throws(()=>photoPairs(irf,kind,wrong),e=>e.declaredUnit===correct,irf);
      assert.throws(()=>photoPairs(irf,kind,correct),e=>e.declaredSignal==='IRF',irf);
      if(kind==='time')assert.equal(photoPairs(irf,kind,correct,'IRF').length,41,irf);
      else assert.throws(()=>photoPairs(irf,kind,correct,'IRF'),irf);
    }
    assert.throws(()=>photoPairs(raw,kind,wrong),e=>e.declaredUnit===correct,raw);
    const rows=photoPairs(raw,kind,correct);
    assert.equal(rows.length,kind==='time'?41:4,raw);
    if(kind==='sv')near(sternVolmer(rows,{unit:correct}).k,1e6);
    tested++;
  }
  for(const h of ['# Channel# IRF','# TimeBin# F','# CH IRF','# Index Spectrum','# チャンネル Ft',
    '# CµM F','# tₚₛ IRF','# t(ps)\t(ns) Counts','# [Q] (µM), (mM) I'])
    assert.throws(()=>photoPairs(h+'\n400 0\n500 1\n600 0','em'),h);
  assert.throws(()=>photoPairs('# Time(ps)\t(ns) Counts'+trace,'time','ps'));
  assert.throws(()=>photoPairs('# C (mM), (µM) I'+dilution,'sv','mM'));
  assert.deepEqual(photoPairs('# Conc. (µM),I\n1,40\n2,20','sv','µM'),[[1,40],[2,20]]);
  assert.throws(()=>photoPairs('# Conc. (µM),I\n1,40\n2,20','sv','mM'),e=>e.declaredUnit==='µM');
  assert.equal(tested,720);
  console.log('Separated and compact units: 720 correct headers read and all 720 wrong selections stopped.');
}

// A correct fit can still be stored under the wrong measurement.
{
  const y='\n0,120\n1,60\n2,40\n3,30';
  for(const title of ['淬灭剂浓度（nM）','猝灭剂的浓度（nM）','Quencher concentration (nM)',
    'Quencher conc. / nM','[Quencher] [nM]','[Q] Unit: nM','横轴单位 (nM)','X1轴：浓度（nM）',
    'X (nM)','X1 units: nM','Units (nM)','单位（nM）','浓度单位 nM','横轴 浓度（nM）']){
    const text='# '+title+'\nC,I'+y;
    assert.throws(()=>photoPairs(text,'sv','mM','I'),e=>e.declaredUnit==='nM',title);
    near(sternVolmer(photoPairs(text,'sv','nM','I'),{unit:'nM'}).k,1e9,1e-5);
  }
  for(const [method,unit,title,labels,cols,wrong] of [
    ['time','ns','时间单位',['Time (ns)','时间（ns）','t (ns)','t/ns'],'Time,Counts','ps'],
    ['sv','mM','浓度单位',['Concentration (mM)','浓度（mM）','[Q] (mM)','Q/mM'],'C,I','nM']]){
    for(const label of labels){
      const text='# '+title+'：'+label+'\n'+cols+y;
      assert.equal(photoPairs(text,method,unit,'I').length,4,text);
      assert.throws(()=>photoPairs(text,method,wrong,'I'),e=>e.declaredUnit===unit,text);
    }
  }
  console.log('Repeated quantity captions: eight matching pairs accepted and eight wrong units rejected.');
  assert.throws(()=>photoPairs('# Concentration scale: nM\nC,I'+y,'sv','mM','I'),e=>e.declaredUnit==='nM');
  assert.equal(photoPairs('# Concentration scale: nM\nC,I'+y,'sv','nM','I').length,4);
  for(const [expr,unit] of [['nmol/L','nM'],['nmol·L⁻¹','nM'],['μmol L-1','µM'],['µmol/l','µM'],['mol/L','M']]){
    for(const text of ['# 猝灭剂浓度（'+expr+'）\nC,I','# Quencher concentration: '+expr+'\nC,I','C ('+expr+'),Intensity']){
      assert.throws(()=>photoPairs(text+y,'sv','mM','I'),e=>e.declaredUnit===unit,text);
      assert.equal(photoPairs(text+y,'sv',unit,'I').length,4,text);
    }
  }
  for(const expr of ['w/w','%','mg/L','pmol/L','μmol/mL','ppb']){
    assert.throws(()=>photoPairs('# 猝灭剂浓度（'+expr+'）\nC,I'+y,'sv','mM','I'),expr);
  }
  console.log('Amount per litre: 15 unit round trips, 15 mismatches and six other dimensions guarded.');
  for(const [correct,columns] of [['I',['I','F','Intensity','Fluorescence Intensity','发射强度']],
    ['τ',['τ (ns)','Tau','Lifetime (ns)','荧光寿命','Fluorescence lifetime (ps)']]]){
    for(const label of columns)for(const input of ['C (mM),'+label,'# Y1: '+label+'\n[Q] (mM),Y']){
      assert.equal(photoPairs(input+y,'sv','mM',correct).length,4,input);
      assert.throws(()=>photoPairs(input+y,'sv','mM',correct==='I'?'τ':'I'),e=>!!e.declaredSignal,input);
    }
  }
  for(const label of ['Fluorescence Anisotropy','Transmittance','Quantum Yield (%)','Absorbance','发射能量']){
    for(const signal of ['I','τ'])assert.throws(()=>photoPairs('C (mM),'+label+y,'sv','mM',signal));
    assert.throws(()=>photoPairs('A,'+label+y,'qy'));
    assert.throws(()=>photoPairs('Time (ps),'+label+y,'time','ps'));
  }
  assert.throws(()=>photoPairs('A,Lifetime (ns)'+y,'qy'));
  assert.equal(photoPairs('A,Integrated Fluorescence'+y,'qy').length,4);
  assert.equal(photoPairs('# 单位（皮秒）\nTime,IRF'+y,'time','ps','IRF').length,4);
  console.log('Signal identity: 14 concentration captions, 20 paired lifetime or intensity labels and five incompatible quantities passed.');
}

// A fit remains linear after a million-fold error. Check physical units
// on their own line and the destination of every explicitly named IRF.
{
  const y='\n0,120\n1,60\n2,40\n3,30';
  for(const h of ['猝灭剂 [Q]（nM）','Quencher [Q] (nM)','猝灭剂浓度【nM】','猝灭剂浓度 (nM):',
    'Quencher Concentration (nM):','缓冲液中猝灭剂浓度（nM）','猝灭剂浓度 [Q]（nM）',
    'Quencher concentration [Q] (nM)','Quencher concentration / [nM]','猝灭剂的摩尔浓度（nM）',
    '猝灭剂浓度，nM','Q concentration (nM)','溶液浓度（nM）','[Quencher] = nM:','c(Q) [nM]','猝灭剂浓度 (nmol·L⁻¹)']){
    const text='# '+h+'\nC,I'+y;
    assert.throws(()=>photoPairs(text,'sv','mM','I'),e=>e.declaredUnit==='nM',h);
    near(sternVolmer(photoPairs(text,'sv','nM','I'),{unit:'nM'}).k,1e9,1e-5);
  }
  for(const label of ['IRF','IRF (counts)','Instrument Response Function','仪器响应','仪器响应函数']){
    const trace='Time (ps),'+label+y;
    assert.throws(()=>photoPairs(trace,'time','ps'),e=>e.declaredSignal===label);
    assert.throws(()=>photoPairs(trace,'time','ns','IRF'),e=>e.declaredUnit==='ps');
    assert.equal(photoPairs(trace,'time','ps','IRF').length,4);
    for(const [kind,unit,cols] of [['time','ps','Time (ps)'],['sv','mM','C (mM)'],['qy','','A']]){
      for(const raw of [cols+','+label,'# Y1: '+label+'\n'+cols+',Y','# '+label+'\n'+cols+',Counts'])
        assert.throws(()=>photoPairs(raw+y,kind,unit),raw);
    }
  }
  assert.equal(photoPairs('Time (ps),Counts'+y,'time','ps','IRF').length,4);
  assert.throws(()=>photoPairs('# 仪器信号：荧光各向异性\nC,I'+y,'sv','nM','I'));
  console.log('IRF routing: 180 misplaced responses stopped, 90 dedicated inputs accepted and 16 concentration titles verified.');
}

// Independent declarations can precede a unitless C,I or Time,Counts
// header. A good fit cannot prove that a concentration scale is right.
{
  const body='\nC,I\n0,120\n1,60\n2,40\n3,30';
  const lifetime='\nTime,Counts\n0,100\n1,80\n2,64\n3,51.2';
  let n=0;
  for(const prefix of ['X: ','X Axis：','X Units: ','X轴：','橫軸：','横坐标：','单位：','Units: ']){
    for(const [value,kind,plain,good,wrong] of [
      ['浓度（nM）','sv',body,'nM','mM'],['nM','sv',body,'nM','mM'],
      ['时间（ps）','time',lifetime,'ps','ns'],['ps','time',lifetime,'ps','ns']]){
      const raw='# '+prefix+value+plain;
      assert.throws(()=>photoPairs(raw,kind,wrong),e=>e.declaredUnit===good,raw);
      const pairs=photoPairs(raw,kind,good);
      assert.equal(pairs.length,4);
      if(kind==='sv')near(sternVolmer(pairs,{unit:good}).k,1e9,1e-5);
      n++;
    }
  }
  assert.equal(n,32);
  console.log('Independent units: 32 matching declarations, 32 conflicts and 1e9 per molar for nM verified.');
}

const synth=(rates,recon,counts)=>{
  const h=t.map(x=>rates.reduce((s,[a,tau])=>s+a*Math.exp(-x/tau),0));
  return t.flatMap((x,i)=>{
    const y=3+(recon?h.slice(0,i+1).reduce((s,v,j)=>s+v*irf[i-j],0):h[i]);
    return [x,counts?poisson(y):y];
  });
};
const sets=[[[80000,.75]],[[7000,1.28],[4000,6.44]],[[34000,.7],[14000,3.15],[6400,10.4]]];
for(const rates of sets)for(const recon of [false,true])for(const counts of [false,true]){
  const xy=synth(rates,recon,counts);
  const fit=decayFit(xy,{response:recon?response:null,order:counts?rates.length:0,counts});
  assert.equal(fit.order,rates.length);
  assert(fit.r2>.99&&!fit.weak&&fit.points.length===n);
  near(fit.parts.reduce((s,p)=>s+p.fraction,0),1);near(fit.parts.reduce((s,p)=>s+p.weight,0),1);
  if(counts)assert(fit.reduced>.65&&fit.reduced<1.4);
  else near(fit.background,3,1e-5);
  for(const [i,[a,tau]] of rates.entries()){
    const c=fit.parts[i];near(c.t,tau,counts?.08*tau:1e-6);
    if(!counts)near(c.a,a,1e-4);
    else assert(c.se>0&&Math.abs(c.t-tau)<6*c.se);
  }
}
const cut=decayFit(synth(sets[1],true,false),{order:2,from:2.56,to:29,response});
near(cut.parts[0].t,1.28,1e-5);near(cut.parts[1].t,6.44,1e-5);
near(cut.ampMean,(7*1.28+4*6.44)/11,1e-5);
near(cut.intMean,(7*1.28**2+4*6.44**2)/(7*1.28+4*6.44),1e-5);
const trial=synth(sets[0],false,false);
assert.throws(()=>decayFit(trial,{counts:true}),/counts/);
assert.throws(()=>decayFit(trial,{response:response.slice(2)}),/irf/);
assert.throws(()=>decayFit(trial,{response:response.map((x,i)=>i===1?-1:x)}),/irf/);
assert.throws(()=>decayFit(trial,{from:400}),/interval/);
assert.throws(()=>decayFit([1,2,3,4]),/decay/);
assert.throws(()=>decayFit(trial,{order:4}),/decay/);
assert.throws(()=>decayFit(t.flatMap(x=>[x,1])),/interval/);
console.log('CIE table, exact bands, color units, input guards, relative yields, quenching and 13 synthetic decay fits passed.');
