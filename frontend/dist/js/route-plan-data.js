// Native planning inputs only. Index on a step and the full atom set,
// never a mutable formula, ordinal, caption or arbitrary SDF property.
// If any role or membership no longer matches its saved worksheet the plan
// must be recalculated. Results and generated material identities are transient.
const key=ids=>[...ids].sort((a,b)=>a-b).join(',');
const decimal=s=>typeof s==='string'&&s.length<=20&&/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d{1,2})?$/i.test(s)&&Number(s)<=1e12;
const known=(object,keys)=>object&&Object.keys(object).every(k=>keys.includes(k));
export function readRoutePlans(plans,measurements){
  if(!Array.isArray(plans)||!plans.length||plans.length>96)return [];
  const groups=new Map(),selected=new Map(),out=[];
  for(const row of measurements){
    if(row.role==='omit')continue;
    if(!groups.has(row.step))groups.set(row.step,new Map());
    groups.get(row.step).set(key(row.ids),row);
  }
  let goals=0;
  for(const p of plans){
    if(!known(p,['step','product','yield','extra','target','unit','feeds','ratios','branch'])||p.branch!==undefined&&p.branch!==true||
       !Number.isSafeInteger(p.step)||p.step<=0||selected.has(p.step)||!groups.has(p.step)||
       !decimal(p.yield)||+p.yield<=0||+p.yield>100||p.extra!==''&&!decimal(p.extra)||
       !['mg','g','mmol'].includes(p.unit)||p.target!==''&&(!decimal(p.target)||+p.target<=0)||
       typeof p.ratios!=='boolean'||!Array.isArray(p.feeds)||!p.feeds.length||p.feeds.length>64)return [];
    const rows=groups.get(p.step),product=rows.get(p.product);
    if(product?.role!=='out')return [];
    const used=new Set(),feeds=[];
    for(const f of p.feeds){
      if(!known(f,['input','source'])||rows.get(f.input)?.role!=='in'||used.has(f.input)||
         !Number.isSafeInteger(f.source)||f.source<0||f.source===p.step)return [];
      used.add(f.input);feeds.push({input:f.input,source:f.source});
    }
    if(used.size!==[...rows.values()].filter(r=>r.role==='in').length)return [];
    selected.set(p.step,feeds);
    if(p.target)goals++;
    out.push({step:p.step,product:p.product,yield:p.yield,extra:p.extra,target:p.target,
      unit:p.unit,feeds,ratios:p.ratios,...(p.branch?{branch:true}:{})});
  }
  if(goals!==1||out.some(r=>r.ratios!==out[0].ratios))return [];
  const visiting=new Set(),visited=new Set();
  function valid(step){
    if(visiting.has(step)||!selected.has(step))return false;
    if(visited.has(step))return true;
    visiting.add(step);visited.add(step);
    for(const {source} of selected.get(step))if(source&&!valid(source))return false;
    visiting.delete(step);return true;
  }
  // Older plans always contained exactly one upstream graph. Additional
  // branches must be tagged explicitly and form an acyclic graph too.
  if(!valid(out.find(p=>p.target).step)||out.some(p=>visited.has(p.step)===!!p.branch))return [];
  return out.every(p=>valid(p.step))?out:[];
}
