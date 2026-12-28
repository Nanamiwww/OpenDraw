// Atom labels: what a typed label means, how it is written on the left of a
// structure, and where the hydrogen of an N–H between two bonds goes.
import assert from 'node:assert/strict';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, applyLabel, identifiers, smilesToMol } from '../frontend/dist/js/io.js';
import { ABBR, labelFromLeft, parseLabel, plainScripts, cleanNick } from '../frontend/dist/js/abbrev.js';
import { ABBR_COORDS } from '../frontend/dist/js/abbrcoords.js';
import { summarize, atomKind, analyze, formulaText } from '../frontend/dist/js/chem.js';
import { buildScene, labelSpans } from '../frontend/dist/js/render.js';
import { docToCdxml } from '../frontend/dist/js/cdxml.js';
import { PRESETS, makeStyle } from '../frontend/dist/js/styles.js';
import { setEnd, takeFreePlace } from '../frontend/dist/js/label-ends.js';

await createRuntime();
const kind = (t) => parseLabel(t)?.kind;

// Words in capitals are names of groups, not sums of elements. Read as such
// (N + D + I) they gave a wrong formula and mass without a warning.
for (const t of ['NDI', 'PDI', 'BODIPY', 'COD', 'THF', 'PCC', 'NHC', 'BINOL', 'TPA', 'DPP', 'PBI', 'FITC', 'BSA', 'HOBt', 'DIBAC', 'SNAP', 'PEG', 'POSS', 'C8', 'N1', 'Cy3', 'Ph3', 'NHS', 'CO2NHS', 'OAt', 'IPr', 'SIMes', 'TFA', 'TRIP', 'NBO', 'CNS', 'NOS', 'COX', 'ROS']) assert.notEqual(kind(t), 'formula', t);
assert.equal(kind('TFA'), 'generic'); // the reagent, not trifluoroacetyl
// groups written in capitals count, alone and behind or before other atoms
for (const [t, mass] of Object.entries({ OSEM: 147, NHPMB: 136, COOTBS: 159, SMOM: 77, TMSCN: 99, PMBHN: 136, NHTMS: 88, CCTIPS: 181, OPMP: 123, NOH: 31, HON: 31, COOK: 83, KOOC: 83, HOCH: 30, HOOCCH: 58, CONH: 43 })) {
  const { counts = {} } = parseLabel(t) || {}, whole = { C: 12, H: 1, N: 14, O: 16, S: 32, Si: 28, K: 39 };
  assert.equal(Object.entries(counts).reduce((s, [el, n]) => s + whole[el] * n, 0), mass, t);
}
{
  const d = new Doc(), a = d.addAtom(0, 0), b = d.addAtom(14.4, 0);
  d.addBond(a.id, b.id); applyLabel(d, a, 'NDI');
  assert.equal(atomKind(a).kind, 'generic');
  assert(summarize(d).unknown?.length || summarize(d).total.unknown || /NDI/.test(JSON.stringify(summarize(d))), 'an undefined group is reported');
}
// … and real formulas, ions and deuterated ones stay what they are
for (const [t, counts] of Object.entries({ H2O: { H: 2, O: 1 }, HCl: { H: 1, Cl: 1 }, KOH: { K: 1, O: 1, H: 1 }, CO2: { C: 1, O: 2 }, NaBH4: { Na: 1, B: 1, H: 4 }, 'Pd(OAc)2': { Pd: 1, O: 4, C: 4, H: 6 },
  C60: { C: 60 }, HCN: { H: 1, C: 1, N: 1 }, K2CO3: { K: 2, C: 1, O: 3 }, CuI: { Cu: 1, I: 1 }, D2O: { D: 2, O: 1 }, CO: { C: 1, O: 1 } })) {
  const d = new Doc(); applyLabel(d, d.addAtom(0, 0), t);
  const got = summarize(d).total.counts;
  assert.deepEqual(Object.fromEntries(Object.entries(got).filter(([, n]) => n).sort()), Object.fromEntries(Object.entries(counts).sort()), t);
}

