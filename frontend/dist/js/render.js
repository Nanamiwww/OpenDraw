// Builds a display list (in pt) from the document. The same list drives the
// on-screen SVG, SVG/PNG export, EMF export and hit-testing geometry.

import { analyze, atomKind, eitherDrawnPlain } from './chem.js';
import { isGeometryCentre } from './pt-geometry.js';
import { printableGeometry } from './coordination-display.js';
import { metrics } from './styles.js';
import { textWidth, CAP_HEIGHT, ASCENT, DESCENT } from './textmetrics.js';
import { labelRuns, anchorRange, resolveAbbr, reverseLabel, abbrMol } from './abbrev.js';
import { elementColor } from './elements.js';
import { v, unionBox } from './util.js';

export const SUB_SCALE = 0.72;
export const SUP_SCALE = 0.72;
const SUB_DY = 0.24;
const SUP_DY = -0.42;
const H_FIRST = new Set(['O', 'S', 'Se', 'Te', 'F', 'Cl', 'Br', 'I']);
const INK = '#000000';

// ------------------------------------------------------------------
export function buildScene(doc, opts = {}) {
  const an = analyze(doc);
  const items = [];
  const labels = new Map();
  const bondGeom = new Map();
  const textGeom = new Map();
  const arrowGeom = new Map();
  const colorOn = doc.settings.atomColors && !opts.mono;
  const only = opts.only || null; // {atoms:Set, bonds:Set, texts:Set, arrows:Set} for partial export

  for (const a of doc.atoms.values()) {
    if (only && !only.atoms.has(a.id)) continue;
    const L = layoutAtom(doc, a, an, colorOn, opts);
    if (L) labels.set(a.id, L);
  }
  for (const b of doc.bonds.values()) {
    if (only && !only.bonds.has(b.id)) continue;
    const g = bondGeometry(doc, b, an, labels);
    if (!g) continue;
    bondGeom.set(b.id, g);
    for (const it of g.items) { it.ref = 'b' + b.id; items.push(it); }
  }
  for (const [aid, L] of labels) {
    if (opts.hideLabel === aid) continue;
    for (const it of L.items) { it.ref = 'a' + aid; items.push(it); }
  }
  const textIds = only && doc.outputTextIds(only.atoms, only.texts);
  for (const t of doc.texts.values()) {
    if (textIds && !textIds.has(t.id)) continue;
    const g = layoutText(doc, t);
    textGeom.set(t.id, g);
    if (opts.hideText === t.id) continue;
    for (const it of g.items) { it.ref = 't' + t.id; items.push(it); }
  }
  for (const r of doc.arrows.values()) {
    if (only && !only.arrows.has(r.id)) continue;
    const g = arrowGeometry(doc, r);
    arrowGeom.set(r.id, g);
    for (const it of g.items) { it.ref = 'r' + r.id; items.push(it); }
  }
  return { items, labels, bondGeom, textGeom, arrowGeom, bbox: itemsBBox(items) };
}

// ------------------------------------------------------------------
// atom labels

function neighborDirs(doc, a) {
  const out = [];
  for (const { atom } of doc.neighbors(a.id)) {
    const d = { x: atom.x - a.x, y: atom.y - a.y };
    const l = Math.hypot(d.x, d.y);
    if (l > 1e-6) out.push({ x: d.x / l, y: d.y / l });
  }
  return out;
}

export function labelFacesLeft(dirs, el) {
  if (!dirs.length) return H_FIRST.has(el);
  const sx = dirs.reduce((s, d) => s + d.x, 0);
  return sx > 0.12;
}

export function labelShown(doc, a, deg) {
  if (a.label) return true;
  if (a.el !== 'C') return true;
  if (deg === 0 || a.iso || a.cshow || doc.settings.showCarbonLabels) return true;
  if (deg === 1 && doc.settings.showTerminalMethyl) return true;
  return false;
}

function chargeText(q) {
  if (!q) return '';
  const n = Math.abs(q);
  return (n > 1 ? n : '') + (q > 0 ? '+' : '−');
}

// Runs: {s, x, y, size, italic, bold, c, kind}
function pushRun(runs, s, x, yb, size, kind, c, extra = {}) {
  const sz = kind === 'sub' ? size * SUB_SCALE : kind === 'sup' ? size * SUP_SCALE : size;
  const y = kind === 'sub' ? yb + SUB_DY * size : kind === 'sup' ? yb + SUP_DY * size : yb;
  const w = textWidth(s, sz, extra);
  runs.push({ s, x, y, size: sz, w, kind, c, ...extra });
  return w;
}

function runShape(r, margin, round) {
  const top = r.y - CAP_HEIGHT * r.size;
  const bot = r.y + (r.descender ? DESCENT * r.size : 0.02 * r.size);
  const s = { x1: r.x - margin, y1: top - margin, x2: r.x + r.w + margin, y2: bot + margin };
  s.r = round ? Math.min(s.x2 - s.x1, s.y2 - s.y1) / 2 : Math.min(s.x2 - s.x1, s.y2 - s.y1) * 0.3;
  return s;
}

