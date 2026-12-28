// Keep the linked text on its usual shaft anchor. Only an explicitly declared,
// complete reagent row on the edited side may move, never an inferred molecule.
import {Doc} from './model.js';
import {tr} from './locale-core.js';
import {conditionNormal} from './condition-parts.js';
import {conditionLayout} from './condition-layout.js';
import {apply,applyConditions} from './condition-format.js';
import {analysisGroups,reactionDefaults} from './stoichiometry.js';
import {atomsBox,refBoxes,separatorCentre} from './arrange.js';
import {graphicAtoms} from './graphics.js';
import {Cells} from './hit-index.js';
import {buildScene,itemBBox,layoutText,segHitsBox} from './render.js';
import {svgDocument} from './svgout.js';
import {unionBox} from './util.js';

const overlap=(a,b)=>a.x1<b.x2&&b.x1<a.x2&&a.y1<b.y2&&b.y1<a.y2;
const pad=(b,w)=>({x1:b.x1-w,y1:b.y1-w,x2:b.x2+w,y2:b.y2+w});
const shifted=(b,x,y)=>({x1:b.x1+x,y1:b.y1+y,x2:b.x2+x,y2:b.y2+y});
const dot=(n,x,y)=>n.x*x+n.y*y;
const far=(n,b)=>dot(n,n.x<0?b.x1:b.x2,n.y<0?b.y1:b.y2);
const near=(n,b)=>dot(n,n.x<0?b.x2:b.x1,n.y<0?b.y2:b.y1);

// Project each mark separately. The empty corners of a slanted molecule's
// bounding box can extend well beyond its actual strokes, even over the shaft.
function innerEdge(n,items){
  let edge=Infinity;
  for(const it of items){
    if(it.t==='line'){
      edge=Math.min(edge,Math.min(dot(n,it.x1,it.y1),dot(n,it.x2,it.y2))-it.w/2);
    }else{
      const b=itemBBox(it);
      if(b)edge=Math.min(edge,near(n,b));
    }
  }
  return edge;
}

function draftOf(doc,e){
  const d=new Doc(),old={};
  d.style=doc.style;d.styles=doc.styles;d.settings=doc.settings;d.nextId=doc.nextId;
  d.arrows.set(e.arrow.id,{...e.arrow});
  for(const [side,t] of Object.entries(e.old)){
    old[side]={...t};d.texts.set(t.id,old[side]);d.arrowCaptions.add(t.id);
  }
  apply(d,e.arrow,old,e.values||{});
  return d;
}

// A long scheme can have hundreds of labels and bonds. Reuse the editor's
// spatial buckets for the lifetime of this dialog. Very broad queries still
// fall back to exact checks over the complete set of strokes.
function structureInk(scene,bl,refs=/^[ab]/){
  const items=scene.items.filter(it=>refs.test(it.ref)),grid=new Cells(3*bl);
  for(const it of items){
    const b=itemBBox(it);
    if(b)grid.add(it,b.x1,b.y1,b.x2,b.y2);
  }
  const near=({x1,x2,y1,y2})=>grid.at({x:(x1+x2)/2,y:(y1+y2)/2},Math.max(x2-x1,y2-y1)/2+1e-6)??items;
  return {box:scene.bbox,near,scene};
}

// A cropped bond can turn an ester into an apparent ether. Expand a
// collision preview to the complete neighbouring structures, preserving the
// original strokes (including stereobonds), atom labels and ring circles.
function contextGroups(doc,scene){
  const groups=new Map();
  for(const g of doc.recordGroups()){
    const part={items:[],box:null};
    for(const ids of g.frags)for(const id of ids){
      groups.set('a'+id,part);
      for(const b of doc.bondIdsOf(id))groups.set('b'+b,part);
    }
  }
  for(const g of doc.graphics.values()){
    const ids=graphicAtoms(g);
    if(!ids?.length)continue;
    const first=groups.get('a'+ids[0]);
    if(ids.every(id=>groups.get('a'+id)===first))groups.set('g'+g.id,first);
  }
  for(const it of scene.items){
    const part=groups.get(it.ref);
    if(!part)continue;
    part.items.push(it);
    part.box=unionBox(part.box,itemBBox(it));
  }
  return groups;
}

