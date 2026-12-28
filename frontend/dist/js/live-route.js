// Live scheme layout uses the incidence graph from *before* the edit.
// A wider ring may now be covering a neighbouring arrow. Resolving the
// endpoints from that overlap would silently reorder the reaction.
import {canvasStructures} from './structure-order.js';
import {Doc} from './model.js';
import {officeDrawingText} from './office-copy.js';
import {buildScene} from './render.js';
import {unionBox} from './util.js';
import {tr} from './locale-core.js';
import {routeBox,routeSource} from './route-source.js';
import {applyRoute,planRoute} from './route-layout.js';
import {atomsBox,arrowBox,graphicBox,textBox,separatorCentre} from './arrange.js';
import {editRules,referenceList,referenceSets,lockChanged,sameEditValue} from './edit-rules.js';

export function rememberLayout(doc,only,options){
  const rules={...doc.editRules};
  if(options)rules.route={...options,scope:referenceList(only),width:Number.isFinite(options.width)?options.width:null};
  else delete rules.route;
  const next=editRules(doc,rules);
  if(options&&!next?.route)throw Error(tr('排版范围过大，请减少结构数量或间距。'));
  // Reopening and confirming a saved route can leave every coordinate
  // and option intact. In that case keep the original history branch.
  if(sameEditValue(doc.editRules??null,next))return;
  doc.editRules=next;
  doc.touchGeometry();
}
const changed=(a,b)=>!sameEditValue(a,b);

