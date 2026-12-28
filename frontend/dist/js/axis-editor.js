import {tr,language} from './i18n.js';
import {namingTargets,namingInput} from './namer.js';
import {recordDeclaration,isDeclarationField} from './record-declarations.js';
import {stereoPair,isAxisField,codeText} from './stereo-axes.js';
import {userSrc} from './identity.js';
import {MAX_FIELDS,MAX_RECORDS} from './model.js';
import {buildScene} from './render.js';
import {svgDocument} from './svgout.js';

function assign(doc,ids,recId,code){
  let rec=doc.records.get(recId??doc.fragmentRecord(ids));
  if(!rec&&code){
    rec=doc.addRecord();
    if(!rec)throw Error(tr('一个文档最多保存 {0} 条分子记录',MAX_RECORDS));
    rec.src=userSrc();
    for(const i of ids)doc.atoms.get(i).rec=rec.id;
  }
  if(!rec)return;
  rec.props=rec.props.filter(([key])=>!isDeclarationField(key));
  if(code)rec.props.push(stereoPair(code));
  doc.touch();
}

export async function showAxis(ui,h){
  const {doc,app,ed}=ui;
  if(app.history.pending||ed.drag||ui.modal)return;
  const groups=ed.hasSelection()?namingTargets(doc,ed.selectedAtomIds()):doc.fragments();
  const fail=msg=>ui.toast(msg,'info');
  if(groups.length!==1)return fail(tr('请选择一个完整结构。'));
  const ids=groups[0],recId=doc.fragmentRecord(ids),rec=doc.records.get(recId);
  if(rec&&(ids.some(i=>doc.atoms.get(i).rec!==recId)||doc.recordFragments(recId).length!==1))
    return fail(tr('请选择一条只含一个结构的记录'));
  const existing=recordDeclaration(rec);
  if(existing&&!isAxisField(existing.field))return fail(tr('请先核对已有的化学声明'));
  if(!existing&&rec?.props.length>=MAX_FIELDS)return fail(tr('记录字段已满'));
  const state=app.documentState(),{nameStructure,stereoTarget}=await import('./naming.js');
  if(!app.documentCurrent(state)||ui.modal||ed.drag||app.history.pending)return;
  const info=namingInput(doc,ids), target=stereoTarget(info.input);
  if(!target&&!existing)return fail(info.reason||tr('未识别到可单独指定的手性轴、螺旋或手性面'));
  const title=target?{allene:tr('轴手性'),biaryl:tr('联芳轴手性'),helix:tr('螺旋手性'),plane:tr('平面手性')}[target.kind]:tr('构型');
  const select=h('div',{class:'axis-codes',role:'group','aria-label':title});
  const figure=h('img',{alt:tr('结构预览'),class:'axis-preview'});
  const name=h('div',{class:'axis-name',role:'status'});
  const preview=doc.clone(),scope=new Set(ids);
  const only={atoms:scope,bonds:new Set(preview.bondsWithin(scope).map(b=>b.id)),arrows:new Set(),texts:new Set(),graphics:new Set()};
  if(target){
    const active=new Set(target.sites.map(i=>info.input.atoms[i].origin.docId));
    for(const id of ids)preview.atoms.get(id).hl=active.has(id)?'#c3d6e5':null;
    for(const b of preview.bondsWithin(scope))b.hl=active.has(b.a)&&active.has(b.b)?'#c3d6e5':null;
  }
  const current=existing&&stereoPair(existing.value)?.[1];
  let selected='';
  function choose(code){
    selected=code;
    for(const button of select.children)button.setAttribute('aria-pressed',String(button.dataset.axis===code));
    assign(preview,ids,recId,code);
    const sc=buildScene(preview,{mono:true,only});
    figure.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgDocument(sc.items,sc.bbox,{margin:5}));
    const output=target&&nameStructure({...info.input,declaration:code?{field:target.field,value:code.toLowerCase()}:null},
        language().startsWith('zh')?'zh':'en');
    name.textContent=output?.name||(!target?tr('构型标记与结构不符，或存在多个立体单元'):'');
  }
  for(const code of [...(target?.values||[]),'']){
    const b=h('button',{type:'button',onclick:()=>choose(code)},code?codeText(code):tr('未指定'));
    b.dataset.axis=code;select.append(b);
  }
  choose(target?.values.includes(current)?current:'');
  ui.openModal(title,h('div',{class:'axis-editor'},figure,select,name),[
    {label:tr('取消'),cancel:true},{label:tr('应用'),primary:true,run:()=>{
      if(!app.documentCurrent(state)||ed.drag||app.history.pending)throw Error(tr('文档已变化，请重新打开'));
      if((current||'')===selected)return;
      app.history.run(()=>assign(doc,ids,recId,selected));ed.requestRender();ui.refresh();
    }}
  ]);
}
