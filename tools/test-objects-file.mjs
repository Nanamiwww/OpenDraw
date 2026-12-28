// What drawing objects, colours, lone pairs, groups, stacking order and own
// abbreviations do to a .chemdoc: the format version they need, reading them
// back, damaged files, copying a part, and the chemistry they must not touch.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc, FORMAT_VERSION } from '../frontend/dist/js/model.js';
import * as io from '../frontend/dist/js/io.js';
import { buildScene } from '../frontend/dist/js/render.js';
import { summarize } from '../frontend/dist/js/chem.js';
import { atomsBox } from '../frontend/dist/js/arrange.js';
import { cleanDocument } from '../frontend/dist/js/cleanup.js';
import { nicknameFromAtoms, groupDefinition, contractGroup, sameGroup } from '../frontend/dist/js/nicknames.js';
import { routeSource } from '../frontend/dist/js/route-source.js';

await createRuntime();
const mol = (smiles, x = 0) => { const d = new Doc(), r = io.addMolToDoc(d, io.smilesToMol(smiles), { center: { x, y: 0 } }); return { d, ids: r.atoms }; };
const save = (d) => JSON.parse(JSON.stringify(d.toJSON()));
const again = (d) => Doc.fromJSON(save(d));
const near = (d, id) => d.neighbors(id).map((n) => n.atom.id);
// the atoms of the one ring of a drawing, in order
function ringOf(d) {
  const ring = new Set(d.atoms.keys());
  for (let id; (id = [...ring].find((x) => near(d, x).filter((y) => ring.has(y)).length < 2)) != null;) ring.delete(id);
  const order = [];
  for (let at = [...ring][0]; at != null; at = near(d, at).find((id) => ring.has(id))) { order.push(at); ring.delete(at); }
  return order;
}
const formula = (d) => { const t = summarize(d).total; return Object.entries(t.counts).sort().map((x) => x.join('')).join('') + (t.charge || ''); };
const chemistry = (d) => [formula(d), io.identifiers(d).smiles, io.docToMolfile(d).molblock.split('\n').slice(3).join('\n')];

// ---- each addition alone moves a drawing to version 2, and nothing else does
assert.equal(FORMAT_VERSION, 2);
{
  const { d } = mol('OC(=O)c1ccccc1');
  d.addArrow(60, 0, 100, 0, { kind: 'equil' }); d.addText(0, 40, 'H2O'); d.touch();
  assert.equal(save(d).version, 1);
  assert(!('graphics' in save(d)));
  const extra = {
    graphic: (x) => x.addGraphic('rect', { x: 0, y: 0, w: 20, h: 10 }), atomColor: (x) => { [...x.atoms.values()][0].color = '#c62828'; },
    atomMark: (x) => { [...x.atoms.values()][0].hl = '#ffe082'; }, pair: (x) => { [...x.atoms.values()][0].lp = 2; }, group: (x) => { [...x.atoms.values()][0].grp = 1; },
    bondColor: (x) => { [...x.bonds.values()][0].color = '#1565c0'; }, textLevel: (x) => { [...x.texts.values()][0].z = 1; }, arrowLevel: (x) => { [...x.arrows.values()][0].z = -1; },
    bias: (x) => { [...x.arrows.values()][0].bias = 'forward'; }, arrow: (x) => { [...x.arrows.values()][0].kind = 'inhibit'; },
  };
  for (const [name, change] of Object.entries(extra)) {
    const x = again(d); change(x); x.touch();
    const s = save(x);
    assert.equal(s.version, 2, name);
    assert.deepEqual(save(Doc.fromJSON(s)), s, name);
  }
  // text and arrow colours were there before
  const x = again(d); [...x.texts.values()][0].color = '#c62828'; [...x.arrows.values()][0].color = '#c62828'; x.touch();
  assert.equal(save(x).version, 1);
  assert.throws(() => Doc.fromJSON({ ...save(d), version: 3 }), /版本/);
}