// A group and its drawing are the same molecule
const smilesOf = (d) => identifiers(d)?.smiles;
const drawn = (smiles) => { const d = new Doc(); addMolToDoc(d, smilesToMol(smiles), { record: false }); return smilesOf(d); };
const labelled = (t, left = false) => {
  const d = new Doc(), c = d.addAtom(0, 0), a = d.addAtom(left ? -14.4 : 14.4, 0);
  d.addBond(c.id, a.id); applyLabel(d, a, t);
  return { smiles: smilesOf(d), label: a.label };
};
for (const [t, smiles] of Object.entries({
  nC8H17: 'CCCCCCCCC', 'n-C12H25': 'CCCCCCCCCCCCC', Hex: 'CCCCCCC', cPr: 'CC1CC1', Ad: 'CC12CC3CC(CC(C3)C1)C2', '2-Ad': 'CC1C2CC3CC(C2)CC1C3', Dipp: 'Cc1c(C(C)C)cccc1C(C)C', PMP: 'Cc1ccc(OC)cc1',
  'p-ClC6H4': 'Cc1ccc(Cl)cc1', 'C6H4-4-OMe': 'Cc1ccc(OC)cc1', 'm-NO2C6H4': 'Cc1cccc([N+](=O)[O-])c1', '3,5-(CF3)2C6H3': 'Cc1cc(C(F)(F)F)cc(C(F)(F)F)c1', C6F5: 'Cc1c(F)c(F)c(F)c(F)c1F',
  '2-Py': 'Cc1ccccn1', '1-Naph': 'Cc1cccc2ccccc12', Bpin: 'CB1OC(C)(C)C(C)(C)O1', BMIDA: 'CB1OC(=O)CN(C)CC(=O)O1', NHTf: 'CNS(=O)(=O)C(F)(F)F', Teoc: 'CC(=O)OCC[Si](C)(C)C',
  Phenyl: 'Cc1ccccc1', 'tert-butyl': 'CC(C)(C)C', SCN: 'CSC#N', NCS: 'CN=C=S', OCN: 'COC#N', NCO: 'CN=C=O', COCF3: 'CC(=O)C(F)(F)F', 'C≡CH': 'CC#C',
  OME: 'COC', NHBOC: 'CNC(=O)OC(C)(C)C', 'CO₂Me': 'CC(=O)OC', 'CF₃': 'CC(F)(F)F',
})) assert.equal(labelled(t).smiles, drawn(smiles), t);
// every group can be drawn out, as the structure it is defined by
for (const [key, ab] of Object.entries(ABBR)) {
  assert(ABBR_COORDS[key], key);
  assert.equal(labelled(key).smiles, drawn(key === 'PPh3' ? 'C[P+](c1ccccc1)(c1ccccc1)c1ccccc1' : 'C' + ab.smiles), key); // (a phosphonium once it has a fourth bond)
}
// … also typed from its far end, which is what it looks like on the left
for (const [t, smiles] of Object.entries({ CH3O: 'COC', Me3Si: 'C[Si](C)(C)C', PhCO: 'CC(=O)c1ccccc1', CF3CO: 'CC(=O)C(F)(F)F', NCCH2: 'CCC#N', H2NCO: 'CC(N)=O' })) for (const left of [true, false]) assert.equal(labelled(t, left).smiles, drawn(smiles), t);
// capitals are turned into the usual spelling, words stay as typed
assert.equal(labelled('OME').label, 'OMe'); assert.equal(labelled('Phenyl').label, 'Phenyl');
assert.deepEqual(parseLabel('N+H2'), parseLabel('NH2+')); assert.equal(parseLabel('N-H').kind, 'generic'); assert.equal(parseLabel('Me+H').kind, 'generic');
assert.equal(plainScripts('¹⁵N'), '15N'); for (const [t, want] of [['R¹', 'R1'], ['CO₂Me', 'CO2Me'], ['NMe₃⁺', 'NMe3+'], ['Rᵃ', 'R^a'], ['R₁', 'R_1'], ['SO4^{2-}', 'SO4-2'], ['^{13}CH_3', '13CH3'], ['H₂¹⁵N', '15NH2'], ['CO_2^tBu', 'CO2tBu'], ['N(R^a)_2', 'N(R^a)2'], ['C₁₋₆alkyl', 'C1-6alkyl'], ['CH_2^{18}F', 'CH2^{18}F'], ['a\\_b', 'a\\_b']]) assert.equal(plainScripts(t), want, t);
assert.equal(plainScripts('R₁', { house: true }), 'R1');
assert.deepEqual(['D+', 'T-'].map((t) => { const p = parseLabel(t); return [p.kind, p.el, p.iso, p.charge]; }), [['element', 'H', 2, 1], ['element', 'H', 3, -1]]);
// diazonium, azide and oxyanions: one atom does not carry the whole figure
assert.equal(labelled('N2+').smiles, drawn('C[N+]#N'));
for (const [t, counts, charge] of [['N3-', { N: 3 }, -1], ['I3-', { I: 3 }, -1], ['SO42-', { S: 1, O: 4 }, -2], ['SO4-2', { S: 1, O: 4 }, -2], ['SO4--', { S: 1, O: 4 }, -2], ['PO43-', { P: 1, O: 4 }, -3], ['CO2-', { C: 1, O: 2 }, -1], ['NMe3+', { N: 1, C: 3, H: 9 }, 1], ['C10H22+', { C: 10, H: 22 }, 1], ['S2O82-', { S: 2, O: 8 }, -2], ['Cr2O72-', { Cr: 2, O: 7 }, -2], ['B12H12-2', { B: 12, H: 12 }, -2]]) {
  const p = parseLabel(t); assert.deepEqual([p.kind, p.counts, p.charge], ['formula', counts, charge], t);
}
for (const [t, el, charge] of [['S2-', 'S', -2], ['Ca2+', 'Ca', 2], ['Ca++', 'Ca', 2], ['O2-', 'O', -2], ['P3-', 'P', -3], ['NH4+', 'N', 1]]) { const p = parseLabel(t); assert.deepEqual([p.kind, p.el, p.charge], ['element', el, charge], t); }
// on the left SCN is read as drawn there: the nitrogen is attached
assert.equal(labelled('SCN', true).smiles, drawn('CN=C=S')); assert.equal(labelled('NCS', true).smiles, drawn('CN=C=S'));
// How labels read on either side of their bond: ₂ a count, ² a number behind R
// or a charge. A label typed the way it reads on the left is turned round on
// the right, and one typed from the bond outwards on the left.
const down = (s) => s.replace(/\d/g, (c) => '₀₁₂₃₄₅₆₇₈₉'[c]).replace('n', 'ₙ').replace('m', 'ₘ').replace('–', '₋'), up = (s) => s.replace(/[\d+−–]/g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻'['0123456789+−–'.indexOf(c)]).replace(/[A-Za-z]/g, '^$&');
const typed = (t, side, bonds = 1) => {
  const d = new Doc(), c = d.addAtom(0, 0), a = d.addAtom(side * 14.4, 0);
  if (side) d.addBond(c.id, a.id, { order: bonds });
  applyLabel(d, a, t);
  const { runs, sign } = labelSpans(buildScene(d).labels.get(a.id));
  return [...runs, ...(sign ? [sign] : [])].map((r) => (r.kind === 'sub' ? down(r.s) : r.kind === 'sup' ? up(r.s) : r.s)).join('');
};
for (const [t, left, right = t] of [
  ['CO2Me', 'MeO₂C', 'CO₂Me'], ['4-ClC6H4', '4-ClC₆H₄', '4-ClC₆H₄'], ['n-C12H25', 'n-C₁₂H₂₅', 'n-C₁₂H₂₅'], ['Phenyl', 'Phenyl'], ['BF3K', 'KF₃B', 'BF₃K'], ['C6F5', 'C₆F₅', 'C₆F₅'], ['COCF3', 'F₃COC', 'COCF₃'],
  ['CO2R', 'RO₂C', 'CO₂R'], ['RO2C', 'RO₂C', 'CO₂R'], ['NR2', 'R₂N', 'NR₂'], ['SiR3', 'R₃Si', 'SiR₃'], ['OR2', 'R²O', 'OR²'], ['NR1R2', 'R¹R²N', 'NR¹R²'], ['CO2R1', 'R¹O₂C', 'CO₂R¹'], ['CH2Ar', 'ArH₂C', 'CH₂Ar'], ['ArSO2', 'ArSO₂', 'SO₂Ar'], ['CHX2', 'X₂HC', 'CHX₂'],
  ["CO2R'", "R'O₂C", "CO₂R'"], ['OCOR', 'RCOO', 'OCOR'], ['MLn', 'LₙM', 'MLₙ'], ['OPG', 'PGO'], ['R1', 'R¹', 'R¹'],
  ['NaO2C', 'NaO₂C', 'CO₂Na'], ['EtO2CCH2', 'EtO₂CCH₂', 'CH₂CO₂Et'], ['Me3P', 'Me₃P', 'PMe₃'], ['HOCH2', 'HOCH₂', 'CH₂OH'], ['PhCH2O', 'PhCH₂O', 'OCH₂Ph'], ['NHPMB', 'PMBHN'], ['OSEM', 'SEMO'], ['OCH2CH2OMe', 'MeOH₂CH₂CO', 'OCH₂CH₂OMe'],
  ['CO2-', '⁻O₂C', 'CO₂⁻'], ['SO3-', '⁻O₃S', 'SO₃⁻'], ['NMe3+', 'Me₃N⁺', 'NMe₃⁺'], ['OPO32-', '²⁻O₃PO', 'OPO₃²⁻'], ['N2+', 'N₂⁺', 'N₂⁺'],
  ['R1R2C(OH)CH(NR3R4)CO2R5', 'R¹R²C(OH)CH(NR³R⁴)CO₂R⁵', 'R¹R²C(OH)CH(NR³R⁴)CO₂R⁵'], ['NDI', 'NDI'], ['Cy5', 'Cy5'], ['PEG2000', 'PEG2000'], ['Pd(dppf)Cl2', 'Pd(dppf)Cl₂', 'Pd(dppf)Cl₂'],
  // a name is the same on both sides, alone and within a formula
  ...['cPr', 'cHex', 'nHex', 'tAm', 't-Bu', 'i-Pr', 'neo-Pent', 'secBu', 'pTol', 'All', 'Non', 'NAP', 'Tfa', 'Tos', 'Pv', 'DIPP', 'MMTrO', 'NHS'].map((t) => [t, t]), ['c-C5H9', 'c-C₅H₉', 'c-C₅H₉'], ['C5H4N', 'C₅H₄N', 'C₅H₄N'], ['C7H4NS', 'C₇H₄NS', 'C₇H₄NS'], ['C6H4NO2', 'O₂NH₄C₆', 'C₆H₄NO₂'], ['C6H5O', 'C₆H₅O', 'OC₆H₅'], ['CH2C5H4N', 'NH₄C₅H₂C', 'CH₂C₅H₄N'], ['C6H10OH', 'HOH₁₀C₆', 'C₆H₁₀OH'], ['NCO', 'OCN'], ['NCS', 'SCN'],
  ['B(MIDA)', '(MIDA)B'], ['NHcPr', 'cPrHN'], ['CO2t-Bu', 't-BuO₂C', 'CO₂t-Bu'], ['N(i-Pr)2', '(i-Pr)₂N', 'N(i-Pr)₂'], ['OAll', 'AllO'], ['ONAP', 'NAPO'], ['SO2pTol', 'pTolO₂S', 'SO₂pTol'],
  // figures of a repeated unit that are sums or ranges, and charges of complexes
  ['(CH2)n-1', '(H₂C)ₙ−₁', '(CH₂)ₙ−₁'], ['(CH2)m+2', '(H₂C)ₘ+₂', '(CH₂)ₘ+₂'], ['CnH2n+1', 'CₙH₂ₙ+₁', 'CₙH₂ₙ+₁'], ['(CH2)1-3', '(CH₂)₁₋₃', '(CH₂)₁₋₃'], ['PdLn-1', 'PdLn-1'], ['[Ru(bpy)3]2+', '[Ru(bpy)₃]²⁺', '[Ru(bpy)₃]²⁺'],
  // the double bond in brackets stays, and a halogen goes with its carbon
  ['C(=O)R', 'R(O=)C', 'C(=O)R'], ['N(=O)R', 'R(O=)N', 'N(=O)R'], ['MeC(=O)O', 'MeC(=O)O', 'OC(=O)Me'], ['PhCHCl', 'PhCHCl', 'CHClPh'], ['CF3CF2', 'CF₃CF₂', 'CF₂CF₃'],
  // raised and lowered characters typed from the far end
  ['⁻O₃S', '⁻O₃S', 'SO₃⁻'], ['-O2C', '⁻O₂C', 'CO₂⁻'], ['+H3N', 'H₃N⁺', 'NH₃⁺'],
  // a group typed from its far end
  ['CF3CO', 'CF₃CO', 'COCF₃'],
  // a repeated unit, double bonds, several groups behind one atom
  ['(CH2)nOH', 'HO(H₂C)ₙ', '(CH₂)ₙOH'], ['(CH2)n', '(H₂C)ₙ', '(CH₂)ₙ'], ['OCH2CH=CH2', 'H₂C=HCH₂CO', 'OCH₂CH=CH₂'], ['N=CPh2', 'Ph₂C=N', 'N=CPh₂'],
  ['N(R1)(R2)', '(R²)(R¹)N', 'N(R¹)(R²)'], ['C(R1)(R2)OH', 'HO(R²)(R¹)C', 'C(R¹)(R²)OH'], ['CH(R2)CO2H', 'HO₂C(R²)HC', 'CH(R²)CO₂H'], ['N(R3)2', '(R³)₂N', 'N(R³)₂'], ['CH2HC', 'CH₂HC', 'CHCH₂'],
  // numbers that name a group stay raised in words, the others are counts or plain
  ...[['(R1)n', '(R¹)ₙ'], ['R1-6', 'R¹⁻⁶'], ['X1-3', 'X¹⁻³'], ['O-R1', 'O-R¹'], ['R1/R2', 'R¹/R²'], ['L1-Pd', 'L¹-Pd'], ['CO2Su', 'CO₂Su'], ['CO2NHS', 'CO₂NHS'], ['C1-6alkyl', 'C₁₋₆alkyl'], ['C1-C6 alkyl', 'C₁-C₆ alkyl'], ['X-1', 'X-1'], ['Y-27632', 'Y-27632'], ['NDI2', 'NDI2'], ['EtOH', 'EtOH'], ['i-Pr2NEt', 'i-Pr₂NEt'], ['my_label', 'my_label']].map(([t, both]) => [t, both, both]),
  // ^ and _ raise and lower
  ['R^a', 'R^a', 'R^a'], ['NR^aR^b', 'R^aR^bN', 'NR^aR^b'], ['CO2R^a', 'R^aO₂C', 'CO₂R^a'], ['BAr^F_4', 'Ar^F₄B', 'BAr^F₄'], ['C_nH_{2n+1}', 'CₙH₂ₙ+₁', 'CₙH₂ₙ+₁'], ['Cp^*', 'Cp*', 'Cp*'],
  ['CH3O', 'CH₃O', 'OCH₃'], ['Me3Si', 'Me₃Si', 'SiMe₃'], ['PhSO2', 'PhSO₂', 'SO₂Ph'], ['H2C=CH', 'H₂C=CH', 'CH=CH₂'],
]) { assert.equal(typed(t, -1), left, t + ' on the left'); assert.equal(typed(t, 1), right, t + ' on the right'); }
// a ring nitrogen with two bonds carries one group: R² is its name
assert.equal(typed('NR2', 1, 2), 'NR²'); assert.equal(typed('CR2', 1, 2), 'CR₂');
// a molecule of its own stays as typed
for (const [t, want] of [['R4N+', 'R₄N⁺'], ['HOAc', 'HOAc'], ['Et3N', 'Et₃N'], ['R2O', 'R₂O'], ['SO42-', 'SO₄²⁻']]) assert.equal(typed(t, 0), want, t);
// what a file shows on the left of a bond
for (const [t, want] of [['MeO2C', 'CO2Me'], ['-O2C', 'CO2-'], ['2-O3PO', 'OPO3-2'], ['Me3N+', 'NMe3+'], ['NaO2C', 'CO2Na'], ['RO2C', 'CO2R'], ['HOCH2', 'HOCH2'], ['PEG', 'PEG'], ['OC', 'CO'], ['CO2Me', 'CO2Me'],
  ['cPr', 'cPr'], ['t-BuO', 'Ot-Bu'], ['(MIDA)B', 'B(MIDA)'], ['NAPO', 'ONAP'], ['MMTrO', 'MMTrO'], ['NHS', 'NHS'], ['C5H4N', 'C5H4N'], ['NCS', 'SCN'], ['CF3CO', 'CF3CO'], ['ODC', 'CDO']]) assert.equal(labelFromLeft(t), want, t);
// the figure at the end of a label on the left does not lie on the bond
{
  const d = new Doc(), c = d.addAtom(0, 0), a = d.addAtom(-14.4, 0); d.addBond(c.id, a.id); applyLabel(d, a, 'PEG2000');
  assert(buildScene(d).labels.get(a.id).box.x2 < a.x + 5);
}

// Isotopes written into a label count, on the page and in a definition
{
  const formula = (t, nick) => { const d = new Doc(), c = d.addAtom(0, 0), a = d.addAtom(14.4, 0); d.addBond(c.id, a.id); if (nick) Object.assign(a, { label: t, nick: cleanNick(nick) }); else applyLabel(d, a, t); const s = summarize(d); return [formulaText(s.total), Object.values(s.masses).map((m) => (typeof m === 'number' ? m.toFixed(3) : ''))].join(' '); };
  assert.equal(formula('OCD3'), formula('OMe', { atoms: [['O', 0, 0, 1, 0], ['C', 0, 0, 1.5, 0.866], ['H', 0, 2, 2.4, 0.866], ['H', 0, 2, 1.5, 1.8], ['H', 0, 2, 1, 1.4]], bonds: [[0, 1, 1], [1, 2, 1], [1, 3, 1], [1, 4, 1]] }));
  assert.match(formula('OCD3'), /D3/);
}

// A nickname of the user's: its definition travels with the atom
{
  const def = cleanNick({ atoms: [['N', 0, 0, 1, 0], ['C', 0, 0, 1.5, 0.866], ['C', 0, 0, 1.5, -0.866]], bonds: [[0, 1, 1], [0, 2, 1]], left: 'Dma' });
  const d = new Doc(), c = d.addAtom(0, 0), a = d.addAtom(14.4, 0, { label: 'DMA2', nick: def }); d.addBond(c.id, a.id);
  assert.equal(smilesOf(d), drawn('CN(C)C'));
  const again = Doc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
  assert.equal(smilesOf(again), drawn('CN(C)C'));
  assert.equal(cleanNick({ atoms: [['Xx', 0, 0, 1, 0]], bonds: [] }), undefined);
  assert.equal(cleanNick({ atoms: [['C', 0, 0, 1, 0]], bonds: [[0, 3, 1]] }), undefined);
}

// A label in a chain: a bond says which atom of the definition it leads to.
// What a damaged file says of it is left out.
{
  const nick = cleanNick({ atoms: [['C', 0, 0, 1, 0], ['C', 0, 0, 1.5, 0.866], ['O', 0, 0, 2.5, 0.866]], bonds: [[0, 1, 1], [1, 2, 1]], left: 'OH2CH2C', links: [0, 2] });
  const d = new Doc(), l = d.addAtom(-40, 0), a = d.addAtom(0, 0, { label: 'CH2CH2O', nick }), r = d.addAtom(40, 0);
  d.addBond(l.id, a.id); const b = d.addBond(a.id, r.id), word = (x) => buildScene(x).labels.get(a.id).runs.map((q) => q.s).join('');
  assert.equal(d.toJSON().version, 2); // (the definition)
  setEnd(b, a.id, 2, 0); d.touch();
  assert.deepEqual([smilesOf(d), word(d)], ['CCCOC', 'CH2CH2O']);
  const json = JSON.parse(JSON.stringify(d.toJSON())), read = (ends, links = [0, 2]) => { const j = JSON.parse(JSON.stringify(json)); j.bonds.find((x) => x.id === b.id).ends = ends; j.atoms.find((x) => x.id === a.id).nick.links = links; const x = Doc.fromJSON(j); return [x.bonds.get(b.id).ends, x.atoms.get(a.id).nick?.links, smilesOf(x)]; };
  assert.deepEqual(read([[a.id, 2, 0]]), [[[a.id, 2, 0]], [0, 2], 'CCCOC']);
  for (const ends of [null, 'x', {}, [[999, 2, 0]], [[a.id, 0, 0]], [[a.id, -1, 0]], [[a.id, 1.5, 8]], [[a.id, 0, -1]], [[a.id, '2', 0]], [7]]) assert.deepEqual(read(ends), [undefined, [0, 2], 'CC(C)CO'], JSON.stringify(ends));
  assert.equal(read([[a.id, 9, 0]])[2], 'CC(C)CO'); // an atom the definition does not have
  for (const links of ['x', [0], [0, 3], [0, 1.5], Array(13).fill(0)]) assert.equal(read([[a.id, 2, 0]], links)[1], undefined, JSON.stringify(links));
  // that bond starts at the oxygen, the last letter
  const start = () => buildScene(d).bondGeom.get(b.id).a.x, box = buildScene(d).labels.get(a.id).box;
  assert(start() > box.x2 - 6 && start() < box.x2); setEnd(b, a.id, 0, 0); d.touch(); assert.equal(start(), 0); setEnd(b, a.id, 2, 0); d.touch();
  // without its neighbour the text no longer says what is there: CH2CH2O is marked
  // until a bond takes that place again
  const wrong = () => !!analyze(d).info.get(a.id).err;
  assert.equal(wrong(), false); d.removeBond(b.id); assert.equal(wrong(), true);
  const again = d.addBond(a.id, r.id); takeFreePlace(d, again); d.touch();
  assert.deepEqual([wrong(), smilesOf(d), again.ends], [false, 'CCCOC', [[a.id, 2, 0]]]);
  d.removeBond(again.id); const back = d.addBond(a.id, r.id); setEnd(back, a.id, 2, 0); d.touch();
  // one atom laid on another: the bonds keep their places
  {
    const m = Doc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))), n = m.addAtom(70, 0), o = m.addAtom(84.4, 0, { el: 'N' }); m.addBond(n.id, o.id);
    m.mergeAtom(r.id, n.id); m.touch(); assert.equal(smilesOf(m), 'CCCOCN');
  }
  // the side of the text follows the bonds, and what was said of a label goes with the label
  [l.x, r.x] = [40, -40]; d.touch(); assert.equal(word(d), 'OH2CH2C');
  applyLabel(d, a, 'CF2'); assert.equal(back.ends, undefined);
}

