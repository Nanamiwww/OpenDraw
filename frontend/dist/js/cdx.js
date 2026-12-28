// ChemDraw's binary file (CDX, also what ChemDraw puts on the clipboard) to its
// XML twin (CDXML) and back. Both hold the same objects and properties, so the
// CDXML reader and writer do the chemistry and this file only changes the form.
// Numbers are little-endian (big-endian files of old Macs are read as well),
// lengths are in 1/65536 pt.
import { tr } from './locale-core.js';
import { escapeXml } from './util.js';
import { OBJECTS, PROPS, FLAGS, ENUMS, CHARSETS } from './cdx-tables.js';
import { cdxmlRoot, cdxmlNumber, checkedCharge, MAX_CDXML_CHARS, MAX_CDXML_MARKS, textDefaults, textStyleValue } from './cdxml-root.js';

const MAGIC = 'VjCD0100', HEAD = 22, END = 0, OBJECT = 0x8000, DOCUMENT = 0x8000, TEXT = 0x8006, OBJECT_TAG = 0x8011;
const P = Object.fromEntries(PROPS.map(([tag, name]) => [name, tag]));
const objectName = new Map(OBJECTS), objectTag = new Map(OBJECTS.map(([tag, name]) => [name, tag]));
const byTag = new Map(PROPS.map(([tag, name, form]) => [tag, { name, form: form.split(' ') }])), byName = new Map(PROPS.map(([tag, name, form]) => [name, { tag, form: form.split(' ') }]));
const charsetName = new Map(CHARSETS), charsetCode = new Map(CHARSETS.map(([code, name]) => [name.toLowerCase(), code]));
// objects other objects refer to
const NUMBERED = new Set(['n', 'b', 'fragment', 'group', 'graphic', 'arrow', 'curve', 'step']);
const MAX_DEPTH = 48, MAX_OBJECTS = 200000;
// The older Graphic/ArrowType carries a separate failure bit, even
// alongside FullHead (0x42). It is absent from the modern enum table.
// https://iupac.github.io/IUPAC-FAIRSpec/cdx_sdk/properties/Arrow_Type.htm
const LEGACY_NO_GO = 0x40;

export const isCdx = (bytes) => bytes?.length > HEAD + 6 && [...MAGIC].every((c, i) => bytes[i] === c.charCodeAt(0));
const damaged = () => new Error(tr('CDX 文件不完整或已损坏。请在 ChemDraw 中另存为 CDXML 后重试。'));
const tooLarge = () => { throw new Error(tr('CDX 文件过大或层级过多，请分图导入。')); };

// ---------------------------------------------------------------- text encodings
const ENCODING = { 866: 'ibm866', 874: 'windows-874', 932: 'shift_jis', 936: 'gb18030', 949: 'euc-kr', 950: 'big5', 1200: 'utf-16le', 10000: 'macintosh', 10001: 'shift_jis', 10002: 'big5', 10003: 'euc-kr', 10007: 'x-mac-cyrillic', 10025: 'gb18030', 65001: 'utf-8' };
const encodingOf = (code) => ENCODING[code] || (code >= 1250 && code <= 1258 ? 'windows-' + code : 'windows-1252');
const decoders = new Map();
function decode(bytes, code) {
  const label = encodingOf(code);
  if (!decoders.has(label)) decoders.set(label, new TextDecoder(label));
  return decoders.get(label).decode(bytes);
}
// The other way round, for programs that know nothing newer: what the code
// page lacks becomes a question mark there. (UTF-8 is written beside it.)
const encoders = new Map();
function encode(text, code) {
  if (code === 65001) return new TextEncoder().encode(text);
  if (!encoders.has(code)) {
    const map = new Map(), wide = code === 936, d = new TextDecoder(wide ? 'gbk' : 'windows-1252');
    for (let b = 0; b < (wide ? 128 : 256); b++) map.set(d.decode(Uint8Array.of(b)), [b]);
    if (wide) for (let hi = 0x81; hi < 0xff; hi++) for (let lo = 0x40; lo < 0xff; lo++) { const c = d.decode(Uint8Array.of(hi, lo)); if ([...c].length === 1 && c !== '\ufffd' && !map.has(c)) map.set(c, [hi, lo]); }
    encoders.set(code, map);
  }
  const map = encoders.get(code);
  return Uint8Array.from([...text].flatMap((c) => map.get(c) || [63]));
}

