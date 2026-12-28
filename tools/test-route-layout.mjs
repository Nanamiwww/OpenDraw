// Multi-step schemes: reading a drawing, breaking it into rows, branched and
// cyclic schemes, and linked reaction SMILES. All inputs are synthetic.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseDrawingText} from '../frontend/dist/js/native-file.js';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import * as io from '../frontend/dist/js/io.js';
import { buildScene, layoutText } from '../frontend/dist/js/render.js';
import { atomsBox, textBox, arrowBox, separatorCentre } from '../frontend/dist/js/arrange.js';
import { routeSource } from '../frontend/dist/js/route-source.js';
import { planRoute, applyRoute, foldText } from '../frontend/dist/js/route-layout.js';
import { reactionDrawing } from '../frontend/dist/js/reaction-input.js';
import { analysisGroups, reactionDefaults } from '../frontend/dist/js/stoichiometry.js';

await createRuntime();
const cm = (x) => x * 72 / 2.54, WIDE = cm(17.78);
const near = (a, b, m = 1e-6) => assert(Math.abs(a - b) <= m, a + ' != ' + b);

// spec: {m: [[smiles, x, y, number]], a: [[x1, y1, x2, y2, above, below, props]], t: [[x, y, text, props]]}
function draw({ m, a, t = [] }) {
  const d = new Doc();
  for (const [s, x, y, n] of m) {
    const { atoms } = io.addMolToDoc(d, io.smilesToMol(s), { center: { x, y } });
    if (n) d.addText(x, d.atomBox(atoms).y2 + 8, n, { align: 'center' });
  }
  for (const [x1, y1, x2, y2, above, below, props] of a) {
    const r = d.addArrow(x1, y1, x2, y2, props || {});
    for (const [side, s] of [['above', above], ['below', below]]) if (s) d.addText(0, 0, s, { align: 'center', lineHeight: 1.32, arrowAnchor: { id: r.id, side } });
  }
  for (const [x, y, s, p] of t) d.addText(x, y, s, p || {});
  d.touch();
  return d;
}
const lay = (d, opts = {}, sel = null) => {
  const source = routeSource(d, buildScene(d), sel), before = JSON.stringify(d.toJSON());
  const plan = planRoute(source, { gap: 9, width: WIDE, ...opts });
  assert.equal(JSON.stringify(d.toJSON()), before, 'a plan leaves the drawing alone');
  applyRoute(d, plan);
  return { source, plan };
};
const numbers = (d) => ['atoms', 'texts', 'arrows'].flatMap((k) => [...d[k].values()].flatMap((o) => ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'maxWidth'].map((q) => o[q] ?? 0)));
const bondsOf = (d) => [...d.bonds.values()].flatMap((b) => { const p = d.atoms.get(b.a), q = d.atoms.get(b.b); return [p.x - q.x, p.y - q.y, b.order]; });
const same = (a, b, what) => { assert.equal(a.length, b.length, what); a.forEach((x, i) => assert(Math.abs(x - b[i]) < 1e-6, what)); };

// Nothing printed may touch anything else. A slanted shaft is tested as a line.
function clear(d, name) {
  const scene = buildScene(d), list = [];
  for (const f of d.fragments()) list.push(['structure ' + f[0], atomsBox(d, scene, f)]);
  for (const t of d.texts.values()) list.push([JSON.stringify(t.text.slice(0, 20)), textBox(d, scene, t.id)]);
  for (const r of d.arrows.values()) {
    if (Math.abs(r.x1 - r.x2) < 1 || Math.abs(r.y1 - r.y2) < 1) list.push(['arrow ' + r.id, arrowBox(d, scene, r.id)]);
    else for (let i = 0; i < 30; i++) { const at = (k) => [r.x1 + (r.x2 - r.x1) * k / 30, r.y1 + (r.y2 - r.y1) * k / 30], [p, q] = [at(i), at(i + 1)]; list.push(['shaft ' + r.id, { x1: Math.min(p[0], q[0]), y1: Math.min(p[1], q[1]), x2: Math.max(p[0], q[0]), y2: Math.max(p[1], q[1]) }]); }
  }
  list.forEach(([n, a], i) => list.slice(i + 1).forEach(([m, b]) => {
    if (n === m || (/^shaft/.test(n) && /^shaft/.test(m))) return;
    assert(!(a.x1 < b.x2 - 0.6 && b.x1 < a.x2 - 0.6 && a.y1 < b.y2 - 0.6 && b.y1 < a.y2 - 0.6), `${name}: ${n} over ${m}`);
  }));
}
function check(name, d, opts = {}, sel = null) {
  const bonds = bondsOf(d), texts = [...d.texts.values()].map((t) => t.text), chem = JSON.stringify([...d.atoms.values()].map(({ x, y, ...a }) => a));
  const out = lay(d, opts, sel);
  clear(d, name);
  same(bondsOf(d), bonds, name + ': structures keep their shape');
  assert.deepEqual([...d.texts.values()].map((t) => t.text.replace(/\s/g, '')).slice(0, texts.length), texts.map((s) => s.replace(/\s/g, '')));
  assert.equal(JSON.stringify([...d.atoms.values()].map(({ x, y, ...a }) => a)), chem);
  const once = numbers(d);
  lay(d, opts, sel);
  same(numbers(d), once, name + ': arranging twice changes nothing');
  return { ...out, d };
}

