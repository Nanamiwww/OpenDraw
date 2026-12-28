// TIFF of a picture: LZW compressed, with its print resolution. Drawings in
// black and grey are stored as greyscale, as journals ask for line art.

// LZW as TIFF writes it: codes of 9 to 12 bits, most significant bit first.
function lzw(data) {
  const out = new Uint8Array(Math.ceil(data.length * 1.6) + 16), heads = new Int32Array(1 << 17), keys = new Int32Array(1 << 17);
  let n = 0, hold = 0, held = 0, bits = 9, next = 258;
  const put = (code) => { hold = (hold << bits) | code; held += bits; while (held >= 8) { held -= 8; out[n++] = (hold >>> held) & 255; } hold &= (1 << held) - 1; };
  const clear = () => { put(256); heads.fill(-1); bits = 9; next = 258; };
  clear();
  if (data.length) {
    let w = data[0];
    for (let i = 1; i < data.length; i++) {
      const c = data[i], key = (w << 8) | c;
      let h = (Math.imul(key, 0x9e3779b1) >>> 15) & 0x1ffff;
      while (heads[h] !== -1 && keys[h] !== key) h = (h + 1) & 0x1ffff;
      if (heads[h] !== -1) { w = heads[h]; continue; }
      put(w);
      heads[h] = next; keys[h] = key;
      next++;
      w = c;
      // (TIFF widens its codes one entry earlier than GIF does)
      if (next === 4095) clear(); else if (next === 1 << bits) bits++;
    }
    put(w);
    next++;
    if (next === 1 << bits) bits++;
  }
  put(257);
  if (held) out[n++] = (hold << (8 - held)) & 255;
  return out.slice(0, n);
}

// rows(y, count) → RGBA bytes of these rows (opaque)
export function encodeTiff(width, height, dpi, rows) {
  const strip = Math.max(1, Math.min(height, Math.ceil(65536 / (3 * width)) * 8));
  let grey = true;
  for (let y = 0; y < height && grey; y += strip) {
    const p = rows(y, Math.min(strip, height - y));
    for (let i = 0; i < p.length; i += 4) if (p[i] !== p[i + 1] || p[i] !== p[i + 2]) { grey = false; break; }
  }
  const channels = grey ? 1 : 3, strips = [];
  for (let y = 0; y < height; y += strip) {
    const count = Math.min(strip, height - y), p = rows(y, count), row = width * channels, out = new Uint8Array(row * count);
    if (grey) for (let i = 0, k = 0; i < p.length; i += 4) out[k++] = p[i];
    else for (let i = 0, k = 0; i < p.length; i += 4) { out[k++] = p[i]; out[k++] = p[i + 1]; out[k++] = p[i + 2]; }
    // store differences to the pixel on the left: large even areas shrink
    for (let r = 0; r < count; r++) for (let x = row - 1, o = r * row; x >= channels; x--) out[o + x] -= out[o + x - channels];
    strips.push(lzw(out));
  }
  const SHORT = 3, LONG = 4, RATIONAL = 5, ASCII = 2, name = 'OpenDraw\0', tags = [
    [256, LONG, [width]], [257, LONG, [height]], [258, SHORT, Array(channels).fill(8)], [259, SHORT, [5]], [262, SHORT, [grey ? 1 : 2]],
    [273, LONG, strips.map(() => 0)], [274, SHORT, [1]], [277, SHORT, [channels]], [278, LONG, [strip]], [279, LONG, strips.map((s) => s.length)],
    [282, RATIONAL, [dpi]], [283, RATIONAL, [dpi]], [284, SHORT, [1]], [296, SHORT, [2]], [305, ASCII, [...name].map((c) => c.charCodeAt(0))], [317, SHORT, [2]],
  ];
  const size = { [ASCII]: 1, [SHORT]: 2, [LONG]: 4, [RATIONAL]: 8 }, even = (x) => x + (x & 1);
  let extra = 8 + 2 + 12 * tags.length + 4;
  for (const t of tags) { const b = size[t[1]] * t[2].length; t.at = b > 4 ? extra : 0; if (b > 4) extra += even(b); }
  let at = extra;
  const offsets = strips.map((s) => { const o = at; at += even(s.length); return o; });
  tags.find((t) => t[0] === 273)[2] = offsets;
  const out = new Uint8Array(at), v = new DataView(out.buffer);
  v.setUint16(0, 0x4949); v.setUint16(2, 42, true); v.setUint32(4, 8, true); v.setUint16(8, tags.length, true);
  tags.forEach((t, i) => {
    const [tag, type, list] = t, o = 10 + 12 * i;
    v.setUint16(o, tag, true); v.setUint16(o + 2, type, true); v.setUint32(o + 4, list.length, true);
    let p = t.at || o + 8;
    if (t.at) v.setUint32(o + 8, t.at, true);
    for (const x of list) {
      if (type === ASCII) v.setUint8(p, x); else if (type === SHORT) v.setUint16(p, x, true); else if (type === LONG) v.setUint32(p, x, true);
      else { v.setUint32(p, Math.round(x * 1000), true); v.setUint32(p + 4, 1000, true); }
      p += size[type];
    }
  });
  strips.forEach((s, i) => out.set(s, offsets[i]));
  return out;
}
