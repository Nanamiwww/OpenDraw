import {numberValue} from './numeric-field.js';
import { tr } from './i18n.js';
// Toolbar entries, menu and property fields of drawing objects, colours,
// highlights and user-defined abbreviations.
import { icon } from './icons.js';
import { clamp, trimNum, escapeHtml } from './util.js';
import { BRACKET_STYLES, MAX_BRACKET_TEXT, graphicAtoms, graphicAngle, isBoxed } from './graphics.js';
import {
  groupSelection, ungroupSelection, groupable, hasGroup, restack, crossingSelection, colorSelection, highlightSelection, bracketSelection, scaleSelection,
} from './graphic-tools.js';
import { loadNicknames, saveNickname, removeNickname, groupDefinition, nickComposition, nickText, nameProblem, sameDefinition } from './nicknames.js';
import { applyVerifiedContraction, contractionPreview, terminalAbbreviations } from './abbr-contract.js';
import { buildScene } from './render.js';
import { resolveAbbr, abbrComposition } from './abbrev.js';
import { formulaHtml, hillOrder } from './chem.js';
import { MAX_LONE_PAIRS } from './model.js';

const strong = () => [['', tr('默认（黑色）')], ['#c62828', tr('红')], ['#e36c09', tr('橙')], ['#2e7d32', tr('绿')], ['#00838f', tr('青')], ['#1565c0', tr('蓝')], ['#6a3fb5', tr('紫')], ['#757575', tr('灰')]];
const soft = () => [['', tr('无')], ['#ffe39a', tr('黄')], ['#ffcdb8', tr('橙')], ['#f9c9dc', tr('粉')], ['#dccdf7', tr('紫')], ['#bfe0ff', tr('蓝')], ['#c4ecd0', tr('绿')], ['#dfe3e8', tr('灰')]];

// ---------------------------------------------------------------- tools
export function objectPalette(T) {
  const G = (kind, variant, ic, name, note = '', more = {}) => T({ tool: { kind, variant, ...more }, icon: ic }, name, '', note);
  return {
    link: { split: 'link', title: tr('虚线与多中心键'), variants: [
      G('link', 'hbond', 'hbond', tr('氢键'), tr('从一个原子拖到另一个')), G('link', 'dash', 'linkDash', tr('虚线连接')),
      G('link', 'solid', 'multicentre', tr('多中心键'), tr('从金属拖到环中心或键中点')), G('link', 'arrow', 'multicentreArrow', tr('多中心配位键')),
    ] },
    items: [
      { split: 'shape', title: tr('形状与线条'), variants: [
        G('shape', 'rect', 'rect', tr('矩形'), tr('Shift：正方形')), G('shape', 'round', 'roundrect', tr('圆角矩形')), G('shape', 'ellipse', 'ellipse', tr('椭圆')), G('shape', 'circle', 'circle', tr('圆')),
        G('shape', 'line', 'line', tr('直线')), G('shape', 'dashline', 'dashline', tr('虚线')), G('shape', 'boldline', 'boldline', tr('粗线')), G('shape', 'wavyline', 'wavyline', tr('波浪线')), G('shape', 'arc', 'arc', tr('弧线'), tr('拖动中点改变弧度')),
      ] },
      { split: 'bracket', title: tr('括号'), variants: [
        G('bracket', 'square', 'bracket', tr('方括号'), tr('拖出范围，或单击一个结构')), G('bracket', 'round', 'bracketRound', tr('圆括号')), G('bracket', 'curly', 'bracketCurly', tr('花括号')),
      ] },
      { split: 'pen', title: tr('手绘'), variants: [
        G('pen', 'free', 'pen', tr('自由曲线')), G('pen', 'arrow', 'penArrow', tr('带箭头的曲线')), G('pen', 'closed', 'penFill', tr('闭合曲线')),
      ] },
      { split: 'ringfill', title: tr('环的画法'), variants: [
        G('ringfill', 'fill', 'ringFill', tr('给环填色'), tr('单击环内，再点一次取消'), { color: '#ffe39a' }), G('ringfill', 'circle', 'ringCircle', tr('离域环（圆圈）'), tr('单击环内，再点一次取消')),
      ] },
      { split: 'orbital', title: tr('轨道'), variants: [
        G('orbital', 'p', 'orbitalP', tr('p 轨道'), tr('拖动决定方向')), G('orbital', 's', 'orbitalS', tr('s 轨道')), G('orbital', 'hybrid', 'orbitalHybrid', tr('杂化轨道')), G('orbital', 'lobe', 'orbitalLobe', tr('单个波瓣')),
        G('orbital', 'd', 'orbitalD', tr('d 轨道')), G('orbital', 'dz2', 'orbitalDz2', tr('d 轨道（z²）')),
      ] },
      { split: 'symbol', title: tr('化学符号'), variants: [
        G('symbol', 'lone-pair', 'lonePair', tr('孤对电子'), tr('单击原子：加到原子上')), G('symbol', 'electron', 'electron', tr('单电子'), tr('单击原子：加到原子上')),
        G('symbol', 'circle-plus', 'plus', tr('圆圈正号'), tr('仅用于标注，原子电荷保持不变')), G('symbol', 'circle-minus', 'minus', tr('圆圈负号'), tr('仅用于标注，原子电荷保持不变')),
        G('symbol', 'radical-cation', 'radicalCation', tr('自由基阳离子')), G('symbol', 'radical-anion', 'radicalAnion', tr('自由基阴离子')),
        G('symbol', 'delta-plus', 'deltaPlus', 'δ⁺'), G('symbol', 'delta-minus', 'deltaMinus', 'δ⁻'), G('symbol', 'ddagger', 'ddagger', tr('过渡态 ‡')), G('symbol', 'dagger', 'dagger', tr('单剑号 †')),
      ] },
    ],
  };
}

