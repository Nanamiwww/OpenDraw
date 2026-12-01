// Offline application-path controls for component multipliers (CHEM-26-01).
// IUPAC 2013 P-16.3.6(a),(e), P-16.5: distinguish a component's own
// hydrogen/di... prefix from the number of those components in a salt.
// node tools/test_salt_multipliers.mjs [evidence.json]
// OPENDRAW_NAMING_JS may select an unchanged archived engine for comparison.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeClassifier, makeSame } from './naming-acceptance/classify.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const mod = (n) => import(pathToFileURL(path.join(root, 'frontend/dist/js', n)).href);
const RD = await require(path.join(root, 'frontend/dist/lib/RDKit_minimal.js'))({ locateFile: () => path.join(root, 'frontend/dist/lib/RDKit_minimal.wasm') });
(await mod('rdkit.js')).setRDKit(RD);
const { Doc } = await mod('model.js');
const io = await mod('io.js');
const { namingInputGroup, namingGroups } = await mod('namer.js');
const engine = await import(pathToFileURL(process.env.OPENDRAW_NAMING_JS || path.join(root, 'frontend/dist/js/naming.js')).href);
const { nameStructure, legacySaltNameIssue, NAMING_VERSION } = engine;
const cases = [];
const add = (id, smiles, en, zh = undefined) => cases.push({ id, smiles, en, zh });
const bicarbonate = 'OC(=O)[O-]', bisulfate = 'OS(=O)(=O)[O-]', dihydrogenphosphate = 'OP(=O)(O)[O-]';
const labelledBicarbonate = 'O[13C](=O)[O-]';
const mixedBicarbonate = '[Ca+2].' + labelledBicarbonate + '.' + bicarbonate;
add('labelled-bicarbonate', mixedBicarbonate, NAMING_VERSION >= 18 ? 'calcium hydrogen (¹³C)carbonate hydrogen carbonate' : null, null);
if (NAMING_VERSION >= 18) {
  add('identical-labelled-bicarbonates', '[Ca+2].' + labelledBicarbonate + '.' + labelledBicarbonate,
    'calcium bis[hydrogen (¹³C)carbonate]', '二[(¹³C)碳酸氢]钙');
  add('mixed-bicarbonate-magnesium', '[Mg+2].' + labelledBicarbonate + '.' + bicarbonate,
    'magnesium hydrogen (¹³C)carbonate hydrogen carbonate', null);
}
add('audit-calcium-bicarbonate', '[Ca+2].' + [bicarbonate, bicarbonate].join('.'), 'calcium bis(hydrogen carbonate)', '二碳酸氢钙');
add('audit-calcium-bisulfate', '[Ca+2].' + [bisulfate, bisulfate].join('.'), 'calcium bis(hydrogen sulfate)', '二硫酸氢钙');
add('audit-calcium-dihydrogenphosphate', '[Ca+2].' + [dihydrogenphosphate, dihydrogenphosphate].join('.'), 'calcium bis(dihydrogen phosphate)', '二磷酸二氢钙');
add('audit-calcium-hydrogenphosphate', '[Ca+2].OP(=O)([O-])[O-]', 'calcium hydrogen phosphate', '磷酸氢钙');
add('audit-magnesium-bicarbonate', '[Mg+2].' + [bicarbonate, bicarbonate].join('.'), 'magnesium bis(hydrogen carbonate)', '二碳酸氢镁');
add('audit-aluminium-bicarbonate', '[Al+3].' + [bicarbonate, bicarbonate, bicarbonate].join('.'), 'aluminium tris(hydrogen carbonate)', '三碳酸氢铝');
add('audit-aluminium-dihydrogenphosphate', '[Al+3].' + [dihydrogenphosphate, dihydrogenphosphate, dihydrogenphosphate].join('.'), 'aluminium tris(dihydrogen phosphate)', '三磷酸二氢铝');
// Keep the engine's existing cation spelling; this repair changes the anion
// count, not the independently named organic cation.
add('audit-methane-diaminium-bicarbonate', '[NH3+]C[NH3+].' + [bicarbonate, bicarbonate].join('.'), 'methanebis(aminium) bis(hydrogen carbonate)');
add('audit-ethane-diaminium-bicarbonate', '[NH3+]CC[NH3+].' + [bicarbonate, bicarbonate].join('.'), 'ethane-1,2-bis(aminium) bis(hydrogen carbonate)');
add('audit-ethane-diaminium-bisulfate', '[NH3+]CC[NH3+].' + [bisulfate, bisulfate].join('.'), 'ethane-1,2-bis(aminium) bis(hydrogen sulfate)');
add('audit-sodium-bicarbonate-control', '[Na+].' + bicarbonate, 'sodium hydrogen carbonate', '碳酸氢钠');
add('audit-calcium-carbonate-control', '[Ca+2].[O-]C(=O)[O-]', 'calcium carbonate', '碳酸钙');
add('audit-calcium-sulfate-control', '[Ca+2].[O-]S(=O)(=O)[O-]', 'calcium sulfate', '硫酸钙');
add('audit-calcium-chloride-control', '[Ca+2].[Cl-].[Cl-]', 'calcium dichloride', '二氯化钙');
add('audit-calcium-acetate-control', '[Ca+2].CC(=O)[O-].CC(=O)[O-]', 'calcium diacetate', '二乙酸钙');
add('ammonium-sulfate-control', '[NH4+].[NH4+].[O-]S(=O)(=O)[O-]', 'diammonium sulfate', '硫酸二铵');
add('ammonium-phosphate-control', '[NH4+].[NH4+].[NH4+].[O-]P(=O)([O-])[O-]', 'triammonium phosphate', '磷酸三铵');
add('sodium-hydrogenphosphate-control', '[Na+].[Na+].OP(=O)([O-])[O-]', 'disodium hydrogen phosphate', '磷酸氢二钠');
add('sodium-dihydrogenphosphate-control', '[Na+].' + dihydrogenphosphate, 'sodium dihydrogen phosphate', '磷酸二氢钠');
add('magnesium-dihydrogenphosphate', '[Mg+2].' + [dihydrogenphosphate, dihydrogenphosphate].join('.'), 'magnesium bis(dihydrogen phosphate)', '二磷酸二氢镁');
add('organic-dihydrogenphosphate', '[NH3+]CC[NH3+].' + [dihydrogenphosphate, dihydrogenphosphate].join('.'), 'ethane-1,2-bis(aminium) bis(dihydrogen phosphate)');
add('repeated-organic-cation-control', 'C[NH3+].C[NH3+].OP(=O)([O-])[O-]', 'bis(methanaminium) hydrogen phosphate');
const bf4 = 'F[B-](F)(F)F', pf6 = 'F[P-](F)(F)(F)(F)F';
add('sodium-bf4-control', '[Na+].' + bf4, 'sodium tetrafluoroborate', '四氟硼酸钠');
add('sodium-pf6-control', '[Na+].' + pf6, 'sodium hexafluorophosphate', '六氟磷酸钠');
add('organic-bis-bf4', '[NH3+]CC[NH3+].' + [bf4, bf4].join('.'), 'ethane-1,2-bis(aminium) bis(tetrafluoroborate)');
add('zinc-bis-pf6', '[Zn+2].' + [pf6, pf6].join('.'), 'zinc bis(hexafluorophosphate)', '二(六氟磷酸)锌');
add('hydrogenphosphate-multiple', '[Al+3].[Al+3].OP(=O)([O-])[O-].OP(=O)([O-])[O-].OP(=O)([O-])[O-]', 'dialuminium tris(hydrogen phosphate)', '三磷酸氢二铝');
add('explicit-hydrogen-acid-control', '[Ca+2].[H]OC(=O)[O-].[H]OC(=O)[O-]', 'calcium bis(hydrogen carbonate)', '二碳酸氢钙');
add('resonance-acid-control', '[Ca+2].O[S+2]([O-])([O-])[O-].OS(=O)(=O)[O-]', 'calcium bis(hydrogen sulfate)', '二硫酸氢钙');
for (const [id, smi] of [
  ['unbalanced-one-bicarbonate', '[Ca+2].' + bicarbonate],
  ['unbalanced-sulfate', '[Na+].[O-]S(=O)(=O)[O-]'],
  ['connectivity-isomer', '[Ca+2].[O-]ON=O.[O-]ON=O'],
  ['neutral-adduct', '[Ca+2].' + [bicarbonate, bicarbonate].join('.') + '.O'],
]) add(id, smi, null, null);

