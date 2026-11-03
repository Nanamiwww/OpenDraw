// The acceptance report (markdown) from the runs of run.mjs, with the same
// runs of the previous version for comparison:
//
//   node tools/naming-acceptance/run.mjs all fixed.json
//   node tools/naming-acceptance/run.mjs dev dev.json --set=set-ext-v1.json
//   node tools/naming-acceptance/run.mjs holdout hold.json --set=set-ext-v1.json
//   (the same three runs with the previous version's sources → *-base.json)
//   node tools/naming-acceptance/report.mjs --fixed=fixed.json --fixed-base=fixed-base.json \
//        --dev=dev.json --dev-base=dev-base.json --hold=hold.json --hold-base=hold-base.json \
//        [--mixed=family,family] [--hold-detail=holdout-details.md] [--version=1.0.25 --base-version=1.0.24]
//        [--post-freeze='what changed in the engine after the holdout run'] > report.md
//
// Per language: 成功 (match + variant), 拒绝 (incl. correctly refused
// out-of-scope entries, shown apart), 未确认, 错名; per stratum; item-by-item
// transitions against the previous version; the lists of refusals (with the
// reason), variants (with the basis), unconfirmed and wrong names.
// The holdout's item lists go only to --hold-detail (a separate file), so the
// main report can be read without reading the holdout entries.
import fs from 'fs';

const args = process.argv.slice(2);
const opt = (k, d = null) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const load = (f) => (f ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
const VER = opt('version', '1.0.25'), BASE = opt('base-version', '1.0.24');
const fixed = load(opt('fixed')), fixedBase = load(opt('fixed-base'));
const dev = load(opt('dev')), devBase = load(opt('dev-base'));
const hold = load(opt('hold')), holdBase = load(opt('hold-base'));
const mixed = new Set((opt('mixed', '') || '').split(',').filter(Boolean));
const holdDetail = opt('hold-detail');

const GROUP = { match: '成功', variant: '成功', refused: '拒绝', 'refused-ok': '应拒绝', unconfirmed: '未确认', 'no-expect': '未确认', error: '未确认', wrong: '错名', na: '不适用' };
const KEYS = ['成功', '拒绝', '应拒绝', '未确认', '错名', '不适用'];
const STRATA = {
  1: '链（烷、烯、炔与常见基团）', 2: '碳环与苯环', 3: '常见单环杂环', 4: '其他单杂环（Hantzsch–Widman）', 5: '部分氢化、加成氢、内酯 / 内酰胺',
  6: '多个环、环与链', 7: '环集合（联环）', 8: '稠环', 9: '桥环、螺环', 10: '大环', 11: '更多官能团（酰卤、酸酐、亚胺、肟、脲、胍等）',
  12: '含硫官能团', 13: '磷、硼、硅', 14: '立体', 15: '同位素、离子、两性离子、盐', 16: '天然产物与药物骨架', 17: '范围外（应拒绝）',
  21: '磷（膦、氧化膦、膦酸 / 次膦酸 / 磷酸及酯）', 22: '硼（硼酸、硼酸酯、硼烷、含硼环）', 23: '硅（硅烷、硅醇、硅醚、硅氮、含硅环）',
  24: '同位素（²H、¹³C、¹⁵N、¹⁸O 等，多位点，与立体组合）', 25: '有机正离子、负离子', 26: '两性离子', 27: '盐（显式记录）',
  28: '邻位稠合（非模板）', 29: '邻位与迫位稠合', 30: '甾体与萜类骨架', 31: '桥环（von Baeyer、桥连稠环）', 32: '多螺环与螺稠环',
  33: '三个及以上的环集合', 34: 'N–N、N–O（肼、腙、偶氮、肟、N-氧化物等）', 35: 'O–O、S–S（过氧化物、过氧酸、二硫化物、多硫烷）',
  36: '复杂酯与酰基化（原酸酯、缩醛、酰亚胺、氨基甲酸酯）', 37: '母体选择（环与链、多个候选母体）', 38: '立体（多中心、E/Z、杂原子、赝不对称、轴手性、rel/rac）',
  39: '组合（上述各类两两、三三组合）',
};
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const g = (r, L) => GROUP[r[L + '_status']];
const count = (rows, L) => { const o = Object.fromEntries(KEYS.map((k) => [k, 0])); for (const r of rows) o[g(r, L)]++; return o; };
const fmt = (o) => KEYS.filter((k) => o[k] || ['成功', '拒绝', '未确认', '错名'].includes(k)).map((k) => `${k} ${o[k]}`).join('，');
const cell = (o) => `${o.成功} / ${o.拒绝}${o.应拒绝 ? `（+${o.应拒绝}）` : ''} / ${o.未确认} / ${o.错名}${o.不适用 ? `（不适用 ${o.不适用}）` : ''}`;
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—');
const stratum = (r) => r.cat.split('-')[0];
const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };

