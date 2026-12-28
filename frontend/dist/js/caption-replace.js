// Literal edits to figure captions and reaction conditions. Never search the
// serialized document: atom labels, generated names and SDF fields are distinct.
import { MAX_TEXT_RUNS, normalizeTextRuns, textStyle } from './text-runs.js';
import { tr } from './i18n.js';
import { icon } from './icons.js';
import { editTextValue } from './model.js';
import { checkDocumentSize, MAX_DOCUMENT_BYTES } from './backend.js';

const MAX_LENGTH = 100000;
const PAGE = 8;
const word = /[\p{L}\p{N}\p{M}_]/u;
const escapePattern = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function touchingWord(text,start,end) {
  const before = text.slice(Math.max(0,start-2),start);
  const after = text.slice(end,end+2);
  return word.test([...before].at(-1)||'') || word.test([...after][0]||'');
}

// Work in UTF-16 offsets like the caption editor. Copy each untouched run
// once. Unchanged ends of a replacement (e.g. the subscript of a reagent)
// keep their individual styles. Inserted text inherits the first edited glyph.
export function replaceCaption(caption,query,value,{matchCase=true,whole=false}={}) {
  if(!query || caption.gen || !caption.text)return null;
  const {text}=caption;
  const search=new RegExp(escapePattern(query),matchCase?'gu':'giu');
  const runs=normalizeTextRuns(text,caption.runs);
  let cursor=0,idx=0,len=0,hits=0,first=null;
  const parts=[],styles=[];
  function add(start,end,style){
    if(start===end||!style)return;
    const last=styles.at(-1);
    if(last?.end===start && ['bold','italic','color','font','script'].every(k=>style[k]===last[k]))last.end=end;
    else styles.push({...style,start,end});
    if(styles.length>MAX_TEXT_RUNS)throw new RangeError(tr('每段文字最多支持 {0} 个字符样式区间',MAX_TEXT_RUNS));
  }
  function copyTo(end){
    if(cursor===end)return;
    parts.push(text.slice(cursor,end));
    while(idx<runs.length && runs[idx].start<end){
      const r=runs[idx];
      if(r.end>cursor)add(len+Math.max(0,r.start-cursor),len+Math.min(end,r.end)-cursor,r);
      if(r.end>end)break;
      idx++;
    }
    len+=end-cursor;
    cursor=end;
  }
  for(const m of text.matchAll(search)){
    const start=m.index,end=start+m[0].length;
    if(whole && touchingWord(text,start,end))continue;
    if(m[0]===value)continue;
    if(len+start-cursor+value.length>MAX_LENGTH)throw new RangeError(tr('替换后单个文本框不能超过 {0} 个字符',MAX_LENGTH));
    if(!first)first={start,end,after:start+value.length};
    hits++;
    let prefix=0,suffix=0;
    const limit=Math.min(m[0].length,value.length);
    while(prefix<limit&&m[0][prefix]===value[prefix])prefix++;
    if(prefix&&/[\uD800-\uDBFF]/.test(m[0][prefix-1]))prefix--;
    while(suffix<limit-prefix&&m[0].at(-1-suffix)===value.at(-1-suffix))suffix++;
    if(suffix&&/[\uDC00-\uDFFF]/.test(m[0].at(-suffix)))suffix--;
    copyTo(start+prefix);
    while(idx<runs.length && runs[idx].end<=cursor)idx++;
    // Extending the matched word at its end (1 → 10) takes the style of
    // the last matched character, never that of the next word.
    const at=cursor===end ? cursor-1 : cursor;
    const base=runs[idx]?.start<=at ? runs[idx] : runs[idx-1];
    const insert=value.slice(prefix,value.length-suffix);
    if(base && base.start<=at && at<base.end)add(len,len+insert.length,textStyle(base));
    parts.push(insert);
    len+=insert.length;
    cursor=end-suffix;
  }
  if(!hits)return null;
  if(len+text.length-cursor>MAX_LENGTH)throw new RangeError(tr('替换后单个文本框不能超过 {0} 个字符',MAX_LENGTH));
  copyTo(text.length);
  const result=parts.join('');
  return {id:caption.id,before:text,after:result,runs:styles,hits,first,remove:!result.trim()};
}

