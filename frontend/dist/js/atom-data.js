// Atom-attached, plain-text MDL DAT groups. Never treat queries, formatted
// records or chemical instructions as user data (or vice versa).
import {tr} from './locale-core.js';

export const MAX_DATA_GROUPS=4096;
export const MAX_DATA_MEMBERS=512;
const length=s=>new TextEncoder().encode(s).length;
export const reservedDataName=s=>/^(?:MRV[_:]|RDKIT[:_]|SMARTSQ$|ZBO$|ZCH$|HYD$|MDL(?:[:_]|$))/i.test(s.trim());
const plain=s=>typeof s==='string'&&s.trim()&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029\ud800-\udfff]/u.test(s);
export function atomDataError(name,value) {
  if(!plain(name)||name!==name.trim()||reservedDataName(name)||name.length>80||length(name)>80)
    return tr('请使用非保留字段名，最多 80 字节（约 26 个汉字）。');
  if(!plain(value)||value!==value.trimEnd()||value.length>200||length(value)>200)
    return tr('请输入单行数据，最多 200 字节（约 66 个汉字）。');
  return '';
}
export function checkDataCount(n){
  if(n>MAX_DATA_GROUPS)throw Error(tr('原子数据不能超过 {0} 组。',MAX_DATA_GROUPS));
}
export function readAtomData(rows,atoms,map=null){
  if(rows===undefined)return [];
  const invalid=()=>Error(tr('原子数据或关联原子无效。'));
  if(!Array.isArray(rows))throw invalid();
  checkDataCount(rows.length);
  return rows.map(r=>{
    if(!Array.isArray(r?.atoms)||!r.atoms.length||r.atoms.length>MAX_DATA_MEMBERS||
       Object.keys(r).some(k=>!['atoms','name','value'].includes(k)))throw invalid();
    const ids=r.atoms.map(i=>map?map.get(i):i);
    if(new Set(ids).size!==ids.length||ids.some(i=>!Number.isSafeInteger(i)||
       !(Array.isArray(atoms)?i>=0&&i<atoms.length:atoms.has(i))))throw invalid();
    const err=atomDataError(r.name,r.value);
    if(err)throw Error(err);
    return {atoms:ids,name:r.name,value:r.value};
  });
}
export function recoverAtomData(mol,groups) {
  const parents=new Set([...groups.values()].map(g=>g.parent).filter(i=>i!=null));
  for(const [id,g] of groups){
    if(g.type!=='DAT'||g.unsupported||g.parent!=null||parents.has(id)||g.bonds.length||
       g.label!=null||g.connect!=null||!g.field||g.data===undefined||g.chunk!=null)continue;
    if(atomDataError(g.field,g.data)||!g.atoms.length||g.atoms.length>MAX_DATA_MEMBERS||
       new Set(g.atoms).size!==g.atoms.length)continue;
    (mol.dataGroups??=[]).push({name:g.field,value:g.data,atoms:[...g.atoms]});
    checkDataCount(mol.dataGroups.length);
    g.retained=true;
  }
}
export function graphAtomData(doc,graph){
  const rows=[];
  for(const g of doc.dataGroups){
    if(!g.atoms.some(i=>graph.map.has(i)))continue;
    if(!g.atoms.every(i=>graph.map.has(i)))throw Error(tr('请将同一数据组的原子一起导出。'));
    rows.push(g);
  }
  return readAtomData(rows,graph.atoms,graph.map);
}
export function needsV3000Data(graph){
  return graph.dataGroups?.length>0&&(graph.dataGroups.length+(graph.repeatUnits?.length||0)>999||
    graph.dataGroups.some(g=>g.name.length>30||/[^\x20-\x7e]/.test(g.name+g.value)));
}
