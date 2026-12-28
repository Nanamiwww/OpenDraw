import {tr} from './i18n.js';
import {backend} from './backend.js';

// This state belongs to the open search window only. Never attach a search
// template, SD field or source filename to the selected compound.
export function queryTools({app,h,info,button,input,mode,current,session,message,run,reset,hasRows}){
  const panel=h('div',{class:'lab-query-files'}),pick=h('select',{class:'lab-query-entries',hidden:true,'aria-label':tr('查询记录')});
  const load=button(tr('导入查询…'),()=>openQuery(),'linkbtn','MOL / SDF');
  const save=button(tr('导出查询…'),()=>saveQuery(),'linkbtn','V3000 MOL / SDF');
  panel.append(pick,load,save);info.append(panel);
  let stopWorker=null,busy=false,closed=false;
  const active=()=>!closed&&current()&&panel.isConnected;
  const setEditor=flag=>{
    busy=flag;
    load.disabled=save.disabled=pick.disabled=flag;
    save.disabled=flag||mode.value!=='SMARTS'||!input.value.trim();
    const root=panel.closest('.lab');
    if(root)root.inert=flag;
  };
  function convert(data){
    return new Promise((resolve,reject)=>{
      const worker=new Worker(new URL('./mdl-query-worker.js',import.meta.url));
      const settle=value=>{
        worker.terminate();clearTimeout(timeout);stopWorker=null;
        if(value)resolve(value);else reject(new Error());
      };
      const timeout=setTimeout(()=>settle(),20000);
      stopWorker=()=>settle();
      worker.onmessage=e=>settle(e.data?.value);
      worker.onerror=e=>{e.preventDefault();settle();};
      worker.onmessageerror=()=>settle();
      worker.postMessage(data);
    });
  }
  function storeEdit(){
    if(session.queries&&session.queryIndex>=0&&mode.value==='SMARTS')session.queries[session.queryIndex]=input.value.trim();
  }
  function select(index){
    session.queryIndex=index;mode.value='SMARTS';input.value=session.queries[index];
    reset();setEditor(false);
    if(hasRows)run();
    else message(tr('请先绘制或导入结构'));
  }
  function choices(){
    const n=session.queries?.length||0;
    const scratch=session.queryIndex===-1&&n>0;
    pick.hidden=n<2&&!scratch;
    pick.replaceChildren(...(scratch?[h('option',{value:'-1'},tr('临时查询'))]:[]),
      ...(session.queries||[]).map((_,i)=>h('option',{value:i},(i+1)+' / '+n)));
    pick.value=String(session.queryIndex);
    save.textContent=n>1&&!scratch?tr('导出全部查询…'):tr('导出查询…');
  }
  pick.onchange=()=>{if(!input.disabled&&!busy&&active()){storeEdit();select(+pick.value);choices();}else pick.value=String(session.queryIndex);};
  async function openQuery(source){
    if(input.disabled||busy||!active())return;
    setEditor(true);
    try{
      const file=source||await backend.openFile([{DisplayName:'MOL / SDF',Pattern:'*.mol;*.mdl;*.sdf;*.sd'}]);
      if(!file||!active())return;
      message(tr('正在读取…'));
      if(!file.Text||file.Text.length>2097152)throw Error();
      const queries=await convert({read:true,text:file.Text});
      if(!active())return;
      session.queries=queries;session.queryIndex=0;choices();select(0);
    }catch{if(active())message(tr('无法完整读取查询条件。请检查 MOL 或 SDF 文件。'),true);}
    finally{if(busy&&!closed)setEditor(false);}
  }
  async function saveQuery(){
    if(!active()||busy||input.disabled||mode.value!=='SMARTS')return;
    storeEdit();setEditor(true);
    try{
      const queries=session.queries&&session.queryIndex>=0?session.queries:[input.value.trim()];
      const ext=queries.length>1?'sdf':'mol';
      const data=await convert({queries});
      if(!active())return;
      const file=await app.queueFileSave({title:tr('导出查询…'),defaultName:'query.'+ext,
        filters:[{DisplayName:'V3000 '+ext.toUpperCase(),Pattern:'*.'+ext}],data});
      if(file&&active())message(tr('已导出 {0} 条查询',queries.length));
    }catch(e){if(active())message(e.message||tr('V3000 无法完整保留此查询式。'),true);}
    finally{if(!closed)setEditor(false);}
  }
  input.addEventListener('input',()=>{storeEdit();if(!busy)setEditor(false);});
  mode.addEventListener('change',()=>{
    if(busy)return;
    if(session.queries&&session.queryIndex>=0){
      session.queryIndex=-1;choices();
    }
    setEditor(false);
  });
  choices();setEditor(false);
  const source=session.querySource;
  if(source){delete session.querySource;queueMicrotask(()=>openQuery(source));}
  return {example(value){
    if(session.queries){
      storeEdit();session.queryIndex=-1;choices();
    }
    mode.value='SMARTS';input.value=value;reset();run();
  },sync(){
    if(!busy)save.disabled=input.disabled||mode.value!=='SMARTS'||!input.value.trim();
    load.disabled=pick.disabled=busy||input.disabled;
  },close(){closed=true;stopWorker?.();if(busy&&current())setEditor(false);}};
}
