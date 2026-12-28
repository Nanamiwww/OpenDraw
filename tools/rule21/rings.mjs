// Independently traverse each ring from the exocyclic group. Verify the
// parent locants and O/S/N neighbours with complete OPSIN round trips.
export const cases=[];
const add=(s,en,zh)=>cases.push([s,en,zh,{opsin:true}]);
const arms=[
 ['CO','methoxy','甲氧基'],['CCO','ethoxy','乙氧基'],['CCCO','propoxy','丙氧基'],['CCCCO','butoxy','丁氧基'],
 ['CC(C)(C)O','tert-butoxy','叔丁氧基'],['c1ccccc1O','phenoxy','苯氧基'],['c1ccccc1CO','(benzyloxy)','(苄氧基)'],
 ['c1ccccc1CCO','(2-phenylethoxy)','(2-苯基乙氧基)'],['CC(C)O','[(propan-2-yl)oxy]','[(丙-2-基)氧基]'],
 ['Cl','chloro','氯'],['Br','bromo','溴'],['F','fluoro','氟'],['N','amino','氨基'],['O','hydroxy','羟基'],
 ['CN','(methylamino)','(甲基氨基)'],['CCN','(ethylamino)','(乙基氨基)'],['CN(C)','(dimethylamino)','(二甲基氨基)'],
 ['CCN(CC)','(diethylamino)','(二乙基氨基)'],['c1ccccc1N','(phenylamino)','(苯基氨基)'],
 ['C1CCCN1','(pyrrolidin-1-yl)','(吡咯烷-1-基)'],['C1CCCCN1','(piperidin-1-yl)','(哌啶-1-基)'],
 ['O1CCN(CC1)','(morpholin-4-yl)','(吗啉-4-基)'],['S1CCN(CC1)','(thiomorpholin-4-yl)','(硫吗啉-4-基)'],
 ['N1CCN(CC1)','(piperazin-1-yl)','(哌嗪-1-基)'],['CN1CCN(CC1)','(4-methylpiperazin-1-yl)','(4-甲基哌嗪-1-基)'],
 ['C1CCCCCN1','(azepan-1-yl)','(氮杂环庚烷-1-基)']
];
const sizes=['olane','orinane','epane','ocane','onane','ecane'];
const pairs=[['O','O','dioxa','二氧'],['S','S','dithia','二硫'],['O','S','oxathia','氧硫'],
  ['O','N','oxaza','氧氮'],['S','N','thiaza','硫氮'],['N','N','diaza','二氮']];
const ch=[['O','oxide','氧化物'],['S','sulfide','硫化物'],['[Se]','selenide','硒化物']];
for (const [a,b,root,cn] of pairs) {
  for (let i=0;i<=6;i++) {
    if (i===6 && b==='N') continue;
    const benz=i===6, body=a+(benz?'c2ccccc2':'C'.repeat(i+2))+b+'1';
    const en='-1,3,2-'+(benz?'benzo':'')+root+'phosph'+(benz?'ole':b==='N' && i===0?'olidine':sizes[i]);
    const zh='-1,3,2-'+(benz?'苯并':'')+cn+'磷杂环'+(benz?'戊烯':'戊己庚辛壬癸'[i]+'烷');
    for(const [el,suffix,term] of ch) for (const [arm,e,z] of arms)
      add(arm+'P1(='+el+')'+body,'2-'+e+en+' 2-'+suffix,'2-'+z+zh+' 2-'+term);
    if (b==='N' || i>3 && !benz) continue;
    for (const [el,stem,hydride,letter] of [['Ge','germ','锗',2],['Sn','stann','锡',2],
        ['As','ars','砷',1],['Sb','stib','锑',1],['Bi','bism','铋',1]]) {
      const t='-1,3,2-'+(benz?'benzo':'')+(el==='As'?root.slice(0,-1):root)+stem+(benz?'ole':i===1?'inane':sizes[i]);
      const h='-1,3,2-'+(benz?'苯并':'')+cn+hydride+'杂环'+(benz?'戊烯':'戊己庚辛'[i]+'烷');
      for (const [r,e,z] of [['C','methyl','甲基'],['CC','ethyl','乙基'],['c1ccccc1','phenyl','苯基'],
        ['Cl','chloro','氯'],['OC','methoxy','甲氧基'],['OCC','ethoxy','乙氧基']]) {
        const sub=r==='c1ccccc1'?'c2ccccc2':r;
        const s='['+el+']1('+sub+')'+(letter===2?'('+sub+')':'')+body;
        add(s,(letter===2?'2,2-di':'2-')+e+t,(letter===2?'2,2-二':'2-')+z+h);
        if (el==='As') for (const [x,n,m] of ch.slice(0,2))
          add(s.replace(']1',']1(='+x+')'),'2-'+e+t+' 2-'+n,'2-'+z+h+' 2-'+m);
      }
    }
  }
}
add('O=P1(OC)OC(C)CO1','2-methoxy-4-methyl-1,3,2-dioxaphospholane 2-oxide','2-甲氧基-4-甲基-1,3,2-二氧磷杂环戊烷 2-氧化物');
add('O=P1(OC)OCC(C)CO1','2-methoxy-5-methyl-1,3,2-dioxaphosphorinane 2-oxide','2-甲氧基-5-甲基-1,3,2-二氧磷杂环己烷 2-氧化物');
export const negatives=[
 ['O=P1(OC)OCCCCCCCCO1'],['O=P1(OP2(=O)OCCO2)OCCO1'],['O=P1(OC)OC2CC(O1)C2'],
 ['O=P1(OCC[AsH2])OCCO1'],['O=P1(OCCO2)OC2CO1'],['O=P1(OC)OCC[Se]1'],
 ['O=P1(OC)OC=C(O1)C'],['[18O]=P1(OC)OCCO1'],['O=P1(O[SnH2]C)OCCO1']
];