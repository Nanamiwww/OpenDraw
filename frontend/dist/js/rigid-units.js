// Objects that keep their places relative to each other when a page is laid out.
import { v, unionBox } from './util.js';
import { arrowBox, graphicBox, textBox, layoutUnits, ownGraphics } from './arrange.js';
import { graphicAtoms, isBoxed } from './graphics.js';

const STEP = new Set(['arrow', 'equil', 'retro', 'resonance', 'noreact', 'dashed', 'block']);
export const isStepArrow = (r) => STEP.has(r.kind) && !r.curv && Math.hypot(r.x2 - r.x1, r.y2 - r.y1) > 1e-3;
const cx = (b) => (b.x1 + b.x2) / 2, cy = (b) => (b.y1 + b.y2) / 2;
export const grown = (b, m) => ({ x1: b.x1 - m, y1: b.y1 - m, x2: b.x2 + m, y2: b.y2 + m });
export const holds = (b, p) => p.x >= b.x1 && p.x <= b.x2 && p.y >= b.y1 && p.y <= b.y2;
export const mid = (b) => ({ x: cx(b), y: cy(b) });
// how far two boxes are apart (0 when they meet)
export const apart = (a, b) => Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2));
export const union = (n) => {
  const up = Array.from({ length: n }, (_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  return { root, join: (a, b) => { up[root(b)] = root(a); } };
};

// Structures that must keep their places relative to each other are one unit:
// hydrogen-bonded partners, the contents of a bracket, a mechanism joined by
// electron-pushing arrows, an author's group.
export function rigidUnits(doc, scene, blocks, bl, selected) {
  const at = new Map(), n = blocks.length, sets = union(n), inner = [];
  blocks.forEach((b, i) => b.ids.forEach((id) => at.set(id, i)));
  const near = (p) => {
    let best = -1, d = bl * 1.2;
    blocks.forEach((b, i) => { const k = apart(b.box, { x1: p.x, y1: p.y, x2: p.x, y2: p.y }); if (k < d) { d = k; best = i; } });
    return best;
  };
  const frames = [], loose = [], others = [...doc.atoms.values()].filter((a) => !at.has(a.id));
  for (const g of doc.graphics.values()) {
    const own = graphicAtoms(g);
    if (own) { const list = [...new Set(own.map((id) => at.get(id)))]; if (list.every((i) => i != null)) list.forEach((i) => sets.join(list[0], i)); continue; }
    if (!selected(g, 'graphics') || blocks.some((b) => b.graphics.includes(g.id))) continue;
    const box = graphicBox(doc, scene, g.id);
    if (!box || (isBoxed(g) && others.some((a) => holds(box, a)))) continue; // (also around structures that stay)
    const list = blocks.map((b, i) => i).filter((i) => holds(grown(box, 1), mid(blocks[i].box)));
    if (list.length === n && n > 1 && isBoxed(g) && !g.rot) { frames.push(g.id); continue; }
    if (list.length > 1 && list.length < n) { list.forEach((i) => sets.join(list[0], i)); inner.push({ i: list[0], box, graphic: g.id }); } else loose.push(g.id);
  }
  const extra = [];
  for (const r of doc.arrows.values()) {
    if (isStepArrow(r) || !selected(r, 'arrows')) continue;
    const a = near({ x: r.x1, y: r.y1 }), b = near({ x: r.x2, y: r.y2 });
    if (a < 0 && b < 0) continue;
    if (a >= 0 && b >= 0) sets.join(a, b);
    extra.push({ i: a >= 0 ? a : b, arrow: r.id });
  }
  const groups = new Map();
  for (const [id, i] of at) { const k = doc.atoms.get(id).grp; if (k) groups.set(k, (groups.get(k) || new Set()).add(i)); }
  for (const [k, set] of groups) {
    if (set.size === n && n > 1) continue; // one group holds everything: its parts are laid out
    const [first, ...rest] = set;
    rest.forEach((i) => sets.join(first, i));
    inner.push({ i: first, grp: k, alone: !rest.length });
  }
  const units = new Map();
  blocks.forEach((b, i) => {
    const k = sets.root(i);
    if (!units.has(k)) units.set(k, { blocks: [], atoms: [], graphics: [], arrows: [], texts: [], names: [], box: null });
    const u = units.get(k);
    u.blocks.push(b);
    u.atoms.push(...b.ids); u.graphics.push(...b.graphics); u.names.push(...b.labels.map((l) => l.id));
    u.box = unionBox(u.box, b.box);
  });
  for (const { i, arrow } of extra) { const u = units.get(sets.root(i)); u.arrows.push(arrow); u.box = unionBox(u.box, arrowBox(doc, scene, arrow)); }
  for (const { i, box, graphic, grp, alone } of inner) {
    const u = units.get(sets.root(i));
    if (graphic) { u.graphics.push(graphic); u.box = unionBox(u.box, box); }
    // (a structure grouped with its label still stands in the row by itself)
    if (alone) u.core ||= u.box; else u.closed = true;
    if (!grp) continue;
    for (const [kind, boxOf] of [['arrows', arrowBox], ['texts', textBox], ['graphics', graphicBox]]) for (const o of doc[kind].values()) {
      if (o.grp !== grp || u[kind].includes(o.id) || o.arrowAnchor || (alone && kind === 'arrows' && isStepArrow(o))) continue;
      u[kind].push(o.id);
      u.names = u.names.filter((id) => kind !== 'texts' || id !== o.id);
      u.box = unionBox(u.box, boxOf(doc, scene, o.id));
    }
  }
  return { units: [...units.values()], frames, loose: loose.filter((id) => ![...units.values()].some((u) => u.graphics.includes(id))) };
}

// A frame around everything follows what it holds, at its old distances.
export function frameMargins(doc, id, box, least) {
  const g = doc.graphics.get(id), keep = (m) => Math.max(least, m);
  return { left: keep(box.x1 - (g.x - g.w / 2)), right: keep(g.x + g.w / 2 - box.x2), top: keep(box.y1 - (g.y - g.h / 2)), bottom: keep(g.y + g.h / 2 - box.y2), line: g.lw || 0.5 };
}
export function framed(doc, id, box, m) {
  const x1 = box.x1 - m.left, x2 = box.x2 + m.right, y1 = box.y1 - m.top, y2 = box.y2 + m.bottom;
  return { ...structuredClone(doc.graphics.get(id)), x: (x1 + x2) / 2, y: (y1 + y2) / 2, w: x2 - x1, h: y2 - y1 };
}

// What aligning and distributing move as one: objects of one group, linked
// structures, what a bracket or a frame holds, and with a structure its bracket
// or an orbital on it (unless these are all there is to align). A frame around
// everything stays where it is.
export function alignmentUnits(doc, scene, sel) {
  const units = layoutUnits(doc, scene, sel), kinds = { text: 'texts', arrow: 'arrows', graphic: 'graphics' };
  const object = (u) => doc[kinds[u.kind]].get(u.id), at = new Map(), groups = new Map(), joins = [], own = [], held = new Set();
  units.forEach((u, i) => {
    for (const id of u.atoms || []) at.set(id, i);
    for (const k of new Set(u.atoms ? u.atoms.map((id) => doc.atoms.get(id).grp) : [object(u).grp])) if (k) groups.set(k, [...(groups.get(k) || []), i]);
  });
  joins.push(...groups.values());
  for (const g of doc.graphics.values()) if (g.kind === 'link') joins.push([...new Set(graphicAtoms(g).map((id) => at.get(id)).filter((i) => i != null))]);
  const solid = units.flatMap((u, i) => (u.kind === 'graphic' ? [] : [i])), owner = new Map();
  ownGraphics(doc, scene, solid.map((i) => units[i].box)).own.forEach((ids, k) => ids.forEach((id) => owner.set(id, solid[k])));
  for (const [i, u] of units.entries()) {
    if (u.kind !== 'graphic' || object(u).grp) continue;
    const list = isBoxed(object(u)) ? units.map((x, k) => k).filter((k) => k !== i && holds(grown(u.box, 1), mid(units[k].box))) : [];
    if (list.length > 1 && list.length === units.length - 1) held.add(i);
    else if (list.length > 1) joins.push([i, ...list]);
    else if (list.length) own.push([i, ...list]);
    else if (owner.has(u.id)) own.push([i, owner.get(u.id)]);
  }
  const rest = units.filter((u, i) => !held.has(i)), index = new Map(rest.map((u, i) => [u, i]));
  const joined = (lists) => {
    const sets = union(rest.length), out = new Map();
    for (const list of lists) { const here = list.map((i) => index.get(units[i])).filter((i) => i != null); here.forEach((i) => sets.join(here[0], i)); }
    rest.forEach((u, i) => { const k = sets.root(i); out.set(k, [...(out.get(k) || []), u]); });
    return [...out.values()].map((parts) => (parts.length === 1 ? parts[0] : { kind: 'set', parts, box: parts.reduce((b, u) => unionBox(b, u.box), null) }));
  };
  const all = joined([...joins, ...own]);
  return all.length > 1 ? all : joined(joins);
}
