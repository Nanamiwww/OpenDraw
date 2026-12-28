// Guides exist only for one drag. Store geometry in drawing points and
// compare distances in CSS pixels, independent of zoom or display density.
import { atomsBox, arrowBox, textBox, graphicBox, unionOf, shaftCentre, separatorCentre } from './arrange.js';
import { graphicAtoms } from './graphics.js';
import { unionBox } from './util.js';
import { ASCENT } from './textmetrics.js';

const ENTER = 5, RELEASE = 8;
const middle = (a,b) => (a+b)/2;
function unit(box,kind,extra={}) {
  return {box,kind,x:middle(box.x1,box.x2),y:middle(box.y1,box.y2),...extra};
}

// Never move only part of a molecule to meet a guide. The arrow shaft
// defines the reaction axis even with a long caption on just one side.
export function guideSource(doc,scene,sel,point=null) {
  const moving=[], fixed=[], captions=new Map();
  const add=(active,u)=>(active?moving:fixed).push(u);
  for (const ids of doc.fragments()) {
    const active=sel.atoms.has(ids[0]);
    if (ids.some(id=>sel.atoms.has(id)!==active)) return null;
    const box=atomsBox(doc,scene,ids);
    if (box) add(active,unit(box,'fragment'));
  }
  for (const t of doc.texts.values()) {
    const box=textBox(doc,scene,t.id);
    if (!box) continue;
    const aid=t.arrowAnchor?.id, active=sel.texts.has(t.id);
    if (doc.arrows.has(aid) && (!active || sel.arrows.has(aid))) {
      captions.set(aid,unionBox(captions.get(aid),box));
      continue;
    }
    const g=scene.textGeom.get(t.id);
    // A reaction separator has a mathematical centre, not a text baseline.
    const plus=separatorCentre(t,scene);
    const extra=plus!=null ? {y:plus} :
      !t.rotation && g ? {baseline:t.y+ASCENT*g.size} : {};
    add(active,unit(box,plus!=null?'plus':'text',extra));
  }
  for (const r of doc.arrows.values()) {
    const box=unionBox(arrowBox(doc,scene,r.id),captions.get(r.id));
    const center=shaftCentre(r);
    const shaft=center && {...center,axis:r.y1===r.y2?'y':r.x1===r.x2?'x':null};
    add(sel.arrows.has(r.id),unit(box,shaft?'arrow':'curve',shaft));
  }
  for (const g of doc.graphics.values()) {
    const box=!graphicAtoms(g) && graphicBox(doc,scene,g.id);
    if (box) add(!!sel.graphics?.has(g.id),unit(box,'graphic'));
  }
  if (point) return {source:pointUnit(point),fixed};
  if (!moving.length) return null;
  const source=moving.length===1?moving[0]:unit(unionOf(moving.map(u=>u.box)),'selection');
  return {source,fixed};
}

function pointUnit({x,y}) { return unit({x1:x,x2:x,y1:y,y2:y},'crosshair'); }

function visible(u,v) {
  const b=u.box;
  return !v || (b.x2>=v.x1 && b.y2>=v.y1 && b.x1<=v.x2 && b.y1<=v.y2);
}

