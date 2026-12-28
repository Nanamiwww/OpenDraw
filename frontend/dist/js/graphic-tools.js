import { tr } from './i18n.js';
import { captureStereoTransform, allowStereoTransform } from './stereo-transform-guard.js';
// Editing of drawing objects (graphics.js): the tools that create them, their
// handles, grouping, stacking order, colours and proportional scaling.
import { v, DEG, snapAngle, clamp, unionBox, expandBox } from './util.js';
import { analyze } from './chem.js';
import { crossingChoices } from './bond-crossings.js';
import { itemBBox, exitParam } from './render.js';
import { itemToSvg } from './svgout.js';
import { atomsBox } from './arrange.js';
import { freeDirection } from './layout.js';
import { metrics, scaledStyle, ITEM_RANGE } from './styles.js';
import { checkDrawingGeometry } from './graph-limits.js';
import { labelRoom } from './label-places.js';
import { MAX_LONE_PAIRS } from './model.js';
import {
  cleanGraphic, cleanColor, graphicGeometry, graphicAtoms, ringObject, boxHandles, resizeBoxed, isBoxed, freehandPath, graphicAngle, INK,
} from './graphics.js';

export const OBJECT_TOOLS = new Set(['shape', 'bracket', 'orbital', 'symbol', 'pen', 'link', 'ringfill']);
// structure tools look through drawing objects; these may pick them up
export const picksObjects = (tool) => tool.kind === 'select' || tool.kind === 'erase' || tool.kind === 'text' || OBJECT_TOOLS.has(tool.kind);

const geometry = (ed, g) => graphicGeometry(ed.doc, g, { labels: ed.scene?.labels, exitParam, itemBox: itemBBox });
const preview = (ed, raw) => {
  const g = raw && cleanGraphic(raw, ed.doc.atoms);
  return g ? { svg: `<g opacity=".72">${geometry(ed, g).items.map((it) => itemToSvg(it)).join('')}</g>` } : null;
};

// ---------------------------------------------------------------- creating
// The curve from a to b bulging by `bend` (fraction of the length) as a cubic.
function arcPoints(a, b, bend = 0.3) {
  const u = v.sub(b, a), n = v.perp(u), k = bend * 4 / 3;
  const c1 = v.add(v.lerp(a, b, 0.18), v.mul(n, -k)), c2 = v.add(v.lerp(a, b, 0.82), v.mul(n, -k));
  return [a.x, a.y, c1.x, c1.y, c2.x, c2.y, b.x, b.y];
}
const arcMiddle = (p) => ({ x: (p[0] + 3 * p[2] + 3 * p[4] + p[6]) / 8, y: (p[1] + 3 * p[3] + 3 * p[5] + p[7]) / 8 });
const LINES = { line: {}, boldline: { style: 'bold' }, wavyline: { style: 'wavy' }, dashline: { dash: 'dash' } };

function straight(a, b, free) {
  if (free) return b;
  const t = snapAngle(Math.atan2(b.y - a.y, b.x - a.x), 15), L = v.dist(a, b);
  return { x: a.x + Math.cos(t) * L, y: a.y + Math.sin(t) * L };
}
// the box between two corners: Shift makes it even, Alt draws from the centre
function dragBox(a, b, even, centred) {
  let w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
  if (even) w = h = Math.max(w, h);
  const box=centred ? { x: a.x, y: a.y, w: 2 * w, h: 2 * h }
    : { x: a.x + (b.x < a.x ? -w : w) / 2, y: a.y + (b.y < a.y ? -h : h) / 2, w, h };
  // A horizontal or vertical drag still creates a minimum-width shape.
  box.w=Math.max(ITEM_RANGE.box[0],box.w);
  box.h=Math.max(ITEM_RANGE.box[0],box.h);
  return box;
}

