// The cut belongs to the exchange file, never to the user's drawing.
// An omitted external bond must not leave its port, hydrogen count or
// character offset behind. Some readers pair ports in physical file order.
import { Doc } from './model.js';
import { linkerText } from './abbrev.js';
import { endPlace, setEnd } from './label-ends.js';

function capLinker(doc, part, id, scene) {
  const atom = part.atoms.get(id), nick = atom.nick;
  if (!nick?.links || part.degree(id) !== 1 || doc.degree(id) !== 2 ||
      atom.hc != null || atom.rad || atom.iso || atom.charge ||
      doc.neighbors(id).some(n => n.bond.order !== 1)) return;
  // Only the exact formula of a simple saturated bridge can be rewritten.
  // Preserve arbitrary aliases, branched, charged or stereogenic groups.
  const pair = linkerText(nick);
  if (!pair || atom.label !== pair[0] || (nick.left && nick.left !== pair[1])) return;
  const { bond } = part.neighbors(id)[0], first = endPlace(bond, atom);
  if (!nick.links.includes(first) ||
      new Set(doc.neighbors(id).map(n => endPlace(n.bond, atom))).size !== 2) return;
  const shown = pair[first ? 1 : 0].match(/CH2|NH|O|S/g);
  const cap = { CH2: ['CH3', 'H3C'], NH: ['NH2', 'H2N'], O: ['OH', 'HO'], S: ['SH', 'HS'] }[shown.pop()];
  const label = shown.join('') + cap[0], left = cap[1] + shown.reverse().join('');
  const order = nick.atoms.map((_, i) => i);
  [order[0], order[first]] = [order[first], order[0]];
  const [, , , x, y] = nick.atoms[first], sign = first ? -1 : 1;
  const atoms = order.map(i => {
    const [el, q, iso, px, py] = nick.atoms[i];
    return [el, q, iso, 1 + sign * (px - x), sign * (py - y)];
  });
  const bonds = nick.bonds.map(([i, j, val]) => [order[i], order[j], val]);
  const g = scene.bondGeom.get(bond.id), at = g?.[bond.a === id ? 'a' : 'b'] || atom;
  part.atoms.set(id, { ...atom, x: at.x, y: at.y, label, nick: { atoms, bonds, left } });
  const copy = { ...bond };
  setEnd(copy, id, 0, 0);
  part.bonds.set(copy.id, copy);
}

export function exchangeSelection(doc, ids, scene) {
  if (!ids.size || ids.size === doc.atoms.size) return null;
  const cut = new Set();
  for (const id of ids) if (doc.neighbors(id).some(n => !ids.has(n.atom.id))) cut.add(id);
  if (!cut.size) return null;
  const part = new Doc();
  part.style = doc.style;
  part.styles = doc.styles;
  part.settings = doc.settings;
  for (const id of ids) {
    const a = doc.atoms.get(id);
    // Preserve manually set hydrogen counts, including explicit zero.
    const auto = cut.has(id) && a.hc != null && a.hc === a.cdAutoH;
    part.atoms.set(id, auto ? { ...a, hc: null, cdAutoH: undefined } : a);
  }
  for (const b of doc.bondsWithin(ids)) part.bonds.set(b.id, b);
  for (const id of cut) capLinker(doc, part, id, scene);
  return { part, cut };
}
