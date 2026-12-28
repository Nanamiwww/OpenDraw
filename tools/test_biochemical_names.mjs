// Structure/name examples: CCS 2017 §§8.4–8.5, IUPAC P-102/103 and the
// ChEBI records listed for the sugar examples. Exercise the same document
// preparation used by the menu's worker, including serialization/import.
import assert from 'node:assert/strict';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, docToMolfile, smilesToMol } from '../frontend/dist/js/io.js';
import { parseMolfile } from '../frontend/dist/js/molfile.js';
import { namingGroups, namingInputGroup, namingSnapshot } from '../frontend/dist/js/namer.js';
import { biochemicalName } from '../frontend/dist/js/naming-biochemical.js';

const runtime = await createRuntime();
const cases = [
  // CHEBI:17925, 15903, 320055, 47002, 152296, 37720 and 41005.
  ['OC[C@H]1O[C@H](O)[C@H](O)[C@@H](O)[C@@H]1O', 'α-D-glucopyranose', 'α-D-吡喃葡萄糖'],
  ['OC[C@H]1O[C@@H](O)[C@H](O)[C@@H](O)[C@@H]1O', 'β-D-glucopyranose', 'β-D-吡喃葡萄糖'],
  ['CO[C@@H]1O[C@H](CO)[C@@H](O)[C@H](O)[C@H]1O', 'methyl β-D-glucopyranoside', 'β-D-吡喃葡萄糖甲苷'],
  ['OC[C@H]1O[C@@H](O)[C@H](O)[C@@H]1O', 'β-D-ribofuranose', 'β-D-呋喃核糖'],
  ['OC[C@@H](O)[C@H]1O[C@@H](O)[C@@H](O)[C@H]1O', 'β-D-mannofuranose', 'β-D-呋喃甘露糖'],
  ['OC[C@H]1O[C@@](O)(CO)[C@@H](O)[C@@H]1O', 'α-D-fructofuranose', 'α-D-呋喃果糖'],
  ['OC[C@@]1(O)OC[C@@H](O)[C@@H](O)[C@@H]1O', 'β-D-fructopyranose', 'β-D-吡喃果糖'],
  // Structural variants of the reference cases; C4 epimer, C1 ethylation,
  // and open-chain D-xylose / D-arabinose. Expectations authored separately.
  ['OC[C@H]1O[C@H](O)[C@H](O)[C@@H](O)[C@H]1O', 'α-D-galactopyranose', 'α-D-吡喃半乳糖'],
  ['CCO[C@@H]1O[C@H](CO)[C@@H](O)[C@H](O)[C@H]1O', 'ethyl β-D-glucopyranoside', 'β-D-吡喃葡萄糖乙苷'],
  ['O=C[C@H](O)[C@@H](O)[C@H](O)CO', 'aldehydo-D-xylose', 'D-木糖（开链醛式）'],
  ['O=C[C@@H](O)[C@H](O)[C@H](O)CO', 'aldehydo-D-arabinose', 'D-阿拉伯糖（开链醛式）'],
];
for (const [s, en, zh] of [...cases]) {
  const mirror = s.replace(/@@?/g, tag => tag === '@' ? '@@' : '@');
  cases.push([mirror, en.replace('D-', 'L-'), zh.replace('D-', 'L-')]);
}
const amino = [
  ['NCC(O)=O', 'glycine', '甘氨酸'],
  ['C[C@H](N)C(O)=O', 'L-alanine', 'L-丙氨酸'],
  ['CC(C)[C@H](N)C(O)=O', 'L-valine', 'L-缬氨酸'],
  ['CC(C)C[C@H](N)C(O)=O', 'L-leucine', 'L-亮氨酸'],
  ['CC[C@H](C)[C@@H](C(=O)O)N', 'L-isoleucine', 'L-异亮氨酸'],
  ['OC[C@H](N)C(O)=O', 'L-serine', 'L-丝氨酸'],
  ['C[C@@H](O)[C@H](N)C(O)=O', 'L-threonine', 'L-苏氨酸'],
  ['SC[C@H](N)C(O)=O', 'L-cysteine', 'L-半胱氨酸'],
  ['CSCC[C@H](N)C(O)=O', 'L-methionine', 'L-甲硫氨酸'],
  ['N[C@@H](Cc1ccccc1)C(=O)O', 'L-phenylalanine', 'L-苯丙氨酸'],
  ['N[C@@H](Cc1ccc(O)cc1)C(=O)O', 'L-tyrosine', 'L-酪氨酸'],
  ['N[C@@H](Cc1c[nH]c2ccccc12)C(=O)O', 'L-tryptophan', 'L-色氨酸'],
  ['O=C(O)[C@@H]1CCCN1', 'L-proline', 'L-脯氨酸'],
  ['NC(=O)C[C@H](N)C(O)=O', 'L-asparagine', 'L-门冬酰胺'],
  ['NC(=O)CC[C@H](N)C(O)=O', 'L-glutamine', 'L-谷氨酰胺'],
  ['NCCCC[C@H](N)C(O)=O', 'L-lysine', 'L-赖氨酸'],
  ['N=C(N)NCCC[C@H](N)C(O)=O', 'L-arginine', 'L-精氨酸'],
  ['N[C@@H](Cc1c[nH]cn1)C(=O)O', 'L-histidine', 'L-组氨酸'],
  ['O=C(O)C[C@H](N)C(O)=O', 'L-aspartic acid', 'L-门冬氨酸'],
  ['O=C(O)CC[C@H](N)C(O)=O', 'L-glutamic acid', 'L-谷氨酸'],
];
cases.push(...amino);
for (const [s, en, zh] of amino.slice(1)) {
  cases.push([s.replace(/@@?/g, tag => tag === '@' ? '@@' : '@'), en.replace('L-', 'D-'), zh.replace('L-', 'D-')]);
}
cases.push(
  ['NCC(=O)N[C@@H](C)C(=O)O', 'glycyl-L-alanine', '甘氨酰丙氨酸'],
  ['C[C@H](N)C(=O)NCC(=O)O', 'L-alanylglycine', '丙氨酰甘氨酸'],
  ['NCC(=O)NCC(=O)NCC(=O)O', 'glycylglycylglycine', '甘氨酰甘氨酰甘氨酸'],
  ['N[C@@H](C)C(=O)NCC(=O)N[C@H](CO)C(=O)O', 'L-alanylglycyl-D-serine', '丙氨酰甘氨酰-D-丝氨酸'],
  ['N[C@@H](CC(O)=O)C(=O)N[C@@H](CO)C(O)=O', 'L-α-aspartyl-L-serine', 'α-门冬氨酰丝氨酸'],
  ['N[C@@H](CC(O)=O)C(=O)N[C@@H](Cc1ccccc1)C(=O)OC', 'methyl L-α-aspartyl-L-phenylalaninate', 'α-门冬氨酰苯丙氨酸甲酯'],
  ['CC(=O)N[C@@H](CO)C(=O)OC', 'methyl N-acetyl-L-serinate', 'N-乙酰-L-丝氨酸甲酯'],
  ['CC(=O)NCC(=O)N', 'N²-acetylglycinamide', 'N²-乙酰甘氨酰胺'],
  ['CC(C)(C)OC(=O)NCC(=O)NCC(=O)OCC', 'ethyl N-(tert-butoxycarbonyl)glycylglycinate', 'N-(叔丁氧羰基)甘氨酰甘氨酸乙酯'],
  ['[NH3+]CC(=O)[O-]', 'glycine zwitterion', '甘氨酸两性离子'],
  ['[NH3+]CC(=O)N[C@H](C)C(=O)[O-]', 'glycyl-D-alanine zwitterion', '甘氨酰-D-丙氨酸两性离子'],
  // Earlier scope boundaries which acquired checked names in the next rule.
  ['NCC(=O)NCC(=O)NCC(=O)NCC(=O)O','glycylglycylglycylglycine','甘氨酰甘氨酰甘氨酰甘氨酸'],
  ['O=C1NCC(=O)NC1','cyclo(glycylglycyl)','环-(甘氨酰-甘氨酰-)'],
  ['C[C@H](O)[C@H](N)C(O)=O','L-allothreonine','L-别苏氨酸'],
  ['CC[C@@H](C)[C@@H](C(=O)O)N','L-alloisoleucine','L-别异亮氨酸'],
  ['OC[C@H]1O[C@H](O)[C@H](OC)[C@@H](O)[C@@H]1O','2-O-methyl-α-D-glucopyranose','2-O-甲基-α-D-吡喃葡萄糖'],
);
function loadMol(m) { const d = new Doc(); addMolToDoc(d, m, {}); return d; }
function fromDrawing(doc) {
  const group = namingGroups(doc, [...doc.atoms.keys()])[0];
  const snapshot = namingSnapshot(doc, group);
  const prepared = namingInputGroup(Doc.fromJSON(snapshot.snapshot), snapshot.group, { biochemical: true });
  return prepared.input ? biochemicalName(prepared) : { ok: false, reason: prepared.reason };
}