// What the current tool draws for a drag from d.start to p (null: nothing yet).
function draftObject(ed, d, p, e = {}) {
  const t = ed.tool, bl = ed.bl, a = d.start, moved = d.moved;
  if (t.kind === 'shape') {
    if (LINES[t.variant]) {
      const q = moved ? straight(a, p, e.altKey) : { x: a.x + bl * 3, y: a.y };
      return { kind: 'line', x1: a.x, y1: a.y, x2: q.x, y2: q.y, ...LINES[t.variant] };
    }
    if (t.variant === 'arc') {
      const q = moved ? straight(a, p, e.altKey) : { x: a.x + bl * 3, y: a.y };
      return { kind: 'path', pts: arcPoints(a, q) };
    }
    const round = t.variant === 'circle', box = moved ? dragBox(a, p, round || e.shiftKey, e.altKey)
      : { x: a.x, y: a.y, w: bl * (round ? 2.5 : 4), h: bl * 2.5 };
    return { kind: t.variant === 'ellipse' || round ? 'ellipse' : 'rect', ...box, ...(t.variant === 'round' ? { r: bl * 0.35 } : {}) };
  }
  if (t.kind === 'bracket') {
    const style = t.variant || 'square';
    if (moved) return { kind: 'bracket', style, ...dragBox(a, p, e.shiftKey, e.altKey) };
    const hit = d.hit?.type === 'atom' ? d.hit.id : d.hit?.type === 'bond' ? ed.doc.bonds.get(d.hit.id).a : null;
    const around = hit != null && atomsBox(ed.doc, ed.currentScene(), ed.doc.fragmentOf(hit));
    return around ? bracketAround(around, bl, style) : { kind: 'bracket', style, x: a.x, y: a.y, w: bl * 3, h: bl * 3 };
  }
  if (t.kind === 'orbital') {
    const on = d.hit?.type === 'atom' ? ed.doc.atoms.get(d.hit.id) : null, at = on || a;
    let angle = 0, size = bl * (t.variant === 's' ? 0.9 : 1.05);
    if (moved) {
      let r = Math.atan2(p.y - at.y, p.x - at.x);
      if (!e.altKey) r = snapAngle(r, 15);
      angle = r / DEG + 90;
      if (e.shiftKey) size = Math.max(ITEM_RANGE.symbol[0], bl * 0.2, v.dist(at, p));
    } else if (on && (t.variant === 'lobe' || t.variant === 'hybrid')) {
      const f = freeDirection(ed.doc, on.id);
      angle = Math.atan2(f.y, f.x) / DEG + 90;
    }
    return { kind: 'orbital', type: t.variant || 'p', shade: t.shade || 'grey', x: at.x, y: at.y, size, rot: angle };
  }
  if (t.kind === 'symbol') {
    const on = !moved && d.hit?.type === 'atom' ? ed.doc.atoms.get(d.hit.id) : null;
    let at = moved ? p : a;
    if (on) {
      const f = freeDirection(ed.doc, on.id), L = ed.scene?.labels.get(on.id);
      const out = L && !L.hidden && L.box ? Math.max(0.45 * bl, Math.min((L.box.x2 - L.box.x1) / 2 + bl * 0.25, bl * 1.4)) : bl * 0.4;
      at = v.add(on, v.mul(f, out));
    }
    return { kind: 'symbol', type: t.variant, x: at.x, y: at.y, size: metrics(ed.doc.styleOf(on || {})).size };
  }
  return null;
}

function bracketAround(box, bl, style = 'square', extra = {}) {
  const b = expandBox(box, bl * 0.34), side = bl * (style === 'curly' ? 0.3 : 0.12);
  return { kind: 'bracket', style, x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2, w: b.x2 - b.x1 + 2 * side, h: b.y2 - b.y1, ...extra };
}

// ---------------------------------------------------------------- links and rings
const inPolygon = (q, pts) => {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > q.y) !== (b.y > q.y) && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
};
// the smallest ring around a point: its atoms in ring order, or null
function ringAtPoint(ed, p) {
  const doc = ed.doc;
  let best = null;
  for (const r of analyze(doc).rings.list) {
    if (best && r.atoms.length >= best.length) continue;
    if (inPolygon(p, r.atoms.map((id) => doc.atoms.get(id)))) best = r.atoms;
  }
  return best && best.length <= 60 ? best : null;
}
// What a link may start or end on: an atom, a bond (its middle) or a ring
// (its centre).
function linkEnd(ed, p, hit = ed.hitTest(p, { graphics: false })) {
  const doc = ed.doc;
  let ids = hit?.type === 'atom' ? [hit.id] : hit?.type === 'bond' ? [doc.bonds.get(hit.id).a, doc.bonds.get(hit.id).b] : hit ? null : ringAtPoint(ed, p);
  if (ids && ids.length > 24) ids = null;
  if (!ids) return null;
  const at = ids.reduce((s, id) => { const a = doc.atoms.get(id); return { x: s.x + a.x / ids.length, y: s.y + a.y / ids.length }; }, { x: 0, y: 0 });
  return { ids, at };
}
const overlap = (a, b) => a.some((id) => b.includes(id));

