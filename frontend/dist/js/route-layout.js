import { documentMeasurements } from './worksheet-data.js';
import { readRoutePlans } from './route-plan-data.js';
import { readParts, conditionKeys } from './condition-parts.js';
import { replaceTextRuns } from './text-runs.js';
// Set out a scheme read by route-source.js: in rows that fit a page width, or on
// the author's own rows and columns made even. A plan holds absolute positions;
// the drawing changes only in applyRoute. Bonds, texts and roles stay as they are.
import { tr } from './locale-core.js';
import { sharedRingAxes } from './route-rings.js';
import { v, unionBox, trimNum } from './util.js';
import { textBox, movedGraphic, placeGraphics, PLUS_CENTRE } from './arrange.js';
import { textWidth } from './textmetrics.js';
import { layoutText, buildScene } from './render.js';
import { moveGraphic } from './graphics.js';
import { avoid } from './structure-grid.js';
import { routeBox, checkLayoutDirections } from './route-source.js';
import { apart, frameMargins, framed } from './rigid-units.js';

const cx = (b) => (b.x1 + b.x2) / 2, cy = (b) => (b.y1 + b.y2) / 2, W = (b) => b.x2 - b.x1, H = (b) => b.y2 - b.y1;
const inRange = (x) => Number.isFinite(x) && Math.abs(x) < 1e7;
// the shortest arrow, in bond lengths
const SHAFT = 3.25;

// ---------------------------------------------------------------- conditions
// How bad it is to end a line of conditions here: best after a comma, never
// between a number and its unit or inside brackets.
const HAN = /[\u2e80-\u9fff\uff00-\uffef]/;
function breakCost(before, after) {
  const a = before.trimEnd(), b = after.trimStart();
  const open = (a.match(/[(（[]/g) || []).length > (a.match(/[)）\]]/g) || []).length;
  let cost = /[,;，；、。]$/.test(a) ? 0 : /^[(（[]/.test(b) ? 1.6 : /[)）\]]$/.test(a) ? 1 : 2;
  if (/\d$/.test(a) && /^(?:°|℃|%|equiv|eq\b|mol|mmol|h\b|min|s\b|d\b|m?L\b|µ|μ|K\b|M\b|N\b|atm|bar|psi|W\b|V\b|mA|nm|wt|小时|分钟|天|当量)/.test(b)) cost = 9;
  else if (HAN.test(a.at(-1)) && HAN.test(b[0]) && cost) cost = 4; // inside a Chinese phrase
  return cost + (open ? 5 : 0);
}
// A long line of conditions over an arrow reads better in two or three lines.
// Returns the text with line breaks (spaces become breaks, so that formatted
// ranges stay where they are), or null when it stays as its author left it.
export function foldText(doc, t, bl) {
  if (t.maxWidth || t.rotation || t.text.length>4096) return null;
  const wide = (s) => W(layoutText(doc, { ...t, text: s, runs: s === t.text ? t.runs : undefined, x: 0, y: 0 }).box);
  // Keep every recorded field intact, including units and styled ranges.
  // A separator may change width, so remap the rich text at the same time.
  const fields=readParts(t);
  if(fields){
    const keys=conditionKeys(t.arrowAnchor.side).filter(k=>fields[k]);
    let offset=0,line='',text=t.text,runs=t.runs||[];
    const edits=[];
    for(const key of keys){
      const value=fields[key];
      if(offset){
        const space=text[offset]==='\n'?1:2;
        const br=key==='note'||wide(line+', '+value)>bl*6;
        const sep=br?'\n':', ';
        if(text.slice(offset,offset+space)!==sep)edits.push({offset,space,sep});
        offset+=space;
        line=br?value:line+sep+value;
      }else line=value;
      offset+=value.length;
    }
    if(!edits.length||wide(t.text)<=bl*7.5&&!t.text.includes('\n'))return null;
    for(const {offset,space,sep} of edits.reverse()){
      runs=replaceTextRuns(text,runs,offset,offset+space,sep);
      text=text.slice(0,offset)+sep+text.slice(offset+space);
    }
    return {text,...(t.runs?{runs}:{})};
  }
  if (/\n/.test(t.text)||wide(t.text) <= bl * 7.5) return null;
  const text = t.text, at = [0], cost = [0];
  for (let i = 1; i < text.length; i++) {
    const p = text[i - 1], n = text[i], space = /\s/.test(p);
    if (!space && !(HAN.test(p) && /\S/.test(n) && !/[,;:，；：、。)）\]]/.test(n))) continue;
    if (space && /\s/.test(n)) continue;
    at.push(i); cost.push(breakCost(text.slice(0, i), text.slice(i)));
  }
  at.push(text.length); cost.push(0);
  const seen = new Map(), span = (i, j) => { const k = i * (at.length+1) + j; if (!seen.has(k)) seen.set(k, wide(text.slice(at[i], at[j]).trimEnd())); return seen.get(k); };
  let best = null;
  for (let w = bl * 4; w <= bl * 10; w += 4) {
    const f = [0], from = [0];
    for (let j = 1; j < at.length; j++) {
      f[j] = Infinity;
      for (let i = j - 1; i >= 0; i--) {
        const s = span(i, j);
        if (s > w) break;
        const c = f[i] + 1.1 + cost[j] + ((w - s) / w) ** 2 * 0.8;
        if (c < f[j]) { f[j] = c; from[j] = i; }
      }
    }
    const total = f[at.length - 1] + w / (bl * 1.9);
    if (Number.isFinite(total) && (!best || total < best.total - 1e-9)) { const cuts = []; for (let j = from[at.length - 1]; j > 0; j = from[j]) cuts.unshift(at[j]); best = { total, cuts }; }
  }
  if (!best?.cuts.length) return null;
  let out = text, runs = t.runs?.map((r) => ({ ...r }));
  for (const i of best.cuts.slice().reverse()) {
    if (/\s/.test(out[i - 1])) { out = out.slice(0, i - 1) + '\n' + out.slice(i); continue; }
    out = out.slice(0, i) + '\n' + out.slice(i);
    for (const r of runs || []) { if (r.start >= i) r.start++; if (r.end > i) r.end++; }
  }
  return { text: out, ...(runs ? { runs } : {}) };
}

