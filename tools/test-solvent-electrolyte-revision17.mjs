import assert from 'node:assert/strict';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {smilesToMol,addMolToDoc,parseChemText} from '../frontend/dist/js/io.js';
import {namingInputGroup,namingGroups,namingSnapshot} from '../frontend/dist/js/namer.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {parseSolvate} from '../frontend/dist/js/solvate.js';
import {solventInComponent} from '../frontend/dist/js/naming.js';
import {nameSrc,nameStale} from '../frontend/dist/js/identity.js';
const rt=await createRuntime();
function load(m){const d=new Doc();addMolToDoc(d,m);return d;}
function examples(s,decl,geometry){
  const m=smilesToMol(s);m.props=decl?[['OPENDRAW_SOLVATE',decl]]:[];
  if(geometry)m.props.push(['OPENDRAW_PT_GEOMETRY',geometry]);
  const d=load(m),g=namingGroups(d,[...d.atoms.keys()])[0],snap=namingSnapshot(d,g);
  if(!snap.snapshot)return [snap];
  const re=load(parseChemText(makeSdf(d)).mols[0]);
  return [namingInputGroup(d,g),namingInputGroup(Doc.fromJSON(snap.snapshot),snap.group),
    namingInputGroup(re,namingGroups(re,[...re.atoms.keys()])[0])];
}
let checked=0;
function check(s,field,en,zh,geo){
  for(const e of examples(s,field,geo)){
    for(const input of e.input?[e.input,permuteInput(e.input,573)]:[null]) {
      for(const [l,exp] of [['en',en],['zh',zh]]) {
        const r=input?rt.nameStructure(input,l):e;
        if(exp==null){assert.ok(!r.ok&&!r.error&&(r.reason||'').length,s+' '+l);}
        else assert.equal(r.name,exp,s+' '+l+' '+r.reason);
      }
    }
  }
  checked++;
}
const acid='O=C(O)c1ccccc1.';
const rows=[
  ['C1CCOC1','thf','tetrahydrofuran','四氢呋喃'],['CS(=O)C','dmso','dimethyl sulfoxide','二甲基亚砜'],
  ['C[S+](C)[O-]','dimethylsulfoxide','dimethyl sulfoxide','二甲基亚砜'],['CN(C)C=O','dmf','N,N-dimethylformamide','N,N-二甲基甲酰胺'],
  ['CCOC(C)=O','etoac','ethyl acetate','乙酸乙酯'],['CC(O)C','ipa','propan-2-ol','异丙醇'],
  ['Cc1ccccc1','toluene','toluene','甲苯'],['CCOCC','diethylether','diethyl ether','乙醚'],
  ['CCCCCC','hexane','hexane','正己烷'],['ClCCl','dcm','dichloromethane','二氯甲烷'],
  ['O1CCOCC1','1,4-dioxane','1,4-dioxane','1,4-二氧六环'],['[2H]O[2H]','d2o','deuterium oxide','重水'],
  ['[18OH2]','h218o','(¹⁸O)water','(¹⁸O)水']
];
for(const [s,key,en,zh] of rows){
  check(acid+s,key+' 1','benzoic acid '+en+' solvate (1/1)','苯甲酸·'+zh+'溶剂合物(1/1)');
  const mol=smilesToMol(s),d=load(mol),g=namingGroups(d,[...d.atoms.keys()])[0];
  assert.equal(solventInComponent(namingInputGroup(d,g).input),parseSolvate(key+' 1').solvents[0].solvent);
}
check('CC.O.CCO.CC#N','water 1; ethanol 1; acetonitrile 1','ethane—acetonitrile—ethanol—water (1/1/1/1)','乙烷·乙腈·乙醇·水(1/1/1/1)');
check('CC.CC.O.O.O','water 3/2','ethane water solvate (2/3)','乙烷·水溶剂合物(2/3)');
check('CC.'+Array(12).fill('O').join('.'),'water 12','ethane dodecahydrate','乙烷十二水合物');
check('N->[Pt+2](<-N)(<-[Cl-])<-[Cl-].O','water 1','trans-diamminedichloridoplatinum(II) monohydrate','反-二氯·二氨合铂(II)一水合物','trans');
const fsi='FS(=O)(=O)[N-]S(=O)(=O)F',tfsi='FC(F)(F)S(=O)(=O)[N-]S(=O)(=O)C(F)(F)F';
check('[K+].[Al+3].[O-]S(=O)(=O)[O-].[O-]S(=O)(=O)[O-].'+Array(12).fill('O').join('.'),'water 12','aluminium potassium bis(sulfate) dodecahydrate','硫酸铝钾十二水合物');
check('O->[Cr+3](<-O)(<-O)(<-O)(<-O)<-O.[Cl-].[Cl-].[Cl-]',null,'hexaaquachromium(III) trichloride','氯化六水合铬(III)');
check('O->[Cr+3](<-O)(<-O)(<-O)(<-O)<-[Cl-].[Cl-].[Cl-].O','water 1','pentaaquachloridochromium(III) dichloride monohydrate','氯化氯·五水合铬(III)一水合物');
check('O->[Cr+3](<-O)(<-O)(<-O)(<-[Cl-])<-[Cl-].[Cl-].O.O','water 2','tetraaquadichloridochromium(III) chloride dihydrate','氯化二氯·四水合铬(III)二水合物');
for(const [ion,en,zh] of [[fsi,'bis(fluorosulfonyl)imide','双(氟磺酰)亚胺'],[tfsi,'bis(trifluoromethanesulfonyl)azanide','双(三氟甲磺酰)亚胺']]){
  for(const [s,c,z] of [['[Li+]','lithium','锂'],['[Na+]','sodium','钠'],['CC[N+](CC)(CC)CC','N,N,N-triethylethanaminium','四乙基铵']])
    check(s+'.'+ion,null,c+' '+en,zh+z);
}
for(const [s,decl] of [['O','d2o 1'],['[2H]O','d2o 1'],['[18OH2]','water 1'],['[2H]O[2H]','water 1'],['COC','ethanol 1'],['C1COCOC1','dioxane 1'],['CCC(O)=O','ethylacetate 1'],['CCCO','ipa 1'],['C1CCOC1','thf 2']])
  check(acid+s,decl,null,null);
for(const p of ['thf 1; tetrahydrofuran 1','water 24','water 1; ethanol 1; dmf 1; thf 1'])assert.equal(parseSolvate(p),null);
{
  const d=load(smilesToMol('[Al+3].[K+].[O-]S(=O)(=O)[O-].[O-]S(=O)(=O)[O-]'));
  const atoms=[...d.atoms.keys()],gen={lang:'en',atoms,src:nameSrc(d,atoms),ver:16,eng:'OpenDraw 1.0.41'};
  for(const [name,stale] of [['aluminium potassium disulfate','rules'],['aluminium potassium bis(sulfate)',null],['disulfate',null]]){
    const text=d.addText(0,0,name,{gen});
    assert.equal(nameStale(d,text),stale,name);
  }
}
console.log(checked+' solvent/electrolyte records checked in both languages, including negative controls and native/SDF snapshots');
