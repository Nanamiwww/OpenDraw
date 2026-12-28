'use strict';
// Each chapter is identified by the durable numeric ID shared by all languages.
(() => {
 const host=document.querySelector('.od-guide'),sel=document.querySelector('#lang'),home=document.querySelector('.home');
 const names=window.guideLanguages;
 for(const [code,name] of Object.entries(names)){
   const option=document.createElement('option');option.value=option.lang=code;option.textContent=name;sel.append(option);
 }
 let language='',requested=0,observer;
 const anchor=()=>host.querySelector('article:not([hidden])')?.id;
 function destination(){
   const [,l,id]=/^#([a-z]{2}(?:-[A-Z]{2})?)\/(guide-\d{2,3})$/.exec(location.hash)||[];
   return [Object.hasOwn(names,l)?l:'zh-CN',id||'guide-01'];
 }
 function setAddress(){
   const id=anchor();
   if(id && language && destination()[0]===language && location.hash!=='#'+language+'/'+id)history.replaceState(null,'','#'+language+'/'+id);
 }
 function jump(id){
   const pages=[...host.querySelectorAll('article')];
   const n=pages.findIndex(p=>p.id===id),buttons=host.querySelectorAll('.od-index button');
   const field=host.querySelector('input');
   if(!field)return;
   if(field.value){field.value='';field.dispatchEvent(new Event('input'));}
   buttons[Math.max(n,0)]?.click();setAddress();
 }
 window.openDrawManual=({locale,source,strings})=>{
   if(destination()[0]!==locale||String(requested)!==document.currentScript?.dataset.request)return;
   observer?.disconnect();
   language=sel.value=document.documentElement.lang=locale;
   home.setAttribute('href',locale.startsWith('zh')?'../index.html':'../index-en.html');
   document.title=source.split('\n')[0].slice(2);
   document.querySelector('#title').textContent=document.title;
   mountManual(host,source,file=>file,undefined,key=>strings[key]??key);
   for(const e of host.querySelectorAll('img'))e.decoding='async';
   jump(destination()[1]);
   observer=new MutationObserver(setAddress);
   observer.observe(host.querySelector('.od-pages'),{attributes:true,attributeFilter:['hidden'],subtree:true});
   host.removeAttribute('aria-busy');
 };
 function load(){
   const [locale,id]=destination();
   const token=++requested;
   if(language===locale){sel.value=language;host.removeAttribute('aria-busy');jump(id);return;}
   host.setAttribute('aria-busy','true');
   const script=document.createElement('script');
   script.dataset.request=String(token);
   script.src='books/'+locale+'.js';
   script.onload=()=>script.remove();
   script.onerror=()=>{
     script.remove();
     if(requested!==token)return;
     host.removeAttribute('aria-busy');
     const error=document.createElement('p');
     error.className='book-error';error.textContent='无法打开手册 / Manual unavailable ('+names[locale]+')';
     host.replaceChildren(error);language='';sel.value=locale;
   };
   document.head.append(script);
 }
 sel.onchange=()=>{location.hash=sel.value+'/'+(anchor()||destination()[1]);};
 window.addEventListener('hashchange',load);
 load();
})();
