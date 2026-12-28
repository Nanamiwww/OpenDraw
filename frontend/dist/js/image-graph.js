import { chemicalRecord } from './record-declarations.js';
import { tr } from './locale-core.js';
import { Doc,FORMAT } from './model.js';
import { NUM_RANGE } from './styles.js';
import { crc32,base64ToUint8,uint8ToBase64 } from './util.js';

const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const bad=()=>{throw Error(tr('图片中的结构数据无效或图像已更改。请使用原始文件。'));};
const limit=4*1024*1024;
export const MAX_IMAGE_BYTES=32*1024*1024;
const MAX_SVG_BYTES=16*1024*1024;
const tooLarge=()=>{throw Error(tr('导出内容过大，请降低分辨率或分批导出。'));};
const stamp='OpenDraw-Structure';
// Earlier image readers keep a charged list's visible label and charge but
// silently strip its element query. They check the inner format exactly.
// Keep the existing PNG chunk and SVG metadata ID so they can detect the
// unsupported payload, and leave ordinary and neutral-list images unchanged.
const imageFormat=value=>Array.isArray(value?.atoms)&&value.atoms.some(a=>a?.cdElements!=null&&a.charge)
  ? stamp+'.2' : stamp;
function checkedWidth(width){
  const [min,max]=NUM_RANGE.lineWidth;
  if(!Number.isFinite(width)||width<min||width>max)bad();
  return width;
}
function sanitize(fragment){
  if(!fragment||fragment.format!==FORMAT+'.Fragment'||!Array.isArray(fragment.atoms)||!Array.isArray(fragment.bonds)||
    !Array.isArray(fragment.records)||!fragment.atoms.length||fragment.atoms.length>6000||fragment.bonds.length>12000)bad();
  // No text, object, arbitrary SD field, record name, worksheet or history is
  // allowed here. Explicit chemical declarations travel with the graph.
  const {format,version,atoms,bonds,records}=fragment;
  const raw={format,...(Object.hasOwn(fragment,'version')?{version}:{}),
    atoms:atoms.map(({chk,sid,...a})=>a),bonds:bonds.map(({sid,...b})=>b),
    ...(fragment.style?.bondLength!=null?{style:{bondLength:fragment.style.bondLength}}:{}),
    // Doc.fromJSON validates SRU members, nesting, labels and connection types.
    ...(fragment.repeatUnits!=null?{repeatUnits:fragment.repeatUnits}:{}),
    records:records.map(chemicalRecord)};
  // Comparing counts alone misses a double bond repaired as single or a
  // lost query/stereocentre. Apply the clipboard checks to the sanitized
  // fields only, retaining legitimate defaults from older image payloads.
  let d;
  try { d=Doc.fromJSON(raw,{checkTransfer:true}); }
  catch(e) { if(e?.integrity)throw e; bad(); }
  // Do not import a supplied style table, custom names, fonts or IDs.
  // Optional numeric base widths describe the strokes before any tilt.
  if(Object.hasOwn(fragment,'bondWidths')){
    const widths=fragment.bondWidths;
    if(!Array.isArray(widths)||widths.length!==bonds.length)bad();
    const ids=new Map(),batch={};
    let i=0;
    for(const b of d.bonds.values()){
      if(b.id!==bonds[i].id)bad();
      const lineWidth=checkedWidth(widths[i++]);
      if(!ids.has(lineWidth))ids.set(lineWidth,d.ensureStyle({...d.style,id:'image',lineWidth},batch));
      b.sid=ids.get(lineWidth);
    }
  }
  return d;
}
function graphData(doc,only,source){
  if(!only.atoms.size||[...doc.bonds.values()].some(b=>only.atoms.has(b.a)!==only.atoms.has(b.b)))
    throw Error(tr('请选取完整结构后再随图保存。'));
  if([...only.atoms].some(id=>doc.atoms.get(id)?.chk&&doc.checks.get(doc.atoms.get(id).chk)?.done!==true))
    throw Error(tr('请先核对结构的导入提示。'));
  const d=sanitize(doc.extract({atoms:[...only.atoms]}));
  if(d.repeatUnits.length!==doc.repeatUnits.filter(u=>u.atoms.some(id=>only.atoms.has(id))).length)bad();
  const value=d.extract({atoms:[...d.atoms.keys()]});
  // Preserve imported perspective strokes without putting the source
  // drawing's style metadata into the public image. The old shape remains
  // unchanged for drawings using the standard width.
  const widths=value.bonds.map(b=>checkedWidth(doc.styleOf(doc.bonds.get(b.id)).lineWidth));
  if(widths.some(w=>w!==d.style.lineWidth))value.bondWidths=widths;
  const data=encoder.encode(JSON.stringify({format:imageFormat(value),image:crc32(source),value}));
  if(data.length>limit)throw Error(tr('结构数据过大，请另存为原生文档。'));
  return data;
}
function read(data,source){
  if(data.length>limit)bad();
  let envelope;
  try{envelope=JSON.parse(decoder.decode(data));}catch{bad();}
  if(envelope?.format!==imageFormat(envelope?.value)||envelope.image!==crc32(source))bad();
  return sanitize(envelope.value);
}
const sig=[137,80,78,71,13,10,26,10];
export function imageWithGraph(fmt,image,doc,only){
  if(fmt==='svg'){
    if(image.length>MAX_SVG_BYTES)tooLarge();
    const raw=encoder.encode(image);
    if(raw.length>MAX_SVG_BYTES)tooLarge();
    const data=graphData(doc,only,raw);
    if(!image.includes('</svg>'))bad();
    const tag='<metadata id="'+stamp+'">'+uint8ToBase64(data)+'</metadata>';
    if(raw.length+tag.length>MAX_SVG_BYTES)tooLarge(); // tag is ASCII
    return image.replace('</svg>',tag+'</svg>');
  }
  if(fmt!=='png'||!sig.every((c,i)=>image[i]===c)||image.length<20)bad();
  if(image.length+12>MAX_IMAGE_BYTES)tooLarge();
  const data=graphData(doc,only,image);
  if(image.length+data.length+12>MAX_IMAGE_BYTES)tooLarge();
  const at=image.length-12,output=new Uint8Array(image.length+data.length+12);
  const view=new DataView(output.buffer);
  output.set(image.subarray(0,at));view.setUint32(at,data.length);
  // Ancillary, private, unsafe to copy to a modified image.
  output.set(encoder.encode('odGR'),at+4);output.set(data,at+8);
  view.setUint32(at+8+data.length,crc32(output,at+4,at+8+data.length));
  output.set(image.subarray(at),at+12+data.length);
  return output;
}
export function embeddedGraph(input){
  if(input.length>MAX_IMAGE_BYTES)bad();
  if(sig.every((c,i)=>input[i]===c)){
    const view=new DataView(input.buffer,input.byteOffset,input.length);
    let answer=null;
    for(let i=8,count=0;i+12<=input.length;){
      const n=view.getUint32(i),end=i+12+n;
      if(end>input.length||++count>15000)bad();
      const type=String.fromCharCode(...input.subarray(i+4,i+8));
      if(type==='odGR'){
        if(n>limit||answer||crc32(input,i+4,end-4)!==view.getUint32(end-4))bad();
        const image=new Uint8Array(input.length-end+i);
        image.set(input.subarray(0,i));image.set(input.subarray(end),i);
        answer=read(input.subarray(i+8,end-4),image);
      }
      i=end;
      if(type==='IEND')break;
    }
    return answer;
  }
  if(input[0]===255&&input[1]===216)return null;
  if(input.length>MAX_SVG_BYTES)bad();
  let text;
  try{text=decoder.decode(input);}catch{return null;}
  // Never render or attach user SVG markup. Inspect only the private field.
  const match=/<metadata id="OpenDraw-Structure">([A-Za-z0-9+/=]+)<\/metadata>/.exec(text);
  if(!match)return null;
  if(match[1].length>limit*1.4)bad();
  return read(base64ToUint8(match[1]),encoder.encode(text.replace(match[0],'')));
}
