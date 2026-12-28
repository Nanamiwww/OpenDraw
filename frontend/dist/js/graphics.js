// Drawing objects that carry no chemistry of their own: shapes, freehand
// curves, brackets, orbitals, symbols, ring fills and dotted links between
// atoms. They live beside atoms and bonds, never in the connection table, so a
// hydrogen bond or a repeat bracket cannot change a formula, a name or a MOL
// file by accident. All geometry is in points; y grows downwards.
import { DEG, v, unionBox, clamp } from './util.js';
import { metrics, ITEM_RANGE } from './styles.js';
import { textWidth, CAP_HEIGHT } from './textmetrics.js';
import { viewIndex } from './perspective.js';
import { GRAPH_LIMITS, MAX_PATH_COORDS as MAX_POINTS, drawingNumber as num, validPathLength } from './graph-limits.js';

const GRAPHIC_KINDS = ['rect', 'ellipse', 'line', 'path', 'bracket', 'orbital', 'symbol', 'ring', 'link'];
export const BRACKET_STYLES = ['square', 'round', 'curly'];
const ORBITAL_TYPES = ['s', 'lobe', 'p', 'hybrid', 'd', 'dz2'];
const SYMBOL_TYPES = ['circle-plus', 'circle-minus', 'lone-pair', 'electron', 'radical-cation', 'radical-anion', 'ddagger', 'dagger', 'delta-plus', 'delta-minus'];
const LINK_STYLES = ['hbond', 'dash', 'solid', 'arrow'];
const SHADES = ['grey', 'solid', 'none'];
const DASHES = ['dash', 'dot'];
const LINE_STYLES = ['bold', 'wavy'];
const BOXED = new Set(['rect', 'ellipse', 'bracket']);
export const INK = '#000000';
const GREY = '#b9c0c7';
export const MAX_GRAPHICS = GRAPH_LIMITS.graphics;
export const MAX_BRACKET_TEXT = 40;

// ------------------------------------------------------------------ reading
const size = (x, lo, hi) => { const n = num(x); return n == null ? null : Math.min(hi, Math.max(lo, n)); };
// Colours are stored as #rrggbb; the short form is expanded once on reading.
export function cleanColor(c) {
  if (typeof c !== 'string') return undefined;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
  if (!m) return undefined;
  const h = m[1].toLowerCase();
  return '#' + (h.length === 3 ? [...h].map((x) => x + x).join('') : h);
}
// eslint-disable-next-line no-control-regex
const shortText = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, MAX_BRACKET_TEXT).replace(/[\ud800-\udbff]$/, '') : '');
const turn = (d) => { let r = d % 360; if (r > 180) r -= 360; if (r <= -180) r += 360; return Math.abs(r) < 1e-9 ? 0 : r; };
export {turn as graphicAngle};

function refs(list, atoms, min, max) {
  if (!Array.isArray(list)) return null;
  const out = [...new Set(list)].filter((id) => atoms.has(id));
  return out.length === list.length && out.length >= min && out.length <= max ? out : null;
}

// Rebuild a drawing object from known fields only. `atoms` is the document's
// atom map: rings and links that lost an atom are dropped, never guessed.
export function cleanGraphic(raw, atoms) {
  if (!raw || !GRAPHIC_KINDS.includes(raw.kind)) return null;
  const g = { kind: raw.kind };
  if (raw.kind === 'ring') {
    const ids = refs(raw.atoms, atoms, 3, 60);
    const fill = cleanColor(raw.fill);
    if (!ids || (!fill && raw.circle !== true)) return null;
    g.atoms = ids;
    if (fill) g.fill = fill;
    if (raw.circle === true) g.circle = true;
  } else if (raw.kind === 'link') {
    g.a = refs(raw.a, atoms, 1, 24); g.b = refs(raw.b, atoms, 1, 24);
    if (!g.a || !g.b || (g.a.length === 1 && g.b.length === 1 && g.a[0] === g.b[0])) return null;
    g.style = LINK_STYLES.includes(raw.style) ? raw.style : 'hbond';
    if(g.style==='dash'&&['ionic','threecenter'].includes(raw.cdLink))g.cdLink=raw.cdLink;
  } else if (raw.kind === 'line') {
    const c = [raw.x1, raw.y1, raw.x2, raw.y2].map(num);
    if (c.some((x) => x == null)) return null;
    [g.x1, g.y1, g.x2, g.y2] = c;
    if (LINE_STYLES.includes(raw.style)) g.style = raw.style;
  } else if (raw.kind === 'path') {
    const pts = Array.isArray(raw.pts) ? raw.pts.slice(0, MAX_POINTS).map(num) : [];
    if (!validPathLength(pts.length) || pts.some((x) => x == null)) return null;
    g.pts = pts;
    if (raw.closed === true) g.closed = true;
    if (['end', 'both', 'left', 'right'].includes(raw.head)) g.head = raw.head;
  } else {
    const x = num(raw.x), y = num(raw.y);
    if (x == null || y == null) return null;
    g.x = x; g.y = y;
    if (BOXED.has(raw.kind)) {
      g.w = size(raw.w,...ITEM_RANGE.box); g.h = size(raw.h,...ITEM_RANGE.box);
      if (g.w == null || g.h == null) return null;
      if (raw.kind === 'rect' && size(raw.r,...ITEM_RANGE.radius)) g.r = size(raw.r,...ITEM_RANGE.radius);
      if (raw.kind === 'bracket') {
        g.style = BRACKET_STYLES.includes(raw.style) ? raw.style : 'square';
        if (raw.side === 'left' || raw.side === 'right') g.side = raw.side;
        const sub = shortText(raw.sub), sup = shortText(raw.sup);
        if (sub) g.sub = sub;
        if (sup) g.sup = sup;
      }
    } else {
      g.size = size(raw.size,...ITEM_RANGE.symbol);
      if (g.size == null) return null;
      if (raw.kind === 'orbital') {
        g.type = ORBITAL_TYPES.includes(raw.type) ? raw.type : 'p';
        g.shade = SHADES.includes(raw.shade) ? raw.shade : 'grey';
        if (raw.flip === true) g.flip = true;
      } else {
        if (!SYMBOL_TYPES.includes(raw.type)) return null;
        g.type = raw.type;
      }
    }
    const rot = num(raw.rot);
    if (rot && turn(rot)) g.rot = turn(rot);
  }
  const color = cleanColor(raw.color);
  if (color && color !== INK) g.color = color;
  if (raw.kind === 'rect' || raw.kind === 'ellipse' || raw.kind === 'path') {
    const fill = cleanColor(raw.fill);
    if (fill) g.fill = fill;
    if (raw.line === false && fill) g.line = false; // a filled area without an outline
  }
  if (DASHES.includes(raw.dash)) g.dash = raw.dash;
  const lw = size(raw.lw,...ITEM_RANGE.graphicLine);
  if (lw) g.lw = lw;
  if (Number.isSafeInteger(raw.z) && raw.z) g.z = Math.max(-1e6, Math.min(1e6, raw.z));
  if (Number.isSafeInteger(raw.grp) && raw.grp > 0) g.grp = raw.grp;
  return g;
}

