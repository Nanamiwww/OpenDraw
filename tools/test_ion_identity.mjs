// Salt identity regression. Offline: application SMILES → drawing → naming
// input, plus direct graph mutations that a formula-only lookup must reject.
// node tools/test_ion_identity.mjs [optional JSON evidence output]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const mod = (f) => import(pathToFileURL(path.join(root, 'frontend/dist/js', f)).href);
const lib = path.join(root, 'frontend/dist/lib');
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
(await mod('rdkit.js')).setRDKit(RD);
const { Doc } = await mod('model.js');
const io = await mod('io.js');
const { namingInputGroup, namingGroups } = await mod('namer.js');
const { nameStructure } = await mod('naming.js');

const cases = [];
const add = (id, smiles, en, zh) => cases.push({ id, smiles, expected: { en, zh } });
for (const [s, en, zh] of [
  ['[C-]#N', 'cyanide', '氰化'], ['[N-]=[N+]=[N-]', 'azide', '叠氮化'],
  ['[N-2][N+]#N', 'azide', '叠氮化'], ['[O-][N+](=O)[O-]', 'nitrate', '硝酸'],
  ['[S-]C#N', 'thiocyanate', '硫氰酸'], ['S=C=[N-]', 'thiocyanate', '硫氰酸'],
  ['[O-]Cl(=O)(=O)=O', 'perchlorate', '高氯酸'],
  ['[O-][Cl+3]([O-])([O-])[O-]', 'perchlorate', '高氯酸'],
  ['F[B-](F)(F)F', 'tetrafluoroborate', '四氟硼酸'],
  ['F[P-](F)(F)(F)(F)F', 'hexafluorophosphate', '六氟磷酸'],
  ['[OH-]', 'hydroxide', '氢氧化'], ['OS(=O)(=O)[O-]', 'hydrogen sulfate', '硫酸氢'],
  ['O[S+2]([O-])([O-])[O-]', 'hydrogen sulfate', '硫酸氢'],
  ['OC(=O)[O-]', 'hydrogen carbonate', '碳酸氢'],
  ['OP(=O)(O)[O-]', 'dihydrogen phosphate', '磷酸二氢'],
  ['O[P+](O)([O-])[O-]', 'dihydrogen phosphate', '磷酸二氢'],
]) {
  add('sodium-' + en + '-' + s, '[Na+].' + s, 'sodium ' + en, zh + '钠');
  add('organic-cation-' + en + '-' + s, 'C[N+](C)(C)C.' + s, 'N,N,N-trimethylmethanaminium ' + en, zh + '四甲基铵');
}
for (const [s, en, zh] of [
  ['[O-]S(=O)(=O)[O-]', 'sulfate', '硫酸'],
  ['[O-][S+](=O)([O-])[O-]', 'sulfate', '硫酸'],
  ['[O-][S+2]([O-])([O-])[O-]', 'sulfate', '硫酸'],
  ['[O-]C(=O)[O-]', 'carbonate', '碳酸'],
  ['OP(=O)([O-])[O-]', 'hydrogen phosphate', '磷酸氢'],
  ['O[P+]([O-])([O-])[O-]', 'hydrogen phosphate', '磷酸氢'],
]) add('disodium-' + s, '[Na+].[Na+].' + s, 'disodium ' + en, zh + '二钠');
add('trisodium-phosphate', '[Na+].[Na+].[Na+].[O-]P(=O)([O-])[O-]', 'trisodium phosphate', '磷酸三钠');
add('trisodium-phosphate-separated', '[Na+].[Na+].[Na+].[O-][P+]([O-])([O-])[O-]', 'trisodium phosphate', '磷酸三钠');
for (const [s, en, zh] of [
  ['[Li+]', 'lithium', '锂'], ['[Na+]', 'sodium', '钠'], ['[K+]', 'potassium', '钾'],
  ['[Rb+]', 'rubidium', '铷'], ['[Cs+]', 'caesium', '铯'], ['[Ag+]', 'silver', '银'], ['[NH4+]', 'ammonium', '铵'],
]) add('monatomic-' + s, s + '.[Cl-]', en + ' chloride', '氯化' + zh);
for (const [s, en, zh] of [
  ['[Mg+2]', 'magnesium', '镁'], ['[Ca+2]', 'calcium', '钙'], ['[Sr+2]', 'strontium', '锶'],
  ['[Ba+2]', 'barium', '钡'], ['[Zn+2]', 'zinc', '锌'],
]) add('divalent-' + s, s + '.[Cl-].[Cl-]', en + ' dichloride', '二氯化' + zh);
add('aluminium', '[Al+3].[Cl-].[Cl-].[Cl-]', 'aluminium trichloride', '三氯化铝');
for (const [s, en, zh] of [['[F-]', 'fluoride', '氟'], ['[Br-]', 'bromide', '溴'], ['[I-]', 'iodide', '碘']]) {
  add('halide-' + s, '[Na+].' + s, 'sodium ' + en, zh + '化钠');
}
add('organic-isotope-control', '[Na+].C[13C](=O)[O-]', 'sodium (1-¹³C)acetate', '(1-¹³C)乙酸钠');
add('ammonium-acetate', '[NH4+].CC(=O)[O-]', 'ammonium acetate', '乙酸铵');
add('explicit-hydrogen-ammonium', '[H][N+]([H])([H])[H].[Cl-]', 'ammonium chloride', '氯化铵');
add('explicit-hydrogen-hydroxide', '[Na+].[O-][H]', 'sodium hydroxide', '氢氧化钠');
add('explicit-hydrogen-bicarbonate', '[Na+].[O-]C(=O)O[H]', 'sodium hydrogen carbonate', '碳酸氢钠');
// No guessing from an isolated ion or a neutral mixture. These paths either
// retain their documented support (the neutral amine/HCl record) or refuse.
add('hydrochloride-control', 'CN.Cl', 'methanamine hydrochloride', '甲胺盐酸盐(1/1)');
for (const [id, s] of [
  ['neutral-water-adduct', '[Na+].[Cl-].O'], ['neutral-organic-adduct', '[Na+].[Cl-].C'],
  ['neutral-unknown-inorganic', 'C[N+](C)(C)C.[Cl-].N'],
  ['uncharged-components', 'CN.O=N(=O)O'], ['unbalanced-charge', '[Na+].[Na+].[C-]#N'],
  ['standalone-cyanide-isomer', '[C-]=N'], ['standalone-carbonate-isomer', '[O-]O[C-]=O'],
]) add(id, s, null, null);
add('standalone-cyanide', '[C-]#N','cyanide ion','氰根离子');
add('standalone-carbonate', '[O-]C(=O)[O-]','carbonate ion','碳酸根离子');
for (const s of ['[O-]ON=O', '[C-]#[N+][S-]', '[O-]O[C-]=O', '[O-]O[C-]O']) {
  // The carbon peroxide examples have the same formula/net charge as
  // carbonate or hydrogen carbonate, but a different actual graph.
  const divalent = s === '[O-]O[C-]=O';
  add('reject-connectivity-' + s, (divalent ? '[Na+].[Na+].' : '[Na+].') + s, null, null);
  add('reject-organic-cation-' + s, (divalent ? '[Ca+2].' : 'C[N+](C)(C)C.') + s, null, null);
}
// I03 intentionally turns these formerly refused exact graphs into names.
// First independent expectations were fixed in i03-oracles.json before
// implementation; these additional compositions use the same read P-82 /
// CCS 2017 9.2.2 derivations, not product-output snapshots. Graph/H/charge
// mutations below remain refusal controls.
for (const [s, n, en, zh, ide] of [
  ['[13C-]#N', 1, '(¹³C)cyanide', '(¹³C)氰', true],
  ['[C-]#[15N]', 1, '(¹⁵N)cyanide', '(¹⁵N)氰', true],
  ['[18O-][N+](=O)[O-]', 1, '(¹⁸O)nitrate', '(¹⁸O)硝酸'],
  ['[O-][13C](=O)[O-]', 2, '(¹³C)carbonate', '(¹³C)碳酸'],
  ['[18O-]C(=O)[O-]', 2, '(¹⁸O)carbonate', '(¹⁸O)碳酸'],
  ['O[13C](=O)[O-]', 1, 'hydrogen (¹³C)carbonate', '(¹³C)碳酸氢'],
  ['[2H]OC(=O)[O-]', 1, '(²H)hydrogen carbonate', '碳酸(²H)氢'],
  ['[S-][13C]#N', 1, '(¹³C)thiocyanate', '(¹³C)硫氰酸'],
  ['[34S-]C#N', 1, '(³⁴S)thiocyanate', '(³⁴S)硫氰酸'],
  ['[S-]C#[15N]', 1, '(¹⁵N)thiocyanate', '(¹⁵N)硫氰酸'],
]) {
  const az = zh + (ide ? '化' : '');
  add('isotope-' + s, '[Na+].'.repeat(n) + s, (n === 1 ? 'sodium ' : 'disodium ') + en, az + (n === 1 ? '钠' : '二钠'));
  add('isotope-organic-cation-' + s, (n === 1 ? 'C[N+](C)(C)C.' : '[Ca+2].') + s,
    (n === 1 ? 'N,N,N-trimethylmethanaminium ' : 'calcium ') + en, az + (n === 1 ? '四甲基铵' : '钙'));
}
add('isotope-22Na', '[22Na+].CC(=O)[O-]', '(²²Na)sodium acetate', '乙酸(²²Na)钠');
add('isotope-15NH4', '[15NH4+].[Cl-]', '(¹⁵N)ammonium chloride', '氯化(¹⁵N)铵');
add('isotope-deuterated-ammonium', '[2H][NH3+].[Cl-]', '(²H₁)ammonium chloride', '氯化(²H₁)铵');