function linkPreview(ed, d, p) {
  const from = d.linkFrom, to = linkEnd(ed, p);
  if (!from) return to ? { target: to.at } : null;
  if (to && !overlap(from.ids, to.ids)) {
    const pr = preview(ed, { kind: 'link', a: from.ids, b: to.ids, style: ed.tool.variant }) || {};
    return { ...pr, target: to.at };
  }
  return { lines: [[from.at, p]], target: from.at };
}

// Fill a ring, or draw its delocalised circle; doing the same again undoes it.
function paintRing(doc, atoms, { fill = null, circle = null }) {
  const old = ringObject(doc, atoms), next = { fill: old?.fill, circle: old?.circle };
  if (circle != null) next.circle = circle === 'toggle' ? !old?.circle : circle;
  if (fill !== null) next.fill = fill === old?.fill ? undefined : fill || undefined;
  if (old) doc.graphics.delete(old.id);
  const g = next.fill || next.circle ? doc.addGraphic('ring', { ...old, atoms, fill: next.fill, circle: !!next.circle }) : null;
  doc.touchGeometry();
  return g;
}

// ---------------------------------------------------------------- pointer gestures
export function beginObject(ed, base) {
  const t = ed.tool, h = handleAt(ed, base.start);
  if (h) { ed.drag = { ...base, kind: 'handle', handle: h, orig: handleOrigin(ed) }; return; }
  if (t.kind === 'pen') { ed.drag = { ...base, kind: 'pen', pts: [base.start] }; return; }
  if (t.kind === 'link') { ed.drag = { ...base, kind: 'link', linkFrom: linkEnd(ed, base.start) }; return; }
  if (t.kind === 'ringfill') { ed.drag = { ...base, kind: 'click' }; return; }
  ed.drag = { ...base, kind: 'object' };
}

const tolerance = (ed) => Math.max(1.2 / ed.zpx, 0.15);
function penObject(ed, pts) {
  const t = ed.tool, first = pts[0], last = pts.at(-1);
  if (pts.length < 2) return null;
  const closed = t.variant === 'closed' || (t.variant !== 'arrow' && pts.length > 8 && v.dist(first, last) * ed.zpx < 10);
  const list = closed ? [...pts, first] : pts;
  const path = freehandPath(list, Math.max(3 / ed.zpx, ed.bl * 0.08));
  return path.length >= 8 ? { kind: 'path', pts: path, closed, ...(t.variant === 'arrow' ? { head: 'end' } : {}) } : null;
}

export function dragObject(ed, d, p, e) {
  if (d.kind === 'pen') {
    if (v.dist(d.pts.at(-1), p) >= tolerance(ed)) d.pts.push(p);
    ed.preview = d.pts.length > 1 ? { pen: d.pts } : null;
  } else if (d.kind === 'link') ed.preview = linkPreview(ed, d, p);
  else ed.preview = preview(ed, draftObject(ed, d, p, e));
  ed.renderOverlay();
}

export function hoverObject(ed, p, hit) {
  const t = ed.tool;
  if (t.kind === 'link') return linkPreview(ed, {}, p);
  if (t.kind === 'ringfill') {
    const ids = !hit || hit.type === 'graphic' ? ringAtPoint(ed, p) : null;
    return ids && preview(ed, t.variant === 'circle' ? { kind: 'ring', atoms: ids, circle: true } : { kind: 'ring', atoms: ids, fill: t.color || '#ffe39a' });
  }
  if (t.kind === 'orbital' || (t.kind === 'symbol' && !(hit?.type === 'atom' && onAtom(t))))
    return preview(ed, draftObject(ed, { start: p, hit, moved: false }, p));
  return null;
}
const onAtom = (t) => t.variant === 'lone-pair' || t.variant === 'electron';

