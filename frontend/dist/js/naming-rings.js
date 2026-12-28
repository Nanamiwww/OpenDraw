// Ring systems for the naming engine (naming.js): finding them in a
// molecule, what kind each one is (one ring, fused, spiro, bridged), the
// parent hydride that names it with its own numberings, and how its
// hydrogenation differs from that parent (hydro prefixes, indicated and
// added hydrogen). Runs without the DOM (Web Worker, Node tests).
//
// Rule basis (IUPAC 2013 recommendations): retained and Hantzsch–Widman
// names of heteromonocycles (P-22.2.1, P-22.2.2), skeletal replacement for
// larger rings and for von Baeyer and spiro systems (P-22.2.3, P-23.3,
// P-24.2.4), von Baeyer bicycles (P-23.2), monospiro systems of two
// monocycles (P-24.2.1), fused ring systems with retained or fusion names and
// their fixed numbering (P-25), indicated hydrogen (P-14.7, P-31.1.4.2.4),
// hydro prefixes (P-31.1.4.2.4, P-31.2). Chinese: CCS 2017 where its rules
// are known; the parent names of fused and Hantzsch–Widman rings follow the
// current Chinese terms and are marked as not checked against the original
// (see docs/naming-scope.md).

export class RingRefusal extends Error {
  constructor(message) { super(message); this.name = 'Refusal'; }
}
const refuse = (m) => { throw new RingRefusal(m); };

// ---------------------------------------------------------------- locants
// A locant as a number that sorts the way locants are compared (P-14.3.5):
// 4 < 4a < 4a¹ < 4b < 5, and 1 < 1′ < 2. The last two decimal
// digits encode the distance of an interior atom to the periphery.
// No ring with >60 atoms reaches this step.
export const LOC = (n, letter = 0, primes = 0) => n + letter * 0.01 + primes * 0.001;
export function locStr(k) {
  if (typeof k === 'string') return k;
  if (typeof k === 'object' && k) return String(k);
  const n = Math.floor(k + 1e-9);
  const fixed = Math.round((k - n) * 100000), r = Math.floor(fixed/100);
  const d=fixed%100;
  const suffix=d?String(d).replace(/\d/g,i=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[i]):'';
  const letter = Math.floor(r / 10), primes = r % 10;
  // (primes as the Blue Book writes them: ′ ″ ‴, then ‴′ …)
  // (four: ⁗, as P-28.3 writes 1,1′:4′,1″:4″,1‴:4‴,1⁗-quinquephenyl)
  const pr = primes <= 4 ? ['', '′', '″', '‴', '⁗'][primes] : '⁗'.repeat(Math.floor(primes / 4)) + ['', '′', '″', '‴'][primes % 4];
  return String(n) + (letter ? String.fromCharCode(96 + letter) : '') + suffix + pr;
}
export const J = (locs) => locs.map(locStr).join(',');
export const bk = (i, j) => (i < j ? i * 4096 + j : j * 4096 + i);

