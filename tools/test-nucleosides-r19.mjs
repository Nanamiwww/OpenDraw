import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, smilesToMol } from '../frontend/dist/js/io.js';
import { makeSdf } from '../frontend/dist/js/exporter.js';
import { parseMolfile } from '../frontend/dist/js/molfile.js';
import { inchiInfo } from '../frontend/dist/js/rdkit.js';
import { namingGroups, namingSnapshot, namingInputGroup } from '../frontend/dist/js/namer.js';
import { biochemicalName } from '../frontend/dist/js/naming-biochemical.js';
import { callTool } from '../mcp/chemistry.mjs';
import { NAME } from '../mcp/tools.mjs';

// Independent Kekulé base fragments and C1′→C4′ sugar traversal. Verify
// all ten free nucleosides against public structure identifiers (see docs).
const families = [
  ['C1=NC(=C2C(=N1)N(C=N2)*)N', 'adenosine', '腺苷', '2′-deoxyadenosine', '2′-脱氧腺苷',
    'OIRDTQYFTABQOQ-KQYNXXCUSA-N', 'OLXZPDWKRNYJJZ-RRKCRQDMSA-N'],
  ['C1=NC2=C(N1*)N=C(NC2=O)N', 'guanosine', '鸟苷', '2′-deoxyguanosine', '2′-脱氧鸟苷',
    'NYHBQMYGNKIUIF-UUOKFMHZSA-N', 'YKBGVTZYEHREMT-KVQBGUIXSA-N'],
  ['C1=CN(C(=O)N=C1N)*', 'cytidine', '胞苷', '2′-deoxycytidine', '2′-脱氧胞苷',
    'UHDGCWIWMRVCDJ-XVFCMESISA-N', 'CKTSBUTUHBMZGZ-SHYZEUOFSA-N'],
  ['C1=CN(C(=O)NC1=O)*', 'uridine', '尿苷', '2′-deoxyuridine', '2′-脱氧尿苷',
    'DRTQHJPVMGBUCF-XVFCMESISA-N', 'MXHRCPNRJAMMIM-SHYZEUOFSA-N'],
  ['CC1=CN(C(=O)NC1=O)*', '5-methyluridine', '5-甲基尿苷', 'thymidine', '胸苷',
    'DWRXFEITVBNRMK-JXOAFFINSA-N', 'IQFYYKKMVGJFEH-XLPZGREQSA-N'],
];
const phosphates = [
  ['', '', ''],
  ['P(O)(O)=O', 'monophosphate', '单磷酸'],
  ['P(O)(OP(O)(O)=O)=O', '(trihydrogen diphosphate)', '(二磷酸三氢酯)'],
  ['P(O)(OP(O)(OP(O)(O)=O)=O)=O', '(tetrahydrogen triphosphate)', '(三磷酸四氢酯)'],
];
const nonzeroKeys = new Map([
  ['adenosine 2′-monophosphate', 'QDFHPFSBQFLLSW-KQYNXXCUSA-N'], // ChEBI 28223
  ['adenosine 3′-monophosphate', 'LNQVTSROQXJCDD-KQYNXXCUSA-N'], // PubChem 41211
  ['adenosine 5′-monophosphate', 'UDMBCSSLTHHNCD-KQYNXXCUSA-N'], // ChEBI 16027
  ['adenosine 5′-(tetrahydrogen triphosphate)', 'ZKHQWZAMYRWXGA-KQYNXXCUSA-N'], // ChEBI 15422
  ['guanosine 5′-(trihydrogen diphosphate)', 'QGWNDRXFNXRZMB-UUOKFMHZSA-N'], // ChEBI 17552
  ['2′-deoxycytidine 5′-(tetrahydrogen triphosphate)', 'RGWHQCVHVJXOKC-SHYZEUOFSA-N'], // ChEBI 16311
]);

