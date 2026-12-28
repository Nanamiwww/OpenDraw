// Read a drawn scheme of any number of steps: which structures every reaction
// arrow connects, what stands over it as conditions, and which labels belong to
// a structure. Nothing is changed and no role is written back to the document.
import { tr } from './locale-core.js';
import { v, unionBox } from './util.js';
import { arrowBox, atomsBox, textBox, graphicBox, separatorCentre } from './arrange.js';
import { graphicAtoms } from './graphics.js';
import { layoutBlocks } from './structure-grid.js';
import { rigidUnits, isStepArrow, union, apart, grown, holds, mid } from './rigid-units.js';
import { readReaction } from './reaction-source.js';
import { analysisGroups, reactionDefaults } from './stoichiometry.js';

const cx = (b) => (b.x1 + b.x2) / 2, cy = (b) => (b.y1 + b.y2) / 2, W = (b) => b.x2 - b.x1, H = (b) => b.y2 - b.y1;
const noRoute = () => new Error(tr('没有找到由箭头连接的结构。请先画出结构和反应箭头，再整理。'));

// Where a ray from `o` along `d` enters a box, or null.
function rayHit(o, d, b) {
  let lo = 0, hi = Infinity;
  for (const k of ['x', 'y']) {
    const a = b[k + '1'] - o[k], c = b[k + '2'] - o[k];
    if (Math.abs(d[k]) < 1e-9) { if (a > 0 || c < 0) return null; continue; }
    lo = Math.max(lo, Math.min(a / d[k], c / d[k]));
    hi = Math.min(hi, Math.max(a / d[k], c / d[k]));
  }
  return lo <= hi ? lo : null;
}

// A box beside the shaft of an arrow: {s} its middle along it (0 tail … 1 head),
// {share} how much of the shorter of the two lies along the other, {side} above
// or below as captions are, and the gap between box and shaft.
function beside(r, b) {
  const p = { x: r.x1, y: r.y1 }, d = v.sub({ x: r.x2, y: r.y2 }, p), L = v.len(d), u = v.mul(d, 1 / L);
  const c = v.sub(mid(b), p), q = u.x * c.y - u.y * c.x;
  const half = Math.abs(u.y) * W(b) / 2 + Math.abs(u.x) * H(b) / 2, long = Math.abs(u.x) * W(b) / 2 + Math.abs(u.y) * H(b) / 2, t = v.dot(c, u);
  const share = (Math.min(L, t + long) - Math.max(0, t - long)) / Math.max(1e-6, Math.min(L, 2 * long));
  const flip = u.x < -1e-9 || (Math.abs(u.x) <= 1e-9 && u.y < 0) ? -1 : 1;
  return { s: t / L, share, gap: Math.abs(q) - half, side: q * flip < 0 ? 'above' : 'below', half };
}

// A wrapped arrow can miss both of its neighbours or reach the wrong
// row. Use the complete groups used by the worksheet and exchange writer.
// Values are forward (false), reversed (true) and unconfirmed (null).
function stepDirections(doc, steps, wrapped) {
  const result = new Map();
  let rows;
  for (const a of steps) {
    if (!a.rxn) continue;
    rows ??= analysisGroups(doc);
    const { source } = reactionDefaults(doc, a, rows);
    let reversed = null;
    if (source) {
      const roles = new Map();
      for (const [row, role] of source.roles) {
        if (role !== 'omit') for (const id of row.atoms) roles.set(id, role);
      }
      const back = roles.get(a.rxn[0][0][0]) === 'out';
      const expected = back ? ['out', 'agent', 'in'] : ['in', 'agent', 'out'];
      if (a.rxn.every((part, k) => part.every(([id]) => roles.get(id) === expected[k]))) reversed = back;
    }
    if (source?.wrapped && reversed != null) wrapped?.add(a.id);
    result.set(a.id, reversed);
  }
  return result;
}

// Moving a shared intermediate can affect an unselected neighbour. Check
// every imported step on the private preview before accepting the layout.
export function checkLayoutDirections(doc, preview) {
  const before = stepDirections(doc, doc.arrows.values());
  if (!before.size) return;
  const after = stepDirections(preview, preview.arrows.values());
  for (const [id, direction] of before) {
    const a = doc.arrows.get(id), b = preview.arrows.get(id);
    // Two undecidable arrangements must not hide a reversal either.
    if (after.get(id) !== direction || (direction == null &&
        (a.x2 - a.x1) * (b.x2 - b.x1) + (a.y2 - a.y1) * (b.y2 - b.y1) < 0)) {
      throw Error(tr('无法确认反应方向。请核对箭头与两侧结构的位置。'));
    }
  }
}

