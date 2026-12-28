// Literal structures for a second check independent of the forward renderer.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readName} from '../frontend/dist/js/opsin.js';
import {nameSrc,nameStale} from '../frontend/dist/js/identity.js';
import {validBondingGraph} from '../frontend/dist/js/naming-bonding-r22.js';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {arrangeHydrate} from '../frontend/dist/js/hydrate-display.js';
import {atomsBox} from '../frontend/dist/js/arrange.js';
import {addMolToDoc,smilesToMol,docToMolfile,identifiers,applyLabel} from '../frontend/dist/js/io.js';
const rt=await createRuntime();
const parse=name=>readName(name,async file=>readFile(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
// Current-rule regression kept separate from the unchanged 1.0.29
// expectations. CCS (2017), pp. 127, 229–231: the stem and the terminal
// radical suffix have distinct abbreviation rules. Test both arm orders.
for (const [m,n,zh] of [
  [1,1,'硫酸二甲酯'], [2,2,'硫酸二乙酯'], [10,10,'硫酸二癸酯'],
  [11,11,'硫酸二(十一烷基)酯'], [12,12,'硫酸二(十二烷基)酯'],
  [11,12,'硫酸(十二烷基)(十一烷基)酯'], [12,11,'硫酸(十二烷基)(十一烷基)酯'],
  [22,0,'硫酸氢二十二烷酯']
]) {
  const s='C'.repeat(m)+'OS(=O)(=O)O'+'C'.repeat(n);
  assert.equal(rt.name(s,'zh').name,zh);
  for(const word of [zh,rt.name(s,'en').name]){
    const r=await parse(word);
    assert.ok(r.smiles&&!r.ambiguous,word);
    assert.equal(rt.canonical(r.smiles),rt.canonical(s),word);
  }
}
// All unordered pairs from methyl through decyl. Swapping the two
// fragments must not change the word, and neither language may drop a C.
for(let left=1;left<=10;left++)for(let right=left;right<=10;right++){
  const pair=(a,b)=>'C'.repeat(a)+'OS(=O)(=O)O'+'C'.repeat(b);
  const s=pair(left,right);
  for(const lang of ['zh','en']){
    const word=rt.name(s,lang).name;
    assert.ok(word,s);
    assert.equal(rt.name(pair(right,left),lang).name,word);
    const inverse=await parse(word);
    assert.ok(inverse.smiles&&!inverse.ambiguous,word);
    assert.equal(rt.canonical(inverse.smiles),rt.canonical(s),word);
  }
}
for(const [zh,s] of [
  ['硫酸乙甲酯','COS(=O)(=O)OCC'],['硫酸癸壬酯','CCCCCCCCCOS(=O)(=O)OCCCCCCCCCC'],
  ['硫酸乙苯酯','c1ccccc1OS(=O)(=O)OCC'],['硫酸叔丁甲酯','COS(=O)(=O)OC(C)(C)C'],
  ['硫酸甲苯酯','COS(=O)(=O)Oc1ccccc1'],['硫酸氢苯甲酯','O=S(=O)(O)OCc1ccccc1'],
  ['硫酸苯甲甲酯','COS(=O)(=O)OCc1ccccc1'],['硫酸环己乙烯酯','C=COS(=O)(=O)OC1CCCCC1'],
  ['硫酸乙烯基丙基酯','C=COS(=O)(=O)OCCC'],['硫酸乙(丙-2-烯-1-基)酯','C=CCOS(=O)(=O)OCC'],
  ['碳酸乙烯基丙基酯','C=COC(=O)OCCC'],['碳酸叔丁乙酯','CCOC(=O)OC(C)(C)C']
]){
  assert.equal(rt.name(s,'zh').name,zh);
  const inverse=await parse(zh);
  assert.ok(inverse.smiles&&!inverse.ambiguous,zh);
  assert.equal(rt.canonical(inverse.smiles),rt.canonical(s),zh);
}
for(const [word,s] of [
  ['硫酸甲乙酯','CCOS(=O)(=O)OC'],['硫酸乙基烯丙基酯','C=CCOS(=O)(=O)OCC'],
  ['硫酸乙烯酯','O=S1(=O)OCCO1'],['硫酸二乙烯酯','C=COS(=O)(=O)OC=C']
])assert.equal(rt.canonical((await parse(word)).smiles),rt.canonical(s),word);
for(const word of ['硫酸苯甲酯','硫酸乙烯丙酯','碳酸乙烯丙酯','硫酸氢乙甲酯',
    '硫酸钠乙甲酯','硫酸乙甲酯根离子','硫酸二甲乙酯','硫酸乙甲丙酯','硫酸乙酯','硫酸(乙甲)酯'])
  assert.ok(!(await parse(word)).smiles,word);
// Neutral monoesters of carbonic acid retain H. Do not infer this H
// from an anionic O, or misidentify a mixed anhydride as an ester.
// CCS 2017 §6.5.4.2, IUPAC P-65.6.3.3.5. PubChem CID 105349 (ethyl).
for (const [zh,en,s] of [
  ['碳酸氢甲酯','methyl hydrogen carbonate','COC(=O)O'],
  ['碳酸氢乙酯','ethyl hydrogen carbonate','O=C(O)OCC'],
  ['碳酸氢苯甲酯','benzyl hydrogen carbonate','O=C(O)OCc1ccccc1'],
  ['碳酸氢苯酯','phenyl hydrogen carbonate','O=C(O)Oc1ccccc1'],
  ['碳酸氢[(2R)-2-氯丙基]酯','(2R)-2-chloropropyl hydrogen carbonate','C[C@@H](Cl)COC(=O)O'],
  ['碳酸氢[(2S)-丁-2-基]酯','(2S)-butan-2-yl hydrogen carbonate','C[C@H](OC(=O)O)CC']
]) {
  assert.equal(rt.name(s,'zh').name,zh);
  assert.equal(rt.name(s,'en').name,en);
  for(const word of [zh,en]){
    const inv=await parse(word);
    assert.ok(inv.smiles&&!inv.ambiguous,word);
    assert.equal(rt.canonical(inv.smiles),rt.canonical(s),word);
  }
}
for(const word of ['碳酸氢乙甲酯','碳酸氢二乙酯','碳酸氢乙酯根离子'])
  assert.ok(!(await parse(word)).smiles,word);
for(const [zh,en,s] of [
  ['碳酸','carbonic acid','O=C(O)O'],
  ['乙基碳酸根离子','ethyl carbonate','CCOC(=O)[O-]'],
  ['碳酸二乙酯','diethyl carbonate','CCOC(=O)OCC']
]){
  assert.equal(rt.name(s,'zh').name,zh);
  assert.equal(rt.name(s,'en').name,en);
}
for(const s of ['COC(=O)OO','OC(=O)OC(=O)OC','O=C(O)OC(=O)C','COC(=O)O[2H]','C[18O]C(=O)O']){
  for(const lang of ['zh','en'])assert.ok(!rt.name(s,lang).ok,s);
}
// Ethynyl attaches via the sp carbon. It is not propargyl: moving
// the methylene to the other arm leaves the formula unchanged.
for (const [word,s] of [
  ['碳酸氢乙炔基酯','C#COC(=O)O'],['硫酸氢乙炔基酯','C#COS(=O)(=O)O'],
  ['硫酸乙乙炔基酯','C#COS(=O)(=O)OCC'],['碳酸乙炔基甲基酯','COC(=O)OC#C'],
  ['硫酸乙炔基丙酯','C#COS(=O)(=O)OCCC'],['硫酸乙烯乙炔基酯','C#COS(=O)(=O)OC=C'],
  ['硫酸苯甲乙炔基酯','C#COS(=O)(=O)OCc1ccccc1'],['硫酸二乙炔基酯','C#COS(=O)(=O)OC#C'],
  ['碳酸二乙炔基酯','C#COC(=O)OC#C'],['碳酸[(2Z)-丁-2-烯-1-基]乙炔基酯','C#COC(=O)OC/C=C\\C']
]){
  assert.equal(rt.name(s,'zh').name,word);
  for (const name of [word,rt.name(s,'en').name]){
    const result=await parse(name);
    assert.ok(result.smiles&&!result.ambiguous,name);
    assert.equal(rt.canonical(result.smiles),rt.canonical(s),name);
  }
}
for(const [acid,center]of [['碳酸','C(=O)'],['硫酸','S(=O)(=O)']]){
  for(const [arm,first,last]of [['乙炔基丙基','C#C','CCC'],['乙基炔丙基','CC','CC#C'],['苯基乙烯基','c1ccccc1','C=C']]){
    const name=acid+arm+'酯',result=await parse(name);
    assert.ok(result.smiles&&!result.ambiguous,name);
    assert.equal(rt.canonical(result.smiles),rt.canonical(first+'O'+center+'O'+last),name);
  }
  for(const term of ['乙炔丙','乙炔丙基','苯乙烯基','苯乙炔基','氢乙炔','二乙炔','氢甲乙炔基','乙炔基甲乙']){
    const word=acid+term+'酯';assert.ok(!(await parse(word)).smiles,word);
  }
}
assert.equal(rt.canonical((await parse('乙炔')).smiles),rt.canonical('C#C'));
// CCS §2.1 p.29. The reference skeletons below use a different atom order
// from the shared reader rules. Also compare the actual document and both
// molfile representations, where explicit H atoms could change numbering.
const bonding=[
  ['甲基-λ⁶-硫烷','methyl-λ⁶-sulfane','C[SH5]'],
  ['三苯基-λ⁵-磷烷','triphenyl-λ⁵-phosphane','c1ccc([PH2](c2ccccc2)c2ccccc2)cc1'],
  ['1λ⁴,3-噻嗪','1λ⁴,3-thiazine','[SH]1=CN=CC=C1'],
  ['8δ²-苯并[9]轮烯','8δ²-benzo[9]annulene','C1=CC=C2C(=C1)C=CC=C=CC=C2'],
  ['2λ⁴δ²,5λ⁴δ²-噻吩并[3,4-c]噻吩','2λ⁴δ²,5λ⁴δ²-thieno[3,4-c]thiophene','C12=C(C=S=C1)C=S=C2'],
  ['2λ⁴δ²-噻吩并[3,4-c]噻吩','2λ⁴δ²-thieno[3,4-c]thiophene','C1=S=Cc2cscc21'],
  ['5λ⁵δ²-磷杂环戊熳并[3,4-c]噻吩','5λ⁵δ²-phospholo[3,4-c]thiophene','C1=[PH]=Cc2cscc21'],
  ['5H-3δ²-噻吩','5H-3δ²-thiophene','S1C=C=CC1'],
  ['2,4-二甲基-1λ⁴,3-噻嗪','2,4-dimethyl-1λ⁴,3-thiazine','[SH]1=C(C)N=C(C)C=C1'],
  ['1-溴-6-氯-4-乙基-2λ⁴δ²-噻吩并[3,4-c]噻吩','1-bromo-6-chloro-4-ethyl-2λ⁴δ²-thieno[3,4-c]thiophene','C1(Br)=S=Cc2c(CC)sc(Cl)c21'],
];
for(const [el,ns] of Object.entries({S:[4,6],Se:[4,6],Te:[4,6],P:[5],As:[5],Sb:[5],Bi:[5]})){
  for(const n of ns)for(let k=0;k<=n;k++){
    const src=(k?'C':'')+'['+el+(n===k?'':'H'+(n-k))+']'+'(C)'.repeat(Math.max(0,k-1));
    if(src!=='C[SH5]')bonding.push([null,null,src]);
  }
}
for(const [zh,en,s] of bonding){
  const d=new Doc();addMolToDoc(d,smilesToMol(s),{});
  const canonical=rt.canonical(s),input=rt.input(s).input;
  if(zh==='三苯基-λ⁵-磷烷'){
    // Both orientations should keep the three C–P bonds legible.
    for(const sign of [1,-1]){
      const copy=Doc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
      for(const a of copy.atoms.values())a.y*=sign;
      const centre=[...copy.atoms.values()].find(a=>a.el==='P'),sc=buildScene(copy);
      const [h,num]=sc.labels.get(centre.id).runs.filter(r=>r.row);
      assert.equal(h.s+num.s,'H2');
      assert.ok(Math.abs((h.x+num.x+num.w)/2-centre.x)<1e-5);
      const ids=copy.neighbors(centre.id).map(v=>'b'+v.bond.id);
      const lengths=sc.items.filter(t=>ids.includes(t.ref)).map(t=>Math.hypot(t.x2-t.x1,t.y2-t.y1));
      assert.equal(lengths.length,3);
      assert.ok(Math.min(...lengths)>copy.style.bondLength*.5);
    }
  }
  assert.equal(identifiers(d).smiles,canonical,s);
  const back=['V2000','V3000'].map(version=>{
    const text=docToMolfile(d,null,{version}).molblock,record=rt.inputDocument({format:'mol',text});
    assert.equal(record.importEvidence.atoms,d.atoms.size,s+' '+version);
    return record.input;
  });
  for(const [lang,reference] of [['en',en],['zh',zh]]){
    const out=rt.nameStructure(input,lang);
    assert.ok(out.ok,s+' '+out.reason);
    if(reference)assert.equal(out.name,reference,s);
    for(const p of [...back,permuteInput(input,112),permuteInput(input,712)]){
      assert.equal(rt.nameStructure(p,lang).name,out.name,s);
    }
    for(const word of new Set([out.name,out.name.normalize('NFKC')])){
      const answer=await parse(word);
      assert.ok(answer.smiles&&!answer.ambiguous,word);
      assert.equal(rt.canonical(answer.smiles),canonical,word);
    }
  }
}
assert.equal(rt.canonical((await parse('1λ⁴,3-硫氮杂己(熳)环')).smiles),rt.canonical(bonding[2][2]));
// A valence record from a file and a user-typed PH4 label have the
// same chemistry but different export conventions. An edit clears the
// file preference, including after save / reload.
{
  const d=new Doc();addMolToDoc(d,smilesToMol('C[PH4]'),{});
  const reload=doc=>Doc.fromJSON(JSON.parse(JSON.stringify(doc.toJSON())));
  const typed=reload(d),ph=[...typed.atoms.values()].find(a=>a.el==='P');
  applyLabel(typed,ph,'PH4');
  for(const [sheet,extra] of [[d,0],[reload(d),0],[typed,4],[reload(typed),4]]){
    for(const version of ['V2000','V3000']){
      const text=docToMolfile(sheet,null,{version}).molblock;
      const imported=rt.inputDocument({text,format:'mol'});
      assert.equal(imported.importEvidence.atoms,2+extra);
      assert.equal(rt.nameStructure(imported.input,'zh').name,'甲基-λ⁵-磷烷');
      if(version==='V3000')assert.match(text,/^M  V30 \d+ P .*VAL=5/m);
    }
  }
}
for(const [name,smiles] of [
  ['methyl-λ 6-sulfane','C[SH5]'],
  ['methylλ4sulfane','C[SH3]'],
  ['trimethylamine oxide','C[N+](C)(C)[O-]'],
  ['pyridine N-oxide','[O-][n+]1ccccc1'],
  ['triphenylphosphine oxide','O=P(c1ccccc1)(c1ccccc1)c1ccccc1'],
  ['methylphosphane oxide','C[PH2]=O'],
  ['dimethyl sulfoxide','CS(=O)C'],
  ['methyl-λ<4>-sulfane','C[SH3]'],
  ['methyl-λ<5>-phosphane','C[PH4]'],
  ['1-methyl-1λ<6>-thiane','C[SH3]1CCCCC1'],
  ['甲基-λ<6>-硫烷','C[SH5]'],
  ['1λ(sup 4),3-噻嗪','[SH]1=CN=CC=C1'],
  ['METHYL-Λ4-SULFANE','C[SH3]'],
  ['甲基―Λ⁴―硫烷','C[SH3]'],
  ['甲基λ4硫烷','C[SH3]'],
  ['三苯基-lambda5-磷烷','c1ccccc1[PH2](c1ccccc1)c1ccccc1'],
  ['methyl-lambda5-phosphane','C[PH4]'],
  ['triphenyl-λ⁵-phosphane oxide','O=P(c1ccccc1)(c1ccccc1)c1ccccc1'],
  ['methyl-λ4-sulfane 1-oxide','C[SH]=O'],
  ['methyl-λ6-sulfane 1,1-dioxide','C[SH](=O)=O'],
]){
  const hit=await parse(name);
  assert.ok(hit.smiles&&!hit.ambiguous,name);
  assert.equal(rt.canonical(hit.smiles),rt.canonical(smiles),name);
}
// Do not let the suffix of benzothiazine consume the entire fused
// parent. Test both oxidation numbers and both saturated carbon sites.
for(const atom of [0,3,4])for(const [en,zh,g] of atom?[
  ['dimethyl','二甲基','C'],['diethyl','二乙基','CC'],['difluoro','二氟','F']
]:[['','','']]){
  const starts=word=>atom?atom+','+atom+'-'+word+'-':'';
  const arms=i=>atom===i?'('+g+')('+g+')':'';
  for(const [head,a,b,end,ending] of [
    ['S1','','','',''],
    ['O=S1','1-oxo-','1-氧亚基-','λ⁴',' 1-oxide'],
    ['O=S1(=O)','1,1-dioxo-','1,1-二氧亚基-','λ⁶',' 1,1-dioxide']
  ]){
    const graph=head+'NC'+arms(3)+'C'+arms(4)+'c2ccccc21';
    const ref=rt.canonical(graph);
    assert.ok(ref,graph);
    const inputs=[
      starts(en)+a+'3,4-dihydro-2H-1'+end+',2-benzothiazine',
      starts(en)+'3,4-dihydro-2H-1,2-benzothiazine'+ending,
      ...['苯并噻嗪','苯并硫氮杂环己熳'].map(stem=>starts(zh)+b+'3,4-二氢-2H-1'+end+',2-'+stem)
    ];
    for(const lang of ['en','zh']){
      const name=rt.name(graph,lang);
      assert.ok(name.ok,graph);
      inputs.push(name.name);
    }
    for(const name of new Set(inputs)){
      const hit=await parse(name);
      assert.ok(hit.smiles&&!hit.ambiguous,name);
      assert.equal(rt.canonical(hit.smiles),ref,name);
    }
  }
}
for(const site of ['2','4a','5','6','7','8','8a','9']){
  for(const tail of ['dimethyl-1,1-dioxo-3,4-dihydro-2H-1λ⁶,2-benzothiazine','二甲基-1,1-二氧亚基-3,4-二氢-2H-1λ⁶,2-苯并噻嗪']){
    const name=site+','+site+'-'+tail;
    assert.ok(!(await parse(name)).smiles,name);
  }
}
for(const sm of ['[NH4+].[Cl-]','C[N+](=O)[O-]','C[B-](F)(F)F','C[PH4]','[BH4-]'])assert.ok(validBondingGraph(sm),sm);
for(const sm of ['C[OH6+][O-]','C[NH5+](=O)[O-]','C[OH4+]','C[NH2]C','C[SH8]'])assert.ok(!validBondingGraph(sm),sm);
const invalidBonding=[
  'methylphosphane dioxide',
  'methylsilane oxide',
  'methylazane oxide',
  'methylazane dioxide',
  'methyloxidane dioxide',
  'methylammonia oxide',
  'methylgermane oxide',
  'methylborane oxide',
  'methyloxane dioxide',
  'methyl-λ<3>-sulfane',
  'methyl-λ<5>-sulfane',
  'methyl-λ<4>-phosphane',
  'methyl-λ<2>-phosphane',
  'methyl-λ<1>-sulfane',
  'methyl-λ<2>-azane',
  'methyl-λ<1>-oxidane',
  'methyl-.lambda.3-sulfane',
  'methyl-&lambda;3-sulfane',
  'methyl-&lambda;2-azane',
  'methyl-.lambda.2-methane',
  'methyl-λ{sup 3}-sulfane',
  'methyl-λ*3*-sulfane',
  'methyl-λ~3~-sulfane',
  'methyl-λ[SUP 3]-sulfane',
  'methyl-λ7-oxidane 1-oxide',
  'methyl-λ3-azane hydrochloride',
  'methyl-λ6-azane 1,1-dioxide',
  'methyl-λ1-phosphane 1-oxide',
  'methyl-λ7-oxidane oxide hydrochloride',
  'methyl-λ4-silane monohydrate',
  'methyl-λ04-sulfane','甲基-λ04-硫烷','甲基λ7硫烷','METHYL-Λ7-SULFANE',
  'methyl-λ 3-sulfane','methyl-λ 5-sulfane','methyl-λ 4-phosphane',
  'methyl-λ 2-phosphane','methyl-λ 1-sulfane','methyl-λ 2-azane',
  'methyl-λ 1-oxidane','methyl-λ^7-sulfane','methyl-lambda(7)-phosphine',
  'methyl-λ7-thiane','methyl-λ7-oxane','methylλ7sulfane',
  'methyl―λ7―sulfane','methyl-lambda7-sulfane','methyl - λ7 - sulfane',
  'methyl-λ^7-sulfane hydrochloride','methyl-λ7-silane','methyl-λ 0 7-sulfane',
  'methyl-λ(7)-sulfane','methyl-λ7-ammonia','甲基-λ6-磷烷',
  '二甲基-λ²-氧烷','1,1-二氧亚基-3,4-二氢-2H-1λ⁴,2-苯并噻嗪','1-氧亚基-3,4-二氢-2H-1λ⁶,2-苯并噻嗪',
  '5,5-二甲基-1,1-二氧亚基-3,4-二氢-2H-1λ⁶,2-苯并噻嗪',
  '8-甲基-8δ²-苯并[9]轮烯',
  '3-methyl-1λ⁴,3-thiazine',
  '2λ⁴δ²,2λ⁴δ²-噻吩并[3,4-c]噻吩',
  '甲基-λ⁴-磷烷',
  'methyl-λ⁶-oxidane',
  '1λ⁶,3-噻嗪',
  '8δ³-benzo[9]annulene',
  '2λ⁴δ²,5λ⁴δ³-thieno[3,4-c]thiophene',
  '2,2-二甲基-1λ⁴,3-噻嗪',
  '2,4-甲基-1λ⁴,3-噻嗪',
  '1λ⁴,1-thiazine',
  '4a-bromo-8δ²-benzo[9]annulene',
  '8δ²,8δ²-苯并[9]轮烯',
  '5,5,5-三乙基-5H-3δ²-噻吩',
  '2,2-dimethyl-2λ⁴δ²-thieno[3,4-c]thiophene',
  '三苯基-λ⁶-磷烷',
  '3-phenyl-5H-3δ²-thiophene',
  'methyl-λ⁵-sulfane',
  '2δ²λ⁴,5δ²λ⁴-thieno[3,4-c]thiophene',
];
for(const name of invalidBonding) {
  const hit=await parse(name);
  assert.ok(!hit.smiles&&hit.code==='locants',name);
}
for(const s of ['C1=CC=C2C(=C1)/C=C/C=C=CC=C2','C1=CN=C[SH]=C1','[13CH3][SH5]']){
  for(const lang of ['zh','en'])assert.ok(!rt.name(s,lang).ok,s);
}
console.log('Bonding numbers and contiguous double bonds:',bonding.length,'graphs in two formats,',invalidBonding.length,'invalid names');
// CCS 2017 §6.3.3 p.191. Independent anion references test the site,
// remaining substituents and ion ratio in both English word orders.
let saltChecks=0;
const counterions=[
  ['lithium','Li',1],
  ['sodium','Na',1],
  ['potassium','K',1],
  ['rubidium','Rb',1],
  ['caesium','Cs',1],
  ['magnesium','Mg',2],
  ['calcium','Ca',2],
  ['strontium','Sr',2],
  ['barium','Ba',2],
];
const anions={
  'phenol':'[O-]c1ccccc1',
  '4-bromophenol':'[O-]c1ccc(Br)cc1',
  '2,4-dinitrophenol':'[O-]c1ccc([N+](=O)[O-])cc1[N+](=O)[O-]',
  'thiophenol':'[S-]c1ccccc1',
  'naphthalen-2-ol':'[O-]c1ccc2ccccc2c1',
  'methanethiol':'C[S-]',
  'ethanethiol':'CC[S-]',
  'methylsulfane':'C[S-]',
  'propan-2-ol':'CC(C)[O-]',
  'ethanol':'CC[O-]',
  '4-hydroxybenzoic acid':'Oc1ccc(C(=O)[O-])cc1',
  'acetic acid':'CC(=O)[O-]',
  'methanesulfonic acid':'CS(=O)(=O)[O-]',
  'benzoic acid':'O=C([O-])c1ccccc1'
};
for(const [metal,symbol,z]of counterions){
  for(const [parent,anion]of Object.entries(anions)){
    const target=[...Array(z).fill(anion),'['+symbol+'+'+(z===1?'':z)+']'].join('.');
    for(const name of [parent+' '+metal+' salt',metal+' salt of '+parent]){
      const r=await parse(name);
      assert.ok(r.smiles&&!r.ambiguous,name);
      assert.equal(rt.canonical(r.smiles),rt.canonical(target),name);
      saltChecks++;
    }
  }
}
for(const [name,target]of [
  ['benzyl alcohol calcium salt','[O-]Cc1ccccc1.[O-]Cc1ccccc1.[Ca+2]'],
  ['二(氯乙酸)钙','ClCC(=O)[O-].ClCC(=O)[O-].[Ca+2]'],
  ['二氯乙酸钙','ClC(Cl)C(=O)[O-].ClC(Cl)C(=O)[O-].[Ca+2]'],
  ['琥珀酸钠乙(基)酯','CCOC(=O)CCC(=O)[O-].[Na+]'],
  ['calcium bis(ethyl butanedioate)','CCOC(=O)CCC(=O)[O-].CCOC(=O)CCC(=O)[O-].[Ca+2]'],
  ['二(苯基甲醇)钙','[O-]Cc1ccccc1.[O-]Cc1ccccc1.[Ca+2]'],
  ['二苯基甲醇钙','[O-]C(c1ccccc1)c1ccccc1.[O-]C(c1ccccc1)c1ccccc1.[Ca+2]'],
  ['二[(R)-丁-2-醇]镁','C[C@H](CC)[O-].C[C@H](CC)[O-].[Mg+2]'],
  ['二[(Z)-丁-2-烯-1-醇]钙','C/C=C\\C[O-].C/C=C\\C[O-].[Ca+2]'],
  ['二磷酸二氢钙','O=P(O)(O)[O-].O=P(O)(O)[O-].[Ca+2]'],
  ['二硫酸氢钙','O=S(=O)(O)[O-].O=S(=O)(O)[O-].[Ca+2]'],
  ['二碳酸氢钙','OC(=O)[O-].OC(=O)[O-].[Ca+2]'],
  ['二乙酸镁','CC(=O)[O-].CC(=O)[O-].[Mg+2]'],
  ['二甲磺酸镁','CS(=O)(=O)[O-].CS(=O)(=O)[O-].[Mg+2]'],
  ['二环己烷硫醇钙','C1CCCCC1[S-].C1CCCCC1[S-].[Ca+2]'],
  ['二乙烯醇钙','C=C[O-].C=C[O-].[Ca+2]'],
  ['二乙炔醇钙','C#C[O-].C#C[O-].[Ca+2]'],
  ['双(乙二酸乙酯根)钙','CCOC(=O)C(=O)[O-].CCOC(=O)C(=O)[O-].[Ca+2]'],
  ['calcium bis(ethyl oxalate)','CCOC(=O)C(=O)[O-].CCOC(=O)C(=O)[O-].[Ca+2]'],
  ['calcium bis [ethyl malonate]','CCOC(=O)CC(=O)[O-].CCOC(=O)CC(=O)[O-].[Ca+2]'],
  ['calcium ethylmalonate','CCC(C(=O)[O-])C(=O)[O-].[Ca+2]'],
  ['calcium bis(methyl hydrogen phosphate)','COP(=O)(O)[O-].COP(=O)(O)[O-].[Ca+2]'],
  ['双(磷酸氢甲酯根)锌','COP(=O)(O)[O-].COP(=O)(O)[O-].[Zn+2]'],
  ['aluminium tris(methyl butanedioate)','COC(=O)CCC(=O)[O-].COC(=O)CCC(=O)[O-].COC(=O)CCC(=O)[O-].[Al+3]'],
  ['叁(磷酸氢甲酯根)铝','COP(=O)(O)[O-].COP(=O)(O)[O-].COP(=O)(O)[O-].[Al+3]'],
  ['溴化[2-(乙氧羰基)乙基]三甲铵','CCOC(=O)CC[N+](C)(C)C.[Br-]'],
  ['[2-(乙氧羰基)乙基]三甲胺溴盐','CCOC(=O)CC[N+](C)(C)C.[Br-]'],
  ['双(丁二酸乙酯根)钙','CCOC(=O)CCC(=O)[O-].CCOC(=O)CCC(=O)[O-].[Ca+2]'],
  ['双(硫酸乙酯根)钙','CCOS(=O)(=O)[O-].CCOS(=O)(=O)[O-].[Ca+2]'],
  ['calcium bis(ethyl sulfate)','CCOS(=O)(=O)[O-].CCOS(=O)(=O)[O-].[Ca+2]'],
  ['sodium ethyl succinate','CCOC(=O)CCC(=O)[O-].[Na+]'],
  ['丁二(硫代酸)锂-S-乙(基)酯','CCSC(=O)CCC(=S)[O-].[Li+]'],
  ['lithium S-ethyl butanebis(thioate)','CCSC(=O)CCC(=S)[O-].[Li+]'],
  ['柠檬酸氢钾-5-乙(基)酯','CCOC(=O)CC(O)(CC(=O)O)C(=O)[O-].[K+]'],
  ['potassium 5-ethyl hydrogen citrate','CCOC(=O)CC(O)(CC(=O)O)C(=O)[O-].[K+]'],
  ['phenol sodium salt','[O-]c1ccccc1.[Na+]'],
  ['sodium phenolate','[O-]c1ccccc1.[Na+]'],
  ['苯酚钠','[O-]c1ccccc1.[Na+]'],
  ['methanethiol sodium salt','C[S-].[Na+]'],
  ['methylsulfane sodium salt','C[S-].[Na+]'],
  ['sodium ethylsulfide','CC[S-].[Na+]'],
  ['乙(基)硫(化)钠','CC[S-].[Na+]'],
  ['二正丙醇镁','CCC[O-].CCC[O-].[Mg+2]'],
  ['magnesium dipropoxide','CCC[O-].CCC[O-].[Mg+2]'],
  ['propan-2-ol magnesium salt','CC(C)[O-].CC(C)[O-].[Mg+2]'],
  ['4-hydroxybenzoic acid calcium salt','Oc1ccc(C(=O)[O-])cc1.Oc1ccc(C(=O)[O-])cc1.[Ca+2]'],
  ['2,4-dinitrophenol potassium salt','[O-]c1ccc([N+](=O)[O-])cc1[N+](=O)[O-].[K+]'],
  ['(2R)-butan-2-ol sodium salt','C[C@H](CC)[O-].[Na+]'],
  ['甲氧(化)钠','C[O-].[Na+]'],
  ['sodium salt of ethanol','CC[O-].[Na+]'],
  ['甲醇钠','C[O-].[Na+]'],
  ['甲氧钠','C[O-].[Na+]'],
  ['甲氧化钠','C[O-].[Na+]'],
  ['sodium methanolate','C[O-].[Na+]'],
  ['sodium methoxide','C[O-].[Na+]'],
  ['乙硫醇钠','CC[S-].[Na+]'],
  ['甲硫代酸钠','[Na+].[O-]C=S'],
  ['乙二硫代酸钠','[Na+].[S-]C(=S)C'],
  ['环己烷硫代甲酸钠','[Na+].[O-]C(=S)C1CCCCC1'],
  ['苯二硫代甲酸锂','[Li+].[S-]C(=S)c1ccccc1'],
  ['乙硫代酸根离子','[O-]C(=S)C'],
  ['二乙硫代酸镁','[Mg+2].[O-]C(=S)C.[O-]C(=S)C'],
  ['4-(乙硫基)-4-氧亚基丁硫代酸锂','CCSC(=O)CCC(=S)[O-].[Li+]'],
  ['乙硫钠','CC[S-].[Na+]'],
  ['乙基硫化钠','CC[S-].[Na+]'],
  ['sodium ethanethiolate','CC[S-].[Na+]'],
  ['sodium ethyl mercaptide','CC[S-].[Na+]'],
  ['二正丙(基)氧(化)镁','CCC[O-].CCC[O-].[Mg+2]'],
  ['二正丙氧镁','CCC[O-].CCC[O-].[Mg+2]'],
  ['二正丙基氧化镁','CCC[O-].CCC[O-].[Mg+2]'],
  ['magnesium bis(propan-1-olate)','CCC[O-].CCC[O-].[Mg+2]'],
  ['乙酸钠盐','CC(=O)[O-].[Na+]'],
  ['乙硫醇钠盐','CC[S-].[Na+]'],
  ['二乙硫醇钙','CC[S-].CC[S-].[Ca+2]'],
  ['magnesium hydrogen sulfide','[SH-].[SH-].[Mg+2]'],
  ['sodium hydrogen sulfide','[SH-].[Na+]'],
  ['sodium phenolate dihydrate','[O-]c1ccccc1.[Na+].O.O'],
  ['sodium ethylselenide','CC[Se-].[Na+]'],
  ['乙硒醇钠','CC[Se-].[Na+]'],
  ['sodium ethyltelluride','CC[Te-].[Na+]'],
  ['sodium propan-2-ylsulfide','CC(C)[S-].[Na+]'],
  ['sodium benzylsulfide','c1ccccc1C[S-].[Na+]'],
]){
  const r=await parse(name);
  assert.ok(r.smiles&&!r.ambiguous,name);
  assert.equal(rt.canonical(r.smiles),rt.canonical(target),name);
  saltChecks++;
}
for(const name of ['calcium bis (ethyl malonate)','calcium bis{ethyl malonate}',
  'calcium BIS ([ethyl malonate])','calcium bis((ethyl malonate))','calcium (ethyl malonate)',
  'calcium(II) bis (ethyl malonate)','bis(ethyl malonate) calcium','calcium di(ethyl malonate)']){
  const r=await parse(name);
  assert.ok(r.smiles&&!r.ambiguous,name);
  assert.equal(rt.canonical(r.smiles),rt.canonical('CCOC(=O)CC(=O)[O-].CCOC(=O)CC(=O)[O-].[Ca+2]'),name);
  saltChecks++;
}
const badSalts=[
  'calcium bis(ethyl-malonate)',
  'calcium bis(ethylmalonate)',
  'calcium tris(methyl hydrogen phosphate)',
  'calcium(III) bis(ethyl malonate)',
  'sodium bis(ethyl sulfate)',
  'aluminium bis(methyl succinate)',
  'calcium bis(ethyl malonate) hydrate',
  'hydroquinone sodium salt',
  'ethane-1,2-diol sodium salt',
  'benzene sodium salt',
  'methanol disodium salt',
  '2-mercaptoethanol potassium salt',
  'ferrocene sodium salt',
  'phenol disodium salt',
  'sodium dimethylsulfide',
  'phenol zinc salt',
  'phenol copper salt',
  'phenol iron(II) salt',
  'phenol ammonium salt',
];
for(const name of badSalts){
  const r=await parse(name);
  assert.ok(!r.smiles&&r.code==='salt',name);
}
const hydroxyAcids=[
  ['4-hydroxybenzoic acid acetate','CC(=O)Oc1ccc(C(=O)O)cc1'],
  ['4-羟基苯甲酸乙酸酯','CC(=O)Oc1ccc(C(=O)O)cc1'],
  ['4-乙酰氧基苯甲酸','CC(=O)Oc1ccc(C(=O)O)cc1'],
  ['4-acetylbenzoic acid','CC(=O)c1ccc(C(=O)O)cc1'],
  ['水杨酸乙酸酯','CC(=O)Oc1ccccc1C(=O)O'],
  ['3-氯-邻苯二甲酸氢-1-乙(基)酯','CCOC(=O)c1cccc(Cl)c1C(=O)O'],
  ['硫酸氢乙(基)酯','CCOS(=O)(=O)O'],
  ['丁二酸(2-乙酰氧基乙基)甲基酯','COC(=O)CCC(=O)OCCOC(C)=O'],
  ['3-苯甲酰氧基丙酸','O=C(O)CCOC(=O)c1ccccc1'],
  ['(S)-乳酸乙酸酯','CC(=O)O[C@@H](C)C(=O)O'],
  ['salicylic acid acetate','CC(=O)Oc1ccccc1C(=O)O'],
];
for(const [pos,ring]of [[2,'c1ccccc1C(=O)O'],[3,'c1cccc(C(=O)O)c1'],[4,'c1ccc(C(=O)O)cc1']]){
  for(const [en,zh,side]of [['acetate','乙酸酯','CC(=O)O'],['propionate','丙酸酯','CCC(=O)O'],['benzoate','苯甲酸酯','c1ccccc1C(=O)O']]){
    hydroxyAcids.push([pos+'-hydroxybenzoic acid '+en,side+ring],[pos+'-羟基苯甲酸'+zh,side+ring]);
  }
}
for(const [name,expected]of hydroxyAcids){
  const r=await parse(name);
  assert.ok(r.smiles&&!r.ambiguous&&!r.smiles.includes('.'),name);
  assert.equal(rt.canonical(r.smiles),rt.canonical(expected),name);
}
for(const name of ['羟基苯甲酸乙酸酯','hydroxybenzoic acid acetate','2,4-dihydroxybenzoic acid acetate','酒石酸苯甲酸酯'])
  assert.ok(!(await parse(name)).smiles,name);
console.log('Esters:',hydroxyAcids.length,'class names and controls, 4 unresolved sites rejected');
console.log('Salts:',saltChecks,'name inputs,',badSalts.length,'ambiguous or inconsistent names rejected');
for(const [name,text]of [
  ['sodium phenolate dihydrate','water 2'],['phenol sodium salt dihydrate','water 2'],
  ['sodium ethylsulfide hemihydrate','water 1/2'],['乙硫醇钠半水合物','water 1/2'],
  ['二正丙醇镁六水合物','water 6'],['二(氯乙酸)钙二水合物','water 2']
]){
  const r=await parse(name);
  assert.deepEqual(r.formulaField,['OPENDRAW_SOLVATE',text],name);
}
for(const name of ['sodium phenolate dihydrate monohydrate','sodium bis(ethyl sulfate)','hydroquinone sodium salt monohydrate'])
  assert.ok(!(await parse(name)).smiles,name);
// CCS §§1.3.2.2, 6.3.3, salts of substituted ammonium, borates and halometalates.
const ionControls=[
  ['1,1,1-叁(羟甲基)乙烷','CC(CO)(CO)CO'],
  ['1,1,2,2-肆(羟甲基)乙烷','OCC(CO)C(CO)CO'],
  ['膦酸二甲(基)酯','CO[PH](=O)OC'],
  ['环己甲酸乙(基)酯','CCOC(=O)C1CCCCC1'],
  ['甲基膦酸二乙(基)酯','CCOP(C)(=O)OCC'],
  ['4-乙基苯磺酸甲(基)酯','CCc1ccc(S(=O)(=O)OC)cc1'],
  ['己硫代酸-S-乙(基)酯','CCCCCC(=O)SCC'],
  ['己硒代酸-O-乙(基)酯','CCCCCC(=[Se])OCC'],
  ['四甲基硼(烷)负离子','C[B-](C)(C)C'],
  ['溴化(3-乙氧基-3-氧亚基丙基)(三甲基)铵','CCOC(=O)CC[N+](C)(C)C.[Br-]'],
  ['硝酸四甲基铵','C[N+](C)(C)C.[O-][N+](=O)[O-]'],
  ['氯化[2-(乙酰氧基)乙基](三甲基)铵','CC(=O)OCC[N+](C)(C)C.[Cl-]'],
  ['四丁基氟化铵','CCCC[N+](CCCC)(CCCC)CCCC.[F-]'],
  ['四氯合锌(II)酸钾','[K+].[K+].[Zn-2](Cl)(Cl)(Cl)Cl'],
  ['potassium bromidotrichloridoaluminate(III)','[K+].[Al-](Cl)(Cl)(Cl)Br'],
  ['四氯合铝(III)酸钙','Cl[Al-](Cl)(Cl)Cl.Cl[Al-](Cl)(Cl)Cl.[Ca+2]'],
  ['calcium bis(tetrafluoroborate)','F[B-](F)(F)F.F[B-](F)(F)F.[Ca+2]'],
  ['四甲基硼酸钠','C[B-](C)(C)C.[Na+]'],
  ['二(四甲基硼酸)镁','C[B-](C)(C)C.C[B-](C)(C)C.[Mg+2]'],
  ['苯硼酸钠','c1ccccc1B([O-])[O-].[Na+].[Na+]'],
  ['六氯合铋(III)酸钾','[Cl-]->[Bi+3](<-[Cl-])(<-[Cl-])(<-[Cl-])(<-[Cl-])<-[Cl-].[K+].[K+].[K+]'],
  ['香草酸乙酸酯','COc1cc(C(=O)O)ccc1OC(=O)C'],
  ['vanillic acid acetate','COc1cc(C(=O)O)ccc1OC(=O)C'],
  ['syringic acid benzoate','COc1cc(C(=O)O)cc(OC)c1OC(=O)c1ccccc1'],
  ['5-nitro-2-hydroxybenzoic acid acetate','CC(=O)Oc1ccc([N+](=O)[O-])cc1C(=O)O'],
];
for(const [name,target] of ionControls){
  const r=await parse(name);
  assert.ok(r.smiles&&!r.ambiguous,name);
  assert.equal(rt.canonical(r.smiles),rt.canonical(target),name);
}
const unmatchedIons=[
  '氯化(三甲基)(三乙基)铵',
  '氯化(2-羟乙基)(四甲基)铵',
  '(trimethyl)(triethyl)ammonium chloride',
  '(2-hydroxyethyl)(tetramethyl)ammonium chloride',
  '1,1-叁(羟甲基)乙烷',
  '四氯合铝(II)酸钠',
  '三氯合锌(II)酸钠',
  'magnesium tris(tetrafluoroborate)',
  'lithium tris(tetraethylboranuide)',
  'vanillic acid acetate hydrate',
  '4-hydroxybenzoic acid acetate (1:1)',
  '2,3-dihydroxybenzoic acid acetate dihydrate',
  'calcium bis(tetrachloroaluminate) hydrate',
];
for(const name of unmatchedIons)assert.ok(!(await parse(name)).smiles,name);
const pentafluorophenyl='c1c(F)c(F)c(F)c(F)c1F';
const centralAnions=[
  ['tetrafluoroborate','F[B-](F)(F)F'],
  ['hexafluorophosphate','F[P-](F)(F)(F)(F)F'],
  ['tetraphenylborate','[B-](c1ccccc1)(c1ccccc1)(c1ccccc1)c1ccccc1'],
  ['tetrachloroaluminate','Cl[Al-](Cl)(Cl)Cl'],
  ['hexafluoroantimonate','F[Sb-](F)(F)(F)(F)F'],
  ['tetrachloroborate','Cl[B-](Cl)(Cl)Cl'],
  ['tetramethylborate','C[B-](C)(C)C'],
  ['tetrakis(pentafluorophenyl)borate','[B-]'+('('+pentafluorophenyl+')').repeat(3)+pentafluorophenyl],
];
let centreChecks=0;
for(const [metal,symbol,z]of [['magnesium','Mg',2],['zinc','Zn',2],['calcium','Ca',2],['barium','Ba',2],['aluminium','Al',3]]){
  for(const [anion,unit]of centralAnions){
    const graph=(unit+'.').repeat(z)+'['+symbol+'+'+z+']';
    for(const [left,right]of [['(',')'],[' [',']'],['{','}']]){
      const base=metal+' '+(z===2?'bis':'tris')+left+anion+right;
      for(const hydrated of [false,true]){
        const name=base+(hydrated?' monohydrate':'');
        const r=await parse(name);
        assert.ok(r.smiles&&!r.ambiguous,name);
        assert.equal(rt.canonical(r.smiles),rt.canonical(graph+(hydrated?'.O':'')),name);
        if(hydrated)assert.deepEqual(r.formulaField,['OPENDRAW_SOLVATE','water 1'],name);
        centreChecks++;
      }
    }
  }
}
assert.equal(centreChecks,240);
for(const [name,target,water]of [
  ['4-hydroxybenzoic acid acetate monohydrate','CC(=O)Oc1ccc(C(=O)O)cc1',1],
  ['salicylic acid acetate dihydrate','CC(=O)Oc1ccccc1C(=O)O',2],
  ['vanillic acid acetate monohydrate','COc1cc(C(=O)O)ccc1OC(=O)C',1],
  ['香草酸乙酸酯二水合物','COc1cc(C(=O)O)ccc1OC(=O)C',2],
]){
  const r=await parse(name);
  assert.equal(rt.canonical(r.smiles),rt.canonical(target+'.O'.repeat(water)),name);
  assert.deepEqual(r.formulaField,['OPENDRAW_SOLVATE','water '+water],name);
}
console.log('Ions and printed variants:',ionControls.length,'plus',centreChecks,'centred anions and 4 hydrated esters,',unmatchedIons.length,'refusals');
// A single group from C13 to C16 must not be split into three to
// six decyl groups. Exercise both words and whole substituents.
const chainsN=['undec','dodec','tridec','tetradec','pentadec','hexadec','heptadec','octadec','nonadec','icos'];
let oniumChecks=0;
for(const [i,stem]of chainsN.entries()){
  const n=i+11,zh=(n===20?'二十':'十'+'一二三四五六七八九'[i])+'烷基';
  const c='C'.repeat(n);
  for(const [word,expected]of [
    [stem+'ylammonium',c+'[NH3+]'],
    [stem+'yl(trimethyl)ammonium',c+'[N+](C)(C)C'],
    [stem+'ylammonium bromide',c+'[NH3+].[Br-]'],
    [stem+'yl(trimethyl)ammonium bromide',c+'[N+](C)(C)C.[Br-]'],
    [stem+'yltrimethylammonium bromide',c+'[N+](C)(C)C.[Br-]'],
    ['bis('+stem+'yl)dimethylammonium chloride',c+'[N+]('+c+')(C)C.[Cl-]'],
    [zh+'(三甲基)铵',c+'[N+](C)(C)C'],
    ['溴化'+zh+'三甲基铵',c+'[N+](C)(C)C.[Br-]'],
    [zh+'三甲基溴化铵',c+'[N+](C)(C)C.[Br-]'],
    [zh+'苄基二甲基氯化铵',c+'[N+](C)(C)Cc1ccccc1.[Cl-]'],
    ['二('+zh+')二甲基氯化铵',c+'[N+]('+c+')(C)C.[Cl-]'],
  ]){
    const r=await parse(word);
    assert.ok(r.smiles&&!r.ambiguous,word);
    assert.equal(rt.canonical(r.smiles),rt.canonical(expected),word);
    oniumChecks++;
  }
}
for(const [x,y]of [['di','tri'],['di','tetra'],['tri','di'],['tri','tri'],['tri','tetra']]){
  for(const sep of ['','-','–',' ','\u00a0']){
    for(const [l,r]of [['methyl','ethyl'],['ethyl','methyl']]){
      const name=x+l+sep+y+r+'ammonium bromide';
      assert.ok(!(await parse(name)).smiles,name);
      oniumChecks++;
    }
  }
}
console.log('Alkylammonium:',oniumChecks,'chain lengths and nitrogen valence checks');
// A multiplier attached to a substituent and a multiplier attached
// to an entire cation have different scopes. Never move surplus
// branches onto a carbon to make a plausible-looking salt.
const nestedOnia=[
  ['trimethyl[(trimethylsilyl)methyl]ammonium iodide','C[N+](C)(C)C[Si](C)(C)C.[I-]'],
  ['[(dimethylamino)methyl]trimethylammonium chloride','CN(C)C[N+](C)(C)C.[Cl-]'],
  ['(2H5)ethyltrimethylammonium iodide','[2H]C([2H])([2H])C([2H])([2H])[N+](C)(C)C.[I-]'],
  ['[dimethyl(bis(2-hydroxyethyl))ammonium] bromide','C[N+](C)(CCO)CCO.[Br-]'],
  ['双(2-羟乙基)二甲基溴化铵','C[N+](C)(CCO)CCO.[Br-]'],
  ['三(2-羟乙基)甲基溴化铵','C[N+](CCO)(CCO)CCO.[Br-]'],
  ['methyl(tris(2-hydroxyethyl))ammonium bromide','C[N+](CCO)(CCO)CCO.[Br-]'],
  ['bis(trimethylammonium) sulfate','C[NH+](C)C.C[NH+](C)C.[O-]S(=O)(=O)[O-]'],
  ['(diphenylmethyl)trimethylammonium chloride','C[N+](C)(C)C(c1ccccc1)c1ccccc1.[Cl-]'],
  ['[trimethyl(dicyclopropylmethyl)ammonium] chloride','C[N+](C)(C)C(C1CC1)C1CC1.[Cl-]'],
  ['tetra-n-butylammonium chloride','CCCC[N+](CCCC)(CCCC)CCCC.[Cl-]'],
  ['四乙基四氟硼酸铵','CC[N+](CC)(CC)CC.[B-](F)(F)(F)F'],
  ['四乙基六氟磷酸铵','CC[N+](CC)(CC)CC.[P-](F)(F)(F)(F)(F)F'],
  ['四乙基氢氧化铵','CC[N+](CC)(CC)CC.[OH-]'],
  ['四乙基硝酸铵','CC[N+](CC)(CC)CC.[O-][N+](=O)[O-]'],
];
const excessOnia=[
  '(diethyl-trimethylammonium) bromide','[trimethyl-diethylammonium] chloride',
  '{diethyltrimethylammonium} chloride','[dimethyl(tris(2-hydroxyethyl))ammonium] bromide',
  'dimethyl(tris(2-hydroxyethyl))ammonium bromide','diethyl(trimethylammonium) chloride',
  'DIETHYL-[TRIMETHYLAMMONIUM] BROMIDE','trimethyl(diallylammonium) chloride',
  'di-tert-butyltrimethylammonium bromide','diisopropoxytrimethylammonium chloride',
  'bis(2,2-dimethylpropyl)trimethylammonium bromide monohydrate',
  '二烯丙基三甲基氯化铵','双(2-羟乙基)三甲基溴化铵'
];
for(const [root,arm,zh]of [
  ['allyl','CC=C','烯丙基'],['isopropyl','C(C)C','异丙基'],['cyclohexyl','C1CCCCC1','环己基'],
  ['propargyl','CC#C'],['prop-2-ynyl','CC#C'],['vinyl','C=C'],['cyclopentyl','C1CCCC1']
]){
  const expected='C[N+](C)('+arm+')'+arm+'.[Cl-]';
  nestedOnia.push(['di'+root+'dimethylammonium chloride',expected],
    ['dimethyl(bis('+root+'))ammonium chloride',expected]);
  if(zh)nestedOnia.push(['二'+zh+'二甲基氯化铵',expected],['氯化二'+zh+'二甲基铵',expected]);
  for(const f of ['di'+root,'bis('+root+')']){
    excessOnia.push(f+'trimethylammonium chloride','(trimethyl)('+f+')ammonium chloride',
      '('+f+'-trimethylammonium) bromide monohydrate');
  }
}
for(const [word,expected]of nestedOnia){
  const r=await parse(word);
  assert.ok(r.smiles&&!r.ambiguous,word);
  assert.equal(rt.canonical(r.smiles),rt.canonical(expected),word);
}
for(const word of excessOnia)assert.ok(!(await parse(word)).smiles,word);
console.log('Ammonium groups:',nestedOnia.length,'structures,',excessOnia.length,'excess substituent sets refused');
// Table 6-13 (p.264), transcribed independently of the reader.
// Test the parent, a fully substituted centre and an impossible
// extension in both languages. Charge and H count are part of the graph.
const parents613=[
  ['N',4,'氮','ammonium','azanium'],
  ['P',4,'磷','phosphonium','phosphanium'],
  ['As',4,'砷','arsonium','arsanium'],
  ['Sb',4,'锑','stibonium','stibanium'],
  ['Bi',4,'铋','bismuthonium','bismuthanium'],
  ['O',3,'氧','oxonium','oxidanium'],
  ['S',3,'硫','sulfonium','sulfanium'],
  ['Se',3,'硒','selenonium','selanium'],
  ['Te',3,'碲','telluronium','tellanium'],
  ['F',2,'氟','fluoronium','fluoranium'],
  ['Cl',2,'氯','chloronium','chloranium'],
  ['Br',2,'溴','bromonium','bromanium'],
  ['I',2,'碘','iodonium','iodanium'],
];
let monoExamples=0,monoExcess=0;
for(const [el,n,z,traditional,systematic]of parents613){
  const all=['','','di','tri','tetra'][n],zh=' 一二三四'[n];
  const parent='甲'+z+'烷正离子',short=el==='N'?'铵':z+'正离子';
  for(const [graph,names]of [
    ['['+el+'H'+n+'+]',[short,parent,'(甲)'+z+'(烷)正离子',traditional,systematic]],
    ['['+el+'+]'+'(C)'.repeat(n-1)+'C',[zh+'甲基'+short,zh+'甲基'+parent,all+'methyl'+traditional,all+'methyl'+systematic]],
    ['['+el+'+]'+'(CC)'.repeat(n-1)+'CC.[Br-]',['溴化'+zh+'乙基'+parent,all+'ethyl'+traditional+' bromide',all+'ethyl'+systematic+' bromide']]
  ]){
    const target=rt.canonical(graph);
    assert.ok(target,graph);
    for(const name of names){
      const value=await parse(name);
      assert.ok(value.smiles&&!value.ambiguous,name);
      assert.equal(rt.canonical(value.smiles),target,name);
      monoExamples++;
    }
  }
  for(const name of [
    zh+'甲基(乙基)'+short,zh+'甲基(乙基)'+parent,all+'methyl(ethyl)'+systematic,
    '('+all+'methyl)(ethyl)'+traditional+' chloride','('+all+'methyl-ethyl'+traditional+') bromide',
    'ethyl('+all+'methyl'+systematic+') chloride'
  ]){
    assert.ok(!(await parse(name)).smiles,name);
    monoExcess++;
  }
}
for(const name of ['triethyltrimethylamine','diethyltrimethylphosphane','triethyltrimethylarsane'])
  assert.ok(!(await parse(name)).smiles,name);
console.log('Table 6-13:',monoExamples,'names,',monoExcess,'overfilled cations refused');
// CCS 2017 pp. 18–20, 264. Brackets around a substituted group
// establish a single attachment, even when it has two modifiers.
for(const [name,ref]of [
  ['甲铵离子','C[NH3+]'],
  ['硝酰基正离子','O=[N+]=O'],
  ['氯化硝基正离子','O=[N+]=O.[Cl-]'],
  ['硝酰氯','O=[N+]([O-])Cl'],
  ['(phenylethynyl)trimethylammonium chloride','C[N+](C)(C)C#Cc1ccccc1.[Cl-]'],
  ['{[1-(叔丁氧羰基)哌啶-4-亚基](氟)甲基}(4-甲氧基苯基)碘正离子','COc1ccc([I+]C(F)=C2CCN(C(=O)OC(C)(C)C)CC2)cc1'],
  ['溴化[2-(乙氧羰基)乙基]三甲基铵','CCOC(=O)CC[N+](C)(C)C.[Br-]'],
  ['methyl(cyclobutyl)iodonium bromide','C[I+]C1CCC1.[Br-]'],
  ['[(cyclobutyl)methyl]iodonium bromide','[IH+]CC1CCC1.[Br-]'],
  ['{[1-(tert-butoxycarbonyl)piperidin-4-ylidene](fluoro)methyl}(4-methoxyphenyl)iodanium','COc1ccc([I+]C(F)=C2CCN(C(=O)OC(C)(C)C)CC2)cc1'],
  ['氮正离子','[NH4+]'],
  ['硝基正离子','O=[N+]=O'],
  ['nitrylium','O=[N+]=O'],
  ['nitronium ion','O=[N+]=O'],
  ['nitrylium chloride','O=[N+]=O.[Cl-]'],
  ['nitrylium tetrafluoroborate','O=[N+]=O.F[B-](F)(F)F'],
  ['1,2-bis(trimethylammonio)ethane dichloride','C[N+](C)(C)CC[N+](C)(C)C.[Cl-].[Cl-]'],
  ['[(phenyl)(fluoro)methyl]dimethylsulfonium chloride','C[S+](C)C(F)c1ccccc1.[Cl-]'],
]){
  const v=await parse(name);
  assert.ok(v.smiles&&!v.ambiguous,name);
  assert.equal(rt.canonical(v.smiles),rt.canonical(ref),name);
}
for(const [branch,graph]of [
  ['ethynylmethyl','CC#C'],
  ['vinylmethyl','CC=C'],
  ['ethenylmethyl','CC=C'],
  ['isopropenylmethyl','CC(=C)C'],
  ['bis(4-fluorophenyl)methyl','C(c1ccc(F)cc1)c1ccc(F)cc1'],
  ['bis(4-methoxyphenyl)methyl','C(c1ccc(OC)cc1)c1ccc(OC)cc1'],
  ['bis(cyclopropyl)methyl','C(C1CC1)C1CC1'],
  ['tris(4-fluorophenyl)methyl','C(c1ccc(F)cc1)(c1ccc(F)cc1)c1ccc(F)cc1'],
  ['bis(fluoromethyl)methyl','C(CF)CF'],
  ['bis(hydroxymethyl)methyl','C(CO)CO'],
  ['methylethynyl','C#CC'],['ethylethynyl','C#CCC'],['propylethynyl','C#CCCC'],
  ['isopropylethynyl','C#CC(C)C'],['cyclohexylethynyl','C#CC1CCCCC1'],
  ['phenylethynyl','C#Cc1ccccc1'],['benzylethynyl','C#CCc1ccccc1'],
  ['vinylethynyl','C#CC=C'],['ethynylethynyl','C#CC#C'],['phenylethynylmethyl','CC#Cc1ccccc1']
]){
  for(const [el,root,n]of [['N','ammonium',3],['P','phosphonium',3],['S','sulfonium',2],['I','iodonium',1]]){
    const target=rt.canonical('['+el+'+]('+graph+')'+'(C)'.repeat(n)+'.[Cl-]');
    const part='('+branch+')',tail=root+' chloride';
    for(const i of [n,n+1]){
      const y=['','','di','tri','tetra'][i]+'methyl';
      for(const s of [part+y,y+part,part+'('+y+')','('+y+')'+part]){
        const r=await parse(s+tail);
        if(i>n)assert.ok(!r.smiles,s+tail);
        else{
          assert.ok(r.smiles&&!r.ambiguous,s+tail);
          assert.equal(rt.canonical(r.smiles),target,s+tail);
        }
      }
    }
  }
}
for(const n of ['titanium ion','uranium ion','(cyclobutyl)methyliodonium bromide',
  'ethylmethyltrimethylammonium chloride','[(phenyl)(fluoro)methyl]trimethylsulfonium chloride']){
  const v=await parse(n);
  assert.ok(!v.smiles||v.ambiguous,n);
}
// CCS 2017 §§6.2.4, 6.6.1–4, 6.7.1 and 9.3.1. Reference graphs
// include all ten diagrams from p.249, twelve radicals from p.259,
// and the five specified labels on p.443. Keep the declaration when
// checking the latter. Isotope graphs alone cannot identify samples.
{
  const examples=[
    ["[¹³C]甲烷","[¹³C]methane","[13CH4]","specific"],
    ["[²H₁]甲烷","[²H₁]methane","[2H]C","specific"],
    ["二氯[²H₂]甲烷","dichloro[²H₂]methane","ClC([2H])([2H])Cl","specific"],
    ["1-(氨基[¹⁴C]甲基)环戊-1-醇","1-(amino[¹⁴C]methyl)cyclopentan-1-ol","OC1([14CH2]N)CCCC1","specific"],
    ["1-(氨基甲基)环戊-1-[¹⁸O]醇","1-(aminomethyl)cyclopentan-1-[¹⁸O]ol","[18OH]C1(CN)CCCC1","specific"],
    ["[2,2,2-²H₃]乙[²H]醇","[2,2,2-²H₃]ethan-1-[²H]ol","[2H]OCC([2H])([2H])[2H]","specific"],
    ["[1-¹³C]乙醇","[1-¹³C]ethan-1-ol","C[13CH2]O","specific"],
    ["[2-¹³C]乙醇","[2-¹³C]ethan-1-ol","[13CH3]CO","specific"],
    ["氯化叔丁基(甲基)碘正离子","tert-butyl(methyl)iodanium chloride","C[I+]C(C)(C)C.[Cl-]"],
    ["氯化甲基(三甲基硅基)碘正离子","methyl(trimethylsilyl)iodanium chloride","C[I+][Si](C)(C)C.[Cl-]"],
    ["氯化甲基(三甲基锗基)碘正离子","methyl(trimethylgermyl)iodanium chloride","C[I+][Ge](C)(C)C.[Cl-]"],
    ["氯化甲基(三甲基锡基)碘正离子","methyl(trimethylstannyl)iodanium chloride","C[I+][Sn](C)(C)C.[Cl-]"],
    ["氯化三甲基[(三甲基锗基)甲基]铵","trimethyl[(trimethylgermyl)methyl]ammonium chloride","[N+](C[Ge](C)(C)C)(C)(C)(C).[Cl-]"],
    ["氯化三甲基(三甲基锗基)铵","trimethyl(trimethylgermyl)ammonium chloride","[N+]([Ge](C)(C)C)(C)(C)(C).[Cl-]"],
    ["氯化二甲基(三甲基硅基)硫正离子","dimethyl(trimethylsilyl)sulfanium chloride","C[S+](C)[Si](C)(C)C.[Cl-]"],
    ["氯化叔丁基(二甲基)硫正离子","tert-butyldi(methyl)sulfanium chloride","C[S+](C)C(C)(C)C.[Cl-]"],
    ["(¹³C)甲烷","(¹³C)methane","[13CH4]"],
    ["(1-¹³C)乙醇","(1-¹³C)ethan-1-ol","C[13CH2]O"],
    ["(2-¹³C)乙醇","(2-¹³C)ethan-1-ol","[13CH3]CO"],
    ["氯化甲(²H₁)铵","methan(²H₁)aminium chloride","[2H][NH2+]C.[Cl-]"],
    ["二氯化乙-1,2-二铵","ethane-1,2-bis(aminium) dichloride","[NH3+]CC[NH3+].[Cl-].[Cl-]"],
    ["二溴化乙叉基二(三甲基磷正离子)","ethane-1,2-diylbis(trimethylphosphanium) dibromide","C[P+](C)(C)CC[P+](C)(C)C.[Br-].[Br-]"],
    ["硫酸乙叉基二(三甲基磷正离子)","ethane-1,2-diylbis(trimethylphosphanium) sulfate","C[P+](C)(C)CC[P+](C)(C)C.[O-]S(=O)(=O)[O-]"],
    ["溴化三甲基(乙硫代酰基)磷正离子","trimethyl(thioacetyl)phosphanium bromide","C[P+](C)(C)C(=S)C.[Br-]"],
    ["溴化乙酰基(三甲基)磷正离子","acetyltri(methyl)phosphanium bromide","C[P+](C)(C)C(=O)C.[Br-]"],
    ["O-乙酰-N-甲基羟胺","O-acetyl-N-methylhydroxylamine","CC(=O)ONC"],
    ["O-乙酰(¹⁵N)羟胺","O-acetyl(¹⁵N)hydroxylamine","CC(=O)O[15NH2]"],
    ["N,N-二甲基(¹⁸O)羟胺","N-(¹⁸O)hydroxy-N-methylmethanamine","CN([18OH])C"],
    ["氯化三甲基(吗啉-4-基)铵","trimethyl(morpholin-4-yl)ammonium chloride","C[N+](C)(C)N1CCOCC1.[Cl-]"],
    ["氯化叠氮(甲基)碘正离子","azido(methyl)iodanium chloride","C[I+]N=[N+]=[N-].[Cl-]"],
    ["溴化(二甲基亚膦基)(三甲基)磷正离子","(dimethylphosphanyl)tri(methyl)phosphanium bromide","CP(C)[P+](C)(C)C.[Br-]"],
    ["氯化二甲基(甲硒基)硫正离子","dimethyl(methylselanyl)sulfanium chloride","C[Se][S+](C)C.[Cl-]"],
    ["氯化二甲基(甲碲基)硫正离子","dimethyl(methyltellanyl)sulfanium chloride","C[Te][S+](C)C.[Cl-]"],
    ["3-乙硅基-2-甲硅基戊硅烷","3-disilanyl-2-silylpentasilane","[SiH3][SiH]([SiH3])[SiH]([SiH2][SiH3])[SiH2][SiH3]"],
    ["2-甲基丁硅烷","2-methyltetrasilane","[SiH3][SiH](C)[SiH2][SiH3]"],
    ["二(4,5-二氢噻吩-2-基)二甲基甲锗烷","bis(4,5-dihydrothiophen-2-yl)dimethylgermane","C[Ge](C)(C1=CCCS1)C2=CCCS2"],
    ["十三锡烷","tridecastannane","[SnH3][SnH2][SnH2][SnH2][SnH2][SnH2][SnH2][SnH2][SnH2][SnH2][SnH2][SnH2][SnH3]"],
    ["二(甲铅烷基甲基)甲铅烷","bis(plumbylmethyl)plumbane","[PbH3]C[PbH2]C[PbH3]"],
    ["四硅氧烷","tetrasiloxane","[SiH3]O[SiH2]O[SiH2]O[SiH3]"],
    ["3-甲基三硅硫烷","3-methyltrisilathiane","[SiH3]S[SiH](C)S[SiH3]"],
    ["1,1,1-三甲基三硅氮烷","1,1,1-trimethyltrisilazane","[SiH3]N[SiH2]N[Si](C)(C)C"],
    ["三锗硒烷","trigermaselenane","[GeH3][Se][GeH2][Se][GeH3]"],
    ["二铅碲烷","diplumbatellurane","[PbH3][Te][PbH3]"],
    ["甲基自由基","methyl radical","[CH3]"],
    ["甲锗烷基自由基","germyl radical","[GeH3]"],
    ["丙基自由基","propyl radical","CC[CH2]"],
    ["环丁基自由基","cyclobutyl radical","[CH]1CCC1"],
    ["硫烷基自由基","sulfanyl radical","[SH]"],
    ["氨基自由基","aminyl radical","[NH2]"],
    ["三硅烷-2-基自由基","trisilan-2-yl radical","[SiH3][SiH][SiH3]"],
    ["环戊-2,4-二烯-1-基自由基","cyclopenta-2,4-dien-1-yl radical","[CH]1C=CC=C1"],
    ["双环[2.2.1]庚-2-基自由基","bicyclo[2.2.1]heptan-2-yl radical","C12[CH]CC(CC1)C2"],
    ["螺[4.5]癸-8-基自由基","spiro[4.5]decan-8-yl radical","C1CCCC12CC[CH]CC2"],
    ["羟基自由基","hydroxyl radical","[OH]"],
    ["氢过氧基自由基","hydroperoxyl radical","[O]O"],
    ["N-甲基-O-丙酰羟胺","N-methyl-O-propanoylhydroxylamine","CCC(=O)ONC"],
    ["O-苯甲酰-N-乙基羟胺","O-benzoyl-N-ethylhydroxylamine","O=C(ONCC)c1ccccc1"],
    ["亚膦基甲酸甲酯","methyl phosphanylformate","[PH2]C(=O)OC"],
    ["甲酸甲酯","methyl formate","COC=O"],
    ["硼烷基甲酸甲酯","methyl boranylformate","[BH2]C(=O)OC"],
    ["亚膦基甲酸钠","sodium phosphanylformate","[PH2]C(=O)[O-].[Na+]"],
    ["二甲基(三甲基硅基)磷烷","dimethyl(trimethylsilyl)phosphane","CP([Si](C)(C)C)C"],
    ["二甲基(三甲基硅基)-λ⁵-磷烷酮","dimethyl(trimethylsilyl)-λ⁵-phosphanone","CP(=O)(C)[Si](C)(C)C"],
    ["三(三甲基硅基)磷烷","tris(trimethylsilyl)phosphane","P([Si](C)(C)C)([Si](C)(C)C)[Si](C)(C)C"],
    ["甲基二(硒烷基)硅烷","methylbis(selanyl)silane","C[SiH]([SeH])[SeH]"],
    ["甲基二(碲烷基)硅烷","methylbis(tellanyl)silane","C[SiH]([TeH])[TeH]"],
    ["三甲基(三甲基锗基)硅烷","trimethyl(trimethylgermyl)silane","C[Si](C)(C)[Ge](C)(C)C"],
    ["(二甲基硼烷基)(三甲基)硅烷","(dimethylboranyl)trimethylsilane","C[Si](C)(C)B(C)C"],
    ["二甲基次膦酸(三甲基硅基)酯","trimethylsilyl dimethylphosphinate","CP(=O)(C)O[Si](C)(C)C"],
    ["三硫代亚磷酸三甲酯","trimethyl phosphorotrithioite","P(SC)(SC)SC"],
    ["碳酸乙甲酯","ethyl methyl carbonate","COC(=O)OCC"],
    ["N-(乙硫代酰基)乙酰胺","N-thioacetylacetamide","CC(=O)NC(=S)C"],
    ["3-(乙硫代酰基)苯甲酸","3-thioacetylbenzoic acid","O=C(O)c1cc(C(=S)C)ccc1"],
    ["4-(丁硫代酰基)苯甲腈","4-butanethioylbenzonitrile","N#Cc1ccc(C(=S)CCC)cc1"],
    ["氯化二甲基(三甲基硅基)氧正离子","dimethyl(trimethylsilyl)oxidanium chloride","C[O+](C)[Si](C)(C)C.[Cl-]"],
    ["氯化叔丁基(二甲基)氧正离子","tert-butyldi(methyl)oxidanium chloride","C[O+](C)C(C)(C)C.[Cl-]"],
    ["S-甲基硫代碳酸","S-methyl hydrogen carbonothioate","CSC(=O)O"],
    ["S-甲基三硫代碳酸","S-methyl carbonotrithioic acid","CSC(=S)S"],
    ["O-甲基二硫代碳酸","O-methyl carbonodithioic acid","COC(=S)S"],
    ["乙碲硒代-Se-酸","ethanetelluroselenoic Se-acid","CC(=[Te])[SeH]"],
    ["乙碲硒代-Te-酸","ethanetelluroselenoic Te-acid","CC(=[Se])[TeH]"],
    ["乙硒硫代酸-S-甲酯","S-methyl ethaneselenothioate","CC(=[Se])SC"],
    ["乙硒硫代酸-Se-甲酯","Se-methyl ethaneselenothioate","CC(=S)[Se]C"],
    ["乙酰氟","acetyl fluoride","CC(=O)F"],
    ["丙-2-炔酰氯","prop-2-ynoyl chloride","C#CC(=O)Cl"],
    ["哌啶-1-甲酰溴","piperidine-1-carbonyl bromide","C1CCN(C(=O)Br)CC1"],
    ["乙硫代酰肼","ethanethiohydrazide","CC(=S)NN"],
    ["肼甲酸甲酯","methyl hydrazinecarboxylate","NNC(=O)OC"]
  ];
  const declaration=['OPENDRAW_ISOTOPE_LABEL','specific'];
  for(const [zh,en,s,mode]of examples){
    const p=rt.input(s),key=rt.canonical(s);
    assert.ok(p.input,s);
    if(mode)p.input.declaration={field:declaration[0],value:mode};
    for(const [lang,word]of [['zh',zh],['en',en]]){
      const r=rt.nameStructure(p.input,lang);
      assert.equal(r.name,word,s+' '+String(r.reason||lang));
      const back=await parse(word);
      assert(!back.ambiguous&&back.smiles,word);
      assert.equal(rt.canonical(back.smiles),key,word);
      assert.deepEqual(back.formulaField||null,mode?declaration:null,word);
      for(const seed of [14,443]){
        const next=permuteInput(p.input,seed);
        assert.equal(rt.nameStructure(next,lang).name,word,s);
      }
    }
  }
  for(const [z,e,s]of [
    ["[¹³C]甲烷","[13C]methane","[13CH4]"],
    ["[²H₁]甲烷","[2H1]methane","[2H]C"],
    ["二氯[²H₂]甲烷","dichloro[2H2]methane","ClC([2H])([2H])Cl"],
    ["1-(氨基[¹⁴C]甲基)环戊醇","1-(amino[14C]methyl)cyclopentanol","OC1([14CH2]N)CCCC1"],
    ["1-(氨基甲基)环戊-1-[¹⁸O]醇","1-(aminomethyl)cyclopentan-1-[18O]ol","[18OH]C1(CN)CCCC1"],
    ["[O,2,2,2-²H₄]乙醇","[2,2,2-2H3]ethan[2H]-ol","[2H]OCC([2H])([2H])[2H]"],
    ["[1-¹³C]乙醇","[1-13C]ethanol","C[13CH2]O"],
    ["[2-¹³C]乙醇","[2-13C]ethanol","[13CH3]CO"]
  ])for(const word of [z,e]){
    const back=await parse(word);
    assert.deepEqual(back.formulaField,declaration,word);
    assert.equal(rt.canonical(back.smiles),rt.canonical(s),word);
  }
  for(const word of ['[²H]甲烷','[2H]methane','[2-²H]乙醇','[13C]ethane','[O,2-²H]乙醇',
    '[13C]ethanol','[O,2-2H]ethanol','[def13C]氯仿','[1,2-¹³C₁]乙醇','[2-²H₂;2,¹⁸O₀;₁]乙醇']){
    const bad=await parse(word);assert(!bad.smiles&&bad.code==='label',word);
  }
  const natural=rt.input('C').input;
  assert(!rt.nameStructure({...natural,declaration:{field:declaration[0],value:'specific'}},'zh').ok);
  // Keep reading both legacy spellings of the O-acyl examples.
  for(const [word,s]of [['1-[(methylamino)oxy]ethan-1-one','CC(=O)ONC'],
    ['1-[(dimethylamino)oxy]ethan-1-one','CC(=O)ON(C)C']])
    assert.equal(rt.canonical((await parse(word)).smiles),rt.canonical(s),word);
  for(const word of ['tetramethylammonium dichloride','ethane-1,2-diaminium chloride',
    'ethane-1,2-diaminium tribromide','1,2-bis(triphenylphosphonio)ethane bromide']){
    const bad=await parse(word);assert(!bad.smiles&&bad.code==='salt',word);
  }
  // The alkyl, proton and chalcogen locants are independent.
  assert.equal(rt.canonical((await parse('S-methyl carbonothioic acid')).smiles),rt.canonical('CSC(=O)O'));
  for(const word of ['乙碲硒代-S-酸','乙硫代-Se-酸','乙碲硒代酸-S-乙酯',
    '乙硒硫代酸-Te-甲酯','N-甲基二硫代氨基甲-O-酸','S-甲基二硫代碳酸']){
    assert.equal((await parse(word)).smiles,'',word);
  }
  for(const s of ['[PH2]C(=O)OC','[BH2]C(=O)OC','[PH2]C(=O)O','[PH2]C(=O)Cl',
    '[PH2]C(=O)[O-]','[PH2]C(=O)[O-].[Na+]','[BH2]C(=O)OCC','[BH2]C(=O)Br']){
    const d=new Doc();addMolToDoc(d,smilesToMol(s),{});
    const atoms=[...d.atoms.keys()],src=nameSrc(d,atoms);
    for(const lang of ['zh','en']){
      const old=rt.name(s.slice(5),lang).name,current=rt.name(s,lang).name;
      const gen={lang,atoms,src,ver:21,eng:'OpenDraw 1.0.44'};
      assert.ok(old&&current&&old!==current,s);
      assert.equal(nameStale(d,{id:1,text:old,gen}),'rules',old);
      assert.equal(nameStale(d,{id:2,text:current,gen}),null);
      assert.equal(nameStale(d,{id:3,text:old+' *',gen}),null);
      assert.equal(nameStale(d,{id:4,text:old}),null);
      assert.equal(rt.canonical((await parse(current)).smiles),rt.canonical(s),current);
    }
  }
  const iodide=await parse('tetramethylammonium triiodide');
  assert.equal(rt.canonical(iodide.smiles),rt.canonical('C[N+](C)(C)C.I[I-]I'));
  assert.equal((await parse('tetrabutylammonium tribromide')).code,'tribromide');
  // A neutral Si atom with three methyl neighbours is never a carbon.
  // Only generated, unchanged labels matching the former output are stale.
  for(const [s,oldZh,oldEn]of [
    ['C[O+](C)[Si](C)(C)C','叔丁基(二甲基)氧正离子','tert-butyldi(methyl)oxidanium'],
    ['C[S+](C)[Si](C)(C)C.[Cl-]','氯化叔丁基(二甲基)硫正离子','tert-butyldi(methyl)sulfanium chloride'],
    ['C[I+][Si](C)(C)C.[Cl-]','氯化叔丁基(甲基)碘正离子','tert-butyl(methyl)iodanium chloride']
  ])for(const target of [s,s.replace('[Si]','C')]){
    const d=new Doc();addMolToDoc(d,smilesToMol(target),{});
    const atoms=[...d.atoms.keys()],src=nameSrc(d,atoms);
    for(const [lang,old]of [['en',oldEn],['zh',oldZh]]){
      const gen={lang,atoms,src,ver:21,eng:'OpenDraw 1.0.44'};
      assert.equal(nameStale(d,{id:1,text:old,gen}),target===s?'rules':null,old);
      assert.equal(nameStale(d,{id:2,text:rt.name(target,lang).name,gen}),null);
      assert.equal(nameStale(d,{id:3,text:old+' *',gen}),null);
      assert.equal(nameStale(d,{id:4,text:old}),null);
    }
  }
  // Compare complete labelled graphs. An O/S exchange at the two
  // ester bonds preserves the formula and is invisible to a mass check.
  // CCS 2017 pp. 184, 223–224, 248–249 and chapter 9.
  const branches=[
    ["甲酸[三(甲硅基)甲基]酯","trisilylmethyl formate","O=COC([SiH3])([SiH3])[SiH3]"],
    ["乙硫代酸-S-[三(甲硅基)甲基]酯","S-(trisilylmethyl) ethanethioate","CC(=O)SC([SiH3])([SiH3])[SiH3]"],
    ["乙硫代酸-O-[三(甲硅基)甲基]酯","O-(trisilylmethyl) ethanethioate","CC(=S)OC([SiH3])([SiH3])[SiH3]"],
    ["三(甲硅基)甲醇","trisilylmethanol","OC([SiH3])([SiH3])[SiH3]"],
    ["三(甲硅基)甲硫醇","trisilylmethanethiol","[SiH3]C([SiH3])([SiH3])S"],
    ["三(甲硅基)乙腈","trisilylacetonitrile","N#CC([SiH3])([SiH3])[SiH3]"],
    ["氯化甲基[三(甲硅基)甲基]氧正离子","methyl(trisilylmethyl)oxidanium chloride","C[OH+]C([SiH3])([SiH3])[SiH3].[Cl-]"],
    ["氯化三甲基[三(甲硅基)甲基]铵","N,N,N-trimethyl-1,1,1-trisilylmethanaminium chloride","C[N+](C)(C)C([SiH3])([SiH3])[SiH3].[Cl-]"],
    ["氯化三甲基[三(甲硅基)甲基]磷正离子","trimethyl(trisilylmethyl)phosphanium chloride","C[P+](C)(C)C([SiH3])([SiH3])[SiH3].[Cl-]"],
    ["三甲基[三(甲硅基)甲基]硅烷","trimethyl(trisilylmethyl)silane","C[Si](C)(C)C([SiH3])([SiH3])[SiH3]"],
    ["甲酸[(三甲基硅基)甲基]酯","(trimethylsilyl)methyl formate","O=COC[Si](C)(C)C"],
    ["(三甲基硅基)甲醇","(trimethylsilyl)methanol","OC[Si](C)(C)C"],
    ["二(甲硅基)甲醇","disilylmethanol","OC([SiH3])[SiH3]"],
    ["甲酸[二(甲硅基)甲基]酯","disilylmethyl formate","O=COC([SiH3])[SiH3]"],
    ["[2,3-二(甲硅基)苯基]硅烷","(2,3-disilylphenyl)silane","[SiH3]c1cccc([SiH3])c1[SiH3]"],
    ["N,N-二甲基甲胺氧化物","N,N-dimethylmethanamine N-oxide","C[N+](C)(C)[O-]"],
    ["1-氰基-N,N-二甲基甲胺氧化物","1-cyano-N,N-dimethylmethanamine N-oxide","C[N+](C)([O-])CC#N"],
    ["吡啶 1-氧化物","pyridine 1-oxide","[O-][n+]1ccccc1"],
    ["乙硫代-O-酸","ethanethioic O-acid","CC(O)=S"],
    ["乙硫代-S-酸","ethanethioic S-acid","CC(=O)S"],
    ["3-苯基丙-2-烯硫代-O-酸","3-phenylprop-2-enethioic O-acid","OC(=S)C=Cc1ccccc1"],
    ["三硫代碳酸","trithiocarbonic acid","S=C(S)S"],
    ["哌啶-1-二硫代甲酸","piperidine-1-carbodithioic acid","S=C(S)N1CCCCC1"],
    ["己二(二硫代)酸","hexanebis(dithioic acid)","S=C(S)CCCCC(=S)S"],
    ["苯-1,4-二甲酸氢甲酯","methyl hydrogen benzene-1,4-dicarboxylate","OC(=O)c1ccc(C(=O)OC)cc1"],
    ["4-[(甲硫基)羰基]苯甲酸","4-[(methylsulfanyl)carbonyl]benzoic acid","OC(=O)c1ccc(C(=O)SC)cc1"],
    ["4-[甲氧基(硫代羰基)]苯甲酸","4-[methoxy(thiocarbonyl)]benzoic acid","OC(=O)c1ccc(C(=S)OC)cc1"],
    ["4-[(甲硫基)(硫代羰基)]苯甲酸","4-[(methylsulfanyl)(thiocarbonyl)]benzoic acid","OC(=O)c1ccc(C(=S)SC)cc1"],
    ["4-{[(丙-2-基)氧基](硫代羰基)}苯甲酸","4-{[(propan-2-yl)oxy](thiocarbonyl)}benzoic acid","OC(=O)c1ccc(C(=S)OC(C)C)cc1"],
    ["4-{[(丙-2-基)硫基](硫代羰基)}苯-1-硫代甲-S-酸","4-{[(propan-2-yl)sulfanyl](thiocarbonyl)}benzene-1-carbothioic S-acid","O=C(S)c1ccc(C(=S)SC(C)C)cc1"],
    ["4-[(乙炔硫基)(硫代羰基)]苯甲酸","4-[(ethynylsulfanyl)(thiocarbonyl)]benzoic acid","OC(=O)c1ccc(C(=S)SC#C)cc1"],
    ["4-[(乙烯硫基)羰基]苯甲酸","4-[(ethenylsulfanyl)carbonyl]benzoic acid","C=CSC(=O)c1ccc(C(=O)O)cc1"],
    ["4-[(乙炔氧基)羰基]苯甲酸","4-[(ethynyloxy)carbonyl]benzoic acid","C#COC(=O)c1ccc(C(=O)O)cc1"],
    ["己二(硫代)-S-酸","hexanebis(thioic S-acid)","O=C(S)CCCCC(=O)S"],
    ["己二(硫代)-O-酸","hexanebis(thioic O-acid)","OC(=S)CCCCC(O)=S"],
    ["苯-1,2-二(二硫代甲)酸","benzene-1,2-dicarbodithioic acid","S=C(S)c1ccccc1C(=S)S"],
    ["苯-1,2-二(硫代甲)-S-酸","benzene-1,2-dicarbothioic S-acid","O=C(S)c1ccccc1C(=O)S"],
    ["甲三(硫代甲)-S-酸","methanetricarbothioic S-acid","O=C(S)C(C(=O)S)C(=O)S"],
    ["4-[羟基(硫代羰基)]吡啶-2-甲酸","4-[hydroxy(thiocarbonyl)]pyridine-2-carboxylic acid","O=C(O)c1cc(C(O)=S)ccn1"],
    ["4-(巯基羰基)吡啶-2-甲酸","4-(sulfanylcarbonyl)pyridine-2-carboxylic acid","O=C(O)c1cc(C(=O)S)ccn1"],
    ["吡咯烷-1-二硫代甲酸","pyrrolidine-1-carbodithioic acid","S=C(S)N1CCCC1"],
    ["吗啉-4-二硫代甲酸","morpholine-4-carbodithioic acid","S=C(S)N1CCOCC1"],
    ["哌啶-1-硫代甲-O-酸","piperidine-1-carbothioic O-acid","S=C(O)N1CCCCC1"],
    ["哌啶-1-硫代甲-S-酸","piperidine-1-carbothioic S-acid","O=C(S)N1CCCCC1"],
    ["哌嗪-1,4-二(二硫代甲)酸","piperazine-1,4-dicarbodithioic acid","S=C(S)N1CCN(C(=S)S)CC1"],
    ["4-(氢硒基羰基)苯甲酸","4-(selanylcarbonyl)benzoic acid","OC(=O)c1ccc(C(=O)[SeH])cc1"],
    ["4-[羟基(硒代羰基)]苯甲酸","4-[hydroxy(selenocarbonyl)]benzoic acid","OC(=O)c1ccc(C(=[Se])O)cc1"],
    ["4-[巯基(硒代羰基)]苯甲酸","4-[sulfanyl(selenocarbonyl)]benzoic acid","OC(=O)c1ccc(C(=[Se])S)cc1"],
    ["4-[氢硒基(硫代羰基)]苯甲酸","4-[selanyl(thiocarbonyl)]benzoic acid","OC(=O)c1ccc(C(=S)[SeH])cc1"],
    ["4-[氢硒基(硒代羰基)]苯甲酸","4-[selanyl(selenocarbonyl)]benzoic acid","OC(=O)c1ccc(C(=[Se])[SeH])cc1"],
    ["4-(氢碲基羰基)苯甲酸","4-(tellanylcarbonyl)benzoic acid","OC(=O)c1ccc(C(=O)[TeH])cc1"],
    ["环己烷硒硫代甲-Se-酸","cyclohexanecarboselenothioic Se-acid","[SeH]C(=S)C1CCCCC1"],
    ["三[(²H₁)甲硅基]甲醇","tri[(²H₁)silyl]methanol","[2H][SiH2]C(O)([SiH2][2H])[SiH2][2H]"],
    ["N,N-二甲基苯胺氧化物","N,N-dimethylaniline N-oxide","C[N+](C)([O-])c1ccccc1"],
    ["环己烷-1,4-二甲酰二氯","cyclohexane-1,4-dicarbonyl dichloride","O=C(Cl)C1CCC(C(=O)Cl)CC1"],
    ["丁二硫代酰胺","butanedithioamide","NC(=S)CCC(N)=S"],
    ["2,2-二[(¹⁸O)羟基甲基]丙-1,3-二[(¹⁸O)醇]","2,2-bis[(¹⁸O)hydroxymethyl]propane-1,3-di[(¹⁸O)ol]","[18OH]CC(C[18OH])(C[18OH])C[18OH]"],
    ["溴化(²H₉)叔丁基(三甲基)铵","2-(²H₃)methyl-N,N,N-trimethyl(1,1,1,3,3,3-²H₆)propan-2-aminium bromide","[2H]C([2H])([2H])C(C([2H])([2H])[2H])(C([2H])([2H])[2H])[N+](C)(C)C.[Br-]"],
    ["甲四硫代甲酰胺","methanetetracarbothioamide","NC(=S)C(C(N)=S)(C(N)=S)C(N)=S"],
    ["苯五[(¹⁸O)酚]","benzenepenta[(¹⁸O)ol]","[18OH]c1cc([18OH])c([18OH])c([18OH])c1[18OH]"]
  ];
  for (const [zh,en,sm] of branches) {
    const target=rt.canonical(sm),p=rt.input(sm);
    for (const [lang,name] of [['zh',zh],['en',en]]) {
      for (const input of [p.input,permuteInput(p.input,1239),permuteInput(p.input,8844)])
        assert.equal(rt.nameStructure(input,lang).name,name,sm);
      const back=await parse(name);
      assert.ok(back.smiles&&!back.ambiguous,name);
      assert.equal(rt.canonical(back.smiles),target,name);
    }
  }
  for (const [name,sm] of [
    ['三甲胺氧化物','C[N+](C)(C)[O-]'],['三甲基氮烷氧化物','C[N+](C)(C)[O-]'],
    ['吡啶 N-氧化物','[O-][n+]1ccccc1'],['(二甲基氮酰基)乙腈','C[N+](C)([O-])CC#N'],
    ['(二甲基亚硝基)乙腈','C[N+](C)([O-])CC#N'],['硫代肉桂-O-酸','OC(=S)C=Cc1ccccc1'],
    ['hexanebis(dithioic) acid','S=C(S)CCCCC(=S)S'],['己二硫代酸','CCCCCC(=S)S'],
    ['1,2,3-三甲硅基苯','[SiH3]c1cccc([SiH3])c1[SiH3]']
  ]) assert.equal(rt.canonical((await parse(name)).smiles),rt.canonical(sm),name);
  for(const name of ['甲酸(三甲硅基甲基)酯','三甲硅基甲醇','己二硫代-S-酸','己二硫代-O-酸',
    '己二(硫代)酸','己二(二硫代)-S-酸','己硒代酸','己硒硫代酸','苯硒代甲酸','3-(硫代羧基)丙酸',
    'hexanebis(thioic) acid','hexanebis(thioic acid)','hexanedithioic S-acid','hexanedithioic O-acid',
    'hexaneselenothioic acid','hexaneselenoic acid','selenobenzoic acid','3-(thiocarboxy)propanoic acid',
    '苯-1,3-三(硫代甲)-S-酸','丁二酰三氯','溴化(²H₈)叔丁基(三甲基)铵'])
    assert(!(await parse(name)).smiles,name);
  // Check the monovalent acid site separately from the double bonds.
  // CCS 2017 §6.5.2, Table 6-9. The English examples also check the
  // older prefix spelling independently of the generated infix form.
  {
    const forms=[
      ['亚磺酸','sulfinic acid','(=O)O'],
      ['硫代亚磺-O-酸','thiosulfinic O-acid','(=S)O'],
      ['硫代亚磺-S-酸','thiosulfinic S-acid','(=O)S'],
      ['二硫代亚磺酸','dithiosulfinic acid','(=S)S'],
      ['氨亚基替亚磺酸','sulfinimidic acid','(=N)O'],
      ['腙基替亚磺酸','sulfinohydrazonic acid','(=NN)O'],
      ['羟氨亚基替亚磺酸','sulfinohydroximic acid','(=NO)O'],
      ['磺酸','sulfonic acid','(=O)(=O)O'],
      ['硫代磺-O-酸','thiosulfonic O-acid','(=S)(=O)O'],
      ['硫代磺-S-酸','thiosulfonic S-acid','(=O)(=O)S'],
      ['二硫代磺-O-酸','dithiosulfonic O-acid','(=S)(=S)O'],
      ['二硫代磺-S-酸','dithiosulfonic S-acid','(=S)(=O)S'],
      ['三硫代磺酸','trithiosulfonic acid','(=S)(=S)S'],
      ['氨亚基替磺酸','sulfonimidic acid','(=O)(=N)O'],
      ['腙基替磺酸','sulfonohydrazonic acid','(=O)(=NN)O'],
      ['羟氨亚基替磺酸','sulfonohydroximic acid','(=O)(=NO)O'],
      ['硫代氨亚基替磺-O-酸','thiosulfonimidic O-acid','(=S)(=N)O'],
      ['硫代氨亚基替磺-S-酸','thiosulfonimidic S-acid','(=O)(=N)S'],
      ['二氨亚基替磺酸','sulfonodiimidic acid','(=N)(=N)O'],
    ];
    for(const [X,z,e] of [['S','磺','sulf'],['Se','硒','selen'],['Te','碲','tellur']]){
      const organyl=[['CC','乙','ethane'],['C=C','乙烯','ethene'],['C#C','乙炔','ethyne']];
      for(const [carbon,zh,en] of organyl)for(const [tail,english,ligands] of forms){
        const s=carbon+(X==='S'?'S':'['+X+']')+ligands;
        const target=rt.canonical(s),p=rt.input(s);
        for(const lang of ['zh','en']){
          const title=rt.nameStructure(p.input,lang).name;
          assert(title,s);
          if(lang==='zh')assert.equal(title,zh+tail.replace('磺',z),s);
          assert.equal(rt.nameStructure(permuteInput(p.input,218),lang).name,title,s);
          const back=await parse(title);
          assert(back.smiles&&!back.ambiguous,title);
          assert.equal(rt.canonical(back.smiles),target,title);
        }
        const spelling=en+english.replace('sulf',e);
        const got=await parse(spelling);
        assert(got.smiles&&!got.ambiguous,spelling);
        assert.equal(rt.canonical(got.smiles),target,spelling);
      }
    }
    for(const [title,sm] of [
      ['萘-2-二氨亚基替磺酸','OS(=N)(=N)c1ccc2ccccc2c1'],
      ['乙羟氨亚基替磺酸','CCS(=NO)(O)=O'],
      ['2-(三硫代磺酸基)苯-1-硫代磺-S-酸','SS(=S)(=S)c1ccccc1S(=O)(=O)S'],
      ['三硫代氨基甲酸酐','S=C(N)SC(N)=S'],['四硫代氨基甲过酸酐','S=C(N)SSC(N)=S'],
      ['磺胺酸','Nc1ccc(S(=O)(=O)O)cc1'],['3-selenopropanoic acid','O=[Se](=O)(O)CCC(=O)O'],
      ['3-selanylpropanoic acid','[SeH]CCC(=O)O'],
      ['三甲胺N-氧化物','C[N+](C)(C)[O-]'],['N-乙酰-O-甲基羟胺','CC(=O)NOC'],
      ['N-乙酰-N-甲基羟胺','CC(=O)N(C)O'],['乙酸2-氟苯酯','CC(=O)Oc1ccccc1F'],
      ['乙酸2-氟苄酯','CC(=O)OCc1ccccc1F'],['乙酸3,4-二甲氧基苯酯','CC(=O)Oc1cc(OC)c(OC)cc1'],
      ['2,2′-联吡啶N,N′-二氧化物','[O-][n+]1ccccc1-c1cccc[n+]1[O-]'],
      ['2-甲基-1,8-萘啶1-氧化物','Cc1ccc2cccnc2[n+]1[O-]'],
      ['3-氧氰基吡啶','[O-][N+]#Cc1cccnc1'],['3-氰基吡啶1-氧化物','N#Cc1ccc[n+]([O-])c1'],
      ['nicotinonitrile oxide','[O-][N+]#Cc1cccnc1'],['nicotinonitrile 1-oxide','N#Cc1ccc[n+]([O-])c1'],
      ['苯甲腈氧化物','[O-][N+]#Cc1ccccc1'],['benzonitrile oxide','[O-][N+]#Cc1ccccc1'],
      ['4-[(氧亚基-λ⁵-氮次基)甲基]苯甲酸甲酯','COC(=O)c1ccc(C#[N+][O-])cc1'],
      ['methyl 4-[(oxo-λ5-azanylidyne)methyl]benzoate','COC(=O)c1ccc(C#[N+][O-])cc1'],
      ['N-methylnicotinamide','CNC(=O)c1cccnc1'],['N,N-dimethylnicotinamide 1-oxide','CN(C)C(=O)c1ccc[n+]([O-])c1'],
      ['1-methyl-1,2-dihydro-3-picoline N-oxide','C[N+]1(CC(C)=CC=C1)[O-]'],
      ['1,3-benzoxazol-3(2H)-amine','NN1COc2ccccc21'],['1,3-benzothiazol-3(2H)-amine','NN1CSc2ccccc21'],
      ['1,4-dihydropyrido[2,3-b]pyrazine','N1C2=C(NC=C1)N=CC=C2'],
      ['五甲基吡咯','Cn1c(C)c(C)c(C)c1C'],['pentamethylpyridine','Cc1nc(C)c(C)c(C)c1C'],
      ['pentamethylpyrrole 1-oxide','C[N+]1([O-])C(C)=C(C)C(C)=C1C'],
      ['4-苯基-4H-二噻吩并[3,2-b:2′,3′-d]磷杂环戊二烯 4-氧化物','O=P1(c2ccccc2)c2ccsc2-c2sccc21'],
      ['11,12,14,15,17,18-六氢二苯并[b,e][1,4,7,10,13]五氧杂环十五碳熳','C1=COCCOC2=C(CCCC2)Oc2ccccc2OC=CO1'],
      ['butane-2-dithiosulfinic acid','CCC(C)S(=S)S'],['butane-2-dithiosulfonic O-acid','CCC(C)S(=S)(=S)O'],
      ['naphthalene-2-dithioselenonic S-acid','S[Se](=O)(=S)c1ccc2ccccc2c1'],
      ['naphthalene-2-trithiotelluronic acid','S[Te](=S)(=S)c1ccc2ccccc2c1'],
      ['氯化-1-甲基吡啶-1-正离子','C[n+]1ccccc1.[Cl-]'],
      ['二氯化-1,4-二甲基吡嗪-1,4-双正离子','C[n+]1cc[n+](C)cc1.[Cl-].[Cl-]'],
      ['氯化-3-乙基-1,3-苯并噁唑-3-正离子','CC[n+]1coc2ccccc21.[Cl-]'],
      ['1-methyl-1,2,3,6-tetrahydropyridine','CN1CCC=CC1'],
      ['1,4-dihydrobenzene','C1C=CCC=C1'],['pyridin-1(2H)-ol','ON1CC=CC=C1'],
      ['2-(喹啉-1(2H)-基)乙-1-胺','NCCN1CC=Cc2ccccc21'],
      ['methyl pyridine-1(2H)-carboxylate','COC(=O)N1CC=CC=C1'],
      ['2-甲基-1,8-萘啶8-氧化物','Cc1ccc2ccc[n+]([O-])c2n1'],
      ['9H-9,10-过氧桥吖啶','C1=CC=CC=2N3C4=CC=CC=C4C(C12)OO3'],
      ['2-(pyridin-1(4H)-yl)ethanol','OCCN1C=CCC=C1'],
      ['2-bromoanisole','COc1ccccc1Br'],['3-bromocatechol','Oc1cccc(Br)c1O'],
      ['3-ethylphthalic acid','CCc1cccc(C(=O)O)c1C(=O)O'],
      ['1-fluorobenzene-2-sulfonic acid','Fc1ccccc1S(=O)(=O)O'],
      ['1,4-dimethylcyclohexa-2,5-diene','CC1C=CC(C)C=C1'],
      ['3-甲基哒嗪1-氧化物','Cc1ccc[n+]([O-])n1'],['3-甲基哒嗪2-氧化物','Cc1cccn[n+]1[O-]'],
      ['吡嗪N-氧化物','[O-][n+]1ccncc1'],['2-甲基嘧啶N-氧化物','Cc1nccc[n+]1[O-]'],
      ['1-甲基哌啶N-氧化物','C[N+]1([O-])CCCCC1'],
      ['1-甲基-1,2-二氢吡啶N-氧化物','C[N+]1([O-])CC=CC=C1'],
      ['1-甲基-1,4-二氢吡啶N-氧化物','C[N+]1([O-])C=CCC=C1'],
      ['2-甲基吡啶N-氧化物','Cc1cccc[n+]1[O-]'],['1-methylpyridinium chloride','C[n+]1ccccc1.[Cl-]'],
      ['1-methylpyridin-2(1H)-one','Cn1ccccc1=O'],['1-methylimidazole','Cn1ccnc1'],
      ['1-ethyl-1λ4-thiophene','CC[SH]1C=CC=C1'],['1-ethylthiophen-1-ium','CC[s+]1cccc1'],
      ['thiophene 1-oxide','O=S1C=CC=C1'],['thiophene 1,1-dioxide','O=S1(=O)C=CC=C1']
    ]){
      const got=await parse(title);
      assert(got.smiles&&!got.ambiguous,title);
      assert.equal(rt.canonical(got.smiles),rt.canonical(sm),title);
    }
    for(const s of [
      '1-甲基吡啶','1-甲基吡啶N-氧化物','N-ethylpyridine','1-甲基喹啉1-氧化物',
      '2-methylisoquinoline 2-oxide','1-甲基喹喔啉','10-甲基吖啶','1-methyl-1,10-phenanthroline',
      'pyridine-1-carboxylic acid','2-(pyridin-1-yl)ethanol','N-(2-hydroxyethyl)pyridine',
      '3-methyloxazole','2-ethylisothiazole','3-methyl-1,3,4-oxadiazole N-oxide',
      '1-methylthiophene','1-ethylselenophene','1-ethyltellurophene','S-phenylthiophene',
      '3-甲基哒嗪N-氧化物','2-methylpyrazine N-oxide','quinazoline N-oxide',
      '1-甲基-1,8-萘啶','1-甲基-1,8-萘啶1-氧化物','1-methyl-1,8-naphthyridine',
      '1-methyl-3-picoline N-oxide','1-methyl-3-picoline','1-methylnicotinic acid',
      '1-methylquinaldine','N-ethylquinaldine','1-ethylpyrido[2,3-b]pyridine',
      '1-ethylpyrazino[2,3-b]pyrazine','1-methylpyrido[2,3-b]pyrazine',
      '2-methylfurazan','1-ethyl-1,2,4,5-tetrazine','2-methyl-1,2,5-oxadiazole',
      'hexamethylpyrrole','hexamethylpyrrole oxide','heptamethylbenzene','heptaphenylbenzene',
      'hexamethylpyridine','pyridine chloride','methylphosphane chloride',
      'nicotinonitrile N-oxide','2,6-pyridinedicarbonitrile N-oxide','N,N-dimethylnicotinamide N-oxide',
      '11,12,13,14,17,18-六氢二苯并[b,e][1,4,7,10,13]五氧杂环十五碳熳',
      '4-苯基-4H-二噻吩并[3,2-b:2′,3′-d]磷杂环戊二烯 5-氧化物',
      '氯化-1-甲基吡啶-2-正离子','二氯化-1-甲基吡啶-1-正离子','氯化-1,4-二甲基吡嗪-1,4-双正离子',
      '1-methyl-1,3-dihydropyridine','1,2,4,5-tetrahydropyridine','1,3-dihydrobenzene',
      'pyridin-1(1H)-ol','2-(pyridin-1(3H)-yl)ethanol','2-(pyridin-2(4H)-yl)ethanol',
      '1,3,5-triazine-1(1H)-carboxylic acid','methyl pyridine-1(3H)-carboxylate',
      '1-bromoanisole','2-bromocatechol','1,2-dimethylcatechol','1-chloro-2-bromocatechol',
      '3-fluororesorcinol','4-fluorohydroquinone','2-ethylphthalic acid','1-methylbenzophenone',
      '1-chlorobenzenesulfonamide','3-methylpyridazine oxide','quinazoline oxide',
      '乙酸(1-氯苯基)酯','乙酸1-氟苄酯','乙酸2,2-二氟苯酯','乙酸2-甲基-1-氟苯酯',
      '1-methylbenzamide','(1-methylphenyl) acetate','3-(1-methylphenyl)propionic acid',
      'ethanethiosulfinic acid','ethanesulfonothioic acid','ethanedithiosulfonic acid',
      'ethanesulfonodithioic acid','ethanethiosulfonimidic acid','ethaneselenonothioic acid'
    ])assert(!(await parse(s)).smiles,s);
  }
  // CCS §§3.3.3.1, 3.7.2.1 and 4.1.2. Check the structures drawn
  // on pp. 52–54, 106 and 143 before comparing generated names.
  for(const [sm,spellings] of [
    ['N1C=C1',['氮杂环丙烯','1H-氮杂环丙烯','1H-azirine']],
    ['S1C=NCC1',['2-噻唑啉','4H,5H-1,3-硫氮杂环戊熳']],
    ['O1N=CC=N1',['呋咱','1,2,5-噁二唑']],
    ['O1COCOCOC1',['1,3,5,7-四氧杂环辛烷','1,3,5,7-tetroxacane','1,3,5,7-tetroxocane']],
    ['S1C=CN=CC=C1',['1-硫杂-4-氮杂环庚-2,4,6-三烯','1,4-thiazepine']],
    ['C1C=CCc2ccccc12',['1,4-二氢化萘','1,4-二氢(化)萘','1,4-dihydronaphthalene']],
    ['C1=CC2(C=Cc3ccccc3C2)Cc2ccccc21',['2,2′(1H,1′H)-螺二萘','2,2′(1H,1′H)-螺二[萘]','2,2′(1H,1′H)-spiro-bi[naphthalene]']],
    ['C12(CC=C3C=CC=CC=C31)C=C4C=CC=CC=C4C2',['1′H,2H-1,2′-螺二[薁]','1′H,2H-1,2′-spirobi[azulene]']],
    // CCS 2017 pp. 142–143, including the printed spellings and systematic equivalents.
    ['CC=CCCC',['己-2-烯','hex-2-ene']],
    ['CC#CCC',['戊-2-炔','pent-2-yne']],
    ['CC=CC=CC',['己-2,4-二烯','hexa-2,4-diene']],
    ['C=CCC#C',['戊-1-烯-4-炔','pent-1-en-4-yne']],
    ['C=CC=CC#C',['己-1,3-二烯-5-炔','hexa-1,3-dien-5-yne']],
    ['C#CC=CC',['戊-3-烯-1-炔','pent-3-en-1-yne']],
    ['C=12CCCCCCC(CCCCC1)C2',['双环[6.5.1]十四碳-1(13)-烯','二环[6.5.1]十四碳-8-烯','bicyclo[6.5.1]tetradec-1(13)-ene','bicycle[6.5.1] tetradec-1(13)-ene','bicyclo[6.5.1]tetradec-8-ene']],
    ['NN=NNN',['戊氮-2-烯','pentaaz-2-ene']],
    ['P=NP=NP',['三磷氮-1,3-二烯','triphosphaza-1,3-diene']],
    ['CC(C)CCC[C@@H](C)[C@H]1CC[C@H]2[C@@H]3CC=C4C[C@@H](O)CC[C@]4(C)[C@H]3CC[C@]12C',['胆固醇','胆甾醇','胆甾-5-烯-3β-醇','cholesterol']],
    ['CC(C)CCC[C@@H](C)[C@H]1CC[C@H]2C3=CC=C4C[C@@H](O)CC[C@]4(C)[C@H]3CC[C@]12C',['7,8-双脱氢胆固醇','7-脱氢胆固醇','胆甾-5,7-二烯-3β-醇','7,8-didehydrocholesterol','7-dehydrocholesterol','cholesta-5,7-dien-3β-ol']],
    ['N/N=N/NN',['(2E)-戊氮-2-烯','(2E)-pentaaz-2-ene']],
    ['N/N=N\\NN',['(2Z)-戊氮-2-烯','(2Z)-pentaaz-2-ene']],
    ['P1=CCCCCC1',['1,2-双脱氢磷杂环庚烷','3,4,5,6-四氢-2H-磷杂庚环']],
    ['C1CCCC2=CC=CC=C12',['1,2,3,4-四氢化萘','1,2,3,4-tetrahydronaphthalene']],
    ['Cc1cno[n+]1[O-]',['3-methylfurazan 2-oxide']],
    ['Cc1c[n+]([O-])on1',['3-methylfurazan 5-oxide']],
    ['[O-][N+]#Cc1cnccn1',['pyrazine-2-carbonitrile oxide']],
    ['Cc1ncc[n+]([O-])c1',['2-methylpyrazine 4-oxide']],
    ['C[n+]1cc(C(=O)O)ccc1.[Cl-]',['3-羧基-1-甲基吡啶氯化盐','3-carboxy-1-methylpyridinium chloride']],
    ['C[n+]1cc(C(=O)OO)ccc1.[Cl-]',['3-(过氧羧基)-1-甲基吡啶氯化盐','3-(hydroperoxycarbonyl)-1-methylpyridinium chloride']],
    ['C[n+]1ccccc1.[Cl-]',['氯化1-甲基吡啶鎓','1-甲基吡啶氯化盐']],
    ['[Cl-]',['氯离子','chloride ion']],['[Cl-].n1ccccc1',['chloride and pyridine','pyridine; chloride']]
  ])for(const n of spellings){
    const r=await parse(n);
    assert(r.smiles&&!r.ambiguous,n);
    assert.equal(rt.canonical(r.smiles),rt.canonical(sm),n);
  }
  for(const [sm,zh,en] of [
    ['P1=CP=CP=C1','1,3,5-三磷杂环己熳','1,3,5-triphosphinine'],
    ['P1=CC=C(C)1','4-甲基-1-磷杂环丁-1,3-二烯','4-methyl-1-phosphacyclobuta-1,3-diene'],
    ['P1=CB=CP=CB=C(C)1','4-甲基-1,5-二磷杂-3,7-二硼杂环辛-1,3,5,7-四烯','4-methyl-1,5-diphospha-3,7-diboracycloocta-1,3,5,7-tetraene']
  ])for(const [lang,word] of [['zh',zh],['en',en]]){
    assert.equal(rt.name(sm,lang).name,word);
    assert.equal(rt.nameStructure(permuteInput(rt.input(sm).input,479),lang).name,word);
    assert.equal(rt.canonical((await parse(word)).smiles),rt.canonical(sm),word);
  }
  for(const [host,n,labels] of [
    // Tetraborate in borax carries four OH groups. Only the remaining
    // eight water molecules belong in the solvent declaration.
    ['[Na+].[Na+].O[B-]12OB(O)O[B-](O)(O1)OB(O)O2',8,['四硼酸钠十水合物','sodium tetraborate decahydrate','硼砂']],
    ['[Na+].[Na+].O[B-]12OB(O)O[B-](O)(O1)OB(O)O2',3,['四硼酸钠五水合物','sodium tetraborate pentahydrate','五水合四硼酸钠']],
    ['[Fe+3].[O-][N+]([O-])=O.[O-][N+]([O-])=O.[O-][N+]([O-])=O',3,['硝酸铁(III)三水合物','iron(III) nitrate trihydrate']],
    ['[Mg+2].[O-][N+]([O-])=O.[O-][N+]([O-])=O',2,['二硝酸镁二水合物','magnesium dinitrate dihydrate','magnesium(II) nitrate dihydrate']],
    ['[S-]S([O-])(=O)=O.[Na+].[Na+]',5,['硫代硫酸二钠五水合物','disodium thiosulfate pentahydrate','sodium thiosulfate pentahydrate']],
    ['[Na+].CC([O-])=O',3,['乙酸钠三水合物','sodium acetate trihydrate']],
    ['[Mg+2].[O-]S(=O)(=O)[O-]',7,['硫酸镁七水合物','magnesium sulfate heptahydrate','七水合硫酸镁']],
    ['[Na+].[Na+].[Na+].[Na+].[O-]P([O-])(=O)OP([O-])([O-])=O',10,['焦磷酸四钠十水合物','tetrasodium diphosphate decahydrate','tetrasodium pyrophosphate decahydrate']],
    ['[Al+3].[Al+3].[O-]S(=O)(=O)[O-].[O-]S(=O)(=O)[O-].[O-]S(=O)(=O)[O-]',18,['三硫酸二铝十八水合物','dialuminium tris(sulfate) octadecahydrate','aluminium sulfate octadecahydrate']],
    ['[Al+3].[K+].[O-]S(=O)(=O)[O-].[O-]S(=O)(=O)[O-]',12,['硫酸铝钾十二水合物','aluminium potassium bis(sulfate) dodecahydrate']],
    ['[Li+].[O-]Cl(=O)(=O)=O',3,['高氯酸锂三水合物','lithium perchlorate trihydrate']],
    ['[Ca+2].[Cl-].[Cl-]',2,['二水合氯化钙','氯化钙二水合物','氯化钙·二水合物','二氯化钙二水合物','calcium chloride dihydrate']],
    ['[Fe+3].[Cl-].[Cl-].[Cl-]',6,['六水合氯化铁(Ⅲ)','氯化铁(III)六水合物','氯化铁·6H₂O','iron(III) chloride hexahydrate']],
    ['[Ca+2].[Cl-].[Cl-]',13,['十三水合氯化钙','氯化钙十三水合物']],
    ['[Fe+2].[Cl-].[Cl-]',4,['四水合氯化亚铁','氯化铁(II)四水合物']],
    ['[Cu+2].[O-]S([O-])(=O)=O',5,['五水合硫酸铜','硫酸铜(II)五水合物']],
    ['[Cl-].C[N+](C)(C)C',2,['二水合氯化四甲基铵','氯化四甲基铵二水合物']]
  ])for(const label of labels){
    const r=await parse(label);
    assert.equal(rt.canonical(r.smiles),rt.canonical(host+'.O'.repeat(n)),label);
    assert.deepEqual(r.formulaField,['OPENDRAW_SOLVATE','water '+n],label);
  }
  for(const text of [
    '2,4,6,8-tetrahydronaphthalene','2,4,6,8tetrahydronaphthalene','2,4,6,8 四氢化萘',
    '2,4,6,8-tetrahydro-1-cyclohexylnaphthalene','2,4,6,8-tetrahydroquinoline N-oxide',
    '2,4,6,8-tetrahydro-1-pyrrolidinylnaphthalene','2,4,6,8-tetrahydroisoquinoline N-oxide',
    'pyrazine-2-carboxylic acid N-oxide hydrochloride','pyrazine-2-thiol oxide',
    '2-methylpyrazine N-oxide hydrochloride',"2,3'-bipyridine N-oxide hydrochloride",
    '吡嗪-2-甲酸N-氧化物','3-methylfurazan N-oxide','1,1-二磷杂环辛-1,3,5,7-四烯',
    '1-硫杂-4-氮杂环庚-1,4,6-三烯','1-硫杂-4-氮杂环庚-2,2,6-三烯',
    'spirobi[1,3-dithiolane]','1,1′-spirobi[1,3-thiazolidine]','氯化亚铁(III)六水合物',
    '氯化1,1-二甲基吡啶鎓','三水合氯化钙二水合物','氯化钙二十二水合物','氯化钙一二水合物',
    'pyridine chloride dihydrate','pyridine chloride ethanol solvate','tetramethylammonium dichloride dihydrate',
    'ammonium dichloride hexahydrate','pentamethylpyrrole chloride dihydrate',
    'sodium disilicate','sodium tetraborate','(1E,3E)-三磷氮-1,3-二烯',
    'iron(III) mononitrate trihydrate','iron(II) tetranitrate dihydrate','magnesium(II) mononitrate dihydrate',
    'pyridinium dichloride dihydrate','sodium dichloride','pyridinium trichloride',
    'bis(methyl)ammonium dichloride','sodium(II) chloride','pyridinium dinitrate',
    'pyridinium bis(nitrate)','pyridinium bis(tetrafluoroborate)','pyridinium diacetate',
    'potassium diacetate','ferric(II) chloride','ferrous(III) chloride','sodium(II) nitrate',
    'iron(3+) dichloride','iron(2+) trichloride','pyridinium dinitrite'
  ])assert(!(await parse(text)).smiles,text);
  // A molecular prefix and an explicit oxidation state give different
  // drawings. A stoichiometry error must not manufacture a second cation.
  for (const [label,graph] of [
    ['iron(3+) chloride','[Fe+3].[Cl-].[Cl-].[Cl-]'],
    ['ferric(III) chloride','[Fe+3].[Cl-].[Cl-].[Cl-]'],
    ['氯化铁(3+)','[Fe+3].[Cl-].[Cl-].[Cl-]'],
    ['bis(pyridinium) bis(nitrate)','[nH+]1ccccc1.[nH+]1ccccc1.[O-][N+]([O-])=O.[O-][N+]([O-])=O'],
    ['magnesium diacetate','[Mg+2].CC(=O)[O-].CC(=O)[O-]'],
    ['titanium tetrachloride','Cl[Ti](Cl)(Cl)Cl'],
    ['titanium(IV) chloride','[Ti+4].[Cl-].[Cl-].[Cl-].[Cl-]'],
    ['magnesium nitrate','[Mg+2].[O-][N+]([O-])=O.[O-][N+]([O-])=O'],
    ['ethylenediammonium nitrate','[NH3+]CC[NH3+].[O-][N+]([O-])=O.[O-][N+]([O-])=O'],
    ['bis(pyridinium) dichloride','[nH+]1ccccc1.[nH+]1ccccc1.[Cl-].[Cl-]'],
    ['nitrobenzene','[O-][N+](=O)c1ccccc1'],
    ['3-甲基-1,2,5-噁二唑 2-氧化物','Cc1cno[n+]1[O-]'],
    ['4-甲基-1,2,5-噁二唑 2-氧化物','Cc1c[n+]([O-])on1']
  ]){
    assert.equal(rt.canonical((await parse(label)).smiles),rt.canonical(graph),label);
    if (label.includes('噁二唑')) assert.equal(rt.name(graph,'zh').name,label);
  }
  // Resolve one acid anion independently of the metal. Distinguish a
  // multiplier on the whole anion from substituents in dichloroacetate.
  for(const [target,words,water]of [
    ['[Zn+2].[Zn+2].[Zn+2].[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-].[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-].O.O',['二(2-羟基丙-1,2,3-三甲酸)三锌二水合物','trizinc bis(2-hydroxypropane-1,2,3-tricarboxylate) dihydrate','二水合柠檬酸锌'],'water 2'],
    ['[Ca+2].[Ca+2].[Ca+2].[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-].[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-].O.O.O.O',['二(2-羟基丙-1,2,3-三甲酸)三钙四水合物','tricalcium bis(2-hydroxypropane-1,2,3-tricarboxylate) tetrahydrate','四水合柠檬酸钙'],'water 4'],
    ['[Mg+2].[Mg+2].[Mg+2].[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-].[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-].O.O',['二(2-羟基丙-1,2,3-三甲酸)三镁二水合物','trimagnesium bis(2-hydroxypropane-1,2,3-tricarboxylate) dihydrate','trimagnesium dicitrate dihydrate'],'water 2'],
    ['[Na+].[Na+].[Na+].[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-].O.O',['2-羟基丙-1,2,3-三甲酸三钠二水合物','trisodium 2-hydroxypropane-1,2,3-tricarboxylate dihydrate','二水合柠檬酸钠'],'water 2'],
    ['[Mg+2].CC(O)C(=O)[O-].CC(O)C(=O)[O-].O.O.O.O.O.O',['二(2-羟基丙酸)镁六水合物','magnesium bis(2-hydroxypropanoate) hexahydrate','六水合乳酸镁'],'water 6'],
    ['[K+].[K+].[K+].[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-].O',['2-羟基丙-1,2,3-三甲酸三钾一水合物','tripotassium 2-hydroxypropane-1,2,3-tricarboxylate monohydrate','一水合柠檬酸钾'],'water 1'],
    ['[Fe+3].[Fe+3].[O-]C(=O)CCC(=O)[O-].[O-]C(=O)CCC(=O)[O-].[O-]C(=O)CCC(=O)[O-]',['丁二酸铁(III)','iron(III) butanedioate','iron(III) tris(succinate)'],null],
    ['[Fe+3].CC(O)C(=O)[O-].CC(O)C(=O)[O-].CC(O)C(=O)[O-]',['2-羟基丙酸铁(III)','iron(III) 2-hydroxypropanoate','iron(III) lactate'],null],
    ['[Mg+2].Oc1ccccc1C(=O)[O-].Oc1ccccc1C(=O)[O-]',['二(2-羟基苯甲酸)镁','magnesium bis(2-hydroxybenzoate)','水杨酸镁'],null],
    ['[Na+].ClC(Cl)C(=O)[O-]',['二氯乙酸钠','sodium dichloroacetate'],null],
    ['[K+].OC(c1ccccc1)C(=O)[O-]',['羟基(苯基)乙酸钾','potassium hydroxy(phenyl)acetate','苦杏仁酸钾'],null],
    ['[Na+].CC(=O)Oc1ccccc1C(=O)[O-]',['2-(乙酰氧基)苯甲酸钠','sodium 2-(acetyloxy)benzoate','乙酰水杨酸钠'],null],
    ['[Na+].C[C@H](O)C(=O)[O-]',['(S)-2-羟基丙酸钠','sodium (2S)-2-hydroxypropanoate','(2S)-2-羟基丙酸钠'],null],
    ['[Na+].C[C@@H](O)C(=O)[O-]',['(R)-2-羟基丙酸钠','sodium (2R)-2-hydroxypropanoate','(2R)-2-羟基丙酸钠'],null],
    ['[Na+].O=C([O-])C(c1ccccc1)c1ccccc1',['sodium diphenylacetate','二苯基乙酸钠'],null],
    ['[K+].O=C(O)C(O)C(O)C(=O)[O-]',['potassium hydrogen tartrate','酒石酸氢钾'],null]
  ])for(const label of words){
    const hit=await parse(label);
    assert(hit.smiles&&!hit.ambiguous,label);
    assert.equal(rt.canonical(hit.smiles),rt.canonical(target),label);
    assert.deepEqual(hit.formulaField||null,water?['OPENDRAW_SOLVATE',water]:null,label);
  }
  // Direct B–C versus B–O–C, different hydrogen counts at boron,
  // and groups that multiply the whole anion rather than a ligand.
  for(const [target,words] of [
    ['[Na+].[Na+].c1ccccc1B([O-])[O-]',['苯基硼酸二钠','disodium phenylboronate']],
    ['[Na+].[Na+].c1ccccc1OB([O-])[O-]',['硼酸二钠苯酯','disodium phenyl borate']],
    ['[K+].[B-](C)(F)(F)F',['三氟(甲基)硼酸钾','potassium trifluoro(methyl)boranuide']],
    ['[K+].[K+].FC(F)(F)B([O-])[O-]',['(三氟甲基)硼酸二钾','dipotassium (trifluoromethyl)boronate']],
    ['[Na+].[B-](c1ccccc1)(c1ccccc1)(c1ccccc1)c1ccccc1',['四苯基硼酸钠','sodium tetraphenylboranuide','四苯硼钠','四苯硼酸钠']],
    ['[Na+].[B-](c1ccc(F)cc1)(O)(O)O',['三羟基·(4-氟苯基)合硼(III)酸钠','sodium (4-fluorophenyl)tri(hydroxy)boranuide']],
    ['[Li+].[BH-](CC)(CC)CC',['三乙基硼氢化锂','lithium triethylboranuide','lithium triethylborohydride']],
    ['[Na+].[BH3-]C',['甲基硼氢化钠','sodium methylboranuide']],
    ['[Mg+2].B(C)([H])[O-].B(C)([H])[O-]',['二(甲基次硼酸)镁','magnesium bis(methylborinate)']],
    ['[Mg+2].B(C)(C)[O-].B(C)(C)[O-]',['二(二甲基次硼酸)镁','magnesium bis(dimethylborinate)']],
    ['[Mg+2].CP(=O)[O-].CP(=O)[O-]',['二(甲基次膦酸)镁','magnesium bis(methylphosphinate)']],
    ['[Mg+2].CP(C)(=O)[O-].CP(C)(=O)[O-]',['二(二甲基次膦酸)镁','magnesium bis(dimethylphosphinate)']],
    ['[Mg+2].C[AsH](=O)[O-].C[AsH](=O)[O-]',['二(甲基次胂酸)镁','magnesium bis(methylarsinate)']],
    ['[Mg+2].C[As](C)(=O)[O-].C[As](C)(=O)[O-]',['二(二甲基次胂酸)镁','magnesium bis(dimethylarsinate)']],
    ['[Mg+2].B(C)(O)[O-].B(C)(O)[O-]',['二(甲基硼酸氢)镁','magnesium bis(hydrogen methylboronate)']],
    ['[Na+].B(c1ccccc1)(OC)[O-]',['苯基硼酸钠甲酯','sodium methyl phenylboronate']],
    ['[Na+].[B-](c1ccccc1)(F)(F)O',['二氟·羟基·苯基合硼(III)酸钠','sodium difluoro(hydroxy)(phenyl)boranuide']],
    ['[Na+].[Na+].[Si](c1ccccc1)(O)([O-])[O-]',['羟基(苯基)硅双醇二钠','disodium hydroxy(phenyl)silanebis(olate)']],
    ['[Fe+3].B(C)(OC)[O-].B(C)(OC)[O-].B(C)(OC)[O-]',['叁(甲基硼酸甲酯根)铁(III)','iron(III) tris(methyl methylboronate)']],
    ['[Na+].Clc1cc(Cl)ccc1OCC(=O)[O-]',['(2,4-二氯苯氧基)乙酸钠','sodium (2,4-dichlorophenoxy)acetate','2,4-二氯苯氧乙酸钠']],
    ['[Li+].O=C1O[B-]2(OC(=O)C(=O)O2)OC1=O',['双草酸硼酸锂','lithium bis(oxalato)borate','LiBOB','双(草酸)硼酸锂','双(乙二酸)合硼酸锂']],
    ['[Na+].O=C1O[B-](F)(F)OC1=O',['二氟草酸硼酸钠','sodium difluoro(oxalato)borate','NaDFOB','二氟(草酸)硼酸钠','二氟(草酸根)合硼(III)酸钠']],
    ['[Na+].[B-](Cl)(F)(F)C',['氯(二氟)(甲基)硼酸钠','sodium chlorodi(fluoro)(methyl)boranuide']],
    ['[Na+].[B-](F)(F)(c1ccc(F)cc1)c1ccc(F)cc1',['二氟二(4-氟苯基)硼酸钠','sodium difluorobis(4-fluorophenyl)boranuide']],
    ['[Fe+3].[O-]B(C)O[C@H](C)CC.[O-]B(C)O[C@H](C)CC.[O-]B(C)O[C@H](C)CC',['叁{甲基硼酸[(2R)-丁-2-基]酯根}铁(III)','iron(III) tris[(2R)-butan-2-yl methylboronate]']],
    ['[Fe+3].[O-]B(C)O[C@@H](C)CC.[O-]B(C)O[C@@H](C)CC.[O-]B(C)O[C@@H](C)CC',['叁{甲基硼酸[(2S)-丁-2-基]酯根}铁(III)','iron(III) tris[(2S)-butan-2-yl methylboronate]']],
    ['[K+].F[B-](F)(OC)OCC',['二氟·乙氧基·甲氧基合硼(III)酸钾','potassium ethoxydi(fluoro)(methoxy)boranuide']]
  ]){
    for(const [i,lang] of ['zh','en'].entries())assert.equal(rt.name(target,lang).name,words[i],target);
    for(const label of words){
      const hit=await parse(label);
      assert(hit.smiles&&!hit.ambiguous,label);
      assert.equal(rt.canonical(hit.smiles),rt.canonical(target),label);
    }
  }
  for(const word of ['二氯苯氧乙酸','三甲基硼酸钠','四甲基硼氢化钠','硼酸三钠苯酯',
    '苯基硼酸二钠甲酯','二(甲基次膦酸)钠','sodium tetraphenylborohydride',
    '二氟(三甲基)硼酸钠','三(苯基)合硼(III)酸钠','五(甲基)合硼(III)酸钠','四(甲基)合硼(IV)酸钠',
    '双(草酸)硼酸二锂','三氟(三乙基)硼酸钠','二氟(二苯基)硼酸二钠',
    'iron(III) bis(propan-2-yl methylboronate)','iron(III) bis[(2S)-butan-2-yl methylboronate]']){
    const hit=await parse(word);
    assert(!hit.smiles||hit.ambiguous,word);
  }
  assert.equal(rt.canonical((await parse('二氯(苯氧基)乙酸')).smiles),rt.canonical('ClC(Cl)(Oc1ccccc1)C(=O)O'));
  // Never rewrite text. Only flag a verified automatic caption in an
  // older document whose graph actually contains the B–H bond.
  for(const [target,old,current] of [
    ['[Li+].[BH-](CC)(CC)CC','三乙基硼酸锂','三乙基硼氢化锂'],
    ['[Na+].[BH3-]C','甲基硼酸钠','甲基硼氢化钠'],
    ['[Mg+2].[BH3-]C.[BH3-]C','二(甲基硼酸)镁','二(甲基硼氢化)镁']
  ]){
    const d=new Doc();
    addMolToDoc(d,smilesToMol(target),{});
    const atoms=[...d.atoms.keys()],gen={lang:'zh',atoms,src:nameSrc(d,atoms),ver:22,eng:'OpenDraw 1.0.44'};
    assert.equal(rt.name(target,'zh').name,current);
    assert.equal(nameStale(d,{id:1,text:old,gen}),'rules',old);
    assert.equal(nameStale(d,{id:2,text:current,gen}),null);
    assert.equal(nameStale(d,{id:3,text:old+' *',gen}),null);
    assert.equal(nameStale(d,{id:4,text:old}),null);
  }
  // Mixed inorganic halido and hydroxido ligands. Verify all four
  // positions, both ligand orders and a grouped divalent salt.
  const ligands=['O','I','F','Cl','Br'];
  let shells=0;
  for(let i=0;i<5;i++)for(let j=i;j<5;j++)for(let k=j;k<5;k++)for(let l=k;l<5;l++){
    if(i===l)continue;
    const ion=ligands[l]+'[B-]('+ligands[i]+')('+ligands[j]+')'+ligands[k];
    for(const graph of [ion,'[Na+].'+ion,'[Mg+2].'+ion+'.'+ion]){
      for(const lang of ['zh','en']){
        const name=rt.name(graph,lang).name;
        assert(name,graph);
        const hit=await parse(name);
        assert(hit.smiles&&!hit.ambiguous,name);
        assert.equal(rt.canonical(hit.smiles),rt.canonical(graph),name);
      }
    }
    shells++;
  }
  assert.equal(shells,65);
  assert.equal(rt.name('[Na+].O[B-](Cl)(F)I','zh').name,'氯·氟·碘·羟基合硼(III)酸钠');
  assert.equal(rt.name('[Na+].O[B-](Cl)(F)I','en').name,'sodium chloridofluoridohydroxidoiodidoborate');
  for(const sm of ['[Na+].F[B@-](Cl)(Br)O','[Na+].F[B@@-](Cl)(Br)O',
      '[Na+].F[10B-](Cl)(F)O','[Li+].F[B-](Cl)(F)[18OH]','[Mg+2].F[B-](Cl)(F)O'])
    for(const lang of ['zh','en'])assert(!rt.name(sm,lang).name,sm);
  // Seven cation spellings, six hydration counts. The anhydrous unit
  // for a divalent metal is three ions and two citrate trianions.
  for(const [unit,el] of [
    ['zinc','Zn'],['zinc(II)','Zn'],['magnesium','Mg'],['magnesium(II)','Mg'],
    ['calcium','Ca'],['barium','Ba'],['strontium','Sr']
  ])for(const [n,prefix] of [[1,'mono'],[2,'di'],[3,'tri'],[4,'tetra'],[6,'hexa'],[9,'nona']]){
    const label=unit+' citrate '+prefix+'hydrate';
    const graph=('['+el+'+2].').repeat(3)+'[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-]'+
      '.[O-]C(=O)CC(O)(C(=O)[O-])CC(=O)[O-]'+'.O'.repeat(n);
    const r=await parse(label);
    assert(r.smiles&&!r.ambiguous,label);
    assert.equal(rt.canonical(r.smiles),rt.canonical(graph),label);
    assert.deepEqual(r.formulaField,['OPENDRAW_SOLVATE','water '+n],label);
  }
  for(const word of [
    "iron(III) monolactate",
    "iron(III) dilactate",
    "iron(III) tetralactate",
    "magnesium(II) monolactate dihydrate",
    "copper(II) monosalicylate",
    "magnesium(II) disuccinate",
    "triiron(III) dicitrate",
    "pyridinium dilactate",
    "tetramethylammonium disalicylate",
    "triammonium dihydrogen citrate",
    "三水合二乳酸铁(III)",
    "柠檬酸氢三钠",
    'iron(III) disuccinate','triiron(III) hydrogen citrate','zinc monotriflate',
    'trilithium hydrogen citrate','tripotassium hydrogen citrate','trisodium hydrogen citrate'
  ])assert(!(await parse(word)).smiles,word);
  // Keep hydrate fragments separate, translated as a whole, with no
  // interaction with neighbouring structures or the original atom order.
  for(let n=1;n<=21;n++){
    const doc=new Doc(), host='[Ca+2].[Cl-].[Cl-]';
    const fixed=addMolToDoc(doc,smilesToMol('CCO')).atoms;
    const ids=addMolToDoc(doc,smilesToMol('O.'+host+'.O'.repeat(n-1))).atoms;
    const coords=group=>group.map(id=>{const a=doc.atoms.get(id);return [a.x,a.y]});
    const boxes=()=>{const sc=buildScene(doc);return doc.fragments(ids).map(f=>atomsBox(doc,sc,f))};
    const before=coords(fixed), initial=coords(ids), bonds=JSON.stringify([...doc.bonds]);
    arrangeHydrate(doc,ids,['OPENDRAW_SOLVATE','water '+(n+1)]);
    assert.deepEqual(coords(ids),initial);
    arrangeHydrate(doc,ids,['OPENDRAW_SOLVATE','water '+n]);
    assert.deepEqual(coords(fixed),before);
    assert.equal(JSON.stringify([...doc.bonds]),bonds);
    const ink=boxes();
    assert.equal(ink.length,n+3);
    const h=ink.slice(1,4), w=[ink[0],...ink.slice(4)];
    assert(Math.min(...w.map(b=>b.x1))>Math.max(...h.map(b=>b.x2)));
    for(const [i,b] of ink.entries())for(const other of ink.slice(0,i))
      assert(b.x2<other.x1||b.x1>other.x2||b.y2<other.y1||b.y1>other.y2);
    if(n===10){
      const y=w.map(b=>Math.round(b.y1*1e6));
      assert.deepEqual([...new Set(y)].map(h=>y.filter(k=>k===h).length),[3,4,3]);
    }
  }
  // Oxidation on N must not absorb a pair of hydrogen locants.
  for(const [s,positions] of [
    ['C[N+]1([O-])CC=CC=C1','1,2'],['C[N+]1([O-])C=CCC=C1','1,4'],
    ['C[N+]1([O-])C=CCCC1','1,2,3,4'],['C[N+]1([O-])CC=CCC1','1,2,3,6']
  ]){
    const reduced=positions.length===3;
    for(const lang of ['zh','en']){
      const expected=lang==='zh'?'1-甲基-'+positions+'-'+(reduced?'二':'四')+'氢吡啶 1-氧化物':
        '1-methyl-'+positions+'-'+(reduced?'di':'tetra')+'hydropyridine 1-oxide';
      assert.equal(rt.name(s,lang).name,expected);
      assert.equal(rt.nameStructure(permuteInput(rt.input(s).input,381),lang).name,expected);
      assert.equal(rt.canonical((await parse(expected)).smiles),rt.canonical(s),expected);
    }
  }
  // Compare only labels still bound to the exact source. A manual
  // caption and an edited automatic caption must remain intact.
  for(const [sm,lang,old] of [
    ['O=COC([SiH3])([SiH3])[SiH3]','zh','甲酸(三甲硅基甲基)酯'],
    ['OC([SiH3])([SiH3])[SiH3]','zh','三甲硅基甲醇'],
    ['C[N+](C)(C)C([SiH3])([SiH3])[SiH3].[Cl-]','zh','氯化三甲基(三甲硅基甲基)铵'],
    ['OC(=O)c1ccc(C(=S)OC)cc1','zh','4-(甲氧羰基)苯甲酸'],
    ['OC(=O)c1ccc(C(=S)OC)cc1','en','4-(methoxycarbonyl)benzoic acid'],
    ['SC(=O)CCCCC(=O)S','zh','己二硫代-S-酸'],
    ['SC(=O)CCCCC(=O)S','en','hexanedithioic S-acid'],
    ['C[N+]1([O-])CC=CC=C1','zh','1-甲基吡啶 1-氧化物'],
    ['C[N+]1([O-])C=CCC=C1','en','1-methylpyridine 1-oxide'],
    ['C[N+]1([O-])C=CCCC1','zh','1-甲基-3,4-二氢吡啶 1-氧化物'],
    ['C[N+]1([O-])CC=CCC1','en','1-methyl-3,6-dihydropyridine 1-oxide']
  ]){
    const d=new Doc();addMolToDoc(d,smilesToMol(sm),{});
    const atoms=[...d.atoms.keys()],gen={lang,atoms,src:nameSrc(d,atoms),ver:22,eng:'OpenDraw 1.0.44'};
    assert.equal(nameStale(d,{id:1,text:old,gen}),'rules',old);
    assert.equal(nameStale(d,{id:2,text:rt.name(sm,lang).name,gen}),null,old);
    assert.equal(nameStale(d,{id:3,text:old+' *',gen}),null,old);
    assert.equal(nameStale(d,{id:4,text:old}),null,old);
  }
  console.log('Branch sites, group counts and isotope positions:',branches.length,'bilingual drawings');
  console.log('Hydrides, radicals, labelled samples and ion stoichiometry:',examples.length,'bilingual drawings');
}
// Only the exact old caption of the affected compound is marked stale.
for(const [anion,en,zh,legacyEn,legacyZh]of [
  ['CB[O-]','bis(methylborinate)','二(甲基次硼酸)','dimethylborinate','二甲基次硼酸'],
  ['CP(=O)[O-]','bis(methylphosphinate)','二(甲基次膦酸)','dimethylphosphinate','二甲基次膦酸'],
  ['C[AsH](=O)[O-]','bis(methylarsinate)','二(甲基次胂酸)','dimethylarsinate','二甲基次胂酸'],
  ['[O-]Cc1ccccc1','bis(phenylmethanolate)','二(苯基甲醇)','diphenylmethanolate','二苯基甲醇'],
  ['[O-]C(=O)Cc1ccccc1','bis(phenylacetate)','二(苯基乙酸)','diphenylacetate','二苯基乙酸'],
  ['[O-]C(=O)CCl','bis(chloroacetate)','二(氯乙酸)','dichloroacetate','二氯乙酸']
]){
  const target=anion+'.'+anion+'.[Ca+2]',d=new Doc();
  addMolToDoc(d,smilesToMol(target),{});
  const atoms=[...d.atoms.keys()],src=nameSrc(d,atoms);
  for(const [lang,label,old]of [['zh',zh+'钙',legacyZh+'钙'],['en','calcium '+en,'calcium '+legacyEn]]){
    assert.equal(rt.name(target,lang).name,label);
    assert.equal(rt.canonical((await parse(label)).smiles),rt.canonical(target));
    assert.notEqual(rt.canonical((await parse(old)).smiles),rt.canonical(target));
    const gen={lang,atoms,src,ver:22,eng:'OpenDraw 1.0.44'};
    assert.equal(nameStale(d,{id:1,text:old,gen}),'rules',old);
    assert.equal(nameStale(d,{id:2,text:label,gen}),null);
    assert.equal(nameStale(d,{id:3,text:old+' *',gen}),null);
    assert.equal(nameStale(d,{id:4,text:old}),null);
  }
}
// Parent-site capacity, not a blanket ban on repeated numbers.
const overfilled=[
  'N-ethyl-2,2-dibromocarbazole','N-methyl-2,2-difluoroindole',
  '2,2-dibromo-N-ethylcarbazole','2,2-dibromo-N-methylindole',
  '2,2-dibromo-9,9-dihexadecylfluorene','2,2-difluoro-9-methylidene-9H-fluorene',
  '2,2-dibromo-9-oxo-9H-fluorene','2,2-dibromo-9-ethylidene-9H-fluorene',
  '2,2-二溴-9-氧代芴','2-溴芴-2-甲酸','2-溴芴-2-醇','2-溴芴-2-甲腈',
  '2-溴吲哚-2-甲酸','2-溴吡啶-2-甲酸','2-溴-9H-芴-2-甲酸','2-溴-9,9-二辛基芴-2-甲酸',
  '2-ethyl-2-phenylindene','2,2-diacetoxyindene','3,3-dimethylindene',
  '4a-bromonaphthalene','4a,8a-dibromonaphthalene','9a-bromofluorene',
  '2,2-dibromodibenzofuran','2,2-dibromo-9H-xanthene',
  '9,9-bis(2,2-dibromofluoren-9-yl)fluorene',
  '2,2-difluoro-1-tosyl-1H-indole','1,1-dibromo-2-ethynylfluorene',
  '1-(2,2-dibromofluoren-9-yl)ethanol','2,2-diethynylfluorene',
  '2,2-difluoro-1-phenylsulfonylindole',
  "2,2-二氟吲哚",
  "2,2-二溴-9,9-二辛基芴",
  "2-溴-2-甲基芴",
  "2,2-二溴-9,9-双(4-甲氧基苯基)芴",
  "2,2-二氯芴",
  "2,2-二溴-9,9-二辛基-9H-芴",
  "2,2-dibromofluorene",
  "2,2-dichloroindole",
  "2,2-dibromo-1H-indole",
  "2,2-difluorocarbazole",
  "3,3-dimethyl-1H-indene",
  "7,7-dimethyl-5H-dibenzo[a,d]cycloheptene",
  "2,2-difluoro-9,10-dihydroanthracene",
  "dimethyl 2,2-dibromofluorene-9,9-dicarboxylate",
  "2,2-dibromo-1-benzofuran",
  "2,2-difluoropyrene",
  "2,2-dibromoquinoxaline",
  "2,2-dibromothiazole",
  "2,2-dibromopyridine-4-carboxylic acid",
  "2,2-di-tert-butylfluorene",
  "2-tert-butyl-2-ethylfluorene",
  "2,2-difluoro-9,9-di-n-octylfluorene"
];
const legitimate=[
  ['2,7-二溴-9-氧代芴','O=C1c2cc(Br)ccc2-c2ccc(Br)cc21'],
  ['N-ethyl-2,7-dibromocarbazole','CCn1c2cc(Br)ccc2c2ccc(Br)cc21'],
  ['3-溴吡啶-2-甲酸','n1c(C(=O)O)c(Br)ccc1'],
  ['9-溴芴-9-甲酸','O=C(O)C1(Br)c2ccccc2-c2ccccc21'],
  ['1-溴环己烷-1-甲酸','O=C(O)C1(Br)CCCCC1'],['2-氟-2-甲基丙酸','CC(C)(F)C(=O)O'],
  ['2,2-dimethyl-2H-indene','CC1(C)C=c2ccccc2=C1'],
  ['4a,8a-dibromo-4a,8a-dihydronaphthalene','BrC12C=CC=CC1(Br)C=CC=C2'],
  ['2,2-dimethylpropyl 9,9-dimethylfluorene-2-carboxylate','CC(C)(C)COC(=O)c1ccc2c(c1)C(C)(C)c1ccccc1-2'],
  ['9,9-bis[4-(2,2-dimethylpropyl)phenyl]fluorene','C1(c2ccc(CC(C)(C)C)cc2)(c2ccc(CC(C)(C)C)cc2)c2ccccc2-c2ccccc21'],
  ['1,1,1-trimethyl-N-phenylsilanamine','C[Si](C)(C)Nc1ccccc1'],
  ['1,1-二丁基-5-环己基双胍','CCCCN(CCCC)C(=N)NC(=N)NC1CCCCC1'],
  ["2,2-二氟-2,3-二氢-1H-吲哚","FC1(F)Cc2ccccc2N1"],
  ["3,3-二甲基-3H-吲哚","CC1(C)C=Nc2ccccc21"],
  ["9,9-二溴芴","BrC1(Br)c2ccccc2-c2ccccc21"],
  ["4-(2,2-二甲基丙基)苯酚","CC(C)(C)Cc1ccc(O)cc1"],
  ["9,9-双(4-甲氧基苯基)芴","COc1ccc(C2(c3ccc(OC)cc3)c3ccccc3-c3ccccc32)cc1"],
  ["1,1-二甲基茚","CC1(C)C=Cc2ccccc21"],
  ["2,2′-二溴-1,1′-联苯","Brc1ccccc1-c1ccccc1Br"],
  ["2,7-二溴-9,9-二辛基芴","CCCCCCCCC1(CCCCCCCC)c2cc(Br)ccc2-c2ccc(Br)cc21"],
  ["2,2-dimethyl-1,3-benzodioxole","CC1(C)Oc2ccccc2O1"],
  ["5,5-dimethyl-5H-dibenzo[a,d]cycloheptene","CC1(C)c2ccccc2C=Cc2ccccc21"],
  ["9,9-difluoro-9,10-dihydroanthracene","FC1(F)c2ccccc2Cc2ccccc21"],
  ["9-methyl-9-ethylfluorene","CCC1(C)c2ccccc2-c2ccccc21"],
  ["2,2-difluoro-2H-indole","FC1(F)C=c2ccccc2=N1"]
];
// Regioisomer pairs must keep the parent's degree of unsaturation.
// Use independent structure templates so accepting both names fails.
const terminalGroups=[
  ['carboxylic acid','C(=O)O'],['carbonitrile','C#N'],['ol','O'],['amine','N'],['carbaldehyde','C=O']
];
const aromaticParents=[
  ['fluorene','c1c(X)c(Br)cc2c3ccccc3Cc12'],
  ['-9H-fluorene','c1c(X)c(Br)cc2c3ccccc3Cc12'],
  ['-9,9-dioctylfluorene','c1c(X)c(Br)cc2c3ccccc3C(CCCCCCCC)(CCCCCCCC)c12'],
  ['-1H-indole','[nH]1c(X)c(Br)c2ccccc12'],
  ['carbazole','c1c(X)c(Br)cc2c3ccccc3[nH]c12'],
  ['-9H-carbazole','c1c(X)c(Br)cc2c3ccccc3[nH]c12'],
  ['dibenzofuran','c1c(X)c(Br)cc2oc3ccccc3c12'],
  ['benzothiophene','s1c(X)c(Br)c2ccccc12'],
  ['pyrene','c1c(X)c(Br)c2ccc3cccc4ccc1c2c34'],
  ['naphthalene','c1c(X)c(Br)cc2ccccc12'],
  ['benzene','c1c(X)c(Br)ccc1'],['pyridine','n1c(X)c(Br)ccc1']
];
for(const [parent,template] of aromaticParents)for(const [group,branch] of terminalGroups){
  const rest='-bromo'+parent+'-2-'+group;
  overfilled.push('2'+rest);
  legitimate.push(['3'+rest,template.replace('X',branch)]);
}
for(const [term,link] of [
  ['acetoxy','OC(=O)C'],['methoxycarbonyl','C(=O)OC'],['ethoxycarbonyl','C(=O)OCC'],
  ['methanesulfonyl','S(C)(=O)=O'],['trimethylsilyl','[Si](C)(C)C'],['methylthio','SC'],
  ['aminomethyl','CN'],['methylamino','NC'],['morpholino','N1CCOCC1']
]){
  overfilled.push('2,2-di'+term+'fluorene');
  legitimate.push(['2,7-di'+term+'fluorene',`C5c2cc(${link})ccc2-c2ccc(${link})cc25`]);
}
// Both ends of a double bond can be overfilled at once. A single
// substituted-site probe misses the implicit hydrogenation in that case.
// Check the *graph* of each explicit reduction independently of the reader.
for(const [root,hetero] of [
  ['indole','N'],['-1H-indole','N'],['benzofuran','O'],['benzothiophene','S']
])for(const [groups,first,second] of [
  ['2,2-dibromo-3,3-dimethyl','Br','C'],['2,2-difluoro-3,3-dichloro','F','Cl'],
  ['2,2-dibromo-3,3-dichloro','Br','Cl'],['2,2-dichloro-3,3-dibromo','Cl','Br'],
  ['2,2,3,3-tetrafluoro','F','F'],['2,2,3,3-tetramethyl','C','C'],
  ['2,2-dimethyl-3,3-diethyl','C','CC']
]){
  overfilled.push(groups+root);
  legitimate.push([groups+'-2,3-dihydro'+root,
    hetero+'1C('+first+')('+first+')C('+second+')('+second+')c2ccccc21']);
}
for(const [root,hetero] of [['吲哚','N'],['苯并呋喃','O'],['苯并噻吩','S']])
for(const [groups,first,second] of [
  ['2,2-二氯-3,3-二溴','Cl','Br'],['2,2-二溴-3,3-二甲基','Br','C'],
  ['2,2-二甲基-3,3-二乙基','C','CC'],['2,2,3,3-四氟','F','F']
]){
  overfilled.push(groups+root);
  legitimate.push([groups+'-2,3-二氢'+root,
    hetero+'1C('+first+')('+first+')C('+second+')('+second+')c2ccccc21']);
}
overfilled.push('2,2-二溴-3,3-二甲基-1H-吲哚','2,2-二氯-3,3-二溴芘',
  '2,2-dibromo-3,3-dimethylpyrene','2,2-dibromo-3,3-dimethyl-9H-carbazole',
  '2,2,3,3,6,6,7,7-octafluoro-1H-indole','2,3-dibromo-2,3-dichlorobenzofuran',
  '2-bromo-2-ethyl-3-chloro-3-methyl-1H-indole','2,3-dibromobenzofuran-2,3-dicarboxylic acid',
  '2,2-diphenyl-3,3-diphenyl-1H-indole','2,3-diphenyl-2,3-diethyl-1H-indole');
legitimate.push(['2,2-二溴-3,3-二甲基-2,3-二氢-1H-吲哚','CC1(C)c2ccccc2NC1(Br)Br'],
  ['2,2-二溴-3,3-二甲基-2,3-二氢-1-苯并呋喃','CC1(C)c2ccccc2OC1(Br)Br'],
  ['2,2-二溴-3,3-二甲基-2,3-二氢-1-苯并噻吩','CC1(C)c2ccccc2SC1(Br)Br'],
  ['1,2-二氯-3,4-二溴芘','Clc1c(Cl)c2ccc3cccc4cc(Br)c(c1Br)c2c34'],
  ['2,2,4,4-四甲基环丁烷-1,3-二醇','CC1(C)C(O)C(C)(C)C1O'],
  ['2,2,6,6-四甲基哌啶-1-氧自由基','CC1(C)CCCC(C)(C)N1[O]'],
  ['2,2,5,5-四甲基吡咯烷-1-氧自由基','CC1(C)CCC(C)(C)N1[O]'],
  ['2,2,3,3-tetramethylbutanoic acid','CC(C)(C)C(C)(C)C(=O)O'],
  ['9,9-dibromo-10,10-dimethyl-9,10-dihydroanthracene','CC1(C)c2ccccc2C(Br)(Br)c2ccccc21'],
  ['1,1,2,2,3,3,4,4-octafluorocyclobutane','FC1(F)C(F)(F)C(F)(F)C1(F)F'],
  ['1,1-dibromo-2,2-dichloro-3,3-difluorocyclohexane','BrC1(Br)C(Cl)(Cl)C(F)(F)CCC1'],
  ['9,9-双(2,2-二氟乙基)芴','FC(F)CC1(CC(F)F)c2ccccc2-c2ccccc21']);
for(const name of overfilled){
  const result=await parse(name);
  assert.equal(result.smiles,'',name);
  assert.equal(result.code,'locants',name);
}
for(const [name,sm] of legitimate){
  const result=await parse(name);
  assert.ok(result.smiles&&!result.ambiguous,name);
  assert.equal(rt.canonical(result.smiles),rt.canonical(sm),name);
}
console.log('Ring locants:',overfilled.length,'overfilled sites rejected and',legitimate.length,'structures verified');
const examples=[
 ['乙酸钙','[Ca+2].CC(=O)[O-].CC(=O)[O-]'],
 ['乙二酸氢钠','OC(=O)C(=O)[O-].[Na+]'], ['乙二酸二钠','[O-]C(=O)C(=O)[O-].[Na+].[Na+]'],
 ['二苯基碘鎓','c1ccccc1[I+]c1ccccc1'], ['二苯基碘正离子','c1ccccc1[I+]c1ccccc1'],
 ['氯化1-甲基-1-氮正离子杂双环[2.2.1]庚烷','[Cl-].C[N+]12CCC(CC1)C2'],
 ['苯-1,2-二酚','Oc1ccccc1O'], ['2-羟基苯酚根离子','Oc1ccccc1[O-]'],
 ['苯-1,2-双酚根离子','[O-]c1ccccc1[O-]'],
 ['苯-1,2-双酚二钠','[O-]c1ccccc1[O-].[Na+].[Na+]'],
 ['苯-1,2,3-叁酚根离子','[O-]c1cccc([O-])c1[O-]'],
 ['甲氧负离子','C[O-]'], ['二氯化肼双正离子','[Cl-].[Cl-].[NH3+][NH3+]'],
 ['2-（乙酰氧基）苯甲酸','O=C(O)c1ccccc1OC(C)=O'],
 ['阿司匹林','CC(=O)Oc1ccccc1C(O)=O'],
 ['甘氨酸钠','[Na+].O=C([O-])CN'],['甘氨酸盐酸盐','[Cl-].[NH3+]CC(O)=O'],
 ['N²-乙酰-N⁶-甲基-L-赖氨酸','CC(=O)N[C@@H](CCCCNC)C(=O)O'],
 ['3-硒酸基丙酸','OC(=O)CC[Se](=O)(=O)O'], ['环戊烷硒酸','O[Se](=O)(=O)C1CCCC1'],
 ['3-碲酸基丙酸','OC(=O)CC[Te](=O)(=O)O'],['丙-2-硒酸','CC(C)[Se](=O)(=O)O'],
 ['甘氨酰-D-丙氨酸','NCC(=O)N[C@H](C)C(=O)O'],
 ['α-D-吡喃葡萄糖','OC[C@H]1O[C@H](O)[C@H](O)[C@@H](O)[C@@H]1O'],
 ['2,2′-联吡啶','n1ccccc1-c1ccccn1'],
 ['４，４′－二氨基二苯醚','Nc1ccc(Oc2ccc(N)cc2)cc1'],
 ['2,7-二溴-9,9-二辛基芴','CCCCCCCCC1(C2=C(C=CC(=C2)Br)C3=C1C=C(C=C3)Br)CCCCCCCC'], // PubChem CID 5215321
 ['N,N-二甲基甲酰胺','CN(C)C=O'], ['苯甲酸乙酯','CCOC(=O)c1ccccc1'],
 ['(S)-2-羟基丙酸','C[C@H](O)C(=O)O'], ['(R)-2-羟基丙酸','C[C@@H](O)C(=O)O'],
 ['(E)-丁-2-烯','C/C=C/C'], ['(Z)-丁-2-烯','C/C=C\\C'],
 ['(2-¹³C)乙酸','[13CH3]C(=O)O'], ['苯甲酸钠','[Na+].[O-]C(=O)c1ccccc1'],
 ['三氰基甲基铵盐','[NH4+].[C-](C#N)(C#N)C#N'], ['三氰基甲基负离子','[C-](C#N)(C#N)C#N'],
 ['五水合硫酸铜','O.O.O.O.O.[Cu+2].[O-]S([O-])(=O)=O'],
 ['硫酸钠·10H₂O','[Na+].[Na+].[O-]S(=O)(=O)[O-]'+'.O'.repeat(10)],
 ['氯化亚铁','[Cl-].[Cl-].[Fe+2]'], ['氢氧化钙','[Ca+2].[OH-].[OH-]'],
 ['磷酸二氢钾','[K+].[O-]P(O)(O)=O'], ['磷酸氢二钠','[Na+].[Na+].[O-]P(O)([O-])=O'],
 ['硫酸铝','[Al+3].[Al+3]'+'.O=S(=O)([O-])[O-]'.repeat(3)],
 ['二磷酸二氢-O³-甲-O¹-乙酯','CCOP(O)(=O)OP(=O)(OC)O'],
 ['三磷酸四氢-O³-甲酯','OP(O)(=O)OP(=O)(OC)OP(=O)(O)O'],
 ['二磷酸二氢-O³,O³-二甲酯','OP(O)(=O)OP(=O)(OC)OC'],
 ['三环[3.3.1.1³,⁷]癸烷','C1C2CC3CC1CC(C2)C3'],
 ['磷酸二氢[2-羟基-3-(膦酸基氧基)丙基]酯','O=P(O)(O)OCC(O)COP(=O)(O)O'],
 ['硫酸[2-(磺酸根离子基氧基)乙基]酯根离子','O=S(=O)([O-])OCCOS(=O)(=O)[O-]'],
 ['N¹,N′¹-二硝基甲二胺','O=[N+]([O-])NCN[N+](=O)[O-]'],
 ['(S)-2-氨基-5-[(N-硝基甲脒基)氨基]戊酸','N=C(NCCC[C@H](N)C(=O)O)N[N+](=O)[O-]'],
 // CCS 2017 §§5.3.3, 6.7.2 and P-16.3.6. Each ion site and
 // sulfur connection is part of the expected molecular graph.
 ['1-甲基吡啶-1-正离子-3-甲酸根离子','C[n+]1cccc(C(=O)[O-])c1'],
 ['1-甲基-4-苯基吡啶-1-正离子','C[n+]1ccc(-c2ccccc2)cc1'],
 ['(S)-2-铵基丙酸根离子','C[C@H]([NH3+])C(=O)[O-]'],
 ['(S)-2,6-二铵基己酸根离子','[NH3+][C@@H](CCCC[NH3+])C([O-])=O'],
 ['丁-1,4-二铵','[NH3+]CCCC[NH3+]'],
 ['2,3-二巯基丙酸','OC(=O)C(S)CS'],
 ['二硫烷基乙酸','OC(=O)CSS'],
 ['2,3-二氢硒基丙酸','OC(=O)C([SeH])C[SeH]'],
 ['磷酸[(2R)-2,3-二羟基丙基][2-(三甲基铵基)乙基]酯根离子','OC[C@@H](O)COP(=O)([O-])OCC[N+](C)(C)C'],
 ['1,4-二(氧杂环丙-2-基)丁烷','C(CCC1CO1)CC1CO1'],
 ['4-氯-N-(N-丙基氨基羰基)苯-1-磺酰胺','CCCNC(=O)NS(=O)(=O)c1ccc(Cl)cc1'],
 ['2-[4-(噻吩-2-甲酰基)苯基]丙酸','CC(C(=O)O)c1ccc(C(=O)c2cccs2)cc1'],
 ['戊-1,2,3,4,5-五醇','OCC(O)C(O)C(O)CO'],
 ['己-1,2,3,4,5,6-六醇','OCC(O)C(O)C(O)C(O)CO'],
 ['(2E,4Z)-3-氯己-2,4-二烯二酸','O=C(O)/C=C(/Cl)\\C=C/C(=O)O'],
 ['乙硫代酸-S-甲酯','CC(=O)SC'],
 ['乙硫代酸-O-甲酯','CC(=S)OC'],
 ['丙二硫代酸甲酯','CCC(=S)SC'],
 ['苯硫代甲酸-O-乙酯','CCOC(=S)c1ccccc1'],
 ['氧杂环己烷-4-硫代甲酸-O-甲酯','COC(=S)C1CCOCC1'],
 ['N,N-二甲基氨基替磷酸','CN(C)P(=O)(O)O'],
 ['二硫代磷酸-O-乙-S,S-二丙酯','CCOP(=O)(SCCC)SCCC'],
 ['硫代磷酸-O,O,O-三甲酯','COP(=S)(OC)OC'],
 ['硫代磷酸-O,O,S-三甲酯','COP(=O)(OC)SC'],
 // The 2017 book, printed pp.232–234. Alcohol and carbonyl
 // positions are distinct. The lactim retains C=N rather than C=O.
 ['丁-4-内酯','O=C1CCCO1'], ['γ-丁内酯','O=C1CCCO1'],
 ['3-羟基己-1,5-内酯','O=C1CC(O)CC(C)O1'],
 ['丁-4-内酰胺','O=C1CCCN1'],['丁-4-内亚氨酸','OC1=NCCC1'],
 ['丁-1,4-磺内酰胺','O=S1(=O)NCCCC1'],['戊烷-2,5-磺内酯','O=S1(=O)OCCCC1C'],
 ['萘-1,8-磺内酯','O1S(=O)(=O)c2cccc3cccc1c23'],
 ['萘-1,8-亚磺内酯','O1S(=O)c2cccc3cccc1c23'],
 ['萘-1,8-磺内酰胺','N1S(=O)(=O)c2cccc3cccc1c23'],
 ['2H-萘并[1,8-cd]异噻唑-1,1-二氧化物','N1S(=O)(=O)c2cccc3cccc1c23'],
 ['1,4-二硫杂环己烷 1,1,4,4-四氧化物','O=S1(=O)CCS(=O)(=O)CC1'],
 ['6-氯-3,4-二氢-2H-1,2,4-苯并硫二氮杂环己熳-7-磺酰胺 1,1-二氧化物','NS(=O)(=O)c1cc2c(cc1Cl)NCNS2(=O)=O'],
 ['N-(羧基甲基)胍正离子','NC(=[NH2+])NCC(=O)O'],
 ['N,N-二乙基乙脒正离子','CC(=[NH2+])N(CC)CC'],
 ['吡啶-3-甲脒正离子','NC(=[NH2+])c1cccnc1'],
 ['{[氨基(铵亚基)甲基]氨基}乙酸根离子','NC(=[NH2+])NCC(=O)[O-]'],
 ['(S)-5-{[氨基(铵亚基)甲基]氨基}-2-铵基戊酸根离子','NC(=[NH2+])NCCC[C@H]([NH3+])C(=O)[O-]'],
 ['(1-氧亚基-3,4-二氢-2H-1λ⁴-1,2,4-苯并硫二氮杂环己熳-7-基)甲醇','OCc1ccc2c(c1)S(=O)NCN2'],
 // Explicit charge, oxygen position and proton counts. Includes
 // cyanidin cation (ChEBI 27843), monoanion (71682) and dye salts.
 ['2-(3,4-二羟基苯基)-3,5,7-三羟基-1λ⁴-苯并吡喃-1-基正离子','Oc1cc(O)c2cc(O)c(-c3ccc(O)c(O)c3)[o+]c2c1'],
 ['2-(3,4-二羟基苯基)-3,7-二羟基-1λ4-苯并吡喃-1-基正离子-5-酚根离子','[O-]c1cc(O)cc2[o+]c(-c3ccc(O)c(O)c3)c(O)cc12'],
 ['2-(3,4-二羟基苯基)-7-羟基-1λ⁴-苯并吡喃-1-基正离子-3,5-双醇根离子','[O-]c1cc(O)cc2[o+]c(-c3ccc(O)c(O)c3)c([O-])cc12'],
 ['2-(3,4-二羟基苯基)-7-羟基-1λ⁴-苯并吡喃-1-基正离子-3,5-双醇钠','[O-]c1cc(O)cc2[o+]c(-c3ccc(O)c(O)c3)c([O-])cc12.[Na+]'],
 ['氯化-9-(2-羧基苯基)-3,6-二(二乙基氨基)-10λ⁴-呫吨-10-基正离子','CCN(CC)c1ccc2c(-c3ccccc3C(=O)O)c3ccc(N(CC)CC)cc3[o+]c2c1.[Cl-]'],
 ['2-[3,6-二(二乙基氨基)-10λ⁴-呫吨-10-基正离子-9-基]苯甲酸根离子','CCN(CC)c1ccc2c(-c3ccccc3C(=O)[O-])c3ccc(N(CC)CC)cc3[o+]c2c1'],
 ['2λ⁴-苯并吡喃-2-基正离子','C1=[O+]C=CC2=C1C=CC=C2'],
 ['1λ⁴-硫代吡喃-1-基正离子','[S+]1=CC=CC=C1'],
 ['三十一烷','C'.repeat(31)],
 ['九十九烷','C'.repeat(99)],
];
const refusals=[
 '1λ⁴-苯并吡喃-2-基正离子','2λ⁴-苯并吡喃-1-基正离子','10λ⁴-呫吨-10-基正离子-10-醇根离子',
 '1λ⁴-苯并吡喃-1-基正离子-3-酚根离子','1λ⁴-苯并吡喃-1-基正离子-5-醇根离子',
 '1λ⁴-苯并吡喃-1-基正离子-3,5-双醇二钠','1λ⁴-苯并吡喃-1-基正离子-3,5-二醇根离子',
 '1λ⁴-苯并吡喃-1-基正离子-5,5-双酚根离子','氯化-1λ⁴-苯并吡喃-1-基正离子-3-醇根离子',
 '2-(10λ⁴-呫吨-10-基正离子-10-基)苯甲酸根离子',
 '(1-氧亚基-3,4-二氢-2H-1λ⁶-1,2,4-苯并硫二氮杂环己熳-7-基)甲醇','萘-1,1-磺内酯','戊烷-3-磺内酯','丁-5-内酯','丁-1,1-内酰胺','庚-0-内酯',
 '噻吩 1-二氧化物','噻吩 1,1-氧化物','丙硫代酸-Se-甲酯','己硒代酸-S-乙酯','苯硫代甲酸乙酯','己二硫代酸-O-甲酯',
 '二硫代磷酸-O,O,O-三甲酯','硫代磷酸-S,S,S-三甲酯','硫代磷酸-O,O-二甲酯','硫代磷酸-O,S-三甲酯',
 '三硫代磷酸-O-甲-S,S,S-三乙酯','吡啶-2-正离子','吡啶-1,1-双正离子','1,1-甲桥萘','磷酸二氢[甲基][乙基]酯',
 '2-氧亚基-1-甲基环己烷-1-正离子','1,2-三巯基丙酸','庚-1,2,3,4-五醇','腺苷-5′-三磷酸根(2−)','腺苷-2′,5′-环磷酸','腺苷-5′-单磷酸三钠','腺苷-5′-三磷酸钙',
 '2,3-三-O-甲基-α-D-吡喃葡萄糖','2,2-二-O-乙酰基-β-D-吡喃葡萄糖','5-O-乙酰基-α-D-吡喃葡萄糖',
 'D-甘油-D-葡萄-辛糖（开链醛式）','D-核-D-葡萄-壬-2-酮糖（开链醛式）',
 'α-D-吡喃葡萄糖基-(2→4)-β-D-吡喃葡萄糖','α-D-吡喃葡萄糖基-(1→5)-β-D-吡喃葡萄糖',
 'α-D-吡喃葡萄糖基-(1→4)-[α-D-吡喃葡萄糖基-(1→4)]-β-D-吡喃葡萄糖',
 '甘氨酰丙氨酸（1–2位二硫键）','半胱氨酰半胱氨酸（1–1位二硫键）','环-(甘氨酰-)','N⁶-乙酰-L-丙氨酸',
 '二环[2.2.1]辛烷','螺[4.5]壬烷','三环[3.3.1.1³,⁷]壬烷',
 '二磷酸二氢二甲酯','三磷酸四氢-O⁷-甲酯','二磷酸二氢-O¹,O³-甲酯',
 '三磷酸三氢-O³,O³-二乙酯','二磷酸二氢-O¹-甲酯','硫酸氢二乙酯',
 '乙酸二钠','乙酸氢钠','乙酸氢根离子','苯-1,2-二酚根离子','苯-1,2-双酚钠','苯-1-双酚根离子','1-氮正离子杂双环[2.2.2]庚烷','二氯苯','二苯甲基','三氰基甲基铵','9-氯苯','乙酸钠(有关)','硫酸钠·99H₂O','苯<svg>','2,,6-二甲基苯','2-溴-','乙酰氧基)苯甲酸','甲'.repeat(513),'('.repeat(13)+'苯'+')'.repeat(13)];
for(const [name,sm] of examples) {
  const result=await parse(name);
  assert.ok(result.chinese&&result.smiles&&!result.ambiguous,name+': '+JSON.stringify(result));
  assert.equal(rt.canonical(result.smiles),rt.canonical(sm),name);
}
for(const name of refusals)assert.equal((await parse(name)).smiles,'',name);
console.log('Offline Chinese reader:',examples.length,'independent structures and',refusals.length,'rejections');

// CCS 2017 §2.3 and IUPAC FR-4.6.1/2. These structural checks are
// separate from substitution capacity and use explicit reference graphs.
const abbreviated=[
  ['环戊熳并[4,5]吡咯并[2,3-c]吡啶','cyclopenta[4,5]pyrrolo[2,3-c]pyridine','C1=CC2=c3ccncc3=NC2=C1'],
  ['1H-萘并[2,3][1,2,3]三唑','1H-naphtho[2,3][1,2,3]triazole','c1ccc2cc3[nH]nnc3cc2c1'],
  ['苯并[4,5]咪唑并[1,2-a]吡啶','benzo[4,5]imidazo[1,2-a]pyridine','c1ccc2c(c1)nc1ccccn12'],
  ['苯并[4,5]咪唑并[2,1-a]异喹啉','benzo[4,5]imidazo[2,1-a]isoquinoline','c1ccc2c(c1)ccn1c3ccccc3nc21']
];
const hydrides=[
  ['1H-吡咯','1H-pyrrole','c1cc[nH]c1'],
  ['2H-吡咯','2H-pyrrole','C1=CCN=C1'],
  ['3H-吡咯','3H-pyrrole','C1=CN=CC1'],
  ['1H-吲哚','1H-indole','c1ccc2[nH]ccc2c1'],
  ['2H-吲哚','2H-indole','C1=c2ccccc2=NC1'],
  ['3H-吲哚','3H-indole','C1=Nc2ccccc2C1'],
  ['9H-芴','9H-fluorene','c1ccc2c(c1)Cc1ccccc1-2'],
  ['1H-茚','1H-indene','C1=Cc2ccccc2C1'],
  ['2H-茚','2H-indene','C1=c2ccccc2=CC1'],
  ['9H-氧杂蒽','9H-xanthene','c1ccc2c(c1)Cc1ccccc1O2'],
  ['10H-吩噻嗪','10H-phenothiazine','c1ccc2c(c1)Nc1ccccc1S2'],
  ['9H-芴-9-酮','9H-fluoren-9-one','O=C1c2ccccc2-c2ccccc21'],
  ['1H-苯并咪唑-2(3H)-酮','1H-benzimidazol-2(3H)-one','O=c1[nH]c2ccccc2[nH]1'],
  ['9,10-二氢蒽','9,10-dihydroanthracene','c1ccc2c(c1)Cc1ccccc1C2'],
  ['2H-二苯并[f,i]噌啉','2H-dibenzo[f,i]cinnoline','C1=CC2=Cc3ccccc3C3=CCN=NC23C=C1'],
  ['4H-二苯并[f,i]噌啉','4H-dibenzo[f,i]cinnoline','C1=CC2=Cc3ccccc3C3=CC=NNC23C=C1'],
  ['5H-二苯并[f,i]噌啉','5H-dibenzo[f,i]cinnoline','C1=CCC23N=NC=CC2=c2ccccc2=CC3=C1'],
  ['3,4-二氢-2H-二苯并[f,i]噌啉','3,4-dihydro-2H-dibenzo[f,i]cinnoline','C1=CC2=Cc3ccccc3C3=CCNNC23C=C1'],
  ['5,6-二氢-4H-二苯并[f,i]噌啉','5,6-dihydro-4H-dibenzo[f,i]cinnoline','C1=CC2=Cc3ccccc3C3=CC=NNC23CC1'],
  ['4H-二苯并[f,i]喹唑啉','4H-dibenzo[f,i]quinazoline','C1=CC2=Cc3ccccc3C3=CN=CNC23C=C1'],
  ['3,4-二氢-2H-二苯并[f,i]喹唑啉','3,4-dihydro-2H-dibenzo[f,i]quinazoline','C1=CC2=Cc3ccccc3C3=CNCNC23C=C1'],
  ['5,6-二氢-4H-二苯并[f,i]喹唑啉','5,6-dihydro-4H-dibenzo[f,i]quinazoline','C1=CC2=Cc3ccccc3C3=CN=CNC23CC1']
];
// In a spiro union, the molecular name in brackets starts with
// heteroatom locants. Those locants do not describe a fusion path.
const unions=[
    ['2,2′-spirobi[1,3-benzodioxole]','c1ccc2c(c1)OC1(O2)Oc2ccccc2O1'],
    ['2,2′-spirobi[1,3-benzodithiole]','c1ccc2c(c1)SC1(S2)Sc2ccccc2S1'],
    ['2,2′-spirobi[1,3-benzoxathiole]','c1ccc2c(c1)OC1(S2)Oc2ccccc2S1'],
    ['2,2′-spirobi[1,3-benzodioxane]','O1C2(OCC3=C1C=CC=C3)OCC3=C(O2)C=CC=C3'],
    ['2,2′-spirobi[1,3-dioxolane]','O1C2(OCC1)OCCO2'],
    ['2,2′-spirobi[1,3-dithiolane]','S1C2(SCC1)SCCS2'],
    ['2,2′-spirobi[1,3-oxathiolane]','O1C2(SCC1)OCCS2'],
    ['2,2′-spirobi[1,3-dithiane]','S1C2(SCCC1)SCCCS2'],
    ['2,2′-spirobi[1,3-thiazolidine]','S1C2(NCC1)SCCN2'],
    ['2,2′-spirobi[1,4-benzodioxine]','O1C2(COC3=C1C=CC=C3)COC3=C(O2)C=CC=C3'],
];
for(const [name,s] of unions){
  const parsed=await parse(name);
  assert.ok(parsed.smiles&&!parsed.ambiguous,name);
  const graph=rt.canonical(s);assert.ok(graph);
  assert.equal(rt.canonical(parsed.smiles),graph,name);
}
console.log('Bracketed spiro unions:',unions.length,'matched');
// Copied punctuation, replaceable H, added H, isotopes and the SMILES
// brackets required on Se/Te must survive the structural checks.
const spellings=[
  ['1，2-difluorobenzene','Fc1ccccc1F'],
  // ChEBI 90706 ring system. Moving one oxo to a different element
  // is not a valid control for geminal substitution at C-3 or C-4.
  ['4,4-二甲基-1,1-二氧亚基-3,4-二氢-2H-1λ⁶-1-苯并噻喃','CC1(C)CCS(=O)(=O)c2ccccc21'],
  ['4,4-dimethyl-1,1-dioxo-3,4-dihydro-2H-1λ⁶-1-benzothiopyran','CC1(C)CCS(=O)(=O)c2ccccc21'],
  ['4,4-dimethyl-1,1-dioxo-3,4-dihydro-2H-thiochromene','CC1(C)CCS(=O)(=O)c2ccccc21'],
  ['3,3-dimethyl-1,1-dioxo-3,4-dihydro-2H-1-benzothiopyran','CC1(C)CS(=O)(=O)c2ccccc2C1'],
  ['2,2-dimethyl-1,1-dioxo-3,4-dihydro-2H-1λ⁶-1-benzothiopyran','CC1(C)CCc2ccccc2S1(=O)=O'],
  ['4,4-dimethyl-1,1-dioxo-1,3-dithiane','CC1(C)CCS(=O)(=O)CS1'],
  ['4,4-dimethyl-1,3-dioxo-1,3-dithiane','CC1(C)CCS(=O)CS1=O'],
  ['2,2-dimethyl-1,1-dioxo-1,4-dithiane','CC1(C)CSCCS1(=O)=O'],
  ['2,2-dimethyl-1,4-dioxo-1,4-dithiane','CC1(C)CS(=O)CCS1=O'],
  ['2,2-dimethyl-1,1-dioxo-1,3-dithiolane','CC1(C)SCCS1(=O)=O'],
  ['2,2-dimethyl-1,1,3,3-tetraoxo-1,3-dithiane','CC1(C)S(=O)(=O)CCCS1(=O)=O'],
  ['２，７－二溴－９，９－二辛基芴','CCCCCCCCC1(CCCCCCCC)c2cc(Br)ccc2-c2ccc(Br)cc21'],
  ['cyclopenta【4，5】pyrrolo［2，3-c］pyridine','C1=CC2=c3ccncc3=NC2=C1'],
  ['2-bromopyrazolo［1，5-a］pyridine','Brc1cc2ccccn2n1'],
  ['3-methylpyridin-2-ol','Cc1cccnc1O'],
  ['2-methyl-1,2-dihydropyridin-2-ol','CC1(O)C=CC=CN1'],
  ['3，3-二甲基-3H-吲哚','CC1(C)C=Nc2ccccc21'],
  ['2，7-dibromo-9，9-dioctylfluorene','CCCCCCCCC1(CCCCCCCC)c2cc(Br)ccc2-c2ccc(Br)cc21'],
  ['2，2-dimethyl-2H-pyrrole','CC1(C)C=CC=N1'],
  ['2-methyl-1,2-dihydropyridin-2-amine','CC1(N)C=CC=CN1'],
  ['9-methyl-9H-fluoren-9-ol','CC1(O)c2ccccc2-c2ccccc21'],
  ['１Ｈ-吡咯','c1cc[nH]c1'],
  ['(²H₃)methanol','[2H]C([2H])([2H])O'],
  ['2，2′-spirobi［1，3-benzodioxole］','c1ccc2c(c1)OC1(O2)Oc2ccccc2O1'],
  ['2-methyl-1,2-dihydropyridin-2-yl','C[C]1C=CC=CN1'],
  ['3-methylpyridin-2-yl','Cc1[c]nccc1'],
  ['2-methylpyridin-3-yl','Cc1[c]cccn1'],
  ['pyridinium','c1cc[nH+]cc1'],
  ['pyridinium chloride','[Cl-].c1cc[nH+]cc1'],
  ['quinolinium','c1ccc2[nH+]cccc2c1'],
  ['pyrylium','c1cc[o+]cc1'],
  ['imidazolium','c1c[nH+]c[nH]1'],
  ['1H-imidazol-3-ium','c1c[nH+]c[nH]1'],
  ['1H-indolium','C1=Cc2ccccc2[NH2+]1'],
  ['1H-pyrrol-1-ium','C1=C[NH2+]C=C1'],
  ['pyridine 1-oxide','[O-][n+]1ccccc1'],
  ['pyridin-2-yl','[c]1ccccn1'],
  ['1H-pyrrole-2-carboxylate','O=C([O-])c1ccc[nH]1'],
  ['9,9 -dibromofluorene','BrC1(Br)c2ccccc2-c2ccccc21'],
  ['9, 9-dibromofluorene','BrC1(Br)c2ccccc2-c2ccccc21'],
  ['1,1-difluorocyclohexane','FC1(F)CCCCC1'],
  ['2,2-difluoroindoline','FC1(F)Cc2ccccc2N1'],
  ['1,1-difluoro-1H-indene','FC1(F)C=Cc2ccccc21'],
  ['(1H)indole','c1ccc2[nH]ccc2c1'],
  ['1-methyl-1H-pyrrole','Cn1cccc1'],
  ['1-methyl-1H-indole','Cn1ccc2ccccc21'],
  ['1H-indol-2(3H)-one','O=C1Cc2ccccc2N1'],
  ['2-methyl-1H-pyrrole','Cc1ccc[nH]1'],
  ['2H-selenochromene','[Se]1CC=CC2=CC=CC=C12'],
  ['10H-phenoselenazine','c1ccc2c(c1)Nc1ccccc1[Se]2'],
  ['10H-phenotellurazine','c1ccc2c(c1)Nc1ccccc1[Te]2'],
  ['(2H3)methanol','[2H]C([2H])([2H])O'],
  ['(¹³C)benzene','[13cH]1ccccc1'],
  ['1H-1,2,4-triazole','[nH]1ncnc1'],
  ['21H,23H-porphyrin','C12=CC=C(N1)C=C1C=CC(=N1)C=C1C=CC(N1)=CC=1C=CC(N1)=C2'],
];
// Saturated 4–8 membered sulfur rings. Construct the reference graph
// before testing both prefix and suffix forms, including equivalent locants.
for(const [i,base] of ['thietane','thiolane','thiane','thiepane','thiocane'].entries()){
  for(let pos=2;pos<=i+4;pos++){
    const ref='S1(=O)(=O)'+'C'.repeat(pos-2)+'C(C)(C)'+'C'.repeat(i+4-pos)+'1';
    const stem=pos+','+pos+'-dimethyl';
    spellings.push([stem+'-1,1-dioxo'+base,ref],[stem+base+' 1,1-dioxide',ref]);
  }
}
for(const [name,s] of spellings){
  const result=await parse(name),key=rt.canonical(s);
  assert.ok(key&&result.smiles&&!result.ambiguous,name);
  assert.equal(rt.canonical(result.smiles),key,name);
}
const badRings=new Set([
  '5,5-dimethyl-1,1-dioxo-3,4-dihydro-2H-1λ⁶-1-benzothiopyran',
  '4,4-dimethyl-1,1-dioxo-2,3-dihydro-1-benzothiophene',
  '3,3-dimethyl-1,1-dioxo-2,5-dihydrothiophene',
  '2，2-difluorobenzene','2，2-dibromo-9，9-dioctylfluorene',
  'cyclopenta[4，4，5]pyrrolo[2,3-c]pyridine','2-bromopyrazolo［1,1,5-a］pyridine',
  '2-甲基-1H-吡啶-2-醇','2-methyl-1H-pyridin-2-yl',
  '6-methyl-1H-pyridin-6-amine','2，2-二溴-9，9-二辛基芴',
  '2-甲基-1H-吡啶-2-胺','2-methyl-1H-naphthalen-2-yl',
  '2-methyl-1H-quinolin-2-amine','2-methyl-1H-azulen-2-yl',
  '1，1-difluorobenzene','¹,¹-difluorobenzene',
  '₁,₁-difluorobenzene','1,₁-difluorobenzene',
  '1,¹-difluorobenzene','1,1\u200b-difluorobenzene',
  '¹H-benzene','₁H-benzene',
  '2-bromopyrazolo【1，1，5-a】pyridine','cyclopenta[4,₄,5]pyrrolo[2,3-c]pyridine',
  'cyclopenta[4,⁴,5]pyrrolo[2,3-c]pyridine','2-ethyl-1H-pyridin-2-yl',
  '2-phenyl-1H-pyridin-2-yl','2-methylpyridin-2-yl',
  '2-methyl-1H-pyridin-2-ol','2-methyl-1H-pyridin-2-yl acetate',
  '2-methyl-1H-pyridin-2-amine','2-methyl-1H-pyridine-2-carboxylic acid',
  '2,2-dimethyl-1H-pyridine','2-methyl-3H-pyridin-2-ol',
  '1H-pyridinium','1H-pyridin-1-ium','1H-quinolinium',
  '1H-pyrylium','1H-pyridin-1-oxide','1H-pyridine 1-oxide',
  '1H-吡啶-1-氧化物','1H-pyridin-2-yl','1H-pyridinium chloride',
  '2,2dibromofluorene','2,2 dibromofluorene','2, 2-dibromofluorene',
  '2,2—dibromofluorene','2, 2-dibromobenzene','2,2 -dibromofluorene',
  '2,2,4-tribromobenzene','2,2 ,4tribromobenzene','1H,2H-benzene',
  '2,2 difluorobenzene','4H-pyridinium bromide','(4H)-quinolinium',
  '2-methyl-1H-pyridinium','2-methyl-1H-pyridine 1-oxide','(1H)-pyridinium chloride',
  '1H–benzene','1H−benzene','1H benzene',
  '1H- benzene','1Hbenzene','1H-硒吩',
  '1H-碲吩','1H-1-benzoselenophene','1H-1-benzotellurophene',
  '1H,5H-phenothiazine','5H,10H-phenothiazine','1H -benzene',
  '1 H-benzene','1 H benzene','(1H)-benzene',
  '(1H)benzene','1H-2H-benzene','1H-thiophene-2-carboxylic acid',
  '1H-furan-2-carboxylic acid','2-methyl-1H-furan','2-methyl-1H-thiophene',
  '2-methyl-1H-benzene','2-methyl1H-benzene','(1H,2H)-indole',
  '1H-selenophene','1H-tellurophene','5H-phenoselenazine',
  '5H-phenotellurazine','2H-isoselenochromene','10H-telluroxanthene',
  'cyclopenta[3,5]pyrrolo[2,3-c]pyridine','环戊熳并[3,5]吡咯并[2,3-c]吡啶',
  '1H-furan','1H-呋喃','1H-thiophene','1H-噻吩','1H-oxazole','1H-thiazole',
  '1H-苯并呋喃','1H-benzofuran','5H-phenothiazine','5H-吩噻嗪',
  '10H-xanthene','10H-氧杂蒽','1H-1,3-benzodioxole','3H-1,3-benzodioxole'
]);
for(const [zh,en,s] of [...abbreviated,...hydrides]){
  const graph=rt.canonical(s);assert.ok(graph);
  for(const name of [zh,en]){
    const parsed=await parse(name);
    assert.ok(parsed.smiles&&!parsed.ambiguous,name);
    assert.equal(rt.canonical(parsed.smiles),graph,name);
    const path=/\[(\d+),(\d+)\]/.exec(name);
    if(!path)continue;
    const [,a,b]=path;
    for(const list of [a+','+a+','+b,a+','+b+','+b,a+','+b+','+a])
      badRings.add(name.replace(path[0],'['+list+']'));
  }
}
for(const [en,zh,n] of [['benzene','苯',6],['pyridine','吡啶',6],['naphthalene','萘',8],['anthracene','蒽',10]]){
  for(let i=1;i<=n;i++)for(const parent of [zh,en])badRings.add(i+'H-'+parent);
}
for(const stem of ['二苯并[f,i]噌啉','二苯并[f,i]喹唑啉','dibenzo[f,i]cinnoline','dibenzo[f,i]quinazoline'])
  for(const loc of ['3','6','4a'])badRings.add(loc+'H-'+stem);
for(const name of badRings){
  const r=await parse(name);
  assert.ok(!r.smiles&&r.code==='locants',name);
}
console.log('Indicated H and abbreviated fusions:',2*(abbreviated.length+hydrides.length)+spellings.length,'matched,',badRings.size,'blocked');


// Compare against fixed graphs, including a carbonate and a fluoroformate
// that have the same C/H/F counts. Assess the CX groups separately, since
// an ordinary isomeric SMILES comparison cannot preserve their meaning.
{
  const pairs=[
    ['碳酸乙烯酯 (EC)','O=C1OCCO1'],
    ['碳酸亚乙烯酯(VC)','O=C1OC=CO1'],
    ['碳酸丙烯酯 (PC)','O=C1OC(C)CO1'],
    ['碳酸三亚甲基酯','O=C1OCCCO1'],
    ['氟代碳酸乙烯酯','O=C1OC(F)CO1'],
    ['氟甲酸乙烯酯','FC(=O)OC=C'],
    ['乙烯基碳酸乙烯酯(VEC)','O=C1OC(C=C)CO1'],
    ['4,4-二氟代碳酸乙烯酯','O=C1OC(F)(F)CO1'],
    ['4,5-二氟代碳酸乙烯酯','O=C1OC(F)C(F)O1'],
    ['(4R)-氟代碳酸乙烯酯','F[C@H]1OC(=O)OC1'],
    ['(4S)-fluoroethylene carbonate','F[C@@H]1OC(=O)OC1'],
    ['(4R,5S)-4,5-difluoroethylene carbonate','F[C@H]1OC(=O)O[C@H]1F'],
    ['亚硫酸乙烯酯 (ES)','O=S1OCCO1'],
    ['(2R)-4-氟代亚硫酸乙烯酯','FC1O[S@@](OC1)=O'],
    ['(4S)-4-氟代亚硫酸乙烯酯','F[C@@H]1OS(OC1)=O'],
    ['(2R,4S)-4-氟代亚硫酸乙烯酯','F[C@@H]1O[S@@](OC1)=O'],
    ['(2S,4R)-4-fluoroethylene sulfite','F[C@H]1O[S@](OC1)=O'],
    ['(2R,4S,5R)-4-氟代-5-甲基亚硫酸乙烯酯','F[C@@H]1O[S@@](O[C@@H]1C)=O'],
    ['(R)-4,4-二氟代亚硫酸乙烯酯','FC1(O[S@@](OC1)=O)F'],
    ['(R)-氟代碳酸乙烯酯','F[C@H]1OC(=O)OC1'],
    ['(S)-氟代硫酸乙烯酯','F[C@@H]1OS(OC1)(=O)=O'],
    ['(2S)-pentane-2,3-diol','C[C@@H](C(CC)O)O'],
    ...['(4S) ','( 4S )-','（4S）—','(4S)'].map(prefix=>
      [prefix+'4-fluoro-1,3,2-dioxathiolane 2-oxide','F[C@@H]1OS(OC1)=O']),
    ['硫酸乙烯酯(DTD)','O=S1(=O)OCCO1'],
    ['1,3-丙烷磺酸内酯','O=S1(=O)CCCO1'],
    ['1,4-丁磺酸内酯','O=S1(=O)CCCCO1'],
    ['乙二醇二甲醚','COCCOC'],
    ['二乙二醇二甲醚','COCCOCCOC'],
    ['三乙二醇二甲醚','COCCOCCOCCOC'],
    ['四乙二醇二甲醚','COCCOCCOCCOCCOC'],
    ['LiPF₆','[Li+].F[P-](F)(F)(F)(F)F'],
    ['NaBF4','[Na+].F[B-](F)(F)F'],
    ['LiPO2F2','[Li+].O=P(F)(F)[O-]'],
    ['LiClO4','[Li+].[O-][Cl+3]([O-])([O-])[O-]'],
    ['LiOTf','[Li+].[O-]S(=O)(=O)C(F)(F)F'],
    ['LiBOB','[Li+].O=C1O[B-]2(OC(=O)C(=O)O2)OC1=O'],
    ['LiDFOB','[Li+].O=C1O[B-](F)(F)OC1=O'],
    ['LiFSI','[Li+].[N-](S(=O)(=O)F)S(=O)(=O)F'],
    ['LiTFSI','[Li+].[N-](S(=O)(=O)C(F)(F)F)S(=O)(=O)C(F)(F)F'],
    ['NaFSI','[Na+].[N-](S(=O)(=O)F)S(=O)(=O)F'],
    ['KTFSI','[K+].[N-](S(=O)(=O)C(F)(F)F)S(=O)(=O)C(F)(F)F'],
    ['[FSI]⁻','[N-](S(=O)(=O)F)S(=O)(=O)F'],
    ['[TFSI]⁻','[N-](S(=O)(=O)C(F)(F)F)S(=O)(=O)C(F)(F)F'],
    ['HFSI','N(S(=O)(=O)F)S(=O)(=O)F'],
    ['HTFSI','N(S(=O)(=O)C(F)(F)F)S(=O)(=O)C(F)(F)F'],
    ['双(氟磺酰)亚胺四丁基铵','CCCC[N+](CCCC)(CCCC)CCCC.[N-](S(=O)(=O)F)S(=O)(=O)F'],
    ['四乙基铵双(三氟甲磺酰)亚胺','CC[N+](CC)(CC)CC.[N-](S(=O)(=O)C(F)(F)F)S(=O)(=O)C(F)(F)F'],
    ['双(三氟甲磺酰)亚胺-1-乙基-3-甲基-1H-咪唑-3-正离子','CCn1cc[n+](C)c1.[N-](S(=O)(=O)C(F)(F)F)S(=O)(=O)C(F)(F)F'],
    ['4-氟代-5-甲基碳酸乙烯酯','O=C1OC(F)C(C)O1'],
    ['三氟代碳酸乙烯酯','O=C1OC(F)(F)C(F)O1'],
    ['四氟代碳酸乙烯酯','O=C1OC(F)(F)C(F)(F)O1'],
    ['氟代碳酸二甲酯','COC(=O)OCF'],
    ['双(氟磺酰)亚胺-1-乙基-3-甲基咪唑鎓','CCn1cc[n+](C)c1.[N-](S(=O)(=O)F)S(=O)(=O)F'],
    ['乙基碳酸甲酯','COC(=O)OCC'],
    ['4,5-二氟代碳酸亚乙烯酯','O=C1OC(F)=C(F)O1'],
    ['甲基碳酸亚乙烯酯','O=C1OC(C)=CO1'],
    ['亚硫酸丙烯酯','O=S1OC(C)CO1'],
    ['硫酸丙烯酯','O=S1(=O)OC(C)CO1'],
    ['[BMIM][BF₄]','CCCCn1cc[n+](C)c1.F[B-](F)(F)F'],
    ['[EMIM][PF6]','CCn1cc[n+](C)c1.F[P-](F)(F)(F)(F)F'],
    ['1,3-二氧戊环','O1COCC1'],
    ['1,4-二氧己环','O1CCOCC1'],
    ['硼酸钠乙甲酯','[Na+].B(OC)(OCC)[O-]'],
    ['双(硼酸乙甲酯根)镁','[Mg+2].B(OC)(OCC)[O-].B(OC)(OCC)[O-]'],
    ['氟替碳酸乙烯酯','FC(=O)OC=C'],
    ['乙烯基甲基碳酸酯','COC(=O)OC=C'],
    ['甲基碳酸乙烯酯','CC1COC(=O)O1'],
    ['4-氟-1,3-二氧杂环戊烷-2-酮','FC1COC(=O)O1'],
    ['[C4mim][NTf2]','CCCCn1cc[n+](C)c1.[N-](S(=O)(=O)C(F)(F)F)S(=O)(=O)C(F)(F)F'],
    ['[EMIM][TFSI]','CCn1cc[n+](C)c1.[N-](S(=O)(=O)C(F)(F)F)S(=O)(=O)C(F)(F)F'],
    ['1-丁基-3-甲基咪唑四氟硼酸盐','CCCCn1cc[n+](C)c1.F[B-](F)(F)F'],
    ['bis(fluorosulfonyl)azanide','[N-](S(=O)(=O)F)S(=O)(=O)F'],
    ['bis(trifluoromethanesulfonyl)azanide','[N-](S(=O)(=O)C(F)(F)F)S(=O)(=O)C(F)(F)F'],
    ['(4R,5R)-4,5-difluoroethylene carbonate','F[C@H]1OC(=O)O[C@@H]1F'],
    ['碳酸乙烯亚乙酯','O=C1OC(C=C)CO1'],
    ['NH₄FSI','[NH4+].[N-](S(=O)(=O)F)S(=O)(=O)F'],
    ['FEC','FC1COC(=O)O1'],
    ['VEC','C=CC1COC(=O)O1'],
    ['氯代碳酸二甲酯','ClCOC(=O)OC'],
    ['氯代碳酸亚乙酯','ClC1COC(=O)O1'],
    ['氯甲酸乙烯酯','ClC(=O)OC=C']
  ];
  for(const [name,reference] of pairs){
    const r=await parse(name),target=rt.canonical(reference);
    assert.ok(target&&r.smiles&&!r.ambiguous,name);
    assert.equal(rt.canonical(r.smiles),target,name);
  }
  const blocked=[
    '乙基碳酸酯','二氟代碳酸乙烯酯','4,4,5-二氟代碳酸乙烯酯',
    '4,4-三氟代碳酸乙烯酯','4,4-二氟代碳酸亚乙烯酯','2-氟代碳酸乙烯酯',
    '氟代碳酸丙烯酯','氟代碳酸三亚甲酯','氟硫酸乙烯酯',
    '氟碳酸乙烯酯','2-氟代碳酸亚乙烯酯','4,6-二氟代碳酸乙烯酯',
    '四氟代碳酸亚乙烯酯','(4R)-4,4-二氟代碳酸乙烯酯','(5S)-4-氟代碳酸乙烯酯',
    '(4S)-5-氟代碳酸乙烯酯','(5S)-4,4-二氟代碳酸乙烯酯','(4R,5S)-4-氟代碳酸乙烯酯',
    'cis-4,4-二氟代碳酸乙烯酯','rac-4,4-二氟代碳酸乙烯酯','trans-4-氟代碳酸乙烯酯',
    '(R)-4-氟代碳酸亚乙烯酯','(4R,4S)-4,5-difluoroethylene carbonate','(4R,4R)-4,5-difluoroethylene carbonate',
    '4,4-二氟代碳酸乙烯酯(FEC)','碳酸乙烯酯(VC)','四氟代碳酸乙烯酯(EC)',
    '氟代碳酸乙烯酯 (VEC)','碳酸二乙酯(DMC)','Li2PF6',
    'LiBF₃','LiPF₅','Na2TFSI',
    'LiFSI2','LiTFSI·TFSI','Li2BOB',
    'LiFSi','LiDfob','Li2FSI',
    'TFSI','[FSI]','bis(fluorosulfonyl)imide',
    'bis(trifluoromethanesulfonyl)imide','[EMIM][TFSI][Cl]','[EMIM][TFSI]2',
    '[EMIM][PF5]','1-甲基-1-乙基咪唑鎓四氟硼酸盐','1-甲基-3-甲基咪唑鎓双(氟磺酰)亚胺锂',
    '1-丁基-3-甲基咪唑四氟硼酸钠','1-乙基-3-甲基咪唑双(氟磺酰)亚胺四丁基铵','1-乙基-3-乙基咪唑',
    '氟代硫代碳酸乙烯酯','乙烯硫代碳酸酯','polyfluoroethylene carbonate',
    'poly(4-fluoroethylene carbonate)','polyethylene sulfate','聚氟代碳酸乙烯酯',
    '碳酸二甲酯(EMC)','(Z)-氟代碳酸乙烯酯','α-氟代碳酸乙烯酯',
    '二氟代碳酸二甲酯','氟代碳酸甲乙酯','4,4-diethyl ethylene carbonate(VEC)',
    '[EMIM]PF6(TFSI)','Trifluoromethanesulfonic acid lithium salt (LiTFSI)','双(三氟甲磺酰)亚胺钠(LiTFSI)',
    '双(氟磺酰)亚胺锂(LiTFSI)','LiFSI/NaFSI','[TFSI]2-',
    '(R)-FEC','[EMIM][TFSI] (1:2)','[EMIM]2[FSI]',
    'chloropropylene carbonate','硼酸二钠乙甲酯','硼酸二钾乙丙酯',
    '硼酸钠乙甲丙酯','硼酸钠乙甲二酯','硼酸钙乙甲酯',
    '三(硼酸乙甲酯根)镁','rac-(4R,5S)-4,5-二氟代碳酸乙烯酯','rac-ethylene sulfate',
    '(R)-4-氟代亚硫酸乙烯酯','(S)-5-fluoroethylene sulphite','(R)-亚硫酸丙烯酯',
    '(RS)-4-氟代亚硫酸乙烯酯','rac-(R)-4-fluoroethylene sulfite','(R)-4-fluoro-1,3,2-dioxathiolane 2-oxide',
    '(S)-4,4,5-三氟代亚硫酸乙烯酯','(S)-pentane-2,3-diol','(R)-4,5-difluoroethylene carbonate',
    '(2S)-4-氟代硫酸乙烯酯','(2S)-4-氟代碳酸乙烯酯','(2R,2S)-4-氟代亚硫酸乙烯酯',
    'rac-ethylene carbonate','(R/S)-pentane-2,3-diol','(+/-)-pentane-2,3-diol',
    '(±)-戊-2,3-二醇','(±)-(R)-4-fluoro-1,3,2-dioxathiolane 2-oxide',
    ...['( R )-','(S) ','(R)','（S）—','(R/S)-','(R,4S)-','(4R,S)-','(2R,S)-',
      '(S, 4R,5S)-','rel-(S) ','(S)-(4S)-','(2R)-(R)-','(R*)-','(R)‑']
      .flatMap(prefix=>['4-fluoro-5-methyl-1,3,2-dioxathiolane 2-oxide',
        '4-fluoro-1,3,2-dioxathiolane 2-oxide','pentane-2,3-diol'].map(n=>prefix+n))
  ];
  for(const name of blocked){
    const r=await parse(name);
    assert.ok(!r.smiles&&!r.polymer,name);
  }
  for(const name of ['(+/-)-butan-2-ol','(±)-丁-2-醇','rac-(4R)-氟代碳酸乙烯酯','(RS)-氟代碳酸乙烯酯','rac-(4R,5R)-4,5-difluoroethylene carbonate']){
    const r=await parse(name);
    assert.ok(!r.ambiguous&&r.smiles.includes('|&1:'),name);
  }
  for(const [face,s] of [['cis','F[C@H]1OC(=O)O[C@H]1F'],['trans','F[C@@H]1OC(=O)O[C@H]1F']]){
    const r=await parse(face+'-4,5-二氟代碳酸乙烯酯');
    for(const alias of ['('+face+')-',face==='cis'?'顺-':'反-',face==='cis'?'（顺）-':'（反）-']){
      const v=await parse(alias+'4,5-二氟代碳酸乙烯酯');
      assert.ok(!v.ambiguous&&v.smiles===r.smiles,alias);
    }
    assert.ok(!r.ambiguous&&r.smiles.includes('|o1:'));
    const rep=r.smiles.split(' ')[0];
    const pair=[rep,rep.replace(/@@?/g,v=>v==='@'?'@@':'@')];
    assert.ok(pair.some(x=>rt.canonical(x)===rt.canonical(s)),face);
  }
  console.log('Electrolytes:',pairs.length,'graphs, 5 stereo groups and',blocked.length,'negative controls.');
}

// CCS §8.5.1.1. Threonine vs allothreonine and isoleucine vs
// alloisoleucine differ at the side-chain centre. Judge the full graph.
{
  const DThr='C[C@H](O)[C@@H](N)C(=O)O';
  for(const [name,smiles] of [
    ['(2R)-苏氨酸',DThr],['[2R,3S]-threonine',DThr],['(αR)-threonine',DThr],
    ['D-别苏氨酸','C[C@@H](O)[C@@H](N)C(=O)O'],
    ['L-异亮氨酸','CC[C@H](C)[C@H](N)C(=O)O'],
    ['(3R)-异亮氨酸','CC[C@@H](C)[C@@H](N)C(=O)O'],
    ['(2R)-半胱氨酸','N[C@@H](CS)C(=O)O'],
    ['(2R)-硒代半胱氨酸','N[C@@H](C[SeH])C(=O)O'],
    ['(2S)-丝氨酸','N[C@@H](CO)C(=O)O'],
    ['serine','NC(CO)C(=O)O'],['丙氨酸','CC(N)C(=O)O'],
    ['S-ethyl (2R,3S)-2,3-dihydroxypentanethioate','CCSC(=O)[C@H](O)[C@@H](O)CC'],
    ['S-ethyl (2R,3S)-2,3-dihydroxybutanethioate','CCSC(=O)[C@H](O)[C@H](C)O']
  ]){
    const r=await parse(name);
    assert.ok(!r.ambiguous&&r.smiles&&!r.smiles.includes('|'),name);
    assert.equal(rt.canonical(r.smiles),rt.canonical(smiles),name);
  }
  const pair=[DThr,'C[C@@H](O)[C@H](N)C(=O)O'].map(s=>rt.canonical(s));
  for(const [kind,names] of [
    ['&',['DL-苏氨酸','(±)-threonine','(2RS,3SR)-苏氨酸','(D,L)-threonine']],
    ['o',['苏氨酸','ξ-threonine','(2R*,3S*)-苏氨酸','rel-(2S,3R)-threonine']]
  ]){
    for(const name of names){
      const r=await parse(name);
      assert.ok(!r.ambiguous&&r.smiles.endsWith(' |'+kind+'1:1,2|'),name);
      assert.ok(pair.includes(rt.canonical(r.smiles.split(' ')[0])),name);
    }
  }
  for(const name of ['DL-甘氨酸','(R)-threonine','(3R)-L-异亮氨酸','(2R,3R)-苏氨酸',
      '(2R-3R)-threonine','(2R)-(3R)-threonine','[2R,3R]-threonine',
      '(αR,βR)-threonine','(2RS,3RS)-苏氨酸','(2S)-L-半胱氨酸','(2R,2R)-丙氨酸']){
    assert.ok(!(await parse(name)).smiles,name);
  }
  console.log('Amino acid parents, sulfur locants and stereo groups verified.');
}

// CCS §8.5.1.2–3 and 3AA-3.2. Read terminal modifications together
// with both parent centres, including descriptors either side of a cap.
{
  const dThr='C[C@H](O)[C@@H](N)C(=O)O';
  for(const [names,target] of [
    [['甘氨酸正离子','glycinium','glycine cation'],'[NH3+]CC(=O)O'],
    [['氯化赖氨酸正离子','赖氨酸单盐酸盐','lysinium chloride','lysine monohydrochloride'],
      '[NH3+]CCCCC([NH3+])C(=O)[O-].[Cl-]'],
    [['门冬氨酸1-甲酯','1-methyl aspartate'],'COC(=O)C(N)CC(=O)O'],
    [['4-methyl 1-hydrogen L-aspartate','L-天冬氨酸4-甲酯'],'COC(=O)C[C@H](N)C(=O)O'],
    [['N-乙酰基-L-丙氨酸甲酯','methyl N-acetyl-L-alaninate'],'C[C@H](NC(C)=O)C(=O)OC'],
    [['S-苄基-L-半胱氨酸','S-benzyl-L-cysteine'],'N[C@@H](CSCc1ccccc1)C(=O)O'],
    [['methyl (2R)-threoninate','(3S)-methyl threoninate','(2R)(3S)-苏氨酸甲酯',
      'D-threonine methyl ester','D-苏氨酸甲基酯'],dThr+'C'],
    [['D-N-acetyl-threonine','N-乙酰-D-苏氨酸','N-acetyl-(2R)-threonine'],
      'C[C@H](O)[C@@H](NC(C)=O)C(=O)O'],
    [['D-isoleucinamide','D-异亮氨酰胺','(3R)-isoleucine amide'],'CC[C@@H](C)[C@@H](N)C(N)=O'],
    [['(2R,3R)-allothreonine hydrochloride','D-别苏氨酸盐酸盐'],
      'C[C@@H](O)[C@@H]([NH3+])C(=O)O.[Cl-]'],
    [['sodium (3S)-threoninate','(2R)-苏氨酸钠'],'C[C@H](O)[C@@H](N)C(=O)[O-].[Na+]'],
    [['O-acetyl-D-threonine','D-O-乙酰-苏氨酸'],'C[C@H](OC(C)=O)[C@@H](N)C(=O)O'],
    [['D-(+)-threonine','D (+)-苏氨酸'],dThr],
    [['(R)-1-phenylethanaminium (R)-mandelate'],'O=C([O-])[C@H](O)c1ccccc1.C[C@@H]([NH3+])c1ccccc1'],
    [['S-[(3S)-3-amino-3-carboxypropyl]-S-methylsulfoximide'],'CS(=N)(=O)CC[C@H](N)C(=O)O'],
    [['(R)-叔丁基(苯基)[(2R,3E)-4-苯基丁-3-烯-2-基]-λ⁵-磷烷酮'],
      'C[C@H](/C=C/c1ccccc1)[P@](=O)(c1ccccc1)C(C)(C)C']
  ]){
    assert.ok(rt.canonical(target));
    for(const name of names){
      const r=await parse(name);
      assert.ok(!r.ambiguous&&r.smiles&&!r.smiles.includes('|'),name);
      assert.equal(rt.canonical(r.smiles),rt.canonical(target),name);
    }
  }
  for(const [names,group] of [
    [['DL-N-acetyl-threonine','N-acetyl-DL-isoleucine','N-乙酰-DL-别苏氨酸'],'&1:4,5'],
    [['methyl threoninate','rel-isoleucine hydrochloride','苏氨酸甲酯'],'o1:1,2'],
    [['DL-苏氨酸一水合物','DL-isoleucine monohydrate'],'&1:1,2']
  ])for(const name of names){
    const r=await parse(name);
    assert.ok(!r.ambiguous&&r.smiles.endsWith(' |'+group+'|'),name);
    if(/水合物|hydrate/.test(name))assert.deepEqual(r.formulaField,['OPENDRAW_SOLVATE','water 1']);
  }
  for(const [name,target]of [
    ['(2R)-threonine HCl','C[C@H](O)[C@@H]([NH3+])C(=O)O.[Cl-]'],
    ['(2R)-isoleucine sodium salt','CC[C@@H](C)[C@@H](N)C(=O)[O-].[Na+]'],
    ['D-threonine methyl ester, hydrochloride','C[C@H](O)[C@@H]([NH3+])C(=O)OC.[Cl-]'],
    ['(3S)-N,N-dimethyl-threonine','C[C@H](O)[C@@H](N(C)C)C(=O)O'],
    ['D-N,O-diacetyl-threonine','C[C@H](OC(C)=O)[C@@H](NC(C)=O)C(=O)O'],
    ['甘氨酰-(2R)-苏氨酸','C[C@H](O)[C@@H](NC(=O)CN)C(=O)O'],
    ['glycyl-(2R)-threonine','C[C@H](O)[C@@H](NC(=O)CN)C(=O)O'],
    ['D-异亮氨酰-L-苏氨酸','CC[C@@H](C)[C@@H](N)C(=O)N[C@@H]([C@H](O)C)C(=O)O']
  ]){
    const r=await parse(name);
    assert.ok(!r.ambiguous&&r.smiles&&!r.smiles.includes('|'),name);
    assert.equal(rt.canonical(r.smiles),rt.canonical(target),name);
  }
  const peptide=await parse('L-alanyl-DL-threonine');
  assert.ok(!peptide.ambiguous&&peptide.smiles.endsWith(' |&1:6,7|'));
  for(const name of ['(2S,3S)-threonine HCl','glycyl-(2R,3R)-threonine','L-glycyl-threonine',
      'L-threonine phosphate','methyl (2R,3R)-threoninate','(2R,3R)-threonine hydrochloride',
      '(2R)(3R)-苏氨酸甲酯','N-acetyl-(S)-isoleucine','(2R)-N-acetyl-L-threonine',
      '(2S,3S)-别异亮氨酸钠','(2R)-L-苏氨酸盐酸盐','O-acetyl-D-isoleucine','D-苏氨酸二盐酸盐',
      '(+)-苏氨酸甲酯','threonine hydrate','L-threonine hydrate','N-乙酰-N-乙酰-苏氨酸']){
    const r=await parse(name);
    assert.ok(!r.smiles&&!r.ambiguous,name);
  }
  console.log('Modified amino acids, separate descriptors and grouped derivatives verified.');
}

// Independent reference graphs. The counterion stoichiometry must not
// introduce more locant choices for a single named anion. The projection
// of a descriptor on a different ester component does not resolve it.
{
  const lactate='C[C@H](O)C(=O)[O-]',thr='C[C@@H](O)[C@H](N)C(=O)[O-]';
  const mg=v=>'[Mg+2].'+v+'.'+v;
  for(const [target,names]of [
    [mg(lactate),['magnesium (S)-2-hydroxypropanoate','(S)-2-hydroxypropanoic acid magnesium salt']],
    [mg(thr),['magnesium L-threoninate','magnesium bis[L-threoninate]','L-threonine magnesium salt','双(L-苏氨酸根)镁','L-苏氨酸镁']],
    [mg(thr)+'.O',['L-苏氨酸镁一水合物','magnesium L-threoninate monohydrate']],
    ['COC(=O)C(O)[C@@H](C)O',['methyl (3R)-2,3-dihydroxybutanoate']],
    ['CC(O)[C@H](O)C(=O)O[C@H](C)c1ccccc1',['(R)-1-phenylethyl (2S)-2,3-dihydroxybutanoate']],
    ['C[C@@H]([NH3+])c1ccccc1.CC(O)[C@H](O)C(=O)[O-]',['(R)-1-phenylethanaminium (2S)-2,3-dihydroxybutanoate']],
    ['O=C(O)[C@H](O)[C@H](O)C(=O)O',['(2R,3S)-酒石酸','meso-tartaric acid','内消旋酒石酸']],
    ['[Cl-].[NH3+]CCCC[C@H]([NH3+])C(=O)[O-]',['氯化(S)-2,6-二铵基己酸']],
    ['[Cl-].[Cl-].[NH3+][C@H](Cc1c[nH]c[nH+]1)C(=O)O',['二氯化(R)-1-羧基-2-(1H-咪唑-3-正离子-4-基)乙-1-铵']],
    ['COC(=O)[C@H]([NH3+])CCCNC(N)=[NH2+].[Cl-].[Cl-]',['二氯化(R)-5-{[氨基(铵亚基)甲基]氨基}-1-甲氧基-1-氧亚基戊-2-铵']],
    ['COC(=O)[C@H](CSC(C)=O)NC(=O)OC(C)(C)C',['(R)-3-(乙酰硫基)-2-[(叔丁氧羰基)氨基]丙酸甲酯']]
  ]){
    assert.ok(rt.canonical(target));
    for(const name of names){
      const result=await parse(name);
      assert.ok(result.smiles&&!result.ambiguous&&!result.smiles.includes('|'),name);
      assert.equal(rt.canonical(result.smiles),rt.canonical(target),name);
    }
  }
  for(const [name,group,markers]of [
    ['DL-乳酸钙','&1:2,&2:8',['&1','&2']],
    ['magnesium bis[rac-(S)-2-hydroxypropanoate]','&1:2,&2:8',['&1','&2']],
    ['DL-lactic acid magnesium salt','&1:2,&2:8',['&1','&2']],
    ['DL-酒石酸','&1:1,5',['&1','&1']],
    ['苏氨酸镁','o1:2,3,o2:10,11',['or1','or1','or2','or2']],
    ['双(DL-苏氨酸根)镁一水合物','&1:2,3,&2:10,11',['&1','&1','&2','&2']],
    ['DL-丙氨酸铝','&1:2,&2:8,&3:14',['&1','&2','&3']]
  ]) {
    const r=await parse(name);
    assert.ok(!r.ambiguous&&r.smiles.endsWith(' |'+group+'|'),name);
    const d=new Doc();
    addMolToDoc(d,smilesToMol(r.smiles));
    assert.deepEqual([...d.stereoGroupLabels().values()],markers,name);
  }
  for(const word of ['methyl (S)-2,3-dihydroxybutanoate','sodium (R)-2,3-difluoropentanoate',
    '(R)-1-phenylethyl (S)-2,3-dihydroxybutanoate','2-[(S)-2,3-dihydroxybutyl]pyridine',
    'magnesium bis[(S)-2,3-dihydroxybutanoate]','ethyl DL-2,3-dihydroxybutanoate',
    'calcium DL-2,3-dihydroxybutanoate','calcium (R)-threoninate','苏氨酸镁(1/2)',
    '二氯化(S)-2,6-二铵基己酸','氯化(R)-1-羧基-2-(1H-咪唑-3-正离子-4-基)乙-1-铵',
    '三氯化(R)-5-{[氨基(铵亚基)甲基]氨基}-1-甲氧基-1-氧亚基戊-2-铵']){
    const r=await parse(word);
    assert.ok(!r.smiles||r.ambiguous,word);
  }
  console.log('Ester and ligand scopes, independent groups, retained hydroxy acids and ionic sites verified.');
}

// Distinguish a specific locant from a guess, including multiword salts,
// N-prefixes, mixed esters and the E/Z-defined arms in CCS 2017 p. 286.
// An N-carbamate has only the carbon centre here. An N-alkyl aziridine
// must not inherit this shortcut. CCS pp. 266–267 also give class names.
{
  for(const [name,target]of [
    ['1-ethyl 4-methyl (2S)-2,3-dihydroxybutanedioate','CCOC(=O)[C@@H](O)C(O)C(=O)OC'],
    ['1-ethyl 4-methyl (3S)-2,3-dihydroxybutanedioate','CCOC(=O)C(O)[C@H](O)C(=O)OC'],
    ['2,3-二羟基丁二酸乙甲酯','CCOC(=O)C(O)C(O)C(=O)OC'],
    ['N-methyl-(2S)-2,3-dihydroxybutanamide','CNC(=O)[C@@H](O)C(C)O'],
    ['iron (II) (2S)-2,3-dihydroxybutanoate','CC(O)[C@H](O)C(=O)[O-].CC(O)[C@H](O)C(=O)[O-].[Fe+2]'],
    ['氯化-N-[(2S)-2,3-二羟基丁基]苯铵','CC(O)[C@@H](O)C[NH2+]c1ccccc1.[Cl-]'],
    ['(S)-2-环己基氮杂环丙烷-1-甲酸苯甲酯','O=C(OCc1ccccc1)N1C[C@@H]1C1CCCCC1'],
    ['(2Z,5R,7E)-壬-2,7-二烯-5-醇','C/C=C\\C[C@H](O)C/C=C/C'],
    ['(2Z,5S,7E)-nona-2,7-dien-5-ol','C/C=C\\C[C@@H](O)C/C=C/C'],
    ['(2Z,5R,7E)-nona-2,7-dien-5-ol','C/C=C\\C[C@H](O)C/C=C/C'],
    ['(2Z,5S,7E)-壬-2,7-二烯-5-醇','C/C=C\\C[C@@H](O)C/C=C/C'],
    ['(2E,4Z)-己-2,4-二烯','C/C=C/C=C\\C'],
    ['(Z)-2-氟-2-丁烯酸','C/C=C(\\F)C(=O)O'],
    ['(E)-2-甲基-2-丁烯酸','C/C=C(C)/C(=O)O'],
    ['(E)-penta-1,3-diene','C=C/C=C/C'],
    ['(Z)-but-2-enyl (E)-hex-2-enoate','C/C=C\\COC(=O)/C=C/CCC'],
    ['1-ethyl 4-methyl (S)-2-hydroxybutanedioate','CCOC(=O)[C@@H](O)CC(=O)OC'],
    ['N-methyl-(S)-2-hydroxybutanamide','CC[C@H](O)C(=O)NC'],
    ['丙烷-1,3-二基双正离子','[CH2+]C[CH2+]'],
    ['propane-1,3-diyl dication','[CH2+]C[CH2+]'],
    ['acetyl cation','C[C+]=O'],
    ['propan-2-yl anion','C[CH-]C'],
    ['diphenylmethylenedianion','[C-2](c1ccccc1)c1ccccc1']
  ]){
    const result=await parse(name);
    assert.ok(result.smiles&&!result.ambiguous&&rt.canonical(target),name);
    assert.equal(rt.canonical(result.smiles),rt.canonical(target),name);
  }
  for(const name of [
    '1-ethyl 4-methyl (S)-2,3-dihydroxybutanedioate',
    'N-methyl-(S)-2,3-dihydroxybutanamide',
    'iron (II) (S)-2,3-dihydroxybutanoate',
    'iron(II) (S)-2,3-dihydroxybutanoate',
    '(1S)-2-环己基氮杂环丙烷-1-甲酸苯甲酯',
    '(2Z,5S,7Z)-壬-2,7-二烯-5-醇',
    '(R)-1-ethyl-2-phenylaziridine',
    '(2E,5R,7E)-nona-2,7-dien-5-ol',
    '(E)-hepta-2,4-diene',
    '(Z)-庚-2,4-二烯',
    '(Z,E)-hepta-2,4-diene'
  ]){
    const result=await parse(name);
    assert.ok(!result.smiles||result.ambiguous,name);
  }
  console.log('Stereo scope, geometric arms, legacy carbamates and ionic class names verified.');
}

for(const [name,groups,water]of [
  ['双(DL-苏氨酸根)镁半水合物',4,'1/2'],
  ['magnesium DL-threoninate sesquihydrate',4,'3/2'],
  ['aluminium rel-isoleucinate hemihydrate',6,'1/2']
]){
  const r=await parse(name),doc=new Doc();
  assert.deepEqual(r.formulaField,['OPENDRAW_SOLVATE','water '+water]);
  const ids=addMolToDoc(doc,smilesToMol(r.smiles)).atoms;
  const labels=[...doc.stereoGroupLabels().values()];
  assert.equal(new Set(labels).size,groups);
  assert.equal(labels.length,2*groups);
  const local=()=>doc.fragments(ids).map(f=>{
    const ref=doc.atoms.get(f[0]);
    return f.map(id=>{
      const a=doc.atoms.get(id);
      return [id,Math.round((a.x-ref.x)*1e5),Math.round((a.y-ref.y)*1e5)];
    });
  });
  const initial=local();
  arrangeHydrate(doc,ids,r.formulaField);
  assert.deepEqual(local(),initial);
  assert.deepEqual([...doc.stereoGroupLabels().values()],labels);
  const sc=buildScene(doc);
  const boxes=doc.fragments(ids).map(f=>({...atomsBox(doc,sc,f),n:f.length}));
  const centres=boxes.filter(b=>b.n>1).map(b=>Math.round((b.y1+b.y2)*500));
  assert.equal(centres.length,groups);
  assert.equal(new Set(centres).size,2);
  for(const [i,b] of boxes.entries())for(const v of boxes.slice(0,i))
    assert(b.x2<v.x1||b.x1>v.x2||b.y2<v.y1||b.y1>v.y2,name);
}

// A parenthesized face does not fix an absolute enantiomer. A separate
// ester centre can be absolute while both ring centres remain relative.
for(const [stem,group,words]of [
  ['Br[C@H]1[C@H](CCCC1)Cl','o1:1,2',[
    'cis-1-bromo-2-chlorocyclohexane','(cis)-1-bromo-2-chlorocyclohexane',
    '[cis]-1-bromo-2-chlorocyclohexane','cis 1-bromo-2-chlorocyclohexane',
    '(cis)-1-溴-2-氯环己烷','(顺)-1-溴-2-氯环己烷'
  ]],
  ['Br[C@H]1[C@@H](CCCC1)Cl','o1:1,2',[
    '(trans)-1-bromo-2-chlorocyclohexane','(反)-1-溴-2-氯环己烷'
  ]],
  ['C[C@@H]1[C@@H](CCCC1)C(=O)O[C@H](C)c1ccccc1','o1:1,2',[
    '(R)-1-phenylethyl (cis)-2-methylcyclohexanecarboxylate',
    '(R)-1-phenylethyl cis-2-methylcyclohexanecarboxylate'
  ]],
  ['C[C@H]1[C@@H](CCCC1)C(=O)OC','o1:1,2',['methyl (trans)-2-methylcyclohexanecarboxylate']],
  ['[Mg+2].'+Array(2).fill('C[C@@H]1[C@@H](CCCC1)C(=O)[O-]').join('.'),'o1:2,3,o2:12,13',
    ['magnesium (cis)-2-methylcyclohexanecarboxylate']],
  ['Br[C@H]1[C@H](CCCC1)F','',['(1R)-cis-1-bromo-2-fluorocyclohexane']],
  ['C/C=C/C','',['(trans)-2-butene','(trans)-2-丁烯']],
  ['C/C=C\\C=C/CC','',['(cis,cis)-hepta-2,4-diene']],
  ['C/C=C\\C=C\\CC','',['(2cis,4trans)-hepta-2,4-diene']],
  ['N[C@@H](C(=O)O)C(C)O','',['(D)-2-amino-3-hydroxybutanoic acid']],
  ['OC1[C@H](O)[C@@H](O)[C@H](O)[C@H](O1)CO','',['D-glucopyranose']]
]){
  for(const word of words){
    const r=await parse(word);
    assert.ok(r.smiles&&!r.ambiguous,word);
    const [graph,cx]=r.smiles.split(' ');
    assert.equal(rt.canonical(graph),rt.canonical(stem),word);
    assert.equal(cx,group?'|'+group+'|':undefined,word);
  }
}
for(const n of ['(cis,trans)-hepta-2,4-diene','(trans)-hepta-2,4-diene','ethyl [cis]-hepta-2,4-dienoate',
  '(trans)-2,4-庚二烯','(DL)-2,3-dihydroxybutanamide','N-methyl-D-2,3-dihydroxybutanamide',
  'L-2,3-dihydroxybutanedioic acid','(D)-2,3-dihydroxybutanoic acid']){
  const r=await parse(n);
  assert.ok(!r.smiles||r.ambiguous,n);
}

// A side-chain group is independent of the relative face of an ester ring.
// Conversely, a ring anchor only fixes centres within that ring.
for(const [words,group,labels] of [
  [['(RS)','(SR)','(S/R)','(R/S)','rac-(R)','rac-(S)','(±)'].map(p=>p+'-1-phenylethyl (cis)-2-methylcyclohexanecarboxylate'),'&1:10,o1:1,2',['&1','or1','or1']],
  [['(R*)','(S*)','rel-(R)'].map(p=>p+'-1-phenylethyl (cis)-2-methylcyclohexanecarboxylate'),'o1:10,o2:1,2',['or1','or1','or2']],
  [['(1RS)-cis-1-bromo-2-chlorocyclohexane'],'&1:1,2',['&1','&1']],
  [['(1R*)-cis-1-bromo-2-chlorocyclohexane'],'o1:1,2',['or1','or1']],
  [['(1R)-cis-2-methylcyclohexyl (RS)-2-hydroxypropanoate'],'&1:1',['&1']],
  [['cis-2-methylcyclohexyl (RS)-2-hydroxypropanoate'],'&1:1,o1:5,6',['&1','or1','or1']],
  [['cis-2-methylcyclohexyl cis-2-methylcyclohexanecarboxylate'],'o1:1,2,o2:10,11',['or1','or1','or2','or2']]
]){
  for(const word of words){
    const r=await parse(word);
    assert.ok(r.smiles&&!r.ambiguous,word);
    assert.equal(r.smiles.split(' ')[1],'|'+group+'|',word);
    const doc=new Doc();
    addMolToDoc(doc,smilesToMol(r.smiles));
    assert.deepEqual([...doc.stereoGroupLabels().values()].sort(),labels,word);
  }
}

// CCS 2017 7.3.2.5 and IUPAC P-93.1.2.2 / P-93.1.3: descriptors
// on one group, a whole molecule, and a nested substituent.
for(const [name,suffix] of [
  ['(R)-1-phenylethyl (S)-2-hydroxypropanoate',''],
  ['(R*)-1-phenylethyl (S)-2-hydroxypropanoate','o1:5'],
  ['(RS)-1-phenylethyl (S)-2-hydroxypropanoate','&1:5'],
  ['rel-(R)-1-phenylethyl (S)-2-hydroxypropanoate','o1:1,5'],
  ['rac-(R)-1-phenylethyl (S)-2-hydroxypropanoate','&1:1,5'],
  ['(±)-(R)-1-phenylethyl (S)-2-hydroxypropanoate','&1:1,5'],
  ['rac-(1R)-cis-2-methylcyclohexyl (S)-2-hydroxypropanoate','&1:1,5,6'],
  ['rac-cis-2-methylcyclohexyl (S)-2-hydroxypropanoate','&1:1,o1:5,6'],
  ['rel-cis-2-methylcyclohexyl (S)-2-hydroxypropanoate','o1:1,o2:5,6'],
  ['rel-(2R)-2-[(1S)-1-phenylethoxy]propanoic acid','o1:6,9'],
  ['(1R*,3R*,5S*)-1-{[(2S)-butan-2-yl]oxy}-3-chloro-5-nitrocyclohexane','o1:5,7,9'],
  ['rel-(1R,3R,5S)-1-{[(2S)-butan-2-yl]oxy}-3-chloro-5-nitrocyclohexane','o1:1,5,7,9'],
  ['rac-(1R,3R,5S)-1-{[(2S)-butan-2-yl]oxy}-3-chloro-5-nitrocyclohexane','&1:1,5,7,9'],
  ['rac-threonine','&1:1,2'],['rac-苏氨酸','&1:1,2'],
  ['rac-tartaric acid','&1:1,5'],['rac-酒石酸','&1:1,5']
]){
  const r=await parse(name);
  assert.ok(r.smiles&&!r.ambiguous,name);
  assert.equal(r.smiles.split(' ')[1],suffix?'|'+suffix+'|':undefined,name);
}
for(const stem of ['1-溴-3-氯代环己烷','1-bromo-3-chlorocyclohexane']){
  const plain=await parse('(1S*,3R*)-'+stem);
  for(const star of ['∗','＊']){
    const alias=await parse('(1S'+star+',3R'+star+')-'+stem);
    assert.ok(alias.smiles&&!alias.ambiguous);
    assert.equal(alias.smiles,plain.smiles);
  }
}
for(const face of ['E','Z']){
  const stem='(R)-1-phenylethyl ('+face+')-but-2-enoate';
  const ref=await parse(stem);
  for(const [prefix,mark] of [['rel-','o'],['rac-','&']]){
    const {smiles}=await parse(prefix+stem);
    assert.equal(smiles,ref.smiles+' |'+mark+'1:6|');
  }
}
for(const bad of ['rel-ethanol','rel-benzene','rel-(E)-but-2-ene','rac-(2R,3S)-butane-2,3-diol',
  'rac-(R)-1-phenylethyl (S*)-2-hydroxypropanoate','rel-(R)-1-phenylethyl (RS)-2-hydroxypropanoate']){
  assert.ok(!(await parse(bad)).smiles,bad);
}

// CCS §§8.5.3.2–4, pp. 421–422. Separate allothreonine from threonine,
// and a change of starting point from a reversal of a directed cycle.
{
  const {biochemicalName}=await import('../frontend/dist/js/naming-biochemical.js');
  for(const [ref,words] of [
    ['NCC(=O)NCC(=O)NCC(=O)O',
      ['Gly-Gly-Gly',
       '甘氨酰甘氨酰甘氨酸']],
    ['CC(C)C[C@H](NC(=O)[C@H](NC(=O)[C@@H](NC(=O)[C@@H](CCC(=O)O)NC(=O)[C@@H](N)CC(C)C)[C@H](C)O)C(C)C)C(=O)O',
      ['Leu-D-Glu-L-aThr-D-Val-Leu',
       'L-leucyl-D-glutamyl-L-allothreonyl-D-valyl-L-leucine',
       '亮氨酰-D-α-谷氨酰-L-别苏氨酰-D-缬氨酰亮氨酸']],
    ['CC(C)C[C@@H]1NC(=O)[C@H](CCCN)NC(=O)[C@H](C(C)C)NC(=O)[C@@H]2CCCN2C(=O)[C@@H](Cc2ccccc2)NC(=O)[C@H](CC(C)C)NC(=O)[C@H](CCCN)NC(=O)[C@H](C(C)C)NC(=O)[C@@H]2CCCN2C(=O)[C@@H](Cc2ccccc2)NC1=O',
      ['cyclo-(Leu-D-Phe-Pro-Val-Orn-Leu-D-Phe-Pro-Val-Orn-)',
       '环-(Leu-D-Phe-Pro-Val-Orn-Leu-D-Phe-Pro-Val-Orn-)',
       '环-(亮氨酰-D-苯丙氨酰-脯氨酰-缬氨酰-鸟氨酰-亮氨酰-D-苯丙氨酰-脯氨酰-缬氨酰-鸟氨酰-)',
       'cyclo-(leucyl-D-phenylalanyl-prolyl-valyl-ornithyl-leucyl-D-phenylalanyl-prolyl-valyl-ornithyl-)',
       'cyclo-(D-Phe-Pro-Val-Orn-Leu-D-Phe-Pro-Val-Orn-Leu-)']],
    ['C[C@@H]1NC(=O)CNC(=O)[C@H](CC(=O)O)NC(=O)CNC(=O)c2cccc(c2)CNC1=O',
      ['cyclo-(Asp-Gly-Ala-m-aminomethylbenzoyl-Gly-)',
       '环-(门冬酰-甘氨酰-丙氨酰-m-氨甲基苯甲酰-甘氨酰-)',
       'cyclo-(aspartyl-glycyl-alanyl-m-aminomethylbenzoyl-glycyl-)',
       '2-[(7S,13S)-13-methyl-2,5,8,11,14-pentoxo-3,6,9,12,15-pentaaza-1(1,3)-benzenacyclohexadecaphan-7-yl]acetic acid',
       '2-[(7S,13S)-13-甲基-2,5,8,11,14-五氧亚基-3,6,9,12,15-五氮杂-1(1,3)-苯杂环十六蕃-7-基]乙酸']],
    ['CC(C)C[C@@H](NC(=O)[C@H](C)N)C(=O)O',
      ['Ala-D-Leu',
       '丙氨酰-D-亮氨酸',
       'ent-D-Ala-Leu']]
  ]){
    const smiles=rt.canonical(ref);
    const b=biochemicalName({...rt.input(ref),smiles});
    assert.ok(b.ok,words[0]);
    for(const word of [b.en,b.zh,...words]){
      const hit=await parse(word);
      assert.ok(hit.smiles&&!hit.ambiguous,word);
      assert.equal(rt.canonical(hit.smiles),smiles,word);
    }
  }
  for(const [word,cx] of [
    ['ambo-alanylleucine','&1:1'],['ambo-Ala-Leu','&1:1'],['ambo-丙氨酰亮氨酸','&1:1'],
    ['Ala-ambo-Leu','&1:6'],['ambo-Leu-ambo-Ala','&1:1,&2:9'],['Ala-ambo-Ile-Cys','&1:6,7'],
    ['rel-threonyl-L-alanine','o1:1,2,8'],['(2S*,3R*)-threonyl-L-alanine','o1:1,2']
  ])assert.equal((await parse(word)).smiles.split(' ')[1],'|'+cx+'|',word);
  for(const word of [
    'Gly-L-Gly','ambo-Gly-Leu','Leu-aThr','Orn-Gly','rel-allothreonyl-L-alanine',
    'cyclo-(Orn-Val-Pro-D-Phe-Leu-Orn-Val-Pro-D-Phe-Leu-)','rel-Ala-ambo-Leu','Leu-D-L-Glu',
    '2-[(7S,13S)-2,5,8,11,14-pentoxo-3,6,9,12,15-pentaaza-1(1,3)-benzenacyclohexadecaphan-7-yl]acetic acid',
    '2-[(7S,13S)-2,5,8,11,14-五氧亚基-3,6,9,12,15-五氮杂-1(1,3)-苯杂环十六蕃-7-基]乙酸'
  ])assert.ok(!(await parse(word)).smiles,word);
}

// Each copy of an ion has its own configuration. Only a leading global
// qualifier extends to the ether centre; a local R* stays on one site.
{
  const acid='(2R)-2-[(1S)-1-phenylethoxy]propanoic acid';
  const anion='(2R)-2-[(1S)-1-phenylethoxy]propanoate';
  for(const [n,sets]of [
    ['sodium (rel-'+anion+')',['o2']],['ammonium {rac-'+anion+'}',['&2']],
    ['calcium di(±)-'+anion,['&2','&2']],['sodium rel―'+anion,['o2']],
    ['magnesium bis [ rel-'+anion+' ]',['o2','o2']],
    ['[rac-'+acid+'] sodium salt',['&2']],['[rel-'+acid+'] · water',['o2']],
    ['(rac-'+acid+'); H₂O',['&2']],['水；（rel-'+acid+'）',['o2']],
    ['rel-'+acid+'; (rac-'+acid+')',['&2','o2']],
    ['rel-(R)-1-phenylethan-1-aminium (rac-'+anion+')',['&2','o1']],
    ['(rel-(R)-1-phenylethyl) (S)-2-hydroxypropanoate',['o1']],
    ['rel-(R)-1-phenylethyl (S)-2-hydroxypropanoate',['o2']],
    ['[rel-(1R,3R,5S)-1-{[(2S)-butan-2-yl]oxy}-3-chloro-5-nitrocyclohexane]',['o4']],
    ['rel-'+acid+' sodium salt',['o2']],['sodium rac-'+anion,['&2']],
    ['（±）-(2R)-2-[(1S)-1-苯基乙氧基]丁二酸钾钠',['&2']],
    [acid.replace('R)','R*)')+' magnesium salt',['o1','o1']],
    ['magnesium bis(rel-'+anion+') hemihydrate',['o2','o2','o2','o2']],
    ['rel-(2R)-2-[(1S)-1-phenylethoxy]propan-1-aminium rac-'+anion,['&2','o2']],
    ['rac-(R)-1-phenylethylammonium rac-(2S)-2-hydroxypropanoate',['&1','&1']],
    ['rel-'+acid+' ethanol solvate (2/1)',['o2','o2']]
  ]){
    const result=await parse(n);
    assert.ok(result.smiles&&!result.ambiguous,n);
    const [graph,tags]=result.smiles.split(' ');
    const fragments=graph.split('.').flatMap((f,i)=>Array((f.match(/\[[^\]]*\]|Br|Cl|[BCNOPSFIbcnops]/g)||[]).length).fill(i));
    const used=new Set();
    const got=tags.slice(1,-1).split(/,(?=[&o])/).map(t=>{
      const sites=t.split(':')[1].split(',').map(Number);
      assert.equal(new Set(sites.map(j=>fragments[j])).size,1,n);
      const f=fragments[sites[0]];
      assert.ok(f!==undefined&&!used.has(f),n);
      used.add(f);
      return t[0]+sites.length;
    });
    assert.deepEqual(got.sort(),sets,n);
  }
  for(const word of [
    'magnesium bisrel-'+anion,'calcium dirac-'+anion,'(rel-'+acid+']',
    'rac-(rel-'+acid+')','rel-[(rel-'+acid+')]','rac-(rac-'+acid+')',
    'rel-'+acid+'; ; water','(rac-'+acid+') · 0water','rac-'+acid+'; '+acid+' monohydrate',
    'sodium rac-rel-'+anion,'rel-rac-'+acid,'(±)-rel-'+acid,
    'sodium rac-(2R*)-2-[(1S)-1-phenylethoxy]propanoate',
    'disodium rac-(2R,3S)-2,3-dihydroxybutanedioate','rac-sodium '+anion,
    'magnesium tris(rel-'+anion+')','rel-'+acid+' ethanol solvate (1/0)'
  ])assert.ok(!(await parse(word)).smiles,word);
}

// Two scopes on the *same* ester. Compare the actual sites with
// explicit stars, not only the number of chiral centres on each side.
{
  const alcohol='(2R)-2-[(1S)-1-phenylethoxy]propyl',acid='(2R)-2-[(1S)-1-phenylethoxy]propanoate';
  const star=n=>n.replace(/[RS](?=[,)])/g,s=>s+'*');
  const graph=async n=>{
    const r=await parse(n);
    assert.ok(r.smiles&&!r.ambiguous,n);
    const [s,cx]=r.smiles.split(' ');
    return [s,cx?.slice(1,-1).split(/,(?=[o&])/).map(t=>[t[0],t.split(':')[1].split(',').map(Number)])||[]];
  };
  const [base,l]=await graph(star(alcohol)+' '+acid);
  const [same,r]=await graph(alcohol+' '+star(acid));
  assert.equal(base,same);
  assert.ok(l.length===1&&r.length===1&&l[0][1].length===2&&r[0][1].length===2);
  assert.equal(new Set([...l[0][1],...r[0][1]]).size,4);
  for(const [mark,k]of [['rel','o'],['rac','&']]){
    const left='('+mark+'-'+alcohol+')',right='('+mark+'-'+acid+')';
    assert.deepEqual(await graph(left+' '+acid),[base,[[k,l[0][1]]]]);
    assert.deepEqual(await graph(alcohol+' '+right),[base,[[k,r[0][1]]]]);
    assert.deepEqual(await graph(left+' '+right),[base,[[k,l[0][1]],[k,r[0][1]]]]);
    assert.deepEqual(await graph(left+' (rel-'+acid+')'),[base,[[k,l[0][1]],['o',r[0][1]]]]);
    assert.deepEqual(await graph(left+' '+star(acid)),[base,[['o',r[0][1]],[k,l[0][1]]]]);
    for(const n of ['('+mark+'-'+alcohol.replace('1S','1S*')+') '+acid,
        alcohol+' ('+mark+'-'+acid.replace('1S','1SR')+')'])
      assert.ok(!(await parse(n)).smiles,n);
  }
  const side='(2S)-2-[rel-(1R)-1-phenylethoxy]propyl ';
  assert.deepEqual(await graph(side+acid),await graph(side.replace('rel-(1R)','(1R*)')+acid));
}