// ---- every kind of object survives saving, and none of it is chemistry
const objects = (d, atoms) => [
  ['rect', { x: 0, y: 0, w: 120, h: 60, r: 6, fill: '#e3f2fd', color: '#1565c0', dash: 'dash', lw: 0.8, z: -2 }], ['ellipse', { x: 10, y: 5, w: 30, h: 12, rot: 30, fill: '#fff3e0', line: false }],
  ['line', { x1: 0, y1: 0, x2: 40, y2: 10, style: 'wavy' }], ['line', { x1: 0, y1: 0, x2: 40, y2: 10, dash: 'dot' }], ['path', { pts: [0, 0, 5, 9, 12, 9, 20, 0], head: 'end' }],
  ['path', { pts: [0, 0, 5, 9, 12, 9, 20, 0, 15, -6, 5, -6, 0, 0], closed: true, fill: '#eeeeee' }],
  ...['square', 'round', 'curly'].map((style, i) => ['bracket', { x: 0, y: 0, w: 90, h: 50, style, ...(i ? { side: i === 1 ? 'left' : 'right' } : { sub: 'n', sup: '2+' }) }]),
  ...['s', 'lobe', 'p', 'hybrid', 'd', 'dz2'].map((type) => ['orbital', { x: 5, y: 5, size: 14, type, shade: 'solid', flip: true, rot: 45 }]),
  ...['circle-plus', 'circle-minus', 'lone-pair', 'electron', 'radical-cation', 'radical-anion', 'ddagger', 'dagger', 'delta-plus', 'delta-minus'].map((type) => ['symbol', { x: 5, y: 5, size: 10, type }]),
  ['ring', { atoms, fill: '#bbdefb', circle: true }], ...['hbond', 'dash', 'solid', 'arrow'].map((style) => ['link', { a: [atoms[0]], b: [atoms[3]], style, color: '#1565c0' }]),
  ['link', { a: atoms.slice(0, 2), b: atoms.slice(3, 5), style: 'solid' }],
];
{
  const { d } = mol('c1ccccc1O'), plain = chemistry(d), ring = ringOf(d);
  assert.equal(ring.length, 6);
  for (const [kind, props] of objects(d, ring)) {
    const g = d.addGraphic(kind, props);
    assert(g, kind);
    for (const [k, value] of Object.entries(props)) assert.deepEqual(g[k], value, kind + ' ' + k);
  }
  const n = d.graphics.size;
  assert.equal(plain[0], 'C6H6O1');
  assert.deepEqual(chemistry(d), plain);
  const back = again(d);
  assert.deepEqual(save(back), save(d));
  assert.equal(back.graphics.size, n);
  const scene = buildScene(back);
  assert(scene.items.length > 60 && [scene.bbox.x1, scene.bbox.y1, scene.bbox.x2, scene.bbox.y2].every(Number.isFinite));

  // a copied part takes the objects tied to its atoms, under new numbers
  const part = d.extract({ atoms: [...d.atoms.keys()], bonds: [...d.bonds.keys()], texts: [], arrows: [], graphics: [] });
  assert.deepEqual(part.graphics.map((g) => g.kind).sort(), ['link', 'link', 'link', 'link', 'link', 'ring']);
  const before = new Set(d.graphics.keys()), made = d.insertFragment(part, 200, 0);
  assert.equal(made.graphics.length, 6);
  assert(made.graphics.every((id) => !before.has(id)));
  const copied = new Set(made.atoms);
  for (const id of made.graphics) { const g = d.graphics.get(id); assert((g.atoms || [...g.a, ...g.b]).every((x) => copied.has(x))); }

  // without its atom a ring fill or a link goes, the rest stays
  const free = [...back.graphics.values()].filter((g) => g.kind !== 'ring' && g.kind !== 'link').length;
  back.removeAtom(ring[0]);
  assert.deepEqual([...back.graphics.values()].filter((g) => g.kind === 'ring' || g.kind === 'link').map((g) => [g.kind, g.a, g.b]), []);
  assert.equal(back.graphics.size, free);
}

