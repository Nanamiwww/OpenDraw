import {formatPicker} from './format-picker.js';
import { tr } from './i18n.js';
import { showReaction } from './reaction-view.js';
import { routeFiles } from './route-files.js';
import { routeReview } from './route-review.js';
import { revealRefs } from './live-inspector.js';

export function showRouteReview(ui,h){
  const {app,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  app.commitInput();
  const state=app.documentState();
  const result=routeReview(ui.doc,ed.currentScene(),{details:true});
  const list=h('div',{class:'step-list'});
  const err=h('div',{class:'warntext',role:'alert'});
  const show=(step,worksheet)=>{
    if(!app.documentCurrent(state)){err.textContent=tr('文档已变化，请重新打开');return;}
    const owner=ui.modal;
    ui.closeModal();owner.resolve();
    revealRefs(ui,step.refs);
    if(worksheet==='map')showReaction(ui,h,step.work);
    else if(worksheet)ui.showAnalysis('reaction',step);
  };
  const button=(label,fn)=>h('button',{type:'button',class:'btn small',onclick:fn},label);
  for(const [i,step] of result.steps.entries()){
    const label=step.balanced?tr('元素与电荷守恒'):step.imbalance||tr('待核对');
    const info=h('div',{},h('div',{},h('strong',{},tr('第 {0} 步',i+1)),
      step.mode?h('span',{class:'step-source'},step.mode):'',h('span',{class:step.balanced?'':'warntext'},label)),
      step.equation&&h('div',{class:'step-equation'},step.equation),
      step.residual&&h('div',{class:'note'},tr('反应物减去产物')+'  '+step.residual),
      step.reason&&h('div',{class:'warntext'},step.reason),step.note&&h('div',{class:'warntext'},step.note));
    list.append(h('div',{class:'step-row'},info,
      h('div',{class:'step-buttons'},button(tr('定位'),()=>show(step,false)),
        step.work&&button(tr('反应中心…'),()=>show(step,'map')),
        button(tr('反应计量表…'),()=>show(step,true)))));
  }
  const body=h('div',{},h('p',{class:'note'},tr('按画布位置列出步骤。未保存计量表时，系数按 1 计算，请核对省略的试剂和副产物。')),
    list,result.partial&&h('p',{class:'note'},tr('部分项目未检查。请拆分大图或单独核对反应步骤。')),
    !result.steps.length&&!result.partial&&h('p',{},tr('请先选择一根直反应箭头。')),err);
  const buttons=[{label:tr('关闭')}];
  const options=h('div',{class:'step-buttons route-files'});
  const format=h('select',{'aria-label':tr('格式')},['svg','pdf'].map(value=>h('option',{value},value.toUpperCase())));
  const rxn=h('input',{type:'checkbox',checked:true});
  const check=h('input',{type:'checkbox'});
  const guessed=result.steps.some(s=>s.guessed||!s.balanced||s.note||s.reason);
  const current=()=>ui.modal===owner&&app.documentCurrent(state);
  const launch=button(tr('按步骤导出 ZIP…'),async()=>{
    if(!current()||body.inert)return;
    body.inert=true;err.textContent='';
    const status=h('span',{role:'status'});options.append(status);
    try{
      const data=await routeFiles(ui.doc,result,{format:format.value,withRxn:rxn.checked,current,
        progress:(i,n)=>{status.textContent=i+' / '+n;}});
      const saved=await app.queueFileSave({title:tr('导出 ZIP'),data,defaultName:'OpenDraw-Steps.zip',
        filters:[{DisplayName:'ZIP',Pattern:'*.zip'}],protectOwner:true});
      if(current()&&saved)ui.toast(tr('已导出')+' ZIP','ok',null,2500,{modal:owner});
    }catch(e){if(current())err.textContent=e.message;}
    finally{status.remove();body.inert=false;}
  });
  launch.disabled=guessed;
  check.onchange=()=>launch.disabled=!check.checked;
  if(!result.partial&&result.steps.length&&result.steps.every(s=>s.work?.some(r=>r.role==='in')&&s.work.some(r=>r.role==='out'))){
    options.append(format,h('label',{class:'check'},rxn,'RXN'));
    if(guessed)options.append(h('label',{class:'check'},check,tr('已核对反应角色与提示')));
    options.append(launch);
    body.insertBefore(options,err);
  }
  const dismissFormats=formatPicker(format);
  ui.openModal(tr('检查反应路线'),body,buttons,{wide:true}).then(dismissFormats);
  const owner=ui.modal;
}
