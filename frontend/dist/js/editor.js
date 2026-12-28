import { MIN_ZOOM, MAX_ZOOM, rememberView, previousView, hasPreviousView } from './view-zoom.js';
import {sweepSelection,bulkSweep,sweeping,moveSweep} from './selection-sweep.js';
import {activateArrow,suggestArrow,markArrowAdjustment,reverseBend} from './arrow-intent.js';
import {visibleObjects} from './object-guards.js';
import {implicitCarbon,selectionDeletion} from './cut-integrity.js';
import { planChain, chainNumber, chainLabels, recallChain, chainLength, rememberChain } from './chain-path.js';
import { resetPivot, canPlacePivot, chosenPivot, rotationCentre, pivotMode, beginPivot, movePivot, endPivot, pivotInk } from './rotation-pivot.js';
import { guardPivotTurn, noteTurn } from './drawing-orientation.js';
import { chairPlacement } from './ring-draft.js';
import { stamp, templateInk, placementGuide } from './template-ink.js';
import { availableSites, shareSite, SiteError } from './template-site.js';
import { captureStereoTransform, allowStereoTransform } from './stereo-transform-guard.js';
import { activeBranch, branchGuard, rejectBranch } from './branch-edit.js';
import { tr, quoted, listSep, clauseSep } from './i18n.js';
// Interactive canvas: view transform, hit testing, tools, selection and
// direct-manipulation editing.

import { buildScene, doublePlacement, arrowControl, arrowGeometry, labelShown, annotDirection, exitParam, segHitsBox } from './render.js';
import { MAX_ATOM_CHARGE } from './elements.js';
import { MAX_ATOM_LABEL, editTextValue } from './model.js';
import { mirrorWedge } from './cdx-details.js';
import { hitCandidates, inkDistance, inBondGap, eraserTargets, CACHE_ATOM_COUNT, Cells } from './hit-index.js';
import { automaticBond, bondAngle, blockedBond, canExtend, sproutConflict, straightConnection, axisOccupied } from './bond-placement.js';
import { drawSvgLayer, itemsToSvg } from './svgout.js';
import { analyze } from './chem.js';
import { v, DEG, snapAngle, pointSegDist, PX_PER_PT, normAngle, inBox, clamp } from './util.js';
import {
  newBondAngles, ringAt, ringOnBond, ringOnAtom, polygonThrough,
  tplOnEmpty, tplAlongDirection, tplOnBond, tplFusion, tplAtomPlain, freeDirection, MERGE_TOL, circumradius, defaultRingStart,
} from './layout.js';
import { applyLabel, labelEditText } from './io.js';
import { resolveAbbr } from './abbrev.js';
import { takeFreePlace } from './label-ends.js';
import { replaceElement } from './element-edit.js';
import { startLabelEdit } from './label-editor.js';
import { labelRoom } from './label-places.js';
import { metrics } from './styles.js';
import { atomsBox, alignUnits, distributeUnits } from './arrange.js';
import { alignmentUnits } from './rigid-units.js';
import { guideSource, snapMove, guideMarkup } from './smart-guides.js';
import { stepSelection } from './reaction-arrange.js';
import { DraftingAids, gridStep } from './drafting-aids.js';
import { escapeHtml } from './util.js';
import { nameStale } from './identity.js';
import {captionLinks} from './caption-links.js';
import { reflowTransformedNames } from './name-layout.js';
import { captionEditor } from './caption-editor.js';
import { transformTilt } from './perspective.js';
import { beginTilt, canTilt, dragTilt, endTilt, setTiltMode } from './perspective-edit.js';
import { normalizeTextRuns } from './text-runs.js';
import { atomKey, bondKey } from './hotkeys.js';
import { graphicDistance, graphicPoints, transformGraphic, MAX_BRACKET_TEXT } from './graphics.js';
import {
  OBJECT_TOOLS, picksObjects, beginObject, dragObject, finishObject, hoverObject, clickRing,
  handleAt, handleOrigin, dragHandle, handlesSvg, beginScale, dragScale, expandGroups,
} from './graphic-tools.js';

import { screenInk } from './appearance.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const ACCENT = '#1f6fc5';
const WARN = '#d4540f';

export const BOND_TOOLS = {
  single: { order: 1, stereo: '' }, double: { order: 2, stereo: '' }, triple: { order: 3, stereo: '' },
  dative: { order: 9, stereo: '' },
  wedge: { order: 1, stereo: 'wedge' }, hashw: { order: 1, stereo: 'hashw' }, hash: { order: 1, stereo: 'hash' },
  wavy: { order: 1, stereo: 'wavy' }, bold: { order: 1, stereo: 'bold' }, dash: { order: 1, stereo: 'dash' },
  either: { order: 2, stereo: 'either' }, // a double bond of unknown cis / trans (crossed)
};

function el(tag, attrs = {}) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, val] of Object.entries(attrs)) e.setAttribute(k, val);
  return e;
}

// drags that change the drawing as they go: one undo step, dropped by Esc
const EDITING_DRAGS = ['rotate', 'arrowHandle', 'handle', 'scale', 'moveSel', 'moveAtom', 'moveFrag'];
// These drags are a function of the current point and the initial state.
// Painting, erasing and incremental paths must not be replayed as modifiers change.
const POINT_DRAGS = new Set([...EDITING_DRAGS, 'bondDraw','chain','tpl','arrowDraw','rubber','pivot','tilt','object','link','crosshair','rulerGuide']);

export class Editor {
  constructor(app, host) {
    this.app = app;
    this.host = host;
    this.zoom = 2;
    this.pan = { x: 0, y: 0 };
    this.tool = { kind: 'bond', variant: 'single' };
    this.sel = { atoms: new Set(), bonds: new Set(), texts: new Set(), arrows: new Set(), graphics: new Set() };
    this.hover = null;
    this.drag = null;
    this.preview = null;
    this.mouseDoc = null;
    this.spaceDown = false;
    this.editing = null;
    this.renderPending = false;
    this.overlayPending = false;
    this.scene = null;
    this.onSelectionChange = null;
    this.onViewChange = null;
    this.onHoverChange = null;

    this.svg = el('svg', { class: 'canvas-svg', tabindex: '-1' });
    this.viewport = el('g');
    this.bgLayer = el('g', { class: 'layer-bg' });
    this.sceneLayer = el('g', { class: 'layer-scene' });
    this.overLayer = el('g', { class: 'layer-over' });
    this.screenLayer = el('g', { class: 'layer-screen' });
    this.viewport.append(this.bgLayer, this.sceneLayer, this.overLayer);
    this.guideLayer = el('g', { class: 'layer-guides', 'pointer-events':'none', 'aria-hidden':'true',
      stroke:'#486e92', 'stroke-width':'1.15', 'stroke-linecap':'round', opacity:'.82', fill:'none' });
    this.svg.append(this.guideLayer, this.viewport, this.screenLayer);
    this.aids = new DraftingAids(this,el);
    host.append(this.svg);

    this.bindEvents();
    new ResizeObserver(() => { this.updateTransform(); this.renderOverlay(); }).observe(host);
  }

  get doc() { return this.drag?.kind==='tilt' && this.drag.draft || this.app.doc; }
  get history() { return this.app.history; }
  get style() { return this.doc.style; }
  get bl() { return this.doc.style.bondLength; }
  // px per pt on screen
  get zpx() { return this.zoom * PX_PER_PT; }

  // ---------------------------------------------------------------- view
  updateTransform() {
    this.viewport.setAttribute('transform', `translate(${this.pan.x} ${this.pan.y}) scale(${this.zpx})`);
    this.editing?.position?.();
    this.onViewChange?.();
    if (!this.drag && !this.editing && this.cursor && this.mouseDoc) this.refreshPointer();
  }

  toDoc(sx, sy) { return { x: (sx - this.pan.x) / this.zpx, y: (sy - this.pan.y) / this.zpx }; }
  toScreen(p) { return { x: p.x * this.zpx + this.pan.x, y: p.y * this.zpx + this.pan.y }; }

  eventDoc(e) {
    const r = this.svg.getBoundingClientRect();
    return this.toDoc(e.clientX - r.left, e.clientY - r.top);
  }

  // The canvas extends underneath the floating inspector. Automatic placement
  // uses the unobscured full-height area; pointer coordinates remain unchanged.
  viewRectScreen(inspecting = false) {
    const r = this.svg.getBoundingClientRect();
    const card = document.getElementById('inspectorFloat');
    // The first fit or paste can precede the properties refresh. Measure the
    // space that will remain after selection, without changing the saved dock
    // or showing a blank inspector, even if this operation is rolled back.
    const measure = inspecting && card?.classList.contains('canvas-idle');
    if (measure) card.classList.remove('canvas-idle');
    let panel;
    try { panel = card?.getBoundingClientRect(); }
    finally { if (measure) card.classList.add('canvas-idle'); }
    const width = panel?.width > 0 && panel.right>r.left+1 && panel.left<r.right-1 && panel.bottom > r.top && panel.top < r.bottom
      ? Math.max(1, Math.min(r.width, panel.left - r.left - 12)) : r.width;
    return { width, height: r.height };
  }

  hasPreviousView() { return hasPreviousView(this); }
  previousView() { previousView(this); }

  setZoom(z, anchor = null, wheel = false, manual = false) {
    z = clamp(z, MIN_ZOOM, MAX_ZOOM);
    const r = this.viewRectScreen();
    const a = anchor || { x: r.width / 2, y: r.height / 2 };
    const d = this.toDoc(a.x, a.y);
    rememberView(this,r,z,a.x-d.x*z*PX_PER_PT,a.y-d.y*z*PX_PER_PT,wheel);
    if (manual && this.app.tabs?.active) this.app.tabs.active.manualZoom=z;
    this.zoom = z;
    this.pan.x = a.x - d.x * this.zpx;
    this.pan.y = a.y - d.y * this.zpx;
    this.updateTransform();
    this.renderOverlay();
  }

  zoomBy(f, anchor) { this.setZoom(this.zoom * f, anchor); }

  // comfortable default: a bond about 36 px on screen
  comfortableZoom() { return clamp(36 / (this.bl * PX_PER_PT), 0.5, 8); }

  centerOn(p, r = this.viewRectScreen()) {
    this.pan.x = r.width / 2 - p.x * this.zpx;
    this.pan.y = r.height / 2 - p.y * this.zpx;
    this.updateTransform();
  }

  // A newly opened tab or embedded object may need one frame for layout.
  // Defer the automatic fit only while the same view is still untouched.
  afterInitialLayout(fn) {
    const { doc, docEpoch } = this.app;
    const { zoom, pan: { x, y } } = this;
    requestAnimationFrame(() => {
      if (this.app.doc !== doc || this.app.docEpoch !== docEpoch || this.app.ui.editLocked ||
          this.zoom !== zoom || this.pan.x !== x || this.pan.y !== y || this.drag || this.editing) return;
      fn();
    });
  }

  fit(padding = 40, remember = true) {
    const sc = this.currentScene();
    this.fitBounds(sc.bbox,padding,this.comfortableZoom()*1.6,remember);
  }

  // Include drawn labels, rotated text and arrows, with space for the
  // rotation handle. This changes only the view, never the drawing or undo.
  fitSelection() {
    if (!this.hasSelection()) return;
    const b=this.frameBox(this.currentScene());
    if (b) this.fitBounds(b,48,this.comfortableZoom()*3);
  }

  fitBounds(b,padding,maximum,remember = true) {
    const r = this.viewRectScreen(!!b && (this.doc.atoms.size > 0 || this.hasSelection()));
    if (!r.width || !r.height) return;
    // A blank drawing (including a fully hidden one) also has a view
    // the user can return to. Record it before resetting the origin.
    let next=this.comfortableZoom(), p={x:0,y:0};
    if (b) {
      const w = Math.max(b.x2 - b.x1, this.bl * 2), h = Math.max(b.y2 - b.y1, this.bl * 2);
      const z = Math.min((r.width - 2 * padding) / (w * PX_PER_PT), (r.height - 2 * padding) / (h * PX_PER_PT));
      next=clamp(Math.min(z,maximum), MIN_ZOOM, MAX_ZOOM);
      p={x:(b.x1+b.x2)/2, y:(b.y1+b.y2)/2};
    }
    if(remember)rememberView(this,r,next,r.width/2-p.x*next*PX_PER_PT,r.height/2-p.y*next*PX_PER_PT);
    this.zoom=next;
    this.centerOn(p, r);
    this.renderOverlay();
  }

  viewCenterDoc(r = this.viewRectScreen()) {
    return this.toDoc(r.width / 2, r.height / 2);
  }

  // visible part of the drawing (doc units), inset by `marginPx` screen pixels
  viewRectDoc(marginPx = 0, r = this.viewRectScreen()) {
    if (!r.width || !r.height) return null;
    const a = this.toDoc(marginPx, marginPx), b = this.toDoc(r.width - marginPx, r.height - marginPx);
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  }

  // scroll (or zoom out, if it does not fit) so that box b is in view
  revealBox(b, marginPx = 24, r = this.viewRectScreen()) {
    if (!b || !r.width || !r.height) return;
    const w = (b.x2 - b.x1) * this.zpx, h = (b.y2 - b.y1) * this.zpx;
    if (w > r.width - 2 * marginPx || h > r.height - 2 * marginPx) {
      const z = Math.min((r.width - 2 * marginPx) / Math.max(1e-6, (b.x2 - b.x1) * PX_PER_PT), (r.height - 2 * marginPx) / Math.max(1e-6, (b.y2 - b.y1) * PX_PER_PT));
      this.zoom = clamp(Math.min(z, this.zoom), MIN_ZOOM, MAX_ZOOM);
      this.centerOn({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }, r);
      this.renderOverlay();
      return;
    }
    const p = this.toScreen({ x: b.x1, y: b.y1 }), q = this.toScreen({ x: b.x2, y: b.y2 });
    let dx = 0, dy = 0;
    if (p.x < marginPx) dx = marginPx - p.x; else if (q.x > r.width - marginPx) dx = r.width - marginPx - q.x;
    if (p.y < marginPx) dy = marginPx - p.y; else if (q.y > r.height - marginPx) dy = r.height - marginPx - q.y;
    if (!dx && !dy) return;
    this.pan.x += dx; this.pan.y += dy;
    this.updateTransform();
    this.renderOverlay();
  }

  // ---------------------------------------------------------------- render
  requestRender() {
    if (this.renderPending) return;
    this.renderPending = true;
    requestAnimationFrame(() => { this.renderPending = false; this.render(); });
  }

  requestOverlay() {
    if (this.overlayPending || this.renderPending) return;
    this.overlayPending = true;
    requestAnimationFrame(() => { this.overlayPending = false; this.renderOverlay(); });
  }

  render() {
    const opts = {};
    if (this.editing?.type === 'atom') opts.hideLabel = this.editing.id;
    if (this.editing?.type === 'text') opts.hideText = this.editing.id;
    const ready=this.statusScene;
    this.statusScene=null;
    this.scene = this.drag?.kind==='tilt' && this.drag.scene ||
      (!this.drag&&!this.editing&&ready?.doc===this.doc&&ready.version===this.doc.version&&ready.layout===this.layoutKey()
        ? ready : this.sceneAfterMove(opts));
    this.pendingMove=null;
    this.scene.layout=this.editing||this.drag?.kind==='tilt'?null:this.layoutKey();
    this.scene.doc = this.doc;
    this.scene.version = this.doc.version;
    const settings = this.app.settings;
    const darkPaper = settings?.darkMode === true && settings.whiteCanvas !== true;
    drawSvgLayer(this.sceneLayer, this.scene.items, darkPaper ? screenInk : null);
    this.omittedLabels='';
    this.renderOverlay();
  }

  // scene matching the document as it is now (the drawn one may lag a frame behind)
  layoutKey() { return JSON.stringify([this.doc.settings,this.doc.style]); }

  // A move can reuse ink for disconnected compounds. Expand changed
  // atoms to their entire connected components: even a short displacement
  // can change double-bond offsets, bridges and nearby label positions.
  movedGeometry(ids) {
    const doc=this.doc;
    if(doc.atoms.size>=CACHE_ATOM_COUNT&&!doc.graphics.size&&!doc.settings.showStereo&&!this.editing){
      const candidates=[this.statusScene,this.scene];
      const prior=candidates.find(s=>s?.doc===doc&&s.version===doc.version&&s.layout);
      if(prior)this.pendingMove={prior,ids:new Set(),version:doc.version};
      const move=this.pendingMove;
      if(move&&move.prior.doc===doc&&move.version===doc.version){
        for(const id of ids)move.ids.add(id);
        move.version++;
      }else this.pendingMove=null;
    }else this.pendingMove=null;
    doc.touchGeometry();
  }

  sceneAfterMove(options={}) {
    if(this.history.hidden)return buildScene(this.doc,{...options,only:visibleObjects(this)});
    const doc=this.doc,move=this.pendingMove;
    if(!move||move.prior.doc!==doc||move.version!==doc.version||move.prior.layout!==this.layoutKey()||
        this.editing||doc.graphics.size||move.ids.size*3>doc.atoms.size)return buildScene(doc,options);
    const changed=new Set();
    for(const id of move.ids){
      if(changed.has(id))continue;
      for(const a of doc.fragmentOf(id))changed.add(a);
      if(changed.size*3>doc.atoms.size)return buildScene(doc,options);
    }
    return buildScene(doc,{...options,moving:{changed,prior:move.prior}});
  }

  // The status bar measures the complete picture immediately after commit.
  // Reuse this exact revision for the upcoming frame, never for a preview.
  measuredScene() {
    if(this.doc.atoms.size<CACHE_ATOM_COUNT||this.drag||this.editing||this.history.pending)return this.currentScene();
    const doc=this.doc,version=doc.version,layout=this.layoutKey();
    if(this.scene?.doc===doc&&this.scene.version===version)return this.scene;
    if(this.statusScene?.doc===doc&&this.statusScene.version===version&&this.statusScene.layout===layout)return this.statusScene;
    return this.statusScene=Object.assign(this.sceneAfterMove(),{doc,version,layout});
  }
  currentScene() {
    const sc = this.scene;
    if (sc && sc.doc === this.doc && sc.version === this.doc.version) return sc;
    return buildScene(this.doc,{only:visibleObjects(this)});
  }

