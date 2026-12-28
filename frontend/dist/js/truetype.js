// A TrueType font read piece by piece (a Chinese font is tens of megabytes
// large, a drawing needs a few letters of it) and the subset a PDF embeds.
// `read(offset, length)` returns bytes, possibly as a promise.

const text = (b) => String.fromCharCode(...b), PAD = (n) => (n + 3) & ~3;
const KEEP = ['cvt ', 'fpgm', 'prep'];
// parts of a composite letter: flags that say how much data follows
const WORDS = 1, SCALE = 8, MORE = 32, XY_SCALE = 64, TWO_BY_TWO = 128;

export class TrueType {
  // family: picks the face of a collection (SimSun and NSimSun share a file)
  static async open(read, family = '') {
    const f = new TrueType();
    f.read = read;
    const head = await read(0, 12), v = view(head);
    let starts = [0];
    if (text(head.subarray(0, 4)) === 'ttcf') {
      const n = Math.min(v.getUint32(8), 64), list = view(await read(12, 4 * n));
      starts = Array.from({ length: n }, (_, i) => list.getUint32(4 * i));
    }
    let first = null, about = null;
    for (const at of starts) {
      const tables = await directory(read, at);
      if (!tables) continue;
      if (first && starts.length === 1) break;
      const n = await names(read, tables), wanted = n.families.has(family.toLowerCase());
      if (!first || wanted) { first = tables; about = n; }
      if (wanted) break;
    }
    if (!first?.glyf || !first.loca) return null; // PostScript outlines are drawn another way
    f.tables = first;
    f.postScript = about.postScript;
    await f.load();
    return f;
  }

  table(name) { const t = this.tables[name]; return t ? this.read(t.at, t.length) : Promise.resolve(new Uint8Array(0)); }

  async load() {
    const [head, hhea, maxp, os2, post, hmtx, loca, cmap] = await Promise.all(['head', 'hhea', 'maxp', 'OS/2', 'post', 'hmtx', 'loca', 'cmap'].map((t) => this.table(t)));
    const H = view(head), E = view(hhea), O = view(os2);
    Object.assign(this, { head, hhea, maxp });
    this.unitsPerEm = H.getUint16(18);
    this.box = [36, 38, 40, 42].map((o) => H.getInt16(o));
    this.ascent = E.getInt16(4); this.descent = E.getInt16(6);
    this.count = view(maxp).getUint16(4);
    this.embeddable = os2.length < 10 || (O.getUint16(8) & 0x20f) !== 2; // neither "restricted licence" nor "bitmaps only"
    if (os2.length >= 10 && (O.getUint16(8) & 0x300)) this.embeddable = false; // or no subsets
    this.weight = os2.length >= 6 ? O.getUint16(4) : 400;
    this.capHeight = os2.length >= 90 && O.getUint16(0) >= 2 ? O.getInt16(88) : Math.round(this.unitsPerEm * 0.72);
    this.slant = post.length >= 8 ? view(post).getInt32(4) / 65536 : 0;
    const metrics = E.getUint16(34), M = view(hmtx);
    this.metric = (g) => { const i = Math.min(g, metrics - 1); return [M.getUint16(4 * i), g < metrics ? M.getInt16(4 * i + 2) : M.getInt16(4 * metrics + 2 * (g - metrics))]; };
    const long = H.getInt16(50) === 1, L = view(loca);
    this.place = (g) => (long ? [L.getUint32(4 * g), L.getUint32(4 * g + 4)] : [L.getUint16(2 * g) * 2, L.getUint16(2 * g + 2) * 2]);
    this.lookup = characters(cmap);
  }

  // glyph number of a character, 0 without one
  glyph(code) { const g = this.lookup(code); return g < this.count ? g : 0; }
  advance(g) { return this.metric(g)[0] / this.unitsPerEm; }

