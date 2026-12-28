import {numberValue,syncNumber} from './numeric-field.js';
import { tr } from './i18n.js';
import { fmt, cmToPt, ptToCm, trimNum } from './util.js';
import { svgDocument } from './svgout.js';
import { reactionSource, planReaction, applyReaction } from './reaction-arrange.js';
import { rememberLayout } from './live-route.js';
import { sharedRingAxes } from './route-rings.js';
import { routeSource } from './route-source.js';
import { isStepArrow } from './rigid-units.js';
import { planRoute, applyRoute, foldText } from './route-layout.js';

// Page width for styles without column widths of their own (cm)
export const PAGE_WIDTH = 17;
const last = { wrap: 'start', align: 'left', width: null, cm: 12 }; // kept while the program runs

export function showReactionLayout(ui,h) {
  const ed=ui.ed;
  ed.finishEditing(true);
  const doc=ui.doc, scene=ed.currentScene();
  const sel=ed.hasSelection()?{atoms:ed.selectedAtomIds(),texts:ed.sel.texts,arrows:ed.sel.arrows,graphics:ed.sel.graphics}:null;
  // One step keeps its own arrow where it is; it becomes a route only when it
  // has to be broken into rows. Anything else is read as a route.
  let single=null, route=null, why=null;
  try { single=reactionSource(doc,scene,sel); } catch(err) { why=err; }
  try { route=routeSource(doc,scene,sel); }
  catch(err) {
    if (!single) { ui.toast([...doc.arrows.values()].filter(isStepArrow).length>1 ? err.message : why.message,'info');return; }
  }
  const bl=doc.style.bondLength, cols=doc.style.columns||[null,PAGE_WIDTH];
  const prior=doc.editRules?.route;
  const live=h('input',{type:'checkbox',checked:!!prior});
  const matched=sharedRingAxes(single).size>0||sharedRingAxes(route).size>0;
  const ringAxis=h('input',{type:'checkbox',checked:prior?!!prior.ringAxis:matched});
  const gap=h('input',{type:'number',min:1,max:500,step:'any',value:Math.max(4,Math.round(bl*.6))});
  const length=h('input',{type:'number',min:1,step:'any',max:1000000,placeholder:tr('自动')});
  const fill=h('input',{type:'checkbox',checked:true});
  const notes=h('input',{type:'checkbox',checked:true});
  const fold=h('input',{type:'checkbox',checked:true});
  const choice=(label,list,value)=>{
    const el=h('select',{'aria-label':label},...list.map(([v,text])=>h('option',{value:v},text)));
    el.value=list.some(([v])=>v===value)?value:list[0][0];
    return el;
  };
  const width=choice(tr('总宽'),[['none',tr('不换行')],
    ...(cols[0]?[['single',tr('单栏 {0} cm',+cols[0].toFixed(2))]]:[]),['double',cols[0]?tr('双栏 {0} cm',cols[1]):tr('整页 {0} cm',cols[1])],['own',tr('自定义宽度')]],last.width||'double');
  const cm=h('input',{type:'number',min:2,max:200,step:'any',value:last.cm,'aria-label':tr('总宽 (cm)')});
  const wrap=choice(tr('换行方式'),[['start',tr('箭头放在行首')],['end',tr('箭头放在行尾')],['snake',tr('往返（蛇形）')],['keep',tr('保持现有行列')]],last.wrap);
  const align=choice(tr('对齐'),[['left',tr('左对齐')],['center',tr('居中')],['justify',tr('两端对齐')]],last.align);
  const multiple=route&&route.chains.length+route.rest.length>1;
  const parallel=choice(tr('独立路线'),[['stack',tr('分行排列')],['axis',tr('对齐首列箭头')],['row',tr('按栏宽并排')]],'stack');
  const compact=h('input',{type:'checkbox'});
  const own=h('span',{class:'own-width'},cm,' cm');
  const steps=route?.steps||1, long=steps>1;
  const foldable=route?.edges.some(e=>[...e.above,...e.below].some(c=>c.id&&foldText(doc,doc.texts.get(c.id),bl)));
  const wrapped=route?[h('label',{},tr('换行方式'),wrap),h('label',{},tr('对齐'),align)]:[];
  // The control displays centimetres. Keep the saved width in points when
  // accepting that rounded display, including a reopened journal preset.
  const priorCm=prior?.width==null?null:Number(ptToCm(prior.width).toPrecision(9));
  if(prior){
    gap.value=prior.gap;length.value=prior.length??'';wrap.value=prior.wrap;align.value=prior.align;
    width.value=prior.width==null?'none':'own';cm.value=priorCm??last.cm;
    for(const el of [gap,length,cm])syncNumber(el);
    parallel.value=prior.parallel;compact.checked=prior.compact;fold.checked=prior.fold;fill.checked=prior.fill;
  }
  const controls=h('div',{class:'grid-inputs'},
    h('label',{},tr('间距 (pt)'),gap),h('label',{},tr('箭长 (pt)'),length),
    route && h('label',{},tr('总宽'),width,own),
    ...wrapped,
    multiple&&h('label',{},tr('独立路线'),parallel),
    route?.rest.length>0&&h('label',{class:'check'},compact,tr('超宽时缩短分支间距')),
    (route?.missing>0||single?.missing>0) && h('label',{class:'check'},fill,tr('补齐加号')),
    foldable && h('label',{class:'check'},fold,tr('过长的条件折行')),
    (matched||prior?.ringAxis)&&h('label',{class:'check'},ringAxis,tr('对齐相同环系')),
    route&&route.only.atoms.size>0&&h('label',{class:'check live-layout'},live,tr('编辑后自动排版')),
    single?.hasNotes && h('label',{class:'check'},notes,tr('移动下方标注')));
  const status=h('div',{class:'grid-size',role:'status'});
  const scope=sel&&(single?.selected||route?.selected)?tr('选区'):tr('整个画布');
  const meta=h('div',{class:'grid-meta'},h('span',{},long?scope+'  '+tr('{0} 步',steps):scope),status);
  const image=h('img',{alt:tr('排版预览'),draggable:'false'});
  const error=h('p',{class:'err',role:'alert'});
  const body=h('div',{class:'structure-grid reaction-arrange'},controls,meta,h('div',{class:'grid-preview'},image,error));
  let plan, owner;
  const limit=()=>{
    if(width.value==='none')return Infinity;
    if(width.value!=='own')return cmToPt(width.value==='single'?cols[0]:cols[1]);
    return priorCm!==null&&numberValue(cm)===priorCm?prior.width:cmToPt(numberValue(cm));
  };
  const make=()=>{
    const auto=length.value==='' && !length.validity.badInput, arrow=auto?null:numberValue(length), max=route?limit():Infinity;
    if (single&&!(route&&(live.checked||doc.editRules?.locks||doc.editRules?.pins))) {
      let one=null, failed=null;
      try { one=planReaction(single,{gap:numberValue(gap),length:arrow,fill:fill.checked,notes:notes.checked,ringAxis:ringAxis.checked}); } catch(err) { failed=err; }
      length.placeholder=trimNum(one?.automatic??length.placeholder,1);
      if (one && one.box.x2-one.box.x1<=max+.5) return {...one,only:single.only,apply:()=>applyReaction(doc,one)};
      if (!route || !one && max===Infinity) throw failed||new Error(tr('排版范围过大，请减少结构数量或间距。'));
    } else length.placeholder=tr('自动');
    const opts={gap:numberValue(gap),length:arrow,width:max,wrap:wrap.value,align:align.value,fill:fill.checked,fold:fold.checked,parallel:parallel.value,compact:compact.checked,...(ringAxis.checked?{ringAxis:true}:{})};
    const p=planRoute(route,opts);
    return {...p,opts,only:route.only,route:true,apply:()=>applyRoute(doc,p)};
  };
  const draw=()=>{
    if (!owner || ui.modal!==owner) return;
    plan=null;
    own.hidden=width.value!=='own';
    try {
      if (ui.doc!==doc) throw new Error(tr('文档已变化，请重新打开'));
      const result=make(), b=result.box;
      image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgDocument(result.preview.items,b,{margin:5}));
      const size=fmt(ptToCm(b.x2-b.x1))+' × '+fmt(ptToCm(b.y2-b.y1))+'\u00a0cm';
      const over=result.route && !result.fits;
      // one step in one row has nothing to break or to align
      for (const el of wrapped) el.hidden=!long&&!result.route;
      status.replaceChildren(...(result.rows>1?[tr('{0} 行',result.rows)+'  ']:[]),size,...(over?['  ',h('span',{class:'over'},result.kept?tr('超出总宽（分支路线不换行）'):tr('超出总宽'))]:[]));
      if(result.route && result.rows>1 && ['start','end'].includes(wrap.value))
        status.append('  '+tr('请核对跨行的反应步骤。'));
      if(result.axisSkipped)status.append('  '+tr('栏宽不足，已分行排列'));
      if(result.tightened)status.append('  '+tr('已缩短分支间距'));
      image.hidden=false;error.hidden=true;error.textContent='';
      plan=result;
    } catch (err) {
      error.textContent=err.message;error.hidden=false;image.hidden=true;status.textContent='';
    }
    owner.dlg._primary.disabled=!plan;
  };
  const accept=()=>{
    if (!plan || ui.doc!==doc || (route||single).version!==doc.version) { draw();return false; }
    if (route) Object.assign(last,{wrap:wrap.value,align:align.value,width:width.value,cm:numberValue(cm)||last.cm});
    let texts;
    ui.app.history.run(()=>{
      ui.app.history.pending.skipLayout=true;
      texts=plan.apply();
      if(route&&(live.checked||prior))rememberLayout(doc,{...plan.only,texts},live.checked?plan.opts:null);
    });
    if(ui.doc!==doc)return false;
    ed.clearSelection(false);
    for (const [key,ids] of Object.entries({...plan.only,texts})) for (const id of ids) ed.sel[key].add(id);
    ed.selectionChanged();ed.requestRender();ed.revealBox(plan.box,36);
  };
  ui.openModal(long?tr('整理反应路线'):tr('整理反应式'),body,[{label:tr('取消')},{label:tr('应用排版'),primary:true,run:accept}],{wide:true});
  owner=ui.modal;
  controls.addEventListener('input',draw);draw();
}
