// One document session per tab. Existing drawing commands operate on the
// active session; receipts and recovery tasks retain their original owner.
import { History } from './model.js';
import { newSessionId } from './recovery.js';
import { backend } from './backend.js';
import { icon } from './icons.js';
import { tr, shortcut } from './i18n.js';
import { showTabSwitcher } from './tab-switcher.js';

const FIELDS = ['doc', 'history', 'filePath', 'fileName', 'dirty', 'editSeq',
  'recSession', 'recCur', 'fileSaveRequest', 'stereoLabels', 'idCache',
  'lastNaming', '_wedges', '_mixKeys', 'sourcePath'];
// Do not fold case blindly: Windows can host case-sensitive directories.
// The host verifies aliases with os.SameFile before activating an existing tab.
export const pathKey = (p) => String(p || '').replace(/\\/g, '/');

export class DocumentTabs {
  constructor(app) {
    this.app = app;
    this.serial = 1;
    this.untitled = 1;
    this.busy = false;
    this.active = { id: 1, view: null, untitledIndex: 0 };
    for (const k of FIELDS) {
      this.active[k] = app[k];
      Object.defineProperty(app, k, { configurable: true,
        get: () => this.active[k], set: (v) => {
          if (k === 'fileName') delete this.active.untitledIndex;
          this.active[k] = v;
        } });
    }
    this.items = [this.active];
  }

  // Keep user-provided names literal, even if they match a translated default.
  localizeTitles() {
    for (const t of this.items) {
      if (t.untitledIndex == null || t.filePath || t.sourcePath) continue;
      t.fileName = t.untitledIndex ? tr('未命名 {0}', t.untitledIndex) : tr('未命名');
    }
  }

  available() { return !this.app.embedLive() && !this.app.ui?.editLocked && !this.app.ui?.modal && !this.busy; }
  owns(tab) { return this.items.includes(tab); }
  dirty() { return this.items.some((t) => t.dirty); }
  find(path) { const k = pathKey(path); return k && this.items.find((t) => pathKey(t.filePath || t.sourcePath) === k); }
  reusableBlank() {
    const t = this.active;
    return !this.app.editor.editing && !t.dirty && !t.pendingFileSave && t.doc.isEmpty() && !t.filePath && !t.sourcePath && !t.history.canUndo();
  }

  stash() {
    const a = this.app, e = a.editor;
    a.commitInput();
    e.cancelDrag();
    a.history.dropIdlePending();
    a.autosave.cancel?.();
    a.writeAutosave(this.active,{automatic:true}); // capture the leaving tab synchronously
    this.active.view = { zoom: e.zoom, pan: { ...e.pan },
      sel: Object.fromEntries(Object.entries(e.sel).map(([k, s]) => [k, new Set(s)])),
      dismissed: a.ui.esDismissed === a.docEpoch };
  }

  activate(tab, internal = false) {
    const a = this.app;
    if (!this.owns(tab) || (!internal && !this.available())) return false;
    if (tab === this.active) return true;
    this.stash();
    a.ui.closePopup();
    if (a.namer.waiting.size) a.namer.stop(tr('已切换文件'));
    a.dropNamingNotices();
    this.active = tab;
    a.docEpoch++;
    a.fileReadRequest++; // an in-flight import/paste cannot target this tab
    a._wedges = { epoch: a.docEpoch, n: [...a.doc.bonds.values()].filter((b) => b.stereo === 'wedge' || b.stereo === 'hashw').length };
    if (a.lastNaming) a.lastNaming.epoch = a.docEpoch;
    const e = a.editor, v = tab.view;
    e.hover = e.preview = e.mouseDoc = e.scene = null;
    e.spaceDown = false; e.svg.classList.remove('panning');
    e.clearSelection(false);
    if (v) { e.zoom = v.zoom; e.pan = { ...v.pan }; e.sel = Object.fromEntries(Object.entries(v.sel).map(([k, s]) => [k, new Set(s)])); }
    else { e.zoom = e.comfortableZoom(); e.centerOn({ x: 0, y: 0 }); }
    a.ui._dataEdit = null;
    a.ui.esDismissed = v?.dismissed ? a.docEpoch : null;
    a.backfillIdentity();
    if (a.doc.settings.showStereo && !a.stereoLabels) a.computeStereo();
    e.updateTransform(); e.render();
    a.ui.refresh(); a.updateTitle();
    this.render(true);
    return true;
  }