let seed = 1026001;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const shuffle = (xs) => { xs = [...xs]; for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };
let checks = 0, failures = 0;
const rows = [];
const check = (ok, label) => { checks++; if (!ok) { failures++; console.error('FAIL: ' + label); } };
const result = (input) => Object.fromEntries(['en', 'zh'].map((l) => [l, nameStructure(input, l)]));
const signature = (r) => JSON.stringify(['en', 'zh'].map((l) => r[l].ok ? r[l].name : [false, r[l].reason]));
for (const c of cases) {
  const d = new Doc();
  io.addMolToDoc(d, io.smilesToMol(c.smiles), {});
  const getInput = (doc) => {
    const groups = namingGroups(doc, [...doc.atoms.keys()]);
    check(groups.length === 1, c.id + ': one salt record');
    const r = namingInputGroup(doc, groups[0]);
    check(!!r.input, c.id + ': readable input');
    return r.input;
  };
  const input = getInput(d), base = result(input);
  for (const l of ['en', 'zh']) check(c.expected[l] === null ? !base[l].ok : base[l].ok && base[l].name === c.expected[l], c.id + ' ' + l + ': ' + JSON.stringify(base[l]));
  const permutations = [];
  for (let k = 0; k < 8; k++) {
    const json = d.toJSON();
    json.atoms = shuffle(json.atoms);
    json.bonds = shuffle(json.bonds).map((b) => rnd() < 0.5 ? b : { ...b, a: b.b, b: b.a });
    const p = result(getInput(Doc.fromJSON(json)));
    const same = signature(base) === signature(p);
    check(same, c.id + ': permutation ' + k);
    permutations.push(same);
  }
  rows.push({ ...c, result: base, permutations });
}

