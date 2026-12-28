import {numberValue} from './numeric-field.js';
import {formatPicker} from './format-picker.js';
import {canvasStructures} from './structure-order.js';
import { tr } from './i18n.js';
import { regionKinds, readRegions } from './publication-data.js';
import { pictureArchive } from './picture-archive.js';
import { recordStates } from './compound-records.js';
import { sceneFor,makeSvg,makePdf,pdfFontNotice,makePng,makeTiff,makeEmf,exportGeometry,exportScope,emptyScope } from './exporter.js';
import { inspectMarks, inspectScope } from './preflight.js';
import { tabular } from './analysis.js';
import { revealRefs } from './live-inspector.js';

const region=(name,only)=>({name,width:null,dpi:600,format:'svg',white:false,
  ...Object.fromEntries(regionKinds.map(k=>[k,[...(only[k]||[])]]))});
const extension=r=>r.format==='tiff'?'tif':r.format;
const options=(doc,r)=>({targetWidthCm:r.width??undefined,dpi:r.dpi,background:r.white?'#ffffff':null,mono:!doc.settings.atomColors});
const ids=scope=>regionKinds.flatMap(k=>[...scope[k]].map(i=>({atoms:'a',texts:'t',arrows:'r',graphics:'g'})[k]+i));

// Resolve only whole components with their own visible, linked captions.
// Unrelated canvas notes and private record fields never enter a figure.
export function structureRegions(doc,filter=null){
  const groups=canvasStructures(doc,filter);
  if(!groups.length||groups.length>256)throw Error(tr('每次可为 1–256 个结构出图。'));
  const captions=[...doc.texts.values()].filter(t=>t.panelFor||t.gen?.atoms?.length);
  return groups.map(g=>{
    const atoms=new Set(g.atoms),texts=captions.filter(t=>atoms.has(t.panelFor)||
      t.gen?.atoms.every(i=>atoms.has(i))).map(t=>t.id);
    return region('Figure-'+String(g.ordinal).padStart(3,'0'),{atoms,texts});
  });
}
export function resolveRegion(doc,r){
  const only={partial:true};
  for(const k of regionKinds){
    if(r[k].some(id=>!doc[k].has(id)))throw Error(tr('区域中的对象已删除，请重新指定范围。'));
    only[k]=new Set(r[k]);
  }
  // Object references, not a frozen rectangle. New side chains follow an
  // existing molecule. Nearby and overlapping unrelated objects stay out.
  const whole=new Set();
  for(const i of only.atoms)if(!whole.has(i))for(const j of doc.fragmentOf(i))whole.add(j);
  only.atoms=whole;
  only.bonds=new Set(doc.bondsWithin(whole).map(b=>b.id));
  only.texts=doc.outputTextIds(whole,only.texts,only.arrows);
  only.graphics=doc.graphicsWith(whole,only.graphics);
  if(r.texts.some(id=>!only.texts.has(id))||r.graphics.some(id=>!only.graphics.has(id))||emptyScope(only))
    throw Error(tr('区域中的对象已删除，请重新指定范围。'));
  return only;
}
export function regionReport(doc,r,states=null){
  const only=resolveRegion(doc,r),opts=options(doc,r);
  const scene=sceneFor(doc,only,opts),g=exportGeometry(scene.bbox,opts);
  if(!g)throw Error(tr('画布是空的，没有可导出的内容'));
  const m=inspectMarks(scene),warnings=inspectScope(doc,only,scene);
  // A record cannot identify a changed molecule in a published filename
  // or caption until the author has confirmed the association.
  if(doc.notebook.length)for(const row of states||recordStates(doc)){
    if(!row.stale||!row.record)continue;
    const {caption,code,ids}=row.record;
    if((only.texts.has(caption)&&doc.texts.get(caption)?.text===code)||
       (r.name===code&&ids.some(id=>only.atoms.has(id))))
      warnings.push(['record',tr('请核对 {0} 的档案关联。',code),['t'+caption]]);
  }
  if(['png','tiff'].includes(r.format)&&g.capped)warnings.push(['dpi',tr('位图尺寸超出上限，请降低分辨率或缩小宽度。')]);
  const small=m.mainType*g.outputScale,thin=m.thinnestStroke*g.outputScale;
  if(small<6)warnings.push(['type',tr('最小正文字号')+' '+small.toFixed(2)+' pt']);
  if(thin<.25)warnings.push(['stroke',tr('最细线宽')+' '+thin.toFixed(2)+' pt']);
  return {only,opts,g,warnings};
}

