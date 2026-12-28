// A local view control. Zooming never changes the document or its history.
import { tr, shortcut } from './i18n.js';
import { trimNum } from './util.js';
import { MIN_ZOOM, MAX_ZOOM, zoomRegion } from './view-zoom.js';

export function showZoom(ui,h,anchor) {
  if(ui.popup?.kind==='zoom'){ui.closePopup();return;}
  if(ui.modal||ui.editLocked||ui.ed.drag)return;
  ui.closePopup();
  const ed=ui.ed;
  const title=tr('缩放比例');
  const field=h('input',{type:'text',inputmode:'decimal',autocomplete:'off',maxlength:12,
    value:trimNum(ed.zoom*100,2),'aria-label':title,'aria-describedby':'zoom-bounds'});
  const note=h('span',{id:'zoom-bounds',role:'status'},MIN_ZOOM*100+'% – '+MAX_ZOOM*100+'%');
  const apply=h('button',{type:'button',class:'btn small primary'},tr('确定'));
  const percent=h('span',{'aria-hidden':'true'},'%');
  const box=h('div',{class:'popover zoom-pop',role:'dialog','aria-label':title},
    h('div',{class:'zoom-head'},h('strong',{},title),note),
    h('div',{class:'zoom-entry'},h('label',{},field,percent),apply));
  const current=ui.app.tabs?.active;
  const choose=run=>{
    if(ui.popup?.el!==box)return;
    ui.closePopup();
    if(current!==ui.app.tabs?.active||ui.modal||ui.editLocked||ed.drag)return;
    run();
    if(!ui.popup)ed.svg.focus({preventScroll:true});
  };
  const validate=()=>{
    const normalized=field.value.normalize('NFKC').trim();
    percent.hidden=normalized.endsWith('%');
    const raw=normalized.replace(/%$/,'').trim().replace(',','.');
    const v=/^\d+(\.\d*)?$/.test(raw)?Number(raw):NaN;
    const ok=v>=MIN_ZOOM*100&&v<=MAX_ZOOM*100;
    apply.disabled=!ok;
    field.setAttribute('aria-invalid',String(!ok));
    box.classList.toggle('invalid',!ok);
    return ok?v:null;
  };
  field.addEventListener('input',validate);
  const submit=()=>{
    const v=validate();
    if(v!=null)choose(()=>{
      // The editor is shared by tabs. A typed percentage belongs to this view.
      ed.setZoom(v/100,null,false,true);
    });
    else field.select();
  };
  apply.addEventListener('click',submit);
  const presets=h('div',{class:'zoom-presets'});
  for(const v of [25,50,75,100,125,150,200,300,400,600,800,1600]){
    const b=h('button',{type:'button','aria-pressed':String(Math.abs(ed.zoom*100-v)<0.001)},v+'%');
    b.addEventListener('click',()=>choose(()=>ed.setZoom(v/100)));
    presets.append(b);
  }
  box.append(presets);
  for(const [text,key,run,disabled] of [[tr('适合窗口'),'Ctrl+0',()=>ed.fit(),false],
      [tr('缩放到选区'),'Ctrl+2',()=>ed.fitSelection(),!ed.hasSelection()],
      [tr('框选放大'),'Ctrl+3',()=>ui.zoomBox(),false],
      [tr('上一视图'),'Ctrl+4',()=>ed.previousView(),!ed.hasPreviousView()]]) {
    const b=h('button',{type:'button',class:'zoom-command',disabled},h('span',{},text),h('kbd',{},shortcut(key)));
    b.addEventListener('click',()=>choose(run));
    box.append(b);
  }
  box.addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229){e.stopPropagation();return;}
    if(e.key==='Enter'&&e.target===field){e.preventDefault();e.stopPropagation();submit();return;}
    if(e.key==='Tab'){
      const list=[...box.querySelectorAll('input,button:not(:disabled)')];
      if(e.shiftKey?e.target===list[0]:e.target===list.at(-1)){
        e.preventDefault();list[e.shiftKey?list.length-1:0].focus();
      }
    }
  });
  anchor.setAttribute('aria-expanded','true');
  document.getElementById('popups').append(box);
  const r=anchor.getBoundingClientRect();
  box.style.right=Math.max(6,window.innerWidth-r.right-34)+'px';
  box.style.bottom=(window.innerHeight-r.top+6)+'px';
  ui.popup={kind:'zoom',el:box,anchor,close:()=>anchor.setAttribute('aria-expanded','false')};
  field.focus({preventScroll:true});
  field.select();
}

