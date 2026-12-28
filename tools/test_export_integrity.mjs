// Run with node --test tools/test_export_integrity.mjs from the repository root.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, identifiers, parseChemText, smilesToMol } from '../frontend/dist/js/io.js';
import { exportScope, makeCdxml, makeMol, makeSdf, makeSmiles, makeSmilesFile, makeSvg, sceneFor } from '../frontend/dist/js/exporter.js';
import { nameSrc, nameStale } from '../frontend/dist/js/identity.js';
import { sdfMeta, parseMolfile } from '../frontend/dist/js/molfile.js';
import * as RDK from '../frontend/dist/js/rdkit.js';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { findFreeSpot } from '../frontend/dist/js/arrange.js';
import { chainCount } from '../frontend/dist/js/layout.js';

const runtime = await createRuntime();
const rdkit = RDK.rdkit();
const scope = (atoms = [], arrows = []) => ({
  atoms: new Set(atoms), arrows: new Set(arrows), texts: new Set(), bonds: new Set(),
});
const add = (doc, smiles, name = '', props = []) => {
  const mol = smilesToMol(smiles);
  mol.name = name;
  mol.props = props;
  return addMolToDoc(doc, mol);
};

test('CDXML mixes CJK and Latin fonts within editable atom labels', () => {
  const doc = new Doc();
  doc.addAtom(0, 0, {label:'A苯基2'});
  const xml = makeCdxml(doc);
  assert.match(xml, /<font id="4" charset="gb2312" name="Microsoft YaHei"/);
  assert.match(xml, /<s font="3"[^>]*>A<\/s><s font="4"[^>]*>苯基<\/s><s font="3"[^>]*>2<\/s>/);
});

test('pasted blocks avoid a spanning obstacle and chain drags retain their ordinary length', () => {
  const block = {x1:-4, y1:-4, x2:4, y2:4};
  const obstacle = {x1:-50, y1:-50, x2:50, y2:50};
  const view = {x1:-100, y1:-100, x2:100, y2:100};
  const placement = findFreeSpot(block, [obstacle], {x:0,y:0}, view, 2);
  assert.ok(Math.abs(placement.x) >= 56 || Math.abs(placement.y) >= 56);
  assert.equal(chainCount(50, 14.4), 4);
});

test('MOL titles and SDF field values survive exact record framing in desktop and MCP', async () => {
  const { callTool } = await import('../mcp/chemistry.mjs');
  const props = [['Batch', '$$$$ sample\n$$$$-2']];
  for (const name of ['123  0  0  0  0  0            999 V3000', 'M  END', '$$$$ compound',
     '{rac-(1R)-cis-2-methylcyclohexyl (S)-2-hydroxypropanoate}', 'OpenDraw Query', '<CDXML>', '$RXN']) {
    const doc = new Doc();
    add(doc, 'CO', name, props);
    const mol = makeMol(doc), sdf = makeSdf(doc);
    assert.equal(parseMolfile(mol).name, name);
    assert.deepEqual(sdfMeta(sdf), {name, props});
    const records = parseChemText(sdf + sdf);
    assert.equal(records.mols.length, 2);
    assert.ok(records.mols.every(record => record.name === name && record.atoms.length === 2));
    for (const [format, structure] of [['mol', mol], ['sdf', sdf]]) {
      const result = await callTool('opendraw_create_document', {format, structure});
      assert.ok(!result.isError, JSON.stringify(result.structuredContent));
      const record = result.structuredContent.document.records[0];
      assert.equal(record.name, name);
      if (format === 'sdf') assert.deepEqual(record.props, props);
    }
  }
});

