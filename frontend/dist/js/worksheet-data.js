// Measurements belong to a reaction step and the atoms of a complete
// participant. Positions, drawing order, formatting and captions are not keys.
// No derived masses, calculated results, UI state or localized text is saved.
import { recordSolvate } from './solvate.js';
import { recordDeclaration } from './record-declarations.js';
import { recordPtGeometry } from './pt-geometry.js';
import { stereoSignature } from './stereo-signature.js';

const fields=['role','coeff','amount','unit','strength','purity'];
const scalars=['amount','purity','strength','coeff'];
// A spreadsheet often supplies a trailing tab or newline with a single
// cell. Never combine two pasted cells or truncate a number to fit.
export function worksheetCell(field,value){
  if(typeof value!=='string')return null;
  const s=value.trim();
  return s.length<=(field==='coeff'?6:18)&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(s)?s:null;
}
function checkedValues(row){
  if(!['in','out','omit'].includes(row.role)||!['mg','g','mmol','mL'].includes(row.unit))return null;
  const out=values(row);
  for(const field of scalars)if((out[field]=worksheetCell(field,row[field]))===null)return null;
  return out;
}
const sorted=ids=>[...ids].sort((a,b)=>a-b);
const key=(step,ids)=>step+':'+ids.join(',');
const values=r=>Object.fromEntries(fields.map(k=>[k,r[k]]));
const plain=({step,ids,...r})=>({step,ids,...values(r)});
const isStep=r=>r&&!r.curv&&(r.kind==='arrow'||r.kind==='equil');
const available=(doc,step)=>step===0||isStep(doc.arrows.get(step));

// Before the first arrow is drawn a worksheet has no step number. Adopt
// those values only for an unambiguous, manually drawn step. Never attach
// them to an imported atom map or mix two separately saved worksheets.
export function assignFirstStep(doc,rows){
  if(!rows?.size||![...rows.values()].some(r=>r.step===0))return rows;
  let only;
  for(const arrow of doc.arrows.values())if(isStep(arrow)){
    if(only||arrow.rxn)return rows;
    only=arrow;
  }
  if(!only||[...rows.values()].some(r=>r.step===only.id))return rows;
  const out=new Map();
  for(const [k,r] of rows){
    if(r.step!==0)out.set(k,r);
    else out.set(key(only.id,r.ids),{...r,step:only.id});
  }
  return out;
}
const MAX_ROWS=4096, MAX_LINKS=100000;

// Canonicalize group membership, not the internal number assigned on load.
// Any bond leading out of the group invalidates a previous measurement.
function chemistry(doc,ids,step) {
  const inside=new Set(ids),groups=new Map(),bonds=[],parts=[!!doc.arrows.get(step)?.rxn];
  const claims=new Map();
  for(const u of doc.repeatUnits||[]){
    if(u.atoms.some(id=>inside.has(id)))parts.push(['SRU',sorted(u.atoms),u.connect,u.label]);
  }
  for (const id of ids) {
    const a=doc.atoms.get(id);
    if(!a)return null;
    const group=a.mdlRelative||0;
    if(group&&!groups.has(group))groups.set(group,id*Math.sign(group));
    const rec=doc.records.get(a.rec);
    if(rec&&!claims.has(rec))claims.set(rec,[recordSolvate(rec),recordDeclaration(rec),recordPtGeometry(rec)]);
    parts.push([id,a.el,a.label??'',a.charge||0,a.iso||0,a.rad||0,a.hc??null,
      a.nick??null,groups.get(group)||0,claims.get(rec)?.some(Boolean)?claims.get(rec):null]);
    for(const n of doc.bondIdsOf(id)){
      const b=doc.bonds.get(n);
      if(!inside.has(b.a)||!inside.has(b.b))return null;
      if(b.a===id){
        bonds.push(b);
        // A whole-structure flip exchanges solid and hashed wedges to
        // keep absolute configuration. The relative wedge directions and
        // neighbour geometry are compared below by stereoSignature.
        const stereo=b.stereo==='wedge'||b.stereo==='hashw'?'w':b.stereo||'';
        parts.push([b.a,b.b,b.order,stereo,b.ends||null]);
      }
    }
  }
  // A drag can change E/Z or a wedge centre without changing a single
  // bond property. Rigid transforms preserve the same signature.
  if(bonds.some(b=>b.order===2||b.stereo==='wedge'||b.stereo==='hashw'))
    parts.push(stereoSignature(doc,bonds));
  return JSON.stringify(parts);
}

export function readMeasurements(doc,input) {
  const result=new Map(),used=new Set();
  if(!Array.isArray(input)||input.length>MAX_ROWS)return result;
  let links=0;
  for(const r of input){
    if(!r||!Number.isSafeInteger(r.step)||!available(doc,r.step)||!Array.isArray(r.ids)||!r.ids.length||
       (links+=r.ids.length)>MAX_LINKS||!r.ids.every(id=>Number.isSafeInteger(id)&&doc.atoms.has(id)))continue;
    const valid=checkedValues(r);
    if(!valid)continue;
    const ids=sorted(r.ids);
    if(new Set(ids).size!==ids.length||ids.some(id=>used.has(r.step+':'+id)))continue;
    const stamp=chemistry(doc,ids,r.step);
    if(!stamp)continue;
    for(const id of ids)used.add(r.step+':'+id);
    result.set(key(r.step,ids),{step:r.step,ids,stamp,...valid});
  }
  return assignFirstStep(doc,result);
}

