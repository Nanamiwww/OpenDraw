// Labels with several bonds, such as CH2CH2O or Cys in a chain. A bond can say
// of the labelled atom at either end which atom of the label's definition it
// leads to, and how the text stands:
//   bond.ends = [[atom id, place in the definition, look], …]
//   look, a sum of: 1 the text runs along this bond, 2 it stays as typed, never
//   turned round, 4 the bond starts at the nearest character of the text
// Without it a bond leads to the first atom and starts there, and the text runs
// from the first atom to the others, or to the freer side.
const entry = (bond, id) => bond.ends?.find((e) => e[0] === id);

// ids: the two atoms of the bond
export function cleanEnds(list, ids) {
  if (!Array.isArray(list)) return undefined;
  const out = [];
  for (const e of list.slice(0, 4)) {
    if (!Array.isArray(e) || !ids.includes(e[0]) || out.some((x) => x[0] === e[0])) continue;
    const place = Number.isInteger(e[1]) && e[1] > 0 && e[1] < 200 ? e[1] : 0, look = Number.isInteger(e[2]) && e[2] > 0 && e[2] < 8 ? e[2] : 0;
    if (place || look) out.push([e[0], place, look]);
  }
  return out.length ? out : undefined;
}

export function setEnd(bond, id, place, look) {
  const ends = cleanEnds([...(bond.ends || []).filter((e) => e[0] !== id), [id, place, look]], [bond.a, bond.b]);
  if (ends) bond.ends = ends; else delete bond.ends;
}

// The place in the definition of `atom` that a bond leads to.
export function endPlace(bond, atom) {
  const k = bond.ends && atom.nick ? entry(bond, atom.id)?.[1] || 0 : 0;
  return k < (atom.nick?.atoms.length || 1) ? k : 0;
}

// The neighbour towards which the text of a label runs, when the drawing says
// so: in CH2CH2O the one at the oxygen.
export function textRunsTo(doc, atom) {
  const near = doc.neighbors(atom.id);
  let to = null, most = 0.2;
  const last = [];
  for (const { bond, atom: n } of near) {
    if (!bond.ends) continue;
    if (near.length > 1 && entry(bond, atom.id)?.[2] & 1) return n;
    const side = startsNear(bond, atom) ? (n.x - atom.x) / (Math.hypot(n.x - atom.x, n.y - atom.y) || 1) : 0;
    if (Math.abs(side) <= 0.2) continue;
    if (!endPlace(bond, atom)) last.push({ side, n });
    else if (Math.abs(side) > most) { most = Math.abs(side); to = n; }
  }
  // bonds that only start at the last letter tell it when they are on one side
  return to || (last.length && last.every((l) => l.side > 0 === last[0].side > 0) ? last[0].n : null);
}

// Is the text of a label to stay as it was typed?
export const textAsTyped = (doc, atom) => doc.bondIdsOf(atom.id).some((id) => entry(doc.bonds.get(id), atom.id)?.[2] & 2);

export const endLook = (bond, id) => (bond.ends && entry(bond, id)?.[2]) || 0;
// Does a bond start at the nearest character of a label, not at the first one?
export const startsNear = (bond, atom) => !!bond.ends && !!atom.label && (endPlace(bond, atom) > 0 || !!(endLook(bond, atom.id) & 4));

// A bond newly drawn to a label that has lost one takes the place left: the
// oxygen of CH2CH2O again, not the first carbon. ids: the labels to look at.
export function takeFreePlace(doc, bond, ids = [bond.a, bond.b]) {
  for (const id of ids) {
    const atom = doc.atoms.get(id), links = atom?.nick?.links;
    if (!links || entry(bond, id)) continue;
    const free = links.slice();
    for (const { bond: b } of doc.neighbors(id)) { const k = b === bond ? -1 : free.indexOf(endPlace(b, atom)); if (k >= 0) free.splice(k, 1); }
    if (free.length) setEnd(bond, id, Math.min(...free), 0);
  }
}

// The label of an atom has changed: what was said of the old one is void.
export function forgetEnds(doc, id) {
  for (const k of doc.bondIdsOf(id)) { const b = doc.bonds.get(k); if (b?.ends) setEnd(b, id, 0, 0); }
}
