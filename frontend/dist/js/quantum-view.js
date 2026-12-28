import {tr} from './locale-core.js';
import {tabular} from './analysis.js';
import {rigidFit,internalChange,parseCentres,fragmentData,frontierSpacings,levelDensity} from './quantum-analysis.js';

import {quantumNumber as num} from './display-precision.js';
const units=['','','Å','°','°'];
const select=(h,name,choices)=>h('select',{'aria-label':name},choices.map(([value,label])=>h('option',{value},label)));
const button=(h,title,fn,cls='btn small')=>h('button',{type:'button',class:cls,onclick:fn},title);
const label=(h,text,field)=>h('label',{},text,field);
const toolbar=(h,...items)=>h('div',{class:'q-analysis-tools'},items);
const table=(h,headers,data)=>{
  const row=(tag,values)=>h('tr',{},values.map(v=>h(tag,{},v==null?'—':typeof v==='number'?String(v):v)));
  return h('div',{class:'mo-scroll q-scroll'},h('table',{class:'mo-table'},
    h('thead',{},row('th',headers)),h('tbody',{},data.map(a=>row('td',a)))));
};
export function liveRecord({model,conf,full:r,job,local}){
  return {centres:model.atoms.map(([el],i)=>[el,...model.conformers[conf].xyz[i]]),
    formal:model.imported&&!(['MMFF94s','UFF'].includes(model.method)&&model.charge===model.atoms.reduce((s,a)=>s+a[2],0))?null:model.atoms.map(a=>a[2]),bonds:model.bonds,local,
    engine:r.engine,energy:r.energy,solvent:r.solvent,charge:job.charge,multiplicity:(r.unpaired||0)+1,
    digest:model.sourceDigest||'',candidate:!!(model.unassigned||model.candidate),
    frontiers:(r.beta?[r,r.beta]:[r]).map(b=>[b.homo+1,b.levels[b.homo],b.levels[b.homo+1]]),
    fractional:[r.fractional,r.beta?.fractional]};
}
export function analysisHeader(r){
  const l=r.local;
  return [['Method',r.engine],['Engine SHA-256',l.engineDigest||''],['Source SHA-256',r.digest||''],
    ['Geometry',l.geometry||'',l.source||''],['Charge',r.charge],['Multiplicity',r.multiplicity],
    ['Solvent',r.solvent?'ALPB '+r.solvent:'gas'],['Electronic temperature (K)',l.temperature??''],
    ['Total (Eh)',r.energy],['Reference frame','Calculation centre order, one-based']];
}
export function showSeries(xs,curves,axis,quantity,{floor=0,marks=[]}={}){
  const ns='http://www.w3.org/2000/svg';
  const svg=(tag,attrs,val)=>{
    const el=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
    if(val!=null)el.textContent=String(val);return el;
  };
  const w=687,start=65,end=657,height=163,low=202;
  const chart=svg('svg',{xmlns:ns,viewBox:'0 0 '+w+' 248',width:w,height:248,role:'img','aria-label':quantity});
  const palette=['#195f83','#ac512c'],ink='#27394a';
  const text=(x,y,value,anchor='middle',fill=ink)=>svg('text',{x,y,fill,'font-size':12,'font-family':'Arial, sans-serif','text-anchor':anchor},value);
  chart.append(svg('rect',{width:'100%',height:'100%',fill:'white'}),text(start,20,quantity,'start'));
  let max=floor,min=floor;
  for(const curve of curves)for(const v of curve.ys){min=Math.min(v,min);max=Math.max(v,max);}
  if(!(max>min))max=min+1;
  const x=v=>start+(v-xs[0])*(end-start)/(xs.at(-1)-xs[0]);
  const y=v=>low-(v-min)*height/(max-min);
  for(let i=0;i<=4;i++){
    const v=min+(max-min)*i/4,t=xs[0]+(xs.at(-1)-xs[0])*i/4;
    const tick=n=>Number(n.toPrecision(3)).toString().replace('-','−');
    chart.append(svg('path',{d:'M'+start+' '+y(v)+'H'+end,stroke:'#e2e7ec'}),text(start-9,y(v)+4,tick(v),'end'),text(x(t),221,tick(t)));
  }
  chart.append(svg('path',{d:'M'+start+' '+(low-height)+'V'+low+'H'+end,fill:'none',stroke:ink}),text((start+end)/2,240,axis));
  for(const [j,a] of marks.entries()){
    if(a.value<xs[0]||a.value>xs.at(-1))continue;
    const tag=svg('line',{x1:x(a.value),x2:x(a.value),y1:low-height,y2:low,stroke:palette[j%2],'stroke-dasharray':'3 4',opacity:'.45'});
    tag.append(svg('title',{},a.name));chart.append(tag);
  }
  curves.forEach(({ys,label},k)=>{
    const path=[],color=palette[k%2];
    // Preserve extrema in every screen column even for a narrow line
    // on a large range. The TSV always uses the actual sampling grid.
    for(let i=0;i<xs.length;){
      const bin=Math.floor(x(xs[i])*2);
      let j=i+1,lo=i,hi=i;
      while(j<xs.length&&Math.floor(x(xs[j])*2)===bin){
        if(ys[j]<ys[lo])lo=j;if(ys[j]>ys[hi])hi=j;j++;
      }
      for(const id of new Set([i,Math.min(lo,hi),Math.max(lo,hi),j-1]))
        path.push((path.length?'L':'M')+x(xs[id]).toFixed(2)+' '+y(ys[id]).toFixed(2));
      i=j;
    }
    chart.append(svg('path',{d:path.join(''),fill:'none',stroke:color,'stroke-linejoin':'round','stroke-width':1.85,
      ...(k?{'stroke-dasharray':'5 2'}:{})}));
    if(label){
      const x=end-70*(k+1);
      chart.append(svg('line',{x1:x,x2:x+22,y1:16,y2:16,stroke:color,'stroke-width':2,...(k?{'stroke-dasharray':'5 2'}:{})}),text(x+29,20,label,'start',color));
    }
  });
  return chart;
}

