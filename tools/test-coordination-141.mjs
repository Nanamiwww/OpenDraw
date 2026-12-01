import assert from 'node:assert/strict';
import { createRuntime, permuteInput } from './naming-major-acceptance/runtime.mjs';
import { Doc, History } from '../frontend/dist/js/model.js';
import { cleanDocument } from '../frontend/dist/js/cleanup.js';
import { addMolToDoc, docToMolfile, graphSmilesFallback, identifiers, parseChemText, smilesToMol } from '../frontend/dist/js/io.js';
import { namingGroups, namingInput, namingInputGroup, namingSnapshot } from '../frontend/dist/js/namer.js';
import { makeCdxml, makeMol, makeSdf, makeSmiles } from '../frontend/dist/js/exporter.js';
import { nameSrc, nameStale, structureKey } from '../frontend/dist/js/identity.js';
import { BOND_TOOLS, Editor } from '../frontend/dist/js/editor.js';
import { buildScene } from '../frontend/dist/js/render.js';
import { PT_GEOMETRY_FIELD } from '../frontend/dist/js/pt-geometry.js';

const rt = await createRuntime();
const rows = [
  ['Cl[Ag-]Br', 'bromidochloridoargentate(I)', '溴·氯合银(I)酸根离子'],
  ['F[Cu-]I', 'fluoridoiodidocuprate(I)', '氟·碘合铜(I)酸根离子'],
  ['Cl[Zn-2](Cl)(Br)Br', 'dibromidodichloridozincate(II)', '二溴·二氯合锌(II)酸根离子'],
  ['[K+].[K+].Cl[Zn-2](Cl)(Br)Br', 'dipotassium dibromidodichloridozincate(II)', '二溴·二氯合锌(II)酸钾'],
  ['[K+].Cl[Al-](Br)(Cl)Cl', 'potassium bromidotrichloridoaluminate(III)', '溴·三氯合铝(III)酸钾'],
  ['F[Al-](Br)(F)I', 'bromidodifluoridoiodidoaluminate(III)', '溴·二氟·碘合铝(III)酸根离子'],
  ['N->[Ag+]<-N', 'diamminesilver(I)', '二氨合银(I)离子'],
  ['N->[Ag+]<-N.[Cl-]', 'diamminesilver(I) chloride', '氯化二氨合银(I)'],
  ['O->[Zn+2](<-O)(<-O)<-O', 'tetraaquazinc(II)', '四水合锌(II)离子'],
  ['N->[Zn+2](<-N)(<-N)<-N', 'tetraamminezinc(II)', '四氨合锌(II)离子'],
  ['CC#N->[Cu+](<-N#CC)(<-N#CC)<-N#CC.F[B-](F)(F)F',
    'tetrakis(acetonitrile)copper(I) tetrafluoroborate', '四氟硼酸四(乙腈)合铜(I)'],
  ['CCC#N->[Ag+]<-N#CCC', 'bis(propanenitrile)silver(I)', '二(丙腈)合银(I)离子'],
  ['[Zn+2]12(<-NCCN->1)<-NCCN->2', 'bis(ethane-1,2-diamine)zinc(II)', '二(乙二胺)合锌(II)离子'],
  ['[Zn+2]12(<-NCCCN->1)<-NCCCN->2', 'bis(propane-1,3-diamine)zinc(II)', '二(1,3-丙二胺)合锌(II)离子'],
  ['[Zn+2]12(<-NCCN->1)<-NCCN->2.[Cl-].[Cl-]',
    'bis(ethane-1,2-diamine)zinc(II) dichloride', '氯化二(乙二胺)合锌(II)'],
];

function checkInput(input, en, zh) {
  for (const graph of [input, permuteInput(input, 9512)]) {
    for (const [lang, expected] of [['en',en], ['zh',zh]]) {
      const answer = rt.nameStructure(graph, lang);
      assert.equal(answer.name, expected, answer.reason || answer.name);
    }
  }
}
function load(mol) { const doc = new Doc(); addMolToDoc(doc, mol); return doc; }
function inputOf(doc, ids = [...doc.atoms.keys()]) {
  const [group] = namingGroups(doc, ids);
  const snapshot = namingSnapshot(doc, group);
  return snapshot.reason ? snapshot : namingInputGroup(Doc.fromJSON(snapshot.snapshot), snapshot.group);
}