// the atoms an object is tied to (ring fills and links follow them)
export const graphicAtoms = (g) => (g.kind === 'ring' ? g.atoms : g.kind === 'link' ? [...g.a, ...g.b] : null);

// Objects drawn underneath the structures: ring fills, and filled shapes
// unless they were brought to the front.
export const graphicBehind = (g) => (g.z ? g.z < 0 : g.kind === 'ring' || !!g.fill);

// the fill or circle drawn in this very ring
export function ringObject(doc, atoms) {
  const key = [...atoms].sort((a, b) => a - b).join(',');
  for (const g of doc.graphics.values()) if (g.kind === 'ring' && [...g.atoms].sort((a, b) => a - b).join(',') === key) return g;
  return null;
}

// a ring object is drawn only while its atoms still form that ring
export function ringIntact(doc, g) {
  return g.atoms.every((id, i) => doc.bondBetween(id, g.atoms[(i + 1) % g.atoms.length]));
}

// Bonds inside a ring shown with a circle: the second line of a double bond is
// left out on paper while the connection table keeps its Kekulé form.
export function circledBonds(doc) {
  const out = new Set();
  for (const g of doc.graphics.values()) {
    if (g.kind !== 'ring' || !g.circle || !ringIntact(doc, g)) continue;
    g.atoms.forEach((id, i) => { const b = doc.bondBetween(id, g.atoms[(i + 1) % g.atoms.length]); if (b.order === 2) out.add(b.id); });
  }
  return out;
}

// ------------------------------------------------------------------ geometry
const cubic = (p0, c1, c2, p1, t) => {
  const s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
  return { x: a * p0.x + b * c1.x + c * c2.x + d * p1.x, y: a * p0.y + b * c1.y + c * c2.y + d * p1.y };
};

// commands ['M',x,y] ['L',x,y] ['C',x1,y1,x2,y2,x,y] ['Z'] → polylines
export function flattenPath(d, steps = 18) {
  const out = [];
  let cur = null, at = null;
  for (const c of d) {
    if (c[0] === 'M') { cur = [{ x: c[1], y: c[2] }]; out.push(cur); at = cur[0]; }
    else if (c[0] === 'L') { at = { x: c[1], y: c[2] }; cur.push(at); }
    else if (c[0] === 'C') {
      const end = { x: c[5], y: c[6] }, c1 = { x: c[1], y: c[2] }, c2 = { x: c[3], y: c[4] };
      for (let i = 1; i <= steps; i++) cur.push(i === steps ? end : cubic(at, c1, c2, end, i / steps));
      at = end;
    } else if (c[0] === 'Z' && cur) { cur.push({ ...cur[0] }); at = cur[0]; }
  }
  return out;
}

export function pathBox(d, w = 0) {
  let b = null;
  for (const line of flattenPath(d, 12)) for (const p of line) b = unionBox(b, { x1: p.x, y1: p.y, x2: p.x, y2: p.y });
  return b && { x1: b.x1 - w / 2, y1: b.y1 - w / 2, x2: b.x2 + w / 2, y2: b.y2 + w / 2 };
}

// Explicit dash segments: every output format draws the same pattern.
function dashed(lines, on, off, w, c) {
  const items = [];
  for (const pts of lines) {
    let left = on, draw = true, seg = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1];
      const b = pts[i];
      let d = v.dist(a, b);
      while (d > left) {
        a = v.lerp(a, b, left / d);
        d = v.dist(a, b);
        seg.push(a);
        if (draw) items.push({ t: 'polyline', pts: seg.flatMap((p) => [p.x, p.y]), w, c, cap: 'butt' });
        draw = !draw; left = draw ? on : off; seg = [a];
        if (items.length > 4000) return items;
      }
      left -= d;
      seg.push(b);
    }
    if (draw && seg.length > 1) items.push({ t: 'polyline', pts: seg.flatMap((p) => [p.x, p.y]), w, c, cap: 'butt' });
  }
  return items;
}

