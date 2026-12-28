// Notebook-only peak labels. The structure stamp and the exact set of
// atom IDs are both needed. Never use shift order as a persistent key.
import {structureKey} from './structure-order.js';
import {newRecord,recordStates} from './compound-records.js';
import {readNotebook} from './notebook-data.js';

const rowKey=r=>[r.key,r.part||'',structureKey(r.ids)].join('/');
export function assignmentIndex(doc,atoms){
  const wanted=structureKey(atoms),r=recordStates(doc).find(r=>r.key===wanted);
  const saved=r?.record?.assignments,stale=!r||!!r.stale||!!saved&&saved.stamp!==r.record.stamp;
  const rows=stale?[]:saved?.rows||[];
  const index=new Map(rows.map(t=>[rowKey(t),t.text]));
  const label=site=>index.get(rowKey(site))||'';
  function update(site,value){
    if(stale||!site.ids.length||site.ids.some(i=>!atoms.includes(i)))return null;
    const key=rowKey(site),text=value.trim();
    const next=rows.filter(b=>rowKey(b)!==key);
    if(text)next.push({key:site.key,part:site.part||'',ids:site.ids.slice(),text});
    const book=doc.notebook.slice();
    let stored=r.record;
    if(!stored){
      if(!next.length)return null;
      let n=r.ordinal||1;
      const codes=new Set(book.map(b=>b.code));
      while(codes.has('C'+n))n++;
      stored=newRecord(doc,atoms,'C'+n);
      book.push(stored);
    }
    const item={...stored};
    if(next.length)item.assignments={stamp:item.stamp,rows:next};
    else delete item.assignments;
    book[book.indexOf(stored)]=item;
    return readNotebook(book);
  }
  return {stale,label,update,has:rows.length>0,slot:site=>wanted+':'+rowKey(site)};
}
