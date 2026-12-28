import {tr} from './i18n.js';
import {backend} from './backend.js';
import {compact as f,decimals,percentage,goodness as rSquared,withError,wavelengthScale,scientificLabel,displayNumber} from './display-precision.js';
import {tabular} from './analysis.js';
import {spectrumText,curveName} from './research-values.js';
import {signalBasis} from './optical-units.js';
import {emissionText,uvExtensions} from './uv-file.js';
import {photoNumber,photoPairs} from './photo-input.js';
import {emission,observer,cieSource,photonRow,quantumYield,sternVolmer} from './photometry.js';
import {emissionPlot,regressionPlot,decayPlot} from './photo-plot.js';

const timeScale={ps:.001,ns:1,'µs':1e3,ms:1e6,s:1e9};
// An uncertainty can exceed the estimate by several orders of magnitude.
// Keep its sign and one significant digit rather than reporting a false zero.
function estimate(value,se){
  const [v,s]=withError(value,se);
  return [value!==0&&Number(v)===0?f(value,1):v,s];
}
const negativeNote=d=>d?tr('积分节点中有 {0}/{1} 个负值，最低 {2}（{3} nm），首末负值位置 {4}–{5} nm。',
  d.count,d.total,f(d.minimum,6),f(d.minimumAt,7),f(d.first,7),f(d.last,7)):'';
const fitWarning=()=>tr('固定截距下，负 R² 表示拟合的残差平方和大于用观测均值预测的残差平方和。');
const dataText=xy=>xy.map(v=>v.join('\t')).join('\n');
const errors=()=>({
  observer:tr('无法读取色匹配函数。'),number:tr('请输入有效数值。'),emission:tr('请核对波长、强度和基线。'),
  window:tr('积分范围应位于光谱内。'),pairs:tr('请核对两列数据和单位。'),
  decay:tr('时间须递增，数据限 16 至 50000 行。'),interval:tr('请选择包含衰减段的拟合区间。'),
  counts:tr('泊松拟合需要非负整数计数。'),irf:tr('仪器响应须非负，与衰减曲线共用等间距时间轴。'),
  countUnits:tr('泊松拟合需要原始计数。计数率、功率和相对强度请用最小二乘拟合。'),
  yieldIntegral:tr('发射与色坐标')+' · '+tr('请先将功率或每纳米强度换算为校正后的发射光子积分。'),
  yieldNormalized:tr('两列为激发波长处的吸光度与校正后的光子积分。'),
  yieldUnits:tr('样品与参比的积分单位不同，请先统一单位。'),
  unresolved:tr('无法分辨寿命分量，请调整区间或减少分量。'),blank:tr('请加入浓度为零的空白样。'),
  sv:tr('至少输入三个浓度，强度或寿命须为正。'),yield:tr('请核对吸光度、发光积分、标准产率和折射率。'),
  series:tr('每组请用一个测量点或至少三个点。'),free:tr('拟合截距时每组至少需要三个点。')
});
function example(key){
  const lines=(n,fn)=>dataText(Array.from({length:n},(_,i)=>fn(i)));
  if(key==='em')return {input:lines(201,i=>[380+i*2,+(Math.exp(-.5*((i-72)/17)**2)+.15*Math.exp(-.5*((i-99)/16)**2)).toPrecision(7)]),
    unit:'energy',baseline:'0'};
  if(key==='decay')return {input:lines(321,i=>[i/10,Math.round(12000*Math.exp(-i/13)+4000*Math.exp(-i/56)+7)]),
    unit:'ns',background:true,order:'2',log:true};
  if(key==='qy')return {input:'0.02\t38\n0.04\t75\n0.06\t109',ref:'0.02\t45\n0.04\t88\n0.06\t129',
    n:'1.36',refN:'1.36',standard:'55'};
  return {input:'0\t100\n0.1\t82.8\n0.25\t66.9\n0.5\t49.8\n1\t33.7',unit:'mM'};
}
export const photoMethods=()=>[['record',tr('测试条件')],['em',tr('发射与色坐标')],['decay',tr('寿命拟合')],['qy',tr('相对量子产率')],['sv','Stern–Volmer']];

