// Read-only, bounded review. Distances and angles are drawing heuristics,
// not a stereochemical assignment. Only valence failures are errors.
import { tr } from './locale-core.js';
import {possibleArrow,dativeWarning} from './arrow-intent.js';
import { analyze } from './chem.js';
import { itemBBox, segHitsBox } from './render.js';
import { routeReview } from './route-review.js';
import { docToMolfile } from './io.js';
import { unreadableWedges, wedgeNote } from './stereo-export.js';

// Review only whole fragments with a drawn wedge. Work on the underlying
// chemistry, including the original coordinates of a projected view.
// A large or unreadable fragment must not block checks of small neighbours.
export function reviewWedges(doc,only=null) {
  const marked=new Set(),refs=[];
  let partial=false,atomsLeft=2048,fragmentsLeft=64;
  for(const b of doc.bonds.values()){
    if((b.stereo!=='wedge'&&b.stereo!=='hashw')||b.order!==1||only&&!only.bonds.has(b.id))continue;
    const a=doc.atoms.get(b.a);
    if(a?.el==='C'&&!a.mdlRelative&&!a.label&&doc.degree(a.id)>=3)marked.add(a.id);
  }
  if(marked.size)for(const ids of doc.fragments()){
    if(!ids.some(id=>marked.has(id))||only?.partial&&ids.some(id=>!only.atoms.has(id)))continue;
    if(ids.length>atomsLeft||fragmentsLeft<=0){partial=true;continue;}
    atomsLeft-=ids.length;fragmentsLeft--;
    try{
      const {graph,molblock}=docToMolfile(doc,ids,{geometryInRecord:true});
      const bad=unreadableWedges(graph,molblock);
      if(!bad){partial=true;continue;}
      for(const id of bad)if(marked.has(id))refs.push('a'+id);
    }catch{partial=true;}
  }
  return {refs,partial};
}

function collector(limit=150) {
  const items=[],seen=new Set();
  let partial=false;
  const add=(code,label,refs,error=false)=>{
    const key=code+' '+refs.join(',');
    if(seen.has(key))return;
    if(items.length>=limit){partial=true;return;}
    seen.add(key);items.push({code,label,refs,error});
  };
  return {items,add,get partial(){return partial},skip(){partial=true}};
}

// Test the actual label runs (not the whitespace around a paragraph).
// A sweep and a comparison budget bound work on large or stacked figures.
export function overlaps(scene) {
  const result=collector(), boxes=[];
  let budget=120000;
  for(const it of scene.items){
    if(!it.ref||!['a','t','b','r'].includes(it.ref[0]))continue;
    const label=it.t==='text'&&it.s?.trim();
    if(!label&&!(it.t==='line'&&it.w>0&&it.w<3&&/^[br]/.test(it.ref)))continue;
    const box=itemBBox(it);
    if(!box)continue;
    const dx=label?(box.x2-box.x1)*.12:0,dy=label?(box.y2-box.y1)*.16:0;
    boxes.push({it,label,x1:box.x1+dx,y1:box.y1+dy,x2:box.x2-dx,y2:box.y2-dy});
  }
  // A single x sweep spends the comparison budget on different rows of
  // regular grids. Only visit pairs sharing a horizontal band, exactly
  // once, even for labels that straddle a boundary. Bound long strokes too.
  const bands=new Map(),height=24;
  for(const box of boxes){
    const first=Math.floor(box.y1/height),last=Math.floor(box.y2/height);
    if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||last-first>128||
       (budget-=last-first+1)<0){result.skip();if(budget<0)break;continue;}
    box.first=first;
    for(let j=first;j<=last;j++){
      if(!bands.has(j))bands.set(j,[]);
      bands.get(j).push(box);
    }
  }
  outer:for(const [y,row] of bands){
    row.sort((a,b)=>a.x1-b.x1);
    for(let i=0;i<row.length;i++){
      const a=row[i];
      for(let j=i+1;j<row.length&&row[j].x1<a.x2;j++){
        if(--budget<0){result.skip();break outer;}
        const b=row[j];
        if(y!==Math.max(a.first,b.first)||a.y2<=b.y1||b.y2<=a.y1||
           a.it.ref===b.it.ref||(!a.label&&!b.label))continue;
        if(!a.label||!b.label){
          const [l,t]=a.label?[b.it,a]:[a.it,b];
          if(!segHitsBox({x:l.x1,y:l.y1},{x:l.x2,y:l.y2},t))continue;
        }
        const refs=[a.it.ref,b.it.ref].sort();
        result.add('ink',a.label&&b.label?tr('文字可能重叠'):tr('文字可能与键或箭头重叠'),refs);
      }
    }
  }
  return result;
}

