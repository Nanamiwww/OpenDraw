// Every mapped atom (:1) must actually donate to the same centre. A
// proligand, a mono-coordinated chelate or an N/O linkage isomer is not
// silently upgraded to a fully chelated species.
export const chelates=[];
const add=(s,en,zh,order='3N')=>chelates.push([s,en,zh,order,true]);
const bi=(s,en,zh)=>add(s,en+'-κ²N,N′',zh+'-κ²N,N′');
const aryl=[
  ['C','methyl','甲基'],['CC','ethyl','乙基'],['CCC','propyl','丙基'],
  ['C(C)(C)C','tert-butyl','叔丁基'],['OC','methoxy','甲氧基'],['OCC','ethoxy','乙氧基'],
  ['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘'],
  ['C#N','cyano','氰基'],['C(F)(F)F','trifluoromethyl','三氟甲基'],['N','amino','氨基'],
  ['N(C)C','dimethylamino','二甲氨基'],['-c4ccccc4','phenyl','苯基'],
  ['-c4ccc(F)cc4','4-fluorophenyl','4-氟苯基'],['-c4ccc(OC)cc4','4-methoxyphenyl','4-甲氧基苯基'],
  ['-c4ccc(Br)cc4','4-bromophenyl','4-溴苯基'],['-c4ccc(C)cc4','4-methylphenyl','4-甲基苯基'],
  ['-c4ccc(C(F)(F)F)cc4','4-(trifluoromethyl)phenyl','4-(三氟甲基)苯基'],
  ['-c4cccs4','thiophen-2-yl','噻吩-2-基'],['-c4ccco4','furan-2-yl','呋喃-2-基'],
  ['C(=O)OC','methoxycarbonyl','甲氧羰基'],['C(=O)OCC','ethoxycarbonyl','乙氧羰基']
];
for (const [arm,en,z] of aryl) {
  const x='('+arm+')', complex=/^(trifluoro|dimethyl|4-|thioph|furan)|carbonyl$/.test(en);
  const wrap=a=>a.includes('(')?'['+a+']':'('+a+')';
  const repeated=complex?'bis'+wrap(en):'di'+(en==='tert-butyl'?'-':'')+en;
  const both=complex?'双'+wrap(z):'二'+z;
  const one=complex?wrap(en):en, single=complex?wrap(z):z;
  for (const [k,left,right] of [[3,'cccc*','c*ccc'],[4,'ccc*c','cc*cc'],[5,'cc*cc','ccc*c'],[6,'c*ccc','cccc*']]) {
    if (en==='methyl' && [4,6].includes(k) || k===4 && en==='tert-butyl') continue;
    const s='[n:1]1'+left.replace('*',x)+'c1-c1'+right.replace('*',x)+'[n:1]1';
    const pair=k+','+k+'′-';
    bi(s,pair+repeated+'-2,2′-bipyridine',pair+both+'-2,2′-联吡啶');
  }
  for (const [l,r,ring] of [
    [2,9,'[n:1]1c*ccc2ccc3ccc*[n:1]c3c12'],
    [3,8,'[n:1]1cc*cc2ccc3cc*c[n:1]c3c12'],
    [4,7,'[n:1]1ccc*c2ccc3c*cc[n:1]c3c12']
  ]) {
    if (l===2 && en==='methyl' || l!==2 && en==='phenyl') continue;
    const pair=l+','+r+'-';
    bi(ring.replaceAll('*',x),pair+repeated+'-1,10-phenanthroline',pair+both+'-1,10-菲咯啉');
  }
  add('[n:1]1ccccc1-c1cc'+x+'cc(-c2cccc[n:1]2)[n:1]1',
    '4′-'+one+'-2,2′:6′,2″-terpyridine-κ³N,N′,N″','4′-'+single+'-2,2′:6′,2″-三联吡啶-κ³N,N′,N″');
  for (const [k,ring] of [[2,'[n:1]1c*cccc1'],[3,'[n:1]1cc*ccc1'],[4,'[n:1]1ccc*cc1']]) {
    if (en==='methyl' || k===4 && ['amino','dimethylamino'].includes(en)) continue;
    const site=['amino','dimethylamino','cyano'].includes(en)?'κN¹':'κN';
    add(ring.replace('*',x),k+'-'+one+'pyridine-'+site,k+'-'+single+'吡啶-'+site);
  }
  add('[n:1]1cc'+x+'ccc1C(=O)[O-:1]','5-'+one+'pyridine-2-carboxylato-κ²N,O','5-'+single+'吡啶-2-羧酸根-κ²N,O','2N');
  add('[n:1]1cc'+x+'cc2cccc([O-:1])c12','3-'+one+'quinolin-8-olato-κ²N,O','3-'+single+'-8-羟基喹啉根-κ²N,O','2N');
  add('[O-:1]C(=O)c1cc'+x+'cc(C(=O)[O-:1])[n:1]1','4-'+one+'pyridine-2,6-dicarboxylato-κ³O,N,O′',
    '4-'+single+'吡啶-2,6-二羧酸根-κ³O,N,O′','2N');
}
// The C-centred anion and the two O-localised enolates are separate,
// explicit graphs. A neutral enol or protonated oxygen is not equivalent.
for (const [a,b,en,zh] of [
  ['C','C','pentane-2,4-dionato','乙酰丙酮根'],
  ['C','CC','hexane-2,4-dionato','己烷-2,4-二酮根'],
  ['CC','CC','heptane-3,5-dionato','庚烷-3,5-二酮根'],
  ['C(F)(F)F','C','1,1,1-trifluoropentane-2,4-dionato','1,1,1-三氟戊烷-2,4-二酮根'],
  ['C(F)(F)F','C(F)(F)F','1,1,1,5,5,5-hexafluoropentane-2,4-dionato','六氟乙酰丙酮根'],
  ['C(C)(C)C','C(C)(C)C','2,2,6,6-tetramethylheptane-3,5-dionato','2,2,6,6-四甲基庚烷-3,5-二酮根'],
  ['c1ccccc1','c1ccccc1','1,3-diphenylpropane-1,3-dionato','二苯甲酰甲烷根'],
  ['c1ccccc1','C','1-phenylbutane-1,3-dionato','苯甲酰丙酮根'],
  ['c1ccccc1','C(F)(F)F','4,4,4-trifluoro-1-phenylbutane-1,3-dionato','4,4,4-三氟-1-苯基丁烷-1,3-二酮根'],
  ['c1cccs1','C(F)(F)F','4,4,4-trifluoro-1-(thiophen-2-yl)butane-1,3-dionato','噻吩甲酰三氟丙酮根'],
  ['c1ccco1','C(F)(F)F','4,4,4-trifluoro-1-(furan-2-yl)butane-1,3-dionato','呋喃甲酰三氟丙酮根']
]) {
  const name=a==='C' && b==='C'?[en,zh]:[en+'-κ²O,O′',zh+'-κ²O,O′'];
  add('[O:1]=C('+a+')[CH-]C(=[O:1])'+b,...name,'2O');
  if (a==='C' && b==='C') continue;
  for (const [r,l] of a===b?[[a,b]]:[[a,b],[b,a]])
    add('[O:1]=C('+r+')C=C([O-:1])'+l,...name,'2O');
}
for (const [el,e,z] of [['O','oxa','氧'],['S','thia','硫'],['NH','aza','氮']]) {
  for (const [n,num,word,cn] of [[3,'tri','nonane','九'],[4,'tetra','dodecane','十二'],[5,'penta','pentadecane','十五'],[6,'hexa','octadecane','十八']]) {
    if (el==='NH' && n===4 || el==='O' && n>=4) continue;
    const prefix=Array.from({length:n},(_,k)=>3*k+1).join(',')+'-',dent='κ'+'⁰¹²³⁴⁵⁶'[n]+el[0];
    add('['+el+':1]1CC'+('['+el+':1]CC').repeat(n-1)+'1',prefix+num+e+'cyclo'+word+'-'+dent,
      prefix+'零一二三四五六'[n]+z+'杂环'+cn+'烷-'+dent,'3'+el[0]);
  }
}
for (const [r,e,z] of [['C','methyl','甲基'],['CC','ethyl','乙基'],['CCC','propyl','丙基'],['c1ccccc1','phenyl','苯基']]) {
  add('[P:1](O'+r+')(O'+r+')O'+r,'tri'+e+' phosphite-κP','亚磷酸三'+z.slice(0,-1)+'酯-κP','3P');
  for (const [k,base,zh] of [[1,'methane','甲烷'],[2,'ethane','乙烷'],[3,'propane','丙烷'],[4,'butane','丁烷'],[5,'pentane','戊烷']]) {
    if (k===2 && e==='methyl' || e==='phenyl' && k<4) continue;
    const first='[P:1]('+r+')('+r+')', loc=k===1?'':'1,'+k+'-';
    add(first+'C'.repeat(k)+first,loc+'bis(di'+e+'phosphanyl)'+base+'-κ²P,P′',
      loc+'双(二'+z+'膦基)'+zh+'-κ²P,P′','3P');
  }
}
for (const [s,en,zh] of [
  ['[O-:1]C(=O)c1ccccc1[O-:1]','2-oxidobenzoato-κ²O,O′','2-氧负离子基苯甲酸根-κ²O,O′'],
  ['[O-:1]c1ccccc1C=[O:1]','2-formylphenolato-κ²O,O′','2-甲酰基苯酚根-κ²O,O′'],
  ['[O-:1]c1ccccc1C(=[O:1])C','2-acetylphenolato-κ²O,O′','2-乙酰基苯酚根-κ²O,O′'],
  ['[O-:1]C(=O)c1ccccc1C(=O)[O-:1]','phthalato-κ²O,O′','邻苯二甲酸根-κ²O,O′']
]) add(s,en,zh,'2O');
