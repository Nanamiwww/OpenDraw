// Interactive canvas: view transform, hit testing, tools, selection and
// direct-manipulation editing.

import { buildScene, doublePlacement, arrowControl, labelShown } from './render.js';
import { itemsToSvg } from './svgout.js';
import { analyze } from './chem.js';
import { v, DEG, snapAngle, pointSegDist, PX_PER_PT, normAngle, inBox, clamp } from './util.js';
import {
  newBondAngle, chainPoints, chainCount, chainFirstSign, ringAt, ringOnBond, ringOnAtom, polygonThrough,
  tplOnEmpty, tplAlongDirection, tplOnBond, tplFusion, tplAtomPlain, mergeTemplate, freeDirection, MERGE_TOL, circumradius, defaultRingStart,
} from './layout.js';
import { applyLabel, labelEditText } from './io.js';
import { resolveAbbr } from './abbrev.js';
import { metrics } from './styles.js';
import { atomsBox, layoutUnits, alignUnits, distributeUnits } from './arrange.js';
import { escapeHtml } from './util.js';
import { nameStale } from './identity.js';
import { reflowTransformedNames } from './name-layout.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const ACCENT = '#1f6fc5';
const WARN = '#d4540f';

export const BOND_TOOLS = {
  single: { order: 1, stereo: '' }, double: { order: 2, stereo: '' }, triple: { order: 3, stereo: '' },
  dative: { order: 9, stereo: '' },
  wedge: { order: 1, stereo: 'wedge' }, hashw: { order: 1, stereo: 'hashw' }, hash: { order: 1, stereo: 'hash' },
  wavy: { order: 1, stereo: 'wavy' }, bold: { order: 1, stereo: 'bold' }, dash: { order: 1, stereo: 'dash' },
  either: { order: 2, stereo: 'either' }, // a double bond of unknown cis / trans (crossed)
};

function el(tag, attrs = {}) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, val] of Object.entries(attrs)) e.setAttribute(k, val);
  return e;
}

// Where an annotation (atom number, R/S label) goes around an atom: the
// direction farthest from its bonds, preferring the outside of rings and
// keeping clear of `avoid` (a direction another annotation already takes).
function annotDirection(doc, aid, rings, avoid) {
  const a = doc.atoms.get(aid);
  const nb = doc.neighbors(aid).map(({ atom }) => Math.atan2(atom.y - a.y, atom.x - a.x));
  const inward = [];
  for (const ri of rings?.byAtom?.get(aid) || []) {
    const c = rings.list[ri].center;
    const d = Math.hypot(c.x - a.x, c.y - a.y);
    if (d > 1e-6) inward.push(Math.atan2(c.y - a.y, c.x - a.x));
  }
  const avoidAng = avoid ? Math.atan2(avoid.y, avoid.x) : null;
  const gap = (p, q) => { const d = Math.abs(normAngle(p - q)); return Math.min(d, 2 * Math.PI - d); };
  let best = null, bestScore = -Infinity;
  for (let k = 0; k < 24; k++) {
    // start at "up-right" so isolated atoms and ties land in the usual place
    const t = -Math.PI / 4 + k * Math.PI / 12;
    let score = nb.length ? Math.min(...nb.map((b) => gap(t, b))) : Math.PI;
    for (const r of inward) if (gap(t, r) < Math.PI / 3) score -= 0.6;
    if (avoidAng != null) { const g = gap(t, avoidAng); if (g < Math.PI / 3) score -= 1.2 * (1 - g / (Math.PI / 3)) + 0.3; }
    if (score > bestScore + 1e-6) { bestScore = score; best = t; }
  }
  return { x: Math.cos(best), y: Math.sin(best) };
}

