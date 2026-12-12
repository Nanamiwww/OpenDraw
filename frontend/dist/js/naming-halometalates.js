// Additive nomenclature (IUPAC Red Book IR-9). Anionic halogen complexes
// use the explicit single-bond Lewis graph, including the centre's charge.
// Each pair is [number of halide ligands, formal oxidation state].
// Neither the number of bonds alone nor an uncharged metal proves a match.
const metals = new Map([
  ['Cu','cuprate','铜',2,1,4,2], ['Ag','argentate','银',2,1],
  ['Au','aurate','金',2,1,4,3], ['Zn','zincate','锌',4,2],
  ['Cd','cadmate','镉',4,2], ['Hg','mercurate','汞',4,2],
  ['Al','aluminate','铝',4,3,6,3], ['Ga','gallate','镓',4,3,6,3],
  ['In','indate','铟',4,3,6,3], ['Ni','nickelate','镍',4,2],
  ['Pd','palladate','钯',4,2,6,4], ['Pt','platinate','铂',4,2,6,4],
  ['Fe','ferrate','铁',4,2,4,3,6,3], ['Co','cobaltate','钴',4,2,6,3],
  ['Rh','rhodate','铑',6,3], ['Ir','iridate','铱',6,3,6,4],
  ['Cr','chromate','铬',6,3], ['Mn','manganate','锰',4,2],
  ['Ru','ruthenate','钌',6,3,6,4], ['Os','osmate','锇',6,4],
  ['Ti','titanate','钛',6,4], ['Zr','zirconate','锆',6,4],
  ['Hf','hafnate','铪',6,4], ['Sn','stannate','锡',6,4],
  ['Pb','plumbate','铅',4,2,6,4], ['Bi','bismuthate','铋',6,3],
].map(([metal,en,zh,...pairs])=>[metal,{en,zh,sites:Array.from({length:pairs.length/2},
  (_,i)=>({count:pairs[2*i],oxidation:pairs[2*i+1]}))}]));
const roman=['','I','II','III','IV'];
const halides = new Map([['F', ['fluorido', '氟']], ['Cl', ['chlorido', '氯']],
  ['Br', ['bromido', '溴']], ['I', ['iodido', '碘']]]);

export function halometalateElements(atoms) {
  if (![3,5,7].includes(atoms.length)) return false;
  const centres = atoms.filter(a => metals.has(a.el));
  if (centres.length !== 1 || !metals.get(centres[0].el).sites.some(x=>x.count===atoms.length-1)) return false;
  return atoms.every(a => a === centres[0] || halides.has(a.el));
}

export function halometalate(graph, refuse) {
  const { at } = graph;
  if (!halometalateElements(at)) return null;
  const i = at.findIndex(a => metals.has(a.el)), centre = at[i], spec = metals.get(centre.el);
  const n=at.length-1, charge=centre.charge, oxidation=charge+n;
  if (centre.nb.length!==n || !spec.sites.some(x=>x.count===n && x.oxidation===oxidation)) return null;
  if (!centre.nb.every(({ to, o }) => {
    const atom = at[to];
    return o === 1 && atom.charge === 0 && atom.nb.length === 1 && atom.nb[0].to === i;
  })) return null;
  if (graph.units || graph.unknownStereo || graph.squarePlanar || graph.cipA?.size || graph.cipB?.size ||
      at.some(a=>a.h || a.iso || a.rad || Object.keys(a.hiso||{}).length))
    refuse('暂不支持标注构型、核素或带氢的卤合金属酸根');
  const counts = new Map();
  for (const {to} of centre.nb) {
    const el = at[to].el;
    counts.set(el, (counts.get(el) || 0) + 1);
  }
  // Br, Cl, F, I sort identically by their element symbols (Chinese
  // ligand order) and by their English additive ligand names.
  const ordered = [...counts].sort(([a], [b]) => a.localeCompare(b, 'en'));
  const english = ordered.map(([el, k]) => ['', '', 'di', 'tri', 'tetra','penta','hexa'][k] + halides.get(el)[0]).join('');
  const chinese = ordered.map(([el, k]) => ['', '', '二', '三', '四','五','六'][k] + halides.get(el)[1]).join('·');
  return {
    en: english + spec.en + '(' + roman[oxidation] + ')',
    zh: chinese + '合' + spec.zh + '(' + roman[oxidation] + ')酸',
    style: 'ate', charge, inorganic: true, halometalate: true,
  };
}