function layoutAtom(doc, a, an, colorOn, opts) {
  const style = doc.styleOf(a);
  const M = metrics(style);
  const rec = an.info.get(a.id);
  const deg = doc.degree(a.id);
  const dirs = neighborDirs(doc, a);
  const S = M.size;
  const font = M.fontName;
  const shown = labelShown(doc, a, deg);
  const items = [];
  const runs = [];
  let shapes = [];
  const yb = a.y + (CAP_HEIGHT * S) / 2;

  if (!shown) {
    // implicit carbon: decorations only
    const deco = decorations(doc, a, M, dirs, colorOn, null);
    if (!deco.length) return null;
    return { hidden: true, items: deco, shapes: [], box: itemsBBox(deco) };
  }

  if (a.label) {
    const kind = atomKind(a);
    const left = deg > 0 && labelFacesLeft(dirs, 'C');
    let text = a.label;
    if (kind.kind === 'abbr') {
      const ab = kind.abbr;
      text = left ? (a.label === ab.key ? ab.left : reverseLabel(a.label)) : a.label;
    } else if (kind.kind === 'formula' && left) {
      text = reverseLabel(a.label);
    }
    const generic = kind.kind === 'generic';
    const color = colorOn && kind.kind === 'abbr' ? elementColor(abbrMol(kind.abbr)?.atoms[0]?.el || 'C') : INK;
    const rr = labelRuns(text, { generic });
    let x = 0;
    const charIdx = [];
    for (const r of rr) {
      const kindR = r.sub ? 'sub' : r.sup ? 'sup' : 'norm';
      const start = x;
      const w = pushRun(runs, r.s, x, yb, S, kindR, color, { italic: !!r.italic, family: font });
      charIdx.push({ start: charIdx.length ? charIdx[charIdx.length - 1].end : 0, len: r.s.length, x: start, run: runs[runs.length - 1] });
      charIdx[charIdx.length - 1].end = charIdx[charIdx.length - 1].start + r.s.length;
      x += w;
    }
    // locate anchor character center
    const [s0, e0] = anchorRange(text, left);
    let ax = 0;
    for (const ci of charIdx) {
      if (s0 >= ci.start && s0 < ci.end) {
        const r = ci.run;
        const pre = r.s.slice(0, s0 - ci.start);
        const mid = r.s.slice(s0 - ci.start, Math.min(e0, ci.end) - ci.start);
        ax = ci.x + textWidth(pre, r.size, { italic: r.italic, family: font }) + textWidth(mid, r.size, { italic: r.italic, family: font }) / 2;
        break;
      }
    }
    const dx = a.x - ax;
    for (const r of runs) r.x += dx;
    if (a.iso && rec?.anchor) {
      // A nickname may not spell the element (Et, Ph) and can face either
      // direction. Place the isotope and its element above the attachment.
      const isotope = String(a.iso) + rec.anchor.el;
      const width = textWidth(isotope, S * SUP_SCALE, {family: font});
      pushRun(runs, isotope, a.x - width / 2, yb - 0.55 * S, S, 'sup', color, {family: font});
    }
    if (a.charge) placeCharge(doc, a, runs, S, yb, color, font, M);
  } else {
    const isD = a.el === 'H' && a.iso === 2;
    const isT = a.el === 'H' && a.iso === 3;
    const sym = isD ? 'D' : isT ? 'T' : a.el;
    const iso = a.iso && !isD && !isT ? String(a.iso) : '';
    const h = rec ? rec.h : 0;
    const color = colorOn ? elementColor(a.el) : INK;
    const left = labelFacesLeft(dirs, a.el);
    const wSym = textWidth(sym, S, { family: font });
    const xSym = a.x - wSym / 2;
    const wH = h > 0 ? textWidth('H', S, { family: font }) : 0;
    const wHn = h > 1 ? textWidth(String(h), S * SUB_SCALE, { family: font }) : 0;
    const wIso = iso ? textWidth(iso, S * SUP_SCALE, { family: font }) : 0;
    if (left && h > 0) {
      const xIso = xSym - wIso;
      const xH = xIso - wH - wHn;
      pushRun(runs, 'H', xH, yb, S, 'norm', color, { family: font, isH: true });
      if (h > 1) pushRun(runs, String(h), xH + wH, yb, S, 'sub', color, { family: font, isH: true });
      if (iso) pushRun(runs, iso, xIso, yb, S, 'sup', color, { family: font });
      pushRun(runs, sym, xSym, yb, S, 'norm', color, { family: font, main: true });
    } else {
      if (iso) pushRun(runs, iso, xSym - wIso, yb, S, 'sup', color, { family: font });
      pushRun(runs, sym, xSym, yb, S, 'norm', color, { family: font, main: true });
      let x = xSym + wSym;
      if (h > 0) {
        x += pushRun(runs, 'H', x, yb, S, 'norm', color, { family: font, isH: true });
        if (h > 1) x += pushRun(runs, String(h), x, yb, S, 'sub', color, { family: font, isH: true });
      }
    }
    const geometry = isGeometryCentre(a) && printableGeometry(doc, a, an, opts.only);
    if (geometry) {
      const label = geometry + '-', size = 0.78 * S;
      const leftEdge = Math.min(...runs.map(r => r.x));
      pushRun(runs, label, leftEdge - textWidth(label, size, { family: font, italic: true }), yb, size, 'norm', color, { family: font, italic: true });
    }
    if (a.charge) placeCharge(doc, a, runs, S, yb, color, font, M);
  }
  for (const r of runs) {
    items.push({ t: 'text', x: r.x, y: r.y, s: r.s, size: r.size, font, italic: !!r.italic, bold: false, c: r.c });
    shapes.push(runShape(r, M.margin, r.main || runs.length === 1));
  }
  // radical dots for labelled atoms: above the label
  if (a.rad) {
    const deco = decorations(doc, a, M, dirs, colorOn, shapes);
    items.push(...deco);
  }
  const box = shapes.reduce((acc, s) => unionBox(acc, { x1: s.x1 + M.margin, y1: s.y1 + M.margin, x2: s.x2 - M.margin, y2: s.y2 - M.margin }), null);
  return { hidden: false, items, shapes, runs, box };
}

