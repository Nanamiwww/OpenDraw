// Independent residue order and carboxyl-first SMILES. For cyclic peptides,
// rotating a sequence preserves it; reversing the peptide bonds need not.
export const cases=[];
const add=(s,en,zh)=>cases.push([s,en,zh,{bio:true,opsin:true}]);
for (const [name,zh,side,yl] of [
  ['ornithine','鸟氨酸','CCCN','ornithyl'],['citrulline','瓜氨酸','CCCNC(N)=O','citrullyl'],
  ['homoserine','高丝氨酸','CCO','homoseryl'],['homocysteine','高半胱氨酸','CCS','homocysteinyl'],
  ['selenocysteine','硒代半胱氨酸','C[SeH]','selenocysteinyl'],['selenomethionine','硒代甲硫氨酸','CC[Se]C','selenomethionyl'],
  ['norvaline','正缬氨酸','CCC','norvalyl'],['norleucine','正亮氨酸','CCCC','norleucyl'],
]) for (const [st,d] of [['@','L-'],['@@','D-']]) {
  const spine='C(=O)[C'+st+'H]('+side+')N';
  add('O'+spine,d+name,d+zh);
  add('O=C(O)CNC(=O)[C'+st+'H]('+side+')N',d+yl+'glycine',d+zh.slice(0,-1)+'酰甘氨酸');
  add('O'+spine+'C(=O)CN','glycyl-'+d+name,'甘氨酰-'+d+zh);
}
for (const [s,e,z] of [['C','methyl','甲基'],['CC','ethyl','乙基'],['Cc1ccccc1','benzyl','苄基'],
    ['C(C)(C)C','tert-butyl','叔丁基'],['C(C)=O','acetyl','乙酰']]) {
  for (const [side,name,cn,el] of [['CO*','serine','丝氨酸','O'],['[C@H](O*)C','threonine','苏氨酸','O'],
      ['Cc2ccc(O*)cc2','tyrosine','酪氨酸','O'],['CS*','cysteine','半胱氨酸','S']]) {
    add('OC(=O)[C@H]('+side.replace('*',s)+')N',el+'-'+e+'-L-'+name,el+'-'+z+'-L-'+cn);
  }
}
for (const [s,e,z] of [['NC','N⁶-methyl','N⁶-甲基'],['N(C)C','N⁶,N⁶-dimethyl','N⁶,N⁶-二甲基'],
    ['NCC','N⁶-ethyl','N⁶-乙基'],['NC=O','N⁶-formyl','N⁶-甲酰']])
  add('NC(=O)[C@H](CCCC'+s+')N',e+'-L-lysinamide',z+'-L-赖氨酰胺');
