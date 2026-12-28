// The editing target is a transient hover, never a selection. Ordinary
// steps follow connectivity; only an explicit jump can cross fragments.
const axes = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

function centre(ed, target) {
  const doc = ed.doc, hidden = ed.history.hidden;
  if (target.type === 'atom') {
    if (!hidden?.atoms?.includes(target.id)) return doc.atoms.get(target.id);
  } else if (target.type === 'bond') {
    const b = doc.bonds.get(target.id);
    if (b && !hidden?.bonds?.includes(b.id) && !hidden?.atoms?.includes(b.a) && !hidden?.atoms?.includes(b.b)) {
      const [a, z] = ed.bondLine(b);
      return { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 };
    }
  }
  return null;
}

export function stepTarget(ed, start, key, skip = false) {
  const dir = axes[key], from = centre(ed, start);
  if (!dir || !from) return null;
  const doc = ed.doc, [dx, dy] = dir;
  let best = null, score = 0, tie = -Infinity;
  function offer(target) {
    const p = centre(ed, target);
    if (!p) return;
    const x = p.x - from.x, y = p.y - from.y, length = Math.hypot(x, y);
    if (length < 1e-8) return;
    const forward = (dx * x + dy * y) / length, side = (dx * y - dy * x) / length;
    // Never walk backwards or to a perpendicular neighbour. For symmetric
    // branches prefer the same clockwise side regardless of file order.
    if (forward <= 1e-7) return;
    if (forward > score + 1e-7 || Math.abs(forward - score) <= 1e-7 && side > tie) {
      best = { target, p }; score = forward; tie = side;
    }
  }
  if (start.type === 'atom') {
    for (const id of doc.bondIdsOf(start.id)) {
      const bond = { type: 'bond', id, t: .5 };
      if (!skip) offer(bond);
      else if (centre(ed, bond)) {
        const b = doc.bonds.get(id);
        offer({ type: 'atom', id: b.a === start.id ? b.b : b.a });
      }
    }
  } else {
    const b = doc.bonds.get(start.id);
    for (const end of [b.a, b.b]) {
      if (!skip) offer({ type: 'atom', id: end });
      else for (const id of doc.bondIdsOf(end)) {
        if (id !== start.id) offer({ type: 'bond', id, t: .5 });
      }
    }
  }
  return best;
}

// Prefer the same row/column. Exclude a whole fragment if even a single
// object in it is protected or hidden, including a locked bond alone.
function jumpTarget(ed, start, key) {
  const doc = ed.doc, from = centre(ed, start), [dx, dy] = axes[key];
  if (!from) return null;
  const omit = new Set([start.type === 'atom' ? start.id : doc.bonds.get(start.id).a]);
  for (const refs of [ed.history.hidden, doc.editRules?.locks]) {
    for (const id of refs?.atoms || []) omit.add(id);
    for (const id of refs?.bonds || []) {
      const b = doc.bonds.get(id);
      if (b) { omit.add(b.a); omit.add(b.b); }
    }
  }
  let best = null, score = Infinity;
  for (const fragment of doc.fragments()) {
    if (fragment.some(id => omit.has(id))) continue;
    for (const id of fragment) {
      const p = doc.atoms.get(id), x = p.x - from.x, y = p.y - from.y;
      const ahead = x * dx + y * dy, side = Math.abs(y * dx - x * dy);
      if (ahead <= 1e-7 || side > ahead) continue;
      const cost = Math.hypot(ahead, side) + side;
      if (cost < score) {
        score = cost;
        best = { target: { type: 'atom', id }, p };
      }
    }
  }
  return best;
}

export function releaseTarget(ed) {
  if (!ed.hover?.keyboard) return;
  ed.setHover(null);
  ed.requestOverlay();
}

// Before the first step, validate the actual pointer just as hoverKey does.
// A tab, toolbar or floating inspector may have replaced the old hit.
function underPointer(ed, h) {
  if (!ed.cursor || !ed.mouseDoc) return false;
  const { clientX, clientY } = ed.cursor;
  if (!ed.svg.contains(document.elementFromPoint(clientX, clientY))) return false;
  const hit = ed.hitTest(ed.eventDoc(ed.cursor));
  return hit && hit.type === h.type && hit.id === h.id;
}

export function navigateTarget(ed, e) {
  const h = ed.hover;
  if (!h || h.type !== 'atom' && h.type !== 'bond') return false;
  if (h.keyboard && e.key === 'Escape') { releaseTarget(ed); return true; }
  if (!Object.hasOwn(axes, e.key) || (e.altKey && !e.shiftKey) || e.ctrlKey || e.metaKey ||
      e.isComposing || e.keyCode === 229 || ed.hasSelection() || ed.history.pending ||
      ed.drag || ed.editing || ed.spaceDown || ed.tiltMode || ed.app.ui.popup ||
      document.activeElement !== ed.svg && document.activeElement !== document.body) return false;
  if (!h.keyboard && !underPointer(ed, h)) return false;
  const step = e.altKey ? jumpTarget(ed, h, e.key) : stepTarget(ed, h, e.key, e.shiftKey);
  if (!step) return true;
  const { target, p } = step;
  ed.svg.focus({ preventScroll: true });
  // A stationary pointer must not retake the target when revealing an
  // off-screen neighbour. The next real pointer event re-establishes it.
  ed.cursor = ed.mouseDoc = ed.preview = null;
  ed.setHover({ ...target, keyboard: true });
  ed.revealBox({ x1: p.x, y1: p.y, x2: p.x, y2: p.y }, 40);
  ed.requestOverlay();
  return true;
}
