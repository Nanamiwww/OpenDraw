// A public SI structure and a different, oxygen-free input found in an
// independently sampled NMRexp record. Do not merge the two graphs.
// doi:10.1021/acs.orglett.5c00682.s001, page S23, diagram of compound 5.
// CCS 2017, p. 284: lone pair last, including in the sulfoxide control.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {readName} from '../frontend/dist/js/opsin.js';
import {stereoTags} from '../frontend/dist/js/rdkit.js';
import {checkedPyramidalName} from '../frontend/dist/js/stereo-build.js';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {namingInputGroup,namingGroups} from '../frontend/dist/js/namer.js';

const rt=await createRuntime();
const bytes=async f=>readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url));
const graph=mol=>{const d=new Doc();addMolToDoc(d,mol,{});return d;};
const nameOf=(doc,lang)=>{
  const inp=namingInputGroup(doc,namingGroups(doc,[...doc.atoms.keys()])[0]);
  assert.ok(inp.input,inp.reason);return rt.nameStructure(inp.input,lang).name;
};
let count=0;
for(const [source,zh,en] of [
  ['c1ccc([P@@]2CCCCc3ccccc32)cc1','(R)-1-苯基-2,3,4,5-四氢-1H-1-苯并磷杂环庚熳','(1R)-1-phenyl-2,3,4,5-tetrahydro-1H-1-benzophosphepine'],
  ['c1ccc([P@@]2CCCOc3ccccc32)cc1','(R)-5-苯基-2,3,4,5-四氢-1,5-苯并氧磷杂环庚熳','(5R)-5-phenyl-2,3,4,5-tetrahydro-1,5-benzoxaphosphepine']
]){
  for(const label of ['R','S'])for(const lang of ['zh','en']){
    const n=(lang==='zh'?zh:en).replace('R',label);
    const smiles=label==='R'?source:source.replace('@@','@');
    const result=await readName(n,bytes);
    assert.ok(!result.ambiguous&&result.smiles,n);
    assert.equal(rt.canonical(result.smiles),rt.canonical(smiles),n);
    const doc=graph(smilesToMol(result.smiles));
    for(const next of [doc,Doc.fromJSON(doc.toJSON()),graph(parseMolfile(makeSdf(doc,undefined,{version:'V3000'})))]){
      assert.equal(nameOf(next,lang),n);count++;
    }
  }
}
for(const name of ['(R)-ethyl(methyl)phenylphosphane','(R)-ethyl(methyl)phenylphosphine oxide',
    '(R)-methyl phenyl sulfoxide','(R)-bromochlorofluoroarsane','(R)-methyl phenyl selenoxide',
    '(R)-bromochlorofluoromethane','(R)-1-methyl-1,2,3,4-tetrahydrophosphinoline']){
  const pair=[];
  for(const v of ['R','S']){
    const z=await readName(name.replace('R',v),bytes);
    assert.equal(stereoTags(z.smiles).atoms[0][1],'('+v+')',name);
    pair.push(rt.canonical(z.smiles));count++;
  }
  assert.notEqual(pair[0],pair[1]);
}
// Carbon and P occur in the opposite order in the SMILES and the locants.
for(const a of ['R','S'])for(const b of ['R','S']){
  const n='(1'+a+',2'+b+')-2-methyl-1-phenyl-2,3,4,5-tetrahydro-1H-1-benzophosphepine';
  const v=await readName(n,bytes);
  assert.equal(rt.canonical(v.smiles),rt.canonical('C[C'+(b==='R'?'@':'@@')+'H]1[P'+
    (a==='R'?'@@':'@')+'](C2=C(CCC1)C=CC=C2)C2=CC=CC=C2'),n);count++;
}
assert.equal(await checkedPyramidalName('(1R,2S)-x','C[C@H](Br)[P@](C)F',()=>null),null);
assert.equal(await checkedPyramidalName('(1R,2S)-x','C[C@H](Br)[P@](C)F',()=>'C[C@@H](Br)[P@](C)Cl'),null);
assert.equal(await checkedPyramidalName('(S)-x','C[P@](C)C',()=>null),null);
console.log('Pyramidal centres:',count,'name / structure / drawing / SDF checks, plus 3 negative controls.');
