import {numberValue} from './numeric-field.js';
import {formatPicker,groupFormats} from './format-picker.js';
import {tr} from './locale-core.js';
import {goApp} from './native-problems.js';
import {newSessionId} from './recovery.js';
import {chemicalIndex} from './series-compare.js';
import {createViewer} from './conformer-scene.js';
import {checkedModel} from './conformer-data.js';
import {decimals,compact} from './display-precision.js';
import {inputStateReview} from './calculation-evidence.js';
import {calculationTarget,matchCoordinates,assignedCalculation,needsStateReview} from './calculation-match.js';
import {exportDeck,xyzText,calculationRecord,stateCheck} from './calculation-data.js';
import {createDeckOptions} from './calculation-deck.js';
import {calculationTable,frontierSpin,spatialOpen,addResultDetails,comparisonPicker,hartreeUnit} from './calculation-report.js';
import {readCalculation,xyzData,xyzScaleHint,readIndependentLog} from './calculation-log.js';
import {massNotice,oldMass} from './calculation-mass.js';
import {calculationBytes,appendCalculation} from './calculation-records.js';
import {solventLabel} from './orbital-data.js';

export {calculationTable};
const precision=n=>(n&&Math.abs(n)<.005?compact(n,2):decimals(n,2)).replaceAll('-','−');
const stateName=r=>['q = '+String(r.charge).replace('-','−'),'2S + 1 = '+(r.multiplicity??'—')].join('    ');
const geometry=r=>r.geometry==='opt'?tr('优化坐标'):r.geometry==='final'?tr('末次坐标'):r.geometry;
// The local engine and medium can be identical for the starting single
// point and the optimized structure. Only use the recorded job type here.
const title=(item,i)=>{
  const task=item.local?.geometry==='opt'?tr('几何优化'):item.local?.geometry==='sp'?tr('单点能'):'';
  return [String(i+1).padStart(2,'0'),task,item.label||item.engine,item.archivedFrom?tr('原结构'):'',
    item.solvent!=null?solventLabel(item.solvent):''].filter(Boolean).join('   ');
};
const standaloneModel=r=>({atoms:r.centres.map(([el],i)=>[el,r.massReview?.isotopes[i]??0,0]),bonds:[],imported:true,method:r.engine,
  conformers:[{xyz:r.centres.map(p=>p.slice(1))}]});

