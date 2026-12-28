// Drawing objects as CDXML: shapes, curves, brackets, orbitals, symbols and
// links, in the forms ChemDraw itself writes.
import { v, DEG } from './util.js';
import { metrics } from './styles.js';
import { graphicPoints } from './graphics.js';

const ORBITAL = { s: 's', lobe: 'lobe', p: 'p', hybrid: 'hybridPlus', d: 'dxy', dz2: 'dz2Plus' };
const SYMBOL = { 'lone-pair': 'LonePair', electron: 'Electron', 'radical-cation': 'RadicalCation', 'radical-anion': 'RadicalAnion', 'circle-plus': 'CirclePlus', 'circle-minus': 'CircleMinus', ddagger: 'DoubleDagger', dagger: 'Dagger' };
const HEAD = { end: ['Full', 'None'], both: ['Full', 'Full'], left: ['HalfLeft', 'None'], right: ['HalfRight', 'None'] };
const lineType = (g, bold = false) => (g.dash ? (bold ? 'Bold Dashed' : 'Dashed') : bold ? 'Bold' : '');

// io: { nid, X, Y, pt, colour, text, node } from the writer. Returns the
// elements one object becomes (none when it has no shape).
export function graphicXml(doc, g, geom, io) {
  const { nid, pt, colour } = io, M = metrics(doc.styleOf(g)), ink = colour(g.color), bold = g.lw > M.lw * 1.8;
  const at3 = (p) => `${pt(p)} 0`, out = [];
  const line = (a, b, type, color = ink) => `<graphic id="${nid()}" BoundingBox="${pt(b)} ${pt(a)}" GraphicType="Line"${type ? ` LineType="${type}"` : ''}${color}/>`;
  // a rectangle or oval by its centre and half axes
  const curve = (list, type, color, heads = '') => `<curve id="${nid()}" CurvePoints="${list.map(pt).join(' ')}"${type ? ` CurveType="${type}"` : ''}${heads}${color}/>`;
  // CDXML lists each point of a path with its incoming and outgoing handle
  const handles = (p, closed) => {
    if (closed && Math.hypot(p[0] - p.at(-2), p[1] - p.at(-1)) > 0.01) p = [...p, p.at(-2), p.at(-1), p[0], p[1], p[0], p[1]]; // closed by a straight line
    const P = (i) => ({ x: p[2 * i], y: p[2 * i + 1] }), n = (p.length / 2 - 1) / 3 + 1, list = [];
    for (let k = 0; k < n; k++) list.push(k ? P(3 * k - 1) : closed ? P(p.length / 2 - 2) : P(0), P(3 * k), k < n - 1 ? P(3 * k + 1) : closed ? P(1) : P(3 * k));
    if (closed) list.length -= 3;
    return list;
  };
  const axes = () => {
    const a = (g.rot || 0) * DEG, w = { x: Math.cos(a) * g.w / 2, y: Math.sin(a) * g.w / 2 }, h = { x: -Math.sin(a) * g.h / 2, y: Math.cos(a) * g.h / 2 };
    return `Center3D="${at3(g)}" MajorAxisEnd3D="${at3(v.add(g, w))}" MinorAxisEnd3D="${at3(v.add(g, h))}"`;
  };
  switch (g.kind) {
    case 'rect': case 'ellipse': {
      const pts = graphicPoints({ ...g, rot: 0 }), box = `${pt(pts[2])} ${pt(pts[0])}`, rect = g.kind === 'rect';
      const type = (extra) => [rect && g.r ? 'RoundEdge' : '', extra, g.dash ? 'Dashed' : '', bold ? 'Bold' : ''].filter(Boolean).join(' ');
      const shape = (kind, color) => `<graphic id="${nid()}" BoundingBox="${box}" GraphicType="${rect ? 'Rectangle' : 'Oval'}"${kind ? ` ${rect ? 'RectangleType' : 'OvalType'}="${kind}"` : ''}${rect && g.r ? ` CornerRadius="${Math.round(g.r / M.lw * 100)}"` : ''} ${axes()}${color}/>`;
      if (g.fill) out.push(shape([rect && g.r ? 'RoundEdge' : '', 'Filled'].filter(Boolean).join(' '), colour(g.fill)));
      if (g.line !== false && !(g.fill && (g.color || '#000000') === g.fill && !g.dash)) out.push(shape(type(''), ink));
      break;
    }
    case 'line': out.push(line({ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 }, g.style === 'wavy' ? 'Wavy' : lineType(g, g.style === 'bold' || bold))); break;
    case 'path': {
      const list = handles(g.pts, g.closed);
      const [head, tail] = HEAD[g.head] || ['None', 'None'];
      const flags = (g.closed ? 1 : 0) | (g.dash ? 2 : 0) | (bold ? 4 : 0) | (head === 'Full' ? 8 : head === 'None' ? 0 : 32) | (tail === 'Full' ? 16 : 0);
      if (g.fill) out.push(curve(list, 1 | 128, colour(g.fill)));
      if (g.line !== false) out.push(curve(list, flags, ink, `${head === 'None' ? '' : ` ArrowheadType="Solid" ArrowheadHead="${head}"`}${tail === 'None' ? '' : ` ArrowheadTail="${tail}"`}${lineType(g, bold) ? ` LineType="${lineType(g, bold)}"` : ''}`));
      break;
    }
    case 'bracket': {
      const type = { square: 'Square', round: 'Round', curly: 'Curly' }[g.style], c = graphicPoints(g); // clockwise from the top left
      // a left bracket runs upwards, a right one downwards
      const side = (a, b) => `<graphic id="${nid()}" BoundingBox="${pt(a)} ${pt(b)}" GraphicType="Bracket" BracketType="${type}" LipSize="60"${ink}/>`;
      if (g.side !== 'right') out.push(side(c[3], c[0]));
      if (g.side !== 'left') out.push(side(c[1], c[2]));
      for (const it of geom.items) if (it.t === 'text') out.push(io.text(it.x, it.y, it.s, it.size, it.italic ? 2 : 0, it.font, it.c));
      break;
    }
    case 'orbital': {
      // ChemDraw shades these in any case: without shading they are outlines
      if (g.shade === 'none' && /^(hybrid|d|dz2)$/.test(g.type)) {
        for (const it of geom.items) {
          const list = handles(it.d.flatMap((c) => c.slice(1)), true);
          if (it.fill) out.push(curve(list, 1 | 128, colour(it.fill)));
          out.push(curve(list, 1, ink));
        }
        break;
      }
      // ChemDraw has no swapped phases: p and d are turned instead, and one lobe is left open
      const swap = g.flip && g.shade !== 'none', shade = swap && /^(s|lobe)$/.test(g.type) ? 'none' : g.shade;
      const a = ((g.rot || 0) + (swap ? { p: 180, d: 90 }[g.type] || 0 : 0)) * DEG, L = g.size * (g.type === 's' ? 0.5 : 1), tip = g.type === 's' ? { x: g.x + L, y: g.y } : { x: g.x + Math.sin(a) * L, y: g.y - Math.cos(a) * L };
      const name = (g.flip && g.type === 'hybrid' ? 'hybridMinus' : g.flip && g.type === 'dz2' ? 'dz2Minus' : ORBITAL[g.type]) + (/^(s|lobe|p)$/.test(g.type) ? { solid: 'Filled', grey: 'Shaded', none: '' }[shade] : '');
      out.push(`<graphic id="${nid()}" BoundingBox="${pt(tip)} ${pt(g)}" GraphicType="Orbital" OrbitalType="${name}"${ink}/>`);
      break;
    }
    case 'symbol': {
      if (!SYMBOL[g.type]) { // δ+ and δ−: text
        for (const it of geom.items) if (it.t === 'text') out.push(io.text(it.x, it.y, it.s, it.size, 0, it.font, it.c));
        break;
      }
      const a = (g.rot || 0) * DEG, r = g.size * 0.75, pair = g.type === 'lone-pair';
      const p = pair ? { x: g.x + Math.sin(a) * g.size * 0.375, y: g.y - Math.cos(a) * g.size * 0.375 } : g, q = pair ? g : { x: g.x - r, y: g.y };
      out.push(`<graphic id="${nid()}" BoundingBox="${pt(p)} ${pt(q)}" GraphicType="Symbol" SymbolType="${SYMBOL[g.type]}"${ink}/>`);
      break;
    }
    case 'ring':
      if (g.fill) out.push(`<ColoredMolecularArea id="${nid()}" bgcolor="${io.colourId(g.fill)}" BasisObjects="${g.atoms.map(io.node).join(' ')}"/>`);
      break;
    case 'link': // the only one that is not written as a bond is a plain line
      if (geom.lines[0]) out.push(line(geom.lines[0][0], geom.lines[0][1], ''));
      break;
    default: break;
  }
  return out;
}
