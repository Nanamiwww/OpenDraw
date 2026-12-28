// Geometry-only ranking of complete 2D depictions. Chemical identity is checked
// separately before any candidate can replace the document's coordinates.
import { median } from './util.js';

export function depictionQuality(mol) {
  const { atoms: a, bonds: b } = mol;
  if (!a.length || a.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return Infinity;
  const length = e => Math.hypot(a[e.a].x - a[e.b].x, a[e.a].y - a[e.b].y);
  const covalent=b.filter(e=>e.order!==9);
  const scale = median((covalent.length?covalent:b).map(length)) || 1;
  const points = a.map(p => ({ x: p.x / scale, y: p.y / scale }));
  let score = 0;
  for (const e of b) {
    const d=length(e)/scale;
    // Dative arrows can span extra space around a metal label. Penalising
    // them as ordinary bonds would favour collapsed or crossing chelates.
    score+=e.order===9 && d>1 ? .15*(d-1)**2+1.2*Math.max(0,d-3.25)**2 : 20*(d-1)**2;
  }
  // Nonbonded atom crowding and atoms falling onto unrelated bonds.
  const adjacent = new Set(b.map(e => [Math.min(e.a, e.b), Math.max(e.a, e.b)].join(':')));
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
    if (adjacent.has(i + ':' + j)) continue;
    const d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
    if (d < .75) score += 80 * (.75 - d) ** 2;
  }
  const cross = (u, v, p) => (v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x);
  for (let i = 0; i < b.length; i++) {
    const e = b[i], u = points[e.a], v = points[e.b], dx = v.x - u.x, dy = v.y - u.y, len2 = dx * dx + dy * dy;
    if (len2 < 1e-10) return Infinity;
    for (let j = 0; j < a.length; j++) {
      if (j === e.a || j === e.b) continue;
      const p = points[j], t = ((p.x - u.x) * dx + (p.y - u.y) * dy) / len2;
      if (t <= 0 || t >= 1) continue;
      const d = Math.abs(cross(u, v, p)) / Math.sqrt(len2);
      if (d < .25) score += 80 * (.25 - d) ** 2;
    }
    for (let j = i + 1; j < b.length; j++) {
      const f = b[j];
      if (e.a === f.a || e.a === f.b || e.b === f.a || e.b === f.b) continue;
      const p = points[f.a], q = points[f.b];
      if (cross(u, v, p) * cross(u, v, q) < -1e-8 && cross(p, q, u) * cross(p, q, v) < -1e-8) score += 40;
    }
  }
  return score;
}
