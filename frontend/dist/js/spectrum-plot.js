import {svg,ink,muted,blue} from './research-ui.js';
import {tr} from './i18n.js';
import {isotopeProfile} from './isotope-spectrum.js';

function ticks(min,max,n) {
  const quantum=10**Math.floor(Math.log10((max-min)/n));
  const step=[1,2,2.5,5,10].map(i=>i*quantum).find(m=>m>=(max-min)/n)||quantum*10;
  const out=[];
  for(let i=Math.ceil(min/step);i<=Math.floor(max/step) && out.length<=n+2;i++)out.push(Number((step*i).toPrecision(14)));
  return out;
}
// Choose ticks in display pixels. Deep zoom can add several decimals,
// especially at high m/z. Reserve space for the endpoint labels as well.
function axisLayout(lo,hi,width,left=0){
  for (let n=10;n>=1;n--){
    const values=ticks(lo,hi,n);
    let places=0;
    while(places<9&&values.some(t=>Math.abs(Number(t.toFixed(places))-t)>1e-10*Math.max(1,hi-lo)))places++;
    const label=Math.max(28,...values.map(t=>t.toFixed(places).length*7));
    const pad=Math.ceil(label/2)+6,x0=Math.max(pad,left),x1=width-pad;
    if(n===1||values.length<2||(values[1]-values[0])/(hi-lo)*(x1-x0)>=label+12)return {x0,x1,values,places};
  }
}
function range(data,margin) {
  const lo=Math.min(...data),hi=Math.max(...data),pad=Math.max(margin,(hi-lo)*.07);
  return [lo-pad,hi+pad];
}
const txt=(x,y,s,attrs={})=>svg('text',{x,y,'text-anchor':'middle','font-size':12,fill:muted,...attrs},String(s));
const line=(x,y,a,b,color,width=1,attrs={})=>svg('line',{x1:x,y1:y,x2:a,y2:b,stroke:color,'stroke-width':width,...attrs});
function plane(w,h) {
  return svg('svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:'0 0 '+w+' '+h,class:'rx-spectrum',
    'font-family':'Arial, Microsoft YaHei, sans-serif'});
}

