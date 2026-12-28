// Naming on the drawing: what the naming engine (naming.js) is given for a
// structure – built here, with RDKit for the CIP descriptors – and the Web
// Worker it runs in, so that a long naming can be stopped and never holds up
// the drawing.

import { buildGraph } from './io.js';
import {hasQuery,cdxQueryReason} from './cdx-details.js';
import { writeMolfile } from './molfile.js';
import { analyze, unlocatedAnchorReason } from './chem.js';
import { isNeutralBoronAdductBond } from './bond-valence.js';
import * as RDK from './rdkit.js';
import { NAMING_MAX_ATOMS } from './naming.js';
import { nucleosideComposition, nucleosideName } from './naming-nucleosides.js';
import { halometalateElements } from './naming-halometalates.js';
import { checkCoordinationHydrogenStereo, chelateResonanceOnly } from './naming-coordination.js';
import { isSolvateField, recordSolvate, conflictingSolvateRecord, solvateConflictReason, MAX_SOLVATE_COMPONENTS } from './solvate.js';
import { isPtGeometryField, recordPtGeometry, ptGeometryAt, touchesPtGeometry, geometryOwnershipReason } from './pt-geometry.js';
import { declaredScopes, isDeclarationField, recordDeclaration, declarationOwnershipReason } from './record-declarations.js';

const CHECK_LABEL = { 'nh-guess': 'N–H 位置为推断', 'rdkit-kekule': '芳香键由 RDKit 定域', '3d': '三维坐标转为平面', sgroups: '丢失了 S 基团', 'stereo-groups': '丢失了 AND / OR 立体分组' };

// the structures a selection names: each one it touches, whole
import {withRepeats} from './repeat-units.js';
export function namingTargets(doc, atomIds) {
  const seen = new Set();
  const out = [];
  for (const id of atomIds) {
    if (seen.has(id) || !doc.atoms.has(id)) continue;
    const f = doc.fragmentOf(id);
    f.forEach((x) => seen.add(x));
    out.push(f);
  }
  return out;
}