// ---- damaged or hostile entries are left out one by one, the drawing opens
{
  const { d } = mol('c1ccccc1'), ring = ringOf(d), s = save(d);
  const bad = [null, 7, 'rect', {}, { kind: 'script' }, { kind: 'rect', x: 'a', y: 0, w: 5, h: 5 }, { kind: 'rect', x: 1e9, y: 0, w: 5, h: 5 }, { kind: 'ellipse', x: 0, y: 0, w: null, h: 5 },
    { kind: 'path', pts: [0, 0, 1] }, { kind: 'path', pts: [0, 0, 1, 1, 2, 2, NaN, 3] }, { kind: 'symbol', x: 0, y: 0, size: 9, type: 'skull' }, { kind: 'ring', atoms: ring.slice(0, 5), circle: true },
    { kind: 'ring', atoms: [...ring.slice(0, 5), 9999], circle: true }, { kind: 'ring', atoms: ring }, { kind: 'link', a: [ring[0]], b: [ring[0]] }, { kind: 'link', a: [ring[0]], b: [9999] },
    { kind: 'link', a: 'x', b: [ring[0]] }];
  const good = { kind: 'bracket', x: 0, y: 0, w: 50, h: 50, style: 'x', side: 'middle', sub: '\u0000n\n' + 'x'.repeat(99), color: 'url(#a)', fill: '#fff', lw: -4, z: 1.5, grp: -1, rot: 725, onclick: 'x' };
  s.version = 2; s.graphics = [...bad, good];
  s.atoms[0] = { ...s.atoms[0], color: 'red', hl: 'javascript:1', lp: 99, grp: 0, nick: { atoms: [['C', 0, 0, 0, 0]] } };
  const x = Doc.fromJSON(s), left = [...x.graphics.values()];
  assert.equal(left.length, 1);
  const { id, ...g } = left[0];
  assert.deepEqual(g, { kind: 'bracket', x: 0, y: 0, w: 50, h: 50, style: 'square', sub: 'n' + 'x'.repeat(39), rot: 5, lw: 0.05 });
  const a = x.atoms.get(s.atoms[0].id);
  assert.deepEqual([a.color, a.hl, a.lp, a.grp, a.nick], [undefined, undefined, 4, undefined, undefined]);
  // a drawing of an earlier version keeps no objects it could not have
  assert.equal(Doc.fromJSON({ ...s, graphics: 'x' }).graphics.size, 0);
}

