// C1′ to C4′ traversal. The reference names and SMILES are built separately
// from the runtime's base- and sugar-template library.
export const cases=[];
const key=new Map([
  ['5-bromo-2′-deoxyuridine','WOVKYSAHUYNSMH-RRKCRQDMSA-N'], // ChEBI 472552
  ['3′-deoxyinosine','RPZDLTVHZJHPAW-BAJZRUMYSA-N'], // ChEBI 229694
  ['2′-deoxyinosine 5′-monophosphate','PHNGFPPXDJJADG-RRKCRQDMSA-N'], // ChEBI 28806
  ['inosine 3′,5′-cyclic phosphate','DMJWGQPYNRPLGA-KQYNXXCUSA-N'], // ChEBI 27541
  ['adenosine 5′-monophosphate','UDMBCSSLTHHNCD-KQYNXXCUSA-N'], // ChEBI 16027
  ['adenosine 5′-(tetrahydrogen triphosphate)','ZKHQWZAMYRWXGA-KQYNXXCUSA-N'], // ChEBI 15422
]);
const add=(s,en,zh,both=false)=>cases.push([s,en,zh,{bio:true,both,key:key.get(en)}]);
const a='C1=NC(=C2C(=N1)N(C=N2)*)N', g='C1=NC2=C(N1*)N=C(NC2=O)N';
const c='C1=CN(C(=O)N=C1N)*', u='C1=CN(C(=O)NC1=O)*';
const bases=[
  [a,'adenosine','腺苷'],[g,'guanosine','鸟苷'],[c,'cytidine','胞苷'],[u,'uridine','尿苷'],
  ['C1=NC2=C(N1*)N=CNC2=O','inosine','肌苷'],['C1=NC2=C(N1*)NC(=O)NC2=O','xanthosine','黄苷'],
  ['C'+c,'5-methylcytidine','5-甲基胞苷'],['OC'+c,'5-(hydroxymethyl)cytidine','5-(羟甲基)胞苷'],
  [a+'C','N⁶-methyladenosine','N⁶-甲基腺苷'],[a+'(C)C','N⁶,N⁶-dimethyladenosine','N⁶,N⁶-二甲基腺苷'],
  [g+'C','N²-methylguanosine','N²-甲基鸟苷'],[g.replace('NC2=O','N(C)C2=O'),'1-methylguanosine','1-甲基鸟苷'],
  [c.replace('C1N','C1NC'),'N⁴-methylcytidine','N⁴-甲基胞苷'],['C'+u,'5-methyluridine','5-甲基尿苷'],
];
for (const [el,e,z] of [['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘']]) {
  bases.push([el+c,'5-'+e+'cytidine','5-'+z+'胞苷'],[el+u,'5-'+e+'uridine','5-'+z+'尿苷']);
}
function draw(base,two='O',three='O',five='O') {
  const c4='[C@H](O3)C'+five;
  const c3=three?'[C@@H]('+c4+')'+three:'C'+c4;
  const c2=two?'[C@@H]('+c3+')'+two:'C'+c3;
  return base.replace('*','[C@H]3'+c2);
}
const mono='OP(O)(O)=O', di='OP(O)(OP(O)(O)=O)=O', tri='OP(O)(OP(O)(OP(O)(O)=O)=O)=O';
const m1='OP(O)([O-])=O', m2='OP([O-])([O-])=O';
const d3='OP([O-])(OP([O-])([O-])=O)=O',t4='OP([O-])(OP([O-])(OP([O-])([O-])=O)=O)=O';
for (const [i,[base,name,zh]] of bases.entries()) {
  for (const d of [false,true]) {
    const head=d?'':'O', modified=i>=6;
    let en=name, cn=zh;
    if (d) {
      if (name==='5-methyluridine') { en='thymidine'; cn='胸苷'; }
      else if (/^(Cl|Br)/.test(base)) {
        const root=name.endsWith('cytidine')?'cytidine':'uridine';
        en=name.slice(0,-root.length)+'-2′-deoxy'+root;
        cn=zh.slice(0,-2)+'-2′-脱氧'+zh.slice(-2);
      } else { en='2′-deoxy'+(modified?'-':'')+en; cn='2′-脱氧'+(modified?'-':'')+cn; }
    }
    const x=(pos,chain)=>draw(base,pos===2?chain:head,pos===3?chain:'O',pos===5?chain:'O');
    if (i>=4) add(draw(base,head),en,cn);
    for (const loc of d?[3,5]:[2,3,5]) {
      const e=en+' '+loc+'′-',z=cn+'-'+loc+'′-';
      for (const [p,n,h] of [[mono,'monophosphate','单磷酸'],[di,'(trihydrogen diphosphate)','(二磷酸三氢酯)'],
          [tri,'(tetrahydrogen triphosphate)','(三磷酸四氢酯)']]) add(x(loc,p),e+n,z+h);
      for (const [p,q,n,h] of [[m1,1,'monophosphate','单磷酸'],[m2,2,'monophosphate','单磷酸'],
          [d3,3,'diphosphate','二磷酸'],[t4,4,'triphosphate','三磷酸']]) {
        const sign='('+q+'−)';
        add(x(loc,p),e+n+sign,z+h+'根'+sign);
        if (loc===5 && i<6) {
          for (const [sym,word,metal] of [['Na','sodium','钠'],['K','potassium','钾'],['Li','lithium','锂']]) {
            add(('['+sym+'+].').repeat(q)+x(loc,p),['','', 'di','tri','tetra'][q]+word+' '+e+(q===1?'hydrogen ':'')+n,
              z+h+['','氢','二','三','四'][q]+metal,true);
          }
        }
      }
    }
    add(draw(base,head,'O4','OP4(=O)O'),en+' 3′,5′-cyclic phosphate',cn+'-3′,5′-环磷酸');
    add(draw(base,head,mono,mono),en+' 3′,5′-bisphosphate',cn+'-3′,5′-双磷酸');
    if (!d) {
      add(draw(base,'O4','OP4(=O)O'),en+' 2′,3′-cyclic phosphate',cn+'-2′,3′-环磷酸');
      add(draw(base,mono,'O',mono),en+' 2′,5′-bisphosphate',cn+'-2′,5′-双磷酸');
      add(draw(base,mono,mono),en+' 2′,3′-bisphosphate',cn+'-2′,3′-双磷酸');
    }
  }
  if (i<6) for (const [two,three,five,e,z] of [
    ['O','','O','3′-deoxy','3′-脱氧'],['','','O','2′,3′-dideoxy','2′,3′-二脱氧'],
    ['F','O','O','2′-deoxy-2′-fluoro','2′-脱氧-2′-氟'],['OC','O','O','2′-O-methyl','2′-O-甲基'],
    ['O','O','','5′-deoxy','5′-脱氧'],['O','O','OC','5′-O-methyl','5′-O-甲基'],
    ['O4','OC4(C)C','O','2′,3′-O-isopropylidene','2′,3′-O-异丙亚基'],
    ['F','O','OC','2′-deoxy-2′-fluoro-5′-O-methyl','2′-脱氧-2′-氟-5′-O-甲基'],
  ]) {
    add(draw(base,two,three,five),e+name,z+zh);
    if (five==='O') add(draw(base,two,three,tri),e+name+' 5′-(tetrahydrogen triphosphate)',z+zh+'-5′-(三磷酸四氢酯)');
    if (three==='O') add(draw(base,two,mono,five),e+name+' 3′-monophosphate',z+zh+'-3′-单磷酸');
  }
}
add(draw('I'+c,'F','O','OC'),'2′-deoxy-2′-fluoro-5-iodo-5′-O-methylcytidine','2′-脱氧-2′-氟-5-碘-5′-O-甲基胞苷');
add(draw('I'+u,'F','O','O'),'2′-deoxy-2′-fluoro-5-iodouridine','2′-脱氧-2′-氟-5-碘尿苷');
for (const [sym,en,zh] of [['Ca','calcium','钙'],['Mg','magnesium','镁']]) {
  add('['+sym+'+2].'+draw(a,'O','O',m2),en+' adenosine 5′-monophosphate','腺苷-5′-单磷酸'+zh,true);
}
const dianion=draw(a,'O','O',m2);
export const negatives=[
  dianion+'.[Na+]',dianion+'.[Na+].[Li+]',dianion+'.[23Na+].[Na+]',dianion+'.[Zn+2]',
  dianion+'.[Na+].[Na+].[Na+]',draw(a,'O4','O','OP4(=O)O'),draw(a,'O','O',di.replace('P(O)','P([O-])')),
  draw(a,'F','O','OC').replace('[C@H]3','[C@@H]3'),draw(g,'OC').replace('[C@H]3','C3'),
  draw('Br'+c).replace('Br','[81Br]'),draw('Br'+u).replace('[C@H]3','[C@@H]3'),
  draw(a,'O','O','OP(O)(O)=S'),draw(a,'O','O','OP(O)(OP(O)(OP(O)(OP(O)(O)=O)=O)=O)=O'),
].map(s=>[s,true]);
