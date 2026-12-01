// P-68.4.3.6 of the IUPAC Blue Book explicitly permits names based on
// sulfoximide. S,S-dimethyl-N-phenylsulfoximide is its worked example.
// CN110698431A uses the Chinese functional parent in its examples 1 and 7.
// The other expected names are structural derivatives, not quotations.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRuntime, permuteInput } from './naming-major-acceptance/runtime.mjs';

const rt = await createRuntime();
const cases = [
  ['CS(=N)(=O)c1ccccc1','S-methyl-S-phenylsulfoximide','S-甲基-S-苯基亚砜亚胺'],
  ['C[S@](=N)(=O)c1ccccc1','(S)-S-methyl-S-phenylsulfoximide','(S)-S-甲基-S-苯基亚砜亚胺'],
  ['C[S@@](=N)(=O)c1ccccc1','(R)-S-methyl-S-phenylsulfoximide','(R)-S-甲基-S-苯基亚砜亚胺'],
  ['CS(=Nc1ccccc1)(=O)C','S,S-dimethyl-N-phenylsulfoximide','S,S-二甲基-N-苯基亚砜亚胺'],
  ['CS(=NC)(=O)c1ccccc1','N,S-dimethyl-S-phenylsulfoximide','N,S-二甲基-S-苯基亚砜亚胺'],
  ['CS(=NC(=O)C)(=O)c1ccccc1','N-acetyl-S-methyl-S-phenylsulfoximide','N-乙酰基-S-甲基-S-苯基亚砜亚胺'],
  ['CS(=NC(=O)OCc1ccccc1)(=O)CC','N-[(benzyloxy)carbonyl]-S-ethyl-S-methylsulfoximide','N-[(苯甲氧基)羰基]-S-乙基-S-甲基亚砜亚胺'],
  ['CS(=NC(=O)OC(C)(C)C)(=O)c1ccc(C(=O)N)cc1','N-(tert-butoxycarbonyl)-S-(4-carbamoylphenyl)-S-methylsulfoximide','N-(叔丁氧羰基)-S-[4-(氨基羰基)苯基]-S-甲基亚砜亚胺'],
  ['CS(=Nc1ccc(B(O)O)cc1)(=O)c1ccc(C(=O)N)cc1','N-(4-boronophenyl)-S-(4-carbamoylphenyl)-S-methylsulfoximide','N-(4-硼酸基苯基)-S-[4-(氨基羰基)苯基]-S-甲基亚砜亚胺'],
  ['CS(=Nc1ccc(P(=O)(OCC)OCC)cc1)(=O)c1ccc(C(=O)N)cc1','S-(4-carbamoylphenyl)-N-[4-(diethoxyphosphoryl)phenyl]-S-methylsulfoximide','S-[4-(氨基羰基)苯基]-N-[4-(二乙氧基膦酰基)苯基]-S-甲基亚砜亚胺'],
  ['CC(C)(C)OC(=O)N[C@@H](CCS(C)(=O)=N)C(=O)O','S-{(3S)-3-[(tert-butoxycarbonyl)amino]-3-carboxypropyl}-S-methylsulfoximide','S-{(3S)-3-[(叔丁氧羰基)氨基]-3-羧基丙基}-S-甲基亚砜亚胺'],
  ['CC(C)(C)OC(=O)N[C@@H](CCS(C)(=NC(=O)OCc1ccccc1)=O)C(=O)N','S-{(3S)-4-amino-3-[(tert-butoxycarbonyl)amino]-4-oxobutyl}-N-[(benzyloxy)carbonyl]-S-methylsulfoximide','S-{(3S)-4-氨基-3-[(叔丁氧羰基)氨基]-4-氧亚基丁基}-N-[(苯甲氧基)羰基]-S-甲基亚砜亚胺'],
];

for (const [halo, en, zh] of [['Br','bromo','溴'],['Cl','chloro','氯'],['F','fluoro','氟']]) {
  for (const [loc, ring] of [[2,'c1ccccc1X'],[3,'c1cccc(X)c1'],[4,'c1ccc(X)cc1']]) {
    cases.push(['CS(=N)(=O)' + ring.replace('X', halo),
      'S-(' + loc + '-' + en + 'phenyl)-S-methylsulfoximide',
      'S-(' + loc + '-' + zh + '苯基)-S-甲基亚砜亚胺']);
  }
}