  renderOverlay() {
    if (!this.scene) return;
    // Suppress only the old label ink while the overlay shows the
    // projected terminal hydrogens. Rebuild once per target change.
    const projected=this.preview?.chainLabels;
    if(projected||this.omittedLabels) {
      const ids=projected?[...projected.keys()]:[], key=ids.join(',');
      if(key!==this.omittedLabels) {
        const skip=new Set(ids.flatMap(id=>this.scene.labels.get(id)?.items??[]));
        const items=skip.size?this.scene.items.filter(it=>!skip.has(it)):this.scene.items;
        const dark=this.app.settings.darkMode&&!this.app.settings.whiteCanvas;
        drawSvgLayer(this.sceneLayer,items,dark?screenInk:null);
        this.omittedLabels=key;
      }
    }
    const o = [];
    const z = this.zpx;
    const doc = this.doc;
    const an = analyze(doc);
    const bl = this.bl;
    const px = (n) => n / z; // screen px → doc units
    // valence warnings
    for (const [id, rec] of an.info) {
      if (!rec.err||this.history.hidden?.atoms?.includes(id)) continue;
      const a = doc.atoms.get(id);
      const L = this.scene.labels.get(id);
      if (L && !L.hidden && L.box) {
        const b = L.box;
        o.push(`<rect x="${b.x1 - px(2)}" y="${b.y1 - px(2)}" width="${b.x2 - b.x1 + px(4)}" height="${b.y2 - b.y1 + px(4)}" rx="${px(2)}" fill="none" stroke="${WARN}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`);
      } else {
        o.push(`<circle cx="${a.x}" cy="${a.y}" r="${bl * 0.22}" fill="none" stroke="${WARN}" stroke-width="1.2" stroke-dasharray="3 2" vector-effect="non-scaling-stroke"/>`);
      }
    }
    // selection: whole structures are shown by the selection frame alone (one
    // frame, no tint on every atom); atoms and bonds of a part get the tint,
    // and so does everything when something not selected lies in the frame
    const selFill = 'rgba(31,111,197,0.22)';
    const live=sweeping(this.drag)&&this.drag.moved;
    const picked=live?sweepSelection(this,this.drag,this.drag.alt):this.sel;
    if(live)o.push(`<g class="sweep-preview" data-atoms="${picked.atoms.size}" data-bonds="${picked.bonds.size}" data-texts="${picked.texts.size}" data-arrows="${picked.arrows.size}" data-graphics="${picked.graphics.size}">`);
    const whole = this.selectionFramed() ? this.selectionView().whole : null;
    if(live&&picked.atoms.size+picked.bonds.size>180)o.push(bulkSweep(this,picked));
    else {
      for (const bid of picked.bonds) {
        const b = doc.bonds.get(bid); if (!b) continue;
        if (whole && whole.has(b.a) && whole.has(b.b)) continue;
        const [A, B] = this.bondLine(b);
        o.push(this.bondHighlight(b,A,B,selFill,0.3,.22));
      }
      for (const aid of picked.atoms) {
        const a = doc.atoms.get(aid); if (!a) continue;
        if (whole && whole.has(aid)) continue;
        o.push(`<circle cx="${a.x}" cy="${a.y}" r="${Math.min(px(11),Math.max(bl * 0.2, px(5)))}" fill="${selFill}"/>`);
      }
    }
    for (const tid of picked.texts) {
      const g = this.scene.textGeom.get(tid); if (!g) continue;
      const b = g.box;
      o.push(`<rect x="${b.x1 - px(3)}" y="${b.y1 - px(3)}" width="${b.x2 - b.x1 + px(6)}" height="${b.y2 - b.y1 + px(6)}" fill="${selFill}" stroke="${ACCENT}" stroke-width="1" vector-effect="non-scaling-stroke"/>`);
    }
    for (const rid of picked.arrows) {
      const r = doc.arrows.get(rid); if (!r) continue;
      o.push(this.arrowPathSvg(r, selFill, Math.max(bl * 0.3, px(8))));
      if(live)continue;
      const radius=Math.min(px(4.5),Math.max(px(1.5),Math.hypot(r.x2-r.x1,r.y2-r.y1)*.24));
      for (const p of [{ x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 }]) o.push(`<circle cx="${p.x}" cy="${p.y}" r="${radius}" fill="#fff" stroke="${ACCENT}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`);
      if (r.kind === 'curved' || r.kind === 'fishhook') {
        const c = arrowControl(r);
        const mid = { x: 0.25 * r.x1 + 0.5 * c.x + 0.25 * r.x2, y: 0.25 * r.y1 + 0.5 * c.y + 0.25 * r.y2 };
        o.push(`<rect x="${mid.x - px(4)}" y="${mid.y - px(4)}" width="${px(8)}" height="${px(8)}" fill="${ACCENT}" stroke="#fff" stroke-width="1" vector-effect="non-scaling-stroke"/>`);
      }
    }
    for (const gid of picked.graphics) o.push(this.graphicGlow(gid, selFill, Math.max(bl * 0.3, px(8)), true));
    if(live)o.push('</g>');
    const linked=captionLinks(this);
    // hover
    const h = this.hover;
    const overCentre=h&&!this.drag&&this.cursor?.altKey&&this.mouseDoc&&canPlacePivot(this)&&
      v.dist(this.mouseDoc,rotationCentre(this,this.selectionBox()))*this.zpx<=7;
    if (h && !this.drag && !this.pivotMode && !overCentre) {
      const hov = 'rgba(31,111,197,0.35)';
      if (h.type === 'atom') {
        const a = doc.atoms.get(h.id);
        const label=this.scene.labels.get(h.id), box=label && !label.hidden && label.box;
        if (box && (box.y2-box.y1)*z>44) {
          o.push(`<rect x="${box.x1-px(4)}" y="${box.y1-px(4)}" width="${box.x2-box.x1+px(8)}" height="${box.y2-box.y1+px(8)}" rx="${px(4)}" fill="rgba(31,111,197,0.06)" stroke="${ACCENT}" stroke-width="1.3" vector-effect="non-scaling-stroke"/>`);
        } else if (a) o.push(`<circle cx="${a.x}" cy="${a.y}" r="${Math.min(px(13),Math.max(bl * 0.26, px(7)))}" fill="rgba(31,111,197,0.12)" stroke="${ACCENT}" stroke-width="1.4" vector-effect="non-scaling-stroke"/>`);
      } else if (h.type === 'bond') {
        const b = doc.bonds.get(h.id);
        if (b) {
          const [A, B] = this.bondLine(b);
          o.push(this.bondHighlight(b,A,B,hov,.26,.35));
        }
      } else if (h.type === 'text'&&!linked) {
        const g = this.scene.textGeom.get(h.id);
        if (g) o.push(`<rect x="${g.box.x1 - px(3)}" y="${g.box.y1 - px(3)}" width="${g.box.x2 - g.box.x1 + px(6)}" height="${g.box.y2 - g.box.y1 + px(6)}" fill="none" stroke="${ACCENT}" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`);
      } else if (h.type === 'arrow') {
        const r = doc.arrows.get(h.id);
        if (r) o.push(this.arrowPathSvg(r, hov, Math.max(bl * 0.24, px(7))));
      } else if (h.type === 'graphic') o.push(this.graphicGlow(h.id, hov, Math.max(bl * 0.24, px(7))));
    }
    // import checks of the selected structures: the atoms they concern
    // (guessed N–H, atoms of dropped S-groups)
    if (doc.checks.size && this.hasSelection()) {
      const seen = new Set();
      for (const id of this.selectedAtomIds()) {
        const c = doc.atoms.get(id)?.chk;
        if (c == null || seen.has(c)) continue;
        seen.add(c);
        const ck = doc.checks.get(c);
        if (!ck || ck.done) continue;
        for (const fid of ck.focus) {
          const a = doc.atoms.get(fid);
          if (a && a.chk === c) o.push(`<circle cx="${a.x}" cy="${a.y}" r="${Math.max(bl * 0.42, px(10))}" fill="none" stroke="${WARN}" stroke-width="1.6" stroke-dasharray="4 2.5" vector-effect="non-scaling-stroke"/>`);
        }
      }
    }
    if(linked)o.push(linked);
    // generated names whose structure has changed since (or is gone): a
    // dashed underline, on screen only (see identity.js nameStale)
    for (const t of doc.texts.values()) {
      if (!t.gen || (this.editing?.type === 'text' && this.editing.id === t.id)) continue;
      const g = this.scene.textGeom.get(t.id);
      if (!g || !nameStale(doc, t)) continue;
      const y = g.box.y2 + px(2.5);
      o.push(`<line class="name-stale" x1="${g.box.x1}" y1="${y}" x2="${g.box.x2}" y2="${y}" stroke="${WARN}" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>`);
    }
    // molecule records the selection belongs to: outline + name
    // (drawn in screen space by renderScreenOverlay: fixed-size crisp label)
    this.recOutlines = this.hasSelection() && doc.records.size && !this.drag ? this.recordOutlines() : null;
    // previews
    if (this.preview) o.push(this.previewSvg(this.preview));
    // atom numbers
    // (MOL order, as in an exported file: for NMR assignments). Each number
    // sits in the widest free angle around its atom, outside the atom's label,
    // away from ring interiors and from the atom's R/S label.
    const cip = doc.settings.showStereo ? this.app.stereoLabels : null;
    const groups = doc.stereoGroupLabels();
    const rings = (doc.settings.showAtomNumbers || doc.settings.showStereo || groups.size) ? analyze(doc).rings : null;
    const stDir = new Map();
    for (const aid of cip?.atoms.keys() || []) if (doc.atoms.has(aid)) stDir.set(aid, annotDirection(doc, aid, rings, null));
    for (const aid of groups.keys()) if (!stDir.has(aid)) stDir.set(aid, annotDirection(doc, aid, rings, null));
    if (doc.settings.showAtomNumbers) {
      const sc = this.scene || this.currentScene();
      let i = 1;
      for (const a of doc.atoms.values()) {
        const d = annotDirection(doc, a.id, rings, stDir.get(a.id));
        const L = sc?.labels?.get(a.id);
        let r = bl * 0.3;
        if (L && !L.hidden && L.box) {
          const ex = (lo, hi, p0, dv) => (dv > 1e-6 ? (hi - p0) / dv : dv < -1e-6 ? (lo - p0) / dv : Infinity);
          r = Math.max(r, Math.min(ex(L.box.x1, L.box.x2, a.x, d.x), ex(L.box.y1, L.box.y2, a.y, d.y)) + px(7));
        }
        o.push(`<text x="${a.x + d.x * r}" y="${a.y + d.y * r + px(3.5)}" font-size="${px(10)}" text-anchor="middle" fill="#5d6a77" font-family="Segoe UI, sans-serif">${i++}</text>`);
      }
    }
    if (cip || groups.size) {
      for (const [aid, dir] of stDir) {
        const a = doc.atoms.get(aid), group = groups.get(aid);
        const lab = [cip?.atoms.get(aid), group].filter(Boolean).join(' ');
        let r = bl * 0.42;
        if (group) {
          const box = (this.scene || this.currentScene())?.labels?.get(aid)?.box;
          const rx = box ? Math.max(a.x - box.x1, box.x2 - a.x) : 0;
          const ry = box ? Math.max(a.y - box.y1, box.y2 - a.y) : 0;
          r = Math.max(r, Math.abs(dir.x) * (rx + px(3.1 * lab.length)) + Math.abs(dir.y) * (ry + px(6)) + px(3));
        }
        o.push(`<text x="${a.x + dir.x * r}" y="${a.y + dir.y * r + px(4)}" font-size="${px(11)}" text-anchor="middle" fill="#8a3ffc" font-style="italic" font-family="Segoe UI, sans-serif">${escapeHtml(lab)}</text>`);
      }
      for (const [bid, lab] of cip?.bonds || []) {
        const b = doc.bonds.get(bid); if (!b) continue;
        const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
        const m = v.mid(A, B), n = v.perp(v.norm(v.sub(B, A)));
        o.push(`<text x="${m.x + n.x * bl * 0.45}" y="${m.y + n.y * bl * 0.45 + px(4)}" font-size="${px(11)}" text-anchor="middle" fill="#8a3ffc" font-style="italic" font-family="Segoe UI, sans-serif">${lab}</text>`);
      }
    }
    this.overLayer.innerHTML = o.join('');
    this.renderScreenOverlay();
  }

  // the selection gets a frame (with the rotation handle): more than one object, select tool
  selectionFramed() {
    return this.tool.kind === 'select' && this.hasSelection() && this.drag?.kind !== 'rubber' && this.drag?.kind !== 'lasso' &&
      (!!activeBranch(this)||this.sel.atoms.size + this.sel.texts.size + this.sel.arrows.size + this.sel.graphics.size > 1 ||
        this.sel.texts.size===1 && !this.editing && [...this.sel.texts].some(id=>{
          const t=this.doc.texts.get(id);
          return t && !t.gen && !t.arrowAnchor;
        }));
  }

  // What the overlay shows of the selection, kept while the drawing and the
  // selection stay as they are: the frame (around labels too) and the atoms
  // shown by it alone (null: every selected atom gets its tint).
  selectionView() {
    const s = this.sel, doc = this.doc;
    const sig = (set) => { let n = 0, sum = 0, x = 0; for (const id of set) { n++; sum += id; x = (x ^ Math.imul(id, 2654435761)) >>> 0; } return `${n}.${sum}.${x}`; };
    const key = `${doc.version}|${sig(s.atoms)}|${sig(s.bonds)}|${sig(s.texts)}|${sig(s.arrows)}|${sig(s.graphics)}`;
    const v = this._selView;
    if (v && v.key === key && v.scene === this.scene) return v;
    const box = this.frameBox();
    let whole = this.wholeSelectedAtoms(), parts=null;
    // Leave unselected reagents and annotations between molecules outside
    // the pick area. Keep a single shared set of transform handles.
    if(box&&whole.size===s.atoms.size&&whole.size>1&&!s.texts.size&&!s.graphics.size&&!s.arrows.size){
      const groups=doc.fragments(s.atoms);
      if(groups.length>=2&&groups.length<=24){
        parts=groups.map(ids=>atomsBox(doc,this.scene,ids));
        if(parts.some(b=>!b))parts=null;
      }
    }
    if(box&&this.othersInside(box)&&(!parts||parts.length>8||parts.some(b=>this.othersInside(b))))whole=null;
    this._selView = { key, scene: this.scene, box, whole, parts, canTilt:canTilt(this) };
    return this._selView;
  }

  // the box around the selection with atom labels and text as drawn
  frameBox(scene=this.scene) {
    const atoms = [...this.selectedAtomIds()];
    let box = atoms.length && scene ? atomsBox(this.doc, scene, atoms) : null;
    const base = this.selectionBox(scene);
    if (!box) return base;
    if (base) box = { x1: Math.min(box.x1, base.x1), y1: Math.min(box.y1, base.y1), x2: Math.max(box.x2, base.x2), y2: Math.max(box.y2, base.y2) };
    return box;
  }

  // a point (screen) on the frame drawn round the selection or inside it
  inSelectionFrame(sp) {
    if (!this.selectionFramed()) return false;
    const {box,parts} = this.selectionView();
    if(!box)return false;
    const pad=12;
    return (parts||[box]).some(bb=>{
      const a=this.toScreen({x:bb.x1,y:bb.y1}),b=this.toScreen({x:bb.x2,y:bb.y2});
      return sp.x>=a.x-pad&&sp.x<=b.x+pad&&sp.y>=a.y-pad&&sp.y<=b.y+pad;
    });
  }

  // something not selected (an atom, a text, an arrow) lies in the box
  othersInside(b) {
    const doc = this.doc, sel = this.selectedAtomIds();
    const hit = (x1, y1, x2, y2) => x2 >= b.x1 && x1 <= b.x2 && y2 >= b.y1 && y1 <= b.y2;
    for (const a of doc.atoms.values()) if (!sel.has(a.id) && hit(a.x, a.y, a.x, a.y)) return true;
    for (const [tid, g] of this.scene?.textGeom || []) if (!this.sel.texts.has(tid) && g.box && hit(g.box.x1, g.box.y1, g.box.x2, g.box.y2)) return true;
    for (const r of doc.arrows.values()) if (!this.sel.arrows.has(r.id) && hit(Math.min(r.x1, r.x2), Math.min(r.y1, r.y2), Math.max(r.x1, r.x2), Math.max(r.y1, r.y2))) return true;
    for (const g of doc.graphics.values()) if (!this.sel.graphics.has(g.id) && graphicPoints(g).some((p) => hit(p.x, p.y, p.x, p.y))) return true;
    return false;
  }

  // selected atoms whose whole structure is selected (no bond leads from them
  // to an atom left out)
  wholeSelectedAtoms() {
    const doc = this.doc, sel = this.sel.atoms;
    const adj = new Map();
    const partial = [];
    for (const b of doc.bonds.values()) {
      const ia = sel.has(b.a), ib = sel.has(b.b);
      if (ia && ib) {
        if (!adj.has(b.a)) adj.set(b.a, []);
        if (!adj.has(b.b)) adj.set(b.b, []);
        adj.get(b.a).push(b.b); adj.get(b.b).push(b.a);
      } else if (ia) partial.push(b.a);
      else if (ib) partial.push(b.b);
    }
    const out = new Set(sel);
    const stack = partial.filter((id) => out.delete(id));
    while (stack.length) {
      const id = stack.pop();
      for (const n of adj.get(id) || []) if (out.delete(n)) stack.push(n);
    }
    return out;
  }

  // molecule records the selection touches: drawn box (doc units) and name –
  // only where it tells something the frame does not: a record of several
  // structures (a salt), or one that needs checking
  recordOutlines() {
    const doc = this.doc;
    const recs = new Set();
    for (const id of this.selectedAtomIds()) {
      const r = doc.atoms.get(id)?.rec;
      if (r != null && doc.records.has(r)) recs.add(r);
    }
    if (recs.size > 6) return null; // a selection over many records: outlines would only clutter
    const out = [];
    for (const r of recs) {
      const frags = doc.recordFragments(r);
      if (!frags.length) continue;
      const box = atomsBox(doc, this.scene, frags.flat());
      if (!box) continue;
      const name = doc.records.get(r).name || tr('未命名记录');
      // a structure that also holds atoms of other records: exported as this one only
      const others = [...new Set(doc.mixedRecords(frags.flat()).flatMap((m) => m.others))];
      const also = others.length ? tr(' · 需核对：还连着{0}{1}', others.slice(0, 2).map((o) => quoted((doc.records.get(o).name || tr('未命名记录')).slice(0, 20))).join(listSep()), others.length > 2 ? tr(' 等') : '') : '';
      if (frags.length < 2 && !also) continue; // the name is in the panel on the right
      out.push({ box, label: (name.length > 40 ? name.slice(0, 39) + '…' : name) + (frags.length > 1 ? tr(' · {0} 个结构', frags.length) : '') + also, warn: !!also });
    }
    return out;
  }

  // ---------------------------------------------------------------- align / distribute
  layoutUnitsOfSelection() {
    return alignmentUnits(this.doc, this.currentScene(), { atoms: this.selectedAtomIds(), texts: this.sel.texts, arrows: this.sel.arrows, graphics: this.sel.graphics });
  }

  alignSelection(mode) {
    const units = this.layoutUnitsOfSelection();
    if (units.length < 2) { this.app.ui?.toast(tr('至少选中两个对象'), 'err'); return; }
    this.begin();
    if (alignUnits(this.doc, units, mode)) this.doc.touch(); // already aligned: no undo step
    this.commit();
  }

  distributeSelection(axis) {
    const units = this.layoutUnitsOfSelection();
    if (units.length < 3) { this.app.ui?.toast(tr('等距分布至少要选中三个对象'), 'err'); return; }
    this.begin();
    if (distributeUnits(this.doc, units, axis)) this.doc.touch();
    this.commit();
  }

  arrowPathSvg(r, stroke, w) {
    if (r.kind === 'curved' || r.kind === 'fishhook') {
      const c = arrowControl(r);
      return `<path d="M${r.x1} ${r.y1} Q${c.x} ${c.y} ${r.x2} ${r.y2}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
    }
    return `<line x1="${r.x1}" y1="${r.y1}" x2="${r.x2}" y2="${r.y2}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
  }

  // the outline (and area) of a drawing object, for selection and hover
  graphicGlow(id, stroke, w, selected = false) {
    const g = this.scene?.graphicGeom.get(id);
    if (!g?.box) return '';
    const d = (pts) => pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(2)} ${q.y.toFixed(2)}`).join('');
    const area = g.area && `<path d="${d(g.area)}Z" fill="${selected ? 'rgba(31,111,197,0.16)' : 'rgba(31,111,197,0.12)'}"/>`;
    return (area || '') + `<path d="${g.lines.map(d).join('')}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  bondHighlight(b,A,B,color,weight,opacity) {
    const z=this.zpx, geom=this.scene.bondGeom.get(b.id), ink=geom?.items;
    if (ink?.length && (geom.cutBands || this.doc.styleOf(b).bondLength*z>68)) {
      const halo=ink.map(it=>({...it,w:(it.w||0)+7/z,cap:geom.cutBands?'butt':it.cap}));
      return `<g class="bond-halo" opacity="${opacity}">${itemsToSvg(halo,()=>ACCENT)}</g>`;
    }
    return `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="${color}" stroke-width="${Math.max(this.bl*weight,8/z)}" stroke-linecap="round"/>`;
  }

