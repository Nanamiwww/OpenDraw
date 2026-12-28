import { recordStates } from './compound-records.js';

// A local duplicate creates an unnumbered structure. A managed caption
// copied as ordinary text would keep the old code and later overprint
// the new one. Only filter the detached scope used for duplication,
// never the live selection or any external copy, cut or export.
export function duplicateScope(doc,scope){
  if(!scope.atoms.size||!scope.texts.size||
     !doc.notebook.some(r=>r.caption&&scope.texts.has(r.caption)))return scope;
  let texts;
  for(const {record,atoms,orphan} of recordStates(doc)){
    if(orphan||!record?.caption||!scope.texts.has(record.caption)||
       !atoms.length||!atoms.every(id=>scope.atoms.has(id)))continue;
    const t=doc.texts.get(record.caption);
    // Match by ownership AND content. A hand-edited or free-standing
    // string, even one identical to an existing code, remains copyable.
    if(!t||t.text!==record.code||t.gen||t.arrowAnchor||t.panelFor||t.runs?.length)continue;
    (texts??=new Set(scope.texts)).delete(t.id);
  }
  return texts?{...scope,texts}:scope;
}

// The original selection can extend farther left or upward than the
// duplicate (e.g. a long or repositioned caption). Measure repeated
// offsets in the same coordinate frame on both sides of Ctrl+D.
export function duplicateOrigin(ed,fragment){
  if(!fragment.atoms?.length)return ed.frameBox(ed.currentScene());
  let x1=Infinity,y1=Infinity;
  for(const a of fragment.atoms){x1=Math.min(x1,a.x);y1=Math.min(y1,a.y);}
  return {x1,y1};
}
