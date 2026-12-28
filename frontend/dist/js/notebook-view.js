import { tr } from './i18n.js';
import {researchGraph} from './research-graph.js';
import {nucleusLabels} from './nmr.js';
import { hrmsIons } from './chem.js';
import { inspectorScope } from './composition-scope.js';
import { displayFormula, compactFormula, chargeSuffix } from './stoichiometry.js';
import { recordStates, newRecord, relinkRecord, updateSeriesName, renumberRegions } from './compound-records.js';
import { codePattern, readNotebook, BATCH_FIELDS, OPTICAL_FIELDS, emptyFields } from './notebook-data.js';
import { tabular } from './analysis.js';
import { massDeviation, protonCount, protonTarget, multiplets, coincidentLines, validateBatch, validateOptical, stokesShift } from './research-values.js';
import { sticks } from './spectrum-plot.js';
import { moleculeView } from './research-ui.js';
import { showMeasured } from './notebook-spectra.js';
import {opticalPage,photoMethods} from './photo-view.js';
import {calculationPage} from './calculation-view.js';
import {interval,signedChange,wavelengthDifference,scientificLabel} from './display-precision.js';

const filled=r=>Object.entries(r).some(([k,v])=>k!=='unit'&&v.trim());
const activeItems=list=>list.filter(filled);
const emptyBatch=()=>({...emptyFields(BATCH_FIELDS),unit:'mg'});
const caption=k=>({
  batch:tr('批次'),amount:tr('实收量'),unit:tr('单位'),appearance:tr('外观'),yield:tr('收率')+' (%)',
  purity:tr('纯度')+' (%)',notes:tr('实验备注'),source:tr('数据来源'),name:tr('名称'),code:tr('编号'),
  frequency:'¹H (MHz)',carbonMHz:'¹³C (MHz)',solvent:tr('溶剂'),proton:'¹H NMR (δ)',carbon:'¹³C NMR (δ)',
  ion:tr('离子'),ionSource:tr('电离方式'),procedure:tr('实验步骤'),found:tr('实测 m/z'),couplings:'δ / ppm    '+tr('积分')+'    J / Hz',
  phase:tr('样品状态'),medium:tr('介质'),concentration:tr('浓度'),temperature:tr('温度'),
  atmosphere:tr('气氛'),absorption:'λabs (nm)',emission:'λem (nm)',quantum:'Φ (%)',lifetime:'τ (ns)',
})[k];