function segHitsBox(p, q, b) {
  // Liang–Barsky clip test
  let t0 = 0, t1 = 1;
  const dx = q.x - p.x, dy = q.y - p.y;
  const tests = [[-dx, p.x - b.x1], [dx, b.x2 - p.x], [-dy, p.y - b.y1], [dy, b.y2 - p.y]];
  for (const [pp, qq] of tests) {
    if (Math.abs(pp) < 1e-12) { if (qq < 0) return false; continue; }
    const r = qq / pp;
    if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

function boxesHit(a, b) { return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1; }

// Put the charge sign next to a labelled atom where no bond passes: inline
// superscript after the label first, then around the label.
function placeCharge(doc, a, runs, S, yb, color, font, M) {
  const s = chargeText(a.charge);
  const sz = S * SUP_SCALE;
  const w = textWidth(s, sz, { family: font });
  const hgt = CAP_HEIGHT * sz;
  const nbrs = doc.neighbors(a.id).map((n) => n.atom);
  const gap = Math.max(0.3, M.margin * 0.35);
  const labelBoxes = runs.map((r) => ({ x1: r.x, y1: r.y - CAP_HEIGHT * r.size, x2: r.x + r.w, y2: r.y + 0.02 * r.size }));
  const clear = (bx) => {
    const big = { x1: bx.x1 - gap, y1: bx.y1 - gap, x2: bx.x2 + gap, y2: bx.y2 + gap };
    for (const nb of nbrs) if (segHitsBox(a, nb, big)) return false;
    return true;
  };
  const freeOfLabel = (bx) => !labelBoxes.some((lb) => boxesHit(lb, bx));
  // 1) inline superscript after the label
  const right = runs.reduce((m, r) => Math.max(m, r.x + r.w), -Infinity);
  const ySup = yb + SUP_DY * S;
  const inline = { x1: right, y1: ySup - hgt, x2: right + w, y2: ySup };
  if (clear(inline)) { pushRun(runs, s, right, yb, S, 'sup', color, { family: font }); return; }
  // 2) around the label
  const main = runs.find((r) => r.main) || runs[0];
  const cx0 = a.x, cy0 = a.y;
  const half = main ? Math.max(main.w, CAP_HEIGHT * main.size) / 2 : S * 0.4;
  for (const deg of [-40, 40, -140, 140, -90, 90, 0, 180, -15, 15]) {
    const ang = (deg * Math.PI) / 180;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    for (let r = half + Math.max(w, hgt) * 0.45; r < half + S * 1.6; r += S * 0.08) {
      const gx = cx0 + dx * r, gy = cy0 + dy * r;
      const bx = { x1: gx - w / 2, y1: gy - hgt / 2, x2: gx + w / 2, y2: gy + hgt / 2 };
      if (!freeOfLabel(bx)) continue;
      if (!clear(bx)) break;
      runs.push({ s, x: bx.x1, y: bx.y2, size: sz, w, kind: 'sup', c: color, family: font });
      return;
    }
  }
  pushRun(runs, s, right, yb, S, 'sup', color, { family: font });
}

// charge / radical marks for atoms whose label is hidden, radical dots for labelled atoms
function decorations(doc, a, M, dirs, colorOn, shapes) {
  const out = [];
  const color = colorOn ? elementColor(a.el) : INK;
  const freeDir = bestFreeDirection(dirs);
  if (!shapes) {
    if (a.charge) {
      const S = M.size * 0.9;
      const s = chargeText(a.charge);
      const w = textWidth(s, S);
      const d = M.bl * 0.3 + w * 0.3;
      const cx = a.x + freeDir.x * d, cy = a.y + freeDir.y * d;
      out.push({ t: 'text', x: cx - w / 2, y: cy + (CAP_HEIGHT * S) / 2 - 0.05 * S, s, size: S, font: M.fontName, italic: false, bold: false, c: color });
    }
    if (a.rad) {
      const r = Math.max(M.lw * 1.1, M.size * 0.075);
      const d = M.bl * 0.24;
      const dir = a.charge ? rotate(freeDir, Math.PI / 2.4) : freeDir;
      const cx = a.x + dir.x * d, cy = a.y + dir.y * d;
      if (a.rad === 2) {
        const p = { x: -dir.y, y: dir.x };
        out.push({ t: 'circle', cx: cx + p.x * r * 1.6, cy: cy + p.y * r * 1.6, r, fill: color });
        out.push({ t: 'circle', cx: cx - p.x * r * 1.6, cy: cy - p.y * r * 1.6, r, fill: color });
      } else out.push({ t: 'circle', cx, cy, r, fill: color });
    }
  } else if (a.rad) {
    const box = shapes.reduce((acc, s) => unionBox(acc, s), null);
    const r = Math.max(M.lw * 1.1, M.size * 0.075);
    const cy = box.y1 - r * 0.6;
    const cx = a.x;
    if (a.rad === 2) {
      out.push({ t: 'circle', cx: cx - r * 1.6, cy, r, fill: color });
      out.push({ t: 'circle', cx: cx + r * 1.6, cy, r, fill: color });
    } else out.push({ t: 'circle', cx, cy, r, fill: color });
  }
  return out;
}

function rotate(d, ang) { const c = Math.cos(ang), s = Math.sin(ang); return { x: d.x * c - d.y * s, y: d.x * s + d.y * c }; }

export function bestFreeDirection(dirs) {
  const prefs = [-45, -135, 45, 135, -90, 90, 0, 180].map((d) => (d * Math.PI) / 180);
  if (!dirs.length) return { x: Math.cos(prefs[0]), y: Math.sin(prefs[0]) };
  const angs = dirs.map((d) => Math.atan2(d.y, d.x));
  const minDist = (t) => Math.min(...angs.map((g) => { let x = Math.abs(t - g) % (2 * Math.PI); return x > Math.PI ? 2 * Math.PI - x : x; }));
  for (const p of prefs) if (minDist(p) > (65 * Math.PI) / 180) return { x: Math.cos(p), y: Math.sin(p) };
  // bisector of the largest gap
  const s = [...angs].sort((x, y) => x - y);
  let best = 0, bestGap = -1;
  for (let i = 0; i < s.length; i++) {
    const a1 = s[i], a2 = i + 1 < s.length ? s[i + 1] : s[0] + 2 * Math.PI;
    if (a2 - a1 > bestGap) { bestGap = a2 - a1; best = (a1 + a2) / 2; }
  }
  return { x: Math.cos(best), y: Math.sin(best) };
}

// ------------------------------------------------------------------
// clipping against label shapes

function insideShape(p, s) {
  const r = Math.max(0, Math.min(s.r || 0, (s.x2 - s.x1) / 2, (s.y2 - s.y1) / 2));
  if (p.x < s.x1 || p.x > s.x2 || p.y < s.y1 || p.y > s.y2) return false;
  const cx = Math.max(s.x1 + r, Math.min(p.x, s.x2 - r));
  const cy = Math.max(s.y1 + r, Math.min(p.y, s.y2 - r));
  return (p.x - cx) ** 2 + (p.y - cy) ** 2 <= r * r + 1e-9;
}

function insideLabel(p, L) {
  for (const s of L.shapes) if (insideShape(p, s)) return true;
  return false;
}

// parameter t (0..1 from P toward Q) at which segment leaves label L (P side)
export function exitParam(P, Q, L) {
  if (!L || L.hidden || !L.shapes.length) return 0;
  const N = 48, tmax = 0.75;
  let last = -1;
  for (let i = 0; i <= N; i++) {
    const t = (tmax * i) / N;
    if (insideLabel({ x: P.x + (Q.x - P.x) * t, y: P.y + (Q.y - P.y) * t }, L)) last = i;
  }
  if (last < 0) return 0;
  if (last === N) return tmax;
  let lo = (tmax * last) / N, hi = (tmax * (last + 1)) / N;
  for (let k = 0; k < 20; k++) {
    const m = (lo + hi) / 2;
    if (insideLabel({ x: P.x + (Q.x - P.x) * m, y: P.y + (Q.y - P.y) * m }, L)) lo = m; else hi = m;
  }
  return hi;
}

function clipLine(P, Q, LA, LB) {
  const t0 = exitParam(P, Q, LA);
  const t1 = 1 - exitParam(Q, P, LB);
  if (t1 - t0 < 0.02) return null;
  return { p: v.lerp(P, Q, t0), q: v.lerp(P, Q, t1), t0, t1 };
}

// ------------------------------------------------------------------
// bonds

// Decide where the second line of a double bond goes.
export function doublePlacement(doc, b, an, labels = null) {
  const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
  const u = v.norm(v.sub(B, A));
  const n = v.perp(u);
  if (b.dbl === 'center') return { mode: 'center', n };
  if (b.dbl === 'left') return { mode: 'side', side: 1, n };
  if (b.dbl === 'right') return { mode: 'side', side: -1, n };
  const rings = an.rings.byBond.get(b.id);
  if (rings && rings.length) {
    let best = null, bestScore = -Infinity;
    for (const ri of rings) {
      const r = an.rings.list[ri];
      let dbl = 0;
      for (const bid of r.bonds) { if (bid !== b.id && doc.bonds.get(bid)?.order === 2) dbl++; }
      const score = dbl * 100 - r.size;
      if (score > bestScore) { bestScore = score; best = r; }
    }
    const side = Math.sign(v.dot(v.sub(best.center, A), n)) || 1;
    return { mode: 'side', side, n };
  }
  const da = doc.degree(A.id), db = doc.degree(B.id);
  const shownA = labels ? !!(labels.get(A.id) && !labels.get(A.id).hidden) : A.el !== 'C' || !!A.label;
  const shownB = labels ? !!(labels.get(B.id) && !labels.get(B.id).hidden) : B.el !== 'C' || !!B.label;
  // C=O, C=N–(terminal), =CH2 shown as label, ethylene: centred
  if ((da === 1 && shownA) || (db === 1 && shownB) || (da <= 1 && db <= 1)) return { mode: 'center', n };
  let pos = 0, neg = 0;
  for (const [X, other] of [[A, B.id], [B, A.id]]) {
    for (const { atom } of doc.neighbors(X.id)) {
      if (atom.id === other) continue;
      const c = v.cross(u, v.sub(atom, X));
      if (c > 1e-6) pos++; else if (c < -1e-6) neg++;
    }
  }
  if (pos !== neg) return { mode: 'side', side: pos > neg ? 1 : -1, n };
  // tie (e.g. trans zigzag): if both ends carry labels draw centred, else put
  // the line below/right in screen space for a stable look
  const side = n.y > 1e-6 ? 1 : n.y < -1e-6 ? -1 : (n.x > 0 ? 1 : -1);
  return { mode: 'side', side, n };
}

// shortening of the inner line at atom X (bisector rule)
function innerTrim(doc, X, otherId, u, side, spacing, len) {
  // u points from X toward the other atom
  let bestAng = null;
  for (const { atom } of doc.neighbors(X.id)) {
    if (atom.id === otherId) continue;
    const w = v.norm(v.sub(atom, X));
    const c = v.cross(u, w);
    if (Math.sign(c) !== Math.sign(side) || Math.abs(c) < 1e-6) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, v.dot(u, w))));
    if (bestAng == null || ang < bestAng) bestAng = ang;
  }
  if (bestAng == null) return doc.degree(X.id) <= 1 ? 0 : spacing * 0.6;
  const d = spacing / Math.tan(bestAng / 2);
  return Math.max(spacing * 0.35, Math.min(len * 0.4, d));
}

