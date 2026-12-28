import {tr} from './locale-core.js';
import {svg,ink,blue,muted,amber} from './research-ui.js';
import {sampleCurve} from './measured-plot.js';
import {ticks,axisLabel,labelWidth} from './lab-ticks.js';
import {cieSource} from './photometry.js';
import {addChromaticity} from './cie-plane.js';

const text=(x,y,s,a={})=>svg('text',{x,y,fill:ink,'font-size':12,'text-anchor':'middle',...a},String(s));
const path=(d,c,w=1)=>svg('path',{d,stroke:c,'stroke-width':w,fill:'none','stroke-linejoin':'round'});
function sheet(title,w,h){
  return svg('svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:'0 0 '+w+' '+h,width:w,height:h,
    'font-family':'Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',role:'img','aria-label':title},
    svg('title',{},title),svg('rect',{width:w,height:h,fill:'#fff'}));
}

function limits(data,zero=false,margin=.04){
  let lo=zero?0:Infinity,hi=zero?0:-Infinity;
  for(const v of data){lo=Math.min(lo,v);hi=Math.max(hi,v);}
  if(lo===hi){
    const pad=Math.max(1,Math.abs(lo)*.04);
    return [lo-pad,hi+pad];
  }
  const d=margin*(hi-lo);
  return [lo===0&&zero?0:lo-d,hi+d];
}
function drawAxes(root,box,xrange,yrange,xlabel,ylabel,{xt=5,yt=4,hide=false}={}){
  const [l,t,r,b]=box;
  const x=v=>l+(r-l)*(v-xrange[0])/(xrange[1]-xrange[0]);
  const y=v=>b-(b-t)*(v-yrange[0])/(yrange[1]-yrange[0]);
  let last=-Infinity;
  for(const v of ticks(...xrange,xt)){
    const u=x(v),s=axisLabel(v,Math.max(28,(r-l)/(xt+1))),half=labelWidth(s)/2;
    if(u-half<last+4||u+half>r+14)continue;
    last=u+half;
    if(!hide)root.append(text(u,b+17,s),path('M'+u+' '+b+'v4',ink));
  }
  last=Infinity;
  for(const v of ticks(...yrange,yt)){
    const u=y(v);
    if(u>last-14)continue;
    root.append(path('M'+l+' '+u+'H'+r,v===0?'#bcc9d4':'#edf0f3'),text(l-8,u+4,axisLabel(v,50),{'text-anchor':'end'}));
    last=u;
  }
  root.append(path('M'+l+' '+t+'V'+b+'H'+r,ink));
  if(!hide)root.append(text((l+r)/2,b+36,xlabel,{'font-size':13}));
  const cy=(t+b)/2;
  root.append(text(14,cy,ylabel,{transform:'rotate(-90 14 '+cy+')','font-size':13}));
  return {x,y};
}

function trace(root,ax,values,color,w=1.7,points=false){
  const {x,y}=ax,flat=values.flat();
  const idx=sampleCurve(flat,x);
  const at=i=>[x(flat[i]),y(flat[i+1])];
  if(points&&idx.length<=720){
    for(const i of idx){
      const [cx,cy]=at(i);
      root.append(svg('circle',{cx,cy,r:idx.length<48?3.2:1.7,fill:color,'fill-opacity':.85}));
    }
  }else if(points){
    // Dense measured points still represent observations. Joining them
    // would interpolate across missing / non-positive log observations.
    const dots=path(idx.map(v=>'M'+at(v).map(k=>k.toFixed(2)).join(' ')+'h0').join(''),color,2);
    dots.setAttribute('stroke-linecap','round');root.append(dots);
  }else root.append(path(idx.map((v,i)=>(i?'L':'M')+at(v).map(k=>k.toFixed(2)).join(' ')).join(''),color,w));
}
// Stop at the visible logarithmic range. Clamping the fitted curve to a
// floor produces a fake constant background, also in exported figures.
function logModel(root,ax,data,floor){
  const level=Math.log10(floor),paths=[];
  let xy=[];
  function flush(){
    if(xy.length>=4){
      const indices=sampleCurve(xy,ax.x);
      paths.push(indices.map((j,i)=>(i?'L':'M')+ax.x(xy[j]).toFixed(2)+' '+ax.y(xy[j+1]).toFixed(2)).join(''));
    }
    xy=[];
  }
  for(let i=0;i<data.length;i++){
    const [x,,v]=data[i];
    if(i){
      const [prev,,u]=data[i-1];
      if((u>=floor)!==(v>=floor)){
        const f=u>0&&v>0?(level-Math.log10(u))/(Math.log10(v)-Math.log10(u)):(floor-u)/(v-u);
        xy.push(prev+(x-prev)*(Number.isFinite(f)?f:.5),level);
        if(v<floor)flush();
      }
    }
    if(v>=floor)xy.push(x,Math.log10(v));
  }
  flush();
  if(paths.length)root.append(path(paths.join(''),amber,1.8));
}
function legend(root,x,label,color){
  root.append(path('M'+x+' 15h16',color,2),text(x+22,19,label,{'text-anchor':'start',fill:color}));
}

