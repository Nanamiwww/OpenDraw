import {tr} from './i18n.js';
import {goApp} from './native-problems.js';
import {newSessionId} from './recovery.js';
import {chemicalIndex} from './series-compare.js';
import {checkedModel,conformerError} from './conformer-data.js';
import {matchGeometry} from './nmr-spatial.js';
import {decimals} from './display-precision.js';

export function localGeometry(doc){
  let work=null;
  function cancel(){
    if(!work)return;
    const {host,id}=work;work=null;
    if(host?.CancelConformers)host.CancelConformers(id).catch(()=>{});
  }
  async function compute(g,row){
    const host=goApp();
    if(!host?.GenerateConformers)throw Error(conformerError('runtime'));
    const input=chemicalIndex(doc,row);
    if(!input||input.uncertain||input.smiles.includes('.')||g.nodes.some(a=>a.iso)||
       g.nodes.filter(a=>a.z!==1).length>48)
      throw Error(tr('请选择最多含 48 个非氢原子、构型明确且未标记同位素的单一分子。'));
    const id=newSessionId();
    work={host,id};
    try{
      const payload=JSON.parse(await host.GenerateConformers(id,input.smiles,3));
      const model=checkedModel(payload,input.smiles);
      const map=matchGeometry(g,model);
      if(!map)throw Error(conformerError('stereo'));
      return map;
    }finally{if(work?.id===id)work=null;}
  }
  return {compute,cancel};
}

export function estimateDetail(h,a,k,coincidences){
  const d=k==='1H'?2:1,fmt=x=>decimals(x,d);
  const pane=h('div',{class:'sp-env'});
  const metric=(name,value)=>h('div',{class:'sp-quantities'},h('span',{},name),h('b',{},value));
  if(a.spinClass)pane.append(metric(tr('自旋体系'),a.spinClass));
  if(coincidences.length){
    const count=new Set(coincidences.flatMap(r=>r.indices)).size;
    pane.append(metric(tr('峰重叠'),tr('{0} 个位点',count)));
  }
  if(a.profile&&Number.isFinite(a.delta)){
    const [n,low,median,high]=a.profile;
    const text=tr('参考环境');
    const stats=metric(tr('通用模型 90% 区间'),fmt(a.unsolvated)+' ± '+fmt(a.radius)+' ppm');
    stats.title=tr('按骨架留出的校准位点，未计入溶剂和氢对分离误差。');
    pane.append(h('details',{class:'sp-env-details'},h('summary',{},text),
      h('div',{class:'sp-env-data'},stats,
        metric(a.near?tr('相近局部环境'):tr('同类位点'),tr('{0} 个结构',n)),
        metric(tr('中位数'),fmt(median)+' ppm'),
        metric('P10 – P90',fmt(low)+' – '+fmt(high)+' ppm'),
        a.part?metric('Δδ (a, b)',fmt(a.gap)+' ppm'):null,
        a.conformers?metric('δ (2D)',fmt(a.topological)+' ppm'):null,
        a.conformers?.map((v,i)=>metric('#'+(i+1)+'   '+decimals(100*a.weights[i],1)+'%',fmt(v)+' ppm'))||[])));
  }
  return pane;
}

export function assignmentField({h,item,store,write,live,changed,message,drafts}){
  const name=tr('峰归属'),slot=store.slot(item);
  const input=h('input',{type:'text',placeholder:name,'aria-label':name,spellcheck:'false',maxlength:64,
    value:drafts.get(slot)??store.label(item),autocomplete:'off'});
  const save=h('button',{class:'btn small',type:'button',disabled:true},tr('保存'));
  const refresh=()=>{save.disabled=input.value.trim()===store.label(item);};
  input.oninput=()=>{
    refresh();
    if(save.disabled)drafts.delete(slot);else drafts.set(slot,input.value);
  };
  refresh();
  function commit(){
    if(save.disabled||!live())return;
    try{
      const book=store.update(item,input.value);
      if(!book||!write(book))throw Error(tr('文档已变化，请重新打开'));
      drafts.delete(slot);save.disabled=true;changed();
    }catch(e){message(e.message,true);}
  }
  save.onclick=commit;
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){e.stopPropagation();e.preventDefault();commit();}
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();drafts.delete(slot);input.value=store.label(item);refresh();input.blur();}
  };
  return h('div',{class:'sp-annotation'},input,save);
}
