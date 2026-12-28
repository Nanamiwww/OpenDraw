// An SDF field is an explicit claim about the whole record. The engine
// checks the declared solvent and stoichiometry against the actual graphs.
export const SOLVATE_FIELD = 'OPENDRAW_SOLVATE';
export const MAX_SOLVATE_COMPONENTS = 24;
const chain = (atoms, orders = []) => ({
  atoms: atoms.map(([element, h]) => [element, h, 0]),
  bonds: orders.map((order, i) => [i, i + 1, order]),
});
const ring = (atoms, orders = []) => {
  const g = chain(atoms, atoms.slice(1).map((_,i) => orders[i] || 1));
  g.bonds.push([atoms.length - 1, 0, orders[atoms.length - 1] || 1]);
  return g;
};
const graph = (atoms, bonds) => ({atoms:atoms.map(([el,h,q=0])=>[el,h,q]), bonds});
const toluene = ring([['C',0],...Array(5).fill(['C',1])], [1,2,1,2,1,2]);
toluene.atoms.push(['C',3,0]);
toluene.bonds.push([0,6,1]);
export const SOLVENTS = new Map([
  ['water', { zh: '水', graph: chain([['O', 2]]) }],
  ['methanol', { zh: '甲醇', graph: chain([['C', 3], ['O', 1]], [1]) }],
  ['ethanol', { zh: '乙醇', graph: chain([['C', 3], ['C', 2], ['O', 1]], [1, 1]) }],
  ['acetonitrile', { zh: '乙腈', graph: chain([['C', 3], ['C', 0], ['N', 0]], [1, 3]) }],
  ['acetone', { zh: '丙酮', graph: { atoms: [['C', 3, 0], ['C', 0, 0], ['C', 3, 0], ['O', 0, 0]], bonds: [[0, 1, 1], [1, 2, 1], [1, 3, 2]] } }],
  ['tetrahydrofuran', {zh:'四氢呋喃', graph:ring([['O',0],...Array(4).fill(['C',2])])}],
  ['dimethylsulfoxide', {en:'dimethyl sulfoxide',zh:'二甲基亚砜',
    graph:graph([['C',3],['S',0],['C',3],['O',0]],[[0,1,1],[1,2,1],[1,3,2]]),
    alternatives:[graph([['C',3],['S',0,1],['C',3],['O',0,-1]],[[0,1,1],[1,2,1],[1,3,1]])]}],
  ['dimethylformamide', {en:'N,N-dimethylformamide',zh:'N,N-二甲基甲酰胺',
    graph:graph([['C',3],['N',0],['C',3],['C',1],['O',0]],[[0,1,1],[1,2,1],[1,3,1],[3,4,2]])}],
  ['ethylacetate', {en:'ethyl acetate',zh:'乙酸乙酯',
    graph:graph([['C',3],['C',0],['O',0],['O',0],['C',2],['C',3]],[[0,1,1],[1,2,2],[1,3,1],[3,4,1],[4,5,1]])}],
  ['isopropanol', {en:'propan-2-ol',zh:'异丙醇',graph:graph([['C',3],['C',1],['C',3],['O',1]],[[0,1,1],[1,2,1],[1,3,1]])}],
  ['toluene', {zh:'甲苯',graph:toluene}],
  ['diethylether', {en:'diethyl ether',zh:'乙醚',graph:chain([['C',3],['C',2],['O',0],['C',2],['C',3]],[1,1,1,1])}],
  ['hexane', {zh:'正己烷',graph:chain([['C',3],...Array(4).fill(['C',2]),['C',3]],[1,1,1,1,1])}],
  ['dichloromethane', {zh:'二氯甲烷',graph:chain([['Cl',0],['C',2],['Cl',0]],[1,1])}],
  ['dioxane', {en:'1,4-dioxane',zh:'1,4-二氧六环',graph:ring([['O',0],['C',2],['C',2],['O',0],['C',2],['C',2]])}],
  ['d2o', {en:'deuterium oxide',zh:'重水',graph:chain([['O',2]]), deuterium:2}],
  ['h218o', {en:'(¹⁸O)water',zh:'(¹⁸O)水',graph:chain([['O',2]]), oxygen:18}]
]);
const solventAliases = new Map(Object.entries({
  thf:'tetrahydrofuran', dmso:'dimethylsulfoxide', dmf:'dimethylformamide', etoac:'ethylacetate',
  ipa:'isopropanol', dcm:'dichloromethane', '1,4-dioxane':'dioxane'
}));

export function solventMatches(g, entry, matches) {
  if (g.units || g.unknownStereo || g.at.some(a => a.rad)) return false;
  if (entry.oxygen || entry.deuterium) {
    const a = g.at[0];
    if (g.at.length !== 1 || a.iso !== (entry.oxygen || 0) || (a.hiso?.[2] || 0) !== (entry.deuterium || 0) || a.hiso?.[3]) return false;
  } else if (g.at.some(a => a.iso || Object.keys(a.hiso || {}).length)) return false;
  return matches(g,entry.graph) || !!entry.alternatives?.some(t => matches(g,t));
}

export const isSolvateField = key => String(key).trim().toUpperCase() === SOLVATE_FIELD;

