// The wavelength column belongs in the emission analysis. The yield
// regression takes absorbance, so it cannot itself reconstruct ∫λPλ dλ.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseObserver,emission,photonRow,quantumYield} from '../frontend/dist/js/photometry.js';
import {photoPairs} from '../frontend/dist/js/photo-input.js';
import {decayFit} from '../frontend/dist/js/photo-decay.js';
import {emissionText,parseOptical} from '../frontend/dist/js/uv-file.js';
import {curveTable} from '../frontend/dist/js/research-values.js';
import {readOpticalBatch} from '../frontend/dist/js/uv-import.js';
import {readNotebook} from '../frontend/dist/js/notebook-data.js';
import {protectedDrawing,openEnvelope} from '../frontend/dist/js/native-file.js';

const observer=parseObserver(readFileSync(new URL('../frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv',import.meta.url),'utf8'));
const near=(x,y,tol=2e-13)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=tol*Math.max(Math.abs(y),1e-20),x+' ≠ '+y);
const raw=[[352,1],[369,4],[400,3],[485.5,9],[607,6],[735,3.5],[815,2],[890,1]];
const csv=(label,points=raw)=>'Wavelength (nm),'+label+'\n'+points.map(p=>p.join(',')).join('\n');
const baseline=1.25,from=375.25,to=850,options={from,to,baseline};
const crop=[[from,4-(from-369)/31],...raw.slice(2,-1),[to,2-(to-815)/75]].map(([x,y])=>[x,y-baseline]);
const joules=lambda=>6.62607015e-34*299792458/(lambda*1e-9);
// Independent Simpson evaluation of each interval after interpolation.
// The midpoint is essential for λPλ. It is not the endpoint average of λPλ.
function verify(r,scale,u){
  assert.equal(r.photonIntegral.unit,u);assert.equal(r.lo,from);assert.equal(r.hi,to);
  assert.equal(r.crop.length,crop.length*2);
  const density=(x,y)=>scale?scale*y/joules(x):y;
  let total=0;
  for(const [i,[x,y]] of crop.entries()){
    const [w,v,d,part]=photonRow(r,2*i);
    near(w,x);near(v,y);near(d,density(x,y));
    if(!i){assert.equal(part,null);continue;}
    const [a,b]=crop[i-1];
    const area=(x-a)*(density(a,b)+4*density((a+x)/2,(b+y)/2)+density(x,y))/6;
    near(part,area);total+=area;
  }
  near(r.photonIntegral.value,total);
}
let spectra=0;
for(const [name,scale,u] of [['W/nm',1],['mW/nm',1e-3],['µW/nm',1e-6],['μW/nm',1e-6],['uW/nm',1e-6],
  ['nW/nm',1e-9],['photons/nm',0,'photons'],['photons/s/nm',0]]){
  for(const points of [raw,raw.slice().reverse()]){
    const src=csv('Emission ('+name+')',points);
    for(const text of [src,emissionText(Buffer.from(src))]){
      const xy=photoPairs(text,'em'),r=emission(xy,observer,options);
      assert.deepEqual(xy,points.flat());verify(r,scale,u||'photons/s');
      assert.equal(emission(xy,observer,{...options,unit:scale?'photon':'energy'}).photonIntegral,null);
      spectra++;
    }
  }
}
const get=(label,points=raw,opts={})=>emission(photoPairs(csv(label,points),'em'),observer,opts);
for(const unit of ['W','mW','μW','nW','photons','photons/s','counts/s','counts/s/nm','a.u.'])
  assert.equal(get('Emission ('+unit+')').photonIntegral,null);
assert.equal(get('Intensity').photonIntegral,null);
assert.equal(get('Emission (W/nm)',raw,{baseline:2.5}).photonIntegral,null);
for(const label of ['Excitation (W/nm)','Scattering (W/nm)','Raman (W/nm)','Rhythmic pulse (W/nm)','Excitation leakage (W/nm)','Lifetime (W/nm)'])
  assert.throws(()=>photoPairs(csv(label),'em'),label);

// A relative reading cannot regain physical units by saving and reopening.
// A filename alone never qualifies a signal as relative.
const files=['Normalised emission (W/nm)','归一化发射 (mW/nm)','Relative intensity (photons/s/nm)','Emission (nW/nm)']
  .map((label,i)=>new File([csv(label)],i===3?'normalized.csv':'trial-'+i+'.csv'));