// The structures a selection names, as groups: a record of several
// structures (a salt or another multi-component entry – read from a file, or
// made with 合并为一条记录) is one group, named as one compound; any other
// structure is a group of its own. Structures are never put together by
// where they are drawn.
export function namingGroups(doc, atomIds) {
  const out = [];
  const recs = new Set();
  const targets=namingTargets(doc,atomIds);
  // A batch of SDF records otherwise scans the whole document once per row.
  const byRecord=targets.length>1 && doc.records.size
    ? new Map(doc.recordGroups().filter(g=>g.rec!=null).map(g=>[g.rec,g.frags])) : null;
  for (const f of targets) {
    const rec = doc.fragmentRecord(f);
    if (rec != null && doc.records.has(rec)) {
      const rf = byRecord?.get(rec) || doc.recordFragments(rec);
      if (rf.length > 1) {
        if (!recs.has(rec)) { recs.add(rec); out.push({ rec, frags: rf }); }
        continue;
      }
    }
    out.push({ rec: null, frags: [f] });
  }
  return out;
}
// Copy only this naming group, without chemistry perception, molfile
// conversion or RDKit. Unrelated drawing content and record text fields
// do not enter the worker; import-check facts and geometry are retained.
export function namingSnapshot(doc, group,{polymer=false}={}) {
  if (!group?.frags?.length) return { reason: '没有可命名的结构' };
  const repeat=withRepeats(doc,group.frags.flat());
  if(repeat&&(!polymer||group.frags.length!==1))return {reason:'请先将重复单元展开为确定的链长'};
  if (conflictingSolvateRecord(doc, group.frags.flat())) return { reason: solvateConflictReason };
  if (declaredScopes(doc, group.frags.flat()).some(s=>s.mixed)) return {reason:declarationOwnershipReason};
  if (group.frags.some(f => touchesPtGeometry(doc, f, true))) return { reason: geometryOwnershipReason };
  const limit = recordSolvate(doc.records.get(group.rec)) ? MAX_SOLVATE_COMPONENTS : 12;
  if (group.frags.length > limit) return { reason: `记录中的结构过多（超过 ${limit} 个），不作为一个化合物命名` };
  const ids = new Set(), atoms = [], bonds = [], bondIds = new Set(), checks = new Set(), recs = new Set(), styles = Object.create(null);
  const frags = [];
  for (const frag of group.frags) {
    let heavy = 0; const copy = [];
    for (const id of frag) {
      const a = doc.atoms.get(id);
      if (!a || ids.has(id)) return { reason: '名称对应的结构已改变，请重新生成' };
      if (a.el !== 'H' && ++heavy > NAMING_MAX_ATOMS) return { reason: `单个结构最多支持 ${NAMING_MAX_ATOMS} 个非氢原子` };
      ids.add(id); copy.push(id); atoms.push({ ...a });
      if (a.chk != null) checks.add(a.chk);
      if (a.rec != null) recs.add(a.rec);
      if (a.sid && doc.styles[a.sid]) styles[a.sid] = { ...doc.styles[a.sid] };
      for (const bid of doc.bondIdsOf(id)) bondIds.add(bid);
    }
    frags.push(copy);
  }
  for (const bid of bondIds) {
    const b = doc.bonds.get(bid);
    if (!b || !ids.has(b.a) || !ids.has(b.b)) return { reason: '名称对应的结构已改变，请重新生成' };
    bonds.push({ ...b });
  }
  const relativeIds = new Set(atoms.map(a => a.mdlRelative).filter(Boolean));
  if (relativeIds.size && [...doc.atoms.values()].some(a => relativeIds.has(a.mdlRelative) && !ids.has(a.id))) {
    return { reason: 'AND / OR 立体分组跨越了本次命名的结构' };
  }
  return { snapshot: {
    ...(repeat?{repeatUnits:doc.repeatUnits.filter(u=>u.atoms.some(i=>ids.has(i))).map(u=>({...u,atoms:[...u.atoms]}))}:{}),
    style: { ...doc.style }, styles, atoms, bonds,
    records: [...recs].filter(id=>doc.records.has(id)).map(id=>({id,name:'',props:doc.records.get(id).props.filter(([key]) => isSolvateField(key) || isPtGeometryField(key) || isDeclarationField(key))})),
    checks: [...checks].map(id=>doc.checks.get(id)).filter(Boolean).map(c=>({id:c.id,done:!!c.done,items:c.items.map(it=>({kind:it.kind,retained:it.retained}))})),
  }, group: { rec: group.rec ?? null, frags } };
}

