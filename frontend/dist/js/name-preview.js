// Private, local preview for the structure reader. This module has no
// reference to the document, a remote service or the user's file history.
import {arrangeEta5} from './eta5-display.js';
import {arrangeHydrate} from './hydrate-display.js';
import {COORD_GEOMETRY_FIELD,coordOptions} from './pt-geometry.js';
import {stereoPair} from './stereo-axes.js';
import { Doc } from './model.js';
import { addMolToDoc, smilesToMol } from './io.js';
import { buildScene } from './render.js';
import { svgDocument } from './svgout.js';
import { summarize, displayFormula, mergeCompositions, formulaHtml } from './chem.js';
import { SOLVATE_FIELD } from './solvate.js';
import { tr, language } from './i18n.js';

// Show the declared water separately without changing the composition
// used for mass, elemental analysis or data exchange. Do not infer a
// hydrate from an arbitrary mixture containing water.
const ionFormula = new Map([
  ['H4N+1','NH4'],['HO-1','OH'],['NO3-1','NO3'],['NO2-1','NO2'],
  ['CO3-2','CO3'],['CHO3-1','HCO3'],['O4S-2','SO4'],['HO4S-1','HSO4'],
  ['O3S-2','SO3'],['O4P-3','PO4'],['HO4P-2','HPO4'],['H2O4P-1','H2PO4'],
  ['O3S2-2','S2O3'],['O5S2-2','S2O5'],['O7S2-2','S2O7'],['O7P2-4','P2O7'],['O10P3-5','P3O10'],
  ['ClO4-1','ClO4'],['ClO3-1','ClO3'],['MnO4-1','MnO4'],['CrO4-2','CrO4'],['Cr2O7-2','Cr2O7'],
  ['B4H4O9-2','[B4O5(OH)4]'],['BF4-1','BF4'],['F6P-1','PF6']
]);
function ionPart(ions){
  const c=ions[0];
  if(!c||ions.some(s=>s.charge!==c.charge||displayFormula(s,false)!==displayFormula(c,false)))return;
  if(Object.keys(c.counts).length===1&&Object.values(c.counts)[0]===1)
    return formulaHtml({...mergeCompositions(ions),charge:0});
  const label=ionFormula.get(displayFormula(c,false)+(c.charge>0?'+':'')+c.charge);
  if(!label)return;
  const f=label.replace(/\d+/g,'<sub>$&</sub>');
  return ions.length===1?f:'('+f+')<sub>'+ions.length+'</sub>';
}
function ratioLabel(count, hosts) {
  if (count===hosts) return '';
  if (count*2===hosts) return '½';
  if (count*2===hosts*3) return '1½';
  if (count%hosts===0) return String(count/hosts);
  let a=count,b=hosts;
  while (b) [a,b]=[b,a%b];
  return '('+count/a+'/'+hosts/a+')';
}
export function previewFormulaHtml({comps,total},field,parts){
  if(field?.[0]!==SOLVATE_FIELD||total.unknown.length||total.charge)return formulaHtml(total);
  let host,units,tail;
  if(parts){
    host=parts.host.map(entry=>entry.comp);
    units=parts.hosts;
    tail=parts.blocks.map(({count,entries})=>'·'+ratioLabel(count,units)+formulaHtml(entries[0].comp)).join('');
  }else{
    // Water is the only solvent identified by composition alone.
    const match=/^water ([1-9]\d?)(\/2)?$/.exec(field[1]);
    if(!match)return formulaHtml(total);
    host=comps.filter(c=>displayFormula(c)!=='H2O');
    const waters=comps.length-host.length;
    if(!host.length||waters!==Number(match[1])||match[2]&&waters!==1&&waters!==3)return formulaHtml(total);
    units=match[2]?2:1;
    tail='·'+ratioLabel(waters,units)+'H<sub>2</sub>O';
  }
  // Display one formula unit. The editable structure still contains all
  // copies required for an integral number of solvent molecules.
  if(units>1){
    const species=new Map();
    for(const c of host){
      const key=displayFormula(c);
      if(!species.has(key))species.set(key,[]);
      species.get(key).push(c);
    }
    if([...species.values()].some(p=>p.length%units))return formulaHtml(total);
    host=[...species.values()].flatMap(p=>p.slice(0,p.length/units));
  }
  let formula=formulaHtml(mergeCompositions(host));
  if(host.every(c=>c.charge)){
    const plus=ionPart(host.filter(c=>c.charge>0)),minus=ionPart(host.filter(c=>c.charge<0));
    if(plus&&minus)formula=plus+minus;
  }
  return formula+tail;
}

