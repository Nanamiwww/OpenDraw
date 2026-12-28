import {numberValue} from './numeric-field.js';
import {tr} from './locale-core.js';
import {makeSvg} from './exporter.js';
import {exchangeBranches,resizeArm,terminalArm,transformAtom} from './fine-edit.js';
import {joinCommand} from './join-view.js';
import {lockChanged} from './edit-rules.js';

function change(ui,h,kind,title){
  const {app,doc,ed}=ui;
  if(app.history.pending||ed.drag||ui.modal)return;
  const state=app.documentState(),keys=[...ed.sel.bonds],[id]=ed.selectedAtomIds();
  const controls=h('div',{class:'fine-row'}),preview=h('div',{class:'fine-preview'});
  const status=h('div',{class:'fine-note',role:'status'});
  let run,comment='',focus;
  if(kind==='swap'){
    const [a,b]=keys.map(i=>doc.bonds.get(i));
    if(!a||!b)return;
    if(![a.a,a.b].some(i=>i===b.a||i===b.b))comment=tr('交换后，两个取代基的连接位置将改变。');
    run=d=>exchangeBranches(d,keys);
  }else if(kind==='chain'){
    let current;
    try{current=terminalArm(doc,id).ids.length;}catch(e){return ui.toast(e.message,'info');}
    focus=h('input',{type:'number',integerOnly:true,step:1,value:current,min:1,max:200,oninput:update});
    controls.append(h('label',{},tr('侧链碳数'),focus));
    run=d=>resizeArm(d,id,numberValue(focus));
  }else{
    const mode=h('select',{'aria-label':title,onchange:()=>{angle.hidden=mode.value!=='rotate';update();}},
      h('option',{value:'rotate'},tr('顺时针旋转')),h('option',{value:'h'},tr('水平翻转')),h('option',{value:'v'},tr('垂直翻转')));
    focus=h('input',{type:'number',min:-360,max:360,step:'any',value:30,oninput:update});
    const angle=h('label',{},focus,'°');
    focus.setAttribute('aria-label',tr('旋转 (°)'));
    controls.append(mode,angle);
    run=d=>transformAtom(d,id,mode.value,numberValue(focus));
  }
  ui.openModal(title,h('div',{class:'fine-edit'},controls,preview,status),[
    {label:tr('取消')},{label:tr('应用'),primary:true,run:()=>{
      if(!app.documentCurrent(state)||ed.drag||app.history.pending)throw Error(tr('文档已变化，请重新打开'));
      if(owner.dlg._primary.disabled)return false;
      let ids;
      const ok=app.history.run(()=>{ids=run(doc);});
      if(ok&&kind==='chain'){
        ed.clearSelection(false);
        for(const i of ids)ed.sel.atoms.add(i);
        for(const b of doc.bondsWithin(new Set(ids)))ed.sel.bonds.add(b.id);
        ed.selectionChanged();
      }
      ed.requestRender();ui.refresh();
    }}
  ]);
  const owner=ui.modal;
  function update(){
    if(ui.modal!==owner)return;
    owner.dlg._primary.disabled=true;
    preview.replaceChildren();
    try{
      const d=doc.clone(),ids=run(d),atoms=new Set(ids);
      const before=JSON.parse(JSON.stringify(doc.toJSON()));
      if(lockChanged(d,before,doc.editRules?.locks)||lockChanged(d,before,app.history.hidden))
        throw Error(tr('选区包含锁定或隐藏的对象。'));
      if(doc.editRules?.pins?.some(i=>{
        const p=doc.atoms.get(i),q=d.atoms.get(i);
        return p&&(!q||Math.hypot(p.x-q.x,p.y-q.y)>1e-7);
      }))throw Error(tr('锁定位置冲突，请调整间距或解除锁定。'));
      const only={atoms,bonds:new Set(d.bondsWithin(atoms).map(b=>b.id)),arrows:new Set(),texts:new Set(),graphics:new Set()};
      const svg=makeSvg(d,only,{mono:!doc.settings.atomColors});
      if(!svg)throw Error(tr('请选择一个完整结构。'));
      preview.append(h('img',{alt:'',src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}));
      status.textContent=comment;
      owner.dlg._primary.disabled=false;
    }catch(e){status.textContent=e.message;}
  }
  update();
  if(focus){focus.focus();focus.select();}
}
export function fineCommands(ui,h){
  const {ed}=ui,one=ed.selectedAtomIds().size===1,two=ed.sel.bonds.size===2;
  const item=(kind,title,disabled)=>({label:title,disabled,run:()=>change(ui,h,kind,title.replace(/…$/,''))});
  return [joinCommand(ui,h),item('turn',tr('绕原子变换…'),!one),item('swap',tr('交换取代基…'),!two),item('chain',tr('调整碳链…'),!one)];
}