// P-93.1.2 / P-93.1.3. Compare both the absolute representative
// and the actual CX members. The graph by itself is not sufficient.
{
  const sulfite='4-fluoro-5-methyl-1,3,2-dioxathiolane 2-oxide';
  const cn='4-氟-5-甲基-1,3,2-二氧硫杂环戊烷-2-氧化物';
  const members=s=>s?.slice(1,-1).split(/,(?=[&o])/).map(group=>{
    const [id,indices]=group.split(':');
    return id[0]+':'+indices.split(',').map(Number).sort((a,b)=>a-b).join(',');
  }).sort()||[];
  const verify=async(names,smiles,cx)=>{
    for(const name of names){
      const r=await parse(name);
      assert.ok(r.smiles&&!r.ambiguous,name);
      const [graph,tag]=r.smiles.split(' ');
      assert.equal(rt.canonical(graph),rt.canonical(smiles),name);
      assert.deepEqual(members(tag),members(cx),name);
      const doc=new Doc();
      addMolToDoc(doc,smilesToMol(r.smiles));
      assert.equal(doc.stereoGroupLabels().size,members(cx).reduce((n,g)=>n+g.split(',').length,0),name);
    }
  };
  const cycle='F[C@@H]1O[S@@](O[C@@H]1C)=O';
  await verify(['(cis,2R)-','(2R,cis)-','(2R)-cis-','cis-(2R)-','[cis,2R]-','(cis-2R)-','(cis 2R)-']
    .map(d=>d+sulfite).concat(['(顺,2R)-'+cn,'(2R)-顺式-'+cn]),cycle,'|o1:1,5|');
  await verify(['(cis,2R*)-'+sulfite],cycle,'|o1:3,o2:1,5|');
  await verify(['(2RS,cis)-'+sulfite,'(2RS)-顺-'+cn],cycle,'|&1:3,o1:1,5|');
  await verify(['(4R,cis)-'+sulfite,'(顺,4R)-'+cn],'F[C@H]1OS(O[C@H]1C)=O');
  for(const [d,cx]of [['2R*,4S','|o1:3|'],['2R,4S*','|o1:1,5|'],['2RS,4S*','|&1:3,o1:1,5|'],
      ['2R*,4S*','|o1:1,3,5|'],['2R,4SR','|&1:1,5|'],['2RS,4S','|&1:3|']])
    await verify(['(cis,'+d+')-'+sulfite,'(顺,'+d+')-'+cn],cycle,cx);
  await verify(['(1R*,cis)-1-bromo-2-fluorocyclopentane','(1R*)-顺-1-溴-2-氟环戊烷',
    '（顺式，１Ｒ＊）－１－溴－２－氟环戊烷'],'Br[C@H]1[C@H](CCC1)F','|o1:1,2|');
  await verify(['(trans,1RS)-1-bromo-3-chlorocyclohexane','(1RS,反)-1-溴-3-氯代环己烷'],
    'Br[C@H]1C[C@@H](CCC1)Cl','|&1:1,3|');
  await verify(['(trans,3RS)-3-ethyl-4-methylsulfolane','(3RS)-trans-3-ethyl-4-methylsulfolane'],
    'CC[C@H]1CS(=O)(=O)C[C@@H]1C','|&1:2,8|');
  await verify(['(反,3RS)-3-乙基-4-甲基环丁砜','(反式,3RS)-3-乙基-4-甲基四氢噻吩-1,1-二氧化物'],
    'CC[C@H]1CS(=O)(=O)C[C@@H]1C','|&1:2,6|');
  await verify(['(cis,2R)-2-amino-3-(2-methylcyclohexyl)propanoic acid',
    '(2R,顺)-2-氨基-3-(2-甲基环己基)丙酸'],'N[C@@H](C(=O)O)C[C@H]1[C@H](CCCC1)C','|o1:6,7|');
  await verify(['(cis,5R)-5-chlorohex-2-ene','(顺,5R)-5-氯己-2-烯'],'Cl[C@@H](C\\C=C/C)C');
  await verify(['(trans,5R)-5-chlorohex-2-ene','(反,5R)-5-氯己-2-烯'],'Cl[C@@H](C/C=C/C)C');
  for(const face of ['cis','trans'])for(const hand of ['R','S','RS','R*'])
    assert.ok(!(await parse('('+face+','+hand+')-'+sulfite)).smiles);
  for(const name of ['(cis,2R)-trans-'+sulfite,'(cis,2R,4R,5R)-'+sulfite,'(cis,2R)-2-methylcyclopentane'])
    assert.ok(!(await parse(name)).smiles,name);
  await verify(['sodium rel-alaninate'],'N[C@@H](C)C(=O)[O-].[Na+]','|o1:1|');
  await verify(['rel-alanine hydrochloride'],'[NH3+][C@@H](C)C(=O)O.[Cl-]','|o1:1|');
  await verify(['N-acetyl-(±)-threonine','N-acetyl-(+/-)-threonine','N-乙酰-(±)-苏氨酸'],
    'CC(=O)N[C@@H]([C@H](O)C)C(=O)O','|&1:4,5|');
  await verify(['L-alanyl-(±)-threonine','L-丙氨酰-(±)-苏氨酸'],
    'N[C@@H](C)C(=O)N[C@@H]([C@H](O)C)C(=O)O','|&1:6,7|');
  const parts='(rel-(R)-1-phenylethyl) (rel-(S)-2-hydroxypropanoate)';
  await verify([parts,'['+parts+']'],'O[C@H](C(=O)O[C@H](C)C1=CC=CC=C1)C','|o1:1,o2:5|');
}