// even-odd rule
function pointInPolygon(q, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > q.y) !== (b.y > q.y) && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export class Editor {
  constructor(app, host) {
    this.app = app;
    this.host = host;
    this.zoom = 2;
    this.pan = { x: 0, y: 0 };
    this.tool = { kind: 'bond', variant: 'single' };
    this.sel = { atoms: new Set(), bonds: new Set(), texts: new Set(), arrows: new Set() };
    this.hover = null;
    this.drag = null;
    this.preview = null;
    this.mouseDoc = null;
    this.spaceDown = false;
    this.editing = null;
    this.renderPending = false;
    this.overlayPending = false;
    this.scene = null;
    this.onSelectionChange = null;
    this.onViewChange = null;
    this.onHoverChange = null;

    this.svg = el('svg', { class: 'canvas-svg', tabindex: '-1' });
    this.viewport = el('g');
    this.bgLayer = el('g', { class: 'layer-bg' });
    this.sceneLayer = el('g', { class: 'layer-scene' });
    this.overLayer = el('g', { class: 'layer-over' });
    this.screenLayer = el('g', { class: 'layer-screen' });
    this.viewport.append(this.bgLayer, this.sceneLayer, this.overLayer);
    this.svg.append(this.viewport, this.screenLayer);
    host.append(this.svg);

    this.bindEvents();
    new ResizeObserver(() => { this.updateTransform(); this.renderOverlay(); }).observe(host);
  }

  get doc() { return this.app.doc; }
  get history() { return this.app.history; }
  get style() { return this.doc.style; }
  get bl() { return this.doc.style.bondLength; }
  // px per pt on screen
  get zpx() { return this.zoom * PX_PER_PT; }

  // ---------------------------------------------------------------- view
  updateTransform() {
    this.viewport.setAttribute('transform', `translate(${this.pan.x} ${this.pan.y}) scale(${this.zpx})`);
    this.onViewChange?.();
  }

  toDoc(sx, sy) { return { x: (sx - this.pan.x) / this.zpx, y: (sy - this.pan.y) / this.zpx }; }
  toScreen(p) { return { x: p.x * this.zpx + this.pan.x, y: p.y * this.zpx + this.pan.y }; }

  eventDoc(e) {
    const r = this.svg.getBoundingClientRect();
    return this.toDoc(e.clientX - r.left, e.clientY - r.top);
  }

  // The canvas extends underneath the floating inspector. Automatic placement
  // uses the unobscured full-height area; pointer coordinates remain unchanged.
  viewRectScreen() {
    const r = this.svg.getBoundingClientRect();
    const panel = document.getElementById('inspectorFloat')?.getBoundingClientRect();
    const width = panel?.width > 0 && panel.bottom > r.top && panel.top < r.bottom
      ? Math.max(1, Math.min(r.width, panel.left - r.left - 12)) : r.width;
    return { width, height: r.height };
  }

  setZoom(z, anchor = null) {
    z = clamp(z, 0.25, 16);
    const r = this.viewRectScreen();
    const a = anchor || { x: r.width / 2, y: r.height / 2 };
    const d = this.toDoc(a.x, a.y);
    this.zoom = z;
    this.pan.x = a.x - d.x * this.zpx;
    this.pan.y = a.y - d.y * this.zpx;
    this.updateTransform();
    this.renderOverlay();
  }

  zoomBy(f, anchor) { this.setZoom(this.zoom * f, anchor); }

  // comfortable default: a bond about 36 px on screen
  comfortableZoom() { return clamp(36 / (this.bl * PX_PER_PT), 0.5, 8); }

  centerOn(p) {
    const r = this.viewRectScreen();
    this.pan.x = r.width / 2 - p.x * this.zpx;
    this.pan.y = r.height / 2 - p.y * this.zpx;
    this.updateTransform();
  }

  fit(padding = 40) {
    const sc = this.currentScene();
    const b = sc.bbox;
    const r = this.viewRectScreen();
    if (!b || !r.width) { this.zoom = this.comfortableZoom(); this.centerOn({ x: 0, y: 0 }); return; }
    const w = Math.max(b.x2 - b.x1, this.bl * 2), h = Math.max(b.y2 - b.y1, this.bl * 2);
    const z = Math.min((r.width - 2 * padding) / (w * PX_PER_PT), (r.height - 2 * padding) / (h * PX_PER_PT));
    this.zoom = clamp(Math.min(z, this.comfortableZoom() * 1.6), 0.25, 16);
    this.centerOn({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 });
    this.renderOverlay();
  }

  viewCenterDoc() {
    const r = this.viewRectScreen();
    return this.toDoc(r.width / 2, r.height / 2);
  }

  // visible part of the drawing (doc units), inset by `marginPx` screen pixels
  viewRectDoc(marginPx = 0) {
    const r = this.viewRectScreen();
    if (!r.width || !r.height) return null;
    const a = this.toDoc(marginPx, marginPx), b = this.toDoc(r.width - marginPx, r.height - marginPx);
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  }

  // scroll (or zoom out, if it does not fit) so that box b is in view
  revealBox(b, marginPx = 24) {
    const r = this.viewRectScreen();
    if (!b || !r.width || !r.height) return;
    const w = (b.x2 - b.x1) * this.zpx, h = (b.y2 - b.y1) * this.zpx;
    if (w > r.width - 2 * marginPx || h > r.height - 2 * marginPx) {
      const z = Math.min((r.width - 2 * marginPx) / Math.max(1e-6, (b.x2 - b.x1) * PX_PER_PT), (r.height - 2 * marginPx) / Math.max(1e-6, (b.y2 - b.y1) * PX_PER_PT));
      this.zoom = clamp(Math.min(z, this.zoom), 0.25, 16);
      this.centerOn({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 });
      this.renderOverlay();
      return;
    }
    const p = this.toScreen({ x: b.x1, y: b.y1 }), q = this.toScreen({ x: b.x2, y: b.y2 });
    let dx = 0, dy = 0;
    if (p.x < marginPx) dx = marginPx - p.x; else if (q.x > r.width - marginPx) dx = r.width - marginPx - q.x;
    if (p.y < marginPx) dy = marginPx - p.y; else if (q.y > r.height - marginPx) dy = r.height - marginPx - q.y;
    if (!dx && !dy) return;
    this.pan.x += dx; this.pan.y += dy;
    this.updateTransform();
    this.renderOverlay();
  }

  // ---------------------------------------------------------------- render
  requestRender() {
    if (this.renderPending) return;
    this.renderPending = true;
    requestAnimationFrame(() => { this.renderPending = false; this.render(); });
  }

  requestOverlay() {
    if (this.overlayPending || this.renderPending) return;
    this.overlayPending = true;
    requestAnimationFrame(() => { this.overlayPending = false; this.renderOverlay(); });
  }

  render() {
    const opts = {};
    if (this.editing?.type === 'atom') opts.hideLabel = this.editing.id;
    if (this.editing?.type === 'text') opts.hideText = this.editing.id;
    this.scene = buildScene(this.doc, opts);
    this.scene.doc = this.doc;
    this.scene.version = this.doc.version;
    this.sceneLayer.innerHTML = itemsToSvg(this.scene.items);
    this.renderOverlay();
  }

  // scene matching the document as it is now (the drawn one may lag a frame behind)
  currentScene() {
    const sc = this.scene;
    if (sc && sc.doc === this.doc && sc.version === this.doc.version) return sc;
    return buildScene(this.doc);
  }

  renderOverlay() {
    if (!this.scene) return;
    const o = [];
    const z = this.zpx;
    const doc = this.doc;
    const an = analyze(doc);
    const bl = this.bl;
    const px = (n) => n / z; // screen px → doc units
    // valence warnings
    for (const [id, rec] of an.info) {
      if (!rec.err) continue;
      const a = doc.atoms.get(id);
      const L = this.scene.labels.get(id);
      if (L && !L.hidden && L.box) {
        const b = L.box;
        o.push(`<rect x="${b.x1 - px(2)}" y="${b.y1 - px(2)}" width="${b.x2 - b.x1 + px(4)}" height="${b.y2 - b.y1 + px(4)}" rx="${px(2)}" fill="none" stroke="${WARN}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`);
      } else {
        o.push(`<circle cx="${a.x}" cy="${a.y}" r="${bl * 0.22}" fill="none" stroke="${WARN}" stroke-width="1.2" stroke-dasharray="3 2" vector-effect="non-scaling-stroke"/>`);
      }
    }
    // selection: whole structures are shown by the selection frame alone (one
    // frame, no tint on every atom); atoms and bonds of a part get the tint,
    // and so does everything when something not selected lies in the frame
    const selFill = 'rgba(31,111,197,0.22)';
    const whole = this.selectionFramed() ? this.selectionView().whole : null;
    for (const bid of this.sel.bonds) {
      const b = doc.bonds.get(bid); if (!b) continue;
      if (whole && whole.has(b.a) && whole.has(b.b)) continue;
      const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
      o.push(`<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${selFill}" stroke-width="${Math.max(bl * 0.3, px(8))}" stroke-linecap="round"/>`);
    }
    for (const aid of this.sel.atoms) {
      const a = doc.atoms.get(aid); if (!a) continue;
      if (whole && whole.has(aid)) continue;
      o.push(`<circle cx="${a.x}" cy="${a.y}" r="${Math.max(bl * 0.2, px(5))}" fill="${selFill}"/>`);
    }
    for (const tid of this.sel.texts) {
      const g = this.scene.textGeom.get(tid); if (!g) continue;
      const b = g.box;
      o.push(`<rect x="${b.x1 - px(3)}" y="${b.y1 - px(3)}" width="${b.x2 - b.x1 + px(6)}" height="${b.y2 - b.y1 + px(6)}" fill="${selFill}" stroke="${ACCENT}" stroke-width="1" vector-effect="non-scaling-stroke"/>`);
    }
    for (const rid of this.sel.arrows) {
      const r = doc.arrows.get(rid); if (!r) continue;
      o.push(this.arrowPathSvg(r, selFill, Math.max(bl * 0.3, px(8))));
      for (const p of [{ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 }]) o.push(`<circle cx="${p.x}" cy="${p.y}" r="${px(4.5)}" fill="#fff" stroke="${ACCENT}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`);
      if (r.kind === 'curved' || r.kind === 'fishhook') {
        const c = arrowControl(r);
        const mid = { x: 0.25 * r.x1 + 0.5 * c.x + 0.25 * r.x2, y: 0.25 * r.y1 + 0.5 * c.y + 0.25 * r.y2 };
        o.push(`<rect x="${mid.x - px(4)}" y="${mid.y - px(4)}" width="${px(8)}" height="${px(8)}" fill="${ACCENT}" stroke="#fff" stroke-width="1" vector-effect="non-scaling-stroke"/>`);
      }
    }
    // hover
    const h = this.hover;
    if (h && !this.drag) {
      const hov = 'rgba(31,111,197,0.35)';
      if (h.type === 'atom') {
        const a = doc.atoms.get(h.id);
        if (a) o.push(`<circle cx="${a.x}" cy="${a.y}" r="${Math.max(bl * 0.26, px(7))}" fill="rgba(31,111,197,0.12)" stroke="${ACCENT}" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`);
      } else if (h.type === 'bond') {
        const b = doc.bonds.get(h.id);
        if (b) {
          const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
          o.push(`<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${hov}" stroke-width="${Math.max(bl * 0.26, px(8))}" stroke-linecap="round"/>`);
        }
      } else if (h.type === 'text') {
        const g = this.scene.textGeom.get(h.id);
        if (g) o.push(`<rect x="${g.box.x1 - px(3)}" y="${g.box.y1 - px(3)}" width="${g.box.x2 - g.box.x1 + px(6)}" height="${g.box.y2 - g.box.y1 + px(6)}" fill="none" stroke="${ACCENT}" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`);
      } else if (h.type === 'arrow') {
        const r = doc.arrows.get(h.id);
        if (r) o.push(this.arrowPathSvg(r, hov, Math.max(bl * 0.24, px(7))));
      }
    }
    // import checks of the selected structures: the atoms they concern
    // (guessed N–H, atoms of dropped S-groups)
    if (doc.checks.size && this.hasSelection()) {
      const seen = new Set();
      for (const id of this.selectedAtomIds()) {
        const c = doc.atoms.get(id)?.chk;
        if (c == null || seen.has(c)) continue;
        seen.add(c);
        const ck = doc.checks.get(c);
        if (!ck || ck.done) continue;
        for (const fid of ck.focus) {
          const a = doc.atoms.get(fid);
          if (a && a.chk === c) o.push(`<circle cx="${a.x}" cy="${a.y}" r="${Math.max(bl * 0.42, px(10))}" fill="none" stroke="${WARN}" stroke-width="1.6" stroke-dasharray="4 2.5" vector-effect="non-scaling-stroke"/>`);
        }
      }
    }
    // generated names whose structure has changed since (or is gone): a
    // dashed underline, on screen only (see identity.js nameStale)
    for (const t of doc.texts.values()) {
      if (!t.gen || (this.editing?.type === 'text' && this.editing.id === t.id)) continue;
      const g = this.scene.textGeom.get(t.id);
      if (!g || !nameStale(doc, t)) continue;
      const y = g.box.y2 + px(2.5);
      o.push(`<line class="name-stale" x1="${g.box.x1}" y1="${y}" x2="${g.box.x2}" y2="${y}" stroke="${WARN}" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`);
    }
    // molecule records the selection belongs to: outline + name
    // (drawn in screen space by renderScreenOverlay: fixed-size crisp label)
    this.recOutlines = this.hasSelection() && doc.records.size && !this.drag ? this.recordOutlines() : null;
    // previews
    if (this.preview) o.push(this.previewSvg(this.preview));
    // atom numbers
    // (MOL order, as in an exported file: for NMR assignments). Each number
    // sits in the widest free angle around its atom, outside the atom's label,
    // away from ring interiors and from the atom's R/S label.
    const rings = (doc.settings.showAtomNumbers || doc.settings.showStereo) ? analyze(doc).rings : null;
    const stDir = new Map();
    if (doc.settings.showStereo && this.app.stereoLabels) {
      for (const aid of this.app.stereoLabels.atoms.keys()) if (doc.atoms.has(aid)) stDir.set(aid, annotDirection(doc, aid, rings, null));
    }
    if (doc.settings.showAtomNumbers) {
      const sc = this.scene || this.currentScene();
      let i = 1;
      for (const a of doc.atoms.values()) {
        const d = annotDirection(doc, a.id, rings, stDir.get(a.id));
        const L = sc?.labels?.get(a.id);
        let r = bl * 0.3;
        if (L && !L.hidden && L.box) {
          const ex = (lo, hi, p0, dv) => (dv > 1e-6 ? (hi - p0) / dv : dv < -1e-6 ? (lo - p0) / dv : Infinity);
          r = Math.max(r, Math.min(ex(L.box.x1, L.box.x2, a.x, d.x), ex(L.box.y1, L.box.y2, a.y, d.y)) + px(7));
        }
        o.push(`<text x="${a.x + d.x * r}" y="${a.y + d.y * r + px(3.5)}" font-size="${px(10)}" text-anchor="middle" fill="#5d6a77" font-family="Segoe UI, sans-serif">${i++}</text>`);
      }
    }
    if (doc.settings.showStereo && this.app.stereoLabels) {
      for (const [aid, lab] of this.app.stereoLabels.atoms) {
        const a = doc.atoms.get(aid); if (!a) continue;
        const dir = stDir.get(aid);
        o.push(`<text x="${a.x + dir.x * bl * 0.42}" y="${a.y + dir.y * bl * 0.42 + px(4)}" font-size="${px(11)}" text-anchor="middle" fill="#8a3ffc" font-style="italic" font-family="Segoe UI, sans-serif">${lab}</text>`);
      }
      for (const [bid, lab] of this.app.stereoLabels.bonds) {
        const b = doc.bonds.get(bid); if (!b) continue;
        const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
        const m = v.mid(A, B), n = v.perp(v.norm(v.sub(B, A)));
        o.push(`<text x="${m.x + n.x * bl * 0.45}" y="${m.y + n.y * bl * 0.45 + px(4)}" font-size="${px(11)}" text-anchor="middle" fill="#8a3ffc" font-style="italic" font-family="Segoe UI, sans-serif">${lab}</text>`);
      }
    }
    this.overLayer.innerHTML = o.join('');
    this.renderScreenOverlay();
  }

  // the selection gets a frame (with the rotation handle): more than one object, select tool
  selectionFramed() {
    return this.tool.kind === 'select' && this.hasSelection() && this.drag?.kind !== 'rubber' && this.drag?.kind !== 'lasso' &&
      this.sel.atoms.size + this.sel.texts.size + this.sel.arrows.size > 1;
  }

  // What the overlay shows of the selection, kept while the drawing and the
  // selection stay as they are: the frame (around labels too) and the atoms
  // shown by it alone (null: every selected atom gets its tint).
  selectionView() {
    const s = this.sel, doc = this.doc;
    const sig = (set) => { let n = 0, sum = 0, x = 0; for (const id of set) { n++; sum += id; x = (x ^ Math.imul(id, 2654435761)) >>> 0; } return `${n}.${sum}.${x}`; };
    const key = `${doc.version}|${sig(s.atoms)}|${sig(s.bonds)}|${sig(s.texts)}|${sig(s.arrows)}`;
    const v = this._selView;
    if (v && v.key === key && v.scene === this.scene) return v;
    const box = this.frameBox();
    let whole = this.wholeSelectedAtoms();
    if (box && this.othersInside(box)) whole = null;
    this._selView = { key, scene: this.scene, box, whole };
    return this._selView;
  }

  // the box around the selection with atom labels and text as drawn
  frameBox() {
    const atoms = [...this.selectedAtomIds()];
    let box = atoms.length && this.scene ? atomsBox(this.doc, this.scene, atoms) : null;
    const base = this.selectionBox();
    if (!box) return base;
    if (base) box = { x1: Math.min(box.x1, base.x1), y1: Math.min(box.y1, base.y1), x2: Math.max(box.x2, base.x2), y2: Math.max(box.y2, base.y2) };
    return box;
  }

  // a point (screen) on the frame drawn round the selection or inside it
  inSelectionFrame(sp) {
    if (!this.selectionFramed()) return false;
    const bb = this.selectionView().box;
    if (!bb) return false;
    const a = this.toScreen({ x: bb.x1, y: bb.y1 }), b = this.toScreen({ x: bb.x2, y: bb.y2 });
    const pad = 8 + 4; // (the frame is drawn 8 px out; its edge can be grabbed)
    return sp.x >= a.x - pad && sp.x <= b.x + pad && sp.y >= a.y - pad && sp.y <= b.y + pad;
  }

  // something not selected (an atom, a text, an arrow) lies in the box
  othersInside(b) {
    const doc = this.doc, sel = this.selectedAtomIds();
    const hit = (x1, y1, x2, y2) => x2 >= b.x1 && x1 <= b.x2 && y2 >= b.y1 && y1 <= b.y2;
    for (const a of doc.atoms.values()) if (!sel.has(a.id) && hit(a.x, a.y, a.x, a.y)) return true;
    for (const [tid, g] of this.scene?.textGeom || []) if (!this.sel.texts.has(tid) && g.box && hit(g.box.x1, g.box.y1, g.box.x2, g.box.y2)) return true;
    for (const r of doc.arrows.values()) if (!this.sel.arrows.has(r.id) && hit(Math.min(r.x1, r.x2), Math.min(r.y1, r.y2), Math.max(r.x1, r.x2), Math.max(r.y1, r.y2))) return true;
    return false;
  }

  // selected atoms whose whole structure is selected (no bond leads from them
  // to an atom left out)
  wholeSelectedAtoms() {
    const doc = this.doc, sel = this.sel.atoms;
    const adj = new Map();
    const partial = [];
    for (const b of doc.bonds.values()) {
      const ia = sel.has(b.a), ib = sel.has(b.b);
      if (ia && ib) {
        if (!adj.has(b.a)) adj.set(b.a, []);
        if (!adj.has(b.b)) adj.set(b.b, []);
        adj.get(b.a).push(b.b); adj.get(b.b).push(b.a);
      } else if (ia) partial.push(b.a);
      else if (ib) partial.push(b.b);
    }
    const out = new Set(sel);
    const stack = partial.filter((id) => out.delete(id));
    while (stack.length) {
      const id = stack.pop();
      for (const n of adj.get(id) || []) if (out.delete(n)) stack.push(n);
    }
    return out;
  }

  // molecule records the selection touches: drawn box (doc units) and name –
  // only where it tells something the frame does not: a record of several
  // structures (a salt), or one that needs checking
  recordOutlines() {
    const doc = this.doc;
    const recs = new Set();
    for (const id of this.selectedAtomIds()) {
      const r = doc.atoms.get(id)?.rec;
      if (r != null && doc.records.has(r)) recs.add(r);
    }
    if (recs.size > 6) return null; // a selection over many records: outlines would only clutter
    const out = [];
    for (const r of recs) {
      const frags = doc.recordFragments(r);
      if (!frags.length) continue;
      const box = atomsBox(doc, this.scene, frags.flat());
      if (!box) continue;
      const name = doc.records.get(r).name || '未命名记录';
      // a structure that also holds atoms of other records: exported as this one only
      const others = [...new Set(doc.mixedRecords(frags.flat()).flatMap((m) => m.others))];
      const also = others.length ? ` · 需核对：还连着${others.slice(0, 2).map((o) => `「${(doc.records.get(o).name || '未命名记录').slice(0, 20)}」`).join('、')}${others.length > 2 ? ' 等' : ''}` : '';
      if (frags.length < 2 && !also) continue; // the name is in the panel on the right
      out.push({ box, label: (name.length > 40 ? name.slice(0, 39) + '…' : name) + (frags.length > 1 ? ` · ${frags.length} 个结构` : '') + also, warn: !!also });
    }
    return out;
  }

  // ---------------------------------------------------------------- align / distribute
  layoutUnitsOfSelection() {
    return layoutUnits(this.doc, this.currentScene(), { atoms: this.selectedAtomIds(), texts: this.sel.texts, arrows: this.sel.arrows });
  }

  alignSelection(mode) {
    const units = this.layoutUnitsOfSelection();
    if (units.length < 2) { this.app.ui?.toast('至少选中两个对象', 'err'); return; }
    this.begin();
    if (alignUnits(this.doc, units, mode)) this.doc.touch(); // already aligned: no undo step
    this.commit();
  }

  distributeSelection(axis) {
    const units = this.layoutUnitsOfSelection();
    if (units.length < 3) { this.app.ui?.toast('等距分布至少要选中三个对象', 'err'); return; }
    this.begin();
    if (distributeUnits(this.doc, units, axis)) this.doc.touch();
    this.commit();
  }

  arrowPathSvg(r, stroke, w) {
    if (r.kind === 'curved' || r.kind === 'fishhook') {
      const c = arrowControl(r);
      return `<path d="M${r.x1} ${r.y1} Q${c.x} ${c.y} ${r.x2} ${r.y2}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
    }
    return `<line x1="${r.x1}" y1="${r.y1}" x2="${r.x2}" y2="${r.y2}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
  }

  previewSvg(p) {
    const o = [];
    const w = 1.6;
    const col = 'rgba(31,111,197,0.75)';
    const line = (a, b) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    if (p.lines) for (const [a, b] of p.lines) o.push(line(a, b));
    if (p.bond) o.push(this.previewBondSvg(p.bond, col, line));
    if (p.dots) for (const d of p.dots) o.push(`<circle cx="${d.x}" cy="${d.y}" r="${3 / this.zpx}" fill="${col}"/>`);
    if (p.target) o.push(`<circle cx="${p.target.x}" cy="${p.target.y}" r="${this.bl * 0.28}" fill="none" stroke="${ACCENT}" stroke-width="2" vector-effect="non-scaling-stroke"/>`);
    if (p.label) {
      o.push(`<text x="${p.label.at.x}" y="${p.label.at.y}" font-size="${12 / this.zpx}" fill="${ACCENT}" font-family="Segoe UI, sans-serif" font-weight="600">${p.label.text}</text>`);
    }
    return o.join('');
  }

  // The bond a bond tool is about to draw, in the preview colour: double,
  // triple, crossed, wedge, hashed … as it will be (a double bond centred:
  // its side is settled once drawn). bd: { a, b, order, stereo, bl, sp, bold, hash }
  previewBondSvg(bd, col, line) {
    const { a, b, sp } = bd;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (!(L > 0)) return '';
    const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy, ny = ux;
    const off = (q, k) => ({ x: q.x + nx * k, y: q.y + ny * k });
    const at = (s) => ({ x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s });
    const pts = (list) => list.map((q) => `${q.x},${q.y}`).join(' ');
    if (bd.order === 9) {
      const head = Math.min(bd.bl * 0.23, L * 0.4), back = at(1 - head / L);
      return line(a, b) + line(off(back, head * 0.42), b) + line(off(back, -head * 0.42), b);
    }
    // (filled shapes at least a few screen pixels wide, as the lines are)
    const half = Math.max(bd.bold / 2, 2.2 / this.zpx);
    const st = bd.stereo || '';
    if (bd.order === 2 && st === 'either') return line(off(a, sp / 2), off(b, -sp / 2)) + line(off(a, -sp / 2), off(b, sp / 2));
    if (bd.order === 2) return line(off(a, sp / 2), off(b, sp / 2)) + line(off(a, -sp / 2), off(b, -sp / 2));
    if (bd.order === 3) return line(a, b) + line(off(a, sp), off(b, sp)) + line(off(a, -sp), off(b, -sp));
    if (st === 'wedge') return `<polygon points="${pts([a, off(b, half), off(b, -half)])}" fill="${col}" stroke="${col}" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    if (st === 'hashw' || st === 'hash') {
      const n = Math.max(3, Math.round(L / Math.max(bd.hash, 3.5 / this.zpx)));
      const o = [];
      for (let i = st === 'hashw' ? 1 : 0; i <= n; i++) {
        const q = at(i / n), h = st === 'hashw' ? half * (i / n) : half;
        o.push(line(off(q, h), off(q, -h)));
      }
      return o.join('');
    }
    if (st === 'wavy') {
      const waves = Math.max(4, Math.round(L / (bd.bl * 0.14))), amp = Math.max(bd.bl * 0.065, 2 / this.zpx), steps = waves * 8;
      const q = [];
      for (let i = 0; i <= steps; i++) { const s = i / steps; q.push(off(at(s), Math.sin(s * waves * Math.PI) * amp)); }
      return `<polyline points="${pts(q)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    }
    if (st === 'bold') return `<polygon points="${pts([off(a, half), off(b, half), off(b, -half), off(a, -half)])}" fill="${col}"/>`;
    // (dashes as long as the drawn ones: the dash pattern of a non-scaling stroke is in screen pixels)
    if (st === 'dash') return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="1.6" stroke-dasharray="${(bd.bl * 0.11 * this.zpx).toFixed(2)} ${(bd.bl * 0.08 * this.zpx).toFixed(2)}" vector-effect="non-scaling-stroke"/>`;
    return line(a, b);
  }

  // the preview of the bond the current tool draws from a to b (the bond
  // tool's type; other tools draw single bonds); aid: the atom whose
  // structure's style it takes
  bondPreview(a, b, aid = null) {
    const t = this.tool.kind === 'bond' ? BOND_TOOLS[this.tool.variant] || BOND_TOOLS.single : BOND_TOOLS.single;
    const atom = aid != null ? this.doc.atoms.get(aid) : null;
    const s = atom ? this.doc.styleOf(atom) : this.doc.style;
    return { a, b, order: t.order, stereo: t.stereo, bl: s.bondLength, sp: (s.bondSpacing / 100) * s.bondLength, bold: s.boldWidth, hash: s.hashSpacing };
  }

  renderScreenOverlay() {
    const o = [];
    // record names: HTML labels in the UI font under each outline (the
    // rotation handle sits above the selection)
    const tags = [];
    for (const { box, label, warn } of this.recOutlines || []) {
      const a = this.toScreen({ x: box.x1, y: box.y1 }), b = this.toScreen({ x: box.x2, y: box.y2 });
      const pad = 10;
      o.push(`<rect x="${a.x - pad}" y="${a.y - pad}" width="${b.x - a.x + 2 * pad}" height="${b.y - a.y + 2 * pad}" rx="6" fill="none" stroke="${warn ? '#d4540f' : '#7b8794'}" stroke-width="1" stroke-dasharray="2 3"/>`);
      tags.push(`<span class="rec-tag${warn ? ' warn' : ''}" style="left:${Math.round(a.x - pad)}px;top:${Math.round(b.y + pad + 2)}px">${escapeHtml(label)}</span>`);
    }
    if (!this.recTags) { this.recTags = document.createElement('div'); this.recTags.className = 'rec-tags'; this.host.append(this.recTags); }
    const html = tags.join('');
    if (this.recTags.innerHTML !== html) this.recTags.innerHTML = html;
    if (this.drag?.kind === 'rubber') {
      const a = this.toScreen(this.drag.start), b = this.toScreen(this.drag.cur);
      o.push(`<rect x="${Math.min(a.x, b.x)}" y="${Math.min(a.y, b.y)}" width="${Math.abs(a.x - b.x)}" height="${Math.abs(a.y - b.y)}" fill="rgba(31,111,197,0.08)" stroke="${ACCENT}" stroke-width="1" stroke-dasharray="4 3"/>`);
    }
    if (this.drag?.kind === 'lasso' && this.drag.pts.length > 1) {
      const pts = this.drag.pts.map((q) => this.toScreen(q)).map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
      o.push(`<polygon points="${pts}" fill="rgba(31,111,197,0.07)" stroke="${ACCENT}" stroke-width="1.2" stroke-dasharray="4 3" stroke-linejoin="round"/>`);
    }
    if (this.selectionFramed()) {
      const bb = this.selectionView().box;
      if (bb) {
        const a = this.toScreen({ x: bb.x1, y: bb.y1 }), b = this.toScreen({ x: bb.x2, y: bb.y2 });
        const pad = 8;
        o.push(`<rect x="${a.x - pad}" y="${a.y - pad}" width="${b.x - a.x + 2 * pad}" height="${b.y - a.y + 2 * pad}" fill="none" stroke="${ACCENT}" stroke-width="1" stroke-dasharray="5 4" opacity="0.8"/>`);
        const hx = (a.x + b.x) / 2, hy = a.y - pad - 22;
        o.push(`<line x1="${hx}" y1="${a.y - pad}" x2="${hx}" y2="${hy}" stroke="${ACCENT}" stroke-width="1"/>`);
        o.push(`<circle class="rot-handle" cx="${hx}" cy="${hy}" r="6.5" fill="#fff" stroke="${ACCENT}" stroke-width="1.6"/>`);
        o.push(`<path d="M${hx - 3} ${hy - 1.2} a3.2 3.2 0 1 1 1.2 3.4" fill="none" stroke="${ACCENT}" stroke-width="1.2"/>`);
        this.rotHandle = { x: hx, y: hy };
      } else this.rotHandle = null;
    } else this.rotHandle = null;
    this.screenLayer.innerHTML = o.join('');
  }

  // ---------------------------------------------------------------- hit testing
  hitTest(p, opts = {}) {
    const doc = this.doc;
    const bl = this.bl;
    const z = this.zpx;
    const rA = Math.max(bl * 0.3, 8 / z);
    let best = null, bd = Infinity;
    for (const a of doc.atoms.values()) {
      if (opts.excludeAtoms?.has(a.id)) continue;
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      let hit = d < rA;
      const L = this.scene?.labels.get(a.id);
      if (!hit && L && !L.hidden && L.box) hit = inBox(p, { x1: L.box.x1 - 1, y1: L.box.y1 - 1, x2: L.box.x2 + 1, y2: L.box.y2 + 1 });
      if (hit && d < bd) { bd = d; best = { type: 'atom', id: a.id }; }
    }
    if (best) return best;
    if (!opts.atomsOnly) {
      const rB = Math.max(bl * 0.17, 6 / z);
      for (const b of doc.bonds.values()) {
        if (opts.excludeAtoms && (opts.excludeAtoms.has(b.a) || opts.excludeAtoms.has(b.b))) continue;
        const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
        const r = pointSegDist(p, A, B);
        if (r.d < rB && r.t > 0.08 && r.t < 0.92 && r.d < bd) { bd = r.d; best = { type: 'bond', id: b.id, t: r.t }; }
      }
      if (best) return best;
      const rR = Math.max(bl * 0.2, 7 / z);
      for (const r of doc.arrows.values()) {
        let d;
        if (r.kind === 'curved' || r.kind === 'fishhook') {
          const c = arrowControl(r);
          d = Infinity;
          let prev = { x: r.x1, y: r.y1 };
          for (let i = 1; i <= 24; i++) {
            const t = i / 24;
            const q = { x: (1 - t) ** 2 * r.x1 + 2 * (1 - t) * t * c.x + t * t * r.x2, y: (1 - t) ** 2 * r.y1 + 2 * (1 - t) * t * c.y + t * t * r.y2 };
            d = Math.min(d, pointSegDist(p, prev, q).d);
            prev = q;
          }
        } else d = pointSegDist(p, { x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 }).d;
        if (d < rR && d < bd) { bd = d; best = { type: 'arrow', id: r.id }; }
      }
      if (best) return best;
      for (const t of doc.texts.values()) {
        const g = this.scene?.textGeom.get(t.id);
        if (g && inBox(p, { x1: g.box.x1 - 2 / z, y1: g.box.y1 - 2 / z, x2: g.box.x2 + 2 / z, y2: g.box.y2 + 2 / z })) return { type: 'text', id: t.id };
      }
    }
    return null;
  }

  arrowHandleAt(p) {
    const tol = 8 / this.zpx;
    for (const rid of this.sel.arrows) {
      const r = this.doc.arrows.get(rid); if (!r) continue;
      if (Math.hypot(p.x - r.x1, p.y - r.y1) < tol) return { id: rid, which: 1 };
      if (Math.hypot(p.x - r.x2, p.y - r.y2) < tol) return { id: rid, which: 2 };
      if (r.kind === 'curved' || r.kind === 'fishhook') {
        const c = arrowControl(r);
        const mid = { x: 0.25 * r.x1 + 0.5 * c.x + 0.25 * r.x2, y: 0.25 * r.y1 + 0.5 * c.y + 0.25 * r.y2 };
        if (Math.hypot(p.x - mid.x, p.y - mid.y) < tol * 1.2) return { id: rid, which: 'c' };
      }
    }
    return null;
  }

  // ---------------------------------------------------------------- selection
  hasSelection() { return this.sel.atoms.size + this.sel.bonds.size + this.sel.texts.size + this.sel.arrows.size > 0; }

  clearSelection(notify = true) {
    this.sel.atoms.clear(); this.sel.bonds.clear(); this.sel.texts.clear(); this.sel.arrows.clear();
    if (notify) this.selectionChanged();
  }

  selectionChanged() {
    // drop stale ids
    for (const [set, map] of [[this.sel.atoms, this.doc.atoms], [this.sel.bonds, this.doc.bonds], [this.sel.texts, this.doc.texts], [this.sel.arrows, this.doc.arrows]]) {
      for (const id of [...set]) if (!map.has(id)) set.delete(id);
    }
    this.renderOverlay();
    this.onSelectionChange?.();
  }

  selectAll() {
    this.clearSelection(false);
    for (const id of this.doc.atoms.keys()) this.sel.atoms.add(id);
    for (const id of this.doc.bonds.keys()) this.sel.bonds.add(id);
    for (const id of this.doc.texts.keys()) this.sel.texts.add(id);
    for (const id of this.doc.arrows.keys()) this.sel.arrows.add(id);
    this.selectionChanged();
  }

  selectFragment(aid, add = false) {
    if (!add) this.clearSelection(false);
    const frag = this.doc.fragmentOf(aid);
    for (const id of frag) this.sel.atoms.add(id);
    for (const b of this.doc.bondsWithin(new Set(frag))) this.sel.bonds.add(b.id);
    this.selectionChanged();
  }

  // atoms affected by the selection (atoms + bond endpoints)
  selectedAtomIds() {
    const s = new Set(this.sel.atoms);
    for (const bid of this.sel.bonds) { const b = this.doc.bonds.get(bid); if (b) { s.add(b.a); s.add(b.b); } }
    return s;
  }

  // whole fragments touched by the selection
  selectedFragments() {
    const atoms = this.selectedAtomIds();
    const seen = new Set();
    const frags = [];
    for (const a of atoms) {
      if (seen.has(a)) continue;
      const f = this.doc.fragmentOf(a);
      f.forEach((x) => seen.add(x));
      frags.push(f);
    }
    return frags;
  }

  selectionBox() {
    const pts = [];
    for (const id of this.selectedAtomIds()) { const a = this.doc.atoms.get(id); if (a) pts.push(a); }
    let box = null;
    if (pts.length) {
      box = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
      for (const p of pts) { box.x1 = Math.min(box.x1, p.x); box.y1 = Math.min(box.y1, p.y); box.x2 = Math.max(box.x2, p.x); box.y2 = Math.max(box.y2, p.y); }
    }
    const grow = (b) => { if (!box) box = { ...b }; else { box.x1 = Math.min(box.x1, b.x1); box.y1 = Math.min(box.y1, b.y1); box.x2 = Math.max(box.x2, b.x2); box.y2 = Math.max(box.y2, b.y2); } };
    for (const tid of this.sel.texts) { const g = this.scene?.textGeom.get(tid); if (g) grow(g.box); }
    for (const rid of this.sel.arrows) { const r = this.doc.arrows.get(rid); if (r) grow({ x1: Math.min(r.x1, r.x2), y1: Math.min(r.y1, r.y2), x2: Math.max(r.x1, r.x2), y2: Math.max(r.y1, r.y2) }); }
    return box;
  }

  selectionKeys() {
    return { atoms: [...this.selectedAtomIds()], texts: [...this.sel.texts], arrows: [...this.sel.arrows] };
  }

  // ---------------------------------------------------------------- edits
  begin() { this.history.begin(); }
  commit() { const changed = this.history.commit(); this.requestRender(); return changed; }

  deleteSelection() {
    if (!this.hasSelection()) return;
    this.begin();
    const doc = this.doc;
    // only atoms that lose bonds here may become orphans – leave other lone atoms alone
    const touched = new Set();
    for (const bid of this.sel.bonds) { const b = doc.bonds.get(bid); if (b) { touched.add(b.a); touched.add(b.b); } }
    for (const aid of this.sel.atoms) for (const n of doc.neighbors(aid)) touched.add(n.atom.id);
    for (const bid of this.sel.bonds) doc.removeBond(bid);
    for (const aid of this.sel.atoms) doc.removeAtom(aid);
    for (const tid of this.sel.texts) { doc.texts.delete(tid); doc.touch(); }
    for (const rid of this.sel.arrows) { doc.arrows.delete(rid); doc.touch(); }
    this.removeOrphans(touched);
    this.commit();
    this.clearSelection();
  }

  // atoms left alone after deleting their bonds disappear (except labelled atoms)
  removeOrphans(candidates = null) {
    const doc = this.doc;
    for (const a of [...doc.atoms.values()]) {
      if (candidates && !candidates.has(a.id)) continue;
      if (doc.degree(a.id) === 0 && a.el === 'C' && !a.label && !a.charge && !a.iso && !a.cshow && !a.rad) doc.removeAtom(a.id);
    }
  }

  deleteItem(h) {
    const doc = this.doc;
    if (!h) return;
    this.begin();
    if (h.type === 'atom') {
      const nbrs = new Set(doc.neighbors(h.id).map((n) => n.atom.id));
      doc.removeAtom(h.id);
      this.removeOrphans(nbrs);
    } else if (h.type === 'bond') {
      const b = doc.bonds.get(h.id);
      if (b) { const ends = new Set([b.a, b.b]); doc.removeBond(h.id); this.removeOrphans(ends); }
    } else if (h.type === 'text') { doc.texts.delete(h.id); doc.touch(); }
    else if (h.type === 'arrow') { doc.arrows.delete(h.id); doc.touch(); }
    this.commit();
    this.hover = null;
    this.selectionChanged();
  }

  transformSelection(fn) {
    // fn(point) -> point, applied to atoms, texts (anchor) and arrows
    const doc = this.doc;
    const atoms = this.selectedAtomIds();
    if (!atoms.size && !this.sel.texts.size && !this.sel.arrows.size) return false;
    for (const id of atoms) { const a = doc.atoms.get(id); const q = fn(a); a.x = q.x; a.y = q.y; }
    for (const tid of this.sel.texts) {
      const t = doc.texts.get(tid); const g = this.scene?.textGeom.get(tid);
      if (!t || !g) continue;
      const c = { x: (g.box.x1 + g.box.x2) / 2, y: (g.box.y1 + g.box.y2) / 2 };
      const q = fn(c);
      t.x += q.x - c.x; t.y += q.y - c.y;
    }
    for (const rid of this.sel.arrows) {
      const r = doc.arrows.get(rid); if (!r) continue;
      const p1 = fn({ x: r.x1, y: r.y1 }), p2 = fn({ x: r.x2, y: r.y2 });
      r.x1 = p1.x; r.y1 = p1.y; r.x2 = p2.x; r.y2 = p2.y;
    }
    doc.touch();
    return true;
  }

  flipSelection(axis) {
    const all = !this.hasSelection();
    if (all) this.selectAll();
    const bb = this.selectionBox();
    if (!bb) return;
    const cx = (bb.x1 + bb.x2) / 2, cy = (bb.y1 + bb.y2) / 2;
    this.begin();
    this.transformSelection((p) => (axis === 'h' ? { x: 2 * cx - p.x, y: p.y } : { x: p.x, y: 2 * cy - p.y }));
    for (const id of this.sel.arrows) {
      const arrow = this.doc.arrows.get(id);
      if (arrow && (arrow.kind === 'curved' || arrow.kind === 'fishhook')) {
        if (arrow.curv) arrow.curv = -arrow.curv;
        else if (arrow.kind === 'fishhook') arrow.flatHeadRight = !arrow.flatHeadRight;
      }
    }
    // flipping in 2D inverts stereo meaning of wedges: keep configuration by swapping wedge/hash
    const inSel = this.selectedAtomIds();
    for (const bid of this.doc.bonds.keys()) {
      const b = this.doc.bonds.get(bid);
      if (!inSel.has(b.a) || !inSel.has(b.b)) continue;
      if (b.stereo === 'wedge') b.stereo = 'hashw'; else if (b.stereo === 'hashw') b.stereo = 'wedge';
      if (b.dbl === 'left') b.dbl = 'right'; else if (b.dbl === 'right') b.dbl = 'left';
    }
    reflowTransformedNames(this.doc, this.currentScene(), inSel);
    this.commit();
    if (all) this.clearSelection();
  }

  rotateSelection(deg) {
    const all = !this.hasSelection();
    if (all) this.selectAll();
    const bb = this.selectionBox();
    if (!bb) return;
    const c = { x: (bb.x1 + bb.x2) / 2, y: (bb.y1 + bb.y2) / 2 };
    this.begin();
    this.transformSelection((p) => v.rotAround(p, c, deg * DEG));
    reflowTransformedNames(this.doc, this.currentScene(), this.selectedAtomIds());
    this.commit();
    if (all) this.clearSelection();
  }

  nudge(dx, dy) {
    if (!this.hasSelection()) return;
    this.begin();
    this.transformSelection((p) => ({ x: p.x + dx, y: p.y + dy }));
    this.commit();
  }

  // ---------------------------------------------------------------- tools
  setTool(tool) {
    this.finishEditing(true);
    this.tool = tool;
    this.preview = null;
    this.drag = null;
    this.svg.dataset.tool = tool.kind;
    // a drawing tool drops the selection; the panel follows
    const had = tool.kind !== 'select' && this.hasSelection();
    if (tool.kind !== 'select') this.clearSelection(false);
    this.renderOverlay();
    if (had) this.onSelectionChange?.();
    this.app.onToolChange?.(tool);
  }

  bondLengthFor(aid) {
    if (aid == null) return this.bl;
    const a = this.doc.atoms.get(aid);
    return this.doc.styleOf(a).bondLength;
  }

  sidFor(aid) {
    if (aid == null) return undefined;
    const a = this.doc.atoms.get(aid);
    return a?.sid;
  }

  newAtom(p, props = {}, likeId = null) {
    const a = this.doc.addAtom(p.x, p.y, props);
    const sid = this.sidFor(likeId);
    if (sid) a.sid = sid;
    return a;
  }

  newBond(a, b, props, likeId = null) {
    const bd = this.doc.addBond(a, b, props);
    const sid = this.sidFor(likeId ?? a);
    if (bd && sid) bd.sid = sid;
    return bd;
  }

  // bond props for the current bond tool
  bondProps() {
    const t = BOND_TOOLS[this.tool.variant] || BOND_TOOLS.single;
    return { order: t.order, stereo: t.stereo };
  }

  // click on existing bond with a bond tool (or a drag from one of its
  // atoms onto the other; clickP: where, for a wedge's narrow end)
  modifyBond(b, clickP) {
    const nb = this.bondAfterTool(b, clickP);
    this.doc.editBonds([b], () => Object.assign(b, nb));
  }

  // what modifyBond makes of an existing bond, without changing it (also
  // what the preview shows of a drag onto a bonded atom)
  bondAfterTool(bond, clickP) {
    const variant = this.tool.variant || 'single';
    const t = BOND_TOOLS[variant];
    const doc = this.doc;
    const b = { a: bond.a, b: bond.b, order: bond.order, stereo: bond.stereo, dbl: bond.dbl };
    if (variant === 'single') {
      if (b.stereo) { b.stereo = ''; }
      else b.order = b.order === 1 ? 2 : b.order === 2 ? 3 : 1;
      if (b.order !== 2) b.dbl = 'auto';
    } else if (variant === 'either') {
      // crossed, or back to a plain double bond
      if (b.order === 2 && b.stereo === 'either') b.stereo = '';
      else { b.order = 2; b.stereo = 'either'; b.dbl = 'auto'; }
    } else if (variant === 'double') {
      if (b.order !== 2 || b.stereo === 'either') { b.order = 2; b.stereo = ''; b.dbl = 'auto'; }
      else {
        const pl = doublePlacement(doc, bond, analyze(doc));
        if (pl.mode === 'center') b.dbl = 'left';
        else if (pl.side === 1) b.dbl = 'right';
        else b.dbl = 'center';
      }
    } else if (variant === 'dative') {
      const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
      if (b.order === 9 || (clickP && v.dist(clickP, B) < v.dist(clickP, A))) [b.a, b.b] = [b.b, b.a];
      b.order = 9; b.stereo = ''; b.dbl = 'auto';
    } else if (variant === 'triple') {
      b.order = 3; b.stereo = ''; b.dbl = 'auto';
    } else {
      if (b.stereo === t.stereo && b.order === 1) {
        if (t.stereo === 'wedge' || t.stereo === 'hashw') { const x = b.a; b.a = b.b; b.b = x; }
        else b.stereo = '';
      } else {
        b.order = 1; b.stereo = t.stereo; b.dbl = 'auto';
        if (t.stereo === 'wedge' || t.stereo === 'hashw') {
          // narrow end at the atom nearer to the click
          const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
          if (clickP && v.dist(clickP, B) < v.dist(clickP, A)) { const x = b.a; b.a = b.b; b.b = x; }
        }
      }
    }
    return b;
  }

  addBondFromAtom(aid) {
    const doc = this.doc;
    const a = doc.atoms.get(aid);
    const bl = this.bondLengthFor(aid);
    const ang = newBondAngle(doc, aid);
    const p = { x: a.x + Math.cos(ang) * bl, y: a.y + Math.sin(ang) * bl };
    const hit = this.hitTest(p, { atomsOnly: true, excludeAtoms: new Set([aid]) });
    let bid;
    const target = hit && Math.hypot(doc.atoms.get(hit.id).x - p.x, doc.atoms.get(hit.id).y - p.y) < bl * MERGE_TOL ? hit.id : null;
    const props = this.bondProps();
    if (target) bid = this.newBond(aid, target, props);
    else {
      const nb = this.newAtom(p, {}, aid);
      bid = this.newBond(aid, nb.id, props);
    }
    return bid;
  }

  // ---------------------------------------------------------------- events
  bindEvents() {
    const s = this.svg;
    s.addEventListener('pointerdown', (e) => this.onDown(e));
    s.addEventListener('pointermove', (e) => this.onMove(e));
    s.addEventListener('pointerup', (e) => this.onUp(e));
    const cancelPointer = (e) => { if (this.drag?.pointerId === e.pointerId) this.cancelDrag(); };
    s.addEventListener('pointercancel', cancelPointer);
    s.addEventListener('lostpointercapture', cancelPointer);
    s.addEventListener('pointerleave', () => { if (!this.drag) { this.setHover(null); this.preview = null; this.mouseDoc = null; this.renderOverlay(); } });
    s.addEventListener('dblclick', (e) => this.onDblClick(e));
    s.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    s.addEventListener('contextmenu', (e) => { e.preventDefault(); this.app.ui?.showContextMenu(e, this.hitTest(this.eventDoc(e)), this.eventDoc(e)); });
  }

  setHover(h) {
    const same = (h && this.hover && h.type === this.hover.type && h.id === this.hover.id) || (!h && !this.hover);
    this.hover = h;
    if (!same) this.onHoverChange?.(h);
  }

  onWheel(e) {
    e.preventDefault();
    const r = this.svg.getBoundingClientRect();
    const anchor = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (e.ctrlKey || e.metaKey) {
      const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018));
      this.zoomBy(f, anchor);
    } else {
      const k = e.deltaMode === 1 ? 16 : 1;
      if (e.shiftKey) this.pan.x -= e.deltaY * k;
      else { this.pan.x -= e.deltaX * k; this.pan.y -= e.deltaY * k; }
      this.updateTransform();
      this.renderScreenOverlay();
    }
  }

  onDown(e) {
    if (this.drag || e.isPrimary === false) return;
    if (this.editing) this.finishEditing(true);
    this.svg.focus({ preventScroll: true });
    const p = this.eventDoc(e);
    const r = this.svg.getBoundingClientRect();
    const sp = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (e.button === 1 || (e.button === 0 && this.spaceDown)) {
      this.drag = { pointerId: e.pointerId, kind: 'pan', start: sp, pan0: { ...this.pan } };
      this.svg.setPointerCapture(e.pointerId);
      this.svg.classList.add('panning');
      return;
    }
    if (e.button !== 0) return;
    const hit = this.hitTest(p);
    const lc = this.lastAtomClick;
    if (lc && lc.doc === this.doc && hit?.type === 'atom' && hit.id === lc.id && performance.now() - lc.t < 450 && Math.hypot(sp.x - lc.sp.x, sp.y - lc.sp.y) < 6) {
      // second click of a double-click: revert what the first click added (only if
      // it really changed something), then edit the label
      this.lastAtomClick = null;
      if (lc.before && this.doc.version === lc.version && this.history.lastMark() === lc.mark) this.history.revertClick(lc.before);
      this.suppressDbl = true;
      // open the editor after this press is fully handled, or the press's own
      // focus change would immediately blur (and close) it
      e.preventDefault();
      const id = hit.id;
      const owner = this.doc;
      setTimeout(() => { if (this.doc === owner && this.doc.atoms.has(id)) this.editAtomLabel(id); }, 0);
      return;
    }
    this.lastAtomClick = null;
    this.svg.setPointerCapture(e.pointerId);
    const base = { pointerId: e.pointerId, start: p, startScreen: sp, moved: false, hit, shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey };
    const t = this.tool;

    if (t.kind === 'select') {
      if (this.rotHandle && Math.hypot(sp.x - this.rotHandle.x, sp.y - this.rotHandle.y) < 10) {
        const bb = this.selectionBox();
        const c = { x: (bb.x1 + bb.x2) / 2, y: (bb.y1 + bb.y2) / 2 };
        this.drag = { ...base, kind: 'rotate', center: c, a0: Math.atan2(p.y - c.y, p.x - c.x), orig: this.captureSelection() };
        return;
      }
      const ah = this.arrowHandleAt(p);
      if (ah) { this.drag = { ...base, kind: 'arrowHandle', ...ah }; return; }
      if (hit && this.isSelected(hit)) {
        this.drag = { ...base, kind: 'moveSel', orig: this.captureSelection() };
        return;
      }
      if (hit) {
        if (e.shiftKey) { this.toggleSelect(hit); this.drag = { ...base, kind: 'none' }; return; }
        if (hit.type === 'atom') {
          this.clearSelection(false); this.sel.atoms.add(hit.id); this.selectionChanged();
          this.drag = { ...base, kind: 'moveAtom', id: hit.id, orig: { x: this.doc.atoms.get(hit.id).x, y: this.doc.atoms.get(hit.id).y } };
          return;
        }
        if (hit.type === 'bond') {
          // dragging a bond moves its whole structure; a click selects the bond
          const b = this.doc.bonds.get(hit.id);
          const frag = this.doc.fragmentOf(b.a);
          this.drag = { ...base, kind: 'moveFrag', bond: hit.id, frag, orig: new Map(frag.map((id) => [id, { x: this.doc.atoms.get(id).x, y: this.doc.atoms.get(id).y }])) };
          return;
        }
        this.clearSelection(false);
        if (hit.type === 'text') this.sel.texts.add(hit.id);
        if (hit.type === 'arrow') this.sel.arrows.add(hit.id);
        this.selectionChanged();
        this.drag = { ...base, kind: 'moveSel', orig: this.captureSelection() };
        return;
      }
      // the frame drawn round a selection, inside and on its edge, moves it
      // (a click there without moving still clears the selection)
      if (!e.shiftKey && this.inSelectionFrame(sp)) {
        this.drag = { ...base, kind: 'moveSel', fromFrame: true, orig: this.captureSelection() };
        return;
      }
      if (t.variant === 'lasso') {
        // free outline; the selection changes only when the outline is done
        // (Esc keeps the one there was)
        this.drag = { ...base, kind: 'lasso', pts: [p], add: e.shiftKey };
        return;
      }
      this.drag = { ...base, kind: 'rubber', cur: p, add: e.shiftKey };
      if (!e.shiftKey) this.clearSelection();
      return;
    }

    if (t.kind === 'erase') {
      this.begin();
      this.drag = { ...base, kind: 'erase' };
      if (hit) this.eraseHit(hit);
      return;
    }

    if (t.kind === 'bond' || t.kind === 'atom') {
      if (hit && hit.type === 'bond' && t.kind === 'bond') { this.drag = { ...base, kind: 'bondClick', bond: hit.id }; return; }
      const from = hit && hit.type === 'atom' ? hit.id : null;
      this.drag = { ...base, kind: 'bondDraw', from };
      return;
    }
    if (t.kind === 'chain') {
      const from = hit && hit.type === 'atom' ? hit.id : null;
      this.drag = { ...base, kind: 'chain', from };
      return;
    }
    if (t.kind === 'ring' || t.kind === 'tpl') {
      this.drag = { ...base, kind: 'tpl' };
      return;
    }
    if (t.kind === 'charge' || t.kind === 'radical') {
      this.drag = { ...base, kind: 'click' };
      return;
    }
    if (t.kind === 'text') {
      this.drag = { ...base, kind: 'click' };
      return;
    }
    if (t.kind === 'arrow') {
      const ah = this.arrowHandleAt(p);
      if (ah) { this.drag = { ...base, kind: 'arrowHandle', ...ah }; return; }
      this.drag = { ...base, kind: 'arrowDraw' };
      return;
    }
  }

  isSelected(h) {
    if (h.type === 'atom') return this.sel.atoms.has(h.id);
    if (h.type === 'bond') return this.sel.bonds.has(h.id);
    if (h.type === 'text') return this.sel.texts.has(h.id);
    if (h.type === 'arrow') return this.sel.arrows.has(h.id);
    return false;
  }

  toggleSelect(h) {
    const set = h.type === 'atom' ? this.sel.atoms : h.type === 'bond' ? this.sel.bonds : h.type === 'text' ? this.sel.texts : this.sel.arrows;
    if (set.has(h.id)) set.delete(h.id); else set.add(h.id);
    if (h.type === 'bond' && set.has(h.id)) { const b = this.doc.bonds.get(h.id); this.sel.atoms.add(b.a); this.sel.atoms.add(b.b); }
    this.selectionChanged();
  }

  captureSelection() {
    const doc = this.doc;
    const atoms = new Map();
    for (const id of this.selectedAtomIds()) { const a = doc.atoms.get(id); if (a) atoms.set(id, { x: a.x, y: a.y }); }
    const texts = new Map();
    for (const id of this.sel.texts) { const t = doc.texts.get(id); if (t) texts.set(id, { x: t.x, y: t.y }); }
    const arrows = new Map();
    for (const id of this.sel.arrows) { const r = doc.arrows.get(id); if (r) arrows.set(id, { x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2 }); }
    return { atoms, texts, arrows };
  }

  restoreMove(orig, fn) {
    const doc = this.doc;
    for (const [id, p] of orig.atoms) { const a = doc.atoms.get(id); if (!a) continue; const q = fn(p); a.x = q.x; a.y = q.y; }
    for (const [id, p] of orig.texts) { const t = doc.texts.get(id); if (!t) continue; const q = fn(p, 'text'); t.x = q.x; t.y = q.y; }
    for (const [id, p] of orig.arrows) {
      const r = doc.arrows.get(id); if (!r) continue;
      const a = fn({ x: p.x1, y: p.y1 }), b = fn({ x: p.x2, y: p.y2 });
      r.x1 = a.x; r.y1 = a.y; r.x2 = b.x; r.y2 = b.y;
    }
    doc.touchGeometry();
  }

  onMove(e) {
    if (e.isPrimary === false || (this.drag && e.pointerId !== this.drag.pointerId)) return;
    const p = this.eventDoc(e);
    this.mouseDoc = p;
    const d = this.drag;
    if (!d) {
      const h = this.hitTest(p);
      this.updatePreview(p, h);
      this.setHover(h);
      if (this.tool.kind === 'select') {
        const r = this.svg.getBoundingClientRect();
        this.svg.classList.toggle('over-sel', (h ? this.isSelected(h) : this.inSelectionFrame({ x: e.clientX - r.left, y: e.clientY - r.top })));
      } else this.svg.classList.remove('over-sel');
      this.app.onPointerMove?.(p);
      this.requestOverlay();
      return;
    }
    const r = this.svg.getBoundingClientRect();
    const sp = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (!d.moved && Math.hypot(sp.x - d.startScreen?.x, sp.y - d.startScreen?.y) > 3) {
      d.moved = true;
      if (['rotate', 'arrowHandle', 'moveSel', 'moveAtom', 'moveFrag'].includes(d.kind)) this.begin();
    }
    if (d.kind === 'pan') {
      this.pan.x = d.pan0.x + (sp.x - d.start.x);
      this.pan.y = d.pan0.y + (sp.y - d.start.y);
      this.updateTransform();
      this.renderScreenOverlay();
      return;
    }
    if (!d.moved) return;
    const doc = this.doc;
    switch (d.kind) {
      case 'moveSel': {
        const dx = p.x - d.start.x, dy = p.y - d.start.y;
        this.restoreMove(d.orig, (q) => ({ x: q.x + dx, y: q.y + dy }));
        this.requestRender();
        break;
      }
      case 'moveAtom': {
        const a = doc.atoms.get(d.id);
        a.x = d.orig.x + p.x - d.start.x; a.y = d.orig.y + p.y - d.start.y;
        doc.touchGeometry();
        const hit = this.hitTest(a, { atomsOnly: true, excludeAtoms: new Set([d.id]) });
        d.mergeTarget = hit && !doc.bondBetween(d.id, hit.id) ? hit.id : null;
        this.preview = d.mergeTarget ? { target: doc.atoms.get(d.mergeTarget) } : null;
        this.requestRender();
        break;
      }
      case 'moveFrag': {
        const dx = p.x - d.start.x, dy = p.y - d.start.y;
        for (const [id, q] of d.orig) { const a = doc.atoms.get(id); a.x = q.x + dx; a.y = q.y + dy; }
        doc.touchGeometry();
        this.requestRender();
        break;
      }
      case 'rotate': {
        let ang = Math.atan2(p.y - d.center.y, p.x - d.center.x) - d.a0;
        if (!e.altKey) ang = snapAngle(ang, 15);
        this.restoreMove(d.orig, (q) => v.rotAround(q, d.center, ang));
        this.preview = { label: { at: { x: d.center.x, y: d.center.y }, text: `${Math.round(normAngle(ang) / DEG)}°` } };
        this.requestRender();
        break;
      }
      case 'arrowHandle': {
        const r = doc.arrows.get(d.id);
        if (d.which === 1) { r.x1 = p.x; r.y1 = p.y; }
        else if (d.which === 2) { r.x2 = p.x; r.y2 = p.y; }
        else {
          // curvature from the handle position (handle = point at t=0.5 of the curve)
          const mid = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 };
          const L = Math.hypot(r.x2 - r.x1, r.y2 - r.y1) || 1;
          const n = { x: -(r.y2 - r.y1) / L, y: (r.x2 - r.x1) / L };
          r.curv = clamp((2 * ((p.x - mid.x) * n.x + (p.y - mid.y) * n.y)) / L, -1.5, 1.5);
          if (r.curv) delete r.flatHeadRight;
        }
        doc.touchGeometry();
        this.requestRender();
        break;
      }
      case 'rubber': {
        d.cur = p;
        this.renderScreenOverlay();
        break;
      }
      case 'lasso': {
        const last = this.toScreen(d.pts[d.pts.length - 1]);
        if (Math.hypot(sp.x - last.x, sp.y - last.y) >= 3) d.pts.push(p);
        this.renderScreenOverlay();
        break;
      }
      case 'erase': {
        const h = this.hitTest(p);
        if (h) { this.eraseHit(h); this.render(); }
        break;
      }
      case 'bondDraw': {
        this.preview = this.bondDrawPreview(d, p, e);
        this.renderOverlay();
        break;
      }
      case 'chain': {
        this.preview = this.chainPreview(d, p);
        this.renderOverlay();
        break;
      }
      case 'tpl': {
        if (!d.hit) {
          let ang = Math.atan2(p.y - d.start.y, p.x - d.start.x);
          if (!e.altKey) ang = snapAngle(ang, 15);
          d.angle = ang;
          this.preview = this.tplPreview(d.start, null, ang);
          this.renderOverlay();
        }
        break;
      }
      case 'arrowDraw': {
        let q = p;
        if (!e.altKey) {
          const ang = snapAngle(Math.atan2(p.y - d.start.y, p.x - d.start.x), 15);
          const L = Math.hypot(p.x - d.start.x, p.y - d.start.y);
          q = { x: d.start.x + Math.cos(ang) * L, y: d.start.y + Math.sin(ang) * L };
        }
        d.end = q;
        this.preview = { lines: [[d.start, q]] };
        this.renderOverlay();
        break;
      }
      default:
        break;
    }
  }

  onUp(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    this.drag = null;
    try { this.svg.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    this.svg.classList.remove('panning');
    const p = this.eventDoc(e);
    const doc = this.doc;
    switch (d.kind) {
      case 'pan':
        break;
      case 'moveSel':
      case 'moveFrag':
      case 'rotate':
      case 'arrowHandle':
        if (d.kind === 'moveSel' && d.fromFrame && !d.moved) {
          this.history.cancel();
          this.clearSelection();
          break;
        }
        if (d.kind === 'moveFrag' && !d.moved) {
          this.history.cancel();
          this.clearSelection(false);
          this.sel.bonds.add(d.bond);
          const b = doc.bonds.get(d.bond);
          this.sel.atoms.add(b.a); this.sel.atoms.add(b.b);
          this.selectionChanged();
          break;
        }
        this.preview = null;
        if (d.kind === 'rotate' && d.moved && [...d.orig.atoms].some(([id, p]) => {
          const a = doc.atoms.get(id);
          return a && (Math.abs(a.x - p.x) > 1e-6 || Math.abs(a.y - p.y) > 1e-6);
        })) reflowTransformedNames(doc, this.currentScene(), new Set(d.orig.atoms.keys()));
        this.commit();
        break;
      case 'moveAtom':
        if (d.moved && d.mergeTarget) {
          const merged = doc.mergeAtom(d.id, d.mergeTarget);
          if (merged?.ok === false) {
            this.preview = null;
            this.history.cancel();
            this.app.ui.toast(merged.reason || '原子属性冲突，未合并', 'info');
            break;
          }
        }
        this.preview = null;
        this.commit();
        if (d.moved && d.mergeTarget) this.clearSelection();
        break;
      case 'rubber': {
        const b = { x1: Math.min(d.start.x, d.cur.x), y1: Math.min(d.start.y, d.cur.y), x2: Math.max(d.start.x, d.cur.x), y2: Math.max(d.start.y, d.cur.y) };
        if (d.moved) {
          for (const a of doc.atoms.values()) if (inBox(a, b)) this.sel.atoms.add(a.id);
          for (const bd of doc.bonds.values()) if (this.sel.atoms.has(bd.a) && this.sel.atoms.has(bd.b)) this.sel.bonds.add(bd.id);
          for (const t of doc.texts.values()) { const g = this.scene.textGeom.get(t.id); if (g && g.box.x1 >= b.x1 && g.box.x2 <= b.x2 && g.box.y1 >= b.y1 && g.box.y2 <= b.y2) this.sel.texts.add(t.id); }
          for (const r of doc.arrows.values()) if (inBox({ x: r.x1, y: r.y1 }, b) && inBox({ x: r.x2, y: r.y2 }, b)) this.sel.arrows.add(r.id);
        }
        this.selectionChanged();
        break;
      }
      case 'lasso': {
        if (!d.add) this.clearSelection(false);
        if (d.moved && d.pts.length >= 3) {
          const poly = d.pts;
          const inside = (q) => pointInPolygon(q, poly);
          for (const a of doc.atoms.values()) if (inside(a)) this.sel.atoms.add(a.id);
          for (const bd of doc.bonds.values()) if (this.sel.atoms.has(bd.a) && this.sel.atoms.has(bd.b)) this.sel.bonds.add(bd.id);
          for (const t of doc.texts.values()) { const g = this.scene.textGeom.get(t.id); if (g && inside({ x: (g.box.x1 + g.box.x2) / 2, y: (g.box.y1 + g.box.y2) / 2 })) this.sel.texts.add(t.id); }
          for (const r of doc.arrows.values()) if (inside({ x: r.x1, y: r.y1 }) && inside({ x: r.x2, y: r.y2 })) this.sel.arrows.add(r.id);
        }
        this.selectionChanged();
        break;
      }
      case 'erase':
        this.commit();
        this.selectionChanged();
        break;
      case 'bondClick': {
        const b = doc.bonds.get(d.bond);
        if (b) { this.begin(); this.modifyBond(b, d.start); this.commit(); }
        break;
      }
      case 'bondDraw':
      case 'chain': {
        const click = !d.moved && d.from != null;
        const before = click ? this.history.clickCheckpoint() : null;
        const oldMark = this.history.lastMark();
        if (d.kind === 'chain') this.finishChain(d, p);
        else this.finishBondDraw(d, p, e);
        if (click) {
          const mark = this.history.lastMark();
          const last = { id: d.from, t: performance.now(), sp: d.startScreen, doc, version: doc.version, mark,
            before: oldMark !== mark ? before : null };
          this.lastAtomClick = last;
          setTimeout(() => { if (this.lastAtomClick === last) this.lastAtomClick = null; }, 450);
        }
        break;
      }
      case 'tpl':
        this.finishTemplate(d, p);
        break;
      case 'click':
        this.handleClickTool(d, p);
        break;
      case 'arrowDraw':
        this.finishArrow(d, p);
        break;
      default:
        break;
    }
    this.preview = null;
    const h = this.hitTest(p);
    this.updatePreview(p, h);
    this.setHover(h);
    this.requestRender();
  }

  cancelDrag() {
    if (!this.drag) return;
    const { kind: k, pointerId } = this.drag;
    this.drag = null;
    if (this.svg.hasPointerCapture?.(pointerId)) this.svg.releasePointerCapture(pointerId);
    this.preview = null;
    if (['moveSel', 'moveAtom', 'moveFrag', 'rotate', 'arrowHandle', 'erase'].includes(k)) this.history.cancel();
    this.svg.classList.remove('panning');
    this.requestRender();
  }

  onDblClick(e) {
    if (this.suppressDbl) { this.suppressDbl = false; return; }
    const p = this.eventDoc(e);
    const hit = this.hitTest(p);
    if (!hit) return;
    if (hit.type === 'atom') this.editAtomLabel(hit.id);
    else if (hit.type === 'text') this.editText(hit.id);
    else if (hit.type === 'bond' && this.tool.kind === 'select') { const b = this.doc.bonds.get(hit.id); this.selectFragment(b.a); }
  }

  eraseHit(h) {
    const doc = this.doc;
    if (h.type === 'atom') {
      const nbrs = new Set(doc.neighbors(h.id).map((n) => n.atom.id));
      doc.removeAtom(h.id); this.removeOrphans(nbrs);
    } else if (h.type === 'bond') {
      const b = doc.bonds.get(h.id);
      if (b) { const ends = new Set([b.a, b.b]); doc.removeBond(h.id); this.removeOrphans(ends); }
    } else if (h.type === 'text') { doc.texts.delete(h.id); doc.touch(); }
    else if (h.type === 'arrow') { doc.arrows.delete(h.id); doc.touch(); }
    this.hover = null;
  }

  // ---------------------------------------------------------------- bond drawing
  bondEnd(d, p, e) {
    const doc = this.doc;
    const startP = d.from != null ? doc.atoms.get(d.from) : d.start;
    const bl = this.bondLengthFor(d.from);
    const exclude = new Set(d.from != null ? [d.from] : []);
    const hit = this.hitTest(p, { atomsOnly: true, excludeAtoms: exclude });
    if (hit) { const a = doc.atoms.get(hit.id); return { p: { x: a.x, y: a.y }, target: hit.id, startP }; }
    let ang = Math.atan2(p.y - startP.y, p.x - startP.x);
    if (!e?.altKey) ang = snapAngle(ang, 15);
    let L = bl;
    if (e?.shiftKey) L = Math.max(bl * 0.3, Math.hypot(p.x - startP.x, p.y - startP.y));
    const q = { x: startP.x + Math.cos(ang) * L, y: startP.y + Math.sin(ang) * L };
    const near = this.hitTest(q, { atomsOnly: true, excludeAtoms: exclude });
    if (near && Math.hypot(doc.atoms.get(near.id).x - q.x, doc.atoms.get(near.id).y - q.y) < bl * MERGE_TOL) {
      const a = doc.atoms.get(near.id);
      return { p: { x: a.x, y: a.y }, target: near.id, startP };
    }
    return { p: q, target: null, startP, angle: ang };
  }

  bondDrawPreview(d, p, e) {
    const r = this.bondEnd(d, p, e);
    const ex = this.tool.kind === 'bond' && d.from != null && r.target != null ? this.doc.bondBetween(d.from, r.target) : null;
    let pr;
    if (ex) {
      // (the existing bond is changed, not a new one drawn: as finishBondDraw does)
      const nb = this.bondAfterTool(ex, r.startP);
      const bp = this.bondPreview(this.doc.atoms.get(nb.a), this.doc.atoms.get(nb.b), d.from);
      pr = { bond: { ...bp, order: nb.order, stereo: nb.stereo || '' } };
    } else pr = { bond: this.bondPreview(r.startP, r.p, d.from) };
    if (r.target) pr.target = this.doc.atoms.get(r.target);
    if (r.angle != null) pr.label = { at: { x: r.p.x + 6 / this.zpx, y: r.p.y - 6 / this.zpx }, text: `${Math.round(((-r.angle / DEG) % 360 + 360) % 360)}°` };
    return pr;
  }

  finishBondDraw(d, p, e) {
    const doc = this.doc;
    const t = this.tool;
    this.begin();
    if (t.kind === 'atom') {
      const el = t.el;
      if (!d.moved) {
        if (d.from != null) {
          const a = doc.atoms.get(d.from);
          if (a.label || a.el !== el) { a.el = el; a.label = null; a.hc = null; a.charge = 0; a.iso = 0; delete a.cshow; doc.touch(); }
        } else {
          const a = this.newAtom(d.start, { el });
          void a;
        }
        this.commit();
        return;
      }
      const r = this.bondEnd(d, p, e);
      let from = d.from;
      if (from == null) from = this.newAtom(d.start).id;
      let to = r.target;
      if (to == null) to = this.newAtom(r.p, { el }, from).id;
      this.newBond(from, to, { order: 1, stereo: '' });
      this.commit();
      return;
    }
    // bond tool
    if (!d.moved) {
      if (d.from != null) {
        this.addBondFromAtom(d.from);
      } else {
        const bl = this.bl;
        const a = this.newAtom(d.start);
        const ang = -30 * DEG;
        const b = this.newAtom({ x: d.start.x + Math.cos(ang) * bl, y: d.start.y + Math.sin(ang) * bl });
        this.newBond(a.id, b.id, this.bondProps());
      }
      this.commit();
      return;
    }
    const r = this.bondEnd(d, p, e);
    let from = d.from;
    if (from == null) {
      const hitStart = this.hitTest(d.start, { atomsOnly: true });
      from = hitStart ? hitStart.id : this.newAtom(d.start).id;
    }
    let to = r.target;
    if (to === from) { this.commit(); return; }
    if (to == null) to = this.newAtom(r.p, {}, from).id;
    const ex = doc.bondBetween(from, to);
    if (ex) this.modifyBond(ex, doc.atoms.get(from)); // (a wedge: narrow end where the drag started)
    else this.newBond(from, to, this.bondProps());
    this.commit();
  }

  // ---------------------------------------------------------------- chain
  chainPreview(d, p) {
    const doc = this.doc;
    const startP = d.from != null ? doc.atoms.get(d.from) : d.start;
    const bl = this.bondLengthFor(d.from);
    const dist = Math.hypot(p.x - startP.x, p.y - startP.y);
    const n = chainCount(dist, bl);
    const ang = snapAngle(Math.atan2(p.y - startP.y, p.x - startP.x), 30);
    const sign = chainFirstSign(doc, d.from, ang);
    const pts = chainPoints(startP, ang, n, bl, sign);
    const lines = [];
    let prev = startP;
    for (const q of pts) { lines.push([prev, q]); prev = q; }
    d.chain = { pts, startP };
    return { lines, label: { at: { x: p.x + 10 / this.zpx, y: p.y + 18 / this.zpx }, text: `${n}` } };
  }

  finishChain(d, p) {
    const doc = this.doc;
    this.begin();
    if (!d.moved) {
      if (d.from != null) this.addBondFromAtom(d.from);
      else {
        const pts = chainPoints(d.start, 0, 3, this.bl, -1);
        let prev = this.newAtom(d.start).id;
        for (const q of pts) { const a = this.newAtom(q).id; this.newBond(prev, a, { order: 1 }); prev = a; }
      }
      this.commit();
      return;
    }
    this.chainPreview(d, p);
    const { pts, startP } = d.chain;
    let prev = d.from != null ? d.from : this.newAtom(startP).id;
    const like = d.from;
    for (const q of pts) {
      const near = this.hitTest(q, { atomsOnly: true, excludeAtoms: new Set([prev]) });
      let id;
      if (near && Math.hypot(doc.atoms.get(near.id).x - q.x, doc.atoms.get(near.id).y - q.y) < this.bl * MERGE_TOL) id = near.id;
      else id = this.newAtom(q, {}, like).id;
      if (!doc.bondBetween(prev, id)) this.newBond(prev, id, { order: 1 }, like ?? prev);
      prev = id;
    }
    this.commit();
  }

  // ---------------------------------------------------------------- rings & templates
  currentTemplate() {
    const t = this.tool;
    if (t.kind === 'ring') return null;
    return t.tpl;
  }

  // compute placement for ring/template; returns {pts, forced, kekule, viaBond}
  computePlacement(at, hit, angle = null) {
    const doc = this.doc;
    const t = this.tool;
    if (t.kind === 'ring') {
      const n = t.size;
      const aromatic = !!t.aromatic;
      if (hit?.type === 'bond') {
        const b = doc.bonds.get(hit.id);
        const pts = ringOnBond(doc, b, n);
        return { pts, forced: { 0: b.a, 1: b.b }, kekule: aromatic, n };
      }
      if (hit?.type === 'atom') {
        const a = doc.atoms.get(hit.id);
        const bl = this.bondLengthFor(hit.id);
        const deg = doc.degree(hit.id);
        const viaBond = (aromatic && deg >= 2) || (a.el !== 'C' || a.label);
        if (viaBond) {
          const dir = freeDirection(doc, hit.id);
          const anchor = v.add(a, v.mul(dir, bl));
          const R = circumradius(n, bl);
          const center = v.add(anchor, v.mul(dir, R));
          const a0 = Math.atan2(anchor.y - center.y, anchor.x - center.x);
          const pts = [];
          for (let k = 0; k < n; k++) pts.push({ x: center.x + Math.cos(a0 + (k * 2 * Math.PI) / n) * R, y: center.y + Math.sin(a0 + (k * 2 * Math.PI) / n) * R });
          return { pts, forced: {}, kekule: aromatic, n, linkFrom: hit.id };
        }
        const pts = ringOnAtom(doc, hit.id, n, bl);
        return { pts, forced: { 0: hit.id }, kekule: aromatic, n };
      }
      const start = angle != null ? defaultRingStart(n) + angle : undefined;
      const pts = ringAt(at, n, this.bl, start);
      return { pts, forced: {}, kekule: aromatic, n };
    }
    const tpl = t.tpl;
    if (!tpl) return null;
    let note = null;
    if (hit?.type === 'bond') {
      const b = doc.bonds.get(hit.id);
      const r = tpl.fuse === false ? null : tplOnBond(doc, tpl, b, this.bondLengthFor(b.a));
      if (r) return { pts: r.pts, forced: r.map, tpl, fused: true, mirror: r.mirror };
      // Not fusable here – a chain or cage template, or no ring edge whose
      // atoms fit this bond's atoms (fusing would drop the template's
      // heteroatoms): attach through the nearer end of the bond instead.
      const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
      note = this.tplBondNote(tpl, A, B);
      hit = { type: 'atom', id: Math.hypot(A.x - at.x, A.y - at.y) <= Math.hypot(B.x - at.x, B.y - at.y) ? b.a : b.b };
    }
    if (hit?.type === 'atom') {
      const a = doc.atoms.get(hit.id);
      const bl = this.bondLengthFor(hit.id);
      const dir = freeDirection(doc, hit.id);
      const deg = doc.degree(hit.id);
      const ta = tpl.atoms[tpl.attach || 0];
      const mergeHere = deg <= 1 && a.el === 'C' && !a.label && tplAtomPlain(ta);
      if (mergeHere) {
        const pts = tplAlongDirection(tpl, a, dir, bl, false, { doc, at: hit.id });
        return { pts, forced: { [tpl.attach || 0]: hit.id }, tpl, note, mirror: pts.mirrored };
      }
      const anchor = v.add(a, v.mul(dir, bl));
      const pts = tplAlongDirection(tpl, anchor, dir, bl, false, { doc, from: hit.id });
      return { pts, forced: {}, tpl, linkFrom: hit.id, note, mirror: pts.mirrored };
    }
    return { pts: tplOnEmpty(tpl, at, this.bl, angle || 0), forced: {}, tpl };
  }

  // why a template clicked onto bond A–B is attached to an atom instead of
  // fused: {hint} for the status bar while hovering, {text} after placing
  tplBondNote(tpl, A, B) {
    const why = tplFusion(tpl);
    if (why === 'chain') return { hint: '单击：连到键端（链状模板不能稠合）', text: '已连到键端（链状模板不能稠合）' };
    if (why === 'cage') return { hint: '单击：连到键端（这个模板不能稠合）', text: '已连到键端（这个模板不能稠合）' };
    // ring template, but no ring edge whose atoms fit this bond's atoms: say
    // what fusing would have lost
    const kept = new Set();
    for (const a of tpl.atoms) {
      if ((a.el || 'C') !== 'C' || a.label) kept.add(a.label || a.el);
      if (a.rad) kept.add('自由基');
      if (a.iso) kept.add('同位素标记');
      if (a.charge && (a.el || 'C') === 'C') kept.add('电荷');
      if (a.hc != null) kept.add('指定的氢数');
    }
    const het = [...kept].slice(0, 4).join('、') || '模板原子';
    const what = /^[A-Za-z]/.test(het) ? ` ${het}` : het; // a space before element symbols
    return {
      hint: `单击：连到键端（稠合会丢掉${what}）`,
      text: `已连到键端，保留了${what}`,
    };
  }

  tplPreview(at, hit, angle = null) {
    const pl = this.computePlacement(at, hit, angle);
    if (!pl) return null;
    const lines = [];
    if (pl.tpl) for (const b of pl.tpl.bonds) lines.push([pl.pts[b.a], pl.pts[b.b]]);
    else for (let k = 0; k < pl.n; k++) lines.push([pl.pts[k], pl.pts[(k + 1) % pl.n]]);
    if (pl.linkFrom != null) lines.push([this.doc.atoms.get(pl.linkFrom), pl.pts[pl.tpl ? pl.tpl.attach || 0 : 0]]);
    return { lines, note: pl.note || null, fused: !!pl.fused, link: pl.linkFrom != null };
  }

  finishTemplate(d, p) {
    const doc = this.doc;
    const hit = d.moved ? null : d.hit;
    const pl = this.computePlacement(d.start, hit && (hit.type === 'atom' || hit.type === 'bond') ? hit : null, d.moved ? d.angle : null);
    if (!pl) return;
    this.begin();
    let tpl = pl.tpl;
    const like = pl.linkFrom ?? (hit?.type === 'atom' ? hit.id : hit?.type === 'bond' ? doc.bonds.get(hit.id).a : null);
    if (!tpl) {
      const n = pl.n;
      tpl = { atoms: pl.pts.map(() => ({ el: 'C' })), bonds: [] };
      for (let k = 0; k < n; k++) tpl.bonds.push({ a: k, b: (k + 1) % n, order: 1 });
    }
    const res = mergeTemplate(doc, tpl, pl.pts, pl.forced, { bondLength: this.bondLengthFor(like), sid: this.sidFor(like), kekuleRing: pl.kekule ? tpl.atoms.map((_, k) => k) : null, saturate: !pl.tpl && !pl.kekule, mirror: !!pl.mirror });
    if (pl.linkFrom != null) {
      const attachIdx = pl.tpl ? pl.tpl.attach || 0 : 0;
      this.newBond(pl.linkFrom, res.map[attachIdx], { order: 1 }, pl.linkFrom);
    }
    void p;
    this.commit();
    const notes = [];
    if (pl.note) notes.push(pl.note.text);
    if (res.unmerged) notes.push(`${res.unmerged} 个模板原子与已有原子重叠，已分开保留`);
    if (notes.length) this.app.ui?.toast(notes.join('；'), 'info', this.app.undoAction(), 7000);
  }

  // ---------------------------------------------------------------- click tools
  handleClickTool(d, p) {
    const doc = this.doc;
    const t = this.tool;
    const hit = d.hit;
    if (t.kind === 'charge') {
      if (hit?.type !== 'atom') return;
      this.begin();
      const a = doc.atoms.get(hit.id);
      a.charge = clamp((a.charge || 0) + t.delta, -4, 4);
      doc.touch();
      this.commit();
      return;
    }
    if (t.kind === 'radical') {
      if (hit?.type !== 'atom') return;
      this.begin();
      const a = doc.atoms.get(hit.id);
      a.rad = ((a.rad || 0) + 1) % 3;
      doc.touch();
      this.commit();
      return;
    }
    if (t.kind === 'text') {
      if (hit?.type === 'text') { this.editText(hit.id); return; }
      if (hit?.type === 'atom') { this.editAtomLabel(hit.id); return; }
      this.begin();
      const tx = doc.addText(p.x, p.y - this.doc.style.captionSize * 0.9, '');
      this.history.pending && (this.history.pending.newText = tx.id);
      this.render();
      this.editText(tx.id, true);
      return;
    }
  }

  finishArrow(d, p) {
    const doc = this.doc;
    const kind = this.tool.variant || 'arrow';
    let end = d.end;
    if (!d.moved || !end || Math.hypot(end.x - d.start.x, end.y - d.start.y) < this.bl * 0.5) end = { x: d.start.x + this.bl * 2.6, y: d.start.y };
    this.begin();
    const props = { kind };
    if (kind === 'curved' || kind === 'fishhook') props.curv = 0.35;
    const r = doc.addArrow(d.start.x, d.start.y, end.x, end.y, props);
    void r; void p;
    this.commit();
  }

  // ---------------------------------------------------------------- hover previews & keys
  updatePreview(p, h) {
    const t = this.tool;
    if (t.kind === 'ring' || t.kind === 'tpl') {
      this.preview = this.tplPreview(p, h && (h.type === 'atom' || h.type === 'bond') ? h : null);
    } else if (t.kind === 'bond' && h?.type === 'atom' && !this.drag) {
      const a = this.doc.atoms.get(h.id);
      const ang = newBondAngle(this.doc, h.id);
      const bl = this.bondLengthFor(h.id);
      this.preview = { bond: this.bondPreview(a, { x: a.x + Math.cos(ang) * bl, y: a.y + Math.sin(ang) * bl }, h.id) };
    } else this.preview = null;
  }

  // keyboard shortcuts acting on the hovered object; returns true if handled
  hoverKey(e) {
    const h = this.hover;
    if (!h) return false;
    const doc = this.doc;
    const k = e.key;
    if (h.type === 'atom') {
      const a = doc.atoms.get(h.id);
      if (!a) return false;
      const map = { c: 'C', n: 'N', o: 'O', s: 'S', p: 'P', f: 'F', h: 'H', l: 'Cl', b: 'Br', i: 'I', k: 'K', m: 'Mg' };
      if (!e.ctrlKey && !e.metaKey && !e.altKey && map[k.toLowerCase()] && k.length === 1) {
        this.begin();
        const el = map[k.toLowerCase()];
        a.el = el; a.label = null; a.hc = null; a.iso = 0; delete a.cshow;
        doc.touch();
        this.commit();
        return true;
      }
      if (k === '+' || k === '=') { this.begin(); a.charge = clamp((a.charge || 0) + 1, -4, 4); doc.touch(); this.commit(); return true; }
      if (k === '-' || k === '_') { this.begin(); a.charge = clamp((a.charge || 0) - 1, -4, 4); doc.touch(); this.commit(); return true; }
      if (k === '.') { this.begin(); a.rad = ((a.rad || 0) + 1) % 3; doc.touch(); this.commit(); return true; }
      if (k === 'Enter' || k === 'F2') { this.editAtomLabel(h.id); return true; }
      if (k === 'Delete' || k === 'Backspace') { this.deleteItem(h); return true; }
      if (/^[1-3]$/.test(k)) {
        this.begin();
        const bid = this.addBondFromAtom(h.id);
        const b = bid && (typeof bid === 'object' ? bid : doc.bonds.get(bid));
        if (b) doc.editBonds([b], () => { b.order = +k; b.stereo = ''; });
        this.commit();
        return true;
      }
    }
    if (h.type === 'bond') {
      const b = doc.bonds.get(h.id);
      if (!b) return false;
      const kk = k.toLowerCase();
      if (/^[1-3]$/.test(k)) {
        this.begin();
        doc.editBonds([b], () => { b.order = +k; b.stereo = ''; b.dbl = 'auto'; });
        this.commit(); return true;
      }
      const st = { w: 'wedge', h: 'hashw', y: 'wavy', d: 'hash', b: 'bold' }[kk];
      if (st && !e.ctrlKey && !e.metaKey) {
        this.begin();
        doc.editBonds([b], () => {
          if (b.stereo === st && (st === 'wedge' || st === 'hashw')) { const x = b.a; b.a = b.b; b.b = x; }
          else { b.order = 1; b.stereo = st; }
        });
        this.commit();
        return true;
      }
      if (k === 'Delete' || k === 'Backspace') { this.deleteItem(h); return true; }
    }
    if ((h.type === 'text' || h.type === 'arrow') && (k === 'Delete' || k === 'Backspace')) { this.deleteItem(h); return true; }
    if (h.type === 'text' && (k === 'Enter' || k === 'F2')) { this.editText(h.id); return true; }
    return false;
  }

  // ---------------------------------------------------------------- in-place editing
  editAtomLabel(aid) {
    const a = this.doc.atoms.get(aid);
    if (!a) return;
    this.finishEditing(true);
    const input = document.createElement('input');
    input.className = 'inplace-edit label-edit';
    input.maxLength = 200; // the document format keeps labels up to 200 characters
    input.value = labelEditText(this.doc, a);
    input.spellcheck = false;
    const S = metrics(this.doc.styleOf(a)).size * this.zpx;
    input.style.fontSize = `${Math.max(12, S)}px`;
    const sp = this.toScreen(a);
    input.style.left = `${sp.x}px`;
    input.style.top = `${sp.y}px`;
    this.host.append(input);
    this.editing = { type: 'atom', id: aid, input };
    this.render();
    input.focus();
    input.select();
    input.addEventListener('keydown', (e) => {
      // Let the application commit and save the active edit. Other keys,
      // including text undo/clipboard commands, remain local to the input.
      if ((e.ctrlKey || e.metaKey) && !e.altKey && ['s', 'tab', 'w'].includes(e.key.toLowerCase())) {
        if (e.isComposing) { e.preventDefault(); e.stopPropagation(); }
        return;
      }
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); this.finishEditing(true); }
      else if (e.key === 'Escape') { e.preventDefault(); this.finishEditing(false); }
    });
    input.addEventListener('blur', () => setTimeout(() => this.editing?.input === input && this.finishEditing(true), 0));
  }

  editText(tid, isNew = false) {
    const t = this.doc.texts.get(tid);
    if (!t) return;
    this.finishEditing(true);
    const ta = document.createElement('textarea');
    ta.className = 'inplace-edit text-edit';
    ta.maxLength = 100000;
    ta.value = t.text;
    ta.spellcheck = false;
    const size = (t.size || this.doc.styleOf(t).captionSize) * this.zpx;
    ta.style.fontSize = `${Math.max(11, size)}px`;
    ta.style.fontWeight = t.bold ? '700' : '400';
    ta.style.fontStyle = t.italic ? 'italic' : 'normal';
    const sp = this.toScreen(t);
    ta.style.left = `${sp.x - 3}px`;
    ta.style.top = `${sp.y - 3}px`;
    ta.rows = Math.max(1, t.text.split('\n').length);
    this.host.append(ta);
    this.editing = { type: 'text', id: tid, input: ta, isNew };
    const autosize = () => {
      ta.style.height = 'auto';
      ta.style.height = `${ta.scrollHeight + 2}px`;
      ta.style.width = 'auto';
      ta.style.width = `${Math.max(60, ta.scrollWidth + 12)}px`;
    };
    ta.addEventListener('input', autosize);
    this.render();
    ta.focus();
    ta.select();
    autosize();
    ta.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && ['s', 'tab', 'w'].includes(e.key.toLowerCase())) {
        if (e.isComposing) { e.preventDefault(); e.stopPropagation(); }
        return;
      }
      e.stopPropagation();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.finishEditing(true); }
      else if (e.key === 'Escape') { e.preventDefault(); this.finishEditing(false); }
    });
    ta.addEventListener('blur', () => setTimeout(() => this.editing?.input === ta && this.finishEditing(true), 0));
  }

  finishEditing(commit) {
    const ed = this.editing;
    if (!ed) return;
    this.editing = null;
    const val = ed.input.value;
    ed.input.remove();
    const doc = this.doc;
    if (ed.type === 'atom') {
      const a = doc.atoms.get(ed.id);
      if (commit && a && val.trim() !== labelEditText(doc, a)) {
        this.begin();
        applyLabel(doc, a, val);
        this.commit();
      }
    } else if (ed.type === 'text') {
      const t = doc.texts.get(ed.id);
      const pendingNew = !!(this.history.pending && this.history.pending.newText === ed.id);
      // Typing has not changed the model. Escape leaves the original text
      // (including automatic-name provenance) untouched; a new empty box
      // belongs to the uncommitted insertion step and is rolled back.
      if (!commit) {
        if (pendingNew) this.history.cancel();
        this.render();
        this.svg.focus({ preventScroll: true });
        return;
      }
      if (t) {
        if (pendingNew && !val.trim()) {
          this.history.cancel(); // nothing typed into a new text box
        } else {
          if (!pendingNew) this.begin();
          // (a generated name edited by hand is the user's text from then on)
          if (commit && val.trim()) { if (t.text !== val.replace(/\s+$/, '')) { t.text = val.replace(/\s+$/, ''); delete t.gen; doc.touch(); } }
          else if (!val.trim()) { doc.texts.delete(ed.id); doc.touch(); }
          this.commit();
        }
      } else if (this.history.pending) this.history.commit();
    }
    this.render();
    this.svg.focus({ preventScroll: true });
  }
}

export function isBondTool(t) { return t.kind === 'bond'; }
export { labelShown, resolveAbbr };
