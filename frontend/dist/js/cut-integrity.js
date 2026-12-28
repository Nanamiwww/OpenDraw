// A clipboard fragment describes what can travel. It cannot tell us which
// references a deletion at the source would break. Plan that deletion once,
// without editing the selection, opening a history step or cloning spectra.
import {tr,listSep} from './locale-core.js';
import {referenceSets,sameEditValue} from './edit-rules.js';
import {graphicAtoms,ringIntact} from './graphics.js';

export const implicitCarbon=a=>a.el==='C'&&!a.label&&!a.charge&&!a.iso&&!a.cshow&&!a.rad;

export function selectionDeletion(doc,selection){
  // A selected bond exports both endpoints, but does not delete an endpoint
  // unless it was selected itself or becomes an isolated implicit carbon.
  const selected=referenceSets(selection),gone=referenceSets(selected);
  for(const id of selected.atoms)for(const b of doc.bondIdsOf(id))gone.bonds.add(b);
  const changed=new Set(selected.atoms);
  for(const id of gone.bonds){
    const b=doc.bonds.get(id);
    if(b){changed.add(b.a);changed.add(b.b);}
  }
  for(const id of changed){
    const a=doc.atoms.get(id);
    if(a&&implicitCarbon(a)&&doc.bondIdsOf(id).every(b=>gone.bonds.has(b)))gone.atoms.add(id);
  }
  if(changed.size)for(const g of doc.graphics.values()){
    if(graphicAtoms(g)?.some(id=>gone.atoms.has(id))||
       g.kind==='ring'&&ringIntact(doc,g)&&g.atoms.some((id,i)=>
         gone.bonds.has(doc.bondBetween(id,g.atoms[(i+1)%g.atoms.length]).id)))gone.graphics.add(g.id);
  }
  return {selected,gone,changed};
}

const hits=(ids,set)=>ids?.some(id=>set.has(id));
function byId(list){
  const index=new Map();
  for(const item of list)index.set(item.id,item);
  return index;
}
const touches=(refs,gone,changed)=>refs&&Object.keys(gone).some(k=>hits(refs[k],k==='atoms'?changed:gone[k]));
const involves=(rxn,ids)=>rxn?.some(side=>side.some(([id])=>ids.has(id)));

