// Multi-step material flow. All internal amounts are mmol (mass in mg).
// A demand travels upstream only after all consumers of that product have
// been visited. A shared intermediate is counted once at its producer.
import {tr} from './locale-core.js';
import {routeReview} from './route-review.js';
import {balance,evaluate,coefficient} from './stoichiometry.js';
import {recordDeclaration} from './record-declarations.js';
import {recordPtGeometry} from './pt-geometry.js';
import {chemicalIndex} from './series-compare.js';
import {documentMeasurements,readMeasurements} from './worksheet-data.js';
import {readRoutePlans} from './route-plan-data.js';

const key=ids=>[...ids].sort((a,b)=>a-b).join(',');
const positive=x=>Number.isFinite(x)&&x>0;
const equal=(a,b)=>a.key===b.key||!!a.identity&&a.identity===b.identity;
export const cleanNumber=v=>String(v??'').trim().replace(',','.');
function scalar(v,zero=false){
  const s=cleanNumber(v);
  if(s.length>20||!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d{1,2})?$/i.test(s))return NaN;
  const n=Number(s);
  return n<=1e12&&(zero?n>=0:n>0)?n:NaN;
}
function fail(msg){throw Error(msg);}
export function planningSteps(doc,scene){
  const review=routeReview(doc,scene,{details:true}),cache=new Map();
  const steps=review.steps.map((s,i)=>{
    const rows=(s.work||[]).filter(r=>r.role!=='omit').map(r=>{
      const k=key(r.atoms);
      if(!cache.has(k)){
        const declared=r.atoms.some(id=>{
          const rec=doc.records.get(doc.atoms.get(id)?.rec);
          return recordDeclaration(rec)||recordPtGeometry(rec);
        });
        const index=r.mass&&!declared&&chemicalIndex(doc,r);
        cache.set(k,index&&!index.uncertain?index.smiles:null);
      }
      return {...r,key:k,identity:cache.get(k)};
    });
    let result=evaluate(rows),fitted=false;
    if(!s.saved&&result.state==='unbalanced'){
      const coeff=balance(rows);
      if(coeff){
        rows.forEach((r,i)=>r.coeff=String(coeff[i]));
        result=evaluate(rows);fitted=true;
      }
    }
    const inputs=rows.filter(r=>r.role==='in'),outputs=rows.filter(r=>r.role==='out');
    const ready=['ok','number','amount'].includes(result.state);
    return {...s,no:i+1,ready,fitted,inputs,outputs,result};
  });
  return {steps,partial:review.partial};
}
export function flowOptions(steps){
  const ready=steps.filter(s=>s.ready);
  const options=new Map();
  for(const s of ready){
    const reused=s.outputs.filter(r=>ready.some(t=>t!==s&&t.inputs.some(a=>a.key===r.key)));
    const product=reused.length===1?reused[0]:s.outputs[0];
    options.set(s.id,{product:product.key,yield:'100',extra:'',feeds:new Map(s.inputs.map(r=>[r.key,0]))});
  }
  for(const s of ready){
    for(const input of s.inputs){
      const same=ready.filter(t=>t!==s&&options.get(t.id).product===input.key);
      if(same.length===1)options.get(s.id).feeds.set(input.key,same[0].id);
    }
  }
  const used=new Set([...options.values()].flatMap(o=>[...o.feeds.values()]));
  return {goal:ready.filter(s=>!used.has(s.id)).at(-1)?.id||ready.at(-1)?.id||0,
    amount:'1',unit:'g',ratios:false,options};
}
export const chosenProduct=(s,flow)=>s.outputs.find(r=>r.key===flow.options.get(s.id)?.product);
export function supplies(steps,flow,s,input){
  return steps.filter(t=>t.ready&&t.id!==s.id&&chosenProduct(t,flow)&&equal(chosenProduct(t,flow),input));
}
export function restoreFlow(doc,steps){
  const saved=readRoutePlans(doc.routePlans,documentMeasurements(doc)),flow=flowOptions(steps);
  if(!saved.length)return flow;
  for(const p of saved){
    const step=steps.find(s=>s.id===p.step);
    if(!step?.ready||!step.outputs.some(r=>r.key===p.product))return flowOptions(steps);
    flow.options.set(p.step,{product:p.product,yield:p.yield,extra:p.extra,feeds:new Map(p.feeds.map(f=>[f.input,f.source]))});
    if(p.target)Object.assign(flow,{goal:p.step,amount:p.target,unit:p.unit,ratios:p.ratios});
  }
  return flow;
}
// Only an explicit request to save the reviewed reactions may promote
// a geometric preview to a worksheet. Preserve unrelated steps and reject
// changes to existing materials rather than rebuilding the entire file.
export function plannedRecord(doc,steps,flow,confirmPreview=false){
  const result=routeDemand(steps,flow);
  const preview=portfolio(steps,flow,result).all.filter(s=>!s.saved);
  if(preview.length&&!confirmPreview)fail(tr('请先保存参与步骤的计量表'));
  const measurements=new Map(doc.measurements),stored=documentMeasurements(doc);
  if(preview.length){
    const rows=[];
    for(const s of preview){
      if([...measurements.values()].some(m=>m.step===s.id))fail(tr('文档已变化，请重新打开'));
      for(const r of [...s.inputs,...s.outputs])rows.push({step:s.id,ids:[...r.atoms],
        role:r.role,coeff:r.coeff,amount:'',unit:'mg',strength:'',purity:'100'});
    }
    const added=readMeasurements(doc,rows);
    if(added.size!==rows.length||added.size+measurements.size>4096||
      [...measurements.values(),...rows].reduce((n,r)=>n+r.ids.length,0)>100000)
      fail(tr('无法保存计量表，请核对结构和用量'));
    for(const [k,v] of added)measurements.set(k,v);
    stored.push(...rows);
  }
  return {routePlans:saveFlow(doc,steps,flow,stored),measurements};
}
export function saveFlow(doc,steps,flow,stored=documentMeasurements(doc)){
  const result=routeDemand(steps,flow);
  const rows=portfolio(steps,flow,result).all.map(s=>{
    const cfg=flow.options.get(s.id);
    return {step:s.id,product:cfg.product,yield:cleanNumber(cfg.yield),extra:cleanNumber(cfg.extra),
      ...(result.details.has(s.id)?{}:{branch:true}),
      target:s.id===flow.goal?cleanNumber(flow.amount):'',unit:flow.unit,ratios:flow.ratios,
      feeds:s.inputs.map(x=>({input:x.key,source:cfg.feeds.get(x.key)||0}))};
  });
  const kept=readRoutePlans(rows,stored);
  if(!kept.length)fail(tr('请先保存参与步骤的计量表'));
  return kept;
}
function massAsCharged(row,q){
  if(['mg','g'].includes(row.unit))return scalar(row.amount)*(row.unit==='g'?1000:1);
  // A molarity defines solute mass, not solution mass. The remainder must
  // be provided explicitly in "other inputs", including solvent and water.
  return q.mmol*row.mass;
}
export function stepMetrics(step,product,other){
  const out={};
  if(!step.ready||!product)return out;
  const reactants=step.inputs.reduce((s,r)=>s+coefficient(r.coeff)*r.mass,0);
  out.ae=100*coefficient(product.coeff)*product.mass/reactants;
  const {state,byRow}=step.result;
  if(state!=='ok')return out;
  const q=byRow.get(product);
  if(!Number.isFinite(q?.yield)||q.yield<0||q.yield>100+1e-8)return out;
  out.actual=q.mmol;out.yield=q.yield;
  const mass=q.mmol*product.mass;
  const active=step.inputs.reduce((s,r)=>s+byRow.get(r).mmol*r.mass,0);
  out.rme=100*mass/active;
  const extra=scalar(other,true);
  if(mass>0&&Number.isFinite(extra)){
    const charged=step.inputs.reduce((s,r)=>s+massAsCharged(r,byRow.get(r)),0);
    out.pmi=(charged+extra*1000)/mass;
    out.ef=Math.max(0,out.pmi-1);
  }
  return out;
}
// Allocate pure mass recorded in worksheets, independent of the scale
// chosen for a future synthesis. Unknown quantities are not zeros.
function allocation(all,flow){
  const entries=new Map();
  for(const s of all){
    const product=chosenProduct(s,flow);
    const n=s.result.byRow.get(product)?.mmol;
    entries.set(s.id,{s,product,available:Number.isFinite(n)?n*product.mass:null,draws:[]});
  }
  for(const s of all){
    for(const input of s.inputs){
      const src=flow.options.get(s.id).feeds.get(input.key);
      if(!src)continue;
      const n=s.result.byRow.get(input)?.mmol;
      entries.get(src).draws.push({s,input,mg:Number.isFinite(n)?n*input.mass:null});
    }
  }
  const list=[...entries.values()].filter(r=>r.draws.length);
  for(const r of list){
    r.draws.sort((a,b)=>a.s.no-b.s.no);
    r.known=r.draws.reduce((a,d)=>a+(d.mg??0),0);
    r.complete=r.draws.every(d=>d.mg!=null);
    if(r.available!=null){
      const delta=r.available-r.known,eps=1e-10*Math.max(r.available,r.known);
      if(r.complete)r.left=delta>eps?delta:0;
      if(r.complete||delta < -eps)r.shortage=delta < -eps?-delta:0;
    }
  }
  return list;
}
// Route-level mass intensity per mg of pure isolated product. Scale each
// upstream worksheet to exactly the fraction consumed. Subtract each
// transferred pure material only once, retaining any carrier or impurity.
function intensities(plan){
  const pmi=new Map();
  let fraction=1;
  for(const s of plan.order){
    const d=plan.details.get(s.id),m=d.metrics;
    let n=m.pmi;
    fraction*=m.yield/100;
    for(const f of d.feeds)if(f.source){
      const q=s.result.byRow.get(f.row);
      fraction*=s.result.limit/q?.scale;
      n+=(pmi.get(f.source)-1)*q?.mmol*f.row.mass/(m.actual*d.product.mass);
    }
    pmi.set(s.id,n);
  }
  const total=pmi.get(plan.order.at(-1).id);
  return {actual:plan.linear&&Number.isFinite(fraction)?fraction*100:null,
    ...(Number.isFinite(total)?{pmi:total,ef:Math.max(0,total-1)}:{})};
}
export function portfolio(steps,flow,current=routeDemand(steps,flow)){
  const ready=steps.filter(s=>s.ready);
  const used=new Set(ready.flatMap(s=>[...flow.options.get(s.id).feeds.values()]));
  const all=[...current.order],seen=new Set(current.details.keys()),routes=[];
  for(const s of ready){
    if(used.has(s.id)&&s.id!==flow.goal)continue;
    // A comparison always uses the same target unit and amount. A missing
    // measured feed ratio in a different route must not change this plan.
    const opts={...flow,goal:s.id};
    let plan;
    if(s.id===flow.goal)plan=current;
    else plan=routeDemand(steps,{...opts,ratios:false});
    for(const t of plan.order)if(!seen.has(t.id)){seen.add(t.id);all.push(t);}
    const last=plan.details.get(s.id);
    routes.push({s,product:last.product,order:plan.order.map(r=>r.no),mass:last.mass,
      cumulative:plan.cumulative,...intensities(plan)});
  }
  if(seen.size!==ready.length)fail(tr('中间体来源形成循环，请调整来源'));
  return {all,routes,balances:allocation(all,flow)};
}
export function routeDemand(steps,flow){
  const byId=new Map(steps.map(s=>[s.id,s])),goal=byId.get(flow.goal);
  if(!goal?.ready||!['g','mg','mmol'].includes(flow.unit))fail(tr('请选择已配平的目标步骤'));
  const visiting=new Set(),done=new Set(),order=[],details=new Map();
  let linear=true;
  function visit(s){
    if(visiting.has(s.id))fail(tr('中间体来源形成循环，请调整来源'));
    if(done.has(s.id)){linear=false;return;}
    const cfg=flow.options.get(s.id),product=chosenProduct(s,flow);
    if(!s.ready||!cfg||!product)fail(tr('请核对各步的主产物'));
    const y=scalar(cfg.yield);
    if(!positive(y)||y>100)fail(tr('计划收率须大于 0 且不超过 100%'));
    if(cleanNumber(cfg.extra)&&!Number.isFinite(scalar(cfg.extra,true)))fail(tr('其他投料须为非负数'));
    visiting.add(s.id);
    let count=0;
    for(const input of s.inputs){
      const id=cfg.feeds.get(input.key);
      if(id===0)continue;
      const t=byId.get(id),prior=t&&chosenProduct(t,flow);
      if(!t?.ready||!prior||!equal(input,prior))fail(tr('中间体与所选来源不匹配'));
      if(++count>1)linear=false;
      visit(t);
    }
    details.set(s.id,{product,mmol:0,feeds:[],yield:y,metrics:stepMetrics(s,product,cfg.extra),consumers:[]});
    visiting.delete(s.id);done.add(s.id);order.push(s);
  }
  visit(goal);
  const amount=scalar(flow.amount);
  if(!positive(amount))fail(tr('请输入大于 0 的目标量'));
  const end=details.get(goal.id);
  end.mmol=flow.unit==='mmol'?amount:amount*(flow.unit==='g'?1000:1)/end.product.mass;
  const external=new Map();
  let fraction=1;
  for(const s of [...order].reverse()){
    const cfg=flow.options.get(s.id),d=details.get(s.id);
    const scale=d.mmol*100/(coefficient(d.product.coeff)*d.yield);
    if(!positive(scale)||scale>1e15)fail(tr('用量超出计算范围，请检查单位和收率'));
    fraction*=d.yield/100;
    d.mass=d.mmol*d.product.mass;
    if(Number.isFinite(d.metrics.actual))d.shortage=d.mmol-d.metrics.actual;
    for(const input of s.inputs){
      const id=cfg.feeds.get(input.key),q=s.result.byRow.get(input);
      let factor=1;
      if(flow.ratios){
        if(s.result.state!=='ok'||!positive(q?.scale)||!positive(s.result.limit))fail(tr('按实投比例计算需要各步完整的反应物用量'));
        factor=q.scale/s.result.limit;
        if(id&&Math.abs(factor-1)>1e-8)linear=false;
      }
      const mmol=scale*coefficient(input.coeff)*factor,mg=mmol*input.mass;
      if(!positive(mg)||mg>1e18)fail(tr('用量超出计算范围，请检查单位和收率'));
      const entry={source:id,row:input,mmol,mg,factor};
      if(input.unit==='mL'&&positive(scalar(input.strength)))entry.ml=mmol/scalar(input.strength);
      if(['mg','g'].includes(input.unit)&&positive(scalar(input.purity))&&+cleanNumber(input.purity)<=100)entry.weigh=mg*100/scalar(input.purity);
      d.feeds.push(entry);
      if(id){
        const out=details.get(id);
        out.mmol+=mmol;out.consumers.push({step:s.id,mmol,input});
      }else{
        // Don't combine a pair based on formula or an unassigned stereocentre.
        const k=input.identity?'SMI:'+input.identity:'ID:'+input.key;
        if(!external.has(k))external.set(k,{row:input,mmol:0,mg:0,steps:[]});
        const total=external.get(k);total.mmol+=mmol;total.mg+=mg;total.steps.push(s.no);
      }
    }
  }
  return {order,details,external:[...external.values()],linear,cumulative:linear?fraction*100:null};
}
