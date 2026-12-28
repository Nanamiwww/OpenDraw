import {numberValue} from './numeric-field.js';
import {tr} from './i18n.js';
import {Doc} from './model.js';
import {moleculeView} from './research-ui.js';
import {inspectUnits} from './repeat-units.js';
import {defineUnit,expandRepeat,unitComposition} from './polymer.js';

function number(c){return c&&Number.isFinite(c.mass)?c.mass.toFixed(2)+' g/mol':'—';}

export function repeatInspector(ui,h,ids){
  const doc=ui.doc,set=new Set(ids||doc.atoms.keys());
  const nodes=inspectUnits(doc).filter(n=>n.unit.atoms.some(i=>set.has(i)));
  if(!nodes.length)return;
  const line=h('div',{class:'sru-info'});
  nodes.forEach(({unit,valid,children})=>{
    const c=valid&&unitComposition(doc,unit.atoms);
    const short=c?'('+c.formula+')'+unit.label:tr('重复单元')+' '+unit.label;
    line.append(h('button',{type:'button',class:'btn small',onclick:()=>showRepeat(ui,h,unit)},short),
      h('span',{},valid?children.length?tr('含嵌套单元'):number(c):tr('请检查跨界键')));
  });
  return line;
}
export function showRepeat(ui,h,focus=null){
  const {app,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  ed.finishEditing(true);
  if(app.history.pending)return;
  const doc=app.doc,selected=ed.selectedAtomIds(),state=app.documentState();
  const groups=doc.repeatUnits.filter(u=>!selected.size||u.atoms.some(id=>selected.has(id)));
  const exact=groups.find(u=>u.atoms.length===selected.size&&u.atoms.every(i=>selected.has(i)));
  const old=focus||exact||(!selected.size&&groups.length===1?groups[0]:null);
  if(!old&&!selected.size){
    ui.toast(tr('请先选择一个重复单元，两端各留一条单键'),'info');return;
  }

  const atoms=old?.atoms||[...selected];
  const label=h('input',{type:'text',value:old?.label||(['n','m','p','q','x','y','z','r'].find(k=>!groups.some(g=>g.label===k))||'n'),maxLength:12,'aria-label':tr('单元标注')});
  const connect=h('select',{'aria-label':tr('连接方式')},[
    ['HT',tr('首尾相接')],['HH',tr('头对头')],['EU',tr('未指定')]].map(([value,text])=>h('option',{value},text)));
  connect.value=old?.connect||'HT';
  const count=h('input',{type:'number',integerOnly:true,min:1,max:128,step:1,value:old&&/^\d+$/.test(old.label)?+old.label:3,'aria-label':tr('链长')});
  const preview=h('div',{class:'sru-preview'}),data=h('div',{class:'sru-values'}),hint=h('div',{class:'hint',role:'status'});
  const mode=h('select',{'aria-label':tr('预览')},h('option',{value:'unit'},tr('重复单元')),h('option',{value:'chain'},tr('展开副本')));
  const size=h('label',{},tr('链长'),count);
  const body=h('div',{class:'sru-editor'},h('div',{class:'sru-controls'},h('label',{},tr('单元标注'),label),
    h('label',{},tr('连接方式'),connect),h('label',{},tr('预览'),mode),size),preview,data,hint);
  let unit,copy;
  const change=(u,chain)=>{
    if(!app.documentCurrent(state))throw Error(tr('文档已变化，请重新打开'));
    app.history.run(()=>{
      if(chain)app.pasteFragment(chain.toJSON(),ed.viewCenterDoc());
      else{
        doc.repeatUnits=doc.repeatUnits.filter(x=>x!==old);
        if(u)doc.repeatUnits.push(u);
        doc.touch();
      }
    });
    ed.requestRender();ui.refresh();
  };
  const done=ui.openModal(tr('聚合物重复单元'),body,[
    ...(old?[{label:tr('移除标记'),run:()=>change(null)}]:[]),
    {label:tr('取消')},{label:tr('应用'),primary:true,run:()=>{
      if(!unit||mode.value==='chain'&&!copy)return false;
      change(unit,copy);
    }}]);
  function draw(){
    const btn=ui.modal.dlg._primary,chain=mode.value==='chain';
    btn.textContent=chain?tr('插入副本'):tr('应用');
    btn.disabled=true;count.disabled=!chain;size.hidden=!chain;
    preview.replaceChildren();hint.textContent='';data.replaceChildren();unit=copy=null;
    try{
      unit=defineUnit(doc,atoms,label.value.trim(),connect.value,old);
      if(old?.shape)unit.shape=old.shape;
      if(old?.sourceMode)unit.sourceMode=old.sourceMode;
      if(old?.multiple&&unit.connect==='EU'&&/^[1-9]\d*$/.test(unit.label))unit.multiple=true;
      let shown,ids;
      if(chain){
        copy=expandRepeat(doc,unit,numberValue(count),old);
        shown=copy;ids=[...shown.atoms.keys()];
      }else{
        const all=doc.fragments().find(f=>f.includes(atoms[0]));
        if(!all)throw Error(tr('请检查跨界键'));
        const source=doc.toJSON();
        shown=Doc.fromJSON({...source,repeatUnits:[...doc.repeatUnits.filter(x=>x!==old),unit]});
        ids=all;
      }
      preview.append(moleculeView(shown,ids,{mono:true}).board);
      const c=unitComposition(shown,chain?ids:atoms);
      const nested=!chain&&shown.repeatUnits.some(u=>u.atoms.length<atoms.length&&u.atoms.every(i=>atoms.includes(i)));
      data.append(h('span',{},chain?tr('展开副本'):tr('重复单元')),h('strong',{},nested?tr('含嵌套单元'):c?.formula||'—'),h('span',{},nested?'':number(c)));
      btn.disabled=false;
    }catch(e){hint.textContent=e.message;}
  }
  label.oninput=count.oninput=connect.onchange=mode.onchange=draw;
  draw();return done;
}
