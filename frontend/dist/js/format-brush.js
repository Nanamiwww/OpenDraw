import { tr } from './locale-core.js';
import { deepClone } from './util.js';

const textKeys=['font','size','bold','italic','color','lineHeight'];
const arrowKeys=['color'];
const fields=kind=>kind==='texts'?textKeys:arrowKeys;
const selection=ed=>ed.sel.texts.size&&!ed.sel.arrows.size?'texts':ed.sel.arrows.size&&!ed.sel.texts.size?'arrows':null;
export function pickFormat(doc,kind,id){
  const obj=doc[kind].get(id);
  if(!obj)return null;
  return {kind,style:deepClone(doc.styleOf(obj)),fields:Object.fromEntries(fields(kind).map(k=>[k,obj[k]]))};
}
export function paintFormat(doc,brush,ids){
  let n=0;
  for(const id of ids){
    const obj=doc[brush.kind].get(id);
    if(!obj)continue;
    const target=doc.styleOf(obj);
    // Keep the chemical meaning, direction, conditions and mapping of an
    // arrow, and preserve superscript/subscript runs and literal text.
    if(brush.kind==='arrows'){
      const style={...target};
      for(const k of ['lineWidth','boldWidth','bondLength','hashSpacing'])style[k]=brush.style[k];
      if(JSON.stringify(style)!==JSON.stringify(target))obj.sid=doc.ensureStyle(style);
    }else{
      obj.font=brush.fields.font||brush.style.captionFont;
      obj.size=brush.fields.size||brush.style.captionSize;
    }
    for(const [k,v] of Object.entries(brush.fields)){
      if(k==='font'||k==='size')continue;
      if(v===undefined)delete obj[k];else obj[k]=v;
    }
    n++;
  }
  if(n)doc.touchGeometry();
  return n;
}
export function formatCommands(ui){
  const {ed,app}=ui,doc=app.doc,kind=selection(ed);
  const ids=kind?[...ed.sel[kind]]:[];
  const run=(fn)=>()=>{if(!ed.drag&&!app.history.pending&&doc===app.doc)fn();};
  return [
    {label:tr('选择同类对象'),disabled:!kind,run:run(()=>{
      const types=new Set(ids.map(i=>doc[kind].get(i)?.kind));
      ed.clearSelection(false);
      for(const o of doc[kind].values())if(types.has(o.kind))ed.sel[kind].add(o.id);
      ed.selectionChanged();
    })},
    {label:tr('复制格式'),disabled:ids.length!==1,run:run(()=>{
      ui._formatBrush=pickFormat(doc,kind,ids[0]);ui.toast(tr('已复制'),'ok');
    })},
    {label:tr('应用格式'),disabled:!kind||ui._formatBrush?.kind!==kind,run:run(()=>{
      app.history.run(()=>paintFormat(doc,ui._formatBrush,ids));
      ed.requestRender();ui.refresh();
    })},
  ];
}
