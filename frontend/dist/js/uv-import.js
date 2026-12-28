import {tr} from './locale-core.js';
import {sameCurve,signalBasis,analysisUnit,analysisXY} from './optical-units.js';
import {opticalFile} from './uv-file.js';
import {moleculeView} from './research-ui.js';
import {wavelengthScale} from './display-precision.js';
import {bandSummary} from './research-values.js';

const invalid=()=>{throw Error(tr('档案数据无效或超出范围，请保留原件。'));};
const formatted=f=>f!=='XY'&&f!=='Data points';
// A batch of unlabeled two-column exports can mix absorption and emission.
// Use only unambiguous delimited labels, and only in the review table.
// Single-file imports keep the user's explicit choice. File headers win.
function filenameHint(name){
  const tags=name.normalize('NFKC').toLowerCase().replace(/\.[^.]+$/,'').split(/[\s._()\[\]-]+/);
  const modes=new Set();
  for(const token of tags){
    if(/^(abs|absorption|absorbance|吸收|吸光度)$/.test(token))modes.add('abs');
    if(/^(em|emission|fluorescence|发射|發射|荧光|螢光)$/.test(token))modes.add('em');
    if(/^(ex|excitation|激发|激發|reflectance|transmittance)$/.test(token))return null;
  }
  return modes.size===1?[...modes][0]:null;
}
export async function readOpticalBatch(files,meta,live){
  if(!files.length||files.length>64||files.reduce((n,f)=>n+f.size,0)>12*1024*1024)invalid();
  const pending=[];
  let points=0;
  for(const file of files){
    if(!live())return;
    const buffer=await file.arrayBuffer();
    if(!live())return;
    let data;
    try{data=opticalFile(buffer);}catch(e){throw Error(file.name+'   '+e.message);}
    const {traces,format}=data;
    if(traces.length+pending.length>64)invalid();
    const hash=globalThis.crypto?.subtle?await crypto.subtle.digest('SHA-256',buffer):null;
    const digest=hash?[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join(''):'';
    if(!live())return;
    const name=file.name.split(/[\\/]/).at(-1).trim();
    if(!name||name.length>256||/[\x00-\x1f\x7f]/.test(name))invalid();
    const hint=files.length>1&&traces.length===1&&format==='XY'?filenameHint(name):null;
    for(const {xy,index,kind,label,signalUnit} of traces){
      if((points+=xy.length/2)>400000)invalid();
      const multi=traces.length>1;
      const type=kind||hint||(signalBasis(signalUnit)?'em':signalUnit==='mAU'?'abs':meta.kind);
      // The original digest is shared by channels. Do not store free-form
      // header text (often operator, serial number and workstation path).
      pending.push({spectrum:{...meta,kind:type,name,xy,digest,...(signalUnit?{signalUnit}:{}),
        ...(multi||formatted(format)?{format,channel:index}:{})},
        review:multi||signalUnit==='a.u.'||signalUnit==='mAU'||formatted(format)||!!hint||type!==meta.kind||!kind&&!!signalBasis(signalUnit),label:multi?label||'':'',format});
    }
  }
  return pending;
}

export function validateOpticalBatch(existing,entries){
  if(!entries.length)invalid();
  const grouped=new Map();
  let total=0;
  for(const [target,items] of existing){
    grouped.set(target,items.slice());
    for(const s of items)total+=s.xy.length/2;
  }
  for(const {row,spectrum:s} of entries){
    const list=grouped.get(row);
    if(!list||list.length>=64||(total+=s.xy.length/2)>400000||!['abs','em','other'].includes(s.kind))invalid();
    for(const a of list){
      if(a.kind!==s.kind||a.batch!==s.batch||a.medium!==s.medium)continue;
      if(a.digest&&a.digest===s.digest){
        if((a.channel||1)!==(s.channel||1))continue;
      }else if(!sameCurve(a,s))continue;
      const source=q=>[q.name,q.channel?'#'+q.channel:'',q.signalUnit].filter(Boolean).join(' ');
      throw Error(tr('该条件下已有相同的光谱。')+' '+source(a)+' / '+source(s));
    }
    list.push(s);
  }
}

export function offerChannels({h,pane,doc,pending,rows,map,currentRow,button,tools,render,commit,active}){
  const body=h('tbody');
  const name=r=>[tr('结构 {0}',r.ordinal),map.get(r)?.code].filter(Boolean).join('   ');
  const names=rows.map(name);
  const heading=[tr('光谱'),tr('采样点'),tr('类型'),tr('关联结构')];
  const table=h('table',{},h('thead',{},h('tr',{},heading.map(s=>h('th',{scope:'col'},s)))),body);
  const form=h('div',{class:'uv-review'});
  const picks=[];
  const counter=h('span',{class:'hint',role:'status'});
  const toggle=h('input',{type:'checkbox',checked:true,'aria-label':tr('全选')});
  const submit=button(tr('添加到档案'),()=>{
    if(!active()||!form.isConnected)return;
    const list=picks.filter(p=>p.check.checked).map(p=>({row:rows[+p.target.value],
      spectrum:{...p.original,kind:p.kind.value}}));
    if(list.length)commit(list);
  },'btn small primary');
  function update(){
    const n=picks.filter(p=>p.check.checked).length;
    counter.textContent=n+' / '+picks.length;
    submit.disabled=n===0||picks.some(p=>p.check.checked&&!p.kind.value);toggle.checked=n===picks.length;toggle.indeterminate=n>0&&n<picks.length;
  }
  toggle.onchange=()=>{for(const p of picks)p.check.checked=toggle.checked;update();};
  const title=h('label',{},toggle,tr('光谱分配'));
  form.append(tools(title,counter,button(tr('返回'),render),submit),h('div',{class:'uv-rows'},table));
  for(const [i,{spectrum:s,label,format}] of pending.entries()){
    const check=h('input',{type:'checkbox',checked:true,onchange:update});
    const kind=h('select',{'aria-label':tr('类型')+' '+(i+1)},
      [h('option',{value:'abs'},tr('吸收')),h('option',{value:'em'},tr('发射')),h('option',{value:'other'},tr('其他'))]);
    const target=h('select',{'aria-label':tr('关联结构')+' '+(i+1)},names.map((name,j)=>h('option',{value:j},name)));
    for(const opt of kind.options)opt.disabled=(opt.value==='abs'&&!!signalBasis(s.signalUnit))||
      (opt.value==='em'&&['AU','mAU'].includes(s.signalUnit));
    kind.value=kind.querySelector('option[value="'+s.kind+'"]').disabled?'other':s.kind;
    if(s.signalUnit==='a.u.'||s.signalUnit==='mAU'&&s.kind!=='abs'){
      kind.prepend(h('option',{value:''},tr('请选择类型')));
      kind.value='';
    }
    kind.onchange=update;
    target.value=String(rows.indexOf(currentRow));
    const image=h('div',{class:'uv-target'});
    const show=()=>{
      const r=rows[+target.value];
      image.replaceChildren();
      if(r?.atoms.length&&r.atoms.length<=320)image.append(moleculeView(doc,r.atoms).board);
    };
    target.onchange=show;show();
    const {peak}=bandSummary(analysisXY(s)),stats=wavelengthScale(s.xy,peak);
    const title=[s.name,s.channel?'#'+s.channel:''].filter(Boolean).join(' ');
    const counts=h('span',{},s.xy.length/2);
    const secondary=[format,label,s.signalUnit==='mAU'&&analysisUnit(s)==='AU'?'mAU → AU (×0.001)':s.signalUnit].filter(Boolean).join('  ');
    const identity=h('label',{},check,h('span',{},h('span',{title},title),
      h('small',{title:secondary},secondary)));
    body.append(h('tr',{},h('td',{},identity),
      h('td',{},counts,h('small',{},peak==null?'—':stats.peak+' nm')),
      h('td',{},kind),h('td',{},h('div',{class:'uv-bind'},image,target))));
    picks.push({check,kind,target,original:s});
  }
  pane.replaceChildren(form);update();toggle.focus({preventScroll:true});
}
