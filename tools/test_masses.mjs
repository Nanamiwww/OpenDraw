// Calculated masses for SI text: HRMS ions, elemental analysis, isotopes.
// Expected values are monoisotopic m/z worked out independently from NIST
// atomic masses (electron mass 0.000548579909 u per charge); an isotope with
// no mass data must give no number at all (never its mass number instead).
//
//   node tools/test_masses.mjs
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const mod = (f) => import(pathToFileURL(path.join(root, 'frontend/dist/js', f)).href);
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
(await mod('rdkit.js')).setRDKit(RD);
const { Doc } = await mod('model.js');
const { addMolToDoc, smilesToMol } = await mod('io.js');
const chem = await mod('chem.js');

let total = 0, bad = 0;
const check = (ok, label, extra = '') => { total++; if (!ok) { bad++; console.log(`✘ ${label}${extra ? '：' + extra : ''}`); } else console.log(`✓ ${label}`); };
const sumOf = (smi) => { const d = new Doc(); addMolToDoc(d, smilesToMol(smi), {}); return chem.summarize(d); };

// HRMS ions, 4 decimals
const ROWS = [
  ['CC(=O)Oc1ccccc1C(=O)O', '[M + H]+', '181.0495'], ['CC(=O)Oc1ccccc1C(=O)O', '[M + Na]+', '203.0315'],
  ['CC(=O)Oc1ccccc1C(=O)O', '[M + K]+', '219.0054'], ['CC(=O)Oc1ccccc1C(=O)O', '[M + NH4]+', '198.0761'],
  ['CC(=O)Oc1ccccc1C(=O)O', '[M − H]−', '179.0350'], ['[NH4+]', '[M]+', '18.0338'], ['[Mg+2]', '[M]2+', '11.9920'],
  ['CC(=O)[O-]', '[M]−', '59.0139'], ['[13CH3]C(=O)O', '[M + H]+', '62.0318'], ['[2H]O[2H]', '[M + H]+', '21.0304'],
  // CHEM-19-02: isotopes the old table lacked (Si-29 is 28.97649466 u, not 29)
  ['[29SiH4]', '[M + H]+', '34.0151'], ['[30SiH4]', '[M + H]+', '35.0123'],
  ['[18F]CCO', '[M + H]+', '64.0423'], ['[57Fe+2]', '[M]2+', '28.4671'],
];
for (const [smi, label, want] of ROWS) {
  const ion = chem.hrmsIons(sumOf(smi).total).find((i) => i.label === label);
  check(ion && ion.mz.toFixed(4) === want, `HRMS ${smi} ${label} = ${want}`, ion ? ion.mz.toFixed(4) : '没有这个离子');
}
// SI text: labelled atoms stay in the formula
{
  const ion = chem.hrmsIons(sumOf('[29SiH4]').total)[0];
  check(chem.hrmsText(ion) === 'HRMS (ESI) m/z: [M + H]+ Calcd for H5²⁹Si 34.0151; Found', '同位素标记写在 HRMS 模板的分子式里', chem.hrmsText(ion));
}
// an isotope with no mass data: nothing computed
// [2H][99C] also has three radical electrons. RDKit's MOL writer returns
// only one; 1.0.38 now rejects that lossy input. Keep that original as a
// rejection control below, and use the closed-valence analogue for mass QA.
for (const smi of ['[500C]', 'C[300Si](C)(C)C', '[2H][99CH3]']) {
  const s = sumOf(smi);
  const ok = Number.isNaN(s.masses.exact) && Number.isNaN(s.masses.mw) && !chem.hrmsIons(s.total).length && !s.ea.length && chem.eaText(s.total, s.ea) === '' && (s.total.isoMissing || []).length > 0;
  check(ok, `没有质量数据的同位素不给精确质量、HRMS、元素分析：${smi}`, `exact ${s.masses.exact}，HRMS ${chem.hrmsIons(s.total).length} 个，EA ${s.ea.length} 项`);
}
{
  let rejected = false;
  try { sumOf('[2H][99C]'); } catch (e) { rejected = e.integrity === true && /没有导入/.test(e.message); }
  check(rejected, '拒绝会在 MOL 描图中由三个自由基电子变成一个的 [2H][99C]，原反例保留');
}
// Unknown substituents invalidate totals but leave independent fragments usable.
{
  const d = new Doc();
  const c = d.addAtom(0, 0), r = d.addAtom(20, 0, { label: 'R' });
  d.addBond(c.id, r.id);
  const partial = chem.summarize(d);
  check(partial.total.unknown.includes('R') && chem.formulaHtml(partial.total) === '分子式不完整' && Number.isNaN(partial.masses.mw) &&
    Number.isNaN(partial.masses.exact) && !partial.ea.length && !chem.hrmsIons(partial.total).length,
    '甲基连着未知 R 基时不给分子量、精确质量、元素分析或 HRMS');
  const oxygen = d.addAtom(100, 0, { el: 'O' });
  const all = chem.summarize(d), water = chem.summarize(d, [oxygen.id]);
  check(Number.isNaN(all.masses.exact) && !all.ea.length && water.masses.exact.toFixed(4) === '18.0106' && water.ea.length === 2,
    '含未知基团的混合图不给总质量，选中独立的水分子仍能计算');
}
// elemental analysis text
{
  const s = sumOf('CC(=O)Oc1ccccc1C(=O)O');
  check(chem.eaText(s.total, s.ea) === 'Anal. Calcd for C9H8O4: C, 60.00; H, 4.48. Found:', '元素分析模板（阿司匹林）', chem.eaText(s.total, s.ea));
  const c = sumOf('C[n+]1ccc(-c2cc[n+](C)cc2)cc1');
  check(chem.eaText(c.total, c.ea) === '', '单独一个带电结构不给元素分析模板');
}
// every isotope mass in the table is a real mass (no integer stand-ins apart from 12C)
{
  const { ISOTOPES } = await mod('isotopes.js');
  let n = 0, ints = [];
  for (const [el, t] of Object.entries(ISOTOPES)) for (const [a, x] of Object.entries(t)) { n++; if (Number.isInteger(x.mass) && !(el === 'C' && a === '12')) ints.push(`${a}${el}`); }
  check(n > 3000 && !ints.length, `同位素表 ${n} 个，没有用质量数代替的`, ints.slice(0, 10).join(' '));
}
// CHEM-20-01: a mass number is kept as read through every way in and out
// (1–999); a larger one is refused where it comes in, never cut down
{
  const io = await mod('io.js');
  const { parseLabel } = await mod('abbrev.js');
  const isoOf = (d) => [...d.atoms.values()].map((a) => a.iso).filter(Boolean);
  for (const smi of ['[500C]', 'CCO.[500C]', '[500C+2]', '[999C]']) {
    const d = new Doc();
    addMolToDoc(d, smilesToMol(smi), {});
    const want = isoOf(d);
    const re = Doc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
    const frag = d.extract({ atoms: [...d.atoms.keys()] });
    const pasted = new Doc();
    pasted.insertFragment(Doc.fromJSON(JSON.parse(JSON.stringify(frag))).toJSON());
    const mol = io.docToMolfile(d).molblock;
    const back = new Doc();
    addMolToDoc(back, io.parseChemText(mol).mols[0], {});
    const got = [isoOf(re), isoOf(pasted), isoOf(back)].map((x) => x.join(','));
    check(want.length === 1 && got.every((x) => x === want.join(',')), `质量数 ${want} 经保存重开、复制粘贴、MOL 导出再读入不变：${smi}`, got.join(' | '));
  }
  // too large: refused at import (MOL M  ISO, V3000 MASS=, SMILES via RDKit)
  const v2 = '\n  test\n\n  1  0  0  0  0  0  0  0  0  0999 V2000\n    0.0000    0.0000    0.0000 C   0  0  0  0  0  0  0  0  0  0  0  0\nM  ISO  1   1 1500\nM  END\n';
  const v3 = '\n  test\n\n  0  0  0     0  0            999 V3000\nM  V30 BEGIN CTAB\nM  V30 COUNTS 1 0 0 0 0\nM  V30 BEGIN ATOM\nM  V30 1 C 0 0 0 0 MASS=1500\nM  V30 END ATOM\nM  V30 END CTAB\nM  END\n';
  for (const [label, text] of [['V2000', v2], ['V3000', v3]]) {
    let msg = '';
    try { io.parseChemText(text); } catch (e) { msg = e.message; }
    check(/质量数 1500 无效/.test(msg), `${label} 质量数 1500 在读入时拒绝`, msg || '读入了');
  }
  let smsg = '';
  try { const m = smilesToMol('[1500C]'); if (m) smsg = 'read'; } catch (e) { smsg = e.message; }
  check(/质量数 1500 无效/.test(smsg) || smsg === '', 'SMILES [1500C] 在读入时拒绝', smsg);
  // 1.0.22 (CHEM-21-02): RDKit keeps 16 bits of a mass number – [65536C]
  // would come back as natural carbon, [65549C] as carbon-13: the number as
  // written is checked first
  for (const big of ['65536', '65549', '131085', '99999999999999999999']) {
    let bm = '';
    try { const m = smilesToMol(`[${big}CH4]`); bm = m ? 'read as ' + m.atoms.map((x) => x.el + (x.iso || '')).join(' ') : 'null'; } catch (e) { bm = e.message; }
    check(/质量数 \d+…? 无效/.test(bm), `SMILES [${big}CH4] 在读入时拒绝（不变成别的同位素）`, bm);
  }
  // a document with one (not written by this program): kept visible as a label
  const d = Doc.fromJSON({ atoms: [{ id: 1, el: 'C', iso: 1500, x: 0, y: 0 }] });
  const a = [...d.atoms.values()][0];
  check(a.label === '1500C' && a.iso === 0, '文档里超范围的质量数保留为标签 1500C，不改成别的同位素', JSON.stringify(a));
  const pl = parseLabel('1500C');
  check(pl && pl.kind === 'generic', '输入标签 1500C 不当作同位素', JSON.stringify(pl));
  const ok = parseLabel('13C');
  check(ok && ok.kind === 'element' && ok.iso === 13, '输入标签 13C 仍是同位素', JSON.stringify(ok));
}
console.log(`${total} 项检查：通过 ${total - bad}，失败 ${bad}`);
process.exit(bad ? 1 : 0);