// CCS 2017 pp.185 and 229–231. A valence-correct graph can still
// be the wrong regioisomer, or have no basic site for the added HX.
{
  for(const [ref,names]of [
    ['CN.Cl',['甲胺盐酸盐(1/1)','盐酸甲胺','methanamine hydrochloride']],
    ['NCCN.Cl.Cl',['乙-1,2-二胺盐酸盐(1/2)','二盐酸乙二胺','乙二胺二盐酸盐','ethane-1,2-diamine dihydrochloride']],
    ['NC1=CC=CC=C1.Cl',['盐酸苯胺','苯胺盐酸盐','aniline hydrochloride']],
    ['NC(=N)N.Cl',['盐酸胍','胍盐酸盐','guanidine hydrochloride']],
    ['Cl.CC(C)N',['异丙胺盐酸盐','盐酸异丙胺','propan-2-amine hydrochloride']],
    ['CP(C)C.Cl',['trimethylphosphine hydrochloride']],
    ['CCOC(=O)CCC(=O)O',['ethyl hydrogen butanedioate']],
    ['CCOC(=O)C(C)CC(=O)O',['1-ethyl hydrogen 2-methylbutanedioate','2-甲基丁二酸氢-1-乙酯']],
    ['CCOC(=O)CC(C)C(=O)O',['4-ethyl hydrogen 2-methylbutanedioate','2-甲基丁二酸氢-4-乙酯']],
    ['CCOC(=S)CCCCC',['O-ethyl hexanethioate','己硫代酸-O-乙酯']],
    ['CCSC(=O)CCCCC',['S-ethyl hexanethioate','己硫代酸-S-乙酯']],
    ['[Na+].CSC(=O)CC([O-])=S',['sodium 3-(methylsulfanyl)-3-oxopropanethioate']]
  ])for(const n of names){
    const result=await parse(n);
    assert.ok(result.smiles&&!result.ambiguous,n);
    assert.equal(rt.canonical(result.smiles),rt.canonical(ref),n);
  }
  for(const n of ['盐酸甲胺一水合物','甲胺盐酸盐一水合物','methanamine hydrochloride monohydrate'])
    assert.deepEqual((await parse(n)).formulaField,['OPENDRAW_SOLVATE','water 1'],n);
  for(const n of ['乙酸甲酯盐酸盐','甲胺盐酸盐(1/2)','盐酸吡咯','甲烷盐酸盐(1/1)','methane hydrochloride',
      'acetamide hydrochloride','methylamine dihydrochloride','ethane-1,2-diamine trihydrochloride',
      'methyl acetate hydrochloride','sodium (2S)-2,3-dihydroxybutanoate hydrochloride',
      'ethyl hydrogen 2-methylbutanedioate','2-甲基丁二酸氢乙酯','ethyl methyl 2-methylbutanedioate',
      'methyl (2R,3S)-2,3-dihydroxybutanethioate','ethyl hexanethioate','己硫代酸乙酯',
      'methyl benzenecarboselenoate','methyl 2,3-dihydroxybutanethioate monohydrate'])
    assert.ok(!(await parse(n)).smiles,n);
}