// The bounding rectangle of a diagonal bond may enter a label even though
// the stroke never does. Test the rendered segments against actual text runs.
function collision(row,g,exclude){
  if(!overlap(row.box,g.box))return false;
  const ink=g.items.map(itemBBox).filter(Boolean);
  return (row.near?row.near(g.box):row.items).some(it=>{
    if(exclude?.has(it.ref))return false;
    const b=itemBBox(it);
    if(!b||!overlap(b,g.box))return false;
    return ink.some(t=>overlap(b,t)&&(it.t!=='line'||segHitsBox(
      {x:it.x1,y:it.y1},{x:it.x2,y:it.y2},pad(t,it.w/2))));
  });
}

// A clean-up preview is a promise about the resulting drawing. Reject any
// remaining caption clashes with bonds, atom labels, arrows and other text.
// Free editing remains available when the optional clean-up is switched off.
function checkPreview(d,scene){
  if(!d.arrowCaptions.size)return;
  const all=structureInk(scene,d.style.bondLength,/^[abrt]/);
  for(const id of d.arrowCaptions){
    const g=scene.textGeom.get(id);
    if(g&&collision(all,g,new Set(['t'+id])))
      throw Error(tr('排版后会与其他对象重叠。请减小间距或移开相邻对象。'));
  }
}

function source(ui){
  const {doc,ed,app}=ui,hidden=app.history.hidden,locks=doc.editRules?.locks;
  const scene=!hidden&&ed.scene?.doc===doc&&ed.scene.version===doc.version?ed.scene:buildScene(doc);
  const rows=analysisGroups(doc),boxes=refBoxes(scene),cache=new Map(),ink=new Map();
  const sets=refs=>Object.fromEntries(['atoms','bonds','texts'].map(k=>[k,new Set(refs?.[k])]));
  const protectedIds=sets(locks),hiddenIds=sets(hidden);
  for(const it of scene.items)if(it.ref){
    if(!ink.has(it.ref))ink.set(it.ref,[]);
    ink.get(it.ref).push(it);
  }
  const fixed=new Set(doc.editRules?.pins),used=new Set();
  for(const a of doc.arrows.values())for(const part of a.rxn||[])for(const [id] of part){
    if(used.has(id))fixed.add(id);
    used.add(id);
  }
  for(const t of doc.texts.values()){
    if(t.panelFor)fixed.add(t.panelFor);
    for(const id of t.gen?.atoms||[])fixed.add(id);
  }
  for(const g of doc.graphics.values())for(const id of graphicAtoms(g)||[])fixed.add(id);
  for(const u of doc.repeatUnits||[])for(const id of u.atoms)fixed.add(id);
  const plus=[...doc.texts.values()].filter(t=>t.text==='+'&&!t.chem&&!t.arrowAnchor&&!t.gen&&
    !t.rotation&&!t.panelFor&&t.align==='center'&&t.size===Math.round(doc.style.bondLength*8)/10);
  function rowFor(arrow,side){
    const key=arrow.id+side;
    if(cache.has(key))return cache.get(key);
    cache.set(key,null);
    const n=conditionNormal(arrow,side),bl=doc.styleOf(arrow).bondLength;
    const {source}=reactionDefaults(doc,arrow,rows);
    if(!source)return null;
    const parts=[];
    for(const [row,role] of source.roles)if(role==='agent'&&dot(n,row.x-arrow.x1,row.y-arrow.y1)>0)
      parts.push({ids:row.atoms,box:atomsBox(doc,scene,row.atoms)});
    if(!parts.length)return null;
    const atoms=parts.flatMap(p=>p.ids),bonds=[...new Set(atoms.flatMap(id=>doc.bondIdsOf(id)))],texts=[];
    let held=!!arrow.grp||atoms.some(id=>fixed.has(id));
    // A plus in a row of co-reagents is ordinary text. Carry only a unique
    // import-style separator at the exact optical midpoint of adjacent boxes.
    parts.sort((p,q)=>p.box.x1-q.box.x1);
    for(let i=1;i<parts.length;i++){
      const a=parts[i-1].box,b=parts[i].box;
      const x=(a.x2+b.x1)/2,y=(a.y1+a.y2+b.y1+b.y2)/4;
      const matches=plus.filter(t=>Math.abs(t.x-x)<.01&&Math.abs(separatorCentre(t,scene)-y)<.01);
      if(matches.length===1&&a.x2<b.x1&&Math.abs(arrow.y1-arrow.y2)<.01)texts.push(matches[0].id);
      else held=true;
    }
    let visible=true;
    const refs=new Set();
    for(const [kind,ids] of Object.entries({atoms,bonds,texts}))for(const id of ids){
      if(hiddenIds[kind].has(id))visible=false;
      if(protectedIds[kind].has(id)||doc[kind].get(id)?.grp)held=true;
      refs.add(kind[0]+id);
    }
    const items=[...refs].flatMap(ref=>ink.get(ref)||[]);
    const box=[...refs].reduce((b,k)=>unionBox(b,boxes.get(k)),null);
    if(!box)return null;
    const row={atoms,bonds,texts,n,bl,held:held||!visible,visible,refs,items,box};
    cache.set(key,row);
    return row;
  }
  return {boxes,rowFor,hidden};
}

