// Geometry helpers for drawing tools: bond directions, chains, rings and
// template placement / merging.

import { v, DEG, TAU, normAngle } from './util.js';
import { perfectMatching } from './smiles.js';
import { ringObject } from './graphics.js';
import { setEnd, takeFreePlace } from './label-ends.js';

export const MERGE_TOL = 0.22; // × bond length

export function neighborAngles(doc, aid) {
  const a = doc.atoms.get(aid);
  return doc.neighbors(aid).map(({ atom }) => Math.atan2(atom.y - a.y, atom.x - a.x));
}

// In priority order. A terminal atom may have two equally regular
// continuations. The second one is useful when the first is occupied.
export function newBondAngles(doc, aid, order = 1) {
  const a = doc.atoms.get(aid);
  const nbrs = doc.neighbors(aid);
  if (!nbrs.length) return [-30 * DEG];
  if (nbrs.length === 1) {
    const N = nbrs[0].atom;
    const theta = Math.atan2(a.y - N.y, a.x - N.x); // incoming direction
    // Respect a deliberately linear sp carbon at either end of a triple
    // bond and at the centre of a cumulene. Keep ordinary zigzag growth
    // for single/double combinations, pseudo-atoms and coordination bonds.
    const before = nbrs[0].bond.order;
    if (a.el === 'C' && !a.label && !a.cdElements && before+order===4 &&
        before>=1 && before<=3 && Math.hypot(a.x-N.x,a.y-N.y)>1e-6) return [theta];
    const c1 = theta + 60 * DEG, c2 = theta - 60 * DEG;
    const others = doc.neighbors(N.id).filter((x) => x.atom.id !== aid).map((x) => x.atom);
    const bl = Math.hypot(a.x - N.x, a.y - N.y) || 1;
    const p1 = { x: a.x + Math.cos(c1) * bl, y: a.y + Math.sin(c1) * bl };
    const p2 = { x: a.x + Math.cos(c2) * bl, y: a.y + Math.sin(c2) * bl };
    if (others.length) {
      // zigzag: go to the side away from the previous atom
      const M = others[0];
      return v.dist(p1, M) >= v.dist(p2, M) ? [c1,c2] : [c2,c1];
    }
    const s1 = Math.cos(c1), s2 = Math.cos(c2);
    const first=Math.abs(s1-s2)>1e-6 ? s1>s2 : Math.sin(c1)<Math.sin(c2);
    return first ? [c1,c2] : [c2,c1];
  }
  return [largestGapBisector(nbrs.map(({ atom }) => Math.atan2(atom.y - a.y, atom.x - a.x)))];
}

export function newBondAngle(doc,aid,order=1) {
  return newBondAngles(doc,aid,order)[0];
}

export function largestGapBisector(angles) {
  const s = angles.map((x) => normAngle(x)).sort((p, q) => p - q);
  let best = s[0] + Math.PI, bestGap = -1;
  for (let i = 0; i < s.length; i++) {
    const a1 = s[i];
    const a2 = i + 1 < s.length ? s[i + 1] : s[0] + TAU;
    if (a2 - a1 > bestGap + 1e-9) { bestGap = a2 - a1; best = (a1 + a2) / 2; }
  }
  return normAngle(best);
}

// unit vector pointing away from the atom's substituents
export function freeDirection(doc, aid) {
  const a = doc.atoms.get(aid);
  const nbrs = doc.neighbors(aid);
  if (!nbrs.length) return { x: 0, y: 1 };
  if (nbrs.length === 1) {
    const N = nbrs[0].atom;
    return v.norm(v.sub(a, N));
  }
  const ang = largestGapBisector(nbrs.map(({ atom }) => Math.atan2(atom.y - a.y, atom.x - a.x)));
  return { x: Math.cos(ang), y: Math.sin(ang) };
}

