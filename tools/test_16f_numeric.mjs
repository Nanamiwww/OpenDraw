import assert from 'node:assert/strict';
import {decimalValue,numberValue,validNumber} from '../frontend/dist/js/numeric-field.js';

for(const [value,n] of Object.entries({'1,5':1.5,'1.5':1.5,'-2,5':-2.5,'−2.5':-2.5,'＋０，５':.5,'４．５':4.5,
  '  ,05 ':.05,'-.002':-.002,'+.001':.001,'1e-7':1e-7,'2,5E+2':250,'0e-999':0,'1,000':1})){
  assert.equal(decimalValue(value),n,value);
}
for(const value of ['', ' ', '-', '+', '.', '1.', ',,5', '0,', '1,2.3','1.2,3','1 000', "1'000", '1,0,0', '1..1',
  '0x80','2pt','1e','1e+','3e9999','-8.97e-9999','Infinity','NaN',null,undefined,'2'.repeat(97)]){
  assert.ok(Number.isNaN(decimalValue(value)),String(value));
}
const integer=value=>numberValue({dataset:{number:'integer'},value});
for(const [value,n] of Object.entries({'-2':-2,'12,0':12,'.2e1':2,'10e-1':1,'3.0100e2':301,'1.10e+2':110,'0e-500':0})){
  assert.equal(integer(value),n,value);
}
for(const x of ['1.2','1,00000000000000001','-1.0001e1','0.1e0','9007199254740992','1e20']){
  assert.ok(Number.isNaN(integer(x)),x);
}
const bounded=value=>validNumber({min:'0.05',max:'20',value});
assert.ok(bounded(',05')&&bounded('20')&&!bounded('20.001')&&!bounded('0,049')&&!bounded('')&&!bounded('1..2'));
console.log('Localized drawing values, literal integer precision and invalid input checks passed.');
