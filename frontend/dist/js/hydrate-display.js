// Only for a new name lookup. Keep the host and each declared solvent
// editable. Never repack an opened document or a supplied MOL/SDF.
import { SOLVATE_FIELD, MAX_SOLVATE_COMPONENTS, parseSolvate } from './solvate.js';
import { composition, displayFormula } from './chem.js';
import { buildScene } from './render.js';
import { atomsBox } from './arrange.js';
import { namingInput } from './namer.js';
import { solventForComponent } from './naming.js';

export function solvateParts(doc, ids, field) {
  const declared = field?.[0] === SOLVATE_FIELD && parseSolvate(field[1]);
  if (!declared) return;
  const parts = doc.fragments(ids);
  if (parts.length < 2 || parts.length > MAX_SOLVATE_COMPONENTS) return;
  const {hosts, solvents} = declared;
  const host = [], blocks = solvents.map(term => ({...term, entries:[]}));
  const hydrate = blocks.length === 1 && blocks[0].solvent === 'water';
  for (const part of parts) {
    const comp = composition(doc, part);
    const formula = displayFormula(comp);
    const entry = { part, comp, formula, charge: comp.charge };
    let slot;
    if (hydrate) {
      if (formula === 'H2O' && part.length === 1) slot = blocks[0];
    } else if (!entry.charge && !part.some(id => doc.atoms.get(id)?.mdlRelative)) {
      // Isomers can share a formula (e.g. ethanol and dimethyl ether).
      // Use the same bond, isotope and atom checks as forward naming.
      const {input} = namingInput(doc,part,{record:true});
      if (input) slot = solventForComponent(input, blocks);
    }
    if (slot) slot.entries.push(entry);
    else host.push(entry);
  }
  if (!host.length || host.length % hosts || blocks.some(b => b.entries.length !== b.count)) return;
  return { host, hosts, blocks };
}

export function arrangeHydrate(doc, ids, field) {
  const parts = solvateParts(doc, ids, field);
  if (!parts) return;
  const { host, blocks } = parts;

  // Size the rows from the actual label ink, including sub/superscripts.
  const atoms = new Set(ids), bonds = new Set();
  for (const id of atoms) for (const bid of doc.bondIdsOf(id)) {
    const b = doc.bonds.get(bid);
    if (!atoms.has(b.a) || !atoms.has(b.b)) return;
    bonds.add(bid);
  }
  const scene = buildScene(doc, { only: { atoms, bonds, texts: new Set(), arrows: new Set(), graphics: new Set() } });
  const bl = doc.style.bondLength;
  for (const entry of [...host, ...blocks.flatMap(b => b.entries)]) {
    const {x1,y1,x2,y2} = atomsBox(doc, scene, entry.part);
    Object.assign(entry, { w:x2-x1, h:y2-y1, x:(x1+x2)/2, y:(y1+y2)/2 });
  }

  // A compact column for repeated monatomic ions, then one block per
  // declared solvent. Stable sorting leaves equivalent units in the original order.
  const groups = [];
  host.sort((a,b) => Math.sign(b.charge) - Math.sign(a.charge));
  for (const entry of host) {
    const group = groups.find(g => g[0].formula === entry.formula &&
      g[0].charge === entry.charge && g[0].part.length === entry.part.length);
    if (group) group.push(entry);
    else groups.push([entry]);
  }
  let left = 0;
  function block(entries, rows) {
    const cols = Math.ceil(entries.length/rows);
    const w = Math.max(...entries.map(e => e.w)), h = Math.max(...entries.map(e => e.h));
    const dx = w + .58*bl, dy = h + .48*bl;
    const width = w + (cols-1)*dx;
    // Fill the middle before the outside rows (ten waters form 3,4,3).
    const extra = entries.length % rows;
    const first = Math.floor((rows-extra)/2);
    for (let r=0, i=0; r<rows; r++) {
      const n = Math.floor(entries.length/rows) + Number(r >= first && r < first+extra);
      for (let j=0; j<n; j++,i++) {
        const e = entries[i];
        const tx = left + width/2 + (j-(n-1)/2)*dx - e.x;
        const ty = (r-(rows-1)/2)*dy - e.y;
        for (const id of e.part) {
          const a = doc.atoms.get(id);
          a.x += tx;
          a.y += ty;
        }
      }
    }
    left += width + .78*bl;
  }
  for (const group of groups) {
    if (group[0].part.length === 1) block(group, Math.min(3,group.length));
    // A fractional hydrate can contain four or six large counterions.
    // Two rows keep their stereo labels legible in the name preview.
    else if (group.length >= 4) block(group, Math.ceil(group.length / 3));
    else for (const entry of group) block([entry], 1);
  }
  left += .42*bl;
  for (const {entries} of blocks) block(entries, Math.max(1,Math.round(Math.sqrt(entries.length*.8))));
  doc.touchGeometry();
  return parts;
}
