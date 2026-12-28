// Verify the attachment and the complete molecule independently. A formula
// shortlists the library only. It cannot distinguish e.g. nPr and iPr.
import { tr } from './locale-core.js';
import { ABBR, abbrComposition, abbrMol, resolveAbbr } from './abbrev.js';
import { abbrCoords } from './abbrcoords.js';
import { cutSide } from './branch-edit.js';
import { graphicAtoms } from './graphics.js';
import { rdkitReady } from './rdkit.js';
import { viewIndex } from './perspective.js';
import { recordStale } from './identity.js';
import { readReaction } from './reaction-source.js';
import { documentMeasurements } from './worksheet-data.js';
import { contractGroup, nicknameFromAtoms, nickComposition, sameGroup, unverifiedGroup, verifiedSmiles } from './nicknames.js';

const protectedDrawing = () => Error(tr('收起后会丢失标注、样式或关联数据，已保留原结构。'));
const protectedStep = () => Error(tr('收起后会丢失反应映射或计量数据，已保留原结构。'));
const expansionLoss = () => Error(tr('展开后会丢失反应映射或计量数据，已保留原结构。'));
const stereoProblem = () => Error(tr('缩写不能保留所选基团的立体化学'));

// A label represents a chemical graph, not arbitrary objects or atom IDs.
// Refuse only the affected side. Unrelated steps on a plate are untouched.
function checkReferences(doc, {ids, attach, parent}, builtIn) {
  const lost = id => id !== attach && ids.has(id);
  const involved = id => ids.has(id);
  const anchor = doc.atoms.get(attach), link = doc.bondBetween(attach,parent);
  if (!anchor || !link || link.order !== 1) throw unverifiedGroup();
  if (link.a === attach && ['wedge','hashw'].includes(link.stereo) && builtIn) throw stereoProblem();
  if (link.cdBond || link.ends?.some(([id])=>id===attach)) throw protectedDrawing();
  for (const arrow of doc.arrows.values()) {
    for (const side of arrow.rxn || []) {
      const selected = side.filter(([id])=>ids.has(id));
      if (selected.length && (selected.length !== ids.size || selected.some(([,n])=>n))) throw protectedStep();
    }
  }
  for (const row of documentMeasurements(doc)) if (row.ids.some(involved)) throw protectedStep();
  if (doc.yieldLinks.some(r=>r.ids.some(involved))) throw protectedStep();
  for (const t of doc.texts.values()) if (lost(t.panelFor) || t.gen?.atoms.some(lost)) throw protectedDrawing();
  for (const g of doc.graphics.values()) if (graphicAtoms(g)?.some(lost)) throw protectedDrawing();
  if (doc.repeatUnits.some(r=>r.atoms.some(involved)) || doc.dataGroups.some(r=>r.atoms.some(involved))) throw protectedDrawing();
  const rules = doc.editRules;
  if (rules?.locks?.atoms?.some(involved) || rules?.pins?.some(lost)) throw protectedDrawing();
  const root = builtIn && abbrMol(builtIn)?.atoms[0];
  for (const id of ids) {
    const a = doc.atoms.get(id);
    const sameCount = id === attach && root?.bracket && root.hcount === 0 && a.hc === 0;
    if (a.mdlRelative || a.label || a.rad || (a.hc != null && !sameCount)) throw unverifiedGroup();
    if (a.lp || a.cshow || a.cdElements || a.rec !== anchor.rec || a.sid !== anchor.sid ||
        a.chk !== anchor.chk || a.cdAutoH != null || a.grp !== anchor.grp || a.mdlChiral !== anchor.mdlChiral ||
        (lost(id) && (a.color || a.hl))) throw protectedDrawing();
  }
  const check = doc.checks.get(anchor.chk);
  if (check?.focus?.some(lost) || check?.items.some(i=>i.source3d)) throw protectedDrawing();
  for (const b of doc.bondsWithin(ids)) {
    if (builtIn && b.stereo) throw stereoProblem();
    if (b.cdBond || b.ends || b.color || b.hl || b.sid !== anchor.sid || b.dbl !== 'auto' ||
        ['hash','dash','bold'].includes(b.stereo) || rules?.locks?.bonds?.includes(b.id)) throw protectedDrawing();
  }
}

// Numbered atoms may never be replaced with labels. The remaining zeroes in
// an imported reaction indicate side membership only. Retain that membership
// on the original anchor and add it back to every newly expanded child.
export function applyVerifiedContraction(doc, group, text, nick) {
  const affected = [];
  for (const arrow of doc.arrows.values()) {
    if (!arrow.rxn?.some(side=>side.some(([id])=>group.ids.has(id)))) continue;
    affected.push([arrow,arrow.rxn.map(side=>side.filter(([id])=>id===group.attach || !group.ids.has(id)))]);
  }
  contractGroup(doc,group,text,nick);
  for (const [arrow,next] of affected) {
    if (!readReaction(next,doc.atoms)) throw protectedStep();
    arrow.rxn=next;
  }
}

