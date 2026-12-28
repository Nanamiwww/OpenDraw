import {tr} from './locale-core.js';
import {quantumNumber as num} from './display-precision.js';
import {orbitalError,solventLabel,frontierTitle} from './orbital-data.js';
import {eligibleReference,differences,fragmentComparison,energyChart,comparisonLabel,comparisonText,comparisonRange,energyDisplay as fixed} from './orbital-session.js';
import {hartreeUnit} from './calculation-report.js';
export {fixed};
export function comparison(h,rows,save){
  const actions=rows.some(r=>r.action);
  const cells=(tag,items)=>h('tr',{},...items.map(x=>h(tag,{},x)));
  const table=h('table',{class:'mo-table'},h('thead',{},cells('th',['#',tr('结构'),tr('方法'),tr('介质'),h('span',{title:tr('总电荷')},'q'),h('span',{title:tr('自旋多重度')},'2S + 1'),
    tr('轨道能级'),'εᵢ / eV','εᵢ₊₁ / eV','Δε / eV',h('span',{},'E / ',hartreeUnit(h)),...(actions?['']:[])])),
    h('tbody',{},...rows.map((r,i)=>cells('td',[i+1,comparisonLabel(r),[r.method,r.stage].filter(Boolean).join(' · ')||'—',r.medium||'—',
      Number.isInteger(r.charge)?String(r.charge).replace('-','−'):'—',Number.isInteger(r.multiplicity)?r.multiplicity:'—',r.title||'HOMO–LUMO',
      ...[r.homo,r.lumo,r.gap].map(fixed),num(r.energy,6),...(actions?[r.action||'']:[])]))));
  for(const [i,r] of rows.entries()){
    table.tBodies[0].rows[i].cells[0].title=[comparisonLabel(r),r.medium,r.title].filter(Boolean).join('  ');
  }
  const excluded=rows.filter(r=>r.candidate).length;
  const ref=h('select',{'aria-label':tr('基准行')},h('option',{value:''},tr('选择基准行')));
  const element=h('select',{'aria-label':tr('按元素汇总')},h('option',{value:''},tr('按元素汇总')));
  for(const [i,r] of rows.entries())if(eligibleReference(r))ref.append(h('option',{value:i},'#'+(i+1)+'  '+comparisonLabel(r)+'  '+r.medium));
  const elements=new Set(rows.filter(r=>!r.candidate).flatMap(r=>Object.keys(r.elementSums||{})));
  for(const symbol of elements)element.append(h('option',{value:symbol},'Σq ('+symbol+')'));
  const fragmentOption=h('option',{value:'fragment',disabled:true},tr('片段电荷'));
  if(ref.options.length>2)element.append(fragmentOption);
  const mapBox=h('div',{class:'mo-fragment-map',hidden:true}),mapping=new Map(),inputs=new Map();
  const opts=()=>({ref:ref.value===''?null:rows[Number(ref.value)],element:element.value==='fragment'?'':element.value,
    fragment:element.value==='fragment'?mapping:null});
  const hint=h('div',{class:'note'});
  function prepare(){
    const baseline=opts().ref;
    fragmentOption.disabled=!baseline;
    if(!baseline&&element.value==='fragment')element.value='';
    const enabled=!!baseline&&element.value==='fragment';
    mapBox.hidden=!enabled;mapBox.replaceChildren();mapping.clear();inputs.clear();
    if(enabled){
      const help=h('p',{class:'hint'},tr('按基准行的元素顺序输入对应的原子序号。留空的行不比较。'));
      mapBox.append(help);
      const groups=new Map();
      for(const [i,r] of rows.entries())if(r.atomCharges&&r.orderToken&&differences(r,baseline).matched){
        if(!groups.has(r.orderToken))groups.set(r.orderToken,[]);
        groups.get(r.orderToken).push(i+1);
      }
      const sorted=Array.from(groups).sort(([a],[b])=>Number(b===baseline.orderToken)-Number(a===baseline.orderToken));
      for(const [token,ids] of sorted){
        const name=(token===baseline.orderToken?tr('基准行')+'  ':'')+ids.map(i=>'#'+i).join(', ');
        const input=h('input',{type:'text',maxlength:1500,placeholder:'1–3, 7','aria-label':tr('原子序号')+'  '+name});
        const symbols=h('span',{class:'hint'});
        mapBox.append(h('label',{},h('span',{},name),input,symbols));
        inputs.set(token,{input,symbols});
        input.oninput=()=>{mapping.set(token,input.value);update();};
      }
    }
    update();
  }
  const update=()=>{
    const {ref:baseline,element:symbol,fragment}=opts();
    let invalid=false;
    table.classList.toggle('mo-deltas',!!baseline||!!symbol);
    const head=table.tHead.rows[0],list=table.tBodies[0].rows;
    for(const el of table.querySelectorAll('.mo-difference'))el.remove();
    const add=(row,tag,values)=>{for(const value of values)row.append(h(tag,{class:'mo-difference'},value));};
    if(baseline)add(head,'th',['Δ(Δε) / eV','ΔE / Eₕ']);
    if(symbol)add(head,'th',['Σq('+symbol+') / e',...(baseline?['Δq / e']:[])]);
    if(fragment)add(head,'th',['Σq / e','Δq / e']);
    rows.forEach((r,i)=>{
      const d=differences(r,baseline,symbol);
      if(baseline)add(list[i],'td',[num(d.gap,3),num(d.energy,6)]);
      if(symbol)add(list[i],'td',[num(d.q,3),...(baseline?[num(d.dq,3)]:[])]);
      if(fragment){
        const f=fragmentComparison(r,baseline,fragment),entry=inputs.get(r.orderToken);
        if(f.invalid)invalid=true;
        if(entry&&d.matched){
          entry.input.setAttribute('aria-invalid',String(!!f.invalid&&!!entry.input.value.trim()));
          entry.symbols.textContent=f.invalid&&entry.input.value.trim()?tr('请核对原子序号和元素顺序。'):f.symbols||'';
        }
        add(list[i],'td',[num(f.q,3),num(f.dq,3)]);
      }
    });
    exportTable.disabled=invalid||excluded===rows.length;
    exportTable.dataset.empty=String(exportTable.disabled);
    hint.textContent=baseline?tr('仅比较同条件结果。总能量差仅用于同一分子。'):'';
    table.parentElement.scrollLeft=table.parentElement.scrollWidth;
  };
  ref.onchange=element.onchange=prepare;
  const exportTable=h('button',{type:'button',class:'btn small',onclick:()=>{
    const text=comparisonText(rows,opts());
    if(text)save(text);
  }},tr('导出 TSV…'));
  exportTable.disabled=excluded===rows.length;
  exportTable.classList.add('mo-export-comparison');
  exportTable.dataset.empty=String(exportTable.disabled);
  const view=h('details',{class:'mo-details'},h('summary',{},tr('能级对比')+' · '+comparisonRange(rows)),h('div',{class:'mo-scroll'},energyChart(rows)));
  return h('div',{class:'mo-comparison'},h('div',{class:'mo-scroll'},table),
    h('div',{class:'mo-controls mo-reference'},exportTable,ref.options.length>2?ref:null,elements.size?element:null,view),mapBox,hint,
    excluded?h('div',{class:'note'},tr('候选结果仅供预览。对比表导出时会排除 {0} 行。',excluded)):null,
      rows.some(r=>r.massKind==='unreported')?h('div',{class:'note'},
        rows.filter(r=>r.massKind==='unreported').map(r=>r.source).join(', ')+' · '+tr('原文未列出逐原子质量。')):null,
    rows.some(r=>r.review?.length)?h('div',{class:'warntext'},tr('部分输出需核对原文。已限制相关比较。')):null,
    rows.some(r=>r.external)?h('div',{class:'note'},tr('导入结果沿用原计算设置。比较数值前，请核对方法、基组和溶剂。')):null);
}

