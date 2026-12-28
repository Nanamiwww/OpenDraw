import assert from 'node:assert/strict';
import {fineStructure,envelope,isotopeProfile,ions} from '../frontend/dist/js/isotope-spectrum.js';
import {ELECTRON_MASS} from '../frontend/dist/js/chem.js';

const close=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
const caffeine={atoms:{C:8,H:11,N:4,O:2},z:1},fine=fineStructure(caffeine);
close(fine.probability,1,1e-10);
close(fine.nominal,8*12+11*1.007825032+4*14.003074+2*15.99491462-ELECTRON_MASS);
const pick=t=>fine.lines.find(x=>x.assignment===t);
const p0=.9893**8*.999885**11*.99632**4*.99757**2;
close(pick('M').p,p0);
close(pick('¹³C').p,8*.0107/.9893*p0);
close(pick('¹³C₂').p,28*(.0107/.9893)**2*p0);
close(pick('¹³C ¹⁵N').p,8*4*.0107/.9893*.00368/.99632*p0);
close(pick('¹⁷O ¹⁸O').p,2*.00038*.00205/.99757**2*p0);
const combined=envelope(fine,30000,.01),separate=envelope(fine,30000,.01,true);
assert.equal(combined.peaks.length,4);
const plusOne=combined.peaks[1];
assert.deepEqual(plusOne.components.map(c=>c.assignment),['¹³C','¹⁵N','²H','¹⁷O']);
close(plusOne.x*plusOne.p,plusOne.components.reduce((s,r)=>s+r.x*r.p,0));
assert.ok(separate.peaks.length>combined.peaks.length);
assert.ok(separate.peaks.every(p=>p.components.length===1));
assert.deepEqual(separate,envelope(fine,1600000,.01,true));
assert.deepEqual(fineStructure({atoms:{O:2,C:8,N:4,H:11},z:1}),fine);
assert.equal(new Set(fine.lines.map(x=>x.assignment)).size,fine.lines.length);
const heavy=fineStructure({atoms:{'13C':3,D:2,Br:1},z:-2});
assert.deepEqual(heavy.lines.map(t=>t.assignment),['M','⁸¹Br']);
close(heavy.lines[1].x-heavy.lines[0].x,(80.9162906-78.9183371)/2);
close(heavy.nominal,(13.00335484*3+2*2.014101778+78.9183371)/2+ELECTRON_MASS);
assert.ok(!ions({counts:{C:1,D:4},charge:0}).some(i=>i.label==='[M − H]⁻'));
assert.equal(fineStructure({atoms:{},z:-1}),null);
for(const c of [1,10,90,144,2048]){
  const v=fineStructure({atoms:{C:c},z:1});assert.ok(v);
  close(v.probability,1,1e-9);
  for(let i=1;i<v.lines.length;i++)assert(v.lines[i].p<=v.lines[i-1].p+1e-15);
}
const big=fineStructure({atoms:{C:74,H:48,N:6,O:4,B:2,F:4,Br:2},z:2});
assert.ok(big.probability>.999);assert.ok(big.probability<1.0000001);
assert.ok(envelope(big,500000,.01,true).peaks.length>30);
for(const R of [10000,60000,500000,2000000]){
 const source=separate.peaks[0],x=source.x,w=x/R;
 const vals=isotopeProfile([source],R,x-w*4,x+w*4);
 const at=t=>vals.find(([m])=>Math.abs(m-t)<1e-10)[1];
 close(at(x+w/2)/at(x),.5,1e-8);close(at(x-w/2)/at(x),.5,1e-8);
 let area=0;
 for(let j=1;j<vals.length;j++)area+=(vals[j][0]-vals[j-1][0])*(vals[j][1]+vals[j-1][1])/2;
 close(area,source.p,1e-9);
}
assert.deepEqual(isotopeProfile([],0,0,1),[]);
console.log('Exact multinomial isotope labels, weighted centroids, fixed labels, charged species, 2048 C, mixed halogens and four Gaussian FWHM/area checks passed.');
