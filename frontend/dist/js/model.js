import {checkedSource,withoutSource} from './source-3d.js';
import { crossingLevel } from './bond-crossings.js';
import { readRegions } from './publication-data.js';
import { tr } from './locale-core.js';
import {readAtomData,checkDataCount} from './atom-data.js';
import {editRules} from './edit-rules.js';
import { readRoutePlans } from './route-plan-data.js';
import { repeatSelection,readRepeatUnits,MAX_SRU,afterAtomEdit } from './repeat-units.js';
import { packHistory, unpackHistory, historyBudget } from './history-pages.js';
import {V1_ARROWS,V2_MARK,drawingVersion,fixPartialViews} from './drawing-version.js';
import { openEnvelope, verifyReadback, checkedEditChanged, nativeInput } from './native-file.js';
import {GRAPH_LIMITS, checkDrawingSize, checkDrawingGeometry, drawingNumber as num, GraphLimitError, nextFreeId, nextDrawingId} from './graph-limits.js';
import { readNotebook } from './notebook-data.js';
// Document model: atoms, bonds, free text and arrows. Coordinates are in
// points (pt), y axis pointing down.

import { defaultStyle, makeStyle, safeFontName, ITEM_RANGE } from './styles.js';
import { normalizeTextRuns } from './text-runs.js';
import { layoutText } from './caption-layout.js';
import { readTilt } from './perspective.js';
import { readMeasurements, documentMeasurements, assignFirstStep } from './worksheet-data.js';
import { readYieldLinks } from './yield-status.js';
import { conditionNormal, readParts } from './condition-parts.js';
import { readReaction } from './reaction-source.js';
export { normalizeTextRuns };
import { median, bboxOfPoints, deepClone } from './util.js';
import { isElement, MAX_ISO, MAX_ATOM_CHARGE, MAX_ATOM_H } from './elements.js';
import { isSolvateField, parseSolvate, conflictingSolvateRecord, solvateConflictReason } from './solvate.js';
import { isDeclarationField, requireFullDeclarations } from './record-declarations.js';
import { isPtGeometryField, copiedPtDeclarations, isGeometryCentre, ptGeometryAt } from './pt-geometry.js';
import { cleanNick } from './abbrev.js';
import {keptElements,bondDetails,freeLabel} from './cdx-details.js';
import { cleanEnds } from './label-ends.js';
import { planMerge } from './atom-merge.js';
import { cleanGraphic, cleanColor, graphicAtoms, graphicPoints, graphicAngle, moveGraphic, ringIntact, INK, MAX_GRAPHICS } from './graphics.js';

export const FORMAT = 'StructureStudio'; // document format id, unchanged by the rename to OpenDraw
// Version 2 adds drawing objects, colours, lone pairs, nicknames, groups and
// stacking order. A drawing without them is still written as version 1, so
// earlier programs keep opening it; with them they refuse it, not strip it.
export const FORMAT_VERSION = 2;

// ('either': a double bond of unknown cis / trans, drawn crossed; the others
// belong to single bonds)
export const BOND_STEREO = ['', 'wedge', 'hashw', 'hash', 'wavy', 'bold', 'dash', 'either'];
export function definiteWedge(b) { return b.order === 1 && (b.stereo === 'wedge' || b.stereo === 'hashw'); }
const DBL = ['auto', 'center', 'left', 'right'];
export const ARROW_KINDS = [...V1_ARROWS, 'inhibit', 'dipole', 'block'];
// Anchor layout is also run during pointer moves. Reuse the local bounds
// until text or typography changes, independent of absolute position.
const conditionBounds = new WeakMap();
function localConditionBox(doc, t, size) {
  const key = [t.text, size, t.font || doc.styleOf(t).captionFont, t.bold, t.italic, t.align,
    t.chem, t.lineHeight, t.rotation, t.maxWidth, t.runs];
  const prev = conditionBounds.get(t);
  if (prev && key.every((v, i) => v === prev.key[i])) return prev.box;
  const { box } = layoutText(doc, { ...t, x: 0, y: 0 });
  conditionBounds.set(t, { key, box });
  return box;
}
const SID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const int = (v, lo, hi, dflt, real = false) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return dflt;
  const x = real ? v : Math.round(v);
  return Math.min(hi, Math.max(lo, x));
};
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : v == null ? null : null);
export const MAX_LONE_PAIRS = 4;
const groupId = (v) => (Number.isSafeInteger(v) && v > 0 ? v : undefined);
const level = (v) => (Number.isSafeInteger(v) && v ? Math.max(-1e6, Math.min(1e6, v)) : undefined);
// colour, highlight, group and stacking order, shared by every kind of object
function cleanLook(out, o, keys) {
  if (keys.includes('color')) { const c = cleanColor(o.color); if (c && c !== INK) out.color = c; }
  if (keys.includes('hl')) { const c = cleanColor(o.hl); if (c) out.hl = c; }
  if (keys.includes('grp')) { const g = groupId(o.grp); if (g) out.grp = g; }
  if (keys.includes('z')) { const z = level(o.z); if (z) out.z = z; }
  return out;
}

function cleanTextFormat(text,t) {
  const out={};
  const font=safeFontName(t.font,'');
  if (font) out.font=font;
  if (typeof t.color==='string' && COLOR_RE.test(t.color)) out.color=t.color;
  if (typeof t.lineHeight==='number' && Number.isFinite(t.lineHeight) && t.lineHeight>0) out.lineHeight=int(t.lineHeight,...ITEM_RANGE.lineHeight,1.22,true);
  if (typeof t.maxWidth==='number' && Number.isFinite(t.maxWidth) && t.maxWidth>0) out.maxWidth=int(t.maxWidth,...ITEM_RANGE.textWidth,1,true);
  if (typeof t.rotation==='number' && Number.isFinite(t.rotation) && t.rotation%360) out.rotation=t.rotation%360;
  const runs=normalizeTextRuns(text,t.runs);
  if (runs.length) out.runs=runs;
  return out;
}

