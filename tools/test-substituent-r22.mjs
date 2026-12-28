// CCS 2017 pp. 29, 44, 152, 192, 206, 240, 284. These are derived
// control examples, not examples copied from the reference book.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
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
 ['CCS(=NC(=O)c1ccccc1)c1ccccc1','N-[乙基(苯基)-λ⁴-硫烷亚基]苯甲酰胺'],
 ['C[S@](CC)=NC(C)=O','N-[(R)-乙基(甲基)-λ⁴-硫烷亚基]乙酰胺'],
 ['C[S@@](CC)=NC(C)=O','N-[(S)-乙基(甲基)-λ⁴-硫烷亚基]乙酰胺'],
 ['O=C(O)CC(=O)N=S(C)C','3-[(二甲基-λ⁴-硫烷亚基)氨基]-3-氧亚基丙酸'],
 ['CCOC(=O)c1ccc(C(=O)N=S(C)CC)cc1','4-{N-[乙基(甲基)-λ⁴-硫烷亚基]氨基羰基}苯甲酸乙酯'],
 ['C[C@H](F)C(=O)N=[S@@](C)c1ccccc1','(2S)-2-氟-N-[(S)-甲基(苯基)-λ⁴-硫烷亚基]丙酰胺'],
 ['CCOC(=O)c1ccc([S@](C)=NC(=O)c2ccccc2)cc1','4-{(S)-[(苯甲酰基)氨亚基](甲基)-λ⁴-硫烷基}苯甲酸乙酯'],
 ['N1(-N2CCCCC2)CCCCC1','1,1′-联哌啶'],
 ['N1(-N2CCOCC2)CCCCC1','4-(哌啶-1-基)吗啉'],
 ['n1(-n2cccc2)cccc1','1,1′-联吡咯'],
 ['CC(C)(C)[S@@](=O)/N=C/c1ccccc1','(R)-N-[(E)-苯甲亚基]-2-甲基丙-2-亚磺酰胺'],
 ['CC(C)(C)[S@@](=O)/N=C\\c1ccccc1','(R)-N-[(Z)-苯甲亚基]-2-甲基丙-2-亚磺酰胺'],
 ['CS(=O)(=O)/N=C/c1ccccc1','N-[(E)-苯甲亚基]甲磺酰胺'],
 ['CS(=O)(=O)/N=C\\c1ccccc1','N-[(Z)-苯甲亚基]甲磺酰胺'],
 // Literature-panel regression, including two geometries on one branch.
 ['c1ccc2c(c1)c1ccncc1n2-n1c2ccccc2c2ccncc21','9,9′-联吡啶并[3,4-b]吲哚'],
 ['COc1ccc(S(=O)(=O)/N=C/C=C2/Cc3c([nH]c4ccccc34)[C@@H]3CC=CCN23)cc1','N-{(1E,2Z)-[(12bS)-1,7,12,12b-四氢吲哚并[2,3-a]喹嗪-6(4H)-亚基]乙亚基}-4-甲氧基苯-1-磺酰胺'],
 ['CCOC(=O)C1CCN(S(=NC(=O)c2ccccc2)c2ccc(C)cc2)CC1','1-{[(苯甲酰基)氨亚基](4-甲基苯基)-λ⁴-硫烷基}哌啶-4-甲酸乙酯'],
 ['Cc1ccc(S(=O)(=O)N=C2c3ccccc3O[C@]23[C@H](c2ccc4ccccc4c2)[C@H]3C(F)(F)F)cc1','4-甲基-N-[(2S,2′S,3′R)-2′-(萘-2-基)-3′-(三氟甲基)-3H-螺[1-苯并呋喃-2,1′-环丙烷]-3-亚基]苯-1-磺酰胺'],
 ['CC(C)(C)OC(=O)/C(=C\\C[Se]c1ccccc1)[Se]c1ccccc1','(E)-2,4-二(苯硒基)丁-2-烯酸叔丁酯'],
 ['CC(C)(C)OC(=O)/C(=C/C[Se]c1ccccc1)[Se]c1ccccc1','(Z)-2,4-二(苯硒基)丁-2-烯酸叔丁酯']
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
const reject=['CS(C)=N','C=S(C)C','CS(C)=NCC','COC(=O)N=S(C)C','S1(=NC(C)=O)CCCC1','CCS(=NC(C)=O)OCC'];
for(const s of reject)for(const lang of ['zh','en']){
  const r=rt.name(s,lang);assert.ok(!r.ok&&!r.name&&r.reason,s);
}
console.log('Heteroatom substituents:',reads,'name and structure checks,',drawings,'drawing / save / SDF checks with reordering,',reject.length,'negative graphs.');
