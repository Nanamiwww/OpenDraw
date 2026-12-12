// User interface: menus, palette, inspector, style switcher, dialogs.

import { icon } from './icons.js';
import { SOLVATE_FIELD, SOLVENTS, isSolvateField, parseSolvate, recordSolvate, MAX_SOLVATE_COMPONENTS, conflictingSolvateRecord, solvateConflictReason } from './solvate.js';
import { namingInput } from './namer.js';
import { showNamingWorkbench, EXACT_MASS_TIP } from './naming-workbench.js';
import { solventInComponent } from './naming.js';
import { DECLARATION_FIELDS, declaredScopes, declarationExportReason } from './record-declarations.js';
import { PT_GEOMETRY_FIELD, COORD_GEOMETRY_FIELD, touchesPtGeometry, geometryExportReason } from './pt-geometry.js';
import { allStyles, presetById, makeStyle, matchPreset, saveCustomStyle, deleteCustomStyle, safeFontName, STYLE_KEYS, PRESETS } from './styles.js';
import { captionFonts } from './caption-editor.js';
import { Doc, recordName, fieldKey, fieldValue, recordConflicts, mergeRecordData, sourceKey, MAX_FIELDS, MAX_RECORD_NAME, MAX_ATOM_LABEL } from './model.js';
import { buildScene } from './render.js';
import { svgDocument, itemsToSvg } from './svgout.js';
import { summarize, formulaHtml, formulaText, analyze, atomKind, unsaturation, hrmsIons, hrmsText, eaText, eitherPlainReason } from './chem.js';
import { identifiers, applyLabel, labelEditText } from './io.js';
import { exportScope, exportGeometry, sdfEntries, checkSdfPreview, makeMol, singleRecord, molStyleLosses, styleLossText, openStereoGroupChecks, stereoGroupNote } from './exporter.js';
import { TEMPLATE_GROUPS } from './templates.js';
import { loadUserTemplates, addUserTemplate, removeUserTemplate, restoreUserTemplate, templateFromAtoms, defaultAttach } from './usertemplates.js';
import { tplFusion } from './layout.js';
import { PERIODIC_LAYOUT, elementColor, MAX_ISO } from './elements.js';
import { backend } from './backend.js';
import { recoveryTime } from './recovery.js';
import * as RDK from './rdkit.js';
import { staleRecords, staleParts, userEdited, trackedProp, nameStale } from './identity.js';
import { escapeHtml, fmt, ptToCm, PX_PER_PT, debounce, PT_PER_CM, trimNum, clamp } from './util.js';

// generated names out of date, in a few words: '2 个名称与当前结构不一致'
function staleHead(n, states) {
  const s = new Set(states), N = `${n} 个名称`;
  if (s.size === 1 && s.has('gone')) return `${N}对应的结构已删除`;
  if (s.size === 1 && s.has('rules')) return `${N}按旧版规则生成`;
  return `${N}与当前结构不一致`;
}

// why generated names are out of date (nameStale states), one sentence
function staleWhy(states) {
  const s = new Set(states);
  if (s.size === 1 && s.has('gone')) return '对应的结构已删除。';
  if (s.size === 1 && s.has('rules')) return '名称受已修订的旧版规则影响，请按当前结构重新生成。';
  if (!s.has('rules')) return s.has('gone') ? '对应结构已更改或删除，请核对名称。' : '结构已更改，原名称已过期。';
  return '结构已改动、已删除，或名称受已修订的旧版规则影响。';
}

const MIXED = Symbol('mixed');
// the common value of f over a list, or MIXED
const common = (list, f) => {
  if (!list.length) return MIXED;
  const v0 = f(list[0]);
  return list.every((x) => f(x) === v0) ? v0 : MIXED;
};

const SAMPLE = { atoms: [['C', 1.212, 2.567], ['C', 1.212, 1.567], ['N', 0.346, 1.067], ['C', 0.346, 0.067], ['O', 1.212, -0.433], ['C', -0.52, -0.433], ['C', -1.386, 0.067], ['C', -2.252, -0.433], ['C', -2.252, -1.433], ['O', -3.118, -1.933], ['C', -1.386, -1.933], ['C', -0.52, -1.433], ['C', 2.078, 1.067], ['O', 2.078, 0.067], ['O', 2.944, 1.567]], bonds: [[1, 0, 1, 'hashw'], [1, 2, 1, ''], [2, 3, 1, ''], [3, 4, 2, ''], [3, 5, 1, ''], [5, 6, 2, ''], [6, 7, 1, ''], [7, 8, 2, ''], [8, 9, 1, ''], [8, 10, 1, ''], [10, 11, 2, ''], [1, 12, 1, ''], [12, 13, 2, ''], [12, 14, 1, ''], [11, 5, 1, '']] };

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}

// Keys typed in a field of the panel stay in it (Delete, letters, arrows…),
// except Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z while nothing has been typed there
// since it got the focus: those undo or redo the drawing, as the toolbar does
// (after a button of the panel changed the structure, the keyboard may still
// be in a field). Once something was typed (even if deleted again, or not a
// number yet, as "-" in a number field), they are the field's own.
// Field names often used in SD files, offered while a field name is typed
// (any other name can still be typed).
const FIELD_NAMES = [['Compound_ID', '化合物编号'], ['CAS', 'CAS 号'], ['Batch', '批号'], ['Source', '来源'], ['Yield', '产率'], ['Purity', '纯度'], ['MP', '熔点'], ['Appearance', '外观'], ['Rf', 'Rf 值'], ['Reference', '文献'], ['Notes', '备注']];
FIELD_NAMES.push(...Object.entries(DECLARATION_FIELDS));
FIELD_NAMES.push([SOLVATE_FIELD, '结晶溶剂与主体的比例，如 water 1/2 或 water 1; ethanol 1']);
FIELD_NAMES.push([PT_GEOMETRY_FIELD, '二氨二卤合铂(II)的方平面几何：cis（顺式）或 trans（反式）']);
FIELD_NAMES.push([COORD_GEOMETRY_FIELD, '单核配位构型，含 delta（Δ）和 lambda（Λ）']);
const COORD_GEOMETRY_TIP = '按已知构型填一项，程序不从平面图推断。delta（Δ）和 lambda（Λ）仅适用于受支持的单核六配位结构，且须有三个相同的双齿配体。两种单齿配体组成的方平面 MA₂B₂ 用 square-cis 或 square-trans，八面体 MA₄B₂ 用 oct-cis 或 oct-trans，MA₃B₃ 用 fac 或 mer。';
const RADICAL_OPTIONS = ['无', '1 个未成对电子', '2 个未成对电子'];
const RADICAL_TIP = '同一原子上标 1 个未成对电子对应 MOL RAD=2（二重态），标 2 个对应 RAD=3（三重态）。请勿用两个点表示孤对电子或单重态。';
const MR = '<i>M</i><sub>r</sub>';
const RELATIVE_MASS_TIP = '相对分子质量，无量纲。标记原子按指定同位素计算，其余按平均原子量计算。';
function fieldNameList() {
  const id = 'sdf-field-names';
  if (!document.getElementById(id)) document.body.append(h('datalist', { id }, ...FIELD_NAMES.map(([v, l]) => h('option', { value: v, label: l }))));
  return id;
}

function fieldKeys(el, onKey = null) {
  let typed = false;
  el.addEventListener('focus', () => { typed = false; });
  el.addEventListener('input', () => { typed = true; });
  el.addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) { e.stopPropagation(); return; } // an input method at work
    const k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === 'tab' || k === 'w')) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === 'z' || k === 'y') && !typed && !el.validity?.badInput) { e.drawingUndo = true; return; }
    e.stopPropagation();
    onKey?.(e);
  });
  return el;
}

// a section summary as unbreakable phrases: " · " stays between them (a line
// may break there); "、" stays at the end of the phrase before it
function phrases(list, sep) {
  const items = list.filter(Boolean);
  if (sep === '、') return items.map((x, i) => h('span', { class: 'ph' }, i < items.length - 1 ? x + sep : x));
  return items.flatMap((x, i) => (i ? [sep, h('span', { class: 'ph' }, x)] : [h('span', { class: 'ph' }, x)]));
}

// the diagnosis's statuses and results, as the dialog words them
const DIAG_WORD = { pass: '通过', fail: '未通过', unconfirmed: '未确认', skipped: '未执行', inferred: '推断', info: '参考' };
const DIAG_RESULT = { pass: '全部通过。', fail: '有未通过的项目。', unconfirmed: '未发现失败项。部分项目未确认或未执行。', stopped: '诊断已停止，结果不完整。' };
function diagText(st) {
  const lines = [`OpenDraw Word / PPT 诊断（${st.Started || ''} – ${st.Ended || ''}）`, DIAG_RESULT[st.Result] || st.Result, ''];
  for (const it of st.Items || []) lines.push(`[${DIAG_WORD[it.Status] || it.Status}] ${it.Name}`);
  return lines.join('\r\n');
}

// A missing bridge reply must not leave a blank, unclosable diagnosis view.
// This bounds the UI wait, not the Office operation or its cleanup.
function diagRead() {
  let timer;
  return Promise.race([
    backend.officeDiagState(),
    new Promise((resolve) => { timer = setTimeout(() => resolve(null), 8000); }),
  ]).catch(() => null).finally(() => clearTimeout(timer));
}

function diagStopRequest(runID) {
  let timer;
  return Promise.race([
    backend.officeDiagStopRun(runID),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('未收到停止确认，可以重试；诊断可能仍在清理。')), 8000); }),
  ]).finally(() => clearTimeout(timer));
}

// import checks: one line each in the panel, a full sentence in the dialog
// the record name (written as the first line of MOL / SDF records) and where
// it came from, shown only when it matters
const RECORD_NAME_TIP = '记录名：写入 MOL / SDF 的第一行。它不是由结构生成的系统名称。';
// a name read from a file that also carried identity fields (CID, IUPAC…):
// it may be a title an earlier lookup wrote, or the user's own label
function nameUnsure(rec) { return !!(rec?.name && rec.src && rec.src.via === 'file' && !rec.src.nameAuto); }
function nameTag(rec, stale) {
  if (!rec?.name || !rec.src) return null;
  const tag = (text, title, warn = false) => h('span', { class: 'ntag' + (warn ? ' warn' : ''), title }, text);
  if (rec.src.nameAuto) return stale ? tag('待更新', '按旧结构查询得到的名称，与当前结构不符；导出时不写入', true) : tag('查询', '按结构在 PubChem 查询得到；结构改动后会标为待更新');
  if (stale && nameUnsure(rec)) return tag('待确认', '名称来自导入的文件，来源不明；结构已修改，请确认是否仍适用', true);
  if (rec.src.via === 'user' || rec.src.via === 'lookup') return tag('手填', '手动输入的名称，结构改动不影响它');
  return null;
}

const CHECK_SHORT = {
  'nh-guess': 'N–H 位置由程序推断',
  'rdkit-kekule': '无法确定 N–H 位置',
  '3d': '三维坐标已投影到平面',
  sgroups: '部分 S-group 信息未保留',
  'stereo-groups': '相对 / 不确定立体分组',
};
function checkText(it, nFocus) {
  if (it.kind === 'nh-guess') return `N–H 的位置是推测的${nFocus ? '（相关的 N 已圈出）' : ''}：文件用芳香键表示，没写 H 在哪个 N 上，请核对互变异构体。`;
  if (it.kind === 'rdkit-kekule') return 'N–H 的位置推断不出，按 RDKit 的解释读入：H 可能缺失或位置不对，请核对分子式。';
  if (it.kind === '3d') return '三维坐标已压成平面，可用“整理结构”重新排布。';
  if (it.kind === 'stereo-groups' && it.retained) return `已保留${it.text || '相对或不确定立体分组'}。这些楔键无法确定唯一立体异构体，普通 SMILES、标准 InChI 和绝对构型名称不可用。`;
  if (it.kind === 'stereo-groups') return `文件里的增强立体分组没有保留${it.text ? `（${it.text}）` : ''}${nFocus ? '，涉及的手性中心已圈出' : ''}：这些中心原是相对构型或构型不确定，这里只剩楔键，导出、查询时会被当作确定的绝对构型，请核对。`;
  return `${it.text ? it.text + ' 类 ' : ''}S 基团未导入，导出文件将缺少此信息${nFocus ? '（涉及的原子已圈出）' : ''}。`;
}

// a menu that drops down from the top bar scrolls instead of running past the
// bottom of the window
function fitBelow(el) {
  const r = el.getBoundingClientRect();
  if (r.bottom > window.innerHeight - 6) el.style.maxHeight = `${Math.max(120, window.innerHeight - r.top - 6)}px`;
  if (el.style.left) el.style.left = `${clamp(r.left, 6, Math.max(6, window.innerWidth - el.offsetWidth - 6))}px`;
}

// A split entry still references its source record. Count its output name
// and fields after all partial-record and stale-identity filtering.
function sdfPreview(doc, only, entries, version) {
  if (!entries.length) return { blocked: true, size: '没有可导出的结构', info: '文字和箭头不写入 SDF。' };
  const sources = new Set([...only.atoms].map(id => doc.atoms.get(id)?.rec).filter(id => doc.records.has(id)));
  const loose = entries.filter(e => !e.rec).length;
  const input = [sources.size && `${sources.size} 条记录`, loose && `${loose} 个未归组结构`].filter(Boolean).join('、');
  const written = new Set(), dropped = new Set();
  let names = 0, fields = 0, nameDropped = false;
  try {
    if (conflictingSolvateRecord(doc, only.atoms)) throw new Error(solvateConflictReason);
    checkSdfPreview(doc, entries, version);
    for (const e of entries) {
      if (e.name.trim()) names++;
      else if (e.rec?.name.trim()) nameDropped = true;
      const keys = new Set(e.props.map(([k]) => fieldKey(k)).filter(Boolean));
      if (keys.size) fields++;
      for (const key of keys) written.add(key);
      for (const [key] of e.rec?.props || []) if (!keys.has(key)) dropped.add(key);
    }
  } catch (error) {
    return { blocked: true, size: `输入 ${input}，当前设置无法导出 SDF`, info: error.message };
  }
  const list = keys => {
    const labels = keys.size <= 3 ? [...keys].join('、') : '';
    return labels && labels.length <= 24 ? labels : `共 ${keys.size} 种`;
  };
  const notes = [];
  if (nameDropped) notes.push(names ? '部分记录名不写入。' : '原记录名不写入。');
  if (written.size) notes.push(`写入字段 ${list(written)}。`);
  if (dropped.size) notes.push(`${[...dropped].some(k => written.has(k)) ? '部分条目' : ''}省略字段 ${list(dropped)}。`);
  notes.push('文字和箭头不写入 SDF。');
  return {
    size: `输入 ${input} → 输出 ${entries.length} 条，${names} 条有记录名，${fields} 条有数据字段`,
    info: notes.join(''),
  };
}

// an icon as an element (for flex rows, where a wrapping span would collapse)
const svgIcon = (name) => h('span', { html: icon(name) }).firstElementChild;

// the status bar names what a click or drag does now (F1 lists everything)
const TOOL_HINTS = {
  select: '框选 · 拖动选中内容或选框移动 · Shift 多选',
  lasso: '沿要选的部分画一圈 · Shift 增选 · Esc 取消',
  erase: '单击或拖过对象删除',
  bond: '单击放键 · 拖动画任意角度 · 单击键改键型',
  chain: '拖动画碳链',
  ring: '单击放环 · 单击键稠合 · 拖动旋转',
  tpl: '单击放置 · 拖动旋转',
  atom: '单击原子替换 · 单击空白处放原子',
  charge: '单击原子改电荷',
  radical: `单击原子：${RADICAL_OPTIONS[1]} → ${RADICAL_OPTIONS[2]} → 无`,
  text: '单击输入文字 · Ctrl+Enter 完成',
  arrow: '拖动画箭头',
};

export class UI {
  constructor(app) {
    this.app = app;
    this.popup = null;
    this.modal = null;
    this.tplGroup = TEMPLATE_GROUPS[0].id;
    this.lastTpl = null;
    this.desktop = false;
    this.embed = null; // editing an object of Word / PowerPoint (app.embed)
    this.editLocked = false; // closing: see lockEditing
    this.oleLast = null; // the last double-click check's outcome: see oleRemember
    this.infoSeq = 0;
    this.refreshInfoSoon = debounce(() => this.refreshInfo(), 150);
  }

  get ed() { return this.app.editor; }
  get doc() { return this.app.doc; }