// The affine map from the plane of a ring to its place on the page, around the
// ring's centre (least squares over its atoms).
function planeMap(flat, drawn) {
  const n = flat.length, mean = (list) => list.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n }), { x: 0, y: 0 });
  const f = mean(flat), d = mean(drawn);
  let xx = 0, xy = 0, yy = 0, ax = 0, ay = 0, bx = 0, by = 0;
  flat.forEach((p, i) => {
    const x = p.x - f.x, y = p.y - f.y, X = drawn[i].x - d.x, Y = drawn[i].y - d.y;
    xx += x * x; xy += x * y; yy += y * y; ax += x * X; ay += y * X; bx += x * Y; by += y * Y;
  });
  const k = xx * yy - xy * xy || 1, a = (ax * yy - ay * xy) / k, b = (ay * xx - ax * xy) / k, e = (bx * yy - by * xy) / k, h = (by * xx - bx * xy) / k;
  return (x, y) => [d.x + a * x + b * y, d.y + e * x + h * y];
}

// A ring drawn at an angle without depth data, such as the Cp rings of ferrocene:
// the regular polygon that looks like this, or null for a ring of another shape.
function ringPlane(pts) {
  const n = pts.length, m = pts.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n }), { x: 0, y: 0 });
  if (n < 5) return null;
  const turn = pts.reduce((s, p, i) => s + v.cross(v.sub(p, m), v.sub(pts[(i + 1) % n], m)), 0) < 0 ? -1 : 1;
  const unit = pts.map((p, i) => ({ x: Math.cos(i * 2 * Math.PI / n), y: turn * Math.sin(i * 2 * Math.PI / n) })), T = planeMap(unit, pts);
  const [a, e] = [T(1, 0)[0] - m.x, T(1, 0)[1] - m.y], [b, h] = [T(0, 1)[0] - m.x, T(0, 1)[1] - m.y];
  const sum = a * a + b * b + e * e + h * h, area = a * h - b * e, half = Math.sqrt(Math.max(0, sum * sum / 4 - area * area)), long = Math.sqrt(sum / 2 + half), short = Math.sqrt(Math.max(0, sum / 2 - half));
  if (short > 0.85 * long || short < 0.1 * long || unit.some((p, i) => { const [x, y] = T(p.x, p.y); return Math.hypot(x - pts[i].x, y - pts[i].y) > 0.08 * long; })) return null;
  return unit.map((p) => ({ x: p.x * long, y: p.y * long }));
}

const K = 0.5522847498; // quarter circle as one cubic
const local = (g) => {
  const a = (g.rot || 0) * DEG, c = Math.cos(a), s = Math.sin(a);
  return (x, y) => [g.x + x * c - y * s, g.y + x * s + y * c];
};
const cmd = (T) => ({ M: (x, y) => ['M', ...T(x, y)], L: (x, y) => ['L', ...T(x, y)], C: (a, b, c, d, e, f) => ['C', ...T(a, b), ...T(c, d), ...T(e, f)], Z: ['Z'] });

function rectPath(g) {
  const p = cmd(local(g)), x = g.w / 2, y = g.h / 2, r = Math.min(g.r || 0, x, y), k = r * (1 - K);
  if (!r) return [p.M(-x, -y), p.L(x, -y), p.L(x, y), p.L(-x, y), p.Z];
  return [p.M(-x + r, -y), p.L(x - r, -y), p.C(x - k, -y, x, -y + k, x, -y + r), p.L(x, y - r), p.C(x, y - k, x - k, y, x - r, y),
    p.L(-x + r, y), p.C(-x + k, y, -x, y - k, -x, y - r), p.L(-x, -y + r), p.C(-x, -y + k, -x + k, -y, -x + r, -y), p.Z];
}
function ovalPath(T, cx, cy, rx, ry) {
  const p = cmd(T), kx = rx * K, ky = ry * K;
  return [p.M(cx + rx, cy), p.C(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry), p.C(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy),
    p.C(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry), p.C(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy), p.Z];
}
const ptsPath = (pts, closed) => {
  const d = [['M', pts[0], pts[1]]];
  for (let i = 2; i + 5 < pts.length; i += 6) d.push(['C', ...pts.slice(i, i + 6)]);
  if (closed) d.push(['Z']);
  return d;
};

// one side of a bracket pair; s = -1 left, +1 right
function bracketSide(g, s, bl) {
  const p = cmd(local(g)), x = s * g.w / 2, y = g.h / 2;
  const lip = Math.min(bl * 0.3, g.w * 0.28, g.h * 0.3) * -s; // turns towards the content
  if (g.style === 'square') return [p.M(x + lip, -y), p.L(x, -y), p.L(x, y), p.L(x + lip, y)];
  if (g.style === 'round') {
    const bow = Math.min(bl * 0.42, g.w * 0.3, g.h * 0.28) * -s;
    return [p.M(x + bow, -y), p.C(x + bow * 0.28, -y * 0.62, x, -y * 0.34, x, 0), p.C(x, y * 0.34, x + bow * 0.28, y * 0.62, x + bow, y)];
  }
  const w = Math.min(bl * 0.22, g.w * 0.2, g.h * 0.12) * -s;
  return [p.M(x + 2 * w, -y), p.C(x + w * 0.7, -y, x + w, -y * 0.86, x + w, -y * 0.64), p.L(x + w, -y * 0.22),
    p.C(x + w, -y * 0.08, x + w * 0.5, 0, x, 0), p.C(x + w * 0.5, 0, x + w, y * 0.08, x + w, y * 0.22), p.L(x + w, y * 0.64),
    p.C(x + w, y * 0.86, x + w * 0.7, y, x + 2 * w, y)];
}