{
  for(const d of ['1R*,2S','1RS,2S','1R,2S*','1R,2SR']){
    const n='(cis,'+d+')-1-bromo-2-fluorocyclopentane';
    assert.ok(!(await parse(n)).smiles,n);
  }
  for(const d of ['1R,2S','1R*,2S*','1RS,2SR']){
    const n='(cis,'+d+')-1-bromo-2-fluorocyclopentane';
    assert.ok((await parse(n)).smiles,n);
  }
}

{
  // Hydrogen halides are separate components. Preserve the neutral
  // N–N/N–O graph, isotope labels and any assigned carbon stereochemistry.
  for(const [ref,words] of [
    ['Cl.N(N)[C@H](C(=O)O)Cc1ccccc1',['(2S)-2-hydrazinyl-3-phenylpropanoic acid hydrochloride']],
    ['Cl.N(N)C1=NN=CC2=CC=CC=C12',['1-hydrazinylphthalazine hydrochloride']],
    ['Cl.c1ccccc1[15NH][15NH2]',['phenyl(15N2)hydrazine hydrochloride']],
    ['Cl.NNc1ccccc1',['苯肼盐酸盐','盐酸苯肼','phenylhydrazine hydrochloride']],
    ['Br.NNC',['甲肼氢溴酸盐','methylhydrazine hydrobromide']],
    ['Br.CON',['甲氧胺氢溴酸盐','methoxyamine hydrobromide']],
    ['Cl.CN(C)C',['盐酸三甲胺','三甲胺盐酸盐','三甲胺盐酸盐(1:1)','trimethylamine hydrochloride']],
    ['Cl.NN.Cl',['hydrazine dihydrochloride']],
    ['Cl.ON',['hydroxylamine hydrochloride']]
  ])for(const n of words){
    const result=await parse(n);
    assert.ok(result.smiles&&!result.ambiguous,n);
    assert.equal(rt.canonical(result.smiles),rt.canonical(ref),n);
  }
  for(const n of ['三甲胺二盐酸盐','甲氧胺二盐酸盐','甲肼三氢溴酸盐','methoxyamine dihydrochloride',
      'methylhydrazine trihydrochloride','hydrazine trihydrochloride','azobenzene hydrochloride',
      'N-methoxy-N-methylacetamide hydrochloride','nitrobenzene hydrochloride'])
    assert.ok(!(await parse(n)).smiles,n);
  // The fully assigned ring belongs to the alcohol. Only the acid
  // ring needs a face calculation; flipping both alcohol atoms is valid.
  for(const mode of ['rel','rac'])for(const hand of ['1S','1R'])for(const side of ['cis','trans']){
    const suffix='] ('+hand+')-'+side+'-2-methylcyclohexanecarboxylate';
    const whole=await parse('['+mode+'-(1R,2S)-2-methylcyclohexyl'+suffix);
    const pair=await parse('['+mode+'-(1R)-cis-2-methylcyclohexyl'+suffix);
    assert.ok(whole.smiles&&pair.smiles&&!whole.ambiguous&&!pair.ambiguous,suffix);
    assert.equal(whole.smiles,pair.smiles,suffix);
    assert.match(whole.smiles,mode==='rel'?/\|o1:\d+,\d+\|$/:/\|&1:\d+,\d+\|$/);
  }
}