// ---- an own abbreviation travels on the atom and counts with its whole group
{
  const { d } = mol('OCCOCCOc1ccccc1'), whole = chemistry(d), ring = new Set(ringOf(d));
  const chain = [...d.atoms.keys()].filter((id) => !ring.has(id)), attach = chain.find((id) => near(d, id).some((x) => ring.has(x)));
  const def = nicknameFromAtoms(d, chain, attach, near(d, attach).find((x) => ring.has(x)));
  assert.equal(def.atoms.length, 7);
  const x = again(d);
  const part = { ids: new Set(chain), attach, parent: near(d, attach).find((id) => ring.has(id)) };
  assert.equal(sameGroup(x, part, 'ODEG', def), true);
  contractGroup(x, part, 'ODEG', def);
  assert.equal(save(x).version, 2);
  const back = again(x);
  assert.deepEqual(back.atoms.get(attach).nick, def);
  assert.deepEqual([formula(back), io.identifiers(back).smiles], whole.slice(0, 2));
  // a copy carries it too, and another label drops it
  const other = new Doc(); other.insertFragment(back.extract({ atoms: [...back.atoms.keys()], bonds: [...back.bonds.keys()] }));
  assert.deepEqual([...other.atoms.values()].map((a) => a.nick).filter(Boolean), [def]);
  io.applyLabel(back, back.atoms.get(attach), 'OMe');
  assert.equal(back.atoms.get(attach).nick, undefined);
  assert.equal(save(back).version, 1);
}
// ---- a label never stands for another molecule than the group it replaces
{
  const cut = (smiles, parent, attach) => {
    const { d, ids: atoms } = mol(smiles), p = atoms[parent], a = atoms[attach], ids = new Set([a]), queue = [a];
    while (queue.length) for (const n of near(d, queue.pop())) if (n !== p && !ids.has(n)) { ids.add(n); queue.push(n); }
    return { d, group: { ids, attach: a, parent: p } };
  };
  for (const [smiles, parent, attach, text, want] of [
    ['CC(C)c1ccccc1', 3, 1, 'nPr', false], ['CC(C)c1ccccc1', 3, 1, 'iPr', true], ['CCC(C)c1ccccc1', 4, 2, 'tBu', false], ['CCc1ccccc1', 1, 2, 'Ph', true],
    ['OCC[C@H](F)Cl', 2, 3, '', true], ['OCC[C@@H](F)Cl', 2, 3, '', true], ['OCC/C=C/C', 2, 3, '', true], ['OCC/C=C\\C', 2, 3, '', true], ['OCC=CC', 1, 2, '', true],
    ['O[C@@H]1CCCC[C@H]1C', 0, 1, '', true], ['CC(C)C[C@H](N)C(=O)O', 3, 4, '', true],
  ]) {
    const one = cut(smiles, parent, attach), before = io.identifiers(one.d).smiles, def = text ? null : groupDefinition(one.d, one.group);
    assert.equal(sameGroup(one.d, one.group, text || 'Grp', def), want, smiles + ' ' + text);
    if (!want) continue;
    contractGroup(one.d, one.group, text || 'Grp', def);
    assert.equal(io.identifiers(again(one.d)).smiles, before, smiles);
  }
  // an unknown double bond stays crossed (through CDXML: test-formats-ui)
  const open = cut('OCC/C=C/C', 2, 3), dbl = [...open.d.bonds.values()].find((b) => b.order === 2);
  dbl.stereo = 'either'; open.d.touch();
  const def = groupDefinition(open.d, open.group);
  assert.deepEqual(def.bonds.map((b) => b[3]).filter(Boolean), ['either']);
  contractGroup(open.d, open.group, 'Bue', def);
  assert.equal(io.identifiers(again(open.d)).smiles, 'CC=CCCO');
  // a centre told only by the wedge to the rest keeps it in the definition
  const outer = cut('OCC[C@H](F)Cl', 2, 3), bond = outer.d.bondBetween(outer.group.attach, outer.group.parent);
  for (const b of outer.d.bonds.values()) b.stereo = '';
  if (bond.b === outer.group.attach) [bond.a, bond.b] = [bond.b, bond.a];
  bond.stereo = 'wedge'; outer.d.touch();
  const centre = io.identifiers(outer.d).smiles;
  assert.match(centre, /@/);
  const inner = groupDefinition(outer.d, outer.group);
  assert.deepEqual(inner.bonds.filter((b) => b[3]).length, 1);
  contractGroup(outer.d, outer.group, 'Chfc', inner);
  assert.equal(bond.stereo, '');
  assert.equal(io.identifiers(again(outer.d)).smiles, centre);
  // and a racemic one is refused
  const racemic = cut('OCC[C@H](F)Cl', 2, 3);
  racemic.d.atoms.get(racemic.group.attach).mdlRelative = 1; racemic.d.touch();
  assert.throws(() => groupDefinition(racemic.d, racemic.group), /混合/);
}

