// Builds a display list (in pt) from the document. The same list drives the
// on-screen SVG, SVG/PNG export, EMF export and hit-testing geometry.

import { layoutText, rotatedBox } from './caption-layout.js';
export { textRuns, layoutText } from './caption-layout.js';
import { analyze, atomKind, eitherDrawnPlain } from './chem.js';
import { isGeometryCentre } from './pt-geometry.js';
import { inspectUnits, repeatBox } from './repeat-units.js';
import {paintAxes,drawingAxes} from './axis-paint.js';
import {etaDepictions,centroidLines} from './eta5-display.js';
import { printableGeometry } from './coordination-display.js';
import { metrics } from './styles.js';
import { textWidth, CAP_HEIGHT, ASCENT, DESCENT } from './textmetrics.js';
import { labelRuns, labelText, anchorRange, linkerText, abbrMol, formulaComposition, splitCharge } from './abbrev.js';
import { elementColor } from './elements.js';
import { separateBridges } from './bond-crossings.js';
import { depthWeight, viewIndex } from './perspective.js';
import { graphicGeometry, graphicBehind, circledBonds, pathBox } from './graphics.js';
import { v, unionBox, normAngle, segIntersect, pointSegDist } from './util.js';
import { endPlace, startsNear, textAsTyped, textRunsTo } from './label-ends.js';

export const SUB_SCALE = 0.72;
export const SUP_SCALE = 0.72;
const SUB_DY = 0.24;
const SUP_DY = -0.42;
const MAX_PATTERN_SEGMENTS = 2048;
const H_FIRST = new Set(['O', 'S', 'Se', 'Te', 'F', 'Cl', 'Br', 'I']);
const INK = '#000000';

// ------------------------------------------------------------------
export function buildScene(doc, opts = {}) {
  const an = analyze(doc);
  const views = viewIndex(doc);
  const items = [];
  const labels = new Map();
  const bondGeom = new Map();
  const textGeom = new Map();
  const arrowGeom = new Map();
  const graphicGeom = new Map();
  const colorOn = doc.settings.atomColors && !opts.mono;
  const eta=etaDepictions(doc,an,opts.only);
  const axes=drawingAxes(doc,an,opts.only);
  const moving=eta||axes?null:opts.moving,redrawn=moving?new Map():null;
  const only = opts.only || null; // {atoms:Set, bonds:Set, texts:Set, arrows:Set, graphics?:Set} for partial export

  for (const a of doc.atoms.values()) {
    if (only && !only.atoms.has(a.id)) continue;
    const L = moving&&!moving.changed.has(a.id) ? moving.prior.labels.get(a.id) : layoutAtom(doc, eta?.neutral.has(a.id)?{...a,charge:0}:a, an, colorOn, opts);
    if (L) labels.set(a.id, L);
  }
  separateMarks(doc,labels,moving,colorOn,an);
  const originalCircles=doc.graphics.size?circledBonds(doc):null;
  const circled=eta?new Set([...(originalCircles||[]),...eta.bonds]):originalCircles;
  for (const b of doc.bonds.values()) {
    if (only && !only.bonds.has(b.id)) continue;
    const reuse=moving&&!moving.changed.has(b.a);
    const g = reuse ? moving.prior.bondGeom.get(b.id) : bondGeometry(doc, b, an, labels, axes?.weights.get(b.id)??depthWeight(views,b), circled, only?.bonds);
    if (!g) continue;
    bondGeom.set(b.id, g);
    if(redrawn&&!reuse)redrawn.set(b.id,g);
  }
  // Never split an already rendered crossing a second time.
  separateBridges(doc,an.rings,redrawn||bondGeom);
  // Drawing objects: ring fills and shapes sent back lie under the structures,
  // the others over everything else, both in stacking order.
  const drawn = [];
  if (doc.graphics.size) {
    const kept = only && doc.graphicsWith(only.atoms, only.graphics);
    const ctx = { labels, exitParam, itemBox: itemBBox };
    for (const g of doc.graphics.values()) {
      if (kept && !kept.has(g.id)) continue;
      const geom = graphicGeometry(doc, g, ctx);
      for (const it of geom.items) it.ref = 'g' + g.id;
      graphicGeom.set(g.id, geom);
      drawn.push({ z: g.z || 0, behind: graphicBehind(g), items: geom.items });
    }
  }
  const repeatGeom=[];
  if(doc.repeatUnits?.length)for(const info of inspectUnits(doc)){
    const {unit,cross}=info;
    if(only&&(!unit.atoms.every(i=>only.atoms.has(i))||cross.some(x=>!only.atoms.has(x.outside))))continue;
    const aid=unit.atoms[0],a=doc.atoms.get(aid);
    if(!a)continue;
    const box=repeatBox(info,id=>doc.atoms.get(id),doc.styleOf(a).bondLength);
    if(!box)continue;
    const g={kind:'bracket',style:unit.shape||'square',sid:a.sid,sub:unit.label,x:box.x,y:box.y,w:box.width,h:box.height,rot:box.angle};
    const geom=graphicGeometry(doc,g,{labels,exitParam,itemBox:itemBBox});
    for(const it of geom.items)it.ref='a'+aid;
    drawn.push({z:0,behind:false,items:geom.items});
    repeatGeom.push({unit,box});
  }
  for (const d of drawn.filter((x) => x.behind).sort((a, b) => a.z - b.z)) items.push(...d.items);
  highlights(doc, only, labels, items);
  if(eta)centroidLines(doc,eta.groups,labels,items,INK);
  for (const [id,g] of bondGeom) {
    for (const it of g.items) { it.ref = 'b' + id; items.push(it); }
  }
  for (const [aid, L] of labels) {
    if (opts.hideLabel === aid) continue;
    for (const it of L.items) { it.ref = 'a' + aid; items.push(it); }
  }
  const textIds = only && doc.outputTextIds(only.atoms, only.texts, only.arrows);
  // (texts and arrows sent back still lie over the structures: their own ink
  // must stay readable)
  const front = [], low = [], base = items.length;
  const place = (o, list) => { if (o.z) (o.z < 0 ? low : front).push({ z: o.z, items: list }); else items.push(...list); };
  for (const t of doc.texts.values()) {
    if (textIds && !textIds.has(t.id)) continue;
    const g = layoutText(doc, t);
    textGeom.set(t.id, g);
    if (opts.hideText === t.id) continue;
    for (const it of g.items) it.ref = 't' + t.id;
    place(t, g.items);
  }
  for (const r of doc.arrows.values()) {
    if (only && !only.arrows.has(r.id)) continue;
    const g = arrowGeometry(doc, r);
    arrowGeom.set(r.id, g);
    for (const it of g.items) it.ref = 'r' + r.id;
    place(r, g.items);
  }
  for (const d of drawn) if (!d.behind) front.push(d);
  if (low.length) items.splice(base, 0, ...low.sort((a, b) => a.z - b.z).flatMap((d) => d.items));
  for (const d of front.sort((a, b) => a.z - b.z)) items.push(...d.items);
  if(axes)paintAxes(doc,axes,items,itemBBox);
  if(opts.stereoGroups)drawStereoGroups(doc,only,items,labels,an.rings);
  return { items, labels, bondGeom, textGeom, arrowGeom, graphicGeom, repeatGeom, bbox: itemsBBox(items) };
}

// Where an annotation (atom number, R/S label) goes around an atom: the
// direction farthest from its bonds, preferring the outside of rings and
// keeping clear of `avoid` (a direction another annotation already takes).
export function annotDirection(doc, aid, rings, avoid) {
  const a = doc.atoms.get(aid);
  const nb = doc.neighbors(aid).map(({ atom }) => Math.atan2(atom.y - a.y, atom.x - a.x));
  const inward = [];
  for (const ri of rings?.byAtom?.get(aid) || []) {
    const c = rings.list[ri].center;
    const d = Math.hypot(c.x - a.x, c.y - a.y);
    if (d > 1e-6) inward.push(Math.atan2(c.y - a.y, c.x - a.x));
  }
  const avoidAng = avoid ? Math.atan2(avoid.y, avoid.x) : null;
  const gap = (p, q) => { const d = Math.abs(normAngle(p - q)); return Math.min(d, 2 * Math.PI - d); };
  let best = null, bestScore = -Infinity;
  for (let k = 0; k < 24; k++) {
    // start at "up-right" so isolated atoms and ties land in the usual place
    const t = -Math.PI / 4 + k * Math.PI / 12;
    let score = nb.length ? Math.min(...nb.map((b) => gap(t, b))) : Math.PI;
    for (const r of inward) if (gap(t, r) < Math.PI / 3) score -= 0.6;
    if (avoidAng != null) { const g = gap(t, avoidAng); if (g < Math.PI / 3) score -= 1.2 * (1 - g / (Math.PI / 3)) + 0.3; }
    if (score > bestScore + 1e-6) { bestScore = score; best = t; }
  }
  return { x: Math.cos(best), y: Math.sin(best) };
}

// Group membership is part of the structure. The editor has a live
// overlay, but printed and copied drawings need their own labels in
// document units. CIP labels and atom numbers remain view settings.
function drawStereoGroups(doc,only,items,labels,rings){
  const groups=doc.stereoGroupLabels?.();
  if(!groups?.size)return;
  const occupied=new Map(),unit=Math.max(1,doc.style.bondLength*2);
  const cell=(x,y)=>Math.floor(x/unit)+','+Math.floor(y/unit);
  const reserve=item=>{
    const box=itemBBox(item);
    if(!box)return;
    const key=cell((box.x1+box.x2)/2,(box.y1+box.y2)/2);
    if(!occupied.has(key))occupied.set(key,[]);
    occupied.get(key).push({box,item});
  };
  for(const it of items)reserve(it);
  for(const [id,s] of groups){
    if(only&&!only.atoms.has(id))continue;
    const a=doc.atoms.get(id),M=metrics(doc.styleOf(a));
    const dir=annotDirection(doc,id,rings,null);
    const neighbours=doc.neighbors(id).map(n=>n.atom);
    const width=labels.get(id)?.box;
    const rx=width?Math.max(a.x-width.x1,width.x2-a.x):0;
    const ry=width?Math.max(a.y-width.y1,width.y2-a.y):0;
    const near=[];
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=occupied.get(cell(a.x+i*unit,a.y+j*unit));
      if(group)for(const obstacle of group)near.push(obstacle);
    }
    const start=Math.atan2(dir.y,dir.x);
    let best=null,score=Infinity;
    // Try the open sector first. In a crowded molecule, try another
    // direction or smaller type before allowing a mark to obscure ink.
    for(const scale of [.56,.50,.44]){
      const size=M.size*scale,w=textWidth(s,size,{family:M.fontName});
      const gap=Math.max(M.lw,size*.12),penalty=(.56-scale)*6;
      if(score<=penalty)break;
      for(let i=0;i<24;i++){
        const step=Math.ceil(i*.5),t=start+(i%2?1:-1)*step*Math.PI/12;
        const base=penalty+step*.065;
        if(base>=score)break;
        const x=Math.cos(t),y=Math.sin(t);
        const min=Math.max(.43*M.bl,Math.abs(x)*(rx+w/2)+Math.abs(y)*(ry+size*.48)+gap*1.6);
        for(const extra of [0,.085,.17,.255,.34]){
          let cost=base+extra;
          if(cost>=score)break;
          const r=min+extra*M.bl;
          const it={t:'text',ref:'a'+id,x:a.x+x*r-w/2,y:a.y+y*r+size*CAP_HEIGHT/2,
            s,size,font:M.fontName,bold:false,italic:false,c:INK};
          const rect=itemBBox(it);
          // A clear space nearer the next stereocentre is misleading.
          const centre={x:(rect.x1+rect.x2)/2,y:(rect.y1+rect.y2)/2};
          const target=v.dist(a,centre);
          for(const atom of neighbours){
            const d=v.dist(atom,centre)-target;
            if(d<gap)cost+=(d<0?4:0)+.2*(gap-d)/gap;
          }
          for(const {box:b,item}of near){
            const dx=Math.min(b.x2,rect.x2)-Math.max(b.x1,rect.x1);
            const dy=Math.min(b.y2,rect.y2)-Math.max(b.y1,rect.y1);
            if(dx<=-gap||dy<=-gap)continue;
            if(item.t==='line'){
              // A diagonal leaves most of its bounding box empty.
              const ax=item.x2-item.x1,ay=item.y2-item.y1;
              const dist=Math.abs(ax*(rect.y1+rect.y2-2*item.y1)-ay*(rect.x1+rect.x2-2*item.x1));
              const pad=item.w+2*gap;
              if(dist>Math.abs(ax)*(rect.y2-rect.y1+pad)+Math.abs(ay)*(rect.x2-rect.x1+pad))continue;
            }
            const text=item.t==='text';
            const area=(dx+gap)*(dy+gap)/(size*size);
            cost+=text&&dx>0&&dy>0 ? 25+80*area : 1+area;
            if(cost>=score)break;
          }
          if(cost<score){score=cost;best=it;}
        }
      }
    }
    if(best){items.push(best);reserve(best);}
  }
}

