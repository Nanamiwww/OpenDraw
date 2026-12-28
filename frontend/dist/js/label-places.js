// Room for the text of labels with several bonds, and places for the atoms
// inside labels.
//
// The bonds of a label such as CH2CH2O start at different letters, so what hangs
// on the oxygen stands further away by the length of the text. Changing the style
// of a drawing takes this room out, works on the labels as points, and gives it
// back (labelRoom, openLabels). Turning it does so only where the text would lie on
// a neighbour, or an atom would see the label on another side (settle).
//
// SMILES, MOL and CDXML files need the atoms inside a label (labelPlaces). A
// definition keeps its shape; it is moved, turned and scaled only. An atom outside
// sees the label in the direction of its bond on the page, so nothing hidden in a
// label decides about the stereochemistry next to it.
import { buildScene, bondStart } from './render.js';
import { endPlace, startsNear } from './label-ends.js';
import { linkerText } from './abbrev.js';
import { objectsOn } from './cleanup-objects.js';
import { eitherPlainReason } from './chem.js';
import { v } from './util.js';
import { CAP_HEIGHT } from './textmetrics.js';

const ZERO = { x: 0, y: 0 }, steep = 0.2;

// The bonds of labels with one that starts at a later letter: label id → [{id:
// the atom there, bond, place: in the definition, step: from the labelled atom
// to the start, alone: nothing else joins that part to the label, held: the part
// hangs on two places, as in a ring, within: the atom stands above, below or in the
// text, covered: in it}]. There is no step without room for the text: in a ring,
// within the text, and for a part that is not wholly in `set`.
// closed: the atoms stand as if labels were points, but for the bonds in `within`.
function chainLabels(doc, set, { whole = false, closed = false, within = null, forStyle = false, mirror = null } = {}) {
  const out = new Map(), ids = [...set].filter((id) => { const a = doc.atoms.get(id); return a?.label && doc.bondIdsOf(id).some((k) => startsNear(doc.bonds.get(k), a)); });
  if (!ids.length) return out;
  const { labels } = buildScene(doc, { only: { atoms: new Set(ids), bonds: new Set(), texts: new Set(), arrows: new Set(), graphics: new Set() } });
  for (const id of ids) {
    const a = doc.atoms.get(id), joined = doc.neighbors(id).filter((n) => whole || set.has(n.atom.id)), part = new Map(), { box } = labels.get(id), edge = doc.styleOf(a).bondLength * 0.2;
    for (const { atom } of joined) {
      if (part.has(atom.id)) continue;
      const list = [atom.id], seen = new Set(list);
      for (const i of list) for (const n of doc.neighbors(i)) if (n.atom.id !== id && !seen.has(n.atom.id) && (whole || set.has(n.atom.id))) { seen.add(n.atom.id); list.push(n.atom.id); }
      for (const n of joined) if (seen.has(n.atom.id)) part.set(n.atom.id, list);
    }
    out.set(id, joined.map(({ atom, bond }) => {
      const place = endPlace(bond, a), mates = joined.filter((n) => part.get(n.atom.id) === part.get(atom.id)), held = mates.some((n) => endPlace(n.bond, a) !== place || startsNear(n.bond, a) !== startsNear(bond, a));
      const d = v.norm(v.sub(atom, a)), to = closed && !within?.has(bond) ? { x: a.x + (Math.abs(d.x) > steep ? Math.sign(d.x) * 1e5 : 0), y: a.y } : atom;
      // Only rotations and layout collapse a neighbour inside the text's
      // horizontal span. An oblique bond can be well outside the ink yet
      // end over an interior letter in x. Measure and read stereo at the
      // actual printed port, including after a style change.
      const label = labels.get(id);
      const partial = whole && !part.get(atom.id).every(i => set.has(i));
      const printed = partial
        ? 0 : bondStart(bond, a, to, label).x - a.x;
      const span = held && forStyle && printed ? bondStart(bond, a,
        { x: a.x + Math.sign(printed) * 1e5, y: a.y }, label).x - a.x : printed;
      const step = held && whole ? 0 : printed;
      const old = mirror?.chain.get(id)?.find(n => n.bond === bond);
      const direction = old ? mirror.turn(old.axis) : v.sub(atom, { x: a.x + printed, y: a.y });
      const allow = whole && !held && !partial && !atom.label && bond.order === 1;
      const arm = armSpace(label, place, step, direction, allow, !!old);
      const axis = v.sub(direction, { x: arm.x - step, y: arm.y });
      const inText = Math.abs(step) - Math.sign(step) * (to.x - a.x) > doc.styleOf(a).bondLength * 0.35;
      const covered = atom.x > box.x1 - edge && atom.x < box.x2 + edge && atom.y > box.y1 - edge && atom.y < box.y2 + edge;
      const inward = forStyle && printed * direction.x < 0;
      return {
        id: atom.id, bond, place, printed, span, axis, arm, inward, allow, held, covered,
        distance: v.len(direction), nearBase: inward && v.dist(atom, a) < CAP_HEIGHT * doc.styleOf(a).labelSize,
        tail: label.tail?.place === place, step: forStyle ? arm : { x: inText && whole ? 0 : step, y: 0 },
        alone: mates.length === 1, within: inText
      };
    }));
  }
  return out;
}

