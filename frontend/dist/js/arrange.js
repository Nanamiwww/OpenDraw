// Whole-object layout: drawn boxes of structures, texts and arrows; finding
// free space for imported or pasted content; aligning and distributing.

import { itemBBox } from './render.js';
import { unionBox } from './util.js';

// drawn box of every object in a scene, keyed like the scene items' ref
// ('a' + atom id, 'b' + bond id, 't' + text id, 'r' + arrow id)
export function refBoxes(scene) {
  if (scene._refBoxes) return scene._refBoxes;
  const m = new Map();
  for (const it of scene.items) {
    if (!it.ref) continue;
    const bb = itemBBox(it);
    if (bb) m.set(it.ref, unionBox(m.get(it.ref) || null, bb));
  }
  scene._refBoxes = m;
  return m;
}

// drawn box of a set of atoms with the bonds between them and their labels
export function atomsBox(doc, scene, atomIds) {
  const rb = refBoxes(scene);
  const set = atomIds instanceof Set ? atomIds : new Set(atomIds);
  let b = null;
  for (const id of set) {
    const a = doc.atoms.get(id);
    if (!a) continue;
    b = unionBox(b, rb.get('a' + id) || { x1: a.x, y1: a.y, x2: a.x, y2: a.y });
    for (const bid of doc.bondIdsOf(id)) {
      const bd = doc.bonds.get(bid);
      if (bd && set.has(bd.a) && set.has(bd.b)) { const bb = rb.get('b' + bid); if (bb) b = unionBox(b, bb); }
    }
  }
  return b;
}

export function textBox(doc, scene, id) {
  return refBoxes(scene).get('t' + id) || scene.textGeom.get(id)?.box || null;
}

export function arrowBox(doc, scene, id) {
  const r = doc.arrows.get(id);
  if (!r) return null;
  return refBoxes(scene).get('r' + id) || { x1: Math.min(r.x1, r.x2), y1: Math.min(r.y1, r.y2), x2: Math.max(r.x1, r.x2), y2: Math.max(r.y1, r.y2) };
}

// Layout units of a selection: whole structures it touches, texts, arrows.
// sel = {atoms: ids of affected atoms, texts, arrows}
export function layoutUnits(doc, scene, sel) {
  const units = [];
  const seen = new Set();
  for (const id of sel.atoms || []) {
    if (seen.has(id) || !doc.atoms.has(id)) continue;
    const f = doc.fragmentOf(id);
    f.forEach((x) => seen.add(x));
    units.push({ kind: 'frag', atoms: f, box: atomsBox(doc, scene, f) });
  }
  for (const id of sel.texts || []) if (doc.texts.has(id)) units.push({ kind: 'text', id, box: textBox(doc, scene, id) });
  for (const id of sel.arrows || []) if (doc.arrows.has(id)) units.push({ kind: 'arrow', id, box: arrowBox(doc, scene, id) });
  return units.filter((u) => u.box);
}

// returns whether anything moved (sub-micro-point shifts count as none)
export function moveUnit(doc, u, dx, dy) {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return false;
  if (u.kind === 'frag') {
    for (const id of u.atoms) { const a = doc.atoms.get(id); if (a) { a.x += dx; a.y += dy; } }
  } else if (u.kind === 'text') {
    const t = doc.texts.get(u.id); if (t) { t.x += dx; t.y += dy; }
  } else {
    const r = doc.arrows.get(u.id); if (r) { r.x1 += dx; r.y1 += dy; r.x2 += dx; r.y2 += dy; }
  }
  u.box = { x1: u.box.x1 + dx, y1: u.box.y1 + dy, x2: u.box.x2 + dx, y2: u.box.y2 + dy };
  return true;
}

export function unionOf(boxes) {
  let b = null;
  for (const x of boxes) if (x) b = unionBox(b, x);
  return b;
}

