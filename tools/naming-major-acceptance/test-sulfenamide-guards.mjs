// Exposed development regression only. No holdout/sealed input, UI or clipboard.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createRuntime, permuteInput } from './runtime.mjs';
const [out] = process.argv.slice(2);
if (!out || fs.existsSync(out)) throw Error('Provide a NEW output path');
const rt = await createRuntime(), prepared = rt.input('CSN').input;
const base = prepared.components ? prepared.components[0] : prepared;
const ni = base.atoms.findIndex(a => a.el === 'N'), si = base.atoms.findIndex(a => a.el === 'S');
if (ni < 0 || si < 0) throw Error('Missing source N/S');
const edits = [
  ['N-wrong-H', g => { g.atoms[ni].h = 1; }],
  ['S-wrong-H', g => { g.atoms[si].h = 1; }],
  ['N-charge', g => { g.atoms[ni].charge = 1; }],
  ['S-charge', g => { g.atoms[si].charge = -1; }],
  ['S-N-double', g => { g.bonds.find(b => (b.a === si && b.b === ni) || (b.a === ni && b.b === si)).order = 2; }],
  ['unsupported-S34', g => { g.atoms[si].iso = 34; }],
  ['unconsumed-N-CIP', g => { g.cip = { atoms: [[ni, 'R']], bonds: [] }; }],
  ['unconsumed-S-CIP', g => { g.cip = { atoms: [[si, 'R']], bonds: [] }; }]
];
const rows = [], checks = [];
for (const [id, edit] of edits) {
  const input = structuredClone(prepared), graph = input.components ? input.components[0] : input;
  edit(graph);
  const languages = {};
  for (const lang of ['en', 'zh']) {
    const result = rt.nameStructure(input, lang);
    checks.push({ ok: result.ok === false && !result.error && !!result.reason, why: id + ' ' + lang + ' normal refusal, never an ignored H/charge/bond/nuclide/CIP' });
    const permutations = Array.from({ length: 8 }, (_, i) => {
      const p = rt.nameStructure(permuteInput(input, i + 1), lang);
      // These deliberately invalid raw graphs can have multiple invalid
      // sites (S=N with unchanged NH2 makes both atoms invalid). Which
      // diagnostic is first can depend on atom order; every permutation
      // must still reject normally without a name or program exception.
      const safeRefusal = p.ok === false && !p.error && !!p.reason;
      checks.push({ ok: safeRefusal, why: id + ' ' + lang + ' order ' + (i + 1) + ' still refuses, no exception/name' });
      return { seed: i + 1, safeRefusal, sameReason: p.reason === result.reason, result: p };
    });
    languages[lang] = { result, permutations };
  }
  rows.push({ id, input, languages });
}
const controls = [];
for (const [smiles, en, zh] of [
  ['CSOC', 'methoxy(methyl)sulfane', '甲氧基(甲基)硫烷'],
  ['CS(=O)N', 'methanesulfinamide', '甲亚磺酰胺'],
  ['CS(=O)(=O)N', 'methanesulfonamide', '甲磺酰胺'],
  ['CSSC', '(methyldisulfanyl)methane', '二甲基二硫烷']
]) {
  const languages = {};
  for (const [lang, expected] of [['en', en], ['zh', zh]]) {
    const result = rt.name(smiles, lang);
    checks.push({ ok: result.ok && result.name === expected, why: smiles + ' ' + lang + ' adjacent existing family exact control' });
    languages[lang] = { expected, result };
  }
  controls.push({ smiles, languages });
}
const failures = checks.filter(c => !c.ok), report = { scope: 'Exposed development raw-information guards; not formal900, blind, native EXE or Office verification.', sourceSHA256: createHash('sha256').update(fs.readFileSync(new URL('../../frontend/dist/js/naming.js', import.meta.url))).digest('hex'), rows, controls, checks, summary: { rawMutations: rows.length, adjacentControls: controls.length, checks: checks.length, failed: failures.length } };
fs.writeFileSync(out, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.summary));
for (const f of failures) console.log('FAIL ' + f.why);
process.exitCode = failures.length ? 1 : 0;
