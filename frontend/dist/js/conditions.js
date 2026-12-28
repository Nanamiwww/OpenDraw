import { tr } from './i18n.js';
import { conditionLibrary } from './condition-templates.js';
import { conditionKeys, readParts } from './condition-parts.js';
import { conditionSpacing } from './condition-spacing.js';
import {conditionPreview} from './condition-layout.js';
import { savedYield, yieldMessage, readYieldLinks } from './yield-status.js';
export { savedYield } from './yield-status.js';
import { isStepArrow } from './rigid-units.js';
import {sides,rows,withUnit,format} from './condition-format.js';
import {batchArrows,showBatchConditions} from './condition-batch.js';

export function conditionArrow(ui){
  const doc=ui.doc,sel=ui.ed.sel;
  if(sel.arrows.size>1)return null;
  if(sel.arrows.size===1){
    const r=doc.arrows.get(sel.arrows.values().next().value);
    return r&&isStepArrow(r)?r:null;
  }
  const ids=new Set([...sel.texts].map(id=>doc.texts.get(id)?.arrowAnchor?.id).filter(id=>id!=null));
  if(ids.size===1){
    const r=doc.arrows.get(ids.values().next().value);
    return r&&isStepArrow(r)?r:null;
  }
  let result;
  for(const r of doc.arrows.values())if(isStepArrow(r)){
    if(result)return null;
    result=r;
  }
  return result;
}
// Link existing artwork only on an explicit two-object selection. Do not
// turn an automatic name, a compound number or a group into a condition.
export function captionCommands(ui){
  const {app,doc,ed}=ui,sel=ed.sel;
  if(sel.texts.size!==1||sel.arrows.size>1||sel.atoms.size||sel.bonds.size||sel.graphics.size)return [];
  const t=doc.texts.get([...sel.texts][0]);
  if(!t||t.gen||t.panelFor||t.grp||!t.text.trim()||/^[+＋]$/.test(t.text.trim()))return [];
  const selected=[...sel.arrows][0],id=selected??t.arrowAnchor?.id;
  const a=doc.arrows.get(id),locks=doc.editRules?.locks;
  if(!a||!isStepArrow(a)||a.grp||locks?.texts?.includes(t.id)||locks?.arrows?.includes(id))return [];
  const prior=t.arrowAnchor?.id;
  // A record caption can be ordinary text without a panelFor marker.
  // An existing conflict must still be detachable in a reopened document.
  const number=()=>doc.notebook.some(record=>record.caption===t.id);
  if(prior!=null?prior!==id:number())return [];
  const occupied=side=>[...doc.arrowCaptions].some(key=>{
    const link=doc.texts.get(key)?.arrowAnchor;
    return link?.id===id&&link.side===side;
  });
  const perform=side=>{
    if(ui.doc!==doc||ed.drag||app.history.pending||ui.editLocked||ui.modal||
      doc.texts.get(t.id)!==t||doc.arrows.get(id)!==a||sel.texts.size!==1||!sel.texts.has(t.id)||
      (side&&(!sel.arrows.has(id)||occupied(side)||number()))||t.arrowAnchor?.id!==prior)return;
    app.history.run(()=>{
      if(side){
        t.arrowAnchor={id,side};doc.arrowCaptions.add(t.id);
      }else{
        delete t.arrowAnchor;delete t.parts;doc.arrowCaptions.delete(t.id);
        doc.yieldLinks=doc.yieldLinks.filter(r=>r.id!==t.id);
      }
      doc.touchGeometry();
    });
    ed.requestRender();ui.refresh();
  };
  if(prior!=null)return [{label:tr('解除与箭头的关联'),run:()=>perform(null)}];
  return [['above',tr('设为上方条件')],['below',tr('设为下方条件')]].map(([side,label])=>
    ({label,disabled:occupied(side),run:()=>perform(side)}));
}

