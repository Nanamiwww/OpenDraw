import { attachAnalysisDock } from './analysis-dock.js';
import { tr } from './i18n.js';
import { backend } from './backend.js';
import { buildScene } from './render.js';
import { svgDocument } from './svgout.js';
import { beginWorksheet } from './worksheet-data.js';
import { analysisGroups, material, MAX_COMPONENTS, reactionArrow } from './stoichiometry.js';
import { analysisTable } from './analysis-table.js';
import { reactionTable } from './reaction-table.js';
import { routeReview } from './route-review.js';

export const fixed=(n,d=3)=>Number.isFinite(n)?n.toFixed(d):'';
// material() uses regular digits for counts and already superscripts isotope
// masses and charge magnitudes. Only the final sign still needs lifting.
export function formulaParts(h,value){
  return (value||'—').split(/(\d+|[+−]$)/).map(x=>
    /^\d/.test(x)?h('sub',{},x):x==='+'||x==='−'?h('sup',{},x):x);
}
// A delta combines formula counts, explicitly labelled masses ([13C])
// and a separate signed charge. Preserve all three in plain-text copies.
export function differenceParts(h,value){
  return value.split(/((?<=\[)\d+|(?<=[A-Za-z\]])\d+)/).map((part,i,all)=>
    i%2?h(all[i-1].endsWith('[')?'sup':'sub',{},part):part);
}
export function tabular(rows) {
  const cell=x=>{
    if (typeof x==='number') return Number.isFinite(x)?String(x):'';
    const s=String(x??'').replace(/[\x00-\x1f\x7f\x85\u2028\u2029]/gu,' ').trim();
    if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(s)) return s;
    return /^[\s\u200b-\u200f\ufeff]*[=+\-@＝＋－＠]/u.test(s)?"'"+s:s;
  };
  return rows.map(row=>row.map(cell).join('\t')).join('\r\n')+'\r\n';
}

function thumb(doc,row) {
  if (row.src!==undefined) return row.src;
  row.src='';
  if (row.atoms.length>500) return '';
  try {
    const atoms=new Set(row.atoms), bonds=new Set(doc.bondsWithin(atoms).map(b=>b.id));
    const sc=buildScene(doc,{only:{atoms,bonds,texts:new Set(),arrows:new Set()}});
    const halo=[];
    if (row.hit) {
      // Use the canvas selection hue, mixed down toward the neutral panels.
      const fill='#b5cde5', r=doc.style.bondLength*0.202;
      for (const id of row.hit.bonds) {
        const b=doc.bonds.get(id), a=doc.atoms.get(b.a), z=doc.atoms.get(b.b);
        halo.push({t:'line',x1:a.x,y1:a.y,x2:z.x,y2:z.y,w:2*r,c:fill});
      }
      for (const id of row.hit.atoms) {
        const a=doc.atoms.get(id);
        halo.push({t:'circle',cx:a.x,cy:a.y,r,fill});
      }
    }
    if (sc.bbox) {
      // 水这样的小分子不放大到比普通结构还大
      const k=doc.style.bondLength, b=sc.bbox, cx=(b.x1+b.x2)/2, cy=(b.y1+b.y2)/2;
      const w=Math.max(b.x2-b.x1,4.2*k)/2, t=Math.max(b.y2-b.y1,2.7*k)/2;
      const frame={x1:cx-w,x2:cx+w,y1:cy-t,y2:cy+t};
      row.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
        svgDocument([...halo,...sc.items],frame,{margin:row.hit?doc.style.bondLength*0.3:2}));
    }
  } catch { /* the row number still identifies the group */ }
  return row.src;
}

