import { tr, listSep } from './i18n.js';
// Export pipelines: SVG, PDF, EMF, PNG and TIFF (with physical DPI), MOL/SDF, CDXML/CDX, SMILES.

import { exportRecord } from './identity.js';
import {sceneFor,exportGeometry} from './svg-export.js';
export {sceneFor,exportGeometry,makeSvg,MIN_WIDTH_CM,MAX_WIDTH_CM,PNG_MAX_SIDE} from './svg-export.js';
import { svgDocument } from './svgout.js';
import { itemsToEmf } from './emf.js';
import { docToCdxml } from './cdxml.js';
import { cdxmlToCdx } from './cdx.js';
import { outlineDisplay,svgWithFont } from './svg-outline.js';
import { itemsToPdf } from './pdf.js';
import { encodeTiff } from './tiff.js';
import { backend } from './backend.js';
import {smilesFileLine} from './smiles-record.js';
import {cxSmiles} from './cxsmiles.js';
import { docToMolfile, identifiers } from './io.js';
import { isSdfSeparator, sdfValueLine, sdfTaggedHeader, sdfNumberedHeader } from './molfile.js';
import { recordPtGeometry, touchesPtGeometry, geometryExportReason, geometryOwnershipReason } from './pt-geometry.js';
import { requireFullDeclarations, recordDeclaration, declarationExportReason } from './record-declarations.js';
import { fieldKey, fieldValue, fragmentMetadata } from './model.js';
import { crc32 } from './util.js';
import { conflictingSolvateRecord, solvateConflictReason } from './solvate.js';

// which objects to export: the selection or everything
export function exportScope(app, useSelection = true) {
  const ed = app.editor;
  const doc = app.doc;
  if (useSelection && ed.hasSelection()) {
    const atoms = ed.selectedAtomIds();
    const bonds = new Set(doc.bondsWithin(atoms).map((b) => b.id));
    const texts = doc.outputTextIds(atoms, ed.sel.texts, ed.sel.arrows);
    const omitted = [...ed.sel.texts].filter((id) => !texts.has(id));
    return { atoms, bonds, texts, arrows: new Set(ed.sel.arrows), graphics: doc.graphicsWith(atoms, ed.sel.graphics), partial: true, omitted };
  }
  return { atoms: new Set(doc.atoms.keys()), bonds: new Set(doc.bonds.keys()), texts: new Set(doc.texts.keys()), arrows: new Set(doc.arrows.keys()), graphics: new Set(doc.graphics.keys()), partial: false };
}
// nothing that could be drawn or written
export const emptyScope = (only) => !only.atoms.size && !only.texts.size && !only.arrows.size && !only.graphics?.size;

export async function outlinedSvg(doc,only,opts={}){
  const scene=sceneFor(svgWithFont(doc,opts.svgFont),only,opts);
  if(!scene.bbox)return null;
  const input=scene.items;
  const fonts=opts.fonts||(input.some(it=>it.t==='text')?backend.fonts():null);
  const {items,bbox}=await outlineDisplay(input,scene.bbox,fonts);
  const g=exportGeometry(bbox,opts);
  const svg=svgDocument(items,bbox,{margin:g.margin,outputScale:g.outputScale,background:opts.background||null,title:'OpenDraw',groupObjects:true});
  return {svg,geometry:g};
}

export function makeEmf(doc, only, opts = {}) {
  const sc = sceneFor(doc, only, opts);
  if (!sc.bbox) return null;
  const g = exportGeometry(sc.bbox, opts);
  return itemsToEmf(sc.items, sc.bbox, { margin:g.margin, outputScale:g.outputScale });
}