function condition(source, c, opts) {
  const { doc, bl } = source;
  if (c.agents) { const m = measure(source, c.agents, opts), low = lower(m.parts, bl); return { agents: m, w: m.w, h: m.top + low.bottom, top: m.top, first: bl * 0.5 }; }
  const t = doc.texts.get(c.id), size = t.size || doc.styleOf(t).captionSize, fold = opts.fold ? foldText(doc, t, bl) : null;
  const b = layoutText(doc, { ...t, ...fold, x: 0, y: 0 }).box;
  return { id: c.id, anchored: c.anchored, fold, b, w: W(b), h: H(b), first: size };
}
// Conditions of an arrow in the order they stand from the shaft, and the room
// they need along it and to either side.
// An arrow made upright keeps them on the side where the author put them; other
// and only move them across where that side has no room for them.
const turned = (dx, dy) => dx < -1e-9 || (Math.abs(dx) <= 1e-9 && dy < 0);
function conditions(source, e, opts, { upright = false, other = false, only = null } = {}) {
  // An anchored field keeps its meaning (e.g. yield belongs below).
  if((other||only||upright)&&[...e.above,...e.below].some(c=>c.anchored&&readParts(source.doc.texts.get(c.id))))
    other=upright=only=false;
  const { r } = e, swap = (upright && turned(r.x2 - r.x1, r.y2 - r.y1) !== turned(0, r.y2 - r.y1)) !== other;
  const of = (side) => e[side].map((c) => condition(source, c, opts)), [p, q] = swap ? ['below', 'above'] : ['above', 'below'];
  const out = !only ? { above: of(p), below: of(q) } : { above: [], below: [], [only]: [...of('above'), ...of('below')] };
  if (swap || only) for (const side of ['above', 'below']) for (const c of out[side]) if (c.anchored) c.side = side;
  const list = [...out.above, ...out.below];
  return { ...out, w: Math.max(0, ...list.map((c) => c.w)), h: Math.max(0, ...list.map((c) => c.h)), pad: source.bl * 0.3,
    // extent from the shaft for a level (key h) or an upright (key w) arrow
    reach(side, key) { return this[side].reduce((s, c, i) => s + (i ? this.pad : c.first) + c[key], 0); } };
}
// conditions put beside the shaft p → q, as anchored captions place themselves
function putConditions(sheet, source, cond, p, q) {
  const d = v.sub(q, p), L = v.len(d) || 1, m = v.mid(p, q), flip = turned(d.x, d.y) ? -1 : 1;
  for (const side of ['above', 'below']) {
    const k = (side === 'above' ? -1 : 1) * flip, n = { x: -k * d.y / L, y: k * d.x / L };
    let off = 0;
    cond[side].forEach((c, i) => {
      const e = Math.abs(n.x) * c.w / 2 + Math.abs(n.y) * c.h / 2, at = v.add(m, v.mul(n, off + (i ? cond.pad : c.first) + e));
      off += (i ? cond.pad : c.first) + 2 * e;
      sheet.box = unionBox(sheet.box, { x1: at.x - c.w / 2, y1: at.y - c.h / 2, x2: at.x + c.w / 2, y2: at.y + c.h / 2 });
      if (c.agents) putNode(sheet, source, c.agents, at.x - c.w / 2, at.y - c.h / 2 + c.top);
      else if (c.anchored) { if (c.fold || c.side) sheet.texts.push({ id: c.id, fold: c.fold, side: c.side }); } else sheet.texts.push({ id: c.id, x: at.x - cx(c.b), y: at.y - cy(c.b), ...(c.fold ? { fold: c.fold } : {}) });
    });
  }
}

// ---------------------------------------------------------------- compounds
// The parts of one node, A + B, with their extents from the centre of each.
function measure(source, node, opts) {
  const { doc, scene, bl } = source, parts = [];
  for (const p of node.parts) {
    if (p.unit) {
      const u = p.unit, core = u.core, rigid = (u.beside || []).reduce(unionBox, u.box);
      const under = [...u.names.map((id) => ({ id, box: textBox(doc, scene, id) })), ...u.labels].filter((l) => l.box).sort((a, b) => a.box.y1 - b.box.y1);
      let nextLabel=0;
      const labels = under.map((l) => {
        const t = doc.texts.get(l.id), off = cx(l.box) - cx(core), near = source.live&&!!t.gen || Math.abs(off) < Math.max(bl * 0.55, W(core) * 0.26) || (t.align === 'center' && Math.abs(off) < W(core) / 2);
        const y=Math.max(nextLabel,l.box.y1-under[0].box.y1);
        nextLabel=y+H(l.box)+bl*.15;
        return { id: l.id, off: near ? 0 : off, shift: near ? -off : 0, y, w: W(l.box), h: H(l.box), from: l.box.y1 };
      });
      const left = Math.max(cx(core) - rigid.x1, ...labels.map((l) => l.w / 2 - l.off)), right = Math.max(rigid.x2 - cx(core), ...labels.map((l) => l.w / 2 + l.off));
      const axis=opts.axes?.get(u)??cy(core);
      parts.push({ unit: u, axis, left, right, w: left + right, top: axis - rigid.y1, bottom: rigid.y2 - axis, foot: core.y2 - axis, labels, tall: Math.max(0, ...labels.map((l) => l.y + l.h)) });
    } else if (p.sign) {
      const b = p.sign.box;
      parts.push({ sign: p.sign, left: W(b) / 2, right: W(b) / 2, w: W(b), top: p.sign.y - b.y1, bottom: b.y2 - p.sign.y });
    } else if (opts.fill) {
      const size = Math.round(bl * 8) / 10, w = textWidth('+', size);
      parts.push({ size, left: w / 2, right: w / 2, w, top: size / 2, bottom: size / 2 });
    }
  }
  return { node, parts, w: parts.reduce((s, p) => s + p.w, 0) + opts.gap * Math.max(0, parts.length - 1), gap: opts.gap,
    top: Math.max(0, ...parts.map((p) => p.top)), bottom: Math.max(0, ...parts.map((p) => p.bottom)) };
}
// Compound numbers of a row stand on one line under its structures, except
// below one so much smaller that its number would seem to belong elsewhere.
function lower(parts, bl) {
  const named = parts.filter((p) => p.labels?.length), line = Math.max(0, ...named.map((p) => p.bottom)), pad = bl * 0.45;
  const at = new Map(named.map((p) => [p, (line - p.bottom > bl * 3 ? p.bottom : line) + pad]));
  return { at, bottom: Math.max(0, ...parts.map((p) => Math.max(p.bottom, at.has(p) ? at.get(p) + p.tall : 0))) };
}
function putPart(sheet, source, p, x, y, label) {
  sheet.box = unionBox(sheet.box, { x1: x - p.left, y1: y - p.top, x2: x + p.right, y2: y + p.bottom });
  if (p.size) { sheet.add.push({ size: p.size, x, y: y - PLUS_CENTRE * p.size }); return; }
  if (p.sign) { const t = source.doc.texts.get(p.sign.id); sheet.texts.push({ id: p.sign.id, x: t.x + x - p.sign.x, y: t.y + y - p.sign.y }); return; }
  const { core } = p.unit, dx = x - cx(core), dy = y - p.axis;
  sheet.units.push({ unit: p.unit, dx, dy });
  for (const l of p.labels) {
    const t = source.doc.texts.get(l.id), top = y + label + l.y;
    sheet.texts.push({ id: l.id, x: t.x + dx + l.shift, y: t.y + top - l.from });
    sheet.box = unionBox(sheet.box, { x1: x + l.off - l.w / 2, y1: top, x2: x + l.off + l.w / 2, y2: top + l.h });
  }
}
function putNode(sheet, source, m, x, y, line = lower(m.parts, source.bl)) {
  for (const p of m.parts) { putPart(sheet, source, p, x + p.left, y, line.at.get(p)); x += p.w + m.gap; }
}
const newSheet = () => ({ units: [], texts: [], arrows: [], add: [], box: null });
function putShaft(sheet, e, p, q) {
  sheet.arrows.push({ id: e.r.id, x1: p.x, y1: p.y, x2: q.x, y2: q.y });
  sheet.box = unionBox(sheet.box, { x1: Math.min(p.x, q.x), y1: Math.min(p.y, q.y) - 2, x2: Math.max(p.x, q.x), y2: Math.max(p.y, q.y) + 2 });
}
function putArrow(sheet, source, e, cond, p, q) {
  // Chain order follows the imported path. A reversed step keeps its
  // own direction even when it is surrounded by forward steps.
  putShaft(sheet, e, e.reversed ? q : p, e.reversed ? p : q);
  putConditions(sheet, source, cond, p, q);
}

// ---------------------------------------------------------------- rows
// Break a sequence of tokens into rows: as few as fit, of about equal width.
// tokens: {w, kind, cost: price of starting a row with it (Infinity: never)}
function breakRows(tokens, gap, limit, snake) {
  const n = tokens.length, best = Array(n + 1).fill(Infinity), from = Array(n + 1).fill(-1);
  best[0] = 0;
  for (let j = 1; j <= n; j++) {
    let w = -gap;
    for (let i = j - 1; i >= 0; i--) {
      w += tokens[i].w + gap;
      // (in a serpentine the arrow between two rows stands upright beside them:
      // something must stand before it and after it)
      const start = snake && i > 0 ? i - 1 : i;
      if (i > 0 && (tokens[i].cost === Infinity || (snake && (i < 2 || tokens[i - 1].kind !== 'arrow' || tokens[i].kind === 'arrow')))) continue;
      if (!Number.isFinite(best[start])) continue;
      const over = w > limit + 1e-6;
      if (over && i < j - 1 && Number.isFinite(limit) && w > limit * 4) break;
      const price = best[start] + 1000 + (i ? tokens[i].cost : 0) + (over ? 2e5 * (w / limit) ** 2 : Number.isFinite(limit) ? ((limit - w) / limit) ** 2 * 100 : 0);
      if (price < best[j] - 1e-9) { best[j] = price; from[j] = i; }
    }
  }
  const rows = [];
  for (let j = n; j > 0;) { const i = from[j]; rows.unshift([i, j]); j = snake && i > 0 ? i - 1 : i; }
  return rows;
}

