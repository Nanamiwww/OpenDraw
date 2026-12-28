import { differenceParts } from './analysis.js';
import {signedChange} from './display-precision.js';
import { tr } from './i18n.js';
import { canvasStructures, formulaDifference } from './structure-order.js';
import { material, displayFormula } from './stoichiometry.js';
import { researchGraph } from './research-graph.js';
import { workOffThread, moleculeView } from './research-ui.js';
import { stereoFingerprint } from './branch-edit.js';
import { objectsOn } from './cleanup-objects.js';
import { revealRefs } from './live-inspector.js';
import {chemicalIndex} from './chemical-index.js';
export {chemicalIndex,claimKey} from './chemical-index.js';

export function relation(a,b){
  if(!a||!b)return 'unknown';
  if(a.plain===b.plain){
    if((a.claims?.other||'')!==(b.claims?.other||''))return 'claim';
    const l=a.claims?.stereo||'',r=b.claims?.stereo||'';
    if(l!==r){
      if(!l||!r||a.uncertain||b.uncertain)return 'unresolved';
      return l.split('=')[0]===r.split('=')[0]?'stereo':'claim';
    }
  }
  if(a.smiles===b.smiles)return a.uncertain||b.uncertain?'unresolved':'duplicate';
  if(a.plain===b.plain){
    if(a.labels!==b.labels)return 'isotope';
    if(a.labels&&(!a.sites||!b.sites||a.sites!==b.sites))
      return /[@\\/]/.test(a.smiles+b.smiles)?'marked':'isotope';
    return a.uncertain||b.uncertain?'unresolved':'stereo';
  }
  if((a.parts.length>1||b.parts.length>1)&&a.parts.some(x=>b.parts.includes(x)))return 'component';
  if(a.gross===b.gross&&a.labels===b.labels)return 'constitutional';
  return '';
}

export function reviewDuplicates(ui,h){
  const {app,ed}=ui,doc=app.doc;
  if(ed.drag||app.history.pending)return;
  const selected=ed.selectedAtomIds(),entries=canvasStructures(doc,selected.size?selected:null);
  if(entries.length<2||entries.length>256)return ui.toast(tr('请选择 2 至 256 个结构。'));
  const body=h('div',{}),list=h('div',{class:'wf-list'}),status=h('p',{class:'hint',role:'status'},tr('正在计算…'));
  const state=app.documentState(),found=[];
  const labels={claim:tr('记录声明不同'),duplicate:tr('结构相同'),unresolved:tr('构型未定，请核对'),isotope:tr('同位素标记不同'),
    stereo:tr('立体化学不同'),marked:tr('核对标记位置和构型'),component:tr('共有组分，核对盐型'),constitutional:tr('同分子式，连接关系不同')};
  let timer;
  const modal=ui.openModal(tr('重复结构与异构体检查'),body,[{label:tr('关闭')}],{wide:true,onClose:()=>clearTimeout(timer)});
  body.append(status,list);
  const indices=[];
  function step(){
    if(!body.isConnected||!app.documentCurrent(state))return;
    for(let i=0;i<6&&indices.length<entries.length;i++)indices.push(chemicalIndex(doc,entries[indices.length],{compare:true}));
    if(indices.length<entries.length){timer=setTimeout(step,0);return;}
    const skipped=indices.filter(x=>!x).length;
    for(let i=0;i<indices.length;i++)for(let j=i+1;j<indices.length;j++){
      const kind=relation(indices[i],indices[j]);
      if(labels[kind])found.push({i,j,kind});
    }
    found.sort((a,b)=>Number(b.kind==='duplicate')-Number(a.kind==='duplicate'));
    status.textContent=tr('相关结构对 {0}，未检查的结构 {1}。',found.length,skipped);
    let next=0;
    const more=h('button',{type:'button',class:'btn small',onclick:batch},tr('下一页'));
    function batch(){
      list.replaceChildren();
      for(const {i,j,kind} of found.slice(next,next+24)){
        const left=entries[i],right=entries[j];
        const button=h('button',{type:'button',class:'compare-pair',title:tr('定位结构对'),
          onclick:()=>{
            if(!app.documentCurrent(state))return;
            const owner=ui.modal;ui.closeModal();owner.resolve();revealRefs(ui,[...left.atoms,...right.atoms].map(id=>'a'+id));
          }},moleculeView(doc,left.atoms).board,h('span',{},'#'+left.ordinal+' / #'+right.ordinal,h('br'),labels[kind]),moleculeView(doc,right.atoms).board);
        list.append(button);
      }
      next+=24;
      more.hidden=next>=found.length;
      list.scrollTop=0;
    }
    body.append(more);batch();
  }
  timer=setTimeout(step,0);
  return modal;
}

