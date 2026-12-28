// Each row contains an independent set of derivative SMILES, with explicit
// locants. These tests never consult the runtime graph or its numbering.
import parents from './chromophore-refs.json' with {type:'json'};
import derivatives from './derivatives.json' with {type:'json'};
export const cases=[];
const add=(s,en,zh)=>cases.push([s,en,zh,{opsin:true}]);
const arms=[
  ['bromo','溴'],['iodo','碘'],['methoxy','甲氧基'],['phenyl','苯基'],
  ['(4-bromophenyl)','(4-溴苯基)'],['(4-methoxyphenyl)','(4-甲氧基苯基)'],
  ['(4,4,5,5-tetramethyl-1,3,2-dioxaborolan-2-yl)','(4,4,5,5-四甲基-1,3,2-二氧杂硼杂环戊烷-2-基)'],
  ['(trimethylsilyl)','(三甲基硅基)'],['(diphenylamino)','(二苯基氨基)']
];
for (const [loc,base,...examples] of derivatives) {
  const [s,en,zh]=parents.find(p=>p[1]===base);
  add(s,en,zh);
  const dash=/^\d/.test(en)?'-':'';
  if (examples.length!==arms.length) throw Error(base);
  arms.forEach(([e,z],i)=>add(examples[i],loc+'-'+e+dash+en,loc+'-'+z+dash+zh));
}
for (const [s,en,zh] of parents.filter(p=>p[1].includes('bi(dibenzo[b,d]thiophene)'))) add(s,en,zh);
export const negatives=[
 ['O=[Bi]1(O)Oc2ccccc2O1'],['C1=C([AlH]2)C2=CC1'],['C1=CC=CC2=[Sb]C=CC12'],
 ['c1ccc2c(c1)[SbH]c1cc([Zn]O[Zn]C)ccc1-2'],['C1=CC=CC2=C1[BiH]C3=CC=C(OC[AlH2])C=C32']
];
