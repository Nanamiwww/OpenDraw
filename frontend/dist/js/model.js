// Document model: atoms, bonds, free text and arrows. Coordinates are in
// points (pt), y axis pointing down.

import { defaultStyle, makeStyle, safeFontName } from './styles.js';
import { normalizeTextRuns } from './text-runs.js';
export { normalizeTextRuns };
import { median, bboxOfPoints, deepClone } from './util.js';
import { isElement, MAX_ISO, MAX_ATOM_CHARGE, MAX_ATOM_H } from './elements.js';
import { isSolvateField, parseSolvate, conflictingSolvateRecord, solvateConflictReason } from './solvate.js';
import { isDeclarationField, requireFullDeclarations } from './record-declarations.js';
import { isPtGeometryField, copiedPtDeclarations, isGeometryCentre, ptGeometryAt } from './pt-geometry.js';

export const FORMAT = 'StructureStudio'; // document format id, unchanged by the rename to OpenDraw
export const FORMAT_VERSION = 1;

// ('either': a double bond of unknown cis / trans, drawn crossed; the others
// belong to single bonds)
export const BOND_STEREO = ['', 'wedge', 'hashw', 'hash', 'wavy', 'bold', 'dash', 'either'];
export function definiteWedge(b) { return b.order === 1 && (b.stereo === 'wedge' || b.stereo === 'hashw'); }
const DBL = ['auto', 'center', 'left', 'right'];
const ARROW_KINDS = ['arrow', 'equil', 'resonance', 'retro', 'curved', 'fishhook', 'noreact', 'dashed'];
const SID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7 ? v : null);
const int = (v, lo, hi, dflt, real = false) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return dflt;
  const x = real ? v : Math.round(v);
  return Math.min(hi, Math.max(lo, x));
};
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : v == null ? null : null);

function cleanTextFormat(text,t) {
  const out={};
  const font=safeFontName(t.font,'');
  if (font) out.font=font;
  if (typeof t.color==='string' && COLOR_RE.test(t.color)) out.color=t.color;
  if (typeof t.lineHeight==='number' && Number.isFinite(t.lineHeight) && t.lineHeight>0) out.lineHeight=int(t.lineHeight,0.5,5,1.22,true);
  if (typeof t.maxWidth==='number' && Number.isFinite(t.maxWidth) && t.maxWidth>0) out.maxWidth=int(t.maxWidth,1,10000,1,true);
  if (typeof t.rotation==='number' && Number.isFinite(t.rotation) && t.rotation%360) out.rotation=t.rotation%360;
  const runs=normalizeTextRuns(text,t.runs);
  if (runs.length) out.runs=runs;
  return out;
}

// molecule records (one SDF entry: name + data fields, possibly several
// disconnected pieces such as a salt)
export const MAX_RECORDS = 20000;
export const MAX_FIELDS = 500; // data fields per record
export const MAX_RECORD_NAME = 500, MAX_KEY = 100, MAX_VALUE = 100000;
export const MAX_ATOM_LABEL = 200;
// import checks: what a file import could only guess or could not keep
export const CHECK_KINDS = ['nh-guess', 'rdkit-kekule', '3d', 'sgroups', 'stereo-groups'];
const MAX_CHECKS = 20000;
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
      const item = { kind: it.kind, text: typeof it.text === 'string' ? it.text.replace(CTRL_RE, '').slice(0, 300) : '' };
      if (it.kind === 'stereo-groups' && it.retained === true) item.retained = true;
      items.push(item);
    }
  }
  const focus = Array.isArray(c.focus) ? c.focus.filter((v) => Number.isSafeInteger(v) && v > 0).slice(0, 5000) : [];
  const t = typeof c.t === 'number' && Number.isFinite(c.t) && c.t > 0 && c.t < 1e14 ? c.t : 0;
  return { id: c.id, src: typeof c.src === 'string' ? c.src.replace(CTRL_RE, '').slice(0, 260) : '', t, items, focus, done: c.done === true };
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

