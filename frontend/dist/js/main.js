import {syncArrowFocus} from './arrow-intent.js';
import {runBinding,touchRecent} from './workspaces.js';
import {stepStructure} from './fragment-step.js';
import {repeatTurn} from './orientation-view.js';
import {navigateTarget,releaseTarget} from './drawing-navigation.js';
import {commitLayout,replaceMolecule} from './live-route.js';
import {selectionDeletion,cutProblem} from './cut-integrity.js';
import {svgWithFont} from './svg-outline.js';
import {isRdfile,readRdfile} from './reaction-rdf.js';
import {queryFileOnly} from './mdl-query.js';
import { imageWithGraph } from './image-graph.js';
import { addSnapshot } from './document-history.js';
import { chemicalRecord,chemicalField } from './record-declarations.js';
import { officeOptions, officeData, officeWriteText, officeDrawingText, sameOfficeContent } from './office-copy.js';
import { openEnvelope, insertionOmissions, nativeText, parseDrawingText, recoveryText, clipboardText } from './native-file.js';
import { encodeExchange,smilesRecords,exchangeFormats,prepareExchangeCheck,chemicalLoss,exportConcern } from './exchange.js';
import { tr, initLanguage, localizeShell, paren, quoted, listSep, commaSep, clauseSep, gap, wordSpace } from './i18n.js';
import { applyAppearance } from './appearance.js';
import { hasInchi, prepareInchi, prepareChemFile } from './inchi-input.js';
// Application controller: document lifecycle, files, clipboard, styles.

import { Doc, History, docBounds, FORMAT, MAX_RECORDS, MAX_RECORD_NAME, MAX_KEY, MAX_VALUE, MAX_FIELDS, CHECK_KINDS, mergeRecordData, recordName, fieldValue } from './model.js';
import { Editor, BOND_TOOLS } from './editor.js';
import { carryViewHistory } from './view-zoom.js';
import {selectedAtomKey} from './hotkeys.js';
import {duplicateScope,duplicateOrigin} from './duplicate-captions.js';
import { nudgeTilt, setTiltMode } from './perspective-edit.js';
import { UI, retainedStereoNotice } from './ui.js';
import { isSolvateField, recordSolvate, conflictingSolvateRecord } from './solvate.js';
import { isPtGeometryField, isGeometryCentre, ptGeometryAt } from './pt-geometry.js';
import { isDeclarationField, declaredScopes, declarationSignature, declarationExportReason } from './record-declarations.js';
import { backend, checkDocumentSize, readBrowserFile, saveReceipts } from './backend.js';
import * as RDK from './rdkit.js';
import {projectionNotices} from './projection-review.js';
import { presetById, makeStyle, matchPreset, PRESETS } from './styles.js';
import {arrangeEta5} from './eta5-display.js';
import {arrangeHydrate} from './hydrate-display.js';
import {SOLVATE_FIELD} from './solvate.js';
import { parseChemText, fileFormatChoice, addMolToDoc, identifiers, separateFragments, cipLabels, checkSdfFields, SdfFieldLoss } from './io.js';
import { containsReaction, reactionDrawing, rxnDrawing } from './reaction-input.js';
import { smilesLines } from './smiles-record.js';
import { continueReaction } from './route-grow.js';
import { cdxmlDrawing } from './cdxml-reader.js';
import { parseMolfile, isCountsLine } from './molfile.js';
import { exportScope, exportGeometry, emptyScope, makeSvg, outlinedSvg, makePdf, pdfFontNotice, makePng, makeTiff, makeEmf, makeMol, makeCdxml, makeCdx, makeSmiles, staleInExport, molStyleLosses, styleLossText, openStereoGroupChecks } from './exporter.js';
import { identityFields, makeSrc, trackRecords, dropStale, trackedProp, exportRecord, userSrc, backfillSmiles } from './identity.js';
import { analyze, atomKind, summarize, formulaText } from './chem.js';
import { abbrCoords } from './abbrcoords.js';
import { guardExpansion } from './abbr-contract.js';
import { buildScene, layoutText } from './render.js';
import { placementBatch, updatePlacedName } from './name-layout.js';
import { atomsBox, textBox, arrowBox, graphicBox, unionOf, packBlocks, findFreeSpot } from './arrange.js';
import { moveGraphic, transformGraphic, graphicPoints } from './graphics.js';
import { groupSelection, ungroupSelection } from './graphic-tools.js';
import { v, debounce, median, deepClone, inBox, fmt } from './util.js';
import { recoveryStore, newSessionId, recoveryTime } from './recovery.js';
import { Namer, namingGroups, namingTargets } from './namer.js';
import { nameReason } from './naming-diagnostics.js';
import { nameStale, nameRuleCheckPending, nameSolvateDeclaration, nameMadeNow, fillNameSmiles } from './identity.js';
import { NAMING_VERSION } from './naming.js';
import { cleanDocument } from './cleanup.js';
import { endPlace, setEnd } from './label-ends.js';
import { viewIndex } from './perspective.js';
import { scaleArtworkFragment } from './artwork.js';
import { labelPlaces, hidesNeighbours, sideHidden } from './label-places.js';
import { objectsOn } from './cleanup-objects.js';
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
const identityBudgets=new WeakMap();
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
// A MOL/SD title can start with a brace, an XML declaration or even
// the name of a container format. Check the fourth line before using
// the first character to guess a file type.
const molHeader = text => typeof text==='string' && isCountsLine(text.split(/\r\n?|\n/,4)[3]);
// the selection as a string, to tell whether it is still the same one
// Ignore a common translation, but invalidate repeated spacing after a
// change to geometry, identity, labels or styling. Coordinates are in pt.
function duplicateShape(f){
  const p=f.atoms?.[0]||f.texts?.[0]||f.arrows?.[0]||f.graphics?.[0];
  const x=p?.x??p?.x1??0,y=p?.y??p?.y1??0;
  return JSON.stringify(f,(k,v)=>typeof v==='number' && /^[xy][12]?$/.test(k)?
    +(v-(k[0]==='x'?x:y)).toFixed(5):v);
}
const selectionKey = (ed) => ['atoms', 'bonds', 'texts', 'arrows', 'graphics'].map((k) => [...ed.sel[k]].sort((a, b) => a - b).join(',')).join('|');
// wedge and hashed-wedge bonds of a document (the one-time R/S hint)
const wedgeCount = (doc) => { let n = 0; for (const b of doc.bonds.values()) if (b.stereo === 'wedge' || b.stereo === 'hashw') n++; return n; };

import { Updates, APP_VERSION } from './updates.js';
import { watchErrors } from './errors.js';

