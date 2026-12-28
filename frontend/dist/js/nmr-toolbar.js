import {svg} from './research-ui.js';
import {nucleusLabels} from './nmr.js';
import {solvents,media} from './nmr-solvents.js';
import {tr} from './i18n.js';
import {displayFormula} from './stoichiometry.js';

export const maps=['HSQC','HMBC','COSY'];
const icons={
  target:'M11 2v4m0 10v4M2 11h4m10 0h4M18 11a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12.5 11a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  adjust:'M3 6h3m5 0h8M3 16h8m5 0h3M11 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M16 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  layers:'M2 15h3l2-11 2 11h5m-6 3h5l2-10 2 10h3',
  down:'M6 9l5 5 5-5'
};
const glyph=(name,size=18)=>svg('svg',{viewBox:'0 0 22 22',width:size,height:size,'aria-hidden':'true'},
  svg('path',{d:icons[name],stroke:'currentColor','stroke-width':1.65,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'}));
const state=(el,on)=>el.setAttribute('aria-pressed',String(on));

function spectrumPicker({h,top,choices,rows,locateBtn}) {
  top.classList.add('sp-head');
  const pick=(control,extra='')=>h('span',{class:'sp-pick '+extra},control,glyph('down',15));
  for(const [i,o] of Array.from(choices.options).entries())o.textContent=rows[i].index+'   '+displayFormula(rows[i].formula);
  locateBtn.title=locateBtn.textContent;locateBtn.setAttribute('aria-label',locateBtn.title);
  locateBtn.replaceChildren(glyph('target',19));locateBtn.className='sp-action sp-locate';
  const left=h('div',{class:'sp-molecule'},pick(choices,'sp-choose'),locateBtn);
  return {left,pick};
}

export function massToolbar({h,top,choices,rows,locateBtn,mode,resolution,cutoff,shape}){
  const {left,pick}=spectrumPicker({h,top,choices,rows,locateBtn});
  const field=(name,control)=>h('label',{class:'sp-medium'},name,pick(control));
  top.append(left,h('div',{class:'sp-line'},field(tr('离子'),mode),
    field(tr('分辨率'),resolution),field(tr('阈值'),cutoff),field(tr('谱形'),shape)));
}

export function nmrToolbar({h,select,top,choices,rows,owner,locateBtn,frequency,width,guide,changed}) {
  const {left,pick}=spectrumPicker({h,top,choices,rows,locateBtn});
  const group=h('div',{class:'sp-nuclei',role:'group','aria-label':tr('核种或关联')});
  const two=select([['','2D'],...maps.map(k=>[k,k])],tr('二维关联'));
  two.options[0].disabled=true;
  const mode={value:'1H'};
  const buttons=Object.entries(nucleusLabels).map(([key,label])=>{
    const b=h('button',{type:'button','data-nucleus':key,onclick:()=>activate(key)},label);
    state(b,key===mode.value);return b;
  });
  const twoPane=pick(two,'sp-2d');
  group.append(...buttons,twoPane);
  function activate(key){
    if(!key||key===mode.value)return;
    mode.value=key;
    for(const b of buttons)state(b,b.dataset.nucleus===key);
    two.value=maps.includes(key)?key:'';
    twoPane.classList.toggle('on',!!two.value);
    mode.onchange();
  }
  two.onchange=()=>activate(two.value);
  const solvent=select([...media.map(code=>[code,solvents[code].label]),['',tr('未指定')]],tr('溶剂'));
  const solventLabel=h('label',{class:'sp-medium'},h('span',{class:'sp-solvent-word'},tr('溶剂')),pick(solvent));
  const toggle=h('button',{type:'button',class:'sp-action sp-compare','aria-label':tr('叠谱')},glyph('layers'),h('span',{},tr('叠谱')));
  let comparing=false;
  toggle.onclick=()=>{comparing=!comparing;changed();};
  const controls=h('div',{class:'sp-media'},solventLabel,toggle);
  // A baseline group keeps the editable number with its SI unit. Browsers
  // without field-sizing use the same tabular width for every numeral.
  const observer=h('label',{class:'sp-options',title:tr('观测频率')},
    h('span',{class:'sp-reading'},frequency,h('span',{class:'sp-unit'},'MHz')));
  const fitFrequency=()=>frequency.style.setProperty('--frequency-ch',Math.max(1,frequency.value.length)+'ch');
  frequency.addEventListener('input',fitFrequency);
  const gear=h('button',{type:'button',class:'sp-action sp-gear','aria-label':tr('谱图设置'),
    title:tr('谱图设置'),'aria-expanded':'false'},glyph('adjust',19),h('span',{},tr('设置')));
  const guideLabel=h('label',{class:'sp-guide'},guide,tr('溶剂峰'));
  const splitMode={'1H':'centre','13C':'centre'};
  const split=select([['centre',tr('位移中心')],['first',tr('一阶裂分')],['spin',tr('自旋模拟')]],tr('裂分模式'));
  split.onchange=()=>{splitMode[mode.value]=split.value;changed();};
  const splitting=h('label',{class:'sp-splitting'},tr('裂分模式'),pick(split));
  const method=select([['environment',tr('局部环境')],['spatial',tr('构象平均')],['base',tr('基础')]],tr('位移模型'));
  method.onchange=changed;
  const model=h('label',{class:'sp-method'},tr('位移模型'),pick(method));
  const pairs=h('input',{type:'checkbox',checked:true,onchange:changed});
  const pairLabel=h('label',{class:'sp-guide'},pairs,tr('区分非等价 CH₂'));
  const exportNotes=h('input',{type:'checkbox',onchange:changed});
  const exportLabel=h('label',{class:'sp-guide',hidden:true},exportNotes,tr('导出峰归属'));
  const panel=h('div',{class:'sp-config',hidden:true,role:'group','aria-label':tr('谱图设置')},
    model,splitting,h('label',{class:'sp-linewidth'},tr('模拟线宽'),pick(width)),pairLabel,guideLabel,exportLabel);
  const settings=h('div',{class:'sp-pop'},gear,panel);
  function show(open) {
    panel.hidden=!open;
    gear.setAttribute('aria-expanded',String(open));
  }
  gear.onclick=()=>show(panel.hidden);
  const outside=e=>{if(!settings.contains(e.target))show(false);};
  owner.dlg.addEventListener('pointerdown',outside,true);
  owner.dlg.addEventListener('focusin',outside,true);
  owner.dlg.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden){
      e.stopPropagation();e.preventDefault();show(false);gear.focus({preventScroll:true});
    }
  });
  const right=h('div',{class:'sp-line'},group,controls,h('div',{class:'sp-instrument'},observer,settings));
  top.append(left,right);
  function current(){
    const key=mode.value,dim=maps.includes(key),canChoose=dim||key==='1H'||key==='13C';
    const medium=canChoose?solvent.value:'';
    const other=medium?media.find(k=>k!==medium):'';
    const compare=comparing&&!dim?other:'';
    observer.hidden=dim;
    model.hidden=!canChoose;
    pairLabel.hidden=!(dim||key==='1H')||method.value==='base';
    panel.querySelector('.sp-linewidth').hidden=dim;
    fitFrequency();
    controls.hidden=!canChoose;
    guideLabel.hidden=!medium||dim;
    splitting.hidden=!Object.hasOwn(splitMode,key);
    split.options[2].hidden=split.options[2].disabled=key!=='1H';
    split.value=splitMode[key]||'centre';
    toggle.hidden=dim||!other;
    state(toggle,!!compare);
    toggle.title=other?tr('与 {0} 叠谱',solvents[other].label):'';
    if(medium&&!dim)guideLabel.title=solvents[medium][key].map(v=>v.toFixed(2)).join(', ')+' ppm';
    if(dim)exportLabel.hidden=true;
    return {medium,compare,method:canChoose?method.value:'base',
      pairs:canChoose&&method.value!=='base'&&pairs.checked,include:exportNotes.checked,pattern:split.value,patternName:split.selectedOptions[0].textContent};
  }
  solvent.onchange=changed;
  return {mode,current,assignments:visible=>{exportLabel.hidden=!visible;},resetExport:()=>{exportNotes.checked=false;}};
}
