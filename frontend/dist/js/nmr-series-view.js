import {tr} from './i18n.js';
import {workshop,svg,ink,muted,moleculeView,graphic} from './research-ui.js';
import {displayFormula,analysisGroups} from './stoichiometry.js';
import {loadEstimate} from './nmr-advanced.js';
import {NMR_LICENSE,NMR_NOTICE,nucleusLabels} from './nmr.js';
import {loadSolvents,solvents,media} from './nmr-solvents.js';
import {decimals} from './display-precision.js';
import {keys,places,seriesEntry,seriesShifts,correspondence,seriesBounds,changeRows,equivalentNucleus} from './nmr-series.js';
import {peakPanel,colour} from './nmr-series-plot.js';
import {symbolOf} from './elements.js';

const status=kind=>({reference:tr('参照'),manual:tr('手动'),alternate:tr('多解'),proposed:tr('候选'),
  limited:tr('搜索受限'),missing:'—'})[kind];
const label=a=>symbolOf(a.z)+(a.index+1);
const fmt=(x,k)=>Number.isFinite(x)?decimals(x,places(k)):'';
const pointList=(r,k)=>r.shifts[k].points.map(p=>fmt(p.delta,k)+(p.generic?'*':'')).join(' / ')||'—';
const exactPoints=(r,k)=>r.shifts[k].points.map(p=>String(p.delta)+(p.generic?'*':'')).join(' / ');
const detail=(r,k)=>r.shifts[k].points.map(p=>decimals(p.delta,4)+(p.generic?'*':'')).join(' / ');
const shiftDiff=(r,k)=>r.kind==='reference'?null:r.shifts[k].delta;
const change=(r,k)=>{
  const x=r.shifts[k].delta;
  if(!Number.isFinite(x)||r.kind==='reference')return '—';
  const v=decimals(x,places(k)+1);
  if(x!==0&&Number(v)===0)return '≈0';
  return Number(v)>0?'+'+v:v;
};
const caption=r=>r.index+'   '+displayFormula(r.formula);
const atomIds=r=>[...new Set([r.id,...keys.flatMap(k=>r.shifts[k].points.flatMap(p=>p.ids))].filter(id=>id!=null))];

