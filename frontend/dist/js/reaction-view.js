import {writeRxn} from './rxn-output.js';
import {tr, gap} from './i18n.js';
import {backend} from './backend.js';
import {workshop,workOffThread,graphic} from './research-ui.js';
import {reactionDiagram} from './reaction-layout.js';
import {icon} from './icons.js';
import {researchGraph} from './research-graph.js';
import {reactionArrow,reactionDefaults,displayFormula} from './stoichiometry.js';
import {reactionSide,reactionChanges,mappingSize,MAX_SIDE} from './reaction-map.js';
import {symbolOf} from './elements.js';
import {reactionSmiles} from './mapped-smiles.js';
import {wedgeNote} from './stereo-export.js';
import {sourceMapping} from './reaction-source.js';

// Session-only inputs. Keep fixed assignments out of files and preferences.
const sessions=new WeakMap();
const atomText=(a,n)=>(a.iso||'')+symbolOf(a.z)+(n?' · '+n:'');
const bond=o=>({0:'—',1:'1',1.5:tr('芳香'),2:'2',3:'3'})[o]??String(o);
const atomNumbers=(side,lookup,ids)=>ids.map(i=>atomText(side.atoms[i],lookup.get(side.atoms[i].id))).join(' / ');
const roles=()=>[['in',tr('反应物')],['out',tr('产物')],['agent',tr('试剂')],['omit',tr('排除')]];
export function showReaction(ui,h,step=null) {
  return workshop(ui,h,tr('反应原子映射'),'mapping',params=>reaction(params,step),{limit:36});
}
// Tab visits the current row and its pin, not every row in a large map.
function mappingKeys(body,restore){
  const rows=body.rows;
  if(!rows.length)return;
  const pin=r=>r.querySelector('input:enabled');
  const step=(r,n)=>{
    if(!r)return;
    r.tabIndex=n;
    const box=pin(r);if(box)box.tabIndex=n;
  };
  let active;
  const activate=r=>{
    if(r===active)return;
    step(active,-1);active=r;step(r,0);
  };
  const go=(r,box)=>{
    const target=(box&&pin(r))||r;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest',inline:'nearest'});
  };
  body.addEventListener('focusin',e=>activate(e.target.closest('tr')));
  body.addEventListener('keydown',e=>{
    if(e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
    const row=e.target.closest('tr'),i=row.sectionRowIndex;
    const to={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:rows.length-1};
    if(Object.hasOwn(to,e.key)){
      e.preventDefault();e.stopPropagation();
      go(rows[Math.max(0,Math.min(rows.length-1,to[e.key]))],e.target!==row);
    }else if(e.key===' '&&e.target===row&&pin(row)){
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)pin(row).click();
    }
  });
  for(const r of rows)step(r,-1);
  activate(rows[restore?.index]||rows[0]);
  if(restore&&document.activeElement===document.body)go(active,restore.box);
}