// N–H between two bonds: the hydrogen above or below, both bonds in full view
const visible = (d, a) => {
  const scene = buildScene(d), L = scene.labels.get(a.id);
  const rows = scene.items.filter((it) => it.t === 'text' && it.textLine === `atom:${a.id}:h`).length;
  const lengths = d.neighbors(a.id).map(({ bond, atom }) => {
    const lines = scene.bondGeom.get(bond.id).items.filter((it) => it.t === 'line');
    return Math.max(...lines.map((l) => Math.hypot(l.x1 - l.x2, l.y1 - l.y2))) / Math.hypot(a.x - atom.x, a.y - atom.y);
  });
  return { rows, lengths, box: L.box };
};
for (const [name, smiles, el, stacked] of [['dialkylamine', 'CCNCC', 'N', true], ['amide', 'CC(=O)NCC', 'N', true], ['carbazole', 'c1ccc2c(c1)[nH]c1ccccc12', 'N', true], ['piperidine', 'C1CCNCC1', 'N', true], ['aniline', 'Nc1ccccc1', 'N', false], ['alcohol', 'CCO', 'O', false], ['ammonium', 'CC[NH2+]CC', 'N', true], ['secondary phosphine', 'CCPCC', 'P', true]]) {
  const d = new Doc(); addMolToDoc(d, smilesToMol(smiles), {});
  const a = [...d.atoms.values()].find((x) => x.el === el);
  // upright: the two neighbours left and right
  const n = d.neighbors(a.id).map((x) => x.atom);
  if (n.length === 2) { const t = -Math.atan2(n[1].y - n[0].y, n[1].x - n[0].x), [c, s] = [Math.cos(t), Math.sin(t)], { x, y } = a; for (const q of d.atoms.values()) { const dx = q.x - x, dy = q.y - y; q.x = x + dx * c - dy * s; q.y = y + dx * s + dy * c; } d.touch(); }
  const v = visible(d, a);
  assert.equal(v.rows > 0, stacked, name);
  if (stacked) { assert(Math.min(...v.lengths) > 0.55, `${name}: ${v.lengths}`); assert(Math.abs(v.lengths[0] - v.lengths[1]) < 0.06, `${name}: ${v.lengths}`); }
}
// and at an ammonium with three carbons, on the side ChemDraw leaves it too
for (const [angles, where, charge = 1] of [[[90, 210, 330], 'below'], [[30, 150, 270], 'above'], [[0, 120, 240], 'left'], [[60, 180, 300], 'right'], [[0, 240], 'left', 0], [[12, 120], 'left', 0], [[-60, -168], 'right', 0], [[30, 150], 'below', 0], [[-30, -150], 'above', 0]]) {
  const d = new Doc(), n = d.addAtom(0, 0, { el: 'N', charge });
  const bonds = angles.map((g) => d.addBond(n.id, d.addAtom(14.4 * Math.cos(g * Math.PI / 180), -14.4 * Math.sin(g * Math.PI / 180)).id));
  const sc = buildScene(d), L = sc.labels.get(n.id), h = L.runs.find((r) => r.isH), sign = L.runs.find((r) => r.s === '+');
  assert.equal(h.row ? (h.row < 0 ? 'above' : 'below') : h.x < n.x - 1 ? 'left' : 'right', where, angles.join());
  // (level with the nitrogen a bond starts after the sign)
  for (const [i, b] of bonds.entries()) { const g = sc.bondGeom.get(b.id).main; assert(g.t1 - g.t0 > (sign && angles[i] === 0 ? 0.35 : 0.6), `${angles}: ${g.t1 - g.t0}`); }
  // for other programs it reads NH+, wherever its parts stand
  const spans = labelSpans(L), text = spans.runs.map((r) => r.s).join('') + (spans.sign?.s || '');
  assert.equal(text, (where === 'left' ? 'HN' : 'NH') + (charge ? '+' : ''), angles.join());
  assert.equal(docToCdxml(d).match(/ LabelAlignment="(\w+)"/)[1], { above: 'Above', below: 'Below', left: 'Right', right: 'Left' }[where], angles.join());
  // the charge stands beside the nitrogen or its hydrogen, clear of both
  assert.equal(!!sign, !!charge);
  if (sign) for (const r of L.runs) if (r !== sign) assert(sign.x >= r.x + r.w - 0.01 || sign.x + sign.w <= r.x + 0.01 || sign.y < r.y - 0.6 * r.size || sign.y - sign.size > r.y, angles.join());
}
// A one-carbon ion next to a counterion needs a visible end group.
// The superscript must not reduce its only horizontal bond to a dot.
for(const style of PRESETS){
  for(const sm of ['[K+].F[B-](C)(F)F','[Na+].Cl[B-](C)(F)F','[Mg+2].C[AsH](=O)[O-].C[AsH](=O)[O-]']){
    const d=new Doc(),raw=new Doc(),mol=smilesToMol(sm);
    d.style=makeStyle(style);
    addMolToDoc(d,mol,{fromName:true});
    addMolToDoc(raw,mol);
    const scene=buildScene(d);
    assert(![...raw.atoms.values()].some(a=>a.cshow));
    assert.equal(identifiers(d).smiles,identifiers(raw).smiles);
    for(const a of d.atoms.values())if(a.el==='C'){
      assert(a.cshow);
      assert.match(scene.labels.get(a.id).runs.map(r=>r.s).join(''),/^(?:CH3|H3C)$/);
      const b=d.neighbors(a.id)[0].bond,m=scene.bondGeom.get(b.id).main;
      assert(m&&Math.hypot(m.p.x-m.q.x,m.p.y-m.q.y)>style.lineWidth*2.5,style.id+' '+sm);
    }
  }
}

