// An indexed step owns only a regenerated, checked RXN and the metadata
// explicitly chosen by the user. Never store the source file or notebook.
import {tr} from './locale-core.js';
import {Doc} from './model.js';
import {parseRxn} from './rxn.js';
import {writeRxn} from './rxn-output.js';
import {reactionDrawing,rxnDrawing} from './reaction-input.js';
import {stepParticipants} from './reaction-steps.js';
import {stepFigure} from './step-figure.js';
import {routeReview} from './route-review.js';
import {chemicalIndex} from './chemical-index.js';
import {wedgeNote} from './stereo-export.js';
import {buildScene} from './render.js';
import {readMeasurements,documentMeasurements} from './worksheet-data.js';
import {parseDrawingText} from './native-file.js';
import {contentID,localStore} from './local-database.js';
import {docToMolfile} from './io.js';
import {mappedSmiles} from './mapped-smiles.js';
import {material,displayFormula} from './stoichiometry.js';

const db=localStore('Reactions');
export const maxReactions=1000;
export const reactionLimit=128;
export const libraryRoles=['in','agent','out'];
export const reactionExt=/\.(chemdoc|rxn|rsmi|smi|smiles|json|zip)$/i;
export const invalidReaction=()=>Error(tr('无法核对反应、组分或映射。'));
const full=()=>Error(tr('本机反应库容量不足，请分批添加或移除记录。'));
const changed=()=>Error(tr('记录已变化，请重新打开。'));
const tick=()=>new Promise(r=>setTimeout(r,0));
const order=r=>libraryRoles.indexOf(r.role);
const ordered=rows=>[...rows].sort((a,b)=>order(a)-order(b));
const identity=r=>JSON.stringify([r.role,r.smiles,r.mapped]);
const idsForRows=items=>items.map(identity).sort().join('\n');
const str=(s,limit,long=false)=>{
  if(typeof s!=='string'||s.length>limit||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(s)||
    !long&&/[\r\n\t]/.test(s))throw invalidReaction();
  return s.replace(/\r\n?/g,'\n').trim();
};

export function reactionFields(meta={}){
  const title=str(meta.title??'',120);
  const above=str(meta.above??'',1000,true),below=str(meta.below??'',1000,true);
  const yieldText=str(meta.yieldText??'',16).replace(',','.');
  if(yieldText&&(!/^(?:\d+\.\d*|\d+|\.\d+)$/.test(yieldText)||Number(yieldText)>100))
    throw Error(tr('百分数应在 0 至 100 之间。'));
  const kind=meta.kind??'arrow';
  if(!['arrow','equil'].includes(kind))throw invalidReaction();
  return {title,above,below,yieldText,kind};
}

export function reactionEquation(meta,display=false){
  const side=role=>meta.items.filter(r=>r.role===role).map(r=>
    (r.coeff&&r.coeff!=='1'?r.coeff+' ':'')+(display?displayFormula(r.formula):r.formula)).join(' + ');
  return side('in')+(meta.kind==='equil'?' ⇌ ':' → ')+side('out');
}

function describe(doc,row,numbers,archive){
  const {role,atoms}=row;
  if(!libraryRoles.includes(role))throw invalidReaction();
  const ident=chemicalIndex(doc,row,{verifyStoredReaction:true});
  if(ident?.unreadableWedge&&!archive)throw Error(wedgeNote());
  const {formula}=material(doc,row);
  if(!formula||!ident||ident.claims.stereo||ident.claims.other||ident.smiles.length>4096)throw invalidReaction();
  const entries=atoms.map((id,i)=>[i,numbers.get(id)]).filter(([,n])=>n);
  let mapped='';
  if(entries.length){
    const {molblock}=docToMolfile(doc,atoms,{version:'V2000'});
    mapped=mappedSmiles(molblock,new Map(entries));
    if(!mapped)throw invalidReaction();
  }
  return {role,formula,smiles:ident.smiles,mapped,...(ident.unreadableWedge?{unreadableWedge:true}:{})};
}