// Highlighted atoms and bonds: a broad band of colour under the ink.
function highlights(doc, only, labels, items) {
  const bands = [], discs = [];
  for (const b of doc.bonds.values()) {
    if (!b.hl || (only && !only.bonds.has(b.id))) continue;
    const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
    bands.push({ t: 'line', x1: A.x, y1: A.y, x2: B.x, y2: B.y, w: doc.styleOf(b).bondLength * 0.5, c: b.hl, cap: 'round', ref: 'b' + b.id });
  }
  for (const a of doc.atoms.values()) {
    if (!a.hl || (only && !only.atoms.has(a.id))) continue;
    const bl = doc.styleOf(a).bondLength, box = labels.get(a.id)?.hidden === false ? labels.get(a.id).box : null;
    if (box && box.x2 - box.x1 > bl * 0.62) {
      const y = (box.y1 + box.y2) / 2, w = box.y2 - box.y1 + bl * 0.24;
      discs.push({ t: 'line', x1: box.x1 + w * 0.3, y1: y, x2: box.x2 - w * 0.3, y2: y, w, c: a.hl, cap: 'round', ref: 'a' + a.id });
    } else discs.push({ t: 'circle', cx: a.x, cy: a.y, r: bl * 0.34, fill: a.hl, ref: 'a' + a.id });
  }
  items.push(...bands, ...discs);
}

// ------------------------------------------------------------------
// atom labels

function neighborDirs(doc, a) {
  const out = [];
  for (const { atom } of doc.neighbors(a.id)) {
    const d = { x: atom.x - a.x, y: atom.y - a.y };
    const l = Math.hypot(d.x, d.y);
    if (l > 1e-6) out.push({ x: d.x / l, y: d.y / l });
  }
  return out;
}

export function labelFacesLeft(dirs, el) {
  if (!dirs.length) return H_FIRST.has(el);
  const sx = dirs.reduce((s, d) => s + d.x, 0);
  return sx > 0.12;
}

// The side the text of an atom's label runs to: along one of its bonds where
// the drawing says so (see label-ends.js), else the side with more room.
export function labelRunsLeft(doc, a, dirs) {
  const to = textRunsTo(doc, a), dx = to ? to.x - a.x : 0;
  return Math.abs(dx) > 1e-3 ? dx < 0 : labelFacesLeft(dirs, 'C');
}

export function labelShown(doc, a, deg) {
  if (a.label) return true;
  if (a.el !== 'C') return true;
  if (deg === 0 || a.iso || a.cshow || doc.settings.showCarbonLabels) return true;
  // The central carbon in C=C=C separates two collinear double bonds.
  if(deg===2&&doc.neighbors(a.id).every(n=>n.bond.order===2))return true;
  // A charge floating between a triple bond and an arrow is ambiguous.
  if(a.charge && doc.neighbors(a.id).some(n=>n.bond.order===9))return true;
  if (deg === 1 && doc.settings.showTerminalMethyl) return true;
  return false;
}

function chargeText(q) {
  if (!q) return '';
  const n = Math.abs(q);
  return (n > 1 ? n : '') + (q > 0 ? '+' : '−');
}

// Runs: {s, x, y, size, italic, bold, c, kind}
function pushRun(runs, s, x, yb, size, kind, c, extra = {}) {
  const sz = kind === 'sub' ? size * SUB_SCALE : kind === 'sup' ? size * SUP_SCALE : size;
  const y = kind === 'sub' ? yb + SUB_DY * size : kind === 'sup' ? yb + SUP_DY * size : yb;
  const w = textWidth(s, sz, extra);
  runs.push({ s, x, y, size: sz, w, kind, c, ...extra });
  return w;
}

function runShape(r, margin, round) {
  const top = r.y - CAP_HEIGHT * r.size;
  const bot = r.y + (r.descender ? DESCENT * r.size : 0.02 * r.size);
  const s = { x1: r.x - margin, y1: top - margin, x2: r.x + r.w + margin, y2: bot + margin };
  if (r.main) s.main = true;
  s.r = round ? Math.min(s.x2 - s.x1, s.y2 - s.y1) / 2 : Math.min(s.x2 - s.x1, s.y2 - s.y1) * 0.3;
  // At 45 degrees a round corner cuts (1 - 1/sqrt(2)) * radius
  // into the box. Keep two-letter symbols inside the clipping shape
  // even when a short bond calls for a compact margin.
  if(r.main && r.s.length>1)s.r=Math.min(s.r,3.4*margin);
  // A narrow preset may leave barely one stroke between the label
  // and its box. Reserve room for the round end of a sloping bond
  // next to an upright stem or full-width top bar. Keep the round
  // corners at the open edges of C, O and G.
  if(r.main && (/^[BDEFHIKLMNPRT]/.test(r.s)||/[il]$/.test(r.s))){
    const extra=Math.max(0,margin-.115*r.size);
    s.r=Math.min(s.r,2.42*margin+4*extra);
  }
  return s;
}

// what labelText has to know of the bonds of an atom
export function labelBonds(doc, a) {
  const nb = doc.neighbors(a.id);
  return { free: !nb.length, typed: nb.length > 1 && textAsTyped(doc, a), bonds: Math.min(6, nb.reduce((s, { bond }) => s + (bond.order === 9 ? 0 : bond.order), 0)) };
}