function states(h,r,actions){
  const l=r.local;
  const bands=(l.beta?[l,l.beta]:[l]).map((b,k)=>({...b,homo:r.frontiers[k][0]-1,
    channel:l.beta?(k?'β':'α'):'MO',fractional:!!r.fractional?.[k]}));
  const width=select(h,'σ (eV)',[.05,.10,.15,.20,.30,.50].map(x=>[x,x.toFixed(2)]));width.value='0.15';
  const weight=select(h,tr('权重'),[['state',tr('轨道数')],...(bands.every(b=>b.occupation)?[['electron',tr('占据数')]]:[])]);
  const extent=select(h,tr('能量范围'),[['full',tr('全部能级')],['near',tr('前线附近')]]);
  const bandsOut=h('div',{class:'q-plot'}),exports=h('div',{class:'q-analysis-actions'});
  const name=(b,i)=>{
    const d=i-b.homo;
    if(b.fractional||l.unpaired&&!l.beta)return 'MO '+(i+1);
    return ['H−1','H','L','L+1'][d+1]||'MO '+(i+1);
  };
  const rows=bands.flatMap(b=>frontierSpacings(b).map(({i,gap})=>[b.channel,name(b,i)+' → '+name(b,i+1),i+1,i+2,gap]));
  const header=[tr('通道'),tr('能级'), 'i','i+1','Δε (eV)'];
  const values=table(h,header,rows.map(a=>[...a.slice(0,4),num(a[4],4)]));
  const summary=h('div',{class:'q-analysis-status',role:'status'});
  const draw=()=>{
    const edges=bands.flatMap(b=>[b.levels[b.homo],b.levels[b.homo+1]]);
    const window=extent.value==='near'?[Math.min(...edges)-3,Math.max(...edges)+3]:null;
    const d=levelDensity(bands,{sigma:Number(width.value),weighted:weight.value==='electron',window});
    bandsOut.replaceChildren();exports.replaceChildren();
    if(!d)return;
    const chart=showSeries(d.xs,d.curves,'ε / eV',d.weighted?'DOS / e·eV⁻¹':'DOS / eV⁻¹',
      {marks:edges.map(v=>({value:v,name:num(v,4)+' eV'}))});
    const unit=d.weighted?'electrons':'states';
    const description=document.createElementNS(chart.namespaceURI,'desc');
    description.textContent='Gaussian DOS, σ = '+d.sigma+' eV, ±'+d.cutoff+'σ per orbital, ε ∈ ['+d.min+', '+d.max+'] eV. '+
      d.curves.map(b=>b.label+' ∫ DOS dε = '+b.area+' '+unit).join(', ')+'.';
    chart.prepend(description);
    bandsOut.append(chart);
    summary.textContent='∫ DOS dε   '+d.curves.map(b=>b.label+'   '+num(b.area,3)).join('     ');
    summary.title=tr('每条高斯峰在所选能量范围内积分，保留峰心两侧各 6σ。TSV 另列采样点的梯形积分。')+
      '\nσ = '+d.sigma+' eV   ε ∈ ['+num(d.min,4)+', '+num(d.max,4)+'] eV';
    exports.append(...actions('DOS',()=>[
      ['Distribution','Gaussian'],['σ (eV)',d.sigma],['Weight',weight.value],
      ['Range (eV)',d.min,d.max],['Integral',...d.curves.map(b=>b.area)],
      ['Integral method','Gaussian over selected range, no renormalization'],
      ['Cutoff per orbital (σ)','±'+d.cutoff],['Integral unit',unit],['Density unit',unit+'/eV'],
      ['Channels',...d.curves.map(b=>b.label)],['Grid integral (trapezoid)',...d.curves.map(b=>b.gridArea)],
      [],header,...rows,
      [],['Channel','MO','Energy (eV)','Occupation'],
      ...bands.flatMap(b=>b.levels.map((v,i)=>[b.channel,i+1,v,b.occupation?.[i]??''])),
      [],['Energy (eV)',...d.curves.map(b=>b.label+' / eV')],...d.xs.map((v,i)=>[v,...d.curves.map(b=>b.ys[i])])],chart));
  };
  for(const x of [width,weight,extent])x.onchange=draw;
  draw();
  return [toolbar(h,label(h,'σ (eV)',width),weight,extent,exports),bandsOut,summary,values];
}