const out = [];
const P = (s = '') => out.push(s);

function summary(title, R, B, opts = {}) {
  const rows = opts.filter ? R.rows.filter(opts.filter) : R.rows;
  const bmap = B ? new Map(B.rows.map((r) => [r.id, r])) : null;
  P(`| 语言 | ${BASE} | ${VER} | 逐条变化（${BASE} → ${VER}） |`);
  P('|---|---|---|---|');
  for (const L of ['en', 'zh']) {
    const c = count(rows, L);
    let cb = '—', tr = '—';
    if (bmap) {
      const br = rows.map((r) => bmap.get(r.id)).filter(Boolean);
      cb = fmt(count(br, L));
      const t = {};
      for (const r of rows) { const b = bmap.get(r.id); if (!b) continue; const k = `${g(b, L)}→${g(r, L)}`; if (g(b, L) !== g(r, L)) t[k] = (t[k] || 0) + 1; }
      tr = Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('，') || '无变化';
    }
    P(`| ${L === 'en' ? '英文' : '中文'} | ${cb} | ${fmt(c)} | ${tr} |`);
  }
  P();
  if (bmap) {
    // regressions: 成功 → anything else; 成功 → 成功 with another name
    for (const L of ['en', 'zh']) {
      const lost = rows.filter((r) => { const b = bmap.get(r.id); return b && g(b, L) === '成功' && g(r, L) !== '成功'; });
      const moved = rows.filter((r) => { const b = bmap.get(r.id); return b && g(b, L) === '成功' && g(r, L) === '成功' && b[L] !== r[L]; });
      P(`- ${L === 'en' ? '英文' : '中文'}退步（${BASE} 成功、${VER} 不成功）：${lost.length}${lost.length && !opts.hide ? '（' + lost.map((r) => r.id).join('、') + '）' : ''}；两版都成功但名称写法改变：${moved.length}`);
      if (!opts.hide) for (const r of moved) P(`  - ${r.id}：${esc(bmap.get(r.id)[L])} → ${esc(r[L])}`);
    }
    P();
  }
}

function strataTable(R, B, opts = {}) {
  const rows = opts.filter ? R.rows.filter(opts.filter) : R.rows;
  const bmap = B ? new Map(B.rows.map((r) => [r.id, r])) : null;
  const by = {};
  for (const r of rows) (by[stratum(r)] ||= []).push(r);
  P(`| 层 | 类别 | 数 | 英文 成功 / 拒绝（+应拒绝）/ 未确认 / 错名 | 中文 成功 / 拒绝（+应拒绝）/ 未确认 / 错名 |${bmap ? ` ${BASE} 成功（英 / 中） |` : ''}`);
  P(`|---|---|---|---|---|${bmap ? '---|' : ''}`);
  for (const k of Object.keys(by).sort((a, b) => a - b)) {
    const e = count(by[k], 'en'), z = count(by[k], 'zh');
    let b = '';
    if (bmap) { const br = by[k].map((r) => bmap.get(r.id)).filter(Boolean); b = ` ${count(br, 'en').成功} / ${count(br, 'zh').成功} |`; }
    P(`| ${k} | ${STRATA[k] || ''} | ${by[k].length} | ${cell(e)} | ${cell(z)} |${b}`);
  }
  const e = count(rows, 'en'), z = count(rows, 'zh');
  let b = '';
  if (bmap) { const br = rows.map((r) => bmap.get(r.id)).filter(Boolean); b = ` ${count(br, 'en').成功} / ${count(br, 'zh').成功} |`; }
  P(`| 合计 |  | ${rows.length} | ${cell(e)} | ${cell(z)} |${b}`);
  P();
}

