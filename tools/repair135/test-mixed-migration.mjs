import fs from 'node:fs';
import {createRuntime,permuteInput} from '../naming-major-acceptance/runtime.mjs';
import {Doc} from '../../frontend/dist/js/model.js';
import * as io from '../../frontend/dist/js/io.js';
import * as RDK from '../../frontend/dist/js/rdkit.js';
import {nameSrc,nameStale,nameRuleCheckPending} from '../../frontend/dist/js/identity.js';
import {legacy135MixedEsterIssue} from '../../frontend/dist/js/naming.js';
const rt=await createRuntime(),RD=RDK.rdkit(),checks=[],check=(id,a,e)=>checks.push({id,ok:JSON.stringify(a)===JSON.stringify(e),actual:a,expected:e});
const zh137=JSON.parse(fs.readFileSync(new URL('../repair137/mixed-ester-zh-references.json',import.meta.url))).names;
// IUPAC P-65.6.3.3.3.2, P-14.3.4.4 and P-82.6.1.4: an isotope
// destroys the end-exchange symmetry, so each different acid needs a locant.
const rows=[
{"id": "review-polyester-4", "s": "CC(=O)O[13CH]1C(OC(C)=O)C(OC(C)=O)C(OC(C)=O)C1OC(CC)=O", "old": "(1-¹³C)cyclopentane-1,2,3,4,5-pentayl tetraacetate propanoate", "en": "(1-¹³C)cyclopentane-1,2,3,4,5-pentayl 1,2,3,4-tetraacetate 5-propanoate"},
{"id": "review-polyester-5", "s": "CC(=O)O[13CH]1C(OC(C)=O)C(OC(C)=O)C(OC(C)=O)C(OC(C)=O)C1OC(CC)=O", "old": "(1-¹³C)cyclohexane-1,2,3,4,5,6-hexayl pentaacetate propanoate", "en": "(1-¹³C)cyclohexane-1,2,3,4,5,6-hexayl 1,2,3,4,5-pentaacetate 6-propanoate"},
{"id": "review-polyester-6", "s": "CC(=O)O[13CH]1C(OC(C)=O)C(OC(C)=O)C1OC(CC)=O", "old": "(1-¹³C)cyclobutane-1,2,3,4-tetrayl triacetate propanoate", "en": "(1-¹³C)cyclobutane-1,2,3,4-tetrayl 1,2,3-triacetate 4-propanoate"},
 {id:'C13-acetate-side',s:'CC(=O)O[13CH2]COC(=O)CC',old:'(1-¹³C)ethane-1,2-diyl acetate propanoate',en:'(1-¹³C)ethane-1,2-diyl 1-acetate 2-propanoate'},
 {id:'C13-propanoate-side',s:'CC(=O)OC[13CH2]OC(=O)CC',old:'(2-¹³C)ethane-1,2-diyl acetate propanoate',en:'(2-¹³C)ethane-1,2-diyl 1-acetate 2-propanoate'},
 {id:'symmetric-control',s:'CC(=O)OCCOC(=O)CC',old:'ethane-1,2-diyl acetate propanoate',en:'ethane-1,2-diyl acetate propanoate'},
 // Audit134 input graphs; explicit post-rule adjudication of prime locants.
 {id:'spiro-13C-acetate-side',s:'c1cc2C(=O)OC3(c2cc1)c1[13cH]cc(OC(C)=O)cc1Oc1cc(OC(CC)=O)ccc13',old:'3-oxo(1′-¹³C)-3H-spiro[[2]benzofuran-1,9′-xanthene]-3′,6′-diyl acetate propanoate',en:'3-oxo(1′-¹³C)-3H-spiro[[2]benzofuran-1,9′-xanthene]-3′,6′-diyl 3′-acetate 6′-propanoate'},
 {id:'spiro-13C-propanoate-side',s:'c1cc2C(=O)OC3(c2cc1)c1[13cH]cc(OC(CC)=O)cc1Oc1cc(OC(C)=O)ccc13',old:'3-oxo(8′-¹³C)-3H-spiro[[2]benzofuran-1,9′-xanthene]-3′,6′-diyl acetate propanoate',en:'3-oxo(8′-¹³C)-3H-spiro[[2]benzofuran-1,9′-xanthene]-3′,6′-diyl 3′-acetate 6′-propanoate'},
 {id:'spiro-F-acetate-side',s:'c1cc2C(=O)OC3(c2cc1)c1c(F)cc(OC(C)=O)cc1Oc1cc(OC(CC)=O)ccc13',old:'1′-fluoro-3-oxo-3H-spiro[[2]benzofuran-1,9′-xanthene]-3′,6′-diyl 3′-acetate 6′-propanoate',en:'1′-fluoro-3-oxo-3H-spiro[[2]benzofuran-1,9′-xanthene]-3′,6′-diyl 3′-acetate 6′-propanoate'},
 {id:'spiro-F-propanoate-side',s:'c1cc2C(=O)OC3(c2cc1)c1c(F)cc(OC(CC)=O)cc1Oc1cc(OC(C)=O)ccc13',old:'1′-fluoro-3-oxo-3H-spiro[[2]benzofuran-1,9′-xanthene]-3′,6′-diyl 6′-acetate 3′-propanoate',en:'1′-fluoro-3-oxo-3H-spiro[[2]benzofuran-1,9′-xanthene]-3′,6′-diyl 6′-acetate 3′-propanoate'}
];
for(const row of rows){
 const input=rt.input(row.s).input,first=rt.nameStructure(input,'en');check(row.id+'/name',first.name,row.en);check(row.id+'/exact-old-issue',legacy135MixedEsterIssue(input,'en',row.old),row.old!==row.en);
 for(const lang of ['en','zh']){const initial=rt.nameStructure(input,lang);check(row.id+'/'+lang+'/generated',initial.ok,true);if(lang==='zh')check(row.id+'/zh/explicit-137-reference',initial.name,zh137[row.id]);for(let i=1;i<=32;i++){const next=rt.nameStructure(permuteInput(input,i),lang);check(row.id+'/'+lang+'/permute'+i,{ok:next.ok,name:next.name,reason:next.reason,error:next.error},{ok:initial.ok,name:initial.name,reason:initial.reason,error:initial.error});}}
 for(const [ver,eng] of [[9,'OpenDraw 1.0.30'],[10,'OpenDraw 1.0.31'],[11,'OpenDraw 1.0.32']]){
  const make=()=>{const d=new Doc();io.addMolToDoc(d,io.smilesToMol(row.s),{});const atoms=[...d.atoms.keys()];const t=d.addText(0,80,row.old,{gen:{lang:'en',ver,eng,atoms,src:nameSrc(d,atoms)}});return{d,t};};
  let {d,t}=make();const tag=row.id+'/'+ver,expected=row.old!==row.en?'rules':null,before=JSON.stringify(d.toJSON());check(tag+'/stale',nameStale(d,t),expected);check(tag+'/readonly',JSON.stringify(d.toJSON()),before);
  RDK.setRDKit(null);try{check(tag+'/pending',nameRuleCheckPending(t,d),row.old!==row.en);}finally{RDK.setRDKit(RD);}check(tag+'/ready',nameStale(d,t),expected);
  const reopened=Doc.fromJSON(JSON.parse(before)),loaded=[...reopened.texts.values()][0];check(tag+'/save-reload',nameStale(reopened,loaded),expected);
  for(const change of ['ordinary','manual','different-engine','different-version','correct-current','similar-text']){
   ({d,t}=make());if(change==='ordinary'||change==='manual')delete t.gen;else if(change==='different-engine')t.gen.eng='Other';else if(change==='different-version')t.gen.ver=8;else if(change==='correct-current')t.text=row.en;else t.text+=' (manually edited)';d.touch();check(tag+'/'+change,nameStale(d,t),null);
  }
  if(expected){({d,t}=make());[...d.atoms.values()].find(a=>a.el==='C').iso=14;d.touch();check(tag+'/changed-before-rules',nameStale(d,t),'changed');}
 }
}
const result={basis:'IUPAC P-65.6.3.3.3.2; P-14.3.4.4; P-82.6.1.4. OPSIN 2.9.0 does not parse the acid-side-locant form; these checks do not claim reverse-parse confirmation.',rows,checks,failed:checks.filter(x=>!x.ok)};
fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({checks:checks.length,failed:result.failed},null,2));if(result.failed.length)process.exitCode=1;
