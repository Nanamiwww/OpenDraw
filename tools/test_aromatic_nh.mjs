// node tools/test_aromatic_nh.mjs [--verbose]
//
// Regression test for reading molfiles written with aromatic bonds (bond type 4):
// such files carry no hydrogen counts, so the reader has to decide which ring N
// bears an H (smiles.js, guessNH). Every structure below is written two ways —
// RDKit's own aromatic molblock, and (for fully conjugated molecules) every ring
// bond between organic atoms set to type 4, as some programs export — and the
// formula read back must equal the original molecule's. Exit code 1 on any miss.
// --verbose also lists imports whose canonical SMILES differs from the input's
// (same formula; mostly an equally valid tautomer, e.g. 2H- → 1H-1,2,3-triazole).
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const require = createRequire(import.meta.url);
const lib = path.join(root, 'frontend/dist/lib');
const mod = (f) => import(pathToFileURL(path.join(root, 'frontend/dist/js', f)).href);
const VERBOSE = process.argv.includes('--verbose');
const RD = await require(path.join(lib, 'RDKit_minimal.js'))({ locateFile: () => path.join(lib, 'RDKit_minimal.wasm') });
(await mod('rdkit.js')).setRDKit(RD);
const { Doc } = await mod('model.js');
const { addMolToDoc, identifiers, parseChemText } = await mod('io.js');
const { summarize, formulaText } = await mod('chem.js');

const hill = (counts) => { const els = Object.keys(counts).filter((e) => counts[e]); const c = counts.C ? ['C', 'H'].filter((e) => counts[e]).concat(els.filter((e) => e !== 'C' && e !== 'H').sort()) : els.sort(); return c.map((e) => e + (counts[e] > 1 ? counts[e] : '')).join(''); };
const refFormula = (smi) => {
  const m = RD.get_mol(smi); const mb = m.add_hs(); m.delete();
  const L = mb.split('\n'); const na = parseInt(L[3].slice(0, 3), 10); const counts = {};
  for (let i = 0; i < na; i++) { const el = L[4 + i].slice(31, 34).trim(); counts[el] = (counts[el] || 0) + 1; }
  return hill(counts);
};
const canon = (smi) => { const m = RD.get_mol(smi); if (!m) return null; const s = m.get_smiles(); m.delete(); return s; };
const ORGANIC = new Set(['C', 'N', 'O', 'S', 'P', 'Se', 'Te', 'B', 'Si']);
const molblock = (smi, allRing) => {
  const m = RD.get_mol(smi);
  let mb = m.get_molblock(JSON.stringify({ kekulize: false }));
  m.delete();
  if (!allRing) return mb;
  const L = mb.split('\n'); const na = parseInt(L[3].slice(0, 3), 10), nb = parseInt(L[3].slice(3, 6), 10);
  const bonds = []; for (let i = 0; i < nb; i++) { const l = L[4 + na + i]; bonds.push([parseInt(l.slice(0, 3), 10) - 1, parseInt(l.slice(3, 6), 10) - 1]); }
  const adj = Array.from({ length: na }, () => []); bonds.forEach(([a, b], k) => { adj[a].push([b, k]); adj[b].push([a, k]); });
  const inRing = (k) => { const [s, t] = bonds[k]; const seen = new Set([s]); const st = [s]; while (st.length) { const u = st.pop(); for (const [w, kk] of adj[u]) { if (kk === k) continue; if (w === t) return true; if (!seen.has(w)) { seen.add(w); st.push(w); } } } return false; };
  const elOf = (i) => L[4 + i].slice(31, 34).trim();
  // A synthetic aromatic bond cannot retain double-bond stereo=3. Keep
  // the original RDKit fixture in the other branch; clear stereo only on
  // the bond deliberately converted here (CTfile aromatic stereo must be 0).
  for (let k = 0; k < nb; k++) if (inRing(k) && ORGANIC.has(elOf(bonds[k][0])) && ORGANIC.has(elOf(bonds[k][1]))) { const i = 4 + na + k; L[i] = L[i].slice(0, 6) + '  4  0' + L[i].slice(12); }
  return L.join('\n');
};

