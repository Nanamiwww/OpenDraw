// Reference orientation of the glycerol, phosphoserine and inositol parts:
// IUPAC Lip-2 and ChEBI 89731 / 78765 / 53210. Independent strings start
// at different chain ends. Never infer sn numbering without stereochemistry.
export const cases=[],negatives=[];
const add=(s,en,zh,key)=>cases.push([s,en,zh,{bio:true,key}]);
const acids=[
 ['CCCCCCCC','octanoyl','辛酰','octanoic acid'],
 ['CCCCCCCCCC','decanoyl','癸酰','decanoic acid'],
 ['CCCCCCCCCCCC','lauroyl','月桂酰','lauric acid'],
 ['CCCCCCCCCCCCCC','myristoyl','肉豆蔻酰','myristic acid'],
 ['CCCCCCCCCCCCCCCC','palmitoyl','棕榈酰','palmitic acid'],
 ['CCCCCCCCCCCCCCCCCC','stearoyl','硬脂酰','stearic acid'],
 ['CCCCCCCCCCCCCCCCCCCC','arachidoyl','花生酰','arachidic acid'],
 ['CCCCCCCCCCCCCCCCCCCCCC','behenoyl','山嵛酰','behenic acid'],
 ['CCCCCCCCCCCCCCCCCCCCCCCC','lignoceroyl','木蜡酰','lignoceric acid'],
 ['CCCCCC/C=C\\CCCCCCCC','palmitoleoyl','棕榈油酰','palmitoleic acid'],
 ['CCCCCCCC/C=C\\CCCCCCCC','oleoyl','油酰','oleic acid'],
 ['CCCCCCCC/C=C/CCCCCCCC','elaidoyl','反油酰','elaidic acid'],
 ['CCCCC/C=C\\C/C=C\\CCCCCCCC','linoleoyl','亚油酰','linoleic acid'],
 ['CC/C=C\\C/C=C\\C/C=C\\CCCCCCCC','α-linolenoyl','α-亚麻酰','α-linolenic acid'],
 ['CCCCC/C=C\\C/C=C\\C/C=C\\CCCCC','γ-linolenoyl','γ-亚麻酰','γ-linolenic acid'],
 ['CCCCC/C=C\\C/C=C\\C/C=C\\C/C=C\\CCCC','arachidonoyl','花生四烯酰','arachidonic acid'],
 ['CC/C=C\\C/C=C\\C/C=C\\C/C=C\\C/C=C\\CCCC','eicosapentaenoyl','(5Z,8Z,11Z,14Z,17Z)-二十碳五烯酰','eicosapentaenoic acid'],
 ['CC/C=C\\C/C=C\\C/C=C\\C/C=C\\C/C=C\\C/C=C\\CCC','docosahexaenoyl','(4Z,7Z,10Z,13Z,16Z,19Z)-二十二碳六烯酰','docosahexaenoic acid'],
];
const heads=[
 ['[O-]','CC[N+](C)(C)C','phosphocholine','磷酰胆碱'],
 ['[O-]','CC[NH3+]','phosphoethanolamine zwitterion','磷酰氨基乙醇(两性离子)'],
 ['[O-]','C[C@H]([NH3+])C(=O)[O-]','phospho-L-serine(1−)','磷酰-L-丝氨酸(1−)'],
 ['[O-]','C[C@@H](O)CO','phospho-(1′-sn-glycerol)(1−)','磷酰-(1′-sn-甘油)(1−)'],
 ['[O-]','[C@@H]1[C@H](O)[C@H](O)[C@@H](O)[C@H](O)[C@H]1O','phospho-1D-myo-inositol(1−)','磷酰-1D-myo-肌醇(1−)'],
 ['O','','phosphate','磷酸'],
 ['[O-]','CC[NH2+]C','phospho-N-methylethanolamine','磷酰-N-甲基氨基乙醇'],
 ['[O-]','CC[NH+](C)C','phospho-N,N-dimethylethanolamine','磷酰-N,N-二甲基氨基乙醇']
];
const reverse=s=>'C(=O)'+s.slice(0,-1).split('').reverse().join('');
for(const [i,[a,e,z,acid]] of acids.entries()) {
  const ac=a+'(=O)', g=reverse(a),cn=z.slice(0,-1)+'酸';
  add(ac+'O',acid,cn);
  add(ac+'[O-]',acid.replace(/ic acid$/,'ate'),cn+'根离子');
  add(ac+'OC','methyl '+acid.replace(/ic acid$/,'ate'),cn+'甲酯');
  add(ac+'OCC','ethyl '+acid.replace(/ic acid$/,'ate'),cn+'乙酯');
  add(ac+'N',acid.replace(/ic acid$/,'amide'),z+'胺');
  add(ac+'NCCO','N-'+e+'ethanolamine','N-'+z+'乙醇胺');
  add(ac+'NCC(=O)O','N-'+e+'glycine','N-'+z+'甘氨酸');
  add(ac+'NCCS(=O)(=O)O','N-'+e+'taurine','N-'+z+'牛磺酸');
  for (const [mark,L] of [['@','L'],['@@','D']])
    add(ac+'O[C'+mark+'H](CC(=O)[O-])C[N+](C)(C)C','O-'+e+'-'+L+'-carnitine','O-'+z+'-'+L+'-肉碱');
  for (const [x,name,zh] of [['CCCCCCCCCCCCC/C=C/','sphingosine','鞘氨醇'],['CCCCCCCCCCCCCCC','sphinganine','鞘氨醇烷']]) {
    add(x+'[C@@H](O)[C@H](CO)N'+g,'N-'+e+name,'N-'+z+'基'+zh);
    add(x+'[C@@H](O)[C@H](COP(=O)([O-])OCC[N+](C)(C)C)N'+g,'N-'+e+name+'-1-phosphocholine','N-'+z+'基'+zh+'-1-磷酰胆碱');
  }
  add(ac+'OCC(CO'+g+')O'+g,'1,2,3-tri'+e+'glycerol','三-O-'+z+'基甘油');
  add('OCC(CO)O'+g,'2-'+e+'glycerol','2-O-'+z+'基甘油');
  add(ac+'OC[C@H](CO)O','1-'+e+'-sn-glycerol','1-O-'+z+'基-sn-甘油');
  add(ac+'OC[C@@H](CO)O','3-'+e+'-sn-glycerol','3-O-'+z+'基-sn-甘油');
  for(const [k,[oxygen,branch,head,ch]] of heads.entries()) {
    const tail='COP(=O)('+oxygen+')O'+branch;
    add(ac+'OC[C@H]('+tail+')O','1-'+e+'-sn-glycero-3-'+head,'1-'+z+'基-sn-甘油-3-'+ch);
    add(ac+'O[C@H](CO)'+tail,'2-'+e+'-sn-glycero-3-'+head,'2-'+z+'基-sn-甘油-3-'+ch);
    for(const [j,[b,f,y]] of acids.entries()) {
      if (i>=12 && j>=12 && i!==j) continue;
      const ef=i===j?'1,2-di'+e:'1-'+e+'-2-'+f, zy=i===j?'1,2-二('+z+'基)':'1-'+z+'基-2-'+y+'基';
      const key=k===0 && i===9 && j===4?'IPMVHVDAYPUFKH-WYRBGLKBSA-N':
        k===4 && i===10 && j===15?'SHIZRFSRTKXRQL-PJBFRWFCSA-M':undefined;
      add(b+'(=O)O[C@H](CO'+g+')'+tail,ef+'-sn-glycero-3-'+head,zy+'-sn-甘油-3-'+ch,key);
    }
  }
}
add('CCC(=O)O[C@H](CC(=O)[O-])C[N+](C)(C)C','O-propanoyl-L-carnitine','O-丙酰-L-肉碱','UFAHZIUFPNSHSL-MRVPVSSYSA-N');
const pc='COP(=O)([O-])OCC[N+](C)(C)C';
for (const mark of ['C','[C@@H]']) negatives.push(['CCCCCCCCCCCCCCCC(=O)OC'+mark+'('+pc+')OC(=O)CCCCCCCCCCCCCCC',true]);
for (const s of ['CCCCCCCCC=CCCCCCCCC(=O)O','CCCCCCCC/C=C\\CCCCCCCCC(=O)O','CCCCCCCCCCCCCCCC(=O)OC(C[N+](C)(C)C)CC(=O)[O-]',
 'CCCCCCCCCCCCCCCC(=O)OC[C@H](COP(=O)([O-])OC[C@@H]([NH3+])C(=O)[O-])OC(=O)CCCCCCC',
 'CCCCCCCCCCCCCCCC(=O)OC[C@H](COP(=O)([O-])OC[C@H](O)CO)OC(=O)CCCCCCC',
 'CCCCCC(O)CCCCCCCC(=O)O','CCCCCCC[C@@H](O)CCCCCCC(=O)O','CCCCCCCCCCCCCCC[13C](=O)O',
 'CCCCCCCCCCCCC/C=C\\[C@@H](O)[C@H](CO)NC(=O)CCCCCCCCCCCCCCC',
 'CCCCCCCCCCCCC/C=C/[C@H](O)[C@H](CO)NC(=O)CCCCCCCCCCCCCCC']) negatives.push([s,true]);
