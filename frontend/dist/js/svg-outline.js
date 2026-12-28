// Font-free text paths for publication graphics. A run remains in its
// original z position and keeps the renderer's measured advance, including
// script stacking, rich styling, italic synthesis and rotated captions.
import {tr} from './locale-core.js';
import {charAdvances} from './textmetrics.js';
import {exportTypefaces} from './typefaces.js';
import {glyphShapes,contourPath} from './glyph-paths.js';

export const svgFonts=['Arial','Times New Roman','Calibri','Cambria','Microsoft YaHei','SimSun'];
// Rebuild layout in a disposable drawing. Changing font-family on existing
// tspans alone leaves the old advances and can stack scripts over a glyph.
// Keep an explicit advance for SVG viewers using a different fallback.
export function svgWithFont(doc,family){
  if(!svgFonts.includes(family))return doc;
  const copy=doc.clone();
  for(const s of [copy.style,...Object.values(copy.styles)])s.labelFont=s.captionFont=family;
  for(const t of copy.texts.values()){
    t.font=family;
    if(t.runs)t.runs=t.runs.map(r=>({...r,font:family}));
  }
  copy.touch();
  return copy;
}
export function svgSubstitution(items,family){
  if(!svgFonts.includes(family))return items;
  return items.map(it=>it.t!=='text'||!it.s?it:{...it,textLength:advances(it).reduce((s,n)=>s+n,0)});
}
function advances(it){
  return charAdvances(it.s,it.size,{family:it.font,bold:it.bold,italic:it.italic});
}
const failure=()=>new Error(tr('无法读取所需的字体轮廓。请选择其他字体或保留文字。'));

export async function outlineDisplay(items,bbox,fonts){
  const {used,lookup}=exportTypefaces(fonts);
  const plan=[],box={...bbox};
  let glyphs=0,points=0;
  const big=()=>new Error(tr('文字轮廓过多，请缩小导出范围或保留文字。'));
  for(const item of items){
    if(item.t!=='text'){plan.push(item);continue;}
    const dx=advances(item);
    let x=item.x,i=0;
    for(const ch of item.s){
      if(!/[\s\u200b\u2060\ufeff]/u.test(ch)){
        if(++glyphs>60000)throw big();
        const {got,em,rise}=await lookup(item,ch);
        if(!got)throw failure();
        plan.push({item,got,x,y:item.y-rise,em});
      }
      x+=dx[i++];
    }
  }
  for(const f of used){
    try{f.shape=await glyphShapes(f.font,f.glyphs.keys());}catch{throw failure();}
  }
  const paths=[];
  for(const job of plan){
    if(!job.got){paths.push(job);continue;}
    const {item,em,x,y,got:{g,f}}=job;
    let shape;
    try{shape=f.shape(g);}catch{throw failure();}
    if(!shape.points.length)throw failure();
    if((points+=shape.points.length)>1500000)throw big();
    const a=(item.rotation||0)*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a);
    const ox=item.originX??item.x,oy=item.originY??item.y;
    const w=f.bold?em*.03:0,scale=em/f.font.unitsPerEm;
    const transform=p=>{
      const dx=x+(p.x+(f.slant ? .2126 : 0)*p.y)*scale-ox,dy=y-p.y*scale-oy;
      const px=ox+cos*dx-sin*dy,py=oy+sin*dx+cos*dy;
      if(!Number.isFinite(px)||!Number.isFinite(py))throw failure();
      // Quadratic curves lie inside the hull of their control points.
      box.x1=Math.min(box.x1,px-w/2);box.x2=Math.max(box.x2,px+w/2);
      box.y1=Math.min(box.y1,py-w/2);box.y2=Math.max(box.y2,py+w/2);
      return [px,py];
    };
    const d=contourPath(shape,transform);
    const path={t:'path',d,fill:item.c||'#000000'};
    if (item.ref!=null) path.ref=item.ref;
    if(w)Object.assign(path,{stroke:path.fill,w});
    paths.push(path);
  }
  return {items:paths,bbox:box};
}
