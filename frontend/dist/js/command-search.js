// Read the current menus and the public tool palette at the point of use.
// Never index document names, user text, recent files or application paths.
import { tr, shortcut } from './i18n.js';
import { icon } from './icons.js';
import { commandIcon } from './command-icons.js';

function fold(value) {
  return String(value || '').normalize('NFKC').toLowerCase().replace(/\bstrg(?=\s*\+)/g,'ctrl')
    .replace(/([a-z\u00c0-\u024f])/g, c=>c.normalize('NFD').replace(/\p{M}/gu,''))
    .replace(/[.…·/›→]+/g,' ').replace(/\s+/g,' ').trim();
}

export function menuCommands(menus) {
  const commands=[];
  function walk(items,path,disabled=false) {
    for (const it of items) {
      if (!it || it==='-' || it.hidden || it.search===false || it.truncate) continue;
      const off=!!(disabled || it.disabled);
      if (it.links?.length) walk(it.links,[...path,it.label.replace(/…$/,'')],off);
      if (it.sub) { walk(it.sub,[...path,it.label],off); continue; }
      if (!it.run) continue;
      const id=JSON.stringify([...path,it.label]);
      commands.push({id,item:it,disabled:off,path:path.join(' › '),
        label:fold(it.label),alternate:fold(it.alternate),key:fold(it.key),aliases:fold(it.search),group:fold(path.join(' '))});
    }
  }
  for (const menu of menus) if (!menu.hidden) walk(menu.items,[menu.label],!!menu.disabled);
  return commands;
}

// Do not enumerate recent templates or element labels entered by the user.
// The tool entries are the same ones shown by All tools, including its
// element colours, variant selection and active V shortcut.
export function drawingCommands(ui) {
  const menus=[];
  for (const entry of ui.allToolItems().items) {
    if (entry.head) menus.push({label:entry.head,items:[]});
    else menus.at(-1).items.push({...entry,toolMarkup:entry.iconHtml,search:entry.symbol});
  }
  return menuCommands([{label:tr('全部工具'),items:menus.map(group=>({label:group.label,sub:group.items}))}]);
}

const keyQuery=query=>query.replace(/\s*\+\s*/g,'+').replace(/\s+/g,'+').replace(/^strg\+/,'ctrl+');

export function findCommands(commands,text) {
  const query=fold(text);
  if (!query) {
    const rank=c=>c.item.recent>=0?c.item.recent:100;
    return commands.slice().sort((a,b)=>rank(a)-rank(b)||(b.item.priority||0)-(a.item.priority||0));
  }
  const parts=query.split(' '), chord=keyQuery(query);
  const score=c=>{
    if (c.key && c.key===chord) return c.item.defaultKey ? 121 : 120;
    if (c.item.cmd==='redo' && chord==='ctrl+shift+z') return 120;
    if (c.label===query) return 110;
    // A complete label from another visible button should find the same
    // command. Individual words must not outrank menu labels, e.g. typing
    // "Import" should still prefer Import to canvas over Open or import.
    if (c.alternate===query) return 105;
    if (c.aliases.split(' ').includes(query)) return 100;
    if (c.item.hoverBinding && fold(c.item.hoverBinding)===chord) return 95;
    let sum=0;
    for (const term of parts) {
      const weight=c.label.startsWith(term)?8:c.label.includes(term)?6:c.key.includes(term)?5:
        c.aliases.includes(term)?4:c.group.includes(term)?2:c.alternate?.includes(term)?1:0;
      if (!weight) return 0;
      sum+=weight;
    }
    return sum/parts.length;
  };
  return commands.map(c=>({c,score:score(c)})).filter(v=>v.score>0)
    .sort((a,b)=>b.score-a.score || a.c.disabled-b.c.disabled).map(v=>v.c);
}

