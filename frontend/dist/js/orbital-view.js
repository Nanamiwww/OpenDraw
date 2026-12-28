import {numberValue,syncNumber} from './numeric-field.js';
import {tr} from './i18n.js';
import {formatPicker} from './format-picker.js';
import {goApp} from './native-problems.js';
import {newSessionId} from './recovery.js';
import {localCalculation,xyzText} from './calculation-data.js';
import {createDeckOptions} from './calculation-deck.js';
import {readOrbitalTables,xyzScaleHint} from './calculation-log.js';
import {hartreeUnit} from './calculation-report.js';
import {archiveCalculation,calculationBytes} from './calculation-records.js';
import {calculationTarget} from './calculation-match.js';
import {canvasStructures} from './structure-order.js';
import {chemicalIndex} from './series-compare.js';
import {composition} from './chem.js';
import {displayFormula,compactFormula} from './stoichiometry.js';
import {moleculeView} from './research-ui.js';
import {checkedModel,hasNuclides} from './conformer-data.js';
import {makeJob,orbitalError,orbitalTable,quantumInput,solvation,solventLabel,gasInputLabel,
  stateLabel,channelData,frontierTitle,provisionalGeometry} from './orbital-data.js';
import {levelReviews} from './calculation-evidence.js';
import {comparisonHistory,orbitalSession,orbitalCoordinates,resultRows,choicesForState} from './orbital-session.js';
import {orbitalPanels,levelLadder} from './orbital-panels.js';
import {fixed,comparison,atomicReport,figure} from './orbital-present.js';
import {spatialSections} from './quantum-spatial-view.js';
import {maxReplayBytes,readReplay,writeReplay,replayView,viewControls,replayDigest} from './orbital-sidecar.js';
import {analysisView,liveRecord} from './quantum-view.js';
import {canSampleDensity} from './orbital-sampling.js';
import {decimals} from './display-precision.js';
import {hasMetal} from './orbital-elements.js';

