// Stable, application-defined command IDs only. Never persist a menu label,
// a file name, a formula or a function supplied through the clipboard.
import {tr,shortcut} from './i18n.js';
import {commandIcon,commandIcons} from './command-icons.js';

const key='opendraw.views.v1',recentKey='opendraw.recentActions.v1';
const base=['newDoc','open','save','undo','redo','naming','copy','export','find'];
const presets={
  draw:{bar:base,dock:'float'},
  synthesis:{bar:['save','undo','redo','conditions','route','table','flow','review','mapping','copy','export','find'],dock:'right'},
  analysis:{bar:['save','undo','redo','naming','search','nmr','hrms','orbital','book','props','find'],dock:'right'},
  publish:{bar:['save','undo','redo','style','norm','grid','regions','copy','export','print','find'],dock:'hidden'},
};
const title=mode=>({draw:tr('绘图'),synthesis:tr('合成'),analysis:tr('分析'),publish:tr('出版')})[mode];
const known=new Set(Object.keys(commandIcons));
const read=k=>{try{return JSON.parse(localStorage.getItem(k));}catch{return null;}};
const safeIds=list=>Array.isArray(list)?[...new Set(list.filter(x=>known.has(x)))].slice(0,32):[];
const modes=Object.keys(presets);
const optionKeys=Array.from({length:9},(_,i)=>'Ctrl+Shift+'+(i+1));
for(const prefix of ['','Shift+'])for(const n of [2,3,4,6,7,8,9,10])optionKeys.push(prefix+'F'+n);
function profile(mode,value){
  const fallback=presets[mode];
  const dock=value?.dock,bar=safeIds(value?.bar);
  const last=['float','left','right'].includes(value?.last)?value.last:'float';
  return {bar:bar.length?bar:fallback.bar.slice(),dock:['float','right','left','hidden'].includes(dock)?dock:fallback.dock,last};
}
export function readWorkspace(){
  const data=read(key);
  const mode=modes.includes(data?.mode)?data.mode:'draw';
  const screens=Object.fromEntries(modes.map(m=>[m,profile(m,data?.screens?.[m])]));
  const keys={};
  for(const code of optionKeys){
    const id=data?.keys?.[code];
    if(known.has(id)&&!['copy','find'].includes(id)&&!Object.values(keys).includes(id))keys[code]=id;
  }
  return {mode,screens,keys,wheel:data?.wheel==='zoom'?'zoom':'pan',middle:['pan','fit','sel'].includes(data?.middle)?data.middle:'pan'};
}
export function touchRecent(id){
  if(!known.has(id)||['copy','find'].includes(id))return;
  const ids=safeIds(read(recentKey));
  if(ids[0]===id)return;
  try{localStorage.setItem(recentKey,JSON.stringify([id,...ids.filter(x=>x!==id)].slice(0,8)));}catch{}
}
function mapActions(menus){
  const actions=new Map();
  const walk=items=>{
    for(const it of items){
      if(!it||it.hidden||it==='-')continue;
      if(it.sub){if(!it.disabled)walk(it.sub);continue;}
      if(it.cmd&&known.has(it.cmd)&&it.run&&!actions.has(it.cmd))actions.set(it.cmd,it);
    }
  };
  for(const m of menus)if(!m.hidden)walk(m.items);
  return actions;
}
export function prepareMenus(ui,menus){
  const actions=mapActions(menus),recent=safeIds(read(recentKey));
  const bindings=ui.views?.keys||{};
  for(const [id,it] of actions){
    const fn=it.run;
    it.run=(...args)=>{if(!it.disabled)touchRecent(id);return fn(...args);};
    it.recent=recent.indexOf(id);
    const code=Object.keys(bindings).find(k=>bindings[k]===id);
    if(code){
      it.defaultKey=it.key||'';
      it.key=code;
      it.search=(it.search||'')+' '+it.defaultKey;
    }
  }
  return menus;
}
function invoke(ui,id){
  if(ui.modal||ui.editLocked||ui.ed.drag||ui.app.history.pending||ui.ed.editing||ui.ed.tiltMode)return;
  const item=mapActions(ui.menuDefs()).get(id);
  if(!item||item.disabled){ui.toast(tr('当前无法执行此命令'),'info');return;}
  ui.closePopup();
  return item.run();
}
export function runBinding(ui,e){
  if(!ui.views||e.altKey||e.metaKey||e.getModifierState?.('AltGraph')||e.isComposing||e.keyCode===229)return false;
  const code=!e.ctrlKey&&/^F\d+$/.test(e.key)?(e.shiftKey?'Shift+':'')+e.key:
    e.ctrlKey&&e.shiftKey&&/^Digit[1-9]$/.test(e.code)?'Ctrl+Shift+'+e.code.slice(5):null;
  const id=code&&ui.views.keys[code];
  if(!id||ui.popup||ui.ed.drag||ui.ed.editing||ui.ed.tiltMode)return false;
  e.preventDefault();
  if(!e.repeat)invoke(ui,id);
  return true;
}
export function rememberVisibility(ui,hidden){
  if(!ui.views||ui.embed)return;
  const current=ui.views.screens[ui.views.mode];
  if(hidden===(current.dock==='hidden'))return;
  if(hidden){current.last=current.dock;current.dock='hidden';}
  else current.dock=current.last||'float';
  document.getElementById('app').dataset.dock=hidden?'float':current.dock;
  try{localStorage.setItem(key,JSON.stringify(ui.views));}catch{}
}
export function syncDock(ui,init=false){
  const {mode,screens}=ui.views,side=screens[mode].dock;
  const root=document.getElementById('app');
  root.dataset.dock=side==='hidden'?'float':side;
  if(!init)ui.setInspectorHidden(side==='hidden');
}
function apply(ui,value){
  localStorage.setItem(key,JSON.stringify(value));
  ui.views=value;
  syncDock(ui);
  ui.buildQuickbar();ui.layoutTopbar();ui.updateUndo();ui.refresh();ui.ed.requestRender();
}
export function workspaceItems(ui,h){
  const state=ui.views||readWorkspace();
  return [...modes.map(mode=>({label:title(mode),checked:state.mode===mode,
    run:()=>apply(ui,{...state,mode})})),'-',
    {label:tr('自定义工作区…'),search:'custom shortcuts mouse toolbar commands',run:()=>edit(ui,h)}];
}
export function decorateQuickbar(ui,bar,h,btn){
  const items=ui.qbItems;
  // The compact Office toolbar always keeps its update action.
  if(ui.embed&&!ui.embed.orphaned)return;
  items.forEach((v,i)=>{v.id=base[i];v.el.dataset.command=v.id;});
  const {screens,mode}=ui.views,profile=screens[mode];
  const actions=mapActions(ui.menuDefs());
  const knownItems=new Map(items.map(o=>[o.id,o])),out=[];
  const family=id=>['save','newDoc','open'].includes(id)?0:['undo','redo'].includes(id)?1:
    ['copy','export'].includes(id)?3:id==='find'?4:2;
  bar.replaceChildren();
  let prior;
  for(const id of profile.bar){
    const act=actions.get(id);
    let entry=knownItems.get(id);
    if(!entry){
      if(!act)continue;
      const title=act.label+(act.key?' ('+shortcut(act.key)+')':'');
      const name=commandIcon(id);
      const button=btn(name,title,act.label,()=>invoke(ui,id),6);
      button.dataset.command=id;button.setAttribute('aria-label',act.label);
      entry=items.at(-1);entry.id=id;entry.extra=true;
    }else if(act){
      entry.el.addEventListener('click',()=>touchRecent(id),{capture:true});
      if(act.defaultKey!==undefined)entry.el.title=act.label+' ('+shortcut(act.key)+')';
    }
    if(act?.key){
      const keys=[act.key,act.defaultKey].filter(Boolean).map(k=>k.replace(/^Ctrl\+/,'Control+'));
      entry.el.setAttribute('aria-keyshortcuts',keys.join(' '));
    }
    if(prior!=null&&family(id)!==prior)bar.append(h('span',{class:'sep'}));
    bar.append(entry.el);
    out.push(entry);prior=family(id);
  }
  ui.qbItems=out;
}
export function refreshQuickbar(ui){
  const extra=ui.qbItems?.filter(q=>q.extra)||[];
  if(!extra.length)return;
  const actions=mapActions(ui.menuDefs());
  for(const item of extra){
    const action=actions.get(item.id);
    item.el.disabled=!action||!!action.disabled;
    if(action?.checked!=null)item.el.setAttribute('aria-pressed',String(!!action.checked));
  }
}
function edit(ui,h){
  if(ui.modal||ui.ed.drag)return;
  const draft=JSON.parse(JSON.stringify(ui.views));
  const actions=mapActions(ui.menuDefs());
  const select=(label,values,value,run)=>{
    const s=h('select',{'aria-label':label},values.map(([id,text])=>h('option',{value:id},text)));
    s.value=value;s.onchange=()=>run(s.value);return s;
  };
  const screen=select(tr('工作区'),modes.map(k=>[k,title(k)]),draft.mode,id=>{draft.mode=id;render();});
  const dock=select(tr('属性面板'),[['float',tr('浮动')],['left',tr('左侧停靠')],['right',tr('右侧停靠')],['hidden',tr('隐藏')]],
    draft.screens[draft.mode].dock,k=>{draft.screens[draft.mode].dock=k;});
  const wheel=select(tr('滚轮'),[['pan',tr('平移')],['zoom',tr('缩放')]],draft.wheel,k=>draft.wheel=k);
  const middle=select(tr('中键'),[['pan',tr('平移')],['fit',tr('适合窗口')],['sel',tr('缩放到选区')]],draft.middle,k=>draft.middle=k);
  const ole=ui.copyMainKind()==='ole';
  const copyLabel=ole?tr('复制可编辑对象'):tr('复制图片');
  const builtins={find:'Ctrl+Shift+P',copy:ole?'Ctrl+J':'Ctrl+C'};
  const words=id=>actions.get(id)?.label||({find:tr('查找命令…'),copy:copyLabel})[id]||id;
  const box=h('div',{class:'ws-buttons'}),list=h('div',{class:'ws-list'});
  const alert=h('div',{id:'ws-conflict',role:'alert',class:'warntext'});
  const filter=h('input',{type:'search',placeholder:tr('查找命令'),'aria-label':tr('查找命令'),oninput:renderList});
  const btn=(s,fn)=>h('button',{class:'btn small',type:'button',onclick:fn},s);
  const all=[...new Set([...base,...actions.keys()])].filter(x=>['copy','find'].includes(x)||actions.has(x));
  const restore=btn(tr('恢复默认'),()=>{
    draft.screens[draft.mode]=profile(draft.mode);draft.keys={};draft.wheel=draft.middle='pan';render();
  });
  const field=(key,input)=>h('label',{},key,input);
  const body=h('div',{class:'workspace-edit'},
    h('div',{class:'ws-fields'},field(tr('工作区'),screen),field(tr('属性面板'),dock),
      field(tr('滚轮'),wheel),field(tr('中键'),middle)),
    h('div',{class:'ws-line'},h('strong',{},tr('工具栏')),
      h('span',{id:'ws-order-hint'},tr('拖动或用左右方向键排序，单击移除。')),restore),box,
    h('div',{class:'ws-line'},filter,h('span',{},tr('附加快捷键'))),alert,list);
  const current=()=>draft.screens[draft.mode].bar;
  function showConflict(){
    const field=list.querySelector('[aria-describedby=ws-conflict]');
    if(!field||field!==document.activeElement)return;
    // The list and the small-window dialog scroll independently.
    field.scrollIntoView({block:'nearest'});alert.scrollIntoView({block:'nearest'});
  }
  function reorder(i,j){
    const bar=current();if(j<0||j>=bar.length)return;
    [bar[i],bar[j]]=[bar[j],bar[i]];render();
    box.children[j]?.querySelector('button')?.focus();
  }
  function render(){
    dock.value=draft.screens[draft.mode].dock;
    wheel.value=draft.wheel;middle.value=draft.middle;
    box.replaceChildren(...current().map((id,i)=>{
      const b=h('button',{type:'button',title:words(id),draggable:'true','aria-label':words(id),
        'aria-describedby':'ws-order-hint',
        onkeydown:e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();reorder(i,i+(e.key==='ArrowLeft'?-1:1));}},
        ondragstart:e=>{e.dataTransfer.setData('text/plain',String(i));},
        ondragover:e=>e.preventDefault(),ondrop:e=>{e.preventDefault();const j=e.dataTransfer.getData('text/plain');
          if(/^\d+$/.test(j)&&+j<current().length)reorder(i,+j);},
        onclick:()=>{if(current().length>1){current().splice(i,1);render();}}},words(id).replace(/…$/,'')+'  ×');
      return h('span',{},b);
    }));
    renderList();
  }
  function renderList(){
    alert.textContent='';
    const test=filter.value.trim().toLocaleLowerCase();
    const ids=all.filter(id=>(words(id)+' '+(actions.get(id)?.search||'')+' '+id).toLocaleLowerCase().includes(test));
    list.replaceChildren(...ids.map(id=>{
      const isIn=current().includes(id);
      const c=h('input',{type:'checkbox',checked:isIn,onchange:()=>{
        const bar=current();
        if(c.checked&&bar.length<32)bar.push(id);
        else if(!c.checked&&bar.length>1)bar.splice(bar.indexOf(id),1);
        render();list.querySelector('[data-ws="'+id+'"] input')?.focus({preventScroll:true});
      }});
      const input=actions.get(id);
      const k=Object.keys(draft.keys).find(k=>draft.keys[k]===id);
      const s=input?select(tr('附加快捷键')+' '+words(id),[['',tr('无')],...optionKeys.map(s=>[s,shortcut(s)])],k||'',value=>{
        if(draft.keys[value]&&draft.keys[value]!==id){
          s.value=k||'';
          list.querySelector('[aria-describedby=ws-conflict]')?.removeAttribute('aria-describedby');
          s.setAttribute('aria-describedby',alert.id);
          alert.textContent=tr('{0} 已被“{1}”占用',shortcut(value),words(draft.keys[value]).replace(/…$/,''));
          s.focus({preventScroll:true});showConflict();
          return;
        }
        if(k)delete draft.keys[k];
        if(value)draft.keys[value]=id;
        renderList();
        list.querySelector('[data-ws="'+id+'"] select')?.focus({preventScroll:true});
      }):null;
      return h('div',{'data-ws':id},h('label',{},c,words(id)),
        h('span',{},shortcut(input?.defaultKey??input?.key??builtins[id]??'')),s);
    }),...(ids.length?[]:[h('div',{class:'hint'},tr('没有匹配的命令'))]));
  }
  render();
  const resize=new ResizeObserver(showConflict);
  ui.openModal(tr('自定义工作区'),body,[{label:tr('取消')},{label:tr('应用'),primary:true,run:()=>apply(ui,draft)}],
    {wide:true,onClose:()=>resize.disconnect()});
  resize.observe(body);
}
