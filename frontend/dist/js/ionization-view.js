import { ticks, axisLabel, labelWidth } from './lab-ticks.js';
import { tr } from './i18n.js';
import {goodness,compact,percentage,decimals,displayNumber} from './display-precision.js';
import { svg,ink,blue } from './research-ui.js';
import { tabular } from './analysis.js';
import { canvasStructures } from './structure-order.js';
import { chemicalIndex } from './series-compare.js';
import { withMol } from './rdkit.js';
import {loadAqueous,aqueousEstimates,aqueousSource,propertyFields} from './aqueous.js';
import { diprotic,twoStepCharge,speciation,finiteValue,fitTitration,titrationSignal } from './ionization.js';

export function ionPlot(points,label,active,samples=[],lines=null){
  const el=svg('svg',{xmlns:'http://www.w3.org/2000/svg',width:610,height:228,viewBox:'0 0 610 228',role:'img','aria-label':label});
  const X=points.map(r=>r[0]),Y=[...points,...samples].map(r=>r[1]);
  let min=Math.min(...Y),max=Math.max(...Y);
  if(lines){min=0;max=100;}
  if(max-min<1e-8){min-=.5;max+=.5;}
  const x=a=>70+520*(a-X[0])/(X.at(-1)-X[0]),y=b=>190-156*(b-min)/(max-min);
  const txt=(u,v,s,a='middle')=>svg('text',{x:u,y:v,fill:ink,'text-anchor':a,'font-size':12,'font-family':'Arial, sans-serif'},String(s));
  el.append(svg('rect',{width:610,height:228,fill:'#fff'}),txt(70,17,label,'start'));
  for(const v of ticks(min,max,4)){
    el.append(svg('path',{d:'M70 '+y(v)+'H590',stroke:'#e1e6eb'}),txt(63,y(v)+4,axisLabel(v,59),'end'));
  }
  for(const v of ticks(X[0],X.at(-1),7)){
    const t=axisLabel(v,55);
    el.append(txt(Math.min(607-labelWidth(t)/2,x(v)),206,t));
  }
  el.append(svg('path',{d:'M70 28V190H590',stroke:ink,fill:'none'}),txt(325,223,'pH'));
  if(lines){
    const colors=['#22659a','#333d48','#98511f'];
    for(const [i,line] of lines.entries()){
      const style={fill:'none',stroke:colors[i],'stroke-width':1.8,'stroke-dasharray':['5,3','none','2,2'][i]};
      const u=350+84*i;
      el.append(svg('path',{...style,d:line.points.map(([a,b],j)=>(j?'L':'M')+x(a).toFixed(2)+' '+y(b).toFixed(2)).join(' ')}),
        svg('path',{...style,d:'M'+u+' 13h26'}),txt(u+32,17,line.label,'start'));
    }
    el.append(svg('path',{d:'M'+x(active[0])+' 29V190',stroke:'#8a6949','stroke-dasharray':'4,3'}));
    for(const [i,line] of lines.entries())el.append(svg('circle',{cx:x(active[0]),cy:y(line.actual),r:3.3,fill:colors[i]}));
    return el;
  }
  el.append(svg('path',{d:points.map(([a,b],i)=>(i?'L':'M')+x(a).toFixed(2)+' '+y(b).toFixed(2)).join(' '),fill:'none',stroke:blue,'stroke-width':1.8}));
  for(const [a,b] of samples)el.append(svg('circle',{cx:x(a),cy:y(b),r:2.8,fill:'#a04520'}));
  if(active)el.append(svg('path',{d:'M'+x(active[0])+' 29V190',stroke:'#8a6949','stroke-dasharray':'4,3'}),
    svg('circle',{cx:x(active[0]),cy:y(active[1]),r:3.5,fill:ink}));
  return el;
}
export function ionizationView(ui,h){
  const {app,ed}=ui;
  if(ui.modal||ed.drag||ui.editLocked)return;
  app.commitInput();
  const ids=ed.selectedAtomIds(),rows=canvasStructures(ui.doc,ids.size?ids:null);
  const row=rows.length===1?rows[0]:null;
  const index=row&&row.atoms.reduce((s,i)=>s+(ui.doc.atoms.get(i).charge||0),0)===0&&!row.atoms.some(i=>ui.doc.atoms.get(i).rad)&&chemicalIndex(ui.doc,row);
  const neutral=index&&!index.smiles.includes('.');
  const prediction=neutral?withMol(index.smiles,m=>JSON.parse(m.get_descriptors()).CrippenClogP):null;
  const btn=(s,fn)=>h('button',{class:'btn small',type:'button',onclick:fn},s);
  const entry=(id,name,value='')=>h('input',{id,'aria-label':name,type:'text',inputmode:'decimal',value,maxlength:18});
  const pKa=entry('ion-pka','pKₐ'),pH=entry('ion-ph','pH','7.4'),logP=entry('ion-logp','log P');
  const kind=h('select',{'aria-label':tr('解离类型')},h('option',{value:'acid'},tr('一元酸')),h('option',{value:'base'},tr('一元碱')));
  const multi=['diacid','ampholyte','dibase'];
  [tr('二元酸'),tr('两性物质'),tr('二元碱')].forEach((s,i)=>kind.append(h('option',{value:multi[i]},s)));
  const primary=h('span',{},'pKₐ'),second=entry('ion-pka2','pKₐ₂');
  const multiHint=tr('净电荷为零的组分可含两性离子。');
  const singleHint=tr('适用于单一酸碱平衡，假设只有中性形式进入有机相。碱请填写共轭酸的 pKₐ。');
  const hint=h('p',{class:'note'});
  const estimate=btn(tr('带入估算值'),()=>{logP.value=decimals(prediction,2);estimated=true;refresh();});
  estimate.disabled=!Number.isFinite(prediction);
  const metric=h('select',{'aria-label':tr('曲线')},h('option',{value:'neutral'},tr('中性形式占比')),h('option',{value:'d'},'log D'));
  const panel=h('div',{class:'ion-plot'}),output=h('div',{class:'ion-output',role:'status'}),note=h('div',{class:'note'});
  const err=h('div',{class:'warntext',role:'alert'}),fitErr=h('div',{class:'warntext',role:'alert'});
  const table=h('textarea',{class:'ion-table',rows:6,spellcheck:'false','aria-label':tr('pH 与信号'),placeholder:'pH     A'});
  const fitText=h('div',{role:'status',class:'ion-fit-summary'}),fitPlot=h('div',{class:'ion-plot'});
  const apply=btn(tr('采用拟合值'),()=>{pKa.value=decimals(fit.pKa,2);fromModel=null;fromFit=true;refresh();});
  const fitBtn=btn(tr('拟合 pKₐ'),()=>{
    invalidate();
    try{
      fit=fitTitration(table.value);
      const a=fit.rows[0][0],b=fit.rows.at(-1)[0],mid=fit.pKa;
      const xy=Array.from({length:161},(_,i)=>{const x=a+(b-a)*i/160;return [x,titrationSignal(x,fit)];});
      fitPlot.replaceChildren(ionPlot(xy,tr('信号'),[mid,titrationSignal(mid,fit)],fit.rows));
      const result=(label,value)=>h('span',{},label+' ',h('strong',{},displayNumber(value)));
      fitText.replaceChildren(result('pKₐ',decimals(mid,2)),result('R²',goodness(fit.r2,fit.ss)),
        result('RMSE',compact(fit.rmse,2)));
      fitText.title='pKₐ '+compact(mid,7)+'    R² '+goodness(fit.r2,fit.ss,7)+'    RMSE '+compact(fit.rmse,6);
      apply.disabled=false;
    }catch(e){fitErr.textContent=e.message;}
  });
  const file=h('input',{type:'file',hidden:true,accept:'.txt,.tsv,.csv'});
  const read=btn(tr('读取数据…'),()=>file.click());
  let fit=null,fromFit=false,estimated=false,curve=null,payload='',fromModel=null,fromSecond=null,values={};
  const forecast=h('div',{class:'aq-forecast',hidden:true});
  async function predict(){
    if(!neutral)return;
    try{
      const model=await loadAqueous();
      if(ui.modal!==owner)return;
      values=withMol(index.smiles,m=>aqueousEstimates(m,model))||{};
      if(!Object.keys(values).length){domain.textContent=tr('当前结构没有适用的预测值。可手动输入或用滴定数据拟合。');return;}
      const text=tr('结构预测');
      forecast.append(h('strong',{},text));
      const cards=[];
      for(const [key,label] of propertyFields){
        const result=values[key];if(!result)continue;
        const sol=key==='logS';
        const span=decimals(result.lower,1)+' – '+decimals(result.upper,1);
        const link=sol?h('div',{class:'aq-entry'}):h('button',{type:'button',class:'aq-entry',onclick:()=>{
          kind.value=key==='basePka'?'base':'acid';fromSecond=null;second.value='';
          pKa.value=decimals(result.value,1);fromFit=false;fromModel=result;refresh();
        }});
        if(!sol){cards.push(result);link._result=result;link.setAttribute('aria-label',tr('采用预测值')+' '+label);}
        link.title=(sol?'log₁₀(S / mol L⁻¹)':tr('采用预测值'))+'    '+tr('90% 预测区间')+'  '+span+'    '+aqueousSource;
        link.append(h('span',{},label),h('b',{},decimals(result.value,1)),h('small',{},span));
        forecast.append(link);
      }
      forecast.append(h('small',{class:'aq-caption'},tr('90% 预测区间')));
      forecast.hidden=false;
      const a=values.acidPka,b=values.basePka;
      if(a?.sites===1&&b?.sites===1&&a.upper<b.lower){
        const useBoth=btn(tr('带入两步解离'),()=>{
          touched=true;kind.value='ampholyte';fromFit=false;fromModel=a;fromSecond=b;
          pKa.value=decimals(a.value,1);second.value=decimals(b.value,1);refresh();
        });
        controls.append(useBoth);
      }
      if(!pKa.value.trim()&&!table.value.trim()&&cards.length===1&&cards[0].sites===1&&!touched)
        forecast.querySelector('button')?.click();
    }catch{if(ui.modal===owner)err.textContent=tr('无法加载本地预测模型');}
  }
  let touched=false;
  function invalidate(){
    fit=null;fitText.title=fitText.textContent=fitErr.textContent='';apply.disabled=true;fitPlot.replaceChildren();
    if(fromFit){fromFit=false;pKa.value='';refresh();}
  }
  table.addEventListener('input',invalidate);
  file.addEventListener('change',async()=>{
    const f=file.files[0];file.value='';if(!f)return;
    try{
      if(f.size>150000)throw Error(tr('文件过大，请分批添加。'));
      table.value=await f.text();invalidate();
    }catch(e){fitErr.textContent=e.message;}
  });
  const exportAs=async ext=>{
    if(!curve)return;
    const data=ext==='svg'?new XMLSerializer().serializeToString(curve):'\uFEFF'+payload;
    await app.queueFileSave({title:tr('导出'),protectOwner:true,defaultName:'OpenDraw-pH.'+ext,filters:[{DisplayName:ext.toUpperCase(),Pattern:'*.'+ext}],data});
    return false;
  };
  function predictedRows(){
    return [[aqueousSource,'prediction','lower 90%','upper 90%'],...propertyFields.filter(([key])=>values[key])
      .map(([key,label])=>[label,values[key].value,values[key].lower,values[key].upper])];
  }
  function distribution(k1,k2,p){
    const r=diprotic(kind.value,k1,k2,p);
    const lo=Math.min(0,Math.floor(p)),hi=Math.max(14,Math.ceil(p));
    const rows=Array.from({length:10*(hi-lo)+1},(_,i)=>diprotic(kind.value,k1,k2,lo+i/10));
    const label=z=>z>0?'+'+z:String(z).replace('-','−');
    const lines=r.charges.map((z,i)=>({label:label(z),actual:100*r.fractions[i],points:rows.map(t=>[t.pH,100*t.fractions[i]])}));
    curve=ionPlot(lines[0].points,tr('净电荷分布')+' (%)',[p],[],lines);
    const source1=fromModel?aqueousSource:'input',source2=fromSecond?aqueousSource:'input';
    curve.prepend(svg('desc',{},kind.value+' pKa1 '+compact(k1,5)+' ('+source1+') pKa2 '+compact(k2,5)+' ('+source2+')'));
    panel.replaceChildren(curve);
    const line=t=>[t.pH,...t.fractions,t.meanCharge];
    const header=['pH',...r.charges.map(z=>'Fraction z='+label(z)),'Mean net charge'];
    payload=tabular([['Model',kind.value],['pKa1',k1,source1],['pKa2',k2,source2],
      ...(fromModel||fromSecond?[['SMILES',index.smiles],...predictedRows()]:[]),
      header,line(r),[],header,...rows.map(line)]);
    output.replaceChildren(...lines.map(l=>h('span',{class:'aq-charge'},'z = '+l.label+' ',h('strong',{},percentage(l.actual)+'%'))));
    output.title='pH '+p+'    '+lines.map(l=>l.label+'   '+compact(l.actual,5)+'%').join('    ');
    hint.title=multiHint;
    if(fromModel||fromSecond)hint.textContent=tr('两步解离采用独立预测值，可输入逐级 pKₐ。');
  }
  function refresh(){
    const two=Object.hasOwn(twoStepCharge,kind.value);
    primary.textContent=two?'pKₐ₁':'pKₐ';pKa.setAttribute('aria-label',primary.textContent);
    secondField.hidden=!two;
    logPField.hidden=estimate.hidden=metric.hidden=details.hidden=two;
    hint.title='';
    hint.textContent=two?multiHint:singleHint;
    pKa.title=fromFit?compact(fit.pKa,7):fromModel?aqueousSource+'  '+compact(fromModel.value,6):'';
    second.title=fromSecond?aqueousSource+'  '+compact(fromSecond.value,6):'';
    for(const b of forecast.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b._result===fromModel||b._result===fromSecond));
    logP.title=estimated?compact(prediction,7):'';
    curve=null;output.title=output.textContent=err.textContent=note.textContent='';panel.replaceChildren();
    for(const b of owner.dlg.querySelectorAll('.dfoot button:not(.primary)'))b.disabled=true;
    note.textContent='';
    if(!two&&!pKa.value.trim()){note.textContent=tr('请输入已知 pKₐ，或从下方滴定数据拟合。');return;}
    try{
      // Preserve the unrounded fit until the user edits the parameter.
      const k=fromFit?fit.pKa:fromModel?.value??finiteValue(pKa.value),p=finiteValue(pH.value);
      if(two){
        if(!pKa.value.trim()||!second.value.trim())return;
        distribution(k,fromSecond?.value??finiteValue(second.value),p);
        for(const b of owner.dlg.querySelectorAll('.dfoot button:not(.primary)'))b.disabled=false;
        return;
      }
      const lp=estimated?prediction:logP.value.trim()?finiteValue(logP.value):null;
      const r=speciation(kind.value,k,p,lp);
      if(lp==null&&metric.value==='d')throw Error(tr('绘制 log D 曲线需要中性形式的 log P。'));
      const lo=Math.min(0,Math.floor(p)),hi=Math.max(14,Math.ceil(p));
      const rows=Array.from({length:10*(hi-lo)+1},(_,i)=>speciation(kind.value,k,lo+i/10,lp));
      const pair=q=>[q.pH,metric.value==='d'?q.logD:q.neutral*100];
      curve=ionPlot(rows.map(pair),metric.value==='d'?'log D':tr('中性形式占比')+' (%)',pair(r));
      if(fromModel)curve.prepend(svg('desc',{},aqueousSource+' '+kind.value+' pKa '+decimals(k,1)));
      panel.replaceChildren(curve);
      output.textContent=[tr('中性形式')+' '+percentage(100*r.neutral)+'%',tr('离子形式')+' '+percentage(100*r.ionized)+'%',
        lp!=null?'log D '+decimals(r.logD,fromModel?1:2):''].filter(Boolean).join('　');
      if(fromModel&&(fromModel.sites>1||values.acidPka&&values.basePka))
      hint.textContent=tr('仅显示所选的单步解离。');
    output.title=['pH '+p,compact(100*r.neutral,6)+'%',compact(100*r.ionized,6)+'%',lp!=null?'log D '+compact(r.logD,7):''].filter(Boolean).join('    ');
      note.textContent=[fromFit?tr('pKₐ 来自本次拟合。'):fromModel?'pKₐ · '+tr('结构预测')+' ('+aqueousSource+')':pKa.value.trim()?'pKₐ · '+tr('输入数据'):'',estimated?tr('log P 按 Wildman–Crippen 原子贡献法估算。'):''].join(' ');
      const line=q=>[q.pH.toFixed(3),q.neutral.toFixed(8),q.ionized.toFixed(8),q.logD?.toFixed(6)??''];
      payload=tabular([['Model',kind.value],['pKa',k,fromFit?'fit':fromModel?aqueousSource:'input'],['log P',lp??'',estimated?'Wildman-Crippen':'input'],
        ['SMILES',estimated||fromModel?index.smiles:''],
        ...(fromModel?predictedRows():[]),
        ['pH','Neutral fraction','Ionized fraction','log D'],line(r),[],
        ['pH','Neutral fraction','Ionized fraction','log D'],...rows.map(line),
        ...(fromFit&&fit?[[],['R2',fit.r2,'RMSE',fit.rmse],['pH','Observed','Fitted','Residual'],
          ...fit.rows.map(([x,y])=>[x,y,titrationSignal(x,fit),y-titrationSignal(x,fit)])]:[])]);
      for(const b of owner.dlg.querySelectorAll('.dfoot button:not(.primary)'))b.disabled=false;
    }catch(e){err.textContent=e.message;}
  }
  for(const el of [kind,pKa,second,pH,logP,metric])el.addEventListener('input',()=>{
    if(el===pKa||el===kind)touched=true;
    if(el===pKa){fromFit=false;fromModel=null;}
    if(el===second){fromSecond=null;touched=true;}
    if(el===kind){
      if(fromModel||Object.hasOwn(twoStepCharge,kind.value)||second.value||primary.textContent==='pKₐ₁'){
        fromModel=fromSecond=null;fromFit=false;pKa.value=second.value='';
      }
    }
    if(el===logP)estimated=false;refresh();
  });
  const field=(name,input)=>h('label',{},name,input);
  const secondField=field('pKₐ₂',second),logPField=field('log P',logP);
  const controls=h('div',{class:'scheme-edit'},kind,field(primary,pKa),secondField,field('pH',pH),logPField,estimate);
  const details=h('details',{},h('summary',{},tr('从滴定数据拟合 pKₐ')),
      h('p',{class:'note'},tr('输入同一条件下的 pH 和吸光度，或其他与组分比例线性相关的信号。数据应覆盖转变两端的平台。')),
      h('div',{class:'ion-fit'},table,fitPlot),h('div',{class:'scheme-edit'},file,read,fitBtn,apply,fitText),fitErr);
  const domain=h('p',{class:'note'},neutral?'':tr('结构预测需要单一、完整的中性分子。'));
  const help=h('details',{class:'method-details'},h('summary',{},tr('方法与适用范围')),
    h('p',{class:'note'},tr('OpenDraw AQ1 仅显示适用范围内的预测值。预测区间用于估计模型误差，无法替代实测。')),
    h('p',{class:'note'},tr('分布曲线按所选解离模型计算。滴定拟合要求信号与组分比例呈线性关系。')),domain);
  const body=h('div',{class:'ion-pane'},forecast,controls,hint,h('div',{class:'scheme-edit'},metric,output),note,err,panel,details,help);
  ui.openModal(tr('解离与分配'),body,[{label:tr('导出曲线…'),run:()=>exportAs('svg')},
    {label:tr('导出数据…'),run:()=>exportAs('tsv')},{label:tr('关闭'),cancel:true}],{wide:true});
  const owner=ui.modal;invalidate();refresh();predict();
}
