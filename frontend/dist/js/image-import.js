import { tr } from './i18n.js';
import { Doc } from './model.js';
import { embeddedGraph, MAX_IMAGE_BYTES } from './image-graph.js';
import { traceStructure,labelElements,labelLimit } from './ink-labels.js';
import { moleculeView } from './research-ui.js';

// Only accept raster images with bounded dimensions, never SVG markup or URLs.
function dimensions(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  if(bytes.length>=33&&view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a&&view.getUint32(12)===0x49484452)
    return [view.getUint32(16),view.getUint32(20),'image/png'];
  if(bytes[0]===255&&bytes[1]===216)for(let i=2;bytes[i]===255&&i+9<bytes.length;){
    while(bytes[i]===255)i++;
    const kind=bytes[i++];
    if(kind===192||kind===193||kind===194)return [view.getUint16(i+5),view.getUint16(i+3),'image/jpeg'];
    if(kind===217||kind===218||i+2>bytes.length)break;
    const len=view.getUint16(i);
    if(len<2)break;
    i+=len;
  }
  return null;
}
export function lineDoc(graph){
  const d=new Doc(),k=d.style.bondLength/graph.length;
  const ids=graph.points.map(([x,y],i)=>d.addAtom(x*k,y*k,{el:graph.elements?.[i]||'C'}).id);
  for(const [i,j,order] of graph.bonds)d.addBond(ids[i],ids[j],{order});
  return d;
}
export function showImageImport(ui,h){
  const {app,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  app.commitInput();
  const state=app.documentState();
  const alive=()=>ui.modal===owner&&app.documentCurrent(state)&&!app.history.pending;
  const file=h('input',{type:'file',accept:'.jpg,.jpeg,.png,.svg',hidden:true});
  const button=(s,fn)=>h('button',{type:'button',class:'btn small',onclick:fn},s);
  const choose=button(tr('选择图片…'),()=>file.click());
  const original=h('canvas',{'aria-label':tr('原图')});
  const select=h('div',{class:'ink-box',hidden:true});
  const source=h('div',{class:'ink-source'},original,select);
  const preview=h('div',{class:'xprev white ink-preview'});
  const compare=h('div',{class:'ink-compare',hidden:true},h('div',{class:'xprev white ink-left'},source),preview);
  const label=h('span',{class:'note'}),error=h('div',{class:'warntext',role:'alert'});
  const status=h('div',{class:'note',role:'status'});
  const threshold=h('input',{type:'range',min:40,max:225,value:165,'aria-label':tr('识别阈值')});
  const reset=button(tr('整张图片'),()=>{crop=null;mark();trace();});
  const controls=h('div',{class:'scheme-edit',hidden:true},tr('识别阈值'),threshold,reset,tr('可在原图上拖框选取一个结构。'));
  const checked=h('input',{type:'checkbox'});
  const confirm=h('label',{class:'check',hidden:true},checked,tr('已核对元素、连接和键级'));
  const bonds=h('select',{'aria-label':tr('选择原子或键')});
  const order=h('select',{'aria-label':tr('键级')},...[tr('单键'),tr('双键'),tr('三键')].map((s,i)=>h('option',{value:i+1},s)));
  const element=h('select',{'aria-label':tr('元素'),hidden:true},...labelElements.map(el=>h('option',{value:el},el)));
  const adjust=h('div',{class:'scheme-edit ink-adjust',hidden:true},bonds,order,element,confirm);
  const help=h('div',{class:'note'},tr('粘贴或选择单个结构的 PNG、JPEG，或含结构数据的 SVG。线稿支持常见元素，不含立体键和交叉键。'));
  let token=0,raster=null,crop=null,drag=null,candidate=null,embedded=false,view=null;
  function clear(){
    candidate=null;view=null;primary.disabled=true;checked.checked=false;
    adjust.hidden=confirm.hidden=true;preview.replaceChildren();error.textContent='';status.textContent='';
  }
  function highlight(){
    const id=Number(bonds.value);
    const atom=candidate?.atoms.get(id);
    order.hidden=!!atom;element.hidden=!atom;
    if(atom&&view){
      element.value=atom.el;view.halo([id]);return;
    }
    const b=candidate?.bonds.get(id);
    if(!b||!view)return;
    order.value=String(b.order);
    view.halo([],[b.id]);
  }
  function show(){
    view=moleculeView(candidate,[...candidate.atoms.keys()]);
    if(!embedded){
      const board=view.board;
      for(const b of candidate.bonds.values()){
        const p=candidate.atoms.get(b.a),q=candidate.atoms.get(b.b);
        const hit=document.createElementNS('http://www.w3.org/2000/svg','line');
        for(const [k,v] of Object.entries({x1:p.x,y1:p.y,x2:q.x,y2:q.y,stroke:'transparent',
          'stroke-width':candidate.style.bondLength*.42,cursor:'pointer'}))hit.setAttribute(k,v);
        hit.addEventListener('click',()=>{bonds.value=String(b.id);highlight();});
        board.append(hit);
      }
      for(const a of candidate.atoms.values()){
        const hit=document.createElementNS('http://www.w3.org/2000/svg','circle');
        for(const [k,v] of Object.entries({cx:a.x,cy:a.y,r:candidate.style.bondLength*.235,
          fill:'transparent',cursor:'pointer','data-pick-atom':a.id}))hit.setAttribute(k,v);
        hit.addEventListener('click',()=>{bonds.value=String(a.id);highlight();});
        board.append(hit);
      }
      highlight();
    }
    preview.replaceChildren(view.board);
    primary.disabled=!embedded&&!checked.checked;
    status.textContent=embedded?tr('已读取图片中的可编辑结构。请核对预览。'):
      [...candidate.atoms.values()].every(a=>a.el==='C')?
      tr('识别出 {0} 个碳原子和 {1} 条键。点选预览中的键即可校正键级。',candidate.atoms.size,candidate.bonds.size):
      tr('{0} 个原子，{1} 条键。点选预览可修改元素或键级。',candidate.atoms.size,candidate.bonds.size);
  }
  const valence=(i,skip)=>[...candidate.bonds.values()].reduce((n,e)=>n+((e.a===i||e.b===i)&&e!==skip?e.order:0),0);
  const atomLabel=(i,a)=>tr('原子 {0}',i+1)+'  '+a.el;
  element.onchange=()=>{
    const a=candidate?.atoms.get(Number(bonds.value));
    if(!a||embedded)return;
    error.textContent='';checked.checked=false;primary.disabled=true;
    if(!labelElements.includes(element.value)||valence(a.id)>labelLimit(element.value)){
      element.value=a.el;error.textContent=tr('键级之和超过元素允许的价态。');return;
    }
    a.el=element.value;
    bonds.selectedOptions[0].textContent=atomLabel([...candidate.atoms.keys()].indexOf(a.id),a);
    candidate.touch();show();
  };
  bonds.onchange=highlight;
  order.onchange=()=>{
    const b=candidate?.bonds.get(Number(bonds.value));
    if(!b||embedded)return;
    error.textContent='';checked.checked=false;primary.disabled=true;
    const value=Number(order.value);
    if([b.a,b.b].some(i=>valence(i,b)+value>labelLimit(candidate.atoms.get(i).el))){
      order.value=String(b.order);error.textContent=tr('键级之和超过元素允许的价态。');return;
    }
    b.order=value;candidate.touch();show();
  };
  checked.onchange=()=>{primary.disabled=!candidate||!checked.checked;};
  function mark(){
    select.hidden=!crop;
    if(crop)Object.assign(select.style,{left:100*crop.x/original.width+'%',top:100*crop.y/original.height+'%',
      width:100*crop.w/original.width+'%',height:100*crop.h/original.height+'%'});
  }
  function trace(){
    if(!raster||embedded)return;
    clear();
    const {x,y,w,h:height}=crop||{x:0,y:0,w:original.width,h:original.height};
    try{
      candidate=lineDoc(traceStructure(w,height,raster.getImageData(x,y,w,height).data,Number(threshold.value)));
      bonds.replaceChildren(...[...candidate.bonds.keys()].map((id,i)=>h('option',{value:id},tr('键 {0}',i+1))),
        ...[...candidate.atoms.values()].map((a,i)=>h('option',{value:a.id},atomLabel(i,a))));
      adjust.hidden=confirm.hidden=false;show();
    }catch(e){
      clear();
      error.textContent=e.message==='clipped'?tr('请在结构四周多留一些空白。'):
        e.message==='taper'?tr('线条粗细变化明显，可能含有立体键。请核对原图并手工绘制。'):
        tr('未能识别完整结构。请框选单个结构或调整阈值。');
    }
  }
  threshold.oninput=()=>{clear();};
  threshold.onchange=trace;
  const xy=e=>{
    const r=original.getBoundingClientRect(),pos=(p,s,n)=>Math.max(0,Math.min(n,Math.round(p*n/s)));
    return [pos(e.clientX-r.left,r.width,original.width),pos(e.clientY-r.top,r.height,original.height)];
  };
  original.onpointerdown=e=>{
    if(e.button!==0||!raster||drag)return;
    e.preventDefault();original.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,pt:xy(e),prior:crop};
  };
  original.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const [x,y]=xy(e),[u,v]=drag.pt;
    crop={x:Math.min(x,u),y:Math.min(y,v),w:Math.abs(x-u),h:Math.abs(y-v)};mark();
  };
  original.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return;
    if(!crop||crop.w<10||crop.h<10)crop=drag.prior;
    drag=null;mark();trace();
  };
  async function read(f){
    const id=++token,current=()=>id===token&&alive();
    clear();compare.hidden=controls.hidden=true;crop=drag=raster=null;embedded=false;mark();
    label.textContent=f.name||tr('剪贴板');threshold.value='165';
    const large=tr('图片过大。请先裁剪或缩小图片。');
    try{
      if(!f.size||f.size>MAX_IMAGE_BYTES)throw Error(large);
      const bytes=new Uint8Array(await f.arrayBuffer());
      if(!current())return;
      const saved=embeddedGraph(bytes);
      if(saved){
        embedded=true;candidate=saved;compare.classList.add('ink-saved');compare.hidden=false;show();return;
      }
      const dims=dimensions(bytes);
      if(!dims)throw Error(tr('请选择 PNG、JPEG，或含有 OpenDraw 结构的 SVG。'));
      const [w,h,mime]=dims;
      if(!w||!h||w*h>32000000||w>16384||h>16384)throw Error(large);
      const bitmap=await createImageBitmap(new Blob([bytes],{type:mime}));
      try{
        if(!current())return;
        const scale=Math.min(1,1240/Math.max(bitmap.width,bitmap.height));
        original.width=Math.max(1,Math.round(bitmap.width*scale));original.height=Math.max(1,Math.round(bitmap.height*scale));
        raster=original.getContext('2d',{willReadFrequently:true});
        raster.fillStyle='#fff';raster.fillRect(0,0,original.width,original.height);
        raster.drawImage(bitmap,0,0,original.width,original.height);
      }finally{bitmap.close();}
      compare.classList.remove('ink-saved');compare.hidden=controls.hidden=false;trace();
    }catch(e){
      if(!current())return;
      clear();compare.hidden=true;error.textContent=e instanceof TypeError||e.name!=='Error'?tr('图片读取失败。请检查文件格式。'):e.message;
    }
  }
  file.onchange=()=>{if(file.files.length)read(file.files[0]);file.value='';};
  const paste=e=>{
    if(!alive())return;
    const f=Array.from(e.clipboardData?.files||[]).find(f=>/^image\/(jpeg|png)$/i.test(f.type));
    if(f){e.preventDefault();e.stopImmediatePropagation();read(f);}
  };
  const body=h('div',{class:'ink-pane'},h('div',{class:'scheme-edit'},choose,file,label),help,compare,controls,status,adjust,error);
  ui.openModal(tr('从图片提取结构'),body,[{label:tr('取消')},{label:tr('插入结构'),primary:true,run:()=>{
    if(!alive()||!candidate||drag||(!embedded&&!checked.checked))return false;
    return app.history.run(()=>app.pasteFragment(candidate.toJSON(),ed.viewCenterDoc()));
  }}],{wide:true,onClose:()=>{token++;document.removeEventListener('paste',paste,true);}});
  const owner=ui.modal,primary=owner.dlg._primary;
  primary.disabled=true;document.addEventListener('paste',paste,true);choose.focus();
}