function lineItem(p, q, w, c = INK, cap = 'round') {
  return { t: 'line', x1: p.x, y1: p.y, x2: q.x, y2: q.y, w, c, cap };
}

function bondGeometry(doc, b, an, labels) {
  const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
  if (!A || !B) return null;
  const style = doc.styleOf(b);
  const M = metrics(style);
  const len = v.dist(A, B);
  if (len < 1e-6) return null;
  const u = v.norm(v.sub(B, A));
  const n = v.perp(u);
  const LA = labels.get(A.id), LB = labels.get(B.id);
  const items = [];
  const lw = M.lw;
  const c = INK;
  const main = clipLine(A, B, LA, LB);
  const geom = { items, a: { x: A.x, y: A.y }, b: { x: B.x, y: B.y }, main, n, u };
  if (!main) return geom;
  const P = (t) => v.lerp(A, B, t);
  const st = b.stereo || '';

  if (b.order === 9) {
    const head = Math.min(M.bl * 0.23, v.dist(main.p, main.q) * 0.4);
    const back = v.sub(main.q, v.mul(u, head));
    items.push(lineItem(main.p, main.q, lw, c));
    for (const side of [-1, 1]) items.push(lineItem(v.add(back, v.mul(n, side * head * 0.42)), main.q, lw, c));
    return geom;
  }
  if (b.order === 2 && st === 'either' && !eitherDrawnPlain(doc, b, an)) {
    // cis / trans unknown: the two lines cross in the middle (a conjugated
    // macrocycle is drawn as usual, see eitherDrawnPlain)
    const sp = M.spacing;
    for (const s of [0.5, -0.5]) {
      const seg = clipLine(v.add(A, v.mul(n, sp * s)), v.add(B, v.mul(n, -sp * s)), LA, LB);
      if (seg) items.push(lineItem(seg.p, seg.q, lw, c));
    }
    geom.double = { mode: 'center', crossed: true };
    return geom;
  }
  if (b.order === 2) {
    const pl = doublePlacement(doc, b, an, labels);
    const sp = M.spacing;
    if (pl.mode === 'center') {
      for (const s of [0.5, -0.5]) {
        const off = v.mul(n, sp * s);
        const seg = clipLine(v.add(A, off), v.add(B, off), LA, LB);
        if (seg) items.push(lineItem(seg.p, seg.q, lw, c));
      }
      geom.double = { mode: 'center' };
    } else {
      items.push(lineItem(main.p, main.q, lw, c));
      const off = v.mul(n, sp * pl.side);
      const A2 = v.add(A, off), B2 = v.add(B, off);
      let t0 = LA && !LA.hidden ? exitParam(A2, B2, LA) : innerTrim(doc, A, B.id, u, pl.side, sp, len) / len;
      let t1 = LB && !LB.hidden ? 1 - exitParam(B2, A2, LB) : 1 - innerTrim(doc, B, A.id, v.mul(u, -1), -pl.side, sp, len) / len;
      if (LA && !LA.hidden) t0 = Math.max(t0, main.t0);
      if (LB && !LB.hidden) t1 = Math.min(t1, main.t1);
      if (t1 - t0 > 0.05) items.push(lineItem(v.lerp(A2, B2, t0), v.lerp(A2, B2, t1), lw, c));
      geom.double = { mode: 'side', side: pl.side };
    }
    return geom;
  }
  if (b.order === 3) {
    const sp = M.spacing;
    items.push(lineItem(main.p, main.q, lw, c));
    for (const s of [1, -1]) {
      const off = v.mul(n, sp * s);
      const seg = clipLine(v.add(A, off), v.add(B, off), LA, LB);
      if (seg) items.push(lineItem(seg.p, seg.q, lw, c));
    }
    return geom;
  }
  // single bonds and stereo variants
  const t0 = main.t0, t1 = main.t1;
  if (st === 'wedge') {
    const h0 = (M.bold / 2) * t0, h1 = (M.bold / 2) * t1;
    const p0 = P(t0), p1 = P(t1);
    const pts = [p0.x + n.x * h0, p0.y + n.y * h0, p1.x + n.x * h1, p1.y + n.y * h1, p1.x - n.x * h1, p1.y - n.y * h1, p0.x - n.x * h0, p0.y - n.y * h0];
    items.push({ t: 'poly', pts, fill: c, stroke: c, w: lw * 0.5 });
    return geom;
  }
  if (st === 'hashw' || st === 'hash') {
    const count = Math.max(3, Math.round((len * (t1 - t0)) / M.hash));
    for (let i = 0; i <= count; i++) {
      const t = t0 + ((t1 - t0) * i) / count;
      if (st === 'hashw' && i === 0) continue;
      const half = st === 'hashw' ? Math.max(lw / 2, (M.bold / 2) * t) : M.bold / 2;
      const p = P(t);
      items.push(lineItem(v.add(p, v.mul(n, half)), v.sub(p, v.mul(n, half)), lw, c, 'butt'));
    }
    return geom;
  }
  if (st === 'wavy') {
    const p0 = P(t0), p1 = P(t1);
    const L = v.dist(p0, p1);
    const halfWaves = Math.max(4, Math.round(L / (M.bl * 0.14)));
    const amp = M.bl * 0.065;
    const pts = [];
    const steps = halfWaves * 8;
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const q = v.lerp(p0, p1, s);
      const off = Math.sin(s * halfWaves * Math.PI) * amp;
      pts.push(q.x + n.x * off, q.y + n.y * off);
    }
    items.push({ t: 'polyline', pts, w: lw, c, cap: 'round' });
    return geom;
  }
  if (st === 'bold') {
    const h = M.bold / 2;
    const p0 = P(t0), p1 = P(t1);
    items.push({ t: 'poly', pts: [p0.x + n.x * h, p0.y + n.y * h, p1.x + n.x * h, p1.y + n.y * h, p1.x - n.x * h, p1.y - n.y * h, p0.x - n.x * h, p0.y - n.y * h], fill: c });
    return geom;
  }
  if (st === 'dash') {
    const p0 = P(t0), p1 = P(t1);
    const L = v.dist(p0, p1);
    const dash = M.bl * 0.11, gap = M.bl * 0.08;
    const k = Math.max(1, Math.round((L + gap) / (dash + gap)));
    const unit = (L + gap) / k;
    for (let i = 0; i < k; i++) {
      const a0 = (i * unit) / L, a1 = Math.min(1, (i * unit + unit - gap) / L);
      items.push(lineItem(v.lerp(p0, p1, a0), v.lerp(p0, p1, a1), lw, c, 'butt'));
    }
    return geom;
  }
  items.push(lineItem(main.p, main.q, lw, c));
  return geom;
}