export function decayPlot(title,r,unit,log){
  const root=sheet(title,560,320),data=r.points;
  const min=Math.max(Number.MIN_VALUE,data.reduce((lo,d)=>d[1]>0?Math.min(lo,d[1]):lo,Infinity)*.7);
  const scale=x=>log?Math.log10(Math.max(min,x)):x;
  const x=limits(data.map(d=>d[0]),false,.01),all=data.flatMap(d=>[scale(d[1]),scale(d[2])]);
  const main=drawAxes(root,[75,32,538,203],x,limits(all,!log),'',log?'log₁₀ I':'I',{hide:true});
  const res=drawAxes(root,[75,218,538,277],x,limits(data.map(d=>d[3]),true),'t / '+unit,r.counts?'rD':'ΔI',{yt:2});
  trace(root,main,data.filter(d=>!log||d[1]>0).map(d=>[d[0],scale(d[1])]),blue,1,true);
  if(log)logModel(root,main,data,min);
  else trace(root,main,data.map(d=>[d[0],d[2]]),amber,1.8);
  trace(root,res,data.map(d=>[d[0],d[3]]),muted,1);
  legend(root,79,'I(t)',blue);legend(root,160,tr('拟合'),amber);
  root.append(text(534,19,r.irf?'IRF':tr('尾段拟合'),{'text-anchor':'end',fill:muted}));
  return root;
}
export function regressionPlot(title,sets,col,row){
  const root=sheet(title,560,282),all=sets.flatMap(v=>v.points);
  const xs=limits(all.map(d=>d[0]),true),ys=limits(all.flatMap(d=>[d[1],d[2]]),sets.length===2);
  const ax=drawAxes(root,[76,34,536,237],xs,ys,col,row);
  let left=78;
  for(const [i,set] of sets.entries()){
    const c=i===0?blue:amber;
    const pts=set.points.slice().sort((a,b)=>a[0]-b[0]);
    trace(root,ax,pts.map(d=>[d[0],d[2]]),c,1.65);
    trace(root,ax,pts.map(d=>[d[0],d[1]]),c,1.3,true);
    legend(root,left,set.label,c);left+=labelWidth(set.label)+52;
  }
  return root;
}
export function emissionPlot(title,r,cmf,view='both'){
  const chroma=r.chroma&&view!=='em',large=chroma&&view==='xy';
  const root=large?sheet(title,444,456):sheet(title,600,282);
  if(!large){
    const points=[];
    for(let i=0;i<r.crop.length;i+=2)points.push([r.crop[i],r.crop[i+1]]);
    const ax=drawAxes(root,[69,31,chroma?303:575,238],[r.lo,r.hi],limits(points.map(v=>v[1]),true),'λ / nm','I',{xt:chroma?4:6});
    trace(root,ax,points,blue,2);
  }
  if(!chroma)return root;
  root.append(svg('desc',{},cieSource+' https://creativecommons.org/licenses/by-sa/4.0/'));
  const plot=drawAxes(root,large?[65,30,401,408]:[374,31,558,238],[0,.8],[0,.9],'x','y',{xt:large?8:4,yt:large?9:4});
  addChromaticity(root,cmf,plot,r.chroma,large);
  if(large){
    root.append(text(64,17,'CIE 1931  2°',{'text-anchor':'start','font-weight':600}),
      text(404,17,'x = '+r.chroma[0].toFixed(3)+'   y = '+r.chroma[1].toFixed(3),{'text-anchor':'end',fill:ink}));
  }else root.append(text(468,17,'CIE 1931  2°',{fill:muted}));
  return root;
}