  // raw outlines of glyphs, read in as few pieces as possible
  async outlines(list) {
    const base = this.tables.glyf.at, spans = [...new Set(list)].map((g) => [...this.place(g), g]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]), out = new Map();
    for (let i = 0; i < spans.length;) {
      let j = i, end = spans[i][1];
      while (j + 1 < spans.length && spans[j + 1][0] - end < 4096 && spans[j + 1][1] - spans[i][0] < 1 << 20) end = Math.max(end, spans[++j][1]);
      const data = await this.read(base + spans[i][0], end - spans[i][0]);
      for (; i <= j; i++) { const at = spans[i][0] - (end - data.length); out.set(spans[i][2], data.subarray(at, at + spans[i][1] - spans[i][0])); }
    }
    return out;
  }

  // Font file with these glyphs, numbered 1, 2, … in the given order (0 stays
  // the box for a missing character). Parts of composite letters follow.
  async subset(list) {
    const order = [0, ...list], at = new Map(order.map((g, i) => [g, i])), glyphs = new Map();
    for (let todo = order; todo.length;) {
      const got = await this.outlines(todo), next = [];
      for (const g of todo) {
        const data = Uint8Array.from(got.get(g) || []);
        glyphs.set(g, data);
        for (const { index } of parts(data)) if (!at.has(index)) { at.set(index, order.length); order.push(index); next.push(index); }
      }
      todo = next;
    }
    const n = order.length, body = [], loca = new DataView(new ArrayBuffer(4 * n + 4)), hmtx = new DataView(new ArrayBuffer(4 * n));
    let length = 0;
    order.forEach((g, i) => {
      const data = glyphs.get(g), v = view(data), [w, left] = this.metric(g);
      for (const { index, offset } of parts(data)) v.setUint16(offset, at.get(index));
      loca.setUint32(4 * i, length);
      body.push(data, new Uint8Array(PAD(data.length) - data.length));
      length += PAD(data.length);
      hmtx.setUint16(4 * i, w); hmtx.setInt16(4 * i + 2, left);
    });
    loca.setUint32(4 * n, length);
    const copy = (b, set) => { const c = Uint8Array.from(b); set(view(c)); return c; };
    const tables = {
      head: copy(this.head, (v) => { v.setUint32(8, 0); v.setInt16(50, 1); }), hhea: copy(this.hhea, (v) => v.setUint16(34, n)), maxp: copy(this.maxp, (v) => v.setUint16(4, n)),
      hmtx: new Uint8Array(hmtx.buffer), loca: new Uint8Array(loca.buffer), glyf: join(body),
    };
    for (const t of KEEP) if (this.tables[t]) tables[t] = await this.table(t);
    return sfnt(tables);
  }
}

const view = (b) => new DataView(b.buffer, b.byteOffset, b.length);
function join(list) {
  const out = new Uint8Array(list.reduce((s, b) => s + b.length, 0));
  let at = 0;
  for (const b of list) { out.set(b, at); at += b.length; }
  return out;
}

async function directory(read, at) {
  const top = await read(at, 12), kind = view(top).getUint32(0);
  if (kind !== 0x00010000 && kind !== 0x74727565 && kind !== 0x4f54544f) return null; // 1.0, 'true', 'OTTO'
  const n = view(top).getUint16(4), list = await read(at + 12, 16 * n), v = view(list), out = {};
  for (let i = 0; i < n; i++) out[text(list.subarray(16 * i, 16 * i + 4))] = { at: v.getUint32(16 * i + 8), length: v.getUint32(16 * i + 12) };
  return out;
}