export function showOrbitals(ui,h,replay=null){
  const {app,ed,doc}=ui,host=goApp();
  if(ui.modal||ui.editLocked||ed.drag)return;
  app.commitInput();
  let state=app.documentState();
  const ids=ed.selectedAtomIds(),groups=canvasStructures(doc,ids.size?ids:null);
  const alive=()=>ui.modal===owner&&app.documentCurrent(state);
  const btn=(text,fn,extra='')=>h('button',{type:'button',class:'btn small '+extra,onclick:fn},text);
  const option=(value,label)=>h('option',{value},label);
  const select=(label,...items)=>h('select',{'aria-label':label},items);
  const checkbox=(title,checked=false)=>h('input',{type:'checkbox',checked,'aria-label':title});
  const label=(v,x)=>h('label',{},v,x);
  const check=(x,v)=>h('label',{},x,v);
  const fold=(title,...children)=>h('details',{class:'mo-details'},h('summary',{},title),...children);
  const pick=select(tr('结构'),...groups.map(g=>option(g.ordinal,g.ordinal+'   '+displayFormula(compactFormula(composition(doc,g.atoms))))));
  const solvent=select(tr('介质'),...solvation.map(s=>option(s,solventLabel(s))));
  const conf=select(tr('构象'));conf.hidden=true;
  const level=select(tr('等值面'),...['0.002','0.005','0.010','0.015','0.020','0.030','0.040','0.050','0.080'].map(x=>option(x,String(Number(x)))));
  level.value='0.030';
  const hyd=checkbox(tr('显示氢原子'),true);
  const opacity=select(tr('不透明度'),...['100','85','70','50','30'].map(v=>option(v,v+'%')));
  opacity.value='85';
  const formats=(label,...entries)=>h('optgroup',{label},entries);
  const saveAs=select(tr('导出'),
    formats(tr('图像与数据'),option('png',tr('轨道图')+'  PNG'),option('tsv',tr('计算结果')+'  TSV'),option('odmo',tr('可复绘轨道')+'  ODMO')),
    formats(tr('体数据'),option('left','HOMO  CUBE'),option('right','LUMO  CUBE')),
    formats(tr('坐标与输入文件'),option('xyz','XYZ'),option('gjf',gasInputLabel('Gaussian GJF')),option('inp',gasInputLabel('ORCA INP'))));
  const choices=Object.fromEntries([...saveAs.options].map(o=>[o.value,o]));
  const dismissFormats=formatPicker(saveAs);
  const method=select(tr('任务'),option('sp',tr('单点能（固定构型）')),option('opt',tr('几何优化（允许松弛）')),option('spin','spGFN2-xTB · α / β'));
  const multiplicity=select(tr('自旋多重度'),option('',tr('请选择')), ...Array.from({length:7},(_,i)=>option(i+1,'2S + 1 = '+(i+1))));
  const charge=h('input',{type:'number',integerOnly:true,step:1,min:-4,max:4,'aria-label':tr('总电荷'),class:'mo-charge'});
  const inputLabel=control=>label(control.getAttribute('aria-label'),control);
  const confBox=inputLabel(conf);
  const chargeBox=inputLabel(charge);
  const mode=select(tr('计算范围'),option('one',tr('当前构象')),option('confs',tr('全部构象')),option('media',tr('全部介质')),
    option('structures',tr('各结构的首个构象')));
  const esp=checkbox(tr('静电势采样'));
  const confirmed=checkbox(tr('已核对坐标、电荷和多重度'));
  const confirmInput=check(confirmed,tr('已核对坐标、电荷和多重度'));
  const metalAck=checkbox(tr('已核对金属的配位、氧化态和自旋'));
  const metalInput=check(metalAck,tr('已核对金属的配位、氧化态和自旋'));
  const metal=()=>isImported()&&hasMetal(imported);
  const policy=h('div',{class:'note'});
  const candidateNote=h('div',{class:'note',hidden:true},tr('候选可能对应不同立体异构体，不显示相对构象能。'));
  const rangeNote=h('div',{class:'note'},tr('每种介质分别计算。构象编号按起始力场能量排序。'));
  const batchIssues=h('div',{class:'note'});
  const status=h('div',{role:'status',class:'mo-state note'}),warn=h('div',{role:'alert',class:'warntext'});
  const stage=h('div',{class:'mo-view'}),summary=h('div',{class:'mo-summary'}),preview=h('div',{class:'mo-preview'});
  const compare=h('div',{class:'mo-compare'}),file=h('input',{type:'file',hidden:true,accept:'.out,.log,.xyz,.mol,.sdf,.cube,.cub,.molden,.molden.input,.molden.inp,.odmo'});
  const palette=select(tr('相位配色'),option('default',tr('蓝 / 橙')),option('red',tr('红 / 蓝')),option('violet',tr('紫 / 绿')));
  const picture=select(tr('图片范围'),option('pair',tr('双图')),option('left',tr('左图')),option('right',tr('右图')));
  const pixel=select(tr('单图宽度'),...['960','1440','2048','2560'].map(s=>option(s,s+' px')));pixel.value='1440';
  const transparent=checkbox(tr('透明背景')),caption=checkbox(tr('图注'),true),fine=checkbox(tr('精细 CUBE 网格'));
  const paint=checkbox(tr('电荷着色')),labels=checkbox(tr('电荷标签')),dipole=checkbox(tr('偶极方向'));
  const field=select(tr('左图'),option('mo',tr('分子轨道')),option('atoms',tr('原子与键')),option('valence',tr('价电子密度')),
    option('spin',tr('自旋密度')),option('esp',tr('静电势采样')));
  const spin=select(tr('自旋通道'),option('α','α'),option('β','β'));
  const replayControls={level,opacity,palette,picture,pixel,field,spin,hyd,paint,labels,dipole,transparent,caption,fine};
  const deck=createDeckOptions(h),deckHost=h('div',{class:'mo-deck',hidden:true});
  const candidate=checkbox(tr('按未定构型候选导出'));
  const candidateBox=check(candidate,tr('按未定构型候选导出'));
  const confirmSpin=checkbox(tr('已核对开壳层电子态'));
  const spinBox=check(confirmSpin,tr('已核对开壳层电子态'));
  const atoms=h('div',{}),ladder=h('div',{class:'mo-ladder'}),cache=new Map(),history=comparisonHistory(),session=orbitalSession();
  let data=null,busy=false,available=false,engine=false,active='',target=null,prepared=null,imported=null,logs=0,owner;
  let analysis=null,spatial={};
  let dirtySpin=false,jobEpoch=0,coordinateFiles=0,resolveCache=null;
  const error=e=>{if(alive())warn.textContent=e?.message||orbitalError('engine');};
  const canSave=!app.embedLive();
  const isImported=()=>pick.value==='coords'&&!!imported;
  const selected=()=>isImported()?null:groups[pick.selectedIndex];
  const panels=orbitalPanels(h,stage,{saveAs,level,hyd,opacity,palette,paint,labels,dipole,field},alive,()=>data,renderAll);
  const run=btn(tr('计算'),calculate,'primary'),abort=btn(tr('取消计算'),stop);
  const reset=btn(tr('复位'),()=>panels[0].viewer.reset()),save=btn(tr('导出…'),saveFile);
  let archiving=false;
  const archive=btn(tr('添加到档案'),async()=>{
    if(!alive()||!data||busy||archive.disabled||archiving)return;
    const current=data,group=selected(),confirmed=confirmSpin.checked;
    archiving=true;archive.disabled=true;
    try{
      const proof=globalThis.crypto?.subtle?await replayDigest(current):null;
      if(!alive()||current!==data||selected()!==group||confirmed!==confirmSpin.checked||busy)return;
      const local=proof?{...current.local,replayDigest:proof}:current.local;
      if(keep(group,()=>localCalculation({...current,local}),archive,confirmed))current.archived=true;
    }catch(e){error(e);}
    finally{archiving=false;if(alive())controls();}
  });
  const open=btn(tr('导入文件…'),()=>file.click());
  open.title=tr('可读取 ODMO、XYZ、三维 MOL / SDF、CUBE、Molden 和计算日志。外部数据只在当前窗口使用。');
  const fieldHost=h('div',{class:'mo-fields',hidden:true});
  let fieldReader=null;
  function keep(group,measurement,button,confirmed=false){
    if(!alive()||busy||!canSave)return false;
    try{
      const code=archiveCalculation(ui,group,measurement(),{confirmed});
      state=app.documentState();button.disabled=true;warn.textContent='';
      ui.toast(tr('已保存至 {0}',code),'ok',null,2500,{modal:owner});return true;
    }catch(e){error(e);return false;}
  }
  function updateRows(batch){
    const rows=history.commit(batch);
    compare.replaceChildren();
    if(rows.length>1||rows[0]?.external)compare.replaceChildren(comparison(h,rows,async text=>{
      if(!alive()||busy)return;
      warn.textContent='';
      try{await saveOutput('tsv','MO-comparison',text);}catch(e){error(e);}
    }));
    if(history.trimmed)compare.append(h('div',{class:'note'},tr('已移出较早的 {0} 组结果。',history.trimmed)));
  }
  async function renderAll(which=[0,1]){
    if(!alive()||!data)return;
    warn.textContent='';
    const work=which.map(k=>panels[k].render());
    spatial.refresh?.();
    controls();
    try{
      const settled=await Promise.allSettled(work);
      for(const s of settled)if(s.status==='rejected'&&s.reason?.message!=='cancel')error(s.reason);
    }finally{if(alive())controls();}
  }
  function setDeck(){
    const show=!!data&&['gjf','inp'].includes(saveAs.value);
    deckHost.hidden=!show;
    if(show){deck.setFormat(saveAs.value);if(!deckHost.childElementCount)deckHost.append(deck.node);}
    else deckHost.replaceChildren();
    controls();
  }
  function deckTitle(){
    for(const [type,format] of [['Gaussian GJF','gjf'],['ORCA INP','inp']]){
      const settings=deck.options();
      choices[format].textContent=saveAs.value===format&&settings.solvent?type+' ('+solventLabel(settings.solvent).split('/ ').pop()+')':gasInputLabel(type);
    }
  }
  function controls(){
    body.classList.toggle('viewing-field',!!fieldReader);
    compare.inert=busy;if(analysis)analysis.inert=busy;
    const exportButton=compare.querySelector('.mo-export-comparison');
    if(exportButton)exportButton.disabled=busy||exportButton.dataset.empty==='true';
    const type=saveAs.value,doSpin=method.value==='spin',coords=isImported();
    const pending=panels.some(p=>p.box.classList.contains('pending'));
    for(const el of [pick,conf,charge,confirmed,multiplicity,method,mode,open])el.disabled=busy;
    method.disabled=busy||metal();
    solvent.disabled=esp.disabled=busy||doSpin||metal();
    mode.options[2].disabled=doSpin||metal();mode.options[3].disabled=coords||groups.length<2||groups.length>12;
    chargeBox.hidden=confirmInput.hidden=!coords;metalInput.hidden=!metal();metalAck.disabled=busy;
    const many=mode.value==='structures'&&!mode.selectedOptions[0].disabled;
    run.disabled=busy||!(coords?engine:available)||!many&&(!target||!multiplicity.value||doSpin&&multiplicity.value==='1')||
      coords&&!confirmed.checked||metal()&&!metalAck.checked;
    multiplicity.disabled=conf.disabled=busy||many;
    run.hidden=busy&&!!active;abort.hidden=!run.hidden;
    for(const el of [hyd,opacity,level,reset,saveAs,paint,labels,dipole,field,spin,palette,confirmSpin,candidate,...panels.map(p=>p.menu)])el.disabled=!data||busy;
    panels[0].menu.disabled=busy||!data||field.value!=='mo';
    const isotope=hasNuclides(data?.model);
    for(const el of [choices.gjf,choices.inp])el.disabled=isotope||metal();
    choices.left.disabled=isotope||['esp','atoms'].includes(field.value);
    choices.right.disabled=choices.xyz.disabled=isotope;
    const needsAck=provisionalGeometry(data?.model);
    candidateBox.hidden=!needsAck;
    for(const el of [choices.png,choices.tsv,choices.odmo])el.disabled=needsAck;
    if(needsAck)choices.left.disabled=choices.right.disabled=true;
    spinBox.hidden=!data?.result.unpaired||!canSave||coords||!!data?.full.fractional||!!data?.full.beta?.fractional;
    archive.hidden=!canSave||coords;
    archive.disabled=busy||archiving||!data||!!data.archived||needsAck||data.model.atoms.some(a=>a[1])||
      !!data?.full.fractional||!!data?.full.beta?.fractional||!!data?.result.unpaired&&!confirmSpin.checked;
    deck.setBusy(busy);
    save.disabled=busy||!data||['gjf','inp'].includes(type)&&!deck.valid()||needsAck&&(!candidate.checked||!['xyz','gjf','inp'].includes(type))||
      (pending||panels.some(p=>!p.ready()))&&['png','left','right'].includes(type)||saveAs.selectedOptions[0]?.disabled;
    resultArea.hidden=!data;preview.hidden=!!data||!preview.children.length||!!fieldReader;
    deckTitle();
  }
  function clear(){
    analysis?.release();analysis?.remove();analysis=null;spatial={};
    data=null;
    for(const p of panels)p.set();
    candidate.checked=confirmSpin.checked=false;deckHost.replaceChildren();deckHost.hidden=true;
    warn.textContent='';status.textContent='';batchIssues.textContent='';
  }
  function setConformers(model){
    // Unspecified stereochemistry may span different stereoisomers. Keep
    // candidate numbers for provenance without implying a common ΔE scale.
    const provisional=provisionalGeometry(model),list=model?.conformers||[];
    const caption=provisional?tr('候选'):tr('构象');
    confBox.firstChild.textContent=caption;conf.setAttribute('aria-label',caption);
    mode.options[0].textContent=provisional?tr('当前候选'):tr('当前构象');
    mode.options[1].textContent=provisional?tr('全部候选'):tr('全部构象');
    candidateNote.hidden=!provisional||list.length<2;
    rangeNote.hidden=provisional;
    conf.replaceChildren(...list.map((v,i)=>option(i,'#'+(i+1)+
      (provisional?' · '+tr('候选'):Number.isFinite(v.energy)?'   ΔE '+(v.energy-list[0].energy).toFixed(2)+' kcal/mol':''))));
    conf.hidden=list.length<2;
  }
  function indexFor(g){
    if(!g||g.atoms.length>160)return null;
    const x=chemicalIndex(doc,g);
    if(!x||x.smiles.includes('.')||x.claims?.stereo||x.claims?.other)return null;
    return x;
  }
  function spinDefault(index){
    if(!index)return null;
    const target=calculationTarget(index);
    if(target)return target.multiplicity;
    const radicals=index.smiles.includes('[');
    return radicals?null:1;
  }
  function selectTarget(){
    fieldReader?.dispose();fieldReader=null;fieldHost.replaceChildren();fieldHost.hidden=true;
    clear();prepared=null;setConformers(null);confirmed.checked=metalAck.checked=false;dirtySpin=false;
    const g=selected(),coords=isImported();
    target=coords?{smiles:''}:indexFor(g);
    preview.replaceChildren();
    if(g&&g.atoms.length<=160)preview.append(moleculeView(doc,g.atoms,{mono:true}).board);
    if(coords){
      if(metal()){method.value='sp';solvent.value='';esp.checked=false;saveAs.value='png';}
      prepared=imported;setConformers(prepared);
      charge.value=String(prepared.atoms.reduce((n,a)=>n+a[2],0));syncNumber(charge);multiplicity.value='';
      mode.value='one';
    }else{
      multiplicity.value=String(spinDefault(target)??'');
    }
    updatePolicy();
    if(!target)status.textContent=groups.length?orbitalError('scope'):tr('请选择画布中的结构，或读取外部文件。');
    else if(!(coords?engine:available))status.textContent=orbitalError('xtb');
    else status.textContent=coords?tr('请确认坐标以 Å 表示并已包含全部氢原子。'):'ETKDGv3   /   MMFF94s, UFF     →     GFN2-xTB';
    controls();
  }
  function updatePolicy(){
    const spin=method.value==='spin';
    if(spin){solvent.value='';esp.checked=false;if(mode.value==='media')mode.value='one';}
    const notes=[];
    if(isImported()&&imported.method==='XYZ'){
      const coords=imported.conformers[0].xyz;
      notes.push(xyzScaleHint(imported.atoms.map(([el],i)=>[el,...coords[i]])));
    }
    if(metal())notes.push(tr('金属预览仅支持用户提供的单中心气相几何。计算结果不能确定自旋基态。'));
    if(!multiplicity.value&&target)notes.push(tr('请选择自旋多重度，再开始计算。'));
    if(spin)notes.push(tr('自旋极化仅用于气相开壳层单点，分别计算 α 和 β 轨道。'));
    else if(Number(multiplicity.value)>1)notes.push(tr('当前方法共用一组空间轨道。'));
    if(esp.checked)notes.push(tr('静电势在范德华表面采样，最多 120 个原子。'));
    if(mode.value==='structures')notes.push(tr('逐个使用各结构的默认电子态，跳过未指定的电子态。'));
    policy.textContent=[isImported()&&imported.unassigned?tr('构型未定，请核对'):'',notes.join(' ')].filter(Boolean).join(' · ');
  }
  function changed(){clear();updatePolicy();controls();}
  function stop(){
    if(active){host.CancelConformers?.(active).catch(()=>{});host.CancelOrbitals?.(active).catch(()=>{});}
    resolveCache?.(false);resolveCache=null;
    active='';busy=false;jobEpoch++;status.textContent='';
    if(alive())controls();
  }
  async function geometry(index,id,current){
    const key=index.smiles;
    if(!cache.has(key)){
      status.textContent=tr('正在本机生成并优化构象…');
      const raw=host.GenerateOrbitalConformers?await host.GenerateOrbitalConformers(id,key,3):await host.GenerateConformers(id,key,3);
      if(!current())throw Error('cancel');
      const model=checkedModel(JSON.parse(raw),key);
      if(cache.size>=16)cache.delete(cache.keys().next().value);
      cache.set(key,model);
    }
    return cache.get(key);
  }
  async function calculate(){
    if(!alive()||busy||(!target&&mode.value!=='structures')||run.disabled)return;
    fieldReader?.dispose();fieldReader=null;fieldHost.replaceChildren();fieldHost.hidden=true;
    clear();busy=true;active=newSessionId();controls();
    resolveCache=session.begin();
    const id=active,epoch=++jobEpoch,kind=mode.value;
    const current=()=>id===active&&epoch===jobEpoch&&alive();
    const index=pick.selectedIndex,failed=[],pending=[];
    let chosen=null,completed=0;
    try{
      const tasks=[];
      if(kind==='structures'){
        for(const [k,g] of groups.entries()){
          const x=indexFor(g),mult=spinDefault(x);
          // k indexes the selected subset. Always identify a drawing by
          // its canvas ordinal, including rows skipped before calculation.
          if(!x||!mult){failed.push('#'+g.ordinal+' · '+orbitalError('scope'));continue;}
          tasks.push({k,x,i:0,mult,medium:solvent.value});
        }
      }else{
        if(!prepared){
          prepared=await geometry(target,id,current);
          if(!current())return;
          setConformers(prepared);
        }
        const mult=Number(multiplicity.value);
        const inferred=choicesForState(prepared,mult);
        if(!isImported()&&!dirtySpin&&inferred==null){
          multiplicity.value='';updatePolicy();
          throw Error(tr('请选择自旋多重度，再开始计算。'));
        }
        const conformers=kind==='confs'?prepared.conformers.map((_,i)=>i):[conf.selectedIndex];
        for(const i of conformers)for(const medium of kind==='media'?solvation:[solvent.value])
          tasks.push({k:index,x:target,i,mult,medium});
      }
      for(const [step,{k,x,i,mult,medium}] of tasks.entries()){
        if(!current())return;
        // The comparison table adds its own provisional label.
        const label=pick.options[k]?.dataset.source||pick.options[k]?.textContent||'#'+(groups[k]?.ordinal??k+1);
        try{
          const model=kind==='structures'?await geometry(x,id,current):prepared;
          if(!current())return;
          if(kind==='structures'&&choicesForState(model,mult)==null)throw Error(tr('请选择自旋多重度，再开始计算。'));
          const job=makeJob(model,i,medium,{charge:numberValue(charge),unpaired:mult-1,optimize:method.value==='opt',
            spinPolarized:method.value==='spin',esp:esp.checked,confirmed:confirmed.checked,metalConfirmed:metalAck.checked});
          status.textContent=(tasks.length>1?(step+1)+' / '+tasks.length+'   ':'')+tr('正在计算分子轨道…');
          let result=session.lookup(model,i,job);
          if(!result){
            const raw=await host.CalculateOrbitals(id,JSON.stringify(job));
            if(!current())return;
            result=session.accept(model,i,job,raw);
          }
          if(!current())return;
          if(model.imported)result.model={...result.model,charge:job.charge};
          completed++;
          pending.push(resultRows(result,label+'   #'+(i+1),solventLabel(medium)));
          // Across structures the first conformer of the current molecule
          // wins, regardless of the conformer used for an earlier single job.
          if(!chosen||k===index&&(kind==='structures'||i===Math.max(0,conf.selectedIndex))&&medium===solvent.value)
            chosen={data:result,model,k,i,mult,medium,x};
        }catch(e){
          if(!current())return;
          if(tasks.length===1&&kind!=='structures')throw e;
          failed.push(label+' #'+(i+1)+' · '+solventLabel(medium)+' · '+e.message);
        }
      }
      if(!current())return;
      if(chosen){
        data=chosen.data;
        if(kind==='structures'){
          pick.selectedIndex=chosen.k;target=chosen.x;prepared=chosen.model;setConformers(prepared);
          multiplicity.value=String(chosen.mult);dirtySpin=false;
          const g=selected();preview.replaceChildren(moleculeView(doc,g.atoms,{mono:true}).board);
        }
        conf.selectedIndex=chosen.i;solvent.value=chosen.medium;
        showResult();
      }
      if(failed.length)batchIssues.textContent=tr('已完成 {0} 项，未完成 {1} 项。',completed,failed.length)+' '+failed.join(' · ');
      updateRows(pending);
      resolveCache?.(true);resolveCache=null;
    }catch(e){if(current()){status.textContent='';error(e);}}
    finally{if(id===active){resolveCache?.(false);resolveCache=null;busy=false;active='';if(alive())controls();}}
  }
  function showResult(view=null){
    const {model,full:r,job}=data;
    spin.hidden=!r.beta;spin.value='α';
    const density=canSampleDensity(r);
    field.options[2].disabled=!density;
    field.options[3].disabled=!r.beta||!density;
    field.options[4].disabled=!r.esp;
    if(field.selectedOptions[0]?.disabled)field.value='mo';
    if(job.esp)field.value='esp';
    if(view){
      viewControls(replayControls,view);
      spatial={...view.section};
      panels[0].layer.lockedLimit=view.lock;
    }
    if(['esp','atoms'].includes(field.value)&&saveAs.value==='left')saveAs.value='png';
    deck.setState(job.charge,(job.unpaired||0)+1);
    setDeck();
    atoms.replaceChildren(atomicReport(h,model,r,job));
    const source=data;
    analysis?.release();analysis?.remove();
    analysis=analysisView(h,liveRecord(source),async(tag,ext,text)=>{
      if(!alive()||source!==data||busy||provisionalGeometry(source.model))return;
      warn.textContent='';
      try{await saveOutput(ext,'MO-'+tag,text);}catch(e){error(e);}
    },{extra:spatialSections(source,panels,spatial)});
    resultArea.querySelector('.mo-sections').append(analysis);
    present(view);
  }
  function present(view=null){
    if(!data)return;
    if(data.full.beta)data.result=channelData(data.full,spin.value);
    const {result:r,job,model}=data;
    const dip=Math.hypot(...r.dipole)*2.54174647;
    const facts=[model.method,r.optimized?tr('几何优化'):tr('单点能'),solventLabel(job.solvent),
      'q = '+String(job.charge).replace('-','−'),'300 K'];
    const notes=[];
    if(data.replay)notes.push(tr('已从 ODMO 复绘'));
    const origin=data.replayOrigin;
    if(origin)facts.unshift((origin.kind==='ETKDGv3'?'ETKDGv3   ':'')+tr('构象')+'  '+origin.conformer+' / '+origin.count);
    if(data.cached)notes.push(tr('已复用本次结果'));
    const fractionalChannels=data.full.beta?[data.full.fractional?'α':'',data.full.beta.fractional?'β':''].filter(Boolean):[];
    if(fractionalChannels.length||r.fractional)notes.push((fractionalChannels.length?fractionalChannels.join(' / ')+' · ':'')+
      tr('存在分数占据。Δε 为相邻轨道能量差，详见占据数。'));
    if(hasNuclides(model))notes.push(tr('本机电子计算只使用元素信息。同位素标记可在单项 TSV 中查看。'));
    if(model.imported&&provisionalGeometry(model))notes.push(tr('这是候选坐标。再次导出时会保留候选标记。'));
    else if(model.unassigned)notes.push(tr('构型未定。仅可导出标为候选的坐标或输入文件。'));
    const detail=h('details',{class:'mo-details mo-conditions'},h('summary',{},tr('计算条件')+'    '+r.engine+'    2S + 1 = '+((job.unpaired||0)+1)),
      h('div',{class:'q-conditions'},facts.map(v=>h('span',{},v))));
    if(data.replay)detail.append(h('div',{class:'q-digest'},'ODMO SHA-256  '+data.replay.sha256),
      h('div',{class:'q-digest'},tr('计算记录')+' SHA-256  '+data.replay.recordSHA256));
    if(r.optimized)detail.append(h('div',{class:'note'},tr('几何优化不含频率分析，尚未确认极小值。')));
    status.replaceChildren(detail);
    // Keep consequential restrictions visible even with details collapsed.
    if(notes.length)status.prepend(h('div',{class:'note'},notes.join(' ')));
    const geometryTitle=provisionalGeometry(model)?(r.optimized?tr('候选')+' · '+tr('优化后'):tr('当前候选')):
      r.optimized?tr('优化后构型'):tr('当前构型');
    summary.replaceChildren(h('b',{class:'mo-geometry-title'},geometryTitle),
      h('span',{title:r.gap.toFixed(6)+' eV'},frontierTitle(r),h('strong',{},fixed(r.gap)+' eV')),
      h('span',{title:r.energy.toFixed(8).replace('-','−')+' Eₕ'},tr('总能量'),h('strong',{},r.energy.toFixed(5).replace('-','−')+' ',hartreeUnit(h))),
      h('span',{title:dip.toFixed(6)+' D'},tr('偶极矩'),h('strong',{},decimals(dip,2)+' D')));
    if(r.initialPoint){
      const p=r.initialPoint,delta=r.gap-p.gap;
      const signed=(delta>=.005?'+':'')+fixed(delta);
      summary.append(h('span',{class:'mo-initial-point',title:'ΔE = '+(r.energy-p.energy).toFixed(8)+' Eₕ'},
        h('span',{},'Δε   '+tr('初始')+' '+fixed(p.gap)+' → '+tr('优化后')+' '+fixed(r.gap)+' eV'),
        h('b',{},signed+' eV')));
    }
    // Loading either molecule resets BOTH linked cameras. Restore the
    // saved orientation only after the second panel has been initialized.
    for(const p of panels)p.set();
    if(view)for(const [i,p] of panels.entries()){
      p.menu.value=String(view.orbitals[i]);
      p.viewer.setCamera(view.camera.axes,view.camera.zoom);
    }
    levelLadder(h,ladder,r,(n,k)=>{
      if(!data||busy)return;
      if(n===0)field.value='mo';
      panels[n].menu.value=String(k);renderAll([n]);
    });
    renderAll();
  }
  async function saveOutput(ext,suffix,output){
    if(!alive())return;
    const saved=await app.queueFileSave({title:tr('导出'),defaultName:'OpenDraw-'+suffix+'.'+ext,
      filters:[{DisplayName:ext.toUpperCase(),Pattern:'*.'+ext}],data:output,protectOwner:true});
    if(saved&&alive())ui.toast(tr('已导出')+' '+ext.toUpperCase(),'ok',null,3000,{modal:owner});
    return saved;
  }
  async function saveFile(){
    if(!alive()||busy||save.disabled)return;
    busy=true;controls();warn.textContent='';
    try{
      const type=saveAs.value,ext=['left','right'].includes(type)?'cube':type;
      const {model,conf:at,result:r}=data;
      let output,suffix='MO';
      const centres=model.atoms.map(([el],i)=>[el,...model.conformers[at].xyz[i]]);
      if(type==='png'){
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        if(!alive())return;
        const single=picture.value==='pair'?-1:picture.value==='left'?0:1;
        const title=field.value!=='mo'&&single!==1?[r.engine,solventLabel(r.solvent),field.selectedOptions[0].textContent,
          ['valence','spin'].includes(field.value)?Number(level.value)+' e/bohr³':'',
          single<0?'|ψ| = '+Number(level.value)+' a.u.':''].filter(Boolean).join('    '):'';
        output=await figure(panels,r,level.value,{single,width:Number(pixel.value),transparent:transparent.checked,caption:caption.checked,title});
        if(single>=0)suffix=single?'MO-R':'MO-L';
      }else if(type==='odmo'){
        output=await writeReplay(data,replayView(replayControls,panels,spatial));
      }else if(type==='tsv')output=orbitalTable(data);
      else if(type==='xyz')output=xyzText(centres,provisionalGeometry(model));
      else if(ext==='cube'){
        const p=panels[type==='left'?0:1];
        suffix=p.kind()==='mo'?((r.channel?r.channel+'-':'')+stateLabel(r.homo,Number(p.menu.value),r)).replace('−','-'):p.kind();
        const out=await p.request(true,fine.checked);
        output=out.bytes;
        if(out.stats.boundary>=Number(level.value))warn.textContent=tr('等值面触及网格边界');
      }else output=quantumInput(model,at,ext,{...deck.options(),candidate:provisionalGeometry(model)&&candidate.checked});
      await saveOutput(ext,suffix,output);
    }catch(e){if(e.message!=='cancel')error(e);}
    finally{busy=false;if(alive())controls();}
  }
  function openReplay({model,data:restored,view}){
      if(!alive())return;
      // A new calculation uses the verified input coordinates, never the
      // optimized output or an old generator name as evidence of a new run.
      imported={...model,method:model.method==='SDF'?'SDF':'XYZ',sourceDigest:restored.replay.sha256};
      pick.querySelector('option[value="coords"]')?.remove();
      const source='ODMO #'+(++coordinateFiles);
      pick.append(option('coords',source));pick.value='coords';selectTarget();
      const {job}=restored;
      method.value=job.spinPolarized?'spin':job.optimize?'opt':'sp';
      charge.value=String(job.charge);syncNumber(charge);multiplicity.value=String((job.unpaired||0)+1);
      solvent.value=job.solvent;esp.checked=!!job.esp;
      saveAs.value='png';updatePolicy();
      data=restored;
      showResult(view);
      updateRows([resultRows(restored,source,solventLabel(job.solvent))]);
  }
  async function readFile(f){
    const extension=f.name.toLowerCase().split('.').pop();
    if(extension==='odmo'){
      if(f.size>maxReplayBytes)throw Error(tr('文件过大，请分批添加。'));
      return openReplay(await readReplay(f));
    }
    if(['cube','cub','molden','input','inp'].includes(extension)){
      const {createFieldReader}=await import('./orbital-file-view.js');
      if(!alive())return;
      const reader=await createFieldReader(h,f,{alive,saveOutput,error,close:selectTarget});
      if(!alive()){reader.dispose();return;}
      clear();fieldReader?.dispose();fieldReader=reader;
      fieldHost.replaceChildren(reader.node);fieldHost.hidden=false;
      return;
    }
    if(['xyz','sdf','mol'].includes(extension)){
      if(f.size>6*1024*1024)throw Error(tr('文件过大，请分批添加。'));
      const {text,digest}=await calculationBytes(f);
      const model={...orbitalCoordinates(text,extension),sourceDigest:digest};
      if(!alive())return;
      imported=model;
      pick.querySelector('option[value="coords"]')?.remove();
      const source=model.method+' ['+(++coordinateFiles)+'] · '+model.atoms.length+' '+tr('原子');
      const choice=option('coords',source+(provisionalGeometry(model)?' · '+tr('候选'):''));
      choice.dataset.source=source;
      pick.append(choice);
      pick.value='coords';selectTarget();return;
    }
    const {text,digest}=await calculationBytes(f);
    if(!alive())return;
    const {item,levels:e,tableLines}=readOrbitalTables(text,digest);
    if(e){
      const source=e.source+' #'+(++logs);
      const group=(e.spins||[e]).map((entry,j)=>({...entry,levelLine:tableLines[j],external:true,scope:'levels-only',candidate:!!e.candidate,digest,source:source+(entry.spin?' '+entry.spin:''),
        title:entry.somo?'SOMO–LUMO':'HOMO–LUMO',method:e.source}));
      updateRows([group]);return;
    }
    const group=selected();
    const action=group&&canSave&&!item.analysis?.candidate?btn(tr('添加到档案'),()=>keep(group,()=>item,action)):null;
    const name=item.engine+' #'+(++logs);
    const analysis=item.analysis,settings=analysis?.settings;
    const method=settings?.checked?[item.engine,settings.version,analysis.wave,settings.method,settings.basis,
      settings.dispersion==='default'?'':settings.dispersion].filter(Boolean).join(' / '):item.engine;
    const medium=settings?.checked&&settings.medium!=='unknown'?
      settings.medium==='gas'?tr('气相'):[settings.medium,settings.solvent].filter(Boolean).join(' / '):tr('介质待核对');
    const logRows=[];
    for(const [j,[index,homo,lumo]] of item.frontiers.entries()){
      const tag=item.frontiers.length===2?(j?'β':'α'):'';
      logRows.push({source:name+(tag?' '+tag:''),external:true,candidate:!!item.analysis?.candidate,digest,spin:tag||'shared',index,charge:item.charge,multiplicity:item.multiplicity,
        title:analysis?.wave==='RO'?'SOMO–LUMO':'HOMO–LUMO',homo,lumo,gap:lumo-homo,action:j?null:action,
        method,medium,review:levelReviews(analysis),massKind:analysis?.mass?.kind??'unreported',scope:'log',levelLine:tableLines[j]});
    }
    updateRows([logRows]);
  }
  file.onchange=async()=>{
    const f=file.files[0];file.value='';
    if(!f||busy||!alive())return;
    busy=true;warn.textContent='';controls();
    try{await readFile(f);}catch(e){error(e);}
    finally{busy=false;if(alive())controls();}
  };
  const details=fold(tr('显示与出图'),
    h('div',{class:'mo-controls'},label(tr('左图'),field),label(tr('相位配色'),palette),check(paint,tr('电荷着色')),
      check(labels,tr('电荷标签')),check(dipole,tr('偶极方向'))),
    h('div',{class:'mo-controls'},label(tr('图片范围'),picture),label(tr('单图宽度'),pixel),check(transparent,tr('透明背景')),
      check(caption,tr('图注')),check(fine,tr('精细 CUBE 网格'))),
    h('div',{class:'note'},tr('两种颜色表示轨道相位。电荷与静电势另用红负蓝正。')),
    h('div',{class:'note'},tr('精细网格仅用于 CUBE。PNG 宽度只改变图像分辨率。')));
  const resultArea=h('div',{class:'mo-result',hidden:true},summary,stage,
    h('div',{class:'mo-controls'},spin,label(tr('等值面'),level),label(tr('不透明度'),opacity),
      h('label',{class:'mo-hyd',title:tr('显示氢原子')},hyd,h('span',{},tr('显示氢原子')),h('span',{'aria-hidden':'true'},tr('显示氢'))),
      reset,h('span',{class:'mo-save'},archive,h('span',{class:'format-holder'},saveAs),save)),
    h('div',{class:'mo-controls mo-review'},candidateBox,spinBox),deckHost,
    h('div',{class:'mo-sections'},details,fold(tr('轨道能级'),ladder),fold(tr('原子电荷与偶极矩'),atoms)));
  const body=h('div',{class:'orbital-pane'},
    h('div',{class:'mo-controls mo-primary-controls'},
      inputLabel(pick),confBox,...[method,solvent,multiplicity].map(inputLabel),chargeBox,run,abort,h('span',{class:'mo-space'}),open,file),
    confirmInput,metalInput,policy,candidateNote,
    fold(tr('计算选项'),h('div',{class:'mo-controls'},label(tr('计算范围'),mode),check(esp,tr('静电势采样'))),
      rangeNote),
    preview,fieldHost,resultArea,h('div',{class:'mo-foot'},status,
    h('details',{class:'method-details'},h('summary',{},tr('方法与适用范围')),
      h('p',{class:'note'},tr('本机采用 GFN2-xTB，溶剂采用 ALPB 模型。轨道能量取决于构象、电荷和介质，能级差不能直接当作光学带隙。')),
      h('p',{class:'note'},tr('自旋多重度为 2S + 1。单重态计算采用配对占据，不能描述开壳层单重态。')),
      h('p',{class:'note'},tr('可读取 ODMO、XYZ、三维 MOL / SDF、CUBE、Molden 和计算日志。外部数据只在当前窗口使用。')),
      h('p',{class:'note'},tr('导入结果沿用原计算设置。比较数值前，请核对方法、基组和溶剂。')))),
    warn,batchIssues,compare);
  ui.openModal(tr('分子轨道'),body,[{label:tr('关闭')}],{wide:true,onClose:()=>{
    dismissFormats();stop();analysis?.release();fieldReader?.dispose();
    for(const p of panels){p.stop();p.viewer.dispose();}
    session.clear();cache.clear();history.clear();imported=prepared=data=null;
  }});
  owner=ui.modal;
  pick.onchange=selectTarget;conf.onchange=solvent.onchange=method.onchange=mode.onchange=esp.onchange=changed;
  charge.oninput=()=>{confirmed.checked=metalAck.checked=false;changed();};
  multiplicity.onchange=()=>{dirtySpin=true;confirmed.checked=metalAck.checked=false;changed();};
  metalAck.onchange=confirmed.onchange=candidate.onchange=confirmSpin.onchange=controls;
  level.onchange=()=>renderAll();saveAs.onchange=setDeck;
  deck.node.addEventListener('input',controls);
  deck.node.addEventListener('change',controls);
  for(const el of [hyd,opacity,paint,labels,dipole,palette])el.onchange=()=>panels.forEach(p=>p.decorate());
  field.onchange=()=>{
    if(['atoms','esp'].includes(field.value)&&saveAs.value==='left')saveAs.value='png';
    renderAll([0]);
  };
  spin.onchange=()=>present();
  if(replay)openReplay(replay);else selectTarget();
  Promise.all([Promise.resolve(host?.HasOrbitalRuntime?.()).catch(()=>false),Promise.resolve(host?.HasOrbitalEngine?.()).catch(()=>false)]).then(([ok,xtb])=>{
    if(!alive())return;
    available=!!ok;engine=!!(ok||xtb);
    if(!busy&&!fieldReader&&!data&&!imported)selectTarget();else controls();
  });
}
