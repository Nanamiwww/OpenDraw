import {strict as assert} from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {TrueType} from '../frontend/dist/js/truetype.js';
import {glyphShapes,contourPath} from '../frontend/dist/js/glyph-paths.js';
import {outlineDisplay} from '../frontend/dist/js/svg-outline.js';
import {outlinedSvg,makeSvg} from '../frontend/dist/js/exporter.js';
import {smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
await createRuntime();
const dir=process.env.OD_GUIDE_PROOF;
const curve=contourPath({points:[{x:0,y:2,on:false},{x:1,y:4,on:false},{x:6,y:2,on:false}],ends:[2]},p=>[p.x,p.y]);
assert.deepEqual(curve,[['M',3,2],['Q',0,2,.5,3],['Q',1,4,3.5,3],['Q',6,2,3,2],['Z']]);
await assert.rejects(glyphShapes({embeddable:false,unitsPerEm:1024},[1]));
await assert.rejects(outlineDisplay([{t:'text',x:0,y:0,size:12,s:'Z'}],{},null));
const files=process.env.OD_TEST_FONTS||path.join(process.env.SystemRoot||'C:/Windows','Fonts');
const latin=fs.existsSync(path.join(files,'arial.ttf'));
if(!latin){
  console.log('Glyph tests passed. Install Arial, Microsoft YaHei and Times New Roman for full outline checks.');process.exit(0);
}
const cache=new Map();
async function source(name){
  if(!cache.has(name))cache.set(name,new Uint8Array(fs.readFileSync(path.join(files,name))));
  const data=cache.get(name);
  return {key:name,read:async(o,n)=>data.slice(o,o+n)};
}
const fonts={async find(f,b,i){
  const name=f==='Microsoft YaHei'?b?'msyhbd.ttc':'msyh.ttc':f==='Arial'?'arial'+(b?(i?'bi':'bd'):i?'i':'')+'.ttf':
    f==='Times New Roman'?'times.ttf':null;
  return name?{...await source(name),bold:b&&f!=='Times New Roman',italic:i&&f==='Arial'}:null;
}};
const sample='1a (85%) – ΔG° ¹³C κ²N,N′ Å café Ǻ Ç ± Ω − 3.4 eV';
const cjk=fs.existsSync(path.join(files,'msyh.ttc'));
const d=new Doc();addMolToDoc(d,smilesToMol('O=C(O)c1ccccc1OC(C)=O'));
d.addText(-90,68,sample,{bold:true,italic:true,rotation:-9,color:'#22599c',chem:false});
d.addText(-80,89,(cjk?'乙酰氧基苯甲酸   ':'')+'SO4^2−  K2CO3  125 °C',{chem:true,size:13});
const original=JSON.stringify(d.toJSON());
const {svg,geometry}=await outlinedSvg(d,null,{targetWidthCm:8.5,fonts});
assert.doesNotMatch(svg,/<(?:text|tspan|image)\b|font-family/);
assert.match(svg,/<path [^>]*Q/);assert.match(svg,/fill="#22599c"/);
assert.equal(geometry.wCm,8.5);
assert.ok(Math.abs(Number(/width="([\d.]+)pt"/.exec(svg)[1])-8.5/2.54*72)<.001);
assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
const editable=makeSvg(d,null,{targetWidthCm:8.5});
const substitute=makeSvg(d,null,{targetWidthCm:8.5,svgFont:'Times New Roman'});
assert.match(substitute,/font-family="[^"]*Times New Roman/);assert.match(substitute,/textLength="/);
assert.equal(JSON.stringify(d.toJSON()),original);
const missing={find:async()=>null};
await assert.rejects(outlinedSvg(d,null,{fonts:missing}));
const shapeFiles=['arial.ttf','arialbi.ttf','times.ttf',...(cjk?['msyh.ttc']:[])];
let glyphs=0;
for(const name of shapeFiles){
  const f=await TrueType.open((await source(name)).read,name==='msyh.ttc'?'Microsoft YaHei':'');
  const numbers=Array.from(new Set([...sample+'ÅǼǹỈáÁ慷螺硼芴蒽氧甲基酰醌钌酸酯化学谱溶剂水'].map(c=>f.glyph(c.codePointAt(0))).filter(Boolean)));
  const get=await glyphShapes(f,numbers);
  const shapes=numbers.map(id=>({id,...get(id)}));
  assert.ok(shapes.some(g=>g.points.length)>0);glyphs+=shapes.length;
  if(dir)fs.writeFileSync(path.join(dir,'glyphs-'+name+'.json'),JSON.stringify(shapes));
}
if(dir){
  for(const [suffix,text] of Object.entries({outline:svg,editable,substitute}))fs.writeFileSync(path.join(dir,'svg-'+suffix+'.svg'),text);
}
console.log('SVG paths, mixed styles, composite contours, rotations, script baselines, substitution, font access failures, width and no source changes:',glyphs,'glyphs,',cjk?'CJK':'Latin only');
