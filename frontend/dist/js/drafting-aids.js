// Screen-only measuring aids. A history object is stable across undo but
// distinct per tab. The origin is neither document data nor a global setting.
import {RulerGuides} from './ruler-guides.js';
import { PT_PER_CM } from './util.js';
import { selectionInk } from './arrange.js';

export const RULER = 19;
const half = n => Math.round(n)+.5;
const color = '#496b89';
const origins = new WeakMap();

export function gridStep(length,z) {
  const minor=length*.5;
  return minor*z<7?4*minor:minor;
}

export function graduation(z,pt) {
  // Keep major labels a comfortable distance apart at all zoom levels.
  const scale=pt?1:PT_PER_CM, target=56/(scale*z);
  const base=10**Math.floor(Math.log10(target));
  const step=[1,2,5,10].find(n=>n*base>=target)*base;
  const spacing=step*scale*z;
  return {step,spacing,minor:spacing<81?5:10};
}

function ruler(length,origin,grad,vertical) {
  const {step,spacing,minor}=grad, pitch=spacing/minor;
  const point=(a,b)=>vertical?b+' '+a:a+' '+b;
  let ticks='',labels='';
  const first=Math.ceil((RULER-origin)/pitch);
  const count=Math.ceil(length/pitch)+1;
  for (let j=0;j<count;j++) {
    const i=first+j, at=half(origin+i*pitch);
    if (at>length) break;
    const main=i%minor===0;
    const size=main?6:i%5===0?4:2;
    ticks+='M'+point(at,RULER-size)+' L'+point(at,RULER);
    if (main) {
      const num=String(Math.round(i/minor*step*1000)/1000);
      const pad=num.length*3+2;
      if (at<RULER+pad || at>length-pad) continue;
      const tr=vertical?'translate(10 '+at+') rotate(-90)':'translate('+at+' 10)';
      labels+='<text transform="'+tr+'">'+num+'</text>';
    }
  }
  return '<path stroke="#8e9eab" d="'+ticks+'"/>'+labels;
}

export class DraftingAids {
  constructor(ed,el) {
    this.ed=ed;
    this.axes=el('g',{class:'paper-axes','pointer-events':'none','aria-hidden':'true'});
    this.scales=el('g',{class:'paper-rulers','pointer-events':'none','aria-hidden':'true',fill:'#526778',
      'font-size':'10','font-family':'Arial, sans-serif','text-anchor':'middle'});
    this.marks=el('g',{class:'ruler-marks','pointer-events':'none','aria-hidden':'true',fill:color});
    ed.svg.prepend(this.axes);
    this.manual=new RulerGuides(ed,el,RULER);
    ed.svg.append(this.scales,this.marks);
  }
  get settings() { return this.ed.app.settings; }
  get origin() {
    const e=this.ed;
    if (!this.settings.crosshair || !e.history) return null;
    if (!origins.has(e.history)) origins.set(e.history,e.viewCenterDoc());
    return origins.get(e.history);
  }
  set origin(p) { origins.set(this.ed.history,p); }

  toggle(key) {
    const e=this.ed,s=this.settings;
    s[key]=!s[key];
    if (key==='crosshair' && s.crosshair) {
      if (e.tool.kind!=='select') e.setTool(e.app.selectTool());
      this.origin=e.viewCenterDoc();
    }
    if (key==='gridSnap' && s.gridSnap) s.grid=true;
    if (key==='grid' && !s.grid) s.gridSnap=false;
    e.app.saveSettings();
    e.onViewChange?.(); e.requestOverlay();
  }