const average=pts=>pts.reduce((s,q)=>({x:s.x+q.x/pts.length,y:s.y+q.y/pts.length}),{x:0,y:0});
// Orientation-preserving least-squares similarity. A reflection would
// reverse tetrahedral meaning. Keep each molecule at its drawing position.
export function fitCore(doc,rows,cores,ref){
  const target=cores[ref].map(id=>doc.atoms.get(id)),tc=average(target);
  const copy=doc.clone(),moves=[],deviations=[];
  for(const [i,row] of rows.entries()){
    if(i===ref){deviations.push(0);continue;}
    const ids=row.atoms;
    const identity=stereoFingerprint(doc,ids);
    if(!identity||ids.some(id=>doc.atoms.get(id).grp))return null;
    const src=cores[i].map(id=>doc.atoms.get(id)),c=average(src);
    if(src.length!==target.length||src.length<2)return null;
    let a=0,b=0,r=0,q=0;
    src.forEach((p,k)=>{
      const x=p.x-c.x,y=p.y-c.y,X=target[k].x-tc.x,Y=target[k].y-tc.y;
      a+=x*X+y*Y;b+=x*Y-y*X;r+=x*x+y*y;q+=X*X+Y*Y;
    });
    const norm=Math.hypot(a,b);
    if(r<1e-8||q<1e-8||norm<1e-8)return null;
    const scale=Math.sqrt(q/r);
    if(scale>4||scale<.25)return null;
    const cos=scale*a/norm,sin=scale*b/norm;
    const unit=doc.style.bondLength;
    for(const id of ids){
      const p=doc.atoms.get(id),x=p.x-c.x,y=p.y-c.y;
      const point={id,x:c.x+cos*x-sin*y,y:c.y+sin*x+cos*y};
      if(Math.hypot(p.x-point.x,p.y-point.y)>1e-6)moves.push(point);
      Object.assign(copy.atoms.get(id),point);
    }
    copy.touchGeometry();
    if(stereoFingerprint(copy,ids)!==identity)return null;
    deviations.push(Math.sqrt(cores[i].reduce((s,id,k)=>{
      const p=copy.atoms.get(id);
      return s+(p.x-c.x-target[k].x+tc.x)**2+(p.y-c.y-target[k].y+tc.y)**2;
    },0)/src.length)/unit);
  }
  return {copy,moves,deviations};
}

