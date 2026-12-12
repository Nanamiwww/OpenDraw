// Application controller: document lifecycle, files, clipboard, styles.

import { Doc, History, docBounds, FORMAT, MAX_RECORDS, MAX_RECORD_NAME, MAX_KEY, MAX_VALUE, MAX_FIELDS, CHECK_KINDS, mergeRecordData, recordName, fieldValue } from './model.js';
import { Editor, BOND_TOOLS } from './editor.js';
import { UI } from './ui.js';
import { isSolvateField, recordSolvate, conflictingSolvateRecord } from './solvate.js';
import { isPtGeometryField, isGeometryCentre, ptGeometryAt } from './pt-geometry.js';
import { isDeclarationField, declaredScopes, declarationSignature, declarationExportReason } from './record-declarations.js';
import { backend, checkDocumentSize, readBrowserFile } from './backend.js';
import * as RDK from './rdkit.js';
import { presetById, makeStyle, matchPreset, PRESETS } from './styles.js';
import { parseChemText, addMolToDoc, smilesToMol, identifiers, buildGraph, separateFragments } from './io.js';
import { parseMolfile, writeMolfile } from './molfile.js';
import { exportScope, makeSvg, makePng, makeEmf, makeMol, makeSdf, makeCdxml, makeSmiles, makeSmilesFile, sdfEntries, staleInExport, molStyleLosses, styleLossText, openStereoGroupChecks } from './exporter.js';
import { identityFields, makeSrc, trackRecords, dropStale, trackedProp, exportRecord, userSrc, backfillSmiles } from './identity.js';
import { analyze, atomKind, summarize, formulaText } from './chem.js';
import { ABBR_COORDS } from './abbrcoords.js';
import { buildScene, layoutText } from './render.js';
import { placementBatch, updatePlacedName } from './name-layout.js';
import { atomsBox, textBox, arrowBox, unionOf, packBlocks, findFreeSpot } from './arrange.js';
import { v, debounce, median, deepClone, inBox, fmt } from './util.js';
import { recoveryStore, newSessionId, recoveryTime } from './recovery.js';
import { Namer, namingGroups, namingTargets } from './namer.js';
import { nameStale, nameRuleCheckPending, nameSolvateDeclaration } from './identity.js';
import { cleanDocument } from './cleanup.js';
import { DocumentTabs } from './tabs.js';

const SETTINGS_KEY = 'ss.settings';
const AUTOSAVE_KEY = 'ss.autosave'; // single copy kept by 1.0.5 and earlier (moved into the recovery list)
// unsaved drawings: a new copy every 10 minutes of editing; at most 20 copies,
// 6 per drawing, 30 days. A copy still being updated by another window of the
// program (marked at least every minute) is not offered as left over.
const RECOVERY_STEP = 10 * 60 * 1000;
const RECOVERY_KEEP = 20, RECOVERY_PER_DOC = 6, RECOVERY_DAYS = 30;
const RECOVERY_BEAT = 60 * 1000, RECOVERY_LIVE = 150 * 1000;

const APP_NAME = 'OpenDraw';
const fmt2 = (x) => fmt(x, 2);