// ------------------------------------------------------------------
// free text

export function textRuns(line, chem) {
  if (chem === false) return line ? [{ s: line }] : [];
  // ^x superscript, _x subscript (until space); chem: digits after letters → subscript
  const runs = [];
  let i = 0;
  let buf = '';
  const flush = () => { if (buf) { runs.push({ s: buf }); buf = ''; } };
  while (i < line.length) {
    const ch = line[i];
    if ((ch === '^' || ch === '_') && i + 1 < line.length && line[i + 1] !== ' ') {
      flush();
      let j = i + 1;
      while (j < line.length && line[j] !== ' ' && line[j] !== '^' && line[j] !== '_') j++;
      runs.push({ s: line.slice(i + 1, j), [ch === '^' ? 'sup' : 'sub']: true });
      i = j;
      continue;
    }
    if (chem && /\d/.test(ch) && i > 0 && /[A-Za-z)\]]/.test(line[i - 1]) && !/\d/.test(line[i - 1])) {
      // avoid subscripting numbers that start a word-like token after a space ("Step 2") – handled by the letter check
      flush();
      let j = i;
      while (j < line.length && /\d/.test(line[j])) j++;
      runs.push({ s: line.slice(i, j), sub: true });
      i = j;
      continue;
    }
    buf += ch;
    i++;
  }
  flush();
  return runs;
}

