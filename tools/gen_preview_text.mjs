// Rendering fixtures only. No Office process, clipboard or research molecule.
// node tools/gen_preview_text.mjs
import fs from 'node:fs';
import {Doc} from '../frontend/dist/js/model.js';
import {nameSrc} from '../frontend/dist/js/identity.js';
import {makeEmf} from '../frontend/dist/js/exporter.js';
import {itemsToEmf} from '../frontend/dist/js/emf.js';
const out=new URL('../testdata/ole/',import.meta.url);
const d=Doc.fromJSON(JSON.parse(fs.readFileSync(new URL('../ole_samples/sample-pyridine.chemdoc',import.meta.url),'utf8')));
const atoms=[...d.atoms.keys()];
d.addText(-20,38,'吡啶',{chem:false,gen:{lang:'zh',atoms,src:nameSrc(d,atoms),ver:6,eng:'OpenDraw 1.0.27'}});
fs.writeFileSync(new URL('quality128-chinese-name.emf',out),makeEmf(d,null,{}));
fs.writeFileSync(new URL('quality128-chinese-name.chemdoc',out),JSON.stringify(d.toJSON()));
const items=[{t:'line',x1:8,y1:10,x2:55,y2:24,w:.6,c:'#000000',cap:'round'},{t:'circle',cx:70,cy:17,r:9,stroke:'#000000',w:.6}];
let y=48;
for(const font of ['Arial','Helvetica','Times New Roman','Microsoft YaHei','SimSun']){
 for(const style of [{},{bold:true},{italic:true}]){
  items.push({t:'text',s:'N,N-二(十二基)十二-1-胺 αβγ ¹³C ²H',x:8,y,size:11,font,c:'#000000',...style});y+=17;
 }
}
fs.writeFileSync(new URL('quality128-fonts.emf',out),itemsToEmf(items,{x1:0,y1:0,x2:330,y2:y+4},{margin:0}));
const long=[{t:'line',x1:8,y1:8,x2:88,y2:35,w:.6,c:'#000000',cap:'round'}];
for(let i=0;i<8;i++)long.push({t:'text',s:'甲乙丙丁戊己庚辛壬癸羟基氨基磷酸硼酸硅醇硫酮环螺桥苯吡啶'.repeat(2),x:8,y:55+17*i,size:9,font:'Arial',c:i%2?'#224488':'#000000'});
fs.writeFileSync(new URL('quality128-long-text.emf',out),itemsToEmf(long,{x1:0,y1:0,x2:600,y2:200},{margin:0}));
fs.writeFileSync(new URL('quality128-text-provenance.json',out),JSON.stringify({purpose:'Rendering fixtures; not a nomenclature acceptance set.',generator:'tools/gen_preview_text.mjs',chineseName:'Self-contained pyridine drawing with a Chinese name and normal nameSrc binding metadata.',fonts:['Arial','Helvetica','Times New Roman','Microsoft YaHei','SimSun'],styles:['regular','bold','italic'],longText:'8 independent runs; tests OLE presentation size/chunking and colors, not chemical truth.'},null,2));
