// node tools/test_molfile_v3000.mjs
//
// MOL/SDF for large structures. V2000's counts line has three digits per
// count, so a record of more than 999 atoms or 999 bonds is written in V3000
// (as RDKit and ChemDraw do). Checks, exit code 1 on any miss:
//  - 999 atoms / 998 bonds stays V2000; 1000/999 and 500/1000 become V3000;
//    each reads back with the same atoms, charges, isotopes, radicals, wedges
//    and coordinates
//  - RDKit reads our V3000 with the same atom/bond counts, charges and isotopes
//  - our reader takes RDKit's V3000 (wedges, charges, isotopes, abbreviation
//    S-groups) to the same canonical SMILES
//  - a drawing whose abbreviations expand past 999 atoms, with an atom that
//    needs explicit hydrogens, exports as V3000 (MOL and SDF) and imports back
//    to the same structure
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
const { addMolToDoc, parseChemText, smilesToMol, applyLabel, docToMolfile, identifiers } = await mod('io.js');
const { writeMolfile, parseMolfile } = await mod('molfile.js');
const { makeMol, makeSdf, makeCdxml, openStereoGroupChecks } = await mod('exporter.js');
const { structureKey } = await mod('identity.js');

let bad = 0, total = 0;
const check = (ok, label, extra = '') => { total++; if (!ok) { bad++; console.log(`✘ ${label}${extra ? '：' + extra : ''}`); } else console.log(`✓ ${label}`); };
const canon = (s) => { const m = RD.get_mol(s); if (!m) return null; const c = m.get_smiles(); m.delete(); return c; };

// Multiple SUP attachments, and the meaning of a wedge at the production
// import, native serialization, clipboard, naming and structural-output boundaries.
{
  const { namingInputGroup, namingGroups, namingSnapshot } = await mod('namer.js');
  const { nameStructure } = await mod('naming.js');
  const docOf = mol => { const d = new Doc(); addMolToDoc(d, mol, { separate: false }); return d; };
  const open = text => docOf(parseChemText(text).mols[0]);
  const glycol = docOf(smilesToMol('OCCO'));
  for (const version of ['V2000', 'V3000']) {
    const plain = docToMolfile(glycol, null, {version}).molblock;
    const grouped = version === 'V2000'
      ? plain.replace('M  END', 'M  STY  1   1 SUP\nM  SAL   1  2   2   3\nM  SBL   1  2   1   3\nM  SMT   1 C2H4\nM  END')
      : plain.replace('COUNTS 4 3 0', 'COUNTS 4 3 1').replace('M  V30 END CTAB', 'M  V30 BEGIN SGROUP\nM  V30 1 SUP 0 ATOMS=(2 2 3) XBONDS=(2 1 3) LABEL=C2H4\nM  V30 END SGROUP\nM  V30 END CTAB');
    const d = open(grouped);
    check(d.fragments().length === 1 && d.atoms.size === 4 && d.bonds.size === 3 && canon(makeSdf(d, null).split('$$$$')[0]) === 'OCCO', version + ' 双连接 SUP 保留乙二醇完整链');
  }
  const flag = text => Number(text.split('\n')[3].slice(12, 15));
  const setFlag = (text, value) => { const lines = text.split('\n'); lines[3] = lines[3].slice(0,12) + '  ' + value + lines[3].slice(15); return lines.join('\n'); };
  const input = d => namingInputGroup(d, namingGroups(d, [...d.atoms.keys()])[0]);
  const d = docOf(smilesToMol('N[C@H](C)C(=O)O'));
  const mb = makeMol(d, null), abs = open(setFlag(mb, 1)), rel = open(setFlag(mb, 0));
  check(flag(mb) === 1 && /\([0-9]*[RS]\)/.test(nameStructure(input(abs).input, 'en').name), '绝对构型 SMILES 和显式 V2000 手性标志 1 可命名');
  check(structureKey(abs, [...abs.atoms.keys()]) !== structureKey(rel, [...rel.atoms.keys()]), '绝对与相对构型的身份记录分开');
  check(flag(makeSdf(rel, null)) === 0 && flag(makeSdf(abs, null)) === 1, 'SDF 写回原手性标志');
  for (const c of rel.checks.values()) c.done = true;
  const group = namingGroups(rel, [...rel.atoms.keys()])[0], snapshot = namingSnapshot(rel, group);
  const rx = open(docToMolfile(rel, null, {version:'V3000'}).molblock);
  for (const [path, q] of [['原生文档', rel.clone()], ['命名工作线程', Doc.fromJSON(snapshot.snapshot)], ['V3000', rx]]) {
    const ids = identifiers(q);
    check(flag(makeMol(q, null)) === 0 && ids.relativeStereo && !ids.smiles && !ids.inchi && !ids.stereo && !input(q).input, path + ' 保留相对构型并阻止绝对标识符与命名');
  }
  check(/EnhancedStereoType="And" EnhancedStereoGroupNum="\d+"/.test(makeCdxml(rel, null)), 'CDXML 写入相对构型组');
  const mixture = rel.clone();
  mixture.insertFragment(rel.extract({atoms:[...rel.atoms.keys()]}), 100, 0);
  const multi = makeMol(mixture, null), groups = [...multi.matchAll(/MDLV30\/STERAC\d+/g)];
  let refused = false; try { docToMolfile(mixture, null, {version:'V2000'}); } catch { refused = true; }
  check(groups.length === 2 && refused, '复制生成独立分组，混合记录自动切换 V3000，强制 V2000 明确拒绝');
  mixture.insertFragment(abs.extract({atoms:[...abs.atoms.keys()]}), 200, 0);
  const mixed = makeMol(mixture, null);
  check(mixed.includes('MDLV30/STEABS') && open(mixed).fragments().length === 3, '相对与绝对构型同一记录往返时分组独立');
}

