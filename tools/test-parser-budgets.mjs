// Small deterministic parser boundaries. No malformed file is opened by the OS.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {cdxToCdxml} from '../frontend/dist/js/cdx.js';
import {emfHandles,itemsToEmf} from '../frontend/dist/js/emf.js';
import {GraphBudget,GraphLimitError} from '../frontend/dist/js/graph-limits.js';
import {parseSmiles,kekulize} from '../frontend/dist/js/smiles.js';
import {parseMolfile,parseMolfileV3000,splitSdfNumbered} from '../frontend/dist/js/molfile.js';
import {parseChemText,parseChemTextAsync,prepareSdfFile} from '../frontend/dist/js/io.js';
import {Doc} from '../frontend/dist/js/model.js';
import {checkManualStructure} from './manual-structure.mjs';

const limited = key => e => e instanceof GraphLimitError && e.limit === key && e.integrity;
const bytes = text => [...new TextEncoder().encode(text)];
function cdx(offsets, text, {modern=true, big=false, count=offsets.length}={}) {
  const u16 = x => big ? [x>>>8,x&255] : [x&255,x>>>8];
  const u32 = x => big ? [...u16(x>>>16), ...u16(x&65535)] : [...u16(x&65535), ...u16(x>>>16)];
  const prop = (id, contents) => [...u16(id), ...u16(contents.length), ...contents];
  const runs = offsets.flatMap((o,i) => [o, i+1, 0, 200, 3].flatMap(u16));
  return Uint8Array.from([...bytes('VjCD0100'), ...u32(0x01020304),...Array(10).fill(0),
    ...u16(0x8000), ...u32(0), ...prop(1,[0,0, ...bytes('X & "Y"')]),
    ...u16(0x8001), ...u32(1), ...u16(0x8006), ...u32(2),
    ...prop(modern ? 1801 : 1792, [...u16(count), ...runs, ...bytes(text)]),
    ...u16(0), ...u16(0), ...u16(0), ...u16(0)]);
}
function exact(b) {
  const xml = cdxToCdxml(b);
  const maxChars = xml.length, maxMarks = xml.split('<').length - 2;
  assert.equal(cdxToCdxml(b,{maxChars,maxMarks}), xml);
  assert.throws(()=>cdxToCdxml(b,{maxChars:maxChars-1}));
  assert.throws(()=>cdxToCdxml(b,{maxMarks:maxMarks-1}));
  return xml;
}
for (const big of [false,true]) for (const modern of [false,true]) {
  const format = {big,modern};
  const xml = exact(cdx([0,0,2,4], "ab<&", format));
  assert.match(xml, /font="2" size="10">ab<\/s><s font="3" size="10">&lt;&amp;<\/s>/);
  assert.doesNotMatch(xml, /font="1"/);
  assert.match(xml,/CreationUserName="X &amp; &quot;Y&quot;"/);
  assert.match(exact(cdx([1], 'abc', format)), /<s>a<\/s><s font="1" size="10">bc<\/s>/);
  assert.match(exact(cdx([], '"&<>’', format)), /&quot;&amp;&lt;&gt;/);
  for (const offsets of [[0,3,1],[0,5],[2,1],[0,4,0,4]]) {
    assert.throws(()=>cdxToCdxml(cdx(offsets,'ABCD',format)));
  }
  assert.throws(()=>cdxToCdxml(cdx([0],'x',{...format,count:2})));
}
assert.match(exact(cdx([0,3,7],'氢🌐x')),/>氢<\/s>.*>🌐<\/s>.*>x<\/s>/);
const samples = new URL('./fixtures/chemdraw/',import.meta.url);
for (const name of readdirSync(samples).filter(s=>s.endsWith('.cdx') && s!=='bad-header.cdx')) {
  exact(readFileSync(new URL(name,samples)));
}

// Caps are shared across records and all matching attempts. Budget errors
// leave the original bond orders intact and must not trigger RDKit fallback.
const aromatic = () => {
  const m = parseSmiles('c1cc[nH]c1',{keepAromatic:true});
  m.atoms.forEach(a=>{a.bracket=false;a.hcount=0;});
  m.bonds.forEach(b=>{b.order=1;});
  return {...m,guessNH:true};
};
const pyrrole = aromatic();
assert.equal(kekulize(pyrrole,true),true);
assert.deepEqual(pyrrole.nhGuessed,[3]);
assert.equal(pyrrole.bonds.filter(b=>b.order===2).length,2);
for (const [key,n] of [['steps',3],['rings',0],['searchMs',0]]) {
  const m = aromatic(), before = structuredClone(m.bonds);
  assert.throws(()=>kekulize(m,false,{limits:{[key]:n}}),limited(key));
  assert.equal(m.kekuleFailed,true);
  assert.deepEqual(m.nhGuessed,[]);
  assert.deepEqual(m.bonds,before);
}
const w = new GraphBudget({rings:1});
assert.equal(kekulize(aromatic(),true,{graphBudget:w}),true);
assert.throws(()=>kekulize(aromatic(),true,{graphBudget:w}),limited('rings'));
assert.throws(()=>parseSmiles('c1ccccc1',{limits:{steps:1}}),limited('steps'));
const independent = parseSmiles(Array(1500).fill('c1ccccc1').join('.'));
assert.equal(independent.atoms.length,9000);
assert.equal(independent.bonds.filter(b=>b.order===2).length,4500);