// Fixed fused-parent numbering, CCS2017 §§1.2, 3.5, 6.3 and IUPAC
// P-64.4.2: the ring S takes an additive oxide suffix as parent, or
// explicit oxo and lambda prefixes when the ring is itself a substituent.
for (const [bridge, en, zh, site] of [
  ['-', 'dibenzo[b,d]thiophene','二苯并[b,d]噻吩',5],
  ['O', 'phenoxathiine','吩噁噻',10],
  ['N', '10H-phenothiazine','10H-吩噻嗪',5],
  ['C', '9H-thioxanthene','9H-噻吨',10],
  ['[Si](C)(C)', '9,9-dimethyl-9-silathioxanthene','9,9-二甲基-9-硅杂噻吨',10],
]) {
  for (const [sOx, enOx, zhOx] of [['O=S1',site+'-oxide',site+'-氧化物'],
    ['O=S1(=O)',site+','+site+'-dioxide',site+','+site+'-二氧化物']]) {
    cases.push([sOx + 'c2ccccc2' + bridge + 'c2ccccc21', en+' '+enOx, zh+' '+zhOx]);
  }
}
for (const [mark, d] of [['@','R'],['@@','S']]) {
  cases.push(['O=[S'+mark+']1c2ccc(Br)cc2-c2ccccc21',
    '(5'+d+')-2-bromodibenzo[b,d]thiophene 5-oxide',
    '('+d+')-2-溴二苯并[b,d]噻吩 5-氧化物']);
  cases.push(['OCCc1ccc2c(c1)[S'+mark+'](=O)c1ccccc1-2',
    '2-[(5'+d+')-5-oxo-5λ⁴-dibenzo[b,d]thiophen-3-yl]ethan-1-ol',
    '2-[(5'+d+')-5-氧亚基-5λ⁴-二苯并[b,d]噻吩-3-基]乙-1-醇']);
}
const ndiEn = 'benzo[lmn][3,8]phenanthroline-1,3,6,8(2H,7H)-tetrone';
const ndiZh = '苯并[lmn][3,8]菲咯啉-1,3,6,8(2H,7H)-四酮';
for (const [link, donor] of [[2,'c5cc6c(cc5)'],[3,'c5ccc6c(c5)']]) {
  for (const [ox, en, zh] of [['(=O)','5-oxo-5λ⁴-', '5-氧亚基-5λ⁴-'],
    ['(=O)(=O)','5,5-dioxo-5λ⁶-', '5,5-二氧亚基-5λ⁶-']]) {
    const core = 'CN1C(=O)c2cc(-'+donor+'S'+ox+'c5ccccc5-6)c3c4c(cc(I)c(c24)C1=O)C(=O)N(CC)C3=O';
    const armEn = '4-('+en+'dibenzo[b,d]thiophen-'+link+'-yl)';
    const armZh = '4-('+zh+'二苯并[b,d]噻吩-'+link+'-基)';
    cases.push([core,
      (ox === '(=O)' ? '2-ethyl-9-iodo-7-methyl-'+armEn : armEn+'-2-ethyl-9-iodo-7-methyl')+ndiEn,
      (ox === '(=O)' ? '2-乙基-9-碘-7-甲基-'+armZh : armZh+'-2-乙基-9-碘-7-甲基')+ndiZh]);
  }
}
const pdiDonor = '(-c5cc6c(cc5)S(=O)(=O)c5ccccc5-6)';
for (const [site, firstRing] of [[4,'c2c'+pdiDonor+'cc3'],[5,'c2cc'+pdiDonor+'c3']]) {
  cases.push(['CCN1C(=O)'+firstRing+'c4ccc5c6c(ccc(c7ccc(c2c37)C1=O)c46)C(=O)N(C)C5=O',
    site+'-(5,5-dioxo-5λ⁶-dibenzo[b,d]thiophen-2-yl)-2-ethyl-9-methylanthra[2,1,9-def:6,5,10-d′e′f′]diisoquinoline-1,3,8,10(2H,9H)-tetrone',
    site+'-(5,5-二氧亚基-5λ⁶-二苯并[b,d]噻吩-2-基)-2-乙基-9-甲基蒽并[2,1,9-def:6,5,10-d′e′f′]二异喹啉-1,3,8,10(2H,9H)-四酮']);
}

assert.equal(new Set(cases.map(([s]) => rt.canonical(s))).size, cases.length);
for (const [smiles,en,zh] of cases) {
  const {input} = rt.input(smiles);
  for (const g of [input,permuteInput(input,141)]) {
    for (const [lang, expected] of [['en',en],['zh',zh]]) {
      const result = rt.nameStructure(g,lang);
      assert.equal(result.name,expected,smiles + ': ' + (result.reason || result.name));
    }
  }
}
const refusals = [
  // Five/six-membered rings, labelled sulfoximides and two-centre chains
  // have their exact bilingual/structure upgrade expectations in test-materials-r17.
  'C1CCCCCS(=N)(=O)1',          // seven-membered cyclic sulfoximide
  'CS(=N)(=O)CCS(=N)(=O)CCS(C)(=N)=O', // three sulfur centres
  '[18O]=S1c2ccccc2-c2ccccc21', // isotope needs a separate oxide ligand locant
];
for (const s of refusals) for (const language of ['en','zh']) {
  const result = rt.name(s, language);
  assert.ok(!result.ok && !result.error, s + ': ' + result.name);
}
if (process.argv[2]) {
  const parsed = spawnSync('java',['-Dfile.encoding=UTF-8','-jar',process.argv[2],'-o','smi'], {
    input:cases.map(c=>c[1]).join('\n')+'\n',encoding:'utf8',windowsHide:true,
  });
  assert.equal(parsed.status,0,parsed.error?.message || parsed.stderr);
  const rows = parsed.stdout.trimEnd().split(/\r?\n/);
  assert.equal(rows.length,cases.length,parsed.stderr);
  rows.forEach((s,i) => assert.equal(rt.canonical(s),rt.canonical(cases[i][0]),cases[i][1]));
  console.log('OPSIN exact graph matches: '+rows.length);
}
if (process.argv[3]) {
  const baseline = await createRuntime(process.argv[3]);
  let refusedBoth = 0;
  for (const [s] of cases) {
    const answers = ['en','zh'].map(lang => baseline.name(s,lang));
    if (answers.every(a => !a.ok && !a.error)) refusedBoth++;
  }
  console.log('Baseline refused in both languages: '+refusedBoth+'/'+cases.length);
}
console.log(cases.length+' functional-materials and sulfoximide structures, both languages and permutations; '+refusals.length+' boundaries');
