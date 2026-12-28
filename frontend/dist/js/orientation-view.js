import {numberValue} from './numeric-field.js';
import {tr} from './locale-core.js';
import {orientationPlan,rotateDrawing,noteTurn,repeatedAngle} from './drawing-orientation.js';
import {lockChanged} from './edit-rules.js';
import {makeSvg} from './exporter.js';
import {buildScene} from './render.js';
import {activeBranch} from './branch-edit.js';
import {chosenPivot} from './rotation-pivot.js';

function selection(ui){
  const {ed}=ui;
  if(ed.drag||ed.tiltMode||ed.editing||ui.editLocked||ed.history.pending||activeBranch(ed))return null;
  const plan=orientationPlan(ui.doc,ed.sel);
  const pivot=chosenPivot(ed);
  if(plan&&pivot){
    plan.pivot=pivot;
    // A common centre rotates a collection as a single object.
    if(plan.fragments.length>1)plan.axis=false;
  }
  return plan;
}

function commit(ui,plan,mode,value){
  const {app,ed,doc}=ui;
  let delta;
  const changed=app.history.run(()=>rotateDrawing(doc,plan,mode,value,angle=>{delta=angle;}));
  ed.requestRender();
  if(changed){noteTurn(app.history,delta);ui.refresh();}
  return changed;
}

export function repeatTurn(ui){
  const angle=repeatedAngle(ui.ed.history);
  const plan=angle!=null&&selection(ui);
  if(!plan||ui.modal)return false;
  try{commit(ui,plan,'turn',angle);}catch(error){ui.toast(error.message,'info');}
  return true;
}
export function repeatTurnCommand(ui){
  const angle=repeatedAngle(ui.ed.history);
  return {label:tr('重复旋转')+(angle==null?'':' ('+Number(angle.toFixed(2))+'°)'),key:ui.views?.keys?.F4?'':'F4',
    disabled:angle==null||!selection(ui),run:()=>repeatTurn(ui)};
}

function quick(ui,goal){
  if(ui.modal)return;
  const plan=selection(ui);
  if(!plan?.axis)return;
  try{commit(ui,plan,'axis',goal);}
  catch(e){ui.toast(e.message,'info');}
}

export function rotationCommand(ui,h){
  return {label:tr('精确旋转')+'…',icon:'rotateAngle',key:'Ctrl+R',disabled:!selection(ui),
    search:'rotate structure align bond angle parallel horizontal vertical 角度 水平 垂直 平行 定向',
    run:()=>showRotation(ui,h)};
}

// Common directions are direct actions. Keep the same command and
// preview for other angles, however the user gets here.
export function rotationStrip(ui,h){
  if(!selection(ui)?.axis)return null;
  const title=tr('旋转结构');
  const row=h('div',{class:'axis-turn',role:'group','aria-label':title},
    h('span',{},title));
  for(const [dir,label,goal] of [['h',tr('水平'),0],['v',tr('垂直'),90],['angle',tr('角度')+'…',null]]){
    const button=h('button',{type:'button','data-dir':dir,'aria-label':label,
      title:goal==null?tr('精确旋转')+' (Ctrl+R)':label+' ('+goal+'°)\n'+tr('以所选键或两原子的连线为准')},
      goal==null?label:h('span',{class:'axis-name'},label));
    if(goal!=null)button.append(h('span',{class:'axis-degrees','aria-hidden':'true'},goal+'°'));
    button.addEventListener('click',()=>goal==null?showRotation(ui,h):quick(ui,goal));
    row.append(button);
  }
  return row;
}