// A glyph may require a bitmap when access to system fonts or embedding
// is restricted, even if a local application can show the character.
export function pdfFontNotice({missing,fallback}){
  if(!missing)return '';
  if(fallback?.limited>0 && Number.isFinite(fallback.minDpi)){
    const dpi=Math.round(fallback.minDpi);
    return missing===1 ? tr('PDF 中有一个字符以图像保存，分辨率为 {0} dpi。',dpi)
      : tr('PDF 中有 {0} 个字符以图像保存，最低分辨率为 {1} dpi。',missing,dpi);
  }
  return missing===1 ? tr('有一个字符未能嵌入字体，已按图像写入 PDF。')
    : tr('有 {0} 个字符未能嵌入字体，已按图像写入 PDF。',missing);
}
export async function makePdf(doc, only, opts = {}) {
  const sc = sceneFor(doc, only, opts);
  if (!sc.bbox) return null;
  const g = exportGeometry(sc.bbox, opts);
  return itemsToPdf(sc.items, sc.bbox, { margin:g.margin, outputScale:g.outputScale, background:opts.background || null, title:opts.title || 'OpenDraw', creator:opts.creator || 'OpenDraw', fonts:backend.fonts() });
}

// Pictures in pixels, drawn by the browser. `use` gets the finished canvas.
async function rasterize(doc, only, opts, use) {
  const sc = sceneFor(doc, only, opts);
  if (!sc.bbox) return null;
  const g = exportGeometry(sc.bbox, opts);
  const { margin, scale } = g;
  const W = g.pxW, H = g.pxH;
  const svg = svgDocument(sc.items, sc.bbox, { margin, background: opts.background || null, pixelWidth: W, pixelHeight: H });
  const img = new Image();
  img.decoding = 'sync';
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error(tr('PNG 渲染失败'))); img.src = url; });
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(tr('无法创建 PNG 画布，请降低导出分辨率'));
    if (opts.background) { ctx.fillStyle = opts.background; ctx.fillRect(0, 0, W, H); }
    ctx.drawImage(img, 0, 0, W, H);
    return { ...await use(canvas, ctx, scale * 72), width: W, height: H, dpi: Math.round(scale * 72), capped: g.capped, wCm: g.wCm, hCm: g.hCm };
  } finally {
    canvas.width = canvas.height = 0;
  }
}
export const makePng = (doc, only, opts = {}) => rasterize(doc, only, opts, async (canvas, ctx, dpi) => {
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  if (!blob) throw new Error(tr('PNG 编码失败，请降低导出分辨率'));
  return { png: withDpi(new Uint8Array(await blob.arrayBuffer()), dpi) };
});
// (on white: few programs show a transparent TIFF as one)
export const makeTiff = (doc, only, opts = {}) => rasterize(doc, only, { ...opts, background: '#ffffff' }, async (canvas, ctx, dpi) =>
  ({ tiff: encodeTiff(canvas.width, canvas.height, dpi, (y, n) => ctx.getImageData(0, y, canvas.width, n).data) }));

// insert/replace a pHYs chunk so Office and Photoshop know the physical size
export function withDpi(png, dpi) {
  const ppm = Math.round(dpi / 0.0254);
  const chunks = [];
  let o = 8;
  while (o < png.length) {
    const len = (png[o] << 24 | png[o + 1] << 16 | png[o + 2] << 8 | png[o + 3]) >>> 0;
    const type = String.fromCharCode(png[o + 4], png[o + 5], png[o + 6], png[o + 7]);
    chunks.push({ type, start: o, end: o + 12 + len });
    o += 12 + len;
  }
  const phys = new Uint8Array(21);
  const dv = new DataView(phys.buffer);
  dv.setUint32(0, 9);
  phys.set([0x70, 0x48, 0x59, 0x73], 4); // 'pHYs'
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  phys[16] = 1;
  dv.setUint32(17, crc32(phys, 4, 17));
  const parts = [png.subarray(0, 8)];
  for (const c of chunks) {
    if (c.type === 'pHYs') continue;
    parts.push(png.subarray(c.start, c.end));
    if (c.type === 'IHDR') parts.push(phys);
  }
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let k = 0;
  for (const p of parts) { out.set(p, k); k += p.length; }
  return out;
}