export function showConditions(ui,h){
  const {app,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  app.commitInput();
  if(ui.modal||app.history.pending)return;
  const batch=batchArrows(ui);
  if(batch)return showBatchConditions(ui,h,batch);
  const doc=ui.doc,arrow=conditionArrow(ui);
  if(!arrow){ui.toast(tr('请先选择一根直反应箭头。'),'info');return;}
  const state=app.documentState();
  const old={},initial={},inputs={},headings=rows();
  let duplicate=false;
  for(const id of doc.arrowCaptions){
    const t=doc.texts.get(id);
    if(t?.arrowAnchor?.id!==arrow.id)continue;
    const k=t.arrowAnchor.side;
    duplicate ||= !!old[k];
    if(!old[k]||(old[k].z||0)<=(t.z||0))old[k]=t;
  }
  if(Object.values(old).some(t=>t.gen)){
    ui.toast(tr('此处含自动名称，请先单独编辑对应文字。'),'info');return;
  }
  const suggestion=savedYield(doc,arrow);
  const existing=readYieldLinks(doc,doc.yieldLinks).find(r=>r.id===old.below?.id);
  const sourceHint=h('div',{class:'note condition-source',role:'status'});
  const follow=h('input',{type:'checkbox',checked:!!existing});
  let linked=existing;
  const makeLink=()=>({id:old.below?.id,step:arrow.id,value:suggestion.value,ids:suggestion.ids});
  const sync=()=>{
    const eligible=suggestion&&withUnit('yield',inputs.below.yield.value)===suggestion.value;
    follow.disabled=!eligible&&!linked;
    follow.checked=!!linked;
    const message=yieldMessage(linked,suggestion);
    sourceHint.classList.toggle('warntext',!!message);
    sourceHint.textContent=message||(linked?tr('已关联计量表。修改收率可解除关联。'):'');
    sourceHint.hidden=!sourceHint.textContent;
  };
  const sections=sides.map(side=>{
    const t=old[side];
    initial[side]=readParts(t)||{note:t?.text||''};
    inputs[side]={};
    const fields=[];
    for(const key of conditionKeys(side)){
      const note=key==='note';
      const [label,placeholder]=note?[tr('附注'),'']:headings[key];
      const value=initial[side][key]||'';
      const id='condition-'+side+'-'+key;
      const control=note?h('textarea',{id,rows:1,maxlength:100000},value):
        h('input',{id,type:'text',autocomplete:'off',maxlength:Math.max(300,value.length),value,placeholder});
      inputs[side][key]=control;
      const pull=key==='yield'&&suggestion?h('button',{class:'btn small condition-use',type:'button',
        onclick:()=>{control.value=suggestion.value;linked=makeLink();refresh();control.focus();control.select();}},
        tr('带入计量表结果')+'  '+suggestion.formula+' '+suggestion.value):null;
      fields.push(h('div',{class:'field'},h('label',{for:id},label),
        pull?h('div',{class:'condition-yield'},control,pull):control));
    }
    return h('fieldset',{},h('legend',{},side==='above'?tr('上方条件'):tr('下方条件')),...fields);
  });
  const preview=h('img',{alt:tr('反应条件'),draggable:'false'});
  const wrap=h('input',{type:'checkbox',checked:true});
  const hint=h('div',{class:'note',role:'status'});
  const err=h('div',{class:'warntext',role:'alert'});
  const spacing=conditionSpacing(ui,h,[arrow]);
  const content=h('div',{class:'conditions-editor'},conditionLibrary(h,{...inputs.above,...inputs.below},()=>refresh()),h('div',{class:'conditions-grid'},...sections),
    h('div',{class:'condition-policy'},h('label',{class:'check'},wrap,tr('按箭头长度在各项之间换行')),spacing.layout),
    (existing||suggestion)&&h('label',{class:'check'},follow,tr('计量表结果变化时提醒我')),
    sourceHint,spacing.controls,
    h('div',{class:'xprev white'},preview),hint,
    duplicate&&h('div',{class:'warntext'},tr('同一侧有多段文字，只修改最上层的一段。')),err);
  const build=()=>{
    const values={};
    for(const side of sides){
      const current=Object.fromEntries(Object.entries(inputs[side]).map(([k,el])=>[k,el.value]));
      const changed=Object.keys(current).some(k=>current[k]!==String(initial[side][k]||'').replace(/\r\n?/g,'\n'));
      if(!changed&&!rewrap)continue;
      const v=format(doc,arrow,side,current,old[side],wrap.checked);
      if(v.text.length>100000)throw Error(tr('文字过长，请缩短后重试。'));
      if(v.text!==(old[side]?.text||'')||JSON.stringify(v.parts)!==JSON.stringify(old[side]?.parts||null))values[side]=v;
    }
    return values;
  };
  const changedLink=()=>!!existing!==!!linked||!!linked&&!!existing&&
    (existing.value!==linked.value||existing.ids.join(',')!==linked.ids.join(','));
  let rewrap=false;
  const entry=values=>({arrow,old,values});
  function draw(){
    sync();
    const ok=content.closest('.dialog')._primary;
    err.textContent='';hint.textContent='';
    try{
      const values=build(),e=entry(values);
      const plan=spacing.prepare([e]),{image,wide}=plan.preview(e);
      preview.src=image;
      const conflict=plan.conflicts?.has(arrow.id);
      hint.classList.toggle('warntext',!!conflict||!!plan.over);
      hint.textContent=Object.entries(values).some(([k,v])=>old[k]&&!v.text)?
        tr('应用后将删除已清空的条件文字。'):conflict?tr('条件文字与结构重叠。'):plan.summary||
        (wide?tr('文字宽于箭头，可缩短文字或使用“整理反应式”。'):
        tr('可直接输入带单位的值，如 30 min。纯数字使用栏内单位。'));
      ok.disabled=!Object.keys(values).length&&!changedLink()&&!plan.changed;
    }catch(e){err.textContent=e.message;preview.removeAttribute('src');ok.disabled=true;}
  }
  wrap.addEventListener('input',()=>{rewrap=true;});
  inputs.below.yield.addEventListener('input',()=>{linked=null;});
  follow.addEventListener('input',()=>{
    linked=follow.checked&&suggestion?makeLink():null;
  });
  const refresh=conditionPreview(ui,content,spacing.layout,draw);
  ui.openModal(tr('反应条件'),content,[
    {label:tr('取消')},
    {label:tr('应用'),primary:true,run:()=>{
      if(!app.documentCurrent(state)||app.history.pending||ui.editLocked||ed.drag){
        err.textContent=tr('图稿已更改，请重新打开反应条件。');return false;
      }
      let values,plan;
      try{values=build();plan=spacing.prepare([entry(values)]);}
      catch(e){err.textContent=e.message;return false;}
      if(!Object.keys(values).length&&!changedLink()&&!plan.changed)return false;
      const changed=app.history.run(()=>{
        const before=new Set(doc.texts.keys());
        plan.commit();
        if(!values.below&&!changedLink())return;
        const t=old.below||[...doc.texts.values()].find(t=>!before.has(t.id)&&t.arrowAnchor?.side==='below');
        doc.yieldLinks=readYieldLinks(doc,doc.yieldLinks).filter(r=>r.id!==t?.id);
        if(linked&&t&&readParts(t)?.yield===linked.value)doc.yieldLinks.push({...linked,id:t.id});
      });
      ed.requestRender();
      if(changed&&plan.box)ed.revealBox(plan.box,36);
      return changed;
    }}
  ]);
  refresh();
}
