import { tr } from './locale-core.js';
import { analyzeSites } from './chem.js';
import { sameEditValue } from './edit-rules.js';
import { cleanEnds, takeFreePlace } from './label-ends.js';
import { graphicAtoms } from './graphics.js';

const conflict=()=>({ok:false,reason:tr('原子属性冲突，未合并')});
const incompatible=()=>({ok:false,reason:tr('重叠键的键级或标记冲突，未合并。')});
const valence=()=>({ok:false,reason:tr('键级之和超过元素允许的价态。')});
const carries=(a,k)=>a[k]!=null&&a[k]!==0&&a[k]!=='';
function transfer(target,a,b,keys){
  for(const k of keys)if(carries(a,k)){
    if(carries(b,k)&&!sameEditValue(a[k],b[k]))return false;
    target[k]=a[k];
  }
  return true;
}

// Collapsing two ordinary links to one keeps the existing edge ID. A wedge
// encodes a ligand, even if the other edge happens to use the same ink.
// Do not turn a pair of ligands, a query, or two label anchors into one.
function duplicate(next,incoming){
  if(next.order!==incoming.order||next.order===9||next.stereo||incoming.stereo||
     next.ends?.length||incoming.ends?.length||next.cdBond||incoming.cdBond||
     next.crossingOrder||incoming.crossingOrder)return false;
  if(next.order===2){
    let side=incoming.dbl;
    if(next.a!==incoming.a)side=side==='left'?'right':side==='right'?'left':side;
    if(side&&side!=='auto'){
      if(next.dbl&&next.dbl!=='auto'&&next.dbl!==side)return false;
      next.dbl=side;
    }
  }
  return transfer(next,incoming,next,['sid','color','hl']);
}

function protectedRefs(doc,src,dst,changes,removed){
  const rules=doc.editRules;
  const hit=list=>list?.includes(src)||list?.includes(dst);
  const lost=scope=>scope?.atoms?.includes(src)||scope?.bonds?.some(id=>removed.has(id));
  if(rules?.pins?.includes(src)||hit(rules?.locks?.atoms)||lost(rules?.route?.scope))return true;
  if(rules?.locks){
    const atoms=new Set(rules.locks.atoms),edges=new Set(rules.locks.bonds);
    for(const id of changes){
      const b=doc.bonds.get(id);
      if(edges.has(id)||atoms.has(b.a)||atoms.has(b.b))return true;
    }
  }
  if(doc.regions.some(lost))return true;
  // A nested unit can become identical to its parent after one vertex
  // disappears. afterAtomEdit would otherwise keep only one definition.
  if(doc.repeatUnits.length>1&&doc.repeatUnits.some(u=>u.atoms.includes(src))){
    const sets=new Set();
    for(const u of doc.repeatUnits){
      const ids=[...new Set(u.atoms.map(i=>i===src?dst:i))].sort((a,b)=>a-b).join(',');
      if(sets.has(ids))return true;
      sets.add(ids);
    }
  }
  for(const g of doc.graphics.values()){
    const ids=graphicAtoms(g);
    if(ids?.includes(src)&&(ids.includes(dst)||rules?.locks?.graphics?.includes(g.id)))return true;
  }
  // Keep the explicit transfer rules for SDF records, import warnings and
  // atom data. These other identities are not remapped by mergeAtom.
  for(const t of doc.texts.values())if(t.gen?.atoms?.includes(src)||
    t.panelFor===src&&rules?.locks?.texts?.includes(t.id))return true;
  for(const r of doc.arrows.values())if(r.rxn?.some(row=>row.some(([id])=>id===src||id===dst)))return true;
  for(const m of doc.measurements.values())if(m.ids?.includes(src))return true;
  return doc.yieldLinks.some(m=>m.ids?.includes(src))||doc.notebook.some(n=>
    n.ids?.includes(src)||n.design?.ids?.includes(src)||n.assignments?.rows?.some(r=>r.ids?.includes(src)));
}

// Shadow only the redirected edges. Keep all other neighbours visible,
// including attachment sites on an abbreviation or a donor to boron.
// The normal atom analysis also handles fixed H and high valences.
function projected(doc,src,target,edges,removed){
  const dst=target.id,view=Object.create(doc);
  const links=[...doc.bondIdsOf(dst),...doc.bondIdsOf(src)].filter(id=>!removed.has(id));
  view.atoms={get:id=>id===dst?target:id===src?undefined:doc.atoms.get(id)};
  view.bonds={get:id=>edges.has(id)?edges.get(id):doc.bonds.get(id)};
  view.bondIdsOf=id=>{
    if(id===dst)return links;
    if(id===src)return [];
    const ids=doc.bondIdsOf(id);
    return removed.size?ids.filter(b=>!removed.has(b)):ids;
  };
  return view;
}