export function layoutText(doc, t) {
  const style = doc.styleOf(t);
  const size = t.size || style.captionSize;
  const font = style.captionFont;
  const lines = String(t.text).split('\n');
  const lineH = size * 1.22;
  const items = [];
  const opts = { family: font, bold: !!t.bold, italic: !!t.italic };
  let maxW = 0;
  const lineRuns = lines.map((ln) => {
    const rr = textRuns(ln, t.chem !== false);
    let w = 0;
    const out = rr.map((r) => {
      const sz = r.sub ? size * SUB_SCALE : r.sup ? size * SUP_SCALE : size;
      const rw = textWidth(r.s, sz, opts);
      const o = { ...r, size: sz, w: rw, x: w };
      w += rw;
      return o;
    });
    maxW = Math.max(maxW, w);
    return { runs: out, w };
  });
  lineRuns.forEach((L, i) => {
    const yb = t.y + ASCENT * size + i * lineH;
    const x0 = t.align === 'center' ? t.x - L.w / 2 : t.align === 'right' ? t.x - L.w : t.x;
    for (const r of L.runs) {
      const y = r.sub ? yb + SUB_DY * size : r.sup ? yb + SUP_DY * size : yb;
      if (!r.s.trim()) continue; // spaces only move the pen; nothing to draw
      items.push({ t: 'text', x: x0 + r.x, y, s: r.s, size: r.size, font, italic: !!t.italic, bold: !!t.bold, c: t.color || INK });
    }
  });
  const x1 = t.align === 'center' ? t.x - maxW / 2 : t.align === 'right' ? t.x - maxW : t.x;
  const h = (lines.length - 1) * lineH + (ASCENT + DESCENT) * size;
  return { items, box: { x1, y1: t.y, x2: x1 + Math.max(maxW, size * 0.3), y2: t.y + h }, size, lineH };
}

