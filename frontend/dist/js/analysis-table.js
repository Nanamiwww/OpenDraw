import { tr } from './i18n.js';
import { fields } from './analysis-rdkit.js';
import {propertyFields,aqueousSource} from './aqueous.js';
import {queryTools} from './mdl-query-tools.js';
import { runAnalysis } from './analysis-jobs.js';
import { fixed } from './analysis.js';
import {propertyValue} from './display-precision.js';
import { filterControls } from './property-filter.js';

export function analysisTable({app,doc,rows,h,button,select,toolbar,info,view,pages,enable,message,structure,locate,isSearch,current,formula,hide,session}) {
  const PAGE=24, mode=select([['SMARTS','SMARTS'],['SMILES','SMILES']],tr('查询格式'));
  const input=h('input',{type:'text',placeholder:'SMARTS / SMILES',class:'lab-pattern',
    'aria-label':tr('子结构查询'),maxlength:512,autocomplete:'off',spellcheck:'false'});
  const start=button(tr('检索'),()=>run(),'btn lab-go');
  const retry=button(tr('重新计算'),()=>run(),'btn lab-retry');
  const stop=button(tr('停止'),()=>{
    if(!running||!current())return;
    cancel?.();complete('stop');
  });
  const all=button(isSearch?tr('选中全部命中'):tr('选中结果'),()=>{
    if(running||partial||!shown.length||!current())return;
    locate(isSearch?{atoms:shown.flatMap(r=>r.hit.atoms),bonds:shown.flatMap(r=>r.hit.bonds)}:{atoms:shown.flatMap(r=>r.atoms)});
  });
  let files,cancel,running=false,partial=false,total=0,skipped=0,page=0,order=session.order||'index',dir=session.dir||1,shown=[],text='',format='';
  let filter=null,finished=false,interrupted='';
  const base=[['index',tr('结构')],['formula',tr('分子式')],['mass','M (g/mol)',3]];
  const cols=isSearch?[...base,['hitCount',tr('匹配原子')],['bondCount',tr('匹配键')]]:
    [...base,['exact',tr('单同位素质量 (Da)'),6],['charge',tr('电荷')],...fields.map(([k,label,d])=>
      [k,k==='NumRings'?tr('环数'):k==='NumAromaticRings'?tr('芳香环数'):label,d])];
  const tips={mass:tr('摩尔质量'),exact:tr('未按电荷修正电子质量'),NumHBD:tr('氢键供体'),NumHBA:tr('氢键受体'),
    NumRotatableBonds:tr('可旋转键'),NumRings:tr('环数'),NumAromaticRings:tr('芳香环数'),
    FractionCSP3:tr('sp³ 碳占比'),tpsa:tr('拓扑极性表面积'),CrippenClogP:tr('计算分配系数')};
  const predicted=new Set(propertyFields.map(([k])=>k));
  for(const k of predicted)tips[k]=tr('结构预测')+'  '+aqueousSource+(k==='logS'?'  log₁₀(S / mol L⁻¹)':'');
  const val=(r,[key,,d])=>d!=null?fixed(r[key],predicted.has(key)?6:d):r[key]??'';
  const table=()=>[
    [...cols.map(c=>predicted.has(c[0])?c[1]+' ('+aqueousSource+')':c[1]),...(isSearch?[format]:[])],
    ...shown.map(r=>[...cols.map(c=>val(r,c)),...(isSearch?[text]:[])]),
  ];
  // A cancelled worker can leave entire rows empty or just one descriptor
  // unavailable. Count each incomplete structure once, even before row one.
  const numeric=cols.slice(2).map(([key])=>key).filter(key=>!predicted.has(key));
  const missingCount=items=>items.filter(r=>numeric.some(key=>!Number.isFinite(r[key]))).length;
  const draw=()=>{
    // Until the worker finishes a property filter can depend on a missing
    // value. Don't leave the previous unfiltered rows under the new query.
    const pending=running && (filter?.active || filter?.invalid.length);
    hide();shown=pending?[]:rows.filter(r=>isSearch ? r.hit?.atoms.length : filter.test(r)).sort((a,b)=>{
      const x=a[order],y=b[order];
      if (x==null || y==null) return (x==null)-(y==null) || a.index-b.index;
      return dir*(typeof x==='string'?x.localeCompare(y):x-y)||a.index-b.index;
    });
    const max=Math.ceil(shown.length/PAGE);
    page=Math.min(page,Math.max(0,max-1));
    const sort=(key)=>{
      dir=order===key?-dir:1;order=key;session.dir=dir;session.order=key;page=0;draw();
      view.querySelector('[data-key="'+key+'"]')?.focus();
    };
    const top=h('tr',{},cols.map(([key,label])=>h('th',{scope:'col',
      'aria-sort':order===key?(dir>0?'ascending':'descending'):'none'},
      button(label+(order===key?(dir>0?' ↑':' ↓'):''),()=>sort(key),'lab-sort',tips[key]))));
    [...top.children].forEach((th,i)=>{th.firstChild.dataset.key=cols[i][0];});
    const subset=shown.slice(page*PAGE,(page+1)*PAGE);
    const body=h('tbody',{},subset.map(r=>h('tr',{},cols.map(c=>
      h('td',{class:'lab-'+c[0],title:c[2]!=null?val(r,c):null},
        c[0]==='index'?structure(r):c[0]==='formula'?formula(r.formula):c[2]!=null?
        propertyValue(c[0],r[c[0]],c[2])||'—':val(r,c)===''?'—':val(r,c))))));
    view.replaceChildren(shown.length?h('table',{},h('thead',{},top),body)
      :h('div',{class:'lab-empty'},filter?.invalid[0]?.message||(running?tr('正在计算…'):interrupted||tr('没有匹配的结构'))));
    view.scrollTop=0;
    pages.replaceChildren();
    if (max>1) {
      const prev=button('‹',()=>{page--;draw();},'btn',tr('上一页'));
      const next=button('›',()=>{page++;draw();},'btn',tr('下一页'));
      prev.disabled=!page;next.disabled=page===max-1;
      pages.append(prev,h('span',{},(page+1)+' / '+max),next);
    }
    enable(!partial && !running && !!shown.length);all.disabled=partial || running || !shown.length;
    if(!isSearch&&!partial&&!running){
      const issue=filter.invalid[0]?.message;
      const count=tr('已显示 {0} / {1} 个结构',shown.length,rows.length);
      const missing=missingCount(shown);
      message(issue||count+(missing?'    '+tr('{0} 个结构缺少部分性质',missing):''),!!issue);
    }
  };
  const reset=()=>{
    if (running) return;
    session.query=input.value;session.mode=mode.value;session.submitted=false;
    view.replaceChildren(h('div',{class:'lab-empty'},tr('输入查询式，或选择上方示例')));
    message(tr('仅检索当前文档，不区分立体构型。'));pages.replaceChildren();enable(false);all.disabled=true;
  };
  function complete(status) {
    if (!current()) return;
    const refocus=document.activeElement===stop;
    running=false;partial=status!=='ok';finished=true;stop.hidden=true;
    interrupted=({stop:tr('已停止'),timeout:tr('检索或计算超时'),engine:tr('计算组件不可用')})[status]||'';
    retry.hidden=isSearch||!interrupted;
    view.removeAttribute('aria-busy');
    if(isSearch)session.submitted=!partial;
    start.disabled=input.disabled=mode.disabled=false;files?.sync();
    if (status==='query' || status==='limit') {
      shown=[];reset();
      message(status==='limit'?tr('单个结构达到 1,000 个匹配，请缩小查询范围'):tr('查询式无效或过长，请检查格式'),true);
      input.focus();return;
    }
    draw();
    if(refocus&&!partial){
      const target=!all.disabled?all:isSearch?input:toolbar.querySelector('.lab-formula-search');
      target?.focus();
    }
    if(!isSearch&&!partial)return;
    if(interrupted){
      const parts=[interrupted,tr('已处理 {0} / {1}',total,rows.length)];
      if(isSearch){
        if(total)parts.push(tr('{0} 个结构匹配，跳过 {1} 个',shown.length,skipped));
      }else{
        const missing=missingCount(rows);
        if(missing)parts.push(tr('{0} 个结构缺少部分性质',missing));
      }
      message(parts.join(' · '),true);
      if(refocus)(isSearch?start:retry).focus();
      return;
    }
    message(skipped?tr('{0} 个结构匹配，跳过 {1} 个',shown.length,skipped):tr('匹配结构 {0} / {1}',shown.length,rows.length));
  }
  function run() {
    if (!current() || running) return;
    text=input.value.trim(); format=mode.value;
    if(isSearch&&!rows.length){message(tr('请先绘制或导入结构'));return;}
    if(isSearch){session.mode=format;session.query=input.value;session.submitted=false;}
    if (isSearch && !text) {reset();input.focus();return;}
    const refocus=document.activeElement===retry;
    retry.hidden=true;interrupted='';partial=false;
    for (const r of rows) {
      delete r.hit;delete r.src;
      if(!isSearch)for(const [key] of fields)delete r[key];
    }
    total=skipped=page=0;running=true;
    view.setAttribute('aria-busy','true');
    start.disabled=input.disabled=mode.disabled=true;stop.hidden=false;files?.sync();
    draw();message(tr('正在计算…'));
    if(refocus)stop.focus();
    cancel=runAnalysis(doc,rows,isSearch?format:'compare',text,(r,result)=>{
      if (!current()) return;
      if (!result) skipped++;
      else if (isSearch) Object.assign(r,{hit:result,hitCount:result.atoms.length,bondCount:result.bonds.length});
      else Object.assign(r,result);
      total++;message(tr('已处理 {0} / {1}',total,rows.length));
    },complete);
  }
  retry.hidden=stop.hidden=true;
  if (isSearch) {
    const examples=[[tr('苯环'),'c1ccccc1'],[tr('酰胺'),'[NX3][CX3](=[OX1])'],[tr('酯'),'[#6][CX3](=[OX1])[OX2][#6]'],
      [tr('硼酸酯'),'[BX3]([OX2][#6])[OX2][#6]'],[tr('芳香氮'),'[n]']];
    toolbar.append(mode,input,start,all,stop);
    input.oninput=mode.onchange=reset;
    input.addEventListener('keydown',e=>{if (e.key==='Enter' && !e.isComposing) {e.preventDefault();e.stopPropagation();run();}});
    info.append(...examples.map(([name,value])=>button(name,()=>{
      if (!running) files.example(value);
    },'lab-chip',value)));
    mode.value=session.mode||'SMARTS';input.value=session.query||'';
    files=queryTools({app,h,info,button,input,mode,current,session,message,run,reset,hasRows:!!rows.length});
    if(session.submitted)run();
    else{
      reset();
      setTimeout(()=>{if(current() && input.isConnected)input.focus();},1);
    }
  } else {
    all.classList.add('lab-go','lab-select-results');
    filterControls({h,button,select,toolbar,info,cols,tips,session,all,stop,apply:next=>{
      filter=next;page=0;
      if((finished||running)&&current())draw();
    }});
    stop.before(retry);
    run();
  }
  return {table,stop:()=>{files?.close();cancel?.();view.removeAttribute('aria-busy');}};
}