export function routeSource(doc, scene, sel = null) {
  if (sel && !sel.atoms.size) sel = null;
  const selected = (o, kind) => !sel || !sel[kind] || sel[kind].has(o.id);
  let steps = [...doc.arrows.values()].filter((r) => isStepArrow(r) && selected(r, 'arrows'));
  if (!steps.length) throw noRoute();
  const { blocks } = layoutBlocks(doc, scene, sel, 1);
  const bl = doc.style.bondLength;
  const { units, frames, loose } = rigidUnits(doc, scene, blocks, bl, selected);

  // objects inside a closed unit (a bracket, a group) belong to it
  const taken = new Set(units.flatMap((u) => [...u.arrows, ...u.texts, ...u.names]));
  for (const u of units) {
    if (!u.closed) { u.core ||= u.box; continue; }
    const area = grown(u.box, 1);
    for (const r of steps) if (!taken.has(r.id) && holds(area, { x: r.x1, y: r.y1 }) && holds(area, { x: r.x2, y: r.y2 })) { u.arrows.push(r.id); taken.add(r.id); }
    for (const t of doc.texts.values()) {
      const b = !taken.has(t.id) && !t.arrowAnchor && selected(t, 'texts') && textBox(doc, scene, t.id);
      if (b && holds(area, mid(b))) { u.texts.push(t.id); taken.add(t.id); }
    }
    u.texts.push(...u.names); u.names = [];
    for (const id of u.arrows) u.box = unionBox(u.box, arrowBox(doc, scene, id));
    for (const id of u.texts) u.box = unionBox(u.box, textBox(doc, scene, id));
    u.core = u.box;
  }
  steps = steps.filter((r) => !taken.has(r.id));
  if (!steps.length) throw noRoute();

  // ---- texts: plus signs, captions, participants written as text, labels
  const signs = [], free = [], anchored = new Map(steps.map((r) => [r.id, []]));
  for (const t of doc.texts.values()) {
    if (taken.has(t.id)) continue;
    const box = textBox(doc, scene, t.id);
    if (!box) continue;
    if (t.arrowAnchor) { anchored.get(t.arrowAnchor.id)?.push({ id: t.id, side: t.arrowAnchor.side, anchored: true, gap: 0 }); continue; }
    if (t.gen || !selected(t, 'texts')) continue;
    const y = separatorCentre(t, scene);
    if (y != null) signs.push({ id: t.id, x: cx(box), y, box });
    else free.push({ t, id: t.id, box });
  }
  const shafts = steps.map((r) => ({ r, box: arrowBox(doc, scene, r.id) }));
  const crossed = (a, b, but) => shafts.some(({ r }) => {
    if (but.includes(r)) return false;
    const p = { x: r.x1, y: r.y1 }, q = { x: r.x2, y: r.y2 }, side = (o, m, k) => { const z = v.cross(v.sub(m, o), v.sub(k, o)); return Math.abs(z) < 1e-6 ? 0 : Math.sign(z); };
    // collinear shafts between two points block the way as well
    const c = v.mid(p, q), along = v.sub(b, a), L = v.len(along) || 1, f = v.dot(v.sub(c, a), along) / L / L;
    if (f > 0 && f < 1 && Math.abs(v.cross(along, v.sub(c, a))) / L < bl * 0.7) return true;
    return side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0;
  });
  // A text close under a structure is its label; a number on the common line of
  // its row may stand further down. Returns how far, or null.
  const under = (f, u) => {
    const gap = f.box.y1 - u.box.y2, share = Math.min(f.box.x2, u.box.x2) - Math.max(f.box.x1, u.box.x1);
    if (gap < -bl * 0.35 || share < Math.min(W(f.box), W(u.box)) * 0.3) return null;
    return { gap: Math.max(0, gap), part: share / Math.min(W(f.box), W(u.box)), reach: bl * (Math.abs(cx(f.box) - cx(u.core)) < bl * 0.3 ? 3.6 : 1.9) };
  };
  // A structure over or under a shaft that no other arrow points at, and no plus
  // sign ties to a compound, is an agent. It is told apart first: in a scheme of
  // several rows it may stand nearer to a compound of the next row than its own.
  const row = (r) => (r.y1 + r.y2) / 2;
  const ray = (r, end) => { const p = { x: r.x1, y: r.y1 }, q = { x: r.x2, y: r.y2 }; return end === 'to' ? [q, v.norm(v.sub(q, p))] : [p, v.norm(v.sub(p, q))]; };
  const aims = (r, end, b) => { const t = rayHit(...ray(r, end), b); return t != null && t < bl * 8; };
  const stands = new Map(), named = new Set(units.filter((u) => u.names.length || u.texts.length || free.some((f) => { const k = under(f, u); return k && k.gap < k.reach; })));
  for (const u of units) {
    const q = shafts.map(({ r }) => ({ r, ...beside(r, u.box) })).filter((k) => k.share > 0.6 && k.gap > -bl * 0.3 && k.gap < bl * 2.4).sort((a, b) => a.gap - b.gap)[0];
    if (!q || shafts.some(({ r }) => r !== q.r && (aims(r, 'to', u.box) || aims(r, 'from', u.box)))) continue;
    // further off it may belong to the row beside an arrow with an open end,
    // unless it alone has no number and the arrow comes from another row
    const end = q.side === 'below' ? 'to' : 'from', beyond = (k) => (cy(k.box) - row(q.r)) * (q.side === 'below' ? 1 : -1) > bl * 1.5;
    const plain = !named.has(u) && named.size > 1 && named.size >= (units.length - 1) * 0.6 && units.some((k) => k !== u && beyond(k));
    if (q.gap > bl * 1.5 && !plain && !units.some((k) => k !== u && aims(q.r, end, grown(k.box, bl * 0.6)))) continue;
    stands.set(u, q.r);
  }
  const overShaft = (s) => shafts.map(({ r }) => ({ r, ...beside(r, s.box) })).filter((k) => k.share > 0.5 && k.gap > -bl * 0.3 && k.gap < bl * 3.5).sort((a, b) => a.gap - b.gap)[0]?.r;
  for (const s of signs) s.over = overShaft(s);
  for (const s of signs) for (const u of [...stands.keys()]) {
    const gap = Math.max(u.box.x1 - s.box.x2, s.box.x1 - u.box.x2);
    if (s.y > u.box.y1 - bl * 0.3 && s.y < u.box.y2 + bl * 0.3 && gap < bl * 3 && s.over !== stands.get(u)) stands.delete(u);
  }
  // a text between plus signs, or at the end of an arrow, takes part as a compound
  const asUnit = (f) => { const u = { atoms: [], graphics: [], arrows: [], texts: [f.id], names: [], box: f.box, core: f.box, words: true }; units.push(u); free.splice(free.indexOf(f), 1); return u; };
  for (const s of signs) for (const dir of [-1, 1]) {
    const gapTo = (b) => (dir < 0 ? s.box.x1 - b.x2 : b.x1 - s.box.x2);
    const level = (b, m) => s.y > b.y1 - m && s.y < b.y2 + m;
    const other = units.filter((u) => level(u.box, bl * 0.6) && gapTo(u.box) > -bl * 0.5).map((u) => gapTo(u.box));
    const f = free.filter((k) => level(k.box, 0) && gapTo(k.box) > -2 && gapTo(k.box) < bl * 3).sort((a, b) => gapTo(a.box) - gapTo(b.box))[0];
    if (f && gapTo(f.box) < Math.min(...other, Infinity)) asUnit(f);
  }
  // a name close over a structure belongs to it, not to the row above (a number
  // stands below; the numbers of a row share one line)
  const atop = (f) => /^\(?\d/.test(f.t.text) ? Infinity : Math.min(Infinity, ...units.filter((u) => !stands.has(u)).map((u) => { const gap = u.box.y1 - f.box.y2, share = Math.min(f.box.x2, u.box.x2) - Math.max(f.box.x1, u.box.x1); return !u.words && gap > -bl * 0.35 && share >= Math.min(W(f.box), W(u.box)) * 0.3 ? Math.max(0, gap) : Infinity; }));
  const labelled = (f) => atop(f) < bl * 1.2 || units.some((u) => { const k = under(f, u); return k && k.gap < k.reach; });
  const ends = [];
  for (const r of steps) {
    const p = { x: r.x1, y: r.y1 }, q = { x: r.x2, y: r.y2 }, u = v.norm(v.sub(q, p));
    for (const [end, o, d] of [['from', p, v.mul(u, -1)], ['to', q, u]]) {
      // (what lies along the shaft is an agent; a wide compound at the end of a
      // slanted arrow comes nearer to that end than to its middle)
      const dot = (p) => ({ x1: p.x, y1: p.y, x2: p.x, y2: p.y }), centre = dot(v.mid(p, q));
      const over = (b) => beside(r, b).share > 0.5 && apart(b, centre) <= apart(b, dot(o)) + v.dist(p, q) * 0.15;
      const best = (list, m, reach) => list.filter((k) => !over(k.box)).map((k) => ({ k, t: rayHit(o, d, grown(k.box, m)) })).filter((h) => h.t != null && h.t < reach).sort((a, b) => a.t - b.t)[0];
      let hit = best(units.filter((k) => !stands.has(k)), bl * 0.6, bl * 8);
      const word = best(free.filter((f) => !labelled(f)), bl * 0.25, bl * 3);
      if (word && (!hit || word.t < hit.t)) hit = { k: asUnit(word.k), t: word.t };
      // an upright arrow in the middle of A + B points at the plus sign
      if (Math.abs(d.y) > Math.abs(d.x)) {
        const sign = best(signs, bl * 0.6, bl * 8), k = sign && (!hit || sign.t < hit.t) && units.filter((k) => !stands.has(k) && sign.k.y > k.box.y1 - bl * 0.6 && sign.k.y < k.box.y2 + bl * 0.6).sort((a, b) => apart(a.box, sign.k.box) - apart(b.box, sign.k.box))[0];
        if (k && apart(k.box, sign.k.box) < bl * 6) hit = { k, t: sign.t };
      }
      if (!hit) hit = units.filter((k) => !stands.has(k) && !over(k.box)).map((k) => ({ k, t: apart(k.box, dot(o)) })).filter((h) => h.t < bl * 2).sort((a, b) => a.t - b.t)[0];
      if (hit && crossed(o, v.add(o, v.mul(d, hit.t + 1)), [r])) hit = null;
      ends.push({ r, end, o, d, unit: hit?.k || null });
    }
  }

  // ---- compounds that stand together: A + B
  for (const u of units) u.labels = [];
  const index = new Map(units.map((u, i) => [u, i])), sets = union(units.length);
  const wrapped = new Set(), directions = stepDirections(doc, steps, wrapped), memberships = new Map();
  for (const r of steps) {
    if (directions.get(r.id) == null) continue;
    for (const [k, part] of r.rxn.entries()) for (const [id] of part) {
      if (!memberships.has(id)) memberships.set(id, new Map());
      memberships.get(id).set(r, k);
    }
  }
  // A stray plus or a neighbouring row must not fuse two imported sides.
  const sameGroup = (u, w) => {
    const a = memberships.get(u.atoms[0]), b = memberships.get(w.atoms[0]);
    if (!a || !b) return true;
    let shared = false;
    for (const [r, k] of a) if (b.has(r)) {
      if (b.get(r) !== k) return false;
      shared = true;
    }
    return shared;
  };
  for (const s of signs) {
    const level = units.filter(u => s.y > u.box.y1 - bl * 0.6 && s.y < u.box.y2 + bl * 0.6);
    const leftward = level.filter(u => cx(u.box) < s.x).sort((a, b) => b.box.x2 - a.box.x2);
    const rightward = level.filter(u => cx(u.box) > s.x).sort((a, b) => a.box.x1 - b.box.x1);
    const middle = (l, r) => l && r && memberships.has(l.atoms[0]) && memberships.has(r.atoms[0]) &&
      Math.abs(2 * s.x - l.box.x2 - r.box.x1) < bl && Math.abs(s.y - cy(l.core)) < bl && Math.abs(s.y - cy(r.core)) < bl;
    // Next to an upright arrow only the nearest agent can be close
    // to the shaft. A centred + still links its declared neighbours.
    const together = middle(leftward[0], rightward[0]) && sameGroup(leftward[0], rightward[0]);
    const mate = u => !stands.has(u) || stands.get(u) === s.over;
    const l = together ? leftward[0] : leftward.find(mate);
    const r = together ? rightward[0] : rightward.find(mate);
    const centred = together || middle(l, r);
    const left = l && (centred || s.box.x1 - l.box.x2 < bl * 6) ? l : null;
    const right = r && (centred || r.box.x1 - s.box.x2 < bl * 6) ? r : null;
    if (left && right && sameGroup(left, right) && !crossed({ x: left.box.x2, y: s.y }, { x: right.box.x1, y: s.y }, [])) { sets.join(index.get(left), index.get(right)); s.left = left; s.right = right; } else s.alone = left || right || null;
  }
  // a sum broken at the end of a row: "A +" and "B" first in the row below, or
  // "A" last in its row and "+ B" under it
  const lead = (u, dir) => !units.some((k) => k !== u && !stands.has(k) && Math.abs(cy(k.box) - cy(u.box)) < bl * 1.5 && (cx(k.box) - cx(u.box)) * dir > 0) &&
    !shafts.some(({ r }) => Math.abs((r.y1 + r.y2) / 2 - cy(u.box)) < Math.max(bl, H(u.box) / 2) && ((r.x1 + r.x2) / 2 - cx(u.box)) * dir > 0);
  for (const s of signs) {
    if (s.left || !s.alone) continue;
    const after = cx(s.alone.box) < s.x, dir = after ? -1 : 1; // looking for the first below or the last above
    if (!lead(s.alone, after ? 1 : -1)) continue;
    const rows = units.filter((u) => !stands.has(u) && (cy(u.box) - s.y) * -dir > bl * 1.5 && lead(u, dir) && Math.abs(cy(u.box) - s.y) < bl * 25).sort((a, b) => Math.abs(cy(a.box) - s.y) - Math.abs(cy(b.box) - s.y));
    const mate = rows[0];
    // Defer imported sums until neighbouring agents have been resolved.
    if (mate && memberships.has(mate.atoms[0]) && memberships.has(s.alone.atoms[0])) continue;
    if (!mate || !sameGroup(mate, s.alone) || sets.root(index.get(mate)) === sets.root(index.get(s.alone))) continue;
    sets.join(index.get(s.alone), index.get(mate));
    [s.left, s.right] = after ? [s.alone, mate] : [mate, s.alone];
    s.split = true;
  }
  const hits = () => new Set(ends.filter((e) => e.unit).map((e) => sets.root(index.get(e.unit))));
  // what an arrow that came with a file connects counts more than its place
  for (const r of steps) {
    const rxn = readReaction(r.rxn, doc.atoms);
    if (!rxn) continue;
    const of = (part) => [...new Set(part.map(([id]) => units.find((u) => u.atoms.includes(id))))];
    const e = ends.filter((k) => k.r === r), whole = rxn.map(of);
    if ([...whole[0], ...whole[2]].some((u) => !u) || whole[0].some((u) => whole[2].includes(u))) continue;
    const flipped = directions.get(r.id);
    if (flipped != null && whole[1].every(Boolean)) {
      const over = u => {
        if (memberships.get(u.atoms[0])?.size !== 1) return false;
        // With an upright connector the co-reactant stands beside the
        // shaft, sometimes beyond an agent. Keep it off the main path.
        if (Math.abs(r.x2 - r.x1) < bl * .1) {
          const { s } = beside(r, u.core);
          return s > 0 && s < 1;
        }
        return stands.get(u) === r && cy(u.core) < row(r) && row(r) - cy(u.core) < bl * 2.5;
      };
      const inline = group => {
        const main = group.filter(u => !over(u));
        if (!main.length || main.length === group.length) return group;
        // A long participant on the previous line can cover most of
        // the shaft. Resolve a visible continuation before taking it
        // out of the sum. A true co-reactant has no such connection.
        recoverBreaks(group);
        const side = new Set(group);
        for (const s of signs) if (s.split && side.has(s.left) && side.has(s.right))
          sets.join(index.get(s.left), index.get(s.right));
        const inlineRoots = new Set(main.map(u => sets.root(index.get(u))));
        return group.filter(u => {
          if (inlineRoots.has(sets.root(index.get(u)))) return true;
          stands.set(u, r);
          return false;
        });
      };
      const left = inline(whole[0]), right = inline(whole[2]);
      for (const group of [left, right]) {
        for (const u of group) {
          sets.join(index.get(group[0]), index.get(u));
          stands.delete(u);
        }
      }
      for (const u of whole[1]) stands.set(u, r);
      e[flipped ? 1 : 0].unit = left[0];
      e[flipped ? 0 : 1].unit = right[0];
      continue;
    }
    // (a reactant may be drawn over the arrow, or come with an arrow of its own)
    const here = (u) => stands.get(u) !== r && (e.some((k) => k.unit === u) || !ends.some((k) => k.unit === u));
    const [a, , b] = whole.map((list) => list.filter(here));
    if (!a.length || !b.length) continue;
    const turned = a.includes(e[1].unit) || b.includes(e[0].unit);
    if (e.some((k) => k.unit && !a.includes(k.unit) && !b.includes(k.unit))) continue; // redrawn since
    for (const part of [a, b]) part.forEach((u) => sets.join(index.get(part[0]), index.get(u)));
    e[turned ? 1 : 0].unit ??= a[0]; e[turned ? 0 : 1].unit ??= b[0];
  }
  // agents: a group no arrow leads to or from, standing over a shaft
  const classes = () => { const m = new Map(); units.forEach((u, i) => { const k = sets.root(i); m.set(k, [...(m.get(k) || []), u]); }); return m; };
  const agents = new Map(steps.map((r) => [r.id, []]));
  const roleOf = new Map();
  let reached = hits();
  const leaves = (u, end) => ends.some((e) => e.unit && e.end === end && sets.root(index.get(e.unit)) === sets.root(index.get(u)));
  for (const [k, list] of classes()) {
    if (reached.has(k)) { roleOf.set(k, 'node'); continue; }
    const box = list.reduce((b, u) => unionBox(b, u.box), null);
    // (under a row whose arrow leads nowhere it may begin the next row, over one
    // whose arrow comes from nowhere end the row before, if nothing else does)
    const waits = (q) => {
      const open = q.side === 'below' ? 'to' : 'from', y = row(q.r);
      return q.gap > bl * 1.6 && ends.some((e) => !e.unit && e.end === open && (e.r === q.r || Math.abs(row(e.r) - y) < bl * 0.7)) &&
        !ends.some((e) => e.unit && e.end !== open && (cy(e.unit.box) - y) * (open === 'to' ? 1 : -1) > bl * 1.5 && Math.abs(cy(e.unit.box) - y) < bl * 25 && !leaves(e.unit, open));
    };
    const own = stands.get(list[0]);
    const best = own && list.every((u) => stands.get(u) === own) ? { r: own, ...beside(own, box) } : shafts.map(({ r }) => ({ r, ...beside(r, box) })).filter((q) => q.share > 0.4 && q.gap > -bl * 0.3 && q.gap < bl * 3.2 && !waits(q)).sort((a, b) => a.gap - b.gap)[0];
    if (best) { roleOf.set(k, 'agent'); agents.get(best.r.id).push({ units: list, box, side: best.side, gap: best.gap }); }
  }
  // a structure next to a compound without a plus sign: the sign is missing
  const between = (a, b) => { // the space between two boxes on one level, or null
    const space = Math.max(b.x1 - a.x2, a.x1 - b.x2), right = b.x1 > a.x1;
    if (Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1) < Math.min(H(a), H(b)) * 0.5 || space < -bl * 0.5) return null;
    const y = (Math.max(a.y1, b.y1) + Math.min(a.y2, b.y2)) / 2;
    return crossed({ x: right ? a.x2 : b.x2, y }, { x: right ? b.x1 : a.x1, y }, []) ? null : space;
  };
  // the product of one step beside the starting material of the next
  const bridge = () => { for (const p of ends.filter((e) => e.end === 'to' && e.unit)) for (const q of ends.filter((e) => e.end === 'from' && e.unit)) {
    const [i, j] = [index.get(p.unit), index.get(q.unit)], level = Math.abs(p.r.y2 - p.r.y1) < Math.abs(p.r.x2 - p.r.x1) && Math.abs(q.r.y2 - q.r.y1) < Math.abs(q.r.x2 - q.r.x1);
    if (p.r === q.r || !level || !sameGroup(p.unit, q.unit) || sets.root(i) === sets.root(j)) continue;
    const [A, B] = [i, j].map((k) => units.filter((u, n) => sets.root(n) === sets.root(k)));
    if (!A.some((a) => B.some((b) => { const space = between(a.box, b.box); return space != null && space <= bl * 3.5; }))) continue;
    roleOf.delete(sets.root(i)); roleOf.delete(sets.root(j));
    sets.join(i, j);
    roleOf.set(sets.root(i), 'node');
  } };
  bridge();
  for (let again = true; again;) {
    again = false;
    reached = new Set([...roleOf].filter(([, role]) => role === 'node').map(([k]) => k));
    for (const [k, list] of classes()) {
      if (roleOf.has(k)) continue;
      const box = list.reduce((b, u) => unionBox(b, u.box), null);
      let best = null;
      for (const [i, u] of units.entries()) {
        const j = sets.root(i);
        if (!reached.has(j) || !sameGroup(u, list[0])) continue;
        const space = between(box, u.box);
        if (space == null || space > bl * 5) continue;
        if (!best || space < best.space) best = { space, i };
      }
      if (!best) continue;
      const root = sets.root(best.i);
      sets.join(best.i, index.get(list[0]));
      roleOf.delete(k); roleOf.set(sets.root(root), 'node');
      again = true;
      break;
    }
  }
  bridge();

  // ---- nodes of the route
  const nodes = [], nodeAt = new Map();
  // A wide molecule on a neighbouring line can appear to be an agent
  // over the shaft. Once the imported sides are resolved, look again for
  // a separator at the end or start of a row, or on a row of its own.
  // Do not use these marks to join disconnected groups or infer roles.
  function recoverBreaks(list) {
    if (list.length < 2 || !memberships.size || !signs.some(s => !s.left)) return;
    const lines = [];
    for (const u of list.slice().sort((a, b) => cy(a.core) - cy(b.core))) {
      let line = lines.at(-1);
      if (!line || cy(u.core) - line.y > bl * 1.5) {
        line = { y: cy(u.core), box: u.core, first: u, last: u };
        lines.push(line);
      } else {
        line.box = unionBox(line.box, u.core);
        if (u.core.x1 < line.first.core.x1) line.first = u;
        if (u.core.x2 > line.last.core.x2) line.last = u;
      }
    }
    for (let i = 1; i < lines.length; i++) {
      const prev = lines[i - 1], next = lines[i], a = prev.last, b = next.first;
      if (!memberships.has(a.atoms[0]) || !memberships.has(b.atoms[0]) || !sameGroup(a, b)) continue;
      if (signs.some(s => s.left === a || s.right === b)) continue;
      const upper = prev.box, lower = next.box;
      if (lower.y1 <= upper.y2) continue;
      // The dialog permits very large spacing. A distant mark must
      // also agree with the measured line spacing or the two margins.
      const besideRow = gap => gap < bl * 6 || Math.abs(gap - (lower.y1 - upper.y2) / 1.6) < bl * 2;
      const found = signs.filter(s => {
        if (s.left || (s.alone && s.alone !== a && s.alone !== b)) return false;
        if (Math.abs(s.y - prev.y) < bl && s.x > upper.x2 && besideRow(s.box.x1 - upper.x2))
          return !crossed({ x: upper.x2, y: s.y }, s, []);
        if (Math.abs(s.y - next.y) < bl && s.x < lower.x1 && besideRow(lower.x1 - s.box.x2))
          return !crossed(s, { x: lower.x1, y: s.y }, []);
        const above = s.y - upper.y2, below = lower.y1 - s.y;
        return Math.min(above, below) > bl * .5 && Math.abs(above - below) < bl * 2.5 &&
          !crossed({ x: s.x, y: upper.y2 }, { x: s.x, y: lower.y1 }, []) &&
          [upper.x1, lower.x1, cx(upper), cx(lower)].some(x => Math.abs(x - s.x) < bl);
      });
      if (found.length === 1) Object.assign(found[0], { left: a, right: b, split: true });
    }
  }
  const makeNode = (list) => {
    recoverBreaks(list);
    // in reading order, over a broken row as well
    const split = signs.some((s) => s.split && list.includes(s.left));
    const items = list.slice().sort((a, b) => (split && Math.abs(cy(a.box) - cy(b.box)) > bl * 1.5 ? cy(a.box) - cy(b.box) : a.box.x1 + a.box.x2 - b.box.x1 - b.box.x2));
    const own = signs.filter((s) => s.left && items.includes(s.left)).sort((a, b) => a.x - b.x);
    const slots = Array(Math.max(0, items.length - 1)).fill(null);
    let next = 0;
    if (split) for (const s of own) { const i = items.indexOf(s.left); if (i < slots.length && !slots[i]) slots[i] = s; }
    else own.forEach((sign, i) => {
      const end = slots.length - (own.length - i), far = (j) => Math.abs((cx(items[j].box) + cx(items[j + 1].box)) / 2 - sign.x);
      while (next < end && far(next + 1) < far(next)) next++;
      if (next < slots.length) slots[next++] = sign;
    });
    const parts = [];
    items.forEach((u, i) => { if (i) parts.push(slots[i - 1] ? { sign: slots[i - 1] } : { missing: true }); parts.push({ unit: u }); });
    const box = items.reduce((b, u) => unionBox(b, u.box), null);
    return { parts, units: items, box, x: cx(box), y: items.reduce((s, u) => s + cy(u.core), 0) / items.length };
  };
  for (const [k, list] of classes()) {
    if (roleOf.get(k) === 'agent') continue;
    nodeAt.set(k, nodes.length);
    nodes.push(makeNode(list)); // (those no arrow reaches may stand alone in a row)
  }
  for (const list of agents.values()) for (const g of list) g.node = makeNode(g.units);
  const nodeOf = (u) => (u ? nodeAt.get(sets.root(index.get(u))) ?? null : null);
  const edges = steps.map((r) => {
    const [a, b] = ends.filter((e) => e.r === r);
    return { r, from: nodeOf(a.unit), to: nodeOf(b.unit), reversed: directions.get(r.id) === true };
  });
  continueRows(nodes, edges, bl);
  if (edges.some((e) => e.from === e.to)) throw new Error(tr('有一支箭头的两端指向同一组结构，请把两侧的结构分开一些再整理。'));
  if (!edges.length || edges.every((e) => nodes[e.from].empty && nodes[e.to].empty)) throw noRoute();

  // ---- conditions and labels among the remaining texts
  const used = new Set();
  for (const e of edges) e.above = [], e.below = [];
  const byArrow = new Map(edges.map((e) => [e.r.id, e]));
  for (const [id, list] of anchored) for (const c of list) { byArrow.get(id)[c.side].push(c); used.add(c.id); }
  for (const [id, list] of agents) for (const g of list) byArrow.get(id)[g.side].push({ agents: g.node, gap: g.gap });
  const places = [];
  for (const f of free) {
    const top = atop(f);
    let close = false; // along a shaft, touching a structure only with one end
    // (what stands in line with an arrow, before or behind it, is no condition)
    for (const e of edges) { const b = beside(e.r, f.box); if (b.share > 0.4 && b.gap > -bl * 0.5) { places.push({ f, e, side: b.side, gap: b.gap, half: b.half }); if (b.share > 0.8 && b.gap < bl * 1.2) close = true; } }
    for (const u of units) { const k = under(f, u); if (k && !(close && k.part < 0.6) && !(top < bl * 1.2 && top < k.gap * 0.6)) places.push({ f, u, ...k }); }
  }
  const reachOf = new Map();
  for (const p of places.sort((a, b) => a.gap - b.gap)) {
    if (used.has(p.f.id)) continue;
    const key = p.e ? p.e.r.id + p.side : p.u, reach = reachOf.get(key) ?? p.reach ?? bl * 1.8;
    if (p.gap > reach) continue;
    used.add(p.f.id);
    if (p.e) p.e[p.side].push({ id: p.f.id, gap: p.gap }); else p.u.labels.push(p.f);
    reachOf.set(key, Math.max(reach, p.gap + (p.e ? p.half * 2 : H(p.f.box)) + bl * 0.9));
  }
  // other small texts beside a structure stay beside it
  for (const f of free) {
    if (used.has(f.id)) continue;
    const u = units.filter((k) => apart(k.box, f.box) < bl * 1.2).sort((a, b) => apart(a.box, f.box) - apart(b.box, f.box))[0];
    if (u) { u.texts.push(f.id); (u.beside ||= []).push(f.box); used.add(f.id); }
  }
  for (const s of signs) {
    if (s.left) { used.add(s.id); continue; }
    if (s.alone) { s.alone.texts.push(s.id); (s.alone.beside ||= []).push(s.box); used.add(s.id); }
  }
  for (const id of loose) {
    const b = graphicBox(doc, scene, id), u = units.filter((k) => apart(k.box, b) < bl * 0.6).sort((a, c) => apart(a.box, b) - apart(c.box, b))[0];
    if (u) { u.graphics.push(id); (u.beside ||= []).push(b); }
  }
  for (const e of edges) for (const side of ['above', 'below']) e[side].sort((a, b) => !!b.anchored - !!a.anchored || a.gap - b.gap);
  // Only what belongs to the route moves; everything else is in the way.
  const route = [...new Set(edges.flatMap((e) => [e.from, e.to]))].map((i) => nodes[i]);
  const members = new Set([...route.flatMap((n) => n.units), ...edges.flatMap((e) => [...e.above, ...e.below].flatMap((c) => c.agents?.units || []))]);
  const only = { atoms: new Set(), bonds: new Set(), texts: new Set(), arrows: new Set(edges.map((e) => e.r.id)), graphics: new Set(frames) };
  for (const u of members) {
    for (const id of u.atoms) only.atoms.add(id);
    for (const id of [...u.texts, ...u.names, ...u.labels.map((l) => l.id)]) only.texts.add(id);
    for (const id of u.arrows) only.arrows.add(id);
    for (const id of u.graphics) only.graphics.add(id);
  }
  for (const n of [...route, ...edges.flatMap((e) => [...e.above, ...e.below].map((c) => c.agents).filter(Boolean))]) for (const p of n.parts) if (p.sign) only.texts.add(p.sign.id);
  for (const e of edges) for (const c of [...e.above, ...e.below]) if (c.id) only.texts.add(c.id);
  for (const b of doc.bondsWithin(only.atoms)) only.bonds.add(b.id);
  const fixed = [], keep = (kind, ids, box) => { if (box) fixed.push({ ...box, kind, ids }); };
  for (const f of doc.fragments()) if (!only.atoms.has(f[0])) keep('atoms', f, atomsBox(doc, scene, f));
  for (const t of doc.texts.values()) if (!only.texts.has(t.id) && !(t.arrowAnchor && only.arrows.has(t.arrowAnchor.id))) keep('texts', [t.id], textBox(doc, scene, t.id));
  for (const id of doc.arrows.keys()) if (!only.arrows.has(id)) keep('arrows', [id], arrowBox(doc, scene, id));
  for (const g of doc.graphics.values()) if (!only.graphics.has(g.id) && !graphicAtoms(g)) keep('graphics', [g.id], graphicBox(doc, scene, g.id));
  const box = routeBox(doc, scene, only, frames);
  const { chains, rest } = components(nodes, edges, directions, wrapped);
  return { doc, version: doc.version, scene, bl, nodes, edges, chains, rest, only, frames, fixed, box, selected: !!sel,
    missing: route.reduce((n, k) => n + k.parts.filter((p) => p.missing).length, 0), steps: edges.length };
}