// ---------------------------------------------------------------- menu
import {fineCommands} from './fine-edit-view.js';
import {guardCommands} from './object-guards.js';
export function objectMenu(ui, h) {
  const ed = ui.ed, sel = ed.sel, has = ed.hasSelection();
  const marks = sel.texts.size + sel.arrows.size + sel.graphics.size > 0, atoms = ed.selectedAtomIds().size > 0;
  const layers=crossingSelection(ed)?.choices||{};
  const dot = (c) => `<span class="mi-dot${c ? '' : ' none'}" style="${c ? `background:${c}` : ''}"></span>`;
  return [
    { label:tr('锁定与隔离'),sub:guardCommands(ui) },
    { label:tr('精细编辑'),sub:fineCommands(ui,h) },
    { label: tr('组合'), key: 'Ctrl+G', icon: 'group', disabled: groupable(ed) < 2, search: 'group', run: () => groupSelection(ed) },
    { label: tr('取消组合'), key: 'Ctrl+Shift+G', icon: 'ungroup', disabled: !has || !hasGroup(ed), search: 'ungroup', run: () => ungroupSelection(ed) },
    '-',
    { label: tr('置于顶层'), icon: 'toFront', disabled: !marks && !Object.hasOwn(layers,'front'), search: 'bring to front', run: () => restack(ed, 'front') },
    { label: tr('置于底层'), icon: 'toBack', disabled: !marks && !Object.hasOwn(layers,'back'), search: 'send to back', run: () => restack(ed, 'back') },
    { label: tr('恢复默认层次'), disabled: !marks && !Object.hasOwn(layers,'normal'), run: () => restack(ed, 'normal') },
    '-',
    { label: tr('颜色'), icon: 'palette', disabled: !has, sub: strong().map(([c, n]) => ({ label: n, iconHtml: dot(c), run: () => { colorSelection(ed, c || null); ui.refreshProps(); } })) },
    { label: tr('高亮'), icon: 'marker', disabled: !atoms, sub: soft().map(([c, n]) => ({ label: n, iconHtml: dot(c), run: () => { highlightSelection(ed, c || null); ui.refreshProps(); } })) },
    { label: tr('加括号'), icon: 'bracket', disabled: !has, sub: [
      { label: tr('方括号'), icon: 'bracket', run: () => bracketSelection(ed, 'square') },
      { label: tr('圆括号'), icon: 'bracketRound', run: () => bracketSelection(ed, 'round') },
      { label: tr('花括号'), icon: 'bracketCurly', run: () => bracketSelection(ed, 'curly') },
      '-',
      { label: tr('重复单元 [ ]ₙ'), icon: 'polymerBracket', search: 'polymer repeat unit 聚合物', run: () => bracketSelection(ed, 'square', { sub: 'n' }) },
      { label: tr('过渡态 [ ]‡'), icon: 'transitionBracket', search: 'transition state', run: () => bracketSelection(ed, 'square', { sup: '‡' }) },
    ] },
    { label: tr('缩放…'), icon: 'scale', disabled: !has, search: 'scale resize 放大 缩小', run: () => showScale(ui, h) },
  ];
}

