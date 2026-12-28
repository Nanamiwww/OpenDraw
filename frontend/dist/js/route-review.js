// Reuse the layout graph for step boundaries. A geometric assignment is
// labelled as such and is never committed to a worksheet or exported as fact.
import { tr, listSep } from './locale-core.js';
import { analysisGroups, worksheetConflict, material, reactionDefaults, evaluate, displayFormula } from './stoichiometry.js';
import { documentMeasurements } from './worksheet-data.js';
import { routeSource } from './route-source.js';
import { yieldAlerts } from './yield-status.js';

const key=row=>[...row.atoms].sort((a,b)=>a-b).join(',');
const describe=(rows,role)=>rows.filter(r=>r.role===role).map(r=>
  (r.coeff&&r.coeff!=='1'?r.coeff+' ':'')+displayFormula(r.formula)).join(' + ')||'—';
function byPosition(source,arrow,rows){
  const edge=source?.edges.find(e=>e.r===arrow);
  if(!edge)return null;
  const sides=new Map(),found=[];
  for(const [node,role] of [[source.nodes[edge.from],'in'],[source.nodes[edge.to],'out']]){
    if(!node?.units.length)return null;
    for(const u of node.units){
      if(!u.atoms.length)return null;
      for(const id of u.atoms){
        if(sides.has(id))return null;
        sides.set(id,role);
      }
    }
  }
  for(const row of rows){
    const role=sides.get(row.atoms[0]);
    if(row.atoms.some(id=>sides.get(id)!==role))return null;
    if(role)found.push({...row,role,coeff:'1'});
  }
  return found;
}
export function routeReview(doc,scene,{live=false,details=false}={}){
  const arrows=[...doc.arrows.values()].filter(a=>!a.curv&&['arrow','equil'].includes(a.kind));
  const steps=[],notes=yieldAlerts(doc);
  if(!arrows.length)return {steps,partial:false,notes};
  if(doc.atoms.size>(live?1600:5000)||arrows.length>(live?24:96))return {steps,partial:true,notes};
  const groups=analysisGroups(doc);
  if(groups.length>(live?96:320))return {steps,partial:true,notes};
  const rows=groups.map(g=>({...g,...material(doc,g)}));
  const saved=documentMeasurements(doc),raw=[...doc.measurements.values()];
  let geometry,partial=false;
  const graph=()=>{
    if(geometry===undefined){
      try{geometry=scene&&routeSource(doc,scene);}catch{geometry=null;}
    }
    return geometry;
  };
  // Order across the page, allowing for arrows whose centre lines differ
  // slightly. It is a reading order, not an inferred synthesis sequence.
  const lines=[];
  for(const arrow of arrows.sort((a,b)=>a.y1+a.y2-b.y1-b.y2)){
    const y=(arrow.y1+arrow.y2)/2;
    if(!lines.length||y-lines.at(-1).y>doc.style.bondLength)lines.push({y,list:[]});
    lines.at(-1).list.push(arrow);
  }
  const readLine=({list})=>{
    // Follow a right-to-left run in a serpentine layout only when its
    // consecutive arrows actually share a participant. Parallel schemes
    // retain the stable left-to-right page order.
    list.sort((a,b)=>a.x1+a.x2-b.x1-b.x2);
    if(list.length<2||!list.every(a=>a.x2<a.x1))return list;
    const layout=graph();
    if(!layout)return list;
    const edges=list.map(r=>layout.edges.find(e=>e.r===r));
    return edges.every((e,i)=>e&&(!i||e.to===edges[i-1].from&&!layout.nodes[e.to].empty))?list.reverse():list;
  };
  for(const arrow of lines.flatMap(readLine)){
    const step={id:arrow.id,refs:['r'+arrow.id],mode:'',reason:'',equation:'',note:notes.find(n=>n.refs[0]==='r'+arrow.id)?.label};
    steps.push(step);
    const inputs=new Map(saved.filter(r=>r.step===arrow.id).map(r=>[r.ids.join(','),r]));
    const count=raw.filter(r=>r.step===arrow.id).length;
    let work;
    if(count){
      step.mode=tr('已存计量表');
      work=rows.filter(r=>inputs.has(key(r))).map(r=>({...r,...inputs.get(key(r))}));
      if(count!==work.length||count!==inputs.size){
        step.reason=tr('结构已改变，请重新核对计量表。');partial=true;continue;
      }
      if(worksheetConflict(doc,arrow,work,arrow.rxn&&reactionDefaults(doc,arrow,rows).source)){
        step.reason=tr('请核对箭头方向与计量表中的反应物和产物。');partial=true;continue;
      }
    }else{
      const defaults=reactionDefaults(doc,arrow,rows);
      if(defaults.source){
        step.wrapped=!!defaults.source.wrapped;
        step.mode=step.wrapped?tr('跨行 · 导入的反应角色'):tr('导入的反应角色');
        work=rows.filter(r=>['in','out'].includes(defaults.role(r))).map(r=>({...r,role:defaults.role(r),coeff:'1'}));
      }else if(!arrow.rxn){
        const layout=graph();
        step.wrapped=!!layout?.edges.find(e=>e.r===arrow)?.open;
        step.mode=step.wrapped?tr('跨行 · 按图中位置推断'):tr('按图中位置推断');
        work=byPosition(layout,arrow,rows);
        if(!work&&!scene&&!defaults.ambiguous)work=rows.map(r=>({...r,role:defaults.role(r),coeff:'1'}));
      }
    }
    if(!work?.length){step.reason=tr('请指定此步的反应物和产物。');partial=true;continue;}
    step.equation=describe(work,'in')+(arrow.kind==='equil'?' ⇌ ':' → ')+describe(work,'out');
    step.refs.push(...work.filter(r=>r.role!=='omit').flatMap(r=>r.atoms.map(id=>'a'+id)));
    // Selecting a step must include its agents, even though they are not
    // included in the balance. The worksheet verifies the full source.
    if(arrow.rxn?.[1]?.length){
      const agents=arrow.rxn[1].map(([id])=>id);
      step.refs.push(...agents.map(id=>'a'+id));
      if(details)step.agentIds=agents;
    }
    if(details){step.work=work;step.saved=!!count;step.guessed=!count&&!arrow.rxn;}
    const result=evaluate(work);
    if(result.state==='unbalanced'){
      const names=result.residual.map(([el])=>el==='charge'?tr('电荷'):el).join(listSep());
      step.imbalance=inputs.size?tr('按已存系数不守恒：{0}',names):tr('系数均为 1 时不守恒：{0}',names);
      step.residual=result.residual.map(([el,n])=>(el==='charge'?tr('电荷'):el)+' '+(n>0?'+':'')+n).join(listSep());
    }else if(['unknown','sides','coeff'].includes(result.state)){
      step.reason=tr('组成、角色或系数不完整。');partial=true;
    }else{
      step.balanced=true;
      if(result.state==='number')step.reason=tr('请检查计量表中的用量。');
      if([...result.byRow.values()].some(r=>r.yield>100+1e-8))step.reason=tr('收率超过 100%，请核对用量与纯度。');
    }
  }
  return {steps,partial,notes};
}
