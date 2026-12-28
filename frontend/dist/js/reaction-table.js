import { tr } from './i18n.js';
import { analysisGroups, worksheetConflict, reactionArrow, reactionDefaults, balance, evaluate, coefficient, displayFormula } from './stoichiometry.js';
import { fixed } from './analysis.js';
import { worksheetCell } from './worksheet-data.js';
import {percentage,compact} from './display-precision.js';

const number=n=>Number.isFinite(n)?String(+n.toPrecision(6)):'';
// Limit significant digits on screen only. TSV and clipboard keep six significant digits.
const shown=(x,digits)=>{
  if (!Number.isFinite(x)) return '';
  return compact(x,digits);
};
export function reactionTable({session,doc,ed,rows,h,button,select,toolbar,info,view,enable,message,structure,formula}) {
  const arrow=reactionArrow(doc,ed.sel.arrows);
  const step=reactionDefaults(doc,arrow,rows);
  // A saved scope may omit an agent. Verify roles against the complete
  // step without expanding or overwriting the scope the user chose.
  const imported=arrow?.rxn?(step.source??reactionDefaults(doc,arrow,analysisGroups(doc)).source):null;
  const hint=session.reviewed;
  // Scope changes must not carry inferred roles to new or partial rows.
  const proposed=new Map((hint?.work||[]).filter(r=>r.role!=='omit').map(r=>[r.key,r]));
  const useHint=!!arrow&&!step.degenerate&&hint?.id===arrow.id&&!!proposed.size&&rows.length===proposed.size&&
    rows.every(r=>proposed.has(r.key))&&(!arrow.rxn||!!step.source);
  const roles=[['in',tr('反应物')],['out',tr('产物')],['omit',tr('排除')]];
  const units=['mg','g','mmol','mL'].map(s=>[s,s]);
  const sheet=session.sheet;
  sheet.restored=false;
  const defaults=r=>{
    const proposal=useHint?proposed.get(r.key):null;
    const role=proposal?.role??step.role(r);
    return {role:role==='agent'?'omit':role,coeff:proposal?.coeff||'1',amount:'',unit:'mg',strength:'',purity:'100'};
  };
  sheet.show(rows);
  const reset=rows.map(r=>sheet.restore(r,defaults(r))).some(Boolean);
  const remember=h('input',{type:'checkbox',class:'lab-keep',checked:sheet.keep});
  const note=h('span',{class:'lab-storage'});
  const clear=sheet.different||sheet.otherSteps||sheet.clearAll?
    h('input',{type:'checkbox',class:'lab-clear-all',checked:sheet.clearAll}):null;
  const refreshNote=()=>{
    remember.checked=sheet.keep;
    remember.disabled=sheet.clearAll;
    note.textContent=sheet.clearAll?tr('关闭表格后移除，可撤销。'):
      remember.checked?tr('旧版另存时会丢失用量，请保留原稿。'):
      sheet.different?tr('勾选后将用当前范围替换本步已存用量。'):tr('用量仅保留在当前标签页。');
    remember.title=!remember.checked&&sheet.different?tr('勾选后将用当前范围替换本步已存用量。'):
      remember.checked?tr('取消勾选会从图稿中移除本步用量，可撤销。'):tr('保存图稿时保留本步用量。');
  };
  refreshNote();
  remember.onchange=()=>{sheet.keep=remember.checked;update();refreshNote();};
  if(clear)clear.onchange=()=>{sheet.clearAll=clear.checked;update(true);refreshNote();};
  const labels=[tr('结构'),tr('分子式'),'M (g/mol)',tr('角色'),tr('系数'),tr('用量 / 实收'),tr('单位'),tr('纯度 / 浓度'),
    'mmol',tr('当量'),tr('理论量 (mg)'),tr('收率 (%)')];
  const ratios=[tr('计量倍数'),tr('过量 (%)')];
  const summary=h('strong',{class:'lab-result'});
  const auto=button(tr('自动配平'),()=>{
    const active=rows.filter(r=>r.role!=='omit');
    const values=balance(active);
    if (!values) {message(tr('无法得到唯一的正整数解，请核对角色和缺失组分'),true);return;}
    active.forEach((r,i)=>{r.coeff=String(values[i]);r.controls.coeff.value=r.coeff;});
    update();
  },'btn lab-go');
  toolbar.append(auto,button(tr('交换反应方向'),()=>{
    for (const r of rows) if (r.role!=='omit') {
      r.role=r.role==='in'?'out':'in';r.controls.role.value=r.role;
    }
    update();
  }),h('label',{class:'check lab-remember'},remember,tr('随图稿保存')),summary);
  const basis=step.degenerate?tr('箭头过短，无法判断方向。请重画箭头或手动指定角色。'):
    sheet.restored?tr('已恢复用量，请核对各组分的角色。'):
    useHint&&hint.guessed?tr('已按路线位置预分组，请核对反应物和产物。'):
    step.ambiguous?tr('请框选当前步骤，或手动指定角色。'):
    step.source?(step.source.wrapped?tr('跨行 · 导入的反应角色'):tr('导入的反应角色')):
    arrow?tr('已按箭头方向预分组，请核对反应物和产物。'):tr('请选择各结构的角色，或在画布上选中一条反应箭头后重新打开。');
  info.append(h('span',{},basis),
    h('span',{},tr('输入全部反应物用量，产物实收量可留空。')),note);
  if(sheet.otherSteps)info.append(h('span',{},tr('另有其他步骤的已存用量。')));
  if(clear)info.append(h('label',{class:'check lab-clear-label'},clear,tr('清除整份图稿中的已存用量')));
  if(reset)info.append(h('span',{class:'is-error'},tr('结构已改变，请重新核对对应行的用量。')));
  function control(r,key,label,max=18) {
    const el=h('input',{type:'text',inputmode:'decimal','aria-label':label+' · '+r.index,autocomplete:'off',
      class:'lab-input lab-'+key,maxlength:max,value:r[key]});
    const reject=()=>message(tr('请每次粘贴一个数值，原值已保留。'),true);
    el.onpaste=e=>{
      if(!e.clipboardData)return;
      const data=e.clipboardData.getData('text/plain');
      if(!data)return;
      // Validate before the browser strips line breaks or applies maxlength.
      e.preventDefault();
      const v=worksheetCell(key,data),i=el.selectionStart,j=el.selectionEnd;
      if(!v||el.value.length-(j-i)+v.length>max)return reject();
      el.setRangeText(v,i,j,'end');
      el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    el.oninput=()=>{
      const v=worksheetCell(key,el.value);
      if(v===null){el.value=r[key];return reject();}
      if(v!==el.value)el.value=v;
      r[key]=v;update();
    };
    return el;
  }
  const lines=rows.map(r=>{
    const role=select(roles,labels[3]+' · '+r.index,r.role,v=>{r.role=v;update();});
    const coeff=control(r,'coeff',labels[4],6),amount=control(r,'amount',labels[5]);
    const unit=select(units,labels[6]+' · '+r.index,r.unit,v=>{r.unit=v;update();});
    const purity=control(r,'purity',tr('纯度 (%)')),strength=control(r,'strength',tr('浓度 (mol/L)'));
    const pct=h('label',{},purity,' %'),conc=h('label',{},strength,' mol/L');
    const values=Array.from({length:4},()=>h('td',{class:'lab-value'}));
    const factors=ratios.map(()=>h('td',{class:'lab-ratio'}));
    const line=h('tr',{},[structure(r,false),formula(r.formula),fixed(r.mass,2)||'—',role,coeff,amount,unit,
      h('div',{class:'lab-refine'},pct,conc)].map(v=>h('td',{},v)),values.slice(0,2),factors,values.slice(2));
    r.controls={role,coeff,amount,unit,pct,conc,values,factors,line};
    return line;
  });
  const headers=[...labels.slice(0,10),...ratios,...labels.slice(10)];
  const tableEl=h('table',{},h('thead',{},h('tr',{},headers.map((label,i)=>h('th',{scope:'col',
    ...(i===10||i===11?{title:tr('按配平系数折算，1 倍为理论需要量。')}:{})},label)))),h('tbody',{},lines));
  view.append(tableEl);
  let result;
  function update(initial=false) {
    if(!initial)sheet.update(rows);
    const mismatch=(sheet.restored||sheet.keep)&&worksheetConflict(doc,arrow,rows,imported);
    result=mismatch?{state:'direction',byRow:new Map()}:evaluate(rows);
    const {state,byRow}=result, ok=state==='ok';
    const checked=ok || state==='amount' || state==='number';
    const explanations={
      direction:tr('请核对箭头方向与计量表中的反应物和产物。'),
      sides:tr('至少需要一种反应物和一种产物'),
      coeff:tr('系数应为 1 至 999999 的整数'),
      unknown:tr('存在组成未知的结构，请核对或排除'),
      amount:tr('请填入全部反应物的用量'),
      number:tr('请检查用量、浓度和纯度，反应物用量须大于零'),
      unbalanced:tr('两侧不守恒')+' · '+(result.residual||[]).map(([el])=>el==='charge'?tr('电荷'):el).join(', '),
    };
    let over=false;
    for (const r of rows) {
      const {line,coeff,amount,unit,pct,conc,values,factors}=r.controls;
      const omit=r.role==='omit',q=byRow.get(r);
      coeff.disabled=amount.disabled=unit.disabled=omit;
      const invalid=!omit&&coefficient(r.coeff)==null;
      coeff.setAttribute('aria-invalid',String(invalid));
      coeff.title=invalid?explanations.coeff:'';
      pct.hidden=omit || !['mg','g'].includes(r.unit);conc.hidden=omit || r.unit!=='mL';
      line.classList.toggle('is-omitted',omit);
      line.classList.toggle('is-limiting',!!q?.limiting);
      line.classList.toggle('is-invalid',!omit && (!r.mass || Number.isNaN(q?.mmol)));
      [q?.mmol,q?.equiv,q?.mg,q?.yield].forEach((x,i)=>{
        values[i].textContent=(i===3?percentage(x):shown(x,i===1?3:4))||'—';
        values[i].title=number(x);
      });
      [q?.multiple,q?.excessPercent].forEach((x,i)=>{
        factors[i].textContent=shown(x,4)||'—';
        factors[i].title=number(x);
      });
      const high=q?.yield>100+1e-8;
      if (high) over=true;
      values[3].classList.toggle('is-error',high);
    }
    summary.textContent=ok?tr('限量反应物')+' · '+result.limiting.map(r=>r.index+' '+displayFormula(r.formula)+
      (r===result.referenceRow?' ('+shown(result.reference,4)+' mmol = 1 eq)':'')).join(', '):
      mismatch?tr('待核对'):checked?tr('已配平'):tr('未配平');
    message(over?tr('收率超过 100%，请核对实收量、单位和纯度。'):ok?
      tr('首个限量反应物为 1 当量。')+' '+tr('按配平系数折算，1 倍为理论需要量。'):explanations[state],
      over || mismatch || ['coeff','unknown','number','unbalanced'].includes(state));
    enable(checked && state!=='number');
  }
  update(true);
  const table=()=>[
    [...labels.slice(0,7),tr('纯度 (%)'),tr('浓度 (mol/L)'),...labels.slice(8),tr('理论量 (mmol)'),tr('限量反应物'),
      ...ratios,tr('当量基准行'),tr('当量基准 (mmol)')],
    ...rows.map(r=>{
      const q=result.byRow.get(r),omit=r.role==='omit';
      return [r.index,r.formula,fixed(r.mass),roles.find(([k])=>k===r.role)[1],
        omit?'':String(coefficient(r.coeff)??r.coeff),omit?'':r.amount,omit?'':r.unit,!omit && ['mg','g'].includes(r.unit)?r.purity:'',
        !omit && r.unit==='mL'?r.strength:'',...([q?.mmol,q?.equiv,q?.mg,q?.yield,q?.theory].map(number)),q?.limiting?'✓':'',
        number(q?.multiple),number(q?.excessPercent),q?.equiv!=null?result.referenceRow.index:'',q?.equiv!=null?number(result.reference):''];
    }),
  ];
  return {table,stop:()=>{}};
}
