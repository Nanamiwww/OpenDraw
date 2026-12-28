// Explicit dative closures from the free ligand. Rings start at 7 so
// coordination sites 1..6 refer to the metal and cannot be conflated.
export const cases=[],negatives=[];
const metals=[
 ['Cu+','copper(I)','铜(I)',4],['Zn+2','zinc(II)','锌(II)',4],['Cd+2','cadmium(II)','镉(II)',4],
 ['Ni+2','nickel(II)','镍(II)',4],['Pt+2','platinum(II)','铂(II)',4],['Pd+2','palladium(II)','钯(II)',4],
 ['Fe+2','iron(II)','铁(II)',6],['Ru+2','ruthenium(II)','钌(II)',6],['Os+2','osmium(II)','锇(II)',6],
 ['Co+3','cobalt(III)','钴(III)',6],['Cr+3','chromium(III)','铬(III)',6],['Rh+3','rhodium(III)','铑(III)',6],
 ['Mn+2','manganese(II)','锰(II)',6],['Ir+3','iridium(III)','铱(III)',6]
];
const complex=(m,ls)=>{
  let n=0;
  const parts=ls.map(s=>s.replaceAll('@',()=>'->'+(++n)));
  return '['+m+']'+'123456'.slice(0,n)+'.'+parts.join('.');
};
const wrap=x=>x.includes('(')?'['+x+']':'('+x+')';
function test(ligand,e,z,d=2) {
  for (const [m,name,metal,n] of metals) {
    if(n%d) continue;
    const k=n/d;
    const s=complex(m,Array(k).fill(ligand));
    cases.push([s,['','','bis','tris','tetrakis','','hexakis'][k]+wrap(e)+name,
      ['','','二','三','四','','六'][k]+wrap(z)+'合'+metal+'离子']);
  }
}
const arms=[
 ['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘'],['OC','methoxy','甲氧基'],
 ['OCC','ethoxy','乙氧基'],['CC','ethyl','乙基'],['CCC','propyl','丙基'],['C#N','cyano','氰基'],['N','amino','氨基'],
 ['-c9ccccc9','phenyl','苯基'],['-c9ccc(F)cc9','4-fluorophenyl','4-氟苯基',true],
 ['-c9ccc(Br)cc9','4-bromophenyl','4-溴苯基',true],['-c9ccc(C)cc9','4-methylphenyl','4-甲基苯基',true],
 ['-c9ccc(OC)cc9','4-methoxyphenyl','4-甲氧基苯基',true],
 ['C(F)(F)F','trifluoromethyl','三氟甲基',true],['N(C)C','dimethylamino','二甲氨基',true],
 ['-c9cccs9','thiophen-2-yl','噻吩-2-基',true],['-c9ccco9','furan-2-yl','呋喃-2-基',true],
 ['C(=O)OC','methoxycarbonyl','甲氧羰基',true],['C(=O)OCC','ethoxycarbonyl','乙氧羰基',true]
];
for(const [arm,e,z,brackets] of arms) {
  const x='('+arm+')',pair=brackets?'bis('+e+')':'di'+e,cn=brackets?'双('+z+')':'二'+z;
  for(const k of [3,4,5,6]) {
    const half='c'.repeat(k-2)+x+'c'.repeat(6-k),p=k+','+k+'′-';
    const l='n@7'+'c'.repeat(7-k)+x+'c'.repeat(k-2)+'7-c7'+half+'n@7';
    test(l,p+pair+'-2,2′-bipyridine-κ²N,N′',p+cn+'-2,2′-联吡啶-κ²N,N′');
  }
  for(const k of [2,3,4]) {
    if(k!==2 && e==='phenyl')continue;
    const p=k+','+(11-k)+'-';
    const ligand='n@7'+'c'.repeat(k-1)+x+'c'.repeat(4-k)+'c8ccc%10'+'c'.repeat(5-k)+x+'c'.repeat(k-2)+'n@c%10c78';
    test(ligand,p+pair+'-1,10-phenanthroline-κ²N,N′',p+cn+'-1,10-菲咯啉-κ²N,N′');
  }
  test('n@7ccccc7-c7cc'+x+'cc(-c8ccccn@8)n@7','4′-'+(brackets?'('+e+')':e)+'-2,2′:6′,2″-terpyridine-κ³N,N′,N″',
    '4′-'+(brackets?'('+z+')':z)+'-2,2′:6′,2″-三联吡啶-κ³N,N′,N″',3);
  if (e==='phenyl'||brackets||e==='amino')continue;
  for (const loc of [2,3,4]) {
    const ligand='n@7'+'c'.repeat(loc-1)+x+'c'.repeat(6-loc)+'7';
    const site=e==='cyano'?'κN¹':'κN';
    test(ligand,loc+'-'+e+'pyridine-'+site,loc+'-'+z+'吡啶-'+site,1);
  }
}
for (const [s,n,z] of [
 ['N@7CCN@CCN@CC7','1,4,7-triazacyclononane-κ³N','1,4,7-三氮杂环九烷-κ³N'],
 ['S@7CCS@CCS@CC7','1,4,7-trithiacyclononane-κ³S','1,4,7-三硫杂环九烷-κ³S']
]) test(s,n,z,3);
for (const [a,b,e,z] of [['C','C','pentane-2,4-dionato','乙酰丙酮根'],
  ['FC(F)(F)','C(F)(F)F','1,1,1,5,5,5-hexafluoropentane-2,4-dionato-κ²O,O′','六氟乙酰丙酮根-κ²O,O′'],
  ['c7cccs7','C(F)(F)F','4,4,4-trifluoro-1-(thiophen-2-yl)butane-1,3-dionato-κ²O,O′','噻吩甲酰三氟丙酮根-κ²O,O′'],
  ['c7ccccc7','c7ccccc7','1,3-diphenylpropane-1,3-dionato-κ²O,O′','二苯甲酰甲烷根-κ²O,O′']]) {
  const ligand='O@=C('+a.replace('FC(F)(F)','C(F)(F)F')+')[CH-]C(=O@)'+b;
  for (const [sym,metal,zh] of [['Eu','europium','铕'],['Tb','terbium','铽'],['Sm','samarium','钐'],
    ['Dy','dysprosium','镝'],['Y','yttrium','钇'],['La','lanthanum','镧'],['Gd','gadolinium','钆'],['Al','aluminium','铝']]) {
    if (sym==='Al') continue;
    cases.push([complex(sym+'+3',Array(3).fill(ligand)),'tris'+wrap(e)+metal+'(III)','三'+wrap(z)+'合'+zh+'(III)']);
  }
}
for (const s of ['n@7cc(Cl)ccc7-c7cc(Cl)ccn@7','n@7ccc(Br)cc7-c7cc(Cl)ccn@7','n@7ccc(Br)cc7-c7cc(Br)cn@c7',
 'n@7ccc(I)cc7-c7cn@c(I)cc7','n@7ccc(F)cc7-c7cc(Cl)ccn@7'])
  negatives.push([complex('Zn+2',[s,'O@','O@'])]);
negatives.push([complex('Zn+2',['n@7ccc(Br)cc7-c7cc(Br)ccn7','O@','O@','O@'])]);