export function showNotebook(ui,h,start='batch'){
  const {app,ed}=ui,doc=app.doc;
  if(ui.modal||ed.drag||ui.editLocked||app.embedLive())return;
  ed.finishEditing(true);
  if(app.history.pending)return;
  const rows=recordStates(doc),state=app.documentState(),selected=ed.selectedAtomIds();
  if(!rows.length)return ui.toast(tr('请先绘制或导入结构'));
  const map=new Map(),codes=new Set(doc.notebook.map(n=>n.code));
  const chooseCode=r=>{
    let n=r.ordinal||1;
    while(codes.has('C'+n))n++;
    codes.add('C'+n);return 'C'+n;
  };
  for(const r of rows)if(r.record)map.set(r,structuredClone(r.record));
  let row,rec,comp,batch,optical,tab=start,host,index=0,oi=0;
  const importSettings=new WeakMap(),photoStates=new WeakMap(),calculationStates=new WeakMap();
  let stopPhoto=null;
  function photoState(){
    if(!photoStates.has(rec))photoStates.set(rec,{method:'record'});
    return photoStates.get(rec);
  }
  const touched=new Set(),removed=new Set(),confirmed=new Set();
  const title=tr('化合物档案'),mode=h('select',{'aria-label':tr('结构')}),
    tabs=h('div',{class:'ins-tabs notebook-tabs',role:'tablist','aria-label':title}),summary=h('div',{class:'nb-summary'}),
    pane=h('div',{class:'nb-pane',id:'nb-pane'}),notice=h('p',{class:'hint nb-note',role:'status'});
  const button=(label,fn,cls='btn small')=>h('button',{type:'button',class:cls,onclick:async()=>{
    try{await fn();}catch(e){error(e);}
  }},label);
  const body=h('div',{class:'notebook'},summary,tabs,pane,notice);
  const pages=[['batch',tr('实验批次')],['ms','HRMS'],['nmr',tr('核磁')],['optical',tr('光物理')],['spectrum',tr('实测光谱')],['calculations',tr('计算化学')]];
  const current=()=>ui.modal===host&&app.documentCurrent(state);
  // An export receipt describes a single set of options and one active row.
  // Format and reference changes need not modify the underlying notebook.
  let feedbackRevision=0,exported=false;
  const message=(t,warn=false)=>{
    feedbackRevision++;exported=false;
    notice.classList.toggle('warntext',warn);notice.textContent=t;
  };
  const touch=()=>{touched.add(row);removed.delete(row);message('');};
  const invalidateReceipt=()=>{if(exported)message('');else feedbackRevision++;};
  body.addEventListener('input',invalidateReceipt,true);
  body.addEventListener('change',invalidateReceipt,true);
  const error=e=>message(e.message||String(e),true);
  function updateOptions(){
    mode.replaceChildren(...rows.map((r,i)=>{
      const code=map.get(r)?.code;
      return h('option',{value:i},(r.orphan?tr('未关联'):tr('结构 {0}',r.ordinal))+(code?' · '+code:'')+
        (r.stale&&!confirmed.has(r)?' *':''));
    }));
    mode.value=String(rows.indexOf(row));
  }
  const validate=record=>{
    if(!codePattern.test(record.code))throw Error(tr('化合物编号无效或重复。'));
    for(const b of activeItems(record.batches))validateBatch(b);
    for(const o of activeItems(record.optical))validateOptical(o);
  };
  function output(){
    const entries=[];
    for(const r of rows){
      if(removed.has(r))continue;
      if(!touched.has(r)){if(r.record)entries.push(r.record);continue;}
      const value=map.get(r);
      validate(value);
      entries.push({...value,batches:activeItems(value.batches),optical:activeItems(value.optical)});
    }
    if(new Set(entries.map(r=>r.code)).size!==entries.length)throw Error(tr('化合物编号无效或重复。'));
    return readNotebook(entries);
  }
  function reviewing(on){
    summary.inert=tabs.inert=on;
    host.dlg.querySelector('.dfoot .primary').disabled=on;
  }
  function attachSpectra(list){
    const fresh=new Map(),assigned=new Set();
    for(const value of map.values())codes.add(value.code);
    for(const {row:r} of list){
      if(assigned.has(r))continue;
      if(!map.has(r))fresh.set(r,newRecord(doc,r.atoms,chooseCode(r)));
      assigned.add(r);
    }
    // Allocate all records before updating the dialog's working copies.
    for(const [r,value] of fresh)map.set(r,value);
    for(const {row:r,spectrum} of list){
      map.get(r).spectra.push(spectrum);touched.add(r);
    }
  }
  function apply(){
    if(pane.querySelector('.uv-review'))return false;
    if(!current())throw Error(tr('文档已变化，请重新打开'));
    if(!touched.size&&!removed.size)return;
    const next=output();
    app.history.run(()=>{
      const members=doc.recordAtomSets(),byCode=new Map(next.map(n=>[n.code,n]));
      for(const r of touched){
        if(!r.record||removed.has(r))continue;
        const n=byCode.get(map.get(r).code),text=doc.texts.get(n.caption);
        if(n.code===r.record.code)continue;
        updateSeriesName(doc,n,r.record.code,members);
        if(text&&text.text===r.record.code&&!text.gen&&!text.arrowAnchor&&!text.runs?.length)text.text=n.code;
        else n.caption=0;
      }
      renumberRegions(doc,next);
      doc.notebook=next;doc.touch();
    });
    ed.requestRender();ui.refresh();
  }
  const done=ui.openModal(title,body,[{label:tr('取消'),cancel:true},{label:tr('应用'),primary:true,run:apply}],
    {wide:true,onClose:()=>stopPhoto?.(),draftChanged:()=>touched.size>0||removed.size>0});
  host=ui.modal;
  function field(target,k,options={}){
    const {choices,area,placeholder,change,disabled}=options,title=caption(k);
    const node=choices?h('select',{},choices.map(([v,l])=>h('option',{value:v},l))):
      area?h('textarea',{rows:area,spellcheck:'false',maxlength:16000}):
      h('input',{type:'text',maxlength:k==='code'?32:k==='name'?500:320});
    node.value=target[k]??'';node.disabled=!!disabled;
    node.dataset.field=k;
    node.setAttribute('aria-label',title);
    if(placeholder)node.placeholder=placeholder;
    node.addEventListener(choices?'change':'input',()=>{
      target[k]=node.value;touch();change?.();
      if(k==='code')updateOptions();
    });
    return h('label',{class:'nb-field'+(area?' nb-wide':'')},h('span',{},scientificLabel(h,title)),node);
  }
  const grid=(...cells)=>h('div',{class:'nb-fields'},cells);
  const tools=(...controls)=>h('div',{class:'wf-tools'},controls);
  async function save(data,ext,base='OpenDraw',note=''){
    if(!current())return;
    invalidateReceipt();
    const revision=feedbackRevision;
    const path=await app.queueFileSave({title:tr('导出'),defaultName:base+'.'+ext,protectOwner:true,
      filters:[{DisplayName:ext.toUpperCase(),Pattern:'*.'+ext}],data:ext==='tsv'?'\uFEFF'+data:data});
    if(path&&current()&&revision===feedbackRevision){
      message([tr('已导出')+' '+ext.toUpperCase(),note].filter(Boolean).join(' · '),!!note);
      exported=!note; // Retain warnings until explicitly dismissed or replaced.
    }
  }
  function ensureFields(){
    if(!rec.batches.length)rec.batches.push(emptyBatch());
    if(!rec.optical.length)rec.optical.push(emptyFields(OPTICAL_FIELDS));
  }
  function pick(r){
    row=r;index=oi=0;
    if(!map.has(row))map.set(row,newRecord(doc,row.atoms,chooseCode(row)));
    rec=map.get(row);
    if(!row.stale||confirmed.has(row))ensureFields();
    render();
  }
  function relinkChoices(){
    // Never choose a replacement automatically. Do not offer any existing
    // record or a draft already edited in this dialog as a destination.
    const targets=rows.filter(r=>!r.orphan&&!r.record&&!touched.has(r)&&!removed.has(r)&&r.atoms.length<=400);
    if(!targets.length)return;
    const label=tr('选择重绘后的结构');
    const select=h('select',{'aria-label':label},h('option',{value:''},label),
      targets.map((r,i)=>h('option',{value:i},tr('结构 {0}',r.ordinal))));
    let preview=null,target=null;
    const attach=button(tr('已核对，重新关联'),()=>{
      if(!current()||!target||!row.orphan)return;
      const value=relinkRecord(doc,{...rec,caption:0},target.atoms);
      // Drop the old row from the dialog only. Cancel leaves the document
      // unchanged. Apply commits the entire transfer in one undo step.
      rows.splice(rows.indexOf(row),1);
      map.set(target,value);touched.add(target);
      pick(target);mode.focus({preventScroll:true});
    });
    attach.disabled=true;
    select.onchange=()=>{
      preview?.remove();
      target=select.value===''?null:targets[Number(select.value)];
      attach.disabled=!target;
      if(target){preview=moleculeView(doc,target.atoms).board;summary.append(preview);}
    };
    pane.append(h('p',{class:'hint'},tr('请核对预览。仅可关联没有档案的结构，原编号文字不会自动移动。')),
      tools(select,attach));
  }
  function selector(isBatch){
    const data=isBatch?rec.batches:rec.optical,idx=isBatch?index:oi;
    const label=isBatch?tr('批次'):tr('测试条件');
    const select=h('select',{'aria-label':label},data.map((item,i)=>h('option',{value:i},label+' '+(i+1)+(item.batch?' · '+item.batch:''))));
    select.value=String(idx);
    const set=(i,adding=false)=>{
      if(isBatch)index=i;else oi=i;
      render();
      const focus=adding?pane.querySelector('.nb-field :is(input,textarea,select):enabled'):pane.querySelector('select:not(.op-method)');
      focus?.focus({preventScroll:!adding});
    };
    select.onchange=()=>set(Number(select.value));
    const empty=()=>isBatch?emptyBatch():emptyFields(OPTICAL_FIELDS);
    return tools(select,button(tr('新增'),()=>{
      if(!filled(data[idx])){message(tr('请先填写当前记录。'),true);return;}
      if(data.length>=(isBatch?128:256))throw Error(tr('档案数据无效或超出范围，请保留原件。'));
      data.push(empty());set(data.length-1,true);
    }),button(tr('删除'),()=>{data.splice(idx,1);if(!data.length)data.push(empty());touch();set(Math.max(0,idx-1));},'linkbtn'));
  }
  function render(){
    reviewing(false);stopPhoto?.();stopPhoto=null;
    message('');updateOptions();
    batch=rec.batches[index];optical=rec.optical[oi];
    const stale=row.stale&&!confirmed.has(row);
    const sum=row.orphan?null:inspectorScope(doc,row.atoms).sum;
    comp=!stale&&sum&&!sum.errors.length&&!sum.total.unknown.length?sum.total:null;
    const basic=h('div',{class:'nb-head'},mode,field(rec,'code',{disabled:rec.locked||stale||removed.has(row)}),field(rec,'name',{disabled:stale||removed.has(row),placeholder:tr('可选')}));
    summary.replaceChildren(basic);
    if(!row.orphan&&row.atoms.length<=400)summary.append(moleculeView(doc,row.atoms).board);
    if(comp){
      const exact=sum.masses.exact;
      basic.append(h('small',{title:Number.isFinite(exact)?exact.toFixed(6)+' Da':null},
        displayFormula(compactFormula(comp))+(Number.isFinite(exact)?' · '+tr('精确质量')+' '+exact.toFixed(4)+' Da':'')));
    }
    else if(!stale)basic.append(h('small',{},tr('无法确定组成，请核对结构。')));
    tabs.replaceChildren();pane.replaceChildren();
    pane.removeAttribute('role');pane.removeAttribute('aria-labelledby');tabs.hidden=stale||removed.has(row);
    if(removed.has(row)){
      pane.append(tools(tr('待删除'),button(tr('撤销'),()=>{removed.delete(row);render();})));
      return;
    }
    if(stale){
      pane.append(h('p',{class:'warntext'},tr('关联结构已改变。请核对原始记录后再使用实验数据。')),
        h('p',{},[rec.code,rec.name,...rec.batches.map(b=>b.batch)].filter(Boolean).join(' · ')));
      if(rec.calculations?.length)pane.append(h('p',{class:'note'},tr('重新关联后，原计算记录仅供核对，不计入当前结构。')));
      if(row.orphan)relinkChoices();
      else pane.append(button(tr('已核对，重新关联'),()=>{
        relinkRecord(doc,rec,row.atoms);
        confirmed.add(row);ensureFields();touch();render();
      }));
      pane.append(button(tr('导出原始记录'),()=>save(JSON.stringify(row.record,null,2),'txt',row.record.code+'-record')));
    }else{
      const activate=key=>{
        if(key!==tab){tab=key;render();}
        tabs.querySelector('.ins-tab.on')?.focus({preventScroll:true});
      };
      pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby','nb-tab-'+tab);
      for(const [i,[key,value]] of pages.entries()){
        const b=button(value,()=>activate(key),'ins-tab'+(tab===key?' on':''));
        b.id='nb-tab-'+key;b.dataset.tab=key;b.tabIndex=tab===key?0:-1;
        b.setAttribute('role','tab');b.setAttribute('aria-controls','nb-pane');
        b.setAttribute('aria-selected',String(tab===key));
        b.onkeydown=e=>{
          const n=pages.length;
          const next={ArrowRight:(i+1)%n,ArrowLeft:(i+n-1)%n,Home:0,End:n-1}[e.key];
          if(Number.isInteger(next)&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
            e.preventDefault();e.stopPropagation();activate(pages[next][0]);
          }
        };
        tabs.append(b);
      }
      if(['batch','ms','nmr'].includes(tab))pane.append(selector(true));
      if(tab==='batch'){
        const amount=h('div',{class:'nb-amount'},field(batch,'amount'),
          field(batch,'unit',{choices:['mg','g','mmol'].map(k=>[k,k])}));
        pane.append(grid(field(batch,'batch'),field(batch,'appearance'),amount,
          field(batch,'source'),field(batch,'yield'),field(batch,'purity'),field(batch,'notes',{area:2})));
        pane.append(h('details',{},h('summary',{},tr('实验步骤')),field(batch,'procedure',{area:4})),
          tools(button(tr('导出全部批次'),()=>exportAll(false))));
      }
      if(tab==='ms')drawMs();
      if(tab==='nmr')drawNmr();
      if(tab==='optical')drawOptical();
      if(tab==='calculations'){
        const chosen=row;
        if(!calculationStates.has(row))calculationStates.set(row,{});
        stopPhoto=calculationPage({h,doc,row,rec,pane,button,tools,touch,message,save,memo:calculationStates.get(row),
          onReplay:async data=>{
            const {showOrbitals}=await import('./orbital-view.js');
            if(!current()||tab!=='calculations'||row!==chosen)return;
            if(touched.size||removed.size||rows.some(v=>calculationStates.get(v)?.pending)){
              message(tr('请先应用或取消档案中的更改。'),true);return;
            }
            ui.closeModal();host.resolve();showOrbitals(ui,h,data);
          },
          active:()=>current()&&tab==='calculations'&&row===chosen});
      }
      if(tab==='spectrum'){
        const chosen=row,source=rec;
        if(!importSettings.has(row))importSettings.set(row,{});
        showMeasured({h,doc,rec,attachSpectra,reviewing,eligible:r=>!r.orphan&&(!r.stale||confirmed.has(r)),settings:importSettings.get(row),rows:rows.filter(r=>!removed.has(r)),map,pane,button,tools,touch,render,save,message,current,
          addOptical:data=>{
            if(!current()||rec!==source||tab!=='spectrum')return;
            if(data.source.length>320||activeItems(rec.optical).length>=256)
              throw Error(tr('档案数据无效或超出范围，请保留原件。'));
            rec.optical=activeItems(rec.optical);
            rec.optical.push({...emptyFields(OPTICAL_FIELDS),...data});
            oi=rec.optical.length-1;photoState().method='record';touch();tab='optical';render();
            pane.querySelector('[data-field="absorption"]')?.focus();
          },
          analyze:file=>{
            if(!current()||rec!==source||tab!=='spectrum'||!source.spectra.includes(file))return;
            const state=photoState();
            state.method='em';state.em={file};
            tab='optical';render();
          },
          active:()=>current()&&tab==='spectrum'&&row===chosen&&rec===source});
      }
    }
    if((tab==='batch'||stale)&&row.record)pane.append(button(tr('移除此档案'),()=>{removed.add(row);render();},'linkbtn'));
  }
  function exportAll(optics){
    const keys=optics?OPTICAL_FIELDS:BATCH_FIELDS;
    const derived=optics?['Δλ (nm)','Δν̃ (cm⁻¹)']:
      [tr('计算值')+' m/z','Δ (ppm)',tr('氢谱积分'),tr('结构中的 ¹H 数')];
    const lines=[[tr('编号'),tr('名称'),...keys.map(caption),...derived]];
    let skipped=0;
    for(const r of rows){
      const n=map.get(r);
      if(!n||removed.has(r))continue;
      const data=activeItems(optics?n.optical:n.batches);
      if(!data.length)continue;
      if(r.stale&&!confirmed.has(r)){skipped+=data.length;continue;}
      validate(n);
      const scope=optics||r.group.frags.length!==1?null:inspectorScope(doc,r.atoms).sum;
      const c=scope&&!scope.errors.length&&!scope.total.unknown.length?scope.total:null;
      const ions=c?hrmsIons(c):[];
      for(const b of data){
        const values=[n.code,n.name,...keys.map(k=>b[k])];
        if(optics){
          const diff=stokesShift(b.absorption,b.emission);
          values.push(diff?.nm.toFixed(4),diff?.wavenumber.toFixed(1));
        }else{
          const ion=ions.find(i=>i.label===b.ion),ppm=ion?massDeviation(ion.mz,b.found):null;
          values.push(ion?.mz.toFixed(6),ppm?.toFixed(2),protonCount(b.proton),protonTarget(c));
        }
        lines.push(values);
      }
    }
    const note=skipped?tr('待核对')+' · '+tr('已跳过 {0} 条。',skipped):'';
    if(lines.length<2)throw Error(note||tr('请先填写当前记录。'));
    return save(tabular(lines),'tsv',optics?'OpenDraw-optical':'OpenDraw-experiments',note);
  }
  function drawMs(){
    const ions=comp&&row.group.frags.length===1?hrmsIons(comp):[];
    if(!ions.length){pane.append(h('p',{},tr('无法确定组成，请核对结构。')));return;}
    const readout=h('div',{class:'nb-readout',role:'status'});
    const update=()=>{
      const ion=ions.find(i=>i.label===batch.ion);
      if(!ion){readout.textContent=tr('请先选择离子。');return;}
      const ppm=massDeviation(ion.mz,batch.found);
      readout.replaceChildren(h('p',{title:'m/z '+ion.mz.toFixed(6)},displayFormula(ion.formula+chargeSuffix(ion.z))+'    '+tr('计算值')+' '+ion.mz.toFixed(4)),
        h('p',{},'Δ = '+(ppm===null?'—':signedChange(ppm,1)+' ppm')));
    };
    pane.append(grid(field(batch,'ion',{choices:[['','—'],...ions.map(i=>[i.label,i.label])],change:update}),
      field(batch,'ionSource',{placeholder:'ESI, APCI, MALDI…'}),field(batch,'found',{change:update})),readout);update();
  }
  function drawNmr(){
    const status=h('p',{class:'hint',role:'status'});
    const preview=h('div',{class:'nb-chart'});
    const report=()=>{status.textContent=tr('氢谱积分')+' '+(protonCount(batch.proton)??'—')+' / '+(protonTarget(comp)??'—');};
    const clear=()=>preview.replaceChildren();
    pane.append(grid(field(batch,'frequency',{change:clear}),field(batch,'carbonMHz'),field(batch,'solvent'),
        field(batch,'proton',{area:2,placeholder:'7.20 (d, J = 8.4 Hz, 2H)',change:report}),
        field(batch,'carbon',{area:2})),status);
    const box=h('details',{},h('summary',{},tr('一阶裂分模拟')),h('p',{class:'hint'},tr('按输入的 J 值模拟自旋 ½ 等价核。未计算二阶效应。')),
      field(batch,'couplings',{area:3,placeholder:'7.20  2  8.4×2  1.2',change:clear}));
    box.append(tools(button(tr('模拟'),()=>{
      const data=coincidentLines(multiplets(batch.couplings,batch.frequency)).map((v,index)=>({...v,index}));
      const {plot}=sticks(data,()=>{},{places:4,width:630,h:215});
      plot.setAttribute('aria-label',tr('一阶裂分模拟'));preview.replaceChildren(plot);
    }),button(tr('导出')+' TSV',()=>{
      const values=multiplets(batch.couplings,batch.frequency).map(v=>[v.group,v.x,v.y]);
      return save(tabular([['Group','δ / ppm','Relative area'],...values]),'tsv',rec.code+'-simulation');
    })),preview);
    pane.append(box);report();
    if(rec.assignments){
      const saved=rec.assignments,graph=researchGraph(doc,row.atoms);
      const numbers=new Map(graph?.nodes.map(a=>[a.id,a.index+1]));
      const expired=saved.stamp!==rec.stamp||saved.rows.some(r=>r.ids.some(id=>!numbers.has(id)));
      const labels=h('div',{class:'nb-peak-list'});
      for(const a of saved.rows){
        const number=expired?'—':a.ids.map(id=>numbers.get(id)+(a.part||'')).join(', ');
        const remove=button(tr('删除'),()=>{
          saved.rows.splice(saved.rows.indexOf(a),1);
          if(!saved.rows.length)delete rec.assignments;
          touch();render();
          const part=pane.querySelector('.nb-peaks');if(part)part.open=true;
        });
        labels.append(h('span',{},nucleusLabels[a.key]),h('span',{},number),h('span',{},a.text),remove);
      }
      const details=h('details',{class:'nb-peaks'},h('summary',{},tr('峰归属')),
        expired?h('p',{class:'warntext'},tr('原结构已更改。清除旧归属后可重新标注。')):null,labels,
        tools(button(tr('清除全部归属'),()=>{delete rec.assignments;touch();render();})));
      details.open=expired;pane.append(details);
    }
  }
  function drawOptical(){
    const state=photoState(),method=state.method,source=rec;
    const choose=h('select',{class:'op-method','aria-label':tr('光物理分析')},
      photoMethods().map(([key,label])=>h('option',{value:key},label)));
    choose.value=method;
    choose.onchange=()=>{
      state.method=choose.value;render();
      pane.querySelector('.op-method')?.focus({preventScroll:true});
    };
    if(method!=='record'){
      const toolbar=tools(choose);
      toolbar.classList.add('op-toolbar');
      pane.append(toolbar);
      const live=()=>current()&&rec===source&&tab==='optical'&&state.method===method;
      stopPhoto=opticalPage({h,pane,toolbar,method,state,rec,button,save,message,refresh:render,live,
        record:data=>{
          if(!live())return;
          validateOptical(data);
          const rows=activeItems(rec.optical);
          if(data.source.length>320||rows.length>=256)throw Error(tr('档案数据无效或超出范围，请保留原件。'));
          rows.push({...emptyFields(OPTICAL_FIELDS),...data});rec.optical=rows;
          oi=rows.length-1;state.method='record';touch();render();
          pane.querySelector('[data-field="source"]')?.focus();
        }});
      return;
    }
    const shift=h('p',{class:'nb-readout'});
    const update=()=>{
      const diff=stokesShift(optical.absorption,optical.emission);
      const relation=s=>/^[<>]/.test(s)?s[0]+' '+s.slice(1):'= '+s;
      shift.textContent=diff?'Δλ '+relation(wavelengthDifference(diff.nm,optical.absorption,optical.emission))+
        ' nm    Δν̃ '+relation(interval(diff.wavenumber))+' cm⁻¹':'Δλ = —';
      shift.title=diff?diff.nm.toFixed(4)+' nm    '+diff.wavenumber.toFixed(2)+' cm⁻¹':'';
    };
    const bar=selector(false);bar.prepend(choose);
    pane.append(bar,grid(...OPTICAL_FIELDS.map(k=>field(optical,k,{change:update}))),shift,
      tools(button(tr('导出全部测试条件'),()=>exportAll(true))));update();
  }
  mode.onchange=()=>{pick(rows[Number(mode.value)]);mode.focus({preventScroll:true});};
  pick(rows.find(r=>r.atoms.some(id=>selected.has(id)))||rows[0]);
  return done;
}
