// Additive nomenclature (IUPAC Red Book IR-9). Anionic halogen complexes
// use the explicit single-bond Lewis graph, including the centre's charge.
const metals = new Map([
  ['Cu', { count: 2, oxidation: 1, roman: 'I', en: 'cuprate', zh: '铜' }],
  ['Ag', { count: 2, oxidation: 1, roman: 'I', en: 'argentate', zh: '银' }],
  ['Zn', { count: 4, oxidation: 2, roman: 'II', en: 'zincate', zh: '锌' }],
  ['Al', { count: 4, oxidation: 3, roman: 'III', en: 'aluminate', zh: '铝' }],
]);
const halides = new Map([['F', ['fluorido', '氟']], ['Cl', ['chlorido', '氯']],
  ['Br', ['bromido', '溴']], ['I', ['iodido', '碘']]]);

export function halometalateElements(atoms) {
  if (atoms.length !== 3 && atoms.length !== 5) return false;
  const centres = atoms.filter(a => metals.has(a.el));
  if (centres.length !== 1 || metals.get(centres[0].el).count !== atoms.length - 1) return false;
  return atoms.every(a => a === centres[0] || halides.has(a.el));
}

export function halometalate(graph, refuse) {
  const { at } = graph;
  if (!halometalateElements(at)) return null;
  const i = at.findIndex(a => metals.has(a.el)), centre = at[i], spec = metals.get(centre.el);
  const n = spec.count, charge = spec.oxidation - n;
  if (at.length !== n + 1 || centre.nb.length !== n || centre.charge !== charge) return null;
  if (!centre.nb.every(({ to, o }) => {
    const atom = at[to];
    return o === 1 && atom.charge === 0 && atom.nb.length === 1 && atom.nb[0].to === i;
  })) return null;
  if (graph.units || graph.unknownStereo || at.some(a => a.h || a.iso || a.rad))
    refuse('暂不支持标注构型、核素或带氢的卤合金属酸根');
  const counts = new Map();
  for (const {to} of centre.nb) {
    const el = at[to].el;
    counts.set(el, (counts.get(el) || 0) + 1);
  }
  // Br, Cl, F, I sort identically by their element symbols (Chinese
  // ligand order) and by their English additive ligand names.
  const ordered = [...counts].sort(([a], [b]) => a.localeCompare(b, 'en'));
  const english = ordered.map(([el, k]) => ['', '', 'di', 'tri', 'tetra'][k] + halides.get(el)[0]).join('');
  const chinese = ordered.map(([el, k]) => ['', '', '二', '三', '四'][k] + halides.get(el)[1]).join('·');
  return {
    en: english + spec.en + '(' + spec.roman + ')',
    zh: chinese + '合' + spec.zh + '(' + spec.roman + ')酸',
    style: 'ate', charge, inorganic: true, halometalate: true,
  };
}