function reasons(R, title, examples = '') {
  const rows = R.rows;
  P(`${title}`);
  P();
  P('| 拒绝原因（引擎给出的说明） | 英文 | 中文 |');
  P('|---|---|---|');
  const t = {};
  for (const r of rows) for (const L of ['en', 'zh']) if (r[L + '_status'] === 'refused') { const k = r[L + '_reason'] || ''; (t[k] ||= { en: 0, zh: 0 })[L]++; }
  for (const [k, v] of Object.entries(t).sort((a, b) => b[1].en + b[1].zh - a[1].en - a[1].zh)) P(`| ${esc(k)} | ${v.en} | ${v.zh} |`);
  P();
  const u = { same: 0, unparsed: 0, none: 0 };
  for (const r of rows) if (r.en_status === 'unconfirmed') u[r.en_opsin === 'same' ? 'same' : r.en_opsin === 'unparsed' ? 'unparsed' : 'none']++;
  const zu = { diff: 0, noexp: 0 };
  for (const r of rows) if (r.zh_status === 'unconfirmed') zu.diff++; else if (r.zh_status === 'no-expect') zu.noexp++;
  P(`英文未确认的构成：名称与期望不同、OPSIN 解析回同一结构但尚无规则依据判为变体 ${u.same}；OPSIN 不能解析 ${u.unparsed}${examples}；其他 ${u.none}。`);
  P(`中文未确认的构成：名称与期望不同、尚无判定 ${zu.diff}；期望名缺中文 ${zu.noexp}。`);
  P();
}

function timings(R, label) {
  const ms = R.rows.map((r) => r.ms || {});
  const inp = ms.map((m) => m.input || 0), en = ms.map((m) => m.en || 0), zh = ms.map((m) => m.zh || 0);
  P(`| ${label} | ${R.rows.length} | ${q(inp, 0.5).toFixed(1)} / ${q(inp, 0.95).toFixed(1)} / ${Math.max(...inp).toFixed(1)} | ${q(en, 0.5).toFixed(1)} / ${q(en, 0.95).toFixed(1)} / ${Math.max(...en).toFixed(1)} | ${q(zh, 0.5).toFixed(1)} / ${q(zh, 0.95).toFixed(1)} / ${Math.max(...zh).toFixed(1)} |`);
}

function lists(rows, sink) {
  const L0 = (title, pred, cols) => {
    const L = rows.filter(pred);
    sink(`#### ${title}（${L.length}）`);
    sink('');
    if (!L.length) { sink('无。'); sink(''); return; }
    sink('| 编号 | 类别 | SMILES | ' + cols.map((c) => c[0]).join(' | ') + ' |');
    sink('|---|---|---|' + cols.map(() => '---').join('|') + '|');
    for (const r of L) sink(`| ${r.id} | ${r.cat} | \`${esc(r.smiles)}\` | ` + cols.map((c) => esc(c[1](r))).join(' | ') + ' |');
    sink('');
  };
  L0('英文错名', (r) => r.en_status === 'wrong', [['期望', (r) => r.en_exp], ['引擎', (r) => r.en], ['依据', (r) => r.en_basis]]);
  L0('中文错名', (r) => r.zh_status === 'wrong', [['期望', (r) => r.zh_exp], ['引擎', (r) => r.zh], ['依据', (r) => r.zh_judgement]]);
  L0('拒绝（期望给出名称的样本）', (r) => r.en_status === 'refused' || r.zh_status === 'refused', [['期望（英文）', (r) => r.en_exp], ['英文', (r) => r.en || r.en_reason], ['中文', (r) => r.zh || r.zh_reason]]);
  L0('英文未确认', (r) => ['unconfirmed', 'error'].includes(r.en_status), [['期望', (r) => r.en_exp], ['引擎', (r) => r.en || r.en_reason], ['OPSIN', (r) => (r.en_opsin === 'same' ? '解析为同一结构' : r.en_opsin === 'unparsed' ? '不能解析' : r.en_opsin || '')]]);
  L0('中文未确认', (r) => ['unconfirmed', 'error', 'no-expect'].includes(r.zh_status), [['期望', (r) => r.zh_exp || '（无）'], ['引擎', (r) => r.zh || r.zh_reason]]);
  L0('英文变体（另一种正确写法，含依据）', (r) => r.en_status === 'variant', [['期望', (r) => r.en_exp], ['引擎', (r) => r.en], ['依据', (r) => r.en_basis]]);
  L0('中文变体（另一种正确写法，含依据）', (r) => r.zh_status === 'variant', [['期望', (r) => r.zh_exp], ['引擎', (r) => r.zh], ['依据', (r) => r.zh_judgement]]);
  L0('应拒绝且已拒绝', (r) => r.en_status === 'refused-ok' || r.zh_status === 'refused-ok', [['英文', (r) => r.en || r.en_reason], ['中文', (r) => r.zh || r.zh_reason]]);
  L0('不适用', (r) => r.en_status === 'na' || r.zh_status === 'na', [['期望', (r) => r.en_exp], ['依据', (r) => r.en_basis || r.zh_judgement]]);
}