export function finishObject(ed, d, p, e = {}) {
  const doc = ed.doc, t = ed.tool;
  if (d.kind === 'link') {
    const a = d.linkFrom, b = d.moved ? linkEnd(ed, p) : null;
    if (!a || !b || overlap(a.ids, b.ids)) {
      if (d.moved) ed.app.ui?.toast(tr('从一个原子、键中点或环中心拖到另一个，才能画出连线'), 'info');
      return;
    }
    add(ed, { kind: 'link', a: a.ids, b: b.ids, style: t.variant });
    return;
  }
  if (d.kind === 'pen') { if (d.moved) add(ed, penObject(ed, [...d.pts, p])); return; }
  if (t.kind === 'symbol' && !d.moved && d.hit?.type === 'atom' && onAtom(t)) {
    // electrons drawn on an atom belong to it: they move with the structure
    const a = doc.atoms.get(d.hit.id);
    ed.begin();
    if (t.variant === 'electron') a.rad = ((a.rad || 0) + 1) % 3;
    else { const n = ((a.lp || 0) + 1) % (MAX_LONE_PAIRS + 1); if (n) a.lp = n; else delete a.lp; }
    doc.touch();
    ed.commit();
    return;
  }
  add(ed, draftObject(ed, d, p, e));
}

// add one object as an undo step and select it, so its settings are at hand
function add(ed, raw) {
  if (!raw) return null;
  // Check the entire gesture before the legacy shape reader could clamp a
  // large box, truncate a long path or omit an out-of-range control point.
  try { checkDrawingGeometry({graphics:[raw]}); }
  catch(e) { ed.app.ui?.toast(e.message,'err'); return null; }
  ed.begin();
  const g = ed.doc.addGraphic(raw.kind, raw);
  const committed=ed.commit();
  if (!g) { ed.app.ui?.toast(tr('这张图的图形对象已达上限'), 'err'); return null; }
  if (!committed) return null;
  ed.clearSelection(false);
  ed.sel.graphics.add(g.id);
  ed.selectionChanged();
  return g;
}

export function clickRing(ed, p) {
  const ids = ringAtPoint(ed, p), t = ed.tool;
  if (!ids) { ed.app.ui?.toast(tr('请单击环的内部'), 'info'); return; }
  ed.begin();
  paintRing(ed.doc, ids, t.variant === 'circle' ? { circle: 'toggle' } : { fill: cleanColor(t.color) || '#ffe39a' });
  ed.commit();
}

// ---------------------------------------------------------------- handles
// One drawing object selected alone shows handles for its own geometry.
function soleGraphic(ed) {
  const s = ed.sel;
  if (s.graphics.size !== 1 || s.atoms.size + s.bonds.size + s.texts.size + s.arrows.size) return null;
  return ed.doc.graphics.get([...s.graphics][0]) || null;
}
// a text box alone: its right edge sets the width lines wrap at
function soleText(ed) {
  const s = ed.sel;
  if (s.texts.size !== 1 || s.atoms.size + s.bonds.size + s.graphics.size + s.arrows.size || ed.editing) return null;
  const t = ed.doc.texts.get([...s.texts][0]);
  return t && !t.rotation && !t.arrowAnchor ? t : null;
}

function handlesOf(ed) {
  const t = soleText(ed);
  if (t) {
    const b = ed.scene?.textGeom.get(t.id)?.box;
    if (!b) return [];
    const right = t.align !== 'right', pad = 3 / ed.zpx;
    return [{ key: 'wrap', side: right ? 1 : -1, x: right ? b.x2 + pad : b.x1 - pad, y: (b.y1 + b.y2) / 2 }];
  }
  const g = soleGraphic(ed);
  if (!g) return [];
  if (isBoxed(g)) {
    const at = boxHandles(g), small = Math.min(g.w, g.h) * ed.zpx < 26;
    const out = Object.entries(at).filter(([k]) => !small || k.length === 2).map(([key, p]) => ({ key, ...p }));
    const up = v.norm(v.sub(at.n, at.s));
    out.push({ key: 'rot', ...v.add(at.n, v.mul(Number.isFinite(up.x) ? up : { x: 0, y: -1 }, 24 / ed.zpx)), from: at.n });
    return out;
  }
  if (g.kind === 'line') return [{ key: 'p1', x: g.x1, y: g.y1 }, { key: 'p2', x: g.x2, y: g.y2 }];
  if (g.kind === 'path' && g.pts.length === 8) return [{ key: 'p1', x: g.pts[0], y: g.pts[1] }, { key: 'p2', x: g.pts[6], y: g.pts[7] }, { key: 'bend', ...arcMiddle(g.pts) }];
  if (g.kind === 'orbital') { const a = (g.rot || 0) * DEG, s = g.size * (g.type === 's' ? 0.5 : 1); return [{ key: 'tip', x: g.x + Math.sin(a) * s, y: g.y - Math.cos(a) * s }]; }
  return [];
}

