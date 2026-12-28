// Exact discrete graphs. Formula lookups cannot distinguish, for example,
// a peroxide linkage from two hydroxyls or a polythionate from its isomers.
export function molecularSpecies(add) {
  const mult=['','','di','tri','tetra','penta','hexa'],cn='零一二三四五六';
  for (const [x,name,z] of [['F','fluoride','氟'],['Cl','chloride','氯'],['Br','bromide','溴'],['I','iodide','碘']]) {
    for (const [el,e,c,n] of [
      ['B','boron','硼',3],['P','phosphorus','磷',3],['As','arsenic','砷',3],['Sb','antimony','锑',3],
      ['Si','silicon','硅',4],['Ge','germanium','锗',4],['Sn','tin','锡',4],['Ti','titanium','钛',4],
      ['Zr','zirconium','锆',4],['Hf','hafnium','铪',4],['Te','tellurium','碲',4]
    ]) add('['+el+']'+('('+x+')').repeat(n-1)+x,e+' '+mult[n]+name,cn[n]+z+'化'+c);
    if (x!=='I') {
      add('O=P('+x+')('+x+')'+x,'phosphoryl '+name,'三'+z+'氧磷');
      add('S=P('+x+')('+x+')'+x,'thiophosphoryl '+name,'三'+z+'硫磷');
      add('O=C('+x+')'+x,'carbonyl di'+name,'碳酰'+z);
      add('O=S('+x+')'+x,'thionyl '+name,'亚硫酰'+z);
      add('O=S(=O)('+x+')'+x,'sulfuryl '+name,'硫酰'+z);
    }
    if (x==='F' || x==='Cl') {
      for (const [el,e,c] of [['P','phosphorus','磷'],['As','arsenic','砷'],['Sb','antimony','锑']])
        add('['+el+']'+('('+x+')').repeat(4)+x,e+' penta'+name,'五'+z+'化'+c);
    }
  }
  for (const [s,en,zh] of [
    ['FS(F)(F)F','sulfur tetrafluoride','四氟化硫'],['FS(F)(F)(F)(F)F','sulfur hexafluoride','六氟化硫'],
    ['F[Se](F)(F)(F)(F)F','selenium hexafluoride','六氟化硒'],['F[Te](F)(F)(F)(F)F','tellurium hexafluoride','六氟化碲'],
    ['F[Xe]F','xenon difluoride','二氟化氙'],['F[Xe](F)(F)F','xenon tetrafluoride','四氟化氙'],
    ['F[Xe](F)(F)(F)(F)F','xenon hexafluoride','六氟化氙'],
    ['FN(F)F','nitrogen trifluoride','三氟化氮'],
    ['F[I](F)(F)(F)F','iodine pentafluoride','五氟化碘'],
    ['O=[Te]=O','tellurium dioxide','二氧化碲'],['O=[Se](=O)=O','selenium trioxide','三氧化硒'],
    ['O=C=S','carbonyl sulfide','羰基硫'],['S=C=S','carbon disulfide','二硫化碳'],
    ['O=NCl','nitrosyl chloride','亚硝酰氯'],['O=NF','nitrosyl fluoride','亚硝酰氟'],
    ['O=[N+]([O-])Cl','nitryl chloride','硝酰氯'],['O=[N+]([O-])F','nitryl fluoride','硝酰氟'],
    ['O=[N+]([O-])O[N+](=O)[O-]','dinitrogen pentoxide','五氧化二氮'],
    ['O=[N+]([O-])[N+](=O)[O-]','dinitrogen tetroxide','四氧化二氮'],
    ['[SiH3][SiH3]','disilane','乙硅烷'],['[GeH4]','germane','锗烷'],['[AsH3]','arsane','胂'],
    ['[SbH3]','stibane','锑烷'],['[SnH4]','stannane','锡烷'],['[TeH2]','hydrogen telluride','碲化氢'],
    ['OOO','trioxidane','三氧化二氢'],['S1SSSSSSS1','cyclooctasulfur','环八硫'],
    ['ClSSCl','disulfur dichloride','二氯化二硫'],['ClSCl','sulfur dichloride','二氯化硫'],
    ['O[Te](O)(O)(O)(O)O','orthotelluric acid','原碲酸'],['OB(O)B(O)O','tetrahydroxydiboron','联硼酸'],
    ['OS(=O)(=O)OO','peroxymonosulfuric acid','过一硫酸'],['O[As](O)(O)=O','arsenic acid','砷酸'],
    ['O[As](O)O','arsenous acid','亚砷酸'],['O[Te](=O)O','tellurous acid','亚碲酸'],
    ['O[Cr](=O)(=O)O','chromic acid','铬酸'],['O[Mo](=O)(=O)O','molybdic acid','钼酸'],
    ['O[W](=O)(=O)O','tungstic acid','钨酸'],['[O-][V+](O)(O)O','orthovanadic acid','正钒酸'],
    ['O=P(O)(O)S','phosphorothioic acid','硫代磷酸'],['O=P(O)(O)OO','peroxymonophosphoric acid','过一磷酸'],
    ['O=P(O)(O)OOP(=O)(O)O','peroxydiphosphoric acid','过二磷酸'],
  ]) add(s,en,zh);
  for (const [s,en,zh] of [
    ['[O-]S(=O)(=O)OO','hydrogen peroxymonosulfate','过一硫酸氢'],
    ['[O-]S(=O)(=O)O[O-]','peroxymonosulfate','过一硫酸'],
    ['[O-]S(=O)S(=O)(=O)[O-]','disulfite','焦亚硫酸'],
    ['[O-]S(=O)(=O)OS(=O)(=O)O','hydrogen disulfate','焦硫酸氢'],
    ['[O-]P(=O)([O-])OOP(=O)([O-])[O-]','peroxydiphosphate','过二磷酸'],
    ['[O-]P(=O)([O-])[S-]','phosphorothioate','硫代磷酸'],
    ['[S-]P(=S)([S-])[S-]','phosphorotetrathioate','四硫代磷酸'],
    ['[O-][Te](=O)[O-]','tellurite','亚碲酸'],['[O-][Te](=O)O','hydrogen tellurite','亚碲酸氢'],
    ['[O-][As](=O)([O-])[O-]','arsenate','砷酸'],['[O-][As](=O)([O-])O','hydrogen arsenate','砷酸氢'],
    ['[O-][As](=O)(O)O','dihydrogen arsenate','砷酸二氢'],['[O-][As]([O-])[O-]','arsenite','亚砷酸'],
    ['[O-][As]([O-])O','hydrogen arsenite','亚砷酸氢'],['[O-][As](O)O','dihydrogen arsenite','亚砷酸二氢'],
    ['[O-][V+]([O-])([O-])[O-]','orthovanadate','钒酸'],
    ['[O-][V+](=O)[O-]','metavanadate','偏钒酸'],['[O-][V+]([O-])(O)[O-]','hydrogen vanadate','钒酸氢'],
    ['[O-][V+]([O-])(O)O','dihydrogen vanadate','钒酸二氢'],['[O-][Cr](=O)(=O)O','hydrogen chromate','铬酸氢'],
    ['[O-][Mo](=O)(=O)O','hydrogen molybdate','钼酸氢'],['[O-][W](=O)(=O)O','hydrogen tungstate','钨酸氢'],
    ['[O-][Si](=O)[O-]','metasilicate','偏硅酸'],['[O-][Si]([O-])([O-])[O-]','orthosilicate','原硅酸'],
    ['[O-]B=O','metaborate','偏硼酸'],['[O-]B([O-])[O-]','orthoborate','正硼酸'],
    ['[O-]P1(=O)OP(=O)([O-])OP(=O)([O-])O1','trimetaphosphate','三偏磷酸'],
    ['N#C[B-](C#N)(C#N)C#N','tetracyanoborate','四氰基硼酸'],
    ['N#C[C-](C#N)C#N','tricyanomethanide','三氰基甲基'],
    ['N#C[B-](F)(F)F','cyanotrifluoroborate','氰基三氟硼酸'],
    ['F[P-](F)(F)(C(F)(F)F)(C(F)(F)F)C(F)(F)F','trifluorotris(trifluoromethyl)phosphate','三氟三(三氟甲基)磷酸'],
    ['F[P-](F)(F)(C(F)(F)C(F)(F)F)(C(F)(F)C(F)(F)F)C(F)(F)C(F)(F)F','trifluorotris(pentafluoroethyl)phosphate','三氟三(五氟乙基)磷酸'],
    ['O[Al-](O)(O)O','tetrahydroxidoaluminate','四羟基铝酸'],
    ['O[Ga-](O)(O)O','tetrahydroxidogallate','四羟基镓酸'],
    ['O[Zn-2](O)(O)O','tetrahydroxidozincate','四羟基锌酸']
  ]) add(s,en,zh,'ate');
  for (const [i,prefix] of ['tri','tetra','penta','hexa'].entries()) {
    const body='S(=O)(=O)'+'S'.repeat(i+1)+'S(=O)(=O)';
    add('O'+body+'O',prefix+'thionic acid','连'+cn[i+3]+'硫酸');
    add('[O-]'+body+'[O-]',prefix+'thionate','连'+cn[i+3]+'硫酸','ate');
  }
  for (const [r,e,z] of [['C','methoxy','甲氧基'],['CC','ethoxy','乙氧基'],['CCC','propoxy','丙氧基'],
      ['CCCC','butoxy','丁氧基'],['c1ccccc1','phenoxy','苯氧基']]) {
    add('F[B-](F)(F)O'+r,'trifluoro('+e+')borate','三氟('+z+')硼酸','ate');
    add('F[B-](F)(O'+r+')O'+r,'difluorodi'+e+'borate','二氟二'+z+'硼酸','ate');
  }
  add('FS(=O)(=O)NS(=O)(=O)F','bis(fluorosulfonyl)amine','双(氟磺酰)胺');
  const arms=[
    ['F','fluorosulfonyl','氟磺酰'],['C','methanesulfonyl','甲磺酰'],['C(F)(F)F','trifluoromethanesulfonyl','三氟甲磺酰'],
    ['C(F)(F)C(F)(F)F','pentafluoroethanesulfonyl','五氟乙磺酰'],['c1ccccc1','benzenesulfonyl','苯磺酰'],
    ['c1ccc(C)cc1','4-methylbenzenesulfonyl','4-甲基苯磺酰']
  ];
  for (const [i,[r,e,z]] of arms.entries()) for (const [u,f,c] of arms.slice(i)) {
    // FSI and TFSI share the same graph and name table in both directions.
    // The traditional salt name uses "imide" for the two fluorosulfonyl arms.
    const terms=[[e,z],[f,c]].sort((a,b)=>a[0].replace(/^4-/,'').localeCompare(b[0].replace(/^4-/,''),'en'));
    const labels=terms.map(([a,b])=>['('+a+')','('+b+')']);
    add('[N-](S(=O)(=O)'+r+')S(=O)(=O)'+u,
      (r===u?'bis('+e+')':labels.map(a=>a[0]).join(''))+(r==='F'&&u==='F'?'imide':'azanide'),
      (r===u?'双('+z+')':labels.map(a=>a[1]).join(''))+'亚胺','ate');
  }
}