export function abbreviationMenu(ui, h, contextBond = null) {
  const ids = ui.ed.selectedAtomIds(), atoms = ids.size > 0, sel = ui.ed.sel;
  const bond = ui.doc.bonds.get(contextBond ?? (sel.bonds.size === 1 && ids.size === 2 && !sel.arrows.size && !sel.texts.size && !sel.graphics.size ? [...sel.bonds][0] : null));
  const recognize = { label: tr('识别末端缩写…'), disabled: bond?.order !== 1, title: bond?.order === 1 ? '' : tr('请选择连接末端基团的一根单键。'),
    search: 'abbreviation recognize protecting group Boc OTBS OAc', run: () => showTerminal(ui,h,bond) };
  if (contextBond != null) return [recognize];
  return [
    recognize,
    { label: tr('收起为缩写…'), disabled: !atoms, search: 'contract nickname 自定义缩写', run: () => showContract(ui, h) },
    { label: tr('我的缩写…'), search: 'nickname abbreviation library', run: () => showNicknames(ui, h) },
  ];
}

function showScale(ui, h) {
  const ed = ui.ed, percent = h('input', { type: 'number', min: 5, max: 2000, step: 5, value: 100, 'aria-label': tr('比例 (%)') });
  const keep = h('input', { type: 'checkbox' });
  const unit = [...ed.selectedAtomIds()].map((id) => ui.doc.styleOf(ui.doc.atoms.get(id)).bondLength)[0];
  const info = h('p', { class: 'note' });
  const update = () => { info.textContent = unit ? tr('键长 {0} → {1} pt', trimNum(unit, 2), trimNum(unit * (numberValue(percent) || 0) / 100, 2)) : ''; };
  percent.addEventListener('input', update);
  update();
  return ui.openModal(tr('缩放'), h('div', { class: 'formgrid scale-form' },
    h('div', { class: 'field' }, h('label', {}, tr('比例 (%)')), percent), h('label', { class: 'check' }, keep, tr('字号和线宽保持不变')), info), [
    { label: tr('取消') },
    { label: tr('缩放'), primary: true, run: () => {
      const k = numberValue(percent) / 100;
      if (!Number.isFinite(k) || k < 0.05 || k > 20) throw new Error(tr('比例范围为 5–2000%'));
      scaleSelection(ed, k, keep.checked);
      ui.refreshProps();
    } },
  ], { focus: percent });
}