export function handleAt(ed, p) {
  const tol = 8 / ed.zpx;
  let best = null, bd = tol;
  for (const h of handlesOf(ed)) { const d = v.dist(h, p); if (d < bd) { bd = d; best = h; } }
  return best;
}
export const handleOrigin = (ed) => { const o = soleGraphic(ed) || soleText(ed); return o && JSON.parse(JSON.stringify(o)); };

export function dragHandle(ed, d, p, e) {
  const doc = ed.doc, o = d.orig, key = d.handle.key;
  const t = soleText(ed), g = soleGraphic(ed);
  if (key === 'wrap' && t) {
    const span = Math.abs(p.x - o.x) * (t.align === 'center' ? 2 : 1);
    t.maxWidth = clamp(Math.round(Math.max(doc.styleOf(t).bondLength * 0.8, span) * 10) / 10,...ITEM_RANGE.textWidth);
    doc.touchGeometry(); ed.requestRender();
    return;
  }
  if (!g) return;
  if (key === 'rot') {
    let r = Math.atan2(p.y - o.y, p.x - o.x) / DEG + 90;
    if (!e.altKey) r = Math.round(r / 15) * 15;
    r = graphicAngle(r);
    if (Math.abs(r) < 1e-6) delete g.rot; else g.rot = r;
    ed.preview = { label: { at: { x: o.x, y: o.y }, text: `${Math.round(r)}°` } };
  } else if (isBoxed(g)) resizeBoxed(g, key, p, o, e.shiftKey);
  else if (g.kind === 'line') {
    const far = key === 'p1' ? { x: o.x2, y: o.y2 } : { x: o.x1, y: o.y1 }, q = straight(far, p, e.altKey);
    if (key === 'p1') { g.x1 = q.x; g.y1 = q.y; } else { g.x2 = q.x; g.y2 = q.y; }
  } else if (g.kind === 'path') {
    const a = { x: o.pts[0], y: o.pts[1] }, b = { x: o.pts[6], y: o.pts[7] };
    if (key === 'bend') {
      const n = v.norm(v.perp(v.sub(b, a))), L = v.dist(a, b) || 1, m = v.mid(a, b);
      g.pts = arcPoints(a, b, clamp(-v.dot(v.sub(p, m), n) / L, -3, 3));
    } else {
      const mid = arcMiddle(o.pts), L = v.dist(a, b) || 1, bend = -v.dot(v.sub(mid, v.mid(a, b)), v.norm(v.perp(v.sub(b, a)))) / L;
      g.pts = key === 'p1' ? arcPoints(p, b, bend) : arcPoints(a, p, bend);
    }
  } else if (g.kind === 'orbital') {
    let r = Math.atan2(p.y - o.y, p.x - o.x);
    if (!e.altKey) r = snapAngle(r, 15);
    g.size = clamp(v.dist(o, p) / (g.type === 's' ? 0.5 : 1),1,ITEM_RANGE.symbol[1]);
    const deg = graphicAngle(r / DEG + 90);
    if (Math.abs(deg) < 1e-6 || g.type === 's') delete g.rot; else g.rot = deg;
  }
  doc.touchGeometry();
  ed.requestRender();
}