const mol = ['','OpenDraw','','  0  0  0     0  0            999 V3000','M  V30 BEGIN CTAB',
  'M  V30 COUNTS 2 1 0 0 0', 'M  V30 BEGIN ATOM', 'M  V30 1 C 0 0 0 0', 'M  V30 2 O 1 0 0 0',
  'M  V30 END ATOM', 'M  V30 BEGIN BOND', 'M  V30 1 1 1 2', 'M  V30 END BOND','M  V30 END CTAB','M  END'].join('\n');
const multi = n => (mol+'\n$$$$\n').repeat(n);
assert.equal(parseMolfileV3000(mol,{limits:{atoms:2,bonds:1,entities:3,chars:mol.length}}).atoms.length,2);
for (const [key,n] of [['atoms',1],['bonds',0],['entities',2],['lines',5],['chars',mol.length-1]]) {
  assert.throws(()=>parseMolfile(mol,{limits:{[key]:n}}),limited(key));
}
const recs = splitSdfNumbered('$$$$\n'+multi(2)+'$$$$\n');
assert.deepEqual(recs.map(r=>r.n),[2,3]);
assert.equal(recs[0].text,mol);
assert.deepEqual(parseChemText(multi(2),{limits:{atoms:4,bonds:2,records:2}}).mols.map(m=>m.atoms.length),[2,2]);
for (const [key,n] of [['atoms',3],['bonds',1],['records',1],['entities',5]]) {
  assert.throws(()=>parseChemText(multi(2),{limits:{[key]:n}}),limited(key));
}
const a = new AbortController();
setTimeout(()=>a.abort(),0);
await assert.rejects(parseChemTextAsync(multi(300),{signal:a.signal}),limited('cancel'));
const file = {Text:multi(720)};
assert.ok(file.Text.length>=128*1024);
await prepareSdfFile(file);
const first = parseChemText(file.Text,{file});
assert.equal(first.mols.length,720);
first.mols[0].atoms[0].x=55;
assert.equal(parseChemText(file.Text,{file}).mols[0].atoms[0].x,0);
await prepareSdfFile(file);
file.Text=multi(2);
assert.equal(parseChemText(file.Text,{file}).mols.length,2);
const drawing = {atoms:[{id:1,x:1,y:0},{id:2,x:0,y:1}],bonds:[{id:3,a:1,b:2,order:1}],
  records:[{id:1,name:'compound',props:[['value','123']]}],texts:[{id:4,x:1,y:0,text:'hello'}]};
assert.equal(Doc.fromJSON(drawing).atoms.size,2);
for (const [key,n] of [['atoms',1],['bonds',0],['entities',4],['records',0],['chars',4]]) {
  assert.throws(()=>Doc.fromJSON(drawing,{limits:{[key]:n}}),limited(key));
}
assert.equal(drawing.atoms.length,2);

const handles=emfHandles();
assert.equal(handles.size,1);
for(let i=1;i<65535;i++) assert.equal(handles.allocate(),i);
assert.equal(handles.size,65535);
assert.throws(()=>handles.allocate());assert.equal(handles.size,65535);
const bb={x1:0,y1:0,x2:1,y2:1}, line={...bb,t:'line',c:'#123456',w:1};
assert.equal(new DataView(itemsToEmf([line,line],bb).buffer).getUint16(56,true),2);

const book='# Sample\n## Part\n<a id="guide-01"></a>\n### Page\nbody';
const chapters=checkManualStructure(book,'sample');
for (const label of ['第 2 节','第 2 節','Section 2','sección 2','seção 2','Abschnitt 2','раздел 2','2절','2 · Test']) {
  const withLink=text=>book+'\n['+text+'](#guide-01)';
  assert.deepEqual(checkManualStructure(withLink(label.replace('2','1')),'good'),chapters);
  assert.throws(()=>checkManualStructure(withLink(label),'old'),/section 2 points to guide-01/);
}
for(const bad of [book.replace('## Part',''),book.replace('### Page',''),book+'\n## Missing',
  book.replace('## Part','intro\n## Part'),book+'\n<a id="guide-01"></a>\n### Duplicate',book+'\n[Link](#guide-99)']) {
  assert.throws(()=>checkManualStructure(bad,'bad',chapters));
}
console.log('CDX budgets in both byte orders, 1,500 aromatic systems, V3000, SDF cancellation and 720-record import, native limits, EMF WORD boundary and guide structure passed.');
