import {tr} from './i18n.js';
import {MAX_SIDE} from './reaction-map.js';
import {structureDifference} from './structure-difference.js';
import {canvasStructures} from './structure-order.js';
import {material,displayFormula} from './stoichiometry.js';
import {signedChange} from './display-precision.js';
import {moleculeView,svg,svgLines,graphic} from './research-ui.js';
import {revealRefs} from './live-inspector.js';
import {tabular} from './analysis.js';

const kinds=()=>({
  stereo:tr('立体化学不同'),unresolved:tr('构型未定，请核对'),duplicate:tr('结构相同'),
  isotope:tr('同位素标记不同'),marked:tr('核对标记位置和构型'),component:tr('共有组分，核对盐型'),
  constitutional:tr('同分子式，连接关系不同'),positional:tr('位置异构体'),geometry:tr('几何异构体'),
  enantiomers:tr('对映异构体'),diastereomers:tr('非对映异构体'),claim:tr('记录声明不同')
});
const labels=()=>({
  element:tr('元素'),added:tr('新增原子'),removed:tr('移除原子'),q:tr('电荷'),iso:tr('同位素'),
  rad:tr('自由基'),cip:tr('立体描述符'),group:tr('立体分组'),order:tr('键级'),bondStereo:tr('立体键'),
  form:tr('成键'),break:tr('断键'),direction:tr('配位键方向'),h:tr('氢原子数'),
  configuration:tr('构型声明'),claim:tr('记录声明'),solvate:tr('溶剂化物')
});
function report(views,head,forms,rows,title,detail){
  const sections=rows.map(r=>r.map(s=>svgLines(s,310,14)));
  const height=380+sections.reduce((n,r)=>n+Math.max(...r.map(a=>a.length))*19+12,0);
  const frame=svg('svg',{viewBox:'0 0 1080 '+height,xmlns:'http://www.w3.org/2000/svg'});
  const text=(x,y,s,bold=false)=>svg('text',{x,y,'font-weight':bold?600:400,'font-size':14,fill:'#263443'},s);
  views.forEach((v,i)=>{
    const mol=v.board.cloneNode(true);
    mol.querySelectorAll('[data-id]').forEach(n=>n.remove());
    for(const [k,z] of Object.entries({x:i*540+10,y:48,width:516,height:282}))mol.setAttribute(k,z);
    frame.append(text(540*i+16,25,head[i],true),text(540*i+16,46,forms[i]),mol);
  });
  let y=350;
  for(const [i,row] of sections.entries()){
    const h=Math.max(...row.map(a=>a.length))*19+12;
    if(i%2===0)frame.append(svg('rect',{x:8,y,width:1064,height:h,fill:i?'#f4f6f8':'#e5ebf1'}));
    row.forEach((a,j)=>a.forEach((s,l)=>frame.append(text(18+350*j,y+20+l*19,s,i===0))));
    y+=h;
  }
  return graphic(frame,title,detail);
}
export function showDifference(ui,h,snapshot=null){
  const {app,ed}=ui,doc=app.doc;
  if(ui.modal||ed.drag||ui.editLocked||app.history.pending)return;
  app.commitInput();
  const earlier=snapshot?.doc||doc;
  const ids=ed.selectedAtomIds(),scope=canvasStructures(doc);
  const chosen=scope.filter(r=>r.atoms.some(i=>ids.has(i)));
  const targets=scope.length>500&&chosen.length?chosen:scope;
  const refs=snapshot?canvasStructures(earlier):targets;
  if(!targets.length||!refs.length||!snapshot&&targets.length<2)return ui.toast(tr('请选择两个不同的结构。'));
  if(targets.length>500||refs.length>500)return ui.toast(tr('最多处理 {0} 个结构，请缩小选区',500));
  const title=tr('结构差异'),head=snapshot?[tr('快照'),tr('当前版本')]:[tr('参照'),tr('对比结构')];
  const state=app.documentState(),types=labels(),initial=chosen[0]||targets[0];
  const current=()=>ui.modal===owner&&app.documentCurrent(state)&&!app.history.pending;
  const select=(list,label)=>h('select',{'aria-label':label},list.map((r,i)=>
    h('option',{value:i},'#'+r.ordinal+'   '+displayFormula(material(label===head[0]?earlier:doc,r).formula||'—'))));
  const left=select(refs,head[0]),right=select(targets,head[1]);
  if(snapshot){
    right.value=String(targets.indexOf(initial));
    const set=new Set(initial.atoms);
    const scores=refs.map(r=>r.atoms.filter(id=>set.has(id)).length);
    left.value=String(snapshot.shared&&Math.max(...scores)>0?scores.indexOf(Math.max(...scores)):Math.min(targets.indexOf(initial),refs.length-1));
  }else{
    left.value=String(targets.indexOf(initial));right.value=String(targets.indexOf(chosen[1]||targets.find(t=>t!==initial)));
  }
  const headers=[tr('变化'),...head];
  const boxes=[0,1].map(()=>h('div',{class:'diff-figure'}));
  const pair=h('div',{class:'diff-pair'},[left,right].map((el,i)=>h('div',{},h('label',{},head[i],el),boxes[i])));
  const numbered=h('input',{type:'checkbox',checked:false});
  const byId=h('input',{type:'checkbox',checked:!!snapshot?.shared});
  const mode=snapshot?.shared?h('label',{class:'check'},byId,tr('沿用原子标识')):null;
  const status=h('strong',{role:'status'}),delta=h('span',{}),why=h('div',{class:'note'}),list=h('div',{class:'diff-list'});
  const all=h('button',{class:'btn small',type:'button',onclick:()=>focus(-1)},tr('全部变化'));
  const body=h('div',{class:'diff-view'},pair,h('div',{class:'diff-summary'},status,delta,
    h('label',{class:'check'},numbered,tr('显示原子编号')),mode,all),why,list);
  let data,views=[],rows=[],index=-1,active=[];
  function targetsFor(c){
    const source=c<0?data.changes:[data.changes[c]];
    return ['left','right'].map(key=>{
      const fields=source.map(t=>t[key]).filter(Boolean);
      return {atoms:[...new Set(fields.flatMap(a=>a.atoms))],bonds:[...new Set(fields.flatMap(a=>a.bonds))]};
    });
  }
  function focus(i){
    if(!data)return;
    index=i;all.disabled=i<0;active=targetsFor(i);
    views.forEach((v,j)=>v.halo(active[j].atoms,active[j].bonds));
    for(const [k,row] of list.querySelectorAll('tbody tr').entries())row.setAttribute('aria-selected',String(k===i));
    locate.disabled=!(active[1].atoms.length||!snapshot&&active[0].atoms.length);
  }
  function draw(){
    views=[data.A,data.B].map((s,j)=>{
      const marks=new Map(s.atoms.map(a=>[a.id,a.number]));
      const view=moleculeView(s.doc,s.entry.atoms,{numbers:numbered.checked?marks:null,accent:j?'#a8cfdf':'#ecd1aa',
        onPick:id=>{
          const i=data.changes.findIndex(c=>c[j?'right':'left']?.atoms.includes(id));
          if(i<0)return;
          focus(i);list.querySelectorAll('tbody tr')[i]?.scrollIntoView({block:'nearest'});
        }});
      boxes[j].replaceChildren(view.board);return view;
    });
    focus(index);
  }
  function update(){
    if(!current())return;
    index=-1;data=null;rows=[];list.replaceChildren();
    for(const box of boxes)box.replaceChildren();
    status.textContent=delta.textContent=why.textContent='';
    why.hidden=true;locate.disabled=all.disabled=numbered.disabled=tsv.disabled=svgButton.disabled=true;
    const l=refs[+left.value],r=targets[+right.value];
    if(!snapshot&&l===r){status.textContent=tr('请选择两个不同的结构。');return;}
    try{data=structureDifference(earlier,l,doc,r,byId.checked);}
    catch{data=null;}
    if(!data){
      const n=Math.max(l.atoms.length,r.atoms.length);
      const limit=byId.checked&&n>320?320:MAX_SIDE;
      status.textContent=n>limit?tr('每个结构最多 {0} 个原子',limit):tr('未能匹配原子，请检查结构、缩写和导入状态。');
      return;
    }
    const {kind,changes,deltaMass,deltaFormula}=data;
    status.textContent=kinds()[kind]||tr('{0} 处变化',changes.length);
    if(kind==='duplicate'&&changes.length)status.textContent=tr('{0} 处变化',changes.length);
    delta.textContent=[deltaFormula&&deltaFormula!=='0'?deltaFormula:'',Number.isFinite(deltaMass)&&Math.abs(deltaMass)>1e-7?'Δm '+signedChange(deltaMass,4)+' Da':''].filter(Boolean).join('   ');
    const warnings=[];
    if(byId.checked&&data.source!=='id')warnings.push(tr('已按连接关系匹配。'));
    if(data.bounded||data.alternate)warnings.push(tr('原子对应可能不唯一。'));
    if(data.uncertain&&kind!=='unresolved')warnings.push(tr('请核对立体化学'));
    why.textContent=warnings.join(' ');why.hidden=!warnings.length;
    rows=[headers,...changes.map(c=>[types[c.type],c.left?.value||'—',c.right?.value||'—'])];
    const table=h('table',{},h('thead',{},h('tr',{},headers.map(v=>h('th',{},v)))),h('tbody',{},
      rows.slice(1).map((r,i)=>h('tr',{tabindex:0,onclick:()=>focus(i),onfocus:()=>focus(i),
        onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();focus(i);}}},
        r.map(v=>h('td',{},v))))));
    if(changes.length)list.append(table);
    numbered.disabled=tsv.disabled=svgButton.disabled=false;draw();
  }
  function locateHere(){
    if(!current()||!data||locate.disabled)return false;
    const refs=(snapshot?[active[1]]:active).flatMap(o=>[...o.atoms.map(id=>'a'+id),...o.bonds.map(id=>'b'+id)]);
    ui.closeModal();owner.resolve();revealRefs(ui,refs);
  }
  async function save(ext){
    if(!current()||!data)return false;
    const forms=[left,right].map(el=>el.selectedOptions[0].textContent);
    const detail=[status.textContent,delta.textContent,data.source==='id'?tr('沿用原子标识'):'',why.textContent].filter(Boolean).join('   ');
    const figures=[data.A,data.B].map((s,j)=>{
      const hits=targetsFor(-1)[j];
      return moleculeView(s.doc,s.entry.atoms,{highlight:hits.atoms,bondIds:hits.bonds,accent:j?'#a8cfdf':'#ecd1aa',
        numbers:new Map(s.atoms.map(a=>[a.id,a.number]))});
    });
    const content=ext==='svg'?report(figures,head,forms,rows,title,detail):
      '\uFEFF'+tabular([[title],[detail],[...head],forms,[],...rows]);
    await app.queueFileSave({title:tr('导出'),protectOwner:true,defaultName:'OpenDraw-difference.'+ext,
      filters:[{DisplayName:ext.toUpperCase(),Pattern:'*.'+ext}],data:content});
    return false;
  }
  numbered.onchange=()=>{if(data)draw();};left.onchange=right.onchange=byId.onchange=update;
  ui.openModal(title,body,[{label:tr('导出 TSV…'),run:()=>save('tsv')},{label:tr('导出 SVG…'),run:()=>save('svg')},
    {label:tr('定位结构'),emphasis:true,run:locateHere},{label:tr('关闭'),defaultAction:true}],{wide:true});
  const owner=ui.modal,[tsv,svgButton,locate]=owner.dlg.querySelectorAll('.dfoot button');
  update();
}
