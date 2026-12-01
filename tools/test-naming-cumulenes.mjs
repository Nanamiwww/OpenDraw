// node tools/test-naming-cumulenes.mjs [--opsin=path/to/opsin-cli.jar]
// These are development regressions. The combinatorial series is enumerated
// from substituents and bond types, independently of the naming algorithm.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRuntime, permuteInput } from './naming-major-acceptance/runtime.mjs';
import { makeSame } from './naming-acceptance/classify.mjs';
import { rdkit } from '../frontend/dist/js/rdkit.js';
import { legacy140AmidiniumIssue } from '../frontend/dist/js/naming.js';

const runtime = await createRuntime();
const edcCation = 'CCN=C=NCCC[NH+](C)C';
const expected = [
  // Blue Book P-62.3.1.4 and P-64.2.2.4, CCS 2017 table 6-5 and §6.4.3.
  ['N=C=N', 'methanediimine', '碳二亚胺'],
  ['CN=C=N', 'methylmethanediimine', '甲基碳二亚胺'],
  ['CCN=C=NC', 'N-ethyl-N′-methylmethanediimine', 'N-乙基-N′-甲基碳二亚胺'],
  ['C1CCCCC1N=C=NC1CCCCC1', 'dicyclohexylmethanediimine', '二环己基碳二亚胺'],
  ['CCN=C=NCCCN(C)C', 'N-[3-(dimethylamino)propyl]-N′-ethylmethanediimine', 'N-[3-(二甲氨基)丙基]-N′-乙基碳二亚胺'],
  [edcCation + '.[Cl-]', 'N-[3-(dimethylazaniumyl)propyl]-N′-ethylmethanediimine chloride', '氯化-N-[3-(二甲基铵基)丙基]-N′-乙基碳二亚胺'],
  [edcCation + '.[Br-]', 'N-[3-(dimethylazaniumyl)propyl]-N′-ethylmethanediimine bromide', '溴化-N-[3-(二甲基铵基)丙基]-N′-乙基碳二亚胺'],
  [[edcCation, edcCation, '[O-]S([O-])(=O)=O'].join('.'), 'bis{N-[3-(dimethylazaniumyl)propyl]-N′-ethylmethanediimine} sulfate', '硫酸二{N-[3-(二甲基铵基)丙基]-N′-乙基碳二亚胺}'],
  ['CCN=C=NCC(C)[NH+](C)C.[Cl-]', 'N-[2-(dimethylazaniumyl)propyl]-N′-ethylmethanediimine chloride', '氯化-N-[2-(二甲基铵基)丙基]-N′-乙基碳二亚胺'],
  ['C[C@H](F)CN=C=NC', 'N-[(2S)-2-fluoropropyl]-N′-methylmethanediimine', 'N-[(2S)-2-氟丙基]-N′-甲基碳二亚胺'],
  ['C=C=O', 'ethenone', '乙烯酮'],
  ['CC=C=O', 'prop-1-en-1-one', '丙-1-烯-1-酮'],
  ['BrC(Br)=C=O', 'dibromoethenone', '二溴乙烯酮'],
  ['CCCCC(CCCC)=C=O', '2-butylhex-1-en-1-one', '2-丁基己-1-烯-1-酮'],
  ['O=C=CC=C=O', 'buta-1,3-diene-1,4-dione', '丁-1,3-二烯-1,4-二酮'],
  ['O=C=CC(=O)O', '3-oxoprop-2-enoic acid', '3-氧亚基丙-2-烯酸'],
  ['C/C=C/CC=C=O', '(4E)-hexa-1,4-dien-1-one', '(E)-己-1,4-二烯-1-酮'],
  ['[13CH3]C=C=O', '(3-¹³C)prop-1-en-1-one', '(3-¹³C)丙-1-烯-1-酮'],
  ['C=C=S', 'ethenethione', '乙烯硫酮'],
  ['CC=C=NC', 'N-methylprop-1-en-1-imine', 'N-甲基丙-1-烯-1-亚胺'],
  ['C=C=[15NH]', 'ethen(¹⁵N)imine', '乙烯(¹⁵N)亚胺'],
  ['CC(N)=[NH2+]', 'acetamidinium', '乙脒正离子'],
  ['CCC(N)=[NH2+]', 'propanamidinium', '丙脒正离子'],
];
const rows = new Map(expected.map(([s, en, zh]) => [s, { en, zh }]));
function eachPair(parts, add) {
  for (let i = 0; i < parts.length; i++) for (const b of parts.slice(i)) add(parts[i], b);
}
eachPair(['C','CC','CCC','C(C)C','C(C)(C)C','C1CC1','C1CCCC1','C1CCCCC1','c1ccccc1',
  'Cc1ccccc1','COC','CCOC','CCCN(C)C','CCF','C(F)(F)F','C=C','C#C','[13CH3]'],
  (a, b) => rows.set('N(' + a + ')=C=N' + b, null));