export function handlesSvg(ed) {
  const hs = handlesOf(ed);
  if (!hs.length) return '';
  const o = [], S = (p) => ed.toScreen(p), f = (n) => n.toFixed(1);
  for (const h of hs) {
    const p = S(h);
    if (h.key === 'rot') {
      const q = S(h.from);
      o.push(`<line x1="${f(q.x)}" y1="${f(q.y)}" x2="${f(p.x)}" y2="${f(p.y)}" stroke="#1f6fc5" stroke-width="1"/><circle class="obj-handle rot" cx="${f(p.x)}" cy="${f(p.y)}" r="5.5" fill="#fff" stroke="#1f6fc5" stroke-width="1.5"/>`);
    } else if (h.key === 'wrap') o.push(`<rect class="obj-handle wrap" x="${f(p.x - 3)}" y="${f(p.y - 9)}" width="6" height="18" rx="3" fill="#fff" stroke="#1f6fc5" stroke-width="1.4"/>`);
    else if (h.key === 'bend' || h.key === 'tip') o.push(`<rect class="obj-handle" x="${f(p.x - 4)}" y="${f(p.y - 4)}" width="8" height="8" fill="#1f6fc5" stroke="#fff" stroke-width="1"/>`);
    else if (h.key === 'p1' || h.key === 'p2') o.push(`<circle class="obj-handle" cx="${f(p.x)}" cy="${f(p.y)}" r="4.5" fill="#fff" stroke="#1f6fc5" stroke-width="1.5"/>`);
    else o.push(`<rect class="obj-handle" x="${f(p.x - 3.5)}" y="${f(p.y - 3.5)}" width="7" height="7" fill="#fff" stroke="#1f6fc5" stroke-width="1.4"/>`);
  }
  return o.join('');
}

// ---------------------------------------------------------------- scaling
const r2 = (x) => Math.round(x * 100) / 100;

// Enlarge or shrink what `orig` (captureSelection) holds by k about a point.
// Text size, line width and labels follow unless `positions` is set, so a
// scheme keeps its look; every object remembers its scaled style.
function scaleCaptured(ed, orig, base, k, o, positions = false) {
  const doc = ed.doc, map = (q) => ({ x: o.x + (q.x - o.x) * k, y: o.y + (q.y - o.y) * k });
  ed.restoreMove(orig, map);
  doc.styles = Object.assign(Object.create(null), JSON.parse(JSON.stringify(base.styles)));
  const sids = new Map();
  const restyle = (obj, sid) => {
    if (positions || Math.abs(k - 1) < 1e-6) { if (sid) obj.sid = sid; else delete obj.sid; return; }
    const key = sid || '';
    if (!sids.has(key)) {
      const next = scaledStyle(sid ? base.styles[sid] : doc.style, k);
      sids.set(key, sameLook(next, doc.style) ? null : doc.ensureStyle(next));
    }
    if (sids.get(key)) obj.sid = sids.get(key); else delete obj.sid;
  };
  for (const [kind, id, was] of base.objects) {
    const obj = doc[kind].get(id);
    if (!obj) continue;
    restyle(obj, was.sid);
    if (kind === 'texts' && !positions) {
      if (was.size != null) obj.size = clamp(r2(was.size * k),...ITEM_RANGE.textSize);
      if (was.maxWidth != null) obj.maxWidth = clamp(r2(was.maxWidth * k),...ITEM_RANGE.textWidth);
    }
    if (kind === 'graphics' && !positions && was.lw != null) obj.lw = clamp(r2(was.lw * k),...ITEM_RANGE.graphicLine);
    if (kind === 'graphics' && positions && obj.kind === 'symbol') obj.size = was.size;
  }
  doc.pruneStyles();
  doc.touch();
  base.room?.settle(map, false);
}
const sameLook = (a, b) => a.headLength===b.headLength&&a.headWidth===b.headWidth&&['bondLength', 'lineWidth', 'boldWidth', 'marginWidth', 'hashSpacing', 'bondSpacing', 'labelSize', 'captionSize'].every((k) => Math.abs(a[k] - b[k]) < 0.006) && a.labelFont === b.labelFont && a.captionFont === b.captionFont;

function scaleBase(ed) {
  const doc = ed.doc, objects = [], atoms = ed.selectedAtomIds();
  const add = (kind, id) => { const o = doc[kind].get(id); if (o) objects.push([kind, id, { sid: o.sid, size: o.size, maxWidth: o.maxWidth, lw: o.lw }]); };
  for (const id of atoms) add('atoms', id);
  for (const b of doc.bondsWithin(atoms)) add('bonds', b.id);
  for (const id of ed.sel.texts) add('texts', id);
  for (const id of ed.sel.arrows) add('arrows', id);
  // captions of the scaled arrows keep their place beside the shaft
  for (const id of doc.arrowCaptions) if (ed.sel.arrows.has(doc.texts.get(id)?.arrowAnchor?.id) && !ed.sel.texts.has(id)) add('texts', id);
  for (const id of doc.graphicsWith(atoms, ed.sel.graphics)) add('graphics', id);
  return { styles: JSON.parse(JSON.stringify(doc.styles)), objects, room: labelRoom(doc, atoms) };
}

