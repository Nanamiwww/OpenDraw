import { tr } from './locale-core.js';
import {decimals,wavelengthScale} from './display-precision.js';
import {uvExtensions} from './uv-file.js';
import {readOpticalBatch,validateOpticalBatch,offerChannels} from './uv-import.js';
import { bandSummary, curveName, opticalPair, curveTable } from './research-values.js';
import { curvePlot, cleanPlot } from './measured-plot.js';
import { tabular } from './analysis.js';
import { pictureArchive } from './picture-archive.js';
import {analysisXY,analysisUnit,signalDivisor} from './optical-units.js';
import { codePattern } from './notebook-data.js';

export {curveTable};
function peakRows(entries){
  const rows=[[tr('编号'),tr('类型'),tr('批次'),tr('测试条件'),tr('文件名'),'λmax (nm)','Imax','FWHM (nm, baseline = 0)','Source SHA-256','Format','Channel','Source unit','Scale','Imax unit']];
  for(const {owner,s,stats} of entries){
    rows.push([owner.code,s.kind,s.batch,s.medium,s.name,stats.peak??'',stats.max,stats.width??'',s.digest,s.format||'',s.channel||'',s.signalUnit||'',1/signalDivisor(s),analysisUnit(s)]);
  }
  return rows;
}
// Keep the provenance of the instrument file in the index. The separate
// numeric files contain only the two axes and the original samples. Never
// reuse a source path or manufacture an instrument-file hash for the TSV.
export function curveArchive(entries){
  if(!entries.length||entries.length>256)throw Error(tr('一次最多导出 256 条光谱。'));
  const rows=peakRows(entries);
  rows[0].unshift('TSV');
  const files=entries.map(({owner,s},i)=>{
    if(!codePattern.test(owner.code))throw Error(tr('化合物编号无效或重复。'));
    const name=String(i+1).padStart(entries.length>99?3:2,'0')+'-'+owner.code+'-'+s.kind+'.tsv';
    rows[i+1].unshift(name);
    return {name,data:'\uFEFF'+curveTable(s)};
  });
  files.push({name:'OpenDraw-peaks.tsv',data:'\uFEFF'+tabular(rows)});
  return pictureArchive(files);
}

