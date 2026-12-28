// Enhanced Metafile (EMF) writer for the display list. Device units are
// twips (1/1440 in = 1/20 pt) on a 1440-dpi reference device, so Word and
// PowerPoint place the picture at its true physical size.

import { charAdvances } from './textmetrics.js';
import { tr } from './locale-core.js';

import { documentFontFace } from './styles.js';
import { flattenPath } from './graphics.js';

const TWIPS_PER_PT = 20, SCRIPT_SCALE = 0.72;
// GDI treats a zero font height as the system default. Use the same
// minimum device unit and rounding in the exported records and preview.
const positiveTwips = (pt, units) => Math.max(1, Math.round(pt * units));
export const emfMetricPt = (pt, scale) => positiveTwips(pt, TWIPS_PER_PT * scale) / TWIPS_PER_PT;
const superGlyphs = new Map([...'⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾'].map((s, i) => [s.charCodeAt(0), '0123456789+-=()'.charCodeAt(i)]));
const scriptPosition = code => code >= 0x2080 && code <= 0x2089 ? 1 : superGlyphs.has(code) ? -1 : 0;

function usesScriptMetrics(it) {
  return it.script !== 'sub' && it.script !== 'sup' &&
    /^(Arial|Helvetica|Times New Roman|Microsoft YaHei|微软雅黑|SimSun|宋体)$/i.test(it.font || 'Arial');
}

// Literal sub/superscript glyphs may require their own smaller GDI font.
// Formatted script runs have already been sized by the drawing engine.
export function emfMinTypeSize(it) {
  if (usesScriptMetrics(it)) {
    for (let i = 0; i < it.s.length; i++) {
      if (scriptPosition(it.s.charCodeAt(i))) return it.size * SCRIPT_SCALE;
    }
  }
  return it.size;
}

class Buf {
  constructor() { this.chunks = []; this.len = 0; }
  push(u8) { this.chunks.push(u8); this.len += u8.length; }
  bytes() {
    const out = new Uint8Array(this.len);
    let o = 0;
    for (const c of this.chunks) { out.set(c, o); o += c.length; }
    return out;
  }
}

function rec(type, size) {
  const b = new ArrayBuffer(size);
  const dv = new DataView(b);
  dv.setUint32(0, type, true);
  dv.setUint32(4, size, true);
  return { b, dv, u8: new Uint8Array(b) };
}

function colorRef(hex) {
  let h = (hex || '#000000').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16) || 0, g = parseInt(h.slice(2, 4), 16) || 0, b = parseInt(h.slice(4, 6), 16) || 0;
  return (b << 16) | (g << 8) | r;
}

// Slot zero is reserved. Only freshly created objects enter the table.
export function emfHandles() {
  let size = 1;
  return {
    get size() { return size; },
    allocate() {
      if (size >= 0xffff) throw Error(tr('EMF 图形样式过多，请分图导出或减少不同的线条、填充和字体样式。'));
      return size++;
    },
  };
}

