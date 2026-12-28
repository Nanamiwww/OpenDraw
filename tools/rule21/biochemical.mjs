export const cases=[],negatives=[];
const add=(s,en,zh)=>cases.push([s,en,zh,{bio:true}]);
const A='C1=NC(=C2C(=N1)N(C=N2)*)N',G='C1=NC2=C(N1*)N=C(NC2=O)N';
const C='C1=CN(C(=O)N=C1N)*',U='C1=CN(C(=O)NC1=O)*',I='C1=NC2=C(N1*)N=CNC2=O';
function sugar(base,x='O',y='O',z='O') {
  return base.replace('*','[C@H]3'+(x?'[C@@H]':'C')+'([C@@H]([C@H](O3)C'+z+')'+y+')'+x);
}
const mono='OP(O)(O)=O',dip='OP(O)(OP(O)(O)=O)=O',tri='OP(O)(OP(O)(OP(O)(O)=O)=O)=O';
const series=[[A,'adenosine','腺苷'],[G,'guanosine','鸟苷'],[C,'cytidine','胞苷'],[U,'uridine','尿苷'],
  [I,'inosine','肌苷'],['C1=NC2=C(N1*)NC(=O)NC2=O','xanthosine','黄苷']];
const modified=[];
for(const [el,x,z] of [['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘']]) {
  for(const [s,en,zh] of [series[0],series[1],series[4]]) {
    const b=s===A?A.replace('C=N2', 'C('+el+')=N2'):el+s;
    modified.push([b,'8-'+x,'8-'+z,en,zh]);
  }
  modified.push([el+A,'2-'+x,'2-'+z,'adenosine','腺苷']);
}
for(const [r,en,zh] of [['CC','ethyl','乙基'],['C=C','vinyl','乙烯基'],['C#C','ethynyl','乙炔基'],
 ['N#C','cyano','氰基'],['O=C','formyl','甲酰'],['OC(=O)','carboxy','羧基'],['NC(=O)','carbamoyl','氨甲酰'],
 ['N','amino','氨基'],['c4ccccc4','phenyl','苯基'],['CO','methoxy','甲氧基']])
  for (const [s,stem,z] of series.slice(2,4)) modified.push([r+s,'5-'+en,'5-'+zh,stem,z]);
