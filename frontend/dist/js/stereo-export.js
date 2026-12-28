import {tr} from './locale-core.js';
import {withMol} from './rdkit.js';

// Only explicit wedges that start at a potential tetrahedral carbon. An
// intentionally unspecified centre, equivalent ligands, a wide-end bond,
// and an enhanced stereo group do not by themselves contradict a drawing.
// Keep the H atoms so tag indices always refer to the written CTfile rows.
export function unreadableWedges(graph,molblock) {
  let starts;
  for(const b of graph.bonds){
    if(b.docBond==null||b.order!==1||(b.stereo!=='wedge'&&b.stereo!=='hashw'))continue;
    const atom=graph.atoms[b.a];
    if(atom?.el!=='C'||atom.docId==null||atom.mdlRelative)continue;
    (starts??=new Set()).add(b.a);
  }
  if(!starts)return [];
  return withMol(molblock,m=>{
    const labels=JSON.parse(m.get_stereo_tags()).CIP_atoms||[];
    return labels.filter(([i,t])=>starts.has(i)&&(t==='(?)'||t==='?')).map(([i])=>graph.atoms[i].docId);
  },{removeHs:false});
}

export const wedgeNote=()=>tr('楔键未能确定构型，请核对键角和方向');

// Structures in scope whose import noted enhanced stereo groups (AND / OR)
// this program did not keep, not yet marked checked, and that still carry one
// of those stereocentres with its wedge in scope: their wedges would be read as
// absolute configuration. (A part without those centres, or with the wedges
// removed, has nothing to misread.)
export function openStereoGroupChecks(doc, only, { includeChecked = false } = {}) {
  const inAtoms = only ? only.atoms : null;
  const inBonds = only ? only.bonds : null;
  const wedged = new Set();
  for (const b of doc.bonds.values()) {
    // (the narrow end is the centre; a wedge drawn the other way round counts too)
    if ((b.stereo === 'wedge' || b.stereo === 'hashw') && (!inBonds || inBonds.has(b.id))) { wedged.add(b.a); wedged.add(b.b); }
  }
  let n = 0;
  for (const ck of doc.checks.values()) {
    if ((!includeChecked && ck.done) || !ck.items.some((it) => it.kind === 'stereo-groups' && !it.retained)) continue;
    if ((ck.focus || []).some((id) => wedged.has(id) && doc.atoms.get(id)?.chk === ck.id && (!inAtoms || inAtoms.has(id)))) n++;
  }
  return n;
}
export const stereoGroupNote = (n) => tr('{0}导入时带有混合 / 相对构型分组，本程序未保留；当前结构输出会把楔键当作绝对构型。标为已核对不恢复这些分组。', n > 1 ? tr('{0} 个结构', n) : tr('有 1 个结构'));
