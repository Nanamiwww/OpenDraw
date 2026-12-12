// A read-only review of one document revision. Only the explicit insert
// action can change the drawing. Keep user text out of HTML and filenames.
import { backend } from './backend.js';
import { namingGroups, namingSnapshot } from './namer.js';
import { NAMING_VERSION, NAMING_ENGINE } from './naming.js';
import { Doc } from './model.js';
import { makeSvg } from './exporter.js';

const PAGE=30;
const status=r=>!r.done?'等待':!r.ok?'未命名':r.names.zh && r.names.en?'已命名':'部分命名';
const reason=r=>[...new Set([r.reason,...Object.values(r.reasons||{})].filter(Boolean))].join('。');
const mass=r=>Number.isFinite(r.monoisotopicMass)?r.monoisotopicMass.toFixed(6):'';
export const EXACT_MASS_TIP = '单同位素质量（Da）。标记原子按指定核素计算，其余取最丰同位素。此值未按离子电荷修正电子质量。';
const issue=r=>r.done && (!r.ok || !r.names.zh || !r.names.en);
const caution=r=>r.done && !issue(r) && !!r.warnings?.length;
const rowNumber=r=>String(r.index).padStart(2,'0');
const matched=(r,query)=>!query || [rowNumber(r),r.names?.zh,r.names?.en,r.formula,reason(r),...(r.warnings||[])]
  .some(value=>String(value??'').toLowerCase().includes(query));

// Each cell must remain a single literal spreadsheet value, including text
// supplied by an imported record. No formulas or unescaped row separators.
function cell(x) {
  const s=String(x??'').replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]/gu,' ').trim();
  return /^[\s\u200b-\u200f\ufeff]*[=+\-@＝＋－＠]/u.test(s) ? "'"+s : s;
}
export function namingTable(rows,biochemical=false) {
  const headers=['序号','命名方式','状态','中文名称','英文名称','分子式','净电荷','单同位素质量 (Da)','未命名原因','提示','命名引擎','规则版本'];
  const result=[headers.join('\t')];
  for (const r of rows) {
    if (!r.done) continue;
    const charge=Number.isSafeInteger(r.charge)?String(r.charge):'';
    const fields=[r.index,biochemical?'生化专用名':'系统命名',status(r),r.names?.zh,r.names?.en,
      r.formula,charge,mass(r),reason(r),(r.warnings||[]).join('、'),r.engine||NAMING_ENGINE,r.ruleVersion||NAMING_VERSION];
    result.push(fields.map((x,i)=>i===6?charge:cell(x)).join('\t'));
  }
  return result.join('\r\n')+'\r\n';
}

function preview(row,doc,h) {
  const image=h('div',{class:'nw-figure'});
  try {
    const {snapshot}=namingSnapshot(doc,row.group);
    const structure=snapshot && Doc.fromJSON(snapshot);
    // Leave the drawing untouched. In a magnified preview increase the
    // atom spacing when a short bond joins two multi-letter labels.
    if (structure) {
      const crowded=[...structure.bonds.values()].some(b=>{
        const [a,c]=[b.a,b.b].map(id=>structure.atoms.get(id));
        if (a.el==='C' || c.el==='C' || (a.el.length===1 && c.el.length===1)) return false;
        const size=Math.max(structure.styleOf(a).labelSize,structure.styleOf(c).labelSize);
        return Math.hypot(a.x-c.x,a.y-c.y) < size*(b.order===9 ? 2.3 : 1.85);
      });
      if (crowded) {
        for (const a of structure.atoms.values()) {a.x*=1.4;a.y*=1.4;}
        for (const st of [structure.style,...Object.values(structure.styles)]) {
          st.bondLength*=1.4;st.lineWidth*=1.18;st.boldWidth*=1.18;
        }
        structure.touchGeometry();
      }
    }
    const svg=structure && makeSvg(structure,null,{margin:8});
    if (svg) {
      const src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
      image.append(h('img',{src,alt:'第 '+row.index+' 项结构式'}));
      return image;
    }
  } catch { /* failure to draw a preview must not block the result */ }
  image.textContent='无法预览此结构';
  return image;
}

