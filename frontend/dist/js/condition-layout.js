// Reuse the reaction planners on a private draft. This shortcut only covers
// complete steps; a selection within a larger route still uses the dedicated
// layout dialog. No component identities or worksheet links are rewritten.
import {tr} from './locale-core.js';
import {cmToPt,ptToCm,fmt} from './util.js';
import {applyConditions} from './condition-format.js';
import {reactionSource,planReaction,applyReaction} from './reaction-arrange.js';
import {routeSource} from './route-source.js';
import {planRoute,applyRoute} from './route-layout.js';
import {buildScene} from './render.js';
import {svgDocument} from './svgout.js';

function route(doc,scene){
  const src=routeSource(doc,scene);
  if(src.fixed.length||src.steps!==doc.arrows.size||src.only.atoms.size!==doc.atoms.size||src.nodes.some(n=>n.empty))
    throw Error(tr('请重新整理反应式以更新关联。'));
  return src;
}

function source(doc,scene){
  if(doc.arrows.size===1){
    let one;
    try{one=reactionSource(doc,scene);}
    catch(error){
      if(error instanceof TypeError||error instanceof ReferenceError)throw error;
    }
    if(one&&!one.fixed.length)return {one};
  }
  return {many:route(doc,scene)};
}

// Retain the route planner’s vertical, diagonal and reversed arrangements. Permit
// automatic wrapping in ordinary left-to-right rows, within the style width.
function reflow(doc,scene){
  const {one,many}=source(doc,scene);
  const width=cmToPt(doc.style.columns?.[1]||17);
  const opts={gap:Math.max(4,Math.round(doc.style.bondLength*.6)),ringAxis:true,width,fold:false};
  let plan=one?planReaction(one,opts):planRoute(many,{...opts,wrap:'keep'});
  let put=one?applyReaction:applyRoute;
  if(plan.box.x2-plan.box.x1>width+1e-7&&[...doc.arrows.values()].every(r=>r.x2>r.x1&&Math.abs(r.y2-r.y1)<.01)){
    const fit=planRoute(many||route(doc,scene),{...opts,wrap:'start',feedBreak:true});
    if(fit.box.x2-fit.box.x1<plan.box.x2-plan.box.x1){plan=fit;put=applyRoute;}
  }
  if(plan.texts.some(p=>p.side&&p.side!==doc.texts.get(p.id)?.arrowAnchor?.side))
    throw Error(tr('请重新整理反应式以更新关联。'));
  const b=plan.box;
  const summary=fmt(ptToCm(b.x2-b.x1))+' × '+fmt(ptToCm(b.y2-b.y1))+'\u00a0cm';
  return {plan,put,summary,over:b.x2-b.x1>width+1e-7};
}

// A multi-row scheme can be unreadable at thumbnail size. The same preview
// toggles between fit and a scrollable detail view, centred on the clicked
// point. No second dialog, draft, or rasterisation is needed.
function zoomPreview(area){
  const image=area.querySelector('img');
  let enlarged=false;
  function size(){
    if(!enlarged||!image.naturalWidth)return;
    const w=image.naturalWidth,h=image.naturalHeight;
    // Fit a normal column to the available width, including on hosts with
    // permanent scrollbars. For wide, shallow drawings, keep real zoom.
    const fit=Math.max(1,area.clientWidth-16)/w,limit=16384/Math.max(w,h);
    const scale=Math.min(2,Math.max(.85,fit,1.2*Math.min(1,fit,96/h)),limit);
    image.style.width=scale===fit?'100%':Math.max(1,Math.round(scale*w))+'px';
  }
  function set(active){
    enlarged=active;
    const label=active?tr('适合窗口'):tr('放大');
    area.title=label;
    area.setAttribute('aria-label',image.alt+' '+label);
    Object.assign(area.style,{
      cursor:active?'zoom-out':'zoom-in',display:active?'flex':'',overflow:active?'auto':'',minHeight:active?'114px':'',
      height:active?'auto':'',maxHeight:active?'min(42vh,320px)':'',width:'100%'
    });
    Object.assign(image.style,{
      maxWidth:active?'none':'',maxHeight:active?'none':'',margin:active?'auto':'',flexShrink:active?'0':'',width:''
    });
    size();
  }
  function toggle(ev){
    if(!image.hasAttribute('src'))return;
    const b=image.getBoundingClientRect(),fraction=(v,p,s)=>Math.max(0,Math.min(1,(v-p)/s));
    const x=ev&&b.width?fraction(ev.clientX,b.left,b.width):.5;
    const y=ev&&b.height?fraction(ev.clientY,b.top,b.height):.5;
    set(!enlarged);
    if(enlarged){
      area.scrollLeft=image.clientWidth*x-area.clientWidth/2;
      area.scrollTop=image.clientHeight*y-area.clientHeight/2;
      area.scrollIntoView({block:'nearest'});
    }
  }
  area.setAttribute('role','button');area.tabIndex=0;
  image.addEventListener('load',size);
  area.addEventListener('click',e=>toggle(e.detail?e:null));
  area.addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229||!['Enter',' '].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    if(!e.repeat)toggle();
  });
  set(false);
}