// the engine input of a group: one structure, or the components of a record
import {isEta5} from './naming-metallocenes-r22.js';
export function namingInputGroup(doc, group, { biochemical = false } = {}) {
  if(withRepeats(doc,group.frags.flat()))return {reason:'请先将重复单元展开为确定的链长'};
  if (conflictingSolvateRecord(doc, group.frags.flat())) return { reason: solvateConflictReason };
  const rec = group.rec ?? doc.fragmentRecord(group.frags[0]);
  const solvate = recordSolvate(doc.records.get(rec));
  const claim = recordDeclaration(doc.records.get(rec));
  if (declaredScopes(doc,group.frags.flat()).some(s=>s.mixed)) return {reason:declarationOwnershipReason};
  if (claim && (claim.invalid || biochemical || solvate || recordPtGeometry(doc.records.get(rec))))
    return {reason:'共晶、构型或电子态声明无效，或所选命名方式不能完整表达多个声明。'};
  if (claim?.field === 'OPENDRAW_OCCUPANCY') return {reason:'记录声明占位不确定，不能给出确定的计量名称'};
  if (claim?.field === 'OPENDRAW_MULTICENTRE'&&claim.value!=='mu'&&!isEta5(claim)) return {reason:'已保留多中心或 π 配位声明；尚不能确定桥联端点或 η 配位原子组'};
  if(isEta5(claim)&&![2,3].includes(group.frags.length))
    return {reason:'η⁵ 声明需要一个二价金属和两个环戊二烯基负离子'};
  if (claim && ((claim.field === 'OPENDRAW_COCRYSTAL'||isEta5(claim)) !== (group.frags.length > 1)))
    return {reason:'共晶声明需要含多个组分的整条记录；构型或自旋声明只适用于单个完整结构。'};
  if (group.frags.some(f => touchesPtGeometry(doc, f, true))) return {reason: geometryOwnershipReason};
  if (recordPtGeometry(doc.records.get(rec)) && group.frags.filter(f => ptGeometryAt(doc,f[0])).length !== 1)
    return {reason: '配位几何声明必须对应一个完整配合物'};
  if (solvate === 'invalid') return { reason: '请在一个溶剂合物字段中填写相对每份主体的最简比例，例如 water 1/2 或 water 1; ethanol 1' };
  if (group.frags.length === 1) {
    if (solvate) return {reason:'溶剂合物须包含分别画出的主体和溶剂组分'};
    const result = namingInput(doc,group.frags[0],{biochemical});
    if (claim && result.input) result.input.declaration = claim;
    return result;
  }
  // Keep each ion and its charge. Only group a phosphate host with the
  // explicitly drawn counterions of this same, complete record.
  if (!claim && !solvate && !recordPtGeometry(doc.records.get(rec)) && doc.records.has(rec) &&
      group.frags.length<=5 && group.frags.filter(f=>f.length>1).length===1) {
    const ids=group.frags.flat(), host=group.frags.find(f=>f.length>1);
    if (host.some(id=>doc.atoms.get(id)?.el==='P') &&
        ids.every(id=>doc.atoms.get(id)?.rec===rec) &&
        [...doc.atoms.values()].filter(a=>a.rec===rec).length===ids.length) {
      const r=namingInput(doc,host,{record:true,biochemical:true});
      if (!r.input) return r;
      if (nucleosideComposition(r.input.atoms)?.q && nucleosideName(r.input,r.smiles)) {
        const components=[r.input];
        for (const f of group.frags.filter(f=>f!==host)) {
          const ion=namingInput(doc,f,{record:true,biochemical:true});
          if (!ion.input) return ion;
          if (ion.input.relativeConfiguration || ion.input.unknownStereo || ion.input.atoms.length!==1)
            return {reason:'无法确认核苷酸的反离子'};
          components.push(ion.input);
        }
        // A consumer of input alone must see the complete charged record.
        return {...r,input:{components},nucleotideSalt:true};
      }
    }
  }
  if (biochemical) {
    const unsupported={reason:'请在同一记录中绘制带电主体和配平的反离子。暂不支持此生化盐的组成'};
    if(solvate || recordPtGeometry(doc.records.get(rec)) || group.frags.length!==2 || !doc.records.has(rec) ||
       group.frags.flat().some(id=>doc.atoms.get(id)?.rec!==rec)) return unsupported;
    const singleton=group.frags.find(f=>f.length===1), host=group.frags.find(f=>f.length>1);
    if(!singleton||!host) return unsupported;
    const ion=namingInput(doc,singleton,{record:true,biochemical:true});
    if(!ion.input) return ion;
    const salt={'[Cl-]':'hydrochloride','[Na+]':'sodium'}[ion.smiles];
    if(!salt) return unsupported;
    return {...namingInput(doc,host,{record:true,biochemical:true}),biochemicalSalt:salt};
  }
  const limit = solvate ? MAX_SOLVATE_COMPONENTS : 12;
  if (group.frags.length > limit) return { reason: `记录中的结构过多（超过 ${limit} 个），不作为一个化合物命名` };
  const components = [];
  for (const f of group.frags) {
    const r = namingInput(doc, f, { record: true });
    if (!r.input) return r;
    components.push(r.input);
  }
  return { input: { components, ...(solvate ? { solvate } : {}), ...(claim ? {declaration:claim} : {}) } };
}