// the drawn extent of everything a route moves, without a frame around it
export function routeBox(doc, scene, only, frames) {
  let box = atomsBox(doc, scene, only.atoms);
  for (const id of only.arrows) box = unionBox(box, arrowBox(doc, scene, id));
  for (const t of doc.texts.values()) if (only.texts.has(t.id) || only.arrows.has(t.arrowAnchor?.id)) box = unionBox(box, textBox(doc, scene, t.id));
  for (const id of only.graphics) if (!frames.includes(id)) { const b = graphicBox(doc, scene, id); if (b) box = unionBox(box, b); }
  return box;
}

// Arrows with an open end go on in the next row (arrow last) or come from the
// row before (arrow first). What is still open gets an empty place.
function continueRows(nodes, edges, bl) {
  const taken = (k, i) => edges.some((e) => e[k] === i);
  // the nodes that stand in one row with the nearest of a list
  const level = (list, near) => {
    const best = list.reduce((a, b) => (!a || near(b[0].y, a[0].y) ? b : a), null);
    return best ? list.filter(([n]) => Math.abs(n.y - best[0].y) < bl * 1.5 || Math.min(n.box.y2, best[0].box.y2) - Math.max(n.box.y1, best[0].box.y1) > Math.min(H(n.box), H(best[0].box)) * 0.6) : [];
  };
  const open = edges.filter((e) => e.from == null || e.to == null).sort((a, b) => a.r.y1 - b.r.y1 || a.r.x1 - b.r.x1);
  // "→ →": two arrows in line share an empty place (below)
  const mateOf = (e, end) => { const [k, other, o] = end === 'to' ? ['2', 'from', '1'] : ['1', 'to', '2']; return edges.find((f) => f !== e && f[other] == null && Math.hypot(f.r['x' + o] - e.r['x' + k], f.r['y' + o] - e.r['y' + k]) < bl * 3); };
  for (const e of open) {
    const y = (e.r.y1 + e.r.y2) / 2, ltr = e.r.x2 >= e.r.x1;
    if (e.to == null && !mateOf(e, 'to')) {
      const next = nodes.map((n, i) => [n, i]).filter(([n, i]) => n.y > y + bl && !taken('to', i) && i !== e.from);
      const row = Math.min(...next.map(([n]) => n.y)), list = level(next, (a, b) => a < b).sort((a, b) => a[0].x - b[0].x);
      if (list.length && row - y < bl * 30) { e.to = list[0][1]; e.open = 'to'; }
    }
    if (e.from == null && !mateOf(e, 'from')) {
      const last = nodes.map((n, i) => [n, i]).filter(([n, i]) => n.y < y - bl && !taken('from', i) && i !== e.to);
      const row = Math.max(...last.map(([n]) => n.y)), list = level(last, (a, b) => a > b).sort((a, b) => b[0].x - a[0].x);
      if (list.length && y - row < bl * 30 && ltr) { e.from = list[0][1]; e.open = 'from'; }
    }
  }
  for (const e of edges) for (const [end, k, other] of [['to', '2', 'from'], ['from', '1', 'to']]) {
    if (e[end] != null) continue;
    const p = { x: e.r['x' + k], y: e.r['y' + k] }, mate = mateOf(e, end);
    nodes.push({ parts: [], units: [], empty: true, box: { x1: p.x, y1: p.y, x2: p.x, y2: p.y }, x: p.x, y: p.y });
    e[end] = nodes.length - 1;
    if (mate) mate[other] = nodes.length - 1;
  }
}

