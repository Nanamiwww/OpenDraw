// What is drawn on a structure follows when it is redrawn: an orbital, a sign
// or the end of an electron-pushing arrow its atom, as an atom number grouped
// with the structure does, a bracket or a frame the structures inside it. Ring fills, circles and links follow their atoms anyway.
import { atomsBox, textBox } from './arrange.js';
import { buildScene } from './render.js';
import { isBoxed, moveGraphic } from './graphics.js';

const TURN = Math.PI * 2;
const wrap = (a) => a - TURN * Math.round(a / TURN);
const holds = (b, p) => p.x > b.x1 && p.x < b.x2 && p.y > b.y1 && p.y < b.y2;
const edges = (g) => ({ x1: g.x - g.w / 2, y1: g.y - g.h / 2, x2: g.x + g.w / 2, y2: g.y + g.h / 2 });
const apart = (a, list) => Math.min(Math.PI, ...list.map((b) => Math.abs(wrap(a - b))));

// Atom numbers, (R) and other short texts that are grouped with a structure and
// stand at one of its atoms: text → {atom, c: its centre}
export function atomTexts(doc, scene = null) {
  const out = new Map(), reach = doc.style.bondLength * 0.9;
  for (const t of doc.texts.values()) {
    if (!t.grp || t.gen || t.arrowAnchor || t.text.length > 12) continue;
    const b = textBox(doc, scene ||= buildScene(doc), t.id);
    if (!b) continue;
    const c = { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 };
    let atom = null, d = reach;
    for (const a of doc.atoms.values()) { const k = Math.hypot(a.x - c.x, a.y - c.y); if (k < d) { d = k; atom = a; } }
    if (atom?.grp === t.grp) out.set(t, { atom, c });
  }
  return out;
}

// Notes where the objects stand before `atoms` move; the function returned puts
// them where they belong afterwards.
export function objectsOn(doc, atoms) {
  const moving = new Set(atoms), all = [...doc.atoms.values()], spots = [], boxes = [], bl = doc.style.bondLength;
  const bonds = (id) => new Map(doc.neighbors(id).map(({ atom }) => [atom.id, Math.atan2(atom.y - doc.atoms.get(id).y, atom.x - doc.atoms.get(id).x)]));
  const spot = (p, reach, put) => {
    let best = null, d = reach;
    for (const a of all) { const k = Math.hypot(a.x - p.x, a.y - p.y); if (k < d) { d = k; best = a; } }
    if (!best || !moving.has(best.id)) return false;
    spots.push({ id: best.id, x: best.x, y: best.y, r: d, angle: Math.atan2(p.y - best.y, p.x - best.x), bonds: bonds(best.id), put });
    return true;
  };
  const loose = [];
  for (const g of doc.graphics.values()) {
    if (g.kind === 'orbital') spot(g, bl * 1.2, (p, turned) => { moveGraphic(g, p.x - g.x, p.y - g.y); if (Math.abs(turned) > 1e-6) g.rot = (((g.rot || 0) + turned * 360 / TURN) % 360 + 360) % 360; });
    else if (g.kind === 'symbol') { if (!spot(g, bl * 1.6, (p) => moveGraphic(g, p.x - g.x, p.y - g.y))) loose.push(g); }
    else if (isBoxed(g) && !g.rot) {
      const b = edges(g), inside = all.filter((a) => holds(b, a)).map((a) => a.id);
      if (inside.some((id) => moving.has(id))) boxes.push({ g, b, inside });
    }
  }
  for (const r of doc.arrows.values()) if (r.kind === 'curved' || r.kind === 'fishhook') for (const k of ['1', '2'])
    spot({ x: r['x' + k], y: r['y' + k] }, bl * 0.9, (p) => { r['x' + k] = p.x; r['y' + k] = p.y; });
  for (const [t, { c }] of atomTexts(doc)) { const { x, y } = t; spot(c, bl * 0.9, (p) => { t.x = x + p.x - c.x; t.y = y + p.y - c.y; }); }
  if (!spots.length && !boxes.length) return () => false;
  const corner = (b, p) => ['x1', 'x2'].flatMap((x) => ['y1', 'y2'].map((y) => ({ x, y, d: Math.hypot(b[x] - p.x, b[y] - p.y) }))).sort((m, n) => m.d - n.d)[0];
  const marks = loose.map((g) => ({ g, ...boxes.map((q) => ({ q, at: corner(q.b, g) })).sort((m, n) => m.at.d - n.at.d)[0] })).filter((m) => m.q && m.at.d < bl * 1.6);
  if (boxes.length) { const scene = buildScene(doc); for (const q of boxes) q.ink = atomsBox(doc, scene, q.inside); }
  return () => {
    for (const s of spots) {
      const a = doc.atoms.get(s.id), now = bonds(s.id);
      // A stationary anchor must keep exactly the same annotation, even
      // when a different molecule in this selection has been resized.
      if (a.x === s.x && a.y === s.y && now.size === s.bonds.size &&
          [...now].every(([id, angle]) => s.bonds.get(id) === angle)) continue;
      let x = 0, y = 0;
      for (const [id, was] of s.bonds) if (now.has(id)) { const d = now.get(id) - was; x += Math.cos(d); y += Math.sin(d); }
      const turned = Math.hypot(x, y) > 0.3 ? Math.atan2(y, x) : 0, dirs = [...now.values()], clear = Math.min(Math.PI / 4, apart(s.angle, [...s.bonds.values()])) - 0.02;
      // (a redrawn centre may have its bonds in another order: keep off them)
      let angle = s.angle + turned;
      for (let k = 1; k <= 24 && s.r > bl * 0.3 && apart(angle, dirs) < clear; k++) angle = s.angle + turned + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12;
      s.put({ x: a.x + Math.cos(angle) * s.r, y: a.y + Math.sin(angle) * s.r }, turned);
    }
    if (boxes.length) {
      const scene = buildScene(doc);
      for (const { g, b, inside, ink } of boxes) {
        const now = atomsBox(doc, scene, inside);
        if (now.x1 === ink.x1 && now.y1 === ink.y1 && now.x2 === ink.x2 && now.y2 === ink.y2) continue;
        const x1 = b.x1 + (now.x1 - ink.x1), x2 = b.x2 + (now.x2 - ink.x2);
        const y1 = b.y1 + (now.y1 - ink.y1), y2 = b.y2 + (now.y2 - ink.y2);
        if (x2 - x1 > 1 && y2 - y1 > 1) Object.assign(g, { x: (x1 + x2) / 2, y: (y1 + y2) / 2, w: x2 - x1, h: y2 - y1 });
      }
      for (const { g, q, at } of marks) {
        const b = edges(q.g), dx = b[at.x] - q.b[at.x], dy = b[at.y] - q.b[at.y];
        if (dx || dy) moveGraphic(g, dx, dy);
      }
    }
    doc.touchGeometry();
    return true;
  };
}
