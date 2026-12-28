// Document-only research metadata. Never send experimental records in
// fragments, search requests, generated templates or molecular identifiers.
import { tr } from './locale-core.js';
import {readCalculations,checkCalculationLimits} from './calculation-data.js';

export const BATCH_FIELDS=['batch','appearance','amount','unit','yield','purity','source','notes','ion','found','frequency','solvent','proton','carbon','carbonMHz','couplings','ionSource','procedure'];
export const OPTICAL_FIELDS=['batch','phase','medium','concentration','temperature','atmosphere','absorption','emission','quantum','lifetime','source'];
export const emptyFields=keys=>Object.fromEntries(keys.map(k=>[k,'']));
export const codePattern=/^[\p{L}\p{N}][\p{L}\p{N}._′'()-]{0,31}$/u;
const invalid=()=>{throw Error(tr('档案数据无效或超出范围，请保留原件。'));};
const obj=(o,keys)=>{
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k)))invalid();
};
const str=(s,n=240)=>{
  if(typeof s!=='string'||s.length>n||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s))invalid();
  return s;
};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const items=(a,max)=>{if(!Array.isArray(a)||a.length>max)invalid();return a;};
const fields=(r,keys)=>{
  obj(r,keys);
  return Object.fromEntries(keys.map(k=>[k,str((k==='procedure'||k==='ionSource')&&r[k]===undefined?'':r[k],['notes','proton','carbon','couplings','procedure'].includes(k)?16000:320)]));
};

const spectrumFormats=new Set(['Hitachi FL','JASCO XYDATA','JCAMP-DX','Ocean Optics Jaz','SpectraSuite',
  'OceanView','Wasatch ENLIGHTEN','CID SpectraVue','PSI SpectraPen','AvaSoft','Cary Scan','XY / XY','X / Y']);

function designFields(raw){
  if(raw===undefined)return;
  obj(raw,['ids','stamp','product','core','groups']);
  const unique=a=>new Set(a).size===a.length;
  const ids=items(raw.ids,320).slice().sort((a,b)=>a-b);
  if(ids.length<2||!ids.every(positive)||!unique(ids))invalid();
  const members=new Set(ids);
  const core=items(raw.core,320).map(p=>{
    if(!Array.isArray(p)||p.length!==2||!members.has(p[0])||!positive(p[1]))invalid();
    return p.slice();
  });
  const groups=items(raw.groups,12).map(p=>{
    if(!Array.isArray(p)||p.length!==2||!/^R(?:[1-9]\d{0,2})?$/.test(str(p[0],4))||
       !/^[!-~]+$/.test(str(p[1],97)))invalid();
    return p.slice();
  });
  const stamp=str(raw.stamp,1200),product=str(raw.product,1200);
  if(!stamp||!product||!core.length||!groups.length||core.length+groups.length>ids.length||
     !unique(core.map(p=>p[0]))||!unique(core.map(p=>p[1]))||!unique(groups.map(p=>p[0])))invalid();
  return {ids,stamp,product,core,groups};
}
function spectraAssignments(value){
  if(value===undefined)return;
  obj(value,['stamp','rows']);
  const stamp=str(value.stamp,1200),used=new Set();
  const rows=items(value.rows,1024).map(r=>{
    obj(r,['key','part','ids','text']);
    const ids=items(r.ids,256).slice().sort((a,b)=>a-b);
    const {key,part}=r;
    const text=str(r.text,64);
    const index=key+'/'+part+'/'+ids.join(',');
    if(!ids.length||new Set(ids).size!==ids.length||!ids.every(positive)||used.has(index)||
      !['1H','13C','19F','31P'].includes(key)||!['','a','b'].includes(part)||
      part&&(key!=='1H'||ids.length!==1)||!text.trim()||/[\r\n\t]/.test(text))invalid();
    used.add(index);
    return {key,part,ids,text};
  });
  if(!stamp||!rows.length)invalid();
  return {stamp,rows};
}

