export const cases=[];
for(const [x,h,c] of [['Cl','chloride','氯'],['F','fluoride','氟'],['Br','bromide','溴'],['I','iodide','碘']]) {
  for(const [m,metal,zh,v] of [['B','boron','硼',3],['P','phosphorus','磷',3],['As','arsenic','砷',3],
   ['Sb','antimony','锑',3],['Ti','titanium','钛',4],['Si','silicon','硅',4],['Hf','hafnium','铪',4],
   ['Sn','tin','锡',4],['Te','tellurium','碲',4],['Zr','zirconium','锆',4],['Ge','germanium','锗',4]]) {
    cases.push([x+'['+m+']'+('('+x+')').repeat(v-2)+x,metal+' '+(v===3?'tri':'tetra')+h,(v===3?'三':'四')+c+'化'+zh]);
  }
  if(x==='I')continue;
  for(const [m,metal,zh] of [['P(=O)','phosphoryl','三'+c+'氧磷'],['P(=S)','thiophosphoryl','三'+c+'硫磷'],
    ['C(=O)','carbonyl','碳酰'+c],['S(=O)','thionyl','亚硫酰'+c],['S(=O)(=O)','sulfuryl','硫酰'+c]])
    cases.push([x+m+(m[0]==='P'?'('+x+')':'')+x,metal+' '+(m[0]==='C'?'di':'')+h,zh]);
}
cases.push(['S1SSSSSSS1','cyclooctasulfur','环八硫'],['ClSSCl','disulfur dichloride','二氯化二硫'],
  ['O=[Te]=O','tellurium dioxide','二氧化碲'],['F[Xe]F','xenon difluoride','二氟化氙'],
  ['[O-][N+](=O)O[N+]([O-])=O','dinitrogen pentoxide','五氧化二氮'],['ClSCl','sulfur dichloride','二氯化硫'],
  ['S=C=O','carbonyl sulfide','羰基硫'],['OB(O)B(O)O','tetrahydroxydiboron','联硼酸']);
