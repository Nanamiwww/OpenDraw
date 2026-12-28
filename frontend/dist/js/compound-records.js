import { tr } from './locale-core.js';
import { makeSrc } from './identity.js';
import { structureKey, canvasStructures } from './structure-order.js';
import { recordSolvate } from './solvate.js';
import { declarationSignature } from './record-declarations.js';
import { recordPtGeometry } from './pt-geometry.js';
import { codePattern,readNotebook } from './notebook-data.js';
import { buildScene } from './render.js';
import { atomsBox } from './arrange.js';
import { readRegions } from './publication-data.js';

export function compoundStamp(doc,atoms){
  // Ring traversal, layout order and record order need not agree. The
  // topology fingerprint must always see the same ID order on both sides.
  atoms=[...atoms].sort((a,b)=>a-b);
  const {key,geo,topo}=makeSrc(doc,atoms,{withSmiles:false});
  const r=doc.records.get(doc.fragmentRecord(atoms));
  return JSON.stringify([key,geo,topo,recordSolvate(r),declarationSignature(doc,atoms),recordPtGeometry(r)]);
}
export function newRecord(doc,ids,code,caption=0){
  ids=[...ids].sort((a,b)=>a-b);
  return {ids,caption,code,locked:false,stamp:compoundStamp(doc,ids),name:'',batches:[],optical:[],spectra:[]};
}
// A user may deliberately transfer laboratory notes after redrawing a
// structure. That decision cannot validate an energy, geometry or assignment.
// Archive the original calculation with its original source, once only.
export function relinkRecord(doc,record,atoms){
  const ids=[...atoms].sort((a,b)=>a-b);
  const stamp=compoundStamp(doc,ids);
  const changed=stamp!==record.stamp||structureKey(record.ids)!==structureKey(ids);
  if(changed){
    if(record.calculations)record.calculations=record.calculations.map(c=>
      c.archivedFrom?c:{...c,archivedFrom:record.stamp||'unknown'});
    delete record.seriesRecord;
  }
  record.ids=ids;
  record.stamp=stamp;
  return record;
}
export function recordStates(doc){
  const rows=canvasStructures(doc);
  const linked=new Set(),byID=new Map(doc.notebook.map(n=>[structureKey(n.ids),n]));
  const seen=new Map();
  for(const row of rows)for(const id of row.atoms)seen.set(id,row);
  // Only a full atom-set match can be considered valid. Otherwise a human
  // must confirm the new association. A missing compound stays reachable.
  for(const row of rows){
    const n=byID.get(row.key);
    if(n){row.record=n;row.stale=n.stamp!==compoundStamp(doc,row.atoms);linked.add(n);}
  }
  const loose=doc.notebook.filter(n=>!linked.has(n));
  const claims=new Map();
  for(const n of loose){
    const candidates=new Set(n.ids.map(id=>seen.get(id)).filter(Boolean));
    for(const row of candidates){
      // A split record still blocks every structure that contains part
      // of it. Never suggest a silent match after a merge or a split.
      claims.set(row,claims.has(row)||candidates.size!==1?null:n);
    }
  }
  for(const [row,n] of claims)if(n&&!row.record){
    row.record=n;row.stale=true;linked.add(n);
  }
  return [...rows,...loose.filter(n=>!linked.has(n)).map(record=>({record,atoms:[],stale:true,orphan:true}))];
}