// A mirror-equivalent *ring* pair still has an identifiable cis/trans
// relationship (CCS §7.5.1). Use bond order around the two tetrahedra,
// never the R/S letters themselves. Both centres must be CH on the same
// isolated saturated carbocycle, with one external arm per centre.
function ringPairRelationship(mb,ids){
  return RDK.withMol(mb,m=>{
    const j=JSON.parse(m.get_json()),g=j.molecules[0];
    const rings=g.extensions?.find(e=>e.name==='rdkitRepresentation')?.atomRings;
    if(rings?.length!==1||!ids.every(i=>rings[0].includes(i)))return null;
    const ring=rings[0],faces=[];
    for(const [p,i] of ring.entries()){
      const a=g.atoms[i],bonds=g.bonds.filter(b=>b.atoms.includes(i));
      if((a.z??j.defaults?.atom?.z)!==6||a.isotope||a.chg||bonds.some(b=>(b.bo??1)!==1))return null;
      if(!ids.includes(i)){if(bonds.length!==2)return null;continue;}
      if(bonds.length!==3||a.impHs!==1||!['cw','ccw'].includes(a.stereo))return null;
      const ns=bonds.map(b=>b.atoms.find(k=>k!==i)),prev=ring[(p+ring.length-1)%ring.length],next=ring[(p+1)%ring.length];
      if(!ns.includes(prev)||!ns.includes(next))return null;
      faces.push((a.stereo==='cw')===(ns[(ns.indexOf(prev)+1)%3]===next));
    }
    return faces.length===2?(faces[0]===faces[1]?'cis':'trans'):null;
  },{removeHs:false});
}