// Bond styles MOL / SDF have no code for (only wedge, hashed wedge and wavy
// have one): written as plain single bonds. The .chemdoc file keeps them, and
// CDXML writes them.
export const MOL_LOST_STYLES = { bold: '粗键', hash: '平行虚键', dash: '虚线键' };
export function molStyleLosses(doc, only) {
  const ids = only ? only.atoms : new Set(doc.atoms.keys());
  const n = {};
  for (const b of doc.bondsWithin(ids instanceof Set ? ids : new Set(ids))) if (MOL_LOST_STYLES[b.stereo]) n[b.stereo] = (n[b.stereo] || 0) + 1;
  return n;
}
// "粗键 2 根、虚线键 1 根", or '' when nothing is lost
export function styleLossText(n) {
  return Object.keys(MOL_LOST_STYLES).filter((k) => n[k]).map((k) => tr('{0} {1} 根', tr(MOL_LOST_STYLES[k]), n[k])).join(listSep());
}

export {openStereoGroupChecks,stereoGroupNote} from './stereo-export.js';

// the one record a set of atoms belongs to, if they all belong to the same one
export function singleRecord(doc, atomIds) {
  const groups = doc.recordGroups(atomIds);
  return groups.length === 1 && groups[0].rec != null ? doc.records.get(groups[0].rec) : null;
}

export function makeMol(doc, only, opts = {}) {
  const ids = only ? [...only.atoms] : null;
  const rec = singleRecord(doc, ids);
  const whole = rec && ids && ids.length < doc.atoms.size ? new Set(doc.recordAtoms(rec.id)) : null;
  const complete = !whole || (ids.length === whole.size && ids.every((id) => whole.has(id)));
  const name = complete ? exportRecord(doc, rec).name : '';
  const r = docToMolfile(doc, ids, { name, version: opts.version, atomData:opts.atomData===true });
  return r.molblock;
}

// how many records an export left something out of because it is out of
// date. fmt: 'mol' writes the name of a single record only, 'smi' names,
// 'sdf' names and fields.
export function staleInExport(doc, only, fmt = 'sdf') {
  const ids = only ? [...only.atoms] : null;
  if (fmt === 'mol') return exportRecord(doc, singleRecord(doc, ids)).nameDropped ? 1 : 0;
  return doc.recordGroups(ids).filter((g) => {
    if (g.rec == null) return false;
    const ex = exportRecord(doc, doc.records.get(g.rec));
    return ex.nameDropped || (fmt === 'sdf' && ex.fieldsDropped);
  }).length;
}

// SDF entries. by 'record': a molecule record (salt, mixture, named entry read
// from a file) is one entry with its name and data fields; structures that
// belong to no record are one entry each. Partial records retain annotations.
export function sdfEntries(doc, only, by = 'record') {
  const ids = only ? [...only.atoms] : null;
  const whole = ids && ids.length < doc.atoms.size ? doc.recordAtomSets() : null;
  const out = [];
  for (const g of doc.recordGroups(ids)) {
    const rec = g.rec != null ? doc.records.get(g.rec) : null;
    const entries = by === 'fragment' ? g.frags : [g.frags.flat()];
    const members = whole?.get(g.rec);
    for (const atoms of entries) {
      const complete = entries.length === 1 && (!whole ||
        (members && atoms.length === members.size && atoms.every((id) => members.has(id))));
      const meta = complete ? exportRecord(doc, rec) : fragmentMetadata(rec);
      out.push({ atoms, name: meta.name, props: meta.props, rec });
    }
  }
  return out;
}

