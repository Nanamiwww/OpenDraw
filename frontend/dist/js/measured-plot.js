import { svg,ink,blue } from './research-ui.js';
import { ticks, axisLabel, labelWidth, plotName } from './lab-ticks.js';
import { tr } from './locale-core.js';
import { curveStats,curveView } from './research-values.js';
const colors=[blue,'#ae6138','#23755b','#81549c','#956e14','#32778d','#8f486d','#5f7063'];

// Preserve extremes within each horizontal display pixel. The exact
// source array is used for peak readout, TSV export and all calculations.
export function sampleCurve(xy,x){
  const out=[];
  let band=-Infinity,bucket=[];
  const flush=()=>{
    if(!bucket.length)return;
    let min=bucket[0],max=min;
    for(const i of bucket){if(xy[i+1]<xy[min+1])min=i;if(xy[i+1]>xy[max+1])max=i;}
    out.push(...[...new Set([bucket[0],min,max,bucket.at(-1)])].sort((a,b)=>a-b));
    bucket=[];
  };
  for(let i=0;i<xy.length;i+=2){
    const bin=Math.floor(x(xy[i]));
    if(bin!==band){flush();band=bin;}
    bucket.push(i);
  }
  flush();return out;
}

import {analysisUnit,analysisXY} from './optical-units.js';
export function curvePlot(records,normalized=false,interactive=false){
  const rows=records.map(s=>{
    const xy=curveView(analysisXY(s),normalized);
    return {...s,xy,...curveStats(xy)};
  });
  const units=new Set(records.map(analysisUnit));
  const caption=units.size===1&&analysisUnit(records[0])?' ('+analysisUnit(records[0])+')':'';
  const xmin=Math.min(...rows.map(s=>s.low)),xmax=Math.max(...rows.map(s=>s.high));
  let ymin=Math.min(0,...rows.map(s=>s.min)),ymax=Math.max(...rows.map(s=>s.max));
  if(ymax<=ymin)ymax=ymin+1;
  const x=v=>76+568*(v-xmin)/(xmax-xmin),y=v=>211-184*(v-ymin)/(ymax-ymin);
  const size=263+Math.ceil(rows.length/2)*18;
  const el=svg('svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:'0 0 664 '+size,width:664,height:size,role:'img','aria-label':tr('实测光谱')});
  const label=(x,y,value,anchor='middle')=>svg('text',{x,y,fill:ink,'text-anchor':anchor,'font-size':12,'font-family':'Arial, sans-serif'},String(value));
  el.append(svg('rect',{width:664,height:size,fill:'#fff'}));
  for(const v of ticks(ymin,ymax,4)){
    el.append(svg('path',{d:'M76 '+y(v)+'H644',stroke:'#e2e6ea'}),label(69,y(v)+4,axisLabel(v,64),'end'));
  }
  for(const w of ticks(xmin,xmax,6)){
    const t=axisLabel(w,57);
    el.append(label(Math.min(660-labelWidth(t)/2,x(w)),228,t));
  }
  el.append(svg('path',{d:'M76 27V211H644',fill:'none',stroke:ink}),label(360,246,'λ / nm'),
    label(76,17,normalized?tr('归一化强度'):tr('强度')+caption,'start'));
  for(const [i,r] of rows.entries()){
    const d=sampleCurve(r.xy,x).map((k,j)=>(j?'L':'M')+x(r.xy[k]).toFixed(2)+' '+y(r.xy[k+1]).toFixed(2)).join(' ');
    const color=colors[i%colors.length],px=45+i%2*318,py=262+Math.floor(i/2)*18;
    const path=svg('path',{d,fill:'none',stroke:color,'stroke-width':1.45,'stroke-linejoin':'round'});
    path.append(svg('title',{},r.name));el.append(path);
    const title=label(px+26,py+4,plotName((i+1)+'  '+r.name,275),'start');
    title.append(svg('title',{},r.name));
    el.append(svg('path',{d:'M'+px+' '+py+'h21',stroke:color,'stroke-width':2}),title);
  }
  if(interactive)inspect(el,records,rows,x,y,xmin,xmax);
  return el;
}

// Binary search the complete array, including descending instrument scans.
// Return the even index of an actual sample. Never interpolate a readout.
export function nearestSample(xy,w){
  const n=xy.length/2,dir=xy[0]<xy.at(-2)?1:-1;
  let lo=0,hi=n-1;
  while(lo<hi){
    const m=(lo+hi)>>1;
    if((xy[2*m]-w)*dir<0)lo=m+1;else hi=m;
  }
  const k=lo*2;
  return k&&Math.abs(xy[k-2]-w)<Math.abs(xy[k]-w)?k-2:k;
}

function inspect(el,records,rows,x,y,xmin,xmax){
  const help=tr('左右键查看相邻采样点，上下键切换光谱。');
  const group=svg('g',{'data-samples':'',role:'slider',tabindex:0,'aria-label':tr('实测光谱'),'aria-description':help,
    'aria-valuemin':1,'aria-valuemax':records[0].xy.length/2,'aria-valuenow':1});
  const cursor=svg('g',{'pointer-events':'none',display:'none'});
  group.append(svg('title',{},help),svg('rect',{x:76,y:27,width:568,height:184,fill:'transparent',cursor:'crosshair'}),cursor);
  el.setAttribute('role','group');el.append(group);
  let index=0,k=nearestSample(records[0].xy,rows[0].peak);
  const point=(n,i)=>{
    index=n;k=i;
    const {xy,name}=records[n],vx=x(xy[i]),vy=y(rows[n].xy[i+1]);
    const color=colors[n%colors.length];
    const text=(n+1)+'   '+xy[i]+' nm  ·  '+tr('原始强度')+' '+xy[i+1];
    cursor.replaceChildren(
      svg('path',{stroke:color,'stroke-dasharray':'3,3',d:'M'+vx+' 27V211'}),
      svg('circle',{cx:vx,cy:vy,r:3.2,fill:color,stroke:'#fff','stroke-width':1.1}),
      svg('circle',{'data-focus-ring':'',cx:vx,cy:vy,r:6.4,fill:'none','stroke-width':1.3,'stroke-dasharray':'2.5 1.5'}),
      svg('text',{x:644,y:17,fill:ink,'font-size':12,'font-family':'Arial, sans-serif','text-anchor':'end'},text));
    const readout=cursor.lastElementChild;
    if(labelWidth(text)>370)readout.setAttribute('font-size',Math.max(9,12*370/labelWidth(text)));
    group.setAttribute('aria-valuemax',xy.length/2);
    group.setAttribute('aria-valuenow',xy[0]<xy.at(-2)?i/2+1:(xy.length-i)/2);
    group.setAttribute('aria-valuetext',name+' · '+text);
    cursor.removeAttribute('display');
  };
  const showPointer=e=>{
    const matrix=el.getScreenCTM();
    if(!matrix)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    const w=xmin+(p.x-76)*(xmax-xmin)/568;
    let best=Infinity,which=index,sample=k;
    for(const [n,row] of rows.entries()){
      const i=nearestSample(row.xy,w);
      const distance=Math.hypot(p.x-x(row.xy[i]),p.y-y(row.xy[i+1]));
      if(distance<best){best=distance;which=n;sample=i;}
    }
    point(which,sample);
  };
  group.addEventListener('pointermove',showPointer);
  group.addEventListener('pointerdown',e=>{group.focus({preventScroll:true});showPointer(e);});
  const hide=()=>cursor.setAttribute('display','none');
  group.addEventListener('pointerleave',()=>{if(document.activeElement!==group)hide();});
  group.addEventListener('blur',hide);
  group.addEventListener('focus',()=>point(index,k));
  group.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    const a=records[index].xy,d=a[0]<a.at(-2)?2:-2;
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      const j=(index+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length;
      point(j,nearestSample(records[j].xy,a[k]));
    }else if(e.key==='Home'||e.key==='End'){
      point(index,nearestSample(a,e.key==='Home'?xmin:xmax));
    }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      const next=k+(e.key==='ArrowRight'?d:-d);
      point(index,Math.min(a.length-2,Math.max(0,next)));
    }else return;
    e.stopPropagation();e.preventDefault();
  });
}

// Selectable cursor and numerical readout are UI, never part of the figure.
export function cleanPlot(el){
  const copy=el.cloneNode(true);
  copy.querySelector('[data-samples]')?.remove();
  copy.setAttribute('role','img');
  return new XMLSerializer().serializeToString(copy);
}
