// PDF of a display list: vector lines, and text as text with its fonts embedded
// as subsets. Non-embeddable glyphs use bounded one-bit masks.
import { charAdvances } from './textmetrics.js';
import { exportTypefaces } from './typefaces.js';
import { safeColor } from './svgout.js';
import { tr } from './locale-core.js';

const num = (x) => { const r = Math.round(x * 1000) / 1000; return Object.is(r, -0) || !Number.isFinite(r) ? '0' : String(r); };
const hex4 = (n) => n.toString(16).padStart(4, '0').toUpperCase();
const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
const textString = (s) => '<FEFF' + [...Array(s.length).keys()].map((i) => hex4(s.charCodeAt(i))).join('') + '>';
// black stays pure black (one ink in print), other greys stay grey
function colour(c, stroke) {
  let h = safeColor(c, '#000000').toLowerCase();
  if (!h.startsWith('#')) h = { white: '#ffffff', black: '#000000' }[h] || '#000000';
  if (h.length === 4) h = '#' + [...h.slice(1)].map((x) => x + x).join('');
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return r === g && g === b ? `${num(r)} ${stroke ? 'G' : 'g'}` : `${num(r)} ${num(g)} ${num(b)} ${stroke ? 'RG' : 'rg'}`;
}

async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// fonts: {find(family, bold, italic) → {key, read, bold, italic} | null}, or null
// missing counts image placements. fallback reports the actual lowest image
// resolution on paper, and how many placements the raster budget limited.
export async function itemsToPdf(items, bbox, { margin = 2, background = null, title = 'OpenDraw', creator = 'OpenDraw', fonts = null, outputScale = 1 } = {}) {
  const w = bbox.x2 - bbox.x1 + 2 * margin, h = bbox.y2 - bbox.y1 + 2 * margin, X = (x) => x - bbox.x1 + margin, Y = (y) => h - (y - bbox.y1 + margin);
  const {used,lookup}=exportTypefaces(fonts);
  const ops = [], images = [], masks = new Map();
  let missing = 0, pen = '', brush = '';
  const stroke = (c, width, cap = 'round') => { const k = `${colour(c, true)} ${num(width)} w ${cap === 'butt' ? 0 : cap === 'square' ? 2 : 1} J`; if (k !== pen) ops.push((pen = k)); };
  const fill = (c) => { const k = colour(c, false); if (k !== brush) ops.push((brush = k)); };
  const paint = (it) => { if (it.fill) fill(it.fill); if (it.stroke) stroke(it.stroke, it.w || (it.t === 'circle' ? 0.5 : 0.1), it.t === 'circle' ? 'butt' : it.cap); return it.fill && it.stroke ? 'B' : it.fill ? 'f' : it.stroke ? 'S' : 'n'; };
  const trail = (pts) => pts.reduce((s, p, i) => (i % 2 ? s + num(Y(p)) + (i === 1 ? ' m ' : ' l ') : s + num(X(p)) + ' '), '');

  async function words(it) {
    const chars = [...it.s], size = it.size, angle = -(it.rotation || 0) * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
    const ox = X(it.originX ?? it.x), oy = Y(it.originY ?? it.y), at = (x, y) => { const dx = x - ox, dy = y - oy; return [ox + dx * cos - dy * sin, oy + dx * sin + dy * cos]; };
    const advance = charAdvances(it.s, size, { family: it.font, bold: it.bold, italic: it.italic });
    let x = X(it.x), run = null;
    const flush = () => {
      if (!run) return;
      const { f, em, rise, start, list } = run, [px, py] = at(start, Y(it.y) + rise), lean = f.slant ? 0.2126 : 0;
      fill(it.c);
      if (f.bold) stroke(it.c, em * 0.03);
      const show = list.reduce((s, v, i) => s + (typeof v === 'number' ? `>${v}<` : v), '<') + '>';
      ops.push(`BT /${f.name} ${num(em)} Tf ${f.bold ? '2 Tr ' : ''}${num(cos)} ${num(sin)} ${num(cos * lean - sin)} ${num(sin * lean + cos)} ${num(px)} ${num(py)} Tm [${show}]TJ${f.bold ? ' 0 Tr' : ''} ET`);
      run = null;
    };
    for (let i = 0; i < chars.length; i++) {
      const ch = /\s/.test(chars[i]) ? ' ' : chars[i];
      const {got,em,rise}=await lookup(it,ch);
      if (got) {
        if (run && (run.f !== got.f || run.em !== em || run.rise !== rise)) flush();
        run ||= { f: got.f, em, rise, start: x, pen: x, list: [] };
        // (each letter stands where the layout put it, whatever the font's own width)
        const back = Math.round((run.pen - x) / em * 1000);
        if (back) { run.list.push(back); run.pen -= back * em / 1000; }
        run.list.push(hex4(got.id));
        run.pen += got.f.font.advance(got.g) * em;
      } else if (ch !== ' ') {
        flush();
        if (++missing > MAX_PLACEMENTS) throw imageLimit();
        // Colour, position and rotation belong to the placement. The ink
        // shape can be shared, including across differently coloured labels.
        const key = JSON.stringify([ch, it.font || 'Arial', !!it.bold, !!it.italic, size, advance[i]]);
        let img = masks.get(key);
        if (!img) {
          if (images.length >= MAX_MASKS) throw imageLimit();
          img = glyphImage(ch, it, advance[i], images.length + 1);
          masks.set(key, img);
          images.push(img);
        }
        fill(it.c);
        const [px, py] = at(x, Y(it.y));
        ops.push({ img, px, py, cos, sin });
      }
      x += advance[i];
    }
    flush();
  }

  if (background) { fill(background); ops.push(`0 0 ${num(w)} ${num(h)} re f`); }
  for (const it of items) {
    if (it.t === 'line') { stroke(it.c, it.w, it.cap); ops.push(trail([it.x1, it.y1, it.x2, it.y2]) + 'S'); }
    else if (it.t === 'polyline') { stroke(it.c, it.w, it.cap); ops.push(trail(it.pts) + 'S'); }
    else if (it.t === 'poly') { const end = paint({ ...it, cap: 'round' }); ops.push(trail(it.pts) + 'h ' + end); }
    else if (it.t === 'circle') {
      const end = paint(it), k = it.r * 0.5522847498, cx = X(it.cx), cy = Y(it.cy), r = it.r, c = (...v) => v.map(num).join(' ') + ' c ';
      ops.push(`${num(cx + r)} ${num(cy)} m ` + c(cx + r, cy + k, cx + k, cy + r, cx, cy + r) + c(cx - k, cy + r, cx - r, cy + k, cx - r, cy) + c(cx - r, cy - k, cx - k, cy - r, cx, cy - r) + c(cx + k, cy - r, cx + r, cy - k, cx + r, cy) + 'h ' + end);
    } else if (it.t === 'path') {
      const end = paint(it);
      ops.push(it.d.map(([k, ...v]) => (k === 'Z' || k === 'z' ? 'h ' : v.map((p, i) => num(i % 2 ? Y(p) : X(p))).join(' ') + ` ${k.toLowerCase()} `)).join('') + end);
    } else if (it.t === 'text' && it.s) await words(it);
  }

  // ---- the file
  const parts = [ascii('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n')], at = [0];
  let length = parts[0].length;
  const push = (b) => { parts.push(b); length += b.length; };
  let next = 5; // 1 catalogue, 2 pages, 3 page, 4 contents
  const object = (n, body) => { at[n] = length; push(ascii(`${n} 0 obj\n${body}\nendobj\n`)); };
  const stream = async (n, dict, bytes) => { const z = await deflate(bytes); at[n] = length; push(ascii(`${n} 0 obj\n<<${dict}/Filter/FlateDecode/Length ${z.length}>>stream\n`)); push(z); push(ascii('\nendstream\nendobj\n')); };
  // Transform all paths, text and image fallbacks together. The PDF number
  // grammar has no exponent notation. Keep extra precision on this matrix.
  const k=outputScale.toFixed(11);
  const transform=outputScale===1 ? '' : k+' 0 0 '+k+' 0 0 cm\n';
  const fallback = prepareImages(images, ops, Number(k));
  await stream(4, '', ascii(transform+'1 j\n' + ops.join('\n') + '\n'));
  const fontRefs = [], imageRefs = [];
  for (const f of used) {
    if (!f.glyphs.size) continue;
    const [type0, cid, descriptor, file, unicode] = Array.from({ length: 5 }, () => next++), k = 1000 / f.font.unitsPerEm, all = [...f.glyphs.keys()];
    const i = used.indexOf(f), name = `ODRA${String.fromCharCode(65 + Math.floor(i / 26), 65 + i % 26)}+${f.font.postScript || 'Font' + f.name}`;
    const data = await f.font.subset(all);
    object(type0, `<</Type/Font/Subtype/Type0/BaseFont/${name}/Encoding/Identity-H/DescendantFonts[${cid} 0 R]/ToUnicode ${unicode} 0 R>>`);
    object(cid, `<</Type/Font/Subtype/CIDFontType2/BaseFont/${name}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${descriptor} 0 R/CIDToGIDMap/Identity/DW 1000/W[1[${all.map((g) => num(f.font.advance(g) * 1000)).join(' ')}]]>>`);
    object(descriptor, `<</Type/FontDescriptor/FontName/${name}/Flags 4/FontBBox[${f.font.box.map((x) => num(x * k)).join(' ')}]/ItalicAngle ${num(f.font.slant)}/Ascent ${num(f.font.ascent * k)}/Descent ${num(f.font.descent * k)}/CapHeight ${num(f.font.capHeight * k)}/StemV ${f.font.weight >= 600 ? 140 : 80}/FontFile2 ${file} 0 R>>`);
    await stream(file, `/Length1 ${data.length}`, data);
    const map = [...f.chars].map((c, i) => `<${hex4(i + 1)}><${[...Array(c.length).keys()].map((j) => hex4(c.charCodeAt(j))).join('')}>`), blocks = [];
    for (let i = 0; i < map.length; i += 100) blocks.push(`${Math.min(100, map.length - i)} beginbfchar\n${map.slice(i, i + 100).join('\n')}\nendbfchar`);
    await stream(unicode, '', ascii(`/CIDInit/ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo<</Registry(Adobe)/Ordering(UCS)/Supplement 0>>def\n/CMapName/Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000><FFFF>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nCMapName currentdict/CMap defineresource pop\nend\nend`));
    fontRefs.push(`/${f.name} ${type0} 0 R`);
  }
  if (images.length) {
    if (typeof document === 'undefined') throw imageLimit();
    const canvas = document.createElement('canvas');
    try {
      for (const img of images) {
        const bits = drawn(img, canvas);
        await stream(next, `/Type/XObject/Subtype/Image/Width ${img.pw}/Height ${img.ph}/ImageMask true/BitsPerComponent 1/Decode[1 0]`, bits);
        imageRefs.push(`/I${img.id} ${next++} 0 R`);
      }
    } finally { canvas.width = canvas.height = 0; }
  }
  object(1, '<</Type/Catalog/Pages 2 0 R>>');
  object(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>');
  object(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${num(w * outputScale)} ${num(h * outputScale)}]/Contents 4 0 R/Resources<<${fontRefs.length ? `/Font<<${fontRefs.join('')}>>` : ''}${imageRefs.length ? `/XObject<<${imageRefs.join('')}>>` : ''}>>>>`);
  const info = next++, d = new Date(), two = (x) => String(x).padStart(2, '0');
  object(info, `<</Title ${textString(title)}/Creator ${textString(creator)}/CreationDate(D:${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}${two(d.getUTCHours())}${two(d.getUTCMinutes())}${two(d.getUTCSeconds())}Z)>>`);
  const start = length;
  push(ascii(`xref\n0 ${next}\n0000000000 65535 f \n${at.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${next}/Root 1 0 R/Info ${info} 0 R>>\nstartxref\n${start}\n%%EOF\n`));
  const pdf = new Uint8Array(length);
  let o = 0;
  for (const p of parts) { pdf.set(p, o); o += p.length; }
  return { pdf, missing, fallback };
}

// Reserve the old 1200 dpi source raster even on shrink. Enlarging the PDF
// normally increases sampling to keep 1200 dpi on paper. Bound only the extra
// work per glyph; a large original caption can already exceed that allowance.
// Row padding counts toward the total of 16 MiB of uncompressed one-bit data.
const SOURCE = 1200 / 72, MAX_EDGE = 12000, MAX_MASKS = 8192, MAX_PLACEMENTS = 250000;
const EXPANDED_PIXELS = 4 * 1024 * 1024, TOTAL_PIXELS = 128 * 1024 * 1024;
const imageLimit = () => new RangeError(tr('PDF 字形图像过多或过大，请减小字号或分区导出。'));
const pixels = (img, scale) => 8 * Math.ceil(img.w * scale / 8) * Math.ceil(img.h * scale);

function glyphImage(ch, it, advance, id) {
  const size = it.size, pad = size * .3, w = advance + 2 * pad, h = size * 1.5;
  if (!(w > 0 && h > 0 && Math.max(w, h) * SOURCE <= MAX_EDGE)) throw imageLimit();
  const font = `${it.italic ? 'italic ' : ''}${it.bold ? 'bold ' : ''}${size}px "${it.font || 'Arial'}", Arial, sans-serif`;
  return { id, ch, font, pad, baseline: size * 1.1, w, h };
}

// Use the same density for all glyphs until an individual limit is reached.
// Integer pixel rounding makes a continuous area estimate insufficient.
function fitScale(target, fits) {
  if (fits(target)) return target;
  if (!fits(SOURCE)) throw imageLimit();
  let lo = SOURCE, hi = target;
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

function prepareImages(images, ops, outputScale) {
  const result = { masks: images.length, pixels: 0, limited: 0, minDpi: null };
  if (!images.length) return result;
  const target = SOURCE * Math.max(1, outputScale);
  for (const img of images) {
    const limit = Math.max(EXPANDED_PIXELS, pixels(img, SOURCE));
    img.scale = fitScale(target, k => Math.max(img.w, img.h) * k <= MAX_EDGE && pixels(img, k) <= limit);
  }
  const density = fitScale(target, k => {
    let sum = 0;
    for (const img of images) {
      sum += pixels(img, Math.min(k, img.scale));
      if (sum > TOTAL_PIXELS) return false;
    }
    return true;
  });
  for (const img of images) {
    img.scale = Math.min(density, img.scale);
    img.pw = Math.ceil(img.w * img.scale);
    img.ph = Math.ceil(img.h * img.scale);
    result.pixels += pixels(img, img.scale);
  }
  for (let i = 0; i < ops.length; i++) {
    if (typeof ops[i] === 'string') continue;
    const {img, px, py, cos, sin} = ops[i];
    const w = img.pw / img.scale, h = img.ph / img.scale, dx = -img.pad, dy = img.baseline - h;
    const x = px + dx * cos - dy * sin, y = py + dx * sin + dy * cos;
    // The matrix is in source points. Measure the length of each formatted
    // axis, including rotation and the page-wide scaling written into the PDF.
    const m = [w * cos, w * sin, -h * sin, h * cos].map(v => v.toFixed(7));
    const dpi = 72 / outputScale * Math.min(img.pw / Math.hypot(m[0], m[1]), img.ph / Math.hypot(m[2], m[3]));
    if (img.scale < target) result.limited++;
    result.minDpi = Math.min(result.minDpi ?? Infinity, dpi);
    ops[i] = `q ${m.join(' ')} ${num(x)} ${num(y)} cm /I${img.id} Do Q`;
  }
  return result;
}

// Reuse one canvas. For large glyphs read tiles of at most 4 MiB RGBA instead
// of allocating a full-size colour bitmap plus a second full-size readback.
function drawn({ ch, font, pad, baseline, scale, pw, ph }, c) {
  const tile = 1024, row = Math.ceil(pw / 8), bits = new Uint8Array(row * ph);
  c.width = Math.min(pw, tile);
  c.height = Math.min(ph, tile);
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw imageLimit();
  g.font = font;
  for (let y = 0; y < ph; y += tile) for (let x = 0; x < pw; x += tile) {
    const w = Math.min(tile, pw - x), h = Math.min(tile, ph - y);
    g.resetTransform();
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(scale, 0, 0, scale, -x, -y);
    g.fillText(ch, pad, baseline);
    const { data } = g.getImageData(0, 0, w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (data[4 * (j * w + i) + 3] > 127) bits[(j + y) * row + ((i + x) >> 3)] |= 128 >> (i & 7);
    }
  }
  return bits;
}