export async function exportRegions(doc,regions,progress=()=>{},current=()=>true){
  const files=[],manifest=[['File','Width (cm)','Height (cm)','DPI','Review']];
  let total=0;
  const states=doc.notebook.length?recordStates(doc):[];
  for(const [i,r] of readRegions(regions).entries()){
    if(!current())throw Error(tr('文档已变化，请重新打开'));
    progress(i+1,regions.length);
    const {only,opts,g,warnings}=regionReport(doc,r,states);
    if(warnings.some(([code])=>['cut','name','dpi','yield','record'].includes(code)))throw Error(r.name+' · '+warnings.map(w=>w[1]).join(' / '));
    const name=r.name+'.'+extension(r);
    let data;
    switch(r.format){
      case 'svg':data=makeSvg(doc,only,opts);break;
      case 'emf':data=makeEmf(doc,only,opts);break;
      case 'png':data=(await makePng(doc,only,opts)).png;break;
      case 'tiff':data=(await makeTiff(doc,only,opts)).tiff;break;
      case 'pdf':{
        const out=await makePdf(doc,only,{...opts,title:r.name});
        data=out.pdf;
        if(out.missing)warnings.push(['font',pdfFontNotice(out)]);
        break;
      }
    }
    if(!data)throw Error(r.name);
    total+=typeof data==='string'?new TextEncoder().encode(data).length:data.length;
    if(total>96*1024*1024)throw Error(tr('图片总量过大，请分批导出。'));
    files.push({name,data});
    manifest.push([name,g.wCm.toFixed(3),g.hCm.toFixed(3),['png','tiff'].includes(r.format)?g.dpi:'',warnings.map(w=>w[1]).join(' / ')]);
    if(i%3===0)await new Promise(r=>setTimeout(r,0));
  }
  if(!files.length)throw Error(tr('请先添加出图区域。'));
  files.push({name:'OpenDraw.tsv',data:'\uFEFF'+tabular(manifest)});
  return pictureArchive(files);
}