function loadSettings() {
  try { return { exportDpi: 600, clipDpi: 600, exportBg: 'transparent', defaultStyle: 'acs1996', recent: [], ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; }
  catch { return { exportDpi: 600, clipDpi: 600, exportBg: 'transparent', defaultStyle: 'acs1996', recent: [] }; }
}

// a refusal reason in one short sentence: what is in full-width brackets
// goes to 详情 ('暂不支持此类杂环（饱和的 7 元环，杂原子 N）' → '暂不支持此类杂环')
const shortReason = (s) => {
  const t = String(s || '').replace(/（[^（）]*(?:（[^（）]*）[^（）]*)*）/g, '').replace(/，，/g, '，').trim();
  return t && t !== s ? t : s;
};
// the selection as a string, to tell whether it is still the same one
const selectionKey = (ed) => ['atoms', 'bonds', 'texts', 'arrows'].map((k) => [...ed.sel[k]].sort((a, b) => a - b).join(',')).join('|');
// wedge and hashed-wedge bonds of a document (the one-time R/S hint)
const wedgeCount = (doc) => { let n = 0; for (const b of doc.bonds.values()) if (b.stereo === 'wedge' || b.stereo === 'hashw') n++; return n; };

export class App {
  constructor() {
    this.settings = loadSettings();
    this.docEpoch = 0; // (a new or opened document: +1; undo and redo keep it)
    this.doc = this.freshDoc();
    this._wedges = { epoch: this.docEpoch, n: 0 }; // (see stereoHintOnce)
    this.history = new History(this);
    this.filePath = '';
    this.fileName = '未命名';
    this.dirty = false;
    this.stereoLabels = null;
    this.idCache = null;
    this.namer = new Namer(); // structure → name, in a worker
    this.refreshInfo = debounce(() => this.ui?.refreshInfo(), 120);
    this.autosave = debounce(() => this.writeAutosave(), 1500);
    this.recSession = newSessionId(); // recovery copies of the drawing being edited
    this.recInstance = newSessionId(); // this window
    this.recCur = null; // the copy being updated
    this.recQueue = Promise.resolve();
    this.recFailed = false;
    this.embed = null; // editing an object of Word / PowerPoint (see startEmbedded)
    // every committed edit, undo and redo counts; a save or write-back clears
    // the unsaved state only if no edit came in while it ran
    this.editSeq = 0;
    this.embedOp = Promise.resolve(); // write-backs run one after another
    this.fileReadRequest = 0; // later navigation supersedes pending reads
    this.fileSaveRequest = 0; // older receipts cannot rename a newer save
    this.fileSaveQueue = Promise.resolve(); // payloads are captured before queuing
    this.fileOpenQueue = Promise.resolve();
    this.tabs = new DocumentTabs(this);
  }

  freshDoc() {
    const d = new Doc();
    const p = presetById(this.settings.defaultStyle) || presetById('acs1996');
    d.style = makeStyle(p); d.style.id = p.id; d.style.name = p.name;
    if (this.settings.atomColors) d.settings.atomColors = true;
    return d;
  }

  saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* ignore */ } }

  async init() {
    this.editor = new Editor(this, document.getElementById('canvasWrap'));
    this.ui = new UI(this);
    this.ui.build();
    this.tabs.render();
    this.editor.onSelectionChange = () => { this.ui.onSelection(); this.refreshInfo(); };
    this.editor.onViewChange = () => this.ui.onView();
    this.editor.onHoverChange = () => this.ui.onHover();
    this.editor.setTool({ kind: 'bond', variant: 'single' });
    requestAnimationFrame(() => {
      this.editor.zoom = this.editor.comfortableZoom();
      this.editor.centerOn({ x: 0, y: 0 });
      this.editor.render();
      this.ui.refresh();
      // the keyboard starts on the canvas (drawing is the main task)
      if (document.activeElement === document.body) this.editor.svg.focus({ preventScroll: true });
    });
    this.bindKeys();
    this.bindDrop();
    this.updateTitle();
    setInterval(() => this.recoveryBeat(), 20 * 1000);

    // (also after RDKit had to be loaded again: see rdkit.js)
    RDK.onRDKitReady(() => {
      this.backfillIdentity();
      this.computeStereo();
      // Some old-name rule checks require RDKit. A file opened before it
      // was ready must show its updated status without a canvas gesture.
      this.editor.requestRender();
      this.refreshInfo();
      this.ui.refresh();
    });
    const engineLoaded = RDK.loadRDKit('lib/').then(() => {
      this.ui.toastRdkit?.();
    }).catch(() => this.ui.toast('化学引擎 RDKit 未能加载：规范 SMILES、InChI、整理结构等功能不可用', 'err'));
    const desktop = await backend.ready();
    this.ui.setDesktop(desktop);
    if (desktop) {
      backend.on('app:beforeclose', () => this.requestClose());
      backend.onFileDrop((paths, x, y) => this.openPaths(paths, this.dropPoint(x, y)));
      const emb = await backend.embedState();
      if (emb?.Active) this.startEmbedded(emb);
      else {
        const f = await backend.startupFile();
        if (f && f.Text) {
          // SMILES and some MOL/SDF records require RDKit. Native documents
          // can open immediately, including when the engine fails to load.
          if (!/\.(chemdoc|json)$/i.test(f.Name)) await engineLoaded;
          // A dialog or a pending tab close may have started while the file
          // or WASM was loading. Resume after it finishes, keeping later edits.
          await new Promise(resolve => {
            const open = () => {
              if (this.resumeStartupOpen !== open || !this.tabs.available()) return;
              this.resumeStartupOpen = null;
              resolve(this.loadFileData(f));
            };
            this.resumeStartupOpen = open;
            open();
          });
        }
      }
    }
    if (!this.embed) this.offerRecovery(); // not while editing an object of Word / PowerPoint
    if (!this.embed && backend.desktop) setTimeout(() => this.ui.offerStartupSettings(), 1200);
    // an earlier Word / PPT diagnosis that did not finish was cleaned up: say so
    if (!this.embed && backend.desktop) {
      setTimeout(async () => {
        const st = await backend.officeDiagState();
        if (st?.Running) this.ui.watchDiag(st.RunID);
        else if (st?.Notice) this.ui.toast(st.Notice, 'info', st.Dir ? { label: '查看', run: () => this.ui.showOfficeDiag() } : null, 15000);
      }, 2500);
    }
  }

  // ------------------------------------------------------------ document state
  replaceDoc(doc, fromHistory = false) {
    if (!fromHistory) { this.editor?.finishEditing(false); this.editor?.cancelDrag(); }
    // identity fields of records read from files (or older documents) are
    // tied to the structures as they are now (their SMILES follow in the
    // background, also once RDKit has loaded)
    if (!fromHistory) { trackRecords(doc); this.docEpoch = (this.docEpoch || 0) + 1; } // (undo and redo keep the epoch)
    this.doc = doc;
    if (!fromHistory) this._wedges = { epoch: this.docEpoch, n: wedgeCount(doc) }; // (see stereoHintOnce)
    if (!fromHistory) { this.backfillIdentity(); this.computeStereo(); }
    this.editor.clearSelection(false);
    this.editor.hover = null;
    this.editor.requestRender();
    this.ui.refresh();
    if (!fromHistory) { this.history.clear(); this.noteRecordMix(false); this.newRecoverySession(); }
    // (the naming results of the document before: their notices go, and so
    // does what 上次命名结果 would show)
    if (!fromHistory) { this.lastNaming = null; this.dropNamingNotices(); }
  }

  // fill in the SMILES of tracked records of the open document, a little at a time
  backfillIdentity() {
    const doc = this.doc;
    if (doc) backfillSmiles(doc, () => this.doc === doc);
  }

  // kind: 'edit' (a committed change), 'undo' or 'redo'
  onDocChanged(kind) {
    this.editSeq++;
    this.tabs.active.recoveryClosed = false;
    this.dirty = this.history.savedMark !== this.history.position();
    this.updateTitle();
    this.stereoLabels = null;
    this.refreshInfo();
    if (this.dirty) this.autosave();
    else { this.autosave.cancel?.(); this.dropSessionRecovery(); }
    if (this.embedLive()) this.embedSyncSoon();
    this.ui.onDocChanged();
    this.noteRecordMix(kind === 'edit');
    this.stereoHintOnce(kind === 'edit');
  }

  // The first wedge ever drawn: one light note that R/S and E/Z can be shown
  // (they are off by default; this never comes back)
  // (only an edit that adds one, with the wedge tool: not undo, an opened
  // file, or an unrelated edit of a drawing that has wedges already)
  stereoHintOnce(edit) {
    if (this.settings.seenStereoHint) return;
    const n = wedgeCount(this.doc);
    const before = this._wedges?.epoch === this.docEpoch ? this._wedges.n : null;
    this._wedges = { epoch: this.docEpoch, n };
    const t = this.editor.tool;
    if (!edit || before == null || n <= before || this.doc.settings.showStereo || t.kind !== 'bond' || !['wedge', 'hashw'].includes(t.variant)) return;
    this.settings.seenStereoHint = true;
    this.saveSettings();
    this.ui.toast('可在“视图 → 显示 R/S、E/Z 标记”中查看构型', 'info', { label: '显示标记', run: () => { if (!this.doc.settings.showStereo) this.ui.toggleSetting('showStereo'); } }, 10000, { dismiss: '知道了' });
  }

  // Tell when an edit joins atoms of different molecule records into one
  // structure: it is exported with the main record's name and fields only.
  noteRecordMix(announce) {
    const doc = this.doc;
    const mixed = doc.mixedRecords();
    const key = (m) => [m.main, ...m.others].sort((a, b) => a - b).join('+');
    const prev = this._mixKeys || new Set();
    this._mixKeys = new Set(mixed.map(key));
    if (!announce) return;
    const m = mixed.find((x) => !prev.has(key(x)));
    if (!m) return;
    const nm = (r) => `「${doc.records.get(r).name || '未命名记录'}」`;
    const lost = m.others.reduce((s, r) => s + doc.records.get(r).props.length, 0);
    // the button acts only while that structure still joins those records
    const act = () => {
      const still = this.doc === doc ? doc.mixedRecords(m.atoms.filter((id) => doc.atoms.has(id))) : [];
      if (!still.length) { this.ui.toast('该结构已无记录冲突', 'info'); return; }
      this.resolveMixed(still[0].atoms);
    };
    this.ui.toast(`连到了另一条记录：导出时只写${nm(m.main)}${lost ? `，${m.others.map(nm).join('、')}的 ${lost} 个字段将不导出` : ''}`, 'info', { label: '合并记录…', run: act }, 15000);
  }

  // select a structure that joins several records and merge them
  resolveMixed(atoms) {
    const ed = this.editor, doc = this.doc;
    const ids = atoms.filter((id) => doc.atoms.has(id));
    if (!ids.length) return;
    if (ed.tool.kind !== 'select') ed.setTool(this.selectTool());
    ed.clearSelection(false);
    ids.forEach((id) => ed.sel.atoms.add(id));
    for (const b of doc.bondsWithin(new Set(ids))) ed.sel.bonds.add(b.id);
    ed.selectionChanged();
    this.mergeRecords();
  }

  setDirty(d) {
    this.history.savedMark = d ? null : this.history.position();
    this.dirty = d;
    this.updateTitle();
  }

  updateTitle() {
    if (this.embed?.orphaned) this.ui?.renderEmbedBar();
    backend.setTitle(`${this.fileName}${this.dirty ? ' *' : ''} — ${APP_NAME}`);
    this.ui?.setDocName(this.fileName, this.dirty);
    backend.setDirty(this.tabs ? this.tabs.dirty() : this.dirty);
    this.tabs?.render();
  }

  // ------------------------------------------------------------ autosave / recovery
  // While the drawing has unsaved changes a copy is written shortly after each
  // edit; every 10 minutes of editing starts a new copy, so earlier states stay
  // too. Saving removes the drawing's copies; choosing “不保存” keeps them,
  // marked, in 文件 → 恢复未保存的绘图.
  // copies are written one after another; resolves to fn's result (undefined
  // after a failure, which is reported once until a write succeeds again)
  recTask(fn) {
    const run = this.recQueue.then(fn);
    this.recQueue = run.then(() => {}, (e) => {
      if (this.recFailed) return;
      this.recFailed = true;
      this.ui?.toast(`自动备份失败：${e?.message || e}`, 'err', null, 8000);
    });
    return run.catch(() => undefined);
  }

  newRecoverySession() { this.recSession = newSessionId(); this.recCur = null; }

  // a copy that another window of the program is still updating
  recoveryLive(m) {
    return m.inst && m.inst !== this.recInstance && m.state === 'open' && Date.now() - Math.max(m.t, m.beat || 0) < RECOVERY_LIVE;
  }

  // Store a recovery copy without evicting unrelated drawings.
  async putCopy(meta, json) {
    checkDocumentSize(json);
    // Never evict other unsaved drawings to retry a failed write. Normal
    // retention limits apply only after a successful recovery snapshot.
    await recoveryStore.put(meta, json);
  }

  writeAutosave(owner = this.tabs.active) {
    const doc = owner.doc, session = owner.recSession, name = owner.fileName;
    if (!owner.dirty || owner.recoveryClosed) return Promise.resolve();
    const json = JSON.stringify(doc.toJSON()), counts = { atoms: doc.atoms.size, texts: doc.texts.size, arrows: doc.arrows.size };
    return this.recTask(async () => {
      const now = Date.now();
      let meta = owner.recCur;
      const fresh = !meta || meta.session !== session || now - meta.t0 > RECOVERY_STEP;
      if (fresh) meta = { id: `${session}_${now.toString(36)}`, session, t0: now };
      meta = { ...meta, t: now, beat: now, inst: this.recInstance, name, ...counts, size: json.length, state: 'open' };
      await this.putCopy(meta, json);
      if (owner.doc === doc && owner.recSession === session) owner.recCur = meta;
      this.recFailed = false;
      if (fresh) await this.pruneRecovery();
    });
  }

  // while a drawing stays unsaved, its copy is marked as being in use now and
  // then, so another window does not offer it as left over from a crash
  recoveryBeat() {
    for (const owner of this.tabs.items) {
      const meta = owner.recCur;
      if (!meta || !owner.dirty || owner.recoveryClosed || meta.session !== owner.recSession || Date.now() - (meta.beat || 0) < RECOVERY_BEAT) continue;
      this.recTask(async () => {
        if (owner.recCur !== meta || !this.tabs.owns(owner) || owner.recoveryClosed) return;
        const m = { ...meta, beat: Date.now() };
        await recoveryStore.put(m).catch(() => {});
        if (owner.recCur === meta) owner.recCur = m;
      });
    }
  }

  // drop copies past the limits (never the one being written, nor another
  // window's); returns the rest
  async pruneRecovery() {
    const keep = [], per = new Map(), now = Date.now();
    for (const m of await recoveryStore.list()) {
      const n = per.get(m.session) || 0;
      const protect = m.unindexed || this.tabs.items.some((t) => t.recCur?.id === m.id) || this.recoveryLive(m);
      if (!protect && (now - m.t > RECOVERY_DAYS * 864e5 || keep.length >= RECOVERY_KEEP || n >= RECOVERY_PER_DOC)) {
        await recoveryStore.remove(m.id).catch(() => {});
        continue;
      }
      keep.push(m);
      per.set(m.session, n + 1);
    }
    return keep;
  }

  recoveryList() { return this.recTask(() => this.pruneRecovery()).then((l) => l || []); }

  recoveryDoc(id) { return recoveryStore.get(id); }

  // the drawing being edited keeps its copy: only other copies can be deleted
  deleteRecovery(id) {
    return this.recTask(async () => {
      if (this.tabs.items.some((t) => t.recCur?.id === id)) return;
      await recoveryStore.remove(id);
    });
  }

  // the drawing's copies: state 'discarded' when the user chose not to save it
  markRecovery(state, session = this.recSession) {
    return this.recTask(async () => {
      for (const m of await recoveryStore.list()) if (m.session === session && m.state !== state) await recoveryStore.put({ ...m, state });
    });
  }

  // after saving: the file holds everything the copies had
  dropSessionRecovery(owner = this.tabs.active) {
    const session = owner.recSession;
    owner.recCur = null;
    return this.recTask(async () => {
      for (const m of await recoveryStore.list()) if (m.session === session) await recoveryStore.remove(m.id);
      // A write already in the queue may have installed its metadata before
      // this removal. Later writes in the same session must start a new copy.
      if (owner.recSession === session) owner.recCur = null;
    });
  }

  // not saving: flush the latest state into the copies, which stay listed
  async keepDiscarded() {
    const owner = this.tabs.active, session = owner.recSession;
    this.autosave.cancel?.();
    await this.writeAutosave();
    await this.markRecovery('discarded', session);
    owner.recoveryClosed = true;
  }

  // 1.0.5 and earlier kept one copy in local storage; moved into the list
  // (left in place, without complaint, if it cannot be stored)
  async migrateAutosave() {
    let a = null;
    try { a = JSON.parse(localStorage.getItem(AUTOSAVE_KEY) || 'null'); } catch { /* ignore */ }
    if (!a) return;
    const d = a.doc;
    if (!a.saved && d && (d.atoms?.length || d.texts?.length || d.arrows?.length)) {
      const t = Number.isFinite(a.t) ? a.t : Date.now();
      const json = JSON.stringify(d);
      try {
        await recoveryStore.put({ id: `legacy_${t.toString(36)}`, session: 'legacy', t0: t, t, name: String(a.name || '未命名').slice(0, 200), atoms: d.atoms?.length || 0, texts: d.texts?.length || 0, arrows: d.arrows?.length || 0, size: json.length, state: 'open' }, json);
      } catch { return; }
    }
    try { localStorage.removeItem(AUTOSAVE_KEY); } catch { /* ignore */ }
  }

  // at startup: copies left by a run that ended without saving or an answer
  // (crash, power cut) are announced once; all copies stay in the File menu.
  // A copy that was still being updated moments ago may belong to another
  // window – or to a run that has just crashed: look again once it would have
  // been updated, and announce it if it was not.
  async offerRecovery() {
    try {
      await this.recTask(() => this.migrateAutosave());
      const list = await this.recoveryList();
      const cand = list.filter((m) => !this.tabs.items.some((t) => t.recSession === m.session) && m.state === 'open' && !m.prompted);
      const left = cand.filter((m) => !this.recoveryLive(m));
      const maybe = cand.filter((m) => this.recoveryLive(m));
      if (left.length) await this.announceRecovery(left);
      if (maybe.length) setTimeout(() => this.recheckRecovery(maybe), RECOVERY_LIVE + 10 * 1000);
    } catch { /* ignore */ }
  }

  async recheckRecovery(seen) {
    try {
      const list = await this.recoveryList();
      const left = list.filter((m) => m.state === 'open' && !m.prompted && seen.some((x) => x.id === m.id && (x.beat || x.t) === (m.beat || m.t)));
      if (left.length) await this.announceRecovery(left);
    } catch { /* ignore */ }
  }

  async announceRecovery(list) {
    const when = recoveryTime(list[0].t);
    this.ui.toast(list.length > 1 ? `发现 ${list.length} 份未保存的绘图（最近 ${when}）` : `发现未保存的绘图（${when}）`, 'info', { label: '查看…', run: () => this.ui.showRecovery() }, 15000);
    await this.recTask(async () => { for (const m of list) await recoveryStore.put({ ...m, prompted: true }).catch(() => {}); });
  }

  async restoreRecovery(meta) {
    if (this.ui.editLocked) return false;
    const state = this.startDocumentRead();
    let doc;
    try { doc = Doc.fromJSON(JSON.parse(await recoveryStore.get(meta.id))); } catch (e) {
      // unreadable JSON: say so instead of quoting the parser
      this.ui.toast(e instanceof SyntaxError ? '备份已损坏，无法打开' : '无法打开备份：' + (e.message || e), 'err');
      return false;
    }
    if (!this.documentReadCurrent(state)) return false;
    if (!this.tabs.create({ doc, name: meta.name || '未命名（已恢复）' })) return false;
    this.filePath = '';
    this.fileName = meta.name && meta.name !== '未命名' ? meta.name : '未命名（已恢复）';
    this.setDirty(true);
    this.updateTitle();
    // the restored drawing is unsaved again: give it its own copy right away
    // (the one it came from may be gone, e.g. after saving the previous drawing)
    this.writeAutosave();
    await this.recTask(() => recoveryStore.put({ ...meta, state: 'restored', prompted: true }).catch(() => {}));
    this.ui.toast(meta.unindexed?'已恢复绘图，请另存为文档':`已恢复 ${recoveryTime(meta.t)} 的备份，请保存文档`, 'ok');
    return true;
  }

  // ------------------------------------------------------------ objects of Word / PowerPoint
  // Started by Word / PowerPoint (double-click on an object made with Ctrl+J):
  // the drawing goes back into the document on 更新文档 (Ctrl+S) and when the
  // window closes; 放弃修改 leaves the document as it was.
  embedLive() { return !!this.embed && !this.embed.orphaned; }

  startEmbedded(st) {
    const em = { hostApp: st.HostApp || '', hostDoc: st.HostDoc || '', session: st.Session || '', orphaned: false, broken: false, closing: false, ended: '' };
    this.embed = em;
    // up to which edit (editSeq) the object's working copy / the document has the drawing
    this.embedSyncedSeq = this.editSeq;
    this.embedWrittenSeq = this.editSeq;
    let doc = null;
    if (st.Doc) {
      try { doc = Doc.fromJSON(JSON.parse(st.Doc)); } catch { em.broken = true; }
    }
    this.replaceDoc(doc || this.freshDoc());
    this.filePath = '';
    this.fileName = this.embedName();
    this.setDirty(false);
    this.updateTitle();
    this.embedSyncSoon = debounce(() => this.embedSync(), 400);
    backend.on('embed:state', () => this.refreshEmbed());
    backend.on('embed:close', () => this.closeEmbedded(true));
    this.ui.setEmbedded(em);
    const view = () => {
      if (!this.doc.isEmpty()) { this.editor.fit(); return; }
      this.editor.zoom = this.editor.comfortableZoom();
      this.editor.centerOn({ x: 0, y: 0 });
      this.editor.render();
    };
    view();
    requestAnimationFrame(view); // again once the window has its size
    backend.embedReady(); // the window may appear now
  }

  // "文档1 中的结构式"
  embedName() {
    const em = this.embed;
    const d = (em.hostDoc || '').split(/[\\/]/).pop().trim();
    return `${d || em.hostApp || 'Office 文档'} 中的结构式`;
  }

  async refreshEmbed() {
    const em = this.embed;
    if (!em || em.orphaned || em.ended) return;
    const st = await backend.embedState();
    if (this.embed !== em || em.orphaned || em.ended || !st) return;
    // A state response for another object cannot reauthorize this drawing.
    // Keep the user's work as an ordinary unsaved document instead.
    if (!st.Session || st.Session !== em.session) {
      if (!em.orphaned && !em.ended) this.onOrphaned();
      return;
    }
    if (st.HostApp) em.hostApp = st.HostApp;
    if (st.HostDoc) em.hostDoc = st.HostDoc;
    if (st.Ended && !em.ended) { this.onEmbedEnded(st.Ended); return; }
    if (st.Orphaned && !em.orphaned) { this.onOrphaned(); return; }
    if (!em.orphaned) { this.fileName = this.embedName(); this.updateTitle(); }
    this.ui.setEmbedded(em);
  }

  // the drawing with its picture, as the object keeps it (an emptied drawing
  // sends no picture: the document then shows OpenDraw's placeholder)
  embedPayload() {
    const doc = this.doc;
    let emf = null;
    try { emf = doc.isEmpty() ? new Uint8Array(0) : makeEmf(doc, exportScope(this, false), { mono: !doc.settings.atomColors }); } catch { emf = null; }
    if (!emf) {
      if (!this.embedEmfWarned) { this.embedEmfWarned = true; this.ui.toast('预览生成失败，文档未更新', 'err', null, 8000); }
      return null;
    }
    this.embedEmfWarned = false;
    return { json: JSON.stringify(doc.toJSON()), emf };
  }

  // A pending legacy-rule check is not proof that an old name is valid.
  // All embedded writes share this wait and its document/session guards.
  async embeddedNamesReady(em, quiet = false) {
    const doc = this.doc;
    if (![...doc.texts.values()].some((t) => nameRuleCheckPending(t, doc))) return true;
    const version = doc.version, selection = selectionKey(this.editor), modal = this.ui.modal;
    let ready = false;
    try { await RDK.loadRDKit('lib/'); ready = RDK.rdkitReady(); } catch { /* report below */ }
    if (this.ui.modal !== modal || this.embed !== em || em.closing || em.orphaned || em.ended || this.doc !== doc || doc.version !== version || selectionKey(this.editor) !== selection || this.ui.editLocked) return false;
    if (!ready && !quiet) this.ui.toast('化学引擎未就绪，无法核对旧名称。文档未更新', 'err');
    return ready;
  }

  // A boolean returned through an await cannot approve the caller's later
  // drawing. Keep the exact state and permitted old names as a receipt, then
  // check it synchronously beside every payload/send (including queued close).
  embeddedWriteState(em) {
    return Object.freeze({ doc: this.doc, version: this.doc.version, seq: this.editSeq,
      selection: selectionKey(this.editor), embed: em, hostApp: em.hostApp,
      hostDoc: em.hostDoc, modal: this.ui.modal });
  }

  embeddedWriteCurrent(state, closing = false) {
    const em = state?.embed;
    return !!em && this.embed === em && !em.broken && !em.orphaned && !em.ended && !em.asking
      && !!em.closing === closing && !!this.ui.editLocked === closing
      && this.doc === state.doc && this.doc.version === state.version && this.editSeq === state.seq
      && selectionKey(this.editor) === state.selection && this.ui.modal === state.modal
      && !this.ui.modal && em.hostApp === state.hostApp && em.hostDoc === state.hostDoc;
  }

  embeddedOldNameSet(doc) {
    const names = [];
    for (const t of doc.texts.values()) {
      const reason = t.gen && nameStale(doc, t);
      if (reason) names.push(JSON.stringify([t.id, reason, t.text, t.gen]));
    }
    return names.sort().join('\n');
  }

  embeddedWriteApproval(state, names = '') {
    return this.embeddedWriteCurrent(state) ? Object.freeze({ state, names }) : null;
  }

  embeddedWriteApproved(approval, closing = false) {
    if (!approval || !this.embeddedWriteCurrent(approval.state, closing)) return false;
    const doc = approval.state.doc;
    if ([...doc.texts.values()].some((t) => nameRuleCheckPending(t, doc))) return false;
    // IDs alone are insufficient: text, rule provenance and stale reason
    // must still be exactly the set the user expressly allowed.
    return this.embeddedOldNameSet(doc) === approval.names;
  }

  async confirmEmbeddedNames(em, closing = false) {
    if (em.asking || this.ui.modal) return false;
    const state = this.embeddedWriteState(em), doc = state.doc;
    if (!(await this.embeddedNamesReady(em))) return false;
    if (!this.embeddedWriteCurrent(state)) return false;
    const stale = [...doc.texts.values()].filter((t) => t.gen && nameStale(doc, t));
    if (!stale.length) return this.embeddedWriteApproval(state);
    const names = this.embeddedOldNameSet(doc);
    em.asking = true;
    let r;
    try {
      const states = stale.map((t) => nameStale(doc, t));
      r = await (closing ? this.ui.askStaleOnClose(stale.length, this.embedDocLabel(), states) : this.ui.askStaleOnUpdate(stale.length, this.embedDocLabel(), states));
    } finally { em.asking = false; }
    if (!this.embeddedWriteCurrent(state) || this.embeddedOldNameSet(doc) !== names) {
      if (r === 'close' || r === 'update' || r === 'regen') this.ui.toast('确认期间绘图或 Office 文档已变化，请核对后重试', 'info');
      return false;
    }
    if (r === 'regen') { this.regenerateNames(stale.map((t) => t.id)); return false; }
    return r === (closing ? 'close' : 'update') ? this.embeddedWriteApproval(state, names) : null;
  }

  // Keep the working copy current only after old names have been checked.
  // Automatic writes never silently accept an already expired name.
  async embedSync() {
    const em = this.embed;
    if (!this.embedLive() || em.broken || em.closing || em.asking || this.ui.modal || this.ui.editLocked) return;
    const state = this.embeddedWriteState(em);
    if (!(await this.embeddedNamesReady(em, true))) return;
    if (!this.embeddedWriteCurrent(state)) return;
    const stale = [...this.doc.texts.values()].filter((t) => t.gen && nameStale(this.doc, t));
    if (stale.length) {
      const key = stale.map((t) => `${t.id}:${t.text}:${nameStale(this.doc, t)}`).join('|');
      if (em.staleNotice !== key) {
        em.staleNotice = key;
        this.ui.toast('名称已过期，尚未自动写回；请重新生成或手动更新文档', 'info', { label: '重新生成', run: () => this.regenerateNames(stale.map((t) => t.id)) }, 0, { dismiss: '关闭' });
      }
      return;
    }
    em.staleNotice = '';
    const approval = this.embeddedWriteApproval(state);
    if (!this.embeddedWriteApproved(approval)) return;
    const seq = this.editSeq;
    const p = this.embedPayload();
    if (!p || !this.embeddedWriteApproved(approval)) return;
    try { await backend.embedSync(p.json, p.emf, em.session, seq); if (this.embed === em) this.embedSyncedSeq = Math.max(this.embedSyncedSeq, seq); } catch { /* reported when writing back */ }
  }

  // update and close write back one at a time, each with the drawing as it
  // is when its turn comes
  embedRun(fn) {
    const run = this.embedOp.then(fn);
    this.embedOp = run.catch(() => {});
    return run;
  }

  // the document has the drawing up to edit `seq`; edits made while it was
  // being written stay unsaved (and keep their backups)
  embedWritten(seq) {
    this.embedSyncedSeq = Math.max(this.embedSyncedSeq, seq);
    this.embedWrittenSeq = Math.max(this.embedWrittenSeq, seq);
    if (!this.ui.modal) this.commitInput();
    if (this.editSeq !== seq || this.editor.editing) return false;
    this.setDirty(false);
    this.dropSessionRecovery();
    return true;
  }

  // 更新文档 (Ctrl+S)
  async updateEmbedded() {
    const em = this.embed;
    if (!this.embedLive() || em.closing || em.asking || this.ui.editLocked) return false;
    if (em.broken) { this.ui.toast('原始数据读取失败，已保留原文档。可另存为独立文件', 'err', null, 8000); return false; }
    this.commitInput();
    return this.embedRun(async () => {
      if (this.embed !== em || em.closing || em.orphaned || this.ui.editLocked) return false;
      this.embedSyncSoon.cancel();
      const approval = await this.confirmEmbeddedNames(em);
      if (!this.embeddedWriteApproved(approval)) return false;
      const seq = this.editSeq;
      const p = this.embedPayload();
      if (!p || !this.embeddedWriteApproved(approval)) return false;
      try { await backend.embedUpdate(p.json, p.emf, em.session, seq); } catch (e) {
        this.ui.toast('写回失败：' + (e.message || e), 'err', null, 8000);
        return false;
      }
      if (this.embed !== em || this.doc !== approval.state.doc) return false;
      this.embedWritten(seq);
      this.ui.toast(`已更新到 ${this.embedDocLabel()}`, 'ok');
      // (the object keeps its names and their links; its picture shows them)
      const stale = [...this.doc.texts.values()].filter((t) => t.gen && nameStale(this.doc, t));
      const canRegen = stale.some((t) => nameStale(this.doc, t) !== 'gone');
      if (stale.length) this.ui.toast(`图中有 ${stale.length} 个过期的名称`, 'info', canRegen ? { label: '重新生成', run: () => this.regenerateNames(stale.map((t) => t.id)) } : null, 9000);
      return true;
    });
  }

  embedDocLabel() {
    const em = this.embed;
    const d = (em.hostDoc || '').split(/[\\/]/).pop().trim();
    return d ? `“${d}”` : em.hostApp || '文档';
  }

  // the label or field being typed goes into the drawing first
  commitInput() {
    this.editor.finishEditing(true);
    document.activeElement?.blur?.(); // a field of the side panel commits on blur
  }

  // save = closing the window (writes back); otherwise 放弃修改并关闭
  async closeEmbedded(save) {
    backend.ackClose();
    const em = this.embed;
    if (!em || em.closing) return;
    if (em.orphaned) { this.requestClose(); return; }
    this.commitInput();
    if (!save && this.dirty && !(await this.ui.confirmDropEmbed(this.embedDocLabel()))) return;
    const writing = save && !em.broken;
    const approval = writing ? await this.confirmEmbeddedNames(em, true) : null;
    if (writing && !this.embeddedWriteApproved(approval)) return;
    em.closing = true; // no new update starts; one already running finishes first
    this.ui.lockEditing(writing ? '正在更新文档…' : '正在关闭…'); // from here on the drawing stays as it is
    this.embedSyncSoon.cancel();
    // Locking commits a focused field or cancels a drag synchronously. That
    // must not enlarge the drawing covered by the just-returned receipt.
    if (writing && !this.embeddedWriteApproved(approval, true)) {
      em.closing = false;
      this.ui.unlockEditing();
      this.ui.toast('关闭过程中又有修改，窗口保持打开，请再关闭一次', 'info', null, 8000);
      return;
    }
    const changed = () => Object.assign(new Error('changed'), { changed: true });
    const approved = () => { if (writing && !this.embeddedWriteApproved(approval, true)) throw changed(); };
    await this.embedRun(async () => {
      try {
        // A queued close may only send the approved drawing. A late paste or
        // another edit cancels it; a newer drawing is never implicitly allowed.
        approved();
        if (writing && this.editSeq !== this.embedWrittenSeq) {
          const seq = this.editSeq;
          const p = this.embedPayload();
          if (!p) throw new Error('生成图片失败');
          approved();
          await backend.embedUpdate(p.json, p.emf, em.session, seq);
          approved();
          this.embedWritten(seq);
        }
        // the document has the drawing (or keeps its old one on purpose): the
        // backup copies are not needed, except of edits that did not get in
        if (this.dirty) await this.keepDiscarded(); else await this.dropSessionRecovery();
        await this.recQueue;
        // last look: the window only closes with exactly what the document got
        approved();
        if (writing && this.editSeq !== this.embedWrittenSeq) throw changed();
        await backend.embedClose(writing);
      } catch (e) {
        if (this.embed !== em || em.ended) return; // do not unlock a replacement session
        em.closing = false;
        this.ui.unlockEditing();
        if (e.changed) this.ui.toast('关闭过程中又有修改，窗口保持打开，请再关闭一次', 'info', null, 8000);
        else this.ui.toast('写回失败，窗口保持打开：' + (e.message || e), 'err', { label: '另存一份…', run: () => this.saveCopyAs() }, 15000);
      }
    });
  }

  // Word / PowerPoint closed the object while this window was open (closing
  // the document, say): the window goes away as soon as the backup copies
  // are sorted out. "saved" means the document has what the object had; an
  // edit made after the last sync is not in it, so its copies stay.
  async onEmbedEnded(how) {
    const em = this.embed;
    em.ended = how;
    em.closing = true;
    this.ui.lockEditing('文档已关闭，正在关闭窗口…');
    this.embedSyncSoon.cancel();
    try {
      if (how === 'saved' && this.embedSyncedSeq >= this.editSeq) { this.setDirty(false); await this.dropSessionRecovery(); }
      else if (this.dirty) await this.keepDiscarded();
      await this.recQueue;
    } finally { backend.embedDone(); }
  }

  // Word / PowerPoint went away without closing the object (it crashed, or
  // its document was closed in an unusual way): from now on this is an
  // ordinary unsaved drawing
  onOrphaned() {
    const em = this.embed;
    em.orphaned = true;
    em.orphanSession = this.recSession;
    this.embedSyncSoon.cancel();
    this.fileName = this.embedName();
    this.setDirty(!this.doc.isEmpty());
    this.updateTitle();
    this.ui.setEmbedded(em); // the bar under the top bar says so, with 另存为…
    this.writeAutosave();
  }

  // a copy of the drawing as a .chemdoc file, without leaving the object
  async saveCopyAs() {
    this.commitInput();
    const data = JSON.stringify(this.doc.toJSON());
    try {
      const saved = await this.queueFileSave({ title: '另存一份', defaultName: `${this.fileName}.chemdoc`, filters: this.fileFilters('save'), data });
      if (saved) { this.rememberRecent(saved); this.ui.toast(`已另存一份：${saved}`, 'ok'); }
      return !!saved;
    } catch (e) {
      this.ui.toast('保存失败：' + (e.message || e), 'err');
      return false;
    }
  }

  embedBlocked() {
    if (!this.embedLive()) return false;
    this.ui.toast(`正在编辑 ${this.embedDocLabel()} 中的结构式：请关闭此窗口后再新建或打开文件`, 'info', null, 5000);
    return true;
  }

  // ------------------------------------------------------------ file operations
  queueFileSave(payload) {
    // The backend also serializes commits by canonical target. This queue
    // preserves this window's issue order before Wails dispatches requests.
    const owner = this.tabs.active;
    const revisions = payload.documentSave ? (owner.fileRevisions ??= new Map()) : null;
    // The native dialog may select any previous path or an alias. Its most
    // recent observation must include receipts from earlier queued saves.
    const run = this.fileSaveQueue.then(() => backend.saveFile({ ...payload,
      expectedRevisions: revisions ? Array.from(revisions, ([Path, Revision]) => ({ Path, Revision })).reverse() : [],
      onDocumentSaved: revisions ? ({ Path, Revision }) => {
        revisions.delete(Path);
        revisions.set(Path, Revision);
      } : undefined,
      blockedPaths: this.tabs.items.filter((t) => t !== owner).flatMap((t) => [t.filePath, t.sourcePath]).filter(Boolean) }));
    this.fileSaveQueue = run.catch(() => {});
    return run;
  }

  documentState() {
    return { doc: this.doc, epoch: this.docEpoch, seq: this.editSeq, version: this.doc.version };
  }

  documentCurrent(state, edits = true) {
    return this.doc === state.doc && this.docEpoch === state.epoch
      && (!edits || (this.editSeq === state.seq && this.doc.version === state.version));
  }

  // An edit still being typed must count too: it has not touched the model
  // until this synchronous commit. Never commit input of a replacement doc.
  documentReadCurrent(state) {
    if (!this.documentCurrent(state, false) || state.request !== this.fileReadRequest || this.ui.editLocked || this.ui.modal) return false;
    this.commitInput();
    return this.documentCurrent(state) && !this.editor.drag && !this.history.pending;
  }

  startDocumentRead() {
    this.commitInput();
    return { ...this.documentState(), request: ++this.fileReadRequest };
  }

  outputState() { return { ...this.documentState(), selection: selectionKey(this.editor) }; }

  outputCurrent(state) {
    if (!this.documentCurrent(state, false) || this.ui.editLocked || this.ui.modal) return false;
    this.commitInput();
    return this.documentCurrent(state) && selectionKey(this.editor) === state.selection && !this.editor.drag && !this.history.pending;
  }

  async confirmDiscard() {
    this.commitInput();
    const state = this.documentState();
    if (!this.dirty || this.doc.isEmpty()) return true;
    const r = await this.ui.askSave(this.fileName);
    if (!this.documentCurrent(state, false)) return false;
    this.commitInput();
    if (!this.documentCurrent(state)) return false;
    if (r === 'cancel') return false;
    if (r === 'save') return !!(await this.save()) && this.documentCurrent(state) && !this.dirty;
    await this.keepDiscarded(); // still in 文件 → 恢复未保存的绘图
    return this.documentCurrent(state);
  }

  async newDoc() {
    if (!this.tabs.available() || this.embedBlocked()) return;
    this.tabs.create();
  }

  fileFilters(kind) {
    if (kind === 'open') return [
      { DisplayName: '所有支持的文件 (*.chemdoc;*.mol;*.sdf;*.sd;*.smi;*.smiles;*.txt)', Pattern: '*.chemdoc;*.mol;*.sdf;*.sd;*.smi;*.smiles;*.txt' },
      { DisplayName: 'OpenDraw 文档 (*.chemdoc)', Pattern: '*.chemdoc' },
      { DisplayName: 'MDL Molfile / SDF (*.mol;*.sdf)', Pattern: '*.mol;*.sdf;*.sd' },
      { DisplayName: 'SMILES (*.smi;*.smiles;*.txt)', Pattern: '*.smi;*.smiles;*.txt' },
    ];
    return [{ DisplayName: 'OpenDraw 文档 (*.chemdoc)', Pattern: '*.chemdoc' }];
  }

  async open() {
    if (!this.tabs.available() || this.embedBlocked()) return;
    this.commitInput();
    try {
      const files = await backend.openFiles(this.fileFilters('open'));
      if (!files?.length || this.ui.editLocked || this.tabs.busy || this.embedLive()) return;
      return this.openFileBatch(files);
    } catch (e) { this.ui.toast('打开失败：' + (e.message || e), 'err'); }
  }

  openFileBatch(files) {
    const run = this.fileOpenQueue.then(async () => {
      for (const input of files) {
        // Read after issued saves complete, including a tab just closed while
        // its write was pending. Reopening must not read the old disk bytes.
        await this.fileSaveQueue;
        if (!this.tabs.available()) return;
        const path = typeof input === 'string' ? input : input.Path;
        let existing = this.tabs.find(path);
        if (!existing && path) {
          const match = await backend.matchOpenFile(path, this.tabs.items.map((t) => t.filePath || t.sourcePath).filter(Boolean));
          if (!this.tabs.available()) return;
          existing = this.tabs.find(match);
        }
        if (existing) { this.tabs.activate(existing); continue; }
        this.commitInput();
        if (this.tabs.items.length >= 32 && !this.tabs.reusableBlank()) { this.ui.toast('最多同时打开 32 个文件，其余文件尚未打开', 'info'); break; }
        try {
          const f = typeof input === 'string' ? await backend.readFile(input) : input;
          if (!this.tabs.available()) return;
          this.loadFileData(f);
        } catch (e) { this.ui.toast(`无法打开 ${String(path || input.Name).split(/[\\/]/).pop()}：${e.message || e}`, 'err'); }
      }
    });
    this.fileOpenQueue = run.catch(() => {});
    return run;
  }

  async openPaths(paths, at = null) {
    if (!paths?.length || this.ui.editLocked || this.tabs.busy) return;
    if (!this.embedLive()) return this.openFileBatch(paths);
    // An Office object remains one document; dropped structures are imported.
    const state = this.startDocumentRead();
    for (const p of paths) {
      try {
        const f = await backend.readFile(p);
        if (!this.documentReadCurrent(state)) { this.ui.toast('对象已更改，导入已取消', 'info'); return; }
        this.importFileData(f, at || this.editor.viewCenterDoc());
        Object.assign(state, this.documentState());
      } catch (e) { this.ui.toast('无法读取：' + (e.message || e), 'err'); }
    }
  }

  // drawing coordinates of a drop at window point (x, y), if it is on the canvas
  dropPoint(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const r = this.editor.svg.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    if (document.elementFromPoint(x, y)?.closest('.ins-float')) return null;
    return this.editor.toDoc(x - r.left, y - r.top);
  }

  loadFileData(f) {
    if (!f || !this.tabs.available()) return false;
    const existing = this.tabs.find(f.Path);
    if (existing) { this.tabs.activate(existing); return true; }
    const name = f.Name || '未命名';
    try {
      let doc, path = '';
      if (/\.chemdoc$|\.json$/i.test(name) || /^\s*\{/.test(f.Text)) {
        const o = JSON.parse(f.Text);
        if (!o || !(o.format === FORMAT || o.atoms)) throw new Error('不是 OpenDraw 文档');
        doc = Doc.fromJSON(o);
        if (/\.chemdoc$/i.test(name)) path = f.Path || '';
      } else {
        doc = this.freshDoc();
        if (!this.insertChemText(doc, f.Text, { x: 0, y: 0 }, { source: name })) throw new Error('文件中没有可识别的结构');
      }
      const tab = this.tabs.create({ doc, path, sourcePath: f.Path || '', name: name.replace(/\.[^.]+$/, '') }, true);
      if (!tab) return false;
      tab.fileRevisions = new Map(path && f.Revision ? [[path, f.Revision]] : []);
      this.rememberRecent(f.Path);
      return true;
    } catch (e) { this.ui.toast(`无法打开 ${name}：${e.message || e}`, 'err'); return false; }
  }

  async importFile() {
    if (this.ui.editLocked) return;
    const state = this.startDocumentRead();
    let f;
    try { f = await backend.openFile(this.fileFilters('open')); } catch (e) { this.ui.toast('导入失败：' + (e.message || e), 'err'); return; }
    if (!this.documentReadCurrent(state)) { this.ui.toast('文档已更改，导入已取消', 'info'); return; }
    if (f && f.Text) this.importFileData(f);
  }

  importFileData(f, prefer = null) {
    if (this.ui.editLocked) return; // the window is closing
    this.editor.finishEditing(true);
    let n = 0;
    let changed;
    try {
      changed = this.history.run(() => {
        if (/\.chemdoc$|\.json$/i.test(f.Name)) {
          const o = JSON.parse(f.Text);
          const res = this.pasteFragment(o, prefer || this.editor.viewCenterDoc());
          n = res ? res.atoms.length + res.texts.length : 0;
        } else n = this.insertChemText(this.doc, f.Text, prefer || this.placementPoint(), { source: f.Name });
      });
    } catch (e) { this.ui.toast('导入失败：' + (e.message || e), 'err'); return; }
    if (changed) { this.editor.requestRender(); this.ui.toast(`已导入 ${f.Name}`, 'ok'); }
    else if (!n) this.ui.toast('文件中没有可识别的结构', 'err');
  }

  // insert MOL/SDF/SMILES text; returns number of molecules. In the open
  // document the new structures go to free space near `prefer` and stay
  // selected; opts.name / opts.props describe a single looked-up molecule.
  insertChemText(doc, text, prefer, opts = {}) {
    const parsed = parseChemText(text);
    let mols = parsed.mols;
    if (parsed.kind === 'smiles') {
      // SMILES file lines: "SMILES name"
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
      mols = [];
      for (const l of lines) {
        // "SMILES |CXSMILES extension| name": the extension (enhanced stereo
        // groups among others) goes to RDKit with the SMILES, not into the name
        const [, base, cx = '', rest = ''] = l.match(/^(\S+)(?:\s+(\|[^|]*\|))?\s*(.*)$/) || [null, l];
        const smi = cx ? `${base} ${cx}` : base;
        if (!RDK.rdkitReady()) throw new Error('SMILES 导入需要 RDKit（仍在加载或加载失败）');
        const m = smilesToMol(smi);
        if (!m) throw new Error(RDK.tooLarge(base) ? `SMILES 结构过大：链或环系超过 ${RDK.RDKIT_DEPTH_LIMIT} 个原子，RDKit 无法处理（请改用 MOL/SDF 导入）` : `无法解析 SMILES：${smi}`);
        m.name = rest.trim();
        mols.push(m);
      }
    }
    if (!mols.length) return 0;
    if (mols.length === 1 && (opts.name || opts.props)) {
      mols[0].name = opts.name || mols[0].name;
      mols[0].props = [...(mols[0].props || []), ...(opts.props || [])];
    }
    const bl = doc.style.bondLength;
    const v0 = doc.version;
    const placed = mols.map((m) => addMolToDoc(doc, m, { bondLength: bl, center: { x: 0, y: 0 }, source: opts.source || '' }));
    // the names and numbers of a lookup, and identity fields read from a file,
    // belong to these structures as they are now
    for (const r of placed) {
      if (r.record == null) continue;
      const rec = doc.records.get(r.record);
      if (opts.identity && rec) rec.src = makeSrc(doc, r.atoms, { via: 'lookup', nameAuto: !!rec.name, fields: identityFields(rec.props), props: rec.props, recId: rec.id });
      else trackRecords(doc, [r.record]);
    }
    if (doc === this.doc && placed.some((r) => r.record != null)) this.backfillIdentity();
    const expanded = mols.reduce((n,m)=>n+(m.expandedSup || 0),0);
    if (expanded) this.ui?.toast(`${expanded} 个缩写无法核实，已保留原始结构`);
    const aliases = mols.reduce((n, m) => n + (m.ignoredAliases || 0), 0);
    if (aliases) this.ui?.toast(`已按连接表保留原子，忽略 ${aliases} 个显示别名`, 'info', null, 9000);
    // what could only be guessed or was left out is kept with each structure
    // (结构 → 导入检查); one notice for the whole import
    const noted = mols.filter((m) => (m.notes || []).some((k) => CHECK_KINDS.includes(k)));
    if (noted.length) {
      const kinds = new Set(noted.flatMap((m) => m.notes));
      const what = [];
      if (kinds.has('rdkit-kekule')) what.push('无法确定 N–H 位置');
      else if (kinds.has('nh-guess')) what.push('N–H 位置由程序推断');
      if (kinds.has('3d')) what.push('三维坐标已投影到平面');
      if (kinds.has('sgroups')) what.push('部分 S-group 信息未保留');
      if (kinds.has('stereo-groups')) what.push('已保留相对 / 不确定立体分组，无法确定单一绝对构型');
      const ids = placed.filter((r) => r.check != null).map((r) => r.check);
      const n = noted.length;
      this.ui?.toast(`读入时有 ${n} 个结构待核对：${what.join('；')}${ids.length < n ? '（导入检查已达上限，部分没有保存）' : ''}`,
        kinds.has('rdkit-kekule') ? 'err' : 'info', ids.length ? { label: '查看…', run: () => this.ui.showImportChecks(ids) } : null, 12000);
    }
    // records of an SD file left out, each with its reason
    const skipped = parsed.skipped || [];
    if (skipped.length) {
      const list = skipped.slice(0, 8).map((x) => `第 ${x.n} 条${x.name ? `「${x.name}」` : ''}：${x.reason}`).join('\n') + (skipped.length > 8 ? `\n……另有 ${skipped.length - 8} 条` : '');
      this.ui?.toast(`已跳过 ${skipped.length} 条记录，其余记录已导入`, 'err', null, 15000, { detail: list });
    }
    if (placed.some((r) => r.recordDropped)) this.ui?.toast(`超出 ${MAX_RECORDS} 条记录的上限：多出的结构已读入，但没有名称和字段`, 'err', null, 9000);
    const longNames = placed.filter(r => r.nameTruncated).length;
    if (longNames) this.ui?.toast(`${longNames} 条记录的名称超过 ${MAX_RECORD_NAME} 个字符，已截短`, 'info', null, 9000);
    if (placed.some(r => r.nameAdjusted)) this.ui?.toast('记录名称中的制表符已替换为空格，其他控制字符已移除', 'info', null, 9000);
    if (placed.some(r => r.fieldsTruncated)) this.ui?.toast(`已截短超长字段。字段名最多 ${MAX_KEY} 个字符，内容最多 ${MAX_VALUE} 个字符`, 'info', null, 9000);
    const over = placed.filter((r) => r.fieldsDropped);
    if (over.length) this.ui?.toast(`每条记录最多 ${MAX_FIELDS} 个字段：${over.length} 条超出，多出的 ${over.reduce((s, r) => s + r.fieldsDropped, 0)} 个没有读入`, 'err', null, 9000);
    // several molecules: a row (more than four: a grid), as drawn with labels
    const scene = buildScene(doc, { only: { atoms: new Set(placed.flatMap((r) => r.atoms)), bonds: new Set(placed.flatMap((r) => r.bonds)), texts: new Set(), arrows: new Set() } });
    const boxes = placed.map((r) => atomsBox(doc, scene, r.atoms) || { x1: 0, y1: 0, x2: 0, y2: 0 });
    const offs = packBlocks(boxes, bl * 1.5);
    placed.forEach((r, i) => {
      for (const id of r.atoms) { const a = doc.atoms.get(id); a.x += offs[i].dx; a.y += offs[i].dy; }
    });
    doc.touch();
    const ins = { atoms: placed.flatMap((r) => r.atoms), bonds: placed.flatMap((r) => r.bonds), texts: [], arrows: [] };
    if (doc === this.doc) this.placeInserted(ins, prefer, v0);
    else {
      const c = prefer || { x: 0, y: 0 };
      for (const id of ins.atoms) { const a = doc.atoms.get(id); a.x += c.x; a.y += c.y; }
      doc.touch();
    }
    return mols.length;
  }

  placementPoint() {
    const m = this.editor.mouseDoc;
    if (m) return m;
    return this.editor.viewCenterDoc();
  }

  // Move freshly inserted content to where it covers nothing (near `prefer`,
  // inside the view when it fits), then select it for moving on.
  // v0: document version before the insertion – when the drawn scene still
  // shows exactly that state it supplies the obstacles without a new layout
  placeInserted(ins, prefer = null, v0 = null) {
    const doc = this.doc, ed = this.editor;
    const newAtoms = new Set(ins.atoms);
    const newTexts = new Set(ins.texts || []), newArrows = new Set(ins.arrows || []);
    const sceneNew = buildScene(doc, { only: { atoms: newAtoms, bonds: new Set(ins.bonds || []), texts: newTexts, arrows: newArrows } });
    const scene = v0 != null && ed.scene && ed.scene.doc === doc && ed.scene.version === v0 ? ed.scene : buildScene(doc);
    const block = unionOf([
      ins.atoms.length ? atomsBox(doc, sceneNew, newAtoms) : null,
      ...[...newTexts].map((id) => textBox(doc, sceneNew, id)),
      ...[...newArrows].map((id) => arrowBox(doc, sceneNew, id)),
    ]);
    if (block) {
      const obstacles = [];
      const old = [...doc.atoms.keys()].filter((id) => !newAtoms.has(id));
      for (const f of doc.fragments(old)) obstacles.push(atomsBox(doc, scene, f));
      for (const id of doc.texts.keys()) if (!newTexts.has(id)) obstacles.push(textBox(doc, scene, id));
      for (const id of doc.arrows.keys()) if (!newArrows.has(id)) obstacles.push(arrowBox(doc, scene, id));
      const view = ed.viewRectDoc(16);
      if (!prefer || (view && !inBox(prefer, view))) prefer = ed.viewCenterDoc();
      const c = findFreeSpot(block, obstacles, prefer, view, doc.style.bondLength);
      const dx = c.x - (block.x1 + block.x2) / 2, dy = c.y - (block.y1 + block.y2) / 2;
      for (const id of newAtoms) { const a = doc.atoms.get(id); a.x += dx; a.y += dy; }
      for (const id of newTexts) { const t = doc.texts.get(id); t.x += dx; t.y += dy; }
      for (const id of newArrows) { const r = doc.arrows.get(id); r.x1 += dx; r.y1 += dy; r.x2 += dx; r.y2 += dy; }
      doc.touch();
      ed.revealBox({ x1: block.x1 + dx, y1: block.y1 + dy, x2: block.x2 + dx, y2: block.y2 + dy });
    }
    if (ed.tool.kind !== 'select') ed.setTool(this.selectTool());
    ed.clearSelection(false);
    ins.atoms.forEach((id) => ed.sel.atoms.add(id));
    (ins.bonds || []).forEach((id) => ed.sel.bonds.add(id));
    newTexts.forEach((id) => ed.sel.texts.add(id));
    newArrows.forEach((id) => ed.sel.arrows.add(id));
    ed.selectionChanged();
  }

  async save() {
    this.commitInput();
    if (this.embedLive()) return this.updateEmbedded();
    if (!this.filePath) return this.saveAs();
    return this.writeDoc(this.filePath);
  }

  async saveAs() {
    this.commitInput();
    if (this.embedLive()) return this.saveCopyAs();
    const owner = this.tabs.active;
    const copy = owner.saveConflictSession != null && owner.saveConflictSession === owner.recSession;
    const name = (this.fileName || '未命名') + (copy ? '-副本' : '') + '.chemdoc';
    return this.writeDoc('', name);
  }

  async writeDoc(path, defaultName) {
    this.commitInput();
    const data = JSON.stringify(this.doc.toJSON());
    const owner = this.tabs.active, session = owner.recSession;
    const state = this.documentState(), request = ++owner.fileSaveRequest;
    const savedMark = owner.history.pending ? null : owner.history.position();
    let pending;
    try {
      pending = this.queueFileSave({ documentSave: true, title: '保存', defaultName: defaultName || owner.fileName + '.chemdoc', filters: this.fileFilters('save'), data, path });
      owner.pendingFileSave = pending;
      const saved = await pending;
      if (!saved) return false;
      // A later request may still fail or be canceled. Only a newer
      // successful receipt can supersede this one for the same tab.
      if (this.tabs.owns(owner) && owner.recSession === session && request > (owner.lastAppliedSave || 0)) {
        owner.lastAppliedSave = request;
        owner.saveConflictSession = null;
        if (backend.desktop) {
          owner.filePath = saved;
          // After Save As, this tab owns the new file, not the old source.
          owner.sourcePath = saved;
        }
        owner.fileName = saved.split(/[\\/]/).pop().replace(/\.chemdoc$/i, '');
        if (this.tabs.active === owner && !this.ui.modal) this.commitInput();
        owner.history.savedMark = savedMark;
        const sameState = owner.doc === state.doc && owner.editSeq === state.seq && owner.doc.version === state.version;
        const revisited = savedMark !== null && owner.editSeq !== state.seq && owner.history.position() === savedMark && !owner.history.pending;
        if ((sameState || revisited) && !(this.tabs.active === owner && this.editor.editing)) {
          owner.dirty = false;
          this.dropSessionRecovery(owner);
        } else {
          owner.dirty = true;
          // An undo to the old saved mark can already have removed the copy.
          // The disk now holds the submitted state. Back up the owner's
          // current drawing even if a different tab is being edited.
          this.writeAutosave(owner);
        }
        this.updateTitle();
      }
      this.rememberRecent(saved);
      this.ui.toast(`已保存：${saved}`, 'ok');
      return true;
    } catch (e) {
      const message = String(e.message || e);
      const conflict = message.includes('磁盘上的文档已修改或删除') &&
        this.tabs.owns(owner) && owner.recSession === session && request > (owner.lastAppliedSave || 0);
      if (conflict) owner.saveConflictSession = session;
      this.ui.toast('保存失败：' + message, 'err', conflict ? { label: '另存为副本', run: () => {
        if (this.tabs.owns(owner) && owner.recSession === session && this.tabs.activate(owner)) this.saveAs();
      } } : null);
      return false;
    }
    finally { if (owner.pendingFileSave === pending) owner.pendingFileSave = null; }
  }

  rememberRecent(path) {
    if (!path) return;
    const list = (this.settings.recent || []).filter((p) => p !== path);
    list.unshift(path);
    this.settings.recent = list.slice(0, 8);
    this.saveSettings();
  }

  async openRecent(path) {
    if (!this.tabs.available() || this.embedBlocked()) return;
    return this.openFileBatch([path]);
  }

  async requestClose() {
    if (this.embedLive()) { this.closeEmbedded(true); return; }
    return this.tabs.closeWindow();
  }

  // Generated names in an output that no longer fit their structure (it was
  // changed after naming, or deleted): asked about before a picture or an
  // object goes out – the drawing itself keeps them as they are. Returns the
  // scope to use, or null (nothing goes out).
  async staleNamesCheck(only, what) {
    const doc = this.doc, ed = this.editor;
    if ([...only.texts].some((id) => nameRuleCheckPending(doc.texts.get(id), doc))) {
      const version = doc.version, selection = selectionKey(ed), modal = this.ui.modal;
      let ready = false;
      try { await RDK.loadRDKit('lib/'); ready = RDK.rdkitReady(); } catch { /* short output error below */ }
      if (this.ui.modal !== modal) return null; // never replace a newer dialog
      if (this.doc !== doc || doc.version !== version || selectionKey(ed) !== selection || this.ui.editLocked) {
        if (!this.ui.editLocked) this.ui.toast(`画布或选区已更改。请重新${what}`, 'info', null, 6000);
        return null;
      }
      if (!ready) { this.ui.toast(`化学引擎尚未就绪，无法核对旧名称。请稍后重新${what}`, 'err'); return null; }
    }
    const states = [...only.texts].map((id) => { const t = doc.texts.get(id); return [id, t?.gen ? nameStale(doc, t) : null]; }).filter(([, st]) => st);
    if (!states.length) return only;
    const stale = states.map(([id]) => id);
    // (what the output was to hold: the drawing and the selection, as when asked)
    const selKey = () => selectionKey(ed);
    const v0 = doc.version, s0 = selKey();
    const r = await this.ui.askStaleNames(stale.length, what, states.map(([, st]) => st));
    if (this.doc !== doc) return null;
    if (r && r !== 'regen' && (doc.version !== v0 || selKey() !== s0)) {
      this.ui.toast(`画布或选区已更改。请重新${what}`, 'info', null, 6000);
      return null;
    }
    if (r === 'keep') return only;
    if (r === 'omit') { const texts = new Set(only.texts); for (const id of stale) texts.delete(id); return { ...only, texts, omitted: [...(only.omitted || []), ...stale] }; }
    if (r === 'regen') this.regenerateNames(stale);
    return null;
  }

  // ------------------------------------------------------------ export
  // Marking an import warning checked does not restore its discarded AND/OR
  // relation. A structural output needs its own explicit, current approval.
  async confirmStereoOutput(only, state) {
    if (!this.outputCurrent(state)) return false;
    if (!openStereoGroupChecks(this.doc, only, { includeChecked: true })) return true;
    const body = document.createElement('p');
    body.textContent = '当前输出会把导入的相对 / 不确定构型分组当作绝对构型。是否继续？';
    const result = await this.ui.openModal('导出构型信息', body, [
      { label: '取消', value: false },
      { label: '继续', value: true, primary: true },
    ], { cancelValue: false });
    return result === true && this.outputCurrent(state);
  }

  async exportAs(fmt, opts = {}) {
    this.commitInput();
    const state = this.outputState();
    let only = exportScope(this, opts.selection !== false);
    if (!only.atoms.size && !only.texts.size && !only.arrows.size) { this.ui.toast(only.omitted?.length ? '请连同完整结构一起导出自动名称' : '画布是空的，没有可导出的内容', 'err'); return; }
    // (pictures and CDXML carry the texts; MOL, SDF and SMILES do not)
    if (['png', 'svg', 'emf', 'cdxml'].includes(fmt)) {
      only = await this.staleNamesCheck(only, '导出');
      if (!only || !this.outputCurrent(state)) return;
      if (!only.atoms.size && !only.texts.size && !only.arrows.size) { this.ui.toast('排除过期名称后，没有可导出的内容', 'info'); return; }
    }
    if (['mol', 'sdf', 'smi', 'cdxml'].includes(fmt) && (!(await this.confirmStereoOutput(only, state)) || !this.outputCurrent(state))) return;
    const base = this.fileName || 'structure';
    const mono = !this.doc.settings.atomColors;
    let data, ext, filter, detail = '', note = null;
    try {
      if (fmt === 'png') {
        const r = await makePng(this.doc, only, { dpi: opts.dpi || this.settings.exportDpi, background: opts.background === 'white' ? '#ffffff' : null, mono });
        data = r.png; ext = 'png'; filter = 'PNG 图片 (*.png)';
        detail = `${r.width} × ${r.height} 像素，${r.dpi} dpi，${fmt2(r.wCm)} × ${fmt2(r.hCm)} cm`;
        if (r.capped) note = `PNG 单边最多 12000 像素，已降到 ${r.dpi} dpi；要更清晰请导出 EMF 或 SVG`;
      } else if (fmt === 'svg') {
        data = makeSvg(this.doc, only, { background: opts.background === 'white' ? '#ffffff' : null, mono }); ext = 'svg'; filter = 'SVG 矢量图 (*.svg)';
      } else if (fmt === 'emf') {
        data = makeEmf(this.doc, only, { mono }); ext = 'emf'; filter = 'EMF 矢量图 (*.emf)';
      } else if (fmt === 'mol') {
        data = makeMol(this.doc, only, { version: opts.molVersion || 'auto' }); ext = 'mol'; filter = 'MDL Molfile (*.mol)';
      } else if (fmt === 'sdf') {
        const by = opts.sdfBy || 'record';
        data = makeSdf(this.doc, only, { by, version: opts.molVersion || 'auto' }); ext = 'sdf'; filter = 'SD 文件 (*.sdf)';
        detail = `${sdfEntries(this.doc, only, by).length} 条记录`;
      } else if (fmt === 'cdxml') {
        data = makeCdxml(this.doc, only); ext = 'cdxml'; filter = 'ChemDraw XML (*.cdxml)';
      } else if (fmt === 'smi') {
        data = makeSmilesFile(this.doc, only);
        if (data) data += '\n';
        ext = 'smi'; filter = 'SMILES (*.smi)';
      }
      if (fmt === 'svg' || fmt === 'emf') {
        const sc = buildScene(this.doc, { only, mono });
        if (sc.bbox) detail = `${fmt2((sc.bbox.x2 - sc.bbox.x1 + 4) / 72 * 2.54)} × ${fmt2((sc.bbox.y2 - sc.bbox.y1 + 4) / 72 * 2.54)} cm`;
      }
    } catch (e) { this.ui.toast('导出失败：' + (e.message || e), 'err'); return; }
    if (!data) { this.ui.toast('没有可导出的内容', 'err'); return; }
    if (!this.outputCurrent(state)) return;
    try {
      const saved = await this.queueFileSave({ title: '导出', defaultName: `${base}.${ext}`, filters: [{ DisplayName: filter, Pattern: `*.${ext}` }], data });
      if (saved) {
        this.ui.toast(`已导出：${saved}${detail ? `（${detail}）` : ''}`, 'ok', null, 5000);
        if (note) this.ui.toast(note, 'info', null, 9000);
        if ((fmt === 'mol' || fmt === 'sdf' || fmt === 'smi') && this.documentCurrent(state)) this.noteStaleExport(only, fmt);
      }
    } catch (e) { this.ui.toast('导出失败：' + (e.message || e), 'err'); }
  }

  // ------------------------------------------------------------ clipboard
  extractForCopy(only) {
    try { return this.doc.extract({ atoms: [...only.atoms], texts: [...only.texts], arrows: [...only.arrows] }); }
    catch (e) { this.ui.toast(e.message || '选区无法完整复制', 'err'); return null; }
  }

  async copy(cut = false) {
    this.commitInput();
    const ed = this.editor;
    const all = !ed.hasSelection();
    if (cut && this._cutting) return false; // (one cut at a time: Ctrl+X held down)
    let only = exportScope(this, true);
    if (!only.atoms.size && !only.texts.size && !only.arrows.size) {
      if (only.omitted?.length) this.ui.toast('请连同完整结构一起复制自动名称', 'info');
      return;
    }
    if (cut) this._cutting = true;
    try { return await this.copyNow(cut, all, only); } finally { if (cut) this._cutting = false; }
  }

  async copyNow(cut, all, only) {
    const ed = this.editor;
    const state = this.outputState();
    only = await this.staleNamesCheck(only, cut ? '剪切' : '复制');
    if (!only || !this.outputCurrent(state)) return false;
    if (!only.atoms.size && !only.texts.size && !only.arrows.size) { this.ui.toast('排除过期名称后，没有可复制的内容', 'info'); return false; }
    // what a cut deletes once the clipboard has it: this document, as it is
    // now, and exactly this selection (the picture and the clipboard take a
    // while; another document, a change or another selection meanwhile, and
    // nothing is deleted)
    const doc = this.doc, v0 = doc.version, s0 = selectionKey(ed), epoch = this.docEpoch;
    const frag = this.extractForCopy(only);
    if (!frag) return false;
    const fragJson = JSON.stringify(frag);
    const mono = !this.doc.settings.atomColors;
    let png = null, emf = null;
    try { emf = makeEmf(this.doc, only, { mono }); } catch { /* ignore */ }
    try { png = (await makePng(this.doc, only, { dpi: this.settings.clipDpi || 600, mono }))?.png; } catch { /* ignore */ }
    try {
      const receipt=await backend.copy({ png, emf, fragment: fragJson, allowLocal:!cut });
      if (receipt?.localOnly) {
        this.ui.toast('系统剪贴板不可用，已复制到当前页面。可在本页粘贴','info');
        return true;
      }
    } catch (e) {
      // nothing reached the clipboard: a cut must not delete anything
      this.ui.toast((cut ? '剪切失败，选中内容已保留：' : '复制到剪贴板失败：') + (e.message || e), 'err');
      return false;
    }
    // (the window closing, a drag or a text edit under way: nothing is deleted
    // under them either)
    if (cut && !all && (this.doc !== doc || this.docEpoch !== epoch || doc.version !== v0 || selectionKey(ed) !== s0 || this.ui.editLocked || this.history.pending || ed.drag || ed.editing)) {
      if (!this.ui.editLocked) this.ui.toast('已复制。文档或选区已更改，原内容已保留', 'info', null, 7000);
      return true;
    }
    this.ui.toast(cut && all ? '没有选中内容：已复制整个画布，没有删除' : cut ? '已剪切' : all ? '已复制整个画布（可直接粘贴到 Word / PPT）' : '已复制（可直接粘贴到 Word / PPT）', cut && all ? 'info' : 'ok');
    if (cut && !all) {
      // Cut exactly what was copied, including arrow-bound conditions.
      for (const id of only.texts) ed.sel.texts.add(id);
      for (const id of only.omitted || []) ed.sel.texts.delete(id);
      ed.deleteSelection();
    }
    return true;
  }

  // Ctrl+J: the selection (or the whole drawing) as an object Word /
  // PowerPoint paste and open here again with a double-click
  async copyOle() {
    this.commitInput();
    const state = this.outputState();
    let only = exportScope(this, true);
    if (!only.atoms.size && !only.texts.size && !only.arrows.size) { this.ui.toast(only.omitted?.length ? '请连同完整结构一起复制自动名称' : '画布是空的，没有可复制的内容', 'err'); return false; }
    if (!backend.desktop) {
      this.ui.toast('浏览器版不能复制为可编辑对象，可以用 Ctrl+C 复制图片', 'err', { label: '复制图片', run: () => this.copy(false) }, 8000);
      return false;
    }
    const st = await backend.oleStatus();
    if (!this.outputCurrent(state)) return false;
    if (!st?.Supported) { this.ui.toast('只有 Windows 版能复制为可编辑对象，可以用 Ctrl+C 复制图片', 'err'); return false; }
    let registered = false;
    if (!st.Registered || st.Missing || (!st.Current && !this.oleKeepOther)) {
      const r = await this.ui.askOleRegister(st);
      if (!this.outputCurrent(state)) return false;
      if (r === 'image') return this.copy(false);
      if (r === 'keep') this.oleKeepOther = true;
      else if (r === 'register') {
        try { await backend.oleRegister(); registered = true; } catch (e) { this.ui.oleError('启用', e); return false; }
        if (!this.outputCurrent(state)) return false;
      } else return false;
    }
    // (after the question above: 只复制图片 goes to copy(), which asks there)
    only = await this.staleNamesCheck(only, '复制');
    if (!only || !this.outputCurrent(state)) return false;
    if (!only.atoms.size && !only.texts.size && !only.arrows.size) { this.ui.toast('排除过期名称后，没有可复制的内容', 'info'); return false; }
    if (!(await this.confirmStereoOutput(only, state)) || !this.outputCurrent(state)) return false;
    const frag = this.extractForCopy(only);
    if (!frag) return false;
    const fragJson = JSON.stringify(frag);
    const objDoc = { ...frag, format: FORMAT, settings: { ...this.doc.settings } };
    let emf = null;
    try { emf = makeEmf(this.doc, only, { mono: !this.doc.settings.atomColors }); } catch { /* below */ }
    if (!emf) { this.ui.toast('生成图片失败，没有复制', 'err'); return false; }
    if (!this.outputCurrent(state)) return false;
    try { await backend.copyOle({ doc: JSON.stringify(objDoc), emf, fragment: fragJson }); } catch (e) {
      this.ui.toast('复制失败：' + (e.message || e), 'err');
      return false;
    }
    // copied; a double-click is promised only as far as a check found out
    // (the registry may name this program while Windows starts another one)
    if (registered) await this.ui.confirmOle({ copied: true });
    else await this.ui.oleCopied(st, { embedded: !!this.embed });
    return true;
  }

  async copyAs(kind) {
    this.commitInput();
    const state = this.outputState();
    const only = exportScope(this, true);
    if (!only.atoms.size) { this.ui.toast('没有结构可复制', 'err'); return; }
    if (['smiles', 'mol', 'inchi', 'inchikey'].includes(kind) && (!(await this.confirmStereoOutput(only, state)) || !this.outputCurrent(state))) return;
    let text = '';
    if (kind === 'smiles' || kind === 'mol') {
      try { text = kind === 'smiles' ? makeSmiles(this.doc, only) : makeMol(this.doc, only); }
      catch (e) { this.ui.toast(e.message, 'err'); return; }
    }
    else if (kind === 'inchi' || kind === 'inchikey') {
      const id = identifiers(this.doc, [...only.atoms]);
      text = kind === 'inchi' ? id?.inchi : id?.key;
      if (id?.reason || id?.inchiReason) { this.ui.toast(id.reason || id.inchiReason, 'info'); return; }
      if (id?.squarePlanar) { this.ui.toast('标准 InChI 无法保留该顺反配位几何', 'err'); return; }
      if (id?.coordination) { this.ui.toast('标准 InChI 会拆分金属配位键。请使用有向 SMILES 或 V3000。', 'err'); return; }
      if (id?.relativeStereo) { this.ui.toast('结构含相对或不确定构型，无法给出唯一的标准 InChI', 'err'); return; }
      if (!text) { this.ui.toast(id?.large ? `结构过大（链或环系超过 ${RDK.RDKIT_DEPTH_LIMIT} 个原子），无法生成 InChI` : '需要 RDKit 且结构中不能含未定义基团', 'err'); return; }
    } else if (kind === 'svg') {
      const o = await this.staleNamesCheck(only, '复制');
      if (!o || !this.outputCurrent(state)) return;
      text = makeSvg(this.doc, o, { mono: !this.doc.settings.atomColors });
    }
    try { await backend.copyText(text,{systemOnly:true}); }
    catch (err) { this.ui.toast('复制失败：' + (err?.message || err), 'err'); return; }
    this.ui.toast({ smiles: '已复制 SMILES', mol: '已复制 MOL', inchi: '已复制 InChI', inchikey: '已复制 InChIKey', svg: '已复制 SVG 代码' }[kind], 'ok');
    if (kind === 'mol' && this.documentCurrent(state)) {
      const lost = styleLossText(molStyleLosses(this.doc, only));
      if (lost) this.ui.toast(`MOL 没有对应的键型：${lost}已写成普通单键。要保留请另存 .chemdoc，或导出 CDXML`, 'info', null, 8000);
      this.noteStaleExport(only, 'mol');
    }
  }

  // an export left out the out-of-date names and numbers of some records: say so
  noteStaleExport(only, fmt = 'sdf') {
    const n = staleInExport(this.doc, only, fmt);
    const what = fmt === 'sdf' ? '过期的名称、编号' : '过期的名称';
    if (n) this.ui.toast(`${n > 1 ? `${n} 条记录` : '有一条记录'}的结构已修改：${what}没有写入。选中结构后，可在右侧按当前结构重新查询或移除。`, 'info', null, 9000);
  }

  // ------------------------------------------------------------ out-of-date identities
  // look the record's current structure up in PubChem: new CID and IUPAC name
  // (the name too, when it came from a lookup); the old identity fields go
  async requeryRecord(recId) {
    const doc = this.doc;
    const rec = doc.records.get(recId);
    if (!rec) return;
    const atoms = doc.recordAtoms(recId);
    if (declaredScopes(doc,atoms).length) { this.ui.toast(declarationExportReason, 'err'); return; }
    if (recordSolvate(rec) || conflictingSolvateRecord(doc, atoms)) {
      this.ui.toast('按 SMILES 查询不能保留记录的结晶溶剂关系。请使用结构菜单生成该记录的名称。', 'err');
      return;
    }
    if (!RDK.rdkitReady()) { this.ui.toast('按结构查询需要化学引擎 RDKit（仍在加载或加载失败）', 'err'); return; }
    const id = identifiers(doc, atoms, { lite: true });
    if (id?.squarePlanar) { this.ui.toast('当前查询无法保留该顺反配位几何', 'err'); return; }
    if (id?.relativeStereo) { this.ui.toast('结构含相对或不确定构型，无法按唯一立体异构体查询', 'err'); return; }
    if (!id?.rdkitOk || !id.smiles) { this.ui.toast(id?.large ? `结构过大（链或环系超过 ${RDK.RDKIT_DEPTH_LIMIT} 个原子），不能按结构查询` : '结构无法解析，无法按结构查询', 'err'); return; }
    const version = doc.version;
    let p = null, notFound = false;
    try {
      const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/smiles/property/IUPACName/JSON?smiles=${encodeURIComponent(id.smiles)}`;
      const o = JSON.parse(await backend.fetchText(url));
      p = o?.PropertyTable?.Properties?.[0] || null;
      notFound = !p || !Number.isSafeInteger(p.CID) || p.CID < 1;
      if (!notFound) p.IUPACName = fieldValue(recordName(p.IUPACName));
    } catch (e) {
      const m = String(e?.message || e);
      if (/404|NotFound|No CID/i.test(m)) notFound = true;
      else { this.ui.toast('查询失败：' + m + '。请检查网络。', 'err'); return; }
    }
    if (this.doc !== doc || doc.records.get(recId) !== rec || doc.version !== version || this.ui.editLocked || this.history.pending) { this.ui.toast('查询期间画布状态已变化，请重新查询', 'err'); return; }
    if (notFound) {
      // only for this record as it is now (ids are reused across documents)
      const drop = () => {
        if (this.doc === doc && doc.records.get(recId) === rec && doc.version === version) this.dropStaleRecords([recId]);
        else this.ui.toast('之后又有修改，请在右侧重新操作', 'info');
      };
      this.ui.toast('PubChem 未找到匹配结构。可移除过期的名称和编号。', 'info', { label: '移除过期信息', run: drop }, 9000);
      return;
    }
    this.recordEdit(() => {
      const src0 = rec.src;
      const auto = !!rec.src?.nameAuto || !rec.name;
      rec.props = rec.props.filter(([k, v]) => !trackedProp(src0, k, v) && k !== 'PUBCHEM_COMPOUND_CID' && k !== 'PUBCHEM_IUPAC_NAME');
      rec.props.push(['PUBCHEM_COMPOUND_CID', String(p.CID)]);
      if (p.IUPACName) rec.props.push(['PUBCHEM_IUPAC_NAME', p.IUPACName]);
      if (auto) rec.name = p.IUPACName || ''; // a name from the old lookup does not stay
      rec.src = makeSrc(doc, atoms, { via: 'lookup', nameAuto: auto && !!p.IUPACName, fields: ['PUBCHEM_COMPOUND_CID', ...(p.IUPACName ? ['PUBCHEM_IUPAC_NAME'] : [])], props: rec.props, recId });
    }, `已按当前结构更新：PubChem CID ${p.CID}${p.IUPACName ? `，${p.IUPACName}` : ''}`);
    // the query took the wedges as absolute configuration
    const aset = new Set(atoms);
    if (openStereoGroupChecks(doc, { atoms: aset, bonds: new Set(doc.bondsWithin(aset).map((b) => b.id)) }, { includeChecked: true })) {
      this.ui.toast('导入的结构含相对或不确定构型（AND / OR）。查询使用绝对构型，名称和 CID 可能仅对应一种立体异构体，请核对。', 'info', null, 10000);
    }
  }

  // remove the out-of-date names and identity fields of these records
  dropStaleRecords(recIds) {
    const doc = this.doc;
    const recs = recIds.map((r) => doc.records.get(r)).filter((r) => { const ex = r && exportRecord(doc, r); return ex && (ex.nameDropped || ex.fieldsDropped); });
    if (!recs.length) return;
    this.recordEdit(() => { for (const r of recs) dropStale(r); }, '已移除过期的名称和编号（其他字段保留）');
  }

  async paste() {
    const epoch = this.docEpoch;
    let r;
    try { r = await backend.paste(); }
    catch (e) {
      if (this.docEpoch === epoch && !this.ui.editLocked) this.ui.toast('读取剪贴板失败：' + (e.message || e), 'err');
      return;
    }
    if (this.ui.editLocked) return; // the window started closing meanwhile
    // (another document meanwhile – new, opened: the paste was for the other
    // one; an undo or redo keeps the document and goes on)
    if (this.docEpoch !== epoch) { this.ui.toast('读取剪贴板期间换了文档，没有粘贴', 'info'); return; }
    let frag = null;
    if (r.fragment) { try { frag = JSON.parse(r.fragment); } catch { frag = null; } }
    if (!frag && r.text && /^\s*\{/.test(r.text)) { try { const o = JSON.parse(r.text); if (o.atoms) frag = o; } catch { /* ignore */ } }
    this.editor.finishEditing(true);
    if (frag) {
      try {
        this.history.run(()=>this.pasteFragment(frag, this.editor.mouseDoc));
        this.editor.requestRender();
      } catch(e) { this.ui.toast('粘贴失败：'+(e.message||e),'err'); }
      return;
    }
    const text = (r.text || '').trim();
    if (!text) { this.ui.toast('剪贴板里没有结构或 SMILES', 'err'); return; }
    this.history.begin();
    try {
      const n = this.insertChemText(this.doc, text, this.placementPoint(), { source: '剪贴板' });
      if (!n) throw new Error('无法识别剪贴板内容');
    } catch (e) {
      this.history.cancel();
      this.ui.toast('粘贴失败：' + (e.message || e), 'err');
      return;
    }
    this.history.commit();
    this.editor.requestRender();
  }

  // Paste a fragment (clipboard, .chemdoc import, duplicate). It lands in free
  // space near `prefer` – the pointer, or else next to the original – and stays selected.
  pasteFragment(frag, prefer = null) {
    const doc = this.doc;
    // clipboard data may come from anywhere: rebuild it through the validating loader
    const f = deepClone(Doc.fromJSON(frag).toJSON());
    // match the target document's bond length
    const bl0 = Number(frag?.style?.bondLength);
    const srcBL = Number.isFinite(bl0) && bl0 > 0 ? bl0 : doc.style.bondLength;
    const k = doc.style.bondLength / srcBL;
    const pts = [...(f.atoms || []), ...(f.texts || [])];
    for (const r of f.arrows || []) pts.push({ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 });
    if (!pts.length) return null;
    let cx = 0, cy = 0;
    for (const p of pts) { cx += p.x; cy += p.y; }
    cx /= pts.length; cy /= pts.length;
    if (Math.abs(k - 1) > 1e-6) {
      for (const a of f.atoms || []) { a.x = cx + (a.x - cx) * k; a.y = cy + (a.y - cy) * k; }
      for (const t of f.texts || []) { t.x = cx + (t.x - cx) * k; t.y = cy + (t.y - cy) * k; }
      for (const r of f.arrows || []) { r.x1 = cx + (r.x1 - cx) * k; r.y1 = cy + (r.y1 - cy) * k; r.x2 = cx + (r.x2 - cx) * k; r.y2 = cy + (r.y2 - cy) * k; }
    }
    const v0 = doc.version;
    const res = doc.insertFragment(f, 0, 0, { keepSourceStyle: false });
    this.placeInserted(res, prefer || { x: cx, y: cy }, v0);
    // records from an older document (or another program) carry no identity
    // tracking yet: their identity fields belong to the structures as they are
    const recs = [...new Set(res.atoms.map((id) => doc.atoms.get(id)?.rec).filter((r) => r != null))];
    trackRecords(doc, recs);
    if (recs.length) this.backfillIdentity();
    return res;
  }

  duplicate() {
    this.editor.finishEditing(true);
    if (!this.editor.hasSelection()) return;
    const only = exportScope(this, true);
    const frag = this.extractForCopy(only);
    if (!frag) return;
    this.history.begin();
    this.pasteFragment(frag, null);
    this.history.commit();
    this.editor.requestRender();
  }

  // ------------------------------------------------------------ molecule records
  // whole structures touched by the selection, the records they belong to and
  // those of them that hold atoms of several records
  selectionRecords() {
    const doc = this.doc;
    const frags = this.editor.selectedFragments();
    const recs = [];
    let loose = 0;
    for (const f of frags) {
      const r = doc.fragmentRecord(f);
      if (r == null) loose++; else if (!recs.includes(r)) recs.push(r);
    }
    const mixed = frags.length ? doc.mixedRecords(frags.flat()) : [];
    return { frags, recs, loose, mixed };
  }

  recordEdit(fn, msg) {
    this.history.begin();
    fn();
    this.doc.touch();
    this.history.commit();
    this.editor.requestRender();
    this.ui.refresh();
    if (msg) this.ui.toast(msg, 'ok');
  }

  // Put the selected structures into one record. The record with most of
  // their atoms stays; when the records' names or fields differ the user
  // chooses what to keep (by default every value, the others' under keys
  // naming their record), so nothing is dropped silently.
  async mergeRecords() {
    const doc = this.doc;
    const { frags } = this.selectionRecords();
    if (!frags.length) { this.ui.toast('先选中要归为一组的结构', 'err'); return; }
    // every record the atoms of these structures point to, most atoms first
    const size = new Map();
    for (const f of frags) for (const id of f) {
      const r = doc.atoms.get(id)?.rec;
      if (r != null && doc.records.has(r)) size.set(r, (size.get(r) || 0) + 1);
    }
    const order = [...size.keys()].sort((a, b) => size.get(b) - size.get(a) || a - b);
    const recs = order.map((r) => doc.records.get(r));
    let choice = {};
    if (recs.length > 1) {
      choice = await this.ui.askRecordMerge(recs, order.map((r) => size.get(r)));
      if (!choice) return;
      // the document may have changed while the dialog was open
      if (this.doc !== doc || recs.some((r) => doc.records.get(r.id) !== r) || frags.some((f) => f.some((id) => !doc.atoms.has(id)))) {
        this.ui.toast('文档已更改，请重新选择后归组', 'err');
        return;
      }
    }
    let dropped = 0, target = null;
    this.recordEdit(() => {
      if (recs.length) {
        target = recs[0];
        if (recs.length > 1) {
          const data = mergeRecordData(recs, choice);
          target.name = data.name;
          dropped = Math.max(0, data.props.length - MAX_FIELDS);
          target.props = data.props.slice(0, MAX_FIELDS);
          // Identities stay tied to what they described: the fields tracked in
          // their record (also when renamed for their source), against the
          // structure they were found for when the parts agree on it (pieces
          // of one split record), otherwise to none (out of date).
          const fields = [], vals = {};
          target.props.forEach(([k, v], i) => {
            const [ri, k0] = data.origin[i];
            if (trackedProp(recs[ri].src, k0, v) && !fields.includes(k)) { fields.push(k); vals[k] = v; }
          });
          const auto = recs.some((r) => r.src?.nameAuto && r.name && r.name === target.name);
          const srcs = recs.map((r) => r.src).filter((x) => x && (x.nameAuto || x.fields.length));
          if (auto || fields.length) {
            const one = new Set(srcs.map((x) => x.key)).size === 1 ? srcs[0] : null;
            target.src = { via: 'merge', key: one ? one.key : '0000000000000000', nameAuto: auto, fields, vals };
            if (one?.geo) target.src.geo = one.geo;
            if (one?.topo && new Set(srcs.map((x) => x.topo)).size === 1) target.src.topo = one.topo;
            const withSmi = one && srcs.find((x) => x.smi);
            if (withSmi) { target.src.smi = withSmi.smi; target.src.rd = withSmi.rd; }
          } else target.src = userSrc();
        }
      } else {
        target = doc.addRecord('', []);
        if (target) target.src = userSrc(); // made by hand: its fields are the user's
      }
      if (!target) return; // record limit reached
      for (const f of frags) for (const id of f) doc.atoms.get(id).rec = target.id;
    });
    if (!target) { this.ui.toast(`一个文档最多保存 ${MAX_RECORDS} 条分子记录`, 'err'); return; }
    const nm = target.name ? `「${target.name}」` : '';
    if (dropped) this.ui.toast(`已归为一组${nm}，超出 ${MAX_FIELDS} 个字段的上限，最后 ${dropped} 个没有保留`, 'err', this.undoAction(), 9000);
    else if (recs.length > 1) this.ui.toast(`已归为一组${nm}（${target.props.length} 个字段）`, 'ok');
    else this.ui.toast(frags.length > 1 ? `已把 ${frags.length} 个结构归为一组` : '已归为一组', 'ok');
  }

  // a new record for structures that have none (typing a name, adding a field)
  // the select tool as last chosen in its palette slot: frame or lasso
  selectTool() { return this.settings.paletteSlots?.select ? { kind: 'select', variant: 'lasso' } : { kind: 'select' }; }

  // the Undo button of a notice about the edit just made; it only ever undoes
  // that edit, not something done after the notice appeared
  undoAction() {
    const hs = this.history, mark = hs.lastMark(), doc = this.doc, v = doc.version;
    return { label: '撤销', run: () => {
      if (mark != null && hs.lastMark() === mark && this.doc === doc && doc.version === v && hs.canUndo()) hs.undo();
      else if (mark == null || !hs.marks.includes(mark)) this.ui.toast('此操作已撤销', 'info');
      else this.ui.toast('之后又有修改，请用 Ctrl+Z 逐步撤销', 'info');
    } };
  }

  addRecordFor(frags, name = '', props = []) {
    const doc = this.doc;
    let rec = null;
    this.recordEdit(() => {
      rec = doc.addRecord(name, props);
      if (rec) rec.src = userSrc(); // made by hand: its name and fields are the user's
      if (rec) for (const f of frags) for (const id of f) if (doc.atoms.has(id)) doc.atoms.get(id).rec = rec.id;
    });
    if (!rec) this.ui.toast(`一个文档最多保存 ${MAX_RECORDS} 条分子记录`, 'err');
    return rec;
  }

  nameStructures(frags, name) { return this.addRecordFor(frags, name); }

  // every structure of the selected records becomes a record of its own
  // (name and data fields copied)
  splitRecords() {
    const doc = this.doc;
    const { recs } = this.selectionRecords();
    // the pieces of every record, in one pass
    const pieces = new Map();
    for (const g of doc.recordGroups()) if (g.rec != null) pieces.set(g.rec, g.frags);
    const multi = recs.filter((r) => (pieces.get(r) || []).length > 1);
    if (!multi.length) { this.ui.toast('选中的组只有一个结构，无需拆分', 'err'); return; }
    const n = multi.reduce((s, r) => s + pieces.get(r).length, 0);
    if (doc.records.size + n - multi.length > MAX_RECORDS) {
      this.ui.toast('拆分后将超过记录数上限，请减少所选记录。','err'); return;
    }
    const geometryTargets = new Map();
    let removesComposition = false;
    for (const r of multi) {
      const rec = doc.records.get(r);
      removesComposition ||= rec.props.some(([k]) => isSolvateField(k) || String(k).trim().toUpperCase() === 'OPENDRAW_COCRYSTAL');
      if (rec.props.some(([k]) => isDeclarationField(k) && String(k).trim().toUpperCase() !== 'OPENDRAW_COCRYSTAL')) {
        this.ui.toast('此记录的化学声明无法自动分配到单一结构，请先核对记录字段。','err'); return;
      }
      if (!rec.props.some(([k]) => isPtGeometryField(k))) continue;
      const targets = pieces.get(r).filter(f => f.every(id => doc.atoms.get(id).rec === r) &&
        f.some(id => isGeometryCentre(doc.atoms.get(id)) && doc.bondIdsOf(id).some(i => doc.bonds.get(i).order === 9)));
      if (targets.length !== 1 || !ptGeometryAt(doc,targets[0][0]) || ptGeometryAt(doc,targets[0][0]) === 'mixed') {
        this.ui.toast('无法唯一确定几何声明所属的完整配合物，请先核对记录。','err'); return;
      }
      geometryTargets.set(r,targets[0]);
    }
    this.recordEdit(() => {
      for (const r of multi) {
        const rec = doc.records.get(r), original = rec.props;
        const propsFor = f => original.filter(([k]) => !isSolvateField(k) && !isDeclarationField(k) &&
          (!isPtGeometryField(k) || geometryTargets.get(r) === f));
        const fragments = pieces.get(r);
        rec.props = propsFor(fragments[0]);
        for (const f of fragments.slice(1)) {
          const nr = doc.addRecord(rec.name, propsFor(f));
          if (rec.src) nr.src = deepClone(rec.src);
          for (const id of f) doc.atoms.get(id).rec = nr.id;
        }
      }
    }, `已拆为 ${n} 组${removesComposition ? '；已移除只属于原整条记录的组成声明' : ''}`);
  }

  // remove the records the selection touches (all their structures); the
  // structures themselves stay
  clearRecords() {
    const doc = this.doc;
    const { recs } = this.selectionRecords();
    if (!recs.length) return;
    this.recordEdit(() => {
      const gone = new Set(recs);
      for (const a of doc.atoms.values()) if (gone.has(a.rec)) delete a.rec;
    });
    this.ui.toast(recs.length > 1 ? `已清除 ${recs.length} 条记录的名称与字段（结构保留）` : '已清除名称与字段（结构保留）', 'ok', this.undoAction(), 8000);
  }

  selectRecord(rec) {
    const ed = this.editor, doc = this.doc;
    const atoms = doc.recordAtoms(rec);
    if (!atoms.length) return;
    if (ed.tool.kind !== 'select') ed.setTool(this.selectTool());
    ed.clearSelection(false);
    atoms.forEach((id) => ed.sel.atoms.add(id));
    for (const b of doc.bondsWithin(new Set(atoms))) ed.sel.bonds.add(b.id);
    ed.selectionChanged();
  }

  // ------------------------------------------------------------ styles
  // Apply a publisher style to the whole document (re-scales every structure
  // to the new bond length, keeps the layout proportions).
  applyStyleToDoc(presetOrStyle) {
    const doc = this.doc;
    const ns = makeStyle(presetOrStyle);
    ns.id = presetOrStyle.id || 'custom'; ns.name = presetOrStyle.name || '自定义';
    const oldBL = doc.style.bondLength;
    const S = ns.bondLength / oldBL;
    // per-object styles and hand-set text sizes are unified by a whole-document style
    const hadLocal = Object.keys(doc.styles).length > 0 || [...doc.texts.values()].some((t) => t.size != null);
    this.history.begin();
    const b = docBounds(doc);
    const C = b ? { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 } : { x: 0, y: 0 };
    for (const frag of doc.fragments()) this.rescaleFragment(frag, ns.bondLength, C, S);
    for (const t of doc.texts.values()) { t.x = C.x + (t.x - C.x) * S; t.y = C.y + (t.y - C.y) * S; t.size = null; delete t.sid; }
    for (const r of doc.arrows.values()) {
      r.x1 = C.x + (r.x1 - C.x) * S; r.y1 = C.y + (r.y1 - C.y) * S; r.x2 = C.x + (r.x2 - C.x) * S; r.y2 = C.y + (r.y2 - C.y) * S;
      delete r.sid;
    }
    for (const a of doc.atoms.values()) delete a.sid;
    for (const bd of doc.bonds.values()) delete bd.sid;
    doc.styles = Object.create(null);
    doc.style = ns;
    doc.touch();
    this.history.commit();
    // keep structures the same size on screen
    this.editor.setZoom(this.editor.zoom / S, this.editor.toScreen(C));
    this.editor.requestRender();
    this.settings.defaultStyle = ns.id && presetById(ns.id) ? ns.id : this.settings.defaultStyle;
    this.saveSettings();
    this.ui.refresh();
    this.ui.toast(hadLocal ? `已应用「${ns.name}」，单独设置的样式和字号已统一` : `已应用「${ns.name}」`, 'ok', hadLocal ? this.undoAction() : null, hadLocal ? 6000 : 3200);
  }

  // per-fragment: exact bond length; fragment centre moves with layout scale S around C
  rescaleFragment(frag, bl, C, S) {
    const doc = this.doc;
    const ml = doc.medianBondLength(frag);
    let cx = 0, cy = 0;
    for (const id of frag) { const a = doc.atoms.get(id); cx += a.x; cy += a.y; }
    cx /= frag.length; cy /= frag.length;
    const k = isFinite(ml) && ml > 1e-6 ? bl / ml : S;
    const ncx = C.x + (cx - C.x) * S, ncy = C.y + (cy - C.y) * S;
    for (const id of frag) { const a = doc.atoms.get(id); a.x = ncx + (a.x - cx) * k; a.y = ncy + (a.y - cy) * k; }
  }

  // Apply a style only to the selected structures / texts / arrows.
  applyStyleToSelection(presetOrStyle) {
    const ed = this.editor;
    const doc = this.doc;
    if (!ed.hasSelection()) { this.ui.toast('请先选择要应用样式的结构', 'err'); return; }
    const ns = makeStyle(presetOrStyle);
    ns.id = presetOrStyle.id || 'custom'; ns.name = presetOrStyle.name || '自定义';
    this.history.begin();
    const same = JSON.stringify(makeStyle(ns)) === JSON.stringify(makeStyle(doc.style));
    const sid = same ? null : doc.ensureStyle(ns);
    for (const frag of ed.selectedFragments()) {
      let cx = 0, cy = 0;
      for (const id of frag) { const a = doc.atoms.get(id); cx += a.x; cy += a.y; }
      cx /= frag.length; cy /= frag.length;
      const ml = doc.medianBondLength(frag);
      const old = doc.styleOf(doc.atoms.get(frag[0])).bondLength;
      const k = isFinite(ml) && ml > 1e-6 ? ns.bondLength / ml : ns.bondLength / old;
      for (const id of frag) {
        const a = doc.atoms.get(id);
        a.x = cx + (a.x - cx) * k; a.y = cy + (a.y - cy) * k;
        if (sid) a.sid = sid; else delete a.sid;
      }
      for (const b of doc.bondsWithin(new Set(frag))) { if (sid) b.sid = sid; else delete b.sid; }
    }
    for (const tid of ed.sel.texts) { const t = doc.texts.get(tid); if (!t) continue; t.size = null; if (sid) t.sid = sid; else delete t.sid; }
    for (const rid of ed.sel.arrows) {
      const r = doc.arrows.get(rid); if (!r) continue;
      const old = doc.styleOf(r).bondLength;
      const k = ns.bondLength / old;
      const m = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 };
      r.x1 = m.x + (r.x1 - m.x) * k; r.y1 = m.y + (r.y1 - m.y) * k; r.x2 = m.x + (r.x2 - m.x) * k; r.y2 = m.y + (r.y2 - m.y) * k;
      if (sid) r.sid = sid; else delete r.sid;
    }
    doc.pruneStyles();
    doc.touch();
    this.history.commit();
    this.editor.requestRender();
    this.ui.refresh();
    this.ui.toast(`已将「${ns.name}」应用到选中的结构`, 'ok');
  }

  // ------------------------------------------------------------ structure tools
  cleanStructure() {
    if (!RDK.rdkitReady()) { this.ui.toast('整理结构需要 RDKit（仍在加载）', 'err'); return; }
    const ed = this.editor;
    ed.finishEditing(true);
    ed.cancelDrag();
    const doc = this.doc;
    const frags = ed.hasSelection() ? ed.selectedFragments() : doc.fragments();
    if (!frags.length) { this.ui.toast(ed.hasSelection() ? '请先选中要整理的结构' : '画布上没有可整理的结构', 'info'); return; }
    this.history.begin();
    const result = cleanDocument(doc, frags);
    this.history.commit();
    this.editor.requestRender();
    this.ui.refresh();
    const { changed, unchanged, failed } = result;
    if (failed.length) this.ui.toast(`${changed ? `已整理 ${changed} 个；` : ''}${failed.length} 个未整理`, 'info', null, 6000,
      { detail: failed.map((f, i) => `结构 ${i + 1}：${f.reason}`).join('\n'), dismiss: '关闭' });
    else if (changed) this.ui.toast(`已整理 ${changed} 个结构`, 'ok');
    else this.ui.toast(unchanged ? '结构已规整，无需调整' : '单个原子无需整理', 'info');
  }

  expandAbbreviations() {
    const ed = this.editor;
    const doc = this.doc;
    const ids = ed.hasSelection() ? [...ed.selectedAtomIds()] : [...doc.atoms.keys()];
    const targets = ids.filter((id) => { const a = doc.atoms.get(id); return a && atomKind(a).kind === 'abbr' && ABBR_COORDS[atomKind(a).abbr.key]; });
    if (!targets.length) { this.ui.toast('没有可展开的缩写基团（如 OMe、Boc、Ph）', 'err'); return; }
    const analysis = analyze(doc);
    this.history.begin();
    for (const id of targets) {
      const a = doc.atoms.get(id);
      const { abbr } = atomKind(a);
      const key = abbr.key;
      const coords = ABBR_COORDS[key];
      const bl = doc.styleOf(a).bondLength;
      const nb = doc.neighbors(id)[0]?.atom;
      const ang = nb ? Math.atan2(a.y - nb.y, a.x - nb.x) : 0;
      const ids2 = [];
      coords.atoms.forEach(([el, charge, iso, x, y], i) => {
        if (i === 0) {
          Object.assign(a, analysis.info.get(id).anchor, {label: null});
          ids2.push(id);
          return;
        }
        const rel = v.rot({ x: x - 1, y }, ang);
        const na = doc.addAtom(a.x + rel.x * bl, a.y + rel.y * bl, { el, charge: charge || 0, iso: iso || 0 });
        if (a.sid) na.sid = a.sid;
        if (a.rec != null) na.rec = a.rec;
        if (a.chk != null) na.chk = a.chk;
        ids2.push(na.id);
      });
      for (const [i, j, o] of coords.bonds) { const bd = doc.addBond(ids2[i], ids2[j], { order: o }); if (bd && a.sid) bd.sid = a.sid; }
    }
    doc.touch();
    this.history.commit();
    this.editor.requestRender();
  }

  computeStereo() {
    this.stereoLabels = null;
    if (!this.doc.settings.showStereo || !RDK.rdkitReady()) return;
    const doc = this.doc;
    const atoms = new Map(), bonds = new Map();
    for (const frag of doc.fragments()) {
      let g, st;
      try {
        g = buildGraph(doc, frag);
        if (g.atoms.some(a => a.mdlRelative)) continue;
        st = RDK.stereoTags(writeMolfile(g, { bondLength: doc.style.bondLength }));
      } catch { continue; } // unsupported fragments cannot supply absolute descriptors
      if (!st) continue;
      for (const [i, lab] of st.atoms) { const id = g.atoms[i]?.docId; if (id != null) atoms.set(id, lab.replace(/[()]/g, '')); }
      for (const [i, j, lab] of st.bonds) {
        const A = g.atoms[i]?.docId, B = g.atoms[j]?.docId;
        const bd = A != null && B != null ? doc.bondBetween(A, B) : null;
        if (bd) bonds.set(bd.id, lab.replace(/[()]/g, ''));
      }
    }
    this.stereoLabels = { atoms, bonds };
    this.editor.renderOverlay();
  }

  // ------------------------------------------------------------ naming
  showBiochemicalName() { return this.showSelectedName(false); }
  showSelectedIonName() { return this.showSelectedName(true); }
  async showSelectedName(ionOnly) {
    if (this.ui.editLocked || this._naming) return;
    this.editor.finishEditing(true);
    const doc = this.doc, epoch = this.docEpoch, version = doc.version;
    const selection = selectionKey(this.editor);
    const ids=[...this.editor.selectedAtomIds()];
    let source=doc;
    if(ionOnly) {
      const selected=new Set(ids), fragment=ids.length ? doc.fragmentOf(ids[0]) : [];
      if (!fragment.length || fragment.length!==selected.size || !fragment.every(id=>selected.has(id)) ||
          !fragment.reduce((q,id)=>q+doc.atoms.get(id).charge,0)) {
        this.ui.toast('请完整选中一个带净电荷的离子，包括配位键连接的全部配体。'); return;
      }
      if(doc.mixedRecords(fragment).length || fragment.some(id=>{
        const a=doc.atoms.get(id); return a.mdlRelative && !doc.relativeGroupIn(a,selected);
      })) { this.ui.toast('选中离子的记录归属或立体分组不完整。');return; }
      try { source=Doc.fromJSON(doc.extract({atoms:ids})); }
      catch(err) { this.ui.toast(err.message,'err');return; }
    }
    const groups = namingGroups(source, ids);
    if (groups.length !== 1) { this.ui.toast('请选择一个结构查看专用名称'); return; }
    this._naming = true;
    this.namer.retry();
    let result;
    try {
      if(ionOnly) {
        const [zh,en]=await Promise.all(['zh','en'].map(l=>this.namer.nameGroup(source,groups[0],l)));
        result=(!zh.ok?zh:!en.ok?en:{ok:true,zh:zh.name,en:en.name});
      } else result = await this.namer.nameGroup(doc, groups[0], null, { biochemical: true });
    } finally {
      this._naming = false;
      this.ui.refreshInfoSoon?.();
    }
    if (this.doc !== doc || this.docEpoch !== epoch || doc.version !== version ||
        this.history.pending || this.ui.editLocked || this.ui.modal || selection !== selectionKey(this.editor)) return;
    if (result.ok) this.ui.showBiochemicalResult(result,ionOnly?'所选离子的名称':undefined);
    else this.ui.toast(result.reason, 'info', null, 7000);
  }

  // Systematic names of the selected structures (or of the structures the
  // atoms `atomIds` are in), each put as a text under its structure, in one
  // undo step. A structure this stage does not cover gets no text: the
  // notice says why. lang: 'zh' | 'en'. forDoc: only in that document (a
  // naming started for it is not carried over to another one). Returns
  // 'done', or 'stopped' when nothing was put because the drawing changed,
  // another naming runs or the window closes.
  async generateNames(lang, atomIds = null, forDoc = null, biochemical = false) {
    const ed = this.editor;
    if (this.ui.editLocked || (forDoc && this.doc !== forDoc)) return 'stopped';
    ed.finishEditing(true);
    const doc = this.doc;
    const what = lang === 'zh' ? '中文名称' : '英文名称';
    // (whole structures as they are now: joined or split since a name was made)
    const ids = (atomIds ? atomIds.flat() : [...ed.selectedAtomIds()]).filter((id) => doc.atoms.has(id));
    if (!ids.length) { this.ui.toast(atomIds ? '名称对应的结构已删除，无法重新生成' : '请先选择要命名的结构', 'info'); return 'done'; }
    // (a record of several structures – a salt – is one compound: its
    // components together, one name under them)
    const groups = namingGroups(doc, ids);
    const frags = groups.map((g) => g.frags.flat());
    if (this._naming) { this.ui.toast('正在命名，请稍候', 'info'); return 'stopped'; }
    if (frags.length > 300) { this.ui.toast('一次最多插入 300 个名称。请分批选择结构', 'info'); return 'stopped'; }
    this._naming = true;
    this.namer.retry();
    const v0 = doc.version, epoch0 = this.docEpoch;
    let slowToast = null, cancelled = false;
    // (停止: the request under way ends at once – its worker is stopped and
    // made anew for the next naming – and nothing of this run is put)
    const cancel = { label: '停止', run: () => { cancelled = true; this.namer.stop('已停止'); } };
    const slow = setTimeout(() => { slowToast = this.ui.toast(`正在生成${what}…`, 'info', cancel, 0); }, 500);
    const guard = setInterval(() => { if (this.doc !== doc || this.docEpoch !== epoch0 || doc.version !== v0 || this.ui.editLocked) this.namer.stop('结构已改变，已停止命名'); }, 50);
    const res = [];
    try {
      for (let gi = 0; gi < groups.length && !cancelled; gi++) {
        const f = frags[gi];
        res.push({ frag: f, ...await this.namer.nameGroup(doc, groups[gi], lang, {biochemical}) });
        if (cancelled || this.doc !== doc || this.docEpoch !== epoch0 || doc.version !== v0) break;
      }
      // an edit in progress (a drag) is finished first: the names are their
      // own undo step (an open step with nothing changed and nothing under
      // way is simply dropped)
      for (let k = 0; k < 1200 && !cancelled && this.history.pending && this.doc === doc && !this.ui.editLocked; k++) {
        if (!ed.drag && !ed.editing && this.history.dropIdlePending()) break;
        await new Promise((r) => setTimeout(r, 50));
      }
    } finally {
      clearTimeout(slow);
      clearInterval(guard);
      slowToast?.remove();
      this._naming = false;
      this.ui.refreshInfoSoon?.();
    }
    if (this.ui.editLocked) return 'stopped'; // (the window is closing: the drawing stays as it is)
    if (cancelled) { this.ui.toast(`已停止生成${what}，未插入名称`, 'info'); return 'stopped'; }
    // (a late answer does not go onto a structure changed meanwhile)
    if (this.doc !== doc || this.docEpoch !== epoch0 || doc.version !== v0 || this.history.pending) { this.ui.toast('结构已更改，未插入名称。请重新生成', 'info', null, 6000); return 'stopped'; }
    const ok = res.filter((r) => r.ok);
    // (what each structure was when named: 定位 later finds it only if it is
    // still that structure – atom ids come back after an undo)
    // (the structure key and its stereo geometry – no RDKit work: refused
    // structures may be large)
    for (const r of res) { const s = makeSrc(doc, r.frag, { via: 'name', withSmiles: false }); r.key = s.key; r.geo = s.geo; }
    const changed = this.insertNames(doc,ok,lang,biochemical);
    const bad = res.filter((r) => !r.ok);
    // (REQ-24-01: no notes in daily use – no "configuration not given", no
    // "Chinese form not confirmed"; a structure without a Chinese form only
    // says so)
    const why = (r) => (r.zhOnly ? '暂不支持该结构的中文命名' : r.reason);
    if (res.length === 1) {
      if (bad.length) {
        // (a short sentence; the whole reason on 详情)
        const full = why(bad[0]);
        const head = shortReason(full);
        this.ui.toast(`未生成${what}：${head}`, 'info', null, 9000, { detail: head !== full ? [{ text: full }] : '' });
      } else {
        // (复制名称: the name as plain text, however long)
        const nm = ok[0].name;
        const copyName = { label: '复制名称', run: async () => { try { await backend.copyText(nm,{systemOnly:true}); this.ui.toast('已复制名称', 'ok'); } catch (e) { this.ui.toast('复制到剪贴板失败：' + (e.message || e), 'err'); } } };
        this.ui.toast(changed ? `已在结构下方插入${what}` : `结构下方的${what}已是最新`, 'ok', copyName, 7000);
      }
      return 'done';
    }
    // several structures: counts only (made, not made, up to date; a zero is
    // left out); 详情 lists the structures not named, each with 定位
    const same = ok.length - changed;
    const msg = [];
    if (changed) msg.push(`已生成 ${changed} 个`);
    if (bad.length) msg.push(`${bad.length} 个未生成`);
    if (same) msg.push(`${same} 个已是最新`);
    // (each row says which structure: its place in the selection and formula)
    const label = (r) => {
      let f = '';
      try { f = formulaText(summarize(doc, r.frag).total); } catch { f = ''; }
      return `结构 ${res.indexOf(r) + 1}${f ? `（${f}）` : ''}`;
    };
    const epoch = this.docEpoch;
    const detail = [
      ...bad.map((r) => ({ text: `${label(r)} 未生成：${why(r)}`, locate: this.namingLocator(epoch, r.frag, r.key, r.geo) })),
    ];
    const head = `${what}：${msg.join('；')}`;
    // (with something to follow up, the notice stays until closed, and
    // 结构 → 上次命名结果 shows it again – per language: a later batch of
    // the same language replaces it, or settles it when nothing is left to
    // follow up; one of the other language leaves it)
    if (this.lastNaming?.epoch !== epoch) this.lastNaming = { epoch, by: {} };
    if (detail.length) this.lastNaming.by[lang] = { head, detail };
    else delete this.lastNaming.by[lang];
    if (detail.length) this.showLastNaming(lang);
    else {
      // (this language's earlier notice is settled now)
      this._namingNotices = (this._namingNotices || []).filter((t) => { if (t._lang !== lang) return true; t.remove(); return false; });
      this.ui.toast(head, 'ok', null, 4000);
    }
    return 'done';
  }

  // 定位 for a row of a naming result: in this document (undo and redo keep
  // it, as another Doc object), and only if the structure there is still the
  // one named – the same ids after an undo may be another structure, or its
  // mirror image (UI-23-01: key and stereo geometry, as nameStale without
  // RDKit); not while a dialog is open (what it shows would no longer be
  // what it acts on). Its own closure: nothing of the naming run is kept.
  namingLocator(epoch, frag, key, geo) {
    // Results belong to a stable document session. Switching away and back
    // cancels pending work via docEpoch, but does not invalidate a completed
    // result. A closed/replaced session and another tab with the same atom
    // ids must still be rejected; history may replace the Doc object itself.
    const owner = epoch === this.docEpoch ? this.tabs?.active : null;
    const session = this.recSession;
    return () => {
      const belongs = owner ? this.tabs?.active === owner && this.tabs.owns(owner) && this.recSession === session : this.docEpoch === epoch;
      if (!belongs) { this.ui.toast('已切换文档，无法定位', 'info'); return; }
      if (document.querySelector('.modal-back')) { this.ui.toast('请先关闭对话框，再定位', 'info'); return; }
      const d = this.doc, ed = this.editor;
      const live = namingTargets(d, frag.filter((id) => d.atoms.has(id))).flat();
      const now = live.length ? makeSrc(d, live, { via: 'name', withSmiles: false }) : null;
      if (!now || now.key !== key || now.geo !== geo) { this.ui.toast('结构已更改或删除，请重新命名', 'info'); return; }
      ed.clearSelection();
      for (const id of live) ed.sel.atoms.add(id);
      for (const b of d.bonds.values()) if (ed.sel.atoms.has(b.a) && ed.sel.atoms.has(b.b)) ed.sel.bonds.add(b.id);
      ed.selectionChanged();
      ed.revealBox(d.atomBox(live), 60);
      ed.requestRender();
      this.ui.refresh();
    };
  }

  // the notices of naming results still on screen go (a new one replaces
  // them; another document)
  dropNamingNotices() {
    for (const t of this._namingNotices || []) t.remove();
    this._namingNotices = [];
  }

  // the selected texts (a generated name, however long) as plain text
  async copySelectedText() {
    const ed = this.editor;
    this.commitInput();
    const ts = [...ed.sel.texts].map((id) => this.doc.texts.get(id)).filter(Boolean).sort((a, b) => a.y - b.y || a.x - b.x);
    if (!ts.length) return;
    try { await backend.copyText(ts.map((t) => t.text).join('\r\n'),{systemOnly:true}); this.ui.toast(ts.length > 1 ? `已复制 ${ts.length} 段文字` : '已复制文字', 'ok'); } catch (e) { this.ui.toast('复制到剪贴板失败：' + (e.message || e), 'err'); }
  }

  // the notices of the last naming of several structures, again (one per
  // language with something to follow up; lang: only that one, replacing
  // its earlier notice)
  showLastNaming(lang = null) {
    const ln = this.lastNaming;
    const langs = ln ? Object.keys(ln.by).filter((l) => !lang || l === lang) : [];
    if (!ln || !Object.keys(ln.by).length) { this.ui.toast('暂无可查看的命名结果', 'info'); return; }
    if (ln.epoch !== this.docEpoch) { this.ui.toast('上次命名结果属于另一个文档', 'info'); return; }
    this._namingNotices = (this._namingNotices || []).filter((t) => {
      if (t.isConnected && (lang ? t._lang !== lang : false)) return true;
      t.remove();
      return false;
    });
    for (const l of langs) {
      const t = this.ui.toast(ln.by[l].head, 'info', null, 0, { detail: ln.by[l].detail, dismiss: '关闭' });
      t._lang = l;
      this._namingNotices.push(t);
    }
  }
  hasLastNaming() { return !!this.lastNaming && this.lastNaming.epoch === this.docEpoch && Object.keys(this.lastNaming.by).length > 0; }

  // bring these texts into view (after they were put or changed)
  revealTexts(ids) {
    const ed = this.editor;
    try { ed.render(); } catch { return; }
    const boxes = ids.map((id) => ed.scene?.textGeom.get(id)?.box).filter(Boolean);
    if (boxes.length) ed.revealBox(unionOf(boxes), 40);
  }

  // Put a generated name under its structure, clear of what is drawn there
  // already (texts, arrows, other structures, the names just put); in the
  // structure's own style. A name of the same language already linked to the
  // structure is replaced in place; more than one (two named structures
  // joined since): the others go. Returns the id of the text put or changed,
  // or null (nothing changed).
  insertNames(doc,results,lang,biochemical=false) {
    if (!results.length || doc!==this.doc || this.ui.editLocked || this.history.pending) return 0;
    const placed=[], touched=[];
    this.history.run(()=>{
      for (const r of results) {
        const id=this.placeName(doc,r.frag,r.name,lang,placed,r.version,r.engine,r.source,biochemical);
        if (id) touched.push(id);
      }
      if (touched.length) doc.touch();
    });
    this.editor.requestRender();
    if (touched.length) this.revealTexts(touched);
    return touched.length;
  }

  placeName(doc, frag, name, lang, placed = [], ver = null, eng = null, source = null, biochemical = false) {
    const binding = source || makeSrc(doc, frag, { via: 'name', withSmiles: false });
    const src = { key: binding.key, topo: binding.topo, geo: binding.geo };
    const solvate = source ? source.solvate : nameSolvateDeclaration(doc, frag);
    if (solvate) src.solvate = solvate;
    const declaration = source ? source.declaration : declarationSignature(doc,frag);
    if (declaration) src.declaration = declaration;
    if (binding.smi) { src.smi = binding.smi; src.rd = binding.rd; }
    const gen = { lang, atoms: [...frag], src };
    if (biochemical) gen.mode='biochemical';
    if (Number.isSafeInteger(ver) && ver > 0) gen.ver = ver;
    if (typeof eng === 'string' && eng) gen.eng = eng.slice(0, 40);
    const fset = new Set(frag);
    const mine = [...doc.texts.values()].filter((t) => t.gen && t.gen.atoms.some((id) => fset.has(id)));
    const same = mine.filter((t) => t.gen.lang === lang && t.gen.mode === gen.mode);
    if (same.length) {
      const [keep, ...extra] = same;
      for (const t of extra) doc.texts.delete(t.id);
      if (!extra.length && keep.text === name && keep.gen.src?.key === gen.src.key && keep.gen.src?.topo === gen.src.topo && keep.gen.src?.geo === gen.src.geo && keep.gen.src?.solvate === gen.src.solvate && keep.gen.src?.declaration === gen.src.declaration && keep.gen.atoms.length === frag.length && keep.gen.ver === gen.ver && keep.gen.eng === gen.eng) return null;
      if (keep.text !== name) delete keep.runs;
      keep.text = name;
      keep.gen = gen;
      updatePlacedName(doc,placed,keep,extra);
      return keep.id;
    }
    const batch = placementBatch(doc,placed,()=>this.editor.currentScene());
    const box = batch.structure(frag);
    if (!box) return null;
    const a0 = doc.atoms.get(frag[0]);
    const bl = doc.styleOf(a0).bondLength;
    const singleColumn = doc.styleOf(a0).columns?.[0];
    const props = { align: 'center', chem: false, gen, lineHeight:1.32,
      ...(singleColumn ? {maxWidth:singleColumn*72/2.54} : {}) };
    if (a0.sid) props.sid = a0.sid;
    const x = (box.x1 + box.x2) / 2;
    const boxAt = (y) => layoutText(doc, { size: null, bold: false, italic: false, ...props, x, y, text: name }).box;
    const gap = bl * 0.2;
    const y0 = box.y2 + bl * 0.55;
    const y = y0 + batch.place(fset,boxAt(y0),gap);
    const added = doc.addText(x, y, name, props);
    placed.push(batch.update(added));
    return added.id;
  }

  // the names of these texts made again for their structures as they are now
  // (each language its own undo step); the structures are found anew when
  // each language's turn comes (the drawing may change in between). All in
  // the document they belong to: another one opened, made or put back by an
  // undo meanwhile ends it (text ids repeat across documents).
  regenerateNames(textIds) {
    const doc = this.doc;
    const atomsFor = (lang, biochemical = null) => {
      const out = [];
      for (const id of textIds) {
        const t = doc.texts.get(id);
        if (t?.gen?.lang === lang && (biochemical==null || (t.gen.mode==='biochemical')===biochemical))
          out.push(...t.gen.atoms.filter((a) => doc.atoms.has(a)));
      }
      return out;
    };
    if (!atomsFor('zh').length && !atomsFor('en').length) { this.ui.toast('名称对应的结构已删除，无法重新生成', 'info'); return; }
    (async () => {
      for (const biochemical of [false,true]) for (const lang of ['zh', 'en']) {
        if (this.doc !== doc) return;
        const ids = atomsFor(lang, biochemical);
        if (ids.length && (await this.generateNames(lang, ids, doc, biochemical)) === 'stopped') return;
      }
    })();
  }

  // ------------------------------------------------------------ PubChem
  async lookupName(name, signal) {
    const q = encodeURIComponent(name.trim());
    const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${q}/property/SMILES,IUPACName/JSON`;
    const txt = await backend.fetchText(url, signal);
    const o = JSON.parse(txt);
    const p = o?.PropertyTable?.Properties?.[0];
    const smi = p?.SMILES || p?.IsomericSMILES || p?.CanonicalSMILES || p?.ConnectivitySMILES;
    if (!smi) throw new Error(o?.Fault?.Message || '没有找到该名称');
    return { smiles: smi, iupac: recordName(p.IUPACName), cid: Number.isSafeInteger(p.CID) && p.CID > 0 ? p.CID : null };
  }

  // ------------------------------------------------------------ input
  bindKeys() {
    // which element the keyboard brought focus to (Tab, arrows, Esc back to a
    // button…): Space / Enter press that one; focus put back on a button
    // after a mouse pick (a menu, a dialog) leaves Space to the canvas
    let lastInput = 'pointer';
    window.addEventListener('pointerdown', () => { lastInput = 'pointer'; }, true);
    window.addEventListener('keydown', (e) => { if (![' ', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) lastInput = 'key'; }, true);
    document.addEventListener('focusin', (e) => { this.kbdFocus = lastInput === 'key' ? e.target : null; }, true);
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => { if (e.code === 'Space') { this.editor.spaceDown = false; this.editor.svg.classList.remove('panning'); } });
    window.addEventListener('blur', () => { this.editor.spaceDown = false; });
  }

  onKey(e) {
    if (this.ui.editLocked) { e.preventDefault(); return; } // closing: the drawing must not change
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const inField = (tag === 'input' || tag === 'textarea' || tag === 'select') && !document.activeElement.classList.contains('canvas-svg');
    // a control nothing is typed into (a list, a check box, a slider): Ctrl+Z /
    // Ctrl+Y there are the drawing's
    const textEntry = tag === 'textarea' || (tag === 'input' && !/^(checkbox|radio|range|button|submit|reset|color|file|image)$/i.test(document.activeElement.type || ''));
    const kz = (e.key || '').toLowerCase();
    const undoKey = (e.ctrlKey || e.metaKey) && !e.altKey && (kz === 'z' || kz === 'y');
    if (this.ui.handleKey(e)) return; // popups / dialogs
    if (e.target instanceof Element && e.target.closest('#popups')) return; // focus is in a popover or menu
    const ed = this.editor;
    const ctrl = e.ctrlKey || e.metaKey;
    // keyboard focus in the right-hand panel: keys belong to its controls; Esc
    // goes back to the canvas, Ctrl shortcuts still work
    if (e.target instanceof Element && e.target.closest('.ins-float') && !ctrl) {
      if (e.key === 'Escape') { e.preventDefault(); e.target.blur?.(); ed.svg.focus({ preventScroll: true }); }
      return;
    }
    // (Ctrl+Z / Ctrl+Y from a field with nothing typed in it: the drawing's, see ui.js fieldKeys)
    const saveEdit = ctrl && !e.altKey && kz === 's' &&
      ed.editing?.input === document.activeElement;
    if (inField && !(saveEdit || e.drawingUndo || (undoKey && !textEntry) || (ctrl && !e.altKey && (kz === 'tab' || kz === 'w')))) return;
    const k = e.key;
    const lower = k.length === 1 ? k.toLowerCase() : k;
    if (ctrl) {
      if (ed.drag) {
        // mid-drag: Ctrl+Z cancels the drag instead of rewriting history under it
        e.preventDefault();
        if (lower === 'z' || lower === 'y') ed.cancelDrag();
        return;
      }
      const shift = e.shiftKey;
      if (lower === 'Tab') { e.preventDefault(); this.tabs.cycle(shift ? -1 : 1); return; }
      if (lower === 'w' && !this.embedLive()) { e.preventDefault(); this.tabs.close(); return; }
      const map = {
        n: () => this.newDoc(), o: () => this.open(), s: () => (shift ? this.saveAs() : this.save()),
        z: () => (shift ? this.history.redo() : this.history.undo()), y: () => this.history.redo(),
        c: () => this.copy(false), x: () => this.copy(true), v: () => (shift ? ed.flipSelection('v') : this.paste()),
        a: () => ed.selectAll(), d: () => this.duplicate(), e: () => this.ui.showExport(),
        h: () => shift && ed.flipSelection('h'), k: () => shift ? this.cleanStructure() : this.ui.showNamingWorkbench(),
        i: () => this.ui.showImportSmiles(), f: () => this.ui.showNameLookup(),
        '=': () => ed.zoomBy(1.25), '+': () => ed.zoomBy(1.25), '-': () => ed.zoomBy(0.8), '0': () => ed.fit(), '1': () => ed.setZoom(1),
        j: () => this.copyOle(), r: () => {}, p: () => {}, g: () => {}, u: () => {}, l: () => {},
      };
      const fn = map[lower];
      if (fn) { e.preventDefault(); fn(); }
      return;
    }
    if (k === 'F1') { e.preventDefault(); this.ui.showShortcuts(); return; }
    if (k === 'F5') { e.preventDefault(); return; }
    // Space / Enter on a button the keyboard went to (toolbar, menu bar, tabs)
    // press it instead of panning the canvas; a button focus came back to
    // after a mouse pick (a menu, a dialog) leaves the keys to the canvas
    if ((k === ' ' || k === 'Enter') && e.target instanceof Element && e.target !== ed.svg && e.target === this.kbdFocus && e.target.closest('button, a[href], summary, [role="button"], [role="tab"], [role="menuitem"]')) return;
    if (k === ' ' || e.code === 'Space') { e.preventDefault(); if (!ed.spaceDown) { ed.spaceDown = true; ed.svg.classList.add('panning'); } return; }
    if (k === 'Escape') {
      e.preventDefault();
      if (ed.drag) { ed.cancelDrag(); return; }
      if (ed.hasSelection()) { ed.clearSelection(); return; }
      ed.setTool(this.selectTool());
      this.ui.syncTool();
      return;
    }
    if (ed.hover && ed.hoverKey(e)) { e.preventDefault(); return; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); ed.deleteSelection(); return; }
    if (k.startsWith('Arrow') && ed.hasSelection()) {
      e.preventDefault();
      const s = e.shiftKey ? 10 : 1;
      const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[k];
      ed.nudge(d[0], d[1]);
      return;
    }
    if (e.altKey) return;
    const toolKeys = {
      // (V: the way of selecting last chosen in its slot, frame or lasso)
      v: this.selectTool(), e: { kind: 'erase' }, '1': { kind: 'bond', variant: 'single' }, '2': { kind: 'bond', variant: 'double' },
      '3': { kind: 'bond', variant: 'triple' }, w: { kind: 'bond', variant: 'wedge' }, h: { kind: 'bond', variant: 'hashw' },
      z: { kind: 'chain' }, b: { kind: 'ring', size: 6, aromatic: true }, '4': { kind: 'ring', size: 4 }, '5': { kind: 'ring', size: 5 },
      '6': { kind: 'ring', size: 6 }, '7': { kind: 'ring', size: 7 }, '8': { kind: 'ring', size: 8 }, t: { kind: 'text' }, a: { kind: 'arrow', variant: 'arrow' },
    };
    const t = toolKeys[lower];
    if (t) { e.preventDefault(); ed.setTool(t); this.ui.syncTool(); }
  }

  bindDrop() {
    const wrap = document.getElementById('canvasWrap');
    // browser fallback (the desktop host delivers paths via OnFileDrop)
    wrap.addEventListener('dragover', (e) => { e.preventDefault(); });
    wrap.addEventListener('drop', async (e) => {
      e.preventDefault();
      if (backend.desktop) return;
      const files = [...e.dataTransfer.files];
      if (!files.length || !this.tabs.available()) return;
      const data = [];
      for (const f of files) {
        try { data.push(await readBrowserFile(f)); }
        catch (error) { this.ui.toast(`无法读取 ${f.name}：${error.message || error}`, 'err'); }
      }
      await this.openFileBatch(data);
    });
  }

  onToolChange() { this.ui?.syncTool(); }
  onPointerMove() { this.ui?.onPointer(); }
}

export const app = new App();
window.__app = app;
app.init();
export { BOND_TOOLS, PRESETS, matchPreset, analyze };
