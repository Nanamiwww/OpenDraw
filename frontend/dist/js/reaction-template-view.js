import { tr } from './i18n.js';
import { Doc } from './model.js';
import { buildScene } from './render.js';
import { svgDocument } from './svgout.js';
import { extractRouteTemplate, templateDrawing, basicSchemes } from './reaction-templates.js';

const KEY='ss.routeTemplates';
export function showReactionTemplates(ui,h){
  const {app,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  app.commitInput();
  const state=app.documentState();
  const title=tr('反应模板');
  const presets=basicSchemes(),error=h('div',{class:'warntext',role:'alert'});
  let stored=[],raw=null;
  try{
    raw=localStorage.getItem(KEY);
    const list=JSON.parse(raw||'[]');
    if(!Array.isArray(list)||list.length>50)throw Error();
    stored=list.map(({name,data})=>{
      if(typeof name!=='string'||!name.trim()||name.length>64)throw Error();
      return {name,data:templateDrawing(data)};
    });
  }catch{ui.toast(tr('本机模板读取失败，原数据已保留。'),'err');return;}
  const save=list=>{
    if(list.length>50)throw Error(tr('最多可保存 50 条反应模板。'));
    const value=JSON.stringify(list);
    if(value.length>1500000)throw Error(tr('模板库已满，请先删除不用的模板。'));
    if(localStorage.getItem(KEY)!==raw)throw Error(tr('模板库已在其他窗口更改，请重新打开。'));
    try{localStorage.setItem(KEY,value);}catch{throw Error(tr('无法保存到本机，请检查可用空间。'));}
    raw=value;stored=list;
  };
  const list=h('select',{'aria-label':title,size:9,class:'route-templates'});
  const image=h('img',{alt:title,draggable:'false'});
  const preview=h('div',{class:'xprev white'},image);
  const name=h('input',{type:'text',maxlength:64,placeholder:tr('模板名称'),'aria-label':tr('模板名称')});
  const label=h('p',{class:'note'}),inserted=()=>[...presets,...stored][list.selectedIndex];
  const guard=()=>{
    if(!app.documentCurrent(state)||ed.drag||app.history.pending||ui.editLocked)
      throw Error(tr('文档已变化，请重新打开'));
  };
  const draw=()=>{
    const row=inserted(),isBase=list.selectedIndex<presets.length;
    remove.disabled=isBase;
    label.textContent=isBase?tr('字母是占位文字，插入后可替换为结构。'):tr('模板仅保存在本机。');
    const scene=buildScene(Doc.fromJSON(row.data));
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgDocument(scene.items,scene.bbox,{margin:8}));
  };
  const refresh=(idx=0)=>{
    list.replaceChildren(...[...presets,...stored].map(t=>h('option',{},t.name)));
    list.selectedIndex=Math.max(0,Math.min(list.options.length-1,idx));draw();
  };
  const add=h('button',{class:'btn small',type:'button',disabled:!app.doc.arrows.size,onclick:()=>{
    try{
      guard();error.textContent='';
      const nm=name.value.trim();
      if(!nm)throw Error(tr('请填写模板名称'));
      if([...presets,...stored].some(t=>t.name===nm))throw Error(tr('模板名称已存在。'));
      const selected=ed.hasSelection()&&ed.selectedAtomIds().size;
      const scope=selected?{atoms:ed.selectedAtomIds(),texts:ed.sel.texts,arrows:ed.sel.arrows,graphics:ed.sel.graphics}:null;
      const data=extractRouteTemplate(app.doc,ed.currentScene(),scope);
      save([...stored,{name:nm,data}]);name.value='';refresh(presets.length+stored.length-1);
    }catch(e){error.textContent=e.message;}
  }},tr('保存当前路线'));
  const remove=h('button',{class:'btn small',type:'button',onclick:()=>{
    const idx=list.selectedIndex-presets.length,old=stored[idx];
    if(!old)return;
    try{
      error.textContent='';save(stored.filter((_,i)=>i!==idx));refresh(list.selectedIndex);
      ui.toast(tr('已删除模板“{0}”',old.name),'info',{label:tr('撤销'),run:()=>{
        try{
          const next=stored.slice();next.splice(idx,0,old);
          if(stored.some(t=>t.name===old.name))throw Error(tr('模板名称已存在。'));
          save(next);if(list.isConnected)refresh(idx+presets.length);
        }catch(e){ui.toast(e.message,'err');}
      }},8000);
    }catch(e){error.textContent=e.message;}
  }},tr('删除模板'));
  const body=h('div',{class:'scheme-templates'},h('div',{class:'scheme-choices'},list,preview),label,
    h('div',{class:'scheme-edit'},name,add,remove),
    h('p',{class:'note'},tr('保存选区或整条路线，保留结构、箭头和分栏条件，省略收率、附注、独立文字与实验记录。')),error);
  list.addEventListener('change',draw);
  ui.openModal(title,body,[{label:tr('关闭')},{label:tr('插入'),primary:true,run:()=>{
    try{
      guard();
      app.history.run(()=>app.pasteFragment(inserted().data,ed.viewCenterDoc()));
    }catch(e){error.textContent=e.message;return false;}
  }}],{wide:true});
  refresh();
}