// Room for the trailing H or H2 beyond the attachment letter. Reserve
// only the additional length along the visible bond. This preserves the
// axis of sloping bonds, including when the terminal group is at the
// secondary port. Neither chemistry nor file export sees a hidden point.
function armSpace(label, place, step, direction, allow, opening) {
  const left = { x: step, y: 0 }, t = label?.tail;
  if (!allow || !t || t.place !== place) return left;
  const d = v.norm(direction), x = Math.abs(d.x), y = Math.abs(d.y);
  const below = d.y > 0 ? t.below * Math.min(1, 2 * x) : 0;
  const right = d.x > 0 ? t.extra : below;
  const edge = Math.min((t.half + right) / (x || 1e-8), (t.height + below) / (y || 1e-8));
  const core = Math.min(t.half / (x || 1e-8), t.height / (y || 1e-8));
  // Very short imported bonds still have to point outwards. Fade the
  // allowance below one bond, using inverse factors when closing and
  // reopening. Reapplying a style then leaves the same coordinates.
  const extra = edge - core, transition = t.length;
  const room = extra * Math.min(1, v.len(direction) / (opening ? transition : transition + extra));
  return v.add(left, v.mul(d, room));
}

// Clearance of the printed runs along a bond ray, in points. Use the
// unclipped masks: a compacted margin in the old geometry is not a
// safe target for the new one.
function armReach(label, anchor, axis) {
  if (!label || label.hidden) return 0;
  let w = 0, h = 0;
  for (const box of (label.unfitted || label).shapes) {
    w = Math.max(w, axis.x > 0 ? box.x2 - anchor.x : anchor.x - box.x1);
    h = Math.max(h, axis.y > 0 ? box.y2 - anchor.y : anchor.y - box.y1);
  }
  return Math.min(w / (Math.abs(axis.x) || 1e-8), h / (Math.abs(axis.y) || 1e-8));
}

