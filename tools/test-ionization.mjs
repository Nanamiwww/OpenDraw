import assert from 'node:assert/strict';
import {diprotic,speciation,fitTitration,finiteValue} from '../frontend/dist/js/ionization.js';
assert.equal(finiteValue('2,6'),2.6);
assert(Number.isNaN(finiteValue('')));
assert.equal(speciation('acid',5,5,2).neutral,.5);
assert(Math.abs(speciation('base',5,5,2).logD-(2-Math.log10(2)))<1e-12);
for(const i of [0,3.5,7,10.5,14]){
 const acid=speciation('acid',7,i,1),base=speciation('base',7,14-i,1);
 assert(Math.abs(acid.ionized+acid.neutral-1)<1e-12);
 assert.equal(acid.logD,base.logD);
}
assert.throws(()=>speciation('ion',4,7));
assert.throws(()=>speciation('base',4,NaN));
assert.throws(()=>speciation('acid',4,25));
for(const delta of [0.7,-1.1]){
 const data='pH\tA\n'+Array.from({length:15},(_,i)=>i/2+2+'\t'+(1.3+delta/(1+10**(5.2-i/2-2)))).join('\n');
 const fit=fitTitration(data);
 assert(Math.abs(fit.pKa-5.2)<1e-6&&fit.r2>.99999999);
}
for(const s of ['3 0\n4 1','1 2\n2 2\n3 2\n4 2\n5 2\n6 2','1 1\n2 2\n3 0\n4 0\n5 -1\n6 1','1 4\n2 4\n3 4\n4 4\n5 6\n6 25'])assert.throws(()=>fitTitration(s));
for(const kind of ['ampholyte','diacid','dibase'])for(let i=-20;i<=160;i++){
 const p=i/10,t=diprotic(kind,2.3,9.8,p);
 const h=10**(-p),a=10**-2.3,b=10**-9.8,D=h*h+a*h+a*b;
 assert.ok(t.fractions.every((v,k)=>Math.abs(v-[h*h,a*h,a*b][k]/D)<1e-12));
 assert.ok(Math.abs(t.meanCharge-t.charges.reduce((s,z,j)=>s+z*t.fractions[j],0))<1e-12);
}
assert.ok(Math.abs(diprotic('ampholyte',2.3,9.8,6.05).meanCharge)<1e-12);
for(const args of [['acid',1,7,7],['diacid',8,7,6],['ampholyte',2,NaN,4],['dibase',2,6,17]])assert.throws(()=>diprotic(...args));
console.log('Three stepwise charge models, 543 reference fractions, isoelectric point, invalid order and limits passed.');
console.log('One-site distribution, endpoints, increasing/decreasing synthetic titrations and poor fits passed.');