function sdfData(props) {
  let s = '';
  for (const [k, v] of props || []) {
    const key = fieldKey(k);
    if (!key) continue;
    // a blank line ends a value, "$$$$" ends the record and "> <…>" starts a
    // new item: keep all three out of value lines
    // Preserve ordinary comparisons such as >0.01 or > 5 mg/L verbatim.
    const val = fieldValue(v).split('\n').filter(sdfValueLine).map((l) =>
      (isSdfSeparator(l) || sdfTaggedHeader(l) || sdfNumberedHeader(l) ? ' ' + l : l)).join('\n');
    s += `> <${key}>\n${val ? val + '\n' : ''}\n`;
  }
  return s;
}

// The dialog must not predict a successful split when the writer would
// reject it for dropping a required declaration.
function checkSdfEntry(doc, e) {
  requireFullDeclarations(doc,e.atoms);
  if (touchesPtGeometry(doc, e.atoms, true)) throw new Error(tr(geometryOwnershipReason));
  const geometry = recordPtGeometry(e.rec);
  if (geometry && !recordPtGeometry({props: e.props})) throw new Error(tr(geometryExportReason));
  const declared = recordDeclaration(e.rec);
  if (declared && !recordDeclaration({props:e.props})) throw new Error(tr(declarationExportReason));
  return !!(geometry || declared);
}

function sdfMolBlock(doc, e, version, incidentBonds, atomData=false) {
  const geometryInRecord = checkSdfEntry(doc, e);
  return docToMolfile(doc, e.atoms, { name:e.name, version, geometryInRecord, incidentBonds, atomData }).molblock;
}

// Forced V2000 can fail only after abbreviation and hydrogen expansion. Use
// the writer's actual checks, indexing bonds once for multi-record previews.
export function checkSdfPreview(doc, entries, version, atomData=false) {
  if (version !== 'V2000'&&!atomData) {
    for (const e of entries) checkSdfEntry(doc, e);
    return;
  }
  const bonds = new Map();
  if (entries.length > 1) {
    const owners = new Map();
    for (const e of entries) {
      const group = [];
      bonds.set(e, group);
      for (const id of e.atoms) owners.set(id, group);
    }
    for (const b of doc.bonds.values()) {
      const a = owners.get(b.a), z = owners.get(b.b);
      a?.push(b);
      if (z !== a) z?.push(b);
    }
  }
  for (const e of entries) sdfMolBlock(doc, e, version, bonds.get(e),atomData);
}

export function makeSdf(doc, only, opts = {}) {
  if (conflictingSolvateRecord(doc, only ? only.atoms : doc.atoms.keys())) throw new Error(tr(solvateConflictReason));
  return sdfEntries(doc, only, opts.by || 'record')
    .map(e => sdfMolBlock(doc, e, opts.version, undefined, opts.atomData===true) + sdfData(e.props) + '$$$$\n').join('');
}

export function makeCdxml(doc, only,options) { return docToCdxml(doc, only,options); }
export function makeCdx(doc, only,options) { return cdxmlToCdx(docToCdxml(doc, only,options)); }

function requiredSmiles(doc, atoms) {
  const id = identifiers(doc, atoms, { lite: true });
  if (id?.reason) throw new Error(id.reason);
  if (id?.squarePlanar) throw new Error(tr(geometryExportReason));
  if (id?.declared) throw new Error(tr(declarationExportReason));
  if (!id?.smiles) throw new Error(tr('无法生成保留当前结构及其立体信息的 SMILES。请使用 MOL 或 SDF 保存结构。'));
  return id.smiles;
}

// one line: every structure joined with "." (clipboard)
export function makeSmiles(doc, only) {
  const frags = doc.fragments(only ? [...only.atoms] : null);
  return frags.map((f) => requiredSmiles(doc, f)).join('.');
}

// SMILES file: one line per molecule record / structure, followed by its name
export function makeSmilesFile(doc, only, {cx=false}={}) {
  return sdfEntries(doc, only, 'record').map(e=>{
    const part=cx?cxSmiles(doc,e.atoms):requiredSmiles(doc,e.atoms);
    return smilesFileLine(part,e.name);
  }).join('\n');
}