export const solvateConflictReason = '同一结构连接了不同记录，结晶溶剂声明的归属不清。请先合并或拆分记录，再核对比例。';
export function conflictingSolvateRecord(doc, atomIds, { partialTransfer = false } = {}) {
  if (doc.records.size < 2) return false;
  const declared = new Set();
  for (const rec of doc.records.values()) if (recordSolvate(rec)) declared.add(rec.id);
  if (!declared.size) return false;
  const included = new Set(atomIds);
  const selected = new Set();
  for (const id of included) {
    const record = doc.atoms.get(id)?.rec;
    if (record != null) selected.add(record);
  }
  // Inspect complete fragments even for a partial selection. A minority
  // owner can disappear from the default majority-based record grouping.
  return doc.mixedRecords().some(({ counts }) => {
    const owners = [...counts.keys()];
    if (!owners.some(r => declared.has(r)) || !owners.some(r => selected.has(r))) return false;
    if (!partialTransfer) return true;
    // A native copy can preserve a conflict for later repair only when it
    // carries every component belonging to the affected records.
    return doc.fragments().some(f => f.some(id => counts.has(doc.atoms.get(id)?.rec)) && f.some(id => !included.has(id)));
  });
}

const divisor=(a,b)=>b?divisor(b,a%b):a;
// Decimal input is exact (e.g. 1.25); no approximation of a variable
// occupancy or of a repeating fraction. Convert by integer arithmetic.
function quantity(s){
  if(!/^(?:0|[1-9]\d?)(?:\.\d{1,4})?$/.test(s))return;
  const [a,b='']=s.split('.'),n=Number(a+b),d=10**b.length;
  if(n<=0||n>23*d)return;
  const f=divisor(n,d);
  return [n/f,d/f];
}
export function crystalRatio(value){
  const s=String(value).trim();
  if(!s||s.length>48)return;
  if(/^[1-9](?:\/[1-9]){1,3}$/.test(s))return s;
  const parts=s.split(/\s*[:：]\s*/).map(quantity);
  if(parts.length<2||parts.length>4||parts.some(v=>!v))return;
  const d=parts.reduce((m,[,b])=>m*b/divisor(m,b),1);
  const counts=parts.map(([a,b])=>a*(d/b)),g=counts.reduce(divisor);
  if(counts.some(n=>n/g>9)||counts.reduce((a,b)=>a+b)/g>12)return;
  return counts.map(n=>n/g).join('/');
}

export function parseSolvate(value) {
  if (typeof value !== 'string' || value.length > 120) return null;
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const terms = [];
  let hosts = 1;
  for (const field of value.split(';')) {
    const m = /^([a-z0-9,-]+) (\d+(?:\.\d+)?)(?:\/([2-9]|1\d|2[0-3]))?$/.exec(field.trim());
    if (!m) return null;
    const solvent = solventAliases.get(m[1]) || m[1];
    if (!SOLVENTS.has(solvent) || terms.some(t => t.solvent === solvent)) return null;
    const q=quantity(m[2]);
    if(!q||(m[3]&&m[2].includes('.')))return null;
    const [n,d]=m[3]?[q[0],Number(m[3])]:q;
    if(n>23||d>23)return null;
    if (gcd(n, d) !== 1) return null;
    hosts = hosts * d / gcd(hosts, d);
    terms.push({ solvent, n, d });
  }
  if (terms.length > 3) return null;
  terms.sort((a, b) => a.solvent.localeCompare(b.solvent, 'en'));
  const solvents = terms.map(({ solvent, n, d }) => ({ solvent, count: hosts * n / d }));
  return hosts + solvents.reduce((s, t) => s + t.count, 0) <= MAX_SOLVATE_COMPONENTS ? { hosts, solvents } : null;
}

// Different atom orders are common after an SDF or native round trip. Only
// collapse drawn copies of a formula unit after a full graph correspondence.
export function sameSolvateSpecies(a, b, bondKey) {
  if (a.at.length !== b.at.length || a.units !== b.units || a.unknownStereo !== b.unknownStereo) return false;
  const describe = (g, i) => {
    const v = g.at[i];
    return [v.el, v.h, v.charge, v.iso, v.rad, v.hiso?.[2] || 0, v.hiso?.[3] || 0,
      g.cipA.get(i) || '', v.nb.length].join(':');
  };
  const edge = (g, i, j) => {
    const e = g.at[i].nb.find(x => x.to === j);
    if (!e) return '';
    return [e.o, !!e.donates, g.cipB.get(bondKey(i, j)) || ''].join(':');
  };
  const labels = b.at.map((_, i) => describe(b, i));
  const pool = a.at.map((_, i) => {
    const key = describe(a, i);
    return labels.flatMap((candidate, j) => key === candidate ? [j] : []);
  });
  if (pool.some(p => !p.length)) return false;
  const order = [], left = new Set(a.at.keys());
  while (left.size) {
    const linked = i => a.at[i].nb.filter(x => !left.has(x.to)).length;
    const next = [...left].sort((i, j) => linked(j) - linked(i) || pool[i].length - pool[j].length)[0];
    order.push(next); left.delete(next);
  }
  const assigned = new Map(), used = new Set();
  let remaining = 60000;
  const match = depth => {
    if (depth === order.length) return true;
    const i = order[depth];
    for (const j of pool[i]) {
      if (--remaining < 0) return false;
      if (used.has(j) || [...assigned].some(([x,y]) => edge(a,i,x) !== edge(b,j,y))) continue;
      assigned.set(i,j); used.add(j);
      if (match(depth + 1)) return true;
      assigned.delete(i); used.delete(j);
    }
    return false;
  };
  return match(0);
}

export function recordSolvate(record) {
  const entries = record?.props?.filter(([key]) => isSolvateField(key)) || [];
  if (!entries.length) return null;
  if (entries.length !== 1) return 'invalid';
  const value = entries[0][1].trim().toLowerCase().replace(/\s+/g, ' ');
  return parseSolvate(value) ? value : 'invalid';
}
