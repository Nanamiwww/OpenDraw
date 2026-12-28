import {numberValue} from './numeric-field.js';
import {tr} from './i18n.js';
import {attachSeries} from './compound-records.js';
import {combinations,seedColumns,catalogTable,catalogSdf,substitutions,MAX_CANVAS} from './enumeration.js';
import {fields,makeQuery} from './analysis-rdkit.js';
import {tabular} from './analysis.js';
import {parseMolfile} from './molfile.js';
import {addMolToDoc} from './io.js';
import {Doc} from './model.js';
import {savedDesign,saveDesign} from './markush.js';
import {conditionEditor} from './markush-editor.js';
import {rdkit} from './rdkit.js';
import {seriesGrid} from './series-design.js';
import {seriesProducts} from './substituents.js';
import {canvasStructures} from './structure-order.js';
import {displayFormula} from './stoichiometry.js';
import {moleculeView} from './research-ui.js';
const designProperties=()=>[ ['mw','M (g/mol)',3],['exact',tr('精确质量'),6],...fields];
const PAGE=32;
import {propertyFields,aqueousSource} from './aqueous.js';
import {signedChange,massDigits,decimals} from './display-precision.js';
const fixed=decimals;
const signed=signedChange;
function range(input){
  if(input.validity.badInput)throw Error(tr('请输入有效数值'));
  if(!input.value.trim())return null;
  const n=numberValue(input);
  if(!Number.isFinite(n))throw Error(tr('请输入有效数值'));
  return n;
}
export function showEnumeration(ui,h){
  const {app,ed}=ui,properties=designProperties();
  if(ui.modal||ui.editLocked||ed.drag)return;
  ed.finishEditing(true);
  if(app.history.pending)return;
  const doc=app.doc,sel=ed.selectedAtomIds(),entries=canvasStructures(doc,sel.size?sel:null);
  let state=app.documentState();
  let ids,columns,seed;
  try{
    if(entries.length!==1||entries[0].group.frags.length!==1)throw Error(tr('请选择一个母核结构。'));
    ids=entries[0].atoms;
    columns=seedColumns(doc,ids);
    seed=doc.extract({atoms:ids});
    if(seed.atoms.length>320||seed.checks.some(c=>!c.done))throw Error(tr('请核对连接位置、编组和结构声明。'));
    seed.records=[];seed.checks=[];seed.texts=[];seed.graphics=[];
    for(const a of seed.atoms){delete a.rec;delete a.chk;}
  }catch(e){ui.toast(e.message,'info');return;}
  const button=(title,onclick,other={})=>h('button',{class:'btn small',type:'button',onclick,...other},title);
  const input=(label,value='',other={})=>h('input',{type:'text',value,spellcheck:false,'aria-label':label,...other});
  const options=items=>items.map(([value,label])=>h('option',{value},label));
  const select=(label,items)=>h('select',{'aria-label':label},options(items));
  const side=h('div',{class:'enum-input'}),canvas=h('div',{class:'enum-preview'});
  const values=columns.map((c,i)=>input(c,i===0?'H F Cl Br':i===1?'H Me OMe CN':'H'));
  const stem=input(tr('编号前缀'),'S',{maxLength:16});
  const query=input('SMARTS','',{placeholder:'SMARTS'});
  const match=select(tr('筛选方式'), [['in',tr('包含')],['out',tr('排除')]]);
  const names=input(tr('生成中英文名称'),'',{type:'checkbox',checked:true});
  let restored,problem;
  try{restored=savedDesign(doc,ids,columns,combinations);}catch(e){problem=e.message;}
  if(restored){
    values.forEach((el,i)=>{el.value=restored.values[i];});
    stem.value=restored.stem;query.value=restored.smarts;match.value=restored.exclude?'out':'in';names.checked=restored.names;
  }
  const rules=conditionEditor(h,columns,values,restored?.rules||[],changed);
  const store=button(tr('保存到母核'),()=>{
    if(!open()||busy||worker||store.disabled)return;
    try{
      const opts=read();
      if(opts.smarts){
        const q=makeQuery(rdkit(),'SMARTS',opts.smarts);
        if(!q)throw Error(tr('SMARTS 表达式无效'));
        q.delete();
      }
      app.history.run(()=>saveDesign(doc,ids,opts,combinations));
      state=app.documentState();ed.requestRender();ui.refresh();
      status.textContent=tr('枚举条件已保存');
    }catch(e){status.textContent=e.message;}
  });
  rules.host.append(store);
  const run=button(tr('枚举'),start,{class:'btn primary'}),size=h('output',{class:'enum-count'});
  side.append(h('div',{class:'enum-core'},moleculeView(doc,ids,{mono:true}).board),
    ...values.map((v,i)=>h('label',{},columns[i],v)),h('label',{},tr('编号前缀'),stem),
    rules.host,h('div',{class:'enum-search'},match,query),
    h('label',{class:'enum-check'},names,tr('生成中英文名称')));
  const dock=h('div',{class:'enum-dock'},side,h('div',{class:'enum-run'},size,run));
  const status=h('div',{class:'enum-message',role:'status'});
  const filters=h('div',{class:'enum-bar'});
  const mode=select(tr('视图'),[['list',tr('化合物库')],['pairs',tr('单点取代对比')]]);
  const prop=select(tr('性质'),properties);
  const aqueousKey=k=>propertyFields.some(([key])=>key===k);
  for(const o of prop.options)if(aqueousKey(o.value))o.title=tr('结构预测')+'  '+aqueousSource;
  const lo=input(tr('下限'),'',{type:'number',step:'any',placeholder:tr('下限')});
  const hi=input(tr('上限'),'',{type:'number',step:'any',placeholder:tr('上限')});
  const site=select(tr('位点'),columns.map(c=>[c,c]));
  const from=select(tr('原取代基'),[]),to=select(tr('新取代基'),[]);
  const bounds=h('span',{},lo,'–',hi),swap=h('span',{},site,from,'→',to);
  filters.append(mode,prop,bounds,swap);
  const list=h('div',{class:'enum-list'}),summary=h('div',{class:'enum-summary'});
  const prev=button('‹',()=>{page--;render();},{'aria-label':tr('上一页')});
  const next=button('›',()=>{page++;render();},{'aria-label':tr('下一页')});
  const pages=h('span',{}),count=h('span',{});
  const selectAll=button(tr('选择筛选结果'),()=>{
    if(filtered.length>MAX_CANVAS)return;
    const all=filtered.every(p=>picked.has(p.code));
    for(const p of filtered)all?picked.delete(p.code):picked.add(p.code);
    render();
  });
  const none=button(tr('清除选择'),()=>{picked.clear();render();});
  const formatButton=(text,format)=>button([h('span',{},text),h('span',{'aria-hidden':'true'},format+'…')],
    ()=>save(format.toLowerCase()),{class:'btn small enum-format',title:text,'aria-label':text});
  const download=formatButton(tr('导出 TSV…'),'TSV');
  const sdf=formatButton(tr('导出 SDF…'),'SDF');
  const aliases=button(tr('导出重复项'),()=>save('aliases'));
  const actions=h('div',{class:'enum-actions'},
    h('div',{class:'enum-bulk'},selectAll,none,count),h('div',{class:'enum-page'},prev,pages,next),
    h('div',{class:'enum-exports'},aliases,download,sdf));
  const main=h('div',{class:'enum-main'},filters,summary,h('div',{class:'enum-inspect'},list,canvas),actions,status);
  const body=h('div',{class:'enum-pane'},dock,main);
  let worker,timer,data=null,filtered=[],comparisons=[],page=0,sortBy='code',direction=1,busy=false,active='';
  const picked=new Set();
  const done=ui.openModal(tr('组合枚举与筛选'),body,[{label:tr('关闭')},{label:tr('插入所选'),primary:true,run:insert}],{wide:true});
  const owner=ui.modal,apply=owner.dlg._primary;
  const open=()=>ui.modal===owner&&app.documentCurrent(state);
  const nameOf=k=>properties.find(([key])=>key===k)?.[1]||k;
  function stop(){
    worker?.terminate();worker=null;clearTimeout(timer);
    run.textContent=tr('枚举');
    rules.lock(false);
    for(const field of [...values,stem,query,match,names])field.disabled=false;
  }
  function empty(){
    data=null;filtered=[];comparisons=[];active='';picked.clear();page=0;
    list.replaceChildren();canvas.replaceChildren();summary.textContent='';status.textContent='';
    apply.disabled=true;filters.hidden=actions.hidden=true;
    const core=moleculeView(doc,ids,{mono:true}).board;
    list.append(h('div',{class:'enum-empty'},core));
    body.classList.toggle('empty',true);
  }
  const read=()=>({columns,rules:rules.values(),values:values.map(x=>x.value),stem:stem.value.trim(),names:names.checked,smarts:query.value.trim(),exclude:match.value==='out'});
  function changed(){
    empty();run.disabled=false;
    try{
      const opts=read(),n=combinations(columns,opts.values,opts.stem,opts.rules).rows.length;
      size.textContent=tr('{0} 种组合',n);
      store.disabled=run.disabled=n===0;
    }catch(e){size.textContent='';status.textContent=e.message;store.disabled=run.disabled=true;}
  }
  function start(){
    if(worker){stop();changed();return;}
    if(!open()||busy)return;
    empty();const opts=read();
    const fail=error=>{stop();status.textContent=error;};
    const watch=()=>{clearTimeout(timer);timer=setTimeout(()=>fail(tr('计算超时，请减少组合数或简化查询')),30000);};
    try{
      worker=new Worker(new URL('./enumeration-worker.js',import.meta.url));
      const current=worker;
      run.textContent=tr('停止');
      rules.lock(true);
      for(const field of [...values,stem,query,match,names])field.disabled=true;
      status.textContent=tr('正在生成结构…');
      worker.onmessage=({data:r})=>{
        if(worker!==current||!open())return;
        if(r.progress){watch();status.textContent=r.progress.processed+' / '+r.progress.total;return;}
        if(r.error||!r.result)return fail(tr(r.error||'计算失败'));
        stop();data=r.result;status.textContent='';
        if(!data.products.length){status.textContent=tr('没有匹配的结构');return;}
        body.classList.toggle('empty',false);
        filters.hidden=actions.hidden=false;
        mode.value='list';lo.value=hi.value='';sortBy='code';direction=1;site.selectedIndex=0;
        setupSite();refresh();
      };
      worker.onerror=()=>{if(worker===current)fail(tr('计算失败'));};
      watch();worker.postMessage({seed,options:opts});
    }catch{fail(tr('计算失败'));}
  }
  function setupSite(){
    const col=site.selectedIndex;
    const vs=[...new Set([...data.products,...data.duplicates].map(r=>r.values[col]))].sort();
    for(const el of [from,to])el.replaceChildren(...options(vs.map(v=>[v,v])));
    if(vs.length>1)to.selectedIndex=1;
  }
  function refresh(){
    status.textContent='';page=0;active='';
    if(!data)return;
    const diff=mode.value==='pairs';
    bounds.hidden=diff;swap.hidden=!diff;
    filtered=[];comparisons=[];
    try{
      if(diff){
        comparisons=substitutions(columns,data.products,site.selectedIndex,from.value,to.value,prop.value,data.duplicates);
      }else{
        const lower=range(lo),upper=range(hi);
        if(lower!=null&&upper!=null&&lower>upper)throw Error(tr('下限不能高于上限'));
        filtered=data.products.filter(item=>{
          const x=item[prop.value];return lower==null&&upper==null||Number.isFinite(x)&&(lower==null||x>=lower)&&(upper==null||x<=upper);
        });
      }
    }catch(e){status.textContent=e.message;}
    render();
  }
  function currentSelection(){
    return filtered.filter(p=>picked.has(p.code));
  }
  function selected(){
    const n=currentSelection().length;
    count.textContent=n?tr('已选 {0} 项',n):'';
    apply.disabled=busy||!n||n>MAX_CANVAS;
    none.disabled=busy||!picked.size;selectAll.disabled=busy||!filtered.length||filtered.length>MAX_CANVAS;
    selectAll.title=filtered.length>MAX_CANVAS?tr('画布一次最多插入 64 个结构'):'';
    const has=mode.value==='pairs'?comparisons.length:filtered.length;
    download.disabled=sdf.disabled=busy||!has;aliases.disabled=busy;run.disabled=busy;
  }
  function inspect(r,row,diff){
    list.querySelectorAll('.active').forEach(a=>a.classList.remove('active'));
    row.classList.add('active');active=diff?r.first.code+':'+r.second.code:r.code;
    canvas.replaceChildren();
    const panes=diff?[r.first,r.second]:[r];
    for(const x of panes){
      const d=new Doc();addMolToDoc(d,parseMolfile(x.molblock));
      const view=moleculeView(d,[...d.atoms.keys()],{mono:true});
      const caption=h('div',{class:'enum-caption'},h('strong',{},x.code),displayFormula(x.formula));
      canvas.append(h('div',{class:'enum-pic'},view.board),caption);
      if(!diff){
        const changes=columns.map((c,i)=>c+' '+x.values[i]).join('   ');
        canvas.append(h('span',{class:'enum-choices'},changes));
        if(x.zh)canvas.append(h('span',{lang:'zh-CN'},x.zh));
        if(x.en)canvas.append(h('span',{lang:'en'},x.en));
        if(x.crowded)canvas.append(h('small',{class:'warntext'},tr('请核对支链间距和标签位置。')));
      }
    }
  }
  function render(){
    const diff=mode.value==='pairs',arr=diff?comparisons:filtered;
    const max=Math.max(1,Math.ceil(arr.length/PAGE));
    page=Math.max(0,Math.min(page,max-1));prev.disabled=page===0;next.disabled=page+1>=max;
    pages.textContent=page+1+' / '+max;pages.hidden=prev.hidden=next.hidden=max===1;
    sdf.hidden=selectAll.hidden=none.hidden=diff;
    aliases.hidden=diff||!data.duplicates.length;
    aliases.textContent=tr('导出重复项')+' ('+data.duplicates.length+')';
    main.classList.toggle('pairs',diff);apply.hidden=diff;
    const precision=properties.find(x=>x[0]===prop.value)[2],key=prop.value;
    summary.title='';
    if(diff){
      const avg=arr.reduce((s,x)=>s+x.delta,0)/(arr.length||1);
      const places=massDigits[key]??(precision||2);
      if(arr.length)summary.title=signedChange(avg,Math.max(places,6));
      summary.textContent=arr.length?tr('{0} 对结构',arr.length)+'    '+tr('平均变化')+'  '+signedChange(avg,places):tr('没有仅此位点不同的结构对');
    }else{
      summary.textContent=tr('{0} 个不同结构',data.products.length)+(arr.length!==data.products.length?'    '+tr('筛选后 {0} 个',arr.length):'');
      if(data.skipped)summary.textContent+='  '+tr('查询排除 {0} 项',data.skipped);
    }
    const defs=diff?[['first',tr('起始')],['second',tr('替换后')],['old',from.value],['new',to.value],['delta','Δ '+nameOf(key)]]:
      [['choose',''],['code',tr('编号')],['formula',tr('分子式')],...[...new Set(['mw',key,'CrippenClogP','tpsa'])].map(k=>[k,nameOf(k)])];
    const value=(p,k)=>!diff?p[k]:k==='first'||k==='second'?p[k].code:k==='old'?p.first[key]:k==='new'?p.second[key]:p.delta;
    if(!defs.some(([k])=>k===sortBy))sortBy=diff?'first':'code';
    arr.sort((a,b)=>{
      const x=value(a,sortBy),y=value(b,sortBy);
      if(x==null||y==null)return Number(x==null)-Number(y==null);
      return direction*(typeof x==='string'?x.localeCompare(y,'en',{numeric:true}):x-y);
    });
    const head=h('tr',{}),tbody=h('tbody',{});
    for(const [k,t] of defs){
      const th=h('th',{});
      if(k!=='choose')th.append(button(t+(sortBy===k?(direction===1?' ↑':' ↓'):''),()=>{
        direction=k===sortBy?-direction:1;sortBy=k;page=0;render();
      },{class:'enum-sort'}));
      head.append(th);
    }
    const table=h('table',{class:diff?'pairs':'design'},h('thead',{},head),tbody);
    list.replaceChildren(table);list.scrollTop=0;canvas.replaceChildren();selected();
    const shown=arr.slice(page*PAGE,(page+1)*PAGE);
    let first;
    for(const p of shown){
      const row=h('tr',{tabindex:0});
      const choose=()=>inspect(p,row,diff);
      row.onclick=choose;row.onfocus=choose;
      const box=input(tr('选择')+' '+p.code,'',{type:'checkbox',checked:picked.has(p.code)});
      box.onchange=()=>{if(box.checked)picked.add(p.code);else picked.delete(p.code);selected();};
      row.onkeydown=e=>{
        if(e.target!==row)return;
        if(e.key===' '&&!diff){e.preventDefault();box.click();}
        if(['ArrowDown','ArrowUp'].includes(e.key)){
          e.preventDefault();(e.key==='ArrowDown'?row.nextElementSibling:row.previousElementSibling)?.focus();
        }
      };
      for(const [k] of defs){
        const v=value(p,k);
        const text=k==='choose'?box:k==='formula'?displayFormula(v):typeof v==='string'?v:
          diff?(k==='delta'?signed(v,precision):fixed(v,precision)):fixed(v,properties.find(x=>x[0]===k)?.[2]||0);
        const digits=massDigits[diff?key:k];
        const cell=digits!=null&&typeof v==='number'?(diff&&k==='delta'?signedChange(v,digits):fixed(v,digits)):text;
        const model=aqueousKey(diff?key:k);
        row.append(h('td',{title:typeof v==='number'?(model?aqueousSource+'  '+fixed(v,6):text):null},cell));
      }
      tbody.append(row);
      const code=diff?p.first.code+':'+p.second.code:p.code;
      if(!first||code===active)first=choose;
    }
    first?.();
  }
  function insert(){
    if(!open())throw Error(tr('文档已变化，请重新打开'));
    const choices=currentSelection();
    if(!choices.length||choices.length>MAX_CANVAS||busy)return false;
    if(choices.some(p=>doc.notebook.some(n=>n.code===p.code)))throw Error(tr('化合物编号无效或重复。'));
    const rows=seriesProducts(doc,ids,choices.map(p=>[p.code,...p.values].join('\t')).join('\n'));
    rows.forEach((p,i)=>{
      if(p.smiles!==choices[i].smiles)throw Error(tr('文档已变化，请重新打开'));
      const r=[...p.doc.records.values()][0];
      r.props=columns.map((k,j)=>[k,p.values[j]]);
    });
    const {assembled}=seriesGrid(rows,Math.min(6,Math.ceil(Math.sqrt(rows.length))));
    app.history.run(()=>attachSeries(doc,rows,app.pasteFragment(assembled.toJSON(),ed.viewCenterDoc())));
    ed.requestRender();ui.refresh();
  }
  async function save(kind){
    if(!open()||busy)return;
    busy=true;selected();const pairs=mode.value==='pairs',file=kind==='sdf'?'sdf':'tsv';
    try{
      let text;
      if(kind==='aliases')text=tabular([['ID',...columns,'IDENTICAL_TO'],...data.duplicates.map(p=>[p.code,...p.values,p.first])]);
      else if(pairs){
        text=tabular([['ID_FROM','ID_TO','SITE','FROM','TO',...columns.filter(c=>c!==site.value),'PROPERTY','BEFORE','AFTER','DELTA'],
          ...comparisons.map(({first,second,delta})=>[first.code,second.code,site.value,from.value,to.value,
            ...first.values.filter((_,j)=>j!==site.selectedIndex),aqueousKey(prop.value)?prop.value+' ('+aqueousSource+')':prop.value,first[prop.value],second[prop.value],delta])]);
      }else text=kind==='sdf'?catalogSdf(columns,filtered):tabular(catalogTable(columns,filtered));
      const saved=await app.queueFileSave({title:tr('导出'),defaultName:'OpenDraw-'+(kind==='aliases'?'duplicates':pairs?'pairs':'series')+'.'+file,
        filters:[{DisplayName:file.toUpperCase(),Pattern:'*.'+file}],data:text,protectOwner:true});
      if(saved&&open())ui.toast(tr('已导出')+' '+file.toUpperCase(),'ok',null,3000,{modal:owner});
    }catch(e){if(open())status.textContent=e.message;}
    finally{busy=false;if(open())selected();}
  }
  for(const el of [...values,stem,query,match,names])el.oninput=changed;
  mode.onchange=prop.onchange=from.onchange=to.onchange=lo.oninput=hi.oninput=refresh;
  site.onchange=()=>{setupSite();refresh();};
  done.finally(stop);
  changed();if(problem)status.textContent=problem;return done;
}