function stepData(doc,step,archive=false){
  const {rows,numbers}=stepParticipants(doc,step);
  const parts=ordered(rows);
  const items=parts.map(row=>describe(doc,row,numbers,archive));
  const encoded=writeRxn(doc,parts,numbers,'V3000');
  return {items,parts,rxn:encoded.data};
}

function decoded(rxn,archive=false){
  if(typeof rxn!=='string'||rxn.length>2*1024*1024)throw invalidReaction();
  const reaction=parseRxn(rxn);
  if(reaction.flags)throw invalidReaction();
  reaction.name='';
  for(const m of [...reaction.reactants,...reaction.products,...reaction.agents]){
    m.name='';delete m.props;
  }
  const {doc,notes}=rxnDrawing(reaction);
  if(notes?.length)throw invalidReaction();
  const {steps}=routeReview(doc,null,{details:true});
  if(steps.length!==1||!steps[0].work?.length||steps[0].guessed)throw invalidReaction();
  return {doc,step:steps[0],...stepData(doc,steps[0],archive)};
}

function withCoefficients(items,values){
  if(values!=null&&(!Array.isArray(values)||values.length!==items.length))throw invalidReaction();
  return items.map((item,i)=>{
    const coeff=values?.[i]??'';
    if(typeof coeff!=='string'||coeff&&(!/^[1-9]\d{0,5}$/.test(coeff)||item.role==='agent'))throw invalidReaction();
    return {...item,coeff};
  });
}
async function entry(items,meta,rxn){
  const fields=reactionFields(meta);
  const fingerprint=items.map(r=>JSON.stringify([identity(r),r.coeff])).sort();
  // A backup can contain contradictory wedges with an old, lossy
  // SMILES key. Keep such records distinct from plain, unspecified
  // reactions and from one another using the checked RXN content.
  const marked=items.some(r=>r.unreadableWedge&&!r.smiles);
  const id=await contentID(JSON.stringify(marked?[fingerprint,fields,rxn]:[fingerprint,fields]));
  return {meta:{id,...fields,items,bytes:rxn.length,wedgeCheck:1},value:rxn};
}

const displayItems=items=>items.map(r=>r.unreadableWedge?{...r,smiles:'',mapped:''}:r);
export async function recoverReaction(rxn,meta={},coefficients,{archive=false}={}){
  const work=decoded(rxn,archive);
  const items=withCoefficients(work.items,coefficients);
  return entry(displayItems(items),meta,work.rxn);
}

export async function reactionDrafts(doc,{ids=null,conditions=false,alive=()=>true}={}){
  const {steps}=routeReview(doc,buildScene(doc),{details:true});
  const drafts=[];
  for(const [index,s] of steps.entries()){
    if(ids?.size&&!ids.has(s.id))continue;
    if(index%4===3)await tick();
    if(!alive())throw Error(tr('已取消'));
    const base={step:index+1,mode:s.mode,guessed:s.guessed};
    try{
      if(!s.work?.length)throw Error(s.reason||tr('请核对计量表'));
      const data=stepData(doc,s),r=doc.arrows.get(s.id);
      const fields={kind:r.kind};
      if(conditions)for(const side of ['above','below']){
        fields[side]=[...doc.texts.values()].filter(t=>t.arrowAnchor?.id===s.id&&t.arrowAnchor.side===side)
          .map(t=>t.text).join('\n');
      }
      const check=decoded(data.rxn);
      if(idsForRows(check.items)!==idsForRows(data.items))throw invalidReaction();
      const values=data.parts.map(p=>s.saved&&p.role!=='agent'?p.coeff||'':'');
      // Coefficients belong to participants, even when layout order changes.
      const remaining=data.items.map((r,i)=>({id:identity(r),coeff:values[i]}));
      const coeffs=check.items.map(r=>{
        const pos=remaining.findIndex(c=>c.id===identity(r));
        if(pos<0)throw invalidReaction();
        return remaining.splice(pos,1)[0].coeff;
      });
      drafts.push({...base,...await entry(withCoefficients(check.items,coeffs),fields,check.rxn)});
    }catch(e){drafts.push({...base,error:e.message||tr('无法核对反应、组分或映射。')});}
  }
  return drafts;
}

