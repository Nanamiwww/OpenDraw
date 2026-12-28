import {numberValue,syncNumber} from './numeric-field.js';
// Shared, closed input vocabulary. No route, file name, command or title
// supplied by a user or a log can appear in an exported input deck.
import {tr,listSep,paren} from './locale-core.js';

export const media=['','water','chcl3','dmso','acetonitrile','toluene','thf'];
const solvents=['','Water','Chloroform','DimethylSulfoxide','Acetonitrile','Toluene','TetraHydroFuran'];
const symbols=['','H₂O','CHCl₃','DMSO','MeCN','PhMe','THF'];
export const solventSymbol=s=>symbols[media.indexOf(s)]??'';
const bases=['def2-SVP','def2-TZVP'];
const common=['B3LYP','PBE0','HF','M06-2X'];
const methods={gjf:[...common,'wB97X-D'],inp:[...common,'r2SCAN-3c']};
const dispersionAllowed=m=>m==='B3LYP'||m==='PBE0';
const tasks={opt:'Opt',sp:'SP',optfreq:'Opt Freq',freq:'Freq',td:'TD',tda:'TDA'};
const excited=task=>task==='td'||task==='tda';
const responseMethods=['B3LYP','PBE0'];
const integer=(v,l,h)=>Number.isSafeInteger(v)&&v>=l&&v<=h;
const invalid=()=>{throw Error(tr('请核对程序、计算任务、方法、基组和资源设置。'));};
const fields=['ext','charge','multiplicity','task','method','basis','dispersion','solvent','nproc','memoryMB','candidate','states'];
export function deckHeader(options){
  if(!options||Array.isArray(options)||typeof options!=='object'||Object.keys(options).some(k=>!fields.includes(k)))invalid();
  const {ext,method='B3LYP',task='sp',dispersion='',solvent='',nproc,memoryMB,candidate=false,states}=options;
  const gaussian=ext==='gjf',composite=method==='r2SCAN-3c';
  const {basis=composite?'':bases[0]}=options;
  if(!['gjf','inp'].includes(ext)||!methods[ext].includes(method)||typeof task!=='string'||!Object.hasOwn(tasks,task)||
     (composite?basis!=='':!bases.includes(basis))||!media.includes(solvent)||
     !(dispersion===''||dispersion==='D3BJ'&&dispersionAllowed(method))||
     (nproc!==undefined&&!integer(nproc,gaussian?1:2,1024))||
     (memoryMB!==undefined&&!integer(memoryMB,64,1048576))||typeof candidate!=='boolean')invalid();
  const response=excited(task);
  if(response?(!integer(states,1,100)||options.multiplicity!==1||!responseMethods.includes(method)||solvent||dispersion):
    Object.hasOwn(options,'states'))invalid();
  // A composite method brings its own basis and dispersion. Use a
  // numerical Hessian for the composite recipe instead of assuming
  // availability of analytic derivatives of every correction.
  // Gaussian 16 TD/TDA (Singlets, NStates); ORCA 6.1 manual §5.6.
  // ORCA defaults to TDA. State the approximation in both directions.
  const type=response?(gaussian?tasks[task]+'=(Singlets,NStates='+states+')':'SP'):
    tasks[task].replace('Freq',composite?'NumFreq':'Freq');
  const fn=method==='M06-2X'?'M062X':method==='wB97X-D'?'wB97XD':gaussian&&method==='PBE0'?'PBE1PBE':method;
  const medium=solvents[media.indexOf(solvent)];
  const head=[];
  if(gaussian){
    if(nproc!==undefined)head.push('%NProcShared='+nproc);
    if(memoryMB!==undefined)head.push('%Mem='+memoryMB+'MB');
    head.push('#p '+fn+'/'+basis.replace('def2-','Def2')+' '+type+' SCF=Tight'+
      (dispersion?' EmpiricalDispersion=GD3BJ':'')+
      (medium?' SCRF=(SMD,Solvent='+medium+')':''));
  }else{
    head.push('! '+fn+(basis?' '+basis:'')+' TightSCF '+type+(dispersion?' D3BJ':'')+
      (medium?' CPCM('+medium+')':''));
    if(nproc!==undefined)head.push('%pal nprocs '+nproc+' end');
    if(memoryMB!==undefined)head.push('%maxcore '+memoryMB);
    if(response)head.push('%tddft','  nroots '+states,'  tda '+(task==='tda'?'true':'false'),'  triplets false','end');
  }
  return head.join('\n');
}

