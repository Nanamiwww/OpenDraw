import { tr } from './locale-core.js';
// Plan each cleanup on a copy, including stereo verification, before changing
// the live document. Atom/bond identities, labels, fields and names stay intact.
import * as RDK from './rdkit.js';
import { parseMolfile } from './molfile.js';
import { depictionQuality } from './depiction.js';
import { chelateLayout, spiroLayout, coordinationStar, starLength } from './junction-layout.js';
import { ptGeometryAt } from './pt-geometry.js';
import { printableGeometry } from './coordination-display.js';
import { analyze } from './chem.js';
import { orient, ligandSpans, inkQuality } from './depiction-ink.js';
import { viewIndex, setPaperPositions, projectPlane } from './perspective.js';
import { relaxCrowding, fitLongLinks } from './depiction-spacing.js';
import { labelRoom } from './label-places.js';
import { frameworkLayout } from './framework-layout.js';
import { median } from './util.js';
import { Doc } from './model.js';

// Join disconnected pieces only when they belong to the same explicit record
// (e.g. a salt); unrelated structures on a reaction canvas stay separate.
export function cleanupGroups(doc, fragments) {
  const all = doc.fragments(), active = new Set(fragments.flat()), groups = [], seen = new Set();
  const records = new Map();
  for (const f of all) {
    const r = doc.atoms.get(f[0])?.rec;
    if (r && f.every(id => doc.atoms.get(id)?.rec === r)) {
      if (!records.has(r)) records.set(r, []);
      records.get(r).push(...f);
    }
  }
  for (const f of all) {
    if (!f.some(id => active.has(id)) || f.some(id => seen.has(id))) continue;
    const r = doc.atoms.get(f[0])?.rec;
    const ids = r && f.every(id => doc.atoms.get(id)?.rec === r) ? records.get(r) : f;
    ids.forEach(id => seen.add(id)); groups.push(ids);
  }
  return groups;
}

function applyCoordinates(doc, graph, mol, ids, bl) {
  const k = starLength(mol,bl,doc.styleOf(doc.atoms.get(ids[0])).labelSize) / (median(mol.bonds.map(b => Math.hypot(mol.atoms[b.a].x - mol.atoms[b.b].x, mol.atoms[b.a].y - mol.atoms[b.b].y))) || 1);
  let cx = 0, cy = 0, nx = 0, ny = 0;
  for (const id of ids) { const a = doc.atoms.get(id); cx += a.x; cy += a.y; }
  for (let i = 0; i < graph.atoms.length; i++) { nx += mol.atoms[i].x; ny += mol.atoms[i].y; }
  cx /= ids.length; cy /= ids.length; nx /= ids.length; ny /= ids.length;
  graph.atoms.forEach((a, i) => {
    const at = doc.atoms.get(a.docId); at.x = cx + (mol.atoms[i].x - nx) * k; at.y = cy + (mol.atoms[i].y - ny) * k;
  });
  const bonds = doc.bondsWithin(new Set(ids));
  for (const b of bonds) if (b.stereo === 'wedge' || b.stereo === 'hashw') b.stereo = '';
  for (const b of mol.bonds) {
    if (b.stereo !== 'wedge' && b.stereo !== 'hashw') continue;
    const A = graph.atoms[b.a]?.docId, B = graph.atoms[b.b]?.docId;
    if (A == null || B == null) continue;
    const bd = doc.bondBetween(A, B);
    if (bd?.order === 1) { bd.stereo = b.stereo; bd.a = A; bd.b = B; }
  }
  doc.touch();
  // The visual scorer spaces disconnected components after rotation.
  // Recentring there keeps the centroid fixed across repeated cleanup.
}

// A horizontal chain may not fit between two reaction arrows. Try the
// perpendicular orientations before rejecting it. Recheck the actual ink:
// e.g. an NH₂ label stays horizontal as the rest of the drawing rotates.
function fitPerpendicular(choices,position,ids,options,bl,current,identity,docToMolfile) {
  for(const c of choices){
    if(c.preferred)continue;
    const {copy}=c,atoms=[...copy.atoms.values()],room=labelRoom(copy);
    const x=atoms.reduce((s,a)=>s+a.x,0)/atoms.length;
    const y=atoms.reduce((s,a)=>s+a.y,0)/atoms.length;
    const points=atoms.map(a=>({x:a.x,y:a.y}));
    for(const sign of [1,-1]){
      const turn=p=>({x:x-sign*(p.y-y),y:y+sign*(p.x-x)});
      if(room)room.open(turn);
      else for(const [i,a]of atoms.entries())Object.assign(a,turn(points[i]));
      copy.touchGeometry();
      const placement=position(copy);
      if(!placement)continue;
      const {ink}=orient(copy,bl,false);
      if(ink.hidden>current.ink.hidden||ink.collisions>current.ink.collisions||ink.score>c.ink.score+1)continue;
      const mb=docToMolfile(copy,ids,options).molblock;
      if(RDK.depictionIdentity(mb,c.unsanitized)!==c.identity)continue;
      if(identity&&RDK.mappedDepictionIdentity(mb)!==identity)continue;
      return {best:c,move:placement};
    }
  }
  return {};
}

