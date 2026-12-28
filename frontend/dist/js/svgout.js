// Display list → SVG markup.

import { escapeXml } from './util.js';
import { fontStack } from './styles.js';

const f = (x) => {
  const r = Math.round(x * 1000) / 1000;
  return Number.isFinite(r) ? (Object.is(r, -0) ? '0' : String(r)) : '0';
};
const cap = (c) => (c === 'butt' || c === 'square' ? c : 'round');

// Colours come from documents; anything that is not a plain colour value is
// replaced so a crafted file cannot break out of the attribute.
const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,20}|rgba?\([0-9.,%\s]{1,40}\))$/;
export function safeColor(c, fallback = '#000') { return typeof c === 'string' && COLOR_RE.test(c) ? c : fallback; }

function textRotation(it) {
  return it.rotation ? ' transform="rotate(' + f(it.rotation) + ' ' + f(it.originX) + ' ' + f(it.originY) + ')"' : '';
}

function textAttributes(it, colorMap) {
  const style = (it.italic ? ' font-style="italic"' : '') + (it.bold ? ' font-weight="bold"' : '');
  const fill = escapeXml(safeColor(colorMap ? colorMap(it.c) : it.c));
  const width = it.textLength > 0 && Number.isFinite(it.textLength) ? ' textLength="' + f(it.textLength) + '" lengthAdjust="spacingAndGlyphs"' : '';
  return 'x="' + f(it.x) + '" y="' + f(it.y) + '" font-family="' + escapeXml(fontStack(it.font)) +
    '" font-size="' + f(it.size) + '"' + style + width + ' fill="' + fill + '"';
}

export function itemToSvg(it, colorMap = null) {
  const col = (c) => escapeXml(safeColor(colorMap ? colorMap(c) : c));
  switch (it.t) {
    case 'line':
      return `<line x1="${f(it.x1)}" y1="${f(it.y1)}" x2="${f(it.x2)}" y2="${f(it.y2)}" stroke="${col(it.c)}" stroke-width="${f(it.w)}" stroke-linecap="${cap(it.cap)}"/>`;
    case 'poly': {
      const pts = [];
      for (let i = 0; i < it.pts.length; i += 2) pts.push(`${f(it.pts[i])},${f(it.pts[i + 1])}`);
      const stroke = it.stroke ? ` stroke="${col(it.stroke)}" stroke-width="${f(it.w || 0.1)}" stroke-linejoin="round"` : '';
      return `<polygon points="${pts.join(' ')}" fill="${col(it.fill)}"${stroke}/>`;
    }
    case 'polyline': {
      const pts = [];
      for (let i = 0; i < it.pts.length; i += 2) pts.push(`${f(it.pts[i])},${f(it.pts[i + 1])}`);
      return `<polyline points="${pts.join(' ')}" fill="none" stroke="${col(it.c)}" stroke-width="${f(it.w)}" stroke-linecap="${cap(it.cap)}" stroke-linejoin="round"/>`;
    }
    case 'text':
      return '<text ' + textAttributes(it, colorMap) + textRotation(it) + ' xml:space="preserve">' + escapeXml(it.s) + '</text>';
    case 'path': {
      const d = it.d.map(([k, ...v]) => k + v.map(f).join(' ')).join('');
      const stroke = it.stroke ? ` stroke="${col(it.stroke)}" stroke-width="${f(it.w || 0.1)}" stroke-linecap="${cap(it.cap)}" stroke-linejoin="round"` : '';
      return `<path d="${d}" fill="${it.fill ? col(it.fill) : 'none'}"${stroke}/>`;
    }
    case 'circle': {
      const stroke = it.stroke ? ` stroke="${col(it.stroke)}" stroke-width="${f(it.w || 0.5)}"` : '';
      return `<circle cx="${f(it.cx)}" cy="${f(it.cy)}" r="${f(it.r)}" fill="${it.fill ? col(it.fill) : 'none'}"${stroke}/>`;
    }
    default:
      return '';
  }
}

// Reuse only the span of an individual atom label on a large canvas.
// A line can gain or lose runs between frames, so grouping, rotation,
// captions and arrow conditions always follow the current display list.
function spanMarkup(r, colorMap, labels) {
  const saved = labels?.get(r);
  if (saved && saved.x === r.x && saved.y === r.y && saved.font === r.font &&
      saved.size === r.size && saved.bold === r.bold && saved.italic === r.italic &&
      saved.c === r.c && saved.s === r.s && saved.textLength === r.textLength) return saved.xml;
  const xml = '<tspan ' + textAttributes(r, colorMap) + '>' + escapeXml(r.s) + '</tspan>';
  if (labels && typeof r.textLine === 'string' && r.textLine.startsWith('atom:')) {
    const { x, y, font, size, bold, italic, c, s, textLength } = r;
    labels.set(r, { x, y, font, size, bold, italic, c, s, textLength, xml });
  }
  return xml;
}

