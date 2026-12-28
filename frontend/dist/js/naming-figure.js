// Visual annotations belong to the workbench. They never enter the drawing,
// its undo stack, or the exported structure.
import {textRanges} from './name-ranges.js';
import {buildScene} from './render.js';
import {tr,language} from './i18n.js';
const ns='http://www.w3.org/2000/svg';
function el(name,data) {
  const node=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(data))node.setAttribute(k,v);
  return node;
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function gap(p,a,b) {
  const dx=b.x-a.x,dy=b.y-a.y;
  const s=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(p.x-a.x-s*dx,p.y-a.y-s*dy);
}

// Position optional numbers on the largest free side of a vertex. When
// crowded, leave the number in the keyboard-accessible index instead.
function numbers(layer,w,h,locants,atoms,bonds,ink,boxes,focus) {
  const placed=[], emitted=new Set();
  for(const [id,loc] of locants) {
    const a=atoms.get(id);
    if(!a || !loc)continue;
    const r=5+Math.min(15,(loc.length-1)*3);
    const near=[...atoms.values()].filter(b=>dist(a,b)<70&&b!==a);
    const edges=bonds.filter(([c,d])=>gap(a,c,d)<65);
    const strokes=ink.filter(([c,d])=>gap(a,c,d)<60);
    const away=edges.reduce((v,[c,d])=>{
      if(a!==c && a!==d)return v;
      const b=a===c?d:c, len=dist(a,b)||1;
      return {x:v.x+(a.x-b.x)/len,y:v.y+(a.y-b.y)/len};
    },{x:0,y:0});
    const theta=Math.hypot(away.x,away.y)<.01?-Math.PI/2:Math.atan2(away.y,away.x);
    let best=null;
    for(const offset of [1,5,9])for(let j=0;j<24;j++) {
      const t=theta+Math.PI*j/12, step=a.clear+r+offset;
      const p={x:a.x+step*Math.cos(t),y:a.y+step*Math.sin(t)};
      if(p.x<r+1||p.x>w-r-1||p.y<7||p.y>h-7)continue;
      if(placed.some(b=>Math.abs(p.x-b.x)<r+b.r+2&&Math.abs(p.y-b.y)<14))continue;
      if(near.some(b=>dist(p,b)<b.clear+r))continue;
      if(boxes.some(([c,d])=>p.x>=c.x-r-1&&p.x<=d.x+r+1&&p.y>=c.y-7&&p.y<=d.y+7))continue;
      const room=Math.min(20,...edges.map(([c,d])=>gap(p,c,d)),...strokes.map(([c,d,w])=>gap(p,c,d)-w/2));
      if(room<Math.max(r+2,8))continue;
      const score=room*.45+Math.cos(t-theta)*3-offset*.8;
      if(!best||best.score<score)best={...p,r,score};
    }
    if(!best)continue;
    placed.push(best);emitted.add(id);
    const node=el('text',{x:best.x,y:best.y,'data-atom':id,'class':id===focus?'is-current':''});
    node.textContent=loc;
    layer.append(node);
  }
  return emitted;
}

