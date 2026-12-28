// Shared with tools/nmr/context.mjs. Descriptors come from the solute
// alone, independent of solvent, spectrum acquisition or database IDs.
export function solventContext(g) {
  const atoms=g.nodes.filter(a=>a.z>1);
  const count=fn=>atoms.reduce((n,a)=>n+Number(fn(a)),0);
  const hydrogens=count(a=>a.h),carbons=count(a=>a.z===6);
  const exchange=count(a=>[7,8,16].includes(a.z)?a.h:0);
  const aromatic=count(a=>a.ar);
  const has=(a,z,order)=>a.nb.some(b=>g.nodes[b.to].z===z&&b.o===order);
  const values=[
    atoms.length,carbons,hydrogens,exchange,aromatic,
    count(a=>a.z===7),count(a=>a.z===8),count(a=>a.z===9),count(a=>a.z===16),
    count(a=>a.z===15),count(a=>[17,35,53].includes(a.z)),count(a=>a.q!==0),
    count(a=>a.z===7&&a.ar),count(a=>a.z===7&&a.h),count(a=>a.z===8&&a.h),
    count(a=>a.z===6&&has(a,8,2)),count(a=>a.z===6&&has(a,7,3)),
    count(a=>a.z===6&&a.h===3),count(a=>a.z===6&&a.h===2),
    count(a=>a.z===6&&a.ar?a.h:0),count(a=>a.minRing===5),count(a=>a.minRing===6),
    count(a=>a.z===6&&a.hyb===2),count(a=>a.z===6&&a.hyb===1),
    count(a=>a.z===6&&has(a,8,1)),count(a=>a.z===6&&has(a,7,1)),
    count(a=>a.ar&&a.z===6&&a.nb.some(b=>b.o===1&&g.nodes[b.to].z!==6)),
    count(a=>a.z===7&&a.nb.some(b=>has(g.nodes[b.to],8,2))),
    count(a=>a.z===6&&a.nb.some(b=>b.o===1&&g.nodes[b.to].ar)),
    Math.round(aromatic*100/atoms.length),Math.round(100*(atoms.length-carbons)/atoms.length)
  ];
  return {hydrogens,exchange,carbons,values};
}