// molecule records (one SDF entry: name + data fields, possibly several
// disconnected pieces such as a salt)
export const MAX_RECORDS = GRAPH_LIMITS.records;
export const MAX_FIELDS = GRAPH_LIMITS.fields; // data fields per record
export const MAX_RECORD_NAME = GRAPH_LIMITS.recordName, MAX_KEY = GRAPH_LIMITS.key, MAX_VALUE = GRAPH_LIMITS.value;
export const MAX_ATOM_LABEL = 200;
// import checks: what a file import could only guess or could not keep
export const CHECK_KINDS = ['nh-guess', 'rdkit-kekule', '3d', 'sgroups', 'stereo-groups', 'cdxml'];
const MAX_CHECKS = GRAPH_LIMITS.checks;
// eslint-disable-next-line no-control-regex
const CTRL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
// Keep the existing UTF-16 document limits without cutting a surrogate pair.
const boundedText = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/[\ud800-\udbff]$/, '');
export const recordName = (s) => typeof s === 'string' ? boundedText(s.replace(/[\r\n\t]+/g, ' ').replace(CTRL_RE, ''), MAX_RECORD_NAME) : '';
// fields that state what the structure is (or numbers computed from it).
// Names are compared in capitals, without dots, '#' and a unit in brackets,
// with spaces and hyphens read as "_": "CAS No.", "M.W.", "Molecular Weight
// (g/mol)" count.
const IDENTITY_RE = /^(PUBCHEM_.+|(STANDARD_)?INCHI(_?KEY|_IDENTIFIER)?|(CANONICAL_|ISOMERIC_)?SMILES|CAS(_?RN|_?NO|_?NUMBER|_REGISTRY_NUMBER)?|IUPAC(_?NAME)?|MW|FW|MOL_?WT|MOL(ECULAR)?_?WEIGHT|FORMULA_?WEIGHT|EXACT_?MASS|MONOISOTOPIC_?MASS|((MOL(ECULAR)?|CHEMICAL)_?)?FORMULA|CHEMBL(_?ID)?|DRUGBANK(_?ID)?|CHEMSPIDER(_?ID)?|CSID|ZINC(_?ID)?|CID|COMPOUND_?CID)$/;
export const normFieldName = (k) => String(k).toUpperCase().replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[.#:]/g, '').trim().replace(/[\s\-/]+/g, '_').replace(/^_+|_+$/g, '');
export const isIdentityField = (k) => IDENTITY_RE.test(normFieldName(k));

// A free-form SDF name still describes the whole compound even if it was
// never tracked by a database lookup. Match whole tag names so labels like
// SAMPLE_ID, Project Name and 实验名称 remain with the selected fragment.
const EN_NAME_TAG = /^(?:COMPOUND|CHEMICAL|SUBSTANCE|MOLECULE|MOLECULAR|MOL|PRODUCT|DRUG)?(?:COMMON|PREFERRED|PRIMARY|SYSTEMATIC|IUPAC|GENERIC|TRADE|TRIVIAL|ALTERNATE|ALTERNATIVE|OTHER|ENGLISH|CHINESE)?(?:NAMES?|ALIAS(?:ES)?|SYNONYMS?|TITLE)(?:EN|CN|ZH|ENGLISH|CHINESE)?$/;
const ZH_NAME_TAG = /^(?:化合物|化学品|化学物质|化学|分子|物质|药品|产品)?(?:中文|英文|英语|汉语)?(?:通用|常用|系统|化学|首选|推荐|标准|商品|IUPAC)?(?:名称|名|命名|别名|别称|又名|俗名|俗称|同义名|同义词|同物异名)$/;
const EXTRA_ID_TAGS = new Set([
  'ID', 'COMPOUNDID', 'COMPOUNDIDENTIFIER', 'COMPOUNDNUMBER', 'COMPOUNDNO',
  'MOLECULEID', 'SUBSTANCEID', 'CHEMICALID', 'PUBCHEMCID', 'PUBCHEMSID', 'PUBCHEMID',
  'STRUCTUREID', 'STRUCTUREIDENTIFIER', 'SMILESCANONICAL', 'SMILESISOMERIC',
  'CASREGISTRYNO', 'REGISTRYNUMBER', 'CHEBI', 'CHEBIID', 'UNII', 'UNIIID',
  'KEGG', 'KEGGID', 'KEGGCOMPOUND', 'KEGGCOMPOUNDID', 'HMDB', 'HMDBID', 'ECNUMBER', 'EINECS',
  '编号', '标识符', '化合物ID', '化合物编号', '化合物标识符', '分子编号', '物质编号',
  '结构编号', '结构标识符',
  'CAS号', 'CAS编号', 'CAS登记号', 'CAS注册号', '登记号', '注册号', 'PUBCHEM编号',
  '分子式', '化学式', '分子量', '相对分子质量', '精确质量',
]);

function fragmentIdentityField(key) {
  if (isSolvateField(key) || isPtGeometryField(key) || isDeclarationField(key)) return true;
  const normalized = normFieldName(String(key).normalize('NFKC'));
  if (IDENTITY_RE.test(normalized)) return true;
  const compact = normalized.replace(/_/g, '');
  // Exporters often number alternate names. Only remove the number when
  // matching name tags so an unrelated property such as ID50 survives.
  const nameTag = compact.replace(/\d+$/, '');
  return EN_NAME_TAG.test(nameTag) || ZH_NAME_TAG.test(nameTag) || EXTRA_ID_TAGS.has(compact);
}

// Partial records keep annotations but cannot identify the entire molecule.
export function fragmentMetadata(rec) {
  const tracked = new Set(rec?.src?.fields || []);
  const props = (rec?.props || []).filter(([key]) => !fragmentIdentityField(key) && !tracked.has(key));
  return { name: '', props };
}

export const fieldKey = (s) => typeof s === 'string' ? boundedText(s.replace(/[\r\n\t<>]+/g, ' ').replace(CTRL_RE, '').trim(), MAX_KEY) : '';
export const fieldValue = (s) => s == null ? '' : boundedText(String(s).replace(/\r\n?/g, '\n').replace(CTRL_RE, ''), MAX_VALUE);
function cleanProps(list) {
  const out = [];
  if (!Array.isArray(list)) return out;
  for (const p of list) {
    if (out.length >= MAX_FIELDS) break;
    if (!Array.isArray(p)) continue;
    const k = fieldKey(p[0]);
    if (k) out.push([k, fieldValue(p[1])]);
  }
  return out;
}

// A tracked value is part of the current record only while that exact
// field still exists. Editing or deleting a field must not leave its old
// contents in files or clipboard data. Preserve the original undo snapshot.
function currentRecord(rec) {
  const s=rec.src;
  if(!s)return rec;
  const present=new Set(rec.props.filter(([k,v])=>!s.vals||!Object.hasOwn(s.vals,k)||s.vals[k]===v).map(([k])=>k));
  const fields=(s.fields||[]).filter(k=>present.has(k));
  const src={...s,fields};
  if(s.vals)src.vals=Object.fromEntries(fields.filter(k=>Object.hasOwn(s.vals,k)).map(k=>[k,s.vals[k]]));
  return {...rec,src};
}

// What a record's identity (a looked-up name, identity fields) is tied to:
// a key of the structure it described (see identity.js). Kept also with
// nothing left to watch, as a mark that the user has taken it over.
export function cleanSrc(s) {
  if (!s || typeof s !== 'object' || typeof s.key !== 'string' || !/^[0-9a-f]{16}$/.test(s.key)) return undefined;
  const fields = Array.isArray(s.fields) ? [...new Set(s.fields.map(fieldKey).filter(Boolean))].slice(0, MAX_FIELDS) : [];
  const out = { via: typeof s.via === 'string' ? s.via.replace(CTRL_RE, '').slice(0, 20) : 'file', key: s.key, nameAuto: s.nameAuto === true, fields };
  for (const k of ['topo', 'geo']) if (typeof s[k] === 'string' && /^[0-9a-f]{16}$/.test(s[k])) out[k] = s[k];
  if (typeof s.smi === 'string' && s.smi.length <= 4000) {
    out.smi = s.smi.replace(CTRL_RE, '');
    if (typeof s.rd === 'string') out.rd = s.rd.replace(CTRL_RE, '').slice(0, 40);
  }
  // the values the tracked fields had (cleaned like the fields themselves)
  if (s.vals && typeof s.vals === 'object') {
    out.vals = Object.fromEntries(fields.filter(k => Object.hasOwn(s.vals, k)).map(k => [k, fieldValue(s.vals[k])]));
  }
  // with nothing tracked it still marks the record as one whose identity the
  // user has taken over (not to be tracked again when the file is opened)
  return out;
}

// A generated name (a text under a structure, see namer.js): the language,
// the atoms it was made for and what their structure was then (see
// identity.js nameSrc). Out of date once the structure is another molecule.
export function cleanGen(g) {
  if (!g || typeof g !== 'object' || (g.lang !== 'zh' && g.lang !== 'en')) return undefined;
  const atoms = Array.isArray(g.atoms) ? [...new Set(g.atoms.filter((v) => Number.isSafeInteger(v) && v > 0))].slice(0, 5000) : [];
  const s = g.src;
  if (!atoms.length || !s || typeof s !== 'object' || typeof s.key !== 'string' || !/^[0-9a-f]{16}$/.test(s.key)) return undefined;
  const src = { key: s.key };
  if (s.polymer===true) src.polymer=true;
  if (parseSolvate(s.solvate)) src.solvate = s.solvate;
  if (typeof s.declaration === 'string' && s.declaration.length <= 200) src.declaration = s.declaration;
  for (const k of ['topo', 'geo']) if (typeof s[k] === 'string' && /^[0-9a-f]{16}$/.test(s[k])) src[k] = s[k];
  if (typeof s.smi === 'string' && s.smi.length <= 4000) {
    src.smi = s.smi.replace(CTRL_RE, '');
    if (typeof s.rd === 'string') src.rd = s.rd.replace(CTRL_RE, '').slice(0, 40);
  }
  const out = { lang: g.lang, atoms, src };
  if (g.mode === 'biochemical') out.mode = 'biochemical';
  // (the rule revision the name was made with, see naming.js NAMING_VERSION)
  if (Number.isSafeInteger(g.ver) && g.ver > 0 && g.ver < 1000) out.ver = g.ver;
  // (and the engine, 'OpenDraw 1.0.24'; from 1.0.24)
  if (typeof g.eng === 'string' && g.eng) out.eng = g.eng.replace(CTRL_RE, '').slice(0, 40);
  return out;
}

// Group numbers are local to a molecule/file. A pasted copy gets independent
// groups, using the first copied member's unique atom ID and the AND/OR sign.
export function remapStereoGroup(groups, source, atomId) {
  if (!groups.has(source)) groups.set(source, Math.sign(source) * atomId);
  return groups.get(source);
}

function cleanCheck(c) {
  const items = [];
  for (const it of Array.isArray(c.items) ? c.items.slice(0, 8) : []) {
    if (it && CHECK_KINDS.includes(it.kind) && !items.some((x) => x.kind === it.kind)) {
      const item = { kind: it.kind, text: typeof it.text === 'string' ? it.text.replace(CTRL_RE, '').slice(0, it.kind === 'cdxml' ? 1500 : 300) : '' };
      if (it.kind === 'stereo-groups' && it.retained === true) item.retained = true;
      if (it.kind === '3d' && Object.hasOwn(it,'source3d')) {
        item.source3d=checkedSource(it.source3d);
        if(!item.source3d)throw Error(tr('原始三维数据无效。'));
      }
      // Keep the readable fallback for older versions. Never apply a
      // document-supplied string as a translation key or a format string.
      if (it.kind === 'cdxml' && Array.isArray(it.notes) && it.notes.length && it.notes.length <= 96 &&
          it.notes.every(p => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' &&
            /^[a-z]{1,32}$/.test(p[0]) && (p[0] === 'left'
              ? typeof p[1] === 'string' && p[1].length <= 40 && p[1] && !/[\u0000-\u001f\u007f]/.test(p[1])
              : Number.isSafeInteger(p[1]) && p[1] > 0))) {
        item.notes = it.notes.map(([key, value]) => [key, value]);
      }
      items.push(item);
    }
  }
  const focus = Array.isArray(c.focus) ? c.focus.filter((v) => Number.isSafeInteger(v) && v > 0).slice(0, 5000) : [];
  const t = typeof c.t === 'number' && Number.isFinite(c.t) && c.t > 0 && c.t < 1e14 ? c.t : 0;
  return { id: c.id, src: typeof c.src === 'string' ? c.src.replace(CTRL_RE, '').slice(0, 260) : '', t, items, focus, done: c.done === true };
}

// These two import notes use the same focus array as enhanced stereo. For
// them a focused wedge alone cannot establish which centre was grouped.
const sharedStereoFocus=c=>c.items.some(i=>i.kind==='nh-guess'||i.kind==='sgroups');
const retainedStereo=i=>i.kind==='stereo-groups'&&i.retained;
function checkRetainedStereo(doc) {
  const claims=new Map();
  for(const c of doc.checks.values())if(c.items.some(retainedStereo))
    claims.set(c.id,{c,grouped:false,wedges:new Set()});
  if(!claims.size)return;
  for(const a of doc.atoms.values())if(a.mdlRelative&&claims.has(a.chk))claims.get(a.chk).grouped=true;
  // A legitimate subset can have cut the defining bond. Only a surviving
  // narrow end with the same review link contradicts a retention claim.
  for(const b of doc.bonds.values())if(definiteWedge(b)){
    const a=doc.atoms.get(b.a);
    if(!a.mdlRelative)claims.get(a.chk)?.wedges.add(a.id);
  }
  for(const {c,grouped,wedges} of claims.values()){
    const affected=c.focus.filter(id=>wedges.has(id)),shared=sharedStereoFocus(c);
    if(grouped&&(shared||!affected.length))continue;
    if(!grouped&&!shared&&affected.length&&affected.length===c.focus.length)
      throw Error(tr('此文件含有无法读取的数据，请保留原件并使用创建它的程序打开。'));
    // A legacy subset may keep unrelated focus entries or a centre that
    // was explicitly released. Preserve the surviving groups, and point
    // review at the unresolved ones only. Never invent AND or OR.
    delete c.items.find(retainedStereo).retained;
    c.done=false;
    if(grouped)c.focus=affected;
    else if(!affected.length&&wedges.size)c.focus=[...new Set([...wedges,...c.focus])].slice(0,5000);
  }
}

// ---------- merging records ----------
// What differs between records about to become one (recs[0] stays): their
// names, and fields the records give different values. values: [{rec, value}]
// in record order, each distinct value once.
export function recordConflicts(recs) {
  const names = [];
  for (const r of recs) if (r.name && !names.includes(r.name)) names.push(r.name);
  const byKey = new Map();
  recs.forEach((r, i) => {
    for (const [k, val] of r.props) {
      if (!byKey.has(k)) byKey.set(k, []);
      const list = byKey.get(k);
      if (!list.some((x) => x.value === val)) list.push({ rec: i, value: val });
    }
  });
  const fields = [...byKey].filter(([, l]) => l.length > 1).map(([key, values]) => ({ key, values }));
  return { names, fields };
}

// key for another record's value of a conflicting field: KEY_<record name>
// (KEY_2, KEY_3… for unnamed records), unique among `used`. A long key is
// shortened so the suffix always fits within MAX_KEY.
export function sourceKey(key, rec, i, used) {
  const tag = (rec.name || '').replace(/[^\p{L}\p{N}_-]+/gu, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || String(i + 1);
  const mk = (suffix) => fieldKey(boundedText(key, Math.max(1, MAX_KEY - suffix.length)) + suffix);
  let k = mk(`_${tag}`);
  for (let n = 2; used.has(k) && n < 100000; n++) k = mk(`_${tag}_${n}`);
  return k;
}

// Name and fields of the merged record. choice.name: the name to use (default:
// the first record's, else the first one given); choice.fields[key]: {pick: i}
// keeps only values[i] of a conflicting field, {keys: [...]} keeps every value
// under these keys (default: the first value keeps the key, the others get
// sourceKey). Fields the records agree on are kept once, in record order.
// origin: for each field of the result, [index of the record it came from,
// its key there] (a field renamed for its source stays traceable).
export function mergeRecordData(recs, choice = {}) {
  const { names, fields } = recordConflicts(recs);
  const conf = new Map(fields.map((f) => [f.key, f]));
  const used = new Set(recs.flatMap((r) => r.props.map(([k]) => k)));
  const props = [], origin = [];
  const done = new Set();
  recs.forEach((r, ri) => {
    for (const [k, val] of r.props) {
      if (done.has(k)) continue;
      done.add(k);
      const f = conf.get(k);
      if (!f) { props.push([k, val]); origin.push([ri, k]); continue; }
      const c = choice.fields && Object.hasOwn(choice.fields, k) ? choice.fields[k] : undefined;
      if (c && Number.isInteger(c.pick) && f.values[c.pick]) { props.push([k, f.values[c.pick].value]); origin.push([f.values[c.pick].rec, k]); continue; }
      f.values.forEach((x, i) => {
        let key = c?.keys?.[i];
        if (!key) key = i === 0 ? k : sourceKey(k, recs[x.rec], x.rec, used);
        used.add(key);
        props.push([key, x.value]);
        origin.push([x.rec, k]);
      });
    }
  });
  const name = typeof choice.name === 'string' ? recordName(choice.name) : recs[0].name || names[0] || '';
  return { name, props, origin };
}

// Group ids share one namespace across structures, text, arrows and shapes.
// Reserve each id while pasting, even before its first member is inserted.
function groupAllocator(doc) {
  const used = new Set();
  let cursor = 0;
  for (const m of [doc.atoms, doc.texts, doc.arrows, doc.graphics]) for (const o of m.values()) {
    if (groupId(o.grp)) { used.add(o.grp); cursor = Math.max(cursor, o.grp); }
  }
  return () => {
    cursor = nextFreeId(cursor === Number.MAX_SAFE_INTEGER ? 1 : cursor + 1, used);
    used.add(cursor);
    return cursor;
  };
}

// Interchange hints only apply while the visible item still means the same
// thing. Project the same values into files, history, clipboard and Office.
// Never change a live object during serialization or sanitize incoming data
// before its protected-file readback check.
function savedAtom(a) {
  if(a.cdElements&&!keptElements(a)){const {cdElements,...plain}=a;a=plain;}
  if(a.valenceH!=null&&a.valenceH!==a.hc){const {valenceH,...plain}=a;a=plain;}
  if(a.cdAutoH!=null&&a.cdAutoH!==a.hc){const {cdAutoH,...plain}=a;a=plain;}
  return a;
}
function savedBond(b) {
  if(b.cdBond&&!bondDetails(b)){const {cdBond,...plain}=b;return plain;}
  return b;
}
export const panelTag = t => !t.gen&&!t.arrowAnchor&&/^(?:[a-zA-Z]{1,3}|[1-9]\d{0,3})$/.test(t.text);
export function editTextValue(t,value) {
  if(t.text===value)return;
  delete t.gen;
  delete t.cdLabel;
  t.text=value;
  if(t.panelFor&&!panelTag(t))delete t.panelFor;
}
function savedText(t,atoms) {
  if(t.cdLabel&&!freeLabel(t)){const {cdLabel,...visible}=t;t=visible;}
  if(t.panelFor&&(!atoms.has(t.panelFor)||!panelTag(t))){const {panelFor,...plain}=t;return plain;}
  return t;
}
function savedGraphic(g) {
  if(g.rot!=null&&Number.isFinite(g.rot)){
    const r=graphicAngle(g.rot);
    if(!r){const {rot,...flat}=g;g=flat;}
    else if(r!==g.rot)g={...g,rot:r};
  }
  if(g.kind==='link'&&g.cdLink&&g.style!=='dash'){const {cdLink,...plain}=g;return plain;}
  return g;
}

export class Doc {
  constructor() {
    this.atoms = new Map();
    this.bonds = new Map();
    this.texts = new Map();
    this.arrows = new Map();
    this.graphics = new Map(); // shapes, brackets, orbitals, ring fills … (graphics.js)
    this.arrowCaptions = new Set();
    // id -> {id, name, props: [[key, value], ...], src?}; atoms point here via `rec`
    this.records = new Map();
    // import checks: id -> {id, src, t, items: [{kind, text}], focus: [atom ids], done};
    // the imported atoms point here via `chk`
    this.checks = new Map();
    this.measurements = new Map();
    this.notebook = [];
    this.regions = [];
    this.yieldLinks = [];
    this.repeatUnits = [];
    this.dataGroups = [];
    this.routePlans = [];
    this.editRules=null;
    this.nextId = 1;
    this.style = defaultStyle();
    this.styles = Object.create(null); // per-object style overrides: sid -> style
    this.settings = { atomColors: false, showTerminalMethyl: false, showCarbonLabels: false, showStereo: false, showAtomNumbers: false };
    this.version = 0;
    this.chemVersion = 0;
    this._adj = null;
  }

  newId() {
    const id = nextFreeId(this.nextId, this.atoms, this.bonds, this.texts, this.arrows, this.graphics);
    this.nextId = id === Number.MAX_SAFE_INTEGER ? 1 : id + 1;
    return id;
  }
  syncArrowCaptions() {
    for (const id of this.arrowCaptions) {
      const t=this.texts.get(id), anchor=t?.arrowAnchor, arrow=this.arrows.get(anchor?.id);
      if(t?.parts&&!readParts(t))delete t.parts;
      if (!arrow) {
        if(t){delete t.arrowAnchor;delete t.parts;}
        this.arrowCaptions.delete(id);
        continue;
      }
      const {x:nx,y:ny}=conditionNormal(arrow,anchor.side);
      const size=t.size||this.styleOf(t).captionSize;
      const b=localConditionBox(this,t,size);
      // Project the full caption onto the shaft normal. Wrapped lines, scripts
      // and slanted reactions must leave room for the shaft on both sides.
      const distance=size+Math.abs(nx)*(b.x2-b.x1)/2+Math.abs(ny)*(b.y2-b.y1)/2;
      t.x=(arrow.x1+arrow.x2-b.x1-b.x2)/2+nx*distance;
      t.y=(arrow.y1+arrow.y2-b.y1-b.y2)/2+ny*distance;
    }
  }
  touch() { this.syncArrowCaptions(); this._adj = null; this.chemVersion = ++this.version; }
  touchGeometry() { this.syncArrowCaptions(); this.version++; }

  outgoingWedges(id) {
    return this.bondIdsOf(id).map(bid => this.bonds.get(bid)).filter(b => b.a === id && definiteWedge(b));
  }

  // The sign and the shared ID are chemical data. Number only the labels,
  // independently for each record and type, in document atom order.
  // Counterions of one salt share a record. Two independent groups in
  // that record must carry distinct numbers even on different ions.
  stereoGroupLabels() {
    if (this._stereoLabels?.version === this.chemVersion) return this._stereoLabels.labels;
    const labels = new Map();
    if (Array.from(this.atoms.values()).some(a => a.mdlRelative)) {
      const byAtom = new Map();
      for (const {frags} of this.recordGroups()) {
        const counts = { and: new Map(), or: new Map() };
        for (const frag of frags) for (const id of frag)
          if (this.atoms.get(id).mdlRelative) byAtom.set(id, counts);
      }
      for (const { id, mdlRelative: group } of this.atoms.values()) {
        if (!group) continue;
        const nums = group > 0 ? byAtom.get(id).and : byAtom.get(id).or;
        if (!nums.has(group)) nums.set(group, nums.size + 1);
        labels.set(id, (group > 0 ? '&' : 'or') + nums.get(group));
      }
    }
    this._stereoLabels = { version: this.chemVersion, labels };
    return labels;
  }

  stereoCenters(ids) {
    return [...ids].filter(id => this.atoms.has(id) && (this.atoms.get(id).mdlRelative || this.outgoingWedges(id).length));
  }

  // Called inside the inspector's ordinary edit transaction. An existing
  // group must actually belong to the molecule being edited.
  setStereoGroup(ids, sign, existing = 0) {
    if (![0, 1, -1].includes(sign) || (existing && Math.sign(existing) !== sign)) return false;
    const centers = new Set(this.stereoCenters(ids));
    if (!centers.size) return false;
    const parts = this.fragments().filter(f => f.some(id => centers.has(id)));
    if (existing && (parts.length !== 1 || !parts[0].some(id => this.atoms.get(id).mdlRelative === existing))) return false;
    const checks = new Set();
    for (const id of centers) {
      const a = this.atoms.get(id);
      if (a.chk != null) checks.add(a.chk);
      if (existing) a.mdlRelative = existing;
      else delete a.mdlRelative;
    }
    if (sign && !existing) {
      // Rebase the groups left behind first. The old ID may be that of
      // the very atom being split off into the new group.
      const retained = new Map();
      for (const a of this.atoms.values()) {
        if (a.mdlRelative) a.mdlRelative = remapStereoGroup(retained, a.mdlRelative, a.id);
      }
      for (const frag of parts) {
        const created = new Map();
        for (const id of frag) if (centers.has(id)) this.atoms.get(id).mdlRelative = remapStereoGroup(created, sign, id);
      }
    }
    this.refreshStereoChecks(checks);
    this.touch();
    return true;
  }

  // Retire only the resolved, retained stereo note. Keep other import
  // warnings (including lost groups), their review state and their focus.
  refreshStereoChecks(ids) {
    if (!ids.size) return;
    const members = new Map();
    for (const a of this.atoms.values()) if (ids.has(a.chk)) {
      if (!members.has(a.chk)) members.set(a.chk, []);
      members.get(a.chk).push(a);
    }
    for (const [id, atoms] of members) {
      const check = this.checks.get(id);
      const item = check?.items.find(retainedStereo);
      if (!item) continue;
      const grouped = atoms.filter(a => a.mdlRelative);
      if (grouped.length) {
        item.text = ''; // original group counts no longer describe the drawing
        const prior = sharedStereoFocus(check) ? check.focus : [];
        check.focus = [...new Set([...prior, ...grouped.map(a => a.id)])];
      } else {
        check.items = check.items.filter(it => it !== item);
        if (!check.items.length) {
          this.checks.delete(id);
          for (const a of atoms) delete a.chk;
        }
      }
    }
  }

  relativeGroupIn(atom, keptAtoms) {
    if (!atom.mdlRelative || !keptAtoms) return atom.mdlRelative;
    const wedges = this.outgoingWedges(atom.id);
    return !wedges.length || wedges.some(b => keptAtoms.has(b.b)) ? atom.mdlRelative : undefined;
  }

  // A COLLECTION can also describe a centre without a drawn wedge. Only
  // remove membership when an edit removes its previously defining wedge.
  relativeWedgeCenters(bonds) {
    const centers = new Set();
    for (const b of bonds) if (definiteWedge(b) && this.atoms.get(b.a)?.mdlRelative) centers.add(b.a);
    return centers;
  }

  finishBondEdit(centers) {
    this.touch();
    const changed = new Set();
    for (const id of centers) {
      const a = this.atoms.get(id);
      if (a?.mdlRelative && !this.outgoingWedges(id).length) {
        delete a.mdlRelative;
        if (a.chk != null) changed.add(a.chk);
      }
    }
    this.refreshStereoChecks(changed);
  }

  editBonds(bonds, fn) {
    const centers = this.relativeWedgeCenters(bonds);
    fn();
    this.finishBondEdit(centers);
  }

  // ---------- atoms & bonds ----------
  addAtom(x, y, props = {}) {
    const { id: _ignored, ...rest } = props;
    const a = { el: 'C', charge: 0, iso: 0, rad: 0, hc: null, label: null, ...rest, x, y, id: this.newId() };
    this.atoms.set(a.id, a);
    // (the adjacency is kept up to date rather than rebuilt: importing or
    // pasting thousands of atoms stays linear)
    this.chemVersion = ++this.version;
    if (this._adj) this._adj.set(a.id, []);
    return a;
  }

  addBond(a, b, props = {}) {
    if (a === b || !this.atoms.has(a) || !this.atoms.has(b)) return null;
    const ex = this.bondBetween(a, b);
    if (ex) return ex;
    const bd = { id: this.newId(), a, b, order: 1, stereo: '', dbl: 'auto', ...props };
    this.bonds.set(bd.id, bd);
    this.chemVersion = ++this.version;
    if (this._adj) { this._adj.get(a)?.push(bd.id); this._adj.get(b)?.push(bd.id); }
    return bd;
  }

  removeBond(id) {
    const b = this.bonds.get(id);
    if (b) this.editBonds([b], () => this.bonds.delete(id));
  }

  removeAtom(id) {
    const atom = this.atoms.get(id);
    if (!atom) return;
    const bonds = this.bondIdsOf(id).map(bid => this.bonds.get(bid));
    this.editBonds(bonds, () => {
      // A remaining counterion or solvent cannot inherit this centre's
      // geometry. Undo restores the atom and its record together.
      const rec = isGeometryCentre(atom) && ptGeometryAt(this,id) && this.records.get(atom.rec);
      if (rec) rec.props = rec.props.filter(([key]) => !isPtGeometryField(key));
      for (const b of bonds) this.bonds.delete(b.id);
      this.atoms.delete(id);
      // A value measured for a set cannot be reassigned to a subset.
      if(this.dataGroups.length)this.dataGroups=this.dataGroups.filter(g=>!g.atoms.includes(id));
      for(const t of this.texts.values())if(t.panelFor===id)delete t.panelFor;
      if(this.repeatUnits.length)this.repeatUnits=afterAtomEdit(this.repeatUnits,id);
      this.dropGraphicsOf(id);
    });
    if(atom.mdlRelative&&atom.chk!=null)this.refreshStereoChecks(new Set([atom.chk]));
  }

  // ring fills and links cannot outlive an atom they are drawn from
  dropGraphicsOf(id) {
    for (const g of this.graphics.values()) if (graphicAtoms(g)?.includes(id)) this.graphics.delete(g.id);
  }

  adjacency() {
    if (this._adj) return this._adj;
    const adj = new Map();
    for (const id of this.atoms.keys()) adj.set(id, []);
    for (const b of this.bonds.values()) {
      if (adj.has(b.a)) adj.get(b.a).push(b.id);
      if (adj.has(b.b)) adj.get(b.b).push(b.id);
    }
    this._adj = adj;
    return adj;
  }

  bondIdsOf(aid) { return this.adjacency().get(aid) || []; }

  neighbors(aid) {
    const out = [];
    for (const bid of this.bondIdsOf(aid)) {
      const b = this.bonds.get(bid);
      const o = b.a === aid ? b.b : b.a;
      out.push({ atom: this.atoms.get(o), bond: b });
    }
    return out;
  }

  degree(aid) { return this.bondIdsOf(aid).length; }

  bondBetween(a, b) {
    for (const bid of this.bondIdsOf(a)) {
      const bd = this.bonds.get(bid);
      if ((bd.a === a && bd.b === b) || (bd.a === b && bd.b === a)) return bd;
    }
    return null;
  }

  other(bond, aid) { return bond.a === aid ? bond.b : bond.a; }

  // The pointer preview and commit run the same checks. A previous preview
  // is never authority to mutate a graph whose contents may have changed.
  checkMergeAtom(src, dst) {
    const plan = this._atomMergePlan(src, dst);
    return plan.ok ? { ok: true, changed: plan.changed } : plan;
  }

  _atomMergePlan(src, dst) {
    if(this.repeatUnits.some(u=>u.atoms.includes(src)&&!u.atoms.includes(dst))&&this.repeatUnits.some(u=>u.atoms.includes(dst)))
      return {ok:false,reason:tr('不同重复单元的原子无法合并')};
    if (src === dst) return { ok: true, changed: false };
    const from = this.atoms.get(src), to = this.atoms.get(dst);
    if (!from || !to) return { ok: false, reason: tr('合并原子不存在') };
    // Snapshot only valid interchange hints. An edit filling an absent H
    // count must never make a discarded importer hint valid again.
    const s = savedAtom(from), d = savedAtom(to);
    // Decide chemical properties before touching atoms, bonds or adjacency.
    // A plain C may serve as the drawing placeholder for a heteroatom, but
    // an annotated carbon is a specific atom (13C must not become 13N).
    const plainC = (a) => a.el === 'C' && !a.label && !a.iso && !a.charge && !a.rad && a.hc == null;
    if (s.el !== d.el && !plainC(s) && !plainC(d)) return { ok: false, reason: tr('原子元素冲突，无法合并') };
    // A direct contraction of the terminal ligand on an existing wedge
    // removes that wedge. Its narrow end is the actual skeletal atom, not
    // a placeholder for e.g. the fluorine about to be removed.
    const edge = this.bondBetween(src,dst);
    const retract = edge && edge.a===dst && definiteWedge(edge) && this.degree(src)===1 && this.degree(dst)>1 &&
      !s.label && !s.iso && !s.charge && !s.rad && s.hc==null && !s.mdlRelative && !s.mdlChiral;
    const merged = { el: plainC(d) && !retract ? s.el : d.el };
    // A merge must never erase the last owner of imported fields or warnings.
    // The model can store only one record and one review link per atom.
    for(const key of ['rec','chk']){
      if(s[key]!=null&&d[key]!=null&&s[key]!==d[key])
        return {ok:false,reason:tr('这两个原子关联的记录或导入检查不同，无法合并。')};
      if(s[key]!=null)merged[key]=s[key];
    }
    if (s.mdlRelative && d.mdlRelative && s.mdlRelative !== d.mdlRelative) return { ok: false, reason: tr('原子立体分组冲突，无法合并') };
    if (s.mdlRelative || d.mdlRelative) merged.mdlRelative = s.mdlRelative || d.mdlRelative;
    if (s.mdlChiral || d.mdlChiral) merged.mdlChiral = true;
    for (const [key, absent, text] of [['label', null, tr('标签')], ['iso', 0, tr('同位素')], ['charge', 0, tr('电荷')], ['rad', 0, tr('自由基')], ['hc', null, tr('固定氢')]]) {
      const a = s[key] ?? absent, b = d[key] ?? absent;
      const missing = (x) => x === absent || (key === 'label' && x === '');
      if (!missing(a) && !missing(b) && a !== b) return { ok: false, reason: tr('原子{0}冲突，无法合并', text) };
      merged[key] = missing(b) ? a : b;
    }
    for(const key of ['valenceH','cdAutoH']){
      if(s[key]!=null&&s[key]===s.hc&&s[key]===merged.hc)merged[key]=s[key];
    }
    const elements=keptElements(s)||keptElements(d);
    if(elements){
      merged.cdElements=elements;
      if(!keptElements(merged)||s.nick||d.nick)
        return {ok:false,reason:tr('原子属性冲突，未合并')};
    }
    if(merged.label&&(merged.valenceH!=null||d.valenceH!=null&&d.valenceH===d.hc))
      return {ok:false,reason:tr('原子属性冲突，未合并')};
    return planMerge(this,s,d,merged);
  }

  mergeAtom(src, dst) {
    const plan = this._atomMergePlan(src, dst);
    if (!plan.ok || !plan.changed) return plan;
    const s = this.atoms.get(src), d = this.atoms.get(dst);
    const touchedBonds = [...new Set([...this.bondIdsOf(src), ...this.bondIdsOf(dst)])];
    const centers = this.relativeWedgeCenters(touchedBonds.map(id => this.bonds.get(id)));
    if (centers.has(src) && !d.mdlRelative) centers.add(dst);
    if (s.mdlRelative && !centers.has(src)) centers.delete(dst);
    // Keep existing edge IDs and order. Any conflicting duplicate has
    // already been refused without touching either endpoint.
    for (const [id, edge] of plan.edges) {
      if (edge) {
        const existing = this.bonds.get(id);
        Object.assign(existing, edge);
        if (!edge.ends) delete existing.ends;
      } else this.bonds.delete(id);
    }
    this._adj = null;
    const valid = savedAtom(d);
    for (const key of ['valenceH','cdAutoH','cdElements']) if (valid[key] == null) delete d[key];
    Object.assign(d, plan.merged);
    for (const g of this.graphics.values()) {
      if (!graphicAtoms(g)?.includes(src)) continue;
      const swap = (list) => list.map((x) => (x === src ? dst : x));
      const next = cleanGraphic({ ...g, ...(g.atoms ? { atoms: swap(g.atoms) } : { a: swap(g.a), b: swap(g.b) }) }, this.atoms);
      const twice = next && new Set(graphicAtoms(next)).size !== graphicAtoms(g).length;
      if (next && !twice) Object.assign(g, next); else this.graphics.delete(g.id);
    }
    this.atoms.delete(src);
    for(const check of this.checks.values())if(check.focus.includes(src))
      check.focus=[...new Set(check.focus.map(i=>i===src?dst:i))];
    // A grid number describes the old structure. Keep its visible caption
    // but do not silently assign two numbers to the surviving structure.
    for(const t of this.texts.values())if(t.panelFor===src)delete t.panelFor;
    for(const g of this.dataGroups)if(g.atoms.includes(src))
      g.atoms=[...new Set(g.atoms.map(i=>i===src?dst:i))];
    if(this.repeatUnits.length)this.repeatUnits=afterAtomEdit(this.repeatUnits,src,dst);
    this.finishBondEdit(centers);
    return { ok: true, changed: true };
  }

  fragments(atomIds = null) {
    const ids = atomIds ? [...atomIds] : [...this.atoms.keys()];
    const allowed = new Set(ids);
    const seen = new Set();
    const frags = [];
    for (const start of ids) {
      if (seen.has(start)) continue;
      const comp = [];
      const stack = [start];
      seen.add(start);
      while (stack.length) {
        const a = stack.pop();
        comp.push(a);
        for (const bid of this.bondIdsOf(a)) {
          const b = this.bonds.get(bid);
          const o = b.a === a ? b.b : b.a;
          if (!seen.has(o) && (!atomIds || allowed.has(o))) { seen.add(o); stack.push(o); }
        }
      }
      frags.push(comp);
    }
    return frags;
  }

  fragmentOf(aid) {
    const seen = new Set([aid]);
    const stack = [aid];
    while (stack.length) {
      const a = stack.pop();
      for (const bid of this.bondIdsOf(a)) {
        const b = this.bonds.get(bid);
        const o = b.a === a ? b.b : b.a;
        if (!seen.has(o)) { seen.add(o); stack.push(o); }
      }
    }
    return [...seen];
  }

  bondsWithin(atomIdSet) {
    const out = [];
    for (const b of this.bonds.values()) if (atomIdSet.has(b.a) && atomIdSet.has(b.b)) out.push(b);
    return out;
  }

  medianBondLength(atomIds = null) {
    const set = atomIds ? new Set(atomIds) : null;
    const ls = [];
    for (const b of this.bonds.values()) {
      if (set && !(set.has(b.a) && set.has(b.b))) continue;
      const p = this.atoms.get(b.a), q = this.atoms.get(b.b);
      ls.push(Math.hypot(p.x - q.x, p.y - q.y));
    }
    return ls.length ? median(ls) : NaN;
  }

  // ---------- styles ----------
  styleOf(obj) {
    if (obj && obj.sid && this.styles[obj.sid]) return this.styles[obj.sid];
    return this.style;
  }

  ensureStyle(style, batch = null) {
    // A single synchronous import can register thousands of paper widths.
    // Keep an index for that append-only operation, never on the mutable
    // drawing. Preserve the first exact match, including an aliased ID.
    if (batch) {
      if (!batch.byValue) {
        batch.byValue = new Map();
        batch.suffix = new Map();
        for (const [key, value] of Object.entries(this.styles)) {
          const json = JSON.stringify(value);
          if (!batch.byValue.has(json)) batch.byValue.set(json, key);
        }
      }
      const found = batch.byValue.get(JSON.stringify(style));
      if (found !== undefined && this.styles[found]?.id === style.id) return found;
    } else {
      for (const [sid, s] of Object.entries(this.styles)) {
        if (s.id === style.id && JSON.stringify(s) === JSON.stringify(style)) return sid;
      }
    }
    // A style's own ID is metadata. Imported styles may use spaces or
    // other characters there, even when the file's lookup key is valid.
    // Keep the metadata intact and always allocate a readable local key.
    let sid = typeof style.id === 'string' && SID_RE.test(style.id) ? style.id : 'style';
    if (Object.hasOwn(this.styles, sid)) {
      const stem = sid.slice(0, 48); // leave room for a collision suffix
      let i = batch?.suffix.get(stem) || 1;
      do { sid = `${stem}-${++i}`; } while (Object.hasOwn(this.styles, sid));
      batch?.suffix.set(stem, i);
    }
    this.styles[sid] = makeStyle(style);
    this.styles[sid].name = style.name;
    if (batch) {
      const json = JSON.stringify(this.styles[sid]);
      if (!batch.byValue.has(json)) batch.byValue.set(json, sid);
    }
    return sid;
  }

  pruneStyles() {
    const used = new Set();
    for (const m of [this.atoms, this.bonds, this.texts, this.arrows, this.graphics]) for (const o of m.values()) if (o.sid) used.add(o.sid);
    for (const sid of Object.keys(this.styles)) if (!used.has(sid)) delete this.styles[sid];
  }

  // ---------- texts & arrows ----------
  addText(x, y, text, props = {}) {
    const t=this._insertText(x,y,text,props);
    this.touch();
    return t;
  }

  // Linking each new condition separately recomputes every caption on the
  // sheet each time. Insert the fully formed records, then align once.
  addTexts(records) {
    const added=records.map(({x,y,text,props})=>this._insertText(x,y,text,props||{}));
    if(added.length)this.touch();
    return added;
  }

  _insertText(x, y, text, props) {
    const { id: _ignored, font, color, runs, lineHeight, maxWidth, rotation, ...rest } = props;
    const t = { size: null, align: 'left', chem: true, bold: false, italic: false, ...rest, ...cleanTextFormat(text,props), x, y, text, id: this.newId() };
    if(t.size!=null)t.size=int(t.size,...ITEM_RANGE.textSize,null,true);
    if (this.arrows.has(t.arrowAnchor?.id) && ['above','below'].includes(t.arrowAnchor.side)) this.arrowCaptions.add(t.id);
    else delete t.arrowAnchor;
    if(t.parts&&!readParts(t))delete t.parts;
    this.texts.set(t.id, t);
    return t;
  }

  addArrow(x1, y1, x2, y2, props = {}) {
    const { id: _ignored, ...rest } = props;
    const a = { kind: 'arrow', curv: 0, ...rest, x1, y1, x2, y2, id: this.newId() };
    this.arrows.set(a.id, a);
    this.measurements=assignFirstStep(this,this.measurements);
    this.touch();
    return a;
  }

  // null when the object is not valid or the document is full
  addGraphic(kind, props = {}) {
    const g = this.graphics.size < MAX_GRAPHICS ? cleanGraphic({ ...props, kind }, this.atoms) : null;
    if (!g) return null;
    if (props.sid && this.styles[props.sid]) g.sid = props.sid;
    g.id = this.newId();
    this.graphics.set(g.id, g);
    this.touchGeometry();
    return g;
  }

  isEmpty() { return !this.regions.length && !this.notebook.length && !this.atoms.size && !this.texts.size && !this.arrows.size && !this.graphics.size; }

  // a number not used yet to tie objects together
  newGroup() {
    return groupAllocator(this)();
  }

  // ---------- molecule records ----------
  // returns null once the document holds MAX_RECORDS records
  addRecord(name = '', props = [], {allowFieldLoss=false} = {}) {
    if (this.records.size >= MAX_RECORDS) return null;
    if(!allowFieldLoss&&props?.length>MAX_FIELDS)throw new GraphLimitError('entities');
    let id = 1;
    for (const k of this.records.keys()) id = Math.max(id, k + 1);
    id = nextFreeId(id, this.records);
    const r = { id, name: recordName(name), props: cleanProps(props) };
    this.records.set(id, r);
    this.touch();
    return r;
  }

  // a structure belongs to the record most of its recorded atoms point to
  fragmentRecord(frag) {
    const cnt = new Map();
    for (const id of frag) {
      const r = this.atoms.get(id)?.rec;
      if (r != null && this.records.has(r)) cnt.set(r, (cnt.get(r) || 0) + 1);
    }
    let best = null, bc = 0;
    for (const [r, c] of cnt) if (c > bc || (c === bc && r < best)) { best = r; bc = c; }
    return best;
  }

  // structures grouped by record, in drawing order: [{rec, frags}]; unrecorded
  // structures form one group each (rec = null)
  recordGroups(atomIds = null) {
    const groups = [];
    const byRec = new Map();
    for (const f of this.fragments(atomIds)) {
      const rec = this.fragmentRecord(f);
      if (rec == null) { groups.push({ rec: null, frags: [f] }); continue; }
      if (byRec.has(rec)) { byRec.get(rec).frags.push(f); continue; }
      const g = { rec, frags: [f] };
      byRec.set(rec, g);
      groups.push(g);
    }
    return groups;
  }

  // Effective record membership before a selection can split a connected graph.
  recordAtomSets(atomIds = null) {
    return new Map(this.recordGroups(atomIds).filter((g) => g.rec != null)
      .map((g) => [g.rec, new Set(g.frags.flat())]));
  }

  // the structures (atom id lists) that make up a record
  recordFragments(rec) {
    const out = [];
    const seen = new Set();
    for (const a of this.atoms.values()) {
      if (a.rec !== rec || seen.has(a.id)) continue;
      const f = this.fragmentOf(a.id);
      f.forEach((x) => seen.add(x));
      if (this.fragmentRecord(f) === rec) out.push(f);
    }
    return out;
  }

  recordAtoms(rec) { return this.recordFragments(rec).flat(); }

  // Structures holding atoms of two or more records, e.g. two named molecules
  // joined by a new bond. Such a structure is written with its main record
  // (most atoms) only: [{atoms, main, others (most atoms first), counts}]
  mixedRecords(atomIds = null) {
    const out = [];
    if (this.records.size < 2) return out;
    for (const f of this.fragments(atomIds)) {
      const cnt = new Map();
      for (const id of f) {
        const r = this.atoms.get(id)?.rec;
        if (r != null && this.records.has(r)) cnt.set(r, (cnt.get(r) || 0) + 1);
      }
      if (cnt.size < 2) continue;
      const main = this.fragmentRecord(f);
      const others = [...cnt.keys()].filter((r) => r !== main).sort((a, b) => cnt.get(b) - cnt.get(a) || a - b);
      out.push({ atoms: f, main, others, counts: cnt });
    }
    return out;
  }

  usedRecords() {
    const used = new Set();
    for (const a of this.atoms.values()) if (a.rec != null) used.add(a.rec);
    return [...this.records.values()].filter((r) => used.has(r.id));
  }

  // ---------- import checks ----------
  addCheck(src, items, focus = []) {
    if (this.checks.size >= MAX_CHECKS) return null;
    let id = 1;
    for (const k of this.checks.keys()) id = Math.max(id, k + 1);
    id = nextFreeId(id, this.checks);
    const c = cleanCheck({ id, src, t: Date.now(), items, focus, done: false });
    this.checks.set(id, c);
    this.touch();
    return c;
  }

  // checks some atom still points to, in import order
  usedChecks() {
    const used = new Set();
    for (const a of this.atoms.values()) if (a.chk != null) used.add(a.chk);
    return [...this.checks.values()].filter((c) => used.has(c.id));
  }

  checkAtoms(id) {
    const out = [];
    for (const a of this.atoms.values()) if (a.chk === id) out.push(a.id);
    return out;
  }

  // ---------- geometry ----------
  atomBox(ids = null) {
    const pts = [];
    const src = ids ? ids.map((i) => this.atoms.get(i)).filter(Boolean) : [...this.atoms.values()];
    for (const a of src) pts.push(a);
    return pts.length ? bboxOfPoints(pts) : null;
  }

  // ---------- serialization ----------
  // the oldest format version that can hold this drawing
  formatVersion() {
    return this.toJSON().version;
  }

  // Locks compare one item against its history snapshot. Use the same
  // representation without rebuilding large spectra on every edit.
  snapshotItem(kind,item) {
    if(kind==='atoms')return savedAtom(item);
    if(kind==='bonds')return savedBond(item);
    if(kind==='graphics')return item.kind==='ring'&&!ringIntact(this,item)?null:savedGraphic(item);
    if(kind==='texts'){
      const t=savedText(item,this.atoms);
      if(!t.parts||this.arrows.has(t.arrowAnchor?.id)&&readParts(t))return t;
      const {parts,...plain}=t;return plain;
    }
    if(kind==='arrows'&&item.rxn&&!readReaction(item.rxn,this.atoms)){
      const {rxn,...arrow}=item;return arrow;
    }
    return item;
  }

  toJSON() {
    const measurements = documentMeasurements(this);
    const routePlans=readRoutePlans(this.routePlans,measurements),rules=editRules(this,this.editRules);
    const yieldLinks = readYieldLinks(this,this.yieldLinks);
    const graphics = [...this.graphics.values()].map(g=>this.snapshotItem('graphics',g)).filter(Boolean);
    const result = {
      format: FORMAT,
      version: 1,
      style: this.style,
      styles: { ...this.styles },
      settings: this.settings,
      nextId: this.nextId,
      atoms: [...this.atoms.values()].map(savedAtom),
      bonds: [...this.bonds.values()].map(savedBond),
      texts: [...this.texts.values()].map(t=>this.snapshotItem('texts',t)),
      arrows: [...this.arrows.values()].map(r=>this.snapshotItem('arrows',r)),
      ...(graphics.length ? { graphics } : {}),
      records: this.usedRecords().map(currentRecord),
      checks: this.usedChecks(),
      ...(routePlans.length?{routePlans}:{}),
      ...(rules?{editRules:rules}:{}),
      ...(measurements.length ? { measurements } : {}),
      ...(this.dataGroups.length?{dataGroups:readAtomData(this.dataGroups,this.atoms)}:{}),
      ...(this.repeatUnits.length?{repeatUnits:this.repeatUnits.map(u=>({...u,atoms:[...u.atoms]}))}:{}),
      ...(yieldLinks.length ? { yieldLinks } : {}),
      ...(this.notebook.length ? {notebook:this.notebook} : {}),
      ...(this.regions.length ? {regions:this.regions} : {}),
    };
    result.version=drawingVersion(result);
    return result;
  }

  // Documents and clipboard fragments may come from anywhere: rebuild every
  // object from known fields only, with numbers checked and ids made unique.
  static fromJSON(o, options) {
    const raw=o;
    o=openEnvelope(o);
    const d = new Doc();
    if (!o || typeof o !== 'object') return d;
    checkDrawingSize(o, options);
    // Unversioned clipboard fragments and legacy drawings remain readable.
    // Never strip unfamiliar fields from a newer native document on Ctrl+S.
    if ((o.format === FORMAT || o.format === FORMAT+'.Fragment') && Object.hasOwn(o, 'version') &&
        (!Number.isSafeInteger(o.version) || o.version < 0 || o.version > FORMAT_VERSION)) {
      throw new Error(tr('不支持此文档格式版本。请使用创建该文档的版本或更新版 OpenDraw 打开'));
    }
    if (o.style && typeof o.style === 'object') d.style = makeStyle(o.style);
    if (o.styles && typeof o.styles === 'object') {
      for (const [k, st] of Object.entries(o.styles)) if (SID_RE.test(k) && st && typeof st === 'object') d.styles[k] = makeStyle(st);
    }
    if (o.settings && typeof o.settings === 'object') {
      for (const k of Object.keys(d.settings)) if (typeof o.settings[k] === 'boolean') d.settings[k] = o.settings[k];
    }
    const used = new Set();
    const idOk = (v) => Number.isSafeInteger(v) && v > 0 && !used.has(v);
    const sidOf = (v) => (typeof v === 'string' && Object.hasOwn(d.styles,v) ? v : undefined);
    const later = []; // objects whose id was missing or duplicated
    const take = (map, src, obj) => {
      if (idOk(src.id)) { obj.id = src.id; used.add(obj.id); map.set(obj.id, obj); } else later.push([map, obj]);
    };
    const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
    // records have their own id space; atoms refer to them by `rec`
    for (const r of list(o.records)) {
      if (d.records.size >= MAX_RECORDS) break;
      if (!Number.isSafeInteger(r.id) || r.id <= 0 || d.records.has(r.id)) continue;
      const rec = { id: r.id, name: recordName(r.name), props: cleanProps(r.props) };
      const src = cleanSrc(r.src);
      if (src) rec.src = currentRecord({...rec,src}).src;
      d.records.set(r.id, rec);
    }
    for (const c of list(o.checks)) {
      if (d.checks.size >= MAX_CHECKS) break;
      if (!Number.isSafeInteger(c.id) || c.id <= 0 || d.checks.has(c.id)) continue;
      const ck = cleanCheck(c);
      if (ck.items.length) d.checks.set(ck.id, ck);
    }
    for (const a of list(o.atoms)) {
      const x = num(a.x), y = num(a.y);
      if (x == null || y == null) continue;
      if (a.charge != null && (!Number.isInteger(a.charge) || Math.abs(a.charge) > MAX_ATOM_CHARGE))
        throw new Error(tr('原子 {0} 的形式电荷无效。请输入 −{1} 至 +{2} 的整数', a.id, MAX_ATOM_CHARGE, MAX_ATOM_CHARGE));
      if (a.hc != null && (!Number.isInteger(a.hc) || a.hc < 0 || a.hc > MAX_ATOM_H))
        throw new Error(tr('原子 {0} 的显式氢数无效。请输入 0 至 {1} 的整数', a.id, MAX_ATOM_H));
      if (a.rad != null && ![0,1,2].includes(a.rad)) throw new Error(tr('原子 {0} 的自由基标记无效', a.id));
      if (a.iso != null && (!Number.isInteger(a.iso) || a.iso < 0)) throw new Error(tr('原子 {0} 的质量数无效', a.id));
      if ((typeof a.label === 'string' && a.label.length > MAX_ATOM_LABEL) ||
          (!a.label && typeof a.el === 'string' && a.el.length > MAX_ATOM_LABEL))
        throw new Error(tr('原子 {0} 的标签超过 {1} 个字符。请缩短标签或改用独立文字', a.id, MAX_ATOM_LABEL));
      const at = { el: 'C', charge: a.charge ?? 0, iso: int(a.iso, 0, MAX_ISO, 0), rad: a.rad ?? 0, hc: a.hc ?? null, label: str(a.label, MAX_ATOM_LABEL), x, y };
      if (isElement(a.el)) at.el = a.el;
      else if (!at.label && a.el != null) at.label = str(String(a.el), MAX_ATOM_LABEL); // keep unknown symbols visible as a label
      // a mass number no atom can hold (not written by this program): kept
      // visible as a label, as typed, rather than cut down to another isotope
      if (isElement(a.el) && !at.label && typeof a.iso === 'number' && Number.isFinite(a.iso) && Math.round(a.iso) > MAX_ISO) {
        at.label = `${Math.round(a.iso)}${a.el}`.slice(0, MAX_ATOM_LABEL);
        at.iso = 0;
      }
      if (a.cshow === true) at.cshow = true;
      cleanLook(at, a, ['color', 'hl', 'grp']);
      if (Number.isInteger(a.lp) && a.lp > 0) at.lp = Math.min(MAX_LONE_PAIRS, a.lp);
      const nick = at.label ? cleanNick(a.nick) : undefined;
      if (nick) at.nick = nick;
      const elements=keptElements({...at,cdElements:a.cdElements});
      if(elements)at.cdElements=elements;
      if(at.hc!=null&&a.cdAutoH===at.hc)at.cdAutoH=at.hc;
      if(!at.label&&at.hc>0&&at.hc<=6&&a.valenceH===at.hc)at.valenceH=at.hc;
      const tilt=readTilt(a.tilt);
      if (tilt) at.tilt=tilt;
      if (Number.isSafeInteger(a.mdlRelative) && a.mdlRelative) at.mdlRelative = a.mdlRelative;
      if (a.mdlChiral === true) at.mdlChiral = true;
      if (Number.isSafeInteger(a.rec) && d.records.has(a.rec)) at.rec = a.rec;
      if (Number.isSafeInteger(a.chk) && d.checks.has(a.chk)) at.chk = a.chk;
      const sid = sidOf(a.sid); if (sid) at.sid = sid;
      take(d.atoms, a, at);
    }
    const bkeys = new Set();
    for (const b of list(o.bonds)) {
      if (!Number.isSafeInteger(b.a) || !Number.isSafeInteger(b.b) || b.a === b.b || !d.atoms.has(b.a) || !d.atoms.has(b.b)) continue;
      const bd = { a: b.a, b: b.b, order: [1, 2, 3, 9].includes(b.order) ? b.order : 1, stereo: BOND_STEREO.includes(b.stereo) ? b.stereo : '', dbl: DBL.includes(b.dbl) ? b.dbl : 'auto' };
      if (bd.order === 9) bd.stereo = '';
      if (bd.stereo === 'either' && bd.order !== 2) bd.stereo = ''; // (only a double bond is crossed)
      cleanLook(bd, b, ['color', 'hl']);
      if (crossingLevel(b)) bd.crossingOrder=b.crossingOrder;
      const detail=bondDetails(bd,b.cdBond);
      if(detail)bd.cdBond=detail;
      const ends = cleanEnds(b.ends, [b.a, b.b]);
      if (ends) bd.ends = ends;
      const sid = sidOf(b.sid); if (sid) bd.sid = sid;
      const key = bd.a < bd.b ? `${bd.a}-${bd.b}` : `${bd.b}-${bd.a}`;
      if (bkeys.has(key)) continue;
      bkeys.add(key);
      take(d.bonds, b, bd);
    }
    for (const t of list(o.texts)) {
      const x = num(t.x), y = num(t.y);
      if (x == null || y == null) continue;
      const tx = { x, y, text: str(t.text, 100000) || '', size: t.size == null ? null : int(t.size, ...ITEM_RANGE.textSize, null, true), align: ['left', 'center', 'right'].includes(t.align) ? t.align : 'left', chem: t.chem !== false, bold: t.bold === true, italic: t.italic === true };
      Object.assign(tx,cleanTextFormat(tx.text,t));
      if (Number.isSafeInteger(t.arrowAnchor?.id) && ['above','below'].includes(t.arrowAnchor.side)) tx.arrowAnchor={id:t.arrowAnchor.id,side:t.arrowAnchor.side};
      if(tx.arrowAnchor&&t.parts&&readParts({...tx,parts:t.parts}))tx.parts=t.parts.slice();
      cleanLook(tx, t, V2_MARK);
      const label=freeLabel({...tx,cdLabel:t.cdLabel});
      if(label)tx.cdLabel=label;
      const sid = sidOf(t.sid); if (sid) tx.sid = sid;
      const gen = cleanGen(t.gen); if (gen) tx.gen = gen;
      if(d.atoms.has(t.panelFor)&&panelTag(tx))tx.panelFor=t.panelFor;
      take(d.texts, t, tx);
    }
    for (const r of list(o.arrows)) {
      const c = [r.x1, r.y1, r.x2, r.y2].map(num);
      if (c.some((v) => v == null)) continue;
      const ar = { x1: c[0], y1: c[1], x2: c[2], y2: c[3], kind: ARROW_KINDS.includes(r.kind) ? r.kind : 'arrow', curv: int(num(r.curv),...ITEM_RANGE.arrowCurve,0,true) };
      // Earlier inspectors kept the previous curve after switching to a
      // straight arrow, hiding it from reaction tools despite its appearance.
      if (ar.kind !== 'curved' && ar.kind !== 'fishhook') ar.curv = 0;
      if (typeof r.color === 'string' && COLOR_RE.test(r.color)) ar.color = r.color;
      if (ar.kind === 'fishhook' && !ar.curv && r.flatHeadRight === true) ar.flatHeadRight = true;
      const rxn=readReaction(r.rxn,d.atoms);
      if (rxn) ar.rxn=rxn;
      if (ar.kind === 'equil' && (r.bias === 'forward' || r.bias === 'reverse')) ar.bias = r.bias;
      cleanLook(ar, r, V2_MARK);
      const sid = sidOf(r.sid); if (sid) ar.sid = sid;
      take(d.arrows, r, ar);
    }
    for (const g of list(o.graphics)) {
      if (d.graphics.size >= MAX_GRAPHICS) break;
      const gr = cleanGraphic(g, d.atoms);
      if (!gr || (gr.kind === 'ring' && !ringIntact(d, gr))) continue;
      const sid = sidOf(g.sid); if (sid) gr.sid = sid;
      take(d.graphics, g, gr);
    }
    let maxId = 0;
    for (const id of used) maxId = Math.max(maxId, id);
    d.nextId = nextDrawingId(maxId, o.nextId, used);
    for (const [map, obj] of later) { obj.id = d.newId(); map.set(obj.id, obj); }
    for (const t of d.texts.values()) if(t.arrowAnchor)d.arrowCaptions.add(t.id);
    const groups = new Map();
    for (const a of d.atoms.values()) if (a.mdlRelative) a.mdlRelative = remapStereoGroup(groups, a.mdlRelative, a.id);
    d.touch();
    d.repeatUnits=readRepeatUnits(o.repeatUnits,d.atoms);
    d.dataGroups=readAtomData(o.dataGroups,d.atoms);
    d.measurements = readMeasurements(d, o.measurements);
    d.routePlans=readRoutePlans(o.routePlans,documentMeasurements(d));
    d.editRules=editRules(d,o.editRules,!!o.editRules);
    d.notebook=readNotebook(o.notebook);
    d.regions=readRegions(o.regions);
    d.yieldLinks=readYieldLinks(d,o.yieldLinks);
    if(o!==raw||nativeInput(raw)||options?.checkTransfer){
      verifyReadback(raw,d);
      checkRetainedStereo(d);
    }
    return d;
  }

  clone() {
    const drawing=this.toJSON();
    checkDrawingGeometry(drawing);
    return Doc.fromJSON(deepClone(drawing));
  }

  // Generated labels refer to complete structures, including all components
  // of a salt. A partial selection must not turn a parent name into a caption
  // for a different molecule. Free text travels with the selection as usual.
  outputTextIds(atomIds, textIds, arrowIds) {
    const kept = new Set(textIds);
    if(arrowIds){const selected=new Set(arrowIds);for(const id of this.arrowCaptions)if(selected.has(this.texts.get(id)?.arrowAnchor?.id))kept.add(id);}
    if (!kept.size || (atomIds.size === this.atoms.size && [...this.atoms.keys()].every((id) => atomIds.has(id)))) return kept;
    const complete = new Map();
    const includesStructure = (id) => {
      if (!atomIds.has(id) || !this.atoms.has(id)) return false;
      if (!complete.has(id)) {
        const frag = this.fragmentOf(id);
        const included = frag.every((a) => atomIds.has(a));
        for (const a of frag) complete.set(a, included);
      }
      return complete.get(id);
    };
    for (const id of kept) {
      const gen = this.texts.get(id)?.gen;
      if (gen && !gen.atoms.every(includesStructure)) kept.delete(id);
    }
    return kept;
  }

  // Drawing objects that go with a selection: the chosen ones, and ring fills
  // and links whose atoms are all in it. Ones that would lose an atom stay.
  graphicsWith(atomIds, chosen = null) {
    const out = new Set(), pick = chosen && new Set(chosen);
    for (const g of this.graphics.values()) {
      const tied = graphicAtoms(g);
      if (tied ? tied.every((id) => atomIds.has(id)) : pick?.has(g.id)) out.add(g.id);
    }
    return out;
  }

  // Extract a sub-document (fragment clipboard) for the given item keys.
  extract(sel) {
    const atomIds = new Set(sel.atoms || []);
    if (atomIds.size && atomIds.size < this.atoms.size && conflictingSolvateRecord(this, atomIds, { partialTransfer: true }))
      throw new Error(tr(solvateConflictReason));
    const keepGeometry = copiedPtDeclarations(this, atomIds);
    requireFullDeclarations(this,atomIds);
    // bonds whose both ends are included
    const bonds = [], boundary = new Set();
    for (const b of this.bonds.values()) {
      const first=atomIds.has(b.a),second=atomIds.has(b.b);
      if (first && second) bonds.push(deepClone(savedBond(b)));
      else if (first || second) boundary.add(first?b.a:b.b);
    }
    const atoms = [...atomIds].map(i=>this.atoms.get(i)).filter(Boolean).map(a=>deepClone(savedAtom(a)));
    for (const a of atoms) if (a.mdlRelative && !this.relativeGroupIn(a, atomIds)) delete a.mdlRelative;
    const recIds = new Set(atoms.map((a) => a.rec).filter((r) => r != null));
    const whole = recIds.size && atomIds.size < this.atoms.size ? this.recordAtomSets() : null;
    const selected = whole && this.recordAtomSets(atomIds);
    const records = [...recIds].map((id) => {
      const rec = this.records.get(id);
      if (!rec) return null;
      const members = whole?.get(id);
      const subset = selected?.get(id);
      const partial = whole && (!members || !subset || members.size !== subset.size || ![...subset].every(a => members.has(a)));
      const copy = partial ? {id, ...fragmentMetadata(rec)} : {...rec};
      if (keepGeometry.get(id) === false) copy.props = copy.props.filter(([k]) => !isPtGeometryField(k));
      else if (partial && keepGeometry.get(id))
        copy.props = [...copy.props, ...rec.props.filter(([k]) => isPtGeometryField(k))];
      return deepClone(currentRecord(copy));
    }).filter(Boolean);
    const chkIds = new Set(atoms.map((a) => a.chk).filter((c) => c != null));
    const out = {
      format: FORMAT + '.Fragment', version: 1,
      style: this.style, styles: Object.create(null),
      atoms,
      bonds,
      texts: [...this.outputTextIds(atomIds, sel.texts, sel.arrows)].map((id) => this.texts.get(id)).filter(Boolean).map(t=>deepClone(savedText(t,atomIds))),
      arrows: (sel.arrows || []).map((i) => deepClone(this.arrows.get(i))).filter(Boolean),
      graphics: [...this.graphicsWith(atomIds, sel.graphics)].map((id) => this.graphics.get(id))
        .filter(g => g.kind !== 'ring' || ringIntact(this,g)).map(g=>deepClone(savedGraphic(g))),
      records,
      // Keep the warning. The original CTAB belongs only to the
      // source document, never a copied fragment or an editable image.
      checks: [...chkIds].map((c) => this.checks.get(c)).filter(Boolean).map(withoutSource).map(deepClone),
    };
    if(atomIds.size<this.atoms.size&&out.checks.some(c=>c.items.some(retainedStereo))){
      // A user may explicitly release one centre, then copy just that
      // structure. Do not carry a "retained" claim from the other one.
      const grouped=new Set(atoms.filter(a=>a.mdlRelative).map(a=>a.chk));
      for(const c of out.checks)if(!grouped.has(c.id)){
        c.items=c.items.filter(i=>!retainedStereo(i));
        if(!c.items.length)chkIds.delete(c.id);
      }
      out.checks=out.checks.filter(c=>chkIds.has(c.id));
      for(const a of atoms)if(a.chk!=null&&!chkIds.has(a.chk))delete a.chk;
    }
    // A caption on its own is ordinary positioned text. Do not revive
    // dangling links by coincidental IDs in the destination document.
    const arrowIds=new Set(out.arrows.map(r=>r.id));
    for(const t of out.texts){
      if(t.arrowAnchor&&!arrowIds.has(t.arrowAnchor.id))delete t.arrowAnchor;
      if(t.parts&&(!t.arrowAnchor||!readParts(t)))delete t.parts;
    }
    const units=repeatSelection(this,atomIds);
    if(units.length)out.repeatUnits=units;
    const selectedAtoms=new Map(atoms.map(a=>[a.id,a]));
    for(const r of out.arrows)if(r.rxn&&!readReaction(r.rxn,selectedAtoms))delete r.rxn;
    for(const group of [atoms,bonds,out.texts,out.arrows,out.graphics])for(const {sid} of group)
      if(sid&&this.styles[sid]&&!Object.hasOwn(out.styles,sid))out.styles[sid]=deepClone(this.styles[sid]);
    if(!fixPartialViews(out,this,boundary))throw new GraphLimitError('geometry');
    out.version=drawingVersion(out);
    return out;
  }

  // Insert a fragment (from extract / clipboard) with an offset; returns new ids.
  insertFragment(frag, dx = 0, dy = 0, opts = {}) {
    // A fragment can fit by itself but not alongside the current drawing.
    // Refuse before addRecord/addCheck/addGraphic can drop a whole attachment.
    const sources=(key,ref,capacity)=>{
      const map=new Map();
      if(opts[key]===false)return map;
      for(const item of frag[key]||[])if(item&&!map.has(item.id))map.set(item.id,item);
      if(!map.size)return map;
      const used=new Set();
      for(const a of frag.atoms||[])if(a[ref]!=null&&map.has(a[ref]))used.add(a[ref]);
      if(used.size+this[key].size>capacity)throw new GraphLimitError(key==='records'?'records':'entities');
      if(key==='records')for(const id of used)if(map.get(id).props?.length>MAX_FIELDS)throw new GraphLimitError('entities');
      return map;
    };
    const sourceRecords=sources('records','rec',MAX_RECORDS),sourceChecks=sources('checks','chk',MAX_CHECKS);
    if((frag.graphics?.length||0)+this.graphics.size>MAX_GRAPHICS)throw new GraphLimitError('entities');
    checkDrawingGeometry(frag,dx,dy);
    if(frag.dataGroups!==undefined){
      const rows=readAtomData(frag.dataGroups,new Set((frag.atoms||[]).map(a=>a.id)));
      checkDataCount(rows.length+this.dataGroups.length);
    }
    if(frag.repeatUnits!=null){
      const units=readRepeatUnits(frag.repeatUnits,new Set((frag.atoms||[]).map(a=>a.id)));
      if(units.length+this.repeatUnits.length>MAX_SRU)throw new Error(tr('重复单元数量超出上限'));
    }
    const map = new Map();
    const res = { atoms: [], bonds: [], texts: [], arrows: [], graphics: [] };
    // objects grouped in the source form new groups here
    const groups = new Map();
    let allocateGroup;
    const mapGroup = (o) => {
      if (!groupId(o.grp)) { delete o.grp; return; }
      if (!groups.has(o.grp)) {
        allocateGroup ??= groupAllocator(this);
        groups.set(o.grp, allocateGroup());
      }
      o.grp = groups.get(o.grp);
    };
    const sidMap = Object.create(null), styleBatch = {};
    const mapSid = (sid) => {
      if (!sid) return undefined;
      if (sidMap[sid] !== undefined) return sidMap[sid];
      const st = frag.styles && Object.hasOwn(frag.styles, sid) ? frag.styles[sid] : undefined;
      sidMap[sid] = st ? this.ensureStyle(st, styleBatch) : undefined;
      return sidMap[sid];
    };
    // when pasting between documents with different styles keep the source look
    let fragSid;
    if (opts.keepSourceStyle && frag.style && JSON.stringify(makeStyle(frag.style)) !== JSON.stringify(makeStyle(this.style))) {
      fragSid = this.ensureStyle(frag.style, styleBatch);
    }
    // pasted records become new records (a copy is a separate entry)
    const recMap = new Map();
    const mapRec = (rid) => {
      if (rid == null || opts.records === false) return undefined;
      if (!recMap.has(rid)) {
        const src = sourceRecords.get(rid);
        const nr = src ? this.addRecord(src.name, src.props) : null;
        const ns = nr && cleanSrc(src.src);
        if (ns) nr.src = currentRecord({...nr,src:ns}).src; // a copy is the same structure: its identity goes along
        recMap.set(rid, nr?.id);
      }
      return recMap.get(rid);
    };
    // import checks travel with copies too (the copy is just as unverified)
    const chkMap = new Map();
    const mapChk = (cid) => {
      if (cid == null || opts.checks === false) return undefined;
      if (!chkMap.has(cid)) {
        const src = sourceChecks.get(cid);
        let nc;
        if (src) {
          const ck = cleanCheck(src);
          nc = ck.items.length ? this.addCheck(ck.src, withoutSource(ck).items) : null;
          if (nc) { nc.t = ck.t; nc.done = ck.done; nc._focus = ck.focus; }
        }
        chkMap.set(cid, nc || null);
      }
      return chkMap.get(cid)?.id;
    };
    const stereoGroups = new Map();
    for (const a of frag.atoms || []) {
      const na = this.addAtom(a.x + dx, a.y + dy, a);
      mapGroup(na);
      if (na.mdlRelative) na.mdlRelative = remapStereoGroup(stereoGroups, na.mdlRelative, na.id);
      const sid = a.sid ? mapSid(a.sid) : fragSid;
      if (sid) na.sid = sid; else delete na.sid;
      const rec = mapRec(a.rec);
      if (rec) na.rec = rec; else delete na.rec;
      const chk = mapChk(a.chk);
      if (chk) na.chk = chk; else delete na.chk;
      map.set(a.id, na.id);
      res.atoms.push(na.id);
    }
    for (const c of chkMap.values()) {
      if (!c) continue;
      c.focus = (c._focus || []).map((id) => map.get(id)).filter((id) => id != null);
      delete c._focus;
    }
    for (const b of frag.bonds || []) {
      const A = map.get(b.a), B = map.get(b.b);
      if (A == null || B == null) continue;
      const nb = this.addBond(A, B, cleanLook({ order: b.order, stereo: b.stereo, dbl: b.dbl }, b, ['color', 'hl']));
      if (nb) {
        if (crossingLevel(b)) nb.crossingOrder=b.crossingOrder;
        const detail=bondDetails(nb,b.cdBond);
        if(detail)nb.cdBond=detail;
        const ends = Array.isArray(b.ends) && cleanEnds(b.ends.map((e) => (Array.isArray(e) ? [map.get(e[0]), e[1], e[2]] : e)), [A, B]);
        if (ends) nb.ends = ends;
        const sid = b.sid ? mapSid(b.sid) : fragSid;
        if (sid) nb.sid = sid;
        // preserve wedge direction
        if (nb.a !== A) { const t = nb.a; nb.a = nb.b; nb.b = t; }
        res.bonds.push(nb.id);
      }
    }
    if(frag.dataGroups?.length)this.dataGroups.push(...readAtomData(frag.dataGroups,this.atoms,map));
    if(frag.repeatUnits?.length)this.repeatUnits.push(...readRepeatUnits(frag.repeatUnits,this.atoms,map));
    const arrowMap = new Map();
    for (const r of frag.arrows || []) {
      const nr = this.addArrow(r.x1 + dx, r.y1 + dy, r.x2 + dx, r.y2 + dy, r);
      mapGroup(nr);
      if (r.rxn) {
        const rxn=readReaction(r.rxn,this.atoms,map);
        if(rxn)nr.rxn=rxn;else delete nr.rxn;
      }
      const sid = r.sid ? mapSid(r.sid) : fragSid;
      if (sid) nr.sid = sid; else delete nr.sid;
      arrowMap.set(r.id,nr.id);
      res.arrows.push(nr.id);
    }
    for (const t of frag.texts || []) {
      const gen = cleanGen(t.gen);
      if (gen && !gen.atoms.every((id) => map.has(id))) continue;
      const nt = this.addText(t.x + dx, t.y + dy, t.text, { ...t, arrowAnchor: arrowMap.has(t.arrowAnchor?.id) ? {id:arrowMap.get(t.arrowAnchor.id),side:t.arrowAnchor.side} : undefined });
      const sid = t.sid ? mapSid(t.sid) : fragSid;
      if (sid) nt.sid = sid; else delete nt.sid;
      mapGroup(nt);
      if(t.panelFor&&map.has(t.panelFor))nt.panelFor=map.get(t.panelFor);else delete nt.panelFor;
      delete nt.gen;
      if (gen) nt.gen = { ...gen, atoms: gen.atoms.map((id) => map.get(id)) };
      res.texts.push(nt.id);
    }
    const here = (list) => list?.map((id) => map.get(id));
    for (const g of frag.graphics || []) {
      const sid = g.sid ? mapSid(g.sid) : fragSid;
      const ng = this.addGraphic(g.kind, { ...g, atoms: here(g.atoms), a: here(g.a), b: here(g.b), sid });
      if (!ng) continue;
      mapGroup(ng);
      moveGraphic(ng, dx, dy);
      res.graphics.push(ng.id);
    }
    this.touch();
    return res;
  }
}

// ---------- undo / redo ----------
function historyDocument(s) {
  const drawing=JSON.parse(unpackHistory(s));
  checkDrawingGeometry(drawing);
  return Doc.fromJSON(drawing);
}
function historyText(doc) {
  const drawing=doc.toJSON();
  checkDrawingGeometry(drawing);
  return JSON.stringify(drawing);
}
export class History {
  constructor(app, {limits} = {}) {
    this.app = app;
    this.limits = limits;
    this.undoStack = [];
    this.redoStack = [];
    // a serial number for each step, parallel to the stacks: lets a notice
    // tell whether its own edit is still the latest one, already undone, or
    // followed by other edits
    this.marks = [];
    this.redoMarks = [];
    this.serial = 0;
    this.baseMark = 0; // position before the oldest retained undo step
    this.savedMark = 0;
    this.pending = null;
    this.limit = 200;
    this.byteLimit = 96*1024*1024;
  }
  lastMark() { return this.marks.length ? this.marks[this.marks.length - 1] : null; }
  position() { return this.lastMark() ?? this.baseMark; }
  // A second click on an atom turns the first tool action into label editing.
  // Preserve the existing branch, including steps evicted at the history limit.
  clickCheckpoint() {
    return { undo: this.undoStack.slice(), redo: this.redoStack.slice(), marks: this.marks.slice(),
      redoMarks: this.redoMarks.slice(), baseMark: this.baseMark };
  }
  revertClick(before) {
    const s = this.undoStack.at(-1);
    if (!s || this.pending) return;
    const doc=historyDocument(s);
    this.undoStack = before.undo; this.redoStack = before.redo;
    this.marks = before.marks; this.redoMarks = before.redoMarks; this.baseMark = before.baseMark;
    this.app.replaceDoc(doc, true);
    this.app.onDocChanged?.('undo');
  }
  snapshot() { return historyText(this.app.doc); }
  bytesHeld() { return historyBudget([...this.undoStack,...this.redoStack]).size; }
  retain(stack,snap) {
    stack.push(packHistory(snap,stack.at(-1)));
    if(stack===this.undoStack){
      const n=Math.max(stack.length-this.limit,historyBudget(stack,this.byteLimit).drop);
      if(n>0){
        stack.splice(0,n);
        this.baseMark=this.marks.splice(0,n).at(-1);
      }
    }
  }
  begin() {
    if (this.pending) return;
    const sel=this.app.editor?.sel;
    const selection=sel&&Object.fromEntries(Object.entries(sel).map(([k,ids])=>[k,new Set(ids)]));
    this.pending = { snap: this.snapshot(), version: this.app.doc.version, chemVersion: this.app.doc.chemVersion, selection };
  }
  commit({acceptUnchanged=false,extendMark=null}={}) {
    if (!this.pending) return false;
    const p = this.pending;
    this.pending = null;
    try{
      if(this.app.doc.version===p.version){
        // A callback may have assigned a bad value before calling touch().
        checkDrawingGeometry(this.app.doc);
        return false;
      }
      if(this.app.checkEdit&&!this.app.checkEdit(p)){
        this.pending=p;this.cancel(true,true);return false;
      }
      // Layout and replacement can add or remove objects. Test the final
      // drawing, not the insertion request or a transient pointer preview.
      // No deep clone or full decoding is needed on this path.
      // A style, property or layout control can invalidate the renderer
      // without changing saved content. Preserve the redo stack and mark.
      if(!checkedEditChanged(this.app.doc,p.snap,this.limits))return acceptUnchanged;
    }catch(e){
      this.pending=p;this.cancel(true,true);
      const message=e instanceof GraphLimitError&&e.limit!=='geometry'?
        tr('这次修改会超出图稿限额，已保留原内容。请减少选区或拆分图稿后重试。'):e.message||String(e);
      this.app.ui?.toast?.(message,'err',null,8000,{modal:this.app.ui?.modal});
      return false;
    }
    // A held arrow key is one undo step. Still validate each move, give
    // it a fresh identity for autosave/OLE, and never collapse across Save.
    if(extendMark!=null && this.lastMark()===extendMark && this.savedMark!==extendMark &&
       this.undoStack.length && !this.redoStack.length) {
      this.marks[this.marks.length-1]=++this.serial;
    } else {
      this.retain(this.undoStack,p.snap);
      this.marks.push(++this.serial);
    }
    this.redoStack.length = 0;
    this.redoMarks.length = 0;
    this.app.onDocChanged?.('edit');
    return true;
  }
  cancel(checkContents = false, restoreSelection = false) {
    if (!this.pending) return;
    const p = this.pending;
    this.pending = null;
    let restore=this.app.doc.version!==p.version;
    if(checkContents&&!restore){
      // An interrupted edit may be unencodable even with an unchanged version.
      // In that case the saved snapshot is the only authoritative state.
      try{restore=historyText(this.app.doc)!==p.snap;}
      catch{restore=true;}
    }
    if (restore) {
      const restored = historyDocument(p.snap);
      restored.version = p.version;
      restored.chemVersion = p.chemVersion;
      this.app.replaceDoc(restored, true);
    }
    if(restoreSelection&&p.selection&&this.app.editor){
      this.app.editor.sel=p.selection;
      this.app.editor.selectionChanged?.();
    }
  }
  // convenience wrapper
  run(fn) {
    const outer = this.pending;
    this.pending = null;
    let step;
    try { this.begin(); step=this.pending; fn(); }
    catch (err) { this.cancel(true,true); throw err; }
    finally { if (outer) this.pending = outer; }
    return outer ? this.app.doc.version !== step.version : this.commit();
  }
  canUndo() { return this.undoStack.length > 0; }
  canRedo() { return this.redoStack.length > 0; }
  // an open step that has not changed anything yet is simply dropped
  dropIdlePending() {
    if (this.pending && this.app.doc.version === this.pending.version) this.pending = null;
    return !this.pending;
  }
  undo() {
    if (!this.dropIdlePending() || !this.undoStack.length) return; // never under an edit in progress
    const doc=historyDocument(this.undoStack.at(-1));
    this.retain(this.redoStack,this.snapshot());
    this.redoMarks.push(this.marks.pop());
    this.undoStack.pop();
    this.app.replaceDoc(doc, true);
    this.app.onDocChanged?.('undo');
  }
  redo() {
    if (!this.dropIdlePending() || !this.redoStack.length) return;
    const doc=historyDocument(this.redoStack.at(-1));
    this.retain(this.undoStack,this.snapshot());
    this.marks.push(this.redoMarks.pop());
    this.redoStack.pop();
    this.app.replaceDoc(doc, true);
    this.app.onDocChanged?.('redo');
  }
  clear() {
    // Opening a file may reuse an untitled tab and this History object.
    // Neither whole-table values nor selection trials belong to the new file.
    this.worksheetDrafts = this.worksheetScopes = this.hidden = null;
    this.undoStack.length = this.redoStack.length = this.marks.length = this.redoMarks.length = 0;
    this.baseMark = this.savedMark = ++this.serial;
    this.pending = null;
  }
}

export function docBounds(doc) {
  const pts = [];
  for (const a of doc.atoms.values()) pts.push(a);
  for (const t of doc.texts.values()) pts.push(t);
  for (const r of doc.arrows.values()) pts.push({ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 });
  for (const g of doc.graphics.values()) pts.push(...graphicPoints(g));
  return pts.length ? bboxOfPoints(pts) : null;
}
