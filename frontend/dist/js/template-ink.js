// Render a placement with the same bond and label geometry as the committed
// object. Only the local graph belongs to a preview. No clipboard, selection,
// record, undo, or mutable atom from the user's drawing is shared with it.
import { Doc } from './model.js';
import { availableSites,checkJoinedSites,unrelatedContact,SiteError } from './template-site.js';
import { v } from './util.js';
import { mergeTemplate, MERGE_TOL } from './layout.js';
import { buildScene } from './render.js';
import { hitCandidates } from './hit-index.js';
import { itemsToSvg } from './svgout.js';
import { takeFreePlace } from './label-ends.js';

export function stamp(doc, pl, bl, sid) {
  const conflict=unrelatedContact(doc,pl,bl);
  if(conflict)throw new SiteError(conflict);
  return applyStamp(doc,pl,bl,sid);
}

function applyStamp(doc,pl,bl,sid) {
  const tpl = pl.tpl || {
    atoms: pl.pts.map(() => ({el:'C'})),
    bonds: pl.pts.map((_,i) => ({a:i,b:(i+1)%pl.n,order:1})),
  };
  // Shift changes the preferred first bond. The shared valence and
  // pre-existing double bonds still take precedence in a fused ring.
  const ring=pl.kekule ? tpl.atoms.map((_,i)=>(i+(pl.flip?1:0))%tpl.atoms.length) : null;
  const res = mergeTemplate(doc, tpl, pl.pts, pl.forced, {
    bondLength:bl, sid, kekuleRing:ring,
    saturate:!pl.tpl && !pl.kekule, mirror:!!pl.mirror,
  });
  if (pl.linkFrom != null) {
    const id=res.map[tpl.attach||0];
    if (id!==pl.linkFrom && !doc.bondBetween(pl.linkFrom,id)) {
      const anchor=doc.atoms.get(id);
      if(!anchor||!availableSites(doc,anchor))throw new SiteError();
      const link = doc.addBond(pl.linkFrom,id,{order:1});
      if (sid) link.sid=sid;
      takeFreePlace(doc,link);
      res.bonds.push(link.id);
    }
  }
  checkJoinedSites(doc,res,pl.linkFrom);
  return res;
}

function localGraph(ed,pl,bl) {
  if (pl.pts.length>180) return null;
  const source=ed.doc, d=new Doc();
  d.style=source.style;
  d.styles=source.styles;
  d.settings={...source.settings,showStereo:false,showAtomNumbers:false};
  if (!source.atoms.size) return d;
  // Include every contact that might merge plus its neighbours. Local
  // valence decides which edges can take the extra strokes in a fused ring.
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for (const q of pl.pts) {
    left=Math.min(left,q.x);right=Math.max(right,q.x);
    top=Math.min(top,q.y);bottom=Math.max(bottom,q.y);
  }
  const mid={x:(left+right)/2,y:(top+bottom)/2};
  const pad=bl*MERGE_TOL;
  const candidates=hitCandidates(ed)?.atoms.at(mid,Math.max(right-left,bottom-top)/2+pad);
  const ids=new Set(Object.values(pl.forced));
  if (pl.linkFrom!=null) ids.add(pl.linkFrom);
  for (const a of candidates??source.atoms.values()) {
    if (a.x>=left-pad && a.x<=right+pad && a.y>=top-pad && a.y<=bottom+pad) ids.add(a.id);
    if (ids.size>200) return null;
  }
  if (!ids.size) return d;
  const order=new Set(ids);
  // Keep small touched components whole, including fused heterocycles.
  for (const id of order) {
    if (source.bondIdsOf(id).length>32) return null;
    for (const {atom} of source.neighbors(id)) order.add(atom.id);
    if (order.size>240) return null;
  }
  for (const id of order) {
    d.atoms.set(id,structuredClone(source.atoms.get(id)));
    for (const bid of source.bondIdsOf(id)) {
      const b=source.bonds.get(bid);
      if (b.a===id) d.bonds.set(bid,structuredClone(b));
    }
  }
  if (d.bonds.size>400) return null;
  return d;
}