  build() {
    this.buildMenubar();
    this.buildQuickbar();
    this.buildZoom();
    this.buildPalette();
    this.buildInspector();
    const sw = document.getElementById('styleSwitch');
    sw.querySelector('.ss-icon').innerHTML = icon('journal');
    sw.querySelector('.ss-chev').innerHTML = icon('chevron');
    sw.addEventListener('click', () => this.toggleStylePopover());
    document.getElementById('sbChecks')?.addEventListener('click', () => this.showImportChecks());
    // show / hide the right-hand panel
    this.insToggle = h('button', { class: 'iconbtn ins-toggle', type: 'button', html: icon('sidebar') });
    this.insToggle.addEventListener('click', () => this.setInspectorHidden(!this.app.settings.inspectorHidden));
    sw.after(this.insToggle);
    this.setInspectorHidden(!!this.app.settings.inspectorHidden, false);
    // notices centred on the canvas (UI-24-01): follows the window, the
    // panels' widths and the right-hand panel shown or hidden
    const wrap = document.getElementById('canvasWrap');
    if (wrap && typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => this.placeToasts());
      observer.observe(wrap);
      const panel = document.getElementById('inspectorFloat');
      if (panel) observer.observe(panel); // constrain guide width, never move its centre
    }
    new MutationObserver(() => this.queueToastLayout()).observe(document.getElementById('toasts'), { childList: true, subtree: true });
    window.addEventListener('resize', () => this.placeToasts());
    this.placeToasts();
    document.getElementById('emptyState').addEventListener('click', (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'draw') {
        // a drawing tool (the bond, unless one is chosen already), the
        // keyboard on the canvas, and the middle of the canvas cleared
        if (['select', 'erase'].includes(this.ed.tool.kind)) { this.ed.setTool({ kind: 'bond', variant: 'single' }); this.syncTool(); }
        this.esDismissed = this.app.docEpoch;
        this.updateEmpty();
        this.ed.svg.focus({ preventScroll: true });
      }
      if (act === 'benzene') { this.ed.setTool({ kind: 'ring', size: 6, aromatic: true }); this.syncTool(); this.placeAtCenter(); }
      if (act === 'smiles') this.showImportSmiles();
      if (act === 'name') this.showNameLookup();
      if (act === 'open') this.app.open();
    });
    document.addEventListener('pointerdown', (e) => {
      if (!this.popup) return;
      // menus, their submenus and popovers all live in #popups
      if (e.target.closest?.('#popups') || (this.popup.anchor && this.popup.anchor.contains(e.target))) return;
      this.closePopup();
    }, true);
    let rq = 0;
    window.addEventListener('resize', () => {
      this.closePopup();
      cancelAnimationFrame(rq);
      rq = requestAnimationFrame(() => this.layoutTopbar());
    });
    this.layoutTopbar();
    document.fonts?.ready?.then(() => this.layoutTopbar());
  }

  setInspectorHidden(hidden, save = true) {
    document.getElementById('app').classList.toggle('no-inspector', hidden);
    this.insToggle.classList.toggle('on', !hidden);
    this.insToggle.title = hidden ? '显示右侧面板' : '隐藏右侧面板';
    this.insToggle.setAttribute('aria-pressed', String(!hidden));
    this.insToggle.setAttribute('aria-controls', 'inspectorFloat');
    this.placeToasts();
    if (save) { this.app.settings.inspectorHidden = hidden; this.app.saveSettings(); this.layoutTopbar(); if (!hidden) this.refresh(); }
  }

  placeAtCenter() {
    const ed = this.ed;
    const c = ed.viewCenterDoc();
    ed.drag = { kind: 'tpl', start: c, moved: false, hit: null };
    ed.finishTemplate(ed.drag, c);
    ed.drag = null;
    ed.requestRender();
  }

  setDesktop(d) { this.desktop = d; this.updateCopyButton(); }

  // While the window closes (or saves on the way out) nothing may change the
  // drawing: a veil takes all pointer input, the key handler ignores keys,
  // and the field being edited is committed first. It shows its message
  // only if closing takes a moment. unlockEditing() if closing fails.
  lockEditing(msg) {
    this.editLocked = true;
    this.closePopup();
    if (this.ed.drag) this.ed.cancelDrag();
    document.activeElement?.blur?.(); // commits a field of the side panel
    let v = document.getElementById('busyVeil');
    if (!v) {
      v = h('div', { id: 'busyVeil', class: 'busy-veil', role: 'status', 'aria-live': 'polite' }, h('div', { class: 'busy-card' }));
      document.body.append(v);
    }
    v.querySelector('.busy-card').textContent = msg;
    v.classList.remove('shown');
    v.hidden = false;
    clearTimeout(this.veilTimer);
    this.veilTimer = setTimeout(() => v.classList.add('shown'), 250);
  }

  unlockEditing() {
    this.editLocked = false;
    clearTimeout(this.veilTimer);
    const v = document.getElementById('busyVeil');
    if (v) { v.hidden = true; v.classList.remove('shown'); }
    if (this.app.resumeStartupOpen) setTimeout(this.app.resumeStartupOpen, 0);
  }

  // editing an object of Word / PowerPoint: a bar under the top bar says so;
  // 新建 / 打开 give way to 更新文档
  setEmbedded(em) {
    this.embed = em;
    this.renderEmbedBar();
    this.app.tabs?.render();
    this.buildQuickbar();
    this.updateUndo();
    this.onView(); // the rebuilt zoom label
    this.layoutTopbar();
  }

  renderEmbedBar() {
    const bar = document.getElementById('embedBar');
    let em = this.embed;
    if (em?.orphaned) {
      const visible = em.orphanSession === this.app.recSession && !this.app.filePath && !em.noticeDismissed;
      if (this.orphanNoticeVisible === visible) return;
      this.orphanNoticeVisible = visible;
      if (!visible) em = null;
    } else this.orphanNoticeVisible = undefined;
    document.getElementById('app').classList.toggle('embedding', !!em);
    bar.hidden = !em;
    bar.innerHTML = '';
    if (!em) return;
    const app = this.app;
    const doc = (em.hostDoc || '').split(/[\\/]/).pop().trim() || em.hostApp || 'Office 文档';
    const b = (label, run, primary = false) => {
      const el = h('button', { type: 'button', class: 'btn small' + (primary ? ' primary' : '') }, label);
      el.addEventListener('click', run);
      return el;
    };
    // only the document name shortens; what closing does always stays readable
    const text = (note) => h('span', { class: 'eb-text' },
      h('span', { class: 'eb-doc', title: doc }, doc), h('span', { class: 'eb-what' }, ' 中的结构式'), h('span', { class: 'eb-note' }, note));
    bar.classList.toggle('warn', em.orphaned || em.broken);
    if (em.orphaned) {
      bar.append(h('span', { class: 'eb-text' }, h('span', { class: 'eb-note' }, '连接已断开，无法更新文档。请另存文件。')), b('另存为…', () => app.saveAs(), true),
        b('关闭提示', () => { em.noticeDismissed = true; this.renderEmbedBar(); }));
      return;
    }
    if (em.broken) {
      bar.append(text(' · 原始数据读取失败，已保留原文档'), b('另存一份…', () => app.saveCopyAs()), b('关闭', () => app.closeEmbedded(false)));
      return;
    }
    bar.append(text(' · 关闭窗口时自动更新 · Ctrl+S 立即更新'),
      b('更新文档', () => app.updateEmbedded(), true), b('放弃修改并关闭', () => app.closeEmbedded(false)));
  }

  // Ctrl+J before OpenDraw is registered as the objects' editor (or another
  // copy of it is): 'register' | 'keep' | 'image' | 'cancel'. Enabling
  // changes this Windows user's settings – and, MachineToo, those for all
  // users (the reason in 详情).
  askOleRegister(st) {
    const other = st.Registered && !st.Current && !st.Missing;
    const body = h('div', { class: 'olereg' });
    const why = st.MachineToo ? `OpenDraw 正以管理员权限运行，用户账户控制 (UAC) 已开启：以管理员权限运行的 Word 或 PowerPoint 可能无法读取当前用户设置，所以同时${other ? '修改' : '设置'}全电脑关联。` : '';
    if (other) {
      body.append(h('p', {}, '改用此版本打开？'),
        h('p', { class: 'hint' }, `已有对象也会改用此版本打开${st.MachineToo ? '，对本机所有用户生效' : ''}。现在使用的是：`), h('p', { class: 'hint path' }, st.Path));
      if (why) body.append(this.oleDetails([why]));
      return this.openModal('复制为可编辑对象', body, [
        { label: '取消', value: 'cancel' },
        { label: '保留原设置', value: 'keep' },
        { label: '改用此版本', value: 'register', primary: true },
      ], { cancelValue: 'cancel' });
    }
    body.append(h('p', {}, `启用后，可在 Word / PPT 中双击编辑结构式。${st.MachineToo ? '对本机所有用户生效。' : '仅对当前用户生效。'}`));
    if (st.Missing) body.append(h('p', { class: 'hint' }, '原关联程序已移除。'));
    body.append(this.oleDetails([
      why || '不需要管理员权限。',
      '可在“文件 → Word / PPT 双击编辑…”中停用。',
      st.Missing ? `原来启用的程序：${st.Path}` : '',
    ]));
    return this.openModal('复制为可编辑对象', body, [
      { label: '取消', value: 'cancel' },
      { label: '只复制图片', value: 'image' },
      { label: '启用并复制', value: 'register', primary: true },
    ], { cancelValue: 'cancel' });
  }

  // Startup is read-only. Show one notice without moving the focus, even
  // when the two Windows checks finish on opposite sides of a user dialog.
  async offerStartupSettings() {
    if (this._startupSettingsChecked || !this.desktop || this.app.embed) return;
    this._startupSettingsChecked = true;
    const { settings } = this.app;
    const unavailable = () => !this.desktop || this.app.embed || this.editLocked;
    const present = async () => {
      if (unavailable()) return;
      if (this.modal || this.popup) { setTimeout(present, 500); return; }
      const [files, ole] = await Promise.all([
        settings.fileAssociationsSeen ? null : backend.fileAssociationStatus().catch(() => null),
        this.readStartupOleStatus(),
      ]);
      if (unavailable()) return;
      if (this.modal || this.popup) { setTimeout(present, 500); return; }
      const showFiles = files?.Supported && !settings.fileAssociationsSeen;
      const firstOle = ole.Supported && !ole.ReadError && !ole.Current && !ole.Registered && !settings.oleSetupSeen;
      const showOle = firstOle || (ole.Supported && (ole.ReadError || (!ole.Current && ole.Registered)));
      if (!showFiles && !showOle) return;
      const actions = [];
      let message = '可选择默认用 OpenDraw 打开的文件类型';
      if (showOle) {
        message = ole.ReadError ? '无法检查 Word / PPT 双击编辑设置'
          : !ole.Registered ? 'Word / PPT 双击编辑尚未启用'
          : ole.Missing ? 'Word / PPT 关联的程序已不存在' : 'Word / PPT 关联与当前版本不一致';
        actions.push({ label: '双击编辑…', run: () => this.offerOleStartup() });
      }
      if (showFiles) actions.push({ label: '默认应用…', run: () => this.showFileAssociations(true) });
      const notice = this.toast(message, 'info', actions, 12000, { dismiss: '关闭' });
      notice.classList.add('setup-notice');
      if (showFiles) settings.fileAssociationsSeen = true;
      if (firstOle) settings.oleSetupSeen = true;
      if (showFiles || firstOle) this.app.saveSettings();
    };
    return present();
  }

  showFileAssociations(first = false) {
    if (!this.desktop || this.app.embed) return;
    const groups = [
      ['OpenDraw 文档（.chemdoc）', ['.chemdoc']],
      ['MOL 结构（.mol）', ['.mol']],
      ['SDF 结构集（.sdf、.sd）', ['.sdf', '.sd']],
      ['SMILES 结构（.smi、.smiles）', ['.smi', '.smiles']],
    ];
    const notice = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite' }, '正在检查默认应用…');
    const body = h('div', { class: 'fileassoc' }, h('p', {}, first ? '让 .chemdoc 文档默认用 OpenDraw 打开。' : '选择要默认用 OpenDraw 打开的文件类型。'));
    const inputs = [], rows = [];
    groups.forEach(([label, exts], i) => {
      if (i === 1) body.append(h('p', { class: 'hint' }, '其它格式也用 OpenDraw 打开？（可选）'));
      const input = h('input', { type: 'checkbox', checked: i === 0, 'data-extensions': exts.join(',') });
      const status = h('span', { class: 'hint' }); inputs.push(input); rows.push({ exts, status });
      body.append(h('div', { class: 'fileassoc-row' }, h('label', {}, input, ' ', label), status));
    });
    const machine = h('input', { type: 'checkbox', disabled: true, 'data-all-users': 'true' });
    const machineHint = h('p', { class: 'hint' }, '正在检查…');
    body.append(h('details', {}, h('summary', {}, '列表中没有 OpenDraw？'),
      h('label', {}, machine, ' 为所有用户登记此应用'), machineHint));
    body.append(h('p', { class: 'hint' }, '需要系统确认时，会直接打开设置页面。'), notice);
    let mine, busy = false, seq = 0, settingsOpened = false, lastState = null;
    const selected = () => inputs.filter(x => x.checked).flatMap(x => x.dataset.extensions.split(','));
    const current = () => this.modal === mine;
    const buttons = () => [...mine.dlg.querySelectorAll('.dfoot button')];
    const lock = (v) => { busy = v; if (current()) { buttons().slice(1).forEach(b => { b.disabled = v; }); inputs.forEach(x => { x.disabled = v; }); machine.disabled = v || !lastState?.CanRegisterMachine; } };
    const update = (st, checked = false) => {
      if (!current()) return;
      if (!st?.Supported) { lastState = null; notice.textContent = '当前环境无法检查 Windows 默认应用。'; return; }
      lastState = st;
      machine.disabled = busy || !st.CanRegisterMachine;
      if (!st.CanRegisterMachine) machine.checked = false;
      machineHint.textContent = st.CanRegisterMachine ? '让本机所有用户都能选到此应用。默认打开方式仍需在系统页面确认。' : '需要时，可用管理员权限启动 OpenDraw，再勾选此项。';
      for (const row of rows) {
        const types = row.exts.map(ext => st.Types?.find(x => x.Extension === ext));
        row.status.textContent = types.every(t => t?.Current && !t.Error) ? '已用当前程序打开' : types.some(t => !t || t.Error) ? '未能确认' : '尚未设为当前程序';
        row.status.title = types.map((t,i) => `${row.exts[i]}：${t?.Error || t?.Executable || '没有默认应用'}`).join('\n');
      }
      const exts = selected(), all = exts.length && exts.every(ext => st.Types?.some(t => t.Extension === ext && t.Current && !t.Error));
      notice.textContent = all ? '所选类型已默认用当前 OpenDraw 打开。' : checked ? '仍有类型未生效，可继续设置或稍后处理。' : '选择后单击“设置默认应用”。';
    };
    const read = async (checked = false) => {
      const ticket = ++seq;
      try { const st = await backend.fileAssociationStatus(); if (current() && ticket === seq) update(st, checked); }
      catch (e) { if (current() && ticket === seq) { lastState = null; notice.textContent = '无法检查：' + (e.message || e); } }
    };
    this.openModal(first ? '默认打开方式' : '文件默认打开方式', body, [
      { label: first ? '暂不设置' : '关闭' },
      { label: '重新检查', run: async () => { if (!busy) { lock(true); await read(true); lock(false); } return false; } },
      { label: '设置默认应用', primary: true, run: async () => {
        if (busy) return false;
        const exts = selected(); if (!exts.length) { notice.textContent = '请至少选择一种文件类型。'; return false; }
        const allUsers = machine.checked && !!lastState?.CanRegisterMachine;
        lock(true); ++seq; buttons()[0].textContent = '关闭'; notice.textContent = '正在准备默认应用设置…';
        try {
          const st = await backend.configureFileAssociations(exts, allUsers);
          if (!current()) return false;
          update(st);
          if (!exts.every(ext => st?.Types?.some(t => t.Extension === ext && t.Current && !t.Error))) {
            await backend.openFileAssociationSettings(allUsers);
            if (current()) { settingsOpened = true; notice.textContent = '请在打开的页面选择 OpenDraw，返回后单击“重新检查”。'; }
          }
        } catch (e) { if (current()) notice.textContent = '未完成：' + (e.message || e); }
        finally { lock(false); }
        return false;
      } },
    ]);
    mine = this.modal;
    for (const input of inputs) input.addEventListener('change', () => {
      if (lastState) update(lastState, settingsOpened);
      else notice.textContent = '选择已更改，请重新检查默认应用。';
    });
    const onFocus = () => { if (settingsOpened && current() && !busy) read(true); };
    window.addEventListener('focus', onFocus);
    mine.onClose = () => { ++seq; window.removeEventListener('focus', onFocus); };
    read();
  }

  async readStartupOleStatus() {
    return await backend.oleStatus() || { Supported: true, ReadError: '未收到双击编辑设置。' };
  }

  // Only a click on the notice opens this dialog. Read both registry views
  // again before offering to change the current user's association.
  async offerOleStartup() {
    if (this._oleStartupChecked || !this.desktop || this.app.embed) return;
    this._oleStartupChecked = true;
    let st = await this.readStartupOleStatus(), deferred = false;
    if (!st.Supported || this.app.embed || this.editLocked) return;
    const present = async () => {
      if (this.app.embed || this.editLocked) return;
      if (this.modal || this.popup) { deferred = true; setTimeout(present, 500); return; }
      if (deferred) {
        deferred = false; st = await this.readStartupOleStatus();
        if (!st.Supported || this.app.embed || this.editLocked) return;
        if (this.modal || this.popup) { deferred = true; setTimeout(present, 500); return; }
      }
      if (st.ReadError) {
        const details = this.oleDetails([st.ReadError]);
        this.openModal('Word / PPT 双击编辑', h('div', {}, h('p', {}, '无法读取双击编辑设置，请稍后在设置中重试。'), details), [
          { label: '关闭', primary: true },
        ]);
        return;
      }
      if (st.Current) {
        this.toast('Word / PPT 已关联当前版本', 'ok');
        return;
      }
      const regs = st.Regs || [];
      const active = [32, 64].map(bits => regs.find(r => r.Bits === bits && !r.Machine && r.Path) || regs.find(r => r.Bits === bits && r.Machine && r.Path)).filter(Boolean);
      const differing = new Set(active.map(r => (r.Path || '').toLowerCase())).size > 1;
      const message = !st.Registered ? '尚未启用 Word / PPT 双击编辑。'
        : st.Missing ? 'Word / PPT 关联的程序已不存在。'
        : differing ? '32 位和 64 位的 Word / PPT 关联不一致。' : 'Word / PPT 仍关联另一个版本。';
      const body = h('div', { class: 'olereg' }, h('p', {}, message), h('p', { class: 'hint' }, '切换后，已有对象也将由当前版本打开。'));
      const details = this.oleDetails([st.Path ? `当前读取的设置：${st.Path}` : '没有读取到关联', '不同启动环境读取的设置可能不同；启用后会实际检查启动的程序。', '仅对当前用户生效。']);
      body.append(details);
      this.openModal('Word / PPT 双击编辑', body, [
        { label: '暂不修改', value: 'later' },
        { label: '改用当前版本', primary: true, value: 'enable', run: async () => {
          const own = this.modal;
          try { await backend.oleRegisterCurrentUser(); } catch (e) { this.oleError('启用', e, { modal: own }); return false; }
          if (this.modal === own) this.closeModal('enabled');
          await this.confirmOle();
          return false;
        } },
      ]);
    };
    present();
  }

  // generated names gone out of date in a picture or object about to go
  // out (what: 导出 / 复制 / 剪切): 'regen' | 'omit' | 'keep' | null
  // states: nameStale() of each ('changed' | 'gone' | 'rules')
  askStaleNames(n, what, states = ['changed']) {
    const canRegen = states.some((s) => s !== 'gone');
    const body = h('div', {}, h('p', {}, `${staleHead(n, states)}。`),
      h('p', { class: 'hint' }, canRegen ? `请重新生成后再${what}，也可在本次${what}时排除过期名称。` : `可在本次${what}时排除过期名称。`));
    if (new Set(states).size > 1) body.append(h('p', { class: 'hint' }, staleWhy(states)));
    return this.openModal('名称已过期', body, [
      { label: '取消', value: null },
      { label: '包含旧名称', value: 'keep' },
      canRegen ? { label: '重新生成', value: 'regen', title: '按当前结构重新生成名称；之后需要再操作一次' } : null,
      { label: '不含旧名称', value: 'omit', primary: true },
    ].filter(Boolean), { cancelValue: null });
  }

  // closing the Word / PowerPoint object writes its picture back:
  // 'close' | 'regen' | null (stay)
  askStaleOnClose(n, doc, states = ['changed']) {
    const canRegen = states.some((s) => s !== 'gone');
    const body = h('div', {}, h('p', {}, `图中 ${staleHead(n, states)}，关闭时会照样写进${doc}。`));
    if (new Set(states).size > 1) body.append(h('p', { class: 'hint' }, staleWhy(states)));
    return this.openModal('名称已过期', body, [
      { label: '返回编辑', value: null },
      { label: '仍然关闭并更新', value: 'close' },
      canRegen ? { label: '重新生成', value: 'regen', primary: true } : null,
    ].filter(Boolean), { cancelValue: null });
  }

  askStaleOnUpdate(n, doc, states = ['changed']) {
    const canRegen = states.some((s) => s !== 'gone');
    const body = h('div', {}, h('p', {}, `图中 ${staleHead(n, states)}。`),
      h('p', { class: 'hint' }, `可先重新生成；继续更新会将旧名称写进${doc}。`));
    return this.openModal('名称已过期', body, [
      { label: '取消', value: null },
      { label: '仍然更新', value: 'update' },
      canRegen ? { label: '重新生成', value: 'regen', primary: true } : null,
    ].filter(Boolean), { cancelValue: null });
  }

  confirmDropEmbed(doc) {
    const body = h('div', {}, h('p', {}, `放弃未更新的修改？${doc}中的结构式将保留上次更新的内容。`), h('p', { class: 'hint' }, '放弃的内容仍会留一份备份（文件 → 恢复未保存的绘图）'));
    return this.openModal('放弃修改', body, [
      { label: '继续编辑', value: false },
      { label: '放弃修改并关闭', value: true, primary: true },
    ], { cancelValue: false });
  }

  // a fold with the details (lines; empty ones are left out)
  oleDetails(lines) {
    const more = h('details', { class: 'more' }, h('summary', {}, '详情'));
    for (const l of lines) if (l) more.append(h('p', { class: 'hint path' }, l));
    return more;
  }

  // what one probe (OleCheck) found out: 'pass' – a program was really
  // started and it is this one; 'fail' – nothing answered, or another program
  // did; 'unconfirmed' – a program answered but which one could not be told,
  // or the check could not be made; 'inferred' – nothing was started, the
  // settings say. Only 'pass' is a pass.
  oleProbeStatus(p) {
    if (p.Status) return p.Status;
    if (p.NotRun) return 'unconfirmed';
    if (p.FromRegistry || p.Inferred) return 'inferred';
    return !p.OK ? 'fail' : !p.Exe ? 'unconfirmed' : p.Current ? 'pass' : 'fail';
  }

  oleProbeDetail(p) {
    if (p.NotRun) return `${p.Bits} 位启动检查未执行（${p.Error || '原因不明'}）`;
    const what = !p.OK ? p.Error || '没有回应' : !p.Exe ? '有程序回应，但无法确定是哪个程序' : p.Exe + (p.Version ? `（${p.Version}）` : '');
    return this.oleProbeStatus(p) === 'inferred' ? `${p.Bits} 位（按设置推断）：${what}` : `${p.Bits} 位启动实测：${what}`;
  }

  // the one result line of a check, from what a 64-bit client really started
  // (the 32-bit line in the details is only inferred): { kind: 'pass' |
  // 'fail' | 'other' | 'unconfirmed' | 'inferred', line, mismatch, warn32,
  // details }. st: the setting the check is about ('other': it names another
  // version, and that one opened). mismatch: the setting names this program,
  // yet another one started – the details name both.
  oleVerdict(chk, st = chk?.State) {
    const ps = chk?.Probes || [];
    const details = [];
    if (st?.Registered && st.Path) details.push(`当前读取的设置：${st.Path}${st.FromMachine ? '（全电脑关联）' : ''}`);
    details.push(...ps.map((p) => this.oleProbeDetail(p)));
    const p = ps.find((x) => x.Bits === 64) || ps[0];
    if (!p) return { kind: 'unconfirmed', line: `启动检查没有完成${chk?.Error ? `：${chk.Error}` : ''}。`, details };
    const name = p.Version ? `OpenDraw ${p.Version}` : 'OpenDraw';
    const s = this.oleProbeStatus(p);
    const same = (a, b) => !!a && !!b && a.replace(/\//g, '\\').toLowerCase() === b.replace(/\//g, '\\').toLowerCase();
    // Configured: the Go side compares the paths (short names and all)
    const configured = p.Configured ?? same(p.Exe, st?.Path);
    let v;
    if (s === 'pass') v = { kind: 'pass', line: `启动检查通过：${name}` };
    else if (s === 'unconfirmed') v = { kind: 'unconfirmed', line: p.NotRun || !p.OK ? `启动检查没有完成：${p.Error || '原因不明'}。` : '启动检查未确认：有程序回应，但无法确定是哪个程序。' };
    else if (s === 'inferred') v = { kind: 'inferred', line: `按设置推断：${!p.OK ? p.Error || '无法打开' : p.Current ? '双击将启动当前版本' : '双击将启动其他程序'}（未进行启动测试）。` };
    // the other version set up (kept on purpose) is what opened: said, not a failure
    else if (p.OK && st?.Registered && !st.Current && !st.Missing && configured) v = { kind: 'other', line: `启动检查：双击会打开另一个版本（${name}）。` };
    else v = { kind: 'fail', line: p.OK ? `启动检查未通过：实际启动的是${p.Version ? ` ${name}` : '另一个程序'}。` : `启动检查未通过：${p.Error || '没有回应'}。` };
    const notFound = !p.OK && ['0x80040154', '0x80070002', '0x80070003'].includes(p.HResult); // COM: no registration / no such program
    v.mismatch = v.kind === 'fail' && !!st?.Current && ((p.OK && !!p.Exe && !configured) || notFound);
    const q = ps.find((x) => x.Bits === 32);
    v.warn32 = v.kind === 'pass' && !!q && !(q.OK && q.Current);
    v.details = details;
    return v;
  }

  // the outcome of the last complete check ('pass', 'fail', ...): what the
  // next Ctrl+J may say about a double-click (null: not checked since the
  // setting last changed)
  oleRemember(v) {
    this.oleLast = v.kind === 'pass' && v.warn32 ? 'partial' : v.kind;
    return v;
  }

  // after enabling: success only once a double-click really opens this
  // program – the registry alone does not show it. copied: the structure is
  // on the clipboard as well.
  async confirmOle({ copied = false } = {}) {
    let wait = null;
    const slow = setTimeout(() => { wait = this.toast('正在检查 Word / PPT 双击时会打开哪个程序…', 'info', null, 50000); }, 800);
    const chk = await backend.oleCheck().catch(() => null);
    clearTimeout(slow);
    wait?.remove();
    const v = this.oleRemember(this.oleVerdict(chk));
    if (v.kind === 'pass' && !v.warn32) {
      this.toast(copied ? '已启用并复制：粘贴到 Word / PPT 后，双击结构式即可回到 OpenDraw 编辑' : '已启用。双击 Word 或 PowerPoint 中的结构式将启动当前版本', 'ok', null, copied ? 7000 : 5000);
      return true;
    }
    if (v.kind !== 'fail' && v.kind !== 'other') { // nothing wrong found, nothing confirmed either
      this.toast(copied ? '已复制，双击编辑尚未验证。' : '已启用，双击编辑尚未验证。', 'info', { label: '查看设置', run: () => this.showOleSettings() }, 10000);
      return true;
    }
    const title = copied ? '已复制，但双击检查未通过。' : '已启用，但双击检查未通过。';
    // A dialog opened meanwhile stays open; this notice waits until it closes.
    if (this.modal) { this.toast(title, 'err', { label: '查看设置', run: () => this.showOleSettings() }, 15000); return false; }
    const body = h('div', { class: 'olereg' }, h('p', {}, title));
    if (v.mismatch) body.append(h('p', { class: 'hint warn' }, '实际启动与当前读取的设置不一致。'));
    body.append(h('p', { class: 'hint' }, v.mismatch ? '请关闭所有 Word / PPT 窗口，从桌面或资源管理器直接启动 OpenDraw，再启用一次。'
      : '请关闭所有 Word / PPT 窗口后，在“文件 → Word / PPT 双击编辑…”中重新检查。'), this.oleDetails(v.details));
    const r = await this.openModal('Word / PPT 双击编辑', body, [{ label: '查看设置', value: 'settings' }, { label: '知道了', primary: true }]);
    if (r === 'settings') this.showOleSettings();
    return false;
  }

  // Ctrl+J once enabled: the copy worked; what a double-click opens is said
  // only as far as a check found out – the last one if it passed, else a new
  // one (st: the setting; embedded: editing an object Office opened here,
  // which shows a double-click opens this program)
  async oleCopied(st, { embedded = false } = {}) {
    const ok = () => this.toast('已复制为可编辑对象：粘贴到 Word / PPT 后双击即可编辑', 'ok', null, 4000);
    if (embedded) { ok(); return; }
    if (!st?.Current) { this.toast('已复制为可编辑对象（双击会用设置中的另一个版本打开）', 'info', null, 5000); return; }
    if (this.oleLast !== 'pass') {
      let wait = null;
      const slow = setTimeout(() => { wait = this.toast('已复制为可编辑对象，正在检查双击编辑…', 'info', null, 50000); }, 800);
      const chk = await backend.oleCheck().catch(() => null);
      clearTimeout(slow);
      wait?.remove();
      this.oleRemember(this.oleVerdict(chk, st));
    }
    const settings = { label: '查看设置', run: () => this.showOleSettings() };
    if (this.oleLast === 'pass') ok();
    else if (this.oleLast === 'fail' || this.oleLast === 'other') this.toast('已复制，但双击检查未通过。', 'err', settings, 12000);
    else this.toast('已复制，双击编辑尚未验证。', 'info', settings, 10000);
  }

  // a failed change: which settings could not be changed, whether they are
  // as before, the error itself behind 详情 (inside the initiating dialog,
  // if it is still open). The Go side puts everything back when a change fails and
  // says so when that failed too ("恢复原设置失败"); rolledBack: false when
  // the message comes from elsewhere and nothing is known about that.
  oleError(title, e, { rolledBack = true, modal = null } = {}) {
    const m = String(e?.message || e || '未知错误');
    const pre = [['无法更新全电脑关联：', '无法更新全电脑关联。'], ['无法更新当前用户的设置：', '无法更新当前用户的设置。']].find(([p]) => m.startsWith(p));
    if (!pre) { this.toast(`${title}失败：${m}`, 'err', null, 8000, { modal }); return; }
    const raw = m.slice(pre[0].length) || m;
    const same = rolledBack && !raw.includes('恢复原设置失败');
    this.toast(`${title}失败：${pre[1]}`, 'err', null, 12000, { modal, detail: same ? `${raw}\n设置没有改动。` : raw });
  }

  // 文件 → Word / PPT 双击编辑…: the setting as read here, one line on what a
  // double-click really opens; the rest in 详情
  async showOleSettings() {
    const st = await backend.oleStatus();
    if (!st?.Supported) { this.toast('只有 Windows 版能在 Word / PPT 中双击编辑结构式', 'err'); return; }
    if (st.ReadError) { this.toast('无法读取双击编辑设置，请稍后重试。', 'err', null, 10000, { detail: st.ReadError }); return; }
    const body = h('div', { class: 'olereg' },
      h('p', {}, '用 Ctrl+J 复制的结构式粘贴到 Word / PPT 后，双击即可回到 OpenDraw 编辑，关闭窗口时自动更新文档。'));
    const notes = [];
    const more = this.oleDetails([]);
    if (!st.Registered) body.append(h('p', { class: 'hint' }, '尚未启用。可立即启用，或在首次按 Ctrl+J 时设置。'));
    else {
      const tags = [st.FromMachine && '全电脑关联', st.Missing ? '程序已不存在' : !st.Current && '另一个版本'].filter(Boolean);
      body.append(h('p', {}, '当前设置：', h('span', { class: 'path' }, st.Path), tags.length ? `（${tags.join('，')}）` : ''));
      const line = h('p', { class: 'hint' }, '启动检查：正在检查…');
      body.append(line);
      backend.oleCheck().catch(() => null).then((chk) => {
        if (!line.isConnected) return;
        const v = this.oleRemember(this.oleVerdict(chk, st));
        line.textContent = v.line;
        line.className = 'hint' + (v.kind === 'pass' ? ' good' : v.kind === 'fail' ? ' warn' : '');
        if (v.warn32) line.after(h('p', { class: 'hint warn' }, '按当前设置，32 位 Office 将启动其他版本。请查看“详情”。'));
        if (v.mismatch) {
          // enabling again writes the keys anew (which also makes Windows read them again)
          const again = h('button', { class: 'inlinebtn', type: 'button' }, '重新启用');
          again.addEventListener('click', () => enable('重新启用').run());
          line.after(h('p', { class: 'hint warn' }, '实际启动与当前读取的设置不一致。请从桌面或资源管理器直接启动 OpenDraw 后重新启用。', again));
        }
        more.querySelector('summary').after(...v.details.map((l) => h('p', { class: 'hint path' }, l)));
        if (v.details.length && !more.isConnected) body.append(more);
      });
    }
    if (st.MachineToo) {
      body.append(h('p', { class: 'hint' }, `启用会设置当前用户和全电脑关联。${st.MachineSelf ? '停用会清理当前用户的关联，同时移除本版本的全电脑关联。' : '停用只清理当前用户的关联。'}`));
      notes.push('OpenDraw 正以管理员权限运行，用户账户控制 (UAC) 已开启。以管理员权限运行的 Word 或 PowerPoint 可能无法读取当前用户设置。');
    }
    if (st.OtherUser) body.append(h('p', { class: 'hint warn' }, 'OpenDraw 正以其他账户运行。请使用当前登录账户启动 OpenDraw 后启用关联。'));
    // a registration for all users (other than the one enabling keeps in step
    // with this user's): this user's own setting comes first
    const machine = st.MachineOther || (st.MachineSelf && !st.MachineToo);
    if (machine) {
      const unsafe = st.MachineSelf && !st.Elevated; // UAC on: see the note
      if (!st.FromMachine) body.append(h('p', { class: 'hint' + (unsafe ? ' warn' : '') }, st.MachineOther ? '另有全电脑关联，指向另一个程序。' : `所有用户的关联也指向当前版本${unsafe ? '，建议移除' : ''}。`));
      notes.push(`全电脑关联：${st.MachinePath}`);
      if (!st.MachineToo) notes.push('当前用户的设置优先；当前用户没有设置时，Word / PPT 会改用全电脑关联。');
      if (unsafe) notes.push('存在权限风险。若其他程序能替换此目录中的 OpenDraw.exe，管理员模式下的 Office 可能以管理员权限启动替换后的程序。');
      notes.push('“移除全电脑关联”仅移除 Word / PPT 双击编辑关联，不删除程序或文档；Windows 会请求管理员权限。');
    }
    if (st.Elevated && !st.MachineToo) notes.push('本程序以管理员权限运行（没有拆分令牌，例如关闭了 UAC 或使用内置 Administrator 账户）。');
    else if (st.AdminSelf && !st.OtherUser) notes.push('当前进程具有管理员权限，启动结果可能与普通权限下的 Office 不同。此处仅显示关联设置。');
    for (const n of notes) more.append(h('p', { class: 'hint path' }, n));
    if (notes.length) body.append(more); // the check adds its lines (and the fold, if not there yet)
    // enabling may take a while (and the check after it): close this dialog
    // only, not one the user opened meanwhile
    const enable = (label) => ({ label, run: async () => {
      const mine = this.modal;
      try { await backend.oleRegister(); } catch (e) { this.oleError('启用', e, { modal: mine }); return false; }
      if (this.modal === mine) this.closeModal();
      await this.confirmOle();
    } });
    const buttons = [];
    // the all-users registration that enabling keeps in step with this user's (MachineToo): 停用 removes it
    const ours = st.MachineToo && st.MachineSelf;
    if (st.Registered && (!st.FromMachine || ours)) {
      buttons.push({ label: '停用', run: async () => {
        const mine = this.modal;
        try { await backend.oleUnregister(); } catch (e) { this.oleError('停用', e, { modal: mine }); return false; }
        this.oleLast = null;
        const left = (await backend.oleStatus())?.Regs?.find((r) => r.Machine);
        if (left) this.toast('当前用户已停用；全电脑关联仍在，双击仍会打开它指向的程序', 'info', { label: '移除…', run: () => this.removeMachineOle() }, 15000);
        else this.toast('已停用双击编辑。Word 和 PowerPoint 仍可显示结构式图片', 'ok', null, 6000);
      } });
      if (!st.Current || st.Missing) buttons.push(enable('改用此版本'));
    } else buttons.push(enable('启用'));
    if (machine) buttons.push({ label: '移除全电脑关联…', run: async () => { this.closeModal(); await this.removeMachineOle(); } });
    buttons.push({ label: '完整诊断…', run: () => { this.closeModal(); this.showOfficeDiag(); } });
    buttons.push({ label: '关闭', primary: true });
    this.openModal('Word / PPT 双击编辑', body, buttons);
  }

  // ---------------------------------------------------------------- Word / PPT diagnosis
  // 帮助 → Word / PPT 诊断…: the self-test, a 32-bit start and the whole round
  // trip in Word and PowerPoint, run by OpenDraw in the background. Bounded
  // steps report their timeouts; no Office process is forcibly terminated.
  async showOfficeDiag() {
    if (!this.desktop) { this.toast('只有 Windows 桌面版能诊断 Word / PPT', 'err'); return; }
    const body = h('div', { class: 'diagdlg' });
    this.openModal('Word / PPT 诊断', body, [], { wide: true });
    const mine = this.modal;
    const foot = mine.dlg.querySelector('.dfoot');
    const btn = (label, run, primary = false) => {
      const b = h('button', { class: 'btn' + (primary ? ' primary' : ''), type: 'button' }, label);
      b.addEventListener('click', run);
      if (primary) mine.dlg._primary = b;
      return b;
    };
    const close = () => { if (this.modal === mine) { this.closeModal(); mine.resolve(); } };
    let shown = 0, lastPart = null, runID = '', lastState = null;
    let pollTimer, waitTimer, readSeq = 0, reading = false, stopPhase = '', stopError = '';
    const current = () => this.modal === mine;
    mine.onClose = () => { clearTimeout(pollTimer); clearTimeout(waitTimer); ++readSeq; };
    // the buttons are made anew only when the phase changes: a poll must not
    // take the focus or a click in progress away from them
    let phase = null;
    const setFoot = (ph, make) => { if (ph !== phase) { phase = ph; mine.dlg._primary = null; foot.replaceChildren(...make()); } };
    const list = h('div', { class: 'diag-list', role: 'log', 'aria-live': 'polite' });
    const head = h('div', { class: 'diag-head' });
    const message = h('p', { class: 'hint warn', role: 'status' });
    const note = (text) => {
      if (!current()) return;
      message.textContent = text;
      if (!message.isConnected) body.append(message);
    };
    const unread = () => {
      if (!current()) return;
      if (!lastState) body.replaceChildren();
      note('无法读取诊断状态。诊断可能仍在运行，请重试或关闭窗口。');
      if (!lastState) setFoot('unread', () => [btn('重试', () => poll()), btn('关闭', close, true)]);
      else if (!foot.querySelector('[data-diag-retry]')) {
        const retry = btn('重试读取', () => poll()); retry.dataset.diagRetry = 'true'; foot.prepend(retry);
      }
    };
    const stop = async (st) => {
      if (!current() || stopPhase) return;
      if (!st?.RunID) { note('无法读取诊断结果，请刷新后重试。'); return; }
      // Buttons persist while the phase stays running, so their st may
      // precede several polls. Pin the request ID but render current data.
      if (lastState?.RunID !== st.RunID || !lastState.Running || lastState.Stopping) return;
      stopError = ''; stopPhase = 'requesting'; render(lastState); note('正在请求停止…');
      try {
        await diagStopRequest(st.RunID);
        if (!current() || runID !== st.RunID) return;
        // A poll can finish this run before the stop acknowledgement arrives.
        // Never replay the click-time snapshot over newer progress or Done.
        if (lastState?.Done && !lastState.Running) { stopPhase = ''; stopError = ''; return; }
        stopPhase = 'accepted'; render(lastState); note('已请求停止，正在等待清理完成。');
        poll();
      } catch (e) {
        if (!current() || runID !== st.RunID) return;
        if (lastState?.Done && !lastState.Running) { stopPhase = ''; stopError = ''; return; }
        stopPhase = ''; stopError = '无法停止：' + (e.message || e); render(lastState);
      }
    };
    const starting = (pending) => {
      if (!current()) return;
      body.replaceChildren(h('p', { class: 'diag-stage' }, pending.stopRequested ? '正在等待停止诊断…' : '正在开始诊断…'));
      setFoot(pending.stopRequested ? 'start-stopping' : 'starting', () => [
        btn('在后台继续', close),
        btn('停止', () => { pending.stopRequested = true; starting(pending); }),
        btn('关闭窗口', close, true),
      ]);
      if (pending.stopRequested) [...foot.querySelectorAll('button')].find(b => b.textContent === '停止').disabled = true;
      clearTimeout(waitTimer);
      waitTimer = setTimeout(() => note('正在等待程序响应。可以先关闭窗口，稍后再查看进度。'), 8000);
    };
    const render = (st) => {
      if (!current()) return;
      if (this._diagStarting) { starting(this._diagStarting); return; }
      if (!st) { unread(); return; }
      lastState = st;
      message.remove();
      if (!st.Running && !st.Done) {
        body.replaceChildren(...[
          h('p', {}, '检查用 Ctrl+J 复制的结构式在 Word 和 PowerPoint 里能否粘贴、插入、双击编辑、写回和保存，并核对双击时实际启动的是哪个 OpenDraw。进度会逐项显示，等待较久时显示已用时间。'),
          h('ul', { class: 'hintlist' },
            h('li', {}, '诊断会用测试结构替换当前剪贴板内容。PowerPoint 会短暂打开测试窗口。'),
            h('li', {}, '将为当前版本启用双击编辑，并替换已有的版本关联。'),
            h('li', {}, '共享报告只包含检查项目和结果。临时 Office 文档和本机详细日志不随报告导出。')),
          st.Error ? h('p', { class: 'hint warn' }, st.Error) : null,
          st.Notice ? h('p', { class: 'hint warn' }, st.Notice) : null].filter(Boolean));
        setFoot('intro', () => [btn('取消', close), btn('开始诊断', start, true)]);
        return;
      }
      if (!list.isConnected || runID !== (st.RunID || st.Dir)) {
        body.replaceChildren(head, list); shown = 0; lastPart = null; list.replaceChildren(); stopPhase = ''; stopError = '';
      }
      runID = st.RunID || st.Dir;
      const items = st.Items || [];
      for (const it of items.slice(shown)) {
        if (it.Part !== lastPart && it.Part) { list.append(h('div', { class: 'diag-part' }, it.Part)); lastPart = it.Part; }
        list.append(h('div', { class: 'diag-item ' + it.Status },
          h('span', { class: 'diag-st' }, DIAG_WORD[it.Status] || it.Status),
          h('span', { class: 'diag-name' }, it.Name),
          it.Detail ? h('span', { class: 'diag-detail' }, it.Detail) : null));
      }
      if (items.length > shown) list.scrollTop = list.scrollHeight;
      shown = items.length;
      const c = st.Counts || {};
      if (st.Running) {
        // (how long the step has taken, once it is more than a moment)
        // (stopping goes through steps too: closing the test mode, waiting for Office)
        const secs = st.StageAt ? Math.floor((Date.now() - st.StageAt) / 1000) : 0;
        const step = `${st.Stage || '…'}${secs >= 10 ? `（已 ${secs} 秒）` : ''}`;
        head.replaceChildren(h('p', { class: 'diag-stage' }, st.Stopping ? `正在停止并清理：${step}` : `正在进行：${step}`),
          h('p', { class: 'hint' }, `报告文件夹：${st.Dir}`));
        setFoot(`${runID}:${st.Stopping ? 'stopping' : 'running'}:${stopPhase}`, () => {
          const stopButton = btn('停止', () => stop(st));
          if (st.Stopping || stopPhase) stopButton.disabled = true;
          return [btn('在后台继续', close), stopButton, btn('关闭窗口', close, true)];
        });
        if (stopPhase === 'accepted' && !st.Stopping) note('已请求停止，正在等待清理完成。');
        if (stopError && !st.Stopping) note(stopError);
      } else {
        head.replaceChildren(h('p', { class: 'diag-result ' + st.Result }, DIAG_RESULT[st.Result] || st.Result),
          h('p', { class: 'hint' }, `通过（实测）${c.Pass || 0} 项，未通过 ${c.Fail || 0} 项，未确认 ${c.Unconfirmed || 0} 项，未执行 ${c.Skipped || 0} 项；推断 ${c.Inferred || 0} 项、参考 ${c.Info || 0} 项不计入。`),
          h('p', { class: 'hint path' }, `报告文件夹：${st.Dir}`));
        setFoot(`${runID}:done`, () => [
          btn('复制结果', async () => {
            try { await backend.copyText(diagText(st),{systemOnly:true}); if (current()) this.toast('已复制诊断结果', 'ok', null, 3200, { modal: mine }); }
            catch (e) { if (current()) note('无法复制结果：' + (e.message || e)); }
          }),
          btn('打开报告文件夹', async () => {
            try { await backend.officeDiagOpenFolderRun(st.RunID); }
            catch (e) { if (current()) note('打不开：' + (e.message || e)); }
          }),
          btn('再诊断一次', start),
          btn('关闭', close, true)]);
      }
    };
    // One bounded read per view. Retry invalidates an earlier missing reply,
    // so it cannot later replace newer progress or another run's result.
    const poll = async () => {
      if (!current() || reading) return;
      clearTimeout(pollTimer); reading = true;
      const seq = ++readSeq;
      const st = await diagRead();
      if (!current() || seq !== readSeq) return;
      reading = false;
      render(st);
      if (st?.Running) pollTimer = setTimeout(poll, 700);
    };
    const start = async () => {
      if (!current()) return;
      // Shared across reopened views: a late Start reply is still the same
      // requested run, not permission to send a second Start.
      const pending = this._diagStarting || { stopRequested: false };
      if (!pending.promise) {
        this._diagStarting = pending;
        this._diagWatch = null; // a previous run must not announce this one finished
        pending.promise = Promise.resolve().then(() => backend.officeDiagStart()).then(async (st) => {
          if (!st?.RunID || (!st.Running && !st.Done)) throw new Error('无法读取诊断结果，请重试');
          if (pending.stopRequested && st.Running) {
            try { await diagStopRequest(st.RunID); }
            catch (e) { pending.stopError = e.message || String(e); }
          }
          if (st.Running) this.watchDiag(st.RunID);
          return st;
        }).finally(() => { if (this._diagStarting === pending) this._diagStarting = null; });
      }
      starting(pending);
      try {
        const st = await pending.promise;
        if (!current()) return;
        clearTimeout(waitTimer); shown = 0; lastPart = null; runID = ''; lastState = null;
        render(st);
        if (pending.stopError) note('无法停止：' + pending.stopError);
        poll();
      } catch (e) {
        if (!current()) return;
        clearTimeout(waitTimer); render(lastState || {}); note('无法开始诊断：' + (e.message || e));
      }
    };
    if (this._diagStarting) start(); else poll();
  }

  // while a diagnosis runs with its window closed: say when it is done
  watchDiag(runID = '') {
    if (this._diagWatch) return;
    const watch = this._diagWatch = { runID, failures: 0 };
    const tick = async () => {
      if (this._diagWatch !== watch) return;
      const st = await diagRead();
      if (this._diagWatch !== watch) return;
      if (!st) {
        if (++watch.failures < 3) { setTimeout(tick, 2000); return; }
        this._diagWatch = null;
        this.toast('暂时读不到 Word / PPT 诊断进度，请稍后从帮助菜单查看', 'info', null, 10000);
        return;
      }
      watch.failures = 0;
      if (watch.runID && st.RunID !== watch.runID) {
        this._diagWatch = null;
        if (st.Running) this.watchDiag(st.RunID);
        return;
      }
      if (st.Running) { setTimeout(tick, 2000); return; }
      this._diagWatch = null;
      if (st?.Done && !this.modal?.dlg?.querySelector('.diagdlg')) {
        this.toast(`Word / PPT 诊断完成：${DIAG_RESULT[st.Result] || st.Result}`, st.Result === 'pass' ? 'ok' : st.Result === 'fail' ? 'err' : 'info', { label: '查看', run: () => this.showOfficeDiag() }, 15000);
      }
    };
    setTimeout(tick, 2000);
  }

  // removes the registration for all users (Windows asks for administrator
  // rights). It is never pointed here: with UAC on, a Word started as
  // administrator that used it would run whatever replaced OpenDraw.exe.
  async removeMachineOle() {
    const wait = this.toast('请在 Windows 的提示中允许以管理员身份运行 OpenDraw…', 'info', null, 70000);
    try { await backend.oleRemoveMachine(); } catch (e) {
      wait.remove();
      const m = e.message || String(e);
      const pre = '无法更新全电脑关联：';
      if (m === '已取消') this.toast('已取消，全电脑关联没有改动', 'info', null, 6000);
      // the helper puts the keys back when removing fails; other errors say nothing about that
      else this.oleError('移除', m.startsWith(pre) ? m : pre + m, { rolledBack: m.startsWith(pre) });
      return false;
    }
    wait.remove();
    this.oleLast = null;
    this.toast('已移除全电脑关联', 'ok');
    return true;
  }

  // ---------------------------------------------------------------- menus
  menuDefs() {
    const app = this.app, ed = this.ed;
    const hasSel = () => ed.hasSelection();
    const S = this.doc.settings;
    const check = (on) => (on ? icon('check') : '');
    const recent = (app.settings.recent || []).map((p) => ({ label: p.split(/[\\/]/).pop(), title: p, truncate: true, run: () => app.openRecent(p) }));
    const em = this.embed && !this.embed.orphaned ? this.embed : null;
    // editing an object of Word / PowerPoint: no new / open; saving updates the document
    const embedFile = em ? [
      { label: '更新文档', key: 'Ctrl+S', icon: 'save', disabled: em.broken, run: () => app.updateEmbedded() },
      { label: '另存一份为文件…', key: 'Ctrl+Shift+S', run: () => app.saveCopyAs() },
      '-',
      { label: '导入文件到画布…', run: () => app.importFile() },
      { label: '从 SMILES 导入…', key: 'Ctrl+I', run: () => this.showImportSmiles() },
      { label: '按名称查找结构（PubChem）…', key: 'Ctrl+F', run: () => this.showNameLookup() },
      '-',
      { label: '导出…', key: 'Ctrl+E', icon: 'export', run: () => this.showExport() },
      { label: '期刊样式…', icon: 'journal', title: hasSel() ? '更换选中结构的样式' : '更换文档样式', run: () => this.toggleStylePopover(true, { scope: this.ed.hasSelection() ? 'sel' : 'doc' }) },
      { label: '编辑样式参数…', run: () => this.showStyleEditor() },
      '-',
      { label: '关闭并更新文档', disabled: em.broken, run: () => app.closeEmbedded(true) },
      { label: em.broken ? '关闭' : '放弃修改并关闭', run: () => app.closeEmbedded(false) },
    ] : null;
    return [
      { label: '文件', items: embedFile || [
        { label: '新建', key: 'Ctrl+N', icon: 'newDoc', run: () => app.newDoc() },
        { label: '打开…', key: 'Ctrl+O', icon: 'open', run: () => app.open() },
        { label: '最近打开', sub: recent.length ? recent : [{ label: '（无）', disabled: true }], hidden: !this.desktop },
        { label: '恢复未保存的绘图…', run: () => this.showRecovery() },
        { label: '保存', key: 'Ctrl+S', icon: 'save', run: () => app.save() },
        { label: '另存为…', key: 'Ctrl+Shift+S', run: () => app.saveAs() },
        { label: '关闭标签页', key: 'Ctrl+W', run: () => app.tabs.close() },
        '-',
        { label: '导入文件到画布…', run: () => app.importFile() },
        { label: '从 SMILES 导入…', key: 'Ctrl+I', run: () => this.showImportSmiles() },
        { label: '按名称查找结构（PubChem）…', key: 'Ctrl+F', run: () => this.showNameLookup() },
        '-',
        { label: '导出…', key: 'Ctrl+E', icon: 'export', run: () => this.showExport() },
        { label: '期刊样式…', icon: 'journal', title: hasSel() ? '更换选中结构的样式' : '更换文档样式', run: () => this.toggleStylePopover(true, { scope: this.ed.hasSelection() ? 'sel' : 'doc' }) },
        { label: '编辑样式参数…', run: () => this.showStyleEditor() },
        '-',
        { label: '文件默认打开方式…', hidden: !this.desktop, run: () => this.showFileAssociations() },
        { label: 'Word / PPT 双击编辑…', hidden: !this.desktop, run: () => this.showOleSettings() },
        { label: '退出', hidden: !this.desktop, run: () => app.requestClose() },
      ] },
      { label: '编辑', items: [
        { label: '撤销', key: 'Ctrl+Z', icon: 'undo', disabled: !app.history.canUndo(), run: () => app.history.undo() },
        { label: '重做', key: 'Ctrl+Y', icon: 'redo', disabled: !app.history.canRedo(), run: () => app.history.redo() },
        '-',
        { label: '剪切', key: 'Ctrl+X', disabled: !hasSel(), run: () => app.copy(true) },
        { label: '复制为图片', key: 'Ctrl+C', icon: 'copyImage', run: () => app.copy(false) },
        { label: '复制为可编辑对象', key: 'Ctrl+J', hidden: !this.desktop, title: '粘贴到 Word / PowerPoint 后，双击即可回到 OpenDraw 修改', run: () => app.copyOle() },
        { label: '复制为', sub: [
          { label: 'SMILES', run: () => app.copyAs('smiles') },
          { label: 'MOL 文本', run: () => app.copyAs('mol') },
          { label: 'InChI', run: () => app.copyAs('inchi') },
          { label: 'InChIKey', run: () => app.copyAs('inchikey') },
          { label: 'SVG 代码', run: () => app.copyAs('svg') },
        ] },
        { label: '粘贴', key: 'Ctrl+V', run: () => app.paste() },
        { label: '再制', key: 'Ctrl+D', disabled: !hasSel(), run: () => app.duplicate() },
        { label: '删除', key: 'Del', disabled: !hasSel(), run: () => ed.deleteSelection() },
        '-',
        { label: '全选', key: 'Ctrl+A', run: () => ed.selectAll() },
      ] },
      { label: '视图', items: [
        { label: '放大', key: 'Ctrl+=', icon: 'zoomIn', run: () => ed.zoomBy(1.25) },
        { label: '缩小', key: 'Ctrl+-', icon: 'zoomOut', run: () => ed.zoomBy(0.8) },
        { label: '适合窗口', key: 'Ctrl+0', icon: 'fit', run: () => ed.fit() },
        { label: '实际大小（100%）', key: 'Ctrl+1', run: () => ed.setZoom(1) },
        '-',
        { label: '原子着色', iconHtml: check(S.atomColors), checked: !!(S.atomColors), run: () => this.toggleSetting('atomColors') },
        { label: '显示末端甲基 CH₃', iconHtml: check(S.showTerminalMethyl), checked: !!(S.showTerminalMethyl), run: () => this.toggleSetting('showTerminalMethyl') },
        { label: '显示 R/S、E/Z 标记', iconHtml: check(S.showStereo), checked: !!(S.showStereo), run: () => this.toggleSetting('showStereo') },
        { label: '显示原子编号', iconHtml: check(S.showAtomNumbers), checked: !!(S.showAtomNumbers), run: () => this.toggleSetting('showAtomNumbers') },
        { label: '背景网格', iconHtml: check(app.settings.grid), checked: !!(app.settings.grid), run: () => { app.settings.grid = !app.settings.grid; app.saveSettings(); this.onView(); } },
        { label: '右侧面板', iconHtml: check(!app.settings.inspectorHidden), checked: !!(!app.settings.inspectorHidden), run: () => this.setInspectorHidden(!app.settings.inspectorHidden) },
      ] },
      { label: '结构', items: [
        { label: '整理结构（重新排布坐标）', key: 'Ctrl+Shift+K', icon: 'clean', run: () => app.cleanStructure() },
        { label: '统一键长', run: () => this.normalizeBonds() },
        { label: '展开缩写基团', run: () => app.expandAbbreviations() },
        '-',
        ...this.nameItems(),
        { label: '上次命名结果…', disabled: !app.hasLastNaming(), title: '查看未命名原因并定位结构', run: () => app.showLastNaming() },
        '-',
        { label: '水平翻转', key: 'Ctrl+Shift+H', icon: 'flipH', run: () => ed.flipSelection('h') },
        { label: '垂直翻转', key: 'Ctrl+Shift+V', icon: 'flipV', run: () => ed.flipSelection('v') },
        { label: '顺时针旋转 90°', icon: 'rotate', run: () => ed.rotateSelection(90) },
        { label: '逆时针旋转 90°', run: () => ed.rotateSelection(-90) },
        '-',
        { label: '对齐与分布', disabled: !hasSel(), sub: this.alignItems() },
        { label: '分子信息与分组', disabled: !hasSel(), sub: this.recordItems() },
        { label: '把选中结构存为模板…', disabled: !ed.selectedAtomIds().size, run: () => this.showSaveTemplate() },
        '-',
        { label: `导入检查${this.doc.usedChecks().filter(c => !c.done).length ? `（${this.doc.usedChecks().filter(c => !c.done).length}）` : ''}…`, run: () => this.showImportChecks() },
      ] },
      { label: '帮助', items: [
        { label: '图文使用手册…', run: () => this.showManual() },
        { label: '快捷键与操作', key: 'F1', run: () => this.showShortcuts() },
        { label: 'Word / PPT 诊断…', hidden: !this.desktop, run: () => this.showOfficeDiag() },
        { label: '关于 OpenDraw', run: () => this.showAbout() },
      ] },
    ];
  }

  alignItems() {
    const ed = this.ed;
    return [
      { label: '左对齐', icon: 'alignLeft', run: () => ed.alignSelection('left') },
      { label: '水平居中', icon: 'alignHCenter', run: () => ed.alignSelection('hcenter') },
      { label: '右对齐', icon: 'alignRight', run: () => ed.alignSelection('right') },
      '-',
      { label: '顶端对齐', icon: 'alignTop', run: () => ed.alignSelection('top') },
      { label: '垂直居中', icon: 'alignVCenter', run: () => ed.alignSelection('vcenter') },
      { label: '底端对齐', icon: 'alignBottom', run: () => ed.alignSelection('bottom') },
      '-',
      { label: '水平等距分布', icon: 'distH', run: () => ed.distributeSelection('h') },
      { label: '垂直等距分布', icon: 'distV', run: () => ed.distributeSelection('v') },
    ];
  }

  showNamingWorkbench() { return showNamingWorkbench(this,h); }

  // Structure names and record-level review.
  nameItems(compact = false) {
    const app = this.app, none = !this.ed.selectedAtomIds().size;
    const workbench = { label: '命名工作台…', key: 'Ctrl+K', disabled: !this.doc.atoms.size, run: () => this.showNamingWorkbench() };
    const chinese = { label: '生成中文名称', disabled: none, run: () => app.generateNames('zh') };
    const english = { label: '生成英文名称', disabled: none, run: () => app.generateNames('en') };
    const special = [
      { label: '查看离子名称…', disabled: none, run: () => app.showSelectedIonName() },
      { label: '查看生化专用名…', disabled: none, run: () => app.showBiochemicalName() },
    ];
    return compact
      ? [chinese, english, { label: '更多命名', sub: [...special, '-', workbench] }]
      : [workbench, chinese, english, ...special];
  }

  showBiochemicalResult(result,title='生化专用名') {
    const body = h('div', {}, h('p', {}, result.zh), h('p', { lang: 'en' }, result.en));
    const copy = (label, value) => ({ label, run: async () => {
      try {await backend.copyText(value,{systemOnly:true});} catch(err) {this.toast('复制名称失败：'+(err.message||err),'err');}
      return false;
    } });
    return this.openModal(title, body, [
      copy('复制中文名', result.zh), copy('复制英文名', result.en), { label: '关闭', primary: true },
    ]);
  }

  recordItems() {
    const app = this.app;
    const { frags, recs, mixed } = app.selectionRecords();
    const multi = recs.some((r) => this.doc.recordFragments(r).length > 1);
    return [
      { label: '归为一组', disabled: !frags.length || (recs.length === 1 && !mixed.length && frags.every((f) => this.doc.fragmentRecord(f) === recs[0])), run: () => app.mergeRecords() },
      { label: '拆为独立组', disabled: !multi, run: () => app.splitRecords() },
      { label: '选择这一组', disabled: recs.length !== 1, run: () => app.selectRecord(recs[0]) },
      '-',
      { label: '清空名称和数据（保留结构）', disabled: !recs.length, run: () => app.clearRecords() },
    ];
  }

  buildMenubar() {
    const bar = document.getElementById('menubar');
    bar.innerHTML = '';
    ['文件', '编辑', '视图', '结构', '帮助'].forEach((label, i) => {
      const b = h('button', { type: 'button', 'data-i': i, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, label);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.popup?.kind === 'menu' && this.popup.index === i) { this.closePopup(); return; }
        this.openMenu(i, b);
      });
      // from the keyboard (Enter / Space make a click without a pointer): open
      // and move into the menu
      b.addEventListener('click', (e) => {
        if (e.detail !== 0) return;
        if (this.popup?.kind === 'menu' && this.popup.index === i) { this.closePopup(); return; }
        this.openMenu(i, b, true);
      });
      b.addEventListener('keydown', (e) => {
        const all = [...bar.children];
        if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); this.openMenu(i, b, true); }
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault(); e.stopPropagation();
          all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length].focus();
        }
      });
      b.addEventListener('pointerenter', () => { if (this.popup?.kind === 'menu' && this.popup.index !== i) this.openMenu(i, b); });
      bar.append(b);
    });
  }

  openMenu(i, btn, focus = false) {
    this.closePopup();
    const def = this.menuDefs()[i];
    const el = this.renderMenu(def.items);
    const r = btn.getBoundingClientRect();
    el.style.left = `${r.left}px`;
    el.style.top = `${r.bottom + 2}px`;
    document.getElementById('popups').append(el);
    fitBelow(el);
    btn.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    this.popup = { kind: 'menu', index: i, el, anchor: btn, close: () => { btn.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } };
    // left / right: the neighbouring menu (a submenu item takes right itself)
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const all = [...document.getElementById('menubar').children];
      const j = (i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length;
      e.preventDefault(); e.stopPropagation();
      this.openMenu(j, all[j], true);
    });
    if (focus) el.querySelector('.mi:not([disabled])')?.focus();
  }

  renderMenu(items, isSub = false, parentItem = null) {
    const el = h('div', { class: 'menu', role: 'menu' });
    let subEl = null;
    const closeSub = () => { if (subEl) { subEl.remove(); subEl = null; } };
    // keys: up / down / Home / End move through the items, right (or Enter)
    // opens a submenu, left closes it again
    el.addEventListener('keydown', (e) => {
      const list = [...el.querySelectorAll(':scope > .mi:not([disabled])')];
      const i = list.indexOf(document.activeElement);
      let to = null;
      if (e.key === 'ArrowDown') to = list[(i + 1) % list.length];
      else if (e.key === 'ArrowUp') to = list[(i - 1 + list.length) % list.length];
      else if (e.key === 'Home') to = list[0];
      else if (e.key === 'End') to = list[list.length - 1];
      else if (e.key === 'ArrowLeft' && isSub && parentItem) { e.preventDefault(); e.stopPropagation(); el.remove(); parentItem.focus(); return; }
      if (to) { e.preventDefault(); e.stopPropagation(); to.focus(); }
    });
    for (const it of items) {
      if (it === '-') { el.append(h('div', { class: 'msep' })); continue; }
      if (it.hidden) continue;
      if (it.head) { el.append(h('div', { class: 'mhead' }, it.head)); continue; }
      // (a setting that is on or off says so to screen readers too)
      const b = h('button', { class: 'mi' + (it.sub ? ' sub' : ''), type: 'button', role: it.checked != null ? 'menuitemcheckbox' : 'menuitem', 'aria-checked': it.checked != null ? String(!!it.checked) : null, disabled: it.disabled || null, title: it.title || null },
        h('span', { class: 'mi-ic', html: it.iconHtml != null ? it.iconHtml : it.icon ? icon(it.icon) : '' }),
        h('span', { class: it.truncate ? 'mi-label mi-long' : 'mi-label' }, it.label, it.tag ? h('span', { class: 'mi-tag' }, it.tag) : null),
        it.key ? h('span', { class: 'mi-key' }, it.key) : null);
      if (it.sub) {
        b.setAttribute('aria-haspopup', 'menu');
        const openSub = (focus) => {
          if (!(subEl?.isConnected && subEl._for === b)) {
            closeSub();
            subEl = this.renderMenu(it.sub, true, b);
            subEl._for = b;
            const r = b.getBoundingClientRect();
            subEl.style.left = `${r.right + 2}px`;
            subEl.style.top = `${r.top - 5}px`;
            document.getElementById('popups').append(subEl);
            const sr = subEl.getBoundingClientRect();
            const right = window.innerWidth - r.right - 8, left = r.left - 8;
            const x = sr.width <= right || right >= left ? r.right + 2 : r.left - sr.width - 2;
            subEl.style.left = `${clamp(x, 6, Math.max(6, window.innerWidth - sr.width - 6))}px`;
            if (sr.bottom > window.innerHeight) subEl.style.top = `${Math.max(4, window.innerHeight - sr.height - 4)}px`;
            el._sub = subEl;
          }
          if (focus) subEl.querySelector('.mi:not([disabled])')?.focus();
        };
        b.addEventListener('pointerenter', () => openSub(false));
        b.addEventListener('click', () => openSub(true));
        b.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); openSub(true); } });
      } else {
        b.addEventListener('pointerenter', closeSub);
        b.addEventListener('click', () => { this.closePopup(); it.run?.(); });
      }
      el.append(b);
    }
    if (!isSub) {
      const obs = new MutationObserver(() => { if (!el.isConnected) { closeSub(); obs.disconnect(); } });
      requestAnimationFrame(() => el.parentNode && obs.observe(el.parentNode, { childList: true }));
    }
    return el;
  }

  closePopup() {
    if (!this.popup) return;
    const p = this.popup;
    this.popup = null;
    // keyboard focus inside the list goes back to what opened it
    const act = document.activeElement;
    const inside = act && (p.el.contains(act) || !!act.closest?.('#popups'));
    p.el._sub?.remove();
    document.querySelectorAll('#popups .menu').forEach((m) => m.remove());
    p.el.remove();
    p.close?.();
    if (inside && p.anchor?.isConnected) p.anchor.focus({ preventScroll: true });
  }

  toggleSetting(key) {
    const app = this.app;
    app.history.begin();
    this.doc.settings[key] = !this.doc.settings[key];
    this.doc.touch();
    app.history.commit();
    if (key === 'atomColors') { app.settings.atomColors = this.doc.settings.atomColors; app.saveSettings(); }
    if (key === 'showStereo') app.computeStereo();
    this.ed.requestRender();
    this.refresh();
  }

  normalizeBonds() {
    const app = this.app;
    const ed = this.ed;
    const st = this.doc.style;
    if (ed.hasSelection()) app.applyStyleToSelection(st); else app.applyStyleToDoc(st);
  }

  // ---------------------------------------------------------------- quickbar
  // Quick buttons. When the window is too narrow the least used ones move into
  // the "更多" menu (lowest `drop` first).
  buildQuickbar() {
    const q = document.getElementById('quickbar');
    q.innerHTML = '';
    // buttons pressed with the mouse do not keep the keyboard (Space then
    // pans the canvas instead of pressing the button again)
    for (const id of ['quickbar', 'statusbar']) {
      const c = document.getElementById(id);
      if (c && !c._noFocus) {
        c._noFocus = true;
        c.addEventListener('mousedown', (e) => {
          if (e.button !== 0 || !(e.target instanceof Element) || !e.target.closest('button') || e.target.closest('input, select')) return;
          e.preventDefault();
          if (document.activeElement?.closest?.('#inspector')) this.ed.svg.focus({ preventScroll: true });
        });
      }
    }
    const app = this.app;
    this.qbItems = [];
    const btn = (ic, title, label, run, drop) => {
      const b = h('button', { class: 'iconbtn', type: 'button', title, html: icon(ic) });
      b.addEventListener('click', run);
      this.qbItems.push({ el: b, icon: ic, label, run, drop });
      return b;
    };
    this.qUndo = btn('undo', '撤销 (Ctrl+Z)', '撤销', () => app.history.undo(), 9);
    this.qRedo = btn('redo', '重做 (Ctrl+Y)', '重做', () => app.history.redo(), 9);
    const em = this.embed && !this.embed.orphaned;
    q.append(
      ...(em ? [btn('save', '更新文档 (Ctrl+S)', '更新文档', () => app.save(), 6)] : [
        btn('newDoc', '新建 (Ctrl+N)', '新建', () => app.newDoc(), 1),
        btn('open', '打开 (Ctrl+O)', '打开…', () => app.open(), 2),
        btn('save', '保存 (Ctrl+S)', '保存', () => app.save(), 6),
      ]),
      h('span', { class: 'sep' }),
      this.qUndo, this.qRedo,
      h('span', { class: 'sep' }),
    );
    // 复制图片 | ▾: the main part copies at once, in the format its label
    // names (a picture, or an editable object for Word / PPT); the arrow
    // chooses the format (that becomes the main part's) or another one
    this.qCopyLabel = h('span', {}, '复制图片');
    this.qCopyMain = h('button', { class: 'split-main', type: 'button' }, h('span', { class: 'tb-ic', html: icon('copy') }), this.qCopyLabel);
    this.qCopyMain.addEventListener('click', () => (this.copyMainKind() === 'ole' ? app.copyOle() : app.copy(false)));
    this.qCopyArrow = h('button', { class: 'split-arrow', type: 'button', title: '选择复制的格式', 'aria-label': '选择复制的格式', 'aria-haspopup': 'menu', 'aria-expanded': 'false', html: icon('chevron') });
    this.qCopyArrow.addEventListener('click', () => this.openCopyMenu(this.qCopyArrow));
    this.qCopyMain.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); this.openCopyMenu(this.qCopyArrow); } });
    this.qCopy = h('div', { class: 'textbtn splitbtn', role: 'group', 'aria-label': '复制' }, this.qCopyMain, this.qCopyArrow);
    this.qbItems.push({ el: this.qCopy, icon: 'copy', label: '复制…', run: () => this.openCopyMenu(this.qMore), drop: 8 });
    this.updateCopyButton();
    q.append(this.qCopy, btn('export', '导出 PNG / SVG / EMF / MOL / CDXML… (Ctrl+E)', '导出…', () => this.showExport(), 7));
    const names=btn('naming','对照中英文名称并导出表格 (Ctrl+K)','命名工作台…',()=>this.showNamingWorkbench(),8);
    names.className='textbtn nw-launch';
    names.append(h('span',{},'命名工作台'));
    q.append(h('span',{class:'sep'}),names);
    this.qMore = h('button', { class: 'iconbtn qmore', type: 'button', title: '更多按钮', html: icon('more'), hidden: true });
    this.qMore.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.popup?.kind === 'qmore') { this.closePopup(); return; }
      this.closePopup();
      const items = this.qbItems.filter((it) => it.el.hidden).map((it) => ({ label: it.label, icon: it.icon, run: it.run, disabled: it.el.disabled }));
      const el = this.renderMenu(items);
      const r = this.qMore.getBoundingClientRect();
      el.style.left = `${r.left}px`;
      el.style.top = `${r.bottom + 2}px`;
      document.getElementById('popups').append(el);
      fitBelow(el);
      this.qMore.classList.add('open');
      this.popup = { kind: 'qmore', el, anchor: this.qMore, close: () => this.qMore.classList.remove('open') };
    });
    q.append(this.qMore);
  }

  // what the main part of the copy button does: 'image' or 'ole' (an
  // editable object exists only in the desktop program)
  copyMainKind() { return this.desktop && this.app.settings.copyMain === 'ole' ? 'ole' : 'image'; }

  // its label names the format; its tooltip also says what is copied
  updateCopyButton() {
    if (!this.qCopyMain) return;
    const ole = this.copyMainKind() === 'ole';
    const label = ole ? '复制可编辑对象' : '复制图片';
    const changed = this.qCopyLabel.textContent !== label;
    this.qCopyLabel.textContent = label;
    this.qCopyMain.title = `${label}：${this.ed?.hasSelection() ? '选中的内容' : '整张图'}（${ole ? 'Ctrl+J；粘贴到 Word / PPT 后双击可回到 OpenDraw 修改' : 'Ctrl+C'}）`;
    if (changed) this.layoutTopbar();
  }

  setCopyMain(kind) {
    if (this.app.settings.copyMain === kind) return;
    this.app.settings.copyMain = kind;
    this.app.saveSettings();
    this.updateCopyButton();
  }

  // the copy choices: what Word / PPT can edit, a picture, other formats. The
  // first two also become what the main part of the button does (a check
  // mark shows which it is now); the range (selection or whole drawing) heads it.
  openCopyMenu(anchor) {
    if (this.popup?.kind === 'copy' && this.popup.anchor === anchor) { this.closePopup(); return; }
    this.closePopup();
    const app = this.app;
    const main = this.copyMainKind();
    const items = [
      { head: this.ed.hasSelection() ? '复制选中的内容' : '复制整张图（没有选中内容）' },
      { label: '可编辑对象（Word / PPT 里双击可改）', key: 'Ctrl+J', hidden: !this.desktop, iconHtml: main === 'ole' ? icon('check') : '', title: '复制，并让“复制”按钮以后都复制可编辑对象', run: () => { this.setCopyMain('ole'); app.copyOle(); } },
      { label: '图片', key: 'Ctrl+C', iconHtml: main === 'image' ? icon('check') : '', title: this.desktop ? '复制，并让“复制”按钮以后都复制图片' : null, run: () => { this.setCopyMain('image'); app.copy(false); } },
      '-',
      { label: '其他格式', sub: [
        { label: 'SMILES', run: () => app.copyAs('smiles') },
        { label: 'MOL 文本', run: () => app.copyAs('mol') },
        { label: 'InChI', run: () => app.copyAs('inchi') },
        { label: 'InChIKey', run: () => app.copyAs('inchikey') },
        { label: 'SVG 代码', run: () => app.copyAs('svg') },
      ] },
    ];
    const el = this.renderMenu(items);
    // (under the whole button, not its arrow; never past the window's edge)
    const r = (anchor === this.qCopyArrow ? this.qCopy : anchor).getBoundingClientRect();
    el.style.left = `${r.left}px`;
    el.style.top = `${r.bottom + 2}px`;
    document.getElementById('popups').append(el);
    fitBelow(el);
    anchor.classList.add('open');
    anchor.setAttribute('aria-expanded', 'true');
    this.popup = { kind: 'copy', el, anchor, close: () => { anchor.classList.remove('open'); anchor.setAttribute('aria-expanded', 'false'); } };
    el.querySelector('.mi:not([disabled])')?.focus({ preventScroll: true });
  }

  // the zoom control in the status bar (the only place the zoom is shown)
  buildZoom() {
    const z = document.getElementById('sbZoom');
    z.innerHTML = '';
    const b = (ic, title, run) => { const x = h('button', { class: 'sbbtn', type: 'button', title, 'aria-label': title, html: icon(ic) }); x.addEventListener('click', run); return x; };
    this.zoomLabel = h('button', { class: 'zval', type: 'button', title: '缩放比例；单击：适合窗口 (Ctrl+0)。Ctrl+滚轮缩放；滚轮平移（Shift+滚轮左右平移）' }, '100%');
    this.zoomLabel.addEventListener('click', () => this.ed.fit());
    z.append(b('zoomOut', '缩小 (Ctrl+-，或 Ctrl+滚轮)', () => this.ed.zoomBy(0.8)), this.zoomLabel, b('zoomIn', '放大 (Ctrl+=，或 Ctrl+滚轮)', () => this.ed.zoomBy(1.25)), b('fit', '适合窗口 (Ctrl+0)', () => this.ed.fit()));
  }

  // fit the top bar to the window: compact style button first, then fold quick buttons
  layoutTopbar() {
    this.layoutStatusbar(); // (the window changed: the status bar too)
    const bar = document.querySelector('.topbar');
    const sw = document.getElementById('styleSwitch');
    if (!bar || !this.qbItems) return;
    for (const it of this.qbItems) it.el.hidden = false;
    sw.classList.remove('compact');
    this.qMore.hidden = true;
    const over = () => bar.scrollWidth > bar.clientWidth + 1;
    const fixSeps = () => {
      // no separator at either end or next to another one
      let seen = false, pending = null;
      for (const c of document.getElementById('quickbar').children) {
        if (c.classList.contains('sep')) { c.hidden = true; if (seen) pending = c; continue; }
        const vis = !c.hidden;
        if (vis && c !== this.qMore) { if (pending) pending.hidden = false; pending = null; seen = true; }
      }
    };
    fixSeps();
    if (!over()) return;
    sw.classList.add('compact');
    if (!over()) return;
    this.qMore.hidden = false;
    // fold by priority; buttons that belong together (zoom in / out) go together
    for (const d of [...new Set(this.qbItems.map((it) => it.drop))].sort((a, b) => a - b)) {
      for (const it of this.qbItems) if (it.drop === d) it.el.hidden = true;
      fixSeps();
      if (!over()) break;
    }
  }

  // ---------------------------------------------------------------- palette
  // Two fixed columns: the common tools always in the same place; the less
  // common variants of a kind (more bonds, rings, elements, charges, arrows)
  // open from the last slot of their group (right-click, hold, or the corner
  // mark), which then shows the variant last used. "全部工具" lists everything.
  // Every drawing tool: its name, its shortcut and a note are kept apart
  // (title: the tooltip made of them); an element is chosen by hovering an
  // atom and pressing its key (hover).
  paletteDefs() {
    const T = (o, name, key = '', note = '') => Object.assign(o, { name, key, note, title: name + (key ? `（${key}）` : '') + (note ? `；${note}` : '') });
    const B = (variant, ic, name, key, note) => T({ tool: { kind: 'bond', variant }, icon: ic }, name, key, note);
    const R = (size, ic, name, key, aromatic = false) => T({ tool: { kind: 'ring', size, aromatic }, icon: ic }, name, key);
    // (the keys editor.hoverKey knows; B there is Br, so boron has none)
    const HOVER = { C: 'C', N: 'N', O: 'O', S: 'S', P: 'P', F: 'F', H: 'H', Cl: 'L', Br: 'B', I: 'I' };
    const E = (el) => {
      const k = HOVER[el];
      // tooltip: the name and the key only (hover an atom and press it)
      return Object.assign(T({ tool: { kind: 'atom', el }, el }, `${el} 原子`, k || ''), { key: '', hover: k || '' });
    };
    const A = (variant, ic, name, key) => T({ tool: { kind: 'arrow', variant }, icon: ic }, name, key);
    return [
      { items: [{ split: 'select', title: '选择方式', variants: [T({ tool: { kind: 'select' }, icon: 'select' }, '选择 / 移动（框选）', 'V'), T({ tool: { kind: 'select', variant: 'lasso' }, icon: 'lasso' }, '套索选择', 'V', '沿要选的部分画一圈')] }, T({ tool: { kind: 'erase' }, icon: 'erase' }, '橡皮擦', 'E')] },
      { label: '键', items: [B('single', 'single', '单键', '1'), B('double', 'double', '双键', '2', '单击双键切换偏置位置'), B('triple', 'triple', '三键', '3'), B('wedge', 'wedge', '实楔键', 'W', '再点一次翻转方向'), B('hashw', 'hashw', '虚楔键', 'H'),
        { split: 'bond', title: '更多键型', variants: [B('dative', 'dative', '配位键（从供体拖向受体，再点一次翻转方向）'), B('hash', 'hash', '虚键（平行）'), B('wavy', 'wavy', '波浪键（构型不定）'), B('bold', 'bold', '粗键'), B('dash', 'dash', '虚线键'), B('either', 'either', '交叉双键（顺反未定）')] }] },
      { label: '链与环', items: [T({ tool: { kind: 'chain' }, icon: 'chain' }, '碳链', 'Z', '拖动决定长度'), R(6, 'benzene', '苯环', 'B', true), R(6, 'ring6', '环己烷', '6'), R(5, 'ring5', '环戊烷', '5'),
        T({ action: 'templates', icon: 'templates' }, '结构模板库', '', '杂环、稠环、荧光团、氨基酸…'),
        { split: 'ring', title: '更多环', variants: [R(3, 'ring3', '环丙烷'), R(4, 'ring4', '环丁烷', '4'), R(7, 'ring7', '环庚烷', '7'), R(8, 'ring8', '环辛烷', '8')] }] },
      { label: '原子', items: [E('C'), E('N'), E('O'), E('S'), E('Cl'),
        { split: 'atom', title: '更多元素', variants: [E('F'), E('Br'), E('I'), E('P'), E('H'), E('B'), T({ action: 'periodic', icon: 'periodic' }, '元素周期表…')] }] },
      { label: '标注', items: [T({ tool: { kind: 'text' }, icon: 'text' }, '文字', 'T', '试剂条件、化合物编号'),
        { split: 'charge', title: '电荷与自由基', variants: [T({ tool: { kind: 'charge', delta: 1 }, icon: 'plus' }, '正电荷'), T({ tool: { kind: 'charge', delta: -1 }, icon: 'minus' }, '负电荷'), T({ tool: { kind: 'radical' }, icon: 'radical' }, '自由基')] },
        { split: 'arrow', title: '箭头', variants: [A('arrow', 'arrow', '反应箭头', 'A'), A('equil', 'equil', '可逆 / 平衡箭头'), A('resonance', 'resonance', '共振箭头'), A('retro', 'retro', '逆合成箭头'), A('curved', 'curved', '弯箭头（电子对转移）'), A('fishhook', 'fishhook', '鱼钩箭头（单电子转移）'), A('noreact', 'noreact', '不反应'), A('dashed', 'dashedArrow', '虚线箭头')] }] },
    ];
  }

  // the shortcut column of a tool in menus
  toolKey(v) { return v.key || (v.hover ? `悬停 ${v.hover}` : ''); }

  // does palette entry `it` stand for the editor's current tool?
  toolMatches(it, t) {
    if (it.tool) {
      const bt = it.tool;
      return bt.kind === t.kind && (bt.variant || null) === (t.variant || null) && (bt.size || null) === (t.size || null) && !!bt.aromatic === !!t.aromatic && (bt.el || null) === (t.el || null) && (bt.delta || null) === (t.delta || null);
    }
    if (it.action === 'templates') return t.kind === 'tpl';
    if (it.action === 'periodic') return t.kind === 'atom' && !['C', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'H', 'B'].includes(t.el);
    return false;
  }

  // what a palette entry does when chosen
  useTool(it) {
    if (it.action === 'templates') { this.toggleTemplates(this.toolButtons.find((b) => b._it?.action === 'templates') || null); return; }
    if (it.action === 'periodic') { this.showPeriodicTable(); return; }
    this.ed.setTool(it.tool);
    this.syncTool();
  }

  // the face of a palette button: an icon, or an element symbol in its colour
  toolFace(b, it) {
    b.classList.toggle('el', !!it.el);
    b.classList.toggle('small', !!(it.el && it.el.length > 1));
    if (it.el) { b.textContent = it.el; b.style.color = it.el === 'C' || it.el === 'H' ? '' : elementColor(it.el); } else { b.innerHTML = icon(it.icon); b.style.color = ''; }
    // a slot of several tools: the corner mark opens the others, and says so
    // itself (the button's own tooltip is the tool's name and key only)
    if (b._split) b.append(h('span', { class: 'split-mark', title: `${b._split.title}：单击、右键单击或长按`, 'aria-hidden': 'true' }));
  }

  buildPalette() {
    const pal = document.getElementById('palette');
    pal.innerHTML = '';
    this.toolButtons = [];
    const S = this.app.settings;
    for (const g of this.paletteDefs()) {
      const grp = h('div', { class: 'group' });
      if (g.label) grp.append(h('div', { class: 'glabel' }, g.label));
      for (const it of g.items) {
        const b = h('button', { class: 'tool', type: 'button' });
        if (it.split) {
          // a slot for several variants: shows the one last used
          const pick = clamp(Number(S.paletteSlots?.[it.split]) || 0, 0, it.variants.length - 1);
          b.classList.add('split');
          b.setAttribute('aria-haspopup', 'menu');
          b.setAttribute('aria-expanded', 'false');
          b._split = it;
          b._it = it.variants[pick];
          const open = () => this.openToolFlyout(b);
          const isOpen = () => this.popup?.kind === 'flyout' && this.popup.anchor === b;
          let timer = null, held = false;
          b.addEventListener('pointerdown', (e) => {
            if (e.button !== 0) return;
            held = false;
            timer = setTimeout(() => { held = true; if (!isOpen()) open(); }, 380);
          });
          const stop = () => { clearTimeout(timer); timer = null; };
          b.addEventListener('pointerup', stop);
          b.addEventListener('pointerleave', stop);
          b.addEventListener('pointercancel', stop); // a touch that scrolls the palette
          // (a long touch also sends contextmenu: the list the hold opened stays)
          b.addEventListener('contextmenu', (e) => { e.preventDefault(); stop(); if (!(held && isOpen())) open(); });
          b.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || (e.key === 'Enter' && e.altKey)) { e.preventDefault(); e.stopPropagation(); if (!isOpen()) open(); }
          });
          b.addEventListener('click', (e) => {
            if (held) { held = false; return; }
            // the corner mark opens the list
            const m = b.querySelector('.split-mark')?.getBoundingClientRect();
            if (e.target.closest?.('.split-mark') || (m && e.clientX >= m.left && e.clientY >= m.top)) { open(); return; }
            if (isOpen()) this.closePopup();
            this.useTool(b._it);
          });
        } else {
          b._it = it;
          if (it.action) b.dataset.action = it.action;
          b.addEventListener('click', () => this.useTool(it));
        }
        this.toolFace(b, b._it);
        b.title = b._it.title;
        if (it.split) b.setAttribute('aria-description', `${it.title}：右键、按住或按 ↓`);
        b._tool = b._it.tool;
        b._action = b._it.action;
        this.toolButtons.push(b);
        grp.append(b);
      }
      pal.append(grp);
    }
    const all = h('button', { class: 'all-tools', type: 'button', title: '列出全部绘图工具' }, '全部工具');
    all.addEventListener('click', () => this.openAllTools(all));
    pal.append(all);
    // a tool picked with the mouse leaves the keyboard where it was (the
    // canvas: Space still pans); Tab still reaches every button
    if (!pal._noFocus) {
      pal._noFocus = true;
      pal.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || !(e.target instanceof Element) || !e.target.closest('button')) return;
        e.preventDefault();
        // (from a field of the right-hand panel: to the canvas, as a click there would)
        if (document.activeElement?.closest?.('#inspector')) this.ed.svg.focus({ preventScroll: true });
      });
    }
    this.syncTool();
  }

  // set the variant a split slot shows (and remember it)
  setSlot(b, it) {
    const sp = b._split;
    const i = sp.variants.indexOf(it);
    if (i < 0) return;
    b._it = it; b._tool = it.tool; b._action = it.action;
    this.toolFace(b, it);
    b.title = it.title;
    const S = this.app.settings;
    if ((S.paletteSlots?.[sp.split] ?? 0) !== i) { S.paletteSlots = { ...(S.paletteSlots || {}), [sp.split]: i }; this.app.saveSettings(); }
  }

  openToolFlyout(b) {
    if (this.popup?.kind === 'flyout' && this.popup.anchor === b) { this.closePopup(); return; }
    this.closePopup();
    const sp = b._split;
    const t = this.ed.tool;
    const items = [{ head: sp.title }, ...sp.variants.map((v) => ({
      label: v.name || v.title, key: this.toolKey(v), iconHtml: v.el ? `<span class="mi-el" style="color:${v.el === 'C' || v.el === 'H' ? 'inherit' : elementColor(v.el)}">${v.el}</span>` : icon(v.icon),
      title: this.toolMatches(v, t) ? '当前工具' : null,
      run: () => { this.setSlot(b, v); this.useTool(v); },
    }))];
    const el = this.renderMenu(items);
    el.classList.add('flyout');
    const r = b.getBoundingClientRect();
    el.style.left = `${r.right + 4}px`;
    el.style.top = `${r.top - 4}px`;
    document.getElementById('popups').append(el);
    const er = el.getBoundingClientRect();
    if (er.bottom > window.innerHeight - 4) el.style.top = `${Math.max(4, window.innerHeight - er.height - 4)}px`;
    b.classList.add('open');
    b.setAttribute('aria-expanded', 'true');
    this.popup = { kind: 'flyout', el, anchor: b, close: () => { b.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); } };
    el.querySelector('.mi')?.focus();
  }

  // every drawing tool by group, with its shortcut
  openAllTools(anchor) {
    if (this.popup?.kind === 'alltools') { this.closePopup(); return; }
    this.closePopup();
    const items = [];
    for (const g of this.paletteDefs()) {
      items.push({ head: g.label || '选择' });
      for (const it of g.items) {
        for (const v of it.split ? it.variants : [it]) {
          items.push({
            label: v.name, key: this.toolKey(v), title: v.hover ? v.title : v.note || null,
            iconHtml: v.el ? `<span class="mi-el" style="color:${v.el === 'C' || v.el === 'H' ? 'inherit' : elementColor(v.el)}">${v.el}</span>` : icon(v.icon),
            run: () => {
              // (this list is built anew: find the slot and its variant by name and place)
              const slot = it.split ? this.toolButtons.find((b) => b._split?.split === it.split) : null;
              const sv = slot ? slot._split.variants[it.variants.indexOf(v)] : null;
              if (sv) { this.setSlot(slot, sv); this.useTool(sv); } else this.useTool(v);
            },
          });
        }
      }
    }
    const el = this.renderMenu(items);
    el.classList.add('alltools');
    const r = anchor.getBoundingClientRect();
    el.style.left = `${r.right + 4}px`;
    el.style.top = '8px';
    document.getElementById('popups').append(el);
    anchor.classList.add('open');
    this.popup = { kind: 'alltools', el, anchor, close: () => anchor.classList.remove('open') };
    // the keys go to the list now (not to the structure behind it); Esc
    // returns to the button
    el.querySelector('.mi:not([disabled])')?.focus();
  }

  syncTool() {
    const t = this.ed?.tool;
    if (!t || !this.toolButtons) return;
    for (const b of this.toolButtons) {
      let on;
      if (b._split) {
        // a variant chosen another way (a shortcut key) shows in its slot
        const v = b._split.variants.find((x) => this.toolMatches(x, t));
        if (v && v !== b._it) this.setSlot(b, v);
        on = !!v;
      } else on = this.toolMatches(b._it, t);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
    this.updateHint();
  }

  // ---------------------------------------------------------------- inspector
  // Right-hand panel: editing first (what the user works on), then the
  // chemistry summary, then the journal style. Long parts fold away.
  buildInspector() {
    const ins = document.getElementById('inspector');
    ins.innerHTML = '';
    const S = this.app.settings;
    this.pProps = h('section', { class: 'panel main', id: 'pProps', 'aria-label': '属性' }, h('div', { class: 'body' }));
    // a field left by a click: its commit runs before the focus has arrived
    // where the click put it; a rebuild then waits for it (see refreshProps)
    this.pProps.addEventListener('focusout', () => { this._focusMoving = true; setTimeout(() => { this._focusMoving = false; }, 0); }, true);
    ins.append(this.pProps);
    // clicking a button, checkbox or section title here leaves the keyboard
    // focus where it was (usually the canvas), so Delete, tool keys and
    // Space-panning keep working
    ins.addEventListener('mousedown', (e) => {
      const t = e.target.closest?.('button, label.check, input[type=checkbox], summary');
      if (t && ins.contains(t)) e.preventDefault();
    });
    // A click on another control here (a tab, a button) leaves the data field
    // being typed in, as the focus leaving it would: a cleared field name
    // deletes the field, a new row left empty is dropped. (The click itself
    // leaves the focus in the field, see above; a rebuild in the background
    // keeps what is typed instead.) The field's own buttons – the list of
    // usual names, × – go on editing it.
    ins.addEventListener('click', (e) => {
      const a = document.activeElement;
      if (!a || typeof a._flush !== 'function' || !ins.contains(a)) return;
      const t = e.target.closest?.('button, summary, label.check, input[type=checkbox]');
      const row = t?.closest('.ditem'), mine = a.closest('.ditem');
      if (!t || !ins.contains(t) || (row && row === mine)) return;
      // a control of another field (its list of usual names, ×, 删除字段):
      // leaving this field may rebuild the panel, so the click goes to the
      // same control of that field in the rebuilt panel
      const ctl = row?.closest('.datalist') ? ['combo-arrow', 'clearbtn', 'linkbtn'].find((c) => t.classList.contains(c)) : null;
      if (ctl) {
        const sigOf = (r) => r.querySelector('.dkeyrow input')?.dataset.sig ?? '';
        const rows = () => [...ins.querySelectorAll('.datalist .ditem')];
        const s = sigOf(row);
        const n = rows().filter((r) => r !== mine && sigOf(r) === s).indexOf(row);
        e.preventDefault();
        e.stopPropagation();
        a.blur();
        setTimeout(() => { rows().filter((r) => sigOf(r) === s)[n]?.querySelector('.' + ctl)?.click(); }, 0);
        return;
      }
      a.blur();
    }, true);
    // drag the left edge to resize the panel
    // the width the user chose is kept as a preference; the panel takes at
    // most 36 % of a smaller window (the canvas keeps room), and gets the
    // chosen width back when the window is large again
    const applyWidth = () => {
      const app = document.getElementById('app');
      if (!Number.isFinite(S.inspectorWidth)) { app.style.removeProperty('--ins-w'); this.layoutStatusbar(); return; }
      const cap = Math.max(240, Math.floor(window.innerWidth * 0.36));
      app.style.setProperty('--ins-w', `${clamp(Math.round(S.inspectorWidth), 240, Math.min(560, cap))}px`);
      this.layoutStatusbar();
    };
    this.applyInspectorWidth = applyWidth;
    applyWidth();
    if (!this._insResize) {
      this._insResize = true;
      window.addEventListener('resize', () => this.applyInspectorWidth?.());
    }
    if (!document.querySelector('.ins-grip')) {
      const grip = h('div', { class: 'ins-grip', title: '拖动调整右侧面板宽度；双击恢复默认' });
      grip.setAttribute('role', 'separator');
      grip.setAttribute('aria-orientation', 'vertical');
      grip.setAttribute('aria-label', '面板宽度，左右方向键调整，Home 恢复默认');
      grip.tabIndex = 0;
      ins.before(grip);
      grip.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        grip.classList.add('drag');
        const right = ins.getBoundingClientRect().right;
        const move = (ev) => {
          if (!(ev.buttons & 1)) { up(); return; }
          const w = clamp(Math.round(right - ev.clientX), 240, Math.min(560, Math.max(240, Math.floor(window.innerWidth * 0.36))));
          document.getElementById('app').style.setProperty('--ins-w', `${w}px`);
          S.inspectorWidth = w;
        };
        const up = () => {
          grip.classList.remove('drag');
          grip.removeEventListener('pointermove', move);
          grip.removeEventListener('pointerup', up);
          grip.removeEventListener('lostpointercapture', up);
          this.app.saveSettings();
        };
        grip.addEventListener('pointermove', move);
        grip.addEventListener('pointerup', up);
        grip.addEventListener('lostpointercapture', up);
      });
      grip.addEventListener('dblclick', () => {
        delete S.inspectorWidth;
        document.getElementById('app').style.removeProperty('--ins-w');
        this.app.saveSettings();
      });
      grip.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation();
        if (e.key === 'Home') delete S.inspectorWidth;
        else S.inspectorWidth = ins.getBoundingClientRect().width + (e.key === 'ArrowLeft' ? 16 : -16);
        applyWidth(); this.app.saveSettings();
      });
      const updateGrip = () => {
        grip.setAttribute('aria-valuemin', '240');
        grip.setAttribute('aria-valuemax', String(Math.min(560, Math.max(240, Math.floor(window.innerWidth * .36)))));
        grip.setAttribute('aria-valuenow', String(Math.round(ins.getBoundingClientRect().width)));
      };
      new ResizeObserver(updateGrip).observe(ins);
      updateGrip();
    }
  }

  refresh() {
    this.app.tabs?.render();
    this.updateStyleSwitch();
    this.refreshProps();
    this.refreshInfoSoon();
    this.updateStatus();
    this.updateEmpty();
    this.updateUndo();
    this.onView();
  }

  onDocChanged() {
    this.app.tabs?.render();
    this.refreshProps();
    this.updateStatus();
    this.updateEmpty();
    this.updateUndo();
    this.updateStyleSwitch();
    if (this.doc.settings.showStereo) this.app.computeStereo();
  }

  onSelection() { this.refreshProps(); this.updateStatus(); this.updateCopyButton(); }
  onHover() { this.updateHint(); }
  onPointer() {}

  updateUndo() {
    if (!this.qUndo) return;
    this.qUndo.disabled = !this.app.history.canUndo();
    this.qRedo.disabled = !this.app.history.canRedo();
  }

  updateEmpty() {
    const es = document.getElementById('emptyState');
    const S = this.app.settings;
    if (!this.doc.isEmpty() && !S.drawnOnce) { S.drawnOnce = true; this.app.saveSettings(); }
    // (after 开始绘制 it stays away for this document, through undo and redo)
    es.hidden = !this.doc.isEmpty() || (this.esDismissed != null && this.esDismissed === this.app.docEpoch);
    // the buttons are for the first use; afterwards one quiet line (the same
    // actions are in the menus and the top bar)
    es.classList.toggle('brief', !!S.drawnOnce);
  }

  onView() {
    if (!this.zoomLabel) return;
    this.zoomLabel.textContent = `${Math.round(this.ed.zoom * 100)}%`;
    const wrap = document.getElementById('canvasWrap');
    wrap.classList.toggle('grid', !!this.app.settings.grid);
    if (this.app.settings.grid) {
      const g = this.doc.style.bondLength * 0.5 * this.ed.zpx;
      wrap.style.setProperty('--grid', `${g}px`);
      wrap.style.setProperty('--gx', `${this.ed.pan.x}px`);
      wrap.style.setProperty('--gy', `${this.ed.pan.y}px`);
      // (zoomed far out the fine lines would crowd: only every fourth stays)
      wrap.style.setProperty('--grid-minor', g < 7 ? 'transparent' : '#eef1f4');
    }
  }

  setDocName() {}

  updateHint() {
    const el = document.getElementById('sbHint');
    if (!el || !this.ed) return;
    const tool = this.ed.tool;
    let base = TOOL_HINTS[tool.kind === 'select' && tool.variant === 'lasso' ? 'lasso' : tool.kind] || '';
    if (tool.kind === 'tpl' && tool.tpl) {
      // which template a click will place
      const nm = tool.tpl.name || '模板';
      base = `${nm.length > 24 ? nm.slice(0, 23) + '…' : nm} · ${base}`;
    }
    const txt = this.hoverHint(tool, this.ed.hover) || base;
    el.textContent = txt;
    el.title = txt; // (all of it, when the bar is too narrow to show it)
  }

  // what a click (or drag) does on the object under the pointer with this tool
  hoverHint(tool, hv) {
    const doc = this.doc, k = tool.kind;
    if (!hv || (hv.type === 'atom' && !doc.atoms.has(hv.id)) || (hv.type === 'bond' && !doc.bonds.has(hv.id))) return '';
    if (k === 'ring' || (k === 'tpl' && tool.tpl)) {
      const pv = this.ed.preview;
      const what = k === 'ring' ? '环' : '模板';
      if (hv.type === 'bond') return pv?.note ? pv.note.hint : '单击：稠合到这根键';
      if (hv.type !== 'atom') return '';
      if (pv?.link) return `单击：用一根键连上${what}`;
      return k === 'ring' && doc.degree(hv.id) >= 2 ? '单击：以此原子为螺原子接环' : `单击：在此原子上接${what}`;
    }
    const t = hv.type;
    switch (k) {
      case 'select': return t === 'atom' ? '原子：按元素键替换 · Enter 改标签 · Del 删除' : t === 'bond' ? '键：按 1/2/3 改键级 · Del 删除' : '';
      case 'erase': return { atom: '单击：删除原子', bond: '单击：删除这根键', text: '单击：删除这段文字', arrow: '单击：删除箭头' }[t] || '';
      case 'bond': return t === 'atom' ? '单击：从此原子画键 · 拖动定方向' : t === 'bond' ? '单击：改键型' : '';
      case 'chain': return t === 'atom' ? '拖动：从此原子画碳链' : '';
      case 'atom': return t === 'atom' ? `单击：换成 ${tool.el}` : '';
      case 'charge': return t === 'atom' ? `单击：电荷 ${tool.delta > 0 ? '+1' : '−1'}` : '';
      case 'text': return t === 'atom' ? '单击：编辑原子标签' : t === 'text' ? '单击：编辑文字' : '';
      default: return '';
    }
  }

  updateStatus() {
    const doc = this.doc;
    const ed = this.ed;
    const counts = document.getElementById('sbCounts');
    counts.textContent = `原子 ${doc.atoms.size}　键 ${doc.bonds.size}`;
    counts.title = counts.textContent;
    const ck = document.getElementById('sbChecks');
    if (ck) {
      const n = doc.checks.size ? doc.usedChecks().filter((c) => !c.done).length : 0;
      ck.hidden = !n;
      if (n) ck.replaceChildren(svgIcon('warn'), h('span', {}, `导入待核对 ${n}`));
    }
    const sizeEl = document.getElementById('sbSize');
    const sc = ed.currentScene();
    let b = sc.bbox;
    if (ed.hasSelection()) {
      const bb = ed.selectionBox();
      if (bb) b = bb;
    }
    if (!b) { sizeEl.textContent = ''; sizeEl.title = ''; this.layoutStatusbar(); return; }
    const w = ptToCm(b.x2 - b.x1), hgt = ptToCm(b.y2 - b.y1);
    const cols = doc.style.columns;
    let fit = '';
    if (cols) {
      if (w <= cols[0]) fit = `<span class="fit-ok">单栏 ${cols[0]} cm 内</span>`;
      else if (w <= cols[1]) fit = `<span class="fit-ok">双栏 ${cols[1]} cm 内</span>`;
      else fit = `<span class="fit-wide">超出双栏 ${cols[1]} cm</span>`;
    }
    sizeEl.innerHTML = `${ed.hasSelection() ? '选区' : '图'} ${fmt(w)} × ${fmt(hgt)} cm${fit ? `<span class="sb-fit">　${fit}</span>` : ''}`;
    sizeEl.title = sizeEl.textContent;
    // (the size may give way in a narrow window: then the counts' tooltip has it)
    counts.title = `${counts.textContent}；${sizeEl.textContent}`;
    this.layoutStatusbar();
  }

  // The status bar keeps the current action and the zoom; when the window is
  // narrow, the column note gives way first, then the size, then the counts
  // (their text stays in the tooltips), instead of the action being cut short.
  layoutStatusbar() {
    const bar = document.getElementById('statusbar');
    const hint = document.getElementById('sbHint');
    if (!bar || !hint) return;
    bar.classList.remove('tight1', 'tight2', 'tight3');
    for (const c of ['tight1', 'tight2', 'tight3']) {
      if (hint.getBoundingClientRect().width >= 230) break;
      bar.classList.add(c);
    }
  }

  // --- style panel
  selectionStyle() {
    const ed = this.ed;
    if (!ed.hasSelection()) return null;
    const sids = new Set();
    for (const id of ed.selectedAtomIds()) sids.add(this.doc.atoms.get(id)?.sid || '');
    for (const id of ed.sel.texts) sids.add(this.doc.texts.get(id)?.sid || '');
    for (const id of ed.sel.arrows) sids.add(this.doc.arrows.get(id)?.sid || '');
    if (sids.size !== 1) return { mixed: true };
    const sid = [...sids][0];
    return sid ? this.doc.styles[sid] : this.doc.style;
  }

  updateStyleSwitch() {
    const st = this.doc.style;
    const p = matchPreset(st);
    const nm = document.getElementById('styleName');
    const name = p ? p.name : st.name || '自定义';
    const changed = nm.textContent !== name;
    nm.textContent = name;
    const meta = `键长 ${trimNum(st.bondLength, 2)} pt　字号 ${trimNum(st.labelSize, 1)} pt`;
    document.getElementById('styleMeta').textContent = meta;
    document.getElementById('styleSwitch').title = `文档样式：${name}（${meta}），作用于整个文档。单击更换`;
    if (changed) this.layoutTopbar();
  }

  // --- properties
  // While the user works in the panel (typing, Tab between fields) the panel is
  // rebuilt after the current event, and focus goes back to the same control.
  refreshProps() {
    if (this._quietProps) return;
    if (this._propsQueued) return;
    // (while a field's change event runs focus is on nobody yet: _panelEdit
    // marks it; while the focus moves from a panel field, _focusMoving)
    if (this._panelEdit || this._focusMoving || this.pProps.contains(document.activeElement)) {
      this._propsQueued = true;
      setTimeout(() => { this._propsQueued = false; this.buildProps(); }, 0);
      return;
    }
    this.buildProps();
  }

  // Rebuild the panel, keeping keyboard focus where it was: the focused control
  // (or section heading) is found again by what it is, then by position.
  buildProps() {
    const controls = () => [...this.pProps.querySelectorAll('input, select, textarea, button, summary')];
    const sig = (el) => {
      const sec = el.closest('details[data-sec]')?.dataset.sec || '';
      if (el.tagName === 'SUMMARY') return `SUMMARY|${sec}`;
      // (data-sig: a control's own name for this, e.g. a field name box: all
      // of them are labelled 字段名, but each is a given field's)
      const name = el.dataset?.sig || el.getAttribute('aria-label') || el.closest('.field')?.querySelector(':scope > label')?.textContent || (el.tagName === 'BUTTON' ? el.textContent.trim() : '');
      return `${el.tagName}|${el.type || ''}|${name}|${sec}`;
    };
    const act = document.activeElement;
    const list0 = this.pProps.contains(act) ? controls() : [];
    const at = list0.indexOf(act);
    const key = at >= 0 ? { s: sig(act), n: list0.slice(0, at).filter((x) => sig(x) === sig(act)).length, i: at } : null;
    const range = key && (act.tagName === 'TEXTAREA' || (act.tagName === 'INPUT' && act.type === 'text')) ? [act.selectionStart, act.selectionEnd] : null;
    this.renderProps();
    if (key) {
      const list = controls();
      const same = list.filter((x) => sig(x) === key.s);
      const el = same[key.n] || same[same.length - 1] || list[Math.min(key.i, list.length - 1)];
      if (el) {
        el.focus({ preventScroll: true });
        if (range && el.setSelectionRange) try { el.setSelectionRange(range[0], range[1]); } catch { /* not a text field */ }
      }
    }
  }

  // ---------------------------------------------------------------- inspector
  // One panel for what is selected. Whole molecules: name, formula and any
  // warnings at a glance, details folded into sections. Parts of a structure,
  // texts and arrows: their settings directly. Nothing selected: the drawing.
  renderProps() {
    const body = this.pProps.querySelector('.body');
    // what is being typed in a panel field is taken before the panel goes (a
    // field's own commit on removal would act on the old panel)
    const act = document.activeElement;
    if (act && body.contains(act) && typeof act._flush === 'function') { const f = act._flush; act._flush = null; f(); }
    this._rebuilding = true;
    try { body.innerHTML = ''; } finally { this._rebuilding = false; }
    const ed = this.ed, doc = this.doc, app = this.app, S = app.settings;
    const sel = ed.sel;
    const atoms = [...sel.atoms].map((id) => doc.atoms.get(id)).filter(Boolean);
    const bonds = [...sel.bonds].map((id) => doc.bonds.get(id)).filter(Boolean);
    const texts = [...sel.texts].map((id) => doc.texts.get(id)).filter(Boolean);
    const arrows = [...sel.arrows].map((id) => doc.arrows.get(id)).filter(Boolean);
    // (quiet: an edit the panel already shows as typed, a field renamed or
    // given a value: the panel is not rebuilt under the user for it)
    const mutate = (fn, quiet = false) => {
      this._panelEdit = true;
      if (quiet) this._quietProps = true;
      try { app.history.begin(); doc.editBonds(bonds, fn); app.history.commit(); } finally { this._panelEdit = false; this._quietProps = false; }
      ed.requestRender();
      if (quiet) return;
      this.refreshProps();
    };
    const stop = (el) => fieldKeys(el);
    const MANY = '多个值';
    // where the editing parts go: the panel, or its 编辑 tab for whole molecules
    let host = body;
    const none = !atoms.length && !bonds.length && !texts.length && !arrows.length;
    const frags = atoms.length || bonds.length ? ed.selectedFragments() : [];
    // whole structures: every atom of each structure the selection touches
    const mol = atoms.length > 0 && frags.every((f) => f.every((id) => sel.atoms.has(id)));
    const parts = !mol && (atoms.length > 0 || bonds.length > 0);

    // folding section; its open state is remembered per kind unless `open` is given.
    // The summary is a string or a list of phrases; it wraps between phrases
    // instead of being cut off, so a setting named there stays readable.
    const section = (key, title, summary, opts = {}) => {
      const open = opts.open ?? !!S.sec?.[key];
      const d = h('details', { class: 'sec' + (opts.warn ? ' warn' : '') + (opts.sub ? ' sub' : ''), 'data-sec': key, open: open || null });
      const parts = Array.isArray(summary) ? summary : summary ? [summary] : [];
      d.append(h('summary', {}, h('span', { class: 'sec-chev', html: icon('chevron') }), h('span', { class: 'sec-title' }, title),
        parts.length ? h('span', { class: 'sec-sum' }, parts) : null));
      const inner = h('div', { class: 'sec-body' });
      d.append(inner);
      let filled = !opts.lazy;
      d.addEventListener('toggle', () => {
        if (opts.open == null && d.open !== !!S.sec?.[key]) { S.sec = { ...(S.sec || {}), [key]: d.open }; app.saveSettings(); }
        if (d.open && !filled) { filled = true; opts.lazy(inner); }
      });
      if (open && !filled) { filled = true; opts.lazy(inner); }
      (opts.parent || host).append(d);
      return inner;
    };
    const group = (parent, title) => { const g = h('div', { class: 'pgroup' }, title ? h('div', { class: 'pg-title' }, title) : null); parent.append(g); return g; };
    // a warning with one action keeps the button beside the text; with more,
    // the buttons get a row of their own so the text is not squeezed
    // (the first is the main action; the others are quieter)
    const warnLine = (parent, txt, actions = [], kind = 'warn') => {
      const w = h('div', { class: 'warnline' + (kind === 'info' ? ' info' : '') + (actions.length > 1 ? ' stack' : '') }, svgIcon(kind), h('span', {}, txt));
      const row = actions.length > 1 ? h('div', { class: 'wl-acts' }) : w;
      actions.forEach(([label, run, title], i) => {
        const b = h('button', { class: 'linkbtn' + (i ? ' quiet' : ''), type: 'button', title: title || null }, label);
        b.addEventListener('click', run);
        row.append(b);
      });
      if (row !== w) w.append(row);
      parent.append(w);
      return w;
    };

    // ---- what is selected
    const head = h('div', { class: 'ins-head' });
    body.append(head);
    // the count wraps between its parts ("1 个结构、1 段文字、…"), never inside one
    const headLine = (title, count) => {
      const parts = Array.isArray(count) ? count.filter(Boolean) : count ? [count] : [];
      head.append(h('div', { class: 'ins-title' }, h('span', { class: 'ins-name' }, title),
        parts.length ? h('span', { class: 'ins-count' }, parts.map((p, i) => h('span', { class: 'ph' }, p + (i < parts.length - 1 ? '、' : '')))) : null));
    };
    const others = [texts.length ? `${texts.length} 段文字` : '', arrows.length ? `${arrows.length} 个箭头` : ''].filter(Boolean);
    let sum = null, nf = 0;
    if (none || mol) {
      sum = summarize(doc, mol ? frags.flat() : null);
      nf = sum ? sum.frags.length : 0;
    }
    if (none) headLine('画布', nf ? `${nf} 个结构` : '');
    else if (mol) headLine('分子', [`已选 ${others.length ? `${frags.length} 个结构` : `${frags.length} 个`}`, ...others]);
    else if (parts) {
      if (atoms.length === 1 && !bonds.length) headLine('原子', atoms[0].label || atoms[0].el);
      else if (bonds.length === 1 && !atoms.length) headLine('键', '');
      else headLine('选中部分', [atoms.length ? `${atoms.length} 个原子` : '', bonds.length ? `${bonds.length} 根键` : '', ...others]);
    } else if (arrows.length === 1 && !texts.length) headLine('箭头');
    else headLine(texts.length && arrows.length ? '对象' : texts.length ? '文字' : '箭头', [`已选 ${others[0]}`, ...others.slice(1)]);
    // formula · molecular weight (one structure, or one record such as a salt)
    if (sum) {
      const ids = mol ? frags.flat() : null;
      const one = nf === 1 || !!singleRecord(doc, ids);
      head.append(h('div', { class: 'ins-formula', html: one
        ? `${formulaHtml(sum.total)}${sum.masses.mw > 0 ? ` <span class="ins-mw" title="${RELATIVE_MASS_TIP}">· ${MR} ${fmt(sum.masses.mw, 2)}</span>` : ''}`
        : sum.comps.slice(0, 3).map((c) => formulaHtml(c)).join(' <span class="muted">+</span> ') + (nf > 3 ? ` <span class="muted">等 ${nf} 个</span>` : '') }));
    }
    if (none) head.append(h('p', { class: 'ins-hint' }, doc.atoms.size || doc.texts.size || doc.arrows.size ? '选择对象以编辑' : '画布是空的'));

    // ---- name of the molecule record
    const rs = mol || parts ? app.selectionRecords() : null;
    if (mol) {
      const { recs, loose } = rs;
      if (recs.length === 1 && !loose) {
        const rec = doc.records.get(recs[0]);
        const name = h('input', { type: 'text', value: rec.name, placeholder: '可选', maxlength: MAX_RECORD_NAME, 'aria-label': '记录名', title: RECORD_NAME_TIP });
        fieldKeys(name, (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } });
        name.addEventListener('change', () => { const v = recordName(name.value); if (v !== rec.name) mutate(() => { rec.name = v; userEdited(rec, { name: true }); }); });
        head.append(h('div', { class: 'field' }, h('label', {}, '记录名', nameTag(rec, staleRecords(doc, [rec.id]).length > 0)), name));
      } else if (!recs.length && frags.length === 1) {
        const name = h('input', { type: 'text', value: '', placeholder: '可选', maxlength: MAX_RECORD_NAME, 'aria-label': '记录名', title: RECORD_NAME_TIP });
        fieldKeys(name, (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } });
        name.addEventListener('change', () => {
          const v = recordName(name.value).trim();
          if (!v) return;
          // like mutate(): the panel is rebuilt once focus has moved on (Tab)
          this._panelEdit = true;
          try { app.nameStructures(frags, v); } finally { this._panelEdit = false; }
        });
        head.append(h('div', { class: 'field' }, h('label', {}, '记录名'), name));
      } else if (recs.length) {
        const names = recs.map((r) => doc.records.get(r).name || '未命名').slice(0, 3).join('、');
        head.append(h('div', { class: 'field' }, h('label', {}, '记录名'), h('span', { class: 'ins-many' }, `${recs.length > 1 ? `${recs.length} 条记录：` : ''}${names}${recs.length > 3 ? ' 等' : ''}${loose ? `；另有 ${loose} 个结构不在记录里` : ''}`)));
      }
    }

    // ---- what needs attention stays in view
    if (rs?.mixed.length) {
      const m = rs.mixed[0];
      // the record name is never split across lines
      const nm = (r) => { const t = doc.records.get(r).name || '未命名记录'; return h('span', { class: 'wl-name', title: t }, `「${t}」`); };
      const ph = (...kids) => h('span', { class: 'wl-ph' }, ...kids);
      warnLine(body, rs.mixed.length > 1 ? [ph(`${rs.mixed.length} 个结构关联多条记录，`), ph('导出仅导出主记录')] : [ph(`连着 ${1 + m.others.length} 条记录，`), ph('导出只写', nm(m.main))], [['合并…', () => app.mergeRecords()]]);
    }
    const openChecks = [];
    if (mol || parts) {
      const seen = new Set();
      for (const f of frags) for (const id of f) {
        const c = doc.atoms.get(id)?.chk;
        if (c == null || seen.has(c)) continue;
        seen.add(c);
        const ck = doc.checks.get(c);
        if (ck && !ck.done) openChecks.push(ck);
      }
    }
    if (openChecks.length) {
      const kinds = [...new Set(openChecks.flatMap((c) => c.items.map((it) => it.kind)))];
      warnLine(body, `导入待核对：${kinds.map((k) => CHECK_SHORT[k]).join('；')}`, [['已核对', () => this.setChecksDone(openChecks.map((c) => c.id), true)], ['详情', () => this.showImportChecks(openChecks.map((c) => c.id))]]);
    }
    if (sum?.errors.length) warnLine(body, `${sum.errors.length} 个原子价态异常（画布上橙色框）`);
    if (sum?.total.unknown.length) warnLine(body, `含未定义基团 ${[...new Set(sum.total.unknown)].join('、')}，无法计算总质量和元素分析`, [], 'info');
    if (sum) {
      // the RDKit check runs a moment later; until then the last answer for the
      // same selection stays, so the panel does not jump after every edit
      const rdKey = ed.hasSelection() ? [...ed.selectedAtomIds()].sort((x, y) => x - y).join(',') : '*';
      const slot = h('div', { class: 'chk-rdkit', 'data-frags': String(nf), 'data-key': rdKey });
      if (this._rdLast?.key === rdKey && this._rdLast.rejected) { slot.dataset.large = String(!!this._rdLast.large); slot.append(this.rdkitWarn(this._rdLast.large)); }
      body.append(slot);
    }
    // names and numbers that no longer match the structure
    const stale = rs ? staleRecords(doc, rs.recs) : [];
    if (stale.length) {
      const acts = stale.length === 1 ? [['重新查询', () => app.requeryRecord(stale[0].id), '按当前结构在 PubChem 重新查询名称和编号']] : [];
      acts.push(['移除过期信息', () => app.dropStaleRecords(stale.map((r) => r.id)), '去掉与当前结构不符的查询名称和编号字段（手填的名称和其他字段保留）']);
      // the name only when it came from a lookup (a typed one is the user's)
      const what = stale.some((r) => staleParts(r).name) ? '名称待更新' : '编号等信息待更新';
      // a name read from a file along with the identity fields: where it came
      // from is not known, so it is kept but flagged for the user to confirm
      const unsure = stale.length === 1 && nameUnsure(stale[0]) ? '名称来自导入的文件，来源不明，请确认是否仍适用。' : '';
      warnLine(body, (stale.length === 1 ? `结构已修改，${what}。` : `${stale.length} 条记录的结构已修改，${what}。`) + unsure, acts);
    }
    // generated names (texts under structures) of the selection that no
    // longer match their structure
    const selAtoms = ed.selectedAtomIds();
    const oldNames = [];
    for (const t of doc.texts.values()) {
      if (!t.gen || !(sel.texts.has(t.id) || t.gen.atoms.some((id) => selAtoms.has(id)))) continue;
      const st = nameStale(doc, t);
      if (st) oldNames.push([t, st]);
    }
    if (oldNames.length) {
      const states = oldNames.map(([, st]) => st);
      const gone = states.every((st) => st === 'gone');
      const acts = gone ? [] : [['重新生成', () => app.regenerateNames(oldNames.map(([t]) => t.id)), '按当前结构重新生成并替换名称']];
      acts.push(['删除名称', () => mutate(() => oldNames.forEach(([t]) => { doc.texts.delete(t.id); ed.sel.texts.delete(t.id); })), '删除这些名称文字（可撤销）']);
      // (short; what the dashed line is and what an export does, on hover)
      const wl = warnLine(body, gone ? '名称对应的结构已删除' : '名称已过期', acts);
      wl.title = `${staleWhy(states)}画布上以橙色虚线标出；导出或复制时会询问是否包含。`;
    }

    // ---- whole molecules: 编辑 / 化学信息 / 数据
    if (mol) {
      const tab = ['edit', 'chem', 'data'].includes(S.insTab) ? S.insTab : 'edit';
      const bar = h('div', { class: 'ins-tabs', role: 'tablist', 'aria-label': '属性类别' });
      const pane = h('div', { class: 'ins-pane', role: 'tabpanel', id: 'ins-pane', 'data-pane': tab, 'aria-labelledby': `ins-tab-${tab}` });
      const ks = ['edit', 'chem', 'data'];
      // switch, rebuild, and keep the keyboard on the tab now shown
      const show = (k, keyboard) => {
        if (S.insTab !== k) { S.insTab = k; app.saveSettings(); }
        // (a field being typed in was left by the click, see buildInspector;
        // a new field row left empty goes with the tab it was in)
        if (k !== 'data') this.dropEmptyFieldRow();
        this.buildProps();
        if (keyboard) this.pProps.querySelector('.ins-tab.on')?.focus({ preventScroll: true });
      };
      for (const [k, label] of [['edit', '编辑'], ['chem', '化学信息'], ['data', '数据']]) {
        const b = h('button', { type: 'button', role: 'tab', id: `ins-tab-${k}`, 'aria-controls': 'ins-pane', class: 'ins-tab' + (k === tab ? ' on' : ''), 'aria-selected': String(k === tab), tabindex: k === tab ? 0 : -1 }, label);
        // (a field being typed in has been left by the click before this)
        b.addEventListener('click', (e) => show(k, e.detail === 0)); // (Enter / Space: detail 0)
        b.addEventListener('keydown', (e) => {
          const to = { ArrowRight: ks[(ks.indexOf(tab) + 1) % 3], ArrowLeft: ks[(ks.indexOf(tab) + 2) % 3], Home: ks[0], End: ks[2] }[e.key];
          if (!to) return;
          e.preventDefault(); e.stopPropagation();
          show(to, true);
        });
        bar.append(b);
      }
      body.append(bar, pane);
      if (tab === 'chem') {
        const inner = h('div', { class: 'chem-more' });
        inner.dataset.ids = frags.flat().join(',');
        // the header already shows the molecular weight of one structure (or record)
        if (nf === 1 || singleRecord(doc, frags.flat())) inner.dataset.noMw = '1';
        pane.append(inner);
        this.fillChem(inner);
        return;
      }
      if (tab === 'data') { this.dataPane(pane, rs, frags, mutate); return; }
      host = pane;
      // the structure as a whole: tidy, turn, mirror
      const ops = h('div', { class: 'opgrid' });
      for (const [ic, label, tip, run] of [['clean', '整理结构', '整理结构：重新排布坐标（Ctrl+Shift+K）', () => app.cleanStructure()], ['rotate', '顺时针 90°', '顺时针旋转 90°', () => ed.rotateSelection(90)], ['flipH', '水平翻转', '水平翻转（Ctrl+Shift+H）', () => ed.flipSelection('h')], ['flipV', '垂直翻转', '垂直翻转（Ctrl+Shift+V）', () => ed.flipSelection('v')]]) {
        const b = h('button', { class: 'opbtn', type: 'button', title: tip }, h('span', { class: 'op-ic', html: icon(ic) }), h('span', {}, label));
        b.addEventListener('click', run);
        ops.append(b);
      }
      group(host, '').append(ops);
    }

    // ---- several objects: line them up
    const units = frags.length + texts.length + arrows.length;
    if (units >= 2) {
      const row = h('div', { class: 'seg tools' });
      for (const it of this.alignItems()) {
        if (it === '-') { row.append(h('span', { class: 'segsep' })); continue; }
        const b = h('button', { type: 'button', title: it.label, 'aria-label': it.label, html: icon(it.icon), disabled: (it.icon === 'distH' || it.icon === 'distV') && units < 3 ? true : null });
        b.addEventListener('click', it.run);
        row.append(b);
      }
      group(host, '排列').append(row);
    }

    // ---- atoms and bonds
    // a value that differs between the selected objects is shown as 混合
    // (not only in a tooltip)
    const mixedTag = (v) => (v === MIXED ? h('span', { class: 'ntag', title: '选中的对象各不相同；选一个值会把它们设为同一值' }, '混合') : null);
    // several objects: what a change applies to stays in view
    const scopeNote = (parent, n, what) => { if (n > 1) parent.append(h('p', { class: 'scope-note' }, `以下修改作用于选中的 ${n} ${what}，设为同一值`)); };
    const atomEditors = (parent, fold) => {
      const one = atoms.length === 1 ? atoms[0] : null;
      scopeNote(parent, atoms.length, '个原子');
      const lab = common(atoms, (a) => labelEditText(doc, a));
      const inp = stop(h('input', { type: 'text', value: lab === MIXED ? '' : lab, maxlength: MAX_ATOM_LABEL, placeholder: lab === MIXED ? `${MANY}：输入后回车，应用到全部` : '', 'aria-label': '元素或标签' }));
      inp.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        const val = inp.value;
        if (lab === MIXED ? !val.trim() : val.trim() === String(lab).trim()) return; // nothing typed
        mutate(() => atoms.forEach((a) => applyLabel(doc, a, val)));
      });
      parent.append(h('div', { class: 'field' }, h('label', {}, '元素/标签', mixedTag(lab)), inp));
      const q = common(atoms, (a) => a.charge || 0);
      const qseg = h('div', { class: 'seg', title: q === MIXED ? MANY : '' });
      for (const [lb, val] of [['−2', -2], ['−', -1], ['0', 0], ['+', 1], ['+2', 2]]) {
        const b = h('button', { type: 'button', class: q === val ? 'on' : '' }, lb);
        b.addEventListener('click', () => mutate(() => atoms.forEach((a) => { a.charge = val; })));
        qseg.append(b);
      }
      parent.append(h('div', { class: 'field' }, h('label', {}, '电荷', mixedTag(q)), qseg));
      // less common settings: folded for parts of a structure unless some are set
      const isoV = common(atoms, (a) => a.iso || 0);
      const radV = common(atoms, (a) => a.rad || 0);
      const hcV = common(atoms, (a) => (a.hc == null ? null : a.hc));
      const set = [];
      if (atoms.some((a) => a.iso)) set.push(isoV !== MIXED && isoV ? `同位素 ${isoV}` : '同位素');
      if (atoms.some((a) => a.rad)) set.push(radV === MIXED ? '自由基' : RADICAL_OPTIONS[radV]);
      if (atoms.some((a) => a.hc != null)) set.push(hcV !== MIXED && hcV != null ? `${hcV} 个氢` : '指定氢数');
      if (atoms.some((a) => a.cshow)) set.push('显示 C');
      // opens by itself while something in it is set, and stays open for this
      // selection after the last value goes back to default
      const selKey = atoms.map((a) => a.id).sort((x, y) => x - y).join(',');
      if (set.length) this._atomMoreFor = selKey;
      const keep = set.length > 0 || this._atomMoreFor === selKey;
      const more = fold ? section('atomMore', '更多原子属性', set.length ? phrases(set, '、') : '默认', { sub: true, parent, open: keep ? true : undefined }) : parent;
      const iso = stop(h('input', { type: 'number', min: 0, max: MAX_ISO, step: 1, value: isoV === MIXED || !isoV ? '' : isoV, placeholder: isoV === MIXED ? MANY : '天然丰度', title: `填质量数 1–${MAX_ISO}，留空为天然丰度。未收录该核素的质量时，质量相关结果留空。` }));
      iso.addEventListener('change', () => {
        const n = Math.max(0, parseInt(iso.value, 10) || 0);
        // (as everywhere else a mass number is read: 1–MAX_ISO, see elements.js)
        if (n > MAX_ISO) { iso.value = isoV === MIXED || !isoV ? '' : isoV; this.toast(`质量数 ${n} 无效：可填 1–${MAX_ISO}，留空为天然丰度`, 'info'); return; }
        mutate(() => atoms.forEach((a) => { a.iso = n; }));
      });
      more.append(h('div', { class: 'field' }, h('label', {}, '同位素'), iso));
      const rad = h('select', { title: RADICAL_TIP, 'aria-label': '自由基' }, RADICAL_OPTIONS.map((label, value) => h('option', { value }, label)));
      if (radV === MIXED) { rad.prepend(h('option', { value: '', disabled: true, hidden: true }, MANY)); rad.value = ''; } else rad.value = String(radV);
      rad.addEventListener('change', () => mutate(() => atoms.forEach((a) => { a.rad = +rad.value; })));
      more.append(h('div', { class: 'field radical-field' }, h('label', {}, '自由基'), rad));
      if (atoms.some((a) => a.rad === 2)) more.append(h('p', { class: 'note' }, '同一原子上的两个点对应 MOL RAD=3（三重态）。请勿用来表示孤对电子或单重态。'));
      const hc = stop(h('input', { type: 'number', min: 0, max: 6, value: hcV != null && hcV !== MIXED ? hcV : '', placeholder: hcV === MIXED ? MANY : one ? `自动（${analyze(doc).info.get(one.id)?.h ?? 0}）` : '自动' }));
      hc.addEventListener('change', () => mutate(() => atoms.forEach((a) => { a.hc = hc.value === '' ? null : Math.max(0, parseInt(hc.value, 10) || 0); })));
      more.append(h('div', { class: 'field' }, h('label', {}, '氢原子数'), hc));
      const cs = h('input', { type: 'checkbox' });
      cs.checked = atoms.every((a) => a.cshow);
      cs.indeterminate = !cs.checked && atoms.some((a) => a.cshow);
      cs.addEventListener('change', () => mutate(() => atoms.forEach((a) => { if (cs.checked) a.cshow = true; else delete a.cshow; })));
      more.append(h('label', { class: 'check' }, cs, '显示碳原子符号'));
      return set;
    };
    const bondEditors = (parent) => {
      scopeNote(parent, bonds.length, '根键');
      const typeOf = (b) => (b.order === 2 ? (b.stereo === 'either' ? 'either' : 'double') : b.order === 3 ? 'triple' : b.order === 9 ? 'dative' : b.stereo || 'single');
      const cur = common(bonds, typeOf);
      // grouped as a chemist reads them: bond order, stereo single bonds,
      // single-bond line styles (one choice among all ten: a stereo or line
      // style makes the bond single)
      const groups = [
        ['键级', [['single', 'single', '单键'], ['double', 'double', '双键'], ['triple', 'triple', '三键'], ['dative', 'dative', '配位键（再次单击翻转方向）'], ['either', 'either', '交叉双键（顺反未定）']]],
        ['立体单键', [['wedge', 'wedge', '改为实楔键'], ['hashw', 'hashw', '改为虚楔键'], ['hash', 'hash', '改为虚键（平行）'], ['wavy', 'wavy', '改为波浪键（构型不定）']]],
        ['单键线型', [['bold', 'bold', '改为粗单键'], ['dash', 'dash', '改为虚线单键']]],
      ];
      groups.forEach(([glabel, types], gi) => {
        const seg = h('div', { class: 'seg', role: 'group', 'aria-label': glabel, title: cur === MIXED ? MANY : '' });
        for (const [k, ic, title] of types) {
          const b = h('button', { type: 'button', class: cur === k ? 'on' : '', title, 'aria-label': title, 'aria-pressed': cur === k ? 'true' : 'false', html: icon(ic) });
          b.addEventListener('click', () => mutate(() => bonds.forEach((bd) => {
            if (k === 'dative') {
              if (bd.order === 9) [bd.a, bd.b] = [bd.b, bd.a];
              bd.order = 9; bd.stereo = ''; bd.dbl = 'auto';
            } else if (k === 'single') { bd.order = 1; bd.stereo = ''; } else if (k === 'double') { bd.order = 2; bd.stereo = ''; } else if (k === 'triple') { bd.order = 3; bd.stereo = ''; } else if (k === 'either') { bd.order = 2; bd.stereo = 'either'; bd.dbl = 'auto'; } else { bd.order = 1; bd.stereo = k; }
          })));
          seg.append(b);
        }
        parent.append(h('div', { class: 'field' }, h('label', {}, glabel, gi === 0 ? mixedTag(cur) : null), seg));
      });
      const plain = new Set(bonds.filter((b) => b.order === 2 && b.stereo === 'either').map((b) => eitherPlainReason(doc, b)));
      if (plain.has('conj')) parent.append(h('p', { class: 'note' }, '顺反未定：共轭大环里照常画成双键，文件和 SMILES 中仍为未定。'));
      else if (plain.has('small')) parent.append(h('p', { class: 'note' }, '顺反未定：小环里的双键只能是顺式，照常画成双键；文件中仍记为未定。'));
      const dbls = bonds.filter((b) => b.order === 2 && b.stereo !== 'either'); // (a crossed one is always centred)
      if (dbls.length) {
        const dv = common(dbls, (b) => b.dbl || 'auto');
        const pos = h('div', { class: 'seg', title: dv === MIXED ? MANY : '' });
        for (const [k, lb] of [['auto', '自动'], ['center', '居中'], ['left', '左'], ['right', '右']]) {
          const b = h('button', { type: 'button', class: dv === k ? 'on' : '' }, lb);
          b.addEventListener('click', () => mutate(() => dbls.forEach((bd) => { bd.dbl = k; })));
          pos.append(b);
        }
        parent.append(h('div', { class: 'field' }, h('label', {}, '双键位置'), pos));
      }
      if (bonds.some((b) => b.stereo === 'wedge' || b.stereo === 'hashw')) {
        const fl = h('button', { class: 'btn small', type: 'button' }, '翻转楔形方向');
        fl.addEventListener('click', () => mutate(() => bonds.forEach((bd) => { if (bd.stereo === 'wedge' || bd.stereo === 'hashw') { const x = bd.a; bd.a = bd.b; bd.b = x; } })));
        parent.append(h('div', { class: 'field' }, h('label', {}, ''), fl));
      }
    };
    if (mol) {
      const atomSet = [];
      for (const a of atoms) {
        if (a.iso) atomSet.push('同位素');
        if (a.rad) atomSet.push('自由基');
        if (a.charge) atomSet.push('电荷');
        if (a.hc != null) atomSet.push('指定氢数');
      }
      const flags = [...new Set(atomSet)];
      // the molecule's own bonds, also when only its atoms were clicked
      const nb = doc.bondsWithin(new Set(atoms.map((a) => a.id))).length;
      const inner = section('atoms', '原子与键', phrases([`${atoms.length} 原子`, `${nb} 键`, flags.length ? `含${flags.join('、')}` : ''], ' · '));
      // changing every atom or bond of a molecule at once goes through an
      // explicit 批量编辑 (one atom or bond is edited by clicking it)
      const batchKey = atoms.map((a) => a.id).sort((x, y) => x - y).join(',');
      if (atoms.length === 1) {
        // a lone atom (Na⁺, Cl⁻, a label) is edited at once
        atomEditors(group(inner, '原子'), false);
        if (bonds.length) bondEditors(group(inner, `键（${bonds.length} 根）`));
      } else if (this._batchFor !== batchKey) {
        const go = h('button', { class: 'btn small', type: 'button' }, '批量编辑…');
        go.addEventListener('click', () => {
          this._batchFor = batchKey;
          this.refreshProps();
          setTimeout(() => this.pProps?.querySelector('.batch-edit input, .batch-edit button')?.focus(), 30);
        });
        inner.append(h('p', { class: 'note' }, '要改单个原子或键，在画布上点它。'), h('div', { class: 'btnrow' }, go));
      } else {
        const box = h('div', { class: 'batch-edit' });
        inner.append(box);
        atomEditors(group(box, atoms.length > 1 ? `原子（${atoms.length} 个）` : '原子'), false);
        if (bonds.length) bondEditors(group(box, `键（${bonds.length} 根）`));
        const done = h('button', { class: 'btn small', type: 'button' }, '完成批量编辑');
        done.addEventListener('click', () => { this._batchFor = null; this.refreshProps(); });
        box.append(h('div', { class: 'btnrow' }, done));
      }
    } else if (parts) {
      if (atoms.length) atomEditors(group(host, atoms.length > 1 ? `原子（${atoms.length} 个）` : ''), true);
      if (bonds.length) bondEditors(group(host, bonds.length > 1 ? `键（${bonds.length} 根）` : atoms.length ? '键' : ''));
    }

    // ---- texts and arrows
    if (texts.length) {
      const g = group(host, texts.length > 1 ? `文字（${texts.length} 段）` : mol || parts || arrows.length ? '文字' : '');
      g.classList.add('caption-props');
      const sz = common(texts, (t) => t.size ?? null);
      const def = common(texts, (t) => doc.styleOf(t).captionSize);
      const size = stop(h('input', { type: 'number', min: 2, max: 400, step: 0.5, value: sz != null && sz !== MIXED ? sz : '', placeholder: sz === MIXED ? MANY : `样式默认（${def === MIXED ? '各自' : def + ' pt'}）`, 'aria-label':'段落字号' }));
      size.addEventListener('change', () => mutate(() => texts.forEach((t) => { t.size = size.value === '' ? null : clamp(+size.value,2,400); })));
      g.append(h('div', { class: 'field' }, h('label', {}, '字号 (pt)'), size));
      const ff=common(texts,t=>t.font || '');
      const datalist=h('datalist',{id:'captionFontOptions'},...captionFonts.map(f=>h('option',{value:f})));
      const font=stop(h('input',{type:'text',list:'captionFontOptions',maxlength:48,value:ff===MIXED?'':ff,placeholder:ff===MIXED?MANY:'跟随文档样式','aria-label':'段落字体'}));
      font.addEventListener('change',()=>{
        const value=safeFontName(font.value,'');
        if (font.value.trim() && !value) { font.value=ff===MIXED?'':ff; return; }
        mutate(()=>texts.forEach(t=>{if(value) t.font=value; else delete t.font;}));
      });
      g.append(h('div',{class:'field'},h('label',{},'字体',mixedTag(ff)),font,datalist));
      const col=common(texts,t=>t.color||'');
      const color=h('input',{type:'color','aria-label':'段落颜色',value:typeof col==='string'&&/^#[a-f\d]{6}$/i.test(col)?col:'#222222'});
      color.addEventListener('change',()=>mutate(()=>texts.forEach(t=>{t.color=color.value;})));
      const resetColor=h('button',{type:'button',class:'btn small'},'默认');
      resetColor.addEventListener('click',()=>mutate(()=>texts.forEach(t=>{delete t.color;})));
      g.append(h('div',{class:'field'},h('label',{},'颜色',mixedTag(col)),h('div',{class:'seg'},color,resetColor)));
      for (const [key,label,min,max,step,placeholder] of [
        ['lineHeight','行距（倍）',.5,5,.05,'1.22'],['maxWidth','换行宽度 (pt)',1,10000,.5,'按内容展开'],['rotation','旋转 (°)',-360,360,1,'0'],
      ]) {
        const current=common(texts,t=>t[key]??'');
        const field=stop(h('input',{type:'number',min,max,step,'aria-label':label,value:current===MIXED?'':current,placeholder:current===MIXED?MANY:placeholder}));
        field.addEventListener('change',()=>mutate(()=>texts.forEach(t=>{
          const v=clamp(field.valueAsNumber,min,max);
          if (!field.value||!Number.isFinite(v)||(key==='rotation'&&v%360===0)) delete t[key];
          else t[key]=key==='rotation'?v%360:v;
        })));
        g.append(h('div',{class:'field'},h('label',{},label,mixedTag(current)),field));
      }
      const fmtSeg = h('div', { class: 'seg' });
      const allBold = texts.every((t) => t.bold), allItalic = texts.every((t) => t.italic);
      const tb = h('button', { type: 'button', class: allBold ? 'on' : '', style: { fontWeight: 700 }, title: '粗体' }, '粗');
      tb.addEventListener('click', () => mutate(() => texts.forEach((t) => { t.bold = !allBold; })));
      const ti = h('button', { type: 'button', class: allItalic ? 'on' : '', style: { fontStyle: 'italic' }, title: '斜体' }, '斜');
      ti.addEventListener('click', () => mutate(() => texts.forEach((t) => { t.italic = !allItalic; })));
      fmtSeg.append(tb, ti);
      const al = common(texts, (t) => t.align || 'left');
      for (const [k, lb, tt] of [['left', '左', '左对齐'], ['center', '中', '居中'], ['right', '右', '右对齐']]) {
        const b = h('button', { type: 'button', class: al === k ? 'on' : '', title: tt }, lb);
        b.addEventListener('click', () => mutate(() => texts.forEach((t) => {
          const gm = this.ed.scene?.textGeom.get(t.id);
          if (gm) {
            const fractions = { left: 0, center: 0.5, right: 1 };
            const width = gm.lines.reduce((n, line) => Math.max(n, line.width), 0);
            const shift = (fractions[k] - fractions[t.align || 'left']) * width;
            const angle = (t.rotation || 0) * Math.PI / 180;
            t.x += shift * Math.cos(angle); t.y += shift * Math.sin(angle);
          }
          t.align = k;
        })));
        fmtSeg.append(b);
      }
      g.append(h('div', { class: 'field' }, h('label', {}, '格式'), fmtSeg));
      const chem = h('input', { type: 'checkbox' });
      chem.checked = texts.every((t) => t.chem !== false);
      chem.indeterminate = !chem.checked && texts.some((t) => t.chem !== false);
      chem.addEventListener('change', () => mutate(() => texts.forEach((t) => { t.chem = chem.checked; })));
      g.append(h('label', { class: 'check', title: '字母后的数字自动写成下标' }, chem, '化学式格式'));
      if (texts.length === 1 && texts[0].gen) {
        const {mode,lang,ver}=texts[0].gen;
        const label=(mode==='biochemical'?'生化专用名':'系统命名')+' · '+(lang==='zh'?'中文':'英文')+(ver?' · 规则 '+ver:'');
        g.append(h('p',{class:'note'},label+'。修改结构后请重新生成。手动改名会解除关联。'));
      }
    }
    if (arrows.length) {
      const solo = arrows.length === 1 && !mol && !parts && !texts.length;
      const g = group(host, solo ? '' : arrows.length === 1 ? '箭头' : `箭头（${arrows.length} 个）`);
      g.classList.add('arrow-props');
      const heading = solo ? head.querySelector('.ins-title') : g.querySelector('.pg-title');
      heading.classList.add('arrow-heading');
      const rev = h('button', { class:'arrow-reverse', type:'button', title:'交换箭头的起点和终点' }, svgIcon('reverseArrow'), '调转方向');
      rev.addEventListener('click', () => mutate(() => arrows.forEach((r) => { [r.x1, r.x2] = [r.x2, r.x1]; [r.y1, r.y2] = [r.y2, r.y1]; r.curv = -(r.curv || 0); })));
      heading.append(rev);
      const one = arrows[0];
      const kind = common(arrows, (r) => r.kind);
      const sel2 = h('select', { 'aria-label':'箭头类型' });
      for (const [k, lb] of [['arrow', '反应箭头'], ['equil', '可逆 / 平衡'], ['resonance', '共振'], ['retro', '逆合成'], ['curved', '弯箭头'], ['fishhook', '鱼钩箭头'], ['noreact', '不反应'], ['dashed', '虚线箭头']]) sel2.append(h('option', { value: k }, lb));
      if (kind === MIXED) { sel2.prepend(h('option', { value: '', disabled: true, hidden: true }, MANY)); sel2.value = ''; } else sel2.value = kind;
      sel2.addEventListener('change', () => mutate(() => arrows.forEach((r) => { r.kind = sel2.value; if ((r.kind === 'curved' || r.kind === 'fishhook') && !r.curv) r.curv = 0.35; })));
      const kindIcon = kind === MIXED ? '' : kind === 'dashed' ? 'dashedArrow' : kind;
      g.append(h('div', { class:'arrow-kind' }, kindIcon && svgIcon(kindIcon), sel2, svgIcon('chevron')));
      if (arrows.some((r) => r.kind === 'curved' || r.kind === 'fishhook')) {
        const cv = h('input', { type: 'range', min: -1.2, max: 1.2, step: 0.05, value: one.curv || 0, 'aria-label': '弯曲程度' });
        // one undo step per drag, or per run of arrow-key presses (closed when the
        // slider loses focus); the step opens only once the value really changes
        let open = false, viaKeys = false;
        const history = app.history;
        const done = () => { if (open) { open = false; history.commit(); } };
        cv._flush = done;
        cv.addEventListener('keydown', (e) => {
          viaKeys = true;
          if ((e.ctrlKey || e.metaKey) && !e.altKey && ['z', 'y'].includes(e.key.toLowerCase())) done();
        });
        cv.addEventListener('pointerdown', () => { viaKeys = false; });
        cv.addEventListener('input', () => {
          if (document.activeElement !== cv) cv.focus({ preventScroll: true });
          if (!open) { history.begin(); open = true; }
          arrows.forEach((r) => { r.curv = +cv.value; }); doc.touch(); ed.requestRender();
        });
        cv.addEventListener('change', () => { if (!viaKeys) done(); });
        cv.addEventListener('pointerup', done);
        cv.addEventListener('blur', done);
        g.append(h('label', { class:'arrow-bend' }, '弯曲程度', cv));
        const flip = h('button', { class: 'btn small', type: 'button' }, '反转弯曲方向');
        flip.addEventListener('click', () => mutate(() => arrows.forEach((r) => { r.curv = -(r.curv || 0); })));
        g.append(flip);
      }
      if (arrows.length===1 && one.kind !== 'fishhook') {
        const buttons=h('div',{class:'arrow-conditions', role:'group', 'aria-label':'反应条件'});
        for(const [side,label] of [['above','上方条件'],['below','下方条件']]){
          const button=h('button',{type:'button',title:side==='above'?'在箭头上方添加反应条件':'在箭头下方添加反应条件'},
            svgIcon(side==='above'?'conditionAbove':'conditionBelow'),label);
          button.addEventListener('click',()=>{
            let text;
            app.history.run(()=>{text=doc.addText(0,0,'反应条件',{align:'center',lineHeight:1.32,arrowAnchor:{id:one.id,side}});});
            ed.requestRender(); ed.editText(text.id);
          });
          buttons.append(button);
        }
        g.append(buttons);
      }
    }

    // (the display options of the drawing are in the 视图 menu, with check
    // marks: not repeated here)

    // Whole-document style remains available in the top toolbar.
    // The canvas inspector keeps only its chemistry information.
    if (!none) this.styleSection(section, false);

    // ---- nothing selected: formula details and identifiers of the whole drawing
    if (none && sum) section('chem', '更多化学信息', '', { lazy: (inner) => { inner.classList.add('chem-more'); inner.dataset.ids = ''; this.fillChem(inner); } });
  }

  // A new field row with nothing typed in it is dropped (the record, if any,
  // stays in editing); one with a value but no name yet is kept until 完成.
  dropEmptyFieldRow() {
    const de = this._dataEdit;
    if (!de?.pending || de.value) return;
    this._dataEdit = de.id != null ? { epoch: de.epoch, id: de.id } : null;
  }

  // 数据 tab: the record of the selected structures – its data fields (SDF
  // > <KEY> items), read as text with the field name on a line of its own;
  // 编辑字段 turns them into fields. Out-of-date identity fields are marked.
  editSolventRatio(doc, rec, mutate) {
    const frags = doc.recordFragments(rec.id);
    if (frags.length > MAX_SOLVATE_COMPONENTS) return this.toast('该记录的组分过多，无法按整条记录声明溶剂。','err');
    if (conflictingSolvateRecord(doc, frags.flat())) return this.toast(solvateConflictReason,'err');
    const observed = new Map();
    for (const frag of frags) {
      if (frag.length > 25) continue;
      const {input} = namingInput(doc,frag,{record:true});
      const key = solventInComponent(input);
      if (key) observed.set(key,(observed.get(key) || 0) + 1);
    }
    if (!observed.size) return this.toast('未识别到独立溶剂分子。请核对结构和导入检查结果。','info');
    const current = parseSolvate(recordSolvate(rec));
    const body = h('div', {}, h('p',{},'勾选图中属于结晶溶剂的分子；离子盐的一份主体按一个最简配平化学式单元计算。'));
    const choices = [...observed].map(([key,count]) => {
      const box = h('input',{type:'checkbox'});
      box.checked = !!current?.solvents.some(t => t.solvent === key);
      body.append(h('p',{},h('label',{},box,' '+SOLVENTS.get(key).zh+' × '+count)));
      return {key,count,box};
    });
    const hosts = h('input',{type:'number',min:1,max:23,step:1,value:current?.hosts || 1,'aria-label':'主体份数'});
    body.append(h('label',{},'所画主体份数　',hosts));
    const version = doc.version;
    this.openModal('按所画结构填写结晶溶剂',body,[{label:'取消'},{label:'写入比例',primary:true,run:()=>{
      if (this.doc !== doc || doc.version !== version || doc.records.get(rec.id) !== rec) throw Error('记录已改变，请重新选择溶剂');
      const n = Number(hosts.value), chosen = choices.filter(c=>c.box.checked);
      if (!Number.isInteger(n) || n < 1 || n > 23 || !chosen.length || chosen.length > 3) throw Error('请选择一至三种溶剂并填写有效主体份数');
      if (frags.length - chosen.reduce((sum,c)=>sum+c.count,0) < n) throw Error('剩余组分不足以组成所填的主体份数');
      const gcd = (a,b) => b ? gcd(b,a%b) : a;
      const field = chosen.map(({key,count})=>{
        const d = gcd(count,n);
        return key+' '+count/d+(d===n?'':'/'+(n/d));
      }).join('; ');
      if (!parseSolvate(field)) throw Error('该比例超出可保存范围');
      const rest = rec.props.filter(([k])=>!isSolvateField(k));
      if (rest.length >= MAX_FIELDS) throw Error('该记录的字段数已到上限');
      mutate(()=>{rec.props=[...rest,[SOLVATE_FIELD,field]];});
    }}]);
  }

  dataPane(pane, rs, frags, mutate) {
    const app = this.app, doc = this.doc;
    const { recs, loose, mixed } = rs;
    const btnrow = (...btns) => h('div', { class: 'btnrow' }, ...btns.filter(Boolean));
    const button = (label, run, opts = {}) => {
      const b = h('button', { class: 'btn small' + (opts.primary ? ' primary' : ''), type: 'button', disabled: opts.disabled || null, title: opts.title || null }, label);
      b.addEventListener('click', run);
      // (a field being typed in keeps the focus until the click, which takes
      // it first, see buildInspector: the panel is not rebuilt under the
      // pointer between press and release)
      b.addEventListener('mousedown', (e) => e.preventDefault());
      return b;
    };
    const wrap = h('div', { class: 'datapane' });
    pane.append(wrap);
    // a new field row lives in the panel only until it has a name (left
    // unnamed it is dropped, no "FIELD" is made up for it)
    const fragKey = frags.flat().slice().sort((a, b) => a - b).join(',');
    const de = this._dataEdit && this._dataEdit.epoch === app.docEpoch ? this._dataEdit : null;
    const pending = de?.pending && de.key === fragKey ? de : null;
    const focusLater = (sel) => setTimeout(() => { const el = this.pProps?.querySelector(sel); el?.focus(); if (el?.select && el.tagName === 'INPUT') el.select(); }, 0);
    // the notice after a field was deleted; its Undo takes back that deletion
    // only (not an edit made after it), and brings back the selection and the
    // field list (undo clears the selection)
    const deletedToast = (k) => {
      const ed = this.ed, atomsSel = [...ed.sel.atoms], bondsSel = [...ed.sel.bonds], recId = this._dataEdit?.id ?? null;
      const u = app.undoAction();
      this.toast(`已删除字段 ${k}`, 'info', { label: '撤销', run: () => {
        const before = this.doc;
        u.run();
        if (this.doc === before) return; // (nothing undone: the notice says why)
        for (const id of atomsSel) if (this.doc.atoms.has(id)) ed.sel.atoms.add(id);
        for (const id of bondsSel) if (this.doc.bonds.has(id)) ed.sel.bonds.add(id);
        ed.selectionChanged();
        if (recId != null && this.doc.records.has(recId)) this._dataEdit = { epoch: app.docEpoch, id: recId };
        this.refreshProps();
      } }, 6000);
    };
    // One field: name (typed, or picked from the usual names), value, delete.
    // The panel can be rebuilt while a field has the focus (another field's
    // commit, a button): what is typed is taken first (_flush, see renderProps),
    // and the old row's events during the rebuild are ignored.
    const fieldRow = ({ i, name, value, tag, onName, onValue, onDelete, isNew, entry = null }) => {
      const kIn = h('input', { type: 'text', value: name, maxlength: 100, list: fieldNameList(), placeholder: '字段名', 'aria-label': '字段名', title: '字段名，可输入或选择', 'data-sig': isNew ? '字段名|新' : `字段名|${name}` });
      // (a name being cleared when the panel was rebuilt in the background:
      // still cleared, and still this field's until the user leaves it)
      const draft = this._nameDraft;
      if (entry && draft?.entry === entry && draft.doc === this.doc) kIn.value = draft.text;
      const dropDraft = () => { if (entry && this._nameDraft?.entry === entry) this._nameDraft = null; };
      const pick = h('button', { class: 'combo-arrow', type: 'button', tabindex: -1, title: '常用字段名（Alt+↓）', 'aria-label': '常用字段名', 'aria-haspopup': 'menu', html: icon('chevron') });
      const vIn = h('textarea', { rows: Math.min(5, Math.max(1, value.split('\n').length)), placeholder: '未填写', 'aria-label': name ? `字段 ${name} 的值` : '字段值', title: 'Enter 换行；Ctrl+Enter 完成' });
      vIn.value = value;
      const geometryHint = h('p', { class: 'note', id: `coord-hint-${i}`, hidden: true });
      const updateGeometryHint = () => {
        const show = kIn.value.trim().toUpperCase() === COORD_GEOMETRY_FIELD;
        geometryHint.hidden = !show;
        geometryHint.textContent = show ? COORD_GEOMETRY_TIP : '';
        if (show) vIn.setAttribute('aria-describedby', geometryHint.id);
        else vIn.removeAttribute('aria-describedby');
      };
      kIn.addEventListener('input', updateGeometryHint);
      updateGeometryHint();
      const clear = h('button', { class: 'clearbtn', type: 'button', tabindex: -1, title: '清空字段值（字段保留）', 'aria-label': '清空字段值', html: icon('close'), hidden: !value || null });
      const del = isNew ? null : h('button', { class: 'linkbtn', type: 'button', title: `删除字段 ${name}（可撤销）` }, '删除字段');
      fieldKeys(kIn, (e) => { if (e.key === 'Enter') { e.preventDefault(); vIn.focus(); } });
      fieldKeys(vIn, (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); }
      });
      let done = false;
      const live = () => !this._rebuilding && row.isConnected;
      const inPopup = (t) => !!t?.closest?.('#popups');
      // the name is taken when the focus leaves it: to the value (then the
      // value keeps the focus), or out of the row
      const commitName = (next) => {
        if (done || !live()) return;
        dropDraft();
        const nk = fieldKey(kIn.value);
        const toValue = next === vIn;
        if (!isNew && nk === name) return; // unchanged
        if (isNew && !nk && (toValue || vIn.value)) return; // (a value without a name yet: the row stays)
        done = true;
        // (renamed in place: the row stays and can be renamed again)
        const result = onName(nk, toValue ? 'value' : null);
        if (result === 'renamed') { done = false; name = nk; kIn.dataset.sig = `字段名|${nk}`; del?.setAttribute('title', `删除字段 ${nk}（可撤销）`); vIn.setAttribute('aria-label', `字段 ${nk} 的值`); }
        if (isNew && result?.props?.[i]) {
          // The old textarea can receive input between committing the key
          // and rebuilding the panel. Bind it to the new field immediately.
          const saved = result.props[i];
          vIn.setAttribute('aria-label', `字段 ${nk} 的值`);
          onValue = nv => {
            if (doc === this.doc && doc.records.get(result.id) === result && result.props.includes(saved) && saved[1] !== nv)
              mutate(() => { saved[1] = nv; }, true);
          };
          vIn._flush = () => onValue(fieldValue(vIn.value));
        }
      };
      // (the window losing the focus – another program brought to the front –
      // is not leaving the field: it gets the focus back with the window)
      kIn.addEventListener('focusout', (e) => { if (e.relatedTarget !== pick && !inPopup(e.relatedTarget) && document.hasFocus()) commitName(e.relatedTarget); });
      // (a change without the focus leaving, e.g. a suggestion taken: once the
      // focus has settled; after a focusout this finds the name taken already)
      // (Chromium also sends change when the window is left: not taken then)
      kIn.addEventListener('change', () => setTimeout(() => {
        const at = document.activeElement;
        if (inPopup(at) || !document.hasFocus()) return;
        commitName(at === kIn ? vIn : at); // (still in the name: on to the value, as after a pick)
      }, 0));
      // Alt+↓ (or ↓ in an empty name) opens the list of usual names
      kIn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && (e.altKey || !kIn.value)) { e.preventDefault(); pick.click(); } });
      // a new row left empty is dropped
      const leaveRow = (e) => {
        if (!isNew || done || !live() || row.contains(e.relatedTarget) || inPopup(e.relatedTarget) || !document.hasFocus()) return;
        if (!fieldKey(kIn.value) && !vIn.value) { done = true; onName('', null); }
      };
      vIn.addEventListener('input', () => { clear.hidden = !vIn.value; });
      vIn.addEventListener('change', () => { if (live()) onValue(fieldValue(vIn.value)); });
      clear.addEventListener('click', () => { vIn.value = ''; clear.hidden = true; onValue(''); });
      del?.addEventListener('click', () => { dropDraft(); onDelete(); });
      // taken before a rebuild: a changed name (a cleared one is not taken for
      // a deletion here: that needs the user to leave the field – it is kept as
      // typed for the rebuilt row instead), the value
      kIn._flush = () => {
        if (done) return;
        const nk = fieldKey(kIn.value);
        if (!isNew && !nk && entry) { this._nameDraft = { entry, text: kIn.value, doc: this.doc }; return; }
        dropDraft();
        if (isNew ? nk : nk && nk !== name) { done = true; if (onName(nk, null) === 'renamed') { done = false; name = nk; } } else if (isNew) onValue(fieldValue(vIn.value));
      };
      vIn._flush = () => { if (!done) onValue(fieldValue(vIn.value)); };
      pick.addEventListener('click', () => {
        this.closePopup();
        let picked = false;
        const items = FIELD_NAMES.map(([v, l]) => ({ label: v, key: l, title: v === COORD_GEOMETRY_FIELD ? COORD_GEOMETRY_TIP : l, iconHtml: v === kIn.value ? icon('check') : '', run: () => { picked = true; kIn.value = v; updateGeometryHint(); done = false; commitName(vIn); if (row.isConnected) vIn.focus(); } }));
        const el = this.renderMenu([{ head: '选择或输入字段名' }, ...items]);
        const r = kIn.getBoundingClientRect();
        // Long SDF keys and their hints need room to the left of the inspector.
        el.classList.add('field-names');
        el.style.right = '12px';
        el.style.minWidth = `${r.width + 32}px`;
        document.getElementById('popups').append(el);
        if (r.top > window.innerHeight - r.bottom) {
          el.style.bottom = `${window.innerHeight - r.top + 2}px`;
          el.style.maxHeight = `${r.top - 8}px`;
        } else {
          el.style.top = `${r.bottom + 2}px`;
          fitBelow(el);
        }
        // closed without a pick: Esc gives the focus back to the name; a click
        // elsewhere leaves the field, and the typed name is taken then
        this.popup = { kind: 'fieldnames', el, anchor: kIn, close: () => setTimeout(() => {
          const at = document.activeElement;
          if (picked || row.contains(at) || inPopup(at)) return;
          commitName(at);
        }, 0) };
        el.querySelector('.mi')?.focus();
      });
      const row = h('div', { class: 'ditem', 'data-i': String(i) },
        h('div', { class: 'dkeyrow' }, h('div', { class: 'combo' }, kIn, pick), tag, del),
        h('div', { class: 'dvalwrap' }, vIn, clear), geometryHint);
      row.addEventListener('focusout', leaveRow);
      for (const x of [pick, clear, del]) x?.addEventListener('mousedown', (e) => e.preventDefault()); // (see button above)
      return row;
    };
    const finish = () => {
      const a = document.activeElement;
      if (a && this.pProps?.contains(a)) a.blur(); // (commits what is being typed)
      if (this._dataEdit?.pending && this._dataEdit.value) this.toast('新字段没有填字段名，这一行没有保存', 'info');
      this._dataEdit = null;
      this.refreshProps();
    };
    if (recs.length === 1 && !loose) {
      const rec = doc.records.get(recs[0]);
      const n = doc.recordFragments(rec.id).length;
      const full = rec.props.length >= MAX_FIELDS;
      const extra = new Set(mixed.flatMap((m) => m.others)).size;
      const isStale = staleRecords(doc, [rec.id]).length > 0;
      // (a new row started before the structure had a record: this record's)
      if (pending && pending.id == null) pending.id = rec.id;
      const editing = de?.id === rec.id; // (record ids repeat across documents: de is this document's)
      const meta = [rec.props.length ? `${rec.props.length} 个字段` : '', n > 1 ? `${n} 个结构，SDF 按分子记录导出时合为一条` : '', extra ? `还连着另外 ${extra} 条记录` : ''].filter(Boolean).join(' · ');
      if (meta) wrap.append(h('p', { class: 'note' + (extra ? ' warntext' : '') }, meta));
      if (rec.props.length || (editing && pending)) {
        const list = h('div', { class: 'datalist' + (editing ? ' editing' : '') });
        rec.props.forEach(([k, val], i) => {
          const tag = isStale && trackedProp(rec.src, k, val) ? h('span', { class: 'tag-old', title: '结构已更改，请核对此字段' }, '已过期') : null;
          if (!editing) {
            list.append(h('div', { class: 'ditem' }, h('div', { class: 'dkey' }, k, tag), h('div', { class: 'dval' + (val ? '' : ' muted') }, val || '（空）')));
            return;
          }
          // a field renamed or given another value is the user's (identity
          // fields are tracked by name and value, see identity.js); a name
          // cleared deletes the field (one undo brings it back)
          // (the field is found by itself, not by its place: rows may have
          // been deleted or added since this one was drawn)
          const entry = rec.props[i];
          const at = () => (doc === this.doc ? rec.props.indexOf(entry) : -1);
          list.append(fieldRow({
            i, name: k, value: val, tag, entry,
            onName: (nk, then) => {
              const j = at(); if (j < 0) return;
              if (!nk) { mutate(() => { rec.props.splice(j, 1); }); deletedToast(entry[0]); return; }
              mutate(() => { entry[0] = nk; }, true);
              return 'renamed';
            },
            onValue: (nv) => { if (at() >= 0 && nv !== entry[1]) mutate(() => { entry[1] = nv; }, true); },
            onDelete: () => { const j = at(); if (j < 0) return; mutate(() => { rec.props.splice(j, 1); }); deletedToast(entry[0]); },
          }));
        });
        if (editing && pending) {
          const i = rec.props.length;
          list.append(fieldRow({
            i, name: '', value: pending.value || '', isNew: true,
            onName: (nk, then) => {
              if (this._dataEdit !== pending || doc !== this.doc) return; // (already taken, or another document)
              if (!nk) { this._dataEdit = { epoch: app.docEpoch, id: rec.id }; this.refreshProps(); return; }
              const v = this.pProps.querySelector(`.ditem[data-i="${i}"] textarea`)?.value ?? pending.value ?? '';
              this._dataEdit = { epoch: app.docEpoch, id: rec.id };
              mutate(() => { rec.props.push([nk, fieldValue(v)]); });
              if (then === 'value') focusLater(`.ditem[data-i="${rec.props.length - 1}"] textarea`);
              return rec;
            },
            onValue: (nv) => { pending.value = nv; },
          }));
        }
        wrap.append(list);
      } else wrap.append(h('p', { class: 'note' }, '可添加编号、来源或实验备注。'));
      const add = button('添加字段', () => {
        if (rec.props.length >= MAX_FIELDS) return;
        // (as it is now: the row being typed in was taken by the click – given
        // its name, or dropped empty; one with a value but no name stays and
        // gets the focus)
        const cur = this._dataEdit;
        if (!(cur?.pending && cur.epoch === app.docEpoch && cur.key === fragKey)) this._dataEdit = { epoch: app.docEpoch, id: rec.id, pending: true, key: fragKey, value: '' };
        this.refreshProps();
        // after the panel has been rebuilt: type the new field's name
        focusLater('.ditem:last-child .dkeyrow input');
      }, { disabled: full, title: full ? `每条记录最多 ${MAX_FIELDS} 个数据字段` : null });
      const edit = rec.props.length || pending ? button(editing ? '完成' : '编辑字段', () => { if (editing) finish(); else { this._dataEdit = { epoch: app.docEpoch, id: rec.id }; this.refreshProps(); } }, { primary: editing, title: editing ? '完成（Ctrl+Enter）' : null, keepFocus: editing }) : null;
      wrap.append(btnrow(edit, add, n > 1 && button('填写结晶溶剂…', () => this.editSolventRatio(doc,rec,mutate))));
      const more = [];
      if (n > 1) more.push(button('拆分记录', () => app.splitRecords(), { title: '每个结构各成一条记录（名称和字段各复制一份）' }));
      if (!doc.recordAtoms(rec.id).every((id) => this.ed.sel.atoms.has(id))) more.push(button('选择整条记录', () => app.selectRecord(rec.id)));
      more.push(button('清除名称与字段', () => app.clearRecords(), { title: '清除记录名称和全部字段，保留结构（可撤销）' }));
      wrap.append(btnrow(...more));
      if (full) wrap.append(h('p', { class: 'note' }, `已到上限：每条记录最多 ${MAX_FIELDS} 个字段`));
    } else if (!recs.length) {
      if (frags.length === 1 && pending) {
        // the first field of a structure without a record: the record is made
        // once the field has a name
        const list = h('div', { class: 'datalist editing' });
        list.append(fieldRow({
          i: 0, name: '', value: pending.value || '', isNew: true,
          onName: (nk, then) => {
            if (this._dataEdit !== pending || doc !== this.doc) return; // (already taken, or another document)
            if (!nk) { this._dataEdit = null; this.refreshProps(); return; }
            const v = this.pProps.querySelector('.ditem[data-i="0"] textarea')?.value ?? pending.value ?? '';
            const rec = app.addRecordFor(frags, '', [[nk, fieldValue(v)]]);
            this._dataEdit = rec ? { epoch: app.docEpoch, id: rec.id } : null;
            this.refreshProps();
            if (rec && then === 'value') focusLater('.ditem[data-i="0"] textarea');
            return rec;
          },
          onValue: (nv) => { pending.value = nv; },
        }));
        wrap.append(list, btnrow(button('完成', finish, { primary: true, title: '完成（Ctrl+Enter）', keepFocus: true })));
        return;
      }
      wrap.append(h('p', { class: 'note' }, frags.length > 1 ? `${frags.length} 个结构尚未归组。归组后，SDF 选“按分子记录”可导出为一条。` : '可添加编号、来源或实验备注。'));
      wrap.append(btnrow(button(frags.length > 1 ? `把 ${frags.length} 个结构归为一条记录` : '添加字段', () => {
        if (frags.length > 1) { app.mergeRecords(); return; }
        this._dataEdit = { epoch: app.docEpoch, id: null, pending: true, key: fragKey, value: '' };
        this.refreshProps();
        focusLater('.ditem:last-child .dkeyrow input');
      })));
    } else {
      wrap.append(h('p', { class: 'note' + (mixed.length ? ' warntext' : '') }, `选中了 ${recs.length} 条记录${loose ? `，另有 ${loose} 个结构不在记录里` : ''}。`));
      wrap.append(btnrow(button('合并为一条记录…', () => app.mergeRecords()), button('清除名称与字段', () => app.clearRecords(), { title: '去掉这些记录的名称和全部数据字段，结构保留（可撤销）' })));
    }
  }

  // journal style of the selection, or of the document when nothing is selected
  styleSection(section, docOnly) {
    const doc = this.doc;
    const selSt = docOnly ? null : this.selectionStyle();
    const st = selSt && !selSt.mixed ? selSt : doc.style;
    const p = matchPreset(st);
    const name = selSt?.mixed ? '多种样式' : p ? p.name : st.name || '自定义';
    // the document's style when nothing is selected; the selection's otherwise
    // (the top bar always shows the document's)
    const inner = section('style', docOnly ? '文档样式' : '选区样式', name);
    const pick = h('button', { class: 'btn small primary', type: 'button' }, '更换样式…');
    pick.addEventListener('click', () => this.toggleStylePopover(true, { scope: docOnly ? 'doc' : 'sel', anchor: pick }));
    if (selSt?.mixed) {
      // not one style: nothing of the document's is shown in its place
      inner.append(h('p', { class: 'note' }, '选中的结构用了不同的样式。“更换样式…”可把它们统一为一种。'), h('div', { class: 'btnrow' }, pick));
      return;
    }
    // a style belongs to whole structures: a few atoms change theirs
    if (!docOnly) {
      const ed = this.ed;
      const all = ed.selectedFragments().reduce((n, f) => n + f.length, 0);
      if (ed.selectedAtomIds().size && ed.selectedAtomIds().size < all) inner.append(h('p', { class: 'note' }, '样式按整个结构设置：更换后，选中原子所在的整个结构都会改变。'));
    }
    const cols = st.columns || p?.columns;
    if (p?.desc) inner.append(h('p', { class: 'note' }, p.desc));
    inner.append(h('div', { class: 'sc-sum' }, `键长 ${trimNum(st.bondLength, 3)} pt · 线宽 ${trimNum(st.lineWidth, 3)} pt · 标签 ${trimNum(st.labelSize, 1)} pt${cols ? ` · 单栏 ${trimNum(cols[0], 2)} cm` : ''}`));
    const rows = [
      ['键长', `${trimNum(st.bondLength, 3)} pt（${trimNum(ptToCm(st.bondLength), 3)} cm）`],
      ['线宽', `${trimNum(st.lineWidth, 3)} pt`],
      ['楔形宽度', `${trimNum(st.boldWidth, 3)} pt`],
      ['标签留白', `${trimNum(st.marginWidth, 3)} pt`],
      ['虚键间距', `${trimNum(st.hashSpacing, 3)} pt`],
      ['双键间距', `${trimNum(st.bondSpacing, 1)}% 键长`],
      ['原子标签', `${st.labelFont} ${trimNum(st.labelSize, 1)} pt`],
      ['说明文字', `${st.captionFont} ${trimNum(st.captionSize, 1)} pt`],
    ];
    if (cols) rows.push(['栏宽', `单栏 ${cols[0]} cm　双栏 ${cols[1]} cm`]);
    const det = h('details', { class: 'more', open: this.app.settings.styleMore ? true : null }, h('summary', {}, '全部参数与出处'),
      h('div', { class: 'paramgrid' }, ...rows.flatMap(([k, v]) => [h('span', {}, k), h('span', {}, v)])),
      p?.source ? h('p', { class: 'note' }, `参数来源：${p.source}`) : null);
    det.addEventListener('toggle', () => {
      if (det.open === !!this.app.settings.styleMore) return;
      this.app.settings.styleMore = det.open;
      this.app.saveSettings();
    });
    inner.append(det);
    const edit = h('button', { class: 'btn small', type: 'button' }, '编辑参数…');
    edit.addEventListener('click', () => this.showStyleEditor(docOnly ? null : st, { toSel: !docOnly }));
    inner.append(h('div', { class: 'btnrow' }, pick, edit));
  }

  // 更多化学信息: masses, elemental analysis, pieces; identifiers from RDKit
  async fillChem(inner) {
    const doc = this.doc;
    // filled once per state of the drawing (the panel and the debounced
    // refresh both ask after an edit)
    const fillKey = `${doc.version}|${inner.dataset.ids || '*'}`;
    if (inner._filling === fillKey || inner.dataset.filled === fillKey) return;
    inner._filling = fillKey;
    const ids = inner.dataset.ids ? inner.dataset.ids.split(',').map(Number).filter((id) => doc.atoms.has(id)) : null;
    const sum = summarize(doc, ids && ids.length ? ids : null);
    if (!sum) { inner.innerHTML = ''; inner._filling = null; return; }
    const m = sum.masses;
    const nf = sum.frags.length;
    const T = sum.total;
    const known = !T.unknown.length;
    const copyBtn = (text, title) => `<button class="iconbtn" type="button" data-copy="${escapeHtml(text)}" title="${escapeHtml(title)}">${icon('copy')}</button>`;
    // folding groups (HRMS, elemental analysis, estimates): open or closed as
    // the user last left them
    const open = this.app.settings.chemOpen || {};
    const fold = (key, title, tip, body) => `<details class="cg" data-cg="${key}"${(open[key] ?? key !== 'props') ? ' open' : ''}><summary${tip ? ` title="${escapeHtml(tip)}"` : ''}><span class="sec-chev">${icon('chevron')}</span>${title}</summary>${body}</details>`;
    const parts = [];
    // composition: what a characterisation section reports
    parts.push(`<h4 class="cg-head"${nf > 1 ? ' title="按全部结构合计：用于盐、溶剂合物等写在一起的组成"' : ''}>${nf > 1 ? `组成（${nf} 个结构合计）` : '组成'}</h4><dl class="kv composition">`);
    if (known) parts.push(`<dt>分子式</dt><dd><div class="copyline"><span class="val">${formulaHtml(T)}</span>${copyBtn(formulaText(T), '复制分子式')}</div></dd>`);
    if (!inner.dataset.noMw) parts.push(`<dt title="${RELATIVE_MASS_TIP}">相对分子质量</dt><dd>${MR} ${fmt(m.mw, 2)}</dd>`);
    parts.push(`<dt title="${EXACT_MASS_TIP}">精确质量</dt><dd title="${EXACT_MASS_TIP}">${Number.isFinite(m.exact) ? fmt(m.exact, 4) + ' Da' : '—'}</dd>`);
    const dbe = nf === 1 && !T.charge ? unsaturation(T) : null; // (per molecule: a sum over pieces would be wrong)
    if (dbe != null) parts.push(`<dt title="按分子式计算的不饱和度（高价 P、S 和自由基不等于环数 + π 键数）">不饱和度</dt><dd>${Number.isInteger(dbe) ? dbe : fmt(dbe, 1)}</dd>`);
    parts.push('</dl>');
    const isotopeList = (tags) => [...new Set(tags)].map(x => escapeHtml(x).replace(/^(\d+)/, '<sup>$1</sup>')).join('、');
    if (T.isoMissing?.length) {
      parts.push(`<p class="note warntext">未收录 ${isotopeList(T.isoMissing)} 的同位素质量。无法计算相对分子质量、精确质量、HRMS 和元素分析。</p>`);
    } else if (known && T.isoMass.length) {
      parts.push(`<p class="note">质量计算已计入 ${isotopeList(T.isoMass.map(({ iso, el }) => iso + el))} 标记。</p>`);
    }
    if (nf > 1) {
      // the pieces one by one (the first 60 of a large drawing)
      const shown = sum.comps.slice(0, 60);
      parts.push(`<h4 class="cg-head" title="${RELATIVE_MASS_TIP}">各结构的相对分子质量</h4><ul class="fraglist">` + shown.map((c, i) => {
        const mm = summarize(doc, sum.frags[i]).masses;
        return `<li><span>${formulaHtml(c)}</span><span>${MR} ${fmt(mm.mw, 2)}</span></li>`;
      }).join('') + (nf > shown.length ? `<li class="muted"><span>另有 ${nf - shown.length} 个结构</span><span></span></li>` : '') + '</ul>');
    }
    // identifiers (filled once RDKit has them), then the folding groups
    parts.push('<div class="id-block"></div>');
    // HRMS: the usual ESI ions of one structure (a mixture has none)
    const ions = nf === 1 && known ? hrmsIons(T) : [];
    if (ions.length) {
      // [M + NH4]+ shown as [M + NH₄]⁺; the copied text stays plain, as typed in SI
      const ionHtml = (l) => escapeHtml(l).replace(/([A-Z][a-z]?)(\d+)/g, '$1<sub>$2</sub>').replace(/\](\d*[+−])$/, ']<sup>$1</sup>');
      const rows = ions.map((ion) => `<dt>${ionHtml(ion.label)}</dt><dd><div class="copyline"><span class="val">${fmt(ion.mz, 4)}</span>${copyBtn(hrmsText(ion), `复制报告模板（ESI，实测值待填）：${hrmsText(ion)}`)}</div></dd>`).join('');
      parts.push(fold('hrms', 'HRMS（计算 m/z）', '常见 ESI 离子的单一同位素 m/z（已计入电子质量）；实际能看到哪些离子由实验决定', `<dl class="kv ions">${rows}</dl>`));
    }
    if (sum.ea.length) {
      const eaLine = known ? eaText(T, sum.ea) : '';
      const body = `<dl class="kv"><dt>${nf > 1 ? '合计' : '计算值'}</dt><dd><div class="copyline"><span class="val ea">${sum.ea.map((e) => `<span>${e.el} ${fmt(e.pct, 2)}%</span>`).join('')}</span>${eaLine ? copyBtn(eaLine, `复制报告模板（实测值待填）：${eaLine}`) : ''}</div></dd></dl>` +
        (nf > 1 ? '<p class="note">按画出的每个结构各一份合计。</p>' : '');
      parts.push(fold('ea', '元素分析（计算）', '', body));
    }
    parts.push('<div class="props-block"></div>');
    inner.innerHTML = parts.join('');
    const copyNow = async (b) => {
      try { await backend.copyText(b.dataset.copy,{systemOnly:true}); this.toast('已复制', 'ok'); return true; }
      catch (err) { this.toast('复制失败：'+(err.message||err),'err'); return false; }
    };
    inner.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copyNow(b)));
    const remember = (d) => d.addEventListener('toggle', () => {
      const S = this.app.settings, k = d.dataset.cg;
      if ((S.chemOpen?.[k] ?? k !== 'props') === d.open) return; // (also fired for a group drawn open)
      S.chemOpen = { ...(S.chemOpen || {}), [k]: d.open };
      this.app.saveSettings();
    });
    inner.querySelectorAll('details.cg').forEach(remember);
    const seq = (this.infoSeq = (this.infoSeq || 0) + 1);
    await new Promise((r) => setTimeout(r, 0));
    if (seq !== this.infoSeq || !inner.isConnected) { inner._filling = null; return; }
    const idb = inner.querySelector('.id-block');
    if (!RDK.rdkitReady()) { idb.innerHTML = '<p class="note">正在加载化学引擎…</p>'; inner._filling = null; return; }
    if (nf > 60) {
      // many structures: identifiers one structure at a time
      idb.innerHTML = `<p class="note">共 ${nf} 个结构：选中其中一个查看 SMILES 和 InChI</p>`;
      inner._filling = null; inner.dataset.filled = fillKey;
      return;
    }
    const smiles = [];
    let key = null, inchi = null, desc = null;
    const idWarnings = new Set();
    for (const f of sum.frags) {
      const id = identifiers(doc, f, { lite: nf > 1 });
      if (id?.reason || id?.inchiReason) idWarnings.add(id.reason || id.inchiReason);
      if (id?.smiles) smiles.push(id.smiles);
      if (nf === 1 && id) { key = id.key; inchi = id.inchi; desc = id.desc; }
    }
    inner._filling = null;
    if (seq !== this.infoSeq || !inner.isConnected) return;
    inner.dataset.filled = fillKey;
    // (a long InChI is one line until clicked)
    const line = (label, val, one = false) => (val ? `<dt>${label}</dt><dd><div class="copyline"><span class="val${one ? ' oneline' : ''}"${one ? ' title="单击展开或收起"' : ''}>${escapeHtml(val)}</span><button class="iconbtn" type="button" data-copy="${escapeHtml(val)}" title="复制 ${label}">${icon('copy')}</button></div></dd>` : '');
    let s = '<h4 class="cg-head">标识符</h4><dl class="kv">';
    if (smiles.length === nf) s += line('SMILES', smiles.join('.'));
    s += line('InChIKey', key);
    s += line('InChI', inchi, true);
    s += '</dl>';
    for (const reason of idWarnings) s += `<p class="note">${escapeHtml(reason)}</p>`;
    if (smiles.length !== nf) s += '<p class="note">无法生成保留全部结构及其立体信息的 SMILES。</p>';
    if (nf > 1) s += '<p class="note">InChI 和性质估算：选中其中一个结构查看</p>';
    // stereo groups an import could not keep: these identifiers take the
    // wedges as absolute configuration
    const aset = new Set(sum.frags.flat());
    const sg = openStereoGroupChecks(doc, { atoms: aset, bonds: new Set(doc.bondsWithin(aset).map((b) => b.id)) });
    if (sg) s += '<p class="note">导入时的相对 / 不确定构型（AND / OR）没有保留：以上 SMILES、InChI 按绝对构型给出。</p>';
    idb.innerHTML = s;
    idb.querySelectorAll('.val.oneline').forEach((v) => v.addEventListener('click', () => { if (!window.getSelection()?.toString()) v.classList.toggle('oneline'); }));
    idb.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
      if (await copyNow(b) && sg) this.toast(stereoGroupNote(sg), 'info', null, 10000);
    }));
    if (desc) {
      const pb = inner.querySelector('.props-block');
      pb.innerHTML = fold('props', '性质估算（RDKit）', '由 RDKit 按结构估算，不是实验值', '<dl class="kv">' +
        `<dt>cLogP</dt><dd>${fmt(desc.CrippenClogP, 2)}</dd>` +
        `<dt>TPSA</dt><dd>${fmt(desc.tpsa, 1)} Å²</dd>` +
        `<dt>氢键</dt><dd>供体 ${desc.NumHBD}　受体 ${desc.NumHBA}</dd>` +
        `<dt>可旋转键</dt><dd>${desc.NumRotatableBonds}</dd></dl>`);
      pb.querySelectorAll('details.cg').forEach(remember);
    }
  }

  // after edits and selection changes (debounced): the RDKit check that stays in
  // view, and the identifiers of an open 更多化学信息
  async refreshInfo() {
    if (this.app.settings.inspectorHidden || this.app._naming) return;
    const body = this.pProps?.querySelector('.body');
    if (!body) return;
    const more = body.querySelector('.chem-more');
    if (more && more.isConnected) this.fillChem(more);
    const slot = body.querySelector('.chk-rdkit');
    if (!slot || !RDK.rdkitReady()) return;
    const ed = this.ed, doc = this.doc, version = doc.version;
    const ids = ed.hasSelection() ? [...ed.selectedAtomIds()] : null;
    const frags = doc.fragments(ids);
    if (frags.length > 60) return; // a big drawing: checked per structure when selected
    const seq = (this.rdSeq = (this.rdSeq || 0) + 1);
    await new Promise((r) => setTimeout(r, 0));
    if (this.app._naming || this.doc !== doc || doc.version !== version || seq !== this.rdSeq || !slot.isConnected) return;
    let rejected = false, large = false;
    for (const f of frags) {
      const id = identifiers(doc, f, { lite: true });
      if (id?.rdkit && !id.rdkitOk && !id.declared && !id.squarePlanar && !id.reason) { rejected = true; large = !!id.large; break; }
    }
    if (this.app._naming || this.doc !== doc || doc.version !== version || seq !== this.rdSeq || !slot.isConnected) return;
    this._rdLast = { key: slot.dataset.key, rejected, large };
    if (rejected !== !!slot.firstChild || (rejected && slot.dataset.large !== String(large))) {
      slot.dataset.large = String(large);
      slot.replaceChildren(...(rejected ? [this.rdkitWarn(large)] : []));
    }
  }

  rdkitWarn(large = false) {
    return h('div', { class: 'warnline' }, svgIcon('warn'), h('span', {}, large
      ? `结构过大（链或环系超过 ${RDK.RDKIT_DEPTH_LIMIT} 个原子），无法生成 InChI、立体标记或规范 SMILES`
      : 'RDKit 无法解析（价态或电荷可能有误），InChI 不可用'));
  }

  setChecksDone(ids, done) {
    const doc = this.doc;
    const list = ids.map((id) => doc.checks.get(id)).filter((c) => c && c.done !== done);
    if (!list.length) return;
    this.app.history.begin();
    for (const c of list) c.done = done;
    doc.touch();
    this.app.history.commit();
    this.ed.requestRender();
    this.toast(done ? (list.length > 1 ? `已把 ${list.length} 处导入检查标记为已核对` : '已标记为已核对') : '已改回待核对', 'ok');
  }

  // 结构 → 导入检查: what imports could only guess or had to leave out, per
  // structure. Kept with the document; each can be marked checked.
  showImportChecks(focusIds = null) {
    const app = this.app, ed = this.ed;
    let showAll = false;
    const listEl = h('div', { class: 'ick-list', role: 'list' });
    const tabOpen = h('button', { type: 'button', class: 'on' });
    const tabAll = h('button', { type: 'button' });
    const tabs = h('div', { class: 'seg ick-tabs', role: 'tablist' }, tabOpen, tabAll);
    tabOpen.addEventListener('click', () => { showAll = false; render(); });
    tabAll.addEventListener('click', () => { showAll = true; render(); });
    const body = h('div', { class: 'ickdlg' },
      h('p', { class: 'hint' }, '请核对导入时推断或丢失的信息。标为“已核对”不会修改结构。'),
      tabs, listEl);
    const thumbOf = (doc, atoms) => {
      const set = new Set(atoms);
      const bonds = new Set(doc.bondsWithin(set).map((b) => b.id));
      const sc = buildScene(doc, { only: { atoms: set, bonds, texts: new Set(), arrows: new Set() }, mono: true });
      return sc.bbox ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgDocument(sc.items, sc.bbox, { margin: 3 })) : '';
    };
    const titleOf = (doc, atoms) => {
      const rec = doc.fragmentRecord(atoms);
      if (rec != null && doc.records.get(rec)?.name) return doc.records.get(rec).name;
      try { return formulaText(summarize(doc, atoms).total) || '结构'; } catch { return '结构'; }
    };
    const render = () => {
      const doc = this.doc;
      const all = doc.usedChecks();
      const open = all.filter((c) => !c.done);
      tabOpen.textContent = `待核对（${open.length}）`;
      tabAll.textContent = `全部（${all.length}）`;
      tabOpen.classList.toggle('on', !showAll);
      tabAll.classList.toggle('on', showAll);
      const items = (showAll ? all : open).slice().sort((a, b) => (focusIds?.includes(b.id) ? 1 : 0) - (focusIds?.includes(a.id) ? 1 : 0));
      listEl.replaceChildren();
      if (!items.length) {
        listEl.append(h('p', { class: 'ick-empty' }, '暂无待核对的导入信息。'));
        return;
      }
      const thumbs = [];
      for (const c of items.slice(0, 200)) {
        const atoms = doc.checkAtoms(c.id);
        const img = h('img', { alt: '', draggable: 'false' });
        thumbs.push([img, atoms]);
        const ul = h('ul', { class: 'ick-items' });
        for (const it of c.items) ul.append(h('li', {}, checkText(it, c.focus.length)));
        const where = [c.src ? `来自 ${c.src}` : '', c.t ? `读入于 ${recoveryTime(c.t)}` : ''].filter(Boolean).join('，');
        const show = h('button', { class: 'btn small', type: 'button' }, '在画布上查看');
        show.addEventListener('click', () => {
          this.closeModal();
          const ids = this.doc.checkAtoms(c.id);
          if (!ids.length) return;
          if (ed.tool.kind !== 'select') ed.setTool(this.app.selectTool());
          ed.clearSelection(false);
          ids.forEach((id) => ed.sel.atoms.add(id));
          for (const b of this.doc.bondsWithin(new Set(ids))) ed.sel.bonds.add(b.id);
          ed.selectionChanged();
          ed.revealBox(this.doc.atomBox(ids), 60);
        });
        const toggle = h('button', { class: 'btn small' + (c.done ? '' : ' primary'), type: 'button' }, c.done ? '改回待核对' : '标记为已核对');
        toggle.addEventListener('click', () => { this.setChecksDone([c.id], !c.done); render(); });
        listEl.append(h('div', { class: 'ick-row' + (c.done ? ' done' : '') + (focusIds?.includes(c.id) ? ' focus' : ''), role: 'listitem' },
          h('div', { class: 'ick-thumb' }, img),
          h('div', { class: 'ick-info' },
            h('div', { class: 'ick-name' }, titleOf(doc, atoms), c.done ? h('span', { class: 'ick-done' }, '已核对') : null),
            where ? h('div', { class: 'ick-src' }, where) : null,
            ul),
          h('div', { class: 'ick-act' }, show, toggle)));
      }
      if (items.length > 200) listEl.append(h('p', { class: 'ick-empty' }, `只列出前 200 个，共 ${items.length} 个。`));
      // pictures after the list is up, a few at a time
      const run = ++drawSeq;
      (async () => {
        for (let i = 0; i < thumbs.length; i++) {
          if (run !== drawSeq || !this.modal) return;
          const [img, atoms] = thumbs[i];
          const src = thumbOf(doc, atoms);
          if (src) img.src = src;
          if (i % 8 === 7) await new Promise((r) => setTimeout(r, 0));
        }
      })();
    };
    let drawSeq = 0;
    this.openModal('导入检查', body, [
      { label: '全部标记为已核对', run: () => { this.setChecksDone(this.doc.usedChecks().filter((c) => !c.done).map((c) => c.id), true); render(); return false; } },
      { label: '关闭', primary: true },
    ], { wide: true });
    render(); // after the dialog is up: thumbnails are drawn while it is open
  }

  // ---------------------------------------------------------------- style popover (signature control)
  // Use the actual drawing renderer, with one shared scale for both previews.
  // Bounds include labels and wedges; even large custom styles are not clipped.
  stylePreviewScene(style) {
    const d = new Doc();
    d.style = makeStyle(style);
    const bl = d.style.bondLength;
    const ids = SAMPLE.atoms.map(([el, x, y]) => d.addAtom(x * bl, y * bl, { el }).id);
    for (const [a, b, o, st] of SAMPLE.bonds) d.addBond(ids[a], ids[b], { order: o, stereo: st });
    return buildScene(d);
  }

  previewSvg(sc, k, w = 240, hgt = 190) {
    const vw = w / k, vh = hgt / k;
    const cx = (sc.bbox.x1 + sc.bbox.x2) / 2, cy = (sc.bbox.y1 + sc.bbox.y2) / 2;
    const r = (x) => Math.round(x * 100) / 100;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hgt}" viewBox="${r(cx - vw / 2)} ${r(cy - vh / 2)} ${r(vw)} ${r(vh)}" aria-hidden="true"><g>${itemsToSvg(sc.items)}</g></svg>`;
  }

  // opts.scope: 'sel' when opened for the selected structures — the main
  // button and a double-click then apply to them only; otherwise to the
  // whole document. Both buttons stay, the scope of each is in its name.
  toggleStylePopover(forceOpen = false, opts = {}) {
    const btn = document.getElementById('styleSwitch');
    if (this.popup?.kind === 'style' && !forceOpen) { this.closePopup(); return; }
    this.closePopup();
    const doc = this.doc;
    const hasSel = this.ed.hasSelection();
    const toSel = hasSel && opts.scope === 'sel';
    // 当前: the selection's style when opened for it (none when it has several)
    const selSt = toSel ? this.selectionStyle() : null;
    const cur = toSel ? (selSt && !selSt.mixed ? matchPreset(selSt) : null) : matchPreset(doc.style);
    let picked = cur ? cur.id : null;
    const el = h('div', { class: 'popover stylepop', role: 'dialog', 'aria-label': '期刊样式模板' });
    el.append(h('div', { class: 'sp-head' }, h('h3', {}, '期刊样式模板'),
      h('p', {}, '先选样式查看对比，应用后生效。')));
    const apply = (p) => { this.closePopup(); if (toSel) this.app.applyStyleToSelection(p); else this.app.applyStyleToDoc(p); };
    const list = h('div', { class: 'sp-list' });
    list.setAttribute('aria-label', '可用样式');
    const items = allStyles();
    const rows = [];
    const reference = toSel ? (selSt && !selSt.mixed ? selSt : null) : doc.style;
    const referenceScene = reference ? this.stylePreviewScene(reference) : null;
    const compare = h('div', { class: 'sp-compare', 'aria-label': '样式对比' });
    const renderComparison = () => {
      const p = items.find((s) => s.id === picked);
      if (!p) { compare.replaceChildren(h('p', { class: 'hint' }, '选择左侧样式，查看效果和参数。')); return; }
      const chosen = this.stylePreviewScene(p);
      const bounds = [referenceScene, chosen].filter(Boolean).map((s) => s.bbox);
      const scale = Math.min(2, 216 / Math.max(...bounds.map((b) => b.x2 - b.x1), 1), 166 / Math.max(...bounds.map((b) => b.y2 - b.y1), 1));
      const referenceName = reference ? (matchPreset(reference)?.name || '自定义') : '多种样式';
      const preview = (scene, label, cls = '') => h('figure', { class: 'sp-preview ' + cls },
        h('figcaption', {}, label), h('div', { class: 'sp-prev', html: scene ? this.previewSvg(scene, scale) : '<span class="hint">选区包含多种样式</span>' }));
      const keys = [
        ['键长', 'bondLength', (v) => `${trimNum(v, 3)} pt`],
        ['线宽', 'lineWidth', (v) => `${trimNum(v, 3)} pt`],
        ['原子字号', 'labelSize', (v) => `${trimNum(v, 1)} pt`],
        ['字体', 'labelFont', (v) => v],
        ['单栏宽', 'columns', (v) => v ? `${trimNum(v[0], 2)} cm` : '未指定'],
      ];
      const metrics = keys.map(([label, key, format]) => {
        const changed = reference && JSON.stringify(reference[key]) !== JSON.stringify(p[key]);
        return `<tr><th scope="row">${label}</th><td>${reference ? escapeHtml(format(reference[key])) : '—'}</td><td${changed ? ' class="changed"' : ''}>${escapeHtml(format(p[key]))}</td></tr>`;
      }).join('');
      const note = reference && STYLE_KEYS.every((key) => reference[key] === p[key])
        ? '绘图参数相同。' : `应用后，${toSel ? '选中结构' : '已有结构'}按新键长缩放。`;
      compare.replaceChildren(
        h('div', { class: 'sp-compare-head' }, h('strong', {}, p.name), h('span', { class: 'sp-scale' }, '同一结构 · 同一比例')),
        h('div', { class: 'sp-previews' }, preview(referenceScene, `当前 · ${referenceName}`), preview(chosen, '待应用 · ' + p.name, 'chosen')),
        h('table', { class: 'sp-metrics', html: '<thead><tr><th>参数</th><th>当前</th><th>待应用</th></tr></thead><tbody>' + metrics + '</tbody>' }),
        h('p', { class: 'sp-note' }, note),
        h('details', { class: 'sp-details' }, h('summary', {}, '样式说明'), h('p', {}, p.desc || '自定义绘图样式。'), p.source ? h('p', {}, p.source) : null));
    };
    for (const p of items) {
      const row = h('button', { class: 'sp-item' + (p.id === picked ? ' sel' : ''), type: 'button', 'aria-pressed': String(p.id === picked) });
      row.innerHTML = `<span class="sp-name">${escapeHtml(p.name)}${cur && cur.id === p.id ? '<span class="sp-cur">当前</span>' : ''}</span><span class="sp-nums"><span>${trimNum(p.labelSize, 1)} pt 字号</span> · <span>${trimNum(p.lineWidth, 3)} pt 线宽</span></span>`;
      row.addEventListener('click', () => { picked = p.id; rows.forEach((r) => { r.classList.toggle('sel', r === row); r.setAttribute('aria-pressed', String(r === row)); }); renderComparison(); upd(); });
      row.addEventListener('keydown', (e) => {
        if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation();
        const i = rows.indexOf(row), next = e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : clamp(i + (e.key === 'ArrowUp' ? -1 : 1), 0, rows.length - 1);
        rows[next].focus(); rows[next].click();
      });
      row.addEventListener('dblclick', () => apply(p));
      rows.push(row);
      list.append(row);
    }
    renderComparison();
    el.append(h('div', { class: 'sp-body' }, list, compare));
    const bDoc = h('button', { class: 'btn' + (toSel ? '' : ' primary'), type: 'button' }, '应用到整个文档');
    const bSel = h('button', { class: 'btn' + (toSel ? ' primary' : ''), type: 'button', disabled: !hasSel || null, title: hasSel ? '' : '先在画布上选中结构' }, '仅应用到选中结构');
    const bEdit = h('button', { class: 'btn', type: 'button' }, '编辑参数…');
    const upd = () => { bDoc.disabled = !picked; bSel.disabled = !picked || !hasSel; };
    upd();
    bDoc.addEventListener('click', () => { const p = presetById(picked); if (p) { this.closePopup(); this.app.applyStyleToDoc(p); } });
    bSel.addEventListener('click', () => { const p = presetById(picked); if (p) { this.closePopup(); this.app.applyStyleToSelection(p); } });
    bEdit.addEventListener('click', () => { this.closePopup(); this.showStyleEditor(presetById(picked) || doc.style); });
    el.append(h('div', { class: 'sp-foot' }, ...(toSel ? [bSel, bDoc] : [bDoc, bSel]), h('span', { class: 'grow' }), bEdit));
    document.getElementById('popups').append(el);
    // under the button it was opened from (the panel's, or the top bar's)
    const anchor = opts.anchor && opts.anchor.isConnected ? opts.anchor : btn;
    const r = anchor.getBoundingClientRect();
    const w = el.getBoundingClientRect().width;
    el.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w))}px`;
    el.style.top = `${r.bottom + 6}px`;
    const ph = el.getBoundingClientRect().height;
    if (r.bottom + 6 + ph > window.innerHeight - 8) el.style.top = `${Math.max(8, Math.min(r.top - ph - 6, window.innerHeight - ph - 8))}px`;
    anchor.classList.add('open');
    this.popup = { kind: 'style', el, anchor, close: () => anchor.classList.remove('open') };
    // The opening click leaves focus on the toolbar. Move it into the picker
    // before the next key can reach the drawing (including Delete / arrows).
    (rows.find((row) => row.classList.contains('sel')) || rows[0] || bEdit).focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- templates popover
  tplThumb(tpl) {
    if (tpl._thumb) return tpl._thumb;
    try { tpl._thumb = this.renderTplThumb(tpl); }
    catch { return ''; } // Keep the other templates usable if one preview cannot be drawn.
    return tpl._thumb;
  }

  renderTplThumb(tpl) {
    const d = new Doc();
    const bl = 14.4;
    const ids = tpl.atoms.map((a) => {
      const at = d.addAtom(a.x * bl, a.y * bl, { el: a.el, charge: a.charge || 0, iso: a.iso || 0, rad: a.rad || 0 });
      if (a.label) at.label = a.label;
      if (a.hc != null) at.hc = a.hc;
      if (a.cshow) at.cshow = true;
      return at.id;
    });
    for (const b of tpl.bonds) { const bd = d.addBond(ids[b.a], ids[b.b], { order: b.order, stereo: b.stereo || '' }); if (bd && b.dbl) bd.dbl = b.dbl; }
    const sc = buildScene(d);
    const bounds = sc.bbox || d.atomBox();
    if (!bounds) return '';
    return svgDocument(sc.items, bounds, { margin: 1.5 }).replace(/<\?xml[^>]*>\s*/, '').replace(/width="[^"]*" height="[^"]*"/, 'width="88" height="62" preserveAspectRatio="xMidYMid meet"');
  }

  // every template with a stable key: built-in ("b:" + name) and saved ("u:" + id)
  allTemplates() {
    const out = [];
    for (const g of TEMPLATE_GROUPS) for (const t of g.items) out.push({ key: 'b:' + t.name, tpl: t, group: g.name });
    const thumbs = this.userThumbs || (this.userThumbs = new Map());
    for (const t of loadUserTemplates()) {
      if (thumbs.has(t.id)) t._thumb = thumbs.get(t.id); else thumbs.set(t.id, this.tplThumb(t));
      out.push({ key: 'u:' + t.id, tpl: t, group: '我的模板', user: true });
    }
    return out;
  }

  // search: Chinese name, English name, abbreviation (NDI, THF, Trp…)
  searchTemplates(all, q) {
    const s = q.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!s) return [];
    const scored = [];
    for (const e of all) {
      const name = e.tpl.name.toLowerCase();
      const kws = (e.tpl.kw || []).map((k) => k.toLowerCase());
      let r = 0;
      if (name === s || kws.includes(s)) r = 5;
      else if (name.startsWith(s) || kws.some((k) => k.startsWith(s))) r = 4;
      else if (kws.some((k) => k.split(/[\s,()[\]-]+/).some((w) => w && w.startsWith(s)))) r = 3;
      else if (name.includes(s)) r = 2;
      else if (kws.some((k) => k.includes(s)) || (s.length >= 3 && (e.tpl.smiles || '').toLowerCase() === s)) r = 1;
      if (r) scored.push([r, e]);
    }
    return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  }

  pickTemplate(e) {
    const t = e.tpl;
    this.ed.setTool({ kind: 'tpl', tpl: t, name: t.name });
    this.lastTpl = t;
    const S = this.app.settings;
    S.tplRecent = [e.key, ...(S.tplRecent || []).filter((k) => k !== e.key)].slice(0, 12);
    this.app.saveSettings();
    this.closePopup();
    this.syncTool();
    this.updateHint();
  }

  toggleTemplates(anchor) {
    if (this.popup?.kind === 'tpl') { this.closePopup(); return; }
    this.closePopup();
    const S = this.app.settings;
    const el = h('div', { class: 'popover tplpop', role: 'dialog', 'aria-label': '结构模板库' });
    const search = h('input', { type: 'search', class: 'tp-search', placeholder: '搜索：中文名、英文名或缩写，如 吲哚、indole、NDI', spellcheck: 'false', 'aria-label': '搜索模板' });
    const head = h('div', { class: 'tp-head' }, h('span', { class: 'tp-sicon', html: icon('search') }), search);
    const tabs = h('div', { class: 'tp-tabs', role: 'tablist', 'aria-label': '模板类别' });
    const grid = h('div', { class: 'tp-grid' });
    const saveBtn = h('button', { class: 'btn small', type: 'button', disabled: !this.ed.selectedAtomIds().size || null }, '存为模板…');
    saveBtn.title = saveBtn.disabled ? '先在画布上选中要保存的结构' : '';
    saveBtn.addEventListener('click', () => { this.closePopup(); this.showSaveTemplate(); });
    const foot = h('div', { class: 'tp-foot' }, h('span', { class: 'tp-hint' }, '☆ 收藏常用模板'), saveBtn);
    let all = this.allTemplates();
    const byKey = new Map(all.map((e) => [e.key, e]));
    const tabDefs = [
      { id: 'recent', name: '最近', list: () => (S.tplRecent || []).map((k) => byKey.get(k)).filter(Boolean), empty: '暂无使用记录。' },
      { id: 'fav', name: '收藏', list: () => (S.tplFav || []).map((k) => byKey.get(k)).filter(Boolean), empty: '暂无收藏。单击模板右上角的 ☆ 即可收藏。' },
      ...TEMPLATE_GROUPS.map((g) => ({ id: g.id, name: g.name, list: () => all.filter((e) => e.group === g.name && !e.user) })),
      { id: 'mine', name: '我的模板', list: () => all.filter((e) => e.user), empty: '暂无自定义模板。选中结构后单击“存为模板…”' },
    ];
    const cell = (e) => {
      const t = e.tpl;
      const cur = this.ed.tool.kind === 'tpl' ? this.ed.tool.tpl : null;
      const on = !!cur && (cur === t || (!!t.id && cur.id === t.id));
      const fav = (S.tplFav || []).includes(e.key);
      const pick = h('button', { class: 'tp-pick', type: 'button', title: [t.name, t.kw?.[0], t.smiles].filter(Boolean).join('\n') });
      pick.innerHTML = `${this.tplThumb(t)}<span>${escapeHtml(t.name)}</span>`;
      pick.addEventListener('click', () => this.pickTemplate(e));
      const star = h('button', { class: 'tp-star' + (fav ? ' on' : ''), type: 'button', title: fav ? '取消收藏' : '收藏', 'aria-label': (fav ? '取消收藏 ' : '收藏 ') + t.name, 'aria-pressed': String(fav), html: icon(fav ? 'starOn' : 'star') });
      star.addEventListener('pointerdown', (ev) => ev.preventDefault()); // keep typing in the search box
      star.addEventListener('click', () => {
        const list = S.tplFav || [];
        const kbd = document.activeElement === star;
        S.tplFav = list.includes(e.key) ? list.filter((k) => k !== e.key) : [...list, e.key];
        this.app.saveSettings();
        render();
        if (kbd) [...grid.querySelectorAll('.tp-cell')].find((x) => x.dataset.key === e.key)?.querySelector('.tp-star')?.focus();
      });
      const c = h('div', { class: 'tp-cell' + (on ? ' on' : ''), 'data-key': e.key }, pick, star);
      if (e.user) {
        const del = h('button', { class: 'tp-del', type: 'button', title: '删除模板', 'aria-label': '删除模板 ' + t.name, html: icon('close') });
        del.addEventListener('click', () => {
          const gone = removeUserTemplate(t.id);
          if (!gone) return;
          all = this.allTemplates();
          byKey.clear(); all.forEach((x) => byKey.set(x.key, x));
          render();
          this.toast(`已删除模板「${t.name}」`, 'info', { label: '撤销', run: () => { restoreUserTemplate(gone.tpl, gone.index); } }, 8000);
        });
        c.append(del);
      }
      return c;
    };
    let tab = S.tplTab && tabDefs.some((d) => d.id === S.tplTab) ? S.tplTab : this.tplGroup;
    const render = () => {
      const q = search.value.trim();
      // one tab in the Tab order (the current one); arrows move between them
      tabs.querySelectorAll('button').forEach((b) => { const sel = !q && b.dataset.g === tab; b.classList.toggle('on', sel); b.setAttribute('aria-selected', String(sel)); b.tabIndex = b.dataset.g === tab ? 0 : -1; });
      grid.innerHTML = '';
      let list, empty;
      if (q) { list = this.searchTemplates(all, q); empty = `没有找到“${q}”。试试英文名或缩写，例如 carbazole、PTZ。`; }
      else { const d = tabDefs.find((x) => x.id === tab) || tabDefs[2]; list = d.list(); empty = d.empty || ''; }
      for (const e of list) grid.append(cell(e));
      if (!list.length) grid.append(h('p', { class: 'tp-empty' }, empty));
    };
    const choose = (id) => {
      tab = id; search.value = '';
      if (TEMPLATE_GROUPS.some((g) => g.id === id)) this.tplGroup = id;
      S.tplTab = id; this.app.saveSettings();
      render();
    };
    for (const d of tabDefs) {
      const b = h('button', { type: 'button', role: 'tab', 'data-g': d.id }, d.name);
      b.addEventListener('click', () => choose(d.id));
      b.addEventListener('keydown', (e) => {
        const ids = tabDefs.map((x) => x.id);
        const i = ids.indexOf(d.id);
        const to = { ArrowRight: ids[(i + 1) % ids.length], ArrowLeft: ids[(i - 1 + ids.length) % ids.length], Home: ids[0], End: ids[ids.length - 1] }[e.key];
        if (!to) return;
        e.preventDefault(); e.stopPropagation();
        choose(to);
        tabs.querySelector(`button[data-g="${to}"]`)?.focus();
      });
      tabs.append(b);
    }
    search.addEventListener('input', render);
    search.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); grid.querySelector('.tp-pick')?.click(); }
      if (e.key === 'Escape') { e.preventDefault(); if (search.value) { search.value = ''; render(); } else this.closePopup(); }
    });
    el.append(head, tabs, grid, foot);
    document.getElementById('popups').append(el);
    const r = anchor.getBoundingClientRect();
    el.style.left = `${Math.min(r.right + 8, window.innerWidth - el.offsetWidth - 8)}px`;
    el.style.top = `${Math.max(8, Math.min(r.top - 10, window.innerHeight - el.offsetHeight - 8))}px`;
    render();
    el.style.top = `${Math.max(8, Math.min(r.top - 10, window.innerHeight - el.offsetHeight - 8))}px`;
    this.popup = { kind: 'tpl', el, anchor };
    setTimeout(() => search.focus(), 0);
  }

  // save the selected atoms as a template of "我的模板"; the attachment atom is
  // picked by clicking it in the preview
  showSaveTemplate() {
    const ed = this.ed, doc = this.doc;
    const ids = [...ed.selectedAtomIds()];
    if (!ids.length) { this.toast('先在画布上选中要保存为模板的结构', 'err'); return; }
    if (touchesPtGeometry(doc, ids)) { this.toast(geometryExportReason, 'err'); return; }
    if (declaredScopes(doc,ids).length) { this.toast(declarationExportReason, 'err'); return; }
    let attach = defaultAttach(doc, ids);
    const set = new Set(ids);
    const bonds = new Set(doc.bondsWithin(set).map((b) => b.id));
    const sc = buildScene(doc, { only: { atoms: set, bonds, texts: new Set(), arrows: new Set() }, mono: true });
    // (a lone unlabelled carbon draws nothing: frame the atom positions instead)
    const b = sc.bbox || doc.atomBox(ids);
    const pad = doc.style.bondLength * 0.6;
    const vb = { x: b.x1 - pad, y: b.y1 - pad, w: b.x2 - b.x1 + 2 * pad, h: b.y2 - b.y1 + 2 * pad };
    const k = Math.min(400 / vb.w, 220 / vb.h, 4);
    const svgW = Math.round(vb.w * k), svgH = Math.round(vb.h * k);
    const r = doc.style.bondLength * 0.28;
    const NS = 'http://www.w3.org/2000/svg';
    const wrap = h('div', { class: 'tplsave-prev' });
    wrap.innerHTML = `<svg xmlns="${NS}" width="${svgW}" height="${svgH}" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" role="img" aria-label="选中结构预览"><g>${itemsToSvg(sc.items)}</g><g class="pts"></g></svg>`;
    const pts = wrap.querySelector('.pts');
    const dots = new Map();
    for (const id of ids) {
      const a = doc.atoms.get(id);
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', a.x); c.setAttribute('cy', a.y); c.setAttribute('r', r);
      c.setAttribute('class', 'apt');
      c.addEventListener('click', () => { attach = id; upd(); });
      pts.append(c);
      dots.set(id, c);
    }
    const upd = () => dots.forEach((c, id) => c.classList.toggle('on', id === attach));
    upd();
    const recName = singleRecord(doc, ids)?.name;
    const nUser = loadUserTemplates().length;
    const name = h('input', { type: 'text', value: (recName || `我的模板 ${nUser + 1}`).slice(0, 80), maxlength: 80, 'aria-label': '模板名称' });
    const err = h('div', { class: 'err' });
    const body = h('div', {},
      h('div', { class: 'field' }, h('label', {}, '模板名称'), name),
      wrap,
      h('p', { class: 'hint' }, '单击预览中的原子设为连接点（蓝色圆圈）'
        + (tplFusion(templateFromAtoms(doc, ids, attach, '')) === 'ring' ? '' : '；这个结构不能稠合到键上')),
      err);
    this.openModal('把选中结构存为模板', body, [
      { label: '取消' },
      { label: '保存模板', primary: true, run: () => {
        const nm = name.value.trim();
        if (!nm) { err.textContent = '请填写模板名称'; return false; }
        try {
          const t = addUserTemplate(templateFromAtoms(doc, ids, attach, nm));
          if (!t) { err.textContent = '保存失败：本地存储空间不足'; return false; }
          this.app.settings.tplTab = 'mine';
          this.app.saveSettings();
          this.toast(`已存入“我的模板”：${nm}`, 'ok');
          return true;
        } catch (e) { err.textContent = e.message || String(e); return false; }
      } },
    ]);
  }

  // ---------------------------------------------------------------- context menu
  showContextMenu(e, hit, p) {
    this.closePopup();
    const ed = this.ed, app = this.app, doc = this.doc;
    let items = [];
    if (hit && !ed.isSelected(hit) && hit.type !== 'bond') {
      ed.clearSelection(false);
      if (hit.type === 'atom') ed.sel.atoms.add(hit.id);
      if (hit.type === 'text') ed.sel.texts.add(hit.id);
      if (hit.type === 'arrow') ed.sel.arrows.add(hit.id);
      ed.selectionChanged();
    }
    const mut = (fn) => {
      app.history.begin();
      doc.editBonds(hit?.type === 'bond' ? [doc.bonds.get(hit.id)] : [], fn);
      app.history.commit();
      ed.requestRender();
    };
    if (hit?.type === 'atom') {
      const a = doc.atoms.get(hit.id);
      items.push({ label: '编辑标签…', key: 'Enter', run: () => ed.editAtomLabel(hit.id) });
      items.push({ label: '元素', sub: ['C', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'H', 'B', 'Si'].map((el) => ({ label: el, run: () => mut(() => { a.el = el; a.label = null; a.hc = null; delete a.cshow; }) })) });
      items.push({ label: '电荷 +1', disabled: a.charge >= 8, run: () => mut(() => { a.charge = Math.min(8, (a.charge || 0) + 1); }) });
      items.push({ label: '电荷 −1', disabled: a.charge <= -8, run: () => mut(() => { a.charge = Math.max(-8, (a.charge || 0) - 1); }) });
      items.push({ label: a.cshow ? '隐藏碳原子符号' : '显示碳原子符号', hidden: a.el !== 'C' || !!a.label, run: () => mut(() => { if (a.cshow) delete a.cshow; else a.cshow = true; }) });
      items.push({ label: '选择整个结构', run: () => ed.selectFragment(hit.id) });
      const rec = doc.fragmentRecord(doc.fragmentOf(hit.id));
      if (rec != null) {
        const label = `选择整条记录（${doc.records.get(rec).name || '未命名'}）`;
        items.push({ label, title:label, truncate:true, run: () => app.selectRecord(rec) });
      }
      // (Del deletes the selection: the key goes with whichever item does that)
      const onlyThis = ed.sel.atoms.size === 1 && !ed.sel.texts.size && !ed.sel.arrows.size;
      items.push('-');
      items.push({ label: '删除原子', key: onlyThis ? 'Del' : null, run: () => ed.deleteItem(hit) });
    } else if (hit?.type === 'bond') {
      const b = doc.bonds.get(hit.id);
      items.push({ label: '单键', run: () => mut(() => { b.order = 1; b.stereo = ''; }) });
      items.push({ label: '双键', run: () => mut(() => { b.order = 2; b.stereo = ''; }) });
      items.push({ label: '交叉双键（顺反未定）', run: () => mut(() => { b.order = 2; b.stereo = 'either'; b.dbl = 'auto'; }) });
      items.push({ label: '三键', run: () => mut(() => { b.order = 3; b.stereo = ''; }) });
      items.push({ label: b.order === 9 ? '翻转配位键方向' : '配位键', run: () => mut(() => {
        if (b.order === 9) [b.a,b.b] = [b.b,b.a];
        b.order = 9; b.stereo = ''; b.dbl = 'auto';
      }) });
      const st = ([k, lab]) => ({ label: lab, run: () => mut(() => { b.order = 1; b.stereo = k; }) });
      items.push({ label: '立体键与线型', sub: [...[['wedge', '实楔键'], ['hashw', '虚楔键'], ['hash', '虚键（平行）'], ['wavy', '波浪键（构型不定）']].map(st), '-', ...[['bold', '粗键'], ['dash', '虚线键']].map(st)] });
      if (b.order === 2 && b.stereo !== 'either') items.push({ label: '双键位置', sub: [['auto', '自动'], ['center', '居中'], ['left', '左'], ['right', '右']].map(([k, lab]) => ({ label: lab, run: () => mut(() => { b.dbl = k; }) })) });
      if (b.stereo === 'wedge' || b.stereo === 'hashw') items.push({ label: '翻转楔形方向', run: () => mut(() => { const x = b.a; b.a = b.b; b.b = x; }) });
      items.push({ label: '选择整个结构', run: () => ed.selectFragment(b.a) });
      items.push('-');
      items.push({ label: '删除键', key: 'Del', run: () => ed.deleteItem(hit) });
    }
    if (ed.hasSelection() && hit?.type !== 'bond') {
      if (items.length) items.push('-');
      // (text only – a name, say: the words themselves, to paste anywhere)
      if (ed.sel.texts.size && !ed.sel.atoms.size && !ed.sel.arrows.size) items.push({ label: '复制文字', title: '复制所选文字本身（如完整的名称），可粘贴到任何地方', run: () => app.copySelectedText() });
      items.push({ label: '复制为图片', key: 'Ctrl+C', run: () => app.copy(false) });
      if (this.desktop) items.push({ label: '复制为可编辑对象', key: 'Ctrl+J', title: '粘贴到 Word / PowerPoint 后，双击即可回到 OpenDraw 修改', run: () => app.copyOle() });
      items.push({ label: '剪切', key: 'Ctrl+X', run: () => app.copy(true) });
      items.push('-');
      items.push({ label: '应用期刊样式', sub: allStyles().map((s) => ({ label: s.name, run: () => app.applyStyleToSelection(s) })) });
      items.push({ label: '整理结构', key: 'Ctrl+Shift+K', run: () => app.cleanStructure() });
      items.push({ label: '旋转与翻转', sub: [
        { label: '顺时针旋转 90°', run: () => ed.rotateSelection(90) },
        { label: '逆时针旋转 90°', run: () => ed.rotateSelection(-90) },
        { label: '水平翻转', key: 'Ctrl+Shift+H', run: () => ed.flipSelection('h') },
        { label: '垂直翻转', key: 'Ctrl+Shift+V', run: () => ed.flipSelection('v') },
      ] });
      if (ed.selectedFragments().length + ed.sel.texts.size + ed.sel.arrows.size >= 2) items.push({ label: '对齐与分布', sub: this.alignItems() });
      if (ed.selectedAtomIds().size) {
        items.push(...this.nameItems(true));
        items.push({ label: '分子信息与分组', sub: this.recordItems() });
        items.push({ label: '存为模板…', run: () => this.showSaveTemplate() });
      }
      const single = hit?.type === 'atom' && ed.sel.atoms.size === 1 && !ed.sel.texts.size && !ed.sel.arrows.size;
      if (!single) {
        items.push('-');
        items.push({ label: hit?.type === 'atom' ? '删除选中内容' : '删除', key: 'Del', run: () => ed.deleteSelection() });
      }
    }
    if (!hit && !ed.hasSelection()) {
      items.push({ label: '粘贴', key: 'Ctrl+V', run: () => { ed.mouseDoc = p; app.paste(); } });
      items.push({ label: '全选', key: 'Ctrl+A', run: () => ed.selectAll() });
    }
    if (!items.length) return;
    const el = this.renderMenu(items);
    el.style.left = `${e.clientX}px`;
    el.style.top = `${e.clientY}px`;
    document.getElementById('popups').append(el);
    const r = el.getBoundingClientRect();
    if (r.right > window.innerWidth) el.style.left = `${Math.max(6, window.innerWidth - r.width - 6)}px`;
    if (r.bottom > window.innerHeight) el.style.top = `${Math.max(6, window.innerHeight - r.height - 6)}px`;
    this.popup = { kind: 'ctx', el };
  }

  // ---------------------------------------------------------------- modal dialogs
  openModal(title, bodyEl, buttons, opts = {}) {
    this.closePopup();
    // a dialog still open is dismissed as with Escape, so code waiting for it goes on
    const prev = this.modal;
    this.closeModal();
    prev?.resolve(prev.cancelValue);
    const opener = prev ? prev.opener : document.activeElement;
    const back = h('div', { class: 'modal-back' });
    const tid = `dlg-title-${(this.dlgSeq = (this.dlgSeq || 0) + 1)}`;
    const dlg = h('div', { class: 'dialog' + (opts.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': tid, tabindex: '-1' });
    dlg.append(h('h2', { id: tid }, title), h('div', { class: 'dbody' }, bodyEl));
    const foot = h('div', { class: 'dfoot' });
    let resolveFn;
    const done = new Promise((r) => { resolveFn = r; });
    for (const b of buttons) {
      const el = h('button', { class: 'btn' + (b.primary ? ' primary' : ''), type: 'button' }, b.label);
      if (b.title) el.title = b.title;
      el.addEventListener('click', async () => {
        const owner = this.modal;
        if (owner?.back !== back || (owner.busy && !(opts.cancelWhileBusy && b.cancel))) return;
        owner.busy = true;
        try { if (b.run) { const keep = await b.run(); if (keep === false) return; } }
        catch (e) {
          this.toast('操作失败：' + (e.message || e), 'err', null, 0, { dismiss: '关闭', modal: owner });
          return;
        } finally { owner.busy = false; }
        // run() may have taken a while: close this dialog only, not one opened meanwhile
        if (this.modal?.back === back) this.closeModal();
        resolveFn(b.value);
      });
      foot.append(el);
      if (b.primary) dlg._primary = el;
    }
    dlg.append(foot);
    back.append(dlg);
    back.addEventListener('pointerdown', (e) => { if (e.target === back && !this.modal?.busy && opts.dismiss !== false) { this.closeModal(); resolveFn(opts.cancelValue); } });
    document.body.append(back);
    document.body.classList.add('has-modal');
    // The drawing and its notices wait behind the dialog. Inert blocks pointer,
    // Tab and programmatic focus, not just the notices' visible pixels.
    const blocked = ['app', 'popups', 'toasts'].map((id) => document.getElementById(id)).filter(Boolean).map((el) => ({ el, inert: el.inert, aria: el.getAttribute('aria-hidden') }));
    for (const { el } of blocked) { el.inert = true; el.setAttribute('aria-hidden', 'true'); }
    const focusInside = (e) => {
      if (this.modal?.back !== back || dlg.contains(e.target)) return;
      e.stopPropagation();
      (dlg.querySelector('input:not([disabled]), textarea:not([disabled]), select:not([disabled]), .dfoot button:not([disabled])') || dlg).focus({ preventScroll: true });
    };
    this.modal = { back, dlg, resolve: resolveFn, cancelValue: opts.cancelValue, opener, blocked, focusInside,
      cancelWhileBusy: opts.cancelWhileBusy, onClose: opts.onClose };
    document.addEventListener('focusin', focusInside, true);
    this.pauseToasts(true);
    const first = dlg.querySelector('input, textarea, select');
    setTimeout(() => { if (this.modal?.back === back) (first || dlg._primary || dlg.querySelector('.dfoot button') || dlg).focus(); }, 0);
    return done;
  }

  closeModal() {
    if (!this.modal) return;
    const { back, opener, blocked, focusInside, onClose } = this.modal;
    const had = back.contains(document.activeElement);
    back.remove();
    this.modal = null;
    onClose?.();
    document.body.classList.remove('has-modal');
    document.removeEventListener('focusin', focusInside, true);
    for (const { el, inert, aria } of blocked || []) {
      el.inert = inert;
      if (aria === null) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', aria);
    }
    this.pauseToasts(false);
    // the keyboard goes back to where the dialog was opened from
    if (had && opener?.isConnected && opener !== document.body) setTimeout(() => { if (!this.modal) opener.focus?.({ preventScroll: true }); }, 0);
    if (this.app.resumeStartupOpen) setTimeout(this.app.resumeStartupOpen, 0);
  }

  handleKey(e) {
    if (this.modal) {
      const dlg = this.modal.dlg;
      const act = document.activeElement;
      if (e.key === 'Escape') {
        e.preventDefault();
        const m = this.modal;
        if (!m.busy || m.cancelWhileBusy) { this.closeModal(); m.resolve(m.cancelValue); }
        return true;
      }
      // Tab and Shift+Tab go round the dialog's own controls
      if (e.key === 'Tab') {
        // (of a radio group only the checked one, or the first, is in the Tab order)
        const reach = (x) => {
          if (x.type !== 'radio' || x.checked || !x.name) return true;
          const group = [...dlg.querySelectorAll('input[type="radio"]')].filter((r) => r.name === x.name);
          return !group.some((r) => r.checked) && group[0] === x;
        };
        const list = [...dlg.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]')].filter((x) => x.tabIndex >= 0 && !x.disabled && !x.closest('[inert]') && x.offsetParent !== null && reach(x));
        if (!list.length) { e.preventDefault(); return true; }
        const i = list.indexOf(act);
        if (i < 0 || (!e.shiftKey && i === list.length - 1) || (e.shiftKey && i === 0)) {
          e.preventDefault();
          list[i < 0 ? 0 : e.shiftKey ? list.length - 1 : 0].focus();
        }
        return true;
      }
      // Enter: a focused button (or link, summary) does its own thing; a
      // text area takes a new line (Ctrl+Enter confirms); otherwise the main button
      if (e.key === 'Enter' && !e.isComposing) {
        // A stale/background event must never stand in for confirming Save.
        if (!act || !dlg.contains(act) || (e.target instanceof Element && !dlg.contains(e.target))) {
          e.preventDefault();
          (dlg.querySelector('.dfoot button:not([disabled])') || dlg).focus({ preventScroll: true });
          return true;
        }
        const own = act && dlg.contains(act) && act.matches('button, [href], summary');
        if (own) return true;
        if (act?.tagName === 'TEXTAREA' && act.dataset.enter !== 'submit' && !(e.ctrlKey || e.metaKey)) return true;
        if (e.shiftKey) return true;
        e.preventDefault();
        dlg._primary?.click();
        return true;
      }
      return true;
    }
    if (this.popup?.kind === 'style') {
      if (e.key === 'Escape') { e.preventDefault(); this.closePopup(); return true; }
      // Also guard focus that was moved out programmatically or by Tab. The
      // preview is a snapshot: background edits must wait until it is closed.
      const el = this.popup.el;
      const controls = [...el.querySelectorAll('button:not([disabled]), summary, [tabindex="0"]')].filter((x) => x.offsetParent !== null);
      const act = document.activeElement;
      if (e.key === 'Tab') {
        const i = controls.indexOf(act);
        if (i < 0 || (!e.shiftKey && i === controls.length - 1) || (e.shiftKey && i === 0)) {
          e.preventDefault();
          controls[e.shiftKey ? controls.length - 1 : 0]?.focus({ preventScroll: true });
        }
      } else if (!el.contains(act) || !(e.target instanceof Element && el.contains(e.target))) {
        e.preventDefault();
        (el.querySelector('.sp-item.sel') || controls[0])?.focus({ preventScroll: true });
      }
      return true;
    }
    // a menu or list that is open takes the navigation keys, so they do not
    // move or delete the structure behind it
    if (this.popup && ['menu', 'alltools', 'flyout', 'ctx', 'copy', 'qmore'].includes(this.popup.kind) && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Delete', 'Backspace'].includes(e.key)) {
      if (!(e.target instanceof Element && e.target.closest('#popups'))) {
        e.preventDefault();
        if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') this.popup.el.querySelector('.mi:not([disabled])')?.focus();
      }
      return true;
    }
    if (this.popup && e.key === 'Escape') { e.preventDefault(); this.closePopup(); return true; }
    return false;
  }

  askSave(name) {
    const body = h('div', {}, h('p', {}, `“${name}” 有尚未保存的更改。`), h('p', { class: 'hint' }, '不保存也会留一份备份（文件 → 恢复未保存的绘图）'));
    return this.openModal('保存更改？', body, [
      { label: '取消', value: 'cancel' },
      { label: '不保存', value: 'discard' },
      { label: '保存', value: 'save', primary: true },
    ], { cancelValue: 'cancel' });
  }

  // 文件 → 恢复未保存的绘图: copies of drawings that were not saved, newest first
  async showRecovery() {
    const app = this.app;
    let items = await app.recoveryList();
    const listEl = h('div', { class: 'rv-list', role: 'list', 'aria-label': '未保存绘图的备份' });
    const body = h('div', { class: 'recov' },
      h('p', { class: 'hint' }, '未保存的绘图会自动备份。保留 30 天，最多 20 份。'),
      h('details', { class: 'more' }, h('summary', {}, '备份规则'), h('p', { class: 'hint' }, '编辑后自动备份，每 10 分钟创建新副本。保存文档后会清除对应备份。关闭时选择“不保存”或程序意外退出时仍保留备份。')),
      listEl);
    // the drawing being edited here or in another window keeps its copy
    const openHere = (m) => app.tabs.items.some((t) => t.recSession === m.session);
    const inUse = (m) => openHere(m) || app.recoveryLive(m);
    const stateText = (m) => (openHere(m) ? '正在编辑 · 自动更新' : app.recoveryLive(m) ? '其他窗口可能正在编辑' : m.state === 'discarded' ? '关闭时未保存' : m.state === 'restored' ? '已恢复' : m.unindexed ? '备份索引缺失，请核对内容' : '程序异常退出');
    const counts = (m) => [m.atoms ? `${m.atoms} 个原子` : '', m.texts ? `${m.texts} 段文字` : '', m.arrows ? `${m.arrows} 个箭头` : ''].filter(Boolean).join('，') || '空白';
    const imgs = new Map();
    const render = () => {
      listEl.replaceChildren();
      imgs.clear();
      if (!items.length) { listEl.append(h('p', { class: 'rv-empty' }, '没有未保存绘图的备份')); return; }
      for (const m of items) {
        const img = h('img', { alt: '', draggable: 'false' });
        const thumb = h('div', { class: 'rv-thumb' }, img);
        imgs.set(m.id, { img, thumb });
        const restore = h('button', { class: 'btn small primary', type: 'button' }, '恢复');
        restore.addEventListener('click', async () => { this.closeModal(); await app.restoreRecovery(m); });
        let del = null;
        if (!inUse(m)) {
          del = h('button', { class: 'btn small', type: 'button', title: '删除备份' }, '删除');
          del.addEventListener('click', async () => {
            await app.deleteRecovery(m.id);
            items = items.filter((x) => x !== m);
            render();
            drawThumbs();
          });
        }
        listEl.append(h('div', { class: 'rv-row', role: 'listitem' }, thumb,
          h('div', { class: 'rv-info' },
            h('div', { class: 'rv-name' }, m.name || '未命名'),
            h('div', { class: 'rv-meta' }, `${recoveryTime(m.t)}，${counts(m)}`),
            h('div', { class: 'rv-state' }, stateText(m))),
          h('div', { class: 'rv-act' }, restore, del)));
      }
    };
    // thumbnails are drawn from the copies after the list is up
    const thumbCache = new Map(); // owned by this dialog and its recovery list
    let drawing = 0;
    const drawThumbs = async () => {
      const run = ++drawing;
      for (const m of items) {
        if (run !== drawing || !this.modal) return;
        const el = imgs.get(m.id);
        if (!el) continue;
        const key = m.id + '@' + m.t;
        let src = thumbCache.get(key);
        if (src == null) {
          try {
            const d = Doc.fromJSON(JSON.parse(await app.recoveryDoc(m.id)));
            if (d.atoms.size > 6000) src = '';
            else {
              const sc = buildScene(d, { mono: true });
              src = sc.bbox ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgDocument(sc.items, sc.bbox, { margin: 4 })) : '';
            }
          } catch { src = 'broken'; }
          thumbCache.set(key, src);
        }
        if (src === 'broken') el.thumb.replaceChildren(h('span', {}, '备份已损坏'));
        else if (!src) el.thumb.replaceChildren(h('span', {}, m.atoms > 6000 ? '结构较多' : '无预览'));
        else el.img.src = src;
        await new Promise((r) => setTimeout(r, 0));
      }
    };
    render();
    let confirmAll = false;
    this.openModal('恢复未保存的绘图', body, [
      { label: '删除其余备份', run: async () => {
        const gone = items.filter((m) => !inUse(m));
        const b = this.modal?.dlg.querySelector('.dfoot .btn');
        if (!gone.length) { this.toast('只剩正在编辑的绘图的备份，保存后自动删除', 'info', null, 3200, { modal: this.modal }); return false; }
        if (!confirmAll) { confirmAll = true; if (b) b.textContent = `确认删除这 ${gone.length} 份？`; return false; }
        for (const m of gone) await app.deleteRecovery(m.id);
        items = items.filter((m) => inUse(m));
        confirmAll = false;
        if (b) b.textContent = '删除其余备份';
        render();
        drawThumbs();
        return false;
      } },
      { label: '关闭', primary: true },
    ], { wide: true });
    drawThumbs();
  }

  showImportSmiles() {
    const ta = h('textarea', { placeholder: '每行一个 SMILES，例如\nCC(=O)Oc1ccccc1C(=O)O\nCn1cnc2c1c(=O)n(C)c(=O)n2C', spellcheck: 'false' });
    const err = h('div', { class: 'err' });
    ta.dataset.enter = 'submit';
    const body = h('div', {}, ta, h('p', { class: 'hint' }, '回车导入 · Shift+回车换行'),
      h('details', { class: 'more' }, h('summary', {}, '输入说明'), h('p', { class: 'hint' }, '每行一个 SMILES，支持立体化学（@ / @@、/ \\），自动生成二维坐标。在画布上按 Ctrl+V 也可粘贴。')), err);
    this.openModal('从 SMILES 导入', body, [
      { label: '取消' },
      { label: '导入', primary: true, run: () => {
        const txt = ta.value.trim();
        if (!txt) { err.textContent = '请输入 SMILES'; return false; }
        const app = this.app;
        app.editor.finishEditing(true);
        app.history.begin();
        try {
          const center = app.editor.viewCenterDoc();
          const n = app.insertChemText(app.doc, txt, center);
          if (!n) throw new Error('没有识别到结构');
        } catch (e) { app.history.cancel(); err.textContent = e.message || String(e); return false; }
        app.history.commit();
        app.editor.requestRender();
        return true;
      } },
    ]);
  }

  showNameLookup() {
    const controller = new AbortController();
    const inp = h('input', { type: 'text', placeholder: '例如 caffeine、ibuprofen、50-78-2（英文名称或 CAS 号）', spellcheck: 'false' });
    const err = h('div', { class: 'err' });
    const body = h('div', {}, inp, h('p', { class: 'hint' }, '通过 PubChem 在线查询（需要联网）。中文名称请改用英文名或 CAS 号。'), err);
    this.openModal('按名称查找结构', body, [
      { label: '取消', cancel: true },
      { label: '查找并插入', primary: true, run: async () => {
        const name = inp.value.trim();
        if (!name) { err.textContent = '请输入名称'; return false; }
        err.textContent = '正在查询 PubChem…';
        // the answer belongs to this dialog and this document: if the dialog
        // was closed, another lookup started, or another document opened
        // meanwhile, it is dropped
        const m = this.modal, doc0 = this.app.doc, epoch = this.app.docEpoch;
        const seq = (this._nameSeq = (this._nameSeq || 0) + 1);
        const current = () => this.modal === m && this.app.doc === doc0 && this.app.docEpoch === epoch && this._nameSeq === seq;
        try {
          const r = await this.app.lookupName(name, controller.signal);
          if (!current()) return false;
          if (this.editLocked) { err.textContent = '窗口正在关闭，没有插入。'; return false; }
          const app = this.app;
          app.editor.finishEditing(true);
          app.history.begin();
          // the looked-up name and PubChem ids become the molecule record (SDF name / fields)
          const props = [];
          if (r.cid) props.push(['PUBCHEM_COMPOUND_CID', String(r.cid)]);
          if (r.iupac) props.push(['PUBCHEM_IUPAC_NAME', r.iupac]);
          try { app.insertChemText(app.doc, r.smiles, app.editor.viewCenterDoc(), { name, props, identity: true }); }
          catch (e) { app.history.cancel(); throw e; }
          app.history.commit();
          app.editor.requestRender();
          this.toast(`已插入 ${name}${r.cid ? `（PubChem CID ${r.cid}）` : ''}`, 'ok');
          return true;
        } catch (e) {
          if (current()) err.textContent = '查询失败：' + (e.message || e) + '。请检查网络或名称拼写。';
          return false;
        }
      } },
    ], { cancelWhileBusy:true, onClose:() => controller.abort() });
  }

  // Records about to be merged differ in name or field values (or would end up
  // over the field limit): let the user decide what to keep. Resolves to the
  // choice for mergeRecordData, {} when there is nothing to decide, or null
  // when cancelled.
  askRecordMerge(recs, atomCounts) {
    const { names, fields } = recordConflicts(recs);
    const nameConflict = names.length > 1;
    if (!nameConflict && !fields.length && mergeRecordData(recs).props.length <= MAX_FIELDS) return Promise.resolve({});
    this._mergeSeq = (this._mergeSeq || 0) + 1;
    const uid = `mg${this._mergeSeq}`;
    // unnamed records are told apart by size
    const recLabel = (i) => (recs[i].name ? `「${recs[i].name}」` : `未命名记录 ${i + 1}（${atomCounts[i]} 个原子）`);
    const short = (val) => {
      const t = String(val).replace(/\n/g, ' ↵ ');
      return t === '' ? '（空）' : t.length > 60 ? t.slice(0, 59) + '…' : t;
    };
    const body = h('div', { class: 'mergedlg' });
    body.append(h('p', {}, `合并${recs.map((r, i) => recLabel(i)).join('、')}：相同的字段保留一份，不同的在下面选择。`));
    // name
    let nameRadios = [], custom = null;
    if (nameConflict) {
      const sec = h('fieldset', { class: 'mg-sec' }, h('legend', {}, '记录名称'));
      names.forEach((n, i) => {
        const r = h('input', { type: 'radio', name: uid + 'n', value: String(i), checked: i === 0 || null });
        nameRadios.push(r);
        sec.append(h('label', { class: 'mg-opt' }, r, h('span', {}, n)));
      });
      const r = h('input', { type: 'radio', name: uid + 'n', value: 'custom' });
      nameRadios.push(r);
      custom = h('input', { type: 'text', value: recordName(names.join(' + ')), maxlength: MAX_RECORD_NAME, 'aria-label': '自定义记录名称' });
      custom.addEventListener('focus', () => { r.checked = true; upd(); });
      sec.append(h('label', { class: 'mg-opt mg-custom' }, r, h('span', {}, '自定义'), custom));
      body.append(sec);
    }
    // fields whose values differ
    const rows = [];
    if (fields.length) {
      const sec = h('fieldset', { class: 'mg-sec' }, h('legend', {}, `值不同的字段（${fields.length} 个）`));
      if (fields.length > 1) {
        const allKeep = h('button', { class: 'btn small', type: 'button' }, '全部都保留');
        const allFirst = h('button', { class: 'btn small', type: 'button' }, '全部只保留第一个值');
        allKeep.addEventListener('click', () => { rows.forEach((row) => { row.radios[0].checked = true; }); upd(); });
        allFirst.addEventListener('click', () => { rows.forEach((row) => { row.radios[1].checked = true; }); upd(); });
        sec.append(h('div', { class: 'btnrow mg-bulk' }, allKeep, allFirst));
      }
      const used = new Set(recs.flatMap((r) => r.props.map(([k]) => k)));
      fields.forEach((f, fi) => {
        const box = h('div', { class: 'mg-field' }, h('div', { class: 'mg-key' }, f.key));
        const radios = [];
        const keep = h('input', { type: 'radio', name: `${uid}f${fi}`, value: 'all', checked: true });
        radios.push(keep);
        const keyInputs = [];
        const grid = h('div', { class: 'mg-keys' });
        f.values.forEach((x, i) => {
          let keyEl;
          if (i === 0) keyEl = h('span', { class: 'mg-k0' }, f.key);
          else {
            const def = sourceKey(f.key, recs[x.rec], x.rec, used);
            used.add(def);
            keyEl = h('input', { type: 'text', value: def, maxlength: 100, 'aria-label': `${short(x.value)} 的字段名` });
            keyEl.addEventListener('focus', () => { keep.checked = true; upd(); });
            keyEl.addEventListener('input', () => upd());
            keyInputs.push(keyEl);
          }
          grid.append(keyEl, h('span', { class: 'mg-val', title: x.value }, short(x.value)), h('span', { class: 'mg-src' }, `来自 ${recLabel(x.rec)}`));
        });
        box.append(h('label', { class: 'mg-opt' }, keep, h('span', {}, '都保留，另起字段名注明来源')), grid);
        f.values.forEach((x, i) => {
          const r = h('input', { type: 'radio', name: `${uid}f${fi}`, value: String(i) });
          radios.push(r);
          box.append(h('label', { class: 'mg-opt' }, r, h('span', {}, `只保留 ${short(x.value)}`), h('span', { class: 'mg-src' }, `来自 ${recLabel(x.rec)}`)));
        });
        rows.push({ f, radios, keyInputs });
        sec.append(box);
      });
      body.append(sec);
    }
    const count = h('p', { class: 'hint mg-count' });
    const err = h('div', { class: 'err' });
    body.append(count, err);
    body.addEventListener('change', () => upd());
    const collect = () => {
      const choice = { fields: Object.create(null) };
      if (nameConflict) {
        const sel = nameRadios.find((r) => r.checked);
        choice.name = sel?.value === 'custom' ? recordName(custom.value).trim() : names[+(sel?.value || 0)];
      }
      for (const { f, radios, keyInputs } of rows) {
        const sel = radios.find((r) => r.checked);
        if (!sel || sel.value === 'all') choice.fields[f.key] = { keys: [f.key, ...keyInputs.map((k) => fieldKey(k.value))] };
        else choice.fields[f.key] = { pick: +sel.value };
      }
      const data = mergeRecordData(recs, choice);
      let problem = '';
      for (const { f, radios, keyInputs } of rows) {
        if (radios.find((r) => r.checked)?.value !== 'all') continue;
        if (keyInputs.some((k) => !fieldKey(k.value))) { problem = `请为字段 ${f.key} 的其他值填写字段名`; break; }
      }
      if (!problem) {
        const seen = new Set();
        for (const [k] of data.props) { if (seen.has(k)) { problem = `字段名 ${k} 重复了，请换一个`; break; } seen.add(k); }
      }
      return { choice, data, problem };
    };
    let result = null;
    const upd = () => {
      const { data, problem } = collect();
      const n = data.props.length;
      count.textContent = n > MAX_FIELDS
        ? `合并后 ${n} 个字段，超出上限 ${MAX_FIELDS}：最后 ${n - MAX_FIELDS} 个不会保留`
        : `合并后：${data.name ? `「${data.name}」，` : ''}${n} 个字段`;
      count.classList.toggle('over', n > MAX_FIELDS);
      err.textContent = problem;
      const pb = this.modal?.dlg?._primary;
      if (pb) pb.textContent = n > MAX_FIELDS ? '仍然合并' : '合并';
    };
    const done = this.openModal('归为一组', body, [
      { label: '取消' },
      { label: '合并', primary: true, run: () => {
        const { choice, problem } = collect();
        if (problem) { err.textContent = problem; return false; }
        result = choice;
        return true;
      } },
    ], { wide: true });
    upd();
    return done.then(() => result);
  }

  showExport() {
    const app = this.app;
    const doc = this.doc;
    const hasSel = this.ed.hasSelection();
    const fmtSel = h('select', {},
      h('option', { value: 'png' }, 'PNG 图片（位图，透明背景）'),
      h('option', { value: 'emf' }, 'EMF 矢量图（Word / PowerPoint 推荐）'),
      h('option', { value: 'svg' }, 'SVG 矢量图（Illustrator / Inkscape）'),
      h('option', { value: 'cdxml' }, 'CDXML（可在 ChemDraw 中打开）'),
      h('option', { value: 'mol' }, 'MOL 分子文件'),
      h('option', { value: 'sdf' }, 'SDF（分子记录，可含名称和数据字段）'),
      h('option', { value: 'smi' }, 'SMILES 文本（每行一个分子）'));
    fmtSel.value = app.settings.lastExport || 'png';
    const dpi = h('select', {}, ...[150, 300, 600, 1200].map((d) => h('option', { value: d }, `${d} dpi`)));
    dpi.value = String(app.settings.exportDpi || 600);
    const bg = h('select', {}, h('option', { value: 'transparent' }, '透明'), h('option', { value: 'white' }, '白色'));
    bg.value = app.settings.exportBg || 'transparent';
    const scope = h('select', {}, h('option', { value: 'sel' }, '仅选中内容'), h('option', { value: 'all' }, '整个画布'));
    scope.value = hasSel ? 'sel' : 'all';
    if (!hasSel) scope.disabled = true;
    const sdfBy = h('select', {},
      h('option', { value: 'record' }, '按分子记录（盐、混合物算一条）'),
      h('option', { value: 'fragment' }, '按连通结构（每个片段一条）'));
    sdfBy.value = app.settings.sdfBy || 'record';
    const molVersion = h('select', {}, h('option', { value: 'auto' }, '自动'), h('option', { value: 'V2000' }, 'V2000'), h('option', { value: 'V3000' }, 'V3000'));
    molVersion.value = 'auto';
    const rowMolVersion = h('div', { class: 'field' }, h('label', {}, 'MOL 版本'), molVersion);
    const rowDpi = h('div', { class: 'field' }, h('label', {}, '分辨率'), dpi);
    const rowBg = h('div', { class: 'field' }, h('label', {}, '背景'), bg);
    const rowSdf = h('div', { class: 'field' }, h('label', {}, '记录划分'), sdfBy);
    const prevImg = h('img', { alt: '导出范围预览', draggable: 'false' });
    const prev = h('div', { class: 'xprev' }, prevImg);
    const size = h('div', { class: 'xsize' });
    const info = h('p', { class: 'hint' });
    const warn = h('div', { class: 'warnline', hidden: true });
    let geomKey = '';
    let sc = null;
    let warnFix = null;
    const upd = () => {
      const submit = body.closest('.dialog')._primary;
      submit.disabled = false;
      const f = fmtSel.value;
      const only = exportScope(app, scope.value === 'sel');
      const mono = !doc.settings.atomColors;
      const pic = f === 'png' || f === 'svg' || f === 'emf' || f === 'cdxml';
      rowDpi.style.display = f === 'png' ? '' : 'none';
      rowBg.style.display = f === 'png' || f === 'svg' ? '' : 'none';
      rowSdf.style.display = f === 'sdf' ? '' : 'none';
      rowMolVersion.style.display = f === 'sdf' || f === 'mol' ? '' : 'none';
      // preview of what will be written (rebuilt only when the scope changes)
      const key = scope.value + '|' + mono;
      if (key !== geomKey) {
        geomKey = key;
        sc = buildScene(doc, { only, mono });
        const svg = sc.bbox ? svgDocument(sc.items, sc.bbox, { margin: 2 }) : '';
        prevImg.src = svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : '';
      }
      prev.classList.toggle('white', (f === 'png' || f === 'svg') && bg.value === 'white');
      prev.classList.toggle('paper', !(f === 'png' || f === 'svg'));
      const g = exportGeometry(sc?.bbox, { dpi: +dpi.value });
      warn.hidden = true;
      warn.className = 'warnline';
      if (!g && f !== 'sdf') { size.textContent = '没有可导出的内容'; info.textContent = ''; return; }
      const cm = g ? `${fmt(g.wCm, 2)} × ${fmt(g.hCm, 2)} cm` : '';
      const cols = doc.style.columns;
      const fit = g && cols ? (g.wCm <= cols[0] ? `，单栏 ${cols[0]} cm 内` : g.wCm <= cols[1] ? `，双栏 ${cols[1]} cm 内` : `，超出双栏 ${cols[1]} cm`) : '';
      const st = doc.style;
      if (f === 'png') {
        size.textContent = `${cm}${fit}　·　${g.pxW} × ${g.pxH} 像素　·　${Math.round(g.dpi)} dpi`;
        if (g.capped) {
          warn.hidden = false;
          warn.innerHTML = `${icon('warn')}<span>PNG 单边最多 12000 像素，实际只有 ${Math.round(g.dpi)} dpi。要更清晰请导出 EMF / SVG，或只导出一部分</span>`;
        }
      } else if (pic) size.textContent = `${cm}${fit}　·　矢量，任意缩放不失真`;
      else size.textContent = '';
      if (f === 'sdf' || f === 'smi' || f === 'mol') {
        const entries = sdfEntries(doc, only, f === 'sdf' ? sdfBy.value : 'record');
        const n = entries.length;
        const notes = [];
        if (f === 'sdf') {
          const preview = sdfPreview(doc, only, entries, molVersion.value);
          submit.disabled = !!preview.blocked;
          size.textContent = preview.size;
          info.textContent = preview.info;
        }
        else if (f === 'smi') size.textContent = `${n} 行`;
        else {
          try {
            makeMol(doc, only, {version:molVersion.value});
            if (n > 1) notes.push(`MOL 将写成一条记录。要分开保存 ${n} 个结构，请选 SDF。`);
          } catch (error) {
            submit.disabled = true;
            size.textContent = '当前设置无法导出 MOL';
            notes.push(error.message);
          }
        }
        // structures joining atoms of several records: only the main record is written
        const mixed = doc.mixedRecords([...only.atoms]);
        const acts = [];
        if (mixed.length) {
          const nm = (r) => `「${doc.records.get(r).name || '未命名记录'}」`;
          const others = [...new Set(mixed.flatMap((m) => m.others))];
          notes.push(mixed.length > 1
            ? `${mixed.length} 个结构关联多条记录：各自仅导出主记录，${others.slice(0, 3).map(nm).join('、')}${others.length > 3 ? ' 等' : ''}的字段将不导出。`
            : `1 个结构关联多条记录：只写${nm(mixed[0].main)}，${others.map(nm).join('、')}的字段将不导出。`);
          warnFix = () => { this.closeModal(); app.resolveMixed(mixed[0].atoms); };
          acts.push(['先合并…', warnFix]);
        } else warnFix = null;
        // stereo groups an import could not keep
        const sg = openStereoGroupChecks(doc, only);
        if (sg) notes.push(stereoGroupNote(sg));
        // bond styles the format has no code for
        const lost = f === 'smi' ? '' : styleLossText(molStyleLosses(doc, only));
        if (lost) {
          notes.push(`MOL / SDF 没有对应的键型：${lost}会写成普通单键（实楔、虚楔、波浪键保留）。.chemdoc 保留全部键型；CDXML 也写出，但OpenDraw 暂不支持导入 CDXML。`);
          acts.push(['改为导出 CDXML', () => { fmtSel.value = 'cdxml'; upd(); fmtSel.focus(); }], ['另存为 .chemdoc…', () => { this.closeModal(); app.saveAs(); }]);
        }
        if (notes.length) {
          warn.hidden = false;
          warn.className = 'warnline' + (acts.length ? ' stack' : '');
          warn.replaceChildren(svgIcon(mixed.length || lost || sg ? 'warn' : 'info'), h('span', {}, notes.join(' ')));
          if (acts.length) {
            const row = h('span', { class: 'wl-acts' });
            acts.forEach(([label, run], i) => {
              const b = h('button', { class: i ? 'linkbtn quiet' : 'linkbtn', type: 'button' }, label);
              b.addEventListener('click', run);
              row.append(b);
            });
            warn.append(row);
          }
        }
      }
      let cdxNote = '';
      if (f === 'cdxml') {
        const sg = openStereoGroupChecks(doc, only);
        if (sg) { warn.hidden = false; warn.className = 'warnline'; warn.replaceChildren(svgIcon('warn'), h('span', {}, stereoGroupNote(sg))); }
        // unknown cis / trans in a conjugated macrocycle: plain here, crossed in ChemDraw
        let n = 0;
        for (const b of doc.bonds.values()) if (b.stereo === 'either' && b.order === 2 && (!only || only.bonds.has(b.id)) && eitherPlainReason(doc, b) === 'conj') n++;
        if (n) cdxNote = `；${n} 根顺反未定的共轭大环双键在 ChemDraw 中将显示为交叉双键`;
      }
      if (f !== 'sdf') info.textContent = pic
        ? (f === 'cdxml' ? `含当前期刊样式，可在 ChemDraw 打开后另存 .cdx（OpenDraw 仅支持导出 CDXML）${cdxNote}` : `按「${matchPreset(st)?.name || st.name}」实际尺寸输出，插入 Word 无需缩放`)
        : f === 'smi' ? '每行一个记录，名称写在 SMILES 后面'
          : '只写结构，第一行是名称';
    };
    for (const x of [fmtSel, scope, dpi, bg, sdfBy, molVersion]) x.addEventListener('change', upd);
    const body = h('div', { class: 'xdlg' }, prev, size, warn,
      h('div', { class: 'field' }, h('label', {}, '格式'), fmtSel), h('div', { class: 'field' }, h('label', {}, '范围'), scope), rowDpi, rowBg, rowSdf, rowMolVersion, info);
    this.openModal('导出', body, [
      { label: '取消' },
      { label: '导出…', primary: true, run: () => {
        app.settings.lastExport = fmtSel.value;
        app.settings.exportDpi = +dpi.value;
        app.settings.exportBg = bg.value;
        app.settings.sdfBy = sdfBy.value;
        app.saveSettings();
        setTimeout(() => app.exportAs(fmtSel.value, { selection: scope.value === 'sel', dpi: +dpi.value, background: bg.value, sdfBy: sdfBy.value, molVersion: molVersion.value }), 0);
        return true;
      } },
    ]);
    upd();
  }

  // opts.toSel: opened for the selection (its style is the base): applied to
  // it first, to the document on request
  showStyleEditor(base = null, opts = {}) {
    const app = this.app;
    const src = makeStyle(base || app.doc.style);
    src.name = base?.name || app.doc.style.name || '自定义';
    const unit = { v: 'pt' };
    const fields = [
      ['bondLength', '键长', true], ['lineWidth', '线宽', true], ['boldWidth', '粗键 / 楔形宽', true], ['marginWidth', '标签留白', true],
      ['hashSpacing', '虚键间距', true], ['bondSpacing', '双键间距 (%)', false], ['labelSize', '原子标签字号 (pt)', false], ['captionSize', '说明文字字号 (pt)', false],
    ];
    const inputs = {};
    const body = h('div', {});
    const unitSel = h('select', {}, h('option', { value: 'pt' }, '磅 (pt)'), h('option', { value: 'cm' }, '厘米 (cm)'));
    body.append(h('div', { class: 'field' }, h('label', {}, '长度单位'), unitSel));
    const conv = (val, isLen) => (isLen && unit.v === 'cm' ? +(val / PT_PER_CM).toFixed(4) : +(+val).toFixed(4));
    for (const [k, lab, isLen] of fields) {
      const inp = h('input', { type: 'number', step: 'any', min: 0 });
      inp.value = conv(src[k], isLen);
      inputs[k] = { inp, isLen };
      body.append(h('div', { class: 'field' }, h('label', {}, lab), inp));
    }
    unitSel.addEventListener('change', () => {
      const prev = unit.v;
      unit.v = unitSel.value;
      for (const { inp, isLen } of Object.values(inputs)) {
        if (!isLen || inp.value === '') continue;
        const pt = prev === 'cm' ? +inp.value * PT_PER_CM : +inp.value;
        inp.value = conv(pt, true);
      }
    });
    const font = h('select', {}, h('option', { value: 'Arial' }, 'Arial'), h('option', { value: 'Helvetica' }, 'Helvetica'), h('option', { value: 'Times New Roman' }, 'Times New Roman'));
    font.value = /helvetica/i.test(src.labelFont) ? 'Helvetica' : /times/i.test(src.labelFont) ? 'Times New Roman' : 'Arial';
    body.append(h('div', { class: 'field' }, h('label', {}, '字体'), font));
    const nameInp = h('input', { type: 'text', value: base?.custom ? base.name : `${src.name}（修改）` });
    body.append(h('div', { class: 'field' }, h('label', {}, '另存为名称'), nameInp));
    const err = h('div', { class: 'err' });
    body.append(h('p', { class: 'hint' }, '“应用”改整个文档的样式；“保存为自定义样式”加入样式列表。'), err);
    const collect = () => {
      const s = makeStyle(src);
      for (const [k, { inp, isLen }] of Object.entries(inputs)) {
        const val = parseFloat(inp.value);
        if (!(val > 0)) { err.textContent = '请填写大于 0 的数值'; return null; }
        s[k] = isLen && unit.v === 'cm' ? val * PT_PER_CM : val;
      }
      s.labelFont = font.value; s.captionFont = font.value;
      s.name = nameInp.value.trim() || '自定义样式';
      s.id = base?.custom ? base.id : 'custom';
      return s;
    };
    const btns = [{ label: '取消' }];
    if (base?.custom) btns.push({ label: '删除此样式', run: () => { deleteCustomStyle(base.id); this.toast('已删除自定义样式', 'ok'); return true; } });
    btns.push({ label: '保存为自定义样式', run: () => { const s = collect(); if (!s) return false; const saved = saveCustomStyle({ ...s, id: base?.custom ? base.id : undefined }); this.toast(`已保存「${saved.name}」`, 'ok'); this.refresh(); return true; } });
    const toSel = !!opts.toSel && this.ed.hasSelection();
    btns.push({ label: '应用到整个文档', primary: !toSel, run: () => { const s = collect(); if (!s) return false; app.applyStyleToDoc(s); return true; } });
    if (toSel) btns.push({ label: '仅应用到选中结构', primary: true, run: () => { const s = collect(); if (!s) return false; app.applyStyleToSelection(s); return true; } });
    this.openModal('样式参数', body, btns);
  }

  showPeriodicTable() {
    const grid = h('div', { class: 'ptable' });
    const cells = new Map();
    for (const [sym, period, group] of PERIODIC_LAYOUT) cells.set(`${period}-${group}`, sym);
    for (let p = 1; p <= 10; p++) {
      if (p === 8) { grid.append(h('div', { class: 'gap' })); continue; }
      for (let g = 1; g <= 18; g++) {
        const sym = cells.get(`${p}-${g}`);
        if (!sym) { grid.append(h('span')); continue; }
        const b = h('button', { type: 'button', title: sym, style: { color: elementColor(sym) } }, sym);
        b.addEventListener('click', () => { this.closeModal(); this.ed.setTool({ kind: 'atom', el: sym }); this.syncTool(); this.toast(`元素 ${sym}：单击原子替换，单击空白处放置`, 'info'); });
        grid.append(b);
      }
    }
    this.openModal('元素周期表', grid, [{ label: '关闭' }], { wide: true });
  }

  showShortcuts() {
    const rows = [
      ['绘图', ''],
      ['单击空白 / 原子', '放置键，或从原子延伸一根键（自动选择锯齿方向）'],
      ['拖动', '画任意方向的键（15° 吸附；Alt 自由角度，Shift 自由长度）'],
      ['单击已有键', '单键 → 双键 → 三键；双键工具点双键切换偏置位置'],
      ['悬停原子 + 按键', 'C N O S P F H 换元素；L = Cl，B = Br，I = I；+ / − 电荷；. 自由基'],
      ['未成对电子', RADICAL_TIP + '不同原子上各标一个点不能确定整个分子的自旋多重度。'],
      ['悬停原子 + Enter', '编辑标签（如 OMe、CO2Et、NHBoc、R1、CH2OH）'],
      ['悬停键 + 按键', '1 / 2 / 3 键级；W 实楔、H 虚楔、D 虚键、Y 波浪'],
      ['工具切换', 'V 选择 · E 擦除 · 1/2/3 键 · W/H 楔形 · Z 链 · B 苯环 · 4–8 环 · T 文字 · A 箭头'],
      ['选择', ''],
      ['框选 / 套索', '选择工具格子右下角换方式（V 用上次的方式）；Shift 增选，Esc 取消套索'],
      ['拖动选中内容', '从选中的原子、键，或选框里面、边上拖动，整体移动'],
      ['编辑', ''],
      ['Ctrl+Z / Ctrl+Y', '撤销 / 重做'],
      ['Ctrl+C', '复制为图片（EMF 矢量 + PNG），可直接粘贴到 Word / PPT'],
      ['Ctrl+J', '复制为可编辑对象：粘贴到 Word / PPT 后双击，回到 OpenDraw 修改'],
      ['Ctrl+V', '粘贴结构；剪贴板是 SMILES 或 MOL 文本时自动识别'],
      ['Ctrl+D', '再制选中内容'],
      ['Delete', '删除选中内容或鼠标下的对象'],
      ['方向键', '微移选中内容（Shift 加大步长）'],
      ['Ctrl+Shift+K', '整理结构（重新排布坐标）'],
      ['Ctrl+Shift+H / V', '水平 / 垂直翻转'],
      ['视图', ''],
      ['Ctrl+滚轮', '以光标为中心缩放'],
      ['滚轮 / Shift+滚轮', '上下 / 左右平移'],
      ['空格 + 拖动，或中键拖动', '平移画布'],
      ['Ctrl+0 / Ctrl+1', '适合窗口 / 实际大小'],
      ['结构命名', ''],
      ['Ctrl+K　命名工作台', '对照中英文名称，按名称或分子式筛选。可逐项或批量插入名称，也可导出 TSV 表格。未选中结构时检查整个画布。'],
      ['结构 → 生成中文名称 / 生成英文名称', '将名称放在结构下方。修改结构后，请重新生成已过期的名称。'],
      ['离子与盐', '单独选中带电组分可查看离子名称。命名盐时，请将配平的组分归为同一条记录。'],
      ['生化专用名', '支持部分糖、氨基酸、肽、核苷和核苷酸。请标明必要的立体构型及电荷。'],
      ['命名范围', '支持常见有机物、部分无机物、材料分子和单核配合物。超出范围时显示原因。用于发表前，请核对结构、位次和立体构型。'],
      ['数据', ''],
      ['配位构型', '从供体向金属画配位键。在完整记录的 OPENDRAW_COORD_GEOMETRY 字段中声明构型。' + COORD_GEOMETRY_TIP],
      ['分子信息与分组', '归组让多个结构共用记录名和数据字段；拆分时各保留一份。清空名称和数据只清除这些记录信息，保留结构和画布上的系统命名文字'],
      ['记录名、数据字段', '记录名写在 MOL / SDF 的第一行，字段写成 SDF 的 > <字段名> 数据项；清空字段名即删除该字段（可撤销）'],
      ['字段值', 'Enter 换行，Ctrl+Enter 完成'],
    ];
    const tbl = h('table', { class: 'keys' });
    for (const [a, b] of rows) {
      if (!b) { tbl.append(h('tr', {}, h('td', { colspan: 2, style: { color: 'var(--graphite)', fontWeight: 600, paddingTop: '10px' } }, a))); continue; }
      tbl.append(h('tr', {}, h('td', {}, a), h('td', {}, b)));
    }
    this.openModal('快捷键与操作', tbl, [{ label: '知道了', primary: true }], { wide: true });
  }

  async showManual() {
    const host = h('div', { class: 'od-guide' }, '正在打开手册…');
    this.openModal('图文使用手册', host, [{ label: '关闭' }], { wide: true });
    const owner = this.modal;
    owner.dlg.classList.add('manual-dialog');
    try {
      const [{ mountManual }, response] = await Promise.all([
        import('../guide/reader.js'), fetch('guide/manual.md'),
      ]);
      if (!response.ok) throw new Error();
      const source = await response.text();
      if (this.modal !== owner) return;
      mountManual(host, source, name => 'guide/' + name,
        text => backend.copyText(text, {systemOnly:true}));
    } catch {
      if (this.modal === owner) host.textContent = '无法加载手册。请打开程序目录中的 OpenDraw-Manual.html。';
    }
  }

  async showAbout() {
    const info = await backend.appInfo();
    const body = h('div', {},
      h('p', {}, 'OpenDraw — 化学结构式编辑器'),
      h('p', { class: 'hint' }, `版本 ${info?.Version || '1.0.43'}${RDK.rdkitVersion() ? `　·　RDKit ${RDK.rdkitVersion()}` : ''}${info?.WebView ? `　·　WebView2 ${info.WebView}` : ''}`),
      h('p', { class: 'hint' }, '期刊样式参数来自 ACS、RSC、Wiley、Nature、Thieme 公开的作者指南。化学计算（规范 SMILES、InChI、立体标记、结构整理）由 RDKit 提供。'));
    this.openModal('关于', body, [{ label: '第三方许可', run: () => { this.showLicenses(); return false; } }, { label: '关闭', primary: true }]);
  }

  async showLicenses() {
    let txt = '';
    try { txt = await (await fetch('licenses.txt')).text(); } catch { txt = '无法读取许可证文本。'; }
    const pre = h('pre', { class: 'license-text' }, txt);
    this.openModal('第三方组件许可', pre, [{ label: '关闭', primary: true }], { wide: true });
  }

  // ---------------------------------------------------------------- toasts
  pauseToasts(on) {
    for (const t of document.getElementById('toasts')?.children || []) t._modalPause?.(on);
    if (!on) this.queueToastLayout();
  }

  // Notices and empty-state text use the full canvas centre, independently of the floating inspector.
  placeToasts() {
    const wrap = document.getElementById('canvasWrap');
    const box = document.getElementById('toasts');
    if (!wrap || !box) return;
    const r = wrap.getBoundingClientRect();
    if (!(r.width > 0)) { box.style.removeProperty('--toast-cx'); box.style.removeProperty('--toast-maxw'); return; }
    const width = r.width;
    wrap.style.setProperty('--canvas-cx', `${width / 2}px`);
    const panel = document.getElementById('inspectorFloat')?.getBoundingClientRect();
    const shown = !document.getElementById('app').classList.contains('no-inspector');
    // The empty inspector normally ends above the actions. Don't squeeze or
    // move the guide on account of a panel that can't overlap its contents.
    const belowPanel = width >= 430 && panel?.bottom <= r.top + r.height / 2 - 58
      && panel.left >= r.left + width / 2 + 60;
    const guideWidth = shown && panel?.width && !belowPanel ? Math.min(width - 24, 2 * (panel.left - r.left - width / 2 - 12)) : width - 24;
    const freeWidth = panel && shown ? Math.max(1, Math.min(width, panel.left - r.left)) : width;
    const shiftGuide = guideWidth < 160 && freeWidth > guideWidth;
    wrap.style.setProperty('--empty-cx', `${shiftGuide ? freeWidth / 2 : width / 2}px`);
    wrap.style.setProperty('--canvas-empty-w', `${Math.max(1, shiftGuide ? freeWidth - 24 : guideWidth)}px`);
    box.style.setProperty('--toast-cx', `${Math.round(r.left + width / 2)}px`);
    box.style.setProperty('--toast-maxw', `${Math.max(1, Math.floor(width - 24))}px`);
    box.style.setProperty('--toast-maxh', `${Math.max(64, Math.floor(r.height - 24))}px`);
    this.queueToastLayout();
  }

  queueToastLayout() {
    cancelAnimationFrame(this.toastLayoutFrame);
    this.toastLayoutFrame = requestAnimationFrame(() => {
      const box = document.getElementById('toasts');
      if (!box || this.modal || !box.children.length) return;
      const notices = [...box.children], details = notices.map(t => t.querySelector('.toast-detail')).filter(Boolean);
      const available = parseFloat(box.style.getPropertyValue('--toast-maxh')) || innerHeight - 80;
      const headers = notices.reduce((n,t) => n + t.getBoundingClientRect().height - (t.querySelector('.toast-detail')?.getBoundingClientRect().height || 0), 0);
      const detailHeight = Math.max(48, Math.min(220, Math.floor((available - headers - 6 * (notices.length - 1)) / (details.length || 1))));
      box.style.setProperty('--toast-detail-h', `${detailHeight}px`);
    });
  }

  // Canvas notices wait during a modal. Errors reported while it is open belong
  // inside its scrolling body, leaving its confirmation buttons visible.
  toast(msg, kind = 'info', action = null, ms = 3200, { detail = '', dismiss = '', modal = null } = {}) {
    let box = document.getElementById('toasts');
    const inline = modal && this.modal === modal;
    if (inline) {
      box = this.modal.dlg.querySelector('.modal-notices');
      if (!box) {
        box = h('div', { class: 'modal-notices', 'aria-live': 'assertive' });
        this.modal.dlg.querySelector('.dbody').append(box);
      }
    }
    for (const o of [...box.children]) if (o._msg === msg) o.remove();
    // the message, and its buttons together on the right (they wrap below as
    // a group, never one by one)
    const acts = h('span', { class: 'toast-acts' });
    const t = h('div', { class: 'toast ' + (kind === 'err' ? 'err' : kind === 'ok' ? 'ok' : '') }, h('span', { class: 'toast-msg' }, msg), acts);
    t._msg = msg;
    // (UI-24-03: the whole notice takes the pointer – clicks, the wheel and
    // text selection on it never reach the canvas behind; the gaps between
    // notices still let them through, see app.css)
    t.addEventListener('wheel', (e) => { e.stopPropagation(); const sc = e.target.closest?.('.toast-detail'); if ((!sc || sc.scrollHeight <= sc.clientHeight) && box.scrollHeight <= box.clientHeight) e.preventDefault(); }, { passive: false });
    const btn = (label, run) => {
      const b = h('button', { type: 'button', class: 'toast-btn' }, label);
      b.addEventListener('click', () => run(b));
      acts.append(b);
    };
    // (ms 0: stays until closed; the pointer or the focus on a notice holds it)
    // (the pointer and the focus hold it each on their own: it goes when
    // neither does)
    let timer = 0, wait = ms, remaining = ms, expires = 0;
    const held = { pointer: false, focus: false, modal: !!this.modal && !inline };
    const isHeld = () => held.pointer || held.focus || held.modal;
    const stop = () => { if (timer) remaining = Math.max(0, expires - Date.now()); clearTimeout(timer); timer = 0; };
    const arm = () => { if (wait > 0 && !isHeld()) { expires = Date.now() + remaining; timer = setTimeout(() => { timer = 0; t.remove(); }, remaining); } };
    const later = (after) => { stop(); wait = remaining = after; arm(); };
    const hold = (what, on) => { held[what] = on; if (isHeld()) stop(); else if (wait > 0) { if (what === 'modal') arm(); else later(Math.max(wait, 4000)); } };
    t._modalPause = (on) => { hold('modal', on); if (on) { held.pointer = false; held.focus = false; } };
    t.addEventListener('mouseenter', () => hold('pointer', true));
    t.addEventListener('mouseleave', () => hold('pointer', false));
    t.addEventListener('focusin', () => hold('focus', true));
    t.addEventListener('focusout', (e) => { if (!t.contains(e.relatedTarget)) hold('focus', false); });
    if (action) for (const item of Array.isArray(action) ? action : [action]) {
      btn(item.label, () => { t.remove(); item.run(); });
    }
    // detail: text, or rows [{ text, locate }] – 定位 shows what a row is about
    const detailEl = () => {
      if (!Array.isArray(detail)) return h('div', { class: 'toast-detail' }, detail);
      const d = h('div', { class: 'toast-detail rows' });
      for (const r of detail) {
        const row = h('div', { class: 'toast-row' }, h('span', {}, r.text));
        if (r.locate) {
          const b = h('button', { type: 'button', class: 'toast-link' }, '定位');
          b.addEventListener('click', () => { r.locate(); if (wait > 0) later(30000); });
          row.append(b);
        }
        d.append(row);
      }
      return d;
    };
    if (detail && (!Array.isArray(detail) || detail.length)) btn('详情', (b) => { b.remove(); t.append(detailEl()); if (wait > 0) later(30000); (t.querySelector('.toast-link') || t.querySelector('.toast-btn'))?.focus(); });
    if (dismiss) btn(dismiss, () => t.remove());
    box.append(t);
    later(action || detail ? ms : kind === 'err' ? Math.max(ms, 5000) : ms);
    return t;
  }

  toastRdkit() {}
}

export { STYLE_KEYS, PRESETS, atomKind, formulaText, fmt, PX_PER_PT };