  previewSvg(p) {
    const o = [];
    if (p.svg) o.push(p.svg);
    if(p.chainLabels)for(const label of p.chainLabels.values())
      if(label?.items.length)o.push(itemsToSvg(label.items,()=>p.blocked?WARN:ACCENT));
    if (p.pen) o.push(`<polyline points="${p.pen.map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(' ')}" fill="none" stroke="rgba(31,111,197,0.75)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`);
    const w = 1.6;
    const col = p.blocked ? WARN : 'rgba(31,111,197,0.75)';
    const line = (a, b) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    if (p.lines) for (const [a, b] of p.lines) o.push(line(a, b));
    if (p.bond) o.push(this.previewBondSvg(p.bond, col, line, p.target,p.chainLabels));
    if (p.dots) for (const d of p.dots) o.push(`<circle cx="${d.x}" cy="${d.y}" r="${3 / this.zpx}" fill="${col}"/>`);
    if (p.target) {
      const c=p.blocked?WARN:ACCENT,pad=3/this.zpx;
      const L=this.previewLabel(p.target.id,p.chainLabels),box=L&&!L.hidden&&L.box;
      if(box)o.push(`<rect x="${box.x1-pad}" y="${box.y1-pad}" width="${box.x2-box.x1+2*pad}" height="${box.y2-box.y1+2*pad}" rx="${pad}" fill="none" stroke="${c}" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`);
      else o.push(`<circle cx="${p.target.x}" cy="${p.target.y}" r="${Math.min(15/this.zpx,Math.max(6/this.zpx,this.bl * 0.28))}" fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke"/>`);
    }
    if (p.label) {
      if(p.label.measure){
        const {at,width}=p.label;
        const dark=this.app.settings.darkMode&&!this.app.settings.whiteCanvas;
        o.push(`<rect x="${at.x-7/this.zpx}" y="${at.y-15/this.zpx}" width="${width/this.zpx}" height="${22/this.zpx}" rx="${5/this.zpx}" fill="${p.blocked?(dark?'#ffd7b8':'#943902'):(dark?'#e9edf1':'#26323e')}" fill-opacity=".94"/>`);
        o.push(`<text x="${at.x}" y="${at.y}" font-size="${12/this.zpx}" fill="${dark?'#1e2a37':'#fff'}" font-family="Segoe UI, sans-serif" font-weight="500" style="white-space:pre">${p.label.text}</text>`);
      }else o.push(`<text x="${p.label.at.x}" y="${p.label.at.y}" font-size="${12 / this.zpx}" fill="${ACCENT}" font-family="Segoe UI, sans-serif" font-weight="600">${p.label.text}</text>`);
    }
    return o.join('');
  }

  // The displayed label can differ from the committed drawing while
  // a drag adds a bond and changes the number of implicit hydrogens.
  previewLabel(id,projected) {
    return projected?.has(id)?projected.get(id):this.scene.labels.get(id);
  }

  previewSegment(a,b,from,to,projected) {
    const start=exitParam(a,b,this.previewLabel(from,projected));
    const end=1-exitParam(b,a,this.previewLabel(to,projected));
    if(end-start<.02)return null;
    return [start===0?a:v.lerp(a,b,start),end===1?b:v.lerp(a,b,end)];
  }