export function guardExpansion(doc, open) {
  const touched = id=>open.has(id);
  if (documentMeasurements(doc).some(r=>r.ids.some(touched)) || doc.yieldLinks.some(r=>r.ids.some(touched))) throw expansionLoss();
  const plans = [];
  for (const arrow of doc.arrows.values()) {
    if (!arrow.rxn?.some(side=>side.some(([id])=>open.has(id)))) continue;
    if (!readReaction(arrow.rxn,doc.atoms)) throw expansionLoss();
    plans.push(arrow);
  }
  return children=>{
    for (const arrow of plans) {
      const expanded=arrow.rxn.map(side=>side.flatMap(([id,n])=>children.has(id)
        ? children.get(id).map((atom,i)=>[atom,i===0?n:0]) : [[id,n]]));
      if (!readReaction(expanded,doc.atoms)) throw expansionLoss();
      arrow.rxn=expanded;
    }
  };
}

// The same path guards the preview, the old manual command, and the final
// confirmation. No mutation of the working document is needed for a probe.
export function contractionPreview(doc, group, text, nick = null) {
  const builtIn = nick ? null : resolveAbbr(text);
  if (!nick && !builtIn) throw unverifiedGroup();
  checkReferences(doc,group,builtIn);
  const match = sameGroup(doc,group,text,nick);
  if (match == null) throw unverifiedGroup();
  if (!match) {
    if (!nick) throw Error(tr('“{0}”是内置缩写，组成相同但结构与所选基团不同',text));
    throw stereoProblem();
  }
  const fragment = doc.fragmentOf(group.attach);
  const before = verifiedSmiles(doc, fragment);
  if (!before) throw unverifiedGroup();
  const preview = doc.clone();
  applyVerifiedContraction(preview,group,text,nick);
  const atom = preview.atoms.get(group.attach);
  if (!nick && (atom.nick || resolveAbbr(atom.label) !== resolveAbbr(text))) throw unverifiedGroup();
  const remaining = preview.fragmentOf(group.attach);
  const after = verifiedSmiles(preview,remaining);
  if (!after) throw unverifiedGroup();
  if (after !== before) throw stereoProblem();
  const owner = doc.fragmentRecord(fragment);
  if (owner !== preview.fragmentRecord(remaining)) throw protectedDrawing();
  const rec = doc.records.get(owner);
  if (rec && !recordStale(doc,rec) && recordStale(preview,preview.records.get(owner))) throw protectedDrawing();
  if (viewIndex(doc).has(group.attach) !== viewIndex(preview).has(group.attach)) throw protectedDrawing();
  return preview;
}

const signature = counts => JSON.stringify(Object.entries(counts).sort(([a],[b])=>a.localeCompare(b,'en')));
let byFormula;
function shortlist(def) {
  if (!byFormula) {
    byFormula = new Map();
    for (const ab of Object.values(ABBR)) {
      const coords = abbrCoords(ab);
      if (!coords || coords.atoms.length < 2) continue;
      const comp = abbrComposition(ab);
      if (comp.error) continue;
      const key = signature(comp.counts);
      if (!byFormula.has(key)) byFormula.set(key,[]);
      byFormula.get(key).push(ab.key);
    }
  }
  return byFormula.get(signature(nickComposition('x',def))) || [];
}

export function terminalAbbreviations(doc, bond) {
  if (!rdkitReady()) throw unverifiedGroup();
  if (!bond || bond.order !== 1) throw Error(tr('请选择连接末端基团的一根单键。'));
  const matches = [];
  let problem;
  for (const parent of [bond.a,bond.b]) {
    // cutSide rejects styled bonds for its rotation tool. Here it is only
    // a connectivity walk. The real bond, including its direction, stays.
    const side = cutSide(doc,{...bond,stereo:'',ends:null},parent);
    if (!side || side.atoms.length<2 || side.atoms.length>200) continue;
    const group = {ids:new Set(side.atoms),attach:side.start,parent,inside:true};
    if (side.atoms.some(id=>doc.atoms.get(id).label)) continue;
    try {
      const def = nicknameFromAtoms(doc,group.ids,group.attach,parent,{probeBuiltIn:true});
      if (!def) throw unverifiedGroup();
      for (const text of shortlist(def)) {
        const match = sameGroup(doc,group,text);
        if (match == null) throw unverifiedGroup();
        if (!match) continue;
        const preview = contractionPreview(doc,group,text);
        matches.push({group,text,preview});
      }
    } catch (e) { problem ??= e; }
  }
  if (!matches.length) throw problem || Error(tr('这根键两侧都没有匹配的内置缩写。可选中整个取代基，自定义缩写。'));
  return matches.sort((a,b)=>a.group.ids.size-b.group.ids.size);
}