export function figureMap(h,row,box,doc,svg,tools) {
  const assignments=row.assignments;
  if(!assignments)return;
  const preferred=language().startsWith('zh')?'zh':'en';
  const map=assignments[preferred]||assignments.zh||assignments.en;
  const vb=/viewBox="([^"]+)"/.exec(svg)?.[1]?.split(' ').map(Number);
  if(!map||vb?.length!==4||!vb.every(Number.isFinite)||vb[2]<=0||vb[3]<=0)return;
  const scene=buildScene(doc);
  const locs=map.parent.filter(([,s])=>s);
  const sections=map.parent.length?[{key:'parent',text:map.coord?doc.atoms.get(map.parent[0][0])?.el:tr('母体'),ids:map.parent.map(([id])=>id)}]:[];
  for(const t of map.tags||[])sections.push({...t,key:'desc:'+t.ids.join(','),text:'('+t.label+')'});
  const names=new Map();
  for(const item of map.branches) {
    const text=item.kind==='group'?tr('主特性基团'):item[preferred]||item.zh||item.en;
    if(!text)continue;
    const key=item.kind+':'+text;
    if(!names.has(key)) {
      const entry={key,ids:[],text,loc:[],via:item.via};
      sections.push(entry);names.set(key,entry);
    }
    const entry=names.get(key);
    if(item.loc)entry.loc.push(item.loc);
    entry.ids.push(...item.ids);
    if(item.shared!=null)entry.ids.push(item.shared);
  }
  for(const g of map.ester?.arms||[])sections.push({key:'ester:'+g.offset,text:g.label,ids:g.ids});
  if(!sections.length)return;
  const layer=el('svg',{'aria-hidden':'true',class:'nw-overlay'});
  box.append(layer);
  const keybar=h('div',{class:'nw-parts'});
  const locbar=h('div',{class:'nw-loc-index'});
  const bar=h('div',{class:'nw-guide',hidden:true},keybar,locbar);
  let open=false,pin=null,hover=null,focus=null,point=null,visibleAtoms;
  const targets=[];
  const same=(a,b)=>!!a&&!!b&&a.ids.length===b.ids.length&&a.ids.every(id=>b.ids.includes(id));
  const applyPin=r=>{pin=same(pin,r)?null:r;hover=null;point=null;draw();};
  function mark(element,lang,name){
    const ranges=textRanges(name,assignments[lang],lang);
    if(!ranges.length)return;
    const chunks=[];let offset=0;
    for(const part of ranges){
      const on=()=>{if(!pin){hover=part;point=null;draw();}};
      const off=()=>{if(hover===part){hover=null;draw();}};
      const button=h('span',{class:'nw-token',tabindex:'0',role:'button','aria-pressed':'false',
        onpointerenter:on,onpointerleave:off,onfocus:on,onblur:off,
        // Chromium starts a control gesture on a focusable span. Let the
        // mouse initiate ordinary cross-token text selection. Keyboard
        // navigation still uses the tab order outside the initial press.
        onpointerdown:e=>{
          if(e.button!==0)return;
          button.removeAttribute('tabindex');
          requestAnimationFrame(()=>{button.tabIndex=0;});
        },
        onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();applyPin(part);}},
        onclick:()=>{if(window.getSelection()?.isCollapsed)applyPin(part);}
      },part.label);
      button.dataset.section=part.kind;
      targets.push([part,button]);chunks.push(name.slice(offset,part.start),button);offset=part.end;
    }
    element.replaceChildren(...chunks,name.slice(offset));
    // Drag selection can span a position and a substituent. Prefer the
    // actual arms in this case. A bare locant addresses the parent.
    element.addEventListener('pointerup',()=>{
      const selected=window.getSelection();
      if(!selected||selected.isCollapsed||!selected.rangeCount)return;
      const range=selected.getRangeAt(0);
      if(!element.contains(range.commonAncestorContainer))return;
      const within=targets.filter(([,node])=>element.contains(node)&&range.intersectsNode(node)).map(x=>x[0]);
      const pick=within.some(x=>x.kind==='sub')?within.filter(x=>x.kind!=='locant'):within;
      if(pick.length){
        pin={ids:[...new Set(pick.flatMap(x=>x.ids))],via:pick.find(x=>x.via)?.via};
        point=null;hover=null;draw();
      }
    });
  }
  const toggle=h('button',{class:'nw-link nw-locants','aria-pressed':'false',type:'button',
    onclick:()=>{
      open=!open;pin=null;hover=null;focus=null;point=null;
      toggle.setAttribute('aria-pressed',String(open));
      box.classList.toggle('is-numbered',open);
      bar.hidden=!open;
      if(open)observer.observe(box);
      draw();
    }},tr('位次与基团'));
  tools.prepend(toggle);
  const buttons=[];
  for(const section of sections) {
    const locators=section.loc?.length?h('span',{class:'nw-group-pos'},' '+section.loc.join(', ')):null;
    const show=()=>{hover=section;draw();};
    const leave=()=>{if(hover===section){hover=null;draw();}};
    const button=h('button',{class:'nw-group',type:'button','aria-pressed':'false',
      onpointerenter:show,onpointerleave:leave,onfocus:show,onblur:leave,
      onclick:()=>{pin=pin===section?null:section;hover=null;draw();}
    },section.text,locators);
    keybar.append(button);buttons.push([section,button]);
  }
  for(const [id,loc] of locs){
    const show=()=>{focus=id;draw();};
    const leave=()=>{if(focus===id){focus=null;draw();}};
    const btn=h('button',{class:'nw-site',type:'button',onpointerenter:show,onpointerleave:leave,
      onfocus:show,onblur:leave,onclick:show},loc);
    locbar.append(btn);
  }
  function draw(){
    layer.replaceChildren();
    const area=point||hover||pin||(open?sections[0]:null);
    for(const [s,button] of buttons)button.setAttribute('aria-pressed',String(same(area,s)&&focus==null));
    for(const [part,node] of targets){
      const active=focus!=null?part.ids.length===1&&part.ids[0]===focus:
        same(area,part)||point?.ids.length===1&&part.ids.includes(point.ids[0]);
      node.classList.toggle('is-identified',!!active&&!!(pin||hover||point||focus!=null));
      node.setAttribute('aria-pressed',String(same(pin,part)));
    }
    if(!area&&focus==null)return;
    const w=box.clientWidth,h=box.clientHeight;
    if(!w||!h)return;
    const [x,y,dx,dy]=vb,k=Math.min(w/dx,h/dy);
    const atoms=new Map(),bonds=[];
    for(const [id,a] of doc.atoms)atoms.set(id,{
      x:(a.x-x)*k+(w-k*dx)/2,y:(a.y-y)*k+(h-k*dy)/2,
      clear:a.el==='C'&&!a.iso&&!a.charge?6:Math.max(9,doc.styleOf(a).labelSize*k*.66),
    });
    for(const b of doc.bonds.values())bonds.push([atoms.get(b.a),atoms.get(b.b)]);
    visibleAtoms=atoms;
    const ids=new Set(focus!=null?[focus]:area.ids);
    const active=new Set([...ids].map(id=>atoms.get(id)).filter(Boolean));
    const via=area?.via==null?[]:Array.isArray(area.via)?area.via:[area.via];
    if(focus==null)for(const i of via)if(atoms.has(i))active.add(atoms.get(i));
    layer.setAttribute('viewBox',[0,0,w,h].join(' '));
    const other=el('g',{class:'nw-highlight'});
    const width=Math.max(7,Math.min(15,k*doc.style.bondLength*.27));
    for(const [a,b] of bonds)if(active.has(a)&&active.has(b))other.append(
      el('line',{x1:a.x,x2:b.x,y1:a.y,y2:b.y,'stroke-width':width}));
    for(const i of via)active.delete(atoms.get(i));
    for(const a of active)other.append(el('circle',{cx:a.x,cy:a.y,r:Math.max(width*.5,Math.min(18,a.clear))}));
    layer.append(other);
    if(!open)return;
    const pt=(px,py)=>({x:(px-x)*k+(w-k*dx)/2,y:(py-y)*k+(h-k*dy)/2});
    const ink=[],bounds=[];
    for(const item of scene.items) {
      if(item.t==='line')ink.push([pt(item.x1,item.y1),pt(item.x2,item.y2),k*item.w]);
      if(item.t==='poly'||item.t==='polyline') {
        for(let n=2;n<item.pts.length;n+=2)ink.push([
          pt(item.pts[n-2],item.pts[n-1]),pt(item.pts[n],item.pts[n+1]),k*(item.w||.3)]);
      }
    }
    for(const {box:b} of scene.labels.values())if(b)bounds.push([pt(b.x1,b.y1),pt(b.x2,b.y2)]);
    const used=numbers(layer,w,h,locs,atoms,bonds,ink,bounds,focus);
    // Only show the separate index if some labels need it. Don't remove a
    // focused control when its location changes on resize.
    locbar.hidden=!locs.length||used.size===locs.length&&!locbar.contains(document.activeElement);
  }
  const observer=new ResizeObserver(draw);
  observer.observe(box);
  function nearest(event){
    const r=box.getBoundingClientRect();
    let hit=null,best=13;
    for(const [id,a] of visibleAtoms||[]){
      const d=Math.hypot(a.x-event.clientX+r.x,a.y-event.clientY+r.y);
      if(d<best){hit=id;best=d;}
    }
    if(hit==null)return null;
    // Select a structural part, preferring the most specific fragment at
    // the pointed site. A lone numbered vertex retains its local identity.
    const group=sections.filter(s=>s.key!=='parent'&&s.ids.includes(hit)).sort((a,b)=>a.ids.length-b.ids.length)[0];
    return group||{ids:[hit]};
  }
  function move(ev){
    if(!open||ev.pointerType==='touch')return;
    const next=nearest(ev);
    if(next===point||same(next,point))return;
    point=next;draw();
  }
  function leave(){if(point){point=null;draw();}}
  function click(ev){
    if(!open)return;
    const next=nearest(ev);
    if(next)applyPin(next);
    else{pin=null;point=null;draw();}
  }
  box.addEventListener('pointermove',move);
  box.addEventListener('pointerleave',leave);
  box.addEventListener('click',click);
  return {bar,mark,close:()=>{observer.disconnect();box.removeEventListener('pointermove',move);
    box.removeEventListener('pointerleave',leave);box.removeEventListener('click',click);}};
}
