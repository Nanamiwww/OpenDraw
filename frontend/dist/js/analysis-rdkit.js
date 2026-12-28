// Shared by an isolated worker and the Node tests. Atom numbers refer to
// the MOL file, not the canonical SMILES, which may reorder the structure.
import {propertyFields,propertyValues} from './aqueous.js';
export const fields=[
  ['CrippenClogP','cLogP',2],['tpsa','TPSA (Å²)',1],['NumHBD','HBD',0],
  ['NumHBA','HBA',0],['NumRotatableBonds','RotB',0],['NumRings','Rings',0],
  ['NumAromaticRings','Ar rings',0],['FractionCSP3','Fsp³',3],...propertyFields,
];

export function makeQuery(rd,mode,text) {
  if (!text || text.length>512 || /[^\x21-\x7e]|[|>]/.test(text)) return null;
  let q=null;
  try {
    if (mode==='SMARTS') q=rd.get_qmol(text);
    if (mode==='SMILES') q=rd.get_mol(text,JSON.stringify({removeHs:false}));
    if (q?.is_valid() && q.get_num_atoms()>0 && q.get_num_atoms()<=128) return q;
  } catch { /* report an invalid query regardless of the parser's message */ }
  try { q?.delete(); } catch { /* worker may have stopped */ }
  return null;
}

export function compute(rd,block,query=null,aqueous=null) {
  let mol=null;
  try {
    mol=rd.get_mol(block,JSON.stringify({removeHs:!query}));
    if (!mol?.is_valid()) return null;
    if (!query) {
      const descriptor=JSON.parse(mol.get_descriptors());
      if(aqueous)Object.assign(descriptor,propertyValues(mol,aqueous,descriptor));
      return Object.fromEntries(fields.map(([k])=>[k,Number.isFinite(descriptor[k])?descriptor[k]:null]));
    }
    const hits=JSON.parse(mol.get_substruct_matches(query));
    if (!Array.isArray(hits) || !hits.length) return {atoms:[],edges:[]};
    // This WASM binding stops at 1,000 matches without a truncation flag.
    // Even an exact count of 1,000 cannot establish a complete union.
    if (hits.length>=1000) return {limit:true};
    const bonds=JSON.parse(mol.get_json()).molecules[0].bonds;
    const atoms=new Set(), edges=new Set();
    for (const hit of hits) {
      for (const i of hit.atoms) atoms.add(i);
      for (const j of hit.bonds) edges.add(j);
    }
    return {atoms:[...atoms],edges:[...edges].map(i=>bonds[i].atoms)};
  } finally { mol?.delete(); }
}