// The engine's input for one structure (atom ids of one fragment), or the
// reason it is not named: what the drawing knows that the graph alone does
// not (valence errors, records of several structures, import checks).
// opts.record: a component of a record (named with the others).
export function namingInput(doc, frag, opts = {}) {
  if(hasQuery(doc,frag))return {reason:cdxQueryReason};
  if(withRepeats(doc,frag))
    return {reason:'请先将重复单元展开为确定的链长'};
  const ptGeometry = ptGeometryAt(doc, frag[0]);
  if (ptGeometry === 'mixed') return { reason: geometryOwnershipReason };
  if (ptGeometry === 'invalid') return { reason: '配位几何字段须唯一，且字段值须与构型相符' };
  const grouped = frag.filter(id => doc.atoms.get(id)?.mdlRelative);
  const groupId = grouped.length ? doc.atoms.get(grouped[0]).mdlRelative : 0;
  const groupReason = '该 AND / OR 立体分组暂不能给出完整的相对构型名称';
  // A single intact OR group can use rel- or starred descriptors.
  // An AND group does not assert a 1:1 ratio. Never infer rac- from it.
  if (grouped.length && (groupId > 0 || opts.record || grouped.length < 2 ||
      grouped.some(id => doc.atoms.get(id).mdlRelative !== groupId) ||
      [...doc.atoms.values()].some(a => a.mdlRelative === groupId && !grouped.includes(a.id)))) return { reason: groupReason };
  const an = analyze(doc);
  if (frag.some(id => an.info.get(id)?.unlocated)) return { reason: unlocatedAnchorReason };
  if (frag.some((id) => an.info.get(id)?.err)) return { reason: '存在价态错误。请核对键级、氢数和形式电荷' };
  if (!opts.record) {
    const recs = new Set(frag.map((id) => doc.atoms.get(id)?.rec).filter((r) => r != null && doc.records.has(r)));
    for (const r of recs) if (doc.recordFragments(r).length > 1) return { reason: '此结构属于多组分记录。请选中整条记录后命名' };
  }
  const chks = new Set(frag.map((id) => doc.atoms.get(id)?.chk).filter((c) => c != null));
  for (const c of chks) {
    const ck = doc.checks.get(c);
    if (!ck) continue;
    // a lost AND / OR grouping is not restored by marking it checked
    if (ck.items.some((it) => it.kind === 'stereo-groups' && !it.retained)) return { reason: '导入时丢失了混合 / 相对立体分组（AND / OR），不能给出确定的名称' };
    const pending = ck.items.filter(it => !it.retained);
    if (!ck.done && pending.length) return { code:'pending-import', reason: `导入检查尚未核对（${pending.map((it) => CHECK_LABEL[it.kind] || it.kind).join('、')}），请在“结构 → 导入检查”中查看` };
  }
  if (!RDK.rdkitReady()) return { reason: '化学引擎正在加载，请稍后重试', retry: true };
  const g = buildGraph(doc, frag);
  // RDKit's neutral boron valence does not include a fourth bond to a
  // neutral lone-pair donor. Use the same graph's explicit Lewis charge form for
  // descriptor assignment. Native documents and V3000 retain the arrow.
  const arrows = g.bonds.filter(b=>b.order===9);
  if (arrows.length===1 && isNeutralBoronAdductBond(arrows[0],g.atoms[arrows[0].a],g.atoms[arrows[0].b])) {
    const bond=arrows[0];
    g.atoms[bond.a].charge=1;
    g.atoms[bond.b].charge=-1;
    bond.order=1;
  }
  const chelateResonance = chelateResonanceOnly(g);
  if ((halometalateElements(g.atoms) || g.bonds.some(b => b.order === 9)) && (g.atoms.some(a => a.mdlChiral || a.mdlRelative) || (!chelateResonance && g.bonds.some(b => b.stereo)) ||
      [...chks].some(id => doc.checks.get(id)?.items.some(it => it.kind === '3d'))))
    return { reason: '配离子带有立体标注或三维投影，尚不能核对其几何构型' };
  // Ask RDKit for the descriptors of the drawn representative, retaining
  // the group separately. The drawing and its export graph stay intact.
  if (groupId) for (const a of g.atoms) delete a.mdlRelative;
  if (g.atoms.some((a) => a.dummy)) return { reason: '含 R 基、未知标签或无法展开的缩写' };
  // (the engine's own size limit, before RDKit's CIP labelling: that is the
  // costly part on large structures with many stereocentres)
  const heavy = g.atoms.filter((a) => a.el !== 'H').length;
  if (heavy > NAMING_MAX_ATOMS) return { reason: `单个结构含 ${heavy} 个非氢原子，超出 ${NAMING_MAX_ATOMS} 个的命名上限` };
  const cum = cumulene(g);
  if (cum) return { reason: cum };
  const mb = writeMolfile(g, { bondLength: doc.style.bondLength });
  if (RDK.tooLarge(mb)) return { reason: '结构过大' };
  const st = checkCoordinationHydrogenStereo(g,RDK.stereoTags(mb),
    plain => RDK.stereoTags(writeMolfile(plain,{bondLength:doc.style.bondLength})));
  if (!st) return { reason: '无法解析此结构的立体信息' };
  // A definite wedge at a possible tetrahedral centre must have a readable
  // descriptor. Ordinary unassigned centres and decorative/nonstereogenic
  // wedges do not trigger this, and no "unspecified" count is shown.
  const labels = new Map(st.atoms);
  if (g.bonds.some(b => (b.stereo === 'wedge' || b.stereo === 'hashw') &&
      labels.has(b.a) && !/^(?:[RSrs]|\([RSrs]\))$/.test(labels.get(b.a)))) {
    return { reason: '已画出的楔形键无法确定构型，请调整相邻键的位置后再命名', code: 'unreadable-wedge' };
  }
  // a wedge on an atom RDKit sees as no stereocentre (not even a possible
  // one) and that has a double bond: drawn to give an axis (a biaryl
  // atropisomer and the like), or an axis RDKit gives P or M: no descriptor of
  // an axis is in the naming rules, and a name would silently leave it out
  const centre = new Set(st.atoms.map(([i]) => i));
  const multi = new Set();
  for (const b of g.bonds) if (b.order === 2 || b.order === 3) { multi.add(b.a); multi.add(b.b); }
  if (st.bonds.some((b) => /[PM]/i.test(b[2])) || g.bonds.some((b) => (b.stereo === 'wedge' || b.stereo === 'hashw') && !centre.has(b.a) && multi.has(b.a))) return { reason: '含画在双键或芳环原子上的楔形键（如联芳基的轴手性），这类立体信息当前规则无法表示，不命名' };
  const units0 = chelateResonance ? st.atoms.length + st.bonds.length : unitCount(doc, g, st);
  if (units0 == null) return { reason: '无法解析此结构的立体信息' };
  // (an allene with two different groups at each end is axially chiral:
  // RDKit counts no unit for it; drawn plainly, its configuration is open)
  const units = units0 + alleneAxes(g);
  let equivalentRingPair=null;
  if (groupId) {
    const members = new Set(grouped);
    if (units !== st.atoms.length+st.bonds.length ||
        st.atoms.filter(([i])=>members.has(g.atoms[i]?.docId)).length!==members.size ||
        g.bonds.some(b=>b.stereo==='wavy'||b.stereo==='either') ||
        st.atoms.some(([,d])=>!/^\(?[RSrs]\)?$/.test(d)) ||
        st.bonds.some(([,,d])=>!/^\(?[EZ]\)?$/.test(d))) return { reason: groupReason };
    // A meso drawing and its mirror coincide and cannot identify a pair
    // of enantiomers. Verify the distinction on actual molecular graphs.
    const mirror = { ...g, bonds: g.bonds.map(b => !members.has(g.atoms[b.a]?.docId) ? b :
      b.stereo === 'wedge' ? { ...b, stereo: 'hashw' } : b.stereo === 'hashw' ? { ...b, stereo: 'wedge' } : b) };
    const alt = writeMolfile(mirror,{bondLength:doc.style.bondLength});
    const first=RDK.canonicalSmiles(mb),second=RDK.canonicalSmiles(alt),changed=RDK.stereoTags(alt);
    if(first && first===second && st.atoms.length===2 && members.size===2 && !st.bonds.length)
      equivalentRingPair=ringPairRelationship(mb,st.atoms.map(([i])=>i));
    if (!first || !second || first===second&&!equivalentRingPair || !changed || changed.atoms.length!==st.atoms.length ||
        JSON.stringify(changed.bonds)!==JSON.stringify(st.bonds)) return { reason: groupReason };
    const labels2=new Map(changed.atoms);
    for(const [i,d] of st.atoms) {
      if(/[rs]/.test(d)&&!equivalentRingPair)return {reason:groupReason};
      const expect=members.has(g.atoms[i].docId)?d.replace(/[RS]/,l=>l==='R'?'S':'R'):d;
      if(labels2.get(i)!==expect)return {reason:groupReason};
    }
  }
  return {
    ...(opts.biochemical || nucleosideComposition(g.atoms) ||
      (g.atoms.length>=16 && st.atoms.length>=4 && g.atoms.filter(a=>a.el==='O').length>=7 &&
        g.atoms.every(a=>a.el==='C'||a.el==='O')) ? { smiles: RDK.canonicalSmiles(mb) } : {}),
    input: {
      atoms: g.atoms.map((a) => ({ el: a.el, h: a.h || 0, charge: a.charge || 0, iso: a.iso || 0, rad: a.rad || 0, ...(groupId && grouped.includes(a.docId)?{relativeSite:true}:{}), origin: { docId: a.docId ?? null } })),
      bonds: g.bonds.map((b) => ({ a: b.a, b: b.b, order: b.order })),
      cip: { atoms: st.atoms, bonds: st.bonds },
      unknownStereo: !chelateResonance && g.bonds.some((b) => b.stereo === 'wavy' || b.stereo === 'either'),
      ...(chelateResonance ? { chelateResonance:true } : {}),
      stereoUnits: units,
      ...(ptGeometry ? { squarePlanar: ptGeometry } : {}),
      ...(groupId ? { relativeConfiguration: true } : {}),
      ...(equivalentRingPair?{equivalentRingPair}:{}),
    },
  };
}