export function documentMeasurements(doc) {
  const result=[];
  for(const r of doc.measurements.values()){
    if(available(doc,r.step)&&r.stamp===chemistry(doc,r.ids,r.step))result.push(plain(r));
  }
  return result;
}

// The tab's history object survives undo/redo, but never a different file.
// Keep private drafts separate from native documents and clipboard fragments.
export function beginWorksheet(app,arrow) {
  const {doc,history}=app,step=arrow?.id||0;
  const drafts=history.worksheetDrafts??=new Map();
  const current=assignFirstStep(doc,doc.measurements);
  const stored=new Map([...current].filter(([,r])=>r.step===step));
  const otherSteps=[...current.values()].some(r=>r.step!==step&&available(doc,r.step)&&
    r.stamp===chemistry(doc,r.ids,r.step));
  const local=assignFirstStep(doc,drafts);
  // With a saved table present, trials on a different selection are
  // private to that exact selection. They must not shadow the saved table,
  // even if the user changes views without closing the window.
  const scopes=history.worksheetScopes??=new Map();
  const edits=new Map(),metadata=new WeakMap(),base=new Map();
  let view='',work=base;
  let active=[],different=false,changed=false,choice,clear=false;
  const entry=r=>{
    const {step,ids,stamp}=metadata.get(r);
    const valid=checkedValues(r);
    return valid&&{step,ids,stamp,...valid};
  };
  const data={
    savedAtoms:[...stored.values()].flatMap(r=>r.ids).filter(id=>doc.atoms.has(id)),
    otherSteps,
    get different(){return different;},
    get clearAll(){return clear;},
    set clearAll(v){if(v!==clear){clear=v;changed=true;}},
    get keep(){return !clear&&(choice??(stored.size>0&&!different));},
    set keep(v){choice=v;changed=true;},
    restore(row,defaults){
      const ids=sorted(row.atoms), k=key(step,ids), stamp=chemistry(doc,ids,step);
      metadata.set(row,{k,step,ids,stamp});
      const r=work.get(k)||(view&&scopes.get(view)?.get(k))||stored.get(k)||local.get(k);
      Object.assign(row,r&&stamp&&r.stamp===stamp?values(r):defaults);
      if(r&&stamp&&r.stamp===stamp)data.restored=true;
      return !!r&&r.stamp!==stamp||(!r&&[...stored.values(),...local.values()].some(item=>
        item.step===step&&item.ids.some(id=>ids.includes(id))));
    },
    show(rows){
      active=rows;
      const keys=stored.size?rows.map(r=>key(step,sorted(r.atoms))):[];
      different=stored.size>0&&(stored.size!==rows.length||keys.some(k=>!stored.has(k)));
      view=different&&rows.length?keys.sort().join(';'):'';
      if(view&&!edits.has(view))edits.set(view,new Map());
      work=view?edits.get(view):base;
      // Consent to replace an existing worksheet belongs to one scope.
      if(stored.size)choice=undefined;
    },
    update(rows){
      if(active!==rows)data.show(rows);
      for(const r of rows){
        const {k,stamp}=metadata.get(r);
        const item=stamp&&entry(r);
        if(item)work.set(k,item);
      }
      changed=true;
    },
    commit(){
      if(!changed||app.doc!==doc||app.history!==history||history.pending)return;
      // Drafts can span views. A saved step, however, must correspond
      // exactly to the one table whose results the user can see.
      if(local!==drafts){
        drafts.clear();
        for(const [k,r] of local)drafts.set(k,r);
      }
      for(const [tag,values] of edits){
        if(!values.size)continue;
        scopes.delete(tag);
        if(!clear&&!(data.keep&&tag===view))scopes.set(tag,values);
        if(scopes.size>32)scopes.delete(scopes.keys().next().value);
      }
      for(const [k,r] of base){
        drafts.delete(k);drafts.set(k,r);
        if(drafts.size>MAX_ROWS)drafts.delete(drafts.keys().next().value);
      }
      if(!clear&&(!active.length||(!data.keep&&(!stored.size||different))))return;
      const next=clear?new Map():new Map(current);
      for(const k of stored.keys())next.delete(k);
      if(data.keep){
        for(const row of active){
          const {k,stamp}=metadata.get(row);
          const item=stamp&&entry(row);
          if(!item)return false;
          next.set(k,item);
        }
      }
      if(next.size>MAX_ROWS||[...next.values()].reduce((n,r)=>n+r.ids.length,0)>MAX_LINKS)return false;
      if(next.size===doc.measurements.size&&[...next].every(([k,r])=>{
        const prev=doc.measurements.get(k);
        return prev&&r.stamp===prev.stamp&&fields.every(f=>r[f]===prev[f]);
      }))return;
      history.run(()=>{doc.measurements=next;doc.touchGeometry();});
    },
  };
  return data;
}
