// A preview owns its own drawing. Apply the very same operation again to the
// unchanged source in one undo transaction; never install the preview drawing.
import {tr} from './locale-core.js';
import {joinChoices,joinFragments} from './fragment-join.js';
import {makeSvg} from './exporter.js';
import {summarize,formulaHtml} from './chem.js';
import {lockChanged} from './edit-rules.js';

function message(reason){
  switch(reason){
    case 'length':return tr('两侧键长差异过大，请先统一键长。');
    case 'size':return tr('结构过大，无法拼接。');
    case 'protected':return tr('请选用不含锁定、标注或关联数据的独立结构。');
    case 'chemistry':return tr('连接点的元素、价态或构型不兼容。');
    case 'overlap':return tr('拼接后会重叠。请更换固定端或移动相邻结构。');
    default:return tr('请各选一个原子，或各选一条键级相同的环键。');
  }
}

function validate(doc,sel,mode,history){
  const j=joinFragments(doc,sel,mode);
  if(!j.ok)throw Error(message(j.reason));
  if(history.hidden){
    const blocked=new Set(history.hidden.atoms);
    if(j.fixed.some(i=>blocked.has(i))||j.moved.some(i=>blocked.has(i)))
      throw Error(tr('选区包含锁定或隐藏的对象。'));
  }
  return j;
}

// Mark the new site behind the preview ink. This is deliberately not a
// saved highlight. No file text or user input is interpolated into this SVG.
function productView(doc,j){
  const only={atoms:new Set(j.atoms),bonds:new Set(j.bonds),arrows:new Set(),texts:new Set(),graphics:new Set()};
  const svg=makeSvg(doc,only,{mono:!doc.settings.atomColors,margin:doc.style.bondLength*.42});
  if(!svg)throw Error(tr('请选择一个完整结构。'));
  const marks=[],w=doc.style.bondLength*.52;
  for(const i of j.keyBonds){
    const b=doc.bonds.get(i);if(!b)continue;
    const u=doc.atoms.get(b.a),v=doc.atoms.get(b.b);
    marks.push(`<path d="M${u.x} ${u.y}L${v.x} ${v.y}" stroke-width="${w}" stroke="#397da9" stroke-linecap="round"/>`);
  }
  if(!marks.length)for(const i of j.keyAtoms){
    const a=doc.atoms.get(i);
    if(a)marks.push(`<circle cx="${a.x}" cy="${a.y}" r="${w*.68}" fill="#397da9"/>`);
  }
  return svg.replace(/<svg\b[^>]*>/,s=>s+'<g opacity=".24">'+marks.join('')+'</g>');
}

function joinDialog(ui,h){
  const {ed,app,doc}=ui,history=app.history;
  if(history.pending||ed.drag||ui.modal||ui.editLocked)return;
  const options=joinChoices(doc,ed.sel);
  if(!options.length)return ui.toast(message('selection'),'info');
  const owner=app.documentState(),revision=ed.selectionRevision;
  const before=JSON.parse(JSON.stringify(doc.toJSON()));
  const order=Object.fromEntries(Object.entries(ed.sel).map(([k,s])=>[k,[...s]]));
  const picks=()=>Object.fromEntries(Object.entries(order).map(([k,list])=>[k,new Set(reverse?[...list].reverse():list)]));
  let mode=options[0],reverse=false;
  const title=tr('拼接结构');
  const names={link:tr('单键连接'),merge:tr('共用原子'),fuse:tr('共用键')};
  const modes=h('div',{class:options.length>1?'pivot-options':'join-kind',role:'group','aria-label':title});
  if(options.length===1)modes.append(h('span',{},names[mode]));
  else for(const value of options)modes.append(h('button',{type:'button','data-mode':value,
    onclick:()=>{mode=value;refresh();}},names[value]));
  const change=h('button',{class:'btn join-origin',type:'button',
    onclick:()=>{reverse=!reverse;refresh();}});
  const line=h('div',{class:'pivot-row'},modes,change);
  const image=h('div',{class:'fine-preview'}),formula=h('div',{class:'join-formula',role:'status'});
  const current=()=>app.documentCurrent(owner)&&ed.selectionRevision===revision&&
    !ed.drag&&app.history===history&&!history.pending&&!ui.editLocked;
  function run(d){
    const j=validate(d,picks(),mode,history);
    if(lockChanged(d,before,doc.editRules?.locks)||lockChanged(d,before,history.hidden))
      throw Error(tr('选区包含锁定或隐藏的对象。'));
    return j;
  }
  function fail(e){
    modal.dlg._primary.disabled=true;
    const explanation=h('span',{class:'fine-warning',role:'status',tabindex:'-1'},e.message);
    image.replaceChildren(explanation);
    // On initial rejection, announce the reason. Enter must not silently
    // activate the fallback Cancel button in place of a disabled Apply.
    modal.dlg._initial=explanation;
    formula.replaceChildren();
  }
  function refresh(){
    if(ui.modal!==modal)return;
    for(const el of modes.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.mode===mode));
    change.replaceChildren(h('span',{'aria-hidden':'true'},'⇄'),h('span',{},reverse?tr('固定第二个结构'):tr('固定第一个结构')));
    change.setAttribute('aria-pressed',String(reverse));
    change.title=reverse?tr('固定第一个结构'):tr('固定第二个结构');
    modal.dlg._primary.disabled=true;
    try{
      if(!current())throw Error(tr('文档已变化，请重新打开'));
      const draft=doc.clone(),j=run(draft),svg=productView(draft,j);
      const src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
      image.replaceChildren(h('img',{src,alt:names[mode]}));
      const sum=summarize(draft,j.atoms);
      formula.replaceChildren(h('span',{html:formulaHtml(sum.total)}));
      modal.dlg._initial=null;
      modal.dlg._primary.disabled=false;
    }catch(e){fail(e);}
  }
  function apply(){
    if(modal.dlg._primary.disabled)return false;
    try{
      if(!current())throw Error(tr('文档已变化，请重新打开'));
      let accepted;
      if(!history.run(()=>{accepted=run(doc);})){refresh();return false;}
      ed.clearSelection(false);
      for(const id of accepted.atoms)ed.sel.atoms.add(id);
      for(const id of accepted.bonds)ed.sel.bonds.add(id);
      ed.selectionChanged();
      ed.requestRender();
      const box=ed.frameBox(ed.currentScene());
      if(box)ed.revealBox(box,32);
      ui.refresh();
    }catch(e){fail(e);return false;}
  }
  ui.openModal(title,h('div',{class:'fine-edit precise-turn fragment-join'},line,image,formula),[
    {label:tr('取消')},{label:tr('应用'),primary:true,run:apply}
  ]);
  const modal=ui.modal;
  refresh();
}

export function joinCommand(ui,h){
  return {label:tr('拼接结构')+'…',icon:'joinSite',
    search:'join structures merge atoms fuse rings connect bond 连接 片段 稠合 螺环 共用原子',
    disabled:!joinChoices(ui.doc,ui.ed.sel).length,run:()=>joinDialog(ui,h)};
}
export function joinAction(ui,h,icon){
  const item=joinCommand(ui,h);
  if(item.disabled)return null;
  return h('button',{class:'opbtn join-action',type:'button',onclick:item.run},
    h('span',{class:'op-ic',html:icon(item.icon)}),h('span',{},item.label));
}
