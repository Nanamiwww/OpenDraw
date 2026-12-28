import {tr} from './i18n.js';
import {exchangeFormats,verifyExchange} from './exchange.js';

function report(panel,h,result){
  const names={changed:tr('有变化'),same:tr('一致'),unknown:tr('未比较')};
  const top=h('thead',{},h('tr',{},[tr('项目'),tr('原图'),tr('回读'),tr('结果')].map(t=>h('th',{scope:'col'},t))));
  const body=h('tbody',{});
  const sorted=[...result.rows].sort((a,b)=>(a.state==='same')-(b.state==='same'));
  for(const row of sorted)body.append(h('tr',{class:'ex-'+row.state,'data-key':row.key},
    h('td',{},row.title),h('td',{},row.before),h('td',{},row.after),h('td',{},names[row.state])));
  if(sorted.length)panel.append(h('div',{class:'ex-table'},h('table',{},top,body)));
  for(const text of result.notes.slice(0,3))panel.append(h('div',{class:'note warntext'},text));
  if(sorted.length)panel.append(h('div',{class:'note'},tr('用 OpenDraw 回读本次导出内容。表中列出数量，结构按异构 SMILES 和立体分组核对。')));
}
export function exchangeReport(ui,h,result,filename=''){
  const panel=h('div',{class:'exchange-check ex-report'},h('div',{class:'note'},filename||tr('请核对结构变化后再导出。')));
  report(panel,h,result);
  return ui.openModal(tr('回读比较'),panel,filename?[{label:tr('关闭'),defaultAction:true}]:
    [{label:tr('取消'),value:false},{label:tr('继续导出'),value:true,primary:true}],{cancelValue:false});
}

export function exchangeCheck(ui,h,state){
  const status=h('span',{role:'status'});
  const label=h('span',{},tr('回读比较'));
  const summary=h('summary',{},label,status);
  const panel=h('details',{class:'exchange-check',hidden:true},summary);
  let run=0,target,timer,done=false;
  function inspect(seq){
    if(seq!==run||done||!target||panel.hidden||!panel.isConnected)return;
    const {doc,only,format,options}=target;
    done=true;
    try{
      if(!ui.app.documentCurrent(state)||ui.app.outputState().selection!==state.selection)throw Error(tr('图稿已更改，请重新打开导出窗口。'));
      const result=verifyExchange(doc,only,format,options);
      status.textContent=result.changed?tr('{0} 项有变化',result.changed):result.unknown||result.notes.length?tr('部分项目待核对'):tr('所列项目一致');
      const caution=!!(result.changed||result.unknown||result.notes.length);
      panel.classList.toggle('ex-risk',caution);
      if(!caution&&!panel.open)status.textContent='';
      report(panel,h,result);
    }catch(e){
      status.textContent=tr('部分项目待核对');panel.classList.add('ex-risk');
      panel.append(h('div',{class:'note warntext',role:'alert'},e.message));
    }
    if(panel.open)panel.scrollIntoView({block:'nearest'});
  }
  panel.addEventListener('toggle',()=>{
    if(!panel.open||!target||panel.hidden)return;
    if(done){
      if(!status.textContent)status.textContent=tr('所列项目一致');
      panel.scrollIntoView({block:'nearest'});
      return;
    }
    const seq=run;clearTimeout(timer);
    status.textContent=tr('正在比较…');
    requestAnimationFrame(()=>{if(seq===run)timer=setTimeout(()=>inspect(seq),0);});
  });
  function update(doc,only,format,options){
    const seq=++run;target={doc,only,format,options};
    clearTimeout(timer);done=false;
    panel.open=false;panel.hidden=!exchangeFormats.includes(format);
    panel.replaceChildren(summary);status.textContent='';panel.classList.remove('ex-risk');
    if(!panel.hidden)timer=setTimeout(()=>inspect(seq),230);
  }
  return {panel,update};
}
