// Documents written before rule 22. Verify that the alert depends on
// the actual old text, chemical graph and generated status. Never rewrite
// captions in the document on import.
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {nameSrc,nameStale} from '../frontend/dist/js/identity.js';
const rt=await createRuntime();
const cases=[
 ['OCC1CCCO1','(氧杂环戊-2-基)甲醇'],
 ['CC1(C)OB(OC1(C)C)c1ccc(N)cc1','4-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊-2-基)苯胺'],
 ['CC1(C)OB(OC1(C)C)c1ccc(N)cc1','4-(4,4,5,5-四甲基-1,3,2-二氧杂硼杂环戊烷-2-基)苯胺'],
 ['OC(=O)C(S)CS',null,'2,3-disulfanylpropanoic acid'],
 ['OC(=O)CSS',null,'disulfanylacetic acid',true],
 ['[NH3+][C@@H](CCCC[NH3+])C([O-])=O',null,'(2S)-2,6-diazaniumylhexanoate'],
 ['O=C(O)C(=O)C[PH](=O)O','3-(羟基膦酰基)-2-氧亚基丙酸','3-(hydroxyphosphoryl)-2-oxopropanoic acid'],
 ['O=C(O)C(O)C(C[PH](=O)O)C(=O)O','2-羟基-3-[(羟基膦酰基)甲基]丁二酸','2-hydroxy-3-[(hydroxyphosphoryl)methyl]butanedioic acid'],
 ['[2H]OC(=O)C([2H])([2H])N([2H])[2H]','(²H₂)氨基(²H₃)乙酸','(²H₂)amino(²H₃)acetic acid'],
 ['CNC(=O)Oc1cccc(N=CN(C)C)c1','N-甲基氨基甲酸(3-{[(二甲基氨基)甲基]氨基}苯基)酯','3-{[(dimethylamino)methyl]amino}phenyl methylcarbamate'],
 ['O=C1CN(N=Cc2ccc(-c3ccc([N+](=O)[O-])cc3)o2)C(=O)N1',
  '1-({[5-(4-硝基苯基)呋喃-2-基]甲基}氨基)咪唑烷-2,4-二酮',
  '1-({[5-(4-nitrophenyl)furan-2-yl]methyl}amino)imidazolidine-2,4-dione'],
 ['O=C1CN(N=CC)C(=O)N1','1-(乙氨基)咪唑烷-2,4-二酮','1-(ethylamino)imidazolidine-2,4-dione'],
 ['O=C1CN(N=C(C)C)C(=O)N1','1-[(丙-2-基)氨基]咪唑烷-2,4-二酮','1-[(propan-2-yl)amino]imidazolidine-2,4-dione'],
 ['O=C1N(N=C2CCOCC2)CCC1','1-[(氧杂环己-4-基)氨基]吡咯烷-2-酮','1-[(oxan-4-yl)amino]pyrrolidin-2-one'],
 ['O=C(O)C(=O)C(C)C(=O)O','甲基(氧亚基)丁二酸','methyl(oxo)butanedioic acid'],
 ['CC(C)[C@H](C(=O)O)C(=O)C(=O)O','(S)-氧亚基(丙-2-基)丁二酸','(3S)-oxo(propan-2-yl)butanedioic acid'],
 ['c1ccc([I+]c2ccccc2)cc1','二苯基碘鎓'],
 ['[O-]c1ccccc1[O-]','苯-1,2-二酚根离子'],
 ['O=C1CN(NCC)C(=O)N1','1-(乙氨基)咪唑烷-2,4-二酮','1-(ethylamino)imidazolidine-2,4-dione',true],
 ['CC12C=CC=C2CCC=C1','3a-甲基-6,7-二氢-3aH-茚','3a-methyl-6,7-dihydro-3aH-indene',true]
];
let checks=0;
for(const [s,zh,en,unchanged] of cases)for(const [lang,word] of [['zh',zh],['en',en]]){
  if(!word)continue;
  const d=new Doc();addMolToDoc(d,smilesToMol(s));
  const atoms=[...d.atoms.keys()],src=nameSrc(d,atoms);
  const now=rt.name(s,lang).name;
  assert.ok(now);
  assert.equal(now===word,!!unchanged,s);
  for(const [str,ver,stale] of [[word,21,unchanged?null:'rules'],[word,0,null],[word+' A',21,null],[now,22,null],[now,21,null]]){
    const t=d.addText(0,10,str,ver?{gen:{lang,ver,eng:'OpenDraw 1.0.44',atoms,src}}:{});
    const reopen=Doc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
    const saved=reopen.texts.get(t.id);
    assert.equal(nameStale(reopen,saved),stale,s+' '+str);
    assert.equal(saved.text,str);
    checks++;
  }
}
// The same repeated numerals can also mean one longer chain. Match
// the generated grouping exactly, with the pre-22 long-chain suffix.
const trialkyl='N(CCCCCCCCCCCC)(CCCCCCCCCCCC)CCCCCCCCCCCC';
const diester='CCCCCCCCCCCC(=O)OCCOC(=O)CCCCCCCCCCC';
let groupingChecks=0;
for(const [s,label,stale] of [
  [trialkyl,'N,N-二十二基十二-1-胺','rules'],
  [trialkyl,'N,N-二(十二基)十二-1-胺',null],
  [trialkyl,'N,N-二(十二烷基)十二烷-1-胺',null],
  [trialkyl,'N,N-二十三基十二-1-胺',null],
  ['CCCCCCCCCCCCCCCCCCCCCCN','二十二-1-胺',null],
  [diester,'乙-1,2-二醇二十二酸酯','rules'],
  [diester,'乙-1,2-二醇二(十二酸)酯',null],
  [diester,'乙-1,2-二醇二十二烷酸酯','rules']
]){
  const doc=new Doc();addMolToDoc(doc,smilesToMol(s));
  const atoms=[...doc.atoms.keys()],src=nameSrc(doc,atoms);
  const t=doc.addText(0,10,label,{gen:{atoms,src,lang:'zh',ver:4,eng:'OpenDraw 1.0.24'}});
  assert.equal(nameStale(doc,t),stale,label);
  assert.equal(t.text,label);groupingChecks++;
}
console.log({cases:cases.length,checks,groupingChecks});