test('chemical exports and native clipboard retain identity only for a complete record', () => {
  const doc = new Doc();
  const props = [['PUBCHEM_COMPOUND_CID', '702'], ['SMILES', 'CCO'], ['Lab note', 'sample 7']];
  const ethanol = add(doc, 'CCO', 'ethanol', props);
  add(doc, 'F');
  const ethyl = ethanol.atoms.filter((id) => doc.atoms.get(id).el === 'C');
  const part = scope(ethyl), full = scope(ethanol.atoms);

  assert.deepEqual(sdfMeta(makeSdf(doc, part)), { name: '', props: [props[2]] });
  assert.deepEqual(sdfMeta(makeSdf(doc, full)), { name: 'ethanol', props });
  assert.equal(parseMolfile(makeMol(doc, part)).name, '');
  assert.equal(parseMolfile(makeMol(doc, full)).name, 'ethanol');
  assert.equal(makeSmilesFile(doc, part), 'CC');
  assert.equal(makeSmilesFile(doc, full), 'CCO ethanol');

  const frag = doc.extract({ atoms: ethyl });
  assert.deepEqual(frag.records[0], { id: ethanol.record, name: '', props: [props[2]] });
  const paste = new Doc();
  paste.insertFragment(frag);
  assert.deepEqual(sdfMeta(makeSdf(paste)), { name: '', props: [props[2]] });
  assert.equal(doc.extract({ atoms: ethanol.atoms }).records[0].name, 'ethanol');
  assert.deepEqual(doc.records.get(ethanol.record).props, props);

  // Cutting a mixed connected graph can change which record owns it.
  const mixed = new Doc();
  const recA = mixed.addRecord('parent A', [['CID', '1']]), recB = mixed.addRecord('parent B');
  const isolated = mixed.addAtom(-10, 0, { rec: recA.id });
  const minor = mixed.addAtom(10, 0, { rec: recA.id });
  const major1 = mixed.addAtom(20, 0, { rec: recB.id });
  const major2 = mixed.addAtom(30, 0, { rec: recB.id });
  mixed.addBond(minor.id, major1.id); mixed.addBond(major1.id, major2.id);
  const changed = [isolated.id, minor.id];
  assert.equal(mixed.extract({ atoms: changed }).records[0].name, '');
  assert.equal(sdfMeta(makeSdf(mixed, scope(changed))).name, '');

  const salt = new Doc();
  add(salt, '[Na+].[Cl-]', 'sodium chloride', [['CAS', '7647-14-5'], ['Batch', '1']]);
  const pieces = makeSdf(salt, null, { by: 'fragment' }).split('$$$$\n').filter(Boolean);
  assert.equal(pieces.length, 2);
  for (const piece of pieces) assert.deepEqual(sdfMeta(piece), { name: '', props: [['Batch', '1']] });
  assert.equal(sdfMeta(makeSdf(salt)).name, 'sodium chloride');
});

test('free-form English and Chinese identity tags stay with the complete parent compound', () => {
  const doc = new Doc();
  const identity = [
    ['NAME', 'ethanol'], ['COMMON_NAME', 'ethyl alcohol'], ['COMPOUND_NAME', 'ethanol'],
    ['compoundName', 'ethanol'], ['Name (English)', 'ethanol'], ['SYNONYMS', 'EtOH'],
    ['chemical aliases', 'ethyl alcohol'], ['IUPAC Name', 'ethanol'], ['ChEBI ID', '16236'],
    ['PubChemCID', '702'], ['CAS Registry No.', '64-17-5'], ['Compound_ID', 'ETH'],
    ['SMILES_CANONICAL', 'CCO'], ['SMILES_ISOMERIC', 'CCO'], ['Structure ID', 'ETH-01'],
    ['Chemical Name 1', 'ethanol'], ['Alias_02', 'EtOH'], ['化合物名称２', '乙醇'],
    ['名称', '乙醇'], ['化合物中文名称', '乙醇'], ['英文别名', 'EtOH'], ['中文通用名', '酒精'],
    ['同义词', '酒精'], ['CAS登记号', '64-17-5'], ['化合物编号', 'ETH'], ['分子式', 'C2H6O'],
  ];
  const notes = [
    ['Project Name', 'Alcohols'], ['Sample ID', 'sample 7'], ['Batch', 'B-01'],
    ['Project Name 1', 'study 1'], ['Sample ID 2', 'sample 8'], ['ID50', '7'],
    ['实验名称', '密度测定'], ['批次编号', 'B-01'], ['实验备注', '无色液体'],
  ];
  const props = [...identity, ...notes];
  const rec = add(doc, 'CCO', 'ethanol', props);
  add(doc, 'N');
  const carbons = rec.atoms.filter((id) => doc.atoms.get(id).el === 'C');
  assert.deepEqual(sdfMeta(makeSdf(doc, scope(carbons))), { name: '', props: notes });
  const fragment = doc.extract({ atoms: carbons });
  assert.deepEqual(fragment.records[0].props, notes);
  const pasted = new Doc();
  pasted.insertFragment(fragment);
  assert.deepEqual(sdfMeta(makeSdf(pasted)), { name: '', props: notes });
  assert.deepEqual(sdfMeta(makeSdf(doc, scope(rec.atoms))), { name: 'ethanol', props });
  assert.deepEqual(doc.extract({ atoms: rec.atoms }).records[0], { id: rec.record, name: 'ethanol', props });
});