// ---- what is drawn on a structure follows when it is cleaned up
{
  const { d, ids } = mol('CC(=O)NCCCCCC(=O)O'), at = (id) => d.atoms.get(id), other = io.addMolToDoc(d, io.smilesToMol('CCO'), { center: { x: 200, y: 0 } }).atoms;
  for (const id of ids) { const a = at(id); [a.x, a.y] = [a.x * 1.25 + a.y * 0.35, a.y * 0.7 - a.x * 0.2]; }
  d.touch();
  const N = ids.find((id) => at(id).el === 'N'), C = near(d, N).find((id) => near(d, id).length === 3);
  const box = (list) => atomsBox(d, buildScene(d), list), frame = (g) => ({ x1: g.x - g.w / 2, y1: g.y - g.h / 2, x2: g.x + g.w / 2, y2: g.y + g.h / 2 });
  const around = (b, m) => ({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2, w: b.x2 - b.x1 + 2 * m, h: b.y2 - b.y1 + 2 * m });
  const bracket = d.addGraphic('bracket', { ...around(box(ids), 8), sub: 'n' }), repeat = ids.slice(4, 8), inner = d.addGraphic('bracket', { ...around(box(repeat), 3) });
  const open = near(d, N).reduce((s, id) => [s[0] + at(N).x - at(id).x, s[1] + at(N).y - at(id).y], [0, 0]), k = 12 / Math.hypot(...open);
  const sign = d.addGraphic('symbol', { type: 'delta-minus', x: at(N).x + open[0] * k, y: at(N).y + open[1] * k, size: 10 }), orbital = d.addGraphic('orbital', { type: 'p', x: at(C).x, y: at(C).y, size: 14 });
  const far = d.addGraphic('symbol', { type: 'delta-plus', x: at(other[0]).x - 9, y: at(other[0]).y, size: 10 }), push = d.addArrow(at(N).x, at(N).y - 3, at(C).x + 1, at(C).y + 2, { kind: 'curved', curv: 0.4 });
  const dist = (p, id) => Math.hypot(p.x - at(id).x, p.y - at(id).y), was = [dist(sign, N), dist(orbital, C), Math.hypot(push.x1 - at(N).x, push.y1 - at(N).y)], still = [far.x, far.y];
  assert.equal(cleanDocument(d, [ids]).changed, 1);
  const eq = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, `${a} ${b}`);
  [dist(sign, N), dist(orbital, C), Math.hypot(push.x1 - at(N).x, push.y1 - at(N).y)].forEach((v, i) => eq(v, was[i]));
  assert.deepEqual([far.x, far.y], still);
  for (const [g, list, m] of [[bracket, ids, 8], [inner, repeat, 3]]) { const b = frame(g), a = box(list); for (const [p, q] of [[a.x1 - b.x1, m], [b.x2 - a.x2, m], [a.y1 - b.y1, m], [b.y2 - a.y2, m]]) eq(p, q); }
  // the sign is not put on a bond
  for (const id of near(d, N)) { const a = Math.atan2(sign.y - at(N).y, sign.x - at(N).x) - Math.atan2(at(id).y - at(N).y, at(id).x - at(N).x); assert(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.6); }
  // done again, nothing moves
  const now = JSON.stringify(save(d).graphics);
  cleanDocument(d, [ids]);
  assert.equal(JSON.stringify(save(d).graphics), now);
}

// ---- the examples
const example = (name) => JSON.parse(readFileSync(new URL('../examples/' + name, import.meta.url), 'utf8'));
{
  const o = example('objects.chemdoc'), d = Doc.fromJSON(o);
  assert.equal(o.version, 2);
  assert.deepEqual([...new Set([...d.graphics.values()].map((g) => g.kind))].sort(), ['bracket', 'link', 'orbital', 'rect', 'ring']);
  assert.equal(new Set([...d.atoms.values()].map((a) => a.grp)).size, 6); // one group for each panel
  assert.deepEqual(save(d).graphics, JSON.parse(JSON.stringify(o.graphics)));
  const r = example('route.chemdoc'), route = Doc.fromJSON(r);
  // The original v1 example already contained ten linked conditions.
  // Saving them requires the new minimum reader, without moving captions.
  assert.equal(r.version, 2);
  const legacy = Doc.fromJSON({ ...r, version: 1 });
  const links = r.texts.map(t => t.arrowAnchor ?? null);
  assert.equal(links.filter(Boolean).length, 10);
  for (const model of [route, legacy]) {
    const written = save(model);
    assert.equal(written.version, 2);
    assert.deepEqual(written.texts.map(t => t.arrowAnchor ?? null), links);
    assert.equal(routeSource(model, buildScene(model)).steps, 6);
  }
  const fixed = Doc.fromJSON({ ...r, version: 1, texts: r.texts.map(({ arrowAnchor, ...text }) => text) });
  assert.equal(save(fixed).version, 1);
  assert.equal(routeSource(fixed, buildScene(fixed)).steps, 6);
}
console.log('Drawing objects: versions, all kinds, damaged entries, copies, own abbreviations and examples passed.');
