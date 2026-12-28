import {tr} from './locale-core.js';
import {stepParticipants} from './reaction-steps.js';
export {stepParticipants};
import {pictureArchive} from './picture-archive.js';
import {writeRxn} from './rxn-output.js';
import {tabular} from './analysis.js';
import {makeSvg,makePdf,pdfFontNotice} from './exporter.js';
import {stepFigure} from './step-figure.js';
export {stepFigure};

export async function routeFiles(doc,review,{format='svg',withRxn=true,width,current=()=>true,progress=()=>{}}={}){
  if(review.partial||!review.steps.length||review.steps.length>96)throw Error(tr('请核对计量表'));
  if(!['svg','pdf'].includes(format))throw Error(tr('请核对出图区域、文件名和尺寸。'));
  const files=[],manifest=[['Step','Figure','RXN','Equation','Source','Review','Reactants','Agents','Products','Mapped atoms']];
  let bytes=0;
  for(const [i,s] of review.steps.entries()){
    if(!current())throw Error(tr('文档已变化，请重新打开'));
    const title='Step-'+String(i+1).padStart(2,'0');
    progress(i+1,review.steps.length);
    try{
      const {rows,numbers}=stepParticipants(doc,s);
      const d=stepFigure(doc,s,rows),opts={mono:!d.settings.atomColors,title,targetWidthCm:width};
      const picture=title+'.'+format,rxn=withRxn?title+'.rxn':'';
      let data,font='';
      if(format==='pdf'){
        const out=await makePdf(d,null,opts);
        if(out.missing)font=pdfFontNotice(out);
        data=out.pdf;
      }else data=makeSvg(d,null,opts);
      if(!data?.length)throw Error(tr('请核对出图区域、文件名和尺寸。'));
      bytes+=typeof data==='string'?new TextEncoder().encode(data).length:data.length;
      files.push({name:picture,data});
      if(withRxn){
        const result=writeRxn(doc,rows,numbers);
        files.push({name:rxn,data:result.data});bytes+=new TextEncoder().encode(result.data).length;
      }
      if(bytes>95*1024*1024)throw Error(tr('图片总量过大，请分批导出。'));
      manifest.push([i+1,picture,rxn,s.equation,s.mode,[s.reason,s.imbalance,s.note,font].filter(Boolean).join(' / '),
        ...['in','agent','out'].map(k=>rows.filter(r=>r.role===k).length),numbers.size]);
      if(i%3===0)await new Promise(resolve=>setTimeout(resolve,0));
    }catch(e){throw Error(title+'  '+e.message);}
  }
  if(!current())throw Error(tr('文档已变化，请重新打开'));
  files.push({name:'OpenDraw.tsv',data:'\ufeff'+tabular(manifest)});
  return pictureArchive(files);
}