// ---- 1. graph-level round trips at the format boundary
const BL = 14.4;
function graph(na, nb) {
  const atoms = [], bonds = [];
  const EL = ['C', 'N', 'O', 'S', 'C', 'C'];
  for (let i = 0; i < na; i++) {
    atoms.push({ el: EL[i % EL.length], x: (i % 40) * BL, y: Math.floor(i / 40) * BL * 0.9 + (i % 3), charge: i % 97 === 5 ? 1 : i % 89 === 7 ? -1 : 0, iso: i % 101 === 3 ? 13 : 0, rad: i % 211 === 9 ? 1 : 0 });
  }
  const seen = new Set();
  const add = (a, b, order = 1, stereo = '') => {
    const k = a < b ? a + ',' + b : b + ',' + a;
    if (a === b || a >= na || b >= na || seen.has(k) || bonds.length >= nb) return;
    seen.add(k); bonds.push({ a, b, order, stereo });
  };
  for (let s = 1; bonds.length < nb && s < na; s++) for (let i = 0; i + s < na && bonds.length < nb; i++) {
    const n = bonds.length;
    const order = n % 53 === 4 ? 2 : 1;
    add(i, i + s, order, order !== 1 ? '' : n % 61 === 8 ? 'wedge' : n % 67 === 9 ? 'hashw' : n % 71 === 10 ? 'wavy' : '');
  }
  return { atoms, bonds };
}
function same(g, m) {
  if (m.atoms.length !== g.atoms.length) return `原子数 ${m.atoms.length}≠${g.atoms.length}`;
  if (m.bonds.length !== g.bonds.length) return `键数 ${m.bonds.length}≠${g.bonds.length}`;
  let cx = 0, cy = 0;
  for (const a of g.atoms) { cx += a.x; cy += a.y; }
  cx /= g.atoms.length; cy /= g.atoms.length;
  const k = 1.5 / BL;
  for (let i = 0; i < g.atoms.length; i++) {
    const a = g.atoms[i], b = m.atoms[i];
    if (a.el !== b.el || (a.charge || 0) !== b.charge || (a.iso || 0) !== b.iso || (a.rad || 0) !== b.rad) return `原子 ${i + 1}：${JSON.stringify([a.el, a.charge, a.iso, a.rad])} → ${JSON.stringify([b.el, b.charge, b.iso, b.rad])}`;
    if (Math.abs((a.x - cx) * k - b.x) > 1e-3 || Math.abs((a.y - cy) * k - b.y) > 1e-3) return `原子 ${i + 1} 坐标不符`;
  }
  for (let i = 0; i < g.bonds.length; i++) {
    const a = g.bonds[i], b = m.bonds[i];
    if (a.a !== b.a || a.b !== b.b || a.order !== b.order || (a.stereo || '') !== b.stereo) return `键 ${i + 1}：${JSON.stringify(a)} → ${JSON.stringify(b)}`;
  }
  return '';
}
for (const [na, nb, fmt] of [[999, 998, 'V2000'], [1000, 999, 'V3000'], [500, 1000, 'V3000'], [1200, 1300, 'V3000']]) {
  const g = graph(na, nb);
  const mb = writeMolfile(g, { bondLength: BL, name: `测试 ${na}/${nb}` });
  const head = mb.split('\n')[3];
  check(head.includes(fmt), `${na} 原子 / ${nb} 键 写成 ${fmt}`, head);
  let m = null, err = '';
  try { m = parseChemText(mb).mols[0]; } catch (e) { err = e.message; }
  const diff = m ? same(g, m) : '读取失败：' + err;
  check(!diff, `${na} 原子 / ${nb} 键 读回一致`, diff);
  check(m && m.name === `测试 ${na}/${nb}`, `${na} 原子 / ${nb} 键 记录名读回`);
}

// Physical V3000 lines stay within 80 UTF-8 bytes, including Unicode labels.
{
  const graph = {atoms:[{el:'*', dummy:true, alias:'标签😀'.repeat(24), x:0, y:0}], bonds:[]};
  const mb = writeMolfile(graph, {version:'V3000'});
  if (mb.split('\n').some(line => line.startsWith('M  V30 ') && Buffer.byteLength(line) > 80) ||
      parseMolfile(mb).atoms[0].label !== graph.atoms[0].alias) throw Error('long V3000 label round trip');
  graph.atoms[0].alias = 'M  label';
  const auto = writeMolfile(graph);
  if (!auto.includes('V3000') || parseMolfile(auto).atoms[0].label !== 'M  label') throw Error('reserved V2000 alias');
}

// free-text labels: V2000 writes them as aliases, V3000 as the atom type
{
  const g = graph(1000, 999);
  Object.assign(g.atoms[0], { dummy: true, alias: 'Pol ymer', el: '*' });
  Object.assign(g.atoms[1], { dummy: true, alias: "R'", el: '*' });
  Object.assign(g.atoms[2], { dummy: true, alias: 'Ar', el: '*' });
  Object.assign(g.atoms[3], { dummy: true, alias: 'A', el: '*' });
  Object.assign(g.atoms[4], { dummy: true, alias: 'Pd"x', el: '*' });
  Object.assign(g.atoms[5], { dummy: true, alias: 'Y', el: '*' });
  const mb = writeMolfile(g, { bondLength: BL });
  const m = parseChemText(mb).mols[0];
  const got = m.atoms.slice(0, 6).map((a) => a.label);
  const want = ['Pol ymer', "R'", 'Ar', 'A', 'Pd"x', 'Y'];
  check(JSON.stringify(got) === JSON.stringify(want) && m.atoms.length === 1000 && m.bonds.length === 999, 'V3000 自由文字标签读回（与元素同名的经单原子缩写 S-group 保留）', JSON.stringify(got));
  // (a shorter chain for RDKit: its recursion overflows on this one, see RDKIT_DEPTH_LIMIT)
  const short = graph(300, 299);
  for (let i = 0; i < 6; i++) Object.assign(short.atoms[i], { dummy: true, alias: want[i], el: '*' });
  const r = RD.get_mol(writeMolfile(short, { bondLength: BL, version: 'V3000' }), JSON.stringify({ sanitize: false, removeHs: false }));
  check(!!r && JSON.parse(r.get_json()).molecules[0].atoms.length === 300, 'RDKit 读取带标签和 S-group 的 V3000');
  r?.delete();
}