export class App {
  constructor() {
    this.settings = loadSettings();
    this.updates = new Updates(this);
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
    this.autosave = debounce(() => this.writeAutosave(this.tabs.active, {automatic:true}), 1500);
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
    applyAppearance(this);
    watchErrors(this);
    await initLanguage();
    this.tabs.localizeTitles();
    localizeShell();
    this.editor = new Editor(this, document.getElementById('canvasWrap'));
    this.ui = new UI(this);
    this.ui.build();
    this.tabs.render();
    this.editor.onSelectionChange = () => { this.ui.onSelection(); this.refreshInfo(); };
    this.editor.onViewChange = () => this.ui.onView();
    this.editor.onHoverChange = () => this.ui.onHover();
    this.editor.setTool({ kind: 'bond', variant: 'single' });
    const initial = { doc:this.doc, zoom:this.editor.zoom, ...this.editor.pan };
    requestAnimationFrame(() => {
      // A file open, dock or user zoom may win the race with the first frame.
      // Never overwrite the newer view with the initial blank canvas.
      const ed = this.editor;
      if (this.doc === initial.doc && !this.docEpoch && ed.zoom === initial.zoom &&
          ed.pan.x === initial.x && ed.pan.y === initial.y && !document.documentElement.dataset.analysisDock) {
        ed.zoom = ed.comfortableZoom();
        ed.centerOn({ x: 0, y: 0 });
      }
      this.editor.render();
      this.ui.refresh();
      // the keyboard starts on the canvas (drawing is the main task)
      if (document.activeElement === document.body) this.editor.svg.focus({ preventScroll: true });
    });
    this.bindKeys();
    this.bindDrop();
    this.updateTitle();
    setInterval(() => { this.recoveryBeat(); this.flushRecovery(); }, 20 * 1000);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.flushRecovery();});
    window.addEventListener('pagehide',()=>this.flushRecovery());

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
    }).catch(() => this.ui.toast(tr('化学引擎未能加载，规范 SMILES、InChI 和整理结构等功能不可用'), 'err'));
    const desktop = await backend.ready();
    this.ui.setDesktop(desktop);
    if (desktop && this.settings.darkMode === true) backend.setWindowTheme(true);
    if (desktop) {
      backend.on('app:beforeclose', () => this.requestClose());
      backend.onFileDrop((paths, x, y) => this.openPaths(paths, this.dropPoint(x, y)));
      const emb = await backend.embedState();
      if (emb?.Active) this.startEmbedded(emb);
      else {
        let f = await backend.startupFile();
        if (f && f.Text) {
          // SMILES and some MOL/SDF records require RDKit. Native documents
          // can open immediately, including when the engine fails to load.
          if (!/\.(chemdoc|json)$/i.test(f.Name)) await engineLoaded;
          try { f = await prepareChemFile(f); }
          catch (e) { this.ui.toast(tr('无法打开 {0}：{1}', f.Name, e.message || e), 'err'); f = null; }
          // A dialog or a pending tab close may have started while the file
          // or WASM was loading. Resume after it finishes, keeping later edits.
          if (f) await new Promise(resolve => {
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
    if (!this.embed) this.startupRecovery = this.offerRecovery(); // not while editing an object of Word / PowerPoint
    if (!this.embed && backend.desktop) setTimeout(() => this.ui.offerStartupSettings(), 1200);
    if (!this.embed && backend.desktop) this.updates.init();
    // an earlier Word / PPT diagnosis that did not finish was cleaned up: say so
    if (!this.embed && backend.desktop) {
      setTimeout(async () => {
        const st = await backend.officeDiagState();
        if (st?.Running) this.ui.watchDiag(st.RunID);
        else if (st?.Notice) this.ui.toast(st.Notice, 'info', st.Dir ? { label: tr('查看'), run: () => this.ui.showOfficeDiag() } : null, 15000);
      }, 2500);
    }
  }

  // ------------------------------------------------------------ document state
  replaceDoc(doc, fromHistory = false) {
    if (!fromHistory) { this.editor?.finishEditing(false); this.editor?.cancelDrag(); }
    // identity fields of records read from files (or older documents) are
    // tied to the structures as they are now (their SMILES follow in the
    // background, also once RDKit has loaded)
    const tracked=!fromHistory&&trackRecords(doc);
    if (fromHistory) carryViewHistory(this.doc,doc);
    else this.docEpoch = (this.docEpoch || 0) + 1; // only opening or replacing the drawing starts a new session
    this.doc = doc;
    if (!fromHistory) this._wedges = { epoch: this.docEpoch, n: wedgeCount(doc) }; // (see stereoHintOnce)
    if (!fromHistory) { this.backfillIdentity(); this.computeStereo(); }
    this.editor.clearSelection(false);
    this.editor.hover = null;
    this.editor.requestRender();
    this.ui.refresh();
    if (!fromHistory) { this.history.clear(); this.noteRecordMix(false); this.newRecoverySession(); }
    // Older native files may omit the provenance needed to detect stale
    // chemical fields. Preserve it and let the user split the open drawing.
    if(tracked&&this.identityBudget(doc).error)
      this.ui.toast(tr('已保留原始字段。补充结构追踪信息后图稿超出保存限额，请先拆分图稿。'),'err',null,12000);
    // (the naming results of the document before: their notices go, and so
    // does what 上次命名结果 would show)
    if (!fromHistory) { this.lastNaming = null; this.dropNamingNotices(); }
  }

  // fill in the SMILES of tracked records of the open document, a little at a time
  backfillIdentity() {
    const doc = this.doc;
    if (doc) backfillSmiles(doc, () => this.doc === doc,n=>this.allowIdentity(doc,n));
  }

  // Several idle jobs may share one revision. Measure it once, then deduct
  // each optional RDKit cache entry before any job writes to that revision.
  identityBudget(doc) {
    const version=doc.version,office=this.embedLive(),limits=this.history?.limits;
    let budget=identityBudgets.get(doc);
    if(budget&&budget.version===version&&budget.office===office&&budget.limits===limits)return budget;
    budget={version,office,limits,left:Infinity};
    const options={limits,onSpace:n=>{budget.left=Math.min(budget.left,n);}};
    try{
      nativeText(doc,undefined,options);
      if(office)officeDrawingText(doc,undefined,options);
    }catch(e){budget.error=e;budget.left=0;}
    identityBudgets.set(doc,budget);
    return budget;
  }

  allowIdentity(doc,n) {
    if(this.doc!==doc||this.history?.pending)return false;
    const budget=this.identityBudget(doc);
    if(n>budget.left)return false;
    budget.left-=n;
    return true;
  }

  checkEdit(p){return commitLayout(this,p);}

  // kind: 'edit' (a committed change), 'undo' or 'redo'
  onDocChanged(kind) {
    if(kind!=='edit'&&this.history.hidden){this.history.hidden=null;this.editor.requestRender();}
    this.editSeq++;
    const em = this.embed, seq = this.editSeq;
    if (em) {
      delete em.delivery;
      em.syncRetries = 0;
      if (em.closing && !em.ended) em.manualReview = true;
      if (!em.orphaned && !em.broken && !em.ended) backend.embedAdvance(em.session, seq);
    }
    this.tabs.active.recoveryClosed = false;
    this.dirty = this.history.savedMark !== this.history.position();
    this.updateTitle();
    this.stereoLabels = null;
    this.refreshInfo();
    if (this.dirty) this.autosave();
    else {
      this.autosave.cancel?.();
      // An undo to the original mark can revoke the host's last working
      // copy. Replace its backup now, even though the tab looks clean.
      if (this.needsRecovery(this.tabs.active)) this.writeAutosave();
      else if (this.tabs.active.downloadSession === this.recSession) this.writeAutosave(this.tabs.active, {download:true});
      else this.dropSessionRecovery();
    }
    if (this.embedLive() && !em.ended && !em.broken && !em.manualReview) this.embedSyncSoon(0);
    this.editor.dropStale();
    syncArrowFocus(this.editor,kind);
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
    const state = this.documentState();
    this.ui.toast(tr('可在“视图 → 结构显示 → 显示 R/S、E/Z 标记”中查看构型'), 'info', {
      label: tr('显示标记'), run: () => {
        if (this.documentCurrent(state) && !this.ui.editLocked && !this.history.pending && !this.editor.drag &&
            !this.doc.settings.showStereo && wedgeCount(this.doc)) this.ui.toggleSetting('showStereo');
      }
    }, 10000, { dismiss: tr('关闭'), owner: state.doc, revision: state.version });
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
    const nm = (r) => quoted(doc.records.get(r).name || tr('未命名记录'));
    const lost = m.others.reduce((s, r) => s + doc.records.get(r).props.length, 0);
    // the button acts only while that structure still joins those records
    const act = () => {
      const still = this.doc === doc ? doc.mixedRecords(m.atoms.filter((id) => doc.atoms.has(id))) : [];
      if (!still.length) { this.ui.toast(tr('该结构已无记录冲突'), 'info'); return; }
      this.resolveMixed(still[0].atoms);
    };
    this.ui.toast(tr('连到了另一条记录：导出时只写{0}{1}', nm(m.main), lost ? tr('，{0}的 {1} 个字段将不导出', m.others.map(nm).join(listSep()), lost) : ''), 'info', { label: tr('合并记录…'), run: act }, 15000, {owner:doc, revision:doc.version});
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
    else if(this.embed)this.ui?.updateEmbedStatus?.();
    backend.setTitle(`${this.fileName}${this.dirty ? ' *' : ''} — ${APP_NAME}`);
    this.ui?.setDocName(this.fileName, this.dirty);
    backend.setDirty(this.tabs ? this.tabs.dirty() : this.dirty);
    this.tabs?.render();
  }

  // ------------------------------------------------------------ autosave / recovery
  // While the drawing has unsaved changes a copy is written shortly after each
  // edit; every 10 minutes of editing starts a new copy, so earlier states stay
  // too. A confirmed save removes the drawing's copies. A browser can
  // only request a download, so retain its latest edit in the rolling
  // slot until it is superseded. Choosing “不保存” keeps the copies,
  // marked, in 文件 → 历史与恢复 → 恢复未保存的绘图.
  // copies are written one after another; resolves to fn's result (undefined
  // after a failure, which is reported once until a write succeeds again)
  recTask(fn, owner = null) {
    const doc = owner?.doc, session = owner?.recSession;
    const run = this.recQueue.then(fn);
    this.recQueue = run.then(() => {}, (e) => {
      if (this.recFailed) return;
      this.recFailed = true;
      const current = () => owner && this.tabs?.active === owner && this.doc === doc && owner.doc === doc &&
        owner.recSession === session && !owner.recoveryClosed && !this.embedLive();
      const action = e?.code === 'recovery.quota' && current() ? {
        label: tr('另存为副本'), run: () => { if (current()) return this.saveAs(); }
      } : null;
      this.ui?.toast(tr('自动备份失败：{0}', e?.message || e), 'err', action, 8000, {owner:action ? doc : null});
    });
    return run.catch(() => undefined);
  }

  newRecoverySession() { this.recSession = newSessionId(); this.recCur = null; }

  // a copy that another window of the program is still updating
  recoveryLive(m, protect = false) {
    // A retry can announce the interrupted window straight away. Never
    // loosen retention or deletion checks on the strength of that hint.
    return m.inst && m.inst !== this.recInstance && (protect || m.inst !== this.interruptedWindow) &&
      m.state === 'open' && Date.now() - Math.max(m.t, m.beat || 0) < RECOVERY_LIVE;
  }

  // Store a recovery copy without evicting unrelated drawings.
  async putCopy(meta, json, previous = null) {
    checkDocumentSize(json);
    // Never evict other unsaved drawings to retry a failed write. Normal
    // retention limits apply only after a successful recovery snapshot.
    return recoveryStore.put(meta, json, {previous});
  }

  // Saved history position and Office receipt are independent. The host
  // can have an intervening revision, even after undoing the entire edit.
  needsRecovery(t) {
    return t.dirty || (t === this.tabs.active && this.embedLive() && t.editSeq > this.embedWrittenSeq);
  }

  // Continuous edits can keep resetting the debounce timer. Capture
  // only committed states, including when leaving the application.
  flushRecovery() {
    for(const t of this.tabs.items){
      if(this.needsRecovery(t)&&!t.recoveryClosed)this.writeAutosave(t,{automatic:true});
    }
  }

  // A long drag or newly inserted text can already have changed the live
  // Doc. History retains the exact committed drawing from before the edit.
  // Use it directly, including on pagehide, without touching the undo stack
  // or reconstructing large spectra. A preview with no snapshot must wait.
  writeAutosave(owner = this.tabs.active, {automatic=false, download=false, submitted=null} = {}) {
    if (owner.recoveryClosed || (download
      ? owner.dirty || owner.downloadSession !== owner.recSession || this.embedLive() || recoveryStore.onDisk
      : !this.needsRecovery(owner))) return Promise.resolve();
    const sequence=owner.editSeq, session=owner.recSession, name=owner.fileName;
    const pending=owner.history.pending;
    if(!submitted&&!pending?.snap&&(pending||owner===this.tabs.active&&this.editor?.drag)){
      if(owner===this.tabs.active)this.autosave();
      return Promise.resolve();
    }
    const version=pending?.version??owner.doc.version;
    // A timer, tab switch and pagehide often refer to the same committed
    // drawing. Skip only automatic requests. An explicit discard always
    // verifies a fresh write, including when its previous copy disappeared.
    const queued=owner.queuedRecovery;
    const sameTail=automatic&&queued?.automatic&&queued.session===session&&queued.tail===this.recQueue;
    if(sameTail&&queued.sequence===sequence&&queued.version===version&&queued.name===name)return queued.promise;
    if(automatic&&!queued&&!owner.recoveryDropping&&owner.recCur?.session===session&&
       owner.recCur.state==='open'&&owner.recCur.name===name&&owner.recoverySeq===sequence&&
       owner.recoveryVersion===version)return Promise.resolve(true);
    // Snapshot synchronously. A different tab or an in-progress drag can
    // own the editor by the time the storage queue reaches this request.
    const data={session,sequence,version,name};
    if(submitted){
      // The exact, already validated native bytes sent to the browser.
      data.json=submitted.json;data.counts=submitted.counts;
    }else{
      try{
        const d=pending?JSON.parse(pending.snap):owner.doc.toJSON();
        data.json=recoveryText(d);
        data.counts={atoms:d.atoms.length,texts:d.texts.length,arrows:d.arrows.length+(d.graphics?.length||0)};
      }catch(e){
        return this.recTask(()=>{throw e?.integrity?e:Error(tr('无效的备份'));},owner);
      }
    }
    // On slow storage retain the latest waiting revision for this tab.
    // Never cross another operation, especially a deletion, save or restore.
    if(sameTail&&!queued.started){Object.assign(queued,data);return queued.promise;}
    const request={...data,automatic};
    request.promise=this.recTask(async () => {
      request.started=true;
      const {session,sequence,version,name,json,counts}=request;
      const now = Date.now();
      let meta = owner.recCur;
      const reuse = download || meta?.state === 'download';
      let fresh = !meta || meta.session !== session || (!reuse && now - meta.t0 > RECOVERY_STEP);
      const previous = fresh ? null : meta;
      if (fresh) meta = { id: `${session}_${now.toString(36)}`, session, t0: now };
      else if (reuse) meta = { ...meta, t0: now };
      // Different commits may have the same millisecond, counts and size.
      meta = { ...meta, revision: (meta.revision || 0) + 1, t: now, beat: now, inst: this.recInstance, name, ...counts, size: json.length, state: download ? 'download' : 'open' };
      try {
        meta = await this.putCopy(meta, json, previous) || meta;
      } catch (e) {
        if (!e?.recoveryConflict) throw e;
        // A restore may have reused the path, even within this same edit
        // session. Preserve that copy and start a separate rolling series.
        fresh = true;
        meta = {...meta, id: session+'_'+newSessionId(), revision: 1, t0: now};
        meta = await this.putCopy(meta, json, null) || meta;
      }
      // Cancelling a gesture restores a different Doc instance in this
      // same session. A later commit gets its own, higher edit sequence.
      if (owner.recSession === session) {
        owner.recCur=meta;owner.recoverySeq=sequence;owner.recoveryVersion=version;
      }
      this.recFailed = false;
      // The new body must be durable before removing any earlier revisions.
      if (download) await this.cleanSavedSession(session, meta.id);
      if (fresh) await this.pruneRecovery();
      return true;
    }, owner);
    request.tail=this.recQueue;
    owner.queuedRecovery=request;
    request.promise.then(()=>{if(owner.queuedRecovery===request)delete owner.queuedRecovery;});
    return request.promise;
  }

  // while a drawing stays unsaved, its copy is marked as being in use now and
  // then, so another window does not offer it as left over from a crash
  recoveryBeat() {
    for (const owner of this.tabs.items) {
      const meta = owner.recCur;
      if (!meta || !this.needsRecovery(owner) || owner.recoveryClosed || meta.session !== owner.recSession || Date.now() - (meta.beat || 0) < RECOVERY_BEAT) continue;
      this.recTask(async () => {
        if (owner.recCur !== meta || !this.tabs.owns(owner) || owner.recoveryClosed) return;
        const m = { ...meta, beat: Date.now() };
        try {
          // A browser without IndexedDB publishes a fresh physical record
          // on resume so an expired dialog cannot delete the new heartbeat.
          const saved = await recoveryStore.put(m, '', { heartbeat: true, previous: meta });
          if (owner.recCur === meta) owner.recCur = saved || m;
        } catch {
          // A missing copy cannot be repaired by a metadata-only heartbeat.
          // Queue a new snapshot of the latest committed drawing.
          if (owner.recCur === meta && this.tabs.owns(owner) && !owner.recoveryClosed) {
            owner.recCur = null;
            delete owner.recoverySeq;
            this.writeAutosave(owner);
          }
        }
      });
    }
  }

  // drop copies past the limits (never the one being written, nor another
  // window's); returns the rest
  async pruneRecovery() {
    const keep = [], per = new Map(), now = Date.now();
    let reload = false;
    for (const m of await recoveryStore.list()) {
      const n = per.get(m.session) || 0;
      const protect = m.unindexed || !recoveryStore.unchanged(m) || this.tabs.items.some((t) => t.recCur?.id === m.id) || this.recoveryLive(m, true);
      if (!protect && (now - m.t > RECOVERY_DAYS * 864e5 || keep.length >= RECOVERY_KEEP || n >= RECOVERY_PER_DOC)) {
        if (await recoveryStore.change(m).catch(() => false)) continue;
        reload = true;
      }
      keep.push(m);
      per.set(m.session, n + 1);
    }
    return reload ? recoveryStore.list() : keep;
  }

  recoveryList() { return this.recTask(() => this.pruneRecovery()).then((l) => l || []); }

  recoveryDoc(id) { return recoveryStore.get(id); }

  recoveryPreview(meta) { return recoveryStore.readObserved(meta); }

  recoveryInUse(meta) {
    return this.tabs.items.some(t => t.recSession === meta.session || t.recCur?.id === meta.id) ||
      this.recoveryLive(meta, true);
  }

  // Check both this window's ownership and the storage revision. An old
  // dialog cannot remove a newly refreshed backup, even with the same ID.
  deleteRecovery(meta) {
    return this.recTask(() => !this.recoveryInUse(meta) && recoveryStore.change(meta));
  }

  // the drawing's copies: state 'discarded' when the user chose not to save it
  markRecovery(state, session = this.recSession) {
    return this.recTask(async () => {
      for (const m of await recoveryStore.list()) {
        if (!m.unindexed && m.session === session && recoveryStore.owned(m) && (!m.inst || m.inst === this.recInstance) && m.state !== state)
          await recoveryStore.change(m, { state });
      }
    });
  }

  async cleanSavedSession(session, keepID = null) {
    // An ID can be reused between listing and cleanup. Leave a
    // changed row for the next list, never retry against its new owner.
    for (const m of await recoveryStore.list()) {
      if (m.id !== keepID && !m.unindexed && m.session === session && recoveryStore.owned(m) && (!m.inst || m.inst === this.recInstance))
        await recoveryStore.change(m);
    }
  }

  // after confirmed saving: the file holds everything the copies had
  dropSessionRecovery(owner = this.tabs.active) {
    const session = owner.recSession;
    owner.recCur = null;
    const drop=owner.recoveryDropping={};
    return this.recTask(async () => {
      try{
        await this.cleanSavedSession(session);
      }finally{
        // Also invalidate prior receipts after a partial deletion.
        if(owner.recoveryDropping===drop)delete owner.recoveryDropping;
        if(owner.recSession===session){owner.recCur=null;delete owner.recoverySeq;delete owner.recoveryVersion;}
      }
    });
  }

  // not saving: flush the latest state into the copies, which stay listed
  async keepDiscarded({interactive=false}={}) {
    const owner=this.tabs.active, session=owner.recSession, state=this.documentState();
    const stillCurrent=()=>this.tabs.active===owner&&owner.recSession===session&&this.documentCurrent(state);
    this.autosave.cancel?.();
    const saved=await this.writeAutosave(owner);
    if(!stillCurrent())return false;
    if(!saved){
      // A failed final write must not silently turn an older backup into a
      // receipt for the changes the user is about to discard. A host which
      // has already closed its object cannot wait for an interactive dialog.
      if(!interactive||this.ui.modal||this.embed?.ended)return false;
      const locked=this.ui.editLocked;
      if(locked)this.ui.unlockEditing();
      let discard;
      try{discard=await this.ui.confirmUnprotectedClose(owner.fileName);}
      finally{if(locked&&!this.embed?.ended)this.ui.lockEditing(tr('正在关闭…'));}
      if(!discard||!stillCurrent()||this.embed?.ended)return false;
    }else await this.markRecovery('discarded',session);
    if(!stillCurrent())return false;
    owner.recoveryClosed=true;
    return true;
  }

  // 1.0.5 and earlier kept one copy in local storage; moved into the list
  // (left in place, without complaint, if it cannot be stored)
  async migrateAutosave() {
    try {
      const source = localStorage.getItem(AUTOSAVE_KEY);
      if (!source) return;
      const a = JSON.parse(source);
      if (!a || typeof a !== 'object') return;
      if (a.saved !== true && !await recoveryStore.importLegacy(a)) return;
      // A slower write must not discard a different, newer source.
      if (localStorage.getItem(AUTOSAVE_KEY) === source) localStorage.removeItem(AUTOSAVE_KEY);
    } catch { /* preserve unrecognized data and failed migrations */ }
  }

  // at startup: copies left by a run that ended without saving or an answer
  // (crash, power cut) are announced once; all copies stay in the File menu.
  // A copy that was still being updated moments ago may belong to another
  // window – or to a run that has just crashed: look again once it would have
  // been updated, and announce it if it was not.
  async offerRecovery() {
    try {
      this.interruptedWindow = await recoveryStore.identifyWindow(this.recInstance);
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
    this.ui.toast(list.length > 1 ? tr('发现 {0} 份未保存的绘图（最近 {1}）', list.length, when) : tr('发现未保存的绘图（{0}）', when), 'info', { label: tr('查看…'), run: () => this.ui.showRecovery() }, 15000);
    await this.recTask(async () => { for (const m of list) await recoveryStore.change(m, { prompted: true }).catch(() => {}); });
  }

  async restoreRecovery(meta) {
    if (this.ui.editLocked) return false;
    const state = this.startDocumentRead();
    let doc;
    try {
      const body = await recoveryStore.readObserved(meta);
      if (body == null) {
        if (this.documentReadCurrent(state) && !this.ui.modal) await this.ui.showRecovery?.();
        this.ui.toast(tr('备份已更改，请重新选择。'), 'info', null, 5000, { modal: this.ui.modal });
        return false;
      }
      doc = Doc.fromJSON(parseDrawingText(body));
    } catch (e) {
      // unreadable JSON: say so instead of quoting the parser
      this.ui.toast(e instanceof SyntaxError ? tr('备份已损坏，无法打开') : tr('无法打开备份：') + (e.message || e), 'err');
      return false;
    }
    if (!this.documentReadCurrent(state)) return false;
    if (!this.tabs.create({ doc, name: meta.name || tr('未命名（已恢复）') })) return false;
    this.filePath = '';
    this.fileName = meta.name && meta.name !== '未命名' ? meta.name : tr('未命名（已恢复）');
    this.setDirty(true);
    this.updateTitle();
    // the restored drawing is unsaved again: give it its own copy right away
    // (the one it came from may be gone, e.g. after saving the previous drawing)
    const clone = this.tabs.active;
    const protectedSource = this.recoveryInUse(meta);
    await this.writeAutosave(clone);
    // Restoring an open drawing is a read-only clone, even in this window.
    // Leave the original available if the clone's own backup could not be
    // saved, or if a different window has updated the row in the meantime.
    if (!protectedSource && !meta.unindexed && clone.recCur) {
      await this.recTask(() => !this.recoveryInUse(meta) &&
        recoveryStore.change(meta, { state: 'restored', prompted: true }).catch(() => false));
    }
    this.ui.toast(meta.unindexed?tr('已恢复绘图，请另存为文档'):tr('已恢复 {0} 的备份，请保存文档', recoveryTime(meta.t)), 'ok');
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
      try {
        doc=Doc.fromJSON(parseDrawingText(st.Doc));
        // Keep a non-standard object available for Save a copy, without
        // accepting its private sections for writeback to the host.
        if(doc.notebook.length||doc.regions.length||doc.routePlans?.length||doc.dataGroups.length)em.privateData=em.broken=true;
      } catch { em.broken = true; }
    }
    this.replaceDoc(doc || this.freshDoc());
    this.filePath = '';
    this.fileName = this.embedName();
    this.setDirty(false);
    this.updateTitle();
    this.embedSyncSoon?.cancel?.();
    // A normal commit can be followed immediately by File > Save in the
    // container. Coalesce commits from the same turn and drain only the
    // latest waiting edit after a slow bridge call. Reserve the longer
    // delay for retries, without keeping a backlog of obsolete payloads.
    let timer, running = false, again = false;
    const schedule = (delay = 400) => {
      schedule.cancel();
      timer = setTimeout(async () => {
        if (this.embed !== em) return;
        if (running) { again = true; return; }
        running = true;
        try { await this.embedSync(); }
        finally {
          running = false;
          if (again && this.embed === em) schedule(0);
        }
      }, delay);
    };
    schedule.cancel = () => { clearTimeout(timer); again = false; };
    this.embedSyncSoon = schedule;
    backend.on('embed:state', () => this.refreshEmbed());
    backend.on('embed:close', () => this.closeEmbedded(true));
    this.ui.setEmbedded(em);
    const view = () => {
      if (!this.doc.isEmpty()) { this.editor.fit(40,false); return; }
      this.editor.zoom = this.editor.comfortableZoom();
      this.editor.centerOn({ x: 0, y: 0 });
      this.editor.render();
    };
    view();
    this.editor.afterInitialLayout(view); // again once the window has its size
    backend.embedReady(); // the window may appear now
  }

  // "文档1 中的结构式"
  embedName() {
    const em = this.embed;
    const d = (em.hostDoc || '').split(/[\\/]/).pop().trim();
    return tr('{0} 中的结构式', d || em.hostApp || tr('Office 文档'));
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
    let reason;
    const json=officeWriteText(doc,e=>{reason=e.message;});
    if(json===null){
      if(!this.embedPrivateWarned)this.ui.toast(reason||tr('对象含有独立图稿数据，未写回 Office。请另存一份。'),'err',null,8000);
      this.embedPrivateWarned=true;
      return null;
    }
    this.embedPrivateWarned=false;
    let emf = null;
    try { emf = doc.isEmpty() ? new Uint8Array(0) : makeEmf(doc, exportScope(this, false), { mono: !doc.settings.atomColors }); } catch { emf = null; }
    if (!emf) {
      if (!this.embedEmfWarned) { this.embedEmfWarned = true; this.ui.toast(tr('预览生成失败，文档未更新'), 'err', null, 8000); }
      return null;
    }
    this.embedEmfWarned = false;
    return { json, emf };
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
    if (!ready && !quiet) this.ui.toast(tr('化学引擎未就绪，无法核对旧名称。文档未更新'), 'err');
    return ready;
  }

  // A boolean returned through an await cannot approve the caller's later
  // drawing. Keep the exact state and permitted old names as a receipt, then
  // check it synchronously beside every payload/send (including queued close).
  embeddedWriteState(em) {
    return Object.freeze({ doc: this.doc, version: this.doc.version, seq: this.editSeq,
      epoch: this.docEpoch, mark: this.history.position(), session: em.session,
      selection: selectionKey(this.editor), embed: em, hostApp: em.hostApp,
      hostDoc: em.hostDoc, modal: this.ui.modal });
  }

  editInProgress() {
    return !!(this.history.pending || this.editor.drag || this.editor.editing);
  }

  embeddedWriteCurrent(state, closing = false) {
    const em = state?.embed;
    return !!em && this.embed === em && !this.editInProgress() && !em.broken && !em.orphaned && !em.ended && !em.asking
      && !!em.closing === closing && !!this.ui.editLocked === closing
      && em.session === state.session && this.docEpoch === state.epoch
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
    // The idle identity pass can upgrade a legacy name's RDKit tag while
    // this question is on screen. Finish that same guarded pass for the
    // affected names first. The full source still belongs to the approval.
    for (const t of stale) fillNameSmiles(doc, t, t.gen?.src,n=>this.allowIdentity(doc,n));
    const names = this.embeddedOldNameSet(doc);
    em.asking = true;
    let r;
    try {
      const states = stale.map((t) => nameStale(doc, t));
      r = await (closing ? this.ui.askStaleOnClose(stale.length, this.embedDocLabel(), states) : this.ui.askStaleOnUpdate(stale.length, this.embedDocLabel(), states));
    } finally { em.asking = false; }
    if (!this.embeddedWriteCurrent(state) || this.embeddedOldNameSet(doc) !== names) {
      if (r === 'close' || r === 'update' || r === 'regen') this.ui.toast(tr('确认期间绘图或 Office 文档已变化，请核对后重试'), 'info');
      return false;
    }
    if (r === 'regen') {
      // Regenerate is not consent to write the generated labels. The user
      // reviews the resulting drawing and repeats Update or Close.
      em.manualReview = true;
      this.embedSyncSoon.cancel();
      this.ui.updateEmbedStatus?.();
      this.regenerateNames(stale.map((t) => t.id));
      return false;
    }
    return r === (closing ? 'close' : 'update') ? this.embeddedWriteApproval(state, names) : null;
  }

  // Bind the first approved document and its preview to this one revision.
  // Re-check the live drawing on every attempt, even after a failed send.
  // Escape may replace the Doc with an equivalent instance. A later edit,
  // undo or redo has a new sequence and must not reuse this capture.
  approvedOfficePayload(approval,closing=false) {
    if (!this.embeddedWriteApproved(approval,closing)) return null;
    const payload=this.embedPayload();
    if (!payload || !this.embeddedWriteApproved(approval,closing)) return null;
    const em=approval.state.embed,seq=approval.state.seq,prior=em.delivery;
    if (prior && prior.seq===seq) {
      if (prior.session===em.session && prior.epoch===this.docEpoch &&
          sameOfficeContent(prior.payload.json,payload.json)) return prior.payload;
      // An unexpected change without a committed edit is never covered by
      // the earlier receipt, nor can it replace an equal-sequence payload.
      this.ui.toast(tr('确认期间绘图或 Office 文档已变化，请核对后重试'),'info');
      return null;
    }
    em.delivery={session:em.session,seq,epoch:this.docEpoch,payload};
    return payload;
  }

  // Keep the working copy current only after old names have been checked.
  // Automatic writes never silently accept an already expired name.
  async embedSync() {
    const em = this.embed;
    if (!this.embedLive() || em.broken || em.closing || em.ended || em.manualReview) return;
    // Neither a working copy nor its picture may contain an uncommitted
    // gesture. Cancel restores the old sequence without an onDocChanged
    // event, so re-arm the timer even if no further edit ever occurs.
    em.waitingDialog = !!this.ui.modal;
    if (this.editInProgress() || em.asking || this.ui.modal || this.ui.editLocked) {
      this.embedSyncSoon();
      return;
    }
    const state = this.embeddedWriteState(em);
    const ready = await this.embeddedNamesReady(em, true);
    if (!this.embeddedWriteCurrent(state)) {
      // A transient dialog, selection or cancelled gesture must not swallow
      // the only notification. A retry starts the entire approval again.
      if (this.embed === em && this.docEpoch === state.epoch && em.session === state.session &&
          this.editSeq === state.seq && !em.closing && !em.ended && !em.orphaned) {
        em.waitingDialog = !!this.ui.modal;
        this.embedSyncSoon();
      }
      return;
    }
    if (!ready || em.manualReview) return;
    const stale = [...this.doc.texts.values()].filter((t) => t.gen && nameStale(this.doc, t));
    if (stale.length) {
      const key = stale.map((t) => `${t.id}:${t.text}:${nameStale(this.doc, t)}`).join('|');
      if (em.staleNotice !== key) {
        em.staleNotice = key;
        this.ui.toast(tr('名称已过期，尚未自动写回；请重新生成或手动更新文档'), 'info', { label: tr('重新生成'), run: () => this.regenerateNames(stale.map((t) => t.id)) }, 0, { dismiss: tr('关闭'), owner:this.doc });
      }
      return;
    }
    em.staleNotice = '';
    const approval = this.embeddedWriteApproval(state);
    const seq = this.editSeq;
    const p = this.approvedOfficePayload(approval);
    if (!p) return;
    const same = () => this.embed === em && !em.ended && !em.orphaned &&
      em.session === state.session && this.docEpoch === state.epoch;
    try {
      await backend.embedSync(p.json, p.emf, em.session, seq);
      if (same()) this.embedSyncedSeq = Math.max(this.embedSyncedSeq, seq);
    } catch {
      if (same() && this.editSeq === seq && !em.closing && (em.syncRetries || 0) < 2) {
        em.syncRetries = (em.syncRetries || 0) + 1;
        this.embedSyncSoon();
      }
    }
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
  embedWritten(state) {
    const { seq, mark } = state;
    if (seq < this.embedWrittenSeq) return false;
    this.embedSyncedSeq = Math.max(this.embedSyncedSeq, seq);
    this.embedWrittenSeq = seq;
    if (!this.ui.modal) this.commitInput();
    // Undo replaces the Doc but not the editing session. A delayed receipt
    // changes the saved mark to the drawing that Office actually received.
    this.history.savedMark = mark;
    const current = this.history.position() === mark && !this.editor.editing &&
      (this.editSeq !== seq || (this.history.pending?.version ?? this.doc.version) === state.version);
    this.dirty = !current;
    this.updateTitle();
    if (this.needsRecovery(this.tabs.active)) this.writeAutosave();
    else this.dropSessionRecovery();
    return current;
  }

  // 更新文档 (Ctrl+S)
  async updateEmbedded() {
    const em = this.embed;
    if (!this.embedLive() || em.closing || em.asking || this.ui.editLocked) return false;
    if (em.broken) { this.ui.toast(em.privateData?tr('对象含有独立图稿数据，未写回 Office。请另存一份。'):tr('原始数据读取失败，已保留原文档。可另存为独立文件'), 'err', null, 8000); return false; }
    this.commitInput();
    return this.embedRun(async () => {
      if (this.embed !== em || em.closing || em.orphaned || this.ui.editLocked || this.editInProgress()) return false;
      const approval = await this.confirmEmbeddedNames(em);
      const seq = this.editSeq;
      const p = this.approvedOfficePayload(approval);
      if (!p) return false;
      this.embedSyncSoon.cancel();
      em.writing=true;this.ui.updateEmbedStatus?.();
      try { await backend.embedUpdate(p.json, p.emf, em.session, seq); } catch (e) {
        if(this.embed===em)this.ui.toast(tr('写回失败：') + (e.message || e), 'err', null, 8000);
        return false;
      } finally { em.writing=false;this.ui.updateEmbedStatus?.(); }
      if (this.embed !== em || em.ended || em.orphaned || this.docEpoch !== approval.state.epoch ||
          em.session !== approval.state.session) return false;
      em.updated=true;
      if (this.editSeq === seq) em.manualReview = false;
      const current=this.embedWritten(approval.state);
      if(current)this.ui.toast(tr('已更新到 {0}', this.embedDocLabel()), 'ok');
      else this.ui.toast(tr('已写回上一次修改，后续更改仍需更新。'), 'info');
      // (the object keeps its names and their links; its picture shows them)
      const stale = [...this.doc.texts.values()].filter((t) => t.gen && nameStale(this.doc, t));
      const canRegen = stale.some((t) => nameStale(this.doc, t) !== 'gone');
      if (stale.length) this.ui.toast(tr('图中有 {0} 个过期的名称', stale.length), 'info', canRegen ? { label: tr('重新生成'), run: () => this.regenerateNames(stale.map((t) => t.id)) } : null, 9000, {owner:this.doc, revision:this.doc.version});
      return true;
    });
  }

  embedDocLabel() {
    const em = this.embed;
    const d = (em.hostDoc || '').split(/[\\/]/).pop().trim();
    return d ? `“${d}”` : em.hostApp || tr('文档');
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
    if (this.editor.drag) this.editor.cancelDrag();
    if (!save && this.dirty && !(await this.ui.confirmDropEmbed(this.embedDocLabel()))) return;
    const writing = save && !em.broken;
    const approval = writing ? await this.confirmEmbeddedNames(em, true) : null;
    if (writing && !this.embeddedWriteApproved(approval)) return;
    em.closing = true; // no new update starts; one already running finishes first
    this.ui.lockEditing(writing ? tr('正在更新文档…') : tr('正在关闭…')); // from here on the drawing stays as it is
    this.embedSyncSoon.cancel();
    // Locking commits a focused field or cancels a drag synchronously. That
    // must not enlarge the drawing covered by the just-returned receipt.
    if (writing && !this.embeddedWriteApproved(approval, true)) {
      em.closing = false;
      this.ui.unlockEditing();
      this.ui.toast(tr('关闭过程中又有修改，窗口保持打开，请再关闭一次'), 'info', null, 8000);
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
          const p = this.approvedOfficePayload(approval,true);
          if (!p) throw new Error(tr('生成图片失败'));
          approved();
          await backend.embedUpdate(p.json, p.emf, em.session, seq);
          approved();
          this.embedWritten(approval.state);
        }
        // the document has the drawing (or keeps its old one on purpose): the
        // backup copies are not needed, except of edits that did not get in
        if(this.needsRecovery(this.tabs.active)){
          if(await this.keepDiscarded({interactive:!writing})===false){
            if(this.embed===em&&!em.ended){em.closing=false;this.ui.unlockEditing();}
            return;
          }
        }else await this.dropSessionRecovery();
        await this.recQueue;
        // last look: the window only closes with exactly what the document got
        approved();
        if (writing && this.editSeq !== this.embedWrittenSeq) throw changed();
        await backend.embedClose(writing);
      } catch (e) {
        if (this.embed !== em || em.ended) return; // do not unlock a replacement session
        em.closing = false;
        this.ui.unlockEditing();
        if (e.changed) this.ui.toast(tr('关闭过程中又有修改，窗口保持打开，请再关闭一次'), 'info', null, 8000);
        else this.ui.toast(tr('写回失败，窗口保持打开：') + (e.message || e), 'err', { label: tr('另存一份…'), run: () => this.saveCopyAs() }, 15000, {owner:this.doc});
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
    delete em.delivery;
    em.closing = true;
    this.ui.lockEditing(tr('文档已关闭，正在关闭窗口…'));
    this.embedSyncSoon.cancel();
    try {
      if (how === 'saved' && this.embedSyncedSeq >= this.editSeq) {
        this.embedWrittenSeq = this.editSeq;
        this.setDirty(false);
        await this.dropSessionRecovery();
      } else if (this.needsRecovery(this.tabs.active)) await this.keepDiscarded();
      await this.recQueue;
    } finally { backend.embedDone(); }
  }

  // Word / PowerPoint went away without closing the object (it crashed, or
  // its document was closed in an unusual way): from now on this is an
  // ordinary unsaved drawing
  onOrphaned() {
    const em = this.embed;
    em.orphaned = true;
    delete em.delivery;
    em.orphanSession = this.recSession;
    this.embedSyncSoon.cancel();
    this.fileName = this.embedName();
    this.setDirty(!this.doc.isEmpty() || this.editSeq > this.embedWrittenSeq);
    this.updateTitle();
    this.ui.setEmbedded(em); // the bar under the top bar says so, with 另存为…
    this.writeAutosave();
  }

  // a copy of the drawing as a .chemdoc file, without leaving the object
  async saveCopyAs() {
    this.commitInput();
    if (this.editInProgress()) return false;
    try {
      const data = nativeText(this.doc,Doc.fromJSON);
      let download=false;
      const saved = await this.queueFileSave({ title: tr('另存一份'), defaultName: `${this.fileName}.chemdoc`, filters: this.fileFilters('save'), data,
        onDownloadStarted:()=>{download=true;} });
      if (saved) {
        this.rememberRecent(saved);
        if(download)this.ui.toast(tr('已发起下载，请确认“{0}”已保存。', saved), 'info',null,3200,{channel:'document-download'});
        else this.ui.toast(tr('已另存一份：{0}', saved), 'ok');
      }
      return !!saved;
    } catch (e) {
      this.ui.toast(tr('保存失败：') + (e.message || e), 'err');
      return false;
    }
  }

  embedBlocked() {
    if (!this.embedLive()) return false;
    this.ui.toast(tr('正在编辑 {0} 中的结构式：请关闭此窗口后再新建或打开文件', this.embedDocLabel()), 'info', null, 5000);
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
    const run = this.fileSaveQueue.then(() => {
      const blockedPaths = [...new Set(this.tabs.items.filter((t) => payload.protectOwner || t !== owner)
        .flatMap((t) => [t.filePath, t.sourcePath]).filter(Boolean))];
      return backend.saveFile({ ...payload, blockedPaths,
        expectedRevisions: saveReceipts(revisions, owner.filePath, payload, blockedPaths),
        onDocumentSaved: revisions ? ({ Path, Revision }) => {
          revisions.delete(Path);
          revisions.set(Path, Revision);
          const retained = saveReceipts(revisions, Path);
          if (retained.length < revisions.size) {
            revisions.clear();
            for (const item of retained.reverse()) revisions.set(item.Path, item.Revision);
          }
        } : undefined,
      });
    });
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
    if(await this.keepDiscarded({interactive:true})===false)return false;
    return this.documentCurrent(state);
  }

  async newDoc() {
    if (!this.tabs.available() || this.embedBlocked()) return;
    this.tabs.create();
  }

  fileFilters(kind) {
    if (kind === 'open') return [
      { DisplayName: tr('所有支持的文件'), Pattern: '*.chemdoc;*.cdxml;*.cdx;*.mol;*.mdl;*.sdf;*.sd;*.rxn;*.rdf;*.smi;*.smiles;*.rsmi;*.inchi;*.txt' },
      { DisplayName: tr('OpenDraw 文档 (*.chemdoc)'), Pattern: '*.chemdoc' },
      { DisplayName: 'MDL Molfile / SDF / RXN / RDfile (*.mol;*.mdl;*.sdf;*.sd;*.rxn;*.rdf)', Pattern: '*.mol;*.mdl;*.sdf;*.sd;*.rxn;*.rdf' },
      { DisplayName: 'SMILES / InChI (*.smi;*.smiles;*.rsmi;*.inchi;*.txt)', Pattern: '*.smi;*.smiles;*.rsmi;*.inchi;*.txt' },
      { DisplayName: 'ChemDraw (*.cdxml;*.cdx)', Pattern: '*.cdxml;*.cdx' },
    ];
    return [{ DisplayName: tr('OpenDraw 文档 (*.chemdoc)'), Pattern: '*.chemdoc' }];
  }

  async open() {
    if (!this.tabs.available() || this.embedBlocked()) return;
    this.commitInput();
    try {
      const files = await backend.openFiles(this.fileFilters('open'));
      if (!files?.length || this.ui.editLocked || this.tabs.busy || this.embedLive()) return;
      return this.openFileBatch(files);
    } catch (e) { this.ui.toast(tr('打开失败：') + (e.message || e), 'err'); }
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
        if (this.tabs.items.length >= 32 && !this.tabs.reusableBlank()) { this.ui.toast(tr('最多同时打开 32 个文件，其余文件尚未打开'), 'info'); break; }
        try {
          const f = await prepareChemFile(typeof input === 'string' ? await backend.readFile(input) : input);
          if (!this.tabs.available()) return;
          await this.loadFileData(f);
        } catch (e) { this.ui.toast(tr('无法打开 {0}：{1}', String(path || input.Name).split(/[\\/]/).pop(), e.message || e), 'err'); }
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
        const f = await prepareChemFile(await backend.readFile(p));
        if (!this.documentReadCurrent(state)) { this.ui.toast(tr('对象已更改，导入已取消'), 'info'); return; }
        await this.importFileData(f, at || this.editor.viewCenterDoc());
        Object.assign(state, this.documentState());
      } catch (e) { this.ui.toast(tr('无法读取：') + (e.message || e), 'err'); }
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

  async confirmChemicalRead(issue,proceed) {
    const state=this.outputState(),request=this.fileReadRequest;
    const approved=await this.ui.openModal(tr('导入图稿'),document.createTextNode(issue.message),
      [{label:tr('取消'),cancel:true,primary:true},{label:issue.accept||tr('按上述限制导入'),value:true}]);
    if(!approved)return false;
    if(request!==this.fileReadRequest||!this.outputCurrent(state)){
      this.ui.toast(tr('文档已更改，导入已取消'),'info');return false;
    }
    return proceed();
  }

  loadFileData(f, prepared = null, approvedFields = false, verifiedFormat = null) {
    if (!f || !this.tabs.available()) return false;
    const existing = this.tabs.find(f.Path);
    if (existing) { this.tabs.activate(existing); return true; }
    const name = f.Name || tr('未命名');
    const choice=!verifiedFormat&&fileFormatChoice(f.Text,name);
    if(choice){
      const input={...f};
      return this.confirmChemicalRead(choice,()=>this.loadFileData(input,prepared,approvedFields,choice.source));
    }
    const query=verifiedFormat?{...f,Name:verifiedFormat}:f;
    if(queryFileOnly(query)){this.ui.showAnalysis('search',query);return true;}
    try {
      let doc, path = '';
      if (/\.chemdoc$|\.json$/i.test(name) || (/^\s*\{/.test(f.Text) && !molHeader(f.Text))) {
        doc = prepared ?? Doc.fromJSON(parseDrawingText(f.Text));
        if (/\.chemdoc$/i.test(name)) path = f.Path || '';
      } else {
        doc = this.freshDoc();
        if (!this.insertChemText(doc, f.Text, { x: 0, y: 0 }, { source: name, file: f, approvedFields, verifiedFormat })) throw new Error(tr('文件中没有可识别的结构'));
        nativeText(doc); // imports opened in a fresh tab bypass History.commit
      }
      const tab = this.tabs.create({ doc, path, sourcePath: f.Path || '', name: name.replace(/\.[^.]+$/, '') }, true);
      if (!tab) return false;
      tab.fileRevisions = new Map(path && f.Revision ? [[path, f.Revision]] : []);
      this.rememberRecent(f.Path);
      return true;
    } catch (e) {
      if(e instanceof SdfFieldLoss){
        const input={...f};
        return this.confirmChemicalRead(e,()=>this.loadFileData(input,null,true,verifiedFormat));
      }
      this.ui.toast(tr('无法打开 {0}：{1}', name, e.message || e), 'err');return false;
    }
  }

  async importFile() {
    if (this.ui.editLocked) return;
    const state = this.startDocumentRead();
    let selected;
    try {
      selected = await backend.openFile(this.fileFilters('open'));
      const f = await prepareChemFile(selected);
      if (!this.documentReadCurrent(state)) { this.ui.toast(tr('文档已更改，导入已取消'), 'info'); return; }
      if (f?.Text) await this.importFileData(f);
    } catch (e) { this.ui.toast(tr('导入失败：') + (e.message || e), 'err'); }
    finally {
      // Insertion, cancellation and failed reads must leave no reusable choice.
      if (selected?.ImportID) await backend.dismissImport(selected.ImportID).catch(() => {});
    }
  }

  confirmImportedFile(f, state) {
    // Join the open queue first. An earlier open can itself be waiting for
    // a save. Reserve the save queue only on our turn, so saves issued
    // during confirmation see either the new tab or no tab at all.
    const run = this.fileOpenQueue.then(() => {
      const opening = this.fileSaveQueue.then(async () => {
        if (!this.tabs.available() || !this.documentReadCurrent(state)) return false;
        if (!f.Path) return this.loadFileData(f); // browser selection
        const current = this.tabs.find(f.Path);
        if (current) return this.tabs.activate(current);
        if (this.tabs.items.length >= 32 && !this.tabs.reusableBlank()) {
          this.ui.toast(tr('最多同时打开 32 个文件，请先关闭一些标签页'), 'info');
          return false;
        }
        const open = [...new Set(this.tabs.items.flatMap(t => [t.filePath,t.sourcePath]).filter(Boolean))];
        // Reject malformed documents before the host records any access.
        const doc = Doc.fromJSON(parseDrawingText(f.Text));
        let receipt;
        this.ui.lockEditing(tr('打开文件'));
        try { receipt = await backend.confirmImport(f, open); }
        finally { this.ui.unlockEditing(); }
        if (!this.tabs.available() || !this.documentReadCurrent(state)) return false;
        if (receipt.existing) {
          const tab = this.tabs.items.find(t => t.filePath === receipt.existing || t.sourcePath === receipt.existing);
          return !!tab && this.tabs.activate(tab);
        }
        return this.loadFileData(receipt.file, doc);
      });
      this.fileSaveQueue = opening.catch(() => {});
      return opening;
    });
    this.fileOpenQueue = run.catch(() => {});
    return run;
  }

  importFileData(f, prefer = null, drawingOnly = false, approvedFields = false, verifiedFormat = null) {
    if (this.ui.editLocked) return; // the window is closing
    const choice=!verifiedFormat&&fileFormatChoice(f.Text,f.Name);
    if(choice){
      const input={...f};
      return this.confirmChemicalRead(choice,()=>this.importFileData(input,prefer,drawingOnly,approvedFields,choice.source));
    }
    const query=verifiedFormat?{...f,Name:verifiedFormat}:f;
    if(queryFileOnly(query))return this.ui.showAnalysis('search',query);
    this.editor.finishEditing(true);
    let n = 0;
    let changed;
    try {
      const file=/\.chemdoc$|\.json$/i.test(f.Name)?parseDrawingText(f.Text):null;
      const drawing=openEnvelope(file);
      const omitted=file&&!drawingOnly?insertionOmissions(drawing):[];
      if(omitted.length){
        const state={...this.documentState(),request:this.fileReadRequest};
        return this.ui.openModal(tr('导入图稿'),document.createTextNode(tr('插入画布会省略{0}。如需保留，请打开原文件。',omitted.join(listSep()))),
          [{label:tr('取消')},{label:tr('仅插入图稿'),value:'insert'},...(!this.embedLive()?[{label:tr('打开文件'),value:'open',primary:true}]:[])]).then(ok=>{
            if(ok==='open'&&!this.embedLive()&&this.documentReadCurrent(state))return this.confirmImportedFile(f,state);
            if(ok==='insert'&&this.documentReadCurrent(state))return this.importFileData(f,prefer,true);
          });
      }
      changed = this.history.run(() => {
        if (file) {
          const res = this.pasteFragment(file, prefer || this.editor.viewCenterDoc());
          n = res ? res.atoms.length + res.texts.length : 0;
        } else n = this.insertChemText(this.doc, f.Text, prefer || this.placementPoint(), { source: f.Name, file: f, approvedFields, verifiedFormat });
      });
    } catch (e) {
      if(e instanceof SdfFieldLoss){
        const input={...f};
        return this.confirmChemicalRead(e,()=>this.importFileData(input,prefer,drawingOnly,true,verifiedFormat));
      }
      this.ui.toast(tr('导入失败：') + (e.message || e), 'err');return;
    }
    if (changed) { this.editor.requestRender(); this.ui.toast(tr('已导入 {0}', f.Name), 'ok'); }
    else if (!n) this.ui.toast(tr('文件中没有可识别的结构'), 'err');
  }

  insertDrawing(doc, drawing, prefer) {
    const v0=doc.version, fresh=doc!==this.doc;
    if(fresh)doc.style=drawing.doc.style;
    if(!fresh&&this.embedLive()&&drawing.doc.dataGroups.length)throw Error(tr('请在独立图稿中打开含原子数据的文件。'));
    const res=doc.insertFragment(drawing.doc.toJSON(),0,0,{keepSourceStyle:!fresh});
    if(!fresh)this.placeInserted(res,prefer,v0);
    const notes=drawing.notes||[];
    if(notes.length)this.ui?.toast(tr('已导入，{0} 处内容有简化或未保留',notes.length),'info',
      drawing.doc.usedChecks().some(c=>!c.done)?{label:tr('查看'),run:()=>this.ui.showImportChecks()}:null,12000,{detail:notes.join('\n'),owner:doc});
    return drawing.count;
  }

  // Insert a drawing, molfile, SDF, SMILES or reaction SMILES. In the open
  // document the new structures go to free space near `prefer` and stay
  // selected; opts.name / opts.props describe a single looked-up molecule.
  insertChemText(doc, text, prefer, opts = {}) {
    if (/\.cdxml$/i.test(opts.source||'') ||
        (/^\s*<(?:CDXML\b|\?xml\s|!DOCTYPE\s+CDXML\b|!--)/.test(text) && !molHeader(text))) {
      return this.insertDrawing(doc,cdxmlDrawing(text),prefer);
    }
    if (/\.rdf$/i.test(opts.source||'')||(isRdfile(text)&&!molHeader(text))){
      if(opts.replace)throw Error(tr('请选择一个完整结构。'));
      return this.insertDrawing(doc,readRdfile(text,doc.style,opts.source||'RDF'),prefer);
    }
    const parsed = parseChemText(text, { rxn: /\.rxn$/i.test(opts.source || ''), file:opts.file, source:opts.verifiedFormat||opts.source });
    if(opts.replace&&(parsed.kind==='rxn'||parsed.skipped?.length))throw Error(tr('请选择一个完整结构。'));
    if (parsed.kind === 'rxn') return this.insertDrawing(doc, rxnDrawing(parsed.reaction, doc.style, opts.source), prefer);
    let mols = parsed.mols;
    if (parsed.kind === 'smiles') {
      // SMILES file lines: "SMILES name"
      const lines = smilesLines(text);
      if(opts.replace&&containsReaction(lines))throw Error(tr('请选择一个完整结构。'));
      if(containsReaction(lines))return this.insertDrawing(doc,reactionDrawing(lines,doc.style),prefer);
      mols=smilesRecords(lines);
    }
    if(opts.replace&&mols.length!==1)throw Error(tr('请选择一个完整结构。'));
    if (!mols.length) return 0;
    if (mols.length === 1 && (opts.name || opts.props)) {
      mols[0].name = opts.name || mols[0].name;
      mols[0].props = [...(mols[0].props || []), ...(opts.props || [])];
    }
    const bl = doc.style.bondLength;
    const v0 = doc.version;
    if(doc===this.doc&&this.embedLive()&&mols.some(m=>m.dataGroups?.length))
      throw Error(tr('请在独立图稿中打开含原子数据的文件。'));
    if(parsed.kind==='mol')checkSdfFields(mols,opts.approvedFields);
    const placed = mols.map((m) => addMolToDoc(doc, m, { bondLength: bl, center: { x: 0, y: 0 }, source: opts.source || '', fromName: !!opts.identity, requireAttachments:true }));
    if(opts.eta5&&placed.length===1)arrangeEta5(doc,placed[0].atoms);
    if(opts.identity&&placed.length===1)arrangeHydrate(doc,placed[0].atoms,opts.props?.find(([key])=>key===SOLVATE_FIELD));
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
    if (expanded) this.ui?.toast(tr('{0} 个缩写无法核实，已保留原始结构', expanded));
    const aliases = mols.reduce((n, m) => n + (m.ignoredAliases || 0), 0);
    if (aliases) this.ui?.toast(tr('已按连接表保留原子，忽略 {0} 个显示别名', aliases), 'info', null, 9000);
    // what could only be guessed or was left out is kept with each structure
    // (结构 → 导入检查); one notice for the whole import
    const noted = mols.filter((m) => (m.notes || []).some((k) => CHECK_KINDS.includes(k)));
    if (noted.length) {
      const kinds = new Set(noted.flatMap((m) => m.notes));
      const what = [];
      if (kinds.has('rdkit-kekule')) what.push(tr('无法确定 N–H 位置'));
      else if (kinds.has('nh-guess')) what.push(tr('N–H 位置由程序推断'));
      if (kinds.has('3d')) what.push(tr('三维投影后请核对立体构型'));
      if (kinds.has('sgroups')) what.push(tr('部分 S-group 信息未保留'));
      if (kinds.has('stereo-groups')) what.push(retainedStereoNotice(doc, placed.map(r => r.atoms)));
      const ids = placed.filter((r) => r.check != null).map((r) => r.check);
      const n = noted.length;
      // Full per-structure explanations stay in Import checks. Keep the cause
      // visible for errors and when the document could not retain all checks.
      const message = ids.length < n
        ? tr('读入时有 {0} 个结构待核对：{1}{2}', n, what.join(clauseSep()), tr('（导入检查已达上限，部分没有保存）'))
        : n === 1 && what.length === 1 ? what[0]
        : kinds.has('rdkit-kekule') || kinds.has('3d') ? tr('读入时有 {0} 个结构待核对：{1}{2}', n, what.join(clauseSep()), '')
        : tr('导入待核对：{0}', n);
      this.ui?.toast(message, kinds.has('rdkit-kekule') ? 'err' : 'info',
        ids.length ? { label: tr('查看'), run: () => this.ui.showImportChecks(ids) } : null, 12000, {owner:doc});
    }
    // records of an SD file left out, each with its reason
    const skipped = parsed.skipped || [];
    if (skipped.length) {
      const list = skipped.slice(0, 8).map((x) => tr('第 {0} 条{1}：{2}', x.n, x.name ? wordSpace() + quoted(x.name) : '', x.reason)).join('\n') + (skipped.length > 8 ? tr('\n……另有 {0} 条', skipped.length - 8) : '');
      this.ui?.toast(tr('已导入 {0} 条，跳过 {1} 条', placed.length, skipped.length), 'err', null, 15000, { detail: list, owner:doc });
    }
    if (placed.some((r) => r.recordDropped)) this.ui?.toast(tr('超出 {0} 条记录的上限：多出的结构已读入，但没有名称和字段', MAX_RECORDS), 'err', null, 9000);
    const longNames = placed.filter(r => r.nameTruncated).length;
    if (longNames) this.ui?.toast(tr('{0} 条记录的名称超过 {1} 个字符，已截短', longNames, MAX_RECORD_NAME), 'info', null, 9000);
    if (placed.some(r => r.nameAdjusted)) this.ui?.toast(tr('记录名称中的制表符已替换为空格，其他控制字符已移除'), 'info', null, 9000);
    if (placed.some(r => r.fieldsTruncated)) this.ui?.toast(tr('已截短超长字段。字段名最多 {0} 个字符，内容最多 {1} 个字符', MAX_KEY, MAX_VALUE), 'info', null, 9000);
    const over = placed.filter((r) => r.fieldsDropped);
    if (over.length) this.ui?.toast(tr('每条记录最多 {0} 个字段：{1} 条超出，多出的 {2} 个没有读入', MAX_FIELDS, over.length, over.reduce((s, r) => s + r.fieldsDropped, 0)), 'err', null, 9000);
    // several molecules: a row (more than four: a grid), as drawn with labels
    const scene = buildScene(doc, { only: { atoms: new Set(placed.flatMap((r) => r.atoms)), bonds: new Set(placed.flatMap((r) => r.bonds)), texts: new Set(), arrows: new Set() } });
    const boxes = placed.map((r) => atomsBox(doc, scene, r.atoms) || { x1: 0, y1: 0, x2: 0, y2: 0 });
    const offs = packBlocks(boxes, bl * 1.5);
    placed.forEach((r, i) => {
      for (const id of r.atoms) { const a = doc.atoms.get(id); a.x += offs[i].dx; a.y += offs[i].dy; }
    });
    doc.touch();
    const ins = { atoms: placed.flatMap((r) => r.atoms), bonds: placed.flatMap((r) => r.bonds), texts: [], arrows: [] };
    if(opts.replace)replaceMolecule(this,opts.replace,ins);
    else if (doc === this.doc) this.placeInserted(ins, prefer, v0);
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
  placeInserted(ins, prefer = null, v0 = null, repeat = null) {
    const doc = this.doc, ed = this.editor;
    const newAtoms = new Set(ins.atoms);
    const newTexts = new Set(ins.texts || []), newArrows = new Set(ins.arrows || []), newGraphics = new Set(ins.graphics || []);
    const sceneNew = buildScene(doc, { only: { atoms: newAtoms, bonds: new Set(ins.bonds || []), texts: newTexts, arrows: newArrows, graphics: newGraphics } });
    const scene = v0 != null && ed.scene && ed.scene.doc === doc && ed.scene.version === v0 ? ed.scene : buildScene(doc);
    const block = unionOf([
      ins.atoms.length ? atomsBox(doc, sceneNew, newAtoms) : null,
      ...[...newTexts].map((id) => textBox(doc, sceneNew, id)),
      ...[...newArrows].map((id) => arrowBox(doc, sceneNew, id)),
      ...[...newGraphics].map((id) => graphicBox(doc, sceneNew, id)),
    ]);
    if (block) {
      const obstacles = [];
      const old = [...doc.atoms.keys()].filter((id) => !newAtoms.has(id));
      for (const f of doc.fragments(old)) obstacles.push(atomsBox(doc, scene, f));
      for (const id of doc.texts.keys()) if (!newTexts.has(id)) obstacles.push(textBox(doc, scene, id));
      for (const id of doc.arrows.keys()) if (!newArrows.has(id)) obstacles.push(arrowBox(doc, scene, id));
      for (const id of doc.graphics.keys()) if (!newGraphics.has(id)) obstacles.push(graphicBox(doc, scene, id));
      const screen = ed.viewRectScreen(true), view = ed.viewRectDoc(16, screen);
      if (!prefer || (view && !inBox(prefer, view))) prefer = ed.viewCenterDoc(screen);
      // Reuse the displacement only when the entire copied selection was
      // translated. Never place a duplicate on top of existing content.
      const x=repeat?.x,y=repeat?.y;
      const clear=repeat && !obstacles.some(o=>o&&block.x1+x<o.x2&&block.x2+x>o.x1&&block.y1+y<o.y2&&block.y2+y>o.y1);
      const c = clear ? {x:(block.x1+block.x2)/2+x,y:(block.y1+block.y2)/2+y}
        : findFreeSpot(block, obstacles, prefer, view, doc.style.bondLength);
      // Let duplicate() report only a committed placement, with its final selection.
      if(repeat && !clear) repeat.adjusted=true;
      const dx = c.x - (block.x1 + block.x2) / 2, dy = c.y - (block.y1 + block.y2) / 2;
      for (const id of newAtoms) { const a = doc.atoms.get(id); a.x += dx; a.y += dy; }
      for (const id of newTexts) { const t = doc.texts.get(id); t.x += dx; t.y += dy; }
      for (const id of newArrows) { const r = doc.arrows.get(id); r.x1 += dx; r.y1 += dy; r.x2 += dx; r.y2 += dy; }
      for (const id of newGraphics) moveGraphic(doc.graphics.get(id), dx, dy);
      doc.touch();
      ed.revealBox({ x1: block.x1 + dx, y1: block.y1 + dy, x2: block.x2 + dx, y2: block.y2 + dy }, 24, screen);
    }
    if (ed.tool.kind !== 'select') ed.setTool(this.selectTool());
    ed.clearSelection(false);
    ins.atoms.forEach((id) => ed.sel.atoms.add(id));
    (ins.bonds || []).forEach((id) => ed.sel.bonds.add(id));
    newTexts.forEach((id) => ed.sel.texts.add(id));
    newArrows.forEach((id) => ed.sel.arrows.add(id));
    newGraphics.forEach((id) => ed.sel.graphics.add(id));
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
    const name = (this.fileName || tr('未命名')) + (copy ? tr('-副本') : '') + '.chemdoc';
    return this.writeDoc('', name);
  }

  async writeDoc(path, defaultName) {
    this.commitInput();
    if (this.editInProgress()) return false;
    const owner = this.tabs.active, session = owner.recSession;
    const state = this.documentState(), request = ++owner.fileSaveRequest;
    const savedMark = owner.history.position(), edited = owner.dirty;
    let pending, download=false, keep;
    try {
      const data = nativeText(this.doc,Doc.fromJSON);
      const counts = {atoms:this.doc.atoms.size, texts:this.doc.texts.size, arrows:this.doc.arrows.size+this.doc.graphics.size};
      pending = this.queueFileSave({ documentSave: true, title: tr('保存'), defaultName: defaultName || owner.fileName + '.chemdoc', filters: this.fileFilters('save'), data, path,
        onDownloadStarted:()=>{download=true;} });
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
        delete owner.untitledIndex;
        owner.fileName = saved.split(/[\\/]/).pop().replace(/\.chemdoc$/i, '');
        if (this.tabs.active === owner && !this.ui.modal) this.commitInput();
        owner.history.savedMark = savedMark;
        // Do not start storing a document merely because the user downloaded
        // an unedited file. Existing recovery ownership stays with this tab.
        if (!download) delete owner.downloadSession;
        else if (edited) owner.downloadSession=session;
        // A gesture may have started or been cancelled while the disk
        // was busy. Compare the last committed position, not a preview.
        const atMark=owner.history.position()===savedMark;
        const sameState=atMark && owner.editSeq===state.seq &&
          (owner.history.pending?.version??owner.doc.version)===state.version;
        const revisited=atMark && owner.editSeq!==state.seq;
        if ((sameState || revisited) && !(this.tabs.active === owner && this.editor.editing)) {
          owner.dirty = false;
          if (download && owner.downloadSession===session)
            keep=this.writeAutosave(owner,{download:true,submitted:{json:data,counts}});
          else this.dropSessionRecovery(owner);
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
      const name=saved.split(/[\\/]/).pop();
      if(download)this.ui.toast(tr('已发起下载，请确认“{0}”已保存。', name), 'info',null,3200,{channel:'document-download'});
      else this.ui.toast(tr('已保存：{0}', name), 'ok');
      if(this.settings.localHistory===true&&!this.embedLive()){
        const snap={json:data,path:backend.desktop?saved:'',session,name:saved,auto:true};
        this.snapshotQueue=(this.snapshotQueue||Promise.resolve()).then(()=>addSnapshot(snap))
          .catch(()=>this.ui.toast(download?tr('未能在本机保留快照。'):tr('文件已保存，但未能在本机保留快照。'),'info'));
      }
      if (keep && !await keep) {
        // Do not let a save-and-close proceed without either a disk receipt
        // or a recovery receipt. The user can verify and close explicitly.
        this.ui.toast(tr('无法确认恢复副本已保留。请确认“{0}”下载完成后再关闭。',name),'err',null,10000);
        return false;
      }
      return true;
    } catch (e) {
      const message = String(e.message || e);
      const conflict = e?.code === 'file.changed' &&
        this.tabs.owns(owner) && owner.recSession === session && request > (owner.lastAppliedSave || 0);
      if (conflict) owner.saveConflictSession = session;
      this.ui.toast(tr('保存失败：') + message, 'err', conflict ? { label: tr('另存为副本'), run: () => {
        if (this.tabs.owns(owner) && owner.recSession === session && this.tabs.activate(owner)) this.saveAs();
      } } : null);
      // A failed write often precedes a restart. Capture the latest committed
      // work now, not the stale submission or another tab's preview. Never
      // persist data rejected by nativeText or an embedded host's document.
      if (pending && !this.embedLive() && this.tabs.owns(owner) && owner.recSession===session &&
          request>(owner.lastAppliedSave||0) && owner.dirty && !owner.recoveryClosed)
        await this.writeAutosave(owner);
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
        if (!this.ui.editLocked) this.ui.toast(tr('画布或选区已更改。请重新{0}', what), 'info', null, 6000);
        return null;
      }
      if (!ready) { this.ui.toast(tr('化学引擎尚未就绪，无法核对旧名称。请稍后重新{0}', what), 'err'); return null; }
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
      this.ui.toast(tr('画布或选区已更改。请重新{0}', what), 'info', null, 6000);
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
    const lostGroups=openStereoGroupChecks(this.doc,only,{includeChecked:true});
    const rows=projectionNotices(this.doc,only);
    if(!lostGroups&&!rows.length)return true;
    const body=document.createElement('div');
    const line=(text,tag='p')=>{const v=document.createElement(tag);v.textContent=text;body.append(v);return v;};
    if(lostGroups)line(tr('当前输出会把导入的混合 / 相对构型分组当作绝对构型。是否继续？'));
    if(rows.length){
      line(tr('将输出当前二维结构。原始三维坐标不会写入。'));
      for(const row of rows){
        const el=line((row.id?'#'+row.id+'   ':'')+row.text,'div');
        el.className='projection-row'+(row.state==='stereo'?' warntext':'');
      }
    }
    const result=await this.ui.openModal(tr('导出构型信息'),body,[
      {label:tr('取消'),value:false},
      ...(rows.length?[{label:tr('导入检查')+'…',value:'inspect'}]:[]),
      {label:tr('继续'),value:true,primary:true},
    ],{cancelValue:false});
    if(!this.outputCurrent(state))return false;
    if(result==='inspect')this.ui.showImportChecks(rows.map(v=>v.id).filter(Boolean),true);
    return result===true;
  }

  async exportAs(fmt, opts = {}) {
    this.commitInput();
    const state = this.outputState();
    let only = exportScope(this, opts.selection !== false);
    if (emptyScope(only)) { this.ui.toast(only.omitted?.length ? tr('请连同完整结构一起导出自动名称') : tr('画布是空的，没有可导出的内容'), 'err'); return; }
    // (pictures and ChemDraw files carry the texts; MOL, SDF and SMILES do not)
    if (['mol', 'sdf', 'smi'].includes(fmt) && !only.atoms.size) {
      this.ui.toast(tr('没有可导出的结构'), 'info');
      return;
    }
    if (['png', 'tiff', 'svg', 'emf', 'pdf', 'cdxml', 'cdx'].includes(fmt)) {
      only = await this.staleNamesCheck(only, tr('导出'));
      if (!only || !this.outputCurrent(state)) return;
      if (emptyScope(only)) { this.ui.toast(tr('排除过期名称后，没有可导出的内容'), 'info'); return; }
    }
    if (['mol', 'sdf', 'smi', 'cdxml', 'cdx', 'rxn', 'rdf'].includes(fmt) && (!(await this.confirmStereoOutput(only, state)) || !this.outputCurrent(state))) return;
    const base = this.fileName || 'structure';
    const mono = !this.doc.settings.atomColors;
    let data, ext, filter, detail = '', note = null, svgGeometry;
    try {
      if (fmt === 'png' || fmt === 'tiff') {
        const o = { targetWidthCm:opts.targetWidthCm, dpi: opts.dpi || this.settings.exportDpi, background: opts.background === 'white' ? '#ffffff' : null, mono };
        const r = await (fmt === 'png' ? makePng : makeTiff)(this.doc, only, o);
        if(!this.outputCurrent(state))return;
        data = r.png || r.tiff; ext = fmt === 'png' ? 'png' : 'tif'; filter = fmt === 'png' ? tr('PNG 图片 (*.png)') : tr('TIFF 图片 (*.tif)');
        detail = tr('{0} × {1} 像素，{2} dpi，{3} × {4} cm', r.width, r.height, r.dpi, fmt2(r.wCm), fmt2(r.hCm));
        if (r.capped) note = tr('图片单边最多 12000 像素，已降到 {0} dpi；要更清晰请导出 PDF、EMF 或 SVG', r.dpi);
      } else if (fmt === 'pdf') {
        const r = await makePdf(this.doc, only, { mono, targetWidthCm:opts.targetWidthCm, title: base, creator: 'OpenDraw ' + APP_VERSION });
        data = r.pdf; ext = 'pdf'; filter = tr('PDF 文档 (*.pdf)');
        if (r.missing) note = pdfFontNotice(r);
      } else if (fmt === 'svg') {
        const settings={targetWidthCm:opts.targetWidthCm,background:opts.background==='white'?'#ffffff':null,mono,svgFont:opts.svgFont};
        if(opts.svgOutline){
          const result=await outlinedSvg(this.doc,only,settings);
          if(!this.outputCurrent(state))return;
          data=result?.svg;svgGeometry=result?.geometry;
        }else data=makeSvg(this.doc,only,settings);
        ext = 'svg'; filter = tr('SVG 矢量图 (*.svg)');
      } else if (fmt === 'emf') {
        data = makeEmf(this.doc, only, { mono, targetWidthCm:opts.targetWidthCm }); ext = 'emf'; filter = tr('EMF 矢量图 (*.emf)');
      } else if(exchangeFormats.includes(fmt)){
        ({data,detail,ext,filter}=encodeExchange(this.doc,only,fmt,opts));
      }
      if(opts.editableImage&&(fmt==='svg'||fmt==='png')&&data)data=imageWithGraph(fmt,data,this.doc,only);
      if (fmt === 'svg' || fmt === 'emf' || fmt === 'pdf') {
        const sc = buildScene(fmt==='svg'&&!svgGeometry?svgWithFont(this.doc,opts.svgFont):this.doc, { only, mono, stereoGroups:true });
        const geometry=svgGeometry||exportGeometry(sc.bbox,opts);
        if (geometry) detail = `${fmt2(geometry.wCm)} × ${fmt2(geometry.hCm)} cm`;
      }
    } catch (e) { this.ui.toast(tr('导出失败：') + (e.message || e), 'err'); return; }
    if (!data) { this.ui.toast(tr('没有可导出的内容'), 'err'); return; }
    if (!this.outputCurrent(state)) return;
    // Keep an immutable inventory, not a live document reference. Desktop
    // SaveFile reopens and compares every byte before acknowledging success.
    // Browser downloads can check only the blob supplied to the browser.
    let read,problem,approved=false;
    const unsuccessful=e=>({rows:[],notes:[e.message||String(e)],failure:true});
    try {
      read=prepareExchangeCheck(this.doc,only,fmt,opts);
    } catch(e) {
      if(opts.editableImage&&(fmt==='svg'||fmt==='png')){this.ui.toast(tr('导出失败：')+(e.message||e),'err');return;}
      problem=unsuccessful(e);
    }
    if(read){
      let preview;
      try { preview=read(data); }
      catch(e) { preview=unsuccessful(e); }
      if(preview.failure&&opts.editableImage) { this.ui.toast(preview.notes[0],'err');return; }
      if(preview.failure||chemicalLoss(preview,fmt)){
        if(!(await this.ui.showExchangeReport(preview))||!this.outputCurrent(state))return;
        approved=true;
      }
    }
    try {
      const saved = await this.queueFileSave({ title: tr('导出'), defaultName: `${base}.${ext}`, filters: [{ DisplayName: filter, Pattern: `*.${ext}` }], data });
      if (saved) {
        let result=problem;
        if(read)try { result=read(data); } catch(e) { result=unsuccessful(e); }
        const name=saved.split(/[\\/]/).pop();
        if(exportConcern(result)&&(!approved||result.failure)){
          this.ui.toast(tr('已导出，部分项目待核对'),'info',
            {label:tr('查看…'),run:()=>this.ui.showExchangeReport(result,name)},11000,{owner:state.doc});
        }else this.ui.toast(tr('已导出：{0}{1}', name, detail ? paren(detail) : ''), 'ok', null, 5000);
        if (note) this.ui.toast(note, 'info', null, 9000);
        if ((fmt === 'mol' || fmt === 'sdf' || fmt === 'smi') && this.documentCurrent(state)) this.noteStaleExport(only, fmt);
      }
    } catch (e) { this.ui.toast(tr('导出失败：') + (e.message || e), 'err'); }
  }

  // ------------------------------------------------------------ clipboard
  extractForCopy(only) {
    try {
      const fragment=this.doc.extract({ atoms: [...only.atoms], texts: [...only.texts], arrows: [...only.arrows], graphics: [...(only.graphics || [])] });
      fragment.records.forEach(chemicalRecord);
      for(const check of fragment.checks)check.src='';
      return fragment;
    }
    catch (e) { this.ui.toast(e.message || tr('选区无法完整复制'), 'err'); return null; }
  }

  async copy(cut = false) {
    if (cut && this._cutting) return false; // one cut at a time, even if Ctrl+X is held down
    this.commitInput();
    const ed = this.editor;
    const all = !ed.hasSelection();
    let only = exportScope(this, true);
    if (emptyScope(only)) {
      if (only.omitted?.length) this.ui.toast(tr('请连同完整结构一起复制自动名称'), 'info');
      return;
    }
    if (cut) this._cutting = true;
    try { return await this.copyNow(cut, all, only); } finally { if (cut) this._cutting = false; }
  }

  async copyNow(cut, all, only) {
    const ed = this.editor;
    const state = this.outputState(), selectionRevision=ed.selectionRevision;
    const newInput=()=>ed.editing||document.activeElement?.matches('input,textarea,select')||
      document.activeElement?.isContentEditable;
    only = await this.staleNamesCheck(only, cut ? tr('剪切') : tr('复制'));
    if (!only) return false;
    if ((cut&&(newInput()||selectionRevision!==ed.selectionRevision))||!this.outputCurrent(state)) {
      if(cut)this.ui.toast(tr('文档或选区已更改，未剪切。'),'info');
      return false;
    }
    if (emptyScope(only)) { this.ui.toast(tr('排除过期名称后，没有可复制的内容'), 'info'); return false; }
    // what a cut deletes once the clipboard has it: this document, as it is
    // now, and exactly this selection (the picture and the clipboard take a
    // while; another document, a change or another selection meanwhile, and
    // nothing is deleted)
    const doc = this.doc, history = this.history;
    const frag = this.extractForCopy(only);
    if (!frag) return false;
    let fragJson, plan;
    try {
      if(cut&&!all){
        // The actual deletion includes attached conditions but never text
        // excluded by the output rules. Keep the live selection unchanged.
        plan=selectionDeletion(doc,{...ed.sel,texts:only.texts});
        const reason=cutProblem(doc,history,plan,frag);
        if(reason){this.ui.toast(reason,'info',null,9000);return false;}
      }
      fragJson=clipboardText(frag,Doc.fromJSON,cut);
    }
    catch(e) {
      this.ui.toast((cut?tr('剪切失败，选中内容已保留：'):tr('复制到剪贴板失败：'))+(e.message||e),'err');
      return false;
    }
    const mono = !doc.settings.atomColors;
    let png = null, emf = null;
    try { emf = makeEmf(doc, only, { mono }); } catch { /* ignore */ }
    // Editable in ChemDraw too. Left out where it would say more than is
    // known: relative configurations read there as absolute ones.
    let cdx = null;
    if (backend.desktop && !openStereoGroupChecks(doc, only, { includeChecked: true })) { try { cdx = makeCdx(doc, only); } catch { /* ignore */ } }
    // All document reads must precede the first asynchronous render.
    // makePng freezes the scene to SVG before it starts decoding pixels.
    try { png = (await makePng(doc, only, { dpi: this.settings.clipDpi || 600, mono }))?.png; } catch { /* ignore */ }
    try {
      const receipt=await backend.copy({ png, emf, cdx, fragment: fragJson, allowLocal:!cut });
      if (receipt?.localOnly) {
        this.ui.toast(tr('系统剪贴板不可用，已复制到当前页面。可在本页粘贴'),'info');
        return true;
      }
    } catch (e) {
      // nothing reached the clipboard: a cut must not delete anything
      this.ui.toast((cut ? tr('剪切失败，选中内容已保留：') : tr('复制到剪贴板失败：')) + (e.message || e), 'err');
      return false;
    }
    if(plan){
      // Do not commit a new input, drag or modal on behalf of an old cut.
      if(!this.documentCurrent(state)||this.history!==history||selectionRevision!==ed.selectionRevision||selectionKey(ed)!==state.selection||
         this.ui.editLocked||this.ui.modal||history.pending||ed.drag||newInput()){
        this.ui.toast(tr('已复制。文档或选区已更改，原内容已保留'),'info',null,7000);
        return true;
      }
      // Hidden objects and private worksheet drafts can change without a
      // document revision. A rejected commit rolls back the original selection.
      let deleted=false;
      const mark=history.position();
      try { deleted=!cutProblem(doc,history,plan,frag)&&ed.deleteSelection(plan); }
      catch(e){
        // A rendering error after a successful commit cannot undo it.
        deleted=history.position()!==mark;
        this.ui.toast(e.message||String(e),'err');
      }
      if(!deleted){
        this.ui.toast(tr('已复制，未能完成剪切，原内容已保留。'),'info',null,7000);
        return true;
      }
    }
    this.ui.toast(cut && all ? tr('没有选中内容：已复制整个画布，没有删除') : cut ? tr('已剪切') : all ? tr('已复制整个画布（可直接粘贴到 Word / PPT）') : tr('已复制（可直接粘贴到 Word / PPT）'), cut && all ? 'info' : 'ok');
    return true;
  }

  // Ctrl+J: the selection (or the whole drawing) as an object Word /
  // PowerPoint paste and open here again with a double-click
  async copyOle() {
    this.commitInput();
    const state = this.outputState();
    let only = exportScope(this, true);
    if (emptyScope(only)) { this.ui.toast(only.omitted?.length ? tr('请连同完整结构一起复制自动名称') : tr('画布是空的，没有可复制的内容'), 'err'); return false; }
    // A failure to transfer an editable object must never offer to copy
    // the entire sheet after a small selection has been cleared.
    const selection = this.editor.selectionRevision || 0;
    const copyOriginal = () => {
      if (this.outputCurrent(state) && selection === (this.editor.selectionRevision || 0)) return this.copy(false);
      return false;
    };
    const fallback = {label:tr('复制图片'), run:copyOriginal};
    const scope = {owner:state.doc, revision:state.version, selection};
    if (!backend.desktop) {
      this.ui.toast(tr('浏览器版不能复制为可编辑对象，可以用 Ctrl+C 复制图片'), 'err', fallback, 8000, scope);
      return false;
    }
    const st = await backend.oleStatus();
    if (!this.outputCurrent(state) || selection !== (this.editor.selectionRevision || 0)) return false;
    if (!st?.Supported) { this.ui.toast(tr('只有 Windows 版能复制为可编辑对象，可以用 Ctrl+C 复制图片'), 'err'); return false; }
    if (st.ReadError || st.Redirected) {
      this.ui.toast(tr('无法读取双击编辑设置，请稍后重试。'), 'err', fallback, 10000, { ...scope, detail: st.ReadError || '' });
      return false;
    }
    let registered = false;
    if (!st.Registered || st.Missing || (!st.Current && !this.oleKeepOther)) {
      const r = await this.ui.askOleRegister(st);
      if (!this.outputCurrent(state)) return false;
      if (r === 'image') return this.copy(false);
      if (r === 'keep') this.oleKeepOther = true;
      else if (r === 'register') {
        try { await backend.oleRegister(st.MachineToo === true); registered = true; } catch (e) { this.ui.oleError(tr('启用'), e); return false; }
        if (!this.outputCurrent(state)) return false;
      } else return false;
    }
    // (after the question above: 只复制图片 goes to copy(), which asks there)
    only = await this.staleNamesCheck(only, tr('复制'));
    if (!only || !this.outputCurrent(state)) return false;
    if (emptyScope(only)) { this.ui.toast(tr('排除过期名称后，没有可复制的内容'), 'info'); return false; }
    if (!(await this.confirmStereoOutput(only, state)) || !this.outputCurrent(state)) return false;
    const frag = this.extractForCopy(only);
    if (!frag) return false;
    const options=officeOptions(this.doc,frag,registered||st.Current);
    const choices=options.ask?await this.ui.chooseOfficeData(options):{};
    if(!choices||!this.outputCurrent(state))return false;
    let data;
    try { data=officeData(this.doc,frag,choices); }
    catch(e){ this.ui.toast(tr('复制失败：')+(e.message||e),'err');return false; }
    let emf = null;
    try { emf = makeEmf(this.doc, only, { mono: !this.doc.settings.atomColors }); } catch { /* below */ }
    if (!emf) { this.ui.toast(tr('生成图片失败，没有复制'), 'err'); return false; }
    if (!this.outputCurrent(state)) return false;
    try { await backend.copyOle({ ...data,emf }); } catch (e) {
      this.ui.toast(tr('复制失败：') + (e.message || e), 'err');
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
    if (kind === 'cdxml' ? emptyScope(only) : !only.atoms.size) { this.ui.toast(tr('没有结构可复制'), 'err'); return; }
    if (['smiles', 'mol', 'inchi', 'inchikey', 'cdxml'].includes(kind) && (!(await this.confirmStereoOutput(only, state)) || !this.outputCurrent(state))) return;
    let text = '';
    if (kind === 'smiles' || kind === 'mol') {
      try { text = kind === 'smiles' ? makeSmiles(this.doc, only) : makeMol(this.doc, only); }
      catch (e) { this.ui.toast(e.message, 'err'); return; }
    }
    else if (kind === 'inchi' || kind === 'inchikey') {
      const id = identifiers(this.doc, [...only.atoms]);
      text = kind === 'inchi' ? id?.inchi : id?.key;
      if (id?.reason || id?.inchiReason) { this.ui.toast(id.reason || id.inchiReason, 'info'); return; }
      if (id?.squarePlanar) { this.ui.toast(tr('标准 InChI 无法保留该顺反配位几何'), 'err'); return; }
      if (id?.coordination) { this.ui.toast(tr('标准 InChI 会拆分金属配位键。请使用有向 SMILES 或 V3000。'), 'err'); return; }
      if (id?.relativeStereo) { this.ui.toast(tr('结构含混合或相对构型，无法给出唯一的标准 InChI'), 'err'); return; }
      if (!text) { this.ui.toast(id?.large ? tr('结构过大（链或环系超过 {0} 个原子），无法生成 InChI', RDK.RDKIT_DEPTH_LIMIT) : tr('请等待化学引擎就绪，并确认结构中没有未定义基团'), 'err'); return; }
    } else if (kind === 'svg') {
      const o = await this.staleNamesCheck(only, tr('复制'));
      if (!o || !this.outputCurrent(state)) return;
      text = makeSvg(this.doc, o, { mono: !this.doc.settings.atomColors });
    } else if (kind === 'cdxml') {
      const o = await this.staleNamesCheck(only, tr('复制'));
      if (!o || !this.outputCurrent(state)) return;
      try { text = makeCdxml(this.doc, o); } catch (e) { this.ui.toast(e.message, 'err'); return; }
    }
    try { await backend.copyText(text,{systemOnly:true}); }
    catch (err) { this.ui.toast(tr('复制失败：') + (err?.message || err), 'err'); return; }
    this.ui.toast({ smiles: tr('已复制 SMILES'), mol: tr('已复制 MOL'), inchi: tr('已复制 InChI'), inchikey: tr('已复制 InChIKey'), svg: tr('已复制 SVG 代码'), cdxml: tr('已复制 CDXML 文本') }[kind], 'ok');
    if (kind === 'mol' && this.documentCurrent(state)) {
      const lost = styleLossText(molStyleLosses(this.doc, only));
      if (lost) this.ui.toast(tr('MOL 没有对应的键型：{0}已写成普通单键。要保留请另存 .chemdoc，或导出 CDXML', lost), 'info', null, 8000);
      this.noteStaleExport(only, 'mol');
    }
  }

  // an export left out the out-of-date names and numbers of some records: say so
  noteStaleExport(only, fmt = 'sdf') {
    const n = staleInExport(this.doc, only, fmt);
    const what = fmt === 'sdf' ? tr('过期的名称、编号') : tr('过期的名称');
    if (n) this.ui.toast(tr('{0}的结构已修改：{1}没有写入。选中结构后，可在右侧按当前结构重新查询或移除。', n > 1 ? tr('{0} 条记录', n) : tr('有一条记录'), what), 'info', null, 9000);
  }

  // ------------------------------------------------------------ out-of-date identities
  // look the record's current structure up in PubChem: new CID and IUPAC name
  // (the name too, when it came from a lookup); the old identity fields go
  async requeryRecord(recId) {
    const doc = this.doc;
    const rec = doc.records.get(recId);
    if (!rec) return;
    const atoms = doc.recordAtoms(recId);
    if (declaredScopes(doc,atoms).length) { this.ui.toast(tr(declarationExportReason), 'err'); return; }
    if (recordSolvate(rec) || conflictingSolvateRecord(doc, atoms)) {
      this.ui.toast(tr('按 SMILES 查询不能保留记录的结晶溶剂关系。请使用结构菜单生成该记录的名称。'), 'err');
      return;
    }
    if (!RDK.rdkitReady()) { this.ui.toast(tr('化学引擎尚未就绪，暂时不能按结构查询'), 'err'); return; }
    const id = identifiers(doc, atoms, { lite: true });
    if (id?.squarePlanar) { this.ui.toast(tr('当前查询无法保留该顺反配位几何'), 'err'); return; }
    if (id?.relativeStereo) { this.ui.toast(tr('结构含混合或相对构型，无法按唯一立体异构体查询'), 'err'); return; }
    if (!id?.rdkitOk || !id.smiles) { this.ui.toast(id?.large ? tr('结构过大（链或环系超过 {0} 个原子），不能按结构查询', RDK.RDKIT_DEPTH_LIMIT) : tr('结构无法解析，无法按结构查询'), 'err'); return; }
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
      else { this.ui.toast(tr('查询失败：') + m + tr('。请检查网络。'), 'err'); return; }
    }
    if (this.doc !== doc || doc.records.get(recId) !== rec || doc.version !== version || this.ui.editLocked || this.history.pending) { this.ui.toast(tr('查询期间画布状态已变化，请重新查询'), 'err'); return; }
    if (notFound) {
      // only for this record as it is now (ids are reused across documents)
      const drop = () => {
        if (this.doc === doc && doc.records.get(recId) === rec && doc.version === version) this.dropStaleRecords([recId]);
        else this.ui.toast(tr('之后又有修改，请在右侧重新操作'), 'info');
      };
      this.ui.toast(tr('PubChem 未找到匹配结构。可移除过期的名称和编号。'), 'info', { label: tr('移除过期信息'), run: drop }, 9000, {owner:doc, revision:version});
      return;
    }
    // A user-edited field with the same key is still the user's. Track the
    // values returned by this lookup, even when an earlier key is repeated.
    const auto = !!rec.src?.nameAuto || !rec.name;
    const added = [['PUBCHEM_COMPOUND_CID', String(p.CID)]];
    if (p.IUPACName) added.push(['PUBCHEM_IUPAC_NAME', p.IUPACName]);
    const props = rec.props.filter(([k, v]) => !trackedProp(rec.src, k, v)).concat(added);
    if(props.length>MAX_FIELDS){this.ui.toast(tr('每条记录最多 {0} 个数据字段',MAX_FIELDS),'err');return;}
    const src = makeSrc(doc, atoms, { via:'lookup', nameAuto:auto&&!!p.IUPACName,
      fields:added.map(([k])=>k), props:added, recId });
    const next = {...rec,props,src,name:auto?p.IUPACName||'':rec.name};
    // Test the complete candidate before touching the record, its source
    // binding, selected objects, or the current undo/redo branch.
    try{
      const drawing=doc.toJSON(),options={limits:this.history.limits};
      drawing.records=drawing.records.map(r=>r.id===recId?next:r);
      recoveryText(drawing,options);
      if(this.embedLive?.())officeDrawingText({toJSON:()=>drawing},undefined,options);
    }catch(e){this.ui.toast(e.message||String(e),'err');return;}
    if(!this.recordEdit(()=>Object.assign(rec,next),
      tr('已按当前结构更新：PubChem CID {0}{1}', p.CID, p.IUPACName ? commaSep() + p.IUPACName : '')))return;
    // the query took the wedges as absolute configuration
    const aset = new Set(atoms);
    if (openStereoGroupChecks(doc, { atoms: aset, bonds: new Set(doc.bondsWithin(aset).map((b) => b.id)) }, { includeChecked: true })) {
      this.ui.toast(tr('导入的结构含混合或相对构型（AND / OR）。查询使用绝对构型，名称和 CID 可能仅对应一种立体异构体，请核对。'), 'info', null, 10000);
    }
  }

  // remove the out-of-date names and identity fields of these records
  dropStaleRecords(recIds) {
    const doc = this.doc;
    const recs = recIds.map((r) => doc.records.get(r)).filter((r) => { const ex = r && exportRecord(doc, r); return ex && (ex.nameDropped || ex.fieldsDropped); });
    if (!recs.length) return;
    this.recordEdit(() => { for (const r of recs) dropStale(r); }, tr('已移除过期的名称和编号（其他字段保留）'));
  }

  async paste() {
    const epoch = this.docEpoch;
    let r;
    try { r = await backend.paste(); }
    catch (e) {
      if (this.docEpoch === epoch && !this.ui.editLocked) this.ui.toast(tr('读取剪贴板失败：') + (e.message || e), 'err');
      return;
    }
    if (this.ui.editLocked) return; // the window started closing meanwhile
    // (another document meanwhile – new, opened: the paste was for the other
    // one; an undo or redo keeps the document and goes on)
    if (this.docEpoch !== epoch) { this.ui.toast(tr('读取剪贴板期间换了文档，没有粘贴'), 'info'); return; }
    let frag = null;
    // An explicit OpenDraw fragment takes precedence. If it is damaged,
    // never paste unrelated text or a secondary chemical representation.
    try {
      if (r.fragment) frag = parseDrawingText(r.fragment,{clipboard:true});
      else if (r.text && /^\s*\{/.test(r.text)) frag = parseDrawingText(r.text,{clipboard:true,optional:true});
    } catch(e) { this.ui.toast(tr('粘贴失败：') + (e.message || e),'err'); return; }
    this.editor.finishEditing(true);
    if (frag) {
      try {
        this.history.run(()=>this.pasteFragment(frag, this.editor.mouseDoc));
        this.editor.requestRender();
      } catch(e) { this.ui.toast(tr('粘贴失败：')+(e.message||e),'err'); }
      return;
    }
    // (structures copied in ChemDraw come before the text it may have added)
    const texts = [r.cdxml, r.text].map((t) => (t || '').trim()).filter(Boolean);
    if (!texts.length) { this.ui.toast(tr('剪贴板里没有可导入的结构'), 'err'); return; }
    let error = null, damaged = !!r.damaged;
    for (const text of texts) {
      let value = text;
      if (hasInchi(text)) {
        const state = this.startDocumentRead();
        try { value = await prepareInchi(text); }
        catch (e) { error ??= e; continue; }
        if (!this.documentReadCurrent(state)) { this.ui.toast(tr('读取剪贴板期间换了文档，没有粘贴'), 'info'); return; }
      }
      this.history.begin();
      try {
        const n = this.insertChemText(this.doc, value, this.placementPoint(), { source: tr('剪贴板') });
        if (!n) throw new Error(tr('无法识别剪贴板内容'));
      } catch (e) {
        this.history.cancel(true,true);
        if(e instanceof SdfFieldLoss){
          const point=this.placementPoint();
          return this.confirmChemicalRead(e,()=>this.importFileData({Name:tr('剪贴板'),Text:value},point,false,true));
        }
        if(e.integrity){this.ui.toast(tr('粘贴失败：')+(e.message||e),'err');return;}
        error ??= e;
        if (text === r.cdxml?.trim()) damaged = true;
        continue;
      }
      if(!this.history.commit())return;
      this.editor.requestRender();
      if (damaged) this.ui.toast(tr('剪贴板中的 ChemDraw 内容无法读取，已粘贴随附的文字'), 'info', null, 6000);
      return;
    }
    this.ui.toast(tr('粘贴失败：') + (error.message || error), 'err');
  }

  // Paste a fragment (clipboard, .chemdoc import, duplicate). It lands in free
  // space near `prefer` – the pointer, or else next to the original – and stays selected.
  pasteFragment(frag, prefer = null, repeat = null) {
    const doc = this.doc;
    // clipboard data may come from anywhere: rebuild it through the validating loader
    const f = deepClone(Doc.fromJSON(frag,{checkTransfer:true}).toJSON());
    if(this.embedLive()&&f.dataGroups?.length)throw Error(tr('请在独立图稿中打开含原子数据的文件。'));
    // match the target document's bond length
    const bl0 = Number(openEnvelope(frag)?.style?.bondLength);
    const srcBL = Number.isFinite(bl0) && bl0 > 0 ? bl0 : doc.style.bondLength;
    const k = doc.style.bondLength / srcBL;
    const pts = [...(f.atoms || []), ...(f.texts || [])];
    for (const r of f.arrows || []) pts.push({ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 });
    for (const g of f.graphics || []) pts.push(...graphicPoints(g));
    if (!pts.length) return null;
    let cx = 0, cy = 0;
    for (const p of pts) { cx += p.x; cy += p.y; }
    cx /= pts.length; cy /= pts.length;
    if (Math.abs(k - 1) > 1e-6) {
      for (const a of f.atoms || []) { a.x = cx + (a.x - cx) * k; a.y = cy + (a.y - cy) * k; }
      for (const t of f.texts || []) { t.x = cx + (t.x - cx) * k; t.y = cy + (t.y - cy) * k; }
      for (const r of f.arrows || []) { r.x1 = cx + (r.x1 - cx) * k; r.y1 = cy + (r.y1 - cy) * k; r.x2 = cx + (r.x2 - cx) * k; r.y2 = cy + (r.y2 - cy) * k; }
      for (const g of f.graphics || []) transformGraphic(g, (q) => ({ x: cx + (q.x - cx) * k, y: cy + (q.y - cy) * k }));
    }
    const v0 = doc.version;
    const res = doc.insertFragment(f, 0, 0, { keepSourceStyle: false });
    this.placeInserted(res, prefer || { x: cx, y: cy }, v0, repeat);
    // records from an older document (or another program) carry no identity
    // tracking yet: their identity fields belong to the structures as they are
    const recs = [...new Set(res.atoms.map((id) => doc.atoms.get(id)?.rec).filter((r) => r != null))];
    trackRecords(doc, recs);
    if (recs.length) this.backfillIdentity();
    return res;
  }

  duplicateNotice(message) {
    this.ui.toast(message,'info',null,3200,{
      owner:this.doc,revision:this.doc.version,selection:this.editor.selectionRevision||0,
      channel:'local-duplicate'
    });
  }

  localDuplicate() {
    const ed=this.editor,doc=this.doc;
    if (!ed.hasSelection()) return null;
    const only=exportScope(this,true);
    if (only.omitted?.length) {
      this.duplicateNotice(tr('请连同完整结构一起复制自动名称'));
      return null;
    }
    if (emptyScope(only) || [...ed.sel.graphics].some(id=>!only.graphics.has(id))) {
      this.duplicateNotice(tr('选区无法完整复制'));
      return null;
    }
    if (only.atoms.size<doc.atoms.size && [...only.atoms].some(id=>{
      const atom=doc.atoms.get(id);
      return atom.mdlRelative && !doc.relativeGroupIn(atom,only.atoms);
    })) {
      this.duplicateNotice(tr('请选中完整的立体分组再复制。'));
      return null;
    }
    const frag=this.extractForCopy(duplicateScope(doc,only));
    if (!frag) return null;
    // Preserve atom annotations only for in-document duplication. The external
    // clipboard remains independent, with no DAT fields or source coordinates.
    const groups=doc.dataGroups.filter(row=>row.atoms.some(id=>only.atoms.has(id)));
    if (groups.some(row=>row.atoms.some(id=>!only.atoms.has(id)))) {
      this.duplicateNotice(tr('复制选区时请选全同一数据组的原子。'));
      return null;
    }
    if (groups.length) {
      if (this.embedLive()) {
        this.duplicateNotice(tr('请在独立图稿中打开含原子数据的文件。'));
        return null;
      }
      frag.dataGroups=deepClone(groups);
    }
    return frag;
  }

  // Starts only after a genuine selection drag. The caller already owns a
  // single history step, including the insertion and the eventual translation.
  copyForDrag() {
    const ed=this.editor,doc=this.doc, frag=this.localDuplicate();
    if (!frag) return null;
    const origin=duplicateOrigin(ed,frag);
    const res=doc.insertFragment(frag);
    ed.clearSelection(false);
    for (const [kind,ids] of Object.entries(res)) for (const id of ids) ed.sel[kind].add(id);
    ed.selectionChanged();
    return {origin,orig:ed.captureSelection()};
  }

  rememberDuplicate(origin) {
    this._duplicate=null;
    const ed=this.editor;
    if (!origin || !ed.hasSelection()) return;
    const copy=this.localDuplicate();
    if (copy) this._duplicate={doc:this.doc,key:selectionKey(ed),origin,shape:duplicateShape(copy)};
  }

  duplicate() {
    this.editor.finishEditing(true);
    const frag = this.localDuplicate();
    if (!frag) return;
    const doc=this.doc,ed=this.editor;
    const box=duplicateOrigin(ed,frag);
    const last=this._duplicate;
    let repeat=null;
    if(box&&last?.doc===doc&&last.key===selectionKey(ed)&&last.shape===duplicateShape(frag)){
      const x=box.x1-last.origin.x1,y=box.y1-last.origin.y1;
      if(Math.hypot(x,y)>.1&&Math.max(Math.abs(x),Math.abs(y))<1e6)repeat={x,y};
    }
    try{if(!this.history.run(()=>this.pasteFragment(frag,null,repeat)))return;}
    catch(e){this.ui.toast(tr('粘贴失败：')+(e.message||e),'err');return;}
    this.rememberDuplicate(box);
    if (repeat?.adjusted) this.duplicateNotice(tr('目标位置已有内容，副本已放在附近空白处。'));
    ed.requestRender();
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
    if(!this.history.run(()=>{fn();this.doc.touch();}))return false;
    this.editor.requestRender();
    this.ui.refresh();
    if (msg) this.ui.toast(msg, 'ok');
    return true;
  }

  // Put the selected structures into one record. The record with most of
  // their atoms stays; when the records' names or fields differ the user
  // chooses what to keep (by default every value, the others' under keys
  // naming their record), so nothing is dropped silently.
  async mergeRecords() {
    const doc = this.doc;
    const { frags } = this.selectionRecords();
    if (!frags.length) { this.ui.toast(tr('先选中要归为一组的结构'), 'err'); return; }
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
      const version=doc.version;
      choice = await this.ui.askRecordMerge(recs, order.map((r) => size.get(r)));
      if (!choice) return;
      // A lookup can update the same record in place while the displayed
      // merge choices and count of omitted fields still refer to its old values.
      if (this.doc !== doc || doc.version !== version || recs.some((r) => doc.records.get(r.id) !== r) || frags.some((f) => f.some((id) => !doc.atoms.has(id)))) {
        this.ui.toast(tr('文档已更改，请重新选择后归组'), 'err');
        return;
      }
    }
    if(!recs.length&&doc.records.size>=MAX_RECORDS){this.ui.toast(tr('一个文档最多保存 {0} 条分子记录',MAX_RECORDS),'err');return;}
    const data=recs.length>1?mergeRecordData(recs,choice):null;
    if(data?.props.slice(MAX_FIELDS).some(([key])=>chemicalField(key))){
      this.ui.toast(tr('此记录的化学声明无法自动分配到单一结构，请先核对记录字段。'),'err');return;
    }
    let dropped = 0, target = null;
    if(!this.recordEdit(() => {
      if (recs.length) {
        target = recs[0];
        if (recs.length > 1) {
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
    }))return;
    if (!target) { this.ui.toast(tr('一个文档最多保存 {0} 条分子记录', MAX_RECORDS), 'err'); return; }
    const nm = target.name ? wordSpace() + quoted(target.name) : '';
    if (dropped) this.ui.toast(tr('已归为一组{0}，超出 {1} 个字段的上限，最后 {2} 个没有保留', nm, MAX_FIELDS, dropped), 'err', this.undoAction(), 9000, {owner:this.doc, revision:this.doc.version});
    else if (recs.length > 1) this.ui.toast(tr('已归为一组{0}（{1} 个字段）', nm, target.props.length), 'ok');
    else this.ui.toast(frags.length > 1 ? tr('已把 {0} 个结构归为一组', frags.length) : tr('已归为一组'), 'ok');
  }

  // a new record for structures that have none (typing a name, adding a field)
  // the select tool as last chosen in its palette slot: frame or lasso
  selectTool() { return this.settings.paletteSlots?.select ? { kind: 'select', variant: 'lasso' } : { kind: 'select' }; }

  // the Undo button of a notice about the edit just made; it only ever undoes
  // that edit, not something done after the notice appeared
  undoAction() {
    const hs = this.history, mark = hs.lastMark(), doc = this.doc, v = doc.version;
    return { label: tr('撤销'), run: () => {
      if (mark != null && hs.lastMark() === mark && this.doc === doc && doc.version === v && hs.canUndo()) hs.undo();
      else if (mark == null || !hs.marks.includes(mark)) this.ui.toast(tr('此操作已撤销'), 'info');
      else this.ui.toast(tr('之后又有修改，请用 Ctrl+Z 逐步撤销'), 'info');
    } };
  }

  addRecordFor(frags, name = '', props = []) {
    const doc = this.doc;
    if(doc.records.size>=MAX_RECORDS){this.ui.toast(tr('一个文档最多保存 {0} 条分子记录',MAX_RECORDS),'err');return null;}
    if(props.length>MAX_FIELDS){this.ui.toast(tr('每条记录最多 {0} 个数据字段',MAX_FIELDS),'err');return null;}
    let rec = null;
    if(!this.recordEdit(() => {
      rec = doc.addRecord(name, props);
      if (rec) rec.src = userSrc(); // made by hand: its name and fields are the user's
      if (rec) for (const f of frags) for (const id of f) if (doc.atoms.has(id)) doc.atoms.get(id).rec = rec.id;
    }))return null;
    if (!rec) this.ui.toast(tr('一个文档最多保存 {0} 条分子记录', MAX_RECORDS), 'err');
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
    if (!multi.length) { this.ui.toast(tr('选中的组只有一个结构，无需拆分'), 'err'); return; }
    const n = multi.reduce((s, r) => s + pieces.get(r).length, 0);
    if (doc.records.size + n - multi.length > MAX_RECORDS) {
      this.ui.toast(tr('拆分后将超过记录数上限，请减少所选记录。'),'err'); return;
    }
    const geometryTargets = new Map();
    let removesComposition = false;
    for (const r of multi) {
      const rec = doc.records.get(r);
      removesComposition ||= rec.props.some(([k]) => isSolvateField(k) || String(k).trim().toUpperCase() === 'OPENDRAW_COCRYSTAL');
      if (rec.props.some(([k]) => isDeclarationField(k) && String(k).trim().toUpperCase() !== 'OPENDRAW_COCRYSTAL')) {
        this.ui.toast(tr('此记录的化学声明无法自动分配到单一结构，请先核对记录字段。'),'err'); return;
      }
      if (!rec.props.some(([k]) => isPtGeometryField(k))) continue;
      const targets = pieces.get(r).filter(f => f.every(id => doc.atoms.get(id).rec === r) &&
        f.some(id => isGeometryCentre(doc.atoms.get(id)) && doc.bondIdsOf(id).some(i => doc.bonds.get(i).order === 9)));
      if (targets.length !== 1 || !ptGeometryAt(doc,targets[0][0]) || ptGeometryAt(doc,targets[0][0]) === 'mixed') {
        this.ui.toast(tr('无法唯一确定几何声明所属的完整配合物，请先核对记录。'),'err'); return;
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
    }, tr('已拆为 {0} 组{1}', n, removesComposition ? tr('；已移除只属于原整条记录的组成声明') : ''));
  }

  // remove the records the selection touches (all their structures); the
  // structures themselves stay
  async clearRecords() {
    if(this.ui.modal||this.history.pending||this.editor.drag)return;
    const doc = this.doc;
    const { recs } = this.selectionRecords();
    if (!recs.length) return;
    const state=this.documentState();
    // Joined structures can still contain atoms of another record. Count
    // every touched fragment once, even where this record is a minority.
    const gone=new Set(recs);
    const count=doc.fragments().filter(f=>f.some(id=>gone.has(doc.atoms.get(id).rec))).length;
    if(!await this.ui.askRemoveRecords(recs.length,count))return;
    if(!this.documentCurrent(state)||this.history.pending||this.editor.drag||
       this.ui.modal||!recs.every(id=>doc.records.has(id)))return;
    const selected=this.selectionRecords().recs;
    if(selected.length!==recs.length||recs.some(id=>!selected.includes(id)))return;
    if(!this.recordEdit(() => {
      for (const a of doc.atoms.values()) if (gone.has(a.rec)) delete a.rec;
    }))return;
    this.ui.toast(recs.length > 1 ? tr('已清除 {0} 条记录的名称与字段（结构保留）', recs.length) : tr('已清除名称与字段（结构保留）'), 'ok', this.undoAction(), 8000, {owner:this.doc, revision:this.doc.version});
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
    ns.id = presetOrStyle.id || 'custom'; ns.name = presetOrStyle.name || tr('自定义');
    const oldBL = doc.style.bondLength;
    const S = ns.bondLength / oldBL;
    // per-object styles and hand-set text sizes are unified by a whole-document style
    const hadLocal = Object.keys(doc.styles).length > 0 || [...doc.texts.values()].some((t) => t.size != null);
    this.history.begin();
    const b = docBounds(doc);
    const C = b ? { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 } : { x: 0, y: 0 };
    const front = viewIndex(doc), reflows = [];
    for (const frag of doc.fragments()) {
      const {reflow} = scaleArtworkFragment(doc, frag, front, ns, S, C);
      if (reflow) reflows.push(reflow);
    }
    for (const t of doc.texts.values()) {
      if (S !== 1) { t.x = C.x + (t.x - C.x) * S; t.y = C.y + (t.y - C.y) * S; }
      t.size = null; delete t.sid;
    }
    for (const r of doc.arrows.values()) {
      if (S !== 1) {
        r.x1 = C.x + (r.x1 - C.x) * S; r.y1 = C.y + (r.y1 - C.y) * S;
        r.x2 = C.x + (r.x2 - C.x) * S; r.y2 = C.y + (r.y2 - C.y) * S;
      }
      delete r.sid;
    }
    for (const g of doc.graphics.values()) {
      if (S !== 1) transformGraphic(g, (q) => ({ x: C.x + (q.x - C.x) * S, y: C.y + (q.y - C.y) * S }));
      delete g.sid;
    }
    for (const a of doc.atoms.values()) delete a.sid;
    for (const bd of doc.bonds.values()) delete bd.sid;
    doc.styles = Object.create(null);
    doc.style = ns;
    doc.touch();
    for (const reflow of reflows) reflow();
    // Confirming a preset also chooses it for new documents. This is
    // independent of the current sheet's history, but requires validation.
    if(!this.history.commit({acceptUnchanged:true}))return;
    // keep structures the same size on screen
    this.editor.setZoom(this.editor.zoom / S, this.editor.toScreen(C));
    this.editor.requestRender();
    this.settings.defaultStyle = ns.id && presetById(ns.id) ? ns.id : this.settings.defaultStyle;
    this.saveSettings();
    this.ui.refresh();
    this.ui.toast(hadLocal ? tr('已应用“{0}”，单独设置的样式和字号已统一', ns.name) : tr('已应用“{0}”', ns.name), 'ok', hadLocal ? this.undoAction() : null, hadLocal ? 6000 : 3200, {owner:this.doc, revision:this.doc.version});
  }

  // Apply a style only to the selected structures / texts / arrows.
  applyStyleToSelection(presetOrStyle) {
    const ed = this.editor;
    const doc = this.doc;
    if (!ed.hasSelection()) { this.ui.toast(tr('请先选择要应用样式的结构'), 'err'); return; }
    const ns = makeStyle(presetOrStyle);
    ns.id = presetOrStyle.id || 'custom'; ns.name = presetOrStyle.name || tr('自定义');
    this.history.begin();
    const same = JSON.stringify(makeStyle(ns)) === JSON.stringify(makeStyle(doc.style));
    const sid = same ? null : doc.ensureStyle(ns);
    const front = viewIndex(doc);
    for (const frag of ed.selectedFragments()) {
      const old = doc.styleOf(doc.atoms.get(frag[0])).bondLength;
      const {atoms,bonds,reflow} = scaleArtworkFragment(doc, frag, front, ns, ns.bondLength / old);
      for (const obj of atoms) { if (sid) obj.sid = sid; else delete obj.sid; }
      for (const obj of bonds) { if (sid) obj.sid = sid; else delete obj.sid; }
      reflow?.();
    }
    for (const tid of ed.sel.texts) { const t = doc.texts.get(tid); if (!t) continue; t.size = null; if (sid) t.sid = sid; else delete t.sid; }
    for (const rid of ed.sel.arrows) {
      const r = doc.arrows.get(rid); if (!r) continue;
      const old = doc.styleOf(r).bondLength;
      const k = ns.bondLength / old;
      if (k !== 1) {
        const m = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 };
        r.x1 = m.x + (r.x1 - m.x) * k; r.y1 = m.y + (r.y1 - m.y) * k;
        r.x2 = m.x + (r.x2 - m.x) * k; r.y2 = m.y + (r.y2 - m.y) * k;
      }
      if (sid) r.sid = sid; else delete r.sid;
    }
    for (const gid of doc.graphicsWith(ed.selectedAtomIds(), ed.sel.graphics)) {
      const g = doc.graphics.get(gid), k = ns.bondLength / doc.styleOf(g).bondLength, p = graphicPoints(g);
      if (k !== 1 && p.length) {
        const m = { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length };
        transformGraphic(g, (q) => ({ x: m.x + (q.x - m.x) * k, y: m.y + (q.y - m.y) * k }));
      }
      if (sid) g.sid = sid; else delete g.sid;
    }
    doc.pruneStyles();
    doc.touch();
    if(!this.history.commit())return;
    this.editor.requestRender();
    this.ui.refresh();
    this.ui.toast(tr('已将“{0}”应用到选中的结构', ns.name), 'ok');
  }

  // ------------------------------------------------------------ structure tools
  cleanStructure({local=false}={}) {
    if (!RDK.rdkitReady()) { this.ui.toast(tr('化学引擎尚未就绪，暂时不能整理结构'), 'err'); return; }
    const ed = this.editor;
    ed.finishEditing(true);
    ed.cancelDrag();
    const doc = this.doc;
    const hidden=new Set(ed.history.hidden?.atoms);
    const frags = (ed.hasSelection() ? ed.selectedFragments() : doc.fragments()).filter(f=>!f.some(id=>hidden.has(id)));
    if (!frags.length) { this.ui.toast(ed.hasSelection() ? tr('请先选中要整理的结构') : tr('画布上没有可整理的结构'), 'info'); return; }
    this.history.begin();
    const result = cleanDocument(doc,frags,{only:local?ed.selectedAtomIds():null});
    if(local)this.history.pending.skipLayout=true;
    this.history.commit();
    if(this.doc!==doc)return;
    this.editor.requestRender();
    this.ui.refresh();
    const { changed, unchanged, failed } = result;
    if (failed.length) this.ui.toast(changed ? tr('已整理 {0} 个；{1} 个未整理', changed, failed.length) : tr('{0} 个未整理', failed.length), 'info', null, 6000,
      { detail: failed.map((f, i) => tr('结构 {0}：{1}', i + 1, f.reason)).join('\n'), dismiss: tr('关闭') });
    else if (changed) this.ui.toast(tr('已整理 {0} 个结构', changed), 'ok');
    else this.ui.toast(unchanged ? tr('结构已规整，无需调整') : tr('单个原子无需整理'), 'info');
  }

  expandAbbreviations() {
    const ed = this.editor;
    const doc = this.doc;
    const ids = ed.hasSelection() ? [...ed.selectedAtomIds()] : [...doc.atoms.keys()];
    const targets = ids.filter((id) => { const a = doc.atoms.get(id); return a && atomKind(a).kind === 'abbr' && abbrCoords(atomKind(a).abbr); });
    if (!targets.length) { this.ui.toast(tr('没有可展开的缩写基团（如 OMe、Boc、Ph）'), 'err'); return; }
    const analysis = analyze(doc), open = new Map(targets.map((id) => [id, abbrCoords(atomKind(doc.atoms.get(id)).abbr)]));
    const children = new Map();
    let updateRoles;
    try { updateRoles = guardExpansion(doc,open); }
    catch (error) { this.ui.toast(error.message,'info'); return; }
    // a label in a chain (CH2CH2O) needs room: what hangs on its later atoms moves
    const whole = new Set(targets.flatMap((id) => doc.fragmentOf(id))), { inner, shift } = labelPlaces(doc, whole, { def: (id) => open.get(id) || null, room: true });
    const unsure = [...doc.bonds.values()].filter((b) => (open.has(b.a) || open.has(b.b)) && sideHidden(doc, b, analysis));
    this.history.begin();
    const follow = objectsOn(doc, whole);
    for (const [id, d] of shift) if (!open.has(id)) Object.assign(doc.atoms.get(id), v.add(doc.atoms.get(id), d));
    for (const b of unsure) b.stereo = 'either'; // (cis and trans are not told by a label, nor is its centre)
    for (const b of doc.bonds.values()) if (open.has(b.a) && /^(?:wedge|hashw)$/.test(b.stereo) && hidesNeighbours(doc, b, b.a)) b.stereo = '';
    for (const id of targets) {
      const a = doc.atoms.get(id), coords = open.get(id), places = inner.get(id);
      const bonds = doc.neighbors(id).map((n) => ({ ...n, place: endPlace(n.bond, a) }));
      const ids2 = [];
      coords.atoms.forEach(([el, charge, iso], i) => {
        if (i === 0) {
          Object.assign(a, analysis.info.get(id).anchor, {label: null}, places[0]);
          delete a.nick;
          ids2.push(id);
          return;
        }
        const na = doc.addAtom(places[i].x, places[i].y, { el, charge: charge || 0, iso: iso || 0 });
        if (a.sid) na.sid = a.sid;
        if (a.grp) na.grp = a.grp;
        if (a.mdlChiral) na.mdlChiral = true;
        if (a.tilt) na.tilt = {...a.tilt};
        if (a.rec != null) na.rec = a.rec;
        if (a.chk != null) na.chk = a.chk;
        ids2.push(na.id);
      });
      for (const [i, j, o, stereo] of coords.bonds) { const bd = doc.addBond(ids2[i], ids2[j], { order: o, stereo: stereo || '' }); if (bd && a.sid) bd.sid = a.sid; }
      children.set(id,ids2);
      for (const { bond, place } of bonds) {
        setEnd(bond, id, 0, 0);
        if (place) doc.editBonds([bond], () => { if (bond.a === id) bond.a = ids2[place]; else bond.b = ids2[place]; });
      }
    }
    try { updateRoles(children); }
    catch (error) { this.history.cancel(true,true); this.ui.toast(error.message,'info'); return; }
    doc.touch();
    if (shift.size) follow();
    this.history.commit();
    this.editor.requestRender();
  }

  computeStereo() {
    this.stereoLabels = null;
    if (!this.doc.settings.showStereo || !RDK.rdkitReady()) return;
    this.stereoLabels = cipLabels(this.doc, this.doc.fragments(), { drawn: true });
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
        this.ui.toast(tr('请完整选中一个带净电荷的离子，包括配位键连接的全部配体。')); return;
      }
      if(doc.mixedRecords(fragment).length || fragment.some(id=>{
        const a=doc.atoms.get(id); return a.mdlRelative && !doc.relativeGroupIn(a,selected);
      })) { this.ui.toast(tr('选中离子的记录归属或立体分组不完整。'));return; }
      try { source=Doc.fromJSON(doc.extract({atoms:ids})); }
      catch(err) { this.ui.toast(err.message,'err');return; }
    }
    const groups = namingGroups(source, ids);
    if (groups.length !== 1) { this.ui.toast(tr('请选择一个结构查看专用名称')); return; }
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
    if (result.ok) this.ui.showBiochemicalResult(result,ionOnly?tr('所选离子的名称'):undefined);
    else this.ui.toast(nameReason(result.reason), 'info', null, 7000);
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
    const what = lang === 'zh' ? tr('中文名称') : tr('英文名称');
    // (whole structures as they are now: joined or split since a name was made)
    const ids = (atomIds ? atomIds.flat() : [...ed.selectedAtomIds()]).filter((id) => doc.atoms.has(id));
    if (!ids.length) { this.ui.toast(atomIds ? tr('名称对应的结构已删除，无法重新生成') : tr('请先选择要命名的结构'), 'info'); return 'done'; }
    // (a record of several structures – a salt – is one compound: its
    // components together, one name under them)
    const groups = namingGroups(doc, ids);
    const frags = groups.map((g) => g.frags.flat());
    if (this._naming) { this.ui.toast(tr('正在命名，请稍候'), 'info'); return 'stopped'; }
    if (frags.length > 300) { this.ui.toast(tr('一次最多插入 300 个名称。请分批选择结构'), 'info'); return 'stopped'; }
    this._naming = true;
    this.namer.retry();
    const v0 = doc.version, epoch0 = this.docEpoch;
    let slowToast = null, cancelled = false;
    // (停止: the request under way ends at once – its worker is stopped and
    // made anew for the next naming – and nothing of this run is put)
    const cancel = { label: tr('停止'), run: () => { cancelled = true; this.namer.stop(tr('已停止')); } };
    const slow = setTimeout(() => { slowToast = this.ui.toast(tr('正在生成{0}…', what), 'info', cancel, 0); }, 500);
    const guard = setInterval(() => { if (this.doc !== doc || this.docEpoch !== epoch0 || doc.version !== v0 || this.ui.editLocked) this.namer.stop(tr('结构已改变，已停止命名')); }, 50);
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
    if (cancelled) { this.ui.toast(tr('已停止生成{0}，未插入名称', what), 'info'); return 'stopped'; }
    // (a late answer does not go onto a structure changed meanwhile)
    if (this.doc !== doc || this.docEpoch !== epoch0 || doc.version !== v0 || this.history.pending) { this.ui.toast(tr('结构已更改，未插入名称。请重新生成'), 'info', null, 6000); return 'stopped'; }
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
    const why = (r) => (r.zhOnly ? tr('暂不支持该结构的中文命名') : nameReason(r.reason));
    if (res.length === 1) {
      if (bad.length) {
        // (a short sentence; the whole reason on 详情)
        const full = why(bad[0]);
        const head = shortReason(full);
        this.ui.toast(tr('未生成{0}：{1}', what, head), 'info', null, 9000, { detail: head !== full ? [{ text: full }] : '' });
      } else {
        // (复制名称: the name as plain text, however long)
        const nm = ok[0].name;
        this.ui.offerNameCopy(nm,lang,changed ? tr('已在结构下方插入{0}', what) : tr('结构下方的{0}已是最新', what));
      }
      return 'done';
    }
    // several structures: counts only (made, not made, up to date; a zero is
    // left out); 详情 lists the structures not named, each with 定位
    const same = ok.length - changed;
    const missed=bad.length;
    const heading=()=>{
      const msg=[lang==='zh'?tr('中文名称'):tr('英文名称')];
      if(changed)msg.push(tr('已生成 {0} 个',changed));
      if(missed)msg.push(tr('{0} 个未生成',missed));
      if(same)msg.push(tr('{0} 个已是最新',same));
      return msg.join(gap());
    };
    const epoch=this.docEpoch;
    // Keep the result and the locator, but resolve interface strings when
    // the user reopens the result after changing the display language.
    const detail=bad.map(r=>{
      let f='';
      try { f=formulaText(summarize(doc,r.frag).total); } catch { /* optional */ }
      const index=res.indexOf(r)+1,issue={zhOnly:r.zhOnly,reason:r.reason};
      return {
        get text(){return tr('{0} 未生成：{1}',tr('结构 {0}{1}',index,f?' ('+f+')':''),why(issue));},
        locate:this.namingLocator(epoch,r.frag,r.key,r.geo)
      };
    });
    // (with something to follow up, the notice stays until closed, and
    // 结构 → 上次命名结果 shows it again – per language: a later batch of
    // the same language replaces it, or settles it when nothing is left to
    // follow up; one of the other language leaves it)
    if (this.lastNaming?.epoch !== epoch) this.lastNaming = { epoch, by: {} };
    if (detail.length) this.lastNaming.by[lang] = { get head(){return heading();}, detail };
    else delete this.lastNaming.by[lang];
    if (detail.length) this.showLastNaming(lang);
    else {
      // (this language's earlier notice is settled now)
      this._namingNotices = (this._namingNotices || []).filter((t) => { if (t._lang !== lang) return true; t.remove(); return false; });
      this.ui.toast(heading(), 'ok', null, 4000);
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
      if (!belongs) { this.ui.toast(tr('已切换文档，无法定位'), 'info'); return; }
      if (document.querySelector('.modal-back')) { this.ui.toast(tr('请先关闭对话框，再定位'), 'info'); return; }
      const d = this.doc, ed = this.editor;
      const live = namingTargets(d, frag.filter((id) => d.atoms.has(id))).flat();
      const now = live.length ? makeSrc(d, live, { via: 'name', withSmiles: false }) : null;
      if (!now || now.key !== key || now.geo !== geo) { this.ui.toast(tr('结构已更改或删除，请重新命名'), 'info'); return; }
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
    try { await backend.copyText(ts.map((t) => t.text).join('\r\n'),{systemOnly:true}); this.ui.toast(ts.length > 1 ? tr('已复制 {0} 段文字', ts.length) : tr('已复制文字'), 'ok'); } catch (e) { this.ui.toast(tr('复制到剪贴板失败：') + (e.message || e), 'err'); }
  }

  // the notices of the last naming of several structures, again (one per
  // language with something to follow up; lang: only that one, replacing
  // its earlier notice)
  showLastNaming(lang = null) {
    const ln = this.lastNaming;
    const langs = ln ? Object.keys(ln.by).filter((l) => !lang || l === lang) : [];
    if (!ln || !Object.keys(ln.by).length) { this.ui.toast(tr('暂无可查看的命名结果'), 'info'); return; }
    if (ln.epoch !== this.docEpoch) { this.ui.toast(tr('上次命名结果属于另一个文档'), 'info'); return; }
    this._namingNotices = (this._namingNotices || []).filter((t) => {
      if (t.isConnected && (lang ? t._lang !== lang : false)) return true;
      t.remove();
      return false;
    });
    for (const l of langs) {
      const t = this.ui.toast(ln.by[l].head, 'info', null, 0, { detail: ln.by[l].detail, dismiss: tr('关闭'), owner:this.doc });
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
    if(binding.polymer)src.polymer=true;
    if (binding.smi) { src.smi = binding.smi; src.rd = binding.rd; }
    const gen = { lang, atoms: [...frag], src };
    if (ver === NAMING_VERSION) nameMadeNow(src, lang, name);
    if (biochemical) gen.mode='biochemical';
    if (Number.isSafeInteger(ver) && ver > 0) gen.ver = ver;
    if (typeof eng === 'string' && eng) gen.eng = eng.slice(0, 40);
    const fset = new Set(frag);
    const mine = [...doc.texts.values()].filter((t) => t.gen && t.gen.atoms.some((id) => fset.has(id)));
    const same = mine.filter((t) => t.gen.lang === lang && t.gen.mode === gen.mode);
    if (same.length) {
      const [keep, ...extra] = same;
      for (const t of extra) doc.texts.delete(t.id);
      if (!extra.length && keep.text === name && keep.gen.src?.key === gen.src.key && keep.gen.src?.topo === gen.src.topo && keep.gen.src?.geo === gen.src.geo && keep.gen.src?.solvate === gen.src.solvate && keep.gen.src?.declaration === gen.src.declaration && keep.gen.src?.polymer === gen.src.polymer && keep.gen.atoms.length === frag.length && keep.gen.ver === gen.ver && keep.gen.eng === gen.eng) return null;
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
    if (!atomsFor('zh').length && !atomsFor('en').length) { this.ui.toast(tr('名称对应的结构已删除，无法重新生成'), 'info'); return; }
    (async () => {
      for (const biochemical of [false,true]) for (const lang of ['zh', 'en']) {
        if (this.doc !== doc) return;
        const ids = atomsFor(lang, biochemical);
        if (ids.length && (await this.generateNames(lang, ids, doc, biochemical)) === 'stopped') return;
      }
    })();
  }

  // ------------------------------------------------------------ names to structures
  // Preview, ambiguous names and every Chinese name stay local.
  async lookupName(name, { signal, reader, online = false, onAsk = () => {} }) {
    const cas=/^\d{2,7}-\d\d-\d$/.test(name);
    const own = cas ? {} : await reader.read(name);
    signal?.throwIfAborted();
    if(own.polymer)return {polymer:own.polymer};
    // Do not commit the parser's first candidate, even when a
    // preview is still pending or the query would replace a selection.
    if (own.ambiguous)throw Object.assign(new Error(tr('本机无法确定唯一结构，请补充位次、构型或完整名称。')), {own:true});
    if (own.smiles) return { smiles: own.smiles, eta5:!!own.eta5,geometry:own.geometry,axis:own.axis,formulaField:own.formulaField };
    const reason = own.rest && own.rest !== name ? tr('本机无法解析：“{0}”无法识别。', own.rest)
      : own.message && !own.rest && !own.failed ? tr('本机无法解析这个名称（{0}）。', own.message) : tr('本机无法解析这个名称。');
    if (own.code==='label')throw Object.assign(new Error(tr('请核对同位素标记的位置和原子数')), {own:true});
    if (own.code==='condensed')throw Object.assign(new Error(tr('暂不支持该缩合阴离子的结构')), {own:true});
    if (own.code==='tribromide')throw Object.assign(new Error(tr('无法无损绘制三溴离子（Br₃⁻）')), {own:true});
    if (own.code==='salt'||own.bonding)
      throw Object.assign(new Error(own.bonding?tr('请核对成键数和位次'):tr('请核对成盐位点和离子配比')), {own:true});
    if (own.code==='ambiguous'||own.code==='locants')
      throw Object.assign(new Error(tr('本机无法确定唯一结构，请补充位次、构型或完整名称。')), {own:true});
    if (!online || own.chinese || /\p{Script=Han}/u.test(name) || own.failed || own.stopped ||
        (!cas && !/^[a-zA-Z0-9α-ωΑ-Ω′″µ,()[\]{}+/.\x27‐‑–\- \t]+$/u.test(name))) {
      throw Object.assign(new Error(cas?tr('CAS 号需查询 PubChem'):reason),{own:true});
    }
    onAsk();
    try { return await this.lookupPubChem(name, signal); }
    catch (e) { throw new Error((own.rest === undefined ? '' : reason + ' ') + tr('查询失败：') + (e.message || e) + tr('。请检查网络或名称拼写。')); }
  }

  async lookupPubChem(name, signal) {
    const q = encodeURIComponent(name);
    const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${q}/property/SMILES,IUPACName/JSON`;
    const txt = await backend.fetchText(url, signal);
    const o = JSON.parse(txt);
    const p = o?.PropertyTable?.Properties?.[0];
    const smi = p?.SMILES || p?.IsomericSMILES || p?.CanonicalSMILES || p?.ConnectivitySMILES;
    if (!smi) throw new Error(o?.Fault?.Message || tr('没有找到该名称'));
    return { smiles: smi, iupac: recordName(p.IUPACName), cid: Number.isSafeInteger(p.CID) && p.CID > 0 ? p.CID : null };
  }

  // ------------------------------------------------------------ input
  bindKeys() {
    // which element the keyboard brought focus to (Tab, arrows, Esc back to a
    // button…): Space / Enter press that one; focus put back on a button
    // after a mouse pick (a menu, a dialog) leaves Space to the canvas
    let lastInput = 'pointer';
    window.addEventListener('pointerdown', () => { lastInput = 'pointer'; this.editor.nudgeStroke=null; }, true);
    window.addEventListener('keydown', (e) => { if (![' ', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) lastInput = 'key'; }, true);
    document.addEventListener('focusin', (e) => { this.kbdFocus = lastInput === 'key' ? e.target : null; }, true);
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => {
      if(e.key===this.editor.nudgeStroke?.key)this.editor.nudgeStroke=null;
      this.editor.moveModifier(e);
      if (e.code === 'Space') { this.editor.spaceDown = false; this.editor.svg.classList.remove('panning'); }
    });
    const leave = () => releaseTarget(this.editor);
    this.editor.svg.addEventListener('blur', leave);
    this.editor.svg.addEventListener('wheel', leave, {capture:true, passive:true});
    window.addEventListener('blur', () => { this.editor.spaceDown = false; this.editor.nudgeStroke=null; leave(); });
  }

  onKey(e) {
    if(!e.repeat||e.key!==this.editor.nudgeStroke?.key||e.ctrlKey||e.metaKey)this.editor.nudgeStroke=null;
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
    if(stepStructure(ed,e)){e.preventDefault();return;}
    const jumping = e.key === 'Alt' || e.key === 'Shift' || (e.shiftKey && e.key.startsWith('Arrow'));
    if (ed.hover?.keyboard && (ctrl || (e.altKey && !jumping) || e.key === 'Tab' || e.key === ' ' ||
        ed.hasSelection() || ed.editing || document.activeElement !== ed.svg)) releaseTarget(ed);
    if (ed.moveModifier(e)) return;
    if (ed.drag) {
      // A pointer gesture owns its preview and any open history transaction.
      // Neither a binding nor a tool change may edit its objects mid-gesture.
      if (e.key==='Escape' || undoKey) ed.cancelDrag();
      if (!['Shift','Alt','Control','Meta'].includes(e.key)) e.preventDefault();
      return;
    }
    // keyboard focus in the right-hand panel: keys belong to its controls; Esc
    // goes back to the canvas, Ctrl shortcuts still work
    if (e.target instanceof Element && e.target.closest('.ins-float') && !ctrl) {
      if (e.key === 'Escape') { e.preventDefault(); e.target.blur?.(); ed.svg.focus({ preventScroll: true }); }
      return;
    }
    // (Ctrl+Z / Ctrl+Y from a field with nothing typed in it: the drawing's, see ui.js fieldKeys)
    if(!inField&&!this.ui.editLocked&&!this.ui.modal&&runBinding(this.ui,e))return;
    const saveEdit = ctrl && !e.altKey && kz === 's' &&
      ed.editing?.input === document.activeElement;
    if (inField && !(saveEdit || e.drawingUndo || (undoKey && !textEntry) || (ctrl && !e.altKey && (kz === 'tab' || kz === 'w')))) return;
    const k = e.key;
    const lower = k.length === 1 ? k.toLowerCase() : k;
    if (ctrl) {
      const shift = e.shiftKey;
      // The same command table supplies menu hints, search and keyboard actions.
      // Consume the whole chord so it can never fall through to Copy or Flip.
      if (e.ctrlKey && shift && e.altKey) {
        const letter=/^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : lower.toUpperCase();
        const action=this.ui.alignItems().find(it=>it.key==='Ctrl+Shift+Alt+'+letter);
        if (action) {
          e.preventDefault();
          if (!e.repeat && !e.isComposing && e.keyCode!==229 && !e.getModifierState?.('AltGraph') &&
              !action.disabled && !ed.tiltMode && !this.ui.popup) action.run();
          return;
        }
      }
      if (shift && (lower==='x' || e.code==='KeyX')) {
        e.preventDefault();
        if (!e.altKey && !e.isComposing && !e.repeat) this.ui.showReactionLayout();
        return;
      }
      if (shift && !e.altKey && (lower==='d' || e.code==='KeyD')) {
        e.preventDefault();
        if (!e.isComposing && !e.repeat) setTiltMode(ed,!ed.tiltMode);
        return;
      }
      if (shift && !e.altKey && (lower==='n' || e.code==='KeyN')) {
        e.preventDefault();
        if (!e.repeat && !e.isComposing && e.keyCode!==229) this.ui.showNameLookup();
        return;
      }
      if (shift && !e.altKey && (lower==='p' || e.code==='KeyP')) {
        e.preventDefault();
        if (!e.isComposing && !e.repeat) this.ui.showCommandSearch();
        return;
      }
      if (!shift && !e.altKey && (lower==='h'||e.code==='KeyH')) {
        e.preventDefault();
        if (!e.isComposing && !e.repeat && e.keyCode!==229) this.ui.showReplaceText();
        return;
      }
      if (!shift && !e.altKey && (lower === ',' || e.code === 'Comma')) {
        e.preventDefault();
        if (!e.isComposing && !e.repeat && e.keyCode !== 229) this.ui.showPreferences();
        return;
      }
      if (!shift && !e.altKey && (lower==='3'||lower==='4')) {
        e.preventDefault();
        if(!e.repeat&&!e.isComposing&&e.keyCode!==229&&!this.ui.popup){
          if(lower==='3')this.ui.zoomBox();else ed.previousView();
        }
        return;
      }
      if (!shift && !e.altKey && lower==='2') { e.preventDefault(); ed.fitSelection(); return; }
      if (shift && lower==='l' && !this.embedLive()) { e.preventDefault(); this.tabs.switcher(); return; }
      if (k.startsWith('Arrow') && !shift && !e.altKey && ed.hasSelection() && !ed.tiltMode) {
        e.preventDefault();
        if (!e.repeat) continueReaction(this, k.slice(5).toLowerCase());
        return;
      }
      if (lower === 'Tab') { e.preventDefault(); this.tabs.cycle(shift ? -1 : 1); return; }
      if (lower === 'w' && !this.embedLive()) { e.preventDefault(); this.tabs.close(); return; }
      const map = {
        n: () => this.newDoc(), o: () => this.open(), s: () => (shift ? this.saveAs() : this.save()),
        z: () => (shift ? this.history.redo() : this.history.undo()), y: () => this.history.redo(),
        c: () => this.copy(false), x: () => this.copy(true), v: () => (shift ? ed.flipSelection('v') : this.paste()),
        a: () => ed.selectAll(true), d: () => this.duplicate(), e: () => this.ui.showExport(),
        h: () => shift && ed.flipSelection('h'), k: () => shift ? this.cleanStructure() : this.ui.showNamingWorkbench(),
        i: () => this.ui.showImportSmiles(), f: () => shift ? this.ui.showAnalysis('search') : this.ui.showNameLookup(),
        '=': () => ed.zoomBy(1.25), '+': () => ed.zoomBy(1.25), '-': () => ed.zoomBy(0.8), '0': () => ed.fit(), '1': () => ed.setZoom(1),
        j: () => this.copyOle(), r: () => {
          if(!shift&&!e.altKey&&!e.repeat&&!e.isComposing&&e.keyCode!==229&&!this.ui.popup)this.ui.showRotation();
        }, p: () => this.ui.showPrint(), u: () => {}, l: () => {},
        g: () => { if (!ed.hasSelection()) return; if (shift) ungroupSelection(ed); else groupSelection(ed); },
      };
      const fn = map[lower];
      if (fn) {
        e.preventDefault();
        if(!this.embedLive()&&!e.repeat){
          const id=({i:'import',e:'export',k:shift?'clean':'naming',f:shift?'search':'nameLookup',p:'print',
            n:'newDoc',o:'open',s:shift?null:'save'})[lower];
          if(id)touchRecent(id);
        }
        fn();
      }
      return;
    }
    if (k === 'F1') { e.preventDefault(); this.ui.showShortcuts(); return; }
    if(k==='F4'&&!e.shiftKey&&!e.altKey&&!e.isComposing&&e.keyCode!==229){
      if(!e.repeat&&!this.ui.popup&&
        (document.activeElement===ed.svg||document.activeElement===document.body)&&repeatTurn(this.ui))e.preventDefault();
      return;
    }
    if (k === 'F5') { e.preventDefault(); return; }
    if (navigateTarget(ed,e)) { e.preventDefault(); return; }
    if(ed.pivotMode&&!ed.drag&&!e.isComposing&&k==='Escape'){
      e.preventDefault();ed.placePivot(false);return;
    }
    if (ed.tiltMode && !ed.drag && !e.isComposing && (k==='Enter' || k==='Escape' || k.startsWith('Arrow'))) {
      e.preventDefault();
      if (k==='Enter' || k==='Escape') setTiltMode(ed,false);
      else {
        const step=e.shiftKey ? 15 : e.altKey ? 1 : 5;
        nudgeTilt(ed,k==='ArrowLeft'?-step:k==='ArrowRight'?step:0,k==='ArrowUp'?-step:k==='ArrowDown'?step:0);
      }
      return;
    }
    // Space / Enter on a button the keyboard went to (toolbar, menu bar, tabs)
    // press it instead of panning the canvas; a button focus came back to
    // after a mouse pick (a menu, a dialog) leaves the keys to the canvas
    if ((k === ' ' || k === 'Enter') && e.target instanceof Element && e.target !== ed.svg && e.target === this.kbdFocus && e.target.closest('button, a[href], summary, [role="button"], [role="tab"], [role="menuitem"]')) return;
    if (k === ' ' || e.code === 'Space') { e.preventDefault(); if (!ed.spaceDown) { ed.spaceDown = true; ed.svg.classList.add('panning'); } return; }
    if (k === 'Escape') {
      e.preventDefault();
      if (ed.hasSelection()) { ed.clearSelection(); return; }
      ed.setTool(this.selectTool());
      this.ui.syncTool();
      return;
    }
    if (e.isComposing || e.keyCode===229) return;
    if ((k === 'Delete' || k === 'Backspace') && ed.hasSelection()) {
      e.preventDefault();
      ed.deleteSelection();
      return;
    }
    if ((document.activeElement===ed.svg||document.activeElement===document.body)&&selectedAtomKey(ed,e)){
      this.ui.updateHint();e.preventDefault();return;
    }
    if (ed.hover && ed.hoverKey(e)) {
      // A replacement can change the element without moving the target.
      if (ed.hover?.keyboard) this.ui.updateHint();
      e.preventDefault(); return;
    }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); ed.deleteSelection(); return; }
    if (k.startsWith('Arrow') && ed.hasSelection()) {
      e.preventDefault();
      const s = e.altKey ? .1 : e.shiftKey ? 10 : 1;
      const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[k];
      ed.nudge(d[0], d[1], e);
      return;
    }
    if (e.altKey) return;
    const toolKeys = {
      // (V: the way of selecting last chosen in its slot, frame or lasso)
      v: this.selectTool(), e: { kind: 'erase' }, '1': { kind: 'bond', variant: 'single' }, '2': { kind: 'bond', variant: 'double' },
      '3': { kind: 'bond', variant: 'triple' }, w: { kind: 'bond', variant: 'wedge' }, h: { kind: 'bond', variant: 'hashw' },
      z: { kind: 'chain' }, b: { kind: 'ring', size: 6, aromatic: true }, '4': { kind: 'ring', size: 4 }, '5': { kind: 'ring', size: 5 },
      '6': { kind: 'ring', size: 6 }, '7': { kind: 'ring', size: 7 }, '8': { kind: 'ring', size: 8 },
      '9': { kind: 'ring', size: 6, variant: 'chairL' }, '0': { kind: 'ring', size: 6, variant: 'chairR' },
      t: { kind: 'text' }, a: { kind: 'arrow', variant: 'arrow' },
    };
    const t = toolKeys[lower];
    if (t) { e.preventDefault(); this.ui.useTool({tool:t}); }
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
        catch (error) { this.ui.toast(tr('无法读取 {0}：{1}', f.name, error.message || error), 'err'); }
      }
      await this.openFileBatch(data);
    });
  }

  onToolChange() { this.ui?.syncTool(); }
  onPointerMove() { this.ui?.onPointer(); }
}

const app = new App();
// The offline browser fixtures have a local, non-WebView hostname. The
// desktop renderer and public web deployments have no global app object.
if(!window.chrome?.webview&&['opendraw.test','opendraw-caption.test','localhost','127.0.0.1'].includes(location.hostname))window.__app = app;
app.init();
export { BOND_TOOLS, PRESETS, matchPreset, analyze };