function chainTokens(source, chain, opts) {
  const tokens = [];
  for (const item of chain) {
    if (item.edge) { const cond = conditions(source, item.edge, opts); tokens.push({ kind: 'arrow', edge: item.edge, cond, cost: opts.wrap === 'end' ? 2500 : 0 }); continue; }
    const m = measure(source, item.node, opts);
    if (opts.wrap === 'snake') { if (m.parts.length) tokens.push({ kind: 'node', m, w: m.w, cost: 0 }); continue; }
    m.parts.forEach((p, i) => {
      const plus = !p.unit;
      tokens.push({ kind: 'part', part: p, w: p.w, cost: i === 0 ? (opts.wrap === 'end' ? 0 : 2500) : opts.wrap === 'end' ? (plus ? 600 : 60) : plus ? 60 : 600 });
    });
  }
  return tokens;
}

// If an arrow is on a line by itself, try to bring one adjacent
// compound from A + B onto that line. Leave the + with the other
// compound. Never widen the column or split a neighbouring step.
function pairLoneArrows(tokens, rows, gap, limit, wrap) {
  const sum = i => tokens[i].part?.unit && tokens[i + 1].part &&
    !tokens[i + 1].part.unit && tokens[i + 2].part?.unit;
  for (let k = 1; k + 1 < rows.length; k++) {
    const row = rows[k], [i, j] = row, shaft = tokens[i];
    if (j !== i + 1 || shaft.kind !== 'arrow') continue;
    const fits = t => t.w + gap + shaft.w <= limit + 1e-6;
    const before = rows[k - 1], after = rows[k + 1];
    const takeBefore = i - before[0] >= 3 && sum(i - 3) && fits(tokens[i - 1]);
    const takeAfter = after[1] - j >= 3 && sum(j) && fits(tokens[j]);
    if (takeBefore && (wrap === 'end' || !takeAfter)) {
      before[1] = row[0] = i - 1;
    } else if (takeAfter) {
      row[1] = after[0] = j + 1;
    }
  }
}

// A + B → C + D → E may wrap just before the second arrow. If the
// worksheet explicitly says C comes from step 1 and D is a fresh feed,
// carry "+ D" to step 2 when it fits. Never infer roles from the formula,
// force another line, or change an explicit wrap chosen in Arrange.
function carryNewFeeds(doc, tokens, rows, gap, limit) {
  if (rows.length < 2 || !Number.isFinite(limit) || !doc.routePlans?.length) return;
  const measurements = documentMeasurements(doc);
  const plans = new Map(readRoutePlans(doc.routePlans, measurements).map(p => [p.step, p]));
  if (!plans.size) return;
  const key = ids => [...ids].sort((a,b) => a-b).join(',');
  for (let n = 1; n < rows.length; n++) {
    const [start, end] = rows[n], before = rows[n - 1];
    const step = tokens[start].edge;
    if (!step || step.reversed || step.r.rxn || end - start < 2 || !tokens[start + 1].part?.unit) continue;
    const current = plans.get(step.r.id);
    if (!current) continue;
    let i = start - 1;
    while (i >= before[0] && tokens[i].part) i--;
    // Only the pattern [previous arrow, C, +, D, ..., next arrow].
    if (i < before[0] || start - i < 4 || (start - i) % 2) continue;
    const prev = tokens[i].edge;
    if (!prev || prev.reversed || prev.r.rxn) continue;
    const earlier = plans.get(prev.r.id);
    if (!earlier || !tokens[i + 1].part.unit) continue;
    const intermediate = key(tokens[i + 1].part.unit.atoms);
    if (earlier.product !== intermediate ||
        !current.feeds.some(f => f.input === intermediate && f.source === earlier.step)) continue;
    const extra = new Set(current.feeds.filter(f => !f.source).map(f => f.input));
    // Do not pull a declared co-product onto another line.
    for (const r of measurements) if (r.step === earlier.step && r.role !== 'omit') extra.delete(key(r.ids));
    const cut = i + 2;
    const feed = tokens.slice(cut, start);
    if (!feed.every(({part}, j) => j % 2 ? part.unit && extra.has(key(part.unit.atoms)) : part.sign)) continue;
    const width = tokens.slice(cut, end).reduce((w,t) => w + t.w + gap, -gap);
    if (width <= limit + 1e-6) before[1] = rows[n][0] = cut;
  }
}

// One chain in rows. Arrows share one length where that costs no extra row.
function flowChain(source, chain, opts) {
  const { bl } = source, { gap, width: limit, wrap } = opts, snake = wrap === 'snake';
  const tokens = chainTokens(source, chain, opts), arrows = tokens.filter((t) => t.kind === 'arrow');
  const least = opts.length ?? SHAFT * bl;
  for (const t of arrows) t.need = Math.max(least, t.cond.w + bl * 0.75);
  const set = (f) => { for (const t of arrows) t.w = f(t); };
  let space = limit, rows, sheet;
  for (let tries = 0; tries < 6; tries++) {
    set((t) => t.need);
    rows = breakRows(tokens, gap, space, snake);
    const longest = Math.max(0, ...arrows.map((t) => t.need)), wide = ([i, j]) => tokens.slice(i, j).reduce((s, t) => s + t.w + gap, -gap);
    let even = false;
    if (longest <= least * 2.2) {
      set(() => longest);
      const same = breakRows(tokens, gap, space, snake);
      even = same.length === rows.length && same.every((r) => wide(r) <= space + 1e-6);
      if (even) rows = same; else set((t) => t.need);
    }
    // otherwise at least within a row
    for (const [i, j] of even ? [] : rows) {
      const own = tokens.slice(i, j).filter((t) => t.kind === 'arrow'), max = Math.max(0, ...own.map((t) => t.need));
      const w = tokens.slice(i, j).reduce((s, t) => s + (t.kind === 'arrow' ? max : t.w) + gap, -gap);
      if (own.length > 1 && own.some((t) => t.w !== max) && w <= space) own.forEach((t) => { t.w = max; });
    }
    if (!snake) pairLoneArrows(tokens, rows, gap, space, wrap);
    if (opts.feedBreak && wrap === 'start') carryNewFeeds(source.doc, tokens, rows, gap, space);
    sheet = (snake ? snakeRows : plainRows)(source, tokens, rows, opts);
    const over = W(sheet.box) - limit;
    if (!snake || over <= 0.01 || rows.length >= tokens.length / 2) break;
    space = Math.max(bl * 6, space - Math.max(over, bl));
  }
  sheet.rows = rows.length;
  return sheet;
}

