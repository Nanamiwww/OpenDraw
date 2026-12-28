// Scope and styling of literal figure edits. No browser, files or host bridge.
import assert from 'node:assert/strict';
import {replaceCaption} from '../frontend/dist/js/caption-replace.js';
import {exportGeometry} from '../frontend/dist/js/exporter.js';

const B={bold:true},S={script:'sub'},I={italic:true};
const R=(start,end,style)=>({start,end,...style});
const search=(text,q,v,runs=[],opts)=>replaceCaption({id:1,text,runs},q,v,opts);
const rich='H2SO4, Δ + H2SO4';
const styled=[R(1,2,S),R(4,5,S),R(7,8,B),R(12,13,S),R(15,16,S)];
const src=Object.freeze({id:9,text:rich,runs:Object.freeze(styled.map(Object.freeze))});
let r=replaceCaption(src,'SO','SeO');
assert.deepEqual([r.id,r.hits,r.before,r.after,r.remove],[9,2,rich,'H2SeO4, Δ + H2SeO4',false]);
assert.deepEqual(r.runs,[R(1,2,S),R(5,6,S),R(8,9,B),R(13,14,S),R(17,18,S)]);
assert.deepEqual(replaceCaption(src,'H2SO4','D2SO4').runs,styled);
assert.deepEqual(search('1a','1','10',[R(0,1,B),R(1,2,I)]).runs,[R(0,2,B),R(2,3,I)]);
assert.deepEqual(search('1a','1','10',[R(1,2,I)]).runs,[R(2,3,I)]);
assert.deepEqual(search('1a','1','10',[R(0,2,B)]).runs,[R(0,3,B)]);
assert.deepEqual(search('2a / a','a','ab',[R(1,6,I)]).runs,[R(1,8,I)]);
assert.deepEqual(search('abc','b','',[R(0,1,S),R(2,3,S)]).runs,[R(0,2,S)]);
assert.deepEqual(search('🧪甲🧪','🧪','🧬',[R(0,2,I),R(3,5,B)]).runs,[R(0,2,I),R(3,5,B)]);
assert.deepEqual(search('𝐀.🧪','𝐀','𝑨β',[R(0,2,I),R(3,5,B)]).runs,[R(0,3,I),R(4,6,B)]);
assert.equal(search('test.A+[1]$$|','A+[1]$$|','$1&').after,'test.$1&');
assert.equal(search('Et EtOH dEt (et) Et2 αEt 𝛂Et Et̂','Et','Me',[],{whole:true,matchCase:false}).after,'Me EtOH dEt (Me) Et2 αEt 𝛂Et Et̂');
assert.equal(search('水 水溶液 低温水','水','冰',[],{whole:true}).after,'冰 水溶液 低温水');
assert.equal(search('O o','O','O',[],{matchCase:false}).hits,1);
assert.equal(search('A  ','A','').remove,true);
assert.equal(search('H2O','','H'),null);
assert.equal(search('H2O','H','H'),null);
assert.equal(replaceCaption({text:'MeOH',gen:{atoms:[1]}},'Me','Et'),null);
assert.throws(()=>search('a'.repeat(50001),'a','aa'),RangeError);
assert.equal(search('a'.repeat(50000),'a','aa').after.length,100000);

const b={x1:-2,x2:66,y1:6,y2:38};
const original=exportGeometry(b);
assert.equal(original.outputScale,1);
assert.deepEqual([original.wCm,original.pxW,original.pxH],[2.54,600,300]);
for(const width of [.1,1,8.47,17.78,200])for(const dpi of [150,300,600,1200]){
  const g=exportGeometry(b,{targetWidthCm:width,dpi});
  assert.equal(g.wCm,width);
  assert(Math.abs(g.hCm-width/2)<1e-9);
  assert.equal(g.pxW,Math.min(12000,Math.round(width/2.54*dpi)));
  assert.equal(g.capped,width/2.54*dpi>12000);
  assert(Math.abs(g.dpi-Math.min(dpi,12000*2.54/width))<1e-8);
}
for(const bad of [0,-1,NaN,Infinity,.099,200.1,'8.5'])assert.throws(()=>exportGeometry(b,{targetWidthCm:bad}),RangeError);
assert.throws(()=>exportGeometry({...b,y2:2e6},{targetWidthCm:20}),RangeError);
assert.equal(exportGeometry(null),null);
console.log('Caption replacements, protected names, rich text, literal Unicode search, limits and publication sizes passed.');

