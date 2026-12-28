import { tr } from './i18n.js';
import { goApp } from './native-problems.js';
import { newSessionId } from './recovery.js';
import { canvasStructures } from './structure-order.js';
import { chemicalIndex } from './series-compare.js';
import { conformerError,checkedModel,readCoordinateFile,writeCoordinates,hasNuclides } from './conformer-data.js';
import { createViewer } from './conformer-scene.js';

export function showConformers(ui,h){
  const {app,ed}=ui,host=goApp();
  if(ui.modal||ui.editLocked||ed.drag)return;
  app.commitInput();
  const state=app.documentState(),ids=ed.selectedAtomIds();
  const groups=canvasStructures(ui.doc,ids.size?ids:null);
  const target=groups.length===1?chemicalIndex(ui.doc,groups[0]):null;
  const supported=target&&!target.smiles.includes('.')&&groups[0].atoms.length<=160;
  const alive=()=>ui.modal===owner&&app.documentCurrent(state);
  const count=h('select',{'aria-label':tr('最多生成')},...[1,3,6].map(n=>h('option',{value:n},tr('{0} 个构象',n))));
  count.value='3';
  const style=h('select',{'aria-label':tr('显示方式')},...[
    ['sticks',tr('球棍')],['wire',tr('细棒')],['space',tr('空间填充')]].map(([value,s])=>h('option',{value},s)));
  const hyd=h('input',{type:'checkbox',checked:true});
  const which=h('select',{'aria-label':tr('构象'),class:'conformer-which',disabled:true});
  const file=h('input',{type:'file',hidden:true,accept:'.mol,.sdf,.sd,.mdl'});
  const status=h('div',{class:'note conformer-state',role:'status'}),err=h('div',{class:'warntext',role:'alert'});
  const desc=h('div',{class:'note conformer-info'}),measure=h('div',{class:'note conformer-measure'});
  const canvas=h('canvas',{tabindex:0,'aria-label':tr('三维结构，方向键旋转，加减键缩放，Home 复位')});
  const button=(name,fn)=>h('button',{class:'btn small',type:'button',onclick:fn},name);
  let available=false,busy=false,token='',models=[],current=null,at=0;
  function controls(){
    count.disabled=busy||!available||!supported;
    generate.disabled=count.disabled;load.disabled=busy;
    cancel.hidden=!busy||!token;
    body.classList.toggle('has-model',!!current);
    for(const el of [which,hyd,style,reset])el.disabled=busy||!current;
    sdf.disabled=busy||!current||current.imported||!!current.unassigned;
    xyz.disabled=busy||!current||!!current.unassigned||hasNuclides(current);
    xyz.title=hasNuclides(current)?tr('XYZ 无法保留同位素标记。'):'';
  }
  function select(){
    const choice=Math.max(0,which.selectedIndex);
    current=models[0]?.imported?models[choice]:models[0];
    at=current?.imported?0:choice;
    if(!current)return;
    viewer.set(current,at);
    viewer.configure(hyd.checked,style.value);
    const list=current.conformers,c=list[at];
    // An unspecified double bond or tetrahedral site can produce distinct
    // stereoisomers in one run. Do not present their force-field difference
    // as a conformer energy, even when the first candidate is selected.
    const title=current.imported?tr('文件中的三维坐标')+' · '+(current.name||'MOL'):
      'RDKit '+current.engine+' · ETKDGv3 / '+current.method+' · '+
      (current.unassigned?tr('候选'):'ΔE '+(c.energy-list[0].energy).toFixed(2)+' kcal/mol');
    status.textContent=title;
    const notes=[];
    if(current.unassigned){
      if(!current.imported&&list.length>1)notes.push(tr('有 {0} 处构型未指定，无法导出。',current.unassigned),
        tr('候选可能对应不同立体异构体，不显示相对构象能。'));
      else notes.push(tr('有 {0} 处构型未指定。这里只显示一种可能性，不能据此确定构型或导出。',current.unassigned));
    }
    if(current.missingHs)notes.push(tr('有 {0} 个氢原子缺少坐标。计算前请补全氢原子坐标。',current.missingHs));
    desc.textContent=notes.length?notes.join(' '):current.imported?tr('查看原始坐标，不改变画布。'):
      tr('ΔE 相对于本次最低能量构象。力场结果仅用于比较本次生成的构象。');
    if(hasNuclides(current))desc.textContent+=' '+tr('XYZ 无法保留同位素标记。');
    desc.classList.toggle('warntext',!!(current.unassigned||current.missingHs||hasNuclides(current)));
    controls();
  }
  function setModels(data){
    models=data;
    const list=data[0].imported?data:data[0].conformers;
    const candidates=!data[0].imported&&data[0].unassigned>0;
    which.setAttribute('aria-label',candidates?tr('候选'):tr('构象'));
    which.replaceChildren(...list.map((item,i)=>h('option',{value:i},(i+1)+' / '+list.length+
      (candidates||item.unassigned?' · '+tr('候选'):'')+(item.name?' · '+item.name:''))));
    which.selectedIndex=0;select();
  }
  async function work(operation){
    if(!alive()||busy)return;
    busy=true;controls();err.textContent='';status.textContent=tr('正在读取…');
    try{
      const results=await operation();
      if(alive())setModels(results);
    }catch(e){
      if(alive()){if(current)select();else status.textContent='';err.textContent=e.message;}
    }finally{busy=false;token='';if(alive())controls();}
  }
  async function save(ext){
    if(!current||busy||!alive())return;
    try{
      const data=writeCoordinates(current,at,ext);
      const result=await app.queueFileSave({title:tr('导出三维坐标'),defaultName:'OpenDraw-3D-'+(which.selectedIndex+1)+'.'+ext,
        filters:[{DisplayName:ext.toUpperCase(),Pattern:'*.'+ext}],data,protectOwner:true});
      if(result&&alive())ui.toast(tr('已导出')+' '+ext.toUpperCase(),'ok',null,3000,{modal:owner});
    }catch(e){err.textContent=e.message;}
  }
  function stop(){if(token&&host?.CancelConformers)host.CancelConformers(token).catch(()=>{});}
  const generate=button(tr('生成构象'),()=>work(async()=>{
    if(!supported||!available)throw Error(conformerError('scope'));
    token=newSessionId();controls();status.textContent=tr('正在本机生成并优化构象…');
    const data=JSON.parse(await host.GenerateConformers(token,target.smiles,Number(count.value)));
    return [checkedModel(data,target.smiles)];
  }));
  const load=button(tr('打开三维文件…'),()=>file.click()),cancel=button(tr('取消计算'),stop);
  const reset=button(tr('复位'),()=>viewer.reset());
  const sdf=button(tr('导出 SDF…'),()=>save('sdf')),xyz=button(tr('导出 XYZ…'),()=>save('xyz'));
  file.addEventListener('change',()=>{
    const f=file.files[0];file.value='';
    if(f)work(async()=>{
      if(f.size>6*1024*1024)throw Error(tr('文件过大，请分批添加。'));
      return readCoordinateFile(await f.text());
    });
  });
  const body=h('div',{class:'conformer-pane'},h('div',{class:'scheme-edit'},count,generate,cancel,load,file),
    status,h('div',{class:'conformer-stage'},canvas),measure,
    h('div',{class:'scheme-edit'},which,style,h('label',{class:'check'},hyd,tr('显示氢原子')),reset,sdf,xyz),desc,err);
  const viewer=createViewer(canvas,measure);
  ui.openModal(tr('三维构象'),body,[{label:tr('关闭')}],{wide:true,onClose:()=>{stop();viewer.dispose();}});
  const owner=ui.modal;
  which.addEventListener('change',select);
  for(const el of [hyd,style])el.addEventListener('change',()=>viewer.configure(hyd.checked,style.value));
  controls();
  Promise.resolve(host?.HasConformerRuntime?.()).catch(()=>false).then(present=>{
    if(!alive())return;
    available=!!present;
    if(!current&&!busy)status.textContent=!available?conformerError('runtime'):!supported?conformerError('scope'):
      tr('生成所选分子的三维构象，或打开含三维坐标的 MOL、SDF 文件。');
    controls();
  });
}
