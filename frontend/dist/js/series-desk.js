import {tr} from './i18n.js';
import {deskIndex,checkSeriesSize} from './series-data.js';
import {deskResults,deskFigures,opticalPlot} from './series-pages.js';
import {newCode,newDesign,designPanel} from './series-editor.js';
import {researchFiles} from './series-figures.js';
import {attachSeries,writeNumbers} from './compound-records.js';
import {codePattern} from './notebook-data.js';
import {seriesGrid} from './series-design.js';
import {buildScene} from './render.js';
import {showNotebook} from './notebook-view.js';
import {revealRefs} from './live-inspector.js';

export function seriesDesk(ui,h){
  const {ed,app}=ui;
  if(ui.modal||ui.editLocked||ed.drag||app.embedLive())return;
  ed.finishEditing(true);
  if(app.history.pending)return;
  const doc=app.doc,initial=ed.selectedAtomIds();
  let data=deskIndex(doc),state=app.documentState();
  if(!data.rows.length&&!data.seeds.size)return ui.toast(tr('请先绘制或导入结构'));
  const changes=new Map(),permanent=new Map();
  const matches=r=>r.atoms.some(a=>initial.has(a));
  const keys=new Set(data.rows.filter(matches).map(r=>r.key));
  const activeSeeds=[...data.seeds.values()].filter(matches);
  let which=activeSeeds.length===1&&!keys.size?activeSeeds[0].key:keys.size?'sel':
    data.seeds.size===1&&data.rows.every(r=>r.seed)?data.seeds.keys().next().value:'all';
  let scope=[],seed,tab='overview',chosen=new Set(),worker,timer,deadline,job=0,busy=false;
  const msg=h('div',{class:'desk-warning',role:'status'});
  const announce=s=>{msg.textContent=s||'';};
  const tools=h('div',{class:'desk-tools'}),tabs=h('div',{class:'desk-tabs',role:'group'});
  const view=h('div',{class:'desk-content'}),detail=h('div',{class:'desk-tools desk-detail'});
  const body=h('div',{class:'series-desk'},tools,tabs,detail,msg,view);
  let traces=false;
  let columns=3;
  const current=()=>ui.modal===owner&&app.documentCurrent(state);
  const selected=()=>scope.filter(r=>chosen.has(r.key)&&!r.stale);
  const guard=()=>{if(!current())throw Error(tr('文档已变化，请重新打开'));};
  const button=(label,click,c='btn small')=>h('button',{type:'button',class:c,onclick:click},label);
  const select=(label,values,key,change)=>h('select',{'aria-label':label,onchange:e=>change(e.target.value)},
    values.map(([v,k])=>h('option',{value:v,selected:String(key)===String(v)},k)));
  const done=ui.openModal(tr('系列工作台'),body,[{label:tr('关闭'),cancel:true}],{wide:true,dismiss:false,
    draftChanged:()=>[...changes.values()].some(s=>s.changed)});
  const owner=ui.modal;
  owner.dlg.classList.add('desk-window');
  done.finally(()=>cancel(true));
  const foot=owner.dlg.querySelector('.dfoot');
  const action=button('',save,'btn primary desk-export'),count=h('span',{class:'desk-count'});
  foot.insertBefore(count,foot.lastElementChild);foot.append(action);
  function cancel(kill=false){
    job++;clearTimeout(timer);clearTimeout(deadline);
    if(worker){worker.onmessage=null;worker.onerror=null;worker.onmessageerror=null;}
    if(kill||busy){worker?.terminate();worker=null;}
    busy=false;
  }
  function request(arg,fn,delay=0){
    cancel();
    const id=job;
    function finish(response){
      if(job!==id||ui.modal!==owner)return;
      clearTimeout(deadline);
      busy=false;
      if(!current()){announce(tr('文档已变化，请重新打开'));action.disabled=true;return;}
      try{fn(response);}catch(e){announce(e.message);}
    }
    function failure(){
      worker?.terminate();worker=null;
      finish({error:'计算失败，请重试。'});
    }
    timer=setTimeout(()=>{
      try{
        worker??=new Worker(new URL('./series-worker.js',import.meta.url));
        worker.onmessage=e=>{if(e.data.id===id)finish(e.data);};
        worker.onerror=e=>{e.preventDefault();failure();};
        worker.onmessageerror=failure;
        deadline=setTimeout(failure,45000);
        busy=true;
        worker.postMessage({...arg,id});
      }catch{failure();}
    },delay);
  }
  function refresh(changed){
    state=app.documentState();
    data=deskIndex(doc);
    if(changed)permanent.clear();
    for(const r of data.rows)if(permanent.has(r.key))Object.assign(r,permanent.get(r.key));
    ed.requestRender();ui.refresh();
  }
  function choose(rows,on){
    for(const r of rows)if(!r.stale)on?chosen.add(r.key):chosen.delete(r.key);
    traces=false;
    display();
  }
  function inspect(row){
    if(!current())return;
    if([...changes.values()].some(v=>v.changed)){announce(tr('请先处理未插入的结构。'));return;}
    ui.closeModal();
    revealRefs(ui,row.atoms.map(id=>'a'+id));
    showNotebook(ui,h);
  }
  function rename(row,body){
    if(row.stale||row.record?.locked||!current())return;
    const input=h('input',{class:'desk-rename',type:'text',value:row.code,maxlength:32,'aria-label':tr('修改编号')});
    const apply=()=>{
      try{
        guard();
        const code=input.value.trim();
        if(!codePattern.test(code)||doc.notebook.some(r=>r!==row.record&&r.code===code)||
          data.rows.some(r=>r!==row&&r.code===code))throw Error(tr('化合物编号无效或重复。'));
        if(!row.record||row.code!==code){
          app.history.run(()=>writeNumbers(doc,[{row,code,locked:false}],false));
          refresh(false);buildScope(false);
        }
        display();
      }catch(e){announce(e.message);input.focus();}
    };
    const confirm=button(tr('应用'),apply);
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'||e.key==='Escape'){
        e.stopPropagation();e.preventDefault();
        if(e.key==='Enter')apply();else display();
      }
    };
    body.replaceChildren(input,confirm);input.select();
  }
  function addProducts(products){
    try{
      guard();
      if(products.some(p=>doc.notebook.some(r=>r.code===p.code)))throw Error(tr('化合物编号无效或重复。'));
      const {assembled}=seriesGrid(products,Math.min(columns,products.length));
      const area=buildScene(doc).bbox,box=buildScene(assembled).bbox;
      const point={x:(area.x1+area.x2)/2,y:area.y2+(box.y2-box.y1)/2+3*doc.style.bondLength};
      const old=seed.key;
      app.history.run(()=>{
        // Keep new rows below the existing table even if this places them
        // beyond the current viewport. The editor reveals the inserted area.
        const offset={x:point.x-(box.x1+box.x2)/2,y:point.y-(box.y1+box.y2)/2};
        const inserted=app.pasteFragment(assembled.toJSON(),point,offset);
        attachSeries(doc,products,inserted);
      });
      changes.delete(old);
      refresh(true);
      which=old;tab='overview';buildScope(true);display();
    }catch(e){announce(e.message);}
  }
  function copyDraft(row){
    if(!row.seed)return;
    const k=row.seed.key;
    const draft=changes.get(k);
    const rows=draft?.changed?draft.rows:[];
    if(rows.length>=64){announce(tr('请输入 1–64 行，每行依次填写编号和各取代基。'));return;}
    const code=newCode(row.code.replace(/\d+$/,'').slice(0,20),doc,rows);
    rows.push([code,...row.design.groups.map(g=>g[1])]);
    changes.set(k,{rows,changed:true});which=k;buildScope(true);switchTab('design');
  }
  function switchTab(name){
    cancel();tab=name;display();
  }
  function buildScope(reset){
    seed=data.seeds.get(which);
    scope=data.rows.filter(r=>which==='all'||(which==='sel'?keys.has(r.key):r.seed?.key===which));
    if(seed){
      const sequence=new Map(doc.notebook.map((n,i)=>[n,i]));
      scope.sort((a,b)=>sequence.get(a.rec)-sequence.get(b.rec));
    }
    if(reset){
      chosen=new Set(scope.filter(r=>!r.stale).map(r=>r.key));
      traces=false;
      if(!scope.length&&seed)tab='design';
      if(tab==='design'&&!seed)tab='overview';
    }
  }
  function header(){
    const values=[];
    if(data.rows.length)values.push(['all',tr('整个画布')]);
    if(keys.size)values.push(['sel',tr('选中结构')]);
    for(const [i,s] of [...data.seeds.values()].entries())values.push([s.key,tr('母核 {0}',i+1)+'   '+s.columns.join(', ')]);
    tools.replaceChildren(select(tr('范围'),values,which,v=>{which=v;cancel();buildScope(true);display();}));
    const list=[['overview',tr('概览')],['names',tr('双语名称')],['properties',tr('分子性质')],['ions','HRMS'],
      ['photo',tr('光物理')],['levels',tr('计算化学')],['figures',tr('组图')]];
    if(seed){
      const edit=button(tr('编辑 R 基'),()=>switchTab('design'),tab==='design'?'btn primary small':'btn small');
      edit.dataset.tab='design';edit.setAttribute('aria-pressed',String(tab==='design'));tools.append(edit);
    }
    tabs.replaceChildren(...list.map(([key,label])=>{
      const el=button(label,()=>switchTab(key),'desk-tab');
      el.dataset.tab=key;el.setAttribute('aria-pressed',String(key===tab));
      el.disabled=!scope.length;
      return el;
    }));
    if(tab==='figures'||tab==='design'){
      tools.append(h('label',{},tr('列数'),select(tr('列数'),[1,2,3,4,5,6].map(n=>[n,n]),columns,n=>{
        columns=Number(n);if(tab==='figures')display();
      })));
    }
    const sel=selected();
    detail.replaceChildren();
    if(tab==='photo'&&sel.some(r=>r.rec?.spectra?.length)){
      detail.append(h('label',{},h('input',{type:'checkbox',checked:traces,'data-setting':'traces',
        onchange:e=>{traces=e.target.checked;}}),tr('附光谱数据')));
    }
    count.textContent=tab==='design'?'':tr('已选 {0} 个结构',sel.length);
    action.hidden=tab==='design';action.disabled=true;
    action.textContent=tr('导出组图与表格…');
  }
  function display(){
    try{
      guard();
      announce('');header();
      const sel=selected();
      const ctx={h,doc,rows:scope,active:r=>chosen.has(r.key),choose,rename,inspect,tab,copyDraft,switchTab,
        selected:sel,columns};
      if(tab==='design'){
        if(!changes.has(which))changes.set(which,newDesign(seed,doc));
        view.replaceChildren(designPanel(h,doc,seed,changes.get(which),request,addProducts,announce));
        return;
      }
      checkSeriesSize(scope);
      const missing=scope.filter(r=>!permanent.has(r.key));
      if(missing.length){
        view.replaceChildren(h('span',{class:'hint'},tr('计算中…')));
        const file=doc.extract({atoms:missing.flatMap(r=>r.atoms),texts:[],arrows:[],graphics:[]});
        request({file,keys:missing.map(r=>r.key)},res=>{
          if(res.error){view.replaceChildren();announce(tr(res.error));return;}
          missing.forEach((r,i)=>{permanent.set(r.key,res.result[i]);Object.assign(r,res.result[i]);});display();
        });
        return;
      }
      if(tab==='figures'&&!sel.length){
        view.replaceChildren(h('p',{class:'hint'},tr('请先选择结构。')));return;
      }
      view.replaceChildren(tab==='figures'?deskFigures(ctx):deskResults(ctx));
      action.disabled=!sel.length;
    }catch(e){view.replaceChildren();announce(e.message);action.disabled=true;}
  }
  async function save(){
    if(!current()||owner.busy||action.disabled)return;
    const sel=selected();
    owner.busy=true;body.inert=true;action.disabled=true;announce('');
    const caption=count.textContent;
    try{
      const chart=tab==='photo'?opticalPlot(sel):null;
      const data=await researchFiles(doc,sel,{columns,measurements:true,chart:chart?.outerHTML,photo:tab==='photo',levels:tab==='levels',traces:tab==='photo'&&traces},
        current,(i,n)=>{count.textContent=i+' / '+n;});
      guard();
      const path=await app.queueFileSave({title:tr('导出 ZIP'),data,defaultName:'OpenDraw-Series.zip',
        filters:[{DisplayName:'ZIP',Pattern:'*.zip'}],protectOwner:true});
      if(path&&current())ui.toast(tr('已导出')+' ZIP');
    }catch(e){announce(e.message);}
    finally{owner.busy=false;body.inert=false;action.disabled=!current();count.textContent=caption;}
  }
  buildScope(true);display();return done;
}
