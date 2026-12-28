// First six locant cases from CCS 2017 pp. 82–83. Later structures are separate regression cases.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure,matchesFormerBridge,legacyConnectionIssue} from '../frontend/dist/js/naming.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {localizeOctagon} from '../frontend/dist/js/stereo-build.js';
const rt=await createRuntime();
const read=async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const cases=[
  ['C1C=C2C=CC=C3C4=COC=C4C=1N23','O7 N9',/吲哚嗪$/],
  ['C1=CC2=CC=C3N2C1=C1C=CC2=CC=C3N12','N9 N10',/二吡咯嗪$/],
  ['C1=CC=C2C=CC3=CC=CC4=CC=C1C2=C34','C3a¹ C5a¹',/^芘$/],
  ['C1=CC=C2C=CC=C3C4=CC=CC5=CC=CC(C1=C23)=C45','C3a¹ C6b¹',/^苝$/],
  ['C1=CC2=CC=C3C=CC4=CC=C5C=CC6=CC=C1C1=C6C5=C4C3=C21','C2a¹ C4a¹ C6a¹ C8a¹ C10a¹ C12a¹',/^蒄$/],
  ['C=1C=CC2C=CC3=CC=CC=4C=CC1C2C34','C3a¹ C5a¹',/^3a,3a¹-二氢芘$/],
  // NMRexp (Wang & Zhu, CC BY 4.0), literature-next L0016a. See rule22/README.md.
  ['CN(C)c1nc(-c2ccc3ccccc3c2)c2c(n1)-c1ccccc1C(=O)Oc1ccccc1-2','N1 N3 O9',/^2-\(二甲氨基\)-4-\(萘-2-基\)-10H-二苯并\[2,3:6,7\]氧杂环辛熳并\[5,4-d\]嘧啶-10-酮$/],
  // Separate synthetic octagons. Shared edges alternate with non-shared ones.
  ['Nc1nc(C)c2c(n1)-c1cnccc1-c1cnccc1-c1cnccc1-2','N1 N3 N7 N11 N15',/三吡啶并/],
  ['c1cnc2c(c1)-c1cnccc1-c1cnccc1-c1cnccc1-2','N1 N6 N10 N14',/四吡啶$/],
  ['c1ccc2c(c1)-c1cnccc1C=Cc1cnccc1-2','N6 N12',/环辛熳并/],
  ['Nc1nc(C)c2c(n1)-c1cnccc1C(=O)Oc1cnccc1-2','N1 N3 N7 O9 N13',/二吡啶并/],
  // ChEBI 65443. The two shared edges of the octagon are not opposite.
  ['COc1c([C@@H](O)CC(C)C)ccc2c1C(=O)OCc1cc(C)cc(O)c1O2','O6 O12',/5H,7H-二苯并\[b,g\].*-5-酮$/],
  ['O[C@H]1[C@H](O)[C@@H](O)[C@@H](O)[C@H](O)[C@H]1O','',/^\(1r,2R,3S,4r,5R,6S\)/],
  ['Cl[C@H]1[C@H](Cl)[C@@H](Cl)[C@@H](Cl)[C@H](Cl)[C@H]1Cl','',/^\(1r,2R,3S,4r,5R,6S\)/],
  ['CC[C@]12CCCN3CCc4c(n(c5ccccc45)CC1)[C@@H]32','N4 C4¹ C6a¹ N11',/^\(4¹S,13aS\)/],
  ['CC1=CCC[C@@]2(C)CC[C@]3(C)[C@H]4[C@@H](CC[C@H]3C)C[C@H]1[C@H]42','C3a¹ C4a¹',/^\(1R,3aS,3a¹S,4aS,4a¹R,8aS,10aS\)/],
  ['COc1c2n(c3ccccc13)[C@]1(O)C(=O)N(C)C(=O)[C@]1(O)c1c-2[nH]c2ccccc12',null,/二羟基/,false]
];
let count=0,back=0;
for(const [s,locs,pattern,reverse=true] of cases){
  const g=rt.input(s);
  for(const lang of ['zh','en']){
    const result=namePreparedStructure(g,lang,true);
    assert.ok(result.ok,result.reason);
    if(lang==='zh')assert.match(result.name,pattern);
    if(locs!=null) {
      const atoms=new Map(g.input.atoms.map(a=>[a.origin.docId,a.el]));
      const ordered=result.meta.assignment.parent.map(([id,l])=>atoms.get(id)+l);
      assert.equal(new Set(ordered).size,ordered.length);
      assert.equal(ordered.filter(x=>/[ON¹]/.test(x)).join(' '),locs);
    }
    for(let i=0;i<16;i++){
      const test={...g,input:permuteInput(g.input,184511+i*31)};
      assert.equal(namePreparedStructure(test,lang).name,result.name,s);
      count++;
    }
    if(reverse){
      const r=await readName(result.name,read);
      assert.ok(r.smiles,result.name);
      assert.equal(rt.canonical(r.smiles),rt.canonical(s),s);
      back++;
    }
  }
}
for(const x of ['3a¹,5a²-二氢芘','5a³,5a¹-dihydropyrene','3a¹,4a¹-二氢苝'])
  assert.equal((await readName(x,read)).smiles,'',x);