// ---------------------------------------------------------------- property fields
function swatches(h, { value, list, label, onPick, mixed = false }) {
  const row = h('div', { class: 'swatches', role: 'group', 'aria-label': label });
  const known = list.some(([c]) => c === (value || ''));
  for (const [c, n] of list) {
    const on = !mixed && c === (value || '');
    const b = h('button', { type: 'button', class: 'swatch' + (c ? '' : ' none') + (on ? ' on' : ''), title: n, 'aria-label': n, 'aria-pressed': String(on), style: c ? { background: c } : {} });
    b.addEventListener('click', () => onPick(c || null));
    row.append(b);
  }
  const custom = h('input', { type: 'color', class: 'swatch custom' + (!known && !mixed ? ' on' : ''), value: /^#[\da-f]{6}$/i.test(value || '') ? value : '#1f6fc5', title: tr('自选颜色'), 'aria-label': tr('自选颜色') });
  custom.addEventListener('change', () => onPick(custom.value));
  row.append(custom);
  return row;
}
const field = (h, label, control, tag = null) => h('div', { class: 'field' }, h('label', {}, label, tag), control);

// colour and highlight of atoms, bonds and arrows; electron pairs of atoms
export function lookFields(ui, h, { parent, atoms, bonds, arrows, common, MIXED, mixedTag }) {
  const ed = ui.ed, inked = [...atoms, ...bonds, ...arrows], drawn = [...atoms, ...bonds];
  if (!inked.length) return;
  const refresh = () => ui.refreshProps();
  const color = common(inked, (o) => o.color || '');
  parent.append(field(h, tr('颜色'), swatches(h, { value: color === MIXED ? '' : color, mixed: color === MIXED, list: strong(), label: tr('颜色'), onPick: (c) => { colorSelection(ed, c); refresh(); } }), mixedTag(color)));
  if (drawn.length) {
    const hl = common(drawn, (o) => o.hl || '');
    parent.append(field(h, tr('高亮'), swatches(h, { value: hl === MIXED ? '' : hl, mixed: hl === MIXED, list: soft(), label: tr('高亮'), onPick: (c) => { highlightSelection(ed, c); refresh(); } }), mixedTag(hl)));
  }
}
export function lonePairField(ui, h, { parent, atoms, common, MIXED, mixedTag, mutate }) {
  const lp = common(atoms, (a) => a.lp || 0), seg = h('div', { class: 'seg', title: tr('只是画法，不改变价态') });
  for (let n = 0; n <= MAX_LONE_PAIRS; n++) {
    const b = h('button', { type: 'button', class: lp === n ? 'on' : '', 'aria-pressed': String(lp === n) }, n);
    b.addEventListener('click', () => mutate(() => atoms.forEach((a) => { if (n) a.lp = n; else delete a.lp; })));
    seg.append(b);
  }
  parent.append(field(h, tr('孤对电子'), seg, mixedTag(lp === MIXED ? MIXED : null)));
}

export const graphicTitle = (g) => ({
  rect: tr('矩形'), ellipse: tr('椭圆'), line: tr('线条'), path: tr('曲线'), bracket: tr('括号'), orbital: tr('轨道'), symbol: tr('化学符号'), ring: g.circle && !g.fill ? tr('离域环') : tr('环填色'), link: g.style === 'hbond' ? tr('氢键') : tr('连接线'),
}[g.kind]);

export function graphicFields(ui, h, { parent, list, common, MIXED, mixedTag, mutate, stop }) {
  const ed = ui.ed, doc = ui.doc, all = (...kinds) => list.every((g) => kinds.includes(g.kind));
  const redraw = (fn) => mutate(() => { const was = JSON.stringify(list); list.forEach(fn); if (JSON.stringify(list) !== was) doc.touchGeometry(); });
  const setKey = (g, key, v) => { if (v == null || v === '' || v === false) delete g[key]; else g[key] = v; };
  const segment = (label, key, options, read = (g) => g[key] || '', write = (g, v) => setKey(g, key, v)) => {
    const cur = common(list, read), seg = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    for (const [v, ic, title] of options) {
      const b = h('button', { type: 'button', class: cur === v ? 'on' : '', title, 'aria-label': title, 'aria-pressed': String(cur === v), ...(ic ? { html: icon(ic) } : {}) }, ic ? [] : title);
      b.addEventListener('click', () => redraw((g) => write(g, v)));
      seg.append(b);
    }
    parent.append(field(h, label, seg, mixedTag(cur)));
  };
  const number = (label, key, min, max, step, placeholder, write = (g, v) => { if (v == null) delete g[key]; else g[key] = v; }, read = (g) => g[key]) => {
    const cur = common(list, (g) => { const v = read(g); return v == null ? null : Math.round(v * 100) / 100; });
    const inp = stop(h('input', { type: 'number', min, max, step, value: cur === MIXED || cur == null ? '' : trimNum(cur, 2), placeholder: cur === MIXED ? tr('多个值') : placeholder, 'aria-label': label }));
    inp.addEventListener('change',()=>{
      const v=numberValue(inp);
      if(inp.value&&!Number.isFinite(v)){
        inp.value=cur===MIXED||cur==null?'':trimNum(cur,2);
        ui.toast(tr('请输入有效数值'),'info');return;
      }
      redraw(g=>write(g,inp.value?clamp(v,min,max):null));
    });
    parent.append(field(h, label, inp, mixedTag(cur)));
  };
  const text = (label, key, placeholder, title) => {
    const cur = common(list, (g) => g[key] || '');
    const inp = stop(h('input', { type: 'text', maxlength: MAX_BRACKET_TEXT, value: cur === MIXED ? '' : cur, placeholder: cur === MIXED ? tr('多个值') : placeholder, title, 'aria-label': label }));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); inp.blur(); } });
    inp.addEventListener('change', () => redraw((g) => setKey(g, key, inp.value.trim().slice(0, MAX_BRACKET_TEXT))));
    parent.append(field(h, label, inp, mixedTag(cur)));
  };

  if (all('bracket')) {
    segment(tr('样式'), 'style', [['square', 'bracket', tr('方括号')], ['round', 'bracketRound', tr('圆括号')], ['curly', 'bracketCurly', tr('花括号')]], (g) => g.style, (g, v) => { if (BRACKET_STYLES.includes(v)) g.style = v; });
    text(tr('下标'), 'sub', tr('如 n'), tr('重复次数；双击括号也可以直接输入'));
    text(tr('上标'), 'sup', tr('如 +、‡'), tr('电荷或过渡态符号'));
    segment(tr('绘制位置'), 'side', [['', null, tr('两侧')], ['left', null, tr('左')], ['right', null, tr('右')]]);
  }
  if (all('orbital')) {
    segment(tr('阴影'), 'shade', [['grey', null, tr('灰')], ['solid', null, tr('实')], ['none', null, tr('空')]], (g) => g.shade, (g, v) => { g.shade = v; });
    const flip = h('button', { class: 'btn small', type: 'button' }, tr('交换相位'));
    flip.addEventListener('click', () => redraw((g) => setKey(g, 'flip', !g.flip)));
    parent.append(field(h, '', flip));
  }
  if (all('link')) segment(tr('样式'), 'style', [['hbond', 'hbond', tr('氢键')], ['dash', 'linkDash', tr('虚线连接')], ['solid', 'multicentre', tr('多中心键')], ['arrow', 'multicentreArrow', tr('多中心配位键')]], (g) => g.style, (g, v) => {
    if(v!=='dash')delete g.cdLink;
    g.style=v;
  });
  if (all('line')) segment(tr('样式'), 'style', [['', 'line', tr('普通')], ['bold', 'boldline', tr('粗线')], ['wavy', 'wavyline', tr('波浪线')]]);
  if (all('path') && list.every((g) => !g.closed)) segment(tr('箭头'), 'head', [['', null, tr('无')], ['end', null, tr('终点')], ['both', null, tr('两端')]]);
  if (all('rect', 'ellipse', 'line', 'path', 'bracket')) segment(tr('线型'), 'dash', [['', 'patternSolid', tr('实线')], ['dash', 'patternDash', tr('虚线')], ['dot', 'patternDot', tr('点线')]]);

  const inked = list.filter((g) => !(g.kind === 'ring' && g.fill && !g.circle));
  if (inked.length) {
    const c = common(inked, (g) => g.color || '');
    parent.append(field(h, all('rect', 'ellipse', 'path') ? tr('线条颜色') : tr('颜色'), swatches(h, { value: c === MIXED ? '' : c, mixed: c === MIXED, list: strong(), label: tr('颜色'), onPick: (v) => redraw((g) => { if (inked.includes(g)) setKey(g, 'color', v); }) }), mixedTag(c)));
  }
  if (list.every((g) => ['rect', 'ellipse', 'ring'].includes(g.kind) || (g.kind === 'path' && g.closed))) {
    const c = common(list, (g) => g.fill || '');
    parent.append(field(h, tr('填充'), swatches(h, { value: c === MIXED ? '' : c, mixed: c === MIXED, list: soft(), label: tr('填充'), onPick: (v) => redraw((g) => {
      setKey(g, 'fill', v);
      if (!v) { delete g.line; if (g.kind === 'ring' && !g.circle) { doc.graphics.delete(g.id); ed.sel.graphics.delete(g.id); } }
    }) }), mixedTag(c)));
  }
  if (all('rect', 'ellipse') && list.some((g) => g.fill)) {
    const line = h('input', { type: 'checkbox' });
    line.checked = list.every((g) => g.line !== false);
    line.addEventListener('change', () => redraw((g) => { if (line.checked || !g.fill) delete g.line; else g.line = false; }));
    parent.append(h('label', { class: 'check' }, line, tr('画出轮廓线')));
  }
  if (all('rect')) number(tr('圆角 (pt)'), 'r', 0, 1000, 0.5, '0', (g, v) => setKey(g, 'r', v || null));
  if (list.every(isBoxed)) {
    number(tr('宽 (pt)'), 'w', 1, 10000, 1, '', (g, v) => { if (v) g.w = v; });
    number(tr('高 (pt)'), 'h', 1, 10000, 1, '', (g, v) => { if (v) g.h = v; });
  }
  if (all('orbital', 'symbol')) number(tr('大小 (pt)'), 'size', 1, 1000, 0.5, '', (g, v) => { if (v) g.size = v; });
  if (list.every((g) => isBoxed(g) || g.kind === 'orbital')) number(tr('旋转 (°)'), 'rot', -360, 360, 1, '0', (g, v) => setKey(g,'rot',graphicAngle(v||0)||null));
  if (all('rect', 'ellipse', 'line', 'path', 'bracket', 'orbital')) number(tr('线宽 (pt)'), 'lw', 0.1, 40, 0.1, tr('样式默认（{0}）', doc.style.lineWidth + ' pt'));

  if (list.every((g) => !graphicAtoms(g))) {
    const row = h('div', { class: 'seg' });
    for (const [where, ic, label] of [['front', 'toFront', tr('置于顶层')], ['back', 'toBack', tr('置于底层')]]) {
      const b = h('button', { type: 'button', title: label, 'aria-label': label, html: icon(ic) });
      b.addEventListener('click', () => restack(ed, where));
      row.append(b);
    }
    parent.append(field(h, tr('层次'), row));
  }
}

