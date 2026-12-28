import {fields} from './analysis-rdkit.js';
import {aqueousSource,propertyFields} from './aqueous.js';
import {displayFormula} from './stoichiometry.js';
import {propertyValue,decimals,scientificLabel} from './display-precision.js';
import {groupNames,optics,computedLevels,ionText} from './series-data.js';
import {deskPictures,pictureSheet} from './series-figures.js';
import {moleculeView,svg} from './research-ui.js';
import {buildScene} from './render.js';
import {itemsToSvg} from './svgout.js';
import {tr} from './i18n.js';

export function deskTable(h,labels,lines,tips){
  return h('table',{class:'desk-table'},h('thead',{},h('tr',{},labels.map(v=>h('th',{scope:'col',title:tips?.get(v)},scientificLabel(h,v))))),
    h('tbody',{},lines.map(line=>h('tr',{},line.map(v=>h('td',{},v??'—'))))));
}
const value=(n,k)=>Number.isFinite(n)?decimals(n,k).replace('-','−'):null;
const num=v=>String(v??'').trim()?Number(String(v).replace(',','.')):NaN;
const medium=b=>[b.batch,b.phase,b.medium].filter(Boolean).join(' / ');

export function opticalPlot(rows){
  const points=rows.flatMap(row=>optics(row).map(b=>({x:num(b.emission),y:num(b.quantum),code:row.code,title:medium(b)})))
    .filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(points.length<2||points.length>80)return;
  const xmin=Math.min(...points.map(p=>p.x)),xmax=Math.max(...points.map(p=>p.x));
  const step=Math.max(1,Math.ceil((xmax-xmin)/5)),a=Math.floor(xmin/step)*step-step,b=Math.ceil(xmax/step)*step+step;
  const x=n=>53+660*(n-a)/(b-a),y=n=>193-1.65*n;
  const chart=svg('svg',{class:'desk-chart',viewBox:'0 0 770 238',role:'img','aria-label':'λem / Φ',
    'font-size':12,fill:'#354354','font-family':'Arial, sans-serif',xmlns:'http://www.w3.org/2000/svg'});
  for(let i=0;i<=100;i+=25){
    chart.append(svg('line',{x1:x(a),x2:x(b),y1:y(i),y2:y(i),stroke:'#e2e6eb'}),
      svg('text',{x:x(a)-9,y:y(i)+4,'text-anchor':'end'},String(i)));
  }
  for(let i=a;i<=b;i+=step)chart.append(svg('text',{x:x(i),y:212,'text-anchor':'middle'},String(i)));
  chart.append(svg('text',{x:53,y:15},'Φ (%)'),svg('text',{x:385,y:232,'text-anchor':'middle'},'λ',svg('tspan',{'baseline-shift':'sub','font-size':'75%'},'em'),' (nm)'));
  const boxes=points.map(p=>[x(p.x)-6,y(p.y)-6,x(p.x)+6,y(p.y)+6]);
  for(const p of points){
    const cx=x(p.x),cy=y(p.y),group=svg('g',{},svg('title',{},[p.code,p.title,p.x+' nm',p.y+'%'].filter(Boolean).join('  ')),
      svg('circle',{cx,cy,r:4.8,fill:'#274d71',stroke:'#fff','stroke-width':1.3}));
    chart.append(group);
    if(points.length>24)continue;
    const w=[...p.code].reduce((l,c)=>l+(c.charCodeAt(0)>255?13:8),0);
    for(const [sx,sy] of [[10,4],[-w-10,4],[-w/2,-10],[-w/2,20]]){
      const l=cx+sx,t=cy+sy-12,r=l+w,v=t+16;
      if(l<48||r>764||t<6||v>194||boxes.some(([u,f,m,n])=>u<r&&m>l&&f<v&&n>t))continue;
      boxes.push([l,t,r,v]);group.append(svg('text',{x:l,y:t+12},p.code));break;
    }
  }
  return chart;
}

