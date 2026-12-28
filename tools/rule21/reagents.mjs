// Independent single-centre ligand grids. Each row fixes the connectivity,
// metal and formal valence, day-to-day English and Chinese group spellings.
export const cases=[];
const add=(s,en,zh,opsin=true)=>cases.push([s,en,zh,{opsin}]);
const centres=[
  ['Li','lithium','锂',1],['Na','sodium','钠',1],['K','potassium','钾',1],
  ['Mg','magnesium','镁',2],['Ca','calcium','钙',2],['Sr','strontium','锶',2],['Ba','barium','钡',2],
  ['Zn','zinc','锌',2],['Cd','cadmium','镉',2],['Al','aluminium','铝',3],['Ga','gallium','镓',3],
  ['In','indium','铟',3],
  ['Ti','titanium','钛',4],['Zr','zirconium','锆',4],['Hf','hafnium','铪',4],
  ['Ge','germane','锗烷',4],['Sn','stannane','锡烷',4],['Pb','plumbane','铅烷',4],
  ['As','arsane','胂',3],['Sb','stibane','锑烷',3],['Bi','bismuthane','铋烷',3]
];
const em=['','','di','tri','tetra'], zm=['','','二','三','四'];
const tails=[['C','meth','甲'],['CC','eth','乙'],['CCC','prop','丙'],['CCCC','but','丁'],
  ['CCCCC','pent','戊'],['CCCCCC','hex','己'],['c1ccccc1','phen','苯']];
const repeat=(s,n)=>('('+s+')').repeat(n-1)+s;
for(const [el,name,zh,n] of centres) {
  for(const [s,e,z] of tails) {
    const long=['pent','hex'].includes(e);
    const extended=k=>['','','bis','tris','tetrakis'][k]+'('+e+'yloxy)';
    const centre='['+el+']', ox='O'+s, bases=e+'oxy';
    add(centre+repeat(ox,n),(long?extended(n):em[n]+bases)+name,zm[n]+(long?'('+z+'氧基)':z+'氧基')+zh);
    for (let k=1;k<n;k++) for (const [hal,en,cn] of [['Cl','chloro','氯'],['Br','bromo','溴'],['F','fluoro','氟']]) {
      const a=n-k;
      if (long) {
        add(centre+('('+hal+')').repeat(k)+repeat(ox,a),em[k]+en+extended(a)+name,zm[k]+cn+zm[a]+'('+z+'氧基)'+zh);
        continue;
      }
      const [head,tail]=[[k,en,cn],[a,bases,z+'氧基']].sort((l,r)=>l[1]<r[1]?-1:1);
      add(centre+('('+hal+')').repeat(k)+repeat(ox,a),em[head[0]]+head[1]+(tail[0]===1?'('+tail[1]+')':em[tail[0]]+tail[1])+name,
        zm[head[0]]+head[2]+'('+zm[tail[0]]+tail[2]+')'+zh);
    }
    if (['As','Sb','Bi','Pb'].includes(el)) {
      for (let count=1;count<=n;count++) {
        const h=n-count;
        const x='['+el+(!h?'':h===1?'H':'H'+h)+']'+repeat(s,count);
        add(x,em[count]+e+'yl'+name,zm[count]+z+'基'+zh);
        if (n===3 && count===3) for (const [ch,end,sub] of [['O','oxide','氧化物'],['S','sulfide','硫化物'],['Se','selenide','硒化物']])
          add('['+el+'](='+ch.replace('Se','[Se]')+')'+repeat(s,count),em[count]+e+'yl'+name+' '+end,zm[count]+z+'基'+zh+sub);
      }
    }
  }
  if (n<2) continue;
  for (const [x,y,z] of [['C','methyl','甲基'],['CC','ethyl','乙基'],['CCC','propyl','丙基']]) {
    const body='N('+x+')'+x;
    add('['+el+']'+repeat(body,n),['','','bis','tris','tetrakis'][n]+'(di'+y+'amino)'+name,zm[n]+'(二'+z+'氨基)'+zh);
  }
}
add('C[Zn]OC','methoxy(methyl)zinc','甲氧基(甲基)锌');
add('C[Sn](C)(C)OCC','ethoxytrimethylstannane','乙氧基(三甲基)锡烷');
export const negatives=[
 // RDKit marks these SMILES with a radical. Preserve the mark and reject.
 ['[Sc](OC)(OC)OC'],['[Y](OC)(OC)OC'],['[La](OC)(OC)OC'],
 ['C[Zn]O[Zn]C'],['[Na]OCCO[Na]'],['C[Zn]OCCO[Zn]C'],['C[Ti](OCC)OCC'],['[Ti](OCC)(OCC)(OCC)[18O]CC'],
 ['[Zn]1OCCO1'],['CCO[Ti]1(OCC)OCCO1'],['[Zn+2]OC'],['[13CH3][As](C)C'],['[AsH2][2H]'],
 ['C[Ge](C)(OCC)[O-]'],['C[As](C)=[Se]'],['C[As](C)N1CCCCC1'],['[Hf](O)(O)(O)C']
];