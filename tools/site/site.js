'use strict';
function enableOfflineDownloads(files) {
  for(const link of document.querySelectorAll('a[download]')) {
    const file=link.getAttribute('href');
    if(!Object.hasOwn(files,file))continue;
    link.addEventListener('click',event=>{
      event.preventDefault();
      const bytes=Uint8Array.from(atob(files[file]),c=>c.charCodeAt(0));
      const a=document.createElement('a');
      a.download=file.split('/').at(-1);
      a.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    });
  }
}
(() => {
const one=(s,e=document)=>e.querySelector(s);
const all=(s,e=document)=>[...e.querySelectorAll(s)];
const en=document.documentElement.lang==='en';
const menu=one('#menu');
function closeNav(){
  menu.setAttribute('aria-expanded','false');one('#nav').classList.remove('opened');
}
menu.addEventListener('click',()=>{
  const visible=one('#nav').classList.toggle('opened');menu.setAttribute('aria-expanded',String(visible));
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){closeNav();menu.focus();}
});
document.addEventListener('click',e=>{if(!menu.contains(e.target))closeNav();});
const samples=all('.molecule');
let current=0,language=en?'en':'zh';
samples.forEach((s,n)=>{
  let fixed=Number(s.dataset.initial);
  const tokens=all('.token',s);
  function paint(active){
    for(const el of all('[data-mark]',s))el.classList.toggle('shown',active===Number(el.dataset.mark));
    for(const token of tokens){
      token.classList.toggle('chosen',active===Number(token.dataset.area));
      token.setAttribute('aria-pressed',String(fixed===Number(token.dataset.area)));
    }
  }
  function reset(){paint(fixed);}
  function toggle(area){fixed=fixed===area?-1:area;reset();}
  for(const token of tokens){
    const area=Number(token.dataset.area);
    token.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')paint(area);});
    token.addEventListener('pointerleave',reset);
    token.addEventListener('focus',()=>paint(area));
    token.addEventListener('blur',reset);
    token.addEventListener('click',()=>toggle(area));
    token.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle(area);}
      if(e.key==='Escape'){fixed=-1;reset();}
    });
  }
  // Use the application's actual atom coordinates, including the scale applied by the SVG.
  // Smaller sets take precedence if a locant and its parent contain the same atom.
  const svg=one('.compound',s),spots=all('[data-mark]',svg).map(g=>({area:Number(g.dataset.mark),atoms:all('circle',g)}))
    .sort((a,b)=>a.atoms.length-b.atoms.length);
  function nearest(e){
    const m=svg.getScreenCTM();
    if(!m)return -1;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
    let best=Math.min(11,Math.max(5.5,12/m.a)),area=-1;
    for(const g of spots) for(const c of g.atoms){
      const d=Math.hypot(c.cx.baseVal.value-p.x,c.cy.baseVal.value-p.y);
      if(d<best){best=d;area=g.area;}
    }
    return area;
  }
  svg.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    const area=nearest(e);svg.classList.toggle('picking',area>=0);
    paint(area<0?fixed:area);
  });
  svg.addEventListener('pointerleave',reset);
  svg.addEventListener('click',e=>{const area=nearest(e);if(area>=0)toggle(area);});
  for(const b of all('.step',s))b.addEventListener('click',()=>{
    current=(n+Number(b.dataset.step)+samples.length)%samples.length;
    samples.forEach((el,i)=>{el.hidden=i!==current;});
    const next=samples[current];
    one('[data-step="'+b.dataset.step+'"]',next).focus({preventScroll:true});
    one('#example-status').textContent=one('strong',next).textContent+' '+(current+1)+' / '+samples.length;
  });
  for(const b of all('[data-language]',s))b.addEventListener('click',()=>{
    language=b.dataset.language;
    for(const el of samples){
      for(const c of all('[data-language]',el))c.setAttribute('aria-pressed',String(c.dataset.language===language));
      for(const name of all('.compound-name',el))name.hidden=name.lang!==language;
    }
    reset();
  });
  paint(fixed);
});
const switches=all('.choice button');
function show(button){
  for(const b of switches){
    b.setAttribute('aria-expanded',String(b===button));
    one('.item-copy',b.closest('.choice')).hidden=b!==button;
    document.getElementById(b.getAttribute('aria-controls')).hidden=b!==button;
  }
}
for(const [i,button] of switches.entries()){
  button.addEventListener('click',()=>show(button));
  button.addEventListener('keydown',e=>{
    if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
    e.preventDefault();
    const n=e.key==='Home'?0:e.key==='End'?switches.length-1:
      (i+(['ArrowUp','ArrowLeft'].includes(e.key)?-1:1)+switches.length)%switches.length;
    switches[n].focus({preventScroll:true});show(switches[n]);
  });
}
const dlg=one('.zoom'),image=one('img',dlg);
for(const button of all('.expand')){
  button.addEventListener('click',()=>{
    const picture=one('img',button);
    image.src=picture.src;image.alt=picture.alt;dlg.showModal();
  });
}
dlg.addEventListener('click',e=>{if(e.target===dlg||e.target.closest('button'))dlg.close();});
dlg.addEventListener('close',()=>image.removeAttribute('src'));
if(!one('#search'))return;
const filters=all('[data-filter]'), search=one('#search'),examples=all('.case');
let group='all';
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[’′‵]/g,"'").replace(/[‐‑–−]/g,'-').replace(/\s+/g,'');
const haystacks=examples.map(ex=>normalize(ex.textContent));
function filter(){
  const words=search.value.trim().split(/\s+/).map(normalize);
  for(const b of filters)b.setAttribute('aria-pressed',String(group===b.dataset.filter));
  let count=0;
  for(const [i,ex] of examples.entries()){
    ex.hidden=(group!=='all'&&ex.dataset.category!==group)||!words.every(w=>haystacks[i].includes(w));
    if(!ex.hidden)count++;
  }
  one('#match').textContent=count+' / '+examples.length;
  one('#empty').hidden=count!==0;
}
search.addEventListener('input',filter);
for(const b of filters)b.addEventListener('click',()=>{group=b.dataset.filter;filter();});
one('#empty button').addEventListener('click',()=>{group='all';search.value='';filter();search.focus();});
const languageLink=one('.language'),href=languageLink.getAttribute('href');
function displayHash(){
 const target=examples.find(e=>'#'+e.id===location.hash);
 languageLink.setAttribute('href',href+(target?location.hash:''));
 if(!target)return;
 group=target.dataset.category;search.value='';filter();
 requestAnimationFrame(()=>target.scrollIntoView({block:'center',behavior:'instant'}));
}
displayHash();window.addEventListener('hashchange',displayHash);
for(const b of all('.term button')){
  b.addEventListener('click',async()=>{
    const p=one('p',b.parentElement),status=one('#copy-status');
    try{
      await navigator.clipboard.writeText(p.textContent);
      b.classList.add('copied');status.textContent=en?'Name copied':'已复制名称';
      setTimeout(()=>{b.classList.remove('copied');status.textContent='';},1600);
    }catch{
      const sel=window.getSelection();sel.removeAllRanges();sel.selectAllChildren(p);
      status.textContent=en?'Name selected. Copy it manually.':'已选中名称，请手动复制。';
    }
  });
}
})();
