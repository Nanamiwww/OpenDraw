import assert from 'node:assert/strict';
import { createRuntime, permuteInput } from './runtime.mjs';
import { Doc } from '../../frontend/dist/js/model.js';
import { smilesToMol, addMolToDoc, docToMolfile, parseChemText, identifiers } from '../../frontend/dist/js/io.js';
import { namingGroups, namingInputGroup, namingSnapshot } from '../../frontend/dist/js/namer.js';
import { structureKey } from '../../frontend/dist/js/identity.js';

const rt = await createRuntime();
const metals = [
  ['[Cu-]', 2, 'cuprate(I)', '铜(I)'],
  ['[Ag-]', 2, 'argentate(I)', '银(I)'],
  ['[Zn-2]', 4, 'zincate(II)', '锌(II)'],
  ['[Al-]', 4, 'aluminate(III)', '铝(III)'],
];
const ligands = [['Cl', 'chlorido', '氯'], ['Br', 'bromido', '溴'], ['F', 'fluorido', '氟'], ['I', 'iodido', '碘']];
let named = 0;
for (const [metal, n, enMetal, zhMetal] of metals) {
  for (const [symbol, enLigand, zhLigand] of ligands) {
    const smiles = symbol + metal + ('(' + symbol + ')').repeat(n - 2) + symbol;
    const en = (n === 2 ? 'di' : 'tetra') + enLigand + enMetal;
    const zh = (n === 2 ? '二' : '四') + zhLigand + '合' + zhMetal + '酸';
    const zinc = metal === '[Zn-2]';
    for (const [s, enName, zhName] of [
      [smiles, en, zh + '根离子'],
      [(zinc ? '[K+].[K+].' : '[K+].') + smiles, (zinc ? 'dipotassium ' : 'potassium ') + en, zh + '钾'],
    ]) {
      const input = rt.input(s).input;
      for (const g of [input, permuteInput(input, 58125)]) {
        assert.equal(rt.nameStructure(g, 'en').name, enName, s);
        assert.equal(rt.nameStructure(g, 'zh').name, zhName, s);
      }
      named++;
    }
  }
}

const salt = '[K+].[K+].Cl[Zn-2](Cl)(Cl)Cl', canonical = rt.canonical(salt);
const fromMol = mol => { const doc = new Doc(); addMolToDoc(doc, mol); return doc; };
const original = fromMol(smilesToMol(salt));
function checkDoc(doc) {
  const ids = [...doc.atoms.keys()], [group] = namingGroups(doc, ids);
  const prepared = namingSnapshot(doc, group);
  const fromWorker = namingInputGroup(Doc.fromJSON(prepared.snapshot), prepared.group);
  assert.equal(rt.nameStructure(fromWorker.input, 'zh').name, '四氯合锌(II)酸钾');
  assert.equal(identifiers(doc, ids, { lite: true }).smiles, canonical);
  assert.equal(structureKey(doc, ids), structureKey(original, [...original.atoms.keys()]));
}
checkDoc(Doc.fromJSON(JSON.parse(JSON.stringify(original.toJSON()))));
for (const version of ['V2000', 'V3000']) {
  const { molblock } = docToMolfile(original, null, { version });
  const marked = molblock.split('\n').map(line => {
    if (version === 'V3000' && /^M  V30 \d+ Zn /.test(line)) return line + ' CFG=1';
    if (version === 'V2000' && line.slice(31, 34).trim() === 'Zn') return line.slice(0, 39) + '  1' + line.slice(42);
    return line;
  }).join('\n');
  assert.notEqual(marked, molblock);
  assert.throws(() => parseChemText(marked), /立体标注/);
  for (const fileText of [molblock, molblock + '\n$$$$\n']) {
    const result = parseChemText(fileText);
    assert.equal(result.mols.length, 1);
    checkDoc(fromMol(result.mols[0]));
  }
}

const gallium='[K+].Cl[Ga-](Cl)(Cl)Cl';
assert.equal(rt.name(gallium,'zh').name,'四氯合镓(III)酸钾');
assert.equal(rt.name(gallium,'en').name,'potassium tetrachloridogallate(III)');
for (const s of ['[K+].Cl[Zn-2](Cl)(Cl)Cl', '[K+].[35Cl][Al-](Cl)(Cl)Cl',
  '[K+].[K+].Cl[Ga-](Cl)(Cl)Cl', '[Cu+].[Cl-].[Cl-]', '[Ag+].[Cl-].[Cl-]']) {
  for (const lang of ['en','zh']) assert.equal(rt.name(s, lang).ok, false, s);
}
const atom = rt.input('Cl[Ag-]Cl').input;
for (const patch of [
  { unknownStereo: true }, { cip: { atoms: [[1, 'R']], bonds: [] } },
  { atoms: atom.atoms.map((a,i) => i === 1 ? {...a, h: 1} : a) },
  { bonds: [{ a: 0, b: 1, order: 9 }, { a: 1, b: 2, order: 1 }] },
  { bonds: [{ a: 0, b: 2, order: 1 }, { a: 1, b: 2, order: 1 }] },
]) assert.equal(rt.nameStructure({...atom, ...patch}, 'en').ok, false);
const wedge = fromMol(smilesToMol('Cl[Ag-]Cl'));
[...wedge.bonds.values()][0].stereo = 'wedge';
wedge.touch();
assert.match(namingInputGroup(wedge, namingGroups(wedge, [...wedge.atoms.keys()])[0]).reason, /几何构型/);
assert.equal(rt.name('CC#N->[Cu+](<-N#CC)(<-N#CC)<-N#CC.F[B-](F)(F)F', 'en').name,
  'tetrakis(acetonitrile)copper(I) tetrafluoroborate');
assert.throws(() => rt.input('Cl[Zn@SP1-2](Cl)(Cl)Cl'), /完整保留/);
console.log(`Homoleptic halometalates: ${named} structures, native/MOL/SDF/worker snapshot round trips and boundaries passed`);