export function showReplaceText(ui,h) {
  const {app,ed,doc}=ui;
  if(ui.modal||ui.editLocked||ed.drag)return;
  const opener=document.activeElement;
  app.commitInput();
  if(app.history.pending||ui.modal||ed.drag)return;
  const state=app.outputState();
  const selected=new Set(ed.sel.texts);
  for(const id of doc.arrowCaptions) {
    if(ed.sel.arrows.has(doc.texts.get(id)?.arrowAnchor?.id))selected.add(id);
  }
  const field=(label,type='text')=>h('input',{type,autocomplete:'off',autocapitalize:'off',
    spellcheck:'false',maxlength:1024,'aria-label':label});
  const find=field(tr('查找文字'),'search'),replace=field(tr('替换为'));
  const scope=h('select',{'aria-label':tr('范围')},
    h('option',{value:'all'},tr('整个画布')),h('option',{value:'sel',disabled:!ed.hasSelection()},tr('仅选中内容')));
  scope.value=ed.hasSelection()?'sel':'all';
  const matchCase=h('input',{type:'checkbox',checked:true}),whole=h('input',{type:'checkbox'});
  const fields=h('div',{class:'cr-fields'},
    h('label',{},tr('查找文字'),find),h('label',{},tr('替换为'),replace),h('label',{},tr('范围'),scope));
  const checks=h('div',{class:'cr-checks'},
    h('label',{},matchCase,tr('区分大小写')),h('label',{},whole,tr('全字匹配')));
  const help=h('p',{class:'hint'},tr('仅处理手动输入的文字和反应条件。原子标签和自动生成的名称保持不变。'));
  const status=h('span',{role:'status'}),all=h('input',{type:'checkbox','aria-label':tr('全选')});
  const list=h('div',{class:'cr-list'});
  const prev=h('button',{type:'button'},tr('上一页')),next=h('button',{type:'button'},tr('下一页'));
  const pageLabel=h('span',{}),paging=h('div',{class:'cr-paging'},prev,pageLabel,next);
  const toolbar=h('div',{class:'cr-summary'},h('label',{},all,tr('全选')),status);
  const body=h('div',{class:'cr-body'},fields,checks,help,toolbar,list,paging);
  let page=0,changes=[],omitted=new Set(),planKey,searchKey;
  const current=()=>{
    if(ui.modal!==owner)return false;
    if(app.documentCurrent(state) && app.outputState().selection===state.selection &&
        !ui.editLocked && !ed.drag && !app.history.pending)return true;
    ui.toast(tr('图稿已更改，请重新打开查找和替换。'),'err',null,6000,{modal:owner});
    return false;
  };
  const key=()=>JSON.stringify([find.value,replace.value,scope.value,matchCase.checked,whole.checked]);
  const done=ui.openModal(tr('查找和替换文字'),body,[
    {label:tr('取消'),cancel:true},
    {label:tr('替换所选'),primary:true,run:()=>{
      if(!current())return false;
      if(key()!==planKey){scan();return false;}
      const picked=changes.filter(c=>!omitted.has(c.id));
      if(!picked.length)return false;
      // Bulk edits may expand thousands of short captions. Validate a copy,
      // so a failed save-size check cannot leave a partially edited drawing.
      const draft=doc.toJSON(),lookup=new Map(picked.map(c=>[c.id,c]));
      draft.texts=draft.texts.flatMap(t=>{
        const change=lookup.get(t.id);
        if(!change)return [t];
        if(change.remove)return [];
        return [{...t,text:change.after,runs:change.runs.length?change.runs:undefined}];
      });
      checkDocumentSize(JSON.stringify(draft));
      app.history.run(()=>{
        for(const c of picked){
          const t=doc.texts.get(c.id);
          if(c.remove){
            doc.texts.delete(t.id);
            ed.sel.texts.delete(t.id);
          }else{
            editTextValue(t,c.after);
            if(c.runs.length)t.runs=c.runs;
            else delete t.runs;
          }
        }
        doc.touchGeometry();
      });
      ed.selectionChanged();
      ed.requestRender();
      return true;
    }},
  ],{wide:true});
  const owner=ui.modal,apply=owner.dlg._primary;
  owner.opener=opener?.isConnected && opener!==document.body ? opener : ed.svg;
  owner.dlg.classList.add('cr-dialog');
  const refresh=()=>{
    const picked=changes.filter(c=>!omitted.has(c.id));
    all.checked=picked.length>0&&picked.length===changes.length;
    all.indeterminate=!!picked.length&&!all.checked;
    all.disabled=!changes.length;
    apply.disabled=!picked.length;
    apply.textContent=replace.value.trim()?tr('替换所选'):tr('删除匹配文字');
    apply.classList.toggle('cr-delete',!replace.value.trim());
    status.textContent=tr('文本框 {0}/{1} · 匹配 {2}',picked.length,changes.length,picked.reduce((n,c)=>n+c.hits,0));
  };
  function fragment(text,start,end){
    const node=h('span',{class:'cr-fragment',title:text});
    // Trim the context, never interpolate a user string into markup.
    const before=[...text.slice(0,start)],after=[...text.slice(end)];
    const mid=[...text.slice(start,end)];
    node.append((before.length>26?'…':'')+before.slice(-26).join(''),
      h('mark',{},mid.slice(0,60).join('')+(mid.length>60?'…':'')),
      after.slice(0,42).join('')+(after.length>42?'…':''));
    return node;
  }
  function draw(){
    list.replaceChildren();
    const pages=Math.ceil(changes.length/PAGE);
    page=Math.max(0,Math.min(page,pages-1));
    paging.hidden=pages<2;
    prev.disabled=!page;next.disabled=page+1>=pages;
    pageLabel.textContent=(page+1)+' / '+pages;
    refresh();
    if(!changes.length){
      list.append(h('div',{class:'cr-empty'},find.value?tr('没有可替换的文字'):tr('输入要查找的文字，预览每个文本框的首处变化。')));
      return;
    }
    for(const c of changes.slice(page*PAGE,(page+1)*PAGE)){
      const tick=h('input',{type:'checkbox',checked:!omitted.has(c.id)});
      const {start,end,after}=c.first;
      const row=h('label',{class:'cr-row'},tick,fragment(c.before,start,end),
        h('span',{class:'cr-arrow','aria-hidden':'true'},'→'),
        c.remove?h('span',{class:'cr-removed'},tr('删除文本框')):fragment(c.after,start,after),
        h('span',{class:'cr-hits'},'× '+c.hits));
      tick.addEventListener('change',()=>{
        if(tick.checked)omitted.delete(c.id);else omitted.add(c.id);
        refresh();
      });
      const locate=h('button',{type:'button',title:tr('定位到画布'),'aria-label':tr('定位到画布'),html:icon('locate')});
      locate.addEventListener('click',()=>{
        if(!current())return;
        owner.opener=ed.svg;
        ui.closeModal();owner.resolve();
        ed.setTool(app.selectTool());ed.clearSelection(false);
        ed.sel.texts.add(c.id);ed.selectionChanged();ed.fitSelection();
      });
      list.append(h('div',{class:'cr-item'},row,locate));
    }
    list.scrollTop=0;
  }
  function scan(){
    const query=JSON.stringify([find.value,scope.value,matchCase.checked,whole.checked]);
    if(query!==searchKey){omitted.clear();page=0;searchKey=query;}
    changes=[];planKey=key();
    const options={matchCase:matchCase.checked,whole:whole.checked};
    try{
      let chars=0;
      if(find.value)for(const caption of doc.texts.values()){
        if(scope.value==='sel'&&!selected.has(caption.id))continue;
        const change=replaceCaption(caption,find.value,replace.value,options);
        if(change){
          chars+=change.after.length;
          if(chars>MAX_DOCUMENT_BYTES)throw new RangeError(tr('文档超过 64 MiB，无法保存。请分成多个文档后重试。'));
          changes.push(change);
        }
      }
      draw();
    }catch(e){
      changes=[];draw();
      list.replaceChildren(h('div',{class:'cr-empty err',role:'alert'},e.message));
    }
  }
  all.addEventListener('change',()=>{omitted=new Set(all.checked?[]:changes.map(c=>c.id));draw();});
  prev.addEventListener('click',()=>{page--;draw();});
  next.addEventListener('click',()=>{page++;draw();});
  for(const el of [find,replace]) {
    el.addEventListener('input',e=>{if(!e.isComposing)scan();});
    el.addEventListener('compositionend',scan);
  }
  body.addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229){e.stopPropagation();return;}
    // Enter navigates the form. A bulk mutation requires explicit activation.
    if(e.key==='Enter' && e.target.matches('input,select')){
      e.preventDefault();e.stopPropagation();
      if(e.target===find)replace.focus();
      else if(e.target===replace)list.querySelector('input')?.focus();
    }
  });
  for(const el of [scope,matchCase,whole])el.addEventListener('change',scan);
  scan();find.focus({preventScroll:true});
  return done;
}

