import { executionState } from '../naming-major-acceptance/result-contract.mjs';
// Classification of one engine result against one acceptance entry (used by
// run.mjs; tested on wrong answers by classifier-test.mjs).
//
// Per structure and language:
//   match       the expected name (or a listed alternative / a corrected
//               expected name from judgements.json)
//   variant     another name judged correct with a stated basis, or a Chinese
//               form differing only in a point where the sources allow both
//               (ZH_RULES, applied only where the structure allows it)
//   refused     no name (the reason is kept)
//   refused-ok  no name for an entry that is expected to be refused
//   unconfirmed another name, not judged; English names that OPSIN could not
//               parse or that were not parsed
//   wrong       a name judged wrong, an English name that OPSIN parses to
//               another structure (checked FIRST: a structure conflict is
//               never covered by a judged variant), a name for an entry that
//               should have been refused
//   na          not applicable (the expected name describes something the
//               input cannot carry, e.g. rel / rac on an absolute SMILES)
//   no-expect   (Chinese) the set has no expected name
//   error       the engine failed
//
// "The same structure" for OPSIN: the same RDKit canonical isomeric SMILES
// (connectivity, charges, isotopes, N–H positions, stereo); or – only for
// resonance forms of a charged structure (OPSIN writes the charge on another
// atom of the same ring) – the same standard InChI AND the same hydrogen,
// isotope and element on every atom of the same skeleton (so a moved H, a
// tautomer, is never "the same").