// ---------------------------------------------------------------- own abbreviations
const counts = (c) => hillOrder(c).map((el) => `${el}${c[el] > 1 ? c[el] : ''}`).join('');

function applyContraction(ui, group, text, nick) {
  const {ed,doc} = ui;
  const changed = ed.history.run(() => applyVerifiedContraction(doc,group,text,nick));
  if (!changed) return false;
  ed.clearSelection();
  ed.requestRender();
  return true;
}

function showTerminal(ui,h,bond) {
  const doc = ui.doc, version = doc.version;
  let choices;
  try { choices = terminalAbbreviations(doc,bond); }
  catch (e) { ui.toast(e.message,'info'); return null; }
  const row = h('div',{class:'sp-previews','aria-live':'polite'});
  const select = h('select',{'aria-label':tr('缩写')},choices.map(({text,group},i)=>{
    const p=doc.atoms.get(group.parent), q=doc.atoms.get(group.attach);
    const direction=Math.abs(p.x-q.x)>=Math.abs(p.y-q.y) ? q.x>p.x?tr('右侧'):tr('左侧') : q.y>p.y?tr('下方'):tr('上方');
    return h('option',{value:String(i)},[text,direction,tr('{0} 个原子',group.ids.size)].join(' · '));
  }));
  const current=()=>choices[select.selectedIndex];
  const scene=(d,id)=>{
    const atoms=new Set(d.fragmentOf(id)), bonds=new Set(d.bondsWithin(atoms).map(b=>b.id));
    return buildScene(d,{only:{atoms,bonds,texts:new Set(),graphics:new Set(),arrows:new Set()},stereoGroups:true});
  };
  const original=scene(doc,bond.a);
  const draw=()=>{
    const {preview,group,text}=current(), chosen=scene(preview,group.attach);
    const bounds=[original.bbox,chosen.bbox];
    const scale=Math.min(3,216/Math.max(...bounds.map(b=>b.x2-b.x1),1),166/Math.max(...bounds.map(b=>b.y2-b.y1),1));
    const figure=(sc,caption,cls='')=>h('figure',{class:'sp-preview '+cls},h('figcaption',{},caption),h('div',{class:'sp-prev',html:ui.previewSvg(sc,scale)}));
    row.replaceChildren(figure(original,tr('原结构')),figure(chosen,tr('预览')+' · '+text,'chosen'));
  };
  select.addEventListener('change',draw);
  draw();
  const body=h('div',{class:'nick-form abbr-terminal'},field(h,tr('缩写'),select),row);
  return ui.openModal(tr('收起为缩写'),body,[{label:tr('取消')},{label:tr('收起为缩写'),primary:true,run:()=>{
    if (ui.doc !== doc || doc.version !== version) throw Error(tr('文档已变化，请重新打开'));
    const {group,text}=current();
    contractionPreview(doc,group,text);
    if (!applyContraction(ui,group,text,null)) return false;
    ui.refreshProps();
  }}]);
}