// a teardrop from (0, -gap) to (0, -gap - len), `wide` across
const lobe = (T, len, wide, gap = 0) => {
  const p = cmd((x, y) => T(x, y - gap)), w = wide / 2 * 1.36;
  return [p.M(0, 0), p.C(-w * 0.62, -len * 0.28, -w, -len, 0, -len), p.C(w, -len, w * 0.62, -len * 0.28, 0, 0), p.Z];
};
const spun = (T, deg) => { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG); return (x, y) => T(x * c - y * s, x * s + y * c); };

// [path, shaded?] of each lobe, the one drawn underneath first. gap(angle):
// room left for the label of the atom the orbital sits on.
function orbitalParts(g, gap) {
  const T = local(g), L = g.size, up = !g.flip;
  switch (g.type) {
    case 's': return [[ovalPath(T, 0, 0, L * 0.5, L * 0.5), up]];
    case 'lobe': return [[lobe(T, L, L * 0.62, gap(0)), up]];
    case 'hybrid': return [[lobe(spun(T, 180), L * 0.36, L * 0.28, gap(180)), !up], [lobe(T, L, L * 0.66, gap(0)), up]];
    case 'd': return [0, 1, 2, 3].map((i) => [lobe(spun(T, 45 + 90 * i), L * 0.86, L * 0.5, gap(45 + 90 * i)), (i % 2 === 0) === up]);
    case 'dz2': return [[lobe(spun(T, 180), L, L * 0.6, gap(180)), up], ...(gap(0) ? [] : [[ovalPath(T, 0, 0, L * 0.5, L * 0.16), !up]]), [lobe(T, L, L * 0.6, gap(0)), up]];
    default: return [[lobe(spun(T, 180), L, L * 0.62, gap(180)), !up], [lobe(T, L, L * 0.62, gap(0)), up]];
  }
}

// How far a lobe starts from the centre so that it clears the label of the atom
// it is drawn on (0 for a bare carbon).
function labelGap(doc, g, ctx, M) {
  let box = null;
  if (ctx.labels) for (const a of doc.atoms.values()) {
    if (Math.abs(a.x - g.x) > M.bl * 0.12 || Math.abs(a.y - g.y) > M.bl * 0.12) continue;
    const L = ctx.labels.get(a.id);
    if (L && !L.hidden && L.box) box = { x1: L.box.x1 - g.x, y1: L.box.y1 - g.y, x2: L.box.x2 - g.x, y2: L.box.y2 - g.y };
    break;
  }
  if (!box) return () => 0;
  return (turned) => {
    const t = ((g.rot || 0) + turned - 90) * DEG, ux = Math.cos(t), uy = Math.sin(t);
    const ex = ux > 1e-6 ? box.x2 / ux : ux < -1e-6 ? box.x1 / ux : Infinity, ey = uy > 1e-6 ? box.y2 / uy : uy < -1e-6 ? box.y1 / uy : Infinity;
    return Math.max(0, Math.min(ex, ey));
  };
}

// text of a symbol or bracket mark centred on / starting at a point
const glyph = (s, x, y, sz, font, c, italic = false) => ({ t: 'text', x, y, s, size: sz, font, italic, bold: false, c });
const serifItalic = (s) => /^[a-z]$/i.test(s); // n, m, x: a repeat count is a variable

function symbolItems(g, M, c) {
  const S = g.size, items = [], font = M.fontName;
  const T = g.type === 'lone-pair' ? local(g) : (x, y) => [g.x + x, g.y + y];
  const dot = (x, y) => { const [px, py] = T(x, y); items.push({ t: 'circle', cx: px, cy: py, r: S * 0.105, fill: c }); };
  const bar = (x, y, hx, hy, w) => { const [px, py] = T(x, y); items.push({ t: 'line', x1: px - hx, y1: py - hy, x2: px + hx, y2: py + hy, w, c, cap: 'butt' }); };
  const sign = (x, plus, r) => { const w = Math.max(0.35, S * 0.07); bar(x, 0, r, 0, w); if (plus) bar(x, 0, 0, r, w); };
  const word = (s, sup) => {
    const w = textWidth(s, S, { family: font }), sz = S * 0.72, w2 = sup ? textWidth(sup, sz, { family: font }) : 0;
    const x = g.x - (w + w2) / 2, y = g.y + CAP_HEIGHT * S / 2;
    items.push(glyph(s, x, y, S, font, c));
    if (sup) items.push(glyph(sup, x + w, y - 0.42 * S, sz, font, c));
  };
  switch (g.type) {
    case 'circle-plus': case 'circle-minus':
      items.push({ t: 'circle', cx: g.x, cy: g.y, r: S * 0.42, fill: null, stroke: c, w: Math.max(0.35, S * 0.06) });
      sign(0, g.type === 'circle-plus', S * 0.24); break;
    case 'lone-pair': dot(0, -S * 0.19); dot(0, S * 0.19); break;
    case 'electron': dot(0, 0); break;
    case 'radical-cation': case 'radical-anion':
      dot(-S * 0.26, 0); bar(S * 0.16, 0, S * 0.2, 0, Math.max(0.35, S * 0.075));
      if (g.type === 'radical-cation') bar(S * 0.16, 0, 0, S * 0.2, Math.max(0.35, S * 0.075));
      break;
    case 'ddagger': word('‡'); break;
    case 'dagger': word('†'); break;
    case 'delta-plus': word('δ', '+'); break;
    case 'delta-minus': word('δ', '−'); break;
    default: break;
  }
  return items;
}

