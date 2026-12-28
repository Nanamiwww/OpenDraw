// Whole-object layout: drawn boxes of structures, texts and arrows; finding
// free space for imported or pasted content; aligning and distributing.

import { itemBBox } from './render.js';
import { unionBox, deepClone } from './util.js';
import { ASCENT } from './textmetrics.js';
import { graphicAtoms, graphicPoints, isBoxed, moveGraphic } from './graphics.js';

// Optical centre of the math plus relative to the top of its text box.
export const PLUS_CENTRE = ASCENT-.33;
export const shaftCentre = r => (r.kind==='curved' || r.kind==='fishhook') ? null :
  {x:(r.x1+r.x2)/2,y:(r.y1+r.y2)/2};
export const separatorCentre = (t,scene) => !t.rotation && t.text.trim()==='+' && scene.textGeom.has(t.id)
  ? t.y+PLUS_CENTRE*scene.textGeom.get(t.id).size : null;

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

export function graphicBox(doc, scene, id) {
  return (doc.graphics.has(id) && scene.graphicGeom.get(id)?.box) || null;
}

// The size readout measures the printed marks. Transform handles keep
// using their original geometric pivots, independent of label extents.
export function selectionInk(doc, scene, sel) {
  let box = atomsBox(doc, scene, sel.atoms);
  for (const id of doc.outputTextIds(sel.atoms, sel.texts, sel.arrows)) box = unionBox(box, textBox(doc, scene, id));
  for (const id of sel.arrows) box = unionBox(box, arrowBox(doc, scene, id));
  for (const id of sel.graphics || []) box = unionBox(box, graphicBox(doc, scene, id));
  return box;
}

// Layout units of a selection: whole structures it touches, texts, arrows.
// sel = {atoms: ids of affected atoms, texts, arrows, graphics?}
export function layoutUnits(doc, scene, sel) {
  const units = [];
  const seen = new Set();
  for (const id of sel.atoms || []) {
    if (seen.has(id) || !doc.atoms.has(id)) continue;
    const f = doc.fragmentOf(id);
    f.forEach((x) => seen.add(x));
    units.push({ kind: 'frag', atoms: f, box: atomsBox(doc, scene, f) });
  }
  for (const id of sel.texts || []) if (doc.texts.has(id) && !doc.arrowCaptions.has(id)) {
    const y=separatorCentre(doc.texts.get(id),scene);
    units.push({kind:'text',id,box:textBox(doc,scene,id),center:y==null?null:{y}});
  }
  const arrows = new Map();
  for (const id of sel.arrows || []) if (doc.arrows.has(id)) arrows.set(id, arrowBox(doc, scene, id));
  if (arrows.size) for (const tid of doc.arrowCaptions) {
    const id = doc.texts.get(tid)?.arrowAnchor?.id;
    if (arrows.has(id)) arrows.set(id, unionBox(arrows.get(id), textBox(doc, scene, tid)));
  }
  for (const [id, box] of arrows) units.push({ kind:'arrow',id,box,center:shaftCentre(doc.arrows.get(id)) });
  // shapes and brackets are objects of their own; ring fills and links are not
  for (const id of sel.graphics || []) { const g = doc.graphics.get(id); if (g && !graphicAtoms(g)) units.push({ kind: 'graphic', id, box: graphicBox(doc, scene, id) }); }
  return units.filter((u) => u.box);
}