// RDKit reads our V3000 the same. (RDKit's WebAssembly build overflows its
// stack on long chains and large ring systems, so these are shallow: a
// dendrimer of 1500 atoms, and 100 five-atom cages with 1000 bonds in all.)
function shallow(kind) {
  const atoms = [], bonds = [];
  const A = (i) => { atoms.push({ el: i % 7 === 3 ? 'N' : 'C', x: (i % 50) * BL, y: Math.floor(i / 50) * BL, charge: i % 97 === 5 ? 1 : i % 89 === 7 ? -1 : 0, iso: i % 101 === 3 ? 13 : 0, rad: 0 }); return atoms.length - 1; };
  if (kind === 'tree') {
    A(0);
    for (let i = 1; i < 1500; i++) { A(i); bonds.push({ a: Math.floor((i - 1) / 3), b: i, order: 1, stereo: '' }); }
  } else {
    for (let f = 0; f < 100; f++) {
      const base = atoms.length;
      for (let k = 0; k < 5; k++) A(base + k);
      for (let p = 0; p < 5; p++) for (let q = p + 1; q < 5; q++) bonds.push({ a: base + p, b: base + q, order: 1, stereo: '' });
    }
  }
  return { atoms, bonds };
}
for (const [kind, label] of [['tree', '1500 原子树状结构'], ['cages', '500 原子 / 1000 键（100 个五原子笼）']]) {
  const g = shallow(kind);
  const mb = writeMolfile(g, { bondLength: BL });
  let info = '';
  const r = RD.get_mol(mb, JSON.stringify({ sanitize: false, removeHs: false }));
  if (!r) info = 'RDKit 无法读取';
  else {
    const j = JSON.parse(r.get_json()).molecules[0];
    const chg = j.atoms.reduce((s, a) => s + (a.chg || 0), 0), want = g.atoms.reduce((s, a) => s + a.charge, 0);
    const iso = j.atoms.filter((a) => a.isotope).length, wantIso = g.atoms.filter((a) => a.iso).length;
    const nN = j.atoms.filter((a) => a.z === 7).length, wantN = g.atoms.filter((a) => a.el === 'N').length;
    if (j.atoms.length !== g.atoms.length || j.bonds.length !== g.bonds.length) info = `RDKit 读到 ${j.atoms.length}/${j.bonds.length}`;
    else if (chg !== want) info = `电荷和 ${chg}≠${want}`;
    else if (iso !== wantIso) info = `同位素原子 ${iso}≠${wantIso}`;
    else if (nN !== wantN) info = `N 原子 ${nN}≠${wantN}`;
    r.delete();
  }
  check(/V3000/.test(mb.split('\n')[3]) && !info, `RDKit 读取本程序写出的 V3000：${label}`, info);
}

// ---- 2. RDKit's V3000 into our reader
const FROM_RDKIT = [
  ['L-丙氨酸（楔键）', 'C[C@H](N)C(=O)O'],
  ['(1R,2S)-麻黄碱', 'CN[C@@H](C)[C@H](O)c1ccccc1'],
  ['13C 甲基铵', '[13CH3][NH3+]'],
  ['乙酸根', 'CC(=O)[O-]'],
  ['乙基自由基', '[CH2]C'],
  ['氘代苯', '[2H]c1ccccc1'],
];
for (const [name, smi] of FROM_RDKIT) {
  const r = RD.get_mol(smi);
  r.set_new_coords();
  const v3 = r.get_v3Kmolblock();
  r.delete();
  let got = '';
  try {
    const p = parseChemText(v3);
    const d = new Doc(); addMolToDoc(d, p.mols[0], {});
    got = identifiers(d)?.smiles || '';
  } catch (e) { got = '读取失败：' + e.message; }
  check(canon(got) === canon(smi), `RDKit V3000 读入：${name}`, `${got}（应为 ${canon(smi)}）`);
}
// a hand-written V3000 with a continued line and an abbreviation S-group
const SUP = `乙酸乙酯（缩写 CO2Et）
  test

  0  0  0     0  0            999 V3000
M  V30 BEGIN CTAB
M  V30 COUNTS 5 4 1 0 0
M  V30 BEGIN ATOM
M  V30 1 C -1.299 0.75 0 0
M  V30 2 C 0 0 0 0
M  V30 3 O 0 -1.5 0 0
M  V30 4 O 1.299 0.75 0 0
M  V30 5 C 2.598 0 0 0
M  V30 END ATOM
M  V30 BEGIN BOND
M  V30 1 1 1 2
M  V30 2 2 2 3
M  V30 3 1 2 4
M  V30 4 1 4 5
M  V30 END BOND
M  V30 BEGIN SGROUP
M  V30 1 SUP 0 ATOMS=(4 2 3 4 5) XBONDS=(1 1) -
M  V30 LABEL=CO2Et
M  V30 END SGROUP
M  V30 END CTAB
M  END
> <CAS>
141-78-6

$$$$
`;
{
  let info = '';
  try {
    // Preserve the original fixture. Its connection table is methyl acetate,
    // despite the ethyl abbreviation. It must never acquire another carbon.
    const original = parseChemText(SUP).mols[0];
    const source = new Doc(); addMolToDoc(source, original, {});
    check(original.atoms.length===5 && original.expandedSup===1 && canon(identifiers(source)?.smiles)===canon('CC(=O)OC'),
      'V3000 缩写与连接表不符时保留原图');
    const ethyl = SUP.replace('COUNTS 5 4','COUNTS 6 5')
      .replace('M  V30 END ATOM','M  V30 6 C 3.897 0.75 0 0\nM  V30 END ATOM')
      .replace('M  V30 END BOND','M  V30 5 1 5 6\nM  V30 END BOND')
      .replace('ATOMS=(4 2 3 4 5)','ATOMS=(5 2 3 4 5 6)');
    const p = parseChemText(ethyl);
    const m = p.mols[0];
    const lab = m.atoms.find((a) => a.label);
    if (m.atoms.length !== 2) info = `原子数 ${m.atoms.length}`;
    else if (!lab || lab.label !== 'CO2Et') info = '缩写未保留';
    else if (m.name !== '乙酸乙酯（缩写 CO2Et）' || JSON.stringify(m.props) !== JSON.stringify([['CAS', '141-78-6']])) info = '记录名或数据字段不符';
    else {
      const d = new Doc(); addMolToDoc(d, m, {});
      const s = identifiers(d)?.smiles;
      if (canon(s) !== canon('CCOC(C)=O')) info = '展开后为 ' + s;
    }
  } catch (e) { info = '读取失败：' + e.message; }
  check(!info, 'V3000 续行与缩写 S-group（SUP）', info);
}

