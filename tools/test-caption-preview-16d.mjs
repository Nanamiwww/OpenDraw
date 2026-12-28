import assert from 'node:assert/strict';
import { Doc } from '../frontend/dist/js/model.js';
import { captionPreview, captionSelectionScripts, layoutText } from '../frontend/dist/js/caption-layout.js';

// Independent, fixed expected glyphs. Also compare each run's style against
// the final paper layout, which additionally measures and positions text.
const doc = new Doc();
const chemistry = 'SO4^2-  λ_{em} = 510 nm\nΔE = 12.35 kJ mol^{-1}';
const rich = [{start:0,end:2,bold:true}, {start:2,end:3,color:'#a22235'},
  {start:3,end:6,font:'Georgia'}, {start:24,end:26,italic:true}];
const pairs = [
  [{text:chemistry}, 'SO42−  λem = 510 nm\nΔE = 12.35 kJ mol−1'],
  [{text:chemistry,runs:rich}, 'SO42−  λem = 510 nm\nΔE = 12.35 kJ mol−1'],
  [{text:chemistry,chem:false,runs:rich}, chemistry],
  [{text:'\\_x \\^2  \\{n\\} \\\\  X^{2-}',chem:true}, '_x ^2  {n} \\  X2−'],
  [{text:'SO4^2-\n\nH2O',runs:[{start:2,end:3,script:'normal'},{start:7,end:10,font:'Cambria'}]}, 'SO42−\n\nH2O'],
  [{text:'🧪H2O\n2 h',bold:true,italic:true,runs:[{start:2,end:4,bold:false,italic:false},{start:6,end:7,script:'super'}]}, '🧪H2O\n2 h'],
  [{text:'(2R,3S)-N,N-dimethyl-tert-butyl-κ²O,O′',chem:false,gen:{lang:'en'}},'(2R,3S)-N,N-dimethyl-tert-butyl-κ²O,O′'],
  [{text:'2 h\n85.1%',chem:false,runs:[{start:0,end:9,italic:true}]},'2 h\n85.1%']
];
for (const [input,expected] of pairs) {
  const t={x:7,y:15,size:10,font:'Arial',rotation:30,lineHeight:1.45,...input};
  const before=structuredClone(t), preview=captionPreview(t);
  assert.equal(preview.runs.map(x=>x.s).join(''),expected);
  assert.deepEqual(t,before);
  const compact=r=>[r.s,r.script,r.font,r.bold,r.italic,r.c];
  const visible=preview.runs.filter(x=>x.s!=='\n');
  const paper=layoutText(doc,t).lines.flatMap(line=>line.runs);
  assert.deepEqual(visible.map(compact),paper.map(compact));
  for (let i=0;i<paper.length;i++) assert.equal(visible[i].size,paper[i].size/t.size);
}
assert.deepEqual(captionPreview({text:'r.t. 4 h, 85.1%'}).runs,[]);
assert.deepEqual(captionPreview({text:chemistry,chem:false}).runs,[]);
assert.equal(captionPreview({text:'H2O'}).runs[1].script,'sub');
assert.equal(captionPreview({text:'H2O',runs:[{start:1,end:2,script:'normal'}]}).runs[0].s,'H2O');

const source='甲醇 H2O\nSO4^{2-} A\\_B';
const sub=source.indexOf('4'), sup=source.indexOf('2-');
const selection=(a,b,r=[])=>captionSelectionScripts(source,r,a,b);
assert.deepEqual(selection(sub,sub+1),{natural:'sub',visible:'sub'});
assert.deepEqual(selection(sup-2,sup+3),{natural:'super',visible:'super'});
assert.deepEqual(selection(sub,sup),{natural:'sub',visible:'sub'});
assert.deepEqual(selection(sub,sup+1),{natural:'mixed',visible:'mixed'});
assert.deepEqual(selection(sup-2,sup),{natural:null,visible:null});
assert.deepEqual(selection(sup,sup+1,[{start:sup,end:sup+1,script:'normal'}]),{natural:'super',visible:'normal'});
assert.deepEqual(selection(source.indexOf('_'),source.indexOf('_')+1),{natural:'normal',visible:'normal'});

// Bounded preview windows must respect markup, UTF-16 and offsets even
// when the current line is much longer than a window.
const body='A'.repeat(2200)+'_{'+'z'.repeat(9000)+'}';
const part=captionPreview({text:body},6000);
assert.ok(part.from>0 && part.to<body.length);
assert.equal(part.runs.length,1); assert.equal(part.runs[0].script,'sub');
const long='🧪H2O\n'.repeat(16666)+'last';
assert.equal(long.length,100000);
const last=captionPreview({text:long,runs:[{start:long.length-4,end:long.length,bold:true}]},long.length);
assert.equal(last.to,long.length);
assert.equal(last.runs.at(-1).s,'last'); assert.ok(last.runs.at(-1).bold);
const shorter=long.slice(0,-1);
const tail=captionPreview({text:shorter},shorter.length);
assert.equal(tail.to,shorter.length); assert.ok(tail.runs.map(r=>r.s).join('').endsWith('las'));
for (const at of [0,2451,7059,12223,50003,99999]) {
  const {runs,from,to}=captionPreview({text:long},at);
  assert.ok(runs.length<=2048 && from<=at && to>at);
  const shown=runs.map(r=>r.s).join('');
  assert.equal(shown,long.slice(from,to));
  assert.ok(shown.isWellFormed());
}
console.log('PASS preview ↔ paper glyphs, script/face/colour overrides, literals, names, UTF-16 and 100000-character excerpts');