// Drawing objects that belong to one block of structures (its bracket, an
// orbital on an atom) travel with it. One that spans several blocks belongs to
// none, however small one of them is; one that touches none is an obstacle like
// any other object.
export function ownGraphics(doc, scene, boxes) {
  const own = boxes.map(() => []), apart = [];
  for (const g of doc.graphics.values()) {
    const b = !graphicAtoms(g) && graphicBox(doc, scene, g.id);
    if (!b) continue;
    let best = -1, most = 0, all = 0;
    const held = isBoxed(g) ? boxes.filter((q) => q.x1 + q.x2 > 2 * b.x1 && q.x1 + q.x2 < 2 * b.x2 && q.y1 + q.y2 > 2 * b.y1 && q.y1 + q.y2 < 2 * b.y2).length : 0;
    boxes.forEach((q, i) => {
      const w = Math.min(b.x2, q.x2) - Math.max(b.x1, q.x1), h = Math.min(b.y2, q.y2) - Math.max(b.y1, q.y1);
      if (w < 0 || h < 0) return;
      const part = (w + 0.5) * (h + 0.5);
      all += part;
      if (part > most) { most = part; best = i; }
    });
    if (best < 0) apart.push(g.id);
    else if (most > all * 0.8 && held < 2) own[best].push(g.id);
  }
  return { own, apart };
}
// boxes a generated name has to keep clear of: marks and brackets, but not a
// frame or background area, which is meant to hold the name as well
export function markBoxes(doc, scene) {
  return [...doc.graphics.values()].filter((g) => !graphicAtoms(g) && g.kind !== 'rect' && g.kind !== 'ellipse')
    .map((g) => graphicBox(doc, scene, g.id)).filter(Boolean);
}
// Absolute targets, so that applying a plan twice changes nothing.
export function movedGraphic(doc, id, dx, dy) {
  const g = deepClone(doc.graphics.get(id));
  moveGraphic(g, dx, dy);
  return g;
}
export function placeGraphics(doc, list) {
  let moved = false;
  for (const g of list || []) {
    const now = doc.graphics.get(g.id), a = graphicPoints(now), b = graphicPoints(g);
    if (!a.some((p, i) => Math.abs(p.x - b[i].x) > 1e-7 || Math.abs(p.y - b[i].y) > 1e-7)) continue;
    Object.assign(now, deepClone(g));
    moved = true;
  }
  return moved;
}

// returns whether anything moved (sub-micro-point shifts count as none)
export function moveUnit(doc, u, dx, dy) {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return false;
  if (u.kind === 'set') {
    for (const part of u.parts) moveUnit(doc, part, dx, dy);
  } else if (u.kind === 'frag') {
    for (const id of u.atoms) { const a = doc.atoms.get(id); if (a) { a.x += dx; a.y += dy; } }
  } else if (u.kind === 'text') {
    const t = doc.texts.get(u.id); if (t) { t.x += dx; t.y += dy; }
  } else if (u.kind === 'graphic') {
    const g = doc.graphics.get(u.id); if (g) moveGraphic(g, dx, dy);
  } else {
    const r = doc.arrows.get(u.id); if (r) { r.x1 += dx; r.y1 += dy; r.x2 += dx; r.y2 += dy; }
  }
  u.box = { x1: u.box.x1 + dx, y1: u.box.y1 + dy, x2: u.box.x2 + dx, y2: u.box.y2 + dy };
  if (u.center?.x!=null) u.center.x+=dx;
  if (u.center?.y!=null) u.center.y+=dy;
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
  // Use the shaft, not the bounding box of an asymmetrically captioned
  // arrow. Equal spacing and edge alignment still include all the ink.
  const axis=mode==='hcenter'?'x':mode==='vcenter'?'y':null;
  const center=u=>u.center?.[axis]??(u.box[axis+'1']+u.box[axis+'2'])/2;
  let target;
  if (axis) {
    const shafts=units.filter(u=>u.kind==='arrow' && u.center);
    let lo=Infinity,hi=-Infinity;
    for(const u of units){
      const radius=(u.box[axis+'2']-u.box[axis+'1'])/2;
      lo=Math.min(lo,center(u)-radius); hi=Math.max(hi,center(u)+radius);
    }
    target=shafts.length===1?center(shafts[0]):(lo+hi)/2;
  }
  let moved = false;
  for (const u of units) {
    const b = u.box;
    let dx = 0, dy = 0;
    if (mode === 'left') dx = U.x1 - b.x1;
    else if (mode === 'hcenter') dx = target-center(u);
    else if (mode === 'right') dx = U.x2 - b.x2;
    else if (mode === 'top') dy = U.y1 - b.y1;
    else if (mode === 'vcenter') dy = target-center(u);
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
