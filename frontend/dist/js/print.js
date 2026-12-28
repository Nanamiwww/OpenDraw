import {numberValue} from './numeric-field.js';
// Printing (Ctrl+P): the drawing on one page, at its real size or reduced to
// fit. The page is laid out here and handed to the browser's print dialog.
import { tr } from './i18n.js';
import { fmt, ptToCm } from './util.js';
import { buildScene } from './render.js';
import { svgDocument } from './svgout.js';
import { exportScope } from './exporter.js';

const MM = 72 / 25.4, MARGIN = 10;
const PAPERS = { A4: [210, 297], A3: [297, 420], Letter: [215.9, 279.4] };
const last = { paper: 'A4', turn: 'auto', size: 'auto', percent: 100 }; // kept while the program runs

// Where a drawing of w × h pt goes. size: 'real', 'fit', 'own' (percent), or
// 'auto': real size unless the page is too small.
function printLayout(w, h, { paper = 'A4', turn = 'auto', size = 'auto', percent = 100 } = {}) {
  const sheet = PAPERS[paper] || PAPERS.A4, room = (p) => [(p[0] - 2 * MARGIN) * MM, (p[1] - 2 * MARGIN) * MM], fit = (p) => Math.min(room(p)[0] / w, room(p)[1] / h);
  const up = sheet, side = [sheet[1], sheet[0]];
  // across the page only where that shows the drawing larger
  const page = turn === 'portrait' ? up : turn === 'landscape' ? side : fit(up) >= 1 || fit(up) >= fit(side) ? up : side;
  const most = fit(page), k = size === 'real' ? 1 : size === 'fit' ? most : size === 'own' ? percent / 100 : Math.min(1, most);
  return { page, scale: k, x: (page[0] * MM - w * k) / 2, y: (page[1] * MM - h * k) / 2, over: k > most + 1e-6 };
}

export function showPrint(ui, h) {
  const { app, ed } = ui;
  ed.finishEditing(true);
  const doc = ui.doc, select = (label, list, value) => { const el = h('select', { 'aria-label': label }, ...list.map(([v, text]) => h('option', { value: v }, text))); el.value = value; return el; };
  const scope = select(tr('范围'), [['sel', tr('仅选中内容')], ['all', tr('整个画布')]], ed.hasSelection() ? 'sel' : 'all');
  scope.disabled = !ed.hasSelection();
  const paper = select(tr('纸张'), Object.keys(PAPERS).map((k) => [k, k]), last.paper);
  const turn = select(tr('方向'), [['auto', tr('自动')], ['portrait', tr('纵向')], ['landscape', tr('横向')]], last.turn);
  const size = select(tr('大小'), [['auto', tr('实际大小，放不下时缩小')], ['real', tr('实际大小')], ['fit', tr('适合页面')], ['own', tr('自定义比例')]], last.size);
  const percent = h('input', { type: 'number', min: 5, max: 1000, step: 'any', value: last.percent, 'aria-label': tr('比例 (%)') });
  const own = h('span', { class: 'own-width' }, percent, ' %');
  const sheet = h('div', { class: 'print-page' }, h('img', { alt: tr('打印预览'), draggable: 'false' })), status = h('div', { class: 'xsize', role: 'status' });
  const field = (label, ...els) => h('div', { class: 'field' }, h('label', {}, label), ...els);
  const body = h('div', { class: 'xdlg print-dlg' }, h('div', { class: 'xgeometry' }, h('div', { class: 'print-desk' }, sheet), status),
    field(tr('范围'), scope), field(tr('纸张'), paper), field(tr('方向'), turn), field(tr('大小'), h('span', { class: 'print-size' }, size, own)));
  let plan = null, owner = null;
  const draw = () => {
    if (!owner) return;
    own.hidden = size.value !== 'own';
    plan = null;
    const only = exportScope(app, scope.value === 'sel'), sc = buildScene(doc, { only, mono: !doc.settings.atomColors, stereoGroups:true }), img = sheet.firstElementChild;
    const p = numberValue(percent), valid = size.value !== 'own' || (p >= 5 && p <= 1000);
    if (sc.bbox && valid) {
      const m = 2, w = sc.bbox.x2 - sc.bbox.x1 + 2 * m, t = sc.bbox.y2 - sc.bbox.y1 + 2 * m;
      const at = printLayout(w, t, { paper: paper.value, turn: turn.value, size: size.value, percent: p }), svg = svgDocument(sc.items, sc.bbox, { margin: m });
      plan = { ...at, w, h: t, svg };
      const [pw, ph] = at.page, part = (a, b) => `${a / b * 100}%`;
      sheet.style.aspectRatio = `${pw} / ${ph}`;
      sheet.classList.toggle('wide', pw > ph);
      Object.assign(img.style, { left: part(at.x, pw * MM), top: part(at.y, ph * MM), width: part(w * at.scale, pw * MM), height: part(t * at.scale, ph * MM) });
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      const cm = (x) => fmt(ptToCm(x * at.scale), 2);
      status.replaceChildren(`${cm(w)} × ${cm(t)} cm`, ...(Math.abs(at.scale - 1) > 1e-3 ? [' · ' + tr('{0}%', fmt(at.scale * 100, 0))] : []), ...(at.over ? [' · ', h('span', { class: 'over' }, tr('超出页面'))] : []));
    } else status.textContent = sc.bbox ? tr('比例范围为 5–1000%') : tr('没有可打印的内容');
    img.hidden = !plan;
    owner.dlg._primary.disabled = !plan;
  };
  const print = () => {
    if (!plan) return false;
    Object.assign(last, { paper: paper.value, turn: turn.value, size: size.value, percent: numberValue(percent) || last.percent });
    const job = plan;
    setTimeout(() => printSheet(job), 0); // after the dialog is gone
    return true;
  };
  ui.openModal(tr('打印'), body, [{ label: tr('取消') }, { label: tr('打印…'), primary: true, run: print }]);
  owner = ui.modal;
  body.addEventListener('input', draw);
  draw();
}

// A page of its own, shown to the printer only.
function printSheet({ page, x, y, w, h, scale, svg }) {
  document.getElementById('printSheet')?.remove();
  const sheet = document.createElement('div'), style = document.createElement('style'), img = document.createElement('div');
  sheet.id = 'printSheet';
  style.textContent = `#printSheet{display:none}
@media print{@page{size:${page[0]}mm ${page[1]}mm;margin:0}html,body{height:auto!important;overflow:visible!important;background:#fff!important}body>:not(#printSheet){display:none!important}
#printSheet{display:block;position:relative;width:${page[0]}mm;height:${page[1] - 0.2}mm;overflow:hidden;break-after:avoid}#printSheet svg{position:absolute;left:${x}pt;top:${y}pt;width:${w * scale}pt;height:${h * scale}pt}}`;
  img.innerHTML = svg.replace(/^<\?xml[^>]*>\s*/, '');
  sheet.append(style, img);
  document.body.append(sheet);
  addEventListener('afterprint', () => sheet.remove(), { once: true });
  window.print();
}