// Keep the central symmetry of an already legible layout. A compact
// margin for a manual rotation must not change the initial orientation.
for(const [s,key,ends] of [
  ['Cl[Zn-2](Cl)(Br)Br','Zn',['Cl','Br']],
  ['C1=C2C=CC=[N+]2[B-](F)(F)n2cccc12','B',['F','N']]
]){
  const d=new Doc();addMolToDoc(d,smilesToMol(s));
  const atoms=[...d.atoms.values()],c=atoms.find(a=>a.el===key),sc=buildScene(d);
  for(const el of ends){
    const [a,b]=atoms.filter(t=>t.el===el);
    assert(Math.abs(a.y-b.y)<.02 && Math.abs(a.x+b.x-2*c.x)<.02,s+' '+el);
    assert(el===ends[0] ? a.y<c.y : a.y>c.y,s);
  }
  const sign=sc.labels.get(c.id).runs.at(-1);
  assert(sign.y<c.y,s);
  if(key==='B')assert(c.y-sign.y+sign.size*.36<.8*d.style.labelSize,s);
  for(const g of sc.bondGeom.values()){
    const {p,q}=g.main;
    assert(Math.hypot(p.x-q.x,p.y-q.y)>.22*d.style.bondLength,s);
  }
}
{
  const m=smilesToMol('[Ru+2]123456.n->17ccccc7-c7ccccn->27.n->37ccccc7-c7ccccn->47.n->57ccccc7-c7ccccn->67');
  assert.ok(m.radial);
  const positions=(mol,style)=>{
    const d=new Doc();d.style=makeStyle(style);addMolToDoc(d,mol);
    return [...d.atoms.values()].map(a=>[a.x,a.y]);
  };
  for(const style of PRESETS){
    const expected=positions(structuredClone(m),style);
    assert.deepEqual(positions(m,style),expected);
    assert.deepEqual(positions(m,style),expected);
  }
}
// A slanted methyl bond and both strokes of P=O must survive the
// label layout at every drawing scale, including a non-grid angle.
for (const sm of ['[K+].C[PH](=O)[O-]','[Na+].C[AsH](=O)[O-]',
    '[K+].C[B-](F)(F)F','[Li+].C[B-](F)(F)O','[Na+].C[B-](F)(F)Cl',
    '[Li+].C[Se-]','[Cl-].C[NH2+]O','[Cl-].C[PH2+]O',
    '[Se-][SeH].[Na+]','[SeH][SeH]','[Se-][Se-].[Na+].[Na+]',
    '[GeH3][GeH3]','[SnH3][SnH3]','C[GeH2][GeH2]C','C[Se][Se]C',
    '[79Br][Mg][79Br]','[GeH3][80Se-].[K+]','[SeH][Mg][SeH]',
    'C[GeH]=[GeH]C','F[GeH]=[GeH]Cl','Cl[GeH]=[GeH]Cl','O[GeH]=[GeH]O',
    'C[74GeH]=[74GeH]C','C/[GeH]=[GeH]/C','C/[GeH]=[GeH]\\C',
    '[2H]/[74GeH]=[74GeH]\\[2H]','F/[119SnH]=[119SnH]\\F',
    '[13CH3][119SnH]=[74GeH][13CH3]','CN=[75As]C','O=[Te]=O',
    'F/[121Sb]=[121Sb]\\F','Br[74Ge]#[74Ge]Br','C[SiH]=[GeH]C']) {
  const mol = smilesToMol(sm);
  for (const style of PRESETS) {
    const d = new Doc();
    d.style = makeStyle(style);
    addMolToDoc(d, mol, {fromName:true});
    const initial = [...d.atoms.values()].map(a=>[a,a.x,a.y]);
    for (let angle=0; angle<360; angle+=5) {
      const sn = Math.sin(angle*Math.PI/180), cs = Math.cos(angle*Math.PI/180);
      for (const [a,x,y] of initial) { a.x=x*cs-y*sn; a.y=y*cs+x*sn; }
      d.touch();
      const scene = buildScene(d);
      for (const b of d.bonds.values()) {
        const g = scene.bondGeom.get(b.id), seg = g.main;
        const msg = [style.id,sm,angle,b.id].join(' ');
        assert(seg && Math.hypot(seg.p.x-seg.q.x,seg.p.y-seg.q.y)>style.lineWidth*2.5,msg);
        const lines=g.items.filter(x=>x.t==='line');
        assert.equal(lines.length,b.order,msg);
        if(b.order===2 && b.stereo==='either'){
          // Both segments must cross in the visible region, including
          // after clipping to isotope labels. Counting two isn't enough.
          assert(g.double.crossed,msg);
          const [u,v]=lines;
          const ax=u.x2-u.x1,ay=u.y2-u.y1,bx=v.x2-v.x1,by=v.y2-v.y1;
          // Even with isotope labels the X must read along the bond.
          assert(ax*bx+ay*by>.68*Math.hypot(ax,ay)*Math.hypot(bx,by),msg);
          for(const [x,y] of [lines,[lines[1],lines[0]]]){
            const side=(p,q)=>(x.x2-x.x1)*(q-x.y1)-(x.y2-x.y1)*(p-x.x1);
            assert(side(y.x1,y.y1)*side(y.x2,y.y2)<0,msg);
          }
        }
      }
    }
  }
}
// Isotope and charge superscripts may meet a neighbouring atom or
// interrupt the second/third stroke of a bond only at an oblique angle.
for(const [sm,angles] of [
  ['[Na+].[13C-]#N',[81,84,90,150]],
  ['[13CH3][13C](=O)[18OH]',[192,195]],
  ['[Na+].[O-][15N+]([O-])=O',[24,30,54,66]],
  ['CO[31P](=O)(OC)OP(=O)(OC)OC',[30,42,60,156,330]],
  ['[Li+].F[P-](F)(F)(F)(F)F',[3,15,45,66]],
  ['F[31P-](F)(F)(F)(F)F.[Li+]',[0,28,30,32,324,327,328]],
  ['[Na+].[Na+].[O-][34S]([O-])(=O)=O',[0,52,142]],
  ['[Na+].[O-][31P](=O)(O)O',[0,10,80,155]],
  ['C1=C2C=CC=[N+]2[B-](F)(F)n2cccc12',[294]],
  ['Cl[Mg]c1ccccc1',[69,90]],
  ['[GeH3][GeH3]',[67,70,89,91,111,271]],
  ['[Se-][SeH].[Na+]',[80,90,99,260,270,280]],
  ['[GeH3][80Se-].[K+]',[74,84,90,97,272]],
  ['[13CH3][119SnH]=[74GeH][13CH3]',[279,280,281,282]],
  ['[13CH3][75As]=[GeH][13CH3]',[190,191,192]],
  ['[81Br]/[74GeH]=[74GeH]/[81Br]',[95,96,97,276]],
  ['[81Br]/[119SnH]=[119SnH]/[81Br]',[285,286,287,288]],
  ['[81Br][SnH2][120SnH2][81Br]',[272,273,274]],
  ['[81Br][SbH][121SbH][81Br]',[92,93,94]],
  ['[Na+].[GeH2-][74GeH2]C',[98,99,100,101]],
  ['[2H]/[74GeH]=[74GeH]\\[2H]',[75,254,255,256]],
  ['C[GeH2][74GeH2]C',[60,63,66,69]],
  ['Br[120Sn]#[29Si]Br',[134,135,315]],
  ['[Pt+2]%10%11(<-[Cl-])<-[Cl-].[n]1->%10ccc(C(C)(C)C)cc1-c1cc(C(C)(C)C)cc[n]1->%11',[93,177,342]]
]){
  const mol=smilesToMol(sm);
  for(const style of PRESETS)for(const angle of angles){
    const d=new Doc();d.style=makeStyle(style);
    addMolToDoc(d,structuredClone(mol),{fromName:true});
    // Reserve preferred space in a fresh view. A compact drawing must
    // still have all its strokes if the user shortens these bonds.
    if(sm.includes('31P-')){
      const p=[...d.atoms.values()].find(a=>a.iso===31);
      const ns=d.neighbors(p.id);
      assert.equal(ns.length,6);
      for (const {atom:a} of ns) {
        const len=Math.hypot(a.x-p.x,a.y-p.y);
        assert(len>1.12*d.style.bondLength);
        if(angle){
          const theta=(angle+60*ns.findIndex(n=>n.atom.id===a.id))*Math.PI/180;
          a.x=p.x+d.style.bondLength*Math.cos(theta);
          a.y=p.y+d.style.bondLength*Math.sin(theta);
        }
      }
    }
    const tilt=sm.includes('31P-')?0:angle*Math.PI/180;
    const sn=Math.sin(tilt),cs=Math.cos(tilt);
    for(const a of d.atoms.values()){
      const {x,y}=a;a.x=x*cs-y*sn;a.y=x*sn+y*cs;
    }
    d.touch();
    const sc=buildScene(d),msg=[style.id,sm,angle].join(' ');
    for(const b of d.bonds.values()){
      const g=sc.bondGeom.get(b.id);
      assert(g.main&&Math.hypot(g.main.p.x-g.main.q.x,g.main.p.y-g.main.q.y)>2.5*style.lineWidth,msg);
      assert.equal(g.items.filter(it=>it.t==='line').length,b.order===9?3:b.order,msg);
      for(const a of sc.labels.get(b.a)?.runs||[])for(const t of sc.labels.get(b.b)?.runs||[]){
        const dx=Math.min(a.x+a.w,t.x+t.w)-Math.max(a.x,t.x);
        const dy=Math.min(a.y,t.y)-Math.max(a.y-.71*a.size,t.y-.71*t.size);
        assert(Math.min(dx,dy)<=.55*style.lineWidth,msg);
      }
    }
    for(const atom of d.atoms.values())if(atom.iso){
      const {runs}=labelSpans(sc.labels.get(atom.id));
      if(atom.el==='H'&&atom.iso===2){
        assert.deepEqual(runs.map(r=>r.s),['D'],msg);
        continue;
      }
      const i=runs.findIndex(r=>r.s===String(atom.iso));
      assert(i>=0&&runs[i+1].s===atom.el,msg);
      assert(runs[i].y<runs[i+1].y,msg);
    }
  }
}
for(const sm of ['[Na+].CC(=O)[O-]','[Na+].O=C[O-]','CO','[Na+].CC[BH3-]']){
  const d=new Doc();
  addMolToDoc(d,smilesToMol(sm),{fromName:true});
  assert(![...d.atoms.values()].some(a=>a.cshow),sm);
}
console.log('Labels: undefined groups, formulas, new groups and spellings, left-hand forms, raised and lowered marks, nicknames, labels in a chain and N–H placement passed.');