const batch=await readOpticalBatch(files,{kind:'em',batch:'B',medium:'water'},()=>true);
const rec={ids:[1],code:'1a',stamp:'A',locked:false,caption:0,name:'',batches:[],optical:[],spectra:batch.map(p=>p.spectrum)};
const saved=protectedDrawing({format:'StructureStudio',atoms:[],bonds:[],texts:[],arrows:[],notebook:[rec]});
const [record]=readNotebook(openEnvelope(JSON.parse(JSON.stringify(saved))).notebook);
assert.deepEqual(record.spectra.map(s=>s.signalUnit),['a.u.','a.u.','a.u.','nW/nm']);
for(const [i,s] of record.spectra.entries()){
  const t=parseOptical(curveTable(s)).traces[0];assert.equal(t.signalUnit,s.signalUnit);assert.deepEqual(t.xy,s.xy);
  assert.equal(!!emission(t.xy,observer,{sourceUnit:t.signalUnit}).photonIntegral,i===3);
  const xy=photoPairs(emissionText(await files[i].arrayBuffer()),'em');
  assert.equal(xy.signalUnit,s.signalUnit);
}

// A flat, 10 nm wide, 500 nm band has the same photons as 10 nm × P
// at 500 nm. For equal emitted power a 600 nm band has 20% more photons.
const band=(u,centre,p)=>get('Emission ('+u+')',[[centre-5,p],[centre+5,p]]).photonIntegral.value;
const q=(s,n=40)=>photoPairs('A,'+s+'\n0.04,'+n,'qy');
const y=(s,r)=>quantumYield(s,r,{standard:50}).phi;
const long=q('Integrated emission (photons/s)',band('W/nm',600,.04));
const short=q('Integrated emission (photons/s)',band('mW/nm',500,40));
near(short[0][1],.4/joules(500));near(y(long,short),60);
near(y(q('Emission (photons/s)'),q('Emission (photons/s)',50)),40);
near(y(q('Intensity (a.u.)'),q('Intensity (a.u.)',50)),40);
near(y(q('I'),q('I',50)),40);
for(const unit of ['W','mW','μW','nW','W/nm','mW/nm','photons/nm','photons/s/nm','counts/s/nm']){
  const a=q('Emission ('+unit+')');
  assert.throws(()=>y(a,a),/yieldIntegral/);
  assert.throws(()=>y(a,q('I')),/yieldIntegral/);
}
for(const [a,b] of [['photons','photons/s'],['counts','counts/s'],['counts/s','photons/s'],['counts','a.u.']])
  assert.throws(()=>y(q('Emission ('+a+')'),q('Emission ('+b+')')),/yieldUnits/);
assert.throws(()=>q('Normalized emission (photons/s)'),/yieldNormalized/);
assert.throws(()=>photoPairs('# Y units: photons/s\nA,Emission (W)\n0.04,8','qy'));
assert.throws(()=>q('Excitation (photons/s)'));assert.throws(()=>q('Scattering (counts)'));
const curve=Array.from({length:91},(_,i)=>[i/10,Math.round(5+1000*Math.exp(-i/13))].join(',')).join('\n');
const series=(name,mode='counts',prefix='')=>photoPairs(prefix+'Time (ns),'+name+'\n'+curve,'time','ns',mode);
const tau=(data,counts)=>decayFit(data.flat(),{order:1,background:true,counts}).intMean;
let rejected=0;
for(const label of ['counts/s','Intensity (cps)','RFU','Intensity (RFU)','Intensity (mW)','Photons/s','Intensity (a.u.)',
  'Intensity (counts/s/nm)','Normalized intensity','Corrected counts','相对强度','Relative intensity']){
  assert.throws(()=>series(label),/countUnits/,label);
  assert.equal(series(label,'I').length,91);
  rejected++;
}
assert.throws(()=>series('I','counts','# Y units: counts/s\n'),/countUnits/);
assert.throws(()=>series('Counts','I','# Y units: counts/s\n'));
assert.throws(()=>series('IRF (counts)'));
assert.equal(series('IRF (counts/s)','IRF').signalUnit,'counts/s');
near(tau(series('counts'),true),1.3,.01);near(tau(series('counts/s','I'),false),1.3,.01);
for(const label of ['Intensity','counts','Photons','Photon counts'])assert.equal(series(label).length,91);
const fractional=series('Counts');fractional[3][1]+=.1;
assert.throws(()=>tau(fractional,true),/counts/);
console.log(spectra,'power/photon density windows, Simpson point/segment checks, native units, 500/600 nm yield and',rejected,'non-Poisson signals passed.');