// ---------------------------------------------------------------- reading
export function cdxToCdxml(bytes, { maxChars = MAX_CDXML_CHARS, maxMarks = MAX_CDXML_MARKS } = {}) {
  if (!(bytes instanceof Uint8Array) || !isCdx(bytes)) throw damaged();
  // Charge each markup fragment once, never the joined child string. An
  // importer may set a smaller budget, never a larger one than the XML reader.
  if (!Number.isSafeInteger(maxChars) || !Number.isSafeInteger(maxMarks)) tooLarge();
  let chars = Math.min(maxChars, MAX_CDXML_CHARS), marks = Math.min(maxMarks, MAX_CDXML_MARKS);
  const reserve = (n, tags = 0) => {
    if (n > chars || tags > marks) tooLarge();
    chars -= n; marks -= tags;
  };
  const piece = (s, tags = 0) => { reserve(s.length, tags); return s; };
  const escaped = (s) => {
    // Count XML entities before allocating the escaped string. Invalid XML
    // code units are replaced one-for-one by escapeXml.
    let length = s.length;
    if (length > chars) tooLarge();
    for (let i = 0; i < s.length; i++) {
      const k = s.charCodeAt(i);
      length += k === 38 ? 4 : k === 34 ? 5 : k === 39 ? 4 : k === 60 || k === 62 ? 3 : 0;
      if (length > chars) tooLarge();
    }
    reserve(length);
    return escapeXml(s);
  };
  const declaration = piece('<?xml version="1.0" encoding="UTF-8"?>');
  // The declaration is stripped before the reader counts '<' marks.
  const big = bytes[8] === 1 && bytes[9] === 2, view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const u16 = (at) => view.getUint16(at, !big), u32 = (at) => view.getUint32(at, !big), i32 = (at) => view.getInt32(at, !big);
  const uint = (at, n) => (n === 1 ? view.getUint8(at) : n === 2 ? u16(at) : n === 4 ? u32(at) : 0);
  const int = (at, n) => (n === 1 ? view.getInt8(at) : n === 2 ? view.getInt16(at, !big) : n === 4 ? i32(at) : 0);
  // Rounding the largest valid signed coordinate to four decimals would
  // turn it into +32768, which cannot be written back as a CDX coordinate.
  const num = (x) => String(x > 32767.99995 ? x : +x.toFixed(4)), pt = (at) => num(i32(at) / 65536);
  const fonts = new Map(), used = new Set(), endpoints = new Set();
  // The ten-digit placeholder is not a valid object ID. Resolve it only
  // after seeing the entire file, including any later high unsigned IDs.
  // Escaped user text cannot create this literal XML attribute.
  const pendingId = ' id="0000000000"';
  let objects = 0, needsIds = false;

  // a formatted string: the ranges and the bytes they count
  const string = (at, n, styled = false) => {
    const count = n >= 2 ? u16(at) : 0, head = 2 + count * 10;
    if (n < 2 || head > n) {
      if (styled && n) throw damaged();
      return { runs: [], at, end: at + n }; // raw names in old files
    }
    if (styled) {
      let previous = 0;
      for (let o = at + 2; o < at + head; o += 10) {
        const start = u16(o);
        if (start < previous || start > n - head) throw damaged();
        previous = start;
      }
    }
    const runs = Array.from({ length: count }, (_, i) => { const o = at + 2 + i * 10; return { start: u16(o), font: u16(o + 2), face: u16(o + 4), size: u16(o + 6) / 20, color: u16(o + 8) }; });
    return { runs, at: at + head, end: at + n };
  };
  const plain = (at, n) => {
    const s = string(at, n);
    if (s.end - s.at > MAX_CDXML_CHARS * 4) tooLarge();
    return decode(bytes.subarray(s.at, s.end), utf8(s) ? 65001 : fonts.get(s.runs[0]?.font)?.charset || 1252);
  };
  // (names written by current versions are UTF-8)
  const utf8 = (s) => { try { return /[^\x00-\x7f]/.test(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(s.at, s.end))); } catch { return false; } };

  // Large numeric arrays are written in small blocks. Bound the pending
  // attribute before making a string or array proportional to its count.
  function sequence(count, get, prefix = '') {
    if (2 * count - 1 + prefix.length > chars) tooLarge();
    let length = prefix.length;
    const blocks = [], parts = [];
    for (let i = 0; i < count; i++) {
      const part = String(get(i));
      length += part.length + (i ? 1 : 0);
      if (length > chars) tooLarge();
      parts.push(part);
      if (parts.length === 1024 || i === count - 1) { blocks.push(parts.join(' ')); parts.length = 0; }
    }
    return prefix + blocks.join(' ');
  }

  function value(form, at, n, props, id) {
    const [type, name] = form;
    if (name && Object.hasOwn(ENUMS, name)) {
      const signed = type[0] === 'i' || name === 'TextJustification', x = signed ? int(at, n) : uint(at, n), list = ENUMS[name];
      if (name === 'ArrowType' && x > 0 && (x & LEGACY_NO_GO)) {
        const head = list.find(([k]) => k && k === (x & ~LEGACY_NO_GO));
        return head ? head[1] + ' NoGo' : 'NoGo';
      }
      if (!FLAGS.has(name)) return list.find(([k]) => k === x || (n && k === uint(at, n)))?.[1] ?? null;
      if (name === 'BondOrder' && uint(at, n) === 0xffff) return 'any';
      return x ? list.filter(([k]) => k && (x & k)).map(([, s]) => s).join(' ') || null : list.find(([k]) => k === 0)?.[1] ?? null;
    }
    switch (type) {
      case 'i1': case 'i2': case 'i4': return String(int(at, n));
      case 'u1': case 'u2': case 'u4': return String(uint(at, n));
      case 'f8': return n === 8 ? String(+view.getFloat64(at, !big).toPrecision(12)) : n === 4 ? String(+view.getFloat32(at, !big).toPrecision(6)) : String(int(at, n));
      case 'c': return num(int(at, n) / 65536);
      case 'p2': return n === 8 ? pt(at + 4) + ' ' + pt(at) : null;
      case 'p3': return n === 12 ? [0, 4, 8].map((o) => pt(at + o)).join(' ') : null;
      case 'pixels': return n === 8 ? num(i32(at + 4) / 65536) + ' ' + num(i32(at) / 65536) : null;
      case 'rect': return n === 16 ? [4, 0, 12, 8].map((o) => pt(at + o)).join(' ') : null;
      case 'angle': return num(n === 2 ? int(at, n) / 10 : int(at, n) / 65536);
      case 'tenth': return num(int(at, n) / 10);
      case 'alpha': return num(uint(at, n) / 65535);
      case 'charge': {
        // Fixed-point values must be integral before any display rounding.
        if (n !== 1 && n !== 2 && n !== 4) throw damaged();
        return String(checkedCharge(n === 4 ? i32(at) / 0x1000000 : int(at, n), id));
      }
      case 'height': { const x = uint(at, n); return x === 0 ? 'variable' : x === 1 ? 'auto' : num(n === 2 ? x / 20 : x / 65536); }
      case 'width': return num(n === 2 ? uint(at, n) : uint(at, n) / 65536);
      case 'bool': return n && uint(at, n) ? 'yes' : 'no';
      case 'yes': return !n || uint(at, Math.min(n, 4)) ? 'yes' : 'no';
      case 'has': return 'yes';
      case 'space': return uint(at, n) ? 'poster' : 'pages';
      case 'ids': return sequence(Math.floor(n / 4), (i) => u32(at + 4 * i));
      case 'counted': { const skip = n % 4 === 2 ? 2 : 0; return sequence(Math.floor((n - skip) / 4), (i) => u32(at + skip + 4 * i)); }
      case 'list': return sequence(Math.max(0, Math.floor(n / 2) - 1), (i) => u16(at + 2 + 2 * i));
      case 'elements': { if (n < 2) return null; const k = int(at, 2); return sequence(Math.min(Math.abs(k), Math.floor(n / 2) - 1), (i) => u16(at + 2 + 2 * i), k < 0 ? 'NOT ' : ''); }
      case 'generics': {
        if (n < 2) return null;
        const k = int(at, 2), out = [];
        let length = k < 0 ? 4 : 0;
        for (let o = at + 2; out.length < Math.abs(k) && o + 4 <= at + n;) {
          const len = u16(o); if (o + 2 + len > at + n) break;
          const part = plain(o + 2, len);
          length += part.length + (out.length ? 1 : 0); if (length > chars) tooLarge();
          out.push(part); o += 2 + len;
        }
        return (k < 0 ? 'NOT ' : '') + out.join(' ');
      }
      case 'curve': { const k = n >= 2 ? u16(at) : 0; return 2 + 8 * k === n ? sequence(k, (i) => pt(at + 6 + 8 * i) + ' ' + pt(at + 2 + 8 * i)) : null; }
      case 'curve3': { const k = n >= 2 ? u16(at) : 0; return 2 + 12 * k === n ? sequence(3 * k, (i) => pt(at + 2 + 4 * i)) : null; }
      case 'str': case 'loose': case 'plain': return plain(at, n);
      case 'tag': { const kind = props.get(P.TagType); return kind === 'Double' ? value(['f8'], at, n) : kind === 'Long' ? String(int(at, n)) : plain(at, n); }
      default: return null; // pictures, printer settings, dates
    }
  }

  // <s> children of a text object
  function spans(at, n, modern, inherited, defaultFont) {
    const s = string(at, n, true), len = s.end - s.at, runs = s.runs;
    if (runs[0]?.start !== 0) runs.unshift({ start: 0 });
    const out = [];
    for (let i = 0; i < runs.length; i++) {
      const r = runs[i], end = runs[i + 1]?.start ?? len;
      if (end === r.start) continue; // the last style at this offset wins
      if (end - r.start > MAX_CDXML_CHARS * 4) tooLarge();
      const part = bytes.subarray(s.at + r.start, s.at + end);
      const font = r.font == null || r.font === 65535 ? defaultFont : r.font;
      const text = decode(part, modern ? 65001 : fonts.get(font)?.charset || 1252).replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f]/g, '');
      if (!text) continue;
      let style = '';
      if (r.size != null) {
        // Plain and black override a coloured/bold containing style.
        // 0xffff is the inherited field, including a size in twentieths.
        if (r.font !== 65535) style += ` font="${r.font}"`;
        if (r.size !== 65535 / 20) style += ` size="${num(r.size)}"`;
        if (r.color !== 65535 && (inherited || r.color !== 3)) style += ` color="${r.color}"`;
        if (r.face !== 65535 && (inherited || r.face)) style += ` face="${r.face}"`;
      }
      out.push(piece(`<s${style}>`, 1), escaped(text), piece('</s>', 1));
    }
    return out.join('');
  }
  function fontTable(at, n) {
    const count = n >= 4 ? u16(at + 2) : 0;
    let o = at + 4, out = '';
    for (let i = 0; i < count && o + 6 <= at + n; i++) {
      const id = u16(o), charset = u16(o + 2), len = u16(o + 4);
      if (o + 6 + len > at + n) throw damaged();
      const raw = bytes.subarray(o + 6, o + 6 + len), name = decode(raw, utf8({ at: o + 6, end: o + 6 + len }) ? 65001 : charset || 1252);
      o += 6 + len;
      if (fonts.has(id) || !id) continue;
      fonts.set(id, { charset, name });
      out += piece(`<font id="${id}" charset="${escapeXml(charsetName.get(charset) || 'Unknown')}" name="`, 1) + escaped(name) + piece('"/>');
    }
    return piece('<fonttable>', 1) + out + piece('</fonttable>', 1);
  }
  function colorTable(at, n) {
    const count = n >= 2 ? Math.min(u16(at), Math.floor((n - 2) / 6)) : 0, c = (o) => num(u16(o) / 65535);
    let out = piece('<colortable>', 1);
    for (let i = 0; i < count; i++) {
      const o = at + 2 + 6 * i;
      out += piece(`<color r="${c(o)}" g="${c(o + 2)}" b="${c(o + 4)}"/>`, 1);
    }
    return out + piece('</colortable>', 1);
  }

  let at = HEAD;
  function object(tag, id, depth, inherited = false, captionFont, labelFont, label = false) {
    if (depth > MAX_DEPTH || ++objects > MAX_OBJECTS) tooLarge();
    const name = objectName.get(tag), props = new Map(), raw = new Map(), inner = [], represents = [];
    if (name) reserve(2 * name.length + 5, 2); // <name> and </name>
    let text = null, tables = '';
    for (;;) {
      if (at + 2 > bytes.length) { if (depth) throw damaged(); break; }
      const t = u16(at);
      at += 2;
      if (t === END) break;
      if (t >= OBJECT) {
        if (at + 4 > bytes.length) throw damaged();
        const child = u32(at);
        at += 4;
        inner.push(object(t, child, depth + 1, inherited, captionFont, labelFont, name === 'n'));
        continue;
      }
      if (at + 2 > bytes.length) throw damaged();
      let n = u16(at);
      at += 2;
      if (n === 0xffff) { if (at + 4 > bytes.length) throw damaged(); n = u32(at); at += 4; }
      if (at + n > bytes.length) throw damaged();
      const start = at;
      at += n;
      if (t === P.CaptionStyle || t === P.CaptionFace || t === P.CaptionColor ||
          t === P.LabelStyle || t === P.LabelFace || t === P.LabelColor || t === P.color) inherited = true;
      // Legacy Text is stored in the effective font's code page. This
      // includes unstyled strings and the prefix before the first run.
      if (!raw.has(t) && ((t === P.CaptionFont || t === P.LabelFont) && n === 2 ||
          (t === P.CaptionStyle || t === P.LabelStyle) && n === 8)) {
        const f = u16(start);
        if (f !== 65535) {
          if (t === P.CaptionFont || t === P.CaptionStyle && !raw.has(P.CaptionFont)) captionFont = f;
          if (t === P.LabelFont || t === P.LabelStyle && !raw.has(P.LabelFont)) labelFont = f;
        }
      }
      if (t === P.FontTable) tables = tables + fontTable(start, n);
      else if (t === P.ColorTable) tables = colorTable(start, n) + tables;
      else if (tag === TEXT && (t === P.Text || t === P.UTF8Text)) { if (!text || t === P.UTF8Text) text = { start, n, modern: t === P.UTF8Text }; }
      else if (byTag.get(t)?.form[0] === 'rep') {
        for (let o = start; o + 6 <= start + n; o += 6) {
          const what = byTag.get(u16(o + 4));
          if (what) represents.push(piece(`<represent attribute="${what.name}" object="${u32(o)}"/>`, 1));
        }
      } else if ((t === P.ConnectionOrder || t === P.BondOrdering) && (n % 4 !== 0 || raw.has(t))) throw damaged();
      else if (t === P.Charge && raw.has(t)) throw damaged();
      else if (byTag.has(t) && !raw.has(t)) raw.set(t, [t, start, n]);
    }
    if (!name) return '';
    let attrs = '';
    // (the type of a tag decides how its value reads, so types come first)
    for (const [t, start, n] of [...raw.values()].sort((a, b) => a[0] - b[0])) {
      const p = byTag.get(t);
      if (!p || props.has(t)) continue;
      if (p.form[0] === 'font') {
        if (n !== 8) continue;
        const [font, face, size, color] = [0, 2, 4, 6].map((o) => u16(start + o)), k = p.form[1];
        props.set(t, '');
        // Some producers include both the packed CDX font and individual
        // fields. Emit each XML attribute only once, taking explicit fields.
        for (const [key, v] of [['Font',font],['Size',size],['Face',face],['Color',color]]) {
          if (v === 65535 || (key === 'Size' && v === 0) || raw.has(P[k + key])) continue;
          attrs += piece(` ${k}${key}="${key === 'Size' ? num(v / 20) : v}"`);
        }
        continue;
      }
      const x = value(p.form, start, n, props, id);
      if (x == null) continue;
      if (p.name === 'B' || p.name === 'E') endpoints.add(Number(x));
      props.set(t, x);
      if (tag === TEXT && t === P.LineHeight && x === 'variable') continue;
      attrs += piece(` ${p.name}="`) + escaped(x.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')) + piece('"');
    }
    if (NUMBERED.has(name) && (!id || used.has(id))) {
      needsIds = true;
      attrs = piece(pendingId) + attrs;
    } else if (tag !== DOCUMENT && id) {
      if (NUMBERED.has(name)) used.add(id);
      attrs = piece(` id="${id}"`) + attrs;
    }
    return `<${name}${attrs}>${tables}${text ? spans(text.start, text.n, text.modern, inherited, label ? labelFont : captionFont) : ''}${inner.join('')}${represents.join('')}</${name}>`;
  }
  // (files of the first versions leave the document object itself out)
  const first = u16(at);
  if (first === DOCUMENT || first === END) at += 6;
  const xml = object(DOCUMENT, 0, 0);
  if (!needsIds) return declaration + xml;
  let free = 0xffffffff;
  return declaration + xml.replaceAll(pendingId, () => {
    while (used.has(free) || endpoints.has(free)) free--;
    return ` id="${free--}"`;
  });
}