export function opticalPage({h,pane,toolbar,method,state,rec,button,save,message,record,refresh,live}){
  let worker=null,ticket=0,output=null;
  const title=photoMethods().find(a=>a[0]===method)[1];
  const memo=state[method]??={};
  const fields=h('div',{class:'op-fields'}),info=h('div',{class:'op-results','aria-live':'polite'});
  const lab=h('div',{class:'opt-lab'},fields,info);
  const inputs={},unitVals=a=>a.map(k=>[k,k]);
  const active=()=>live()&&lab.isConnected;
  const submit=button(tr('计算'),run,'btn primary small');
  const sample=button(tr('示例'),()=>{
    const data=example(method);
    const sources=new Set(method==='qy'?['input','ref']:['input']);
    const defaults=method==='qy'?['n','refN','standard']:method==='decay'?['order']:[];
    state[method]={...data,sample:sources,exampleDefaults:new Set(defaults)};
    refresh();
  },'linkbtn');
  function terminate(){
    ticket++;
    worker?.terminate();worker=null;submit.textContent=tr('计算');submit.disabled=false;
  }
  function clearOutput(){
    output=null;toolbar.querySelector('.op-actions')?.remove();
    fields.querySelector('.op-record')?.remove();
  }
  function placeholder(){
    clearOutput();
    info.replaceChildren(h('div',{class:'op-placeholder'},
      h('span',{},({em:'CIE 1931',decay:'I(t)',qy:'Φ',sv:'I₀ / I'})[method]),h('span',{},tr('粘贴两列数据或导入文件'))));
  }
  function reset(){terminate();placeholder();message('');sample.hidden=!empty();checkImports();}
  function empty(){return !['input','ref','irf'].some(k=>memo[k]?.trim())&&!memo.file;}
  const pair=(...kids)=>fields.append(h('div',{class:'op-pair'},kids));
  function field(k,text,def='',options=null,caption=text){
    const el=options?h('select',{},options.map(([v,l])=>h('option',{value:v},l))):
      h('input',{type:'text',maxlength:26,inputmode:'decimal'});
    el.value=memo[k]??def;
    inputs[k]=el;
    el.dataset.param=k;el.setAttribute('aria-label',text);
    el.addEventListener(options?'change':'input',()=>{memo.exampleDefaults?.delete(k);memo[k]=el.value;reset();});
    return h('label',{class:'nb-field',...(caption===text?{}:{title:text})},h('span',{},scientificLabel(h,caption)),el);
  }
  function flag(k,label,def=false){
    const el=h('input',{type:'checkbox','data-param':k});
    el.checked=memo[k]??def;inputs[k]=el;
    el.onchange=()=>{memo[k]=el.checked;reset();};
    return h('label',{class:'op-check'},el,label);
  }
  function source(k,label,hint){
    const el=h('textarea',{rows:4,placeholder:hint,'aria-label':label,'data-param':k,spellcheck:'false',maxlength:8388608});
    el.value=memo[k]||'';inputs[k]=el;
    // A local edit to an example still uses example data. A replacement
    // (select all and paste, clear, or a successfully read file) retires
    // only that source. The other half of a sample/reference pair may remain.
    let replacing=false,retired=null;
    el.onbeforeinput=()=>{replacing=el.selectionStart===0&&el.selectionEnd===el.value.length;};
    const changed=(whole,action)=>{
      const prior=memo[k],undo=action==='historyUndo',redo=action==='historyRedo';
      // A textarea's native history restores the text only. Restore the
      // example flag on the same undo boundary, not on a same-value paste.
      if(undo&&el.value===retired){
        if(!memo.sample){
          memo.sample=new Set();
          const defaults=example(method);
          for(const key of memo.exampleDefaults)inputs[key].value=memo[key]=defaults[key];
        }
        memo.sample.add(k);
        if(method==='em')delete memo.userBasis;
      }
      memo[k]=el.value;delete memo.file;
      if(memo.failedImports)delete memo.failedImports[k];
      el.removeAttribute('aria-invalid');
      if(memo.sample){
        if((whole&&!undo&&!redo||!el.value.trim()||redo&&prior===retired)&&memo.sample.delete(k))retired=prior;
        if(!memo.sample.size)endExample();
        exampleBanner();
      }
      reset();if(method==='em')readBasis();
    };
    el.oninput=e=>{changed(replacing,e.inputType);replacing=false;};
    const open=h('input',{type:'file',hidden:true,accept:method==='em'?uvExtensions:'.txt,.csv,.tsv,.dat','data-import':k});
    open.onchange=async()=>{
      const file=open.files[0];
      open.value='';
      if(!file)return;
      reset();
      const id=ticket,pending=el.value;
      submit.disabled=true;
      try{
        if(file.size>8*1024*1024)throw RangeError('pairs');
        const bytes=await file.arrayBuffer();
        const txt=method==='em'?emissionText(bytes):spectrumText(bytes);
        if(!active()||id!==ticket||el.value!==pending)return;
        el.value=txt;changed(true);
      }catch(e){
        if(active()&&ticket===id){
          (memo.failedImports??={})[k]=e;
          checkImports();
        }
      }
    };
    const take=button(tr('导入')+'…',()=>open.click(),'linkbtn');
    return h('div',{class:'op-input'},h('div',{},h('label',{for:'op-'+k},label),take,open),
      Object.assign(el,{id:'op-'+k}));
  }
  const v=k=>inputs[k].value,check=k=>inputs[k].checked,num=(k,optional=false)=>photoNumber(v(k),optional);
  // Keep the previous text available for correction, but never silently
  // recalculate it after a failed import, even across method switches.
  function checkImports(){
    const k=Object.keys(memo.failedImports||{}).find(k=>inputs[k]&&(k!=='irf'||inputs[k].closest('details').open));
    if(!k)return;
    inputs[k].setAttribute('aria-invalid','true');
    failure(memo.failedImports[k],tr('原数据已保留。请重新导入或编辑数据后再计算。'));
    submit.disabled=true;
  }
  function failure(e,hint=''){
    terminate();clearOutput();
    const err=errors(),text=e.declaredUnit?tr('表头中的单位是 {0}，已选择 {1}。请核对后再计算。',e.declaredUnit,v('unit')):
      e.declaredSignal?tr('请核对两列数据和单位。')+' '+tr('信号')+' · '+e.declaredSignal+' ≠ '+
        (method==='sv'?(v('signal')==='τ'?tr('寿命'):tr('强度')):method==='qy'?'∫ I dλ':e.response?'IRF':'I(t)'):
      Object.hasOwn(err,e.message)?err[e.message]:
      e instanceof RangeError?tr('请核对输入数据。'):e.message;
    info.replaceChildren(h('div',{class:'op-problem',role:'alert'},
      [text||tr('请核对输入数据。'),e.signalUnit,negativeNote(e.negativeDetails),hint].filter(Boolean).join(' ')));
  }
  // Keep an explicit choice for the current source only. Replacing an
  // intensity column must not inherit the previous file's interpretation.
  const signalTag=h('span',{class:'op-signal-unit',hidden:true});
  function syncBasis(unit){
    if(!inputs.unit)return;
    memo.readUnit=unit;
    const basis=signalBasis(unit);
    if(!memo.userBasis)memo.unit=inputs.unit.value=memo.sample&&!unit?'energy':basis;
    inputs.unit.setAttribute('aria-invalid','false');
    // Keep the literal source unit separate from the conversion choice:
    // even a manually overridden photon trace retains its original unit.
    signalTag.textContent=[unit,memo.userBasis?tr('手动'):''].filter(Boolean).join('   ');
    signalTag.hidden=!signalTag.textContent;
    inputs.unit.title=[unit,memo.userBasis?tr('手动'):basis?tr('自动'):''].filter(Boolean).join(' ');
  }
  function readBasis(){
    if(!memo.sample)delete memo.userBasis;
    let unit;
    // Avoid parsing a large pasted series on each keystroke. The complete
    // series and header are always rechecked by run().
    try{if(memo.input?.trim()&&memo.input.length<=524288)unit=photoPairs(memo.input,'em').signalUnit;}catch{}
    syncBasis(unit);
  }
  function useSpectrum(){
    const options=rec.spectra.filter(s=>s.kind==='em');
    if(memo.file&&!options.includes(memo.file))delete memo.file;
    if(!options.length)return;
    const pick=h('select',{'aria-label':tr('发射光谱')},h('option',{value:''},tr('从档案选择发射光谱')),
      options.map((s,i)=>h('option',{value:i},curveName(s))));
    pick.value=memo.file?String(options.indexOf(memo.file)):'';
    pick.onchange=()=>{
      const file=pick.value===''?null:options[Number(pick.value)];
      if(file&&memo.sample)state[method]={file};
      else {memo.file=file;delete memo.userBasis;delete memo.unit;}
      refresh();
    };
    fields.append(pick);
  }
  if(method==='em'){
    useSpectrum();
    if(!memo.file){
      const input=source('input',tr('发射光谱'),'λ (nm)    I');
      input.querySelector('label').append(signalTag);
      fields.append(input);
    }else fields.append(signalTag);
    pair(field('unit',tr('强度类型'),'',[['',tr('请选择类型')],['energy',tr('能量')],['photon',tr('光子数')]]),field('baseline',tr('基线'),'0'));
    inputs.unit.options[0].disabled=true;
    inputs.unit.addEventListener('change',()=>{memo.userBasis=true;syncBasis(memo.file?.signalUnit||memo.readUnit);});
    if(memo.file)syncBasis(memo.file.signalUnit);
    else if(memo.input&&!memo.sample){if(memo.userBasis)syncBasis(memo.readUnit);else readBasis();}
    pair(field('from','λmin (nm)'),field('to','λmax (nm)'));
  }else if(method==='decay'){
    fields.append(source('input',tr('衰减曲线'),'t    I'));
    pair(field('unit',tr('时间单位'),'ns',unitVals(Object.keys(timeScale))),
      field('order',tr('分量数'),'0',[['0',tr('自动')],...unitVals(['1','2','3'])]));
    pair(field('from',tr('起点')),field('to',tr('终点')));
    fields.append(h('div',{class:'op-flags'},flag('background',tr('拟合背景'),true),flag('counts',tr('泊松计数')),flag('log','log₁₀ I',true)));
    const irf=h('details',{open:!!memo.irf},h('summary',{},tr('仪器响应')+' (IRF)'),source('irf',tr('响应曲线'),'t    IRF'));
    irf.addEventListener('toggle',()=>{if(v('irf').trim()||memo.failedImports?.irf)reset();});
    fields.append(irf);
  }else if(method==='qy'){
    fields.append(source('input',tr('样品'),'Aₑₓ    ∫ I dλ'),source('ref',tr('参比'),'Aₑₓ    ∫ I dλ'));
    pair(field('n',tr('样品折射率'),'1.333',null,'n ('+tr('样品')+')'),
      field('refN',tr('参比折射率'),'1.333',null,'n ('+tr('参比')+')'));
    pair(field('standard','Φref (%)'),flag('free',tr('拟合截距')));
    for(const el of [inputs.input,inputs.ref]){
      el.title=tr('两列为激发波长处的吸光度与校正后的光子积分。');
      el.setAttribute('aria-description',el.title);
    }
  }else{
    fields.append(source('input',tr('浓度与信号'),'[Q]    I'));
    pair(field('unit',tr('浓度单位'),'mM',unitVals(['M','mM','µM','nM'])),
      field('signal',tr('信号'),'I',[['I',tr('强度')],['τ',tr('寿命')]]));
    fields.append(flag('free',tr('拟合截距')));
    const dyn=h('details',{open:!!memo.tau0},h('summary',{},tr('动态猝灭')),field('tau0','τ₀ (ns)'));
    dyn.addEventListener('toggle',()=>{if(v('tau0').trim())reset();});
    fields.append(dyn);
  }
  const scope={
    em:tr('色坐标采用 CIE 1931 2° 标准观察者。峰位和积分只覆盖所选波段。请核对基线和强度类型。'),
    decay:tr('指数拟合得到的是所选区间的寿命分量。请结合仪器响应和残差判断，分量数不代表物种数。'),
    qy:tr('相对法使用参比量子产率、吸光度、发光积分和折射率。请保持样品与参比的采集条件一致。'),
    sv:tr('采用线性 Stern–Volmer 拟合。只有在动态猝灭假设成立时，才可用未猝灭寿命计算速率常数。')
  }[method];
  function endExample(){
    // Do not carry a demo yield standard, refractive index or fit order
    // into a measurement. Keep values that the user explicitly edited.
    const defaults={standard:'',n:'1.333',refN:'1.333',order:'0'};
    for(const k of memo.exampleDefaults)inputs[k].value=memo[k]=defaults[k];
    delete memo.sample;
  }
  const mixed=()=>method==='qy'&&memo.sample?.size===1||method==='decay'&&!!memo.irf?.trim();
  function origin(){
    if(!memo.sample)return memo.file?tr('档案光谱'):tr('输入数据');
    if(!mixed())return tr('示例数据');
    const remaining=method==='decay'?tr('衰减曲线'):memo.sample.has('ref')?tr('参比'):tr('样品');
    return tr('示例数据')+' ('+remaining+') + '+tr('输入数据');
  }
  function exampleBanner(){
    fields.querySelector('.op-example')?.remove();
    if(!memo.sample)return;
    fields.prepend(h('small',{class:'op-example'},origin(),button(tr('清空'),()=>{
      if(mixed()){
        for(const key of memo.sample){delete memo[key];if(memo.failedImports)delete memo.failedImports[key];}
        endExample();
      }else state[method]={};
      refresh();
    },'linkbtn')));
  }
  const yieldSE=tr('SE 仅反映斜率拟合误差，未计入参比产率和折射率的不确定性。');
  const emissionScope=tr('仅对所选波段积分。请事先校正仪器响应，扣除空白、激发漏光和散射光。');
  const runLine=h('div',{class:'op-run'},submit,sample);
  fields.append(runLine,
    h('details',{class:'method-details'},h('summary',{},tr('方法与适用范围')),h('p',{class:'hint'},scope),
      method==='qy'||method==='em'?h('p',{class:'hint'},method==='qy'?yieldSE:emissionScope):null));
  pane.append(lab);
  placeholder();
  sample.hidden=!empty();
  exampleBanner();
  checkImports();
  const header=(...rows)=>[[title,origin()],['Method',scope],...rows];
  function describe(plot){
    let tag=plot.querySelector('desc');
    if(!tag){tag=document.createElementNS('http://www.w3.org/2000/svg','desc');plot.append(tag);}
    tag.textContent=[tag.textContent,origin(),scope,output?.meta,output?.note].filter(Boolean).join(' · ');
    if(memo.sample)plot.querySelector('title').textContent=title+' ('+origin()+')';
  }
  function present(result){
    if(!active())return;
    terminate();output=result;
    const {plot,metrics,table=[],note='',archive}=result;
    const chart=h('div',{class:'op-chart'},plot);
    describe(plot);
    const detail=(v,short)=>{
      const title=Number.isFinite(v)?f(v,8):typeof v==='string'?v:'';
      return title&&title!==displayNumber(short)?{title}:{};
    };
    const stats=h('dl',{class:'op-stats'},metrics.map(([n,s,raw])=>h('div',{},h('dt',{},scientificLabel(h,n)),h('dd',detail(raw,s),displayNumber(s)))));
    const actions=h('div',{class:'op-actions'},
      button(tr('导出 TSV…'),()=>save(tabular(output.rows),'tsv','OpenDraw-'+method)),
      button(tr('导出 SVG…'),()=>save(new XMLSerializer().serializeToString(output.plot),'svg','OpenDraw-'+method)));
    if(archive&&!memo.sample){
      const add=button(tr('新增测试条件'),()=>{
        if(active()&&output===result)record({...archive,source:[origin(),title,archive.source].filter(Boolean).join(' · ').slice(0,320)});
      });
      // Emission already has three plot toggles and two exports. Use
      // the vacated example slot for the measurement action instead.
      if(result.view){
        add.classList.add('op-record');runLine.style.flexWrap='wrap';runLine.append(add);
      }else actions.append(add);
    }
    info.replaceChildren(stats,chart);
    if(result.view){
      const tabs=h('div',{class:'op-views',role:'group','aria-label':tr('图形')});
      const names=[['both',tr('并排')],['em',tr('发射光谱')],['xy','CIE 1931']];
      function display(id){
        memo.view=id;
        for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.view===id));
        const graphic=result.view(id);
        describe(graphic);
        chart.dataset.view=id;
        chart.replaceChildren(graphic);output.plot=graphic;
      }
      for(const [k,label] of names)tabs.append(h('button',{type:'button','data-view':k,onclick:()=>display(k)},label));
      actions.prepend(tabs);
      display(memo.view||'both');
    }
    if(table.length)info.append(h('div',{class:'op-table'},h('table',{},h('tbody',{},table.map((r,i)=>h('tr',{},r.map((v,j)=>
      h(i?'td':'th',detail(result.details?.[i-1]?.[j],v),i?displayNumber(v):scientificLabel(h,v)))))))));
    const line=h('p',{class:'hint op-origin'});
    if(result.photons){
      const {value,unit}=result.photons;
      // Copy a number suitable for the second yield column, not the
      // rounded, typeset exponent shown alongside it. Leave the toolbar
      // and plot width alone on both success and failure.
      const ok=h('span',{'aria-hidden':'true'},' ✓');
      ok.style.visibility='hidden';
      const caption=tr('复制')+' · '+value+' '+unit;
      const copy=button(tr('复制'),async()=>{
        if(!active()||output!==result)return;
        copy.title=caption;
        ok.style.visibility='hidden';
        await backend.copyText(String(value),{systemOnly:true});
        if(active()&&output===result){
          ok.style.visibility='visible';
          copy.title=tr('已复制')+' · '+value+' '+unit;
        }
      },'linkbtn');
      copy.append(ok);
      copy.title=caption;
      copy.style.paddingBlock='0';
      line.title=emissionScope;
      const quantity=h('span',{},displayNumber(f(value,5))+' '+unit+' ',copy);
      quantity.style.whiteSpace='nowrap';
      line.append(origin()+' · '+tr('发射光子积分')+' ',quantity);
    }else line.textContent=[origin(),title,result.signal].filter(Boolean).join(' · ');
    info.append(line);
    if(note)info.append(h('p',{class:'hint'},note));
    toolbar.append(actions);
  }

  function showDecay(r,xy,irf,signalUnit,irfUnit){
    const unit=v('unit'),ns=timeScale[unit];
    const metrics=[['τA ('+unit+')',f(r.ampMean,3),r.ampMean],['τI ('+unit+')',f(r.intMean,3),r.intMean],
      [r.counts?'D / dof':'R²',r.counts?decimals(r.reduced,2):rSquared(r.r2,r.rmse),r.counts?r.reduced:rSquared(r.r2,r.rmse,7)]];
    const seLabel=r.seBasis==='joint'?'SE':'SE (B=0)',profile=r.profileTau;
    const table=[['τ ('+unit+')',seLabel,'A','A (%)','Aτ (%)'],
      ...r.parts.map(c=>[...estimate(c.t,c.se),f(c.a),percentage(c.fraction*100),percentage(c.weight*100)])];
    const rows=header([tr('时间单位'),unit],['IRF',r.irf],['Poisson',r.counts],
      ['Signal unit',signalUnit],...(r.irf?[['IRF unit',irfUnit]]:[]),
      ['Background fitted',r.backgroundFit],['B',r.background],['RMSE',r.rmse],['R2',r.r2],['D / dof',r.reduced],
      ['Background boundary',r.backgroundBoundary],['SE basis',r.seBasis],['Deviance',r.deviance],
      ...(profile?[['τ profile',profile.lo,profile.hi],['ΔD',profile.delta]]:[]),
      ['Lag 1',r.lag],['AICc',r.aicc],['τA',r.ampMean],['τI',r.intMean],[],
      ['τ',seLabel,'A','A (%)','Aτ (%)'],...r.parts.map(c=>[c.t,c.se,c.a,c.fraction*100,c.weight*100]),
      [],['n','AICc'],...r.candidates.map(c=>[c.order,c.aicc]),[],['t','I','Fit',r.counts?'Deviance residual':'Residual']);
    let peak=0;
    for(const point of r.points){rows.push(point);peak=Math.max(peak,point[1]);}
    rows.push([],['t','I (raw)',...(irf?['IRF (raw)']:[])]);
    for(let i=0;i<xy.length;i+=2)rows.push([xy[i],xy[i+1],...(irf?[irf[i+1]]:[])]);
    const lifetime=r.intMean*ns;
    const note=[r.backgroundBoundary?tr('拟合背景落在 B=0 边界。SE 以 B=0 为条件，未计入背景的不确定性。'):
      !r.backgroundFit?tr('背景固定为 B=0，SE 以此为条件。'):'',
      profile?tr('寿命的剖面偏差范围为 {0}–{1} {2}（ΔD=3.84），不保证固定覆盖率。',f(profile.lo,6),f(profile.hi,6),unit):
        r.backgroundBoundary&&r.order===1?tr('无法确定寿命的双侧剖面范围。'):'',
      r.weak?tr('寿命分量约束不足。'):'',
      Math.abs(r.lag)>.35&&r.rmse>1e-7*peak?tr('残差有相关性，请核对拟合区间和响应。'):''].filter(Boolean).join(' ');
    const signal=[signalUnit,irfUnit?'IRF ('+irfUnit+')':''].filter(Boolean).join(' · ');
    const source=['τI',r.irf?'IRF':'tail',r.counts?'Poisson':'LS',...(signal?[signal]:[]),
      r.backgroundBoundary?'B=0 (boundary, conditional SE)':r.backgroundFit?'B='+f(r.background,6):'B=0 (fixed, conditional SE)',
      ...r.parts.map(c=>estimate(c.t*ns,c.se*ns)[0]+' ns ('+percentage(c.fraction*100)+'%)'),'τA='+f(r.ampMean*ns,3)+' ns'].join(', ');
    present({metrics,table,rows,note,signal,meta:signal,details:r.parts.map(c=>[c.t,c.se,c.a,c.fraction*100,c.weight*100]),plot:decayPlot(title,r,unit,check('log')),
      archive:lifetime>0&&lifetime<1e16&&!r.weak?{lifetime:f(lifetime,8),source}:null});
  }
  async function run(){
    if(submit.disabled)return;
    if(worker){reset();return;}
    reset();
    if(submit.disabled)return;
    const id=ticket,valid=()=>active()&&id===ticket;
    try{
      if(method==='decay'){
        const trace=photoPairs(v('input'),'time',v('unit'),check('counts')?'counts':'I');
        const irf=inputs.irf.closest('details').open&&v('irf').trim()?photoPairs(v('irf'),'time',v('unit'),'IRF'):null;
        const xy=trace.flat(),response=irf?.flat()||null;
        const options={order:Number(v('order')),counts:check('counts'),background:check('background'),response,
          from:num('from',true),to:num('to',true)};
        worker=new Worker(new URL('./photo-worker.js',import.meta.url),{type:'module'});
        submit.textContent=tr('取消计算');
        worker.onmessage=({data})=>{
          if(!valid())return;
          try{
            if(data.error)throw RangeError(data.error);
            showDecay(data.result,xy,response,trace.signalUnit||'',irf?.signalUnit||'');
          }catch(e){failure(e);}
        };
        worker.onerror=()=>{if(valid())failure(RangeError('decay'));};
        worker.postMessage({xy,options});
        return;
      }
      if(method==='em'){
        const xy=memo.file?.xy||photoPairs(v('input'),'em');
        const sourceUnit=memo.file?.signalUnit||xy.signalUnit||'';
        syncBasis(sourceUnit);
        if(!v('unit')){
          inputs.unit.setAttribute('aria-invalid','true');inputs.unit.focus();
          throw Error(tr('请选择能量或光子数。'));
        }
        const selection=memo.userBasis?'manual':sourceUnit?'header':'sample';
        const cmf=await observer();
        if(!valid())return;
        const r=emission(xy,cmf,{sourceUnit,unit:v('unit'),baseline:num('baseline'),from:num('from',true),to:num('to',true)});
        const scale=wavelengthScale(xy,r.peak,r.centroid);
        const metrics=[['λem (nm)',scale.peak],['FWHM (nm)',decimals(r.width,scale.derived),r.width],
          ['CIE (x, y)',r.chroma?r.chroma.slice(0,2).map(a=>a.toFixed(3)).join(', '):'—',r.chroma?.slice(0,2).map(a=>a.toFixed(6)).join(', ')]];
        const d=r.negativeDetails,q=r.photonIntegral;
        const areaUnit=q?sourceUnit.slice(0,-3):'';
        const signal=q?tr('发射光子积分')+' '+displayNumber(f(q.value,5))+' '+q.unit:'';
        const rows=header([cieSource],['Unit',r.unit],['Source unit',sourceUnit],['Basis selection',selection],['Baseline',r.baseline],['Interval (nm)',r.lo,r.hi],
          ['λem (nm)',r.peak],['FWHM (nm)',r.width],['∫ I dλ',r.area],['λc (nm)',r.centroid],
          ...(!q?[['Photon integral (relative)',r.photonArea]]:[]),
          ...(q?[
            ['Area unit',areaUnit],
            ['Emission photon integral',q.value,q.unit],
            ['Integrand',r.unit==='energy'?'λ (nm) × (I − baseline) × factor':'I − baseline'],
            ['Factor',q.factor],['Scope',emissionScope]
          ]:[]),
          ['XYZ (relative)',...r.xyz],['CIE xy',...(r.chroma?.slice(0,2)||[])],
          ['Edge > 2%',r.truncated],['Step > 10 nm',r.coarse],['Negative',r.negative],
          ['Negative nodes',d?.count??0,r.crop.length/2],['Minimum negative I',d?.minimum??null],
          ['Minimum at (nm)',d?.minimumAt??null],['First/last negative (nm)',d?.first??null,d?.last??null],[],
          ['λ (nm)','I',...(q?[q.unit+'/nm','Previous interval ('+q.unit+')']:[])]);
        for(let i=0;i<r.crop.length;i+=2)rows.push(q?photonRow(r,i):[r.crop[i],r.crop[i+1]]);
        rows.push([],['λ (nm)','I (raw)']);
        for(let i=0;i<xy.length;i+=2)rows.push([xy[i],xy[i+1]]);
        const note=[r.negative?tr('基线校正后有负值，未计算色坐标。'):!r.chroma?tr('波段不在可见光匹配范围内。'):'',
          negativeNote(d),
          r.truncated?tr('光谱边界仍有信号，结果仅对应所选区间。'):'',
          r.coarse?tr('光谱采样间隔大于 10 nm。'):''].filter(Boolean).join(' ');
        const src=['λ '+r.lo+'–'+r.hi+' nm',r.unit,sourceUnit,selection,'B='+r.baseline,
          d?'I<0 '+d.count+'/'+d.total+', min '+f(d.minimum,6)+' @ '+f(d.minimumAt,7)+' nm, '+f(d.first,7)+'–'+f(d.last,7)+' nm':'',
          q?f(q.value,8)+' '+q.unit:'',r.chroma?'CIE xy '+metrics[2][1]:'',
          r.width?'FWHM '+metrics[1][1]+' nm':''].filter(Boolean).join(', ');
        const archive={source:src,batch:memo.file?.batch||'',medium:memo.file?.medium||'',emission:r.peak?String(r.peak):''};
        present({metrics,rows,note,photons:q,meta:[signal,sourceUnit,r.lo+'–'+r.hi+' nm','B='+r.baseline,q?emissionScope:''].filter(Boolean).join(' · '),
          archive,plot:emissionPlot(title,r,cmf),view:r.chroma?mode=>emissionPlot(title,r,cmf,mode):null,
          details:[[r.centroid,r.area]],table:[['λc (nm)','∫ I dλ'+(areaUnit?' ('+areaUnit+')':''),'λ (nm)'],[decimals(r.centroid,scale.derived),f(r.area,3),f(r.lo,7)+' – '+f(r.hi,7)]]});
        return;
      }
      const free=check('free');
      if(method==='qy'){
        const a=photoPairs(v('input'),'qy'),b=photoPairs(v('ref'),'qy');
        const n=num('n'),refN=num('refN'),standard=num('standard');
        const r=quantumYield(a,b,{n,refN,standard,fit:free});
        const unitA=a.signalUnit||'',unitB=b.signalUnit||'';
        const signal=unitA&&unitB?unitA:unitA||unitB?
          tr('样品')+' '+(unitA||'—')+' · '+tr('参比')+' '+(unitB||'—'):'';
        const [phi,se]=r.se==null?[percentage(r.phi),'—']:estimate(r.phi,r.se);
        const metrics=[['Φ (%)',phi,r.phi],['SE (%)',se,r.se],['Φref (%)',f(standard),standard]];
        const table=[['',tr('斜率'),tr('截距'),'R²']];
        const rows=header(['n',n],['n_ref',refN],['Φref (%)',standard],['Φ (%)',r.phi],['SE (%)',r.se],['Free intercept',free],
          ['Sample integral unit',unitA],['Reference integral unit',unitB],...(r.se!=null?[['SE basis',yieldSE]]:[]),
          ['R² reference','Observed mean']);
        const curves=[];
        for(const [key,input,tag] of [['sample',a,tr('样品')],['reference',b,tr('参比')]]){
          const s=r[key];
          table.push([tag,f(s.slope),f(s.intercept),rSquared(s.r2,s.se)]);
          rows.push([],[tag],['Slope',s.slope],['Intercept',s.intercept],['R²',s.r2],['Fixed fit below mean',s.r2==null?null:s.belowMean],
            ['A','1 − 10⁻ᴬ','∫ I dλ','Fit','Residual'],
            ...s.points.map((p,i)=>[input[i][0],...p]));
          curves.push({...s,label:tag});
        }
        const poor=curves.filter(c=>c.belowMean);
        const note=[!!unitA!==!!unitB?tr('只有一组标明了积分单位，请核对样品与参比的标度和采集时间。'):'',
          r.dense?tr('吸光度超过 0.1，请检查内滤效应。'):'',r.phi>100?tr('计算结果超过 100%，请核对参比和光谱校正。'):'',
          poor.length?poor.map(c=>c.label).join(' / ')+' · '+fitWarning():''].filter(Boolean).join(' ');
        const archive=r.phi<=100?{quantum:f(r.phi,7),source:'Φref '+f(standard)+'%, n '+n+'/'+refN+', N '+a.length+'/'+b.length+
          (signal?', '+signal:'')+(poor.length?', fixed b=0, R² '+rSquared(r.sample.r2)+'/'+rSquared(r.reference.r2):'')}:null;
        present({metrics,table,rows,note,signal,meta:[signal,r.se!=null?yieldSE:''].filter(Boolean).join(' · '),
          archive,details:curves.map(s=>[null,s.slope,s.intercept,rSquared(s.r2,s.se,7)]),plot:regressionPlot(title,curves,'1 − 10⁻ᴬ','∫ I dλ')});
        return;
      }
      const signal=v('signal'),label=signal+'₀ / '+signal,unit=v('unit');
      const pairs=photoPairs(v('input'),'sv',unit,signal);
      const tau0=inputs.tau0.closest('details').open?num('tau0',true)??null:null;
      const r=sternVolmer(pairs,{unit,free,tau0});
      const [k,se]=estimate(r.k,r.seM);
      const metrics=[['KSV (M⁻¹)',k,r.k],['SE (M⁻¹)',se,r.seM],['R²',rSquared(r.r2,r.seM),rSquared(r.r2,r.seM,7)]];
      const table=[[tr('截距'),signal+'₀','kq (M⁻¹ s⁻¹)'],[f(r.intercept),f(r.base),f(r.kq)]];
      const rows=header(['KSV (M⁻¹)',r.k],['SE (M⁻¹)',r.seM],['τ₀ (ns)',tau0],['kq (M⁻¹ s⁻¹)',r.kq],
        ['R²',r.r2],['Intercept',r.intercept],['Free intercept',free],['R² reference','Observed mean'],
        ['Fixed fit below mean',r.r2==null?null:r.belowMean],[],['[Q] ('+unit+')',signal,label,'Fit','Residual'],
        ...r.points.map((p,i)=>[p[0],pairs[i][1],...p.slice(1)]));
      const note=[r.k<=0?tr('斜率非正，请核对空白样和浓度。'):'',r.belowMean?fitWarning():''].filter(Boolean).join(' ');
      const quality=rSquared(r.r2,r.seM);
      const archive=r.k>0?{source:'Stern–Volmer ('+signal+'), KSV='+f(r.k,8)+' M⁻¹, SE='+f(r.seM,6)+' M⁻¹, R²'+(quality.startsWith('>')?'':'=')+quality+
        (free?', free b':', fixed b=1')+(r.kq?', kq='+f(r.kq,8)+' M⁻¹ s⁻¹, τ₀='+f(tau0,8)+' ns':'')}:null;
      present({metrics,table,rows,note,archive,details:[[r.intercept,r.base,r.kq]],plot:regressionPlot(title,[{...r,label:title}],'[Q] / '+unit,label)});
    }catch(e){if(valid())failure(e);}
  }
  if(memo.sample||memo.file&&memo.unit)run();
  return terminate;
}