// The rows of a chain as its author drew them, when they read from left to
// right one under another: [from, to) in the tokens. null for anything else.
function drawnRows(source, tokens) {
  const { bl } = source, rows = [[0, tokens.length]];
  let last = null;
  for (const [i, t] of tokens.entries()) {
    let at;
    if (t.edge) {
      const { r } = t.edge;
      if (r.x2 <= r.x1 || Math.abs(r.y2 - r.y1) > (r.x2 - r.x1) * 0.4) return null;
      at = { x1: r.x1, x2: r.x2, y: (r.y1 + r.y2) / 2 };
    } else if (t.part.unit) { const b = t.part.unit.core; at = { x1: b.x1, x2: b.x2, y: cy(b) }; } else if (t.part.sign) at = { x1: t.part.sign.box.x1, x2: t.part.sign.box.x2, y: t.part.sign.y };
    else continue; // a plus sign that is still to be added
    const on = !last || (at.x1 > last.x2 - bl * 0.5 && Math.abs(at.y - last.y) < bl * 3);
    if (last && at.y > last.y + bl * 1.5 && at.x1 < last.x2) { rows.at(-1)[1] = i; rows.push([i, tokens.length]); } else if (!on) return null;
    last = at;
  }
  return rows.length > 1 ? rows : null;
}
function keepRows(source, chain, opts) {
  const { bl } = source, tokens = chainTokens(source, chain, { ...opts, wrap: 'start' }), rows = drawnRows(source, tokens);
  if (!rows) return null;
  const least = opts.length ?? SHAFT * bl, arrows = tokens.filter((t) => t.edge);
  for (const t of arrows) t.need = Math.max(least, t.cond.w + bl * 0.75);
  const longest = Math.max(0, ...arrows.map((t) => t.need));
  for (const [i, j] of rows) { const own = tokens.slice(i, j).filter((t) => t.edge), max = longest <= least * 2.2 ? longest : Math.max(0, ...own.map((t) => t.need)); for (const t of own) t.w = max; }
  const sheet = plainRows(source, tokens, rows, opts);
  sheet.rows = rows.length;
  return sheet;
}

const rowGap = (source, gap) => Math.max(source.bl * 1.7, gap * 1.6);
function plainRows(source, tokens, rows, opts) {
  const { bl } = source, { gap, align } = opts, sheet = newSheet();
  const lists = rows.map(([i, j]) => tokens.slice(i, j)), wide = (l) => l.reduce((s, t) => s + t.w + gap, -gap), widest = Math.max(...lists.map(wide));
  let y = 0;
  lists.forEach((list, r) => {
    // No complete term fits beside a single imported arrow. A horizontal
    // shaft alone between two rows has no visible direction of travel.
    // Connect the rows vertically, keeping annotated terms on their sides.
    if (r && r + 1 < lists.length && list.length === 1 && list[0].edge?.r.rxn && opts.wrap !== 'keep') {
      const t = list[0], cond = t.cond;
      const h = Math.max(opts.length ?? SHAFT * bl, cond.h + bl * 0.75);
      const left = cond.reach('below', 'w'), right = cond.reach('above', 'w');
      const x = Math.max(left, Math.min(widest / 2, widest - right));
      y += rowGap(source, gap);
      putArrow(sheet, source, t.edge, cond, { x, y }, { x, y: y + h });
      y += h;
      return;
    }
    const arrows = list.filter((t) => t.kind === 'arrow');
    const spare = widest - wide(list), line = lower(list.filter((t) => t.part).map((t) => t.part), bl);
    // flush on both sides: the arrows take up what is left over
    const more = align === 'justify' && arrows.length && (r < lists.length - 1 || spare < widest * 0.25) ? spare / arrows.length : 0;
    const top = Math.max(0, ...list.map((t) => (t.part ? t.part.top : t.cond.reach('above', 'h'))));
    const bottom = Math.max(line.bottom, ...arrows.map((t) => t.cond.reach('below', 'h')));
    y += r ? top + rowGap(source, gap) : 0;
    let x = align === 'center' ? spare / 2 : 0;
    for (const t of list) {
      if (t.part) putPart(sheet, source, t.part, x + t.part.left, y, line.at.get(t.part));
      else putArrow(sheet, source, t.edge, t.cond, { x, y }, { x: x + t.w + more, y });
      x += t.w + (t.part ? 0 : more) + gap;
    }
    y += bottom;
  });
  return sheet;
}

// Rows that run forwards and back in turn, joined by upright arrows.
function snakeRows(source, tokens, rows, opts) {
  const { bl } = source, { gap } = opts, sheet = newSheet();
  let prev = null;
  rows.forEach(([i, j], r) => {
    const list = tokens.slice(i, j), back = r % 2 === 1, nodes = list.filter((t) => t.m), arrows = list.filter((t) => t.edge);
    const line = lower(nodes.flatMap((t) => t.m.parts), bl);
    const top = Math.max(0, ...nodes.map((t) => t.m.top), ...arrows.map((t) => t.cond.reach('above', 'h')));
    const bottom = Math.max(line.bottom, ...arrows.map((t) => t.cond.reach('below', 'h')));
    let y = 0, x = 0;
    if (prev) {
      const t = tokens[i - 1], first = nodes[0].m, shaft = Math.max(opts.length ?? bl * 2.4, t.cond.h + bl * 0.6);
      y = Math.max(prev.y + prev.foot + gap + shaft + gap + first.top, prev.y + prev.bottom + rowGap(source, gap) + top);
      // conditions on the inner side of the upright arrow stand between the rows
      const inner = t.cond[back ? 'below' : 'above'].reduce((h, c) => Math.max(h, c.h), 0), from = prev.y + prev.foot + gap, into = first.top + gap;
      if (inner) y = Math.max(y, 2 * (top + bl * 0.8 + inner / 2) + from - into, 2 * (prev.y + prev.bottom + bl * 0.8 + inner / 2) - from + into);
      putArrow(sheet, source, t.edge, t.cond, { x: prev.x, y: prev.y + prev.foot + gap }, { x: prev.x, y: y - first.top - gap });
      x = prev.x + (back ? first.w / 2 : -first.w / 2);
    }
    let last = null;
    for (const t of list) {
      const x1 = back ? x - t.w : x;
      if (t.m) { putNode(sheet, source, t.m, x1, y, line); last = { x: x1 + t.w / 2, foot: Math.max(...t.m.parts.map((p) => (line.at.has(p) ? line.at.get(p) + p.tall : p.bottom))) }; } else putArrow(sheet, source, t.edge, t.cond, { x: back ? x1 + t.w : x1, y }, { x: back ? x1 : x1 + t.w, y });
      x = back ? x1 - gap : x1 + t.w + gap;
    }
    prev = { ...last, y, bottom };
  });
  return sheet;
}

// ---------------------------------------------------------------- rows and columns
// Branched and cyclic schemes keep the author's arrangement: compounds joined by
// level arrows share a row, by upright arrows a column, and the distances are
// made even. Solves x ≥ y + d constraints by longest paths.
function solve(n, constraints) {
  const into = Array.from({ length: n }, () => []), out = Array.from({ length: n }, () => []), deg = Array(n).fill(0), order = [];
  for (const c of constraints) { out[c.a].push(c); into[c.b].push(c); deg[c.b]++; }
  const at = Array(n).fill(0), queue = deg.map((d, i) => [d, i]).filter(([d]) => !d).map(([, i]) => i);
  while (queue.length) { const i = queue.shift(); order.push(i); for (const c of out[i]) { at[c.b] = Math.max(at[c.b], at[i] + c.d); if (!--deg[c.b]) queue.push(c.b); } }
  if (order.length < n) return null;
  // what has room moves next to its neighbours instead of to the margin
  for (let pass = 0; pass < 24; pass++) for (const i of pass % 2 ? order : order.slice().reverse()) {
    const lo = Math.max(-Infinity, ...into[i].map((c) => at[c.a] + c.d)), hi = Math.min(Infinity, ...out[i].map((c) => at[c.b] - c.d));
    if (into[i].length && out[i].length) at[i] = Math.max(lo, Math.min(hi, (lo + hi) / 2));
    else if (out[i].length) at[i] = hi;
    else if (into[i].length) at[i] = lo;
  }
  return at;
}
const classesOf = (n) => { const up = Array.from({ length: n }, (_, i) => i); const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; return { root, join: (a, b) => { up[root(a)] = root(b); }, copy() { const c = classesOf(n); for (let i = 0; i < n; i++) c.join(i, root(i)); return c; } }; };

