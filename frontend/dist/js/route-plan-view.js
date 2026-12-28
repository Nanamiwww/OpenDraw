import {tr} from './i18n.js';
import {displayFormula,coefficient} from './stoichiometry.js';
import {planningSteps,restoreFlow,chosenProduct,supplies,routeDemand,portfolio,plannedRecord,cleanNumber} from './route-plan.js';
import {tabular} from './analysis.js';
import {compact,percentage,decimals} from './display-precision.js';
import {revealRefs} from './live-inspector.js';

const value=x=>Number.isFinite(x)?Number(x.toPrecision(7)):'';
const item=r=>'#'+r.ordinal+'  '+displayFormula(r.formula);
const stepName=s=>tr('第 {0} 步',s.no);
function equation(s){
  if(!s.ready)return s.equation;
  const side=rows=>rows.map(r=>(coefficient(r.coeff)===1?'':(coefficient(r.coeff)??r.coeff)+' ')+displayFormula(r.formula)).join(' + ');
  return side(s.inputs)+(s.equation.includes('⇌')?' ⇌ ':' → ')+side(s.outputs);
}
const productHeader=()=>tr('主产物');
const feedHeader=()=>tr('外部投料');
const extraHeader=()=>tr('其他投料')+' (g)';
const metricHelp=()=>tr('AE 按化学计量计算。RME 按有效反应物质量计算。PMI 需补齐溶剂、水、催化剂等其他投料，含按体积计量的溶液载体。无其他投料时填 0。');
const yieldHeader=()=>tr('计划收率')+' (%)';
const modeName=s=>s.fitted?[s.mode,tr('自动配平')].filter(Boolean).join(' · '):s.mode;
const percent=x=>percentage(Number(x.toPrecision(13))).replace(/^(\d+)\.0$/,'$1')+'%';