function propose(row,g,caption){
  const {n,bl,box}=row;
  // Retain the full line box, including script extents, between the shaft
  // and the structure. Tangential positions and all bond vectors stay fixed.
  const edge=innerEdge(n,row.items),distance=far(n,g.box)-edge+Math.max(2,bl*.2);
  const dx=n.x*distance,dy=n.y*distance;
  const margin=Math.max(1,bl*.1),sweep=pad(unionBox(box,shifted(box,dx,dy)),margin);
  return {row,caption,dx,dy,sweep,hits:b=>overlap(b,sweep)&&far(n,b)>edge-margin};
}

function place(doc,{row,dx,dy}){
  for(const kind of ['atoms','texts'])for(const id of row[kind]){
    const t=doc[kind].get(id);t.x+=dx;t.y+=dy;
  }
}

// One read-only index per open dialog. Build private arrow/caption drafts
// only where they are needed, so typing never clones the whole document.
export function conditionSpacing(ui,h,arrows){
  const layout=conditionLayout(ui,h,arrows,checkPreview);
  const {doc,app}=ui;
  const check=h('input',{type:'checkbox',checked:true});
  const choice=h('div',{hidden:true},h('label',{class:'check'},check,tr('移开重叠的试剂结构')));
  const warning=h('div',{hidden:true,class:'warntext',role:'status'},tr('条件与试剂结构重叠，请调整位置。'));
  const controls=h('div',{class:'condition-spacing',hidden:true},choice,warning);
  let index,artwork,groups,original;
  function prepare(plans){
    for(const refs of [doc.editRules?.locks,app.history.hidden])if(refs){
      const arrows=new Set(refs.arrows),texts=new Set(refs.texts);
      if(plans.some(p=>arrows.has(p.arrow.id)||Object.keys(p.values).some(side=>texts.has(p.old[side]?.id))))
        throw Error(tr('选区包含锁定或隐藏的对象。'));
    }
    const arranged=layout.prepare?.(plans);
    if(arranged){controls.hidden=true;return arranged;}
    const candidates=[],moved=[],captions=new Map(),drafts=new Map();
    const agents=plans.some(p=>p.arrow.rxn?.[1]?.length&&Object.values(p.values).some(v=>v.text.trim()));
    const conflicts=new Set(),edited=plans.some(e=>Object.keys(e.values).length);
    const inspect=doc.atoms.size&&!app.history.hidden&&(edited||doc.arrowCaptions.size);
    if(inspect){
      // Include collisions that already existed when opening an older file,
      // but discard the original clash as soon as its caption is replaced.
      if(!artwork){
        artwork=structureInk(ui.ed.currentScene(),doc.style.bondLength);
        original=new Map();
        const selected=new Set(arrows.map(a=>a.id));
        for(const id of doc.arrowCaptions){
          const step=doc.texts.get(id)?.arrowAnchor?.id,g=artwork.scene.textGeom.get(id);
          if(selected.has(step)&&g&&collision(artwork,g))original.set(id,step);
        }
      }
      if(original.size){
        const replaced=new Set(plans.flatMap(p=>Object.keys(p.values).map(side=>p.old[side]?.id)));
        for(const [id,step] of original)if(!replaced.has(id))conflicts.add(step);
      }
    }
    if(agents||inspect&&edited){
      if(agents&&(!index||index.hidden!==app.history.hidden))index=source(ui);
      for(const e of plans){
        const d=draftOf(doc,e);
        drafts.set(e.arrow.id,d);
        for(const t of d.texts.values()){
          const side=t.arrowAnchor.side;
          if(!e.values[side])continue;
          const g=layoutText(d,t);
          captions.set(t,g.box);
          const row=agents&&e.arrow.rxn?.[1]?.length?index.rowFor(e.arrow,side):null;
          if(row&&collision(row,g))candidates.push({...propose(row,g,t),arrow:e.arrow});
          // The reagent row has a separate move/decline control. Report a
          // collision with any other structure even on a hand-drawn step.
          if(inspect&&collision(artwork,g,row?.refs))conflicts.add(e.arrow.id);
        }
      }
      for(const m of candidates){
        if(m.row.held||Object.values(m.sweep).some(v=>!Number.isFinite(v)||Math.abs(v)>=1e7))continue;
        let clear=true;
        for(const [ref,b] of index.boxes){
          // A normal translation is strictly away from the associated shaft.
          if(m.row.refs.has(ref)||ref==='t'+m.caption.id||ref==='r'+m.arrow.id)continue;
          if(m.hits(b)){clear=false;break;}
        }
        for(const [t,b] of captions)if(t!==m.caption&&m.hits(b))clear=false;
        if(clear&&!moved.some(q=>overlap(q.sweep,m.sweep)))moved.push(m);
      }
    }
    controls.hidden=!candidates.length;
    choice.hidden=!moved.length;
    warning.hidden=check.checked&&moved.length===candidates.length;
    const moves=check.checked?moved:[];
    function preview(e){
      const d=drafts.get(e.arrow.id)||draftOf(doc,e);
      const dx=Math.abs(e.arrow.x2-e.arrow.x1),dy=Math.abs(e.arrow.y2-e.arrow.y1);
      const width=Math.hypot(dx,dy);
      const wide=[...d.arrowCaptions].some(id=>{
        const {box}=layoutText(d,d.texts.get(id));
        return dx*(box.x2-box.x1)+dy*(box.y2-box.y1)>width*(width+1);
      });
      for(const m of candidates)if(m.arrow===e.arrow&&m.row.visible){
        for(const kind of ['atoms','bonds','texts'])for(const id of m.row[kind])d[kind].set(id,{...doc[kind].get(id)});
        if(moves.includes(m))place(d,m);
        d.touch();
      }
      const scene=buildScene(d);
      let {items,bbox}=scene;
      if(conflicts.has(e.arrow.id)){
        groups??=contextGroups(doc,artwork.scene);
        const bounds=pad(bbox,doc.styleOf(e.arrow).bondLength),parts=new Set();
        const kept=new Set(candidates.filter(m=>m.arrow===e.arrow).flatMap(m=>[...m.row.refs]));
        for(const it of artwork.near(bounds)){
          const b=itemBBox(it),part=groups.get(it.ref);
          if(part&&b&&overlap(b,bounds)&&!kept.has(it.ref))parts.add(part);
        }
        for(const part of parts)bbox=unionBox(bbox,part.box);
        items=[...parts].flatMap(p=>p.items).concat(items);
      }
      const image='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgDocument(items,bbox,{margin:5}));
      return {image,wide};
    }
    function commit(){
      // Respect an explicit opt-out or a protected reagent even if the user
      // has previously enabled live reflow for this route.
      if(moves.length<candidates.length&&app.history.pending)app.history.pending.skipLayout=true;
      applyConditions(doc,plans);
      for(const m of moves)place(doc,m);
      if(moves.length)doc.touchGeometry();
    }
    return {preview,commit,conflicts};
  }
  return {controls,prepare,layout:layout.control};
}