function issue(r){
  return r.err?'valence':r.unlocated?'anchor':r.kind==='abbr'&&r.warn?'label':'';
}

function newlyInvalid(before,after,src,dst,affected){
  const info=analyzeSites(after,Array.from(affected,id=>after.atoms.get(id)));
  let old;
  for(const id of affected){
    const r=info.get(id),why=issue(r);
    if(!why)continue;
    old ||= analyzeSites(before,[src,...affected].map(id=>before.atoms.get(id)));
    // A pre-existing exceptional state is not itself a reason to block an
    // edit. It cannot excuse a new violation at the other atom, however.
    const already=(id===dst?[src,dst]:[id]).some(k=>{
      const a=before.atoms.get(k),b=after.atoms.get(id),prior=old.get(k);
      return issue(prior)===why&&r.bondSum<=prior.bondSum&&after.degree(id)<=before.degree(k)&&
        ['el','label','charge','rad','hc','nick'].every(key=>sameEditValue(a[key],b[key]));
    });
    if(!already)return why==='valence'?valence():conflict();
  }
  return null;
}

// Compute exactly the edges which will be installed, without editing the
// live graph, assigning IDs, touching history, or mutating an incoming hint.
export function planMerge(doc,s,d,merged){
  const src=s.id,dst=d.id;
  if(!transfer(merged,s,d,['sid','color','hl','lp','grp','tilt']))return conflict();
  if(s.label&&d.label&&(!sameEditValue(s.nick,d.nick)||!sameEditValue(s.cdElements,d.cdElements)))
    return conflict();
  if(s.mdlRelative&&d.mdlChiral||s.mdlChiral&&d.mdlRelative)return conflict();
  if(s.cshow||d.cshow)merged.cshow=true;
  if(merged.label){
    const nick=(s.label===merged.label&&s.nick)||(d.label===merged.label&&d.nick);
    if(nick)merged.nick=nick;
  }
  const target={...d,...merged};
  const edges=new Map(),removed=new Set(),affected=new Set([dst]);
  const redirects=doc.bondIdsOf(src),fixed=doc.bondIdsOf(dst);
  const byEnd=new Map();
  for(const bid of fixed){
    const b=doc.bonds.get(bid);
    byEnd.set(doc.other(b,dst),b);
  }
  const named=a=>!!merged.label&&a.label===merged.label;
  const joining=named(s)===named(d)?[]:named(s)?fixed:redirects;
  for(const bid of redirects){
    const b=doc.bonds.get(bid),o=doc.other(b,src);
    if(o===dst){
      if(b.order===9||b.cdBond||b.ends?.length||b.crossingOrder)return incompatible();
      edges.set(bid,null);removed.add(bid);continue;
    }
    const next={...b,a:b.a===src?dst:b.a,b:b.b===src?dst:b.b};
    const ex=byEnd.get(o);
    if(ex){
      const keep={...ex};
      if(!duplicate(keep,next)||doc.atoms.get(o).mdlRelative||doc.outgoingWedges(o).length)return incompatible();
      edges.set(bid,null);removed.add(bid);
      if(!sameEditValue(keep,ex))edges.set(ex.id,keep);
      affected.add(o);
    }else{
      if(b.ends){
        const ends=cleanEnds(b.ends.filter(([id])=>id!==src||named(s))
          .map(e=>e[0]===src?[dst,e[1],e[2]]:e),[next.a,next.b]);
        if(ends)next.ends=ends;else delete next.ends;
      }
      edges.set(bid,next);
    }
  }
  // Two independently marked stereocentres cannot share one atom ID.
  const marked=id=>doc.atoms.get(id).mdlRelative||doc.outgoingWedges(id).some(b=>!removed.has(b.id));
  if(marked(src)&&marked(dst))return conflict();
  if(merged.nick?.links)for(const id of joining)
    if(!edges.has(id))edges.set(id,{...doc.bonds.get(id)});
  if(protectedRefs(doc,src,dst,edges.keys(),removed))
    return {ok:false,reason:tr('请选用不含锁定、标注或关联数据的独立结构。')};
  for(const atom of [s,d])for(const {atom:n,bond} of doc.neighbors(atom.id)){
    if(n.id!==src&&(n.label||bond.order===9))affected.add(n.id);
  }
  const after=projected(doc,src,target,edges,removed);
  if(merged.nick?.links)for(const id of joining){
    const b=edges.get(id);if(b)takeFreePlace(after,b,[dst]);
  }
  const error=newlyInvalid(doc,after,src,dst,affected);
  if(error)return error;
  return {ok:true,changed:true,merged,edges};
}