const boxOf = (items, itemBox) => { let b = null; for (const it of items) { const x = itemBox(it); if (x) b = unionBox(b, x); } return b; };
const lineOf = (b) => [[{ x: b.x1, y: b.y1 }, { x: b.x2, y: b.y1 }, { x: b.x2, y: b.y2 }, { x: b.x1, y: b.y2 }, { x: b.x1, y: b.y1 }]];

// What one object draws. ctx: {labels, exitParam, itemBox} from the renderer
// (links stop at atom labels like bonds do). Returns {items, box, lines, area}:
// `lines` are the polylines a click may hit, `area` is the filled polygon.
export function graphicGeometry(doc, g, ctx) {
  const M = metrics(doc.styleOf(g));
  const c = g.color || INK, lw = g.lw || M.lw;
  const items = [];
  let lines = [], area = null;
  const on = g.dash === 'dot' ? lw * 1.2 : M.bl * 0.22, off = g.dash === 'dot' ? Math.max(lw * 2, M.bl * 0.1) : M.bl * 0.14;
  const path = (d, fill, outline = true) => {
    const flat = flattenPath(d);
    const stroke = outline ? c : null;
    if (g.dash && stroke) {
      if (fill) items.push({ t: 'path', d, fill, stroke: null, w: 0 });
      items.push(...dashed(flat, on, off, lw, c));
    } else items.push({ t: 'path', d, fill: fill || null, stroke, w: lw, cap: 'round' });
    lines.push(...flat);
    if (fill) area = flat[0];
  };
  switch (g.kind) {
    case 'rect': path(rectPath(g), g.fill, g.line !== false); break;
    case 'ellipse': path(ovalPath(local(g), 0, 0, g.w / 2, g.h / 2), g.fill, g.line !== false); break;
    case 'line': {
      const p = { x: g.x1, y: g.y1 }, q = { x: g.x2, y: g.y2 }, L = v.dist(p, q);
      lines = [[p, q]];
      if (g.style === 'wavy' && L > 1) {
        const n = v.perp(v.norm(v.sub(q, p))), waves = Math.min(400, Math.max(2, Math.round(L / (M.bl * 0.14)))), amp = M.bl * 0.065, pts = [];
        for (let i = 0; i <= waves * 8; i++) { const t = i / (waves * 8), s = v.add(v.lerp(p, q, t), v.mul(n, Math.sin(t * waves * Math.PI) * amp)); pts.push(s.x, s.y); }
        items.push({ t: 'polyline', pts, w: lw, c, cap: 'round' });
      } else if (g.dash) items.push(...dashed([[p, q]], on, off, g.style === 'bold' ? M.bold : lw, c));
      else items.push({ t: 'line', x1: p.x, y1: p.y, x2: q.x, y2: q.y, w: g.style === 'bold' ? M.bold : lw, c, cap: 'butt' });
      break;
    }
    case 'path': {
      const pts = g.pts.slice();
      const heads = [];
      if (g.head && !g.closed) {
        // the stroke ends inside the head, whose tip sits on the end point
        const tip = (i, j) => {
          let k = j;
          const e = { x: pts[i], y: pts[i + 1] };
          let from = { x: pts[k], y: pts[k + 1] };
          if (v.dist(e, from) < 1e-3) { k += j > i ? 2 : -2; from = { x: pts[k], y: pts[k + 1] }; }
          const u = v.norm(v.sub(e, from)), n = v.perp(u), back = v.sub(e, v.mul(u, M.headLen)), notch = v.sub(e, v.mul(u, M.headLen * 0.78));
          const a = v.add(back, v.mul(n, M.headHalf)), b = v.sub(back, v.mul(n, M.headHalf));
          const half = g.head === 'left' ? [e, b, notch] : g.head === 'right' ? [e, a, notch] : [e, a, notch, b];
          heads.push({ t: 'poly', pts: half.flatMap((p) => [p.x, p.y]), fill: c });
          const end = v.sub(e, v.mul(u, M.headLen * 0.6));
          pts[i] = end.x; pts[i + 1] = end.y;
        };
        tip(pts.length - 2, pts.length - 4);
        if (g.head === 'both') tip(0, 2);
      }
      path(ptsPath(pts, g.closed), g.closed ? g.fill : null, !(g.closed && g.line === false));
      items.push(...heads);
      break;
    }
    case 'bracket': {
      for (const s of g.side === 'left' ? [-1] : g.side === 'right' ? [1] : [-1, 1]) path(bracketSide(g, s, M.bl));
      // the marks sit outside the bracket on the right (or left of a single
      // left bracket), also when the pair was turned
      const sz = M.capSize * 0.82, font = M.capFontName, pad = M.bl * 0.1, left = g.side === 'left';
      const corners = graphicPoints(g).sort((p, q) => (left ? p.x - q.x : q.x - p.x));
      const mark = (s, below) => {
        if (!s) return;
        const p = corners.slice(0, 2).sort((m, n) => (below ? n.y - m.y : m.y - n.y))[0];
        const w = textWidth(s, sz, { family: font, italic: serifItalic(s) });
        items.push(glyph(s, left ? p.x - pad - w : p.x + pad, p.y + CAP_HEIGHT * sz * (below ? 0.35 : 0.65), sz, font, c, serifItalic(s)));
      };
      mark(g.sub, true); mark(g.sup, false);
      break;
    }
    case 'orbital': {
      const tone = g.shade === 'solid' ? c : g.shade === 'grey' ? (g.color ? tint(g.color) : GREY) : '#ffffff';
      for (const [d, shaded] of orbitalParts(g, labelGap(doc, g, ctx, M))) {
        items.push({ t: 'path', d, fill: shaded ? tone : '#ffffff', stroke: c, w: lw, cap: 'round' });
        const flat = flattenPath(d);
        lines.push(...flat);
      }
      break;
    }
    case 'symbol': items.push(...symbolItems(g, M, c)); break;
    case 'ring': {
      if (!ringIntact(doc, g)) return { items, box: null, lines, area };
      const pts = g.atoms.map((id) => { const a = doc.atoms.get(id); return { x: a.x, y: a.y }; });
      if (g.fill) items.push({ t: 'poly', pts: pts.flatMap((p) => [p.x, p.y]), fill: g.fill });
      area = [...pts, pts[0]];
      lines = [area]; // (its box reaches beyond the ring)
      if (g.circle) {
        // (in perspective the circle is drawn in the plane of the ring)
        const views = viewIndex(doc), flat = g.atoms.every((id) => views.has(id)) ? g.atoms.map((id) => views.get(id)) : ringPlane(pts) || pts;
        const m = flat.reduce((s, p) => ({ x: s.x + p.x / flat.length, y: s.y + p.y / flat.length }), { x: 0, y: 0 });
        let r = Infinity;
        flat.forEach((p, i) => { const q = flat[(i + 1) % flat.length], u = v.sub(q, p), l = v.len(u); if (l > 1e-6) r = Math.min(r, Math.abs(v.cross(u, v.sub(m, p))) / l); });
        r -= M.spacing * 1.25;
        if (r > lw * 2) items.push(flat === pts ? { t: 'circle', cx: m.x, cy: m.y, r, fill: null, stroke: c, w: lw }
          : { t: 'path', d: ovalPath(planeMap(flat, pts), 0, 0, r, r), fill: null, stroke: c, w: lw });
      }
      break;
    }
    case 'link': {
      const end = (ids) => ids.reduce((s, id) => { const a = doc.atoms.get(id); return { x: s.x + a.x / ids.length, y: s.y + a.y / ids.length }; }, { x: 0, y: 0 });
      const A = end(g.a), B = end(g.b), L = v.dist(A, B);
      if (L < 1e-3) return { items, box: null, lines, area };
      const gap = M.bl * 0.12 / L;
      // a centroid is inside its ring: start there; an atom keeps a small gap
      const cut = (ids, from, to) => (ids.length > 1 ? 0 : Math.max(ctx.exitParam(from, to, ctx.labels?.get(ids[0])), g.style === 'hbond' ? gap : 0));
      const t0 = cut(g.a, A, B), t1 = 1 - cut(g.b, B, A);
      if (t1 - t0 < 0.05) return { items, box: null, lines, area };
      const p = v.lerp(A, B, t0), q = v.lerp(A, B, t1);
      lines = [[p, q]];
      if (g.style === 'hbond' || g.style === 'dash') {
        // whole dashes: the pattern starts and ends with one
        const d = g.style === 'hbond' ? M.bl * 0.09 : M.bl * 0.16, s = g.style === 'hbond' ? M.bl * 0.1 : M.bl * 0.1, len = v.dist(p, q);
        const k = Math.max(1, Math.round((len + s) / (d + s))), f = len / (k * d + (k - 1) * s);
        items.push(...dashed([[p, q]], d * f, s * f, lw, c));
      } else items.push({ t: 'line', x1: p.x, y1: p.y, x2: q.x, y2: q.y, w: lw, c, cap: 'butt' });
      if (g.style === 'arrow') {
        const u = v.norm(v.sub(q, p)), n = v.perp(u), h = Math.min(M.bl * 0.23, v.dist(p, q) * 0.4), back = v.sub(q, v.mul(u, h));
        for (const s of [-1, 1]) { const e = v.add(back, v.mul(n, s * h * 0.42)); items.push({ t: 'line', x1: e.x, y1: e.y, x2: q.x, y2: q.y, w: lw, c, cap: 'round' }); }
      }
      break;
    }
    default: break;
  }
  const box = boxOf(items, ctx.itemBox);
  if (!lines.length && box) lines = lineOf(box);
  if (g.kind === 'symbol' && box) area = lineOf(box)[0];
  if (g.kind === 'orbital') area = null;
  return { items, box, lines, area };
}