// A transient layer owns the complete gesture. It neither changes tools
// nor touches the scene, selection, clipboard or pending history.
export function startZoomBox(ui,h) {
  const ed=ui.ed;
  if(ui.modal||ui.editLocked||ed.drag||ed.editing)return;
  ui.closePopup();
  const doc=ui.doc, version=doc.version, epoch=ui.app.docEpoch;
  const screen=ed.svg.getBoundingClientRect(), size=ed.viewRectScreen();
  if(!size.width||!size.height)return;
  const z=ed.zoom,x=ed.pan.x,y=ed.pan.y;
  const mark=h('div',{class:'zoom-marquee','aria-hidden':'true'});
  const surface=h('div',{class:'canvas-zoom-box',tabindex:'-1',role:'region','aria-label':tr('框选放大')},mark);
  Object.assign(surface.style,{left:screen.left+'px',top:screen.top+'px',width:size.width+'px',height:size.height+'px'});
  mark.hidden=true;
  const active=()=>ui.popup?.el===surface;
  const close=()=>{if(active())ui.closePopup();};
  const valid=()=>{
    if(!active()||ui.doc!==doc||ui.app.docEpoch!==epoch||doc.version!==version||
       ed.drag||ed.editing||ui.modal||ui.editLocked||ed.zoom!==z||ed.pan.x!==x||ed.pan.y!==y)return false;
    const r=ed.svg.getBoundingClientRect(),v=ed.viewRectScreen();
    return r.left===screen.left&&r.top===screen.top&&v.width===size.width&&v.height===size.height;
  };
  const xy=e=>({x:Math.max(0,Math.min(size.width,e.clientX-screen.left)),
                y:Math.max(0,Math.min(size.height,e.clientY-screen.top))});
  let start=null, pointer=null;
  surface.addEventListener('pointerdown',e=>{
    e.preventDefault();
    if(e.button!==0||pointer!==null||e.isPrimary===false)return;
    if(!valid()){close();return;}
    start=xy(e);
    pointer=e.pointerId;
    surface.setPointerCapture(pointer);
  });
  surface.addEventListener('pointermove',e=>{
    if(e.pointerId!==pointer)return;
    const p=xy(e),w=Math.abs(p.x-start.x),h=Math.abs(p.y-start.y);
    mark.hidden=Math.max(w,h)<5;
    Object.assign(mark.style,{left:Math.min(start.x,p.x)+'px',top:Math.min(start.y,p.y)+'px',
      width:Math.max(1,w)+'px',height:Math.max(1,h)+'px'});
  });
  surface.addEventListener('pointerup',e=>{
    if(e.pointerId!==pointer)return;
    e.preventDefault();
    const ok=valid()&&e.button===0;
    close();
    if(ok)zoomRegion(ed,start,xy(e));
  });
  for(const name of ['lostpointercapture','pointercancel'])surface.addEventListener(name,e=>{
    if(e.pointerId===pointer)close();
  });
  surface.addEventListener('contextmenu',e=>{e.preventDefault();close();});
  surface.addEventListener('wheel',e=>e.preventDefault(),{passive:false});
  ed.leaveCanvas();
  document.getElementById('popups').append(surface);
  // Invoking a menu through UI Automation can briefly transfer focus out
  // of WebView2 and back. A drag, unlike a waiting tool, must stop at once.
  let focusCheck;
  const onBlur=()=>{
    if(pointer!==null){close();return;}
    clearTimeout(focusCheck);
    focusCheck=setTimeout(()=>{if(!document.hasFocus())close();},60);
  };
  window.addEventListener('blur',onBlur);
  ui.popup={kind:'zoom-box',el:surface,anchor:ed.svg,close:()=>{
    clearTimeout(focusCheck);
    window.removeEventListener('blur',onBlur);
  }};
  surface.focus({preventScroll:true});
}