export function publicationWindow(ui,h){
  const {app,ed}=ui,doc=app.doc;
  if(ed.drag||app.history.pending||ui.modal)return;
  const state=app.documentState(),regions=readRegions(doc.regions);
  const selected=exportScope(app,true),has=ed.hasSelection()&&!emptyScope(selected);
  const button=(title,action)=>h('button',{class:'btn small',type:'button',onclick:()=>{try{action();}catch(e){warn(e);}}},title);
  const option=(value,label)=>h('option',{value},label);
  const status=h('p',{class:'hint',role:'status'}),list=h('div',{class:'region-list wf-list'}),detail=h('div',{class:'region-detail'});
  const add=button(tr('添加当前选区'),addSelection),compounds=button(tr('按化合物编号添加'),addNumbered);
  const batch=button(tr('按结构逐一添加'),addStructures);
  add.disabled=!has;batch.disabled=!doc.atoms.size||has&&!selected.atoms.size;
  const excluded=new Set();
  const body=h('div',{class:'region-editor'},h('div',{class:'wf-tools'},add,batch,compounds),
    h('div',{class:'wf-split'},list,detail),status);
  let index=0,dirty=false,locked=false;
  const valid=()=>ui.modal===owner&&app.documentCurrent(state);
  const verify=()=>{if(!valid())throw Error(tr('文档已变化，请重新打开'));};
  const done=ui.openModal(tr('出图区域与批量导出'),body,[{label:tr('取消'),cancel:true},{label:tr('导出 ZIP'),run:async()=>{
    verify();body.inert=true;locked=true;
    try{
      const picked=regions.filter(r=>!excluded.has(r));
      const archive=await exportRegions(doc,picked,(i,n)=>{status.textContent=tr('正在导出')+' '+i+' / '+n;},valid);
      verify();
      const file=await app.queueFileSave({title:tr('导出 ZIP'),defaultName:'OpenDraw-Figures.zip',data:archive,
        filters:[{DisplayName:'ZIP',Pattern:'*.zip'}],protectOwner:true});
      if(file&&valid())status.textContent=tr('已导出')+' '+picked.length;
    }finally{locked=false;body.inert=false;}
    return false;
  }},{label:tr('应用'),primary:true,run:()=>{
    verify();
    if(!dirty)return;
    const checked=readRegions(regions);
    app.history.run(()=>{doc.regions=checked;doc.touch();});ui.refresh();
  }}],{wide:true,draftChanged:()=>dirty});
  const owner=ui.modal;
  let dismissFormats=()=>{};
  done.then(()=>dismissFormats());
  function warn(e){status.textContent=e.message;status.classList.add('warntext');}
  function addStructures(){
    verify();
    const names=new Set(regions.map(r=>r.name.toLowerCase()));
    const additions=[];
    const order=ids=>[...ids].sort((a,b)=>a-b).join(',');
    for(const r of structureRegions(doc,has?selected.atoms:null)){
      if(regions.some(s=>s.name.startsWith('Figure-')&&order(r.atoms)===order(s.atoms)))continue;
      let n=1,base=r.name;
      while(names.has(r.name.toLowerCase()))r.name=base+'-'+(++n);
      names.add(r.name.toLowerCase());additions.push(r);
    }
    if(!additions.length)return;
    readRegions([...regions,...additions]);
    dirty=true;index=regions.length;regions.push(...additions);render();
  }
  function addSelection(){
    if(!has)return;
    let no=1;while(regions.some(r=>r.name.toLowerCase()==='figure '+no))no++;
    const item=region('Figure '+no,selected);
    readRegions([...regions,item]);
    regions.push(item);index=regions.length-1;dirty=true;render();
  }
  function addNumbered(){
    const rows=recordStates(doc).filter(r=>r.record&&!r.stale);
    if(!rows.length)throw Error(tr('请先为结构编号。'));
    const additions=[];
    for(const r of rows){
      const {code,caption}=r.record;
      if(regions.some(v=>v.name.toLowerCase()===code.toLowerCase()))continue;
      additions.push(region(code,{atoms:r.atoms,texts:doc.texts.get(caption)?.text===code?[caption]:[]}));
    }
    if(!additions.length)return;
    readRegions([...regions,...additions]);
    dirty=true;index=regions.length;regions.push(...additions);render();
  }
  const toggle=()=>{owner.dlg.querySelectorAll('.dfoot .btn')[1].disabled=!regions.some(s=>!excluded.has(s));};
  function menu(){
    list.replaceChildren(...regions.map((s,i)=>{
      const activate=n=>{index=n;render();list.children[n]?.querySelector('button').focus();};
      const b=button((s.name||'—')+'.'+extension(s),()=>activate(i));
      b.className='region-pick';b.setAttribute('aria-pressed',String(i===index));
      b.tabIndex=i===index?0:-1;
      b.onkeydown=e=>{
        const n=regions.length;
        const next={ArrowDown:Math.min(n-1,i+1),ArrowUp:Math.max(i-1,0),Home:0,End:n-1}[e.key];
        if(Number.isInteger(next)){e.preventDefault();e.stopPropagation();activate(next);}
      };
      const check=h('input',{type:'checkbox',checked:!excluded.has(s),'aria-label':tr('导出')+' '+s.name,
        onchange:()=>{if(check.checked)excluded.delete(s);else excluded.add(s);toggle();}});
      return h('div',{class:'region-choice'},check,b);
    }));
    toggle();
  }
  function render(){
    if(locked)return;
    dismissFormats();
    menu();list.hidden=!regions.length;detail.replaceChildren();status.textContent='';status.classList.remove('warntext');
    const r=regions[index];
    if(!r){detail.append(h('p',{class:'hint'},tr('在画布上选择一组对象，再添加为出图区域。')));return;}
    const name=h('input',{type:'text',maxlength:90,value:r.name,'aria-label':tr('文件名')});
    const format=h('select',{'aria-label':tr('格式')},['svg','pdf','png','emf','tiff'].map(k=>option(k,k.toUpperCase())));
    const width=h('input',{type:'number',min:.1,max:200,step:'any',value:r.width??'',placeholder:tr('原尺寸'),'aria-label':tr('宽度')});
    const sizes=h('select',{'aria-label':tr('导出宽度')},option('own',tr('自定义宽度')),option('natural',tr('原尺寸')),
      ...(doc.style.columns?[option('0',tr('单栏宽')),option('1',tr('双栏宽'))]:[]));
    const preset=()=>{
      const idx=doc.style.columns?.indexOf(r.width)??-1;
      sizes.value=r.width==null?'natural':idx>=0?String(idx):'own';
      width.value=r.width==null?'':String(+r.width.toFixed(3));
    };
    preset();
    const dpi=h('select',{'aria-label':'DPI'},[300,600,1200].map(v=>option(v,v+' dpi')));
    const white=h('input',{type:'checkbox',checked:r.white});
    const preview=h('img',{alt:tr('导出范围预览')}),readout=h('div',{class:'hint'});
    dismissFormats=formatPicker(format);
    format.value=r.format;dpi.value=String(r.dpi);
    const update=()=>{
      try{
        readRegions(regions);
        const {only,opts,g,warnings}=regionReport(doc,r);
        preview.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(makeSvg(doc,only,opts));
        readout.textContent=[g.wCm.toFixed(2)+' × '+g.hCm.toFixed(2)+' cm',...warnings.map(w=>w[1])].join('　');
        status.textContent='';status.classList.remove('warntext');
      }catch(e){preview.removeAttribute('src');readout.textContent='';warn(e);}
      dpi.disabled=!['png','tiff'].includes(r.format);
      white.disabled=!['png','svg','pdf'].includes(r.format);
    };
    const change=e=>{
      r.name=name.value;r.format=format.value;r.dpi=Number(dpi.value);r.white=white.checked;
      if(e.target===width){
        r.width=width.value===''&&!width.validity.badInput?null:numberValue(width);
        sizes.value=r.width==null?'natural':'own';
      }
      dirty=true;menu();update();
    };
    for(const item of [name,format,width,dpi,white])item.oninput=change;
    sizes.onchange=()=>{
      if(sizes.value==='own'){width.focus();width.select();return;}
      r.width=sizes.value==='natural'?null:doc.style.columns[+sizes.value];preset();dirty=true;update();
    };
    const replace=button(tr('重新指定范围'),()=>{
      for(const k of regionKinds)r[k]=[...(selected[k]||[])];dirty=true;update();
    });
    replace.disabled=!has;
    const locate=button(tr('定位'),()=>{
      verify();
      const refs=ids(resolveRegion(doc,r));if(dirty)throw Error(tr('请先应用修改，再定位区域。'));
      ui.closeModal();owner.resolve();revealRefs(ui,refs);
    });
    const all=button(tr('统一导出设置'),()=>{
      readRegions(regions);
      for(const s of regions)if(!excluded.has(s))Object.assign(s,{width:r.width,dpi:r.dpi,format:r.format,white:r.white});
      dirty=true;menu();
    });
    const remove=button(tr('删除'),()=>{regions.splice(index,1);index=Math.max(0,index-1);dirty=true;render();});
    detail.append(h('div',{class:'wf-tools'},name,format),
      h('div',{class:'wf-tools'},sizes,h('label',{},tr('宽度'),width,'cm'),dpi,h('label',{},white,tr('白色背景'))),
      h('div',{class:'xprev'},preview),readout,h('div',{class:'wf-tools'},replace,all,locate,remove));
    update();
  }
  render();return done;
}