export function serialCode(first,offset){
  const digits=/^(.*?)(\d+)$/.exec(first);
  let code='';
  if(digits){
    const n=Number(digits[2])+offset;
    if(!Number.isSafeInteger(n))return '';
    code=digits[1]+String(n).padStart(digits[2].length,'0');
  }else{
    const letters=/^(.*?)([a-z]+|[A-Z]+)$/.exec(first);
    if(!letters)return '';
    const start=letters[2][0]<'a'?65:97;
    let value=0;
    for(const ch of letters[2])value=value*26+ch.charCodeAt(0)-start+1;
    value+=offset;
    if(!Number.isSafeInteger(value))return '';
    while(value>0){value--;code=String.fromCharCode(start+value%26)+code;value=Math.floor(value/26);}
    code=letters[1]+code;
  }
  return codePattern.test(code)?code:'';
}
export function attachSeries(doc,products,inserted){
  let pos=0;
  const add=products.map((product,i)=>{
    const atoms=inserted.atoms.slice(pos,pos+product.atoms.length);
    pos+=product.atoms.length;
    const n=newRecord(doc,atoms,product.code,inserted.texts[i]);
    const id=doc.fragmentRecord(atoms);
    if(id&&doc.records.get(id)?.name===product.code)n.seriesRecord=id;
    const seed=product.source;
    if(seed?.core.length){
      const bySource=new Map(product.atoms.map((atom,i)=>[atom,atoms[i]]));
      n.design={ids:seed.ids,stamp:compoundStamp(doc,seed.ids),product:n.stamp,
        core:seed.core.map(a=>[a,bySource.get(a)]),groups:seed.columns.map((col,j)=>[col,product.values[j]])};
    }
    return n;
  });
  if(add.some(n=>doc.notebook.some(old=>old.code===n.code)))throw Error(tr('化合物编号无效或重复。'));
  doc.notebook=readNotebook([...doc.notebook,...add]);doc.touch();
}

// Only series records created by this command are eligible. A user
// rename or a change in molecule membership breaks the automatic link.
export function updateSeriesName(doc,record,oldCode,all){
  if(!record.seriesRecord)return;
  const id=record.seriesRecord,r=doc.records.get(id),members=(all||doc.recordAtomSets()).get(id);
  if(r?.name!==oldCode||members?.size!==record.ids.length||!record.ids.every(i=>members.has(i))){
    delete record.seriesRecord;return;
  }
  r.name=record.code;
}
// Names of individual numbered figures follow a code change only when
// both the old name and its complete membership still match. Never infer
// an association from a filename alone. Plan all changes at once so that
// exchanging two codes is safe, including under case-insensitive Windows.
export function renumberRegions(doc,next){
  if(!doc.regions.length)return;
  const byId=new Map(next.map(n=>[structureKey(n.ids),n]));
  const old=new Map(doc.notebook.map(n=>[n.code,n]));
  let changed=false;
  const updated=doc.regions.map(r=>{
    const record=old.get(r.name);
    if(!record||r.arrows.length||r.graphics.length||r.texts.length>1||
      r.texts.length&&r.texts[0]!==record.caption||structureKey(r.atoms)!==structureKey(record.ids))return r;
    const n=byId.get(structureKey(record.ids));
    if(!n||n.code===r.name||r.texts.length&&n.caption!==record.caption)return r;
    changed=true;
    return {...r,name:n.code};
  });
  if(changed)doc.regions=readRegions(updated);
}

export function writeNumbers(doc,edits,onCanvas){
  const scene=onCanvas?buildScene(doc):null,updated=doc.notebook.slice(),members=doc.recordAtomSets();
  for(const {row,code,locked} of edits){
    if(!codePattern.test(code)||row.orphan)throw Error(tr('化合物编号无效或重复。'));
    const old=row.record,rec=old?{...old}:newRecord(doc,row.atoms,code);
    const text=doc.texts.get(rec.caption);
    if(text&&(text.text!==rec.code||text.arrowAnchor||text.gen||text.runs?.length)){
      // Never overwrite a manually edited caption.
      rec.caption=0;
    }else if(text)text.text=code;
    if(onCanvas&&!doc.texts.has(rec.caption)){
      const box=atomsBox(doc,scene,row.atoms)||doc.atomBox(row.atoms);
      rec.caption=doc.addText((box.x1+box.x2)/2,box.y2+doc.style.bondLength*1.1,code,
        {align:'center',chem:false,bold:true}).id;
    }
    rec.code=code;rec.locked=locked;
    if(old&&code!==old.code)updateSeriesName(doc,rec,old.code,members);
    if(old)updated[updated.indexOf(old)]=rec;else updated.push(rec);
  }
  const next=readNotebook(updated);
  renumberRegions(doc,next);
  doc.notebook=next;doc.touch();
}