// Align drawn boxes to the edge / centre of the selection's box; returns
// whether anything moved.
export function alignUnits(doc, units, mode) {
  const U = unionOf(units.map((u) => u.box));
  if (!U) return false;
  let moved = false;
  for (const u of units) {
    const b = u.box;
    let dx = 0, dy = 0;
    if (mode === 'left') dx = U.x1 - b.x1;
    else if (mode === 'hcenter') dx = (U.x1 + U.x2) / 2 - (b.x1 + b.x2) / 2;
    else if (mode === 'right') dx = U.x2 - b.x2;
    else if (mode === 'top') dy = U.y1 - b.y1;
    else if (mode === 'vcenter') dy = (U.y1 + U.y2) / 2 - (b.y1 + b.y2) / 2;
    else if (mode === 'bottom') dy = U.y2 - b.y2;
    if (moveUnit(doc, u, dx, dy)) moved = true;
  }
  return moved;
}

// Equal gaps between neighbouring boxes; the first and last stay where they
// are. Returns whether anything moved.
export function distributeUnits(doc, units, axis) {
  if (units.length < 3) return false;
  let moved = false;
  const k1 = axis === 'h' ? 'x1' : 'y1', k2 = axis === 'h' ? 'x2' : 'y2';
  const s = [...units].sort((a, b) => (a.box[k1] + a.box[k2]) - (b.box[k1] + b.box[k2]));
  const first = s[0], last = s[s.length - 1];
  const inner = s.slice(1, -1).reduce((t, u) => t + (u.box[k2] - u.box[k1]), 0);
  const gap = (last.box[k1] - first.box[k2] - inner) / (s.length - 1);
  let cur = first.box[k2] + gap;
  for (const u of s.slice(1, -1)) {
    const d = cur - u.box[k1];
    if (axis === 'h' ? moveUnit(doc, u, d, 0) : moveUnit(doc, u, 0, d)) moved = true;
    cur += u.box[k2] - u.box[k1] + gap;
  }
  return moved;
}

// Offsets that lay blocks out in a row (up to `perRow`, then a grid with
// aligned columns), the whole arrangement centred on (0, 0).
export function packBlocks(boxes, gap, perRow = 4) {
  const n = boxes.length;
  if (!n) return [];
  const cols = n <= perRow ? n : Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const colW = Array(cols).fill(0), rowH = Array(rows).fill(0);
  boxes.forEach((b, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    colW[c] = Math.max(colW[c], b.x2 - b.x1);
    rowH[r] = Math.max(rowH[r], b.y2 - b.y1);
  });
  const W = colW.reduce((s, w) => s + w, 0) + gap * (cols - 1);
  const H = rowH.reduce((s, h) => s + h, 0) + gap * (rows - 1);
  const colX = [], rowY = [];
  let x = -W / 2;
  for (let c = 0; c < cols; c++) { colX.push(x + colW[c] / 2); x += colW[c] + gap; }
  let y = -H / 2;
  for (let r = 0; r < rows; r++) { rowY.push(y + rowH[r] / 2); y += rowH[r] + gap; }
  return boxes.map((b, i) => ({
    dx: colX[i % cols] - (b.x1 + b.x2) / 2,
    dy: rowY[Math.floor(i / cols)] - (b.y1 + b.y2) / 2,
  }));
}

