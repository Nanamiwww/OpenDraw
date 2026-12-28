import {numberValue,validNumber,syncNumber} from './numeric-field.js';
import { tr } from './i18n.js';
import { PT_PER_CM, fmt, ptToCm } from './util.js';
import { buildScene } from './render.js';
import { svgDocument } from './svgout.js';
import { gridSource, fitGridColumns, planGrid, applyGrid,panelGrid } from './structure-grid.js';
import { normalizeArtwork } from './artwork.js';

export function showStructureGrid(ui,h) {
  const ed=ui.ed;
  ed.finishEditing(true);
  const doc=ui.doc, selected=ed.hasSelection();
  let source;
  try {
    source=gridSource(doc,ed.currentScene(),selected ? {atoms:ed.selectedAtomIds(), arrows:ed.sel.arrows} : null);
  } catch(e) { ui.toast(e.message,'info'); return; }
  const count=source.blocks.length, app=ui.app;
  const selection=selected?{atoms:ed.selectedAtomIds(),arrows:ed.sel.arrows}:null;
  const panels=h('select',{'aria-label':tr('分图编号')},
    ...[...(source.blocks.some(b=>b.panel)?[['keep',tr('保留')]]:[]),['off',tr('无')],['a','a, b, c'],['A','A, B, C'],['1','1, 2, 3']]
    .map(([value,text])=>h('option',{value},text)));
  const unify=h('input',{type:'checkbox'});
  const limit=doc.style.columns, auto=Math.max(2,Math.ceil(Math.sqrt(count)));
  const gap=h('input',{type:'number',min:1,max:500,step:'any',value:Math.max(6,Math.round(doc.style.bondLength*1.1))});
  let fitSource=source;
  const fit=i=>fitGridColumns(fitSource,numberValue(gap),limit[i]*PT_PER_CM);
  const cols=h('input',{type:'number',integerOnly:true,min:1,max:count,step:1,value:limit ? Math.min(auto,fit(1)||auto) : auto});
  const controls=h('div',{class:'grid-inputs'},
    h('label',{},tr('列数'),cols),h('label',{},tr('间距 (pt)'),gap));
  const presets=[];
  if (limit) {
    const buttons=h('div',{class:'grid-presets'});
    for (const [i,label] of [tr('单栏宽'),tr('双栏宽')].entries()) {
      const button=h('button',{type:'button',class:'btn small'},label+' '+Number(limit[i].toFixed(2))+'\u00a0cm');
      button.addEventListener('click',()=>{cols.value=fit(i);syncNumber(cols);draw();});
      presets.push(button); buttons.append(button);
    }
    controls.append(buttons);
  }
  const choices=h('div',{class:'grid-inputs panel-settings'},
    h('label',{},tr('分图编号'),panels),h('label',{class:'check'},unify,tr('统一图稿样式')));
  const status=h('div',{class:'grid-size',role:'status'});
  const image=h('img',{alt:tr('排版预览'),draggable:'false'});
  const error=h('p',{class:'err',role:'alert'});
  const preview=h('div',{class:'grid-preview'},image,error);
  const header=h('div',{class:'grid-meta'},h('span',{},selected?tr('选区'):tr('整个画布')),status);
  const body=h('div',{class:'structure-grid'},controls,choices,header,preview);
  if (source.fixed.length) body.append(h('p',{class:'hint'},tr('自动名称和同组对象随结构移动，其他文字和箭头保留原位。')));
  let plan, owner;
  const resolve=d=>{
    if(unify.checked)normalizeArtwork(d,source.only);
    const sc=buildScene(d);
    const active=panelGrid(gridSource(d,sc,selection),panels.value);
    fitSource=active;
    const result=planGrid(active,numberValue(cols),numberValue(gap));
    applyGrid(d,result);
    const {only}=active;
    for(const t of d.texts.values())if(only.atoms.has(t.panelFor))only.texts.add(t.id);
    for(const id of only.texts)if(!d.texts.has(id))only.texts.delete(id);
    return {...result,only};
  };
  const draw=()=>{
    if (!owner || ui.modal!==owner) return;
    plan=null;
    try {
      if (ui.doc!==doc) throw new Error(tr('文档已变化，请重新打开'));
      const temp=doc.clone(),result=resolve(temp);
      presets.forEach((button,i)=>{ button.disabled=!validNumber(gap) || !fit(i); });
      const scene=buildScene(temp,{only:result.only});
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgDocument(scene.items,result.box,{margin:4}));
      const {rows,columns,w,h}=result;
      status.textContent=tr('{0} 行 × {1} 列',rows,columns)+'\u2003'+fmt(ptToCm(w))+' × '+fmt(ptToCm(h))+'\u00a0cm';
      image.hidden=false; error.hidden=true; error.textContent='';
      plan=result;
    } catch(e) {
      error.textContent=e.message; error.hidden=false; image.hidden=true; status.textContent='';
    }
    owner.dlg._primary.disabled=!plan;
  };
  const accept=()=>{
    if (!plan || ui.doc!==doc || source.version!==doc.version) { draw();return false; }
    let result;
    const ok=app.history.run(()=>{app.history.pending.skipLayout=true;result=resolve(doc);});
    if(!ok&&ui.doc!==doc)return;
    ed.clearSelection(false);
    for (const key of ['atoms','bonds','texts','graphics']) for (const id of result.only[key]) ed.sel[key].add(id);
    ed.selectionChanged(); ed.requestRender(); ed.revealBox(plan.box,36);
  };
  ui.openModal(tr('结构网格排版'),body,[{label:tr('取消')},{label:tr('应用排版'),primary:true,run:accept}],{wide:true});
  owner=ui.modal;
  for(const input of [unify,panels])input.addEventListener('change',draw);
  gap.addEventListener('input',draw);
  cols.addEventListener('input',draw);
  draw();
}