// (isotopic descriptors: the nuclide written with superscript mass and
// subscript count, (²H₃), or in plain digits, (2H3) – the same; locant
// superscripts N¹ likewise on both sides)
const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹', SUBS = '₀₁₂₃₄₅₆₇₈₉';
export const norm = (s) => (s == null ? s : String(s).replace(/'/g, '′').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => String(SUPS.indexOf(c))).replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (c) => String(SUBS.indexOf(c))).replace(/\s+/g, ' ').trim());

// forms of an isotopic descriptor that name the same compound (both
// languages): the subscript 1 after a nuclide on a position that carries a
// single atom of it – trichloro(²H)methane / trichloro(²H₁)methane (P-82.2.1
// asks for the count only where several atoms could be modified there)
const ISO_SUB1 = (s) => s.replace(/\(([^()]*\d[A-Z][a-z]?)1(?=[,)])/g, '($1').replace(/(,[^(),]*\d[A-Z][a-z]?)1(?=[,)])/g, '$1');
export const EN_RULES = [
  { key: 'mononuclear-paren', basis: 'P-16.5.1.3.1：单核母体（硅烷、磷烷、硼烷、鏻等）上无位次的后续取代基可加括号以免误读，乘词留在括号外 —— chlorotri(methyl)silane 与 chlorotrimethylsilane、methyltri(phenyl)phosphanium 与 methyltriphenylphosphanium 指同一化合物', f: (e) => e, both: (s) => s.replace(/(di|tri|tetra)\(([a-z]+yl)\)/g, '$1$2').replace(/\(((?:di|tri)?[a-z]+(?:yl|oxy))\)(?=[a-z])/g, '$1') },
  { key: 'ethenyl-locant', basis: 'IUPAC 2013 P-9 的 PIN 示例写作 4-[(E)-2-{…}ethen-1-yl]（两原子链双键的描述符不写位次，取代基名写出自由价位次 1）；(1E)-2-phenylethenyl 是另一种通行写法', f: (e) => e, both: (s) => s.replace(/ethen-1-yl/g, 'ethenyl').replace(/\(1([EZ])\)-(?=[^()]*ethenyl)/g, '($1)-') },
  { key: 'iso-prefix-paren', basis: 'P-82.2.1、P-16.5.4.1.3：一个带同位素描述符的简单前缀不另加括号（2-(³⁵Cl)chloro、4-(2-¹⁴C)ethylbenzoic acid），乘数时才加（1,2-di[(¹³C)methyl]benzene）；加括号的写法指同一化合物', f: (e) => e, both: (s) => s.replace(/\[(\([^()]*\d[A-Z][a-z]?\d*\)[a-z]+)\](?=[a-z])/g, '$1').replace(/\[(\([^()]*\d[A-Z][a-z]?\d*\)[a-z]+)\]$/g, '$1') },
  { key: 'iso-count-1', basis: 'P-82.2.1：下标只在一个位置可被多个同位素原子取代时必须写出；单个原子位置写或不写 ₁ 指同一化合物', f: (e) => e, both: (s) => (/\d[A-Z]/.test(s) ? ISO_SUB1(s) : s) },
];
export function enVariant(exp, got) {
  const keys = [];
  let e = norm(exp), g = norm(got);
  for (const r of EN_RULES) {
    const e3 = r.both(r.f(e)), g3 = r.both(g);
    if (e3 !== e || g3 !== g) { keys.push(r.key); e = e3; g = g3; }
    if (e === g) return keys;
  }
  return null;
}

// Chinese forms that differ from the expected name only in a point where the
// sources allow both (or where the expected name follows older usage).
// Only the simple, non-numeral-initial groups below have an unambiguous
// unparenthesized spelling here. 十二基 is not 十二 copies of a group:
// 二(十二基) must never normalize to the different 二十二基 (docosyl).
function zhMononuclearParen(s) {
  return s.replace(/\(([二三四]?(?:甲|乙|丙|丁|戊|己|庚|辛|壬|癸|苯|苯甲)基)\)(?=.*(?:铵|鏻|硅烷|磷烷|硼烷|磷烷酮|磷烷硫酮|硼酸|膦酸)$)/g,
    (whole, group, offset) => /^[二三四]/.test(group) && /[一二三四五六七八九十]/.test(s[offset - 1] || '') ? whole : group);
}

export const ZH_RULES = [
  { key: 'zh-stereo-locant', onlyOneUnit: true, basis: '单个立体描述符：CCS 示例 (Z)-戊-2-烯 不写位次（S6、S10），CCS 书中另有 (2E)-…丙-2-烯酸 写位次；只在整个结构只有一个立体单元时两种写法都可以',
    f: (e) => e.replace(/(^|[[(-])\((\d+[a-z]?′*)([EZRS])\)-/g, (m, a, l, d) => `${a}(${d})-`) },
  { key: 'zh-benzyl', basis: 'benzyl：苄基（通行）与 苯甲基（按 IUPAC 2013 保留前缀 benzyl 的字面译名，本程序自 1.0.21 采用）两种写法', f: (e) => e.replace(/亚苄基/g, '苯甲亚基').replace(/苄/g, '苯甲') },
  { key: 'zh-ylidene', basis: '=CH2、=CHCH3：CCS 2017 用“X亚基”（乙亚基，S13；氧亚基、氨亚基，CCS 书）；亚甲基 / 亚乙基 是旧用法', f: (e) => e.replace(/亚甲基/g, '甲亚基').replace(/亚乙基/g, '乙亚基') },
  { key: 'zh-alkane', basis: '母体与位次之间的“烷”可省：丁烷-2-胺 = 丁-2-胺；书中 丙烷-1,2,3-三醇 与 丙-1,2,3-三醇 并用（S10、S6、S3）', f: (e) => e, both: (s) => s.replace(/烷(?=-\d|亚胺)/g, '') },
  // Phenol/alcohol parent changes require a case-specific, sourced
  // alternative or judgement. A global replacement changes composition.
  { key: 'zh-carbon', basis: '十一个及以上碳的不饱和母体加“碳”：环十二碳熳、十八碳-9-烯（CCS 书 S3、S6）', f: (e) => e, both: (s) => s.replace(/碳(?=-\d|烯|炔|熳)/g, '') },
  { key: 'zh-sulfonyl', basis: '甲磺酰基 / 甲基磺酰基、甲亚磺酰基 / 甲基亚磺酰基：CCS 条文措辞指向“甲基磺酰基”，示例未见；两种写法均见', f: (e) => e, both: (s) => s.replace(/(甲|乙|丙|丁|苯)(亚)?磺酰基/g, '$1基$2磺酰基').replace(/基基/g, '基') },
  { key: 'zh-methylamino', basis: '甲氨基 / 甲基氨基：与 甲氧基 同样的缩写方式；两种写法均见', f: (e) => e, both: (s) => s.replace(/甲基氨基/g, '甲氨基') },
  { key: 'zh-hw-za', basis: 'Hantzsch–Widman 环的中文名：CCS 2017 p. 52–53 写 1,3-氧氮杂环戊烷、1,2-氧硫杂环己烷（“杂”只写一次），p. 72 也见 [1,2]氧杂磷杂环戊熳（每个元素各写“杂”）；两种写法指同一环', f: (e) => e, both: (s) => s.replace(/([氧硫氮磷硅硼])杂(?=[二三四]?[氧硫氮磷硅硼][二三四]?(?:[氧硫氮磷硅硼])?杂环)/g, '$1') },
  { key: 'zh-mononuclear-paren', basis: '单核母体上的简单取代基：CCS 2017 p. 185 写 苄基(三甲基)铵，也常见甲基三苯基鏻、氯三甲基硅烷。本变体仅限甲至癸基、苯基、苯甲基及二/三/四倍形式；保留数词起始基团及数词粘连处的分组括号', f: (e) => e, both: zhMononuclearParen },
  { key: 'zh-ethenyl-locant', basis: '同英文 ethenyl-locant：取代基名写出自由价位次（2-苯基乙烯-1-基，与 IUPAC 2013 P-9 示例 ethen-1-yl 一致）或不写（2-苯基乙烯基）', f: (e) => e, both: (s) => s.replace(/乙烯-1-基/g, '乙烯基') },
  { key: 'zh-iso-prefix-paren', basis: '同英文 iso-prefix-paren（P-82.2.1：带同位素描述符的单个简单前缀不另加括号）', f: (e) => e, both: (s) => norm(s).replace(/\[(\([^()]*\d[A-Z][a-z]?\d*\)[^()\[\]]+?基)\]/g, '$1') },
  { key: 'zh-ion-lizi', basis: 'CCS 2017 p. 264：甲铵(离子)、四甲基铵(离子) —— 正离子名后的“离子”可省', f: (e) => e, both: (s) => s.replace(/(铵|正离子)离子$/, '$1').replace(/铵离子$/, '铵') },
  { key: 'zh-iso-count-1', basis: '同 P-82.2.1：单个原子位置的同位素下标 ₁ 写或不写指同一化合物', f: (e) => e, both: (s) => (/\d[A-Z]/.test(norm(s)) ? ISO_SUB1(norm(s)) : s) },
  { key: 'zh-iso-locant', basis: 'CCS 2017 第 9 章（p. 441、445）：(1-²H₁)乙醇、(2,2,2-²H₃)乙(²H)醇 —— 中文名保留未标记化合物的写法（乙醇不写 -1-），不随英文 P-82.6 补写全部位次', f: (e) => e, both: (s) => (/\d[A-Z]/.test(norm(s)) ? s.replace(/(^|[^\d,′])乙-1-(醇|胺|硫醇)/g, '$1乙$2') : s) },
  // An unrepresentable axial descriptor is a model limitation, not an
  // automatic semantic equivalence. Existing per-case NA/alternatives apply.
  { key: 'zh-carbamoyl-paren', basis: '氨基羰基作前缀时加括号（与 CCS 书中 (氨基羰基氨基) 一致，避免读作“氨基”+“羰基…”）', f: (e) => e, both: (s) => s.replace(/\((氨基羰基|氯羰基)\)/g, '$1') },
];
// The keys of the rules that make exp and got the same, or null. units: the
// number of stereogenic units of the structure (rules marked onlyOneUnit are
// not used otherwise: a dropped locant loses which unit is meant).
export function zhVariant(exp, got, units) {
  const keys = [];
  let e = exp, g = got;
  for (const r of ZH_RULES) {
    if (r.onlyOneUnit && !(units <= 1)) continue;
    const e2 = r.f(e), e3 = r.both ? r.both(e2) : e2, g3 = r.both ? r.both(g) : g;
    if (e3 !== e || g3 !== g) { if (norm(e3) !== norm(e) || norm(g3) !== norm(g)) keys.push(r.key); e = e3; g = g3; }
    if (norm(e) === norm(g)) return keys;
  }
  return null;
}

// alternatives of an entry: a string (set-v1) or [{ name, basis }]
const alts = (x) => (x == null ? [] : typeof x === 'string' ? [{ name: x, basis: null }] : Array.isArray(x) ? x.map((a) => (typeof a === 'string' ? { name: a, basis: null } : a)) : []);

export function makeSame(RD) {
  const get = (s, f) => { let m = null; try { m = RD.get_mol(s); if (!m || !m.is_valid()) return null; return f(m); } catch { return null; } finally { m?.delete(); } };
  // every atom as a dummy carrying its element, isotope and hydrogen count;
  // all bonds single; charges left out – the skeleton with its hydrogens
  const skeleton = (s) => get(s, (m) => {
    const j = JSON.parse(m.get_json());
    const d = j.defaults.atom;
    const mol = j.molecules[0];
    const at = mol.atoms.map((a) => ({ z: a.z ?? d.z, h: a.impHs ?? d.impHs, iso: a.isotope ?? d.isotope }));
    const n = at.length;
    const nb = at.map(() => []);
    for (const b of mol.bonds) { nb[b.atoms[0]].push(b.atoms[1]); nb[b.atoms[1]].push(b.atoms[0]); }
    // spanning forest by DFS; the other edges become ring closures
    const seen = new Array(n).fill(false), kids = at.map(() => []), digits = at.map(() => []);
    const treeEdge = new Set(), roots = [];
    const key = (i, j) => (i < j ? i + ',' + j : j + ',' + i);
    for (let r = 0; r < n; r++) {
      if (seen[r]) continue;
      roots.push(r); seen[r] = true;
      const stack = [r];
      while (stack.length) {
        const i = stack.pop();
        for (const j of nb[i]) if (!seen[j]) { seen[j] = true; kids[i].push(j); treeEdge.add(key(i, j)); stack.push(j); }
      }
    }
    let ring = 0;
    for (let i = 0; i < n; i++) for (const j of nb[i]) if (i < j && !treeEdge.has(key(i, j))) { ring++; const d = ring > 9 ? '%' + ring : String(ring); digits[i].push(d); digits[j].push(d); }
    const label = (i) => `[${at[i].z * 1000 + at[i].iso}*:${at[i].h + 1}]` + digits[i].join('');
    const write = (i) => label(i) + kids[i].map((k, t) => (t < kids[i].length - 1 ? '(' + write(k) + ')' : write(k))).join('');
    const smi = roots.map(write).join('.');
    return get(smi, (m2) => m2.get_smiles());
  });
  const canon = (s) => get(s, (m) => m.get_smiles());
  // Plain isomeric SMILES loses OR/AND. OPSIN extended SMILES also
  // includes display locants in $_AV:...$; only keep the stereo groups.
  const groups = s => {
    const [base, cx] = s.split('|');
    const labels = cx?.replace(/\$[^$]*\$/g, '').match(/(?:^|,)((?:[o&]\d+|a):\d+(?:,\d+)*)/g);
    return labels?.some(t => /[o&]\d+:/.test(t)) ? base.trim() + ' |' + labels.map(t => t.replace(/^,/, '')).join(',') + '|' : null;
  };
  const inchi = (s) => get(s, (m) => m.get_inchi());
  return function sameStructure(a, b) {
    const ga = groups(a), gb = groups(b);
    if (ga || gb) {
      if (!ga || !gb) return false;
      const x = get(ga, m => m.get_cxsmiles()), y = get(gb, m => m.get_cxsmiles());
      return !!x && x === y;
    }
    const x = canon(a), y = canon(b);
    if (x == null || y == null) return false;
    if (x === y) return true;
    const i = inchi(a), j = inchi(b);
    if (!i || i !== j) return false;
    const p = skeleton(a), q = skeleton(b);
    return p != null && p === q;
  };
}

// judgements: { entries: [{id, lang, got, verdict, basis}], errata: [...] };
// opsin: name → SMILES (null: OPSIN could not parse it)
export function makeClassifier({ judgements, opsin, sameStructure }) {
  const judged = new Map(judgements.entries.map((j) => [`${j.id}|${j.lang}|${norm(j.got)}`, j]));
  const errata = new Map(judgements.errata.map((j) => [`${j.id}|${j.lang}`, j]));
  function classify0(e, lang, r) {
    const out = { status: null, basis: null, opsin: null };
    const state = executionState(r);
    if (state !== 'complete') { out.status = state === 'program-error' ? 'error' : state; out.basis = state; return out; }
    if (e.expect === 'refuse') { out.status = r.ok ? 'wrong' : 'refused-ok'; if (r.ok) out.basis = '应拒绝而给了名称'; return out; }
    if (!r.ok) { out.status = r.error ? 'error' : 'refused'; return out; }
    const got = norm(r.name);
    const j = judged.get(`${e.id}|${lang}|${got}`);
    if (lang === 'en') {
      // (OPSIN results are kept under the name as sent: plain digits for
      // isotopic descriptors, superscripts as written elsewhere)
      const raw = String(r.name).replace(/'/g, '′').replace(/\s+/g, ' ').trim();
      const op = opsin[got] !== undefined ? opsin[got] : opsin[raw];
      if (op !== undefined) out.opsin = op == null ? 'unparsed' : sameStructure(op, e.smiles) ? 'same' : 'other';
    }
    // a structure conflict first: nothing covers it
    if (out.opsin === 'other') { out.status = 'wrong'; out.basis = 'OPSIN 解析为另一结构'; return out; }
    if (j && j.verdict === 'na') { out.status = 'na'; out.basis = j.basis; return out; }
    if (j && j.verdict === 'wrong') { out.status = 'wrong'; out.basis = j.basis; return out; }
    const er = errata.get(`${e.id}|${lang}`);
    const exp = er ? er.corrected : lang === 'en' ? e.en : e.zh;
    if (exp != null && got === norm(exp)) { out.status = 'match'; if (er) out.basis = er.basis; return out; }
    for (const a of alts(lang === 'en' ? e.en_alt : e.zh_alt)) if (got === norm(a.name)) { out.status = 'match'; out.basis = a.basis ? '期望名的备选写法：' + a.basis : '期望名的备选写法'; return out; }
    if (j) { out.status = j.verdict; out.basis = j.basis; return out; }
    if (exp == null) { out.status = 'no-expect'; return out; }
    if (lang === 'zh') {
      const keys = zhVariant(exp, got, r.units);
      if (keys) { out.status = 'variant'; out.basis = keys.join(', '); return out; }
    } else {
      const keys = enVariant(exp, got);
      if (keys) { out.status = 'variant'; out.basis = keys.join(', '); return out; }
    }
    out.status = 'unconfirmed';
    return out;
  }
  // English: a success also needs OPSIN to parse the name back to the same
  // structure (a parse failure or no parse: unconfirmed, never a pass)
  return function classify(e, lang, r) {
    const out = classify0(e, lang, r);
    if (lang === 'en' && (out.status === 'match' || out.status === 'variant') && out.opsin !== 'same') {
      out.ruleStatus = out.status;
      out.status = 'unconfirmed';
      out.basis = out.opsin === 'unparsed' ? 'OPSIN 未能解析（计为未确认）' : 'OPSIN 尚未核验（计为未确认）';
    }
    return out;
  };
}

export const GROUP = { match: '成功', variant: '成功', refused: '拒绝', 'refused-ok': '拒绝', unconfirmed: '未确认', 'no-expect': '未确认', error: '未确认', interrupted: '未确认', 'missing-result': '未确认', wrong: '错名', na: '不适用' };
