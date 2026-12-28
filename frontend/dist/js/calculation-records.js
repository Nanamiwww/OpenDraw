import {tr} from './locale-core.js';
import {calculationRecord} from './calculation-data.js';
import {calculationTarget,assignedCalculation} from './calculation-match.js';
import {recordStates,newRecord} from './compound-records.js';
import {readNotebook} from './notebook-data.js';
import {chemicalIndex} from './series-compare.js';

export async function calculationBytes(file){
  if(!file||file.size>24*1024*1024)throw Error(tr('文件过大，请分批添加。'));
  const buffer=await file.arrayBuffer();
  const digest=globalThis.crypto?.subtle?await crypto.subtle.digest('SHA-256',buffer):null;
  const text=new TextDecoder().decode(buffer);
  return {text,digest:digest?[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join(''):''};
}

export function appendCalculation(record,item){
  const next=calculationRecord(item),list=record.calculations||[];
  if(list.length>=48)throw Error(tr('每个档案最多保存 48 条计算记录。'));
  // Reconfirming the same file must not create a second calculation.
  const signature=r=>JSON.stringify({...calculationRecord(r),label:'',assignment:undefined});
  const key=signature(next);
  if(list.some(r=>signature(r)===key))throw Error(tr('此计算结果已保存。'));
  record.calculations=[...list,next];
}

export function archiveCalculation(ui,group,item,{confirmed=false}={}){
  const {doc,app,ed}=ui;
  if(!group||ed.drag||app.history.pending||ui.editLocked||app.embedLive())throw Error(tr('文档已变化，请重新打开'));
  const row=recordStates(doc).find(r=>!r.orphan&&r.key===group.key);
  if(!row||row.stale)throw Error(tr('请先在化合物档案中核对关联结构。'));
  const subject=calculationTarget(chemicalIndex(doc,row));
  const assigned=assignedCalculation(subject,item,confirmed===true&&item.local?.unpaired>0);
  let index=row.ordinal;
  const records=doc.notebook.slice(),names=new Set(records.map(n=>n.code));
  while(names.has('C'+index))index++;
  const next=row.record?{...row.record}:newRecord(doc,row.atoms,'C'+index);
  appendCalculation(next,assigned);
  if(row.record)records[records.indexOf(row.record)]=next;
  else records.push(next);
  const checked=readNotebook(records);
  app.history.run(()=>{doc.notebook=checked;doc.touch();});
  ed.requestRender();ui.refresh();
  return next.code;
}
