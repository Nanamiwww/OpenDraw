// Covalently drawn, neutral molecular reagents. A disconnected counterion,
// bridging ligand or coordination bond does not specify this connectivity.
const metal = {
  Li: ['lithium', '锂'], Mg: ['magnesium', '镁'], Zn: ['zinc', '锌'],
  Sn: ['stannane', '锡'],
};
const halide = {
  F: ['fluoride', '氟化'], Cl: ['chloride', '氯化'],
  Br: ['bromide', '溴化'], I: ['iodide', '碘化'],
};

export function nameCovalentReagent(G, lang, api) {
  const atoms = G.at;
  const centres = atoms.flatMap((a, i) => Object.hasOwn(metal, a.el) || a.el === 'Se' ? [i] : []);
  if (centres.length === 1 && Object.hasOwn(metal, atoms[centres[0]].el)) {
    const centre = atoms[centres[0]];
    if (!centre.charge && centre.nb.some(b => b.o === 1 && atoms[b.to].el === 'C') &&
        atoms.some(a => a.charge) && !atoms.some(a => a.nb.some(b => b.o === 9)))
      api.refuse('该共价有机金属试剂的配体含形式电荷，暂不支持此类结构的命名');
  }
  if (!centres.length || centres.length > 2 || G.squarePlanar || G.unknownStereo ||
      G.cipA.size || G.cipB.size || atoms.some(a => a.charge || a.rad || a.iso ||
        Object.keys(a.hiso || {}).length || a.nb.some(b => b.o === 9))) return null;

  const first = atoms[centres[0]], el = first.el;
  if (centres.some(i => atoms[i].el !== el || atoms[i].h ||
      atoms[i].nb.some(b => b.o !== 1))) return null;
  const selenium = el === 'Se';
  const count = {Li:1, Mg:2, Zn:2, Sn:4, Se:2}[el];
  if (centres.some(i => atoms[i].nb.length !== count) ||
      (centres.length === 2 && (!selenium || !first.nb.some(b => b.to === centres[1])))) return null;

  const covered = new Set(centres), arms = [];
  let halogen;
  for (const centre of centres) {
    for (const {to} of atoms[centre].nb) {
      if (centres.includes(to)) continue;
      const end = atoms[to];
      if (Object.hasOwn(halide, end.el) && el === 'Mg' && !halogen && end.nb.length === 1 && !end.h) {
        halogen = halide[end.el];
        covered.add(to);
      } else if (end.el === 'C') {
        arms.push({root:to, centre});
      } else return null;
    }
  }
  if (!arms.length) return null;
  const subs = [];
  for (const {root, centre} of arms) {
    const sub = api.sub(G, root, centre);
    if (sub.atoms.some(i => covered.has(i))) return null;
    for (const i of sub.atoms) covered.add(i);
    subs.push(sub);
  }
  // Symmetrical divalent and tetravalent derivatives only. Distinct arms
  // may have distinct names even if their elemental formula is identical.
  if (covered.size !== atoms.length || subs.some(s => s.en !== subs[0].en)) return null;
  const prefix = api.mono(subs)[lang];
  if (!prefix) return null;
  let name;
  if (selenium) {
    const diselenide = centres.length === 2;
    name = prefix + (lang === 'en' ? (diselenide ? ' diselenide' : ' selenide') :
      (diselenide ? '二硒醚' : '硒醚'));
  } else {
    const [en, zh] = metal[el];
    name = lang === 'en' ? prefix + en + (halogen ? ' ' + halogen[0] : '') :
      prefix + (halogen ? halogen[1] : '') + zh;
  }
  return {name, P:'covalentReagent', anion:false, zv:new Set(subs.flatMap(s => [...(s.zv || [])]))};
}