export function alignSeries(ui,h){
  const {app,ed}=ui,doc=app.doc;
  if(ui.modal||ed.drag||app.history.pending)return;
  const state=app.documentState(),selected=ed.selectedAtomIds();
  const all=canvasStructures(doc),chosen=all.filter(r=>r.atoms.some(i=>selected.has(i)));
  const rows=chosen.length>1?chosen:all;
  if(rows.length<2||rows.length>64)return ui.toast(tr('请选中 2 至 64 个分子'));
  const graphs=rows.map(r=>researchGraph(doc,r.atoms));
  if(graphs.some((g,i)=>!g||rows[i].group.frags.length!==1||g.nodes.some(n=>n.z!==1&&n.id==null)))
    return ui.toast(tr('请只选择完整分子，并展开缩写基团'));
  rows.forEach(r=>Object.assign(r,material(doc,r)));
  const reference=h('select',{'aria-label':tr('参照')},rows.map((r,i)=>h('option',{value:i},'#'+r.ordinal+' '+displayFormula(r.formula))));
  const ref=chosen.length?rows.indexOf(chosen[0]):0;
  reference.value=String(ref);
  const manual=chosen.length===1&&chosen[0].atoms.some(id=>!selected.has(id))?
    {index:ref,atoms:graphs[ref].nodes.filter(n=>n.z!==1&&selected.has(n.id)).map(n=>n.index)}:null;
  let cancel,plan,result;
  const status=h('p',{class:'hint',role:'status'},tr('正在计算…'));
  const deck=h('div',{class:'wf-grid align-grid'});
  const body=h('div',{},h('div',{class:'wf-tools'},h('label',{},tr('参照'),reference)),status,deck);
  const modal=ui.openModal(tr('骨架对齐与差异'),body,[{label:tr('取消')},{label:tr('应用'),primary:true,run:()=>{
    if(!app.documentCurrent(state)||!plan)throw Error(tr('文档已变化，请重新打开'));
    app.history.run(()=>{
      const follow=objectsOn(doc,plan.moves.map(p=>p.id));
      for(const p of plan.moves)Object.assign(doc.atoms.get(p.id),p);
      doc.touchGeometry();follow();
    });
    ed.requestRender();ui.refresh();
  }}],{wide:true,onClose:()=>cancel?.()});
  const apply=ui.modal.dlg._primary;
  apply.disabled=reference.disabled=true;
  function render(){
    const r=Number(reference.value),cores=result.rows.map((m,i)=>m.core.map(k=>graphs[i].nodes[k].id));
    const prepared=fitCore(doc,rows,cores,r);
    plan=null;apply.disabled=true;deck.replaceChildren();
    if(!prepared){status.textContent=tr('无法核对立体化学，未调整结构。');return;}
    const warnings=result.bounded||result.rows.some(m=>m.orientations>1)||prepared.deviations.some(d=>d>.18);
    status.textContent=tr('高亮显示骨架以外的部分。参照结构的位置与方向保持不变。')+
      (warnings?' '+tr('存在多种匹配或骨架差异，请核对预览。'):'');
    const refMol=chemicalIndex(doc,rows[r]);
    for(const [i,row] of rows.entries()){
      const rest=new Set(row.atoms.filter(id=>!cores[i].includes(id)));
      const bondIds=doc.bondsWithin(new Set(row.atoms)).filter(b=>rest.has(b.a)||rest.has(b.b)).map(b=>b.id);
      const view=moleculeView(prepared.copy,row.atoms,{highlight:[...rest],bondIds});
      const diff=formulaDifference(row.counts,rows[r].counts),d=row.mass-rows[r].mass;
      const rel=relation(chemicalIndex(doc,row),refMol);
      const stereo=['stereo','marked','unresolved'].includes(rel)||result.rows[i].core.some((n,k)=>
        graphs[i].nodes[n].cip!==graphs[r].nodes[result.rows[r].core[k]].cip);
      deck.append(h('div',{class:'wf-tile'},view.board,h('strong',{},'#'+row.ordinal+' '+displayFormula(row.formula)),
        i===r?h('small',{},tr('参照')):h('small',{title:Number.isFinite(d)?signedChange(d,3)+' g/mol':''},'Δ ',differenceParts(h,diff),'　'+(Number.isFinite(d)?signedChange(d,2)+' g/mol':'—')),
        i!==r&&stereo?h('small',{class:'warntext'},tr('请核对立体化学')):null));
    }
    plan=prepared;
    apply.disabled=!plan.moves.length;
    if(apply.disabled)status.textContent+=' '+tr('结构已对齐，无需调整。');
  }
  reference.onchange=render;
  cancel=workOffThread('series',[graphs.map(g=>({nodes:g.nodes})),manual],v=>{
    if(!app.documentCurrent(state)||!body.isConnected)return;
    if(!v.rows){status.textContent=tr('未找到符合条件的公共骨架');return;}
    result=v;reference.disabled=false;render();
  });
  return modal;
}
