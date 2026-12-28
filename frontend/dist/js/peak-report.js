import {svg,ink,muted,graphic,svgLines} from './research-ui.js';
import {tr} from './i18n.js';

// Self-contained, editable SVG report. Export all assigned peaks even if the
// spectrum viewport has been zoomed, with that scope printed above the table.
export function peakReport({chart,molecule,title,summary,headers,rows,legend,license,view,mass}) {
  const w=1160,line=24;
  const notes=svgLines(legend,w-42,12);
  const heading=svgLines(tr('全部预测峰')+'   ·   '+rows.length,320,15,true);
  const ranges=[];
  if(view){
    // Follow the actual axis directions. A 2D plot has two independent ppm ranges.
    const span=(a,b,d=4)=>a.toFixed(d)+' – '+b.toFixed(d);
    const range=mass?'m/z '+span(view[0],view[1],6):
      (view.length===4?'X  ':'')+span(view[1],view[0])+' ppm'+
        (view.length===4?'   ·   Y  '+span(view[2],view[3])+' ppm':'');
    ranges.push(...svgLines(tr('谱图显示范围')+'   '+range,w-382,13));
  }
  const headY=339+18*(notes.length-1);
  const y=headY+22+22*(Math.max(heading.length,ranges.length)-1);
  const weights=headers.map((name,i)=>Math.max(9,Math.min(25,Math.max(chars(name),...rows.map(row=>chars(row[i]))))));
  function chars(val){return [...String(val||'')].reduce((n,c)=>n+(c.charCodeAt(0)>255?2:1),0);}
  const widths=weights.map(v=>Math.floor(v*(w-36)/weights.reduce((a,b)=>a+b,0)));
  const table=[headers,...rows].map((r,j)=>r.map((v,i)=>
    svgLines(String(v??'')||'—',widths[i]-16,13,j===0||i===0)));
  const height=r=>Math.max(...r.map(s=>s.length))*line+6;
  const h=y+table.reduce((sum,r)=>sum+height(r),0)+40;
  const doc=svg('svg',{viewBox:'0 0 '+w+' '+h,xmlns:'http://www.w3.org/2000/svg'});
  const plot=chart.cloneNode(true),mol=molecule.cloneNode(true);
  for(const [item,x,width] of [[mol,14,293],[plot,318,819]]){
    item.setAttribute('x',x);item.setAttribute('y',0);item.setAttribute('width',width);item.setAttribute('height',275);
    item.querySelectorAll('[data-transient], [data-id]').forEach(el=>el.remove());
    doc.append(item);
  }
  const text=(x,y,t,size=13,fill=ink,bold=false)=>svg('text',{x,y,'font-size':size,'font-weight':bold?600:400,fill},String(t));
  notes.forEach((s,i)=>doc.append(text(21,305+18*i,s,12,muted)));
  heading.forEach((s,i)=>doc.append(text(21,headY+22*i,s,15,ink,true)));
  ranges.forEach((s,i)=>doc.append(text(360,headY+22*i,s,13,muted)));
  let pos=y;
  for(const [j,r] of table.entries()){
    const rh=height(r);let x=18;
    if(j===0||j%2===0)doc.append(svg('rect',{x,y:pos,width:w-36,height:rh,fill:j===0?'#e9eff5':'#f6f8fa'}));
    for(const [i,lines] of r.entries()){
      lines.forEach((t,n)=>doc.append(text(x+7,pos+20+n*line,t,13,ink,j===0||i===0)));
      x+=widths[i];
    }
    pos+=rh;
  }
  return graphic(doc,title,summary,license);
}
