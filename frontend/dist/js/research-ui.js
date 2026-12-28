import { attachAnalysisDock } from './analysis-dock.js';
import { tr } from './i18n.js';
import { tabular } from './analysis.js';
import { backend } from './backend.js';
import { analysisGroups, material } from './stoichiometry.js';
import { buildScene } from './render.js';
import { itemsToSvg } from './svgout.js';
import { annotationLayout } from './atom-annotations.js';

export function svg(tag,attrs={},...children) {
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs)) {
    if(v==null)continue;
    if(k.startsWith('on'))el.addEventListener(k.slice(2),v);
    else el.setAttribute(k,String(v));
  }
  el.append(...children.flat().filter(c=>c!=null));
  return el;
}
export const ink='#283b50',soft='#b5cde5',muted='#647588',blue='#2c6195',amber='#b15b29';

export function moleculeView(doc,ids,{highlight=[],bondIds=[],numbers=null,marks=null,onPick,onPoint,
  mono=false,accent=soft,onlyBonds=null}={}) {
  const atoms=new Set(ids);
  const bonds=new Set((onlyBonds??doc.bondsWithin(atoms).map(b=>b.id)));
  const sc=buildScene(doc,{only:{atoms,bonds,texts:new Set(),arrows:new Set()},mono});
  const box=sc.bbox||doc.atomBox([...ids]),len=doc.style.bondLength;
  const pad=len*(numbers?.size || marks?.size?1.04:.42);
  const board=svg('svg',{xmlns:'http://www.w3.org/2000/svg',class:'rx-molecule',
    viewBox:[box.x1-pad,box.y1-pad,box.x2-box.x1+2*pad,box.y2-box.y1+2*pad].join(' ')});
  const layer=svg('g');layer.innerHTML=itemsToSvg(sc.items);
  const backing=svg('g'),labels=svg('g'),hits=svg('g');
  const halo=(ids,edges=[])=>{
    backing.replaceChildren();
    for(const id of edges) {
      const b=doc.bonds.get(id);
      if(!b||!bonds.has(id))continue;
      const a=doc.atoms.get(b.a),z=doc.atoms.get(b.b);
      backing.append(svg('line',{x1:a.x,y1:a.y,x2:z.x,y2:z.y,stroke:accent,'stroke-width':len*.42,'stroke-linecap':'round'}));
    }
    for(const id of ids) {
      if(!atoms.has(id))continue;
      const a=doc.atoms.get(id);
      backing.append(svg('circle',{cx:a.x,cy:a.y,r:len*.32,fill:accent}));
    }
  };
  halo(highlight,bondIds);
  const place=numbers?.size||marks?.size?annotationLayout(doc,sc,atoms,bonds):null;
  const extent={x1:box.x1-pad,y1:box.y1-pad,x2:box.x2+pad,y2:box.y2+pad};
  for(const id of atoms) {
    const a=doc.atoms.get(id),n=marks?.get(id)??numbers?.get(id);
    if(n!=null) {
      const important=marks?.has(id),size=len*(important?.46:.36);
      const {x,y,bounds}=place(a,n,size);
      for(const k of ['x','y']){
        extent[k+'1']=Math.min(extent[k+'1'],bounds[k+'1']-.08*len);
        extent[k+'2']=Math.max(extent[k+'2'],bounds[k+'2']+.08*len);
      }
      labels.append(svg('text',{x,y,'text-anchor':'middle','dominant-baseline':'central',
        'font-family':'Arial, sans-serif','font-size':size,'font-weight':600,
        'paint-order':'stroke','stroke-width':len*.13,stroke:'#fff',fill:important?blue:muted},String(n)));
    }
    if(onPick||onPoint)hits.append(svg('circle',{cx:a.x,cy:a.y,r:len*.43,fill:'transparent',cursor:'pointer',
      'data-id':id,onclick:()=>onPick?.(id),onpointerenter:()=>onPoint?.(id)}));
  }
  board.setAttribute('viewBox',[extent.x1,extent.y1,extent.x2-extent.x1,extent.y2-extent.y1].join(' '));
  board.append(backing,layer,labels,hits);
  return {board,halo};
}
// Use the SVG's own typeface, with a little room for a substitute font.
// Wrap on spaces first and only split an unbroken token if it exceeds a line.
let measuring;
export function svgLines(text,limit,size,bold=false) {
  const ctx=measuring??=document.createElement('canvas').getContext('2d');
  ctx.font=(bold?'600 ':'')+size+'px Arial, "Microsoft YaHei", sans-serif';
  const fits=s=>ctx.measureText(s).width*1.06<=limit;
  const lines=[];
  for(const row of String(text??'').split(/\r?\n/)){
    let line='';
    for(const token of row.match(/\S+|\s+/gu)||[]){
      if(fits(line+token)){line+=token;continue;}
      if(line.trim())lines.push(line.trimEnd());
      line=token.trimStart();
      if(fits(line))continue;
      line='';
      for(const c of token){
        if(line && !fits(line+c)){lines.push(line);line='';}
        line+=c;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

export function graphic(el,caption,detail='',license='') {
  const content=el.cloneNode(true);
  content.querySelectorAll('[data-transient]').forEach(e=>e.remove());
  const {width:w,height:h}=content.viewBox.baseVal;
  const width=Math.max(w,860);
  const title=svgLines(caption,width-42,17),info=svgLines(detail,width-42,12);
  const notice=license?svgLines(license,width-42,11):[];
  const top=65+23*(title.length-1)+18*(info.length-1);
  const height=top+h+27+(license?16+18*notice.length:0);
  const root=svg('svg',{xmlns:'http://www.w3.org/2000/svg',width,height,viewBox:'0 0 '+width+' '+height,'font-family':'Arial, Microsoft YaHei, sans-serif'});
  const text=(s,y,size,color)=>svg('text',{x:21,y,'font-size':size,fill:color},s);
  root.append(svg('rect',{x:0,y:0,width,height,fill:'white'}));
  title.forEach((s,i)=>root.append(text(s,26+23*i,17,ink)));
  info.forEach((s,i)=>root.append(text(s,26+23*title.length+18*i,12,muted)));
  content.setAttribute('width',w);content.setAttribute('height',h);content.setAttribute('x',(width-w)/2);
  content.setAttribute('y',top);root.append(content);
  notice.forEach((s,i)=>root.append(text(s,top+21+h+18*i,11,muted)));
  return '<?xml version="1.0" encoding="UTF-8"?>\n'+new XMLSerializer().serializeToString(root)+'\n';
}

// Shared revision guard. A late calculation must not change a different tab.
export function workshop(ui,h,title,kind,render,{whole=false,limit=250}={}) {
  const app=ui.app,ed=app.editor;
  if(ui.modal||ui.editLocked||ed.drag||app._naming)return;
  ed.finishEditing(true);
  if(app.history.pending)return;
  const state=app.documentState(),doc=state.doc,selected=[...ed.selectedAtomIds()];
  if(!doc.atoms.size){ui.toast(tr('请先绘制或导入结构'));return;}
  const entries=analysisGroups(doc,whole||!selected.length?null:selected);
  if(entries.length>limit){ui.toast(tr('最多处理 {0} 个结构，请缩小选区',limit));return;}
  const rows=entries.map(r=>({...r,...material(doc,r),index:r.ordinal}));
  const initial=rows.findIndex(r=>r.atoms.some(id=>selected.includes(id)));
  const btn=(text,fn,css='btn')=>h('button',{class:css,type:'button',onclick:fn},text);
  const select=(list,label,index=0)=>{
    const el=h('select',{'aria-label':label},list.map(([v,text])=>h('option',{value:v},text)));
    el.selectedIndex=Math.max(0,index);return el;
  };
  const choices=select(rows.map((r,i)=>[i,r.index+'   '+(r.formula||'—')]),tr('结构'),initial);
  const status=h('div',{class:'rx-status',role:'status'});
  const top=h('div',{class:'rx-bar'}),main=h('div',{class:'rx-main'}),tail=h('div',{class:'rx-bottom'},status);
  const panel=h('div',{class:'rx-work rx-'+kind},top,main,tail);
  const message=(s,warn=false)=>{
    status.replaceChildren(...(Array.isArray(s)?s:[s]).map(text=>h('span',{},text)));
    status.classList.toggle('warn',warn);
  };
  let closed=false, guard, output=null;
  const done=ui.openModal(title,panel,[
    {label:tr('复制表格'),run:()=>save('copy')},
    {label:tr('导出 TSV…'),run:()=>save('tsv')},
    {label:tr('导出 SVG…'),run:()=>save('svg')},
    ...(kind==='mapping'?[{label:tr('导出 RXN…'),run:()=>save('rxn')}]:[]),
    {label:tr('关闭'),cancel:true}
  ],{onClose:()=>{closed=true;clearInterval(guard);output?.stop?.();owner.resolve();}});
  const owner=ui.modal;
  const [copy,tsv,vector,rxn]=owner.dlg.querySelectorAll('.dfoot button');
  if(kind==='mapping')rxn.title=tr('按当前角色和映射导出 RXN V3000。文字、用量和排版不写入文件。');
  owner.dlg.classList.add('rx-dialog');
  const dock=attachAnalysisDock(ui,h,owner,state);
  const enable=(table,figure=false)=>{copy.disabled=tsv.disabled=!table;vector.disabled=!figure;if(kind==='mapping')rxn.disabled=!table;};
  const current=()=>!closed&&owner===ui.modal&&app.documentCurrent(state)&&!app.history.pending&&!ui.editLocked;
  const locate=(ids,bonds)=>{
    if(!current()||owner.busy||!ids.length)return;
    if(dock.locate(ids,bonds??doc.bondsWithin(new Set(ids)).map(b=>b.id)))return;
    ui.closeModal();ed.clearSelection();
    ids.forEach(id=>ed.sel.atoms.add(id));
    for(const id of bonds??doc.bondsWithin(ed.sel.atoms).map(b=>b.id))ed.sel.bonds.add(id);
    ed.selectionChanged();ed.revealBox(doc.atomBox(ids),70);ed.requestRender();ui.refresh();
  };
  const exportFile=async(ext,data,suffix='')=>{
    if(!current()||!data)return false;
    return app.queueFileSave({title:tr('导出')+' '+ext.toUpperCase(),defaultName:'OpenDraw-'+kind+suffix+'.'+ext,
      filters:[{DisplayName:ext.toUpperCase()+' (*.'+ext+')',Pattern:'*.'+ext}],data:ext==='tsv'?'\uFEFF'+data:data});
  };
  async function save(ext) {
    if(!current()||!output)return false;
    const data=ext==='svg'?output.vector?.():ext==='rxn'?output.rxn?.():tabular(output.table());
    if (!data)return false;
    panel.inert=true;
    try {
      if(ext==='copy')await backend.copyText(data,{systemOnly:true});
      else if(!await exportFile(ext,data))return false;
      if(current())ui.toast(ext==='copy'?tr('表格已复制'):tr('已导出')+' '+ext.toUpperCase(),'ok',null,2400,{modal:owner});
    } finally {panel.inert=false;}
    return false;
  }
  guard=setInterval(()=>{
    if(closed||current())return;
    clearInterval(guard);output?.stop?.();panel.inert=true;enable(false);
    message(tr('文档已变化，请重新打开'),true);
  },300);
  enable(false);
  // Peak labels are edits to the current compound record, not to the
  // molecular graph. Only these synchronous writes refresh this modal.
  function writeNotebook(next){
    if(kind!=='nmr'||owner.busy||app.embedLive()||!current())return false;
    app.history.run(()=>{doc.notebook=next;doc.touch();});
    if(!app.documentCurrent(state,false))return false;
    Object.assign(state,app.documentState());
    ui.refresh();
    return true;
  }
  output=render({ui,h,app,doc,ed,select,btn,rows,choices,main,top,tail,message,enable,current,locate,link:dock.link,exportFile,owner,writeNotebook});
  return done;
}


export function workOffThread(task,args,done){
  let stopped=false,worker,timer;
  function stop(){stopped=true;clearTimeout(timer);worker?.terminate();}
  function finish(result){if(!stopped){stop();done(result);}}
  try{
    worker=new Worker(new URL('./research-worker.js',import.meta.url),{type:'module'});
    timer=setTimeout(()=>finish({reason:'timeout'}),10000);
    worker.onmessage=e=>finish(e.data);
    worker.onerror=e=>{e.preventDefault();finish({reason:'compute'});};
    worker.onmessageerror=()=>finish({reason:'compute'});
    worker.postMessage({task,args});
  } catch {queueMicrotask(()=>finish({reason:'compute'}));}
  return stop;
}
