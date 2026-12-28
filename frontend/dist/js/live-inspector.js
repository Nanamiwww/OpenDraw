import {loneDative,dativeWarning,convertLabel,convertible,convertDative,inlineArrowOffer} from './arrow-intent.js';
import { formulaDifference } from './structure-order.js';
// Review itself is read-only. Explicit corrections use the editor's history.
// The editor and all normal shortcuts remain available while it is open.
import { tr, language, listSep } from './i18n.js';
import { backend } from './backend.js';
import { icon } from './icons.js';
import { refreshQuickbar } from './workspaces.js';
import { tabular, fixed, formulaParts, differenceParts } from './analysis.js';
import { analysisGroups, material } from './stoichiometry.js';
import { runAnalysis, descriptorSlot } from './analysis-jobs.js';
import { reviewStructure } from './structure-checks.js';
import { buildScene, itemsBBox } from './render.js';

const selectedAtoms=ed=>[...ed.selectedAtomIds()];
const modeName=k=>k==='properties'?tr('实时分子性质'):tr('结构检查');
const idsByType={a:'atoms',b:'bonds',t:'texts',r:'arrows',g:'graphics'};

export function canOfferArrow(ed,pair){
  const hidden=ed.history.hidden;
  return !!pair&&!hidden?.bonds?.includes(pair.id)&&!hidden?.atoms?.includes(pair.a)&&
    !hidden?.atoms?.includes(pair.b)&&convertible(ed.doc,pair);
}

// The drawing assigns IDs across all object types. Display one-based
// positions within each type, retaining the real refs for navigation.
function issueCaptions(doc,items){
  const labels={a:tr('原子'),b:tr('键'),t:tr('文字'),r:tr('箭头'),g:tr('图形')};
  const wanted=new Set(items.flatMap(row=>row.refs)),captions=new Map();
  for(const kind of new Set([...wanted].map(ref=>ref[0]))){
    let index=0;
    for(const id of doc[idsByType[kind]].keys()){
      index++;
      const ref=kind+id;
      if(wanted.has(ref))captions.set(ref,labels[kind]+' '+index);
    }
  }
  return captions;
}

export function revealRefs(ui,refs){
  const {ed,app}=ui;
  if(ui.editLocked||ui.modal||ed.drag||app.history.pending||ed.editing)return;
  const names=new Set(refs);
  const scene=buildScene(app.doc);
  ed.clearSelection(false);
  for(const ref of names){
    const key=idsByType[ref[0]],n=Number(ref.slice(1));
    if(!app.doc[key]?.has(n))continue;
    ed.sel[key].add(n);
    if(key==='bonds'){
      const b=app.doc.bonds.get(n);
      ed.sel.atoms.add(b.a);ed.sel.atoms.add(b.b);
    }
  }
  const bounds=itemsBBox(scene.items.filter(s=>names.has(s.ref)))||app.doc.atomBox([...ed.sel.atoms]);
  ed.selectionChanged();
  if(bounds)ed.revealBox(bounds,64);
  ed.requestRender();ed.svg.focus({preventScroll:true});
}

const metrics=()=>[
  ['formula',tr('分子式')],['mass',tr('摩尔质量'),3,'g/mol'],['exact',tr('精确质量'),6,'Da'],
  ['charge',tr('电荷'),0],['CrippenClogP','cLogP',2],['tpsa','TPSA',1,'Å²'],
  ['NumHBD',tr('氢键供体'),0],['NumHBA',tr('氢键受体'),0],
  ['NumRotatableBonds',tr('可旋转键'),0],['NumRings',tr('环数'),0],
  ['NumAromaticRings',tr('芳香环数'),0],['FractionCSP3','Fsp³',3],
];
import {propertyValue,signedChange} from './display-precision.js';
const shown=(r,[k,,d])=>k==='formula'?r.formula||'—':fixed(r[k],d)||'—';