// ---- a six-step route drawn on one line
const ROUTE = {
  m: [['O=C(O)c1ccccc1', 0, 0, '1'], ['COC(=O)c1ccccc1', 150, 5, '2'], ['OCc1ccccc1', 290, -4, '3 (92%)'], ['O=Cc1ccccc1', 430, 6, '4'], ['OC(C=C)c1ccccc1', 585, 0, '5'], ['CC(=O)OC(C=C)c1ccccc1', 760, 10, '6'], ['CC(=O)OC(CCO)c1ccccc1', 960, -5, '7']],
  a: [[40, 0, 100, 0, 'MeOH, H2SO4', 'reflux, 12 h'], [200, 0, 250, 0, 'LiAlH4 (1.5 equiv), THF, 0 °C to rt, 4 h'], [330, 0, 390, 0, 'PCC', 'CH2Cl2, rt'], [470, 0, 530, 0, 'CH2=CHMgBr', 'THF, −78 °C'], [640, 0, 700, 0, 'Ac2O, pyridine, DMAP (10 mol%), CH2Cl2, 0 °C to rt, 3 h, 95%'], [830, 0, 890, 0, '1) 9-BBN, THF; 2) H2O2, NaOH']],
};
// What a drawn scheme says: for each arrow the structures before and after it,
// its captions and the structures over it, and for each structure its own texts.
const meaning = (d) => {
  const src = routeSource(d, buildScene(d)), of = (n) => n.units.flatMap((u) => [...u.atoms, ...(u.words ? u.texts : [])]).sort((a, b) => a - b).join();
  const units = [...src.nodes.flatMap((n) => n.units), ...src.edges.flatMap((e) => [...e.above, ...e.below].flatMap((c) => c.agents?.units || []))];
  return JSON.stringify([src.edges.map((e) => [e.r.id, of(src.nodes[e.from]), of(src.nodes[e.to]), [...e.above, ...e.below].map((c) => (c.agents ? of(c.agents) : 't' + c.id)).sort()]).sort((a, b) => a[0] - b[0]),
    units.filter((u) => u.atoms.length).map((u) => [Math.min(...u.atoms), [...u.texts, ...u.names, ...u.labels.map((l) => l.id)].sort((a, b) => a - b)]).sort((a, b) => a[0] - b[0])]);
};
const SETTINGS = ['start', 'end', 'snake', 'keep'].flatMap((wrap) => [WIDE, cm(8.47), cm(12), Infinity].map((width) => ({ wrap, width })));
const centres = (d) => d.fragments().map((f) => { const b = d.atomBox(f); return { x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }; });
for (const wrap of ['start', 'end', 'snake']) for (const width of [WIDE, cm(8.47), cm(25)]) for (const align of ['left', 'center', 'justify']) {
  const { plan, d } = check(`route ${wrap} ${align}`, draw(ROUTE), { wrap, width, align });
  assert(plan.fits && plan.rows > 1, wrap + ' ' + plan.rows);
  // reading order: along the rows (a serpentine turns every other one round)
  const c = centres(d);
  for (let i = 1; i < c.length; i++) {
    if (Math.abs(c[i].y - c[i - 1].y) > 40) assert(c[i].y > c[i - 1].y);
    else if (wrap !== 'snake') assert(c[i].x > c[i - 1].x);
  }
  const arrows = [...d.arrows.values()];
  if (wrap === 'snake') assert(arrows.some((r) => Math.abs(r.x1 - r.x2) < 1e-6 && r.y2 > r.y1) && (plan.rows > 4 || arrows.some((r) => r.x2 < r.x1 - 1)));
  else {
    assert(arrows.every((r) => r.y1 === r.y2 && r.x2 - r.x1 >= 14.4 * 3.25 - 1e-6));
    // structures stand centred on their arrows, the numbers of a row on one line
    for (const r of arrows) assert(c.some((p) => Math.abs(p.y - r.y1) < 8));
    const rows = new Map();
    for (const t of d.texts.values()) if (/^\d( |$)/.test(t.text)) { const k = Math.round(t.y); rows.set(k, (rows.get(k) || 0) + 1); }
    assert(plan.rows > 5 || [...rows.values()].some((n) => n > 1));
    // the chosen side of the arrow at a break is kept in every row
    const lead = [...new Set(arrows.map((r) => r.y1))].map((y) => Math.min(...arrows.filter((r) => r.y1 === y).map((r) => r.x1)) < Math.min(...c.filter((p) => Math.abs(p.y - y) < 12).map((p) => p.x)));
    lead.forEach((first, i) => assert.equal(first, wrap === 'start' && i > 0));
  }
}
{
  const { plan } = check('no wrapping', draw(ROUTE), { width: Infinity });
  assert.equal(plan.rows, 1);
  // equal arrows where that costs no row
  const d = draw(ROUTE);
  lay(d, { width: cm(26) });
  const lengths = [...d.arrows.values()].map((r) => r.x2 - r.x1);
  lengths.forEach((l) => near(l, lengths[0]));
}
assert.throws(() => planRoute(routeSource(draw(ROUTE), buildScene(draw(ROUTE))), { gap: 0 }));