// One entry per top-level SVG element. Keep rich text and its tspans together.
function svgElements(items, colorMap, cache=null, grouped=false) {
  const nodes = [];
  let current, first=0;
  // Keep consecutive parts of one editable object together, without
  // exposing document IDs or changing stacking order. A complete text
  // line with rich spans already counts as a single SVG element.
  const finish=()=>{
    if (current!=null && nodes.length-first>1) {
      nodes[first]='<g>'+nodes[first];
      nodes[nodes.length-1]+='</g>';
    }
    first=nodes.length;
  };
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (grouped && it.ref!==current) {finish();current=it.ref;}
    if (it.t !== 'text' || it.textLine == null) {
      let xml=cache?.items.get(it);
      if(xml==null){xml=itemToSvg(it, colorMap);cache?.items.set(it,xml);}
      if (xml) nodes.push(xml);
      continue;
    }
    // Absolute tspan coordinates use the measured origins and script baselines.
    const rotation = textRotation(it);
    let s = '<text xml:space="preserve"' + rotation + '>';
    do {
      const r = items[i];
      s += spanMarkup(r, colorMap, cache?.labels);
      const next = items[i + 1];
      if (next?.t !== 'text' || next.textLine !== it.textLine || textRotation(next) !== rotation) break;
      i++;
    } while (true);
    nodes.push(s + '</text>');
  }
  if (grouped) finish();
  return nodes;
}

export function itemsToSvg(items, colorMap = null) {
  return svgElements(items,colorMap).join('');
}

// Only the editor owns this layer. Dragging usually moves a few bonds and
// labels far apart in drawing order. Parse all changes together, then swap
// their exact nodes. Size changes and broad edits use the full renderer.
const drawnLayers=new WeakMap(),screenMarkup=new WeakMap();
export function drawSvgLayer(layer, items, colorMap = null) {
  // Scene primitives of unchanged components are immutable between moves.
  // The cache is screen-only. Re-encode whenever the ink mapping changes.
  let cache=screenMarkup.get(layer);
  if(items.length>800&&cache?.map!==colorMap)
    screenMarkup.set(layer,cache={map:colorMap,items:new WeakMap(),labels:new WeakMap()});
  const nodes=svgElements(items,colorMap,items.length>800?cache:null), previous=drawnLayers.get(layer);
  if (previous && previous.length===nodes.length && layer.childElementCount===nodes.length) {
    const changes=[], limit=Math.min(160,Math.ceil(nodes.length/5));
    for (let i=0; i<nodes.length && changes.length<=limit; i++) {
      if (nodes[i]!==previous[i]) changes.push(i);
    }
    if (!changes.length) return;
    if (changes.length<=limit) {
      const group=layer.ownerDocument.createElementNS('http://www.w3.org/2000/svg','g');
      group.innerHTML=changes.map(i=>nodes[i]).join('');
      if (group.childElementCount===changes.length) {
        const replace=changes.map(i=>layer.children[i]);
        for (const el of replace) el.replaceWith(group.firstElementChild);
        drawnLayers.set(layer,nodes);
        return;
      }
    }
  }
  layer.innerHTML=nodes.join('');
  drawnLayers.set(layer,nodes);
}

// Stand-alone SVG document sized in points.
export function svgDocument(items, bbox, opts = {}) {
  const m = opts.margin != null ? opts.margin : 2;
  const x = bbox.x1 - m, y = bbox.y1 - m;
  const w = bbox.x2 - bbox.x1 + 2 * m, h = bbox.y2 - bbox.y1 + 2 * m;
  const bg = opts.background ? `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${escapeXml(safeColor(opts.background, '#fff'))}"/>` : '';
  const title = opts.title ? `<title>${escapeXml(opts.title)}</title>` : '';
  const desc = opts.desc ? `<desc>${escapeXml(opts.desc)}</desc>` : '';
  // Scale the physical viewport only. Text remains selectable in document coordinates.
  const outputScale = opts.outputScale ?? 1;
  const sw = opts.pixelWidth ? `${Math.round(opts.pixelWidth)}` : `${f(w * outputScale)}pt`;
  const sh = opts.pixelHeight ? `${Math.round(opts.pixelHeight)}` : `${f(h * outputScale)}pt`;
  // Standalone vector editors can select a whole arrow, a hashed wedge
  // or a caption directly. The live editor keeps its flat per-node cache.
  const body=opts.groupObjects ? svgElements(items,opts.colorMap,null,true).join('') :
    '<g>'+itemsToSvg(items,opts.colorMap)+'</g>';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${sw}" height="${sh}" viewBox="${f(x)} ${f(y)} ${f(w)} ${f(h)}">${title}${desc}${bg}${body}</svg>\n`;
}
