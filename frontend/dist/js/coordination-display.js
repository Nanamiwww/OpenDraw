// Decide what may be printed into an image using the same ligand, charge,
// direction and geometry checks as the coordination naming engine. Keep the
// raw declaration in the document even when an edit temporarily invalidates it.
import { buildGraph } from './io.js';
import { dativeComplex, chelateResonanceOnly } from './naming-coordination.js';
import { geometryMark, ptGeometryAt } from './pt-geometry.js';
import { isDeclarationField } from './record-declarations.js';

const cache = new WeakMap();
function checkedMark(doc, atom, fragment, value, analysis) {
  const record=doc.records.get(atom.rec);
  if(record?.props.some(([key])=>isDeclarationField(key))) return '';
  if(fragment.some(id=>{
    const a=doc.atoms.get(id), check=doc.checks.get(a.chk);
    return analysis.info.get(id)?.err || a.mdlRelative || a.mdlChiral ||
      check?.items.some(it=>it.kind==='3d'||(it.kind==='stereo-groups'&&!it.retained)||(!check.done&&!it.retained));
  })) return '';
  const g=buildGraph(doc,fragment);
  if(g.warnings.length || (g.bonds.some(b=>b.stereo) && !chelateResonanceOnly(g))) return '';
  // Fold ordinary explicitly drawn hydrogens. Isotopic H and all unsupported
  // stereochemistry must remain visible as limitations, not green-lit marks.
  const map=new Map(), at=[];
  for(const [i,a] of g.atoms.entries()) if(a.el!=='H') {
    map.set(i,at.length); at.push({...a,hiso:{},nb:[]});
  }
  const hydrogens=new Set();
  for(const b of g.bonds) {
    const i=map.get(b.a),j=map.get(b.b);
    if(i==null || j==null) {
      if(i==null && j==null) return '';
      const h=i==null?b.a:b.b, atom=g.atoms[h];
      if(b.order!==1 || atom.iso || atom.rad || atom.charge || hydrogens.has(h)) return '';
      hydrogens.add(h);at[i??j].h++;
    } else {
      at[i].nb.push({to:j,o:b.order,donates:b.order===9});
      at[j].nb.push({to:i,o:b.order});
    }
  }
  const declined={};
  try {
    return dativeComplex({at,squarePlanar:value},()=>{throw declined;}) ? geometryMark(value) : '';
  } catch(error) {
    if(error!==declined) throw error;
    return '';
  }
}

export function printableGeometry(doc,atom,analysis,only) {
  const value=ptGeometryAt(doc,atom.id);
  if(!geometryMark(value)) return '';
  let state=cache.get(doc);
  if(!state || state.version!==doc.version) {
    state={version:doc.version,atoms:new Map()};cache.set(doc,state);
  }
  if(!state.atoms.has(atom.id)) {
    const fragment=doc.fragmentOf(atom.id);
    state.atoms.set(atom.id,{fragment,mark:checkedMark(doc,atom,fragment,value,analysis)});
  }
  const {fragment,mark}=state.atoms.get(atom.id);
  if(only && (!fragment.every(id=>only.atoms.has(id)) ||
      !doc.bondsWithin(new Set(fragment)).every(b=>only.bonds.has(b.id)))) return '';
  return mark;
}
