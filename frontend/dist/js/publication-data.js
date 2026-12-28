import { tr } from './locale-core.js';

export const regionKinds=['atoms','texts','arrows','graphics'];
export const safeBase=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=96&&
  !/[\\/:*?"<>|\x00-\x1f\x7f]|\.$/.test(s)&&!/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(s)&&
  !/[\uD800-\uDFFF\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(s);

export function readRegions(value){
  if(value===undefined)return [];
  const invalid=()=>{throw Error(tr('请核对出图区域、文件名和尺寸。'));};
  if(!Array.isArray(value)||value.length>256)invalid();
  const names=new Set();let count=0;
  return value.map(s=>{
    if(!s||!safeBase(s.name)||names.has(s.name.toLowerCase())||
       !['svg','png','pdf','emf','tiff'].includes(s.format)||
       ![300,600,1200].includes(s.dpi)||typeof s.white!=='boolean'||
       !(s.width===null||Number.isFinite(s.width)&&s.width>=.1&&s.width<=200)||
       Object.keys(s).some(k=>!['name','width','format','dpi','white',...regionKinds].includes(k)))invalid();
    const r={name:s.name,width:s.width,format:s.format,dpi:s.dpi,white:s.white};
    names.add(s.name.toLowerCase());
    for(const k of regionKinds){
      if(!Array.isArray(s[k])||(count+=s[k].length)>200000||s[k].some(id=>!Number.isSafeInteger(id)||id<1)||
        new Set(s[k]).size!==s[k].length)invalid();
      r[k]=s[k].slice();
    }
    if(!regionKinds.some(k=>r[k].length))invalid();
    return r;
  });
}
