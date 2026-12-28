import {numberValue} from './numeric-field.js';
import {tr} from './locale-core.js';

// Physical screen size is unknown to web views. A 50 mm reference lets the
// reader calibrate this display, without changing the output scale or DPI.
export function printSize(h,box,img){
  const key='opendraw.printScale.v1';
  let g=null,scalable=false;
  let saved;
  try{saved=+localStorage.getItem(key);}catch{}
  const active=h('input',{type:'checkbox',onchange:paint});
  const factor=h('input',{type:'number',min:30,max:350,value:saved>=30&&saved<=350?saved:100,
    'aria-label':tr('屏幕校准'),oninput:paint,onchange:()=>{
      const n=numberValue(factor);
      if(n>=30&&n<=350)try{localStorage.setItem(key,String(n));}catch{}
    }});
  const line=h('div',{class:'x-actual-rule'},'50 mm');
  const tools=h('div',{class:'x-calibration'},h('label',{},tr('屏幕校准'),factor,' %'),line);
  const controls=h('div',{class:'x-actual'},h('label',{class:'check'},active,tr('印刷尺寸预览')),tools);
  function paint(){
    const enabled=!!g&&active.checked;
    // Changing the export scope must not move the controls under the pointer.
    controls.hidden=!scalable;active.disabled=!g;
    tools.hidden=!active.checked;
    if(active.checked&&!enabled)line.style.width=5*96/2.54*(numberValue(factor)||100)/100+'px';
    box.classList.toggle('print-actual',enabled);
    if(enabled){
      const px=96/2.54*Math.min(350,Math.max(30,numberValue(factor)||100))/100;
      img.style.width=px*g.wCm+'px';img.style.height=px*g.hCm+'px';
      line.style.width=5*px+'px';
    }else{
      img.style.removeProperty('width');img.style.removeProperty('height');
      box.scrollTop=box.scrollLeft=0;
    }
  }
  return {controls,update(value,show=!!value){g=value;scalable=show;paint();}};
}
