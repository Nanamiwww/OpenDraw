import {tr} from './locale-core.js';
import {isStepArrow} from './rigid-units.js';
import {readParts} from './condition-parts.js';
import {sides,rows,withUnit,format} from './condition-format.js';
import {conditionSpacing} from './condition-spacing.js';
import {conditionPreview} from './condition-layout.js';
import {conditionLibrary} from './condition-templates.js';

const keys={above:['reagent','catalyst'],below:['solvent','temperature','time']};

// Only explicitly selected straight reaction arrows. A curved arrow in a
// mixed selection must not be silently dropped from a batch edit.
export function batchArrows(ui){
  const ids=ui.ed.sel.arrows;
  if(ids.size<2)return null;
  const arrows=[...ids].map(id=>ui.doc.arrows.get(id));
  return arrows.every(a=>a&&isStepArrow(a))?arrows:null;
}

export function batchSource(doc,arrows){
  const entries=arrows.map(arrow=>({arrow,old:{},fields:{}}));
  const table=new Map(entries.map(e=>[e.arrow.id,e]));
  const numbered=new Set(doc.notebook.map(r=>r.caption));
  for(const id of doc.arrowCaptions){
    const t=doc.texts.get(id),e=table.get(t?.arrowAnchor?.id);
    if(!e)continue;
    const side=t.arrowAnchor.side;
    if(e.old[side]||t.gen||t.panelFor||t.grp||numbered.has(id))
      throw Error(tr('条件文字有重复或关联，请逐步编辑。'));
    e.old[side]=t;
  }
  for(const e of entries)for(const side of sides){
    const t=e.old[side];
    e.fields[side]=readParts(t)||{note:t?.text||''};
  }
  return entries;
}

// Empty input never means delete. Notes, step-specific yields and worksheet
// links are never copied between arrows, even in replace mode.
export function planConditions(doc,entries,inputs,onlyEmpty=true,wrap=true){
  const plans=[];
  for(const e of entries){
    const values={};
    for(const side of sides){
      const f={...e.fields[side]};
      let changed=false;
      for(const k of keys[side]){
        const raw=inputs[k]?.trim();
        if(!raw||onlyEmpty&&f[k])continue;
        if(raw.length>300||/[\r\n]/.test(raw))throw Error(tr('文字过长，请缩短后重试。'));
        const value=withUnit(k,raw);
        if(value!==f[k]){f[k]=value;changed=true;}
      }
      if(!changed)continue;
      const v=format(doc,e.arrow,side,f,e.old[side],wrap);
      if(v.text.length>100000)throw Error(tr('文字过长，请缩短后重试。'));
      values[side]=v;
    }
    if(Object.keys(values).length)plans.push({...e,values});
  }
  return plans;
}