for (const [s, en, zh] of rows) {
  const doc = load(smilesToMol(s));
  checkInput(inputOf(doc).input, en, zh);
  checkInput(inputOf(Doc.fromJSON(JSON.parse(JSON.stringify(doc.toJSON())))).input, en, zh);
  const coordinate = [...doc.bonds.values()].some(b => b.order === 9);
  const file = makeMol(doc, null);
  if (coordinate) {
    assert.match(file, /V3000/);
    assert.throws(() => makeMol(doc, null, {version:'V2000'}), /V3000/);
    assert.match(makeCdxml(doc, null), /Order="dative"/);
    assert.equal(graphSmilesFallback(identifiers(doc, null, {lite:true}).graph), null);
  }
  assert.equal(makeSmiles(doc, null).split('.').sort().join('.'), rt.canonical(s).split('.').sort().join('.'));
  for (const output of [file, makeSdf(doc, null)]) {
    const reopened = load(parseChemText(output).mols[0]);
    checkInput(inputOf(reopened).input, en, zh);
    assert.equal(structureKey(reopened, [...reopened.atoms.keys()]), structureKey(doc, [...doc.atoms.keys()]));
  }
}

// The drawing tool and its arrow direction change the chemistry, survive
// native serialization, and the donor keeps its three hydrogens.
const drawn = new Doc();
const ag = drawn.addAtom(0, 0, {el:'Ag', charge:1}), n1 = drawn.addAtom(-25, 0, {el:'N'}), n2 = drawn.addAtom(25, 0, {el:'N'});
const neighbor = drawn.addBond(n1.id, ag.id, BOND_TOOLS.dative);
drawn.addBond(n2.id, ag.id, BOND_TOOLS.dative);
checkInput(inputOf(drawn).input, rows[6][1], rows[6][2]);
const arrow = buildScene(drawn).bondGeom.get(neighbor.id);
assert.equal(arrow.items.length, 3);
assert.ok(arrow.items.every(i => i.x2 === arrow.main.q.x && i.y2 === arrow.main.q.y));
const donorKey = structureKey(drawn, [...drawn.atoms.keys()]);
Object.assign(neighbor, Editor.prototype.bondAfterTool.call({tool:{variant:'dative'}, doc:drawn}, neighbor, n1));
drawn.touch();
assert.notEqual(structureKey(drawn, [...drawn.atoms.keys()]), donorKey);
const flipped = inputOf(drawn);
assert.ok(flipped.reason || !rt.nameStructure(flipped.input, 'en').ok);