// Carry an explicitly charged feed, never a possible co-product, and
// respect the paper width and a user's explicit row strategy.
{
  const raw = readFileSync(new URL('../examples/stepwise.chemdoc',import.meta.url),'utf8');
  const scheme = (feedBreak,params={},without='') => {
    const d = Doc.fromJSON(parseDrawingText(raw));
    if(without==='worksheet')d.routePlans=[];
    if(without==='link')d.routePlans[1].feeds[0].source=0;
    const before=d.toJSON();
    const {plan}=lay(d,{feedBreak,length:160,fold:false,...params});
    assert.deepEqual(d.toJSON().routePlans,before.routePlans);
    assert.deepEqual(d.toJSON().measurements,before.measurements);
    return {d,plan};
  };
  const base=scheme(false),auto=scheme(true);
  for(const {d,plan} of [base,auto]){
    assert(plan.fits);assert.equal(plan.rows,2);
    assert(Math.abs(d.atoms.get(5).y-d.arrows.get(29).y1)<14.4);
  }
  const row2=d=>Math.abs(d.atoms.get(10).y-d.arrows.get(30).y1)<14.4;
  assert(row2(auto.d));assert(!row2(base.d));
  for(const missing of ['worksheet','link'])assert.deepEqual(numbers(scheme(true,{},missing).d),numbers(base.d));
  for(const params of [{wrap:'keep'},{wrap:'end'},{wrap:'snake'},{width:cm(10)}]){
    const normal=scheme(false,params),batch=scheme(true,params);
    assert.deepEqual(numbers(batch.d),numbers(normal.d));
    assert.equal(batch.plan.rows,normal.plan.rows);
  }
}
assert.throws(() => lay(draw({ m: [['CC', 0, 0], ['CO', 90, 0]], a: [] })), /箭头/);

// ---- conditions fold after commas, never between a number and its unit
{
  const d = new Doc();
  for (const s of ['Pd(PPh3)4 (5 mol%), K2CO3 (2.0 equiv), dioxane/H2O (4:1), 90 °C, 12 h', 'NaBH(OAc)3 (1.5 equiv), AcOH (10 mol%), 1,2-dichloroethane, 25 °C, 18 h, 81%', '三氟乙酸（10 当量），二氯甲烷，0 °C 至室温，2 小时，收率 92%']) {
    const bold = s.indexOf('°C'), t = d.addText(0, 0, s, { align: 'center', runs: [{ start: bold, end: bold + 2, bold: true }] }), f = foldText(d, t, 14.4);
    const lines = f.text.split('\n');
    assert(lines.length > 1 && lines.length < 7, lines.join(' / '));
    assert(lines.slice(0, -1).every((l) => /[,;，；、。]$/.test(l)), lines.join(' / '));
    assert.equal(f.text.replace(/\s/g, ''), s.replace(/\s/g, ''));
    assert.equal(f.text.slice(f.runs[0].start, f.runs[0].end), '°C');
    assert(layoutText(d, { ...t, ...f }).box.x2 < layoutText(d, t).box.x2);
  }
  assert.equal(foldText(d, d.addText(0, 0, 'NaH, THF'), 14.4), null);
  assert.equal(foldText(d, d.addText(0, 0, 'a line broken by its author,\nwhich stays as it is, however long it may be'), 14.4), null);
}

// ---- A + B, words as compounds, structures over the arrow, a missing plus sign
{
  const d = draw({ m: [['CC(=O)O', 0, 0], ['OCc1ccccc1', 95, 3], ['CC(=O)OCc1ccccc1', 330, -5], ['Cc1ccccc1', 185, -52]], a: [[150, 0, 220, 0, '', 'Δ']], t: [[48, -8, '+', { size: 12 }], [395, -8, '+', { size: 12 }], [412, -6, 'H2O', { size: 10 }]] });
  const { source } = check('sum', d);
  assert.deepEqual(source.nodes.map((n) => n.units.length), [2, 2]);
  assert.equal(source.edges[0].above.length, 1);
  assert.equal(source.missing, 0);
  const scene = buildScene(d), y = [...d.arrows.values()][0].y1;
  for (const t of d.texts.values()) if (t.text === '+') near(separatorCentre(t, scene), y);
  const bare = draw({ m: [['CC(=O)O', 0, 0], ['OCc1ccccc1', 95, 3], ['CC(=O)OCc1ccccc1', 330, -5]], a: [[150, 0, 220, 0]] });
  assert.equal(lay(bare, { fill: false }).source.missing, 1);
  assert.equal(bare.texts.size, 0);
  lay(bare);
  assert.deepEqual([...bare.texts.values()].map((t) => t.text), ['+']);
}