for (const [cap,n,z] of [['C=O','formyl','甲酰'],['C(=O)CC','propanoyl','丙酰'],['C(=O)CCC','butanoyl','丁酰'],
  ['C(=O)c1ccccc1','benzoyl','苯甲酰'],['C(=O)C(F)(F)F','(trifluoroacetyl)','(三氟乙酰)'],
  ['C(=O)OC(C)(C)C','(tert-butoxycarbonyl)','(叔丁氧羰基)'],['C(=O)OCc1ccccc1','(benzyloxycarbonyl)','(苄氧羰基)']]) {
  for (const [tail,p,x] of [['O','',''],['CCCO','propyl ','丙酯'],['CC(C)O','propan-2-yl ','异丙酯'],
    ['CCCCO','butyl ','丁酯'],['c1ccccc1O','phenyl ','苯酯'],['c1ccccc1CO','benzyl ','苄酯']]) {
    add(tail+'C(=O)[C@H](C)N'+cap,p+'N-'+n+'-L-'+(p?'alaninate':'alanine'),'N-'+z+'-L-丙氨酸'+x);
  }
}
for (const [s,e,z] of [['CN','N¹-methyl','N¹-甲基'],['CCN','N¹-ethyl','N¹-乙基'],
    ['CN(C)','N¹,N¹-dimethyl','N¹,N¹-二甲基'],['c1ccccc1CN','N¹-benzyl','N¹-苄基']]) {
  add(s+'C(=O)[C@H](C)N',e+'-L-alaninamide',z+'-L-丙氨酰胺');
  add(s+'C(=O)CNC(=O)[C@H](C)N','L-alanyl-'+e+'glycinamide','丙氨酰-'+z+'甘氨酰胺');
}
// The ring N and the exocyclic amide N are distinct sites. Include the
// free nitrogen, acylated proline, and a peptide ending in prolinamide.
for (const [tail,e,z] of [['CN','N-methyl','N-甲基'],['CCN','N-ethyl','N-乙基'],
    ['CN(C)','N,N-dimethyl','N,N-二甲基'],['c1ccccc1CN','N-benzyl','N-苄基']]) {
  for (const [st,series] of [['@','L-'],['@@','D-']]) {
    for (const [side,stem,zh] of [['CCC1','prolin','脯氨'],['Cc1ccccc1','phenylalanin','苯丙氨'],
        ['Cc1ccc(O)cc1','tyrosin','酪氨'],['Cc1c[nH]cn1','histidin','组氨'],
        ['Cc1c[nH]c2ccccc12','tryptophan','色氨']]) {
      const chain=tail+'C(=O)[C'+st+'H]('+side+')N'+(stem==='prolin'?'1':'');
      const name=e+'-'+series+stem+'amide', cn=z+'-'+series+zh+'酰胺';
      add(chain,name,cn);
      if(stem==='prolin') {
        add(chain+'C(C)=O','N¹-acetyl-'+name,'N¹-乙酰-'+cn);
        add(chain+'C(=O)CN','glycyl-'+name,'甘氨酰-'+cn.replace('-L-',''));
      }
    }
  }
}
for (const [alcohol,e,z] of [['CO','methyl','甲'],['CCO','ethyl','乙'],['CCCO','propyl','丙'],
    ['CC(C)O','propan-2-yl','异丙'],['CCCCO','butyl','丁'],['c1ccccc1O','phenyl','苯'],
    ['CC(C)(C)O','tert-butyl','叔丁'],['c1ccccc1CO','benzyl','苄']]) {
  for (const [st,series] of [['@','L-'],['@@','D-']]) {
    for (const [side,n,acid,cn] of [['CC(=O)O',4,'aspartate','门冬氨酸'],['CCC(=O)O',5,'glutamate','谷氨酸']])
      add(alcohol+'C(=O)[C'+st+'H]('+side+')N','1-'+e+' '+n+'-hydrogen '+series+acid,series+cn+' 1-'+z+'酯');
  }
}
add('O=C1N[C@@H](CC(C)C)C(=O)NCC(=O)N[C@@H](C)1','cyclo(glycyl-L-alanyl-L-leucyl)','环-(甘氨酰-丙氨酰-亮氨酰-)');
add('O=C1N[C@@H](C)C(=O)NCC(=O)N[C@@H](CC(C)C)1','cyclo(glycyl-L-leucyl-L-alanyl)','环-(甘氨酰-亮氨酰-丙氨酰-)');
for (let n=2;n<=12;n++) add('N1CC(=O)'+'NCC(=O)'.repeat(n-2)+'NCC1=O','cyclo('+'glycyl'.repeat(n)+')','环-('+'甘氨酰-'.repeat(n)+')');
for (let n=9;n<=16;n++) add('NCC(=O)'.repeat(n)+'O','glycyl'.repeat(n-1)+'glycine','甘氨酰'.repeat(n-1)+'甘氨酸');
export const negatives=[
  'NC(C)C(=O)O','NC(CCCN)C(=O)O','N[C@@H]([C@@H](OC)C)C(=O)O',
  'N1CC(=O)NC(C)C1=O','NCC(=O)'.repeat(17)+'O','N1CC(=O)'+'NCC(=O)'.repeat(11)+'NCC1=O',
  'N[C@@H]([13CH3])C(=O)O','N[C@@H](COC#N)C(=O)O','N[C@@H](COC)C(=O)OC#N',
].map(s=>[s,true]);