// Split into connected schemes. A chain has one way through; the others keep
// the author's arrangement of rows and columns.
function components(nodes, edges, directions, wrapped) {
  const sets = union(nodes.length), groups = new Map();
  for (const e of edges) sets.join(e.from, e.to);
  edges.forEach((e) => { const k = sets.root(e.from); groups.set(k, [...(groups.get(k) || []), e]); });
  const chains = [], rest = [];
  const key = (list) => Math.min(...list.flatMap((e) => [nodes[e.from].box.y1, nodes[e.to].box.y1]));
  const trace = list => {
    const out = new Map(), into = new Map();
    // A -> B <- C is still a row when one arrow of an imported
    // chain was reversed. Trace the original path, then draw each shaft
    // in its own verified direction. Branches keep the full directed graph.
    for (const e of list) {
      const from = e.reversed ? e.to : e.from, to = e.reversed ? e.from : e.to;
      if (out.has(from) || into.has(to)) return null;
      out.set(from, { edge: e, to }); into.set(to, e);
    }
    const first = [...out.keys()].find(i => !into.has(i));
    if (first == null) return null;
    const order = [{ node: nodes[first] }];
    for (let i = first; out.has(i); i = out.get(i).to) order.push({ edge: out.get(i).edge }, { node: nodes[out.get(i).to] });
    return order;
  };
  for (const list of [...groups.values()].sort((a, b) => key(a) - key(b))) {
    let order = trace(list);
    // After exchange the stored roles already include each reversal. A
    // wrapped row can now look like a fork. Follow the visual reading
    // order only if all steps are confirmed and it gives one simple path.
    if (!order && list.some(e => wrapped.has(e.r.id)) && list.every(e => directions.get(e.r.id) != null)) {
      order = trace(list.map(e => {
        const dx = e.r.x2 - e.r.x1, dy = e.r.y2 - e.r.y1;
        return { ...e, reversed: Math.abs(dx) > Math.abs(dy) ? dx < 0 : dy < 0 };
      }));
    }
    if (order) chains.push(order);
    else rest.push(list);
  }
  return { chains, rest };
}