export async function checkedReaction(item,options={}){
  const {meta,value}=item;
  const fields=options.fields||meta;
  const work=decoded(value,true);
  const original=withCoefficients(work.items,meta.items.map(p=>p.coeff));
  const clean=displayItems(original);
  const ids=idsForRows(meta.items);
  if(idsForRows(clean)!==ids&&idsForRows(original)!==ids)throw invalidReaction();
  const result=await entry(clean,fields,work.rxn);
  if(original.some(r=>r.unreadableWedge)&&options.aliases)
    options.aliases.add((await entry(original,fields,work.rxn)).meta.id);
  if(!options.fields&&result.meta.id!==meta.id){
    // Require an independently reconstructed old key before accepting
    // a legacy drawing. Listing and backup never write to the store.
    if(!original.some(r=>r.unreadableWedge)||(await entry(original,fields,work.rxn)).meta.id!==meta.id)throw invalidReaction();
    if(!options.rekey)result.meta.id=meta.id;
  }
  return result;
}

export function reusableReaction(item){
  const {meta,value}=item;
  const d=decoded(value,true);
  const match=items=>items.length===meta.items.length&&items.every((p,i)=>identity(p)===identity(meta.items[i]));
  if(!match(displayItems(d.items))&&!match(d.items))throw invalidReaction();
  const arrow=d.doc.arrows.get(d.step.id);
  arrow.kind=meta.kind;
  for(const side of ['above','below'])if(meta[side])
    d.doc.addText(0,0,meta[side],{align:'center',chem:true,arrowAnchor:{id:arrow.id,side}});
  const doc=stepFigure(d.doc,d.step,d.parts);
  // A coefficient-only worksheet preserves the equation without importing
  // anyone's amounts, observations or notebook into another drawing.
  const measures=d.parts.flatMap((p,i)=>p.role==='agent'?[]:[{ids:p.atoms,step:d.step.id,
    role:p.role,unit:'mg',amount:'',strength:'',purity:'100',coeff:meta.items[i].coeff||'1'}]);
  if(meta.items.some(r=>r.coeff)){
    doc.measurements=readMeasurements(doc,measures);
    if(doc.measurements.size!==measures.length)throw invalidReaction();
  }
  return doc;
}
export function insertReaction(app,doc){
  const drawing=doc.toJSON(),raw=documentMeasurements(doc);
  const inserted=app.pasteFragment(drawing,app.editor.viewCenterDoc());
  if(!inserted||inserted.arrows.length!==1)throw invalidReaction();
  if(raw.length){
    const map=new Map(drawing.atoms.map((a,i)=>[a.id,inserted.atoms[i]]));
    const rows=raw.map(r=>({...r,step:inserted.arrows[0],ids:r.ids.map(id=>map.get(id))}));
    const restored=readMeasurements(app.doc,rows);
    if(restored.size!==rows.length)throw invalidReaction();
    for(const [k,v] of restored)app.doc.measurements.set(k,v);
    app.doc.touch();
  }
}

export async function catalogReactions(text,ext,config={}){
  if(text.length>16*1024*1024)throw full();
  if(ext==='rxn')return [await recoverReaction(text)];
  if(ext==='chemdoc')return reactionDrafts(Doc.fromJSON(parseDrawingText(text)),config);
  if(!['rsmi','smi','smiles'].includes(ext))throw invalidReaction();
  const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(l=>l&&!l.startsWith('#'));
  if(!lines.length)throw invalidReaction();
  const {doc}=reactionDrawing(lines);
  return reactionDrafts(doc,{...config,conditions:false});
}

