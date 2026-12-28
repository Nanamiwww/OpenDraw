import {tr} from './locale-core.js';
import {analyze} from './chem.js';
import {editRules,MAX_RULE_REFS,referenceList,referenceSets} from './edit-rules.js';
import {canvasStructures} from './structure-order.js';
import {graphicAtoms} from './graphics.js';

export function visibleObjects(ed){
  const {hidden}=ed.history;
  if(!hidden)return null;
  const out=referenceSets();
  for(const [kind,ids] of Object.entries(out)){
    const excluded=new Set(hidden[kind]);
    for(const id of ed.doc[kind].keys())if(!excluded.has(id))ids.add(id);
  }
  return out;
}
function scope(ed,whole){
  const d=ed.doc,out=referenceSets(ed.sel);
  out.atoms=ed.selectedAtomIds();
  if(whole){
    for(const row of canvasStructures(d,out.atoms))for(const id of row.atoms)out.atoms.add(id);
    // A dependent label or graphic may not be isolated from its owner.
    for(const id of out.graphics)for(const a of graphicAtoms(d.graphics.get(id))||[])
      for(const b of d.fragmentOf(a))out.atoms.add(b);
    for(const id of out.texts){
      const t=d.texts.get(id);
      if(t?.arrowAnchor)out.arrows.add(t.arrowAnchor.id);
      for(const a of t?.gen?.atoms||[])if(d.atoms.has(a))for(const b of d.fragmentOf(a))out.atoms.add(b);
    }
    for(const t of d.texts.values())if(t.gen?.atoms.some(i=>out.atoms.has(i)))out.texts.add(t.id);
    out.graphics=d.graphicsWith(out.atoms,out.graphics);
  }
  for(const b of d.bondsWithin(out.atoms))out.bonds.add(b.id);
  for(const id of d.arrowCaptions)if(out.arrows.has(d.texts.get(id)?.arrowAnchor?.id))out.texts.add(id);
  return out;
}
export function viewObjects(ui,mode){
  const {ed,doc}=ui,history=ed.history;
  if(ed.drag||history.pending)return;
  if(mode==='all')history.hidden=null;
  else{
    if(!ed.hasSelection())return;
    const s=scope(ed,true),exclude=referenceSets(history.hidden);
    for(const [kind,set] of Object.entries(exclude)){
      if(mode==='isolate'){
        for(const id of doc[kind].keys())if(!s[kind].has(id))set.add(id);
      }else for(const id of s[kind])set.add(id);
    }
    const list=referenceList(exclude);
    history.hidden=Object.keys(list).length?list:null;
  }
  ed.clearSelection(false);ed.hover=null;ed.scene=ed.statusScene=ed.pendingMove=null;
  ed.requestRender();ui.refresh();
}
function guard(ui,mode){
  const {ed,doc}=ui,history=ed.history;
  if(history.pending||ed.drag)return;
  const picked=scope(ed,false),rules={...doc.editRules};
  const old=referenceSets(rules.locks),pins=new Set(rules.pins);
  if(mode==='clear')delete rules.locks;
  else if(mode==='lock'||mode==='unlock'){
    for(const [kind,ids] of Object.entries(picked))for(const id of ids){
      if(mode==='lock')old[kind].add(id);else old[kind].delete(id);
    }
    rules.locks=referenceList(old);
  }else if(mode==='unpin')delete rules.pins;
  else{
    const a=picked.atoms;
    if(mode==='ring'){
      const r=analyze(doc).rings,queue=[...a];a.clear();
      for(const id of queue)for(const b of doc.bondIdsOf(id))for(const i of r.byBond.get(b)||[])
        for(const k of r.list[i].atoms)if(!a.has(k)){a.add(k);queue.push(k);}
      if(!a.size){ui.toast(tr('请选择环上的原子或键。'),'info');return;}
    }
    if(mode==='angle')for(const id of [...a])for(const {atom} of doc.neighbors(id))a.add(atom.id);
    for(const id of a)pins.add(id);
    rules.pins=[...pins];
  }
  // The reader also uses this limit. Normalization intentionally removes
  // empty categories, so reject excess IDs before that can drop older rules.
  if (rules.pins?.length>MAX_RULE_REFS||Object.values(rules.locks||{}).some(ids=>ids.length>MAX_RULE_REFS)){
    ui.toast(tr('同类对象最多可锁定或固定 {0} 个。原有设置已保留。',MAX_RULE_REFS),'err');
    return;
  }
  const next=editRules(doc,rules);
  if(JSON.stringify(next)===JSON.stringify(doc.editRules))return;
  history.run(()=>{history.pending.skipLayout=true;doc.editRules=next;doc.touchGeometry();});
  ed.requestRender();ui.refresh();
}
export function guardCommands(ui){
  const {ed,doc}=ui,picked=ed.hasSelection(),atoms=ed.sel.atoms.size||ed.sel.bonds.size;
  const locks=!!doc.editRules?.locks,pinned=!!doc.editRules?.pins?.length;
  const entry=(label,mode,enabled,search)=>({label,search,disabled:!enabled,run:()=>guard(ui,mode)});
  return [
    entry(tr('锁定选区'),'lock',picked,'lock objects'),
    entry(tr('解锁选区'),'unlock',picked&&locks,'unlock selection'),
    entry(tr('全部解锁'),'clear',locks,'unlock all objects'),
    '-',
    entry(tr('固定原子位置'),'pin',atoms,'pin atoms scaffold'),
    entry(tr('固定键角'),'angle',atoms,'pin bond angle'),
    entry(tr('固定环系'),'ring',atoms,'pin ring system'),
    entry(tr('解除全部固定'),'unpin',pinned,'unpin atoms'),
    '-',
    {label:tr('隐藏选区'),search:'hide selection',disabled:!picked,run:()=>viewObjects(ui,'hide')},
    {label:tr('隔离选区'),search:'isolate selection',disabled:!picked,run:()=>viewObjects(ui,'isolate')},
    {label:tr('显示全部对象'),search:'reveal show all',disabled:!ed.history.hidden,run:()=>viewObjects(ui,'all')},
  ];
}
