// Display-only contract for the property, spectroscopy, orbital and reaction panels.
import assert from 'node:assert/strict';
import {
  decimals,compact,displayNumber,propertyValue,signedChange,percentage,goodness,withError,wavelengthScale,similarity,wavelengthDifference,interval
} from '../frontend/dist/js/display-precision.js';

for(const [v,p,s] of [
  [1.005,2,'1.01'],[-1.005,2,'-1.01'],[-0,2,'0.00'],[-0.00004,4,'0.0000'],
  [3e-6,7,'0.0000030'],[1.00782503207,4,'1.0078'],[86.881,1,'86.9'],[530.68,1,'530.7'],
  [1e16,2,'1e16'],[12700,-3,'13000'],[0,0,'0'],[NaN,2,'—'],[null,2,'—']
])assert.equal(decimals(v,p),s);
assert.equal(compact(97.2562,3),'97.3');
assert.equal(compact(-2.069e-11,3),'-2.07e-11');
assert.equal(compact(0),'0');
assert(!/Infinity|NaN/.test(compact(Number.MAX_VALUE)));
for(const [input,shown] of [['2.1e-10','2.1 × 10⁻¹⁰'],['-7.000E+6','−7.000 × 10⁶'],
  ['-0.12','−0.12'],[0,'0'],[Number.MIN_VALUE,'5 × 10⁻³²⁴'],['>1e3','>1 × 10³'],
  ['1.20e0','1.20 × 10⁰'],['—','—'],['E-2 sample','E-2 sample'],['mM / cm⁻¹','mM / cm⁻¹']])
  assert.equal(displayNumber(input),shown);
assert.equal(propertyValue('exact',180.042259,6),'180.0423');
assert.equal(propertyValue('mass',180.159,3),'180.16');
assert.equal(propertyValue('tpsa',36.122,1),'36.1');
assert.equal(propertyValue('exact',NaN,6),'');
assert.equal(signedChange(16.454999999999984,2),'+16.46');
assert.equal(signedChange(-16.454999999999984,2),'-16.46');
assert.equal(signedChange(15.97044946,4),'+15.9704');
assert.equal(signedChange(-2e-13,2),'0.00');
assert.equal(signedChange(-2e-6,4),'-2e-6');
assert.equal(signedChange(2e-6,4),'+2e-6');
for(const [n,s] of [[0,'0.0'],[.0001,'<0.1'],[.05,'0.1'],[99.949,'99.9'],[99.95,'>99.9'],
  [100,'100.0'],[100+1e-10,'100.0'],[100.03,'>100.0'],[100.05,'100.1']])assert.equal(percentage(n),s);
assert.deepEqual(withError(5.63245,.038),['5.63','0.04']);
assert.deepEqual(withError(5.63245,.0116),['5.632','0.012']);
assert.deepEqual(withError(5.63245,1e-12),['5.632','<0.001']);
for(const [err,shown] of [[.00099999,'<0.001'],[.001,'0.001'],[.0012,'0.001'],[.0029,'0.003']]){
  assert.deepEqual(withError(5.63245,err),['5.632',shown]);
}
for(const v of [0,.00143,.359,1.3467,47.112,567.1,1234,91820]){
  for(let i=1;i<=100;i++)for(let j=-11;j<=1;j++){
    const err=Number(i+'e'+j),[,s]=withError(v,err);
    if(s.startsWith('<'))assert(err<Number(s.slice(1)),[v,err,s].join(' '));
    else assert(Number(s)>0,[v,err,s].join(' '));
  }
}
assert.deepEqual(withError(1452,46),['1450','50']);
assert.deepEqual(withError(5.63245,null),['5.632','—']);
for(const [v,p,expected] of [[0,3,'0.000'],[1,3,'1.000'],[.000004,3,'<0.001'],[.999996,3,'>0.999'],
  [.99996,4,'>0.9999'],[.9932,2,'0.99'],[.995,2,'>0.99'],[-.1,2,'—'],[null,3,'—']])assert.equal(similarity(v,p),expected);
for(const [a,b,s] of [['400.1','515.55','115.5'],['400','500.1','100'],['500','500.2','<1'],
  ['500','499.9','>−1'],['500.0','500,02','<0.1'],['5.002e2','5.004E2','0.2'],['400.000','400.015','0.02'],
  ['400.000','399.999','>−0.01'],['490.0','490.0','0.0']]){
  const nm=Number(b.replace(',','.'))-Number(a.replace(',','.'));
  assert.equal(wavelengthDifference(nm,a,b),s);
}
assert.equal(interval(.002),'<1');assert.equal(interval(-.001),'>−1');assert.equal(interval(0),'0');
assert.equal(goodness(.999998),'>0.9999');
assert.equal(goodness(1),'1.0000');
assert.equal(goodness(1-1e-20,1e-20),'>0.9999');
assert.equal(goodness(1-1e-20,1e-20,7),'>0.9999999');
assert.equal(goodness(.999998,.0001,7),'0.9999980');
assert.equal(goodness(.9999,.1),'0.9999');
assert.equal(goodness(.8625535),'0.8626');
for(const [xs,peak,derived] of [
  [[510,520,530],'520',0],[[518,520,522],'520',1],[[519,520,521],'520',1],
  [[521,520,519],'520',1],[[519.5,520.5,521.5],'520.5',1],
  [[519.9,520,520.1],'520.0',2],[[510.01,510.02,510.03],'510.02',3]
]){
  const xy=Object.freeze(xs.flatMap((v,i)=>[v,i===1?1:.1]));
  assert.deepEqual(wavelengthScale(xy,xs[1]),{peak,derived});
}
for(const xs of [[515,515.1,515.2,520,522,524,526,528],[528,526,524,522,520,515.2,515.1,515]]){
  const grid=Object.freeze(xs.flatMap(x=>[x,x===524||x===526?1:.1]));
  assert.deepEqual(wavelengthScale(grid,null,524.8),{peak:'—',derived:1});
  assert.deepEqual(wavelengthScale(grid,null,515.13),{peak:'—',derived:2});
}
console.log('Screen precision, small deltas, percentage limits, standard errors and spectral sampling passed.');