P(`# 命名验收报告（OpenDraw ${VER}）`);
P();
P(`生成：${new Date().toISOString().slice(0, 10)}。引擎 OpenDraw ${VER}，对照 OpenDraw ${BASE}（同一验收集、同一判定文件、同一 OPSIN 存档，用 ${BASE} 的源码逐条重跑）。判定 tools/naming-acceptance/judgements.json，OPSIN 反解析存档 opsin-expected.json / opsin-engine.json，分类器 classify.mjs（负例测试 classifier-test.mjs）。`);
P();
P('计数口径：');
P();
P('- 成功 = 与期望名一致，或另一种有规则依据的正确写法（“变体”，下文逐条写明依据）。英文名另要求 OPSIN 把引擎给出的名称解析回原结构（不能解析的计为未确认）；引擎名与期望名不同时，OPSIN 解析为同一结构也不自动算成功，须有写明依据的变体规则或逐条判定。');
P('- 拒绝 = 不给名称并说明原因。“应拒绝”（括号内）是验收集里本就要求拒绝的样本（如配位化合物、聚合物），单独列出。');
P('- 未确认 = 给了与期望不同、尚未判定的名称；英文名 OPSIN 不能解析的也计为未确认；中文期望名缺失的计为未确认。');
P('- 错名 = 判定为错误的名称、OPSIN 解析为另一结构的英文名、应拒绝而给了名称。变体规则不能覆盖结构冲突：OPSIN 解析为另一结构的一律计为错名。');
P('- 不适用 = 期望名表达了输入无法携带的信息（如 SMILES 不能表达的 rel 分组）。');
P();

if (fixed) {
  P(`## 一、固定集 set-v1（${fixed.rows.length} 个结构，逐条与 ${BASE} 对照）`);
  P();
  P('四名独立编写者按 IUPAC 2013 与 CCS 2017 写出期望名、合并去重后冻结的原有验收集（1.0.24 起使用）。本版不修改条目。');
  P();
  summary('', fixed, fixedBase);
  strataTable(fixed, fixedBase);
}