  create({ doc = this.app.freshDoc(), name = '', path = '', sourcePath = '' } = {}, reuse = false) {
    if (!this.available()) return null;
    const a = this.app;
    a.commitInput();
    const blank = reuse && this.reusableBlank();
    if (!blank && this.items.length >= 32) { a.ui.toast(tr('最多同时打开 32 个文件，请先关闭一些标签页'), 'info'); return null; }
    if (!blank) {
      const tab = { id: ++this.serial, doc, history: new History(a), filePath: path, sourcePath,
        fileName: name || tr('未命名 {0}', ++this.untitled), dirty: false, editSeq: 0,
        recSession: newSessionId(), recCur: null, fileSaveRequest: 0, view: null };
      this.items.push(tab);
      this.activate(tab);
    }
    a.replaceDoc(doc);
    a.filePath = path; a.sourcePath = sourcePath; a.fileName = name || (blank ? tr('未命名') : a.fileName);
    if (!name && !path && !sourcePath) this.active.untitledIndex = blank ? 0 : this.untitled;
    a.setDirty(false); a.updateTitle();
    const tab = this.active;
    a.editor.afterInitialLayout(() => {
      if (this.active !== tab || tab.doc !== doc) return;
      if (!doc.isEmpty()) return a.editor.fit(40,false);
      a.editor.zoom = a.editor.comfortableZoom();
      a.editor.centerOn({ x: 0, y: 0 });
      a.editor.render();
    });
    this.render(true);
    return tab;
  }

  cycle(delta) {
    const i = this.items.indexOf(this.active);
    this.activate(this.items[(i + delta + this.items.length) % this.items.length]);
  }

  closeStates(tabs) {
    const a = this.app;
    a.commitInput();
    a.editor.cancelDrag();
    a.ui.lockEditing(tr('正在关闭…'));
    return tabs.map(tab => ({ tab, session: tab.recSession, doc: tab.doc,
      seq: tab.editSeq, version: tab.doc.version, request: tab.fileSaveRequest }));
  }

  saving(tabs) {
    if (!tabs.some(tab => tab.pendingFileSave)) return false;
    this.app.ui.toast(tr('文件正在保存，保存完成后可再次关闭'), 'info');
    return true;
  }

  closeUnchanged(states) {
    return states.every(({ tab, session, doc, seq, version, request }) =>
      this.owns(tab) && tab.recSession === session && tab.doc === doc &&
      tab.editSeq === seq && tab.doc.version === version && tab.fileSaveRequest === request &&
      !tab.pendingFileSave && !(this.active === tab && this.app.editor.editing));
  }

  canFinishClose(states) {
    return this.closeUnchanged(states) && states.every(({ tab }) => !tab.dirty || tab.recoveryClosed);
  }

  async confirmClose(states) {
    const a = this.app;
    for (const state of states) {
      if (!this.closeUnchanged(states)) return false;
      const tab = state.tab;
      if (!tab.dirty) continue;
      this.activate(tab, true);
      a.ui.unlockEditing();
      const choice = await a.ui.askSave(tab.fileName);
      a.ui.lockEditing(tr('正在关闭…'));
      if (choice === 'cancel' || this.active !== tab || !this.closeUnchanged(states)) return false;
      if (choice === 'save') {
        // Only the save explicitly requested by this prompt belongs here.
        state.request++;
        if (!(await a.save()) || tab.dirty) return false;
      } else if (choice === 'discard') {
        if(await a.keepDiscarded({interactive:true})===false)return false;
      }
      else return false;
    }
    return true;
  }

  async close(tab = this.active) {
    const a = this.app;
    if (!this.available() || !this.owns(tab) || this.saving([tab])) return false;
    this.activate(tab);
    this.busy = true;
    try {
      const states = this.closeStates([tab]);
      if (!(await this.confirmClose(states)) || !this.canFinishClose(states)) return false;
      if (a.namer.waiting.size) a.namer.stop(tr('标签页已关闭'));
      const i = this.items.indexOf(tab);
      if (this.items.length > 1) this.activate(this.items[i + 1] || this.items[i - 1], true);
      this.items.splice(i, 1);
      if (!this.items.length) {
        // The closing session is detached; a blank page remains usable.
        const next = { id: ++this.serial, doc: a.freshDoc(), history: new History(a), filePath: '', sourcePath: '',
          fileName: tr('未命名'), untitledIndex: 0, dirty: false, editSeq: 0, recSession: newSessionId(), recCur: null, fileSaveRequest: 0, view: null };
        this.items.push(next); this.active = next;
        a.replaceDoc(next.doc); a.editor.zoom = a.editor.comfortableZoom(); a.editor.centerOn({ x: 0, y: 0 }); a.editor.render();
      }
      a.updateTitle(); a.ui.refresh(); this.render(true);
      return true;
    } finally {
      this.busy = false; a.ui.unlockEditing();
      if (this.owns(tab) && tab.recoveryClosed) { tab.recoveryClosed = false; a.writeAutosave(tab); }
    }
  }

