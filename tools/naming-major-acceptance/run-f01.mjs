import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRuntime, permuteInput } from './runtime.mjs';
import { assessLanguage } from './contract.mjs';
const rt = await createRuntime();
const baselineRoot = process.env.NAMING_BASELINE_ROOT || fileURLToPath(new URL('../../../../baseline127/OpenDraw/', import.meta.url));
if (!fs.existsSync(baselineRoot)) throw new Error('Set NAMING_BASELINE_ROOT to an independently unpacked 1.0.27 source');
const baseline = await createRuntime(baselineRoot);
const pkg = process.env.NAMING_PACKAGE || 'F01';
const own = JSON.parse(fs.readFileSync(new URL(`./${pkg.toLowerCase()}-oracles.json`, import.meta.url)));
const first = JSON.parse(fs.readFileSync(new URL('./first-oracles.json', import.meta.url)));
const cases = [...own.cases, ...first.rows.filter((r) => r.package === pkg).map((r) => ({ id: r.id, smiles: r.smiles, en: r.en.name, bad: r.negativeAnswers.en.map((a) => a.name) }))];
const rows = [];
for (const c of cases) {
  const r = rt.input(c.smiles), result = r.input ? rt.nameStructure(r.input, 'en') : { ok: false, reason: r.reason };
  const permutations = [];
  if (r.input) for (let seed = 1; seed <= 8; seed++) {
    const p = rt.nameStructure(permuteInput(r.input, seed), 'en');
    permutations.push({ seed, result: p, same: p.ok === result.ok && (p.ok ? p.name === result.name : p.reason === result.reason) });
  }
  const previous = baseline.name(c.smiles, 'en');
  const role = previous.ok && previous.name === c.en ? 'control' : 'target';
  const entry = { languagePlan: { en: { role, expectedStatus: 'name', baselineStatus: previous.ok ? 'named' : 'refused', normativeExpected: { name: c.en, reviewState: 'verified' } } } };
  const judgement = assessLanguage(entry, 'en', result);
  const negativeJudgements = c.bad.map((name) => ({ name, ...assessLanguage(entry, 'en', { ok: true, name }) }));
  rows.push({ ...c, canonical: rt.canonical(c.smiles), languagePlan: entry.languagePlan.en, baseline: previous, result, judgement, pass: judgement.status === 'correct', negativeAnswersRejected: negativeJudgements.every((a) => a.status === 'wrong' && !a.countsAsNewSuccess), negativeJudgements, permutations });
}
const zhRows = [];
for (const c of [...own.cases.filter((r) => r.zh), ...(own.chineseOracles || [])]) {
  const r = rt.input(c.smiles), result = r.input ? rt.nameStructure(r.input, 'zh') : { ok: false, reason: r.reason };
  const previous = baseline.name(c.smiles, 'zh');
  const role = previous.ok && [c.zh, ...(c.zh_alt || [])].includes(previous.name) ? 'control' : 'target';
  const entry = { languagePlan: { zh: { role, expectedStatus: 'name', baselineStatus: previous.ok ? 'named' : 'refused', normativeExpected: { name: c.zh, acceptedAlternatives: c.zh_alt || [], reviewState: 'verified' } } } };
  const judgement = assessLanguage(entry, 'zh', result);
  const negativeJudgements = (c.badZh || []).map((name) => ({ name, ...assessLanguage(entry, 'zh', { ok: true, name }) }));
  const permutations = [];
  if (r.input) for (let seed = 1; seed <= 8; seed++) {
    const p = rt.nameStructure(permuteInput(r.input, seed), 'zh');
    permutations.push({ seed, result: p, same: p.ok === result.ok && (p.ok ? p.name === result.name : p.reason === result.reason) });
  }
  zhRows.push({ ...c, canonical: rt.canonical(c.smiles), languagePlan: entry.languagePlan.zh, baseline: previous, result, judgement, pass: judgement.status === 'correct', negativeAnswersRejected: negativeJudgements.length > 0 && negativeJudgements.every((a) => a.status === 'wrong' && !a.countsAsNewSuccess), negativeJudgements, permutations });
}
const report = { checks: rows.length, correct: rows.filter((r) => r.pass).length, zhChecks: zhRows.length, zhCorrect: zhRows.filter((r) => r.pass).length, permutationDifferences: [...rows, ...zhRows].flatMap((r) => r.permutations).filter((p) => !p.same).length, rows, zhRows };
report.uniqueStructures = new Set([...rows, ...zhRows].map((r) => r.canonical)).size;
report.formalUniqueStructures = new Set([...rows, ...zhRows].filter((r) => r.population !== 'coverage').map((r) => r.canonical)).size;
report.coverageUniqueStructures = new Set([...rows, ...zhRows].filter((r) => r.population === 'coverage').map((r) => r.canonical)).size;
report.newSuccesses = Object.fromEntries([['en', rows], ['zh', zhRows]].map(([l, rs]) => [l, new Set(rs.filter((r) => r.population !== 'coverage' && r.judgement.countsAsNewSuccess).map((r) => r.canonical)).size]));
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(report, null, 2));
console.log(JSON.stringify({ package: pkg, uniqueStructures: report.uniqueStructures, checks: report.checks, correct: report.correct, zhChecks: report.zhChecks, zhCorrect: report.zhCorrect, newSuccesses: report.newSuccesses, permutationDifferences: report.permutationDifferences, wrongAnswersRejected: [...rows, ...zhRows].filter((r) => r.negativeAnswersRejected).length, failures: [...rows, ...zhRows].filter((r) => !r.pass).map((r) => ({ id: r.id, smiles: r.smiles, expected: r.zh || r.en, result: r.result })) }));
process.exitCode = report.correct === report.checks && report.zhCorrect === report.zhChecks && !report.permutationDifferences && [...rows, ...zhRows].every((r) => r.negativeAnswersRejected) ? 0 : 1;