// a lighter shade of a colour for the filled phase of an orbital
export function tint(hex, k = 0.45) {
  return '#' + [1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * k).toString(16).padStart(2, '0')).join('');
}

// ------------------------------------------------------------------ editing
export const isBoxed = (g) => BOXED.has(g.kind);

export function graphicPoints(g) {
  if (g.kind === 'line') return [{ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 }];
  if (g.kind === 'path') { const out = []; for (let i = 0; i < g.pts.length; i += 2) out.push({ x: g.pts[i], y: g.pts[i + 1] }); return out; }
  if (BOXED.has(g.kind)) {
    const T = local(g), x = g.w / 2, y = g.h / 2;
    return [[-x, -y], [x, -y], [x, y], [-x, y]].map(([a, b]) => { const [px, py] = T(a, b); return { x: px, y: py }; });
  }
  return g.x == null ? [] : [{ x: g.x, y: g.y }];
}

// Apply a similarity or mirror transform given as a point function. Text on
// brackets and symbols stays upright; the orbital phase follows a mirror.
export function transformGraphic(g, fn) {
  if (g.kind === 'ring' || g.kind === 'link') return; // they follow their atoms
  if (g.kind === 'line') {
    const p = fn({ x: g.x1, y: g.y1 }), q = fn({ x: g.x2, y: g.y2 });
    g.x1 = p.x; g.y1 = p.y; g.x2 = q.x; g.y2 = q.y;
    return;
  }
  if (g.kind === 'path') {
    const pts = [];
    for (let i = 0; i < g.pts.length; i += 2) { const p = fn({ x: g.pts[i], y: g.pts[i + 1] }); pts.push(p.x, p.y); }
    const u = fn({ x: 0, y: 0 }), a = v.sub(fn({ x: 1, y: 0 }), u), b = v.sub(fn({ x: 0, y: 1 }), u);
    if (v.cross(a, b) < 0 && (g.head === 'left' || g.head === 'right')) g.head = g.head === 'left' ? 'right' : 'left';
    g.pts = pts;
    return;
  }
  const o = fn({ x: g.x, y: g.y }), a = v.sub(fn({ x: g.x + 1, y: g.y }), o), b = v.sub(fn({ x: g.x, y: g.y + 1 }), o);
  const mirrored = v.cross(a, b) < 0, scale = Math.sqrt(Math.abs(v.cross(a, b))) || 1;
  const r = (g.rot || 0) * DEG, e = v.add(v.mul(a, Math.cos(r)), v.mul(b, Math.sin(r)));
  let rot = turn(Math.atan2(e.y, e.x) / DEG);
  g.x = o.x; g.y = o.y;
  if (BOXED.has(g.kind)) {
    if (Math.abs(scale - 1) > 1e-9) {
      g.w=clamp(g.w*scale,...ITEM_RANGE.box);g.h=clamp(g.h*scale,...ITEM_RANGE.box);
      if(g.r)g.r=clamp(g.r*scale,...ITEM_RANGE.radius);
    }
    // a box looks the same after half a turn: keep it upright, and the side of
    // a single bracket where it is drawn
    if (Math.abs(rot) > 90 + 1e-9) { rot = turn(rot + 180); if (g.side) g.side = g.side === 'left' ? 'right' : 'left'; }
  } else {
    if (Math.abs(scale - 1) > 1e-9) g.size=clamp(g.size*scale,...ITEM_RANGE.symbol);
    // the axis of an orbital mirrors with the drawing; only the four lobes of a
    // d orbital exchange their phases
    if (g.kind === 'orbital' && mirrored) { rot = turn(rot + 180); if (g.type === 'd') { if (g.flip) delete g.flip; else g.flip = true; } }
    if (g.kind === 'symbol' && g.type !== 'lone-pair') rot = 0; // signs stay upright
  }
  if (rot) g.rot = rot; else delete g.rot;
}