// ---- branched, convergent and cyclic schemes keep the author's arrangement
{
  const { source, d } = check('branch', draw({
    m: [['O=Cc1ccccc1', 0, 0, '1'], ['OCc1ccccc1', 160, 8, '2'], ['ClCc1ccccc1', 330, -6, '3'], ['O=C(O)c1ccccc1', 10, 150, '4'], ['COC(=O)c1ccccc1', 190, 160, '5']],
    a: [[45, 0, 110, 4, 'NaBH4', 'MeOH'], [205, 5, 280, 0, 'SOCl2'], [4, 50, 6, 105, 'KMnO4, H2O, 80 °C, 2 h'], [60, 152, 130, 158, 'MeOH', 'H2SO4']] }));
  assert.equal(source.chains.length, 0);
  const c = centres(d), r = [...d.arrows.values()];
  near(c[0].y, c[1].y, 8); near(c[0].x, c[3].x, 8); near(c[1].x, c[4].x, 8);
  assert(r.every((k) => k.x1 === k.x2 || k.y1 === k.y2));
  const fan = check('fan', draw({ m: [['O=Cc1ccccc1', 0, 0, '1'], ['OCc1ccccc1', 200, -130, '2a'], ['O=C(O)c1ccccc1', 210, 0, '2b'], ['OC(=O)C=Cc1ccccc1', 220, 130, '2c']], a: [[40, -30, 150, -110, 'NaBH4'], [50, 0, 150, 0, 'KMnO4'], [40, 30, 150, 110, 'CH2(CO2H)2']] }));
  const f = centres(fan.d);
  near(f[1].x, f[3].x, 12); near(f[0].y - f[1].y, f[3].y - f[0].y, 12);
  const cycle = check('cycle', draw({ m: [['Cl[Pd]c1ccccc1', 0, 0], ['C[Pd]c1ccccc1', 210, -6], ['[Pd]', 215, 140], ['Clc1ccccc1', -5, 150]], a: [[60, 0, 150, 0, 'MeB(OH)2'], [210, 40, 212, 110, 'reductive elimination'], [180, 143, 60, 146, 'ArCl'], [-2, 110, 0, 50, 'oxidative addition']] }));
  // the captions of upright arrows stay on the side where they stood
  const scene = buildScene(cycle.d), text = (s) => textBox(cycle.d, scene, [...cycle.d.texts.values()].find((t) => t.text === s).id), q = [...cycle.d.arrows.values()];
  assert(text('reductive elimination').x1 > q[1].x1 && text('oxidative addition').x2 < q[3].x1);
}

// ---- rows the author already broke, arrows in a line, open ends
for (const [name, spec, steps] of [
  ['arrow first', { m: [['O=Cc1ccccc1', 0, 0, '1'], ['OCc1ccccc1', 160, 8, '2'], ['ClCc1ccccc1', 120, 150, '3'], ['N#CCc1ccccc1', 300, 155, '4']], a: [[45, 0, 110, 0, 'NaBH4'], [0, 150, 70, 150, 'SOCl2'], [160, 150, 240, 150, 'NaCN']] }, 3],
  ['arrow last', { m: [['O=Cc1ccccc1', 0, 0, '1'], ['OCc1ccccc1', 160, 8, '2'], ['ClCc1ccccc1', 0, 150, '3'], ['N#CCc1ccccc1', 180, 155, '4']], a: [[45, 0, 110, 0, 'NaBH4'], [210, 0, 280, 0, 'SOCl2'], [45, 150, 120, 150, 'NaCN']] }, 3],
  ['two arrows', { m: [['O=Cc1ccccc1', 0, 0, '1'], ['OCc1ccccc1', 260, 8, '9']], a: [[45, 0, 100, 0], [110, 0, 165, 0]] }, 2],
]) {
  const { source } = check(name, draw(spec));
  assert.deepEqual([source.chains.length, source.steps], [1, steps], name);
  check(name + ', kept', draw(spec), { wrap: 'keep' });
}