test('generated captions travel only with their whole structure and user text remains independent', () => {
  const doc = new Doc();
  const { atoms } = add(doc, 'CCO');
  const salt = add(doc, '[Na+].[Cl-]');
  const caption = (ids, text) => doc.addText(0, 20, text, {
    gen: { lang: 'en', ver: 6, atoms: ids, src: nameSrc(doc, ids) },
  });
  const ethanol = caption(atoms, 'ethanol');
  const saltName = caption(salt.atoms, 'sodium chloride');
  const note = doc.addText(0, 40, 'sample seven');
  assert.equal(nameStale(doc, ethanol), null);
  const carbons = atoms.filter((id) => doc.atoms.get(id).el === 'C');
  const texts = new Set([ethanol.id, saltName.id, note.id]);
  const partial = { ...scope([...carbons, salt.atoms[0]]), texts };
  partial.bonds = new Set(doc.bondsWithin(partial.atoms).map((b) => b.id));
  const editor = { hasSelection: () => true, selectedAtomIds: () => partial.atoms, sel: { texts, arrows: new Set() } };
  assert.deepEqual([...exportScope({ doc, editor }).texts], [note.id]);
  assert.deepEqual(exportScope({ doc, editor }).omitted, [ethanol.id, saltName.id]);
  assert.deepEqual([...sceneFor(doc, partial).textGeom.keys()], [note.id]);
  for (const output of [makeCdxml(doc, partial), makeSvg(doc, partial)]) {
    assert.doesNotMatch(output, /ethanol|sodium chloride/);
    assert.match(output, /sample seven/);
  }
  const fragment = doc.extract({ atoms: partial.atoms, texts: [...texts] });
  assert.deepEqual(fragment.texts.map((t) => t.text), ['sample seven']);
  assert.deepEqual(doc.extract({ texts: [ethanol.id] }).texts, []);
  const full = { ...scope(atoms), texts };
  assert.match(makeCdxml(doc, full), /ethanol/);
  assert.doesNotMatch(makeCdxml(doc, full), /sodium chloride/);
  const complete = doc.extract({ atoms, texts: [...texts] });
  const label = complete.texts.find((t) => t.id === ethanol.id);
  assert.deepEqual(label.gen, ethanol.gen);
  const pasted = new Doc();
  pasted.addAtom(-40, -40);
  const copy = pasted.insertFragment(complete);
  assert.deepEqual(pasted.texts.get(copy.texts[0]).gen.atoms, copy.atoms);
  const broken = structuredClone(complete);
  broken.atoms = broken.atoms.filter((a) => a.el === 'C');
  const legacy = new Doc();
  legacy.insertFragment(broken);
  assert.deepEqual([...legacy.texts.values()].map((t) => t.text), ['sample seven']);
  // A legacy name with only a seed atom still refers to its entire component.
  ethanol.gen.atoms = [carbons[0]];
  assert.doesNotMatch(makeCdxml(doc, partial), /ethanol/);
});