export function moveGraphic(g, dx, dy) {
  if (g.kind === 'line') { g.x1 += dx; g.x2 += dx; g.y1 += dy; g.y2 += dy; }
  else if (g.kind === 'path') g.pts = g.pts.map((x, i) => x + (i % 2 ? dy : dx));
  else if (g.x != null) { g.x += dx; g.y += dy; }
}

// Handles of a box in page coordinates: name → point.
const BOX_HANDLES = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };
export function boxHandles(g) {
  const T = local(g), out = {};
  for (const [k, [hx, hy]] of Object.entries(BOX_HANDLES)) { const [x, y] = T(hx * g.w / 2, hy * g.h / 2); out[k] = { x, y }; }
  return out;
}

// Drag a handle to point p; the opposite side stays. keep: same proportions.
export function resizeBoxed(g, handle, p, orig, keep = false) {
  const [hx, hy] = BOX_HANDLES[handle], a = (orig.rot || 0) * DEG, c = Math.cos(a), s = Math.sin(a);
  const dx = p.x - orig.x, dy = p.y - orig.y, qx = dx * c + dy * s, qy = -dx * s + dy * c;
  const ax = -hx * orig.w / 2, ay = -hy * orig.h / 2;
  let w = hx ? Math.max(1, (qx - ax) * hx) : orig.w, h = hy ? Math.max(1, (qy - ay) * hy) : orig.h;
  if (keep && hx && hy) {
    const k = Math.min(Math.max(w / orig.w, h / orig.h), ITEM_RANGE.box[1]/Math.max(orig.w,orig.h));
    w = orig.w * k; h = orig.h * k;
  }
  w=clamp(w,...ITEM_RANGE.box);h=clamp(h,...ITEM_RANGE.box);
  const cx = hx ? ax + hx * w / 2 : 0, cy = hy ? ay + hy * h / 2 : 0;
  g.w = w; g.h = h;
  g.x = orig.x + cx * c - cy * s; g.y = orig.y + cx * s + cy * c;
}

