// CCS 2017 §6.3.1.1, pp. 185–186. A heteroatom in a different ring of
// a fused system does not make a benzenoid OH an aliphatic alcohol.
// Test the attachment carbon and its own cycle. In fused Kekulé forms
// a junction carbon's pi partner may be in the neighbouring ring.
export function benzenoidSite(at,site,allowed) {
  const path=[site];
  const carbon=i=>at[i]?.el==='C' && !at[i].charge && (!allowed || allowed.has(i)) &&
    at[i].nb.some(b=>b.o===2 && ['C','N'].includes(at[b.to].el) && (!allowed || allowed.has(b.to)));
  function walk(i) {
    if (path.length===6) return at[i].nb.some(b=>b.to===site && (b.o===1||b.o===2));
    for (const b of at[i].nb) {
      if (b.o!==1 && b.o!==2 || path.includes(b.to) || !carbon(b.to)) continue;
      path.push(b.to);
      if (walk(b.to)) return true;
      path.pop();
    }
    return false;
  }
  return carbon(site) && walk(site);
}
