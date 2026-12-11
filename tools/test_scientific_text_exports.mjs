// Editable scientific text in the three vector/export formats.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Doc } from '../frontend/dist/js/model.js';
import { layoutText } from '../frontend/dist/js/render.js';
import { itemsToSvg } from '../frontend/dist/js/svgout.js';
import { itemsToEmf } from '../frontend/dist/js/emf.js';
import { docToCdxml } from '../frontend/dist/js/cdxml.js';
import { fontStack } from '../frontend/dist/js/styles.js';

const box = {x1:0,y1:0,x2:140,y2:140};
const item = {t:'text', s:'α′', x:22,y:30,font:'Arial',size:10,c:'#123456',
  textLine:'one',rotation:90,originX:20,originY:20};

function records(src) {
  const buf=Buffer.from(src), out=[];
  for(let p=0; p<buf.length;) {
    const size=buf.readUInt32LE(p+4);
    assert.ok(size>=8 && size%4===0 && p+size<=buf.length);
    out.push(buf.subarray(p,p+size)); p+=size;
  }
  return out;
}

test('SVG groups distinct positioned runs by visual line and transform', () => {
  const tail={...item,s:'2',script:'sub',x:34,y:33,size:7.2,bold:true};
  const last={...item,s:'中文<&',textLine:'two',y:45,italic:true};
  const svg=itemsToSvg([item,tail,last]);
  assert.equal((svg.match(/<text /g)||[]).length,2);
  assert.equal((svg.match(/<tspan /g)||[]).length,3);
  assert.match(svg,/transform="rotate\(90 20 20\)"/);
  assert.match(svg,/x="34" y="33"[^>]*font-size="7.2"[^>]*font-weight="bold"/);
  assert.match(svg,/中文&lt;&amp;/);
  assert.match(svg,/α′/);
  assert.match(fontStack('Arial'),/Microsoft YaHei.*PingFang SC.*Noto Sans CJK SC/);
  assert.match(fontStack('Times New Roman'),/Noto Serif CJK SC.*SimSun.*serif$/);
  assert.equal((itemsToSvg([item,{...tail,originX:30}]).match(/<text /g)||[]).length,2);
  assert.doesNotMatch(itemsToSvg([{...item,textLine:undefined}]),/<tspan/);
});

test('classic EMF retains Unicode, per-run face, rotated baseline, fill and alignment', () => {
  const rr=records(itemsToEmf([{...item,s:'α′汉𠀀',bold:true}],box,{margin:0}));
  const ofType=n=>rr.filter(r=>r.readUInt32LE(0)===n);
  assert.equal(ofType(22)[0].readUInt32LE(8),24); // measured, left baseline
  assert.equal(ofType(19)[0].readUInt32LE(8),2); // WINDING
  const fonts=ofType(82), strings=ofType(84);
  assert.equal(strings.length,3);
  for(const font of fonts) {
    assert.equal(font.readInt32LE(20),-900);
    assert.equal(font.readInt32LE(24),-900);
    assert.equal(font.readUInt32LE(28),700);
  }
  assert.deepEqual(fonts.map(f=>f.subarray(40,104).toString('utf16le').split('\0')[0]),['Arial','Microsoft YaHei','SimSun-ExtB']);
  const read=r=>r.subarray(r.readUInt32LE(48),r.readUInt32LE(48)+2*r.readUInt32LE(44)).toString('utf16le');
  assert.equal(strings.map(read).join(''),'α′汉𠀀');
  assert.equal(strings[2].readUInt32LE(44),2);
  assert.equal(strings[2].readInt32LE(strings[2].readUInt32LE(72)+4),0);
  assert.deepEqual([strings[0].readInt32LE(36),strings[0].readInt32LE(40)],[200,440]);
  assert.equal(strings[0].readInt32LE(36),strings[1].readInt32LE(36));
  assert.ok(strings[1].readInt32LE(40)>strings[0].readInt32LE(40));
});

test('CDXML preserves caption runs, hard breaks, editable fonts, colors, wrap and rotation', () => {
  const doc=new Doc();
  const t=doc.addText(10,12,'α′中文2\nH2O',{chem:false,size:12,font:'Times New Roman',rotation:30,maxWidth:16,lineHeight:1.5,align:'right',
    runs:[{start:0,end:2,bold:true,italic:true,color:'#2468ac'},
      {start:2,end:4,font:'Microsoft YaHei'},{start:4,end:5,script:'super'},{start:7,end:8,script:'sub'}]});
  const {items,lines}=layoutText(doc,t);
  assert.ok(lines.length>2);
  assert.equal(new Set(items.map(i=>i.textLine)).size,lines.length);
  const xml=docToCdxml(doc);
  assert.match(xml,/Justification="Right"[^>]*RotationAngle="1966080"[^>]*WordWrapWidth="16"[^>]*CaptionLineHeight="18"/);
  assert.match(xml,/<s[^>]*size="12.00" face="3" color="4">α′<\/s>/);
  assert.match(xml,/<s[^>]*size="12.00" face="64">2<\/s>/);
  assert.match(xml,/<s[^>]*size="12.00" face="32">2<\/s>/);
  assert.match(xml,/<s[^>]*>中文<\/s>/);
  assert.match(xml,/name="Times New Roman"/);
  assert.match(xml,/name="Microsoft YaHei"/);
  assert.equal((xml.match(/>\n<\/s>/g)||[]).length,1);
  assert.match(xml,/<color r="0.141176" g="0.407843" b="0.674510"/);
});