const splitHelp=()=>tr('按计量表的纯物质质量汇总。缺少用量时，仅列已知分配量和最低缺口。');
const routeHelp=()=>tr('按各终点的实际配方折算，扣除重复计入的中间体。E = PMI − 1，水和溶剂计入投料。');
export function planSheets(plan,flow,book=portfolio(plan.order,flow,plan)){
  const byId=new Map(plan.order.map(s=>[s.id,s])),ord=id=>byId.get(id).no;
  const initial=[tr('步骤'),tr('结构')];
  const feeds=[[tr('结构'),tr('用于步骤'),tr('物质的量')+' (mmol)',tr('纯物质质量')+' (mg)']];
  const steps=[[...initial,tr('来源'),tr('物质的量')+' (mmol)',tr('纯物质质量')+' (mg)',tr('称量')+' (mg)',tr('体积')+' (mL)']];
  const links=[[tr('步骤'),productHeader(),tr('用于步骤'),tr('需求量')+' (mmol)',tr('需求量')+' (mg)',tr('实得量')+' (mmol)',tr('缺口')+' (mmol)']];
  const metrics=[[tr('步骤'),productHeader(),yieldHeader(),tr('实际收率')+' (%)','AE (%)','RME (%)','PMI','E',extraHeader()]];
  const inputs=[[tr('步骤'),tr('反应式'),tr('依据'),productHeader(),yieldHeader(),extraHeader()]];
  const mg=k=>k+' (mg)';
  const split=[[tr('步骤'),tr('中间体'),mg(tr('实得量')),mg(tr('分步用量')),mg(tr('已分配')),mg(tr('结余')),mg(tr('缺口'))]];
  const compare=[[tr('目标步骤'),productHeader(),tr('步骤'),mg(tr('目标量')),yieldHeader(),tr('实际收率')+' (%)','PMI','E']];
  const draws=[[tr('来源'),tr('中间体'),tr('用于步骤'),mg(tr('纯物质质量'))]];
  for(const r of book.balances)for(const d of r.draws)draws.push([r.s.no,item(r.product),d.s.no,value(d.mg)]);
  for(const r of book.balances)split.push([r.s.no,item(r.product),value(r.available),
    r.draws.map(d=>d.s.no+' → '+(d.mg==null?'—':compact(d.mg,4))).join('  /  '),value(r.known),value(r.left),value(r.shortage)]);
  for(const r of book.routes)compare.push([r.s.no,item(r.product),r.order.join(', '),value(r.mass),
    value(r.cumulative),value(r.actual),value(r.pmi),value(r.ef)]);
  for(const s of book.all){
    const cfg=flow.options.get(s.id);
    inputs.push([s.no,equation(s),modeName(s),item(chosenProduct(s,flow)),cleanNumber(cfg.yield),cleanNumber(cfg.extra)]);
  }
  for(const e of plan.external)feeds.push([item(e.row),[...new Set(e.steps)].sort((a,b)=>a-b).join(', '),value(e.mmol),value(e.mg)]);
  for(const s of plan.order){
    const d=plan.details.get(s.id),cfg=flow.options.get(s.id),m=d.metrics;
    for(const f of d.feeds){
      steps.push([s.no,item(f.row),f.source?stepName(byId.get(f.source)):feedHeader(),
        value(f.mmol),value(f.mg),value(f.weigh),value(f.ml)]);
    }
    links.push([s.no,item(d.product),d.consumers.map(c=>ord(c.step)).sort((a,b)=>a-b).join(', ')||tr('目标'),
      value(d.mmol),value(d.mass),value(m.actual),value(Math.max(0,d.shortage))]);
    metrics.push([s.no,item(d.product),d.yield,value(m.yield),value(m.ae),value(m.rme),value(m.pmi),value(m.ef),cleanNumber(cfg.extra)]);
  }
  return {feeds,steps,links,split,compare,metrics,inputs,draws};
}
export function showPlan(ui,h){
  const {app,ed}=ui;
  if(ui.modal||ed.drag||ui.editLocked)return;
  app.commitInput();
  if(app.history.pending)return;
  const state=app.documentState(),doc=ui.doc;
  const {steps,partial}=planningSteps(doc,ed.currentScene());
  if(!steps.length)return ui.toast(partial?tr('部分项目未检查。请拆分大图或单独核对反应步骤。'):tr('请先选择一根直反应箭头。'),'info');
  const flow=restoreFlow(doc,steps),ready=steps.filter(s=>s.ready);
  const btn=(label,onclick,css='btn small')=>h('button',{type:'button',class:css,onclick},label);
  const box=(text,other={})=>h('input',{type:'checkbox','aria-label':text,...other});
  const options=(el,items,v)=>{
    el.replaceChildren(...items.map(([value,name])=>h('option',{value},name)));
    el.value=String(v);el.disabled=items.length<2;
    return el;
  };
  const list=(label,items,v,fn)=>options(h('select',{'aria-label':label,onchange:e=>fn(e.target.value)}),items,v);
  const field=(label,value,fn,css='')=>h('input',{type:'text',inputmode:'decimal',spellcheck:'false',
    maxlength:20,class:css,'aria-label':label,value,oninput:e=>{fn(e.target.value);render();}});
  const goal=list(tr('目标步骤'),ready.map(s=>[s.id,stepName(s)]),flow.goal,v=>{flow.goal=+v;render();});
  const amount=field(tr('目标量'),flow.amount,v=>flow.amount=v,'target');
  const unit=list(tr('单位'),['mg','g','mmol'].map(k=>[k,k]),flow.unit,v=>{flow.unit=v;render();});
  const ratios=box(tr('按实投比例'),{checked:flow.ratios,onchange:()=>{flow.ratios=ratios.checked;render();}});
  const summary=h('output',{class:'plan-total'}),msg=h('div',{class:'plan-message',role:'status'});
  const params=h('div',{class:'plan-params'},h('label',{},tr('目标步骤'),goal),
    h('label',{},tr('目标量'),amount),unit,h('label',{},ratios,tr('按实投比例')),summary);
  const tableHead=cells=>h('thead',{},h('tr',{},cells.map(c=>h('th',{scope:'col'},c))));
  const chain=h('tbody',{}),view=h('div',{class:'plan-view'}),tabs=h('div',{class:'plan-tabs'});
  const top=h('div',{class:'plan-steps'},h('table',{},tableHead([tr('步骤'),productHeader(),yieldHeader(),tr('反应物来源'),
    h('span',{title:metricHelp()},extraHeader())]),chain));
  const confirmed=box(tr('同时保存计量表'),{onchange:()=>render()});
  const confirmation=h('label',{class:'plan-confirm'},confirmed,tr('同时保存计量表'));
  const hint=h('div',{class:'plan-hint'}),notice=h('div',{class:'plan-note'});
  const labels={feeds:feedHeader(),steps:tr('分步用量'),links:tr('产物与中间体'),split:tr('分支用量'),compare:tr('路线比较'),metrics:tr('质量指标')};
  const alert=btn('',()=>{active='split';results();},'plan-alert');
  const exportButton=btn(tr('导出 TSV…'),write);
  const actions=h('div',{class:'plan-actions'},confirmation,notice,exportButton);
  const body=h('div',{class:'plan-panel'},params,top,msg,alert,tabs,view,hint,actions);
  let active='feeds',sheets,writing=false,confirmedSet='';
  const sources=[],lines=new Map();
  for(const [id,label] of Object.entries(labels)){
    tabs.append(btn(label,()=>{active=id;results();},'plan-tab'));
  }
  const buttons=[{label:tr('关闭')}];
  if(doc.routePlans?.length&&!ui.embed)buttons.push({label:tr('移除方案'),run:()=>commit(true)});
  if(!ui.embed)buttons.push({label:tr('保存方案'),primary:true,run:()=>commit(false)});
  if(!ready.length){
    for(const el of [params,top.querySelector('thead'),tabs,view,hint,actions,msg])el.hidden=true;
  }
  const done=ui.openModal(tr('多步反应投料'),body,buttons,{wide:true});
  const owner=ui.modal,apply=owner.dlg._primary;
  const open=()=>ui.modal===owner&&app.documentCurrent(state);
  function inspect(s){
    if(!open()||writing)return;
    ui.closeModal();owner.resolve();revealRefs(ui,s.refs);
    ui.showAnalysis('reaction',s);
  }
  function fillSources(reset=false){
    for(const {s,r,select} of sources){
      const found=supplies(steps,flow,s,r),cfg=flow.options.get(s.id);
      const v=cfg.feeds.get(r.key);
      const opts=[[0,feedHeader()],...found.map(t=>[t.id,stepName(t)])];
      if(v&&!found.some(t=>t.id===v))opts.push([v,tr('请重选')]);
      options(select,opts,v);
      select.setAttribute('aria-invalid',String(v>0&&!found.some(t=>t.id===v)));
    }
    if(reset){confirmed.checked=false;render();}
  }
  for(const s of steps){
    const cfg=flow.options.get(s.id),name=stepName(s);
    const edit=btn(name,()=>inspect(s),'plan-open');
    edit.title=tr('反应计量表…');edit.setAttribute('aria-label',name+' '+edit.title);
    const caption=h('td',{class:'plan-title'},edit,
      h('small',{},modeName(s)),h('div',{class:'plan-eq'},equation(s)));
    const row=h('tr',{},caption);
    if(!s.ready){
      row.append(h('td',{colspan:3,class:'warntext'},s.result?.state==='coeff'?tr('系数应为 1 至 999999 的整数'):s.reason||s.imbalance||tr('请核对计量表')),
        h('td',{},btn(tr('反应计量表…'),()=>inspect(s))));
    }else{
      const product=list(name+' '+productHeader(),s.outputs.map(r=>[r.key,item(r)]),cfg.product,v=>{cfg.product=v;fillSources(true);});
      const y=field(name+' '+yieldHeader(),cfg.yield,v=>cfg.yield=v);
      const extra=field(name+' '+extraHeader(),cfg.extra,v=>cfg.extra=v);extra.title=metricHelp();
      const feed=s.inputs.map(r=>{
        const select=list(name+' '+item(r),[],0,v=>{cfg.feeds.set(r.key,+v);render();});
        sources.push({s,r,select});
        return h('label',{class:'plan-feed'},h('span',{},item(r)),select);
      });
      row.append(h('td',{},product),h('td',{},y),h('td',{},feed),h('td',{},extra));
    }
    lines.set(s.id,row);chain.append(row);
  }
  function results(){
    notice.hidden=active==='split'||active==='compare';
    const keys=Object.keys(labels);
    [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(keys[i]===active)));
    view.replaceChildren();hint.textContent='';
    if(!sheets)return;
    const [heads,...data]=sheets[active];
    if(active==='split'&&!data.length)hint.textContent=tr('请先为中间体选择来源步骤。');
    const format=(x,i)=>{
      if(x==='')return '—';
      if(typeof x!=='number'||i===0)return x;
      if(active==='metrics'&&i>=2&&i<=5||active==='compare'&&i>=4&&i<=5)return percentage(x);
      if(['metrics','compare'].includes(active)&&(i===6||i===7))return x<100&&x>=.01?decimals(x,2):compact(x,3);
      return compact(x,4);
    };
    const values=data.map(row=>h('tr',{},row.map((x,i)=>h('td',{title:x,class:active==='split'&&i===6&&x>0?'warntext':''},format(x,i)))));
    view.append(h('table',{},tableHead(heads),h('tbody',{},values)));
    if(active==='metrics')hint.textContent=metricHelp()+' E = PMI − 1';
    if(active==='compare')hint.textContent=routeHelp();
    if(active==='split'&&data.length)hint.textContent=splitHelp();
  }
  function render(){
    let plan=null,book;sheets=null;alert.hidden=true;
    try{
      plan=routeDemand(steps,flow);
      book=portfolio(steps,flow,plan);
      sheets=planSheets(plan,flow,book);
      const short=book.balances.filter(r=>r.shortage>0);
      if(short.length){
        const r=short[0];
        alert.hidden=false;
        alert.textContent=item(r.product)+'  '+tr('缺口')+' '+(r.complete?'':'≥ ')+compact(r.shortage,4)+' mg'+
          (short.length>1?'  (+'+(short.length-1)+')':'')+'    ›';
      }
      msg.textContent='';
    }catch(e){plan=null;msg.textContent=e.message;}
    for(const s of steps)lines.get(s.id).classList.toggle('plan-goal',s.id===flow.goal);
    const preview=book?.all.filter(s=>!s.saved)||[];
    const current=preview.map(s=>s.id).join(',');
    if(current!==confirmedSet){confirmedSet=current;confirmed.checked=false;}
    confirmation.hidden=!preview.length||!!ui.embed;
    if(apply)apply.disabled=!plan||!!preview.length&&!confirmed.checked||writing;
    exportButton.disabled=!plan||writing;
    notice.textContent=plan&&plan.order.length<steps.length?tr('已计入 {0} / {1} 步',plan.order.length,steps.length):'';
    summary.textContent=plan?(displayFormula(plan.details.get(flow.goal).product.formula)+
      (plan.cumulative!=null?'   '+tr('总收率')+' '+percent(plan.cumulative):'')):'';
    results();
  }
  function commit(remove){
    if(!open()||writing||app.history.pending||ui.embed)return false;
    const update=remove?{routePlans:[]}:plannedRecord(doc,steps,flow,confirmed.checked);
    app.history.run(()=>{Object.assign(doc,update);doc.touchGeometry();});
    ed.requestRender();ui.refresh();
  }
  async function write(){
    if(!open()||!sheets||writing)return;
    const step=steps.find(s=>s.id===flow.goal);
    const rows=[[tr('目标步骤'),productHeader(),tr('目标量'),tr('单位'),tr('按实投比例')],
      [step.no,item(chosenProduct(step,flow)),cleanNumber(flow.amount),flow.unit,Number(flow.ratios)],[],...sheets.inputs];
    for(const [id,label] of Object.entries(labels))rows.push([],[label],...sheets[id]);
    rows.push([],...sheets.draws,[],[metricHelp()],[splitHelp()],[routeHelp()]);
    writing=true;render();
    try{
      const ok=await app.queueFileSave({title:tr('导出'),defaultName:'OpenDraw-route.tsv',
        filters:[{DisplayName:'TSV',Pattern:'*.tsv'}],data:tabular(rows),protectOwner:true});
      if(ok&&open())ui.toast(tr('已导出')+' TSV','ok',null,2500,{modal:owner});
    }catch(e){if(open())ui.toast(e.message,'err',null,0,{modal:owner});}
    finally{writing=false;if(open())render();}
  }
  fillSources();render();return done;
}
