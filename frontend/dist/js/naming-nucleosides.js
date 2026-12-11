// IUPAC Blue Book P-105/P-106 and CCS 2017 §8.6. Compare the canonical
// isomeric SMILES of the whole drawing, including the N-glycosidic bond.
import { canonicalSmiles } from './rdkit.js';

// The fragment starts at N9 (purines) or N1 (pyrimidines).
const bases = [
  { base: 'n2cnc3c(N)ncnc32', en: 'adenosine', zh: '腺苷', C: 10, N: 5 },
  { base: 'n2cnc3c(=O)[nH]c(N)nc32', en: 'guanosine', zh: '鸟苷', C: 10, N: 5 },
  { base: 'n2ccc(N)nc2=O', en: 'cytidine', zh: '胞苷', C: 9, N: 3 },
  { base: 'n2ccc(=O)[nH]c2=O', en: 'uridine', zh: '尿苷', C: 9, N: 2 },
  { base: 'n2cc(C)c(=O)[nH]c2=O', en: '5-methyluridine', zh: '5-甲基尿苷', C: 10, N: 2,
    deoxyEn: 'thymidine', deoxyZh: '胸苷' },
];

const phosphateNames = [
  null,
  ['monophosphate', '单磷酸'],
  ['(trihydrogen diphosphate)', '(二磷酸三氢酯)'],
  ['(tetrahydrogen triphosphate)', '(三磷酸四氢酯)'],
];

const referenceGroups = new Map();

function referenceGroup(carbons, nitrogens, phosphates) {
  const key = [carbons, nitrogens, phosphates].join(',');
  if (referenceGroups.has(key)) return referenceGroups.get(key);
  const group = new Map();
  const chain = 'P(=O)(O)O'.repeat(phosphates);
  for (const b of bases.filter(b => b.C === carbons && b.N === nitrogens)) {
    for (const deoxy of [false, true]) {
      const en = deoxy ? b.deoxyEn || '2′-deoxy' + b.en : b.en;
      const zh = deoxy ? b.deoxyZh || '2′-脱氧' + b.zh : b.zh;
      const sites = phosphates ? (deoxy ? [3, 5] : [2, 3, 5]) : [0];
      for (const site of sites) {
        // Walk from C5′ via the ring oxygen and C1′ to C2′ and C3′.
        const head = site === 5 ? 'O' + chain : 'O';
        const c2 = deoxy ? 'C' : '[C@H](O' + (site === 2 ? chain : '') + ')';
        const smiles = head + 'C[C@H]1O[C@@H](' + b.base + ')' + c2 + '[C@@H]1O' + (site === 3 ? chain : '');
        const canonical = canonicalSmiles(smiles);
        if (!canonical) return null;
        const suffix = phosphateNames[phosphates];
        group.set(canonical, site ? {
          en: en + ' ' + site + '′-' + suffix[0],
          zh: zh + '-' + site + '′-' + suffix[1],
        } : { en, zh });
      }
    }
  }
  referenceGroups.set(key, group);
  return group;
}

// Composition is a cheap prefilter. Explicit ordinary H does not change it.
export function nucleosideComposition(atoms) {
  if (!atoms || atoms.length < 16) return null;
  const counts = { C: 0, N: 0, O: 0, P: 0, H: 0 };
  for (const a of atoms) {
    if (!Object.hasOwn(counts, a.el) || a.charge || a.iso || a.rad || Object.keys(a.hiso || {}).length) return null;
    counts[a.el]++;
  }
  return counts.O >= 3 && counts.P <= 3 && bases.some(b => b.C === counts.C && b.N === counts.N) ? counts : null;
}

// The caller supplies isomeric SMILES perceived from the same drawing as input.
export function nucleosideName(input, smiles) {
  if (!smiles || input?.relativeConfiguration || input?.unknownStereo) return null;
  const counts = nucleosideComposition(input?.atoms);
  if (!counts) return null;
  return referenceGroup(counts.C, counts.N, counts.P)?.get(smiles) || null;
}