export function showRotation(ui,h){
  const {app,doc,ed}=ui;
  if(ui.modal||ui.editLocked||ed.drag||app.history.pending||ed.editing||ed.tiltMode)return;
  const plan=selection(ui);
  if(!plan)return ui.toast(tr('请选择一根键、同一结构中的两个原子或完整结构。'),'info');
  const state=app.documentState(),original=JSON.parse(JSON.stringify(doc.toJSON()));
  const affected=new Set(plan.fragments.flatMap(p=>p.ids));
  const scope={atoms:affected,bonds:new Set(doc.bondsWithin(affected).map(b=>b.id)),
    arrows:new Set(),graphics:new Set(),texts:new Set()};
  const title=tr('精确旋转');
  const select=h('select',{'aria-label':title});
  if(plan.axis)select.append(h('option',{value:'axis'},tr('指定方向')));
  select.append(h('option',{value:'turn'},tr('顺时针旋转')));
  if(plan.axis&&plan.fragments.length>1&&plan.fragments.every(p=>p.count===1))
    select.append(h('option',{value:'parallel'},tr('与第一根键平行')));
  const input=h('input',{type:'number','data-turn-angle':'',min:-360,max:360,step:'any',value:plan.axis?0:15,'aria-label':tr('角度 (°)')});
  const field=h('label',{},input,'°');
  const controls=h('div',{class:'fine-row'},select,field);
  const preview=h('div',{class:'fine-preview'});
  let pivotRow=null;
  // Sort ends visually, never by the order in which a file stores a bond.
  // The chosen end is fixed for this command only.
  if(plan.axis&&plan.fragments.length===1&&!plan.pivot){
    const part=plan.fragments[0];
    const [a,b]=part.refs.map(id=>doc.atoms.get(id));
    const horiz=Math.abs(a.x-b.x)>=Math.abs(a.y-b.y);
    const order=horiz?'x':'y';
    const label=tr('旋转中心'), pins=new Set(doc.editRules?.pins||[]);
    const ends=[a,b].sort((p,q)=>p[order]-q[order]);
    const buttons=h('div',{class:'pivot-options',role:'group','aria-label':label});
    pivotRow=h('div',{class:'pivot-row'},h('span',{},label),buttons);
    const labels=horiz?[tr('左侧'),tr('右侧')]:[tr('上方'),tr('下方')];
    for(const [i,node] of [null,...ends].entries()){
      const button=h('button',{type:'button','aria-pressed':i?'false':'true',
        'data-pivot':String(i)},i?labels[i-1]:tr('自动'));
      button.disabled=!!node && part.ids.some(id=>pins.has(id)&&id!==node.id);
      button.addEventListener('click',()=>{
        if(!valid())return refresh();
        for(const b of buttons.children)b.setAttribute('aria-pressed',String(b===button));
        plan.pivot=node?{x:node.x,y:node.y,atom:node.id}:null;
        refresh();
      });
      buttons.append(button);
    }
  }
  const status=h('div',{class:'fine-note',role:'status'});
  const request=()=>[select.value,select.value==='parallel'?0:numberValue(input)];
  const valid=()=>app.documentCurrent(state)&&!ui.editLocked&&!ed.drag&&!app.history.pending;
  ui.openModal(title,h('div',{class:'fine-edit precise-turn'},controls,pivotRow,preview,status),[
    {label:tr('取消')},{label:tr('应用'),primary:true,run:()=>{
      if(!valid()){status.textContent=tr('文档已变化，请重新打开');return false;}
      if(owner.dlg._primary.disabled)return false;
      try{return commit(ui,plan,...request());}catch(e){status.textContent=e.message;return false;}
    }}
  ]);
  const owner=ui.modal;
  function refresh(){
    if(ui.modal!==owner)return;
    owner.dlg._primary.disabled=true;
    status.textContent=select.value==='axis'?tr('从水平向右顺时针计角，取最近的平行方向。'):'';
    field.hidden=select.value==='parallel';
    try{
      if(!valid())throw Error(tr('文档已变化，请重新打开'));
      const draft=doc.clone(),changed=rotateDrawing(draft,plan,...request());
      if(lockChanged(draft,original,doc.editRules?.locks)||lockChanged(draft,original,app.history.hidden))
        throw Error(tr('选区包含锁定或隐藏的对象。'));
      if(doc.editRules?.pins?.some(i=>{
        const a=doc.atoms.get(i),b=draft.atoms.get(i);
        return a&&(!b||Math.hypot(a.x-b.x,a.y-b.y)>1e-7);
      }))throw Error(tr('锁定位置冲突，请调整间距或解除锁定。'));
      let svg=makeSvg(draft,scope,{mono:!doc.settings.atomColors,margin:plan.pivot?4:2});
      if(svg&&plan.pivot){
        // This cue exists only inside the preview image.
        const {x,y}=plan.pivot;
        const r=Math.max(2.2,doc.style.bondLength*.21);
        const stamped=plan.pivot.atom!=null&&buildScene(draft).labels.get(plan.pivot.atom);
        const b=stamped&&!stamped.hidden&&stamped.box;
        const shape=b?`rect x="${b.x1-1.2}" y="${b.y1-1.2}" width="${b.x2-b.x1+2.4}" height="${b.y2-b.y1+2.4}" rx="1.2"`:
          `circle cx="${x}" cy="${y}" r="${r}"`;
        const cue=`<${shape} fill="none" stroke="#096c76" stroke-width=".65"/>`;
        svg=svg.replace(/<\/svg>\s*$/,cue+'</svg>');
      }
      if(!svg)throw Error(tr('请选择一个完整结构。'));
      preview.replaceChildren(h('img',{alt:title,src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}));
      owner.dlg._primary.disabled=!changed;
    }catch(e){
      preview.replaceChildren(h('span',{role:'status',class:'fine-warning'},e.message));
    }
  }
  input.addEventListener('input',refresh);
  select.addEventListener('change',refresh);
  refresh();input.focus();input.select();
}
