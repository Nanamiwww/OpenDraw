// Shared forward roots. A Chinese key that occurs with two different
// English parents is not suitable for automatic inverse lookup.
import { MONO, FUSED, monoHetero, heteroVec } from './naming-rings.js';
import { MORE_FUSED, forms } from './naming-fusion.js';
import { materialScaffolds } from './naming-material-scaffolds.js';
import { optoelectronicScaffolds } from './naming-optoelectronic-scaffolds.js';
import { extendedScaffolds } from './naming-materials-r20.js';
import { chromophores } from './naming-chromophores-r21.js';
import { cyclicReagents } from './naming-heterocycles-r21.js';
import { additionalScaffolds } from './naming-scaffolds-r22.js';
import { spiroComponents } from './naming-spiro-parts-r22.js';
import { TEMPLATE_GROUPS } from './templates.js';

export const normalize=s=>s.normalize('NFC').replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248))
  .replace(/[\s\u00ad]/gu,'').replace(/[‐‑‒–—−﹣]/g,'-').replace(/、/g,',')
  .replace(/[′’ʼ]/g,"'").replace(/″/g,"''").replace(/‴/g,"'''")
  .replace(/【/g,'[').replace(/】/g,']').replace(/[₀-₉]/g,c=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(c))
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c));
export const drawn=new Map();
for(const g of TEMPLATE_GROUPS) for(const item of g.items) {
  if(!item.smiles)continue;
  const name=normalize(item.name);
  drawn.set(name,item.smiles);
  const m=/^(.+)\(([A-Z]+)\)$/.exec(name);
  if(m)drawn.set(m[1],item.smiles);
  if(/^L-/.test(name))drawn.set(name.replace(/^L-/,'D-'),item.smiles.replace(/@@?/g,w=>w==='@'?'@@':'@'));
}
// Alternative retained terms require an explicit, unique constitution.
for(const [keys,s] of [
 ['阿司匹林|乙酰水杨酸','CC(=O)Oc1ccccc1C(=O)O'],
 ['扑热息痛|对乙酰氨基酚','CC(=O)Nc1ccc(O)cc1'],
 ['咖啡因|咖啡碱','Cn1c(=O)c2c(ncn2C)n(C)c1=O'],
 ['布洛芬','CC(C)Cc1ccc(C(C)C(=O)O)cc1'],
 ['对苯二甲酸二甲酯','COC(=O)c1ccc(C(=O)OC)cc1'],
 ['氯仿|三氯甲烷','ClC(Cl)Cl'],['二氯甲烷','ClCCl'],['水','O'],['重水','[2H]O[2H]'],
 ['二甲亚砜|二甲基亚砜','CS(=O)C'],['氘代氯仿','[2H]C(Cl)(Cl)Cl'],
 ['乙醚|二乙醚','CCOCC'],['异丙醇','CC(C)O'],['叔丁醇','CC(C)(C)O'],
 ['甘油|丙三醇','OCC(O)CO'],['乙二醇','OCCO'],['乙醇胺','NCCO'],
 ['丙交酯','CC1OC(=O)C(C)OC1=O'],['二氧六环|1,4-二氧杂环己烷','O1CCOCC1'],
 ['季戊四醇','OCC(CO)(CO)CO'],['三乙胺|三乙基胺','CCN(CC)CC'],['三乙醇胺','OCCN(CCO)CCO'],
 ['乙腈','CC#N'],['双酚A','CC(C)(c1ccc(O)cc1)c1ccc(O)cc1'],
 ['邻苯二酚|儿茶酚','Oc1ccccc1O'],['间苯二酚','Oc1cccc(O)c1'],['对苯二酚|氢醌','Oc1ccc(O)cc1'],
 ['邻苯二甲酸酐|苯酐','O=C1OC(=O)c2ccccc21'],['均苯四甲酸二酐','O=C1OC(=O)c2cc3C(=O)OC(=O)c3cc21'],
 ['对苯醌|1,4-苯醌','O=C1C=CC(=O)C=C1'],['顺丁烯二酸酐|马来酸酐','O=C1OC(=O)C=C1'],
 ['对甲苯磺酸','Cc1ccc(S(=O)(=O)O)cc1'],['乙二胺四乙酸|乙二胺四醋酸','OC(=O)CN(CC(=O)O)CCN(CC(=O)O)CC(=O)O'],
 ['水合肼','NN.O'],['碳酸钾','[K+].[K+].[O-]C(=O)[O-]'],['碳酸钠','[Na+].[Na+].[O-]C(=O)[O-]'],
 ['硫酸铜五水合物|五水硫酸铜|五水合硫酸铜','[Cu+2].[O-]S(=O)(=O)[O-].O.O.O.O.O'],
 ['四丁基溴化铵|溴化四丁基铵','CCCC[N+](CCCC)(CCCC)CCCC.[Br-]'],
 ['四丁基六氟磷酸铵|六氟磷酸四丁基铵','CCCC[N+](CCCC)(CCCC)CCCC.F[P-](F)(F)(F)(F)F'],
 ['三苯基膦|三苯膦','P(c1ccccc1)(c1ccccc1)c1ccccc1'],
 ['氧化三苯基膦|三苯基氧膦|三苯基膦氧化物','O=P(c1ccccc1)(c1ccccc1)c1ccccc1'],
 ['联硼酸频那醇酯|双联频哪醇硼酸酯|双(频哪醇合)二硼','CC1(C)OB(B2OC(C)(C)C(C)(C)O2)OC1(C)C'],
 ['4,4\'-二氨基二苯醚|4,4\'-氧二苯胺','Nc1ccc(Oc2ccc(N)cc2)cc1'],
 ['4,4\'-二氨基二苯甲烷','Nc1ccc(Cc2ccc(N)cc2)cc1'],
 ['4,4\'-二氨基二苯砜','Nc1ccc(S(=O)(=O)c2ccc(N)cc2)cc1'],
 ['2,2\'-联吡啶|2,2\'-联二吡啶','n1ccccc1-c1ccccn1'],
 ['4,4\'-联吡啶','n1ccc(-c2ccncc2)cc1'],
 ['1,10-菲咯啉|邻菲罗啉','c1cc2ccc3cccnc3c2nc1'],
 ['1,4,5,8-萘四甲酸二酐|萘-1,4,5,8-四甲酸二酐','O=C1OC(=O)c2ccc3C(=O)OC(=O)c4ccc(C1=O)c2c34'],
 ['3,4,9,10-苝四甲酸二酐|苝-3,4,9,10-四甲酸二酐','O=C1OC(=O)c2ccc3c4ccc5C(=O)OC(=O)c6ccc(c7ccc(C1=O)c2c37)c4c56'],
 ['1,3,5-三(9H-咔唑-9-基)苯','c1(-n2c3ccccc3c3ccccc32)cc(-n2c3ccccc3c3ccccc32)cc(-n2c3ccccc3c3ccccc32)c1'],
 ['9,9\'-螺二芴|螺二芴','C12(c3ccccc3-c3ccccc31)c1ccccc1-c1ccccc12'],
 ['罗丹明B(氯化物)|氯化罗丹明B','CCN(CC)c1ccc2c(-c3ccccc3C(=O)O)c3ccc(N(CC)CC)cc3[o+]c2c1.[Cl-]'],
 ['罗丹明B(正离子)|罗丹明B(阳离子型)','CCN(CC)c1ccc2c(-c3ccccc3C(=O)O)c3ccc(N(CC)CC)cc3[o+]c2c1'],
 ['罗丹明B(两性离子型)|罗丹明B(内盐)','CCN(CC)c1ccc2c(-c3ccccc3C(=O)[O-])c3ccc(N(CC)CC)cc3[o+]c2c1'],
 ['荧光素|荧光素(内酯型)','c1cc2C(=O)OC3(c2cc1)c1ccc(O)cc1Oc1cc(O)ccc13'],
 ['矢车菊素(正离子)','Oc1cc(O)c2cc(O)c(-c3ccc(O)c(O)c3)[o+]c2c1'],
 ['罗丹明B(内酯型)','c1cc2C(=O)OC3(c2cc1)c1ccc(N(CC)CC)cc1Oc1cc(N(CC)CC)ccc13'],
 ['苯乙烯|乙烯基苯','C=Cc1ccccc1'],['丙烯酰胺','C=CC(=O)N'],['N,N\'-亚甲基双丙烯酰胺','C=CC(=O)NCNC(=O)C=C'],
 ['抗坏血酸|维生素C|L-抗坏血酸','OC[C@H](O)[C@H]1OC(=O)C(O)=C1O'],
 ['腺苷','Nc1ncnc2c1ncn2[C@@H]1O[C@H](CO)[C@@H](O)[C@H]1O'],
 ['尿苷','O=C1NC(=O)N([C@@H]2O[C@H](CO)[C@@H](O)[C@H]2O)C=C1'],
 ['蔗糖','OC[C@H]1O[C@H](O[C@]2(CO)O[C@H](CO)[C@@H](O)[C@@H]2O)[C@H](O)[C@@H](O)[C@@H]1O'],
])for(const key of keys.split('|'))drawn.set(normalize(key),s);
export const roots=new Map();
function root(en,zh){
  if(!zh || !en)return;
  const k=normalize(zh),v=en.replace(/′/g,"'");
  if(roots.has(k)&&roots.get(k)!==v)roots.set(k,null);
  else roots.set(k,v);
}
// The locants of each fusion component are enclosed separately. Use
// the same conventions for prefixes and terminal parents as the writer.
export const fusionPrefixes=new Map();
function fusion(en,zh) {
  if(!en||!zh)return;
  const {enP,zhP,enPre,zhPre}=forms(en,zh);
  if(zhP!==zh)root(enP,zhP);
  const k=normalize(zhPre);
  fusionPrefixes.set(k,fusionPrefixes.has(k)&&fusionPrefixes.get(k)!==enPre?null:enPre);
}
for(const r of [...Object.values(FUSED),...Object.values(MORE_FUSED)]){
  root(r.en,r.zh);
  fusion(r.en,r.zh);
}
for(const row of Object.values(MONO))if(row.m)fusion(...row.m);
for(let size=3;size<=10;size++){
  const cycle=Array.from({length:size},(_,i)=>i+1),keys=new Map(cycle.map(i=>[i,i]));
  for(const symbol of ['O','S','Se','N'])for(let j=2;j<=1+Math.floor(size/2);j++){
    const el=i=>i===1||i===j?symbol:'C';
    const {m}=monoHetero(size,heteroVec(el,cycle,keys),el);
    if(m)fusion(m.en,m.zh);
  }
}
for(const [k,v] of fusionPrefixes)if(!v)fusionPrefixes.delete(k);
for(const row of Object.values(MONO))for(const e of [row.s,row.m])if(e)root(...e);
for(const table of [materialScaffolds,optoelectronicScaffolds,extendedScaffolds,cyclicReagents,chromophores,additionalScaffolds,spiroComponents])
  for(const [e,z] of table)root(e,z);
for(const [k,v] of roots)if(!v)roots.delete(k);