export function showCommandSearch(ui,h) {
  const {app,ed}=ui;
  if (ui.modal || ui.editLocked || ed.drag) return;
  const opener=document.activeElement;
  app.commitInput();
  if (app.history.pending || ui.modal || ui.editLocked || ed.drag) return;
  const state=app.outputState(), menus=menuCommands(ui.menuDefs());
  let combined;
  const input=h('input',{type:'search',role:'combobox','aria-controls':'od-commands','aria-expanded':'true',
    'aria-autocomplete':'list','aria-label':tr('查找命令'),placeholder:tr('输入命令名称或快捷键'),
    maxlength:120,autocomplete:'off',autocapitalize:'off',spellcheck:'false'});
  const choices=h('div',{class:'cmd-list',id:'od-commands',role:'listbox','aria-label':tr('命令')});
  const status=h('span',{class:'cmd-count',role:'status'});
  const body=h('div',{class:'cmd-search'},h('div',{class:'cmd-query'},
    h('span',{html:icon('search'),'aria-hidden':'true'}),input,status),choices);
  const done=ui.openModal(tr('查找命令'),body,[{label:tr('关闭'),cancel:true}],{onClose:()=>owner.resolve()});
  const owner=ui.modal;
  owner.opener=opener?.isConnected && opener!==document.body ? opener : ed.svg;
  owner.dlg.classList.add('cmd-dialog');
  owner.dlg.querySelector('.dfoot button').before(h('div',{class:'cmd-keys'},
    h('kbd',{},'↑ ↓'),tr('选择'),h('kbd',{},'Enter'),tr('执行')));
  let results=[], active=-1;
  function select(i) {
    if (active>=0) choices.children[active]?.setAttribute('aria-selected','false');
    active=i;
    const el=i>=0 && choices.children[i];
    if (!el) { input.removeAttribute('aria-activedescendant'); return; }
    el.setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant',el.id);
    el.scrollIntoView({block:'nearest'});
  }
  function draw() {
    const query=input.value;
    // Keep the empty query fast and in menu priority order. Tool searches
    // become available as soon as the first character is typed.
    const term=fold(query), redoKey=keyQuery(term)==='ctrl+shift+z';
    const commands=term?(combined??=menus.concat(drawingCommands(ui))):menus;
    results=findCommands(commands,query);
    active=-1;
    const entries=results.map((c,i)=>{
      const it=c.item, glyph=it.checked?'check':it.icon||commandIcon(it.cmd);
      const keys=it.cmd==='redo'&&redoKey?'Ctrl+Shift+Z':it.key;
      // Only the disabled command's own menu hint explains its prerequisite.
      // Keep titles out of the search index and preserve the visible label.
      const hint=it.disabled && it.title || null;
      const row=h('div',{class:'cmd-row',role:'option',id:'od-command-'+i,'aria-disabled':String(c.disabled),
        title:hint,'aria-description':hint,
        'aria-selected':'false',onmousedown:e=>e.preventDefault(),onclick:()=>execute(c)},
        h('span',{class:'cmd-icon','aria-hidden':'true',html:it.toolMarkup||icon(glyph)}),
        h('span',{class:'cmd-label'},it.label.replace(/…$/u,'')),
        h('span',{class:'cmd-path'},!query&&it.recent>=0?tr('最近使用'):c.path),keys?h('kbd',{},shortcut(keys)):null);
      return row;
    });
    choices.replaceChildren(...(entries.length?entries:[h('div',{class:'cmd-empty'},tr('没有匹配的命令'))]));
    choices.scrollTop=0;
    status.textContent=tr('命令数 {0}',results.length);
    // Opening the dialog, clearing a query, or a disabled best match must
    // never cause Enter to invoke a different, potentially destructive item.
    select(results.length && fold(query) && !results[0].item.explicitPick ? 0 : -1);
  }
  async function execute(c) {
    if (!c || c.disabled || ui.modal!==owner || owner.busy || !results.includes(c)) return;
    owner.busy=true;
    owner.opener=null;
    ui.closeModal();
    try {
      const live=app.outputCurrent(state) && (menus.includes(c)?menuCommands(ui.menuDefs()):drawingCommands(ui)).find(x=>x.id===c.id);
      if (!live || live.disabled) { ui.toast(tr('当前无法执行此命令')); return; }
      ed.svg.focus({preventScroll:true});
      await live.item.run();
    } catch(e) { ui.toast(tr('操作失败：')+(e.message||e),'err'); }
  }
  input.addEventListener('input',draw);
  input.addEventListener('keydown',e=>{
    if (e.isComposing || e.keyCode===229) { e.stopPropagation(); return; }
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    const n=results.length, step={ArrowUp:-1,ArrowDown:1,PageUp:-7,PageDown:7}[e.key];
    if (typeof step==='number') {
      e.preventDefault();e.stopPropagation();
      if (!n) return;
      const i=active<0?(step>0?0:n-1):active+step;
      select(Math.abs(step)===1?(i+n)%n:Math.max(0,Math.min(n-1,i)));
    } else if (e.key==='Enter') {
      e.preventDefault();e.stopPropagation();
      if (!e.repeat) execute(results[active]);
    }
  });
  draw();
  input.focus({preventScroll:true});
  return done;
}
