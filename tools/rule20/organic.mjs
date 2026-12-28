// The linker, both acid centres and the ester distribution are independent
// inputs. A carbon, N, O or S locant cannot be inferred from a formula.
export const cases=[];
const add=(s,en,zh,opsin=true)=>cases.push([s,en,zh,{opsin}]);
const chains=[['C','methyl','甲'],['CC','ethyl','乙'],['CCC','propyl','丙'],['CCCC','butyl','丁']];
for (const [i,body] of ['c1ccccc1','c1cccc(*)c1','c1ccc(*)cc1'].entries()) {
  const p='1,'+(2+i), join=(a,b)=>a+(i?body.replace('*',b):body+b);
  add(join('OB(O)','B(O)O'),'B,B′-('+p+'-phenylene)bis(boronic acid)','B,B′-(苯-'+p+'-叉基)二硼酸');
  add(join('OP(=O)(O)','P(=O)(O)O'),'P,P′-('+p+'-phenylene)bis(phosphonic acid)','P,P′-(苯-'+p+'-叉基)二膦酸');
  for (const [s,e,z] of chains) {
    add(join(s+'OP(=O)(O'+s+')','P(=O)(O'+s+')O'+s),'tetra'+e+' P,P′-('+p+'-phenylene)bis(phosphonate)',
      'P,P′-(苯-'+p+'-叉基)二膦酸四'+z+'酯');
  }
}
for (const [i,stem] of ['ethane','propane','butane','pentane','hexane','heptane','octane'].entries()) {
  const c='乙丙丁戊己庚辛'[i],n=i+2;
  const root='OP(O)(=O)C(O)(P(O)(O)=O)'+'C'.repeat(n-1);
  add(root,'P,P′-(1-hydroxy'+stem+'-1,1-diyl)bis(phosphonic acid)','P,P′-(1-羟基'+c+'-1,1-叉基)二膦酸');
  add(root+'N','P,P′-('+n+'-amino-1-hydroxy'+stem+'-1,1-diyl)bis(phosphonic acid)','P,P′-('+n+'-氨基-1-羟基'+c+'-1,1-叉基)二膦酸');
}
for (const [s,e,z] of chains) {
  for (const [X,xt,xz] of [['Cl','chloro','氯'],['Br','bromo','溴']]) {
    for (const [sym,metal,zh] of [['Zn','zinc','锌'],['Cd','cadmium','镉']])
      add(s+'['+sym+']'+X,(e<xt?e+'('+xt+')':xt+'('+e+')')+metal,xz+'化'+z+'基'+zh);
    for (const [sym,metal,zh] of [['Al','aluminium','铝'],['Ga','gallium','镓'],['In','indium','铟']]) {
      add(s+'['+sym+']('+s+')'+X,(e<xt?'di'+e+'('+xt+')':xt+'di'+e)+metal,xz+'化二'+z+'基'+zh);
      add(s+'['+sym+']('+X+')'+X,(e<xt?e+'di'+xt:'di'+xt+'('+e+')')+metal,'二'+xz+'化'+z+'基'+zh);
    }
    for (const [sym,metal,zh] of [['Sn','stannane','锡'],['Ge','germane','锗']]) {
      add(s+'['+sym+']('+s+')('+X+')'+X,(e<xt?'di'+e+'di'+xt:'di'+xt+'di'+e)+metal,(e<xt?'二'+z+'基(二'+xz+')':'二'+xz+'(二'+z+'基)')+zh+'烷');
      add(s+'['+sym+']('+X+')('+X+')'+X,(e<xt?e+'tri'+xt:'tri'+xt+'('+e+')')+metal,(e<xt?z+'基(三'+xz+')':'三'+xz+'('+z+'基)')+zh+'烷');
    }
  }
  add(s+'[Cd]'+s,'di'+e+'cadmium','二'+z+'基镉');
  for (const [el,w,cn] of [['Se','selen','硒'],['Te','tellur','碲']]) {
    const a='['+el+']';
    add(s+a+'(=O)'+s,'di'+e+' '+w+'oxide','二'+z+'基'+cn+'亚砜');
    add(s+a+'(=O)(=O)'+s,'di'+e+' '+w+'one','二'+z+'基'+cn+'砜');
    add(s+a+a+s,'di'+e+' di'+w+'ide','二'+z+'基二'+cn+'醚');
    add(s+a+'c1ccccc1',(e<'phenyl'?e+' phenyl':'phenyl '+e)+' '+w+'ide',(e<'phenyl'?z+'基苯基':'苯基'+z+'基')+cn+'醚');
  }
}
add('CC[Sn](C)(C)C','ethyltrimethylstannane','乙基(三甲基)锡烷');
add('CC[Zn]C','ethyl(methyl)zinc','乙基(甲基)锌');
for (const [s,e,z] of chains) {
  for (const [M,en,zh] of [['Na','sodium','钠'],['K','potassium','钾'],['Li','lithium','锂']]) {
    const c='.['+M+'+]';
    add(s+'OC(=S)[S-]'+c,en+' O-'+e+' carbonodithioate','O-'+z+'基二硫代碳酸'+zh);
    add(s+'OC(=O)[O-]'+c,en+' '+e+' carbonate',z+'基碳酸'+zh);
    add(s+'SC(=S)[S-]'+c,en+' S-'+e+' carbonotrithioate','S-'+z+'基三硫代碳酸'+zh);
  }
  add(s+'OC(=S)S','O-'+e+' carbonodithioic acid','O-'+z+'基二硫代碳酸');
  add(s+'SC(=S)S','S-'+e+' carbonotrithioic acid','S-'+z+'基三硫代碳酸');
  add(s+'OC(=S)[S-]','O-'+e+' carbonodithioate','O-'+z+'基二硫代碳酸根离子');
}
for (const [s,e,z] of [['N','',''],...chains.flatMap(([r,e,z])=>[
    [r+'N','N-'+e,'N-'+z+'基'],[r+'N('+r+')','N,N-di'+e,'N,N-二'+z+'基']]),
    ['CN(c1ccccc1)','N-methyl-N-phenyl','N-甲基-N-苯基']]) {
  add(s+'C(=S)S',e+'carbamodithioic acid',z+'二硫代氨基甲酸');
  add(s+'C(=O)S',e+'carbamothioic S-acid',z+'硫代氨基甲-S-酸');
  add(s+'C(=S)O',e+'carbamothioic O-acid',z+'硫代氨基甲-O-酸');
  add(s+'C(=S)[S-]',e+'carbamodithioate',z+'二硫代氨基甲酸根离子');
  for (const [m,en,zh] of [['[Na+]','sodium','钠'],['[K+]','potassium','钾']]) {
    add(s+'C(=S)[S-].'+m,en+' '+e+'carbamodithioate',z+'二硫代氨基甲酸'+zh);
    add(s+'C(=O)[O-].'+m,en+' '+e+'carbamate',z+'氨基甲酸'+zh);
  }
  for (const [r,en,zh] of chains) {
    add(s+'C(=O)S'+r,'S-'+en+' '+e+'carbamothioate',z+'硫代氨基甲酸-S-'+zh+'酯');
    add(s+'C(=S)O'+r,'O-'+en+' '+e+'carbamothioate',z+'硫代氨基甲酸-O-'+zh+'酯');
    add(s+'C(=S)S'+r,en+' '+e+'carbamodithioate',z+'二硫代氨基甲酸'+zh+'酯');
  }
}
for (const [link,name,cn] of [['S','thiuram monosulfide','三硫代氨基甲酸酐'],['SS','thiuram disulfide','四硫代氨基甲过酸酐']]) {
  const bridge='C(=S)'+link+'C(=S)';
  add('N'+bridge+'N',name,cn);
  for (const [r,e,z] of chains) {
    add(r+'N'+bridge+'N'+r,'N,N′-di'+e+name,'N,N′-二'+z+'基'+cn);
    add(r+'N('+r+')'+bridge+'N('+r+')'+r,'N,N,N′,N′-tetra'+e+name,'N,N,N′,N′-四'+z+'基'+cn);
  }
}
for (const [left,right,name,zh] of [['C','C','methane','甲'],['CC','CC','ethane','乙'],
    ['FC(F)(F)','C(F)(F)F','trifluoromethane','三氟甲'],['ClC(Cl)(Cl)','C(Cl)(Cl)Cl','trichloromethane','三氯甲'],
    ['c1ccccc1','c1ccccc1','benzene','苯']])
  add(left+'S(=O)(=O)OS(=O)(=O)'+right,name+'sulfonic anhydride',zh+'磺酸酐');
add('CS(=O)(=O)OS(=O)(=O)c1ccccc1','benzenesulfonic methanesulfonic anhydride','苯磺酸甲磺酸酐');
export const negatives=[
  ['[13CH3]N(C)C(=S)S'],['CNC(=S)[34SH]'],['CN(C)C(=S)SSC(=S)N(CC)CC'],
  ['CNC(=S)SSSC(=S)NC'],['CCOC(=S)[S-].[Mg+2]'],['CCOC(=S)[S-].[Na+].[Na+]'],
  ['CCOC(=S)O'],['[13CH3]S(=O)(=O)OS(=O)(=O)C'],['CS(=O)(=O)OOS(=O)(=O)C'],
  ['C[Zn]OC'],['[13CH3][Ga](C)C'],['C[Sn](C)(C)OCC'],['C[Zn][81Br]'],
];