// How many stereogenic units a structure has, configuration given or not:
// the same drawing with crossed double bonds and wavy bonds as plain ones
// (RDKit labels neither; drawn plainly, a real unit gets a label or '?', and
// a crossed =CH2 or a wavy bond off a centre gets none). null: not readable.
function unitCount(doc, g, st) {
  let units = st.atoms.length + st.bonds.length;
  if (g.bonds.some((b) => b.stereo === 'wavy' || b.stereo === 'either')) {
    const plain = { ...g, bonds: g.bonds.map((b) => (b.stereo === 'wavy' || b.stereo === 'either' ? { ...b, stereo: '' } : b)) };
    const st2 = RDK.stereoTags(writeMolfile(plain, { bondLength: doc.style.bondLength }));
    if (!st2) return null;
    units = Math.max(units, st2.atoms.length + st2.bonds.length);
  }
  return units;
}

// The same count for the structure of some atoms (whole fragments), for a
// name made under an older rule revision (identity.js nameStale); null when
// it cannot be told (RDKit not loaded, labels, too large).
export function stereoUnitCount(doc, ids) {
  if (!RDK.rdkitReady() || !ids.length) return null;
  const g = buildGraph(doc, ids);
  if (g.atoms.some((a) => a.dummy) || g.atoms.filter((a) => a.el !== 'H').length > NAMING_MAX_ATOMS) return null;
  const mb = writeMolfile(g, { bondLength: doc.style.bondLength });
  if (RDK.tooLarge(mb)) return null;
  const st = RDK.stereoTags(mb);
  return st ? unitCount(doc, g, st) : null;
}