function gridPlan(source, list, opts) {
  const { bl } = source, { gap } = opts, ids = [...new Set(list.flatMap((e) => [e.from, e.to]))], n = ids.length, at = new Map(ids.map((id, i) => [id, i]));
  const nodes = ids.map((id) => {
    const node = source.nodes[id], m = measure(source, node, opts), one = m.parts.length === 1 ? m.parts[0] : null;
    return { node, m, x: node.x, y: node.y, left: one ? one.left : m.w / 2, right: one ? one.right : m.w / 2 };
  });
  const least = opts.length ?? SHAFT * bl, steep = Math.tan(22 * Math.PI / 180);
  const edges = list.map((e) => {
    // (an arrow with an open end stands in line with its one compound)
    const open = e.open, dx = e.r.x2 - e.r.x1, dy = e.r.y2 - e.r.y1, way = open || Math.abs(dy) <= Math.abs(dx) * steep ? 'h' : Math.abs(dx) <= Math.abs(dy) * steep ? 'v' : 'd';
    // of two arrows between the same compounds each has its captions on its outer side
    const pair = open ? [] : list.filter((f) => !f.open && Math.min(f.from, f.to) === Math.min(e.from, e.to) && Math.max(f.from, f.to) === Math.max(e.from, e.to));
    const lies = ({ r }) => (way === 'v' ? r.x1 + r.x2 : r.y1 + r.y2), first = pair.length === 2 && pair.every((f) => f === e || lies(f) > lies(e));
    const only = pair.length === 2 && way !== 'd' ? (first === (way === 'h') ? 'above' : 'below') : null, look = { upright: way === 'v', only };
    const cond = conditions(source, e, opts, look);
    return { e, a: at.get(e.from), b: at.get(e.to), way, sign: (way === 'v' ? dy : dx) < 0 ? -1 : 1, cond, open, len: way === 'v' ? Math.max(opts.length ?? bl * 2.4, cond.h + bl * 0.6) : Math.max(least, cond.w + bl * 0.75) };
  });
  // Conditions of a slanted arrow need a wider fan where they would meet
  // something else: `rise` is the least height between its ends.
  const rise = new Map(), joined = { row: [], col: [] }, spread = [];
  const clash = () => new Error(tr('这些箭头的方向互相矛盾，排不成行和列。请先把结构大致摆好，或改用换行排版。'));
  // the two ends of a slanted arrow never share a row or a column
  const slanted = (p, q) => edges.some((k) => k.way === 'd' && !k.open && ((p.includes(k.a) && q.includes(k.b)) || (p.includes(k.b) && q.includes(k.a))));
  const build = (snap) => {
    const row = classesOf(n), col = classesOf(n);
    for (const k of edges) if (!k.open) { if (k.way === 'h') row.join(k.a, k.b); else if (k.way === 'v') col.join(k.a, k.b); }
    if (snap) { for (const [p, q] of joined.row) row.join(p, q); for (const [p, q] of joined.col) col.join(p, q); }
    const groups = (c) => { const m = new Map(); nodes.forEach((_, i) => m.set(c.root(i), [...(m.get(c.root(i)) || []), i])); return [...m.values()]; };
    const mean = (g, k) => g.reduce((s, i) => s + nodes[i][k], 0) / g.length;
    const tidy = (c, other, k, limit) => {
      const gs = groups(c).sort((p, q) => mean(p, k) - mean(q, k));
      for (let i = 0; i + 1 < gs.length; i++) {
        if (mean(gs[i + 1], k) - mean(gs[i], k) > limit) continue;
        const cross = new Set(gs[i].map((q) => other.root(q)));
        if (gs[i + 1].some((q) => cross.has(other.root(q))) || slanted(gs[i], gs[i + 1])) continue;
        c.join(gs[i][0], gs[i + 1][0]); gs[i + 1] = [...gs[i], ...gs[i + 1]];
      }
    };
    if (snap) {
      tidy(row, col, 'y', bl * 1.5); tidy(col, row, 'x', bl);
      // what one compound leads to on one side (or comes from) stands in a column
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
        const list = edges.filter((k) => !k.open && k.way !== 'v').map((k) => (k.a === i && k.sign === s ? k.b : k.b === i && k.sign === -s ? k.a : -1)).filter((j) => j >= 0);
        for (const j of list.slice(1)) {
          const [p, q] = [groups(col).find((g) => g.includes(list[0])), groups(col).find((g) => g.includes(j))];
          if (p !== q && !slanted(p, q) && Math.abs(nodes[j].x - nodes[list[0]].x) < bl * 5 && !q.some((a) => p.some((b) => row.root(a) === row.root(b)))) col.join(list[0], j);
        }
      }
    }
    if (nodes.some((_, i) => nodes.some((_, j) => j < i && row.root(i) === row.root(j) && col.root(i) === col.root(j)))) return null;
    const rows = groups(row), cols = groups(col), rowAt = new Map(), colAt = new Map();
    rows.forEach((g, i) => g.forEach((q) => rowAt.set(q, i))); cols.forEach((g, i) => g.forEach((q) => colAt.set(q, i)));
    const across = [], between = (i, j) => edges.filter((k) => !k.open && ((k.a === i && k.b === j) || (k.a === j && k.b === i)));
    const openLeft = (i) => Math.max(0, ...edges.filter((k) => k.open && k.way === 'h' && (k.open === 'from' ? k.b === i && k.sign > 0 : k.a === i && k.sign < 0)).map((k) => k.len + gap));
    const openRight = (i) => Math.max(0, ...edges.filter((k) => k.open && k.way === 'h' && (k.open === 'to' ? k.a === i && k.sign > 0 : k.b === i && k.sign < 0)).map((k) => k.len + gap));
    for (const g of rows) {
      g.sort((p, q) => nodes[p].x - nodes[q].x);
      for (let i = 0; i + 1 < g.length; i++) {
        const p = g[i], q = g[i + 1], ks = between(p, q).filter((k) => k.way !== 'v'), room = ks.length ? 2 * gap + Math.max(...ks.map((k) => k.len)) : Math.max(bl * 4, gap * 2);
        across.push({ a: colAt.get(p), b: colAt.get(q), d: nodes[p].right + openRight(p) + room + openLeft(q) + nodes[q].left });
      }
    }
    for (const k of edges) if (k.way === 'd' && !k.open) {
      const [p, q] = k.sign > 0 ? [k.a, k.b] : [k.b, k.a];
      across.push({ a: colAt.get(p), b: colAt.get(q), d: nodes[p].right + nodes[q].left + 2 * gap + Math.max(least, k.cond.w * 0.8, (rise.get(k) || 0) - nodes[p].right - nodes[q].left) });
    }
    // captions beside upright arrows need room between the columns
    const ups = edges.filter((k) => k.way === 'v' && !k.open).map((k) => {
      const right = k.sign > 0 ? 'above' : 'below', left = k.sign > 0 ? 'below' : 'above';
      return { k, c: colAt.get(k.a), x: nodes[k.a].x, y1: Math.min(nodes[k.a].y, nodes[k.b].y), y2: Math.max(nodes[k.a].y, nodes[k.b].y), left: k.cond.reach(left, 'w'), right: k.cond.reach(right, 'w') };
    }).sort((p, q) => p.x - q.x);
    ups.forEach((p, i) => ups.slice(i + 1).forEach((q) => { if (p.c !== q.c && p.y1 < q.y2 - 1 && q.y1 < p.y2 - 1) across.push({ a: p.c, b: q.c, d: p.right + q.left + bl }); }));
    for (const { p, q, d } of spread) if (colAt.get(p) !== colAt.get(q)) across.push({ a: colAt.get(p), b: colAt.get(q), d });
    if (across.some((c) => c.a === c.b)) return null;
    const X = solve(cols.length, across);
    if (!X) return null;
    const x = (i) => X[colAt.get(i)];
    // heights: whatever lies over or under something else keeps clear of it
    const items = [], lines = rows.map((g) => lower(g.flatMap((i) => nodes[i].m.parts), bl));
    const foot = (i) => Math.max(0, ...nodes[i].m.parts.map((p) => (lines[rowAt.get(i)].at.has(p) ? lines[rowAt.get(i)].at.get(p) + p.tall : p.bottom)));
    nodes.forEach((k, i) => items.push({ row: rowAt.get(i), x1: x(i) - k.left - openLeft(i), x2: x(i) + k.right + openRight(i), top: k.m.top, bottom: foot(i) }));
    for (const k of edges) if (k.way === 'h') {
      const i = k.open === 'from' ? k.b : k.a, [p, q] = k.open ? [x(i) - nodes[i].left - openLeft(i), x(i) + nodes[i].right + openRight(i)] : [x(k.a), x(k.b)];
      items.push({ row: rowAt.get(i), x1: Math.min(p, q), x2: Math.max(p, q), top: k.cond.reach('above', 'h'), bottom: k.cond.reach('below', 'h') });
    }
    const high = rows.map((g) => mean(g, 'y')), down = [];
    items.forEach((p) => items.forEach((q) => {
      if (p.row !== q.row && high[p.row] < high[q.row] && p.x1 < q.x2 + bl * 0.4 && q.x1 < p.x2 + bl * 0.4) down.push({ a: p.row, b: q.row, d: p.bottom + rowGap(source, gap) + q.top });
    }));
    for (const k of edges) if (k.way === 'v' && !k.open) { const [p, q] = k.sign > 0 ? [k.a, k.b] : [k.b, k.a]; down.push({ a: rowAt.get(p), b: rowAt.get(q), d: foot(p) + 2 * gap + k.len + nodes[q].m.top }); }
    // a row with nothing above it in its own columns still follows the one before
    const byHeight = rows.map((_, i) => i).sort((p, q) => high[p] - high[q]);
    for (let i = 0; i + 1 < byHeight.length; i++) down.push({ a: byHeight[i], b: byHeight[i + 1], d: bl });
    if (down.some((c) => c.a === c.b)) return null;
    for (const [k, d] of rise) { const p = rowAt.get(k.a), q = rowAt.get(k.b); if (p !== q) down.push(high[p] < high[q] ? { a: p, b: q, d } : { a: q, b: p, d }); }
    const Y = solve(rows.length, down);
    if (!Y) return null;
    // rows or columns that came to lie almost on one line are put on it
    if (snap) for (const [kind, list, at, limit, other] of [['col', cols, X, bl, row], ['row', rows, Y, bl * 1.5, col]]) {
      const order = list.map((_, i) => i).sort((p, q) => at[p] - at[q]);
      for (let i = 0; i + 1 < order.length; i++) {
        const p = list[order[i]], q = list[order[i + 1]];
        if (at[order[i + 1]] - at[order[i]] >= limit || slanted(p, q) || p.some((a) => q.some((b) => other.root(a) === other.root(b)))) continue;
        joined[kind].push([p[0], q[0]]);
        const better = build(true);
        if (better) return better;
        joined[kind].pop();
      }
    }
    return { x, y: (i) => Y[rowAt.get(i)], foot, line: (i) => lines[rowAt.get(i)], rows: rows.length };
  };
  let sheet = null;
  for (let pass = 0; pass < 9; pass++) {
    const g = build(true) || build(false);
    if (!g) { if (sheet) break; throw clash(); }
    sheet = put(g);
    let more = false;
    // a slanted arrow stays clearly slanted
    for (const k of edges) if (k.way === 'd' && !k.open) {
      const least = Math.abs(g.x(k.a) - g.x(k.b)) * 0.5;
      if (Math.abs(g.y(k.a) - g.y(k.b)) < least - 0.5) { rise.set(k, Math.max(rise.get(k) || 0, least)); more = true; }
    }
    // captions of a slanted arrow that come close to something go to its other
    // side once, if there is more room
    const room = (box, k) => Math.min(Infinity, ...sheet.solid.filter((b) => b.k !== k).map((b) => apart(box, b.box)));
    if (pass < 8) for (const s of sheet.slants) {
      if (s.shaft || s.k.tried || !s.k.cond.above.length === !s.k.cond.below.length) continue;
      const now = room(s.box, s.k);
      if (now > bl * 0.6) continue;
      s.k.tried = true;
      const was = s.k.cond, test = newSheet();
      s.k.cond = conditions(source, s.k.e, opts, { other: true });
      putConditions(test, source, s.k.cond, ...s.ends);
      if (room(test.box, s.k) > now + bl * 0.4) more = true; else s.k.cond = was;
    }
    if (more) continue;
    for (const s of sheet.slants) for (const b of sheet.solid) {
      const h = Math.min(s.box.y2, b.box.y2) - Math.max(s.box.y1, b.box.y1), w = Math.min(s.box.x2, b.box.x2) - Math.max(s.box.x1, b.box.x1);
      const near = s.shaft && b.words ? bl * 0.5 : bl * 0.2; // a caption stays nearer to its own shaft
      if (b.k === s.k || h <= -near || w <= -near || (s.shaft && ((b.n == null && !b.words) || b.n === s.k.a || b.n === s.k.b))) continue;
      rise.set(s.k, Math.max(rise.get(s.k) || 0, Math.abs(g.y(s.k.a) - g.y(s.k.b)) + Math.max(2 * h, 0) + bl * 0.8));
      more = true;
    }
    // captions beside an upright arrow push the neighbouring column away
    for (const s of sheet.sides) for (const b of sheet.solid) {
      const h = Math.min(s.box.y2, b.box.y2) - Math.max(s.box.y1, b.box.y1), w = Math.min(s.box.x2, b.box.x2) - Math.max(s.box.x1, b.box.x1), x0 = g.x(s.k.a);
      if (b.k === s.k || h <= 0 || w <= -bl * 0.3) continue;
      const right = cx(b.box) > x0, own = b.n != null ? [b.n] : [b.k.a, b.k.b], n = own.filter((i) => (g.x(i) - x0) * (right ? 1 : -1) > 1).sort((i, j) => Math.abs(g.x(i) - x0) - Math.abs(g.x(j) - x0))[0];
      if (n == null) continue;
      spread.push(right ? { p: s.k.a, q: n, d: g.x(n) - x0 + w + bl * 0.5 } : { p: n, q: s.k.a, d: x0 - g.x(n) + w + bl * 0.5 });
      more = true;
    }
    // a fan opens alike upwards and downwards
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const list = edges.filter((k) => k.way === 'd' && !k.open && ((k.a === i && k.sign === s) || (k.b === i && k.sign === -s))), far = (k) => g.y(k.a === i ? k.b : k.a) - g.y(i);
      const up = list.filter((k) => far(k) < 0).sort((a, b) => far(b) - far(a)), down = list.filter((k) => far(k) > 0).sort((a, b) => far(a) - far(b));
      for (let j = 0; j < Math.min(up.length, down.length); j++) {
        const [a, b] = [Math.abs(far(up[j])), far(down[j])], low = a < b ? up[j] : down[j], to = Math.max(a, b, rise.get(up[j]) || 0, rise.get(down[j]) || 0);
        if (to - Math.min(a, b) > 0.5) { rise.set(low, Math.max(rise.get(low) || 0, to)); more = true; }
      }
    }
    if (!more) break;
  }
  sheet.grid = true;
  return sheet;

  function put(g) {
    const sheet = Object.assign(newSheet(), { slants: [], sides: [], solid: [] });
    // boxes of one thing at a time, for the check above
    const alone = (k, draw) => { const old = sheet.box; sheet.box = null; draw(); const box = sheet.box; sheet.box = unionBox(old, box); if (box) sheet.solid.push({ ...k, box }); };
    nodes.forEach((k, i) => { if (k.m.parts.length) alone({ n: i }, () => putNode(sheet, source, k.m, g.x(i) - k.left, g.y(i), g.line(i))); });
    const twins = new Map();
    for (const k of edges) { const key = [Math.min(k.a, k.b), Math.max(k.a, k.b)].join(); twins.set(key, [...(twins.get(key) || []), k]); }
    for (const k of edges) {
      const A = nodes[k.a], B = nodes[k.b], a = { x: g.x(k.a), y: g.y(k.a) }, b = { x: g.x(k.b), y: g.y(k.b) };
      let p, q;
      if (k.open) {
        const i = k.open === 'from' ? k.b : k.a, N = nodes[i], o = { x: g.x(i), y: g.y(i) }, out = k.open === 'from' ? -1 : 1, s = k.sign * out;
        const near = { x: o.x + (s > 0 ? N.right + gap : -N.left - gap), y: o.y }, far = { x: near.x + s * k.len, y: o.y };
        [p, q] = out > 0 ? [near, far] : [far, near];
      } else if (k.way === 'h') { p = { x: a.x + k.sign * ((k.sign > 0 ? A.right : A.left) + gap), y: a.y }; q = { x: b.x - k.sign * ((k.sign > 0 ? B.left : B.right) + gap), y: b.y }; } else if (k.way === 'v') { p = { x: a.x, y: k.sign > 0 ? a.y + g.foot(k.a) + gap : a.y - A.m.top - gap }; q = { x: b.x, y: k.sign > 0 ? b.y - B.m.top - gap : b.y + g.foot(k.b) + gap }; } else {
        const clip = (from, N, to, i) => {
          const d = v.sub(to, from), box = { x1: -N.left - gap, x2: N.right + gap, y1: -N.m.top - gap, y2: g.foot(i) + gap };
          const t = Math.min(d.x > 0 ? box.x2 / d.x : d.x < 0 ? box.x1 / d.x : Infinity, d.y > 0 ? box.y2 / d.y : d.y < 0 ? box.y1 / d.y : Infinity, 0.48);
          return v.add(from, v.mul(d, t));
        };
        p = clip(a, A, b, k.a); q = clip(b, B, a, k.b);
      }
      // two arrows between the same compounds run side by side
      const pair = twins.get([Math.min(k.a, k.b), Math.max(k.a, k.b)].join());
      if (pair.length > 1 && !k.open) {
        const d = v.norm(v.sub(q, p)), nrm = Math.abs(d.x) > Math.abs(d.y) ? { x: 0, y: 1 } : { x: 1, y: 0 }, where = (z) => (z.e.r.x1 + z.e.r.x2) * nrm.x + (z.e.r.y1 + z.e.r.y2) * nrm.y;
        const off = (pair.slice().sort((s, t) => where(s) - where(t)).indexOf(k) - (pair.length - 1) / 2) * bl * 0.7;
        p = v.add(p, v.mul(nrm, off)); q = v.add(q, v.mul(nrm, off));
      }
      if (k.way === 'h' || k.open) { alone({ k }, () => putShaft(sheet, k.e, p, q)); alone({ k, words: true }, () => putConditions(sheet, source, k.cond, p, q)); continue; }
      const from = sheet.solid.length;
      alone({ k }, () => putConditions(sheet, source, k.cond, p, q));
      if (sheet.solid.length > from) sheet[k.way === 'd' ? 'slants' : 'sides'].push({ k, box: sheet.solid.at(-1).box, ends: [p, q] });
      if (k.way === 'v') { alone({ k }, () => putShaft(sheet, k.e, p, q)); continue; }
      putShaft(sheet, k.e, p, q);
      // (a slanted shaft is checked as a few short pieces)
      for (let i = 0; i < 8; i++) {
        const a = v.lerp(p, q, i / 8), b = v.lerp(p, q, (i + 1) / 8), box = { x1: Math.min(a.x, b.x), y1: Math.min(a.y, b.y), x2: Math.max(a.x, b.x), y2: Math.max(a.y, b.y) };
        sheet.solid.push({ k, box }); sheet.slants.push({ k, box, shaft: true });
      }
    }
    sheet.rows = g.rows;
    return sheet;
  }
}

