import { analyze } from './chem.js';
import { freeDirection } from './layout.js';
import { placementAngles } from './bond-placement.js';
import { graphicAtoms } from './graphics.js';
import { drawingNumber } from './graph-limits.js';
import { buildScene, itemsBBox, segHitsBox } from './render.js';
import { v, normAngle, pointSegDist, segIntersect, expandBox, boxesOverlap, inBox } from './util.js';

// The first selected site stays in place. Read the raw Set order from
// the editor. A selected bond can also have its two endpoints selected.
export function joinChoices(doc,sel){
  if(!doc||!sel||sel.texts?.size||sel.arrows?.size||sel.graphics?.size||sel.atoms?.size>4||sel.bonds?.size>2)return [];
  const atoms=[...(sel.atoms||[])],bonds=[...(sel.bonds||[])];
  if(!bonds.length&&atoms.length===2&&atoms.every(id=>doc.atoms.has(id))){
    return doc.fragmentOf(atoms[0]).includes(atoms[1])?[]:['link','merge'];
  }
  if(bonds.length!==2)return [];
  const [first,second]=bonds.map(id=>doc.bonds.get(id));
  if(![1,2].includes(first?.order)||second?.order!==first.order)return [];
  if(atoms.some(id=>![first.a,first.b,second.a,second.b].includes(id)))return [];
  return doc.fragmentOf(first.a).includes(second.a)?[]:['fuse'];
}

const element=new Set(['C','N','O','S','F','Cl','Br','I']);
const atomFields=new Set(['id','x','y','el','charge','iso','rad','hc','label','sid','color','hl','cshow']);
const bondFields=new Set(['id','a','b','order','stereo','dbl','sid','color','hl']);
const extra=(o,fields)=>Object.keys(o).some(k=>!fields.has(k)&&o[k]!=null);
const styleMatches=(a,b)=>['sid','hl','color','cshow'].every(k=>(a[k]??null)===(b[k]??null));

// Do not substitute a new molecule into an experiment, a protected
// selection, a figure region or an imported reaction. Even references
// to *retained* atoms may describe the identity of the old fragment.
function protectedGraph(doc,ids,edges){
  for(const id of ids){
    const a=doc.atoms.get(id);
    if(a.label||a.hc!=null||a.iso||a.charge||a.rad||extra(a,atomFields))return true;
  }
  if(edges.some(b=>b.stereo||extra(b,bondFields)))return true;
  const bondIds=new Set(edges.map(b=>b.id));
  const hits=list=>list?.some(id=>ids.has(id));
  const refs=scope=>hits(scope?.atoms)||scope?.bonds?.some(id=>bondIds.has(id));
  const rules=doc.editRules;
  if(hits(rules?.pins)||refs(rules?.locks)||refs(rules?.route?.scope))return true;
  if(doc.regions.some(refs)||doc.repeatUnits.some(refs)||doc.dataGroups.some(refs))return true;
  for(const t of doc.texts.values())if(ids.has(t.panelFor)||hits(t.gen?.atoms))return true;
  for(const g of doc.graphics.values())if(hits(graphicAtoms(g)))return true;
  for(const ar of doc.arrows.values())if(ar.rxn?.some(row=>row.some(([id])=>ids.has(id))))return true;
  for(const c of doc.checks.values())if(hits(c.focus))return true;
  for(const m of doc.measurements.values())if(hits(m.ids))return true;
  return doc.yieldLinks.some(row=>hits(row.ids))||doc.notebook.some(row=>
    hits(row.ids)||hits(row.design?.ids)||row.assignments?.rows?.some(r=>hits(r.ids)));
}

// Keep a small unsaturated ring or a terminal carbonyl, but don't
// create, suppress or reinterpret an acyclic double-bond configuration.
function regularChemistry(doc,ids,bonds,an){
  for(const id of ids){
    const a=doc.atoms.get(id),s=an.info.get(id);
    if(!element.has(a.el)||!s||s.err||s.warn||s.unlocated||s.kind!=='element')return false;
  }
  return bonds.every(b=>{
    if(b.order===1||b.order===3)return true;
    if(b.order!==2)return false;
    if([b.a,b.b].some(id=>doc.atoms.get(id).el==='O'&&doc.degree(id)===1))return true;
    return an.rings.byBond.get(b.id)?.some(i=>an.rings.list[i].size<=7);
  });
}