// ---- changing one's mind: arranged again in any other way, from any result,
// the scheme still says the same
for (const [name, spec, test] of [
  ['a reagent over the second row', { m: [['CC(C)Cc1ccc(cc1)C(C)C(=O)O', 0, 0, '1'], ['CC(=O)Nc1ccccc1', 130, 0, '2'], ['CCN(CC)CC', 245, -30], ['Oc1ccccc1', 340, 0, '3']], a: [[180, 0, 300, 0, '', 'DMF']], t: [[75, -5.5, '+', { size: 12, align: 'center', chem: false }]] }],
  ['a sum over a shaft', { m: [['OCc1ccccc1', 0, 0, '1'], ['CC(=O)Cl', 120, -32], ['CCN(CC)CC', 185, -34], ['CC(=O)OCc1ccccc1', 330, 0, '2'], ['O=Cc1ccccc1', 480, 0, '3']], a: [[45, 0, 260, 0], [385, 0, 435, 0, 'MnO2']], t: [[148, -38, '+', { size: 12, align: 'center', chem: false }]] }],
  ['names above', { m: [['CCO', 0, 0], ['CC=O', 130, 0], ['CC(=O)O', 260, 0]], a: [[30, 0, 95, 0, 'PCC'], [160, 0, 225, 0, 'O2']], t: [[-18, -32, 'ethanol'], [108, -32, 'acetaldehyde'], [238, -36, 'acetic acid']] }],
  ['no starting material', { m: [['O=Cc1ccccc1', 110, 0, '2'], ['OCc1ccccc1', 260, 0, '3'], ['ClCc1ccccc1', 410, 0, '4']], a: [[0, 0, 70, 0, 'PCC, CH2Cl2'], [150, 0, 215, 0, 'NaBH4'], [305, 0, 370, 0, 'SOCl2']] },
    (d) => assert(Math.max(...[...d.arrows.values()].map((r) => Math.max(r.x1, r.x2))) < 500)],
  ['no product', { m: [['O=Cc1ccccc1', 0, 0, '2'], ['OCc1ccccc1', 150, 0, '3'], ['ClCc1ccccc1', 300, 0, '4']], a: [[40, 0, 105, 0, 'NaBH4'], [195, 0, 260, 0, 'SOCl2'], [340, 0, 405, 0, 'NaCN, DMSO']] }],
]) {
  const first = meaning(draw(spec));
  for (const a of SETTINGS) {
    const d = draw(spec);
    lay(d, a); clear(d, name); test?.(d);
    assert.equal(meaning(d), first, `${name}: ${JSON.stringify(a)}`);
    for (const b of SETTINGS.filter((s) => s.wrap !== a.wrap)) {
      const e = d.clone();
      lay(e, b); clear(e, name);
      assert.equal(meaning(e), first, `${name}: ${JSON.stringify(a)} then ${JSON.stringify(b)}`);
    }
  }
}
// rows a layout made are kept as rows: no structure comes to lie under a caption of the next
{
  const spec = { m: [['C[C@H](N)C(=O)OC', 0, 0, '1'], ['OC(=O)c1ccc(cc1)[N+](=O)[O-]', 95, 0, '2 (87%)'], ['Clc1ncccn1', 250, 0, '3'], ['ClC(=O)OCc1ccccc1', 30, 85], ['c1ccc2[nH]ccc2c1', 110, 130, '4'], ['CCO', 250, 130, '5']],
    a: [[150, 0, 215, 0], [0, 130, 70, 130], [150, 130, 215, 130, 'K2CO3 (2.0 equiv)\nacetone, 60 °C\n18 h']], t: [[45, -5.5, '+', { size: 12, align: 'center', chem: false }]] };
  const { plan, d } = check('kept rows', draw(spec), { wrap: 'keep' });
  assert.equal(plan.rows, 2);
  const r = [...d.arrows.values()];
  assert(r[0].y1 < r[1].y1 && r[1].y1 === r[2].y1);
}
// two arrows between the same compounds have their captions on the outer sides,
// a slanted arrow has them where there is room
{
  const { d } = check('back and forth', draw({ m: [['CC(=O)O', 0, 0, '1'], ['CC(=O)OCC', 160, 0, '2']], a: [[35, -5, 115, -5, 'EtOH, H+'], [115, 6, 35, 6, 'H2O, NaOH']] }));
  const scene = buildScene(d), [p, q] = [...d.arrows.values()], at = (s) => textBox(d, scene, [...d.texts.values()].find((t) => t.text === s).id);
  assert(at('EtOH, H+').y2 < p.y1 && at('H2O, NaOH').y1 > q.y1);
  const fan = check('fan with captions', draw({ m: [['O=C1CCCCC1', 0, 0, '27'], ['OC1CCCCC1', 200, -90, '28, 98%'], ['ON=C1CCCCC1', 200, 0, '29, 90%'], ['C=C1CCCCC1', 200, 90, '30, 76%']],
    a: [[35, -18, 130, -80, 'NaBH4'], [40, 0, 135, 0, 'NH2OH·HCl', 'NaOAc'], [35, 18, 130, 80, 'Ph3P=CH2']] })).d;
  const s = buildScene(fan), far = (r, b) => Math.min(...Array.from({ length: 21 }, (_, i) => Math.hypot(Math.max(0, b.x1 - (r.x1 + (r.x2 - r.x1) * i / 20), (r.x1 + (r.x2 - r.x1) * i / 20) - b.x2), Math.max(0, b.y1 - (r.y1 + (r.y2 - r.y1) * i / 20), (r.y1 + (r.y2 - r.y1) * i / 20) - b.y2))));
  for (const t of fan.texts.values()) if (t.arrowAnchor) { const b = textBox(fan, s, t.id), list = [...fan.arrows.values()].sort((m, n) => far(m, b) - far(n, b)); assert.equal(list[0].id, t.arrowAnchor.id, t.text); }
}

