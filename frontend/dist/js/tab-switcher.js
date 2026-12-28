import { icon } from './icons.js';
import { tr } from './i18n.js';

export function showTabSwitcher(tabs, anchor) {
  const {ui}=tabs.app;
  if (!anchor || !tabs.available()) return;
  const old=ui.popup?.kind==='documents';
  ui.closePopup();
  if (old) return;
  const el=document.createElement('div');
  el.className='doc-switcher';
  const field=document.createElement('input');
  field.type='search';
  field.placeholder=tr('查找已打开的文件');
  field.setAttribute('aria-label',field.placeholder);
  field.setAttribute('role','combobox');
  field.setAttribute('aria-controls','doc-switcher-list');
  field.setAttribute('aria-expanded','true');
  field.autocomplete='off'; field.spellcheck=false;
  const list=document.createElement('div');
  list.id='doc-switcher-list'; list.setAttribute('role','listbox');
  list.setAttribute('aria-label',tr('打开的文件'));
  const info=document.createElement('div');
  info.className='doc-empty'; info.setAttribute('role','status');
  info.textContent=tr('没有匹配的文件');
  el.append(field,list,info);
  anchor.setAttribute('aria-expanded','true');
  document.getElementById('popups').append(el);
  ui.popup={kind:'documents',el,anchor,close:()=>anchor.setAttribute('aria-expanded','false')};
  let rows=[], index=-1;
  const choose=i=>{
    const tab=rows[i]?.tab;
    if (!tabs.owns(tab) || !tabs.available()) return;
    ui.closePopup();
    if (tabs.activate(tab)) tabs.app.editor.svg.focus({preventScroll:true});
  };
  const point=i=>{
    rows[index]?.button.classList.remove('current');
    if (!rows.length) { index=-1; field.removeAttribute('aria-activedescendant'); return; }
    index=(i+rows.length)%rows.length;
    const b=rows[index].button;
    b.classList.add('current');
    field.setAttribute('aria-activedescendant',b.id);
    b.scrollIntoView({block:'nearest'});
  };
  const draw=()=>{
    const query=field.value.trim().toLowerCase();
    rows=[]; index=-1; list.replaceChildren();
    for (const tab of tabs.items) {
      const full=tab.filePath || tab.sourcePath || '';
      if (query && !(tab.fileName+' '+full).toLowerCase().includes(query)) continue;
      const button=document.createElement('div'), i=rows.length;
      button.id='doc-choice-'+tab.id;
      button.setAttribute('role','option');
      button.setAttribute('aria-selected',String(tab===tabs.active));
      const name=document.createElement('span');
      name.textContent=tab.fileName; name.className='doc-choice-name';
      const sign=document.createElement('span');
      sign.innerHTML=icon(tab===tabs.active?'check':'tabFile'); sign.setAttribute('aria-hidden','true');
      button.append(sign,name);
      if (tab.dirty) {
        const dirty=document.createElement('span');
        dirty.className='doc-unsaved'; dirty.textContent=tr('未保存'); button.append(dirty);
      }
      if (full) {
        const path=document.createElement('small');
        path.textContent=full; path.title=full; button.append(path);
      }
      rows.push({tab,button}); list.append(button);
      button.onmousedown=e=>e.preventDefault();
      button.onclick=()=>choose(i);
    }
    info.hidden=rows.length>0;
    point(Math.max(0,rows.findIndex(r=>r.tab===tabs.active)));
  };
  field.oninput=draw;
  field.onkeydown=e=>{
    if (e.isComposing) { e.stopPropagation(); return; }
    if (e.key==='ArrowDown' || e.key==='ArrowUp') point(index+(e.key==='ArrowUp'?-1:1));
    else if (e.key==='Enter') choose(index);
    else if (e.ctrlKey && e.key==='Tab') { ui.closePopup(); tabs.cycle(e.shiftKey?-1:1); }
    else if (e.key==='Escape' || e.key==='Tab') ui.closePopup();
    else return;
    e.stopPropagation(); e.preventDefault();
  };
  const rect=anchor.getBoundingClientRect();
  el.style.top=(rect.bottom+5)+'px';
  el.style.right=Math.max(8,window.innerWidth-rect.right)+'px';
  draw(); field.focus();
}