function layoutAtom(doc, a, an, colorOn, opts) {
  const style = doc.styleOf(a);
  const M = metrics(style);
  const rec = an.info.get(a.id);
  const deg = doc.degree(a.id);
  const dirs = neighborDirs(doc, a);
  const S = M.size;
  const font = M.fontName;
  const shown = labelShown(doc, a, deg);
  const items = [];
  const runs = [];
  let shapes = [];
  const yb = a.y + (CAP_HEIGHT * S) / 2;
  let tail;

  if (!shown) {
    // implicit carbon: decorations only
    const deco = decorations(doc, a, M, dirs, colorOn, null);
    if (!deco.length) return null;
    return { hidden: true, items: deco, shapes: [], box: itemsBBox(deco) };
  }

  if (a.label) {
    const kind = atomKind(a);
    const left = deg > 0 && labelRunsLeft(doc, a, dirs);
    const { text, charge, numbers } = labelText(a.label, kind, left, labelBonds(doc, a));
    const color = a.color || (colorOn && kind.kind === 'abbr' ? elementColor(abbrMol(kind.abbr)?.atoms[0]?.el || 'C') : INK);
    const rr = labelRuns(text, { numbers });
    let x = 0;
    const charIdx = [];
    for (const r of rr) {
      const kindR = r.sub ? 'sub' : r.sup ? 'sup' : 'norm';
      const start = x;
      const w = pushRun(runs, r.s, x, yb, S, kindR, color, { italic: !!r.italic, family: font });
      charIdx.push({ start: r.at, end: r.at + r.s.length, x: start, run: runs[runs.length - 1] });
      x += w;
    }
    // locate anchor character center
    const centre = (s0, e0) => {
      for (const ci of charIdx) {
        if (s0 >= ci.start && s0 < ci.end) {
          const r = ci.run;
          const pre = r.s.slice(0, s0 - ci.start);
          const mid = r.s.slice(s0 - ci.start, Math.min(e0, ci.end) - ci.start);
          return ci.x + textWidth(pre, r.size, { italic: r.italic, family: font }) + textWidth(mid, r.size, { italic: r.italic, family: font }) / 2;
        }
      }
      return 0;
    };
    let ax = centre(...anchorRange(text, left, numbers));
    // Keep CH2 and NH intact. A horizontal bond must clear the H and
    // subscript. A steep bond goes to C or N. The virtual edge stands
    // half a C/N width in, as when reading the label the other way.
    if (deg === 2 && a.nick?.links?.length === 2 && /(?:CH2|NH)$/.test(text)) {
      const pair = linkerText(a.nick);
      if (pair && a.label === pair[0] && text === pair[left ? 1 : 0]) {
        const i = text.length - (text.endsWith('NH') ? 2 : 3);
        const c = centre(i, i + 1);
        const half = textWidth(text[i], S, { family: font }) / 2;
        const gap = x - half - c;
        if (left) {
          const base = doc.neighbors(a.id).find(n => !endPlace(n.bond, a))?.atom;
          if (base) {
            const d = v.sub(base, a);
            const t = d.x > 0 ? Math.max(0, Math.min(1, 2 * (1 - Math.abs(d.y / d.x)))) : 0;
            ax = c + t * gap;
          }
        }
        tail = { place: left ? 0 : a.nick.links.find(k => k), half: half + M.margin, height: CAP_HEIGHT * S / 2 + M.margin,
          extra: left ? x - half - ax : gap, length: M.bl, below: text.endsWith('2') ? SUB_DY * S : 0 };
      }
    }
    // The superscript in R² is part of the site identifier. Keep it to the
    // right of R, but leave the terminal bond the same clearance on both
    // ends. Anchoring on R alone lets its index cover the N–R stroke.
    if (deg === 1 && (numbers === 'index' || text.includes('^')) &&
        /^(?:R|Ar|X|Y|Z|L|Q|PG|G)(?:[′″']*\d+(?:-\d+|[a-z])?[′″']*|[′″']+|\^(?:[a-zA-Z]|\{[^{}]+\}))$/.test(text)) {
      const base = runs.find(r => r.kind === 'norm');
      if (base) {
        const edge = left ? base.s.at(-1) : base.s[0];
        const half = textWidth(edge, base.size, { italic: base.italic, family: font }) / 2;
        ax = left ? x - half : half;
      }
    }
    const dx = a.x - ax;
    for (const r of runs) r.x += dx;
    if (a.iso && rec?.anchor) {
      // A nickname may not spell the element (Et, Ph) and can face either
      // direction. Place the isotope and its element above the attachment.
      const isotope = String(a.iso) + rec.anchor.el;
      const width = textWidth(isotope, S * SUP_SCALE, {family: font});
      pushRun(runs, isotope, a.x - width / 2, yb - 0.55 * S, S, 'sup', color, {family: font});
    }
    if (a.charge || charge) placeCharge(doc, a, a.charge || charge, runs, S, yb, color, font, M);
  } else {
    const isD = a.el === 'H' && a.iso === 2;
    const isT = a.el === 'H' && a.iso === 3;
    const sym = isD ? 'D' : isT ? 'T' : a.el;
    const iso = a.iso && !isD && !isT ? String(a.iso) : '';
    const h = rec ? rec.h : 0;
    const color = a.color || (colorOn ? elementColor(a.el) : INK);
    const right = taken(dirs, 1, 0);
    let left = h > 0 && right !== taken(dirs, -1, 0) ? right : labelFacesLeft(dirs, a.el);
    const wSym = textWidth(sym, S, { family: font });
    const xSym = a.x - wSym / 2;
    const wH = h > 0 ? textWidth('H', S, { family: font }) : 0;
    const wHn = h > 1 ? textWidth(String(h), S * SUB_SCALE, { family: font }) : 0;
    const wIso = iso ? textWidth(iso, S * SUP_SCALE, { family: font }) : 0;
    let stack = h > 0 ? hydrogenRow(dirs) : 0;
    // A trigonal centre can have bonds in all four label sectors.
    // Its direction sum may be zero even if a bond runs through H.
    if (h === 1 && dirs.length === 3 && !stack && right && taken(dirs, -1, 0)) {
      const [x,y] = [[0,-1],[0,1],[-1,0],[1,0]].sort(([x,y],[u,v]) => {
        const d = toward(dirs,x,y) - toward(dirs,u,v);
        return Math.abs(d) < 1e-8 ? 0 : d;
      })[0];
      stack = y;
      if (!stack) left = x < 0;
    }
    // Below a lateral H₂, the subscript reaches further than H alone.
    if (h >= 2 && !stack && dirs.length === 2 && toward(dirs,left ? -1 : 1,0) > .34 &&
        toward(dirs,0,-1) < .3) stack = -1;
    if (stack) {
      if (iso) pushRun(runs, iso, xSym - wIso, yb, S, 'sup', color, { family: font });
      pushRun(runs, sym, xSym, yb, S, 'norm', color, { family: font, main: true });
      // Centre the complete H₂ row. Reserve its descending subscript
      // above the atom so the upper-right bond is not clipped to a stub.
      const xH = a.x - (wH + wHn) / 2;
      const yH = yb + stack * S * (H_ROW + (stack < 0 && h > 1 ? SUB_DY : 0));
      pushRun(runs, 'H', xH, yH, S, 'norm', color, { family: font, isH: true, row: stack });
      if (h > 1) pushRun(runs, String(h), xH + wH, yH, S, 'sub', color, { family: font, isH: true, row: stack });
    } else if (left && h > 0) {
      const xIso = xSym - wIso;
      const xH = xIso - wH - wHn;
      pushRun(runs, 'H', xH, yb, S, 'norm', color, { family: font, isH: true });
      if (h > 1) pushRun(runs, String(h), xH + wH, yb, S, 'sub', color, { family: font, isH: true });
      if (iso) pushRun(runs, iso, xIso, yb, S, 'sup', color, { family: font });
      pushRun(runs, sym, xSym, yb, S, 'norm', color, { family: font, main: true });
    } else {
      if (iso) pushRun(runs, iso, xSym - wIso, yb, S, 'sup', color, { family: font });
      pushRun(runs, sym, xSym, yb, S, 'norm', color, { family: font, main: true });
      let x = xSym + wSym;
      if (h > 0) {
        x += pushRun(runs, 'H', x, yb, S, 'norm', color, { family: font, isH: true });
        if (h > 1) x += pushRun(runs, String(h), x, yb, S, 'sub', color, { family: font, isH: true });
      }
    }
    const geometry = isGeometryCentre(a) && printableGeometry(doc, a, an, opts.only);
    if (geometry) {
      const label = geometry + '-', size = 0.78 * S;
      const leftEdge = Math.min(...runs.map(r => r.x));
      pushRun(runs, label, leftEdge - textWidth(label, size, { family: font, italic: true }), yb, size, 'norm', color, { family: font, italic: true });
    }
    if (a.charge) placeCharge(doc, a, a.charge, runs, S, yb, color, font, M);
  }
  for (const r of runs) {
    items.push({ t: 'text', x: r.x, y: r.y, s: r.s, size: r.size, font, italic: !!r.italic, bold: false, c: r.c, textLine: 'atom:'+a.id+(r.row ? ':h' : '') });
    shapes.push(runShape(r, M.margin, r.main || runs.length === 1));
  }
  // radical dots for labelled atoms: above the label
  if (a.rad || a.lp) {
    const deco = decorations(doc, a, M, dirs, colorOn, shapes);
    items.push(...deco);
  }
  const box = shapes.reduce((acc, s) => unionBox(acc, { x1: s.x1 + M.margin, y1: s.y1 + M.margin, x2: s.x2 - M.margin, y2: s.y2 - M.margin }), null);
  return { hidden: false, items, shapes, runs, box, tail };
}

// A hydrogen between two bonds (the N–H of a chain, carbazole, piperidine)
// goes above or below the symbol, on the side with more room: 1 below, -1
// above, 0 beside it as usual. Beside the symbol it would cover most of a bond.
const H_ROW = 0.92; // line distance in font sizes
const toward = (dirs, x, y) => dirs.reduce((m, d) => Math.max(m, d.x * x + d.y * y), -1);
// (a bond 60° away, as at a centre with three of them, leaves room for the H)
const taken = (dirs, x, y) => toward(dirs, x, y) > 0.52;
export function hydrogenRow(dirs) {
  if (!taken(dirs, 1, 0) || !taken(dirs, -1, 0)) return 0;
  const way = toward(dirs, 0, -1) < toward(dirs, 0, 1) - 1e-6 ? -1 : 1;
  return taken(dirs, 0, way) ? 0 : way;
}

export function segHitsBox(p, q, b) {
  // Liang–Barsky clip test
  let t0 = 0, t1 = 1;
  const dx = q.x - p.x, dy = q.y - p.y;
  const tests = [[-dx, p.x - b.x1], [dx, b.x2 - p.x], [-dy, p.y - b.y1], [dy, b.y2 - p.y]];
  for (const [pp, qq] of tests) {
    if (Math.abs(pp) < 1e-12) { if (qq < 0) return false; continue; }
    const r = qq / pp;
    if (pp < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

function boxesHit(a, b) { return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1; }

// Put the charge sign next to a labelled atom where no bond passes: inline
// superscript after the label first, then around the label.
function placeCharge(doc, a, charge, runs, S, yb, color, font, M) {
  const s = chargeText(charge);
  const sz = S * SUP_SCALE;
  const w = textWidth(s, sz, { family: font });
  const hgt = CAP_HEIGHT * sz;
  const nbrs = doc.neighbors(a.id);
  const acceptor = nbrs.some(n=>n.bond.order===9 && n.bond.b===a.id);
  const donor = nbrs.some(n=>n.bond.order===9 && n.bond.a===a.id);
  const crowded = nbrs.length >= 2 && !acceptor && !donor && !a.label &&
    nbrs.some(({atom}) => labelShown(doc, atom, doc.degree(atom.id)));
  const gap = Math.max(0.3, M.margin * 0.35);
  const labelBoxes = runs.map((r) => ({ x1: r.x, y1: r.y - CAP_HEIGHT * r.size, x2: r.x + r.w, y2: r.y + 0.02 * r.size }));
  const clear = (bx) => {
    for (const {atom,bond} of nbrs) {
      // A dative arrow has two flanks beyond the bond centreline.
      // A terminal sign must also clear the label clipping margin. Otherwise
      // a left-hand O− can swallow the entire single bond to a phosphorus.
      const pad = bond.order===9 && bond.b===a.id ? Math.max(gap, M.lw/2 + M.bl*.23*.42)
        : donor && bond.order===3 ? M.spacing+M.lw/2
        : nbrs.length===1 ? M.margin + M.lw/2 : gap;
      const big = { x1: bx.x1 - pad, y1: bx.y1 - pad, x2: bx.x2 + pad, y2: bx.y2 + pad };
      if (segHitsBox(a, atom, big)) return false;
    }
    return true;
  };
  const freeOfLabel = (bx) => !labelBoxes.some((lb) => boxesHit(lb, bx));
  // 1) inline superscript after the label (of the symbol's own line)
  const right = runs.reduce((m, r) => (r.row ? m : Math.max(m, r.x + r.w)), -Infinity);
  const ySup = yb + SUP_DY * S;
  const inline = { x1: right, y1: ySup - hgt, x2: right + w, y2: ySup };
  const beside = { family: font, sign: 'inline' };
  // On a terminal anion, place the sign away from a neighbouring H.
  if (!a.iso && charge < 0 && !acceptor && nbrs.length === 1 &&
      nbrs[0].atom.x > a.x && doc.degree(nbrs[0].atom.id) === 3 && analyze(doc).info.get(nbrs[0].atom.id)?.h) {
    const edge = Math.min(...runs.map(r => r.x)), x = edge-w;
    const box = {...inline, x1:x, x2:edge};
    if (clear(box) && freeOfLabel(box)) { pushRun(runs,s,x,yb,S,'sup',color,beside); return; }
  }
  if (clear(inline) && freeOfLabel(inline)) {
    // A superscript can clear the ink but its clipping margin can
    // still truncate a horizontal single bond between two labels.
    // Lift it only when the complete sign fits above that bond.
    const lift=ySup+.02*sz+M.margin+M.lw/2-a.y;
    if(lift>0&&lift<=S*.25&&nbrs.length>1&&nbrs.some(({atom,bond})=>
        bond.order===1&&!bond.stereo&&atom.x>a.x&&Math.abs(atom.y-a.y)<M.lw/2&&
        labelShown(doc,atom,doc.degree(atom.id)))){
      const up={...inline,y1:inline.y1-lift,y2:inline.y2-lift};
      if(clear(up)&&freeOfLabel(up)){pushRun(runs,s,right,yb-lift,S,'sup',color,beside);return;}
    }
    pushRun(runs,s,right,yb,S,'sup',color,beside);return;
  }
  // Mirror a terminal sign if the upper right is occupied.
  // A charge placed below Cl can be mistaken for a subscript.
  if (!acceptor&&!a.iso&&(donor||nbrs.length===1&&charge<0)) {
    const left=Math.min(...runs.map(r=>r.x));
    if (clear({...inline,x1:left-w,x2:left})) {
      pushRun(runs,s,left-w,yb,S,'sup',color,beside);
      return;
    }
  }
  // a hydrogen above the symbol takes the sign beside it
  const top = runs.filter((r) => r.row < 0);
  if (top.length && !acceptor) {
    const x = Math.max(...top.map((r) => r.x + r.w)), y = top[0].y, bx = { x1: x, y1: y + SUP_DY * S - hgt, x2: x + w, y2: y + SUP_DY * S };
    if (clear(bx) && freeOfLabel(bx)) { pushRun(runs, s, x, y, S, 'sup', color, { family: font, sign: 'apart' }); return; }
  }
  // 2) around the label
  const main = runs.find((r) => r.main) || runs.find((r) => r.x <= a.x && r.x + r.w >= a.x) || runs[0];
  const cx0 = a.x, cy0 = a.y;
  const half = main ? Math.max(main.main ? main.w : 0, CAP_HEIGHT * main.size) / 2 : S * 0.4;
  // H3N+ and Me3N+ on the left: above the nitrogen, not above the figure beside it
  const behind = runs.some((r) => !r.row && r.x < a.x - S * 0.6);
  const directions = acceptor ? [-90,-35,-145,0,180,90] :
    donor&&nbrs.length>=3?[-40,-140,-90,-60,-120,-15,-165,0,180,90]:behind ? [-40,-90,-105,-120,-140,0,180,-15,15,40,140,90] : [-40,-140,-90,0,180,-15,15,40,140,90];
  // Between two labelled endpoints the charge sign needs a gap large
  // enough for the clipping margins. Test the upper bisectors first.
  if (crowded) {
    const angles = nbrs.map(({atom}) => Math.atan2(atom.y-a.y,atom.x-a.x)*180/Math.PI).sort((a,b) => a-b);
    const slots = angles.map((u,i) => {
      const v = angles[i+1] ?? angles[0]+360;
      return {mid:(u+v)/2, gap:v-u};
    });
    const above = t => Math.sin(t.mid*Math.PI/180);
    slots.sort((a,b) => above(a)-above(b) || b.gap-a.gap);
    directions.unshift(...slots.filter(t => t.gap >= 76).map(t => t.mid));
  }
  for (const deg of directions) {
    const ang = (deg * Math.PI) / 180;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    for (let r = half + Math.max(w, hgt) * 0.45; r < half + S * 1.6; r += S * 0.08) {
      const gx = cx0 + dx * r, gy = cy0 + dy * r;
      const bx = { x1: gx - w / 2, y1: gy - hgt / 2, x2: gx + w / 2, y2: gy + hgt / 2 };
      if (!freeOfLabel(bx)) continue;
      if (!clear(bx)) {
        if ((crowded || acceptor || (donor&&nbrs.length>1&&deg<0)) && r < half+S*.8) continue;
        break;
      }
      runs.push({ s, x: bx.x1, y: bx.y2, size: sz, w, kind: 'sup', c: color, family: font, sign: 'apart' });
      return;
    }
  }
  pushRun(runs, s, right, yb, S, 'sup', color, beside);
}

// A mass number is normally upper left and a charge upper right. Rotation
// can put a neighbour or an entire bond below those characters. Only move
// a conflicting superscript, using the rendered labels at both ends.
function separateMarks(doc,labels,moving,colorOn,an,refit=null) {
  const pending=[];
  for(const [id,l] of labels){
    if(l.hidden||!l.runs?.length||moving&&!moving.changed.has(id))continue;
    const a=doc.atoms.get(id);

    if(!(a.iso||a.charge)||a.label||refit&&!refit.has(id))continue;
    const edges=doc.neighbors(id);
    if(!edges.length)continue;
    for(const [i,r]of l.runs.entries())if(r.sign||r.kind==='sup'&&a.iso&&r.s===String(a.iso))
      pending.push({a,l,i,r,edges});
  }
  // Reserve the isotope position first, then move charges out of its
  // way, starting at the most flexible (peripheral) end.
  pending.sort((a,b)=>Number(!!a.r.sign)-Number(!!b.r.sign)||(a.r.sign?1:-1)*(a.edges.length-b.edges.length));
  if(refit)pending.reverse();
  for(const {a,l,i,r,edges} of pending){
    const M=metrics(doc.styleOf(a)),S=l.runs.find(t=>t.main)?.size||M.size,lw=M.lw,iso=!r.sign;
    const local=edges.map(n=>labels.get(n.atom.id)).filter(x=>x&&!x.hidden);
    const around=local.flatMap(x=>x.runs).filter(Boolean);
    const rays=[];
    for(const {atom,bond}of edges){
      const to=labels.get(atom.id);
      const len=v.dist(a,atom);
      if(len<1e-6)continue;
      const dir=v.mul(v.perp(v.sub(atom,a)),M.spacing/len);
      const shifts=bond.order===3?[-1,0,1]:bond.order===2?[-.5,0,.5]:[0];
      for(const f of shifts){
        const p=v.add(a,v.mul(dir,f)),q=v.add(atom,v.mul(dir,f));
        rays.push({p,q,len,to,arrow:bond.order===9});
      }
    }
    const gap=(t,h)=>{
      const dx=Math.max(t.x-h.x-h.w,h.x-t.x-t.w);
      const dy=Math.max(t.y-CAP_HEIGHT*t.size-h.y,h.y-CAP_HEIGHT*h.size-t.y);
      return Math.max(dx,dy);
    };
    // Keep a minus attached to the central symbol of a dense anion.
    // Between two horizontal bonds an inline dash can read as a break.
    const denseMinus=edges.length>=5&&r.sign&&r.s==='−';
    const crowded=denseMinus||around.some(t=>gap(r,t)<lw*.85)||l.runs.some(t=>t.massX!==undefined&&gap(r,t)<.5*lw);
    // Most marks are already clear. Compare to the unmarked symbol so
    // this test does not penalize a label merely for being wide.
    if(!crowded&&!rays.some(({p,q,to,len,arrow})=>{
      const mark=exitParam(p,q,{shapes:[l.shapes[i]]});
      // Reaching the clipping limit can leave a line under a wide mass
      // number at the unlabelled end, even if the segment seems long.
      return (iso&&mark>=.75) || (mark>0 && (1-mark-exitParam(q,p,to))*len < lw*(arrow ? 7 : 4.2));
    }))continue;
    const base={shapes:l.shapes.filter((_,j)=>j!==i&&!(iso&&l.runs[j].sign))};
    for(const ray of rays){
      const {p,q,to,len,arrow}=ray;
      const min=exitParam(p,q,base);
      ray.allowed=Math.max(min,Math.min(iso ? .73 : 1,1-exitParam(q,p,to)-lw*(arrow?7:4.2)/len));
      ray.start=min;
    }
    const main=l.runs.find(h=>h.main);
    const markShape=t=>{
      const b=runShape(t,denseMinus ? Math.min(M.margin,1.35*lw) : M.margin,false);
      if(denseMinus) {
        b.y1+=.24*t.size;
        b.y2-=.24*t.size;
      }
      return b;
    };
    const score=t=>{
      let cost=iso && main ? Math.max(0,gap(t,main)/S-.09)*1.8 : 0;
      for(const h of l.runs){
        if(h===r||iso&&h.sign)continue;
        const spacing=gap(t,h);
        if(spacing<-.01)return Infinity;
        if(t!==r||h.massX!==undefined)cost+=Math.max(0,.65-spacing/lw)*.9;
      }
      for(const h of around){
        const d=gap(t,h)/lw;
        if(d<1)cost+=12*(1-d)**2+(d<.1?500:0);
      }
      if(denseMinus){
        const above=(a.y-t.y+.35*t.size)/S;
        const lateral=Math.abs(t.x+t.w/2-a.x)/S;
        cost+=Math.max(0,.53-above)*2+Math.max(0,above-.77)*1.6+Math.max(0,lateral-.63)*2;
      }
      const shape={shapes:[markShape(t)]};
      for(const {p,q,len,allowed,start} of rays){
        const reach=exitParam(p,q,shape);
        if(reach>allowed)cost+=12+12*((reach-allowed)*len/lw)**2;
        if(reach>start)cost+=(reach-start)*(denseMinus ? 25 : .2);
      }
      return cost;
    };
    let best=r,low=score(r);
    if(low<.04)continue;
    const cx=r.x+r.w/2,cy=r.y-CAP_HEIGHT*r.size/2;
    const angles=iso?[-135,-120,-150,-105,-165,-90,-110,-100,-95,-85,-80,-75,-125,-115,-155,-140,-130]:
      [-45,-135,-90,-30,-150,-60,-120,-15,-165,0,180,45,135,90];
    for(const scale of [1,.87,.78,.70]){
      if(low<.10)break;
      for(const deg of angles){
        const theta=deg*Math.PI/180,dx=Math.cos(theta),dy=Math.sin(theta);
        for(const d of [.66,.71,.76,.82,.88,.94,1,1.08,1.16]){
          const x=a.x+S*d*dx,y=a.y+S*d*dy;
          const penalty=(1-scale)*1.20+Math.hypot(x-cx,y-cy)/S*.15+(d-.66)*(iso ? 1.55 : .48)+
            (dy >= -.15 ? .72 : 0)+(iso&&dx>.01?1.15:0);
          if(penalty>=low)continue;
          const t={...r,size:r.size*scale,w:r.w*scale,x:x-r.w*scale/2,y:y+CAP_HEIGHT*r.size*scale/2};
          const cost=penalty+score(t);
          if(cost<low){low=cost;best=t;}
        }
      }
    }
    if(best===r)continue;
    // Keep the original inline order (e.g. H₃¹³C) for editable exports.
    if(iso){
      best.massX=r.massX??r.x;
      // Preserve the normal upper-left footprint for layout scoring.
      // A rotated drawing can adapt but a fresh drawing should leave room.
      l.inlineMass??={shapes:[l.shapes[i]]};
    }
    else best.sign='apart';
    l.runs[i]=best;
    Object.assign(l.items[i],{x:best.x,y:best.y,size:best.size});
    l.shapes[i]=markShape(best);
    if(a.rad||a.lp)l.items.splice(l.runs.length,Infinity,
      ...decorations(doc,a,M,neighborDirs(doc,a),colorOn,l.shapes));
    // Text bounds include the entire run even when the clipping shape
    // follows the narrower stroke of a minus.
    l.box=l.runs.reduce((acc,t)=>{
      const {x1,y1,x2,y2}=runShape(t,0,false);
      return unionBox(acc,{x1,y1,x2,y2});
    },null);
  }
  if(refit)return;
  keepLabelledBonds(doc,labels,moving,an);
  // Offsetting or shrinking a wide label may bring two isotope numbers
  // together. Recheck only the marks that are still touching, starting
  // with the terminal one. Do not apply a second offset to the labels.
  const collisions=new Set();
  for(const {a,l,i,edges} of pending){
    if(!a.iso)continue;
    const t=l.runs[i];
    for(const {atom} of edges){
      const other=labels.get(atom.id);
      if(!other || other.hidden || !(l.unfitted || other.unfitted))continue;
      for(const h of other.runs||[]){
        const x=Math.max(t.x-h.x-h.w,h.x-t.x-t.w);
        const y=Math.max(t.y-CAP_HEIGHT*t.size-h.y,h.y-CAP_HEIGHT*h.size-t.y);
        if(Math.max(x,y)<0)collisions.add(a.id);
      }
    }
  }
  if(collisions.size)separateMarks(doc,labels,moving,colorOn,an,collisions);
}

// A folded chain can put a remote stroke through the last letter of a
// terminal abbreviation. Slide its ink along the incoming single bond.
// Never move an atom, resize the letters or erase part of another stroke.
function fitTerminalGroups(doc,labels,moving,fit,an) {
  if (doc.settings.showCarbonLabels || doc.settings.showTerminalMethyl) return;
  const checked=new Map();
  function obstacles(id) {
    if (checked.has(id)) return checked.get(id);
    const ids=doc.fragmentOf(id);
    for (const i of ids) checked.set(i,null);
    if (ids.length>192) return null;
    const edges=[],words=[];
    for (const i of ids) {
      const p=doc.atoms.get(i);
      if (p.tilt || p.charge || p.iso || p.rad || p.lp || p.nick) return null;
      if (labelShown(doc,p,doc.degree(i))) {
        // Reserve each other label in its original position, including
        // omitted atoms of a partial export. Decisions must not depend on
        // the order of the atoms or which labels have already moved.
        const other=labels.get(i) || layoutAtom(doc,p,an,false,{});
        if (other?.box) words.push({i,box:{...other.box},pad:.3*doc.styleOf(p).labelSize});
      }
      for (const {atom:r,bond:b} of doc.neighbors(i)) if (i===b.a) {
        if (b.ends || b.order===9) return null;
        const M=metrics(doc.styleOf(b));
        const pad=Math.max(b.stereo ? Math.max(M.bold,M.bl*.1) : 0, b.order>1 ? M.spacing : 0);
        edges.push({p,r,b,w:M.lw,pad});
      }
    }
    const group={words,edges};
    for (const i of ids) checked.set(i,group);
    return group;
  }
  const inflate=(b,d)=>({x1:b.x1-d,x2:b.x2+d,y1:b.y1-d,y2:b.y2+d});
  for (const [id,l] of labels) {
    if (!l.runs || moving && !moving.changed.has(id)) continue;
    const a=doc.atoms.get(id);
    if (!a.label || a.nick || doc.degree(id)!==1 || atomKind(a).kind!=='abbr') continue;
    const [{atom:q,bond}]=doc.neighbors(id);
    if (bond.order!==1 || bond.stereo || bond.ends || labelShown(doc,q,doc.degree(q.id))) continue;
    const dx=q.x-a.x,dy=q.y-a.y,len=Math.hypot(dx,dy);
    const M=metrics(doc.styleOf(bond)),S=doc.styleOf(a).labelSize;
    if (!(len>0) || Math.abs(dx)<.8*len || l.box.x2-l.box.x1<1.8*S) continue;
    const group=obstacles(id);
    if (!group) continue;
    const right=a.x>q.x,sign=right?1:-1;
    const near=right?l.box.x1:l.box.x2,far=right?l.box.x2:l.box.x1;
    const room=len*(1-exitParam(a,q,l))-Math.max(.45*M.bl,6*M.lw);
    const limit=Math.min(.7*sign*(a.x-near),Math.abs(dx)/len*Math.min(.3*S,.25*M.bl,room));
    if (!(limit>0)) continue;
    let move=0;
    for (const {p,r,b,w} of group.edges) {
      if (b===bond || b.order!==1 || b.stereo) continue;
      if (Math.min(p.y,r.y)>l.box.y1-w || Math.max(p.y,r.y)<l.box.y2+w) continue;
      const slope=(r.x-p.x)/(r.y-p.y);
      if (Math.abs(slope)>.6) continue;
      const overlap=y=>sign*(far-p.x-slope*(y-p.y));
      const reach=Math.max(overlap(l.box.y1),overlap(l.box.y2));
      // Account for the vertical displacement along an oblique bond.
      const gain=1-slope*dy/dx;
      // Compact journal styles have relatively heavy rails. Aim for a
      // generous gap, but accept one full pen width of actual white space
      // when more movement would take the anchor outside the first letter.
      const pen=w*Math.hypot(1,slope);
      if (reach>-.5*pen && reach+1.5*pen<=gain*limit)
        move=Math.max(move,Math.min(limit,(reach+2.1*pen)/gain));
    }
    if (!(move>0 && move<=limit)) continue;
    const x=-sign*move,y=x*dy/dx;
    const box={x1:l.box.x1+x,x2:l.box.x2+x,y1:l.box.y1+y,y2:l.box.y2+y};
    // The newly occupied area must be clear of all other strokes,
    // including possible parallel rails, wedge marks and nearby labels.
    if (group.words.some(o=>o.i!==id && boxesHit(box,inflate(o.box,o.pad+M.lw)))) continue;
    if (group.edges.some(({p,r,b,w,pad})=>b!==bond && segHitsBox(p,r,inflate(box,1.3*w+pad)))) continue;
    fit(l,a,{x,y},1);
  }
}

// On a nearly horizontal Se–Se bond two full-width symbols may fill
// the whole line. Give terminal labels a slight overhang, moving every
// run, superscript and radical dot together. Atom coordinates stay fixed.
function keepLabelledBonds(doc,labels,moving,an){
  const fit=(l,a,d,scale)=>{
    // Let the automatic layout see the full width before fitting.
    // Otherwise it can open a ligand shell only part way and lose
    // that clearance when its terminal labels return to full size.
    l.unfitted??={shapes:l.shapes.map(box=>({...box}))};
    const X=x=>a.x+(x-a.x)*scale+d.x,Y=y=>a.y+(y-a.y)*scale+d.y;
    for(const t of l.runs){
      t.x=X(t.x);t.y=Y(t.y);t.size*=scale;t.w*=scale;
      if(t.massX!==undefined)t.massX=X(t.massX);
    }
    for(const t of l.items){
      if(t.t==='text'){t.x=X(t.x);t.y=Y(t.y);t.size*=scale;}
      else if(t.t==='circle'){t.cx=X(t.cx);t.cy=Y(t.cy);t.r*=scale;}
    }
    const move=b=>{
      b.x1=X(b.x1);b.x2=X(b.x2);b.y1=Y(b.y1);b.y2=Y(b.y2);
      if(b.r)b.r*=scale;
    };
    move(l.box);
    for(const b of l.shapes)move(b);
    if(l.inlineMass)move(l.inlineMass.shapes[0]);
  };
  fitTerminalGroups(doc,labels,moving,fit,an);
  for(const b of doc.bonds.values()){
    if(b.ends||b.order>3||moving&&(!moving.changed.has(b.a)||!moving.changed.has(b.b)))continue;
    const l=labels.get(b.a),r=labels.get(b.b);
    if(!l?.runs?.length||!r?.runs?.length||l.hidden||r.hidden)continue;
    const a=doc.atoms.get(b.a),c=doc.atoms.get(b.b);
    if((a.el.length<2&&c.el.length<2&&!b.stereo&&b.order===1)||a.label||c.label)continue;
    const left=doc.degree(a.id)===1,right=doc.degree(c.id)===1;
    const M=metrics(doc.styleOf(b)),lw=M.lw,len=v.dist(a,c);
    if(len<.6*M.size)continue;
    const shaped=!!b.stereo||b.order!==1;
    // Terminal double bonds should also retain the normal clearance
    // used by automatic layout, measured relative to the bond length.
    const minWidth=b.stereo==='either' ? 6.2 :
      b.order===2&&(left||right) ? Math.max(4.8,.23*Math.min(len,M.bl)/lw) :
      shaped ? 4.8 : 3.5;
    const clearance=()=>{
      const g=clipLine(a,c,l,r,lw);
      if(!g)return 0;
      let gap=v.dist(g.p,g.q);
      if(b.order===2||b.order===3){
        // Account for wide isotope and hydrogen labels on the other
        // strokes. Checking only the axis can leave half a double bond.
        const n=v.perp(v.norm(v.sub(c,a)));
        const pl=b.order===2&&b.stereo!=='either'?doublePlacement(doc,b,an,labels):null;
        const offsets=b.order===3?[-1,1]:pl?.mode==='side'?[pl.side]:[-.5,.5];
        for(const side of offsets){
          const off=v.mul(n,side*M.spacing);
          const seg=clipLine(v.add(a,off),v.add(c,off),l,r,lw);
          if(!seg)return 0;
          const overlap=Math.min(g.t1,seg.t1)-Math.max(g.t0,seg.t0);
          gap=Math.max(0,Math.min(gap,overlap*len));
        }
      }
      // Re-evaluate adjacent superscripts after moving terminal labels.
      // A clear bond axis need not mean that every symbol fits.
      if(a.iso||c.iso){
        for(const u of l.runs)for(const t of r.runs){
          const x=Math.max(t.x-u.x-u.w,u.x-t.x-t.w);
          const y=Math.max(u.y-CAP_HEIGHT*u.size-t.y,t.y-CAP_HEIGHT*t.size-u.y);
          if(Math.max(x,y)<.22*lw)gap=Math.min(gap,0,Math.max(x,y));
        }
      }
      return gap;
    };
    let gap=clearance();
    if(gap>=minWidth*lw)continue;
    if(left||right){
      const d=Math.min(M.size*.23,((minWidth+.45)*lw-gap)/(Number(left)+Number(right)));
      const u=v.mul(v.sub(c,a),d/len);
      if(left)fit(l,a,v.mul(u,-1),1);
      if(right)fit(r,c,u,1);
      gap=clearance();
    }
    // A backbone label cannot be displaced without affecting its other
    // bonds. If overhang is insufficient, shrink both labels about their
    // atoms, respecting a floor even when several bonds share a symbol.
    for(let pass=0;pass<3&&gap<(minWidth-.2)*lw;pass++){
      const origin={x:0,y:0};
      const factor=1-((minWidth+1.15)*lw-gap)/len;
      for(const [label,atom] of [[l,a],[r,c]]){
        const size=label.runs.find(t=>t.main)?.size;
        if(!size)continue;
        const floor=(shaped||a.iso||c.iso ? .70 : .76)*metrics(doc.styleOf(atom)).size;
        if(size>floor)fit(label,atom,origin,Math.max(floor/size,factor));
      }
      const next=clearance();
      if(next<=gap+.01*lw)break;
      gap=next;
    }
  }
}

// A drawn label as text for other programs: {runs: in reading order, the
// hydrogens of a stacked N–H and then its charge last, sign: a charge that
// stands on its own}
export function labelSpans(L) {
  const stacked = L.runs.some((r) => r.row), at = (r) => (r.row ? 1e6 : r.sign && stacked ? 2e6 : 0) + (r.massX ?? r.x), all = [...L.runs].sort((p, q) => at(p) - at(q));
  return { runs: all.filter((r) => r.sign !== 'apart'), sign: all.find((r) => r.sign === 'apart') };
}

// charge / radical marks for atoms whose label is hidden, radical dots for labelled atoms
function decorations(doc, a, M, dirs, colorOn, shapes) {
  const out = [];
  const color = a.color || (colorOn ? elementColor(a.el) : INK);
  const freeDir = bestFreeDirection(dirs);
  if (a.lp) for (const p of lonePairSpots(a, M, dirs, shapes, freeDir)) for (const q of p.dots) out.push({ t: 'circle', cx: q.x, cy: q.y, r: p.r, fill: color });
  if (!shapes) {
    if (a.charge) {
      const S = M.size * 0.9;
      const s = chargeText(a.charge);
      const w = textWidth(s, S);
      const d = M.bl * 0.3 + w * 0.3;
      const cx = a.x + freeDir.x * d, cy = a.y + freeDir.y * d;
      out.push({ t: 'text', x: cx - w / 2, y: cy + (CAP_HEIGHT * S) / 2 - 0.05 * S, s, size: S, font: M.fontName, italic: false, bold: false, c: color });
    }
    if (a.rad) {
      const r = Math.max(M.lw * 1.1, M.size * 0.075);
      const d = M.bl * 0.24;
      const dir = a.charge ? rotate(freeDir, Math.PI / 2.4) : freeDir;
      const cx = a.x + dir.x * d, cy = a.y + dir.y * d;
      if (a.rad === 2) {
        const p = { x: -dir.y, y: dir.x };
        out.push({ t: 'circle', cx: cx + p.x * r * 1.6, cy: cy + p.y * r * 1.6, r, fill: color });
        out.push({ t: 'circle', cx: cx - p.x * r * 1.6, cy: cy - p.y * r * 1.6, r, fill: color });
      } else out.push({ t: 'circle', cx, cy, r, fill: color });
    }
  } else if (a.rad) {
    const box = shapes.reduce((acc, s) => unionBox(acc, s), null);
    const r = Math.max(M.lw * 1.1, M.size * 0.075);
    const cy = box.y1 - r * 0.6;
    const cx = a.x;
    if (a.rad === 2) {
      out.push({ t: 'circle', cx: cx - r * 1.6, cy, r, fill: color });
      out.push({ t: 'circle', cx: cx + r * 1.6, cy, r, fill: color });
    } else out.push({ t: 'circle', cx, cy, r, fill: color });
  }
  return out;
}

// Electron pairs shown around an atom: spread evenly through the gaps that the
// bonds, the hydrogens, a charge and a radical leave free. Each is a pair of
// points with the direction it points in.
export function lonePairSpots(a, M, dirs, shapes, freeDir = bestFreeDirection(dirs)) {
  const TURN = 2 * Math.PI, r = Math.max(M.lw * 0.95, M.size * 0.066), out = [];
  const core = shapes && (shapes.find((s) => s.main) || shapes[0]);
  const taken = dirs.map((d) => Math.atan2(d.y, d.x));
  if (a.rad || (!shapes && a.charge)) taken.push(shapes ? -Math.PI / 2 : Math.atan2(freeDir.y, freeDir.x));
  for (const s of shapes || []) {
    const x = (s.x1 + s.x2) / 2 - a.x, y = (s.y1 + s.y2) / 2 - a.y;
    if (s !== core && Math.hypot(x, y) > M.size * 0.35) taken.push(Math.atan2(y, x));
  }
  taken.sort((p, q) => p - q);
  const gaps = taken.length ? taken.map((t, i) => ({ from: t, size: (i + 1 < taken.length ? taken[i + 1] : taken[0] + TURN) - t, n: 0 })) : null;
  for (let k = 0; gaps && k < a.lp; k++) gaps.reduce((m, g) => (g.size / (g.n + 2) > m.size / (m.n + 2) + 1e-6 ? g : m)).n++;
  const angles = gaps ? gaps.flatMap((g) => Array.from({ length: g.n }, (_, i) => g.from + g.size * (i + 1) / (g.n + 1)))
    : Array.from({ length: a.lp }, (_, i) => -Math.PI / 2 + i * TURN / a.lp);
  for (let t of angles) {
    const square = Math.round(t / (Math.PI / 2)) * (Math.PI / 2);
    if (Math.abs(t - square) < Math.PI / 9) t = square; // upright when nearly so
    const ux = Math.cos(t), uy = Math.sin(t);
    let d = M.bl * 0.2;
    if (core) {
      const ex = ux > 1e-6 ? (core.x2 - a.x) / ux : ux < -1e-6 ? (core.x1 - a.x) / ux : Infinity;
      const ey = uy > 1e-6 ? (core.y2 - a.y) / uy : uy < -1e-6 ? (core.y1 - a.y) / uy : Infinity;
      d = Math.min(ex, ey) - M.margin + r * 2.4;
    }
    out.push({ r, x: a.x + ux * d, y: a.y + uy * d, dots: [-1, 1].map((s) => ({ x: a.x + ux * d - uy * s * r * 1.9, y: a.y + uy * d + ux * s * r * 1.9 })) });
  }
  return out;
}

function rotate(d, ang) { const c = Math.cos(ang), s = Math.sin(ang); return { x: d.x * c - d.y * s, y: d.x * s + d.y * c }; }

export function bestFreeDirection(dirs) {
  const prefs = [-45, -135, 45, 135, -90, 90, 0, 180].map((d) => (d * Math.PI) / 180);
  if (!dirs.length) return { x: Math.cos(prefs[0]), y: Math.sin(prefs[0]) };
  const angs = dirs.map((d) => Math.atan2(d.y, d.x));
  const minDist = (t) => Math.min(...angs.map((g) => { let x = Math.abs(t - g) % (2 * Math.PI); return x > Math.PI ? 2 * Math.PI - x : x; }));
  for (const p of prefs) if (minDist(p) > (65 * Math.PI) / 180) return { x: Math.cos(p), y: Math.sin(p) };
  // bisector of the largest gap
  const s = [...angs].sort((x, y) => x - y);
  let best = 0, bestGap = -1;
  for (let i = 0; i < s.length; i++) {
    const a1 = s[i], a2 = i + 1 < s.length ? s[i + 1] : s[0] + 2 * Math.PI;
    if (a2 - a1 > bestGap) { bestGap = a2 - a1; best = (a1 + a2) / 2; }
  }
  return { x: Math.cos(best), y: Math.sin(best) };
}

// ------------------------------------------------------------------
// clipping against label shapes

function insideShape(p, s) {
  const r = Math.max(0, Math.min(s.r || 0, (s.x2 - s.x1) / 2, (s.y2 - s.y1) / 2));
  if (p.x < s.x1 || p.x > s.x2 || p.y < s.y1 || p.y > s.y2) return false;
  const cx = Math.max(s.x1 + r, Math.min(p.x, s.x2 - r));
  const cy = Math.max(s.y1 + r, Math.min(p.y, s.y2 - r));
  return (p.x - cx) ** 2 + (p.y - cy) ** 2 <= r * r + 1e-9;
}

function insideLabel(p, L) {
  for (const s of L.shapes) if (insideShape(p, s)) return true;
  return false;
}

// parameter t (0..1 from P toward Q) at which segment leaves label L (P side)
export function exitParam(P, Q, L) {
  if (!L || L.hidden || !L.shapes.length) return 0;
  const N = 48, tmax = 0.75;
  let last = -1;
  for (let i = 0; i <= N; i++) {
    const t = (tmax * i) / N;
    if (insideLabel({ x: P.x + (Q.x - P.x) * t, y: P.y + (Q.y - P.y) * t }, L)) last = i;
  }
  if (last < 0) return 0;
  if (last === N) return tmax;
  let lo = (tmax * last) / N, hi = (tmax * (last + 1)) / N;
  for (let k = 0; k < 20; k++) {
    const m = (lo + hi) / 2;
    if (insideLabel({ x: P.x + (Q.x - P.x) * m, y: P.y + (Q.y - P.y) * m }, L)) lo = m; else hi = m;
  }
  return hi;
}

function clipLine(P, Q, LA, LB, stroke = 0, minVisible = 0) {
  let t0 = exitParam(P, Q, LA);
  let t1 = 1 - exitParam(Q, P, LB);
  const fullMargin = LA?.unfitted||LB?.unfitted
    ? Math.min(t1-t0,1-exitParam(Q,P,LB?.unfitted||LB)-exitParam(P,Q,LA?.unfitted||LA))
    : t1-t0;
  // For short connections between two visible atoms, allow a smaller
  // margin around the ink. Reclip each parallel stroke independently.
  if (stroke > 0 && LA?.runs && LB?.runs) {
    const target = Math.max(4 * stroke,Math.min(6 * stroke,minVisible)) / v.dist(P, Q);
    if (t1 - t0 < target) {
      const compact = L => ({ shapes: L.runs.map(r => {
        const s = runShape(r, (r.main && r.s.length>1 ? 1.08 : 1.45) * stroke, r.main || L.runs.length === 1);
        // The minus occupies only the middle of its superscript box.
        if (r.sign && r.s === '−') { s.y1 += .18*r.size; s.y2 -= .18*r.size; }
        return s;
      }) });
      const lo = exitParam(P, Q, compact(LA)), hi = 1 - exitParam(Q, P, compact(LB));
      if (hi - lo > t1 - t0) {
        const span = Math.min(target, hi - lo);
        const centre = t1 - t0 < .02 ? .5 : (t0 + t1)/2;
        t0 = Math.max(lo, Math.min(centre - span/2, hi - span));
        t1 = t0 + span;
      }
    }
  }
  if (t1 - t0 < 0.02) return null;
  const line = { p: v.lerp(P, Q, t0), q: v.lerp(P, Q, t1), t0, t1 };
  // Keep the original clearance available to automatic layout. Reducing
  // white space around a fixed label must not hide a need to open a
  // ligand shell when creating or cleaning a drawing.
  if (t1-t0 > fullMargin) line.fullMarginLength = Math.max(0,fullMargin)*v.dist(P,Q);
  if (LA?.inlineMass || LB?.inlineMass) {
    const natural = Math.min(t1,1-exitParam(Q,P,LB?.inlineMass)) -
                    Math.max(t0,exitParam(P,Q,LA?.inlineMass));
    if(natural<fullMargin)line.inlineLength=Math.max(0,natural)*v.dist(P,Q);
  }
  return line;
}
// ------------------------------------------------------------------
// bonds

// Historical .chemdoc sides name the normal in mathematical coordinates.
// On the page y increases downwards. Keep native documents compatible and
// translate from the visible side when facing B from A (also used by CDXML).
export const doublePosition=Object.freeze({Auto:'auto',Center:'center',Left:'right',Right:'left'});

// At an inward bend in a macrocycle even the average of all its vertices
// can lie on the exterior side of the bond. Read the winding of the ordered
// ring relative to A -> B. A crossed projection has no unambiguous interior.
function ringInnerSide(doc,ring,A,B,n) {
  const normal=Math.sign(v.dot(v.sub(ring.center,A),n))||1;
  const ids=ring.atoms,m=ids.length;
  if (m<4 || ids.every(i=>normal*v.dot(v.sub(doc.atoms.get(i),A),n)>=0)) return normal;
  const first=ids.indexOf(A.id),step=ids[(first+1)%m]===B.id?1:-1;
  const points=ids.map((_,i)=>doc.atoms.get(ids[(first+step*i+m)%m]));
  let area=0;
  for (let i=1;i<m-1;i++) area+=v.cross(v.sub(points[i],A),v.sub(points[i+1],A));
  if (normal*area>=-1e-6) return normal;
  // Do this bounded check only for the exceptional concave/crossed case.
  for (let i=0;i<m-2;i++) for (let j=i+2;j<m;j++) {
    if (!i&&j===m-1) continue;
    const p=points[i],q=points[i+1],x=points[j],y=points[(j+1)%m];
    const hit=segIntersect(p,q,x,y);
    if (hit ? hit.t>=0 && hit.t<=1 && hit.u>=0 && hit.u<=1 :
        Math.min(pointSegDist(p,x,y).d,pointSegDist(q,x,y).d,pointSegDist(x,p,q).d,pointSegDist(y,p,q).d)<1e-6) return normal;
  }
  return Math.sign(area);
}

// Decide where the second line of a double bond goes.
export function doublePlacement(doc, b, an, labels = null) {
  const A = doc.atoms.get(b.a), B = doc.atoms.get(b.b);
  const u = v.norm(v.sub(B, A));
  const n = v.perp(u);
  if (b.dbl === 'center') return { mode: 'center', n };
  if (b.dbl === 'left') return { mode: 'side', side: 1, n };
  if (b.dbl === 'right') return { mode: 'side', side: -1, n };
  const rings = an.rings.byBond.get(b.id);
  if (rings && rings.length) {
    let best = null, bestScore = -Infinity;
    for (const ri of rings) {
      const r = an.rings.list[ri];
      let dbl = 0;
      for (const bid of r.bonds) { if (bid !== b.id && doc.bonds.get(bid)?.order === 2) dbl++; }
      // Keep a six-membered alternating system intact even if a fused
      // larger ring has more double bonds (IUPAC GR-1.10.4).
      const parity=r.size===6 && dbl===2 ? r.bonds.indexOf(b.id)%2 : -1;
      const alternating=parity>=0 &&
        r.bonds.every((id,i)=>doc.bonds.get(id)?.order===(i%2===parity ? 2 : 1));
      const score = (alternating ? 10000 : 0) + dbl * 100 - r.size;
      if (score > bestScore) { bestScore = score; best = r; }
    }
    const side = ringInnerSide(doc,best,A,B,n);
    return { mode: 'side', side, n };
  }
  const da = doc.degree(A.id), db = doc.degree(B.id);
  const shownA = labels ? !!(labels.get(A.id) && !labels.get(A.id).hidden) : A.el !== 'C' || !!A.label;
  const shownB = labels ? !!(labels.get(B.id) && !labels.get(B.id).hidden) : B.el !== 'C' || !!B.label;
  if((da===2&&shownA&&doc.neighbors(A.id).every(n=>n.bond.order===2))||
    (db===2&&shownB&&doc.neighbors(B.id).every(n=>n.bond.order===2)))return {mode:'center',n};
  // Centre an exocyclic or branched =CH2 even when its terminal
  // carbon is implicit. Both rails meet the substituents (GR-1.10.2).
  if ((da===1&&db>=3)||(db===1&&da>=3)) return {mode:'center',n};
  // C=O, C=N–(terminal), =CH2 shown as label, ethylene: centred
  if ((da === 1 && shownA) || (db === 1 && shownB) || (da <= 1 && db <= 1)) return { mode: 'center', n };
  let pos = 0, neg = 0;
  for (const [X, other] of [[A, B.id], [B, A.id]]) {
    for (const { atom } of doc.neighbors(X.id)) {
      if (atom.id === other) continue;
      const c = v.cross(u, v.sub(atom, X));
      if (c > 1e-6) pos++; else if (c < -1e-6) neg++;
    }
  }
  if (pos !== neg) return { mode: 'side', side: pos > neg ? 1 : -1, n };
  // tie (e.g. trans zigzag): if both ends carry labels draw centred, else put
  // the line below/right in screen space for a stable look
  const side = n.y > 1e-6 ? 1 : n.y < -1e-6 ? -1 : (n.x > 0 ? 1 : -1);
  return { mode: 'side', side, n };
}

// shortening of the inner line at atom X (bisector rule)
function innerTrim(doc, X, otherId, u, side, spacing, len) {
  // u points from X toward the other atom
  let bestAng = null;
  for (const { atom } of doc.neighbors(X.id)) {
    if (atom.id === otherId) continue;
    const w = v.norm(v.sub(atom, X));
    const c = v.cross(u, w);
    if (Math.sign(c) !== Math.sign(side) || Math.abs(c) < 1e-6) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, v.dot(u, w))));
    if (bestAng == null || ang < bestAng) bestAng = ang;
  }
  if (bestAng == null) return doc.degree(X.id) <= 1 ? 0 : spacing * 0.6;
  const d = spacing / Math.tan(bestAng / 2);
  return Math.max(spacing * 0.35, Math.min(len * 0.4, d));
}

function lineItem(p, q, w, c = INK, cap = 'round') {
  return { t: 'line', x1: p.x, y1: p.y, x2: q.x, y2: q.y, w, c, cap };
}

// The first and last letter of a drawn label on its own line, as x positions.
export function labelReach(a, L) {
  const row = (L?.runs || []).filter((r) => !r.row && r.sign !== 'apart' && r.w > 0);
  if (!row.length) return [a.x, a.x];
  const first = row.reduce((p, r) => (r.x < p.x ? r : p)), last = row.reduce((p, r) => (r.x + r.w > p.x + p.w ? r : p));
  const wide = (r, s) => textWidth(s, r.size, { italic: r.italic, family: r.family }) / 2;
  return [Math.min(a.x, first.x + wide(first, first.s[0])), Math.max(a.x, last.x + last.w - wide(last, last.s.at(-1)))];
}
// The letter of a condensed label for the atom a bond leads to, as an x position:
// the oxygen of CH2CH2O, also where its neighbour stands below the first carbon.
// null for names such as Gly.
function letterFor(b, a, other, L) {
  const k = endPlace(b, a), def = a.nick;
  if (!k || !L?.runs || !formulaComposition(splitCharge(a.label).body)) return null;
  const el = def.atoms[k][0], spots = [];
  for (const r of L.runs) {
    if (r.row || r.kind !== 'norm') continue;
    const wide = (s) => textWidth(s, r.size, { italic: r.italic, family: r.family });
    for (let i = r.s.indexOf(el); i >= 0; i = r.s.indexOf(el, i + 1)) if (!/[a-z]/.test(r.s[i + el.length] || '')) spots.push(r.x + wide(r.s.slice(0, i)) + wide(el) / 2);
  }
  if (!spots.length) return null;
  spots.sort((p, q) => Math.abs(p - a.x) - Math.abs(q - a.x));
  // letter by letter outwards from the first atom, where each stands for one atom
  const far = [0];
  for (let i = 0, list = [0]; i < list.length; i++) for (const [p, q] of def.bonds) for (const [x, y] of [[p, q], [q, p]]) if (x === list[i] && far[y] == null) { far[y] = far[x] + 1; list.push(y); }
  const same = def.atoms.map((x, i) => i).filter((i) => def.atoms[i][0] === el).sort((p, q) => far[p] - far[q]);
  if (same.length === spots.length) return spots[same.indexOf(k)];
  return (spots.length > 1 && def.atoms[0][0] === el ? spots.slice(1) : spots).reduce((p, q) => (Math.abs(q - other.x) < Math.abs(p - other.x) ? q : p));
}
// where a bond of an atom starts: CH2CH2O– leaves the oxygen
export function bondStart(b, a, other, L) {
  if (!b.ends || !startsNear(b, a)) return a;
  const [x1, x2] = labelReach(a, L);
  return { ...a, x: letterFor(b, a, other, L) ?? Math.max(x1, Math.min(x2, other.x)) };
}

// Narrow the spacing of a parallel pair only when a label would hide
// a stroke. Use the same spacing on both sides of a triple bond.
function parallelLines(A,B,n,offsets,spacing,LA,LB,inset,lw){
  const twoLabels=LA?.runs && LB?.runs;
  const len=v.dist(A,B);
  let best, longest=-1;
  for(const scale of [1,.9,.8,.7,.6]){
    if(scale<1 && scale*spacing<1.9*lw)break;
    const pair=offsets.map(s=>{
      const d=v.mul(n,s*spacing*scale);
      return clipLine(v.add(A,d),v.add(B,d),LA,LB,inset);
    });
    const shortest=Math.min(...pair.map(t=>t?(t.t1-t.t0)*len:0));
    if(shortest>longest){
      best=pair;
      longest=shortest;
    }
    if(!twoLabels || longest>=2.5*lw)break;
  }
  return best;
}

// At an unlabelled carbon the parallel strokes of a centred C=O
// otherwise stop at the axis origin, leaving a gap to the two sloping
// single bonds. Extend each back to the nearest real intersection.
// Never project through a label, an omitted bond or a near-parallel edge.
function joinCentered(doc,x,p,axis,labels,only,len){
  if(x.el!=='C'||doc.degree(x.id)>3||doc.degree(x.id)<2)return p;
  const d=v.sub(p,x),offset=v.cross(axis,d);
  if(Math.abs(v.dot(axis,d))>1e-6||Math.abs(offset)<1e-6)return p;
  let best=Infinity;
  for(const {atom,bond} of doc.neighbors(x.id)){
    if(bond.order!==1||bond.stereo||bond.ends||only&&!only.has(bond.id))continue;
    const w=v.sub(atom,x),side=v.cross(axis,w);
    if(side*offset<=0)continue;
    const t=offset/side,back=-t*v.dot(axis,w);
    // An oblique view can open C–C=O to 156° or more. Bound the
    // extension against both bonds as well as the actual ink spacing.
    if(t>.35||back<=0||back>=best||back>Math.min(.30*len,3*Math.abs(offset)))continue;
    const other=labels.get(atom.id);
    if(other&&!other.hidden&&t>=1-exitParam(atom,x,other))continue;
    best=back;
  }
  return Number.isFinite(best)?v.sub(p,v.mul(axis,best)):p;
}

function bondGeometry(doc, b, an, labels, weight=1, circled=null, only=null) {
  const from = doc.atoms.get(b.a), to = doc.atoms.get(b.b);
  if (!from || !to) return null;
  const A = bondStart(b, from, to, labels.get(b.a)), B = bondStart(b, to, from, labels.get(b.b));
  const style = doc.styleOf(b);
  const M = metrics(style);
  const len = v.dist(A, B);
  if (len < 1e-6) return null;
  const u = v.norm(v.sub(B, A));
  const n = v.perp(u);
  const LA = labels.get(A.id), LB = labels.get(B.id);
  const items = [];
  const lw = M.lw * weight;
  const c = b.color || INK;
  const st = b.stereo || '';
  const inset = (!st || st==='either' || LA?.unfitted || LB?.unfitted) && !b.ends && (b.order === 1 || b.order === 2 || b.order === 3 || b.order === 9) ? lw : 0;
  // For two labelled ends (e.g. B−–F), a legible single bond should
  // occupy at least the same fraction as our depiction quality check.
  // Retain the uncompressed margins for layout and all other bond types.
  const minVisible=b.order===1&&!st&&!LA?.hidden&&!LB?.hidden ? M.bl*.23 : 0;
  const main = clipLine(A, B, LA, LB, inset,minVisible);
  const geom = { items, a: { x: A.x, y: A.y }, b: { x: B.x, y: B.y }, main, n, u };
  if (!main) return geom;
  const P = (t) => v.lerp(A, B, t);

  if (b.order === 9) {
    // Angle the head into clear space. A line ending exactly at the
    // clipping boundary leaves no clearance for the rounded arrow tip.
    const pad=Math.min(M.lw*1.25,v.dist(main.p,main.q)*.1);
    if (LB && !LB.hidden) {
      main.q=v.sub(main.q,v.mul(u,pad));
      main.t1-=pad/len;
    }
    if (LA && !LA.hidden) {
      main.p=v.add(main.p,v.mul(u,pad*.5));
      main.t0+=pad*.5/len;
    }
    const head = Math.min(M.bl * 0.23, v.dist(main.p, main.q) * 0.4);
    const back = v.sub(main.q, v.mul(u, head));
    items.push(lineItem(main.p, main.q, lw, c));
    for (const side of [-1, 1]) items.push(lineItem(v.add(back, v.mul(n, side * head * 0.42)), main.q, lw, c));
    return geom;
  }
  // the circle of an aromatic ring stands for its second lines
  if (circled?.has(b.id)) { items.push(lineItem(main.p, main.q, lw, c)); return geom; }
  if (b.order === 2 && st === 'either' && !eitherDrawnPlain(doc, b, an)) {
    // cis / trans unknown: the two lines cross in the middle (a conjugated
    // macrocycle is drawn as usual, see eitherDrawnPlain)
    // Centre the crossing in the visible interval. A full-length X
    // clipped afterwards can leave only one side of the intersection.
    let lo=main.t0,hi=main.t1;
    const full=Math.min(M.spacing,(hi-lo)*len*.43);
    if(LA?.runs || LB?.runs){
      for(const side of [-.5,.5]){
        const off=v.mul(n,full*side);
        const seg=clipLine(v.add(A,off),v.add(B,off),LA,LB,lw);
        if(seg && (Math.min(hi,seg.t1)-Math.max(lo,seg.t0))*len>=2.65*lw){
          lo=Math.max(lo,seg.t0);
          hi=Math.min(hi,seg.t1);
        }
      }
    }
    // Constrain the angle on the remaining shaft after side clipping.
    // Otherwise a very short crossed bond can look like a plus sign.
    if(LA?.runs && LB?.runs){
      // Both ends are round. Leave room next to superscripts and
      // descenders even when the main axis has already been clipped.
      const trim=Math.min(.24*lw/len,Math.max(0,(hi-lo-2.4*lw/len)*.5));
      lo+=trim;hi-=trim;
    }
    const sp=Math.min(full,(hi-lo)*len*.43);
    for(const side of [-.5,.5]){
      const delta=v.mul(n,sp*side);
      items.push(lineItem(v.add(P(lo),delta),v.sub(P(hi),delta),lw,c));
    }
    geom.double = { mode: 'center', crossed: true };
    return geom;
  }
  if (b.order === 2) {
    const pl = doublePlacement(doc, b, an, labels);
    const sp = M.spacing;
    if (pl.mode === 'center') {
      for(const seg of parallelLines(A,B,n,[.5,-.5],sp,LA,LB,inset,lw)){
        if(!seg)continue;
        const p=!b.ends&&(!LA||LA.hidden)?joinCentered(doc,A,seg.p,u,labels,only,len):seg.p;
        const q=!b.ends&&(!LB||LB.hidden)?joinCentered(doc,B,seg.q,v.mul(u,-1),labels,only,len):seg.q;
        items.push(lineItem(p,q,lw,c));
      }
      geom.double = { mode: 'center' };
    } else {
      items.push(lineItem(main.p, main.q, lw, c));
      const off = v.mul(n, sp * pl.side);
      const A2 = v.add(A, off), B2 = v.add(B, off);
      let t0 = LA && !LA.hidden ? exitParam(A2, B2, LA) : innerTrim(doc, A, B.id, u, pl.side, sp, len) / len;
      let t1 = LB && !LB.hidden ? 1 - exitParam(B2, A2, LB) : 1 - innerTrim(doc, B, A.id, v.mul(u, -1), -pl.side, sp, len) / len;
      if (LA && !LA.hidden) t0 = Math.max(t0, main.t0);
      if (LB && !LB.hidden) t1 = Math.min(t1, main.t1);
      if (LA?.runs && LB?.runs && (t1-t0)*len<2.8*lw) {
        // Honour a manual side or a ring interior. An automatic acyclic
        // double bond can also use a centred pair beside a wide isotope.
        const center=(!b.dbl||b.dbl==='auto')&&!an.rings.byBond.get(b.id)?.length;
        let longest=(t1-t0)*len, best;
        for(const offsets of center?[[0,pl.side],[-.5,.5]]:[[0,pl.side]]){
          const pair=parallelLines(A,B,n,offsets,sp,LA,LB,inset,lw);
          if(!pair.every(Boolean))continue;
          const shorter=Math.min(...pair.map(t=>(t.t1-t.t0)*len));
          if(shorter>longest){
            best={pair,center:offsets[0]!==0};
            longest=shorter;
          }
          if(longest>=2.5*lw)break;
        }
        if(best){
          items.length=0;
          for(const t of best.pair)items.push(lineItem(t.p,t.q,lw,c));
          geom.double=best.center?{mode:'center'}:{mode:'side',side:pl.side};
          return geom;
        }
      }
      if (t1 - t0 > 0.05) items.push(lineItem(v.lerp(A2, B2, t0), v.lerp(A2, B2, t1), lw, c));
      geom.double = { mode: 'side', side: pl.side };
    }
    return geom;
  }
  if (b.order === 3) {
    const sp = M.spacing;
    items.push(lineItem(main.p, main.q, lw, c));
    for(const seg of parallelLines(A,B,n,[1,-1],sp,LA,LB,inset,lw)){
      if(seg)items.push(lineItem(seg.p,seg.q,lw,c));
    }
    return geom;
  }
  // single bonds and stereo variants
  const t0 = main.t0, t1 = main.t1;
  if (st === 'wedge') {
    const h0 = (M.bold / 2) * t0, h1 = (M.bold / 2) * t1;
    const p0 = P(t0), p1 = P(t1);
    const pts = [p0.x + n.x * h0, p0.y + n.y * h0, p1.x + n.x * h1, p1.y + n.y * h1, p1.x - n.x * h1, p1.y - n.y * h1, p0.x - n.x * h0, p0.y - n.y * h0];
    items.push({ t: 'poly', pts, fill: c, stroke: c, w: lw * 0.5 });
    return geom;
  }
  if (st === 'hashw' || st === 'hash') {
    const count = Math.min(MAX_PATTERN_SEGMENTS, Math.max(3, Math.round((len * (t1 - t0)) / M.hash)));
    for (let i = 0; i <= count; i++) {
      const t = t0 + ((t1 - t0) * i) / count;
      if (st === 'hashw' && i === 0) continue;
      const half = st === 'hashw' ? Math.max(lw / 2, (M.bold / 2) * t) : M.bold / 2;
      const p = P(t);
      items.push(lineItem(v.add(p, v.mul(n, half)), v.sub(p, v.mul(n, half)), lw, c, 'butt'));
    }
    return geom;
  }
  if (st === 'wavy') {
    const p0 = P(t0), p1 = P(t1);
    const L = v.dist(p0, p1);
    const halfWaves = Math.min(MAX_PATTERN_SEGMENTS / 8, Math.max(4, Math.round(L / (M.bl * 0.14))));
    const amp = M.bl * 0.065;
    const pts = [];
    const steps = halfWaves * 8;
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const q = v.lerp(p0, p1, s);
      const off = Math.sin(s * halfWaves * Math.PI) * amp;
      pts.push(q.x + n.x * off, q.y + n.y * off);
    }
    items.push({ t: 'polyline', pts, w: lw, c, cap: 'round' });
    return geom;
  }
  if (st === 'bold') {
    const h = M.bold / 2;
    const p0 = P(t0), p1 = P(t1);
    items.push({ t: 'poly', pts: [p0.x + n.x * h, p0.y + n.y * h, p1.x + n.x * h, p1.y + n.y * h, p1.x - n.x * h, p1.y - n.y * h, p0.x - n.x * h, p0.y - n.y * h], fill: c });
    return geom;
  }
  if (st === 'dash') {
    const p0 = P(t0), p1 = P(t1);
    const L = v.dist(p0, p1);
    const dash = M.bl * 0.11, gap = M.bl * 0.08;
    const k = Math.min(MAX_PATTERN_SEGMENTS, Math.max(1, Math.round((L + gap) / (dash + gap))));
    const unit = (L + gap) / k;
    const drawnGap = k === MAX_PATTERN_SEGMENTS ? unit * gap / (dash + gap) : gap;
    for (let i = 0; i < k; i++) {
      const a0 = (i * unit) / L, a1 = i === k - 1 ? 1 : Math.min(1, (i * unit + unit - drawnGap) / L);
      items.push(lineItem(v.lerp(p0, p1, a0), v.lerp(p0, p1, a1), lw, c, 'butt'));
    }
    return geom;
  }
  items.push(lineItem(main.p, main.q, lw, c));
  return geom;
}

// ------------------------------------------------------------------
// free text

// ------------------------------------------------------------------
// arrows

export function fishhookHeadRight(r) { return r.curv < 0 || (!r.curv && r.flatHeadRight === true); }

export function arrowControl(r) {
  const mid = { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 };
  const d = { x: r.x2 - r.x1, y: r.y2 - r.y1 };
  const L = Math.hypot(d.x, d.y) || 1;
  const n = { x: -d.y / L, y: d.x / L };
  return { x: mid.x + n.x * (r.curv || 0) * L, y: mid.y + n.y * (r.curv || 0) * L };
}

function headPoly(tip, dir, M, half, c) {
  // dir: unit vector pointing toward the tip
  const L = M.headLen, W = M.headHalf;
  const n = { x: -dir.y, y: dir.x };
  const back = { x: tip.x - dir.x * L, y: tip.y - dir.y * L };
  const notch = { x: tip.x - dir.x * L * 0.78, y: tip.y - dir.y * L * 0.78 };
  if (half === 1 || half === -1) {
    const s = half;
    return { t: 'poly', pts: [tip.x, tip.y, back.x + n.x * W * s, back.y + n.y * W * s, notch.x, notch.y], fill: c };
  }
  return { t: 'poly', pts: [tip.x, tip.y, back.x + n.x * W, back.y + n.y * W, notch.x, notch.y, back.x - n.x * W, back.y - n.y * W], fill: c };
}

export function arrowGeometry(doc, r, style = doc.styleOf(r)) {
  const M = metrics(style);
  const c = r.color || INK;
  const lw = M.lw;
  const p1 = { x: r.x1, y: r.y1 }, p2 = { x: r.x2, y: r.y2 };
  const L = v.dist(p1, p2);
  const items = [];
  if (L < 1e-6) return { items, kind: r.kind };
  // A short arrow must not draw its head behind the tail. Limit only
  // display metrics, keeping the saved style and endpoint coordinates.
  const limit=L*(r.kind==='resonance'?.45:.65);
  if(M.headLen>limit){M.headHalf*=limit/M.headLen;M.headLen=limit;}
  M.bl=Math.min(M.bl,L*1.5);
  const u = v.norm(v.sub(p2, p1));
  const n = v.perp(u);
  const inset = M.headLen * 0.7;
  if (r.kind === 'curved' || r.kind === 'fishhook') {
    const C = arrowControl(r);
    const pts = [];
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = (1 - t) * (1 - t) * p1.x + 2 * (1 - t) * t * C.x + t * t * p2.x;
      const y = (1 - t) * (1 - t) * p1.y + 2 * (1 - t) * t * C.y + t * t * p2.y;
      pts.push(x, y);
    }
    const dir = v.norm(v.sub(p2, C));
    // the shaft stops inside the head, on its axis however strong the bend
    let stop = N;
    while (stop > 1 && Math.hypot(pts[2 * stop] - p2.x, pts[2 * stop + 1] - p2.y) < M.headLen * 0.8) stop--;
    items.push({ t: 'polyline', pts: [...pts.slice(0, (stop + 1) * 2), p2.x - dir.x * M.headLen * 0.6, p2.y - dir.y * M.headLen * 0.6], w: lw, c, cap: 'round' });
    const side = fishhookHeadRight(r) ? 1 : -1;
    items.push(headPoly(p2, dir, M, r.kind === 'fishhook' ? side : 0, c));
    return { items, kind: r.kind, ctrl: C };
  }
  if (r.kind === 'equil') {
    const g = M.bl * 0.13;
    // an unequal equilibrium: the minor direction is drawn shorter
    const short = v.mul(u, r.bias ? L * 0.2 : 0), fwd = r.bias === 'reverse' ? short : { x: 0, y: 0 }, back = r.bias === 'forward' ? short : { x: 0, y: 0 };
    const a1 = v.add(v.add(p1, v.mul(n, -g)), fwd), a2 = v.sub(v.add(p2, v.mul(n, -g)), fwd);
    const b1 = v.add(v.add(p1, v.mul(n, g)), back), b2 = v.sub(v.add(p2, v.mul(n, g)), back);
    items.push(lineItem(a1, v.sub(a2, v.mul(u, inset * 0.6)), lw, c, 'butt'));
    items.push(headPoly(a2, u, M, -1, c));
    items.push(lineItem(v.add(b1, v.mul(u, inset * 0.6)), b2, lw, c, 'butt'));
    items.push(headPoly(b1, v.mul(u, -1), M, -1, c));
    return { items, kind: r.kind };
  }
  if (r.kind === 'resonance') {
    items.push(lineItem(v.add(p1, v.mul(u, inset)), v.sub(p2, v.mul(u, inset)), lw, c, 'butt'));
    items.push(headPoly(p2, u, M, 0, c));
    items.push(headPoly(p1, v.mul(u, -1), M, 0, c));
    return { items, kind: r.kind };
  }
  if (r.kind === 'retro') {
    const g = M.bl * 0.12;
    const hl = M.headLen * 1.1, hw = M.headHalf * 1.5;
    const tipBack = v.sub(p2, v.mul(u, hl * 0.55));
    for (const s of [1, -1]) {
      items.push(lineItem(v.add(p1, v.mul(n, g * s)), v.add(tipBack, v.mul(n, g * s)), lw, c, 'butt'));
      items.push(lineItem(p2, v.add(v.sub(p2, v.mul(u, hl)), v.mul(n, hw * s)), lw, c, 'round'));
    }
    return { items, kind: r.kind };
  }
  if (r.kind === 'noreact') {
    items.push(lineItem(p1, v.sub(p2, v.mul(u, inset)), lw, c, 'butt'));
    items.push(headPoly(p2, u, M, 0, c));
    const m = v.mid(p1, p2);
    const s = M.bl * 0.22;
    items.push(lineItem(v.add(m, v.add(v.mul(u, -s), v.mul(n, s))), v.add(m, v.add(v.mul(u, s), v.mul(n, -s))), lw, c));
    items.push(lineItem(v.add(m, v.add(v.mul(u, -s), v.mul(n, -s))), v.add(m, v.add(v.mul(u, s), v.mul(n, s))), lw, c));
    return { items, kind: r.kind };
  }
  if (r.kind === 'dashed') {
    const end = v.sub(p2, v.mul(u, inset));
    const LL = v.dist(p1, end);
    const dash = M.bl * 0.25, gap = M.bl * 0.15;
    const step = Math.max(dash + gap, LL / MAX_PATTERN_SEGMENTS);
    const drawnDash = step > dash + gap ? step * dash / (dash + gap) : dash;
    for (let s = 0; s < LL; s += step) {
      items.push(lineItem(v.add(p1, v.mul(u, s)), v.add(p1, v.mul(u, Math.min(LL, s + drawnDash))), lw, c, 'butt'));
    }
    items.push(headPoly(p2, u, M, 0, c));
    return { items, kind: r.kind };
  }
  if (r.kind === 'inhibit') {
    const h = M.bl * 0.3;
    items.push(lineItem(p1, p2, lw, c, 'butt'));
    items.push(lineItem(v.add(p2, v.mul(n, h)), v.sub(p2, v.mul(n, h)), lw * 1.4, c, 'butt'));
    return { items, kind: r.kind };
  }
  if (r.kind === 'dipole') {
    const at = v.add(p1, v.mul(u, Math.min(L * 0.18, M.bl * 0.32))), h = M.bl * 0.15;
    items.push(lineItem(p1, v.sub(p2, v.mul(u, inset)), lw, c, 'butt'));
    items.push(lineItem(v.add(at, v.mul(n, h)), v.sub(at, v.mul(n, h)), lw, c, 'butt'));
    items.push(headPoly(p2, u, M, 0, c));
    return { items, kind: r.kind };
  }
  if (r.kind === 'block') {
    const half = M.bl * 0.17, wide = M.bl * 0.4, head = Math.min(M.bl * 0.62, L * 0.6);
    const P = (s, t) => { const q = v.add(v.add(p1, v.mul(u, s)), v.mul(n, t)); return [q.x, q.y]; };
    items.push({ t: 'path', d: [['M', ...P(0, -half)], ['L', ...P(L - head, -half)], ['L', ...P(L - head, -wide)], ['L', ...P(L, 0)],
      ['L', ...P(L - head, wide)], ['L', ...P(L - head, half)], ['L', ...P(0, half)], ['Z']], fill: '#ffffff', stroke: c, w: lw, cap: 'round' });
    return { items, kind: r.kind };
  }
  // plain reaction arrow
  items.push(lineItem(p1, v.sub(p2, v.mul(u, inset)), lw, c, 'butt'));
  items.push(headPoly(p2, u, M, 0, c));
  return { items, kind: r.kind };
}