export function deskResults(ctx){
  const {h,rows,tab,active,choose,rename,inspect,copyDraft}=ctx;
  const reals=rows.filter(r=>!r.stale);
  const all=h('input',{type:'checkbox','aria-label':tr('全选'),checked:!!reals.length&&reals.every(active)});
  all.indeterminate=!all.checked&&reals.some(active);
  all.onchange=()=>choose(reals,all.checked);
  const cols=groupNames(rows),entries=[];
  const id=(r,first)=>{
    if(!first)return [null,r.code];
    const pick=h('input',{type:'checkbox',checked:active(r),disabled:r.stale,'aria-label':r.code});
    pick.onchange=()=>choose([r],pick.checked);
    const code=h('button',{type:'button',class:'desk-code',title:r.record?.locked?tr('锁定编号'):tr('修改编号'),
      disabled:r.stale||r.record?.locked},r.stale?tr('结构 {0}',r.ordinal):r.code);
    const body=h('div',{class:'desk-key'},code);
    code.onclick=()=>rename(r,body);
    return [pick,body];
  };
  const common=[all,tr('编号')];
  const headers={
    overview:[tr('结构'),...cols,tr('分子式'),'M (g/mol)',tr('精确质量')+' (Da)',tr('批次'),'λabs (nm)','λem (nm)','Φ (%)',''],
    names:[tr('中文名称'),tr('英文名称')],
    properties:[tr('分子式'),'M (g/mol)',...fields.map(f=>f[1])],
    ions:[tr('离子'),tr('分子式'),'z',tr('理论值')+' m/z',tr('批次'),tr('实测值')+' m/z'],
    photo:[tr('批次'),tr('样品状态'),tr('介质'),tr('浓度'),tr('温度'),tr('气氛'),'λabs (nm)','λem (nm)','Φ (%)','τ (ns)'],
    levels:[tr('计算化学'),tr('溶剂'),'q','2S + 1',tr('自旋'),'HOMO / SOMO (eV)','LUMO (eV)','Δε (eV)'],
  };
  const tips=new Map();
  let source='';
  if(tab==='properties'){
    source=tr('RDKit 计算分子描述符，{0} 估算 pKₐ 和 log S。结果仅供筛选，不能代替实测。',aqueousSource);
    const predicted=new Set(propertyFields.map(([key])=>key));
    for(const [key,label] of fields)tips.set(label,predicted.has(key)?
      tr('结构预测')+'  '+aqueousSource+(key==='logS'?'  log₁₀(S / mol L⁻¹)':''):tr('性质估算（RDKit）'));
  }else if(tab==='levels'){
    source=tr('Δε 表示轨道能级差，与总能量差和光学带隙含义不同。');
    tips.set(headers.levels.at(-1),source);
  }
  const named=(r,l)=>h('div',{class:'desk-name',title:r.names[l]?null:tr(r.reasons?.[l]||'')},r.names[l]||'—');
  const issue=tab==='levels'&&{'geometry-unverified':tr('结构'),'basis-conflict':tr('基组'),
    'state-conflict':tr('电子态'),'energy-conflict':tr('能量'),'basis-unverified':tr('基组'),
    'state-unverified':tr('电子态'),'settings-unverified':tr('来源与计算条件'),
    'source-unverified':tr('来源与计算条件')};
  for(const r of rows){
    const formula=displayFormula(r.formula);
    const mw=value(r.mw,2);
    let lines=[];
    if(tab==='overview'){
      const b=optics(r),group=new Map(r.design?.groups);
      const first=b.length===1?b[0]:{};
      const block=h('button',{class:'desk-mol',type:'button',title:tr('化合物档案'),onclick:()=>inspect(r)},moleculeView(ctx.doc,r.atoms).board);
      const next=r.seed?h('button',{class:'btn small',type:'button',onclick:()=>copyDraft(r)},tr('衍生')):null;
      const batch=r.stale?h('span',{class:'warntext'},tr('待核对')):b.length>1?
        h('button',{class:'desk-code',type:'button',onclick:()=>ctx.switchTab('photo')},tr('{0} 条记录',b.length)):medium(first)||null;
      lines=[[block,...cols.map(k=>group.get(k)),formula,mw,value(r.exact,4),batch,first.absorption||null,
        first.emission||null,first.quantum||null,next||'']];
    }else if(tab==='names')lines=[[named(r,'zh'),named(r,'en')]];
    else if(tab==='properties')lines=[[formula,mw,...fields.map(([k,,d])=>propertyValue(k,r.properties[k],d)||null)]];
    else if(tab==='ions')lines=r.ions.flatMap(ion=>{
      const obs=(r.rec?.batches||[]).filter(b=>b.ion===ion.label&&b.found);
      return (obs.length?obs:[{}]).map(b=>[ionText(ion.label),displayFormula(ion.formula),ion.z,
        h('span',{title:decimals(ion.mz,6)},decimals(ion.mz,4)),b.batch||null,b.found||null]);
    });
    else if(tab==='photo')lines=optics(r).map(b=>[b.batch,b.phase,b.medium,b.concentration,b.temperature,b.atmosphere,b.absorption,
      b.emission,b.quantum,b.lifetime].map(v=>v||null));
    else if(tab==='levels')lines=computedLevels(r,ctx.doc).map(v=>{
      const mass=v.mass==='legacy-unverified'?tr('旧记录未核对原子质量，仅可导出带提示的结果表。'):v.mass==='unreported'?tr('原文未列出逐原子质量。'):'';
      const label=[v.index+'  '+v.engine,v.method,mass].filter(Boolean).join(' · ');
      const title=v.review?h('span',{class:'warntext',title:tr('请先核对化合物档案。')},
        [label,tr('待核对'),...v.review.map(key=>issue[key])].join(' · ')):label;
      return [title,v.solvent,v.charge,v.multiplicity,v.spin||null,value(v.h,2),value(v.l,2),value(v.gap,2)];
    });
    if(!lines.length)lines=[Array(headers[tab].length).fill(null)];
    for(const [i,line] of lines.entries())entries.push([...id(r,i===0),...line]);
  }
  const chart=tab==='photo'&&opticalPlot(ctx.selected);
  return h('div',{class:'desk-page desk-'+tab},chart||null,source?h('div',{class:'note'},source):null,
    h('div',{class:'desk-scroll'},deskTable(h,[...common,...headers[tab]],entries,tips)));
}

export function deskFigures(ctx){
  const {h,doc,selected,columns}=ctx;
  const pictures=deskPictures(doc,selected);
  const output=h('div',{class:'desk-sheets'});
  const per=Math.min(columns*4,18);
  for(let i=0;i<pictures.length;i+=per){
    const page=pictureSheet(pictures.slice(i,i+per),columns),sc=buildScene(page),b=sc.bbox;
    const board=svg('svg',{viewBox:[b.x1-5,b.y1-5,b.x2-b.x1+10,b.y2-b.y1+10].join(' ')});
    board.innerHTML=itemsToSvg(sc.items);
    output.append(board);
  }
  return output;
}