eachPair(['C','CC','CCC','C(C)C','C(C)(C)C','c1ccccc1','F','Cl','C1CC1'], (a, b) => {
  for (const end of ['O','S','N','N(C)']) rows.set(end + '=C=C(' + a + ')' + b, null);
});

const enRows = new Map();
for (const [s, names] of rows) {
  const { input } = runtime.input(s);
  assert.ok(input, s);
  for (const lang of ['en', 'zh']) {
    const r = runtime.nameStructure(input, lang);
    assert.ok(r.ok, s + ': ' + r.reason);
    if (names) assert.equal(r.name, names[lang], s);
    if (lang === 'en') enRows.set(s, r.name);
    for (const seed of [7, 197]) {
      assert.equal(runtime.nameStructure(permuteInput(input, seed), lang).name, r.name, s);
    }
  }
}
for (const [s, why] of [
  ['N1=C=NCCCCC1', /边界|环状/], ['CCN=[13C]=NC', /同位素/],
  ['CCN=C=NCCO', /侧链/], ['CCN=C=NCCN=C=NC', /多碳二亚胺/],
  ['O=C=C1CCCCC1', /累积双键/], ['O=C=C=O', /累积双键/],
  ['C=C=NO', /累积双键/], ['C=C=[N+](C)C', /累积双键/],
  [edcCation, /侧链胺和配平/], [edcCation + '.[Cl-].[Cl-]', /电荷之和/],
  [edcCation + '.[Cl-].[Na+].[Br-]', /最简配平比/],
  ['CCN=C=NCCCN(C)C.Cl', /不能确定侧链胺的质子化位置/],
  ['CC[NH+]=C=NCCCN(C)C.[Cl-]', /明确质子化的侧链胺/],
  ['CCN=C=NCCC[N+](C)(C)C.[Cl-]', /明确质子化的侧链胺/],
]) {
  for (const lang of ['en', 'zh']) {
    const r = runtime.name(s, lang);
    assert.equal(r.ok, false, s);
    assert.match(r.reason, why, s);
  }
}
const labelled = runtime.input('CC=C=NC').input;
const double = labelled.bonds.find(b => b.order === 2);
labelled.cip.bonds = [[double.a, double.b, 'E']];
assert.match(runtime.nameStructure(labelled, 'en').reason, /累积双键中心.*立体/);

for (const [s, oldName] of [
  ['CC(N)=[NH2+]', 'ethanimidamidium'],
  ['CC(N)=[NH2+].[Cl-]', 'ethanimidamidium chloride'],
  ['CC(N)=[NH2+].CC(N)=[NH2+].[O-]C([O-])=O', 'bis(ethanimidamidium) carbonate'],
]) {
  const { input } = runtime.input(s);
  assert.ok(legacy140AmidiniumIssue(input, 'en', oldName), oldName);
  assert.ok(!legacy140AmidiniumIssue(input, 'en', runtime.nameStructure(input, 'en').name));
  assert.ok(!legacy140AmidiniumIssue(input, 'en', oldName + ' (custom)'));
  assert.ok(!legacy140AmidiniumIssue(input, 'zh', oldName));
}

const jar = process.argv.find(x => x.startsWith('--opsin='))?.slice('--opsin='.length);
if (jar) {
  const same = makeSame(rdkit());
  const parse = spawnSync('java', ['-Dfile.encoding=UTF-8', '-jar', jar, '-osmi'], {
    input: [...enRows.values()].join('\n') + '\n', encoding: 'utf8', windowsHide: true, timeout: 120000,
  });
  assert.equal(parse.status, 0, parse.stderr || parse.error?.message);
  const parsed = parse.stdout.trimEnd().split(/\r?\n/);
  assert.equal(parsed.length, enRows.size);
  let i = 0;
  for (const [s, name] of enRows) assert.ok(parsed[i] && same(s, parsed[i++]), name + ' / ' + s);
}
console.log(JSON.stringify({ namedRows: rows.size, exactBilingualRows: expected.length,
  permutationsPerLanguage: 2, opsinRoundTrips: jar ? enRows.size : 0 }));