// ------------------------------------------------------------------
export function itemBBox(it) {
  if (it.t === 'line') {
    const h = it.w / 2;
    return { x1: Math.min(it.x1, it.x2) - h, y1: Math.min(it.y1, it.y2) - h, x2: Math.max(it.x1, it.x2) + h, y2: Math.max(it.y1, it.y2) + h };
  }
  if (it.t === 'poly' || it.t === 'polyline') {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (let i = 0; i < it.pts.length; i += 2) {
      x1 = Math.min(x1, it.pts[i]); x2 = Math.max(x2, it.pts[i]);
      y1 = Math.min(y1, it.pts[i + 1]); y2 = Math.max(y2, it.pts[i + 1]);
    }
    const h = (it.w || 0) / 2;
    return { x1: x1 - h, y1: y1 - h, x2: x2 + h, y2: y2 + h };
  }
  if (it.t === 'text') {
    const w = textWidth(it.s, it.size, { family: it.font, bold: it.bold, italic: it.italic });
    return rotatedBox({ x1: it.x, y1: it.y - ASCENT * it.size * 0.92, x2: it.x + w, y2: it.y + DESCENT * it.size }, it.rotation, it.originX, it.originY);
  }
  if (it.t === 'circle') { const r = it.r + (it.stroke ? (it.w || 0.5) / 2 : 0); return { x1: it.cx - r, y1: it.cy - r, x2: it.cx + r, y2: it.cy + r }; }
  if (it.t === 'path') return pathBox(it.d, it.stroke ? it.w : 0);
  return null;
}

export function itemsBBox(items) {
  let b = null;
  for (const it of items) { const bb = itemBBox(it); if (bb) b = unionBox(b, bb); }
  return b;
}