// ---- 2b. what the format can say but this program cannot hold: never silently
// changed (1.0.16 review V3000-01 / V3000-02)
{
  const v3 = (smi) => { const m = RD.get_mol(smi); m.set_new_coords(); const t = m.get_v3Kmolblock(); m.delete(); return t; };
  const v2 = (smi) => { const m = RD.get_mol(smi); m.set_new_coords(); const t = m.get_molblock(); m.delete(); return t; };
  // enhanced stereo: AND / OR groups are noted, with the atoms concerned
  for (const [smi, kind, label] of [['C[C@H](F)[C@H](Cl)Br |&1:1,3|', 'and', 'AND'], ['C[C@H](F)[C@H](Cl)Br |o1:1,3|', 'or', 'OR']]) {
    const mb = v3(smi);
    let info = '';
    try {
      const m = parseChemText(mb).mols[0];
      const d = new Doc(); const res = addMolToDoc(d, m, {});
      const ck = res.check != null ? d.checks.get(res.check) : null;
      if (!(m.notes || []).includes('stereo-groups')) info = '没有记下';
      else if (m.stereoGroups?.[0]?.kind !== kind) info = '分组类型不对';
      else if (!ck || !ck.items.some((it) => it.kind === 'stereo-groups') || ck.focus.length !== 2) info = '导入检查缺失或没有圈出 2 个手性中心';
    } catch (e) { info = '读取失败：' + e.message; }
    check(!info, `V3000 增强立体 ${label} 分组：导入检查记下，不静默丢弃`, info);
  }
  // absolute stereo group (STEABS) alone: nothing to note
  {
    const mb = v3('C[C@H](F)[C@H](Cl)Br |a:1,3|');
    const m = parseChemText(mb).mols[0];
    check(!(m.notes || []).includes('stereo-groups'), 'V3000 绝对立体分组（STEABS）不产生提示');
  }
  // A directional coordination bond survives, while an unsupported query
  // record is still diagnosed without losing the other SDF records.
  {
    let msg = '';
    const coordination = v3('N->[Cu]'), mol = parseChemText(coordination).mols[0], bond = mol.bonds[0];
    check(bond.order === 9 && mol.atoms[bond.a].el === 'N' && mol.atoms[bond.b].el === 'Cu', 'V3000 配位键保留供体与受体');
    const query = coordination.replace(/(M  V30 1 )9( 1 2)/, '$18$2');
    const sdf = query.replace(/\n$/, '') + '\n$$$$\n' + v3('CCO').replace(/^[^\n]*/, 'ethanol').replace(/\n$/, '') + '\n$$$$\n';
    let r = null; try { r = parseChemText(sdf); } catch (e) { msg = e.message; }
    check(r && r.mols.length === 1 && r.mols[0].name === 'ethanol' && r.skipped.length === 1 && /查询键/.test(r.skipped[0].reason), 'SDF 中不能读入的记录单独跳过并说明原因，其余照常读入', r ? JSON.stringify(r.skipped) : msg);
  }
  // query bond types in V2000 too
  {
    const mb = v2('CC').replace(/^(\s+1\s+2\s+)1(\s+0)/m, '$18$2');
    let msg = '';
    try { parseChemText(mb); } catch (e) { msg = e.message; }
    check(/任意键/.test(msg), 'V2000 查询键（键型 8）明确拒绝', msg || '被读入了');
  }
  // R-group definitions are refused
  {
    const rg = `
  test

  0  0  0     0  0            999 V3000
M  V30 BEGIN CTAB
M  V30 COUNTS 2 1 0 0 0
M  V30 BEGIN ATOM
M  V30 1 C 0 0 0 0
M  V30 2 R# 1.5 0 0 0 RGROUPS=(1 1)
M  V30 END ATOM
M  V30 BEGIN BOND
M  V30 1 1 1 2
M  V30 END BOND
M  V30 END CTAB
M  V30 BEGIN RGROUP 1
M  V30 BEGIN CTAB
M  V30 COUNTS 1 0 0 0 0
M  V30 BEGIN ATOM
M  V30 1 O 0 0 0 0 ATTCHPT=1
M  V30 END ATOM
M  V30 END CTAB
M  V30 END RGROUP
M  END
`;
    let msg = '';
    try { parseChemText(rg); } catch (e) { msg = e.message; }
    check(/R 基团定义/.test(msg), 'V3000 R 基团定义明确拒绝，不把成员原子并进主结构', msg || '被读入了');
  }
  // valences written in the file (VAL= / vvv) keep the hydrogen counts
  for (const smi of ['[PH]', '[Si]', '[Ge]', '[SiH2]', '[CH3]', '[Fe]', 'C[N+](C)(C)C', 'CS(C)(=O)=O', 'F[P-](F)(F)(F)(F)F', '[NH4+]', '[O-][Cl+3]([O-])([O-])[O-]', 'C[Se]C', '[BH4-]', 'C[S+](C)C', '[CH2]C(=O)O']) {
    const want = canon(smi);
    for (const [fmt, mb] of [['V3000', v3(smi)], ['V2000', v2(smi)]]) {
      let got = '';
      try {
        const m = parseChemText(mb).mols[0];
        const d = new Doc(); addMolToDoc(d, m, {});
        got = canon(identifiers(d)?.smiles || '') || '';
      } catch (e) { got = '读取失败：' + e.message; }
      check(got === want, `${fmt} 读入保持氢数：${smi}`, `${got}（应为 ${want}）`);
    }
  }
}