const identities = new Set();
import { readName } from '../frontend/dist/js/opsin.js';
import { readFile as bytesForReader } from 'node:fs/promises';
const fromChinese=name=>readName(name,file=>bytesForReader(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
for (const [s, en, zh] of cases) {
  assert.equal(runtime.canonical((await fromChinese(zh)).smiles),runtime.canonical(s),zh);
  const doc = loadMol(smilesToMol(s));
  const reordered = JSON.parse(JSON.stringify(doc.toJSON()));
  reordered.atoms.reverse(); reordered.bonds.reverse();
  const savedMol = docToMolfile(doc, null, { version: 'V3000' }).molblock;
  for (const instance of [doc, Doc.fromJSON(reordered), loadMol(parseMolfile(savedMol))]) {
    assert.deepEqual(fromDrawing(instance), { ok: true, en, zh }, s + ' ' + en);
  }
  identities.add(runtime.canonical(s));
}
assert.equal(identities.size, cases.length);

const guards = [
  'N[C@@H](C)C(=O)[O-]', '[NH3+]CC(=O)O', '[13CH2](N)C(=O)O', 'NC(C)C(=O)O',
  'N[C@@H](CC(=O)NCC(=O)O)C(=O)O', 'N[C@@H](Cc1cnc[nH]1)C(=O)O',
  'OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O',
  'CCO','N[C@@H](C)C(=O)N[C@@H](CO)C(=O)O |o1:1,6|',
];
for (const s of guards) assert.equal(fromDrawing(loadMol(smilesToMol(s))).ok, false, s);
assert.match(runtime.name('NCC(=O)N[C@@H](C)C(=O)O', 'en').name, /aminoacetamido|aminoacetyl|aminoacetylamino|aminoethanoyl/i);
console.log(cases.length + ' distinct bilingual names; chemdoc reorder + MOL round trips; ' + guards.length + ' boundary structures');
