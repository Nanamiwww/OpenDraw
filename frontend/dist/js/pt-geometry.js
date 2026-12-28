import { tr } from './locale-core.js';
// A whole-record declaration for square-planar Pt(II) MA2B2. Naming
// verifies the metal and four ligands before using the supplied geometry.
export const PT_GEOMETRY_FIELD = 'OPENDRAW_PT_GEOMETRY';
export const COORD_GEOMETRY_FIELD = 'OPENDRAW_COORD_GEOMETRY';
export const isPtGeometryField = key => [PT_GEOMETRY_FIELD,COORD_GEOMETRY_FIELD].includes(String(key).trim().toUpperCase());
const geometryCentres = new Set(['Ni','Co','Fe','Ru','Cr','Cu','Zn','Pt','Pd','Ag','Ir','Rh','Os','Mn','Au','Cd','Hg','Sc','Ti','V','Zr','Hf','Y',
  'La','Ce','Pr','Nd','Sm','Eu','Gd','Tb','Dy','Ho','Er','Tm','Yb','Lu']);
export const isGeometryCentre = atom => geometryCentres.has(atom.el);
export const coordOptions = ['square-cis','square-trans','oct-cis','oct-trans','fac','mer','delta','lambda',
  'fac-delta','fac-lambda','mer-delta','mer-lambda'];
export const geometryMark = value => ({'fac-delta':'fac-Δ','fac-lambda':'fac-Λ','mer-delta':'mer-Δ','mer-lambda':'mer-Λ','square-cis':'cis','square-trans':'trans','oct-cis':'cis','oct-trans':'trans',fac:'fac',mer:'mer',delta:'Δ',lambda:'Λ',cis:'cis',trans:'trans'})[value] || '';
export const geometryExportReason = '此结构含配位几何声明。请使用原生文件或按完整记录导出 SDF，以保留顺反构型或其他显式构型。';
export const geometryOwnershipReason = '配合物的原子来自不同记录，或一条几何声明涉及多个金属中心。请核对每个配合物的记录归属与几何字段。';

export function recordPtGeometry(record) {
  const fields = record?.props?.filter(([key]) => isPtGeometryField(key)) || [];
  if (!fields.length) return null;
  if (typeof fields[0][1] !== 'string') return 'invalid';
  const value = fields[0][1].trim().toLowerCase();
  const values = String(fields[0][0]).trim().toUpperCase()===PT_GEOMETRY_FIELD ? ['cis','trans'] :
    coordOptions;
  return fields.length === 1 && values.includes(value) ? value : 'invalid';
}

// Geometry belongs to the whole connected complex. The record with a
// majority of the atoms, or the record of Pt alone, cannot decide it.
const cache = new WeakMap();
function declarations(doc) {
  let v = cache.get(doc);
  if (v?.version === doc.version) return v;
  const fields = new Map();
  for (const rec of doc.records.values()) {
    const value = recordPtGeometry(rec);
    if (value) fields.set(rec.id, value);
  }
  // An SDF field can accompany disconnected solvent or counterions. Locate
  // the actual Pt-bearing components for every record that declares it.
  const centres = new Map(), visited = new Set();
  if (fields.size) for (const atom of doc.atoms.values()) {
    if (!isGeometryCentre(atom) || visited.has(atom.id) || (atom.el !== 'Pt' && !doc.bondIdsOf(atom.id).some(id=>doc.bonds.get(id).order===9))) continue;
    const fragment = doc.fragmentOf(atom.id), owners = new Set();
    let nPt = 0;
    for (const id of fragment) {
      const a = doc.atoms.get(id);
      visited.add(id);
      owners.add(a.rec ?? null);
      if (isGeometryCentre(a)) nPt++;
    }
    for (const owner of owners) if (fields.has(owner)) {
      if (!centres.has(owner)) centres.set(owner, []);
      centres.get(owner).push({fragment, nPt});
    }
  }
  v = {version:doc.version, fields, centres, byAtom:new Map()};
  cache.set(doc, v);
  return v;
}

export function ptGeometryAt(doc, id) {
  const {fields, centres, byAtom} = declarations(doc);
  if (!fields.size || !doc.atoms.has(id)) return null;
  if (byAtom.has(id)) return byAtom.get(id);
  const fragment = doc.fragmentOf(id);
  const owners = new Set(fragment.map(i => doc.atoms.get(i).rec ?? null));
  const relevant = [...owners].filter(r => fields.has(r));
  const scopes = centres.get(relevant[0]) || [];
  let value = null;
  if (relevant.length) {
    if (owners.size !== 1 || scopes.length > 1 || scopes[0]?.nPt > 1) value = 'mixed';
    else if (!scopes.length || scopes[0].fragment.includes(id)) value = fields.get(relevant[0]);
  }
  for (const i of fragment) byAtom.set(i, value);
  return value;
}

export function touchesPtGeometry(doc, atomIds, onlyMixed = false) {
  if (!declarations(doc).fields.size) return false;
  for (const id of atomIds || doc.atoms.keys()) {
    const value = ptGeometryAt(doc, id);
    if (onlyMixed ? value === 'mixed' : !!value) return true;
  }
  return false;
}

// Keeping only part of a complex, or only one of several possible Pt
// targets, would change what its declaration means. Solvent alone has
// no Pt declaration to carry. Native fragments preserve all raw owners.
export function copiedPtDeclarations(doc, selected) {
  const keep = new Map();
  for (const [rec, scopes] of declarations(doc).centres) {
    const touched = scopes.some(({fragment}) => fragment.some(id => selected.has(id)));
    if (touched && !scopes.every(({fragment}) => fragment.every(id => selected.has(id)))) {
      const legacy=doc.records.get(rec)?.props?.some(([key])=>String(key).trim().toUpperCase()===PT_GEOMETRY_FIELD);
      throw new Error(legacy?tr('请选中几何声明涉及的完整铂配合物，再复制或剪切。'):tr('请选中几何声明涉及的完整配合物，再复制或剪切。'));
    }
    keep.set(rec, touched);
  }
  return keep;
}