export function showBatchConditions(ui,h,arrows){
  const {app,doc,ed}=ui,state=app.documentState();
  let entries;
  try{entries=batchSource(doc,arrows);}
  catch(e){ui.toast(e.message,'info');return;}
  const title=tr('批量编辑反应条件');
  const labels=rows(),fields={};
  const controls=sides.map(side=>h('fieldset',{},
    h('legend',{},side==='above'?tr('上方条件'):tr('下方条件')),
    keys[side].map(k=>{
      const id='condition-'+side+'-'+k,[name]=labels[k];
      const originals=new Set(entries.map(e=>e.fields[side][k]||''));
      const placeholder=originals.size>1?tr('多个值'):[...originals][0]||'';
      const input=h('input',{type:'text',id,autocomplete:'off',maxlength:300,placeholder});
      fields[k]=input;
      return h('div',{class:'field'},h('label',{for:id},name),input);
    })
  ));
  const empty=h('input',{type:'checkbox',checked:true}),wrap=h('input',{type:'checkbox',checked:true});
  const image=h('img',{alt:title,draggable:'false'});
  const status=h('div',{role:'status',class:'note',style:{marginInlineEnd:'auto'}}),alert=h('div',{class:'warntext',role:'alert'});
  const reuse=h('button',{type:'button',class:'btn small condition-reuse'},tr('沿用本步条件'));
  const caption=h('span',{'aria-live':'polite'});
  const previous=h('button',{type:'button',class:'btn small',title:tr('上一步'),'aria-label':tr('上一步')},'‹');
  const next=h('button',{type:'button',class:'btn small',title:tr('下一步'),'aria-label':tr('下一步')},'›');
  const spacing=conditionSpacing(ui,h,arrows);
  const content=h('div',{class:'conditions-editor batch-conditions'},
    conditionLibrary(h,fields,()=>refresh()),h('div',{class:'conditions-grid'},...controls),
    h('div',{class:'condition-policy'},
      h('label',{class:'check'},empty,tr('只填空白项')),
      h('label',{class:'check'},wrap,tr('按箭头长度在各项之间换行')),spacing.layout),
    h('div',{class:'note'},tr('留空保留原值。各步收率和附注不变。')),spacing.controls,
    h('div',{class:'xprev white'},image),
    h('div',{class:'condition-policy'},status,reuse,h('div',{class:'condition-pages'},previous,caption,next)),alert);
  const current=()=>app.documentCurrent(state)&&!app.history.pending&&!ed.drag&&!ui.editLocked;
  function build(){
    if(!current())throw Error(tr('图稿已更改，请重新打开反应条件。'));
    const data=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));
    return planConditions(doc,entries,data,empty.checked,wrap.checked);
  }
  let index=0,pages=entries,paged=false,layout,updated;
  // Use only the five shared fields. Never copy notes, yields or worksheet
  // references, store a template, or overwrite an in-progress batch entry.
  function fromPage(){
    if(layout.box||Object.values(fields).some(input=>input.value))return null;
    const source=entries[index].fields,values={};
    for(const side of sides)for(const k of keys[side]){
      const v=source[side][k];
      if(v?.length>300)return null;
      if(v)values[k]=v;
    }
    return Object.keys(values).length?values:null;
  }
  reuse.addEventListener('click',()=>{
    if(!current())return;
    const values=fromPage();
    if(!values)return;
    for(const [k,v] of Object.entries(values))fields[k].value=v;
    paged=false;
    fields[Object.keys(values)[0]].dispatchEvent(new Event('input',{bubbles:true}));
  });
  function turn(i){
    index=Math.max(0,Math.min(pages.length-1,i));
    const conflict=layout.conflicts?.has(pages[index].arrow.id);
    status.classList.toggle('warntext',!!conflict);
    status.textContent=conflict?tr('条件文字与结构重叠。'):updated;
    image.src=layout.preview(pages[index]).image;
    reuse.hidden=!fromPage();
    previous.hidden=next.hidden=!!layout.box;
    caption.textContent=layout.summary||(index+1)+' / '+pages.length;
    caption.classList.toggle('warntext',!!layout.over);
    previous.disabled=!index;next.disabled=index===pages.length-1;
  }
  function draw(){
    const ok=owner.dlg._primary;
    ok.disabled=true;alert.textContent='';
    try{
      const plans=build(),byId=new Map(plans.map(p=>[p.arrow.id,p]));
      layout=spacing.prepare(plans);
      pages=entries.map(e=>byId.get(e.arrow.id)||e);
      const conflict=layout.conflicts?.size>0;
      const count=layout.changed?arrows.length:plans.length;
      updated=count||Object.values(fields).some(v=>v.value.trim())?tr('将更新 {0} 个箭头',count):'';
      // First obstructed step, otherwise first change, until manual paging.
      const clash=e=>layout.conflicts?.has(e.arrow.id);
      const target=!paged&&((conflict&&pages.find(e=>e.values&&clash(e)))||pages.find(e=>e.values)||(conflict&&pages.find(clash)));
      turn(target?pages.indexOf(target):index);
      ok.disabled=!plans.length&&!layout.changed;
    }catch(e){
      status.textContent='';alert.textContent=e.message;image.removeAttribute('src');
      reuse.hidden=true;previous.disabled=next.disabled=true;
    }
  }
  previous.addEventListener('click',()=>{paged=true;turn(index-1);});
  next.addEventListener('click',()=>{paged=true;turn(index+1);});
  const refresh=conditionPreview(ui,content,spacing.layout,draw);
  ui.openModal(title,content,[
    {label:tr('取消')},{label:tr('应用'),primary:true,run:()=>{
      try{
        const plans=build();
        const result=spacing.prepare(plans);
        if(!plans.length&&!result.changed)return false;
        const changed=app.history.run(result.commit);
        ed.requestRender();
        if(changed&&result.box)ed.revealBox(result.box,36);
        return changed;
      }catch(e){alert.textContent=e.message;return false;}
    }}
  ]);
  const owner=ui.modal;
  refresh();
}
