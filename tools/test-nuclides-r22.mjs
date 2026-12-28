// Explicit nuclide placements on the same backbones. A reversal must
// reproduce the same isomeric graph, not merely the same sum formula.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {readName} from '../frontend/dist/js/opsin.js';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {Doc} from '../frontend/dist/js/model.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {docToMolfile,smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {namingGroups,namingInputGroup} from '../frontend/dist/js/namer.js';
import {nameSrc,nameStale} from '../frontend/dist/js/identity.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {mappedDepictionIdentity} from '../frontend/dist/js/rdkit.js';
const rt=await createRuntime(),bytes=async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const docOf=mol=>{const d=new Doc();addMolToDoc(d,mol);return d;};
const prepared=d=>namingInputGroup(d,namingGroups(d,[...d.atoms.keys()])[0]);
const canon=s=>rt.canonical(s);
const ascii=s=>s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).replace(/[₀-₉]/g,c=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(c));
const samples=[
  '[13CH3][13C](=[18O])[18OH]',
  '[15NH2][13CH2][13C](=[18O])O',
  '[15NH2][13C@@H]([13CH3])[13C](=O)O',
  '[13CH3][13CH2][18OH]',
  '[2H][13C]([2H])([2H])[13C](=[18O])O',
  '[2H]OC(=O)[13C]([2H])([2H])[15N]([2H])[2H]',
  '[2H]O[13C](=[18O])[13C]([2H])([2H])[15N]([2H])[2H]',
  '[18O]=[13C]([18OH])c1cc([2H])ccc1[15NH2]',
  '[13cH]1[13cH][13cH][13cH][13cH][13cH]1',
  '[2H]c1c([2H])c([2H])c([2H])c([2H])c1[2H]',
  '[15N]1([13CH3])C(=O)c2ccccc2C1=O',
  '[13CH3][15N]1C(=[18O])c2ccc3c4c(ccc(c24)C1=O)C(=O)N([13CH3])C3=O',
  '[13CH3]c1ccc([15NH2])cc1',
  '[2H]C([2H])([2H])c1ccc(Br)cc1',
  '[18O]=[13C]1[15NH]CC1',
  '[13CH3][13C]#[15N]',
  'CC(=[18O])C(=[18O])C',
  'CC(=[18O])C(=[17O])C',
  'CC(=[18O])C(=O)C',
  '[18OH]CC[18OH]',
  '[18OH]CCO',
  '[18OH]CC[17OH]',
  '[15NH2]CC[15NH2]',
  '[15NH2]CCN',
  '[15NH2]c1ccc(N)cc1',
  '[15NH2]c1ccc([15NH2])cc1',
  '[18O]=C1C=CC(=O)C=C1',
  '[18O]=C1C=CC(=[18O])C=C1',
  '[13CH3][15N]1C(=[18O])c2ccc3c4c(ccc(c24)C1=[18O])C(=[18O])N([13CH3])C3=[18O]',
  '[2H]OC1CCC(O)CC1',
  '[2H]OCCO[2H]',
  '[18OH]c1ccc(O)cc1',
  '[13C]1(=[18O])[15NH]CC(=[18O])N1',
  'O=C([18OH])c1ccccc1','[18O]=C(O)c1ccccc1'
];
for(const n of [2,3,4,5,6,7,8,9,10]){
  const alkyl='C'.repeat(n);
  for(const [x,y] of [['[18OH]','O'],['[18OH]','[18OH]'],['[17OH]','[18OH]'],['[15NH2]','N'],['[15NH2]','[15NH2]'],
    ['[2H]O','O[2H]'],['[2H]O','O']])samples.push(x+alkyl+y);
  for(const [x,y] of [['[18O]','O'],['[17O]','[18O]'],['[18O]','[18O]'],['[34S]','S'],['[34S]','[34S]']])
    samples.push('CC(='+x+')'+'C'.repeat(n-2)+'C(='+y+')C');
}
for(const oh of ['O','[18OH]','[2H]O','[2H][18O]','[3H]O','[3H][18O]']){
  for(const co of ['O','[18O]','[17O]'])for(const c of ['C','[13C]']){
    for(const tail of ['C','[13CH3]','C([2H])([2H])[2H]','[13CH2][15NH2]','[13C]([2H])([2H])[15N]([2H])[2H]']){
      if(oh==='O'&&co==='O'&&c==='C'&&tail==='C')continue;
      samples.push(oh+c+'(='+co+')'+tail);
    }
  }
}
const errors=[],seen=new Set(),traces=new Map();
let permutations=0,read=0,files=0,markers=0;
for(const s of samples){
  const key=canon(s);if(seen.has(key))continue;seen.add(key);
  const d=docOf(smilesToMol(s)),p=prepared(d);
  const copy=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
  const inputs=[p,prepared(copy)];
  for(const version of ['V2000','V3000']){
    const out=docToMolfile(copy,null,{version}).molblock;
    assert(out.includes(version));
    assert.equal(canon(JSON.parse(mappedDepictionIdentity(out)).smiles),key,s+' '+version);
    inputs.push(prepared(docOf(parseMolfile(out))));files++;
  }
  for(const seed of [24,239])inputs.push({...p,input:permuteInput(p.input,seed+seen.size)});
  for(const lang of ['zh','en']){
    const n=namePreparedStructure(p,lang);
    if(!n.name){errors.push([s,lang,'missing',n.reason]);continue;}
    for(const input of inputs){
      if(namePreparedStructure(input,lang).name!==n.name){errors.push([s,lang,'roundtrip',n.name]);break;}
    }
    permutations+=2;
    for(const text of new Set([n.name,ascii(n.name)])){
      if(traces.has(text))assert.equal(traces.get(text),key,text);
      traces.set(text,key);
      const r=await readName(text,bytes);read++;
      if(!r.smiles||r.ambiguous||canon(r.smiles)!==key)errors.push([s,lang,text,r.smiles||'',!!r.ambiguous]);
    }
  }
}
for(const [s,old,ok] of [
  ['[2H]OC(=[18O])C([2H])([2H])[2H]','(²H₄,¹⁸O)乙酸','(O,2,2,2-²H₄,¹⁸O)乙酸'],
  ['[2H][18O]C(=O)C([2H])([2H])[2H]','(²H₄,¹⁸O)acetic acid','(¹⁸O,2,2,2-²H₄,¹⁸O)acetic acid'],
  ['N12N=COC3=C1C=C(C=C3)CC2','1,7-乙桥4,1,2-苯并氧二氮杂环己熳','1,7-乙桥[4,1,2]苯并氧二氮杂环己熳']
]){
  const doc=docOf(smilesToMol(s)),atoms=[...doc.atoms.keys()],src=nameSrc(doc,atoms);
  const lang=/\p{Script=Han}/u.test(old)?'zh':'en';
  assert.equal(namePreparedStructure(prepared(doc),lang).name,ok);
  for(const ver of [21,22]){
    for(const text of [old,ok]){
      const t=doc.addText(0,10,text,{gen:{lang,ver,eng:'OpenDraw 1.0.44',atoms,src}});
      assert.equal(nameStale(doc,t),text===ok?null:'rules',text+' v'+ver);markers++;
      assert.equal(t.text,text);
    }
  }
}
for(const text of ['(²H₄,¹⁸O)乙酸','(2H4,18O)acetic acid','(¹⁸O)acetic acid','(¹⁸O)乙酸',
  '(羟基-¹⁸O)乙烷','(carbonyl-18O)benzene','(hydroxy-18O3)acetic acid','(羰基-¹⁸O₃)乙酸',
  '(hydroxy-18O98)acetic acid','(O,2,2-²H₄,¹⁸O)乙酸']){
  const r=await readName(text,bytes);
  if(r.smiles&&!r.ambiguous)errors.push(['rejection',text,r.smiles]);
}
// Functional locants identify a position, not a second functional
// group. Include one stereocentre and the equivalent systematic spelling.
const sites=[
  ['(carboxyl-13C)benzoic acid','O=[13C](O)c1ccccc1'],
  ['benzene(13C)carboxylic acid','O=[13C](O)c1ccccc1'],
  ['4-methyl(carboxyl-13C)benzoic acid','Cc1ccc([13C](O)=O)cc1'],
  ['4-甲基(羧基-¹³C)苯甲酸','Cc1ccc([13C](O)=O)cc1'],
  ['(羧基-¹³C)乙酸','C[13C](=O)O'],
  ['(cyano-13C)benzonitrile','N#[13C]c1ccccc1'],
  ['(氰基-¹⁵N)苯甲腈','[15N]#Cc1ccccc1'],
  ['(carbonyl-14C)acetone','C[14C](C)=O'],
  ['(S)-(carboxyl-13C)lactic acid','C[C@H](O)[13C](O)=O'],
  ['1-phenyl(15N2)hydrazin-1-ium chloride','[Cl-].c1ccccc1[15NH2+][15NH2]']
];
for(const [text,reference] of sites){
  const r=await readName(text,bytes);
  if(!r.smiles||r.ambiguous||canon(r.smiles)!==canon(reference))errors.push([text,r,reference]);
}
for(const text of ['(carboxyl-13C)phthalic acid','(羧基-¹³C)乙醇','(carboxyl-13C)benzene',
    '(carbonyl-13C)butane-2,3-dione','(cyano-15N)benzene','(cyano-13C)benzene',
    '(2H9)caffeine','phenyl(15N2)hydrazin-1-ium chloride','(羧基-¹⁵N)乙酸']){
  const r=await readName(text,bytes);
  if(r.smiles||!['locants','ambiguous'].includes(r.code))errors.push([text,r]);
}
console.log({unique:seen.size,read,permutations,files,markers,functionalSites:sites.length,errors:errors.length});
for(const error of errors)console.log(JSON.stringify(error));
assert.equal(errors.length,0);