// Two ordinary Kekulé rings may keep their common double bond. Do not
// reinterpret a general alkene as an aromatic junction or change the
// drawing's requested double-bond alignment. The joining carbons must
// each have a replaceable H and the ring must be an isolated regular hexagon.
function phenylEdge(doc,edge,rings){
  const list=rings.byBond.get(edge.id);
  if(list?.length!==1||doc.degree(edge.a)!==2||doc.degree(edge.b)!==2)return false;
  const ring=rings.list[list[0]];
  if(ring.size!==6||ring.bonds.length!==6)return false;
  const parity=ring.bonds.indexOf(edge.id)%2;
  const bl=v.dist(doc.atoms.get(edge.a),doc.atoms.get(edge.b));
  if(bl<1e-4)return false;
  return ring.bonds.every((id,i)=>{
    const b=doc.bonds.get(id),p=doc.atoms.get(b.a),q=doc.atoms.get(b.b);
    if(b.order!==(i%2===parity?2:1)||b.dbl!=='auto')return false;
    return Math.abs(v.dist(p,q)/bl-1)<=.08;
  })&&ring.atoms.every(id=>{
    const a=doc.atoms.get(id);
    return a.el==='C'&&rings.byAtom.get(id)?.length===1&&Math.abs(v.dist(a,ring.center)/bl-1)<=.08;
  });
}

// Each edge may be exposed on only one side. Restrict fusion to the
// outer edge of an unambiguous ring; never mirror a drawing or shuffle
// the existing double bonds to make an over-valent junction appear valid.
function ringSide(doc,edge,rings){
  const cycles=rings.byBond.get(edge.id);
  if(cycles?.length!==1)return 0;
  const cycle=rings.list[cycles[0]];
  if(cycle.size>8)return 0;
  const a=doc.atoms.get(edge.a),axis=v.sub(doc.atoms.get(edge.b),a);
  const eps=.12*(axis.x**2+axis.y**2);
  let side=0;
  for(const id of cycle.atoms){
    if(id===edge.a||id===edge.b)continue;
    const k=v.cross(axis,v.sub(doc.atoms.get(id),a));
    if(Math.abs(k)<=eps||k*side<0)return 0;
    side=Math.sign(k);
  }
  return side;
}

// Express the moving atom's new position and the rotation about it.
// A link joins two free valence directions. A shared site aligns its
// neighbours instead, leaving equal gaps on both sides of a spiro atom.
function poses(doc,mode,first,second,bl,scale){
  const a=doc.atoms.get(first[0]),b=doc.atoms.get(second[0]);
  const turn=(p,i)=>v.angle(v.sub(doc.atoms.get(i),p));
  if(mode==='fuse')return [{origin:a,angle:turn(a,first[1])-turn(b,second[1])}];
  const fixed=doc.neighbors(a.id),moving=doc.neighbors(b.id);
  const trials=[];
  if(mode==='merge'){
    const center=at=>v.angle(freeDirection(doc,at.id));
    if(fixed.length===1){
      if(moving.length===1){
        const ref=turn(b,moving[0].atom.id);
        for(const t of placementAngles(doc,a.id,moving[0].bond.order))trials.push({origin:a,angle:t-ref});
      }else trials.push({origin:a,angle:turn(a,fixed[0].atom.id)-center(b)});
    }else{
      const target=center(a);
      if(moving.length===1)trials.push({origin:a,angle:target-turn(b,moving[0].atom.id)});
      else trials.push({origin:a,angle:target+Math.PI-center(b)});
    }
    return trials;
  }
  for(const x of placementAngles(doc,a.id))for(const y of placementAngles(doc,b.id)){
    const origin=v.add(a,v.fromAngle(x,bl)),angle=normAngle(x+Math.PI-y);
    let rank=0;
    // Prefer zigzag continuation over folding a chain back on itself.
    if(fixed.length===1&&moving.length===1){
      const tip=v.add(origin,v.rot(v.mul(v.sub(moving[0].atom,b),scale),angle));
      rank=Math.round(v.dist(fixed[0].atom,tip)/bl*1e6);
    }
    trials.push({origin,angle,rank});
  }
  return trials.sort((u,w)=>w.rank-u.rank);
}