const platinum = halide => `N->[Pt+2](<-N)(<-[${halide}-])<-[${halide}-]`;
const [first, second] = ['cis','trans'].map(geometry => {
  const molecule = smilesToMol(platinum('Cl'));
  molecule.props = [[PT_GEOMETRY_FIELD, geometry]];
  return load(molecule);
});
assert.notEqual(structureKey(first, [...first.atoms.keys()]), structureKey(second, [...second.atoms.keys()]));
for (const [el, enHal, zhHal] of [['Cl','chlorido','氯'], ['Br','bromido','溴'], ['I','iodido','碘'], ['F','fluorido','氟']]) {
  assert.equal(rt.name(platinum(el), 'en').ok, false);
  for (const [geometry, zhGeo] of [['cis','顺'], ['trans','反']]) {
    const molecule = smilesToMol(platinum(el)); molecule.props = [[PT_GEOMETRY_FIELD, geometry]];
    const doc = load(molecule), ids = [...doc.atoms.keys()];
    const en = geometry + '-diamminedi' + enHal + 'platinum(II)', zh = zhGeo + '-二' + zhHal + '·二氨合铂(II)';
    for (const atom of doc.atoms.values()) atom.x = -atom.x;
    doc.touch();
    checkInput(inputOf(doc).input, en, zh);
    assert.ok(buildScene(doc).items.some(item => item.s === geometry + '-'));
    checkInput(inputOf(Doc.fromJSON(JSON.parse(JSON.stringify(doc.toJSON())))).input, en, zh);
    checkInput(inputOf(load(parseChemText(makeSdf(doc,null)).mols[0])).input, en, zh);
    assert.throws(() => makeSdf(doc, {atoms:new Set(ids.slice(1))}), /完整记录/);
    for (const writer of [makeMol, makeSmiles, makeCdxml]) assert.throws(() => writer(doc,null), /顺反构型/);
    assert.equal(identifiers(doc,ids).smiles, null);
    const src = nameSrc(doc, ids), text = {id:499, text:en, gen:{lang:'en',atoms:ids,src,ver:16}};
    doc.records.values().next().value.props[0][1] = geometry === 'cis' ? 'trans' : 'cis';
    doc.touch();
    assert.equal(nameStale(doc,text), 'changed');
  }
}
const both = smilesToMol(platinum('Cl') + '.O');
both.props = [[PT_GEOMETRY_FIELD, 'cis'], ['OPENDRAW_SOLVATE','water 1']];
const mixed = load(both);
checkInput(inputOf(mixed).input,'cis-diamminedichloridoplatinum(II) monohydrate','顺-二氯·二氨合铂(II)一水合物');
assert.deepEqual(parseChemText(makeSdf(mixed,null)).mols[0].props, both.props);
assert.throws(() => makeSdf(mixed,null,{by:'fragment'}), /完整记录/);
const ptIds = mixed.fragmentOf([...mixed.atoms.values()].find(a => a.el === 'Pt').id);
const water = [...mixed.atoms.values()].find(a => a.el === 'O').id;
const copy = mixed.extract({atoms:ptIds}), pasted = new Doc();
assert.deepEqual(copy.records[0].props, [[PT_GEOMETRY_FIELD,'cis']]);
pasted.insertFragment(copy, 50, 80);
checkInput(inputOf(pasted).input, 'cis-diamminedichloridoplatinum(II)', '顺-二氯·二氨合铂(II)');
assert.deepEqual(mixed.extract({atoms:[water]}).records[0].props, []);
assert.throws(() => mixed.extract({atoms:ptIds.slice(1)}), /完整铂配合物/);