function sugar(deoxy, site, chain) {
  const oxygen = i => 'O' + (i === site ? chain : '');
  const branch = '[C@@H]([C@H](O3)C' + oxygen(5) + ')' + oxygen(3);
  const c2 = deoxy ? 'C' + branch : '[C@@H](' + branch + ')' + oxygen(2);
  return '[C@H]3' + c2;
}
const cases = [];
for (const [base, riboEn, riboZh, deoxyEn, deoxyZh, riboKey, deoxyKey] of families) {
  for (const deoxy of [false, true]) {
    const [en, zh] = deoxy ? [deoxyEn, deoxyZh] : [riboEn, riboZh];
    for (const [chain, suffixEn, suffixZh] of phosphates) {
      for (const site of chain ? (deoxy ? [3, 5] : [2, 3, 5]) : [0]) {
        const s = base.replace('*', sugar(deoxy, site, chain));
        const names = site ? { en: en + ' ' + site + '′-' + suffixEn, zh: zh + '-' + site + '′-' + suffixZh } : { en, zh };
        cases.push({ s, names, key: site ? nonzeroKeys.get(names.en) : deoxy ? deoxyKey : riboKey });
      }
    }
  }
}

const baseline = process.argv[2] === '--baseline';
if (baseline) {
  assert.ok(process.argv[3], 'Pass the original rule-18 source or portable root');
  const source = file => pathToFileURL(path.resolve(process.argv[3], file)).href;
  const oldNaming = await import(source('frontend/dist/js/naming.js'));
  assert.equal(oldNaming.NAMING_VERSION, 18, 'Baseline must be naming rule 18');
  const oldMcp = await import(source('mcp/chemistry.mjs'));
  for (const {s, names} of cases) {
    const result = await oldMcp.callTool(NAME, {format: 'smiles', structure: s, mode: 'biochemical'});
    assert.equal(result.isError, true, names.en);
    assert.match(result.structuredContent.error, /专用规则未覆盖/);
  }
  console.log('Rule 18 biochemical mode declined all ' + cases.length + ' positive structures.');
  process.exit(0);
}