function fragment(h,r,actions){
  const l=r.local,n=r.centres.length;
  const input=h('input',{type:'text',class:'q-ids','aria-label':tr('原子序号'),placeholder:'1, 3–5',maxLength:1500});
  const atomList=h('div',{class:'q-atoms'}),summary=h('div',{class:'q-analysis-status',role:'status'});
  const output=h('div',{}),exports=h('div',{class:'q-analysis-actions'});
  const display=()=>{
    const ids=parseCentres(input.value,n),fragment=fragmentData(r.centres,l.charges,ids,r.formal);
    input.setAttribute('aria-invalid',String(!fragment));
    const set=new Set(ids);
    for(const [i,btn] of [...atomList.children].entries())btn.setAttribute('aria-pressed',String(set.has(i)));
    output.replaceChildren();exports.replaceChildren();
    if(!fragment){summary.textContent=tr('请选择原子或输入序号。');return;}
    const {elements,total,formal}=fragment;
    const head=[tr('元素'),tr('原子数'),'Σq / e',...(formal!=null?[tr('形式电荷')]:[])];
    summary.textContent=tr('片段电荷')+'    '+num(total,4)+' e';
    const list=elements.map(t=>[t.name,t.n,t.charge,...(formal!=null?[t.formal]:[])]);
    list.push([tr('合计'),ids.length,total,...(formal!=null?[formal]:[])]);
    output.append(table(h,head,list.map(([el,n,v,...tail])=>[el,n,num(v,4),...tail])));
    exports.append(...actions('fragment',()=>[['Centres',ids.map(i=>i+1).join(', ')],
      [],head,...list,[],['Centre','Element','Partial charge (e)',...(formal!=null?['Formal charge']:[])],
      ...ids.map(i=>[i+1,r.centres[i][0],l.charges[i],...(formal!=null?[r.formal[i]]:[])])]));
  };
  function choose(ids){input.value=ids.map(i=>i+1).join(',');display();}
  input.oninput=display;
  const all=r.centres.map((_,i)=>i);
  const buttons=[button(h,tr('全选'),()=>choose(all)),button(h,tr('清空'),()=>choose([]))];
  for(const el of new Set(r.centres.map(c=>c[0])))
    buttons.push(button(h,el,()=>choose(all.filter(i=>r.centres[i][0]===el))));
  for(const i of all){
    const btn=button(h,r.centres[i][0]+' '+(i+1),()=>{
      const ids=new Set(parseCentres(input.value,n));if(ids.has(i))ids.delete(i);else ids.add(i);
      choose([...ids].sort((a,b)=>a-b));
    },'q-atom');
    btn.title='q = '+num(l.charges[i],5)+' e';atomList.append(btn);
  }
  choose(all);
  return [toolbar(h,label(h,tr('原子序号'),input),exports),toolbar(h,...buttons),atomList,summary,output];
}

