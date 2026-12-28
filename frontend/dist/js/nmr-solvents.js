import {features} from './nmr-features.js';
import {evaluateShift,predictSites,readModel} from './nmr.js';
import {solventContext} from './solvent-context.js';

// Reference peak positions in ppm (Fulmer et al., Organometallics 2010,
// DOI 10.1021/om100106e). These are optional guides, not predicted signals.
export const solvents=Object.freeze({
  'CDCl3':   {label:'CDCl₃',     '1H':[7.26], '13C':[77.16]},
  'DMSO-d6': {label:'DMSO-d₆',   '1H':[2.50], '13C':[39.52]},
});
// One audited set for both axes, including heteronuclear correlations.
export const media=Object.freeze(Object.keys(solvents));
const eligible=k=>k==='1H'||k==='13C';
let loading;
export function loadSolvents() {
  if(!loading)loading=Promise.all([readModel('reference'),readModel('solvents')])
    .then(([ref,diff])=>({ref,diff})).catch(e=>{loading=null;throw e;});
  return loading;
}
export function solventAllowed(data,k,medium) {
  if(!medium)return true;
  if(!eligible(k)||!media.includes(medium))return false;
  const ref=data?.ref?.models?.[k],diff=data?.diff?.models?.[k];
  const usable=m=>!!(m?.stats?.enabled&&m.trees?.length);
  return medium==='CDCl3'?usable(ref?.CDCl3):usable(ref?.CDCl3)&&!!diff?.[medium]?.trees?.length;
}

// Per-atom corrections for directly assigned solvents. For other solvents
// the change is a function of CDCl3 shift, integration and solute context;
// NMRexp observations are not labelled as atom assignments.
export function inSolvent(g,base,data,k,medium) {
  if(!medium||!base)return base;
  if(!solventAllowed(data,k,medium))throw Error('Unsupported solvent');
  const direct=medium==='CDCl3',paired=data.diff?.models?.[k]?.[medium];
  const reference=data.ref.models[k].CDCl3;
  const ctx=solventContext(g);
  return base.map(a=>{
    if(!Number.isFinite(a.delta))return a;
    if(a.exchange&&!direct)return {...a,generic:true};
    const ref=a.delta+evaluateShift(reference,features(g,a.indices[0]).values);
    const x=[Math.round(ref*100),k==='1H'?a.weight:1,...ctx.values];
    const delta=direct?ref:ref+evaluateShift(paired,x);
    return {...a,delta};
  }).sort((a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity)||a.indices[0]-b.indices[0]);
}

export function predictInSolvent(g,model,data,medium) {
  return inSolvent(g,predictSites(g,model),data,model.key,medium);
}

export function compareSites(primary,reference) {
  const token=r=>r.indices[0]+(r.part||'');
  const refs=new Map(reference.map(r=>[token(r),r]));
  return primary.map(a=>{
    const b=refs.get(token(a));
    const valid=Number.isFinite(a.delta)&&Number.isFinite(b?.delta)&&!a.generic&&!b.generic;
    return {...a,reference:valid?b.delta:null,change:valid?a.delta-b.delta:null};
  });
}
