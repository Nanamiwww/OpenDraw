import {tr} from './locale-core.js';

// Do not retain yields, notes, structures, document names or links to
// worksheets. A template is saved only by an explicit local action.
const key='opendraw.conditionTemplates.1';
const fields=['reagent','catalyst','solvent','temperature','time'];
const clean=s=>typeof s==='string'&&s.length<=300&&!/[\x00-\x1f\x7f]/.test(s);
function read(){
  const a=JSON.parse(localStorage.getItem(key)||'[]');
  if(!Array.isArray(a)||a.length>100||a.some(x=>!clean(x?.name)||!x.name.trim()||x.name.length>60||
    !Array.isArray(x.fields)||x.fields.length!==5||!x.fields.every(clean)))throw Error();
  return a;
}
export function conditionLibrary(h,inputs,refresh){
  const values=fields.map(k=>inputs[k]);
  const note=h('div',{class:'note',role:'status'},tr('仅在本机保存试剂、催化剂、溶剂、温度和时间。'));
  const query=h('input',{type:'text',autocomplete:'off',maxlength:60,placeholder:tr('模板名称'),'aria-label':tr('模板名称')});
  const select=h('select',{'aria-label':tr('条件模板')});
  const button=(label,onclick)=>h('button',{type:'button',class:'btn small',onclick},label);
  const use=button(tr('套用模板'),()=>{
    const item=items.find(t=>t.name===select.value);
    if(!item)return;
    values.forEach((v,i)=>v.value=item.fields[i]);sync();refresh();panel.open=false;
  });
  let items=[],confirming='';
  function error(){
    note.textContent=tr('无法保存到本机，请检查可用空间。');
  }
  const save=button(tr('保存模板'),()=>{
    const name=query.value.trim(),data=values.map(x=>x.value.trim());
    if(!name){query.focus();return;}
    try{
      const current=read();
      if(current.some(x=>x.name===name)){note.textContent=tr('模板名称已存在。');return;}
      if(!clean(name)||!data.every(clean)||current.length>=100)throw Error();
      current.unshift({name,fields:data});
      localStorage.setItem(key,JSON.stringify(current));
      items=current;query.value='';filter();
      note.textContent=tr('已保存“{0}”',name);
    }catch{error();}
  });
  const del=button(tr('删除模板'),()=>{
    if(!select.value)return;
    if(confirming!==select.value){confirming=select.value;del.textContent=tr('确认删除');return;}
    try{
      const current=read(),name=select.value;
      if(JSON.stringify(current.find(x=>x.name===name))!==JSON.stringify(items.find(x=>x.name===name)))throw Error();
      items=current.filter(x=>x.name!==name);
      localStorage.setItem(key,JSON.stringify(items));filter();
      note.textContent=tr('已删除模板“{0}”',name);
    }catch{error();}
  });
  function sync(){
    confirming='';del.textContent=tr('删除模板');
    use.disabled=del.disabled=!select.value;
    save.disabled=!query.value.trim()||!values.some(v=>v.value.trim());
  }
  function filter(){
    const q=query.value.trim().toLowerCase();
    select.replaceChildren(...items.filter(x=>[x.name,...x.fields].some(s=>s.toLowerCase().includes(q)))
      .map(x=>h('option',{value:x.name},x.name)));
    sync();
  }
  const panel=h('details',{class:'condition-templates'},h('summary',{},tr('条件模板')),
    h('div',{},query,save,h('div',{}),select,use,del),note);
  panel.ontoggle=()=>{
    if(panel.open)try{items=read();filter();}catch{error();}
  };
  panel.addEventListener('input',e=>e.stopPropagation());
  query.oninput=filter;select.onchange=sync;
  // Enter in the template search must not apply the entire reaction dialog.
  // Saving, deleting and loading still require their own deliberate action.
  query.addEventListener('keydown',e=>{
    if(e.key!=='Enter')return;
    e.stopPropagation();
    if(e.isComposing||e.keyCode===229)return;
    e.preventDefault();
    if(select.value)select.focus();
  });
  select.addEventListener('keydown',e=>{if(e.key==='Enter')e.stopPropagation();});
  for(const el of values)el.addEventListener('input',sync);
  filter();return panel;
}
