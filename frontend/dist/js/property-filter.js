import {tr} from './i18n.js';

// Preserve atom case (Co and CO differ). A pasted display subscript is a
// count. Normalize charge signs only, preserving superscript isotope and
// charge digits so ¹³C, C₁₃ and C³⁺ remain distinct.
const formulaText=s=>String(s||'').replace(/\s+/g,'')
  .replace(/[₀-₉]/g,d=>String(d.codePointAt(0)-0x2080))
  .replace(/⁺/g,'+').replace(/[−⁻]/g,'-');
function bound(text){
  const s=text.trim().normalize('NFKC').replace(/−/g,'-').replace(',','.');
  if(!s)return null;
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))return NaN;
  const value=Number(s);
  return Number.isFinite(value)?value:NaN;
}
export function propertyFilter(conditions,formula){
  const needle=formulaText(formula);
  const invalid=[],rules=[];
  for(const [i,c] of conditions.entries()){
    const lo=bound(c.min),hi=bound(c.max);
    if(Number.isNaN(lo)||Number.isNaN(hi)){
      invalid.push({i,lo:Number.isNaN(lo),hi:Number.isNaN(hi),message:tr('请输入有效数值')});
    }else if(lo!==null&&hi!==null&&lo>hi){
      invalid.push({i,lo:true,hi:true,message:tr('下限不能大于上限')});
    }else if(lo!==null||hi!==null)rules.push({key:c.key,lo,hi});
  }
  return {invalid,count:rules.length,active:!!needle||!!rules.length,
    test(row){
      if(invalid.length||needle&&!formulaText(row.formula).includes(needle))return false;
      return rules.every(({key,lo,hi})=>Number.isFinite(row[key])&&(lo===null||row[key]>=lo)&&(hi===null||row[key]<=hi));
    }};
}

// Lives only while this dialog is open. A scope change replaces the worker,
// but keeps these inputs and reapplies them to the newly computed rows.
export function filterControls({h,button,select,toolbar,info,cols,tips,session,apply,all,stop}){
  const numeric=cols.slice(2).map(([key,name])=>[key,
    key==='mass'?tr('摩尔质量')+' (g/mol)':tips[key]&&!['tpsa','CrippenClogP','exact','acidPka','basePka','logS'].includes(key)?tips[key]:name]);
  const conditions=session.conditions??=[];
  const formula=h('input',{type:'search',maxlength:128,class:'lab-formula-search',autocomplete:'off',spellcheck:'false',
    value:session.formula||'',placeholder:tr('分子式包含…'),'aria-label':tr('按分子式筛选')});
  const list=h('div',{class:'lab-filters',id:'property-filters'});
  const toggle=button(tr('筛选条件'),()=>{
    session.open=!session.open;
    if(session.open&&!conditions.length)addCondition();
    else update();
  },'btn lab-filter-toggle');
  toggle.setAttribute('aria-controls',list.id);
  const clear=button(tr('清除筛选'),()=>{
    conditions.length=0;formula.value='';session.open=false;
    rebuild();update();toggle.focus();
  },'btn lab-clear');
  const add=button(tr('添加条件'),addCondition,'btn lab-filter-add');
  const slots=h('div',{class:'lab-conditions'});
  list.append(slots,add);
  info.append(list);
  toolbar.append(formula,toggle,clear,all,stop);
  function update(){
    session.formula=formula.value;
    const filter=propertyFilter(conditions,formula.value);
    toggle.setAttribute('aria-expanded',String(!!session.open));
    toggle.textContent=tr('筛选条件')+(filter.count?' · '+filter.count:'');
    add.disabled=conditions.length>=numeric.length;
    list.hidden=info.hidden=!session.open;
    clear.disabled=!formula.value&&!conditions.length;
    for(const [i,field] of Array.from(slots.children).entries()){
      const failure=filter.invalid.find(x=>x.i===i);
      const [lo,hi]=field.querySelectorAll('input');
      lo.setAttribute('aria-invalid',String(!!failure?.lo));
      hi.setAttribute('aria-invalid',String(!!failure?.hi));
    }
    apply(filter);
  }
  function addCondition(){
    const next=numeric.find(([key])=>!conditions.some(c=>c.key===key));
    if(!next)return;
    conditions.push({key:next[0],min:'',max:''});
    rebuild();update();
    slots.lastChild.querySelector('select').focus();
  }
  function rebuild(){
    slots.replaceChildren();
    for(const [idx,condition] of conditions.entries()){
      const metric=select(numeric,tr('分子性质'),condition.key);
      const limit=(key,caption)=>h('input',{type:'text',maxlength:20,inputmode:'decimal',
        value:condition[key],placeholder:caption,'aria-label':metric.selectedOptions[0].textContent+' · '+caption,
        autocomplete:'off',oninput:e=>{condition[key]=e.target.value;update();}});
      const remove=button('×',()=>{
        conditions.splice(idx,1);
        if(!conditions.length)session.open=false;
        rebuild();update();
        (slots.children[Math.min(idx,conditions.length-1)]?.querySelector('select')||toggle).focus();
      },'lab-remove',tr('移除条件'));
      remove.setAttribute('aria-label',tr('移除条件')+' · '+metric.selectedOptions[0].textContent);
      metric.onchange=()=>{
        condition.key=metric.value;rebuild();update();
        slots.children[idx].querySelector('select').focus();
      };
      slots.append(h('div',{class:'lab-condition',title:tr('按未舍入的数值筛选，包含上下限')},metric,
        limit('min',tr('下限')),h('span',{'aria-hidden':'true'},'–'),limit('max',tr('上限')),remove));
    }
  }
  formula.oninput=update;
  rebuild();update();
}
