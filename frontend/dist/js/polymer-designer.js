import {numberValue} from './numeric-field.js';
import {tr,language} from './i18n.js';
import {backend} from './backend.js';
import {buildPolymer,polymerEnds,polymerNames,polymerUnits,chainSpec} from './polymer-sources.js';
import {polymerSpec} from './polymer-identify.js';
import {unitComposition} from './polymer.js';
import {moleculeView} from './research-ui.js';
import {replaceControl,replaceMolecule} from './live-route.js';

export function insertPolymer(app,drawing,replace){
  const ins=app.pasteFragment(drawing.toJSON(),app.editor.viewCenterDoc());
  if(replace)replaceMolecule(app,replace,ins);
  return ins;
}
export function showPolymer(ui,h){
  const {app,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  ed.finishEditing(true);
  if(app.history.pending)return;
  const owner=app.documentState(),target=replaceControl(ui,h);
  const selected=[...ed.selectedAtomIds()];
  const initial=selected.length&&polymerSpec(ui.doc,selected)||
    {mode:'block',codes:['PS','PMMA'],labels:['n','m'],left:'Cl',right:'OH'};
  const lang=language().startsWith('zh')?'zh':'en';
  const field=(label,el)=>h('label',{},h('span',{},label),el);
  function select(name,pairs,v){
    const e=h('select',{'aria-label':name},pairs.map(([value,text])=>h('option',{value},text)));
    e.value=v;return e;
  }
  const types=[['homo',tr('均聚物')],['block',tr('嵌段共聚物')],['alt',tr('交替共聚物')]];
  const ends=polymerEnds.map(x=>[x.code,x.code==='R'?'R':x.code+'  '+x[lang]]);
  const units=polymerUnits.map(x=>[x.code,x.code+'  '+x[lang]]);
  const mode=select(tr('链结构'),types,initial.mode);
  const alpha=select(tr('α 端基'),ends,initial.left),omega=select(tr('ω 端基'),ends,initial.right);
  const display=select(tr('插入方式'),[['symbolic',tr('重复单元')],['finite',tr('展开副本')]],'symbolic');
  const preview=h('div',{class:'sru-preview'}),info=h('div',{class:'pc-names'});
  const status=h('div',{class:'hint',role:'status'}),list=h('div',{class:'pc-list'});
  const records=initial.codes.map((code,i)=>({code,label:initial.labels[i]||'m',n:/^\d+$/.test(initial.labels[i])?+initial.labels[i]:2}));
  const add=h('button',{class:'btn small',type:'button',onclick:()=>{
    const code=records.at(-1)?.code==='PS'?'PMMA':'PS';
    const label=[...'nmpqrs'].find(x=>!records.some(o=>x===o.label))||'n';
    records.push({code,label,n:2});fields();
  }},tr('添加嵌段'));
  const panel=h('div',{class:'pc-designer'},
    h('div',{class:'sru-controls pc-top'},field(tr('链结构'),mode),field(tr('α 端基'),alpha),
      field(tr('ω 端基'),omega),field(tr('插入方式'),display)),
    h('div',{class:'pc-main'},h('div',{class:'pc-plan'},list,add),preview),info,target.label,status);
  let output;
  const done=ui.openModal(tr('聚合物设计'),panel,[
    {label:tr('取消')},{label:tr('插入结构'),primary:true,run:()=>{
      if(!output)return false;
      if(!app.documentCurrent(owner))throw Error(tr('文档已变化，请重新打开'));
      const replaced=target.read?.();
      app.history.run(()=>insertPolymer(app,output,replaced));
      ed.requestRender();ui.refresh();
    }}]);
  function fields(){
    list.replaceChildren();
    const m=mode.value,finite=display.value==='finite',count=m==='homo'?1:m==='alt'?2:records.length;
    if(count<2&&m==='block'||records.length===1&&m==='alt')
      records.push({code:records[0].code==='PS'?'PMMA':'PS',label:'m',n:2});
    add.hidden=m!=='block';add.disabled=records.length>=6;
    list.classList.toggle('pc-removable',m==='block'&&records.length>2);
    list.append(h('div',{class:'pc-head'},h('span',{},tr('单体')),h('span',{},finite?tr('链长'):tr('单元标注'))));
    for(const [i,row] of records.slice(0,m==='block'?6:count).entries()){
      const unit=select(tr('单体')+' '+(i+1),units,row.code);
      unit.onchange=()=>{row.code=unit.value;draw();};
      const attr=finite?{type:'number',integerOnly:true,min:1,max:128,step:1,value:row.n}:{type:'text',maxlength:12,value:row.label};
      const val=h('input',{...attr,'aria-label':(finite?tr('链长'):tr('单元标注'))+' '+(i+1)});
      val.oninput=()=>{if(finite)row.n=numberValue(val);else row.label=val.value.trim();draw();};
      list.append(h('div',{class:'pc-row'},unit,m==='alt'&&i===1?h('span',{class:'pc-shared'},tr('同组')):val,
        m==='block'&&records.length>2?h('button',{type:'button',class:'btn small',title:tr('移除嵌段'),
        'aria-label':tr('移除嵌段')+' '+(i+1),onclick:()=>{records.splice(i,1);fields();}},'−'):null));
    }
    draw();
  }
  function draw(){
    const confirm=ui.modal.dlg._primary;
    confirm.disabled=true;output=null;info.replaceChildren();preview.replaceChildren();status.textContent='';
    const m=mode.value,finite=display.value==='finite',active=records.slice(0,m==='homo'?1:m==='alt'?2:records.length);
    const segments=m==='alt'?active.slice(0,1):active;
    try{
      const spec=chainSpec({mode:m,codes:active.map(x=>x.code),labels:finite?undefined:segments.map(x=>x.label),left:alpha.value,right:omega.value});
      const d=buildPolymer(spec,ui.doc.style,finite?segments.map(x=>x.n):null);
      const ids=[...d.atoms.keys()];
      preview.append(moleculeView(d,ids,{mono:true}).board);
      if(finite){
        const c=unitComposition(d,ids);
        if(!c)throw Error(tr('展开后存在价态异常，请核对端基'));
        info.append(h('div',{class:'sru-values'},h('strong',{},c.formula),h('span',{},c.mass.toFixed(2)+' g/mol')));
      }else{
        const match=polymerSpec(d,ids);
        if(!match)throw Error(tr('单元划分有歧义，请更换单体或嵌段顺序'));
        for(const [lang,text] of Object.entries(polymerNames(match))){
          const copy=h('button',{type:'button',class:'btn small',onclick:async()=>{
            try{await backend.copyText(text,{systemOnly:true});copy.textContent=tr('已复制');}
            catch(e){status.textContent=e.message;}
          }},tr('复制'));
          info.append(h('div',{class:'pc-name'},h('span',{lang:lang==='en'?'en':'zh-CN'},text),copy));
        }
      }
      output=d;confirm.disabled=false;
    }catch(e){status.textContent=e.message;}
  }
  mode.onchange=display.onchange=fields;
  alpha.onchange=omega.onchange=draw;
  fields();return done;
}
