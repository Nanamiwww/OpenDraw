import { yieldAlerts } from './yield-status.js';
// Publication check on the very same display list and scale as the preview.
// Recommendations are editable per export session. None changes the drawing,
// the saved rendering or whether the user may export.
import { tr, listSep } from './i18n.js';
import { emfMetricPt, emfMinTypeSize } from './emf.js';
import { documentFontFace, figureWidthClass, maxWidthCm } from './styles.js';
import { nameStale } from './identity.js';
import { overlaps, reviewWedges } from './structure-checks.js';
import { wedgeNote } from './stereo-export.js';
import { revealRefs } from './live-inspector.js';

export function inspectMarks(sc){
  const fonts=new Set(),otherFaces=new Set(),scripts=new Set(),refs={};
  for(const {runs,items} of sc.labels.values())runs?.forEach((r,i)=>{
    if(r.kind==='sub'||r.kind==='sup')scripts.add(items[i]);
  });
  let smallestType=Infinity,smallestEmfType=Infinity,thinnestStroke=Infinity,mainType=Infinity;
  for(const item of sc.items){
    if(item.t==='text'&&item.size>0&&item.s.trim()){
      if(item.size<smallestType){smallestType=item.size;refs.small=item.ref;}
      const w=emfMinTypeSize(item);
      if(w<smallestEmfType){smallestEmfType=w;refs.emf=item.ref;}
      if(item.script!=='sub'&&item.script!=='sup'&&!scripts.has(item)&&item.size<mainType){
        mainType=item.size;refs.main=item.ref;
      }
      const font=item.font||'Arial';
      fonts.add(font);
      if(/[^\x00-\x7f]/.test(item.s))for(const c of item.s){
        const face=documentFontFace(font,c);
        if(face!==font)otherFaces.add(face);
      }
    }
    if((item.t==='line'||item.t==='polyline'||item.stroke)&&item.w>0&&item.w<thinnestStroke){
      thinnestStroke=item.w;refs.line=item.ref;
    }
  }
  return {smallestType,smallestEmfType,thinnestStroke,mainType,fonts,otherFaces,refs};
}

export function inspectScope(doc,only,scene){
  const findings=[],ink=overlaps(scene);
  for(const {label,refs} of yieldAlerts(doc,only.texts))findings.push(['yield',label,refs]);
  const checkConsistency=(list,key,kind,title)=>{
    const marks=new Map();
    for(const id of list){
      const v=key(id);
      if(Number.isFinite(v)&&!marks.has(v))marks.set(v,kind+id);
    }
    if(marks.size>1)findings.push(['mixed-'+kind,title,[...marks.values()].slice(0,6)]);
  };
  checkConsistency(only.bonds,id=>doc.styleOf(doc.bonds.get(id)).lineWidth,'b',tr('化学键线宽不一致。'));
  checkConsistency(only.texts,id=>{
    const t=doc.texts.get(id);
    return !t||t.gen||t.arrowAnchor?null:t.size||doc.styleOf(t).captionSize;
  },'t',tr('独立文字使用了多种字号。'));
  const faces=new Map();
  for(const item of scene.items)if(item.t==='text'&&item.s.trim()&&item.ref){
    const f=item.font||'Arial';
    if(!faces.has(f))faces.set(f,item.ref);
  }
  if(faces.size>1)findings.push(['mixed-font',tr('图中使用了多种字体。')+' '+[...faces.keys()].slice(0,4).join(listSep()),[...faces.values()].slice(0,6)]);
  const short=[];
  for(const id of only.bonds){
    const b=doc.bonds.get(id),a=doc.atoms.get(b?.a),z=doc.atoms.get(b?.b);
    if(!a||!z||b.order===9||a.tilt||z.tilt)continue;
    if(Math.hypot(z.x-a.x,z.y-a.y)<.42*doc.styleOf(b).bondLength)short.push('b'+id);
    if(short.length===6)break;
  }
  if(short.length)findings.push(['short',tr('键长偏离当前样式'),short]);
  const wedges=reviewWedges(doc,only);
  if(wedges.refs.length)findings.push(['wedge-ambiguity',wedgeNote(),wedges.refs.slice(0,6)]);
  if(wedges.partial)findings.push(['wedge-partial',tr('部分楔键未检查，请单独核对相关结构。')]);
  if(only.partial)for(const b of doc.bonds.values()){
    if(only.atoms.has(b.a)!==only.atoms.has(b.b)){
      findings.push(['cut',tr('选区切断了化学键，请核对导出范围。'),['b'+b.id]]);break;
    }
  }
  if(only.omitted?.length)findings.push(['omitted',tr('部分关联文字未包含在选区内。'),['t'+only.omitted[0]]]);
  for(const id of only.texts){
    const t=doc.texts.get(id);
    if(t?.gen&&nameStale(doc,t)){findings.push(['name',tr('名称待更新'),['t'+id]]);break;}
  }
  for(const i of ink.items.slice(0,4))findings.push(['ink',i.label,i.refs]);
  if(ink.partial||ink.items.length>4)findings.push(['partial',tr('这里只列出部分重叠情况，请打开结构检查。')]);
  return findings;
}
const point=v=>v<.01?'< 0.01 pt':Number(v.toFixed(2))+' pt';
const parse=input=>{
  const s=input.value.normalize('NFKC').trim().replace(',','.');
  const n=/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)?Number(s):NaN;
  const ok=n>0&&n<=100;
  if(ok)input.removeAttribute('aria-invalid');else input.setAttribute('aria-invalid','true');
  return ok?n:null;
};