export function replaceControl(ui,h){
  const ed=ui.ed,ids=ed.selectedAtomIds(),doc=ui.doc;
  if(!ids.size||ed.sel.arrows.size||ed.sel.graphics.size||ids.size>5000)return {};
  const groups=canvasStructures(doc,ids);
  if(groups.length!==1||groups[0].atoms.length!==ids.size)return {};
  const check=h('input',{type:'checkbox'}),version=doc.version;
  const label=h('label',{class:'check replace-molecule'},check,tr('替换选中的结构'));
  label.title=tr('原结构的自动名称、计量和映射不转移到新结构。');
  const read=()=>{
    if(!check.checked)return null;
    if(ui.doc!==doc||doc.version!==version)throw Error(tr('文档已变化，请重新打开'));
    return ids;
  };
  return {label,read};
}
export function replaceMolecule(app,old,ins){
  const d=app.doc,scope=new Set(ins.atoms);
  const scene=buildScene(d),from=atomsBox(d,scene,old),to=atomsBox(d,scene,scope);
  const dx=center(from,'x')-center(to,'x'),dy=center(from,'y')-center(to,'y');
  for(const id of ins.atoms){const a=d.atoms.get(id);a.x+=dx;a.y+=dy;}
  for(const t of d.texts.values())if(t.gen?.atoms?.some(id=>old.has(id)))d.texts.delete(t.id);
  for(const id of old)d.removeAtom(id);
  for(const a of d.arrows.values())if(a.rxn?.some(group=>group.some(([id])=>old.has(id))))delete a.rxn;
  app.history.pending.replacement={old,ids:ins.atoms};
  d.touch();
  const ed=app.editor;
  ed.clearSelection(false);
  for(const id of ins.atoms)ed.sel.atoms.add(id);
  for(const id of ins.bonds)ed.sel.bonds.add(id);
  ed.selectionChanged();
}
function impacts(old,d,scope){
  const ids=scope.atoms;
  if(changed(old.style,d.style)||changed(old.styles,d.styles)||changed(old.settings,d.settings))return true;
  for(const id of ids){
    const a=old.atoms.get(id),b=d.atoms.get(id);
    if(!b||!a)return true;
    const {x,y}=a;
    if(changed({...b,x,y},a))return true;
  }
  // Pure translations, object drags and view changes are intentional.
  for(const f of old.fragments(ids)){
    let dx,dy;
    for(const id of f){
      const a=old.atoms.get(id),b=d.atoms.get(id);
      if(!b)return true;
      dx??=a.x-b.x;dy??=a.y-b.y;
      if(Math.abs(a.x-b.x-dx)>1e-6||Math.abs(a.y-b.y-dy)>1e-6)return true;
    }
  }
  for(const b of d.bonds.values())if((ids.has(b.a)||ids.has(b.b))&&changed(b,old.bonds.get(b.id)))return true;
  for(const id of scope.bonds)if(!d.bonds.has(id))return true;
  for(const [a,b] of [[d,old],[old,d]])for(const t of a.texts.values()){
    if(!(scope.texts.has(t.id)||scope.arrows.has(t.arrowAnchor?.id)||t.gen?.atoms?.some(id=>ids.has(id))))continue;
    const other=b.texts.get(t.id);
    if(!other||changed(t,{...other,x:t.x,y:t.y}))return true;
  }
  return false;
}
const center=(b,k)=>(b[k+'1']+b[k+'2'])/2;
function refresh(source,doc,replacement){
  const scene=buildScene(doc),bl=doc.style.bondLength;
  const available=referenceSets(),fail=()=>{throw Error(tr('请重新整理反应式以更新关联。'));};
  const use=(kind,ids)=>ids.filter(id=>doc[kind].has(id)&&available[kind].add(id));
  const frames=use('graphics',source.frames);
  const mutable=new Map();
  for(const f of doc.fragments())for(const id of f)mutable.set(id,f);
  const oldAtoms=source.only.atoms;
  const nodes=new Set(source.edges.flatMap(e=>[source.nodes[e.from],source.nodes[e.to]]));
  const updateNode=n=>{
    if(n.empty)return;
    for(const p of n.parts){
      if(p.sign){
        const id=p.sign.id,t=doc.texts.get(id),b=t&&textBox(doc,scene,id),y=b&&separatorCentre(t,scene);
        if(y==null){delete p.sign;p.missing=true;}
        else{available.texts.add(id);p.sign={id,x:center(b,'x'),y,box:b};}
        continue;
      }
      const u=p.unit;
      if(!u)continue;
      const oldIds=u.atoms,initial=new Set(oldIds);
      if(replacement&&oldIds.some(id=>replacement.old.has(id)))for(const id of replacement.ids)initial.add(id);
      const frags=new Set([...initial].map(id=>mutable.get(id)).filter(Boolean));
      const atoms=[...frags].flat();
      if(oldIds.length&&!atoms.length)fail();
      for(const id of atoms){
        if(available.atoms.has(id)||!initial.has(id)&&oldAtoms.has(id))fail();
        available.atoms.add(id);
      }
      u.atoms=atoms;
      u.arrows=use('arrows',u.arrows);u.texts=use('texts',u.texts);
      u.graphics=use('graphics',[...new Set([...u.graphics,...doc.graphicsWith(new Set(atoms))])]);
      let b=atomsBox(doc,scene,atoms);
      for(const id of u.arrows)b=unionBox(b,arrowBox(doc,scene,id));
      for(const id of u.graphics)b=unionBox(b,graphicBox(doc,scene,id));
      u.core=b;
      for(const id of u.texts)b=unionBox(b,textBox(doc,scene,id));
      if(!b)fail();
      u.core||=b;u.box=b;u.beside=[];
      const set=new Set(atoms);
      u.names=use('texts',[...doc.texts.values()].filter(t=>t.gen?.atoms?.length&&
        t.gen.atoms.every(id=>set.has(id))&&!u.texts.includes(t.id)).map(t=>t.id));
      u.labels=use('texts',u.labels.map(l=>l.id)).map(id=>({id,box:textBox(doc,scene,id)})).filter(l=>l.box);
    }
    n.box=n.units.map(u=>u.box).reduce(unionBox,null);
    n.x=center(n.box,'x');n.y=n.units.reduce((sum,u)=>sum+center(u.core,'y'),0)/n.units.length;
  };
  for(const n of nodes)updateNode(n);
  for(const e of source.edges){
    e.r=doc.arrows.get(e.r.id);
    if(!e.r)fail();
    available.arrows.add(e.r.id);
    for(const side of ['above','below']){
      e[side]=e[side].filter(c=>{
        if(c.agents){updateNode(c.agents);return true;}
        const t=doc.texts.get(c.id);
        if(!t||c.anchored||t.arrowAnchor)return false;
        available.texts.add(c.id);return true;
      });
      for(const id of doc.arrowCaptions){
        const a=doc.texts.get(id)?.arrowAnchor;
        if(a?.id!==e.r.id||a.side!==side)continue;
        e[side].unshift({id,side,anchored:true,gap:0});available.texts.add(id);
      }
    }
  }
  for(const b of doc.bondsWithin(available.atoms))available.bonds.add(b.id);
  const fixed=[],add=(b,kind,ids)=>{if(b)fixed.push({...b,kind,ids});};
  for(const f of doc.fragments())if(!available.atoms.has(f[0]))add(atomsBox(doc,scene,f),'atoms',f);
  for(const [kind,box] of [['arrows',arrowBox],['texts',textBox],['graphics',graphicBox]])
    for(const id of doc[kind].keys())if(!available[kind].has(id))add(box(doc,scene,id),kind,[id]);
  return {...source,doc,version:doc.version,bl,scene,frames,fixed,selected:true,only:available,live:true,
    box:routeBox(doc,scene,available,frames)};
}