// Imported documents can use sparse ids right up to MAX_SAFE_INTEGER.
// Wrap to the first free positive id, never round the next one into a collision.
function nextFreeId(candidate, ...maps) {
  let id = Number.isSafeInteger(candidate) && candidate > 0 ? candidate : 1;
  while (maps.some(map => map.has(id))) id = id === Number.MAX_SAFE_INTEGER ? 1 : id + 1;
  return id;
}

export class Doc {
  constructor() {
    this.atoms = new Map();
    this.bonds = new Map();
    this.texts = new Map();
    this.arrows = new Map();
    this.arrowCaptions = new Set();
    // id -> {id, name, props: [[key, value], ...], src?}; atoms point here via `rec`
    this.records = new Map();
    // import checks: id -> {id, src, t, items: [{kind, text}], focus: [atom ids], done};
    // the imported atoms point here via `chk`
    this.checks = new Map();
    this.nextId = 1;
    this.style = defaultStyle();
    this.styles = Object.create(null); // per-object style overrides: sid -> style
    this.settings = { atomColors: false, showTerminalMethyl: false, showCarbonLabels: false, showStereo: false, showAtomNumbers: false };
    this.version = 0;
    this.chemVersion = 0;
    this._adj = null;
  }

  newId() {
    const id = nextFreeId(this.nextId, this.atoms, this.bonds, this.texts, this.arrows);
    this.nextId = id === Number.MAX_SAFE_INTEGER ? 1 : id + 1;
    return id;
  }
  syncArrowCaptions() {
    for (const id of this.arrowCaptions) {
      const t=this.texts.get(id), anchor=t?.arrowAnchor, arrow=this.arrows.get(anchor?.id);
      if (!arrow) {
        if(t)delete t.arrowAnchor;
        this.arrowCaptions.delete(id);
        continue;
      }
      const dx=arrow.x2-arrow.x1,dy=arrow.y2-arrow.y1,length=Math.hypot(dx,dy)||1;
      const side=(anchor.side==='above'?-1:1)*(dx<0?-1:1);
      const size=t.size||this.styleOf(t).captionSize;
      t.x=(arrow.x1+arrow.x2)/2-side*dy/length*size*1.5;
      t.y=(arrow.y1+arrow.y2)/2+side*dx/length*size*1.5-size*0.5;
    }
  }
  touch() { this.syncArrowCaptions(); this._adj = null; this.chemVersion = ++this.version; }
  touchGeometry() { this.syncArrowCaptions(); this.version++; }