export function namePreview(h, input, reader, err) {
  const area = h('div', {class:'lookup-preview',role:'status','aria-live':'polite'});
  // Fit large structures without magnifying a single atom or bond
  // to the full height of the preview. Leave the formula on its row.
  const previewImage = sc => {
    const src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgDocument(sc.items,sc.bbox,{margin:4}));
    const image=h('img',{src,alt:tr('结构预览')});
    image.style.maxWidth=(sc.bbox.x2-sc.bbox.x1+8)*2.8+'px';
    return image;
  };
  const sample = language().startsWith('zh')
    ? ['2-(乙酰氧基)苯甲酸', '2,7-二溴-9,9-二辛基芴', '(S)-2-羟基丙酸']
    : ['2-acetoxybenzoic acid','2,7-dibromo-9,9-dioctylfluorene','(S)-2-hydroxypropanoic acid'];
  let timer, generation = 0, cached;
  const read = name => {
    if (cached?.name !== name) cached = {name, request:reader.read(name)};
    return cached.request;
  };
  function stop() {
    generation++;
    clearTimeout(timer);
  }
  function update() {
    stop();
    err.textContent = '';
    const name = input.value.trim(), seq = generation;
    const message = text => area.replaceChildren(h('span',{class:'lookup-message'},text));
    if (!name) {
      const examples = sample.map(text => h('button',{class:'lookup-example',type:'button',onclick:()=>{
        input.value = text;
        input.focus();
        update();
      }},text));
      area.replaceChildren(h('div',{class:'lookup-samples'},h('span',{},tr('示例')), ...examples));
      return;
    }
    if (/^\d{2,7}-\d\d-\d$/.test(name)) { message(tr('CAS 号需查询 PubChem')); return; }
    area.replaceChildren();
    timer = setTimeout(async () => {
      if (generation !== seq) return;
      message(tr('正在解析…'));
      try {
        const result = await read(name);
        if (generation !== seq) return;
        if(result.polymer){
          const {buildPolymer}=await import('./polymer-sources.js');
          if(generation!==seq)return;
          const sc=buildScene(buildPolymer(result.polymer),{mono:true});
          area.replaceChildren(previewImage(sc),h('div',{class:'lookup-formula'},tr('聚合物重复单元')));
          return;
        }
        if (result.ambiguous) { message(tr('请补充位次或构型')); return; }
        if (!result.smiles) {
          message(result.code==='label'?tr('请核对同位素标记的位置和原子数'):
            result.code==='tribromide'?tr('无法无损绘制三溴离子（Br₃⁻）'):
            result.code==='condensed'?tr('暂不支持该缩合阴离子的结构'):
            result.code==='salt'?tr('请核对成盐位点和离子配比'):result.bonding?tr('请核对成键数和位次'):
            result.code==='ambiguous'||result.code==='locants' ? tr('请补充位次或构型') : tr('暂无结构预览'));
          return;
        }
        const doc = new Doc();
        const mol=smilesToMol(result.smiles);
        if(result.formulaField)mol.props=[result.formulaField];
        if(result.axis)mol.props=[stereoPair(result.axis)];
        if(result.eta5)mol.props=[['OPENDRAW_MULTICENTRE','eta5']];
        if(result.geometry&&coordOptions.includes(result.geometry))mol.props=[[COORD_GEOMETRY_FIELD,result.geometry]];
        const added=addMolToDoc(doc,mol,{fromName:true});
        if(result.eta5)arrangeEta5(doc,added.atoms);
        const parts=result.formulaField&&arrangeHydrate(doc,added.atoms,result.formulaField);
        const sc = buildScene(doc, {mono:true,stereoGroups:true});
        if (!sc.bbox) throw new Error('Empty drawing');
        const f = summarize(doc,[...doc.atoms.keys()]);
        area.replaceChildren(previewImage(sc),h('div',{class:'lookup-formula',html:previewFormulaHtml(f,result.formulaField,parts)}));
      } catch {
        if (generation === seq) message(tr('暂无结构预览'));
      }
    }, 340);
  }
  input.addEventListener('input',event=>{if(!event.isComposing)update();else stop();});
  input.addEventListener('compositionend',update);
  update();
  return {area,read,stop};
}
