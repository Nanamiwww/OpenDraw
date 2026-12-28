import {workshop,moleculeView,graphic} from './research-ui.js';
import {researchGraph} from './research-graph.js';
import {loadEstimate,advancedSites,shiftEstimate,peakOverlaps} from './nmr-advanced.js';
import {localGeometry,estimateDetail,assignmentField} from './nmr-inspector.js';
import {assignmentIndex} from './nmr-assignment.js';
import {loadNMR,nucleusLabels,predictSites,correlations,NMR_LICENSE,NMR_NOTICE} from './nmr.js';
import {ions,fineStructure,envelope} from './isotope-spectrum.js';
import {plotTools} from './spectrum-tools.js';
import {nmrToolbar,massToolbar,maps as twoD} from './nmr-toolbar.js';
import {formulaParts} from './analysis.js';
import {compact,decimals,percentage} from './display-precision.js';
import {displayFormula} from './stoichiometry.js';
import {solvents,loadSolvents} from './nmr-solvents.js';
import {peakReport} from './peak-report.js';
import {simulateSignals,couplingLabel,couplingSource} from './nmr-pattern.js';
import {peakTable,shiftList} from './spectrum-table.js';
import {backend} from './backend.js';
import {tr, gap} from './i18n.js';

const fmt=(v,d=2)=>Number.isFinite(v)?decimals(v,d):'';
const peakPct=n=>n>=1?percentage(n):compact(n,2);
const numberList=r=>r.indices.map(i=>String(i+1)+(r.part||'')).join(', ');
const place={'1H':2,'13C':1,'19F':1,'31P':1};
export function showSpectra(ui,h,kind) {
  const mass=kind==='hrms';
  return workshop(ui,h,mass?tr('同位素质谱预测'):tr('核磁共振预测'),kind,ctx=>spectra(ctx,mass),{whole:true,limit:500});
}
function spectra({h,doc,rows,choices,btn,select,main,top,tail,message,enable,current,locate,link,exportFile,owner,ui,writeNotebook},mass){
  let row=rows[+choices.value],graph=null,cache=new Map(),active=null,selection=null,assignments=null;
  const geometry=localGeometry(doc),drafts=new Map();
  let seq=0,exportRows=[],summary='',title='',licence='',report=null;
  let viewKey='',view=null,table=null,sorted=null,paired=false,shiftText='',viewFrequency='';
  const card=h('div',{class:'rx-structure'}),caption=h('div',{class:'rx-caption'}),
    chart=h('div',{class:'rx-chart'}),data=h('div',{class:'rx-data'}),details=h('div',{class:'sp-details'});
  const guide=h('input',{type:'checkbox','aria-label':tr('溶剂峰')});
  const resolution=select([10000,30000,60000,120000,240000,500000,1000000,2000000].map(v=>[v,String(v)]),tr('分辨率'),2);
  const cutoff=select([.01,.05,.1,.5,1,5].map(v=>[v,v+'%']),tr('最低相对强度'),2);
  const shape=select([['centroid',tr('质心峰')],['profile',tr('高斯峰')],['fine',tr('同位素分量')]],tr('谱形'));
  const signal=h('div',{class:'rx-signal'});
  const reset=btn(tr('全谱'),()=>{},'btn sp-reset');
  const bar=h('div',{class:'sp-controls'}),readout=h('div',{class:'sp-readout'});
  const settings={'1H':'400','13C':'100.6','19F':'376.5','31P':'161.9'};
  const frequency=h('input',{type:'text',inputmode:'decimal',maxlength:8,value:'400','aria-label':tr('观测频率')});
  const width=select([[0,tr('棒状谱')],[.5,'0.5 Hz'],[1,'1 Hz'],[2,'2 Hz'],[5,'5 Hz'],[10,'10 Hz']],tr('模拟线宽'));
  const tools=h('div',{class:'sp-tools'},bar,readout);
  const exportSummary=()=>{
    const m=active?.interval;
    if(!m)return summary;
    return summary+'\n'+(m.type==='interval'?tr('区间峰统计'):tr('两点测距'))+gap()+m.detail;
  };
  const exportTitle=()=>row.formula?title.replace(row.formula,displayFormula(row.formula)):title;
  const peakBtn=btn(tr('导出峰分析…'),async()=>{
    if(!report||!active||owner.busy||!current())return;
    owner.busy=true;
    try {
      const data=peakReport({...report,title:exportTitle(),summary:exportSummary(),chart:active.exportPlot(),view:active.band,mass});
      if(await exportFile('svg',data,'-peaks')&&current())ui.toast(tr('已导出峰分析报告'),'ok',null,2400,{modal:owner});
    } catch{message(tr('导出失败，请重试'),true);}
    finally {owner.busy=false;}
  });
  peakBtn.title=tr('生成包含结构、当前谱图和全部预测峰的 SVG 报告');
  owner.dlg.querySelector('.dfoot button:last-child').before(peakBtn);
  const shiftBtn=btn(tr('复制位移'),async()=>{
    if(owner.busy||!current()||!shiftText)return;
    const ticket=seq;
    owner.busy=true;
    try{
      await backend.copyText(shiftText,{systemOnly:true});
      if(current()&&seq===ticket)ui.toast(tr('已复制预测位移'),'ok',null,2400,{modal:owner});
    }catch{
      if(current()&&seq===ticket)message(tr('无法写入剪贴板。请重试'),true);
    }finally{owner.busy=false;}
  });
  shiftBtn.classList.add('sp-copy-shifts');
  shiftBtn.title=tr('按位移降序复制主谱的预测值');
  if(!mass)peakBtn.after(shiftBtn);
  const locateBtn=btn(tr('定位结构'),()=>{if(selection?.length)locate(selection);});
  const ref=h('div',{class:'rx-reference'});
  const toolbar=mass?null:nmrToolbar({h,select,top,choices,rows,owner,locateBtn,frequency,width,guide,changed:()=>redraw()});
  const mode=mass?select([],tr('离子')):toolbar.mode;
  if(mass)massToolbar({h,top,choices,rows,locateBtn,mode,resolution,cutoff,shape});
  main.append(h('aside',{class:'rx-aside'},card,caption,signal,ref),
    h('div',{class:'rx-content'},tools,chart,data));
  if(!mass){
    const licenseBody=h('pre',{class:'rx-license'});
    const license=h('details',{class:'rx-license-box'},h('summary',{},tr('模型与数据')),
      h('div',{},details,h('p',{},NMR_NOTICE),h('p',{},NMR_LICENSE),licenseBody));
    license.ontoggle=async()=>{
      if(license.open && !licenseBody.childNodes.length) {
        try{
          const res=await fetch(new URL('../nmr/DATABASE-LICENSE.txt',import.meta.url));
          if(res.ok)licenseBody.textContent=await res.text();
        }catch{/* URI is also visible offline */}
      }
    };
    ref.append(license);
    licence=NMR_NOTICE+'\n'+NMR_LICENSE;
  }
  const fill=()=>{
    geometry.cancel();toolbar?.resetExport();
    row=rows[+choices.value];cache=new Map();
    if(mass) {
      const prev=mode.selectedOptions[0]?.textContent;
      const list=ions(row);
      mode.replaceChildren(...list.map((v,i)=>h('option',{value:i},row.charge?displayFormula(row.formula):v.label)));
      const kept=Array.from(mode.options).findIndex(o=>o.textContent===prev);
      if(kept>=0)mode.selectedIndex=kept;
    }else{
      graph=row.mass&&!row.multi?researchGraph(doc,row.atoms):null;
      assignments=graph&&!ui.app.embedLive()?assignmentIndex(doc,row.atoms):null;
    }
    redraw();
  };
  choices.onchange=fill;
  mode.onchange=()=>{
    toolbar?.resetExport();
    // A blank entry is invalid, but still belongs to this nucleus. Never
    // reuse another nucleus's frequency for the table or exported Hz values.
    if (!mass && Object.hasOwn(settings,mode.value)) frequency.value=settings[mode.value];
    redraw();
  };
  resolution.onchange=cutoff.onchange=width.onchange=guide.onchange=()=>redraw();
  shape.onchange=()=>{resolution.disabled=shape.value==='fine';redraw();};
  let editingFrequency=false;
  frequency.oninput=()=>{editingFrequency=true;seq++;enable(false);peakBtn.disabled=shiftBtn.disabled=true;};
  frequency.onchange=()=>{
    editingFrequency=false;
    settings[mode.value]=frequency.value.trim();
    frequency.value=settings[mode.value];
    redraw();
  };
  // Editing and restoring the original string suppresses the native change
  // event. Re-enable export and finish any interrupted draw in that case.
  frequency.onblur=()=>{if(editingFrequency)frequency.onchange();};
  frequency.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();frequency.blur();}};
  function clear(){
    if(!mass)link([],null);
    enable(false);selection=row.atoms;locateBtn.disabled=false;active=null;
    chart.onkeydown=null;chart.removeAttribute('tabindex');table=null;
    chart.replaceChildren();data.replaceChildren();details.replaceChildren();caption.textContent='';
    exportRows=[];message('');
  }
  function fail(s){
    chart.replaceChildren(h('div',{class:'rx-empty'},s));message('');enable(false);
  }
  async function redraw(){
    if(!current())return;
    signal.replaceChildren();tools.hidden=true;peakBtn.disabled=shiftBtn.disabled=true;report=null;shiftText='';
    const ticket=++seq,key=mode.value,dim=!mass&&twoD.includes(key);
    const live=()=>current()&&seq===ticket;
    const {medium,compare,method,pairs,include,pattern,patternName}=toolbar?.current()||{medium:'',compare:''};
    if(method!=='spatial'&&cache.has('geometry')){geometry.cancel();cache.delete('geometry');}
    const methodLabel=mass?'':method==='spatial'?tr('构象平均'):method==='environment'?tr('局部环境'):tr('基础');
    toolbar?.assignments(false);
    const requested=!dim&&!mass&&pattern!=='centre';
    const nextKey=[row.index,key,method,pairs,medium,pattern,mass?resolution.value:'',mass?cutoff.value:'',mass?shape.value:''].join('/');
    if(nextKey!==viewKey){view=null;sorted=null;}
    else if(active){
      view=active.snapshot();
      if(requested&&viewFrequency!==frequency.value)view.interval=null;
      sorted=table?.sort;
    }
    if(paired!==!!compare){
      sorted=null;
      // A distance can use a reference peak. Don't carry that measurement
      // into a single-solvent plot or export. Counts use only the main trace.
      if(!compare && view?.interval?.type==='distance')view.interval=null;
    }
    viewFrequency=frequency.value;
    viewKey=nextKey;paired=!!compare;shiftBtn.hidden=dim;
    clear();
    const label=solvents[medium]?.label||'';
    const comparisonName=solvents[compare]?.label||'';
    const overlay=compare?{primary:label,secondary:comparisonName}:null;
    const guides=medium&&!dim&&guide.checked?solvents[medium][key]:[];
    const raw=frequency.value.trim().replace(',','.');
    const mhz=dim||mass?0:/^\d+(?:\.\d*)?$/.test(raw)?Number(raw):NaN;
    const invalid=!mass&&!dim&&!(mhz>=1&&mhz<=2000);
    frequency.setAttribute('aria-invalid',String(invalid));
    if(invalid){card.replaceChildren();return fail(tr('请输入 1 至 2000 MHz 的观测频率'));}
    const numbers=new Map((graph?.nodes||[]).filter(n=>n.id!=null&&n.z!==1).map(n=>[n.id,n.index+1]));
    let selectedPeak;
    const atomPick=id=>{
      const matches=points.filter(a=>a.ids?.includes(id));
      const item=matches[(matches.indexOf(selectedPeak)+1)%matches.length];
      if(item)pick(item,true);
    };
    const picture=moleculeView(doc,row.atoms,{numbers,onPick:atomPick});
    let curves=null,overlap=[],map=null;
    let points=[],shownRows=[],columns=[],sortKeys=[],desc='',metrics=[],notes='',meta=[],model=null,modeName='',xPlaces=2;
    card.replaceChildren(picture.board);
    caption.replaceChildren(...formulaParts(h,row.formula));
    if(mass){
      const ion=ions(row)[+key];
      if(!ion)return fail(tr('无法确定离子组成'));
      if(!cache.has(key))cache.set(key,fineStructure(ion));
      const separate=shape.value==='fine',R=Number(resolution.value);
      const pattern=envelope(cache.get(key),R,Number(cutoff.value),separate);
      if(!pattern)return fail(tr('同位素数据不足或峰簇过于复杂'));
      title='HRMS · '+row.formula+(row.charge?'':'   '+ion.label);
      modeName=ion.label;points=pattern.peaks;xPlaces=separate?6:4;
      for(const a of points)a.resolvingPower=separate?1e6:R;
      // Keep nominal reporting precision unless resolved neighbours would
      // appear to have identical masses at this resolution.
      while(xPlaces<6&&new Set(points.map(p=>fmt(p.x,xPlaces))).size<points.length)xPlaces++;
      metrics=[tr('单同位素')+' m/z '+fmt(pattern.nominal,xPlaces),separate?tr('同位素分量'):'R '+resolution.value,tr('显示丰度占比')+' '+percentage(pattern.shown*100)+'%'];
      desc=metrics.join(gap());
      metrics[0]=[tr('单同位素')+' ',h('i',{},'m/z'),' '+fmt(pattern.nominal,xPlaces)];
      notes=tr('相对强度以基峰为 100%。')+'  '+tr('M 表示按标记和各元素最丰同位素计算的组成。');
      if(shape.value==='profile'){
        notes+='  '+tr('高斯展宽按各分量计算，表中列出峰簇质心与相对丰度。');
        desc+=gap()+tr('高斯峰');
      }
      columns=['m/z',tr('相对强度')+' (%)',...(separate?[]:[tr('合并分量')]),separate?tr('同位素分量'):tr('主要分量')];
      shownRows=points.map(a=>[fmt(a.x,xPlaces),peakPct(a.y),...(separate?[]:[a.lines]),a.components[0].assignment]);
      sortKeys=points.map(a=>[a.x,a.y,...(separate?[]:[a.lines]),a.components[0].assignment]);
      meta=[[tr('离子'),modeName],[tr('谱形'),shape.selectedOptions[0].textContent],...(separate?[]:[['R',resolution.value]]),
        [tr('阈值')+' (%)',cutoff.value],['m/z',fmt(pattern.nominal,6)]];
    } else {
      if(!graph)return fail(tr('请选择一个完整分子，先展开缩写基团。'));
      message(tr('正在计算…'));
      const keys=dim?['1H',...(key==='COSY'?[]:['13C'])]:[key];
      let weights;
      const shifted={};
      if(method==='spatial'){
        if(!cache.has('geometry'))cache.set('geometry',geometry.compute(graph,row));
        const job=cache.get('geometry');
        const cancel=btn(tr('取消计算'),()=>geometry.cancel(),'btn small');
        chart.replaceChildren(h('div',{class:'rx-empty'},tr('正在本机生成并优化构象…'),cancel));
        try{map=await job;}
        catch(e){
          if(cache.get('geometry')===job)cache.delete('geometry');
          if(live())fail(e.message||tr('三维计算未完成，请检查本机组件。'));
          return;
        }
        if(!live())return;
        chart.replaceChildren();
      }
      try{
        if(medium)weights=await loadSolvents();
        if(!live())return;
        for(const k of keys){
          const base=method==='base'?await loadNMR(k):await loadEstimate(k,'environment');
          const spatial=map?{model:await loadEstimate(k,'spatial'),map}:null;
          if(!live())return;
          model=spatial?.model||base;
          const id=k+'/'+method;
          if(!cache.has(id))cache.set(id,method==='base'?predictSites(graph,base):advancedSites(graph,base,spatial));
          if(!cache.get(id))return fail(tr('该结构超出核磁模型范围'));
          shifted[k]=shiftEstimate(graph,base,weights,medium,{base:cache.get(id),compare,pairs});
        }
      }catch{if(live())fail(tr('无法读取离线预测模型'));return;}
      if(!live())return;
      modeName=dim?key:nucleusLabels[key];
      title=(dim?tr('候选关联'):tr('预测'))+' '+modeName+'   '+row.formula+(medium?gap()+label:'')+(compare?' / '+comparisonName:'');
      licence=NMR_NOTICE+'\n'+NMR_LICENSE;
      if(medium&&keys.some(k=>[medium,compare].some(code=>code&&weights.diff.models[k]?.[code]))){
        const source=weights.diff.notice+'\n'+weights.diff.license;
        licence+='\n'+source;
      }
      if(guides.length)licence+='\nFulmer et al. (2010), https://doi.org/10.1021/om100106e';
      if(requested)licence+='\n'+couplingSource;
      if(licence.split('\n').length>2)details.append(h('p',{class:'sp-source'},licence.split('\n').slice(2).join('\n')));
      if(dim) {
        points=correlations(graph,shifted['1H'],shifted['13C']||[],key);
        if(!points.length)return fail(tr('没有符合条件的候选关联'));
        columns=['δ ¹H (ppm)',key==='COSY'?'δ ¹H (ppm)':'δ ¹³C (ppm)',tr('间隔键数'),tr('原子编号')];
        shownRows=points.map(a=>[fmt(a.x),fmt(a.y,key==='COSY'?2:1),[...a.bonds].sort().join('/'),a.ids.map(id=>numbers.get(id)).join(', ')]);
        sortKeys=points.map((a,i)=>[a.x,a.y,shownRows[i][2],shownRows[i][3]]);
        metrics=[tr('{0} 个候选关联',points.length)];
        desc=key+gap()+metrics[0];
        notes=tr('按成键关系推算关联位置。');
        meta=[[tr('候选关联'),key]];
      }else{
        const sites=shifted[key];
        if(!sites.length)return fail(tr('结构中没有该核种的可用位点'));
        points=sites.map(a=>({...a,x:a.delta,y:a.weight}));
        if(requested){
          curves=simulateSignals(graph,points,key,mhz,pattern,!!compare);
          if(curves?.split)points=curves.sites;
          else curves=null;
        }
        // A solvent pair can differ at the next decimal place. Show both
        // positions at the same precision as their unrounded difference.
        xPlaces=place[key]+(compare?1:0);
        const known=points.filter(a=>a.x!=null);
        metrics=[tr('{0} 峰 · {1} 个核',known.length,known.reduce((sum,s)=>sum+s.y,0))];
        if(requested)metrics=[curves?tr('{0} 个位点中 {1} 个已模拟裂分',known.length,curves.split):tr('无适用的耦合参数，显示位移中心')];
        desc=modeName+gap()+(requested?patternName+gap():'')+metrics[0];
        notes=curves?tr('表中列出位移中心与估计的 |J|，未标峰型的位点仅显示中心。'):tr('同一位点按平均位移显示，峰权重取核数。');
        if(curves?.exact)notes+=gap()+tr('自旋模拟的混合跃迁按最近位移定位。');
        if(curves&&pattern==='spin'&&curves.exact<curves.split)notes+=gap()+tr('{0} 个位点采用一阶近似',curves.split-curves.exact);
        // Keep the displayed and exported baseline comparable in every
        // solvent. Sorted-signal and assigned-site errors use different units
        // of analysis. Report the former separately in docs/nmr.md.
        const score=model.stats.covered;
        details.prepend(h('p',{},method==='base'?tr('基础模型 · {0} 个位点，平均绝对误差 {1} ppm',score.sites,fmt(score.mae)):
          tr('骨架测试集 {0} 个位点，平均绝对误差 {1} ppm',score.sites,fmt(score.mae))),
          h('p',{},curves?patternName+(curves.exact?gap()+tr('{0} 个位点采用自旋模拟',curves.exact):''):tr('模型预测位点中心，不计算耦合裂分。')));
        if(sites.some(s=>s.exchange))details.append(h('p',{},tr('可交换氢的位移随温度和浓度变化。')));
        if(sites.some(a=>a.generic))details.append(h('p',{},tr('通用')+gap()+tr('* 未作溶剂校正').replace(/^\*\s*/,'')));
        const comparisonColumns=compare?['δ '+comparisonName+' (ppm)','Δδ (ppm)']:[];
        columns=[compare?'δ '+label+' (ppm)':'δ (ppm)','ν (Hz)',...comparisonColumns,tr('位点'),tr('核数'),tr('原子编号')];
        shownRows=points.map(a=>[fmt(a.delta,xPlaces),a.delta==null?'':fmt(a.delta*mhz,1),
          ...(compare?[fmt(a.reference,xPlaces),fmt(a.change,xPlaces)]:[]),a.label+(a.generic?' ('+tr('通用')+')':''),a.weight,numberList(a)]);
        sortKeys=points.map(a=>[a.delta,a.delta,...(compare?[a.reference,a.change]:[]),a.label,a.weight,numberList(a)]);
        if(curves){
          // Keep both solvent positions before the extra columns. This also
          // keeps the secondary select target in the same place.
          const pos=compare?4:2;
          columns.splice(pos,0,tr('峰型'),'|J| (Hz)');
          for(const [i,p] of points.entries()){
            shownRows[i].splice(pos,0,p.pattern,couplingLabel(p));
            sortKeys[i].splice(pos,0,p.pattern||null,p.couplings[0]?.hz??null);
          }
        }
        meta=[[tr('核种'),key],[tr('观测频率')+' (MHz)',mhz],[tr('模拟线宽')+' (Hz)',Number(width.value)],
          [(method==='base'?tr('基础模型 MAE'):tr('骨架测试集 MAE'))+' (ppm)',score.mae],[tr('验证位点'),score.sites]];
        if(method!=='base')meta.push([tr('通用模型 90% 区间'),tr('测试覆盖率'),fmt(100*model.stats.coverage90,1)+'%']);
        if(points.some(p=>p.part)){
          details.append(h('p',{},tr('a、b 按位移从高到低编号。')));
          meta.push([tr('区分非等价 CH₂'),tr('a、b 按位移从高到低编号。')]);
        }
        toolbar.assignments(!!assignments?.has&&!assignments.stale);
        if(include&&assignments?.has&&!assignments.stale){
          columns.push(tr('峰归属'));
          for(const [i,p] of points.entries()){
            const text=assignments.label(p);
            shownRows[i].push(text);sortKeys[i].push(text);
          }
        }
        overlap=peakOverlaps(points,curves,mhz,Number(width.value));
        if(overlap.length){
          const detail=tr('重叠判据')+' ≤ '+(Number(width.value)||.5)+' Hz';
          details.append(h('p',{},detail));meta.push([tr('峰重叠'),detail]);
        }
        if(requested)meta.push([tr('裂分模式'),curves?patternName:tr('位移中心')]);
      }
      meta.push([tr('位移模型'),methodLabel]);
      if(map)meta.push([tr('构象平均'),map.method,'298.15 K',...map.views.map(v=>fmt(v.weight,5))]);
      if(method!=='base')desc+=gap()+methodLabel;
      if(medium){
        meta.push([tr('溶剂'),label]);desc+=gap()+label;
        if(compare){
          meta.push([tr('叠谱'),comparisonName],['Δδ',label+' − '+comparisonName]);
          notes=(curves?notes+gap():'')+'Δδ = δ('+label+') − δ('+comparisonName+')';
        }
        if(guides.length)meta.push([tr('溶剂峰')+' (ppm)',...guides]);
      }
    }
    const valid=points.filter(a=>Number.isFinite(a.x));
    if(!valid.length)return fail(tr('可比环境样本不足，无法给出预测值'));
    if(!dim&&valid.length>512)return fail(mass?tr('峰数过多，请提高强度阈值'):tr('最多显示 512 个预测峰'));
    function pick(a,scroll=false,reference=false){
      if(!live()||!active)return;
      const field=signal.querySelector('.sp-annotation input');
      if(field&&field===document.activeElement&&field.value!==field.defaultValue)return;
      selectedPeak=a;
      selection=a.ids?.length?a.ids:row.atoms;
      const second=!!(reference && compare && Number.isFinite(a.reference));
      const shift=second?a.reference:a.x;
      if(!mass)link(a.ids||[],atomPick);
      picture.halo(a.ids||[]);active.select(a,second);
      const value=shift==null?tr('样本不足'):mass?[h('i',{},'m/z'),' '+fmt(a.x,xPlaces)]:dim?fmt(a.x)+' / '+fmt(a.y,key==='COSY'?2:1)+' ppm':fmt(shift,xPlaces)+' ppm';
      if(mass||dim){
        const text=mass?tr('相对强度')+' '+peakPct(a.y)+'%':modeName+' · '+tr('间隔键数')+' '+[...a.bonds].join('/');
        signal.replaceChildren(h('strong',{},value),h('span',{},text));
        if(mass){
          const contributions=a.components.filter((c,i)=>!i||c.p>=a.p*.0005);
          for(const c of contributions.slice(0,4)){
            const rank=h('div',{class:'sp-quantities',title:'m/z '+fmt(c.x,7)});
            rank.append(h('span',{},c.assignment));
            if(a.lines>1)rank.append(h('span',{},percentage(100*c.p/a.p)+'%'));
            signal.append(rank);
          }
          if(shape.value==='profile')signal.append(h('span',{},'FWHM ≈ '+compact(a.x/Number(resolution.value),3)+' m/z'));
          if(a.lines>1)signal.title=tr('分量比例按所选峰计算。');
          else signal.title=tr('M 表示按标记和各元素最丰同位素计算的组成。');
        }
      }else{
        // Keep quantities with their units even when the sidebar narrows.
        const valueRow=h('div',{class:'sp-quantities'},h('strong',{},value));
        if(shift!=null)valueRow.append(h('span',{title:fmt(shift*mhz,2)+' Hz'},fmt(shift*mhz,1)+' Hz'));
        const labels=h('div',{class:'sp-quantities sp-sites'},
          h('span',{},a.label+'　'+tr('核数')+'\u00a0'+a.weight),
          h('span',{},(a.part?tr('位点'):tr('原子编号'))+'\u00a0'+numberList(a)));
        signal.replaceChildren(valueRow,labels);
        if(a.pattern)signal.append(h('div',{class:'sp-quantities sp-coupling'},h('strong',{},a.pattern),h('span',{},'|J| ≈ '+couplingLabel(a)+' Hz')));
      }
      if(compare){
        const delta=Number.isFinite(a.change)?'Δδ '+fmt(a.change,xPlaces)+' ppm':'';
        signal.append(h('div',{class:'sp-quantities'},h('span',{class:second?'sp-secondary':'sp-primary'},
          a.generic?tr('通用'):second?comparisonName:label),h('span',{title:notes},delta)));
      }
      if(!dim&&!mass){
        const env=estimateDetail(h,a,key,overlap.filter(g=>g.indices.includes(a.index)));
        if(env.childNodes.length)signal.append(env);
        if(assignments&&!assignments.stale)signal.append(assignmentField({
          h,item:a,store:assignments,drafts,write:writeNotebook,live,changed:()=>{
            assignments=assignmentIndex(doc,row.atoms);
            redraw();
          },message
        }));
      }
      table?.select(a,scroll,second);
    }
    points.forEach((a,i)=>a.index=i);
    tools.hidden=false;
    chart.tabIndex=0;chart.setAttribute('role','group');
    chart.setAttribute('aria-label',tr('谱图。方向键平移或调节峰高，加减键缩放，Home 恢复全谱'));
    active=plotTools({h,chart,bar,readout,reset,dim,mass,key,modeName,xPlaces,valid,pick,mhz,width:Number(width.value),live,profile:mass&&shape.value==='profile'?Number(resolution.value):0,overlay,curves,guides,previous:view});
    summary=desc+(!mass&&!dim?gap()+mhz+' MHz'+(Number(width.value)>0?gap()+'FWHM '+width.value+' Hz':''):'');
    if(!mass)details.append(h('p',{},notes));
    const preciseRows=points.map((p,i)=>{
      // Retain extra digits for comparison, copy and export, in the current sort order.
      const row=shownRows[i].slice();
      if(mass){row[0]=fmt(p.x,6);row[1]=fmt(p.y,3);}
      else if(dim)row[1]=fmt(p.y,2);
      else if(p.delta!=null)row[1]=fmt(p.delta*mhz,2);
      return row;
    });
    const output=(ordered, order=points)=>{
      if(!live())return;
      const precise=order.map(p=>preciseRows[p.index]);
      exportRows=[[title],...meta,[notes],[],columns,...precise];
      if(mass&&shape.value==='profile'){
        exportRows.push([],[tr('同位素分量')],[tr('质心峰')+' m/z','m/z',tr('同位素分量'),tr('峰内占比')+' (%)','FWHM (m/z)']);
        for(const p of order)for(const c of p.components)exportRows.push([fmt(p.x,6),fmt(c.x,8),c.assignment,
          compact(100*c.p/p.p,8),compact(c.x/Number(resolution.value),8)]);
      }
      if(!mass&&!dim&&method!=='base'){
        exportRows.push([],[tr('参考环境')],[tr('位点'),'δ (ppm)',tr('通用模型 90% 区间')+' (± ppm)',tr('结构数'),'P10 (ppm)',tr('中位数')+' (ppm)','P90 (ppm)']);
        for(const p of order)if(p.profile)exportRows.push([numberList(p),fmt(p.unsolvated,4),fmt(p.radius,4),...p.profile]);
        if(order.some(p=>p.spinClass)){
          exportRows.push([],[tr('原子编号'),tr('自旋体系')]);
          for(const p of order)if(p.spinClass)exportRows.push([numberList(p),p.spinClass]);
        }
        if(map){
          exportRows.push([],[tr('构象平均'),map.method],[tr('原子编号'),'δ (2D)',...map.views.map((_,j)=>'δ #'+(j+1))]);
          for(const p of order)if(p.conformers)exportRows.push([numberList(p),fmt(p.topological,4),...p.conformers.map(x=>fmt(x,4))]);
        }
      }
      if(overlap.length){
        exportRows.push([],[tr('峰重叠')],['δ max (ppm)','δ min (ppm)',tr('原子编号')]);
        for(const group of overlap)exportRows.push([fmt(group.high,5),fmt(group.low,5),group.indices.map(i=>numberList(points[i])).join(' / ')]);
      }
      if(curves){
        exportRows.push([],[tr('模拟谱线')],[tr('溶剂'),'δ (ppm)','ν (Hz)',tr('相对面积'),tr('原子编号')]);
        for(const [sample,lines] of [[label,curves.primary],[comparisonName,curves.secondary]]){
          for(const p of [...lines].sort((a,b)=>b.x-a.x)){
            const ids=[...new Set((p.mixed||[p.index]).flatMap(i=>points[i].indices))].map(i=>i+1).sort((a,b)=>a-b);
            exportRows.push([sample,fmt(p.x,7),fmt(p.x*mhz,5),fmt(p.y,7),ids.join(', ')]);
          }
        }
      }
      if(!mass)exportRows.push([],...licence.split('\n').map(line=>[line]));
      report={molecule:picture.board,headers:columns,rows:ordered,legend:notes,license:licence};
    };
    output(shownRows);
    table=peakTable({h,data,columns,points,values:shownRows,preciseRows,sortKeys,pick,focus:active.focusPeak,paired:!!compare,onSort:output,previous:sorted});
    if(!dim&&!mass){
      shiftText=shiftList({points,modeName,key,mhz,label,places:xPlaces,licence,assignment:include?assignments?.label:null});
      shiftBtn.disabled=!shiftText;
    }
    peakBtn.disabled=false;
    message(metrics);enable(true,true);
    pick(points[view?.index]||valid.reduce((a,b)=>a.y>=b.y?a:b),!!view,view?.secondary);
  }
  const observer=new ResizeObserver(()=>active?.resize());
  observer.observe(chart);
  fill();
  return {stop:()=>{seq++;geometry.cancel();observer.disconnect();shiftBtn.disabled=peakBtn.disabled=true;},table:()=>active?.interval?[...exportRows,[],[active.interval.detail]]:exportRows,
    vector:()=>graphic(active.exportPlot(),exportTitle(),exportSummary(),licence)};
}
