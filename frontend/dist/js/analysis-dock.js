// A side-by-side review uses the real editor viewport, without enabling
// edits under a calculation. Floating and docked modes share the same DOM,
// worker, scope and input values. No cloning or re-running of an analysis.
import { tr } from './i18n.js';
import { icon } from './icons.js';

const usable = value => value === 'right' || value === 'bottom';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function attachAnalysisDock(ui, h, owner, state) {
  const { app, ed } = ui;
  const { dlg, back } = owner;
  const S = app.settings;
  const root = document.documentElement;
  const doc = state || app.documentState();
  const hint = tr('拖动画布平移，滚轮缩放，双击显示全部。');
  const viewport = h('div', { class:'dock-pan', role:'region', tabindex:'0', 'aria-label':hint, title:hint });
  const splitter = h('div', { class:'dock-split', role:'separator', tabindex:'0',
    'aria-label':tr('调整画布大小'), 'aria-controls':'canvasWrap' });
  const button = (name, fn, value) => h('button', { type:'button', 'aria-label':name, title:name, onclick:fn, html:icon(value) });
  const readout = h('span', { class:'dock-percent' });
  const zooms = h('div', { class:'dock-zoom' },
    button(tr('缩小'), () => zoom(.8), 'zoomOut'), readout,
    button(tr('放大'), () => zoom(1.25), 'zoomIn'), button(tr('适合窗口'), fit, 'fit'));
  const view = h('div', { class:'dock-view', hidden:true }, viewport, zooms, splitter);
  const right = button(tr('停靠在右侧'), () => change('right'), 'sidebar');
  const bottom = button(tr('停靠在底部'), () => change('bottom'), 'sidebar');
  bottom.className = 'dock-bottom';
  const actions = h('div', { class:'dock-actions' }, right, bottom);
  dlg.classList.add('dockable');
  dlg.querySelector('h2').after(actions);
  dlg.append(view);

  let side = '', previous, boundary, selected = null, markers, pan, resizing, atomPick,linked;
  const active = () => side && owner === ui.modal && app.documentCurrent(doc) && !ui.editLocked;
  const horizontal = () => side === 'right';
  const extent = () => horizontal() ? innerWidth : innerHeight;
  const defaultSize = () => horizontal() ? .38 : .36;
  const sizeKey = () => horizontal() ? 'analysisCanvasWidth' : 'analysisCanvasHeight';
  const syncZoom = () => { readout.textContent = Math.round(ed.zoom * 100) + '%'; };

  function zoom(factor, anchor) {
    if (!active()) return;
    ed.zoomBy(factor, anchor);
    syncZoom();
  }
  function fit() {
    if (!active()) return;
    selected = null;
    markers?.remove();
    ed.fit(24);
    syncZoom();
  }
  function frame() {
    if (!active()) return;
    if (selected) ed.fitBounds(selected, 34, ed.comfortableZoom() * 2);
    else ed.fit(24);
    syncZoom();
  }
  const worksheet = dlg.querySelector('.lab-reaction .lab-view');
  function arrange(value) {
    if (!side) return;
    const width = horizontal(), total = extent();
    // Keep both panes reachable at the minimum Windows client size, and
    // adapt to narrower browser previews without losing the return control.
    const lo = Math.round(Math.min(total * .27, width ? 230 : 144));
    const hi = Math.max(lo, Math.round(Math.min(total * .68, total - (width ? 610 : 325))));
    const saved = S[sizeKey()];
    const ratio = Number.isFinite(saved) ? saved : defaultSize();
    boundary = clamp(Math.round(value ?? ratio * total), lo, hi);
    root.style.setProperty('--analysis-cut', boundary + 'px');
    // On short screens give the table just enough room for a few complete
    // rows. Never override a split that the user explicitly resized.
    if (worksheet && !width && value == null && !Number.isFinite(saved)) {
      const required = tableFit();
      if (required>0) {
        boundary = Math.max(lo, boundary-required);
        root.style.setProperty('--analysis-cut', boundary + 'px');
      }
    }
    splitter.setAttribute('aria-orientation', width ? 'vertical' : 'horizontal');
    for (const [key, n] of Object.entries({min:lo,max:hi,now:boundary})) {
      splitter.setAttribute('aria-value'+key, String(Math.round(n * 100 / total)));
    }
    frame();
  }
  function tableFit() {
    const table=worksheet.querySelector('table');
    if(!table||!table.tHead)return 0;
    const rows=table.tBodies[0].rows.length;
    if(!rows)return 0;
    const space=worksheet.clientHeight-table.tHead.offsetHeight;
    // A 29px input must remain clickable even at the minimum window size.
    const count=Math.min(4,rows);
    return Math.max(0, count*45-space);
  }
  function updateTable(){
    if(!worksheet)return;
    const table=worksheet.querySelector('table'),rows=table?.tBodies[0]?.rows.length;
    if(!rows)return;
    const bottom=side==='bottom';
    const available=worksheet.clientHeight-table.tHead.offsetHeight;
    const thumb=bottom?clamp(Math.floor(available/Math.min(rows,Math.max(4,Math.floor(available/58))))-13,27,64):64;
    worksheet.style.setProperty('--thumb',thumb+'px');
    worksheet.style.scrollPaddingTop=table.tHead.offsetHeight+'px';
    scrollCue();
  }
  function scrollCue(){
    worksheet.classList.toggle('more-below',worksheet.scrollTop+worksheet.clientHeight<worksheet.scrollHeight-1);
  }
  const resizeTable=worksheet&&new ResizeObserver(updateTable);
  if(worksheet){
    resizeTable.observe(worksheet);
    worksheet.addEventListener('scroll',scrollCue);
  }
  function remember() {
    S[sizeKey()] = boundary / extent();
    app.saveSettings();
  }
  function labels() {
    for (const [direction, control, name] of [['right',right,tr('停靠在右侧')],['bottom',bottom,tr('停靠在底部')]]) {
      control.title = side === direction ? tr('还原为浮动窗口') : name;
      control.setAttribute('aria-label', control.title);
      control.setAttribute('aria-pressed', String(side === direction));
    }
  }
  function leave() {
    if (!side) return;
    side = '';
    pan = resizing = selected = null;
    markers?.remove();
    markers = null;
    delete root.dataset.analysisDock;
    root.style.removeProperty('--analysis-cut');
    back.classList.remove('in-dock');
    view.hidden = true;
    if (app.documentCurrent(doc, false)) {
      ed.zoom = previous.zoom;
      Object.assign(ed.pan, previous.pan);
      ed.updateTransform();
      ed.renderOverlay();
    }
    labels();
  }
  function change(next, save = true) {
    if (owner !== ui.modal || owner.busy || ui.editLocked) return;
    if (side === next) leave();
    else {
      if (!side) previous = { zoom:ed.zoom, pan:{...ed.pan} };
      side = next;
      root.dataset.analysisDock = side;
      back.classList.add('in-dock');
      view.hidden = false;
      labels();
      arrange();
      if(linked)locate(linked,[],false);
    }
    if (save) {
      S.analysisDock = side;
      app.saveSettings();
    }
  }
  // Locating a result while docked is temporary. Keep the user's original
  // selection as the scope of the result, including reaction coefficients.
  function locate(atoms, bonds, focus=true) {
    if (!active()) return false;
    const ids = [...new Set(atoms)].filter(id => ed.doc.atoms.has(id));
    if (!ids.length) { if(!focus)markers?.remove(); return true; }
    const points = ids.map(id => ed.doc.atoms.get(id));
    if(focus)selected = ed.doc.atomBox(ids);
    const r = ed.bl * .28;
    const lines = [];
    for (const id of bonds || []) {
      const b = ed.doc.bonds.get(id), a = ed.doc.atoms.get(b?.a), c = ed.doc.atoms.get(b?.b);
      if (a && c) lines.push(`M${a.x} ${a.y}L${c.x} ${c.y}`);
    }
    for (const a of points) lines.push(`M${a.x} ${a.y}h0.001`);
    markers?.remove();
    markers = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    markers.setAttribute('d', lines.join(''));
    markers.setAttribute('stroke-width', String(r * 2));
    markers.setAttribute('class', 'dock-mark');
    ed.viewport.insertBefore(markers, ed.sceneLayer);
    if(focus)frame();
    return true;
  }

  const move = (x,y) => {
    ed.pan.x = x; ed.pan.y = y;
    ed.updateTransform(); ed.renderOverlay();
  };
  viewport.addEventListener('wheel', e => {
    if (!active() || !e.deltaY) return;
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1.15 : 1/1.15, {x:e.clientX,y:e.clientY});
  }, {passive:false});
  viewport.ondblclick = fit;
  viewport.onpointerdown = e => {
    if (!active() || e.button !== 0 || pan) return;
    viewport.setPointerCapture(e.pointerId);
    pan = { id:e.pointerId, x:e.clientX-ed.pan.x, y:e.clientY-ed.pan.y, startX:e.clientX,startY:e.clientY };
  };
  viewport.onpointermove = e => {
    if (pan?.id === e.pointerId && active()) {
      if(Math.hypot(e.clientX-pan.startX,e.clientY-pan.startY)>3)pan.moved=true;
      if(!atomPick||pan.moved)move(e.clientX-pan.x,e.clientY-pan.y);
    }
  };
  viewport.onpointerup=e=>{
    if(!active()||!atomPick||pan?.id!==e.pointerId||pan.moved||owner.busy||e.button!==0)return;
    const hit=ed.hitTest(ed.eventDoc(e),{atomsOnly:true});
    if(hit?.type==='atom')atomPick(hit.id);
  };
  viewport.onlostpointercapture = () => { pan = null; };
  viewport.onkeydown = e => {
    if (!active() || e.ctrlKey || e.altKey || e.metaKey) return;
    if (['+','=','-'].includes(e.key)) zoom(e.key === '-' ? .8 : 1.25);
    else if (e.key === 'Home' || e.key === '0') fit();
    else if (e.key.startsWith('Arrow')) move(ed.pan.x + ({ArrowLeft:24,ArrowRight:-24}[e.key] || 0),
      ed.pan.y + ({ArrowUp:24,ArrowDown:-24}[e.key] || 0));
    else return;
    e.preventDefault(); e.stopPropagation();
  };

  splitter.onpointerdown = e => {
    if (!active() || e.button !== 0) return;
    splitter.setPointerCapture(e.pointerId);
    resizing = {id:e.pointerId, start:boundary};
  };
  splitter.onpointermove = e => {
    if (resizing?.id === e.pointerId) arrange(horizontal() ? e.clientX : e.clientY);
  };
  splitter.onpointercancel = () => {
    if (resizing) arrange(resizing.start);
    resizing = null;
  };
  splitter.onlostpointercapture = () => {
    if (resizing && active()) remember();
    resizing = null;
  };
  splitter.ondblclick = () => { arrange(defaultSize() * extent()); remember(); };
  splitter.onkeydown = e => {
    if (!active()) return;
    const dirs = horizontal() ? {ArrowLeft:-16,ArrowRight:16} : {ArrowUp:-16,ArrowDown:16};
    if (e.key === 'Home') arrange(defaultSize() * extent());
    else if (dirs[e.key]) arrange(boundary + dirs[e.key]);
    else return;
    remember(); e.preventDefault(); e.stopPropagation();
  };
  const resize = () => arrange();
  window.addEventListener('resize', resize);
  const close = owner.onClose;
  owner.onClose = () => {
    resizeTable?.disconnect();
    worksheet?.removeEventListener('scroll',scrollCue);
    window.removeEventListener('resize', resize);
    try { leave(); } finally { close?.(); }
  };
  if (usable(S.analysisDock)) change(S.analysisDock, false);
  // A thumbnail click reveals the canvas for this review only. Only the two
  // dock buttons are an explicit choice for later analysis windows.
  return { locate, link(ids,fn){
    linked=ids.slice();
    atomPick=fn;
    locate(linked,[],false);
  }, contentChanged() { if(worksheet){arrange();updateTable();} }, showCanvas() { if (!side) change('bottom', false); } };
}