// ---------------------------------------------------------------- writing
class Sink {
  constructor() { this.bytes = new Uint8Array(64); this.view = new DataView(this.bytes.buffer); this.n = 0; }
  room(k) {
    if (this.n + k <= this.bytes.length) return;
    const next = new Uint8Array(Math.max(this.bytes.length * 2, this.n + k));
    next.set(this.bytes.subarray(0, this.n));
    this.bytes = next; this.view = new DataView(next.buffer);
  }
  u1(x) { this.room(1); this.view.setUint8(this.n, x & 0xff); this.n++; return this; }
  u2(x) { this.room(2); this.view.setUint16(this.n, x & 0xffff, true); this.n += 2; return this; }
  u4(x) { this.room(4); this.view.setUint32(this.n, x >>> 0, true); this.n += 4; return this; }
  f8(x) { this.room(8); this.view.setFloat64(this.n, x, true); this.n += 8; return this; }
  put(b) { this.room(b.length); this.bytes.set(b, this.n); this.n += b.length; return this; }
  done() { return this.bytes.slice(0, this.n); }
}

export function cdxmlToCdx(xml) {
  const root = cdxmlRoot(xml);
  const out = new Sink(), fonts = new Map(), kids = (n, k) => Array.from(n.children).filter((c) => c.localName === k);
  for (const t of kids(root, 'fonttable')) for (const f of kids(t, 'font')) {
    const code = charsetCode.get((f.getAttribute('charset') || '').toLowerCase()) ?? 1252;
    // programs that read the old text want a code page, not UTF-8
    fonts.set(Number(f.getAttribute('id')), { charset: code === 65001 || code === 1200 || !code ? 1252 : code, name: f.getAttribute('name') || 'Arial' });
  }
  const fix = (s) => {
    const n = Math.round(Number(s) * 65536);
    // Sink.u4 writes the low four bytes for both signed and unsigned
    // properties. A wrapped point could put one atom across the page
    // from its own neighbours or invert a projected stereo centre.
    if (!Number.isSafeInteger(n) || n < -0x80000000 || n > 0x7fffffff)
      throw Error(tr('图稿坐标超出 CDX 可表示的范围。请改用 CDXML，或缩小图稿后再导出。'));
    return n;
  };
  const list = (s) => s.trim().split(/\s+/).filter(Boolean), codeOf = (id) => ([936, 1252].includes(fonts.get(id)?.charset) ? fonts.get(id).charset : 1252);

  const prop = (tag, body) => {
    out.u2(tag);
    if (body.length < 0xffff) out.u2(body.length); else out.u2(0xffff).u4(body.length);
    out.put(body);
  };
  const styled = (runs, pick) => {
    if (runs.length > 0xffff) tooLarge();
    const s = new Sink(), parts = runs.map((r) => pick(r));
    s.u2(runs[0]?.font == null ? 0 : runs.length);
    let start = 0;
    if (runs[0]?.font != null) runs.forEach((r, i) => {
      if (start > 0xffff) tooLarge();
      s.u2(start).u2(r.font).u2(r.face).u2(Math.round(r.size * 20)).u2(r.color);
      start += parts[i].length;
    });
    for (const b of parts) s.put(b);
    return s.done();
  };

  function encodeValue(node, name, form, text) {
    const s = new Sink(), [type, kind] = form;
    if (kind && Object.hasOwn(ENUMS, kind)) {
      const table = ENUMS[kind], look = (t) => table.find(([, v]) => v === t)?.[0];
      let x;
      if (kind === 'ArrowType' && list(text).includes('NoGo')) {
        const head = list(text).filter(t => t !== 'NoGo').join(' ');
        x = LEGACY_NO_GO | (look(head) || 0);
      }
      else if (kind === 'BondOrder' && text === 'any') x = 0xffff;
      else if (FLAGS.has(kind)) { const got = list(text).map(look); if (got.some((v) => v == null)) return null; x = got.reduce((a, b) => a | b, 0); } else x = look(text);
      if (x == null) return null;
      return (type[1] === '1' ? s.u1(x) : s.u2(x)).done();
    }
    const n = Number(text), need = (k) => { const a = list(text).map(Number); return a.length === k && a.every(Number.isFinite) ? a : null; };
    switch (type) {
      case 'i1': case 'u1': return Number.isFinite(n) ? s.u1(Math.round(n)).done() : null;
      case 'i2': case 'u2': return Number.isFinite(n) ? s.u2(Math.round(n)).done() : null;
      case 'i4': case 'u4': return Number.isFinite(n) ? s.u4(Math.round(n)).done() : null;
      case 'f8': return Number.isFinite(n) ? s.f8(n).done() : null;
      case 'c': return Number.isFinite(n) ? s.u4(fix(n)).done() : null;
      case 'p2': case 'pixels': { const a = need(2); return a && s.u4(fix(a[1])).u4(fix(a[0])).done(); }
      case 'p3': { const a = need(3); return a && s.u4(fix(a[0])).u4(fix(a[1])).u4(fix(a[2])).done(); }
      case 'rect': { const a = need(4); return a && s.u4(fix(a[1])).u4(fix(a[0])).u4(fix(a[3])).u4(fix(a[2])).done(); }
      case 'angle': return Number.isFinite(n) ? s.u4(fix(n)).done() : null;
      case 'tenth': return Number.isFinite(n) ? s.u2(Math.round(n * 10)).done() : null;
      case 'alpha': return Number.isFinite(n) ? s.u2(Math.round(n * 65535)).done() : null;
      case 'charge': return s.u1(checkedCharge(cdxmlNumber(text), node.getAttribute('id'))).done();
      case 'height': return text === 'variable' ? s.u2(0).done() : text === 'auto' ? s.u2(1).done() : Number.isFinite(n) ? s.u2(Math.round(n * 20)).done() : null;
      case 'width': return Number.isFinite(n) ? s.u2(Math.round(n)).done() : null;
      case 'bool': return s.u1(/^(yes|true|1)$/i.test(text) ? 1 : 0).done();
      case 'yes': return /^(yes|true|1)$/i.test(text) ? s.done() : s.u1(0).done();
      case 'has': return /^(yes|true|1)$/i.test(text) ? s.done() : null;
      case 'space': return s.u1(text === 'poster' ? 1 : 0).done();
      case 'ids': for (const k of list(text)) s.u4(Number(k)); return s.n ? s.done() : null;
      case 'counted': { const a = list(text); s.u2(a.length); for (const k of a) s.u4(Number(k)); return a.length ? s.done() : null; }
      case 'elements': { const a = list(text), no = a[0] === 'NOT'; if (no) a.shift(); s.u2(no ? -a.length : a.length); for (const k of a) s.u2(Number(k)); return a.length ? s.done() : null; }
      case 'generics': { const a = list(text), no = a[0] === 'NOT'; if (no) a.shift(); s.u2(no ? -a.length : a.length); for (const k of a) { const b = encode(k, 1252); s.u2(b.length + 2).u2(0).put(b); } return a.length ? s.done() : null; }
      case 'curve': { const a = list(text).map(Number); if (!a.length || a.length % 2 || !a.every(Number.isFinite)) return null; s.u2(a.length / 2); for (let i = 0; i < a.length; i += 2) s.u4(fix(a[i + 1])).u4(fix(a[i])); return s.done(); }
      case 'curve3': { const a = list(text).map(Number); if (!a.length || a.length % 3 || !a.every(Number.isFinite)) return null; s.u2(a.length / 3); for (const x of a) s.u4(fix(x)); return s.done(); }
      case 'plain': return new TextEncoder().encode(text);
      case 'loose': if (name === 'Name' && /^(objecttag|chemicalproperty)$/.test(node.localName)) return new TextEncoder().encode(text); // falls through
      case 'str': return s.u2(0).put(new TextEncoder().encode(text)).done();
      case 'tag': {
        const k = node.getAttribute('TagType');
        if (k === 'Double') return s.f8(n).done();
        if (k === 'Long') return s.u4(n).done();
        const raw = new TextEncoder().encode(text);
        return ['/OpenDraw/RecordV1','/OpenDraw/ConditionV1'].includes(node.getAttribute('Name'))
          ? raw : s.u2(0).put(raw).done();
      }
      default: return null;
    }
  }

  function write(node, depth) {
    const tag = objectTag.get(node.localName);
    if (tag == null || depth > MAX_DEPTH) return;
    out.u2(tag).u4(tag === DOCUMENT ? 0 : Number(node.getAttribute('id')) || 0);
    if (tag === DOCUMENT) {
      const colors = kids(node, 'colortable').flatMap((t) => kids(t, 'color')), f = new Sink().u2(0).u2(fonts.size), c = new Sink().u2(colors.length);
      for (const [id, { charset, name }] of fonts) { const b = encode(name, codeOf(id)); f.u2(id).u2(charset).u2(b.length).put(b); }
      for (const k of colors) for (const a of ['r', 'g', 'b']) c.u2(Math.round(Math.max(0, Math.min(1, Number(k.getAttribute(a)) || 0)) * 65535));
      prop(P.FontTable, f.done());
      prop(P.ColorTable, c.done());
    }
    for (const k of ['Label', 'Caption']) {
      if (!['Font','Size','Face','Color'].some(a => node.hasAttribute(k + a))) continue;
      const field = a => textStyleValue(node, k + a, null);
      const size = field('Size');
      prop(P[k + 'Style'], new Sink().u2(field('Font') ?? 65535).u2(field('Face') ?? 65535)
        .u2(size == null ? 65535 : Math.round(Number(size) * 20)).u2(field('Color') ?? 65535).done());
    }
    for (const { localName, value: text } of node.attributes) {
      if (localName === 'id' || /^(Label|Caption)(Font|Size|Face|Color)$/.test(localName)) continue;
      const p = byName.get(localName), body = p && encodeValue(node, localName, p.form, text);
      if (body) prop(p.tag, body);
    }
    const represent = kids(node, 'represent').map((r) => [Number(r.getAttribute('object')), byName.get(r.getAttribute('attribute'))?.tag]).filter(([id, t]) => id && t);
    if (represent.length) { const s = new Sink(); for (const [id, t] of represent) s.u4(id).u2(t); prop(P.RepresentsProperty, s.done()); }
    if (tag === TEXT) {
      // CDXML permits mixed explicit and implicit style fields. The
      // binary run table is all-or-nothing, independent of the first span.
      const base = textDefaults(node);
      const runs = kids(node, 's').map(x => {
        const value = (key, fallback) => Number(textStyleValue(x, key, base[key] ?? fallback));
        return { text: x.textContent.replace(/\r\n?|\n/g, '\r'), font: value('font', 65535),
          size: value('size', 65535 / 20), face: value('face', 0), color: value('color', 3) };
      }).filter(r => r.text);
      if (runs.length) { prop(P.Text, styled(runs, (r) => encode(r.text, codeOf(r.font)))); prop(P.UTF8Text, styled(runs, (r) => new TextEncoder().encode(r.text))); }
    }
    for (const c of node.children) write(c, depth + 1);
    out.u2(END);
  }
  out.put(Uint8Array.from(MAGIC, (c) => c.charCodeAt(0))).u4(0x01020304).u4(0).u4(0).u2(0);
  write(root, 0);
  out.u2(END);
  return out.done();
}