// [name, SMILES, also test the all-ring-bonds style? (no for molecules with saturated rings)]
const CASES = [
  // five-membered
  ['吡咯', 'c1cc[nH]c1'], ['呋喃', 'c1ccoc1'], ['噻吩', 'c1ccsc1'], ['硒吩', 'c1cc[se]c1'],
  ['咪唑', 'c1c[nH]cn1'], ['吡唑', 'c1cn[nH]c1'], ['噁唑', 'c1cocn1'], ['异噁唑', 'c1cnoc1'], ['噻唑', 'c1cscn1'], ['异噻唑', 'c1cnsc1'],
  ['1H-1,2,3-三唑', 'c1c[nH]nn1'], ['2H-1,2,3-三唑', 'c1cn[nH]n1'], ['1H-1,2,4-三唑', 'c1nc[nH]n1'], ['4H-1,2,4-三唑', 'c1nnc[nH]1'],
  ['1H-四唑', 'c1nnn[nH]1'], ['2H-四唑', 'c1nn[nH]n1'], ['1,2,4-噁二唑', 'c1ncon1'], ['1,3,4-噁二唑', 'c1nnco1'], ['呋咱', 'c1cnon1'],
  ['1,2,3-噻二唑', 'c1csnn1'], ['1,3,4-噻二唑', 'c1nncs1'], ['1,2,5-噻二唑', 'c1cnsn1'],
  ['咪唑-2-酮', 'O=c1[nH]cc[nH]1'], ['咪唑-2-硫酮', 'S=c1[nH]cc[nH]1'], ['噁唑-2-酮', 'O=c1[nH]cco1'], ['噻唑-2-硫酮', 'S=c1[nH]ccs1'],
  ['1,2,4-三唑-3-酮', 'O=c1[nH]cn[nH]1'], ['2-氨基噻唑', 'Nc1nccs1'], ['2-氨基咪唑', 'Nc1ncc[nH]1'], ['5-氨基四唑', 'Nc1nn[nH]n1'],
  // six-membered
  ['吡啶', 'c1ccncc1'], ['嘧啶', 'c1cncnc1'], ['吡嗪', 'c1cnccn1'], ['哒嗪', 'c1ccnnc1'], ['1,3,5-三嗪', 'c1ncncn1'],
  ['2-吡啶酮', 'O=c1cccc[nH]1'], ['4-吡啶酮', 'O=c1cc[nH]cc1'], ['尿嘧啶', 'O=c1cc[nH]c(=O)[nH]1'], ['胸腺嘧啶', 'Cc1c[nH]c(=O)[nH]c1=O'],
  ['胞嘧啶', 'Nc1cc[nH]c(=O)n1'], ['2-嘧啶酮', 'O=c1nccc[nH]1'], ['哒嗪-3-酮', 'O=c1cccn[nH]1'], ['2-硫尿嘧啶', 'O=c1cc[nH]c(=S)[nH]1'],
  ['6-氮杂尿嘧啶', 'O=c1cn[nH]c(=O)[nH]1'], ['三聚氰酸', 'O=c1[nH]c(=O)[nH]c(=O)[nH]1'],
  // fused
  ['吲哚', 'c1ccc2[nH]ccc2c1'], ['2H-异吲哚', 'c1ccc2c[nH]cc2c1'], ['吲唑', 'c1ccc2[nH]ncc2c1'], ['苯并咪唑', 'c1ccc2[nH]cnc2c1'],
  ['苯并三唑', 'c1ccc2[nH]nnc2c1'], ['苯并噁唑', 'c1ccc2ocnc2c1'], ['苯并噻唑', 'c1ccc2scnc2c1'], ['BTD', 'c1ccc2nsnc2c1'],
  ['嘌呤', 'c1ncc2[nH]cnc2n1'], ['腺嘌呤', 'Nc1ncnc2[nH]cnc12'], ['鸟嘌呤', 'Nc1nc2[nH]cnc2c(=O)[nH]1'], ['次黄嘌呤', 'O=c1[nH]cnc2[nH]cnc12'],
  ['黄嘌呤', 'O=c1[nH]c(=O)c2[nH]cnc2[nH]1'], ['尿酸', 'O=c1[nH]c(=O)c2[nH]c(=O)[nH]c2[nH]1'], ['咖啡因', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C'],
  ['可可碱', 'Cn1cnc2c1c(=O)[nH]c(=O)n2C'], ['茶碱', 'Cn1c(=O)c2[nH]cnc2n(C)c1=O'], ['别嘌醇', 'O=c1[nH]cnc2[nH]ncc12'],
  ['2-巯基苯并咪唑(硫酮)', 'S=c1[nH]c2ccccc2[nH]1'], ['苯并咪唑-2-酮', 'O=c1[nH]c2ccccc2[nH]1'], ['7-氮杂吲哚', 'c1cnc2[nH]ccc2c1'],
  ['咪唑并[1,2-a]吡啶', 'c1ccn2ccnc2c1'], ['吲嗪', 'c1ccn2cccc2c1'], ['咔唑', 'c1ccc2c(c1)[nH]c1ccccc12'], ['β-咔啉', 'c1ccc2c(c1)[nH]c1cnccc12'],
  ['蝶啶', 'c1cnc2ncncc2n1'], ['2-喹诺酮', 'O=c1ccc2ccccc2[nH]1'], ['4-喹诺酮', 'O=c1cc[nH]c2ccccc12'], ['异喹啉-1-酮', 'O=c1[nH]ccc2ccccc12'],
  ['喹唑啉-4-酮', 'O=c1[nH]cnc2ccccc12'], ['酞嗪-1-酮', 'O=c1[nH]ncc2ccccc12'], ['喹喔啉-2,3-二酮', 'O=c1[nH]c2ccccc2[nH]c1=O'],
  ['光黄素', 'Cc1cc2nc3c(=O)[nH]c(=O)nc-3n(C)c2cc1C'], ['噻吩并[3,2-b]吡咯', 'c1cc2[nH]ccc2s1'], ['吡咯并[3,2-b]吡咯', 'c1cc2[nH]ccc2[nH]1'],
  // charged
  ['环戊二烯负离子', '[cH-]1cccc1'], ['草鎓离子', '[cH+]1cccccc1'], ['吡啶 N-氧化物', '[O-][n+]1ccccc1'], ['N-甲基吡啶鎓', 'C[n+]1ccccc1'],
  ['1-甲基咪唑鎓', 'C[n+]1cc[nH]c1'], ['四唑负离子', 'c1nn[n-]n1'],
  // larger / substituted
  ['组氨酸', 'NC(Cc1c[nH]cn1)C(=O)O'], ['色氨酸', 'NC(Cc1c[nH]c2ccccc12)C(=O)O'], ['2,2\'-联咪唑', 'c1c[nH]c(-c2ncc[nH]2)n1'],
  ['CDI', 'O=C(n1ccnc1)n1ccnc1'], ['甲硝唑', 'Cc1ncc([N+](=O)[O-])n1CCO'], ['奥美拉唑核', 'COc1ccc2[nH]c(S)nc2c1'],
  ['萘', 'c1ccc2ccccc2c1'], ['薁', 'c1ccc2cccc-2cc1'], ['芘', 'c1cc2ccc3cccc4ccc(c1)c2c34'],
  // drug-like
  ['奥美拉唑', 'COc1ccc2[nH]c(S(=O)Cc3ncc(C)c(OC)c3C)nc2c1'], ['西地那非', 'CCCc1nn(C)c2c(=O)[nH]c(-c3cc(S(=O)(=O)N4CCN(C)CC4)ccc3OCC)nc12', false],
  ['阿昔洛韦', 'Nc1nc2c(ncn2COCCO)c(=O)[nH]1'], ['伊马替尼', 'Cc1ccc(NC(=O)c2ccc(CN3CCN(C)CC3)cc2)cc1Nc1nccc(-c2cccnc2)n1', false],
  ['塞来昔布', 'Cc1ccc(-c2cc(C(F)(F)F)nn2-c2ccc(S(N)(=O)=O)cc2)cc1'], ['氯沙坦', 'CCCCc1nc(Cl)c(CO)n1Cc1ccc(-c2ccccc2-c2nn[nH]n2)cc1'],
  ['甲氨蝶呤', 'CN(Cc1cnc2nc(N)nc(N)c2n1)c1ccc(C(=O)NC(CCC(=O)O)C(=O)O)cc1'], ['叶酸', 'Nc1nc2ncc(CNc3ccc(C(=O)NC(CCC(=O)O)C(=O)O)cc3)nc2c(=O)[nH]1'],
  ['6-巯基嘌呤(硫酮)', 'S=c1nc[nH]c2nc[nH]c12'], ['硫鸟嘌呤', 'Nc1nc2nc[nH]c2c(=S)[nH]1'], ['5-氟尿嘧啶', 'O=c1[nH]cc(F)c(=O)[nH]1'],
  ['硫唑嘌呤', 'Cn1cnc([N+](=O)[O-])c1Sc1ncnc2nc[nH]c12'], ['奎宁', 'COc1ccc2nccc(C(O)C3CC4CCN3CC4C=C)c2c1', false], ['尼古丁', 'CN1CCCC1c1cccnc1', false],
  ['三聚氰胺', 'Nc1nc(N)nc(N)n1'], ['异烟肼', 'NNC(=O)c1ccncc1'], ['吡哆醇', 'Cc1ncc(CO)c(CO)c1O'], ['香豆素', 'O=c1ccc2ccccc2o1'],
  ['色酮', 'O=c1ccoc2ccccc12'], ['三唑仑', 'Cc1nnc2n1-c1ccc(Cl)cc1C(c1ccccc1Cl)=NC2', false], ['唑吡坦', 'Cc1ccc(-c2nc3ccc(C)cn3c2CC(=O)N(C)C)cc1'],
  ['氟康唑', 'OC(Cn1cncn1)(Cn1cncn1)c1ccc(F)cc1F'], ['舒马曲坦', 'CNS(=O)(=O)Cc1ccc2[nH]cc(CCN(C)C)c2c1'], ['蝶呤', 'Nc1nc2nccnc2c(=O)[nH]1'],
  ['2,4-蝶啶二酮', 'O=c1[nH]c(=O)c2nccnc2[nH]1'], ['1,2,4-三唑-3-硫酮', 'S=c1[nH]cn[nH]1'], ['嘧啶-4-酮', 'O=c1ccnc[nH]1'], ['2-氨基吡啶', 'Nc1ccccn1'],
  ['昂丹司琼', 'Cc1nccn1CC1CCc2c(c3ccccc3n2C)C1=O', false], ['缬沙坦', 'CCCCC(=O)N(Cc1ccc(-c2ccccc2-c2nn[nH]n2)cc1)C(C(C)C)C(=O)O'],
  ['核黄素', 'Cc1cc2nc3c(=O)[nH]c(=O)nc-3n(CC(O)C(O)C(O)CO)c2cc1C'], ['尿苷', 'O=c1ccn(C2OC(CO)C(O)C2O)c(=O)[nH]1', false],
  // macrocycles (all ring bonds type 4 is the usual ChemDraw/Marvin style)
  ['卟吩', 'c1cc2cc3ccc(cc4ccc(cc5ccc(cc1n2)[nH]5)n4)[nH]3'],
  ['TPP', 'c1ccc(cc1)-c1c2ccc(n2)c(-c2ccccc2)c2ccc([nH]2)c(-c2ccccc2)c2ccc(n2)c(-c2ccccc2)c2ccc1[nH]2'],
  ['酞菁', 'c1ccc2c(c1)c1nc2nc2[nH]c(nc3nc(nc4[nH]c(n1)c1ccccc41)c1ccccc31)c1ccccc21'],
  ['咕啉', 'c1cc2cc3ccc(n3)c3ccc([nH]3)cc3ccc(cc1[nH]2)[nH]3'], ['四氮杂卟啉', 'c1cc2nc3ccc(nc4ccc(nc5ccc(nc1n2)[nH]5)n4)[nH]3'],
  ['锌卟啉(4个N-Zn键)', 'c1cc2cc3ccc4n3[Zn]35n2c1cc1ccc(cc2ccc(c4)n25)n13'], ['N21-甲基卟啉', 'Cn1c2ccc1cc1ccc(cc3ccc(cc4ccc(c2)n4)[nH]3)n1'],
  ['卟吩并烯(porphycene)', 'c1cc2ccc3ccc([nH]3)c3ccc(n3)ccc3ccc([nH]3)c1n2'],
  ['含两个吡咯直连键的 18 元大环(1.0.3 复审 N-5)', 'c1cc2cc3ccc([nH]3)c3ccc([nH]3)cc3ccc(n3)c1n2'],
];

let bad = 0, total = 0, taut = 0;
for (const [name, smi, styleB = true] of CASES) {
  const want = refFormula(smi);
  const wantCanon = canon(smi);
  for (const allRing of styleB ? [false, true] : [false]) {
    let got = '', gotSmi = '';
    try {
      const p = parseChemText(molblock(smi, allRing));
      const d = new Doc(); addMolToDoc(d, p.mols[0], {});
      got = formulaText(summarize(d).total).replace(/[+\-−]$/, '');
      gotSmi = identifiers(d)?.smiles || '';
    } catch (e) { got = '读取失败：' + e.message; }
    total++;
    const label = name + (allRing ? '（成环键全为键型 4）' : '');
    if (got !== want) { bad++; console.log(`✘ ${label}：期望 ${want}，得到 ${got} ${gotSmi}`); continue; }
    if (canon(gotSmi) !== wantCanon) { taut++; if (VERBOSE) console.log(`~ ${label}：${gotSmi}（输入 ${wantCanon}）`); }
  }
}
console.log(`${CASES.length} 个结构、${total} 次读取：分子式正确 ${total - bad}，错误 ${bad}；其中 ${taut} 次读回的规范化 SMILES 与输入不一致（分子式相同；多为 N–H 位置不同，也有只多出 E/Z 等立体标记的）${VERBOSE ? '' : '（--verbose 列出）'}`);
process.exit(bad ? 1 : 0);