// Look at the actual re-rendered scene: implicit H counts may have changed
// and the new direction can move an OH or an NH2 to a different side.
function clearDrawing(doc,ids,edges,bl){
  const scene=buildScene(doc),boxes=new Map(),objects=[],pad=.08*bl;
  for(const [id,label] of scene.labels){
    if(!label.hidden&&label.box)boxes.set(id,expandBox(label.box,pad));
  }
  for(const map of [scene.textGeom,scene.arrowGeom,scene.graphicGeom]){
    for(const shape of map.values()){
      const box=itemsBBox(shape.items);
      if(box)objects.push(expandBox(box,pad));
    }
  }
  for(const {box} of scene.repeatGeom){
    const r=Math.hypot(box.width,box.height)/2+pad;
    objects.push({x1:box.x-r,y1:box.y-r,x2:box.x+r,y2:box.y+r});
  }
  const points=doc.atoms;
  const spans=[...doc.bonds.values()].map(b=>[points.get(b.a),points.get(b.b)]);
  const selected=spans.filter(([p])=>ids.has(p.id));
  for(const a of points.values()){
    const own=ids.has(a.id),box=boxes.get(a.id);
    if(own){
      if(objects.some(o=>inBox(a,o)||box&&boxesOverlap(o,box)))return false;
      for(const t of points.values()){
        if(a===t)continue;
        if(v.dist(a,t)<.61*bl)return false;
        const other=boxes.get(t.id);
        if(box&&inBox(t,box)||other&&inBox(a,other)||box&&other&&boxesOverlap(box,other))return false;
      }
    }
    for(const [p,q] of own?spans:selected){
      if(a===p||a===q)continue;
      if(pointSegDist(a,p,q).d<.19*bl||box&&segHitsBox(p,q,box))return false;
    }
  }
  for(const b of edges){
    const a=points.get(b.a),z=points.get(b.b);
    if(!scene.bondGeom.get(b.id)?.items.length||objects.some(o=>segHitsBox(a,z,o)))return false;
    for(const [p,q] of spans){
      if(p===a||p===z||q===a||q===z)continue;
      const cross=segIntersect(a,z,p,q);
      if(cross&&cross.t>=0&&cross.t<=1&&cross.u>=0&&cross.u<=1)return false;
    }
  }
  return true;
}

// Move only the second component. The only deletions are the explicitly
// shared sites and, for fusion, the duplicate edge. Keep bond IDs, endpoint
// order, styles and all other document objects unchanged.
function apply(doc,plan){
  const {mode,first,second,points,rewire,removedBonds,pairs}=plan;
  for(const [id,p] of points)Object.assign(doc.atoms.get(id),p);
  if(mode==='link'){
    const sid=doc.atoms.get(first[0]).sid;
    return doc.addBond(first[0],second[0],sid?{sid}:{}).id;
  }
  for(const id of removedBonds)doc.bonds.delete(id);
  for(const {id,a,b} of rewire)Object.assign(doc.bonds.get(id),{a,b});
  for(const [src] of pairs)doc.atoms.delete(src);
  doc.touch();
}

// Recheck implicit hydrogen accounting rather than relying on a valence
// error flag alone (e.g. an unrequested change in sulfur valence).
function sameAccounting(doc,live,expected,ids,edges){
  const graph=analyze(doc);
  if(!regularChemistry(doc,ids,edges,graph))return false;
  for(const id of ids){
    const prior=live.info.get(id),after=graph.info.get(id),loss=expected.get(id)||0;
    if(after.h!==prior.h-loss||after.bondSum!==prior.bondSum+loss)return false;
  }
  return true;
}

