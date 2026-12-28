export const cases=[];
const add=(s,en,zh)=>cases.push([s,en,zh,{opsin:true}]);
const simple=[['C','methyl','甲基'],['CC','ethyl','乙基'],['CCC','propyl','丙基'],['CCCC','butyl','丁基'],
  ['c1ccccc1','phenyl','苯基'],['C1CC1','cyclopropyl','环丙基'],['C1CCCCC1','cyclohexyl','环己基']];
const aryl=[['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘'],['C','methyl','甲基'],
 ['OC','methoxy','甲氧基'],['C#N','cyano','氰基'],['N','amino','氨基'],['[N+](=O)[O-]','nitro','硝基']];
const arms=[['N','','','',0]];
for (const [s,e,z] of simple) for(const k of [1,2])
  arms.push(['N'+('('+s+')').repeat(k),e,e,z,k]);
for(const [x,w,c] of aryl) for (const [pos,start,end] of [[2,'c1c','cccc1'],[3,'c1cc','ccc1'],[4,'c1ccc','cc1']]) {
  if (w==='nitro') continue; // charged resonance requires separate perception
  const nm=pos+'-'+w+'phenyl';
  arms.push(['N('+start+'('+x+')'+end+')',w+'phenyl'+pos,'('+nm+')','('+pos+'-'+c+'苯基)',1]);
}
arms.sort((a,b)=>b[4]-a[4] || a[1].localeCompare(b[1],'en'));
const zm=['','','二','三','四'],em=['','','di','tri','tetra'];
for (const [a,x] of arms.entries()) for (const [b,y] of arms.entries()) {
  if (b<a) continue;
  for (const [body,e,z,n] of [
    ['C(=N)NC(=N)','biguanide','双胍',5],['C(=O)NC(=O)','biuret','缩二脲',5],
    ['C(=S)NC(=S)','2,4-dithiobiuret','2,4-二硫代缩二脲',5],
    ['C(=O)NC(=O)NC(=O)','triuret','缩三脲',7],['C(=S)NC(=S)NC(=S)','2,4,6-trithiotriuret','2,4,6-三硫代缩三脲',7],
  ]) {
    const locs=new Map();
    for (const [arm,loc] of [[x,1],[y,n]]) {
      if (!arm[4]) continue;
      if (!locs.has(arm[1])) locs.set(arm[1],{arm,ls:[]});
      locs.get(arm[1]).ls.push(...Array(arm[4]).fill(loc));
    }
    const format=(lang)=>{
      const fragments=[...locs.keys()].sort().map(key=>{
        const {ls,arm}=locs.get(key),k=ls.length;
        const mult=lang===2 && k===2 && arm[2].startsWith('(')?'bis':(lang===2?em:zm)[k];
        return ls.join(',')+'-'+mult+arm[lang];
      });
      const base=lang===2?e:z;
      return fragments.join('-')+(fragments.length && /^\d/.test(base)?'-':'')+base;
    };
    add(x[0]+body+y[0],format(2),format(3));
  }
}
for (const [s,e,z] of simple) {
  for (const [x,en,zh] of [['N','biguanide','双胍'],['O','biuret','缩二脲']])
    add('N('+s+')('+s+')C(='+x+')N('+s+')C(='+x+')N','1,1,3-tri'+e+en,'1,1,3-三'+z+zh);
  for (const [x,en,zh] of [['N','guanidine','胍']])
    add('N('+s+')('+s+')C(='+x+'C#N)N',e<'cyano'?'1,1-di'+e+'-2-cyano'+en:'2-cyano-1,1-di'+e+en,e<'cyano'?'1,1-二'+z+'-2-氰基'+zh:'2-氰基-1,1-二'+z+zh);
}
add('N#CNC(=O)NC#N','N,N′-dicyanourea','N,N′-二氰基脲');
add('N#CNC(=S)NC#N','N,N′-dicyanothiourea','N,N′-二氰基硫脲');
add('NC(=S)NNC(=S)N','hydrazine-1,2-dicarbothioamide','肼-1,2-二硫代甲酰胺');
add('N/C(C)=N/O','(E)-N′-hydroxyethanimidamide','(E)-N′-羟基乙脒');
add('N/C(C)=N\\O','(Z)-N′-hydroxyethanimidamide','(Z)-N′-羟基乙脒');
for(const [i,name] of ['ethan','propan','butan','pentan','hexan','heptan','octan','nonan','decan'].entries())
  for(const [tail,nm,zh] of [['','hydroxy','羟基'],['C','methoxy','甲氧基'],['CC','ethoxy','乙氧基'],['CCC','propoxy','丙氧基'],['CCCC','butoxy','丁氧基']])
    add('C'.repeat(i+2)+'(=NO'+tail+')N','N′-'+nm+name+'imidamide','N′-'+zh+'乙丙丁戊己庚辛壬癸'[i]+'脒');
add('NC(=NO)c1ccccc1','N′-hydroxybenzimidamide','N′-羟基苯甲脒');
// CCS 2017, table 6-5. The former exclusion is now a positive case.
add('NC(=N)NC(=N)NC(=N)N','triguanide','缩三胍');
export const negatives=[
 ['CNC(=N)NC(=N)N[13CH3]'],['NC(=O)NC(=O)NC(=S)N'],['N1C(=N)NC(=N)NCC1'],
 ['NC(=O)N(C(=O)N)C(=O)N'],['CC(=N[18OH])N'],['N#CNC(=O)NC(=N)NC#N'],
 ['NC(=N)NNC(=N)N'],['[18O]=C(N)NC(=O)N'],
];
