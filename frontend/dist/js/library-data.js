import { tr } from './locale-core.js';
import { Doc,FORMAT,MAX_RECORD_NAME } from './model.js';
import { containsReaction,smilesLines,smilesRecord } from './smiles-record.js';
import { parseChemTextAsync,fileFormatChoice,addMolToDoc,smilesToMol,checkSdfFields } from './io.js';
import { canvasStructures } from './structure-order.js';
import { chemicalIndex } from './series-compare.js';
import { exportRecord } from './identity.js';
import { material } from './stoichiometry.js';
import { contentID,localStore } from './local-database.js';
import { rdkitReady,withMol } from './rdkit.js';
import { comparisonSmiles,explicitH } from './comparison-smiles.js';
import { cdxmlDrawing } from './cdxml-reader.js';
import { cdxToCdxml } from './cdx.js';
import { PROTECTED,parseDrawingText } from './native-file.js';

const db=localStore('Compounds');
const MAX=5000;
export const libraryPattern=/\.(chemdoc|cdxml|cdx|sdf?|mdl|mol|smi|smiles)$/i;
export const listLibrary=()=>db.list();
export const deleteEntry=id=>db.mutate((list,ops)=>{if(list.some(row=>row.id===id))ops.remove(id);});
export const saveEntries=async (rows,alive=()=>true)=>{
  const data=await Promise.all(rows.map(async r=>({...r,id:await contentID(JSON.stringify([r.source,r.name,r.smiles]))})));
  return db.mutate((list,ops)=>{
    if(!alive())throw Error(tr('已取消'));
    const ids=new Set(list.map(r=>r.id));
    let added=0;
    for(const r of data)if(!ids.has(r.id)){
      if(ids.size>=MAX)throw Error(tr('本机化合物库最多容纳 5,000 条记录。'));
      ids.add(r.id);ops.put(r,true);added++;
    }
    return added;
  });
};
export function libraryMolecule(row){
  if(!row||typeof row.smiles!=='string'||!row.smiles.length||row.smiles.length>4096)
    throw Error(tr('无法重建此结构。'));
  const m=smilesToMol(row.smiles);
  if(!m)throw Error(tr('无法重建此结构。'));
  m.name=row.name;
  const d=new Doc();
  addMolToDoc(d,m);
  const entries=canvasStructures(d);
  const key=explicitH(row.smiles)?withMol(row.smiles,comparisonSmiles,{removeHs:true}):row.smiles;
  if(!key||entries.length!==1||chemicalIndex(d,entries[0])?.smiles!==key)
    throw Error(tr('无法重建此结构。'));
  return d;
}
// Yield between batches, not once per single-molecule SDF/SMILES row.
// One task per row adds several seconds of browser timer clamping.
const idle=()=>new Promise(resolve=>setTimeout(resolve,0));
// The index never holds file paths, original drawings, SD fields or notebook
// data. Regenerate a drawing from canonical SMILES and check it on retrieval.
export async function catalog(source,doc,ids=null,alive=()=>true){
  if(!rdkitReady())throw Error(tr('化学引擎尚未就绪，暂时不能导入 SMILES'));
  const rows=[],entries=canvasStructures(doc,ids);
  if(entries.length>MAX||doc.atoms.size>30000)throw Error(tr('文件过大，请分批添加。'));
  for(const [i,r] of entries.entries()){
    if(i&&i%12===0)await idle();
    if(!alive())throw Error(tr('已取消'));
    const item=chemicalIndex(doc,r);
    if(!item||item.claims.stereo||item.claims.other||item.smiles.length>4096)continue;
    const m=material(doc,r);
    if(!m.formula||!Number.isFinite(m.mass))continue;
    const record=doc.records.get(doc.fragmentRecord(r.atoms));
    const name=String(exportRecord(doc,record).name||'');
    rows.push({source:String(source).split(/[\\/]/).pop(),name,smiles:item.smiles,
      formula:m.formula,mass:m.mass,uncertain:item.uncertain});
  }
  return {rows,skipped:entries.length-rows.length};
}
export async function catalogFile(file,alive=()=>true,choose=null){
  const source=file.name;
  if(!libraryPattern.test(source)||file.size>12*1024*1024)throw Error(tr('文件过大或格式不支持。'));
  if(/\.cdx$/i.test(source)){
    const xml=cdxToCdxml(new Uint8Array(await file.arrayBuffer()));
    return catalog(source,cdxmlDrawing(xml).doc,null,alive);
  }
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
  if(/\.chemdoc$/i.test(source)){
    const obj=parseDrawingText(text);
    if(![FORMAT,PROTECTED].includes(obj?.format))throw Error(tr('不是 OpenDraw 文档'));
    return catalog(source,Doc.fromJSON(obj),null,alive);
  }
  if(/\.cdxml$/i.test(source))return catalog(source,cdxmlDrawing(text).doc,null,alive);
  const choice=fileFormatChoice(text,source);
  if(choice&&(!choose||!alive()||!await choose(choice)||!alive()))throw Error(choice.message);
  const parsed=await parseChemTextAsync(text,{source:choice?.source||source,numbered:true,signal:{get aborted(){return !alive();}}}),out={rows:[],skipped:parsed.skipped?.length||0};
  const missed=(parsed.skipped||[]).map(x=>x.n);
  if(parsed.kind==='rxn')throw Error(tr('未能按结构列表读回'));
  const lines=parsed.kind==='smiles'?smilesLines(text):parsed.mols;
  if(lines.length>MAX)throw Error(tr('文件过大，请分批添加。'));
  for(const [i,line] of lines.entries()){
    if(i&&i%12===0)await idle();
    if(!alive())throw Error(tr('已取消'));
    try{
      let mol=line;
      if(typeof line==='string'){
        const {base,smiles,name}=smilesRecord(line);
        if(!base||base.length>4096||containsReaction([base]))throw Error();
        mol=smilesToMol(smiles);
        mol.name=name;
      }
      // The record title participates in the storage key. A clipped name
      // can coalesce two independent samples with the same structure.
      if(!mol||mol.name?.length>MAX_RECORD_NAME)throw Error();
      // The library cannot ask for loss approval. Check the original fields
      // before constructing the identity, even for a discarded SD tail.
      checkSdfFields([mol]);
      const doc=new Doc();
      const placed=addMolToDoc(doc,mol,{requireAttachments:true});
      if(placed.fieldsDropped||placed.truncated||placed.recordDropped)throw Error();
      const result=await catalog(source,doc,null,alive);
      out.rows.push(...result.rows);out.skipped+=result.skipped;
      if(result.skipped)missed.push(parsed.numbers?.[i]??i+1);
    }catch{if(!alive())throw Error(tr('已取消'));out.skipped++;missed.push(parsed.numbers?.[i]??i+1);}
  }
  if(missed.length)out.missed=missed.sort((a,b)=>a-b);
  return out;
}

export async function updateLibraryEntry(old,name,sample=null){
  const invalid=()=>Error(tr('记录已变化，请重新打开。'));
  const source=old.source;
  if(typeof name!=='string'||name.length>MAX_RECORD_NAME||/[\x00-\x1f\x7f]/.test(name))throw invalid();
  const {smiles,formula,mass,uncertain}=sample||old;
  const row={source,name:name.trim(),smiles,formula,mass,uncertain};
  libraryMolecule(row);
  row.id=await contentID(JSON.stringify([source,row.name,row.smiles]));
  return db.mutate((list,ops)=>{
    const current=list.find(r=>r.id===old.id);
    if(!current||current.name!==old.name||current.smiles!==old.smiles||current.source!==source)throw invalid();
    if(row.id!==old.id&&list.some(r=>r.id===row.id))throw Error(tr('库中已存在相同记录。'));
    if(row.id!==old.id)ops.remove(old.id);
    ops.put(row,true);
    return row.id;
  });
}