// Convert a desired printed length to a scale on the closed diagram.
// The allowance for a trailing H or H2 is already handled by armSpace.
function armBounds(doc, labels, a, links, side, dx) {
  const {id, bond, span, inward, nearBase, distance, place, axis, allow} = side;
  const length = v.len(axis), partner = doc.atoms.get(id);
  if (length < 1e-6 || partner.label || !a.nick?.links || bond.order !== 1) return null;
  const label = labels.get(a.id), u = v.norm(axis);
  const head = armReach(label, {x: a.x + dx, y: a.y}, u);
  const foot = armReach(labels.get(id), partner, v.mul(u, -1));
  // exitParam clips at 75% of a bond. Keep both masks inside that
  // limit and leave an exposed stroke between the two printed symbols.
  const reach = Math.max(head + foot + 3.5 * doc.styleOf(bond).lineWidth, head / .72, foot / .72);
  const atDistance = dist => {
    const extra = armSpace(label, place, dx, v.mul(u, dist), allow, false);
    return (dist - v.len(v.sub(extra, {x: dx, y: 0}))) / length;
  };
  const needed = atDistance(reach);
  if (!inward || !(dx / span > 0)) return {needed, limit: Infinity};

  // textRunsTo uses the horizontal component of the direction (0.2).
  // Near vertical the opposite arm can hold the spelling in place on
  // both sides of the baseline. Otherwise keep a small angular margin.
  const opposite = links.find(n => n.bond !== bond && !n.printed);
  const steady = links.length === 2 && opposite && Math.sign(dx) * v.norm(opposite.axis).x < -.35;
  const cross = Math.abs(u.x) + (steady ? -.19 : .205) * Math.abs(u.y);
  const old = distance * (dx / span);
  const limit = atDistance(Math.max(Math.abs(dx) / Math.max(1e-8, cross), old));
  // On a damaged old sheet a bond can already run back under its own
  // label. Keep its position relative to the text until explicit cleanup.
  const keep = (!steady && Math.abs(u.x) * distance > Math.abs(span) + 1e-8) ||
    (nearBase && needed > limit + 1e-9);
  return {needed, limit, fixed: keep ? atDistance(old) : null};
}

// Two free ends have no independent backbone. Fit their combined closed
// length to twice the requested length where possible. Preserve a manual
// ratio if it fits. Avoid squeezing the opposite end to a tiny dash.
function fitPair(arms, target, k) {
  const [a, b] = arms, l = v.len(a.axis), r = v.len(b.axis);
  const floor = (arm, len) => Math.min(arm.limit * len, Math.max(arm.needed * len, target * 2 / 3));
  const floorA = floor(a, l), floorB = floor(b, r);
  const sum = Math.max(floorA + floorB, Math.min(2 * target, a.limit * l + b.limit * r));
  const reach = Math.max(floorA, sum - b.limit * r, Math.min(l * k, a.limit * l, sum - floorB));
  a.fixed = reach / l;
  b.fixed = (sum - reach) / r;
}

const all = (doc, ids) => new Set(ids || doc.atoms.keys());
// Walks over the bonds from atom to atom: to(id, bond, next) → where `next` goes,
// when `id` is at place.get(id).
function walk(doc, set, first, to) {
  const place = new Map();
  for (const start of set) {
    if (place.has(start)) continue;
    place.set(start, first(start));
    const queue = [start];
    for (const id of queue) for (const { atom, bond } of doc.neighbors(id)) if (set.has(atom.id) && !place.has(atom.id)) { place.set(atom.id, to(place.get(id), id, bond, atom.id)); queue.push(atom.id); }
  }
  return place;
}
const stepOf = (chain, id, bond) => chain.get(id)?.find((n) => n.bond === bond)?.step || ZERO;