// ---------------------------------------------------------------- plan
export function planRoute(source, { gap, length = null, width = Infinity, wrap = 'start', align = 'left', fill = true, fold = true, parallel='stack', compact=false, ringAxis=false, feedBreak=false }) {
  const { doc, version, bl } = source;
  if (version !== doc.version) throw new Error(tr('文档已变化，请重新打开'));
  if (!Number.isFinite(gap) || gap < 1 || gap > 500) throw new Error(tr('间距范围为 1–500 pt。'));
  if (length != null && !(length >= bl && length <= 1e6)) throw new Error(tr('箭长范围为 {0}–{1} pt。', trimNum(Math.ceil(bl * 10) / 10), 1000000));
  if (!(width > bl * 4)) throw new Error(tr('宽度太小，放不下一个结构。'));
  // a frame around everything keeps its distance: it takes part of the width
  const margins = source.frames.map((id) => frameMargins(doc, id, source.box, bl * 0.5));
  const opts = { gap, length, width: Math.max(bl * 4, width - Math.max(0, ...margins.map((m) => m.left + m.right + m.line))), wrap, align, fill, fold, feedBreak, axes:ringAxis?sharedRingAxes(source):null };
  const sheets = [];
  const top = (list) => Math.min(...list.map((x) => source.nodes[x].box.y1));
  const parts = wrap === 'keep' ? [] : source.chains.map((c) => ({ y: top(c.filter((k) => k.node).map((k) => source.nodes.indexOf(k.node))), make: () => flowChain(source, c, opts) }));
  const kept = wrap === 'keep' ? [] : source.rest.slice();
  if (wrap === 'keep') {
    for (const c of source.chains) {
      const sheet = keepRows(source, c, opts), list = c.filter((k) => k.edge).map((k) => k.edge);
      if (sheet) parts.push({ y: top(list.flatMap((e) => [e.from, e.to])), make: () => sheet }); else kept.push(list);
    }
    kept.push(...source.rest);
  }
  // Branched and convergent schemes can be tightened without breaking a
  // junction into two apparent compounds. Never shrink any drawing or label.
  let tightened=false;
  const branch=list=>{
    let best=gridPlan(source,list,opts);
    if(!compact||W(best.box)<=opts.width||list.length>48)return best;
    for(const ratio of [.85,.7,.55]){
      const trial={...opts,gap:Math.max(1,bl*.22,opts.gap*ratio),
        length:opts.length??bl*Math.max(2.6,SHAFT*ratio)};
      if(trial.gap>opts.gap)trial.gap=opts.gap;
      let candidate;
      try{candidate=gridPlan(source,list,trial);}catch{continue;}
      if(W(candidate.box)<W(best.box)-.1){best=candidate;tightened=true;}
      if(W(best.box)<=opts.width)break;
    }
    return best;
  };
  parts.push(...kept.map((list) => ({ y: top(list.flatMap((e) => [e.from, e.to])), make: () => branch(list) })));
  for (const p of parts.sort((a, b) => a.y - b.y)) sheets.push(p.make());

  // several schemes stand under one another
  const plan = { atoms: [], texts: [], arrows: [], graphics: [], add: [], rows: 0, kept: sheets.some((s) => s.grid), missing: source.missing };
  let y = 0;
  const merge = (s, ox, oy) => {
    for (const { unit, dx, dy } of s.units) {
      for (const id of unit.atoms) { const a = doc.atoms.get(id); plan.atoms.push({ id, x: a.x + dx + ox, y: a.y + dy + oy }); }
      for (const id of unit.texts) { const t = doc.texts.get(id); plan.texts.push({ id, x: t.x + dx + ox, y: t.y + dy + oy }); }
      for (const id of unit.arrows) { const r = doc.arrows.get(id); plan.arrows.push({ id, x1: r.x1 + dx + ox, y1: r.y1 + dy + oy, x2: r.x2 + dx + ox, y2: r.y2 + dy + oy }); }
      for (const id of unit.graphics) plan.graphics.push(movedGraphic(doc, id, dx + ox, dy + oy));
    }
    for (const t of s.texts) plan.texts.push({ id: t.id, ...(t.x == null ? {} : { x: t.x + ox, y: t.y + oy }), ...(t.fold ? { fold: t.fold } : {}), ...(t.side ? { side: t.side } : {}) });
    for (const r of s.arrows) plan.arrows.push({ id: r.id, x1: r.x1 + ox, y1: r.y1 + oy, x2: r.x2 + ox, y2: r.y2 + oy });
    for (const p of s.add) plan.add.push({ size: p.size, x: p.x + ox, y: p.y + oy });
    plan.rows += s.rows;
  };
  let box=null;
  // A stack can share an arrow axis. A row may contain independent schemes
  // if the complete bounding boxes and a generous gutter fit the column.
  const gutter=Math.max(bl*3.5,gap*3),rows=[];
  for(const s of sheets){
    let line=rows.at(-1);
    if(!line||parallel!=='row'||line.w+gutter+W(s.box)>opts.width){
      line={sheets:[],w:0,h:0,rows:0};rows.push(line);
    }
    line.w+=(line.sheets.length?gutter:0)+W(s.box);
    line.h=Math.max(line.h,H(s.box));line.rows=Math.max(line.rows,s.rows);
    line.sheets.push(s);
  }
  const axis=s=>s.arrows.length?Math.min(...s.arrows.map(a=>(a.x1+a.x2)/2))-s.box.x1:0;
  const common=Math.max(...sheets.map(axis));
  const extent=common+Math.max(...sheets.map(s=>W(s.box)-axis(s)));
  const axes=parallel==='axis'&&extent<=opts.width+.5;
  const wide=Math.max(...rows.map(line=>line.w));
  for(const line of rows){
    let x=align==='center'?(wide-line.w)/2:0;
    for(const s of line.sheets){
      merge(s, (axes?common-axis(s):x)-s.box.x1, y+(line.h-H(s.box))/2-s.box.y1);
      x+=W(s.box)+gutter;
    }
    y+=line.h+rowGap(source,gap)*1.3;
  }
  plan.rows=rows.reduce((n,line)=>n+line.rows,0);
  plan.tightened=tightened;
  plan.axisSkipped=parallel==='axis'&&!axes;
  // Measured as drawn, on a private copy with its captions in place, the
  // scheme keeps its upper left corner, so that arranging twice changes nothing.
  const draft = doc.clone(), drawn = applyRoute(draft, plan), only = { ...source.only, texts: drawn };
  box = routeBox(draft, buildScene(draft), only, source.frames);
  const ox = source.box.x1 - box.x1, oy = source.box.y1 - box.y1, pad = bl * 0.8;
  box = { x1: box.x1 + ox, y1: box.y1 + oy, x2: box.x2 + ox, y2: box.y2 + oy };
  shift(plan, ox, oy);
  let all = box, old = source.box;
  const edges = (g) => ({ x1: g.x - g.w / 2, y1: g.y - g.h / 2, x2: g.x + g.w / 2, y2: g.y + g.h / 2 });
  for (const [i, id] of source.frames.entries()) { // the frame follows its contents
    const g = framed(doc, id, box, margins[i]);
    plan.graphics.push(g);
    all = unionBox(all, edges(g)); old = unionBox(old, edges(doc.graphics.get(id)));
  }
  const meets = (f) => f.x1 < all.x2 + pad && f.x2 > all.x1 - pad && f.y1 < all.y2 + pad && f.y2 > all.y1 - pad;
  // what stood under the scheme moves down as it grows, like text under a figure
  const under = source.selected ? [] : source.fixed.filter((f) => f.y1 > old.y2 - 1), down = all.y2 - old.y2;
  if (down > 0 && under.some(meets)) for (const f of under) {
    f.moved = down;
    for (const id of f.ids) {
      (plan.under ||= new Set()).add(id);
      if (f.kind === 'graphics') { plan.graphics.push(movedGraphic(doc, id, 0, down)); continue; }
      const o = doc[f.kind].get(id);
      plan[f.kind].push(f.kind === 'arrows' ? { id, x1: o.x1, y1: o.y1 + down, x2: o.x2, y2: o.y2 + down } : { id, x: o.x, y: o.y + down });
    }
  }
  const still = source.fixed.filter((f) => !under.includes(f) || !f.moved);
  if (still.some(meets)) {
    const [ax,ay]=avoid(all,still,pad);
    shift(plan,ax,ay);
    all={x1:all.x1+ax,x2:all.x2+ax,y1:all.y1+ay,y2:all.y2+ay};
  }
  for (const f of under) delete f.moved;
  preserveLocks(doc,plan,still,all);
  if([...plan.atoms,...plan.add,...plan.texts.filter(t=>t.x!=null)].some(p=>!inRange(p.x)||!inRange(p.y)))throw Error(tr('排版范围过大，请减少结构数量或间距。'));
  const temp = doc.clone(), texts = applyRoute(temp, plan);
  checkLayoutDirections(doc, temp);
  plan.preview = buildScene(temp, { only: { ...source.only, texts } });
  plan.box = plan.preview.bbox;
  plan.fits = W(plan.box) <= width + 0.5;
  return plan;
}