// CCS 2017 pp. 76–78, transcribed as molecular graphs. Compare the
// junction atoms as well as the written forms. The final triazole on
// p. 77 is tested against the drawn N sequence and IUPAC FR-4.8 (c).
const standards=[
  ['呋喃并[2,3-g]喹啉','c1cnc2cc3ccoc3cc2c1'],
  ['呋喃并[3,2-g]喹啉','c1cnc2cc3occc3cc2c1'],
  ['6H-吡咯并[3,2,1-de]吖啶','c1ccc2c(c1)Cc1cccc3ccn-2c13'],
  ['萘并[2,1,8-mna]吖啶','c1cc2ccc3nc4ccccc4c4ccc(c1)c2c34'],
  ['呋喃并[3,2-g]吡咯并[1,2-b]异喹啉','c1cc2cc3cc4ccoc4cc3cn2c1'],
  ['吡啶并[1″,2″:1′,2′]咪唑并[4′,5′:5,6]吡嗪并[2,3-b]吩嗪','c1ccc2nc3cc4nc5c(nc4cc3nc2c1)nc1ccccn15'],
  ['呋喃并[3′,2′:5,6]吡喃并[3,2-b]咪唑并[4,5-e]吡啶','c1nc2cc3oc4occc4cc3nc2n1'],
  ['呋喃并[3″,2″:4′,5′]吡咯并[2′,3′:4,5]吡喃并[4′,3′:5,6]吡喃并[3,2-b]吡啶','C1=CC23C(=CO1)Oc1cccnc1C2=Nc1occc13'],
  ['苯并[g]喹啉','c1ccc2cc3ncccc3cc2c1'],
  ['吡嗪并[g]喹喔啉','c1cnc2cc3nccnc3cc2n1'],
  ['[1,4]噻嗪并[3,2-b][1,4]噁嗪','C1=CSC2=NC=COC2=N1'],
  ['1H-咪唑并[5,1-c][1,2,4]三唑','[NH]1N=CN2C=NC=C12'],
  ['二呋喃并[3,2-b:3′,4′-e]吡啶','O1C=CC2=NC=3C(C=C21)=COC3'],
  ['二苯并[4,5:6,7]环辛熳并[1,2-c]呋喃','C=1OC=C2C1C=C1C(=C3C(=C2)C=CC=C3)C=CC=C1']
];
// CCS p. 76, fourth structure. IUPAC FR-4 gives naphtho- here.
assert.equal(namePreparedStructure(rt.input(standards[3][1]),'en').name,'naphtho[2,1,8-mna]acridine');
for(const [word,s] of standards){
  const graph=rt.canonical(s), drawn=await readName(word,read);
  assert.ok(graph&&drawn.smiles&&!drawn.ambiguous,word);
  assert.equal(rt.canonical(drawn.smiles),graph,word);
  const p=rt.input(s);
  const expected=word.replaceAll('″','′′').replace('吡嗪并[g]','吡嗪并[2,3-g]');
  for(const lang of ['zh','en']){
    const named=namePreparedStructure(p,lang);
    assert.ok(named.ok,word);
    if(lang==='zh')assert.equal(named.name,expected);
    const parsed=await readName(named.name,read);
    assert.ok(parsed.smiles&&!parsed.ambiguous,named.name);
    assert.equal(rt.canonical(parsed.smiles),graph,named.name);
    for(let i=0;i<16;i++){
      const test={...p,input:permuteInput(p.input,2549+i*73)};
      assert.equal(namePreparedStructure(test,lang).name,named.name,s);
      count++;
    }
    back++;
  }
}
for(const [name,s] of [
  ['1H-咪唑并[1,5-d][1,2,4]三唑','[NH]1N=CN2C=NC=C12'],
  ['1H-二苯并[b,c]呋喃','C1=CCC23C=CC=CC2=COC3=C1'],
  ['dibenzo[8,1:3,4]cycloocta[5,6-b]pyridine','C1=c2ccccc2=Cc2cccnc2-c2ccccc21'],
  ['benzo[1,3]dioxole','c1ccc2c(c1)OCO2']
]){
  const result=await readName(name,read);
  assert.ok(result.smiles&&!result.ambiguous,name);
  assert.equal(rt.canonical(result.smiles),rt.canonical(s),name);
}
for(const x of ['1H-咪唑并[5,1-d][1,2,4]三唑','1H-imidazo[5,1-d][1,2,4]triazole',
  '二呋喃并[3,2-b:3′,4′,4′-e]吡啶','2-苯基菲并[9,10,10-b]呋喃-3-甲腈',
  '2-bromopyrazolo[1,1,5-a]pyridine','1H-二苯并[b,b]呋喃']){
  const result=await readName(x,read);
  assert.ok(!result.smiles&&result.code==='locants',x);
}
for(const lang of ['zh','en']){
  const p=rt.input(cases[6][0]);
  const name=namePreparedStructure(p,lang).name;
  for(const wrong of ['2,3:6,6,7','2,3:6,7,7','2,3:3,4','2,3:4,3','2,3:6,8',
    '2,3:6,7,6','02,3:6,7','2,3:6,9','2,3:2,3','2,3:7,7','2,3:6,7,8,7']){
    const test=name.replace('2,3:6,7',wrong);
    const result=await readName(test,read);
    assert.ok(!result.smiles&&result.code==='locants',test);
  }
  // Three distinct consecutive atoms are not a repeated locant.
  const longer=await readName(name.replace('2,3:6,7','2,3:6,7,8'),read);
  assert.ok(longer.smiles&&!longer.ambiguous);
  assert.notEqual(rt.canonical(longer.smiles),rt.canonical(cases[6][0]));
}
// Larger parent under CCS §3.5.5.1. Keep the exact former name readable.
const linked='O[C@]12CCC([C@H]3[C@]24C2=C(O3)C(=CC=C2C[C@H]1N(CC4)C)OC)=O';
for(const [lang,prior] of [['zh','(3aR,3a¹S,9R,9aS)-9a-羟基-5-甲氧基-10-甲基-1,8,9,9a-四氢-2H-9,3a¹-(亚氨乙叉基)菲并[4,5-bcd]呋喃-3(3aH)-酮'],
    ['en','(3aR,3a¹S,9R,9aS)-9a-hydroxy-5-methoxy-10-methyl-1,8,9,9a-tetrahydro-2H-9,3a¹-(azanoethano)phenanthro[4,5-bcd]furan-3(3aH)-one']]){
  const base=rt.input(linked);
  const current=namePreparedStructure(base,lang);
  if(lang==='zh')assert.equal(current.name,'(4R,4aS,7aR,12bS)-4a-羟基-9-甲氧基-3-甲基-2,3,4,4a,5,6-六氢-1H-4,12-甲桥[1]苯并呋喃并[3,2-e]异喹啉-7(7aH)-酮');
  else assert.match(current.name,/4,12-methano/);
  for(const name of [prior,current.name]){
    const r=await readName(name,read);
    assert.ok(r.smiles&&!r.ambiguous,name);
    assert.equal(rt.canonical(r.smiles),rt.canonical(linked));
    assert.equal(legacyConnectionIssue(base.input,lang,name),name===prior);
  }
  assert.equal(matchesFormerBridge(base.input,lang,prior.replace('9aS','9aR')),false);
  assert.equal(matchesFormerBridge(base.input,lang,prior.replace('3a¹S','3a¹R')),false);
  assert.equal(matchesFormerBridge(base.input,lang,prior.replace('9,3a¹','8,3a¹')),false);
}
const triple='4-甲基三吡啶并[4′,3′:3,4;4′′,3′′:5,6;4′′′,3′′′:7,8]环辛熳并[1,2-d]嘧啶-2-胺';
for(const name of [triple.replace('三吡啶','二吡啶'), triple.replace('5,6','3,6'),
    triple.replace('4′′,3′′','4′,3′'), triple.replace('7,8','7,7'),
    triple.replace('3,4;', '3,4;;'), triple+';乙醇','苯;乙醇'])
  assert.equal((await readName(name,read)).smiles,'',name);