for (const [r,en,zh] of [['CC','ethyl','乙基'],['CCC','propyl','丙基'],['CC=C','allyl','烯丙基'],['CC#C','(prop-2-yn-1-yl)','(丙-2-炔-1-基)'],
 ['Cc4ccccc4','benzyl','苄基'],['C(C)=O','acetyl','乙酰'],['C(=O)c4ccccc4','benzoyl','苯甲酰']]) {
  for(const [j,site] of ['N⁶-','N²-','N⁴-'].entries()) {
    const [base,stem,z]=series[j],s=j===2?base.replace('C1N','C1N'+r):base+r;
    modified.push([s,site+en,site+zh,stem,z]);
  }
  if(r==='CCC')continue;
  for (const [s,stem,z] of series) for(const k of [2,3,5]) {
    const slots=['O','O','O']; slots[[2,3,5].indexOf(k)]='O'+r;
    const name=k+'′-O-'+en+stem,cn=k+'′-O-'+zh+z;
    add(sugar(s,...slots),name,cn);
    if(k===5)continue;
    slots[2]=mono;add(sugar(s,...slots),name+' 5′-monophosphate',cn+'-5′-单磷酸');
  }
}
for(const [base,pre,cn,en,zh] of modified) for(const deoxy of [false,true]) {
  const first=/^(?:\d-(?:amino|bromo|chloro|cyano|carb)|N.-(?:acetyl|allyl|benz))/u.test(pre);
  const name=(deoxy?(first?pre+'-2′-deoxy':'2′-deoxy-'+pre):pre)+en;
  const ch=(deoxy?(first?cn+'-2′-脱氧':'2′-脱氧-'+cn):cn)+zh;
  const x=deoxy?'':'O';
  add(sugar(base,x),name,ch);
  for (const [kind,suffix,z] of [[mono,'monophosphate','单磷酸'],[dip,'(trihydrogen diphosphate)','(二磷酸三氢酯)'],
      [tri,'(tetrahydrogen triphosphate)','(三磷酸四氢酯)']])
    add(sugar(base,x,'O',kind),name+' 5′-'+suffix,ch+'-5′-'+z);
  add(sugar(base,x,mono),name+' 3′-monophosphate',ch+'-3′-单磷酸');
  add(sugar(base,x,'OP4(O)=O','O4'),name+' 3′,5′-cyclic phosphate',ch+'-3′,5′-环磷酸');
}
for(const [st,L] of [['@','L'],['@@','D']]) {
  for(const [r,en,zh] of [['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘'],
    ['C','methyl','甲基'],['N','amino','氨基'],['C#N','cyano','氰基'],['C(F)(F)F','(trifluoromethyl)','(三氟甲基)'],['[N+]([O-])=O','nitro','硝基']]) {
    for(const k of [2,3,4]) {
      const side='Cc1'+'c'.repeat(k-1)+'('+r+')'+'c'.repeat(6-k)+'1';
      const name=k+'-'+en+'-'+L+'-phenylalanine', cn=k+'-'+zh+'-'+L+'-苯丙氨酸';
      const s='O=C(O)[C'+st+'H]('+side+')N';
      add(s,name,cn);
      add(s+'C(=O)CN','glycyl-'+name,'甘氨酰-'+cn);
      add(s.replace('O=C(O)','O=C([O-])').replace(/N$/,'[NH3+]'),name+' zwitterion',cn+'两性离子');
    }
    if(r.length>2||r==='C'||r==='N')continue;
    for (const count of [1,2]) {
      const prefix=count===1?'3-':'3,5-';
      add('O=C(O)[C'+st+'H](Cc1cc('+r+')c(O)c'+(count===2?'('+r+')':'')+'c1)N',
        prefix+(count===2?'di':'')+en+'-'+L+'-tyrosine',prefix+(count===2?'二':'')+zh+'-'+L+'-酪氨酸');
    }
  }
  for(const [s,name,z] of [['C','alanine','丙氨酸'],['CC(C)C','leucine','亮氨酸'],['C(C)C','valine','缬氨酸'],
      ['CO','serine','丝氨酸'],['Cc1ccccc1','phenylalanine','苯丙氨酸'],['Cc1ccc(O)cc1','tyrosine','酪氨酸']]) {
    for (const [n,e,y] of [['C(=O)OCC=C','(allyloxycarbonyl)','(烯丙氧羰基)'],['C(=O)CCl','(chloroacetyl)','(氯乙酰)'],
      ['C(=O)CBr','(bromoacetyl)','(溴乙酰)'],['S(=O)(=O)C','(methanesulfonyl)','(甲磺酰)'],
      ['S(=O)(=O)c1ccc(C)cc1','(4-methylbenzenesulfonyl)','(4-甲基苯磺酰)']]) {
      const draw='C(=O)[C'+st+'H]('+s+')N'+n;
      add('O'+draw,'N-'+e+'-'+L+'-'+name,'N-'+y+'-'+L+'-'+z);
      add('C=CCO'+draw,'allyl N-'+e+'-'+L+'-'+name.slice(0,-1)+'ate','N-'+y+'-'+L+'-'+z+'烯丙酯');
    }
  }
}
for(const s of [
  sugar('Br'+A).replace('[C@H]3','[C@@H]3'),sugar('Br'+G).replace('Br','[81Br]'),sugar('Cl'+A,'','O',tri).replace('[C@H]3','C3'),
  'N[C@@H](Cc1cc(Br)c(Cl)cc1)C(=O)O','NC(Cc1ccc(Br)cc1)C(=O)O','N[C@@H](Cc1ccc([81Br])cc1)C(=O)O',
  'O=C(O)C(Cc1ccc(I)cc1)NC(=O)CN','NC(COCC=C)C(=O)O']) negatives.push([s,true]);