function reaction({doc,ed,h,btn,rows,select,main,top,tail,message,enable,current,locate,owner,ui},step) {
  const arrow=reactionArrow(doc,ed.sel.arrows);
  const {source,ambiguous,role,degenerate}=reactionDefaults(doc,arrow,rows);
  const assigned=new Map((step||[]).flatMap(row=>row.atoms.map(id=>[id,row.role])));
  const picked=r=>assigned.get(r.atoms[0])??role(r);
  const hasMap=!!source?.numbers.size;
  let asFile=false,exportMap=null;
  const scope=JSON.stringify([arrow?.id,rows.map(r=>r.atoms),step?rows.map(picked):null]);
  const draft=sessions.get(doc);
  const drafts=draft?.version===doc.version?draft.items:new Map();
  const prior=drafts.get(scope);
  const toolbar=h('div',{class:'rx-roles'});
  const scheme=h('div',{class:'rx-scheme',tabindex:0,role:'region','aria-label':tr('反应原子映射')});
  const details=h('div',{class:'rx-data'}),instruction=h('div',{class:'rx-note'});
  const partial=h('input',{type:'checkbox'}),choice=select([],tr('映射方案'));
  const calculate=btn(tr('重新计算'),()=>solve());
  const clear=btn(tr('清除固定'),()=>{pins=[];first=null;solve();});
  const copy=btn(tr('复制反应 SMILES'),async()=>{
    if(!smiles||!current())return;
    try{
      await backend.copyText(smiles,{systemOnly:true});
      if(current())ui.toast(tr('已复制反应 SMILES'),'ok',null,2400,{modal:owner});
    }catch{if(current())message(tr('复制失败，请重试'),true);}
  });
  let A,B,result,changes,pins=prior?.pins.slice()||[],first=null,stop,records=[],smiles=null,svgView=null,solving=false,hint='';
  partial.checked=!!prior?.partial;
  let pairView=!!prior?.pairView,zoom=prior?.zoom??null,scroll=null;
  const remember=(index=choice.selectedIndex)=>{
    if(!current())return;
    drafts.set(scope,{roles:rows.map(r=>r.role),partial:partial.checked,pins:pins.slice(),index,pairView,zoom,asFile});
    if(drafts.size>12)drafts.delete(drafts.keys().next().value);
    sessions.set(doc,{version:doc.version,items:drafts});
  };
  const showPairs=btn(tr('原子对应'),()=>{pairView=!pairView;display(+choice.value);},'btn rx-pairs');
  const control=(glyph,text,run)=>h('button',{type:'button',title:text,'aria-label':text,html:icon(glyph),onclick:run});
  const smaller=control('zoomOut',tr('缩小'),()=>scale(.8));
  const bigger=control('zoomIn',tr('放大'),()=>scale(1.25));
  const fit=control('fit',tr('适合窗口'),()=>scale(0));
  const controls=h('div',{class:'rx-map-controls',hidden:true},smaller,fit,bigger,showPairs);
  function scale(factor){
    const board=scheme.querySelector('svg');
    if(!board)return;
    const base=board.viewBox.baseVal;
    const ratio=Math.min(1,scheme.clientHeight*base.width/scheme.clientWidth/base.height);
    const old=zoom||ratio;
    if(factor!=null)zoom=factor?Math.max(ratio,Math.min(4,old*factor)):0;
    if(zoom && zoom<=ratio+.001)zoom=0;
    const cx=scheme.scrollLeft+scheme.clientWidth/2,cy=scheme.scrollTop+scheme.clientHeight/2;
    board.style.width=zoom?zoom*100+'%':'100%';
    board.style.height=zoom?'auto':'100%';
    smaller.disabled=!zoom;
    bigger.disabled=zoom>=4;
    if(factor!=null) {
      const by=(zoom||ratio)/old;
      scheme.scrollLeft=cx*by-scheme.clientWidth/2;
      scheme.scrollTop=cy*by-scheme.clientHeight/2;
      remember();
    }
  }
  function buttonState(valid){
    controls.hidden=!valid;
    enable(valid,valid);copy.disabled=!valid||!smiles;clear.disabled=!pins.length&&first==null;
    choice.disabled=!valid||!result||result.results.length<2;
  }
  top.append(h('label',{},partial,tr('允许部分映射')),choice,clear,calculate,copy);
  const revert=btn(tr('恢复原始映射'),()=>{
    for(const r of rows){r.role=source.roles.get(r);r.picker.value=r.role;}
    pins=[];zoom=null;solve(0,null,true);
  });
  if(hasMap)top.insertBefore(revert,copy);
  main.append(toolbar,scheme,h('div',{class:'rx-map-info'},instruction,controls),details);
  function invalidate(){
    stop?.();solving=false;records=[];result=null;exportMap=null;smiles=null;svgView=null;first=null;
    if(scheme.firstElementChild)scroll=[scheme.scrollLeft,scheme.scrollTop];
    scheme.replaceChildren();details.replaceChildren();choice.replaceChildren();buttonState(false);
  }
  function changed(){
    pins=[];zoom=null;solve();
  }
  for(const r of rows){
    r.role=prior?.roles[rows.indexOf(r)]||picked(r);
    r.graph=r.mass&&!r.multi?researchGraph(doc,r.atoms):null;
    const box=select(roles(),tr('角色')+' '+r.index,roles().findIndex(([k])=>k===r.role));
    r.picker=box;
    box.onchange=()=>{r.role=box.value;changed();};
    const name=r.index+gap()+displayFormula(r.formula);
    const link=btn(name,()=>locate(r.atoms),'rx-link');
    link.title=tr('定位结构 {0}',r.index)+' · '+displayFormula(r.formula);
    toolbar.append(h('div',{class:'rx-role'},link,box));
  }
  partial.onchange=()=>solve();
  choice.onchange=()=>display(+choice.value);
  function anchor(side,id) {
    if(solving||!current()||!result)return;
    if(side===A){
      const i=A.ids.get(id);
      if(i==null)return;
      const found=pins.findIndex(p=>p[0]===id);
      if(found>=0){pins.splice(found,1);solve();return;}
      first=id;clear.disabled=false;
      instruction.textContent=tr('已选 {0}，请在产物中点击同元素、同核素的原子',atomText(A.atoms[i],result.left?.get(id)??i+1));
      const n=scheme.querySelector('[data-id="'+id+'"]');
      scheme.querySelectorAll('[data-id]').forEach(e=>e.setAttribute('fill','transparent'));
      n?.setAttribute('fill','#a0bdd481');
      return;
    }
    if(first==null){message(tr('请先在反应物中选择原子'),true);return;}
    if(B.atoms[B.ids.get(id)]?.el!==A.atoms[A.ids.get(first)]?.el || pins.some(p=>p[1]===id)){
      message(tr('元素、核素不一致，或该原子已固定'),true);return;
    }
    pins.push([first,id]);solve();
  }
  function solve(preferred=0,restore=null,fromFile=false){
    if(!current())return;
    asFile=fromFile&&hasMap;
    revert.hidden=asFile;
    remember(preferred);
    invalidate();instruction.textContent=tr('核对上方角色。点击反应物原子，再点击产物原子可固定对应关系。');
    const lhs=rows.filter(r=>r.role==='in'),rhs=rows.filter(r=>r.role==='out');
    const fail=s=>{
      scheme.append(h('div',{class:'rx-empty'},instruction.textContent));
      instruction.textContent='';message(s,true);
    };
    if(!lhs.length||!rhs.length)return fail(degenerate?tr('箭头过短，无法判断方向。请重画箭头或手动指定角色。'):
      ambiguous?tr('请框选当前步骤，或手动指定角色。'):
      tr('请标明两侧结构，或先在画布上选中反应箭头。'));
    if(rows.some(r=>r.role!=='omit'&&!r.graph))return fail(tr('请展开缩写，拆分多组分记录或排除不支持的结构。'));
    if([lhs,rhs].some(group=>mappingSize(group)>MAX_SIDE))
      return fail(tr('每侧最多映射 {0} 个原子',MAX_SIDE));
    A=reactionSide(lhs);B=reactionSide(rhs);
    if(!A||!B)return fail(tr('该反应含不支持的原子'));
    if(asFile){
      result=sourceMapping(A,B,source.numbers);
      if(!result)return fail(tr('无法保留原子映射。请检查元素、同位素和每侧编号（1–999，不重复）。'));
      pins=result.pins.slice();
      partial.checked=result.matched<Math.max(A.atoms.length,B.atoms.length);
      choice.replaceChildren(h('option',{value:0},tr('原始映射')));
      display(0,restore);return;
    }
    solving=true;message(tr('正在计算原子映射…'));
    stop=workOffThread('reaction',[A,B,pins,partial.checked],r=>{
      if(!current())return;
      solving=false;
      if(r.reason) {
        const reasons={balance:tr('两侧元素或核素数不一致。请补全反应，或启用部分映射。'),
          'no-match':tr('两侧没有可对应的元素'),anchors:tr('固定关系有冲突，请清除后重试。'),
          size:tr('每侧最多映射 {0} 个原子',MAX_SIDE)};
        return fail(reasons[r.reason]||tr('计算未完成，请缩小范围或固定部分原子。'));
      }
      result=r;
      choice.replaceChildren(...r.results.map((_,i)=>h('option',{value:i},tr('方案 {0} / {1}',i+1,r.results.length)+(r.more?'+':''))));
      display(r.results[preferred]?preferred:0,restore);
    });
  }
  function display(i,restore=null) {
    if(!current()||!result)return;
    if(scheme.firstElementChild)scroll=[scheme.scrollLeft,scheme.scrollTop];
    choice.selectedIndex=i;first=null;
    const map=result.results[i],out=reactionChanges(A,B,map);
    const {left,right}=asFile?result:out;
    exportMap=new Map([...left,...right]);
    changes=out.changes;
    const marks=[new Set(),new Set()],links=[new Set(),new Set()];
    function implicated(c){
      const a=c.atom!=null?[c.atom]:c.left?[c.left.u,c.left.v]:[c.right.u,c.right.v].map(k=>out.reversed[k]).filter(k=>k>=0);
      const b=c.atom!=null?[map[c.atom]]:c.right?[c.right.u,c.right.v]:a.map(k=>map[k]).filter(k=>k>=0);
      return [a,b];
    }
    for (const c of changes) {
      if(c.left)links[0].add(c.left.id);
      if(c.right)links[1].add(c.right.id);
      const [a,b]=implicated(c);
      a.forEach(k=>marks[0].add(A.atoms[k].id));b.forEach(k=>marks[1].add(B.atoms[k].id));
    }
    // Numbering is temporary. Show all changed edges in the exported figure.
    const groups=[rows.filter(r=>r.role==='in'),rows.filter(r=>r.role==='out')];
    const {diagram,boards,lines}=reactionDiagram({doc,groups,sides:[A,B],labels:[left,right],pins,marks,links,anchor});
    if(zoom==null)zoom=lines>1?1:0;
    svgView=diagram.cloneNode(true);
    svgView.querySelectorAll('[data-id]').forEach(e=>e.remove());
    scheme.replaceChildren(diagram);
    showPairs.textContent=pairView?tr('反应变化'):tr('原子对应');
    showPairs.setAttribute('aria-pressed',String(pairView));
    instruction.textContent=asFile?'':tr('仅按连接关系推断');
    showPairs.title=instruction.title=tr('点击左、右两侧原子固定对应。再次点击已固定的左侧原子可解除。圆点表示固定。');
    const labels={break:tr('断键'),form:tr('成键'),order:tr('键级变化'),partial:tr('未覆盖的键'),q:tr('形式电荷'),h:tr('连接氢数')};
    const table=h('table'),columns=[tr('变化'),tr('反应物原子'),tr('产物原子'),tr('反应前'),tr('反应后')];
    const content=h('tbody');
    table.append(h('thead',{},h('tr',{},columns.map(v=>h('th',{},v)))),content);
    const recordsChanges=changes.map(c=>{
      const [a,b]=implicated(c);
      return [labels[c.type],atomNumbers(A,left,a),atomNumbers(B,right,b),...([c.from,c.to].map(v=>c.atom==null?bond(v):String(v)))];
    });
    const reset=()=>boards.forEach(({j,box})=>box.halo(marks[j],links[j]));
    changes.forEach((c,k)=>{
      const [a,b]=implicated(c);
      const ids=[a.map(i=>A.atoms[i].id),b.map(i=>B.atoms[i].id)];
      const show=()=>boards.forEach(({j,box})=>box.halo(ids[j],[(j?c.right:c.left)?.id]));
      content.append(h('tr',{tabindex:0,onpointerenter:show,onpointerleave:reset,onfocus:show,onblur:reset,
        onclick:()=>locate(ids.flat()),onkeydown:e=>{if(e.key==='Enter')locate(ids.flat());},title:tr('定位结构')},recordsChanges[k].map(v=>h('td',{},v||'—'))));
    });
    smiles=reactionSmiles(rows,left,right);
    const missing=A.atoms.length+B.atoms.length-2*result.matched;
    const counts=t=>changes.filter(c=>c.type===t).length;
    const stats=[tr('已映射 {0} 对原子',result.matched),tr('成键 {0}，断键 {1}，键级变化 {2}',counts('form'),counts('break'),counts('order')),
      missing?tr('未对应 {0} 个原子',missing):'',result.bounded?tr('已到搜索上限，仅列候选'):result.results.length>1?tr('存在多种等价评分方案'):''].filter(Boolean);
    const wedgeIssue=!smiles&&rows.some(r=>['in','out','agent'].includes(r.role)&&r.graph?.unreadableWedge);
    if(wedgeIssue)stats.push(wedgeNote());
    copy.title=wedgeIssue?wedgeNote():'';
    hint=[...stats,asFile?tr('原始映射'):instruction.textContent].join(gap());
    const pairAtoms=[];
    const pairs=[[tr('映射号'),tr('元素'),tr('反应物'),tr('原子编号'),tr('产物'),tr('原子编号'),tr('固定')]];
    A.atoms.forEach((a,k)=>{
      const b=B.atoms[map[k]];
      pairAtoms.push([a.id,b?.id]);
      pairs.push([left.get(a.id)??'',atomText(a),a.group,a.local+1,b?.group??'',b?b.local+1:'',pins.some(p=>p[0]===a.id)?'✓':'']);
    });
    B.atoms.forEach((b,k)=>{if(out.reversed[k]<0){
      pairs.push([right.get(b.id)??'',atomText(b),'','',b.group,b.local+1,'']);pairAtoms.push([null,b.id]);
    }});
    records=[[hint],['Reaction SMILES',smiles||''],[],columns,...recordsChanges,[],...pairs];
    if(pairView){
      const pairRows=h('tbody');
      pairAtoms.forEach(([a,b],k)=>{
        const values=pairs[k+1];
        const show=()=>boards.forEach(({j,box})=>box.halo([j?b:a]));
        const pin=h('input',{type:'checkbox',disabled:a==null||b==null,checked:!!values[6],
          'aria-label':tr('固定映射 {0}',values[0]||'—'),onchange:()=>{
            if(!current()||solving||!result)return;
            if(pin.checked)pins.push([a,b]);
            else pins=pins.filter(p=>p[0]!==a);
            const focus=document.activeElement;
            solve(0,pin.closest('tr').contains(focus)?{index:k,box:focus===pin}:null);
          }});
        const reveal=()=>locate([a,b].filter(id=>id!=null));
        pairRows.append(h('tr',{tabindex:0,onpointerenter:show,onpointerleave:reset,onfocusin:show,onfocusout:reset,
          onclick:e=>{if(!e.target.closest('input'))reveal();},onkeydown:e=>{if(e.key==='Enter'&&e.target===e.currentTarget)reveal();}},
          ...values.slice(0,6).map(v=>h('td',{},v||'—')),h('td',{},pin)));
      });
      details.replaceChildren(h('table',{class:'rx-atom-pairs'},h('thead',{},h('tr',{},pairs[0].map(v=>h('th',{},v)))),pairRows));
    }else details.replaceChildren(changes.length?table:h('div',{class:'rx-empty'},tr('未检测到键级、连接氢数或形式电荷的变化')));
    message(stats);buttonState(true);scale();
    if(scroll){scheme.scrollTo(...scroll);scroll=null;}
    const body=details.querySelector('tbody');
    if(body)mappingKeys(body,restore);
    remember(i);
  }
  solve(prior?.index??0,null,prior?.asFile??(hasMap&&rows.every(r=>source.roles.get(r)===r.role)));
  return {stop:()=>stop?.(),table:()=>records,rxn:()=>exportMap?writeRxn(doc,rows,exportMap,'V3000').data:null,vector:()=>graphic(svgView,tr('反应原子映射'),hint)};
}