const alt='C1=CC=CC=2C1=C1C(C=NC=C1)=CC=C1C2C=NC=C1';
assert.equal(rt.canonical(await localizeOctagon(alt)),rt.canonical('c1ccc2c(c1)-c1cnccc1C=Cc1cnccc1-2'));
for(const smi of ['C1=CC=CC=CC=C1','F/C=C/'+alt, '[13CH3]'+alt, '[NH3+]'+alt, 'C[C@@H](F)'+alt])
  assert.equal(await localizeOctagon(smi),smi,smi);
// Exercise permutations with equivalent orientations, including repeated
// fusion prefixes and charge-neutral aromatic forms. Count distinct graphs.
const arms=['c1ccccc1','c1cnccc1','c1ccncc1','c1ncccc1'];
const links=['C(=O)O','OC(=O)','C(=O)S','SC(=O)','CC','C=C','C(=O)N','NC(=O)','-'+arms[1]+'-'];
const byGraph=new Map(), byName=new Map();
let combined=0;
const heads=['c1ccc2c(c1)','c1cnc2c(c1)','Nc1nc(C)c2c(n1)','Nc1ncc2c(n1)','Fc1ccc2c(c1)'];
const five=['c1cocc1','c1cscc1','c1occc1','c1sccc1','c1c[nH]cc1','c1c[nH]nc1','c1cnoc1','c1nocc1','c1csnc1','c1ncoc1','c1cnsc1'];
const groups=[[heads,arms,arms],[heads.filter(f=>f!=='Nc1ncc2c(n1)'),arms.slice(0,2),five]];
for(const [begins,lefts,rights] of groups)for(const first of begins){
  for(const second of lefts)for(const third of rights)for(const mid of links){
    const s=first+'-'+second+mid+third+'-2', key=rt.canonical(s), p=rt.input(s);
    assert.ok(key&&p.input,s);
    const pair=[];
    for(const lang of ['zh','en']){
      const r=namePreparedStructure(p,lang);
      assert.ok(r.ok,s+' '+r.reason);
      pair.push(r.name);
      const parsed=await readName(r.name,read);
      assert.ok(parsed.smiles&&!parsed.ambiguous,r.name);
      assert.equal(rt.canonical(parsed.smiles),key,r.name);
      if(byName.has(r.name))assert.equal(byName.get(r.name),key,r.name);
      byName.set(r.name,key);
    }
    if(byGraph.has(key))assert.deepEqual(pair,byGraph.get(key),s);
    byGraph.set(key,pair);
    combined++;
  }
}
assert.deepEqual([combined,byGraph.size,byName.size],[1512,1475,2950]);
console.log({structures:cases.length,standards:standards.length,permutations:count,reverse:back,combined,distinct:byGraph.size,bilingualReads:combined*2});
