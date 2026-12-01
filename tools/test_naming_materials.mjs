// Run from any directory. Optional argument: path to an offline OPSIN CLI
// jar, to independently parse every English name and compare exact graphs.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createRuntime, permuteInput} from './naming-major-acceptance/runtime.mjs';

const runtime = await createRuntime();
const cases = [];
const add = (smiles, en, zh) => cases.push({smiles, en, zh});
const parents = [
  {en: 'fluorene', zh: '芴', bridge: '-'},
  {en: 'thioxanthene', zh: '噻吨', bridge: 'S'},
  {en: 'xanthene', zh: '呫吨', bridge: 'O'},
];
const substituents = [
  ['Br', 'bromo', '溴'], ['F', 'fluoro', '氟'], ['OC', 'methoxy', '甲氧基'],
];

// Walk from C-9a to C-4a via the four peripheral sites 1,2,3,4,
// cross the embedded bridge, and close the other phenyl ring at C-9.
function arm(parent, ring, close, at = 0, substituent = '') {
  const four = [1,2,3,4].map(n => n === at ? 'c(' + substituent + ')' : 'c').join('');
  return 'c' + ring + four + 'c' + ring + parent.bridge + 'c' + ring + 'ccccc' + ring + close;
}
for (const p of parents) {
  for (const [si, prefix, prefixZh] of [
    ['[SiH2]1', '', ''], ['C[SiH]1', '9-methyl-', '9-甲基-'],
    ['C[Si]1(C)', '9,9-dimethyl-', '9,9-二甲基-'],
  ]) {
    const base = prefix + '9-sila' + p.en, baseZh = prefixZh + '9-硅杂' + p.zh;
    add(si + arm(p,2,1), base, baseZh);
    for (const [s, en, zh] of substituents) for (const pos of [1,2,3,4]) {
      add(si + arm(p,2,1,pos,s), pos+'-'+en+'-'+base, pos+'-'+zh+'-'+baseZh);
    }
  }
}
for (const [i,p] of parents.entries()) for (const q of parents.slice(i)) {
  const same = p === q;
  const base = same ? '9,9′-spirobi['+p.en+']' : 'spiro['+p.en+'-9,9′-'+q.en+']';
  const baseZh = same ? '9,9′-螺二['+p.zh+']' : '螺['+p.zh+'-9,9′-'+q.zh+']';
  const join = same ? '-' : '';
  const molecule = (siteA, subA, siteB, subB) =>
    'C12(' + arm(p,3,1,siteA,subA) + ')' + arm(q,4,2,siteB,subB);
  add(molecule(),base,baseZh);
  for (const [s,en,zh] of substituents) for (const pos of [1,2,3,4]) {
    add(molecule(pos,s),pos+'-'+en+join+base,pos+'-'+zh+join+baseZh);
    if (!same) add(molecule(0,'',pos,s), pos+'′-'+en+join+base,pos+'′-'+zh+join+baseZh);
  }
  add(molecule(2,'Br',2,'Br'),'2,2′-dibromo'+join+base,'2,2′-二溴'+join+baseZh);
  add(molecule(2,'Br',3,'F'),'2-bromo-3′-fluoro'+join+base,'2-溴-3′-氟'+join+baseZh);
}

// CCS 2017 §3.3.3.1 table 3-5; §§1.2.3.2, 3.7.2.1–2. The two
// thienodioxines differ only at the fused edge of the thiophene.
add('C1=COC=CO1','1,4-dioxine','1,4-二氧杂环己熳');
add('C1=COCO1','2H-1,3-dioxole','2H-1,3-二氧杂环戊熳');
add('O1C=CSC=C1','1,4-oxathiine','1,4-氧硫杂环己熳');
add('S1C=CSC=C1','1,4-dithiine','1,4-二硫杂环己熳');
add('O1C=C1','oxirene','氧杂环丙熳');
add('N1=CC=CC=CC=C1','azocine','氮杂环辛熳');
add('S1C=CC=CC=CC=C1','thionine','硫杂环壬熳');
add('N1=CC=CC=CC=CC=C1','azecine','氮杂环癸熳');
add('C1COc2cscc2O1','2,3-dihydrothieno[3,4-b][1,4]dioxine','2,3-二氢噻吩并[3,4-b][1,4]二氧杂环己熳');
add('C1COc2ccsc2O1','2,3-dihydrothieno[2,3-b][1,4]dioxine','2,3-二氢噻吩并[2,3-b][1,4]二氧杂环己熳');
add('C1COc2c(Br)sc(Br)c2O1','5,7-dibromo-2,3-dihydrothieno[3,4-b][1,4]dioxine','5,7-二溴-2,3-二氢噻吩并[3,4-b][1,4]二氧杂环己熳');
add('C1=CSC(=C2SC=CS2)S1','2-(2H-1,3-dithiol-2-ylidene)-2H-1,3-dithiole','2-(2H-1,3-二硫杂环戊熳-2-亚基)-2H-1,3-二硫杂环戊熳');
add('CC1=CSC(=C2SC=CS2)S1','2-(2H-1,3-dithiol-2-ylidene)-4-methyl-2H-1,3-dithiole','2-(2H-1,3-二硫杂环戊熳-2-亚基)-4-甲基-2H-1,3-二硫杂环戊熳');
add('OCC[Si]1(C)c2ccccc2-c2ccc(Br)cc21','2-(2-bromo-9-methyl-9-silafluoren-9-yl)ethan-1-ol','2-(2-溴-9-甲基-9-硅杂芴-9-基)乙-1-醇');
add('C[29Si]1(C)c2ccccc2-c2ccccc21','9,9-dimethyl(²⁹Si)-9-silafluorene','9,9-二甲基(²⁹Si)-9-硅杂芴');
add('[13C]12(c3ccccc3-c3ccccc31)c4ccccc4-c4ccccc42','(9-¹³C)-9,9′-spirobi[fluorene]','(9-¹³C)-9,9′-螺二[芴]');
add('C12(c3ccccc3-c3ccccc31)c4c([2H])cccc4-c4ccccc42','(1-²H)-9,9′-spirobi[fluorene]','(1-²H)-9,9′-螺二[芴]');
for (const [wedge,si,spiro] of [['@','R','S'],['@@','S','R']]) {
  add('C[Si'+wedge+']1(CC)c2cc(Br)ccc2-c2ccccc21',
    '(9'+si+')-2-bromo-9-ethyl-9-methyl-9-silafluorene','('+si+')-2-溴-9-乙基-9-甲基-9-硅杂芴');
  add('[C'+wedge+']12(c3cc(Br)ccc3-c3ccccc31)c4cc(F)ccc4-c4ccccc42',
    '(9'+spiro+')-2-bromo-2′-fluoro-9,9′-spirobi[fluorene]','('+spiro+')-2-溴-2′-氟-9,9′-螺二[芴]');
}
// Combining new ring families with an asymmetrically substituted NDI.
add('CN1C(=O)c2cc(-c5scc6c5OCCO6)c3c4c(cc(I)c(c24)C1=O)C(=O)N(CC)C3=O',
  '4-[2,3-dihydrothieno[3,4-b][1,4]dioxin-5-yl]-2-ethyl-9-iodo-7-methylbenzo[lmn][3,8]phenanthroline-1,3,6,8(2H,7H)-tetrone',
  '4-[2,3-二氢噻吩并[3,4-b][1,4]二氧杂环己熳-5-基]-2-乙基-9-碘-7-甲基苯并[lmn][3,8]菲咯啉-1,3,6,8(2H,7H)-四酮');
