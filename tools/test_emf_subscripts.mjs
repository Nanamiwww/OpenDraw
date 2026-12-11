// Background EMF writer checks; no UI, Office, clipboard or registration.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {charAdvances} from '../frontend/dist/js/textmetrics.js';
import {documentFontFace} from '../frontend/dist/js/styles.js';
import {itemsToEmf} from '../frontend/dist/js/emf.js';
const dir = new URL('../testdata/ole/', import.meta.url);
const read = name => fs.readFileSync(new URL(name, dir));
function records(bytes) {
  const b=Buffer.from(bytes), out=[];
  for(let p=0;p<b.length;) { const n=b.readUInt32LE(p+4); assert.ok(n>=8 && n%4===0 && p+n<=b.length); out.push(b.subarray(p,p+n)); p+=n; }
  return out;
}
function glyphs(bytes) {
  const fonts=new Map(), out=[]; let selected;
  for(const r of records(bytes)) {
    const kind=r.readUInt32LE();
    if(kind===82) fonts.set(r.readUInt32LE(8),{name:r.subarray(40,104).toString('utf16le').split('\0')[0],height:r.readInt32LE(12),weight:r.readUInt32LE(28),italic:r[32]});
    if(kind===37 && fonts.has(r.readUInt32LE(8))) selected=fonts.get(r.readUInt32LE(8));
    if(kind!==84) continue;
    const n=r.readUInt32LE(44),off=r.readUInt32LE(48),dx=r.readUInt32LE(72); let x=r.readInt32LE(36);
    for(let i=0;i<n;i++) { const advance=r.readInt32LE(dx+4*i); out.push({code:r.readUInt16LE(off+2*i),x,y:r.readInt32LE(40),advance,...selected});x+=advance; }
  }
  return out;
}
const fixture=JSON.parse(read('quality128-subscript-input.json'));
const original=read('quality128-subscript-before.emf');
const current=Buffer.from(itemsToEmf(fixture.items,fixture.bbox,fixture.opts));
const oldGlyphs=glyphs(original), newGlyphs=glyphs(current);
assert.equal(newGlyphs.length,oldGlyphs.length);
// The archive fixes the former glyphs, styles and script positioning.
// New exports use the shared layout metrics and explicit CJK font faces.
const positions=[];
for (const it of fixture.items.filter(it=>it.t==='text')) {
  const chars=[...it.s], advances=charAdvances(it.s,it.size,{family:it.font,bold:it.bold,italic:it.italic});
  let accumulated=0, written=0;
  for (const [j,ch] of chars.entries()) {
    accumulated+=advances[j]*20;
    const next=Math.round(accumulated);
    positions.push({x:Math.round(it.x*20)+written,advance:next-written,name:documentFontFace(it.font,ch)});
    written=next;
  }
}
let changed=0, superscriptDigits=0;
for(let i=0;i<oldGlyphs.length;i++) {
  const old=oldGlyphs[i], want={...old,...positions[i]};
  if(old.code>=0x2080 && old.code<=0x2089) {
    want.code=old.code-0x2080+0x30;
    want.height=-Math.round(-old.height*0.72);
    want.y+=Math.round(-old.height*0.24);
    changed++;
  } else if ('⁰¹²³⁴⁵⁶⁷⁸⁹'.includes(String.fromCharCode(old.code))) {
    want.code=48+'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(String.fromCharCode(old.code));
    want.height=-Math.round(-old.height*0.72);
    want.y+=Math.round(old.height*0.42);
    superscriptDigits++;
  }
  assert.deepEqual(newGlyphs[i],want,`glyph ${i}: shared Unicode layout, script displacement and style must match`);
}
assert.equal(changed,220); // ten digits + one isotope count, 5 fonts x 4 styles
assert.equal(superscriptDigits,80);
const charge={t:'text',s:'¹³C Fe²⁺ O²⁻',x:0,y:12,size:10,font:'Arial'};
const chargeGlyphs = glyphs(itemsToEmf([charge],{x1:0,y1:0,x2:70,y2:20}));
assert.equal(String.fromCharCode(...chargeGlyphs.map(g=>g.code)),'13C Fe2+ O2-');
for(const [i, g] of chargeGlyphs.entries()) {
  const raised='¹³²⁺⁻'.includes(charge.s[i]);
  assert.equal(g.y,chargeGlyphs[2].y+(raised ? -84 : 0));
  assert.equal(g.height,raised ? -144 : -200);
}
const a=records(original), b=records(current);
assert.deepEqual(b[0].subarray(8,48),a[0].subarray(8,48),'frame/bounds/reference version');
assert.deepEqual(b[0].subarray(72),a[0].subarray(72),'reference device/physical size');
const geometry=rr=>rr.filter(r=>[3,4,39,42,95].includes(r.readUInt32LE())).map(r=>r.toString('hex'));
assert.deepEqual(geometry(b),geometry(a),'non-text geometry, pens and line widths');
const plain=JSON.parse(read('quality128-subscript-plain-input.json'));
assert.deepEqual(Buffer.from(itemsToEmf(plain.items,plain.bbox,plain.opts)),read('quality128-subscript-plain-before.emf'),'no-subscript output must stay byte-identical');
// Other fonts keep their original Unicode text; no untested font claim.
const custom={t:'text',s:'C₁',x:0,y:12,size:10,font:'Unknown Custom Font'};
assert.ok(glyphs(itemsToEmf([custom],{x1:0,y1:0,x2:40,y2:20})).some(g=>g.code===0x2081));
// The input display-list text is not edited by the writer.
assert.equal(fixture.items[2].s,'¹⁸O₀₁₂₃₄₅₆₇₈₉ (¹³C₁) αβγ 中文');
if(process.env.OPENDRAW_SUBSCRIPT_EMF_OUTPUT) {
  const path=process.env.OPENDRAW_SUBSCRIPT_EMF_OUTPUT;
  if(fs.existsSync(path))throw Error('Existing EMF output protected');
  fs.writeFileSync(path,current);
}
console.log(JSON.stringify({scope:'EMF writer background checks',glyphs:oldGlyphs.length,subscriptDigits:changed,superscriptDigits,fonts:5,styles:4,sharedOriginsAndAdvances:true,unchangedGeometryAndFrame:true,plainTextByteIdentical:true}));
