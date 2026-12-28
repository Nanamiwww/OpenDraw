import {numberValue} from './numeric-field.js';
import { tr, listSep } from './i18n.js';
import { ratioComposition } from './composition-scope.js';
import { composition, formulaHtml, siFormulaText } from './chem.js';
import { structureOrder } from './structure-order.js';
import { displayFormula } from './stoichiometry.js';
import { backend } from './backend.js';

export function showRatio(ui,h,frags){
  const doc=ui.doc, state=ui.app.documentState();
  if(frags.length<2||frags.length>24)return;
  const rows=structureOrder(doc,frags.map(f=>({frags:[f]})));
  const table=h('div',{class:'unit-comps'});
  const body=h('div',{class:'unit-dialog'},h('p',{class:'note'},tr('按完整结构的份数试算。结果只用于本次核对。')),table);
  const result=h('div',{class:'unit-result',role:'status'});
  let report='';
  const inputs=rows.map((r,i)=>{
    const input=h('input',{type:'number',integerOnly:true,min:1,max:99,step:1,value:1,'aria-label':tr('份数')+' '+(i+1)});
    input.oninput=update;
    const c=composition(doc,r.atoms);
    table.append(h('label',{},h('span',{class:'muted'},String(i+1)),h('span',{html:formulaHtml(c)}),input));
    return input;
  });
  function update(){
    report='';
    const s=ratioComposition(doc,rows.map(r=>r.atoms),inputs.map(e=>numberValue(e)));
    if(!s){result.replaceChildren(tr('请核对结构和份数（1–99）。'));return;}
    const {total:c,masses:m,ea}=s;
    const eaLine=ea.map(e=>e.el+' '+e.pct.toFixed(2)+'%').join(listSep());
    const values=[[tr('分子式'),siFormulaText(c.counts,c.isoMass)],[tr('净电荷'),String(c.charge)],
      [tr('相对分子质量'),m.mw.toFixed(2)],[tr('精确质量'),m.exact.toFixed(6)+' Da'],[tr('元素分析（计算）'),eaLine]];
    report=values.map(row=>row.join('\t')).join('\n');
    result.replaceChildren(h('dl',{class:'kv'},values.flatMap(([k,v],i)=>[h('dt',{},k),h('dd',i===3?{title:v}:{},i===0?displayFormula(v):i===3?m.exact.toFixed(4)+' Da':v)])));
  }
  body.append(result);update();
  return ui.openModal(tr('按比例计算'),body,[{label:tr('关闭')},{label:tr('复制表格'),primary:true,run:async()=>{
    if(!report||!ui.app.documentCurrent(state))throw Error(tr('无法确定组成，请核对结构。'));
    await backend.copyText(report,{systemOnly:true});
    return false;
  }}]);
}