import {readReplay,maxReplayBytes} from './orbital-sidecar.js';
import {analysisView} from './quantum-view.js';
import {archiveRows} from './orbital-session.js';
import {comparison as localComparison} from './orbital-present.js';
export function calculationPage({h,doc,row,rec,pane,tools,button,touch,message,active,save,memo,onReplay}){
  const host=goApp(),index=chemicalIndex(doc,row);
  const target=calculationTarget(index);
  // Unspecified stereo may be sampled only as an independent candidate.
  // Do not use the relaxed candidate to associate any notebook record.
  const candidate=index?.uncertain?calculationTarget({...index,uncertain:false}):null;
  const option=(v,t)=>h('option',{value:v},t);
  const select=(caption,entries)=>h('select',{'aria-label':caption},entries.map(x=>Array.isArray(x)?option(...x):option(x,x)));
  const archive=select(tr('计算记录'),[]);
  archive.className='qc-pick';
  const scope=select(tr('导入方式'),[...(target?[['match',tr('核对并关联')]]:[]),
    ['review',tr('独立预览')],['coordinates',tr('仅读坐标')]]);
  const file=h('input',{type:'file',hidden:true,accept:'.log,.out,.xyz'});
  const canvas=h('canvas',{tabindex:0,'aria-label':tr('三维结构，方向键旋转，加减键缩放，Home 复位')});
  const readout=h('div',{class:'qc-readout hint'});
  const identity=h('div',{class:'qc-identity'});
  const board=h('div',{class:'qc-coordinates'},identity,canvas,readout);
  const viewer=createViewer(canvas,readout,null,{quiet:true});
  const preview=h('div',{class:'qc-data',style:{gridTemplateColumns:'minmax(0,1fr)'}}),caption=h('div',{class:'qc-state'});
  const output=h('div',{class:'qc-output',style:{gridTemplateColumns:'minmax(0,1fr)'}});
  const fileType=select(tr('格式'),[['gjf','Gaussian GJF'],['inp','ORCA INP'],['xyz','XYZ'],
    ['tsv',tr('计算结果')+'  TSV'],['csv',tr('计算结果')+'  CSV']]);
  groupFormats(fileType,[[tr('坐标与输入文件'),['gjf','inp','xyz']],[tr('计算结果'),['tsv','csv']]]);
  const dismissFormats=formatPicker(fileType);
  const editor=createDeckOptions(h,{task:'opt'}),{q,mult}=editor;
  const alias=h('input',{type:'text',maxlength:96,placeholder:tr('可选'), 'aria-label':tr('记录名称')});
  const recordName=h('label',{class:'qc-record-name'},tr('记录名称'),alias);
  const check=h('input',{type:'checkbox'}),checkText=h('span',{});
  const confirmation=h('label',{class:'check'},check,checkText);
  let busy=false,disposed=false,token='',model=null,ready=false,reference=()=>null,removal=null;
  const valid=()=>!disposed&&active()&&pane.contains(page);
  const error=e=>{if(valid())message(e.message||String(e),true);};
  const current=()=>memo.at===-1?memo.pending:rec.calculations?.[memo.at];
  const independent=()=>memo.at===-1&&!!memo.pending&&!!memo.independent;
  function identify(){
    const r=current();
    const record=memo.at===-1?[independent()?tr('独立预览'):tr('预览'),r.label||r.engine].join(' · '):title(r,memo.at);
    identity.textContent=identity.title=independent()?record:tr('结构 {0}',row.ordinal)+' · '+record;
  }
  const ensure=()=>{if(!target)throw Error(tr('请选择已确定构型的单一结构。'));};
  const stateDefault=()=>target??candidate??{charge:0,multiplicity:null};
  const needsReview=()=>!!memo.pending&&memo.at===-1&&(independent()||needsStateReview(target,memo.pending));
  const isTable=()=>['tsv','csv'].includes(fileType.value);
  const reviewBeforeExport=()=>!isTable()&&!check.checked&&(independent()||
    memo.at===-1&&inputStateReview(memo.pending?.analysis));
  // A table-only historical record must not change the format chosen
  // for editable geometries. Archived copies use a separate TSV button.
  let editableFormat='';
  function exportState(){
    const r=current();
    download.disabled=busy||!model||!!r?.massReview||reviewBeforeExport()||
      ['gjf','inp'].includes(fileType.value)&&!editor.valid();
  }
  function controls(){
    const r=current(),draft=memo.at===-1;
    const blocked=!!r?.massReview,legacy=!r?.archivedFrom&&oldMass(r);
    for(const item of fileType.options)item.disabled=legacy&&!['tsv','csv'].includes(item.value);
    if(legacy&&!isTable()){editableFormat=fileType.value;fileType.value='tsv';}
    if(!legacy&&editableFormat){fileType.value=editableFormat;editableFormat='';}
    const deck=['gjf','inp'].includes(fileType.value);
    editor.setFormat(fileType.value);editor.setBusy(busy);
    editor.node.hidden=!!r?.archivedFrom||blocked||legacy||!deck&&!!r;
    fileType.hidden=download.hidden=!!r?.archivedFrom||blocked;
    for(const el of [fileType,alias,archive,scope,check])el.disabled=busy;
    incoming.disabled=busy;
    generate.disabled=busy||!ready||!(target||candidate)||scope.value==='coordinates';generate.hidden=!!token;abort.hidden=!token;
    archive.hidden=!archive.options.length;
    remove.hidden=!r;remove.disabled=busy||!!removal;remove.textContent=draft?tr('清空预览'):tr('删除此记录');
    confirmRemoval.textContent=draft?tr('确认清空'):tr('确认删除');
    question.hidden=!removal;
    keep.hidden=!r||!draft||independent()||blocked;keep.disabled=busy||!!removal||!model||blocked||needsReview()&&!check.checked;
    confirmation.hidden=blocked||!needsReview();
    checkText.textContent=independent()?tr('我已核对这份候选坐标，仅导出，不关联当前结构。'):
      inputStateReview(r?.analysis)?tr('我已核对原文，按输出的电荷和多重度归档。'):
      tr('我已核对上方的原始电荷和多重度，按该电子态归档。');
    alias.disabled=busy||!!removal;
    recordName.hidden=alias.hidden=!r||independent();
    board.hidden=!model;output.hidden=!r;
    exportState();
    page.classList.toggle('qc-empty',!model);
    page.classList.toggle('qc-saved',!!r&&!draft);
  }
  const hint=(value,warn=false)=>caption.append(h('span',{class:warn?'warntext':'hint'},value));
  function plot(){
    message('');preview.replaceChildren();caption.replaceChildren();model=null;viewer.set(null);
    check.checked=false;reference=()=>null;removal=null;
    archive.title=archive.selectedOptions[0]?.textContent||'';
    const r=current();
    const initial=r&&!r.archivedFrom?r:stateDefault();
    editor.setState(initial.charge,initial.multiplicity);
    if(!r){
      if(!target)hint(tr('请选择已确定构型的单一结构。'));
      if(scope.value==='match')hint(tr('从结构生成坐标，或导入 Gaussian、ORCA 输出及 XYZ 坐标。'));
      else hint(tr('独立预览不推定连接关系，不能写入化合物档案。'));
      if(initial.multiplicity==null)hint(tr('总自旋未定。导入 XYZ 或生成坐标前，请填写多重度。'),true);
      controls();return;
    }
    alias.value=r.label;identify();
    if(r.archivedFrom){
      caption.append(h('strong',{},r.engine+' · '+tr('原结构')),
        h('span',{class:'warntext'},tr('此计算属于原结构。请重新计算或导入与当前结构匹配的结果。')));
      preview.append(button(tr('导出原始记录'),()=>{
        if(valid()&&current()===r&&!busy)return save(calculationTable(r),'tsv','OpenDraw-Previous');
      }));
      controls();return;
    }
    try{
      if(independent())model=standaloneModel(r);
      else{ensure();model=matchCoordinates(target,r);}
      viewer.set(model);
      const head=[r.engine,r.engine==='XYZ'?tr('输入设置'):geometry(r),stateName(r),r.solvent!==undefined?solventLabel(r.solvent):''].filter(Boolean).join('    ');
      caption.append(h('strong',{title:r.digest?'SHA-256 '+r.digest:head},head));
      if(r.engine==='XYZ'&&memo.at===-1)hint(xyzScaleHint(r.centres));
      if(r.massReview)hint(massNotice()+' '+tr('来源行')+' '+r.massReview.line,true);
      else if(oldMass(r))hint(tr('旧记录未核对原子质量，仅可导出带提示的结果表。'),true);
      else if((r.analysis?.mass??r.mass)?.kind==='unreported')hint(tr('原文未列出逐原子质量。'));
      if(independent()){
        hint(tr('独立预览不推定连接关系，不能写入化合物档案。'),true);
        if(memo.unassigned)hint(tr('未定立体中心数为 {0}，仅显示一种候选构型。',memo.unassigned),true);
        if(r.geometryLine)hint(tr('仅读取第 {0} 行起的坐标，未关联能量和轨道。',r.geometryLine));
      }else{
        if(target.multiplicity==null||target.charge!==r.charge||target.multiplicity!==r.multiplicity){
          hint(target.multiplicity==null?tr('画布未指定总自旋，请核对计算文件中的电子态。'):
            tr('计算的电荷或自旋多重度与画布默认值不同。'),true);
          hint(tr('画布默认值')+'   '+stateName(target));
        }
        if(r.assignment?.declaredMultiplicity!=null&&r.assignment.source!=='input')hint(tr('已核对的电子态')+'   '+stateName(r));
        if(memo.at!==-1&&!r.assignment)hint(tr('旧记录保留原值，未记录电子态核对过程。'));
      }
      for(const [i,[,homo,lumo]] of r.frontiers.entries()){
        const metrics=h('dl',{class:'qc-levels'});
        const part=spatialOpen(r)?'':frontierSpin(r,i);
        for(const [name,v] of [[spatialOpen(r)?'SOMO':'HOMO',homo],['LUMO',lumo],['Δε',lumo-homo]]){
          const k=h('dt',{},name+(part?' '+part:'')+' (eV)');
          metrics.append(h('div',{},k,h('dd',{title:v.toFixed(6)+' eV'},precision(v))));
        }
        preview.append(metrics);
      }
      if(Number.isFinite(r.energy))preview.append(h('div',{class:'hint qc-energy'},
        decimals(r.energy,5).replace('-','−')+' ',hartreeUnit(h),'    '+decimals(r.dipole,2)+' D'));
      addResultDetails(h,preview,r);
      if(r.local&&memo.at!==-1&&!r.archivedFrom){
        if(onReplay&&r.local.replayDigest&&r.local.engineDigest&&r.local.levels){
          const attach=h('input',{type:'file',hidden:true,accept:'.odmo'});
          const status=h('span',{role:'status',class:'hint'});
          const match=button(tr('核对 ODMO…'),()=>{if(!busy)attach.click();});
          const actions=h('div',{class:'q-analysis-actions'},match,status);
          attach.onchange=()=>{
            const f=attach.files[0];attach.value='';
            if(!f||busy||current()!==r||!valid())return;
            actions.replaceChildren(match,status);status.textContent='';
            work(async()=>{
              if(f.size>maxReplayBytes)throw Error(tr('文件过大，请分批添加。'));
              const accepted=await readReplay(f,r);
              if(!valid()||current()!==r||!preview.contains(actions))return;
              if(!accepted)throw Error(tr('此文件与计算记录不匹配。'));
              status.textContent=tr('计算记录一致');
              status.title=tr('计算记录')+' SHA-256  '+accepted.data.replay.recordSHA256;
              actions.insertBefore(button(tr('复绘轨道'),()=>{
                if(!busy&&valid()&&current()===r)onReplay(accepted);
              }),status);
            });
          };
          preview.append(actions);
        }
        preview.append(analysisView(h,r,async(tag,ext,text)=>{
          if(!valid()||busy||current()!==r)return;
          try{await save(text,ext,'OpenDraw-'+tag);}catch(e){error(e);}
        }));
        const candidates=(rec.calculations||[]).map((item,i)=>({item,i})).filter(({item})=>
          item.local&&item.assignment&&!item.archivedFrom&&!item.massReview);
        if(candidates.length>1){
          const area=h('details',{class:'method-details qc-local-comparison'},h('summary',{},tr('计算记录对比')));
          // Matching can involve a stereochemical graph search. Defer that
          // work until the user asks for comparisons and discard stale UI.
          area.ontoggle=()=>{
            if(!valid()||current()!==r||!area.open||area.children.length>1)return;
            const rows=[];
            let missing=0;
            for(const {item,i} of candidates){
              try{
                matchCoordinates(target,item);
                const group=archiveRows(item,target.smiles,tr('计算记录')+' '+(i+1),solventLabel(item.solvent),i+1);
                if(group.length){rows.push(...group);continue;}
              }catch{/* Keep records with unconfirmed geometry out of arithmetic. */}
              missing++;
            }
            if(rows.length>1)area.append(localComparison(h,rows,async text=>{
              if(!valid()||busy||current()!==r)return;
              try{await save(text,'tsv','OpenDraw-Comparison');}catch(e){error(e);}
            }));
            else area.append(h('div',{class:'hint'},tr('没有可比的参照记录。请核对方法、基组、电子态和介质。')));
            if(missing&&rows.length>1)area.append(h('div',{class:'hint'},tr('未计入的记录数：{0}',missing)));
          };
          preview.append(area);
        }
      }
      if(memo.at!==-1)reference=comparisonPicker(h,preview,r,rec.calculations,target,title);
    }catch(e){caption.textContent=r.engine;error(e);}
    controls();
  }
  function update(){
    const rows=rec.calculations||[];
    if(!current())memo.at=rows.length?rows.length-1:-1;
    const entries=rows.map((r,i)=>option(i,title(r,i)));
    if(memo.pending)entries.push(option(-1,(memo.independent?tr('独立预览'):tr('预览'))+'    '+memo.pending.engine));
    archive.replaceChildren(...entries);archive.value=memo.at;
    plot();
  }
  function pending(next,standalone=false,unassigned=0){
    if(!standalone)matchCoordinates(target,next);
    memo.pending=next;memo.at=-1;memo.independent=standalone;memo.unassigned=unassigned;
    update();
  }
  async function work(fn){
    if(!valid()||busy)return;
    busy=true;removal=null;message('');controls();
    try{await fn();}catch(e){error(e);}
    finally{if(valid()){busy=false;controls();}}
  }
  const generate=button(tr('生成坐标'),()=>work(async()=>{
    const selected=target??candidate;
    if(!selected||!ready)return;
    const charge=selected.charge,multiplicity=selected.multiplicity??numberValue(mult);
    if(!Number.isSafeInteger(multiplicity))throw Error(tr('总自旋未定。导入 XYZ 或生成坐标前，请填写多重度。'));
    const id=token=newSessionId();controls();message(tr('正在本机生成并优化构象…'));
    try{
      const result=await host.GenerateConformers(id,selected.smiles,1);
      if(!valid()||id!==token)return;
      const m=checkedModel(JSON.parse(result),selected.smiles);
      if(m.unassigned&&scope.value==='match')throw Error(tr('请选择已确定构型的单一结构。'));
      pending(calculationRecord({engine:'XYZ',geometry:'XYZ',charge,multiplicity,
        centres:m.atoms.map(([el],i)=>[el,...m.conformers[0].xyz[i]]),frontiers:[],digest:'',label:'ETKDGv3 / '+m.method}),
        scope.value!=='match'||!target,m.unassigned);
    }finally{if(id===token)token='';}
  }));
  function cancel(){
    if(token)host?.CancelConformers?.(token).catch(()=>{});
    token='';message('');controls();
  }
  const abort=button(tr('取消计算'),cancel);
  const incoming=button(tr('导入')+'…',()=>file.click());
  incoming.title='Gaussian .log    ORCA .out    XYZ (Å)';
  file.onchange=()=>{
    const f=file.files[0];file.value='';if(!f)return;
    const mode=scope.value;
    const {charge,multiplicity}=editor.node.hidden?stateDefault():{charge:numberValue(q),multiplicity:numberValue(mult)};
    work(async()=>{
      if(mode==='match')ensure();
      const {text,digest}=await calculationBytes(f);
      if(!valid())return;
      if(/\.xyz$/i.test(f.name)){
        const {centres,candidate:marked}=xyzData(text);
        stateCheck(centres,charge,multiplicity);
        pending(calculationRecord({engine:'XYZ',geometry:'XYZ',charge,multiplicity,centres,frontiers:[],digest,label:''}),
          marked||mode!=='match');
      }else if(mode!=='match')pending(readIndependentLog(text,digest,mode==='coordinates'),true);
      else {
        const result=readCalculation(text,digest);
        pending(result,!!result.analysis?.candidate);
      }
    });
  };
  const keep=button(tr('添加到档案'),()=>{
    if(!valid()||busy||memo.at!==-1||!memo.pending||!model||independent()||keep.disabled)return;
    appendCalculation(rec,assignedCalculation(target,memo.pending,check.checked));
    memo.at=rec.calculations.length-1;delete memo.pending;touch();update();
  });
  const targetName=h('span',{class:'qc-removal-target'});
  const remove=button(tr('删除此记录'),()=>{
    if(!valid()||busy||removal||!current())return;
    removal={record:current(),at:memo.at};
    targetName.textContent=memo.at===-1?[tr('预览'),current().label||current().engine].join(' · '):title(current(),memo.at);
    controls();cancelRemoval.focus();
  },'linkbtn qc-remove');
  const cancelRemoval=button(tr('取消'),()=>{
    if(!valid()||busy||!removal)return;
    removal=null;controls();remove.focus();
  });
  const confirmRemoval=button(tr('确认删除'),()=>{
    if(!valid()||busy||!removal||removal.record!==current()||removal.at!==memo.at)return;
    removal=null;
    if(memo.at===-1)delete memo.pending;
    else{
      rec.calculations.splice(memo.at,1);
      if(!rec.calculations.length)delete rec.calculations;
      touch();
    }
    memo.at=rec.calculations?rec.calculations.length-1:-1;update();
    (archive.hidden?incoming:archive).focus();
  },'btn small qc-remove');
  const question=h('div',{class:'wf-tools qc-remove-question',hidden:true,role:'group'},
    targetName,cancelRemoval,confirmRemoval);
  question.onkeydown=e=>{
    if(e.key==='Escape'&&!question.hidden){e.preventDefault();e.stopPropagation();cancelRemoval.click();}
  };
  alias.oninput=()=>{
    if(!valid()||!current()||independent())return;
    current().label=alias.value;identify();
    if(memo.at!==-1){touch();archive.title=archive.selectedOptions[0].textContent=title(current(),memo.at);}
  };
  const download=button(tr('导出…'),()=>work(async()=>{
    const ext=fileType.value,r=current(),candidate=independent();
    if(!r||!model||r.massReview||oldMass(r)&&!isTable()||reviewBeforeExport())return;
    const data=isTable()?calculationTable(r,{csv:ext==='csv',independent:candidate,reference:reference()}):
      ext==='xyz'?xyzText(r.centres,candidate):exportDeck(r.centres,{...editor.options(),candidate});
    await save(data,ext,'OpenDraw-'+(candidate?'Candidate-':'')+r.engine.split(' ')[0]);
  }));
  archive.onchange=()=>{memo.at=Number(archive.value);plot();};
  const editSettings=()=>{
    exportState();
    if(editor.node.querySelector('details[open]'))reveal(editor.node.closest('.qc-deck'),true);
  };
  editor.node.addEventListener('input',editSettings);
  editor.node.addEventListener('change',editSettings);
  scope.onchange=()=>{if(!current())plot();else controls();};
  fileType.onchange=check.onchange=controls;
  const source=tools(archive,scope,generate,abort,incoming,file);
  output.append(preview,confirmation,h('div',{class:'wf-tools qc-record'},recordName,keep,remove),question);
  const data=h('div',{class:'qc-info',style:{gridTemplateColumns:'minmax(0,1fr)'}},caption,output);
  const page=h('div',{class:'qc-lab'},source,h('div',{class:'qc-body'},board,data),
    h('div',{class:'qc-deck'},editor.node,tools(fileType,download)));
  // Reveal the expanded panel inside the dialog's single vertical scroller.
  // Preserve the top of long tables and do not jump past import warnings
  // when a mass review was opened programmatically.
  function reveal(section,editing=false){
    const viewport=page.closest('.dbody');
    if(!valid()||!viewport||!section)return;
    const box=section.getBoundingClientRect(),view=viewport.getBoundingClientRect();
    if(editing&&box.height>view.height-24)return;
    if(box.height>view.height-24||box.top<view.top+8)viewport.scrollTop+=box.top-view.top-8;
    else if(box.bottom>view.bottom-12)viewport.scrollTop+=box.bottom-view.bottom+12;
  }
  page.addEventListener('toggle',event=>{
    const section=event.target,deck=section.closest('.qc-deck');
    if(section.open&&(deck?deck.contains(document.activeElement):document.activeElement===section.firstElementChild))reveal(deck||section);
  },true);
  pane.append(page);update();
  Promise.resolve(host?.HasConformerRuntime?.()).catch(()=>false).then(ok=>{
    if(!valid())return;
    ready=!!ok;
    if(!ready)generate.title=tr('生成坐标需要 OpenDraw-3D 组件。');
    controls();
  });
  return ()=>{dismissFormats();disposed=true;if(token)host?.CancelConformers?.(token).catch(()=>{});token='';viewer.dispose();};
}