// ---- what belongs together stays together; what does not is left alone
{
  const d = draw({ m: [['O=Cc1ccccc1', 0, 0, '1'], ['OCc1ccccc1', 190, 0], ['ClCc1ccccc1', 330, 0], ['N#CCc1ccccc1', 520, 5, '4']], a: [[45, 0, 110, 0, 'NaBH4'], [235, 0, 285, 0, '', '', { kind: 'resonance' }], [395, 0, 460, 0, 'NaCN']] });
  const g = d.addGraphic('bracket', { x: 260, y: 0, w: 230, h: 90, style: 'square', sup: '‡' });
  d.touch();
  const f = d.fragments(), gap = d.atoms.get(f[2][0]).x - d.atoms.get(f[1][0]).x, off = d.atoms.get(f[1][0]).x - g.x;
  const { source } = check('bracket', d, { width: 300 });
  assert.deepEqual([source.nodes.length, source.steps], [3, 2]);
  near(d.atoms.get(f[2][0]).x - d.atoms.get(f[1][0]).x, gap); near(d.atoms.get(f[1][0]).x - d.graphics.get(g.id).x, off);
}
{
  const spec = { m: [['O=Cc1ccccc1', 0, 0, '1'], ['OCc1ccccc1', 190, 0, '2'], ['ClCc1ccccc1', 380, 0, '3'], ['N#CCc1ccccc1', 570, 5, '4'], ['N#Cc1ccccc1', 760, 0, '5']], a: [[45, 0, 140, 0, 'NaBH4'], [235, 0, 330, 0, 'SOCl2'], [425, 0, 510, 0, 'NaCN'], [620, 0, 700, 0]], t: [[-40, -120, 'Scheme 1. A route'], [100, 130, 'Reagents and conditions']] };
  const d = draw(spec), frame = d.addGraphic('rect', { x: 380, y: 10, w: 860, h: 130, fill: '#f3f8fd', z: -1 });
  d.touch();
  const [title, note] = [...d.texts.values()].slice(-2), was = [title.x, title.y, note.x], distance = note.y - (frame.y + frame.h / 2);
  check('frame', d, { width: 360 });
  const r = d.graphics.get(frame.id);
  assert.deepEqual([title.x, title.y, note.x], was);
  near(note.y - (r.y + r.h / 2), distance);
  for (const a of d.atoms.values()) assert(Math.abs(a.x - r.x) < r.w / 2 && Math.abs(a.y - r.y) < r.h / 2);
  // the frame is part of the width that was asked for
  for (const width of [cm(17.78), cm(12), cm(9)]) {
    const e = draw(spec); e.addGraphic('rect', { x: 380, y: 10, w: 860, h: 130 }); e.touch();
    lay(e, { width });
    const g = [...e.graphics.values()][0];
    assert(g.w <= width + 0.01, g.w + ' > ' + width);
  }
}
{
  // a selection moves nothing else
  const d = draw({ m: [['O=Cc1ccccc1', 0, 0], ['OCc1ccccc1', 190, 0], ['ClCc1ccccc1', 380, 0], ['CCO', 20, 70], ['CC=O', 160, 70]], a: [[45, 0, 140, 0], [235, 0, 330, 0], [60, 70, 120, 70]] });
  const f = d.fragments(), arrows = [...d.arrows.keys()], atoms = new Set(f.slice(0, 3).flat()), rest = f.slice(3).flat().map((id) => ({ ...d.atoms.get(id) }));
  lay(d, { width: 200 }, { atoms, texts: new Set(), arrows: new Set(arrows.slice(0, 2)), graphics: new Set() });
  for (const a of rest) assert.deepEqual(d.atoms.get(a.id), a);
  clear(d, 'selection');
}

