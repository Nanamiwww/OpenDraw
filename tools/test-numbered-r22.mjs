// Distinguish site swaps and real stereochemical changes, not just formulae.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {readName} from '../frontend/dist/js/opsin.js';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {namingInputGroup,namingGroups} from '../frontend/dist/js/namer.js';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
const rt=await createRuntime();
const read=n=>readName(n,async f=>readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const pos=[
 // L0252a in the second public panel. The two 5s label the alcohol,
 // not the benzoate. Their geminal substitution is legitimate.
 ['5-methyl-3-(4-methylbenzene-1-sulfonyl)-1-(4-methylphenyl)-2,3-diazaspiro[5.5]undec-1-en-5-yl 2-iodobenzoate',
  'Cc1ccc(C2=NN(S(=O)(=O)c3ccc(C)cc3)CC(C)(OC(=O)c3ccccc3I)C23CCCCC3)cc1'],
 ['(1r,4r)-环己-1,4-二醇','O[C@H]1CC[C@H](O)CC1'],
 ['(1s,4s)-环己-1,4-二醇','O[C@H]1CC[C@@H](O)CC1'],
 ['(1r,4r)-4-chloro-4-methylcyclohexan-1-ol','O[C@H]1CC[C@](C)(Cl)CC1'],
 ['(1s,4s)-4-chloro-4-methylcyclohexan-1-ol','O[C@H]1CC[C@@](C)(Cl)CC1'],
 ['1,1-二甲基环己烷','CC1(C)CCCCC1'],
 ['1-(1,1-二氟乙基)-4-甲基苯','CC(F)(F)c1ccc(C)cc1'],
 ['4,4′-二溴-1,1′-联苯','Brc1ccc(-c2ccc(Br)cc2)cc1'],
 ['2,2-dimethyl-1,2-dihydropyridine','CC1(NC=CC=C1)C'],
 ['N,N-dimethylaniline','CN(C)c1ccccc1'],
 ['4-溴苯-1,2-二甲酸-1-乙-2-甲酯','CCOC(=O)c1ccc(Br)cc1C(=O)OC'],
 ['4-溴苯-1,2-二甲酸-2-乙-1-甲酯','COC(=O)c1ccc(Br)cc1C(=O)OCC'],
 ['甲基硫代膦酸-O-乙-S-甲酯','CP(=O)(OCC)SC'],
 ['甲基硫代膦酸-S-乙-O-甲酯','CP(=O)(SCC)OC'],
 ['N-甲基氨基替磷酸二乙酯','CNP(=O)(OCC)OCC'],
 ['氯替磷酸二甲酯','ClP(=O)(OC)OC'],
 ['膦酸乙酯根离子','CCO[PH](=O)[O-]'],
 ['二乙基二硒醚','CC[Se][Se]CC'],
 ['二十二氟癸烷','F'+'C(F)(F)'.repeat(10)+'F'],
 ['乙二酸十八烷基(丙-2-烯-1-基)酯','C=CCOC(=O)C(=O)O'+'C'.repeat(18)]
];
for(const [n,s] of pos){
  const r=await read(n);
  assert(r.smiles&&!r.ambiguous,n);
  assert.equal(rt.canonical(r.smiles),rt.canonical(s),n);
}
const invalid=[
 '1,1-二氯苯','1,1-二甲基萘','1,1-diphenylbenzene','1-aminoaniline',
 '1-bromo-1-chlorobenzene','1-methylbenzoic acid','2,2-dimethylpyridine',
 '4,4-dibromobiphenyl','(1s,4s)-2,5-dimethylcyclohexane','(1s,4r)-cyclohexane-1,4-diol',
 '(1r,1r)-cyclohexane-1,4-diol','(1S,4S)-cyclohexane-1,4-diol',
 '(1r,4r)-cyclohexane-1,3-diol','(1S)-butan-2-ol',
 '4-溴苯-1,2-二甲酸乙甲酯','吡啶-2,4-二甲酸乙甲酯','甲基硫代膦酸-S-乙-S-甲酯',
 '甲基硫代膦酸甲乙酯','甲基硫代膦酸-O,O-乙酯','甲基硫代膦酸-O-甲酯',
 '3-hydroxypropane-1,2-diyl 1-hexadecanoate 1-[(9Z)-octadec-9-enoate]',
 '3-hydroxypropane-1,2-diyl 1-hexadecanoate 3-[(9Z)-octadec-9-enoate]',
 '3a²,5a¹-二氢芘','3a,3a²-二氢芘-4-醇'
];
for(const n of invalid)assert(!(await read(n)).smiles,n);

// Include a bridgehead N which may be omitted by SMILES canonicalization.
// After insertion, verify the actual stereobonds from the saved drawing.
const cases=new Set('3383 7852 17685 32153 35648 49191 53579 65540 65634 68929 74845 75119 75570 142542 143428 191215 585948'.split(' '));
let checks=0;
const docOf=mol=>{const d=new Doc();addMolToDoc(d,mol,{});return d;};
for(const [id,s] of JSON.parse(readFileSync(new URL('./rule22/chebi-258.json',import.meta.url)))){
  if(!cases.delete(id))continue;
  for(const language of ['zh','en']){
    const n=namePreparedStructure(rt.input(s),language).name;
    assert(n,id);
    const result=await read(n);
    assert(result.smiles&&!result.ambiguous,n);
    assert.equal(rt.canonical(result.smiles),rt.canonical(s),n);
    const doc=docOf(smilesToMol(result.smiles));
    for(const again of [Doc.fromJSON(JSON.parse(JSON.stringify(doc.toJSON()))),
      docOf(parseMolfile(makeSdf(doc,undefined,{version:'V3000'})))]){
      const groups=namingGroups(again,[...again.atoms.keys()]);
      assert.equal(groups.length,1,n);
      const rec=namingInputGroup(again,groups[0]);
      const current=namePreparedStructure(rec,language);
      assert.equal(current.name,n,id+' '+(current.reason||language));checks++;
    }
  }
}
assert.equal(cases.size,0);
console.log({explicit:pos.length,rejected:invalid.length,reopened:checks});
