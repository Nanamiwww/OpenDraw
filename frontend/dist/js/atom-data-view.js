import {atomDataError,MAX_DATA_GROUPS,MAX_DATA_MEMBERS} from './atom-data.js';
import {tr} from './locale-core.js';
import {icon} from './icons.js';

// The data tab is available for a whole molecule. The atom inspector
// gives a partial selection the same editor, without expanding its scope.
export function atomDataPanel(ui,h,parent,ids,mutate){
  if(ui.app.embed||!ids.length)return;
  const doc=ui.doc,sel=new Set(ids);
  const rows=doc.dataGroups.filter(g=>g.atoms.some(i=>sel.has(i)));
  const title=tr('原子数据');
  const header=h('summary',{},h('span',{class:'sec-chev',html:icon('chevron')}),h('span',{class:'sec-title'},title),
    ...(rows.length?[h('span',{class:'sec-sum'},String(rows.length))]:[]));
  const box=h('details',{class:'sec atom-dat',open:rows.length>0||null},header);
  const button=(label,click,cls='')=>{
    const b=h('button',{type:'button',class:'btn small '+cls},label);
    b.addEventListener('mousedown',e=>e.preventDefault());
    b.addEventListener('click',click);
    return b;
  };
  function locate(g){
    if(ui.doc!==doc||!doc.dataGroups.includes(g))return;
    const ed=ui.ed;
    if(ed.tool.kind!=='select')ed.setTool(ui.app.selectTool());
    ed.clearSelection(false);
    for(const id of g.atoms)ed.sel.atoms.add(id);
    ed.selectionChanged();
    ed.revealBox(doc.atomBox(g.atoms),60);
  }
  function edit(g){
    const chosen=g?g.atoms:ids;
    const key=h('input',{id:'dat-key',type:'text',value:g?.name||'',autocomplete:'off'});
    const value=h('input',{id:'dat-val',type:'text',value:g?.value||'',autocomplete:'off'});
    const error=h('p',{class:'warntext',hidden:true,role:'alert'});
    const field=(label,input)=>h('div',{class:'field'},h('label',{for:input.id},label),input);
    const form=h('div',{class:'atom-dat-editor'},
      field(tr('字段名'),key),field(tr('字段值'),value),
      h('div',{class:'note'},tr('{0} 个原子',chosen.length)),error);
    const state=ui.app.documentState();
    function apply(remove=false){
      if(!ui.app.documentCurrent(state)||ui.editLocked||doc!==ui.doc||
         (g&&!doc.dataGroups.includes(g))||chosen.some(i=>!doc.atoms.has(i)))return;
      const name=key.value.trim(),v=value.value.trimEnd();
      if(!remove){
        const reason=atomDataError(name,v);
        if(reason){
          error.hidden=false;error.textContent=reason;
          (atomDataError(name,'a')?key:value).focus();
          return false;
        }
        if(g&&name===g.name&&v===g.value)return;
      }
      mutate(()=>{
        if(remove)doc.dataGroups.splice(doc.dataGroups.indexOf(g),1);
        else if(g)Object.assign(g,{name,value:v});
        else doc.dataGroups.push({name,value:v,atoms:[...chosen]});
      });
    }
    const actions=[{label:tr('取消')},{label:tr('保存'),primary:true,run:()=>apply()}];
    if(g)actions.unshift({label:tr('删除'),run:()=>apply(true)});
    ui.openModal(title,form,actions);
  }
  // Keep the inspector responsive for imported screening libraries.
  const list=h('div',{class:'atom-dat-rows'});
  let offset=0;
  function append(){
    const chunk=rows.slice(offset,offset+32);
    for(const g of chunk){
      const label=button('',()=>edit(g),'atom-dat-open');
      label.title=g.name+'\n'+g.value;
      label.append(h('b',{},g.name),h('span',{},g.value));
      const find=button(tr('定位'),()=>locate(g),'atom-dat-find');
      find.title=tr('{0} 个原子',g.atoms.length);
      list.append(h('div',{class:'atom-dat-row'},label,find));
    }
    offset+=chunk.length;
    more.hidden=offset>=rows.length;
  }
  const more=button(tr('更多'),append);
  append();
  const add=button(tr('添加原子数据'),()=>edit(null),'atom-dat-add');
  if(sel.size>MAX_DATA_MEMBERS||doc.dataGroups.length>=MAX_DATA_GROUPS){
    add.disabled=true;
    add.title=sel.size>MAX_DATA_MEMBERS?tr('每组最多关联 {0} 个原子。',MAX_DATA_MEMBERS):
      tr('原子数据不能超过 {0} 组。',MAX_DATA_GROUPS);
  }
  box.append(h('div',{class:'sec-body'},list,h('div',{class:'btnrow'},more,add)));
  parent.append(box);
}