// ------------------------------------------------------------------
// arrows

export function fishhookHeadRight(r) { return r.curv < 0 || (!r.curv && r.flatHeadRight === true); }

export function arrowControl(r) {
  const mid = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 };
  const d = { x: r.x2 - r.x1, y: r.y2 - r.y1 };
  const L = Math.hypot(d.x, d.y) || 1;
  const n = { x: -d.y / L, y: d.x / L };
  return { x: mid.x + n.x * (r.curv || 0) * L, y: mid.y + n.y * (r.curv || 0) * L };
}

function headPoly(tip, dir, M, half, c) {
  // dir: unit vector pointing toward the tip
  const L = M.headLen, W = M.headHalf;
  const n = { x: -dir.y, y: dir.x };
  const back = { x: tip.x - dir.x * L, y: tip.y - dir.y * L };
  const notch = { x: tip.x - dir.x * L * 0.78, y: tip.y - dir.y * L * 0.78 };
  if (half === 1 || half === -1) {
    const s = half;
    return { t: 'poly', pts: [tip.x, tip.y, back.x + n.x * W * s, back.y + n.y * W * s, notch.x, notch.y], fill: c };
  }
  return { t: 'poly', pts: [tip.x, tip.y, back.x + n.x * W, back.y + n.y * W, notch.x, notch.y, back.x - n.x * W, back.y - n.y * W], fill: c };
}

