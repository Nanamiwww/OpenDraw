import { chemicalField, chemicalRecord } from './record-declarations.js';
import { tr } from './locale-core.js';
import { features,protectedDrawing,legacyDrawing,checkedText,openEnvelope,clipboardText } from './native-file.js';
import { Doc,FORMAT,remapStereoGroup } from './model.js';
import {fixedPaperCopy} from './drawing-version.js';
import { ringIntact } from './graphics.js';

export function officeOptions(doc,fragment,current=true){
  const records=fragment.records.filter(r=>r.name||r.props.some(([k])=>!chemicalField(k)));
  const whole=['atoms','texts','bonds','arrows'].every(k=>doc[k].size===fragment[k].length)&&
    [...doc.graphics.values()].filter(g=>g.kind!=='ring'||ringIntact(doc,g)).length===fragment.graphics.length;
  const table=whole&&!!doc.measurements.size;
  const older=!current&&(table||!!features(fragment).length||fragment.version>1);
  const options={records:records.length,whole,table,older,ask:!!(records.length||table||older)};
  if(older){
    try{options.minimum=fixedPaperCopy(legacyDrawing(fragment),doc)?1:2;}
    catch{options.minimum=0;}
  }
  return options;
}

// A clipboard drawing contains selected objects only. Keep optional reaction
// data separate from what is pasted into a second OpenDraw drawing. Never
// attach notebook entries, spectra, local revisions or output regions.
export function officeData(doc,fragment,choices,options){
  const {notebook,regions,measurements,yieldLinks,routePlans,editRules,dataGroups,...shared}=fragment;
  const chemistry=fragment.records.map(chemicalRecord);
  if(!choices.records)shared.records=chemistry;
  // The import review needs the type and warning, not the source file name.
  shared.checks=fragment.checks.map(c=>({...c,src:''}));
  let drawing={...shared,format:FORMAT,settings:{...doc.settings}};
  if(choices.table&&!choices.legacy&&officeOptions(doc,fragment).table){
    const {measurements,yieldLinks}=doc.toJSON();
    if(measurements)drawing.measurements=measurements;
    if(yieldLinks)drawing.yieldLinks=yieldLinks;
  }
  if(choices.legacy){
    drawing=legacyDrawing(drawing);
    if(choices.fixed){
      drawing=fixedPaperCopy(drawing,doc);
      if(!drawing)throw Error(tr('副本需要支持格式 2 的 OpenDraw 1.0.44。'));
    }
  }else drawing=protectedDrawing(drawing);
  // Use the actual receiving reader before handing a protected object
  // to Office. A failure must leave the existing clipboard unchanged.
  return {doc:checkedText(drawing,Doc.fromJSON,undefined,{...options,office:true}),
    fragment:clipboardText(shared,Doc.fromJSON,false,options)};
}
// Rebuilding a cancelled edit may reinsert keys in a different order.
// A working copy and an Update at the same committed sequence must be
// byte-identical. Preserve array order (drawing order, text runs, fields)
// and keep using the host's exact payload check.
function orderedFields(key,value){
  if(!value||typeof value!=='object'||Array.isArray(value))return value;
  return Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]]));
}
// The same boundary applies to autosync, Update and close after opening
// a Word or PowerPoint object. In that mode only label links created in
// this session may exist in the notebook. Never discard imported research
// data while marking the original object saved.
export function officeWriteText(doc,onError,options){
  if(doc.dataGroups?.length||doc.regions.length||doc.routePlans?.length||doc.notebook.some(n=>n.name||n.batches.length||n.optical.length||n.spectra.length||n.assignments||n.calculations?.length||n.design||n.seriesRecord))return null;
  try{
    return officeDrawingText(doc,Doc.fromJSON,options);
  }catch(e){onError?.(e);return null;}
}
// During an edit check the stream size after filtering but do not rebuild
// a second Doc. The actual Update also checks declarations and readback.
export function officeDrawingText(doc,readback,options){
  const {notebook,regions,...drawing}=doc.toJSON();
  if(readback)drawing.records.forEach(chemicalRecord);
  // Groups are local to the serialized drawing. Match the reader's first
  // member order, including after splitting, merging or removing a centre.
  // Keep the AND/OR sign and never renumber the live drawing.
  const groups=new Map();
  drawing.atoms=drawing.atoms.map(a=>a.mdlRelative?
    {...a,mdlRelative:remapStereoGroup(groups,a.mdlRelative,a.id)}:a);
  return checkedText(protectedDrawing(drawing),readback,readback?orderedFields:undefined,{...options,office:true});
}
// A slow engine can fill just these two derived identity fields *after*
// a committed revision has already reached Office. Do not strip them from
// new revisions, user fields, or any other part of the document. Compare
// freshly checked, deterministically ordered JSON, not the mutable editor.
export function sameOfficeContent(first,next){
  if(first===next)return true;
  const withoutBackfill=json=>{
    const raw=JSON.parse(json),drawing=openEnvelope(raw);
    const omit=src=>{if(src){delete src.smi;delete src.rd;}};
    for(const r of drawing.records)omit(r.src);
    for(const t of drawing.texts)omit(t.gen?.src);
    return JSON.stringify(raw);
  };
  return withoutBackfill(first)===withoutBackfill(next);
}
export async function askOfficeOptions(ui,h,opts){
  const fields=h('input',{type:'checkbox',class:'ole-records'});
  const table=h('input',{type:'checkbox',class:'ole-table'});
  const legacy=h('input',{type:'checkbox',class:'ole-legacy',checked:opts.minimum!==0||null});
  const choose=(input,text)=>h('label',{class:'check'},input,text);
  const update=()=>{
    table.disabled=opts.older&&legacy.checked;
    if(table.disabled)table.checked=false;
  };
  legacy.onchange=update;update();
  const body=h('div',{class:'ole-options'},
    h('p',{},tr('对象将包含图稿和可编辑结构，不附带实验档案、光谱或本机历史记录。')),
    opts.older&&opts.minimum!==0?choose(legacy,opts.minimum===1?
      tr('兼容 1.0.43，固定视角和条件文字，省略反应映射'):tr('保留图稿，省略条件分栏和反应映射')):null,
    opts.older&&opts.minimum!==1?h('p',{class:'note'},opts.minimum===0?
      tr('请关联当前版本后再双击编辑。'):tr('副本需要支持格式 2 的 OpenDraw 1.0.44。')):null,
    opts.records?choose(fields,tr('附带记录名和 SDF 字段（{0} 条记录）',opts.records)):null,
    opts.table?choose(table,tr('附带反应计量表和关联收率')):null,
    h('p',{class:'note'},tr('附加数据可由收件人读取。使用旧程序时，部分对象可能无法再次编辑。')));
  const ok=await ui.openModal(tr('复制可编辑对象'),body,[{label:tr('取消')},{label:tr('复制'),primary:true,value:true}]);
  return ok?{records:fields.checked,table:opts.table&&table.checked,legacy:opts.older&&legacy.checked,fixed:opts.older&&legacy.checked&&opts.minimum===1}:null;
}