// Cumulated double bonds whose configuration the drawing gives but RDKit's
// CIP labels do not (it labels neither): three or more in a row with
// substituents at both ends (E / Z, as hexa-2,3,4-triene drawn), or two (an
// allene) with a wedge at an end (axial chirality). The reason, or null.
function cumulene(g) {
  const dbl = g.atoms.map(() => []);
  for (const b of g.bonds) if (b.order === 2) { dbl[b.a].push(b.b); dbl[b.b].push(b.a); }
  const nbrs = g.atoms.map(() => []);
  for (const b of g.bonds) { nbrs[b.a].push(b); nbrs[b.b].push(b); }
  const seen = new Set();
  for (let c = 0; c < g.atoms.length; c++) {
    if (dbl[c].length !== 2 || seen.has(c)) continue;
    // the whole run of cumulated double bonds through c, end to end
    const run = [c];
    seen.add(c);
    const ends = [];
    for (const first of dbl[c]) {
      let prev = c, cur = first;
      while (dbl[cur].length === 2 && !seen.has(cur)) { seen.add(cur); run.push(cur); const nx = dbl[cur].find((x) => x !== prev); prev = cur; cur = nx; }
      ends.push([cur, prev]);
    }
    const k = run.length + 1; // double bonds in the run
    // an end with something other than two hydrogens on it
    const subst = ([e, inner]) => nbrs[e].filter((b) => (b.a === e ? b.b : b.a) !== inner).length + (g.atoms[e].h || 0) === 2 && (g.atoms[e].h || 0) < 2;
    if (!ends.every(subst)) continue;
    if (k % 2 === 1) return '含三个及以上相连的累积双键（顺反由画法决定），当前规则暂不支持';
    const wedged = ends.some(([e]) => nbrs[e].some((b) => b.stereo === 'wedge' || b.stereo === 'hashw'));
    if (wedged) return '含用楔形键表示轴手性的累积二烯，当前规则暂不支持';
  }
  return null;
}