const runtime = await createRuntime();
const asDoc = mol => { assert.ok(mol); const d = new Doc(); addMolToDoc(d, mol); return d; };
function desktop(d) {
  const groups = namingGroups(d, [...d.atoms.keys()]);
  assert.equal(groups.length, 1);
  const snap = namingSnapshot(d, groups[0]);
  if (!snap.snapshot) return { ok: false, reason: snap.reason };
  const prepared = namingInputGroup(Doc.fromJSON(snap.snapshot), snap.group, { biochemical: true });
  return prepared.input ? biochemicalName(prepared) : { ok: false, reason: prepared.reason };
}
const identities = new Set();
import { readName } from '../frontend/dist/js/opsin.js';
import { readFile as bytesForReader } from 'node:fs/promises';
const fromChinese=name=>readName(name,file=>bytesForReader(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
for (const { s, names, key } of cases) {
  assert.equal(runtime.canonical((await fromChinese(names.zh)).smiles),runtime.canonical(s),names.zh);
  if (key) assert.equal(inchiInfo(s)?.key, key, names.en);
  identities.add(runtime.canonical(s));
  const d = asDoc(smilesToMol(s)), json = d.toJSON();
  json.atoms.reverse();
  json.bonds.reverse();
  for (const drawing of [d, Doc.fromJSON(json), asDoc(parseMolfile(makeSdf(d).split('$$$$')[0]))]) {
    assert.deepEqual(desktop(drawing), {ok:true, ...names}, names.en);
  }
  const result = await callTool(NAME, {format: 'smiles', structure: s, mode: 'biochemical'});
  assert.deepEqual(result.structuredContent.names, names, names.en);
}
assert.equal(cases.length, 85);
assert.equal(identities.size, cases.length);

const a = cases[0].s;
const amp = cases.find(c => c.names.en === 'adenosine 5′-monophosphate').s;
const atp = cases.find(c => c.names.en === 'adenosine 5′-(tetrahydrogen triphosphate)').s;
const draw = (base, sugar) => base.replace('*', sugar);
const other = [
  ['C-bound pseudouridine', 'C1=C(C(=O)NC(=O)N1)[C@H]2[C@@H]([C@@H]([C@H](O2)CO)O)O'],
  ['N7 glycoside', draw('Nc1ncnc2c1n(*)cn2', sugar(false, 0, ''))],
  ['3′-deoxyadenosine', draw(families[0][0], '[C@H]3[C@@H](C[C@H](O3)CO)O')],
  ['L series', a.replace(/@@?/g, d => d === '@' ? '@@' : '@')],
  ['base tautomer', draw('N=c1[nH]ccn(*)c1=O', sugar(false, 0, ''))],
  ['phosphate ion', amp.replace('P(O)(O)=O', 'P([O-])(O)=O')],
  ['phosphate sodium salt', amp.replace('P(O)(O)=O', 'P([O-])(O)=O') + '.[Na+]'],
  ['deprotonated ATP', atp.replaceAll('P(O)', 'P([O-])').replace('([O-])(O)=O','([O-])([O-])=O')],
  ['protonated base', a.replace(/N$/, '[NH3+]')],
  ['hydrochloride', a.replace(/N$/, '[NH3+]') + '.[Cl-]'],
  ['isotope', a.replace(/N$/, '[15NH2]')],
  ['2′,5′-bisphosphate', amp.replace(')O)N', ')OP(O)(O)=O)N')],
  ['four linked phosphates', amp.replace('P(O)(O)=O', 'P(=O)(O)OP(=O)(O)OP(=O)(O)OP(=O)(O)O')],
  ['cyclic phosphate', draw(families[0][0], '[C@H]3[C@@H]([C@@H]([C@H](O3)COP4(=O)O)O4)O')],
  ['phosphorus stereo', atp.replace('P(O)(OP', '[P@](O)(OP')],
];
for (const start of [a, atp]) {
  for (const [i, match] of [...start.matchAll(/\[C(@@?)H\]/g)].entries()) {
    const replace = atom => start.slice(0, match.index) + atom + start.slice(match.index + match[0].length);
    other.push(['missing sugar configuration ' + i, replace('C')]);
    other.push(['inverted sugar configuration ' + i, replace(match[1] === '@' ? '[C@@H]' : '[C@H]')]);
  }
}
const added20 = new Map([
  ['3′-deoxyadenosine',['3′-deoxyadenosine','3′-脱氧腺苷']],
  ['phosphate ion',['adenosine 5′-monophosphate(1−)','腺苷-5′-单磷酸根(1−)']],
  ['phosphate sodium salt',['sodium adenosine 5′-hydrogen monophosphate','腺苷-5′-单磷酸氢钠']],
  ['deprotonated ATP',['adenosine 5′-triphosphate(4−)','腺苷-5′-三磷酸根(4−)']],
  ['2′,5′-bisphosphate',['adenosine 2′,5′-bisphosphate','腺苷-2′,5′-双磷酸']],
  ['cyclic phosphate',['adenosine 3′,5′-cyclic phosphate','腺苷-3′,5′-环磷酸']],
]);
for (const [label, s] of other) {
  assert.ok(!identities.has(runtime.canonical(s)), label + ' must be a different structure');
  const r = desktop(asDoc(smilesToMol(s)));
  const mcp = await callTool(NAME, {format:'smiles', structure:s, mode:'biochemical'});
  if (added20.has(label)) {
    const [en,zh]=added20.get(label);
    assert.equal(runtime.canonical((await fromChinese(zh)).smiles),runtime.canonical(s),zh);
    assert.deepEqual(r,{ok:true,en,zh},label);
    assert.deepEqual(mcp.structuredContent.names,{en,zh},label);
    continue;
  }
  assert.ok(!r.ok && r.reason, label);
  assert.ok(mcp.isError && mcp.structuredContent.error, label);
}
// A wavy bond or a relative group in a native document cannot carry a
// retained name that fixes the absolute configuration of the sugar.
for (const kind of ['relative', 'mixture', 'wavy']) {
  const d = asDoc(smilesToMol(a));
  const wedges = [...d.bonds.values()].filter(b => ['wedge','hashw'].includes(b.stereo));
  assert.ok(wedges.length);
  if (kind === 'wavy') wedges[0].stereo = 'wavy';
  else for (const b of wedges) d.atoms.get(b.a).mdlRelative = (kind === 'relative' ? -1 : 1) * wedges[0].a;
  d.touch();
  assert.equal(desktop(d).ok, false, kind);
}
console.log((cases.length+added20.size) + ' distinct bilingual structures, ' + cases.filter(c => c.key).length +
  ' public structure keys, and ' + (other.length + 3-added20.size) + ' refusal controls passed.');