  async closeWindow() {
    const a = this.app;
    backend.ackClose();
    if (this.busy || a.ui.editLocked || a.ui.modal || this.saving(this.items)) return;
    this.busy = true;
    let quit = false;
    try {
      const states = this.closeStates(this.items);
      if (!(await this.confirmClose(states)) || !this.canFinishClose(states)) return;
      await a.fileSaveQueue;
      await a.recQueue;
      // Save-on-close can enqueue an opt-in snapshot after saving the
      // file. Its transaction must settle before the WebView disappears.
      await a.snapshotQueue;
      if (states.length !== this.items.length || !this.canFinishClose(states)) {
        a.ui.toast(tr('关闭期间文件有变化，窗口保持打开'), 'info'); return;
      }
      a.updates?.markClosing?.();
      quit = true; backend.forceQuit();
    } finally {
      this.busy = false;
      if (!quit) {
        a.ui.unlockEditing();
        for (const tab of this.items) if (tab.recoveryClosed) { tab.recoveryClosed = false; a.writeAutosave(tab); }
      }
    }
  }

  switcher() {
    showTabSwitcher(this,document.querySelector('#documentTabs .tab-list-button'));
  }

  move(tab, to) {
    const from=this.items.indexOf(tab);
    if (!this.available() || from<0 || from===to || to<0 || to>=this.items.length) return;
    this.items.splice(from,1);
    this.items.splice(to,0,tab);
    this.render(true);
  }

  bindReorder(tab,b,wrap,list) {
    b.draggable=true;
    b.ondragstart=e=>{
      if (!this.available() || this.items.length<2) { e.preventDefault(); return; }
      // Never put the filename, the drawing or its path on the drag clipboard.
      this.dragTab=tab;
      e.dataTransfer.setData('application/x-opendraw-tab',String(tab.id));
      e.dataTransfer.effectAllowed='move';
    };
    const clear=()=>list.querySelectorAll('.drop-left,.drop-right').forEach(x=>x.classList.remove('drop-left','drop-right'));
    b.ondragend=()=>{ this.dragTab=null; clear(); };
    const edge=e=>{
      const r=wrap.getBoundingClientRect();
      return e.clientX >= r.left+r.width/2;
    };
    wrap.ondragover=e=>{
      if (!this.owns(this.dragTab)) return;
      e.preventDefault(); e.dataTransfer.dropEffect='move';
      clear();
      if (this.dragTab!==tab) wrap.classList.add(edge(e)?'drop-right':'drop-left');
      const r=list.getBoundingClientRect();
      if (e.clientX<r.left+20) list.scrollLeft-=32;
      if (e.clientX>r.right-20) list.scrollLeft+=32;
    };
    wrap.ondragleave=e=>{ if (!wrap.contains(e.relatedTarget)) clear(); };
    wrap.ondrop=e=>{
      const source=this.dragTab;
      clear(); this.dragTab=null;
      if (!this.owns(source) || source===tab) return;
      e.preventDefault();
      const index=this.items.indexOf(tab);
      this.move(source,index+Number(edge(e))-Number(this.items.indexOf(source)<index));
    };
    wrap.onauxclick=e=>{ if (e.button===1) {e.preventDefault(); this.close(tab);} };
    wrap.onmousedown=e=>{ if (e.button===1) e.preventDefault(); };
  }