export function beginScale(ed, base) {
  const b = ed.selectionView().box;
  ed.drag = { ...base, kind: 'scale', stereoGuard:captureStereoTransform(ed), origin: { x: b.x1, y: b.y1 }, corner: { x: b.x2, y: b.y2 }, orig: ed.captureSelection(), base: scaleBase(ed) };
}
export function dragScale(ed, d, p, e) {
  const u = v.sub(d.corner, d.origin), l = v.dot(u, u) || 1;
  const from = v.sub(d.start, d.corner); // keep the pointer where it took hold
  let k = v.dot(v.sub(v.sub(p, from), d.origin), u) / l;
  if (!e.altKey) k = Math.round(k * 20) / 20;
  k = clamp(k, 0.1, 10);
  d.factor = k;
  scaleCaptured(ed, d.orig, d.base, k, d.origin, e.shiftKey);
  ed.preview = { label: { at: { x: p.x + 12 / ed.zpx, y: p.y + 14 / ed.zpx }, text: `${Math.round(k * 100)}%` } };
  ed.requestRender();
}
export function scaleSelection(ed, k, positions = false) {
  const b = ed.selectionBox(ed.currentScene());
  if (!b || !(k > 0)) return false;
  const guard=captureStereoTransform(ed);
  ed.begin();
  scaleCaptured(ed, ed.captureSelection(), scaleBase(ed), clamp(k, 0.05, 20), { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }, positions);
  return allowStereoTransform(ed,guard) && ed.commit();
}

// ---------------------------------------------------------------- groups
const GROUPED = ['atoms', 'texts', 'arrows', 'graphics'];
const groupedObjects = (ed) => {
  const doc = ed.doc, out = [];
  const atoms = new Set(ed.selectedFragments().flat());
  for (const id of atoms) out.push(doc.atoms.get(id));
  for (const kind of ['texts', 'arrows', 'graphics']) for (const id of ed.sel[kind]) { const o = doc[kind].get(id); if (o && !(kind === 'texts' && o.arrowAnchor)) out.push(o); }
  return out.filter(Boolean);
};
// number of separate things a selection holds (a structure counts once)
export const groupable = (ed) => ed.selectedFragments().length + [...ed.sel.texts].filter((id) => !ed.doc.texts.get(id)?.arrowAnchor).length + ed.sel.arrows.size +
  [...ed.sel.graphics].filter((id) => !graphicAtoms(ed.doc.graphics.get(id))).length;
export const hasGroup = (ed) => groupedObjects(ed).some((o) => o.grp);

export function groupSelection(ed) {
  if (groupable(ed) < 2) { ed.app.ui?.toast(tr('请先选中两个以上的对象再组合'), 'info'); return; }
  ed.begin();
  const n = ed.doc.newGroup();
  for (const o of groupedObjects(ed)) o.grp = n;
  ed.doc.touchGeometry();
  ed.commit();
  expandGroups(ed);
  ed.selectionChanged();
  ed.app.ui?.toast(tr('已组合：单击其中任意一个会选中整组，按住 Alt 单击只选一个'), 'ok');
}
export function ungroupSelection(ed) {
  const gone = new Set(groupedObjects(ed).map((o) => o.grp).filter(Boolean));
  if (!gone.size) { ed.app.ui?.toast(tr('所选内容没有组合'), 'info'); return; }
  ed.begin();
  for (const kind of GROUPED) for (const o of ed.doc[kind].values()) if (gone.has(o.grp)) delete o.grp;
  ed.doc.touchGeometry();
  ed.commit();
  ed.selectionChanged();
}

// Add the rest of every group the selection touches. A structure that grew
// after it was grouped still counts as a whole.
export function expandGroups(ed) {
  const doc = ed.doc, s = ed.sel;
  let any = false;
  for (const kind of GROUPED) for (const o of doc[kind].values()) if (o.grp) { any = true; break; }
  if (!any) return false;
  const want = new Set();
  for (const f of ed.selectedFragments()) for (const id of f) { const g = doc.atoms.get(id).grp; if (g) want.add(g); }
  for (const kind of ['texts', 'arrows', 'graphics']) for (const id of s[kind]) { const g = doc[kind].get(id)?.grp; if (g) want.add(g); }
  if (!want.size) return false;
  const seen = new Set();
  for (const a of doc.atoms.values()) {
    if (!want.has(a.grp) || seen.has(a.id)) continue;
    const f = doc.fragmentOf(a.id);
    f.forEach((id) => { seen.add(id); s.atoms.add(id); });
    for (const b of doc.bondsWithin(new Set(f))) s.bonds.add(b.id);
  }
  for (const kind of ['texts', 'arrows', 'graphics']) for (const o of doc[kind].values()) if (want.has(o.grp)) s[kind].add(o.id);
  return true;
}