function shape(h,r,actions){
  const {centres,local:l}=r,before=l.initialXYZ,after=centres.map(c=>c.slice(1));
  const fit=rigidFit(before,after),out=h('div',{}),form=h('div',{class:'q-analysis-actions'});
  const name=i=>centres[i][0]+(i+1),pair=(a,b)=>name(a)+'–'+name(b);
  const input=h('input',{type:'text',class:'q-ids','aria-label':tr('测量原子'),placeholder:'1, 2, 3, 4',maxLength:30});
  const pairs=new Map((l.wbo||[]).map(([a,b,v])=>[a+'-'+b,{a,b,v}]));
  for(const [i,j] of r.bonds||[]){
    const a=Math.min(i,j),b=Math.max(i,j),id=a+'-'+b;
    if(!pairs.has(id))pairs.set(id,{a,b});
  }
  const set=(i,j)=>{input.value=[i+1,j+1].join(', ');update();};
  const bondHead=['i','j',...(l.wbo?['WBO']:[]),...(fit?[tr('初始')+' / Å']:[]),tr('距离')+' / Å',...(fit?['Δ / Å']:[])];
  const bonds=[...pairs.values()].sort((x,y)=>x.a-y.a||x.b-y.b).map(({a,b,v})=>{
    const {start,end,delta}=internalChange(before,after,[a,b]);
    return [a+1,b+1,...(l.wbo?[v??'']:[]),...(fit?[start]:[]),end,...(fit?[delta]:[])];
  });
  function update(){
    form.replaceChildren();out.replaceChildren();
    const k=parseCentres(input.value,centres.length);
    const valid=k&&k.length>=2&&k.length<=4;
    input.setAttribute('aria-invalid',String(!valid));
    if(!valid){out.append(h('div',{class:'hint'},tr('按顺序输入 2 至 4 个原子序号。')));return;}
    const {start,end,delta}=internalChange(before,after,k);
    const title=[null,null,tr('距离'),tr('键角'),tr('二面角')][k.length],unit=units[k.length];
    const head=[title, ...(fit?[tr('初始')]:[]),fit?tr('优化后'):tr('当前构型'),...(fit?['Δ']:[])];
    const series=[...(fit?[start]:[]),end,...(fit?[delta]:[])];
    out.append(table(h,head,[[k.map(name).join('–'),...series.map(v=>v==null?'—':num(v,k.length===2?3:1)+' '+unit)]]));
    form.append(...actions('geometry',()=>[
      ...(fit?[['Aligned RMSD (Å, all atoms, no reflection)',fit.rmsd]]:[]),
      [title+' ('+unit+')',...head.slice(1)],[k.map(name).join('–'),...series.map(v=>v??'')],
      ...(bonds.length?[[],bondHead,...bonds]:[]),[],['Atom','Element','X (Å)','Y (Å)','Z (Å)',
        ...(fit?['Initial X (Å)','Initial Y (Å)','Initial Z (Å)','Aligned displacement (Å)']:[])],
      ...centres.map((c,i)=>[i+1,...c,...(fit?[...before[i],fit.displacements[i]]:[])])]));
  }
  input.oninput=update;
  const first=bonds[0]||[1,2];set(first[0]-1,first[1]-1);
  const list=[toolbar(h,label(h,tr('测量原子'),input),form),out];
  if(fit)list.unshift(h('div',{class:'q-analysis-status'},tr('全部原子')+'    RMSD    '+num(fit.rmsd,4)+' Å'));
  if(bonds.length){
    list.push(table(h,[tr('原子对'),...bondHead.slice(2)],bonds.map(([i,j,...v])=>[
      button(h,pair(i-1,j-1),()=>set(i-1,j-1),'linkbtn'),...v.map(x=>num(x))])));
    if(l.wbo)list.push(h('div',{class:'hint'},tr('WBO 为 xTB 报告的 Wiberg 键级。未报告的原子对留空。')));
  }
  return list;
}

export function analysisView(h,r,save,{extra=[]}={}){
  const {local:l}=r;
  const tabs=toolbar(h),content=h('div',{class:'q-analysis-inner'});
  const sections=[];
  if(l.levels?.length&&(!l.beta||l.beta.levels?.length))sections.push([tr('能级分布'),states]);
  if(l.charges)sections.push([tr('片段电荷'),fragment]);
  if(r.centres.length>=2)sections.push([l.wbo?tr('几何与键级'):tr('几何测量'),shape]);
  sections.push(...extra);
  const panel=h('details',{class:'mo-details q-analysis'},h('summary',{},tr('计算分析')),tabs,content);
  if(!sections.length){panel.hidden=true;return panel;}
  const actions=(tag,rows,chart)=>{
    if(!save||r.candidate)return [];
    const output=(ext,text)=>save(tag,ext,text);
    const array=[button(h,tr('导出 TSV…'),()=>output('tsv',tabular([...analysisHeader(r),...rows()])))];
    if(chart)array.push(button(h,tr('导出 SVG…'),()=>output('svg',new XMLSerializer().serializeToString(chart))));
    return array;
  };
  let dispose=null,active=-1;
  function show(i){
    if(active===i)return;
    dispose?.();dispose=null;active=i;
    for(const [k,btn] of [...tabs.children].entries())btn.setAttribute('aria-pressed',String(k===i));
    content.replaceChildren(...sections[i][1](h,r,actions,cb=>{dispose=cb;}));
  }
  for(const [i,[title]] of sections.entries())tabs.append(button(h,title,()=>show(i),'q-tab'));
  panel.ontoggle=()=>{if(panel.open)show(Math.max(0,active));else if(dispose){dispose();dispose=null;content.replaceChildren();active=-1;}};
  panel.release=()=>{dispose?.();dispose=null;};
  return panel;
}
