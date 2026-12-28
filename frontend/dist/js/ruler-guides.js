// Reference lines belong to a tab, not to its serialized chemistry or
// drawing history. Keep an uncommitted drag separate from the saved lines.
import {tr} from './locale-core.js';
import {PT_PER_CM} from './util.js';
import {selectionInk} from './arrange.js';

const tables=new WeakMap();
const MAX=64;
const axisName=a=>a==='x'?tr('垂直'):tr('水平');
const finite=v=>Number.isFinite(v)&&Math.abs(v)<1e7;
const round=v=>Number(v.toFixed(4));
export class RulerGuides{
  constructor(ed,el,width){
    this.ed=ed;this.width=width;
    this.layer=el('g',{class:'paper-guides','pointer-events':'none','aria-hidden':'true'});
    ed.svg.prepend(this.layer);
  }
  get state(){
    const {history}=this.ed;
    if(!history)return {lines:[],hidden:true,locked:true};
    if(!tables.has(history))tables.set(history,{lines:[],hidden:false,locked:false});
    return tables.get(history);
  }
  get visible(){
    const s=this.state;return s.hidden?[]:s.lines;
  }
  refresh(){this.ed.requestOverlay();this.ed.onViewChange?.();}
  set(flag){
    const s=this.state;s[flag]=!s[flag];this.refresh();
  }
  replace(lines){
    const actual=[];
    for(const {axis,value} of lines){
      if(!['x','y'].includes(axis)||!finite(value))return false;
      if(!actual.some(p=>p.axis===axis&&Math.abs(p.value-value)<1e-6))actual.push({axis,value});
    }
    if(actual.length>MAX){this.ed.app.ui.toast(tr('最多可设置 {0} 条参考线',MAX),'info');return false;}
    Object.assign(this.state,{lines:actual,hidden:false});
    this.refresh();return true;
  }
  hit(p,ink){
    const e=this.ed,area=e.app.settings.rulers?this.width:0;
    if(e.tool.kind!=='select'||e.tiltMode||this.state.locked)return null;
    if(p.x<area||p.y<area){
      if(p.x<area&&p.y<area)return null;
      return {axis:p.x<area?'x':'y',fresh:true};
    }
    if(ink||e.hasSelection()&&e.inSelectionFrame(p))return null;
    let best=null,delta=4.25;
    for(const line of this.visible){
      const d=Math.abs(e.pan[line.axis]+e.zpx*line.value-p[line.axis]);
      if(d<delta){best=line;delta=d;}
    }
    return best;
  }
  start(event,ref,p,sp){
    const e=this.ed;
    if(ref.fresh&&this.state.lines.length>=MAX){
      e.app.ui.toast(tr('最多可设置 {0} 条参考线',MAX),'info');return;
    }
    const origin=ref.fresh?p:{...p,[ref.axis]:ref.value};
    e.svg.setPointerCapture(event.pointerId);
    e.drag={kind:'rulerGuide',ref,pointerId:event.pointerId,start:p,startScreen:sp,origin,moved:false};
  }
  drag(d,move){
    const {axis}=d.ref;
    d.value=d.origin[axis]+move[axis];
    const p=this.ed.toScreen(d.pointer),area=this.ed.app.settings.rulers?this.width:0;
    d.remove=p.x<area||p.y<area||p.x>=this.ed.svg.clientWidth||p.y>=this.ed.svg.clientHeight;
    delete move.guides[axis==='x'?'y':'x'];
    if(d.remove)move.guides={};
    this.ed.requestOverlay();
  }
  finish(d){
    if(!d.moved||!finite(d.value))return;
    const lines=this.state.lines.filter(g=>g!==d.ref);
    if(!d.remove)lines.push({axis:d.ref.axis,value:d.value});
    if(!d.remove||!d.ref.fresh)this.replace(lines);
  }
  remove(line){if(!this.state.locked&&!line.fresh)this.replace(this.state.lines.filter(x=>x!==line));}
  fromSelection(edge){
    const e=this.ed;
    if(!e.hasSelection()||e.drag||this.state.locked)return;
    const box=selectionInk(e.doc,e.currentScene(),{atoms:e.selectedAtomIds(),texts:e.sel.texts,arrows:e.sel.arrows,graphics:e.sel.graphics});
    if(!box)return;
    const lines=[...this.state.lines];
    for(const axis of ['x','y']){
      const a=box[axis+'1'],b=box[axis+'2'];
      for(const value of edge?[a,b]:[(a+b)*.5])lines.push({axis,value});
    }
    this.replace(lines);
  }
  render(){
    const e=this.ed,d=e.drag?.kind==='rulerGuide'&&e.drag.moved?e.drag:null;
    if(!this.visible.length&&!d){if(this.key)this.layer.replaceChildren();this.key='';return;}
    const w=e.svg.clientWidth,h=e.svg.clientHeight,area=e.app.settings.rulers?this.width:0;
    const lines=this.visible.filter(line=>line!==d?.ref);
    if(d&&!d.remove&&finite(d.value))lines.push({axis:d.ref.axis,value:d.value,live:true});
    const html=[];
    for(const line of lines){
      const {axis,value}=line,live=line.live||e.drag?.placement?.guides?.[axis]?.pin===line;
      const p=Math.floor(e.pan[axis]+e.zpx*value)+.5;
      if(p<area||p>(axis==='x'?w:h))continue;
      const vertical=axis==='x';
      const path=vertical?'M'+p+' '+area+'V'+h:'M'+area+' '+p+'H'+w;
      html.push('<path class="ruler-guide'+(live?' dragging':'')+'" data-axis="'+axis+'" d="'+path+'"/>');
      if(line.live){
        const relative=value-(e.aids.origin?.[axis]||0),pt=e.app.settings.rulerPoints;
        const label=Number((relative/(pt?1:PT_PER_CM)).toFixed(pt?2:3))+(pt?' pt':' cm');
        const cursor=e.toScreen(d.pointer),width=label.length*6.8+16;
        const x=Math.max(area+2,Math.min(cursor.x+12,w-width-5));
        const y=Math.max(area+2,Math.min(cursor.y-30,h-26));
        html.push('<g transform="translate('+x+','+y+')"><rect width="'+width+'" height="21" rx="5"/><text x="'+(width/2)+'" y="14.5" text-anchor="middle">'+label+'</text></g>');
      }
    }
    const key=html.join('');
    if(key!==this.key)this.layer.innerHTML=key;
    this.key=key;
  }
}
export function guideCommands(ui,h,check){
  const e=ui.ed,manager=e.aids.manual;
  const s=manager.state,empty=!s.lines.length;
  return [
    {label:tr('管理参考线')+'…',search:'guide ruler positions 位置',run:()=>showGuides(ui,h)},
    {label:tr('按选区边界添加'),disabled:s.locked||!e.hasSelection(),run:()=>manager.fromSelection(true)},
    {label:tr('按选区中心添加'),disabled:s.locked||!e.hasSelection(),run:()=>manager.fromSelection(false)},
    '-',
    {label:tr('显示参考线'),checked:!s.hidden,iconHtml:check(!s.hidden),run:()=>manager.set('hidden')},
    {label:tr('锁定参考线'),checked:s.locked,iconHtml:check(s.locked),run:()=>manager.set('locked')},
    {label:tr('清空参考线'),disabled:s.locked||empty,run:()=>manager.replace([])}
  ];
}
function showGuides(ui,h){
  const {app,ed}=ui,manager=ed.aids.manual;
  if(ui.modal||ed.drag)return;
  const scope=manager.state,pt=app.settings.rulerPoints,unit=pt?'pt':'cm',factor=pt?1:PT_PER_CM;
  const origin=ed.aids.origin||{x:0,y:0};
  const rows=h('div',{class:'manual-guide-list'}),inputs=[];
  const err=h('div',{class:'warntext',role:'alert'});
  const add=h('button',{type:'button',class:'btn small',disabled:scope.locked},tr('添加参考线'));
  function insert(p){
    const axis=h('select',{'aria-label':tr('方向'),disabled:scope.locked},
      ['y','x'].map(axis=>h('option',{value:axis},axisName(axis))));
    axis.value=p.axis;
    const address=tr('位置')+' ('+unit+')';
    const input=h('input',{type:'text',inputmode:'decimal',maxlength:18,'aria-label':address,
      value:round((p.value-origin[p.axis])/factor),disabled:scope.locked});
    const item={axis,input,p,original:input.value};
    const remove=h('button',{class:'btn small',type:'button',disabled:scope.locked,onclick:()=>{
      inputs.splice(inputs.indexOf(item),1);
      row.remove();add.disabled=false;add.focus();
    }},tr('移除'));
    const row=h('div',{},axis,input,h('span',{},unit),remove);
    rows.append(row);inputs.push(item);add.disabled=scope.locked||inputs.length>=MAX;
  }
  for(const p of scope.lines)insert(p);
  add.onclick=()=>{
    insert({axis:'y',value:ed.viewCenterDoc().y});inputs.at(-1).input.select();
  };
  const body=h('div',{class:'manual-guide-editor'},rows,add,err);
  if(scope.locked)err.textContent=tr('参考线已锁定');
  return ui.openModal(tr('管理参考线'),body,[{label:tr('关闭')},...(!scope.locked?[{label:tr('应用'),primary:true,run:()=>{
    if(scope!==manager.state||scope.locked)return false;
    const lines=[];
    for(const {axis,input,p,original} of inputs){
      const k=axis.value,v=input.value.trim().replace(',','.');
      const n=/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v)?Number(v):NaN;
      const value=k===p.axis&&input.value===original?p.value:origin[k]+factor*n;
      if(!finite(value)){input.select();err.textContent=tr('请输入有效位置');return false;}
      lines.push({axis:k,value});
    }
    return manager.replace(lines);
  }}]:[])]);
}