export function commitLayout(app,p){
  if(!applyLayout(app,p))return false;
  if(app.embedLive?.())officeDrawingText(app.doc,undefined,{limits:app.history.limits});
  return true;
}
function applyLayout(app,p){
  const d=app.doc;
  if(!d.editRules&&!app.history.hidden)return true;
  const before=JSON.parse(p.snap),locks=before.editRules?.locks;
  const warn=text=>app.ui.toast(text,'info');
  if(lockChanged(d,before,locks)||lockChanged(d,before,app.history.hidden)){
    warn(tr('选区包含锁定或隐藏的对象。'));return false;
  }
  const pinned=before.editRules?.pins;
  if(pinned?.length){
    const keep=new Set(pinned);
    if(before.atoms.some(a=>{
      if(!keep.has(a.id))return false;
      const b=d.atoms.get(a.id);
      return !b||Math.hypot(a.x-b.x,a.y-b.y)>1e-7;
    })){warn(tr('锁定位置冲突，请调整间距或解除锁定。'));return false;}
  }
  const opts=before.editRules?.route;
  if(!opts||!d.editRules?.route||p.skipLayout||changed(opts,d.editRules.route))return true;
  try{
    const old=Doc.fromJSON(before),scope=referenceSets(opts.scope);
    if(!impacts(old,d,scope))return true;
    const source=refresh(routeSource(old,buildScene(old),scope),d,p.replacement);
    const conf={...opts,width:opts.width??Infinity};
    const plan=planRoute(source,conf);
    const test=d.clone();
    const preview=applyRoute(test,plan);
    if(lockChanged(test,before,locks)||lockChanged(test,before,app.history.hidden))throw Error(tr('选区包含锁定或隐藏的对象。'));
    if(source.only.atoms.size>5000||!source.only.atoms.size||!source.only.arrows.size||!preview)throw Error(tr('请重新整理反应式以更新关联。'));
    const texts=applyRoute(d,plan);
    rememberLayout(d,{...source.only,texts},opts);
    if(!plan.fits)warn(tr('超出总宽'));
    app.editor.requestRender();
  }catch(e){
    // A removed participant leaves the cached route references incomplete.
    // In particular, never assign the next hand edit to the wrong step.
    if(opts.scope.atoms.some(i=>!d.atoms.has(i))||opts.scope.arrows.some(i=>!d.arrows.has(i))){
      const {route,...other}=d.editRules;
      d.editRules=editRules(d,other);
    }else d.editRules=editRules(d,d.editRules);
    warn(tr('未自动排版。')+' '+(e.message||tr('请重新整理反应式以更新关联。')));
  }
  return true;
}
