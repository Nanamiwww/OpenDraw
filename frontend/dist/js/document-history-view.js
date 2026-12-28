import { tr } from './i18n.js';
import {showDifference} from './structure-difference-view.js';
import { nativeText } from './native-file.js';
import { Doc } from './model.js';
import { recoveryTime } from './recovery.js';
import { listSnapshots,addSnapshot,snapshotDoc,removeSnapshot,historyGroup } from './document-history.js';
import { buildScene } from './render.js';
import { svgDocument } from './svgout.js';

export function showHistory(ui,h){
  const {app,ed}=ui;
  if(ui.modal||ed.drag||ui.editLocked||app.embedLive())return;
  app.commitInput();
  const state=app.documentState(),session=app.recSession,path=app.filePath,name=app.fileName;
  let group,rows=[],sequence=0,ready=null,deleteId=null;
  const auto=h('input',{type:'checkbox',checked:app.settings.localHistory===true});
  const scope=h('input',{type:'checkbox',checked:true});
  const title=tr('本机历史记录');
  const list=h('select',{size:7,'aria-label':title,class:'snapshot-list'});
  const image=h('img',{alt:tr('预览'),draggable:'false'});
  const meta=h('div',{class:'note snapshot-meta',role:'status'});
  const note=h('input',{type:'text',maxlength:64,placeholder:tr('快照名称（可选）'),'aria-label':tr('快照名称（可选）')});
  const error=h('div',{class:'warntext',role:'alert'});
  const alive=()=>ui.modal===owner&&app.documentCurrent(state)&&!app.history.pending;
  const choose=async()=>{
    const serial=++sequence,id=list.value;
    ready=null;deleteId=null;error.textContent='';image.hidden=true;image.removeAttribute('src');
    open.disabled=compare.disabled=true;remove.disabled=!id;remove.textContent=tr('删除');
    meta.textContent=id?tr('正在读取…'):tr('没有可用的快照。');
    if(!id)return;
    try{
      const doc=await snapshotDoc(id);
      if(serial!==sequence||!alive())return;
      const scene=buildScene(doc);
      if(scene.bbox){
        image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgDocument(scene.items,scene.bbox,{margin:6}));image.hidden=false;
      }
      const row=rows.find(r=>r.id===id);
      meta.textContent=row.name+' · '+new Date(row.time).toLocaleString()+' · '+tr('{0} 个原子',doc.atoms.size)+' · '+Math.ceil(row.bytes/1024)+' KB';
      ready={id,doc,name:row.name,shared:row.group===group};open.disabled=false;
      compare.disabled=!doc.atoms.size||!app.doc.atoms.size;
    }catch(e){if(serial===sequence&&alive()){error.textContent=e.message;meta.textContent='';}}
  };
  const render=async(preferred)=>{
    try{
      const serial=++sequence;
      const [all,current]=await Promise.all([listSnapshots(),historyGroup(path,session)]);
      if(!alive()||serial!==sequence)return;
      rows=all;group=current;
      const shown=rows.filter(r=>!scope.checked||r.group===group);
      list.replaceChildren(...shown.map(r=>h('option',{value:r.id},[recoveryTime(r.time),
        r.label||(r.auto?tr('保存时'):tr('手动快照')),!scope.checked?r.name:''].filter(Boolean).join(' · '))));
      if(preferred&&shown.some(r=>r.id===preferred))list.value=preferred;
      else if(shown.length)list.selectedIndex=0;
      await choose();
    }catch(e){if(alive())error.textContent=e.message;}
  };
  const add=h('button',{type:'button',class:'btn small',disabled:app.doc.isEmpty(),onclick:async()=>{
    if(!alive())return;
    add.disabled=true;
    try{
      const result=await addSnapshot({path,session,name,json:nativeText(app.doc,Doc.fromJSON),label:note.value});
      if(alive()){note.value='';await render(result?.id);}
    }catch(e){if(alive())error.textContent=e.message;}
    finally{add.disabled=false;}
  }},tr('保存快照'));
  const remove=h('button',{type:'button',class:'btn small',disabled:true,onclick:async()=>{
    if(!alive()||!list.value)return;
    if(deleteId!==list.value){deleteId=list.value;remove.textContent=tr('确认删除');return;}
    remove.disabled=true;
    try{await removeSnapshot(deleteId);if(alive())await render();}
    catch(e){if(alive()){error.textContent=e.message;remove.disabled=false;}}
  }},tr('删除'));
  const compare=h('button',{type:'button',class:'btn small',disabled:true,onclick:()=>{
    if(!alive()||!ready||ready.id!==list.value||compare.disabled)return;
    ui.closeModal();owner.resolve();showDifference(ui,h,ready);
  }},tr('与当前版本比较')+'…');
  const body=h('div',{class:'history-pane'},
    h('label',{class:'check'},auto,tr('每次保存后在本机保留最近 10 份自动快照')),
    h('p',{class:'note'},tr('快照包含实验档案，仅存于当前设备。手动快照保留到删除为止。')),
    h('div',{class:'scheme-edit'},note,add),
    h('label',{class:'check'},scope,tr('只看当前文档')),
    h('div',{class:'scheme-choices'},list,h('div',{class:'xprev white'},image)),
    h('div',{class:'snapshot-footer'},meta,compare,remove),error);
  auto.addEventListener('input',()=>{
    app.settings.localHistory=auto.checked;app.saveSettings();
  });
  scope.addEventListener('input',()=>render());
  list.addEventListener('change',choose);
  ui.openModal(title,body,[{label:tr('关闭')},{label:tr('作为副本打开'),primary:true,run:()=>{
    if(!alive()||!ready||ready.id!==list.value)return false;
    if(app.tabs.items.length>=32&&!app.tabs.reusableBlank()){
      error.textContent=tr('最多同时打开 32 个文件，其余文件尚未打开');return false;
    }
    const {doc,name}=ready;
    ui.closeModal();owner.resolve();
    if(app.tabs.create({doc,name:(name||tr('未命名'))+' - '+tr('副本')})){
      app.setDirty(true);app.updateTitle();app.writeAutosave();
    }
  }}],{wide:true});
  const owner=ui.modal,open=owner.dlg._primary;
  open.disabled=true;image.hidden=true;
  render();
}