export function atomicReport(h,model,r,job){
  const head=['#',tr('元素'),'q / e','X / Å','Y / Å','Z / Å'];
  const signed=x=>(x>=0?'+':'−')+Math.abs(x).toFixed(5);
  const cells=(tag,items)=>h('tr',{},...items.map(v=>h(tag,{},String(v))));
  const rows=model.atoms.map(([symbol],i)=>cells('td',[i+1,symbol,signed(r.charges[i]),
    ...(r.optimized?r.xyz[i]:job.atoms[i].xyz).map(x=>x.toFixed(6))]));
  const text=[
    r.engine,'Σq = '+r.charges.reduce((a,x)=>a+x,0).toFixed(5)+' e',
    'μ (x, y, z) = ('+r.dipole.map(v=>signed(v*2.54174647)).join(', ')+') D',
  ];
  return h('div',{class:'mo-atomic'},h('div',{class:'note'},text.join('   ·   ')),
    h('p',{class:'note'},tr('部分电荷随计算方法变化。偶极箭头从负指向正，长度不表示大小。')),
    job.charge?h('p',{class:'note'},tr('带电体系的偶极矩与坐标原点有关。')):null,
    h('div',{class:'mo-scroll'},h('table',{class:'mo-table'},h('thead',{},cells('th',head)),h('tbody',{},...rows))));
}
export async function figure(panels,result,level,{single=-1,transparent=false,width=1440,caption=true,title=''}={}){
  const selected=single<0?panels:[panels[single]];
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const images=selected.map(p=>p.viewer.snapshot(width,transparent));
  const w=images[0].width,h=images[0].height,fs=Math.max(16,Math.round(w*(selected.length===1?.031:.037)));
  if(!w||!h)throw Error(orbitalError('surface'));
  canvas.width=selected.length*w;canvas.height=h+(caption?fs*5:0);
  if(!transparent){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);}
  ctx.textAlign='center';ctx.fillStyle='#212d38';ctx.font='600 '+fs+'px Arial';
  selected.forEach((panel,i)=>{
    ctx.drawImage(images[i],i*w,0);
    if(caption)ctx.fillText(panel.caption(),(i+.5)*w,h+1.1*fs,w*.97);
  });
  if(caption){
    ctx.font=.84*fs+'px Arial';
    const line=title||[result.engine,result.solvent?solventLabel(result.solvent):'gas',
      frontierTitle(result)+' = '+fixed(result.gap)+' eV','|ψ| = '+Number(level)+' a.u.'].join('     ');
    ctx.fillText(line,canvas.width/2,h+3.5*fs,canvas.width*.95);
  }
  const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
  if(!blob)throw Error(orbitalError('surface'));
  return new Uint8Array(await blob.arrayBuffer());
}
export function gridDescription(stats,level){
  if(!stats)return '';
  const {n,step,requested,boundary,integral,kind}=stats;
  const note=[n.join(' × '),'h = '+step.toFixed(3)+' bohr',
    (kind?'∫ρ':'∫|ψ|²')+' = '+integral.toFixed(4)];
  if(step>requested+1e-8)note.push(tr('步长已按容量调整'));
  if(boundary>=level)note.push(tr('等值面触及网格边界'));
  return note.join(' · ');
}