function checkStep(doc,report,scene){
  // A plain arrow on an illustration does not establish a reaction.
  // Keep explicit worksheet, reaction and yield links reviewable.
  if(!doc.atoms.size&&!doc.measurements.size&&!doc.yieldLinks.length&&
     ![...doc.arrows.values()].some(r=>r.rxn))return;
  const result=routeReview(doc,scene,{live:true});
  if(result.partial)report.skip();
  for(const step of result.steps){
    if(step.imbalance)report.add('balance',step.imbalance,['r'+step.id]);
    if(step.reason)report.add('step',step.reason,['r'+step.id]);
  }
  for(const {label,refs} of result.notes)report.add('yield',label,refs);
}

export function reviewStructure(doc,scene){
  const report=collector();
  if(doc.atoms.size>24000||doc.bonds.size>36000){report.skip();return report;}
  const {info}=analyze(doc),grid=new Map();
  const min=doc.style.bondLength*.18;
  let budget=90000;
  for(const a of doc.atoms.values()){
    const q=info.get(a.id),ref='a'+a.id;
    if(q?.err)report.add('valence',tr('请检查价态和氢数'),[ref],true);
    else if(q?.unlocated||q?.kind==='generic'&&!/^R(?:\d+|['′]+)?$/.test(a.label||''))
      report.add('label',tr('未识别的基团或连接点'),[ref]);
    const x=Math.floor(a.x/min),y=Math.floor(a.y/min);
    if(budget<=0){report.skip();continue;}
    outer:for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      for(const b of grid.get((x+i)+','+(y+j))||[]){
        if(--budget<=0){report.skip();break outer;}
        if(Math.hypot(a.x-b.x,a.y-b.y)<min&&!doc.bondBetween(a.id,b.id)){
          report.add('overlap',tr('两个原子的位置过近'),[ref,'a'+b.id]);break outer;
        }
      }
    }
    const cell=x+','+y;if(!grid.has(cell))grid.set(cell,[]);
    grid.get(cell).push(a);
    if(a.tilt||doc.degree(a.id)>6)continue;
    const angles=doc.neighbors(a.id).filter(({bond})=>bond.order!==9).map(({atom:b})=>Math.atan2(b.y-a.y,b.x-a.x));
    if(angles.some((v,i)=>angles.slice(i+1).some(w=>Math.cos(w-v)>.9272)))
      report.add('angle',tr('键角过小，请核对画法'),[ref]);
  }
  for(const b of doc.bonds.values()){
    const a=doc.atoms.get(b.a),z=doc.atoms.get(b.b);
    if(!a||!z)continue;
    if(b.order===9){
      if(possibleArrow(doc,b))report.add('dative',dativeWarning(),['b'+b.id]);
      continue;
    }
    if(!a.tilt&&!z.tilt){
      const ratio=Math.hypot(z.x-a.x,z.y-a.y)/doc.styleOf(b).bondLength;
      if(ratio<.42||ratio>2.25)report.add('length',tr('键长偏离当前样式'),['b'+b.id]);
    }
    if(['wedge','hashw'].includes(b.stereo)&&doc.degree(a.id)===1&&doc.degree(z.id)>=3)
      report.add('wedge',tr('楔键窄端在末端原子，请核对方向'),['b'+b.id]);
  }
  for(const ck of doc.usedChecks()){
    if(!ck.done){
      const id=ck.focus?.find(i=>doc.atoms.has(i))??[...doc.atoms.values()].find(a=>a.chk===ck.id)?.id;
      if(id)report.add('import',tr('导入信息待核对'),['a'+id]);
    }
    if(report.partial&&report.items.length>=150)break;
  }
  const wedges=reviewWedges(doc);
  for(const ref of wedges.refs)report.add('wedge-ambiguity',wedgeNote(),[ref]);
  if(wedges.partial)report.skip();
  checkStep(doc,report,scene);
  if(scene){
    const ink=overlaps(scene);
    for(const i of ink.items)report.add(i.code,i.label,i.refs);
    if(ink.partial)report.skip();
  }
  report.items.sort((a,b)=>Number(b.error)-Number(a.error));
  return report;
}