if (dev || hold) {
  const n = (dev?.rows.length || 0) + (hold?.rows.length || 0);
  P(`## 二、扩展集 set-ext-v1（${n} 个结构：开发 ${dev?.rows.length || 0}，保留 ${hold?.rows.length || 0}）`);
  P();
  P('本版新编的分层扩展集，覆盖层 21–39（磷 / 硼 / 硅、同位素、离子与盐、复杂环系、N–N / N–O / O–O / S–S 与复杂酯、立体、以及这些类别的组合）。五名编写者（PB 磷硼硅、IS 同位素与离子盐、RC 复杂环系、HL 杂原子连接与酯、SX 立体与组合）在不看、不运行本程序引擎的情况下写出 SMILES、英文期望名（IUPAC 2013 条文编号）、允许的英文变体及各自依据、中文期望名及依据类别；期望英文名经 OPSIN 反解析核对结构。条目按“骨架家族”哈希划分为开发集与保留集：开发与修正只用开发集；保留集在引擎冻结后运行，开发者与命名模块不读保留集条目，OPSIN 核对保留集引擎名时只回报计数。');
  P();
  if (dev) {
    P(`### 开发集（${dev.rows.length}）`);
    P();
    summary('', dev, devBase);
    strataTable(dev, devBase);
  }
  if (hold) {
    P(`### 保留集（${hold.rows.length}，引擎冻结后运行）`);
    P();
    if (opt('post-freeze')) { P(opt('post-freeze')); P(); }
    summary('', hold, holdBase, { hide: true });
    strataTable(hold, holdBase);
    if (mixed.size) {
      const fam = (r) => !mixed.has(r.family);
      const k = hold.rows.filter(fam).length;
      P(`**划分说明**：保留集按 \`编写者部分:家族\` 哈希划分，结果有 ${mixed.size} 个家族标签（${[...mixed].join('、')}）同时出现在开发集与保留集（不同编写者用了同名家族）。下表为排除这些家族后的“严格保留集”（${k} 个结构），只给计数：`);
      P();
      summary('', hold, holdBase, { filter: fam, hide: true });
    }
  }
  if (dev && hold) {
    P('### 新增类别覆盖率（成功 / 该层结构数，不含应拒绝样本）');
    P();
    P('| 层 | 类别 | 开发集 英文 | 开发集 中文 | 保留集 英文 | 保留集 中文 |');
    P('|---|---|---|---|---|---|');
    const by = (R) => { const o = {}; for (const r of R.rows) if (r.en_status !== 'refused-ok') (o[stratum(r)] ||= []).push(r); return o; };
    const bd = by(dev), bh = by(hold);
    for (const k of Object.keys(STRATA).filter((x) => +x >= 21)) {
      const d = bd[k] || [], h = bh[k] || [];
      const c = (rows, L) => `${count(rows, L).成功}/${rows.length}（${pct(count(rows, L).成功, rows.length)}）`;
      P(`| ${k} | ${STRATA[k]} | ${c(d, 'en')} | ${c(d, 'zh')} | ${c(h, 'en')} | ${c(h, 'zh')} |`);
    }
    P();
    P('### 主要失败模式');
    P();
    reasons(dev, '开发集：', '（OPSIN 不支持的写法：后缀内同位素描述符如 methan(²H)ol、赝不对称 r/s、多元醇混合酯如 ethane-1,2-diyl acetate benzoate、diazenedicarboxylate）');
    reasons(hold, '保留集（只给按原因汇总的计数）：');
  }
}

P('## 三、耗时（Node 22，本机，单位 ms：中位数 / 95% 分位 / 最大）');
P();
P('“前置结构分析”= 从画布模型得到命名输入（读入、价态检查、RDKit CIP 立体标记、成组）；“命名”= 引擎本身。整个界面操作的耗时见 docs/naming-scope.md 与页面测试。');
P();
P('| 验收集 | 结构数 | 前置结构分析 | 英文命名 | 中文命名 |');
P('|---|---|---|---|---|');
if (fixed) timings(fixed, '固定集');
if (dev) timings(dev, '扩展集开发');
if (hold) timings(hold, '扩展集保留');
P();

if (fixed || dev) {
  P('## 四、逐条清单');
  P();
  if (fixed) { P('### 固定集'); P(); lists(fixed.rows, P); }
  if (dev) { P('### 扩展集开发集'); P(); lists(dev.rows, P); }
  if (hold) P(`保留集的逐条清单不在本报告内${holdDetail ? `，单独存放（${holdDetail.split('/').pop()}）。读过它之后，这批条目就不能再作为后续版本的盲测保留集` : ''}。`);
  P();
}
console.log(out.join('\n'));

if (hold && holdDetail) {
  const H = [];
  H.push(`# 命名验收：扩展集保留集逐条清单（OpenDraw ${VER}）`);
  H.push('');
  H.push('本文件由 report.mjs 直接写出，开发者未阅读。读过之后，这批条目就不能再作为后续版本的盲测保留集。');
  H.push('');
  lists(hold.rows, (s) => H.push(s));
  fs.writeFileSync(holdDetail, H.join('\n'));
}
