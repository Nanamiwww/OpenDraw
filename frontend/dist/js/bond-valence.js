// MOL type 9 is a donor-to-acceptor bond. Only the acceptor gains a
// valence contribution; the donor keeps its hydrogens and ordinary valence.
export function bondValenceAt(bond, atom) {
  return bond.order === 9 ? Number(bond.b === atom) : (bond.order || 1);
}

export function isNeutralBoronAdductBond(bond, donor, acceptor) {
  return bond.order===9 && acceptor?.el==='B' && !acceptor.charge && !acceptor.rad &&
    ['N','O','P','S'].includes(donor?.el) && !donor.charge && !donor.rad;
}

export function bondValenceSums(graph) {
  const sums = graph.atoms.map(() => 0);
  for (const bond of graph.bonds) {
    sums[bond.a] += bondValenceAt(bond, bond.a);
    sums[bond.b] += bondValenceAt(bond, bond.b);
  }
  return sums;
}