  previewBondSvg(bd, col, line, target, projected) {
    const clip=this.previewSegment(bd.a,bd.b,bd.a.id,bd.b.id??target?.id,projected);
    if(!clip)return '';
    const [a,b]=clip,{sp}=bd;
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    if (!(L > 0)) return '';
    const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy, ny = ux;
    const off = (q, k) => ({ x: q.x + nx * k, y: q.y + ny * k });
    const at = (s) => ({ x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s });
    const pts = (list) => list.map((q) => `${q.x},${q.y}`).join(' ');
    if (bd.order === 9) {
      const head = Math.min(bd.bl * 0.23, L * 0.4), back = at(1 - head / L);
      return line(a, b) + line(off(back, head * 0.42), b) + line(off(back, -head * 0.42), b);
    }
    // (filled shapes at least a few screen pixels wide, as the lines are)
    const half = Math.max(bd.bold / 2, 2.2 / this.zpx);
    const st = bd.stereo || '';
    if (bd.order === 2 && st === 'either') return line(off(a, sp / 2), off(b, -sp / 2)) + line(off(a, -sp / 2), off(b, sp / 2));
    if (bd.order === 2) return line(off(a, sp / 2), off(b, sp / 2)) + line(off(a, -sp / 2), off(b, -sp / 2));
    if (bd.order === 3) return line(a, b) + line(off(a, sp), off(b, sp)) + line(off(a, -sp), off(b, -sp));
    if (st === 'wedge') return `<polygon points="${pts([a, off(b, half), off(b, -half)])}" fill="${col}" stroke="${col}" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    if (st === 'hashw' || st === 'hash') {
      const n = Math.max(3, Math.round(L / Math.max(bd.hash, 3.5 / this.zpx)));
      const o = [];
      for (let i = st === 'hashw' ? 1 : 0; i <= n; i++) {
        const q = at(i / n), h = st === 'hashw' ? half * (i / n) : half;
        o.push(line(off(q, h), off(q, -h)));
      }
      return o.join('');
    }
    if (st === 'wavy') {
      const waves = Math.max(4, Math.round(L / (bd.bl * 0.14))), amp = Math.max(bd.bl * 0.065, 2 / this.zpx), steps = waves * 8;
      const q = [];
      for (let i = 0; i <= steps; i++) { const s = i / steps; q.push(off(at(s), Math.sin(s * waves * Math.PI) * amp)); }
      return `<polyline points="${pts(q)}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    }
    if (st === 'bold') return `<polygon points="${pts([off(a, half), off(b, half), off(b, -half), off(a, -half)])}" fill="${col}"/>`;
    // (dashes as long as the drawn ones: the dash pattern of a non-scaling stroke is in screen pixels)
    if (st === 'dash') return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="1.6" stroke-dasharray="${(bd.bl * 0.11 * this.zpx).toFixed(2)} ${(bd.bl * 0.08 * this.zpx).toFixed(2)}" vector-effect="non-scaling-stroke"/>`;
    return line(a, b);
  }

  // the preview of the bond the current tool draws from a to b (the bond
  // tool's type; other tools draw single bonds); aid: the atom whose
  // structure's style it takes
  bondPreview(a, b, aid = null) {
    const t = this.tool.kind === 'bond' ? BOND_TOOLS[this.tool.variant] || BOND_TOOLS.single : BOND_TOOLS.single;
    const atom = aid != null ? this.doc.atoms.get(aid) : null;
    const s = atom ? this.doc.styleOf(atom) : this.doc.style;
    return { a, b, order: t.order, stereo: t.stereo, bl: s.bondLength, sp: (s.bondSpacing / 100) * s.bondLength, bold: s.boldWidth, hash: s.hashSpacing };
  }

  renderScreenOverlay() {
    this.aids.render();
    const guides=guideMarkup(this.drag?.guides,this.drag?.placement,this.pan,this.zpx);
    if (guides || this.guideLayer.firstChild) this.guideLayer.innerHTML=guides;
    const o = [];
    // record names: HTML labels in the UI font under each outline (the
    // rotation handle sits above the selection)
    const tags = [];
    for (const { box, label, warn } of this.recOutlines || []) {
      const a = this.toScreen({ x: box.x1, y: box.y1 }), b = this.toScreen({ x: box.x2, y: box.y2 });
      const pad = 10;
      o.push(`<rect x="${a.x - pad}" y="${a.y - pad}" width="${b.x - a.x + 2 * pad}" height="${b.y - a.y + 2 * pad}" rx="6" fill="none" stroke="${warn ? '#d4540f' : '#7b8794'}" stroke-width="1" stroke-dasharray="2 3"/>`);
      tags.push(`<span class="rec-tag${warn ? ' warn' : ''}" style="left:${Math.round(a.x - pad)}px;top:${Math.round(b.y + pad + 2)}px">${escapeHtml(label)}</span>`);
    }
    if (!this.recTags) { this.recTags = document.createElement('div'); this.recTags.className = 'rec-tags'; this.host.append(this.recTags); }
    const html = tags.join('');
    if (this.recTags.innerHTML !== html) this.recTags.innerHTML = html;
    if (this.drag?.kind === 'rubber') {
      const a = this.toScreen(this.drag.start), b = this.toScreen(this.drag.cur);
      o.push(`<rect x="${Math.min(a.x, b.x)}" y="${Math.min(a.y, b.y)}" width="${Math.abs(a.x - b.x)}" height="${Math.abs(a.y - b.y)}" fill="rgba(31,111,197,0.08)" stroke="${ACCENT}" stroke-width="1" stroke-dasharray="4 3"/>`);
    }
    if (this.drag?.kind === 'lasso' && this.drag.pts.length > 1) {
      const pts = this.drag.pts.map((q) => this.toScreen(q)).map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
      o.push(`<polygon points="${pts}" fill="rgba(31,111,197,0.07)" stroke="${ACCENT}" stroke-width="1.2" stroke-dasharray="4 3" stroke-linejoin="round" fill-rule="evenodd"/>`);
    }
    this.tiltHandle=null;
    this.scaleHandle=null;
    if(!sweeping(this.drag))o.push(handlesSvg(this));
    if (this.selectionFramed()) {
      const side=activeBranch(this);
      if(side){
        const p=this.toScreen(this.doc.atoms.get(side.pivot));
        o.push(`<circle class="branch-pivot" cx="${p.x}" cy="${p.y}" r="4.5" fill="none" stroke="${ACCENT}" stroke-width="1.3"/>`);
      }
      const bb = this.selectionView().box;
      if(this.drag?.kind==='rotate'&&this.drag.moved){
        // Keep the ink unobstructed and the centre visible during the turn.
        // The handles return at the new bounding box on release.
        this.rotHandle=null;
        if(!side)o.push(pivotInk(this,bb));
      } else if (bb) {
        const a = this.toScreen({ x: bb.x1, y: bb.y1 }), b = this.toScreen({ x: bb.x2, y: bb.y2 });
        const pad = 8;
        const parts=this.selectionView().parts;
        for(const part of parts||[bb]){
          const l=this.toScreen({x:part.x1,y:part.y1}),r=this.toScreen({x:part.x2,y:part.y2});
          o.push(`<rect class="selection-frame" x="${l.x-pad}" y="${l.y-pad}" width="${r.x-l.x+2*pad}" height="${r.y-l.y+2*pad}" rx="3" fill="none" stroke="#427298" stroke-width="1" stroke-dasharray="4 3" opacity=".95"/>`);
        }
        const area=this.viewRectScreen(), below=a.y-pad-22<12 && b.y+pad+22<=area.height-11;
        const mid=(a.x+b.x)/2;
        let hx=mid;
        const edge=below ? b.y+pad : a.y-pad, hy=edge+(below ? 22 : -22);
        if(parts){
          const rail=parts.filter(s=>below?s.y2===bb.y2:s.y1===bb.y1);
          let best=Infinity;
          for(const part of rail){
            const px=this.toScreen({x:(part.x1+part.x2)/2,y:0}).x;
            if(Math.abs(px-mid)<best){hx=px;best=Math.abs(px-mid);}
          }
        }
        const turnAt=chosenPivot(this);
        if(turnAt&&v.dist(this.toScreen(turnAt),{x:hx,y:hy})<14)
          hx=hx+28<area.width-12?hx+28:hx-28;
        o.push(`<line x1="${hx}" y1="${edge}" x2="${hx}" y2="${hy}" stroke="${ACCENT}" stroke-width="1"/>`);
        o.push(`<circle class="rot-handle" cx="${hx}" cy="${hy}" r="6.5" fill="#fff" stroke="${ACCENT}" stroke-width="1.6"/>`);
        o.push(`<path d="M${hx - 3} ${hy - 1.2} a3.2 3.2 0 1 1 1.2 3.4" fill="none" stroke="${ACCENT}" stroke-width="1.2"/>`);
        this.rotHandle = { x: hx, y: hy };
        if(!side)o.push(pivotInk(this,bb));
        const gx = b.x + pad, gy = b.y + pad;
        this.scaleHandle = { x: gx, y: gy };
        o.push(`<g class="scale-handle"><title>${escapeHtml(tr('拖动按比例缩放；Shift：字号和线宽不变，Alt：不取整'))}</title><rect x="${gx - 5}" y="${gy - 5}" width="10" height="10" rx="1.5" fill="#fff" stroke="${ACCENT}" stroke-width="1.6"/></g>`);
        if (this.selectionView().canTilt) {
          const right=Math.min(Math.max(hx+28,b.x+pad-7),area.width-11);
          const tx=right>=hx+23 ? right : Math.max(11,Math.min(area.width-11,hx-28));
          const ty=hy<12 ? Math.min(area.height-12,b.y+pad+22) : hy;
          const tiltEdge=below || hy<12 ? b.y+pad : a.y-pad;
          this.tiltHandle={x:tx,y:ty};
          const active=this.tiltMode || this.drag?.kind==='tilt' || this.hoverTilt;
          const stroke=active ? '#fff' : '#3f566c';
          o.push(`<line x1="${tx}" y1="${tiltEdge}" x2="${tx}" y2="${ty}" stroke="#59738a" stroke-width="1"/>`);
          o.push(`<g class="tilt-handle" transform="translate(${tx} ${ty})"><title>${escapeHtml(tr('拖动调整结构透视'))}</title><circle r="9" fill="${active?'#354b60':'#fff'}" stroke="#4d647b" stroke-width="1.3"/><path d="M-5 2 L-2 -4 L4 -3 L5 3 Z M-5 2 L5 3" stroke="${stroke}" stroke-width="1.35" fill="none" stroke-linejoin="round"/><path d="M-5 2 L5 3" stroke="${stroke}" stroke-width="2.1"/></g>`);
          if (this.drag?.kind==='tilt' && this.drag.moved) {
            const label=Math.round(this.drag.angle||0)+'°';
            const left=Math.max(4,Math.min(area.width-49,tx+62<=area.width ? tx+14 : tx-58));
            o.push(`<g class="tilt-readout" transform="translate(${left} ${ty})"><rect x="0" y="-11" width="44" height="22" rx="5" fill="#253440"/><text x="22" y="4.2" text-anchor="middle" font-size="12" font-family="Arial" fill="white">${label}</text></g>`);
          }
        }
      } else this.rotHandle = null;
    } else this.rotHandle = null;
    this.screenLayer.innerHTML = o.join('');
  }

  // ---------------------------------------------------------------- hit testing
  // the two ends of a bond as drawn (one of CH2CH2O may start at its oxygen)
  bondLine(b,doc=this.doc,scene=this.scene) {
    const g = b.ends && scene?.bondGeom.get(b.id);
    return g ? [g.a, g.b] : [doc.atoms.get(b.a), doc.atoms.get(b.b)];
  }

  hitTest(p, opts = {}) {
    const doc = opts.targets ?? this.doc;
    const scene = opts.targets ? opts.targets.scene : this.scene;
    const bl = this.bl;
    // At overview scale even a few pixels can cross several structures.
    // Limit the nominal 8 px atom radius to half a bond. Visible labels
    // and explicit geometry-based merge radii are still tested separately.
    const z = Math.max(this.zpx,16/bl);
    const rA = opts.radius ?? Math.min(14/z,Math.max(bl * 0.3, 8 / z));
    const pad=Math.min(1,5/z);
    let best = null, bd = Infinity;
    const candidates=opts.targets ? opts.targets.index : hitCandidates(this),hidden=this.history.hidden;
    for (const a of candidates?.atoms.at(p,rA)??doc.atoms.values()) {
      if (hidden?.atoms?.includes(a.id)||opts.excludeAtoms?.has(a.id)) continue;
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      let hit = d < rA;
      const L = scene?.labels.get(a.id);
      if (!hit && L && !L.hidden && L.box) hit = inBox(p, { x1: L.box.x1 - pad, y1: L.box.y1 - pad, x2: L.box.x2 + pad, y2: L.box.y2 + pad });
      if (hit && d < bd) { bd = d; best = { type: 'atom', id: a.id }; }
    }
    // At fit-to-window zoom the 8 px atom radius can cover a short
    // C–O or C=O line. Use the centre of its *visible* portion, while
    // keeping actual atom positions, labels and atoms-only snaps intact.
    const ink=opts.targets || (scene?.doc===doc && scene.version===doc.version) ? scene?.bondGeom : null;
    let nearGap=false;
    if(best && !opts.atomsOnly && bd>Math.min(bl*.16,3/z)){
      const printed=id=>{
        const label=scene?.labels.get(id);
        return label?.box&&!label.hidden&&inBox(p,label.box);
      };
      if(!printed(best.id)){
        let middle=null,dist=Math.min(4/z,bd*.65);
        for(const bid of doc.bondIdsOf(best.id)){
          if(hidden?.bonds?.includes(bid))continue;
          const b=doc.bonds.get(bid);
          if(opts.excludeAtoms?.has(b.a)||opts.excludeAtoms?.has(b.b)||printed(b.a===best.id?b.b:b.a))continue;
          const r=pointSegDist(p,...this.bondLine(b,doc,scene)),geom=ink?.get(bid),main=geom?.main;
          if(inBondGap(geom,p)){nearGap=true;continue;}
          const t=main&&main.t1>main.t0 ? (r.t-main.t0)/(main.t1-main.t0) : r.t;
          let d=t>.31&&t<.69 ? r.d : Infinity;
          // At low zoom an eraser aimed directly at a painted line should
          // cut that line, not the whole junction. Keep the atom core,
          // printed labels, and all drawing/snap tools unchanged.
          if(this.tool?.kind==='erase' && bd>4/z && t>.12 && t<.88 && geom &&
              inkDistance(geom,p,.6/z)<=.6/z) d=Math.min(d,r.d);
          // Treat each stub of a split rear bond as a visible target.
          // Parallel strokes can also have their own clipped endpoints.
          if(geom&&(geom.cutBands || ((b.order===2||b.order===3)&&r.t>.1&&r.t<.9))){
            for(const it of geom.items){
              if(it.t!=='line')continue;
              const h=pointSegDist(p,{x:it.x1,y:it.y1},{x:it.x2,y:it.y2});
              if(h.t>.31&&h.t<.69&&h.d<2/z+(it.w||0)/2)d=Math.min(d,h.d);
            }
          }
          if(d<dist){dist=d;middle={type:'bond',id:bid,t:r.t};}
        }
        if(middle)return middle;
      }
    }
    // At small scales a rear atom's pick radius can extend across a cut.
    // Keep it as a fallback unless the user is pointing at the crossing.
    if (best && !nearGap) return best;
    if (nearGap) bd=Math.min(4/z,bd*.65);
    if (!opts.atomsOnly) {
      const rB = Math.min(10/z,Math.max(bl * 0.17, 6 / z));
      for (const b of candidates?.bonds.at(p,rB)??doc.bonds.values()) {
        if (hidden?.bonds?.includes(b.id))continue;
        if (opts.excludeAtoms && (opts.excludeAtoms.has(b.a) || opts.excludeAtoms.has(b.b))) continue;
        const [A, B] = this.bondLine(b,doc,scene);
        const r = pointSegDist(p, A, B);
        const gap=Math.min(.08,6/z/(Math.hypot(B.x-A.x,B.y-A.y)||1));
        const geom=ink?.get(b.id);
        if(nearGap && !geom?.overpass && !geom?.cutBands)continue;
        const axis=r.t>gap && r.t<1-gap && r.d<rB && !inBondGap(geom,p);
        // Prefer actual ink at a crossing, including the outer rail of a
        // double bond or the broad end of a wedge. In a cut only the
        // remaining stubs can be picked, never the imaginary centreline.
        const painted=geom && (!axis || geom.overpass) ? inkDistance(geom,p,5/z) : Infinity;
        const distance=Math.min(axis?r.d:Infinity,painted<5/z?painted:Infinity);
        if (distance<bd) { bd=distance; best={type:'bond',id:b.id,t:r.t}; }
      }
      if (best) return best;
      const rR = Math.max(bl * 0.2, 7 / z);
      for (const r of doc.arrows.values()) {
        if(hidden?.arrows?.includes(r.id))continue;
        let d;
        if (r.kind === 'curved' || r.kind === 'fishhook') {
          const c = arrowControl(r);
          d = Infinity;
          let prev = { x: r.x1, y: r.y1 };
          for (let i = 1; i <= 24; i++) {
            const t = i / 24;
            const q = { x: (1 - t) ** 2 * r.x1 + 2 * (1 - t) * t * c.x + t * t * r.x2, y: (1 - t) ** 2 * r.y1 + 2 * (1 - t) * t * c.y + t * t * r.y2 };
            d = Math.min(d, pointSegDist(p, prev, q).d);
            prev = q;
          }
        } else d = pointSegDist(p, { x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 }).d;
        if (d < rR && d < bd) { bd = d; best = { type: 'arrow', id: r.id }; }
      }
      if (best) return best;
      for (const t of doc.texts.values()) {
        const g = scene?.textGeom.get(t.id);
        if (g && inBox(p, { x1: g.box.x1 - 2 / z, y1: g.box.y1 - 2 / z, x2: g.box.x2 + 2 / z, y2: g.box.y2 + 2 / z })) return { type: 'text', id: t.id };
      }
      if (doc.graphics.size && (opts.graphics ?? picksObjects(this.tool))) return this.hitGraphic(p,doc,scene);
    }
    return null;
  }

  // Drawing objects give way to the structures and texts in front of them: an
  // outline counts near the line, a filled shape anywhere inside.
  hitGraphic(p,doc=this.doc,scene=this.scene) {
    const tol = Math.max(this.bl * 0.16, 6 / Math.max(this.zpx,16/this.bl));
    let best = null, bd = Infinity, bz = -Infinity, ba = Infinity;
    for (const [id, geom] of scene?.graphicGeom || []) {
      const b = geom.box;
      if (!b || p.x < b.x1 - tol || p.x > b.x2 + tol || p.y < b.y1 - tol || p.y > b.y2 + tol || !doc.graphics.has(id)) continue;
      const d = graphicDistance(geom, p);
      if (d >= tol) continue;
      const z = doc.graphics.get(id).z || 0, area = d ? 0 : (b.x2 - b.x1) * (b.y2 - b.y1);
      // the nearest outline first, then the topmost, then the smallest area
      if (z > bz || (z === bz && (area < ba - 1e-9 || (area <= ba + 1e-9 && d < bd)))) { best = id; bd = d; bz = z; ba = area; }
    }
    return best == null ? null : { type: 'graphic', id: best };
  }

  arrowHandleAt(p, only=null) {
    // Prefer the nearest handle, even when the arrow is shorter than two
    // hit discs. Leave the centre of a short shaft available for moving.
    let best=null,dist=Infinity;
    for (const rid of only==null?this.sel.arrows:[only]) {
      const r = this.doc.arrows.get(rid); if (!r) continue;
      const length=Math.hypot(r.x2-r.x1,r.y2-r.y1);
      // A handle must never reach the midpoint, even when a drag has
      // shortened the shaft to the two-pixel minimum.
      const tol=Math.min(8/this.zpx,length*.4,Math.max(1.5/this.zpx,length*.32));
      const test=(x,y,which,t)=>{
        const d=Math.hypot(p.x-x,p.y-y);
        if(d<t&&d<dist){best={id:rid,which};dist=d;}
      };
      test(r.x1,r.y1,1,tol); test(r.x2,r.y2,2,tol);
      if (only==null&&(r.kind === 'curved' || r.kind === 'fishhook')) {
        const c = arrowControl(r);
        test(.25*r.x1+.5*c.x+.25*r.x2,.25*r.y1+.5*c.y+.25*r.y2,'c',tol*1.2);
      }
    }
    return best;
  }

  // Only the pointer-up spot is an extra target, never the gap between
  // it and a snapped handle. Keep the drop outside the saved drawing.
  rememberTip(id,which,p) {
    const {doc,history}=this;
    const spot={id,which,p:{x:p.x,y:p.y},time:performance.now(),mark:history.position()};
    this.recentTip={doc,version:doc.version,spot};
    return spot;
  }
  restoreTip(spot) {
    if(!spot||performance.now()-spot.time>1500||spot.mark!==this.history.position()||
        !this.sel.arrows.has(spot.id)||!this.doc.arrows.has(spot.id))return;
    this.recentTip={doc:this.doc,version:this.doc.version,spot};
  }
  recentTipAt(p,hit) {
    const q=this.recentTip;
    if(!q)return null;
    const {id,p:drop,which,time,mark}=q.spot;
    if(q.doc!==this.doc||q.version!==this.doc.version||mark!==this.history.position()||
       !this.sel.arrows.has(id)||this.sel.arrows.size!==1||
       performance.now()-time>1500||v.dist(drop,p)*this.zpx>4){
      this.recentTip=null;return null;
    }
    // Shift constrains dragging a tip, including a second drag from
    // the last release. Never take another object's Shift-click.
    if(this.sel.atoms.size||this.sel.bonds.size||this.sel.texts.size||this.sel.graphics.size)return null;
    if(hit&&(hit.type!=='arrow'||hit.id!==id))return null;
    const r=this.doc.arrows.get(id);
    if(!r)return null;
    const offset=which===1?Math.hypot(p.x-r.x1,p.y-r.y1):Math.hypot(p.x-r.x2,p.y-r.y2);
    if(offset>Math.hypot(r.x2-r.x1,r.y2-r.y1)*.32)return null;
    return {id,which};
  }
  takeArrowHandle(p,hit) {
    const extra=this.recentTipAt(p,hit),handle=this.arrowHandleAt(p)||extra;
    if(extra&&handle.id===extra.id&&handle.which===extra.which)
      handle.previousDrop=this.recentTip.spot;
    this.recentTip=null;
    return handle;
  }

  drawnEnd(start,p,free) {
    if(free)return p;
    const ang=snapAngle(Math.atan2(p.y-start.y,p.x-start.x),15);
    const len=v.dist(start,p);
    return {x:start.x+Math.cos(ang)*len,y:start.y+Math.sin(ang)*len};
  }

  arrowProps() {
    const {variant:kind='arrow',bias}=this.tool;
    return {kind,...(bias?{bias}:{}),...(kind==='curved'||kind==='fishhook'?{curv:.35}:{})};
  }

  // ---------------------------------------------------------------- selection
  hasSelection() { return this.sel.atoms.size + this.sel.bonds.size + this.sel.texts.size + this.sel.arrows.size + this.sel.graphics.size > 0; }

  clearSelection(notify = true) {
    this.nudgeStroke=null;
    resetPivot(this);
    this.recentTip=null;
    this.branch=null;
    this.clearTiltMode();
    for (const set of Object.values(this.sel)) set.clear();
    if (notify) this.selectionChanged();
  }

  // an edit may take away more than was selected: a link goes with its atom
  dropStale() {
    for (const [kind, set] of Object.entries(this.sel)){
      const skip=this.history.hidden?.[kind]&&new Set(this.history.hidden[kind]);
      if (this.hover && kind===this.hover.type+'s' && (!this.doc[kind].has(this.hover.id) || skip?.has(this.hover.id))) {
        this.preview=null;
        this.setHover(null);
      }
      for (const id of [...set]) if (!this.doc[kind].has(id)||skip?.has(id)) set.delete(id);
    }
  }

  selectionChanged() {
    // A pending cut must notice even a selection changed back to the same IDs.
    resetPivot(this);
    this.selectionRevision=(this.selectionRevision||0)+1;
    this.branch=null;
    this.clearTiltMode();
    this.dropStale();
    this.renderOverlay();
    this.onSelectionChange?.();
  }

  selectAll(activate = false) {
    if (activate && this.tool.kind!=='select') this.setTool(this.app.selectTool());
    this.clearSelection(false);
    for (const [kind, set] of Object.entries(this.sel)) for (const id of this.doc[kind].keys()) set.add(id);
    this.selectionChanged();
  }

  selectFragment(aid, add = false) {
    if (!add) this.clearSelection(false);
    const frag = this.doc.fragmentOf(aid);
    for (const id of frag) this.sel.atoms.add(id);
    for (const b of this.doc.bondsWithin(new Set(frag))) this.sel.bonds.add(b.id);
    this.selectionChanged();
  }

  // atoms affected by the selection (atoms + bond endpoints)
  selectedAtomIds() {
    const s = new Set(this.sel.atoms);
    for (const bid of this.sel.bonds) { const b = this.doc.bonds.get(bid); if (b) { s.add(b.a); s.add(b.b); } }
    return s;
  }

  // whole fragments touched by the selection
  selectedFragments() {
    const atoms = this.selectedAtomIds();
    const seen = new Set();
    const frags = [];
    for (const a of atoms) {
      if (seen.has(a)) continue;
      const f = this.doc.fragmentOf(a);
      f.forEach((x) => seen.add(x));
      frags.push(f);
    }
    return frags;
  }

  selectionBox(scene=this.scene) {
    const pts = [];
    for (const id of this.selectedAtomIds()) { const a = this.doc.atoms.get(id); if (a) pts.push(a); }
    let box = null;
    if (pts.length) {
      box = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
      for (const p of pts) { box.x1 = Math.min(box.x1, p.x); box.y1 = Math.min(box.y1, p.y); box.x2 = Math.max(box.x2, p.x); box.y2 = Math.max(box.y2, p.y); }
    }
    const grow = (b) => { if (!box) box = { ...b }; else { box.x1 = Math.min(box.x1, b.x1); box.y1 = Math.min(box.y1, b.y1); box.x2 = Math.max(box.x2, b.x2); box.y2 = Math.max(box.y2, b.y2); } };
    for (const tid of this.sel.texts) { const g = scene?.textGeom.get(tid); if (g) grow(g.box); }
    for (const rid of this.sel.arrows) { const r = this.doc.arrows.get(rid); if (r) grow({ x1: Math.min(r.x1, r.x2), y1: Math.min(r.y1, r.y2), x2: Math.max(r.x1, r.x2), y2: Math.max(r.y1, r.y2) }); }
    for (const gid of this.sel.graphics) { const g = scene?.graphicGeom.get(gid); if (g?.box) grow(g.box); }
    return box;
  }

  selectionKeys() {
    return { atoms: [...this.selectedAtomIds()], texts: [...this.sel.texts], arrows: [...this.sel.arrows], graphics: [...this.sel.graphics] };
  }

  // ---------------------------------------------------------------- edits
  begin() { this.history.begin(); }
  commit() { const changed = this.history.commit(); this.requestRender(); return changed; }

  deleteSelection(plan = null) {
    if (!this.hasSelection()) return false;
    const doc = this.doc;
    const {selected,gone}=plan||selectionDeletion(doc,this.sel);
    this.begin();
    try {
      for (const bid of selected.bonds) doc.removeBond(bid);
      for (const aid of selected.atoms) doc.removeAtom(aid);
      for (const tid of selected.texts) if(doc.texts.delete(tid))doc.touch();
      for (const rid of selected.arrows) if(doc.arrows.delete(rid))doc.touch();
      for (const gid of selected.graphics) if(doc.graphics.delete(gid))doc.touchGeometry();
      for (const aid of gone.atoms) if(!selected.atoms.has(aid))doc.removeAtom(aid);
    } catch (e) {
      this.history.cancel(true,true);
      throw e;
    }
    if (!this.commit()) return false;
    this.clearSelection();
    return true;
  }

  // atoms left alone after deleting their bonds disappear (except labelled atoms)
  removeOrphans(candidates = null) {
    const doc = this.doc;
    for (const a of [...doc.atoms.values()]) {
      if (candidates && !candidates.has(a.id)) continue;
      if (doc.degree(a.id) === 0 && implicitCarbon(a)) doc.removeAtom(a.id);
    }
  }

  deleteItem(h) {
    const doc = this.doc;
    if (!h) return;
    this.begin();
    if (h.type === 'atom') {
      const nbrs = new Set(doc.neighbors(h.id).map((n) => n.atom.id));
      doc.removeAtom(h.id);
      this.removeOrphans(nbrs);
    } else if (h.type === 'bond') {
      const b = doc.bonds.get(h.id);
      if (b) { const ends = new Set([b.a, b.b]); doc.removeBond(h.id); this.removeOrphans(ends); }
    } else if (h.type === 'text') { doc.texts.delete(h.id); doc.touch(); }
    else if (h.type === 'arrow') { doc.arrows.delete(h.id); doc.touch(); }
    else if (h.type === 'graphic') { doc.graphics.delete(h.id); doc.touchGeometry(); }
    this.commit();
    this.hover = null;
    this.selectionChanged();
  }

  transformSelection(fn, rotation = 0, geometryOnly = false) {
    // fn(point) -> point, applied to atoms, texts (anchor) and arrows
    const doc = this.doc;
    const atoms = this.selectedAtomIds();
    if (!atoms.size && !this.sel.texts.size && !this.sel.arrows.size && !this.sel.graphics.size) return false;
    const whole = this.wholeSelectedAtoms();
    for (const id of atoms) {
      const a = doc.atoms.get(id), q = fn(a);
      if (a.tilt && whole.has(id)) a.tilt=transformTilt(a.tilt,fn);
      a.x=q.x; a.y=q.y;
    }
    for (const tid of this.sel.texts) {
      const t = doc.texts.get(tid); const g = this.scene?.textGeom.get(tid);
      if (!t || !g) continue;
      if (rotation && !t.gen && !t.arrowAnchor) {
        const anchor = fn(t);
        t.x = anchor.x; t.y = anchor.y;
        const angle = ((t.rotation || 0) + rotation) % 360;
        if (angle) t.rotation = angle; else delete t.rotation;
        continue;
      }
      const c = { x: (g.box.x1 + g.box.x2) / 2, y: (g.box.y1 + g.box.y2) / 2 };
      const q = fn(c);
      t.x += q.x - c.x; t.y += q.y - c.y;
    }
    for (const rid of this.sel.arrows) {
      const r = doc.arrows.get(rid); if (!r) continue;
      const p1 = fn({ x: r.x1, y: r.y1 }), p2 = fn({ x: r.x2, y: r.y2 });
      r.x1 = p1.x; r.y1 = p1.y; r.x2 = p2.x; r.y2 = p2.y;
    }
    for (const gid of this.sel.graphics) { const g = doc.graphics.get(gid); if (g) transformGraphic(g, fn); }
    if(geometryOnly)this.movedGeometry(atoms);else doc.touch();
    return true;
  }

  flipSelection(axis) {
    const all = !this.hasSelection();
    if (all) this.selectAll();
    const bb = this.selectionBox();
    if (!bb) return;
    const cx = (bb.x1 + bb.x2) / 2, cy = (bb.y1 + bb.y2) / 2;
    const mirror = (p) => (axis === 'h' ? { x: 2 * cx - p.x, y: p.y } : { x: p.x, y: 2 * cy - p.y }), room = labelRoom(this.doc, this.selectedAtomIds());
    const guard=captureStereoTransform(this);
    this.begin();
    this.transformSelection(mirror);
    if (room?.settle(mirror)) {
      // A reversed condensed label can change a component's span. Keep
      // the pivot of the entire selection so a second flip restores it.
      const box = this.selectionBox(buildScene(this.doc));
      const dx = cx - (box.x1 + box.x2) / 2, dy = cy - (box.y1 + box.y2) / 2;
      if (Math.hypot(dx,dy) > 1e-9) this.transformSelection(p => ({ x: p.x + dx, y: p.y + dy }), 0, true);
    }
    for (const id of this.sel.arrows) {
      const arrow = this.doc.arrows.get(id);
      if (arrow && (arrow.kind === 'curved' || arrow.kind === 'fishhook')) {
        reverseBend(arrow);
      }
    }
    // flipping in 2D inverts stereo meaning of wedges: keep configuration by swapping wedge/hash
    const inSel = this.selectedAtomIds();
    for (const bid of this.doc.bonds.keys()) {
      const b = this.doc.bonds.get(bid);
      if (!inSel.has(b.a) || !inSel.has(b.b)) continue;
      mirrorWedge(b);
      if (b.dbl === 'left') b.dbl = 'right'; else if (b.dbl === 'right') b.dbl = 'left';
    }
    if (!allowStereoTransform(this,guard)) {
      if (all) this.clearSelection();
      return;
    }
    reflowTransformedNames(this.doc, this.currentScene(), inSel);
    this.commit();
    if (all) this.clearSelection();
  }

  placePivot(on) { pivotMode(this,on); }

  acceptTurn(check) {
    if(!check)return true;
    try { check();return true; }
    catch(error){
      this.preview=null;
      this.history.cancel(true,true);
      this.requestRender();
      if(error instanceof TypeError || error instanceof ReferenceError)throw error;
      this.app.ui.toast(error.message,'info');
      return false;
    }
  }

  rotateSelection(deg) {
    const all = !this.hasSelection();
    if (all) this.selectAll();
    const bb = this.selectionBox();
    if (!bb) return;
    const branch=activeBranch(this);
    const c = rotationCentre(this,bb,branch), turn = (p) => v.rotAround(p, c, deg * DEG);
    const check=guardPivotTurn(this.doc,this.selectedAtomIds(),chosenPivot(this));
    const room = !branch && labelRoom(this.doc, this.selectedAtomIds());
    const guard=captureStereoTransform(this);
    this.begin();
    this.transformSelection(turn, deg);
    if(branch && !branchGuard(this,branch))return rejectBranch(this);
    if(room)room.settle(turn);
    if(!this.acceptTurn(check))return;
    if (!allowStereoTransform(this,guard)) {
      if (all) this.clearSelection();
      return;
    }
    reflowTransformedNames(this.doc, this.currentScene(), this.selectedAtomIds());
    if(this.commit()&&!branch)noteTurn(this.history,deg);
    if (all) this.clearSelection();
  }

  nudge(dx, dy, key = null) {
    if (!this.hasSelection() || this.history.pending) return;
    const previous=this.nudgeStroke;
    this.nudgeStroke=null;
    const continuing=key?.repeat && previous && previous.key===key.key && previous.dx===dx && previous.dy===dy &&
      this.selectionRevision===previous.selection && previous.doc===this.doc && previous.version===this.doc.version &&
      previous.mark===this.history.lastMark();
    const guard=captureStereoTransform(this,{translation:true});
    this.begin();
    this.transformSelection((p) => ({ x: p.x + dx, y: p.y + dy }),0,true);
    if(!allowStereoTransform(this,guard))return;
    const ok=this.history.commit({extendMark:continuing?previous.mark:null});
    if(ok&&key)this.nudgeStroke={key:key.key,dx,dy,doc:this.doc,version:this.doc.version,selection:this.selectionRevision,mark:this.history.lastMark()};
    this.requestRender();
  }

  // ---------------------------------------------------------------- tools
  clearTiltMode() {
    if (!this.tiltMode && !this.hoverTilt && !this.svg.classList.contains('tilting')) return;
    this.tiltMode=false; this.hoverTilt=false; this.tiltHandle=null;
    this.svg.classList.remove('tilt-ready','tilting','over-tilt');
    this.app.ui?.updateHint();
  }

  onTiltHandle(sp) {
    return this.tiltHandle && this.selectionFramed() &&
      Math.hypot(sp.x-this.tiltHandle.x,sp.y-this.tiltHandle.y)<11;
  }

  setTool(tool) {
    if (this.hover?.keyboard) this.setHover(null);
    // A press with a different tool must never roll back the preceding press.
    this.lastAtomClick = null;
    this.finishEditing(true);
    if (this.drag) this.cancelDrag();
    this.clearTiltMode();
    resetPivot(this);
    const eraserChanged=(this.tool?.kind==='erase')!==(tool.kind==='erase');
    this.tool = tool;
    this.preview = null;
    this.drag = null;
    this.svg.classList.remove('over-tip');
    this.svg.dataset.tool = tool.kind;
    // a drawing tool drops the selection; the panel follows
    const had = tool.kind !== 'select' && this.hasSelection();
    if (tool.kind !== 'select') this.clearSelection(false);
    if (eraserChanged && this.cursor && this.mouseDoc) this.refreshPointer();
    this.renderOverlay();
    if (had) this.onSelectionChange?.();
    this.app.onToolChange?.(tool);
  }

  bondLengthFor(aid) {
    if (aid == null) return this.bl;
    const a = this.doc.atoms.get(aid);
    return this.doc.styleOf(a).bondLength;
  }

  sidFor(aid) {
    if (aid == null) return undefined;
    const a = this.doc.atoms.get(aid);
    return a?.sid;
  }

  newAtom(p, props = {}, likeId = null) {
    const a = this.doc.addAtom(p.x, p.y, props);
    const sid = this.sidFor(likeId);
    if (sid) a.sid = sid;
    return a;
  }

  newBond(a, b, props, likeId = null) {
    const had = this.doc.bondBetween(a, b), bd = this.doc.addBond(a, b, props);
    if (bd && !had) takeFreePlace(this.doc, bd);
    const sid = this.sidFor(likeId ?? a);
    if (bd && sid) bd.sid = sid;
    return bd;
  }

  // bond props for the current bond tool
  bondProps() {
    const t = BOND_TOOLS[this.tool.variant] || BOND_TOOLS.single;
    return { order: t.order, stereo: t.stereo };
  }

  // click on existing bond with a bond tool (or a drag from one of its
  // atoms onto the other; clickP: where, for a wedge's narrow end)
  modifyBond(b, clickP) {
    const nb = this.bondAfterTool(b, clickP);
    this.doc.editBonds([b], () => {delete b.cdBond;Object.assign(b, nb);});
  }

  // what modifyBond makes of an existing bond, without changing it (also
  // what the preview shows of a drag onto a bonded atom)
  bondAfterTool(bond, clickP) {
    const variant = this.tool.variant || 'single';
    const t = BOND_TOOLS[variant];
    const doc = this.doc;
    const b = { a: bond.a, b: bond.b, order: bond.order, stereo: bond.stereo, dbl: bond.dbl };
    if (variant === 'single') {
      if (b.stereo) { b.stereo = ''; }
      else b.order = b.order === 1 ? 2 : b.order === 2 ? 3 : 1;
      if (b.order !== 2) b.dbl = 'auto';
    } else if (variant === 'either') {
      // crossed, or back to a plain double bond
      if (b.order === 2 && b.stereo === 'either') b.stereo = '';
      else { b.order = 2; b.stereo = 'either'; b.dbl = 'auto'; }
    } else if (variant === 'double') {
      if (b.order !== 2 || b.stereo === 'either') { b.order = 2; b.stereo = ''; b.dbl = 'auto'; }
      else {
        const pl = doublePlacement(doc, bond, analyze(doc));
        if (pl.mode === 'center') b.dbl = 'left';
        else if (pl.side === 1) b.dbl = 'right';
        else b.dbl = 'center';
      }
    } else if (variant === 'dative') {
      const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
      if (b.order === 9 || (clickP && v.dist(clickP, B) < v.dist(clickP, A))) [b.a, b.b] = [b.b, b.a];
      b.order = 9; b.stereo = ''; b.dbl = 'auto';
    } else if (variant === 'triple') {
      b.order = 3; b.stereo = ''; b.dbl = 'auto';
    } else {
      if (b.stereo === t.stereo && b.order === 1) {
        if (t.stereo === 'wedge' || t.stereo === 'hashw') { const x = b.a; b.a = b.b; b.b = x; }
        else b.stereo = '';
      } else {
        b.order = 1; b.stereo = t.stereo; b.dbl = 'auto';
        if (t.stereo === 'wedge' || t.stereo === 'hashw') {
          // narrow end at the atom nearer to the click
          const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
          if (clickP && v.dist(clickP, B) < v.dist(clickP, A)) { const x = b.a; b.a = b.b; b.b = x; }
        }
      }
    }
    return b;
  }

  addBondFromAtom(aid) {
    const props=this.bondProps(),plan=automaticBond(this,aid,props.order);
    if(!plan){
      if(!canExtend(this.doc,aid,props.order))this.app.ui?.toast(new SiteError().message,'info');
      else blockedBond(this);
      return null;
    }
    const to=plan.target??this.newAtom(plan.p,{},aid);
    return this.newBond(aid,to.id,props);
  }

  // ---------------------------------------------------------------- events
  bindEvents() {
    const s = this.svg;
    s.addEventListener('pointerdown', (e) => this.onDown(e));
    s.addEventListener('pointermove', (e) => this.onMove(e));
    s.addEventListener('pointerup', (e) => this.onUp(e));
    const cancelPointer = (e) => { if (this.drag?.pointerId === e.pointerId) this.cancelDrag(); };
    s.addEventListener('pointercancel', cancelPointer);
    s.addEventListener('lostpointercapture', cancelPointer);
    s.addEventListener('pointerleave', () => {
      s.classList.remove('over-guide','over-unit');
      if (!this.drag) this.leaveCanvas();
    });
    // Use the browser's multi-click interval. A normal Shift click can
    // already have toggled a single atom before the second click arrives.
    s.addEventListener('click', e => {
      if(e.detail===1)this.shiftSequence=this.shiftPress;
      this.shiftPress=null;
    });
    s.addEventListener('dblclick', (e) => this.onDblClick(e));
    s.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    s.addEventListener('contextmenu', (e) => { e.preventDefault(); this.app.ui?.showContextMenu(e, this.hitTest(this.eventDoc(e)), this.eventDoc(e)); });
  }

  leaveCanvas() {
    this.cursor = this.preview = this.mouseDoc = null;
    this.setHover(null);
    this.svg.classList.remove('over-sel','over-tip','over-tilt','over-guide','over-vline','over-hline','over-unit');
    this.hoverTilt = false;
    this.renderOverlay();
  }

  // Save only client coordinates. Screen positions remain valid when the
  // canvas scrolls, zooms or resizes under a stationary pointer.
  rememberPointer(e) {
    const {clientX,clientY,shiftKey,altKey,ctrlKey,metaKey}=e;
    this.cursor={clientX,clientY,shiftKey,altKey,ctrlKey,metaKey,pointerId:this.drag?.pointerId??e.pointerId};
  }

  refreshPointer(modifiers) {
    if (!this.cursor) return;
    const {clientX,clientY} = this.cursor;
    if (!this.drag && !this.svg.contains(document.elementFromPoint(clientX,clientY))) {
      this.leaveCanvas();
      return;
    }
    const {shiftKey,altKey,ctrlKey,metaKey} = modifiers || this.cursor;
    this.onMove({ ...this.cursor,shiftKey,altKey,ctrlKey,metaKey });
  }

  setHover(h) {
    const same = (h && this.hover && h.type === this.hover.type && h.id === this.hover.id &&
      !!h.keyboard === !!this.hover.keyboard) || (!h && !this.hover);
    this.hover = h;
    if (!same) this.onHoverChange?.(h);
  }

  onWheel(e) {
    e.preventDefault();
    this.rememberPointer(e);
    this.mouseDoc=this.eventDoc(e);
    const r = this.svg.getBoundingClientRect();
    const anchor = { x: e.clientX - r.left, y: e.clientY - r.top };
    const plainZoom=this.app.ui?.views?.wheel==='zoom'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey;
    if (plainZoom||e.ctrlKey||e.metaKey) {
      const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018));
      this.setZoom(this.zoom*f, anchor, true);
    } else {
      const k = e.deltaMode === 1 ? 16 : 1;
      if (e.shiftKey) this.pan.x -= e.deltaY * k;
      else { this.pan.x -= e.deltaX * k; this.pan.y -= e.deltaY * k; }
      this.updateTransform();
    }
    // Wheel events do not necessarily generate a pointermove. Keep the
    // snap target and the eventual drop in sync with the screen position.
    this.mouseDoc=this.toDoc(anchor.x,anchor.y);
    if (this.drag?.moved && (POINT_DRAGS.has(this.drag.kind)||this.drag.kind==='lasso')) this.refreshPointer(e);
    else this.renderScreenOverlay();
  }

  onDown(e) {
    if (this.drag || e.isPrimary === false) return;
    if (this.hover?.keyboard) this.setHover(null);
    this.rememberPointer(e);
    this.shiftPress=null;
    if(!e.shiftKey)this.shiftSequence=null;
    // An atom edit may consume a double press without a native dblclick.
    // Never suppress the next unrelated gesture.
    this.suppressDbl = !!this.lastPressTool && this.lastPressTool !== this.tool;
    this.lastPressTool = this.tool;
    if (this.editing) this.finishEditing(true);
    this.svg.focus({ preventScroll: true });
    const p = this.eventDoc(e);
    const r = this.svg.getBoundingClientRect();
    const sp = { x: e.clientX - r.left, y: e.clientY - r.top };
    const middle=this.app.ui?.views?.middle;
    if(e.button===1&&(middle==='fit'||middle==='sel')){
      e.preventDefault();
      if(middle==='fit'||!this.hasSelection())this.fit();else this.fitSelection();
      return;
    }
    if (e.button === 1 || (e.button === 0 && this.spaceDown)) {
      this.drag = { pointerId: e.pointerId, kind: 'pan', start: sp, pan0: { ...this.pan } };
      this.svg.setPointerCapture(e.pointerId);
      this.svg.classList.add('panning');
      return;
    }
    if (e.button !== 0) return;
    const hit = this.hitTest(p);
    const aid=this.aids.hit(sp,hit);
    if (aid) {
      if(aid.axis)this.aids.manual.start(e,aid,p,sp);
      if (aid==='units') this.aids.toggle('rulerPoints');
      if (aid==='crosshair') {
        this.svg.setPointerCapture(e.pointerId);
        this.drag={kind:'crosshair',pointerId:e.pointerId,start:p,startScreen:sp,origin:this.aids.origin,moved:false};
      }
      e.preventDefault(); return;
    }
    const lc = this.lastAtomClick;
    if (lc && lc.doc === this.doc && hit?.type === 'atom' && hit.id === lc.id && performance.now() - lc.t < 450 && Math.hypot(sp.x - lc.sp.x, sp.y - lc.sp.y) < 6) {
      // second click of a double-click: revert what the first click added (only if
      // it really changed something), then edit the label
      this.lastAtomClick = null;
      if (lc.before && this.doc.version === lc.version && this.history.lastMark() === lc.mark) this.history.revertClick(lc.before);
      this.suppressDbl = true;
      // open the editor after this press is fully handled, or the press's own
      // focus change would immediately blur (and close) it
      e.preventDefault();
      const id = hit.id;
      const owner = this.doc;
      setTimeout(() => { if (this.doc === owner && this.doc.atoms.has(id)) this.editAtomLabel(id); }, 0);
      return;
    }
    this.lastAtomClick = null;
    this.svg.setPointerCapture(e.pointerId);
    const base = { pointerId: e.pointerId, start: p, startScreen: sp, moved: false, hit, shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey };
    const t = this.tool;

    if (t.kind === 'select') {
      if (beginPivot(this,base,e))return;
      if ((this.onTiltHandle(sp) || this.tiltMode && this.inSelectionFrame(sp)) && beginTilt(this,base)) return;
      if (this.tiltMode) setTiltMode(this,false);
      if (this.rotHandle && Math.hypot(sp.x - this.rotHandle.x, sp.y - this.rotHandle.y) < 10) {
        const bb = this.selectionBox();
        const branch=activeBranch(this);
        const c=rotationCentre(this,bb,branch);
        const check=guardPivotTurn(this.doc,this.selectedAtomIds(),chosenPivot(this));
        this.drag = { ...base, kind: 'rotate', check, stereoGuard:captureStereoTransform(this), branch, center: c, a0: Math.atan2(p.y - c.y, p.x - c.x), orig: this.captureSelection() };
        return;
      }
      if ((e.ctrlKey||e.metaKey) && this.hasSelection() &&
          (hit ? this.isSelected(hit) : this.inSelectionFrame(sp))) {
        this.drag={...base,kind:'moveSel',copy:true};
        return;
      }
      if(e.shiftKey && !e.ctrlKey && !e.metaKey && ['atom','bond','arrow'].includes(hit?.type))
        this.shiftPress={...hit,epoch:this.app.docEpoch,revision:this.doc.version,initial:this.copySelection()};
      const ah = this.takeArrowHandle(p,hit);
      if (ah) { this.drag = { ...base, kind: 'arrowHandle', ...ah }; return; }
      const oh = handleAt(this, p);
      if (oh) { this.drag = { ...base, kind: 'handle', handle: oh, orig: handleOrigin(this) }; return; }
      if (this.scaleHandle && Math.hypot(sp.x - this.scaleHandle.x, sp.y - this.scaleHandle.y) < 9) { beginScale(this, base); return; }
      if (hit && this.isSelected(hit)) {
        this.drag = { ...base, kind: 'moveSel', orig: this.captureSelection() };
        return;
      }
      if (hit) {
        if (e.shiftKey) { this.toggleSelect(hit); this.drag = { ...base, kind: 'none' }; return; }
        // a member of a group brings the whole group (Alt: just itself)
        if (!e.altKey && this.selectGroupOf(hit)) { this.drag = { ...base, kind: 'moveSel', orig: this.captureSelection() }; return; }
        if (hit.type === 'atom') {
          this.clearSelection(false); this.sel.atoms.add(hit.id); this.selectionChanged();
          this.drag = { ...base, kind: 'moveAtom', id: hit.id, orig: { x: this.doc.atoms.get(hit.id).x, y: this.doc.atoms.get(hit.id).y } };
          return;
        }
        if (hit.type === 'bond') {
          // dragging a bond moves its whole structure; a click selects the bond
          const b = this.doc.bonds.get(hit.id);
          const frag = this.doc.fragmentOf(b.a);
          this.drag = { ...base, kind: 'moveFrag', bond: hit.id, frag, orig: new Map(frag.map((id) => [id, { x: this.doc.atoms.get(id).x, y: this.doc.atoms.get(id).y }])) };
          return;
        }
        this.clearSelection(false);
        if (hit.type === 'text') this.sel.texts.add(hit.id);
        if (hit.type === 'arrow') {
          this.sel.arrows.add(hit.id);
          const tip=this.arrowHandleAt(p,hit.id);
          if(tip){
            this.selectionChanged();
            this.drag={...base,kind:'arrowHandle',...tip};
            return;
          }
        }
        if (hit.type === 'graphic') {
          this.sel.graphics.add(hit.id);
          this.selectionChanged();
          // a ring fill or link is drawn from its atoms: dragging it moves them
          const g = this.doc.graphics.get(hit.id);
          if (g.kind === 'link') { this.drag = { ...base, kind: 'none' }; return; }
          if (g.kind === 'ring') {
            const frag = this.doc.fragmentOf(g.atoms[0]);
            this.drag = { ...base, kind: 'moveFrag', graphic: hit.id, frag, orig: new Map(frag.map((id) => [id, { x: this.doc.atoms.get(id).x, y: this.doc.atoms.get(id).y }])) };
            return;
          }
          this.drag = { ...base, kind: 'moveSel', orig: this.captureSelection() };
          return;
        }
        this.selectionChanged();
        this.drag = { ...base, kind: 'moveSel', orig: this.captureSelection() };
        return;
      }
      // the frame drawn round a selection, inside and on its edge, moves it
      // (a click there without moving still clears the selection)
      if (!e.shiftKey && this.inSelectionFrame(sp)) {
        this.drag = { ...base, kind: 'moveSel', fromFrame: true, orig: this.captureSelection() };
        return;
      }
      if (t.variant === 'lasso') {
        // free outline; the selection changes only when the outline is done
        // (Esc keeps the one there was)
        this.drag = { ...base, kind: 'lasso', pts: [p], add: e.shiftKey };
        return;
      }
      // Like lasso, commit only on release. Escape keeps the previous selection.
      this.drag = { ...base, kind: 'rubber', cur: p, add: e.shiftKey };
      return;
    }

    if (t.kind === 'erase') {
      const targets=eraserTargets(this);
      this.begin();
      this.drag = { ...base, kind: 'erase', targets };
      if (hit) { this.eraseHit(hit); this.render(); }
      return;
    }

    if (t.kind === 'bond' || t.kind === 'atom') {
      if (hit && hit.type === 'bond' && t.kind === 'bond') { this.drag = { ...base, kind: 'bondClick', bond: hit.id }; return; }
      const from = hit && hit.type === 'atom' ? hit.id : null;
      this.drag = { ...base, kind: 'bondDraw', from };
      return;
    }
    if (t.kind === 'chain') {
      const from = hit && hit.type === 'atom' ? hit.id : null;
      this.drag = { ...base, kind: 'chain', from, snake:e.ctrlKey||e.metaKey };
      if (recallChain(this.history,this.drag,e)||(from==null&&!this.drag.snake)) {
        this.preview=this.chainPreview(this.drag,p,e);
        this.requestOverlay();
      }
      return;
    }
    if (t.kind === 'ring' || t.kind === 'tpl') {
      this.drag = { ...base, kind: 'tpl',guide:hit?.type==='atom'&&e.altKey?{sprout:true}:null };
      return;
    }
    if (t.kind === 'charge' || t.kind === 'radical') {
      this.drag = { ...base, kind: 'click' };
      return;
    }
    if (t.kind === 'text') {
      this.drag = { ...base, kind: 'click' };
      return;
    }
    if (t.kind === 'arrow') {
      const ah = this.takeArrowHandle(p,hit);
      if (ah) { this.drag = { ...base, kind: 'arrowHandle', ...ah }; return; }
      if(hit?.type==='arrow'&&this.sel.arrows.has(hit.id)&&!e.ctrlKey){
        this.drag={...base,kind:'moveSel',orig:this.captureSelection()};
        return;
      }
      this.drag = { ...base, kind: 'arrowDraw' };
      return;
    }
    if (OBJECT_TOOLS.has(t.kind)) beginObject(this, base);
  }

  isSelected(h) {
    if (h.type === 'atom') return this.sel.atoms.has(h.id);
    if (h.type === 'bond') return this.sel.bonds.has(h.id);
    if (h.type === 'text') return this.sel.texts.has(h.id);
    if (h.type === 'arrow') return this.sel.arrows.has(h.id);
    if (h.type === 'graphic') return this.sel.graphics.has(h.id);
    return false;
  }

  // select the group the object belongs to; false when it is in none
  selectGroupOf(h) {
    const b = h.type === 'bond' ? this.doc.bonds.get(h.id) : null;
    const before = { ...this.sel };
    this.sel = { atoms: new Set(), bonds: new Set(), texts: new Set(), arrows: new Set(), graphics: new Set() };
    if (b) { this.sel.atoms.add(b.a); this.sel.atoms.add(b.b); } else this.sel[h.type + 's'].add(h.id);
    if (!expandGroups(this)) { this.sel = before; return false; }
    this.selectionChanged();
    return true;
  }

  // Shift-click removes a selected member. Delay until release because
  // Shift-drag on that very member constrains translation to an axis.
  subtractHit(hit,individual) {
    const sel=this.sel, doc=this.doc;
    const remove=Object.fromEntries(Object.keys(sel).map(k=>[k,new Set()]));
    remove[hit.type+'s'].add(hit.id);
    if (hit.type==='bond') {
      const b=doc.bonds.get(hit.id);
      remove.atoms.add(b.a);remove.atoms.add(b.b);
    }
    let grouped=false;
    if (!individual) {
      this.sel=remove;
      try { grouped=expandGroups(this); } finally { this.sel=sel; }
    }
    if (!grouped && hit.type==='bond') {
      for (const id of remove.atoms) {
        if (doc.bondIdsOf(id).some(bid=>bid!==hit.id && sel.bonds.has(bid))) remove.atoms.delete(id);
      }
    }
    for (const id of remove.atoms) for (const bid of doc.bondIdsOf(id)) remove.bonds.add(bid);
    for (const [k,ids] of Object.entries(remove)) for (const id of ids) sel[k].delete(id);
    this.selectionChanged();
  }

  toggleSelect(h) {
    const set = this.sel[h.type + 's'];
    if (set.has(h.id)) set.delete(h.id); else set.add(h.id);
    if (h.type === 'bond' && set.has(h.id)) { const b = this.doc.bonds.get(h.id); this.sel.atoms.add(b.a); this.sel.atoms.add(b.b); }
    if (set.has(h.id)) expandGroups(this);
    this.selectionChanged();
  }

  copySelection() {
    return Object.fromEntries(Object.entries(this.sel).map(([k,ids])=>[k,new Set(ids)]));
  }

  toggleWhole(hit,individual) {
    const seed=this.shiftSequence;
    this.shiftSequence=null;
    if(!seed||seed.epoch!==this.app.docEpoch||seed.revision!==this.doc.version||
      seed.type!==hit.type||seed.id!==hit.id)return false;
    const scope=Object.fromEntries(Object.keys(this.sel).map(k=>[k,new Set()]));
    if(hit.type==='arrow') {
      const step=stepSelection(this.doc,this.currentScene(),hit.id)??{arrows:[hit.id]};
      for(const [kind,ids] of Object.entries(step))for(const id of ids)scope[kind].add(id);
    }else{
      const atom=hit.type==='atom'?hit.id:this.doc.bonds.get(hit.id)?.a;
      if(!this.doc.atoms.has(atom))return false;
      scope.atoms=new Set(this.doc.fragmentOf(atom));
      for(const b of this.doc.bondsWithin(scope.atoms))scope.bonds.add(b.id);
    }
    const before=seed.initial;
    this.sel=scope;
    try { if(!individual)expandGroups(this); this.dropStale(); }
    finally { this.sel=before; }
    const remove=Object.entries(scope).every(([kind,ids])=>[...ids].every(id=>before[kind].has(id)));
    for(const [kind,ids] of Object.entries(scope))
      for(const id of ids)remove?before[kind].delete(id):before[kind].add(id);
    this.selectionChanged();
    return true;
  }

  captureSelection() {
    const doc = this.doc;
    const atoms = new Map();
    const whole=this.wholeSelectedAtoms();
    for (const id of this.selectedAtomIds()) {
      const a=doc.atoms.get(id);
      if (a) atoms.set(id,{x:a.x,y:a.y,...(a.tilt && whole.has(id)?{tilt:a.tilt}:{})});
    }
    const texts = new Map();
    for (const id of this.sel.texts) {
      const t=doc.texts.get(id);
      if (!t) continue;
      const box=t.gen && this.scene?.textGeom.get(id)?.box;
      const center=box ? {x:(box.x1+box.x2)/2,y:(box.y1+box.y2)/2} : null;
      texts.set(id,{x:t.x,y:t.y,rotation:t.rotation||0,center});
    }
    const arrows = new Map();
    for (const id of this.sel.arrows) { const r = doc.arrows.get(id); if (r) arrows.set(id, { x1: r.x1, y1: r.y1, x2: r.x2, y2: r.y2 }); }
    const graphics = new Map();
    for (const id of this.sel.graphics) { const g = doc.graphics.get(id); if (g) graphics.set(id, JSON.stringify(g)); }
    return { atoms, texts, arrows, graphics };
  }

  restoreMove(orig, fn, rotation=null) {
    const doc = this.doc;
    for (const [id,p] of orig.atoms) {
      const a=doc.atoms.get(id); if (!a) continue;
      const q=fn(p); a.x=q.x; a.y=q.y;
      if (rotation!=null && p.tilt) a.tilt=transformTilt(p.tilt,fn);
    }
    for (const [id,p] of orig.texts) {
      const t=doc.texts.get(id);
      if (!t) continue;
      if (rotation==null && t.arrowAnchor && !orig.arrows.has(t.arrowAnchor.id)) {
        delete t.arrowAnchor;delete t.parts;
        doc.arrowCaptions.delete(id);
        doc.yieldLinks=doc.yieldLinks.filter(r=>r.id!==id);
      }
      // Rotate a label from its original angle on every frame. Generated
      // names and reaction conditions stay readable, like menu rotations.
      const at=rotation!=null && p.center || p;
      const q=fn(at,'text');
      t.x=q.x+(p.x-at.x); t.y=q.y+(p.y-at.y);
      if (rotation!=null && !t.gen && !t.arrowAnchor) {
        const angle=(p.rotation+rotation)%360;
        if (angle) t.rotation=angle;
        else delete t.rotation;
      }
    }
    for (const [id, p] of orig.arrows) {
      const r = doc.arrows.get(id); if (!r) continue;
      const a = fn({ x: p.x1, y: p.y1 }), b = fn({ x: p.x2, y: p.y2 });
      r.x1 = a.x; r.y1 = a.y; r.x2 = b.x; r.y2 = b.y;
    }
    for (const [id, was] of orig.graphics) { const g = doc.graphics.get(id); if (!g) continue; for (const k of Object.keys(g)) delete g[k]; Object.assign(g, JSON.parse(was)); transformGraphic(g, fn); }
    this.movedGeometry(orig.atoms.keys());
  }

  // Only bonds crossing the moved boundary can collapse. Scale the guard
  // by the original length as well as the page style so imported short
  // bonds remain editable, independent of the zoom or hit-label size.
  dragBoundary(points) {
    const edges=[];
    if(points.size!==this.doc.atoms.size)for(const [id,from] of points){
      for(const {atom} of this.doc.neighbors(id))if(!points.has(atom.id)){
        edges.push({id,atom,limit:Math.min(this.bl,v.dist(from,atom))*.16});
      }
    }
    return edges;
  }

  // A preselected atom is translated, never merged. Keep its centre
  // distinguishable from other atoms without treating the entire label
  // box as an occupied region. A user can still separate an imported clash.
  selectedOverlap(d,id) {
    if(d.copy||d.orig.texts.size||d.orig.arrows.size||d.orig.graphics.size)return null;
    const doc=this.doc,from=d.orig.atoms.get(id),to=doc.atoms.get(id);
    const r=Math.min(this.bl*.12,4/this.zpx);
    if(!d.sites&&doc.atoms.size>=CACHE_ATOM_COUNT){
      d.sites=new Cells(Math.max(1,this.bl*2));
      for(const a of doc.atoms.values())if(a.id!==id)d.sites.add(a,a.x,a.y,a.x,a.y);
    }
    for(const a of d.sites?.at(to,r)??doc.atoms.values()){
      if(a.id===id||this.history.hidden?.atoms?.includes(a.id))continue;
      const distance=v.dist(a,to);
      if(distance<r&&distance+1e-7<v.dist(a,from))return a;
    }
    return null;
  }

  moveObjects(d,p,e) {
    const doc=this.doc, settings=this.app.settings, line=d.kind==='rulerGuide',cross=d.kind==='crosshair'||line;
    const grid=settings.grid && settings.gridSnap ? gridStep(this.bl,this.zpx) : 0;
    const smart=settings.smartGuides!==false;
    if (!d.pointer) {
      if(d.kind==='moveAtom')d.boundary=this.dragBoundary(new Map([[d.id,d.orig]]));
      else if(d.kind==='moveSel'&&!d.copy)d.boundary=this.dragBoundary(d.orig.atoms);
      const sel=d.kind==='moveSel'?d.orig:
        {atoms:new Set(d.frag||(cross?[]:[d.id])),texts:new Set(),arrows:new Set(),graphics:new Set()};
      d.guides=(!smart && !grid && !settings.rulers) || (d.kind==='moveAtom' && doc.degree(d.id))
        ? null : guideSource(doc,this.currentScene(),sel,cross?d.origin:null);
    }
    const still=d.pointer && Math.hypot(p.x-d.pointer.x,p.y-d.pointer.y)*this.zpx<.01;
    if (!still) d.held=null;
    d.pointer=p;
    const lo=this.toDoc(0,0), hi=this.toDoc(this.svg.clientWidth,this.svg.clientHeight);
    const opts={smart,grid,crosshair:cross?null:this.aids.origin,
      pins:line?[]:this.aids.manual.visible,
      alt:e.altKey,shift:!line && e.shiftKey && (d.kind!=='moveAtom' || !doc.degree(d.id)),previous:d.held || d.placement?.guides,
      view:{x1:lo.x,y1:lo.y,x2:hi.x,y2:hi.y}};
    if (still && (opts.alt || opts.shift) && !d.held) d.held=d.placement?.guides;
    d.placement=snapMove(d.guides,p.x-d.start.x,p.y-d.start.y,this.zpx,opts);
    if (!opts.alt && !opts.shift) d.held=null;
    const {x:dx,y:dy}=d.placement;
    if(line){this.aids.manual.drag(d,d.placement);return;}
    if (cross) {
      this.aids.origin={x:d.origin.x+dx,y:d.origin.y+dy};
      this.requestOverlay();
      return;
    }
    if (d.kind==='moveSel') {
      this.restoreMove(d.orig,q=>({x:q.x+dx,y:q.y+dy}));
    } else if (d.kind==='moveFrag') {
      for (const [id,q] of d.orig) {
        const a=doc.atoms.get(id);
        a.x=q.x+dx; a.y=q.y+dy;
      }
      this.movedGeometry(d.orig.keys());
    } else {
      const a=doc.atoms.get(d.id);
      const raw={x:d.orig.x+p.x-d.start.x,y:d.orig.y+p.y-d.start.y};
      const hitOpts={atomsOnly:true,excludeAtoms:new Set([d.id])};
      const hit=this.hitTest(raw,hitOpts);
      a.x=d.orig.x+dx; a.y=d.orig.y+dy;
      // An isolated ion or water can align like a molecule. A guide must
      // never trigger, suppress or redirect a chemical merge.
      if (hit || (d.guides && this.hitTest(a,hitOpts))) {
        Object.assign(a,raw);
        d.placement={x:raw.x-d.orig.x,y:raw.y-d.orig.y,guides:{}};
      }
      this.movedGeometry([d.id]);
      d.mergeTarget=hit && !doc.bondBetween(d.id,hit.id) ? hit.id : null;
    }
    const target=d.mergeTarget!=null?doc.atoms.get(d.mergeTarget):null;
    const short=d.boundary?.find(({id,atom,limit})=>v.dist(target||doc.atoms.get(id),atom)<limit);
    const plan=target&&!short?doc.checkMergeAtom(d.id,d.mergeTarget):null;
    const one=d.kind==='moveAtom'?d.id:d.kind==='moveSel'&&d.orig.atoms.size===1?[...d.orig.atoms.keys()][0]:null;
    const clash=!short&&one!=null&&d.kind==='moveSel'?this.selectedOverlap(d,one):null;
    d.blocked=short?tr('键长过短，请拉开相连的原子。'):clash?tr('原子重叠。要合并，请先按 Esc 取消选择再拖动。'):
      plan?.ok===false?plan.reason:null;
    const mark=short?.atom||clash||target;
    if(d.kind==='moveAtom'||d.kind==='moveSel')
      this.preview=mark?{target:mark,blocked:!!d.blocked}:null;
    if(one!=null&&doc.degree(one)===1&&!mark){
      const {atom}=doc.neighbors(one)[0];
      this.preview={label:this.bondMeasure(atom,doc.atoms.get(one))};
    }
    this.requestRender();
  }

  moveModifier(e) {
    const d=this.drag;
    if(sweeping(d)&&d.moved){
      if(e.code==='Space'){
        d.reposition=e.type!=='keyup';
        this.svg.classList.toggle('panning',d.reposition);
        e.preventDefault();
        return true;
      }
      if(e.key==='Alt'){
        d.alt=e.altKey;
        this.requestOverlay();
        return true;
      }
    }
    if(!d&&this.tool.kind==='select'&&this.cursor&&!this.editing&&!this.app.ui?.modal&&
       (e.key==='Alt'||(e.key==='Shift'&&this.pivotMode))&&this.hasSelection()){
      if(!e.repeat)this.refreshPointer(e);
      return false;
    }
    if (chainNumber(d,e)) {
      this.refreshPointer(e);
      e.preventDefault();
      return true;
    }
    if(this.tool.kind==='chain'&&this.cursor&&!this.editing&&!this.app.ui?.modal&&
       (e.key==='Alt'||e.key==='Shift'&&e.altKey)&&chainLength(this.history)&&
       (d?d.kind==='chain'&&!d.snake&&!d.moved:
         [this.svg,document.body].includes(document.activeElement)||
         document.activeElement?.matches('#palette button.tool'))) {
      if(!e.repeat)this.refreshPointer(e);
      e.preventDefault();
      return true;
    }
    if(e.key==='Shift'&&this.cursor&&!this.editing&&!this.app.ui?.modal&&
       this.tool.kind==='ring'&&this.tool.aromatic&&(!d||d.kind==='tpl')&&
       ([this.svg,document.body].includes(document.activeElement)||document.activeElement?.matches('#palette button.tool'))) {
      if(!e.repeat)this.refreshPointer(e);
      return true;
    }
    if(e.key==='Alt'&&this.cursor&&!this.editing&&!this.app.ui?.modal&&
       (this.tool.kind==='ring'||this.tool.kind==='tpl')&&
       (!d ? this.hover?.type==='atom'&&([this.svg,document.body].includes(document.activeElement)||
         document.activeElement?.matches('#palette button.tool')) :
         d.kind==='tpl'&&!d.moved&&d.hit?.type==='atom')) {
      if(!e.repeat)this.refreshPointer(e);
      e.preventDefault();
      return true;
    }
    if (!(d?.moved||d?.digits) || !POINT_DRAGS.has(d.kind) || (e.key!=='Alt' && e.key!=='Shift')) return false;
    if (!e.repeat) this.refreshPointer(e);
    e.preventDefault();
    return true;
  }

  onMove(e) {
    if (e.isPrimary === false || (this.drag && e.pointerId !== this.drag.pointerId)) return;
    this.rememberPointer(e);
    const p = this.eventDoc(e);
    this.mouseDoc = p;
    const d = this.drag;
    if (!d) {
      const h = this.hitTest(p);
      const aid=this.aids.hit(this.toScreen(p),h);
      this.svg.classList.toggle('over-guide',aid==='crosshair');
      this.svg.classList.toggle('over-vline',aid.axis==='x');
      this.svg.classList.toggle('over-hline',aid.axis==='y');
      this.svg.classList.toggle('over-unit',aid==='units');
      if (aid) {
        this.setHover(null); this.preview=null; this.requestOverlay();
        return;
      }
      this.updatePreview(p, h);
      this.setHover(h);
      const select=this.tool.kind==='select',draw=this.tool.kind==='arrow';
      const direct=select&&h?.type==='arrow'&&!this.doc.arrows.get(h.id)?.grp&&!e.shiftKey;
      const tip=(select||draw)&&(this.arrowHandleAt(p)||(direct&&this.arrowHandleAt(p,h.id))||this.recentTipAt(p,h));
      this.svg.classList.toggle('over-tip',!!tip);
      if (this.tool.kind === 'select') {
        const r = this.svg.getBoundingClientRect();
        const near=!!this.onTiltHandle({x:e.clientX-r.left,y:e.clientY-r.top});
        if (near!==!!this.hoverTilt) {
          this.hoverTilt=near;
          this.svg.classList.toggle('over-tilt',near);
          this.app.ui?.updateHint();
        }
        this.svg.classList.toggle('over-sel', (h ? this.isSelected(h) : this.inSelectionFrame({ x: e.clientX - r.left, y: e.clientY - r.top })));
      } else this.svg.classList.remove('over-sel');
      this.app.onPointerMove?.(p);
      this.requestOverlay();
      return;
    }
    const r = this.svg.getBoundingClientRect();
    const sp = { x: e.clientX - r.left, y: e.clientY - r.top };
    // A press with the eraser already acts on one target. Require a
    // deliberate sweep before the same gesture may remove neighbours.
    const dragThreshold=d.kind==='erase' && d.hit ? 6 : 3;
    if (!d.moved && Math.hypot(sp.x - d.startScreen?.x, sp.y - d.startScreen?.y) > dragThreshold) {
      d.moved = true;
      if (d.kind==='moveSel' && !d.copy && d.orig.atoms.size>1)
        d.stereoGuard=captureStereoTransform(this,{translation:true});
      if (EDITING_DRAGS.includes(d.kind)) this.begin();
      if (d.copy) {
        try {
          const copy=this.app.copyForDrag();
          if (!copy) { this.cancelDrag(); return; }
          d.copyOrigin=copy.origin;
          d.orig=copy.orig;
          this.svg.classList.add('copying');
        } catch (err) {
          this.cancelDrag();
          this.app.ui?.toast(err.message||tr('选区无法完整复制'),'err');
          return;
        }
      }
    }
    if (d.kind === 'pan') {
      this.pan.x = d.pan0.x + (sp.x - d.start.x);
      this.pan.y = d.pan0.y + (sp.y - d.start.y);
      this.updateTransform();
      this.renderScreenOverlay();
      return;
    }
    if(d.kind==='pivot'){
      if(d.moved||d.direct)movePivot(this,d,p,e);
      return;
    }
    if(d.kind==='chain')recallChain(this.history,d,e);
    if (!d.moved) {
      if(d.kind==='tpl'&&((d.hit?.type==='atom'&&!!d.guide?.sprout!==!!e.altKey)||
        (this.tool.kind==='ring'&&this.tool.aromatic))) {
        if(d.hit?.type==='atom')d.guide=e.altKey?{sprout:true}:null;
        this.preview=this.tplPreview(d.start,d.hit,d.guide);
        this.requestOverlay();
      } else if(d.kind==='chain'&&!d.snake) {
        this.preview=d.from!=null&&!d.digits ? null : this.chainPreview(d,p,e);
        this.requestOverlay();
      }
      return;
    }
    const doc = this.doc;
    switch (d.kind) {
      case 'tilt':
        dragTilt(this,d,sp,e);
        break;
      case 'crosshair':
      case 'rulerGuide':
      case 'moveSel':
      case 'moveAtom':
      case 'moveFrag': {
        this.moveObjects(d,p,e);
        break;
      }
      case 'rotate': {
        // The polar angle at the centre is undefined. Keep the user's
        // last direction while the pointer is over the pivot itself.
        if(v.dist(p,d.center)*this.zpx>3)d.direction=Math.atan2(p.y-d.center.y,p.x-d.center.x)-d.a0;
        let ang=d.direction??0;
        if (!e.altKey) ang = snapAngle(ang, 15);
        d.turnDegrees=normAngle(ang)/DEG;
        const turn = (q) => v.rotAround(q, d.center, ang);
        if (!d.branch && d.room === undefined) d.room = labelRoom(doc, d.orig.atoms.keys()); // (nothing has moved yet)
        this.restoreMove(d.orig, turn, ang/DEG);
        d.room?.settle(turn, false); // (objects around are put back from d.orig each time)
        const text=(Math.round(d.turnDegrees*10)/10+'°').replace('-','−');
        this.preview={label:this.measureLabel(text,p,null,null,d.center)};
        this.requestRender();
        break;
      }
      case 'arrowHandle': {
        const r = doc.arrows.get(d.id);
        if (!r) { this.cancelDrag(); return; }
        if (d.which === 1 || d.which === 2) {
          const first=d.which===1;
          const fixed=first?{x:r.x2,y:r.y2}:{x:r.x1,y:r.y1};
          if(v.dist(p,fixed)*this.zpx<2-1e-8)return;
          const end=e.shiftKey?this.drawnEnd(fixed,p,false):p;
          if(first){r.x1=end.x;r.y1=end.y;}
          else{r.x2=end.x;r.y2=end.y;}
          this.preview={label:this.bondMeasure({x:r.x1,y:r.y1},{x:r.x2,y:r.y2})};
        } else {
          // curvature from the handle position (handle = point at t=0.5 of the curve)
          const mid = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 };
          const L = Math.hypot(r.x2 - r.x1, r.y2 - r.y1) || 1;
          const n = { x: -(r.y2 - r.y1) / L, y: (r.x2 - r.x1) / L };
          r.curv = clamp((2 * ((p.x - mid.x) * n.x + (p.y - mid.y) * n.y)) / L, -1.5, 1.5);
          if (r.curv) delete r.flatHeadRight;
        }
        doc.touchGeometry();
        this.requestRender();
        break;
      }
      case 'handle':
        dragHandle(this, d, p, e);
        break;
      case 'scale':
        dragScale(this, d, p, e);
        break;
      case 'object':
      case 'pen':
      case 'link':
        dragObject(this, d, p, e);
        break;
      case 'rubber':
      case 'lasso': {
        d.alt=e.altKey;
        if(!moveSweep(d,p)){
          if(d.kind==='rubber')d.cur=p;
          else {
            const last=this.toScreen(d.pts.at(-1));
            if(Math.hypot(sp.x-last.x,sp.y-last.y)>=3)d.pts.push(p);
          }
        }
        this.requestOverlay();
        break;
      }
      case 'erase': {
        this.eraseSweep(d,sp,r,dragThreshold);
        break;
      }
      case 'bondDraw': {
        this.preview = this.bondDrawPreview(d, p, e);
        this.renderOverlay();
        break;
      }
      case 'chain': {
        this.preview = this.chainPreview(d, p, e);
        this.renderOverlay();
        break;
      }
      case 'tpl': {
        d.guide = placementGuide(this,d,p,e.altKey);
        this.preview = this.tplPreview(d.start,d.hit,d.guide);
        this.renderOverlay();
        break;
      }
      case 'arrowDraw': {
        const q=this.drawnEnd(d.start,p,e.altKey);
        const r={x1:d.start.x,y1:d.start.y,x2:q.x,y2:q.y,...this.arrowProps(),color:ACCENT};
        d.end=q;
        this.preview={svg:itemsToSvg(arrowGeometry(doc,r).items),label:this.bondMeasure(d.start,q)};
        this.renderOverlay();
        break;
      }
      default:
        break;
    }
  }

  onUp(e) {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    // Touch and pen input can deliver the last position only at release.
    if (POINT_DRAGS.has(d.kind) || d.kind==='lasso' || d.kind==='erase') {
      this.onMove(e);
      if(this.drag!==d)return;
    }
    if (d.moved && (d.kind==='moveAtom'||d.kind==='moveSel') && d.blocked) {
      this.cancelDrag();
      this.app.ui.toast(d.blocked,'info',null,3200,{owner:this.doc,revision:this.doc.version,
        selection:this.selectionRevision||0,channel:'atom-drop'});
      return;
    }
    if (d.placement && d.kind!=='crosshair' && d.kind!=='rulerGuide' && !d.mergeTarget &&
        Math.abs(d.placement.x)<1e-7 && Math.abs(d.placement.y)<1e-7) {
      this.cancelDrag(); return;
    }
    this.drag = null;
    if(d.kind==='rotate')this.requestOverlay();
    this.guideLayer.replaceChildren();
    try { this.svg.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    this.svg.classList.remove('panning','copying');
    const p = this.eventDoc(e);
    const doc = this.doc;
    if(d.kind==='pivot'){
      endPivot(this,d,this.toScreen(p));
      return;
    }
    if(d.kind==='rotate'&&!d.moved&&!d.branch&&canPlacePivot(this)){
      pivotMode(this,true);
      return;
    }
    switch (d.kind) {
      case 'rulerGuide':
        this.aids.manual.finish(d);
        this.requestOverlay();
        break;
      case 'tilt':
        endTilt(this,d);
        break;
      case 'pan':
        break;
      case 'moveSel':
      case 'moveFrag':
      case 'rotate':
      case 'arrowHandle':
      case 'handle':
      case 'scale':
        if (d.kind==='moveSel' && d.shift && !d.copy && !d.moved && d.hit && this.isSelected(d.hit)) {
          this.history.cancel();
          this.subtractHit(d.hit,d.alt);
          break;
        }
        if (d.kind === 'moveSel' && d.fromFrame && !d.moved) {
          this.history.cancel();
          this.clearSelection();
          break;
        }
        if (d.kind === 'moveFrag' && !d.moved) {
          this.history.cancel();
          if (d.graphic) break; // (a ring fill: it is selected already)
          this.clearSelection(false);
          this.sel.bonds.add(d.bond);
          const b = doc.bonds.get(d.bond);
          this.sel.atoms.add(b.a); this.sel.atoms.add(b.b);
          this.selectionChanged();
          break;
        }
        this.preview = null;
        if (d.branch && d.moved && !branchGuard(this,d.branch)){rejectBranch(this);break;}
        if(d.kind==='rotate'&&d.moved&&!this.acceptTurn(d.check))break;
        if (d.moved && d.stereoGuard && !allowStereoTransform(this,d.stereoGuard)) break;
        if (d.kind === 'rotate' && d.moved && [...d.orig.atoms].some(([id, p]) => {
          const a = doc.atoms.get(id);
          return a && (Math.abs(a.x - p.x) > 1e-6 || Math.abs(a.y - p.y) > 1e-6);
        })) reflowTransformedNames(doc, this.currentScene(), new Set(d.orig.atoms.keys()));
        if(this.commit()){
          if(d.kind==='rotate'&&!d.branch)noteTurn(this.history,d.turnDegrees);
          if(d.copyOrigin && doc===this.doc) this.app.rememberDuplicate(d.copyOrigin);
          if(d.kind==='arrowHandle'&&doc===this.doc){
            const drop=d.which===1||d.which===2?this.rememberTip(d.id,d.which,p):null;
            markArrowAdjustment(this.history,d.previousDrop,drop);
          }
        }else if(d.kind==='arrowHandle')this.restoreTip(d.previousDrop);
        break;
      case 'moveAtom':
        if (d.moved && d.mergeTarget) {
          const merged = doc.mergeAtom(d.id, d.mergeTarget);
          if (merged?.ok === false) {
            this.preview = null;
            this.history.cancel();
            this.app.ui.toast(merged.reason || tr('原子属性冲突，未合并'), 'info',null,3200,
              {owner:this.doc,revision:this.doc.version,channel:'atom-drop'});
            break;
          }
        }
        this.preview = null;
        this.commit();
        if (d.moved && d.mergeTarget) this.clearSelection();
        break;
      case 'rubber':
      case 'lasso':
        this.sel=sweepSelection(this,d,e.altKey);
        this.selectionChanged();
        break;
      case 'erase':
        this.commit();
        this.selectionChanged();
        break;
      case 'bondClick': {
        const b = doc.bonds.get(d.bond);
        if (b) { this.begin(); this.modifyBond(b, d.start); this.commit(); }
        break;
      }
      case 'bondDraw':
      case 'chain': {
        const click = !d.moved && d.from != null && !d.digits;
        const before = click ? this.history.clickCheckpoint() : null;
        const oldMark = this.history.lastMark();
        if (d.kind === 'chain') this.finishChain(d);
        else this.finishBondDraw(d, p, e);
        if (click) {
          const mark = this.history.lastMark();
          const last = { id: d.from, t: performance.now(), sp: d.startScreen, doc, version: doc.version, mark,
            before: oldMark !== mark ? before : null };
          this.lastAtomClick = last;
          setTimeout(() => { if (this.lastAtomClick === last) this.lastAtomClick = null; }, 450);
        }
        break;
      }
      case 'tpl':
        this.finishTemplate(d, p);
        break;
      case 'click':
        this.handleClickTool(d, p);
        break;
      case 'arrowDraw':
        this.finishArrow(d, p);
        break;
      case 'object':
      case 'pen':
      case 'link':
        finishObject(this, d, p, e);
        break;
      default:
        break;
    }
    this.preview = null;
    const h = this.hitTest(p);
    this.updatePreview(p, h);
    this.setHover(h);
    // A marquee or lasso changes only selection ink. Rebuilding thousands
    // of unchanged bonds after pointer-up used to stall the next gesture.
    if (sweeping(d) && this.scene?.doc===doc && this.doc===doc && this.scene.version===doc.version &&
        !this.editing && !this.history.hidden && !this.pendingMove && !this.omittedLabels &&
        this.scene.layout===this.layoutKey()) this.requestOverlay();
    else this.requestRender();
  }

  cancelDrag() {
    if (!this.drag) return;
    const { kind: k, pointerId, previousDrop } = this.drag;
    const pivot=k==='rotate'?chosenPivot(this):null;
    if(k==='pivot')pivotMode(this,false);
    if (k==='crosshair') this.aids.origin=this.drag.origin;
    // Cancelling restores a fresh document. The same endpoint must remain
    // grabbable without a second click or an unintended new arrow.
    const copying=this.drag.copy;
    const selection=!copying && (this.drag.pointer || ['arrowHandle','rotate','scale','handle'].includes(k)) && !['crosshair','rulerGuide'].includes(k) ?
      Object.fromEntries(Object.entries(this.sel).map(([key,ids])=>[key,new Set(ids)])) : null;
    this.drag = null;
    this.guideLayer.replaceChildren();
    if (this.svg.hasPointerCapture?.(pointerId)) this.svg.releasePointerCapture(pointerId);
    if (k==='tilt') setTiltMode(this,false);
    this.preview = null;
    if (k === 'erase' || EDITING_DRAGS.includes(k)) this.history.cancel(!!copying,!!copying);
    if (selection) {
      this.sel=selection;this.selectionChanged();
      if(pivot)this.customPivot=pivot;
    }
    if(k==='arrowHandle')this.restoreTip(previousDrop);
    this.svg.classList.remove('panning','copying');
    this.requestRender();
  }

  onDblClick(e) {
    if (this.suppressDbl) { this.suppressDbl = false; return; }
    const p = this.eventDoc(e);
    const hit = this.hitTest(p);
    const aid=this.aids.hit(this.toScreen(p),hit);
    if(aid){if(aid.axis)this.aids.manual.remove(aid);return;}
    if (!hit) return;
    if (e.shiftKey&&!e.ctrlKey&&!e.metaKey&&this.tool.kind==='select'&&
        ['atom','bond','arrow'].includes(hit.type)&&this.toggleWhole(hit,e.altKey))return;
    if (hit.type === 'atom') this.editAtomLabel(hit.id);
    else if (hit.type === 'text') this.editText(hit.id);
    else if (hit.type === 'graphic') this.editMark(hit.id, p);
    else if (hit.type === 'bond' && this.tool.kind === 'select') { if (e.altKey || !this.selectGroupOf(hit)) this.selectFragment(this.doc.bonds.get(hit.id).a); }
    else if (hit.type === 'arrow' && this.tool.kind === 'select' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      // Never retain a wider selection when the step is ambiguous.
      const step=stepSelection(this.doc,this.currentScene(),hit.id) ?? {arrows:[hit.id]};
      this.clearSelection(false);
      for (const [key,ids] of Object.entries(step)) for (const id of ids) this.sel[key].add(id);
      this.selectionChanged();
    }
  }

  eraseSweep(d,sp,canvas,threshold) {
    // Sample the travelled line as well as the end of a fast pointer move.
    // Preserve the press dead zone. Render just once per event and bound
    // the work even if the pointer returns from far outside the window.
    // Use pointer travel on screen. Scrolling or zooming under a
    // stationary eraser must never add a stroke, even on pointer-up.
    const prev=d.lastScreen??d.startScreen, z=this.zpx;
    const dx=sp.x-prev.x,dy=sp.y-prev.y,px=Math.hypot(dx,dy);
    if (!px) return;
    const n=Math.min(96,Math.ceil(px/1.5)),tol=3/z;
    const opts={targets:d.targets,radius:Math.min(this.bl*.15,tol)};
    let changed=false;
    for(let i=1;i<=n;i++){
      if(!d.lastScreen && i<n && px*i/n<=threshold)continue;
      const x=prev.x+dx*i/n,y=prev.y+dy*i/n;
      if(x<0||y<0||x>=canvas.width||y>=canvas.height)continue;
      const q=this.toDoc(x,y);
      const h=this.hitTest(q,opts);
      // A repeated hit still belongs to the removed object. Do not pass
      // through to a newly exposed bond, label or caption in this sweep.
      if(!h || !this.doc[h.type+'s'].has(h.id))continue;
      if(h.type==='bond'){
        const g=d.targets.scene?.bondGeom?.get(h.id);
        if(inBondGap(g,q))continue;
        if(g && inkDistance(g,q,tol)>tol && pointSegDist(q,g.a,g.b).d>tol)continue;
      }
      this.eraseHit(h);changed=true;
    }
    d.lastScreen=sp;
    if(changed)this.render();
  }

  eraseHit(h) {
    const doc = this.doc;
    if (h.type === 'atom') {
      const nbrs = new Set(doc.neighbors(h.id).map((n) => n.atom.id));
      doc.removeAtom(h.id); this.removeOrphans(nbrs);
    } else if (h.type === 'bond') {
      const b = doc.bonds.get(h.id);
      if (b) { const ends = new Set([b.a, b.b]); doc.removeBond(h.id); this.removeOrphans(ends); }
    } else if (h.type === 'text') { doc.texts.delete(h.id); doc.touch(); }
    else if (h.type === 'arrow') { doc.arrows.delete(h.id); doc.touch(); }
    else if (h.type === 'graphic') { doc.graphics.delete(h.id); doc.touchGeometry(); }
    this.hover = null;
  }

  // ---------------------------------------------------------------- bond drawing
  bondEnd(d, p, e) {
    const doc = this.doc;
    const startP = d.from != null ? doc.atoms.get(d.from) : d.start;
    const bl = this.bondLengthFor(d.from);
    const exclude = new Set(d.from != null ? [d.from] : []);
    const hit = this.hitTest(p, { atomsOnly: true, excludeAtoms: exclude });
    const order=this.tool.kind==='bond'?this.bondProps().order:1;
    const attach=id=>{
      const a=doc.atoms.get(id);
      const blocked=!e?.altKey && !(d.from!=null&&doc.bondBetween(d.from,id)) &&
        !straightConnection(doc,startP,a,order);
      return {p:{x:a.x,y:a.y},target:id,startP,...(blocked?{blocked:'end'}:{})};
    };
    if (hit) return attach(hit.id);
    let ang = Math.atan2(p.y - startP.y, p.x - startP.x);
    if (!e?.altKey) ang = bondAngle(doc,d.from,ang,order);
    let L = bl;
    if (e?.shiftKey) L = Math.max(bl * 0.3, Math.hypot(p.x - startP.x, p.y - startP.y));
    const q = { x: startP.x + Math.cos(ang) * L, y: startP.y + Math.sin(ang) * L };
    const near = this.hitTest(q, { atomsOnly: true, radius:bl*MERGE_TOL, excludeAtoms: exclude });
    if(!e?.altKey&&axisOccupied(this,startP,q,order,bl))
      return {p:q,target:null,startP,angle:ang,blocked:'occupied',obstacle:near?.id};
    if (near && Math.hypot(doc.atoms.get(near.id).x - q.x, doc.atoms.get(near.id).y - q.y) < bl * MERGE_TOL) {
      return attach(near.id);
    }
    return { p: q, target: null, startP, angle: ang };
  }

  bondMeasure(start,end,target,projected) {
    const dx=end.x-start.x,dy=end.y-start.y;
    const angle=((3600+Math.round(-10*Math.atan2(dy,dx)/DEG))%3600)/10;
    const text=Math.hypot(dx,dy).toFixed(1)+' pt   '+angle+'°';
    return this.measureLabel(text,end,target,projected,start);
  }

  measureLabel(text,end,target,projected,previous=null) {
    const ctx=this._metricContext??=document.createElement('canvas').getContext('2d');
    if(ctx)ctx.font='500 12px "Segoe UI", sans-serif';
    const width=Math.ceil((ctx?.measureText(text).width||text.length*6.4)+14),s=this.toScreen(end);
    const box=this.svg.getBoundingClientRect();
    const L=this.previewLabel(target?.id,projected),lb=L&&!L.hidden&&L.box;
    const top=lb?this.toScreen({x:end.x,y:lb.y1}).y:s.y;
    const bottom=lb?this.toScreen({x:end.x,y:lb.y2}).y:s.y;
    // Prefer a clear corner near the tip. Score the final incoming
    // segment and the actual width of multiple bonds at the snap target.
    const panel=document.getElementById('inspectorFloat')?.getBoundingClientRect();
    const rays=target?.id!=null?this.doc.neighbors(target.id).map(({atom,bond})=>({
      p:this.toScreen(atom),pad:4+(bond.order===3 ? .18 : bond.order===2 ? .12 : 0)*this.bl*this.zpx
    })):[];
    if(previous)rays.push({p:this.toScreen(previous),pad:4});
    let best;
    for(const y0 of [top-22,bottom+36,top-41,bottom+55]){
      const y=clamp(y0,19,Math.max(19,box.height-9));
      let left=10,right=box.width-width;
      if(panel?.width&&panel.right>box.left+1&&panel.left<box.right-1&&box.y+y+13>panel.top&&box.y+y-22<panel.bottom){
        if(panel.left+panel.width/2>box.left+box.width/2)right=Math.min(right,panel.left-box.left-width-4);
        else left=Math.max(left,panel.right-box.left+17);
      }
      for(const x0 of [s.x+23,s.x-width-10]){
        const x=clamp(x0,left,Math.max(left,right));
        let score=Math.abs(x-x0)+Math.abs(y-y0)+Math.abs(y0-s.y)*.04;
        for(const {p,pad}of rays)if(segHitsBox(s,p,{x1:x-7-pad,y1:y-15-pad,x2:x+width-7+pad,y2:y+7+pad}))score+=500;
        if(!best||score<best.score)best={score,x,y};
      }
    }
    return {text,at:this.toDoc(best.x,best.y),measure:true,width};
  }

  bondDrawPreview(d, p, e) {
    const r = this.bondEnd(d, p, e);
    const ex = this.tool.kind === 'bond' && d.from != null && r.target != null ? this.doc.bondBetween(d.from, r.target) : null;
    let pr;
    if (ex) {
      // (the existing bond is changed, not a new one drawn: as finishBondDraw does)
      const nb = this.bondAfterTool(ex, r.startP);
      const bp = this.bondPreview(this.doc.atoms.get(nb.a), this.doc.atoms.get(nb.b), d.from);
      pr = { bond: { ...bp, order: nb.order, stereo: nb.stereo || '' } };
    } else pr = { bond: this.bondPreview(r.startP, r.p, d.from) };
    const marker=r.target??r.obstacle;
    if (marker!=null) pr.target = this.doc.atoms.get(marker);
    if (r.blocked) pr.blocked=r.blocked;
    if(d.moved){
      if(!r.blocked&&!ex&&pr.bond.order<=3)
        pr.chainLabels=chainLabels(this,d.from,{pts:[r.p],targets:[r.target],startP:r.startP},pr.bond.order);
      pr.label=this.bondMeasure(r.startP,r.p,pr.target,pr.chainLabels);
    }
    return pr;
  }

  finishBondDraw(d, p, e) {
    const doc = this.doc;
    const t = this.tool;
    const r = d.moved ? this.bondEnd(d, p, e) : null;
    if(r?.blocked==='occupied')return blockedBond(this);
    if(r?.blocked) {
      this.app.ui?.toast(t.kind==='bond'&&this.bondProps().order>1
        ?tr('沿原键方向连接，或按住 Alt 自由定角。')
        :tr('沿三键方向连接，或按住 Alt 自由定角。'),'info');
      return;
    }
    this.begin();
    if (t.kind === 'atom') {
      const el = t.el;
      if (!d.moved) {
        if (d.from != null) {
          const a = doc.atoms.get(d.from);
          replaceElement(doc, a, el);
        } else {
          const a = this.newAtom(d.start, { el });
          void a;
        }
        this.commit();
        return;
      }
      let from = d.from;
      if (from == null) from = this.newAtom(d.start).id;
      let to = r.target;
      if (to == null) to = this.newAtom(r.p, { el }, from).id;
      this.newBond(from, to, { order: 1, stereo: '' });
      this.commit();
      return;
    }
    // bond tool
    if (!d.moved) {
      if (d.from != null) {
        this.addBondFromAtom(d.from);
      } else {
        const bl = this.bl;
        const a = this.newAtom(d.start);
        const ang = -30 * DEG;
        const b = this.newAtom({ x: d.start.x + Math.cos(ang) * bl, y: d.start.y + Math.sin(ang) * bl });
        const bond=this.newBond(a.id, b.id, this.bondProps());
        if(this.commit()&&bond?.order===9&&doc===this.doc)suggestArrow(this,bond,null);
        return;
      }
      this.commit();
      return;
    }
    let from = d.from;
    if (from == null) {
      const hitStart = this.hitTest(d.start, { atomsOnly: true });
      from = hitStart ? hitStart.id : this.newAtom(d.start).id;
    }
    let to = r.target;
    if (to === from) { this.commit(); return; }
    if (to == null) to = this.newAtom(r.p, {}, from).id;
    const ex = doc.bondBetween(from, to);
    if (ex) this.modifyBond(ex, doc.atoms.get(from)); // (a wedge: narrow end where the drag started)
    else {
      const bond=this.newBond(from,to,this.bondProps());
      if(this.commit()&&doc===this.doc&&bond?.order===9&&d.from==null&&r.target==null&&!d.hit)
        suggestArrow(this,bond,this.drawnEnd(d.start,p,e.altKey));
      return;
    }
    this.commit();
  }

  // ---------------------------------------------------------------- chain
  chainPreview(d,p,e) {
    d.chain=planChain(this,d,p,e);
    const {pts,startP,targets,added,blocked,at}=d.chain;
    const lines=[],projected=chainLabels(this,d.from,d.chain);
    const conflict=q=>blocked==='overlap'&&v.dist(q,at)<this.bl*MERGE_TOL?at.id:null;
    for(const [i,q] of pts.entries()) {
      const from=i?pts[i-1]:startP;
      const a=i?conflict(from):d.from,b=targets[i]??conflict(q);
      // Match the ink boundary used for existing atom labels. Keep
      // untrimmed coordinates in d.chain for the actual connection.
      const seg=a!=null||b!=null ? this.previewSegment(from,q,a,b,projected) : [from,q];
      if(seg)lines.push(seg);
    }
    const last=targets[pts.length-1];
    const tip=pts.at(-1)??startP;
    const target=last!=null?this.doc.atoms.get(last):null;
    const text=blocked==='count'?'1–200 C':
      (d.from!=null||target?'+':'')+'C'+String(added).replace(/\d/g,n=>'₀₁₂₃₄₅₆₇₈₉'[n]);
    const label=added===0?(pts.length?this.bondMeasure(startP,tip,target):null):
      this.measureLabel(text,blocked==='count'?p:tip,target,projected,pts.at(-2)??startP);
    return {lines,label,target:blocked?at:target,blocked,chainLabels:projected,
      dots:d.digits&&!pts.length&&!blocked?[startP]:null};
  }

  finishChain(d) {
    if (!d.moved && d.from!=null && !d.digits) {
      this.history.run(()=>this.addBondFromAtom(d.from));
      return;
    }
    const plan=d.chain??planChain(this,d,d.start,{});
    const {pts,startP,targets,blocked}=plan;
    if(blocked) {
      this.app.ui?.toast(blocked==='count'?tr('碳数范围为 1–200。'):
        blocked==='end'?tr('链端无法对齐，请调整链长或方向。'):
        blocked==='label'?tr('碳链与原子标签重叠，请调整方向。'):
        blocked==='occupied'?tr('与已有结构重叠，请调整方向。'):
        blocked==='site'?new SiteError().message:tr('碳链与已有原子重叠，请调整方向。'),'info');
      return;
    }
    if (!pts.length && !(d.digits==='1'&&d.from==null)) return;
    const changed=this.history.run(()=>{
      let prev=d.from??this.newAtom(startP).id;
      for (const [i,q] of pts.entries()) {
        const id=targets[i]??this.newAtom(q,{},d.from).id;
        if (!this.doc.bondBetween(prev,id)) this.newBond(prev,id,{order:1},d.from??prev);
        prev=id;
      }
    });
    if(changed)rememberChain(this.history,plan);
  }

  // ---------------------------------------------------------------- rings & templates
  currentTemplate() {
    const t = this.tool;
    if (t.kind === 'ring') return null;
    return t.tpl;
  }

  // compute placement for ring/template; returns {pts, forced, kekule, viaBond}
  computePlacement(at, hit, guide = null) {
    const doc = this.doc;
    const sprout=guide?.sprout&&hit?.type==='atom';
    if(sprout&&guide.angle==null) {
      // An occupied side of a terminal atom still leaves its opposite
      // 120° continuation available. Never fuse to clear the obstacle.
      let first;
      for(const candidate of newBondAngles(doc,hit.id)) {
        const pl=this.computePlacement(at,hit,{sprout:true,angle:candidate});
        if(!pl?.blocked||pl.site)return pl;
        first??=pl;
      }
      return first??{blocked:true};
    }
    const angle = guide?.angle ?? null;
    const direction = id => angle == null ? freeDirection(doc,id) : { x:Math.cos(angle), y:Math.sin(angle) };
    const t = this.tool;
    if (t.kind === 'ring') {
      if(t.variant==='chairL'||t.variant==='chairR')return chairPlacement(this,at,hit,guide,t.variant);
      const n = t.size;
      const aromatic = !!t.aromatic;
      const flip=aromatic&&!!this.cursor?.shiftKey;
      if (hit?.type === 'bond') {
        const b = doc.bonds.get(hit.id);
        const pts = ringOnBond(doc, b, n, guide?.side);
        return { pts, forced: { 0: b.a, 1: b.b }, kekule: aromatic, flip, n };
      }
      if (hit?.type === 'atom') {
        const a = doc.atoms.get(hit.id);
        const bl = this.bondLengthFor(hit.id);
        const capacity=availableSites(doc,a);
        if(!capacity)return {blocked:true,site:true};
        const viaBond = sprout || capacity<(aromatic ? 3 : 2) || !tplAtomPlain(a);
        if (viaBond) {
          const dir = direction(hit.id);
          const anchor = v.add(a, v.mul(dir, bl));
          const R = circumradius(n, bl);
          const center = v.add(anchor, v.mul(dir, R));
          const a0 = Math.atan2(anchor.y - center.y, anchor.x - center.x);
          const pts = [];
          for (let k = 0; k < n; k++) pts.push({ x: center.x + Math.cos(a0 + (k * 2 * Math.PI) / n) * R, y: center.y + Math.sin(a0 + (k * 2 * Math.PI) / n) * R });
          const conflict=sproutConflict(this,pts,bl,hit.id);
          if(conflict)return {blocked:true,conflict};
          return { pts, forced: {}, kekule: aromatic, flip, n, linkFrom: hit.id };
        }
        const pts = ringOnAtom(doc, hit.id, n, bl, direction(hit.id));
        return { pts, forced: { 0: hit.id }, kekule: aromatic, flip, n };
      }
      const start = angle != null ? defaultRingStart(n) + angle : undefined;
      const pts = ringAt(at, n, this.bl, start);
      return { pts, forced: {}, kekule: aromatic, flip, n };
    }
    const tpl = t.tpl;
    if (!tpl) return null;
    let note = null;
    if (hit?.type === 'bond') {
      const b = doc.bonds.get(hit.id);
      const r = tpl.fuse === false ? null : tplOnBond(doc, tpl, b, this.bondLengthFor(b.a), guide?.side);
      if (!r && guide?.side && tplOnBond(doc,tpl,b,this.bondLengthFor(b.a))) return {blocked:true};
      if (r) return { pts: r.pts, forced: r.map, tpl, fused: true, mirror: r.mirror };
      // Not fusable here – a chain or cage template, or no ring edge whose
      // atoms fit this bond's atoms (fusing would drop the template's
      // heteroatoms): attach through the nearer end of the bond instead.
      const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
      note = this.tplBondNote(tpl, A, B);
      hit = { type: 'atom', id: Math.hypot(A.x - at.x, A.y - at.y) <= Math.hypot(B.x - at.x, B.y - at.y) ? b.a : b.b };
    }
    if (hit?.type === 'atom') {
      const a = doc.atoms.get(hit.id);
      const bl = this.bondLengthFor(hit.id);
      const dir = direction(hit.id);
      const capacity=availableSites(doc,a);
      if(!capacity)return {blocked:true,site:true};
      if (!sprout&&shareSite(doc,a,tpl,capacity)) {
        const pts = tplAlongDirection(tpl, a, dir, bl, false, { doc, at: hit.id });
        return { pts, forced: { [tpl.attach || 0]: hit.id }, tpl, note, mirror: pts.mirrored };
      }
      const anchor = v.add(a, v.mul(dir, bl));
      const pts = tplAlongDirection(tpl, anchor, dir, bl, false, { doc, from: hit.id });
      const conflict=sproutConflict(this,pts,bl,hit.id,tpl);
      if(conflict)return {blocked:true,conflict};
      return { pts, forced: {}, tpl, linkFrom: hit.id, note, mirror: pts.mirrored };
    }
    return { pts: tplOnEmpty(tpl, at, this.bl, angle || 0), forced: {}, tpl };
  }

  // why a template clicked onto bond A–B is attached to an atom instead of
  // fused: {hint} for the status bar while hovering, {text} after placing
  tplBondNote(tpl, A, B) {
    const why = tplFusion(tpl);
    if (why === 'chain') return { hint: tr('单击：连到键端（链状模板不能稠合）'), text: tr('已连到键端（链状模板不能稠合）') };
    if (why === 'cage') return { hint: tr('单击：连到键端（该模板不支持稠合）'), text: tr('已连到键端（该模板不支持稠合）') };
    // ring template, but no ring edge whose atoms fit this bond's atoms: say
    // what fusing would have lost
    const kept = new Set();
    for (const a of tpl.atoms) {
      if ((a.el || 'C') !== 'C' || a.label) kept.add(a.label || a.el);
      if (a.rad) kept.add(tr('自由基'));
      if (a.iso) kept.add(tr('同位素标记'));
      if (a.charge && (a.el || 'C') === 'C') kept.add(tr('电荷'));
      if (a.hc != null) kept.add(tr('指定的氢数'));
    }
    const het = [...kept].slice(0, 4).join(listSep()) || tr('模板原子');
    const what = /^[A-Za-z]/.test(het) ? ` ${het}` : het; // a space before element symbols
    return {
      hint: tr('单击：连到键端（稠合会丢掉{0}）', what),
      text: tr('已连到键端，保留了{0}', what),
    };
  }

  placementStyle(pl,hit) {
    const like=pl.linkFrom ?? (hit?.type==='atom' ? hit.id : hit?.type==='bond' ? this.doc.bonds.get(hit.id).a : null);
    return [this.bondLengthFor(like),this.sidFor(like)];
  }

  tplPreview(at, hit, guide = null) {
    const pl = this.computePlacement(at, hit, guide);
    if(pl?.conflict)return {blocked:'occupied',target:pl.conflict};
    if (!pl || pl.blocked) return null;
    const state={note:pl.note||null,fused:!!pl.fused,link:pl.linkFrom!=null};
    const projected=new Map();
    const svg = templateInk(this,pl,...this.placementStyle(pl,hit),ACCENT,projected);
    if(projected.size)state.chainLabels=projected;
    if (svg===false) return pl.conflict ? {blocked:'occupied',target:pl.conflict} : null;
    if (svg) return {...state,svg};
    // An outline remains available for very large templates.
    const lines = [];
    if (pl.tpl) for (const b of pl.tpl.bonds) lines.push([pl.pts[b.a], pl.pts[b.b]]);
    else for (let k = 0; k < pl.n; k++) lines.push([pl.pts[k], pl.pts[(k + 1) % pl.n]]);
    if (pl.linkFrom != null) {
      const start=this.doc.atoms.get(pl.linkFrom),tip=pl.pts[pl.tpl?.attach||0];
      if(!state.chainLabels)state.chainLabels=chainLabels(this,pl.linkFrom,{startP:start,pts:[tip],targets:[]});
      const segment=this.previewSegment(start,tip,pl.linkFrom,null,state.chainLabels);
      if(segment)lines.push(segment);
    }
    return { lines, ...state };
  }

  finishTemplate(d, p) {
    const doc = this.doc;
    const pl = this.computePlacement(d.start, d.hit, d.guide);
    if (!pl) return;
    if (pl.blocked) {
      this.app.ui?.toast(pl.site?new SiteError().message:pl.conflict?
        tr('与已有结构重叠，请调整方向。'):tr('原子属性冲突，未合并'),'info');
      return;
    }
    let res;
    try {
      if (!this.history.run(()=>{ res=stamp(doc,pl,...this.placementStyle(pl,d.hit)); })) return;
    } catch(error) {
      if(!(error instanceof SiteError))throw error;
      this.app.ui?.toast(error.message,'info');
      this.requestRender();
      return;
    }
    const notes = [];
    if (pl.note) notes.push(pl.note.text);
    if (res.unmerged) notes.push(tr('{0} 个模板原子与已有原子重叠，已分开保留', res.unmerged));
    if (notes.length) this.app.ui?.toast(notes.join(clauseSep()), 'info', this.app.undoAction(), 7000, {owner:this.doc, revision:this.doc.version});
  }

  // ---------------------------------------------------------------- click tools
  handleClickTool(d, p) {
    const doc = this.doc;
    const t = this.tool;
    const hit = d.hit;
    if (t.kind === 'ringfill') { clickRing(this, p); return; }
    if (t.kind === 'charge') {
      if (hit?.type !== 'atom') return;
      this.begin();
      const a = doc.atoms.get(hit.id);
      a.charge = clamp((a.charge || 0) + t.delta, -MAX_ATOM_CHARGE, MAX_ATOM_CHARGE);
      doc.touch();
      this.commit();
      return;
    }
    if (t.kind === 'radical') {
      if (hit?.type !== 'atom') return;
      this.begin();
      const a = doc.atoms.get(hit.id);
      a.rad = ((a.rad || 0) + 1) % 3;
      doc.touch();
      this.commit();
      return;
    }
    if (t.kind === 'text') {
      if (hit?.type === 'text') { this.editText(hit.id); return; }
      if (hit?.type === 'atom') { this.editAtomLabel(hit.id); return; }
      this.insertText(p.x, p.y - doc.style.captionSize * 0.9);
      return;
    }
  }

  finishArrow(d, p) {
    const doc=this.doc;
    // Only a click gets the standard arrow. A deliberate short drag
    // keeps the previewed direction and length at every zoom level.
    const end=d.moved?d.end:{x:d.start.x+this.bl*2.6,y:d.start.y};
    if(!end||v.dist(d.start,end)*this.zpx<2)return;
    this.begin();
    const r=doc.addArrow(d.start.x,d.start.y,end.x,end.y,this.arrowProps());
    if(!this.commit()||doc!==this.doc)return;
    // The release can be far from the snapped endpoint. Keep that exact
    // pointer position with the new arrow's redo step, not its undo.
    activateArrow(this,r,true,d.moved?p:null);
  }

  // ---------------------------------------------------------------- hover previews & keys
  updatePreview(p, h) {
    const t = this.tool;
    if(t.kind==='chain'&&!this.drag&&this.cursor?.altKey){
      const d={start:p,from:h?.type==='atom'?h.id:null};
      if(recallChain(this.history,d,this.cursor)){
        this.preview=this.chainPreview(d,p,this.cursor);
        return;
      }
    }
    if (t.kind === 'ring' || t.kind === 'tpl') {
      const old=this.preview;
      this.preview = this.tplPreview(p, h && (h.type === 'atom' || h.type === 'bond') ? h : null,
        h?.type==='atom'&&this.cursor?.altKey?{sprout:true}:null);
      if(h?.type==='atom'&&h.id===this.hover?.id&&old?.link!==this.preview?.link)this.app.ui?.updateHint();
    } else if ((t.kind === 'bond'||t.kind==='chain') && h?.type === 'atom' && !this.drag) {
      const a = this.doc.atoms.get(h.id);
      const plan=automaticBond(this,h.id,this.bondProps().order);
      this.preview = plan ? {bond:this.bondPreview(a,plan.p,h.id),target:plan.target} : null;
    } else if (OBJECT_TOOLS.has(t.kind) && !this.drag) this.preview = hoverObject(this, p, h);
    else this.preview = null;
  }

  // keyboard shortcuts acting on the hovered object; returns true if handled
  hoverKey(e) {
    const h = this.hover;
    if (h && this.cursor && this.mouseDoc) {
      const {clientX,clientY}=this.cursor;
      const actual = this.svg.contains(document.elementFromPoint(clientX,clientY)) && this.hitTest(this.eventDoc(this.cursor));
      if (!actual || actual.type!==h.type || actual.id!==h.id) {
        // An inspector, a tab switch or a moved selection may have replaced
        // the old target without a pointermove. Never edit by stale id.
        this.setHover(null);
        this.preview=null;
        this.requestOverlay();
        return false;
      }
    }
    if (!h) return false;
    const doc = this.doc;
    const k = e.key;
    if (h.type === 'atom') {
      const a = doc.atoms.get(h.id);
      if (!a) return false;
      if (!e.ctrlKey && !e.metaKey && !e.altKey && k.length === 1 && atomKey(this, a, e)) return true;
      if (k === '+' || k === '=') { this.begin(); a.charge = clamp((a.charge || 0) + 1, -MAX_ATOM_CHARGE, MAX_ATOM_CHARGE); doc.touch(); this.commit(); return true; }
      if (k === '-' || k === '_') { this.begin(); a.charge = clamp((a.charge || 0) - 1, -MAX_ATOM_CHARGE, MAX_ATOM_CHARGE); doc.touch(); this.commit(); return true; }
      if (k === '.') { this.begin(); a.rad = ((a.rad || 0) + 1) % 3; doc.touch(); this.commit(); return true; }
      if (k === 'Enter' || k === 'F2') { this.editAtomLabel(h.id); return true; }
      if (k === 'Delete' || k === 'Backspace') { this.deleteItem(h); return true; }
    }
    if (h.type === 'bond') {
      const b = doc.bonds.get(h.id);
      if (!b) return false;
      if (!e.ctrlKey && !e.metaKey && !e.altKey && k.length === 1 && bondKey(this, b, e)) return true;
      if (k === 'Delete' || k === 'Backspace') { this.deleteItem(h); return true; }
    }
    if ((h.type === 'text' || h.type === 'arrow' || h.type === 'graphic') && (k === 'Delete' || k === 'Backspace')) { this.deleteItem(h); return true; }
    if (h.type === 'graphic' && (k === 'Enter' || k === 'F2')) return this.editMark(h.id, this.mouseDoc);
    if (h.type === 'text' && (k === 'Enter' || k === 'F2')) { this.editText(h.id); return true; }
    return false;
  }

  // ---------------------------------------------------------------- in-place editing
  editAtomLabel(aid) {
    const a = this.doc.atoms.get(aid);
    if (!a) return;
    this.finishEditing(true);
    startLabelEdit(this, {
      type: 'atom', id: aid, value: labelEditText(this.doc, a), maxLength: MAX_ATOM_LABEL,
      point: a, size: metrics(this.doc.styleOf(a)).size, name: tr('原子标签'),
    });
  }

  // type the subscript (or, near the top, the superscript) of a bracket
  editMark(gid, p) {
    const g = this.doc.graphics.get(gid);
    if (g?.kind !== 'bracket') return false;
    this.finishEditing(true);
    const geom = this.scene.graphicGeom.get(gid), top = p && geom?.box && p.y < (geom.box.y1 * 2 + geom.box.y2) / 3;
    const key = top ? 'sup' : 'sub', left = g.side === 'left', pts = graphicPoints(g).sort((a, b) => (left ? a.x - b.x : b.x - a.x)).slice(0, 2);
    const at = pts.sort((a, b) => (top ? a.y - b.y : b.y - a.y))[0];
    startLabelEdit(this, {
      type: 'mark', id: gid, key, value: g[key] || '', maxLength: MAX_BRACKET_TEXT,
      point: at, size: metrics(this.doc.styleOf(g)).capSize,
      name: top ? tr('上标') : tr('下标'), placeholder: top ? tr('上标') : tr('下标，如 n'),
    });
    return true;
  }

  insertText(x, y, props = {}) {
    this.finishEditing(true);
    this.begin();
    const tx = this.doc.addText(x, y, '', { lineHeight: 1.32, ...props });
    this.history.pending.newText = tx.id;
    this.editText(tx.id, true);
  }

  editCondition(id, side) {
    this.finishEditing(true);
    if (!this.doc.arrows.has(id)) return;
    // Older drawings can contain more than one caption on a side. Edit the
    // last painted one and leave all of the author's other text intact.
    let existing;
    for (const tid of this.doc.arrowCaptions) {
      const a = this.doc.texts.get(tid)?.arrowAnchor;
      if (a?.id === id && a.side === side) existing = tid;
    }
    if (existing != null) this.editText(existing);
    else this.insertText(0, 0, { align: 'center', arrowAnchor: { id, side } });
  }

  editText(tid, isNew = false) {
    const t = this.doc.texts.get(tid);
    if (!t) return;
    this.finishEditing(true);
    this.editing = captionEditor(this,t,isNew);
    this.render();
    this.editing.show();
  }

  finishEditing(commit) {
    const ed = this.editing;
    if (!ed) return;
    this.editing = null;
    const val = ed.input.value;
    (ed.shell || ed.input).remove();
    const doc = this.doc;
    if (ed.type === 'mark') {
      const g = doc.graphics.get(ed.id), text = val.trim();
      if (commit && g && text !== (g[ed.key] || '')) {
        this.begin();
        if (text) g[ed.key] = text.slice(0, MAX_BRACKET_TEXT); else delete g[ed.key];
        doc.touchGeometry();
        this.commit();
        this.onSelectionChange?.();
      }
    } else if (ed.type === 'atom') {
      const a = doc.atoms.get(ed.id);
      if (commit && a && val.trim() !== labelEditText(doc, a)) {
        this.begin();
        applyLabel(doc, a, val);
        this.commit();
      }
    } else if (ed.type === 'text') {
      const t = doc.texts.get(ed.id);
      const pendingNew = !!(this.history.pending && this.history.pending.newText === ed.id);
      // Typing has not changed the model. Escape leaves the original text
      // (including automatic-name provenance) untouched; a new empty box
      // belongs to the uncommitted insertion step and is rolled back.
      if (!commit) {
        if (pendingNew) this.history.cancel();
        this.render();
        this.svg.focus({ preventScroll: true });
        return;
      }
      if (t) {
        if (pendingNew && !val.trim()) {
          this.history.cancel(); // nothing typed into a new text box
        } else {
          if (!pendingNew) this.begin();
          // (a generated name edited by hand is the user's text from then on)
          if (commit && val.trim()) {
            const runs=normalizeTextRuns(val,ed.formattedRuns());
            if (t.text!==val || JSON.stringify(t.runs || [])!==JSON.stringify(runs)) {
              editTextValue(t,val);
              if (runs.length) t.runs=runs; else delete t.runs;
              doc.touch();
            }
          }
          else if (!val.trim()) { doc.texts.delete(ed.id); doc.touch(); }
          this.commit();
        }
      } else if (this.history.pending) this.history.commit();
    }
    this.render();
    this.svg.focus({ preventScroll: true });
  }
}

export function isBondTool(t) { return t.kind === 'bond'; }
export { labelShown, resolveAbbr };