  outgoingWedges(id) {
    return this.bondIdsOf(id).map(bid => this.bonds.get(bid)).filter(b => b.a === id && definiteWedge(b));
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
    for (const id of centers) {
      const a = this.atoms.get(id);
      if (a?.mdlRelative && !this.outgoingWedges(id).length) delete a.mdlRelative;
    }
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
    });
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

  // merge atom `src` into `dst` (bonds re-pointed; duplicates dropped)
  mergeAtom(src, dst) {
    if (src === dst) return { ok: true, changed: false };
    const s = this.atoms.get(src);
    const d = this.atoms.get(dst);
    if (!s || !d) return { ok: false, reason: '合并原子不存在' };
    // Decide chemical properties before touching atoms, bonds or adjacency.
    // A plain C may serve as the drawing placeholder for a heteroatom, but
    // an annotated carbon is a specific atom (13C must not become 13N).
    const plainC = (a) => a.el === 'C' && !a.label && !a.iso && !a.charge && !a.rad && a.hc == null;
    if (s.el !== d.el && !plainC(s) && !plainC(d)) return { ok: false, reason: '原子元素冲突，无法合并' };
    const merged = { el: plainC(d) ? s.el : d.el };
    if (s.mdlRelative && d.mdlRelative && s.mdlRelative !== d.mdlRelative) return { ok: false, reason: '原子立体分组冲突，无法合并' };
    if (s.mdlRelative || d.mdlRelative) merged.mdlRelative = s.mdlRelative || d.mdlRelative;
    if (s.mdlChiral || d.mdlChiral) merged.mdlChiral = true;
    for (const [key, absent, text] of [['label', null, '标签'], ['iso', 0, '同位素'], ['charge', 0, '电荷'], ['rad', 0, '自由基'], ['hc', null, '固定氢']]) {
      const a = s[key] ?? absent, b = d[key] ?? absent;
      const missing = (x) => x === absent || (key === 'label' && x === '');
      if (!missing(a) && !missing(b) && a !== b) return { ok: false, reason: `原子${text}冲突，无法合并` };
      merged[key] = missing(b) ? a : b;
    }
    const touchedBonds = [...new Set([...this.bondIdsOf(src), ...this.bondIdsOf(dst)])];
    const centers = this.relativeWedgeCenters(touchedBonds.map(id => this.bonds.get(id)));
    if (centers.has(src) && !d.mdlRelative) centers.add(dst);
    if (s.mdlRelative && !centers.has(src)) centers.delete(dst);
    for (const bid of [...this.bondIdsOf(src)]) {
      const b = this.bonds.get(bid);
      const o = b.a === src ? b.b : b.a;
      this.bonds.delete(bid);
      this._adj = null;
      if (o === dst) continue;
      const ex = this.bondBetween(o, dst);
      if (ex) {
        // duplicate bond: keep the higher order and any stereo mark / style it carried
        if (b.order > ex.order) {
          ex.order = b.order; ex.stereo = '';
          if (b.order === 9) { ex.a = b.a === src ? dst : b.a; ex.b = b.b === src ? dst : b.b; }
        }
        if (!ex.stereo && b.stereo && ex.order === 1) {
          ex.a = b.a === src ? dst : b.a;
          ex.b = b.b === src ? dst : b.b;
          ex.stereo = b.stereo;
        }
        if (!ex.sid && b.sid) ex.sid = b.sid;
        continue;
      }
      const nb = { ...b, a: b.a === src ? dst : b.a, b: b.b === src ? dst : b.b };
      this.bonds.set(nb.id, nb);
      this._adj = null;
    }
    Object.assign(d, merged);
    if (s.cshow || d.cshow) d.cshow = true;
    if (!d.sid && s.sid) d.sid = s.sid;
    this.atoms.delete(src);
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

  ensureStyle(style) {
    // register a style object for per-object use; returns sid
    for (const [sid, s] of Object.entries(this.styles)) {
      if (s.id === style.id && JSON.stringify(s) === JSON.stringify(style)) return sid;
    }
    let sid = style.id || 'style';
    let i = 1;
    while (this.styles[sid]) sid = `${style.id || 'style'}-${++i}`;
    this.styles[sid] = makeStyle(style);
    this.styles[sid].name = style.name;
    return sid;
  }

  pruneStyles() {
    const used = new Set();
    for (const m of [this.atoms, this.bonds, this.texts, this.arrows]) for (const o of m.values()) if (o.sid) used.add(o.sid);
    for (const sid of Object.keys(this.styles)) if (!used.has(sid)) delete this.styles[sid];
  }

  // ---------- texts & arrows ----------
  addText(x, y, text, props = {}) {
    const { id: _ignored, font, color, runs, lineHeight, maxWidth, rotation, ...rest } = props;
    const t = { size: null, align: 'left', chem: true, bold: false, italic: false, ...rest, ...cleanTextFormat(text,props), x, y, text, id: this.newId() };
    if (this.arrows.has(t.arrowAnchor?.id) && ['above','below'].includes(t.arrowAnchor.side)) this.arrowCaptions.add(t.id);
    else delete t.arrowAnchor;
    this.texts.set(t.id, t);
    this.touch();
    return t;
  }

  addArrow(x1, y1, x2, y2, props = {}) {
    const { id: _ignored, ...rest } = props;
    const a = { kind: 'arrow', curv: 0, ...rest, x1, y1, x2, y2, id: this.newId() };
    this.arrows.set(a.id, a);
    this.touch();
    return a;
  }

  isEmpty() { return !this.atoms.size && !this.texts.size && !this.arrows.size; }

  // ---------- molecule records ----------
  // returns null once the document holds MAX_RECORDS records
  addRecord(name = '', props = []) {
    if (this.records.size >= MAX_RECORDS) return null;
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
  toJSON() {
    return {
      format: FORMAT,
      version: FORMAT_VERSION,
      style: this.style,
      styles: { ...this.styles },
      settings: this.settings,
      nextId: this.nextId,
      atoms: [...this.atoms.values()],
      bonds: [...this.bonds.values()],
      texts: [...this.texts.values()],
      arrows: [...this.arrows.values()],
      records: this.usedRecords(),
      checks: this.usedChecks(),
    };
  }

  // Documents and clipboard fragments may come from anywhere: rebuild every
  // object from known fields only, with numbers checked and ids made unique.
  static fromJSON(o) {
    const d = new Doc();
    if (!o || typeof o !== 'object') return d;
    // Unversioned clipboard fragments and legacy drawings remain readable.
    // Never strip unfamiliar fields from a newer native document on Ctrl+S.
    if ((o.format === FORMAT || o.format === FORMAT+'.Fragment') && Object.hasOwn(o, 'version') &&
        (!Number.isSafeInteger(o.version) || o.version < 0 || o.version > FORMAT_VERSION)) {
      throw new Error('不支持此文档格式版本。请使用创建该文档的版本或更新版 OpenDraw 打开');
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
    const sidOf = (v) => (typeof v === 'string' && d.styles[v] ? v : undefined);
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
      if (src) rec.src = src;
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
        throw new Error(`原子 ${a.id} 的形式电荷无效。请输入 −${MAX_ATOM_CHARGE} 至 +${MAX_ATOM_CHARGE} 的整数`);
      if (a.hc != null && (!Number.isInteger(a.hc) || a.hc < 0 || a.hc > MAX_ATOM_H))
        throw new Error(`原子 ${a.id} 的显式氢数无效。请输入 0 至 ${MAX_ATOM_H} 的整数`);
      if (a.rad != null && ![0,1,2].includes(a.rad)) throw new Error(`原子 ${a.id} 的自由基标记无效`);
      if (a.iso != null && (!Number.isInteger(a.iso) || a.iso < 0)) throw new Error(`原子 ${a.id} 的质量数无效`);
      if ((typeof a.label === 'string' && a.label.length > MAX_ATOM_LABEL) ||
          (!a.label && typeof a.el === 'string' && a.el.length > MAX_ATOM_LABEL))
        throw new Error(`原子 ${a.id} 的标签超过 ${MAX_ATOM_LABEL} 个字符。请缩短标签或改用独立文字`);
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
      const sid = sidOf(b.sid); if (sid) bd.sid = sid;
      const key = bd.a < bd.b ? `${bd.a}-${bd.b}` : `${bd.b}-${bd.a}`;
      if (bkeys.has(key)) continue;
      bkeys.add(key);
      take(d.bonds, b, bd);
    }
    for (const t of list(o.texts)) {
      const x = num(t.x), y = num(t.y);
      if (x == null || y == null) continue;
      const tx = { x, y, text: str(t.text, 100000) || '', size: t.size == null ? null : int(t.size, 2, 400, null, true), align: ['left', 'center', 'right'].includes(t.align) ? t.align : 'left', chem: t.chem !== false, bold: t.bold === true, italic: t.italic === true };
      Object.assign(tx,cleanTextFormat(tx.text,t));
      if (Number.isSafeInteger(t.arrowAnchor?.id) && ['above','below'].includes(t.arrowAnchor.side)) tx.arrowAnchor={id:t.arrowAnchor.id,side:t.arrowAnchor.side};
      const sid = sidOf(t.sid); if (sid) tx.sid = sid;
      const gen = cleanGen(t.gen); if (gen) tx.gen = gen;
      take(d.texts, t, tx);
    }
    for (const r of list(o.arrows)) {
      const c = [r.x1, r.y1, r.x2, r.y2].map(num);
      if (c.some((v) => v == null)) continue;
      const ar = { x1: c[0], y1: c[1], x2: c[2], y2: c[3], kind: ARROW_KINDS.includes(r.kind) ? r.kind : 'arrow', curv: num(r.curv) == null ? 0 : Math.max(-1.5, Math.min(1.5, num(r.curv))) };
      if (typeof r.color === 'string' && COLOR_RE.test(r.color)) ar.color = r.color;
      if (ar.kind === 'fishhook' && !ar.curv && r.flatHeadRight === true) ar.flatHeadRight = true;
      const sid = sidOf(r.sid); if (sid) ar.sid = sid;
      take(d.arrows, r, ar);
    }
    let maxId = 0;
    for (const id of used) maxId = Math.max(maxId, id);
    d.nextId = nextFreeId(Math.max(Number.isSafeInteger(o.nextId) ? o.nextId : 1, maxId + 1), used);
    for (const [map, obj] of later) { obj.id = d.newId(); map.set(obj.id, obj); }
    for (const t of d.texts.values()) if(t.arrowAnchor)d.arrowCaptions.add(t.id);
    const groups = new Map();
    for (const a of d.atoms.values()) if (a.mdlRelative) a.mdlRelative = remapStereoGroup(groups, a.mdlRelative, a.id);
    d.touch();
    return d;
  }

  clone() { return Doc.fromJSON(deepClone(this.toJSON())); }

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

  // Extract a sub-document (fragment clipboard) for the given item keys.
  extract(sel) {
    const atomIds = new Set(sel.atoms || []);
    if (atomIds.size && atomIds.size < this.atoms.size && conflictingSolvateRecord(this, atomIds, { partialTransfer: true }))
      throw new Error(solvateConflictReason);
    const keepGeometry = copiedPtDeclarations(this, atomIds);
    requireFullDeclarations(this,atomIds);
    // bonds whose both ends are included
    const bonds = [];
    for (const b of this.bonds.values()) if (atomIds.has(b.a) && atomIds.has(b.b)) bonds.push(deepClone(b));
    const atoms = [...atomIds].map((i) => deepClone(this.atoms.get(i))).filter(Boolean);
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
      return deepClone(copy);
    }).filter(Boolean);
    const chkIds = new Set(atoms.map((a) => a.chk).filter((c) => c != null));
    const out = {
      format: FORMAT + '.Fragment', version: FORMAT_VERSION,
      style: this.style, styles: this.styles,
      atoms,
      bonds,
      texts: [...this.outputTextIds(atomIds, sel.texts, sel.arrows)].map((id) => this.texts.get(id)).filter(Boolean).map(deepClone),
      arrows: (sel.arrows || []).map((i) => deepClone(this.arrows.get(i))).filter(Boolean),
      records,
      checks: [...chkIds].map((c) => this.checks.get(c)).filter(Boolean).map(deepClone),
    };
    return out;
  }

  // Insert a fragment (from extract / clipboard) with an offset; returns new ids.
  insertFragment(frag, dx = 0, dy = 0, opts = {}) {
    const map = new Map();
    const res = { atoms: [], bonds: [], texts: [], arrows: [] };
    const sidMap = Object.create(null);
    const mapSid = (sid) => {
      if (!sid) return undefined;
      if (sidMap[sid] !== undefined) return sidMap[sid];
      const st = frag.styles && Object.hasOwn(frag.styles, sid) ? frag.styles[sid] : undefined;
      sidMap[sid] = st ? this.ensureStyle(st) : undefined;
      return sidMap[sid];
    };
    // when pasting between documents with different styles keep the source look
    let fragSid;
    if (opts.keepSourceStyle && frag.style && JSON.stringify(makeStyle(frag.style)) !== JSON.stringify(makeStyle(this.style))) {
      fragSid = this.ensureStyle(frag.style);
    }
    // pasted records become new records (a copy is a separate entry)
    const recMap = new Map();
    const mapRec = (rid) => {
      if (rid == null || opts.records === false) return undefined;
      if (!recMap.has(rid)) {
        const src = (frag.records || []).find((r) => r && r.id === rid);
        const nr = src ? this.addRecord(src.name, src.props) : null;
        const ns = nr && cleanSrc(src.src);
        if (ns) nr.src = ns; // a copy is the same structure: its identity goes along
        recMap.set(rid, nr?.id);
      }
      return recMap.get(rid);
    };
    // import checks travel with copies too (the copy is just as unverified)
    const chkMap = new Map();
    const mapChk = (cid) => {
      if (cid == null || opts.checks === false) return undefined;
      if (!chkMap.has(cid)) {
        const src = (frag.checks || []).find((c) => c && c.id === cid);
        let nc;
        if (src) {
          const ck = cleanCheck(src);
          nc = ck.items.length ? this.addCheck(ck.src, ck.items) : null;
          if (nc) { nc.t = ck.t; nc.done = ck.done; nc._focus = ck.focus; }
        }
        chkMap.set(cid, nc || null);
      }
      return chkMap.get(cid)?.id;
    };
    const stereoGroups = new Map();
    for (const a of frag.atoms || []) {
      const na = this.addAtom(a.x + dx, a.y + dy, a);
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
      const nb = this.addBond(A, B, { order: b.order, stereo: b.stereo, dbl: b.dbl });
      if (nb) {
        const sid = b.sid ? mapSid(b.sid) : fragSid;
        if (sid) nb.sid = sid;
        // preserve wedge direction
        if (nb.a !== A) { const t = nb.a; nb.a = nb.b; nb.b = t; }
        res.bonds.push(nb.id);
      }
    }
    const arrowMap = new Map();
    for (const r of frag.arrows || []) {
      const nr = this.addArrow(r.x1 + dx, r.y1 + dy, r.x2 + dx, r.y2 + dy, r);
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
      delete nt.gen;
      if (gen) nt.gen = { ...gen, atoms: gen.atoms.map((id) => map.get(id)) };
      res.texts.push(nt.id);
    }
    this.touch();
    return res;
  }
}

