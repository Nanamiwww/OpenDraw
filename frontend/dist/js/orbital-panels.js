import {tr} from './locale-core.js';
import {createViewer} from './conformer-scene.js';
import {drawLobes} from './orbital-render.js';
import {orbitalError,stateLabel} from './orbital-data.js';
import {fixed,gridDescription} from './orbital-present.js';

export function orbitalPanels(h,stage,dom,alive,getData,onChange){
  const {saveAs,level,hyd,opacity,palette,paint,labels,dipole,field}=dom;
  const pair=[0,1].map(idx=>{
    const canvas=h('canvas',{tabindex:'0','aria-label':tr('三维结构，方向键旋转，加减键缩放，Home 复位')});
    const menu=h('select',{'aria-label':idx?'LUMO':'HOMO'}),value=h('strong',{}),description=h('div',{class:'mo-grid-info'});
    const layer={meshes:null,opacity:.85,draw:drawLobes,linked:()=>pair.map(p=>p.layer),onView:(axis,zoom)=>pair[1-idx].viewer.setCamera(axis,zoom)};
    const viewer=createViewer(canvas,null,layer);
    const box=h('div',{class:'mo-panel'},h('div',{class:'mo-heading'},menu,value),canvas,description);
    stage.append(box);
    let worker=null,reject=null,seq=0,version=0;
    const stop=()=>{
      worker?.terminate();worker=null;seq++;reject?.(Error('cancel'));reject=null;
      box.classList.remove('pending');version++;
    };
    const kind=()=>idx===0&&['valence','spin'].includes(field.value)?field.value:'mo';
    function request(exportCube=false,fine=false){
      const first=!worker;
      if(first)worker=new Worker(new URL('./orbital-worker.js',import.meta.url),{type:'module'});
      if(reject)reject(Error('cancel'));
      const id=++seq,index=Number(menu.value);
      return new Promise((resolve,fail)=>{
        reject=fail;
        worker.onerror=e=>{e.preventDefault();if(seq===id){reject=null;stop();fail(Error(orbitalError('surface')));}};
        worker.onmessage=({data:out})=>{
          if(out.id!==seq||seq!==id)return;
          reject=null;
          if(out.error)fail(Error(orbitalError(out.error)));
          else if(!exportCube&&!out.pair.some(p=>p.faces.length))fail(Error(orbitalError('surface')));
          else resolve(out);
        };
        const {model,conf,result,full}=getData();
        worker.postMessage({id,index,level:Number(level.value),data:first?{model,conf,result,full}:null,exportCube,fine,kind:kind()});
      });
    }
    const caption=()=>(menu.hidden?'':menu.selectedOptions[0]?.textContent+'   ')+value.textContent;
    function decorate(){
      layer.palette=palette.value;layer.labels=labels.checked;layer.paintCharges=paint.checked;
      layer.showDipole=dipole.checked;layer.opacity=Number(opacity.value)/100;
      viewer.configure(hyd.checked,'sticks');
    }
    async function render(){
      const data=getData();
      if(!data)return;
      const r=data.result,idxMO=Number(menu.value),ticket=++version;
      const type=idx===0?field.value:'mo';
      layer.meshes=null;layer.potential=null;
      layer.hideSurface=type==='atoms';menu.hidden=type!=='mo';
      description.textContent='';value.title='';
      decorate();
      const name=type==='mo'?stateLabel(r.homo,idxMO,r):field.selectedOptions[0].textContent;
      saveAs.querySelector(idx?'option[value="right"]':'option[value="left"]').textContent=name+'  CUBE';
      if(type==='esp'||type==='atoms'){
        if(type==='esp'){
          layer.potential=r.esp;
          const [lo,hi]=r.esp.reduce(([a,b],p)=>[Math.min(a,p[3]),Math.max(b,p[3])],[Infinity,-Infinity]);
          layer.espLimit=layer.lockedLimit??Math.max(.00001,Math.abs(lo),Math.abs(hi));
          value.textContent='ESP · '+r.esp.length+' '+tr('采样点');
          description.textContent='V = '+lo.toFixed(5)+' … '+hi.toFixed(5)+' a.u. · '+tr('红色为负，蓝色为正');
        }else{
          value.textContent=tr('原子与键');
          description.textContent=r.engine;
        }
        box.classList.remove('pending');pair.forEach(p=>p.viewer.redraw());return;
      }
      box.classList.add('pending');
      value.textContent=type==='mo'?fixed(r.levels[idxMO])+' eV':name+'   '+Number(level.value)+' e/bohr³';
      if(type==='mo')value.title=r.levels[idxMO].toFixed(6)+' eV';
      try{
        const out=await request();
        if(!alive()||ticket!==version||data!==getData())return;
        layer.meshes=out.pair;
        description.textContent=gridDescription(out.stats,Number(level.value));
        description.title=description.textContent;
        description.classList.toggle('edge',out.stats.boundary>=Number(level.value));
        pair.forEach(p=>p.viewer.redraw());
      }finally{if(ticket===version)box.classList.remove('pending');}
    }
    function set(){
      stop();layer.meshes=null;layer.potential=null;
      const data=getData();
      if(!data){viewer.set(null);return;}
      const {model,conf:at,result:r}=data;
      layer.charges=r.charges;layer.dipole=r.dipole;
      viewer.set(model,at);decorate();
      const choices=r.mos.map((_,k)=>k+r.start).filter(i=>idx?i>r.homo:i<=r.homo);
      if(!idx)choices.reverse();
      const label=i=>(r.channel?r.channel+' ':'')+stateLabel(r.homo,i,r);
      menu.replaceChildren(...choices.map(i=>h('option',{value:i},label(i))));
      menu.setAttribute('aria-label',label(choices[0]));
    }
    menu.addEventListener('change',()=>onChange([idx]));
    const ready=()=>!!layer.meshes||!!layer.potential||layer.hideSurface;
    return {viewer,layer,menu,canvas,box,stop,request,caption,render,set,decorate,ready,kind};
  });
  return pair;
}

export function levelLadder(h,ladder,r,select){
  const top=r.levels[r.start+r.mos.length-1],bottom=r.levels[r.start];
  const energy=h('div',{class:'mo-scale','aria-hidden':'true'}),levels=h('div',{class:'mo-rows'});
  const offset=v=>100*(top-v)/Math.max(.001,top-bottom)+'%';
  for(let k=r.start+r.mos.length-1;k>=r.start;k--){
    const n=k>r.homo?1:0,name=stateLabel(r.homo,k,r),ev=r.levels[k],occ=r.occupation[k];
    const line=h('i',{class:n?'empty':'filled',style:{top:offset(ev)},title:name+'   '+ev.toFixed(6)+' eV   ·   n = '+occ});
    const mark=r.fractional?String(Number(occ.toFixed(5))):occ>1.5?'↑↓':occ>.5?r.channel==='β'?'↓':'↑':'—';
    const b=h('button',{type:'button',onclick:()=>select(n,k)},
      h('span',{},'MO '+(k+1)),h('b',{},name),h('span',{},mark),h('span',{},fixed(ev)+' eV'));
    b.title=line.title;
    energy.append(line);levels.append(b);
    b.onmouseenter=b.onfocus=()=>line.classList.add('focus');
    b.onmouseleave=b.onblur=()=>line.classList.remove('focus');
  }
  ladder.replaceChildren(energy,levels);
}