// Validate aggregate limits before allocating any of the spectrum copies.
// The writer uses the same counts without copying numerical arrays on edits.
export function checkNotebookSize(raw,reading=false){
  if(raw===undefined)return;
  const limits={records:0,centres:0};
  let points=0,links=0;
  for(const o of items(raw,2048)){
    if(!o||(links+=items(o.ids,10000).length)>150000)invalid();
    items(o.batches,128);items(o.optical,256);
    if(!reading)checkCalculationLimits(o.calculations,limits);
    for(const s of items(o.spectra,64)){
      if(!s||!Array.isArray(s.xy)||s.xy.length>200000||(points+=s.xy.length/2)>400000)invalid();
    }
  }
}

import {validSignalUnit,signalBasis} from './optical-units.js';
export function readNotebook(raw){
  const limits={records:0,centres:0};
  if(raw===undefined)return [];
  checkNotebookSize(raw,true);
  const idsSeen=new Set(),codes=new Set(),textIds=new Set();
  return raw.map(o=>{
    obj(o,['ids','caption','code','locked','stamp','name','batches','optical','spectra','seriesRecord','assignments','calculations','design']);
    const ids=o.ids.slice().sort((a,b)=>a-b);
    if(!ids.length||!ids.every(positive)||new Set(ids).size!==ids.length||
      idsSeen.has(ids.join(','))||!codePattern.test(str(o.code,32))||codes.has(o.code)||
      typeof o.locked!=='boolean'||(o.caption!==0&&(!positive(o.caption)||textIds.has(o.caption))))invalid();
    idsSeen.add(ids.join(','));codes.add(o.code);if(o.caption)textIds.add(o.caption);
    const stamp=str(o.stamp,1200);
    if(o.seriesRecord!==undefined&&!positive(o.seriesRecord))invalid();
    const batches=o.batches.map(b=>fields(b,BATCH_FIELDS));
    const optical=o.optical.map(b=>fields(b,OPTICAL_FIELDS));
    const calculations=readCalculations(o.calculations,limits);
    const spectra=o.spectra.map(s=>{
      obj(s,['name','kind','batch','medium','xy','digest','format','channel','signalUnit']);
      if(Object.hasOwn(s,'signalUnit')&&(!validSignalUnit(s.signalUnit)||s.kind==='abs'&&signalBasis(s.signalUnit)||
        s.kind==='em'&&['AU','mAU'].includes(s.signalUnit)))invalid();
      if((Object.hasOwn(s,'format')||Object.hasOwn(s,'channel'))&&
         (!spectrumFormats.has(s.format)||!positive(s.channel)||s.channel>64))invalid();
      if(!['abs','em','other'].includes(s.kind)||s.xy.length<4||s.xy.length%2||
         !s.xy.every((n,i)=>Number.isFinite(n)&&Math.abs(n)<1e30&&(i%2||n>0&&n<1e7)))invalid();
      const direction=Math.sign(s.xy[2]-s.xy[0]);
      if(!direction||s.xy.some((x,i)=>i>1&&i%2===0&&Math.sign(x-s.xy[i-2])!==direction))invalid();
      const digest=str(s.digest,64);
      if(digest&&!/^[a-f0-9]{64}$/.test(digest))invalid();
      return {name:str(s.name,256),kind:s.kind,batch:str(s.batch,320),medium:str(s.medium,320),xy:s.xy.slice(),digest,
        ...(s.channel?{format:s.format,channel:s.channel}:{}),...(s.signalUnit?{signalUnit:s.signalUnit}:{})};
    });
    const assignments=spectraAssignments(o.assignments),design=designFields(o.design);
    return {ids,caption:o.caption,code:o.code,locked:o.locked,stamp,name:str(o.name,500),batches,optical,spectra,
      ...(design?{design}:{}),...(calculations?{calculations}:{}),...(assignments?{assignments}:{}),...(o.seriesRecord?{seriesRecord:o.seriesRecord}:{})};
  });
}