export function atomNear(doc, p, tol, exclude = null) {
  let best = null, bd = tol;
  for (const a of doc.atoms.values()) {
    if (exclude && exclude.has(a.id)) continue;
    const d = Math.hypot(a.x - p.x, a.y - p.y);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

// ------------------------------------------------------------------
// chains

export function chainPoints(start, dirAngle, n, bl, firstSign = -1) {
  const pts = [];
  let p = { ...start };
  for (let k = 0; k < n; k++) {
    const sgn = k % 2 === 0 ? firstSign : -firstSign;
    const ang = dirAngle + sgn * 30 * DEG;
    p = { x: p.x + Math.cos(ang) * bl, y: p.y + Math.sin(ang) * bl };
    pts.push(p);
  }
  return pts;
}

export function chainCount(dist, bl) {
  return Math.min(200, Math.max(1, Math.round(dist / (bl * Math.cos(30 * DEG)))));
}

// choose the zigzag phase so the chain continues an existing bond nicely
export function chainFirstSign(doc, aid, dirAngle) {
  if (aid == null) return -1;
  const a = doc.atoms.get(aid);
  const nb = doc.neighbors(aid);
  if (nb.length !== 1) return -1;
  const N = nb[0].atom;
  const prev = Math.atan2(a.y - N.y, a.x - N.x);
  // first bond should turn away from the previous bond direction
  const dPlus = Math.abs(normAngle(dirAngle + 30 * DEG - prev));
  const dMinus = Math.abs(normAngle(dirAngle - 30 * DEG - prev));
  return dPlus > dMinus ? 1 : -1;
}

// ------------------------------------------------------------------
// rings

export function circumradius(n, bl) { return bl / (2 * Math.sin(Math.PI / n)); }
export function apothem(n, bl) { return bl / (2 * Math.tan(Math.PI / n)); }

export function defaultRingStart(n) {
  if (n === 4) return -45 * DEG;
  if (n === 8) return -67.5 * DEG;
  return -90 * DEG;
}

export function ringAt(center, n, bl, start = defaultRingStart(n)) {
  const R = circumradius(n, bl);
  const pts = [];
  for (let k = 0; k < n; k++) {
    const ang = start + (k * TAU) / n;
    pts.push({ x: center.x + Math.cos(ang) * R, y: center.y + Math.sin(ang) * R });
  }
  return pts;
}

function crowding(doc, c, r, exclude) {
  let s = 0;
  for (const a of doc.atoms.values()) {
    if (exclude.has(a.id)) continue;
    const d = Math.hypot(a.x - c.x, a.y - c.y);
    if (d < r * 1.25) s += 1 + (r * 1.25 - d) / r;
  }
  return s;
}

// ring of size n fused onto bond (A,B); returns ordered points starting at A then B
export function ringOnBond(doc, bond, n, preferSide = 0) {
  const A = doc.atoms.get(bond.a), B = doc.atoms.get(bond.b);
  const bl = v.dist(A, B);
  const mid = v.mid(A, B);
  const nrm = v.perp(v.norm(v.sub(B, A)));
  const ap = apothem(n, bl);
  const c1 = v.add(mid, v.mul(nrm, ap)), c2 = v.sub(mid, v.mul(nrm, ap));
  const ex = new Set([A.id, B.id]);
  let center;
  if (preferSide) center = preferSide > 0 ? c1 : c2;
  else {
    const s1 = crowding(doc, c1, circumradius(n, bl), ex), s2 = crowding(doc, c2, circumradius(n, bl), ex);
    center = s1 <= s2 ? c1 : c2;
  }
  return polygonThrough(center, A, B, n);
}

// regular polygon with given centre whose first two vertices are A then B
export function polygonThrough(center, A, B, n) {
  const a0 = Math.atan2(A.y - center.y, A.x - center.x);
  const a1 = Math.atan2(B.y - center.y, B.x - center.x);
  const step = normAngle(a1 - a0) >= 0 ? TAU / n : -TAU / n;
  const R = v.dist(center, A);
  const pts = [];
  for (let k = 0; k < n; k++) pts.push({ x: center.x + Math.cos(a0 + k * step) * R, y: center.y + Math.sin(a0 + k * step) * R });
  return pts;
}

// ring of size n containing atom A, pointing away from its substituents
export function ringOnAtom(doc, aid, n, bl, dir = freeDirection(doc, aid)) {
  const A = doc.atoms.get(aid);
  const R = circumradius(n, bl);
  const center = v.add(A, v.mul(dir, R));
  const a0 = Math.atan2(A.y - center.y, A.x - center.x);
  const pts = [];
  for (let k = 0; k < n; k++) pts.push({ x: center.x + Math.cos(a0 + (k * TAU) / n) * R, y: center.y + Math.sin(a0 + (k * TAU) / n) * R });
  return pts;
}

// ------------------------------------------------------------------
// generic templates: tpl = {atoms:[{el,charge,x,y,label?}], bonds:[{a,b,order,stereo}], attach, attachBond:[i,j]}
// template coordinates use bond length 1.

export function tplCentroid(tpl) {
  let x = 0, y = 0;
  for (const a of tpl.atoms) { x += a.x; y += a.y; }
  return { x: x / tpl.atoms.length, y: y / tpl.atoms.length };
}

export function transformTpl(tpl, bl, rot, tx, ty, mirror = false) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return tpl.atoms.map((a) => {
    const x0 = a.x * bl, y0 = (mirror ? -a.y : a.y) * bl;
    return { x: x0 * c - y0 * s + tx, y: x0 * s + y0 * c + ty };
  });
}

export function tplOnEmpty(tpl, p, bl, rot = 0) {
  const cen = tplCentroid(tpl);
  const pts = transformTpl(tpl, bl, rot, 0, 0);
  const cc = { x: cen.x * bl * Math.cos(rot) - cen.y * bl * Math.sin(rot), y: cen.x * bl * Math.sin(rot) + cen.y * bl * Math.cos(rot) };
  return pts.map((q) => ({ x: q.x - cc.x + p.x, y: q.y - cc.y + p.y }));
}

// template placed with its attach atom on `anchor`, body pointing along `dir`.
// With ctx = {doc, from} (the atom it is bonded to) or {doc, at} (the atom the
// attach atom replaces), a turned or mirrored placement is used when the plain
// one would put template atoms on or next to existing atoms – e.g. a template
// whose attach atom is drawn inside it.
export function tplAlongDirection(tpl, anchor, dir, bl, mirror = false, ctx = null) {
  const ai = tpl.attach || 0;
  const att = tpl.atoms[ai];
  const cen = tplCentroid(tpl);
  const place = (rot, m) => {
    const pts = transformTpl(tpl, bl, rot, 0, 0, m);
    const ap = pts[ai];
    return pts.map((q) => ({ x: q.x - ap.x + anchor.x, y: q.y - ap.y + anchor.y }));
  };
  const baseRot = (m) => {
    const tv = { x: cen.x - att.x, y: (m ? -1 : 1) * (cen.y - att.y) };
    return Math.atan2(dir.y, dir.x) - Math.atan2(tv.y, tv.x);
  };
  // the result says whether it is the mirror image (wedges must then swap)
  const first = Object.assign(place(baseRot(mirror), mirror), { mirrored: mirror });
  const doc = ctx?.doc;
  if (!doc || tpl.atoms.length < 2) return first;
  const ext = Math.max(...tpl.atoms.map((a) => Math.hypot(a.x - att.x, a.y - att.y))) * bl + bl * 2;
  const near = [];
  for (const a of doc.atoms.values()) if (Math.hypot(a.x - anchor.x, a.y - anchor.y) < ext) near.push(a);
  const from = ctx.from != null ? doc.atoms.get(ctx.from) : null;
  const tol = bl * MERGE_TOL;
  const cost = (pts) => {
    let c = 0;
    pts.forEach((q, k) => {
      if (k === ai) return;
      for (const a of near) {
        if (a.id === ctx.at) continue;
        const d = Math.hypot(a.x - q.x, a.y - q.y);
        if (d < tol) c += 100; // would be merged into the existing atom
        else if (d < bl) c += ((bl - d) / bl) ** 2 * 10;
      }
      if (from) { // the new bond must not run through the template
        const ex = anchor.x - from.x, ey = anchor.y - from.y;
        const t = Math.max(0, Math.min(1, ((q.x - from.x) * ex + (q.y - from.y) * ey) / (ex * ex + ey * ey || 1)));
        if (Math.hypot(from.x + ex * t - q.x, from.y + ey * t - q.y) < bl * 0.35) c += 20;
      }
    });
    return c;
  };
  let best = first, bc = cost(first);
  if (bc < 0.5) return first;
  // turn in 15° steps either way, then try the mirror image; small turns first
  for (let k = 1; k <= 24 && bc > 0; k++) {
    const dk = (k % 2 ? 1 : -1) * Math.ceil(k / 2);
    for (const m of [mirror, !mirror]) {
      const pts = place(baseRot(m) + (dk * Math.PI) / 12, m);
      const c = cost(pts) + Math.abs(dk) * 0.05 + (m !== mirror ? 0.3 : 0);
      if (c < bc) { bc = c; best = Object.assign(pts, { mirrored: m }); }
    }
  }
  return best;
}

// ring bonds of a template: bonds whose two atoms stay connected without them
export function tplRingBonds(tpl) {
  if (tpl._ringBonds) return tpl._ringBonds;
  const nb = tpl.atoms.map(() => []);
  tpl.bonds.forEach((b) => { nb[b.a].push(b.b); nb[b.b].push(b.a); });
  const inRing = (x, y) => {
    const seen = new Set([x]);
    const st = [x];
    while (st.length) {
      const u = st.pop();
      for (const w of nb[u]) {
        if ((u === x && w === y) || (u === y && w === x)) continue;
        if (w === y) return true;
        if (!seen.has(w)) { seen.add(w); st.push(w); }
      }
    }
    return false;
  };
  const out = tpl.bonds.filter((b) => inRing(b.a, b.b)).map((b) => ({ a: b.a, b: b.b, peripheral: nb[b.a].length === 2 && nb[b.b].length === 2 }));
  Object.defineProperty(tpl, '_ringBonds', { value: out, enumerable: false, configurable: true });
  return out;
}

// A template atom can take the place of an existing atom when it is plain
// carbon (the existing atom stays as it is, as with the ring tools) or the very
// same atom; anything else would silently drop the template's heteroatom,
// charge, isotope, radical or fixed hydrogen count.
export function tplAtomPlain(ta) {
  return (ta.el || 'C') === 'C' && !ta.charge && !ta.iso && !ta.label && !ta.rad && ta.hc == null;
}
export function tplAtomFits(ta, a) {
  if (tplAtomPlain(ta)) return true;
  return (ta.el || 'C') === a.el && (ta.charge || 0) === (a.charge || 0) && (ta.iso || 0) === (a.iso || 0)
    && (ta.label || null) === (a.label || null) && (ta.rad || 0) === (a.rad || 0) && (ta.hc ?? null) === (a.hc ?? null)
    && (ta.nick === a.nick || JSON.stringify(ta.nick) === JSON.stringify(a.nick));
}

// What a saved template keeps of an atom beside its element, charge and place,
// and the fills and circles of its rings.
export function dressTplAtom(at, ta) {
  for (const k of ['label', 'iso', 'rad', 'cshow', 'nick', 'lp', 'color', 'hl']) if (ta[k]) at[k] = ta[k];
  if (ta.hc != null) at.hc = ta.hc;
  if (ta.hc>0 && ta.valenceH===ta.hc) at.valenceH=ta.hc;
}
export function dressTplRings(doc, tpl, map) {
  for (const r of tpl.rings || []) {
    const atoms = r.atoms.map((i) => map[i]);
    if (!ringObject(doc, atoms)) doc.addGraphic('ring', { ...r, atoms });
  }
}

// Fuse a ring template onto an existing bond. Uses the template's own fusion
// edge when its atoms fit the bond's atoms, otherwise another outer ring edge
// that fits; null when there is none (chain templates have no ring edge).
// Placements where another template atom would land on an existing atom of a
// different kind are skipped too, as merging would drop one of them.
export function tplOnBond(doc, tpl, bond, bl, preferSide = 0) {
  if (tpl.fuse === false) return null; // cages: drawn overlapping when fused
  const A = doc.atoms.get(bond.a), B = doc.atoms.get(bond.b);
  const [di, dj] = tpl.attachBond || [0, 1];
  const isDef = (e) => (e.a === di && e.b === dj) || (e.a === dj && e.b === di);
  // the template's own edge, or edges between two ring atoms with one free
  // valence (sharing an inner edge would give the shared atoms too many bonds)
  const edges = tplRingBonds(tpl).filter((e) => isDef(e) || e.peripheral).sort((e, f) => isDef(f) - isDef(e));
  if (!edges.length) return null;
  const ex = new Set([A.id, B.id]);
  const real = v.dist(A, B);
  const tol = bl * MERGE_TOL;
  // existing atoms the template could reach: within its extent of the bond
  const tc = tplCentroid(tpl);
  const ext = Math.max(...tpl.atoms.map((a) => Math.hypot(a.x - tc.x, a.y - tc.y))) * 2;
  const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  let best = null, bestScore = Infinity;
  for (const e of edges) {
    const i = isDef(e) ? di : e.a, j = isDef(e) ? dj : e.b;
    const penalty = isDef(e) ? 0 : 1.5;
    const ti = tpl.atoms[i], tj = tpl.atoms[j];
    const tlen = Math.hypot(tj.x - ti.x, tj.y - ti.y) || 1;
    const scale = real / tlen;
    const reach = ext * scale + real + bl * 1.6;
    const near = [];
    for (const a of doc.atoms.values()) if (!ex.has(a.id) && Math.hypot(a.x - mid.x, a.y - mid.y) < reach) near.push(a);
    for (const mirror of [false, true]) {
      for (const [P, Q] of [[A, B], [B, A]]) {
        if (!tplAtomFits(ti, P) || !tplAtomFits(tj, Q)) continue;
        const yi = mirror ? -ti.y : ti.y, yj = mirror ? -tj.y : tj.y;
        const tang = Math.atan2(yj - yi, tj.x - ti.x);
        const rot = Math.atan2(Q.y - P.y, Q.x - P.x) - tang;
        const pts = transformTpl(tpl, scale, rot, 0, 0, mirror);
        const off = { x: P.x - pts[i].x, y: P.y - pts[i].y };
        const placed = pts.map((q) => ({ x: q.x + off.x, y: q.y + off.y }));
        // score: clashes with existing atoms (excluding the shared bond)
        let score = penalty, clash = false;
        const cen = placed.reduce((s, q) => ({ x: s.x + q.x / placed.length, y: s.y + q.y / placed.length }), { x: 0, y: 0 });
        if (preferSide && v.cross(v.sub(B,A),v.sub(cen,A))*preferSide < -1e-8) continue;
        const r = bl * 1.2 * 1.25;
        for (const a of near) {
          const d = Math.hypot(a.x - cen.x, a.y - cen.y);
          if (d < r) score += (1 + (r - d) / (bl * 1.2)) * 3;
        }
        placed.forEach((q, k) => {
          if (k === i || k === j || clash) return;
          for (const a of near) {
            const d = Math.hypot(a.x - q.x, a.y - q.y);
            if (d < tol && !tplAtomFits(tpl.atoms[k], a)) { clash = true; return; }
            if (d < bl * 0.5) score += 2;
          }
        });
        if (clash) continue;
        if (score < bestScore) { bestScore = score; best = { pts: placed, map: { [i]: P.id, [j]: Q.id }, mirror }; }
      }
    }
  }
  return best;
}

// whether clicking the template onto a bond can fuse it at all (it has a ring
// edge to share); 'chain' / 'cage' tell why not
export function tplFusion(tpl) {
  if (tpl.fuse === false) return 'cage';
  const [di, dj] = tpl.attachBond || [0, 1];
  const ok = tplRingBonds(tpl).some((e) => e.peripheral || (e.a === di && e.b === dj) || (e.a === dj && e.b === di));
  if (ok) return 'ring';
  return tplRingBonds(tpl).length ? 'cage' : 'chain';
}

// ------------------------------------------------------------------
// merge placed template atoms into the document
// placed: [{x,y}] parallel to tpl.atoms; forced: {tplIndex: docAtomId}
export function mergeTemplate(doc, tpl, placed, forced = {}, opts = {}) {
  const bl = opts.bondLength || 14.4;
  const tol = bl * MERGE_TOL;
  const map = [];
  const created = new Set();
  let unmerged = 0;
  const existingIds = new Set(doc.atoms.keys());
  const preDouble = new Set();
  for (const b of doc.bonds.values()) if (b.order === 2) preDouble.add(b.id);
  tpl.atoms.forEach((ta, k) => {
    if (forced[k] != null) { map[k] = forced[k]; return; }
    const p = placed[k];
    let hit = null, hd = tol;
    for (const id of existingIds) {
      const a = doc.atoms.get(id);
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      if (d < hd) { hd = d; hit = a; }
    }
    if (hit && tplAtomFits(ta, hit)) { map[k] = hit.id; return; }
    // a heteroatom (charge, isotope…) landing on a different atom is kept as
    // its own atom rather than merged away; the caller reports it
    if (hit) unmerged++;
    const at = doc.addAtom(p.x, p.y, { el: ta.el || 'C', charge: ta.charge || 0 });
    dressTplAtom(at, ta);
    if (opts.sid) at.sid = opts.sid;
    map[k] = at.id;
    created.add(at.id);
  });
  const newBonds = [];
  for (const tb of tpl.bonds) {
    const A = map[tb.a], B = map[tb.b];
    if (A == null || B == null || A === B) continue;
    const ex = doc.bondBetween(A, B);
    if (ex) { newBonds.push({ bond: ex, tplBond: tb, existed: true }); continue; }
    // a mirrored drawing shows the same molecule only with wedges swapped
    const stereo = opts.mirror ? ({ wedge: 'hashw', hashw: 'wedge' }[tb.stereo] || tb.stereo) : tb.stereo;
    const bd = doc.addBond(A, B, { order: opts.saturate ? 1 : tb.order || 1, stereo: stereo || '' });
    if (bd && opts.sid) bd.sid = opts.sid;
    if (bd && tb.dbl) bd.dbl = opts.mirror ? ({ left: 'right', right: 'left' }[tb.dbl] || tb.dbl) : tb.dbl;
    if (bd && tb.color) bd.color = tb.color;
    if (bd && tb.hl) bd.hl = tb.hl;
    if (bd && tb.ends) for (const [k, place, along] of tb.ends) setEnd(bd, map[k], place, along);
    if (bd) takeFreePlace(doc, bd, [A, B].filter((id) => existingIds.has(id)));
    if (bd) newBonds.push({ bond: bd, tplBond: tb, existed: false });
  }
  if (opts.kekuleRing) applyKekuleRing(doc, map, opts.kekuleRing);
  else if (!opts.saturate) {
    const shares = map.some((id) => existingIds.has(id));
    if (!(shares && tpl.bonds.some((b) => b.order === 2) && rekekulizeMerged(doc, tpl, map, preDouble))) fixDoubleBondClashes(doc, newBonds);
  }
  dressTplRings(doc, tpl, map);
  return { map, created: [...created], bonds: newBonds.map((x) => x.bond.id), unmerged };
}

// A template fused onto existing atoms can leave ring atoms with two double
// bonds or none (benzo-fused NDI, BODIPY on a ring…). Redistribute the ring
// double bonds of the merged π-system as one Kekulé structure, keeping existing
// double bonds where possible. Returns false if no Kekulé structure exists.
function rekekulizeMerged(doc, tpl, map, preDouble) {
  const region = new Set();
  for (const id of map) if (id != null && !region.has(id)) for (const a of doc.fragmentOf(id)) region.add(a);
  if (region.size > 600) return false;
  const inRing = (b) => {
    const seen = new Set([b.a]); const st = [b.a];
    while (st.length) {
      const u = st.pop();
      for (const bid of doc.bondIdsOf(u)) {
        if (bid === b.id) continue;
        const o = doc.bonds.get(bid); const w = o.a === u ? o.b : o.a;
        if (w === b.b) return true;
        if (!seen.has(w)) { seen.add(w); st.push(w); }
      }
    }
    return false;
  };
  const tplDouble = new Set();
  for (const tb of tpl.bonds) if (tb.order === 2) { const bd = doc.bondBetween(map[tb.a], map[tb.b]); if (bd) tplDouble.add(bd.id); }
  const ringBonds = [];
  for (const b of doc.bonds.values()) if (region.has(b.a) && b.order <= 2 && !b.stereo && inRing(b)) ringBonds.push(b);
  const ringIds = new Set(ringBonds.map((b) => b.id));
  const pi = new Set();
  for (const b of ringBonds) if (preDouble.has(b.id) || tplDouble.has(b.id)) { pi.add(b.a); pi.add(b.b); }
  for (const id of [...pi]) {
    for (const bid of doc.bondIdsOf(id)) { const b = doc.bonds.get(bid); if (!ringIds.has(bid) && (b.order === 2 || b.order === 3)) { pi.delete(id); break; } }
  }
  if (!pi.size) return false;
  const cand = new Map([...pi].map((i) => [i, []]));
  for (const b of ringBonds) if (pi.has(b.a) && pi.has(b.b)) { cand.get(b.a).push(b); cand.get(b.b).push(b); }
  const rank = (b) => (preDouble.has(b.id) ? 0 : tplDouble.has(b.id) ? 1 : 2);
  for (const l of cand.values()) l.sort((x, y) => rank(x) - rank(y));
  const matched = new Map();
  if (!perfectMatching([...pi], cand, matched)) return false;
  for (const l of cand.values()) for (const b of l) b.order = 1;
  for (const b of new Set(matched.values())) { if (b.order !== 2) { b.order = 2; b.dbl = 'auto'; } }
  for (const l of cand.values()) for (const b of l) if (b.order !== 2 && b.stereo === 'either') b.stereo = ''; // (cis / trans unknown: double bonds only)
  doc.touch();
  return true;
}

// benzene-like ring: assign alternating double bonds consistent with
// existing ones (greedy around the ring starting after a shared bond)
export function applyKekuleRing(doc, map, ringIdx) {
  const ring = ringIdx.map((k) => map[k]);
  const n = ring.length;
  const hasDouble = (aid) => doc.bondIdsOf(aid).some((bid) => [2, 3].includes(doc.bonds.get(bid).order));
  // start after a bond that existed before / already double
  let start = 0;
  for (let k = 0; k < n; k++) {
    const b = doc.bondBetween(ring[k], ring[(k + 1) % n]);
    if (b && b.order === 2) { start = (k + 1) % n; break; }
  }
  const ringBonds = [];
  for (let k = 0; k < n; k++) ringBonds.push(doc.bondBetween(ring[(start + k) % n], ring[(start + k + 1) % n]));
  for (const b of ringBonds) {
    if (!b || b.order !== 1 || b.stereo) continue;
    if (!hasDouble(b.a) && !hasDouble(b.b)) b.order = 2;
  }
  doc.touch();
}

// a merged template must not give an atom two double bonds from different sources
// (its own sulfonyl, azide or allene has two at one atom)
function fixDoubleBondClashes(doc, newBonds) {
  const own = new Set(newBonds.filter((x) => !x.existed).map((x) => x.bond.id));
  for (const { bond, existed } of newBonds) {
    if (existed || bond.order !== 2) continue;
    for (const end of [bond.a, bond.b]) {
      const others = doc.bondIdsOf(end).map((id) => doc.bonds.get(id)).filter((b) => !own.has(b.id) && (b.order === 2 || b.order === 3));
      if (others.length) { bond.order = 1; if (bond.stereo === 'either') bond.stereo = ''; break; }
    }
  }
  doc.touch();
}