// Keep the two nearest neighbours on each side. Only compare objects
// sharing a row or column. This also bounds work on large structure sheets.
function equalSpacing(s,refs,axis,other,start,end,off,z,offer) {
  const lo=axis+'1', hi=axis+'2', top=other+'1', bottom=other+'2';
  const before=[],after=[];
  const cross=s[other]+off;
  for (const u of refs) {
    const b=u.box;
    const span=Math.min(s.box[bottom]-s.box[top],b[bottom]-b[top]);
    if (Math.abs(u[other]-cross)>Math.max(8/z,.55*span)) continue;
    if (b[hi]<=start) {
      if (!before.length || b[hi]>before[0].box[hi]) before.unshift(u);
      else if (!before[1] || b[hi]>before[1].box[hi]) before[1]=u;
      before.length=Math.min(before.length,2);
    } else if (b[lo]>=end) {
      if (!after.length || b[lo]<after[0].box[lo]) after.unshift(u);
      else if (!after[1] || b[lo]<after[1].box[lo]) after[1]=u;
      after.length=Math.min(after.length,2);
    } else return;
  }
  const [a,b]=before,[c,d]=after;
  const gap=(id,delta,spaces,one,two)=>{
    if ((spaces[0][1]-spaces[0][0])*z<8) return;
    if ((a && start+delta<a.box[hi]) || (c && end+delta>c.box[lo])) return;
    offer({kind:'gap',id,delta,spaces,one,two},.45);
  };
  if (a && c) {
    const dx=((c.box[lo]-end)-(start-a.box[hi]))/2;
    gap('between',dx,[[a.box[hi],start+dx],[end+dx,c.box[lo]]],a,c);
  }
  if (a && b) {
    const dx=a.box[hi]+a.box[lo]-b.box[hi]-start;
    gap('after',dx,[[b.box[hi],a.box[lo]],[a.box[hi],start+dx]],b,a);
  }
  if (c && d) {
    const dx=c.box[lo]+c.box[hi]-d.box[lo]-end;
    gap('before',dx,[[end+dx,c.box[lo]],[c.box[hi],d.box[lo]]],c,d);
  }
}

function match(s,refs,axis,move,z,prev,cross,pins=[]) {
  const lo=axis+'1',hi=axis+'2', other=axis==='x'?'y':'x';
  const off=move[axis],start=s.box[lo]+off,end=s.box[hi]+off;
  let best=null, score=Infinity;
  function offer(c,penalty) {
    const distance=Math.abs(c.delta)*z;
    const held=prev && c.id===prev.id && c.two===prev.two &&
      (c.one===prev.one&&c.pin===prev.pin || (c.one===cross && prev.one.kind==='crosshair'));
    if (distance>(held?RELEASE:ENTER)) return;
    const rank=distance+penalty-(held?3:0);
    if (rank<score) { best=c; score=rank; }
  }
  function lines(target) {
    const near=Math.abs(target[other]-s[other]-move[other])*z;
    const align=(id,value,from,penalty)=>{
      const delta=value-from-off;
      if (Math.abs(delta)*z<=RELEASE)
        offer({kind:'line',id,one:target,value,delta},penalty+(target===cross?-.5:Math.min(.7,near/1400)));
    };
    const arrow=target.kind==='arrow'||s.kind==='arrow';
    const reference=target.kind==='crosshair'||s.kind==='crosshair';
    // Near a straight reaction axis do not prefer a slightly offset +
    // or a neighbouring label, even on a single fast pointer event.
    const shaft=(s.axis===axis || target.axis===axis) && !reference;
    align('center',target[axis],s[axis],shaft?-5.5:reference?0:arrow?-.6:1.15);
    // A short stroke close to a shaft must not catch on the arrowhead.
    // Keep far edges of the caption available for layout.
    if (s.kind!=='plus' && target.kind!=='plus') {
      const edge=(id,key)=>{
        const sep=target.box[key]-s.box[key]-(target[axis]-s[axis]);
        if (!arrow || Math.abs(sep)*z>RELEASE) align(id,target.box[key],s.box[key],1.75);
      };
      edge('start',lo);edge('end',hi);
    }
    if (axis==='y' && s.baseline!=null && target.baseline!=null)
      align('baseline',target.baseline,s.baseline,0);
  }
  // Manual guides take precedence over incidental alignments in a
  // crowded scheme. Their coordinates live in document space.
  for(const pin of pins){
    const point=(id,base,penalty)=>offer({kind:'line',id:'guide-'+id,one:s,pin,value:pin.value,delta:pin.value-base-off},penalty);
    point('center',s[axis],-7);
    if(s.kind!=='plus'&&s.kind!=='crosshair'){
      point('start',s.box[lo],-6.1);point('end',s.box[hi],-6.1);
    }
    if(axis==='y'&&s.baseline!=null)point('baseline',s.baseline,-7.5);
  }
  if (cross) lines(cross);
  for (const target of refs) lines(target);
  if (s.kind!=='crosshair') equalSpacing(s,refs,axis,other,start,end,move[other],z,offer);
  return best;
}

