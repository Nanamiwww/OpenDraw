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
// Check the actual placed templates, not just the SMILES in the index.
// ChEBI:17191 and 16857 are independent checks on the two beta centers.
{
  const { identifiers } = await mod('io.js');
  const keys = new Map([['Ile','AGPKZVBTJJNPAG-WHFBIAKZSA-N'], ['Thr','AYFVYJQAPQTCCC-GBXIJSLDSA-N']]);
  const entries = TEMPLATE_GROUPS.find(g => g.id === 'bio').items;
  for (const code of 'Gly Ala Arg Asn Asp Cys Gln Glu His Ile Leu Lys Met Phe Pro Ser Thr Trp Tyr Val'.split(' ')) {
    const t = entries.find(t => t.kw.includes(code));
    if (!t) throw Error('Amino acid search: ' + code);
    const placed = new Doc(), bl = placed.style.bondLength;
    L.mergeTemplate(placed, t, L.tplOnEmpty(t, {x:0,y:0}, bl), {}, {bondLength:bl});
    const {key} = identifiers(placed);
    if (!key || key !== identifiers(fromSmiles(t.smiles)).key || (keys.has(code) && keys.get(code) !== key))
      throw Error('Amino acid stereochemistry: ' + code + ' ' + key);
  }
}
// Two double bonds at one atom of a saved structure are its own: a sulfonyl
// group, an azide and an allene keep them, alone and on a carbon of the page.
{
  const { identifiers } = await mod('io.js'), smiles = (d) => identifiers(d).smiles;
  for (const [smi, at, on] of [['CS(=O)(=O)c1ccccc1', 0, 'CCS(=O)(=O)c1ccccc1'], ['CS(=O)(=O)NC', 0, 'CCS(=O)(=O)NC'], ['CN=[N+]=[N-]', 0, 'CCN=[N+]=[N-]'], ['CN=C=O', 0, 'CCN=C=O'], ['CC=C=CC', 0, 'CCC=C=CC']]) {
    const s = fromSmiles(smi), t = ut.templateFromAtoms(s, [...s.atoms.keys()], [...s.atoms.keys()][at], smi), place = t.atoms.map((a) => ({ x: a.x * 14.4, y: a.y * 14.4 }));
    const alone = new Doc(); L.mergeTemplate(alone, t, place, {}, { bondLength: 14.4 });
    const d = new Doc(), c = d.addAtom(place[0].x - 14.4, place[0].y), r = L.mergeTemplate(d, t, place, {}, { bondLength: 14.4 }); d.addBond(c.id, r.map[0], { order: 1 });
    if (smiles(alone) !== smiles(s) || smiles(d) !== smiles(fromSmiles(on))) { console.log(`自存模板的双键丢失：${smi} → ${smiles(alone)}，${smiles(d)}`); process.exit(1); }
  }
}
// A saved structure comes back with its own abbreviations, lone pairs, colours
// and ring circles, also after it went through the browser's storage.
{
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const { nicknameFromAtoms, saveNickname } = await mod('nicknames.js');
  const { applyLabel } = await mod('io.js');
  const { summarize, formulaText } = await mod('chem.js');
  const azide = fromSmiles('COCCOCCN=[N+]=[N-]'), chain = [...azide.atoms.keys()];
  saveNickname('Lnk', nicknameFromAtoms(azide, new Set(chain), chain[0]));
  const d = fromSmiles('Cc1ccccc1O'), atoms = [...d.atoms.values()], oxygen = atoms.find((a) => a.el === 'O');
  applyLabel(d, atoms[0], 'Lnk');
  oxygen.lp = 2; oxygen.color = '#c62828';
  const ring = atoms.slice(1, 7).map((a) => a.id), bond = d.bondBetween(ring[0], ring[1]);
  bond.hl = '#ffe39a';
  d.addGraphic('ring', { atoms: ring, circle: true });
  d.touch();
  const facts = (x) => {
    const at = [...x.atoms.values()], g = [...x.graphics.values()];
    return [formulaText(summarize(x, new Set(x.atoms.keys())).total), at.filter((a) => a.nick).length, at.filter((a) => a.lp === 2 && a.color === '#c62828').length,
      [...x.bonds.values()].filter((b) => b.hl === '#ffe39a').length, g.filter((r) => r.circle && r.atoms.length === 6).length].join(' ');
  };
  const want = facts(d);
  ut.addUserTemplate(ut.templateFromAtoms(d, [...d.atoms.keys()], ring[2], '连接臂'));
  const [tpl] = ut.loadUserTemplates(), e = new Doc(), place = tpl.atoms.map((a) => ({ x: a.x * 14.4, y: a.y * 14.4 }));
  L.mergeTemplate(e, tpl, place, {}, { bondLength: 14.4 });
  if (facts(e) !== want || !want.startsWith('C11H15N3O3 1 1 1 1')) { console.log(`自存模板丢失内容：${want} → ${facts(e)}`); process.exit(1); }
  // placed on itself it changes nothing, and a label of another meaning is not merged
  L.mergeTemplate(e, tpl, place, {}, { bondLength: 14.4 });
  const own = [...e.atoms.values()].find((a) => a.nick), same = tpl.atoms.find((a) => a.nick);
  if (facts(e) !== want || L.tplAtomFits(same, { ...own, nick: { ...own.nick, atoms: own.nick.atoms.slice(1), bonds: [] } })) { console.log('自存模板重叠放置有误：' + facts(e)); process.exit(1); }
}
console.log(`${builtin.length} 个内置模板、${saved.length} 个自存模板，${n} 次单击键（稠合 ${fused}，连到键端 ${n - fused}）：丢失原子设置 ${bad.length} 次`);
if (bad.length) { console.log(bad.slice(0, 40).join('\n')); process.exit(1); }