// ---------- undo / redo ----------
export class History {
  constructor(app) {
    this.app = app;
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
    this.undoStack = before.undo; this.redoStack = before.redo;
    this.marks = before.marks; this.redoMarks = before.redoMarks; this.baseMark = before.baseMark;
    this.app.replaceDoc(Doc.fromJSON(JSON.parse(s)), true);
    this.app.onDocChanged?.('undo');
  }
  snapshot() { return JSON.stringify(this.app.doc.toJSON()); }
  begin() {
    if (this.pending) return;
    this.pending = { snap: this.snapshot(), version: this.app.doc.version, chemVersion: this.app.doc.chemVersion };
  }
  commit() {
    if (!this.pending) return false;
    const p = this.pending;
    this.pending = null;
    if (this.app.doc.version === p.version) return false;
    this.undoStack.push(p.snap);
    this.marks.push(++this.serial);
    if (this.undoStack.length > this.limit) { this.undoStack.shift(); this.baseMark = this.marks.shift(); }
    this.redoStack.length = 0;
    this.redoMarks.length = 0;
    this.app.onDocChanged?.('edit');
    return true;
  }
  cancel(checkContents = false) {
    if (!this.pending) return;
    const p = this.pending;
    this.pending = null;
    if (this.app.doc.version !== p.version || (checkContents && this.snapshot() !== p.snap)) {
      const restored = Doc.fromJSON(JSON.parse(p.snap));
      restored.version = p.version;
      restored.chemVersion = p.chemVersion;
      this.app.replaceDoc(restored, true);
    }
  }
  // convenience wrapper
  run(fn) {
    const outer = this.pending;
    this.pending = null;
    this.begin();
    const step = this.pending;
    try { fn(); }
    catch (err) { this.cancel(true); throw err; }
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
    this.redoStack.push(this.snapshot());
    this.redoMarks.push(this.marks.pop());
    const s = this.undoStack.pop();
    this.app.replaceDoc(Doc.fromJSON(JSON.parse(s)), true);
    this.app.onDocChanged?.('undo');
  }
  redo() {
    if (!this.dropIdlePending() || !this.redoStack.length) return;
    this.undoStack.push(this.snapshot());
    this.marks.push(this.redoMarks.pop());
    const s = this.redoStack.pop();
    this.app.replaceDoc(Doc.fromJSON(JSON.parse(s)), true);
    this.app.onDocChanged?.('redo');
  }
  clear() {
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
  return pts.length ? bboxOfPoints(pts) : null;
}