// Test the label at the occupied end of a new single bond *after*
// replacement of its implicit H. A terminal stub supplies the same
// neighbour direction without rendering the whole substituent twice.
export function linkedLabel(ed,id,p,bl) {
  const old=ed.scene?.labels?.get(id);
  if(!old?.runs?.length||old.hidden)return null;
  const d=localGraph(ed,{linkFrom:id,pts:[p],forced:{}},bl);
  if(!d)return old;
  const sid=ed.doc.atoms.get(id)?.sid;
  const a=d.addAtom(p.x,p.y,{sid});
  const b=d.addBond(id,a.id,{order:1,sid});
  takeFreePlace(d,b);
  return buildScene(d).labels.get(id);
}

export function templateInk(ed,pl,bl,sid,color,projected=null) {
  // Include bonds whose endpoints lie outside the preview crop. Test
  // the source graph, since the local copy may omit such a segment.
  const conflict=pl.pts.length<=180&&unrelatedContact(ed.doc,pl,bl,hitCandidates(ed));
  if(conflict){pl.conflict=conflict;return false;}
  const d=localGraph(ed,pl,bl);
  if (!d) return null;
  const prior=new Map([...d.bonds.values()].map(b=>[b.id,b.order]));
  let res;
  try {res=applyStamp(d,pl,bl,sid);}
  catch(error){
    if(!(error instanceof SiteError))throw error;
    return false;
  }
  const ink=new Set(res.created.map(id=>'a'+id));
  for (const b of d.bonds.values()) if (prior.get(b.id)!==b.order) ink.add('b'+b.id);
  for (const g of d.graphics.keys()) ink.add('g'+g);
  const scene=buildScene(d);
  // The same local stamp that produces the ring also knows how many
  // visible hydrogens remain on each existing attachment atom. Reuse it
  // for the overlay, including fusion to an existing heterocycle.
  if(projected&&!ed.doc.settings.showAtomNumbers&&!ed.doc.repeatUnits?.length){
    const touched=new Set(res.map);
    if(pl.linkFrom!=null)touched.add(pl.linkFrom);
    for(const id of res.created)touched.delete(id);
    for(const id of touched){
      const before=ed.scene?.labels?.get(id),after=scene.labels.get(id);
      if(!before?.runs?.length&&!after?.runs?.length)continue;
      const text=l=>l?.runs?.map(r=>r.s).join('')||'';
      if(text(before)!==text(after))projected.set(id,after);
    }
  }
  const items=scene.items.filter(it=>ink.has(it.ref));
  if (!items.length) return null;
  return '<g class="template-preview" opacity=".77" pointer-events="none">'+itemsToSvg(items,()=>color)+'</g>';
}

// Keep the pointer's signed offset independent of bond direction and of
// where along the edge the user pressed. Inside a 3 px dead band use the
// same automatic placement as a click.
export function placementGuide(ed,d,p,free) {
  const doc=ed.doc, hit=d.hit;
  let origin=d.start, side=0;
  if (hit?.type==='atom') origin=doc.atoms.get(hit.id);
  if (hit?.type==='bond') {
    const b=doc.bonds.get(hit.id), A=doc.atoms.get(b.a), B=doc.atoms.get(b.b);
    const offset=v.cross(v.norm(v.sub(B,A)),v.sub(p,A));
    if (Math.abs(offset)*ed.zpx>=3) side=Math.sign(offset);
    origin=v.dist(d.start,A)<=v.dist(d.start,B) ? A : B;
  }
  const angle=Math.atan2(p.y-origin.y,p.x-origin.x), step=Math.PI/12;
  return {side,angle:free ? angle : Math.round(angle/step)*step};
}