// ---------------------------------------------------------------- heteroatoms
// the ring heteroatoms named here, most senior first (P-22.2.2.1.3; the same
// order decides between rings, P-44.2.1.2.3)
// (1.0.25: P, Si and B in saturated rings – 1,3,2-dioxaborolane, 9-bora-
// bicyclo[3.3.1]nonane, 1-phosphabicyclo[2.2.2]octane; CCS 2017 p. 50: 磷杂,
// 硅杂, 硼杂)
export const HSEN = ['O', 'S', 'Se', 'Te', 'N', 'P', 'Si', 'B'];
const REPL = { O: ['oxa', '氧杂'], S: ['thia', '硫杂'], Se: ['selena', '硒杂'], Te: ['tellura', '碲杂'], N: ['aza', '氮杂'], P: ['phospha', '磷杂'], Si: ['sila', '硅杂'], B: ['bora', '硼杂'] };
const EN_MULT = ['', '', 'di', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona', 'deca'];
const ZH_NUM = ['', '', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
// A finite implemented word family, shared by replacement and fusion names.
// Missing entries are unsupported, never an empty prefix or "undefined".
export function ringMultiplicity(n, limit = 10) {
  if (!Number.isInteger(n) || n < 1 || n > limit || n >= EN_MULT.length) refuse('该环系的杂原子或组件数量暂不支持');
  return { en: EN_MULT[n], zh: ZH_NUM[n], bis: n === 1 ? '' : n === 2 ? 'bis' : n === 3 ? 'tris' : EN_MULT[n] + 'kis' };
}

// CCS 2017 §§3.3.3.3, 3.5.3.6. This is a *fusion component*:
// locants are supplied by its parent, grouped in heteroatom order.
export function largeHeterocycle(elements,n){
  const parts={O:['oxa','氧'],S:['thia','硫'],Se:['selena','硒'],Te:['tellura','碲'],
    N:['aza','氮'],P:['phospha','磷'],Si:['sila','硅'],B:['bora','硼']};
  let en='',zh='';
  for(const [el,[e,z]] of Object.entries(parts)){
    const count=elements.filter(x=>x===el).length;
    if(!count)continue;
    const m=ringMultiplicity(count,6);
    en+=m.en+e;
    zh+=m.zh+z;
  }
  return {en,zh:zh+'杂环'+zhStemN(n)+'碳熳'};
}

// join word parts, the final 'a' going before a vowel (P-22.2.2.1.2:
// tetrazole, oxazole, thiirane)
function elide(parts) {
  let s = '';
  for (const p of parts) {
    if (s.endsWith('a') && /^[aeiouy]/.test(p)) s = s.slice(0, -1);
    s += p;
  }
  return s;
}

// The heteroatom locants of one numbering (atoms in locant order): all as
// a set, then in the order O, S, N (P-31.1.4.2.2), the most senior one's
// lowest locant (it takes locant 1 in Hantzsch–Widman names), and a key.
export function heteroVec(el, atoms, key) {
  const hp = [];
  for (const a of atoms) if (el(a) !== 'C') hp.push([el(a), key.get(a)]);
  hp.sort((x, y) => x[1] - y[1]);
  const top = HSEN.find((e) => hp.some(([x]) => x === e));
  return {
    first: top ? [Math.min(...hp.filter(([x]) => x === top).map(([, p]) => p))] : [],
    all: hp.map(([, p]) => p),
    ord: HSEN.flatMap((e) => hp.filter(([x]) => x === e).map(([, p]) => p)),
    key: hp.map(([e, p]) => e + locStr(p)).join(','),
  };
}

// replacement prefixes ('2-oxa-5-aza', '1,4-dioxa'; 氧杂, 二氮杂) from the
// heteroatom locants of a numbering
export function replacementPrefix(el, atoms, key) {
  const by = new Map();
  for (const a of atoms) if (el(a) !== 'C') { if (!by.has(el(a))) by.set(el(a), []); by.get(el(a)).push(key.get(a)); }
  const en = [], zh = [];
  for (const e of HSEN) {
    const l = by.get(e);
    if (!l) continue;
    l.sort((x, y) => x - y);
    const mult = ringMultiplicity(l.length);
    en.push(`${J(l)}-${mult.en}${REPL[e][0]}`);
    zh.push(`${J(l)}-${mult.zh}${REPL[e][1]}`);
  }
  return { en: en.join('-'), zh: zh.join('-') };
}

// ---------------------------------------------------------------- monocycles
// Hantzsch–Widman endings (P-22.2.2, table 2.5): [unsaturated, saturated];
// N: rings with nitrogen; 6: by the last cited (least senior) heteroatom
const HW_END = {
  3: { m: 'irene', mN: 'irine', s: 'irane', sN: 'iridine' },
  4: { m: 'ete', s: 'etane', sN: 'etidine' },
  5: { m: 'ole', s: 'olane', sN: 'olidine' },
  7: { m: 'epine', s: 'epane' }, 8: { m: 'ocine', s: 'ocane' }, 9: { m: 'onine', s: 'onane' }, 10: { m: 'ecine', s: 'ecane' },
};
const ZH_STEM = ['', '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export function zhStemN(n) {
  if (n <= 10) return ZH_STEM[n];
  const d = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  if (n < 20) return '十' + d[n - 10];
  return d[Math.floor(n / 10)] + '十' + d[n % 10];
}

// retained names of heteromonocycles (P-22.2.1; PINs) and the Hantzsch–
// Widman names that have a Chinese name in current use, by ring size and
// heteroatom locants: m – the mancude ring, s – the saturated one (zs: the
// Chinese stem before a suffix: 氧杂环己-4-醇). zv: the Chinese name is not
// confirmed by CCS 2017 text (named in the notes).
// (the Chinese names marked true are not confirmed against CCS 2017 – the
// generic Hantzsch–Widman ones, and those 1.0.23 left in doubt: 氧杂环戊烷 /
// 四氢呋喃, 1,2-噁唑 / 异噁唑, 硫代吗啉, 四唑 – the name notes them)
export const MONO = {
  '6:N1': { m: ['pyridine', '吡啶'], s: ['piperidine', '哌啶'] },
  '6:N1,N3': { m: ['pyrimidine', '嘧啶'] },
  '6:N1,N4': { m: ['pyrazine', '吡嗪'], s: ['piperazine', '哌嗪'] },
  '6:N1,N2': { m: ['pyridazine', '哒嗪'] },
  '5:N1': { m: ['pyrrole', '吡咯'], s: ['pyrrolidine', '吡咯烷'] },
  '5:N1,N3': { m: ['imidazole', '咪唑'], s: ['imidazolidine', '咪唑烷', null, true] },
  '5:N1,N2': { m: ['pyrazole', '吡唑'], s: ['pyrazolidine', '吡唑烷', null, true] },
  '5:N1,N2,N3': { m: ['1,2,3-triazole', '1,2,3-三唑'] },
  '5:N1,N2,N4': { m: ['1,2,4-triazole', '1,2,4-三唑'] },
  '5:N1,N2,N3,N4': { m: ['tetrazole', '四唑', null, true] },
  '5:O1': { m: ['furan', '呋喃'], s: ['oxolane', '氧杂环戊烷', '氧杂环戊', true] },
  '5:S1': { m: ['thiophene', '噻吩'], s: ['thiolane', '硫杂环戊烷', '硫杂环戊', true] },
  '5:Se1': { m: ['selenophene', '硒吩'], s: ['selenolane', '硒杂环戊烷', '硒杂环戊'] },
  '5:Te1': { m: ['tellurophene', '碲吩'], s: ['tellurolane', '碲杂环戊烷', '碲杂环戊'] },
  '5:Se1,N3': { m: ['1,3-selenazole', '1,3-硒唑'] },
  '5:Te1,N3': { m: ['1,3-tellurazole', '1,3-碲唑'] },
  '5:Se1,N2,N5': { m: ['1,2,5-selenadiazole', '1,2,5-硒二唑'] },
  '5:Te1,N2,N5': { m: ['1,2,5-telluradiazole', '1,2,5-碲二唑'] },
  '6:O1': { m: ['pyran', '吡喃', null, true], s: ['oxane', '氧杂环己烷', '氧杂环己', true] },
  '6:S1': { m: ['thiopyran', '噻喃', null, true], s: ['thiane', '硫杂环己烷', '硫杂环己', true] },
  '5:O1,N3': { m: ['1,3-oxazole', '1,3-噁唑'], s: ['1,3-oxazolidine', '1,3-噁唑烷', null, true] },
  '5:O1,N2': { m: ['1,2-oxazole', '1,2-噁唑', null, true], s: ['1,2-oxazolidine', '1,2-噁唑烷', null, true] },
  '5:S1,N3': { m: ['1,3-thiazole', '1,3-噻唑'], s: ['1,3-thiazolidine', '1,3-噻唑烷', null, true] },
  '5:S1,N2': { m: ['1,2-thiazole', '1,2-噻唑', null, true], s: ['1,2-thiazolidine', '1,2-噻唑烷', null, true] },
  '6:O1,N4': { m: ['1,4-oxazine', '1,4-噁嗪', null, true], s: ['morpholine', '吗啉'] },
  '6:S1,N4': { m: ['1,4-thiazine', '1,4-噻嗪', null, true], s: ['thiomorpholine', '硫代吗啉', null, true] },
  '6:N1,N3,N5': { m: ['1,3,5-triazine', '1,3,5-三嗪', null, true] },
  '6:N1,N2,N4': { m: ['1,2,4-triazine', '1,2,4-三嗪', null, true] },
  '6:N1,N2,N3': { m: ['1,2,3-triazine', '1,2,3-三嗪', null, true] },
  '6:N1,N2,N4,N5': { m: ['1,2,4,5-tetrazine', '1,2,4,5-四嗪', null, true] },
  '5:O1,N2,N4': { m: ['1,2,4-oxadiazole', '1,2,4-噁二唑', null, true] },
  '5:O1,N3,N4': { m: ['1,3,4-oxadiazole', '1,3,4-噁二唑', null, true] },
  '5:O1,N2,N5': { m: ['1,2,5-oxadiazole', '1,2,5-噁二唑', null, true] },
  '5:O1,N2,N3': { m: ['1,2,3-oxadiazole', '1,2,3-噁二唑', null, true] },
  '5:S1,N2,N4': { m: ['1,2,4-thiadiazole', '1,2,4-噻二唑', null, true] },
  '5:S1,N3,N4': { m: ['1,3,4-thiadiazole', '1,3,4-噻二唑', null, true] },
  '5:S1,N2,N5': { m: ['1,2,5-thiadiazole', '1,2,5-噻二唑', null, true] },
  '5:S1,N2,N3': { m: ['1,2,3-thiadiazole', '1,2,3-噻二唑', null, true] },
  '6:O1,O4': { m: ['1,4-dioxine', null], s: ['1,4-dioxane', '1,4-二氧杂环己烷', '1,4-二氧杂环己', true] },
  '6:O1,O3': { m: ['1,3-dioxine', null], s: ['1,3-dioxane', '1,3-二氧杂环己烷', '1,3-二氧杂环己', true] },
  '5:O1,O3': { m: ['1,3-dioxole', null], s: ['1,3-dioxolane', '1,3-二氧杂环戊烷', '1,3-二氧杂环戊', true] },
  '7:N1': { m: ['azepine', '氮杂䓬', null, true], s: ['azepane', '氮杂环庚烷', '氮杂环庚', true] },
  '7:O1': { m: ['oxepine', '氧杂䓬', null, true], s: ['oxepane', '氧杂环庚烷', '氧杂环庚', true] },
  '7:S1': { m: ['thiepine', '硫杂䓬', null, true], s: ['thiepane', '硫杂环庚烷', '硫杂环庚', true] },
  '7:N1,N4': { m: ['1,4-diazepine', '1,4-二氮杂䓬', null, true], s: ['1,4-diazepane', '1,4-二氮杂环庚烷', '1,4-二氮杂环庚', true] },
  '7:N1,N3': { m: ['1,3-diazepine', '1,3-二氮杂䓬', null, true], s: ['1,3-diazepane', '1,3-二氮杂环庚烷', '1,3-二氮杂环庚', true] },
};

// The parent of a heteromonocycle: retained or Hantzsch–Widman name (3–10
// members) or skeletal replacement in a cycloalkane (more than 10, P-22.2.3)
// – from the heteroatom locants of its own numbering
export function monoHetero(k, hv, el, systematic = false) {
  const key = `${k}:${hv.key}`;
  const R = systematic ? null : MONO[key];
  if (k > 10) return { key, repl: true };
  const hets = hv.key.split(',').map((s) => s.match(/^[A-Z][a-z]?/)[0]);
  const cnt = new Map();
  for (const e of hets) cnt.set(e, (cnt.get(e) || 0) + 1);
  // Hantzsch–Widman name (P-22.2.2): prefixes O, S, N with multipliers,
  // locants when there is more than one heteroatom (1,3-oxazole; not with
  // one: azepane), the ending by size and nitrogen
  const hasN = cnt.has('N');
  // (locants cited in the order of the prefixes, O, S, N – P-22.2.2.1.3:
  // 1,3,2-dioxathiolane, 1,4,2-oxathiazolidine)
  const locs = hv.all.length > 1 && !(cnt.size === 1 && hv.all.length === k - 1) ? J(hv.ord) + '-' : '';
  const pre = [];
  for (const e of HSEN) if (cnt.has(e)) pre.push(ringMultiplicity(cnt.get(e)).en, REPL[e][0]);
  let mEnd, sEnd;
  if (k === 6) {
    // (by the last cited heteroatom, P-22.2.2.1.4: 6A O, S – ine / ane; 6B
    // N, Si – ine / inane; 6C B, P – inine / inane)
    const last = HSEN.filter((e) => cnt.has(e)).pop();
    mEnd = ['B', 'P'].includes(last) ? 'inine' : 'ine';
    sEnd = ['N', 'Si', 'B', 'P'].includes(last) ? 'inane' : 'ane';
  } else {
    const E = HW_END[k];
    mEnd = hasN && E.mN && cnt.size === 1 ? E.mN : E.m;
    sEnd = hasN && E.sN ? E.sN : E.s;
  }
  const hwM = locs + elide([...pre.filter(Boolean), mEnd]);
  const hwS = locs + elide([...pre.filter(Boolean), sEnd]);
  // Chinese 汉语化 Hantzsch–Widman for saturated rings without a kept name:
  // 1,3-二氧杂环戊烷 (prefixes in the same order, one final 杂)
  const zhPre = HSEN.filter((e) => cnt.has(e)).map((e) => ringMultiplicity(cnt.get(e)).zh + REPL[e][1].replace('杂', '')).join('') + '杂环' + ZH_STEM[k];
  const zhLoc = hv.all.length > 1 ? J(hv.ord) + '-' : '';
  // CCS 2017 §3.3.3.1, table 3-5 (pp. 51–53): retained names take
  // precedence. Other 3–10-membered O/S/Se/Te/N rings use the second scheme,
  // e.g. 1,4-二氧杂环己熳. Keep the finite scope for P/B/Si centres.
  const ordinaryHW = hets.every(e => ['O', 'S', 'Se', 'Te', 'N'].includes(e));
  const majorHW = ordinaryHW || (k <= 7 && hets.filter(e => ['P', 'B', 'Si'].includes(e)).length === 1) ||
    (k<=10 && hets.every(e=>e==='P'||e==='B') && hets.length*2<=k);
  const m = { en: R?.m?.[0] ?? hwM,
    zh: R?.m?.[1] ?? (majorHW ? zhLoc + zhPre + '熳' : null),
    zv: R?.m?.[1] ? !!R.m[3] : !majorHW };
  const s = R?.s ? { en: R.s[0], zh: R.s[1], zs: R.s[2] || null, zv: !!R.s[3] }
    : R?.m && !/^\d/.test(R.m[0]) && !['1,3,5-triazine', '1,2,4-triazine', '1,2,3-triazine', '1,2,4,5-tetrazine'].includes(R.m[0]) ? null // (retained mancude names: hydro prefixes, hexahydropyrimidine)
    : { en: hwS, zh: zhLoc + zhPre + '烷', zs: zhLoc + zhPre, zv: true };
  return { key, m, s };
}

// ---------------------------------------------------------------- fused parents
// Fused ring systems with retained or fusion names (P-25.1, P-25.2, P-25.3)
// and their fixed numbering: the atoms around the periphery in that order
// (element and locant), the fusion bonds inside. Chinese: the current
// Chinese names of these parents (zh null: not given).
const FUSED_DEF = [
  ['naphthalene', '萘', 'C1 C2 C3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['anthracene', '蒽', 'C1 C2 C3 C4 C4a C10 C10a C5 C6 C7 C8 C8a C9 C9a', '4a-9a 8a-10a'],
  ['phenanthrene', '菲', 'C1 C2 C3 C4 C4a C4b C5 C6 C7 C8 C8a C9 C10 C10a', '4a-10a 4b-8a'],
  ['indene', '茚', 'C1 C2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['azulene', '薁', 'C1 C2 C3 C3a C4 C5 C6 C7 C8 C8a', '3a-8a'],
  ['pentalene', '并环戊二烯', 'C1 C2 C3 C3a C4 C5 C6 C6a', '3a-6a', true],
  ['fluorene', '芴', 'C1 C2 C3 C4 C4a C4b C5 C6 C7 C8 C8a C9 C9a', '4a-9a 4b-8a'],
  ['benzo[7]annulene', '苯并[7]轮烯', 'C1 C2 C3 C4 C4a C5 C6 C7 C8 C9 C9a', '4a-9a', true],
  ['biphenylene', '联二苯叉', 'C1 C2 C3 C4 C4a C4b C5 C6 C7 C8 C8a C8b', '4a-8b 4b-8a', true],
  ['indole', '吲哚', 'N1 C2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['isoindole', '异吲哚', 'C1 N2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['indolizine', '吲哚嗪', 'C1 C2 C3 N4 C5 C6 C7 C8 C8a', '4-8a'],
  ['indazole', '吲唑', 'N1 N2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['benzimidazole', '苯并咪唑', 'N1 C2 N3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['benzotriazole', '苯并三唑', 'N1 N2 N3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['1,3-benzoxazole', '1,3-苯并噁唑', 'O1 C2 N3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['1,3-benzothiazole', '1,3-苯并噻唑', 'S1 C2 N3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['1,2-benzoxazole', '1,2-苯并噁唑', 'O1 N2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['1,2-benzothiazole', '1,2-苯并噻唑', 'S1 N2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['2,1-benzoxazole', '2,1-苯并噁唑', 'N1 O2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['2,1,3-benzoxadiazole', '2,1,3-苯并噁二唑', 'N1 O2 N3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['2,1,3-benzothiadiazole', '2,1,3-苯并噻二唑', 'N1 S2 N3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['1-benzofuran', '1-苯并呋喃', 'O1 C2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['2-benzofuran', '2-苯并呋喃', 'C1 O2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['1-benzothiophene', '1-苯并噻吩', 'S1 C2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['2-benzothiophene', '2-苯并噻吩', 'C1 S2 C3 C3a C4 C5 C6 C7 C7a', '3a-7a'],
  ['1,3-benzodioxole', '1,3-苯并二氧杂环戊烯', 'O1 C2 O3 C3a C4 C5 C6 C7 C7a', '3a-7a', true],
  ['quinoline', '喹啉', 'N1 C2 C3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['isoquinoline', '异喹啉', 'C1 N2 C3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['quinazoline', '喹唑啉', 'N1 C2 N3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['quinoxaline', '喹喔啉', 'N1 C2 C3 N4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['cinnoline', '噌啉', 'N1 N2 C3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['phthalazine', '酞嗪', 'C1 N2 N3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a'],
  ['1,5-naphthyridine', '1,5-萘啶', 'N1 C2 C3 C4 C4a N5 C6 C7 C8 C8a', '4a-8a'],
  ['1,6-naphthyridine', '1,6-萘啶', 'N1 C2 C3 C4 C4a C5 N6 C7 C8 C8a', '4a-8a'],
  ['1,7-naphthyridine', '1,7-萘啶', 'N1 C2 C3 C4 C4a C5 C6 N7 C8 C8a', '4a-8a'],
  ['1,8-naphthyridine', '1,8-萘啶', 'N1 C2 C3 C4 C4a C5 C6 C7 N8 C8a', '4a-8a'],
  ['2,6-naphthyridine', '2,6-萘啶', 'C1 N2 C3 C4 C4a C5 N6 C7 C8 C8a', '4a-8a'],
  ['2,7-naphthyridine', '2,7-萘啶', 'C1 N2 C3 C4 C4a C5 C6 N7 C8 C8a', '4a-8a'],
  ['pteridine', '蝶啶', 'N1 C2 N3 C4 C4a N5 C6 C7 N8 C8a', '4a-8a'],
  ['quinolizine', '喹嗪', 'C1 C2 C3 C4 N5 C6 C7 C8 C9 C9a', '5-9a'],
  ['pyrrolizine', '吡咯嗪', 'C1 C2 C3 N4 C5 C6 C7 C7a', '4-7a', true],
  ['1-benzopyran', '1-苯并吡喃', 'O1 C2 C3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a', true],
  ['2-benzopyran', '2-苯并吡喃', 'C1 O2 C3 C4 C4a C5 C6 C7 C8 C8a', '4a-8a', true],
  ['1,4-benzodioxine', '1,4-苯并二噁英', 'O1 C2 C3 O4 C4a C5 C6 C7 C8 C8a', '4a-8a', true],
  ['1,4-benzoxazine', '1,4-苯并噁嗪', 'O1 C2 C3 N4 C4a C5 C6 C7 C8 C8a', '4a-8a', true],
  ['1,4-benzothiazine', '1,4-苯并噻嗪', 'S1 C2 C3 N4 C4a C5 C6 C7 C8 C8a', '4a-8a', true],
  ['1-benzazepine', '1-苯并氮杂䓬', 'N1 C2 C3 C4 C5 C5a C6 C7 C8 C9 C9a', '5a-9a', true],
  ['3-benzazepine', '3-苯并氮杂䓬', 'C1 C2 N3 C4 C5 C5a C6 C7 C8 C9 C9a', '5a-9a', true],
  ['1,4-benzodiazepine', '1,4-苯并二氮杂䓬', 'N1 C2 C3 N4 C5 C5a C6 C7 C8 C9 C9a', '5a-9a', true],
  ['1,5-benzodiazepine', '1,5-苯并二氮杂䓬', 'N1 C2 C3 C4 N5 C5a C6 C7 C8 C9 C9a', '5a-9a', true],
  ['carbazole', '咔唑', 'C1 C2 C3 C4 C4a C4b C5 C6 C7 C8 C8a N9 C9a', '4a-9a 4b-8a'],
  ['dibenzo[b,d]furan', '二苯并[b,d]呋喃', 'C1 C2 C3 C4 C4a O5 C5a C6 C7 C8 C9 C9a C9b', '4a-9b 5a-9a'],
  ['dibenzo[b,d]thiophene', '二苯并[b,d]噻吩', 'C1 C2 C3 C4 C4a S5 C5a C6 C7 C8 C9 C9a C9b', '4a-9b 5a-9a'],
  ['acridine', '吖啶', 'C1 C2 C3 C4 C4a N10 C10a C5 C6 C7 C8 C8a C9 C9a', '4a-9a 8a-10a'],
  ['phenazine', '吩嗪', 'C1 C2 C3 C4 C4a N5 C5a C6 C7 C8 C9 C9a N10 C10a', '4a-10a 5a-9a'],
  ['phenothiazine', '吩噻嗪', 'C1 C2 C3 C4 C4a S5 C5a C6 C7 C8 C9 C9a N10 C10a', '4a-10a 5a-9a'],
  ['phenoxazine', '吩噁嗪', 'C1 C2 C3 C4 C4a O5 C5a C6 C7 C8 C9 C9a N10 C10a', '4a-10a 5a-9a'],
  ['xanthene', '呫吨', 'C1 C2 C3 C4 C4a O10 C10a C5 C6 C7 C8 C8a C9 C9a', '4a-9a 8a-10a'],
  ['thioxanthene', '噻吨', 'C1 C2 C3 C4 C4a S10 C10a C5 C6 C7 C8 C8a C9 C9a', '4a-9a 8a-10a', true],
  ['1,10-phenanthroline', '1,10-菲咯啉', 'N1 C2 C3 C4 C4a C5 C6 C6a C7 C8 C9 N10 C10a C10b', '4a-10b 6a-10a'],
  ['purine', '嘌呤', 'N1 C2 N3 C4 N9 C8 N7 C5 C6', '4-5'],
  ['pyrido[3,4-b]indole', '吡啶并[3,4-b]吲哚', 'C1 N2 C3 C4 C4a C4b C5 C6 C7 C8 C8a N9 C9a', '4a-9a 4b-8a', true],
  ['pyrrolo[2,3-b]pyridine', '吡咯并[2,3-b]吡啶', 'N1 C2 C3 C3a C4 C5 C6 N7 C7a', '3a-7a', true],
  ['pyrrolo[2,3-d]pyrimidine', '吡咯并[2,3-d]嘧啶', 'N1 C2 N3 C4 C4a C5 C6 N7 C7a', '4a-7a', true],
  ['pyrazolo[3,4-d]pyrimidine', '吡唑并[3,4-d]嘧啶', 'N1 N2 C3 C3a C4 N5 C6 N7 C7a', '3a-7a', true],
  ['imidazo[1,2-a]pyridine', '咪唑并[1,2-a]吡啶', 'N1 C2 C3 N4 C5 C6 C7 C8 C8a', '4-8a', true],
  ['thieno[3,2-c]pyridine', '噻吩并[3,2-c]吡啶', 'S1 C2 C3 C3a C4 N5 C6 C7 C7a', '3a-7a', true],
  ['thieno[2,3-b]pyridine', '噻吩并[2,3-b]吡啶', 'S1 C2 C3 C3a C4 C5 C6 N7 C7a', '3a-7a', true],
  ['pyrido[2,3-d]pyrimidine', '吡啶并[2,3-d]嘧啶', 'N1 C2 N3 C4 C4a C5 C6 C7 N8 C8a', '4a-8a', true],
  ['dibenzo[b,f]azepine', '二苯并[b,f]氮杂䓬', 'C1 C2 C3 C4 C4a N5 C5a C6 C7 C8 C9 C9a C10 C11 C11a', '4a-11a 5a-9a', true],
  ['adamantane', '金刚烷', 'C1 C2 C3 C4 C5 C6 C7 C8', '1-9 9-5 3-10 10-7', false, 'C9 C10'],
];
// (the Chinese names marked true at the end are less established ones: they
// are given, and noted as not checked)

function parseLabel(t) {
  const m = t.match(/^(C|N|O|S)(\d+)([a-z]?)$/);
  if (!m) throw new Error('template label ' + t);
  return { el: m[1], key: LOC(+m[2], m[3] ? m[3].charCodeAt(0) - 96 : 0), lab: m[2] + m[3] };
}
export const FUSED = FUSED_DEF.map(([en, zh, ring, fuse, zhWeak, extra]) => {
  const per = ring.split(' ').map(parseLabel);
  const ext = extra ? extra.split(' ').map(parseLabel) : [];
  const atoms = [...per, ...ext];
  const idx = new Map(atoms.map((a, i) => [a.lab, i]));
  const bonds = [];
  if (!extra) for (let i = 0; i < per.length; i++) bonds.push([i, (i + 1) % per.length]);
  else for (let i = 0; i < per.length; i++) bonds.push([i, (i + 1) % per.length]);
  for (const f of fuse.split(' ')) {
    const [a, b] = f.split('-');
    if (!idx.has(a) || !idx.has(b)) throw new Error(`template ${en}: ${f}`);
    bonds.push([idx.get(a), idx.get(b)]);
  }
  const nb = atoms.map(() => []);
  for (const [a, b] of bonds) { nb[a].push(b); nb[b].push(a); }
  return { en, zh, zhWeak: !!zhWeak, atoms, bonds, nb, sat: en === 'adamantane' };
});

// all ways template T maps onto the ring system (element and bonds kept):
// each gives a numbering, Map(atom → locant)
export function matchTemplate(T, rsAtoms, rnb, el) {
  const n = T.atoms.length;
  if (n !== rsAtoms.length) return [];
  const deg = (a) => rnb.get(a).length;
  const order = [];
  const seen = new Set([0]);
  const q = [0];
  while (q.length) { const i = q.shift(); order.push(i); for (const j of T.nb[i]) if (!seen.has(j)) { seen.add(j); q.push(j); } }
  const out = [];
  const map = new Array(n).fill(-1), used = new Set();
  const go = (d) => {
    if (out.length > 48) return;
    if (d === n) { out.push(new Map(T.atoms.map((t, i) => [map[i], t.key]))); return; }
    const ti = order[d];
    const t = T.atoms[ti];
    // the mapped neighbours fix the choices
    const mappedNb = T.nb[ti].filter((j) => map[j] >= 0);
    const pool = mappedNb.length ? rnb.get(map[mappedNb[0]]) : rsAtoms;
    for (const a of pool) {
      if (used.has(a) || el(a) !== t.el || deg(a) !== T.nb[ti].length) continue;
      if (!mappedNb.every((j) => rnb.get(a).includes(map[j]))) continue;
      map[ti] = a; used.add(a);
      go(d + 1);
      map[ti] = -1; used.delete(a);
    }
  };
  go(0);
  return out;
}

// ---------------------------------------------------------------- finding rings
// Ring bonds (those in a cycle: not bridges), ring systems (atoms joined by
// ring bonds; a spiro atom joins two rings into one system), each with its
// atoms, bonds and number of rings.
export function findRingSystems(at) {
  const n = at.length;
  const disc = new Array(n).fill(-1), low = new Array(n).fill(0);
  const bridge = new Set();
  let t = 0;
  for (let s = 0; s < n; s++) {
    if (disc[s] >= 0) continue;
    disc[s] = low[s] = t++;
    const stack = [[s, -1, 0]];
    while (stack.length) {
      const top = stack[stack.length - 1];
      const u = top[0], p = top[1];
      if (top[2] < at[u].nb.length) {
        const v = at[u].nb[top[2]++].to;
        if (v === p) continue;
        if (disc[v] < 0) { disc[v] = low[v] = t++; stack.push([v, u, 0]); }
        else low[u] = Math.min(low[u], disc[v]);
      } else {
        stack.pop();
        if (p >= 0) { low[p] = Math.min(low[p], low[u]); if (low[u] > disc[p]) bridge.add(bk(u, p)); }
      }
    }
  }
  const ringNb = at.map((a, i) => a.nb.filter((x) => !bridge.has(bk(i, x.to))).map((x) => x.to));
  const sysOf = new Array(n).fill(-1);
  const systems = [];
  for (let s = 0; s < n; s++) {
    if (sysOf[s] >= 0 || !ringNb[s].length) continue;
    const atoms = [];
    const q = [s];
    sysOf[s] = systems.length;
    while (q.length) { const i = q.pop(); atoms.push(i); for (const j of ringNb[i]) if (sysOf[j] < 0) { sysOf[j] = systems.length; q.push(j); } }
    atoms.sort((a, b) => a - b);
    let e = 0;
    for (const a of atoms) e += ringNb[a].length;
    systems.push({ atoms, set: new Set(atoms), nRings: e / 2 - atoms.length + 1 });
  }
  return { ringNb, sysOf, systems };
}

// the biconnected blocks of a ring system (spiro atoms split it)
function blocks(atoms, rnb) {
  const disc = new Map(), low = new Map();
  const out = [];
  const estack = [];
  let t = 0;
  const s = atoms[0];
  disc.set(s, t); low.set(s, t); t++;
  const stack = [[s, -1, 0]];
  while (stack.length) {
    const top = stack[stack.length - 1];
    const u = top[0], p = top[1];
    const nb = rnb.get(u);
    if (top[2] < nb.length) {
      const v = nb[top[2]++];
      if (v === p) continue;
      if (!disc.has(v)) {
        estack.push([u, v]);
        disc.set(v, t); low.set(v, t); t++;
        stack.push([v, u, 0]);
      } else if (disc.get(v) < disc.get(u)) {
        estack.push([u, v]);
        low.set(u, Math.min(low.get(u), disc.get(v)));
      }
    } else {
      stack.pop();
      if (p >= 0) {
        low.set(p, Math.min(low.get(p), low.get(u)));
        if (low.get(u) >= disc.get(p)) {
          const comp = new Set();
          for (;;) { const e = estack.pop(); comp.add(e[0]); comp.add(e[1]); if (e[0] === p && e[1] === u) break; }
          out.push([...comp]);
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- one ring system
// What a ring system is and how it is named: kind 'benzene' | 'mono' |
// 'fused' | 'spiro' | 'vb' (von Baeyer bicycle) | 'adamantane'; style
// 'benzene' | 'ene' (a saturated parent, unsaturation as ene / yne) |
// 'mancude' (hydro prefixes, indicated hydrogen); numberings: the parent's
// own ones, each Map(atom → locant).
export function describeRing(sys, ctx) {
  const { at, el } = ctx;
  const atoms = sys.atoms, set = sys.set;
  const rnb = new Map(atoms.map((a) => [a, at[a].nb.filter((x) => set.has(x.to) && ctx.ringBond.has(bk(a, x.to))).map((x) => x.to)]));
  const ordR = (i, j) => { for (const x of at[i].nb) if (x.to === j) return x.o; return 0; };
  const k = atoms.length;
  const hetero = atoms.some((a) => el(a) !== 'C');
  // Skeletal replacement at the methylene bridge of these numbered parents.
  // Both benzene rings must be intact; Si at another ring position, Si=X,
  // terminal S-oxide ligands are checked by ringOxide after numbering.
  if (sys.nRings === 3 && (k === 13 || k === 14)) {
    const silicons = atoms.filter(a => el(a) === 'Si');
    if (silicons.length === 1 && atoms.every(a => {
      if (at[a].charge) return false;
      if (el(a) === 'Si') return rnb.get(a).length === 2 && at[a].nb.every(b => b.o === 1);
      if (el(a) === 'C') return rnb.get(a).some(b => ordR(a, b) === 2) && rnb.get(a).every(b => ordR(a, b) <= 2);
      return ['O', 'S'].includes(el(a)) && rnb.get(a).length === 2 &&
        at[a].nb.every(b => set.has(b.to) ? b.o === 1 :
          el(a) === 'S' && b.o === 2 && el(b.to) === 'O' && at[b.to].nb.length === 1);
    })) {
      const si = silicons[0], carbonParent = a => a === si ? 'C' : el(a);
      for (const T of FUSED.filter(t => ['fluorene', 'xanthene', 'thioxanthene'].includes(t.en))) {
        const maps = matchTemplate(T, atoms, rnb, carbonParent).filter(m => m.get(si) === 9);
        if (!maps.length) continue;
        const numberings = maps.map(key => ({key, order: [...key.keys()].sort((a,b) => key.get(a) - key.get(b))}));
        return { ...sys, rnb, k, hetero, kind: 'fused', style: 'mancude', T, numberings,
          base: { en: '9-sila' + T.en, zh: '9-硅杂' + T.zh, zhWeak: true } };
      }
    }
  }
  for (const a of atoms) {
    if (!['C', 'N', 'O', 'S', 'Se', 'Te', 'P', 'Si', 'B'].includes(el(a))) refuse(`环中含当前规则不支持的元素：${el(a)}`);
    if (['P', 'Si', 'B'].includes(el(a)) && atoms.some((b) => rnb.get(b).some((c) => ordR(b, c) > 1))) {
      if (!(sys.nRings === 1 && k >= 3 && k <= 7 && atoms.filter((b) => ['P', 'Si', 'B'].includes(el(b))).length === 1 && atoms.every((b) => !at[b].charge)) &&
          !carbonRingPB(sys,at) && !boundedFusedPB(sys,at)) refuse('该磷、硅、硼不饱和环的组合暂不支持');
    }
    // (a ring N⁺ with two ring bonds: a cationic centre of the parent, named
    // by the engine – pyridin-1-ium; others not)
    if (at[a].charge && !(el(a) === 'N' && at[a].charge === 1 && at[a].nb.filter((x) => set.has(x.to) && ctx.ringBond.has(bk(a, x.to))).length === 2)) refuse('环中含当前规则不支持的带电原子（如稠合位置的氮正离子）');
  }
  // Explicit von Baeyer numbering handles internal alkynes (CCS p.98).
  // A retained unsaturated parent needs a separate dehydro vector below.
  const vbAlkyne=sys.nRings===2&&!hetero&&atoms.filter(a=>rnb.get(a).length===3).length===2&&
      atoms.every(a=>rnb.get(a).length<=3);
  // CCS 2017 p.57. A large monocycle uses skeletal replacement of
  // the numbered cycloalkane. Keep each C≡C in its unsaturation list.
  const largeAlkyne=sys.nRings===1&&k>10&&hetero&&atoms.every(a=>
    ['C','O','N','S'].includes(at[a].el)&&!at[a].charge&&
    rnb.get(a).every(b=>ordR(a,b)!==3||at[a].el==='C'&&at[b].el==='C'));
  if ((sys.nRings !== 1 || hetero)&&!vbAlkyne&&!largeAlkyne) for (const a of atoms) for (const b of rnb.get(a)) if (ordR(a, b) === 3) refuse('环内含叁键，当前命名规则暂不支持');
  const rs = { atoms, set, rnb, k, hetero, nRings: sys.nRings };
  const all = (start, dir, cyc) => Array.from({ length: cyc.length }, (_, j) => cyc[(start + dir * j + 2 * cyc.length) % cyc.length]);
  if (sys.nRings === 1) {
    // the cycle in order
    const cyc = [atoms[0]];
    let prev = -1, cur = atoms[0];
    for (;;) {
      const nx = rnb.get(cur).find((x) => x !== prev);
      if (nx === atoms[0] || nx == null) break;
      prev = cur; cur = nx; cyc.push(cur);
    }
    if (cyc.length !== k) refuse('环无法识别');
    rs.cycle = cyc;
    rs.numberings = [];
    for (let s = 0; s < k; s++) for (const d of [1, -1]) {
      const order = all(s, d, cyc);
      rs.numberings.push({ order, key: new Map(order.map((a, i) => [a, i + 1])) });
    }
    const rb = cyc.map((a, i) => ordR(a, cyc[(i + 1) % k]));
    if (!hetero) {
      const alternating=k===6&&rb.every((o,i)=>(o===1)!==(rb[(i+1)%k]===1));
      if(alternating&&rb.filter(o=>o===3).length===1)
        return {...rs,kind:'mono',style:'mancude',aryne:true,hw:{m:{en:'benzene',zh:'苯'}}};
      const benzene = alternating&&!rb.includes(3);
      if (benzene) return { ...rs, kind: 'benzene', style: 'benzene' };
      return { ...rs, kind: 'mono', style: 'ene', stem: { en: 'cyclo', zh: '环' } };
    }
    // the heteroatom numbering: the most senior heteroatom at 1, then the
    // lowest locants to all of them, then to O, S, N in that order
    let best = null;
    for (const nbg of rs.numberings) {
      const hv = heteroVec(el, nbg.order, nbg.key);
      if (!best || cmpArr(hv.first, best.first) < 0 || (cmpArr(hv.first, best.first) === 0 && (cmpArr(hv.all, best.all) < 0 || (cmpArr(hv.all, best.all) === 0 && cmpArr(hv.ord, best.ord) < 0)))) best = hv;
    }
    // For 4- and 8-membered B/P cycles, a mancude name alone
    // can reproduce the opposite phase of a localized diene or
    // tetraene. Use skeletal replacement with explicit alkene
    // locants (CCS 2017 §3.3.3.1), retaining the bond orders.
    const localizedPB=(k===4||k===8)&&carbonRingPB(sys,at)&&
      rb.every((o,i)=>o+rb[(i+1)%k]===3);
    if (k > 10 || localizedPB) return { ...rs, kind: 'mono', style: 'ene', repl: true, stem: { en: 'cyclo', zh: '环' }, hkey: best.key };
    const H = monoHetero(k, best, el);
    return { ...rs, kind: 'mono', style: 'mancude', hw: H, hkey: best.key };
  }
  // several rings: spiro (two rings sharing one atom), fused (a known parent),
  // or a von Baeyer bicycle
  const bl = blocks(atoms, rnb);
  if (bl.length > 1) {
    const cyc = bl.every((b) => b.every((a) => rnb.get(a).filter((x) => b.includes(x)).length === 2));
    if (bl.length !== 2 || !cyc) refuse('含多螺环，或螺环的一部分是稠环、桥环，当前命名规则暂不支持');
    const [A, B] = bl.map((b) => new Set(b));
    const sp = atoms.find((a) => A.has(a) && B.has(a));
    // each ring as a cycle starting after the spiro atom
    const ringCycle = (S) => {
      const c = [];
      let prev = sp, cur = rnb.get(sp).find((x) => S.has(x));
      while (cur !== sp) { c.push(cur); const nx = rnb.get(cur).find((x) => x !== prev && S.has(x)); prev = cur; cur = nx; }
      return c;
    };
    let ca = ringCycle(A), cb = ringCycle(B);
    if (ca.length > cb.length) [ca, cb] = [cb, ca];
    // numbering: in the smaller ring from an atom next to the spiro atom,
    // through the spiro atom, round the larger ring (P-24.2.1)
    rs.numberings = [];
    const pairs = ca.length === cb.length ? [[ca, cb], [cb, ca]] : [[ca, cb]];
    for (const [x, y] of pairs) for (const xs of [x, [...x].reverse()]) for (const ys of [y, [...y].reverse()]) {
      const order = [...xs, sp, ...ys];
      rs.numberings.push({ order, key: new Map(order.map((a, i) => [a, i + 1])) });
    }
    if (atoms.filter((a) => el(a) !== 'C').includes(sp)) refuse('螺原子是杂原子，当前命名规则暂不支持');
    return { ...rs, kind: 'spiro', style: 'ene', repl: hetero, spiro: sp, stem: { en: `spiro[${ca.length}.${cb.length}]`, zh: `螺[${ca.length}.${cb.length}]` } };
  }
  // a known fused parent (or adamantane)
  for (const T of FUSED) {
    if (T.atoms.length !== k) continue;
    const maps = matchTemplate(T, atoms, rnb, el);
    if (!maps.length) continue;
    const numberings = maps.map((key) => ({ order: [...key.entries()].sort((x, y) => x[1] - y[1]).map(([a]) => a), key }));
    if (T.sat) {
      if (atoms.some((a) => rnb.get(a).some((b) => ordR(a, b) > 1))) refuse('不饱和的金刚烷骨架，当前命名规则暂不支持');
      return { ...rs, kind: 'adamantane', style: 'fixed', numberings, T, base: { en: T.en, zh: T.zh } };
    }
    return { ...rs, kind: 'fused', style: 'mancude', numberings, T, base: { en: T.en, zh: T.zh, zhWeak: T.zhWeak } };
  }
  if (sys.nRings === 2) {
    // a bicycle: two bridgeheads, three bridges between them
    const bh = atoms.filter((a) => rnb.get(a).length === 3);
    if (bh.length !== 2) refuse('环系无法识别');
    const [b1, b2] = bh;
    const bridges = [];
    for (const s of rnb.get(b1)) {
      const path = [];
      let prev = b1, cur = s;
      while (cur !== b2) { path.push(cur); const nx = rnb.get(cur).find((x) => x !== prev); prev = cur; cur = nx; }
      bridges.push(path);
    }
    bridges.sort((x, y) => y.length - x.length);
    const [x, y, z] = bridges.map((p) => p.length);
    // ortho-fused (a zero bridge) with both rings of five or more atoms:
    // fusion nomenclature is used (decahydronaphthalene), and this one is
    // not among the known fused parents
    if (z === 0 && y >= 3) refuse(`未知的稠环母体（${x + 2} 元环与 ${y + 2} 元环稠合）：当前规则只支持已列出的稠环`);
    // numbering: from a main bridgehead along the largest bridge, back along
    // the next, then the smallest bridge from the end nearer to atom 1
    // (P-23.2.3); every choice of bridgehead and of equal bridges
    rs.numberings = [];
    const perms = [[0, 1, 2], [1, 0, 2], [0, 2, 1], [2, 0, 1], [1, 2, 0], [2, 1, 0]].filter((p) => bridges[p[0]].length >= bridges[p[1]].length && bridges[p[1]].length >= bridges[p[2]].length);
    for (const [first, h2] of [[b1, b2], [b2, b1]]) for (const p of perms) {
      const fromFirst = (path) => (path.length && rnb.get(first).includes(path[0]) ? path : [...path].reverse());
      const P1 = fromFirst(bridges[p[0]]), P2 = fromFirst(bridges[p[1]]), P3 = fromFirst(bridges[p[2]]);
      const order = [first, ...P1, h2, ...[...P2].reverse(), ...P3];
      rs.numberings.push({ order, key: new Map(order.map((a, i) => [a, i + 1])) });
    }
    return { ...rs, kind: 'vb', style: 'ene', repl: hetero, stem: { en: `bicyclo[${x}.${y}.${z}]`, zh: `二环[${x}.${y}.${z}]` }, zv: true };
  }
  refuse('含三个及以上环的桥环或未知稠环，当前命名规则暂不支持');
}

export const cmpArr = (a, b) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
};

// ---------------------------------------------------------------- hydrogenation
// Atoms of a mancude parent that can take a double bond in the ring
// (carbon; nitrogen with two ring bonds), and whether a set of them can all
// have one (a perfect matching of the ring bonds between them).
export function capable(rs, ctx) {
  const deg = (a) => rs.rnb.get(a).length + (rs.extDeg?.get(a) || 0);
  if(rs.chargedReplacement)return rs.atoms.filter(a=>ctx.el(a)==='C'&&deg(a)<=3||ctx.el(a)==='N'&&deg(a)<=(ctx.at[a].charge===1?3:2)||ctx.el(a)==='B'&&ctx.at[a].charge===-1&&deg(a)===2);
  if(rs.pbFused)return rs.atoms.filter(a=>ctx.el(a)==='C'&&deg(a)<=3||['N','B','P'].includes(ctx.el(a))&&deg(a)===2);
  return rs.atoms.filter((a) => (!rs.mancudeAtoms || rs.mancudeAtoms.has(a)) && ((ctx.el(a) === 'C' && deg(a) <= 3) || (ctx.el(a) === 'N' && deg(a) === 2) || (rs.kind === 'mono' && rs.k >= 3 && (rs.k <= 7 || rs.k <= 10 && ctx.el(a)!=='Si') && ['P', 'B', 'Si'].includes(ctx.el(a)) && deg(a) === 2)));
}

// Finite neutral fused extension. Actual fusion topology/numbering must still
// be accepted by fusionTemplate; this helper only admits ordinary valences.
export function boundedFusedPB(sys,at){
  return !!sys&&[2,3].includes(sys.nRings)&&sys.atoms.length<=18&&
    sys.atoms.every(i=>!at[i].charge&&['C','N','O','S','B','P'].includes(at[i].el))&&
    sys.atoms.filter(i=>['B','P'].includes(at[i].el)).length===1&&
    sys.atoms.filter(i=>['N','O','S'].includes(at[i].el)).length<=3;
}

// CCS 2017 Table 3-5 and the 1,3,5-triphosphinine example on
// p. 54. In a monocycle, each additional P or B must have ordinary
// valence three, two ring neighbours and only C neighbours in the
// ring. The other valence, numbering and hydrogen checks still apply.
function carbonRingPB(sys,at){
  if(!sys||sys.nRings!==1||sys.atoms.length<3||sys.atoms.length>10)return false;
  return sys.atoms.every(i=>{
    const a=at[i];
    if(a.charge||a.rad)return false;
    if(a.el==='C')return true;
    if(!['P','B'].includes(a.el)||a.nb.reduce((n,x)=>n+x.o,a.h)!==3)return false;
    const ring=a.nb.filter(x=>sys.atoms.includes(x.to));
    return ring.length===2&&ring.every(x=>at[x.to].el==='C'&&x.o<=2);
  });
}

// This does not broaden acyclic P=C/B=C support: the first valence check
// may admit the bond only after the actual ring graph has been checked.
export function ordinaryRingPB(i, at, RS) {
  const a = at[i], s = RS.systems[RS.sysOf[i]];
  if(boundedFusedPB(s,at))return RS.ringNb[i].length===2&&a.nb.reduce((n,x)=>n+x.o,a.h)===3&&a.nb.filter(x=>x.o>1).every(x=>x.o===2&&RS.ringNb[i].includes(x.to)&&['C','N','B','P'].includes(at[x.to].el));
  if (!s || s.nRings !== 1 || s.atoms.length < 3 || a.charge) return false;
  if (!carbonRingPB(s,at) && (s.atoms.length>7||s.atoms.filter((j) => ['P','B','Si'].includes(at[j].el)).length!==1||s.atoms.some(j=>at[j].charge)))return false;
  const d = a.nb.filter((x) => x.o > 1);
  return a.nb.reduce((n, x) => n + x.o, a.h) === 3 && d.length === 1 && d[0].o === 2 && at[d[0].to].el === 'C' && RS.ringNb[i].includes(d[0].to);
}

// Additive oxide nomenclature (IUPAC P-64.4.2, general nomenclature;
// CCS 2017 pp. 197, 233–234). Number on the identified heterocycle,
// then append only terminal oxygen atoms on two-coordinate ring sites.

export function ringOxide(i, at, RS, parent) {
  const a=at[i],s=RS.systems[RS.sysOf[i]];
  if (!s || !['S','P'].includes(a.el) || a.charge) return null;
  const fused = parent?.kind === 'fused' && !!parent.base?.en && s.nRings<=6;
  if (!fused && (s.nRings !== 1 || s.atoms.length < 3 || s.atoms.length > 10)) return null;
  if (s.atoms.some(j => at[j].charge || !['C','N','O','S','P'].includes(at[j].el) &&
    !(fused && at[j].el === 'Si' && parent.base.en === '9-silathioxanthene'))) return null;
  const ox=a.nb.filter(x=>x.o===2&&at[x.to].el==='O'&&at[x.to].nb.length===1&&!at[x.to].h&&!at[x.to].charge);
  if(a.el==='S'){
    if(![1,2].includes(ox.length)||a.h||a.nb.length!==2+ox.length)return null;
  }else if(ox.length!==1||a.h+a.nb.length!==4)return null;
  if(RS.ringNb[i].length!==2||RS.ringNb[i].some(j=>a.nb.find(x=>x.to===j).o!==1))return null;
  if(a.nb.some(x=>!ox.includes(x)&&!RS.ringNb[i].includes(x.to)&&(x.o!==1||at[x.to].el!=='C')))return null;
  if(ox.some(x=>at[x.to].iso||Object.keys(at[x.to].hiso||{}).length))throw new RingRefusal('该环氧化物氧核素的位次组合暂不支持');
  return {atom:i,oxygens:ox.map(x=>x.to),bondingNumber:a.nb.reduce((n,x)=>n+x.o,a.h)};
}
// Edmonds' augmenting paths with blossom contraction. Fused rings can
// contain odd cycles, so bipartite matching is insufficient. O(V³).
export function unmatchedCount(rs, atoms) {
  const index = new Map(atoms.map((id, i) => [id, i]));
  const links = atoms.map(id => rs.rnb.get(id).filter(x => index.has(x)).map(x => index.get(x)));
  const n = atoms.length, mate = new Int32Array(n).fill(-1);
  let unmatched = n;
  for (let root = 0; root < n; root++) {
    if (mate[root] !== -1) continue;
    const base = Int32Array.from({length:n}, (_, i) => i);
    const parent = new Int32Array(n).fill(-1), outer = new Uint8Array(n);
    const queue = [root];
    outer[root] = 1;
    function commonBase(a, b) {
      const path = new Set();
      while (true) {
        a = base[a]; path.add(a);
        if (mate[a] === -1) break;
        a = parent[mate[a]];
      }
      while (!path.has(base[b])) b = parent[mate[base[b]]];
      return base[b];
    }
    function markSide(v, child, stop, blossom) {
      while (base[v] !== stop) {
        blossom[base[v]] = blossom[base[mate[v]]] = 1;
        parent[v] = child;
        child = mate[v];
        v = parent[child];
      }
    }
    let end = -1;
    for (let head = 0; head < queue.length && end === -1; head++) {
      const v = queue[head];
      for (const u of links[v]) {
        if (base[v] === base[u] || mate[v] === u) continue;
        if (outer[u]) {
          const stop = commonBase(v, u), blossom = new Uint8Array(n);
          markSide(v, u, stop, blossom);
          markSide(u, v, stop, blossom);
          for (let i = 0; i < n; i++) if (blossom[base[i]]) {
            base[i] = stop;
            if (!outer[i]) { outer[i] = 1; queue.push(i); }
          }
        } else if (parent[u] === -1) {
          parent[u] = v;
          if (mate[u] === -1) { end = u; break; }
          outer[mate[u]] = 1;
          queue.push(mate[u]);
        }
      }
    }
    if (end !== -1) unmatched -= 2;
    while (end !== -1) {
      const v = parent[end], next = mate[v];
      mate[v] = end; mate[end] = v; end = next;
    }
  }
  return unmatched;
}
export function perfect(rs, atoms) {
  const ids = [...atoms];
  return ids.length % 2 === 0 && unmatchedCount(rs, ids) === 0;
}

// The hydrogenation of a mancude ring system as drawn: the parent's number
// of indicated hydrogens i0; the drawn ring double bonds; ring atoms with an
// exocyclic double bond (exo: to what) and saturated ones (sat).
export function hydroState(rs, ctx) {
  const cap = capable(rs, ctx);
  const capSet = new Set(cap);
  const i0 = unmatchedCount(rs, cap);
  if (i0 > 3) refuse('环系无法确定母体的双键');
  const covered = new Set(), dehydro = [];
  for (const a of rs.atoms) for (const b of rs.rnb.get(a)) {
    const order=ctx.ord(a,b);
    if(order===3&&ctx.legacyConnections)continue;
    if(order===3){
      // Removing two H from a parent double bond gives a triple
      // bond, not two saturated sites (CCS §4.1.3, pp.143–144).
      if(ctx.el(a)!=='C'||ctx.el(b)!=='C'||rs.rnb.get(a).length!==2)
        refuse('该环内三键没有可对应的碳碳双键位次');
      dehydro.push(a);
    }else if (order !== 2) continue;
    if(rs.namedDouble?.has(bk(a,b)))continue;
    if (!capSet.has(a) || !capSet.has(b)) refuse('环中的双键位置无法用母体表示');
    covered.add(a);
  }
  for (const a of covered) if (rs.rnb.get(a).filter((b) => ctx.ord(a, b) === 2).length > 1) refuse('环中含累积双键');
  const exo = new Map(), sat = [];
  for (const a of cap) {
    if (covered.has(a)) continue;
    const x = ctx.at[a].nb.find((y) => y.o === 2 && !rs.set.has(y.to));
    if (x) exo.set(a, x.to); else sat.push(a);
  }
  for (const a of rs.atoms) if (!capSet.has(a) && ctx.at[a].nb.some((y) => y.o === 2 && !rs.namedDouble?.has(bk(a,y.to)) && !rs.oxides?.some(g=>g.atom===a&&g.oxygens.includes(y.to)) && !(rs.saturatedAtoms?.has(a) && !rs.set.has(y.to) && ctx.el(y.to)==='O' && ctx.at[y.to].nb.length===1))) refuse('环中原子的双键无法用母体表示');
  if(dehydro.length && (dehydro.length!==2||sat.length!==i0||exo.size||rs.kind==='assembly'))
    refuse('含多个环内三键或同时加氢的稠环无法唯一表示');
  return { cap, capSet, i0, covered, exo, sat, dehydro };
}

// The ways a drawn hydrogenation is written on its mancude parent: I –
// indicated hydrogen (|I| = i0), P – added hydrogen paired with the atoms
// carrying a suffix =O / ylidene (E), the remaining E atoms in pairs among
// themselves (anthracene-9,10-dione), H – hydro prefixes. Each way must give
// a real parent: the atoms left over can all have ring double bonds.
export function hydroWays(rs, ctx, hs, E) {
  const { cap, i0, exo, sat } = hs;
  const free = [...sat, ...exo.keys()];
  const out = [];
  // Bound the enumeration as a whole, including paths with no valid answer.
  let remaining = 120000;
  const subsets = function* (arr, r, start = 0, acc = []) {
    if (acc.length === r) { yield acc; return; }
    for (let i = start; i < arr.length; i++) yield* subsets(arr, r, i + 1, [...acc, arr[i]]);
  };
  for (const I of subsets(free, i0)) {
    if ((remaining -= cap.length) < 0) refuse('环系的加氢位次超出计算预算');
    const Is = new Set(I);
    if (!perfect(rs, cap.filter((a) => !Is.has(a)))) continue;
    const Eleft = E.filter((e) => !Is.has(e));
    // An exocyclic prefix replaces H of an otherwise saturated site.
    // That site can carry the added indicated H of a neighbouring
    // suffix too, e.g. 2-benzylidenebenzofuran-3(2H)-one (P-58.2.2).
    // Keep the formerly preferred options whenever they are sufficient.
    const satLeft = (hs.includeExo ? free : sat).filter(a=>!Is.has(a)&&!Eleft.includes(a));
    // each E atom: an added hydrogen partner, or 'pair' (with another E)
    const assign = (i, used, P, self) => {
      if (--remaining < 0 || out.length > 400) refuse('环系的加氢位次超出计算预算');
      if (i === Eleft.length) {
        if (self.length % 2) return;
        const gone = new Set([...I, ...Eleft, ...P.map((p) => p[1])]);
        if (!perfect(rs, cap.filter((a) => !gone.has(a)))) return;
        const H = free.filter((a) => !gone.has(a));
        out.push({ I, P, H });
        return;
      }
      const e = Eleft[i];
      assign(i + 1, used, P, [...self, e]);
      for (const p of satLeft) {
        if (used.has(p)) continue;
        used.add(p);
        assign(i + 1, used, [...P, [e, p]], self);
        used.delete(p);
      }
    };
    assign(0, new Set(), [], []);
  }
  if(!out.length&&!hs.includeExo&&E.length&&[...exo.keys()].some(a=>!E.includes(a)))
    return hydroWays(rs,ctx,{...hs,includeExo:true},E);
  return out;
}
