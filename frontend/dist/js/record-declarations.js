// Record-level chemical claims with no general encoding in plain SMILES/MOL.
// No local atom IDs or drawing coordinates are stored in these fields.
export const DECLARATION_FIELDS = {
  OPENDRAW_COCRYSTAL: '定比共晶，填按英文组分名排序的最简整数比，如 1/2',
  OPENDRAW_AXIAL_STEREO: '单一可核对的联芳轴构型，Ra 或 Sa',
  OPENDRAW_SPIN_MULTIPLICITY: '明确给定的自旋多重度，1 至 9',
  OPENDRAW_OCCUPANCY: '声明存在未定占位，填 variable',
  OPENDRAW_MULTICENTRE: '声明含桥联或 π 配位，填 mu、eta 或 mu+eta',
};
const interpret = key => String(key).trim().toUpperCase();
export const isDeclarationField = key => Object.hasOwn(DECLARATION_FIELDS,interpret(key));
export const declarationExportReason = '此记录含共晶、轴构型、自旋或多中心等声明。请保存原生文档或导出完整记录 SDF。';
export const declarationOwnershipReason = '该化学声明的结构跨越不同记录。请核对整条记录的归属。';

export function recordDeclaration(rec) {
  const fields = rec?.props?.filter(([k])=>isDeclarationField(k)) || [];
  if (!fields.length) return null;
  if (fields.length !== 1) return {invalid:true};
  const field = interpret(fields[0][0]), value = String(fields[0][1]).trim().toLowerCase();
  const patterns = {OPENDRAW_COCRYSTAL:/^[1-9](\/[1-9]){1,2}$/, OPENDRAW_AXIAL_STEREO:/^[rs]a$/,
    OPENDRAW_SPIN_MULTIPLICITY:/^[1-9]$/, OPENDRAW_OCCUPANCY:/^variable$/, OPENDRAW_MULTICENTRE:/^(?:mu|eta|mu\+eta)$/};
  return patterns[field].test(value) ? {field,value} : {invalid:true};
}

const cache = new WeakMap();
function index(doc) {
  let entry = cache.get(doc);
  if (entry?.version === doc.version) return entry;
  const byRec = new Map(), byAtom = new Map();
  for (const rec of doc.records.values()) {
    const claim = recordDeclaration(rec);
    if (claim) byRec.set(rec.id,{claim,atoms:[],mixed:false});
  }
  if (byRec.size) for (const frag of doc.fragments()) {
    const owners = new Set(frag.map(i=>doc.atoms.get(i).rec));
    const affected = [...owners].filter(r=>byRec.has(r));
    for (const r of affected) {
      const scope = byRec.get(r);
      scope.mixed ||= owners.size !== 1;
      for (const id of frag) scope.atoms.push(id);
      frag.forEach(i=>byAtom.set(i,scope));
    }
  }
  entry = {version:doc.version,byAtom};
  cache.set(doc,entry);
  return entry;
}
export function declaredScopes(doc, ids) {
  const {byAtom} = index(doc);
  if (!byAtom.size) return [];
  const scopes = new Set();
  for (const id of ids || doc.atoms.keys()) if (byAtom.has(id)) scopes.add(byAtom.get(id));
  return [...scopes];
}
export function requireFullDeclarations(doc,ids) {
  if (!index(doc).byAtom.size) return;
  const selected = ids instanceof Set ? ids : new Set(ids || doc.atoms.keys());
  for (const scope of declaredScopes(doc,selected)) {
    if (scope.mixed) throw Error(declarationOwnershipReason);
    if (!scope.atoms.every(id=>selected.has(id))) throw Error(declarationExportReason);
  }
}
export function declarationSignature(doc,ids) {
  const claims = declaredScopes(doc,ids).map(s=>s.mixed || s.claim.invalid ? 'invalid' : s.claim.field+'='+s.claim.value);
  return claims.length ? claims.sort().join(';') : null;
}