// ---------------------------------------------------------------- order and colour
// One selected bond. A box around a whole structure must not assign
// arbitrary crossing priorities to all of its bonds.
export function crossingSelection(ed) {
  const s=ed.sel;
  if (s.bonds.size!==1 || s.texts.size || s.arrows.size || s.graphics.size) return null;
  const b=ed.doc.bonds.get(s.bonds.values().next().value);
  if (!b || [...s.atoms].some(id=>id!==b.a&&id!==b.b)) return null;
  return {b,choices:crossingChoices(ed.doc,analyze(ed.doc).rings,ed.currentScene(),b)};
}
export function restack(ed, where) {
  const crossing=crossingSelection(ed);
  if (crossing) {
    if (!Object.hasOwn(crossing.choices,where)) return;
    apply(ed,[crossing.b],b=>setField(b,'crossingOrder',crossing.choices[where]));
    ed.app.ui?.refreshProps();
    return;
  }
  const doc = ed.doc, all = [];
  for (const kind of ['texts', 'arrows', 'graphics']) for (const o of doc[kind].values()) all.push(o.z || 0);
  const picked = ['texts', 'arrows', 'graphics'].flatMap((kind) => [...ed.sel[kind]].map((id) => doc[kind].get(id))).filter(Boolean);
  if (!picked.length) return;
  const z = where === 'front' ? Math.max(0, ...all) + 1 : where === 'back' ? Math.min(0, ...all) - 1 : 0;
  apply(ed, picked, (o) => setField(o, 'z', z));
  ed.app.ui?.refreshProps();
}

// One undo step, and none when every object already was as wanted.
function setField(o, key, value) {
  if ((o[key] || null) === (value || null)) return false;
  if (value) o[key] = value; else delete o[key];
  return true;
}
function apply(ed, list, fn) {
  let any = false;
  ed.begin();
  for (const o of list) if (o && fn(o)) any = true;
  if (any) ed.doc.touchGeometry();
  ed.commit();
}

// color: '#rrggbb', or null for the document's own colour
export function colorSelection(ed, color) {
  const doc = ed.doc, c = cleanColor(color), atoms = ed.selectedAtomIds(), s = ed.sel, from = (kind) => [...s[kind]].map((id) => doc[kind].get(id));
  const bonds = doc.bondsWithin(atoms).filter((b) => s.bonds.has(b.id) || (s.atoms.has(b.a) && s.atoms.has(b.b)));
  apply(ed, [...[...atoms].map((id) => doc.atoms.get(id)), ...bonds, ...from('texts'), ...from('arrows'), ...from('graphics')],
    (o) => (o.kind === 'ring' && o.fill && c ? setField(o, 'fill', c) : setField(o, 'color', c === INK ? null : c)));
}
export function highlightSelection(ed, color) {
  const doc = ed.doc, c = cleanColor(color), atoms = ed.selectedAtomIds(), s = ed.sel;
  const list = [...[...atoms].filter((id) => !c || s.atoms.has(id)).map((id) => doc.atoms.get(id)),
    ...doc.bondsWithin(atoms).filter((b) => !c || s.bonds.has(b.id) || (s.atoms.has(b.a) && s.atoms.has(b.b)))];
  apply(ed, list, (o) => setField(o, 'hl', c));
}

// a bracket pair around everything selected
export function bracketSelection(ed, style = 'square', extra = {}) {
  const scene = ed.currentScene();
  let box = ed.frameBox(scene);
  for (const id of ed.sel.graphics) box = unionBox(box, scene.graphicGeom.get(id)?.box);
  if (!box) { ed.app.ui?.toast(tr('请先选中要放进括号的内容'), 'info'); return null; }
  const g = add(ed, bracketAround(box, ed.bl, style, extra));
  return g;
}