// Allenes R(R′)C=C=C(R″)R‴ with two different groups at each end (an axis
// of chirality): how many. The groups are compared by a small neighbourhood
// code (element, hydrogens, bonds, three spheres out) – a note only (the
// name has no descriptor for them either way).
function alleneAxes(g) {
  const nb = g.atoms.map(() => []);
  for (const b of g.bonds) { nb[b.a].push({ to: b.b, o: b.order }); nb[b.b].push({ to: b.a, o: b.order }); }
  const code = (i, from, d) => {
    const a = g.atoms[i];
    const own = `${a.el}${a.charge || 0}h${a.h || 0}`;
    if (d === 0) return own;
    return own + '(' + nb[i].filter((x) => x.to !== from).map((x) => x.o + code(x.to, i, d - 1)).sort().join(',') + ')';
  };
  const diff = (e, inner) => {
    const subs = nb[e].filter((x) => x.to !== inner);
    const h = g.atoms[e].h || 0;
    if (subs.length + h !== 2 || h === 2) return false;
    if (h === 1) return true;
    return code(subs[0].to, e, 3) !== code(subs[1].to, e, 3);
  };
  let n = 0;
  for (let c = 0; c < g.atoms.length; c++) {
    const d = nb[c].filter((x) => x.o === 2);
    if (d.length !== 2 || nb[c].length !== 2) continue;
    const [p, q] = d.map((x) => x.to);
    // exactly two cumulated double bonds (p=c=q, p and q not cumulated further)
    if (nb[p].filter((x) => x.o === 2).length !== 1 || nb[q].filter((x) => x.o === 2).length !== 1) continue;
    if (diff(p, c) && diff(q, c)) n++;
  }
  return n;
}

// Preparation, RDKit startup/CIP and naming share one external timeout.
// Failed workers refuse recoverably; there is no synchronous main-thread
// fallback for either CIP or the naming engine.
export class Namer {
  constructor(timeout = 10000) { this.timeout = timeout; this.worker = null; this.seq = 0; this.waiting = new Map(); this.broken = false; }

  start() {
    if (this.worker || this.broken || typeof globalThis.Worker === 'undefined') return this.worker;
    try {
      this.worker = new globalThis.Worker(new URL('./naming-worker.js', import.meta.url));
      const source = this.worker;
      this.worker.onmessage = (e) => {
        if (this.worker !== source) return;
        const { id, res } = e.data || {};
        const w = this.waiting.get(id);
        if (!w) return; // (late: given up already)
        if (res?.error && res?.retry) { this.fallback('命名组件运行失败，请重试'); return; }
        this.waiting.delete(id);
        clearTimeout(w.timer);
        w.resolve(res);
      };
      this.worker.onerror = (e) => { e?.preventDefault?.(); if (this.worker === source) this.fallback(); };
      this.worker.onmessageerror = () => { if (this.worker === source) this.fallback(); };
    } catch {
      this.broken = true;
      this.worker = null;
    }
    return this.worker;
  }

  fallback(reason = '命名组件加载失败，请重试') {
    try { this.worker?.terminate(); } catch { /* gone */ }
    this.worker = null;
    this.broken = true;
    for (const [id, w] of this.waiting) { clearTimeout(w.timer); this.waiting.delete(id); w.resolve({ ok: false, reason, retry: true, error: true }); }
  }

  retry() { if (!this.waiting.size) this.broken = false; }

  // every request still waiting gets `reason`; the next request starts a new worker
  stop(reason = '已取消') {
    try { this.worker?.terminate(); } catch { /* gone */ }
    this.worker = null;
    this.broken = false;
    for (const [id, w] of this.waiting) { clearTimeout(w.timer); w.resolve({ ok: false, reason, stopped: true }); this.waiting.delete(id); }
  }

  name(input, lang) {
    return this.request({ input, lang });
  }

  nameGroup(doc, group, lang, { biochemical = false } = {}) {
    const began = Date.now(), prepared = namingSnapshot(doc, group,{polymer:!biochemical});
    if (!prepared.snapshot) return Promise.resolve({ ok: false, reason: prepared.reason });
    return this.request({ ...prepared, lang, prepare: true, biochemical }, began);
  }

  request(payload, began = Date.now()) {
    const w = this.start();
    if (!w) return Promise.resolve({ ok: false, reason: '命名组件无法启动，请重试', retry: true, error: true });
    const id = ++this.seq;
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.stop('命名超时，已停止计算'), Math.max(0,this.timeout-(Date.now()-began)));
      this.waiting.set(id, { resolve, timer });
      try { w.postMessage({ id, ...payload }); } catch { this.fallback(); }
    });
  }
}