// family names of a face in every language it lists, in lower case, and the
// one name PostScript and PDF know it by
async function names(read, tables) {
  const families = new Set(), out = { families, postScript: '' };
  if (!tables.name) return out;
  const b = await read(tables.name.at, tables.name.length), v = view(b), n = v.getUint16(2), strings = v.getUint16(4);
  for (let i = 0; i < n && 18 + 12 * i <= b.length; i++) {
    const o = 6 + 12 * i, platform = v.getUint16(o), id = v.getUint16(o + 6), length = v.getUint16(o + 8), at = strings + v.getUint16(o + 10);
    if (platform !== 3 || ![1, 4, 6, 16].includes(id)) continue;
    const s = new TextDecoder('utf-16be').decode(b.subarray(at, at + length));
    if (id === 6) out.postScript = s.replace(/[^\x21-\x7e]|[()<>[\]{}/%#]/g, '').slice(0, 60); else families.add(s.toLowerCase());
  }
  return out;
}

// Character map: the one with all planes, else the basic one, else that of a
// symbol font, whose signs sit at U+F000 and above.
function characters(b) {
  const v = view(b), n = b.length >= 4 ? v.getUint16(2) : 0, found = new Map();
  for (let i = 0; i < n; i++) {
    const at = v.getUint32(8 + 8 * i);
    found.set(v.getUint16(4 + 8 * i) + '/' + v.getUint16(6 + 8 * i), { at, format: v.getUint16(at) });
  }
  const pick = ['3/10', '0/6', '0/4', '3/1', '0/3', '0/2', '0/1', '0/0', '3/0'].map((k) => [k, found.get(k)]).find(([, t]) => t && (t.format === 4 || t.format === 12));
  if (!pick) return () => 0;
  const [key, { at, format }] = pick;
  let look;
  if (format === 12) {
    const groups = v.getUint32(at + 12);
    look = (c) => {
      for (let lo = 0, hi = groups - 1; lo <= hi;) {
        const m = (lo + hi) >> 1, o = at + 16 + 12 * m;
        if (c < v.getUint32(o)) hi = m - 1; else if (c > v.getUint32(o + 4)) lo = m + 1; else return v.getUint32(o + 8) + c - v.getUint32(o);
      }
      return 0;
    };
  } else {
    const k = v.getUint16(at + 6), ends = at + 14, begins = ends + k + 2;
    look = (c) => {
      if (c > 0xffff) return 0;
      for (let lo = 0, hi = k / 2 - 1; lo <= hi;) {
        const m = (lo + hi) >> 1, o = 2 * m;
        if (c > v.getUint16(ends + o)) lo = m + 1;
        else if (c < v.getUint16(begins + o)) hi = m - 1;
        else {
          const delta = v.getUint16(begins + k + o), range = v.getUint16(begins + 2 * k + o);
          if (!range) return (c + delta) & 0xffff;
          const p = begins + 2 * k + o + range + 2 * (c - v.getUint16(begins + o)), g = p + 1 < b.length ? v.getUint16(p) : 0;
          return g ? (g + delta) & 0xffff : 0;
        }
      }
      return 0;
    };
  }
  return key === '3/0' ? (c) => look(c) || (c < 256 ? look(0xf000 + c) : 0) : look;
}

// the letters a composite one is put together from
function parts(data) {
  const out = [];
  if (data.length < 12 || view(data).getInt16(0) >= 0) return out;
  const v = view(data);
  for (let o = 10, flags = MORE; flags & MORE && o + 4 <= data.length;) {
    flags = v.getUint16(o);
    out.push({ index: v.getUint16(o + 2), offset: o + 2 });
    o += 4 + (flags & WORDS ? 4 : 2) + (flags & SCALE ? 2 : flags & XY_SCALE ? 4 : flags & TWO_BY_TWO ? 8 : 0);
  }
  return out;
}

function checksum(b) {
  const v = view(b);
  let s = 0;
  for (let i = 0; i + 4 <= b.length; i += 4) s = (s + v.getUint32(i)) >>> 0;
  for (let i = b.length & ~3, k = 24; i < b.length; i++, k -= 8) s = (s + b[i] * 2 ** k) >>> 0;
  return s;
}
function sfnt(tables) {
  const list = Object.entries(tables).sort(([a], [b]) => (a < b ? -1 : 1)), n = list.length, top = new DataView(new ArrayBuffer(12 + 16 * n)), log = Math.floor(Math.log2(n));
  top.setUint32(0, 0x00010000); top.setUint16(4, n); top.setUint16(6, 16 << log); top.setUint16(8, log); top.setUint16(10, 16 * n - (16 << log));
  let at = 12 + 16 * n;
  const body = [];
  list.forEach(([tag, data], i) => {
    const o = 12 + 16 * i;
    [...tag].forEach((c, k) => top.setUint8(o + k, c.charCodeAt(0)));
    top.setUint32(o + 4, checksum(data)); top.setUint32(o + 8, at); top.setUint32(o + 12, data.length);
    body.push(data, new Uint8Array(PAD(data.length) - data.length));
    at += PAD(data.length);
  });
  const out = join([new Uint8Array(top.buffer), ...body]), head = 12 + 16 * list.findIndex(([t]) => t === 'head');
  view(out).setUint32(top.getUint32(head + 8) + 8, (0xb1b0afba - checksum(out)) >>> 0);
  return out;
}