test('SMILES preserves stereoisomers or refuses the whole selection when RDKit cannot encode it', () => {
  const samples = ['N[C@H](C)C(=O)O', 'N[C@@H](C)C(=O)O', 'F/C=C/F', 'F/C=C\\F'];
  const docs = samples.map((s) => { const d = new Doc(); add(d, s); return d; });
  const mixture = new Doc();
  const simple = add(mixture, 'CCO', 'ethanol');
  add(mixture, samples[0], 'alanine');
  const benzene = new Doc();
  add(benzene, 'c1ccccc1');
  for (const [i, d] of docs.entries()) {
    assert.equal(makeSmiles(d), runtime.canonical(samples[i]));
    assert.equal(makeSmilesFile(d), runtime.canonical(samples[i]));
  }

  try {
    RDK.setRDKit(null);
    for (const d of [...docs, mixture]) {
      assert.throws(() => makeSmiles(d), /立体信息/);
      assert.throws(() => makeSmilesFile(d), /立体信息/);
    }
    assert.equal(identifiers(docs[0]).smiles, null);
    assert.equal(makeSmilesFile(mixture, scope(simple.atoms)), 'CCO ethanol');
    assert.equal(makeSmiles(mixture, scope(simple.atoms.slice(0, 2))), 'CC');
    assert.match(makeSmiles(benzene), /1/);
    // A ready engine can also reject a particular molecule.
    RDK.setRDKit({ get_mol: () => null });
    assert.throws(() => makeSmilesFile(mixture), /立体信息/);
    assert.throws(() => makeSmiles(mixture), /立体信息/);
    assert.equal(makeSmilesFile(mixture, scope(simple.atoms)), 'CCO ethanol');
  } finally { RDK.setRDKit(rdkit); }
});

test('a cut radical retains its unpaired electrons when exporting SMILES without RDKit', () => {
  for (const [source, product] of [['C[CH]C', 'C[CH2]'], ['C[C]C', 'C[CH]']]) {
    const doc = new Doc();
    add(doc, source);
    const center = [...doc.atoms.values()].find((a) => a.rad);
    const selected = scope([center.id, doc.neighbors(center.id)[0].atom.id]);
    const expected = runtime.canonical(product);
    assert.equal(makeSmiles(doc, selected), expected);
    let fallback;
    try {
      RDK.setRDKit(null);
      fallback = makeSmiles(doc, selected);
    } finally { RDK.setRDKit(rdkit); }
    assert.equal(runtime.canonical(fallback), expected);
  }
});

test('a relative record cannot become absolute in ordinary SMILES or disappear from a mixture', () => {
  const doc = new Doc();
  const plain = add(doc, 'CCO', 'ethanol');
  const relative = add(doc, 'N[C@H](C)C(=O)O', 'relative alanine');
  const wedge = [...doc.bonds.values()].find((b) => ['wedge', 'hashw'].includes(b.stereo));
  doc.atoms.get(wedge.a).mdlRelative = wedge.a;
  doc.touch();
  assert.equal(identifiers(doc, relative.atoms).relativeStereo, true);
  assert.throws(() => makeSmiles(doc), /立体信息/);
  assert.throws(() => makeSmilesFile(doc), /立体信息/);
  assert.throws(() => makeSmiles(doc, scope(relative.atoms)), /立体信息/);
  assert.equal(makeSmilesFile(doc, scope(plain.atoms)), 'CCO ethanol');
});

