// node tools/test_template_atoms.mjs
//
// Regression test for clicking a template onto a bond (layout.js, tplOnBond /
// mergeTemplate): the template is fused through one of its ring edges, or, when
// no edge fits, attached to the nearer end of the bond. Either way nothing the
// template's atoms carry may be lost: heteroatoms and labels of the built-in
// templates, and the radical, explicit H count, isotope and charge of saved
// templates. Atoms of the host keep theirs too. Exit code 1 on any loss.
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
const { smilesToMol, addMolToDoc } = await mod('io.js');
const L = await mod('layout.js');
const { v } = await mod('util.js');
const ut = await mod('usertemplates.js');
const { TEMPLATE_GROUPS } = await mod('templates.js');

const fromSmiles = (smi) => { const d = new Doc(); addMolToDoc(d, smilesToMol(smi), {}); return d; };
// everything about an atom that fusing must not drop
const tag = (a) => [(a.el || 'C') !== 'C' ? a.el : '', a.label ? 'label ' + a.label : '', a.rad ? 'rad' + a.rad : '',
  a.hc != null ? 'hc' + a.hc : '', a.iso ? 'iso' + a.iso : '', a.charge ? 'q' + a.charge : ''].filter(Boolean).join(',');

// saved templates: a ring whose first carbon (or nitrogen) carries a setting
const saved = [
  ['环丙基自由基', 'C1CC1', (a) => { a.rad = 1; }],
  ['卡宾环', 'C1CC1', (a) => { a.rad = 2; }],
  ['环戊基自由基', 'C1CCCC1', (a) => { a.rad = 1; }],
  ['指定氢数 0', 'C1CCCCC1', (a) => { a.hc = 0; }],
  ['指定氢数 1', 'C1CCCC1', (a) => { a.hc = 1; }],
  ['13C 环己烷', 'C1CCCCC1', (a) => { a.iso = 13; }],
  ['碳负离子环', 'C1CCCC1', (a) => { a.charge = -1; }],
  ['吡咯氮自由基', 'C1=CNC=C1', null],
].map(([name, smi, edit]) => {
  const d = fromSmiles(smi);
  const atoms = [...d.atoms.values()];
  if (edit) edit(atoms.find((a) => a.el === 'C'));
  else { const n = atoms.find((a) => a.el === 'N'); n.rad = 1; n.hc = 0; }
  const ids = atoms.map((a) => a.id);
  return ut.templateFromAtoms(d, ids, ut.defaultAttach(d, ids), name);
});
const builtin = TEMPLATE_GROUPS.flatMap((g) => g.items).filter((t) => t.atoms.some((a) => tag(a)));
const hosts = ['CC', 'c1ccccc1', 'C1CCCCC1', 'c1ccncc1', 'CC(C)(C)c1ccccc1', 'C[CH]C', 'C[13CH2]C'];

let n = 0, fused = 0;
const bad = [];
for (const t of [...builtin, ...saved]) {
  for (const host of hosts) {
    const bondIds = [...fromSmiles(host).bonds.keys()];
    for (const bid of bondIds) {
      const d = fromSmiles(host);
      const bd = d.bonds.get(bid);
      const hostTags = new Map([...d.atoms.values()].map((a) => [a.id, tag(a)]));
      const bl = d.style.bondLength;
      let res;
      const r = t.fuse === false ? null : L.tplOnBond(d, t, bd, bl);
      if (r) {
        fused++;
        res = L.mergeTemplate(d, t, r.pts, r.map, { bondLength: bl, mirror: !!r.mirror });
      } else {
        // as the editor does: attach to the bond's end instead
        const a = d.atoms.get(bd.a);
        const dir = L.freeDirection(d, a.id);
        const pts = L.tplAlongDirection(t, v.add(a, v.mul(dir, bl)), dir, bl, false, { doc: d, from: a.id });
        res = L.mergeTemplate(d, t, pts, {}, { bondLength: bl, mirror: !!pts.mirrored });
        d.addBond(a.id, res.map[t.attach || 0], { order: 1 });
      }
      n++;
      const lost = [];
      // a template atom with a setting may only share an identical atom
      t.atoms.forEach((ta, k) => {
        const got = tag(d.atoms.get(res.map[k]));
        if (tag(ta) && tag(ta) !== got) lost.push(`模板原子 ${k}（${tag(ta)}）变成了 ${got || '普通碳'}`);
      });
      for (const [id, tg] of hostTags) if (tag(d.atoms.get(id)) !== tg) lost.push(`原有原子 ${id}（${tg || '普通碳'}）变成了 ${tag(d.atoms.get(id)) || '普通碳'}`);
      if (lost.length) bad.push(`${t.name} → ${host} 的第 ${bid} 根键（${r ? '稠合' : '连到键端'}）：${lost.join('；')}`);
    }
  }
}
console.log(`${builtin.length} 个内置模板、${saved.length} 个自存模板，${n} 次单击键（稠合 ${fused}，连到键端 ${n - fused}）：丢失原子设置 ${bad.length} 次`);
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); process.exit(1); }
