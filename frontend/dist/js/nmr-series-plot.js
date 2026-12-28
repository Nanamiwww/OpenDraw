import {svg,ink,muted} from './research-ui.js';
import {nucleusLabels} from './nmr.js';
import {decimals} from './display-precision.js';
import {places,zoomBand} from './nmr-series.js';

// Keep each structure's colour across nuclei, the table and the exported drawing.
const colours=['#2c537b','#a25024','#327769','#735593','#885164','#407ca1',
  '#7a6934','#435466','#9e6778','#456839','#ac3a38','#736556'];
export const colour=i=>colours[i%colours.length];
const line=(x1,y1,x2,y2,stroke,width,more)=>svg('line',{x1,y1,x2,y2,stroke,'stroke-width':width,...more});
const text=(s,x,y,fill=muted,size=13,more)=>svg('text',{x,y,fill,'font-size':size,...more},s);
function scale(span){
  const factor=10**Math.floor(Math.log10(span/6));
  const step=[1,2,2.5,5,10].map(n=>n*factor).find(n=>span/n<=7)||factor*10;
  const places=Math.max(0,Math.ceil(-Math.log10(step)-1e-9));
  return {step,precision:Math.abs(step*10**places-Math.round(step*10**places))>.001?places+1:places};
}
export function peakPanel(rows,key,full,band,stacked,callbacks){
  const [lo,hi]=band,span=hi-lo;
  const width=510,height=stacked?Math.max(248,rows.length*45+60):248;
  const x0=35,x1=width-17,y0=28,y1=height-33,length=x1-x0;
  const dx=v=>x0+length*(hi-v)/span;
  const axis=nucleusLabels[key],p=places(key);
  const root=svg('svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:'0 0 '+width+' '+height,
    'font-family':'Arial, sans-serif','data-series':key});
  root.append(text(axis,10,20,ink,17,{'font-weight':600}),text('δ / ppm',width-12,19,muted,13,{'text-anchor':'end'}));
  const {step,precision}=scale(span);
  for(let i=Math.ceil(lo/step);i<=Math.floor(hi/step);i++){
    const x=dx(i*step);
    root.append(line(x,y0,x,y1+4,'#e8edf1',1),
      text(decimals(i*step,precision),x,y1+21,muted,13,{'text-anchor':'middle'}));
  }
  const targets=[],selected=[];
  const h=(y1-y0)/(stacked?rows.length:1);
  for(const {i,entry,id} of rows){
    const c=colour(i),base=stacked?y0+h*(i+1):y1;
    const points=entry.shifts[key],max=Math.max(1,...points.map(p=>p.weight));
    const n=String(entry.row.index);
    if(stacked||!i)root.append(line(x0,base,x1,base,'#b2c0ca',1));
    if(stacked)root.append(text(n,25,base-h/2+5,c,13,{'text-anchor':'end','font-weight':600}));
    for(const point of points){
      if(point.delta<lo||point.delta>hi)continue;
      const x=dx(point.delta),y=base-Math.max(9,(h-17)*point.weight/max);
      const focus=point.ids.includes(id);
      const pen=line(x,y,x,base,c,focus?2.1:1.35,{'stroke-opacity':focus?1:stacked?.77:.62});
      if(focus){
        selected.push(pen,svg('circle',{cx:x,cy:y,r:3.1,fill:c,stroke:'white','stroke-width':.7,'data-mark':i}));
      }else root.append(pen);
      targets.push({i,point,x,y,base,focus});
    }
    if(!points.length&&stacked)root.append(text('—',(x0+x1)/2,base-h/2+4));
  }
  root.append(...selected);
  if(!callbacks)return root;
  root.tabIndex=0;
  root.setAttribute('role','group');
  root.setAttribute('aria-label',axis+'  '+callbacks.aria);
  const guide=svg('g',{'data-transient':'1','pointer-events':'none'});root.append(guide);
  const at=e=>{
    const {x,y}=new DOMPoint(e.clientX,e.clientY).matrixTransform(root.getScreenCTM().inverse());
    return {x:Math.max(x0,Math.min(x1,x)),y};
  };
  const shift=x=>hi-(x-x0)/length*span;
  function nearest(x,y){
    // In overlay mode use the distance to the actual peak tip as a tie-break.
    let found,score=12;
    for(const pt of targets){
      const v=Math.hypot(x-pt.x,y>pt.base?y-pt.base:Math.max(0,pt.y-y));
      const next=v+.017*Math.abs(y-pt.y);
      if(next<score){found=pt;score=next;}
    }
    return found;
  }
  const resize=(keyCentre,factor)=>callbacks.resize(zoomBand(full,band,keyCentre,factor,key));
  let grab=null;
  root.onpointermove=e=>{
    const {x,y}=at(e);
    guide.replaceChildren();
    if(grab){
      guide.append(svg('rect',{x:Math.min(x,grab.x),y:y0,width:Math.abs(x-grab.x),height:y1-y0,fill:'#92b6d4',opacity:.23}));
      return;
    }
    const hit=nearest(x,y),position=hit?.x??x;
    const value=hit?rows[hit.i].entry.row.index+'   '+decimals(hit.point.delta,p):decimals(shift(x),p);
    const xx=Math.max(90,Math.min(width-96,position));
    guide.append(line(position,y0,position,y1,muted,.94,{'stroke-dasharray':'3 3'}),
      text(value,xx,19,ink,14,{'text-anchor':'middle','font-weight':600}));
    root.style.cursor=hit?'pointer':'crosshair';
  };
  root.onpointerleave=()=>{if(!grab)guide.replaceChildren();};
  root.onpointerdown=e=>{
    if(e.button||grab)return;
    root.setPointerCapture(e.pointerId);
    grab={...at(e),pointer:e.pointerId};
  };
  root.onpointerup=e=>{
    if(grab?.pointer!==e.pointerId)return;
    const {x,y}=at(e),start=grab;grab=null;guide.replaceChildren();
    if(Math.abs(x-start.x)>=6){
      const a=shift(Math.max(x,start.x)),b=shift(Math.min(x,start.x));
      callbacks.resize(zoomBand(full,[a,b],(a+b)/2,1,key));
    }else{
      const hit=nearest(x,y);
      if(hit)callbacks.pick(hit.i,hit.point);
    }
  };
  root.onlostpointercapture=()=>{grab=null;guide.replaceChildren();};
  root.addEventListener('wheel',e=>{
    if(!e.deltaY||grab||e.ctrlKey)return;
    e.preventDefault();resize(shift(at(e).x),e.deltaY>0?1.32:1/1.32);
  },{passive:false});
  root.ondblclick=()=>callbacks.resize(full);
  root.onkeydown=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==='Home'||e.key==='0')callbacks.resize(full);
    else if(['+','=','-'].includes(e.key))resize((lo+hi)/2,e.key==='-'?1.5:1/1.5);
    else if(['ArrowLeft','ArrowRight'].includes(e.key)){
      const d=(e.key==='ArrowLeft'?.18:-.18)*span;
      callbacks.resize(zoomBand(full,[lo+d,hi+d],(lo+hi)/2+d,1,key));
    }else return;
    e.stopPropagation();e.preventDefault();
  };
  return root;
}