// Labels, maps, repeat units and groups can travel *together*. Document-only
// data and its original IDs cannot. Never infer a replacement from matching
// text, the same formula, a drawing position or a subsequently pasted ID.
export function cutProblem(doc,history,{gone,changed},fragment){
  const rules=doc.editRules;
  const blocked=refs=>touches(refs,gone,changed)||
    refs?.texts?.some(id=>gone.atoms.has(doc.texts.get(id)?.panelFor))||
    refs?.arrows?.some(id=>involves(doc.arrows.get(id)?.rxn,gone.atoms));
  if(blocked(rules?.locks)||blocked(history.hidden))return tr('选区包含锁定或隐藏的对象。');
  if(hits(rules?.pins,gone.atoms))return tr('锁定位置冲突，请调整间距或解除锁定。');

  const risks=new Set();
  const steps=new Set();
  for(const r of doc.measurements.values())
    if(gone.arrows.has(r.step)||hits(r.ids,changed))steps.add(r.step);
  // Unsaved trials belong to a tab, independently of saved worksheets.
  const draft=rows=>{
    for(const r of rows?.values()||[])if(gone.arrows.has(r.step)||hits(r.ids,changed))return true;
    return false;
  };
  if(steps.size||draft(history.worksheetDrafts)||Array.from(history.worksheetScopes?.values()||[]).some(draft))
    risks.add(tr('计量表'));
  if(doc.routePlans.some(p=>steps.has(p.step)||gone.arrows.has(p.step)||
     p.feeds.some(f=>f.source&&(steps.has(f.source)||gone.arrows.has(f.source)))))risks.add(tr('用量分配'));
  if(doc.yieldLinks.some(r=>steps.has(r.step)||gone.arrows.has(r.step)||gone.texts.has(r.id)||hits(r.ids,changed)))
    risks.add(tr('收率关联'));
  if(doc.dataGroups.some(g=>hits(g.atoms,gone.atoms)))risks.add(tr('原子数据'));
  if(doc.notebook.some(n=>gone.texts.has(n.caption)||hits(n.ids,changed)||hits(n.design?.ids,changed)||
     n.design?.core.some(([a,b])=>changed.has(a)||changed.has(b))||
     n.assignments?.rows.some(row=>hits(row.ids,changed))))risks.add(tr('实验档案'));
  if(doc.regions.some(r=>touches(r,gone,changed)))risks.add(tr('出图区域'));
  if(touches(rules?.route?.scope,gone,changed))risks.add(tr('锁定和自动排版设置'));

  const texts=byId(fragment.texts),arrows=byId(fragment.arrows);
  for(const t of doc.texts.values()){
    const moved=gone.texts.has(t.id),copy=texts.get(t.id);
    if(t.arrowAnchor&&(moved!==gone.arrows.has(t.arrowAnchor.id)||moved&&
       (!sameEditValue(t.arrowAnchor,copy?.arrowAnchor)||!sameEditValue(t.parts,copy?.parts))))risks.add(tr('反应条件'));
    if(t.panelFor&&(moved!==gone.atoms.has(t.panelFor)||moved&&copy?.panelFor!==t.panelFor))risks.add(tr('编号'));
    if(t.gen&&(moved?!copy?.gen||!t.gen.atoms.every(id=>gone.atoms.has(id)):hits(t.gen.atoms,changed)))
      risks.add(tr('名称'));
  }
  for(const r of doc.arrows.values())if(r.rxn){
    if(gone.arrows.has(r.id)?!sameEditValue(r.rxn,arrows.get(r.id)?.rxn)||
       r.rxn.some(side=>side.some(([id])=>!gone.atoms.has(id))):involves(r.rxn,changed))risks.add(tr('反应映射'));
  }
  for(const u of doc.repeatUnits)if(hits(u.atoms,changed)){
    if(!u.atoms.every(id=>gone.atoms.has(id))||!fragment.repeatUnits?.some(v=>sameEditValue(v,u)))
      risks.add(tr('聚合物重复单元'));
  }
  const graphics=byId(fragment.graphics);
  for(const id of gone.graphics){
    const g=doc.graphics.get(id);
    // An already broken ring fill is neither visible nor serialized.
    if(!graphics.has(id)&&g&&doc.snapshotItem('graphics',g))risks.add(tr('图形'));
  }
  // Partial moves must not split a graphic or enhanced stereo group. A
  // retained stereocentre also loses its mark if its last wedge disappears.
  const split=(groups,key,moved,label)=>{
    if(!key)return;
    if(groups.has(key)&&groups.get(key)!==moved)risks.add(label);
    groups.set(key,moved);
  };
  const groups=new Map(),stereo=new Map(),atoms=byId(fragment.atoms);
  const records=new Set(),checks=new Set(),remaining=new Set();
  for(const a of doc.atoms.values()){
    const moved=gone.atoms.has(a.id);
    if(a.rec!=null)(moved?records:remaining).add(a.rec);
    if(moved&&a.chk!=null)checks.add(a.chk);
    if(a.grp)split(groups,a.grp,moved,tr('组合'));
    if(a.mdlRelative){
      split(stereo,a.mdlRelative,moved,tr('立体分组'));
      const wedges=doc.outgoingWedges(a.id);
      if(moved?!atoms.get(a.id)?.mdlRelative:wedges.length&&wedges.every(b=>gone.bonds.has(b.id)))
        risks.add(tr('立体分组'));
    }
    if(moved&&!atoms.has(a.id)&&(a.hc!=null||a.lp||a.mdlChiral||a.cdElements))risks.add(tr('结构'));
  }
  for(const k of ['texts','arrows','graphics'])for(const o of doc[k].values())
    if(o.grp)split(groups,o.grp,gone[k].has(o.id),tr('组合'));
  const copiedRecords=byId(fragment.records),copiedChecks=byId(fragment.checks);
  if(doc.notebook.some(n=>records.has(n.seriesRecord)))risks.add(tr('实验档案'));
  for(const id of records)if(!remaining.has(id)){
    const r=doc.records.get(id),c=copiedRecords.get(id);
    if(r&&(r.name||r.props.length||r.src)&&(!c||r.name!==c.name||!sameEditValue(r.props,c.props)))
      risks.add(tr('分子信息与分组'));
  }
  for(const id of checks){
    const r=doc.checks.get(id),c=copiedChecks.get(id);
    if(r&&(!c||r.src!==c.src||r.focus.some(i=>!atoms.has(i))))risks.add(tr('导入检查'));
  }
  return risks.size?tr('剪切会影响{0}，已保留选区。请拖动或用方向键移动。',[...risks].join(listSep())):'';
}