export function sticks(data,onPick,{mass=false,places=2,label='δ / ppm',band=null,labelsOn=true,linewidth=0,profile=0,scale=1,overlay=null,curves=null,guides=[],width=760,h=253}={}) {
  const y0=h-41;
  const plot=plane(width,h);
  const ref=curves?curves.secondary:overlay?data.filter(a=>Number.isFinite(a.reference)).map(a=>({...a,x:a.reference})):[];
  if(curves)data=curves.primary;
  const all=[...data,...ref];
  const full=range(all.map(a=>a.x).concat(guides),mass?.75:.52),[lo,hi]=band||full, span=hi-lo;
  const visible=a=>a.x>=lo&&a.x<=hi;
  const high=((curves||mass)&&band?Math.max(0,...all.filter(visible).map(a=>a.y)):0)||Math.max(...all.map(a=>a.y));
  const {x0,x1,values,places:axisPlaces}=axisLayout(lo,hi,width);
  const digits=curves?Math.min(5,Math.max(places,Math.ceil(2.8-Math.log10(span)))):places;
  const x=v=>x0+(x1-x0)*(mass?(v-lo)/span:(hi-v)/span);
  const axis=svg('g'),marks=svg('g'),labels=svg('g'),hot=svg('g');
  const selected=[];
  for(const tick of values){
    axis.append(line(x(tick),22,x(tick),y0+4,'#edf0f3'),txt(x(tick),y0+18,tick.toFixed(axisPlaces)));
  }
  axis.append(line(x0,y0,x1,y0,'#a4b1bd'),txt((x0+x1)/2,h-6,label,{fill:ink,...(mass?{'font-style':'italic'}:{})}));
  const comparison='#b16532';
  if(overlay&&ref.length){
    for(const [offset,name,c] of [[0,overlay.primary,blue],[108,overlay.secondary,comparison]]){
      axis.append(line(x0+offset,10,x0+offset+16,10,c,2),txt(x0+offset+22,14,name,{'text-anchor':'start',fill:c}));
    }
  }
  for(const delta of guides){
    if(delta<lo||delta>hi)continue;
    const marker=line(x(delta),24,x(delta),y0,'#887c6e',1.2,{'stroke-dasharray':'3 3','data-solvent':delta});
    marker.append(svg('title',{},tr('溶剂峰')+' '+delta.toFixed(2)+' ppm'));
    axis.append(marker);
  }
  const topics=new Map();
  for(const a of data.slice().sort((r,s)=>s.y-r.y)) {
    if(a.x<lo||a.x>hi)continue;
    const pos=x(a.x),y=y0-Math.min(y0-30,Math.max(1,(y0-41)*a.y/high*scale));
    const marker=line(pos,y0-1,pos,y,blue,2,{'stroke-linecap':'round'});
    const label=a.x.toFixed(digits);
    const hit=line(pos,y0,pos,Math.min(y,y0-25),'transparent',10,{cursor:'pointer','data-peak':a.index,
      onpointerenter:()=>onPick(a),onclick:()=>onPick(a)});
    hit.append(svg('title',{},label));
    hot.append(hit);
    if(linewidth>0||profile)marker.setAttribute('opacity','0');
    marks.append(marker);
    if(labelsOn&&a.y/high>.023){
      if(!topics.has(a.index))topics.set(a.index,[]);
      topics.get(a.index).push(a);
    }
    selected.push({a,marker,secondary:false});
  }
  plot.append(axis);
  function trace(set){
    // Equal-width Lorentzians. Include centres so peaks narrower than a
    // screen pixel still survive at the full sweep width.
    const values=Array.from({length:1801},(_,i)=>lo+span*i/1800);
    const offsets=set.length>300?[0,.5,2]:[0,.25,.5,1,2,3,5,8];
    for (const a of set)for(const f of offsets)for(const k of f?[1,-1]:[1]){
      const v=a.x+k*linewidth*f;
      if(v>=lo&&v<=hi)values.push(v);
    }
    const samples=[...new Set(values)].sort((a,b)=>a-b).map(v=>{
      let y=0;
      for(const a of set)y+=a.y/(1+((v-a.x)*2/linewidth)**2);
      return [x(v),y];
    });
    return samples;
  }
  const traces=linewidth>0?[ref.length?trace(ref):[],trace(data)]:[[],[]];
  if(profile){
    const density=isotopeProfile(data,profile,lo,hi);
    const top=density.reduce((s,p)=>Math.max(s,p[1]),0)||1;
    traces[1]=density.map(([v,y])=>[x(v),high*y/top]);
  }
  const max=traces.reduce((m,set)=>set.reduce((s,p)=>Math.max(s,p[1]),m),high);
  function drawTrace(samples,color,strokeWidth){
    const d=samples.map(([px,y],i)=>(i?'L':'M')+px.toFixed(2)+' '+(y0-Math.min(y0-30,(y0-41)*y/max*scale)).toFixed(2)).join(' ');
    plot.append(svg('path',{d,fill:'none',stroke:color,'data-resolution':profile||null,'stroke-width':strokeWidth,'stroke-linejoin':'round'}));
  }
  if(ref.length){
    if(linewidth>0)drawTrace(traces[0],comparison,1.4);
    for(const a of ref)if(a.x>=lo&&a.x<=hi){
      const marker=line(x(a.x),y0-1,x(a.x),y0-Math.min(y0-30,Math.max(1,(y0-41)*a.y/high*scale)),
        comparison,1.8,{'data-reference':a.index,opacity:linewidth>0?0:1});
      marker.append(svg('title',{},overlay.secondary+' '+a.x.toFixed(digits)+' ppm'));
      selected.push({a,marker,secondary:true});
      plot.append(marker);
    }
  }
  if(linewidth>0||profile)drawTrace(traces[1],blue,1.5);
  if(labelsOn){
    const used=[],candidates=[];
    for(const [idx,bunch] of topics){
      const site=curves?.sites[idx];
      const d=site?.x,spanPx=Math.max(...bunch.map(p=>x(p.x)))-Math.min(...bunch.map(p=>x(p.x)));
      // Label an unresolved group by the chemical shift of its parent.
      // At close range report the actual transition frequencies instead.
      if(site&&visible(site)&&(!band||spanPx<(bunch.length-1)*46))
        candidates.push({x:d,y:bunch[0].y,digits:places,kind:'centre'});
      else for(const p of bunch)candidates.push({...p,digits,kind:'line'});
    }
    const roof=new Float64Array(Math.ceil(width)+2);
    function envelope(px,amount){
      const i=Math.round(px);
      if(i>=0&&i<roof.length)roof[i]=Math.max(roof[i],amount);
    }
    if(linewidth>0||profile)for(const set of traces)for(const [px,y] of set)envelope(px,y/max);
    else for(const p of all)if(visible(p))envelope(x(p.x),p.y/high);
    for(const a of candidates.sort((r,s)=>s.y-r.y)){
      const pos=x(a.x),label=a.x.toFixed(a.digits),half=Math.max(20,label.length*3.5+4);
      if(pos<half+2||pos>width-half-3||used.some(v=>Math.abs(v.pos-pos)<half+v.half))continue;
      const y=y0-Math.min(y0-30,Math.max(1,(y0-41)*scale*Math.max(a.y/max,
        ...roof.slice(Math.max(0,Math.floor(pos-half)),Math.ceil(pos+half+1)))));
      if(overlay&&ref.length&&pos-half<x0+211&&y<39)continue;
      labels.append(txt(pos,y-9,label,{fill:ink,'font-size':11.5,'data-position':a.kind}));
      used.push({pos,half});
    }
  }
  plot.append(marks,labels,hot);
  const select=(row,reference=false)=>{
    for(const {a,marker,secondary} of selected){
      const on=row && secondary===reference && a.index===row.index;
      marker.setAttribute('stroke-width',on?3.5:secondary?1.8:2);
      marker.setAttribute('stroke',secondary?(on?'#824017':comparison):(on?'#153e66':blue));
      if(linewidth>0||profile)marker.setAttribute('opacity',on?.18:0);
    }
  };
  return {plot,select,range:[lo,hi],full,x0,x1,y0:21,y1:y0};
}

