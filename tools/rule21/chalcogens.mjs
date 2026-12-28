export const cases=[];
const add=(s,en,zh)=>cases.push([s,en,zh,{opsin:true}]);
const roots=[['C','meth','甲'],['CC','eth','乙'],['CCC','prop','丙'],['CCCC','but','丁'],
 ['CCCCC','pent','戊'],['CCCCCC','hex','己'],['CCCCCCC','hept','庚'],['CCCCCCCC','oct','辛'],
 ['c1ccccc1','phen','苯']];
const halo=[['Cl','chloro','chloride','氯'],['F','fluoro','fluoride','氟'],['Br','bromo','bromide','溴']];
for (const [i,[s,e,z]] of roots.entries()) {
  const stem=e==='phen'?'benzene':e+'ane', alk=e+'yl',loc=i>=2 && i<8?'-1-':'';
  for (const [el,kind,zh] of [['Se','selen','硒'],['Te','tellur','碲'],['S','sulf','磺']]) {
    const sel=s+'['+el+']';
    if (el!=='S') {
      add(s+'['+el+'H]',stem+loc+kind+'ol',z+loc+zh+(e==='phen'?'酚':'醇'));
      add(sel+'C#N',alk+' '+kind+'ocyanate',zh+'氰酸'+z+'酯');
      // CCS 2017 §§6.5.2.1–2 and P-14.3.4. The carbon bound to Se/Te
      // may be internal in a chain of three or more carbons.
      add(sel+'(=O)O',stem+loc+kind+'inic acid',z+loc+'亚'+zh+'酸');
      add(sel+'(=O)(=O)O',stem+loc+kind+'onic acid',z+loc+zh+'酸');
    }
    for (const [x,,h,c] of halo) {
      add(sel+x,alk+kind+'enyl '+h,z+'基次'+zh+'酰'+c);
      add(sel+'(=O)'+x,stem+kind+'inyl '+h,z+'亚'+zh+'酰'+c);
      if (el!=='S') add(sel+'(=O)(=O)'+x,stem+kind+'onyl '+h,z+zh+'酰'+c);
    }
  }
  for (const [x,t,h,c] of halo) {
    add(s+'OS(=O)'+x,alk+' '+t+'sulfite',c+'代亚硫酸'+z+'酯');
    add(s+'OS(=O)(=O)'+x,alk+' '+t+'sulfate',c+'磺酸'+z+'酯');
    add(s+'N('+s+')S(=O)(=O)'+x,'N,N-di'+alk+'sulfamoyl '+h,'N,N-二'+z+'基氨磺酰'+c);
    add(s+'NS(=O)(=O)'+x,'N-'+alk+'sulfamoyl '+h,'N-'+z+'基氨磺酰'+c);
  }
  add(s+'N('+s+')S(=O)N','N,N-di'+alk+'sulfurous diamide','N,N-二'+z+'基亚硫酰二胺');
  for (const [t,f,w] of roots) {
    if (f<e) continue;
    const p=e===f?'di'+alk:alk+' '+f+'yl', cn=e===f?'二'+z:'('+z+'基)('+w+'基)';
    add(s+'OS(=O)O'+t,p+' sulfite','亚硫酸'+cn+'酯');
    add(s+'OC(=O)OC(=O)O'+t,p+' dicarbonate','二碳酸'+cn+'酯');
  }
}
add('NS(=O)N','sulfurous diamide','亚硫酰二胺');
add('NS(=O)(=O)N','sulfamide','磺酰二胺');
add('CC(C)(C)OC(=O)OC(=O)OC(C)(C)C','di-tert-butyl dicarbonate','二碳酸二叔丁酯');
// Previous exclusions, now transferred to full graph/isotope checks.
add('C[77SeH]','methane(⁷⁷Se)selenol','甲(⁷⁷Se)硒醇');
add('C[Te][13C]#N','(¹³C)tellurocyanatomethane','(¹³C)氰碲基甲烷');
export const negatives=[
 ['C[Te][Se]C#N'],['CC[Se](=O)(=O)C#N'],['Cl[Se](Cl)C'],
 ['CSC(=O)OC(=O)OC'],['C[SeH+2]'],['COS(=O)O[13CH3]'],['N[34S](=O)(=O)N']
];