// ---- 2c. 1.0.17 review: valences written only where they belong, SD record
// numbers, files of other kinds, the stereo-group notice's scope
{
  const v2 = (smi) => { const m = RD.get_mol(smi); m.set_new_coords(); const t = m.get_molblock(); m.delete(); return t; };
  const v3 = (smi) => { const m = RD.get_mol(smi); m.set_new_coords(); const t = m.get_v3Kmolblock(); m.delete(); return t; };
  const docOf = (text) => { const d = new Doc(); for (const m of parseChemText(text).mols) addMolToDoc(d, m, {}); return d; };
  // part of a molecule: the atoms at the cut get no valence (they are capped
  // with hydrogens by the reader, as before), not turned into radicals
  for (const [smi, pick, want] of [['CCO', [1, 2], 'CO'], ['c1ccccc1C(=O)O', [0, 1, 2, 3, 4, 5], 'c1ccccc1'], ['CN1CCCC1', [1, 2, 3, 4, 5], 'C1CCNC1']]) {
    const d = docOf(v2(smi));
    const ids = [...d.atoms.keys()];
    const sel = pick.map((i) => ids[i]);
    const got = identifiers(d, sel)?.smiles || '';
    const mb = docToMolfile(d, sel).molblock;
    const vvv = mb.split('\n').filter((l) => /^\s+-?\d+\.\d{4}\s+-?\d+\.\d{4}/.test(l)).some((l) => l.slice(48, 51).trim() !== '0');
    check(canon(got) === canon(want) && !vvv, `选中一部分导出：切口处的原子不写价态（${smi} → ${want}）`, `${got}${vvv ? '，写了价态' : ''}`);
  }
  // a hand-set hydrogen count above the usual one keeps its number on reading back
  for (const [el, nb, hc] of [['P', 0, 4], ['P', 1, 3], ['S', 1, 2], ['Sn', 0, 4], ['Pb', 0, 2]]) {
    const d = new Doc();
    const a = d.addAtom(0, 0, { el, charge: 0, iso: 0, rad: 0 }); a.hc = hc;
    for (let i = 0; i < nb; i++) { const c = d.addAtom(20, 0, { el: 'C', charge: 0, iso: 0, rad: 0 }); d.addBond(a.id, c.id, { order: 1 }); }
    const mb = docToMolfile(d).molblock;
    const d2 = docOf(mb);
    const m = RD.get_mol(mb); const rd = m ? m.get_smiles() : ''; m?.delete();
    const own = identifiers(d2)?.smiles || '';
    const want = canon(`[${el}H${hc > 1 ? hc : ''}]${'C'.repeat(nb)}`.replace(/\[(\w+)H\]/, '[$1H]'));
    check(canon(rd) === want && canon(own) === want, `指定氢数 ${el}${nb ? '–C' : ''} H${hc}：RDKit 与本程序读回一致`, `RDKit ${rd}，本程序 ${own}（应为 ${want}）`);
  }
  // elements with no valence data here: no hydrogens are added, and readers are told
  for (const smi of ['[Pb]', '[Bi]', '[Ca]', '[In]', '[Tl+]', '[SnH4]', 'C[Pb](C)(C)C']) {
    let got = '';
    try { got = identifiers(docOf(v3(smi)))?.smiles || ''; } catch (e) { got = e.message; }
    check(canon(got) === canon(smi), `价态读写：${smi}`, got);
  }
  // ordinary molecules gain no valence fields
  {
    const plain = ['c1ccccc1', 'c1ccncc1', '[NH4+]', 'CS(C)=O', 'C[N+](=O)[O-]', 'c1cc[nH]c1', 'OP(O)(O)=O'];
    const withVal = plain.filter((smi) => docToMolfile(docOf(v2(smi))).molblock.split('\n').some((l) => /^\s+-?\d+\.\d{4}/.test(l) && l.slice(48, 51).trim() !== '0'));
    check(!withVal.length, '普通结构不写价态', withVal.join(' '));
    // 1.0.38 retains an input's explicit zero valence on an isolated atom.
    // Keep the original sodium control: only that atom gets the source's
    // VAL=0 marker, and the whole chemical identity must remain unchanged.
    const salt = 'CC(=O)[O-].[Na+]', written = docToMolfile(docOf(v2(salt))).molblock;
    const zeroRows = written.split('\n').filter(l => /^\s+-?\d+\.\d{4}/.test(l) && l.slice(48,51).trim() !== '0');
    check(canon(written) === canon(salt) && zeroRows.length === 1 && zeroRows[0].slice(31,34).trim() === 'Na' && zeroRows[0].slice(48,51).trim() === '15', '孤立 Na 保留输入的零价态，不改变结构');
  }
  // a skipped record is named by its place in the file (records without a
  // structure count too)
  {
    const query = v3('N->[Cu]').replace(/(M  V30 1 )9( 1 2)/, '$18$2');
    const sdf = v2('CCO').replace(/\n$/, '') + '\n$$$$\n\n> <NOTE>\nonly data\n\n$$$$\n' + query.replace(/\n$/, '') + '\n$$$$\n' + v2('CCN').replace(/\n$/, '') + '\n$$$$\n';
    const r = parseChemText(sdf);
    // IMPORT-28-01 now reports the nonempty data-only record as having no
    // readable structure, rather than silently dropping it. Both original
    // valid molecules and the original file positions must be retained.
    check(r.mols.length === 2 && r.skipped.length === 2 && r.skipped[0].n === 2 && r.skipped[1].n === 3 && r.skipped.every(x=>x.reason), 'SDF 跳过的记录按文件里的位置编号', JSON.stringify(r.skipped));
  }
  // 1.0.35: invalid references reject that complete record; the next valid
  // SDF record remains available and the original failing index is reported.
  {
    const mb = v2('CCO').replace('M  END', 'M  STY  1   1 SUP\nM  SAL   1  2   2   9\nM  SMT   1 Et\nM  END');
    let info = '';
    try { const r = parseChemText(mb + '$$$$\n' + v2('CCN') + '$$$$\n'); if (r.mols.length !== 1 || r.skipped.length !== 1 || r.skipped[0].n !== 1 || !/SAL/.test(r.skipped[0].reason)) info = `读入 ${r.mols.length} 条：${JSON.stringify(r.skipped)}`; } catch (e) { info = e.message; }
    check(!info, '缩写 S-group 引用不存在的原子：拒绝该记录，保留有效后续记录及错误编号', info);
  }
  // Never read just the first component of a container.
  for (const [label, text] of [['Rgfile', '$MDL  REV  1\n$MOL\n$HDR\n\n\n\n$END HDR\n$CTAB\n' + v2('C[*:1]').split('\n').slice(3).join('\n') + '$END CTAB\n$RGP\n  1\n$CTAB\n' + v2('C').split('\n').slice(3).join('\n') + '$END CTAB\n$END RGP\n$END MOL\n'], ['RXN', '$RXN\n\n      RDKit\n\n  1  1\n$MOL\n' + v2('CC=O') + '$MOL\n' + v2('CCO')]]) {
    if (label === 'RXN') {
      const rx = parseChemText(text);
      check(rx.kind === 'rxn' && rx.reaction.reactants.length === 1 && rx.reaction.products.length === 1 && !rx.mols.length, 'RXN 作为完整反应读取');
      continue;
    }
    let msg = '';
    try { parseChemText(text); } catch (e) { msg = e.message; }
    check(/R 基团查询文件|反应文件/.test(msg), `${label} 明确拒绝，不只读第一个结构`, msg || '被读入了');
  }
  // the stereo-group notice: only while a stereocentre of the group and its
  // wedge are in what is written
  {
    const d = docOf(v3('C[C@H](F)[C@H](Cl)Br |&1:1,3|'));
    // Earlier native documents kept only the warning, without group members.
    // They still need the output warning; new imports retain membership.
    const all = { atoms: new Set(d.atoms.keys()), bonds: new Set(d.bonds.keys()) };
    check(openStereoGroupChecks(d, all) === 0, '保留的立体分组无需丢失提示');
    for (const c of d.checks.values()) for (const item of c.items) delete item.retained;
    for (const a of d.atoms.values()) delete a.mdlRelative;
    const ids = [...d.atoms.keys()];
    const part = new Set([ids[4], ids[5]]); // Cl, Br: no stereocentre
    const pOnly = { atoms: part, bonds: new Set(d.bondsWithin(part).map((b) => b.id)) };
    const before = openStereoGroupChecks(d, all), partN = openStereoGroupChecks(d, pOnly);
    for (const b of d.bonds.values()) b.stereo = '';
    const noWedge = openStereoGroupChecks(d, all);
    check(before === 1 && partN === 0 && noWedge === 0, '立体分组提醒：只在写出的部分含该组手性中心及其楔键时出现', `整体 ${before}，不含手性中心的部分 ${partN}，去掉楔键后 ${noWedge}`);
  }
}