// A fixed object translates the complete reflow. Incompatible constraints
// leave the original drawing intact. Never stretch a molecule to fit.
function preserveLocks(doc,plan,fixed,box){
  const rules=doc.editRules;
  if(!rules?.locks&&!rules?.pins)return;
  const fail=()=>{throw Error(tr('锁定位置冲突，请调整间距或解除锁定。'));};
  let dx,dy;
  const constrain=(x,y)=>{
    if(dx==null){dx=x;dy=y;}
    else if(Math.abs(dx-x)>1e-6||Math.abs(dy-y)>1e-6)fail();
  };
  for(const k of ['atoms','arrows','texts','graphics']){
    const locks=new Set([...(rules.locks?.[k]||[]),...(k==='atoms'?rules.pins||[]:[])]);
    for(const p of plan[k])if(locks.has(p.id)){
      const o=doc[k].get(p.id);
      if(p.fold||p.side&&p.side!==o.arrowAnchor?.side)fail();
      if(p.x!=null)constrain(o.x-p.x,o.y-p.y);
      if(p.x1!=null){
        constrain(o.x1-p.x1,o.y1-p.y1);
        constrain(o.x2-p.x2,o.y2-p.y2);
      }
    }
  }
  if(dx==null)return;
  shift(plan,dx,dy);
  if(fixed.length){
    const b={x1:box.x1+dx,x2:box.x2+dx,y1:box.y1+dy,y2:box.y2+dy};
    if(fixed.some(o=>b.x1<o.x2&&o.x1<b.x2&&b.y1<o.y2&&o.y1<b.y2))fail();
  }
}
function shift(plan, dx, dy) {
  for (const p of [...plan.atoms, ...plan.add, ...plan.texts]) if (p.x != null) { p.x += dx; p.y += dy; }
  for (const r of plan.arrows) { r.x1 += dx; r.x2 += dx; r.y1 += dy; r.y2 += dy; }
  for (const g of plan.graphics) moveGraphic(g, dx, dy);
}