add('CN1C(=O)c2cc(-c5ccc6c(c5)[Si](C)(C)c5ccccc5-6)c3c4c(cc(I)c(c24)C1=O)C(=O)N(CC)C3=O',
  '4-(9,9-dimethyl-9-silafluoren-2-yl)-2-ethyl-9-iodo-7-methylbenzo[lmn][3,8]phenanthroline-1,3,6,8(2H,7H)-tetrone',
  '4-(9,9-二甲基-9-硅杂芴-2-基)-2-乙基-9-碘-7-甲基苯并[lmn][3,8]菲咯啉-1,3,6,8(2H,7H)-四酮');
// Pre-existing materials families: retain the two different imide
// substituents and distinguish halogens at different numbered sites.
add('CCN1C(=O)c2cc(Br)c3c4c(cc(I)c(c24)C1=O)C(=O)N(C)C3=O',
  '4-bromo-7-ethyl-9-iodo-2-methylbenzo[lmn][3,8]phenanthroline-1,3,6,8(2H,7H)-tetrone',
  '4-溴-7-乙基-9-碘-2-甲基苯并[lmn][3,8]菲咯啉-1,3,6,8(2H,7H)-四酮');
add('CCN1C(=O)c2ccc3c4ccc5c6c(ccc(c7ccc(c2c37)C1=O)c46)C(=O)N(C)C5=O',
  '2-ethyl-9-methylanthra[2,1,9-def:6,5,10-d′e′f′]diisoquinoline-1,3,8,10(2H,9H)-tetrone',
  '2-乙基-9-甲基蒽并[2,1,9-def:6,5,10-d′e′f′]二异喹啉-1,3,8,10(2H,9H)-四酮');

assert.equal(new Set(cases.map(c=>runtime.canonical(c.smiles))).size, cases.length);
for (const c of cases) {
  const {input} = runtime.input(c.smiles);
  for (const graph of [input,permuteInput(input,137)]) for (const lang of ['en','zh']) {
    const answer = runtime.nameStructure(graph,lang);
    assert.equal(answer.name,c[lang],c.smiles + ' ' + lang + ' ' + (answer.reason || answer.name));
  }
}
const guards = [
  'C[Si]1(C)c2ccccc2S(=[18O])c2ccccc21', // labelled bridge oxygen needs an explicit isotope locant
  'C[Si]1(C)C2=CC=CCC2C2=CC=CC=C21', // partially reduced ring
];
for (const smiles of guards) for (const lang of ['en','zh']) {
  assert.equal(runtime.name(smiles,lang).ok,false,smiles);
}
console.log(cases.length+' distinct materials structures, both languages and atom permutations; '+guards.length+' boundary structures');
if (process.argv[2]) {
  const parsed = spawnSync('java',['-Dfile.encoding=UTF-8','-jar',process.argv[2],'-o','smi'],{
    input: cases.map(c=>c.en).join('\n')+'\n', encoding:'utf8', windowsHide:true,
  });
  assert.equal(parsed.status,0,parsed.error?.message || parsed.stderr);
  const rows = parsed.stdout.trimEnd().split(/\r?\n/);
  assert.equal(rows.length,cases.length,parsed.stderr);
  rows.forEach((smiles,i)=>assert.equal(runtime.canonical(smiles),runtime.canonical(cases[i].smiles),cases[i].en));
  console.log('OPSIN English name-to-structure exact graph matches: '+rows.length);
}