export function cleanCoordinates(doc, fragments, docToMolfile, cleanupPlacement = null,{separate=false,collect=null}={}) {
  const result = { changed: 0, unchanged: 0, single: 0, failed: [], methods: [] };
  const groups=separate?fragments:cleanupGroups(doc,fragments),place=cleanupPlacement?.(doc,groups);
  const views=viewIndex(doc);
  for (const ids of groups) {
    if (ids.length < 2) { result.single++; continue; }
    try {
      // These molblocks supply coordinates only. The authoritative Pt
      // geometry stays in the original record throughout this edit.
      const originalBonds = doc.bondsWithin(new Set(ids));
      const coordinateOptions = { expand: false, geometryInRecord: true, tell: originalBonds.some(b => b.order === 2 || b.stereo === 'wedge' || b.stereo === 'hashw') };
      const { graph, molblock } = docToMolfile(doc, ids, coordinateOptions);
      if (RDK.tooLarge(molblock)) { result.failed.push({ ids, reason: tr('结构过大，超出排布引擎的处理范围') }); continue; }
      const input = parseMolfile(molblock);
      const bl = doc.styleOf(doc.atoms.get(ids[0])).bondLength, candidates = [];
      const snapshot=()=>{
        const copy = new Doc();
        copy.style = doc.style; copy.styles = doc.styles; copy.settings = doc.settings;
        copy.records = doc.records; copy.checks = doc.checks;
        for (const id of ids) {
          const atom={...doc.atoms.get(id)}, flat=views.get(id);
          if (flat) { atom.x=flat.x; atom.y=flat.y; delete atom.tilt; }
          copy.atoms.set(id,atom);
        }
        for (const bond of originalBonds) copy.bonds.set(bond.id, { ...bond });
        return copy;
      };
      // the layout alone: a molblock has no room for the length of labels such
      // as CH2CH2O in a chain
      const quality=text=>depictionQuality(parseMolfile(text));
      const source=snapshot(),layouts=RDK.relayoutCandidates(molblock);
      const identity=RDK.mappedDepictionIdentity(molblock);
      const info=analyze(source),index=new Map(graph.atoms.map((a,i)=>[a.docId,i]));
      const regular=info.rings.list.filter(r=>r.size===6&&r.bonds.filter(i=>source.bonds.get(i).order===2).length>=2)
        .map(r=>r.atoms.map(i=>index.get(i)));
      const centre=input.bonds.find(b=>b.order===9)?.b;
      const metal=centre==null?null:source.atoms.get(graph.atoms[centre]?.docId);
      const geometry=metal&&printableGeometry(source,metal,info)?ptGeometryAt(source,metal.id):null;
      const star=coordinationStar(input,geometry);
      if(layouts.length){
        const radial=star||chelateLayout(input),spiro=spiroLayout(input);
        if(radial)layouts.push({...layouts[0],engine:'Coordination',coordinates:radial});
        if(identity&&!input.atoms.some(a=>a.mdlRelative||a.label)){
          for(const layout of layouts.slice()){
            if(layout.coordinates)continue;
            const frame=frameworkLayout(parseMolfile(layout.molblock,{smilesDepiction:true}));
            if(!frame)continue;
            layouts.push({...layout,engine:'Framework',coordinates:frame});
            break;
          }
        }
        if(spiro)layouts.push({...layouts[0],engine:'Spiro',coordinates:spiro});
      }
      for (const c of layouts) {
        try {
          // General depictors do not know about record fields. Never let
          // them override a validated explicit square/octahedral assignment.
          if(star?.declared&&c.coordinates!==star)continue;
          const m = c.coordinates || parseMolfile(c.molblock);
          if (m.atoms.length !== input.atoms.length || m.bonds.length !== input.bonds.length) continue;
          // Index mapping is contractual, not inferred from a same-size graph.
          if (m.atoms.some((a, i) => ['el','iso','charge','rad'].some(k => (a[k] || 0) !== (input.atoms[i][k] || 0)))) continue;
          const pairs = new Set(input.bonds.map(b => [Math.min(b.a,b.b),Math.max(b.a,b.b)].join(':')));
          if (m.bonds.some(b => !pairs.has([Math.min(b.a,b.b),Math.max(b.a,b.b)].join(':')))) continue;
          // Candidate layouts only change coordinates and wedge directions in
          // this complete group. Other records, graphics and history can stay put.
          if(!c.coordinates){
            const relieved=relaxCrowding(m,regular);
            if(relieved)layouts.push({...c,coordinates:relieved});
            const fitted=fitLongLinks(m);
            if(fitted)layouts.push({...c,coordinates:fitted});
          }
          const copy=snapshot();
          applyCoordinates(copy, graph, m, ids, bl);
          const visual=orient(copy,bl,!m.framework,!!identity);
          if(c.engine==='Coordination' && !c.fitted && !star && visual.ink.collisions){
            const spans=ligandSpans(copy,graph.atoms.map(a=>a.docId),bl);
            const expanded=chelateLayout(input,spans);
            if(expanded)layouts.push({...c,coordinates:expanded,fitted:true});
          }
          // Check the actual retained bond orders/labels/H counts after copying
          // coordinates and wedges, not just RDKit's intermediate molblock.
          const after = docToMolfile(copy, ids, coordinateOptions).molblock;
          if (RDK.depictionIdentity(after, c.unsanitized) !== c.identity) continue;
          if(identity && RDK.mappedDepictionIdentity(after)!==identity)continue;
          // A verified cage intentionally projects one bridge across
          // another. Do not rank it below a flattened diagram for that.
          const preferred=!!m.framework&&visual.ink.score<.05;
          const score=quality(after)+visual.score;
          candidates.push({copy,score,preferred,engine:c.engine,ink:visual.ink,identity:c.identity,unsanitized:c.unsanitized});
        } catch { /* the other complete candidate can still succeed */ }
      }
      candidates.sort((a,b) => Number(b.preferred)-Number(a.preferred)||a.score-b.score);
      if (!candidates.some(c=>Number.isFinite(c.score))) {
        result.failed.push({ ids, reason: tr('无法保持原结构，请检查原子价态或立体键') }); continue;
      }
      // Keep a demonstrably better manual arrangement; otherwise normalize the
      // bond lengths even if the coordinates differ only by a common scale.
      const current=orient(source,bl,false);
      const before=quality(molblock)+current.score;
      if(collect){collect(candidates,current,ids,bl);continue;}
      const scale=median(originalBonds.filter(b=>b.order!==9).map(b=>{
        const a=source.atoms.get(b.a),c=source.atoms.get(b.b);
        return Math.hypot(a.x-c.x,a.y-c.y);
      }));
      const acceptable=candidates.filter(c=>Number.isFinite(c.score)&&
        c.ink.hidden<=current.ink.hidden&&c.ink.collisions<=current.ink.collisions&&
        (c.preferred||star?.reordered||(c.score<=before+.05&&(c.score<before-.04||Math.abs(scale/bl-1)>=.03))));
      if(!acceptable.length){result.unchanged++;continue;}
      const position=place?.(ids,bl);
      const hasView=ids.some(id=>views.has(id));
      let best,move;
      for(const c of acceptable){
        // Optimise and verify the ordinary depiction first, then restore the
        // chosen viewing direction before testing the placement on paper.
        if (hasView) {
          for (const frag of c.copy.fragments()) {
            const angle=views.get(frag[0])?.tilt;
            if (!angle) continue;
            const coords=frag.map(id=>c.copy.atoms.get(id));
            setPaperPositions(c.copy,projectPlane(coords,angle.x,angle.y,angle.plain));
          }
          const ink=inkQuality(c.copy,bl);
          if (ink.hidden>current.ink.hidden || ink.collisions>current.ink.collisions) continue;
          if (identity && RDK.mappedDepictionIdentity(docToMolfile(c.copy,ids,coordinateOptions).molblock)!==identity) continue;
        }
        const p=position?position(c.copy):{x:0,y:0};
        if(p){best=c;move=p;break;}
      }
      if(!best && !hasView)({best,move}=fitPerpendicular(acceptable,position,ids,coordinateOptions,bl,current,identity,docToMolfile));
      if(!best){
        result.failed.push({ids,reason:tr('周围空间不足，请移开相邻对象后重试')});continue;
      }
      const changed = ids.some(id => { const a = doc.atoms.get(id), b = best.copy.atoms.get(id); return Math.hypot(a.x-b.x-move.x,a.y-b.y-move.y) > .01; }) ||
        originalBonds.some(b => { const c=best.copy.bonds.get(b.id); return b.stereo !== c.stereo || b.a !== c.a || b.b !== c.b; });
      if (!changed) { result.unchanged++; continue; }
      for (const id of ids) {
        const a=doc.atoms.get(id), b=best.copy.atoms.get(id);
        a.x=b.x+move.x; a.y=b.y+move.y;
        if (b.tilt) a.tilt=b.tilt;
      }
      for (const b of originalBonds) { const c=best.copy.bonds.get(b.id); b.stereo=c.stereo; b.a=c.a; b.b=c.b; }
      move.apply?.();
      result.changed++; result.methods.push(best.engine);
    } catch (e) { result.failed.push({ ids, reason: e?.message || tr('无法读取结构进行排布') }); }
  }
  if (result.changed) doc.touch();
  return result;
}