// For moving the atoms `ids` by a function of the plane: null without such labels,
// else {closed: point coordinates for measurement, close(): applies them,
// rescale(fn): uses the original label directions after restyling,
// open(fn): puts every atom at fn of its
// place there and gives the labels room, settle(fn): after fn has moved the atoms
// as they stood, makes room where a text lies on a neighbour now, or an atom sees
// the label on another side, within: for openLabels}.
export function labelRoom(doc, ids = null, {forStyle = false} = {}) {
  const set = all(doc, ids), chain = chainLabels(doc, set, { whole: true, forStyle });
  if (!chain.size) return null;
  // (an atom within the text needs room once it is turned out of it)
  const bonds = (key) => new Set([...chain.values()].flat().filter((n) => n[key]).map((n) => n.bond)), within = bonds('within'), covered = bonds('covered');
  const at = (id) => doc.atoms.get(id), before = sides(doc, chain);
  const closed = walk(doc, set, (id) => ({ x: at(id).x, y: at(id).y }), (p, id, bond, next) => v.sub(v.add(p, v.add(v.sub(at(next), at(id)), stepOf(chain, next, bond))), stepOf(chain, id, bond)));
  // When restyling, do not squeeze an already tight terminal symbol
  // against the last H2. Restore a shortened arm using its partner's
  // length after excluding the printed label. A terminal carbon is normally left
  // alone too, unless its arm is short enough to disappear under the label.
  const ends = forStyle && set.size === 3 && chain.size === 1 ? chain.values().next().value : null;
  const pair = ends?.length === 2 && ends.every(n => n.allow && !n.bond.stereo && doc.degree(n.id) === 1);
  if (forStyle&&!pair) for (const [id, links] of chain) {
    if (links.length !== 2) continue;
    for (const n of links) {
      if (!n.allow || n.bond.stereo || doc.degree(n.id) !== 1 || (n.inward && Math.abs(n.axis.x) > 2 * Math.abs(n.axis.y))) continue;
      const carbon = at(n.id).el === 'C';
      if (carbon ? !n.printed : !n.tail) continue;
      const other = links.find(p => p !== n);
      if (!other.allow) continue;
      const p = closed.get(id), length = v.len(n.axis), usual = v.len(other.axis);
      const reach = carbon ? .5 * usual : usual;
      if (length > 1e-6 && length < reach * (carbon ? 1 : .98)) {
        n.axis = v.mul(n.axis, reach / length);
        closed.set(n.id, v.add(p, n.axis));
      }
    }
  }
  const move = (places) => { for (const [id, { x, y }] of places) if (at(id)) Object.assign(at(id), { x, y }); doc.touchGeometry(); };
  const put = (fn) => move([...closed].map(([id, p]) => [id, fn(p)]));
  const open = (fn) => { put(fn); openLabels(doc, set, within); };
  // A paper style scales but never rotates the diagram. Measure each
  // occupied port on the original open layout with the new font. Deciding
  // the side from closed positions can move an almost vertical O bond in
  // CH2CH2O back under the first carbon.
  const rescale = (fn, {k, unchanged, separate, target}) => {
    doc.touchGeometry();
    const measure = new Set(chain.keys());
    for (const links of chain.values()) for (const n of links) measure.add(n.id);
    const {labels} = buildScene(doc, {only: {atoms: measure, bonds: new Set(), texts: new Set(), arrows: new Set(), graphics: new Set()}});
    const offsets = new Map();
    let fixedScale = null, minScale = 0, maxScale = Infinity;
    for (const [id, links] of chain) {
      const a = at(id), label = labels.get(id), ports = new Map();
      for (const side of links) {
        const {bond, printed, span, held, place, axis, allow} = side;
        const to = {x: a.x + Math.sign(printed) * 1e5, y: a.y};
        const dx = printed ? bondStart(bond, a, to, label).x - a.x : 0;
        if (held) {
          // Rejoining arms must scale together to keep the ring closed.
          if (span && dx / span > 0) fixedScale = Math.max(fixedScale || 0, dx / span);
          continue;
        }
        const entry = {label, place, dx, axis, allow};
        ports.set(bond, entry);
        const bounds = armBounds(doc, labels, a, links, side, dx);
        if (!bounds) continue;
        const {needed, limit, fixed} = bounds;
        if (fixed) fixedScale = Math.max(fixedScale || 0, fixed);
        if ((separate || pair) && allow && !bond.stereo) {
          Object.assign(entry, {needed, limit});
        } else {
          minScale = Math.max(minScale, needed);
          maxScale = Math.min(maxScale, limit);
        }
      }
      offsets.set(id, ports);
    }
    const factor = fixedScale ?? Math.min(maxScale, Math.max(k, minScale));
    const arms = pair ? [...offsets.values().next().value.values()] : [];
    if (arms.length === 2 && arms.every(t => t.needed != null) && !fixedScale) {
      fitPair(arms, target, k);
      if (unchanged && arms.every(t => Math.abs(t.fixed - 1) < 1e-10)) return;
    } else if (unchanged && Math.abs(factor - 1) < 1e-10) return;
    // Apply the same translation to every atom downstream of a free
    // port. This keeps side-chain angles and internal lengths intact.
    const offset = (id, bond) => offsets.get(id)?.get(bond) ?? ZERO;
    for (const ports of offsets.values()) for (const [bond, entry] of ports) {
      const {label, place, dx, axis, allow, fixed, needed, limit} = entry;
      const local = fixed ?? (fixedScale || needed == null ? factor : Math.min(limit, Math.max(factor, needed)));
      const arm = armSpace(label, place, dx, v.mul(axis, local), allow, true);
      ports.set(bond, v.add(arm, v.mul(axis, local - factor)));
    }
    const shift=walk(doc,set,()=>ZERO,(p,id,bond,next)=>v.sub(v.add(p,offset(id,bond)),offset(next,bond)));
    move([...closed].map(([id,p])=>{
      const {x,y}=fn(p,factor);
      return [id,v.add({x,y},shift.get(id))];
    }));
  };
  // The two labels CH2CH2O and OCH2CH2 have different printed spans.
  // A mirror must also mirror the arms beyond the letters, not merely the
  // stored atom centres. Work only on complete selected molecules.
  const turnArms = (turn, follow) => {
    const now = chainLabels(doc, set, { whole: true, forStyle: true, mirror: {chain, turn} });
    const delta = new Map(), rings = [];
    for (const [id, ends] of chain) {
      const a = at(id);
      if (a.tilt || ends.length !== 2 || ends.some(n => !set.has(n.id)) ||
          a.label !== linkerText(a.nick)?.[0]) continue;
      const change = new Map();
      for (const n of ends) {
        const p = now.get(id)?.find(q => q.bond === n.bond);
        if (!p) continue;
        const shift = n.held ? v.sub({x: p.printed, y: 0}, turn({x: n.printed, y: 0})) : v.sub(p.arm, turn(n.arm));
        if (v.len(shift) > 1e-9) change.set(n.bond, shift);
      }
      if (change.size) {
        delta.set(id, change);
        if (ends.some(n => n.held)) rings.push(id);
      }
    }
    if (!delta.size) return;
    const dx = (id, b) => delta.get(id)?.get(b) || ZERO;
    // Walk out from the label along both sides. In a ring the fronts
    // meet opposite the lettering. A span difference may be taken up by
    // an unconstrained C-C edge, never by a labelled or stereo edge.
    const order = rings.length ? new Set([...rings.sort((a,b) => a-b), ...set]) : set;
    const next = (p, id, b, to) => v.sub(v.add(p, dx(id, b)), dx(to, b));
    const shift = walk(doc, order, () => ZERO, next);
    const flexible = (id, {atom,bond}) => bond.order === 1 && !bond.stereo &&
      [at(id),atom].every(a => !a.label && a.el === 'C' && !a.charge && !a.iso && doc.degree(a.id) === 2);
    // Share the difference with adjacent unconstrained edges, without
    // moving a substituent or either end of a stereo or multiple bond.
    // Topological weights are unchanged on the return trip.
    if (rings.length) {
      const spread = new Map();
      for (const id of set) {
        const links = doc.neighbors(id);
        if (links.length !== 2 || !links.every(n => set.has(n.atom.id) && flexible(id, n))) continue;
        const [a,b] = links.map(n => shift.get(n.atom.id)), p = shift.get(id);
        if (a.x !== p.x || a.y !== p.y || b.x !== p.x || b.y !== p.y)
          spread.set(id, v.mul(v.add(v.add(a, b), p), 1/3));
      }
      for (const [id, p] of spread) shift.set(id, p);
    }
    const fits = (id) => doc.neighbors(id).every(({atom, bond}) => {
      const err = v.sub(shift.get(atom.id), next(shift.get(id), id, bond, atom.id));
      if (v.len(err) < 1e-8) return true;
      if (!flexible(id, {atom,bond})) return false;
      const p = v.sub(atom, at(id)), q = v.add(p, err);
      return Math.min(v.len(p),v.len(q)) >= .4 * doc.styleOf(bond).bondLength &&
        v.dot(p, q) > .5 * v.len(p) * v.len(q);
    });
    const points = [], adjusted = new Set();
    for (const group of doc.fragments(set)) {
      if (!group.some(id => delta.has(id)) || group.some(id => at(id).tilt || doc.neighbors(id).some(q => !set.has(q.atom.id)))) continue;
      if (rings.length && !group.every(fits)) continue;
      for (const id of group) for (const b of delta.get(id)?.keys() || []) adjusted.add(b);
      const correction = { x: 0, y: 0 };
      for (const axis of ['x', 'y']) {
        let l = Infinity, r = -Infinity, left = Infinity, right = -Infinity;
        for (const id of group) {
          const x = at(id)[axis], shifted = x + shift.get(id)[axis];
          l = Math.min(l, x); r = Math.max(r, x);
          left = Math.min(left, shifted); right = Math.max(right, shifted);
        }
        correction[axis] = (l + r - left - right) / 2;
      }
      for (const id of group) points.push([id, v.add(at(id), v.add(shift.get(id), correction))]);
    }
    if (!points.length) return;
    const objects = follow && objectsOn(doc, points.map(([id]) => id));
    move(points);
    if (objects) objects();
    return adjusted;
  };
  const troubled = (hand) => {
    const now = chainLabels(doc, set, { whole: true }), after = sides(doc, now), bad = [...now.values()].flat().filter((n) => n.covered && !covered.has(n.bond)).map((n) => n.bond);
    // (in line with a double bond it has no side; at a centre it has to stay in line)
    const same = (x, y, centre) => (Math.abs(x) < 1e-3 ? !centre || Math.abs(y) < 0.02 : x * y * hand > 0 && (Math.abs(y) > 0.1 || Math.abs(x) <= 0.1));
    for (const [bond, { centre, list }] of before) if (!list.every((x, k) => same(x, after.get(bond)?.list[k], centre))) bad.push(bond);
    return new Set(bad);
  };
  const inRing = forStyle && [...chain.values()].some(ends => ends.some(n => n.held && n.printed));
  return { within, closed, rescale, inRing, labelled: chain, close: () => put((p) => p), open, settle(fn, follow = true, alignPorts = false) {
    doc.touchGeometry();
    const o = fn(ZERO), turn = (p) => v.sub(fn(p), o), hand = Math.sign(v.cross(turn({ x: 1, y: 0 }), turn({ x: 0, y: 1 })));
    // In exact bond orientation the direction is that of the visible
    // stroke from its printed atom. Treat the horizontal spelling just
    // as in a mirror, even when the transform preserves handedness.
    const adjusted = (hand < 0 || alignPorts) && turnArms(turn, follow);
    const bad = troubled(hand);
    // Each compensated arm already points along its reflected axis.
    // Do not also shift it by the entire label width when its endpoint
    // lies close to the text. Keep all stereochemical guards.
    if (adjusted) for (const b of adjusted) if (!before.has(b)) bad.delete(b);
    if (!bad.size) return adjusted;
    // what hangs on such a bond moves until the bond has its direction again
    const stood = [...set].filter(at).map((id) => [id, { x: at(id).x, y: at(id).y }]), shift = new Map();
    put(fn);
    const far = chainLabels(doc, set, { whole: true, closed: true, within });
    move(stood);
    for (const bond of bad) {
      const beyond = (from, to) => { const list = new Set([from]); for (const id of list) for (const n of doc.neighbors(id)) if (n.bond !== bond) list.add(n.atom.id); return list.has(to) || [...list].some((id) => !set.has(id)) ? null : list; };
      const step = (c, id) => stepOf(c, id, bond), d = v.sub(v.sub(step(far, bond.a), step(far, bond.b)), turn(v.sub(step(chain, bond.a), step(chain, bond.b))));
      // the smaller part of the two; none in a ring, or where some of it is to stay
      const b = beyond(bond.b, bond.a), a = beyond(bond.a, bond.b), part = a && b ? (b.size <= a.size ? b : a) : b || a;
      for (const id of part || []) shift.set(id, v.add(shift.get(id) || ZERO, part === b ? d : v.mul(d, -1)));
    }
    const objects = follow && shift.size && objectsOn(doc, shift.keys());
    move([...shift].map(([id, d]) => [id, v.add(at(id), d)]));
    if ([...troubled(hand)].some((bond) => before.has(bond))) open(fn);
    if (objects) objects();
    return adjusted;
  } };
}
// On which side of its other bonds an atom next to a chain label sees the label:
// bond → {centre, list: a sine for each bond of a centre with a wedge, or for a
// double bond with two sides}.
function sides(doc, chain) {
  const out = new Map(), see = (id, bond, x) => {
    const a = doc.atoms.get(id), offset = chain.get(id)?.find(n => n.bond === bond)?.printed || 0;
    return v.norm({ x: a.x + offset - x.x, y: a.y - x.y });
  };
  for (const [id, ends] of chain) for (const n of ends) {
    const x = doc.atoms.get(n.id), near = doc.neighbors(n.id), centre = near.some((k) => k.bond.a === x.id && k.bond.order === 1 && k.bond.stereo);
    const rest = x.label ? [] : near.filter((k) => k.atom.id !== id && (centre || (k.bond.order === 2 && k.bond.stereo !== 'either' && doc.degree(k.atom.id) > 1)));
    if (!rest.length) continue;
    const d = see(id, n.bond, x);
    out.set(n.bond, { centre, list: rest.map((k) => v.cross(d, see(k.atom.id, k.bond, x))) });
  }
  return out;
}
// Gives the labels room in a drawing that shows them as points. within: the bonds
// to atoms that have stood within the text and may stay there.
export function openLabels(doc, ids = null, within = null) {
  doc.touchGeometry();
  const set = all(doc, ids), chain = chainLabels(doc, set, { whole: true, closed: true, within });
  if (![...chain.values()].flat().some((n) => n.step.x)) return;
  const at = (id) => doc.atoms.get(id);
  const open = walk(doc, set, (id) => ({ x: at(id).x, y: at(id).y }), (p, id, bond, next) => v.sub(v.add(p, v.add(v.sub(at(next), at(id)), stepOf(chain, id, bond))), stepOf(chain, next, bond)));
  for (const [id, p] of open) Object.assign(at(id), p);
  doc.touchGeometry();
}

