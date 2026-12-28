import {tr} from './i18n.js';
import {wedgeNote} from './stereo-export.js';
import {listReactions,getReaction,saveReactions,deleteReaction,reactionExt,reactionDrafts,insertReaction,
  reusableReaction,reactionEquation,checkedReaction,reactionFields,reactionLimit} from './reaction-catalog.js';
import {librarySearch} from './reaction-query.js';
import {reactionBackup,readReactionFile} from './reaction-backup.js';
import {similarity} from './display-precision.js';
import {catalog,saveEntries,listLibrary} from './library-data.js';
import {buildScene} from './render.js';
import {itemsToSvg} from './svgout.js';
import {svg} from './research-ui.js';
import {displayFormula} from './stoichiometry.js';

export function showReactionLibrary(ui,h,smiles=''){
  const {app,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  app.commitInput();
  if(app.history.pending)return;
  const doc=app.doc,state=app.documentState(),ids=ed.selectedAtomIds(),arrows=new Set(ed.sel.arrows);
  const current=()=>ui.modal===owner&&app.documentCurrent(state)&&!app.history.pending;
  const button=(name,run,primary=false)=>h('button',{class:'btn small'+(primary?' primary':''),type:'button',onclick:run},name);
  const option=(name,list)=>h('select',{'aria-label':name},list.map(([value,text])=>h('option',{value},text)));
  let saved=[],compounds=[],drafts=null,found=[],selection=new Set(),active=null,modified=false,confirm='',
    job=0,cancel,reading=false,fetching=false;
  const status=h('span',{class:'note',role:'status'}),err=h('div',{class:'warntext',role:'alert'});
  const report=s=>{err.textContent=s||'';};
  function busy(val){
    reading=val;panel.inert=val;primary.disabled=val||!active||!!drafts||modified||fetching;
  }
  const guard=(fn,commit=false)=>async()=>{
    if(!current()||reading||owner.busy||owner.continueDraft)return;
    report('');busy(true);
    // Do not offer to discard an edit while its requested write is
    // already in flight. Draft-only checks and file reads stay dismissible.
    if(commit){
      owner.busy=true;close.disabled=true;owner.dlg.setAttribute('aria-busy','true');
    }
    try{await fn();}
    catch(e){if(current())report(e.message||tr('操作失败'));}
    finally{
      if(commit){
        owner.busy=false;close.disabled=false;owner.dlg.removeAttribute('aria-busy');
      }
      if(current())busy(false);
    }
  };
  const mode=option(tr('检索方式'),[['text',tr('文字')],['exact',tr('相同结构')],['pattern','SMARTS'],['similar',tr('相似结构')]]);
  const role=option(tr('角色'),[['all',tr('全部角色')],['in',tr('反应物')],['agent',tr('试剂')],['out',tr('产物')]]);
  const query=h('input',{type:'search',maxlength:512,'aria-label':tr('搜索反应'),value:smiles,autocomplete:'off'});
  if(smiles)mode.value='exact';
  const keep=h('input',{type:'checkbox'});
  const files=h('input',{type:'file',hidden:true,multiple:true,accept:'.rxn,.rsmi,.smi,.smiles,.chemdoc,.zip,.json'});
  const results=h('div',{class:'rl-hits'}),preview=h('div',{class:'rl-preview'}),details=h('div',{class:'rl-form'});
  const note=h('div',{class:'note rl-note'}),editor=h('div',{class:'rl-side'},preview,details,note);
  const ask=check=>{if(check){report(tr('请先保存或取消修改。'));return true;}return false;};
  const use=button(tr('使用选区'),guard(async()=>{
    if(ask(modified))return;
    const item=await catalog('',doc,ids,current);
    if(!current())return;
    if(item.rows.length!==1||item.skipped||item.rows[0].smiles.length>512)throw Error(tr('请选择一个完整、可识别的结构。'));
    if(mode.value==='text')mode.value='exact';
    query.value=item.rows[0].smiles;search();
  }));
  use.disabled=!ids.size;
  const find=button(tr('搜索'),()=>search(),true);
  const filters=h('div',{class:'rl-tools'},mode,role,query,use,find);
  const collect=button(arrows.size?tr('加入选中步骤'):tr('加入画布反应'),guard(()=>stage()));
  collect.disabled=!doc.arrows.size;
  const upload=button(tr('导入文件…'),()=>{if(!ask(modified))files.click();});
  const backup=button(tr('导出结果…'),guard(async()=>{
    if(ask(modified)||drafts)return;
    const bytes=await reactionBackup(found.map(p=>p.meta),getReaction,current);
    if(!current())return;
    const path=await app.queueFileSave({title:tr('导出 ZIP'),data:bytes,defaultName:'OpenDraw-Reactions.zip',
      filters:[{DisplayName:'ZIP',Pattern:'*.zip'}],protectOwner:true});
    if(path&&current())ui.toast(tr('已导出')+' ZIP');
  }));
  const sources=h('div',{class:'rl-tools'},collect,upload,files,backup,h('label',{},keep,tr('带入箭头条件')));
  const reject=button(tr('取消本批加入'),()=>{
    if(!current()||reading||!drafts||ask(modified))return;
    // Never release the batch before its editor can actually be dismissed.
    ++job;clear();drafts=null;selection.clear();search();
  });
  const accept=button(tr('加入反应库'),guard(async()=>{
    if(ask(modified)||!drafts)return;
    const origin=drafts,batch=origin.filter(d=>selection.has(d.meta.id));
    const owns=()=>current()&&origin===drafts;
    const added=await saveReactions(batch,null,owns);
    if(!owns())return;
    drafts=null;selection.clear();
    clearQuery();await reload();
    ui.toast(tr('新增 {0} 条，重复 {1} 条，跳过 {2} 条。',added,batch.length-added,0));
  },true),true);
  const stageBar=h('div',{class:'rl-tools',hidden:true},reject,accept);
  const panel=h('div',{class:'reaction-library'},sources,filters,stageBar,
    h('div',{class:'rl-count'},status,err),h('div',{class:'rl-grid'},results,editor));
  const done=ui.openModal(tr('本机反应库'),panel,[{label:tr('关闭'),cancel:true},{label:tr('插入反应'),primary:true,run:()=>{
    if(!current()||!active||drafts||modified||reading||fetching)return false;
    const d=reusableReaction(active);
    app.history.run(()=>insertReaction(app,d));
    ed.requestRender();ui.refresh();
  }}],{wide:true,dismiss:false,draftChanged:()=>modified||!!drafts,onClose:()=>{job++;cancel?.();}});
  const owner=ui.modal,primary=owner.dlg._primary;
  const close=owner.dlg.querySelector(':scope > .dfoot > button');
  primary.disabled=true;
  function clearQuery(){query.value='';mode.value='text';role.value='all';}
  function check(){
    const disabled=!!drafts;
    sources.hidden=filters.hidden=disabled;stageBar.hidden=!disabled;
    if(drafts){
      accept.disabled=!selection.size||modified;
      status.textContent=tr('已选 {0} 个反应',selection.size);
    }
    primary.hidden=disabled;
    primary.disabled=reading||disabled||!active||modified||fetching;
    backup.disabled=!found.length||modified;
    for(const c of [mode,role,query,collect,upload,find,use])
      c.disabled=modified||c===use&&!ids.size||c===collect&&!doc.arrows.size;
  }
  function clear(){
    active=null;modified=false;confirm='';fetching=false;preview.replaceChildren();details.replaceChildren();
    note.textContent='';check();
  }
  function sketch(item){
    const d=reusableReaction(item),sc=buildScene(d),b=sc.bbox;
    const image=svg('svg',{viewBox:[b.x1-6,b.y1-6,b.x2-b.x1+12,b.y2-b.y1+12].join(' '),role:'img',
      'aria-label':reactionEquation(item.meta,true)});
    image.innerHTML=itemsToSvg(sc.items);
    preview.replaceChildren(image);
    return d;
  }
  function form(item,source){
    const {meta}=item;
    // A form may outlive an async validation. Its write destination is
    // fixed when opened, never inferred from a subsequent null draft list.
    const origin=drafts,token=job;
    const owns=()=>current()&&token===job&&item===active&&drafts===origin;
    const inputs={};
    const names={title:tr('名称'),yieldText:tr('收率')+' (%)',above:tr('上方条件'),below:tr('下方条件')};
    const labels=Object.entries(names).map(([key,label])=>{
      const long=key==='above'||key==='below';
      const c=h(long?'textarea':'input',{'data-field':key,maxlength:long?1000:key==='title'?120:16,
        ...(long?{rows:2}:{type:'text'})});
      inputs[key]=c;c.value=meta[key];
      c.oninput=()=>{
        modified=Object.keys(inputs).some(k=>inputs[k].value!==meta[k]);
        save.disabled=undo.disabled=!modified;remove.disabled=modified;confirm='';
        toLibrary.disabled=modified||meta.items.some(r=>r.unreadableWedge);
        remove.textContent=tr('移除');check();
      };
      return h('label',{},label,c);
    });
    const save=button(tr('保存修改'),guard(async()=>{
      if(!modified||!owns())return;
      const fields=reactionFields({...meta,...Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]))});
      const updated=await checkedReaction(item,{fields});
      if(!owns())return;
      if(origin){
        const i=origin.indexOf(source);
        if(i<0||origin.some((v,j)=>i!==j&&v.meta.id===updated.meta.id))throw Error(tr('库中已存在相同记录。'));
        const prev=selection.delete(meta.id);
        origin[i]={...source,...updated};
        if(prev)selection.add(updated.meta.id);
        modified=false;showResults(origin,updated.meta.id);
      }else{
        await saveReactions([updated],meta.id,owns);
        if(!owns())return;
        modified=false;clearQuery();await reload(updated.meta.id);
      }
    },!origin),true);
    const undo=button(tr('放弃本条修改'),()=>{if(owns()&&!reading){modified=false;inspect(source);}});
    const remove=button(tr('移除'),guard(async()=>{
      if(modified||drafts||item!==active)return;
      if(confirm!==meta.id){confirm=meta.id;remove.textContent=tr('确认移除');return;}
      await deleteReaction(meta.id);if(current())await reload();
    },true));
    const toLibrary=button(tr('组分加入化合物库'),guard(async()=>{
      if(modified||drafts||item!==active)return;
      const d=reusableReaction(item);
      const {rows,skipped}=await catalog('OpenDraw',d,null,current);
      if(skipped)throw Error(tr('无法核对反应、组分或映射。'));
      if(!current())return;
      const missing=rows.filter(r=>!compounds.some(c=>c.smiles===r.smiles));
      const n=missing.length?await saveEntries(missing):0;
      compounds=await listLibrary();
      if(current()){
        await inspect(source);
        ui.toast(tr('新增 {0} 条，重复 {1} 条，跳过 {2} 条。',n,rows.length-n,0));
      }
    },true));
    save.disabled=undo.disabled=true;
    const namesByKey=new Map(compounds.map(c=>[c.smiles,c.name||displayFormula(c.formula)]));
    const labelsByRole={in:tr('反应物'),out:tr('产物'),agent:tr('试剂')};
    const chips=h('div',{class:'rl-parts'},...meta.items.map(v=>h('span',{
      class:namesByKey.has(v.smiles)?'rl-linked':null,title:labelsByRole[v.role]+'  '+v.smiles},
      labelsByRole[v.role]+' '+(namesByKey.get(v.smiles)||displayFormula(v.formula)))));
    details.replaceChildren(h('div',{class:'rl-pair'},labels[0],labels[1]),h('div',{class:'rl-pair'},labels[2],labels[3]),
      chips,h('div',{class:'rl-tools'},save,undo,...(drafts?[]:[toLibrary,remove])));
    if(meta.items.some(r=>r.unreadableWedge)){
      note.textContent=wedgeNote();
      toLibrary.disabled=true;
    }else if(source.guessed)note.textContent=tr('按图中位置推断');
  }
  async function inspect(source){
    if(ask(modified))return;
    const token=++job;
    clear();report('');
    for(const el of results.querySelectorAll('.rl-card'))el.setAttribute('aria-pressed',String(el.dataset.id===source.meta.id));
    fetching=true;check();
    try{
      const item=drafts?source:await getReaction(source.meta.id);
      if(!current()||token!==job)return;
      sketch(item);form(item,source);active=item;
    }catch(e){if(current()&&token===job)report(e.message);}
    finally{if(current()&&token===job){fetching=false;check();}}
  }
  function showResults(list,id=null){
    found=list;clear();results.replaceChildren();
    for(const row of list){
      const {meta,score}=row;
      const cb=drafts?h('input',{type:'checkbox',checked:selection.has(meta.id),'aria-label':reactionEquation(meta,true)}):null;
      if(cb)cb.onchange=()=>{if(cb.checked)selection.add(meta.id);else selection.delete(meta.id);check();};
      const markers=[score==null?'':similarity(score),meta.yieldText?meta.yieldText+'%':'',meta.items.some(p=>p.mapped)?tr('已映射'):''];
      const chip=h('button',{type:'button',class:'rl-card','data-id':meta.id,onclick:()=>inspect(row)},
        meta.title?h('strong',{},meta.title):null,h('span',{},reactionEquation(meta,true)),
        markers.some(Boolean)?h('small',{},markers.filter(Boolean).join('    ')):null);
      results.append(h('div',{class:'rl-row'},cb,chip));
    }
    status.textContent=tr('匹配 {0} 条，库中共 {1} 条。',list.length,saved.length);
    if(list.length)inspect(list.find(r=>r.meta.id===id)||list[0]);
    else note.textContent=saved.length?tr('没有匹配结果'):tr('从当前画布或反应文件添加反应。');
    check();
  }
  function search(id=null){
    if(ask(modified))return;
    cancel?.();clear();report('');results.replaceChildren();found=[];const token=++job;
    query.placeholder=mode.value==='text'?tr('名称、反应条件、分子式或 SMILES'):mode.value==='pattern'?'SMARTS':'SMILES';
    status.textContent=tr('正在检索…');check();
    cancel=librarySearch(saved,role.value,mode.value,query.value,list=>{
      if(current()&&job===token)showResults(list,id);
    },message=>{if(current()&&job===token){status.textContent='';report(message);}});
  }
  async function reload(id=null){
    [saved,compounds]=await Promise.all([listReactions(),listLibrary()]);
    saved.sort((a,b)=>(a.title||reactionEquation(a)).localeCompare(b.title||reactionEquation(b))||a.id.localeCompare(b.id));
    if(current())search(id);
  }
  async function stage(input){
    if(ask(modified))return;
    const config={conditions:keep.checked,alive:current};
    const incoming=[];
    if(input){
      if(input.length>reactionLimit||input.reduce((n,f)=>n+f.size,0)>32*1024*1024)throw Error(tr('文件过大，请分批添加。'));
      for(const f of input){
        if(!reactionExt.test(f.name))throw Error(tr('文件过大或格式不支持。'));
        if(!current())return;
        incoming.push(...await readReactionFile(f,config));
        if(incoming.length>reactionLimit)throw Error(tr('请选择 1 至 128 个反应。'));
      }
    }else incoming.push(...await reactionDrafts(doc,{...config,ids:arrows}));
    if(!current())return;
    if(incoming.some(r=>r.error))throw Error(incoming.find(r=>r.error).error);
    const unique=new Map(incoming.filter(r=>r.meta).map(v=>[v.meta.id,v]));
    if(!unique.size)throw Error(tr('请选择一根反应箭头。'));
    drafts=[...unique.values()];selection=new Set(unique.keys());
    cancel?.();showResults(drafts);
  }
  files.onchange=()=>{const batch=[...files.files];files.value='';if(batch.length)guard(()=>stage(batch))();};
  query.oninput=()=>{
    if(mode.value==='text'||!query.value)search();
    else {cancel?.();job++;clear();found=[];results.replaceChildren();check();status.textContent='';report('');}
  };
  query.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();e.stopPropagation();search();}};
  mode.onchange=role.onchange=()=>search();
  guard(()=>reload())();
  return done;
}
