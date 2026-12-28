// Hand-built alternative traversals. Never import the naming library's
// parent graphs: OPSIN must recover these same structures from the output.
export const cases=[];
const add=(s,en,zh)=>cases.push([s,en,zh,{opsin:true}]);
const stems=['irane','etane','olane','ane','epane','ocane','onane','ecane'];
for (const [el,en,zh,azole] of [['Se','selen','硒','selena'],['Te','tellur','碲','tellura']]) {
  for (const [j,stem] of stems.entries()) {
    const k=j+3, z=zh+'杂环'+'丙丁戊己庚辛壬癸'[j]+'烷', e=en+stem;
    const ring='['+el+']1';
    add(ring+'C'.repeat(k-1)+'1',e,z);
    for (const [s,x,y] of [['C','methyl','甲基'],['CC','ethyl','乙基'],['Br','bromo','溴'],['F','fluoro','氟']]) {
      for (let loc=2;loc<=1+Math.floor(k/2);loc++) {
        add(ring+'C'.repeat(loc-1)+'('+s+')'+'C'.repeat(k-loc)+'1',loc+'-'+x+e,loc+'-'+y+z);
      }
    }
  }
  add('O1CC['+el+']CC1','1,4-oxa'+en+'ane','1,4-氧'+zh+'杂环己烷');
  add('S1CC['+el+']CC1','1,4-thia'+en+'ane','1,4-硫'+zh+'杂环己烷');
  add('N1CC['+el+']CC1','1,4-'+azole+'zinane','1,4-'+zh+'氮杂环己烷');
  add('N1CC['+el+']C1','1,3-'+azole+'zolidine','1,3-'+zh+'氮杂环戊烷');
  const atom='['+el.toLowerCase()+']';
  const systems=[
    ['c1cc2n'+atom+'nc2cc1','2,1,3-benzo'+azole+'diazole','2,1,3-苯并'+zh+'二唑',5],
    ['c1cccc2n'+atom+'nc12','2,1,3-benzo'+azole+'diazole','2,1,3-苯并'+zh+'二唑',4],
    ['c1ccc2c(c1)Cc1ccccc1['+el+']2','9H-'+en+'oxanthene','9H-'+zh+'杂蒽',2],
  ];
  for (const [ring,eng,cn,k] of systems) {
    const a=eng+'-'+k+'-', b=cn+'-'+k+'-';
    for (const [x,e,z] of [
      ['N#C','carbonitrile','甲腈'],['O=C','carbaldehyde','甲醛'],
      ['NC(=O)','carboxamide','甲酰胺'],['OC(=O)','carboxylic acid','甲酸'],
      ['ClC(=O)','carbonyl chloride','甲酰氯'],['FC(=O)','carbonyl fluoride','甲酰氟'],
      ['BrC(=O)','carbonyl bromide','甲酰溴'],['S','thiol','硫醇'],
      ['OS(=O)(=O)','sulfonic acid','磺酸'],
    ]) add(x+ring,a+e,b+z);
    for (const [x,e,z] of [['C','methyl','甲'],['CC','ethyl','乙'],['CCC','propyl','丙']])
      add(x+'OC(=O)'+ring,e+' '+a+'carboxylate',b+'甲酸'+z+'酯');
    for (const [x,e,z] of [['O=[N+]([O-])','nitro','硝基'],['O=C=N','isocyanato','异氰氧基'],
        ['S=C=N','isothiocyanato','异氰硫基'],['CS','(methylsulfanyl)','(甲基硫基)'],
        ['CS(=O)','(methylsulfinyl)','(甲基亚磺酰基)'],['CS(=O)(=O)','(methylsulfonyl)','(甲基磺酰基)']])
      add(x+ring,k+'-'+e+'-'+eng,k+'-'+z+'-'+cn);
  }
  add('N#Cc1c(F)c2n'+atom+'nc2cc1','4-fluoro-2,1,3-benzo'+azole+'diazole-5-carbonitrile',
    '4-氟-2,1,3-苯并'+zh+'二唑-5-甲腈');
  add('c1ncc2n'+atom+'nc2n1','[1,2,5]'+azole+'diazolo[3,4-d]pyrimidine','[1,2,5]'+zh+'二唑并[3,4-d]嘧啶');
  add('c1cnc2n'+atom+'nc2n1','[1,2,5]'+azole+'diazolo[3,4-b]pyrazine','[1,2,5]'+zh+'二唑并[3,4-b]吡嗪');
  add('c1ccc2c(c1)cc1cc'+atom+'c1c2','naphtho[2,3-b]'+en+'ophene','萘并[2,3-b]'+zh+'吩');
  add('c1ccc2c(c1)'+atom+'c1c2'+atom+'c2ccccc12','[1]benzo'+en+'opheno[3,2-b][1]benzo'+en+'ophene',
    '[1]苯并'+zh+'吩并[3,2-b][1]苯并'+zh+'吩');
}
for (const [a,b,loc,e,z] of [[1,0,'5','oxide','氧化物'],[2,0,'5,5','dioxide','二氧化物'],
    [1,1,'5,10','dioxide','二氧化物'],[2,1,'5,5,10','trioxide','三氧化物'],
    [2,2,'5,5,10,10','tetraoxide','四氧化物']]) {
  const s='S1'+'(=O)'.repeat(a)+'c2ccccc2S'+'(=O)'.repeat(b)+'c2ccccc21';
  add(s,'thianthrene '+loc+'-'+e,'二硫杂蒽 '+loc+'-'+z);
}
for (const [atom,group,cn] of [['o','furo','呋喃'],['[se]','selenopheno','硒吩'],
    ['[te]','telluropheno','碲吩'],['s','thieno','噻吩'],['','benzo','苯']]) {
  const tail=atom?'1c2cc'+atom+'c2-c2'+atom+'ccc21':'1c2ccccc2-c2ccccc21';
  const prefix=atom?'4H-di'+group+'[3,2-b:2′,3′-d]':'5H-dibenzo[b,d]';
  const prefixZh=atom?'4H-二'+cn+'并[3,2-b:2′,3′-d]':'5H-二苯并[b,d]';
  const loc=atom?4:5;
  for (const [el,en,zh] of [['Si','silole','硅'],['Ge','germole','锗'],['Sn','stannole','锡'],
      ['P','phosphole','磷'],['As','arsole','砷']]) {
    if ((!atom || atom==='s') && el!=='As') continue;
    const two=['Si','Ge','Sn'].includes(el);
    const mono=prefix+en, mz=prefixZh+zh+'杂环戊二烯';
    const h='['+el+'H'+(two?'2':'')+']';
    const existing=el==='P' && atom==='o';
    const e=existing?'4H-phospholo[3,2-b:4,5-b′]difuran':mono;
    const z=existing?'4H-磷杂环戊熳并[3,2-b:4,5-b′]二呋喃':mz;
    add(h+tail,e,z);
    add('C['+el+']'+(two?'(C)':'')+tail,(two?'4,4-dimethyl':loc+'-methyl')+'-'+e,(two?'4,4-二甲基':loc+'-甲基')+'-'+z);
    if (el==='P' || (el==='As' && !atom)) {
      add('O='+h+tail,mono+' '+loc+'-oxide',mz+' '+loc+'-氧化物');
      add('S='+h+tail,mono+' '+loc+'-sulfide',mz+' '+loc+'-硫化物');
    }
  }
}

// CCS §6.3.6, pp. 194–195. Former R20 exclusion, now a positive.
add('C[Se][Se][Se]C','dimethyltriselane','二甲基三硒烷');
export const negatives=[
  ['C[Se]OCC'],['C[TeH]'],['[Se+]1(C)CCNC1'],
  ['O=[Se]1c2ccccc2C(=O)c2ccccc21'],['[Se]1C=NC=C1[Hg]Cl'],
  ['C1CC[Se](=O)CC1'],['C1CC[Te](=O)CC1'],['CC1([Si](C)(C)C)CCC[Se]1'],
];