export function liveInspector(ui,h,ins){
  const {app,ed}=ui;
  const slot=descriptorSlot();
  // Non-chemical selections use the existing property editor. Leave the
  // comparison open, including its fixed reference, but never keep an old
  // molecule's actions live when an annotation has focus.
  const objectSelected=()=>!!(ed.sel.arrows.size||ed.sel.texts.size||ed.sel.graphics.size);
  const objectMode=()=>mode==='properties'&&objectSelected();
  const keyOf=()=>['arrows','texts','graphics'].map(k=>[...ed.sel[k]].join(',')).join('|');
  let mode='',epoch=-1,selection='',seq=0,anchor,reference,timer,stop,tag='',tagDoc=null,tagHidden,focusIssue='';
  const root=h('section',{class:'panel main live-panel',hidden:true});
  ins.prepend(root);
  const button=(text,onclick,c='btn small')=>h('button',{type:'button',class:c,onclick},text);
  function cancel(){clearTimeout(timer);stop?.();stop=null;seq++;}
  function open(next){
    if(ui.editLocked||ui.modal||ed.drag)return;
    ed.finishEditing(true);
    if(app.history.pending)return;
    cancel();
    if(next!=='properties')slot.clear();
    mode=next;
    tag=focusIssue='';tagDoc=null;
    if(mode&&app.settings.inspectorHidden)ui.setInspectorHidden(false);
    ui.pProps.hidden=!!mode;
    root.hidden=!mode;
    refreshQuickbar(ui);
    document.getElementById('app').classList.toggle('reviewing',!!mode);
    ins.scrollTop=0;
    ed.svg.focus({preventScroll:true});
    if(!mode){root.replaceChildren();ui.refreshProps();return;}
    refresh(true);
    if(objectMode())ui.refreshProps();
  }
  function refresh(force=false){
    if(!mode)return;
    const context=objectMode();
    const switched=ui.pProps.hidden===context;
    ui.pProps.hidden=!context;
    const selected=mode==='properties'?selectedAtoms(ed):[];
    const label=[app.docEpoch,app.doc.version,app.editSeq,language(),mode,app.settings.inspectorHidden,
      mode==='properties'?selected.join(','):objectSelected(),context?keyOf():''].join('/');
    // History.cancel can replace the Doc without advancing the revision.
    // Rebind actions to that instance without discarding a pinned reference.
    if(!force&&tag===label&&tagDoc===app.doc&&tagHidden===ed.history.hidden)return;
    tag=label;tagDoc=app.doc;tagHidden=ed.history.hidden;
    cancel();
    if(switched)ins.scrollTop=0;
    // The 125 ms debounce protects large drawings. Hide stale numbers
    // synchronously, including keyboard focus and the copy/pin controls.
    const previous=root.querySelector('.live-content');
    if(previous&&mode==='properties'&&!force){
      previous.hidden=true;
      for(const b of previous.querySelectorAll('button'))b.disabled=true;
    }
    if(app.settings.inspectorHidden){slot.clear();return;}
    if(epoch!==app.docEpoch){
      slot.clear();root.replaceChildren();epoch=app.docEpoch;reference=null;anchor=null;selection='';focusIssue='';
    }
    const ticket=seq;
    const draw=()=>{
      if(ticket!==seq)return;
      if(ed.drag||app.history.pending){timer=setTimeout(ready,90);return;}
      const state=app.documentState();
      const valid=()=>ticket===seq&&app.documentCurrent(state);
      const body=h('div',{class:'live-content'});
      const close=button(null,()=>open(''),'live-close');
      close.dataset.action='back';
      close.innerHTML=icon('returnPane');close.title=tr('返回属性面板');close.setAttribute('aria-label',close.title);
      const switcher=h('div',{class:'ins-tabs'});
      for(const k of ['properties','checks']){
        const active=mode===k&&!context;
        const label=k==='checks'?tr('结构检查'):!context&&objectSelected()?tr('对象属性'):tr('性质对照');
        const b=button(label,e=>{
          if(k===mode)return;
          open(k);
          if(e.detail===0&&mode===k)root.querySelector('[data-action="'+k+'"]:enabled')?.focus({preventScroll:true});
        },'ins-tab'+(active?' on':''));
        b.dataset.action=k;
        if(context&&k==='properties'){b.disabled=true;b.title=tr('取消选择后返回性质对照。');}
        b.setAttribute('aria-pressed',String(active));switcher.append(b);
      }
      const focus=root.contains(document.activeElement)?document.activeElement.dataset.action:'';
      const scroll=ins.scrollTop;
      const title=context?tr('对象属性'):modeName(mode);
      root.replaceChildren(h('div',{class:'ins-head ins-title'},close,h('span',{class:'ins-name',role:'heading','aria-level':2},title)),switcher,body);
      const note=(s,c='')=>h('p',{class:'note '+c},s);
      try{
        if(context){body.append(note(tr('取消选择后返回性质对照。')));selection='';}
        else if(!app.doc.atoms.size&&!app.doc.texts.size&&!app.doc.arrows.size)body.append(note(tr('请先绘制或导入结构')));
        else if(mode==='checks')drawChecks(body,note,valid);
        else drawProperties(body,note,valid,selected);
      }catch{body.replaceChildren(note(tr('计算未完成，请缩小范围或固定部分原子。'),'warntext'));}
      if(focus)[...root.querySelectorAll('[data-action]')].find(b=>b.dataset.action===focus)?.focus({preventScroll:true});
      ins.scrollTop=scroll;
    };
    root.dataset.pending='1';root.setAttribute('aria-busy','true');
    const ready=()=>{draw();if(ticket===seq&&!ed.drag&&!app.history.pending){delete root.dataset.pending;root.removeAttribute('aria-busy');}};
    if(force||context)ready();else timer=setTimeout(ready,125);
  }
  function arrowAction(pair,valid){
    if(!canOfferArrow(ed,pair))return null;
    const action=button(convertLabel(),()=>{
      if(valid()&&action.isConnected&&tagHidden===ed.history.hidden)convertDative(ed,pair);
    });
    inlineArrowOffer(pair,action);
    return action;
  }
  function drawChecks(body,note,valid){
    const doc=app.doc;
    const report=reviewStructure(doc,doc.atoms.size>12000?null:buildScene(doc));
    const captions=issueCaptions(doc,report.items);
    const list=h('div',{class:'live-issues'});
    const warn=report.items.filter(i=>i.error).length;
    body.append(h('div',{class:'live-status',role:'status'},report.items.length?
      tr('错误 {0}，待核对 {1}',warn,report.items.length-warn):report.partial?tr('检查未完成'):tr('未发现明显问题')));
    if(report.partial)body.append(note(tr('部分项目未检查。请拆分大图或单独核对反应步骤。')));
    for(const row of report.items){
      const id=row.code+row.refs.join();
      const locate=button(null,()=>{
        if(!valid()||app.history.pending||ed.drag||ui.editLocked)return;
        focusIssue=id;
        revealRefs(ui,row.refs);
        for(const e of list.querySelectorAll('.live-issue'))e.classList.toggle('current',e===locate);
      },'live-issue'+(row.error?' error':'')+(focusIssue===id?' current':''));
      locate.dataset.action=id;locate.dataset.kind=row.code;
      locate.title=tr('定位到画布');
      const caption=row.refs.map(ref=>captions.get(ref)).filter(Boolean).join(listSep());
      locate.append(h('span',{},row.label),h('small',{},caption));
      const fix=row.code==='dative'&&arrowAction(doc.bonds.get(Number(row.refs[0].slice(1))),valid);
      if(fix){
        locate.id='live-issue-'+list.childElementCount;
        fix.setAttribute('aria-describedby',locate.id);
        list.append(h('div',{class:'live-correction'},locate,fix));
      }else list.append(locate);
    }
    if(report.items.length){
      const geometry=report.items.some(row=>['overlap','length','angle'].includes(row.code));
      body.append(list,note(geometry?tr('单击条目定位。距离和角度仅供核对。'):tr('单击条目定位。')));
    }
    if(doc.arrows.size)body.append(button(tr('反应计量表…'),()=>ui.showAnalysis('reaction')),
      button(tr('检查反应路线')+'…',()=>ui.reviewRoute()));
    if(doc.usedChecks().length)body.append(button(tr('导入检查'),()=>ui.showImportChecks()));
  }
  function drawProperties(body,note,valid,selected){
    const doc=app.doc;
    if(!doc.atoms.size){body.append(note(tr('请先绘制或导入结构')));return;}
    const large=doc.atoms.size>4000;
    if(large&&(!selected.length||selected.length>4000)){
      body.append(note(tr('结构较多，请先选择一个分子。')));return;
    }
    const rows=analysisGroups(doc,large?selected:null);
    if(selection!==selected.join(',')){
      selection=selected.join(',');
      if(selected.length)anchor=selected[0];
    }
    const index=Math.max(0,rows.findIndex(r=>r.atoms.includes(anchor)));
    const row=rows[index];
    if(!row||row.atoms.length>4000){body.append(note(tr('结构过大，暂不计算实时性质。')));return;}
    anchor=row.atoms[0];
    if(selected.length){
      const own=new Set(row.atoms);
      if(selected.some(id=>!own.has(id))){
        body.append(note(tr('请选择一个完整结构。')),
          button(tr('分子性质对比…'),()=>{if(valid()&&!ed.drag&&!app.history.pending)ui.showAnalysis('compare');}));
        return;
      }
    }
    Object.assign(row,material(doc,row));
    const name=tr('结构 {0}',row.ordinal);
    const head=h('div',{class:'live-nav'});
    const go=delta=>{
      if(!valid()||app.history.pending||ed.drag||ui.editLocked)return;
      const r=rows[(index+delta+rows.length)%rows.length];
      anchor=r.atoms[0];
      revealRefs(ui,r.atoms.map(id=>'a'+id));
      refresh(true);
    };
    const jump=(d,label)=>{
      const b=button(null,()=>go(d),'live-move');
      b.title=label;b.setAttribute('aria-label',label);b.dataset.action='move'+d;
      b.innerHTML=icon('chevron');b.disabled=rows.length===1;
      return b;
    };
    const part=large?name:name+' / '+rows.length;
    const focus=button(selected.length?part:tr('浏览 · {0}',part),()=>go(0),'live-select');
    focus.title=tr('定位到画布');
    head.append(jump(-1,tr('上一个结构')),focus,jump(1,tr('下一个结构')));
    const pair=loneDative(doc,row.atoms);
    if(pair){
      body.append(head,note(dativeWarning(),'warntext'));
      const action=arrowAction(pair,valid);
      if(action)body.append(action);
      return;
    }
    const label=h('div',{class:'live-status',role:'status'});
    const table=h('table',{class:'live-table'});
    const actions=h('div',{class:'live-actions'});
    const pin=button(reference?tr('清除参照'):tr('固定为参照'),()=>{
      if(!valid()||app.history.pending||ed.drag||ui.editLocked)return;
      reference=reference?null:{...Object.fromEntries(metrics().map(([k])=>[k,row[k]])),index:row.ordinal,counts:row.counts&&{...row.counts}};
      refresh(true);
    });
    pin.dataset.action='pin';pin.disabled=!reference;
    const changes=(screen=false)=>{
      if(!reference||!row.counts)return [];
      const delta=(a,b,precision,unit)=>{
        if(screen)return signedChange(a-b,unit==='Da'?4:2)+' '+unit;
        const value=(a-b).toFixed(precision);
        return (+value>0?'+':'')+(+value===0?Number(0).toFixed(precision):value)+' '+unit;
      };
      return [['Δ',formulaDifference(row.counts,reference.counts)],
        ['ΔM',delta(row.mass,reference.mass,3,'g/mol')],['Δm',delta(row.exact,reference.exact,6,'Da')]];
    };
    const copy=button(tr('复制表格'),async()=>{
      if(!valid()||app.history.pending||ed.drag||ui.editLocked)return;
      const values=metrics().map(m=>[m[1]+(m[3]?' ('+m[3]+')':''),shown(row,m),...(reference?[shown(reference,m)]:[])]);
      try{
        await backend.copyText(tabular([[tr('性质'),name,...(reference?[tr('参照')+' #'+reference.index]:[])],...values,...changes().map(([k,v])=>[k,v,''])]),{systemOnly:true});
        if(valid())ui.toast(tr('表格已复制'),'ok');
      }catch{if(valid())ui.toast(tr('复制失败，请重试'),'err');}
    });
    copy.disabled=true;copy.dataset.action='copy';
    actions.append(pin,copy);
    body.append(head,actions,table,label);
    if(reference){
      const rows=changes(true),raw=changes();
      if(rows.length)body.append(h('div',{class:'live-delta','aria-label':tr('当前结构与参照的差值')},
        rows.map(([k,v],i)=>h('span',k==='Δ'?{}:{title:raw[i][1]},k+'  ',k==='Δ'?differenceParts(h,v):v))));
      body.append(note(tr('参照保留固定时的数值，不随图稿更新。')));
    }
    if(selected.length&&selected.length!==row.atoms.length)
      body.append(note(tr('显示单个完整结构，可用箭头切换。')));
    const update=()=>{
      table.classList.toggle('with-reference',!!reference);
      const head=reference?h('thead',{},h('tr',{},[tr('性质'),'#'+row.ordinal,tr('参照')+' #'+reference.index].map(s=>h('th',{scope:'col'},s)))):null;
      const cells=metrics().map(m=>{
        const cell=r=>h('td',{'data-value':m[0],title:m[0]==='formula'?null:shown(r,m)},
          m[0]==='formula'?formulaParts(h,r.formula):propertyValue(m[0],r[m[0]],m[2])||'—');
        return h('tr',{},h('th',{scope:'row'},m[1],m[3]&&h('small',{},m[3])),cell(row),reference&&cell(reference));
      });
      table.replaceChildren(...(head?[head]:[]),h('tbody',{},cells));
    };
    update();
    const done=ok=>{
      if(!valid())return;
      label.textContent=!row.mass?tr('无法确定组成，请核对结构。'):
        ok?tr('性质估算（RDKit）'):tr('部分性质无法计算');
      copy.disabled=!row.mass;pin.disabled=!reference&&!row.mass;
    };
    if(!row.mass||row.multi){done(false);return;}
    label.textContent=tr('正在计算…');
    stop=runAnalysis(doc,[row],'compare','',(_,data)=>{
      if(valid()&&data){Object.assign(row,data);update();}
    },status=>done(status==='ok'&&Number.isFinite(row.tpsa)),slot);
  }
  return {open,refresh,get mode(){return mode;}};
}