export function numberCompounds(ui,h){
  const {ed,app}=ui,doc=app.doc,selected=ed.selectedAtomIds();
  const state=app.documentState();
  const entries=recordStates(doc).filter(row=>!row.orphan&&(!selected.size||row.atoms.some(id=>selected.has(id))));
  if(!entries.length||entries.length>256)return ui.toast(tr('请选择 1 至 256 个结构。'));
  const first=h('input',{type:'text',value:'1a',maxlength:32,'aria-label':tr('起始编号')});
  const embedded=app.embedLive();
  const ink=h('input',{type:'checkbox',checked:true,disabled:embedded});
  const reverse=h('input',{type:'checkbox'});
  const list=h('div',{class:'wf-list'}),status=h('p',{class:'hint',role:'status'});
  const other=new Set(doc.notebook.filter(rec=>!entries.some(e=>e.record===rec)).map(n=>n.code));
  const rows=entries.map(row=>{
    const locked=h('input',{type:'checkbox',checked:row.record?.locked,'aria-label':tr('锁定编号')});
    const code=h('input',{type:'text',maxlength:32,value:row.record?.code||'','aria-label':tr('结构 {0}',row.ordinal)});
    const el=h('div',{class:'code-row'},h('span',{},tr('结构 {0}',row.ordinal)),
      code,h('label',{},locked,' ',tr('锁定编号')));
    list.append(el);code.disabled=locked.checked;
    locked.onchange=()=>{code.disabled=locked.checked;check();};code.oninput=check;
    return {row,locked,code,el};
  });
  const body=h('div',{},h('div',{class:'wf-tools code-tools'},h('label',{},tr('起始编号'),first),
    h('label',{},reverse,' ',tr('逆序')),h('label',{},ink,' ',tr('在结构下方标注')),
    h('button',{type:'button',class:'btn small',onclick:fill},tr('重新编号'))),
    h('p',{class:'hint'},tr('支持 1a、A1 或 001。锁定的编号将保留。')),
    embedded?h('p',{class:'hint'},tr('Office 仅保留图上的编号。重新打开对象后，编号与结构的关联将失效。')):null,list,status);
  const done=ui.openModal(tr('化合物编号'),body,[{label:tr('取消')},{label:tr('应用'),primary:true,run:()=>{
    if(!app.documentCurrent(state)||!check())throw Error(tr('文档已变化，请重新打开'));
    app.history.run(()=>writeNumbers(doc,rows.map(p=>({row:p.row,code:p.code.value.trim(),locked:p.locked.checked})),ink.checked));
    ed.requestRender();ui.refresh();
  }}]);
  const apply=ui.modal.dlg._primary;
  function check(){
    const used=new Set(other);let bad=false;
    for(const {code} of rows){
      const s=code.value.trim(),invalid=!codePattern.test(s)||used.has(s);
      if(invalid)bad=true;
      code.setAttribute('aria-invalid',String(invalid));used.add(s);
    }
    status.textContent=bad?tr('化合物编号无效或重复。'):'';
    apply.disabled=bad;return !bad;
  }
  function fill(){
    const used=new Set([...other,...rows.filter(p=>p.locked.checked).map(p=>p.code.value.trim())]);
    let n=0;
    for(const {locked,code} of reverse.checked?[...rows].reverse():rows){
      if(locked.checked)continue;
      let value;
      do{value=serialCode(first.value.trim(),n++);}while(value&&used.has(value));
      code.value=value;used.add(value);
    }
    check();
  }
  first.oninput=reverse.onchange=fill;
  if(rows.every(r=>!r.code.value))fill();else check();
  return done;
}