const inside = (q, poly) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > q.y) !== (b.y > q.y) && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
};
// distance from a click to the drawn outline; 0 inside a filled area
export function graphicDistance(geom, p) {
  if (!geom?.box) return Infinity;
  if (geom.area && inside(p, geom.area)) return 0;
  let d = Infinity;
  for (const line of geom.lines) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], u = v.sub(b, a), l = v.dot(u, u);
      const t = l ? Math.max(0, Math.min(1, v.dot(v.sub(p, a), u) / l)) : 0;
      d = Math.min(d, v.dist(p, v.lerp(a, b, t)));
    }
  }
  return d;
}

// Turn pointer samples into a smooth curve: cubic pieces fitted by least
// squares to within `tolerance`, split where one piece is not enough (the
// method of Schneider, Graphics Gems, 1990).
export function freehandPath(samples, tolerance) {
  const pts = [samples[0]];
  for (const p of samples) if (v.dist(p, pts.at(-1)) >= tolerance * 0.5) pts.push(p);
  const last = samples.at(-1);
  if (v.dist(last, pts.at(-1)) > 1e-9) { if (pts.length > 2 && v.dist(last, pts.at(-1)) < tolerance * 0.3) pts.pop(); pts.push(last); }
  if (pts.length < 2) return [];
  // a light smoothing takes the jitter of the hand out, corners stay
  const soft = pts.map((p, i) => (i && i < pts.length - 1 ? { x: (pts[i - 1].x + 2 * p.x + pts[i + 1].x) / 4, y: (pts[i - 1].y + 2 * p.y + pts[i + 1].y) / 4 } : p));
  const out = [soft[0].x, soft[0].y], tangent = (a, b) => v.norm(v.sub(b, a));
  const reach = (i, dir) => soft[Math.max(0, Math.min(soft.length - 1, i + dir * 2))];
  const fit = (a, b, t1, t2, depth) => {
    const push = (c1, c2) => out.push(c1.x, c1.y, c2.x, c2.y, soft[b].x, soft[b].y);
    const L = v.dist(soft[a], soft[b]);
    if (b - a < 2 || out.length > MAX_POINTS - 12) { push(v.add(soft[a], v.mul(t1, L / 3)), v.add(soft[b], v.mul(t2, L / 3))); return; }
    let u = [0];
    for (let i = a + 1; i <= b; i++) u.push(u.at(-1) + v.dist(soft[i - 1], soft[i]));
    const total = u.at(-1) || 1;
    u = u.map((x) => x / total);
    let best = null;
    for (let round = 0; round < 4; round++) {
      const c = cubicFit(soft, a, b, u, t1, t2);
      let worst = 0, at = (a + b) >> 1;
      for (let i = a + 1; i < b; i++) { const d = v.dist(cubic(soft[a], c[0], c[1], soft[b], u[i - a]), soft[i]); if (d > worst) { worst = d; at = i; } }
      if (!best || worst < best.worst) best = { c, worst, at };
      if (worst <= tolerance || worst > tolerance * 6) break;
      u = u.map((t, k) => (k && k < b - a ? closer(soft[a], c[0], c[1], soft[b], soft[a + k], t) : t));
    }
    if (best.worst <= tolerance || depth > 24) { push(...best.c); return; }
    const m = Math.min(b - 1, Math.max(a + 1, best.at)), tm = tangent(reach(m, 1), reach(m, -1));
    fit(a, m, t1, tm, depth + 1);
    fit(m, b, v.mul(tm, -1), t2, depth + 1);
  };
  const n = soft.length - 1;
  fit(0, n, tangent(soft[0], reach(0, 1)), tangent(soft[n], reach(n, -1)), 0);
  return out;
}
// control points along the end tangents that fit the samples best
function cubicFit(p, a, b, u, t1, t2) {
  const P = p[a], Q = p[b], L = v.dist(P, Q);
  let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
  for (let i = a; i <= b; i++) {
    const t = u[i - a], s = 1 - t, b0 = s * s * s, b1 = 3 * t * s * s, b2 = 3 * t * t * s, b3 = t * t * t;
    const A = v.mul(t1, b1), B = v.mul(t2, b2), r = v.sub(p[i], v.add(v.mul(P, b0 + b1), v.mul(Q, b2 + b3)));
    c00 += v.dot(A, A); c01 += v.dot(A, B); c11 += v.dot(B, B); x0 += v.dot(A, r); x1 += v.dot(B, r);
  }
  const det = c00 * c11 - c01 * c01;
  let k1 = det ? (x0 * c11 - x1 * c01) / det : 0, k2 = det ? (c00 * x1 - c01 * x0) / det : 0;
  if (!(k1 > L * 1e-3) || !(k2 > L * 1e-3)) k1 = k2 = L / 3;
  return [v.add(P, v.mul(t1, k1)), v.add(Q, v.mul(t2, k2))];
}
// one Newton step towards the parameter of the nearest point of the curve
function closer(p0, c1, c2, p1, q, t) {
  const s = 1 - t, d = v.sub(cubic(p0, c1, c2, p1, t), q);
  const g = (k) => 3 * (s * s * (c1[k] - p0[k]) + 2 * s * t * (c2[k] - c1[k]) + t * t * (p1[k] - c2[k]));
  const h = (k) => 6 * (s * (c2[k] - 2 * c1[k] + p0[k]) + t * (p1[k] - 2 * c2[k] + c1[k]));
  const a = { x: g('x'), y: g('y') }, den = v.dot(a, a) + d.x * h('x') + d.y * h('y');
  return Math.abs(den) < 1e-12 ? t : Math.max(0, Math.min(1, t - v.dot(d, a) / den));
}
