// Export pipelines: SVG, PNG (with physical DPI), EMF, MOL/SDF, CDXML, SMILES.

import { exportRecord } from './identity.js';
import { buildScene } from './render.js';
import { svgDocument } from './svgout.js';
import { itemsToEmf } from './emf.js';
import { docToCdxml } from './cdxml.js';
import { docToMolfile, identifiers } from './io.js';
import { isSdfSeparator } from './molfile.js';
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
    return { atoms, bonds, texts, arrows: new Set(ed.sel.arrows), partial: true, omitted };
  }
  return { atoms: new Set(doc.atoms.keys()), bonds: new Set(doc.bonds.keys()), texts: new Set(doc.texts.keys()), arrows: new Set(doc.arrows.keys()), partial: false };
}

export function sceneFor(doc, only, opts = {}) {
  return buildScene(doc, { only, mono: opts.mono });
}

export function makeSvg(doc, only, opts = {}) {
  const sc = sceneFor(doc, only, opts);
  if (!sc.bbox) return null;
  return svgDocument(sc.items, sc.bbox, { margin: opts.margin ?? 2, background: opts.background || null, title: 'OpenDraw' });
}

export function makeEmf(doc, only, opts = {}) {
  const sc = sceneFor(doc, only, opts);
  if (!sc.bbox) return null;
  return itemsToEmf(sc.items, sc.bbox, { margin: opts.margin ?? 2 });
}

export const PNG_MAX_SIDE = 12000;

// physical and pixel size of an export (PNG: the longest side is capped, which
// lowers the effective dpi of very large pictures)
export function exportGeometry(bbox, opts = {}) {
  if (!bbox) return null;
  const margin = opts.margin ?? 2;
  const wPt = bbox.x2 - bbox.x1 + 2 * margin;
  const hPt = bbox.y2 - bbox.y1 + 2 * margin;
  const dpi = opts.dpi || 600;
  let scale = dpi / 72;
  const capped = wPt * scale > PNG_MAX_SIDE || hPt * scale > PNG_MAX_SIDE;
  if (capped) scale = PNG_MAX_SIDE / Math.max(wPt, hPt);
  return {
    margin, wPt, hPt, wCm: wPt / 72 * 2.54, hCm: hPt / 72 * 2.54, scale,
    pxW: Math.max(1, Math.round(wPt * scale)), pxH: Math.max(1, Math.round(hPt * scale)),
    dpi: scale * 72, requestedDpi: dpi, capped,
  };
}

// PNG via the browser rasteriser
export async function makePng(doc, only, opts = {}) {
  const sc = sceneFor(doc, only, opts);
  if (!sc.bbox) return null;
  const g = exportGeometry(sc.bbox, opts);
  const { margin, scale } = g;
  const W = g.pxW, H = g.pxH;
  const svg = svgDocument(sc.items, sc.bbox, { margin, background: opts.background || null, pixelWidth: W, pixelHeight: H });
  const img = new Image();
  img.decoding = 'sync';
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('PNG 渲染失败')); img.src = url; });
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建 PNG 画布，请降低导出分辨率');
    if (opts.background) { ctx.fillStyle = opts.background; ctx.fillRect(0, 0, W, H); }
    ctx.drawImage(img, 0, 0, W, H);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) throw new Error('PNG 编码失败，请降低导出分辨率');
    const buf = new Uint8Array(await blob.arrayBuffer());
    return { png: withDpi(buf, (scale * 72)), width: W, height: H, dpi: Math.round(scale * 72), capped: g.capped, wCm: g.wCm, hCm: g.hCm };
  } finally {
    canvas.width = canvas.height = 0;
  }
}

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
// CDXML (export only) writes them.
export const MOL_LOST_STYLES = { bold: '粗键', hash: '平行虚键', dash: '虚线键' };
export function molStyleLosses(doc, only) {
  const ids = only ? only.atoms : new Set(doc.atoms.keys());
  const n = {};
  for (const b of doc.bondsWithin(ids instanceof Set ? ids : new Set(ids))) if (MOL_LOST_STYLES[b.stereo]) n[b.stereo] = (n[b.stereo] || 0) + 1;
  return n;
}
// "粗键 2 根、虚线键 1 根", or '' when nothing is lost
export function styleLossText(n) {
  return Object.keys(MOL_LOST_STYLES).filter((k) => n[k]).map((k) => `${MOL_LOST_STYLES[k]} ${n[k]} 根`).join('、');
}