// ---- 2d. a double bond of unknown cis / trans (V2000 stereo 3, V3000
// CFG=2) stays unknown: not E from the coordinates (1.0.18 review)
{
  const v2 = (smi) => { const m = RD.get_mol(smi); m.set_new_coords(); const t = m.get_molblock(); m.delete(); return t; };
  const v3 = (smi) => { const m = RD.get_mol(smi); m.set_new_coords(); const t = m.get_v3Kmolblock(); m.delete(); return t; };
  const docOf = (text) => { const d = new Doc(); for (const m of parseChemText(text).mols) addMolToDoc(d, m, {}); return d; };
  const rd = (mb) => { const m = RD.get_mol(mb); const s = m ? m.get_smiles() : ''; m?.delete(); return s; };
  for (const [label, text, want] of [['V2000 未定', v2('CC=CC'), 'CC=CC'], ['V3000 未定', v3('CC=CC'), 'CC=CC'], ['V2000 E', v2('C/C=C/C'), 'C/C=C/C'], ['V2000 Z', v2('C/C=C\\C'), 'C/C=C\\C'], ['V3000 Z', v3('C/C=C\\C'), 'C/C=C\\C']]) {
    let info = '';
    try {
      const d = docOf(text);
      const mb = docToMolfile(d).molblock;
      const back = docOf(mb);
      const viaDoc = Doc.fromJSON(JSON.parse(JSON.stringify(back.toJSON())));
      const got = [rd(mb), identifiers(d)?.smiles, identifiers(viaDoc)?.smiles].map((x) => canon(x || ''));
      if (got.some((x) => x !== canon(want))) info = got.join(' / ');
    } catch (e) { info = e.message; }
    check(!info, `双键顺反状态读写保持：${label}`, info);
  }
  // written back as the file had it
  {
    const d = docOf(v2('CC=CC'));
    const l2 = docToMolfile(d).molblock.split('\n').find((l) => /^\s+\d+\s+\d+\s+2\s/.test(l)) || '';
    const big = new Doc(); for (const m of parseChemText(v3('CC=CC')).mols) addMolToDoc(big, m, {});
    const { writeMolfileV3000 } = await mod('molfile.js');
    const { buildGraph } = await mod('io.js');
    const l3 = writeMolfileV3000(buildGraph(big), { bondLength: 14.4 }).split('\n').find((l) => / 2 \d+ \d+/.test(l) && /V30 \d+ 2 /.test(l)) || '';
    check(/\s3$/.test(l2.trimEnd().slice(0, 12)) && /CFG=2/.test(l3), '未定顺反双键写回 V2000 立体位 3、V3000 CFG=2', `${l2} | ${l3}`);
    check((makeCdxml(d, null).match(/Order="2"[^>]*Display="Wavy"|Display="Wavy"[^>]*Order="2"/g) || []).length === 1, 'CDXML 写成 ChemDraw 的交叉双键（双键 Display="Wavy"）');
    const e = docOf(v2('C/C=C/C'));
    check(structureKey(d, d.atoms.keys()) !== structureKey(e, e.atoms.keys()), '结构指纹区分未定顺反与 E');
  }
  // SMILES without a cis / trans for a bond: crossed, also next to one that has one
  for (const [smi, want] of [['CC=CC', 'CC=CC'], ['C/C=C/C=CC', 'CC=C/C=C/C'], ['OC(=O)C=CC(=O)O', 'O=C(O)C=CC(=O)O'], ['CC(C)=CC', 'CC=C(C)C'], ['C1CCC=CC1', 'C1=CCCCC1']]) {
    const m = smilesToMol(smi);
    const d = new Doc(); addMolToDoc(d, m, {});
    const got = identifiers(d)?.smiles || '';
    check(canon(got) === canon(want), `SMILES 读入后顺反不被坐标补出：${smi}`, got);
  }
  // 1.0.20 (CHEM-19-01): an unknown cis / trans stays unknown in every ring,
  // conjugated ones included ([12]annulene, cyclooctatetraene from V2000 /
  // V3000 with stereo 3 / CFG=2); only the drawing of a conjugated ring of 8+
  // atoms is the usual one (no crossed lines in porphyrins and annulenes)
  const { buildScene } = await mod('render.js');
  const crossedDrawn = (d) => { const sc = buildScene(d); return [...d.bonds.values()].filter((b) => sc.bondGeom.get(b.id)?.double?.crossed).length; };
  const porphine = 'c1cc2cc3ccc(cc4ccc(cc5ccc(cc1n2)[nH]5)n4)[nH]3';
  const ringCases = [
    ['[12]轮烯（V2000，立体位 3）', () => parseChemText(v2('C1=CC=CC=CC=CC=CC=C1')).mols[0], 'C1=CC=CC=CC=CC=CC=C1', 0],
    ['[12]轮烯（V3000，CFG=2）', () => parseChemText(v3('C1=CC=CC=CC=CC=CC=C1')).mols[0], 'C1=CC=CC=CC=CC=CC=C1', 0],
    ['环辛四烯（V2000）', () => parseChemText(v2('C1=CC=CC=CC=C1')).mols[0], 'C1=CC=CC=CC=C1', 0],
    ['环辛四烯（V3000）', () => parseChemText(v3('C1=CC=CC=CC=C1')).mols[0], 'C1=CC=CC=CC=C1', 0],
    ['环辛四烯（SMILES）', () => smilesToMol('C1=CC=CC=CC=C1'), 'C1=CC=CC=CC=C1', 0],
    ['卟吩（SMILES）', () => smilesToMol(porphine), porphine, 0],
    ['卟吩（RDKit V2000）', () => parseChemText(v2(porphine)).mols[0], porphine, 0],
    ['环辛烯（未定顺反，SMILES）', () => smilesToMol('C1CCCC=CCC1'), 'C1=CCCCCCC1', 1],
    ['十二元内酯中的孤立双键', () => smilesToMol('O=C1CCCC=CCCCCCO1'), 'O=C1CCCC=CCCCCCO1', 1],
    ['已指定 Z 的环辛烯（对照）', () => smilesToMol('C1CCC/C=C\\CCC1'), 'C1CCC/C=C\\CCC1', 0],
  ];
  for (const [label, get, want, wantCrossed] of ringCases) {
    let got = '', drawn = -1, info = '';
    try {
      const d = new Doc(); addMolToDoc(d, get(), {});
      // read, written to MOL and read back, then the identifiers
      const back = new Doc(); for (const m of parseChemText(docToMolfile(d).molblock).mols) addMolToDoc(back, m, {});
      got = identifiers(back)?.smiles || '';
      drawn = crossedDrawn(d);
    } catch (e) { info = e.message; }
    check(canon(got) === canon(want), `环中未定顺反读写后不补出 E/Z：${label}`, info || `${got}（应为 ${canon(want)}）`);
    check(drawn === wantCrossed, `交叉画法只用于顺反有意义处：${label}`, info || `画成交叉 ${drawn} 根（应为 ${wantCrossed}）`);
  }
  {
    // stereo 3 on a benzene bond in a file: kept as the file has it (written back)
    const lines = v2('c1ccccc1').split('\n');
    const i = lines.findIndex((l) => /^\s+\d+\s+\d+\s+2\s/.test(l));
    lines[i] = lines[i].slice(0, 9) + '  3' + lines[i].slice(12);
    const d = new Doc(); addMolToDoc(d, parseChemText(lines.join('\n')).mols[0], {});
    const out = docToMolfile(d).molblock.split('\n').filter((l) => /^\s+\d+\s+\d+\s+2\s+3/.test(l)).length;
    check(out === 1 && canon(identifiers(d)?.smiles || '') === canon('c1ccccc1'), '文件里六元环双键的立体位 3 原样写回，结构不变', `写回 ${out} 根`);
    check(crossedDrawn(d) === 0, '六元环里顺反未定的双键照常画（只能是顺式）');
  }
  {
    // porphine with a metal bonded to the four N: the meso bonds now also lie
    // in 6-membered chelate rings, still drawn plain; a ring N labelled NMe too
    const d = new Doc(); addMolToDoc(d, smilesToMol(porphine), {});
    const ns = [...d.atoms.values()].filter((a) => a.el === 'N');
    // (RDKit 2026 leaves these bonds unmarked; files written earlier mark them)
    const near = (id, el) => [...d.bonds.values()].filter((b) => b.a === id || b.b === id).map((b) => d.atoms.get(b.a === id ? b.b : b.a)).filter((a) => !el || a.el === el);
    const meso = (id) => !near(id, 'N').length && near(id).length === 2 && near(id).every((a) => near(a.id, 'N').length);
    for (const b of d.bonds.values()) if (b.order === 2 && (meso(b.a) || meso(b.b))) b.stereo = 'either';
    d.touch();
    const cx = ns.reduce((t, a) => t + a.x, 0) / 4, cy = ns.reduce((t, a) => t + a.y, 0) / 4;
    const zn = d.addAtom(cx, cy, { el: 'Zn' });
    for (const n of ns) { d.addBond(n.id, zn.id, { order: 1 }); n.hc = 0; }
    const either = [...d.bonds.values()].filter((b) => b.stereo === 'either').length;
    check(either > 0 && crossedDrawn(d) === 0, '卟吩加金属后（螯合六元环）顺反未定的键仍照常画', `未定 ${either} 根，画成交叉 ${crossedDrawn(d)} 根`);
    const e = new Doc(); addMolToDoc(e, smilesToMol(porphine), {});
    const nh = [...e.atoms.values()].find((a) => a.el === 'N' && e.neighbors(a.id).length === 2);
    applyLabel(e, nh, 'NMe');
    check(crossedDrawn(e) === 0, '环里的 N 写成 NMe 标签时共轭判断不变', `画成交叉 ${crossedDrawn(e)} 根`);
  }
  for (const [smi, want] of [['C[C@H](F)/C=C/C=CC |&1:1|', 'CC=C/C=C/[C@H](C)F'], ['C[C@H](F)/C=C/C=CC |o1:1|', 'CC=C/C=C/[C@H](C)F'], ['C[C@H](F)C=CC |&1:1|', 'CC=C[C@H](C)F']]) {
    let got = '', info = '';
    try {
      const d = new Doc(); addMolToDoc(d, smilesToMol(smi), {});
      const id = identifiers(d);
      if (id.smiles || !id.relativeStereo) throw Error('普通 SMILES 错误地给出了绝对构型');
      const mb = docToMolfile(d, null, {version:'V3000'}).molblock;
      if (!mb.includes(smi.includes('o1:') ? 'STEREL' : 'STERAC')) throw Error('立体分组丢失');
      got = canon(mb);
    } catch (e) { info = e.message; }
    check(canon(got) === canon(want), `带增强立体的 CXSMILES 中未定顺反的双键：${smi}`, info || `${got}（应为 ${want}）`);
  }
}

