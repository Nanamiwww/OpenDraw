// CCS 2017 pp.57, 79–82, 197, 229–230, 270 and 284–287.
// Numbered ester, ring and stereo controls are rule applications.
// The N–B–N dichloro and diboronate structures are 6 and 7 in the SI to
// 10.1021/jacs.4c06997. Literature graph subset adapted from Wang & Zhu,
// NMRexp, 10.5281/zenodo.17296666, CC BY 4.0. See rule22/README.md.
// They are regression cases. No new blind score is inferred here.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {enrichLinks,textRanges} from '../frontend/dist/js/name-ranges.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {namingInputGroup,namingGroups} from '../frontend/dist/js/namer.js';

const rt=await createRuntime();
const bytes=async f=>readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url));
const graph=mol=>{const d=new Doc();addMolToDoc(d,mol,{});return d;};
const cases=[
 ["O=C(OCc1ccccc1)N1C[C@@H]1C1CCCCC1", "(2S)-2-环己基氮杂环丙烷-1-甲酸苯甲酯"],
 ["O=C(OCc1ccccc1)N1C[C@H]1C1CCCCC1", "(2R)-2-环己基氮杂环丙烷-1-甲酸苯甲酯"],
 ["C[N@@]1[C@H](C1)C", "(1R,2S)-1,2-二甲基氮杂环丙烷"],
 ["C[N@]1[C@H](C1)C", "(1S,2S)-1,2-二甲基氮杂环丙烷"],
 ["C[N@@]1C(C1)C", "(1R)-1,2-二甲基氮杂环丙烷"],
 ["C[N@]1C(C1)C", "(1S)-1,2-二甲基氮杂环丙烷"],
 ["O=[S@]1CC(C)CC1", "(1R)-3-甲基硫杂环戊烷 1-氧化物"],
 ["O=[S@@]1CC(C)CC1", "(1S)-3-甲基硫杂环戊烷 1-氧化物"],
 ["C[P@]1(=O)CC(C)CC1", "(1R)-1,3-二甲基磷杂环戊烷 1-氧化物"],
 ["C[P@@]1(=O)CC(C)CC1", "(1S)-1,3-二甲基磷杂环戊烷 1-氧化物"],
 ["C1CC[C@H](C)[P@]1(=O)C", "(1S,2S)-1,2-二甲基磷杂环戊烷 1-氧化物"],
 ["COc1ccc([S@](=O)N2CCCCC2)cc1", "1-[(S)-(4-甲氧基苯基)亚磺酰基]哌啶"],
 ["C[S@@](=O)N1CCOCC1", "4-[(R)-甲基亚磺酰基]吗啉"],
 ["O=C1CCCCCCCC#CC#CCCCO1", "1-氧杂环十六碳-10,12-二炔-2-酮"],
 ["O=C(OCCC[C@H]1CCS(=O)(=O)C1)c1cccs1", "噻吩-2-甲酸{3-[(3S)-1,1-二氧亚基-1λ⁶-硫杂环戊烷-3-基]丙基}酯"],
 ["COc1ccc(NC(=O)Sc2ccc(Cl)cc2)cc1", "N-(4-甲氧基苯基)硫代氨基甲酸-S-(4-氯苯基)酯"],
 ["COc1ccc(NC(=S)Oc2ccc(Cl)cc2)cc1", "N-(4-甲氧基苯基)硫代氨基甲酸-O-(4-氯苯基)酯"],
 ["CCOC(=O)/C(C)=C(\\C(=O)OCc1ccccc1)c1cccs1", "(E)-2-甲基-3-(噻吩-2-基)丁-2-烯二酸-4-苯甲-1-乙酯"],
 ["CC(C)(C)c1cc2c3c(c1)-c1cccc(Cl)c1NB3Nc1c(Cl)cccc1-2", "2-叔丁基-7,10-二氯-8H,9H-8,9-二氮杂-8a-硼杂苯并[fg]并四苯"],
 ["CC(C)(C)c1cc2c3c(c1)-c1cccc(B5OC(C)(C)C(C)(C)O5)c1NB3Nc1c(B5OC(C)(C)C(C)(C)O5)cccc1-2", "2-叔丁基-7,10-二(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基)-8H,9H-8,9-二氮杂-8a-硼杂苯并[fg]并四苯"],
 ["N#Cc1cc2c3c(c1)-c1cccc(Br)c1NB3Nc1c(B5OC(C)(C)C(C)(C)O5)cccc1-2", "7-溴-10-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基)-8H,9H-8,9-二氮杂-8a-硼杂苯并[fg]并四苯-2-甲腈"],
 // 10.1039/d4ob01068j
 ["Cc1ccc(NC(=O)SCc2ccccc2)cc1", "N-(4-甲基苯基)硫代氨基甲酸-S-苯甲酯"],
 // 10.1039/d4ob01068j
 ["Cc1cccc(NC(=O)SCc2ccccc2)c1", "N-(3-甲基苯基)硫代氨基甲酸-S-苯甲酯"],
 // 10.1021/acs.orglett.3c01586
 ["CC1(C)OCC2c3ccc(C#N)cc3-c3ccccc3C(=O)N21", "3,3-二甲基-5-氧亚基-5,13b-二氢-1H,3H-二苯并[c,e][1,3]噁唑并[3,4-a]氮杂䓬-11-甲腈"],
 // 10.1021/acs.orglett.3c01586
 ["CC1(C)OCC2c3cccc(C#N)c3-c3ccccc3C(=O)N21", "3,3-二甲基-5-氧亚基-5,13b-二氢-1H,3H-二苯并[c,e][1,3]噁唑并[3,4-a]氮杂䓬-10-甲腈"],
 // 10.1002/adsc.202001594
 ["CC1=C2C=C3C(=O)CC[C@@H]3[C@@H]3C[C@@H](O)[C@H]([C@@H]23)[C@@H](C[C@H](C)O)O1", "(2R,2aS,2a¹S,3R,9aR,9bS)-2-羟基-3-[(2S)-2-羟基丙基]-5-甲基-1,2,2a,3,8,9,9a,9b-八氢as-二环戊熳并苯并[3,4-cd]吡喃-7(2a¹H)-酮"],
 // 10.1002/adsc.202001594
 ["CC1=C2C=C3C(=O)CC[C@H]3[C@H]3C[C@@H](O)[C@H]([C@@H]23)[C@@H](C[C@@H](C)O)O1", "(2R,2aS,2a¹S,3R,9aS,9bR)-2-羟基-3-[(2R)-2-羟基丙基]-5-甲基-1,2,2a,3,8,9,9a,9b-八氢as-二环戊熳并苯并[3,4-cd]吡喃-7(2a¹H)-酮"],
 // 10.1021/acs.orglett.0c02828
 ["N#CC1=CN(Cc2ccccc2)[C@@H]2Oc3cccc(Cl)c3[C@H]3CC(=O)C[C@H]1[C@@H]32", "(3aS,3a¹S,6aR,11bS)-6-苄基-11-氯-2-氧亚基-1,2,3,3a,3a¹,6,6a,11b-八氢[1]苯并吡喃并[4,3,2-ij]异喹啉-4-甲腈"],
 // 10.1021/acs.orglett.0c02828
 ["N#CC1=CN(Cc2ccccc2)[C@H]2Oc3cccc(Cl)c3[C@@H]3CC(=O)C[C@H]1[C@@H]32", "(3aS,3a¹S,6aS,11bR)-6-苄基-11-氯-2-氧亚基-1,2,3,3a,3a¹,6,6a,11b-八氢[1]苯并吡喃并[4,3,2-ij]异喹啉-4-甲腈"],
 // 10.1002/chem.202003271
 ["Brc1ccccc1-c1cccc2c1nnc1cncn12", "6-(2-溴苯基)咪唑并[5,1-c][1,2,4]苯并三嗪"],
 // 10.1002/chem.201605751
 ["CO[C@]12CCC[C@H]3[C@]4(C)C=CC(=O)[C@H](C)[C@H]4C[C@@H](OC(C)(C)O1)[C@]32C", "(3aR,3a¹S,6aR,7aR,8R,11aR,11bS)-3a-甲氧基-3a¹,5,5,8,11a-五甲基-2,3,3a,3a¹,6a,7,7a,8,11a,11b-十氢-5H-菲并[1,10-de][1,3]二氧杂环己熳-9(1H)-酮"],
 // 10.1002/anie.201408614
 ["CCCc1cn(C2C=CC3=C(c4ccc(NC(C)=O)cc4)c4ccc(NCc5ccccc5)n4[B-](F)(F)N32)nn1", "N-{4-[5-(苄氨基)-4,4-二氟-3-(4-丙基-1H-1,2,3-三唑-1-基)-3H,4H-3a,4a-二氮杂-4-硼烷负离子杂-s-二环戊熳并苯-8-基]苯基}乙酰胺"],
 // 10.1002/anie.202201574
 ["CCCCCCC1(CC(=C(F)F)c2ccc(C#N)cc2)CN(C2CC2)C(=O)c2ccccc2C1=O", "4-[3-(2-环丙基-4-己基-1,5-二氧亚基-2,3,4,5-四氢-1H-2-苯并氮杂䓬-4-基)-1,1-二氟丙-1-烯-2-基]苯甲腈"],
 // 10.1002/anie.202201574
 ["CC1(CC(=C(F)F)c2ccc(-c3ccccc3)cc2)CN(C(C)(C)C)C(=O)c2ccccc2C1=O", "4-[2-([1,1′-联苯]-4-基)-3,3-二氟丙-2-烯-1-基]-2-叔丁基-4-甲基-3,4-二氢-1H-2-苯并氮杂䓬-1,5(2H)-二酮"],
 // 10.1002/adsc.202001594
 ["O=C1CC[C@H]2C1=CC1=C(c3cccs3)O[C@@H](CC(=O)c3cccs3)[C@@H]3CC(=O)[C@@H]2[C@@H]13", "(2aR,2a¹S,3S,9aR,9bS)-3-[2-氧亚基-2-(噻吩-2-基)乙基]-5-(噻吩-2-基)-2a,3,8,9,9a,9b-六氢as-二环戊熳并苯并[3,4-cd]吡喃-1,7(2H,2a¹H)-二酮"],
 // 10.1021/acs.orglett.2c00856
 ["COC(=O)C1(C(=O)OC)CC2=CC(=O)[C@@]3(O[Si](C)(C)C(C)(C)C)CCC[C@@H]1[C@@H]23", "(2a¹S,4aR,7aR)-4a-[叔丁基(二甲基)硅氧基]-4-氧亚基-2,2a¹,4,4a,5,6,7,7a-八氢-1H-环戊熳并[cd]茚-1,1-二甲酸二甲酯"],
 // 10.1002/chem.201502956
 ["Clc1ccc2c(c1)-c1nc3cccnc3n1Cc1cnnn1-2", "7-氯-15H-吡啶并[3′,2′:4,5]咪唑并[1,2-d][1,2,3]三唑并[1,5-a][1,4]苯并二氮杂䓬"],
];
let reads=0,drawings=0;
for(const [s,zh] of cases){
  const ref=rt.canonical(s);
  for(const lang of ['zh','en']){
    const r=rt.name(s,lang);
    assert.ok(r.name,s+' '+r.reason);
    if(lang==='zh')assert.equal(r.name,zh,s);
    const p=await readName(r.name,bytes);
    assert.ok(p.smiles&&!p.ambiguous,r.name);
    assert.equal(rt.canonical(p.smiles),ref,r.name);reads++;
    const d=graph(smilesToMol(p.smiles));
    for(const doc of [d,Doc.fromJSON(d.toJSON()),graph(parseMolfile(makeSdf(d,undefined,{version:'V3000'})))]){
      const groups=namingGroups(doc,[...doc.atoms.keys()]);
      assert.equal(groups.length,1);
      const input=namingInputGroup(doc,groups[0]).input;
      assert.ok(input,r.name);
      assert.equal(rt.nameStructure(input,lang).name,r.name,s+' '+drawings);
      assert.equal(rt.nameStructure(permuteInput(input,5017),lang).name,r.name);
      drawings++;
    }
  }
}
// Check the IDs behind the label, including the nontrivial ordering of
// acid locants and alcohol names. Screen geometry is checked separately.
for(const [s,zh] of cases){
  if(!/环己基氮杂环丙烷-1-甲酸苯甲酯|丁-2-烯二酸-4-苯甲-1-乙酯|8H,9H-8,9-二氮杂-8a-硼杂苯并/.test(zh))continue;
  const p=rt.input(s);
  const el=new Map(p.input.atoms.map(a=>[a.origin.docId,a.el]));
  for(const l of ['zh','en']){
    const r=namePreparedStructure(p,l,true);
    assert.equal(r.name,namePreparedStructure(p,l).name);
    const result={assignments:{[l]:r.meta.assignment}};
    enrichLinks(p.input,result,{[l]:r.name});
    const map=result.assignments[l],ranges=textRanges(r.name,map,l);
    const atoms=(key)=>ranges.find(x=>x.label.includes(key))?.ids.map(i=>el.get(i));
    if(zh.includes('8H,9H')){
      assert.deepEqual(atoms('8H,9H'),['N','N']);
      if(zh.includes('基)-8H,9H')&&!zh.endsWith('腈')){
        assert.equal(atoms(l==='zh'?'四甲基':'tetramethyl')?.length,18);
      }
      const parent=ranges.find(x=>x.kind==='parent');
      assert.ok(parent.label.startsWith('8,9-'));
      assert.equal(parent.ids.length,21);
      if(zh.endsWith('腈')){
        assert.deepEqual(atoms(l==='zh'?'甲腈':'carbonitrile').sort(),['C','N']);
        assert.deepEqual(ranges.find(x=>x.label==='2-').ids.map(i=>el.get(i)),['C']);
        assert.ok(!parent.label.includes('2-'));
      }
    }else{
      assert.deepEqual(atoms(l==='zh'?'苯甲':'benzyl'),Array(7).fill('C'));
      if(zh.includes('环己基')){
        assert.deepEqual(atoms(l==='zh'?'环己基':'cyclohexyl'),Array(6).fill('C'));
        assert.deepEqual(atoms(zh.slice(0,4)),['C']);
      }else{
        assert.deepEqual(atoms(l==='zh'?'乙':'1-ethyl'),['C','C']);
        assert.deepEqual(atoms(l==='zh'?'(E)':'(2E)'),['C','C']);
      }
      assert.deepEqual(textRanges(' '+r.name,map,l),[]);
    }
  }
}
// Keep previously emitted short N-carbamate names usable only where
// there is a unique position. The N-alkyl analogues require a locant.
for(const [s,zh] of cases.slice(0,2)){
  for(const word of [zh.replace('(2','('),rt.name(s,'en').name.replace('(2','(')]){
    const p=await readName(word,bytes);
    assert.ok(p.smiles&&!p.ambiguous,word);
    assert.equal(rt.name(p.smiles,'zh').name,zh);
  }
}
const rejected=[
 '(1S)-2-环己基氮杂环丙烷-1-甲酸苯甲酯','(S)-1,2-二甲基氮杂环丙烷','(R)-1-ethyl-2-phenylaziridine',
 'N-甲基硫代氨基甲酸甲酯','N-甲基硫代氨基甲酸-N-乙酯',
 '(E)-2-甲基-3-(噻吩-2-基)丁-2-烯二酸-1-苯甲-1-乙酯','(E)-2-甲基-3-(噻吩-2-基)丁-2-烯二酸-4-乙-2-苯甲酯',
 '(2a²S,4aR,7aR)-环戊熳并[cd]茚-1,1-二甲酸二甲酯',
 '13-氯-15H-吡啶并[3′,2′:4,5]咪唑并[1,2-d][1,2,3]三唑并[1,5-a][1,4]苯并二氮杂䓬-18-甲腈'
];
for(const w of rejected)assert.ok(!(await readName(w,bytes)).smiles,w);
console.log('Ring, numbering and stereo:',cases.length,'structures,',reads,'readings,',drawings,
 'drawing / file checks with reordering, 4 short names,',rejected.length,'invalid or ambiguous names.');
