import {tr} from './i18n.js';
import {decimals} from './display-precision.js';

// A site list in descending chemical shift, independent of the current
// sort and zoom. Only explicit results from the splitting model include J.
export function shiftList({points,modeName,key,mhz,label,places,licence,assignment}) {
  const valid=points.filter(p=>Number.isFinite(p.x)).sort((a,b)=>b.x-a.x);
  if(!valid.length)return '';
  const shifts=valid.map(p=>{
    const info=[];
    if(p.pattern)info.push(p.pattern,'J ≈ '+p.couplings.map(g=>g.hz.toFixed(1)).join(', ')+' Hz');
    if(key==='1H')info.push(p.weight+'H');
    if(assignment?.(p))info.push(assignment(p));
    if(p.generic)info.push(tr('通用'));
    return decimals(p.x,places)+(info.length?' ('+info.join(', ')+')':'');
  });
  const missing=points.length-valid.length;
  const settings=[mhz+' MHz',label].filter(Boolean).join(', ');
  const line=tr('预测')+' · '+modeName+' NMR ('+settings+') δ '+shifts.join(', ')+' ppm';
  return [line,missing?tr('无预测值的位点 {0}',missing):'',licence].filter(Boolean).join('\r\n');
}

// Keep original point identities when sorting, including coincident peaks.
// A table has one keyboard stop, regardless of the number of signals.
export function peakTable({h,data,columns,points,values,preciseRows,sortKeys,pick,focus,paired,onSort,previous}) {
  const rows=new Map(),order=points.slice(),body=h('tbody'),heads=[];
  let sort=null,chosen=null,reference=false;
  const collator=new Intl.Collator(document.documentElement.lang||undefined,{numeric:true});
  const compare=(a,b,direction)=>{
    if(a==null||b==null)return (a==null)-(b==null);
    return direction*(typeof a==='number'&&typeof b==='number'?a-b:collator.compare(a,b));
  };
  function reorder(column,dir) {
    sort={column,dir};
    for(const [i,cell] of heads.entries()) {
      if(i===column)cell.setAttribute('aria-sort',dir>0?'ascending':'descending');
      else cell.removeAttribute('aria-sort');
    }
    order.sort((a,b)=>compare(sortKeys[a.index][column],sortKeys[b.index][column],dir)||a.index-b.index);
    body.replaceChildren(...order.map(p=>rows.get(p)));
    data.scrollTop=0;
    onSort(order.map(p=>values[p.index]),order);
  }
  for(const [i,label] of columns.entries()){
    const toggle=h('button',{type:'button',class:'sp-sort',onclick:()=>reorder(i,sort?.column===i?-sort.dir:1)},label==='m/z'?h('i',{},label):label);
    heads.push(h('th',{scope:'col'},toggle));
  }
  const overReference=(p,e)=>paired&&e.target.closest('td')?.cellIndex===2&&Number.isFinite(p.reference);
  function navigate(e,p) {
    const idx=order.indexOf(p);
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    const steps={ArrowUp:idx-1,ArrowDown:idx+1,Home:0,End:order.length-1};
    if(Object.hasOwn(steps,e.key)){
      const next=order[Math.max(0,Math.min(order.length-1,steps[e.key]))];
      rows.get(next).focus({preventScroll:true});
      pick(next,true,reference&&Number.isFinite(next.reference));
    }else if(paired&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&Number.isFinite(p.reference)){
      pick(p,true,e.key==='ArrowRight');
    }else if(e.key==='Enter')focus(p,reference&&p===chosen);
    else return;
    e.preventDefault();e.stopPropagation();
  }
  for (const p of order){
    const row=h('tr',{tabindex:-1,onpointermove:e=>{
        const ref=overReference(p,e);
        if(chosen!==p||reference!==ref)pick(p,false,ref);
      },onfocus:()=>{if(p!==chosen)pick(p,false,reference&&Number.isFinite(p.reference));},
      onclick:e=>pick(p,false,overReference(p,e)),ondblclick:e=>focus(p,overReference(p,e)),
      onkeydown:e=>navigate(e,p)},
      values[p.index].map((x,j)=>{
        const full=preciseRows?.[p.index]?.[j];
        return h('td',full&&full!==x?{title:full}:{},x===''?'—':x);
      }));
    rows.set(p,row);body.append(row);
  }
  data.replaceChildren(h('table',{class:'sp-table'},h('thead',{},h('tr',{},heads)),body));
  if(previous && previous.column<columns.length)reorder(previous.column,previous.dir);
  return {
    get sort(){return sort;},
    select(p,scroll,ref){
      const old=rows.get(chosen),row=rows.get(p);
      if(!row)return;
      if(old){old.removeAttribute('aria-current');old.classList.remove('picked','sp-ref');old.tabIndex=-1;}
      chosen=p;reference=!!ref;
      row.classList.add('picked');
      row.classList.toggle('sp-ref',reference);
      row.setAttribute('aria-current','true');row.tabIndex=0;
      if(scroll)row.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  };
}