function locate(app,row) {
  const ed=app.editor;
  ed.clearSelection();
  for (const id of row.frag) ed.sel.atoms.add(id);
  for (const bond of app.doc.bondsWithin(ed.sel.atoms)) ed.sel.bonds.add(bond.id);
  ed.selectionChanged();
  ed.revealBox(app.doc.atomBox(row.frag),60);
  ed.requestRender();
  app.ui.refresh();
}

export async function showNamingWorkbench(ui,h) {
  const app=ui.app, ed=app.editor;
  if (ui.editLocked || ui.modal || ed.drag) return;
  if (app._naming) {ui.toast('命名正在进行，请稍后再试');return;}
  ed.finishEditing(true);
  if (app.history.pending) return;
  const state=app.documentState(), doc=state.doc, selected=[...ed.selectedAtomIds()];
  if (!doc.atoms.size) {ui.toast('请先绘制或导入结构');return;}
  const scopes=[{key:'all',title:'整个画布',groups:namingGroups(doc,doc.atoms.keys())}];
  if (selected.length) scopes.unshift({key:'selected',title:'选中结构',groups:namingGroups(doc,selected)});
  const button=(label,onclick,cls='btn')=>h('button',{type:'button',class:cls,onclick},label);
  const option=(label,value)=>h('option',{value},label);
  const scope=h('select',{'aria-label':'命名范围'},scopes.map(s=>option(s.title+' · '+s.groups.length,s.key)));
  const mode=h('select',{'aria-label':'命名方式'},option('系统命名','systematic'),option('生化专用名','biochemical'));
  const search=h('input',{type:'search','aria-label':'筛选结果',placeholder:'搜索名称、分子式或原因',autocomplete:'off'});
  const all=button('全部',()=>filter('all'),'nw-tab'), failures=button('未完成',()=>filter('issues'),'nw-tab');
  const notes=button('有提示',()=>filter('notes'),'nw-tab');
  const tally=h('span',{class:'nw-count',role:'status','aria-live':'polite'});
  const stop=button('停止',()=>running?cancel():start(),'btn nw-stop');
  const items=h('div',{class:'nw-list',role:'listbox','aria-label':'结构与名称'});
  const detail=h('section',{class:'nw-detail','aria-label':'所选结构'});
  const previous=button('上一页',()=>go(-1)), next=button('下一页',()=>go(1));
  const pageInfo=h('span',{});
  const pages=h('div',{class:'nw-pages'},previous,pageInfo,next);
  const notice=h('span',{class:'nw-notice',role:'status'});
  const markZh=button('插入中文名',()=>insert('zh'),'btn primary');
  const markEn=button('插入英文名',()=>insert('en'));
  const mark=h('div',{class:'nw-mark'},markZh,markEn);
  const body=h('div',{class:'nw'},
    h('div',{class:'nw-settings'},scope,mode,search),
    h('div',{class:'nw-summary'},h('div',{class:'nw-tabs'},all,notes,failures),tally,stop),
    h('div',{class:'nw-split'},h('div',{class:'nw-results'},items,pages),detail),
    h('div',{class:'nw-bottom'},notice,mark));
  let rows=[], active=null, page=0, category='all', running=false, generation=0, closed=false;
  let modeBio=false, activeScope=scope.value, expired=false, shown=[], action=null, guard, refreshTimer, lastDetail;
  const done=ui.openModal('命名工作台',body,[
    {label:'复制表格',run:()=>output(false)},
    {label:'导出 TSV…',run:()=>output(true),title:'导出当前筛选结果，可用 Excel 打开'},
    {label:'关闭',cancel:true},
  ],{onClose:()=>{
    closed=true; generation++; clearInterval(guard); clearTimeout(refreshTimer);
    if (running) app.namer.stop();
    owner.resolve();
  }});
  const owner=ui.modal;
  owner.dlg.classList.add('nw-dialog');
  const [copyTable,saveTable]=owner.dlg.querySelectorAll('.dfoot button');
  const alive=()=>!closed && owner===ui.modal;
  const current=()=>alive() && app.documentCurrent(state) && !ui.editLocked && !app.history.pending;
  const message=(s,warn=false)=>{
    notice.textContent=s;
    notice.classList.toggle('is-error',!!warn);
  };
  const sync=()=>{
    if (!alive()) return false;
    if (current() && !expired) return true;
    if (!expired) {
      expired=true; generation++; running=false; app.namer.stop();
      for (const el of owner.dlg.querySelectorAll('.nw button,.nw select,.nw input,.dfoot button:not(:last-child)')) el.disabled=true;
      message('文档已更改。请关闭工作台后重新命名',true);
    }
    return false;
  };

  function restoreSelectors() {
    scope.value=activeScope;
    mode.value=modeBio?'biochemical':'systematic';
  }
  async function output(save) {
    if (!sync() || running) return false;
    const ready=shown.filter(r=>r.done);
    if (!ready.length) return false;
    const table=namingTable(ready,modeBio);
    const ticket=generation;
    scope.disabled=mode.disabled=stop.disabled=true;
    body.inert=true;
    message(save?'正在导出…':'正在复制…');
    try {
      if (save) {
        const path=await app.queueFileSave({title:'导出命名表',defaultName:'OpenDraw-命名表.tsv',
          filters:[{DisplayName:'制表符分隔文本 (*.tsv)',Pattern:'*.tsv'}],data:'\uFEFF'+table});
        if (!path) return false;
      } else await backend.copyText(table,{systemOnly:true});
      if (sync() && generation===ticket) message((save?'已导出 ':'已复制 ')+ready.length+' 项');
    } catch(e) {
      if (sync() && generation===ticket) message((save?'导出失败，':'复制失败，')+(e.message||e),true);
    } finally {
      if (alive()) {
        body.inert=false;
        restoreSelectors();
        if (sync()) {
          scope.disabled=mode.disabled=stop.disabled=false;
          if (notice.textContent==='正在导出…') message('已取消导出');
        }
      }
    }
    return false;
  }
  function finish(nextAction) {
    if (!sync() || owner.busy) return;
    action=nextAction;
    ui.closeModal();
  }
  function insert(lang,one=null) {
    if (running || (one && !shown.includes(one))) return;
    const results=(one?[one]:shown).filter(r=>r.source && r.names?.[lang]).map(r=>({
      frag:r.frag,name:r.names[lang],source:r.source,version:r.ruleVersion,engine:r.engine,
    }));
    if (!results.length || results.length>300) return;
    finish({lang,results,biochemical:modeBio});
  }
  function showDetail(row) {
    if (lastDetail?.row===row && lastDetail?.done===row?.done) return;
    lastDetail={row,done:row?.done};
    detail.replaceChildren();
    if (!row) {
      detail.append(h('p',{class:'nw-empty'},running?'正在命名…':'没有可预览的结构'));
      return;
    }
    const locateButton=button('定位到画布',()=>finish({row}),'nw-link');
    const head=h('div',{class:'nw-head'},h('strong',{},'结构 '+row.index),locateButton);
    detail.append(head,preview(row,doc,h));
    if (row.formula) {
      const charge=row.charge?((Math.abs(row.charge)===1?'':Math.abs(row.charge))+(row.charge>0?'+':'−')):'';
      const parts=row.formula.split(/([0-9]+)/).map(x=>/^\d/.test(x)?h('sub',{},x):x);
      const formula=h('span',{class:'nw-formula',title:'分子式与净电荷'},parts,h('sup',{},charge));
      const exact=mass(row);
      const massLabel=exact?'精确质量 '+exact+' Da':row.monoisotopicMass===null?'精确质量 —':null;
      detail.append(h('div',{class:'nw-meta'},formula,massLabel?h('span',{title:exact?EXACT_MASS_TIP:'未收录该同位素的质量，无法计算精确质量。'},massLabel):null));
    }
    if (!row.done) {detail.append(h('p',{class:'nw-note'},running?'等待计算':'尚未计算'));return;}
    for (const lang of ['zh','en']) {
      const name=row.names?.[lang];
      if (!name) continue;
      const copy=button('复制',async()=>{
        if (!sync()) return;
        const ticket=generation;
        try {await backend.copyText(name,{systemOnly:true});if(sync() && generation===ticket && row===active)message(lang==='zh'?'已复制中文名称':'已复制英文名称');}
        catch {if(sync() && generation===ticket && row===active)message('无法写入剪贴板。请选中名称后复制',true);}
      },'nw-link');
      copy.setAttribute('aria-label',lang==='zh'?'复制中文名称':'复制英文名称');
      const add=button('插入',()=>insert(lang,row),'nw-link');
      add.setAttribute('aria-label',lang==='zh'?'仅插入此中文名称':'仅插入此英文名称');
      add.disabled=running || !row.source;
      detail.append(h('div',{class:'nw-head'},h('span',{},lang==='zh'?'中文名称':'英文名称'),h('div',{class:'nw-actions'},copy,add)),
        h('div',{class:'nw-name',lang},name));
    }
    const why=reason(row);
    if (why) detail.append(h('div',{class:'nw-why'},why));
    if (row.warnings?.length) detail.append(h('div',{class:'nw-note'},row.warnings.join('。')));
    detail.scrollTop=0;
  }
  function choose(row,focus=false) {
    active=row;
    for (const el of items.querySelectorAll('[role=option]')) {
      const yes=+el.dataset.index===row.index;
      el.setAttribute('aria-selected',String(yes));
      el.tabIndex=yes?0:-1;
      if (focus && yes) el.focus({preventScroll:true});
      if (yes) el.scrollIntoView({block:'nearest'});
    }
    showDetail(row);
  }
  function update() {
    clearTimeout(refreshTimer); refreshTimer=null;
    if (!sync()) return;
    const count=rows.filter(r=>r.done).length, bad=rows.filter(issue).length;
    const query=search.value.trim().toLowerCase();
    shown=rows.filter(r=>(category==='all' || (category==='issues'?issue(r):caution(r))) && matched(r,query));
    all.textContent='全部 '+rows.length;
    failures.textContent='未完整命名 '+bad;
    notes.textContent='有提示 '+rows.filter(caution).length;
    for (const [tab,key] of [[all,'all'],[notes,'notes'],[failures,'issues']])
      tab.setAttribute('aria-pressed',String(category===key));
    tally.textContent=running?'正在命名 '+count+' / '+rows.length:
      count===rows.length?'已命名 '+(count-bad)+' 项':'已停止 '+count+' / '+rows.length;
    stop.textContent=running?'停止':'重新命名';
    items.setAttribute('aria-busy',String(running));
    const last=Math.max(0,Math.ceil(shown.length/PAGE)-1);
    page=Math.min(page,last);
    const slice=shown.slice(page*PAGE,(page+1)*PAGE);
    previous.disabled=page===0;next.disabled=page===last;pages.hidden=!last;
    pageInfo.textContent=(page+1)+' / '+(last+1);
    if (!slice.includes(active)) active=slice[0]||null;
    const savedTop=items.scrollTop;
    const focused=items.contains(document.activeElement);
    const entries=slice.map(r=>{
      const label=button('',()=>choose(r),'nw-row'+(issue(r)?' has-issue':caution(r)?' has-note':r.done?'':' waiting'));
      label.setAttribute('role','option'); label.dataset.index=r.index;
      label.setAttribute('aria-selected',String(r===active));
      label.tabIndex=r===active?0:-1;
      const stopped=!r.done && !running;
      label.append(h('span',{class:'nw-index'},rowNumber(r)),
        h('span',{class:'nw-pair'},
          h('strong',{},r.names?.zh || (r.ok?'无中文名称':r.done?'未命名':stopped?'尚未计算':'等待命名')),
          h('span',{lang:r.names?.en?'en':'zh'},r.names?.en || reason(r) || '—')),
        h('span',{class:'nw-status'},stopped?'已停止':caution(r)?'有提示':status(r)));
      return label;
    });
    items.replaceChildren(...(entries.length?entries:[h('p',{class:'nw-empty'},running?'等待匹配结果…':'没有匹配的结果')]));
    items.scrollTop=savedTop;
    if (focused) items.querySelector('[aria-selected=true]')?.focus({preventScroll:true});
    showDetail(active);
    const available=shown.filter(r=>r.done).length;
    copyTable.disabled=saveTable.disabled=running || !available;
    for (const [lang,btn,title] of [['zh',markZh,'插入中文名'],['en',markEn,'插入英文名']]) {
      const n=shown.filter(r=>r.source && r.names?.[lang]).length;
      btn.disabled=running || !n || n>300;
      btn.textContent=title+(n && !running?' · '+n:'');
      btn.title=n>300?'请将结果筛选至 300 项以内':'将当前筛选结果中的名称添加到画布，更新已有名称';
    }
    message(available>300?'一次最多插入 300 项，请缩小范围':
      search.value || category!=='all'?'当前筛选结果共 '+shown.length+' 项':'规则 '+NAMING_VERSION+' · 仅在本机计算');
  }

  function filter(key) {
    category=key; page=0; active=null;
    update(); items.scrollTop=0;
  }
  function go(by) {
    page=Math.max(0,page+by); active=null;
    update(); items.scrollTop=0;
  }
  function cancel() {
    if (!running) return;
    generation++;running=false;
    app.namer.stop();lastDetail=null;update();
  }
  async function start() {
    if (owner.busy || !sync()) { restoreSelectors(); return; }
    if (running) app.namer.stop();
    const ticket=++generation;
    modeBio=mode.value==='biochemical';
    activeScope=scope.value;
    running=true;active=null;page=0;category='all';search.value='';
    rows=scopes.find(s=>s.key===scope.value).groups.map((group,i)=>({
      index:i+1,group,frag:group.frags.flat(),
    }));
    update();items.scrollTop=0;
    app.namer.retry();
    try {
      for (const row of rows) {
        const result=await app.namer.nameGroup(doc,row.group,'both',{biochemical:modeBio});
        if (generation!==ticket || !sync()) return;
        Object.assign(row,result,{done:true});
        if (result?.error || result?.stopped) break;
        if (!refreshTimer) refreshTimer=setTimeout(update,110);
      }
    } catch {
      if (ticket===generation && sync()) {
        const row=rows.find(r=>!r.done);
        if (row) Object.assign(row,{done:true,ok:false,reason:'命名计算失败，请重试'});
      }
    } finally {
      if (ticket===generation && sync()) {
        running=false;lastDetail=null;
        update();
      }
    }
  }
  mode.onchange=scope.onchange=start;
  search.oninput=()=>filter(category);
  items.onkeydown=e=>{
    if (!['ArrowUp','ArrowDown','End','Home'].includes(e.key)) return;
    e.preventDefault();
    const i=shown.indexOf(active);
    const j=e.key==='Home'?0:e.key==='End'?shown.length-1:i+(e.key==='ArrowDown'?1:-1);
    if (!shown[j]) return;
    if (Math.floor(j/PAGE)!==page) {page=Math.floor(j/PAGE);update();}
    choose(shown[j],true);
  };
  app._naming=true;
  guard=setInterval(sync,200);
  try {void start();await done;}
  finally {
    clearTimeout(refreshTimer);clearInterval(guard);app._naming=false;
    ui.refreshInfoSoon?.();
  }
  if (!action || !app.documentCurrent(state) || ui.editLocked || ui.modal || app.history.pending) return;
  if (action.row) locate(app,action.row);
  else {
    try {
      const n=app.insertNames(doc,action.results,action.lang,action.biochemical);
      ui.toast(n?'已更新 '+n+' 个名称':'名称已是最新',n?'ok':'info');
    } catch {
      ui.toast('未能插入名称，原图已保留','err');
    }
  }
}