// Validate the complete proposed graph on a detached document. The caller
// can give this same entry point a draft for preview and the live document
// for one history transaction. No planning data from the preview is trusted.
export function joinFragments(doc,sel,mode){
  const fail=reason=>({ok:false,mode,reason});
  if(!joinChoices(doc,sel).includes(mode))return fail('selection');
  if(doc.atoms.size>2400||doc.bonds.size>4800||
     doc.arrows.size+doc.texts.size+doc.graphics.size>1200)return fail('size');
  const fuse=mode==='fuse',link=mode==='link';
  const [u,w]=fuse?[...sel.bonds].map(id=>doc.bonds.get(id)):[...sel.atoms];
  const first=fuse?[u.a,u.b]:[u],second=fuse?[w.a,w.b]:[w];
  const fixed=doc.fragmentOf(first[0]),moved=doc.fragmentOf(second[0]);
  const ids=new Set([...fixed,...moved]);
  if(ids.size>240)return fail('size');
  const edges=doc.bondsWithin(ids);
  if(protectedGraph(doc,ids,edges))return fail('protected');
  const base=analyze(doc);
  if(!regularChemistry(doc,ids,edges,base))return fail('chemistry');
  if(fuse){
    if(!styleMatches(u,w)||u.dbl!==w.dbl)return fail('protected');
    if(u.order===2&&(!phenylEdge(doc,u,base.rings)||!phenylEdge(doc,w,base.rings)))return fail('chemistry');
    const left=ringSide(doc,u,base.rings),right=ringSide(doc,w,base.rings);
    if(!left||!right)return fail('chemistry');
    if(left===right)second.reverse();
  }
  if(!link&&(fixed.length===1||moved.length===1))return fail('chemistry');
  const pointsAt=id=>doc.atoms.get(id);
  const pairs=[],loss=new Map();
  if(link){
    loss.set(u,1);loss.set(w,1);
  }else for(let i=0;i<first.length;i++){
    const a=pointsAt(first[i]),b=pointsAt(second[i]);
    if(a.el!==b.el)return fail('chemistry');
    if(!styleMatches(a,b))return fail('protected');
    const added=base.info.get(b.id).bondSum-(fuse?u.order:0);
    if(added<1)return fail('chemistry');
    loss.set(a.id,added);pairs.push([b.id,a.id]);
  }
  for(const [id,count] of loss)if(base.info.get(id).h<count)return fail('chemistry');
  const length=([a,b])=>v.dist(pointsAt(a),pointsAt(b));
  const typical=(sites,part)=>fuse?length(sites):
    doc.medianBondLength(part)||doc.styleOf(pointsAt(sites[0])).bondLength;
  const bl=typical(first,fixed),other=typical(second,moved),scale=bl/other;
  if(!(bl>1e-4&&scale>=.90&&scale<=1.11))return fail('length');
  const remove=new Map(pairs),removedAtoms=[...remove.keys()],removedBonds=fuse?[w.id]:[];
  const joined=new Set([...ids].filter(id=>!remove.has(id)));
  const rewire=edges.filter(b=>b.id!==removedBonds[0]&&(remove.has(b.a)||remove.has(b.b)))
    .map(b=>({id:b.id,a:remove.get(b.a)??b.a,b:remove.get(b.b)??b.b}));
  const root=pointsAt(second[0]);
  let draft,added,next;
  for(const {origin,angle} of poses(doc,mode,first,second,bl,scale)){
    const points=new Map();
    for(const id of moved){
      if(remove.has(id))continue;
      const p=v.add(origin,v.rot(v.mul(v.sub(pointsAt(id),root),scale),angle));
      if(drawingNumber(p.x)==null||drawingNumber(p.y)==null)return fail('length');
      points.set(id,p);
    }
    const plan={mode,first,second,points,rewire,removedBonds,pairs};
    if(!draft){
      try{draft=doc.clone();}catch{return fail('protected');}
      added=apply(draft,plan);
      next=draft.bondsWithin(joined);
      if(next.length!==edges.length+(link?1:0)-removedBonds.length||
         draft.fragmentOf(first[0]).length!==joined.size||
         !sameAccounting(draft,base,loss,joined,next))return fail('chemistry');
    }else{
      // Alternative openings use the same graph and atom mapping.
      for(const [id,p] of points)Object.assign(draft.atoms.get(id),p);
      draft.touchGeometry();
    }
    if(!clearDrawing(draft,joined,next,bl))continue;
    const addedId=apply(doc,plan);
    const bonds=next.map(b=>b.id===added?addedId:b.id);
    return {ok:true,mode,atoms:[...joined],bonds,keyAtoms:link?[u,w]:first,
      keyBonds:link?[addedId]:fuse?[u.id]:[],removedAtoms,removedBonds,fixed,moved,pairs};
  }
  return fail('overlap');
}
