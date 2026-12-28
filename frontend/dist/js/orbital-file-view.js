import {numberValue,syncNumber} from './numeric-field.js';
import {tr} from './locale-core.js';
import {orbitalError} from './orbital-data.js';
import {createViewer} from './conformer-scene.js';
import {drawLobes} from './orbital-render.js';
import {figure,gridDescription} from './orbital-present.js';

const message=s=>s==='units'?tr('请明确指定坐标单位。'):s==='basis'?tr('无法核实基组排列或轨道归一化。'):orbitalError(s);
export async function createFieldReader(h,file,{alive,saveOutput,error,close}){
  const cube=/\.(cube|cub)$/i.test(file.name);
  if(file.size>(cube?48:32)*1024*1024)throw Error(tr('文件过大，请分批添加。'));
  const bytes=await file.arrayBuffer();
  if(!alive())throw Error('cancel');
  const worker=new Worker(new URL('./orbital-file-worker.js',import.meta.url),{type:'module'});
  let seq=0,disposed=false,reject=null,timer=null,meta=null,pending=false;
  const option=(value,text)=>h('option',{value},text);
  const select=(label,items)=>h('select',{'aria-label':label},items);
  const btn=(text,onclick)=>h('button',{type:'button',class:'btn small',onclick},text);
  const optionMenu=select(tr('数据集'),[]);
  const meaning=select(tr('数据类型'),[
    option('raw',tr('未指定标量')),option('psi','ψ · MO'),option('valence','ρ · '+tr('电子密度')),
    option('spin','ρα − ρβ · '+tr('自旋密度')),option('esp','V · ESP'),
    option('hole','NTO · '+tr('空穴')),option('particle','NTO · '+tr('电子'))]);
  const unit=select(tr('坐标单位'),[option('auto','CUBE · bohr'),option('bohr','bohr'),option('angstrom','Å')]);
  const level=h('input',{class:'mo-level',type:'number',min:'0.0000000001',step:'any',value:'.03','aria-label':tr('等值面')});
  const opacity=select(tr('不透明度'),['85','100','70','50','30'].map(v=>option(v,v+'%')));
  const palette=select(tr('相位配色'),[option('default',tr('蓝 / 橙')),option('red',tr('红 / 蓝')),option('violet',tr('紫 / 绿'))]);
  const canvas=h('canvas',{tabindex:'0','aria-label':tr('三维结构，方向键旋转，加减键缩放，Home 复位')});
  const layer={meshes:null,opacity:.85,draw:drawLobes};
  const viewer=createViewer(canvas,null,layer);
  const details=h('div',{class:'note'}),status=h('div',{class:'note',role:'status'}),warning=h('div',{class:'warntext',role:'alert'});
  const title=h('strong',{},cube?'CUBE':'Molden'),png=btn('PNG…',()=>save(false)),asCube=btn('CUBE…',()=>save(true));
  const reset=btn(tr('复位'),()=>viewer.reset()),dismiss=btn(tr('返回结构'),()=>close?.());
  const includeCaption=h('input',{type:'checkbox'}),types=new Map();
  const node=h('div',{class:'mo-import'},
    h('div',{class:'mo-controls'},title,optionMenu,unit,meaning,h('span',{class:'mo-space'}),dismiss),
    h('div',{class:'mo-panel'},canvas),
    h('div',{class:'mo-controls'},h('label',{},tr('等值面'),level),opacity,palette,reset,h('span',{class:'mo-space'}),
      h('label',{},includeCaption,tr('图注')),asCube,png),
    status,details,warning,h('div',{class:'note'},tr('只读预览。连线根据距离估算，不写入原结构或计算档案。')),
    cube?h('div',{class:'note'},tr('标量含义由原文件提供方确认。选择数据类型只改变标注。')):null);
  unit.hidden=meaning.hidden=!cube;asCube.hidden=cube;
  function controls(){
    optionMenu.disabled=level.disabled=pending||!meta;
    unit.disabled=pending;
    meaning.disabled=includeCaption.disabled=pending||!meta;
    png.disabled=asCube.disabled=pending||!layer.meshes;
  }
  function request(payload,transfer=[]){
    if(disposed)return Promise.reject(Error('cancel'));
    const id=++seq;
    clearTimeout(timer);reject?.(Error('cancel'));
    return new Promise((ok,fail)=>{
      reject=fail;
      const finish=()=>{clearTimeout(timer);reject=null;};
      timer=setTimeout(()=>{if(id===seq){finish();worker.terminate();fail(Error(orbitalError('timeout')));}},45000);
      worker.onmessage=({data})=>{
        if(data.id!==id||id!==seq)return;
        finish();if(data.error)fail(Error(message(data.error)));else ok(data);
      };
      worker.onerror=e=>{e.preventDefault();finish();fail(Error(orbitalError('field')));};
      worker.postMessage({id,...payload},transfer);
    });
  }
  const index=()=>Number(optionMenu.value);
  const caption=()=>optionMenu.selectedOptions[0]?.textContent||'';
  const designation=()=>meaning.value==='raw'?tr('未指定标量'):tr('手动标注为 {0}',meaning.selectedOptions[0].textContent);
  const figureNote=()=>[
    cube?'CUBE':'Molden',cube?designation():'',tr('等值面')+' '+numberValue(level),
    cube?tr('坐标单位')+' '+(unit.value==='angstrom'?'Å':'bohr'):''].filter(Boolean).join('   ·   ');
  function cubeStatus(){
    if(cube&&meta&&layer.meshes)status.textContent='max |f| = '+meta.maxima[index()].toPrecision(6)+'   ·   '+caption()+'   ·   '+designation();
  }
  function metadata(){
    if(!meta)return;
    if(cube){
      const n=meta.n.join(' × '),vec=meta.vectors.map(p=>p.map(x=>Number(x.toPrecision(6))).join(', ')).join(' · ');
      details.textContent=n+'   ·   '+tr('原点')+' ('+meta.origin.map(x=>x.toFixed(5)).join(', ')+') bohr   ·   '+tr('网格轴')+' ('+vec+') bohr';
    }else details.textContent=[meta.hasD?(meta.spherical?'5D':'6D'):'s / p',meta.both?'α / β':tr('单组轨道'),
      meta.pseudo?tr('含赝势信息'):'',meta.ambiguousEnergy?tr('无法确定 Ene 是否为轨道能量。仅显示原始值。'):''].filter(Boolean).join('   ·   ');
  }
  function recommend(){
    const max=meta.maxima?.[index()]??1;
    level.value=String(Math.min(.03,Number((max*.28).toPrecision(4)))||.03);syncNumber(level);
  }
  async function draw(){
    if(!meta||disposed)return;
    pending=true;layer.meshes=null;viewer.redraw();controls();warning.textContent='';status.textContent='';
    try{
      const value=numberValue(level);
      if(!Number.isFinite(value)||value<1e-10)throw Error(orbitalError('surface'));
      const {pair,stats}=await request({index:index(),level:value});
      if(disposed||!alive())return;
      layer.meshes=pair;viewer.redraw();
      if(cube)cubeStatus();else status.textContent=gridDescription(stats,value);
      if(stats.boundary>=value)warning.textContent=tr('等值面触及网格边界');
    }catch(e){if(!disposed&&e.message!=='cancel')warning.textContent=e.message;}
    finally{pending=false;controls();}
  }
  async function load(first){
    const selected=first?0:index();
    pending=true;meta=null;layer.meshes=null;viewer.set(null);optionMenu.replaceChildren();
    status.textContent='';details.textContent='';warning.textContent='';controls();
    try{
      const out=await request(first?{bytes,cube,unit:unit.value}:{reload:true,cube,unit:unit.value},first?[bytes]:[]);
      if(disposed||!alive())return;
      meta=out.meta;
      viewer.set(meta.model);viewer.configure(true,'sticks');
      if(cube){
        optionMenu.replaceChildren(...meta.ids.map((id,i)=>option(i,tr('数据集')+' '+id)));
        optionMenu.selectedIndex=meta.ids[selected]!=null?selected:0;
        meaning.value=types.get(index())||'raw';
        recommend();
      }else{
        optionMenu.replaceChildren(...meta.entries.map(({energy,occupation,spin,ordinal,eneRaw},i)=>{
          const datum=energy===null?'Ene = '+eneRaw:energy.toFixed(4)+' eV';
          return option(i,(meta.both?spin+' ':'')+'MO '+ordinal+'   ·   '+datum+'   ·   n = '+occupation);
        }));
        const occupied=meta.entries.findLastIndex(e=>e.spin==='α'&&e.occupation>.00001);
        optionMenu.selectedIndex=Math.max(0,occupied);
      }
      metadata();await draw();
    }catch(e){if(!disposed&&e.message!=='cancel')warning.textContent=e.message;}
    finally{pending=false;controls();}
  }
  async function save(toCube){
    if(pending||!layer.meshes||disposed||!alive())return;
    pending=true;controls();
    try{
      const data=toCube?(await request({index:index(),level:numberValue(level),exportCube:true,fine:true})).bytes:
        await figure([{viewer,caption}],{},String(numberValue(level)),{single:0,transparent:true,width:2048,caption:includeCaption.checked,title:figureNote()});
      const entry=meta.entries?.[index()];
      const name=cube?'Field-'+meta.ids[index()]:'MO-'+(meta.both?(entry.spin==='α'?'alpha-':'beta-'):'')+entry.ordinal;
      if(alive()&&!disposed)await saveOutput(toCube?'cube':'png',name,data);
    }catch(e){if(!disposed)error(e);}finally{pending=false;controls();}
  }
  palette.onchange=()=>{layer.palette=palette.value;viewer.redraw();};
  opacity.onchange=()=>{layer.opacity=Number(opacity.value)/100;viewer.redraw();};
  level.onchange=draw;
  meaning.onchange=()=>{types.set(index(),meaning.value);cubeStatus();};
  optionMenu.onchange=()=>{if(cube){meaning.value=types.get(index())||'raw';recommend();}draw();};
  unit.onchange=()=>load(false);
  function dispose(){
    disposed=true;clearTimeout(timer);reject?.(Error('cancel'));worker.terminate();viewer.dispose();meta=null;layer.meshes=null;
  }
  controls();load(true);
  return {node,dispose};
}
