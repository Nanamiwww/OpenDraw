// Shared chemical-information invariants. This module does not select names.
export const NAMING_INFORMATION_CONTRACT = 1;

export class ChemicalInformationError extends Error {}

export function chemicalInteger(value, fallback, field, min, max) {
  const n = value == null ? fallback : value;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < min || n > max)
    throw new ChemicalInformationError(`无法保留${field}信息`);
  return n;
}

export function atomInformation(atom, index) {
  const h = chemicalInteger(atom?.h, 0, '氢数', 0, 12);
  const charge = chemicalInteger(atom?.charge, 0, '电荷', -8, 8);
  const iso = chemicalInteger(atom?.iso, 0, '核素', 0, 999);
  const rad = chemicalInteger(atom?.rad, 0, '自由基', 0, 2);
  const hiso = {};
  if (atom?.hiso != null) {
    if (typeof atom.hiso !== 'object' || Array.isArray(atom.hiso)) throw new ChemicalInformationError('无法保留氢核素信息');
    for (const [mass, count] of Object.entries(atom.hiso)) {
      if (mass !== '2' && mass !== '3') throw new ChemicalInformationError('含不支持的氢核素信息');
      const n = chemicalInteger(count, 0, '氢核素数量', 0, 12);
      if (n) hiso[mass] = n;
    }
  }
  if (Object.values(hiso).reduce((s, n) => s + n, 0) > h) throw new ChemicalInformationError('氢核素数量超过氢总数');
  // docId may be absent for direct engine inputs or expanded abbreviations.
  const origin = Object.freeze({ inputIndex: index, docId: atom?.origin?.docId ?? null, expandedFrom: atom?.origin?.expandedFrom ?? null });
  return { el: String(atom?.el || ''), h, charge, iso, rad, hiso, origin, foldedHydrogenOrigins: [], nb: [] };
}

export function foldHydrogenInformation(target, hydrogen) {
  if (hydrogen.charge || hydrogen.h || Object.keys(hydrogen.hiso).length) throw new ChemicalInformationError('含无法归属的氢原子');
  if (hydrogen.iso && hydrogen.iso !== 2 && hydrogen.iso !== 3) throw new ChemicalInformationError('含不支持的显式氢核素');
  target.h++;
  if (hydrogen.iso) target.hiso[hydrogen.iso] = (target.hiso[hydrogen.iso] || 0) + 1;
  target.foldedHydrogenOrigins.push(hydrogen.origin);
}

// All independent recognizers share this ledger. A bridge atom is explicitly
// shared by named centers; an accidental overlap remains an error.
export function createAtomOwnership(atomCount) {
  const entries = new Map();
  function claim(atom, family, centers, shared = false) {
    if (!Number.isInteger(atom) || atom < 0 || atom >= atomCount || !family || !centers.length || centers.some((i) => !Number.isInteger(i) || i < 0 || i >= atomCount))
      throw new ChemicalInformationError('官能团原子映射无效');
    const old = entries.get(atom);
    const key = [...new Set(centers)].sort((a, b) => a - b).join(',');
    if (old && (old.family !== family || old.centers !== key || old.shared !== shared)) throw new ChemicalInformationError('官能团原子归属冲突');
    if (shared && new Set(centers).size < 2) throw new ChemicalInformationError('桥原子缺少共享中心');
    entries.set(atom, Object.freeze({ family, centers: key, shared }));
  }
  return Object.freeze({ claim, get: (i) => entries.get(i), snapshot: () => [...entries].map(([atom, role]) => ({ atom, ...role })) });
}

const LOCANT_ELEMENT = new Set(['N', 'O', 'S', 'P', 'B', 'Si', 'C']);
export function numericLocant(number, primes = 0, letter = '') {
  if (typeof letter !== 'string' || !/^[a-z]?$/.test(letter)) throw new ChemicalInformationError('字母位次无效');
  return Object.freeze({ kind: 'numeric', number: chemicalInteger(number, 0, '数字位次', 1, 999), primes: chemicalInteger(primes, 0, '撇号位次', 0, 12), ...(letter ? { letter } : {}) });
}
export function elementLocant(element, { superscript = null, primes = 0 } = {}) {
  if (!LOCANT_ELEMENT.has(element)) throw new ChemicalInformationError('元素位次无效');
  const upper = superscript == null ? null : typeof superscript === 'object'
    ? (superscript.kind === 'numeric' ? numericLocant(superscript.number,superscript.primes,superscript.letter || '') : (()=>{throw new ChemicalInformationError('上标位次类型无效');})())
    : chemicalInteger(superscript, 0, '上标位次', 1, 999);
  return Object.freeze({ kind: 'element', element, superscript: upper, primes: chemicalInteger(primes, 0, '撇号位次', 0, 12) });
}
// The ring engine's established numeric key is decoded once at the AST
// boundary. A fractional key is never an atomic number, nor a literal
// superscript number; letter and parent-prime information remain distinct.
export function numericLocantFromRingKey(key) {
  if (typeof key !== 'number' || !Number.isFinite(key)) throw new ChemicalInformationError('母体位次无效');
  const number=Math.floor(key+1e-9),fraction=Math.round((key-number)*1000),letter=Math.floor(fraction/10),primes=fraction%10;
  if (letter<0||letter>26||primes<0||Math.abs(key-(number+letter*.01+primes*.001))>1e-8) throw new ChemicalInformationError('母体位次不能无损映射');
  return numericLocant(number,primes,letter?String.fromCharCode(96+letter):'');
}
export function locantSortKey(locant) {
  const numeric = n => typeof n === 'number' ? [n,0,0] : [n.number,n.letter?n.letter.charCodeAt(0)-96:0,n.primes];
  if (locant?.kind === 'numeric') return [1,...numeric(locant),0];
  if (locant?.kind === 'element') return [0,...(locant.superscript==null?[0,0,0]:numeric(locant.superscript)),locant.primes];
  throw new ChemicalInformationError('复合位次排序类型无效');
}
export function renderLocant(locant) {
  const sup = (n) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);
  const primes = (n) => '⁗'.repeat(Math.floor(n / 4)) + ['', '′', '″', '‴'][n % 4];
  const letters={a:'ᵃ',b:'ᵇ',c:'ᶜ',d:'ᵈ',e:'ᵉ',f:'ᶠ',g:'ᵍ',h:'ʰ',i:'ⁱ',j:'ʲ',k:'ᵏ',l:'ˡ',m:'ᵐ',n:'ⁿ',o:'ᵒ',p:'ᵖ',r:'ʳ',s:'ˢ',t:'ᵗ',u:'ᵘ',v:'ᵛ',w:'ʷ',x:'ˣ',y:'ʸ',z:'ᶻ'};
  const upper = n => {if(typeof n==='number')return sup(n);if(n.letter&&!letters[n.letter])throw new ChemicalInformationError('该字母的上标暂不支持');return sup(n.number)+(n.letter?letters[n.letter]:'')+primes(n.primes);};
  if (locant?.kind === 'numeric') return String(locant.number) + (locant.letter||'') + primes(locant.primes);
  if (locant?.kind === 'element') return locant.element + primes(locant.primes) + (locant.superscript == null ? '' : upper(locant.superscript));
  throw new ChemicalInformationError('复合位次无效');
}
