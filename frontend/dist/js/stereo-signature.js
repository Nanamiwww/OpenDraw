import { viewIndex } from './perspective.js';
import { drawnPlaces } from './label-places.js';

// The name tracker hashes this signature for existing files. A worksheet
// uses it verbatim only in memory, alongside the atom and bond data.
const sgn = (v) => (v > 1e-9 ? 1 : v < -1e-9 ? -1 : 0);
const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);

// Where stereo comes from in the drawing, unchanged by moving, turning,
// scaling, and by mirroring with the wedges swapped.
export function stereoSignature(doc, bonds) {
  const flat=viewIndex(doc);
  const chain = bonds.some((b) => b.ends) && drawnPlaces(doc, bonds.flatMap((b) => [b.a, b.b]));
  // (to: the atom that sees `id`, for the letter its bond starts at)
  const position=(id,to)=>flat.get(id)||(chain&&to!=null?chain(id,doc.bondBetween(id,to)):doc.atoms.get(id));
  const nb = (id) => doc.bondIdsOf(id).map((bid) => doc.bonds.get(bid)).filter(Boolean).map((b) => (b.a === id ? b.b : b.a));
  const out = [];
  for (const b of bonds) {
    if (b.order !== 2 || b.stereo === 'either') continue; // (crossed: cis / trans unknown)
    // each pair of neighbours across a double bond: same side or not
    const A = position(b.a, b.b), B = position(b.b, b.a);
    for (const x of nb(b.a)) {
      if (x === b.b) continue;
      for (const y of nb(b.b)) {
        if (y === b.a) continue;
        const s = sgn(cross(A, B, position(x, b.a))) * sgn(cross(A, B, position(y, b.b)));
        out.push(`d${b.id}:${x}/${y}:${s}`);
      }
    }
  }
  // each wedged atom: its neighbours in turning order and its wedges; read so
  // that the first wedge is solid (a mirror image with swapped wedges reads
  // the same)
  const centres = new Map();
  for (const b of bonds) {
    if (b.stereo !== 'wedge' && b.stereo !== 'hashw') continue;
    if (!centres.has(b.a)) centres.set(b.a, []);
    centres.get(b.a).push(b);
  }
  for (const [c, ws] of centres) {
    const C = position(c);
    const ns = nb(c);
    ws.sort((p, q) => p.id - q.id);
    const flip = ws[0].stereo === 'hashw';
    let turn = '';
    if (ns.length >= 3) {
      const order = ns.map((n) => [n, Math.atan2(position(n, c).y - C.y, position(n, c).x - C.x)]).sort((p, q) => p[1] - q[1]).map(([n]) => n);
      if (flip) order.reverse();
      const i = order.indexOf(Math.min(...order));
      turn = [...order.slice(i), ...order.slice(0, i)].join(',');
      // With three drawn bonds and an implicit fourth ligand, two ordinary
      // bonds can pass through 180° without changing their circular order.
      // RDKit then reads the opposite tetrahedral configuration.
      if (ns.length === 3) {
        const ordered = [...ns].sort((a, b) => a - b);
        for (let j = 0; j < ordered.length; j++) {
          const a = position(ordered[j], c), b = position(ordered[(j + 1) % ordered.length], c);
          turn += '/' + sgn(cross(C, a, b)) * (flip ? -1 : 1);
        }
      }
    } else if (ns.length === 2) {
      const [p, q] = [...ns].sort((x, y) => x - y);
      turn = String(sgn(cross(C, position(p, c), position(q, c))) * (flip ? -1 : 1));
    }
    out.push(`w${c}:${turn}:` + ws.map((w) => `${w.id}${(w.stereo === 'wedge') !== flip ? 'W' : 'H'}`).join(','));
  }
  return out.sort().join(';');
}