// Each event starts from the raw pointer displacement. Never accumulate a
// correction from a previous frame, including when Alt changes mid-drag.
export function snapMove(model,dx,dy,z,{alt=false,shift=false,view=null,previous=null,smart=true,crosshair=null,grid=0,pins=[]}={}) {
  const lock=shift ? (Math.abs(dx)>=Math.abs(dy)?'y':'x') : '';
  const move={x:lock==='x'?0:dx,y:lock==='y'?0:dy};
  const guides={};
  if (model && !alt && z>0) {
    const refs=!smart ? [] : view?model.fixed.filter(u=>visible(u,view)):model.fixed;
    const cross=smart && crosshair ? pointUnit(crosshair) : null;
    for (const axis of ['x','y']) {
      if (axis===lock) continue;
      const onScreen=cross && (!view || (cross[axis]>=view[axis+'1'] && cross[axis]<=view[axis+'2']));
      const manual=smart?pins.filter(p=>p.axis===axis&&(!view||p.value>=view[axis+'1']&&p.value<=view[axis+'2'])):[];
      let hit=match(model.source,refs,axis,move,z,previous?.[axis],onScreen?cross:null,manual);
      const u=model.source;
      const mid=u[axis]+move[axis];
      if (!hit && grid>0) {
        const value=Math.round(mid/grid)*grid,delta=value-mid;
        if (Math.abs(delta)*z<=ENTER) hit={kind:'line',id:'grid',one:u,value,delta};
      }
      if (hit) guides[axis]=hit;
    }
    for (const axis of ['x','y']) if (guides[axis]) move[axis]+=guides[axis].delta;
  }
  return {...move,guides};
}

// A separate screen-space layer below the ink. No guide enters the scene,
// saved document, exported graphics or clipboard.
export function guideMarkup(model,move,pan,z) {
  if (!model || !move) return '';
  const paths=[];
  const num=v=>Math.round(v*2)/2;
  for (const axis of ['x','y']) {
    const g=move.guides[axis];
    if (!g) continue;
    const other=axis==='x'?'y':'x',lo=other+'1',hi=other+'2';
    const pt=(a,b)=>axis==='x'?num(a)+' '+num(b):num(b)+' '+num(a);
    const px=v=>pan[axis]+v*z, py=v=>pan[other]+v*z;
    const b=model.source.box, t=g.one.box;
    const left=Math.min(b[lo]+move[other],t[lo]);
    const right=Math.max(b[hi]+move[other],t[hi]);
    const attr='class="smart-guide" data-axis="'+axis+'" data-snap="'+g.id+'"';
    if (g.kind==='line') {
      const v=px(g.value),from=py(g.id==='grid'||g.pin?b[lo]+move[other]:left)-7,
        to=py(g.id==='grid'||g.pin?b[hi]+move[other]:right)+7;
      if(g.pin){
        const p=Math.floor(v)+.5;
        paths.push('<path '+attr+' d="M'+pt(p-3.5,from)+' L'+pt(p+3.5,from)+
          ' M'+pt(p-3.5,to)+' L'+pt(p+3.5,to)+'"/>');
      }else paths.push('<path '+attr+' d="M'+pt(v,from)+' L'+pt(v,to)+'" stroke-dasharray="5 3"/>');
    } else {
      const edge=py(Math.min(left,g.two.box[lo]))-13;
      const level=edge>8?edge:py(Math.max(right,g.two.box[hi]))+13;
      const path=g.spaces.map(([a,b])=>{
        const start=px(a),end=px(b);
        return 'M'+pt(start,level-3.5)+' L'+pt(start,level+3.5)+' M'+pt(start,level)+' L'+pt(end,level)+
          ' M'+pt(end,level-3.5)+' L'+pt(end,level+3.5);
      }).join(' ');
      paths.push('<path '+attr+' d="'+path+'"/>');
    }
  }
  return paths.join('');
}
