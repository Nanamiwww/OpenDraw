import {tr} from './i18n.js';
import {splitChoices,maxConditions} from './markush.js';

// Keep each condition explicit. No formula or script evaluation. A choice
// invalidated by a list edit stays visibly missing until the user fixes it.
export function conditionEditor(h,columns,fields,initial,changed){
  const host=h('div',{class:'enum-logic'}),rules=h('div',{class:'enum-rules'});
  const ops=columns.length>1?[['different',tr('取代基不同')],['same',tr('取代基相同')],
    ['requires',tr('条件限定')],['excludes',tr('排除组合')]]:[];
  ops.push(['min',tr('非氢 R 基数 ≥')],['max',tr('非氢 R 基数 ≤')]);
  const rows=[];
  const select=(text,css)=>h('select',{'aria-label':text,class:css});
  function set(el,options,value){
    el.replaceChildren(...options.map(([v,name])=>h('option',{value:v},name)));
    if(value!=null)el.value=value;
    if(el.selectedIndex<0)el.prepend(h('option',{value:'',selected:true,disabled:true},'—'));
  }
  const insert=h('button',{type:'button',class:'btn small',onclick:()=>{
    const row=add({});if(!row)return;
    row.op.focus();changed();
  }},tr('添加条件'));
  host.append(rules,insert);
  function add(data){
    if(rows.length>=maxConditions)return;
    const op=select(tr('位点条件'),'enum-op'),a=select(tr('位点')+' 1','enum-left'),b=select(tr('位点')+' 2','enum-right');
    const when=select(tr('取代基')+' 1','enum-when'),then=select(tr('取代基')+' 2','enum-then'),count=select(tr('数量'),'enum-amount');
    const box=h('div',{class:'enum-rule'}),join=h('span',{class:'enum-join','aria-hidden':'true'});
    const remove=h('button',{type:'button',class:'btn small','aria-label':tr('删除条件'),onclick:()=>{
      rows.splice(rows.indexOf(row),1);box.remove();
      insert.disabled=false;changed();
    }},'×');
    set(op,ops,data.op);
    set(a,columns.map(c=>[c,c]),data.left??columns[0]);
    set(b,columns.map(c=>[c,c]),data.right??columns[1]);
    set(count,Array.from({length:columns.length+1},(_,i)=>[String(i),String(i)]),String(data.count??1));
    const fill=(el,site,value)=>{
      const i=columns.indexOf(site.value),vs=splitChoices(fields[i]?.value||'');
      set(el,vs.map(v=>[v,v]),value);
    };
    function options(reset=false){
      fill(when,a,reset?undefined:when.value);fill(then,b,reset?undefined:then.value);
    }
    fill(when,a,data.when);fill(then,b,data.then);
    const drawn=h('div',{class:'enum-predicate'},a,when,join,b,then);
    const head=h('div',{class:'enum-ophead'},op,count,remove);
    function refresh(){
      const numeric=['min','max'].includes(op.value);
      const conditional=['requires','excludes'].includes(op.value);
      count.hidden=!numeric;drawn.hidden=numeric;
      when.hidden=then.hidden=!conditional;
      drawn.classList.toggle('paired',conditional);
      join.textContent=({different:'≠',same:'=',requires:'→',excludes:'×'})[op.value]||'';
    }
    box.append(head,drawn);rules.append(box);
    const row={op,options,value:()=>!count.hidden?{op:op.value,count:count.value===''?null:Number(count.value)}:
      {op:op.value,left:a.value,right:b.value,...(when.hidden?{}:{when:when.value,then:then.value})}};
    rows.push(row);
    box.onchange=e=>{
      if(e.target===op)options(true);
      if(e.target===a||e.target===b){
        const other=e.target===a?b:a;
        if(a.value===b.value){other.value=columns.find(k=>k!==e.target.value)||'';options(true);}
        else if(e.target===a)fill(when,a);else fill(then,b);
      }
      refresh();changed();
    };
    refresh();insert.disabled=rows.length>=maxConditions;
    return row;
  }
  for(const r of initial)add(r);
  for(const f of fields)f.addEventListener('input',()=>{for(const r of rows)r.options();});
  return {host,insert,values:()=>rows.map(r=>r.value()),lock:value=>{
    for(const el of host.querySelectorAll('button,select'))el.disabled=value;
    insert.disabled=value||rows.length>=maxConditions;
  }};
}