// Centre for a block of new content: clear of every obstacle by `gap`, as close
// as possible to `prefer` – same row first, then to the right, then to the
// left – and inside `view` whenever it fits there.
export function findFreeSpot(block, obstacles, prefer, view, gap) {
  const hw = (block.x2 - block.x1) / 2 + gap / 2;
  const hh = (block.y2 - block.y1) / 2 + gap / 2;
  const all = obstacles.filter(Boolean).map((b) => ({ x1: b.x1 - gap / 2, y1: b.y1 - gap / 2, x2: b.x2 + gap / 2, y2: b.y2 + gap / 2 }));
  // obstacles bucketed on a grid of cells at least as large as the block, so a
  // test looks at the few obstacles near the candidate only
  const cell = Math.max(2 * hw, 2 * hh, 1);
  const grid = new Map();
  const large = [];
  const key = (i, j) => i + ',' + j;
  for (const o of all) {
    const i1 = Math.floor(o.x1 / cell), i2 = Math.floor(o.x2 / cell);
    const j1 = Math.floor(o.y1 / cell), j2 = Math.floor(o.y2 / cell);
    if ((i2 - i1 + 1) * (j2 - j1 + 1) > 64) { large.push(o); continue; }
    for (let i = i1; i <= i2; i++) {
      for (let j = j1; j <= j2; j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(o);
      }
    }
  }
  const free = (cx, cy) => {
    const x1 = cx - hw, x2 = cx + hw, y1 = cy - hh, y2 = cy + hh;
    const overlaps = o => x1 < o.x2 && x2 > o.x1 && y1 < o.y2 && y2 > o.y1;
    if (large.some(overlaps)) return false;
    for (let i = Math.floor(x1 / cell); i <= Math.floor(x2 / cell); i++) {
      for (let j = Math.floor(y1 / cell); j <= Math.floor(y2 / cell); j++) {
        const list = grid.get(key(i, j));
        if (list?.some(overlaps)) return false;
      }
    }
    return true;
  };
  if (free(prefer.x, prefer.y)) return { x: prefer.x, y: prefer.y };
  // cost of a centre: rows away from the preferred row cost most, then the
  // left side; candidates lie on a grid through the preferred point
  const search = (x1, y1, x2, y2) => {
    if (x2 < x1 || y2 < y1) return null;
    const w = x2 - x1, h = y2 - y1;
    const step = Math.max(gap / 2, 0.5, w / 20000, h / 20000, Math.sqrt(w * h / 20000));
    const nx1 = Math.ceil((x1 - prefer.x) / step), nx2 = Math.floor((x2 - prefer.x) / step);
    const ny1 = Math.ceil((y1 - prefer.y) / step), ny2 = Math.floor((y2 - prefer.y) / step);
    if (nx1 > nx2 || ny1 > ny2) return null;
    const rows = [];
    for (let iy = ny1; iy <= ny2; iy++) rows.push(iy);
    rows.sort((a, b) => Math.abs(a) - Math.abs(b) || b - a);
    let best = null, bc = Infinity;
    for (const iy of rows) {
      const cy = prefer.y + iy * step;
      const rowCost = Math.abs(iy * step) * 10;
      if (rowCost >= bc) break; // every later row costs more than the best found
      // walk this row outwards, cheaper side first
      let r = Math.max(nx1, 0), l = Math.min(nx2, -1);
      for (;;) {
        const cr = r <= nx2 ? r * step : Infinity;
        const cl = l >= nx1 ? -l * step * 3.5 : Infinity;
        const c = Math.min(cr, cl);
        if (c === Infinity || rowCost + c >= bc) break;
        const ix = cr <= cl ? r++ : l--;
        if (free(prefer.x + ix * step, cy)) { bc = rowCost + c; best = { x: prefer.x + ix * step, y: cy }; break; }
      }
    }
    return best;
  };
  if (view) {
    const r = search(view.x1 + hw, view.y1 + hh, view.x2 - hw, view.y2 - hh);
    if (r) return r;
  }
  // nothing free in view: anywhere around the existing drawing (always succeeds
  // just outside the obstacles' extent)
  let U = view ? { ...view } : { x1: prefer.x, y1: prefer.y, x2: prefer.x, y2: prefer.y };
  for (const o of all) U = unionBox(U, o);
  U = { x1: U.x1 - 2 * hw, y1: U.y1 - 2 * hh, x2: U.x2 + 2 * hw, y2: U.y2 + 2 * hh };
  return search(U.x1, U.y1, U.x2, U.y2) || { x: U.x2 - hw, y: prefer.y };
}
