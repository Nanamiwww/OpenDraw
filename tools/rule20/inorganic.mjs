// Explicit charge, stoichiometry, donor and binding-site tests. These
// fixtures exercise the actual SMILES import, not hand-normalised spin.
export const cases=[
  ['O=S(=O)(O)O','sulfuric acid','硫酸'],['OS(=O)O','sulfurous acid','亚硫酸'],
  ['O=P(O)(O)O','phosphoric acid','磷酸'],['[PH](O)(O)=O','phosphonic acid','亚磷酸'],
  ['[PH2](O)=O','phosphinic acid','次磷酸'],['O=C(O)O','carbonic acid','碳酸'],
  ['O=[Se](=O)(O)O','selenic acid','硒酸'],['O=[Se](O)O','selenous acid','亚硒酸'],
  ['O=P(O)(O)OP(=O)(O)O','diphosphoric acid','焦磷酸'],['NS(=O)(=O)O','sulfamic acid','氨基磺酸'],
  ['O=N[O-].[Na+]','sodium nitrite','亚硝酸钠'],
  ['O=C=O','carbon dioxide','二氧化碳'],['S=C=S','carbon disulfide','二硫化碳'],
  ['[O-][O+]=O','ozone','臭氧'],['O=[N+]=[N-]','dinitrogen monoxide','一氧化二氮'],
  ['O=C=S','carbonyl sulfide','羰基硫'],['O=O','dioxygen','氧气'],['O=S=O','sulfur dioxide','二氧化硫'],
  ['[K+].[K+].O=S(=O)([O-])OOS(=O)(=O)[O-]','dipotassium peroxydisulfate','过二硫酸二钾'],
  ['[Na+].[O-]P(=O)(F)O','sodium hydrogen fluorophosphate','氟磷酸氢钠'],
  ['[Li+].O=C1O[B-]2(OC(=O)C(=O)O2)OC1=O','lithium bis(oxalato)borate','双草酸硼酸锂'],
  ['[Li+].O=C1O[B-](F)(F)OC1=O','lithium difluoro(oxalato)borate','二氟草酸硼酸锂'],
  ['[K+].[K+].[O-][Cr](=O)(=O)[O-]','dipotassium chromate','铬酸二钾'],
  ['[Na+].[Na+].[O-][Cr](=O)(=O)O[Cr](=O)(=O)[O-]','disodium dichromate','重铬酸二钠'],
  ['[K+].[K+].[O-][W](=O)(=O)[O-]','dipotassium tungstate','钨酸二钾'],
  ['[Ni+2].[O-]S(=O)(=O)[O-]','nickel(II) sulfate','硫酸镍(II)'],
  ['[Fe+2].CC(=O)[O-].CC(=O)[O-]','iron(II) acetate','乙酸铁(II)'],
  ['Br[Pt-2](Cl)(Cl)(Cl)(Br)Br','tribromidotrichloridoplatinate(IV)','三溴·三氯合铂(IV)酸根离子'],
  ['N->[Ir+3](<-N)(<-N)(<-N)(<-N)<-N.[Cl-].[Cl-].[Cl-]','hexaammineiridium(III) trichloride','氯化六氨合铱(III)'],
  ['[Zn+2]12(<-O)<-O.Cc3ccn->1c(-c4cc(C)ccn->24)c3','diaqua(4,4′-dimethyl-2,2′-bipyridine-κ²N,N′)zinc(II)','二水·(4,4′-二甲基-2,2′-联吡啶-κ²N,N′)合锌(II)离子'],
  ['CN(C)C=O->[Zn+2](<-O)(<-O)<-O','triaqua(N,N-dimethylformamide-κO)zinc(II)','三水·(N,N-二甲基甲酰胺-κO)合锌(II)离子'],
  ['N->[Zn+2](<-NC)(<-N)<-N','triammine(methylamine)zinc(II)','三氨·甲胺合锌(II)离子'],
];
const add=(...row)=>cases.push(row);
for (const [symbol,e,z] of [['Cl','chlor','氯'],['Br','brom','溴'],['I','iod','碘']]) {
  for (const [i,[pre,cn]] of [['hypo','次'],['','亚'],['',''],['per','高']].entries()) {
    const core=symbol+'(=O)'.repeat(i);
    add('O'+core,pre+e+(i<2?'ous':'ic')+' acid',cn+z+'酸');
    for (const [ion,metal,zh] of [['K','potassium','钾'],['Na','sodium','钠']])
      add('['+ion+'+].[O-]'+core,metal+' '+pre+e+(i<2?'ite':'ate'),cn+z+'酸'+zh);
  }
}
// Simple Stock salts. The expected metal name does not depend on an order
// in the drawing and no oxidation number is inferred from a neutral atom.
const roman=['','I','II','III','IV','V'];
for (const [m,e,z,states] of [
  ['V','vanadium','钒',[2,3,4,5]],['Cr','chromium','铬',[2,3]],['Mn','manganese','锰',[2,3,4]],
  ['Fe','iron','铁',[2,3]],['Ni','nickel','镍',[2,3]],['Co','cobalt','钴',[2,3]],['Cu','copper','铜',[1,2]],
  ['Ga','gallium','镓',[3]],['In','indium','铟',[3]],['Y','yttrium','钇',[3]],
  ['Cd','cadmium','镉',[2]],['Hg','mercury','汞',[2]],['Ti','titanium','钛',[3,4]],
  ['Zr','zirconium','锆',[4]],['Sn','tin','锡',[2,4]],['Pb','lead','铅',[2,4]],
  ['Pd','palladium','钯',[2,4]],['Pt','platinum','铂',[2,4]],['Au','gold','金',[1,3]],
  ['Ru','ruthenium','钌',[2,3,4]],['Rh','rhodium','铑',[3]],['Ir','iridium','铱',[3,4]],
  ['La','lanthanum','镧',[3]],['Ce','cerium','铈',[3,4]],['Pr','praseodymium','镨',[3]],
  ['Nd','neodymium','钕',[3]],['Sm','samarium','钐',[2,3]],['Eu','europium','铕',[2,3]],
  ['Gd','gadolinium','钆',[3]],['Tb','terbium','铽',[3]],['Dy','dysprosium','镝',[3]],
  ['Ho','holmium','钬',[3]],['Er','erbium','铒',[3]],['Tm','thulium','铥',[3]],
  ['Yb','ytterbium','镱',[2,3]],['Lu','lutetium','镥',[3]],
]) for (const q of states) for (const [x,en,zh] of [['[Cl-]','chloride','氯化'],['[Br-]','bromide','溴化'],['[O-][N+](=O)[O-]','nitrate','硝酸']]) {
  const ox='('+roman[q]+')';
  const anion=x;
  add('['+m+'+'+q+']'+('.'+anion).repeat(q),e+ox+' '+en,zh+z+ox);
}
const nums=['','','di','tri','tetra','penta','hexa','hepta','octa','nona'];
const cn=['','','二','三','四','五','六','七','八','九'];
for (const [m,e,z,n,q] of [
  ['Au','aurate','金',2,1],['Au','aurate','金',4,1],['Ga','gallate','镓',4,1],['In','indate','铟',4,1],
  ['Cd','cadmate','镉',4,2],['Hg','mercurate','汞',4,2],['Fe','ferrate','铁',4,2],['Ni','nickelate','镍',4,2],
  ['Pd','palladate','钯',4,2],['Pt','platinate','铂',4,2],['Pd','palladate','钯',6,2],['Pt','platinate','铂',6,2],
  ['Ti','titanate','钛',6,2],['Zr','zirconate','锆',6,2],['Hf','hafnate','铪',6,2],
  ['Ru','ruthenate','钌',6,2],['Os','osmate','锇',6,2],['Al','aluminate','铝',6,3],
  ['Co','cobaltate','钴',6,3],['Rh','rhodate','铑',6,3],['Ir','iridate','铱',6,3],
]) for (const [x,en,zh] of [['Cl','chlorido','氯'],['Br','bromido','溴']]) {
  const s=x+'['+m+'-'+q+']'+('('+x+')').repeat(n-2)+x;
  const ox='('+roman[n-q]+')', eng=nums[n]+en+e+ox, ch=cn[n]+zh+'合'+z+ox+'酸';
  add(s,eng,ch+'根离子');
  add('[K+].'.repeat(q)+s,nums[q]+'potassium '+eng,ch+'钾');
}
for (const [m,e,z,n,q] of [
  ['Mn','manganese','锰',6,3],['Pt','platinum','铂',6,4],['Pd','palladium','钯',6,4],
  ['Rh','rhodium','铑',6,3],['Ir','iridium','铱',6,3],['Os','osmium','锇',6,2],
  ['Cd','cadmium','镉',6,2],['Sc','scandium','钪',6,3],['Ti','titanium','钛',6,4],
  ['V','vanadium','钒',6,3],['Zr','zirconium','锆',8,4],['Hf','hafnium','铪',8,4],
  ['Y','yttrium','钇',9,3],['La','lanthanum','镧',9,3],['Pr','praseodymium','镨',9,3],
  ['Eu','europium','铕',9,3],['Tb','terbium','铽',9,3],['Ho','holmium','钬',9,3],
  ['Tm','thulium','铥',9,3],['Lu','lutetium','镥',9,3],
]) {
  const ox='('+roman[q]+')';
  for (const [x,en,zh] of n>6?[['O','aqua','水']]:[['N','ammine','氨'],['O','aqua','水']])
    add(x+'->['+m+'+'+q+']'+('(<-'+x+')').repeat(n-2)+'<-'+x,nums[n]+en+e+ox,cn[n]+zh+'合'+z+ox+'离子');
}
export const negatives=[
  ['[Fe+2].[Cl-]'],['[Fe+3].[Cl-].[Cl-]'],['[Fe+2].[Fe+2].[Cl-].[Cl-].[Cl-].[Cl-]'],
  ['[Fe+2].[Cl-].[Br-]'],['[Fe+2].[35Cl-].[Cl-]'],['[K+].Cl[Pt-2](Cl)(Cl)Cl'],
  ['[K+].[K+].Cl[Au-](Cl)(Cl)Cl'],['[35Cl][Au-](Cl)(Cl)Cl'],
  ['[Zn+2]12(<-O)<-O.Cc3cn->1cc(-c4cc(C)ccn->24)c3'],
  ['CN(C)C=O->[Zn+2](<-O)<-O'],['Cl[Pt-](Cl)(Cl)Cl'],
];