let state = 26127, checks = 0, failures = 0;
const rnd = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const check = (ok, msg) => { checks++; if (!ok) { failures++; console.error('FAIL ' + msg); } };
// OPSIN 2.10.0 parsed the literal English reference into this three-ion graph.
if (NAMING_VERSION >= 18) check(makeSame(RD)(mixedBicarbonate, 'C(O)([O-])=O.[13C](O)([O-])=O.[Ca+2]'), 'mixed bicarbonate OPSIN structure');
const inputFor = (d) => { const groups = namingGroups(d, [...d.atoms.keys()]); if (groups.length !== 1) throw Error('one record expected'); const r = namingInputGroup(d, groups[0]); if (!r.input) throw Error(r.reason); return r.input; };
const result = (input) => Object.fromEntries(['en', 'zh'].map((l) => [l, nameStructure(input, l)]));
const signature = (r) => JSON.stringify(['en', 'zh'].map((l) => r[l].ok ? r[l].name : [false, r[l].reason]));
const rows = [], legacyRows = [];
if (NAMING_VERSION >= 18) {
  const {nameSrc,nameStale,nameRuleCheckPending} = await mod('identity.js');
  const {setRDKit} = await mod('rdkit.js');
  const bridge = 'C1=CC2[18O]C1c1ccccc12';
  for (const [smi, lang, text, expected] of [
    [bridge,'en','1,4-dihydro(¹⁸O)-1,4-epoxynaphthalene','rules'],
    [bridge,'zh','1,4-二氢(¹⁸O)-1,4-氧桥萘','rules'],
    [mixedBicarbonate,'zh','(¹³C)碳酸氢碳酸氢钙','rules'],
    [mixedBicarbonate,'en','calcium hydrogen (¹³C)carbonate hydrogen carbonate',null],
    [mixedBicarbonate,'zh','手写标记 (¹³C)碳酸氢钙',null],
    ['[Ca+2].' + labelledBicarbonate + '.' + labelledBicarbonate,'zh','二[(¹³C)碳酸氢]钙',null],
  ]) {
    const d = new Doc(); io.addMolToDoc(d,io.smilesToMol(smi),{});
    const atoms = [...d.atoms.keys()], src = nameSrc(d,atoms);
    const auto = d.addText(0,0,text,{gen:{atoms,src,lang,ver:17,eng:'OpenDraw 1.0.41'}});
    const ordinary = d.addText(0,0,text);
    check(nameStale(d,auto) === expected, 'revision-17 automatic label ' + text);
    check(nameStale(d,ordinary) === null, 'user label survives ' + text);
    if (expected) {
      setRDKit(null);
      try { check(nameRuleCheckPending(auto,d), 'revision-17 isotope check pending ' + text); }
      finally { setRDKit(RD); }
    }
  }
}
for (const c of cases) {
  const d = new Doc(); io.addMolToDoc(d, io.smilesToMol(c.smiles), {});
  const input = inputFor(d), base = result(input);
  check(c.en == null ? !base.en.ok : base.en.ok && base.en.name === c.en, c.id + ' en ' + JSON.stringify(base.en));
  if (c.zh !== undefined) check(c.zh == null ? !base.zh.ok : base.zh.ok && base.zh.name === c.zh, c.id + ' zh ' + JSON.stringify(base.zh));
  const permutations = [];
  for (let k = 0; k < 8; k++) {
    const j = d.toJSON(); j.atoms = shuffle(j.atoms); j.bonds = shuffle(j.bonds).map((b) => rnd() < .5 ? b : { ...b, a: b.b, b: b.a });
    const p = result(inputFor(Doc.fromJSON(j))), equal = signature(base) === signature(p); permutations.push(equal); check(equal, c.id + ' order ' + k);
  }
  rows.push({ ...c, input, result: base, permutations });
}
if (legacySaltNameIssue) for (const [id, smiles, lang, oldText, expected] of [
  ['old-acid-multiplier', '[Ca+2].' + [bicarbonate, bicarbonate].join('.'), 'en', 'calcium dihydrogen carbonate', true],
  ['current-acid-name', '[Ca+2].' + [bicarbonate, bicarbonate].join('.'), 'en', 'calcium bis(hydrogen carbonate)', false],
  ['correct-old-chinese-acid', '[Ca+2].' + [bicarbonate, bicarbonate].join('.'), 'zh', '二碳酸氢钙', false],
  ['correct-simple-chloride', '[Ca+2].[Cl-].[Cl-]', 'en', 'calcium dichloride', false],
  ['old-13c-counterion-en', 'C[N+](C)(C)C.[13C-]#N', 'en', 'N,N,N-trimethylmethanaminium cyanide', true],
  ['old-13c-counterion-zh', 'C[N+](C)(C)C.[13C-]#N', 'zh', '氰化四甲基铵', true],
  ['old-peroxide-counterion-en', 'C[N+](C)(C)C.[O-]ON=O', 'en', 'N,N,N-trimethylmethanaminium nitrate', true],
  ['old-peroxide-counterion-zh', 'C[N+](C)(C)C.[O-]ON=O', 'zh', '硝酸四甲基铵', true],
  ['correct-nitrate-control', 'C[N+](C)(C)C.[O-][N+](=O)[O-]', 'zh', '硝酸四甲基铵', false],
  ['correct-organic-isotope', '[Na+].C[13C](=O)[O-]', 'en', 'sodium (1-¹³C)acetate', false],
  ['unrelated-auto-text', 'C[N+](C)(C)C.[13C-]#N', 'zh', '样品13C-氰根', false],
]) {
  const d = new Doc(); io.addMolToDoc(d, io.smilesToMol(smiles), {}); const actual = legacySaltNameIssue(inputFor(d), lang, oldText);
  check(actual === expected, id + ' legacy check'); legacyRows.push({ id, smiles, lang, oldText, expected, actual });
}
// Test the acceptance boundary independently of the engine. These parsed
// structures are the audit's saved official OPSIN responses, not live calls.
// The failed phosphate parse cannot prove a wrong structure; it must remain
// unconfirmed, and none of the deliberately old answers may count as success.
const classifierRows = [];
for (const [id, smiles, good, bad, badParse, expectedBad] of [
  ['carbonate', '[Ca+2].OC(=O)[O-].OC(=O)[O-]', 'calcium bis(hydrogen carbonate)', 'calcium dihydrogen carbonate', 'C(O)(O)=O.[Ca]', 'wrong'],
  ['sulfate', '[Ca+2].OS(=O)(=O)[O-].OS(=O)(=O)[O-]', 'calcium bis(hydrogen sulfate)', 'calcium dihydrogen sulfate', 'S(=O)(=O)(O)O.[Ca]', 'wrong'],
  ['phosphate', '[Ca+2].OP(=O)(O)[O-].OP(=O)(O)[O-]', 'calcium bis(dihydrogen phosphate)', 'calcium didihydrogen phosphate', null, 'unconfirmed'],
]) {
  const classify = makeClassifier({ judgements: { entries: [], errata: [] }, opsin: { [good]: smiles, [bad]: badParse }, sameStructure: makeSame(RD) });
  const entry = { id: 'mult-' + id, smiles, en: good, zh: null, expect: 'name' };
  const old = classify(entry, 'en', { ok: true, name: bad }), control = classify(entry, 'en', { ok: true, name: good });
  check(old.status === expectedBad, 'classifier rejects old ' + id + ': ' + old.status);
  check(control.status === 'match', 'classifier correct ' + id + ': ' + control.status);
  classifierRows.push({ id, bad, good, old, control });
}
const summary = { cases: cases.length, auditCases: 15, permutations: cases.length * 8, legacyCases: legacyRows.length, classifierCases: classifierRows.length * 2, checks, failures };
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify({ scope: 'B: offline application-input/engine tests, not native Windows or normative certification', summary, rows, legacyRows, classifierRows }, null, 2));
console.log(JSON.stringify(summary)); process.exitCode = failures ? 1 : 0;