  // The ring around the crosshair remains draggable over a drawing. The
  // inner few pixels leave the object itself available for direct editing.
  hit(sp,hit) {
    const e=this.ed;
    if (this.settings.rulers && (sp.x<RULER || sp.y<RULER))
      return sp.x<RULER && sp.y<RULER?'units':this.manual.hit(sp,hit)||'ruler';
    if (e.tool.kind!=='select' || e.tiltMode) return '';
    if(this.origin){
      const o=e.toScreen(this.origin),d=Math.hypot(o.x-sp.x,o.y-sp.y);
      if(d<=11&&(!hit||d>=4))return 'crosshair';
    }
    return this.manual.hit(sp,hit)||'';
  }
  render() {
    this.manual.render();
    const {ed:e,settings:s}=this;
    if (!s.rulers && !s.crosshair) {
      if (this.key) { this.axes.replaceChildren();this.scales.replaceChildren();this.marks.replaceChildren(); }
      this.key=null;
      return;
    }
    const w=e.svg.clientWidth,h=e.svg.clientHeight;
    if (!w || !h) return;
    const pos=this.origin, o=pos?e.toScreen(pos):e.pan;
    const key=[w,h,e.zpx,o.x,o.y,!!s.rulerPoints,!!s.rulers,!!pos,e.tool.kind].join('/');
    if (key!==this.key) {
      this.key=key;
      const x=half(o.x),y=half(o.y);
      const grad=graduation(e.zpx,s.rulerPoints);
      let cross='',scales='';
      if (pos) {
        cross='<path fill="none" stroke="#8198ab" opacity=".84" stroke-dasharray="6 4" d="M'+x+' 0V'+h+' M0 '+y+'H'+w+'"/>';
        if (e.tool.kind==='select') {
          cross+='<circle class="crosshair-handle" cx="'+x+'" cy="'+y+'" r="7" stroke="'+color+'" fill="white" fill-opacity=".55"/>';
          cross+='<path stroke="'+color+'" d="M'+(x-4)+' '+y+'h8 M'+x+' '+(y-4)+'v8"/>';
        }
      }
      if (s.rulers) {
        scales='<path fill="#f5f7f9" stroke="#c9d4df" d="M0 0H'+w+'V19H19V'+h+'H0Z"/>'+
          ruler(w,o.x,grad,false)+ruler(h,o.y,grad,true)+
          '<rect width="19" height="19" fill="#e9eef3"/><text class="ruler-unit" x="9.5" y="13">'+
          (s.rulerPoints?'pt':'cm')+'</text>';
      }
      this.axes.innerHTML=cross;
      this.scales.innerHTML=scales;
      this.marks.replaceChildren();
    }
    if (!s.rulers) return;
    let bounds=null;
    const d=e.drag;
    if (d?.guides && d.placement && !['crosshair','rulerGuide'].includes(d.kind)) {
      const b=d.guides.source.box,{x,y}=d.placement;
      bounds={x1:b.x1+x,x2:b.x2+x,y1:b.y1+y,y2:b.y2+y};
    } else if (e.hasSelection() && e.scene) {
      bounds=selectionInk(e.doc,e.currentScene(),{atoms:e.selectedAtomIds(),texts:e.sel.texts,arrows:e.sel.arrows,graphics:e.sel.graphics});
    }
    let mark='';
    if (bounds) {
      for (const [axis,end] of [['x',w],['y',h]]) {
        const start=Math.max(RULER,e.pan[axis]+bounds[axis+'1']*e.zpx);
        const stop=Math.min(end,e.pan[axis]+bounds[axis+'2']*e.zpx);
        if (stop<=start) continue;
        const length=stop-start;
        const span=axis==='x'?'M'+start+' 17h'+length:'M17 '+start+'v'+length;
        const ends=axis==='x'?'M'+start+' 12v7 M'+stop+' 12v7':'M12 '+start+'h7 M12 '+stop+'h7';
        mark+='<path class="ruler-extent" stroke="'+color+'" stroke-width="2" d="'+span+' '+ends+'"/>';
      }
    }
    if (e.mouseDoc) {
      const p=e.toScreen(e.mouseDoc), x=half(p.x),y=half(p.y);
      if (x>RULER && y>RULER)
        mark+='<path class="ruler-cursor" stroke="#234867" d="M'+x+' 0V18 M0 '+y+'H18"/>';
    }
    this.marks.innerHTML=mark;
  }
}