{
  // A reagent alias must not consume part of a longer systematic name.
  // Check both positional isomers and the ChEBI 18853 round trip.
  for(const [word,ref]of [
    ['甲肼','CNN'],['甲基肼','CNN'],['甲氧基胺','CON'],['三甲胺','CN(C)C'],
    ['N-甲基甲氧基胺','CNOC'],['N-甲基甲氧胺','CNOC'],['N,N-二甲基甲氧基胺','CON(C)C'],
    ['1,1-二甲基肼','CN(C)N'],['1,2-二甲基肼','CNNC'],['苯甲基肼','NNCC1=CC=CC=C1'],
    ['1,1-二甲基肼盐酸盐','CN(C)N.Cl'],['1,2-二甲基肼盐酸盐','CNNC.Cl']
  ]){
    const r=await parse(word);
    assert.ok(r.smiles&&!r.ambiguous,word);
    assert.equal(rt.canonical(r.smiles),rt.canonical(ref),word);
  }
  assert.ok(!(await parse('二甲基肼')).smiles);
}

{
  // CCS 2017 §6.2, p. 185. In the first two parent chains the
  // iminium locant does not distinguish positions. Keep N and C apart.
  for(const [s,z] of [
    ['CC=[NH+]c1ccccc1.[Br-]','溴化-N-苯基乙烷亚铵'],
    ['C=[NH2+].[Cl-]','氯化甲烷亚铵'],
    ['CC=[NH2+].[I-]','碘化乙烷亚铵'],
    ['C=[NH+]C.[Cl-]','氯化-N-甲基甲烷亚铵']
  ]){
    assert.equal(rt.name(s,'zh').name,z,s);
    for(const word of [z,z.replace('烷亚铵','烷-1-亚铵'),rt.name(s,'en').name]){
      const r=await parse(word);
      assert.ok(r.smiles&&!r.ambiguous,word);
      assert.equal(rt.canonical(r.smiles),rt.canonical(s),word);
    }
  }
  for(const [base,ref]of [
    ['甲氧胺','CON'],['N-甲基甲氧基胺','CNOC'],['N,N-二甲基甲氧胺','CON(C)C'],
    ['N-甲基羟胺','CNO'],['N,N-二甲基羟胺','CN(C)O'],
    ['1,1-二甲基肼','CN(C)N'],['1,2-二甲基肼','CNNC'],['苯甲基肼','NNCC1=CC=CC=C1'],
    ['1,1-二苯基肼','NN(c1ccccc1)c1ccccc1'],['苯基肼','NNc1ccccc1']
  ]){
    for(const suffix of ['盐酸盐一水合物','盐酸盐(1/1)一水合物','盐酸盐·H₂O']){
      const word=base+suffix,r=await parse(word);
      assert.ok(r.smiles&&!r.ambiguous,word);
      assert.equal(rt.canonical(r.smiles),rt.canonical(ref+'.Cl.O'),word);
      assert.deepEqual(r.formulaField,['OPENDRAW_SOLVATE','water 1'],word);
    }
  }
  for(const s of ['CNNC.Cl.Cl','CNOC.Cl','NNc1ccccc1.Br','CON.Cl'])for(const lang of ['zh','en']){
    const name=rt.name(s,lang).name;
    assert.ok(name,s);
    assert.equal(rt.canonical((await parse(name)).smiles),rt.canonical(s),name);
  }
  for(const word of ['溴化-N-苯基丙烷亚铵','溴化-N-苯基乙烷-3-亚铵','氯化-N,N,N-三甲基乙烷亚铵',
    '二溴化-N-苯基乙烷亚铵','1,1-二甲基肼三盐酸盐一水合物','甲氧胺二盐酸盐一水合物',
    'N-methoxy-N-methylacetamide hydrochloride monohydrate','hydrazine trihydrochloride monohydrate'])
    assert.ok(!(await parse(word)).smiles,word);
  for(const order of ['RS','SR']){
    const base='-4-氟-1,3,2-二氧硫杂环戊烷-2-氧化物';
    assert.match((await parse('(4'+order+')'+base)).smiles,/\|&1:1\|$/);
    for(const sep of [' ','\u00a0','\u3000','\t']){
      const word='(4'+order[0]+sep+order[1]+')'+base;
      assert.ok(!(await parse(word)).smiles,word);
    }
  }
}