// Structures in scope whose import noted enhanced stereo groups (AND / OR)
// this program did not keep, not yet marked checked, and that still carry one
// of those stereocentres with its wedge in scope: their wedges would be read as
// absolute configuration. (A part without those centres, or with the wedges
// removed, has nothing to misread.)
export function openStereoGroupChecks(doc, only, { includeChecked = false } = {}) {
  const inAtoms = only ? only.atoms : null;
  const inBonds = only ? only.bonds : null;
  const wedged = new Set();
  for (const b of doc.bonds.values()) {
    // (the narrow end is the centre; a wedge drawn the other way round counts too)
    if ((b.stereo === 'wedge' || b.stereo === 'hashw') && (!inBonds || inBonds.has(b.id))) { wedged.add(b.a); wedged.add(b.b); }
  }
  let n = 0;
  for (const ck of doc.checks.values()) {
    if ((!includeChecked && ck.done) || !ck.items.some((it) => it.kind === 'stereo-groups' && !it.retained)) continue;
    if ((ck.focus || []).some((id) => wedged.has(id) && doc.atoms.get(id)?.chk === ck.id && (!inAtoms || inAtoms.has(id)))) n++;
  }
  return n;
}
export const stereoGroupNote = (n) => `${n > 1 ? `${n} 个结构` : '有 1 个结构'}导入时带有相对 / 不确定构型分组，本程序未保留；当前结构输出会把楔键当作绝对构型。标为已核对不恢复这些分组。`;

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
  const r = docToMolfile(doc, ids, { name, version: opts.version });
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
    const val = fieldValue(v).split('\n').filter((l) => l.trim() !== '').map((l) => (isSdfSeparator(l) || l.startsWith('>') ? ' ' + l : l)).join('\n');
    s += `> <${key}>\n${val ? val + '\n' : ''}\n`;
  }
  return s;
}

// The dialog must not predict a successful split when the writer would
// reject it for dropping a required declaration.
function checkSdfEntry(doc, e) {
  requireFullDeclarations(doc,e.atoms);
  if (touchesPtGeometry(doc, e.atoms, true)) throw new Error(geometryOwnershipReason);
  const geometry = recordPtGeometry(e.rec);
  if (geometry && !recordPtGeometry({props: e.props})) throw new Error(geometryExportReason);
  const declared = recordDeclaration(e.rec);
  if (declared && !recordDeclaration({props:e.props})) throw new Error(declarationExportReason);
  return !!(geometry || declared);
}

function sdfMolBlock(doc, e, version, incidentBonds) {
  const geometryInRecord = checkSdfEntry(doc, e);
  return docToMolfile(doc, e.atoms, { name:e.name, version, geometryInRecord, incidentBonds }).molblock;
}

// Forced V2000 can fail only after abbreviation and hydrogen expansion. Use
// the writer's actual checks, indexing bonds once for multi-record previews.
export function checkSdfPreview(doc, entries, version) {
  if (version !== 'V2000') {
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
  for (const e of entries) sdfMolBlock(doc, e, version, bonds.get(e));
}

export function makeSdf(doc, only, opts = {}) {
  if (conflictingSolvateRecord(doc, only ? only.atoms : doc.atoms.keys())) throw new Error(solvateConflictReason);
  return sdfEntries(doc, only, opts.by || 'record')
    .map(e => sdfMolBlock(doc, e, opts.version) + sdfData(e.props) + '$$$$\n').join('');
}

export function makeCdxml(doc, only) { return docToCdxml(doc, only); }

function requiredSmiles(doc, atoms) {
  const id = identifiers(doc, atoms, { lite: true });
  if (id?.reason) throw new Error(id.reason);
  if (id?.squarePlanar) throw new Error(geometryExportReason);
  if (id?.declared) throw new Error(declarationExportReason);
  if (!id?.smiles) throw new Error('无法生成保留当前结构及其立体信息的 SMILES。请使用 MOL 或 SDF 保存结构。');
  return id.smiles;
}

// one line: every structure joined with "." (clipboard)
export function makeSmiles(doc, only) {
  const frags = doc.fragments(only ? [...only.atoms] : null);
  return frags.map((f) => requiredSmiles(doc, f)).join('.');
}

// SMILES file: one line per molecule record / structure, followed by its name
export function makeSmilesFile(doc, only) {
  return sdfEntries(doc, only, 'record').map((e) =>
    requiredSmiles(doc, e.atoms) + (e.name ? ' ' + e.name : '')).join('\n');
}