// The editor draws its own marks at screen scale. Print and image
// export must include AND/OR marks without baking them into the graph.
{
  const {makeSvg,makeEmf}=await import('../frontend/dist/js/exporter.js');
  const {sceneFor}=await import('../frontend/dist/js/svg-export.js');
  const {itemBBox}=await import('../frontend/dist/js/render.js');
  const molecule=smilesToMol('F[C@H](Cl)[C@@H](Br)I |&1:1,o1:3|');
  const marks=scene=>scene.items.filter(t=>t.t==='text'&&/^(?:&|or)\d+$/.test(t.s));
  for(const style of PRESETS){
    const d=new Doc();d.style=makeStyle(style);
    addMolToDoc(d,structuredClone(molecule));
    const groups=d.stereoGroupLabels();
    assert.deepEqual([...groups.values()],['&1','or1']);
    const base=JSON.stringify(d.toJSON());
    assert.equal(marks(buildScene(d)).length,0);
    const sc=sceneFor(d), ink=marks(sc);
    assert.deepEqual(ink.map(t=>[Number(t.ref.slice(1)),t.s]),[...groups]);
    const boxes=ink.map(itemBBox);
    for(const b of boxes){
      assert(sc.bbox.x1<=b.x1&&sc.bbox.x2>=b.x2&&sc.bbox.y1<=b.y1&&sc.bbox.y2>=b.y2);
    }
    const one={atoms:new Set([groups.keys().next().value]),bonds:new Set(),texts:new Set(),arrows:new Set()};
    assert.deepEqual(marks(sceneFor(d,one)).map(t=>t.s),['&1']);
    const svg=makeSvg(d);
    assert.equal(svg.split('>&amp;1<').length,2);
    assert.equal(svg.split('>or1<').length,2);
    const emf=Buffer.from(makeEmf(d));
    for(const s of groups.values())assert(emf.includes(Buffer.from(s,'utf16le')),style.id+' '+s);
    assert.equal(JSON.stringify(d.toJSON()),base);
    const coords=[...d.atoms.values()].map(a=>[a,a.x,a.y]);
    for(const angle of [0,45,100,105,210,310]){
      const co=Math.cos(angle*Math.PI/180),sn=Math.sin(angle*Math.PI/180);
      for(const [a,x,y] of coords){a.x=x*co-y*sn;a.y=x*sn+y*co;}
      d.touch();
      const view=sceneFor(d);
      for(const mark of marks(view)){
        const rect=itemBBox(mark),id=+mark.ref.slice(1);
        const dist=a=>Math.hypot(a.x-(rect.x1+rect.x2)/2,a.y-(rect.y1+rect.y2)/2);
        assert.equal(groups.get(id),mark.s);
        for(const a of d.atoms.values())assert(dist(d.atoms.get(id))<=dist(a)+.01);
        for(const it of view.items){
          if(it===mark||it.t!=='text')continue;
          const b=itemBBox(it);
          const dx=Math.min(b.x2,rect.x2)-Math.max(b.x1,rect.x1);
          const dy=Math.min(b.y2,rect.y2)-Math.max(b.y1,rect.y1);
          assert(Math.min(dx,dy)<=.2*style.lineWidth,style.id+' '+angle);
        }
      }
    }
  }
}
