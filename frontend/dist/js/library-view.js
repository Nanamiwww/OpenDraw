import { MAX_RECORD_NAME } from './model.js';
import { tr } from './i18n.js';
import { smilesFileLine } from './smiles-record.js';
import { similarity } from './display-precision.js';
import { tabular } from './analysis.js';
import { backend } from './backend.js';
import {showReactionLibrary} from './reaction-library.js';
import { updateLibraryEntry,catalog,catalogFile,listLibrary,deleteEntry,saveEntries,libraryPattern,libraryMolecule } from './library-data.js';
import { moleculeView } from './research-ui.js';
import { displayFormula } from './stoichiometry.js';

export function showLibrary(ui,h){
  const {app,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  app.commitInput();
  const state=app.documentState();
  const selected=ed.selectedAtomIds(),ids=selected.size?[...selected]:null;
  const alive=()=>ui.modal===owner&&app.documentCurrent(state)&&!app.history.pending;
  const mode=h('select',{'aria-label':tr('检索方式')},
    ...[['text',tr('文字')],['exact',tr('相同结构')],['pattern',tr('子结构')],['similar',tr('相似结构')]].map(([v,s])=>h('option',{value:v},s)));
  const query=h('input',{type:'search',maxlength:512,'aria-label':tr('搜索化合物')});
  const show=h('select',{size:9,class:'library-results','aria-label':tr('搜索结果')});
  const summary=h('div',{class:'note library-count',role:'status'}),error=h('div',{class:'warntext',role:'alert'});
  const help=h('div',{class:'note library-help'}),preview=h('div',{class:'xprev white'});
  const detail=h('div',{class:'library-detail'}),status=h('div',{class:'note library-message',role:'status'});
  const btn=(s,fn)=>h('button',{type:'button',class:'btn small',onclick:fn},s);
  const pick=h('input',{type:'file',multiple:true,hidden:true,accept:'.chemdoc,.cdxml,.cdx,.sdf,.sd,.mol,.mdl,.smi,.smiles'});
  const folder=h('input',{type:'file',multiple:true,hidden:true,webkitdirectory:''});
  let rows=[],results=[],picked=null,confirm=null,seq=0,readSeq=0,worker,timer,loading=false;
  const stop=()=>{++seq;clearTimeout(timer);worker?.terminate();worker=null;};
  const commit=async fn=>{
    if(!alive()||owner.busy||owner.continueDraft)return;
    owner.busy=true;body.inert=true;close.disabled=true;owner.dlg.setAttribute('aria-busy','true');
    try{return await fn();}
    finally{
      owner.busy=false;body.inert=false;close.disabled=false;owner.dlg.removeAttribute('aria-busy');
    }
  };
  const guard=fn=>async()=>{
    if(loading||!alive()||owner.busy||owner.continueDraft)return;
    try{error.textContent='';await fn();}catch(e){if(alive())error.textContent=e.message;}
  };
  function inspect(){
    const item=results[show.selectedIndex];
    if(!change.hidden){
      for(const b of busy)b.disabled=loading;
      reuse.disabled=loading||!ids;from.disabled=loading||!app.doc.atoms.size;
      structures.disabled=save.disabled=loading||!results.length;
    }
    confirm=null;remove.textContent=tr('移除');picked=null;change.hidden=true;edit.disabled=linked.disabled=true;
    preview.replaceChildren();detail.replaceChildren();primary.disabled=copy.disabled=remove.disabled=true;
    if(!item||loading)return;
    const {row}=item;
    remove.disabled=false;
    try{
      const d=libraryMolecule(row);
      preview.replaceChildren(moleculeView(d,[...d.atoms.keys()]).board);
      detail.replaceChildren(h('strong',{},row.name||displayFormula(row.formula)),h('span',{},
        (row.name?displayFormula(row.formula)+' · ':'')+'Mᵣ '+row.mass.toFixed(2)+' · '+row.source),h('code',{},row.smiles));
      if(row.uncertain)detail.append(h('span',{class:'warntext'},tr('立体信息未完全指定。')));
      picked={row,d};primary.disabled=copy.disabled=edit.disabled=false;linked.disabled=row.smiles.length>512;
    }catch(e){error.textContent=e.message;}
  }
  function paint(list,skipped=0){
    results=list;
    show.replaceChildren(...list.map(({row,score})=>h('option',{value:row.id},
      (score!=null?similarity(score)+'  ':'')+(row.name||displayFormula(row.formula))+' · '+row.source)));
    if(list.length)show.selectedIndex=0;
    save.disabled=structures.disabled=loading||!list.length;
    summary.textContent=tr('匹配 {0} 条，库中共 {1} 条。',list.length,rows.length)+(skipped?' '+tr('已跳过 {0} 条。',skipped):'');
    inspect();
  }
  const refreshHint=()=>{
    query.title=query.placeholder=mode.value==='text'?tr('名称、分子式、文件名或 SMILES'):mode.value==='pattern'?'SMARTS · c1ccccc1':'SMILES · CCO';
    help.textContent=mode.value==='similar'?tr('按 Morgan 指纹相似度排序，数值越大越相似。'):
      mode.value==='pattern'?tr('用 SMARTS 匹配子结构，结果需另行核对立体构型。'):
      tr('只保存结构标识、记录名和文件名。插入时重新生成二维坐标。');
  };
  function find(){
    stop();error.textContent='';
    const q=query.value.trim();
    if(!q||mode.value==='text'){
      const s=q.toLowerCase();
      paint(rows.filter(r=>!s||[r.name,r.source,r.smiles,r.formula,displayFormula(r.formula)].some(k=>k.toLowerCase().includes(s))).map(row=>({row})));return;
    }
    paint([]);summary.textContent=tr('正在检索…');
    const token=seq;
    const fail=msg=>{if(seq!==token||!alive())return;stop();summary.textContent='';error.textContent=msg;};
    try{
      worker=new Worker(new URL('./library-worker.js',import.meta.url));
      worker.onmessage=({data})=>{
        if(seq!==token||!alive())return;
        if(data.error){fail(tr('无法识别检索式，请检查后重试。'));return;}
        stop();paint(data.result.map(([i,v])=>({row:rows[i],score:mode.value==='similar'?v:null})),data.skipped);
      };
      worker.onerror=e=>{e.preventDefault();fail(tr('检索未完成，请缩小范围重试。'));};
      timer=setTimeout(()=>fail(tr('检索未完成，请缩小范围重试。')),18000);
      worker.postMessage({query:q,mode:mode.value,smiles:rows.map(r=>r.smiles)});
    }catch{fail(tr('检索未完成，请缩小范围重试。'));}
  }
  const reload=async()=>{
    const request=++readSeq,data=await listLibrary();
    if(!alive()||request!==readSeq)return;
    rows=data.sort((a,b)=>(a.name||a.formula).localeCompare(b.name||b.formula)||a.source.localeCompare(b.source));
    find();
  };
  // Stay in this modal to avoid discarding the current library operation.
  const format=h('div',{class:'scheme-edit library-format',hidden:true,role:'group'});
  let dismissFormat=null;
  const chooseFormat=choice=>new Promise(resolve=>{
    const done=ok=>{
      if(!dismissFormat)return;
      dismissFormat=null;format.hidden=true;format.replaceChildren();resolve(ok);
    };
    dismissFormat=()=>done(false);
    const skip=btn(tr('跳过'),dismissFormat),read=btn(choice.accept,()=>done(true));
    format.setAttribute('aria-label',choice.message);
    format.replaceChildren(h('span',{},choice.message),skip,read);
    format.hidden=false;skip.focus();
  });
  const add=async(files=null)=>{
    if(loading||!alive()||!change.hidden||owner.busy)return;
    stop();loading=true;inspect();error.textContent='';status.textContent=tr('正在读取…');
    for(const b of busy)b.disabled=true;
    try{
      const batch=[],skippedFiles=[],missed=[];
      let skipped=0;
      if(files){
        const accepted=[...files].filter(f=>libraryPattern.test(f.name));
        if(!accepted.length)throw Error(tr('没有找到支持的结构文件。'));
        if(accepted.length>200||accepted.reduce((n,f)=>n+f.size,0)>64*1024*1024)throw Error(tr('文件过大，请分批添加。'));
        for(const [i,file] of accepted.entries()){
          if(!alive())return;
          status.textContent=(i+1)+' / '+accepted.length+' · '+file.name;
          try{
            const part=await catalogFile(file,alive,chooseFormat);batch.push(...part.rows);skipped+=part.skipped;
            if(part.missed?.length&&missed.length<3)
              missed.push(file.name+' #'+part.missed.slice(0,4).join(', ')+(part.missed.length>4?'…':''));
          }catch{skippedFiles.push(file.name);}
          if(batch.length>5000)throw Error(tr('文件过大，请分批添加。'));
        }
      }else{
        const part=await catalog(app.fileName,ui.doc,ids,alive);batch.push(...part.rows);skipped=part.skipped;
      }
      if(!alive())return;
      const n=batch.length?await commit(()=>saveEntries(batch,alive)):0;
      if(!alive())return;
      // Finish reading the new list before announcing success or
      // enabling actions on what could still be the previous selection.
      query.value='';mode.value='text';refreshHint();
      await reload();
      if(!alive())return;
      status.textContent=tr('新增 {0} 条，重复 {1} 条，跳过 {2} 条。',n,batch.length-n,skipped);
      if(missed.length)status.textContent+=' '+missed.join(' / ');
      if(skippedFiles.length)status.textContent+=' '+tr('无法读取 {0} 个文件。',skippedFiles.length)+' '+skippedFiles.slice(0,3).join(' · ');
    }catch(e){status.textContent='';error.textContent=e.message;}
    finally{
      loading=false;
      if(alive()){
        for(const b of busy)b.disabled=false;
        from.disabled=!app.doc.atoms.size;reuse.disabled=!ids;
        save.disabled=structures.disabled=!results.length;
        inspect();
      }
    }
  };
  const from=btn(ids?tr('加入选中结构'):tr('加入画布结构'),()=>add()),files=btn(tr('添加文件…'),()=>pick.click()),
    folders=btn(tr('添加文件夹…'),()=>folder.click());
  const reuse=btn(tr('使用选区'),guard(async()=>{
    const part=await catalog('',ui.doc,ids,alive);
    if(!alive())return;
    if(part.rows.length!==1||part.skipped||part.rows[0].smiles.length>512)throw Error(tr('请选择一个完整、可识别的结构。'));
    if(mode.value==='text')mode.value='pattern';
    query.value=part.rows[0].smiles;refreshHint();find();
  }));
  const search=btn(tr('搜索'),find);
  const copy=btn(tr('复制 SMILES'),guard(async()=>{
    if(picked){await backend.copyText(picked.row.smiles,{systemOnly:true});status.textContent=tr('已复制');}
  }));
  const remove=btn(tr('移除'),guard(async()=>{
    if(!show.value)return;
    if(confirm!==show.value){confirm=show.value;remove.textContent=tr('确认移除');return;}
    await commit(async()=>{await deleteEntry(show.value);if(alive())await reload();});
  }));
  const linked=btn(tr('查找相关反应'),()=>{
    if(!picked||!alive())return;
    const key=picked.row.smiles;
    ui.closeModal();
    showReactionLibrary(ui,h,key);
  });
  const label=h('input',{type:'text',maxlength:MAX_RECORD_NAME,'aria-label':tr('名称')});
  const replace=h('input',{type:'checkbox',disabled:!ids});
  const apply=btn(tr('保存修改'),guard(()=>commit(async()=>{
    if(!picked)return;
    const old=picked.row;
    let sample=null;
    if(replace.checked){
      const part=await catalog(old.source,app.doc,ids,alive);
      if(part.rows.length!==1||part.skipped)throw Error(tr('请选择一个完整、可识别的结构。'));
      sample=part.rows[0];
    }
    if(!alive()||picked?.row!==old)return;
    const key=await updateLibraryEntry(old,label.value,sample);
    if(!alive())return;
    mode.value='text';query.value='';refreshHint();
    await reload();
    if(!alive())return;
    show.value=key;inspect();
  })));
  const change=h('div',{class:'scheme-edit library-change',hidden:true},label,
    h('label',{class:'check'},replace,tr('用选区更新结构')),apply,btn(tr('取消'),()=>inspect()));
  const edit=btn(tr('修改记录'),()=>{
    if(!picked)return;
    for(const b of [...busy,linked,copy,remove,edit])b.disabled=true;
    label.value=picked.row.name;change.hidden=false;replace.checked=false;primary.disabled=true;label.select();
  });
  const structures=btn(tr('导出 SMILES…'),guard(async()=>{
    const text=results.map(({row:r})=>smilesFileLine(r.smiles,r.name)).join('\n');
    await app.queueFileSave({title:tr('导出 SMILES…'),defaultName:'OpenDraw-Library.smi',
      filters:[{DisplayName:'SMILES',Pattern:'*.smi'}],protectOwner:true,data:text+'\n'});
  }));
  const save=btn(tr('导出结果…'),guard(async()=>{
    const data=tabular([[tr('名称'),tr('分子式'),tr('相对分子质量'),'SMILES',tr('相似度')],
      ...results.map(({row:r,score})=>[r.name,r.formula,r.mass.toFixed(4),r.smiles,score?.toFixed(4)||''])]);
    await app.queueFileSave({title:tr('导出结果…'),defaultName:'OpenDraw-Library.tsv',
      filters:[{DisplayName:'TSV',Pattern:'*.tsv'}],protectOwner:true,data:'\uFEFF'+data});
  }));
  const busy=[from,files,folders,mode,query,search,reuse,save,structures,show];
  reuse.disabled=!ids;from.disabled=!app.doc.atoms.size;
  for(const el of [pick,folder])el.addEventListener('change',()=>{if(el.files.length)add([...el.files]);el.value='';});
  show.addEventListener('change',inspect);
  mode.addEventListener('change',()=>{refreshHint();find();});
  query.addEventListener('input',()=>{stop();if(mode.value==='text'||!query.value)find();else paint([]);});
  query.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();find();}});
  const body=h('div',{class:'library-pane'},h('div',{class:'scheme-edit'},from,files,folders,save,structures,pick,folder),
    format,h('div',{class:'scheme-edit'},mode,query,reuse,search),help,summary,
    h('div',{class:'scheme-choices'},show,preview),detail,change,h('div',{class:'scheme-edit'},edit,linked,copy,remove,status),error);
  ui.openModal(tr('本机化合物库'),body,[{label:tr('关闭'),cancel:true},{label:tr('插入结构'),primary:true,run:()=>{
    if(!alive()||!picked||loading||!change.hidden)return false;
    app.history.run(()=>app.pasteFragment(picked.d.toJSON(),ed.viewCenterDoc()));
  }}],{wide:true,onClose:()=>{stop();dismissFormat?.();},draftChanged:()=>!change.hidden&&(label.value!==picked?.row.name||replace.checked)});
  const owner=ui.modal,primary=owner.dlg._primary;
  const close=owner.dlg.querySelector(':scope > .dfoot > button');
  primary.disabled=true;refreshHint();paint([]);
  reload().catch(e=>{if(alive())error.textContent=e.message;});
}