test('CDXML preserves the chemical arrow types and signed Bézier geometry', () => {
  const doc = new Doc();
  for (const kind of ['arrow', 'dashed', 'equil', 'resonance', 'retro']) {
    const arrow = doc.addArrow(-20, 30, 100, 30, { kind });
    const xml = makeCdxml(doc, scope([], [arrow.id]));
    const expected = { equil: 'Equilibrium', resonance: 'Resonance', retro: 'RetroSynthetic' };
    assert.match(xml, new RegExp('ArrowType="' + (expected[kind] || 'FullHead') + '"'));
    assert.equal(xml.includes('LineType="Dashed"'), kind === 'dashed');
  }
  const noreact = doc.addArrow(100, 30, -20, 30, { kind: 'noreact' });
  const noGoXml = makeCdxml(doc, scope([], [noreact.id]));
  assert.match(noGoXml, /<arrow [^>]*NoGo="Cross"/);
  assert.match(noGoXml, /Head3D="60.00 60.00 0" Tail3D="180.00 60.00 0"/);
  assert.doesNotMatch(noGoXml, /<graphic|<curve/);
  for (const curv of [-1.5, 0, 0.7]) for (const kind of ['curved', 'fishhook']) {
    const arrow = doc.addArrow(-20, 30, 100, 30, { kind, curv });
    const xml = makeCdxml(doc, scope([], [arrow.id]));
    const values = xml.match(/CurvePoints="([^"]+)"/)[1].split(' ').map(Number);
    assert.equal(values.length, 12);
    const [sx, sy, ax, ay, hx, hy, jx, jy, bx, by, ex, ey] = values;
    assert.deepEqual([sx, sy, ex, ey], [ax, ay, bx, by]);
    assert.equal(bx - ax, 120);
    assert.equal(by, ay);
    assert.equal(hx - ax, 40);
    assert.equal(jx - ax, 80);
    assert.equal(hy, jy);
    assert.ok(Math.abs(.75 * (hy - ay) - 60 * curv) < .01);
    const head = kind === 'curved' ? 'Full' : curv >= 0 ? 'HalfLeft' : 'HalfRight';
    assert.ok(xml.includes('ArrowheadHead="' + head + '"'));
    assert.ok(Math.min(...values) >= 0);
  }
});

test('native CDXML arrow fallback follows the exact curve across orientations and bends', () => {
  const doc = new Doc();
  const readAttrs = (tag) => Object.fromEntries([...tag.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const point = (value) => value.split(' ').map(Number);
  for (const [dx, dy] of [[120, 0], [-120, 0], [0, -120], [72, 96]]) {
    const length = Math.hypot(dx, dy);
    for (const curv of [-1.5, -0.35, 0, 0.00001, 0.35, 1.5]) {
      const r = doc.addArrow(-25, 17, -25 + dx, 17 + dy, { kind: 'fishhook', curv });
      const xml = makeCdxml(doc, scope([], [r.id]));
      const [nativeTag] = xml.match(/<arrow [^>]+/g);
      const arc = readAttrs(nativeTag);
      const curve = readAttrs(xml.match(/<curve [^>]+/)[0]);
      assert.equal(arc.SupersededBy, curve.id);
      assert.equal(arc.ArrowheadHead, curv >= 0 ? 'HalfLeft' : 'HalfRight');
      assert.equal(arc.ArrowheadTail, 'None');
      const [tx, ty] = point(arc.Tail3D), [hx, hy] = point(arc.Head3D);
      assert.ok(Math.abs(hx - tx - dx) < 0.01 && Math.abs(hy - ty - dy) < 0.01);
      const sag = curv * length / 2;
      if (Math.abs(sag) < 0.01) {
        assert.equal(arc.AngularSize, undefined);
        continue;
      }
      assert.equal(Number(arc.AngularSize), -Math.sign(curv) * 60);
      const [cx, cy] = point(arc.Center3D);
      const [ax, ay] = point(arc.MajorAxisEnd3D);
      const [bx, by] = point(arc.MinorAxisEnd3D);
      // Reconstruct the serialized ellipse in chord coordinates. Its maximum
      // normal deviation from the parabola is less than 1.8% of the sagitta.
      for (let k = 0; k <= 40; k++) {
        const u = k / 20 - 1;
        const sin = u / 2, cos = -Math.sign(curv) * Math.sqrt(1 - sin * sin);
        const x = cx + (ax - cx) * sin + (bx - cx) * cos;
        const y = cy + (ay - cy) * sin + (by - cy) * cos;
        const along = ((x - tx) * dx + (y - ty) * dy) / length;
        const normal = (-(x - tx) * dy + (y - ty) * dx) / length;
        assert.ok(Math.abs(along - length * (u + 1) / 2) < 0.03);
        const tolerance = k % 20 === 0 ? 0.03 : 0.03 + Math.abs(sag) * 0.018;
        assert.ok(Math.abs(normal - sag * (1 - u * u)) < tolerance);
      }
    }
  }
});