export function showMeasured({h,doc,rec,rows,eligible,reviewing,attachSpectra,map,pane,button,tools,touch,render,save,message,active,addOptical,analyze,settings}){
  const chart=h('div',{class:'nb-chart'}),list=h('div',{class:'nb-spectra'});
  const kind=h('select',{'aria-label':tr('类型')},
    h('option',{value:'abs'},tr('吸收')),h('option',{value:'em'},tr('发射')),h('option',{value:'other'},tr('其他')));
  const picker=h('input',{type:'file',accept:uvExtensions,hidden:true,multiple:true});
  const normalized=h('input',{type:'checkbox',onchange:plot});
  const batch=h('input',{type:'text',maxlength:180,placeholder:tr('批次'),'aria-label':tr('批次')});
  const medium=h('input',{type:'text',maxlength:180,placeholder:tr('测试条件'),'aria-label':tr('测试条件')});
  const entries=[];
  kind.value=settings.kind||'abs';batch.value=settings.batch||'';medium.value=settings.medium||'';
  normalized.checked=!!settings.normalized;
  const remember=()=>Object.assign(settings,{kind:kind.value,batch:batch.value,medium:medium.value,normalized:normalized.checked});
  kind.onchange=batch.oninput=medium.oninput=remember;
  let svg,initial=0;
  let seq=0;
  picker.onchange=async()=>{
    const files=Array.from(picker.files);
    picker.value='';
    if(!files.length)return;
    const serial=++seq,live=()=>active()&&serial===seq&&picker.isConnected;
    try{
      const pending=await readOpticalBatch(files,{kind:kind.value,batch:batch.value,medium:medium.value},live);
      if(!live()||!pending)return;
      remember();
      const currentRow=rows.find(r=>map.get(r)===rec);
      const commit=list=>{
        if(!active()||serial!==seq)return;
        validateOpticalBatch(new Map(rows.map(r=>[r,map.get(r)?.spectra||[]])),list);
        attachSpectra(list);render();
      };
      if(pending.length===1&&!pending[0].review)commit([{row:currentRow,spectrum:pending[0].spectrum}]);
      else{
        message('');
        offerChannels({h,pane,doc,pending,rows:rows.filter(eligible),
          map,currentRow,button,tools,render,commit,active});
        reviewing(true);
      }
    }catch(e){if(active()&&serial===seq)message(e.message,true);}
  };
  for(const r of rows){
    const owner=map.get(r);
    if(!owner||r.stale&&owner!==rec)continue;
    for(const s of owner.spectra){
      const box=h('input',{type:'checkbox',onchange:plot});
      box.checked=owner===rec&&initial++<8;
      const stats=bandSummary(analysisXY(s));
      const precision=wavelengthScale(s.xy,stats.peak);
      const peak=stats.peak==null?'—':precision.peak+' nm';
      const width=stats.width==null?'':'    FWHM '+decimals(stats.width,precision.derived)+' nm';
      const title=[owner.code,({abs:tr('吸收'),em:tr('发射'),other:tr('其他')})[s.kind],s.batch,s.medium,curveName(s),s.signalUnit==='mAU'&&s.kind==='abs'?'mAU → AU':s.signalUnit].filter(Boolean).join('   ');
      const label=h('label',{title:[title,s.format,s.digest?'SHA-256 '+s.digest:''].filter(Boolean).join('\n')},box,h('span',{},title),h('span',{class:'nb-peak'},peak+width));
      const action=owner===rec?button(tr('删除'),()=>{
        const i=rec.spectra.indexOf(s);if(i>=0){rec.spectra.splice(i,1);touch();render();}
      },'linkbtn'):null;
      list.append(h('div',{},label,action));
      entries.push({s,box,title,stats,owner});
    }
  }
  const selected=()=>entries.filter(e=>e.box.checked);
  const peakTable=button(tr('导出峰表'),()=>{
    const picked=selected();
    if(picked.length&&picked.length<=8)return save(tabular(peakRows(picked)),'tsv','OpenDraw-peaks');
  });
  const zipped=button(tr('导出 ZIP'),()=>save(curveArchive(selected()),'zip','OpenDraw-spectra'));
  zipped.title=tr('每条光谱单独保存为两列 TSV。峰表附原文件名和测试条件。');
  const pair=button(tr('用峰位新增测试条件'),()=>{
    const data=opticalPair(selected(),rec);
    if(data)addOptical(data);
  });
  pair.title=tr('勾选本结构同批次、同条件的吸收和发射光谱各一条，均须有唯一的内部峰顶。');
  const inspect=button(tr('发射与色坐标'),()=>{
    const entries=selected();
    if(entries.length===1&&entries[0].owner===rec&&entries[0].s.kind==='em')analyze(entries[0].s);
  });
  const saveSvg=button(tr('导出')+' SVG',()=>svg?save(cleanPlot(svg),'svg','OpenDraw-spectra'):null);
  function plot(){
    svg=null;chart.replaceChildren();
    const current=selected();remember();
    peakTable.disabled=!current.length||current.length>8;
    zipped.disabled=!current.length||current.length>256;
    inspect.hidden=!(current.length===1&&current[0].owner===rec&&current[0].s.kind==='em');
    pair.disabled=!opticalPair(current,rec);saveSvg.disabled=true;
    saveRaw.disabled=peakTable.disabled;message('');
    if(!current.length)return;
    if(current.length>8){
      message(current.length>256?tr('一次最多导出 256 条光谱。'):
        tr('一次最多比较 8 条光谱。')+' '+tr('导出 ZIP')+' · '+zipped.title,true);
      return;
    }
    try{
      svg=curvePlot(current.map(e=>({...e.s,name:e.title})),normalized.checked,true);
      chart.append(svg);saveSvg.disabled=false;
    }catch(e){message(e.message,true);}
  }
  const toolbar=tools(kind,batch,medium,button(tr('导入光谱')+'…',()=>picker.click()),picker);
  toolbar.classList.add('nb-import');
  pane.append(toolbar,h('p',{class:'hint'},tr('波长（nm）与强度，支持多列文本、仪器导出表和 JCAMP-DX。')),list);
  const saveRaw=button(tr('导出原始数据'),()=>{
      const list=selected();if(!list.length)return;
      if(list.length>8)throw Error(tr('一次最多比较 8 条光谱。'));
      const lines=[];
      for(const {s,title} of list){
        lines.push(tabular([['# OpenDraw',title,s.digest]]),curveTable(s));
      }
      return save(lines.join(''),'tsv','OpenDraw-spectra');
    });
  if(entries.length){
    pane.append(tools(h('label',{},normalized,tr('归一化')),saveRaw,zipped,peakTable,saveSvg,pair,inspect),
      h('details',{},h('summary',{},tr('峰位与半峰宽')),
        h('p',{class:'hint'},tr('峰位取实测最大值。半峰宽按零基线线性插值，仅在半高线有两个明确交点时显示。')),
        h('p',{class:'hint'},pair.title),h('p',{class:'hint'},zipped.title)),chart);
  }
  plot();
}
