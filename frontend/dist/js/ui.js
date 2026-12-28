import {numericField,numberValue,syncNumber} from './numeric-field.js';
import {formatPicker,groupFormats} from './format-picker.js';
import {loneDative,dativeWarning,convertLabel,convertDative,inlineArrowOffer,reverseBend} from './arrow-intent.js';
import { ionizationView } from './ionization-view.js';
import { showConformers } from './conformer-view.js';
import { showOrbitals } from './orbital-view.js';
import {originalBlock,sourceItems,projectionReview} from './projection-review.js';
import { askOfficeOptions } from './office-copy.js';
import { showImageImport } from './image-import.js';
import { showLibrary } from './library-view.js';
import {showReactionLibrary} from './reaction-library.js';
import { showHistory } from './document-history-view.js';
import { showReactionTemplates } from './reaction-template-view.js';
import { showPlan } from './route-plan-view.js';
import { showRouteReview } from './route-review-view.js';
import { yieldAlerts } from './yield-status.js';
import { formatCommands } from './format-brush.js';
import { publicationWindow } from './publication.js';
import { showNotebook } from './notebook-view.js';
import { numberCompounds } from './compound-records.js';
import { alignSeries, reviewDuplicates } from './series-compare.js';
import { showDifference } from './structure-difference-view.js';
import { showEnumeration } from './enumeration-view.js';
import {showPolymer,insertPolymer} from './polymer-designer.js';
import {buildPolymer} from './polymer-sources.js';
import { showRepeat,repeatInspector } from './polymer-view.js';
import { showReplacement, showGeneration } from './series-design.js';
import {seriesDesk} from './series-desk.js';
import {viewObjects} from './object-guards.js';
import {chooseLayout} from './layout-choices.js';
import {replaceControl} from './live-route.js';
import { armBranch, sideOptions, cleanBranches } from './branch-edit.js';
import {aboutBody,versionLabel} from './about.js';
import { compatibleCopy, parseDrawingText } from './native-file.js';
import { inspectorScope } from './composition-scope.js';
import { showRatio } from './composition-view.js';
import { showConditions, conditionArrow, captionCommands } from './conditions.js';
import {batchArrows} from './condition-batch.js';
import { liveInspector,canOfferArrow } from './live-inspector.js';
import {rdSteps} from './reaction-rdf.js';
import { scopeRxn } from './rxn-output.js';
import { applyAppearance, elementToolInk } from './appearance.js';
import { tr, shortcut, language, languages, chooseLanguage, paren, quoted, colon, listSep, commaSep, clauseSep, gap, wordSpace } from './i18n.js';
import { hasInchi, prepareInchi } from './inchi-input.js';
// User interface: menus, palette, inspector, style switcher, dialogs.

import { icon } from './icons.js';
import { commandIcon, copyIcon } from './command-icons.js';
import { showZoom, startZoomBox } from './workspace.js';
import { showCommandSearch } from './command-search.js';
import { showReplaceText } from './caption-replace.js';
import { SOLVATE_FIELD, SOLVENTS, isSolvateField, parseSolvate, recordSolvate, MAX_SOLVATE_COMPONENTS, conflictingSolvateRecord, solvateConflictReason } from './solvate.js';
import { namingInput } from './namer.js';
import { showAnalysis,tabular } from './analysis.js';
import {showNmrSeries} from './nmr-series-view.js';
import { showSpectra } from './spectroscopy.js';
import { showReaction } from './reaction-view.js';
import { showSeries } from './series-view.js';
import { showStructureGrid } from './structure-grid-view.js';
import { objectPalette, objectMenu, abbreviationMenu, showNicknames, graphicFields, graphicTitle, lookFields, lonePairField } from './object-ui.js';
import { showHotkeys, elementShortcuts, atomShortcutHelp } from './hotkeys.js';
import { showReactionLayout } from './reaction-arrange-view.js';
import {canPlacePivot,pivotMode,chosenPivot,resetPivot} from './rotation-pivot.js';
import {joinAction} from './join-view.js';
import {rotationCommand,rotationStrip,showRotation,repeatTurnCommand} from './orientation-view.js';
import { showPrint } from './print.js';
import { showErrors } from './errors.js';
import { isStepArrow } from './rigid-units.js';
import { canTilt, changeTilt, selectionTilt, setTiltMode } from './perspective-edit.js';
import { graphicAtoms } from './graphics.js';
import { showNamingWorkbench, EXACT_MASS_TIP } from './naming-workbench.js';
import { solventInComponent } from './naming.js';
import { DECLARATION_FIELDS, declaredScopes, declarationExportReason } from './record-declarations.js';
import { PT_GEOMETRY_FIELD, COORD_GEOMETRY_FIELD, coordOptions, geometryMark, touchesPtGeometry, geometryExportReason } from './pt-geometry.js';
import {normalizeArtwork} from './artwork.js';
import {readWorkspace,rememberVisibility,syncDock,workspaceItems,prepareMenus,decorateQuickbar,refreshQuickbar} from './workspaces.js';
import {printSize} from './print-size.js';
import { allStyles, presetById, makeStyle, matchPreset, saveCustomStyle, deleteCustomStyle, safeFontName, STYLE_KEYS, PRESETS, NUM_RANGE, metrics as drawingMetrics,styleEquals,fullWidthCm,maxWidthCm,figureWidthClass } from './styles.js';
import { captionFonts } from './caption-editor.js';
import { Doc, recordName, fieldKey, fieldValue, recordConflicts, mergeRecordData, sourceKey, MAX_FIELDS, MAX_RECORD_NAME, MAX_ATOM_LABEL } from './model.js';
import { buildScene, doublePosition } from './render.js';
import { selectionInk } from './arrange.js';
import {svgFonts,svgSubstitution,svgWithFont} from './svg-outline.js';
import { svgDocument, itemsToSvg } from './svgout.js';
import { emfMetricPt } from './emf.js';
import {shareableRecords} from './cdxml-records.js';
import {guideCommands} from './ruler-guides.js';
import {atomDataPanel} from './atom-data-view.js';
import {hasQuery,cdxQueryReason} from './cdx-details.js';
import {exchangeCheck,exchangeReport} from './exchange-view.js';
import { preflight, inspectMarks } from './preflight.js';
import { summarize, formulaHtml, formulaText, displayFormula, analyze, atomKind, unsaturation, hrmsIons, hrmsText, eaText, eitherPlainReason } from './chem.js';
import { identifiers, applyLabels, labelEditText } from './io.js';
import { cdxmlCheckText, legacyCdxmlText } from './cdxml-reader.js';
import { replaceElement } from './element-edit.js';
import { exportScope, exportGeometry, sdfEntries, checkSdfPreview, makeMol, singleRecord, molStyleLosses, styleLossText, openStereoGroupChecks, stereoGroupNote } from './exporter.js';
import { TEMPLATE_GROUPS } from './templates.js';
import { loadUserTemplates, addUserTemplate, removeUserTemplate, restoreUserTemplate, templateFromAtoms, defaultAttach } from './usertemplates.js';
import { tplFusion, dressTplAtom, dressTplRings } from './layout.js';
import { PERIODIC_LAYOUT, elementColor, MAX_ISO } from './elements.js';
import { backend } from './backend.js';
import { recoveryTime } from './recovery.js';
import { namePreview } from './name-preview.js';
import {stereoPair} from './stereo-axes.js';
import {showAxis} from './axis-editor.js';
import { NameReader } from './opsin.js';
import * as RDK from './rdkit.js';
import { staleRecords, staleParts, userEdited, trackedProp, nameStale } from './identity.js';
import { escapeHtml, fmt, ptToCm, PX_PER_PT, debounce, PT_PER_CM, trimNum, clamp } from './util.js';

// generated names out of date, in a few words: '2 个名称与当前结构不一致'
function staleHead(n, states) {
  const s = new Set(states);
  if (s.size === 1 && s.has('gone')) return tr('{0} 个名称对应的结构已删除。', n);
  if (s.size === 1 && s.has('rules')) return tr('{0} 个名称按旧版规则生成。', n);
  return tr('{0} 个名称与当前结构不一致。', n);
}

// why generated names are out of date (nameStale states), one sentence
function staleWhy(states) {
  const s = new Set(states);
  if (s.size === 1 && s.has('gone')) return tr('对应的结构已删除。');
  if (s.size === 1 && s.has('rules')) return tr('名称受已修订的旧版规则影响，请按当前结构重新生成。');
  if (!s.has('rules')) return s.has('gone') ? tr('对应结构已更改或删除，请核对名称。') : tr('结构已更改，原名称已过期。');
  return tr('结构已改动、已删除，或名称受已修订的旧版规则影响。');
}

const MIXED = Symbol('mixed');
// the common value of f over a list, or MIXED
const common = (list, f) => {
  if (!list.length) return MIXED;
  const v0 = f(list[0]);
  return list.every((x) => f(x) === v0) ? v0 : MIXED;
};

const SAMPLE = { atoms: [['C', 1.212, 2.567], ['C', 1.212, 1.567], ['N', 0.346, 1.067], ['C', 0.346, 0.067], ['O', 1.212, -0.433], ['C', -0.52, -0.433], ['C', -1.386, 0.067], ['C', -2.252, -0.433], ['C', -2.252, -1.433], ['O', -3.118, -1.933], ['C', -1.386, -1.933], ['C', -0.52, -1.433], ['C', 2.078, 1.067], ['O', 2.078, 0.067], ['O', 2.944, 1.567]], bonds: [[1, 0, 1, 'hashw'], [1, 2, 1, ''], [2, 3, 1, ''], [3, 4, 2, ''], [3, 5, 1, ''], [5, 6, 2, ''], [6, 7, 1, ''], [7, 8, 2, ''], [8, 9, 1, ''], [8, 10, 1, ''], [10, 11, 2, ''], [1, 12, 1, ''], [12, 13, 2, ''], [12, 14, 1, ''], [11, 5, 1, '']] };

// Only real symbols outside the built-in slots can be remembered as the
// extra periodic-table choice. Never interpolate arbitrary settings as SVG.
const extraElement = symbol => typeof symbol === 'string' &&
  !['C', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'H', 'B'].includes(symbol) &&
  PERIODIC_LAYOUT.some(([el]) => el === symbol);
function menuElement(symbol) {
  const ink = symbol === 'C' || symbol === 'H' ? '' : elementColor(symbol);
  const css = ink ? ` style="color:${elementToolInk(ink)};--dark-element:${elementToolInk(ink,true)}"` : '';
  return `<span class="mi-el"${css}>${symbol}</span>`;
}

const recoveryHint=()=>tr('关闭前会尝试备份。可在“{0}”查看已有备份。',
  [tr('文件'),tr('历史与恢复'),tr('恢复未保存的绘图…')].join(' → '));

function h(tag, attrs = {}, ...kids) {
  if(tag==='input'&&attrs.type==='number')return numericField(h,attrs);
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
// Only built-in presets use the locale catalogue. A user's style can have
// any name, even one identical to an application label.
const presetTitle=p=>p?.custom?p.name:tr(p?.name);
const presetDescription=p=>p?.custom && p.desc !== '用户自定义样式' ? p.desc:tr(p?.desc);
const FIELD_NAMES = [['Compound_ID', '化合物编号'], ['CAS', 'CAS 号'], ['Batch', '批号'], ['Source', '来源'], ['Yield', '收率'], ['Purity', '纯度'], ['MP', '熔点'], ['Appearance', '外观'], ['Rf', 'Rf 值'], ['Reference', '文献'], ['Notes', '备注']];
FIELD_NAMES.push(...Object.entries(DECLARATION_FIELDS));
FIELD_NAMES.push([SOLVATE_FIELD, '结晶溶剂与主体的比例，如 water 1/2 或 water 1; ethanol 1']);
FIELD_NAMES.push([PT_GEOMETRY_FIELD, '二氨二卤合铂(II)的方平面几何：cis（顺式）或 trans（反式）']);
FIELD_NAMES.push([COORD_GEOMETRY_FIELD, '单核配位构型，含 delta（Δ）和 lambda（Λ）']);
const COORD_GEOMETRY_TIP = '按已知构型填一项，程序不从平面图推断。delta（Δ）和 lambda（Λ）仅适用于受支持的单核六配位结构，且须有三个相同的双齿配体。两种单齿配体组成的方平面 MA₂B₂ 用 square-cis 或 square-trans，八面体 MA₄B₂ 用 oct-cis 或 oct-trans，MA₃B₃ 用 fac 或 mer。';
const RADICAL_OPTIONS = ['无', '1 个未成对电子', '2 个未成对电子'];
const RADICAL_TIP = '1 个点表示 1 个未成对电子（二重态），同一原子上的 2 个点表示三重态。孤对电子请用“孤对电子”工具，单重态不标点。';
const MR = '<i>M</i><sub>r</sub>';
const RELATIVE_MASS_TIP = '相对分子质量，无量纲。标记原子按指定同位素计算，其余按平均原子量计算。';
function fieldNameList() {
  const id = 'sdf-field-names';
  if (!document.getElementById(id)) document.body.append(h('datalist', { id }, ...FIELD_NAMES.map(([v, l]) => h('option', { value: v, label: tr(l) }))));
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

// a section summary as unbreakable phrases: space stays between them (a line
// may break there); "、" stays at the end of the phrase before it
// 标点留在前一段末尾，空格放在两段之间，换行只发生在空格处
function phrases(list, sep) {
  const items = list.filter(Boolean), mark = sep.trimEnd(), space = sep.slice(mark.length);
  return items.flatMap((x, i) => {
    const part = h('span', { class: 'ph' }, i < items.length - 1 ? x + mark : x);
    return i && space ? [space, part] : [part];
  });
}

// the diagnosis's statuses and results, as the dialog words them
const DIAG_WORD = { pass: '通过', fail: '未通过', unconfirmed: '未确认', skipped: '未执行', inferred: '推断', info: '参考' };
const DIAG_RESULT = { pass: '全部通过。', fail: '有未通过的项目。', unconfirmed: '未发现失败项。部分项目未确认或未执行。', stopped: '诊断已停止，结果不完整。' };
function diagText(st) {
  const lines = [tr('OpenDraw Word / PPT 诊断（{0} – {1}）', st.Started || '', st.Ended || ''), tr(DIAG_RESULT[st.Result]) || st.Result, ''];
  for (const it of st.Items || []) lines.push(`[${tr(DIAG_WORD[it.Status]) || it.Status}] ${it.Name}`);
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
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(tr('未收到停止确认，可以重试；诊断可能仍在清理。'))), 8000); }),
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
  if (rec.src.nameAuto) return stale ? tag(tr('待更新'), tr('按旧结构查询得到的名称，与当前结构不符；导出时不写入'), true) : tag(tr('查询'), tr('按结构在 PubChem 查询得到；结构改动后会标为待更新'));
  if (stale && nameUnsure(rec)) return tag(tr('待确认'), tr('名称来自导入的文件，来源不明；结构已修改，请确认是否仍适用'), true);
  if (rec.src.via === 'user' || rec.src.via === 'lookup') return tag(tr('手填'), tr('手动输入的名称，结构改动不影响它'));
  return null;
}

const CHECK_SHORT = {
  'nh-guess': 'N–H 位置由程序推断',
  'rdkit-kekule': '无法确定 N–H 位置',
  '3d': '三维坐标已投影到平面',
  sgroups: '部分 S-group 信息未保留',
  'stereo-groups': '混合 / 相对立体分组',
  cdxml: '部分内容有简化',
};
// Retained groups have stable numeric identities, including in older
// drawings whose import note also contains the original language's counts.
export function retainedStereoNotice(doc, groups) {
  let and = false, or = false;
  for (const ids of groups) for (const id of ids) {
    const g = doc.atoms.get(id)?.mdlRelative;
    if (g > 0) and = true;
    if (g < 0) or = true;
  }
  return and === or ? tr('已保留立体分组') : and ? tr('已保留混合立体分组') : tr('已保留相对构型分组');
}
function stereoCheckSummary(doc, atoms) {
  const groups = new Set(atoms.map(id => doc.atoms.get(id)?.mdlRelative).filter(Boolean));
  const and = [...groups].filter(g => g > 0).length, or = groups.size - and;
  return [and ? tr('混合（AND）{0} 组', and) : '', or ? tr('相对构型（OR）{0} 组', or) : ''].filter(Boolean).join(listSep());
}
// Only a legacy CDXML record containing text from a different locale needs
// more dictionaries. Resolve them once per dialog, for the list and the
// complete exported table (including records outside the visible 200).
function legacyCheckTranslator() {
  let dictionaries;
  return async (text) => {
    dictionaries ??= Promise.all(Object.keys(languages)
      .filter(code => code !== 'zh-CN' && code !== language())
      .map(async code => {
        try { return (await import('../locales/' + code + '.js')).default; }
        catch { return null; }
      }));
    for (const pack of await dictionaries) {
      if (!pack) continue;
      const translated = legacyCdxmlText(text, pack);
      if (translated) return translated;
    }
    return text;
  };
}
function checkText(it, nFocus, doc, atoms) {
  if (it.kind === 'nh-guess') return tr('N–H 的位置是推测的{0}：文件用芳香键表示，未注明 H 在哪个 N 上，请核对互变异构体。', nFocus ? wordSpace() + tr('（相关的 N 已圈出）') : '');
  if (it.kind === 'rdkit-kekule') return tr('无法确定 N–H 的位置，已按化学引擎的解释读入：H 可能缺失或位置不对，请核对分子式。');
  if (it.kind === 'cdxml') return cdxmlCheckText(it);
  if (it.kind === '3d') return it.source3d ? tr('画布显示二维投影，图稿保留原始三维结构。') : tr('三维投影可能丢失立体信息。请保留原件，导出前核对构型。“整理结构”仅调整排布。');
  if (it.kind === 'stereo-groups' && it.retained) return tr('已保留{0}。这些楔键无法确定唯一立体异构体，普通 SMILES、标准 InChI 和绝对构型名称不可用。', stereoCheckSummary(doc, atoms) || tr('混合或相对立体分组'));
  if (it.kind === 'stereo-groups') return tr('文件里的增强立体分组没有保留{0}{1}：这些中心原是混合或相对构型，这里只剩楔键，导出、查询时会被当作确定的绝对构型，请核对。', it.text ? paren(it.text) : '', nFocus ? tr('，涉及的手性中心已圈出') : '');
  return tr('{0}S-group 未导入，导出文件将缺少此信息{1}。', it.text ? tr('{0} 类 ', it.text.split(/\s*[,、]\s*/).join(listSep())) : '', nFocus ? wordSpace() + tr('（涉及的原子已圈出）') : '');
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
function sdfPreview(doc, only, entries, version,atomData) {
  if (!entries.length) return { blocked: true, size: tr('没有可导出的结构'), info: tr('文字和箭头不写入 SDF。') };
  const sources = new Set([...only.atoms].map(id => doc.atoms.get(id)?.rec).filter(id => doc.records.has(id)));
  const loose = entries.filter(e => !e.rec).length;
  const cjk = /^(zh|ja)/.test(language()), sep = listSep();
  const count = sources.size === 1 ? tr('1 条记录') : sources.size && tr('{0} 条记录', sources.size);
  const input = [count, loose && tr('{0} 个未归组结构', loose)].filter(Boolean).join(sep);
  const written = new Set(), dropped = new Set();
  let names = 0, fields = 0, nameDropped = false;
  try {
    if (conflictingSolvateRecord(doc, only.atoms)) throw new Error(tr(solvateConflictReason));
    checkSdfPreview(doc, entries, version,atomData);
    for (const e of entries) {
      if (e.name.trim()) names++;
      else if (e.rec?.name.trim()) nameDropped = true;
      const keys = new Set(e.props.map(([k]) => fieldKey(k)).filter(Boolean));
      if (keys.size) fields++;
      for (const key of keys) written.add(key);
      for (const [key] of e.rec?.props || []) if (!keys.has(key)) dropped.add(key);
    }
  } catch (error) {
    return { blocked: true, size: tr('输入 {0}，当前设置无法导出 SDF', input), info: error.message };
  }
  const list = keys => {
    const labels = keys.size <= 3 ? [...keys].join(sep) : '';
    return labels && labels.length <= 24 ? labels : tr('共 {0} 种', keys.size);
  };
  const notes = [];
  if (nameDropped) notes.push(names ? tr('部分记录名不写入。') : tr('原记录名不写入。'));
  if (written.size) notes.push(tr('写入字段 {0}。', list(written)));
  if (dropped.size) notes.push(tr('{0}省略字段 {1}。', [...dropped].some(k => written.has(k)) ? tr('部分条目') : '', list(dropped)));
  if(only.texts?.size||only.arrows?.size)notes.push(tr('文字和箭头不写入 SDF。'));
  const simple=!nameDropped&&!dropped.size&&!fields&&entries.length===sources.size+loose;
  return {
    size: simple?(entries.length===1?tr('1 条记录'):tr('{0} 条记录',entries.length)):tr('输入 {0} → 输出 {1} 条，{2} 条有记录名，{3} 条有数据字段', input, entries.length, names, fields),
    info: notes.map(note => note.trim()).join(cjk ? '' : ' '),
  };
}

// an icon as an element (for flex rows, where a wrapping span would collapse)
const svgIcon = (name) => h('span', { html: icon(name) }).firstElementChild;

// Modifier help is on the perspective control and in the manual.
const tiltHelp=()=>[tr('拖动调整结构透视'),tr('Shift 限定方向，Alt 微调，Esc 取消')].join('\n');
const doubleOptions=()=>[[doublePosition.Auto,tr('自动')],[doublePosition.Center,tr('居中')],
  [doublePosition.Left,tr('左')],[doublePosition.Right,tr('右')]];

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
    this.views=readWorkspace();
    syncDock(this,true);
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
    // A new drawing gesture ends an earlier passive success notification.
    // Keep errors, warnings, undo and other actionable notices available.
    this.ed.svg.addEventListener('pointerdown',()=>{
      for(const node of document.querySelectorAll('#toasts .brief'))node._retire?.();
    });
    if (wrap && typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => this.placeToasts());
      observer.observe(wrap);
      const panel = document.getElementById('inspectorFloat');
      if (panel) observer.observe(panel); // constrain guide width, never move its centre
    }
    new MutationObserver(() => this.queueToastLayout()).observe(document.getElementById('toasts'), { childList: true, subtree: true });
    // A menu can cover canvas notices on compact screens. Keep their
    // remaining time until the last menu (including submenus) closes.
    const popups = document.getElementById('popups');
    new MutationObserver(() => {
      for (const t of document.getElementById('toasts').children) t._popupPause?.(popups.childElementCount > 0);
    }).observe(popups, { childList: true });
    window.addEventListener('resize', () => this.placeToasts());
    this.placeToasts();
    document.getElementById('emptyState').addEventListener('click', (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'draw') {
        // a drawing tool (the bond, unless one is chosen already), the
        // keyboard on the canvas, and the middle of the canvas cleared
        if (['select', 'erase'].includes(this.ed.tool.kind)) { this.ed.setTool({ kind: 'bond', variant: 'single' }); this.syncTool(); }
        this.beginDrawing();
        this.ed.svg.focus({ preventScroll: true });
      }
      if (act === 'benzene') { this.ed.setTool({ kind: 'ring', size: 6, aromatic: true }); this.syncTool(); this.placeAtCenter(); this.ed.svg.focus({preventScroll:true}); }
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
    if(save)rememberVisibility(this,hidden);
    this.insToggle.title = hidden ? tr('显示属性面板') : tr('隐藏属性面板');
    this.insToggle.setAttribute('aria-pressed', String(!hidden));
    this.insToggle.setAttribute('aria-controls', 'inspectorFloat');
    this.placeToasts();
    if (save) { this.app.settings.inspectorHidden = hidden; this.live?.refresh(); refreshQuickbar(this); this.app.saveSettings(); this.layoutTopbar(); if (!hidden) this.refresh(); }
  }

  placeAtCenter() {
    const ed = this.ed;
    const c = ed.viewCenterDoc();
    ed.drag = { kind: 'tpl', start: c, moved: false, hit: null };
    ed.finishTemplate(ed.drag, c);
    ed.drag = null;
    ed.requestRender();
  }

  setDesktop(d) {
    this.desktop = d;
    if (d) backend.setDialogLanguage(language());
    this.updateCopyButton();
  }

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

  updateEmbedStatus() {
    const em=this.embed, label=this.embedStatus;
    if(!em||!label?.isConnected||em.broken||em.orphaned)return;
    const note=em.writing?tr('正在更新文档…'):em.manualReview?tr('核对后更新文档'):this.app.dirty?tr('关闭时自动更新'):
      em.updated?tr('已更新，请在 Office 中保存文档'):tr('关闭时自动更新');
    if(label.textContent!==note)label.textContent=note;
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
    const doc = (em.hostDoc || '').split(/[\\/]/).pop().trim() || em.hostApp || tr('Office 文档');
    const b = (label, run, primary = false) => {
      const el = h('button', { type: 'button', class: 'btn small' + (primary ? ' primary' : '') }, label);
      el.addEventListener('click', run);
      return el;
    };
    // only the document name shortens; what closing does always stays readable
    const text = (note) => h('span', { class: 'eb-text' },
      h('span', { class: 'eb-doc', title: doc }, doc), h('span', { class: 'eb-what' }, tr(' 中的结构式')), h('span', { class: 'eb-note' }, note));
    bar.classList.toggle('warn', em.orphaned || em.broken);
    if (em.orphaned) {
      bar.append(h('span', { class: 'eb-text' }, h('span', { class: 'eb-note' }, tr('连接已断开，无法更新文档。请另存文件。'))), b(tr('另存为…'), () => app.saveAs(), true),
        b(tr('关闭提示'), () => { em.noticeDismissed = true; this.renderEmbedBar(); }));
      return;
    }
    if (em.broken) {
      bar.append(text(em.privateData?tr('对象含有独立图稿数据，未写回 Office。请另存一份。'):tr(' · 原始数据读取失败，已保留原文档').replace(/^\s*·\s*/,'')), b(tr('另存一份…'), () => app.saveCopyAs()), b(tr('关闭'), () => app.closeEmbedded(false)));
      return;
    }
    const update=b(tr('更新文档'), () => app.updateEmbedded(), true);
    update.title=tr('更新文档')+shortcut(' (Ctrl+S)');
    bar.append(text(''),update,b(tr('放弃修改并关闭'), () => app.closeEmbedded(false)));
    this.embedStatus=bar.querySelector('.eb-note');
    this.embedStatus.setAttribute('role','status');
    this.updateEmbedStatus();
  }

  // Ctrl+J before OpenDraw is registered as the objects' editor (or another
  // copy of it is): 'register' | 'keep' | 'image' | 'cancel'. Enabling
  // changes this Windows user's settings – and, MachineToo, those for all
  // users (the reason in 详情).
  chooseOfficeData(options) { return askOfficeOptions(this,h,options); }

  askOleRegister(st) {
    const other = st.Registered && !st.Current && !st.Missing;
    const body = h('div', { class: 'olereg' });
    const why = st.MachineToo ? tr('OpenDraw 正以管理员权限运行，用户账户控制 (UAC) 已开启：以管理员权限运行的 Word 或 PowerPoint 可能无法读取当前用户设置，所以同时{0}全电脑关联。', other ? tr('修改') : tr('设置')) : '';
    if (other) {
      body.append(h('p', {}, tr('改用此版本打开？')),
        h('p', { class: 'hint' }, tr('已有对象也会改用此版本打开{0}。现在使用的是：', st.MachineToo ? tr('，对本机所有用户生效') : '')), h('p', { class: 'hint path' }, st.Path));
      if (why) body.append(this.oleDetails([why]));
      return this.openModal(tr('复制为可编辑对象'), body, [
        { label: tr('取消'), value: 'cancel' },
        { label: tr('保留原设置'), value: 'keep' },
        { label: tr('改用此版本'), value: 'register', primary: true },
      ], { cancelValue: 'cancel' });
    }
    body.append(h('p', {}, tr('启用后，可在 Word / PPT 中双击编辑结构式。{0}', st.MachineToo ? tr('对本机所有用户生效。') : tr('仅对当前用户生效。'))));
    if (st.Missing) body.append(h('p', { class: 'hint' }, tr('原关联程序已移除。')));
    body.append(this.oleDetails([
      why || tr('不需要管理员权限。'),
      tr('可在“文件 → 首选项… → Word / PPT 双击编辑…”中停用。'),
      st.Missing ? tr('原来启用的程序：{0}', st.Path) : '',
    ]));
    return this.openModal(tr('复制为可编辑对象'), body, [
      { label: tr('取消'), value: 'cancel' },
      { label: tr('只复制图片'), value: 'image' },
      { label: tr('启用并复制'), value: 'register', primary: true },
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
      let message = tr('可选择默认用 OpenDraw 打开的文件类型');
      if (showOle) {
        message = ole.ReadError ? tr('无法检查 Word / PPT 双击编辑设置')
          : !ole.Registered ? tr('Word / PPT 双击编辑尚未启用')
          : ole.Missing ? tr('Word / PPT 关联的程序已不存在') : tr('Word / PPT 双击编辑指向另一份 OpenDraw');
        actions.push({ label: tr('配置双击编辑…'), run: () => this.offerOleStartup() });
      }
      if (showFiles) actions.push({ label: tr('设置默认应用…'), run: () => this.showFileAssociations(true) });
      const notice = this.toast(message, 'info', actions, 12000, { dismiss: tr('关闭') });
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
      [tr('OpenDraw 文档（.chemdoc）'), ['.chemdoc']],
      [tr('MOL 结构（.mol）'), ['.mol']],
      [tr('SDF 结构集（.sdf、.sd）'), ['.sdf', '.sd']],
      [tr('SMILES 结构（.smi、.smiles）'), ['.smi', '.smiles']],
    ];
    const notice = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite' }, tr('正在检查默认应用…'));
    const body = h('div', { class: 'fileassoc' }, h('p', {}, first ? tr('让 .chemdoc 文档默认用 OpenDraw 打开。') : tr('选择要默认用 OpenDraw 打开的文件类型。')));
    const inputs = [], rows = [];
    groups.forEach(([label, exts], i) => {
      if (i === 1) body.append(h('p', { class: 'hint' }, tr('其他格式也用 OpenDraw 打开？（可选）')));
      const input = h('input', { type: 'checkbox', checked: i === 0, 'data-extensions': exts.join(',') });
      const status = h('span', { class: 'hint' }); inputs.push(input); rows.push({ exts, status });
      body.append(h('div', { class: 'fileassoc-row' }, h('label', {}, input, ' ', label), status));
    });
    const machine = h('input', { type: 'checkbox', disabled: true, 'data-all-users': 'true' });
    const machineHint = h('p', { class: 'hint' }, tr('正在检查…'));
    body.append(h('details', {}, h('summary', {}, tr('列表中没有 OpenDraw？')),
      h('label', {}, machine, tr(' 为所有用户登记此应用')), machineHint));
    body.append(h('p', { class: 'hint' }, tr('需要系统确认时，会直接打开设置页面。')), notice);
    let mine, busy = false, seq = 0, settingsOpened = false, lastState = null;
    const selected = () => inputs.filter(x => x.checked).flatMap(x => x.dataset.extensions.split(','));
    const current = () => this.modal === mine;
    const buttons = () => [...mine.dlg.querySelectorAll('.dfoot button')];
    const lock = (v) => { busy = v; if (current()) { buttons().slice(1).forEach(b => { b.disabled = v; }); inputs.forEach(x => { x.disabled = v; }); machine.disabled = v || !lastState?.CanRegisterMachine; } };
    const update = (st, checked = false) => {
      if (!current()) return;
      if (!st?.Supported) { lastState = null; notice.textContent = tr('当前环境无法检查 Windows 默认应用。'); return; }
      lastState = st;
      machine.disabled = busy || !st.CanRegisterMachine;
      if (!st.CanRegisterMachine) machine.checked = false;
      machineHint.textContent = tr('为所有用户登记需当前登录账户的管理员权限，程序须在本机受保护的目录中。默认应用仍需在 Windows 中确认。');
      for (const row of rows) {
        const types = row.exts.map(ext => st.Types?.find(x => x.Extension === ext));
        row.status.textContent = types.every(t => t?.Current && !t.Error) ? tr('已用当前程序打开') : types.some(t => !t || t.Error) ? tr('未能确认') : tr('尚未设为当前程序');
        row.status.title = types.map((t,i) => `${row.exts[i]}${colon()}${t?.Error || t?.Executable || tr('没有默认应用')}`).join('\n');
      }
      const exts = selected(), all = exts.length && exts.every(ext => st.Types?.some(t => t.Extension === ext && t.Current && !t.Error));
      notice.textContent = all ? tr('所选类型已默认用当前 OpenDraw 打开。') : checked ? tr('仍有类型未生效，可继续设置或稍后处理。') : tr('选择后单击“设置默认应用”。');
    };
    const read = async (checked = false) => {
      const ticket = ++seq;
      try { const st = await backend.fileAssociationStatus(); if (current() && ticket === seq) update(st, checked); }
      catch (e) { if (current() && ticket === seq) { lastState = null; notice.textContent = tr('无法检查：') + (e.message || e); } }
    };
    this.openModal(first ? tr('默认打开方式') : tr('文件默认打开方式'), body, [
      { label: first ? tr('暂不设置') : tr('关闭') },
      { label: tr('重新检查'), run: async () => { if (!busy) { lock(true); await read(true); lock(false); } return false; } },
      { label: tr('设置默认应用'), primary: true, run: async () => {
        if (busy) return false;
        const exts = selected(); if (!exts.length) { notice.textContent = tr('请至少选择一种文件类型。'); return false; }
        const allUsers = machine.checked && !!lastState?.CanRegisterMachine;
        lock(true); ++seq; buttons()[0].textContent = tr('关闭'); notice.textContent = tr('正在准备默认应用设置…');
        try {
          const st = await backend.configureFileAssociations(exts, allUsers);
          if (!current()) return false;
          update(st);
          if (!exts.every(ext => st?.Types?.some(t => t.Extension === ext && t.Current && !t.Error))) {
            await backend.openFileAssociationSettings(allUsers);
            if (current()) { settingsOpened = true; notice.textContent = tr('请在打开的页面选择 OpenDraw，返回后单击“重新检查”。'); }
          }
        } catch (e) { if (current()) notice.textContent = tr('未完成：') + (e.message || e); }
        finally { lock(false); }
        return false;
      } },
    ]);
    mine = this.modal;
    for (const input of inputs) input.addEventListener('change', () => {
      if (lastState) update(lastState, settingsOpened);
      else notice.textContent = tr('选择已更改，请重新检查默认应用。');
    });
    const onFocus = () => { if (settingsOpened && current() && !busy) read(true); };
    window.addEventListener('focus', onFocus);
    mine.onClose = () => { ++seq; window.removeEventListener('focus', onFocus); };
    read();
  }

  async readStartupOleStatus() {
    return await backend.oleStatus() || { Supported: true, ReadError: tr('未收到双击编辑设置。') };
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
        this.openModal(tr('Word / PPT 双击编辑'), h('div', {}, h('p', {}, tr('无法读取双击编辑设置，请稍后在设置中重试。')), details), [
          { label: tr('关闭'), defaultAction:true },
        ]);
        return;
      }
      if (st.Current) {
        this.toast(tr('Word / PPT 已关联当前版本'), 'ok');
        return;
      }
      const regs = st.Regs || [];
      const active = [32, 64].map(bits => regs.find(r => r.Bits === bits && !r.Machine && r.Path) || regs.find(r => r.Bits === bits && r.Machine && r.Path)).filter(Boolean);
      const differing = new Set(active.map(r => (r.Path || '').toLowerCase())).size > 1;
      const message = !st.Registered ? tr('尚未启用 Word / PPT 双击编辑。')
        : st.Missing ? tr('Word / PPT 关联的程序已不存在。')
        : differing ? tr('32 位和 64 位的 Word / PPT 关联不一致。') : tr('Word / PPT 仍关联另一份 OpenDraw。');
      const body = h('div', { class: 'olereg' }, h('p', {}, message), h('p', { class: 'hint' }, tr('切换后，已有对象也将由当前版本打开。')));
      const details = this.oleDetails([st.Path ? tr('当前读取的设置：{0}', st.Path) : tr('没有读取到关联'), tr('不同启动环境读取的设置可能不同；启用后会实际检查启动的程序。'), tr('仅对当前用户生效。')]);
      body.append(details);
      this.openModal(tr('Word / PPT 双击编辑'), body, [
        { label: tr('暂不修改'), value: 'later' },
        { label: tr('改用当前版本'), primary: true, value: 'enable', run: async () => {
          const own = this.modal;
          try { await backend.oleRegisterCurrentUser(); } catch (e) { this.oleError(tr('启用'), e, { modal: own }); return false; }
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
    const body = h('div', {}, h('p', {}, staleHead(n, states)),
      h('p', { class: 'hint' }, canRegen ? tr('请重新生成后再{0}，也可在本次{1}时排除过期名称。', what, what) : tr('可在本次{0}时排除过期名称。', what)));
    if (new Set(states).size > 1) body.append(h('p', { class: 'hint' }, staleWhy(states)));
    return this.openModal(tr('名称已过期'), body, [
      { label: tr('取消'), value: null },
      { label: tr('包含旧名称'), value: 'keep' },
      canRegen ? { label: tr('重新生成'), value: 'regen', title: tr('按当前结构重新生成名称；之后需要再操作一次') } : null,
      { label: tr('不含旧名称'), value: 'omit', primary: true },
    ].filter(Boolean), { cancelValue: null });
  }

  // closing the Word / PowerPoint object writes its picture back:
  // 'close' | 'regen' | null (stay)
  askStaleOnClose(n, doc, states = ['changed']) {
    const canRegen = states.some((s) => s !== 'gone');
    const body = h('div', {}, h('p', {}, staleHead(n, states) + wordSpace() + tr('关闭时会照样写进{0}。', doc)));
    if (new Set(states).size > 1) body.append(h('p', { class: 'hint' }, staleWhy(states)));
    return this.openModal(tr('名称已过期'), body, [
      { label: tr('返回编辑'), value: null },
      { label: tr('仍然关闭并更新'), value: 'close' },
      canRegen ? { label: tr('重新生成'), value: 'regen', primary: true } : null,
    ].filter(Boolean), { cancelValue: null });
  }

  askStaleOnUpdate(n, doc, states = ['changed']) {
    const canRegen = states.some((s) => s !== 'gone');
    const body = h('div', {}, h('p', {}, staleHead(n, states)),
      h('p', { class: 'hint' }, tr('可先重新生成；继续更新会将旧名称写进{0}。', doc)));
    return this.openModal(tr('名称已过期'), body, [
      { label: tr('取消'), value: null },
      { label: tr('仍然更新'), value: 'update' },
      canRegen ? { label: tr('重新生成'), value: 'regen', primary: true } : null,
    ].filter(Boolean), { cancelValue: null });
  }

  confirmDropEmbed(doc) {
    const body = h('div', {}, h('p', {}, tr('放弃未更新的修改？{0}中的结构式将保留上次更新的内容。', doc)), h('p', { class: 'hint' }, recoveryHint()));
    return this.openModal(tr('放弃修改'), body, [
      { label: tr('继续编辑'), value: false },
      { label: tr('放弃修改并关闭'), value: true, primary: true },
    ], { cancelValue: false });
  }

  // a fold with the details (lines; empty ones are left out)
  oleDetails(lines) {
    const more = h('details', { class: 'more' }, h('summary', {}, tr('详情')));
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
    if (p.NotRun) return tr('{0} 位启动检查未执行（{1}）', p.Bits, p.Error || tr('原因不明'));
    const what = !p.OK ? p.Error || tr('没有回应') : !p.Exe ? tr('有程序回应，但无法确定是哪个程序') : p.Exe + (p.Version ? paren(versionLabel(p)) : '');
    return this.oleProbeStatus(p) === 'inferred' ? tr('{0} 位（按设置推断）：{1}', p.Bits, what) : tr('{0} 位启动实测：{1}', p.Bits, what);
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
    if (st?.Registered && st.Path) details.push(tr('当前读取的设置：{0}{1}', st.Path, st.FromMachine ? tr('（全电脑关联）') : ''));
    details.push(...ps.map((p) => this.oleProbeDetail(p)));
    const p = ps.find((x) => x.Bits === 64) || ps[0];
    if (!p) return { kind: 'unconfirmed', line: tr('启动检查没有完成{0}。', chk?.Error ? colon() + chk.Error : ''), details };
    const name = p.Version ? 'OpenDraw '+versionLabel(p) : 'OpenDraw';
    const s = this.oleProbeStatus(p);
    const same = (a, b) => !!a && !!b && a.replace(/\//g, '\\').toLowerCase() === b.replace(/\//g, '\\').toLowerCase();
    // Configured: the Go side compares the paths (short names and all)
    const configured = p.Configured ?? same(p.Exe, st?.Path);
    let v;
    if (s === 'pass') v = { kind: 'pass', line: tr('启动检查通过：{0}', name) };
    else if (s === 'unconfirmed') v = { kind: 'unconfirmed', line: p.NotRun || !p.OK ? tr('启动检查没有完成：{0}。', p.Error || tr('原因不明')) : tr('启动检查未确认：有程序回应，但无法确定是哪个程序。') };
    else if (s === 'inferred') v = { kind: 'inferred', line: tr('按设置推断：{0}（未进行启动测试）。', !p.OK ? p.Error || tr('无法打开') : p.Current ? tr('双击将启动当前版本') : tr('双击将启动其他程序')) };
    // the other version set up (kept on purpose) is what opened: said, not a failure
    else if (p.OK && st?.Registered && !st.Current && !st.Missing && configured) v = { kind: 'other', line: tr('启动检查：双击会打开另一份 OpenDraw（{0}）。', name) };
    else v = { kind: 'fail', line: p.OK ? tr('启动检查未通过：实际启动的是{0}。', p.Version ? ` ${name}` : tr('另一个程序')) : tr('启动检查未通过：{0}。', p.Error || tr('没有回应')) };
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
    const slow = setTimeout(() => { wait = this.toast(tr('正在检查 Word / PPT 双击时会打开哪个程序…'), 'info', null, 50000); }, 800);
    const chk = await backend.oleCheck().catch(() => null);
    clearTimeout(slow);
    wait?.remove();
    const v = this.oleRemember(this.oleVerdict(chk));
    if (v.kind === 'pass' && !v.warn32) {
      this.toast(copied ? tr('已启用并复制：粘贴到 Word / PPT 后，双击结构式即可回到 OpenDraw 编辑') : tr('已启用。双击 Word 或 PowerPoint 中的结构式将启动当前版本'), 'ok', null, copied ? 7000 : 5000);
      return true;
    }
    if (v.kind !== 'fail' && v.kind !== 'other') { // nothing wrong found, nothing confirmed either
      this.toast(copied ? tr('已复制，双击编辑尚未验证。') : tr('已启用，双击编辑尚未验证。'), 'info', { label: tr('查看设置'), run: () => this.showOleSettings() }, 10000);
      return true;
    }
    const title = copied ? tr('已复制，但双击检查未通过。') : tr('已启用，但双击检查未通过。');
    // A dialog opened meanwhile stays open; this notice waits until it closes.
    if (this.modal) { this.toast(title, 'err', { label: tr('查看设置'), run: () => this.showOleSettings() }, 15000); return false; }
    const body = h('div', { class: 'olereg' }, h('p', {}, title));
    if (v.mismatch) body.append(h('p', { class: 'hint warn' }, tr('实际启动与当前读取的设置不一致。')));
    body.append(h('p', { class: 'hint' }, v.mismatch ? tr('请关闭所有 Word / PPT 窗口，从桌面或资源管理器直接启动 OpenDraw，再启用一次。')
      : tr('请关闭所有 Word / PPT 窗口后，在“文件 → 首选项… → Word / PPT 双击编辑…”中重新检查。')), this.oleDetails(v.details));
    const r = await this.openModal(tr('Word / PPT 双击编辑'), body, [{ label: tr('查看设置'), value: 'settings', emphasis:true }, { label: tr('关闭'), defaultAction:true }]);
    if (r === 'settings') this.showOleSettings();
    return false;
  }

  // Ctrl+J once enabled: the copy worked; what a double-click opens is said
  // only as far as a check found out – the last one if it passed, else a new
  // one (st: the setting; embedded: editing an object Office opened here,
  // which shows a double-click opens this program)
  async oleCopied(st, { embedded = false } = {}) {
    const ok = () => this.toast(tr('已复制可编辑对象'), 'ok', null, 2400);
    if (embedded) { ok(); return; }
    if (!st?.Current) { this.toast(tr('已复制为可编辑对象（双击会打开另一份 OpenDraw）'), 'info', null, 5000); return; }
    if (this.oleLast !== 'pass') {
      let wait = null;
      const slow = setTimeout(() => { wait = this.toast(tr('已复制为可编辑对象，正在检查双击编辑…'), 'info', null, 50000); }, 800);
      const chk = await backend.oleCheck().catch(() => null);
      clearTimeout(slow);
      wait?.remove();
      this.oleRemember(this.oleVerdict(chk, st));
    }
    const settings = { label: tr('查看设置'), run: () => this.showOleSettings() };
    if (this.oleLast === 'pass') ok();
    else if (this.oleLast === 'fail' || this.oleLast === 'other') this.toast(tr('已复制，但双击检查未通过。'), 'err', settings, 12000);
    else this.toast(tr('已复制，双击编辑尚未验证。'), 'info', settings, 10000);
  }

  // Scope and rollback are facts from the registry transaction. Never
  // infer them from localized wording or from the system error message.
  oleError(title, e, { scope = e?.scope, modal = null } = {}) {
    const detail = String(e?.message || e || tr('未知错误'));
    const summary = scope === 'machine' ? tr('无法更新全电脑关联。') : scope === 'user' ? tr('无法更新当前用户的设置。') : '';
    if (!summary) { this.toast(tr('{0}失败：{1}', title, detail), 'err', null, 8000, { modal }); return; }
    this.toast(tr('{0}失败：{1}', title, summary), 'err', null, 12000,
      { modal, detail: e?.unchanged === true ? tr('{0}\n设置没有改动。', detail) : detail });
  }

  // 文件 → 首选项… → Word / PPT 双击编辑…: the setting as read here, one line on what a
  // double-click really opens; the rest in 详情
  async showOleSettings() {
    const st = await backend.oleStatus();
    if (!st?.Supported) { this.toast(tr('只有 Windows 版能在 Word / PPT 中双击编辑结构式'), 'err'); return; }
    if (st.ReadError || st.Redirected) { this.toast(tr('无法读取双击编辑设置，请稍后重试。'), 'err', null, 10000, { detail: st.ReadError || '' }); return; }
    const body = h('div', { class: 'olereg' },
      h('p', {}, tr('用 Ctrl+J 复制的结构式粘贴到 Word / PPT 后，双击即可回到 OpenDraw 编辑，关闭窗口时自动更新文档。')));
    const notes = [];
    const more = this.oleDetails([]);
    if (!st.Registered) body.append(h('p', { class: 'hint' }, tr('尚未启用。可立即启用，或在首次按 Ctrl+J 时设置。')));
    else {
      const tags = [st.FromMachine && tr('全电脑关联'), st.Missing ? tr('程序已不存在') : !st.Current && tr('另一份程序')].filter(Boolean);
      body.append(h('p', {}, tr('当前设置：'), h('span', { class: 'path' }, st.Path), tags.length ? paren(tags.join(commaSep())) : ''));
      const line = h('p', { class: 'hint' }, tr('启动检查：正在检查…'));
      body.append(line);
      backend.oleCheck().catch(() => null).then((chk) => {
        if (!line.isConnected) return;
        const v = this.oleRemember(this.oleVerdict(chk, st));
        line.textContent = v.line;
        line.className = 'hint' + (v.kind === 'pass' ? ' good' : v.kind === 'fail' ? ' warn' : '');
        if (v.warn32) line.after(h('p', { class: 'hint warn' }, tr('按当前设置，32 位 Office 将启动其他版本。请查看“详情”。')));
        if (v.mismatch) {
          // enabling again writes the keys anew (which also makes Windows read them again)
          const again = h('button', { class: 'inlinebtn', type: 'button' }, tr('重新启用'));
          again.addEventListener('click', () => enable(tr('重新启用')).run());
          line.after(h('p', { class: 'hint warn' }, tr('实际启动与当前读取的设置不一致。请从桌面或资源管理器直接启动 OpenDraw 后重新启用。'), again));
        }
        more.querySelector('summary').after(...v.details.map((l) => h('p', { class: 'hint path' }, l)));
        if (v.details.length && !more.isConnected) body.append(more);
      });
    }
    if (st.MachineToo) {
      body.append(h('p', { class: 'hint' }, tr('启用会设置当前用户和全电脑关联。{0}', st.MachineSelf ? tr('停用会清理当前用户的关联，同时移除本版本的全电脑关联。') : tr('停用只清理当前用户的关联。'))));
      notes.push(tr('OpenDraw 正以管理员权限运行，用户账户控制 (UAC) 已开启。以管理员权限运行的 Word 或 PowerPoint 可能无法读取当前用户设置。'));
    }
    if (st.OtherUser) body.append(h('p', { class: 'hint warn' }, tr('OpenDraw 正以其他账户运行。请使用当前登录账户启动 OpenDraw 后启用关联。')));
    // a registration for all users (other than the one enabling keeps in step
    // with this user's): this user's own setting comes first
    const machine = st.MachineOther || (st.MachineSelf && !st.MachineToo);
    if (machine) {
      const unsafe = st.MachineSelf && !st.Elevated; // UAC on: see the note
      if (!st.FromMachine) body.append(h('p', { class: 'hint' + (unsafe ? ' warn' : '') }, st.MachineOther ? tr('另有全电脑关联，指向另一个程序。') : tr('所有用户的关联也指向当前版本{0}。', unsafe ? tr('，建议移除') : '')));
      notes.push(tr('全电脑关联：{0}', st.MachinePath));
      if (!st.MachineToo) notes.push(tr('当前用户的设置优先；当前用户没有设置时，Word / PPT 会改用全电脑关联。'));
      if (unsafe) notes.push(tr('存在权限风险。若其他程序能替换此目录中的 OpenDraw.exe，管理员模式下的 Office 可能以管理员权限启动替换后的程序。'));
      notes.push(tr('“移除全电脑关联”仅移除 Word / PPT 双击编辑关联，不删除程序或文档；Windows 会请求管理员权限。'));
    }
    if (st.Elevated && !st.MachineToo) notes.push(tr('本程序以管理员权限运行（没有拆分令牌，例如关闭了 UAC 或使用内置 Administrator 账户）。'));
    else if (st.AdminSelf && !st.OtherUser) notes.push(tr('当前进程具有管理员权限，启动结果可能与普通权限下的 Office 不同。此处仅显示关联设置。'));
    for (const n of notes) more.append(h('p', { class: 'hint path' }, n));
    if (notes.length) body.append(more); // the check adds its lines (and the fold, if not there yet)
    // enabling may take a while (and the check after it): close this dialog
    // only, not one the user opened meanwhile
    const enable = (label) => ({ label, primary: true, run: async () => {
      const mine = this.modal;
      try { await backend.oleRegister(st.MachineToo === true); } catch (e) { this.oleError(tr('启用'), e, { modal: mine }); return false; }
      if (this.modal === mine) this.closeModal();
      await this.confirmOle();
    } });
    const buttons = [];
    // the all-users registration that enabling keeps in step with this user's (MachineToo): 停用 removes it
    const ours = st.MachineToo && st.MachineSelf;
    if (st.Registered && (!st.FromMachine || ours)) {
      buttons.push({ label: tr('停用'), run: async () => {
        const mine = this.modal;
        try { await backend.oleUnregister(); } catch (e) { this.oleError(tr('停用'), e, { modal: mine }); return false; }
        this.oleLast = null;
        const left = (await backend.oleStatus())?.Regs?.find((r) => r.Machine);
        if (left) this.toast(tr('当前用户已停用；全电脑关联仍在，双击仍会打开它指向的程序'), 'info', { label: tr('移除…'), run: () => this.removeMachineOle() }, 15000);
        else this.toast(tr('已停用双击编辑。Word 和 PowerPoint 仍可显示结构式图片'), 'ok', null, 6000);
      } });
      if (!st.Current || st.Missing) buttons.push(enable(tr('改用此版本')));
    } else buttons.push(enable(tr('启用')));
    if (machine) buttons.push({ label: tr('移除全电脑关联…'), run: async () => { this.closeModal(); await this.removeMachineOle(); } });
    buttons.push({ label: tr('完整诊断…'), run: () => { this.closeModal(); this.showOfficeDiag(); } });
    buttons.push({ label: tr('关闭'), defaultAction: !buttons.some(b => b.primary) });
    this.openModal(tr('Word / PPT 双击编辑'), body, buttons);
  }

  // ---------------------------------------------------------------- Word / PPT diagnosis
  // 帮助 → Word / PPT 诊断…: the self-test, a 32-bit start and the whole round
  // trip in Word and PowerPoint, run by OpenDraw in the background. Bounded
  // steps report their timeouts; no Office process is forcibly terminated.
  async showOfficeDiag() {
    if (!this.desktop) { this.toast(tr('只有 Windows 桌面版能诊断 Word / PPT'), 'err'); return; }
    const body = h('div', { class: 'diagdlg' });
    this.openModal(tr('Word / PPT 诊断'), body, [], { wide: true });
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
      note(tr('无法读取诊断状态。诊断可能仍在运行，请重试或关闭窗口。'));
      if (!lastState) setFoot('unread', () => [btn(tr('重试'), () => poll()), btn(tr('关闭'), close, true)]);
      else if (!foot.querySelector('[data-diag-retry]')) {
        const retry = btn(tr('重试读取'), () => poll()); retry.dataset.diagRetry = 'true'; foot.prepend(retry);
      }
    };
    const stop = async (st) => {
      if (!current() || stopPhase) return;
      if (!st?.RunID) { note(tr('无法读取诊断结果，请刷新后重试。')); return; }
      // Buttons persist while the phase stays running, so their st may
      // precede several polls. Pin the request ID but render current data.
      if (lastState?.RunID !== st.RunID || !lastState.Running || lastState.Stopping) return;
      stopError = ''; stopPhase = 'requesting'; render(lastState); note(tr('正在请求停止…'));
      try {
        await diagStopRequest(st.RunID);
        if (!current() || runID !== st.RunID) return;
        // A poll can finish this run before the stop acknowledgement arrives.
        // Never replay the click-time snapshot over newer progress or Done.
        if (lastState?.Done && !lastState.Running) { stopPhase = ''; stopError = ''; return; }
        stopPhase = 'accepted'; render(lastState); note(tr('已请求停止，正在等待清理完成。'));
        poll();
      } catch (e) {
        if (!current() || runID !== st.RunID) return;
        if (lastState?.Done && !lastState.Running) { stopPhase = ''; stopError = ''; return; }
        stopPhase = ''; stopError = tr('无法停止：') + (e.message || e); render(lastState);
      }
    };
    const starting = (pending) => {
      if (!current()) return;
      body.replaceChildren(h('p', { class: 'diag-stage' }, pending.stopRequested ? tr('正在等待停止诊断…') : tr('正在开始诊断…')));
      setFoot(pending.stopRequested ? 'start-stopping' : 'starting', () => [
        btn(tr('在后台继续'), close, true),
        btn(tr('停止'), () => { pending.stopRequested = true; starting(pending); }),
      ]);
      if (pending.stopRequested) [...foot.querySelectorAll('button')].find(b => b.textContent === tr('停止')).disabled = true;
      clearTimeout(waitTimer);
      waitTimer = setTimeout(() => note(tr('正在等待程序响应。可以先关闭窗口，稍后再查看进度。')), 8000);
    };
    const render = (st) => {
      if (!current()) return;
      if (this._diagStarting) { starting(this._diagStarting); return; }
      if (!st) { unread(); return; }
      lastState = st;
      message.remove();
      if (!st.Running && !st.Done) {
        body.replaceChildren(...[
          h('p', {}, tr('检查用 Ctrl+J 复制的结构式在 Word 和 PowerPoint 里能否粘贴、插入、双击编辑、写回和保存，并核对双击时实际启动的是哪个 OpenDraw。进度会逐项显示，等待较久时显示已用时间。')),
          h('ul', { class: 'hintlist' },
            h('li', {}, tr('诊断会用测试结构替换当前剪贴板内容。PowerPoint 会短暂打开测试窗口。')),
            h('li', {}, tr('将为当前版本启用双击编辑，并替换已有的版本关联。')),
            h('li', {}, tr('共享报告只包含检查项目和结果。临时 Office 文档和本机详细日志不随报告导出。'))),
          st.Error ? h('p', { class: 'hint warn' }, st.Error) : null,
          st.Notice ? h('p', { class: 'hint warn' }, st.Notice) : null].filter(Boolean));
        setFoot('intro', () => [btn(tr('取消'), close), btn(tr('开始诊断'), start, true)]);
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
          h('span', { class: 'diag-st' }, tr(DIAG_WORD[it.Status]) || it.Status),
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
        const step = `${st.Stage || '…'}${secs >= 10 ? tr('（已 {0} 秒）', secs) : ''}`;
        head.replaceChildren(h('p', { class: 'diag-stage' }, st.Stopping ? tr('正在停止并清理：{0}', step) : tr('正在进行：{0}', step)),
          h('p', { class: 'hint' }, tr('报告文件夹：{0}', st.Dir)));
        setFoot(`${runID}:${st.Stopping ? 'stopping' : 'running'}:${stopPhase}`, () => {
          const stopButton = btn(tr('停止'), () => stop(st));
          if (st.Stopping || stopPhase) stopButton.disabled = true;
          return [btn(tr('在后台继续'), close, true), stopButton];
        });
        if (stopPhase === 'accepted' && !st.Stopping) note(tr('已请求停止，正在等待清理完成。'));
        if (stopError && !st.Stopping) note(stopError);
      } else {
        head.replaceChildren(h('p', { class: 'diag-result ' + st.Result }, tr(DIAG_RESULT[st.Result]) || st.Result),
          h('p', { class: 'hint' }, tr('通过（实测）{0} 项，未通过 {1} 项，未确认 {2} 项，未执行 {3} 项；推断 {4} 项、参考 {5} 项不计入。', c.Pass || 0, c.Fail || 0, c.Unconfirmed || 0, c.Skipped || 0, c.Inferred || 0, c.Info || 0)),
          h('p', { class: 'hint path' }, tr('报告文件夹：{0}', st.Dir)));
        setFoot(`${runID}:done`, () => [
          btn(tr('复制结果'), async () => {
            try { await backend.copyText(diagText(st),{systemOnly:true}); if (current()) this.toast(tr('已复制诊断结果'), 'ok', null, 3200, { modal: mine }); }
            catch (e) { if (current()) note(tr('无法复制结果：') + (e.message || e)); }
          }),
          btn(tr('打开报告文件夹'), async () => {
            try { await backend.officeDiagOpenFolderRun(st.RunID); }
            catch (e) { if (current()) note(tr('无法打开报告文件夹：') + (e.message || e)); }
          }),
          btn(tr('再诊断一次'), start),
          btn(tr('关闭'), close, true)]);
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
          if (!st?.RunID || (!st.Running && !st.Done)) throw new Error(tr('无法读取诊断结果，请重试'));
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
        if (pending.stopError) note(tr('无法停止：') + pending.stopError);
        poll();
      } catch (e) {
        if (!current()) return;
        clearTimeout(waitTimer); render(lastState || {}); note(tr('无法开始诊断：') + (e.message || e));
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
        this.toast(tr('暂时读不到 Word / PPT 诊断进度，请稍后从帮助菜单查看'), 'info', null, 10000);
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
        this.toast(tr('Word / PPT 诊断完成：{0}', tr(DIAG_RESULT[st.Result]) || st.Result), st.Result === 'pass' ? 'ok' : st.Result === 'fail' ? 'err' : 'info', { label: tr('查看'), run: () => this.showOfficeDiag() }, 15000);
      }
    };
    setTimeout(tick, 2000);
  }

  // removes the registration for all users (Windows asks for administrator
  // rights). It is never pointed here: with UAC on, a Word started as
  // administrator that used it would run whatever replaced OpenDraw.exe.
  async removeMachineOle() {
    const wait = this.toast(tr('请在 Windows 的提示中允许以管理员身份运行 OpenDraw…'), 'info', null, 70000);
    try { await backend.oleRemoveMachine(); } catch (e) {
      wait.remove();
      if (e?.code === 'action.cancelled') this.toast(tr('已取消，全电脑关联没有改动'), 'info', null, 6000);
      else this.oleError(tr('移除'), e, { scope: 'machine' });
      return false;
    }
    wait.remove();
    this.oleLast = null;
    this.toast(tr('已移除全电脑关联'), 'ok');
    return true;
  }

  showCommandSearch() { return showCommandSearch(this,h); }

  // ---------------------------------------------------------------- menus
  menuDefs() {return prepareMenus(this,this.rawMenuDefs());}
  menuActions() {
    const walk = items => items.flatMap(item => !item || item === '-' || item.hidden ? [] :
      item.sub ? walk(item.sub) : item.run ? [item] : []);
    return this.menuDefs().filter(m=>!m.hidden).flatMap(m=>walk(m.items));
  }
  rawMenuDefs() {
    const app = this.app, ed = this.ed;
    const units = this.alignmentCount();
    const hasSel = () => ed.hasSelection();
    const S = this.doc.settings;
    const check = (on) => (on ? icon('check') : '');
    const recent = (app.settings.recent || []).map((p) => ({ label: p.split(/[\\/]/).pop(), title: p, truncate: true, run: () => app.openRecent(p) }));
    if (!recent.length) recent.push({ label: tr('（无）'), disabled: true });
    recent.push('-', { label: tr('清空最近记录与历史读取授权'), explicitPick: true, run: async () => {
      try {
        await backend.clearRecentFiles();
        app.settings.recent = [];
        app.saveSettings();
      } catch { this.toast(tr('无法清空最近记录。请稍后重试。'), 'err'); }
    } });
    const em = this.embed && !this.embed.orphaned ? this.embed : null;
    const needsArrow = this.doc.arrows.size ? { disabled: false } : { disabled: true, title: tr('请先绘制反应箭头。') };
    const needsConditionArrow = !conditionArrow(this)&&!batchArrows(this);
    // editing an object of Word / PowerPoint: no new / open; saving updates the document
    const preferences = { label: tr('首选项…'), key: 'Ctrl+,', search: 'preferences settings language theme dark mode 设置 外观', run: () => this.showPreferences(),
      links: this.desktop && !em ? [
        { label: tr('文件默认打开方式…'), search:'file associations 默认应用 关联', run: () => this.showFileAssociations() },
        { label: tr('Word / PPT 双击编辑…'), search:'OLE Office', run: () => this.showOleSettings() },
      ] : [] };
    const [naming,...otherNames] = this.nameItems();
    const embedFile = em ? [
      { label: tr('更新文档'), key: 'Ctrl+S', icon: 'save', disabled: em.broken, run: () => app.updateEmbedded() },
      { label: tr('另存一份为文件…'), key: 'Ctrl+Shift+S', run: () => app.saveCopyAs() },
      '-',
      { label: tr('导入文件到画布…'), run: () => app.importFile() },
      { cmd:'import',label: tr('从 SMILES 或 InChI 导入…'), key: 'Ctrl+I', run: () => this.showImportSmiles() },
      { cmd:'nameLookup',label: tr('按名称查找结构…'), key: 'Ctrl+Shift+N', alternate:tr('按名称查找…'), search:'PubChem OPSIN CAS name to structure', run: () => this.showNameLookup() },
      '-',
      { cmd:'export',label: tr('导出…'), key: 'Ctrl+E', icon: commandIcon('export'), priority:5, search:'PNG TIFF PDF SVG EMF CDXML CDX ChemDraw MOL SDF RXN export', run: () => this.showExport() },
      { cmd:'style',label: tr('期刊样式…'), icon: commandIcon('style'), title: hasSel() ? tr('更换选中结构的样式') : tr('更换文档样式'), search:'ACS JACS RSC Nature Science Elsevier Wiley', run: () => this.toggleStylePopover(true, { scope: this.ed.hasSelection() ? 'sel' : 'doc' }) },
      { cmd:'settings',label: tr('编辑样式参数…'), search:'style', run: () => this.showStyleEditor() },
      '-',
      preferences,
      { label: tr('关闭并更新文档'), disabled: em.broken, explicitPick:true, run: () => app.closeEmbedded(true) },
      { label: em.broken ? tr('关闭') : tr('放弃修改并关闭'), explicitPick:true, run: () => app.closeEmbedded(false) },
    ] : null;
    return [
      { label: tr('文件'), items: embedFile || [
        { cmd:'newDoc',label: tr('新建'), key: 'Ctrl+N', icon: commandIcon('newDoc'), run: () => app.newDoc() },
        { cmd:'open',label: tr('打开…'), key: 'Ctrl+O', icon: commandIcon('open'), alternate:tr('打开或导入…'), run: () => app.open() },
        { label: tr('最近打开'), search:false, sub: recent, hidden: !this.desktop },
        { label: tr('历史与恢复'), sub: [
          { label: tr('恢复未保存的绘图…'), run: () => this.showRecovery() },
          { label: tr('本机历史记录')+'…',hidden:app.embedLive(),search:'versions history 恢复 快照',run:()=>showHistory(this,h) },
        ] },
        { cmd:'save',label: tr('保存'), key: 'Ctrl+S', icon: commandIcon('save'), run: () => app.save() },
        { label: tr('另存为…'), key: 'Ctrl+Shift+S', run: () => app.saveAs() },
        { label: tr('保存兼容副本')+'…', run: () => compatibleCopy(this,h) },
        { label: tr('关闭标签页'), key: 'Ctrl+W', explicitPick:true, run: () => app.tabs.close() },
        '-',
        { label: tr('导入'), sub: [
          { label: tr('导入文件到画布…'), run: () => app.importFile() },
          { cmd:'import',label: tr('从 SMILES 或 InChI 导入…'), key: 'Ctrl+I', run: () => this.showImportSmiles() },
          { cmd:'image',label:tr('从图片提取结构')+'…',search:'PNG JPEG SVG OCSR 截图 识别',run:()=>showImageImport(this,h) },
          { cmd:'nameLookup',label: tr('按名称查找结构…'), key: 'Ctrl+Shift+N', alternate:tr('按名称查找…'), search:'PubChem OPSIN CAS name to structure', run: () => this.showNameLookup() },
        ] },
        { label: tr('本机资料库'), sub: [
          { cmd:'library',label:tr('本机化合物库')+'…',search:'local structure library 子结构 SMARTS 相似度',run:()=>showLibrary(this,h) },
          { cmd:'reactionLibrary',label:tr('本机反应库')+'…',search:'reaction database RXN reactant product agent 本地化学反应库 反应物 产物 试剂',run:()=>showReactionLibrary(this,h) },
        ] },
        '-',
        { cmd:'export',label: tr('导出…'), key: 'Ctrl+E', icon: commandIcon('export'), priority:5, search:'PNG TIFF PDF SVG EMF CDXML CDX ChemDraw MOL SDF RXN export', run: () => this.showExport() },
        { cmd:'regions',label: tr('出图区域与批量导出')+'…',search:'ZIP batch Figure Scheme 出图',run:()=>publicationWindow(this,h) },
        { cmd:'print',label: tr('打印…'), key: 'Ctrl+P', icon: commandIcon('print'), search:'print paper 纸张 A4', run: () => this.showPrint() },
        { label: tr('文档样式'), sub: [
          { cmd:'style',label: tr('期刊样式…'), icon: commandIcon('style'), title: hasSel() ? tr('更换选中结构的样式') : tr('更换文档样式'), search:'ACS JACS RSC Nature Science Elsevier Wiley', run: () => this.toggleStylePopover(true, { scope: this.ed.hasSelection() ? 'sel' : 'doc' }) },
          { cmd:'settings',label: tr('编辑样式参数…'), search:'style', run: () => this.showStyleEditor() },
        ] },
        '-',
        preferences,
        { label: tr('退出'), hidden: !this.desktop, explicitPick:true, run: () => app.requestClose() },
      ] },
      { label: tr('编辑'), items: [
        { cmd:'undo',label: tr('撤销'), key: 'Ctrl+Z', icon: commandIcon('undo'), disabled: !app.history.canUndo(), run: () => app.history.undo() },
        { cmd:'redo',label: tr('重做'), key: 'Ctrl+Y', icon: commandIcon('redo'), disabled: !app.history.canRedo(), run: () => app.history.redo() },
        '-',
        { label: tr('剪切'), key: 'Ctrl+X', disabled: !hasSel(), run: () => app.copy(true) },
        { label: tr('复制图片'), key: 'Ctrl+C', icon: copyIcon('image'), search:tr('复制为图片'), run: () => app.copy(false) },
        { label: tr('复制可编辑对象'), key: 'Ctrl+J', icon: copyIcon('ole'), hidden: !this.desktop, title: tr('粘贴到 Word / PowerPoint 后，双击即可回到 OpenDraw 修改'), search:tr('复制为可编辑对象')+' OLE Office Word PPT', run: () => app.copyOle() },
        { label: tr('复制为'), sub: [
          { label: 'SMILES', run: () => app.copyAs('smiles') },
          { label: tr('MOL 文本'), run: () => app.copyAs('mol') },
          { label: 'InChI', run: () => app.copyAs('inchi') },
          { label: 'InChIKey', run: () => app.copyAs('inchikey') },
          { label: tr('SVG 代码'), run: () => app.copyAs('svg') },
          { label: tr('CDXML 文本（ChemDraw）'), search:'ChemDraw CDXML', run: () => app.copyAs('cdxml') },
        ] },
        { label: tr('粘贴'), key: 'Ctrl+V', run: () => app.paste() },
        { label: tr('格式刷'),sub:formatCommands(this),disabled:!ed.sel.texts.size&&!ed.sel.arrows.size },
        { label: tr('创建选区副本'), key: 'Ctrl+D', search:'duplicate 再制', disabled: !hasSel(), run: () => app.duplicate() },
        { label: tr('删除'), key: 'Del', disabled: !hasSel(), explicitPick:true, run: () => ed.deleteSelection() },
        '-',
        { label: tr('全选'), key: 'Ctrl+A', run: () => ed.selectAll(true) },
        { label: tr('查找和替换文字')+'…', key:'Ctrl+H', icon:'findText',
          search:'find replace caption text 标注 反应条件 批量 替换', run:()=>this.showReplaceText() },
      ] },
      { label: tr('视图'), items: [
        { label: tr('放大'), key: 'Ctrl+=', icon: 'zoomIn', run: () => ed.zoomBy(1.25) },
        { label: tr('缩小'), key: 'Ctrl+-', icon: 'zoomOut', run: () => ed.zoomBy(0.8) },
        { cmd:'fit',label: tr('适合窗口'), key: 'Ctrl+0', icon: commandIcon('fit'), run: () => ed.fit() },
        { label: tr('实际大小（100%）'), key: 'Ctrl+1', run: () => ed.setZoom(1) },
        { label: tr('缩放到选区'), key: 'Ctrl+2', search:'zoom selection', disabled:!hasSel(), run: () => ed.fitSelection() },
        { label: tr('框选放大'), key: 'Ctrl+3', search:'box zoom area', run: () => this.zoomBox() },
        { label: tr('上一视图'), key: 'Ctrl+4', search:'previous view', disabled:!ed.hasPreviousView(), run: () => ed.previousView() },
        '-',
        { label: tr('结构显示'), sub: [
          { cmd:'color',label: tr('原子着色'), iconHtml: check(S.atomColors), checked: !!(S.atomColors), run: () => this.toggleSetting('atomColors') },
          { label: tr('显示末端甲基 CH₃'), iconHtml: check(S.showTerminalMethyl), checked: !!(S.showTerminalMethyl), run: () => this.toggleSetting('showTerminalMethyl') },
          { cmd:'stereo',label: tr('显示 R/S、E/Z 标记'), iconHtml: check(S.showStereo), checked: !!(S.showStereo), run: () => this.toggleSetting('showStereo') },
          { label: tr('显示原子编号'), iconHtml: check(S.showAtomNumbers), checked: !!(S.showAtomNumbers), run: () => this.toggleSetting('showAtomNumbers') },
        ] },
        '-',
        { cmd:'ruler',label: tr('标尺'), title:tr('单击标尺交角切换 cm 和 pt'), search:'rulers units',
          iconHtml:check(app.settings.rulers),checked:!!app.settings.rulers,run:()=>ed.aids.toggle('rulers') },
        { label:tr('参考线'),sub:guideCommands(this,h,check) },
        { label: tr('十字参考线'), title:tr('用选择工具拖动参考线交点'), search:'crosshair',
          iconHtml:check(app.settings.crosshair),checked:!!app.settings.crosshair,run:()=>ed.aids.toggle('crosshair') },
        { label: tr('背景网格'), iconHtml: check(app.settings.grid), checked: !!(app.settings.grid), run: () => ed.aids.toggle('grid') },
        { label: tr('吸附到网格'), iconHtml:check(app.settings.gridSnap),checked:!!app.settings.gridSnap,
          search:'snap to grid',run:()=>ed.aids.toggle('gridSnap') },
        { cmd:'snap',label: tr('智能辅助线'), title:tr('拖动时自动对齐，按住 Alt 暂停吸附'), search:'snap guides 吸附 拖动对齐',
          iconHtml:check(app.settings.smartGuides!==false), checked:app.settings.smartGuides!==false,
          run:()=>{ app.settings.smartGuides=app.settings.smartGuides===false; app.saveSettings(); } },
        '-',
        { label: tr('深色模式'), iconHtml:check(app.settings.darkMode === true), checked:app.settings.darkMode === true,
          search:'dark theme', run: () => { app.settings.darkMode = app.settings.darkMode !== true; applyAppearance(app, true); } },
        { label: tr('界面语言')+(language()==='en'?'…':' / Language…'), search:'language locale 语言 語言', run: () => chooseLanguage(this,h,backend.setDialogLanguage) },
        {label:tr('工作区'),sub:workspaceItems(this,h),hidden:!!em},
        { label: tr('属性面板'), search:tr('右侧面板'), iconHtml: check(!app.settings.inspectorHidden), checked: !!(!app.settings.inspectorHidden), run: () => this.setInspectorHidden(!app.settings.inspectorHidden) },
      ] },
      { label: tr('结构'), items: [
        { cmd:'clean',label: tr('整理结构'), key: 'Ctrl+Shift+K', icon: commandIcon('clean'), priority:4, search:'clean layout 2D 重新排布坐标', run: () => app.cleanStructure() },
        { label: tr('布局与样式'), sub: [
          this.branchItem(),
          {cmd:'part',label:tr('仅整理选区'),disabled:!ed.selectedAtomIds().size,search:'local cleanup only selected atoms',run:()=>app.cleanStructure({local:true})},
          {cmd:'options',label:tr('候选布局')+'…',disabled:!this.doc.atoms.size,search:'alternate structure layout options 稠环 备选排版',run:()=>chooseLayout(this,h)},
          { label: tr('统一键长'), run: () => this.normalizeBonds() },
          { cmd:'norm',label:tr('统一图稿样式'),search:'publication unify artwork style', run:()=>{
            const scope=exportScope(app,true);
            for(const t of this.doc.texts.values())if(t.gen?.atoms?.every(i=>scope.atoms.has(i)))scope.texts.add(t.id);
            try{
              const changed=app.history.run(()=>{app.history.pending.skipLayout=true;normalizeArtwork(this.doc,scope);});
              if(changed){ed.requestRender();this.refresh();}
            }catch(e){this.toast(e.message,'info');}
          } },
          { cmd:'grid',label: tr('结构网格排版') + '…', icon:commandIcon('grid'), disabled: this.doc.atoms.size<2, priority:5,
            search:'grid layout 表格 阵列 排列 整理', run: () => showStructureGrid(this,h) },
        ] },
        { label: tr('反应绘制'), sub: [
          { cmd:'route',label: tr('整理反应式')+'…', key:'Ctrl+Shift+X', icon:commandIcon('route'), ...needsArrow, priority:5,
            alternate:tr('整理反应路线'), search:'clean up reaction route scheme wrap align layout 加号 间距 箭长 路线 换行 多步 蛇形', run:()=>this.showReactionLayout() },
          { cmd:'conditions',label: tr('反应条件')+'…', disabled: needsConditionArrow, title: needsConditionArrow ? tr('请先选择一根直反应箭头。') : '',
            search:'reaction conditions reagent catalyst solvent yield 试剂 催化剂 温度 时间 收率', run:()=>showConditions(this,h) },
          { cmd:'template',label: tr('反应模板')+'…', search:'reaction scheme template 路线 复用',run:()=>showReactionTemplates(this,h) },
        ] },
        {label:tr('系列与聚合物设计'),sub:this.seriesCommands()},
        { label: tr('缩写基团'), sub: [
          { label: tr('展开缩写基团'), run: () => app.expandAbbreviations() },
          ...abbreviationMenu(this, h),
        ] },
        '-',
        naming,
        { label: tr('更多命名方式'), sub: [
          ...otherNames,
          '-',
          { label: tr('上次命名结果…'), disabled: !app.hasLastNaming(), title: tr('查看未命名原因并定位结构'), run: () => app.showLastNaming() },
        ] },
        {cmd:'axis',label:tr('轴、螺旋与平面手性')+'…',disabled:!this.doc.atoms.size,
          search:'allene biaryl atropisomer helicene planar stereochemistry 轴手性 螺旋烃 阻转异构 手性面',run:()=>showAxis(this,h)},
        '-',
        { label: tr('变换与透视'), sub: [
          ...this.perspectiveItems(),
          '-',
          rotationCommand(this,h),
          repeatTurnCommand(this),
          {label:chosenPivot(ed)?tr('重置旋转中心'):tr('设置旋转中心'),icon:'pivot',disabled:!canPlacePivot(ed),
            search:'pivot rotation center origin 旋转中心 圆心',run:()=>{
              if(chosenPivot(ed)){resetPivot(ed);ed.requestOverlay();this.updateHint();}
              else {ed.svg.focus({preventScroll:true});pivotMode(ed,true);}
            }},
          { label: tr('水平翻转'), key: 'Ctrl+Shift+H', icon: 'flipH', run: () => ed.flipSelection('h') },
          { label: tr('垂直翻转'), key: 'Ctrl+Shift+V', icon: 'flipV', run: () => ed.flipSelection('v') },
          { label: tr('顺时针旋转 90°'), icon: 'rotate', alternate:tr('顺时针 90°'), run: () => ed.rotateSelection(90) },
          { label: tr('逆时针旋转 90°'), run: () => ed.rotateSelection(-90) },
        ] },
        { label: tr('对齐与分布'), disabled: units < 2, sub: this.alignItems(units) },
        { label: tr('分子信息与分组'), disabled: !hasSel(), sub: this.recordItems() },
        { label: tr('存为模板…'), disabled: !ed.selectedAtomIds().size, run: () => this.showSaveTemplate() },
        '-',
        { cmd:'check',label: tr('结构检查'), checked:this.live?.mode==='checks'&&!app.settings.inspectorHidden, icon:commandIcon('check'), search:'structure check valence overlap 价态 重叠 键角', run:()=>this.live.open('checks') },
        { label: tr('导入检查{0}…', this.doc.usedChecks().filter(c => !c.done).length ? paren(this.doc.usedChecks().filter(c => !c.done).length) : ''), run: () => this.showImportChecks() },
      ] },
      { label: tr('对象'), items: objectMenu(this, h) },
      { label: tr('分析'), textMenu:true, items: [
        { cmd:'ion',label:tr('解离与分配')+'…',icon:commandIcon('ion'),search:'pKa logS logP logD pH 水溶解度 溶解性 酸碱性 预测 滴定 质子化 solubility aqueous prediction',run:()=>ionizationView(this,h) },
        { cmd:'shape',label:tr('三维构象')+'…', icon:commandIcon('shape'), search:'3D ETKDG MMFF UFF XYZ 构象 键长 键角 二面角',run:()=>showConformers(this,h) },
        { cmd:'orbital',label:tr('分子轨道')+'…', icon:commandIcon('orbital'), search:'HOMO LUMO GFN2 xTB DFT Gaussian ORCA quantum chemistry 量子化学 能隙 偶极矩',run:()=>showOrbitals(this,h) },
        '-',
        { cmd:'nmr',label: tr('核磁共振预测…'), icon:commandIcon('nmr'), priority:9, search:'NMR 1H 13C 19F 31P COSY HMBC HSQC spectrum 氢谱 碳谱 δ', run: () => this.showSpectra('nmr') },
        { cmd:'nmr-series',label:tr('核磁谱图对比')+'…', icon:commandIcon('nmr-series'), search:'NMR 1H 13C δ Δδ shift comparison 系列 位移 氢谱 碳谱 联动 叠谱', run:()=>showNmrSeries(this,h) },
        { cmd:'hrms',label: tr('同位素质谱预测…'), icon:commandIcon('hrms'), priority:6, search:'HRMS MS isotope mass m/z', run: () => this.showSpectra('hrms') },
        { cmd:'optical',label:tr('光物理分析')+'…',hidden:!!em,icon:commandIcon('optical'),search:'UV FL PL CIE 1931 IRF TCSPC Stern Volmer lifetime quantum yield emission fluorescence decay 光谱 光物理 发射光谱 荧光 色坐标 寿命拟合 猝灭 量子产率',run:()=>showNotebook(this,h,'optical') },
        '-',
        { cmd:'search',label: tr('子结构检索…'), key: 'Ctrl+Shift+F', icon:commandIcon('search'), priority:8, search:'SMARTS SMILES substructure', run: () => this.showAnalysis('search') },
        { cmd:'props',label: tr('实时分子性质'), checked:this.live?.mode==='properties'&&!app.settings.inspectorHidden, icon:commandIcon('props'), search:'live molecular properties exact mass formula 实时 精确质量 参照', run:()=>this.live.open('properties') },
        '-',
        { cmd:'compare',label: tr('分子性质对比…'), icon:commandIcon('compare'), priority:7, search:'logP logS pKa TPSA HBA HBD MW filter aqueous solubility 筛选 溶解度', run: () => this.showAnalysis('compare') },
        { cmd:'desk',label:tr('系列工作台')+'…',hidden:!!em,search:'series R group design HRMS 性质 衍生物 组图',icon:commandIcon('desk'),run:()=>seriesDesk(this,h) },
        { cmd:'series',label: tr('骨架与聚类分析…'), search:tr('系列化合物分析…')+' scaffold clustering 系列化合物分析 母核 聚类', icon:commandIcon('series'), run: () => showSeries(this,h) },
        { cmd:'book',label: tr('化合物档案')+'…', hidden:!!em, icon:commandIcon('book'), search:'HRMS NMR Gaussian ORCA GJF INP XYZ charge multiplicity 计算化学 优化坐标 电荷 多重度 记录 档案 批次 收率', run:()=>showNotebook(this,h) },
        '-',
        { label: tr('反应分析'), icon:'reactionAnalysis', sub: [
          { cmd:'table',label: tr('反应计量表…'), icon:commandIcon('table'), run: () => this.showAnalysis('reaction') },
          { cmd:'flow',label: tr('多步反应投料')+'…', icon:commandIcon('flow'), ...needsArrow, search:'route demand plan mass materials PMI RME 收率 计量 合成路线 multistep 多步',run:()=>showPlan(this,h) },
          { cmd:'review',label: tr('检查反应路线')+'…', icon:commandIcon('review'), ...needsArrow, search:'review reaction route multistep balance archive export RXN SVG PDF ZIP 多步 按步骤导出 收率 守恒', run:()=>this.reviewRoute() },
          { cmd:'mapping',label: tr('反应原子映射…'), icon:commandIcon('mapping'), run: () => showReaction(this,h) },
        ] },
      ] },
      { label: tr('帮助'), items: [
        { label: tr('查找命令…'), key:'Ctrl+Shift+P', icon:'search', search:false, run:()=>this.showCommandSearch() },
        { label: tr('图文使用手册…'), icon:'guide', priority:3, search:'help guide manual PDF', run: () => this.showManual() },
        { label: tr('快捷键与操作'), key: 'F1', run: () => this.showShortcuts() },
        { label: tr('自定义原子快捷键…'), search:'hotkey shortcut', run: () => showHotkeys(this, h) },
        '-',
        { label: tr('Word / PPT 诊断…'), hidden: !this.desktop, run: () => this.showOfficeDiag() },
        { label: tr('错误记录…'), search:'error log bug', run: () => this.showErrors() },
        '-',
        { label: tr('软件更新…'), hidden: !this.desktop || !!app.embed, run: () => this.showUpdates() },
        { label: tr('关于 OpenDraw'), run: () => this.showAbout() },
      ] },
    ];
  }

  showRotation() { return showRotation(this,h); }

  perspectiveItems() {
    const ed=this.ed, enabled=canTilt(ed);
    const items=[{
      label:tr('结构透视'), icon:'perspective', key:'Ctrl+Shift+D', checked:!!ed.tiltMode,
      title:enabled ? tr('拖动调整结构透视') : tr('请先选中完整的分子结构。'),
      search:'structure perspective tilt 深度 倾斜 纸面', disabled:!enabled, run:()=>setTiltMode(ed,!ed.tiltMode),
    }];
    if (enabled) {
      const {tilted,shaded}=selectionTilt(ed);
      if (tilted) items.push(
        {label:tr('近粗远细'),checked:shaded,icon:shaded?'check':null,run:()=>changeTilt(ed,'shade')},
        {label:tr('还原正视图'),run:()=>changeTilt(ed,'reset')});
    }
    return items;
  }

  alignmentCount(fragments = this.ed.selectedFragments()) {
    const { texts, arrows, graphics } = this.ed.sel;
    let units = fragments.length + arrows.size;
    for (const id of graphics) if (!graphicAtoms(this.doc.graphics.get(id))) units++;
    for (const id of texts) if (!this.doc.arrowCaptions.has(id)) units++;
    return units;
  }

  alignItems(units = this.alignmentCount()) {
    const ed = this.ed;
    return [
      { label: tr('左对齐'), icon: 'alignLeft', key:'Ctrl+Shift+Alt+L', run: () => ed.alignSelection('left') },
      { label: tr('水平居中'), icon: 'alignHCenter', key:'Ctrl+Shift+Alt+C', run: () => ed.alignSelection('hcenter') },
      { label: tr('右对齐'), icon: 'alignRight', key:'Ctrl+Shift+Alt+R', run: () => ed.alignSelection('right') },
      '-',
      { label: tr('顶端对齐'), icon: 'alignTop', key:'Ctrl+Shift+Alt+T', run: () => ed.alignSelection('top') },
      { label: tr('垂直居中'), icon: 'alignVCenter', key:'Ctrl+Shift+Alt+M', run: () => ed.alignSelection('vcenter') },
      { label: tr('底端对齐'), icon: 'alignBottom', key:'Ctrl+Shift+Alt+B', run: () => ed.alignSelection('bottom') },
      '-',
      { label: tr('水平等距分布'), icon: 'distH', key:'Ctrl+Shift+Alt+H', disabled: units < 3, run: () => ed.distributeSelection('h') },
      { label: tr('垂直等距分布'), icon: 'distV', key:'Ctrl+Shift+Alt+V', disabled: units < 3, run: () => ed.distributeSelection('v') },
    ].map(it => it === '-' || units >= 2 ? it : { ...it, disabled: true });
  }

  showAnalysis(kind,source) { return showAnalysis(this,h,kind,source); }
  showSpectra(kind) { return showSpectra(this,h,kind); }
  showUpdates() { return this.app.updates.show(this,h); }
  showReplaceText() { return showReplaceText(this,h); }
  showNamingWorkbench() { return showNamingWorkbench(this,h); }

  // Structure names and record-level review.
  nameItems(compact = false) {
    const app = this.app, none = !this.ed.selectedAtomIds().size;
    const workbench = { cmd:'naming',label: tr('命名工作台…'), key: 'Ctrl+K', disabled: !this.doc.atoms.size, icon:commandIcon('naming'), priority:10, search:'IUPAC name naming', run: () => this.showNamingWorkbench() };
    const chinese = { cmd:'cn',label: tr('生成中文名称'), disabled: none, run: () => app.generateNames('zh') };
    const english = { cmd:'en',label: tr('生成英文名称'), disabled: none, run: () => app.generateNames('en') };
    const special = [
      { label: tr('查看离子名称…'), disabled: none, run: () => app.showSelectedIonName() },
      { label: tr('查看生化专用名…'), disabled: none, run: () => app.showBiochemicalName() },
    ];
    return compact
      ? [chinese, english, { label: tr('更多命名方式'), sub: [...special, '-', workbench] }]
      : [workbench, chinese, english, ...special];
  }

  showBiochemicalResult(result,title=tr('生化专用名')) {
    const body = h('div',{class:'bio-result'},
      result.common?h('div',{class:'nw-common'},h('strong',{lang:'zh-CN'},result.common.zh),h('span',{lang:'en'},result.common.en)):null,
      h('p',{lang:'zh-CN'},result.zh),h('p',{lang:'en'},result.en));
    const copy = (label, value) => ({ label, emphasis:true, run: async () => {
      try {await backend.copyText(value,{systemOnly:true});} catch(err) {this.toast(tr('复制名称失败：')+(err.message||err),'err');}
      return false;
    } });
    return this.openModal(title, body, [
      copy(tr('复制中文名'), result.zh), copy(tr('复制英文名'), result.en), { label: tr('关闭'), defaultAction:true },
    ]);
  }

  recordItems() {
    const app = this.app;
    const { frags, recs, mixed } = app.selectionRecords();
    const multi = recs.some((r) => this.doc.recordFragments(r).length > 1);
    return [
      { label: tr('合并记录')+(recs.length>1?'…':''), search:[tr('归为一组'),tr('合并为一条记录…'),'归为一组 合并为一条记录'].join(' '), disabled: !frags.length || (recs.length === 1 && !mixed.length && frags.every((f) => this.doc.fragmentRecord(f) === recs[0])), run: () => app.mergeRecords() },
      { label: tr('拆分记录'), search:[tr('拆为独立组'),'拆为独立组'].join(' '), disabled: !multi, run: () => app.splitRecords() },
      { label: tr('选择整条记录'), search:[tr('选择这一组'),'选择这一组'].join(' '), disabled: recs.length !== 1, run: () => app.selectRecord(recs[0]) },
      '-',
      { label: tr('移除记录（保留结构）')+'…', search:[tr('清除名称与字段'),tr('清空名称和数据（保留结构）'),'清除名称与字段 清空名称和数据'].join(' '), disabled: !recs.length, explicitPick:true, run: () => app.clearRecords() },
    ];
  }

  buildMenubar() {
    const bar = document.getElementById('menubar');
    bar.innerHTML = '';
    [tr('文件'), tr('编辑'), tr('视图'), tr('结构'), tr('对象'), tr('分析'), tr('帮助')].forEach((label, i) => {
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
    const el = this.renderMenu(def.items, false, null, def.textMenu);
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

  renderMenu(items, isSub = false, parentItem = null, textMenu = false) {
    // Keep command glyphs available to the quick bar. Long groups of
    // named analyses only need state, shortcut and disclosure indicators.
    const el = h('div', { class: textMenu ? 'menu menu-text' : 'menu', role: 'menu' });
    let subEl = null, hoverTimer = 0;
    const cancelHover = () => { clearTimeout(hoverTimer); hoverTimer = 0; };
    const closeSub = () => {
      cancelHover();
      if (!subEl) return;
      subEl._closeSub?.();
      subEl._for?.setAttribute('aria-expanded','false');
      subEl.remove(); el._sub = subEl = null;
    };
    el._closeSub = closeSub;
    // Allow the pointer to cross an adjacent row on the way to a long submenu.
    // A click or keyboard action always takes effect immediately.
    const hover = (b,open) => {
      cancelHover();
      if (!subEl || subEl._for === b) { open(); return; }
      hoverTimer = setTimeout(() => {
        if (el.isConnected && b.matches(':hover')) open();
      }, 145);
    };
    el.addEventListener('scroll', () => {
      if (subEl && !subEl.contains(document.activeElement)) closeSub();
    }, {passive:true});
    // keys: up / down / Home / End move through the items, right (or Enter)
    // opens a submenu, left closes it again
    el.addEventListener('keydown', (e) => {
      const list = [...el.querySelectorAll('.mi:not([disabled])')];
      const i = list.indexOf(document.activeElement);
      let to = null;
      if (e.key === 'ArrowDown') to = list[(i + 1) % list.length];
      else if (e.key === 'ArrowUp') to = list[(i - 1 + list.length) % list.length];
      else if (e.key === 'Home') to = list[0];
      else if (e.key === 'End') to = list[list.length - 1];
      else if (el.classList.contains('alltools') && i >= 0 && ['ArrowRight','ArrowLeft'].includes(e.key)) {
        const from = list[i].getBoundingClientRect();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        let best = Infinity;
        for (const button of list) {
          const r = button.getBoundingClientRect(), dx = (r.left - from.left) * dir;
          if (dx < 1) continue;
          const cost = Math.abs(r.top - from.top) + dx;
          if (cost < best) { to = button; best = cost; }
        }
        if (!to) { e.preventDefault(); e.stopPropagation(); }
      }
      else if ((e.key === 'ArrowLeft' || e.key === 'Escape') && isSub && parentItem) {
        e.preventDefault(); e.stopPropagation();
        parentItem.parentElement?._closeSub?.(); parentItem.focus(); return;
      }
      if (to) { e.preventDefault(); e.stopPropagation(); closeSub(); to.focus(); }
    });
    for (const it of items) {
      if (it === '-') { el.append(h('div', { class: 'msep', role: 'separator' })); continue; }
      if (it.hidden) continue;
      if (it.head) { el.append(h('div', { class: 'mhead' }, it.head)); continue; }
      // (a setting that is on or off says so to screen readers too)
      const b = h('button', { class: 'mi' + (it.sub ? ' sub' : ''), type: 'button', role: it.checked != null ? 'menuitemcheckbox' : 'menuitem', 'aria-checked': it.checked != null ? String(!!it.checked) : null, disabled: it.disabled || null, title: it.title || null, 'aria-description':it.title||null },
        textMenu ? null : h('span', { class: 'mi-ic', html: it.iconHtml != null ? it.iconHtml : it.icon ? icon(it.icon) : '' }),
        h('span', { class: it.truncate ? 'mi-label mi-long' : 'mi-label' }, it.label, it.tag ? h('span', { class: 'mi-tag' }, it.tag) : null),
        it.key ? h('span', { class: 'mi-key' }, shortcut(it.key)) : null);
      if (it.toolChoice) b.setAttribute('role', 'menuitemradio');
      if ((it.toolChoice && it.checked) || (it.checked != null && it.icon && it.icon !== 'check' && it.iconHtml == null)) b.classList.add('mi-live');
      if (it.sub) {
        b.setAttribute('aria-haspopup', 'menu');
        b.setAttribute('aria-expanded','false');
        const openSub = (focus) => {
          cancelHover();
          if (b.disabled) { closeSub(); return; }
          if (!(subEl?.isConnected && subEl._for === b)) {
            closeSub();
            subEl = this.renderMenu(it.sub, true, b, textMenu);
            subEl._for = b;
            subEl.addEventListener('pointerenter',cancelHover);
            b.setAttribute('aria-expanded','true');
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
        b.addEventListener('pointerenter', () => hover(b, () => openSub(false)));
        b.addEventListener('click', () => openSub(true));
        b.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); openSub(true); } });
      } else {
        b.addEventListener('pointerenter', () => hover(b, closeSub));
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
    p.el._closeSub?.();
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
      const b = h('button', { class: 'iconbtn', type: 'button', title:shortcut(title), 'aria-label':label, html:icon(ic) });
      b.addEventListener('click', run);
      this.qbItems.push({ el: b, icon: ic, label, run, drop });
      return b;
    };
    const em = this.embed && !this.embed.orphaned;
    q.append(
      ...(em ? [btn('save', tr('更新文档 (Ctrl+S)'), tr('更新文档'), () => app.save(), 6)] : [
        btn('newDoc', tr('新建 (Ctrl+N)'), tr('新建'), () => app.newDoc(), 1),
        btn('open', tr('打开 (Ctrl+O)'), tr('打开…'), () => app.open(), 2),
        btn('save', tr('保存 (Ctrl+S)'), tr('保存'), () => app.save(), 6),
      ]),
      h('span', { class: 'sep' }),
    );
    // Register commands in display order so the overflow menu follows the same sequence.
    this.qUndo = btn('undo', tr('撤销 (Ctrl+Z)'), tr('撤销'), () => app.history.undo(), 10);
    this.qRedo = btn('redo', tr('重做 (Ctrl+Y)'), tr('重做'), () => app.history.redo(), 10);
    const names=btn('naming',tr('对照中英文名称并导出表格 (Ctrl+K)'),tr('命名工作台…'),()=>this.showNamingWorkbench(),8);
    names.className='textbtn nw-launch';
    names.append(h('span',{},tr('命名工作台')));
    q.append(this.qUndo, this.qRedo, h('span', { class: 'sep' }), names, h('span', { class: 'sep' }));
    // 复制图片 | ▾: the main part copies at once, in the format its label
    // names (a picture, or an editable object for Word / PPT); the arrow
    // chooses the format (that becomes the main part's) or another one
    this.qCopyLabel = h('span');
    this.qCopyIcon = h('span', { class: 'tb-ic' });
    this.qCopyMain = h('button', { class: 'split-main', type: 'button' }, this.qCopyIcon, this.qCopyLabel);
    this.qCopyMain.addEventListener('click', () => (this.copyMainKind() === 'ole' ? app.copyOle() : app.copy(false)));
    this.qCopyArrow = h('button', { class: 'split-arrow', type: 'button', title: tr('选择复制的格式'), 'aria-label': tr('选择复制的格式'), 'aria-haspopup': 'menu', 'aria-expanded': 'false', html: icon('chevron') });
    this.qCopyArrow.addEventListener('click', () => this.openCopyMenu(this.qCopyArrow));
    this.qCopyMain.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); this.openCopyMenu(this.qCopyArrow); } });
    this.qCopy = h('div', { class: 'textbtn splitbtn', role: 'group', 'aria-label': tr('复制') }, this.qCopyMain, this.qCopyArrow);
    this.qCopyItem = { el: this.qCopy, label: tr('复制…'), run: () => this.openCopyMenu(this.qMore), drop: 9 };
    this.qbItems.push(this.qCopyItem);
    this.updateCopyButton();
    q.append(this.qCopy, btn('export', tr('导出 PNG / PDF / SVG / EMF / CDXML / MOL… (Ctrl+E)'), tr('导出…'), () => this.showExport(), 7));
    const find=btn('search',tr('查找命令')+shortcut(' (Ctrl+Shift+P)'),tr('查找命令…'),()=>this.showCommandSearch(),5);
    find.setAttribute('aria-label',tr('查找命令'));
    find.setAttribute('aria-keyshortcuts','Control+Shift+P');
    q.append(h('span', { class: 'sep' }), find);
    decorateQuickbar(this,q,h,btn);
    this.qMore = h('button', { class: 'iconbtn qmore', type: 'button', title: tr('更多按钮'), 'aria-label':tr('更多按钮'), html: icon('more'), hidden: true });
    this.qMore.setAttribute('aria-haspopup','menu');
    this.qMore.setAttribute('aria-expanded','false');
    const more = (focus) => {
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
      this.qMore.setAttribute('aria-expanded','true');
      this.popup = { kind: 'qmore', el, anchor: this.qMore, close: () => {
        this.qMore.classList.remove('open'); this.qMore.setAttribute('aria-expanded','false');
      } };
      if (focus) el.querySelector('.mi:not([disabled])')?.focus();
    };
    this.qMore.addEventListener('pointerdown', (e)=>{if(!e.button){e.preventDefault();more(false);}});
    this.qMore.addEventListener('click',(e)=>{if(!e.detail)more(true);});
    this.qMore.addEventListener('keydown',(e)=>{if(e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();more(true);}});
    q.append(this.qMore);
  }

  // what the main part of the copy button does: 'image' or 'ole' (an
  // editable object exists only in the desktop program)
  copyMainKind() { return this.desktop && this.app.settings.copyMain === 'ole' ? 'ole' : 'image'; }

  // its label names the format; its tooltip also says what is copied
  updateCopyButton() {
    if (!this.qCopyMain) return;
    const kind = this.copyMainKind(), ole = kind === 'ole';
    const label = ole ? tr('复制可编辑对象') : tr('复制图片');
    const changed = this.qCopyLabel.textContent !== label;
    const glyph = copyIcon(kind);
    if (this.qCopyItem.icon !== glyph) {
      this.qCopyItem.icon = glyph;
      this.qCopyIcon.innerHTML = icon(glyph);
    }
    if (changed) this.qCopyLabel.textContent = label;
    this.qCopyMain.setAttribute('aria-keyshortcuts',ole?'Control+J':'Control+C');
    this.qCopyMain.title = label + colon() + (this.ed?.hasSelection() ? tr('选中的内容') : tr('整张图')) + paren(shortcut(ole ? tr('Ctrl+J；粘贴到 Word / PPT 后双击可回到 OpenDraw 修改') : 'Ctrl+C'));
    if (changed && this.qCopy.isConnected) this.layoutTopbar();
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
      { head: this.ed.hasSelection() ? tr('复制选中的内容') : tr('复制整张图（没有选中内容）') },
      { label: tr('可编辑对象（Word / PPT 里双击可改）'), key: 'Ctrl+J', hidden: !this.desktop, icon: copyIcon('ole'), checked: main === 'ole', title: tr('复制，并让“复制”按钮以后都复制可编辑对象')+' · '+tr('粘贴到 Word / PowerPoint 后，双击即可回到 OpenDraw 修改'), run: () => { this.setCopyMain('ole'); app.copyOle(); } },
      { label: tr('图片'), key: 'Ctrl+C', icon: copyIcon('image'), checked: main === 'image', title: this.desktop ? tr('复制，并让“复制”按钮以后都复制图片') : null, run: () => { this.setCopyMain('image'); app.copy(false); } },
      '-',
      { label: tr('其他格式'), sub: [
        { label: 'SMILES', run: () => app.copyAs('smiles') },
        { label: tr('MOL 文本'), run: () => app.copyAs('mol') },
        { label: 'InChI', run: () => app.copyAs('inchi') },
        { label: 'InChIKey', run: () => app.copyAs('inchikey') },
        { label: tr('SVG 代码'), run: () => app.copyAs('svg') },
        { label: tr('CDXML 文本（ChemDraw）'), run: () => app.copyAs('cdxml') },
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
  zoomBox() { startZoomBox(this,h); }

  buildZoom() {
    const z = document.getElementById('sbZoom');
    z.innerHTML = '';
    const b = (ic, title, run) => { const x = h('button', { class: 'sbbtn', type: 'button', title, 'aria-label': title, html: icon(ic) }); x.addEventListener('click', run); return x; };
    this.zoomLabel = h('button', { class: 'zval', type: 'button', title: tr('缩放比例'),
      'aria-expanded':'false','aria-haspopup':'dialog' }, '100%');
    this.zoomLabel.addEventListener('click', () => showZoom(this,h,this.zoomLabel));
    z.append(b('zoomOut', tr('缩小 (Ctrl+-，或 Ctrl+滚轮)'), () => this.ed.zoomBy(0.8)), this.zoomLabel, b('zoomIn', tr('放大 (Ctrl+=，或 Ctrl+滚轮)'), () => this.ed.zoomBy(1.25)), b('fit', tr('适合窗口 (Ctrl+0)'), () => this.ed.fit()));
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
    // Fold by priority. Undo and redo stay together.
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
    const T = (o, name, key = '', note = '') => Object.assign(o, { name, key, note, title: name + (key ? paren(key) : '') + (note ? clauseSep() + note : '') });
    const B = (variant, ic, name, key, note) => T({ tool: { kind: 'bond', variant }, icon: ic }, name, key, note);
    const R = (size, ic, name, key, aromatic = false) => T({ tool: { kind: 'ring', size, aromatic }, icon: ic }, name, key);
    const keys = elementShortcuts();
    const E = el => this.elementItem(el, keys);
    const A = (variant, ic, name, key, more = {}) => T({ tool: { kind: 'arrow', variant, ...more }, icon: ic }, name, key);
    const objects = objectPalette(T);
    return [
      { items: [{ split: 'select', title: tr('选择方式'), variants: [T({ tool: { kind: 'select' }, icon: 'select' }, tr('选择 / 移动（框选）'), 'V'), T({ tool: { kind: 'select', variant: 'lasso' }, icon: 'lasso' }, tr('套索选择'), 'V', tr('沿要选的部分画一圈'))] }, T({ tool: { kind: 'erase' }, icon: 'erase' }, tr('橡皮擦'), 'E')] },
      { label: tr('键'), items: [B('single', 'single', tr('单键'), '1'), B('double', 'double', tr('双键'), '2', tr('单击双键切换偏置位置')), B('triple', 'triple', tr('三键'), '3'), B('wedge', 'wedge', tr('实楔键'), 'W', tr('再点一次翻转方向')), B('hashw', 'hashw', tr('虚楔键'), 'H'),
        { split: 'bond', title: tr('更多键型'), variants: [B('dative', 'dative', tr('配位键'), '', tr('连接给体与受体。画反应箭头请按 A。')), B('hash', 'hash', tr('虚键（平行）')), B('wavy', 'wavy', tr('波浪键（构型不定）')), B('bold', 'bold', tr('粗键')), B('dash', 'dash', tr('虚线键')), B('either', 'either', tr('交叉双键（顺反未定）'))] }] },
      { label: tr('链与环'), items: [T({ tool: { kind: 'chain' }, icon: 'chain' }, tr('碳链'), 'Z', tr('拖动时可输入新增碳数，Ctrl 拖动转弯')), R(6, 'benzene', tr('苯环'), 'B', true), R(6, 'ring6', tr('环己烷'), '6'), R(5, 'ring5', tr('环戊烷'), '5'),
        T({ action: 'templates', icon: 'templates' }, tr('结构模板库'), '', tr('杂环、稠环、荧光团、氨基酸…')),
        { split: 'ring', title: tr('更多环'), variants: [R(3, 'ring3', tr('环丙烷')), R(4, 'ring4', tr('环丁烷'), '4'), R(7, 'ring7', tr('环庚烷'), '7'), R(8, 'ring8', tr('环辛烷'), '8'),
          T({tool:{kind:'ring',size:6,variant:'chairL'},icon:'chairL'},tr('椅式环己烷（左高）'),'9'),
          T({tool:{kind:'ring',size:6,variant:'chairR'},icon:'chairR'},tr('椅式环己烷（右高）'),'0')] }] },
      { label: tr('原子'), items: [E('C'), E('N'), E('O'), E('S'), E('Cl'),
        { split: 'atom', title: tr('更多元素'), variants: [E('F'), E('Br'), E('I'), E('P'), E('H'), E('B'), T({ action: 'periodic', icon: 'periodic' }, tr('元素周期表…'))] }] },
      { label: tr('标注'), items: [T({ tool: { kind: 'text' }, icon: 'text' }, tr('文字'), 'T', tr('试剂条件、化合物编号')),
        { split: 'charge', title: tr('电荷与自由基'), variants: [T({ tool: { kind: 'charge', delta: 1 }, icon: 'chargePlus' }, tr('正电荷')), T({ tool: { kind: 'charge', delta: -1 }, icon: 'chargeMinus' }, tr('负电荷')), T({ tool: { kind: 'radical' }, icon: 'radical' }, tr('自由基'))] },
        { split: 'arrow', title: tr('箭头'), variants: [A('arrow', 'arrow', tr('反应箭头'), 'A'), A('equil', 'equil', tr('可逆 / 平衡箭头')), A('resonance', 'resonance', tr('共振箭头')), A('retro', 'retro', tr('逆合成箭头')), A('curved', 'curved', tr('弯箭头（电子对转移）')), A('fishhook', 'fishhook', tr('鱼钩箭头（单电子转移）')), A('noreact', 'noreact', tr('不反应')), A('dashed', 'dashedArrow', tr('虚线箭头')), A('equil', 'equilForward', tr('平衡偏向产物'), '', { bias: 'forward' }), A('equil', 'equilReverse', tr('平衡偏向原料'), '', { bias: 'reverse' }), A('block', 'blockArrow', tr('空心粗箭头')), A('inhibit', 'inhibit', tr('抑制（⊣）')), A('dipole', 'dipole', tr('偶极箭头'))] },
        objects.link] },
      { label: tr('图形'), items: objects.items, parts: true },
    ];
  }

  // the shortcut column of a tool in menus
  toolKey(v) { return v.key || (v.hover ? tr('悬停 {0}', v.hover).replace(/ (?=\S+$)/, '\u00a0') : ''); }

  elementItem(el, keys = elementShortcuts()) {
    const hover = keys.get(el) || '', name = tr('原子') + ' ' + el;
    return { tool: { kind: 'atom', el }, el, name, key: '', hover, note: '',
      title: name + (hover ? paren(tr('悬停 {0}', hover)) : '') };
  }

  // The main face reuses the chosen element. The corner always retains
  // the periodic table, including when another tool is active.
  slotItem(it) {
    return it.action === 'periodic' && this.periodicElement ? this.elementItem(this.periodicElement) : it;
  }

  slotChoices(slot) {
    const list = slot.variants;
    if (slot.split !== 'atom' || !this.periodicElement) return list;
    // Preserve the saved slot indices and leave the table action last.
    return [...list.slice(0, -1), this.elementItem(this.periodicElement), list.at(-1)];
  }

  toolChoice(it) {
    if (!it.tool) return {};
    return { toolChoice: true, checked: this.toolMatches(it, this.ed.tool) };
  }

  // does palette entry `it` stand for the editor's current tool?
  toolMatches(it, t) {
    if (it.tool) {
      const bt = it.tool;
      return bt.kind === t.kind && (bt.variant || null) === (t.variant || null) && (bt.size || null) === (t.size || null) && !!bt.aromatic === !!t.aromatic && (bt.el || null) === (t.el || null) && (bt.delta || null) === (t.delta || null) && (bt.bias || null) === (t.bias || null);
    }
    if (it.action === 'templates') return t.kind === 'tpl';
    if (it.action === 'periodic') return t.kind === 'atom' && extraElement(t.el);
    return false;
  }

  // A deliberate drawing command clears the first-run choices. Passive tool
  // changes on load, tab switches and Undo must leave those choices alone.
  beginDrawing() {
    if (!this.doc.isEmpty() || this.esDismissed===this.app.docEpoch) return;
    this.esDismissed=this.app.docEpoch;
    this.updateEmpty();
  }

  // what a palette entry does when chosen
  useTool(it) {
    if (it.action === 'templates') { this.toggleTemplates(this.toolButtons.find((b) => b._it?.action === 'templates') || null); return; }
    if (it.action === 'periodic') { this.showPeriodicTable(); return; }
    this.ed.setTool(it.tool);
    if(!['select','erase'].includes(it.tool.kind))this.beginDrawing();
    this.syncTool();
  }

  // the face of a palette button: an icon, or an element symbol in its colour
  toolFace(b, it) {
    b.setAttribute('aria-label',it.name);
    if (it.key) b.setAttribute('aria-keyshortcuts', it.key);
    else b.removeAttribute('aria-keyshortcuts');
    b.classList.toggle('el', !!it.el);
    b.classList.toggle('small', !!(it.el && it.el.length > 1));
    if (it.el) {
      b.textContent = it.el;
      const ink = it.el === 'C' || it.el === 'H' ? '' : elementColor(it.el);
      b.style.color = elementToolInk(ink);
      b.style.setProperty('--dark-element', elementToolInk(ink,true));
    } else {
      b.innerHTML = icon(it.icon);
      b.style.color = '';
      b.style.removeProperty('--dark-element');
    }
    // a slot of several tools: the corner mark opens the others, and says so
    // itself (the button's own tooltip is the tool's name and key only)
    if (b._split) b.append(h('span', { class: 'split-mark', title: tr('{0}：单击、右键单击或长按', b._split.title), 'aria-hidden': 'true' }));
  }

  buildPalette() {
    const pal = document.getElementById('palette');
    pal.innerHTML = '';
    this.toolButtons = [];
    const S = this.app.settings;
    this.periodicElement = extraElement(S.paletteSlots?.tableElement) ? S.paletteSlots.tableElement : null;
    for (const g of this.paletteDefs()) {
      const grp = h('div', { class: 'group', role: 'group', 'aria-label': g.label || tr('选择') });
      if (g.label) grp.append(h('div', { class: 'glabel' }, g.label));
      for (const it of g.items) {
        const b = h('button', { class: 'tool', type: 'button' });
        if (it.split) {
          // a slot for several variants: shows the one last used
          const pick = clamp(Math.trunc(Number(S.paletteSlots?.[it.split])) || 0, 0, it.variants.length - 1);
          b.classList.add('split');
          b.setAttribute('aria-haspopup', 'menu');
          b.setAttribute('aria-expanded', 'false');
          b._split = it;
          b._it = this.slotItem(it.variants[pick]);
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
          if (it.action === 'templates') {
            b.setAttribute('aria-haspopup', 'dialog');
            b.setAttribute('aria-expanded', 'false');
          }
          b.addEventListener('click', () => this.useTool(it));
        }
        this.toolFace(b, b._it);
        b.title = b._it.title;
        if (it.split) b.setAttribute('aria-description', tr('{0}：右键、按住或按 ↓', it.title));
        b._tool = b._it.tool;
        b._action = b._it.action;
        this.toolButtons.push(b);
        grp.append(b);
      }
      pal.append(grp);
    }
    const all = h('button', { class: 'all-tools', type: 'button', title: tr('列出全部绘图工具'), 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, tr('全部工具'));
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
    it = this.slotItem(it);
    b._it = it; b._tool = it.tool; b._action = it.action;
    this.toolFace(b, it);
    b.title = it.title;
    const S = this.app.settings;
    const table = sp.split === 'atom' && extraElement(it.el) && S.paletteSlots?.tableElement !== it.el;
    if ((S.paletteSlots?.[sp.split] ?? 0) !== i || table) {
      S.paletteSlots = { ...S.paletteSlots, [sp.split]: i };
      if (table) S.paletteSlots.tableElement = it.el;
      this.app.saveSettings();
    }
  }

  openToolFlyout(b) {
    if (this.popup?.kind === 'flyout' && this.popup.anchor === b) { this.closePopup(); return; }
    this.closePopup();
    const sp = b._split;
    const t = this.ed.tool;
    const items = [{ head: sp.title }, ...this.slotChoices(sp).map((v) => ({
      label: v.name || v.title, key: this.toolKey(v), iconHtml: v.el ? menuElement(v.el) : icon(v.icon),
      ...this.toolChoice(v),
      title: v.tool && this.toolMatches(v, t) ? tr('当前工具') : v.note || null,
      run: () => { if (v.tool) this.setSlot(b, v); this.useTool(v); },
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
    (el.querySelector('.mi[aria-checked=true]') || el.querySelector('.mi'))?.focus();
  }

  // The all-tools flyout and command search must agree on split slots,
  // selected elements and the distinction between tool and object hotkeys.
  allToolItems() {
    // Group by the object being edited. The compact toolbar's split buttons
    // stay in their original order; columns and keyboard order agree here.
    const atomNames = {
      C:tr('碳'), N:tr('氮'), O:tr('氧'), S:tr('硫'), Cl:tr('氯'), F:tr('氟'),
      Br:tr('溴'), I:tr('碘'), P:tr('磷'), H:tr('氢'), B:tr('硼'),
    };
    const items = [], opens = [];
    const list = (head, entries, column) => {
      items.push({ head });
      opens.push(column);
      for (const it of entries) {
        for (const v of it.split ? this.slotChoices(it) : [it]) {
          items.push({
            label: v.name,
            symbol: v.el,
            alternate: atomNames[v.el],
            hoverBinding: v.hover,
            defaultKey: v.tool?.kind === 'select' && this.toolMatches(v, this.app.selectTool()),
            ...this.toolChoice(v),
            key: this.toolKey(v), title: v.hover || v.tool?.variant === 'dative' ? v.title : v.note || null,
            iconHtml: v.el ? menuElement(v.el) : icon(v.icon),
            run: () => {
              // (this list is built anew: find the slot and its variant by name and place)
              const slot = it.split ? this.toolButtons.find((b) => b._split?.split === it.split) : null;
              const sv = slot ? slot._split.variants[it.variants.indexOf(v)] : null;
              if (sv?.tool) this.setSlot(slot, sv);
              this.useTool(sv || v);
            },
          });
        }
      }
    };
    const [select, bonds, rings, atoms, notes, drawing] = this.paletteDefs();
    const slots = new Map([...notes.items, ...drawing.items].filter(it => it.split).map(it => [it.split, it]));
    const group = name => {
      const it = slots.get(name);
      list(it.title, [it], false);
      slots.delete(name);
    };
    list(tr('选择'), select.items, true);
    list(bonds.label, bonds.items, false);
    group('link');
    list(rings.label, rings.items, true);
    group('ringfill');
    group('bracket');
    list(atoms.label, atoms.items, true);
    group('charge');
    group('orbital');
    list(notes.label, notes.items.filter(it => !it.split), true);
    group('arrow');
    group('pen');
    for (const it of slots.values()) list(it.title, [it], it.split === 'shape');
    return {items, opens};
  }

  openAllTools(anchor) {
    if (this.popup?.kind === 'alltools') { this.closePopup(); return; }
    this.closePopup();
    const {items, opens} = this.allToolItems();
    // Keep each atom's hover shortcut distinct from the global tool keys.
    // The full command name and binding remain available in its tooltip.
    const el = this.renderMenu(items.map(it => it.symbol
      ? {...it, label:it.alternate || it.label, key:it.hoverBinding} : it));
    el.classList.add('alltools');
    el.setAttribute('aria-label',tr('全部工具'));
    let column, section;
    for (const node of [...el.children]) {
      if (node.classList.contains('mhead')) {
        if (opens.shift()) {
          column = h('div', {class:'tool-column',role:'presentation'});
          el.append(column);
        }
        section = h('div',{role:'group','aria-label':node.textContent});
        column.append(section);
      }
      section.append(node);
    }
    const atomHead = el.querySelector('.mi-el')?.closest('[role=group]')?.querySelector('.mhead');
    if (atomHead && atomHead.parentElement.querySelector('.mi-key')) {
      atomHead.classList.add('atom-head');
      atomHead.append(h('span', {}, tr('指向原子时')));
    }
    const r = anchor.getBoundingClientRect();
    el.style.setProperty('--tools-left', `${r.right + 4}px`);
    el.style.top = '8px';
    document.getElementById('popups').append(el);
    anchor.classList.add('open');
    anchor.setAttribute('aria-expanded','true');
    this.popup = { kind: 'alltools', el, anchor, close: () => {
      anchor.classList.remove('open'); anchor.setAttribute('aria-expanded','false');
    } };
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
        if (v?.action === 'periodic') {
          this.periodicElement = t.el;
          if (b._it.tool?.el !== t.el) this.setSlot(b, v);
        } else if (v && v !== b._it) this.setSlot(b, v);
        on = !!v;
      } else on = this.toolMatches(b._it, t);
      if (b._it.action === 'templates') {
        const name = on && t.tpl ? (t.tpl.id ? t.tpl.name : tr(t.tpl.name)) : '';
        b.title = name ? b._it.name + paren(name) : b._it.title;
        b.setAttribute('aria-label', name ? b.title : b._it.name);
      }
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
    this.pProps = h('section', { class: 'panel main', id: 'pProps', 'aria-label': tr('属性') }, h('div', { class: 'body' }));
    // a field left by a click: its commit runs before the focus has arrived
    // where the click put it; a rebuild then waits for it (see refreshProps)
    this.pProps.addEventListener('focusout', () => { this._focusMoving = true; setTimeout(() => { this._focusMoving = false; }, 0); }, true);
    ins.append(this.pProps);
    this.live=liveInspector(this,h,ins);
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
    // The default is 264px on compact screens. Keep some room to grow
    // even there. The live column also has the canvas limits in review.css.
    const panel = document.getElementById('app');
    const widthRange = () => {
      const w = window.innerWidth;
      const available = panel.classList.contains('reviewing') ? Math.round(w * .51) : w;
      const max = Math.max(0, Math.min(560, w - 112, available, Math.max(288, Math.floor(w * .36))));
      return {min: Math.min(240, max), max};
    };
    const panelWidth = value => {
      const {min, max} = widthRange();
      return clamp(Math.round(value), min, max);
    };
    // Clamping on resize must not replace a saved desktop preference.
    const applyWidth = () => {
      const width = this.app.settings.inspectorWidth;
      if (Number.isFinite(width)) panel.style.setProperty('--ins-w', panelWidth(width) + 'px');
      else panel.style.removeProperty('--ins-w');
      this.layoutStatusbar();
      this._updateInspectorGrip?.();
    };
    this.applyInspectorWidth = applyWidth;
    applyWidth();
    if (!this._insResize) {
      this._insResize = true;
      window.addEventListener('resize', () => this.applyInspectorWidth?.());
    }
    if (!document.querySelector('.ins-grip')) {
      const grip = h('div', { class: 'ins-grip', title: tr('拖动调整属性面板宽度，双击恢复默认') });
      grip.setAttribute('role', 'separator');
      grip.setAttribute('aria-orientation', 'vertical');
      grip.setAttribute('aria-label', tr('面板宽度，左右方向键调整，Home 恢复默认'));
      grip.tabIndex = 0;
      ins.before(grip);
      const leftDock=()=>document.getElementById('app').dataset.dock==='left'&&matchMedia('(min-width:830px)').matches;
      grip.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        grip.setPointerCapture(e.pointerId);
        grip.classList.add('drag');
        const start = e.clientX, width = ins.getBoundingClientRect().width;
        const direction = leftDock() ? 1 : -1;
        const move = (ev) => {
          if (!(ev.buttons & 1)) { up(); return; }
          const w = panelWidth(width + (ev.clientX - start) * direction);
          if (w === Math.round(ins.getBoundingClientRect().width)) return;
          this.app.settings.inspectorWidth = w;
          panel.style.setProperty('--ins-w', w + 'px');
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
        delete this.app.settings.inspectorWidth;
        applyWidth();
        this.app.saveSettings();
      });
      grip.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return;
        e.preventDefault(); e.stopPropagation();
        if (e.key === 'Home') delete this.app.settings.inspectorWidth;
        else {
          const width = Math.round(ins.getBoundingClientRect().width);
          const next = panelWidth(width + ((e.key === 'ArrowLeft') !== leftDock() ? 16 : -16));
          if (next === width) return;
          this.app.settings.inspectorWidth = next;
        }
        applyWidth(); this.app.saveSettings();
      });
      const updateGrip = () => {
        const width = Math.round(ins.getBoundingClientRect().width);
        if (!width) return;
        const {min, max} = widthRange();
        grip.setAttribute('aria-valuemin', String(min));
        grip.setAttribute('aria-valuemax', String(max));
        grip.setAttribute('aria-valuenow', String(width));
      };
      // The viewport cap can change without changing the panel itself.
      this._updateInspectorGrip = updateGrip;
      new ResizeObserver(updateGrip).observe(ins);
      updateGrip();
    }
  }

  noticeCurrent(t) {
    return (!t._owner || t._owner === this.doc) &&
      (t._revision == null || t._revision === this.doc.version) &&
      (t._selection == null || t._selection === (this.ed.selectionRevision || 0));
  }

  retireStaleNotices() {
    // Record IDs belong to a document. A suggested conversion also belongs
    // to a particular revision. Leave recovery and global notices alone.
    for(const toast of document.querySelectorAll('#toasts .toast')){
      if (!this.noticeCurrent(toast)) toast._retire?.();
    }
  }

  refresh() {
    this.retireStaleNotices();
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
    this.retireStaleNotices();
    this.app.tabs?.render();
    this.refreshProps();
    this.updateStatus();
    this.updateEmpty();
    this.updateUndo();
    this.updateStyleSwitch();
    if (this.doc.settings.showStereo) this.app.computeStereo();
  }

  onSelection() {
    if (document.getElementById('toasts')?.childElementCount) this.retireStaleNotices();
    this.refreshProps(); this.updateStatus(); this.updateCopyButton();
  }
  onHover() { this.updateHint(); }
  onPointer() {}

  updateUndo() {
    if (!this.qUndo) return;
    this.qUndo.disabled = !this.app.history.canUndo();
    this.qRedo.disabled = !this.app.history.canRedo();
    refreshQuickbar(this);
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
    const percent = this.ed.zoom * 100;
    const tab=this.app.tabs?.active;
    if(tab?.manualZoom!=null && tab.manualZoom!==this.ed.zoom)delete tab.manualZoom;
    this.zoomLabel.textContent = (this.ed.zoom===tab?.manualZoom ? trimNum(percent,2) : percent<25 ? trimNum(percent,1) : Math.round(percent))+'%';
    this.zoomLabel.setAttribute('aria-label',tr('缩放比例')+' '+this.zoomLabel.textContent);
    const wrap = document.getElementById('canvasWrap');
    wrap.classList.toggle('with-rulers', !!this.app.settings.rulers);
    wrap.classList.toggle('grid', !!this.app.settings.grid);
    if (this.app.settings.grid) {
      const g = this.doc.style.bondLength * 0.5 * this.ed.zpx;
      wrap.style.setProperty('--grid', `${g}px`);
      wrap.style.setProperty('--gx', `${this.ed.pan.x}px`);
      wrap.style.setProperty('--gy', `${this.ed.pan.y}px`);
      // (zoomed far out the fine lines would crowd: only every fourth stays)
      wrap.style.setProperty('--grid-minor', g < 7 ? 'transparent' : 'var(--grid-fine, #eef1f4)');
    }
  }

  setDocName() {}

  // A generated name is already visible below the structure. Leave a
  // short-lived copy action in the status bar so the result, and the next
  // caption beneath it, remain clickable at every zoom.
  offerNameCopy(text,lang,notice) {
    this.nameAction?.retire();
    const hint=document.getElementById('sbHint'),doc=this.app.doc,version=doc.version;
    const label=lang==='zh'?tr('复制中文名称'):tr('复制英文名称');
    const word=h('span',{},label);
    const button=h('button',{type:'button',class:'sb-name-action',title:notice,'aria-label':label},svgIcon('copy'),word);
    const line=h('span',{class:'sb-name-status','aria-live':'polite','aria-atomic':'true'},button);
    const active=()=>this.app.doc===doc&&doc.version===version&&this.nameAction?.button===button;
    let timer,copying=false;
    const retire=()=>{
      clearTimeout(timer);
      if(this.nameAction?.button!==button)return;
      this.nameAction=null;line.remove();this.layoutStatusbar();
    };
    // When the translated command and the import check share a narrow
    // window, prefer a language code to half a word. The accessible name
    // and the tooltip keep the full command.
    const fit=()=>{
      const full=button.getAttribute('aria-label');
      word.textContent=full;
      if(word.scrollWidth>word.clientWidth+1||hint.clientWidth<Math.min(hint.scrollWidth,68)){
        word.textContent=button.classList.contains('done')?'✓':lang==='zh'?'ZH':'EN';
        button.title=full;
        if(word.scrollWidth>word.clientWidth+1)word.textContent='';
      }else button.title=button.classList.contains('done')?full:notice;
    };
    this.nameAction={button,active,retire,fit};
    const hold=()=>clearTimeout(timer);
    const later=()=>{
      hold();
      if(!button.matches(':hover,:focus-visible')&&!copying)timer=setTimeout(retire,7000);
    };
    button.addEventListener('click',async()=>{
      if(!active())return retire();
      if(copying)return;
      copying=true;hold();
      try{
        await backend.copyText(text,{systemOnly:true});
        if(!active())return retire();
        word.textContent=tr('已复制名称');
        button.classList.add('done');
        button.title=word.textContent;
        button.setAttribute('aria-label',word.textContent);
        this.layoutStatusbar();
      }catch(e){
        if(active())this.toast(tr('复制到剪贴板失败：')+(e.message||e),'err');
      }finally{copying=false;if(active())later();}
    });
    for(const event of ['pointerenter','focus'])button.addEventListener(event,hold);
    for(const event of ['pointerleave','blur'])button.addEventListener(event,later);
    hint.after(line);this.layoutStatusbar();later();
  }

  updateHint() {
    const el = document.getElementById('sbHint');
    if (!el || !this.ed) return;
    const ed=this.ed, tool=ed.tool;
    const target=ed.hover?.keyboard && ed.hover;
    if (target) {
      const atom=target.type==='atom'&&ed.doc.atoms.get(target.id);
      const text=atom ? tr('原子')+' '+(atom.label||atom.el)+' · Enter' : tr('键级')+' · 1 / 2 / 3';
      el.setAttribute('aria-live','polite');
      if (el.textContent!==text) el.textContent=text;
      el.title=tr('无选区时，指向原子或键，按方向键沿结构移动。按 Esc 退出。');
      return;
    }
    el.removeAttribute('aria-live');
    // Keep the mode steady as the pointer crosses the drawing. During a
    // gesture its live value is already at the pointer.
    const active=this.toolButtons?.find(b=>this.toolMatches(b._it,tool))?._it;
    let name=active?.name||'';
    if(tool.kind==='select'&&!tool.variant)name=tr('选择');
    if(tool.kind==='tpl'&&tool.tpl)name=tool.tpl.id?tool.tpl.name:tr(tool.tpl.name);
    if(tool.kind==='atom')name=tr('原子')+' '+tool.el;
    const tilting=ed.drag?.kind==='tilt', tilt=tilting||ed.tiltMode||ed.hoverTilt;
    const txt=ed.pivotMode?tr('单击指定旋转中心'):tilt?(ed.tiltMode&&!tilting?tr('拖动调整结构透视'):tr('结构透视')):name;
    if(el.textContent!==txt)el.textContent=txt;
    el.title=ed.pivotMode?txt:tilt?tiltHelp():(this.hoverHint(tool,ed.hover)||active?.title||name);
  }

  // what a click (or drag) does on the object under the pointer with this tool
  hoverHint(tool, hv) {
    const doc = this.doc, k = tool.kind;
    if (!hv || (hv.type === 'atom' && !doc.atoms.has(hv.id)) || (hv.type === 'bond' && !doc.bonds.has(hv.id))) return '';
    if (k === 'ring' || (k === 'tpl' && tool.tpl)) {
      const pv = this.ed.preview;
      const what = k === 'ring' ? tr('环') : tr('模板');
      if (hv.type === 'bond') return pv?.note ? pv.note.hint : tr('单击稠合，拖动选边');
      if (hv.type !== 'atom') return '';
      if (pv?.link) return tr('单击：用一根键连上{0}', what);
      return k === 'ring' && doc.degree(hv.id) >= 2 ? tr('单击：以此原子为螺原子接环') : tr('单击：在此原子上接{0}', what);
    }
    const t = hv.type;
    switch (k) {
      case 'select': return t === 'atom' ? tr('原子标签')+' (Enter)' : t === 'bond' ? tr('键级')+' (1/2/3)' : '';
      case 'erase': return { atom: tr('单击：删除原子'), bond: tr('单击：删除这根键'), text: tr('单击：删除这段文字'), arrow: tr('单击：删除箭头'), graphic: tr('单击：删除这个图形') }[t] || '';
      case 'bond': return t === 'atom' ? tr('键') : t === 'bond' ? tr('单击：改键型') : '';
      case 'chain': return t === 'atom' ? tr('拖动：从此原子画碳链') : '';
      case 'atom': return t === 'atom' ? tr('单击：换成 {0}', tool.el) : '';
      case 'charge': return t === 'atom' ? tr('单击：电荷 {0}', tool.delta > 0 ? '+1' : '−1') : '';
      case 'text': return t === 'atom' ? tr('单击：编辑原子标签') : t === 'text' ? tr('单击：编辑文字') : '';
      default: return '';
    }
  }

  updateStatus() {
    const doc = this.doc;
    const ed = this.ed;
    if(this.nameAction&&!this.nameAction.active())this.nameAction.retire();
    const counts = document.getElementById('sbCounts');
    counts.textContent = tr('原子 {0}　键 {1}', doc.atoms.size, doc.bonds.size);
    counts.title = counts.textContent;
    if(ed.history.hidden){
      counts.replaceChildren(h('button',{type:'button',class:'fit-wide',title:tr('仅在画布中隐藏，保存完整文档时仍会保留。'),onclick:()=>viewObjects(this,'all')},tr('显示全部对象')));
    }
    const ck = document.getElementById('sbChecks');
    if (ck) {
      const n = doc.checks.size ? doc.usedChecks().filter((c) => !c.done).length : 0;
      ck.hidden = !n;
      if (n) ck.replaceChildren(svgIcon('warn'), h('span', {}, tr('导入待核对 {0}', n)));
    }
    const sizeEl = document.getElementById('sbSize');
    const sc = ed.measuredScene();
    let b = sc.bbox;
    if (ed.hasSelection()) {
      const bb = selectionInk(doc, sc, { atoms: ed.selectedAtomIds(), texts: ed.sel.texts, arrows: ed.sel.arrows, graphics: ed.sel.graphics }) || ed.selectionBox(sc);
      if (bb) b = bb;
    }
    // A selected skeletal vertex can have no printable ink. A zero-by-zero
    // point has no useful column fit, unlike a thin bond or a visible label.
    const w = b ? ptToCm(b.x2 - b.x1) : 0, hgt = b ? ptToCm(b.y2 - b.y1) : 0;
    if (w < 0.005 && hgt < 0.005) {
      sizeEl.textContent = ''; sizeEl.title = ''; this.layoutStatusbar(); return;
    }
    const cols = doc.style.columns;
    let fit = '';
    if (cols) {
      const span=figureWidthClass(doc.style,w);
      if (span==='single') fit = `<span class="fit-ok">${escapeHtml(tr('单栏 {0} cm 内', trimNum(cols[0],2)))}</span>`;
      else if (span==='double') fit = `<span class="fit-ok">${escapeHtml(tr('双栏 {0} cm 内', cols[1]))}</span>`;
      else if(span==='full')fit=`<span class="fit-ok">${escapeHtml(tr('通栏 {0} cm',fullWidthCm(doc.style)))}</span>`;
      else fit = `<span class="fit-wide">${escapeHtml(tr('超出图宽上限 {0} cm',maxWidthCm(doc.style)))}</span>`;
    }
    sizeEl.innerHTML = `${ed.hasSelection() ? tr('选区') : tr('图')} ${fmt(w)} × ${fmt(hgt)} cm${fit ? `<span class="sb-fit">${gap()}${fit}</span>` : ''}`;
    sizeEl.title = sizeEl.textContent;
    // too wide for the page: the note opens the layout that breaks it into rows
    const wide = sizeEl.querySelector('.fit-wide');
    if (wide && doc.arrows.size) {
      const go = h('button', { type: 'button', class: 'fit-wide', title: tr('整理反应式，按总宽自动换行') }, wide.textContent);
      go.addEventListener('click', () => this.showReactionLayout());
      wide.replaceWith(go);
    }
    // (the size may give way in a narrow window: then the counts' tooltip has it)
    counts.title = `${counts.textContent}${clauseSep()}${sizeEl.textContent}`;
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
      // Prefer a full action hint when the translated label is longer.
      // Very long hints still use the title, preserving zoom and import checks.
      if (hint.clientWidth >= 116 && hint.scrollWidth <= hint.clientWidth+1) break;
      bar.classList.add(c);
    }
    this.nameAction?.fit();
  }

  // --- style panel
  selectionStyle() {
    const ed = this.ed;
    if (!ed.hasSelection()) return null;
    const sids = new Set();
    for (const id of ed.selectedAtomIds()) sids.add(this.doc.atoms.get(id)?.sid || '');
    for (const id of ed.sel.texts) sids.add(this.doc.texts.get(id)?.sid || '');
    for (const id of ed.sel.arrows) sids.add(this.doc.arrows.get(id)?.sid || '');
    for (const id of ed.sel.graphics) sids.add(this.doc.graphics.get(id)?.sid || '');
    if (sids.size !== 1) return { mixed: true };
    const sid = [...sids][0];
    return sid ? this.doc.styles[sid] : this.doc.style;
  }

  updateStyleSwitch() {
    const st = this.doc.style;
    const p = matchPreset(st);
    const nm = document.getElementById('styleName');
    const name = p ? presetTitle(p) : st.name || tr('自定义');
    const changed = nm.textContent !== name;
    nm.textContent = name;
    const meta = tr('键长 {0} pt　字号 {1} pt', trimNum(st.bondLength, 2), trimNum(st.labelSize, 1));
    document.getElementById('styleMeta').textContent = meta;
    document.getElementById('styleSwitch').title = tr('文档样式：{0}（{1}），作用于整个文档。单击更换', name, meta);
    if (changed) this.layoutTopbar();
  }

  // --- properties
  // While the user works in the panel (typing, Tab between fields) the panel is
  // rebuilt after the current event, and focus goes back to the same control.
  refreshProps() {
    this.live?.refresh();
    if ((this.live?.mode && this.pProps.hidden) || this._quietProps) return;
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
    const graphics = [...sel.graphics].map((id) => doc.graphics.get(id)).filter(Boolean);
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
    const MANY = tr('多个值');
    // where the editing parts go: the panel, or its 编辑 tab for whole molecules
    let host = body;
    const none = !atoms.length && !bonds.length && !texts.length && !arrows.length && !graphics.length;
    const frags = atoms.length || bonds.length ? ed.selectedFragments() : [];
    // whole structures: every atom of each structure the selection touches
    const mol = atoms.length > 0 && frags.every((f) => f.every((id) => sel.atoms.has(id)));
    const parts = !mol && (atoms.length > 0 || bonds.length > 0);
    // A picked bond includes the two atom IDs for transforms and copying.
    // Present it as a bond, with a separate opt-in edit for its endpoints.
    const oneBond=parts&&bonds.length===1&&!texts.length&&!arrows.length&&!graphics.length&&
      atoms.length===2&&sel.atoms.has(bonds[0].a)&&sel.atoms.has(bonds[0].b);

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
    // Keep related actions together. Short checks fit on one line.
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
    // A reaction is not a single chemical composition. Show one selection
    // total, with the breakdown on the header for hover and screen readers.
    const detail=[];
    const add=(n,part)=>{if(n)detail.push(part);return n;};
    // Bond picks carry endpoints for transformations. Do not count the
    // same selection a second time unless it also includes a loose atom.
    const pickedEnds=parts&&bonds.length>1?new Set(bonds.flatMap(b=>[b.a,b.b])):null;
    const bondOnly=pickedEnds && atoms.length===pickedEnds.size && atoms.every(a=>pickedEnds.has(a.id));
    const count=(mol?add(frags.length,tr('{0} 个结构',frags.length)):
      add(bondOnly?0:atoms.length,tr('{0} 个原子',atoms.length))+add(bonds.length,tr('{0} 根键',bonds.length)))+
      add(texts.length,tr('{0} 段文字',texts.length))+add(arrows.length,tr('{0} 个箭头',arrows.length))+add(graphics.length,tr('{0} 个图形',graphics.length));
    const mixed=detail.length>1;
    const headLine=(title,value='',hint='')=>{
      const attrs={class:'ins-title',role:'heading','aria-level':2};
      if(hint){attrs.title=hint;attrs['aria-label']=title+', '+hint;}
      head.append(h('div',attrs,h('span',{class:'ins-name'},title),value?h('span',{class:'ins-count'},value):null));
    };
    const {sum,nf=0,frags:whole=[]}=none||mol?inspectorScope(doc,mol?frags.flat():null):{};
    // The canvas scope is also used after a gesture or a click on blank space.
    // Keep the correction available there, even when the transient notice ends.
    const pair=!mixed&&nf===1?loneDative(doc,whole[0]):null;
    const moreChem=(parent,ids='')=>section('chem',tr('更多化学信息'),'',{
      // Never auto-expand a suspected arrow based on another molecule's
      // preference. Still allow intentional inspection of a real dative bond.
      parent,open:pair?false:undefined,lazy:inner=>{
        inner.classList.add('chem-more');inner.dataset.ids=ids;this.fillChem(inner);
      }
    });
    const single=!!sum&&!mixed&&!pair;
    const showChoices=parent=>{
      const btn=(title,run)=>h('button',{type:'button',class:'linkbtn',onclick:run},title);
      const actions=h('div',{class:'chem-scope'});
      if(none)actions.append(h('p',{class:'note'},tr('选中一个结构查看化学信息。')));
      if(mol&&nf>1){
        actions.append(btn(tr('分子性质对比…'),()=>this.showAnalysis('compare')));
        if(nf<=24)actions.append(btn(tr('按比例计算')+'…',()=>showRatio(this,h,whole)));
      }
      if(nf===1&&!sum)actions.append(h('p',{class:'note'},tr('无法确定组成，请核对结构。')));
      if(doc.arrows.size&&mol)actions.append(btn(tr('反应计量表…'),()=>this.showAnalysis('reaction')));
      parent.append(actions);
    };
    if(none)headLine(tr('画布'),nf>1?tr('{0} 个结构',nf):'');
    else if(oneBond){
      const b=bonds[0];
      const label=b.order===9?tr('配位键'):b.order===3?tr('三键'):b.order===2?
        (b.stereo==='either'?tr('交叉双键（顺反未定）'):tr('双键')):
        ({wedge:tr('实楔键'),hashw:tr('虚楔键'),hash:tr('虚键（平行）'),wavy:tr('波浪键（构型不定）'),bold:tr('粗键'),dash:tr('虚线键')})[b.stereo]||tr('单键');
      headLine(label);
    }
    else if(mixed)headLine(tr('已选 {0} 项',count),'',detail.join(listSep()));
    else if(mol)headLine(single?tr('分子'):detail[0]);
    else if(count>1)headLine(detail[0]);
    else if(parts&&atoms.length)headLine(tr('原子'),atoms[0].label||atoms[0].el);
    else headLine(parts?tr('键'):texts.length?tr('文字'):graphics.length?graphicTitle(graphics[0]):tr('箭头'));
    const polymer=doc.repeatUnits.length&&single&&repeatInspector(this,h,sum.frags.flat());
    if(polymer)head.append(polymer);
    else if(single) {
      const formula=h('div',{class:'ins-formula',html:formulaHtml(sum.total)});
      if(sum.masses.mw>0)formula.append(h('span',{class:'ins-mw',title:tr(RELATIVE_MASS_TIP),html:MR+' '+fmt(sum.masses.mw,2)}));
      head.append(formula);
    }

    // ---- name of the molecule record
    const rs = mol || parts ? app.selectionRecords() : null;
    if (mol && single) {
      const { recs, loose } = rs;
      if (recs.length === 1 && !loose) {
        const rec = doc.records.get(recs[0]);
        const name = h('input', { type: 'text', value: rec.name, placeholder: tr('可选'), maxlength: MAX_RECORD_NAME, 'aria-label': tr('记录名'), title: tr(RECORD_NAME_TIP) });
        fieldKeys(name, (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } });
        name.addEventListener('change', () => { const v = recordName(name.value); if (v !== rec.name) mutate(() => { rec.name = v; userEdited(rec, { name: true }); }); });
        head.append(h('div', { class: 'field' }, h('label', {}, tr('记录名'), nameTag(rec, staleRecords(doc, [rec.id]).length > 0)), name));
      } else if (!recs.length && frags.length === 1) {
        const name = h('input', { type: 'text', value: '', placeholder: tr('可选'), maxlength: MAX_RECORD_NAME, 'aria-label': tr('记录名'), title: tr(RECORD_NAME_TIP) });
        fieldKeys(name, (e) => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } });
        name.addEventListener('change', () => {
          const v = recordName(name.value).trim();
          if (!v) return;
          // like mutate(): the panel is rebuilt once focus has moved on (Tab)
          this._panelEdit = true;
          try { app.nameStructures(frags, v); } finally { this._panelEdit = false; }
        });
        head.append(h('div', { class: 'field' }, h('label', {}, tr('记录名')), name));
      }
    }

    // ---- what needs attention stays in view
    if (rs?.mixed.length) {
      const m = rs.mixed[0];
      // the record name is never split across lines
      const nm = (r) => { const t = doc.records.get(r).name || tr('未命名记录'); return h('span', { class: 'wl-name', title: t }, quoted(t)); };
      const ph = (...kids) => h('span', { class: 'wl-ph' }, ...kids);
      warnLine(body, rs.mixed.length > 1 ? [ph(tr('{0} 个结构关联多条记录，', rs.mixed.length)), ph(tr('导出仅导出主记录'))] : [ph(tr('连着 {0} 条记录，', 1 + m.others.length)), ph(tr('导出只写'), nm(m.main))], [[tr('合并…'), () => app.mergeRecords()]]);
    }
    if(pair){
      const line=warnLine(body,dativeWarning(),canOfferArrow(ed,pair)?
        [[convertLabel(),()=>{if(doc===ed.doc)convertDative(ed,pair);}]]:[]);
      inlineArrowOffer(pair,line.querySelector('button'));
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
      const ids = openChecks.map(c => c.id);
      const retained = kinds.length === 1 && kinds[0] === 'stereo-groups' && openChecks.every(c => c.items.every(it => it.retained));
      const summary = retained ? retainedStereoNotice(doc, frags)
        : kinds.length === 1 ? tr(CHECK_SHORT[kinds[0]]) : tr('导入待核对：{0}', ids.length);
      const w = warnLine(body, summary, [[tr('已核对'), () => this.setChecksDone(ids, true)],
        [tr('详情'), () => this.showImportChecks(ids)]], retained ? 'info' : 'warn');
      w.title = tr('导入待核对：{0}', kinds.map(k => tr(CHECK_SHORT[k])).join(clauseSep()));
    }
    const invalid=sum?.errors.length??(nf?whole.flat().filter(id=>analyze(doc).info.get(id)?.err).length:0);
    if(invalid)warnLine(body,tr('{0} 个原子价态异常（画布上橙色框）',invalid));
    if (!polymer&&sum?.total.unknown.length) warnLine(body, tr('含未定义基团 {0}，无法计算总质量和元素分析', [...new Set(sum.total.unknown)].join(listSep())), [], 'info');
    if (sum&&!polymer&&!pair) {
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
      const acts = stale.length === 1 ? [[tr('重新查询'), () => app.requeryRecord(stale[0].id), tr('按当前结构在 PubChem 重新查询名称和编号')]] : [];
      acts.push([tr('移除过期信息'), () => app.dropStaleRecords(stale.map((r) => r.id)), tr('去掉与当前结构不符的查询名称和编号字段（手填的名称和其他字段保留）')]);
      // the name only when it came from a lookup (a typed one is the user's)
      const what = stale.some((r) => staleParts(r).name) ? tr('名称待更新') : tr('编号等信息待更新');
      // a name read from a file along with the identity fields: where it came
      // from is not known, so it is kept but flagged for the user to confirm
      const unsure = stale.length === 1 && nameUnsure(stale[0]) ? tr('名称来自导入的文件，来源不明，请确认是否仍适用。') : '';
      warnLine(body, (stale.length === 1 ? tr('结构已修改，{0}。', what) : tr('{0} 条记录的结构已修改，{1}。', stale.length, what)) + unsure, acts);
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
      const acts = gone ? [] : [[tr('重新生成'), () => app.regenerateNames(oldNames.map(([t]) => t.id)), tr('按当前结构重新生成并替换名称')]];
      acts.push([tr('删除名称'), () => mutate(() => oldNames.forEach(([t]) => { doc.texts.delete(t.id); ed.sel.texts.delete(t.id); })), tr('删除这些名称文字（可撤销）')]);
      // (short; what the dashed line is and what an export does, on hover)
      const wl = warnLine(body, gone ? tr('名称对应的结构已删除') : tr('名称已过期'), acts);
      wl.title = tr('{0}画布上以橙色虚线标出；导出或复制时会询问是否包含。', staleWhy(states));
    }

    // ---- whole molecules: 编辑 / 化学信息 / 数据
    if (mol) {
      const tab = ['edit', 'chem', 'data'].includes(S.insTab) ? S.insTab : 'edit';
      const bar = h('div', { class: 'ins-tabs', role: 'tablist', 'aria-label': tr('属性类别') });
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
      for (const [k, label] of [['edit', tr('编辑')], ['chem', tr('化学信息')], ['data', tr('数据')]]) {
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
        if(!sum||mixed){showChoices(pane);return;}
        if(pair){moreChem(pane,whole[0].join(','));return;}
        const inner = h('div', { class: 'chem-more' });
        inner.dataset.ids = frags.flat().join(',');
        // the header already shows the molecular weight of one structure (or record)
        if (single) inner.dataset.noMw = '1';
        pane.append(inner);
        this.fillChem(inner);
        return;
      }
      if (tab === 'data') { this.dataPane(pane, rs, frags, mutate); return; }
      host = pane;
      // the structure as a whole: tidy, turn, mirror
      const ops = h('div', { class: 'opgrid' });
      for (const [ic, label, tip, run] of [['clean', tr('整理结构'), tr('整理结构：重新排布坐标（Ctrl+Shift+K）'), () => app.cleanStructure()], ['rotate', tr('顺时针 90°'), tr('顺时针旋转 90°'), () => ed.rotateSelection(90)], ['flipH', tr('水平翻转'), tr('水平翻转（Ctrl+Shift+H）'), () => ed.flipSelection('h')], ['flipV', tr('垂直翻转'), tr('垂直翻转（Ctrl+Shift+V）'), () => ed.flipSelection('v')]]) {
        const b = h('button', { class: 'opbtn', type: 'button', title: tip }, h('span', { class: 'op-ic', html: icon(ic) }), h('span', {}, label));
        b.addEventListener('click', run);
        ops.append(b);
      }
      const transforms=group(host,'');
      const splice=joinAction(this,h,icon);
      if(splice)transforms.append(splice);
      transforms.append(ops);
      // Selecting the sole bond of a diatomic also selects a complete
      // molecule. It should offer the same quick axes as a partial bond.
      if(!mixed&&atoms.length===2*frags.length){
        const axes=rotationStrip(this,h);
        if(axes)transforms.append(axes);
      }
      if (canTilt(ed)) {
        const list=this.perspectiveItems(), tilt=list[0];
        const trigger=h('button',{class:'opbtn tilt-action',type:'button',title:tiltHelp()+'\n'+shortcut(tilt.key),
          'aria-pressed':String(tilt.checked),'aria-keyshortcuts':'Control+Shift+D'},
          h('span',{class:'op-ic',html:icon(tilt.icon)}),h('span',{},tilt.label));
        trigger.addEventListener('click',tilt.run);
        ops.append(trigger);
        if (list.length>1) {
          const [shade,reset]=list.slice(1);
          const home=h('button',{class:'opbtn',type:'button'},reset.label);
          home.addEventListener('click',reset.run);
          ops.append(home);
          const toggle=h('input',{type:'checkbox',checked:shade.checked});
          toggle.addEventListener('change',shade.run);
          transforms.append(h('label',{class:'tilt-weight'},toggle,shade.label));
        } else trigger.classList.add('span-all');
      }
    }

    // ---- several objects: line them up
    const units = this.alignmentCount(frags);
    if (units >= 2) {
      const row = h('div', { class: 'seg tools' });
      for (const it of this.alignItems(units)) {
        if (it === '-') { row.append(h('span', { class: 'segsep' })); continue; }
        const b = h('button', { type: 'button', title: it.label+' ('+shortcut(it.key)+')', 'aria-label': it.label, 'aria-keyshortcuts':it.key.replace('Ctrl','Control'), html: icon(it.icon), disabled: it.disabled || null });
        b.addEventListener('click', it.run);
        row.append(b);
      }
      const layout = group(host, tr('排列'));
      layout.append(row);
      if (frags.length>1 && !arrows.length) {
        const grid=h('button',{class:'btn small inspect-grid',type:'button'},svgIcon(commandIcon('grid')),tr('结构网格排版')+'…');
        grid.addEventListener('click',()=>showStructureGrid(this,h));
        layout.append(grid);
      } else if (frags.length>1 && arrows.some(isStepArrow)) {
        const arrange=h('button',{class:'btn small inspect-grid',type:'button'},svgIcon(arrows.length>1?'route':commandIcon('route')),(arrows.length>1?tr('整理反应路线'):tr('整理反应式'))+'…');
        arrange.addEventListener('click',()=>this.showReactionLayout());
        layout.append(arrange);
      }
    }

    // ---- atoms and bonds
    // a value that differs between the selected objects is shown as 混合
    // (not only in a tooltip)
    const mixedHint = (v) => v === MIXED ? tr('选中的对象各不相同；选一个值会把它们设为同一值') : null;
    const mixedTag = (v) => (v === MIXED ? h('span', { class: 'ntag', title: mixedHint(v) }, tr('混合')) : null);
    // several objects: what a change applies to stays in view
    const scopeNote = (parent, n, what) => { if (n > 1) parent.append(h('p', { class: 'scope-note' }, tr('新值将应用于所选 {0} {1}', n, what))); };
    const atomEditors = (parent, fold) => {
      const one = atoms.length === 1 ? atoms[0] : null;
      scopeNote(parent, atoms.length, tr('个原子'));
      const lab = common(atoms, (a) => labelEditText(doc, a));
      const hint = lab === MIXED ? tr('{0}：输入后回车，应用到全部', MANY) : null;
      const inp = stop(h('input', {
        type: 'text', value: lab === MIXED ? '' : lab, maxlength: MAX_ATOM_LABEL,
        placeholder: lab === MIXED ? MANY : '', title: hint,
        'aria-label': tr('元素或标签'), 'aria-description': hint,
      }));
      inp.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        const val = inp.value;
        if (lab === MIXED ? !val.trim() : val.trim() === String(lab).trim()) return; // nothing typed
        mutate(() => applyLabels(doc,atoms,val));
      });
      parent.append(h('div', { class: 'field' }, h('label', {}, tr('元素/标签'), mixedTag(lab)), inp));
      const q = common(atoms, (a) => a.charge || 0);
      const qseg = h('div', { class: 'seg', title: q === MIXED ? MANY : '' });
      for (const [lb, val] of [['−2', -2], ['−', -1], ['0', 0], ['+', 1], ['+2', 2]]) {
        const b = h('button', { type: 'button', class: q === val ? 'on' : '', 'aria-pressed': String(q === val) }, lb);
        b.addEventListener('click', () => mutate(() => atoms.forEach((a) => { a.charge = val; })));
        qseg.append(b);
      }
      parent.append(h('div', { class: 'field' }, h('label', {}, tr('电荷'), mixedTag(q)), qseg));
      // less common settings: folded for parts of a structure unless some are set
      const isoV = common(atoms, (a) => a.iso || 0);
      const radV = common(atoms, (a) => a.rad || 0);
      const hcV = common(atoms, (a) => (a.hc == null ? null : a.hc));
      const set = [];
      if (atoms.some((a) => a.iso)) set.push(isoV !== MIXED && isoV ? tr('同位素 {0}', isoV) : tr('同位素'));
      if (atoms.some((a) => a.rad)) set.push(radV === MIXED ? tr('自由基') : tr(RADICAL_OPTIONS[radV]));
      if (atoms.some((a) => a.hc != null)) set.push(hcV !== MIXED && hcV != null ? tr('{0} 个氢', hcV) : tr('指定氢数'));
      if (atoms.some((a) => a.cshow)) set.push(tr('显示 C'));
      if (atoms.some((a) => a.lp)) set.push(tr('孤对电子'));
      const centers = doc.stereoCenters(atoms.map(a => a.id));
      const stereoType = common(centers, id => Math.sign(doc.atoms.get(id).mdlRelative || 0));
      const typeNames = { 0: tr('绝对'), 1: tr('混合（AND）'), '-1': tr('相对（OR）') };
      if (centers.length && stereoType !== 0) set.push(typeNames[stereoType] || tr('立体分组'));
      // opens by itself while something in it is set, and stays open for this
      // selection after the last value goes back to default
      const selKey = atoms.map((a) => a.id).sort((x, y) => x - y).join(',');
      if (set.length) this._atomMoreFor = selKey;
      const keep = set.length > 0 || this._atomMoreFor === selKey;
      const more = fold ? section('atomMore', tr('更多原子属性'), set.length ? phrases(set, listSep()) : tr('默认'), { sub: true, parent, open: keep ? true : undefined }) : parent;
      const iso = stop(h('input', { type: 'number', integerOnly:true, min: 0, max: MAX_ISO, step: 1, value: isoV === MIXED || !isoV ? '' : isoV, placeholder: isoV === MIXED ? MANY : tr('天然丰度'), title: tr('填质量数 1–{0}，留空为天然丰度。未收录该核素的质量时，质量相关结果留空。', MAX_ISO) }));
      iso.addEventListener('change', () => {
        const n=iso.value===''?0:numberValue(iso);
        if(!Number.isSafeInteger(n)||n<0){
          iso.value=isoV===MIXED||!isoV?'':isoV;
          this.toast(tr('请输入有效数值'),'info');return;
        }
        // (as everywhere else a mass number is read: 1–MAX_ISO, see elements.js)
        if (n > MAX_ISO) { iso.value = isoV === MIXED || !isoV ? '' : isoV; this.toast(tr('质量数 {0} 无效：可填 1–{1}，留空为天然丰度', n, MAX_ISO), 'info'); return; }
        mutate(() => atoms.forEach((a) => { a.iso = n; }));
      });
      more.append(h('div', { class: 'field' }, h('label', {}, tr('同位素')), iso));
      const rad = h('select', { title: tr(RADICAL_TIP), 'aria-label': tr('自由基') }, RADICAL_OPTIONS.map((label, value) => h('option', { value }, tr(label))));
      if (radV === MIXED) { rad.prepend(h('option', { value: '', disabled: true, hidden: true }, MANY)); rad.value = ''; } else rad.value = String(radV);
      rad.addEventListener('change', () => mutate(() => atoms.forEach((a) => { a.rad = +rad.value; })));
      more.append(h('div', { class: 'field radical-field' }, h('label', {}, tr('自由基')), rad));
      if (atoms.some((a) => a.rad === 2)) more.append(h('p', { class: 'note' }, tr('同一原子上的 2 个点表示三重态，不表示孤对电子或单重态。')));
      if (centers.length) {
        const local = new Set(doc.fragmentOf(centers[0]));
        const several = centers.some(id => !local.has(id));
        const field = (label, name, choices, value, change) => {
          const select = h('select', { 'aria-label': label, class: name },
            choices.map(([key, title]) => h('option', { value: String(key) }, title)));
          if (value === MIXED) select.prepend(h('option', { value: '', disabled: true, hidden: true }, MANY));
          select.value = value === MIXED ? '' : String(value);
          select.title = select.selectedOptions[0]?.textContent || '';
          select.addEventListener('change', () => mutate(() => change(+select.value)));
          more.append(h('div', { class: 'field stereo-field' }, h('label', {}, label), select));
        };
        field(tr('构型'), 'stereo-type', [0, 1, -1].map(k => [k, typeNames[k]]), stereoType,
          sign => doc.setStereoGroup(centers, sign));
        if (stereoType !== MIXED && stereoType !== 0 && !several) {
          const labels = doc.stereoGroupLabels(), choices = new Map();
          for (const [id, label] of labels) {
            const group = doc.atoms.get(id).mdlRelative;
            if (local.has(id) && Math.sign(group) === stereoType) choices.set(group, label);
          }
          const cur = common(centers, id => doc.atoms.get(id).mdlRelative);
          field(tr('立体分组'), 'stereo-group', [...choices, [0, tr('新建一组')]], cur,
            group => doc.setStereoGroup(centers, stereoType, group));
        }
        if (centers.length < atoms.length || several) more.append(h('p', { class: 'note' },
          tr('仅修改楔键起点和已有分组的原子。不同分子分别分组。')));
      }
      lonePairField(this, h, { parent: more, atoms, common, MIXED, mixedTag, mutate });
      const hc = stop(h('input', { type: 'number', integerOnly:true, min: 0, max: 6, value: hcV != null && hcV !== MIXED ? hcV : '', placeholder: hcV === MIXED ? MANY : one ? tr('自动（{0}）', analyze(doc).info.get(one.id)?.h ?? 0) : tr('自动') }));
      hc.addEventListener('change',()=>{
        const n=hc.value===''?null:numberValue(hc);
        if(n!==null&&(!Number.isSafeInteger(n)||n<0||n>6)){
          hc.value=hcV!=null&&hcV!==MIXED?hcV:'';
          this.toast(tr('请输入有效数值'),'info');return;
        }
        mutate(()=>atoms.forEach(a=>{delete a.cdAutoH;delete a.valenceH;a.hc=n;}));
      });
      more.append(h('div', { class: 'field' }, h('label', {}, tr('氢原子数')), hc));
      const cs = h('input', { type: 'checkbox' });
      cs.checked = atoms.every((a) => a.cshow);
      cs.indeterminate = !cs.checked && atoms.some((a) => a.cshow);
      cs.addEventListener('change', () => mutate(() => atoms.forEach((a) => { if (cs.checked) a.cshow = true; else delete a.cshow; })));
      more.append(h('label', { class: 'check' }, cs, tr('显示碳原子符号')));
      if(parts)atomDataPanel(this,h,parent,atoms.map(a=>a.id),mutate);
      return set;
    };
    const bondEditors = (parent) => {
      scopeNote(parent, bonds.length, tr('根键'));
      const typeOf = (b) => (b.order === 2 ? (b.stereo === 'either' ? 'either' : 'double') : b.order === 3 ? 'triple' : b.order === 9 ? 'dative' : b.stereo || 'single');
      const cur = common(bonds, typeOf);
      // grouped as a chemist reads them: bond order, stereo single bonds,
      // single-bond line styles (one choice among all ten: a stereo or line
      // style makes the bond single)
      const groups = [
        [tr('键级'), [['single', 'single', tr('单键')], ['double', 'double', tr('双键')], ['triple', 'triple', tr('三键')], ['dative', 'dative', tr('配位键（再次单击翻转方向）')], ['either', 'either', tr('交叉双键（顺反未定）')]]],
        [tr('立体单键'), [['wedge', 'wedge', tr('改为实楔键')], ['hashw', 'hashw', tr('改为虚楔键')], ['hash', 'hash', tr('改为虚键（平行）')], ['wavy', 'wavy', tr('改为波浪键（构型不定）')]]],
        [tr('单键线型'), [['bold', 'bold', tr('改为粗单键')], ['dash', 'dash', tr('改为虚线单键')]]],
      ];
      groups.forEach(([glabel, types], gi) => {
        const seg = h('div', { class: 'seg', role: 'group', 'aria-label': glabel, title: cur === MIXED ? MANY : '' });
        for (const [k, ic, title] of types) {
          const b = h('button', { type: 'button', class: cur === k ? 'on' : '', title, 'aria-label': title, 'aria-pressed': cur === k ? 'true' : 'false', html: icon(ic) });
          b.addEventListener('click', () => mutate(() => bonds.forEach((bd) => {
            delete bd.cdBond;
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
      if (plain.has('conj')) parent.append(h('p', { class: 'note' }, tr('顺反未定：共轭大环里照常画成双键，文件和 SMILES 中仍为未定。')));
      else if (plain.has('small')) parent.append(h('p', { class: 'note' }, tr('顺反未定：小环里的双键只能是顺式，照常画成双键；文件中仍记为未定。')));
      const dbls = bonds.filter((b) => b.order === 2 && b.stereo !== 'either'); // (a crossed one is always centred)
      if (dbls.length) {
        const dv = common(dbls, (b) => b.dbl || 'auto');
        const pos = h('div', { class: 'seg bond-offset', title: dv === MIXED ? MANY : '' });
        for (const [k, lb] of doubleOptions()) {
          const b = h('button', { type: 'button', class: dv === k ? 'on' : '', 'aria-pressed': String(dv === k) }, lb);
          b.addEventListener('click', () => mutate(() => dbls.forEach((bd) => { bd.dbl = k; })));
          pos.append(b);
        }
        parent.append(h('div', { class: 'field' }, h('label', {}, tr('双键位置')), pos));
      }
      if (bonds.some((b) => b.stereo === 'wedge' || b.stereo === 'hashw')) {
        const fl = h('button', { class: 'btn small', type: 'button' }, tr('翻转楔形方向'));
        fl.addEventListener('click', () => mutate(() => bonds.forEach((bd) => { if (bd.stereo === 'wedge' || bd.stereo === 'hashw') { const x = bd.a; bd.a = bd.b; bd.b = x; } })));
        parent.append(h('div', { class: 'field' }, h('label', {}, ''), fl));
      }
    };
    if (mol) {
      const atomSet = [];
      for (const a of atoms) {
        if (a.iso) atomSet.push(tr('同位素'));
        if (a.rad) atomSet.push(tr('自由基'));
        if (a.charge) atomSet.push(tr('电荷'));
        if (a.hc != null) atomSet.push(tr('指定氢数'));
      }
      const flags = [...new Set(atomSet)];
      // the molecule's own bonds, also when only its atoms were clicked
      const look = section('look', tr('颜色与高亮'));
      lookFields(this, h, { parent: look, atoms, bonds, arrows: [], common, MIXED, mixedTag });
      const nb = doc.bondsWithin(new Set(atoms.map((a) => a.id))).length;
      const inner = section('atoms', tr('原子与键'), phrases([tr('{0} 原子', atoms.length), tr('{0} 键', nb), flags.length ? tr('含{0}', flags.join(listSep())) : ''], gap()));
      // changing every atom or bond of a molecule at once goes through an
      // explicit 批量编辑 (one atom or bond is edited by clicking it)
      const batchKey = atoms.map((a) => a.id).sort((x, y) => x - y).join(',');
      if (atoms.length === 1) {
        // a lone atom (Na⁺, Cl⁻, a label) is edited at once
        atomEditors(group(inner, tr('原子')), false);
        if (bonds.length) bondEditors(group(inner, tr('键（{0} 根）', bonds.length)));
      } else if (this._batchFor !== batchKey) {
        const go = h('button', { class: 'btn small', type: 'button' }, tr('批量编辑…'));
        go.addEventListener('click', () => {
          this._batchFor = batchKey;
          this.refreshProps();
          setTimeout(() => this.pProps?.querySelector('.batch-edit input, .batch-edit button')?.focus(), 30);
        });
        inner.append(h('p', { class: 'note' }, tr('单击画布上的原子或键，可单独编辑。')), h('div', { class: 'btnrow' }, go));
      } else {
        const box = h('div', { class: 'batch-edit' });
        inner.append(box);
        atomEditors(group(box, atoms.length > 1 ? tr('原子（{0} 个）', atoms.length) : tr('原子')), false);
        if (bonds.length) bondEditors(group(box, tr('键（{0} 根）', bonds.length)));
        const done = h('button', { class: 'btn small', type: 'button' }, tr('完成批量编辑'));
        done.addEventListener('click', () => { this._batchFor = null; this.refreshProps(); });
        box.append(h('div', { class: 'btnrow' }, done));
      }
    } else if (parts) {
      const splice=joinAction(this,h,icon);
      if(splice)group(host,'').append(splice);
      const turn=rotationStrip(this,h);
      if(oneBond){
        const controls=group(host,'');
        bondEditors(controls);
        if(turn)controls.append(turn);
        lookFields(this, h, { parent:group(host,''), atoms, bonds, arrows:[], common, MIXED, mixedTag });
        const ends=section('bondEnds',tr('两端原子'),'');
        atomEditors(ends,true);
      }else{
        if(turn)group(host,'').append(turn);
        if (atoms.length) atomEditors(group(host, atoms.length > 1 ? tr('原子（{0} 个）', atoms.length) : ''), true);
        if (bonds.length) bondEditors(group(host, bonds.length > 1 ? tr('键（{0} 根）', bonds.length) : atoms.length ? tr('键') : ''));
        lookFields(this, h, { parent: group(host, ''), atoms, bonds, arrows: [], common, MIXED, mixedTag });
      }
    }

    // ---- texts and arrows
    if (texts.length) {
      const gen=texts.length===1&&texts[0].gen;
      const g = group(host, gen ? (gen.lang==='zh'?tr('中文名称'):tr('英文名称')) :
        texts.length > 1 ? tr('文字（{0} 段）', texts.length) : mol || parts || arrows.length ? tr('文字') : '');
      if(gen)g.querySelector('.pg-title').title=(gen.mode==='biochemical'?tr('生化专用名'):tr('系统命名'))+
        (gen.ver?' ('+tr('规则版本')+' '+gen.ver+')':'')+tr('。修改结构后请重新生成。手动改名会解除关联。');
      g.classList.add('caption-props');
      const links=captionCommands(this);
      if(links.length)g.append(h('div',{class:'caption-links'},links.map(link=>
        h('button',{type:'button',class:'btn small',disabled:link.disabled||null,onclick:link.run},link.label))));
      const sz = common(texts, (t) => t.size ?? null);
      const def = common(texts, (t) => doc.styleOf(t).captionSize);
      const size = stop(h('input', { type: 'number', min: 2, max: 400, step: 0.5, value: sz != null && sz !== MIXED ? sz : '', placeholder: sz === MIXED ? MANY : tr('样式默认（{0}）', def === MIXED ? tr('各自') : def + ' pt'), 'aria-label':tr('段落字号') }));
      size.addEventListener('change',()=>{
        const n=size.value===''?null:numberValue(size);
        if(n!==null&&!Number.isFinite(n)){
          size.value=sz!=null&&sz!==MIXED?sz:'';
          this.toast(tr('请输入有效数值'),'info');return;
        }
        mutate(()=>texts.forEach(t=>{t.size=n===null?null:clamp(n,2,400);}));
      });
      g.append(h('div', { class: 'field' }, h('label', {}, tr('字号 (pt)')), size));
      const ff=common(texts,t=>t.font || '');
      const datalist=h('datalist',{id:'captionFontOptions'},...captionFonts.map(f=>h('option',{value:f})));
      const font=stop(h('input',{
        type:'text',list:'captionFontOptions',maxlength:48,value:ff===MIXED?'':ff,
        placeholder:ff===MIXED?tr('混合'):tr('跟随文档样式'),title:ff===MIXED?MANY:null,
        'aria-label':tr('段落字体'),'aria-description':mixedHint(ff),
      }));
      font.addEventListener('change',()=>{
        const value=safeFontName(font.value,'');
        if (font.value.trim() && !value) { font.value=ff===MIXED?'':ff; return; }
        mutate(()=>texts.forEach(t=>{if(value) t.font=value; else delete t.font;}));
      });
      g.append(h('div',{class:'field'},h('label',{},tr('字体')),font,datalist));
      const col=common(texts,t=>t.color||'');
      const color=h('input',{type:'color','aria-label':tr('段落颜色'),value:typeof col==='string'&&/^#[a-f\d]{6}$/i.test(col)?col:'#222222'});
      color.addEventListener('change',()=>mutate(()=>texts.forEach(t=>{t.color=color.value;})));
      const resetColor=h('button',{type:'button',class:'btn small'},tr('默认'));
      resetColor.addEventListener('click',()=>mutate(()=>texts.forEach(t=>{delete t.color;})));
      g.append(h('div',{class:'field'},h('label',{},tr('颜色'),mixedTag(col)),h('div',{class:'seg'},color,resetColor)));
      for (const [key,label,min,max,step,placeholder] of [
        ['lineHeight',tr('行距（倍）'),.5,5,.05,'1.22'],['maxWidth',tr('换行宽度 (pt)'),1,10000,.5,tr('按内容展开')],['rotation',tr('旋转 (°)'),-360,360,1,'0'],
      ]) {
        const current=common(texts,t=>t[key]??'');
        const value=typeof current==='number'?trimNum(current,3):'';
        const field=stop(h('input',{type:'number',min,max,step,'aria-label':label,value,placeholder:current===MIXED?MANY:placeholder}));
        field.addEventListener('change',()=>{
          const n=numberValue(field);
          if(field.value&&!Number.isFinite(n)){
            field.value=value;this.toast(tr('请输入有效数值'),'info');return;
          }
          const v=clamp(n,min,max);
          mutate(()=>texts.forEach(t=>{
            if(!field.value||(key==='rotation'&&v%360===0))delete t[key];
            else t[key]=key==='rotation'?v%360:v;
          }));
        });
        g.append(h('div',{class:'field'},h('label',{},label,mixedTag(current)),field));
      }
      const fmtSeg = h('div', { class: 'seg text-formats' });
      for (const [key, glyph, label] of [['bold', 'textBold', tr('粗体')], ['italic', 'textItalic', tr('斜体')]]) {
        const active = texts.every((t) => t[key]);
        const b = h('button', { type: 'button', class: active ? 'on' : '', title: label, 'aria-label': label, 'aria-pressed': String(active), html: icon(glyph) });
        b.addEventListener('click', () => mutate(() => texts.forEach((t) => { t[key] = !active; })));
        fmtSeg.append(b);
      }
      const al = common(texts, (t) => t.align || 'left');
      for (const [k, glyph, tt] of [['left', 'textLeft', tr('左对齐')], ['center', 'textCenter', tr('居中')], ['right', 'textRight', tr('右对齐')]]) {
        const b = h('button', { type: 'button', class: al === k ? 'on' : '', title: tt, 'aria-label': tt, 'aria-pressed': String(al === k), html: icon(glyph) });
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
      g.append(h('div', { class: 'field' }, h('label', {}, tr('格式')), fmtSeg));
      const chem = h('input', { type: 'checkbox' });
      chem.checked = texts.every((t) => t.chem !== false);
      chem.indeterminate = !chem.checked && texts.some((t) => t.chem !== false);
      chem.addEventListener('change', () => mutate(() => texts.forEach((t) => { t.chem = chem.checked; })));
      g.append(h('label', { class: 'check', title: tr('字母后的数字自动写成下标') }, chem, tr('化学式格式')));
    }
    if (arrows.length) {
      const solo = arrows.length === 1 && !mol && !parts && !texts.length;
      const g = group(host, solo ? '' : arrows.length === 1 ? tr('箭头') : tr('箭头（{0} 个）', arrows.length));
      g.classList.add('arrow-props');
      const heading = solo ? head.querySelector('.ins-title') : g.querySelector('.pg-title');
      heading.classList.add('arrow-heading');
      const rev = h('button', { class:'arrow-reverse', type:'button', title:tr('交换箭头的起点和终点') }, svgIcon('reverseArrow'), tr('调转方向'));
      rev.addEventListener('click', () => mutate(() => arrows.forEach((r) => { [r.x1, r.x2] = [r.x2, r.x1]; [r.y1, r.y2] = [r.y2, r.y1]; r.curv = -(r.curv || 0); })));
      heading.append(rev);
      const one = arrows[0];
      const kind = common(arrows, (r) => r.kind);
      const sel2 = h('select', { 'aria-label':tr('箭头类型') });
      for (const [k, lb] of [['arrow', tr('反应箭头')], ['equil', tr('可逆 / 平衡')], ['resonance', tr('共振')], ['retro', tr('逆合成')], ['curved', tr('弯箭头')], ['fishhook', tr('鱼钩箭头')], ['noreact', tr('不反应')], ['dashed', tr('虚线箭头')], ['block', tr('空心粗箭头')], ['inhibit', tr('抑制（⊣）')], ['dipole', tr('偶极箭头')]]) sel2.append(h('option', { value: k }, lb));
      if (kind === MIXED) { sel2.prepend(h('option', { value: '', disabled: true, hidden: true }, MANY)); sel2.value = ''; } else sel2.value = kind;
      const bendable = r => r.kind === 'curved' || r.kind === 'fishhook';
      sel2.addEventListener('change', () => mutate(() => arrows.forEach((r) => {
        if (r.kind === sel2.value) return;
        r.kind = sel2.value;
        r.curv = bendable(r) ? r.curv || 0.35 : 0;
        delete r.flatHeadRight; delete r.bias;
      })));
      const kindIcon = kind === MIXED ? '' : { dashed: 'dashedArrow', block: 'blockArrow' }[kind] || kind;
      g.append(h('div', { class:'arrow-kind' }, kindIcon && svgIcon(kindIcon), sel2, svgIcon('chevron')));
      if (arrows.length===1) {
        const dx=one.x2-one.x1,dy=one.y2-one.y1,len=Math.hypot(dx,dy);
        const angle=Math.atan2(-dy,dx)*180/Math.PI;
        const measures=h('div',{class:'arrow-measures'});
        for(const [label,isLength,current,min,max] of [
          [tr('箭长 (pt)'),true,len,.1,10000],[tr('角度 (°)'),false,angle,-360,360],
        ]){
          const initial=trimNum(current,2);
          const input=h('input',{type:'number',step:'any',value:initial,min,max,'aria-label':label});
          fieldKeys(input,e=>{
            if(e.key==='Escape'||e.key==='Enter'){
              e.preventDefault();if(e.key==='Escape')input.value=initial;
              input.blur();
            }
          });
          input.addEventListener('change',()=>{
            if(doc!==ed.doc||doc.arrows.get(one.id)!==one||!ed.sel.arrows.has(one.id)||input.value===initial)return;
            const n=numberValue(input);
            if(!Number.isFinite(n)||n<min||n>max){
              input.value=initial;
              this.toast(isLength?tr('箭长范围为 {0}–{1} pt。',min,max):tr('角度范围为 −360° 至 360°。'),'info');
              return;
            }
            const rad=(isLength?angle:n)*Math.PI/180,L=isLength?n:len;
            mutate(()=>{
              app.history.pending.skipLayout=true;
              one.x2=one.x1+Math.cos(rad)*L;one.y2=one.y1-Math.sin(rad)*L;
            });
          });
          measures.append(h('label',{},label,input));
        }
        g.append(measures);
      }
      if (kind === 'equil') {
        const bias = common(arrows, (r) => r.bias || ''), seg = h('div', { class: 'seg', role: 'group', 'aria-label': tr('平衡偏向') });
        for (const [value, label] of [['', tr('两侧相当')], ['forward', tr('偏产物')], ['reverse', tr('偏原料')]]) {
          const b = h('button', { type: 'button', class: bias === value ? 'on' : '', 'aria-pressed': String(bias === value) }, label);
          b.addEventListener('click', () => mutate(() => arrows.forEach((r) => { if (value) r.bias = value; else delete r.bias; })));
          seg.append(b);
        }
        g.append(h('div', { class: 'field' }, h('label', {}, tr('平衡偏向'), mixedTag(bias)), seg));
      }
      const curves = arrows.filter(bendable);
      if (curves.length) {
        const cv = h('input', { type: 'range', min: -1.5, max: 1.5, step: 0.05, value: curves[0].curv || 0, 'aria-label': tr('弯曲程度') });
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
          curves.forEach((r) => { r.curv = +cv.value; if (r.curv) delete r.flatHeadRight; }); doc.touch(); ed.requestRender();
        });
        cv.addEventListener('change', () => { if (!viaKeys) done(); });
        cv.addEventListener('pointerup', done);
        // The panel marks a focus transition in focusout's capture phase.
        // A commit during blur would detach the next Tab target too early.
        cv.addEventListener('focusout', done);
        g.append(h('label', { class:'arrow-bend' }, tr('弯曲程度'), cv));
        const flip = h('button', { class: 'btn small', type: 'button' }, tr('反转弯曲方向'));
        flip.addEventListener('click', () => mutate(() => curves.forEach(reverseBend)));
        g.append(flip);
      }
      lookFields(this, h, { parent: g, atoms: [], bonds: [], arrows, common, MIXED, mixedTag });
      if(batchArrows(this)){
        g.append(h('button',{class:'btn small condition-open',type:'button',onclick:()=>showConditions(this,h)},tr('批量编辑反应条件')+'…'));
      }
      if (arrows.length===1 && one.kind !== 'fishhook') {
        const buttons=h('div',{class:'arrow-conditions', role:'group', 'aria-label':tr('反应条件')});
        for(const [side,label] of [['above',tr('上方条件')],['below',tr('下方条件')]]){
          const button=h('button',{type:'button',title:side==='above'?tr('编辑上方条件'):tr('编辑下方条件')},
            svgIcon(side==='above'?'conditionAbove':'conditionBelow'),label);
          button.addEventListener('click',()=>ed.editCondition(one.id,side));
          buttons.append(button);
        }
        g.append(buttons);
        if(conditionArrow(this)===one){
          g.append(h('button',{class:'btn small condition-open',type:'button',onclick:()=>showConditions(this,h)},tr('反应条件')+'…'));
          const owned=new Set([...doc.arrowCaptions].filter(id=>doc.texts.get(id)?.arrowAnchor?.id===one.id));
          const warning=yieldAlerts(doc,owned)[0];
          if(warning)g.append(h('div',{class:'note warntext'},warning.label));
        }
      }
    }

    if (graphics.length) {
      const only = !mol && !parts && !texts.length && !arrows.length;
      const g = group(host, only ? '' : graphics.length === 1 ? graphicTitle(graphics[0]) : tr('图形（{0} 个）', graphics.length));
      g.classList.add('graphic-props');
      graphicFields(this, h, { parent: g, list: graphics, common, MIXED, mixedTag, mutate, stop });
    }

    // (the display options of the drawing are in the 视图 menu, with check
    // marks: not repeated here)

    // Whole-document style remains available in the top toolbar.
    // The canvas inspector keeps only its chemistry information.
    if (!none) this.styleSection(section, false);

    if(none&&nf&&!sum)showChoices(body);
    if(arrows.length===1&&!mol&&doc.atoms.size)body.append(h('div',{class:'chem-scope'},
      h('button',{type:'button',class:'linkbtn',onclick:()=>this.showAnalysis('reaction')},tr('反应计量表…'))));
    if (none && sum) moreChem(body);
    // Hide a header-only floating card without changing the user's dock
    // preference. A fixed column keeps its width and a useful empty state.
    const idle=none&&!nf&&body.childElementCount===1;
    document.getElementById('inspectorFloat').classList.toggle('canvas-idle',idle);
    if(idle)head.append(h('p',{class:'note'},doc.isEmpty()?tr('请先绘制或导入结构'):tr('选中对象查看和编辑属性。')));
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
    if (frags.length > MAX_SOLVATE_COMPONENTS) return this.toast(tr('该记录的组分过多，无法按整条记录声明溶剂。'),'err');
    if (conflictingSolvateRecord(doc, frags.flat())) return this.toast(tr(solvateConflictReason),'err');
    const observed = new Map();
    for (const frag of frags) {
      if (frag.length > 25) continue;
      const {input} = namingInput(doc,frag,{record:true});
      const key = solventInComponent(input);
      if (key) observed.set(key,(observed.get(key) || 0) + 1);
    }
    if (!observed.size) return this.toast(tr('未识别到独立溶剂分子。请核对结构和导入检查结果。'),'info');
    const current = parseSolvate(recordSolvate(rec));
    const body = h('div', {}, h('p',{},tr('勾选图中属于结晶溶剂的分子；离子盐的一份主体按一个最简配平化学式单元计算。')));
    const choices = [...observed].map(([key,count]) => {
      const box = h('input',{type:'checkbox'});
      box.checked = !!current?.solvents.some(t => t.solvent === key);
      body.append(h('p',{},h('label',{},box,' '+tr(SOLVENTS.get(key).zh)+' × '+count)));
      return {key,count,box};
    });
    const hosts = h('input',{type:'number',integerOnly:true,min:1,max:23,step:1,value:current?.hosts || 1,'aria-label':tr('主体份数')});
    body.append(h('label',{class:'solvate-hosts'},tr('所画主体份数'),hosts));
    const version = doc.version;
    this.openModal(tr('按所画结构填写结晶溶剂'),body,[{label:tr('取消')},{label:tr('写入比例'),primary:true,run:()=>{
      if (this.doc !== doc || doc.version !== version || doc.records.get(rec.id) !== rec) throw Error(tr('记录已改变，请重新选择溶剂'));
      const n = numberValue(hosts), chosen = choices.filter(c=>c.box.checked);
      if (!Number.isInteger(n) || n < 1 || n > 23 || !chosen.length || chosen.length > 3) throw Error(tr('请选择一至三种溶剂并填写有效主体份数'));
      if (frags.length - chosen.reduce((sum,c)=>sum+c.count,0) < n) throw Error(tr('剩余组分不足以组成所填的主体份数'));
      const gcd = (a,b) => b ? gcd(b,a%b) : a;
      const field = chosen.map(({key,count})=>{
        const d = gcd(count,n);
        return key+' '+count/d+(d===n?'':'/'+(n/d));
      }).join('; ');
      if (!parseSolvate(field)) throw Error(tr('该比例超出可保存范围'));
      const rest = rec.props.filter(([k])=>!isSolvateField(k));
      if (rest.length >= MAX_FIELDS) throw Error(tr('该记录的字段数已到上限'));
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
    atomDataPanel(this,h,pane,frags.flat(),mutate);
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
      this.toast(tr('已删除字段 {0}', k), 'info', { label: tr('撤销'), run: () => {
        const before = this.doc;
        u.run();
        if (this.doc === before) return; // (nothing undone: the notice says why)
        for (const id of atomsSel) if (this.doc.atoms.has(id)) ed.sel.atoms.add(id);
        for (const id of bondsSel) if (this.doc.bonds.has(id)) ed.sel.bonds.add(id);
        ed.selectionChanged();
        if (recId != null && this.doc.records.has(recId)) this._dataEdit = { epoch: app.docEpoch, id: recId };
        this.refreshProps();
      } }, 6000, {owner:this.doc, revision:this.doc.version});
    };
    // One field: name (typed, or picked from the usual names), value, delete.
    // The panel can be rebuilt while a field has the focus (another field's
    // commit, a button): what is typed is taken first (_flush, see renderProps),
    // and the old row's events during the rebuild are ignored.
    const fieldRow = ({ i, name, value, tag, onName, onValue, onDelete, isNew, entry = null }) => {
      const kIn = h('input', { type: 'text', value: name, maxlength: 100, list: fieldNameList(), placeholder: tr('字段名'), 'aria-label': tr('字段名'), title: tr('字段名，可输入或选择'), 'data-sig': isNew ? '字段名|新' : `字段名|${name}` });
      // (a name being cleared when the panel was rebuilt in the background:
      // still cleared, and still this field's until the user leaves it)
      const draft = this._nameDraft;
      if (entry && draft?.entry === entry && draft.doc === this.doc) kIn.value = draft.text;
      const dropDraft = () => { if (entry && this._nameDraft?.entry === entry) this._nameDraft = null; };
      const pick = h('button', { class: 'combo-arrow', type: 'button', tabindex: -1, title: tr('常用字段名（Alt+↓）'), 'aria-label': tr('常用字段名'), 'aria-haspopup': 'menu', html: icon('chevron') });
      const vIn = h('textarea', { rows: Math.min(5, Math.max(1, value.split('\n').length)), placeholder: tr('未填写'), 'aria-label': name ? tr('字段 {0} 的值', name) : tr('字段值'), title: tr('Enter 换行；Ctrl+Enter 完成') });
      vIn.value = value;
      const geometryHint = h('p', { class: 'note', id: `coord-hint-${i}`, hidden: true });
      const geometryPicker=h('select',{class:'coord-presets','aria-label':tr('配位构型'),hidden:true,title:tr(COORD_GEOMETRY_TIP)},
        h('option',{value:''},tr('选择构型…')), ...coordOptions.map(key=>h('option',{value:key},
          key===geometryMark(key) ? key : key+'  ('+geometryMark(key)+')')));
      const updateGeometryHint = () => {
        const show = kIn.value.trim().toUpperCase() === COORD_GEOMETRY_FIELD;
        geometryHint.hidden = !show;
        geometryPicker.hidden=!show;
        geometryPicker.value=coordOptions.includes(vIn.value.trim().toLowerCase()) ? vIn.value.trim().toLowerCase() : '';
        geometryHint.textContent = show ? tr('delta（Δ）和 lambda（Λ）用于三个相同的双齿配体。') : '';
        if (show) vIn.setAttribute('aria-describedby', geometryHint.id);
        else vIn.removeAttribute('aria-describedby');
      };
      kIn.addEventListener('input', updateGeometryHint);
      vIn.addEventListener('input', updateGeometryHint);
      geometryPicker.addEventListener('change',()=>{
        if (!geometryPicker.value || !live()) return;
        vIn.value=geometryPicker.value;
        vIn.dispatchEvent(new Event('input',{bubbles:true}));
        vIn.dispatchEvent(new Event('change',{bubbles:true}));
      });
      updateGeometryHint();
      const clear = h('button', { class: 'clearbtn', type: 'button', tabindex: -1, title: tr('清空字段值（字段保留）'), 'aria-label': tr('清空字段值'), html: icon('clearField'), hidden: !value || null });
      const del = isNew ? null : h('button', { class: 'linkbtn', type: 'button', title: tr('删除字段 {0}（可撤销）', name) }, tr('删除字段'));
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
        if (result === 'renamed') { done = false; name = nk; kIn.dataset.sig = '字段名|' + nk; del?.setAttribute('title', tr('删除字段 {0}（可撤销）', nk)); vIn.setAttribute('aria-label', tr('字段 {0} 的值', nk)); }
        if (isNew && result?.props?.[i]) {
          // The old textarea can receive input between committing the key
          // and rebuilding the panel. Bind it to the new field immediately.
          const saved = result.props[i];
          vIn.setAttribute('aria-label', tr('字段 {0} 的值', nk));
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
      clear.addEventListener('click', () => { vIn.value = ''; clear.hidden = true; updateGeometryHint(); onValue(''); });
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
        const items = FIELD_NAMES.map(([v, l]) => ({ label: v, key: tr(l), title: v === COORD_GEOMETRY_FIELD ? tr(COORD_GEOMETRY_TIP) : tr(l), iconHtml: v === kIn.value ? icon('check') : '', run: () => { picked = true; kIn.value = v; updateGeometryHint(); done = false; commitName(vIn); if (row.isConnected) vIn.focus(); } }));
        const el = this.renderMenu([{ head: tr('选择或输入字段名') }, ...items]);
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
        h('div', { class: 'dvalwrap' }, vIn, clear), geometryPicker, geometryHint);
      row.addEventListener('focusout', leaveRow);
      for (const x of [pick, clear, del]) x?.addEventListener('mousedown', (e) => e.preventDefault()); // (see button above)
      return row;
    };
    const finish = () => {
      const a = document.activeElement;
      if (a && this.pProps?.contains(a)) a.blur(); // (commits what is being typed)
      if (this._dataEdit?.pending && this._dataEdit.value) this.toast(tr('新字段没有填字段名，这一行没有保存'), 'info');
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
      const meta = [rec.props.length ? tr('{0} 个字段', rec.props.length) : '', n > 1 ? tr('{0} 个结构，SDF 按分子记录导出时合为一条', n) : '', extra ? tr('还连着另外 {0} 条记录', extra) : ''].filter(Boolean).join(' · ');
      if (meta) wrap.append(h('p', { class: 'note' + (extra ? ' warntext' : '') }, meta));
      if (rec.props.length || (editing && pending)) {
        const list = h('div', { class: 'datalist' + (editing ? ' editing' : '') });
        rec.props.forEach(([k, val], i) => {
          const tag = isStale && trackedProp(rec.src, k, val) ? h('span', { class: 'tag-old', title: tr('结构已更改，请核对此字段') }, tr('已过期')) : null;
          if (!editing) {
            list.append(h('div', { class: 'ditem' }, h('div', { class: 'dkey' }, k, tag), h('div', { class: 'dval' + (val ? '' : ' muted') }, val || tr('（空）'))));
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
      } else wrap.append(h('p', { class: 'note' }, tr('可添加编号、来源或实验备注。')));
      const add = button(tr('添加字段'), () => {
        if (rec.props.length >= MAX_FIELDS) return;
        // (as it is now: the row being typed in was taken by the click – given
        // its name, or dropped empty; one with a value but no name stays and
        // gets the focus)
        const cur = this._dataEdit;
        if (!(cur?.pending && cur.epoch === app.docEpoch && cur.key === fragKey)) this._dataEdit = { epoch: app.docEpoch, id: rec.id, pending: true, key: fragKey, value: '' };
        this.refreshProps();
        // after the panel has been rebuilt: type the new field's name
        focusLater('.ditem:last-child .dkeyrow input');
      }, { disabled: full, title: full ? tr('每条记录最多 {0} 个数据字段', MAX_FIELDS) : null });
      const edit = rec.props.length || pending ? button(editing ? tr('完成') : tr('编辑字段'), () => { if (editing) finish(); else { this._dataEdit = { epoch: app.docEpoch, id: rec.id }; this.refreshProps(); } }, { primary: editing, title: editing ? tr('完成（Ctrl+Enter）') : null, keepFocus: editing }) : null;
      wrap.append(btnrow(edit, add, n > 1 && button(tr('填写结晶溶剂…'), () => this.editSolventRatio(doc,rec,mutate))));
      const more = [];
      if (n > 1) more.push(button(tr('拆分记录'), () => app.splitRecords(), { title: tr('每个结构各成一条记录（名称和字段各复制一份）') }));
      if (!doc.recordAtoms(rec.id).every((id) => this.ed.sel.atoms.has(id))) more.push(button(tr('选择整条记录'), () => app.selectRecord(rec.id)));
      more.push(button(tr('移除记录（保留结构）')+'…', () => app.clearRecords(), { title: tr('清除记录名称和全部字段，保留结构（可撤销）') }));
      wrap.append(btnrow(...more));
      if (full) wrap.append(h('p', { class: 'note' }, tr('已到上限：每条记录最多 {0} 个字段', MAX_FIELDS)));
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
        wrap.append(list, btnrow(button(tr('完成'), finish, { primary: true, title: tr('完成（Ctrl+Enter）'), keepFocus: true })));
        return;
      }
      wrap.append(h('p', { class: 'note' }, frags.length > 1 ? tr('{0} 个结构尚未归组。归组后，SDF 选“按分子记录”可导出为一条。', frags.length) : tr('可添加编号、来源或实验备注。')));
      wrap.append(btnrow(button(frags.length > 1 ? tr('把 {0} 个结构归为一条记录', frags.length) : tr('添加字段'), () => {
        if (frags.length > 1) { app.mergeRecords(); return; }
        this._dataEdit = { epoch: app.docEpoch, id: null, pending: true, key: fragKey, value: '' };
        this.refreshProps();
        focusLater('.ditem:last-child .dkeyrow input');
      })));
    } else {
      wrap.append(h('p', { class: 'note' + (mixed.length ? ' warntext' : '') }, tr('选中了 {0} 条记录{1}。', recs.length, loose ? tr('，另有 {0} 个结构不在记录里', loose) : '')));
      wrap.append(btnrow(button(tr('合并记录')+(recs.length>1?'…':''), () => app.mergeRecords()), button(tr('移除记录（保留结构）')+'…', () => app.clearRecords(), { title: tr('去掉这些记录的名称和全部数据字段，结构保留（可撤销）') })));
    }
  }

  // journal style of the selection, or of the document when nothing is selected
  styleSection(section, docOnly) {
    const doc = this.doc;
    const selSt = docOnly ? null : this.selectionStyle();
    const st = selSt && !selSt.mixed ? selSt : doc.style;
    const p = matchPreset(st);
    const name = selSt?.mixed ? tr('多种样式') : p ? presetTitle(p) : st.name || tr('自定义');
    // the document's style when nothing is selected; the selection's otherwise
    // (the top bar always shows the document's)
    const inner = section('style', docOnly ? tr('文档样式') : tr('选区样式'), name);
    const pick = h('button', { class: 'btn small primary', type: 'button' }, tr('更换样式…'));
    pick.addEventListener('click', () => this.toggleStylePopover(true, { scope: docOnly ? 'doc' : 'sel', anchor: pick }));
    if (selSt?.mixed) {
      // not one style: nothing of the document's is shown in its place
      inner.append(h('p', { class: 'note' }, tr('选中的结构用了不同的样式。“更换样式…”可把它们统一为一种。')), h('div', { class: 'btnrow' }, pick));
      return;
    }
    // a style belongs to whole structures: a few atoms change theirs
    if (!docOnly) {
      const ed = this.ed;
      const all = ed.selectedFragments().reduce((n, f) => n + f.length, 0);
      if (ed.selectedAtomIds().size && ed.selectedAtomIds().size < all) inner.append(h('p', { class: 'note' }, tr('样式按整个结构设置：更换后，选中原子所在的整个结构都会改变。')));
    }
    const cols = st.columns || p?.columns;
    if (p?.desc) inner.append(h('p', { class: 'note' }, presetDescription(p)));
    const dims=[[tr('键长'),trimNum(st.bondLength,3)],[tr('线宽'),trimNum(st.lineWidth,3)],[tr('原子标签'),trimNum(st.labelSize,1)]];
    inner.append(h('div',{class:'sc-sum'},dims.map(([k,v])=>h('span',{},k+' '+v+' pt'))));
    const rows = [
      [tr('键长'), `${trimNum(st.bondLength, 3)} pt (${trimNum(ptToCm(st.bondLength), 3)} cm)`],
      [tr('线宽'), `${trimNum(st.lineWidth, 3)} pt`],
      [tr('楔形宽度'), `${trimNum(st.boldWidth, 3)} pt`],
      [tr('标签留白'), `${trimNum(st.marginWidth, 3)} pt`],
      [tr('虚键间距'), `${trimNum(st.hashSpacing, 3)} pt`],
      [tr('双键间距'), tr('{0}% 键长', trimNum(st.bondSpacing, 1))],
      [tr('原子标签'), `${st.labelFont} ${trimNum(st.labelSize, 1)} pt`],
      [tr('说明文字'), `${st.captionFont} ${trimNum(st.captionSize, 1)} pt`],
    ];
    if (cols) rows.push([tr('栏宽'), tr('单栏 {0} cm　双栏 {1} cm',trimNum(cols[0],2), trimNum(cols[1],2))+
      (fullWidthCm(st)?'　'+tr('通栏 {0} cm',fullWidthCm(st)):'')]);
    const det = h('details', { class: 'more', open: this.app.settings.styleMore ? true : null }, h('summary', {}, tr('全部参数与出处')),
      h('div', { class: 'paramgrid' }, ...rows.flatMap(([k, v]) => [h('span', {}, k), h('span', {}, v)])),
      p?.source ? h('p', { class: 'note' }, tr('参数来源：{0}', tr(p.source))) : null);
    det.addEventListener('toggle', () => {
      if (det.open === !!this.app.settings.styleMore) return;
      this.app.settings.styleMore = det.open;
      this.app.saveSettings();
    });
    inner.append(det);
    const edit = h('button', { class: 'btn small', type: 'button' }, tr('编辑参数…'));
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
    if(doc.repeatUnits.length){
      const row=repeatInspector(this,h,ids);
      if(row){
        inner.replaceChildren(row);inner._filling=null;inner.dataset.filled=fillKey;
        return;
      }
    }
    const {sum,unit}=inspectorScope(doc,ids);
    if (!sum) { inner.innerHTML = ''; inner._filling = null; return; }
    const m = sum.masses;
    const nf = sum.frags.length;
    const T = sum.total;
    const known = !T.unknown.length;
    const copyBtn = (text, title) => `<button class="iconbtn" type="button" data-copy="${escapeHtml(text)}" title="${escapeHtml(title)}">${icon('copy')}</button>`;
    // folding groups (HRMS, elemental analysis, estimates): open or closed as
    // the user last left them
    const open = this.app.settings.chemOpen || {};
    const fold = (key, title, tip, body) => `<details class="cg" data-cg="${key}"${(open[key] ?? key !== 'props') ? ' open' : ''}><summary${tip ? ` title="${escapeHtml(tip)}"` : ''}><span class="sec-chev">${icon('chevron')}</span>${escapeHtml(title).replace(/m\/z/g, '<i>m/z</i>')}</summary>${body}</details>`;
    const parts = [];
    // composition: what a characterisation section reports
    parts.push(`<h4 class="cg-head">${escapeHtml(tr('组成'))}</h4><dl class="kv composition">`);
    if (known) parts.push(`<dt>${escapeHtml(tr('分子式'))}</dt><dd><div class="copyline"><span class="val">${formulaHtml(T)}</span>${copyBtn(displayFormula(T), tr('复制分子式'))}</div></dd>`);
    if (!inner.dataset.noMw && Number.isFinite(m.mw)) parts.push(`<dt title="${escapeHtml(tr(RELATIVE_MASS_TIP))}">${escapeHtml(tr('相对分子质量'))}</dt><dd>${MR} ${fmt(m.mw, 2)}</dd>`);
    const massText = Number.isFinite(m.exact) ? fmt(m.exact, 6) : '';
    parts.push(`<dt title="${escapeHtml(tr(EXACT_MASS_TIP))}">${escapeHtml(tr('精确质量'))}</dt><dd title="${escapeHtml(tr(EXACT_MASS_TIP))}">${massText
      ? `<div class="copyline"><span class="val" title="${massText} Da">${fmt(m.exact,4)} Da</span>${copyBtn(massText, tr('复制精确质量'))}</div>` : '—'}</dd>`);
    const dbe = nf === 1 && !T.charge ? unsaturation(T) : null; // (per molecule: a sum over pieces would be wrong)
    if (dbe != null) parts.push(`<dt title="${escapeHtml(tr('按分子式计算的不饱和度（高价 P、S 和自由基不等于环数 + π 键数）'))}">${escapeHtml(tr('不饱和度'))}</dt><dd>${Number.isInteger(dbe) ? dbe : fmt(dbe, 1)}</dd>`);
    parts.push('</dl>');
    const isotopeNote = (text,tags) => escapeHtml(text).replace('{0}', () =>
      [...new Set(tags)].map(x => escapeHtml(x).replace(/^(\d+)/, '<sup>$1</sup>')).join(listSep()));
    if (T.isoMissing?.length) {
      parts.push(`<p class="note warntext">${isotopeNote(tr('未收录 {0} 的同位素质量。无法计算相对分子质量、精确质量、HRMS 和元素分析。'),T.isoMissing)}</p>`);
    } else if (known && T.isoMass.length) {
      parts.push(`<p class="note">${isotopeNote(tr('质量计算已计入 {0} 标记。'),T.isoMass.map(({ iso, el }) => iso + el))}</p>`);
    }
    if(unit.units>1)parts.push(`<p class="note">${escapeHtml(tr('按 {0} 份主体及对应的结晶溶剂计算。',unit.units))}</p>`);
    // identifiers (filled once RDKit has them), then the folding groups
    parts.push('<div class="id-block"></div>');
    // HRMS: the usual ESI ions of one structure (a mixture has none)
    const ions = nf === 1 && known ? hrmsIons(T) : [];
    if (ions.length) {
      // [M + NH4]+ shown as [M + NH₄]⁺; the copied text stays plain, for plain-text reports
      const ionHtml = (l) => escapeHtml(l).replace(/([A-Z][a-z]?)(\d+)/g, '$1<sub>$2</sub>').replace(/\](\d*[+−])$/, ']<sup>$1</sup>');
      const rows = ions.map((ion) => `<dt>${ionHtml(ion.label)}</dt><dd><div class="copyline"><span class="val">${fmt(ion.mz, 4)}</span>${copyBtn(hrmsText(ion), tr('复制报告模板（ESI，实测值待填）：{0}', hrmsText(ion)))}</div></dd>`).join('');
      parts.push(fold('hrms', tr('HRMS（计算 m/z）'), tr('常见 ESI 离子的单一同位素 m/z（已计入电子质量）；实际能看到哪些离子由实验决定'), `<dl class="kv ions">${rows}</dl>`));
    }
    if (sum.ea.length) {
      const eaLine = known ? eaText(T, sum.ea) : '';
      const body = `<dl class="kv"><dt>${escapeHtml(tr('计算值'))}</dt><dd><div class="copyline"><span class="val ea">${sum.ea.map((e) => `<span>${e.el} ${fmt(e.pct, 2)}%</span>`).join('')}</span>${eaLine ? copyBtn(eaLine, tr('复制报告模板（实测值待填）：{0}', eaLine)) : ''}</div></dd></dl>`;
      parts.push(fold('ea', tr('元素分析（计算）'), '', body));
    }
    parts.push('<div class="props-block"></div>');
    inner.innerHTML = parts.join('');
    const copyNow = async (b) => {
      try { await backend.copyText(b.dataset.copy,{systemOnly:true}); this.toast(tr('已复制'), 'ok'); return true; }
      catch (err) { this.toast(tr('复制失败：')+(err.message||err),'err'); return false; }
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
    if (!RDK.rdkitReady()) { idb.innerHTML = `<p class="note">${escapeHtml(tr('正在加载化学引擎…'))}</p>`; inner._filling = null; return; }
    if (nf > 60) {
      // many structures: identifiers one structure at a time
      idb.innerHTML = `<p class="note">${escapeHtml(tr('共 {0} 个结构：选中其中一个查看 SMILES 和 InChI', nf))}</p>`;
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
    const line = (label, val, one = false) => (val ? `<dt>${label}</dt><dd><div class="copyline"><span class="val${one ? ' oneline' : ''}"${one ? ` title="${escapeHtml(tr('单击展开或收起'))}"` : ''}>${escapeHtml(val)}</span><button class="iconbtn" type="button" data-copy="${escapeHtml(val)}" title="${escapeHtml(tr('复制 {0}', label))}">${icon('copy')}</button></div></dd>` : '');
    let s = `<h4 class="cg-head">${escapeHtml(tr('标识符'))}</h4><dl class="kv">`;
    if (smiles.length === nf) s += line('SMILES', smiles.join('.'));
    s += line('InChIKey', key);
    s += line('InChI', inchi, true);
    s += '</dl>';
    for (const reason of idWarnings) s += `<p class="note">${escapeHtml(reason)}</p>`;
    if (smiles.length !== nf) s += `<p class="note">${escapeHtml(tr('无法生成保留全部结构及其立体信息的 SMILES。'))}</p>`;
    if (nf > 1) s += `<p class="note">${escapeHtml(tr('InChI 和性质估算：选中其中一个结构查看'))}</p>`;
    // stereo groups an import could not keep: these identifiers take the
    // wedges as absolute configuration
    const aset = new Set(sum.frags.flat());
    const sg = openStereoGroupChecks(doc, { atoms: aset, bonds: new Set(doc.bondsWithin(aset).map((b) => b.id)) });
    if (sg) s += `<p class="note">${escapeHtml(tr('导入时的混合 / 相对构型（AND / OR）没有保留：以上 SMILES、InChI 按绝对构型给出。'))}</p>`;
    idb.innerHTML = s;
    idb.querySelectorAll('.val.oneline').forEach((v) => v.addEventListener('click', () => { if (!window.getSelection()?.toString()) v.classList.toggle('oneline'); }));
    idb.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
      if (await copyNow(b) && sg) this.toast(stereoGroupNote(sg), 'info', null, 10000);
    }));
    if (desc) {
      const pb = inner.querySelector('.props-block');
      pb.innerHTML = fold('props', tr('性质估算（RDKit）'), tr('由 RDKit 按结构估算，不是实验值'), '<dl class="kv">' +
        `<dt>cLogP</dt><dd>${fmt(desc.CrippenClogP, 2)}</dd>` +
        `<dt>TPSA</dt><dd>${fmt(desc.tpsa, 1)} Å²</dd>` +
        `<dt>${escapeHtml(tr('氢键供体 / 受体'))}</dt><dd>${desc.NumHBD} / ${desc.NumHBA}</dd>` +
        `<dt>${escapeHtml(tr('可旋转键'))}</dt><dd>${desc.NumRotatableBonds}</dd></dl>`);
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
      ? tr('结构过大（链或环系超过 {0} 个原子），无法生成 InChI、立体标记或规范 SMILES', RDK.RDKIT_DEPTH_LIMIT)
      : tr('化学引擎无法解析结构（价态或电荷可能有误），InChI 不可用')));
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
    this.toast(done ? (list.length > 1 ? tr('已把 {0} 处导入检查标记为已核对', list.length) : tr('已标记为已核对')) : tr('已改回待核对'), 'ok');
  }

  // 结构 → 导入检查: what imports could only guess or had to leave out, per
  // structure. Kept with the document; each can be marked checked.
  showImportChecks(focusIds = null, includeDone = false) {
    const app = this.app, ed = this.ed;
    let showAll = includeDone;
    const export3d=async pairs=>{
      const owner=this.modal,state=app.documentState();
      try{
        const ext=pairs.length===1?'mol':'sdf';
        const blocks=pairs.map(({item})=>originalBlock(item));
        const data=ext==='mol'?blocks[0]:blocks.map(t=>t+'$$$$\n').join('');
        if(!data||owner!==this.modal||!app.documentCurrent(state))return;
        const result=await app.queueFileSave({title:tr('导出原始三维结构'),defaultName:'OpenDraw-3D.'+ext,protectOwner:true,
          filters:[{DisplayName:ext.toUpperCase(),Pattern:'*.'+ext}],data});
        if(result&&owner===this.modal)this.toast(tr('已导出')+' '+ext.toUpperCase(),'ok',null,2500,{modal:owner});
      }catch(e){if(owner===this.modal)this.toast(e.message||String(e),'err',null,4500,{modal:owner});}
    };
    const all3d=h('button',{type:'button',class:'btn small',title:tr('只包含导入时的结构，不含名称和数据字段。'),
      onclick:()=>export3d(sourceItems(this.doc).filter(v=>v.item.source3d))},tr('导出原始三维结构')+'…');
    const listEl = h('div', { class: 'ick-list', role: 'list' });
    const tabOpen = h('button', { type: 'button', class: 'on' });
    const tabAll = h('button', { type: 'button' });
    const tabs = h('div', { class: 'seg ick-tabs', role: 'tablist' }, tabOpen, tabAll);
    tabOpen.addEventListener('click', () => { showAll = false; render(); });
    tabAll.addEventListener('click', () => { showAll = true; render(); });
    const body = h('div', { class: 'ickdlg' },
      h('p', { class: 'hint' }, tr('请核对导入时推断或丢失的信息。标为“已核对”不会修改结构。')),
      h('div',{class:'ick-toolbar'},tabs,all3d), listEl);
    const thumbOf = (doc, atoms) => {
      const set = new Set(atoms);
      const bonds = new Set(doc.bondsWithin(set).map((b) => b.id));
      const sc = buildScene(doc, { only: { atoms: set, bonds, texts: new Set(), arrows: new Set() }, mono: true });
      return sc.bbox ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgDocument(sc.items, sc.bbox, { margin: 3 })) : '';
    };
    const titleOf = (doc, atoms) => {
      const rec = doc.fragmentRecord(atoms);
      if (rec != null && doc.records.get(rec)?.name) return doc.records.get(rec).name;
      try { return formulaText(summarize(doc, atoms).total) || tr('结构'); } catch { return tr('结构'); }
    };
    const translateLegacy=legacyCheckTranslator();
    const exportChecks=async()=>{
      const owner=this.modal,state=app.documentState();
      const doc=this.doc,rows=[[tr('来源'),tr('结构'),tr('状态'),tr('处理方式'),tr('详情'),tr('相关原子')]];
      const checks=doc.usedChecks();
      for(const c of checks){
        const atoms=doc.checkAtoms(c.id),set=new Set(atoms),focus=c.focus.filter(id=>set.has(id));
        const subject=titleOf(doc,atoms),where=(c.src||'').split(/[\\/]/).pop();
        const add=(mode,details)=>rows.push([where,subject,c.done?tr('已核对'):tr('待核对'),mode,details,focus.join(' ')]);
        for(const it of c.items){
          if(it.kind==='cdxml'&&it.notes?.length){
            for(const note of it.notes){
              const s=cdxmlCheckText({notes:[note]});
              const mode=['left','query','mapping','data','stereo'].includes(note[0])?tr('未完整保留'):
                ['chiral','label','hidden','reaction','condition'].includes(note[0])?tr('需确认'):tr('已简化');
              add(mode,s||it.text);
            }
          }else{
            const mode=it.retained?tr('已保留'):it.kind==='3d'?tr('二维投影'):
              ['nh-guess','rdkit-kekule'].includes(it.kind)?tr('推断'):tr('未完整保留');
            let text=checkText(it,c.focus.length,doc,atoms);
            if(!text&&it.kind==='cdxml'&&!it.notes&&it.text)text=await translateLegacy(it.text);
            if(it.kind==='3d'&&it.source3d&&checks.length<=40)text+=' '+projectionReview(doc,c,it).text;
            add(mode,text||it.text);
          }
        }
      }
      if(this.modal!==owner||!app.documentCurrent(state))return false;
      const name=(this.app.fileName||'OpenDraw')+'-import.tsv';
      const result=await app.queueFileSave({title:tr('导出检查报告'),defaultName:name,protectOwner:true,
        filters:[{DisplayName:'TSV',Pattern:'*.tsv'}],data:'\uFEFF'+tabular(rows)});
      if(result&&this.modal?.dlg.contains(body))this.toast(tr('已导出')+' TSV','ok',null,3200,{modal:this.modal});
      return false;
    };
    const render = () => {
      const doc = this.doc;
      const all = doc.usedChecks();
      this.modal.dlg.querySelectorAll('.dfoot button')[1].disabled=!all.length;
      const open = all.filter((c) => !c.done);
      this.modal.dlg.querySelector('.dfoot button').disabled = !open.length;
      tabOpen.textContent = tr('待核对（{0}）', open.length);
      tabAll.textContent = tr('全部（{0}）', all.length);
      tabOpen.classList.toggle('on', !showAll);
      tabAll.classList.toggle('on', showAll);
      all3d.hidden=app.embedLive()||all.filter(c=>c.items.some(it=>it.source3d)).length<2;
      const items = (showAll ? all : open).slice().sort((a, b) => (focusIds?.includes(b.id) ? 1 : 0) - (focusIds?.includes(a.id) ? 1 : 0));
      listEl.replaceChildren();
      if (!items.length) {
        listEl.append(h('p', { class: 'ick-empty' }, tr('暂无待核对的导入信息。')));
        return;
      }
      const thumbs = [];
      for (const c of items.slice(0, 200)) {
        const atoms = doc.checkAtoms(c.id);
        const img = h('img', { alt: '', draggable: 'false' });
        thumbs.push([img, atoms]);
        const ul = h('ul', { class: 'ick-items' });
        for (const it of c.items) {
          const message = checkText(it, c.focus.length, doc, atoms);
          const li = h('li', {}, message || it.text);
          ul.append(li);
          if(it.kind==='3d'&&it.source3d){
            const report=h('div',{class:'projection-row'});
            const inspect=()=>{
              const compare=projectionReview(doc,c,it);
              report.textContent=compare.text;
              report.classList.toggle('warntext',compare.state==='stereo');
            };
            const action=(label,run)=>h('button',{type:'button',class:'linkbtn',onclick:run},label);
            const tools=h('div',{class:'projection-tools'});
            li.append(report,tools);
            if(items.length<=12)inspect();
            else tools.append(action(tr('比较立体标记'),inspect));
            if(!app.embedLive()){
              const save=action(tr('原始三维 MOL')+'…',()=>export3d([{item:it}]));
              save.title=tr('只包含导入时的结构，不含名称和数据字段。');
              const drop=action(tr('移除三维副本'),()=>{
                const cancel=action(tr('取消'),()=>{tools.replaceChildren(save,drop);drop.focus();});
                const confirm=action(tr('确认移除'),()=>{
                  if(!listEl.contains(tools)||this.doc!==doc)return;
                  app.history.begin();delete it.source3d;doc.touch();app.history.commit();
                  this.ed.requestRender();render();
                });
                tools.replaceChildren(tr('只保留二维结构？'),cancel,confirm);cancel.focus();
              });
              tools.append(save,drop);
            }
          }
          if (!message && it.kind === 'cdxml' && !it.notes && it.text) {
            translateLegacy(it.text).then(text => { if (li.isConnected) li.textContent = text; });
          }
        }
        const where = [c.src, c.t ? recoveryTime(c.t) : ''].filter(Boolean).join(' · ');
        const show = h('button', { class: 'btn small', type: 'button' }, tr('定位到画布'));
        show.addEventListener('click', () => {
          const owner=this.modal;
          this.closeModal();owner.resolve();
          const ids = this.doc.checkAtoms(c.id);
          if (!ids.length) return;
          if (ed.tool.kind !== 'select') ed.setTool(this.app.selectTool());
          ed.clearSelection(false);
          ids.forEach((id) => ed.sel.atoms.add(id));
          for (const b of this.doc.bondsWithin(new Set(ids))) ed.sel.bonds.add(b.id);
          ed.selectionChanged();
          ed.revealBox(this.doc.atomBox(ids), 60);
        });
        const toggle = h('button', { class: 'btn small' + (c.done ? '' : ' primary'), type: 'button' }, c.done ? tr('改回待核对') : tr('标记为已核对'));
        toggle.addEventListener('click', () => { this.setChecksDone([c.id], !c.done); render(); });
        listEl.append(h('div', { class: 'ick-row' + (c.done ? ' done' : '') + (focusIds?.includes(c.id) ? ' focus' : ''), role: 'listitem' },
          h('div', { class: 'ick-thumb' }, img),
          h('div', { class: 'ick-info' },
            h('div', { class: 'ick-name' }, titleOf(doc, atoms), c.done ? h('span', { class: 'ick-done' }, tr('已核对')) : null),
            where ? h('div', { class: 'ick-src' }, where) : null,
            ul),
          h('div', { class: 'ick-act' }, show, toggle)));
      }
      if (items.length > 200) listEl.append(h('p', { class: 'ick-empty' }, tr('只列出前 200 个，共 {0} 个。', items.length)));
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
    this.openModal(tr('导入检查'), body, [
      { label: tr('全部标记为已核对'), run: () => { this.setChecksDone(this.doc.usedChecks().filter((c) => !c.done).map((c) => c.id), true); render(); return false; } },
      {label:tr('导出检查报告')+'…',emphasis:true,run:exportChecks},
      { label: tr('关闭'), defaultAction:true },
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
    const el = h('div', { class: 'popover stylepop', role: 'dialog', 'aria-label': tr('期刊样式模板') });
    el.append(h('div', { class: 'sp-head' }, h('h3', {}, tr('期刊样式模板')),
      h('p', {}, tr('先选样式查看对比，应用后生效。'))));
    const apply = (p) => { this.closePopup(); if (toSel) this.app.applyStyleToSelection(p); else this.app.applyStyleToDoc(p); };
    const list = h('div', { class: 'sp-list' });
    list.setAttribute('aria-label', tr('可用样式'));
    const items = allStyles();
    const rows = [];
    const reference = toSel ? (selSt && !selSt.mixed ? selSt : null) : doc.style;
    const referenceScene = reference ? this.stylePreviewScene(reference) : null;
    const compare = h('div', { class: 'sp-compare', 'aria-label': tr('样式对比') });
    const renderComparison = () => {
      const p = items.find((s) => s.id === picked);
      if (!p) { compare.replaceChildren(h('p', { class: 'hint' }, tr('选择左侧样式，查看效果和参数。'))); return; }
      const chosen = this.stylePreviewScene(p);
      const bounds = [referenceScene, chosen].filter(Boolean).map((s) => s.bbox);
      const scale = Math.min(2, 216 / Math.max(...bounds.map((b) => b.x2 - b.x1), 1), 166 / Math.max(...bounds.map((b) => b.y2 - b.y1), 1));
      const referenceName = reference ? (presetTitle(matchPreset(reference)) || tr('自定义')) : tr('多种样式');
      const preview = (scene, label, cls = '') => h('figure', { class: 'sp-preview ' + cls },
        h('figcaption', {}, label), h('div', { class: 'sp-prev', html: scene ? this.previewSvg(scene, scale) : `<span class="hint">${escapeHtml(tr('选区包含多种样式'))}</span>` }));
      const keys = [
        [tr('键长'), 'bondLength', (v) => `${trimNum(v, 3)} pt`],
        [tr('线宽'), 'lineWidth', (v) => `${trimNum(v, 3)} pt`],
        [tr('原子字号'), 'labelSize', (v) => `${trimNum(v, 1)} pt`],
        [tr('字体'), 'labelFont', (v) => v],
        [tr('单栏宽'), 'columns', (v) => v ? `${trimNum(v[0], 2)} cm` : tr('未指定')],
      ];
      const metrics = keys.map(([label, key, format]) => {
        const changed = reference && JSON.stringify(reference[key]) !== JSON.stringify(p[key]);
        return `<tr><th scope="row">${label}</th><td>${reference ? escapeHtml(format(reference[key])) : '—'}</td><td${changed ? ' class="changed"' : ''}>${escapeHtml(format(p[key]))}</td></tr>`;
      }).join('');
      const note = reference && styleEquals(reference,p)
        ? tr('绘图参数相同。') : tr('应用后，{0}按新键长缩放。', toSel ? tr('选中结构') : tr('已有结构'));
      compare.replaceChildren(
        h('div', { class: 'sp-compare-head' }, h('strong', {}, presetTitle(p)), h('span', { class: 'sp-scale' }, tr('同一结构 · 同一比例'))),
        h('div', { class: 'sp-previews' }, preview(referenceScene, tr('当前 · {0}', referenceName)), preview(chosen, tr('待应用 · ') + presetTitle(p), 'chosen')),
        h('table', { class: 'sp-metrics', html: `<thead><tr><th>${escapeHtml(tr('参数'))}</th><th>${escapeHtml(tr('当前'))}</th><th>${escapeHtml(tr('待应用'))}</th></tr></thead><tbody>` + metrics + '</tbody>' }),
        h('p', { class: 'sp-note' }, note),
        h('details', { class: 'sp-details' }, h('summary', {}, tr('样式说明')), h('p', {}, presetDescription(p) || tr('自定义绘图样式。')), p.source ? h('p', {}, tr(p.source)) : null));
    };
    for (const p of items) {
      const row = h('button', { class: 'sp-item' + (p.id === picked ? ' sel' : ''), type: 'button', 'aria-pressed': String(p.id === picked) });
      row.innerHTML = `<span class="sp-name">${escapeHtml(presetTitle(p))}${cur && cur.id === p.id ? `<span class="sp-cur">${escapeHtml(tr('当前'))}</span>` : ''}</span><span class="sp-nums"><span>${escapeHtml(tr('{0} pt 字号', trimNum(p.labelSize, 1)))}</span><span>${escapeHtml(tr('{0} pt 线宽', trimNum(p.lineWidth, 3)))}</span></span>`;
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
    const bDoc = h('button', { class: 'btn' + (toSel ? '' : ' primary'), type: 'button' }, tr('应用到整个文档'));
    const bSel = h('button', { class: 'btn' + (toSel ? ' primary' : ''), type: 'button', disabled: !hasSel || null, title: hasSel ? '' : tr('先在画布上选中结构') }, tr('仅应用到选中结构'));
    const bEdit = h('button', { class: 'btn', type: 'button' }, tr('编辑参数…'));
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
      const at = d.addAtom(a.x * bl, a.y * bl, { el: a.el, charge: a.charge || 0 });
      dressTplAtom(at, a);
      return at.id;
    });
    for (const b of tpl.bonds) {
      const bd = d.addBond(ids[b.a], ids[b.b], { order: b.order, stereo: b.stereo || '' });
      if (bd) for (const k of ['dbl', 'color', 'hl']) if (b[k]) bd[k] = b[k];
    }
    dressTplRings(d, tpl, ids);
    const sc = buildScene(d);
    const bounds = sc.bbox || d.atomBox();
    if (!bounds) return '';
    return svgDocument(sc.items, bounds, { margin: 1.5 }).replace(/<\?xml[^>]*>\s*/, '').replace(/width="[^"]*" height="[^"]*"/, 'width="88" height="62" preserveAspectRatio="xMidYMid meet"');
  }

  // every template with a stable key: built-in ("b:" + name) and saved ("u:" + id)
  allTemplates() {
    const out = [];
    for (const g of TEMPLATE_GROUPS) for (const t of g.items) out.push({ key: 'b:' + (t.key||t.name), tpl: t, group: g.name });
    const thumbs = this.userThumbs || (this.userThumbs = new Map());
    for (const t of loadUserTemplates()) {
      if (thumbs.has(t.id)) t._thumb = thumbs.get(t.id); else thumbs.set(t.id, this.tplThumb(t));
      out.push({ key: 'u:' + t.id, tpl: t, group: tr('我的模板'), user: true });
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
      if(!e.user)kws.push(tr(e.tpl.name).toLowerCase());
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
    this.beginDrawing();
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
    const el = h('div', { class: 'popover tplpop', role: 'dialog', 'aria-label': tr('结构模板库') });
    const search = h('input', { type: 'search', class: 'tp-search', placeholder: tr('搜索：中文名、英文名或缩写，如 吲哚、indole、NDI'), spellcheck: 'false', 'aria-label': tr('搜索模板') });
    const head = h('div', { class: 'tp-head' }, h('span', { class: 'tp-sicon', html: icon('search') }), search);
    const tabs = h('div', { class: 'tp-tabs', role: 'tablist', 'aria-label': tr('模板类别') });
    const grid = h('div', { class: 'tp-grid' });
    const saveBtn = h('button', { class: 'btn small', type: 'button', disabled: !this.ed.selectedAtomIds().size || null }, tr('存为模板…'));
    saveBtn.title = saveBtn.disabled ? tr('先在画布上选中要保存的结构') : '';
    saveBtn.addEventListener('click', () => { this.closePopup(); this.showSaveTemplate(); });
    const foot = h('div', { class: 'tp-foot' }, h('span', { class: 'tp-hint' }, tr('☆ 收藏常用模板')), saveBtn);
    let all = this.allTemplates();
    const byKey = new Map(all.map((e) => [e.key, e]));
    const tabDefs = [
      { id: 'recent', name: tr('最近'), list: () => (S.tplRecent || []).map((k) => byKey.get(k)).filter(Boolean), empty: tr('暂无使用记录。') },
      { id: 'fav', name: tr('收藏'), list: () => (S.tplFav || []).map((k) => byKey.get(k)).filter(Boolean), empty: tr('暂无收藏。单击模板右上角的 ☆ 即可收藏。') },
      ...TEMPLATE_GROUPS.map((g) => ({ id: g.id, name: tr(g.name), list: () => all.filter((e) => e.group === g.name && !e.user) })),
      { id: 'mine', name: tr('我的模板'), list: () => all.filter((e) => e.user), empty: tr('暂无自定义模板。选中结构后单击“存为模板…”') },
    ];
    const cell = (e) => {
      const t = e.tpl;
      const cur = this.ed.tool.kind === 'tpl' ? this.ed.tool.tpl : null;
      const on = !!cur && (cur === t || (!!t.id && cur.id === t.id));
      const fav = (S.tplFav || []).includes(e.key);
      const shown=e.user?t.name:tr(t.name);
      const pick = h('button', { class: 'tp-pick', type: 'button', title: [shown, t.kw?.[0], t.smiles].filter(Boolean).join('\n') });
      pick.setAttribute('aria-label',shown);
      pick.innerHTML=this.tplThumb(t);
      const detail=!e.user&&/(?:（.+）| \([A-Z]{2,6}\))$/.test(t.name)&&/^(.+?)\s*[(（]([^()（）]+)[)）]$/.exec(shown);
      pick.append(h('span',{},detail?detail[1]:shown));
      if(detail)pick.append(h('small',{},detail[2]));
      pick.addEventListener('click', () => this.pickTemplate(e));
      const star = h('button', { class: 'tp-star' + (fav ? ' on' : ''), type: 'button', title: fav ? tr('取消收藏') : tr('收藏'), 'aria-label': (fav ? tr('取消收藏 ') : tr('收藏 ')) + shown, 'aria-pressed': String(fav), html: icon(fav ? 'starOn' : 'star') });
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
        const del = h('button', { class: 'tp-del', type: 'button', title: tr('删除模板'), 'aria-label': tr('删除模板 ') + t.name, html: icon('deleteTemplate') });
        del.addEventListener('click', () => {
          const gone = removeUserTemplate(t.id);
          if (!gone) return;
          all = this.allTemplates();
          byKey.clear(); all.forEach((x) => byKey.set(x.key, x));
          render();
          this.toast(tr('已删除模板“{0}”', t.name), 'info', { label: tr('撤销'), run: () => { restoreUserTemplate(gone.tpl, gone.index); } }, 8000);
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
      if (q) { list = this.searchTemplates(all, q); empty = tr('没有找到“{0}”。试试英文名或缩写，例如 carbazole、PTZ。', q); }
      else { const d = tabDefs.find((x) => x.id === tab) || tabDefs[2]; list = d.list(); empty = d.empty || ''; }
      for (const e of list) grid.append(cell(e));
      if (!list.length) grid.append(h('p', { class: 'tp-empty' }, empty));
      // A short favourites list can grow to many rows on the next
      // tab. Keep the search field steady unless we need to move up.
      const ceiling=window.innerHeight-el.offsetHeight-8;
      el.style.top=Math.max(8,Math.min(parseFloat(el.style.top)||anchor.getBoundingClientRect().top-10,ceiling))+'px';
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
    if(tabs.offsetHeight>tabs.firstElementChild.offsetHeight+3){
      tabs.classList.add('compact');
      if(tabs.offsetHeight>tabs.firstElementChild.offsetHeight+3)tabs.classList.remove('compact');
    }
    el.style.left=Math.max(8,Math.min(r.right+8,window.innerWidth-el.offsetWidth-8))+'px';
    render();
    anchor.setAttribute('aria-expanded','true');
    this.popup = { kind: 'tpl', el, anchor, close: () => anchor.setAttribute('aria-expanded','false') };
    setTimeout(() => search.focus(), 0);
  }

  // save the selected atoms as a template of "我的模板"; the attachment atom is
  // picked by clicking it in the preview
  showSaveTemplate() {
    const ed = this.ed, doc = this.doc;
    const ids = [...ed.selectedAtomIds()];
    if (!ids.length) { this.toast(tr('先在画布上选中要保存为模板的结构'), 'err'); return; }
    if (touchesPtGeometry(doc, ids)) { this.toast(tr(geometryExportReason), 'err'); return; }
    if (declaredScopes(doc,ids).length) { this.toast(tr(declarationExportReason), 'err'); return; }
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
    wrap.innerHTML = `<svg xmlns="${NS}" width="${svgW}" height="${svgH}" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" role="img" aria-label="${escapeHtml(tr('选中结构预览'))}"><g>${itemsToSvg(sc.items)}</g><g class="pts"></g></svg>`;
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
    const name = h('input', { type: 'text', value: (recName || tr('我的模板 {0}', nUser + 1)).slice(0, 80), maxlength: 80, 'aria-label': tr('模板名称') });
    const err = h('div', { class: 'err' });
    const body = h('div', {},
      h('div', { class: 'field' }, h('label', {}, tr('模板名称')), name),
      wrap,
      h('p', { class: 'hint' }, tr('单击预览中的原子设为连接点（蓝色圆圈）')
        + (tplFusion(templateFromAtoms(doc, ids, attach, '')) === 'ring' ? '' : tr('；这个结构不能稠合到键上'))),
      err);
    this.openModal(tr('把选中结构存为模板'), body, [
      { label: tr('取消') },
      { label: tr('保存模板'), primary: true, run: () => {
        const nm = name.value.trim();
        if (!nm) { err.textContent = tr('请填写模板名称'); return false; }
        try {
          const t = addUserTemplate(templateFromAtoms(doc, ids, attach, nm));
          if (!t) { err.textContent = tr('保存失败：本地存储空间不足'); return false; }
          this.app.settings.tplTab = 'mine';
          this.app.saveSettings();
          this.toast(tr('已存入“我的模板”：{0}', nm), 'ok');
          return true;
        } catch (e) { err.textContent = e.message || String(e); return false; }
      } },
    ]);
  }

  // ---------------------------------------------------------------- context menu
  seriesCommands(){
    return [
      {label:tr('替换取代基')+'…',search:'substituent replace 基团',run:()=>showReplacement(this,h)},
      {label:tr('按 R 基表生成结构')+'…',search:'R-group library scaffold',run:()=>showGeneration(this,h)},
      {label:tr('骨架对齐与差异')+'…',search:'align compare scaffold 母核',run:()=>alignSeries(this,h)},
      {label:tr('重复结构与异构体检查')+'…',search:'duplicate isomer',run:()=>reviewDuplicates(this,h)},
      {label:tr('化合物编号')+'…',search:'number ID 编号',run:()=>numberCompounds(this,h)},
      {label:tr('结构差异')+'…',search:'compare structure changes stereoisomer versions 版本 原子差异',run:()=>showDifference(this,h)},
      {label:tr('组合枚举与筛选')+'…',search:'Markush R group matrix library enumerator matched pair 组合 取代',run:()=>showEnumeration(this,h)},
      {label:tr('聚合物设计')+'…',search:'copolymer monomer polymer block alternating end groups 聚合物 嵌段 交替 共聚物 端基',run:()=>showPolymer(this,h)},
      {label:tr('聚合物重复单元')+'…',search:'polymer SRU polymerization 聚合物 链长',run:()=>showRepeat(this,h)},
    ];
  }

  branchItem(){
    return {label:tr('固定选区并整理结构'),disabled:!this.ed.selectedAtomIds().size,
      search:'scaffold protect branch 母核 骨架 局部整理 固定选中原子并整理支链',run:()=>cleanBranches(this.app,this.ed.selectedAtomIds())};
  }

  showContextMenu(e, hit, p) {
    this.closePopup();
    const ed = this.ed, app = this.app, doc = this.doc;
    let items = [];
    if (hit && !ed.isSelected(hit) && hit.type !== 'bond') {
      ed.clearSelection(false);
      if (hit.type === 'atom') ed.sel.atoms.add(hit.id);
      if (hit.type === 'text') ed.sel.texts.add(hit.id);
      if (hit.type === 'arrow') ed.sel.arrows.add(hit.id);
      if (hit.type === 'graphic') ed.sel.graphics.add(hit.id);
      if (!ed.selectGroupOf(hit)) ed.selectionChanged();
    }
    const mut = (fn) => {
      app.history.begin();
      doc.editBonds(hit?.type === 'bond' ? [doc.bonds.get(hit.id)] : [], fn);
      app.history.commit();
      ed.requestRender();
    };
    if (hit?.type === 'atom') {
      const a = doc.atoms.get(hit.id);
      items.push({ label: tr('编辑标签…'), key: 'Enter', run: () => ed.editAtomLabel(hit.id) });
      items.push({ label: tr('元素'), sub: ['C', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'H', 'B', 'Si'].map(el => ({
        label: el, run: () => {
          if (!a.label && a.el === el) return;
          app.history.begin(); replaceElement(doc, a, el); app.history.commit(); ed.requestRender();
        },
      })) });
      items.push({ label: tr('电荷 +1'), disabled: a.charge >= 8, run: () => mut(() => { a.charge = Math.min(8, (a.charge || 0) + 1); }) });
      items.push({ label: tr('电荷 −1'), disabled: a.charge <= -8, run: () => mut(() => { a.charge = Math.max(-8, (a.charge || 0) - 1); }) });
      items.push({ label: a.cshow ? tr('隐藏碳原子符号') : tr('显示碳原子符号'), hidden: a.el !== 'C' || !!a.label, run: () => mut(() => { if (a.cshow) delete a.cshow; else a.cshow = true; }) });
      items.push({ label: tr('选择整个结构'), run: () => ed.selectFragment(hit.id) });
      const rec = doc.fragmentRecord(doc.fragmentOf(hit.id));
      if (rec != null) {
        const label = tr('选择整条记录（{0}）', doc.records.get(rec).name || tr('未命名'));
        items.push({ label, title:label, truncate:true, run: () => app.selectRecord(rec) });
      }
      // (Del deletes the selection: the key goes with whichever item does that)
      const onlyThis = ed.sel.atoms.size === 1 && !ed.sel.texts.size && !ed.sel.arrows.size && !ed.sel.graphics.size;
      items.push('-');
      items.push({ label: tr('删除原子'), key: onlyThis ? 'Del' : null, run: () => ed.deleteItem(hit) });
    } else if (hit?.type === 'bond') {
      const b = doc.bonds.get(hit.id);
      items.push({ label: tr('单键'), run: () => mut(() => { delete b.cdBond; b.order = 1; b.stereo = ''; }) });
      items.push({ label: tr('双键'), run: () => mut(() => { delete b.cdBond; b.order = 2; b.stereo = ''; }) });
      items.push({ label: tr('交叉双键（顺反未定）'), run: () => mut(() => { delete b.cdBond; b.order = 2; b.stereo = 'either'; b.dbl = 'auto'; }) });
      items.push({ label: tr('三键'), run: () => mut(() => { delete b.cdBond; b.order = 3; b.stereo = ''; }) });
      items.push({ label: b.order === 9 ? tr('翻转配位键方向') : tr('配位键'), run: () => mut(() => {
        delete b.cdBond;
        if (b.order === 9) [b.a,b.b] = [b.b,b.a];
        b.order = 9; b.stereo = ''; b.dbl = 'auto';
      }) });
      const st = ([k, lab]) => ({ label: lab, run: () => mut(() => { delete b.cdBond; b.order = 1; b.stereo = k; }) });
      items.push({ label: tr('立体键与线型'), sub: [...[['wedge', tr('实楔键')], ['hashw', tr('虚楔键')], ['hash', tr('虚键（平行）')], ['wavy', tr('波浪键（构型不定）')]].map(st), '-', ...[['bold', tr('粗键')], ['dash', tr('虚线键')]].map(st)] });
      if (b.order === 1) items.push(...abbreviationMenu(this,h,b.id));
      if (b.order === 2 && b.stereo !== 'either') items.push({ label: tr('双键位置'), sub: doubleOptions().map(([k, lab]) => ({ label: lab, run: () => mut(() => { b.dbl = k; }) })) });
      if (b.stereo === 'wedge' || b.stereo === 'hashw') items.push({ label: tr('翻转楔形方向'), run: () => mut(() => { const x = b.a; b.a = b.b; b.b = x; }) });
      if(b.order===1 && !b.stereo){
        const sides=sideOptions(doc,b);
        const direction=side=>{
          const p=doc.atoms.get(side.pivot),q=doc.atoms.get(side.start);
          return Math.abs(p.x-q.x)>=Math.abs(p.y-q.y)?q.x>p.x?tr('右侧'):tr('左侧'):q.y>p.y?tr('下方'):tr('上方');
        };
        items.push({label:tr('绕连接点旋转'),disabled:!sides.length,
          sub:sides.map(side=>({label:direction(side)+' · '+tr('{0} 个原子',side.atoms.length),run:()=>armBranch(ed,side)}))});
      }
      items.push({ label: tr('选择整个结构'), run: () => ed.selectFragment(b.a) });
      items.push('-');
      items.push({ label: tr('删除键'), key: 'Del', run: () => ed.deleteItem(hit) });
    }
    if (ed.hasSelection() && hit?.type !== 'bond') {
      if (items.length) items.push('-');
      // (text only – a name, say: the words themselves, to paste anywhere)
      if (ed.sel.texts.size && !ed.sel.atoms.size && !ed.sel.arrows.size) items.push({ label: tr('复制文字'), title: tr('复制所选文字本身（如完整的名称），可粘贴到任何地方'), run: () => app.copySelectedText() });
      items.push({ label: tr('复制图片'), key: 'Ctrl+C', icon: copyIcon('image'), run: () => app.copy(false) });
      if (this.desktop) items.push({ label: tr('复制可编辑对象'), key: 'Ctrl+J', icon: copyIcon('ole'), title: tr('粘贴到 Word / PowerPoint 后，双击即可回到 OpenDraw 修改'), run: () => app.copyOle() });
      items.push({ label: tr('剪切'), key: 'Ctrl+X', run: () => app.copy(true) });
      items.push('-');
      items.push(...captionCommands(this));
      if(ed.sel.texts.size||ed.sel.arrows.size)items.push({label:tr('格式刷'),sub:formatCommands(this)});
      items.push({ label: tr('应用期刊样式'), sub: allStyles().map((s) => ({ label: presetTitle(s), run: () => app.applyStyleToSelection(s) })) });
      items.push({ label: tr('整理结构'), key: 'Ctrl+Shift+K', run: () => app.cleanStructure() });
      if(ed.selectedAtomIds().size)items.push(this.branchItem());
      items.push({ label: tr('旋转与翻转'), sub: [
        ...this.perspectiveItems(), '-',
        rotationCommand(this,h),
        { label: tr('顺时针旋转 90°'), run: () => ed.rotateSelection(90) },
        { label: tr('逆时针旋转 90°'), run: () => ed.rotateSelection(-90) },
        { label: tr('水平翻转'), key: 'Ctrl+Shift+H', run: () => ed.flipSelection('h') },
        { label: tr('垂直翻转'), key: 'Ctrl+Shift+V', run: () => ed.flipSelection('v') },
      ] });
      if (this.alignmentCount() >= 2) items.push({ label: tr('对齐与分布'), sub: this.alignItems() });
      const objects = [...objectMenu(this, h), '-', ...abbreviationMenu(this, h)].filter((it) => it === '-' || !it.disabled);
      if (objects.some((it) => it !== '-')) items.push({ label: tr('对象'), sub: objects });
      if (ed.selectedAtomIds().size) {
        items.push(...this.nameItems(true));
        items.push({ label: tr('分子信息与分组'), sub: this.recordItems() });
        items.push({ label: tr('存为模板…'), run: () => this.showSaveTemplate() });
      }
      const single = hit?.type === 'atom' && ed.sel.atoms.size === 1 && !ed.sel.texts.size && !ed.sel.arrows.size && !ed.sel.graphics.size;
      if (!single) {
        items.push('-');
        items.push({ label: hit?.type === 'atom' ? tr('删除选中内容') : tr('删除'), key: 'Del', run: () => ed.deleteSelection() });
      }
    }
    if (!hit && !ed.hasSelection()) {
      items.push({ label: tr('粘贴'), key: 'Ctrl+V', run: () => { ed.mouseDoc = p; app.paste(); } });
      items.push({ label: tr('全选'), key: 'Ctrl+A', run: () => ed.selectAll(true) });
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
  // Keep long forms mounted during a discard question. Escape returns
  // to the exact tab, fields and scroll position the user was editing.
  cancelModal(owner=this.modal) {
    if(!owner||this.modal!==owner||(owner.busy&&!owner.cancelWhileBusy))return;
    if(owner.continueDraft){owner.continueDraft();return;}
    const discard=()=>{if(this.modal===owner){this.closeModal();owner.resolve(owner.cancelValue);}};
    if(!owner.draftChanged?.()){discard();return;}
    const dlg=owner.dlg,body=dlg.querySelector(':scope>.dbody'),foot=dlg.querySelector(':scope>.dfoot');
    const prior=document.activeElement;
    const stay=h('button',{type:'button',class:'btn small',onclick:()=>owner.continueDraft?.()},tr('继续编辑'));
    const drop=h('button',{type:'button',class:'btn small',onclick:discard},tr('放弃修改并关闭'));
    const ask=h('div',{class:'draft-question'},h('span',{role:'alert'},tr('还有未应用的修改。')),stay,drop);
    owner.continueDraft=()=>{
      if(this.modal!==owner)return;
      ask.remove();body.inert=foot.inert=false;delete owner.continueDraft;
      const target=prior?.isConnected&&dlg.contains(prior)?prior:dlg;
      target.focus({preventScroll:true});
    };
    body.inert=foot.inert=true;foot.before(ask);stay.focus({preventScroll:true});
  }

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
      // A quiet close button may still be the safe initial focus and Enter
      // action. A visual accent alone must never authorize a destructive action.
      const el = h('button', { class: 'btn' + ((b.emphasis ?? b.primary ?? (buttons.length===1&&b.defaultAction)) ? ' primary' : ''), type: 'button' }, b.label);
      if (b.title) el.title = b.title;
      el.addEventListener('click', async () => {
        const owner = this.modal;
        if (owner?.back !== back || (owner.busy && !(opts.cancelWhileBusy && b.cancel))) return;
        if(opts.draftChanged&&b.cancel){this.cancelModal(owner);return;}
        owner.busy = true;
        try { if (b.run) { const keep = await b.run(); if (keep === false) return; } }
        catch (e) {
          this.toast(tr('操作失败：') + (e.message || e), 'err', null, 0, { dismiss: tr('关闭'), modal: owner });
          return;
        } finally { owner.busy = false; }
        // run() may have taken a while: close this dialog only, not one opened meanwhile
        if (this.modal?.back === back) this.closeModal();
        resolveFn(b.value);
      });
      foot.append(el);
      if (b.defaultAction ?? b.primary) dlg._primary = el;
      if (b.initialFocus) dlg._initial = el;
    }
    // A polite success slot stays outside layout, including when the
    // action row wraps. Alerts and interactive notices retain their own area.
    foot.prepend(h('div',{class:'modal-status',role:'status','aria-atomic':'true'}));
    dlg.append(foot);
    back.append(dlg);
    back.addEventListener('pointerdown',e=>{
      if(e.target===back&&this.modal?.back===back&&!this.modal.busy&&opts.dismiss!==false)this.cancelModal();
    });
    document.body.append(back);
    document.body.classList.add('has-modal');
    // The drawing and its notices wait behind the dialog. Inert blocks pointer,
    // Tab and programmatic focus, not just the notices' visible pixels.
    const blocked = ['app', 'popups', 'toasts'].map((id) => document.getElementById(id)).filter(Boolean).map((el) => ({ el, inert: el.inert, aria: el.getAttribute('aria-hidden') }));
    for (const { el } of blocked) { el.inert = true; el.setAttribute('aria-hidden', 'true'); }
    // Settings panels, disclosure widgets and disabled controls can precede
    // the first usable field, including when content arrives asynchronously.
    const focusTarget=()=>{
      const visible=x=>x && !x.matches(':disabled') && !x.closest('[inert]') && x.offsetParent!==null;
      return dlg.querySelector('.draft-question button') || (visible(dlg._initial)&&dlg._initial) ||
        [...dlg.querySelectorAll('input,textarea,select')].find(visible) ||
        (visible(dlg._primary) && dlg._primary) || [...foot.querySelectorAll('button')].find(visible) || dlg;
    };
    const focusInside = (e) => {
      if (this.modal?.back !== back || dlg.contains(e.target)) return;
      e.stopPropagation();
      focusTarget().focus({ preventScroll: true });
    };
    this.modal = { back, dlg, resolve: resolveFn, cancelValue: opts.cancelValue, opener, blocked, focusInside,
      cancelWhileBusy: opts.cancelWhileBusy, onClose: opts.onClose, draftChanged:opts.draftChanged };
    document.addEventListener('focusin', focusInside, true);
    this.pauseToasts(true);
    setTimeout(() => { if (this.modal?.back === back && !dlg.contains(document.activeElement)) focusTarget().focus({preventScroll:true}); }, 0);
    return done;
  }

  closeModal() {
    if (!this.modal) return;
    const { back, opener, blocked, focusInside, onClose } = this.modal;
    const had = back.contains(document.activeElement);
    for(const notice of back.querySelectorAll('.toast'))notice._retire?.();
    back.remove();
    this.modal = null;
    onClose?.();
    if (this.app.embed?.waitingDialog && !this.app.embed.closing) this.app.embedSyncSoon(0);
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
        this.cancelModal();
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
          (dlg._initial || dlg._primary || dlg).focus({ preventScroll: true });
          return true;
        }
        if(this.modal.continueDraft&&!act.closest('.draft-question')){e.preventDefault();return true;}
        // Native selects (touch, forced colours and older hosts) and
        // enhanced listboxes own Enter. A selection is not a confirmation.
        const own = act && dlg.contains(act) && act.matches('button, [href], summary, select[data-format-picker], .format-list[role="listbox"]');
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
    if(this.popup?.kind==='menu'&&e.key==='Tab'){
      // Restore the trigger before the browser advances to its next or
      // previous neighbour. Submenus live in a separate popup container.
      this.closePopup();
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
    if(this.popup?.kind==='zoom-box'){
      if(e.key==='Tab'||(e.key==='3'&&(e.ctrlKey||e.metaKey)&&!e.repeat))this.closePopup();
      if(e.key!=='Tab')e.preventDefault();
      return true;
    }
    if (this.popup?.kind==='zoom') return true;
    return false;
  }

  confirmUnprotectedClose(name) {
    const body=h('p',{},tr('“{0}”的最新修改未能备份。继续关闭可能丢失这些修改。',name));
    return this.openModal(tr('未能完成备份'),body,[
      {label:tr('仍然关闭'),value:true},
      {label:tr('继续编辑'),value:false,primary:true},
    ],{cancelValue:false});
  }

  askSave(name) {
    const body = h('div', {}, h('p', {}, tr('“{0}”有尚未保存的更改。', name)), h('p', { class: 'hint' }, recoveryHint()));
    return this.openModal(tr('保存更改？'), body, [
      { label: tr('取消'), value: 'cancel' },
      { label: tr('不保存'), value: 'discard' },
      { label: tr('保存'), value: 'save', primary: true },
    ], { cancelValue: 'cancel' });
  }

  // 文件 → 历史与恢复 → 恢复未保存的绘图: copies of drawings that were not saved, newest first
  async showRecovery() {
    const app = this.app;
    let items = await app.recoveryList();
    const listEl = h('div', { class: 'rv-list', role: 'list', 'aria-label': tr('未保存绘图的备份') });
    const body = h('div', { class: 'recov' },
      h('p', { class: 'hint' }, tr('未保存的绘图会自动备份。保留 30 天，最多 20 份。')),
      h('details', { class: 'more' }, h('summary', {}, tr('备份规则')), h('p', { class: 'hint' }, this.desktop ? tr('编辑后自动备份，持续编辑时约每 10 分钟保留一份新副本。保存文档后会清除对应备份。若程序意外退出，最后几次修改可能尚未写入。') : tr('持续编辑时约每 10 分钟保留一份新副本。浏览器无法确认下载完成，发起下载后会保留最近的编辑副本。关闭绘图后可在此删除。'))),
      listEl);
    // the drawing being edited here or in another window keeps its copy
    const openHere = (m) => app.tabs.items.some((t) => t.recSession === m.session);
    const inUse = (m) => app.recoveryInUse(m);
    const stateText = (m) => m.damaged ? tr('备份已损坏，无法打开') : m.state === 'download' ? tr('已发起下载') : (openHere(m) ? tr('正在编辑 · 自动更新') : app.recoveryLive(m) ? tr('其他窗口可能正在编辑') : m.state === 'discarded' ? tr('关闭时未保存') : m.state === 'restored' ? tr('已恢复') : m.unindexed ? tr('备份索引缺失，请核对内容') : tr('程序异常退出'));
    const counts = (m) => [m.atoms ? tr('{0} 个原子', m.atoms) : '', m.texts ? tr('{0} 段文字', m.texts) : '', m.arrows ? tr('{0} 个箭头', m.arrows) : ''].filter(Boolean).join(commaSep()) || tr('空白');
    const imgs = new Map();
    const render = () => {
      listEl.replaceChildren();
      imgs.clear();
      if (!items.length) { listEl.append(h('p', { class: 'rv-empty' }, tr('没有未保存绘图的备份'))); return; }
      for (const m of items) {
        const img = h('img', { alt: '', draggable: 'false' });
        const thumb = h('div', { class: 'rv-thumb' }, img);
        imgs.set(m.id, { img, thumb });
        const restore = h('button', { class: 'btn small primary', type: 'button' }, tr('恢复'));
        restore.disabled=!!m.damaged;
        restore.addEventListener('click', async () => { this.closeModal(); await app.restoreRecovery(m); });
        let del = null;
        if (!inUse(m)) {
          del = h('button', { class: 'btn small', type: 'button', title: tr('删除备份') }, tr('删除'));
          del.addEventListener('click', async () => {
            del.disabled = true;
            await removeCopies([m]);
          });
        }
        listEl.append(h('div', { class: 'rv-row', role: 'listitem' }, thumb,
          h('div', { class: 'rv-info' },
            h('div', { class: 'rv-name' }, m.name || tr('未命名')),
            h('div', { class: 'rv-meta' }, `${recoveryTime(m.t)}${commaSep()}${counts(m)}`),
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
        if(m.damaged){el.thumb.replaceChildren(h('span',{},tr('备份已损坏')));continue;}
        const key = m.id + '@' + m.t;
        let src = thumbCache.get(key);
        if (src == null) {
          try {
            const text = await app.recoveryPreview(m);
            if (run !== drawing || !listEl.isConnected) return;
            if (text == null) {
              el.thumb.replaceChildren(h('span', {}, tr('备份已更改，请重新选择。')));
              continue;
            }
            const d = Doc.fromJSON(parseDrawingText(text));
            if (d.atoms.size > 6000) src = '';
            else {
              const sc = buildScene(d, { mono: true });
              src = sc.bbox ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgDocument(sc.items, sc.bbox, { margin: 4 })) : '';
            }
          } catch { src = 'broken'; }
          thumbCache.set(key, src);
        }
        if (src === 'broken') el.thumb.replaceChildren(h('span', {}, tr('备份已损坏')));
        else if (!src) el.thumb.replaceChildren(h('span', {}, m.atoms > 6000 ? tr('结构较多') : tr('无预览')));
        else el.img.src = src;
        await new Promise((r) => setTimeout(r, 0));
      }
    };
    let confirmAll = null, refreshing = 0;
    const removeCopies = async (rows) => {
      // Compare the exact snapshots on display. Don't automatically retry
      // against a revision written by another window.
      const seq = ++refreshing, skipped = new Set();
      for (const m of rows) if (await app.deleteRecovery(m) === false) skipped.add(m.id);
      const latest = await app.recoveryList();
      if (seq !== refreshing || !listEl.isConnected) return;
      confirmAll = null;
      const button = this.modal?.dlg.querySelector('.dfoot .btn');
      if (button) button.textContent = tr('删除其余备份');
      items = latest;
      thumbCache.clear();
      render();
      drawThumbs();
      const remaining = items.filter(m => skipped.has(m.id)).length;
      if (remaining) this.toast(tr('列表已刷新，{0} 份备份未删除', remaining), 'info', null, 4000, { modal: this.modal });
    };
    render();
    this.openModal(tr('恢复未保存的绘图'), body, [
      { label: tr('删除其余备份'), run: async () => {
        // Only act on the snapshots in the confirmed set. A heartbeat
        // expiring between clicks must not add a drawing to that set.
        const gone = confirmAll || items.filter((m) => !inUse(m));
        const b = this.modal?.dlg.querySelector('.dfoot .btn');
        if (!gone.length) { this.toast(this.desktop ? tr('只剩正在编辑的绘图的备份，保存后自动删除') : tr('请先关闭对应绘图，再删除备份。'), 'info', null, 3200, { modal: this.modal }); return false; }
        if (!confirmAll) { confirmAll = gone; if (b) b.textContent = tr('确认删除这 {0} 份？', gone.length); return false; }
        await removeCopies(gone);
        return false;
      } },
      { label: tr('关闭'), defaultAction:true },
    ], { wide: true });
    drawThumbs();
  }

  showPreferences() {
    if (this.editLocked || this.modal || this.ed.drag) return;
    const app = this.app, settings = app.settings;
    this.ed.finishEditing(true);
    if (app.history.pending) return;
    const dark = h('input', { type: 'checkbox', checked: settings.darkMode === true });
    const paper = h('input', { type: 'checkbox', checked: settings.whiteCanvas === true, disabled: !dark.checked });
    const update = () => {
      settings.darkMode = dark.checked;
      settings.whiteCanvas = paper.checked;
      paper.disabled = !dark.checked;
      applyAppearance(app, true);
    };
    dark.addEventListener('change', update);
    paper.addEventListener('change', update);
    const route = (id, label, run, value = '') => h('button', {
      class: 'pref-route', type: 'button', 'data-pref': id, 'aria-haspopup': 'dialog',
      onclick: () => {
        if (this.modal !== owner || owner.busy) return;
        this.closeModal();
        owner.resolve();
        run();
      }
    }, h('span', {}, label.replace(/\s*(?:…|\.{3})$/u,'')), value && h('span', { class: 'pref-value', lang: language() }, value),
    h('span', { class: 'pref-arrow', html: icon('chevron'), 'aria-hidden': 'true' }));
    const body = h('div', { class: 'preferences' },
      h('div', { class: 'pref-appearance' },
        h('label', { class: 'check' }, dark, tr('深色模式')),
        h('label', { class: 'check' }, paper, tr('保留白色画布')),
        h('p', { class: 'hint' }, tr('外观仅影响屏幕显示，复制、打印和导出时保留原色。'))),
      route('language', tr('界面语言'), () => chooseLanguage(this, h, backend.setDialogLanguage), languages[language()]),
      route('hotkeys', tr('自定义原子快捷键…'), () => showHotkeys(this, h)),
      route('abbreviations', tr('我的缩写…'), () => showNicknames(this, h)),
      this.desktop && !app.embedLive() && [
        route('files', tr('文件默认打开方式…'), () => this.showFileAssociations()),
        route('office', tr('Word / PPT 双击编辑…'), () => this.showOleSettings())
      ]);
    const done = this.openModal(tr('首选项'), body, [{ label: tr('关闭'), defaultAction:true }]);
    const owner = this.modal;
    return done;
  }

  showImportSmiles() {
    const target=replaceControl(this,h);
    const ta = h('textarea', { placeholder: tr('每行一个 SMILES 或标准 InChI'), spellcheck: 'false' });
    const err = h('div', { class: 'err', role: 'alert' });
    ta.dataset.enter = 'submit';
    const body = h('div', {}, ta,target.label,
      h('details', { class: 'more' }, h('summary', {}, tr('输入说明')), h('p', { class: 'hint' }, tr('每行输入一条 SMILES（可含反应）或标准 InChI。同一批次请使用同一种格式。Shift+Enter 换行，Enter 导入。')),
        h('p', { class: 'hint' }, tr('InChI 还原的是规范化结构，画法和质子位置可能与原图不同。')),
        h('p', { class: 'hint' }, 'CCO', h('br'), 'InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3'),
        h('p', { class: 'hint' }, tr('多步反应写成 A>试剂>B>试剂>C，或逐行输入前后相接的反应，导入后自动排成路线。'))), err);
    this.openModal(tr('从 SMILES 或 InChI 导入'), body, [
      { label: tr('取消') },
      { label: tr('导入'), primary: true, run: async () => {
        let txt = ta.value;
        if (!txt.trim()) { err.textContent = tr('请输入 SMILES 或 InChI'); return false; }
        const app = this.app;
        app.editor.finishEditing(true);
        if (hasInchi(txt)) {
          const owner = this.modal, state = app.documentState();
          ta.readOnly = true;
          err.textContent = '';
          try { txt = await prepareInchi(txt); }
          catch (e) { err.textContent = e.message || String(e); return false; }
          finally { ta.readOnly = false; }
          if (this.modal !== owner || this.editLocked || !app.documentCurrent(state)) {
            err.textContent = tr('文档已更改，导入已取消');
            return false;
          }
        } else txt = txt.trim();
        app.history.begin();
        try {
          const center = app.editor.viewCenterDoc();
          const n = app.insertChemText(app.doc, txt, center,{replace:target.read?.()});
          if (!n) throw new Error(tr('没有识别到结构'));
        } catch (e) { app.history.cancel(); err.textContent = e.message || String(e); return false; }
        if(!app.history.commit())return false;
        app.editor.requestRender();
        return true;
      } },
    ]);
  }

  showNameLookup() {
    const target=replaceControl(this,h);
    const controller = new AbortController(), reader = new NameReader();
    const inp = h('input', { type: 'text', placeholder: tr('中文名、英文名或 CAS 号'), 'aria-label': tr('中文名、英文名或 CAS 号'), autocomplete:'off', maxlength:'512', spellcheck: 'false' });
    // a name written in the drawing and selected there
    const texts = [...this.ed.sel.texts].map((id) => this.doc.texts.get(id)).filter(Boolean);
    if (texts.length === 1 && !this.ed.sel.atoms.size && /^[\x20-\x7e\n\u00a0-\u024f\u0370-\u03ff\u2010-\u2033\u2070-\u209f\p{Script=Han}、，（）［］]{1,512}$/u.test(texts[0].text)) inp.value = texts[0].text.replace(/([-,([{])\s*\n\s*/g, '$1').replace(/\s*\n\s*/g, ' ').trim();
    const online = h('input', { type: 'checkbox', checked: this.app.settings.namesOnline === true });
    online.addEventListener('change', () => { this.app.settings.namesOnline = online.checked; this.app.saveSettings(); });
    const err = h('div', { class: 'err' });
    const preview = namePreview(h,inp,reader,err);
    const body = h('div', {class:'name-lookup'}, inp, preview.area,target.label,
      h('label', { class: 'check' }, online, tr('允许向 PubChem 查询未识别的英文名和 CAS 号')), err);
    this.openModal(tr('按名称查找结构'), body, [
      { label: tr('取消'), cancel: true },
      { label: tr('查找并插入'), primary: true, run: async () => {
        const name = inp.value.trim();
        if (!name) { err.textContent = tr('请输入名称'); return false; }
        preview.stop();
        inp.readOnly=true;
        online.disabled=true;
        err.textContent = tr('正在解析…');
        // the answer belongs to this dialog and this document: if the dialog
        // was closed, another lookup started, or another document opened
        // meanwhile, it is dropped
        const m = this.modal, doc0 = this.app.doc, epoch = this.app.docEpoch;
        const seq = (this._nameSeq = (this._nameSeq || 0) + 1);
        const current = () => this.modal === m && this.app.doc === doc0 && this.app.docEpoch === epoch && this._nameSeq === seq;
        try {
          const r = await this.app.lookupName(name, { signal: controller.signal, reader:preview, online: online.checked, onAsk: () => { if (current()) err.textContent = tr('正在查询 PubChem…'); } });
          if (!current()) return false;
          if (this.editLocked) { err.textContent = tr('窗口正在关闭，没有插入。'); return false; }
          const app = this.app;
          app.editor.finishEditing(true);
          if(r.polymer){
            const replace=target.read?.(),drawing=buildPolymer(r.polymer,app.doc.style);
            app.history.run(()=>insertPolymer(app,drawing,replace));
            app.editor.requestRender();return true;
          }
          app.history.begin();
          // the looked-up name and PubChem ids become the molecule record (SDF name / fields)
          const props = [];
          if(r.formulaField)props.push(r.formulaField);
          if(r.axis)props.push(stereoPair(r.axis));
          if(r.eta5)props.push(['OPENDRAW_MULTICENTRE','eta5']);
          if(r.geometry&&coordOptions.includes(r.geometry))props.push([COORD_GEOMETRY_FIELD,r.geometry]);
          if (r.cid) props.push(['PUBCHEM_COMPOUND_CID', String(r.cid)]);
          if (r.iupac) props.push(['PUBCHEM_IUPAC_NAME', r.iupac]);
          const beforeChecks = app.doc.checks.size;
          try { app.insertChemText(app.doc, r.smiles, app.editor.viewCenterDoc(), { name, props, identity: true, eta5:r.eta5,replace:target.read?.() }); }
          catch (e) { app.history.cancel(); throw e; }
          if(!app.history.commit())return false;
          app.editor.requestRender();
          if (app.doc.checks.size === beforeChecks) this.toast(tr('已插入 {0}{1}', name, r.cid ? paren(`PubChem CID ${r.cid}`) : ''), 'ok');
          return true;
        } catch (e) {
          if (current()) err.textContent = e.message || String(e);
          return false;
        } finally {
          inp.readOnly=false;
          online.disabled=false;
        }
      } },
    ], { cancelWhileBusy:true, onClose:() => { preview.stop(); controller.abort(); reader.stop(); } });
  }

  // Records about to be merged differ in name or field values (or would end up
  // over the field limit): let the user decide what to keep. Resolves to the
  // choice for mergeRecordData, {} when there is nothing to decide, or null
  // when cancelled.
  askRemoveRecords(records,structures) {
    const body=h('p',{},tr('将移除 {0} 条记录及其名称和字段，涉及 {1} 个结构。保留图中的结构，可撤销。',records,structures));
    return this.openModal(tr('移除记录'),body,[
      {label:tr('取消'),value:false,cancel:true,initialFocus:true,defaultAction:true},
      {label:tr('移除记录'),value:true},
    ]);
  }

  askRecordMerge(recs, atomCounts) {
    const { names, fields } = recordConflicts(recs);
    const nameConflict = names.length > 1;
    if (!nameConflict && !fields.length && mergeRecordData(recs).props.length <= MAX_FIELDS) return Promise.resolve({});
    this._mergeSeq = (this._mergeSeq || 0) + 1;
    const uid = `mg${this._mergeSeq}`;
    // unnamed records are told apart by size
    const recLabel = (i) => (recs[i].name ? quoted(recs[i].name) : tr('未命名记录 {0}（{1} 个原子）', i + 1, atomCounts[i]));
    const short = (val) => {
      const t = String(val).replace(/\n/g, ' ↵ ');
      return t === '' ? tr('（空）') : t.length > 60 ? t.slice(0, 59) + '…' : t;
    };
    const body = h('div', { class: 'mergedlg' });
    body.append(h('p', {}, tr('合并{0}：相同的字段保留一份，不同的在下面选择。', recs.map((r, i) => recLabel(i)).join(listSep()))));
    // name
    let nameRadios = [], custom = null;
    if (nameConflict) {
      const sec = h('fieldset', { class: 'mg-sec' }, h('legend', {}, tr('记录名称')));
      names.forEach((n, i) => {
        const r = h('input', { type: 'radio', name: uid + 'n', value: String(i), checked: i === 0 || null });
        nameRadios.push(r);
        sec.append(h('label', { class: 'mg-opt' }, r, h('span', {}, n)));
      });
      const r = h('input', { type: 'radio', name: uid + 'n', value: 'custom' });
      nameRadios.push(r);
      custom = h('input', { type: 'text', value: recordName(names.join(' + ')), maxlength: MAX_RECORD_NAME, 'aria-label': tr('自定义记录名称') });
      custom.addEventListener('focus', () => { r.checked = true; upd(); });
      sec.append(h('label', { class: 'mg-opt mg-custom' }, r, h('span', {}, tr('自定义')), custom));
      body.append(sec);
    }
    // fields whose values differ
    const rows = [];
    if (fields.length) {
      const sec = h('fieldset', { class: 'mg-sec' }, h('legend', {}, tr('值不同的字段（{0} 个）', fields.length)));
      if (fields.length > 1) {
        const allKeep = h('button', { class: 'btn small', type: 'button' }, tr('全部都保留'));
        const allFirst = h('button', { class: 'btn small', type: 'button' }, tr('全部只保留第一个值'));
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
            keyEl = h('input', { type: 'text', value: def, maxlength: 100, 'aria-label': tr('{0} 的字段名', short(x.value)) });
            keyEl.addEventListener('focus', () => { keep.checked = true; upd(); });
            keyEl.addEventListener('input', () => upd());
            keyInputs.push(keyEl);
          }
          grid.append(keyEl, h('span', { class: 'mg-val', title: x.value }, short(x.value)), h('span', { class: 'mg-src' }, tr('来自 {0}', recLabel(x.rec))));
        });
        box.append(h('label', { class: 'mg-opt' }, keep, h('span', {}, tr('都保留，另起字段名注明来源'))), grid);
        f.values.forEach((x, i) => {
          const r = h('input', { type: 'radio', name: `${uid}f${fi}`, value: String(i) });
          radios.push(r);
          box.append(h('label', { class: 'mg-opt' }, r, h('span', {}, tr('只保留 {0}', short(x.value))), h('span', { class: 'mg-src' }, tr('来自 {0}', recLabel(x.rec)))));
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
        if (keyInputs.some((k) => !fieldKey(k.value))) { problem = tr('请为字段 {0} 的其他值填写字段名', f.key); break; }
      }
      if (!problem) {
        const seen = new Set();
        for (const [k] of data.props) { if (seen.has(k)) { problem = tr('字段名 {0} 重复了，请换一个', k); break; } seen.add(k); }
      }
      return { choice, data, problem };
    };
    let result = null;
    const upd = () => {
      const { data, problem } = collect();
      const n = data.props.length;
      count.textContent = n > MAX_FIELDS
        ? tr('合并后 {0} 个字段，超出上限 {1}：最后 {2} 个不会保留', n, MAX_FIELDS, n - MAX_FIELDS)
        : tr('合并后：{0}{1} 个字段', data.name ? quoted(data.name) + commaSep() : '', n);
      count.classList.toggle('over', n > MAX_FIELDS);
      err.textContent = problem;
      const pb = this.modal?.dlg?._primary;
      if (pb) pb.textContent = n > MAX_FIELDS ? tr('仍然合并') : tr('合并');
    };
    const done = this.openModal(tr('合并记录'), body, [
      { label: tr('取消') },
      { label: tr('合并'), primary: true, run: () => {
        const { choice, problem } = collect();
        if (problem) { err.textContent = problem; return false; }
        result = choice;
        return true;
      } },
    ], { wide: true });
    upd();
    return done.then(() => result);
  }

  reviewRoute(){showRouteReview(this,h);}
  showReactionLayout() {
    if (this.doc.arrows.size && !this.modal && !this.editLocked) showReactionLayout(this,h);
  }

  showErrors() { return showErrors(this,h); }

  showPrint() {
    if (!this.modal && !this.editLocked) showPrint(this,h);
  }

  showExchangeReport(result,filename) { return exchangeReport(this,h,result,filename); }

  showExport() {
    const app = this.app;
    if (this.editLocked || this.modal || this.ed.drag) return;
    app.commitInput();
    if (app.history.pending || this.modal) return;
    const state = app.outputState();
    const doc = this.doc;
    const hasSel = this.ed.hasSelection();
    const fmtSel = h('select', {'aria-label':tr('格式')},
      h('option', { value: 'png' }, tr('PNG 图片（透明或白色背景）')),
      h('option', { value: 'tiff' }, tr('TIFF 图片（白色背景，LZW 压缩）')),
      h('option', { value: 'pdf' }, tr('PDF 矢量图（嵌入字体，投稿和打印）')),
      h('option', { value: 'emf' }, tr('EMF 矢量图（Word / PowerPoint 推荐）')),
      h('option', { value: 'svg' }, tr('SVG 矢量图（Illustrator / Inkscape）')),
      h('option', { value: 'cdxml' }, tr('CDXML（可在 ChemDraw 中打开）')),
      h('option', { value: 'cdx' }, tr('CDX（ChemDraw 二进制格式）')),
      h('option', { value: 'mol' }, tr('MOL 分子文件')),
      h('option', { value: 'rxn' }, tr('RXN 反应文件')),
      h('option', { value: 'rdf' }, tr('RDfile 多步反应集')),
      h('option', { value: 'sdf' }, tr('SDF（分子记录，可含名称和数据字段）')),
      h('option', { value: 'smi' }, tr('SMILES 文本（每行一个分子）')));
    groupFormats(fmtSel,[[tr('图片'),['png','tiff','pdf','emf','svg']],['ChemDraw',['cdxml','cdx']],
      [tr('分子与反应'),['mol','rxn','rdf','sdf','smi']]]);
    fmtSel.value = app.settings.lastExport || 'png';
    if(!fmtSel.value)fmtSel.value='png';
    const dpi = h('select', {}, ...[150, 300, 600, 1200].map((d) => h('option', { value: d }, `${d} dpi`)));
    dpi.value = String(app.settings.exportDpi || 600);
    const bg = h('select', {}, h('option', { value: 'transparent' }, tr('透明')), h('option', { value: 'white' }, tr('白色')));
    bg.value = app.settings.exportBg || 'transparent';
    const scope = h('select', {}, h('option', { value: 'sel' }, tr('仅选中内容')), h('option', { value: 'all' }, tr('整个画布')));
    scope.value = hasSel ? 'sel' : 'all';
    if (!hasSel) scope.disabled = true;
    const sdfBy = h('select', {},
      h('option', { value: 'record' }, tr('按分子记录（盐、混合物算一条）')),
      h('option', { value: 'fragment' }, tr('按连通结构（每个片段一条）')));
    sdfBy.value = app.settings.sdfBy || 'record';
    const molVersion = h('select', {}, h('option', { value: 'auto' }, tr('自动')), h('option', { value: 'V2000' }, 'V2000'), h('option', { value: 'V3000' }, 'V3000'));
    molVersion.value = 'auto';
    const svgFont=h('select',{id:'export-svg-font'},h('option',{value:''},tr('沿用图稿字体')),
      ...svgFonts.map(name=>h('option',{value:name},name)));
    const svgOutline=h('input',{type:'checkbox',id:'export-svg-outline'});
    const svgText=h('div',{class:'field x-svg-text',hidden:true},
      h('label',{for:svgFont.id},tr('SVG 文字')),
      h('div',{class:'x-svg-options'},svgFont,h('label',{class:'check'},svgOutline,tr('转为轮廓'))));
    const imageData=h('input',{type:'checkbox',class:'x-graph-toggle'});
    const atomOption=h('input',{type:'checkbox',id:'export-atom-data'});
    const atomLabel=h('span',{});
    const atomRow=h('label',{class:'check x-graph-row'},atomOption,atomLabel);
    const recordOption=h('input',{type:'checkbox',id:'export-records-include'});
    const recordLabel=h('span',{});
    const recordRow=h('label',{class:'check x-graph-row'},recordOption,recordLabel);
    const cx=h('input',{type:'checkbox',id:'export-cx'});
    const cxRow=h('label',{class:'check x-graph-row'},cx,tr('保留增强立体分组（CXSMILES）'));
    const graphRow=h('label',{class:'check x-graph-row'},imageData,tr('随图保存可编辑结构（不含图注和实验档案）'));
    const widths=doc.style.columns;
    const widthMode=h('select',{},
      h('option',{value:'natural'},tr('实际大小')),
      ...(widths?[h('option',{value:'single'},tr('单栏 {0} cm',trimNum(widths[0],2))),
        h('option',{value:'double'},tr('双栏 {0} cm',widths[1])),...(fullWidthCm(doc.style)?[h('option',{value:'full'},tr('通栏 {0} cm',fullWidthCm(doc.style)))]:[])]:[]),
      h('option',{value:'own'},tr('自定义宽度')));
    const target=h('input',{type:'text',inputmode:'decimal',autocomplete:'off',maxlength:10,
      value:widths?trimNum(widths[0],3):'8.5'});
    const field=(name,input,id)=>{
      input.id='export-'+id;
      return h('div',{class:'field'},h('label',{for:input.id},name),input);
    };
    const rowWidth=field(tr('导出宽度'),widthMode,'width-mode');
    const rowTarget=field(tr('宽度 (cm)'),target,'width');
    const rowMolVersion=field(tr('MOL 版本'),molVersion,'mol');
    const rowDpi=field(tr('图像分辨率'),dpi,'dpi');
    const rowBg=field(tr('背景'),bg,'background');
    const rowSdf=field(tr('记录划分'),sdfBy,'records');
    const prevImg = h('img', { alt: tr('导出范围预览'), draggable: 'false' });
    const prev = h('div', { class: 'xprev' }, prevImg);
    const actual=printSize(h,prev,prevImg);
    const size = h('div', { class: 'xsize', role: 'status' });
    const info = h('p', { class: 'hint' });
    const warn = h('div', { class: 'warnline', hidden: true });
    const flight=preflight(this,h,state,prevImg);
    const compare=exchangeCheck(this,h,state);
    let cxScope='';
    let geomKey = '', targetWidthCm, marks;
    let sc = null;
    let warnFix = null;
    const upd = () => {
      const submit = body.closest('.dialog')._primary;
      submit.disabled = false;
      const f = fmtSel.value;
      const only = exportScope(app, scope.value === 'sel');
      const mono = !doc.settings.atomColors;
      const dots = f === 'png' || f === 'tiff', chem = f === 'cdxml' || f === 'cdx';
      const pic = dots || chem || f === 'svg' || f === 'emf' || f === 'pdf';
      const scalable = pic && !chem;
      const attached=f==='mol'||f==='sdf'?doc.dataGroups.filter(g=>g.atoms.some(i=>only.atoms.has(i))):[];
      atomRow.hidden=!attached.length;
      if(!attached.length)atomOption.checked=false;
      else{
        atomLabel.textContent=tr('附带原子数据（{0} 组）',attached.length);
        atomRow.title=[...new Set(attached.map(g=>g.name))].slice(0,12).join(', ');
      }
      const shared=chem?shareableRecords(doc,[...only.atoms]):new Map();
      recordRow.hidden=!shared.size;
      if(!shared.size)recordOption.checked=false;
      else{
        const fields=[...new Set([...shared.values()].flatMap(r=>r.fields.map(([k])=>k)))];
        recordLabel.textContent=tr('附带记录名和字段（{0} 条完整记录）',shared.size);
        recordRow.title=fields.length?fields.slice(0,16).join(', '):tr('记录名');
      }
      cxRow.hidden=f!=='smi';
      const relative=[...only.atoms].some(i=>doc.atoms.get(i)?.mdlRelative);
      if(cxScope!==scope.value){cxScope=scope.value;cx.checked=relative;}
      compare.update(doc,only,f,{cx:cx.checked,atomData:atomOption.checked,records:recordOption.checked,molVersion:molVersion.value,sdfBy:sdfBy.value});
      rowWidth.hidden=!scalable;
      rowTarget.hidden=!scalable||widthMode.value!=='own';
      const raw=target.value.normalize('NFKC').trim().replace(',','.');
      const custom=/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?Number(raw):NaN;
      targetWidthCm=scalable?({single:widths?.[0],double:widths?.[1],full:fullWidthCm(doc.style),own:custom})[widthMode.value]:undefined;
      graphRow.hidden=!(f==='svg'||f==='png')||!doc.atoms.size;
      imageData.disabled=graphRow.hidden||!only.atoms.size;
      graphRow.title=imageData.disabled?tr('请选取完整结构后再随图保存。'):'';
      if(imageData.disabled)imageData.checked=false;
      rowDpi.style.display = dots ? '' : 'none';
      rowBg.style.display = f === 'png' || f === 'svg' ? '' : 'none';
      rowSdf.style.display = f === 'sdf' ? '' : 'none';
      rowMolVersion.style.display = ['sdf','mol','rxn','rdf'].includes(f) ? '' : 'none';
      rowMolVersion.firstChild.textContent=f==='rxn'||f==='rdf'?tr('RXN 版本'):tr('MOL 版本');
      // preview of what will be written (rebuilt only when the scope changes)
      const substitute=f==='svg'?svgFont.value:'';
      const key = scope.value + '|' + mono + '|' + substitute;
      if (key !== geomKey) {
        geomKey = key;
        sc = buildScene(svgWithFont(doc,substitute), { only, mono, stereoGroups:true });
        // Inspect the rendered marks, including scripts and local overrides.
        // Cache their unscaled sizes with the scene, not with the DPI setting.
        marks=inspectMarks(sc);
        const svg = sc.bbox ? svgDocument(svgSubstitution(sc.items,substitute), sc.bbox, { margin: 2 }) : '';
        prev.hidden = !svg;
        if (svg) prevImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        else prevImg.removeAttribute('src');
      }
      svgText.hidden=f!=='svg';
      svgFont.disabled=svgOutline.disabled=!sc?.items.some(it=>it.t==='text'&&it.s);
      prev.classList.toggle('white', (f === 'png' || f === 'svg') && bg.value === 'white');
      prev.classList.toggle('paper', !(f === 'png' || f === 'svg'));
      warn.hidden = true;
      warn.className = 'warnline';
      target.removeAttribute('aria-invalid');
      let g;
      try {
        g=exportGeometry(sc?.bbox,{dpi:+dpi.value,targetWidthCm});
      } catch(error) {
        submit.disabled=true;
        if(!rowTarget.hidden)target.setAttribute('aria-invalid','true');
        size.textContent=''; info.textContent='';flight.update(null);actual.update(null,scalable);
        warn.hidden=false;warn.replaceChildren(svgIcon('warn'),h('span',{},error.message));
        return;
      }
      actual.update(g&&scalable?g:null,scalable);
      flight.update(g&&scalable?{format:f,only,sc,g,marks}:null,scalable);
      const cm = g ? `${fmt(g.wCm, 2)} × ${fmt(g.hCm, 2)} cm` : '';
      const cols = doc.style.columns;
      const span=g&&figureWidthClass(doc.style,g.wCm);
      const fit=!span?'':span==='single'?tr('，单栏 {0} cm 内',trimNum(cols[0],2)):
        span==='double'?tr('，双栏 {0} cm 内',cols[1]):
        span==='full'?'  '+tr('通栏 {0} cm',fullWidthCm(doc.style)):tr('，超出图宽上限 {0} cm',maxWidthCm(doc.style));
      // Preserve space for localized format hints when the scope changes.
      info.style.visibility = !g && pic ? 'hidden' : '';
      if(['mol','sdf','smi','rxn','rdf'].includes(f)&&hasQuery(doc,only.atoms)){
        submit.disabled=true;size.textContent='';info.textContent=tr(cdxQueryReason);return;
      }
      if(f==='rdf'){
        size.textContent='';info.textContent='';
        try{
          const steps=rdSteps(doc,only);
          size.textContent=tr('{0} 条记录',steps.length);
          info.textContent=tr('每步单独保存反应角色和映射。共享中间体按步骤重复，省略图注和用量。');
        }catch(error){
          submit.disabled=true;warn.hidden=false;
          warn.replaceChildren(svgIcon('warn'),h('span',{},error.message));
        }
        return;
      }
      if (f==='rxn') {
        size.textContent='';info.textContent='';
        try{
          const {version,counts,mapped}=scopeRxn(doc,only,molVersion.value);
          size.textContent=[version,tr('反应物')+' '+counts[0],tr('试剂')+' '+counts[2],tr('产物')+' '+counts[1],
            mapped?tr('原始映射'):tr('无映射')].join(gap());
          info.textContent=tr('仅导出本步结构。文字、用量和排版不写入 RXN。请核对角色，需要调整时使用反应原子映射。');
        }catch(error){
          submit.disabled=true;warn.hidden=false;
          warn.replaceChildren(svgIcon('warn'),h('span',{},error.message));
        }
        return;
      }
      if (!g && pic) {
        submit.disabled = true;
        size.textContent = only.omitted?.length ? tr('请连同完整结构一起导出自动名称') : tr('没有可导出的内容');
      } else if (dots) {
        size.textContent = tr('{0} × {1} 像素，{2} dpi，{3} × {4} cm',g.pxW,g.pxH,Math.round(g.dpi),fmt(g.wCm,2),fmt(g.hCm,2))+fit;
        if (g.capped) {
          warn.hidden = false;
          warn.innerHTML = `${icon('warn')}<span>${escapeHtml(tr('图片单边最多 12000 像素，实际只有 {0} dpi。要更清晰请导出 PDF / EMF / SVG，或只导出一部分', Math.round(g.dpi)))}</span>`;
        }
      } else if (pic) size.textContent = cm+fit;
      else size.textContent = '';
      if (f === 'sdf' || f === 'smi' || f === 'mol') {
        const entries = sdfEntries(doc, only, f === 'sdf' ? sdfBy.value : 'record');
        const n = entries.length;
        const notes = [];
        if (f === 'sdf') {
          const preview = sdfPreview(doc, only, entries, molVersion.value,atomOption.checked);
          submit.disabled = !!preview.blocked;
          size.textContent = preview.size;
          info.textContent = preview.info;
        }
        else if (!n) {
          submit.disabled = true;
          size.textContent = tr('没有可导出的结构');
          info.textContent = '';
          return;
        }
        else if (f === 'smi') {
          size.textContent = tr('{0} 行', n);
          if(relative&&!cx.checked){
            submit.disabled=true;notes.push(tr('请选择 CXSMILES 以保留混合或相对构型。'));
          }
        }
        else {
          try {
            makeMol(doc, only, {version:molVersion.value,atomData:atomOption.checked});
            if (n > 1) notes.push(tr('MOL 将写成一条记录。要分开保存 {0} 个结构，请选 SDF。', n));
          } catch (error) {
            submit.disabled = true;
            size.textContent = tr('当前设置无法导出 MOL');
            notes.push(error.message);
          }
        }
        // structures joining atoms of several records: only the main record is written
        if(f!=='smi'&&relative&&molVersion.value==='V2000'&&!submit.disabled)
          notes.push(tr('V2000 使用全局手性标志。建议选 V3000 显式保存分组。'));
        const mixed = doc.mixedRecords([...only.atoms]);
        const acts = [];
        if (mixed.length) {
          const nm = (r) => quoted(doc.records.get(r).name || tr('未命名记录'));
          const others = [...new Set(mixed.flatMap((m) => m.others))];
          notes.push(mixed.length > 1
            ? tr('{0} 个结构关联多条记录：各自仅导出主记录，{1}{2}的字段将不导出。', mixed.length, others.slice(0, 3).map(nm).join(listSep()), others.length > 3 ? tr(' 等') : '')
            : tr('1 个结构关联多条记录：只写{0}，{1}的字段将不导出。', nm(mixed[0].main), others.map(nm).join(listSep())));
          warnFix = () => { this.closeModal(); app.resolveMixed(mixed[0].atoms); };
          acts.push([tr('先合并…'), warnFix]);
        } else warnFix = null;
        // stereo groups an import could not keep
        const sg = openStereoGroupChecks(doc, only);
        if (sg) notes.push(stereoGroupNote(sg));
        // bond styles the format has no code for
        const lost = f === 'smi' ? '' : styleLossText(molStyleLosses(doc, only));
        if (lost) {
          notes.push(tr('MOL / SDF 会将{0}写成普通单键。保留全部键型请使用 .chemdoc 或 CDXML。', lost));
          acts.push([tr('改为导出 CDXML'), () => { fmtSel.value = 'cdxml'; upd(); fmtSel.focus(); }], [tr('另存为 .chemdoc…'), () => { this.closeModal(); app.saveAs(); }]);
        }
        if (notes.length) {
          warn.hidden = false;
          warn.className = 'warnline' + (acts.length > 1 ? ' stack' : '');
          warn.replaceChildren(svgIcon(mixed.length || lost || sg ? 'warn' : 'info'), h('span', {}, notes.join(' ')));
          if (acts.length) {
            const row = acts.length > 1 ? h('span', { class: 'wl-acts' }) : warn;
            acts.forEach(([label, run], i) => {
              const b = h('button', { class: i ? 'linkbtn quiet' : 'linkbtn', type: 'button' }, label);
              b.addEventListener('click', run);
              row.append(b);
            });
            if (row !== warn) warn.append(row);
          }
        }
      }
      let cdxNote = '';
      if (chem) {
        const sg = openStereoGroupChecks(doc, only);
        if (sg) { warn.hidden = false; warn.className = 'warnline'; warn.replaceChildren(svgIcon('warn'), h('span', {}, stereoGroupNote(sg))); }
        // unknown cis / trans in a conjugated macrocycle: plain here, crossed in ChemDraw
        let n = 0;
        for (const b of doc.bonds.values()) if (b.stereo === 'either' && b.order === 2 && (!only || only.bonds.has(b.id)) && eitherPlainReason(doc, b) === 'conj') n++;
        if (n) cdxNote = tr('；{0} 根顺反未定的共轭大环双键在 ChemDraw 中将显示为交叉双键', n);
      }
      if (f !== 'sdf') info.textContent = pic
        ? (chem ? tr('导出可编辑的结构和文字{0}', cdxNote) : targetWidthCm==null?tr('按原图尺寸导出，四周各留 2 pt。'):tr('宽度包含留白。文字和线条等比缩放，原图保持不变。'))
        : f === 'smi' ? tr('每行一个记录，名称写在 SMILES 后面')
          : tr('只写结构，第一行是名称');
      // Replace the generic format hint only for the records in scope.
      // A drawing can carry a solvent molecule without its crystal ratio.
      if (g && scalable && targetWidthCm!=null) {
        const measures=[tr('输出比例')+' '+trimNum(100*g.outputScale,2)+'%'];
        const points=v=>{
          const pt=f==='emf'?emfMetricPt(v,g.outputScale):v*g.outputScale;
          return pt<0.01 ? '< 0.01 pt' : trimNum(pt,2)+' pt';
        };
        const {smallestType,smallestEmfType,thinnestStroke}=marks;
        const minType=f==='emf'?smallestEmfType:smallestType;
        if(Number.isFinite(minType))measures.push(tr('最小字号（含上下标）')+' '+points(minType));
        if(Number.isFinite(thinnestStroke))measures.push(tr('最细线宽')+' '+points(thinnestStroke));
        info.prepend(h('span',{class:'xmeasures'},...measures.map(s=>h('span',{},s))));
      }
      if (!submit.disabled && (chem || ['mol','sdf','smi'].includes(f))) {
        if (chem||f==='smi') {
          const reason=touchesPtGeometry(doc,only.atoms)?geometryExportReason:
            declaredScopes(doc,only.atoms).length?declarationExportReason:null;
          if (reason) { submit.disabled=true;info.textContent=tr(reason);return; }
        }
        const tips=[];
        if(f==='cdx'&&([...only.atoms].some(id=>{const a=doc.atoms.get(id);return a?.rad||a?.cdElements;})||
           doc.repeatUnits.some(u=>!u.multiple&&u.connect!=='HT'&&u.atoms.some(id=>only.atoms.has(id)))))
          tips.push(tr('在 Indigo 中使用此结构时，建议导出 CDXML。'));
        if(doc.notebook.length||doc.regions.length||doc.measurements.size)
          tips.push(tr('实验档案、出图区域和计量数据只随原生文档保存。'));
        if((f==='cdxml'||f==='cdx')&&[...only.texts].some(id=>doc.texts.get(id)?.parts))
          tips.push(tr('保留可见条件文字，省略分栏和收率关联。'));
        if (f!=='sdf') {
          const records=new Set([...only.atoms].map(id=>doc.atoms.get(id)?.rec));
          if ([...records].some(id=>recordSolvate(doc.records.get(id)))) {
            tips.push(tr('要保留结晶溶剂声明，请按完整记录导出 SDF。'));
            if (f==='smi') submit.disabled=true;
          }
        }
        if ([...only.arrows].some(id=>doc.arrows.get(id)?.rxn?.some(side=>side.some(([,n])=>n))))
          tips.push(f==='cdx'||f==='cdxml'?
            tr('完整步骤只写入成对的原子映射。要保留原编号，请另存 .chemdoc、导出 RXN 或复制反应 SMILES。'):
            tr('要保留原子映射，请另存 .chemdoc、导出 RXN 或复制反应 SMILES。'));
        if (tips.length) info.textContent=[f==='sdf'||cdxNote?info.textContent:'',...tips].filter(Boolean).join(' ');
      }
    };
    // Embedding structures is opt-in for a specific format and scope.
    for(const field of [fmtSel,scope])field.addEventListener('change',()=>{imageData.checked=false;recordOption.checked=false;atomOption.checked=false;});
    for (const x of [fmtSel, scope, dpi, bg, sdfBy, molVersion, widthMode, cx,recordOption,atomOption,svgFont]) x.addEventListener('change', upd);
    target.addEventListener('input',upd);
    const geometry = h('div', { class: 'xgeometry' }, prev, size);
    const body = h('div', { class: 'xdlg' }, geometry,actual.controls, warn,
      field(tr('格式'),fmtSel,'format'), field(tr('范围'),scope,'scope'),
      rowDpi, rowBg, rowWidth, rowTarget, rowSdf, rowMolVersion, svgText, graphRow, cxRow, recordRow, atomRow, info, flight.container, compare.panel);
    const dismissFormats=formatPicker(fmtSel);
    this.openModal(tr('导出'), body, [
      { label: tr('取消') },
      { label: tr('导出…'), primary: true, run: () => {
        if (!app.documentCurrent(state) || app.outputState().selection!==state.selection) {
          this.toast(tr('图稿已更改，请重新打开导出窗口。'),'err',null,6000,{modal:this.modal});return false;
        }
        upd();
        if (body.closest('.dialog')._primary.disabled) return false;
        app.settings.lastExport = fmtSel.value;
        app.settings.exportDpi = +dpi.value;
        app.settings.exportBg = bg.value;
        app.settings.sdfBy = sdfBy.value;
        app.saveSettings();
        const options={selection:scope.value==='sel',dpi:+dpi.value,background:bg.value,
          svgFont:svgText.hidden||svgFont.disabled?'':svgFont.value,svgOutline:!svgText.hidden&&!svgOutline.disabled&&svgOutline.checked,
          sdfBy:sdfBy.value,molVersion:molVersion.value,cx:cx.checked,atomData:atomOption.checked,records:recordOption.checked,targetWidthCm,editableImage:!imageData.disabled&&imageData.checked};
        const format=fmtSel.value;
        setTimeout(() => {
          if (app.outputCurrent(state)) app.exportAs(format,options);
          else this.toast(tr('图稿已更改，请重新打开导出窗口。'),'info');
        },0);
        return true;
      } },
    ]).then(dismissFormats);
    upd();
  }

  // opts.toSel: opened for the selection (its style is the base): applied to
  // it first, to the document on request
  showStyleEditor(base = null, opts = {}) {
    const app = this.app;
    const src = makeStyle(base || app.doc.style);
    src.name = base?.name || app.doc.style.name || tr('自定义');
    const unit = { v: 'pt' };
    const fields = [
      ['bondLength', tr('键长'), true], ['lineWidth', tr('线宽'), true], ['boldWidth', tr('粗键 / 楔形宽'), true], ['marginWidth', tr('标签留白'), true],
      ['hashSpacing', tr('虚键间距'), true], ['bondSpacing', tr('双键间距 (%)'), false], ['labelSize', tr('原子标签字号 (pt)'), false], ['captionSize', tr('说明文字字号 (pt)'), false],
      ['headLength',tr('箭头尖端长度'),true],['headWidth',tr('箭头尖端宽度'),true],
    ];
    const inputs = {};
    const body = h('div', { class: 'style-parameters' });
    const unitSel = h('select', {}, h('option', { value: 'pt' }, tr('磅 (pt)')), h('option', { value: 'cm' }, tr('厘米 (cm)')));
    body.append(h('div', { class: 'field' }, h('label', {}, tr('长度单位')), unitSel));
    const conv = (val, isLen) => (isLen && unit.v === 'cm' ? +(val / PT_PER_CM).toFixed(4) : +(+val).toFixed(4));
    const updateRange=(k,inp,isLen)=>{
      const [lo,hi]=NUM_RANGE[k];
      inp.min=String(conv(lo,isLen));
      inp.max=String(conv(hi,isLen));
      syncNumber(inp);
    };
    for (const [k, lab, isLen] of fields) {
      const optional=k.startsWith('head');
      const inp = h('input', { type: 'number', step: 'any', min: 0,'aria-label':lab,'data-param':k });
      inp.value = optional&&src[k]==null?'':conv(src[k], isLen);
      updateRange(k,inp,isLen);
      inputs[k] = { inp, isLen, optional, pt: src[k], displayed: inp.value };
      body.append(h('div', { class: 'field' }, h('label', {}, lab), inp));
    }
    // Keep the unrounded value through any number of display-unit changes.
    const readField = (field, units) => {
      const {inp, isLen, displayed, pt} = field;
      if (inp.value === displayed) return pt;
      const entered=numberValue(inp);
      if(!isLen||units!=='cm')return entered;
      // The displayed limits are rounded to 4 decimal places in cm.
      // Round-trip just those two exact entries to their original pt values.
      const [lo,hi]=NUM_RANGE[inp.dataset.param];
      if(entered===Number(inp.min))return lo;
      if(entered===Number(inp.max))return hi;
      return entered*PT_PER_CM;
    };
    const tips=()=>{
      const ns=makeStyle({...src,lineWidth:readField(inputs.lineWidth,unit.v),bondLength:readField(inputs.bondLength,unit.v),
        headLength:null,headWidth:null});
      const m=drawingMetrics(ns);
      inputs.headLength.inp.placeholder=tr('自动')+'  '+conv(m.headLen,true);
      inputs.headWidth.inp.placeholder=tr('自动')+'  '+conv(m.headHalf*2,true);
    };
    body.addEventListener('input',tips);
    tips();
    unitSel.addEventListener('change', () => {
      const prev=unit.v;
      for(const field of Object.values(inputs)){
        if(!field.isLen||!field.inp.value)continue;
        const val=readField(field,prev),[lo,hi]=NUM_RANGE[field.inp.dataset.param];
        if(!Number.isFinite(val)||val<lo||val>hi){
          unitSel.value=prev;
          err.textContent=Number.isFinite(val)?field.inp.getAttribute('aria-label')+'  '+conv(lo,true)+'–'+conv(hi,true):tr('请输入有效数值');
          field.inp.focus();
          return;
        }
      }
      unit.v=unitSel.value;
      err.textContent='';
      for(const [k,field] of Object.entries(inputs)){
        if(!field.isLen)continue;
        field.pt=readField(field,prev);
        field.inp.value=Number.isFinite(field.pt)?conv(field.pt,true):'';
        field.displayed=field.inp.value;
        updateRange(k,field.inp,true);
      }
      tips();
    });
    const cols=[tr('单栏宽'),tr('双栏宽')].map((lab,i)=>{
      const val=src.columns?.[i],display=val==null?'':trimNum(val,3);
      const inp=h('input',{type:'number',step:'any',min:.1,max:200,'aria-label':lab,value:display,'data-column':i});
      body.append(h('div',{class:'field'},h('label',{},lab+' (cm)'),inp));
      return ()=>!inp.value&&!inp.validity.badInput?null:inp.value===display?val:numberValue(inp);
    });
    const faces=[...new Set(['Arial','Helvetica','Times New Roman','Calibri','Cambria','Liberation Sans','Microsoft YaHei',src.labelFont,src.captionFont])];
    const fontPicker=(label,name)=>{
      const inp=h('select',{'aria-label':label},faces.map(v=>h('option',{value:v},v)));
      inp.value=name;
      body.append(h('div',{class:'field'},h('label',{},label),inp));
      return inp;
    };
    const font=fontPicker(tr('原子字体'),src.labelFont),caption=fontPicker(tr('说明文字字体'),src.captionFont);
    const nameInp = h('input', { type: 'text', value: base?.custom ? base.name : tr('{0}（修改）', src.name) });
    body.append(h('div', { class: 'field' }, h('label', {}, tr('另存为名称')), nameInp));
    const err = h('div', { class: 'err' });
    body.append(h('p', { class: 'hint' }, tr('“应用到整个文档”更新当前图稿的样式；“保存为自定义样式”加入样式列表。')), err);
    const collect = () => {
      const s = makeStyle(src);
      for (const [k, field] of Object.entries(inputs)) {
        if(field.optional&&!field.inp.value&&!field.inp.validity.badInput){delete s[k];continue;}
        const val = readField(field, unit.v),[lo,hi]=NUM_RANGE[k];
        if (!Number.isFinite(val)||val<lo||val>hi) {
          err.textContent=field.inp.getAttribute('aria-label')+'  '+conv(lo,field.isLen)+'–'+conv(hi,field.isLen);
          field.inp.focus();return null;
        }
        s[k] = val;
      }
      const columnValues=cols.map(f=>f());
      s.columns=columnValues.every(v=>v==null)?null:columnValues;
      if(s.columns&&(!s.columns.every(v=>Number.isFinite(v)&&v>=.1&&v<=200)||s.columns[0]>s.columns[1])){
        err.textContent=tr('请核对单栏和双栏宽度（0.1–200 cm）。');return null;
      }
      s.labelFont = font.value; s.captionFont = caption.value;
      s.name = nameInp.value.trim() || tr('自定义样式');
      s.id = base?.custom ? base.id : 'custom';
      return s;
    };
    const btns = [{ label: tr('取消') }];
    if (base?.custom) btns.push({ label: tr('删除此样式'), run: () => { deleteCustomStyle(base.id); this.toast(tr('已删除自定义样式'), 'ok'); return true; } });
    btns.push({ label: tr('保存为自定义样式'), run: () => { const s = collect(); if (!s) return false; const saved = saveCustomStyle({ ...s, id: base?.custom ? base.id : undefined }); this.toast(tr('已保存“{0}”', saved.name), 'ok'); this.refresh(); return true; } });
    const toSel = !!opts.toSel && this.ed.hasSelection();
    btns.push({ label: tr('应用到整个文档'), primary: !toSel, run: () => { const s = collect(); if (!s) return false; app.applyStyleToDoc(s); return true; } });
    if (toSel) btns.push({ label: tr('仅应用到选中结构'), primary: true, run: () => { const s = collect(); if (!s) return false; app.applyStyleToSelection(s); return true; } });
    this.openModal(tr('样式参数'), body, btns);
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
        const ink = elementColor(sym);
        const b = h('button', { type: 'button', title: sym, style: { color: elementToolInk(ink) } }, sym);
        b.style.setProperty('--dark-element', elementToolInk(ink,true));
        b.addEventListener('click', () => { this.closeModal(); this.useTool(this.elementItem(sym)); this.toast(tr('元素 {0}：单击原子替换，单击空白处放置', sym), 'info'); });
        grid.append(b);
      }
    }
    this.openModal(tr('元素周期表'), grid, [{ label: tr('关闭') }], { wide: true });
  }

  showShortcuts() {
    const rows = [
      [tr('绘图'), ''],
      [tr('单击空白 / 原子'), tr('放置键，或从原子延伸一根键（自动选择锯齿方向）')],
      [tr('拖动'), tr('画任意方向的键（15° 吸附；Alt 自由角度，Shift 自由长度）')],
      [tr('碳链'),tr('Shift 翻转锯齿，Alt 自由角度。按住 Ctrl 起笔可连续转弯，沿原路退回可缩短。')],
      ['Z + 1–200',tr('按住鼠标输入新增碳数，按 Backspace 修正。')],
      [[tr('环'),tr('模板')].join(' / '),tr('从键上拖动选择稠合侧，从原子拖动调整方向。')],
      ['Alt',tr('按住 Alt 单击原子，用单键外接环或模板。')],
      [tr('单击已有键'), tr('单键 → 双键 → 三键；双键工具点双键切换偏置位置')],
      [tr('多选原子 + 字母'), tr('按住 Shift 逐个选原子，用 N、O 或 Shift+O 等快捷键一起改标签')],
      [tr('悬停原子 + 字母'), atomShortcutHelp(tr('C N O S P F H I K D 换元素；L / Shift+C = Cl，Q = O，W = N，Shift+N = Na，R = R，X = X，B = Br，M = Me，E = Et；Shift+P = Ph，Shift+A = Ac，Shift+E = CO₂Me，Shift+O = OMe，Shift+F = CF₃，Shift+B = B，Shift+S = Si'))],
      [tr('悬停原子 + 数字'), tr('1 接单键（锯齿），0 接单键（成环方向），2 羰基 / 乙酰基，3 或 A 苯基，4 实楔，5 虚楔，6 环己基，7 环戊基，8 =CH₂，9 两个甲基或异丙基，Z 炔基')],
      [tr('悬停原子 + 符号'), tr('+ / − 电荷；. 自由基')],
      [tr('未成对电子'), [tr(RADICAL_TIP),tr('不同原子上各标一个点不能确定整个分子的自旋多重度。')].join(' ')],
      [tr('悬停原子 + Enter'), tr('编辑标签（如 OMe、CO2Et、NHBoc、R1、CH2OH）')],
      ['← ↑ → ↓', [tr('无选区时，指向原子或键，按方向键沿结构移动。按 Esc 退出。'),tr('按住 Shift 在原子之间或键之间跳转。')].join(' ')],
      ['Shift+Alt+← ↑ → ↓',tr('跳到邻近结构的原子，跳过隐藏或锁定的结构。')],
      [tr('悬停键 + 按键'), tr('1 / 2 / 3 键级；W 实楔、H 虚楔、Shift+H 平行虚键、D 虚线、B 粗键、Y 波浪；L / C / R 双键偏左 / 居中 / 偏右；A 稠合苯环，Z 环戊二烯，V 三元环，4–8 稠合相应大小的环')],
      [tr('工具切换'), ''],
      ['V / E', tr('选择')+' / '+tr('橡皮擦')],
      ['1 / 2 / 3', [tr('单键'),tr('双键'),tr('三键')].join(' / ')],
      ['W / H', tr('实楔键')+' / '+tr('虚楔键')],
      ['Z / B / 4–8', [tr('碳链'),tr('苯环'),tr('环')].join(' / ')],
      ['9 / 0', tr('椅式环己烷（左高 / 右高）')],
      ['T / A', tr('文字')+' / '+tr('箭头')],
      [tr('选择'), ''],
      [tr('框选 / 套索'), tr('选择工具格子右下角换方式（V 用上次的方式）；Shift 增选，Esc 取消套索')],
      ['Space',tr('框选或套索时按住空格可平移选框，Esc 取消')],
      [tr('拖动选中内容'), tr('从选中的原子、键，或选框里面、边上拖动，整体移动')],
      ['Ctrl+'+tr('拖动'),tr('拖出副本。Shift 限制方向，Ctrl+D 在空白处按相同间距复制。')],
      [tr('编辑'), ''],
      ['Ctrl+Z', tr('撤销')],
      ['Ctrl+Y / Ctrl+Shift+Z', tr('重做')],
      ['Ctrl+C', tr('复制为图片（EMF 矢量 + PNG），可直接粘贴到 Word / PPT')],
      ['Ctrl+J', tr('复制为可编辑对象')],
      ['Ctrl+V', tr('粘贴结构，自动识别 SMILES、InChI 和 MOL 文本')],
      ['Ctrl+,', tr('首选项')],
      ['Ctrl+Shift+L', tr('查找已打开的文件')],
      ['Ctrl+I', tr('从 SMILES 或 InChI 导入…')],
      ['Ctrl+E / Ctrl+P', tr('导出')+' / '+tr('打印')],
      ['Ctrl+Shift+N', tr('按名称查找结构')],
      ['Ctrl+D', tr('创建选区副本')],
      ['Ctrl+R',tr('精确旋转')],
      [tr('Shift + 双击'),tr('增选或移除整分子')],
      ['Tab / Shift+Tab',tr('选择下一个或上一个结构')],
      ['Alt+'+tr('拖动'),tr('从选区中心拖到旋转中心，Shift 暂停吸附')],
      ...(this.views?.keys?.F4?[]:[['F4',tr('重复旋转')]]),
      ['Ctrl+Shift+D', tr('结构透视')],
      [tr('智能辅助线'), tr('拖动时自动对齐，按住 Alt 暂停吸附')],
      ['Delete', tr('删除选中内容或鼠标下的对象')],
      [tr('方向键'), tr('微移选中内容（Shift 加大步长）')],
      ['Ctrl+Shift+K', tr('整理结构')],
      ['Ctrl+Shift+X', tr('整理反应式或多步路线：对齐、等距、按总宽换行')],
      ['Ctrl+'+tr('方向键'), tr('在选中结构旁加反应箭头并复制一份，接着改成产物')],
      ['Ctrl+Shift+H / V', tr('水平 / 垂直翻转')],
      ['Ctrl+G / Ctrl+Shift+G', tr('组合 / 取消组合；按住 Alt 单击只选组内一个')],
      [tr('拖动选框右下角'), tr('按比例缩放；Shift：字号和线宽不变')],
      [tr('视图'), ''],
      [tr('Ctrl+滚轮'), tr('以光标为中心缩放')],
      [tr('滚轮 / Shift+滚轮'), tr('上下 / 左右平移')],
      [tr('空格 + 拖动，或中键拖动'), tr('平移画布')],
      ['Ctrl+0 / Ctrl+1', tr('适合窗口 / 实际大小')],
      ['Ctrl+2', tr('缩放到选区')],
      ['Ctrl+3', tr('框选放大')],
      ['Ctrl+4', tr('上一视图')],
      ['Ctrl+H', tr('查找和替换文字')],
      ...this.alignItems(3).filter(it=>it!=='-').map(it=>[it.key,it.label]),
      ['Ctrl+Shift+P', tr('查找命令')],
      [tr('结构命名'), ''],
      [tr('Ctrl+K　命名工作台'), tr('对照中英文名称，按名称或分子式筛选。可逐项或批量插入名称，也可导出 TSV 表格。未选中结构时检查整个画布。')],
      [tr('结构 → 更多命名方式 → 生成中文名称 / 生成英文名称'), tr('将名称放在结构下方。修改结构后，请重新生成已过期的名称。')],
      [tr('离子与盐'), tr('单独选中带电组分可查看离子名称。命名盐时，请将配平的组分归为同一条记录。')],
      [tr('生化专用名'), tr('支持部分糖、肽、氨基酸、脂质、甾体、核苷和核苷酸。请标明构型和电荷。')],
      [tr('命名范围'), tr('支持常见有机物、部分无机物、材料分子和单核配合物。超出范围时显示原因。用于发表前，请核对结构、位次和立体构型。')],
      [tr('数据'), ''],
      [tr('配位构型'), [tr('从给体向金属画配位键。在完整记录的 OPENDRAW_COORD_GEOMETRY 字段中声明构型。'),tr(COORD_GEOMETRY_TIP)].join(' ')],
      [tr('分子信息与分组'), tr('归组让多个结构共用记录名和数据字段；拆分时各保留一份。清空名称和数据只清除这些记录信息，保留结构和画布上的系统命名文字')],
      [tr('记录名、数据字段'), tr('记录名写在 MOL / SDF 的第一行，字段写成 SDF 的 > <字段名> 数据项；清空字段名即删除该字段（可撤销）')],
      [tr('字段值'), tr('Enter 换行，Ctrl+Enter 完成')],
    ];
    const tbl = h('table', { class: 'keys' });
    for (const [a, b] of rows) {
      if (!b) { tbl.append(h('tr', {}, h('td', { colspan: 2, style: { color: 'var(--graphite)', fontWeight: 600, paddingTop: '10px' } }, a))); continue; }
      tbl.append(h('tr', {}, h('td', {}, shortcut(a)), h('td', {}, b)));
    }
    this.openModal(tr('快捷键与操作'), tbl, [{ label: tr('自定义原子快捷键…'), emphasis:true, run: () => { setTimeout(() => showHotkeys(this, h), 0); } }, { label: tr('关闭'), defaultAction:true }], { wide: true });
  }

  async showManual() {
    const host = h('div', { class: 'od-guide' }, tr('正在打开手册…'));
    this.openModal(tr('图文使用手册'), host, [{ label: tr('关闭') }], { wide: true });
    const owner = this.modal;
    owner.dlg.classList.add('manual-dialog');
    try {
      const [{ mountManual }, response] = await Promise.all([
        import('../guide/reader.js'), fetch(language()==='zh-CN'?'guide/manual.md':'guide/'+language()+'.md'),
      ]);
      if (!response.ok) throw new Error();
      const source = await response.text();
      if (this.modal !== owner) return;
      mountManual(host, source, name => 'guide/' + name,
        text => backend.copyText(text, {systemOnly:true}),tr);
    } catch {
      if (this.modal === owner) host.textContent = tr('无法加载手册。请打开程序目录中的 OpenDraw-Manual.html。');
    }
  }

  async showAbout() {
    const info = await backend.appInfo();
    if(this.modal)return;
    const body=aboutBody(h,info,this.doc.toJSON(),RDK.rdkitVersion());
    this.openModal(tr('关于'), body, [{ label: tr('第三方许可'), emphasis:true, run: () => { this.showLicenses(); return false; } }, { label: tr('关闭'), defaultAction:true }]);
  }

  async showLicenses() {
    let txt = '';
    try { txt = await (await fetch('licenses.txt')).text(); } catch { txt = tr('无法读取许可证文本。'); }
    const pre = h('pre', { class: 'license-text' }, txt);
    this.openModal(tr('第三方组件许可'), pre, [{ label: tr('关闭'), defaultAction:true }], { wide: true });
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
    const outside=panel&& (panel.right<=r.left+1||panel.left>=r.right-1);
    const belowPanel = width >= 430 && panel?.bottom <= r.top + r.height / 2 - 58
      && panel.left >= r.left + width / 2 + 60;
    const guideWidth = shown && !outside && panel?.width && !belowPanel ? Math.min(width - 24, 2 * (panel.left - r.left - width / 2 - 12)) : width - 24;
    const freeWidth = panel && !outside && shown ? Math.max(1, Math.min(width, panel.left - r.left)) : width;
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
  toast(msg, kind = 'info', action = null, ms = 3200, { detail = '', dismiss = '', modal = null, owner = null, revision = null, selection = null, channel = '' } = {}) {
    let box = document.getElementById('toasts');
    const inline = modal && this.modal === modal;
    const brief=kind==='ok' && !action && !detail && !dismiss && ms>0;
    if(inline&&brief){
      box=modal.dlg.querySelector('.modal-status');
    } else if (inline) {
      box = this.modal.dlg.querySelector('.modal-notices');
      if (!box) {
        box = h('div', { class: 'modal-notices', 'aria-live': 'assertive' });
        this.modal.dlg.querySelector('.dbody').append(box);
      }
    }
    for(const o of [...box.children]){
      if((brief&&o._brief)||(o._msg===msg&&o._kind===kind&&!o._interactive)||
         (channel&&o._channel===channel&&!o._interactive&&o._kind===kind)) {
        o._retire?.();
      }
    }
    // Keep actions in the right-hand column, even for multi-line messages.
    const acts = h('span', { class: 'toast-acts' });
    const t = h('div', { class: 'toast ' + (kind === 'err' ? 'err' : kind === 'ok' ? 'ok' : '') }, h('span', { class: 'toast-msg' }, msg), acts);
    t._owner=owner||(brief?this.app.doc:null);
    t._revision=revision;
    t._selection=selection;
    t._channel=channel;t._msg=msg;t._kind=kind;t._brief=brief;t._interactive=!!(action||detail||dismiss);
    const symbol=kind==='err'?'M10 6v5m0 3v.4':kind==='ok'?'M5.7 10.2l3 3.1 5.9-6.3':'M10 9v5m0-8v.25';
    t.prepend(h('span',{class:'notice-symbol','aria-hidden':'true',
      html:'<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="9" fill="currentColor" opacity=".11"/><path d="'+symbol+'" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>'}));
    if(brief)t.classList.add('brief');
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
    const held = { pointer: false, focus: false, modal: !!this.modal && !inline,
      popup: !inline && document.getElementById('popups').childElementCount > 0 };
    const isHeld = () => held.pointer || held.focus || held.modal || held.popup;
    const stop = () => { if (timer) remaining = Math.max(0, expires - Date.now()); clearTimeout(timer); timer = 0; };
    const retire=()=>{stop();t._observer?.disconnect();t.remove();};
    t._retire=retire;
    const arm=()=>{if(wait>0&&!isHeld()){expires=Date.now()+remaining;timer=setTimeout(retire,remaining);}};
    const later = (after) => { stop(); wait = remaining = after; arm(); };
    const hold = (what, on) => { held[what] = on; if (isHeld()) stop(); else if (wait > 0) { if (what === 'modal' || what === 'popup') arm(); else later(Math.max(wait, 4000)); } };
    t._popupPause = on => { if (held.popup !== on) hold('popup', on); };
    t._modalPause = (on) => { hold('modal', on); if (on) { held.pointer = false; held.focus = false; } };
    t.addEventListener('mouseenter', () => hold('pointer', true));
    t.addEventListener('mouseleave', () => hold('pointer', false));
    t.addEventListener('focusin', () => hold('focus', true));
    t.addEventListener('focusout', (e) => { if (!t.contains(e.relatedTarget)) hold('focus', false); });
    if (action) for (const item of Array.isArray(action) ? action : [action]) {
      btn(item.label, () => {
        // The button can have been pressed just before a tab or selection
        // changed. Check again at activation, including already retired nodes.
        const active = t.isConnected && this.noticeCurrent(t);
        retire();
        if (active) item.run();
      });
    }
    // detail: text, or rows [{ text, locate }] – 定位 shows what a row is about
    const detailEl = () => {
      if (!Array.isArray(detail)) return h('div', { class: 'toast-detail' }, detail);
      const d = h('div', { class: 'toast-detail rows' });
      for (const r of detail) {
        const row = h('div', { class: 'toast-row' }, h('span', {}, r.text));
        if (r.locate) {
          const b = h('button', { type: 'button', class: 'toast-link' }, tr('定位'));
          b.addEventListener('click', () => {
            if (!t.isConnected || !this.noticeCurrent(t)) { retire(); return; }
            r.locate();
            if (t.isConnected && wait > 0) later(30000);
          });
          row.append(b);
        }
        d.append(row);
      }
      return d;
    };
    if (detail && (!Array.isArray(detail) || detail.length)) btn(tr('详情'), (b) => { b.remove(); t.append(detailEl()); if (wait > 0) later(30000); (t.querySelector('.toast-link') || t.querySelector('.toast-btn'))?.focus(); });
    if (dismiss) btn(dismiss, retire);
    box.append(t);
    if(inline&&brief){
      // Centre within free space before Close without moving the buttons.
      // With no gap, lift the message above the controls.
      const foot=box.parentElement;
      const place=()=>{
        const buttons=Array.from(foot.querySelectorAll(':scope > button'));
        const last=buttons.at(-1),prev=buttons.at(-2);
        const left=prev?prev.offsetLeft+prev.offsetWidth:12;
        const right=last?.offsetLeft??foot.clientWidth-12;
        const fits=right-left>t.offsetWidth+30&&t.offsetHeight<=foot.clientHeight-4&&(!prev||Math.abs(prev.offsetTop-last.offsetTop)<4);
        box.classList.toggle('in-gap',fits);
        box.style.left=fits?(left+right)/2+'px':'50%';
      };
      place();
      t._observer=new ResizeObserver(place);t._observer.observe(foot);
    }
    later(action || detail ? ms : kind === 'err' ? Math.max(ms, 5000) : ms);
    return t;
  }

  toastRdkit() {}
}

export { STYLE_KEYS, PRESETS, atomKind, formulaText, fmt, PX_PER_PT };
