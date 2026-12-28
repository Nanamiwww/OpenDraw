import {numberValue,validNumber} from './numeric-field.js';
import { displayFormula, compactFormula } from './stoichiometry.js';
import { composition } from './chem.js';
import { attachSeries } from './compound-records.js';
import { tr, listSep } from './i18n.js';
import { Doc } from './model.js';
import { buildScene } from './render.js';
import { textWidth } from './textmetrics.js';
import { moleculeView } from './research-ui.js';
import { canvasStructures } from './structure-order.js';
import { rSites, seriesProducts, fragments, replacementSites, replaceSites, substituent } from './substituents.js';

function scope(ui){
  const {app,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  ed.finishEditing(true);
  if(app.history.pending)return;
  const doc=app.doc,selected=ed.selectedAtomIds();
  const entries=canvasStructures(doc,selected.size?selected:null);
  if(!entries.length){ui.toast(tr('请先绘制或导入结构'));return;}
  return entries;
}
function fragmentList(h){
  return h('datalist',{id:'group-list'},Object.keys(fragments).map(value=>h('option',{value})));
}
export function showReplacement(ui,h){
  const entries=scope(ui);
  if(!entries)return;
  const app=ui.app,state=app.documentState(),doc=app.doc;
  const input=(title,value)=>h('input',{type:'text',value,list:'group-list',maxlength:100,'aria-label':title,autocomplete:'off'});
  const from=input(tr('查找'),'OMe'),to=input(tr('替换为'),'F');
  const result=h('div',{class:'wf-list graft-list'}),message=h('p',{class:'hint',role:'status'});
  let matches=[],boxes=[],pattern,plan=null;
  const button=(title,run)=>h('button',{type:'button',class:'btn small',onclick:run},title);
  const body=h('div',{class:'graft-edit'},fragmentList(h),
    h('div',{class:'wf-tools'},h('label',{},tr('查找'),from),h('label',{},tr('替换为'),to),
      button(tr('查找位置'),find),button(tr('全选'),()=>{for(const box of boxes)box.checked=true;preview();})),
    h('p',{class:'hint'},tr('仅匹配单键末端的完整取代基。自定义 SMILES 从连接点 * 开始，如 *OC。')),
    message,result);
  const chosen=()=>matches.filter((_,i)=>boxes[i]?.checked);
  function clear(){
    result.replaceChildren();message.textContent='';matches=[];boxes=[];plan=null;
    ui.modal.dlg._primary.disabled=true;
  }
  function find(){
    clear();
    try{
      pattern=substituent(to.value);
      matches=replacementSites(doc,entries,from.value.trim());
      if(!matches.length){message.textContent=tr('未找到匹配项');return;}
      boxes=matches.map((site,i)=>{
        const b=h('input',{type:'checkbox','aria-label':tr('位置 {0}',i+1),onchange:preview});
        b.checked=true;
        const view=moleculeView(doc,site.entry.atoms,{highlight:site.atoms,bondIds:[site.bond]});
        result.append(h('label',{class:'graft-choice'},b,h('span',{},tr('结构 {0}',site.entry.ordinal),h('small',{},tr('位置 {0}',i+1))),
          view.board,h('span',{},'→'),h('span',{class:'graft-after'})));
        return b;
      });
      preview();
    }catch(e){message.textContent=e.message;}
  }
  function preview(){
    plan=null;
    ui.modal.dlg._primary.disabled=true;
    const sites=chosen(),slots=[...result.querySelectorAll('.graft-after')];
    for(const el of slots)el.replaceChildren();
    if(!sites.length){message.textContent=tr('请至少选择一个位置。');return;}
    try{
      const copy=doc.clone(),layout={},added=replaceSites(copy,sites,pattern,layout);
      for(const [i,site] of matches.entries())if(boxes[i].checked)
        slots[i].append(moleculeView(copy,copy.fragmentOf(site.pivot),{highlight:added.get(site)}).board);
      message.textContent=tr('将替换 {0} 处。右侧显示所有勾选位置替换后的结构。',sites.length)+
        (layout.crowded?' '+tr('请核对支链间距和标签位置。'):'');
      plan=sites;
      ui.modal.dlg._primary.disabled=false;
    }catch(e){message.textContent=e.message;}
  }
  from.oninput=to.oninput=clear;
  const done=ui.openModal(tr('替换取代基'),body,[{label:tr('取消')},{label:tr('替换'),primary:true,run:()=>{
    if(!app.documentCurrent(state)||!plan)throw Error(tr('文档已变化，请重新打开'));
    app.history.run(()=>replaceSites(doc,plan,pattern));
    ui.ed.clearSelection();ui.ed.requestRender();ui.refresh();
  }}],{wide:true});
  find();return done;
}

export function seriesGrid(products,columns){
  const assembled=new Doc();
  assembled.style=products[0].doc.style;
  const bl=assembled.style.bondLength;
  const boxes=products.map(p=>buildScene(p.doc).bbox);
  // The products share the seed's coordinates. Fit one common frame,
  // otherwise a long branch shifts the very scaffold being compared.
  const left=Math.min(...boxes.map(b=>b.x1)),right=Math.max(...boxes.map(b=>b.x2));
  const top=Math.min(...boxes.map(b=>b.y1)),bottom=Math.max(...boxes.map(b=>b.y2));
  const {captionSize,captionFont}=assembled.style;
  const longest=Math.max(...products.map(p=>textWidth(p.code,captionSize,{family:captionFont,bold:true})));
  const width=Math.max(right-left,4*bl,longest)+2*bl;
  const height=bottom-top+2.35*bl+1.35*captionSize;
  const cx=(left+right)/2,cy=(top+bottom)/2;
  const labels=[];
  for(const [i,p] of products.entries()){
    const x=width*(i%columns),y=height*Math.floor(i/columns);
    const res=assembled.insertFragment(p.doc.toJSON(),x-cx,y-cy);
    const label=assembled.addText(x,y+bottom-cy+.85*bl,p.code,{bold:true,chem:false,align:'center'});
    labels.push({ids:res.atoms,caption:label.id,code:p.code});
  }
  return {assembled,labels};
}

export function showGeneration(ui,h){
  const entries=scope(ui);
  if(!entries)return;
  const {app}=ui,state=app.documentState(),doc=app.doc;
  let cols;
  try{
    if(entries.length!==1||entries[0].group.frags.length!==1)throw Error(tr('请选择一个母核结构。'));
    const sites=rSites(doc,entries[0].atoms);
    cols=[...new Set(sites.map(s=>s.label))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  }catch(e){ui.toast(e.message,'info');return;}
  let products;
  const table=h('textarea',{rows:8,spellcheck:'false','aria-label':tr('取代基表')});
  table.value=['ID\t'+cols.join('\t'),...['H','F','Cl','Br','OMe','CN'].map((v,i)=>
    ['1'+String.fromCharCode(97+i),v,...cols.slice(1).map(()=>'H')].join('\t'))].join('\n');
  const count=h('input',{type:'number',integerOnly:true,min:1,max:12,value:3,'aria-label':tr('列数')});
  const result=h('div',{class:'wf-grid'}),message=h('p',{class:'hint',role:'status'});
  const body=h('div',{class:'series-design'},
    h('p',{class:'hint'},tr('每行一个化合物，依次填写编号和取代基，按空格或制表符分隔。')),
    h('div',{class:'wf-split'},h('div',{},table,h('div',{class:'wf-tools'},h('label',{},tr('列数'),count),
      h('button',{type:'button',class:'btn small',onclick:preview},tr('预览'))),
      h('details',{},h('summary',{},tr('常用取代基')),h('p',{class:'hint'},Object.keys(fragments).join(listSep())))),result),message);
  function clear(){products=null;result.replaceChildren();message.textContent='';ui.modal.dlg._primary.disabled=true;}
  function preview(){
    clear();
    try{
      const choices=seriesProducts(doc,entries[0].atoms,table.value);
      for(const p of choices){
        const view=moleculeView(p.doc,p.atoms);
        result.append(h('div',{class:'wf-tile'},view.board,h('strong',{},p.code),' '+displayFormula(compactFormula(composition(p.doc,p.atoms))),
          p.duplicate?h('small',{class:'warntext'},tr('与 {0} 重复',p.duplicate)):null,
          p.crowded?h('small',{class:'warntext'},tr('请核对支链间距和标签位置。')):null));
      }
      products=choices;
      message.textContent=tr('将插入 {0} 个结构，原母核保留。',choices.length);
      ui.modal.dlg._primary.disabled=false;
    }catch(e){message.textContent=e.message;}
  }
  table.oninput=clear;
  const done=ui.openModal(tr('按 R 基表生成结构'),body,[{label:tr('取消')},{label:tr('插入'),primary:true,run:()=>{
    if(!app.documentCurrent(state)||!products)throw Error(tr('文档已变化，请重新打开'));
    if(!validNumber(count))throw Error(tr('请输入有效的列数。'));
    const {assembled}=seriesGrid(products,numberValue(count));
    if(products.some(p=>doc.notebook.some(n=>n.code===p.code)))throw Error(tr('化合物编号无效或重复。'));
    app.history.run(()=>{
      const inserted=app.pasteFragment(assembled.toJSON(),app.editor.viewCenterDoc());
      attachSeries(doc,products,inserted);
    });
    ui.ed.requestRender();ui.refresh();
  }}],{wide:true});
  preview();return done;
}
