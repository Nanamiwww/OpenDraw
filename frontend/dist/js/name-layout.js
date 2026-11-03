// Reflow bound automatic names after a whole structure is rotated/flipped.
// Keep each structure and its labels together; expand spacing between selected
// structures when necessary. Only translations are added to the user's edit.
// Spelling, provenance and manual text are untouched, in the same undo step.
import { atomsBox, arrowBox, textBox } from './arrange.js';
import { layoutText } from './render.js';
import { unionBox } from './util.js';

export function reflowTransformedNames(doc, scene, movedAtoms) {
  if (!movedAtoms.size) return false;
  const fragments = doc.fragments(), fragmentOf = new Map();
  for (const f of fragments) for (const id of f) fragmentOf.set(id, f);
  const groups = new Map();
  for (const t of doc.texts.values()) {
    const ids = t.gen?.atoms;
    if (!ids?.length || !ids.every(id => movedAtoms.has(id) && doc.atoms.has(id))) continue;
    const set = new Set(ids);
    // Do not attach an old/incomplete binding to a partly selected structure,
    // nor split a salt's multi-fragment name when only one fragment is moved.
    const fs = new Set(ids.map(id => fragmentOf.get(id)));
    if ([...fs].some(f => !f || f.some(id => !set.has(id)))) continue;
    const key = [...set].sort((a, b) => a - b).join(',');
    if (!groups.has(key)) groups.set(key, { ids: [...set], texts: [], box: atomsBox(doc, scene, set) });
    groups.get(key).texts.push(t);
  }
  // Different valid bindings can overlap (a salt name plus a component name).
  // Treat their union as one moving unit, never translate shared atoms twice.
  const units = [];
  for (const g of groups.values()) {
    const hits = units.filter(u => g.ids.some(id => u.ids.includes(id)));
    for (const u of hits) {
      g.ids = [...new Set([...g.ids, ...u.ids])]; g.texts.push(...u.texts);
      units.splice(units.indexOf(u), 1);
    }
    g.box = atomsBox(doc, scene, g.ids); units.push(g);
  }
  const ordered = units.filter(g => g.box).sort((a, b) =>
    a.box.y1 - b.box.y1 || a.box.x1 - b.box.x1 || Math.min(...a.ids) - Math.min(...b.ids));
  const movingTexts = new Set(ordered.flatMap(g => g.texts.map(t => t.id)));
  const movingAtoms = new Set(ordered.flatMap(g => g.ids));
  if (!movingTexts.size) return false;
  const obstacles = fragments.filter(f => !f.some(id => movingAtoms.has(id)))
    .map(f => atomsBox(doc, scene, f)).filter(Boolean);
  for (const id of doc.texts.keys()) {
    if (!movingTexts.has(id)) { const b = textBox(doc, scene, id); if (b) obstacles.push(b); }
  }
  for (const id of doc.arrows.keys()) { const b = arrowBox(doc, scene, id); if (b) obstacles.push(b); }
  let changed = false;
  for (const g of ordered) {
    const bl = doc.styleOf(doc.atoms.get(g.ids[0])).bondLength, gap = bl * .2;
    const cx = (g.box.x1 + g.box.x2) / 2;
    // Keep the whole bilingual block together when avoiding other objects.
    const rank = t => t.gen.lang === 'en' ? 0 : t.gen.lang === 'zh' ? 1 : 2;
    g.texts.sort((a, b) => rank(a) - rank(b) || a.id - b.id);
    const placements = [];
    let block = g.box, y = g.box.y2 + bl * .55;
    for (const t of g.texts) {
      const zero = layoutText(doc, { ...t, x: 0, y: 0 }).box;
      const x = cx - (zero.x1 + zero.x2) / 2;
      const b = { x1: zero.x1 + x, x2: zero.x2 + x, y1: y, y2: y + zero.y2 - zero.y1 };
      placements.push({ t, x, y }); block = unionBox(block, b);
      y = b.y2 + gap;
    }
    let dy = 0;
    // Each collision moves below at least one obstacle's bottom. Thus the
    // finite obstacle list bounds the search without a "give up and overlap".
    for (let i = 0; i <= obstacles.length; i++) {
      const hits = obstacles.filter(o => o.x1 < block.x2 + gap && o.x2 > block.x1 - gap &&
        o.y1 < block.y2 + dy + gap && o.y2 > block.y1 + dy - gap);
      if (!hits.length) break;
      dy = Math.max(...hits.map(o => o.y2)) + gap - block.y1 + 1e-6;
    }
    if (dy) for (const id of g.ids) { doc.atoms.get(id).y += dy; changed = true; }
    for (const p of placements) {
      const y = p.y + dy;
      if (Math.abs(p.t.x - p.x) > 1e-6 || Math.abs(p.t.y - y) > 1e-6) {
        p.t.x = p.x; p.t.y = y; changed = true;
      }
    }
    obstacles.push({ ...block, y1: block.y1 + dy, y2: block.y2 + dy });
  }
  if (changed) doc.touch();
  return changed;
}