export function showNmrSeries(ui,h){
  const selected=ui.ed.selectedAtomIds();
  const whole=selected.size>0&&analysisGroups(ui.doc,selected).length===1;
  return workshop(ui,h,tr('核磁谱图对比'),'nmr-series',seriesPanel,{whole,limit:12});
}
function seriesPanel({h,doc,rows,main,top,tail,select,btn,message,current,enable,link,locate,choices}){
  const ref=select([],tr('参照')),site=select([],tr('原子编号'));
  const medium=select([...media.map(m=>[m,solvents[m].label]),['',tr('未指定')]],tr('溶剂'));
  const mode=select([['stack',tr('堆叠')],['overlay',tr('叠谱')]],tr('显示方式'));
  const plots=h('div',{class:'sn-plots'}),table=h('table',{class:'sn-table'}),list=h('div',{class:'sn-list'},table);
  const descriptor=h('span',{class:'sn-description'});
  const license=h('details',{class:'sn-license'},h('summary',{},tr('模型与数据')),descriptor);
  const field=(word,control,name)=>h('label',{class:name},word,control);
  const locateBtn=btn(tr('定位结构'),()=>locate(active.flatMap(atomIds),[]));
  const reset=btn(tr('全谱'),()=>{bands={};drawPlots();});
  top.append(field(tr('参照'),ref,'sn-ref'),field(tr('原子'),site,'sn-site'),field(tr('溶剂'),medium,'sn-medium'),
    mode,reset,locateBtn);
  tail.append(license);
  main.append(plots,list);
  const controls=[ref,site,medium,mode,reset,locateBtn];
  const disabled=value=>{controls.forEach(c=>c.disabled=value);};
  let base=[],data=[],weights,active=[],bands={},limits={},relationships,notes='',generation=0;
  let selected=0,atom=0;
  const maps=new Map(),overrides=new Map();
  const shown=()=>medium.selectedOptions[0].textContent;
  const stacked=()=>mode.value==='stack';
  const settings=()=>[tr('局部环境'),shown(),tr('结构 {0}',data[selected].row.index),label(data[selected].byId.get(atom))];
  const deltaNote=()=>tr('Δδ 为位移中心相对参照的变化。');
  const genericNote=()=>tr('* 未作溶剂校正');
  const generic=()=>data.some(e=>keys.some(k=>e.shifts[k].some(p=>p.generic)));
  function inputList(){
    const entry=data[selected];
    ref.value=String(selected);
    site.replaceChildren(...entry.atoms.map(a=>h('option',{value:a.id},label(a))));
    site.value=String(atom);
  }
  async function match(i,id){
    if(!current()||ref.disabled&&relationships)return;
    stopLink();
    const task=++generation;
    selected=i;
    atom=id;
    inputList();
    disabled(true);enable(false);
    if(!maps.has(i)){
      const pairs=[];
      for(const entry of data){
        await new Promise(resolve=>setTimeout(resolve,0));
        if(!current()||generation!==task)return;
        try{pairs.push(correspondence(doc,data[i],entry));}catch{pairs.push(null);}
      }
      maps.set(i,pairs);
    }
    relationships=maps.get(i);
    disabled(false);refresh();
  }
  function stopLink(){link([],null);}
  const overrideKey=()=>selected+'/'+atom;
  function manual(i,id){
    if(!current()||ref.disabled)return;
    const key=overrideKey(),custom=overrides.get(key)||new Map();
    if(id===undefined)custom.delete(i);else custom.set(i,id);
    overrides.set(key,custom);
    refresh();
  }
  function choose(i,ids){
    if(!current()||ref.disabled)return;
    const entry=data[i],values=entry.atoms.filter(a=>ids.includes(a.id));
    if(!values.length)return;
    // A click on a non-reference trace follows its counterpart back to the
    // reference if possible. Otherwise the new row becomes the reference.
    if(i!==selected){
      const pair=relationships[i],same=ids.find(id=>id===active[i].id);
      if(same!=null)return;
      const origin=data[selected].atoms.find(a=>ids.includes(pair?.atoms.get(a.id)));
      if(origin&&!overrides.get(selected+'/'+origin.id)?.has(i)){match(selected,origin.id);return;}
    }
    const id=values.find(a=>a.id===atom)?.id??values[0].id;
    match(i,id);
  }
  function drawPlots(focus){
    const parts=keys.map(k=>{
      const panel=peakPanel(active,k,limits[k],bands[k]||limits[k],stacked(),{
        pick:(i,p)=>choose(i,p.ids),aria:tr('拖动放大，双击恢复全谱。'),
        resize:value=>{bands[k]=value;drawPlots(k);}
      });
      return panel;
    });
    plots.replaceChildren(...parts);
    if(focus)plots.querySelector('[data-series="'+focus+'"]').focus({preventScroll:true});
  }
  function drawTable(){
    const header=h('tr',{},[tr('结构'),tr('原子'),tr('对应'),...keys.flatMap(k=>['δ '+nucleusLabels[k],'Δδ '+nucleusLabels[k]])]
      .map(t=>h('th',{scope:'col'},t)));
    const body=h('tbody');
    const origin=data[selected].byId.get(atom);
    for(const r of active){
      const {i,entry,id,kind}=r;
      const picture=moleculeView(doc,entry.row.atoms,{highlight:atomIds(r),
        onPick:id=>choose(i,[id]),marks:new Map(id==null?[]:[[id,r.number]])});
      const identity=h('button',{type:'button',class:'sn-label',onclick:()=>match(i,entry.atoms.find(a=>a.id===id)?.id??entry.atoms[0].id),
        title:tr('设为参照'),style:'--row-ink:'+colour(i)},h('strong',{},entry.row.index),displayFormula(entry.row.formula));
      const point=id==null?null:entry.byId.get(id);
      const candidates=entry.atoms.filter(n=>equivalentNucleus(origin,n));
      const option=select([['auto',tr('自动')],['','—'],...candidates.map(n=>[n.id,label(n)])],
        tr('结构 {0}',entry.row.index)+' '+tr('原子编号'));
      if(point&&!candidates.includes(point))option.add(h('option',{value:id},label(point)));
      option.value=id??'';
      option.onchange=()=>manual(i,option.value==='auto'?undefined:option.value===''?null:Number(option.value));
      const atomCell=i===selected?label(origin):option;
      const row=h('tr',{'data-row':i,'aria-current':i===selected?'true':null},
        h('td',{},h('div',{class:'sn-structure'},identity,picture.board)),
        h('td',{},atomCell),h('td',{class:'sn-kind'},status(kind)),
        keys.flatMap(k=>[h('td',{'data-shift':k,title:detail(r,k)},pointList(r,k)),
          h('td',{'data-change':k,title:Number.isFinite(shiftDiff(r,k))?decimals(shiftDiff(r,k),5):''},change(r,k))]));
      body.append(row);
    }
    table.replaceChildren(h('thead',{},header),body);
  }
  function refresh(){
    if(!current())return;
    active=changeRows(data,relationships,selected,atom,overrides.get(overrideKey()));
    drawPlots();drawTable();
    link(active.flatMap(atomIds),id=>{
      const i=data.findIndex(e=>e.byId.has(id));
      if(i>=0)choose(i,[id]);
    });
    const status=[tr('预测')+' (ppm)',deltaNote()];
    if(generic())status.push(genericNote());
    if(rows.length>data.length)status.push(tr('跳过 {0} 个',rows.length-data.length));
    message(status);enable(true,true);
  }
  function recalculate(){
    data=base.map(e=>seriesShifts(e,weights,medium.value));
    notes=NMR_NOTICE+'\n'+NMR_LICENSE;
    if(medium.value==='DMSO-d6')notes+='\n'+weights.diff.notice+'\n'+weights.diff.license;
    descriptor.textContent=tr('局部环境')+'\n'+notes;
    limits=Object.fromEntries(keys.map(k=>[k,seriesBounds(data,k)]));bands={};
  }
  async function load(){
    disabled(true);message(tr('正在计算…'));
    try{
      const [proton,carbon,s]=await Promise.all([loadEstimate('1H','environment'),loadEstimate('13C','environment'),loadSolvents()]);
      if(!current())return;
      weights=s;
      for(const row of rows){
        const entry=seriesEntry(doc,row,{'1H':proton,'13C':carbon});
        if(entry)base.push(entry);
        await new Promise(resolve=>setTimeout(resolve,0));
        if(!current())return;
      }
      if(!base.length){message(tr('该结构超出核磁模型范围'),true);return;}
      recalculate();
      ref.replaceChildren(...data.map((e,i)=>h('option',{value:i},caption(e.row))));
      const i=Math.max(0,data.findIndex(e=>e.row===rows[+choices.value]));
      await match(i,data[i].atoms[0].id);
    }catch{if(current()){disabled(true);enable(false);message(tr('无法读取离线预测模型'),true);}}
  }
  ref.onchange=()=>{
    const i=+ref.value;
    match(i,data[i].atoms.find(a=>a.id===active[i].id)?.id??data[i].atoms[0].id);
  };
  site.onchange=()=>match(selected,+site.value);
  medium.onchange=()=>{recalculate();refresh();};
  mode.onchange=()=>drawPlots();
  load();
  function exportTable(){
    const head=[tr('结构'),tr('分子式'),tr('原子编号'),tr('对应')];
    const grid=[[tr('核磁谱图对比'),tr('预测'),...settings()],[deltaNote()],[tr('单位'),'ppm'],
      [...head,...keys.flatMap(k=>['δ '+nucleusLabels[k],'Δδ '+nucleusLabels[k]])]];
    for(const r of active){
      grid.push([r.entry.row.index,r.entry.row.formula,r.number??'',status(r.kind),
        ...keys.flatMap(k=>[exactPoints(r,k),shiftDiff(r,k)??''])]);
    }
    if(generic())grid.push([genericNote()]);
    for(const k of keys){
      const band=bands[k]||limits[k];
      grid.push([],[nucleusLabels[k],band[1],band[0]],
        [tr('结构'),tr('原子编号'),tr('位点'),'δ (ppm)',tr('溶剂')]);
      for(const entry of data)for(const p of entry.shifts[k]){
        grid.push([entry.row.index,p.indices.map(a=>String(a+1)+(p.part||'')).join(', '),p.label,p.delta,p.generic?tr('通用'):shown()]);
      }
    }
    return [...grid,[],...notes.split('\n').map(t=>[t])];
  }
  return {
    stop:()=>{generation++;stopLink();},
    table:exportTable,
    vector:()=>{
      const graphs=keys.map(k=>peakPanel(active,k,limits[k],bands[k]||limits[k],stacked()));
      const top=graphs[0].viewBox.baseVal.height+14;
      const width=1040,step=109,total=top+step*Math.ceil(active.length/3);
      const result=svg('svg',{viewBox:'0 0 '+width+' '+total});
      for(const [i,p] of graphs.entries()){
        p.setAttribute('x',i*520);p.setAttribute('width',510);p.setAttribute('height',top-14);result.append(p);
      }
      const line=(s,x,y,fill,size=14)=>svg('text',{x,y,fill,'font-size':size},s);
      for(const r of active){
        const {i,entry,id}=r,base=top+step*Math.floor(i/3),x=i%3*346;
        const {board}=moleculeView(doc,entry.row.atoms,{highlight:atomIds(r),marks:new Map(id==null?[]:[[id,r.number]])});
        for(const [name,value] of Object.entries({x:x+6,y:base,width:129,height:step-4}))board.setAttribute(name,value);
        result.append(board,line('#'+entry.row.index+'    '+(id==null?'—':label(entry.byId.get(id)))+'    '+status(r.kind),x+143,base+23,colour(i),15));
        for(const [j,k] of keys.entries()){
          result.append(line(nucleusLabels[k]+'    '+pointList(r,k),x+143,base+47+j*23,ink),
            line(change(r,k),x+283,base+47+j*23,muted));
        }
      }
      const info=[...settings(),deltaNote()];if(generic())info.push(genericNote());
      return graphic(result,tr('核磁谱图对比')+'   '+tr('预测')+' (ppm)',info.join('    '),notes);
    }
  };
}