// ids: the atoms that count; def: the definition {atoms: [[el, charge, iso, x, y], …],
// bonds} of a label to be opened, or null; at: an atom's place when not its own.
// room: the labels get their full size and the rest of the molecule moves apart;
// without it their atoms are laid over the text.
// Returns {inner: label id → places of its atoms, shift: atom id → its move}.
export function labelPlaces(doc, ids, { def, at = (id) => doc.atoms.get(id), room = false }) {
  const set = all(doc, ids), inner = new Map(), shift = new Map(), chain = chainLabels(doc, set);
  for (const id of set) {
    const a = doc.atoms.get(id), own = a?.label && def(id);
    if (!own) continue;
    const bl = doc.styleOf(a).bondLength, o = at(id), spots = own.atoms.map(([, , , x, y]) => ({ x: x - 1, y })), full = (angle) => spots.map((p) => v.add(v.mul(v.rot(p, angle), bl), o));
    const joined = chain.get(id) || doc.neighbors(id).filter((n) => set.has(n.atom.id)).slice(0, 1).map(({ atom }) => ({ id: atom.id, place: 0, step: ZERO }));
    const from = (n) => v.add(o, n.step), first = joined.find((n) => !n.place), away = (n) => v.angle(v.sub(from(n), at(n.id)));
    if (joined.every((n) => !n.place)) { inner.set(id, full(first ? away(first) : 0)); continue; } // the first atom on the label, the others away from the neighbour
    // the turn that suits the directions of the bonds best; exact for a centre at
    // the first atom, whose definition counts on it
    let c = 0, s = 0;
    for (const n of joined) { const e = n.place ? v.norm(spots[n.place]) : { x: -1, y: 0 }, d = v.norm(v.sub(at(n.id), from(n))); c += v.dot(e, d); s += v.cross(e, d); }
    const exact = !!first && own.bonds.some((b) => !b[0] && (b[3] === 'wedge' || b[3] === 'hashw'));
    const angle = exact ? away(first) : Math.hypot(c, s) > 1e-6 ? Math.atan2(s, c) : 0;
    const ring = joined.some((n) => n.held);
    if (room && !ring) { inner.set(id, full(angle)); continue; }
    // Fit the internal group to both printed ports. In a ring the arms
    // rejoin: shifting them separately would collapse an edge opposite the
    // label, even when the two end letters are well apart.
    const mean = (list) => v.mul(list.reduce(v.add, ZERO), 1 / list.length), p0 = exact ? ZERO : mean(joined.map((n) => spots[n.place])), t0 = exact ? from(first) : mean(joined.map(from));
    let re = 0, im = 0, m = 0;
    for (const n of joined) { const p = v.sub(spots[n.place], p0), t = v.sub(from(n), t0); re += v.dot(p, t); im += v.cross(p, t); m += v.dot(p, p); }
    // (in a MOL block, scaled by the document's bond length, RDKit takes bonds much
    // shorter than this for none and drops the centres there)
    const tiny = Math.max(bl, doc.style.bondLength) * 0.05, k = m > 1e-6 ? Math.hypot(re, im) / m : bl, small = k < tiny;
    const turn = exact || small || m <= 1e-6 ? angle : Math.atan2(im, re);
    inner.set(id, spots.map((p) => v.add(v.mul(v.rot(v.sub(p, p0), turn), small ? tiny : k), t0)));
  }
  if (!room || !chain.size) return { inner, shift };
  const end = (id, bond) => chain.get(id)?.find((n) => n.bond === bond), port = (id, n) => inner.get(id)?.[n?.place || 0] || at(id);
  const move = walk(doc, set, () => ZERO, (p, id, bond, next) => {
    const a = end(id, bond), b = end(next, bond), line = v.sub(v.add(at(next), b?.step || ZERO), v.add(at(id), a?.step || ZERO));
    // (beside a label the usual length, however long its text is)
    const l = v.len(line), bl = doc.styleOf(doc.atoms.get(id)).bondLength, drawn = (a?.alone || b?.alone) && l > 1e-6 ? v.mul(line, bl / l) : line;
    return v.sub(v.add(v.add(port(id, a), p), drawn), port(next, b));
  });
  for (const [id, places] of inner) inner.set(id, places.map((q) => v.add(q, move.get(id))));
  return { inner, shift: move };
}

// How atoms see their neighbours on the page: (id, bond) → where the bond leads, the
// right letter of a label in a chain. For telling stereochemistry.
export function drawnPlaces(doc, ids = null) {
  const chain = chainLabels(doc, all(doc, ids));
  return (id, bond) => { const a = doc.atoms.get(id); return chain.size ? v.add(a, stepOf(chain, id, bond)) : a; };
}

// The atom a bond leads to inside a label with a definition of its own has
// neighbours there that the page does not show.
export function hidesNeighbours(doc, b, id) {
  const a = doc.atoms.get(id), k = endPlace(b, a);
  return !!a?.label && !!a.nick?.bonds.some(([i, j]) => i === k || j === k);
}
// Whether cis and trans at a double bond would depend on atoms inside a label:
// then it is open, as the page does not tell it either.
export function sideHidden(doc, b, an) {
  if (b.order !== 2 || b.stereo === 'either') return false;
  const a = hidesNeighbours(doc, b, b.a), c = hidesNeighbours(doc, b, b.b);
  return (a || c) && (a || doc.degree(b.a) > 1) && (c || doc.degree(b.b) > 1) && eitherPlainReason(doc, b, an) !== 'small';
}