  render(scroll = false) {
    const bar = document.getElementById('documentTabs');
    if (!bar) return;
    bar.hidden = !!this.app.embedLive();
    if (bar.hidden) return;
    const focus = document.activeElement?.dataset;
    const focusID = focus?.tabId, focusClose = focus?.closeId;
    let list = bar.querySelector('.document-tab-list');
    if (!list) {
      list = document.createElement('div'); list.className = 'document-tab-list'; list.setAttribute('role', 'tablist'); list.setAttribute('aria-label', tr('打开的文件'));
      list.addEventListener('wheel', e=>{
        if (e.ctrlKey || e.shiftKey || e.deltaX || list.scrollWidth<=list.clientWidth) return;
        e.preventDefault();
        list.scrollLeft+=e.deltaY*(e.deltaMode===1?18:1);
      },{passive:false});
      this.edgeObserver = new ResizeObserver(() => list.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'}));
      this.edgeObserver.observe(list);
      const add = document.createElement('button'); add.className = 'tab-new'; add.innerHTML = icon('tabAdd'); add.querySelector('svg').setAttribute('aria-hidden', 'true'); add.title = tr('新建标签页 (Ctrl+N)'); add.setAttribute('aria-label', tr('新建标签页')); add.onclick = () => this.app.newDoc();
      const picker=document.createElement('button'); picker.className='tab-list-button';
      picker.type='button'; picker.innerHTML=icon('tabList'); picker.querySelector('svg').setAttribute('aria-hidden','true');
      picker.title=tr('查找已打开的文件')+shortcut(' (Ctrl+Shift+L)'); picker.setAttribute('aria-label',tr('打开的文件'));
      picker.setAttribute('aria-haspopup','listbox'); picker.setAttribute('aria-expanded','false');
      picker.onclick=()=>this.switcher();
      bar.append(list,add,picker);
    }
    // Updating a dirty marker must not remove a tab between pointerdown,
    // the field's blur/commit, and click. Keep keyed controls alive.
    const keys = this.items.map((t) => t.id).join(',');
    if (this.renderedKeys === keys) {
      for (const tab of this.items) {
        const b = list.querySelector(`[data-tab-id="${tab.id}"]`), x = list.querySelector(`[data-close-id="${tab.id}"]`);
        b.parentElement.classList.toggle('active', tab === this.active);
        b.setAttribute('aria-selected', String(tab === this.active)); b.tabIndex = tab === this.active ? 0 : -1;
        b.querySelector('.tab-label').textContent = tab.fileName;
        b.querySelector('.tab-dirty').hidden = !tab.dirty;
        b.setAttribute('aria-label', tab.fileName + (tab.dirty ? tr('，有未保存的更改') : ''));
        b.title = (tab.filePath || tab.sourcePath || tab.fileName) + (tab.dirty ? tr('\n有未保存的更改') : '');
        x.title = tr('关闭 {0}', tab.fileName); x.setAttribute('aria-label', x.title); x.tabIndex = b.tabIndex;
      }
      if (scroll) list.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return;
    }
    this.renderedKeys = keys;
    list.replaceChildren();
    for (const tab of this.items) {
      const wrap = document.createElement('div'); wrap.className = 'document-tab' + (tab === this.active ? ' active' : '');
      const b = document.createElement('button'); b.className = 'tab-select'; b.dataset.tabId = tab.id; b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(tab === this.active)); b.setAttribute('aria-controls', 'canvasWrap'); b.tabIndex = tab === this.active ? 0 : -1;
      const fileIcon = document.createElement('span'); fileIcon.className = 'tab-icon'; fileIcon.setAttribute('aria-hidden', 'true'); fileIcon.innerHTML = icon('tabFile');
      const label = document.createElement('span'); label.className = 'tab-label'; label.textContent = tab.fileName;
      const dirty = document.createElement('span'); dirty.className = 'tab-dirty'; dirty.hidden = !tab.dirty; dirty.setAttribute('aria-hidden', 'true');
      b.append(fileIcon, label, dirty); b.setAttribute('aria-label', tab.fileName + (tab.dirty ? tr('，有未保存的更改') : ''));
      b.title = (tab.filePath || tab.sourcePath || tab.fileName) + (tab.dirty ? tr('\n有未保存的更改') : '');
      b.onclick = () => this.activate(tab);
      this.bindReorder(tab,b,wrap,list);
      b.onkeydown = (e) => {
        let target = null; const i = this.items.indexOf(tab);
        if (e.ctrlKey && e.shiftKey && ['ArrowLeft','ArrowRight'].includes(e.key)) {
          e.preventDefault(); e.stopPropagation(); this.move(tab,i+(e.key==='ArrowRight'?1:-1)); return;
        }
        if (e.key === 'ArrowLeft') target = this.items[(i - 1 + this.items.length) % this.items.length];
        if (e.key === 'ArrowRight') target = this.items[(i + 1) % this.items.length];
        if (e.key === 'Home') target = this.items[0];
        if (e.key === 'End') target = this.items.at(-1);
        if (target) { e.preventDefault(); e.stopPropagation(); this.activate(target); list.querySelector(`[data-tab-id="${target.id}"]`)?.focus(); }
        if (e.key === 'Delete') { e.preventDefault(); e.stopPropagation(); this.close(tab); }
      };
      const x = document.createElement('button'); x.className = 'tab-close'; x.dataset.closeId = tab.id; x.innerHTML = icon('tabClose'); x.querySelector('svg').setAttribute('aria-hidden', 'true');
      x.title = tr('关闭 {0}', tab.fileName); x.setAttribute('aria-label', x.title); x.tabIndex = tab === this.active ? 0 : -1;
      x.onclick = () => this.close(tab);
      wrap.append(b, x); list.append(wrap);
    }
    if (focusID) list.querySelector(`[data-tab-id="${focusID}"]`)?.focus({ preventScroll: true });
    if (focusClose) list.querySelector(`[data-close-id="${focusClose}"]`)?.focus({ preventScroll: true });
    if (scroll) list.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