export function arrowGeometry(doc, r) {
  const style = doc.styleOf(r);
  const M = metrics(style);
  const c = r.color || INK;
  const lw = M.lw;
  const p1 = { x: r.x1, y: r.y1 }, p2 = { x: r.x2, y: r.y2 };
  const L = v.dist(p1, p2);
  const items = [];
  if (L < 1e-6) return { items, kind: r.kind };
  const u = v.norm(v.sub(p2, p1));
  const n = v.perp(u);
  const inset = M.headLen * 0.7;
  if (r.kind === 'curved' || r.kind === 'fishhook') {
    const C = arrowControl(r);
    const pts = [];
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = (1 - t) * (1 - t) * p1.x + 2 * (1 - t) * t * C.x + t * t * p2.x;
      const y = (1 - t) * (1 - t) * p1.y + 2 * (1 - t) * t * C.y + t * t * p2.y;
      pts.push(x, y);
    }
    const dir = v.norm(v.sub(p2, C));
    // stop the shaft inside the head
    const cut = Math.max(2, Math.round(N * Math.min(0.5, (inset * 0.8) / Math.max(L, 1))));
    items.push({ t: 'polyline', pts: pts.slice(0, (N + 1 - cut) * 2), w: lw, c, cap: 'round' });
    const side = fishhookHeadRight(r) ? 1 : -1;
    items.push(headPoly(p2, dir, M, r.kind === 'fishhook' ? side : 0, c));
    return { items, kind: r.kind, ctrl: C };
  }
  if (r.kind === 'equil') {
    const g = M.bl * 0.13;
    const a1 = v.add(p1, v.mul(n, -g)), a2 = v.add(p2, v.mul(n, -g));
    const b1 = v.add(p1, v.mul(n, g)), b2 = v.add(p2, v.mul(n, g));
    items.push(lineItem(a1, v.sub(a2, v.mul(u, inset * 0.6)), lw, c, 'butt'));
    items.push(headPoly(a2, u, M, -1, c));
    items.push(lineItem(v.add(b1, v.mul(u, inset * 0.6)), b2, lw, c, 'butt'));
    items.push(headPoly(b1, v.mul(u, -1), M, -1, c));
    return { items, kind: r.kind };
  }
  if (r.kind === 'resonance') {
    items.push(lineItem(v.add(p1, v.mul(u, inset)), v.sub(p2, v.mul(u, inset)), lw, c, 'butt'));
    items.push(headPoly(p2, u, M, 0, c));
    items.push(headPoly(p1, v.mul(u, -1), M, 0, c));
    return { items, kind: r.kind };
  }
  if (r.kind === 'retro') {
    const g = M.bl * 0.12;
    const hl = M.headLen * 1.1, hw = M.headHalf * 1.5;
    const tipBack = v.sub(p2, v.mul(u, hl * 0.55));
    for (const s of [1, -1]) {
      items.push(lineItem(v.add(p1, v.mul(n, g * s)), v.add(tipBack, v.mul(n, g * s)), lw, c, 'butt'));
      items.push(lineItem(p2, v.add(v.sub(p2, v.mul(u, hl)), v.mul(n, hw * s)), lw, c, 'round'));
    }
    return { items, kind: r.kind };
  }
  if (r.kind === 'noreact') {
    items.push(lineItem(p1, v.sub(p2, v.mul(u, inset)), lw, c, 'butt'));
    items.push(headPoly(p2, u, M, 0, c));
    const m = v.mid(p1, p2);
    const s = M.bl * 0.22;
    items.push(lineItem(v.add(m, v.add(v.mul(u, -s), v.mul(n, s))), v.add(m, v.add(v.mul(u, s), v.mul(n, -s))), lw, c));
    items.push(lineItem(v.add(m, v.add(v.mul(u, -s), v.mul(n, -s))), v.add(m, v.add(v.mul(u, s), v.mul(n, s))), lw, c));
    return { items, kind: r.kind };
  }
  if (r.kind === 'dashed') {
    const end = v.sub(p2, v.mul(u, inset));
    const LL = v.dist(p1, end);
    const dash = M.bl * 0.25, gap = M.bl * 0.15;
    for (let s = 0; s < LL; s += dash + gap) {
      items.push(lineItem(v.add(p1, v.mul(u, s)), v.add(p1, v.mul(u, Math.min(LL, s + dash))), lw, c, 'butt'));
    }
    items.push(headPoly(p2, u, M, 0, c));
    return { items, kind: r.kind };
  }
  // plain reaction arrow
  items.push(lineItem(p1, v.sub(p2, v.mul(u, inset)), lw, c, 'butt'));
  items.push(headPoly(p2, u, M, 0, c));
  return { items, kind: r.kind };
}

// ------------------------------------------------------------------
export function itemBBox(it) {
  if (it.t === 'line') {
    const h = it.w / 2;
    return { x1: Math.min(it.x1, it.x2) - h, y1: Math.min(it.y1, it.y2) - h, x2: Math.max(it.x1, it.x2) + h, y2: Math.max(it.y1, it.y2) + h };
  }
  if (it.t === 'poly' || it.t === 'polyline') {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (let i = 0; i < it.pts.length; i += 2) {
      x1 = Math.min(x1, it.pts[i]); x2 = Math.max(x2, it.pts[i]);
      y1 = Math.min(y1, it.pts[i + 1]); y2 = Math.max(y2, it.pts[i + 1]);
    }
    const h = (it.w || 0) / 2;
    return { x1: x1 - h, y1: y1 - h, x2: x2 + h, y2: y2 + h };
  }
  if (it.t === 'text') {
    const w = textWidth(it.s, it.size, { family: it.font, bold: it.bold, italic: it.italic });
    return { x1: it.x, y1: it.y - ASCENT * it.size * 0.92, x2: it.x + w, y2: it.y + DESCENT * it.size };
  }
  if (it.t === 'circle') return { x1: it.cx - it.r, y1: it.cy - it.r, x2: it.cx + it.r, y2: it.cy + it.r };
  return null;
}

export function itemsBBox(items) {
  let b = null;
  for (const it of items) { const bb = itemBBox(it); if (bb) b = unionBox(b, bb); }
  return b;
}