// Direct API controls use exact graph properties, without relying on RDKit
// sanitization to filter altered formal charges, hydrogens or bond orders.
const atom = (el, h = 0, charge = 0) => ({ el, h, charge });
const graph = (atoms, edges) => ({ atoms, bonds: edges.map(([a, b, order]) => ({ a, b, order })) });
const mono = graph([atom('Na', 0, 1)], []);
const nitrate = graph([atom('N', 0, 1), atom('O'), atom('O', 0, -1), atom('O', 0, -1)], [[0, 1, 2], [0, 2, 1], [0, 3, 1]]);
const mutations = [
  ['nitrate-charge-redistribution', (g) => { g.atoms[0].charge = 0; g.atoms[1].charge = 1; }],
  ['nitrate-bond-order', (g) => { g.bonds[0].order = 1; }],
  ['nitrate-extra-bond', (g) => { g.bonds.push({ a: 1, b: 2, order: 1 }); }],
  ['nitrate-duplicate-bond', (g) => { g.bonds.push({ a: 0, b: 2, order: 1 }); }],
  ['nitrate-isotope', (g) => { g.atoms[0].iso = 15; }],
  ['nitrate-specified-stereo', (g) => { g.cip = { atoms: [[0, 'R']] }; }],
];
for (const [id, mutate] of mutations) {
  const ion = structuredClone(nitrate); mutate(ion);
  const actual = result({ components: [mono, ion] });
  for (const l of ['en', 'zh']) check(id === 'nitrate-isotope'
    ? actual[l].ok && actual[l].name === (l === 'en' ? 'sodium (¹⁵N)nitrate' : '(¹⁵N)硝酸钠')
    : !actual[l].ok, id + ' ' + l);
  rows.push({ id, directInput: ion, expected: id === 'nitrate-isotope' ? 'I03-labelled-nitrate' : 'refuse', result: actual });
}
// Same formula, net charge and heavy-atom connectivity as bicarbonate;
// the hydrogen has been moved from oxygen onto the carbon centre.
const misplacedH = graph([atom('C', 1), atom('O'), atom('O', 0, -1), atom('O')], [[0, 1, 2], [0, 2, 1], [0, 3, 1]]);
const misplacedResult = result({ components: [mono, misplacedH] });
for (const l of ['en', 'zh']) check(!misplacedResult[l].ok, 'bicarbonate-hydrogen-position ' + l);
rows.push({ id: 'bicarbonate-hydrogen-position', directInput: misplacedH, expected: 'refuse', result: misplacedResult });
const explicitAmmonium = graph([atom('N', 0, 1), atom('H'), atom('H'), atom('H'), atom('H')], [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]]);
const explicitResult = result({ components: [explicitAmmonium, graph([atom('Cl', 0, -1)], [])] });
for (const [l, expected] of [['en', 'ammonium chloride'], ['zh', '氯化铵']]) check(explicitResult[l].ok && explicitResult[l].name === expected, 'explicit-hydrogen-raw-input ' + l);
rows.push({ id: 'explicit-hydrogen-raw-input', directInput: explicitAmmonium, expected: { en: 'ammonium chloride', zh: '氯化铵' }, result: explicitResult });
const summary = { cases: cases.length, directMutations: mutations.length + 1, directPositiveControls: 1, permutations: cases.length * 8, checks, failures };
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ scope: 'Offline isolated engine/application-input regression; not native Windows or normative certification', summary, rows }, null, 2));
console.log(JSON.stringify(summary));
process.exitCode = failures ? 1 : 0;