export function itemsToEmf(items, bbox, opts = {}) {
  const margin = opts.margin != null ? opts.margin : 2;
  // One coordinate transform for paths, pens, text advances and font heights.
  const TW = TWIPS_PER_PT * (opts.outputScale ?? 1);
  const ox = bbox.x1 - margin, oy = bbox.y1 - margin;
  const W = Math.ceil((bbox.x2 - bbox.x1 + 2 * margin) * TW);
  const H = Math.ceil((bbox.y2 - bbox.y1 + 2 * margin) * TW);
  const X = (x) => Math.round((x - ox) * TW);
  const Y = (y) => Math.round((y - oy) * TW);

  const body = new Buf();
  let nRecords = 0;
  const handles = emfHandles();
  const pens = new Map(), brushes = new Map(), fonts = new Map();
  let curPen = null, curBrush = null, curFont = null, curTextColor = null;

  const add = (r) => { body.push(r.u8); nRecords++; };

  const simple = (type, val) => { const r = rec(type, 12); r.dv.setUint32(8, val, true); add(r); };
  simple(18, 1); // SETBKMODE TRANSPARENT
  simple(22, 24); // SETTEXTALIGN TA_BASELINE|TA_LEFT
  simple(19, 2); // SETPOLYFILLMODE WINDING
  const r0 = rec(17, 12); r0.dv.setUint32(8, 1, true); add(r0); // SETMAPMODE MM_TEXT

  const select = (h) => { const r = rec(37, 12); r.dv.setUint32(8, h, true); add(r); };

  const pen = (w, color, cap) => {
    if (w == null) {
      // NULL_PEN stock object
      if (curPen !== 'null') { select(0x80000008); curPen = 'null'; }
      return;
    }
    const key = `${positiveTwips(w, TW)}|${color}|${cap}`;
    let h = pens.get(key);
    if (!h) {
      h = handles.allocate();
      pens.set(key, h);
      const r = rec(95, 52);
      r.dv.setUint32(8, h, true);
      // offBmi, cbBmi, offBits, cbBits = 0
      const style = 0x00010000 | (cap === 'butt' ? 0x200 : cap === 'square' ? 0x100 : 0) | 0; // geometric, solid, round join
      r.dv.setUint32(28, style, true);
      r.dv.setUint32(32, positiveTwips(w, TW), true);
      r.dv.setUint32(36, 0, true); // BS_SOLID
      r.dv.setUint32(40, colorRef(color), true);
      r.dv.setUint32(44, 0, true);
      r.dv.setUint32(48, 0, true);
      add(r);
    }
    if (curPen !== h) { select(h); curPen = h; }
  };

  const brush = (color) => {
    if (color == null) { if (curBrush !== 'null') { select(0x80000005); curBrush = 'null'; } return; } // NULL_BRUSH
    let h = brushes.get(color);
    if (!h) {
      h = handles.allocate();
      brushes.set(color, h);
      const r = rec(39, 24);
      r.dv.setUint32(8, h, true);
      r.dv.setUint32(12, 0, true);
      r.dv.setUint32(16, colorRef(color), true);
      r.dv.setUint32(20, 0, true);
      add(r);
    }
    if (curBrush !== h) { select(h); curBrush = h; }
  };

  const font = (family, size, bold, italic, angle) => {
    const height = positiveTwips(size, TW);
    const key = `${family}|${height}|${bold ? 1 : 0}|${italic ? 1 : 0}|${angle}`;
    let h = fonts.get(key);
    if (!h) {
      h = handles.allocate();
      fonts.set(key, h);
      const r = rec(82, 104);
      r.dv.setUint32(8, h, true);
      const o = 12;
      r.dv.setInt32(o, -height, true); // lfHeight (em height)
      r.dv.setInt32(o + 4, 0, true);
      r.dv.setInt32(o + 8, -angle, true); // GDI escapement is counterclockwise, in tenths of degrees
      r.dv.setInt32(o + 12, -angle, true);
      r.dv.setInt32(o + 16, bold ? 700 : 400, true);
      r.u8[o + 20] = italic ? 1 : 0;
      r.u8[o + 21] = 0;
      r.u8[o + 22] = 0;
      r.u8[o + 23] = 1; // DEFAULT_CHARSET
      r.u8[o + 24] = 0; r.u8[o + 25] = 0; r.u8[o + 26] = 4; r.u8[o + 27] = 0;
      const name = (family || 'Arial').slice(0, 31);
      for (let i = 0; i < name.length; i++) r.dv.setUint16(o + 28 + i * 2, name.charCodeAt(i), true);
      add(r);
    }
    if (curFont !== h) { select(h); curFont = h; }
  };

  const textColor = (c) => {
    if (curTextColor === c) return;
    const r = rec(24, 12); r.dv.setUint32(8, colorRef(c), true); add(r);
    curTextColor = c;
  };

  const boundsOf = (pts) => {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { x1 = Math.min(x1, pts[i]); x2 = Math.max(x2, pts[i]); y1 = Math.min(y1, pts[i + 1]); y2 = Math.max(y2, pts[i + 1]); }
    return [x1, y1, x2, y2];
  };

  const poly = (type, pts) => {
    // pts: twips [x,y,...]
    const n = pts.length / 2;
    const r = rec(type, 28 + 8 * n);
    const [x1, y1, x2, y2] = boundsOf(pts);
    r.dv.setInt32(8, x1, true); r.dv.setInt32(12, y1, true); r.dv.setInt32(16, x2, true); r.dv.setInt32(20, y2, true);
    r.dv.setUint32(24, n, true);
    for (let i = 0; i < n; i++) { r.dv.setInt32(28 + i * 8, pts[2 * i], true); r.dv.setInt32(32 + i * 8, pts[2 * i + 1], true); }
    add(r);
  };

  for (const it of items) {
    if (it.t === 'line') {
      pen(it.w, it.c, it.cap);
      poly(4, [X(it.x1), Y(it.y1), X(it.x2), Y(it.y2)]); // EMR_POLYLINE
    } else if (it.t === 'polyline') {
      pen(it.w, it.c, it.cap);
      const pts = [];
      for (let i = 0; i < it.pts.length; i += 2) pts.push(X(it.pts[i]), Y(it.pts[i + 1]));
      poly(4, pts);
    } else if (it.t === 'poly') {
      brush(it.fill);
      if (it.stroke) pen(it.w || 0.1, it.stroke, 'round'); else pen(null);
      const pts = [];
      for (let i = 0; i < it.pts.length; i += 2) pts.push(X(it.pts[i]), Y(it.pts[i + 1]));
      poly(3, pts); // EMR_POLYGON
    } else if (it.t === 'path') {
      const bare = (type) => { const r = rec(type, 8); add(r); };
      const bounds = boundsOf(flattenPath(it.d, 8).flat().flatMap((p) => [X(p.x), Y(p.y)]));
      if (it.fill) brush(it.fill);
      if (it.stroke) pen(it.w || 0.1, it.stroke, it.cap || 'round'); else pen(null);
      bare(59); // EMR_BEGINPATH
      let run = null;
      const flush = () => { if (run) poly(run.type, run.pts); run = null; };
      const extend = (type, pts) => { if (run?.type !== type) { flush(); run = { type, pts: [] }; } run.pts.push(...pts); };
      for (const c of it.d) {
        const p = []; for (let i = 1; i < c.length; i += 2) p.push(X(c[i]), Y(c[i + 1]));
        if (c[0] === 'M') { flush(); const r = rec(27, 16); r.dv.setInt32(8, p[0], true); r.dv.setInt32(12, p[1], true); add(r); } // EMR_MOVETOEX
        else if (c[0] === 'L') extend(6, p); // EMR_POLYLINETO
        else if (c[0] === 'C') extend(5, p); // EMR_POLYBEZIERTO
        else { flush(); bare(61); } // EMR_CLOSEFIGURE
      }
      flush();
      bare(60); // EMR_ENDPATH
      const r = rec(it.fill && it.stroke ? 63 : it.fill ? 62 : 64, 24); // STROKEANDFILLPATH, FILLPATH, STROKEPATH
      bounds.forEach((v, i) => r.dv.setInt32(8 + 4 * i, v, true));
      add(r);
    } else if (it.t === 'circle') {
      brush(it.fill || null);
      if (it.stroke) pen(it.w || 0.5, it.stroke, 'round'); else pen(null);
      const r = rec(42, 24);
      r.dv.setInt32(8, X(it.cx - it.r), true); r.dv.setInt32(12, Y(it.cy - it.r), true);
      r.dv.setInt32(16, X(it.cx + it.r), true); r.dv.setInt32(20, Y(it.cy + it.r), true);
      add(r);
    } else if (it.t === 'text') {
      const s = it.s;
      if (!s) continue;
      const chars = [...s];
      // EMR_EXTTEXTOUTW counts UTF-16 code units, whereas charAdvances
      // measures Unicode code points. Retain both units of a surrogate pair
      // and put its full advance on the first, zero on the second. The total
      // advance and every following character's origin remain unchanged.
      const u16 = [], families = [];
      const angle = Number.isFinite(it.rotation) ? Math.round((it.rotation % 360) * 10) : 0;
      const rad = angle * Math.PI / 1800, cos = Math.cos(rad), sin = Math.sin(rad);
      const cx = X(it.originX ?? it.x), cy = Y(it.originY ?? it.y);
      const turn = (x, y) => angle ? [Math.round(cx + (x-cx)*cos - (y-cy)*sin), Math.round(cy + (x-cx)*sin + (y-cy)*cos)] : [x,y];
      const adv = charAdvances(s, it.size, { family: it.font, bold: it.bold, italic: it.italic });
      // dx in twips with error diffusion
      const dx = [];
      let acc = 0, accR = 0;
      for (let j = 0; j < chars.length; j++) {
        acc += adv[j] * TW;
        const step = Math.round(acc) - accR; accR += step;
        const family = documentFontFace(it.font || 'Arial', chars[j]);
        for (let unit = 0; unit < chars[j].length; unit++) {
          u16.push(chars[j].charCodeAt(unit));
          families.push(family);
          dx.push(unit === 0 ? step : 0);
        }
      }
      // Some GDI font runs lack chemical subscript/superscript glyphs.
      // Draw the ordinary glyph with the same script metrics as render.js.
      // Keep each ORIGINAL Unicode character's integer origin and advance;
      // this changes neither caption width nor the following characters.
      // Restrict the conversion to the preview's finite font families.
      const finiteFont = usesScriptMetrics(it);
      let start = 0, x = X(it.x);
      while (start < u16.length) {
        const pos = finiteFont ? scriptPosition(u16[start]) : 0;
        let end = start + 1;
        while (end < u16.length && families[end] === families[start] && (!finiteFont || scriptPosition(u16[end]) === pos)) end++;
        const codes = u16.slice(start, end).map(c => pos > 0 ? c - 0x2080 + 0x30 : pos < 0 ? superGlyphs.get(c) : c);
        const advances = dx.slice(start, end);
        const size = it.size * (pos ? SCRIPT_SCALE : 1);
        const y = Y(it.y) + Math.round(it.size * TW * (pos > 0 ? 0.24 : pos < 0 ? -0.42 : 0));
        font(families[start], size, it.bold, it.italic, angle);
        textColor(it.c || '#000000');
        emitText(codes, advances, x, y, size, turn);
        x += advances.reduce((p, q) => p + q, 0);
        start = end;
      }
    }
  }

  function emitText(u16, dx, x, y, textSize, turn) {
      const n = u16.length;
      const strBytes = u16.length * 2;
      const strPad = (strBytes + 3) & ~3;
      const offString = 76;
      const offDx = offString + strPad;
      const size = offDx + 4 * n;
      const r = rec(84, size);
      const tw = dx.reduce((p, q) => p + q, 0);
      const asc = Math.round(textSize * TW * 0.95), desc = Math.round(textSize * TW * 0.25);
      const corners = [turn(x,y-asc), turn(x+tw,y-asc), turn(x+tw,y+desc), turn(x,y+desc)].flat();
      const bounds = boundsOf(corners);
      bounds.forEach((v,i) => r.dv.setInt32(8+4*i, v, true));
      [x,y] = turn(x,y);
      r.dv.setUint32(24, 1, true); // GM_COMPATIBLE
      r.dv.setFloat32(28, 0, true);
      r.dv.setFloat32(32, 0, true);
      r.dv.setInt32(36, x, true); r.dv.setInt32(40, y, true); // ptlReference
      r.dv.setUint32(44, u16.length, true);
      r.dv.setUint32(48, offString, true);
      r.dv.setUint32(52, 0, true); // fOptions
      // rcl (16 bytes) zeros at 56..71
      r.dv.setUint32(72, offDx, true);
      for (let i = 0; i < u16.length; i++) r.dv.setUint16(offString + i * 2, u16[i], true);
      for (let i = 0; i < n; i++) r.dv.setInt32(offDx + i * 4, dx[i], true);
      add(r);
  }
  // release objects
  select(0x80000007); // BLACK_PEN stock
  select(0x80000000); // WHITE_BRUSH stock
  select(0x8000000d); // SYSTEM_FONT
  for (const h of [...pens.values(), ...brushes.values(), ...fonts.values()]) { const r = rec(40, 12); r.dv.setUint32(8, h, true); add(r); }
  // EOF
  const eof = rec(14, 20);
  eof.dv.setUint32(8, 0, true); eof.dv.setUint32(12, 16, true); eof.dv.setUint32(16, 20, true);
  add(eof);

  // header
  const HS = 108;
  const hdr = rec(1, HS);
  const bodyBytes = body.bytes();
  const total = HS + bodyBytes.length;
  hdr.dv.setInt32(8, 0, true); hdr.dv.setInt32(12, 0, true); hdr.dv.setInt32(16, W - 1, true); hdr.dv.setInt32(20, H - 1, true);
  const mm100 = (t) => Math.max(1, Math.round((t / 1440) * 2540));
  const scaled = opts.outputScale != null && opts.outputScale !== 1;
  const frameW = scaled ? (bbox.x2 - bbox.x1 + 2 * margin) * TW : W;
  const frameH = scaled ? (bbox.y2 - bbox.y1 + 2 * margin) * TW : H;
  hdr.dv.setInt32(24, 0, true); hdr.dv.setInt32(28, 0, true); hdr.dv.setInt32(32, mm100(frameW), true); hdr.dv.setInt32(36, mm100(frameH), true);
  hdr.dv.setUint32(40, 0x464d4520, true);
  hdr.dv.setUint32(44, 0x00010000, true);
  hdr.dv.setUint32(48, total, true);
  hdr.dv.setUint32(52, nRecords + 1, true);
  hdr.dv.setUint16(56, handles.size, true);
  hdr.dv.setUint16(58, 0, true);
  hdr.dv.setUint32(60, 0, true); // nDescription
  hdr.dv.setUint32(64, 0, true); // offDescription
  hdr.dv.setUint32(68, 0, true); // nPalEntries
  hdr.dv.setInt32(72, 14400, true); hdr.dv.setInt32(76, 14400, true); // szlDevice (pixels) → 1440 dpi
  hdr.dv.setInt32(80, 254, true); hdr.dv.setInt32(84, 254, true); // szlMillimeters
  hdr.dv.setUint32(88, 0, true); hdr.dv.setUint32(92, 0, true); hdr.dv.setUint32(96, 0, true); // pixel format, OpenGL
  hdr.dv.setInt32(100, 254000, true); hdr.dv.setInt32(104, 254000, true); // szlMicrometers
  const out = new Uint8Array(total);
  out.set(hdr.u8, 0);
  out.set(bodyBytes, HS);
  return out;
}