// ---- reaction SMILES that follow from one another become one route
const smiles = (d, ids) => io.identifiers(d, new Set(ids)).smiles;
{
  const one = reactionDrawing(['O=C(O)c1ccccc1>>COC(=O)c1ccccc1>>OCc1ccccc1>>O=Cc1ccccc1>C=C[Mg]Br>OC(C=C)c1ccccc1 gram scale']).doc;
  assert.equal(one.arrows.size, 4); assert.equal(one.fragments().length, 6);
  clear(one, 'one line');
  const lines = reactionDrawing(['O=C(O)c1ccccc1.CO>OS(=O)(=O)O>COC(=O)c1ccccc1 reflux, 12 h', 'COC(=O)c1ccccc1>>OCc1ccccc1', 'c1ccccc1CO>>O=Cc1ccccc1', 'O=Cc1ccccc1.CC(C)=O>>CC(=O)C=Cc1ccccc1 NaOH']).doc;
  clear(lines, 'four lines');
  const arrows = [...lines.arrows.values()], all = lines.fragments();
  assert.deepEqual(arrows.map((r) => r.rxn.map((part) => new Set(part.map(([id]) => all.findIndex((f) => f.includes(id)))).size)), [[2, 1, 1], [1, 0, 1], [1, 0, 1], [2, 0, 1]]);
  assert.equal(lines.fragments().filter((f) => smiles(lines, f) === 'OCc1ccccc1').length, 1);
  const tree = reactionDrawing(['Brc1ccccc1.COB(OC)OC>>OB(O)c1ccccc1', 'Nc1ccccn1>>Brc1ccccn1', 'OB(O)c1ccccc1.Brc1ccccn1>>c1ccc(cc1)-c1ccccn1 Pd', 'c1ccc(cc1)-c1ccccn1>>C1CCC(CC1)C1CCCCN1', 'c1ccc(cc1)-c1ccccn1>>C[n+]1ccccc1-c1ccccc1']).doc;
  clear(tree, 'convergent');
  assert.equal(tree.arrows.size, 6);
  // The record of an arrow holds every compound in the role it was typed in,
  // also one drawn over the arrow or reached by an arrow of its own.
  const record = (d) => [...d.arrows.values()].filter((r) => r.rxn).map((r) => r.rxn.map((part) => d.fragments().filter((f) => part.some(([id]) => f.includes(id))).map((f) => smiles(d, f)).sort().join('.')).join('>'));
  assert.deepEqual(record(tree).slice(0, 3), ['Brc1ccccc1.COB(OC)OC>>OB(O)c1ccccc1', 'Nc1ccccn1>>Brc1ccccn1', 'Brc1ccccn1.OB(O)c1ccccc1>>c1ccc(-c2ccccn2)cc1']);
  const imine = reactionDrawing(['CCO>>CC=O', 'CC=O.CN>>CC=NC.O']).doc;
  assert.deepEqual(record(imine), ['CCO>>CC=O', 'CC=O.CN>>CC=NC.O']);
  {
    const rows = analysisGroups(imine), found = reactionDefaults(imine, [...imine.arrows.values()][1], rows);
    assert.deepEqual(rows.map((g) => smiles(imine, g.atoms) + ' ' + found.role(g)).sort(), ['CC=NC out', 'CC=O in', 'CCO omit', 'CN in', 'O out']);
  }
  // a group between two steps on one line is drawn once
  const group = reactionDrawing(['CCO>>CC=O.CN>>CC=NC']).doc;
  assert.equal(group.fragments().length, 4);
  assert.deepEqual(record(group), ['CCO>>CC=O.CN', 'CC=O.CN>>CC=NC']);
  // and the drawing is read back as it was entered, in any layout
  for (const [n, d] of Object.entries({ one, lines, tree, imine, group })) {
    const first = meaning(d);
    for (const o of SETTINGS) { const e = d.clone(); lay(e, o); clear(e, n); assert.equal(meaning(e), first, `${n} ${JSON.stringify(o)}`); }
  }
  // a compound that is made again closes no circle, and unrelated lines stay apart
  assert.equal(reactionDrawing(['CCO>>CC=O', 'CC=O>>CCO']).doc.fragments().length, 3);
  assert.equal(reactionDrawing(['CC=O.O>>CC(O)O', 'CCO>>CC#N']).doc.fragments().length, 5);
  assert.equal(reactionDrawing(['[CH3:1][OH:2]>>[CH2:1]=[O:2]', 'C=O>>CO']).doc.fragments().length, 4);
  for (const bad of ['C>>C>C', 'CC>>', '>>CC', 'CC>>CO>>', 'C..C>>CC']) assert.throws(() => reactionDrawing([bad]));
  // one reaction wider than the page is broken into rows
  const wide = reactionDrawing(['OC(=O)CCCCC(=O)O.NCCCCCCN.CC(=O)OC(=O)C.OCC(O)CO.c1ccccc1C(=O)O.CCCCCCCCCC(=O)O>>CC(=O)NCCCCCCNC(=O)CCCCC(=O)O.OC(=O)c1ccccc1.CCCCCCCCCC(=O)OCC(O)CO']).doc, b = buildScene(wide).bbox;
  clear(wide, 'wide');
  assert(b.x2 - b.x1 <= WIDE && b.y2 - b.y1 > 150);
}