export function scatter(data,onPick,kind,band=null,{width=760,h=290}={}) {
  const top=14,bottom=h-42;
  const plot=plane(width,h);
  const full=[...range(data.map(a=>a.x),.36),...range(data.map(a=>a.y),kind==='COSY'?.36:5)];
  const [xmin,xmax,ymin,ymax]=band||full;
  const levels=ticks(ymin,ymax,Math.max(2,Math.min(7,Math.floor((bottom-top)/24))));
  const left=32+Math.max(28,...levels.map(v=>String(v).length*7));
  const {x0,x1,values}=axisLayout(xmin,xmax,width,left);
  const x=v=>x1-(v-xmin)/(xmax-xmin)*(x1-x0),y=v=>top+(v-ymin)/(ymax-ymin)*(bottom-top);
  for(const tick of values)plot.append(line(x(tick),top,x(tick),bottom,'#e6ebef'),txt(x(tick),bottom+17,tick));
  for(const tick of levels)plot.append(line(x0,y(tick),x1,y(tick),'#e6ebef'),txt(x0-8,y(tick)+4,tick,{'text-anchor':'end'}));
  plot.append(line(x0,top,x0,bottom,muted),line(x0,bottom,x1,bottom,muted),txt((x0+x1)/2,h-6,'δ ¹H / ppm'),
    txt(-h/2,15,'δ '+(kind==='COSY'?'¹H':'¹³C')+' / ppm',{transform:'rotate(-90)'}));
  if(kind==='COSY'){
    const lo=Math.max(xmin,ymin),hi=Math.min(xmax,ymax);
    if(hi>lo)plot.append(line(x(lo),y(lo),x(hi),y(hi),'#aebcc9',1,{'stroke-dasharray':'5 4'}));
  }
  const selected=new Map();
  for (const a of data) {
    if(a.x<xmin||a.x>xmax||a.y<ymin||a.y>ymax)continue;
    const mark=svg('circle',{cx:x(a.x),cy:y(a.y),fill:blue,r:4.2,stroke:'#fff','stroke-width':1.2,
      cursor:'pointer',onpointerenter:()=>onPick(a),onclick:()=>onPick(a)},svg('title',{},a.x.toFixed(2)+' / '+a.y.toFixed(2)));
    selected.set(a,mark);plot.append(mark);
  }
  const select=row=>{for(const [r,m] of selected){m.setAttribute('r',r===row?6.5:4.2);m.setAttribute('fill',r===row?ink:blue);}};
  return {plot,select,full,range:band||full,x0,x1,y0:top,y1:bottom};
}