// Pre-check old identifiers before searching by structure. Keep new
// indexes cheap to list. Legacy RXNs without directed bonds need no
// RDKit pass. Yield between small batches and never rewrite on read.
const directed=value=>typeof value==='string'&&/\bCFG=[13]\b/.test(value);
export async function listReactions(){
  const rows=await db.list();
  const pending=rows.flatMap((r,i)=>r.wedgeCheck===1?[]:[i]);
  for(let k=0;k<pending.length;k+=8){
    if(k)await tick();
    await Promise.all(pending.slice(k,k+8).map(async i=>{
      const r=rows[i],raw=await db.get(r.id);
      if(!raw.meta||raw.value==null)throw changed();
      if(!directed(raw.value)){rows[i]=raw.meta;return;}
      try{rows[i]=(await checkedReaction(raw)).meta;}
      catch{
        // Corrupt legacy drawings can still be removed. Do not offer
        // their unchecked structural identities as valid search hits.
        rows[i]={...r,items:r.items.map(p=>({...p,smiles:'',mapped:''}))};
      }
    }));
  }
  return rows;
}
export const getReaction=async id=>{
  const item=await db.get(id);
  if(!item.meta||!item.value)throw changed();
  return checkedReaction(item);
};
export const deleteReaction=id=>db.mutate((list,ops)=>{
  if(!list.some(r=>r.id===id))throw changed();
  ops.remove(id);
});
export async function saveReactions(drafts,replace=null,alive=()=>true){
  if(!drafts.length||drafts.length>reactionLimit||replace&&drafts.length!==1)throw full();
  const checked=[],aliases=new Set();
  for(const [i,item] of drafts.entries()){
    if(i%4===3)await tick();
    if(!alive())throw Error(tr('已取消'));
    checked.push(await checkedReaction(item,{fields:item.meta,aliases}));
  }
  // A pre-check index may conflate a conflicting drawing and a plain
  // unspecified one. Inspect only potential collisions, and reserve the
  // recovered key for deduplication even if no movement is necessary.
  const wanted=new Set(checked.map(r=>r.meta.id));
  const targets=new Set([...wanted,...aliases]);
  const prior=new Map(),verify=[];
  for(const r of await db.list()){
    if(r.wedgeCheck===1||!targets.has(r.id)||r.id===replace)continue;
    if(!alive())throw Error(tr('已取消'));
    const raw=await db.get(r.id);
    if(!raw.meta||raw.value==null)throw changed();
    const next=directed(raw.value)?await checkedReaction(raw,{rekey:true}):raw;
    prior.set(r.id,{raw,next});
    verify.push([r.id,value=>{if(value!==raw.value)throw changed();}]);
  }
  return db.mutate((list,ops)=>{
    if(!alive())throw Error(tr('已取消'));
    const actual=new Map(list.map(r=>[r.id,r]));
    const seen=new Set(actual.keys()),reserved=new Set();
    let bytes=list.reduce((n,r)=>n+r.bytes,0),added=0;
    for(const r of list)
      if(!r.wedgeCheck&&targets.has(r.id)&&r.id!==replace&&!prior.has(r.id))throw changed();
    for(const [id,{raw,next}] of prior){
      if(JSON.stringify(actual.get(id))!==JSON.stringify(raw.meta))throw changed();
      if(next.meta.id===id)continue;
      if(!wanted.has(id)){reserved.add(next.meta.id);continue;}
      if(seen.has(next.meta.id))throw changed();
      // Free the colliding key and insert its new owner atomically.
      seen.delete(id);seen.add(next.meta.id);
      bytes+=next.meta.bytes-raw.meta.bytes;
      ops.remove(id);ops.put(next.meta,next.value);
    }
    if(replace){
      const old=list.find(r=>r.id===replace);
      if(!old||checked[0].meta.id!==replace&&(seen.has(checked[0].meta.id)||reserved.has(checked[0].meta.id)))throw changed();
      seen.delete(replace);ops.remove(replace);bytes-=old.bytes;
    }
    for(const {meta,value} of checked){
      if(seen.has(meta.id)||reserved.has(meta.id))continue;
      if(seen.size>=maxReactions||(bytes+=value.length)>64*1024*1024)throw full();
      seen.add(meta.id);ops.put(meta,value);added++;
    }
    return added;
  },verify);
}
