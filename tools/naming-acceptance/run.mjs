// Naming acceptance run: every structure of a frozen set is named through the
// app's own path (SMILES → drawing → engine input → engine), English and
// Chinese, and compared with the expected names (classify.mjs).
//
//   node tools/naming-acceptance/run.mjs [dev|holdout|all] [out.json] [--set=set-v1.json] [--judgements=judgements.json]
//
// The sets are frozen: entries are never removed or edited. What is learnt
// about an expected name or an engine name afterwards goes into the
// judgements file (each judgement names the exact engine output it is about,
// so a changed output falls back to "unconfirmed") and into the OPSIN files
// (opsin-expected.json, opsin-engine.json: name → SMILES as OPSIN parsed it,
// or null when OPSIN could not parse it).
//
// A SMILES with several dot-separated components is one record (a salt): it
// is named as one, as the app names a record of several structures.
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { makeClassifier, makeSame, GROUP, norm } from './classify.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const mod = (f) => import(pathToFileURL(path.join(root, 'frontend/dist/js', f)).href);
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
(await mod('rdkit.js')).setRDKit(RD);
const { Doc } = await mod('model.js');
const io = await mod('io.js');
const namer = await mod('namer.js');
const { nameStructure } = await mod('naming.js');

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const pos = args.filter((x) => !x.startsWith('--'));
const split = pos[0] || 'dev';
const outFile = pos[1] || null;
const readJson = (f, d) => { const p = path.isAbsolute(f) ? f : path.join(here, f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : d; };
const set = readJson(opt('set', 'set-v1.json'), []);
const J = readJson(opt('judgements', 'judgements.json'), { entries: [], errata: [] });
const opsin = { ...readJson('opsin-expected.json', {}), ...readJson('opsin-engine.json', {}), ...readJson('opsin-relative-cx.json', {}) };
const sameStructure = makeSame(RD);
const classify = makeClassifier({ judgements: J, opsin, sameStructure });

const docOf = (text) => {
  const d = new Doc();
  const r = io.parseChemText(text);
  const mols = r.kind === 'smiles' ? [io.smilesToMol(text)] : r.mols;
  for (const m of mols) io.addMolToDoc(d, m, {});
  return d;
};
// the engine input of the entry (timed: the part before the engine – drawing
// model, valence check, RDKit CIP – as the app does it)
function inputOf(smi) {
  let d;
  const t0 = performance.now();
  try { d = docOf(smi); } catch (e) { return { error: true, errorKind: 'input', reason: '无法读入：' + (e.message || e), ms: performance.now() - t0 }; }
  const groups = namer.namingGroups ? namer.namingGroups(d, [...d.atoms.keys()]) : namer.namingTargets(d, [...d.atoms.keys()]).map((f) => ({ frags: [f] }));
  if (!groups.length) return { reason: '没有可命名的结构', ms: performance.now() - t0 };
  if (groups.length > 1) return { reason: '多个互不相关的结构：分别命名', ms: performance.now() - t0 };
  const r = namer.namingInputGroup ? namer.namingInputGroup(d, groups[0]) : namer.namingInput(d, groups[0].frags[0]);
  return { ...r, ms: performance.now() - t0 };
}

const rows = [];
const t0 = Date.now();
for (const e of set) {
  if (split !== 'all' && e.split !== split) continue;
  const inp = inputOf(e.smiles);
  const res = {};
  const ms = { input: +inp.ms.toFixed(2) };
  for (const lang of ['en', 'zh']) {
    if (!inp.input) { res[lang] = { ok: false, reason: inp.reason, ...(inp.error ? {error:true,errorKind:inp.errorKind} : {}) }; continue; }
    const t = performance.now();
    try { res[lang] = nameStructure(inp.input, lang); } catch (err) { res[lang] = { ok: false, error: true, reason: '命名程序出错：' + (err.message || err) }; }
    ms[lang] = +(performance.now() - t).toFixed(2);
    // (a record: the units of all its components)
    res[lang].units = inp.input.components ? inp.input.components.reduce((t, c) => t + (c.stereoUnits || 0), 0) : inp.input.stereoUnits;
  }
  const en = res.en, zh = res.zh;
  const ce = classify(e, 'en', en), cz = classify(e, 'zh', zh);
  rows.push({
    id: e.id, cat: e.cat, family: e.family || null, split: e.split, smiles: e.smiles,
    en_exp: e.en, en_alt: e.en_alt || null, en: en.ok ? en.name : null, en_reason: en.ok ? null : en.reason, en_status: ce.status, en_rule: ce.ruleStatus || null, en_basis: ce.basis, en_opsin: ce.opsin,
    zh_exp: e.zh, zh_basis: e.zh_basis, zh: zh.ok ? zh.name : null, zh_reason: zh.ok ? null : zh.reason, zh_status: cz.status, zh_judgement: cz.basis,
    ms,
  });
}
const count = (list, k) => { const o = {}; for (const r of list) o[r[k]] = (o[r[k]] || 0) + 1; return o; };
const group = (c) => { const o = { 成功: 0, 拒绝: 0, 未确认: 0, 错名: 0, 不适用: 0 }; for (const [k, v] of Object.entries(c)) o[GROUP[k]] += v; return o; };
const by = {};
for (const r of rows) (by[r.cat.split('-')[0]] ||= []).push(r);
const tot = { n: rows.length, en: count(rows, 'en_status'), zh: count(rows, 'zh_status') };
tot.enGroup = group(tot.en); tot.zhGroup = group(tot.zh);
const strata = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, { n: v.length, en: group(count(v, 'en_status')), zh: group(count(v, 'zh_status')) }]));
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ set: opt('set', 'set-v1.json'), split, when: new Date().toISOString(), ms: Date.now() - t0, total: tot, byStratum: strata, rows }, null, 1));
console.log(`split ${split}: ${rows.length} structures, ${Date.now() - t0} ms`);
console.log('en', JSON.stringify(tot.en), JSON.stringify(tot.enGroup));
console.log('zh', JSON.stringify(tot.zh), JSON.stringify(tot.zhGroup));
for (const [k, v] of Object.entries(strata).sort((a, b) => +a[0] - +b[0])) console.log(k.padStart(3), String(v.n).padStart(4), 'en', JSON.stringify(v.en), 'zh', JSON.stringify(v.zh));
void norm;
