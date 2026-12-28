// One source of truth for labels, disabled entries and the committed value.
// Ordinary selects, touch, forced colours and hosts without the popover API
// keep their platform picker. An open desktop list only previews a value.
let serial=0;
// Build native groups as well. Restore the committed value after reparenting
// options, including in browsers with a system picker.
export function groupFormats(select,sections){
  const selected=select.value;
  const items=new Map(Array.from(select.options,o=>[o.value,o]));
  for(const [label,keys] of sections){
    const group=document.createElement('optgroup');group.label=label;
    for(const key of keys)if(items.has(key)){group.append(items.get(key));items.delete(key);}
    if(group.children.length)select.append(group);
  }
  if(items.has(selected)||[...select.options].some(o=>o.value===selected))select.value=selected;
}
export function formatPicker(select){
  // Mark the native fallback as well: its Enter key must never trigger
  // a default Export action in the containing dialog.
  select.dataset.formatPicker='';
  const detach=()=>{delete select.dataset.formatPicker;};
  if(!HTMLElement.prototype.showPopover)return detach;
  const native=matchMedia('(forced-colors:active), (pointer:coarse)');
  const all=new AbortController(),listen=(node,type,fn,options={})=>node.addEventListener(type,fn,{signal:all.signal,...options});
  const id='od-formats-'+(++serial);
  let popup=null,controller=null,entries=[],at=-1,query='',last=0;
  function close(focus=false){
    if(!popup)return;
    controller.abort();controller=null;
    const box=popup;popup=null;entries=[];at=-1;query='';last=0;
    select.setAttribute('aria-expanded','false');
    select.removeAttribute('aria-controls');
    box.remove();
    if(focus&&select.isConnected&&!select.disabled)select.focus({preventScroll:true});
  }
  function sync(){
    close();
    if(native.matches){
      select.classList.remove('format-picker');
      select.removeAttribute('aria-expanded');select.removeAttribute('aria-haspopup');
    }else{
      select.classList.add('format-picker');
      select.setAttribute('aria-haspopup','listbox');select.setAttribute('aria-expanded','false');
    }
  }
  function place(){
    if(!popup)return;
    const r=select.getBoundingClientRect(),box=popup,bound=select.closest('.dbody')?.getBoundingClientRect();
    if(!r.width||!r.height||r.bottom<0||r.top>innerHeight||bound&&(r.bottom<bound.top||r.top>bound.bottom)){close();return;}
    const w=innerWidth,h=innerHeight,margin=8,space=5;
    const below=h-r.bottom-margin-space,above=r.top-margin-space;
    box.style.minWidth=Math.min(Math.max(select.options.length<=5?144:220,r.width),w-2*margin)+'px';
    box.style.maxHeight='none';
    const ideal=box.offsetHeight,up=ideal>below&&above>below;
    const room=Math.max(0,up?above:below);
    box.style.maxHeight=Math.min(ideal,room)+'px';
    const left=Math.min(r.left,w-margin-box.offsetWidth);
    box.style.left=Math.round(Math.max(margin,left))+'px';
    box.style.top=Math.round(up?r.top-space-box.offsetHeight:r.bottom+space)+'px';
    // Measuring the unconstrained list can reset scrollTop. Keep the
    // keyboard preview visible when the window or dialog changes size.
    if(at>=0)highlight(at);
  }
  const available=i=>entries[i]&&!entries[i].opt.matches(':disabled')&&!entries[i].opt.hidden;
  function highlight(i,scroll=true){
    if(!popup||!available(i))return;
    if(at>=0)entries[at].row.classList.remove('active');
    const {row}=entries[at=i];
    row.classList.add('active');
    popup.setAttribute('aria-activedescendant',row.id);
    if(scroll){
      const b=popup.getBoundingClientRect(),r=row.getBoundingClientRect();
      if(r.top<b.top+6)popup.scrollTop+=r.top-b.top-6;
      if(r.bottom>b.bottom-6)popup.scrollTop+=r.bottom-b.bottom+6;
    }
  }
  function move(from,dir){
    for(let i=from+dir;i>=0&&i<entries.length;i+=dir)if(available(i)){highlight(i);return;}
  }
  function choose(i){
    if(!popup||!available(i)||select.disabled)return;
    const changed=select.selectedIndex!==i;
    select.selectedIndex=i;close(true);
    if(changed)for(const name of ['input','change'])select.dispatchEvent(new Event(name,{bubbles:true}));
  }
  function find(key){
    const now=performance.now(),k=key.toLocaleLowerCase();
    query=now-last>800||query===k?k:query+k;last=now;
    const n=entries.length;
    for(const prefix of [true,false])for(let t=0;t<n;t++){
      const i=(at+t+(query.length===1?1:0)+n)%n;
      if(!available(i))continue;
      const v=entries[i].opt.label.trim().toLocaleLowerCase();
      if(prefix?v.startsWith(query):v.includes(query)){highlight(i);return;}
    }
  }
  function key(e){
    if(native.matches||e.isComposing||select.disabled)return;
    const k=e.key;
    if((e.ctrlKey||e.metaKey)&&k!=='Enter')return;
    if(k==='Tab'){close(true);return;}
    if(k==='Escape'&&!popup)return;
    const char=k.length===1&&k!==' '&&!e.altKey;
    if(!char&&!['Escape','Enter',' ','F4','PageUp','PageDown','Home','End','ArrowUp','ArrowDown'].includes(k))return;
    e.preventDefault();e.stopPropagation();
    if(k==='Escape'){close(true);return;}
    if(popup&&(['Enter',' ','F4'].includes(k)||e.altKey&&k==='ArrowUp')){choose(at);return;}
    if(!popup){
      if(!open())return;
      if(['Enter',' ','F4'].includes(k)||e.altKey)return;
    }
    if(k==='Home'||k==='PageUp')move(-1,1);
    else if(k==='End'||k==='PageDown')move(entries.length,-1);
    else if(k==='ArrowUp'||k==='ArrowDown')move(at,k==='ArrowUp'?-1:1);
    else if(char)find(k);
  }
  function open(){
    if(popup||select.disabled||!select.isConnected||native.matches)return false;
    const parent=select.closest('.dialog')||select.parentNode;
    const box=popup=document.createElement('div');
    box.id=id;box.className='format-list';box.tabIndex=-1;box.popover='manual';
    box.setAttribute('role','listbox');box.setAttribute('aria-label',select.getAttribute('aria-label')||'');
    let before=null,container=box;
    for(const opt of select.options){
      const group=opt.closest('optgroup');
      if(group!==before){
        before=group;container=box;
        if(group){
          container=document.createElement('div');container.setAttribute('role','group');container.setAttribute('aria-label',group.label);
          const title=document.createElement('div');title.className='format-label';title.textContent=group.label;
          title.setAttribute('aria-hidden','true');container.append(title);box.append(container);
        }
      }
      const row=document.createElement('div'),i=entries.length;
      row.id=id+'-'+i;row.className='format-row';row.setAttribute('role','option');
      row.setAttribute('aria-selected',String(opt.selected));row.setAttribute('aria-disabled',String(opt.matches(':disabled')));
      row.hidden=opt.hidden;row.textContent=opt.label;
      row.addEventListener('pointermove',()=>highlight(i,false));
      row.addEventListener('click',()=>choose(i));
      entries.push({opt,row});container.append(row);
    }
    controller=new AbortController();
    const during=(obj,type,fn,capture=false)=>obj.addEventListener(type,fn,{capture,signal:controller.signal});
    during(box,'keydown',key);
    during(box,'mousedown',e=>{if(e.target!==box)e.preventDefault();});
    const outside=e=>{if(select!==e.target&&!box.contains(e.target))close();};
    during(document,'pointerdown',outside,true);
    during(document,'focusin',outside,true);
    during(window,'blur',()=>close());
    during(window,'resize',place);
    during(document,'scroll',e=>{if(!box.contains(e.target))place();},true);
    const observer=new MutationObserver(()=>close(!select.disabled));
    observer.observe(select,{childList:true,attributes:true,subtree:true,attributeFilter:['disabled','hidden']});
    controller.signal.addEventListener('abort',()=>observer.disconnect());
    select.setAttribute('aria-expanded','true');select.setAttribute('aria-controls',id);
    parent.append(box);
    try{box.showPopover();}catch{close();return false;}
    place();
    if(!popup)return false;
    box.focus({preventScroll:true});
    if(available(select.selectedIndex))highlight(select.selectedIndex);
    else move(-1,1);
    if(at<0){close(true);return false;}
    return true;
  }
  listen(select,'keydown',key);
  listen(select,'pointerdown',e=>{
    if(e.button!==0||e.pointerType==='touch'||native.matches)return;
    if(popup){e.preventDefault();close(true);}
    else if(open())e.preventDefault();
  });
  listen(select,'click',e=>{
    if(native.matches||e.pointerType==='touch')return;
    if(e.detail===0&&!popup&&open())e.preventDefault();
    else if(popup)e.preventDefault();
  });
  listen(native,'change',sync);sync();
  return ()=>{close();all.abort();detach();};
}