// Geometry for a whole route can take longer than a frame. During typing,
// coalesce only the expensive preview. The first valid edit, changing an
// option, and the submit handler still read the current fields synchronously.
export function conditionPreview(ui,content,layout,draw){
  const preview=content.querySelector('.xprev');
  zoomPreview(preview);
  let timer;
  function refresh(){
    clearTimeout(timer);
    preview.removeAttribute('aria-busy');
    draw();
  }
  content.addEventListener('input',event=>{
    const modal=ui.modal;
    if(!event.inputType||!layout?.querySelector('input').checked||modal?.dlg._primary.disabled){
      refresh();return;
    }
    clearTimeout(timer);
    preview.setAttribute('aria-busy','true');
    timer=setTimeout(()=>{
      if(ui.modal===modal&&content.isConnected)refresh();
    },80);
  });
  return refresh;
}

export function conditionLayout(ui,h,arrows,checkPreview){
  const {doc,app}=ui;
  const ready=()=>!app.history.hidden&&!doc.editRules&&!doc.regions.length&&
    doc.atoms.size>1&&doc.arrows.size===arrows.length&&arrows.every(r=>doc.arrows.get(r.id)===r);
  if(!ready())return {};
  const used=new Set();
  for(const id of doc.arrowCaptions){
    const t=doc.texts.get(id);
    if(!t?.arrowAnchor||t.grp||t.gen||t.panelFor)return {};
    const k=t.arrowAnchor.id+':'+t.arrowAnchor.side;
    if(used.has(k))return {};
    used.add(k);
  }
  const check=h('input',{type:'checkbox'});
  const control=h('label',{class:'check condition-layout'},check,tr('同时整理反应式'));
  let known=false;
  function prepare(plans){
    if(!known){
      known=true;
      try{source(doc,ui.ed.currentScene());}
      catch(error){
        if(error instanceof TypeError||error instanceof ReferenceError)throw error;
        control.hidden=true;
      }
    }
    if(control.hidden||!check.checked)return null;
    if(!ready())throw Error(tr('图稿已更改，请重新打开反应条件。'));
    const d=doc.clone(),edits=plans.filter(p=>Object.keys(p.values).length);
    if(edits.length)applyConditions(d,edits.map(e=>({
      arrow:d.arrows.get(e.arrow.id),values:e.values,
      old:Object.fromEntries(Object.entries(e.old).map(([side,t])=>[side,d.texts.get(t.id)]))
    })));
    const {plan,put,summary,over}=reflow(d,buildScene(d));
    checkPreview(d,plan.preview);
    const version=d.version;
    if(!edits.length)put(d,plan);
    return {
      box:plan.box,changed:d.version!==version,over,
      summary:over?summary+'  '+tr('超出总宽'):summary,
      preview:()=>({image:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
        svgDocument(plan.preview.items,plan.box,{margin:5})),wide:false}),
      commit(){
        if(edits.length)applyConditions(doc,edits);
        put(doc,plan);
      }
    };
  }
  return {control,prepare};
}