export function preflight(ui,h,state,img){
  const some=(s,def)=>h('input',{type:'text',inputmode:'decimal',maxlength:7,autocomplete:'off','aria-label':s,value:def});
  const type=some(tr('正文字号下限'),'6'),stroke=some(tr('线宽下限'),'0.25');
  const gray=h('input',{type:'checkbox'});
  const toggle=h('label',{class:'check'},gray,tr('灰度预览'));
  const heading=h('summary',{},tr('插图检查'));
  const controls=h('div',{class:'pf-inputs'},...[type,stroke].map(input=>h('label',{},input.getAttribute('aria-label'),input,'pt')));
  const actual=h('input',{type:'checkbox'});
  const style=h('select',{'aria-label':tr('检查标准')},
    h('option',{value:'general'},tr('常规')),h('option',{value:'document'},tr('文档样式')),h('option',{value:'custom'},tr('自定义')));
  controls.prepend(style);
  controls.append(h('label',{class:'check',title:tr('按每英寸 96 个逻辑像素预览，屏幕实物尺寸取决于显示设置。')},actual,tr('按导出尺寸预览')));
  style.onchange=()=>{
    if(style.value==='custom')return;
    const doc=state.doc.style;
    type.value=style.value==='document'?Math.min(doc.captionSize,doc.labelSize):6;
    stroke.value=style.value==='document'?doc.lineWidth:.25;
    redraw();
  };
  const result=h('div',{class:'pf-list',role:'status'});
  const root=h('details',{class:'preflight'},heading,controls,result,h('p',{class:'note'},tr('下限仅供参考，请以投稿要求为准。灰度预览不改变导出颜色。')));
  const container=h('div',{class:'pf-wrap',hidden:true},root,toggle);
  let current;
  const redraw=()=>{
    const active=current&&root.open;
    img.classList.toggle('pf-gray',!!current&&gray.checked);
    const scaled=!!(active&&actual.checked);
    img.parentElement?.classList.toggle('pf-scale',scaled);
    img.style.width=scaled?current.g.wPt*96/72+'px':'';
    img.style.height=scaled?current.g.hPt*96/72+'px':'';
    if(!current)return;
    const {format,only,sc,g,marks:m}=current;
    const emf=format==='emf';
    const pt=v=>!Number.isFinite(v)?null:emf?emfMetricPt(v,g.outputScale):v*g.outputScale;
    const main=pt(m.mainType),fine=pt(emf?m.smallestEmfType:m.smallestType),line=pt(m.thinnestStroke);
    const minType=parse(type),minStroke=parse(stroke);
    const warnings=[],measures=[];
    const measure=(label,value,min,code,ref)=>{
      if(value==null)return;
      const msg=label+' '+point(value);
      if(min&&value<min-1e-8)warnings.push([code,tr('{0}，低于 {1}',msg,point(min)),ref?[ref]:null]);
      else measures.push(msg);
    };
    measure(tr('最小正文字号'),main,minType,'type',m.refs.main);
    if(fine!=null&&(main==null||fine<main-1e-8))measure(tr('最小字号（含上下标）'),fine,null);
    measure(tr('最细线宽'),line,minStroke,'stroke',m.refs.line);
    if(!minType||!minStroke)warnings.push(['invalid',tr('请输入大于 0 且不超过 100 的数值。')]);
    const doc=state.doc;
    if(figureWidthClass(doc.style,g.wCm)==='wide')
      warnings.push(['width',tr('图宽超过当前样式的上限 {0} cm。',maxWidthCm(doc.style))]);
    if(['png','tiff'].includes(format)&&line!=null&&line*g.scale<1)
      warnings.push(['pixel',tr('最细线条不足 1 像素，建议提高分辨率。')]);
    if(active){
      try{
        m.findings??=inspectScope(doc,only,sc);
        warnings.push(...m.findings);
      }catch{warnings.push(['partial',tr('检查未完成')]);}
      if(m.otherFaces.size)
        warnings.push(['fonts',tr('部分字符可能需要替代字体，如 {0}。',Array.from(m.otherFaces).join(listSep()))]);
    }
    heading.textContent=warnings.length?tr('插图检查（待核对）'):tr('插图检查');
    if(!active)return;
    result.replaceChildren();
    for(const [code,label,refs] of warnings){
      const locate=()=>{
        const app=ui.app;
        if(!app.documentCurrent(state)||state.selection!==app.outputState().selection){
          ui.toast(tr('图稿已更改，请重新打开导出窗口。'),'err',null,6000,{modal:ui.modal});return;
        }
        ui.closeModal();revealRefs(ui,refs);
      };
      const line=h('div',{class:'pf-warning','data-kind':code},h('span',{},label));
      if(refs?.length)line.append(h('button',{type:'button',class:'btn small',onclick:locate,title:tr('定位到画布')},tr('定位')));
      result.append(line);
    }
    if(m.fonts.size)measures.push(tr('字体')+' '+[...m.fonts].join(listSep()));
    if(measures.length)result.append(h('div',{class:'xmeasures'},measures.map(t=>h('span',{},t))));
  };
  root.addEventListener('toggle',redraw);
  for(const e of [type,stroke])e.addEventListener('input',()=>{style.value='custom';redraw();});
  for(const e of [gray,actual])e.addEventListener('input',redraw);
  return {container,update(ctx,reserve=false){
    current=ctx;
    // A selection can contain only a generated name. Keep its empty preview
    // the same height so a user can switch back without chasing the control.
    container.hidden=!ctx&&!reserve;
    container.style.visibility=ctx?'':'hidden';
    container.inert=!ctx;
    if(!ctx&&!reserve)result.replaceChildren();
    redraw();
  }};
}