// The group a selection stands for: its atoms, the atom bonded to the rest and
// that neighbour. A separate structure marks the point with R or *.
function selectedGroup(ui) {
  const ed = ui.ed, doc = ui.doc, ids = ed.selectedAtomIds();
  if (!ids.size) throw new Error(tr('请先选中分子中的一个取代基'));
  const out = doc.bonds ? [...doc.bonds.values()].filter((b) => ids.has(b.a) !== ids.has(b.b)) : [];
  if (out.length === 1) {
    const b = out[0], [attach, parent] = ids.has(b.a) ? [b.a, b.b] : [b.b, b.a];
    if (b.order !== 1) throw new Error(tr('取代基须以单键连到其余部分'));
    return { ids, attach, parent, inside: true };
  }
  if (!out.length) {
    const marks = [...ids].filter((id) => /^(R\d*|\*|X|•)$/.test(doc.atoms.get(id).label || '') && doc.degree(id) === 1);
    if (marks.length === 1) { const n = doc.neighbors(marks[0])[0]; ids.delete(marks[0]); return { ids, attach: n.atom.id, parent: marks[0], inside: false }; }
  }
  throw new Error(tr('请选中只有一根单键连到其余部分的取代基；单独画的基团请在连接点画一个 R'));
}

function showContract(ui, h) {
  let group, def;
  try { group = selectedGroup(ui); def = groupDefinition(ui.doc, group); } catch (e) { ui.toast(e.message, 'info'); return null; }
  const doc = ui.doc, version = doc.version, comp = nickComposition('x', def);
  const name = h('input', { type: 'text', maxlength: 30, spellcheck: 'false', 'aria-label': tr('缩写'), placeholder: tr('如 Ar1、PEG4') });
  const keep = h('input', { type: 'checkbox', checked: true }), shrink = h('input', { type: 'checkbox', checked: group.inside });
  // a name of the library that means another group is replaced only when asked twice
  const note = h('p', { class: 'note', role: 'status', hidden: true });
  let replace = '';
  const ask = (text, old) => {
    replace = text;
    note.textContent = text ? tr('“我的缩写”里已有“{0}”，组成为 {1}。再次确定会用所选基团替换它，已画好的图不受影响', text, counts(nickComposition(text, old.def))) : '';
    note.hidden = !text;
    const ok = ui.modal?.dlg._primary;
    if (ok) ok.textContent = text ? tr('替换“{0}”', text) : tr('确定');
  };
  name.addEventListener('input', () => { if (replace) ask(''); });
  const body = h('div', { class: 'nick-form' },
    h('p', {}, tr('基团组成：'), h('span', { html: formulaHtml({ counts: comp, charge: 0, unknown: [], isoMass: [] }) || escapeHtml(counts(comp)) })),
    field(h, tr('缩写'), name), note,
    h('label', { class: 'check' }, keep, tr('存入“我的缩写”，以后输入这个名称就能用')),
    group.inside ? h('label', { class: 'check' }, shrink, tr('把画布上选中的部分收起为缩写')) : null);
  return ui.openModal(tr('收起为缩写'), body, [{ label: tr('取消') }, { label: tr('确定'), primary: true, run: () => {
    if (ui.doc !== doc || doc.version !== version) throw new Error(tr('文档已变化，请重新打开'));
    const text = nickText(name.value), known = resolveAbbr(text);
    if (!text) throw new Error(tr('请输入缩写名'));
    if (known) {
      // a built-in abbreviation may be used for exactly the group it means
      if (!group.inside) throw new Error(tr('“{0}”是内置缩写', text));
      if (counts(abbrComposition(known).counts) !== counts(comp)) throw new Error(tr('“{0}”是内置缩写，组成为 {1}，与所选基团不同', text, counts(abbrComposition(known).counts)));
      contractionPreview(doc,group,text);
    } else {
      const problem = nameProblem(text);
      if (problem) throw new Error(problem);
      if (group.inside && shrink.checked) contractionPreview(doc,group,text,def);
      else groupDefinition(doc,group); // the engine may have become unavailable since the dialog opened
      const used = group.inside && shrink.checked && [...doc.atoms.values()].find((a) => a.label === text && a.nick && !group.ids.has(a.id));
      if (used && !sameDefinition(used.nick, def)) throw new Error(tr('本图已用“{0}”表示另一个基团，请换一个名称', text));
      const old = keep.checked && loadNicknames().find((x) => x.name === text);
      if (old && replace !== text && !sameDefinition(old.def, def)) { ask(text, old); return false; }
      if (keep.checked) saveNickname(text, def, !!old);
    }
    if (group.inside && shrink.checked) {
      if (!applyContraction(ui,group,text,known ? null : def)) return false;
    }
    ui.refreshProps();
  } }], { focus: name });
}

export function showNicknames(ui, h) {
  const list = h('div', { class: 'nick-list' });
  const render = () => {
    const items = loadNicknames();
    list.replaceChildren(...(items.length ? items.map(({ name, def }) => {
      const comp = nickComposition(name, def), del = h('button', { class: 'linkbtn', type: 'button' }, tr('删除'));
      del.addEventListener('click', () => {
        const gone = removeNickname(name);
        render();
        if (gone) ui.toast(tr('已删除缩写“{0}”。已画好的图不受影响', name), 'ok', { label: tr('撤销'), run: () => { saveNickname(gone.name, gone.def, true); render(); } }, 8000);
      });
      return h('div', { class: 'nick-row' }, h('b', {}, name), h('span', {}, counts(comp)), del);
    }) : [h('p', { class: 'note' }, tr('还没有自定义缩写。选中分子中的一个取代基，再用“收起为缩写…”命名。'))]));
  };
  render();
  return ui.openModal(tr('我的缩写'), h('div', {}, h('p', { class: 'note' }, tr('在原子标签里输入这些名称即可使用。使用过的图自带定义，在别的电脑上也能正确打开。')), list), [{ label: tr('关闭'), defaultAction:true }]);
}
