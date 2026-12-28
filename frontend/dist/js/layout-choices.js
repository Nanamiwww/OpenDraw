// User-selectable alternatives from the same chemically checked layout
// engines as Clean up. Candidates are committed only after placement, ink,
// mapped identity and stereochemistry have been checked on the final copy.
import {cleanCoordinates,cleanupGroups} from './cleanup-core.js';
import {cleanupPlacement} from './cleanup-placement.js';
import {objectsOn} from './cleanup-objects.js';
import {depictionQuality} from './depiction.js';
import {inkQuality} from './depiction-ink.js';
import {docToMolfile} from './io.js';
import {stereoFingerprint,cutSide} from './branch-edit.js';
import {tr} from './locale-core.js';
import {makeSvg} from './exporter.js';

function turn(doc,ids,p,angle){
  const cos=Math.cos(angle),sin=Math.sin(angle);
  for(const id of ids){
    const a=doc.atoms.get(id),x=a.x-p.x,y=a.y-p.y;
    a.x=p.x+x*cos-y*sin;a.y=p.y+x*sin+y*cos;
  }
  doc.touchGeometry();
}
const centre=b=>({x:(b.x1+b.x2)/2,y:(b.y1+b.y2)/2});
export function layoutChoices(doc,ids){
  const all=new Set(ids),bl=doc.styleOf(doc.atoms.get(ids[0])).bondLength;
  const pins=new Set([...(doc.editRules?.locks?.atoms||[]),...(doc.editRules?.pins||[])]);
  if(ids.some(i=>pins.has(i)))throw Error(tr('锁定位置冲突，请调整间距或解除锁定。'));
  const identity=stereoFingerprint(doc,ids);
  if(!identity||ids.length>320||ids.length<2)throw Error(tr('无法核对立体化学，未调整结构。'));
  const place=cleanupPlacement(doc,[ids])?.(ids,bl),result=[];
  const before=ids.map(i=>({...doc.atoms.get(i)}));
  const bonds=doc.bondsWithin(all);
  const current=doc.extract({atoms:ids,arrows:[],texts:[]});
  const drawing=doc.constructor.fromJSON({...current,format:'StructureStudio',settings:doc.settings});
  const index=new Map(ids.map((id,i)=>[id,i]));
  const metric=d=>depictionQuality({atoms:ids.map(id=>d.atoms.get(id)),bonds:bonds.map(b=>({a:index.get(b.a),b:index.get(b.b),order:b.order}))});
  const ink=inkQuality(drawing,bl),geometry=metric(drawing);
  const seen=[];
  function likeness(d){
    const mid=centre(d.atomBox(ids));
    return ids.map(i=>d.atoms.get(i)).map(a=>({tag:[a.el,a.label,a.charge,a.iso,a.rad,d.degree(a.id)].join(),x:a.x-mid.x,y:a.y-mid.y}));
  }
  seen.push(likeness(drawing));
  function add(d,method){
    if(result.length>=6||!d||d.atoms.size!==ids.length)return;
    if(metric(d)>Math.max(5,geometry+.1))return;
    const pose=likeness(d);
    if(seen.some(prior=>pose.every(p=>prior.some(q=>p.tag===q.tag&&Math.hypot(p.x-q.x,p.y-q.y)<.07*bl))))return;
    const q=inkQuality(d,bl);
    if(q.hidden>ink.hidden||q.collisions>ink.collisions||q.short>ink.short)return;
    const move=place?place(d):{x:0,y:0};
    if(!move||stereoFingerprint(d,ids)!==identity)return;
    const atoms=ids.map(id=>{const a=d.atoms.get(id);return {id,x:a.x+move.x,y:a.y+move.y};});
    const close=other=>atoms.every((p,i)=>Math.hypot(p.x-other[i].x,p.y-other[i].y)<bl*.035);
    if(close(before)||result.some(v=>close(v.atoms)))return;
    const states=bonds.map(({id})=>{const {a,b,stereo}=d.bonds.get(id);return {id,a,b,stereo};});
    const show=d.clone();
    show.settings={...doc.settings};
    const svg=makeSvg(show,null,{mono:!doc.settings.atomColors});
    seen.push(pose);
    result.push({atoms,method,svg,apply(){
      const follow=objectsOn(doc,ids);
      for(const p of atoms)Object.assign(doc.atoms.get(p.id),p);
      for(const p of states)Object.assign(doc.bonds.get(p.id),p);
      doc.touch();move.apply?.();follow();
      if(stereoFingerprint(doc,ids)!==identity)throw Error(tr('无法保持原结构，请检查原子价态或立体键'));
    }});
  }
  const layouts=[];
  cleanCoordinates(doc,[ids],docToMolfile,null,{collect:c=>layouts.push(...c.filter(x=>Number.isFinite(x.score)))});
  for(const {copy,engine} of layouts)add(copy,engine);
  const shape=layouts[0]?.copy||drawing;
  // A branch turn is a proper rotation of an entire bridge side. It is
  // never a reflection of an individual stereocentre.
  const sides=[];
  for(const b of shape.bonds.values())for(const id of [b.a,b.b]){
    const side=cutSide(shape,b,id);
    if(side&&side.atoms.length>1&&side.atoms.length<=ids.length/2&&shape.degree(id)===2)sides.push(side);
  }
  for(const side of sides.sort((a,b)=>b.atoms.length-a.atoms.length).slice(0,8)){
    if(result.length>=4)break;
    const d=shape.clone(),p=d.atoms.get(side.pivot),start=d.atoms.get(side.start);
    const other=d.neighbors(side.pivot).find(n=>n.atom.id!==side.start)?.atom;
    if(!other)continue;
    const angle=(a)=>Math.atan2(a.y-p.y,a.x-p.x);
    turn(d,side.atoms,p,2*(angle(other)-angle(start)));
    const moved=new Set(side.atoms);
    if(side.atoms.some(i=>ids.some(j=>!moved.has(j)&&Math.hypot(d.atoms.get(i).x-d.atoms.get(j).x,d.atoms.get(i).y-d.atoms.get(j).y)<.72*bl)))continue;
    add(d,tr('支链方向'));
  }
  for(const angle of [Math.PI/2,-Math.PI/2]){
    if(result.length>=5)break;
    const d=shape.clone();
    turn(d,ids,centre(d.atomBox(ids)),angle);
    add(d,angle>0?tr('顺时针旋转 90°'):tr('逆时针旋转 90°'));
  }
  return result;
}
export function chooseLayout(ui,h){
  const {app,doc,ed}=ui;
  if(app.history.pending||ed.drag||ui.modal)return;
  const groups=cleanupGroups(doc,ed.hasSelection()?ed.selectedFragments():doc.fragments());
  if(groups.length!==1)return ui.toast(tr('请选择一个完整结构。'),'info');
  const ids=groups[0],state=app.documentState();
  let choices;
  try{choices=layoutChoices(doc,ids);}
  catch(e){return ui.toast(e.message,'info');}
  if(!choices.length)return ui.toast(tr('结构已规整，无需调整'),'info');
  let picked=0;
  const list=h('div',{class:'layout-options'});
  function select(i){
    picked=i;[...list.children].forEach((el,j)=>el.setAttribute('aria-pressed',String(j===i)));
  }
  for(const [i,c] of choices.entries()){
    const icon=h('img',{draggable:'false',alt:'',src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(c.svg)});
    list.append(h('button',{type:'button',onclick:()=>select(i)},icon,h('span',{},String(i+1)+'   '+c.method)));
  }
  select(0);
  ui.openModal(tr('候选布局'),list,[{label:tr('取消')},{label:tr('应用排版'),primary:true,run:()=>{
    if(!app.documentCurrent(state)||ed.drag||app.history.pending)throw Error(tr('文档已变化，请重新打开'));
    app.history.run(()=>choices[picked].apply());ed.requestRender();ui.refresh();
  }}],{wide:true});
}