const anions=[
 ['OOS(=O)(=O)[O-]','hydrogen peroxymonosulfate','过一硫酸氢',1],
 ['[O-]OS(=O)(=O)[O-]','peroxymonosulfate','过一硫酸',2],
 ['[O-]S(=O)(=O)S(=O)[O-]','disulfite','焦亚硫酸',2],
 ['OS(=O)(=O)OS(=O)(=O)[O-]','hydrogen disulfate','焦硫酸氢',1],
 ['O=P([O-])([O-])OOP([O-])([O-])=O','peroxydiphosphate','过二磷酸',4],
 ['[S-]P(=O)([O-])[O-]','phosphorothioate','硫代磷酸',3],
 ['S=P([S-])([S-])[S-]','phosphorotetrathioate','四硫代磷酸',3],
 ['O=[Te]([O-])[O-]','tellurite','亚碲酸',2],['O=[Te](O)[O-]','hydrogen tellurite','亚碲酸氢',1],
 ['O=[As]([O-])([O-])[O-]','arsenate','砷酸',3],['O=[As](O)([O-])[O-]','hydrogen arsenate','砷酸氢',2],
 ['O=[As](O)(O)[O-]','dihydrogen arsenate','砷酸二氢',1],['[As]([O-])([O-])[O-]','arsenite','亚砷酸',3],
 ['[As](O)([O-])[O-]','hydrogen arsenite','亚砷酸氢',2],['[As](O)(O)[O-]','dihydrogen arsenite','亚砷酸二氢',1],
 ['O=[V+]([O-])[O-]','metavanadate','偏钒酸',1],['[V+](O)([O-])([O-])[O-]','hydrogen vanadate','钒酸氢',2],
 ['[V+](O)(O)([O-])[O-]','dihydrogen vanadate','钒酸二氢',1],
 ['O[Cr](=O)(=O)[O-]','hydrogen chromate','铬酸氢',1],['O[Mo](=O)(=O)[O-]','hydrogen molybdate','钼酸氢',1],
 ['O[W](=O)(=O)[O-]','hydrogen tungstate','钨酸氢',1],['O=[Si]([O-])[O-]','metasilicate','偏硅酸',2],
 ['[Si]([O-])([O-])([O-])[O-]','orthosilicate','原硅酸',4],['O=B[O-]','metaborate','偏硼酸',1],
 ['B([O-])([O-])[O-]','orthoborate','正硼酸',3],['O=P1([O-])OP([O-])(=O)OP([O-])(=O)O1','trimetaphosphate','三偏磷酸',3],
 ['[B-](C#N)(C#N)(C#N)C#N','tetracyanoborate','四氰基硼酸',1],
 ['[C-](C#N)(C#N)C#N','tricyanomethanide','三氰基甲基',1],
 ['F[B-](F)(F)C#N','cyanotrifluoroborate','氰基三氟硼酸',1],
 ['F[P-](C(F)(F)F)(F)(F)(C(F)(F)F)C(F)(F)F','trifluorotris(trifluoromethyl)phosphate','三氟三(三氟甲基)磷酸',1],
 ['F[P-](C(F)(F)C(F)(F)F)(F)(F)(C(F)(F)C(F)(F)F)C(F)(F)C(F)(F)F','trifluorotris(pentafluoroethyl)phosphate','三氟三(五氟乙基)磷酸',1],
 ['[Al-](O)(O)(O)O','tetrahydroxidoaluminate','四羟基铝酸',1],['[Ga-](O)(O)(O)O','tetrahydroxidogallate','四羟基镓酸',1],
 ['[Zn-2](O)(O)(O)O','tetrahydroxidozincate','四羟基锌酸',2],
 ['FS(=O)(=O)[N-]S(=O)(=O)C(F)(F)F','(fluorosulfonyl)(trifluoromethanesulfonyl)azanide','(氟磺酰)(三氟甲磺酰)亚胺',1],
 ['CS(=O)(=O)[N-]S(=O)(=O)C','bis(methanesulfonyl)azanide','双(甲磺酰)亚胺',1],
 ['FC(F)(F)C(F)(F)S(=O)(=O)[N-]S(=O)(=O)C(F)(F)C(F)(F)F','bis(pentafluoroethanesulfonyl)azanide','双(五氟乙磺酰)亚胺',1]
];
for (const [i,stem] of ['tri','tetra','penta','hexa'].entries()) {
  const body='S(=O)(=O)'+'S'.repeat(i+1)+'S(=O)(=O)';
  anions.push(['[O-]'+body+'[O-]',stem+'thionate','连'+'三四五六'[i]+'硫酸',2]);
  cases.push(['O'+body+'O',stem+'thionic acid','连'+'三四五六'[i]+'硫酸']);
}
for (const [r,e,z] of [['C','meth','甲'],['CC','eth','乙'],['CCC','prop','丙'],['CCCC','but','丁'],['c1ccccc1','phen','苯']]) {
  anions.push([r+'O[B-](F)(F)F','trifluoro('+e+'oxy)borate','三氟('+z+'氧基)硼酸',1],
    [r+'O[B-](F)(F)O'+r,'difluorodi'+e+'oxyborate','二氟二'+z+'氧基硼酸',1]);
}
for(const [s,en,zh,n] of anions) {
  for (const [m,metal,cn] of [['Li','lithium','锂'],['Na','sodium','钠'],['K','potassium','钾'],
    ['Rb','rubidium','铷'],['Cs','caesium','铯'],['NH4','ammonium','铵']])
    cases.push([s+('.['+m+'+]').repeat(n),['','','di','tri','tetra'][n]+metal+' '+en,zh+['','','二','三','四'][n]+cn+(en==='tricyanomethanide'&&m==='NH4'?'盐':'')]);
}
export const negatives=[
  ['[Na+].[O-]OS(=O)(=O)[O-]'],['[K+].[K+].[O-][As](=O)([O-])[O-]'],
  ['[Li+].O=P([O-])([O-])[S-]'],['[K+].F[B-](F)(OC)OCC'],['[Na+].[O-]S(=O)(=O)SSS(=O)(=O)[O-]'],
  ['[13C-](C#N)(C#N)C#N.[K+]'],['[K+].[Li+].[B-](F)(F)(F)OC']
];