export function applyRoute(doc, plan) {
  const kept = new Set(plan.texts.map((t) => t.id).filter((id) => !plan.under?.has(id))), arrows = new Set(plan.arrows.map((r) => r.id));
  const differs = (p, o) => Object.keys(p).some((k) => k !== 'id' && Math.abs(p[k] - (o[k] ?? 0)) > 1e-7);
  let moved = false;
  for (const kind of ['atoms', 'texts', 'arrows']) for (const p of plan[kind]) {
    const o = doc[kind].get(p.id), { side, fold, ...to } = p;
    if (!o) continue;
    if (fold && o.text !== fold.text) { Object.assign(o, fold); moved = true; }
    if (side && o.arrowAnchor && o.arrowAnchor.side !== side) { o.arrowAnchor = { ...o.arrowAnchor, side }; moved = true; }
    if (!differs(to, o)) continue;
    Object.assign(o, to);
    moved = true;
  }
  if (placeGraphics(doc, plan.graphics)) moved = true;
  if (moved) doc.touchGeometry();
  for (const { x, y, size } of plan.add) kept.add(doc.addText(x, y, '+', { size, align: 'center', chem: false }).id);
  for (const id of doc.arrowCaptions) if (arrows.has(doc.texts.get(id).arrowAnchor.id)) kept.add(id);
  return kept;
}