// ---- 3. a drawing that only passes 999 atoms once its abbreviations are expanded
// (50 ten-carbon chains with Ph / OMe labels, kept as one record; one P
// written PH4, which needs explicit hydrogens in the file)
{
  const d = new Doc();
  for (let f = 0; f < 50; f++) {
    const res = addMolToDoc(d, smilesToMol('CCCCCCCCCC'), { record: false, center: { x: (f % 10) * 200, y: Math.floor(f / 10) * 120 } });
    res.atoms.forEach((id, i) => {
      if (i % 2) return;
      const a = d.atoms.get(id);
      const s = d.addAtom(a.x + 5, a.y - 12, { el: 'C' });
      d.addBond(a.id, s.id, { order: 1 });
      applyLabel(d, s, i % 4 ? 'Ph' : 'OMe');
    });
    if (f === 49) {
      const last = d.atoms.get(res.atoms[res.atoms.length - 1]);
      const ph = d.addAtom(last.x + 14, last.y, { el: 'P' });
      d.addBond(last.id, ph.id, { order: 1 });
      applyLabel(d, ph, 'PH4');
    }
  }
  const rec = d.addRecord('大结构', [['编号', 'V3K-1']]);
  for (const a of d.atoms.values()) a.rec = rec.id;
  const drawn = d.atoms.size;
  const { molblock, graph: g } = docToMolfile(d);
  const head = molblock.split('\n')[3];
  check(drawn < 999 && g.atoms.length > 999 && head.includes('V3000'), `画布 ${drawn} 个原子、展开缩写后 ${g.atoms.length} 个：写成 V3000`, head);
  check(/^M {2}V30 \d+ H /m.test(molblock), '需要的显式氢已写入（PH4 标签）');
  const want = identifiers(d)?.smiles;
  check(!!want && canon(want) != null, '展开后的结构可由 RDKit 处理（对照基准）');
  for (const [fmt, text] of [['MOL', makeMol(d, null)], ['SDF', makeSdf(d, null)]]) {
    let info = '';
    try {
      if (!/V3000/.test(text.split('\n')[3] || '')) throw new Error('不是 V3000');
      const p = parseChemText(text);
      const d2 = new Doc();
      for (const m of p.mols) addMolToDoc(d2, m, {});
      const got = identifiers(d2)?.smiles;
      if (!want || canon(got) == null || canon(got) !== canon(want)) info = '结构不一致';
      else if (p.mols[0].name !== '大结构') info = '记录名不符';
      else if (fmt === 'SDF' && JSON.stringify(p.mols[0].props) !== JSON.stringify([['编号', 'V3K-1']])) info = '数据字段不符';
    } catch (e) { info = e.message; }
    check(!info, `大结构经 ${fmt} 导出再导入结构一致`, info);
  }
  // SDF decides per record: a small record next to it stays V2000
  const small = addMolToDoc(d, smilesToMol('CCO'), { center: { x: 0, y: 2000 }, record: false });
  const r2 = d.addRecord('乙醇', []);
  for (const id of small.atoms) d.atoms.get(id).rec = r2.id;
  const sdf = makeSdf(d, null);
  const heads = sdf.split('$$$$\n').filter((t) => t.trim()).map((t) => (t.split('\n')[3] || '').trim().slice(-5));
  check(JSON.stringify(heads) === JSON.stringify(['V3000', 'V2000']), 'SDF 逐记录选择格式：大记录 V3000，小记录 V2000', heads.join(','));
  const back = parseChemText(sdf).mols;
  check(back.length === 2 && back[1].name === '乙醇' && back[1].atoms.length === 3, '两种格式混合的 SDF 读回两条记录');
}

// ---- 4. size guard: structures too deep for RDKit are not handed to it, and
// RDKit keeps working afterwards
{
  const RDK = await mod('rdkit.js');
  const deep = writeMolfile(graph(1200, 1199), { bondLength: BL });
  check(RDK.tooLarge(deep) && RDK.canonicalSmiles(deep) === null, '1200 原子长链：判为过大，不交给 RDKit');
  check(RDK.rdkitReady() && RDK.canonicalSmiles('c1ccccc1O') === 'Oc1ccccc1', '之后 RDKit 仍可用');
  const tree = writeMolfile(shallow('tree'), { bondLength: BL });
  check(!RDK.tooLarge(tree), '1500 原子树状结构：不判为过大');
  check(RDK.tooLarge('C'.repeat(500)) && !RDK.tooLarge('C'.repeat(300)), 'SMILES 长链按链长判断');
}

console.log(`${total} 项检查：通过 ${total - bad}，失败 ${bad}`);
process.exit(bad ? 1 : 0);