// ---- many random schemes
let seed = 20261219;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)], jitter = (s) => (rnd() - 0.5) * 2 * s;
const MOLS = ['CCO', 'CC(=O)O', 'c1ccccc1', 'Oc1ccccc1C(=O)O', 'CC(C)(C)OC(=O)NCCN', 'O=C1CCCCC1', 'CCCCCCCCCC(=O)OCC', 'c1ccc2c(c1)[nH]c1ccccc12', 'O=C(Nc1ccccc1)c1ccncc1', 'CC1CCC(C(C)C)C(O)C1', 'N#Cc1ccc(F)cc1', 'O=S(=O)(Cl)c1ccccc1', 'CN1CCN(CC1)c1ccccc1', 'C#CCOC(=O)C=Cc1ccccc1', 'ClC(Cl)Cl', 'OB(O)c1ccc(Br)cc1', 'CCN(CC)CC', 'COc1cc(C=O)ccc1O', 'O=C1c2ccccc2C(=O)c2ccccc12', 'CCCCCCCCCCCCCCCCO'];
const WORDS = ['NaH', 'THF, rt', 'Pd(PPh3)4 (5 mol%), K2CO3 (2.0 equiv), dioxane/H2O (4:1), 90 °C, 12 h', 'Boc2O, Et3N', 'reflux, 24 h\nthen NaHCO3', '三氟乙酸，二氯甲烷，室温 2 小时'];
for (let round = 0; round < 60; round++) {
  const d = new Doc(), n = 2 + Math.floor(rnd() * 7), want = [];
  let x = 0, missing = 0;
  for (let i = 0; i < n; i++) {
    const k = pick([1, 1, 1, 2, 3]);
    want.push(k);
    for (let q = 0; q < k; q++) {
      if (q) { if (rnd() < 0.85) d.addText(x + 14, jitter(5) - 6, '+', { size: 12, align: 'center' }); else missing++; x += 28; }
      const { atoms } = io.addMolToDoc(d, io.smilesToMol(pick(MOLS)), { center: { x: 0, y: jitter(5) } });
      d.touch();
      let b = atomsBox(d, buildScene(d), atoms);
      for (const id of atoms) d.atoms.get(id).x += x - b.x1;
      d.touch(); b = atomsBox(d, buildScene(d), atoms);
      if (rnd() < 0.6) d.addText((b.x1 + b.x2) / 2 + jitter(5), b.y2 + 6 + rnd() * 8, String(i + 1) + (rnd() < 0.3 ? ' (82%)' : ''), { align: 'center', size: 10 });
      x = b.x2;
    }
    if (i === n - 1) break;
    const long = 40 + rnd() * 60;
    x += 10 + rnd() * 25;
    const r = d.addArrow(x, jitter(3), x + long, jitter(3), { kind: pick(['arrow', 'arrow', 'equil', 'dashed', 'retro']) });
    if (rnd() < 0.2) io.addMolToDoc(d, io.smilesToMol(pick(['CCN(CC)CC', 'O=C=O', 'CC(=O)OC(C)=O'])), { center: { x: x + long / 2, y: -32 } });
    else if (rnd() < 0.8) d.addText(0, 0, pick(WORDS), { align: 'center', lineHeight: 1.32, size: 10, arrowAnchor: { id: r.id, side: 'above' } });
    if (rnd() < 0.5) d.addText(0, 0, pick(WORDS), { align: 'center', lineHeight: 1.32, size: 10, arrowAnchor: { id: r.id, side: 'below' } });
    x += long + 10 + rnd() * 25;
  }
  d.touch();
  const opts = { wrap: pick(['start', 'end', 'snake', 'keep']), align: pick(['left', 'center', 'justify']), width: pick([cm(8.47), WIDE, WIDE, cm(25)]) };
  const { source } = check(`random ${round} ${JSON.stringify(opts)}`, d, opts);
  assert.equal(source.chains.length, 1);
  assert.deepEqual(source.chains[0].filter((k) => k.node).map((k) => k.node.units.length), want, 'random ' + round);
  assert.equal(source.missing, missing);
  // and again in three other ways
  const first = meaning(d);
  for (let k = 0; k < 3; k++) { const o = pick(SETTINGS); lay(d, o); clear(d, 'random ' + round); assert.equal(meaning(d), first, `random ${round} ${JSON.stringify(opts)} then ${JSON.stringify(o)}`); }
}
console.log('Routes: rows, columns, serpentine, alignment, folded conditions, sums, branches, fans, cycles, author-broken rows, brackets, frames, notes, selections, repeated changes of mind, linked reaction SMILES and 60 random schemes passed.');