// Processing resources have different meanings in the two programs. Keep
// per-format selections separate instead of reinterpreting a total as a
// per-worker amount or silently transferring a solvation model.
export function createDeckOptions(h,{ext='gjf',task='sp',charge=0,multiplicity=1}={}){
  const label=(text,node)=>h('label',{},h('span',{},text),node);
  const option=(v,t=v)=>h('option',{value:v},t);
  const select=(caption,entries)=>h('select',{'aria-label':caption},entries.map(x=>Array.isArray(x)?option(...x):option(x)));
  const numeric=(caption,min,max)=>h('input',{type:'number',integerOnly:true,externalValidation:true,min,max,step:1,'aria-label':caption});
  const q=numeric(tr('总电荷'),-16,16),mult=numeric(tr('自旋多重度'),1,21);
  mult.setAttribute('aria-description','2S + 1');
  const job=select(tr('任务'),[['opt',tr('几何优化')],['sp',tr('单点能')],['optfreq','Opt + Freq'],['freq',tr('频率计算')],
    ['td','TD-DFT'],['tda','TDA-DFT']]);
  job.value=task;
  const method=select(tr('方法'),[]),basis=select(tr('基组'),bases);
  const dispersion=select(tr('色散校正'),[['',tr('默认')],['D3BJ','D3(BJ)']]);
  const solvent=select(tr('溶剂'),[]),nproc=numeric(tr('CPU 核数'),1,1024),memory=numeric(tr('内存'),64,1048576);
  const states=numeric(tr('激发态数'),1,100),countLabel=label(tr('激发态数'),states);
  states.value=10;
  const scope=h('div',{class:'hint qc-scope'});
  const issues=h('div',{class:'warntext qc-issues',role:'status',hidden:true});
  const change=h('div',{class:'warntext',role:'status',hidden:true,style:{minWidth:'0',maxWidth:'100%',gridColumn:'1 / -1'}},
    tr('新作业的电荷或多重度与原始值不同，请核对电子态。'));
  const memLabel=label('',memory),memTitle=memLabel.children[0];
  const quote=h('div',{class:'hint',style:{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxWidth:'100%'}});
  const more=h('details',{class:'method-details',style:{maxWidth:'100%',minWidth:'0'}},
    h('summary',{},tr('作业设置与预览')),
    h('div',{class:'qc-inputs'},label(tr('色散校正'),dispersion),label(tr('溶剂'),solvent),label(tr('CPU 核数'),nproc),memLabel),
    h('p',{class:'hint'},tr('默认气相。新输入不继承原计算的介质和资源设置。')),quote);
  const node=h('div',{class:'qc-inputs'},label(tr('任务'),job),label(tr('方法'),method),label(tr('基组'),basis),
    label(tr('总电荷'),q),label(tr('自旋多重度')+paren('2S + 1'),mult),countLabel,change,scope,issues,more);
  let format='',busy=false,previous='',initialCharge,initialMultiplicity,valid=true;
  const saved=new Map();
  function options(){
    return {ext:format,charge:numberValue(q),multiplicity:numberValue(mult),task:job.value,method:method.value,
      basis:method.value==='r2SCAN-3c'?'':basis.value,dispersion:dispersion.value,solvent:solvent.value,
      ...(excited(job.value)?{states:numberValue(states)}:{}),
      ...(nproc.value!==''||nproc.validity?.badInput?{nproc:numberValue(nproc)}:{}),
      ...(memory.value!==''||memory.validity?.badInput?{memoryMB:numberValue(memory)}:{})};
  }
  function refresh(){
    const deck=['gjf','inp'].includes(format),response=deck&&excited(job.value);
    job.parentElement.hidden=method.parentElement.hidden=more.hidden=!deck;
    basis.parentElement.hidden=!deck||method.value==='r2SCAN-3c';
    countLabel.hidden=scope.hidden=!response;
    const changed=(input,initial)=>Number.isInteger(initial)&&Number.isInteger(numberValue(input))&&numberValue(input)!==initial;
    change.hidden=!deck||!changed(q,initialCharge)&&!changed(mult,initialMultiplicity);
    for(const opt of method.options)opt.disabled=!opt.value||response&&!responseMethods.includes(opt.value);
    for(const opt of solvent.options)opt.disabled=response&&!!opt.value;
    const allow=dispersionAllowed(method.value);
    for(const opt of dispersion.options)opt.disabled=(response||!allow)&&!!opt.value;
    if(response)scope.textContent=tr('仅支持闭壳层单重态的垂直激发，限气相、B3LYP 或 PBE0 和默认色散。导出前请核对参考态。')+
      '  '+(format==='gjf'?'Gaussian 16 · TD / TDA · NStates':'ORCA 6.1 §5.6 · %tddft · NRoots');
    // Preserve the user's scientific settings when another field makes
    // them invalid. Leave an explicit path back to the default dispersion.
    for(const el of [job,method,basis,dispersion,solvent,nproc,memory,q,mult,states])el.disabled=busy;
    for(const el of [nproc,memory,q,mult,states])syncNumber(el);
    dispersion.disabled=busy||!allow&&!dispersion.value;
    const bad=[];
    const mark=(el,invalid)=>{
      if(deck&&invalid){
        if(more.contains(el)&&!el.hasAttribute('aria-invalid'))more.open=true;
        el.setAttribute('aria-invalid','true');bad.push(el.getAttribute('aria-label'));
      }else el.removeAttribute('aria-invalid');
    };
    const outOfRange=el=>!integer(numberValue(el),Number(el.min),Number(el.max));
    mark(method,!method.value||response&&!responseMethods.includes(method.value));
    mark(q,outOfRange(q));
    mark(mult,outOfRange(mult)||response&&numberValue(mult)!==1);
    mark(states,response&&outOfRange(states));
    mark(dispersion,(response||!allow)&&dispersion.value);
    mark(solvent,response&&solvent.value);
    for(const el of [nproc,memory])mark(el,(el.value!==''||el.validity.badInput)&&outOfRange(el));
    valid=!bad.length;
    issues.hidden=valid;
    issues.textContent=valid?'':tr('请核对以下设置：{0}。',bad.join(listSep()))+
      (!response&&!allow&&dispersion.value?' '+tr('D3(BJ) 仅适用于此处的 B3LYP 和 PBE0。'):'');
    if(!deck||!valid){quote.textContent='';return;}
    try{
      const settings=options();
      quote.textContent=deckHeader(settings)+'\n'+(format==='inp'?'* xyz ':'')+
        settings.charge+' '+settings.multiplicity;
    }catch(e){valid=false;quote.textContent='';issues.hidden=false;issues.textContent=e.message;}
  }
  function setFormat(next){
    format=next;
    if(['gjf','inp'].includes(format)&&format!==previous){
      if(previous)saved.set(previous,[method.value,dispersion.value,solvent.value,nproc.value,memory.value]);
      // An engine-specific method has no implicit equivalent in the
      // other program. Ask for one on the first switch, then restore
      // each program's own selections on subsequent visits.
      const initial=!previous?'B3LYP':common.includes(method.value)?method.value:'';
      const selected=saved.get(format)??[initial,'','','',''];
      method.replaceChildren(...methods[format].map(v=>option(v)));
      if(!selected[0])method.prepend(option('',tr('请选择')));
      const isGaussian=format==='gjf';
      solvent.replaceChildren(...media.map(v=>option(v,v?(isGaussian?'SMD':'CPCM')+' / '+solventSymbol(v):tr('气相'))));
      [method.value,dispersion.value,solvent.value,nproc.value,memory.value]=selected;
      nproc.min=isGaussian?1:2;
      memTitle.textContent=isGaussian?tr('总内存 (MB)'):tr('每进程内存 (MB)');
      memory.setAttribute('aria-label',memTitle.textContent);
      previous=format;
    }
    refresh();
  }
  const setBusy=v=>{busy=v;refresh();};
  const setState=(charge,multiplicity)=>{
    initialCharge=charge;initialMultiplicity=multiplicity;
    q.value=charge??'';mult.value=multiplicity??'';refresh();
  };
  for(const el of [job,method,basis,dispersion,solvent,nproc,memory,q,mult,states])el.oninput=el.onchange=refresh;
  setFormat(ext);setState(charge,multiplicity);
  return {node,setFormat,setState,setBusy,options,q,mult,valid:()=>valid};
}