const fields = value => value ? [[PT_GEOMETRY_FIELD,value]] : [];
const ptOf = doc => [...doc.atoms.values()].find(a => a.el === 'Pt');
const marks = doc => buildScene(doc).items.map(it => it.s).filter(s => /^(cis|trans)-$/.test(s));
function checkConflict(doc) {
  const ids = doc.fragmentOf(ptOf(doc).id);
  assert.deepEqual(marks(doc), []);
  assert.match(inputOf(doc, ids).reason, /不同记录/);
  assert.match(namingInput(doc, ids).reason, /不同记录/);
  for (const scope of [null, {atoms:new Set(ids)}, {atoms:new Set([ids[0]])}])
    assert.throws(() => makeSdf(doc, scope), /不同记录/);
}
for (const [ligands, centre] of [['cis','trans'], ['trans','cis'], ['cis','cis'], ['cis',null], [null,'trans']]) {
  const doc = first.clone(), ids = [...doc.atoms.keys()];
  doc.records.get(doc.atoms.get(ids[0]).rec).props = fields(ligands);
  ptOf(doc).rec = doc.addRecord('Pt', fields(centre)).id;
  doc.addAtom(900, 0, {el:'C'}); // copy only the complex from a larger document
  doc.touch();
  checkConflict(doc);
  const raw = doc.extract({atoms:ids});
  assert.deepEqual(raw.records.map(r => r.props), [fields(ligands), fields(centre)]);
  const pasted = new Doc();
  pasted.insertFragment(raw);
  checkConflict(Doc.fromJSON(pasted.toJSON()));
}
{
  const doc = mixed.clone(), ids = doc.fragmentOf(ptOf(doc).id);
  const majority = doc.addRecord('other', []);
  for (const id of ids.slice(1)) doc.atoms.get(id).rec = majority.id;
  doc.touch();
  // Majority grouping puts only water in its record. That does not give
  // the water a right to the Pt declaration on a minority atom elsewhere.
  assert.throws(() => doc.extract({atoms:[water]}), /结晶溶剂声明的归属/);
  const waterRecord = doc.records.get(doc.atoms.get(water).rec);
  waterRecord.props = waterRecord.props.filter(([key]) => key !== 'OPENDRAW_SOLVATE');
  doc.touch();
  assert.deepEqual(doc.extract({atoms:[water]}).records[0].props.filter(([key]) => key === PT_GEOMETRY_FIELD), []);
}
{
  const doc = first.clone(), pt = ptOf(doc), ids = [...doc.atoms.keys()];
  delete doc.atoms.get(ids.find(id => id !== pt.id)).rec;
  doc.touch();
  checkConflict(doc);
  const app = {doc, replaceDoc(value) { this.doc = value; }};
  const history = new History(app);
  history.run(() => { for (const a of app.doc.atoms.values()) a.rec = pt.rec; app.doc.touch(); });
  assert.deepEqual(marks(app.doc), ['cis-']);
  checkInput(inputOf(app.doc).input, 'cis-diamminedichloridoplatinum(II)', '顺-二氯·二氨合铂(II)');
  history.undo(); checkConflict(app.doc);
  history.redo(); assert.deepEqual(marks(app.doc), ['cis-']);
}
{
  const doc = first.clone();
  const trans = doc.insertFragment(second.extract({atoms:[...second.atoms.keys()]}), 200, 0);
  assert.deepEqual(marks(doc).sort(), ['cis-','trans-']);
  assert.deepEqual(parseChemText(makeSdf(doc,null)).mols.map(m => m.props), [fields('cis'), fields('trans')]);
  checkInput(inputOf(doc, trans.atoms).input, 'trans-diamminedichloridoplatinum(II)', '反-二氯·二氨合铂(II)');
  // One field for two Pt centres cannot be assigned to either individual fragment.
  const single = ptOf(doc).rec;
  for (const a of doc.atoms.values()) a.rec = single;
  doc.touch();
  checkConflict(doc);
  assert.throws(() => doc.extract({atoms:trans.atoms}), /完整铂配合物/);
}
for (const value of [null, 'cis', 'trans']) {
  const doc = first.clone(), rec = doc.records.get(ptOf(doc).rec), ids = [...doc.atoms.keys()];
  rec.props = fields(value);
  const origin = [...doc.atoms.values()].map(a => [a.id, a.rec]);
  const arrows = [...doc.bonds.values()].map(b => [b.a,b.b,b.order]);
  for (const [i,a] of [...doc.atoms.values()].entries()) { a.x = i; a.y = 0; }
  doc.touch();
  const clean = cleanDocument(doc, doc.fragments());
  assert.deepEqual(clean.failed, []);
  assert.equal(clean.changed, 1);
  assert.deepEqual([...doc.atoms.values()].map(a => [a.id, a.rec]), origin);
  assert.deepEqual([...doc.bonds.values()].map(b => [b.a,b.b,b.order]), arrows);
  assert.deepEqual(rec.props, fields(value));
  assert.deepEqual(marks(doc), value ? [value + '-'] : []);
  if (value) assert.match(rt.nameStructure(inputOf(doc, ids).input, 'en').name, new RegExp('^' + value + '-'));
  else assert.equal(rt.nameStructure(inputOf(doc, ids).input, 'en').ok, false);
}
assert.deepEqual(['en','zh'].map(l=>rt.name('N->[Ag+]<-O',l).name),['ammineaquasilver(I)','氨·水合银(I)离子']);
for (const s of ['[Ag+].N.N','N->[Ag+](<-O)<-N','N->[Ag+]<-CN','[15NH3]->[Ag+]<-N',
  'Cl[Zn-2](F)(Br)I','[13CH3]C#N->[Ag+]<-N#CC']) {
  for (const lang of ['en','zh']) assert.equal(rt.name(s, lang).ok, false, s);
}
assert.throws(() => rt.input('N->[Pt@SP1+2](<-N)(<-[Cl-])<-[Cl-]'), /完整保留/);
const malformed = smilesToMol(platinum('Cl')); malformed.props = [[PT_GEOMETRY_FIELD,'cis'],[PT_GEOMETRY_FIELD,'trans']];
assert.match(inputOf(load(malformed)).reason, /唯一/);
assert.equal(rt.nameStructure({...rt.input('CO').input,squarePlanar:'cis'},'en').ok,false);
console.log(`Coordination: ${rows.length} constitutional ions or salts; 8 expressly declared Pt(II) isomers; editor, mirror, worker, native/MOL/SDF and loss guards passed`);
