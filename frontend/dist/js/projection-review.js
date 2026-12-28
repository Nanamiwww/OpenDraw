import {tr} from './locale-core.js';
import {checkedSource} from './source-3d.js';
import {buildGraph,graphToMolfile} from './io.js';
import {parseMolfile} from './molfile.js';
import {sameStereoPartition} from './native-file.js';
import {mappedDepictionIdentity,rdkitReady} from './rdkit.js';

function readOriginal(item){
  const ref=checkedSource(item?.source3d);
  if(!ref)throw Error(tr('原始三维数据无效。'));
  const mol=parseMolfile(ref.block);
  if(mol.atoms.length!==ref.ids.length||mol.source3d!==ref.block)throw Error(tr('原始三维数据无效。'));
  return mol;
}
export const originalBlock=item=>readOriginal(item).source3d;
export function sourceItems(doc,only=null){
  const ids=new Set();
  for(const id of only?.atoms??doc.atoms.keys()){
    const c=doc.atoms.get(id)?.chk;
    if(c!=null)ids.add(c);
  }
  const list=[];
  for(const c of doc.checks.values())if(ids.has(c.id)){
    const item=c.items.find(x=>x.kind==='3d');
    if(item)list.push({check:c,item});
  }
  return list;
}
const mapTags=keys=>new Map(keys.map(v=>[v.slice(0,-1).join(','),v.at(-1)]));
// Compare only when atom indexing, graph, explicit hydrogen and isotope
// information agree. A changed graph never warrants an R/S inversion claim.
export function projectionReview(doc,check,item,only=null){
  const source=item.source3d;
  if(!source)return {state:'unavailable',text:tr('缺少原始三维记录，请对照源文件核对立体构型。')};
  const changed={state:'changed',text:tr('原子或连接关系已改变，请按原始三维结构核对。')};
  const unknown={state:'unknown',text:tr('无法逐位比较，请核对原始三维结构。')};
  const {ids}=source,set=new Set(ids);
  if(only&&ids.some(i=>!only.atoms.has(i)))return {state:'partial',text:tr('当前选区只包含原始三维结构的一部分。')};
  if(ids.length>320||!rdkitReady())return unknown;
  if(ids.some(i=>doc.atoms.get(i)?.chk!==check.id))return changed;
  try{
    for(const b of doc.bonds.values()){
      if(set.has(b.a)!==set.has(b.b))return changed;
      if(only?.bonds&&set.has(b.a)&&!only.bonds.has(b.id))return changed;
    }
    const g=buildGraph(doc,ids);
    if(g.query||g.atoms.length!==ids.length||g.atoms.some((a,i)=>a.docId!==ids[i])||g.warnings.length)return changed;
    const original=readOriginal(item);
    const a=JSON.parse(mappedDepictionIdentity(original.source3d));
    const b=JSON.parse(mappedDepictionIdentity(graphToMolfile(g,{bondLength:doc.style.bondLength})));
    if(!a||!b)return unknown;
    if(JSON.stringify(a.atoms)!==JSON.stringify(b.atoms)||JSON.stringify(a.bonds)!==JSON.stringify(b.bonds))return changed;
    const changes=[];
    // CIP compares only the depicted representative. A change in AND/OR
    // membership or an explicit conversion to absolute can keep every CIP
    // label unchanged. Ignore harmless group renumbering on native reopen.
    if(!sameStereoPartition(original.atoms,g.atoms))changes.push(tr('混合 / 相对立体分组'));
    for(const key of ['atomsCIP','bondsCIP']){
      const left=mapTags(a[key]),right=mapTags(b[key]);
      for(const pos of new Set([...left.keys(),...right.keys()])){
        if(left.get(pos)===right.get(pos))continue;
        const numbers=pos.split(',').map(i=>g.atoms[i].el+(Number(i)+1)).join('–');
        changes.push(numbers+'  '+(left.get(pos)||tr('未指定'))+' → '+(right.get(pos)||tr('未指定')));
      }
    }
    if(changes.length)return {state:'stereo',changes,text:tr('立体标记变化')+'   '+changes.join('，')};
    return a.smiles===b.smiles?
      {state:'same',text:tr('已识别的立体标记一致。')}:unknown;
  }catch{return unknown;}
}
// Bound live RDKit work for bulk exports. Do not turn a skipped comparison
// into an assertion that all stereocentres have survived projection.
export function projectionNotices(doc,only){
  const records=sourceItems(doc,only);
  const rows=[];let omitted=0,budget=1800;
  for(const [i,{check,item}] of records.entries()){
    budget-=item.source3d?.ids.length??1;
    if(i>=32||budget<0){omitted++;continue;}
    const result=projectionReview(doc,check,item,only);
    if(check.done&&result.state==='same')continue;
    rows.push({id:check.id,...result});
  }
  if(omitted)rows.push({text:tr('另有 {0} 个投影结构未逐位比较。',omitted),state:'unknown'});
  return rows;
}
