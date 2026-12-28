import {tr, gap} from './i18n.js';
import {svg,blue} from './research-ui.js';
import {scatter,sticks} from './spectrum-plot.js';

const icons={
 zoom:'M3 3h4M3 3v4M17 3h-4M17 3v4M3 17h4M3 17v-4M17 17h-4M17 17v-4M7 10h6M10 7v6',
 pan:'M10 2v16M2 10h16M7 5l3-3 3 3M7 15l3 3 3-3M5 7l-3 3 3 3M15 7l3 3-3 3',
 distance:'M3 4v12M17 4v12M4 10h12M7 7l-3 3 3 3M13 7l3 3-3 3',
 interval:'M3 3v14M17 3v14M6 15h2v-5h4V5h2',
 plus:'M4 10h12M10 4v12',minus:'M4 10h12',
 back:'M4 8h8a5 5 0 0 1 0 10H8M8 4L4 8l4 4',
 forward:'M16 8H8a5 5 0 0 0 0 10h4M12 4l4 4-4 4',
 labels:'M2 4h7l9 9-5 5-11-11zM6 7h.4',
};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const place=(point,f)=>point.toFixed(f);

export function plotTools({h,chart,bar,readout,reset,dim,mass,key,modeName,xPlaces,valid,pick,mhz,width,live,profile=0,overlay=null,curves=null,guides=[],previous}) {
  let band=null,active,selected=null,secondary=false,tool='zoom',drag=null,interval=null;
  let labelsOn=previous?.labelsOn??true,scale=previous?.scale??1;
  const undo=previous?.undo.slice()||[],redo=previous?.redo.slice()||[];
  // Each trace carries its own x position, but both refer back to the
  // same assigned site. Guide lines are not predicted peaks.
  const hits=[];
  if(curves){
    for(const secondary of [false,true])for(const p of secondary?curves.secondary:curves.primary)
      hits.push({row:curves.sites[p.index],x:p.x,secondary});
  }else{
    for(const row of valid)hits.push({row,x:row.x,secondary:false});
    if(overlay)for(const row of valid)if(Number.isFinite(row.reference))hits.push({row,x:row.reference,secondary:true});
  }
  const buttons={},sep=()=>bar.append(h('span',{class:'sp-sep'}));
  function button(name,label,fn) {
    const el=h('button',{type:'button',class:'sp-tool','data-tool':name,title:label,'aria-label':label,onclick:fn},
      svg('svg',{viewBox:'0 0 20 20',width:17,height:17,'aria-hidden':true},svg('path',{
        d:icons[name],fill:'none',stroke:'currentColor','stroke-width':1.55,'stroke-linecap':'round','stroke-linejoin':'round'})));
    buttons[name]=el;bar.append(el);return el;
  }
  function choose(id) {
    tool=id; interval=null;
    if(active) {
      const layer=active.plot.querySelector('[data-transient]');
      if(layer){layer.replaceChildren();delete layer.dataset.locked;}
    }
    for(const k of ['zoom','pan','distance','interval'])buttons[k]?.setAttribute('aria-pressed',k===tool?'true':'false');
    chart.dataset.tool=id;
    readout.textContent='';
  }
  bar.replaceChildren();readout.textContent='';
  button('zoom',tr('框选放大'),()=>choose('zoom')).title=tr('拖动框选，滚轮缩放');
  button('pan',tr('平移'),()=>choose('pan')).title=tr('平移 · Shift + 拖动');
  button('distance',tr('两点测距'),()=>choose('distance'));
  if(!dim&&!mass)button('interval',tr('区间峰统计'),()=>choose('interval'));
  sep();
  button('plus',tr('放大'),()=>zoom(.6));
  button('minus',tr('缩小'),()=>zoom(1/.6));
  button('back',tr('上一视野'),()=>travel(undo,redo));
  button('forward',tr('下一视野'),()=>travel(redo,undo));
  reset.title=tr('双击谱图恢复全谱');reset.hidden=false;reset.onclick=()=>apply(null,1);bar.append(reset);
  if(!dim) {
    sep();
    const labels=button('labels',tr('峰位标签'),()=>{labelsOn=!labelsOn;labels.setAttribute('aria-pressed',String(labelsOn));draw();});
    labels.setAttribute('aria-pressed',String(labelsOn));
  }
  choose(previous?.tool||'zoom');
  interval=previous?.interval?{...previous.interval}:null;
  const table=v=>{
    const n=(curves?curves.primary:valid).filter(a=>a.x>=v[0]&&a.x<=v[1]);
    return {n:n.length,sum:n.reduce((s,a)=>s+a.y,0),rows:n};
  };
  const formatPoint=(v,y)=>dim?('δ '+place(v,3)+' / '+place(y,3)+' ppm'):mass?[h('i',{},'m/z'),' '+place(v,xPlaces)]:
    'δ '+place(v,4)+' ppm'+(mhz?'   ·   '+place(v*mhz,2)+' Hz':'');
  function constrain(view){
    const full=active.full;
    const out=[];
    for(let i=0;i<full.length;i+=2){
      const w=Math.min(full[i+1]-full[i],Math.max(mass?.00004:.001,view[i+1]-view[i]));
      const lo=clamp(view[i],full[i],full[i+1]-w);
      out.push(lo,lo+w);
    }
    return out.every((t,i)=>Math.abs(t-full[i])<1e-10)?null:out;
  }
  function travel(from,to) {
    if(!live()||!from.length)return;
    to.push({band,scale});
    const target=from.pop();
    band=target.band&&constrain(target.band);
    scale=target.scale;
    draw();
  }
  function apply(view,nextScale=scale) {
    if(!live())return;
    const next=view&&constrain(view);
    if(JSON.stringify(next)!==JSON.stringify(band)||nextScale!==scale){
      undo.push({band,scale});redo.length=0;
      if(undo.length>40)undo.shift();
    }
    band=next;scale=nextScale;draw();
  }
  function zoom(factor,origin=null){
    const next=[];
    for(let i=0;i<active.range.length;i+=2) {
      const lo=active.range[i],hi=active.range[i+1],p=origin?.[i/2]??(lo+hi)/2;
      next.push(p+(lo-p)*factor,p+(hi-p)*factor);
    }
    apply(next);
  }
  function focusPeak(a,reference=false) {
    const delta=reference?a?.reference:a?.x;
    if(!live()||!Number.isFinite(delta))return;
    let x=mass?Math.min(.6,Math.max(.014,delta/(profile||a.resolvingPower||10000)*9)):key==='1H'||dim?.26:3.2;
    if(curves&&a.couplings?.length){
      const half=a.couplings.reduce((s,g)=>s+g.n*g.hz,0)/2;
      x=Math.max((half+Math.max(3,half*.45,width*3))/mhz,.003);
    }
    const y=key==='COSY'?.26:4;
    apply(dim?[a.x-x,a.x+x,a.y-y,a.y+y]:[delta-x,delta+x]);pick(a,true,reference);
  }
  function size(){
    const css=getComputedStyle(chart);
    const w=chart.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
    const h=chart.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom);
    return {width:Math.max(280,Math.round(w)),h:Math.max(112,Math.round(h))};
  }
  // Render axes at the actual size of the panel. Export has its own fixed
  // page geometry and uses the same ppm range, scale, labels and selection.
  function render(dims){
    const frame=dim?scatter(valid,()=>{},key,band,dims):sticks(valid,()=>{},{mass,places:xPlaces,
      label:mass?'m/z':'δ '+modeName+' / ppm',band,labelsOn,overlay,curves,guides,profile,linewidth:width&&mhz?width/mhz:0,scale,...dims});
    if(selected)frame.select(selected,secondary);
    return frame;
  }
  function resize(){
    if(!live()||!active||drag)return;
    const box=active.plot.viewBox.baseVal,s=size();
    if(box.width!==s.width||box.height!==s.h)draw(true);
  }
  function projection({x0,x1,y0,y1,range:[lo,hi,low,high]}) {
    const mapX=v=>mass?x0+(v-lo)/(hi-lo)*(x1-x0):x1-(v-lo)/(hi-lo)*(x1-x0);
    const mapY=v=>y0+(v-low)/(high-low)*(y1-y0);
    return {mapX,mapY,at:(v,w)=>({x:mapX(v),y:dim?mapY(w):y0,v,w})};
  }
  function paint(cursor,{x0,x1,y0,y1},p,other) {
    cursor.replaceChildren();
    if(other)cursor.append(svg('rect',{x:Math.min(other.x,p.x),width:Math.abs(other.x-p.x),
      y:dim?Math.min(p.y,other.y):y0,height:dim?Math.abs(other.y-p.y):y1-y0,fill:'#adc8e2','fill-opacity':.28}));
    for(const q of other?[p,other]:[p]){
      cursor.append(svg('line',{x1:q.x,x2:q.x,y1:y0,y2:y1,stroke:blue,'stroke-width':1,'stroke-dasharray':'3 3'}));
      if(dim)cursor.append(svg('line',{x1:x0,x2:x1,y1:q.y,y2:q.y,stroke:blue,'stroke-width':1,'stroke-dasharray':'3 3'}));
    }
  }
  function exportPlot() {
    // Reproject committed measurements at export resolution. Hover cursors
    // and in-progress gestures belong to the interactive view only.
    const frame=render({width:810,h:274});
    const {plot}=frame;
    plot.querySelectorAll('[data-peak]').forEach(e=>e.remove());
    if(interval){
      const {at}=projection(frame),{from,to,fromY,toY,type}=interval;
      const layer=svg('g',{'data-measurement':type});
      paint(layer,frame,at(from,fromY),at(to,toY));
      plot.insertBefore(layer,plot.firstChild);
    }
    return plot;
  }
  function draw(resizing=false) {
    if(!live())return;
    drag=null;
    if(!resizing){interval=null;readout.textContent='';}
    readout.classList.remove('sp-secondary');
    active=render(size());
    if(previous){
      if(previous.band) {
        band=constrain(previous.band);
        if(band)active=render(size());
      }
      previous=null;
    }
    const {plot,x0,x1,y0,y1,range:r}=active;
    const [lo,hi,low,high]=r;
    const {mapX,mapY,at}=projection(active);
    chart.replaceChildren(plot);reset.disabled=!band&&scale===1;
    buttons.back.disabled=!undo.length;buttons.forward.disabled=!redo.length;
    const cursor=svg('g',{'pointer-events':'none','data-transient':'true'});
    plot.append(cursor);
    const point=e=>{
      const p=plot.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
      const pos=p.matrixTransform(plot.getScreenCTM().inverse());
      const x=clamp(pos.x,x0,x1),y=clamp(pos.y,y0,y1);
      const fx=(x-x0)/(x1-x0),v=lo+(mass?fx:1-fx)*(hi-lo);
      return {x,y,v,w:dim?low+(y-y0)/(y1-y0)*(high-low):0};
    };
    const near=p=>{
      let best=9,item=null;
      for(const a of hits) {
        if(a.x<lo||a.x>hi||dim&&(a.row.y<low||a.row.y>high))continue;
        const d=Math.hypot(p.x-mapX(a.x),dim?p.y-mapY(a.row.y):0);
        if (d<best){best=d;item=a;}
      }
      return item;
    };
    const snap=p=>{
      const a=near(p);
      return a?{x:mapX(a.x),v:a.x,y:dim?mapY(a.row.y):p.y,w:dim?a.row.y:0}:p;
    };
    const mark=(p,other=null)=>paint(cursor,active,p,other);
    const setReadout=(a,b,type)=>{
      const dx=Math.abs(a.v-b.v),dy=Math.abs(a.w-b.w);
      if(type==='interval'){
        const region=[Math.min(a.v,b.v),Math.max(a.v,b.v)],stats=table(region);
        readout.textContent=(curves?tr('相对积分 {0}',Number(stats.sum.toPrecision(3))):tr('{0} 峰 · {1} 个核',stats.n,stats.sum))+gap()+region.map(v=>v.toFixed(region[1]-region[0]<.1?4:2)).join(' – ')+' ppm';
        return;
      }
      if (mass) {
        readout.replaceChildren('Δ ',h('i',{},'m/z'),' '+place(dx,xPlaces));
        return;
      }
      readout.textContent=dim?'Δδ '+place(dx,3)+' / '+place(dy,3)+' ppm':
        'Δδ '+place(dx,4)+' ppm'+(mhz?'   ·   Δν '+place(dx*mhz,2)+' Hz':'');
    };
    if(interval && Math.min(interval.from,interval.to)>=lo && Math.max(interval.from,interval.to)<=hi){
      const a=at(interval.from,interval.fromY),b=at(interval.to,interval.toY);
      cursor.dataset.locked='true';
      mark(b,a);setReadout(a,b,interval.type);
      interval.detail=readout.textContent;
    }else interval=null;
    function inspect(p) {
      const hit=near(p);
      if(hit&&(hit.row!==selected||hit.secondary!==secondary))pick(hit.row,true,hit.secondary);
      const q=hit?{x:mapX(hit.x),v:hit.x,y:dim?mapY(hit.row.y):p.y,w:dim?hit.row.y:0}:p;
      mark(q);
      readout.replaceChildren(...[formatPoint(q.v,q.w)].flat());
      readout.classList.toggle('sp-secondary',!!hit?.secondary);
    }
    plot.onpointerdown=e=>{
      if(!live()||drag||e.button!==0&&e.button!==1)return;
      e.preventDefault();
      const p=point(e),type=e.button===1||e.shiftKey?'pan':tool;
      drag={type,origin:p,pt:type==='distance'?snap(p):p,id:e.pointerId};
      readout.classList.remove('sp-secondary');
      plot.setPointerCapture(e.pointerId);
    };
    plot.onpointermove=e=>{
      if(!live())return;
      const p=point(e);
      if(!drag){
        if(cursor.dataset.locked)return;
        inspect(p);
        return;
      }
      if(e.pointerId!==drag.id)return;
      const a=drag.pt,b=drag.type==='distance'?snap(p):p;
      mark(b,drag.type==='pan'?null:a);
      setReadout(a,b,drag.type);
    };
    plot.onpointerup=e=>{
      if(!drag||e.pointerId!==drag.id||!live())return;
      const {pt:a,type,origin}=drag,p=point(e),b=type==='distance'?snap(p):p;
      drag=null;delete cursor.dataset.locked;interval=null;cursor.replaceChildren();
      if(Math.hypot(origin.x-p.x,dim?origin.y-p.y:0)<4) {inspect(p);return;}
      if(type==='distance'||type==='interval'){
        cursor.dataset.locked='true';
        mark(b,a);setReadout(a,b,type);
        interval={type,from:a.v,to:b.v,fromY:a.w,toY:b.w,detail:readout.textContent};
      }else if(type==='pan'){
        const dx=a.v-b.v,dy=a.w-b.w;
        apply(dim?[lo+dx,hi+dx,low+dy,high+dy]:[lo+dx,hi+dx]);
      }else{
        const next=Math.abs(a.x-b.x)>3?[Math.min(a.v,b.v),Math.max(a.v,b.v)]:[lo,hi];
        if(dim)next.push(...(Math.abs(a.y-b.y)>3?[Math.min(a.w,b.w),Math.max(a.w,b.w)]:[low,high]));
        apply(next);
      }
    };
    plot.onpointercancel=()=>{drag=null;interval=null;cursor.replaceChildren();delete cursor.dataset.locked;readout.textContent='';};
    plot.onpointerleave=()=>{if(!drag&&!cursor.dataset.locked)cursor.replaceChildren();};
    plot.ondblclick=()=>apply(null,1);
    plot.onwheel=e=>{
      e.preventDefault();if(!live()||drag)return;
      if(!dim&&e.altKey){apply(band,clamp(scale*(e.deltaY>0?.8:1.25),.25,10));return;}
      const p=point(e);zoom(e.deltaY>0?1.5:1/1.5,[p.v,p.w]);
    };
  }
  chart.onkeydown=e=>{
    if(!live()||drag||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    const [l,r,b,t]=active.range;
    if(e.key==='+'||e.key==='=')zoom(.6);
    else if(e.key==='-')zoom(1/.6);
    else if(e.key==='Home')apply(null,1);
    else if(e.key==='[')travel(undo,redo);
    else if(e.key===']')travel(redo,undo);
    else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      const dx=(r-l)*.15*(mass?1:-1)*(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0);
      const dy=(t-b)*.15*(e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0);
      if(!dim&&!dx)apply(band,clamp(scale*(e.key==='ArrowUp'?1.25:.8),.25,10));
      else apply(dim?[l+dx,r+dx,b+dy,t+dy]:[l+dx,r+dx]);
    }else return;
    e.stopPropagation();e.preventDefault();
  };
  draw(true);
  return {select(row,reference=false){
      selected=row;secondary=reference;active.select(row,reference);
      if(interval||drag)return;
      const x=secondary?row.reference:row.x;
      readout.classList.toggle('sp-secondary',secondary);
      readout.replaceChildren(...(Number.isFinite(x)?[formatPoint(x,row.y)].flat():[]));
    },focusPeak,resize,
    snapshot(){return {band,scale,undo,redo,interval,tool,labelsOn,index:selected?.index,secondary};},
    exportPlot,
    get interval(){return interval;},get band(){return band;}};
}