export function showAnalysis(ui,h,kind,querySource=null) {
  const app=ui.app, ed=app.editor;
  if (ui.editLocked || ui.modal || ed.drag || app._naming) return;
  ed.finishEditing(true);
  if (app.history.pending) return;
  const state=app.documentState(), doc=state.doc, selected=[...ed.selectedAtomIds()];
  if (!doc.atoms.size&&!(kind==='search'&&querySource)) {ui.toast(tr('请先绘制或导入结构'));return;}
  const titles={compare:tr('分子性质对比'),search:tr('子结构检索'),reaction:tr('反应计量表')};
  const title=titles[kind], isReaction=kind==='reaction', isSearch=kind==='search';
  const MAX=isReaction?MAX_COMPONENTS:500;
  const arrow=isReaction&&reactionArrow(doc,ed.sel.arrows);
  const session=isReaction?{sheet:beginWorksheet(app,arrow)}:{querySource};
  const saved=session.sheet?.savedAtoms;
  const scopeEntries=[['all',tr('整个画布')]];
  // A reviewed step may cross a line break. Retain its exact sets rather
  // than projecting the selected page onto the shaft a second time.
  if(arrow&&querySource?.id===arrow.id)session.reviewed=querySource;
  if(arrow&&!selected.length&&!saved?.length&&ed.sel.arrows.size===1&&!session.reviewed){
    const reviewed=routeReview(doc,ed.currentScene(),{details:true,live:true});
    session.reviewed=reviewed.steps.find(s=>s.id===arrow.id);
  }
  const stepIds=session.reviewed?.work?.filter(r=>r.role!=='omit').flatMap(r=>r.atoms)
    .concat(session.reviewed.agentIds||[]);
  if(stepIds?.length&&stepIds.length<doc.atoms.size&&!selected.length&&!saved?.length)
    scopeEntries.push(['step',tr('所选箭头对应的步骤')]);
  if(saved?.length&&saved.length<doc.atoms.size)scopeEntries.unshift(['saved',tr('已存范围')]);
  if (selected.length) scopeEntries.unshift(['selected',tr('选中的结构')]);
  const select=(entries,label,value,fn)=>{
    const el=h('select',{'aria-label':label},entries.map(([v,n])=>h('option',{value:v},n)));
    if (value!=null) el.value=value;
    if (fn) el.onchange=()=>fn(el.value);
    return el;
  };
  const button=(name,fn,css='btn',title)=>h('button',{type:'button',class:css,title,onclick:fn},name);
  const scope=select(scopeEntries,tr('范围'),isSearch?'all':undefined);
  const toolbar=h('div',{class:'lab-bar'},scope), info=h('div',{class:'lab-info'}),
    view=h('div',{class:'lab-view'}), caption=h('div',{class:'lab-status',role:'status'}),
    pages=h('div',{class:'lab-pages'}),body=h('div',{class:'lab'},toolbar,info,view,h('div',{class:'lab-foot'},caption,pages));
  let closed=false,timer,component,rows=[],busy=false;
  const done=ui.openModal(title,body,[
    {label:tr('复制表格'),run:()=>output(false)},
    {label:tr('导出 TSV…'),run:()=>output(true)},
    {label:tr('关闭'),cancel:true},
  ],{onClose:()=>{closed=true;clearInterval(timer);component?.stop();
    if (app.documentCurrent(state)&&!ui.editLocked&&session.sheet?.commit()===false)
      ui.toast(tr('计量数据过多，已保留在当前标签页。请导出 TSV。'),'err');
    owner.resolve();}});
  const owner=ui.modal;
  owner.dlg.classList.add('lab-dialog','lab-'+kind);
  const dock=attachAnalysisDock(ui,h,owner);
  const [copy,save]=owner.dlg.querySelectorAll('.dfoot button');
  const current=()=>!closed && ui.modal===owner && app.documentCurrent(state) && !ui.editLocked && !app.history.pending;
  const message=(s,bad=false)=>{caption.textContent=s;caption.classList.toggle('is-error',bad);};
  const enable=flag=>{save.disabled=copy.disabled=!flag;};
  const locate=selection=>{
    if (!current() || !selection?.atoms?.length || busy) return;
    const ids=new Set(selection.atoms);
    const bonds=selection.bonds??doc.bondsWithin(ids).map(b=>b.id);
    if (dock.locate(ids,bonds)) return;
    ui.closeModal();
    ed.clearSelection();
    for (const id of ids) ed.sel.atoms.add(id);
    for (const id of bonds) ed.sel.bonds.add(id);
    ed.selectionChanged();ed.revealBox(doc.atomBox([...ids]),60);ed.requestRender();ui.refresh();
  };
  const zoom=h('img',{class:'lab-zoom',alt:'',hidden:true});
  owner.dlg.append(zoom);
  const hide=()=>{zoom.hidden=true;};
  view.addEventListener('scroll',hide);
  const formula=value=>value?h('span',{class:'lab-mf'},formulaParts(h,value)):'—';
  const structure=(row,linked=true)=>{
    const src=thumb(doc,row);
    const label=tr('定位结构 {0}',row.index);
    const show=e=>{
      if (!src || !current()) return;
      const rect=e.currentTarget.getBoundingClientRect();
      zoom.src=src;zoom.hidden=false;
      zoom.style.left=Math.min(innerWidth-zoom.offsetWidth-8,rect.right+10)+'px';
      zoom.style.top=Math.min(innerHeight-zoom.offsetHeight-8,Math.max(8,view.getBoundingClientRect().top+2,rect.top+(rect.height-zoom.offsetHeight)/2))+'px';
    };
    return h('button',{class:'lab-structure',type:'button','aria-label':label,title:row.hit?tr('点击结构可定位匹配部分。'):label,
      onpointerenter:show,onpointerleave:hide,onfocus:show,onblur:hide,
      onclick:()=>{
        if (!current() || busy) return;
        hide();
        // A reaction table can contain unsaved measurements. Locating one of
        // its participants must not close the table or discard those values.
        if (!linked) dock.showCanvas();
        locate(row.hit||row);
      }},h('span',{},row.index),src && h('img',{src,alt:''}));
  };
  async function output(toFile) {
    if (!current() || busy || copy.disabled) return false;
    const content=tabular(component.table());
    if (!content) return false;
    busy=true;body.inert=true;
    try {
      if (toFile) {
        const path=await app.queueFileSave({title,defaultName:'OpenDraw-'+kind+'.tsv',
          filters:[{DisplayName:'TSV (*.tsv)',Pattern:'*.tsv'}],data:'\uFEFF'+content});
        if (!path) return false;
      } else await backend.copyText(content,{systemOnly:true});
      if (current()) ui.toast(toFile?tr('表格已导出'):tr('表格已复制'),'ok',null,2800,{modal:owner});
    } finally {busy=false;body.inert=false;}
    return false;
  }
  const reload=()=>{
    if (!current()) return;
    hide();component?.stop(); component=null;
    enable(false);message('');toolbar.replaceChildren(scope);view.replaceChildren();info.replaceChildren();info.hidden=false;pages.replaceChildren();
    rows=analysisGroups(doc,scope.value==='selected'?selected:scope.value==='saved'?saved:scope.value==='step'?stepIds:null);
    if (rows.length>MAX) {
      session.sheet?.show([]);
      message(tr('最多处理 {0} 个结构，请缩小选区',MAX),true);return;
    }
    rows.forEach(r=>Object.assign(r,{index:r.ordinal},material(doc,r)));
    component=(isReaction?reactionTable:analysisTable)({doc,ed,rows,h,button,select,toolbar,info,view,pages,
      enable,message,structure,locate,isSearch,current,formula,hide,session,app});
    dock.contentChanged();
  };
  scope.onchange=reload;
  timer=setInterval(()=>{
    if (closed || current()) return;
    clearInterval(timer);component?.stop();enable(false);body.inert=true;
    message(tr('文档已变化，请重新打开'),true);
  },300);
  reload();
  return done;
}
