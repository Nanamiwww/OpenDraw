// Local Chinese structure reader. Split suffix and parent before attaching
// substituents. A missing or ambiguous token stops this parse. Never drop it
// and silently draw the known part. English is an intermediate OPSIN name.
import { chalcogenEndings } from './naming-acids-r22.js';
import { chainStem, zhStem, requiresBis } from './naming-stems.js';
import { monoHetero,heteroVec,largeHeterocycle } from './naming-rings.js';
import { normalize, drawn, roots, fusionPrefixes } from './name-zh-vocabulary.js';
import { translateMultiplicative } from './naming-multiplicative-r22.js';
import { bondingRing } from './naming-bonding-r22.js';
import { hydrideLambda, parseSmiles } from './smiles.js';
import { hydrides, alternating } from './naming-hydrides-r22.js';
import { metallocenes,namedMetallocene } from './naming-metallocenes-r22.js';
import { yliumParents,phenolicSite } from './naming-ylium.js';
import { hydrideCations, repeatedIons, ionicBridges } from './naming-ionic-roots.js';
import { discreteStructure } from './name-zh-salts.js';
import { reagentStructure,boraneAdduct } from './naming-reagents-r21.js';
import { lipidStructure } from './naming-lipids.js';
import {functionalClass} from './name-zh-functional.js';
import { simpleBiochemicalStructure } from './name-zh-residues.js';

const terminal=new Map(roots), prefix=new Map();
// A single principal group on an otherwise unsubstituted saturated
// carbocycle has only one possible position. Never supply a locant for
// a suffix match inside a more complex substituted or heterocyclic name.
const singleRingHalide=new Map();
const indexBy=(table,last=false)=>{
  const groups=new Map();
  for(const [zh,en] of table) {
    const ch=zh.at(last?-1:0);
    if(!groups.has(ch))groups.set(ch,[]);
    groups.get(ch).push([zh,en]);
  }
  for(const arr of groups.values())arr.sort((a,b)=>b[0].length-a[0].length);
  return s=>(groups.get(s.at(last?-1:0))||[]).find(([z])=>last?s.endsWith(z):s.startsWith(z));
};
const add=(table,s)=>{
  for(const item of s.split('|')){
    const [keys,en]=item.trim().split('=');
    if(!keys||!en)throw new Error('Missing name fragment');
    for(const k of keys.split('/'))table.set(k,en);
  }
};
const c=Array.from({length:100},(_,i)=>zhStem(i));
const chain=c.map((z,i)=>chainStem(i)||'');
const numbers=['','一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十'];
const nword=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca','undeca','dodeca','trideca','tetradeca','pentadeca','hexadeca','heptadeca','octadeca','nonadeca','icosa'];
const complex=['','','bis','tris',...nword.slice(4).map(n=>n+'kis')];
const alkyl=new Map();
const positions='(?:[0-9]+[a-z]?[\\x27]*|(?:[NOPSB]|Se|Te)[\\x27]*(?:[1-9][0-9]?[a-z]?)?)';
const location='(?:'+positions+')(?:,'+positions+')*';
const locRE=new RegExp('^('+location+')-');
for(let n=1;n<c.length;n++){
  const short=c[n],alkane=short+'烷',stem=chain[n],an=stem+'an',acyl=({1:'formyl',2:'acetyl'})[n]||an+'oyl';
  terminal.set(alkane,an+'e');
  // CCS 2017 §6.6.1.1, pp.248–249. 甲硅基 is SiH3, not methylsilyl.
  if(n<=20)for(const [el,hydride,rad] of [['硅','silane','silyl'],['锗','germane','germyl'],
      ['锡','stannane','stannyl'],['铅','plumbane','plumbyl']]){
    const parent=nword[n]+hydride,yl=n===1?rad:parent.slice(0,-1)+'yl';
    terminal.set(short+el+'烷',parent);
    prefix.set(short+el+'基',yl);
    prefix.set(short+el+'烷基',yl);
    alkyl.set(short+el+'基',yl);
    if(n===1)prefix.set(el+'基',yl);
  }
  const base=n<=10?short:alkane;
  for(const z of new Set([base,alkane])){
    terminal.set(z+'醇',an+'ol');
    terminal.set(z+'胺',an+'amine');
    terminal.set(z+'亚磺酸',an+'esulfinic acid');
    terminal.set(z+'亚磺酰胺',an+'esulfinamide');
    terminal.set('过氧'+z+'酸',an+'eperoxoic acid');
    terminal.set(z+'酸',({1:'formic acid',2:'acetic acid'})[n]||an+'oic acid');
    terminal.set(z+'二硫代酸',an+'edithioic acid');
    terminal.set(z+'醛',an+'al');
    terminal.set(z+'腈',n===2?'acetonitrile':an+'enitrile');
    terminal.set(z+'硫醇',an+'ethiol');
    terminal.set(z+'硒醇',an+'eselenol');
    terminal.set(z+'碲醇',an+'etellurol');
    terminal.set(z+'硒醛',an+'eselenal');
    terminal.set(z+'碲醛',an+'etellural');
    terminal.set(z+'二硫醛',an+'edithial');
    terminal.set(z+'酮',an+'one');
    for(const [a,e] of [['硫','thi'],['硒','selen'],['碲','tellur']]){
      terminal.set(z+a+'酮',an+'e'+(a==='硫'?'thi':a==='硒'?'sel':'tell')+'one');
      terminal.set(z+'二'+a+'醛',an+'edi'+e+'al');
    }
    terminal.set(z+'脒',an+'imidamide');
    terminal.set(z+'脒正离子',n===2?'acetamidinium':an+'amidinium');
    terminal.set(z+'亚氨酸',an+'imidic acid');
    terminal.set(z+'亚胺',an+'imine');
    prefix.set(z+'亚基',stem+'ylidene');
    if(n>1)for(let y=1;y<=Math.ceil(n/2);y++) {
      prefix.set(z+'-'+y+'-亚基',y===1?stem+'ylidene':stem+'an-'+y+'-ylidene');
      prefix.set(z+'-'+y+'-基',y===1?stem+'yl':stem+'an-'+y+'-yl');
    }
    terminal.set(z+'硫醛',an+'ethial');
    terminal.set(z+'硫酰胺',an+'ethioamide');
    terminal.set(z+'硫代酰胺',an+'ethioamide');
    terminal.set(z+'烷亚胺氧化物',an+'imine N-oxide');
    terminal.set(z+'磺酸',an+'esulfonic acid');
    terminal.set(z+'磺酰胺',an+'esulfonamide');
    terminal.set(z+'酰胺',({1:'formamide',2:'acetamide'})[n]||an+'amide');
    terminal.set(z+'酰肼',({1:'formohydrazide',2:'acetohydrazide'})[n]||an+'ehydrazide');
    terminal.set(z+'磺酰肼',an+'esulfonohydrazide');
    terminal.set(z+'次硒酸',an+'eselenenic acid');
    terminal.set(z+'次碲酸',an+'etellurenic acid');
    terminal.set(z+'酰氟',acyl+' fluoride');
    terminal.set(z+'酰碘',acyl+' iodide');
    terminal.set(z+'硫代酰肼',an+'ethiohydrazide');
    terminal.set(z+'酰氯',acyl+' chloride');
    terminal.set(z+'酰溴',acyl+' bromide');
    prefix.set(z+'基',stem+'yl');
    prefix.set(z+'氧基',stem+'oxy');
    prefix.set(z+'酰基',acyl);
    const thioacyl=({1:'thioformyl',2:'thioacetyl',3:'thiopropionyl'})[n]||an+'ethioyl';
    for(const [tail,ending]of [['基',''],['氧基','oxy'],['氨基','amino'],['硫基','sulfanyl']])
      prefix.set(z+'硫代酰'+tail,thioacyl+ending);
    prefix.set(z+'酰硫基',acyl+'sulfanyl');
    prefix.set(z+'氧羰基',stem+'oxycarbonyl');
    prefix.set(z+'氧基羰基',stem+'oxycarbonyl');
    prefix.set(z+'酰氧基',acyl+'oxy');
    prefix.set(z+'酰氨基',acyl+'amino');
    prefix.set(z+'硫基',stem+'ylsulfanyl');
    prefix.set(z+'基硫基',stem+'ylsulfanyl');
    prefix.set(z+'氨基',stem+'ylamino');
    prefix.set(z+'基氨基',stem+'ylamino');
    prefix.set('二'+z+'氨基','di'+stem+'ylamino');
    prefix.set('二'+z+'基氨基','di'+stem+'ylamino');
    prefix.set(z+'磺酰基',an+'esulfonyl');
    prefix.set('羟'+z+'基','hydroxy'+stem+'yl');
    prefix.set('氨'+z+'基','amino'+stem+'yl');
    prefix.set(z+'硒基',stem+'ylselanyl');
    prefix.set(z+'碲基',stem+'yltellanyl');
    alkyl.set(z,stem+'yl'); alkyl.set(z+'基',stem+'yl');
  }
  if(n>=2){
    terminal.set(base+'二酸',an+'edioic acid');
    terminal.set(base+'二醛',an+'edial');
    terminal.set(base+'二腈',an+'edinitrile');
    terminal.set(base+'二酰肼',an+'edihydrazide');
    terminal.set(base+'二酰胺',an+'ediamide');
    terminal.set(base+'二醛二肟','N1,N'+n+'-dihydroxy'+an+'ediimine');
  }
  if(n>=3){
    for(const [tail,en] of [['烷','ane'],['烯','ene'],['炔','yne'],['酮','anone'],['醇','anol'],['胺','anamine'],
      ['甲酸','anecarboxylic acid'],['甲醛','anecarbaldehyde'],['甲酰胺','anecarboxamide'],['甲腈','anecarbonitrile'],['磺酸','anesulfonic acid'],['亚磺酸','anesulfinic acid'],['硫醇','anethiol'],['硒醇','aneselenol'],['碲醇','anetellurol']]){
      terminal.set('环'+short+tail,'cyclo'+stem+en);
      if(['甲酸','甲醛','甲酰胺','甲腈','磺酸','亚磺酸','醇','硫醇','硒醇','碲醇'].includes(tail))terminal.set('环'+alkane+tail,'cyclo'+stem+en);
    }
    for(const letter of ['烯','炔'])terminal.set('环'+short+'碳'+letter,'cyclo'+stem+(letter==='烯'?'ene':'yne'));
    for(const group of ['甲酰','磺酰'])for(const halogen of '氟氯溴碘')
      singleRingHalide.set('环'+alkane+group+halogen,'环'+alkane+'-1-'+group+halogen);
    terminal.set('环'+alkane+'甲酰肼','cyclo'+stem+'anecarbohydrazide');
    prefix.set('环'+base+'基','cyclo'+stem+'yl');
    prefix.set('环'+short+'氨基','cyclo'+stem+'ylamino');
    prefix.set('环'+short+'硫基','cyclo'+stem+'ylsulfanyl');
    prefix.set('环'+base+'基硫基','cyclo'+stem+'ylsulfanyl');
    prefix.set('环'+alkane+'甲酰基','cyclo'+stem+'anecarbonyl');
    prefix.set('环'+alkane+'磺酰基','cyclo'+stem+'anesulfonyl');
    terminal.set('环'+alkane+'亚磺酰胺','cyclo'+stem+'anesulfinamide');
    terminal.set('环'+alkane+'磺酰胺','cyclo'+stem+'anesulfonamide');
    terminal.set("[1,1'-联(环"+alkane+")]","[1,1'-bi(cyclo"+stem+"ane)]");
    prefix.set('环'+base+'亚基','cyclo'+stem+'ylidene');
    prefix.set('环'+short+'氧基','cyclo'+stem+'yloxy');
    prefix.set('环'+short+'基氧基','cyclo'+stem+'yloxy');
    prefix.set('环'+alkane+'基','cyclo'+stem+'yl');
    alkyl.set('环'+base,'cyclo'+stem+'yl');
    alkyl.set('环'+base+'基','cyclo'+stem+'yl');
  }
}
for(const pos of [1,2,3]){
  for(const [z,e] of [['噻喃','benzothiopyran'],['氧杂䓬','benzoxepine'],['硫杂䓬','benzothiepine']]){
    if(pos===3&&z==='噻喃')continue;
    terminal.set(pos+'-苯并'+z,pos+'-'+e);
    terminal.set('['+pos+']苯并'+z,'['+pos+']'+e);
  }
}
add(terminal,'γ-丁内酯/γ丁内酯=butano-4-lactone|δ-戊内酯/δ戊内酯=pentano-5-lactone|ε-己内酯/ε己内酯=hexano-6-lactone|ε-己内酰胺/ε己内酰胺=hexano-6-lactam|异噻唑=isothiazole|异噁唑=isoxazole');
add(terminal,'硅胺=silanamine|硅硫醇=silanethiol|硅烷甲酰胺=silanecarboxamide|甲二硫醇=methanedithiol|胂/砷烷=arsane|二磷烷=diphosphane|次硼酸=borinic acid');
add(terminal,'次膦酰胺=phosphinic amide|硫代次亚膦酸=phosphinothioous acid|硫代次膦-S-酸=phosphinothioic S-acid|硫代次膦-O-酸=phosphinothioic O-acid|硫代氨基甲-O-酸=carbamothioic O-acid|硫代氨基甲-S-酸=carbamothioic S-acid');
for(const [unit,stem] of [['乙烯','ethenyl'],['乙炔','ethynyl']]){
  for(const [element,en] of [['磺','sulf'],['硒','selen'],['碲','tellur']]){
    terminal.set(unit+element+'酸',stem.slice(0,-2)+'e'+en+'onic acid');
    terminal.set(unit+'亚'+element+'酸',stem.slice(0,-2)+'e'+en+'inic acid');
  }
  for(const [group,suffix] of [['氧基','oxy'],['硫基','sulfanyl'],['氨基','amino'],['硒基','selanyl'],['碲基','tellanyl']])
    prefix.set(unit+group,stem+suffix);
}
add(prefix,'氨基氧基=aminooxy|过氧羧基/氢过氧羰基=hydroperoxycarbonyl');
for(const n of [3,4]){
  for(const [z,en]of [['甲酰胺','carboxamide'],['硫代甲酰胺','carbothioamide']])
    terminal.set('甲'+numbers[n]+z,'methane'+nword[n]+en);
}
add(prefix,'硫代羰基=thiocarbonyl|硒代羰基=selenocarbonyl|碲代羰基=tellurocarbonyl');
add(prefix,'巯基羰基=sulfanylcarbonyl|氢硒基羰基=selanylcarbonyl|氢碲基羰基=tellanylcarbonyl');
add(terminal,'乙烯胺=ethenamine|甲三醇=methanetriol|甲四醇=methanetetrol|三硫代碳酸=trithiocarbonic acid');
add(terminal,'异丙胺/异丙基胺=propan-2-amine|正丙胺=propan-1-amine|正丁胺=butan-1-amine|异丁胺/异丁基胺=2-methylpropan-1-amine|仲丁胺/仲丁基胺=butan-2-amine|叔丁胺/叔丁基胺=2-methylpropan-2-amine|二异丙胺/二异丙基胺=diisopropylamine|二异丙基乙胺=N,N-diisopropylethanamine|乙醇胺=2-aminoethanol|二乙醇胺=2,2\'-iminodiethanol|三乙醇胺=2,2\',2\'\'-nitrilotriethanol|邻甲苯胺=2-methylaniline|间甲苯胺=3-methylaniline|对甲苯胺=4-methylaniline');
// CCS pp.184 and 223. Retained forms only. Bare 亚硝基 still
// means nitroso, with no implied dialkyl substituents.
for(const [base,en]of [['甲','methyl'],['乙','ethyl'],['丙','propyl'],['丁','butyl'],['苯','phenyl']]){
  terminal.set('三'+base+'胺氧化物','tri'+en+'amine oxide');
  terminal.set('三'+base+'基氮烷氧化物','tri'+en+'azane oxide');
  prefix.set('二'+base+'基氮酰基','di'+en+'azinoyl');
  prefix.set('二'+base+'基亚硝基','di'+en+'azinoyl');
}
for(const site of ['S','O'])terminal.set('硫代肉桂-'+site+'-酸','thiocinnamic '+site+'-acid');
add(prefix,'亚膦基/膦基/磷烷基=phosphanyl|砷烷基=arsanyl|碲烷基=tellanyl|甲硅氧基=silyloxy');
add(terminal,'亚膦酸=phosphonous acid|次亚膦酸=phosphinous acid|二硫代次膦酸=phosphinodithioic acid|次膦酸=phosphinic acid|膦酸=phosphonic acid|次胂酸=arsinic acid|胂酸=arsonic acid|甲苯磺酸=toluenesulfonic acid');
add(terminal,'香草酸=4-hydroxy-3-methoxybenzoic acid|异香草酸=3-hydroxy-4-methoxybenzoic acid');
add(terminal,'苯=benzene|甲苯=toluene|乙苯=ethylbenzene|苯酚=phenol|苯硫酚=benzenethiol|苯硒酚=benzeneselenol|苯碲酚=benzenetellurol|苯胺=aniline|苯甲酸=benzoic acid|苯甲醛=benzaldehyde|苯甲醇=benzyl alcohol|苯甲酰氯=benzoyl chloride|苯甲酰胺=benzamide|苯甲腈/苯腈=benzonitrile|苯乙酸=phenylacetic acid|苯乙醛=phenylacetaldehyde|苯乙酮=acetophenone|苯乙烯=styrene|苯乙炔=phenylacetylene|苯磺酸=benzenesulfonic acid|苯磺酰氯=benzenesulfonyl chloride|苯磺酰胺=benzenesulfonamide|苯硼酸=phenylboronic acid|苄胺/苯甲胺=benzylamine|苄醇=benzyl alcohol|苯醚/二苯醚=diphenyl ether|苯甲醚=anisole|苯乙醚=phenetole|二苯甲酮=benzophenone|二苯甲烷=diphenylmethane|二苯胺=diphenylamine|二苯砜=diphenyl sulfone|二苯硫醚=diphenyl sulfide|二苯亚砜=diphenyl sulfoxide|联苯=biphenyl|偶氮苯=azobenzene|苯并噻唑=1,3-benzothiazole|苯并噁唑=1,3-benzoxazole|氧杂蒽=xanthene|二苯并呋喃=dibenzofuran|二苯并噻吩=dibenzothiophene|蒽醌=anthraquinone|芴酮=fluoren-9-one|芴=fluorene|萘酚=naphthol|萘胺=naphthylamine|萘甲酸=naphthoic acid|咔唑=carbazole|咔唑酮=carbazolone|咪唑=imidazole|异噁唑=isoxazole|噻唑=thiazole|噁唑=oxazole|吗啉=morpholine|硫代吗啉=thiomorpholine|四氢呋喃=tetrahydrofuran|四氢吡喃=tetrahydropyran|吲哚=indole|金刚烷=adamantane|降冰片烷=norbornane|螺二芴=9,9\'-spirobi[fluorene]|9,9\'-螺二[芴]=9,9\'-spirobi[fluorene]');
add(terminal,'乙烯=ethene|乙炔=ethyne|丙烯=propene|丙炔=propyne|丙酮=acetone|丙酮酸=pyruvic acid|丙烯酸=acrylic acid|丙烯腈=acrylonitrile|丙烯酰胺=acrylamide|甲基丙烯酸=methacrylic acid|甲基丙烯酰胺=methacrylamide|异丙醇=propan-2-ol|正丙醇=propan-1-ol|正丁醇=butan-1-ol|乳酸=lactic acid|苹果酸=malic acid|柠檬酸=citric acid|酒石酸=tartaric acid|草酸=oxalic acid|琥珀酸=succinic acid|丁二酸=succinic acid|马来酸=maleic acid|富马酸=fumaric acid|硬脂酸=stearic acid|棕榈酸=palmitic acid|月桂酸=lauric acid|油酸=oleic acid|水杨酸=salicylic acid|乙酰水杨酸=acetylsalicylic acid|扁桃酸/苦杏仁酸=mandelic acid|肉桂酸=cinnamic acid|乙酸酐/醋酸酐/乙酐=acetic anhydride|醋酸=acetic acid|硫酸=sulfuric acid|磷酸=phosphoric acid|硝酸=nitric acid|硼酸=boric acid|碳酸=carbonic acid|铵=ammonium|氨=ammonia|肼=hydrazine|羟胺=hydroxylamine|胍=guanidine|硫脲=thiourea|脲/尿素=urea|硒脲=selenourea|缩二脲=biuret|丙二腈=malononitrile|吡啶=pyridine|乙二胺=ethylenediamine|二甲胺=dimethylamine|二乙胺=diethylamine|苯肼=phenylhydrazine|氨基甲酸=carbamic acid|苯甲酸酐=benzoic anhydride|邻苯二甲酸=phthalic acid|对苯二甲酸=terephthalic acid|间苯二甲酸=isophthalic acid|三苯基膦=triphenylphosphane|膦/磷烷=phosphane|硅烷=silane|锗烷=germane|锡烷=stannane|硼烷=borane|二硫化碳=carbon disulfide|二氧化碳=carbon dioxide|乙二醇=ethane-1,2-diol|丙三醇=glycerol|乙醇胺=ethanolamine|喹啉=quinoline|异喹啉=isoquinoline|香豆素=coumarin|咔唑=carbazole|环氧乙烷=oxirane|环氧丙烷=2-methyloxirane|异丁烯=2-methylpropene|苯丙氨酸=phenylalanine|色氨酸=tryptophan|半胱氨酸=cysteine|丙氨酸=alanine|甘氨酸=glycine|谷氨酸=glutamic acid|赖氨酸=lysine|酪氨酸=tyrosine|丝氨酸=serine');
add(prefix,'氟/氟代=fluoro|氯/氯代=chloro|溴/溴代=bromo|碘/碘代=iodo|羟基/羟=hydroxy|巯基/巯/硫烷基=sulfanyl|硒烷基=selanyl|氨基/氨=amino|叠氮基/叠氮=azido|硝基=nitro|亚硝基=nitroso|氰基/氰=cyano|异氰基=isocyano|氧代/氧亚基=oxo|硫亚基=sulfanylidene|氨亚基=imino|羧基/羧=carboxy|磺基/磺酸基=sulfo|氨甲酰基/氨基甲酰基/氨基羰基=carbamoyl|氨磺酰基=sulfamoyl|乙烯基=vinyl|烯丙基=allyl|乙炔基=ethynyl|炔丙基=prop-2-yn-1-yl|叔丁基=tert-butyl|异丁基=isobutyl|仲丁基=sec-butyl|异丙基=isopropyl|正丙基=propyl|正丁基=butyl|新戊基=neopentyl|三氟甲基=trifluoromethyl|三氟甲氧基=trifluoromethoxy|三氯甲基=trichloromethyl|二氟甲基=difluoromethyl|叔丁氧羰基/叔丁氧基羰基=tert-butoxycarbonyl|苄氧羰基/苄氧基羰基=benzyloxycarbonyl|苯基/苯=phenyl|苄基/苄/苯甲基=benzyl|苯氧基=phenoxy|苯甲酰基=benzoyl|苯甲酰氧基=benzoyloxy|苯甲酰氨基=benzamido|苄氧基/苯甲氧基=benzyloxy|苯氨基/苯基氨基=phenylamino|二苯氨基/二苯基氨基=diphenylamino|苯硫基/苯基硫基=phenylsulfanyl|苯磺酰基=benzenesulfonyl|甲磺酰基=methylsulfonyl|甲基磺酰基=methylsulfonyl|三甲基硅基=trimethylsilyl|三苯基硅基=triphenylsilyl|三苯甲基=trityl|二苯基膦基=diphenylphosphanyl|肼基=hydrazinyl|亚甲基=methylidene|氰氧基=cyanato|异氰氧基/异氰酸基=isocyanato|硫氰基/氰硫基=thiocyanato|异硫氰基=isothiocyanato|肟基=hydroxyimino|二苯基甲基=diphenylmethyl|乙酰氨基=acetamido|甲酰氨基=formamido|羟甲基=hydroxymethyl|甲氧甲基=methoxymethyl|苯乙烯基=styryl|吗啉基=morpholin-4-yl|1-萘基=naphthalen-1-yl|2-萘基=naphthalen-2-yl|吡咯烷-1-基=pyrrolidin-1-yl|9-咔唑基=9H-carbazol-9-yl|氮杂=aza|氧杂=oxa|硫杂=thia|硒杂=selena|碲杂=tellura|磷杂=phospha|硼杂=bora|硅杂=sila|脱氢=dehydro|氢=hydro');
add(prefix,'重氮=diazo|亚碘酰基/亚碘酰=iodosyl|碘酰基/碘酰=iodyl|高碘酰基/高碘酰=periodyl');
add(terminal,'苯亚磺酸=benzenesulfinic acid|琥珀酰亚胺=succinimide|N-溴代琥珀酰亚胺/N-溴琥珀酰亚胺=N-bromosuccinimide|四氢吡咯=pyrrolidine|苄基叠氮化物=benzyl azide|苯基叠氮化物=phenyl azide');
add(terminal,'苯甲酰肼=benzohydrazide|苯磺酰肼=benzenesulfonohydrazide|硅三醇=silanetriol|1,3,5-三嗪三醇=1,3,5-triazinetriol|蝶啶四醇=pteridinetetrol|苯六甲酸=benzenehexacarboxylic acid');
add(prefix,'肼亚基=hydrazinylidene|过氧基=peroxy|肼基羰基=hydrazinecarbonyl|甲酰肼基=carbonohydrazidoyl');
add(alkyl,'苯甲/苯甲基=benzyl|苯/苯基=phenyl|苄/苄基=benzyl|异丙/异丙基=isopropyl|正丁=butyl|正丙=propyl|仲丁/仲丁基=sec-butyl|叔丁/叔丁基=tert-butyl|异丁/异丁基=isobutyl|乙烯/乙烯基=vinyl|烯丙/烯丙基=allyl|炔丙/炔丙基=prop-2-yn-1-yl');
add(terminal,'对二甲苯=p-xylene|邻二甲苯=o-xylene|间二甲苯=m-xylene|p-二甲苯=p-xylene|o-二甲苯=o-xylene|m-二甲苯=m-xylene|对苯二胺=p-phenylenediamine|间苯二胺=m-phenylenediamine|邻苯二胺=o-phenylenediamine|谷氨酰胺=glutamine|门冬氨酸/天冬氨酸=aspartic acid|门冬酰胺/天冬酰胺=asparagine|亮氨酸=leucine|异亮氨酸=isoleucine|缬氨酸=valine|苏氨酸=threonine|脯氨酸=proline|精氨酸=arginine|甲硫氨酸=methionine|组氨酸=histidine');
for(let m=1;m<=20;m++){
  for(const [e,z] of Object.values(alternating))if(m>=2){
    terminal.set(numbers[m]+z,nword[m]+e);
    terminal.set('环'+numbers[m]+z,'cyclo'+nword[m]+e);
  }
  for(const [e,z] of Object.values(hydrides)) {
    terminal.set((m===1?'':c[m])+z,nword[m]+e);
    if(m>2)terminal.set('环'+c[m]+z,'cyclo'+nword[m]+e);
    if(m>=2 && ['硫烷','硒烷','碲烷'].includes(z))terminal.set(numbers[m]+z,nword[m]+e);
  }
}
add(terminal,'噻吨=thioxanthene|[1,3]二氧杂环己烷=[1,3]dioxane|[1,3]二氧杂环戊烷=[1,3]dioxolane|[1,3]二硫杂环己烷=[1,3]dithiane|[1,3]二硫杂环戊烷=[1,3]dithiolane|[1,2]硒氮杂环戊熳=[1,2]selenazole|氯化苯重氮盐=benzene diazonium chloride');
add(terminal,'胍正离子=guanidinium|苯甲脒正离子=benzenecarboxamidinium');
add(terminal,'甲臜=formazan|甲脒=formamidine|乙脒=acetamidine|联氨=hydrazine|氮烯=diazene|肼甲酰胺=hydrazinecarboxamide|肼硫代甲酰胺=hydrazinecarbothioamide|氨基脲=semicarbazide|硒代氨基脲=selenosemicarbazide|氨基硫脲=thiosemicarbazide|二硫代氨基甲酸=carbamodithioic acid|苯甲硫醛=benzenecarbothialdehyde|苯甲硒醛=benzenecarboselenaldehyde|苯甲碲醛=benzenecarbotelluraldehyde|苯硒酚=benzeneselenol|苯碲酚=benzenetellurol|甲基膦酸=methylphosphonic acid|膦酸=phosphonic acid|次膦酸=phosphinic acid|胂酸=arsonic acid|次胂酸=arsinic acid|1,1\'-联苯=1,1\'-biphenyl|[1,1\'-联苯]=[1,1\'-biphenyl]|2,2\'-联噻吩=2,2\'-bithiophene|2,2\'-联硒吩=2,2\'-biselenophene|2,2\'-联吡啶=2,2\'-bipyridine|1,1\':4\',1\'\'-三联苯=1,1\':4\',1\'\'-terphenyl|呫吨=xanthene|氮杂环丁烷=azetidine|乙氮烯=diazene');
add(prefix,'氰硫基=thiocyanato|异氰硫基=isothiocyanato|氰硒基=selenocyanato|氰碲基=tellurocyanato|异氰硒基=isoselenocyanato|氢硒基=selanyl|氢碲基=tellanyl|氧氰基=(oxidonitriliomethyl)|硫代甲酰基=thioformyl|硒代甲酰基=selenoformyl|碲代甲酰基=telluroformyl|硒亚基=selenoxo|碲亚基=telluroxo|亚苄基/苯甲亚基=benzylidene|甲桥=methano|乙桥=ethano|丙桥=propano|氧桥=epoxy|硫桥=epithio|氨桥/亚氨桥=epimino|4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基/4,4,5,5-四甲基-1,3,2-二氧硼杂环戊-2-基=4,4,5,5-tetramethyl-1,3,2-dioxaborolan-2-yl');
add(terminal,'[1,5]二氧杂环辛熳=[1,5]dioxocine|氨基替硫酸=sulfamic acid|[1,5]萘啶=[1,5]naphthyridine|吲嗪/吲哚嗪=indolizine|吡咯嗪=pyrrolizine|二吡咯嗪=dipyrrolizine|[1]苯并吡喃=[1]benzopyran|[2]苯并吡喃=[2]benzopyran|[1]苯并呋喃=[1]benzofuran|[1]苯并噻吩=[1]benzothiophene');
// Unqualified benzofuran and benzothiophene use the same fusion as
// the template names. Longer isomer-specific roots keep precedence.
add(terminal,'苯并呋喃=benzofuran|苯并噻吩=benzothiophene');
add(prefix,'苯硒基=phenylselanyl|苯碲基=phenyltellanyl|氢硒基=selanyl|氢碲基=tellanyl|苯甲酰硫基=benzoylsulfanyl|氨基硫羰基=carbamothioyl|重氮基=diazo|异丙硫基=isopropylsulfanyl|叔丁硫基=tert-butylsulfanyl|苄硫基=benzylsulfanyl');
add(terminal,'茚满=indane|异吲哚啉=isoindoline|二吲唑=diindazole|氨基替膦酸=phosphonamidic acid|乙二酮=ethanedione|[1]苯并氮杂䓬=[1]benzazepine|[2]苯并氮杂䓬=[2]benzazepine|1,2,3-苯并三嗪=1,2,3-benzotriazine|1,2,4-苯并三嗪=1,2,4-benzotriazine|1,2,3-苯并氧硫氮杂环己熳=1,2,3-benzoxathiazine');
const commonFusions=[
  ...[['二','di'],['三','tri'],['四','tetra']].flatMap(([z,e])=>
    [['吡啶','pyrido'],['吡咯','pyrrolo'],['呋喃','furo'],['噻吩','thieno'],
     ['环戊熳','cyclopenta'],['环己熳','cyclohexa'],['环庚熳','cyclohepta'],['环辛熳','cycloocta']]
      .map(([unit,stem])=>[z+unit,e+stem])),
  ['二萘','dinaphtho'],['[1,3]氧氮杂环己熳','[1,3]oxazino'],
  ['[1,4]二氮杂环辛熳','[1,4]diazocino'],['[1,4]氧氮杂环己熳','[1,4]oxazino'],['[1,3,5]氧二氮杂环己熳','[1,3,5]oxadiazino'],
  ['苯','benzo'],['二苯','dibenzo'],['环戊','cyclopenta'],['环己','cyclohexa'],['三苯','tribenzo'],['吡喃','pyrano'],
  ['[1,4]噁嗪','[1,4]oxazino'],['[1,3]二氧杂环戊熳','[1,3]dioxolo'],
  ['[1]苯并呋喃','[1]benzofuro'],['[1]苯并吡喃','[1]benzopyrano'],['[1]苯并吡咯','[1]benzopyrrolo'],
  ['吲哚嗪','indolizino'],['吡咯嗪','pyrrolizino'],
  ...c.slice(3,21).map((v,i)=>['环'+v+(i>=8?'碳':'')+'熳','cyclo'+chain[i+3]+'a']),['噻吩','thieno'],['硒吩','selenopheno'],['呋喃','furo'],
  ['吡啶','pyrido'],['嘧啶','pyrimido'],['吡嗪','pyrazino'],['吡咯','pyrrolo'],['萘','naphtho'],
  ['蒽','anthra'],['芘','pyreno'],['菲','phenanthro'],['茚','indeno'],['芴','fluoreno'],
  ['咪唑','imidazo'],['吡唑','pyrazolo'],['噻唑','thiazolo'],['噁唑','oxazolo'],['吲哚','indolo'],
  ['喹啉','quinolino'],['异喹啉','isoquinolino']].map(([z,e])=>[z+'并',e]);
const fused=indexBy(new Map([...commonFusions,...fusionPrefixes,
  ['[1]苯并噻喃并','[1]benzothiopyrano'],['[1,3,4]氧二氮杂环己熳并','[1,3,4]oxadiazino'],
  ['[1,2,4]氧二氮杂环己熳并','[1,2,4]oxadiazino'],
  ...[['氮','azocino'],['氧','oxocino'],['硫','thiocino']].flatMap(([z,e])=>
    [[z+'杂环辛熳并',e],...[1,2,3,4].map(i=>['['+i+']苯并'+z+'杂环辛熳并','['+i+']benz'+(/^[ao]/.test(e)?'':'o')+e])])
]));
terminal.set('三苯并[a,c,e][7]轮烯','tribenzo[a,c,e][7]annulene');
for(let i=7;i<=20;i++){
  terminal.set('['+i+']轮烯','['+i+']annulene');
  terminal.set('苯并['+i+']轮烯','benzo['+i+']annulene');
}
add(terminal,'硅醇=silanol|硅烷甲酸=silanecarboxylic acid|乙氮烯氧化物=diazene oxide');
for(const [en,zh] of metallocenes.values()){
  terminal.set(zh,en);
  terminal.set(zh+'甲酸',en+'carboxylic acid');
  for(let i=1;i<=8;i++)terminal.set("1,1'-"+c[i]+'桥'+zh,"1,1'-"+chain[i]+'ano'+en);
  terminal.set(zh+"-1,1'-二甲酸",en+"-1,1'-dicarboxylic acid");
}
// CCS 2017 table 6-5. Keep C=NH, C=O and C=S distinct, and keep
// the terminal N locants on the whole chain (1,5 / 1,7 / 1,9).
// CCS 6.5.2.2. Avoid OPSIN's C=Se replacement interpretation
// of a bare "seleno" when the acid prefix actually has three oxygens.
add(prefix,'硒酸基=hydroxyselenonyl|碲酸基=hydroxytelluronyl|亚硒酸基=selenino|亚碲酸基=tellurino|氰碲基=tellurocyanato|氰硒基=selenocyanato');
add(terminal,'亚硫酰二胺=sulfurous diamide|磺酰二胺=sulfamide');
const chalcogens=[['磺','sulf'],['硒','selen'],['碲','tellur']];
// Five identical sites on otherwise unsubstituted benzene leave
// exactly one H. No choice of locant remains.
for(const [term,word]of [['酚','ol'],['硫酚','thiol'],['胺','amine']])
  terminal.set('苯五'+term,'benzene-1,2,3,4,5-'+(/^[ao]/.test(word)?'pent':'penta')+word);
const halideWords=[['氟','fluoro','fluoride'],['氯','chloro','chloride'],['溴','bromo','bromide'],['碘','iodo','iodide']];
for(const [letter,,ion] of halideWords){
  terminal.set('次磺酰'+letter,'sulfenyl '+ion);
  terminal.set('膦酰二'+letter,'phosphonic di'+ion);
  terminal.set('氨磺酰'+letter,'sulfamoyl '+ion);
  terminal.set('氨基甲酰'+letter,'carbamoyl '+ion);
  terminal.set('苯甲酰'+letter,'benzoyl '+ion);
  terminal.set('硅烷甲酰'+letter,'silanecarbonyl '+ion);
}
add(terminal,'肼甲酸=hydrazinecarboxylic acid|肼甲酰肼=hydrazinecarbohydrazide|肼硫代甲酰肼=hydrazinecarbothiohydrazide|苯硫代甲酰胺=benzenecarbothioamide|苯硫代甲酰肼=benzenecarbothiohydrazide');
for(const [z,group] of alkyl){
  if(!/^[甲乙丙丁戊己庚辛壬癸苯]$/.test(z))continue;
  const root=group==='phenyl'?'benzene':group.slice(0,-2)+'ane';
  for(const [x,en] of chalcogens){
    if(x!=='磺'){
      terminal.set(z+x+'酸',root+en+'onic acid');
      terminal.set(z+'亚'+x+'酸',root+en+'inic acid');
      terminal.set(x+'氰酸'+z+'酯',group+' '+en+'ocyanate');
    }
    for(const [h,pre,ion] of halideWords){
      terminal.set(z+'基次'+x+'酰'+h,group+en+'enyl '+ion);
      terminal.set(z+'亚'+x+'酰'+h,root+en+'inyl '+ion);
      terminal.set(z+x+'酰'+h,root+en+'onyl '+ion);
      if(x==='磺'){
        terminal.set(h+'磺酸'+z+'酯',group+' '+pre+'sulfate');
        terminal.set(h+'代亚硫酸'+z+'酯',group+' '+pre+'sulfite');
      }
    }
  }
}
// Element counts inside a single hydride chain belong to its name.
for(let n=2;n<nword.length;n++)for(const [z,e] of [['硫','sulfanyl'],['硒','selanyl'],['碲','tellanyl']])
  prefix.set(numbers[n]+z+'烷基',nword[n]+e);
add(prefix,'铵亚基=azaniumylidene|乙酰硫基=acetylsulfanyl|叔丁氧基=tert-butoxy|叔丁氨基/叔丁基氨基=tert-butylamino|异丙氨基/异丙基氨基=isopropylamino');
add(terminal,'硒杂蒽=selenoxanthene|碲杂蒽=telluroxanthene');
add(terminal,'硫吗啉=thiomorpholine|色烯=chromene|硫代色烯=thiochromene|甲(77Se)硒醇=methane(77Se)selenol');
add(terminal,'甲二胺=methanediamine|双胍=biguanide|双脲=biuret|缩二脲=biuret|缩三脲=triuret|缩四脲=tetrauret|缩三胍=triguanide|缩四胍=tetraguanide');
add(terminal,'2,4-二硫代缩二脲=2,4-dithiobiuret|2,4,6-三硫代缩三脲=2,4,6-trithiotriuret|2,4,6,8-四硫代缩四脲=2,4,6,8-tetrathiotetrauret');
add(prefix,'甲脒基=carbamimidoyl|硝基氧基=nitrooxy|硝基氨基=nitroamino|硝基氨亚基=nitroimino|胍基=carbamimidoylamino|磺酸基氨基=sulfoamino|磺酸根离子基氨基=sulfonatoamino');
add(prefix,'二苯基亚膦基=diphenylphosphanyl|羟乙基=2-hydroxyethyl|2-羟乙基=2-hydroxyethyl|1-羟乙基=1-hydroxyethyl');
add(prefix,'次膦酸基/氢(羟基)膦酰基=hydroxyphosphinoyl|二氢膦酰基=phosphinoyl|膦酸基/二羟基膦酰基=phosphono|硼酸基=borono|硼烷基=boranyl|亚膦基=phosphanyl|膦酰基=phosphoryl');
for(const [z,e] of [['苯基','phenyl'],['苯氧基','phenoxy'],...c.slice(1,11).flatMap((z,i)=>[[z+'基',chain[i+1]+'yl'],[z+'氧基',chain[i+1]+'oxy']])])
  prefix.set('氢('+z+')膦酰基',e+'phosphinoyl');
// CCS 2017 pp. 229 and 269 use both Chinese spellings of carboxylato.
add(prefix,'乙氮烯基=diazenyl|羧酸根离子基/甲酸根离子基=carboxylato|磺酸根离子基=sulfonato|磺酸基氧基=sulfooxy|磺酸根离子基氧基=sulfonatooxy|膦酸基氧基=phosphonooxy|膦酸根离子基氧基=phosphonatooxy|膦酸根离子基=phosphonato|过羟基=hydroperoxy|氧根离子基=oxido|硫根离子基=sulfido|铵基=azaniumyl|氨基磺酰基=sulfamoyl|硫亚基=sulfanylidene|甲氧氨亚基=methoxyimino|乙氧氨亚基=ethoxyimino|羟氨亚基=hydroxyimino|亚磺酰基=sulfinyl|磺酰基=sulfonyl|羰基=carbonyl');
// The annulation and atom order are part of the material parent.
// Read the bare ring independently of the number of C=O / C=S sites.
add(terminal,"蒽并[2,1,9-def:6,5,10-d'e'f']二异喹啉=anthra[2,1,9-def:6,5,10-d'e'f']diisoquinoline|萘并[1,8-cd:4,5-c'd']二吡喃=naphtho[1,8-cd:4,5-c'd']dipyran|苝并[3,4-cd:9,10-c'd']二吡喃=peryleno[3,4-cd:9,10-c'd']dipyran");
add(prefix,'磷烷亚基=phosphoranylidene|亚磺酰亚胺基=sulfonimidoyl');
add(terminal,'亚砜亚胺=sulfoximide|λ5-磷烷酮=λ5-phosphanone|λ5-磷烷硫酮=λ5-phosphanethione');
add(terminal,'硅二硫醇=silanedithiol|硅烷二甲酸=silanedicarboxylic acid|硫代次膦酰胺=phosphinothioic amide');
// A primed locant belongs to the second ring. Only the ring name and its
// attachment sites are inside the brackets. Indicated H stays outside.
for(const [zh,en,last] of [['吡咯','pyrrole',5],['吲哚','indole',7]]){
  for(let a=2;a<=last;++a)for(let b=2;b<=last;++b){
    const stem="1H,1'H-["+a+','+b+"'-";
    terminal.set(stem+'联'+zh+']',stem+'bi'+en+']');
  }
}
for(const [zh,en] of [['呋喃','furan'],['噻吩','thiophene'],['硒吩','selenophene'],['碲吩','tellurophene']]){
  for(const link of [3,4,5]){
    const id="2,2':"+link+"',2''-";
    terminal.set(id+'三联'+zh,id+'ter'+en);
  }
  for(const pair of ["2,2'","2,3'","3,2'","3,3'"]){
    const id=pair+'-';
    terminal.set(id+'联'+zh,id+'bi'+en);
    terminal.set('['+id+'联'+zh+']','['+id+'bi'+en+']');
  }
}
for(const pos of [2,3,4]){
  const id="1,1':"+pos+"',1''-";
  terminal.set(id+'三联苯',id+'terphenyl');
  terminal.set('['+id+'三联苯]','['+id+'terphenyl]');
}
for(const id of ["1,1'-","1,2'-","2,1'-","2,2'-"]){
  terminal.set(id+'联萘',id+'binaphthalene');
  terminal.set('['+id+'联萘]','['+id+'binaphthalene]');
}
for(const pos of ['1','2','3'])terminal.set(pos+'-苯并氮杂䓬',pos+'-benzazepine');
for(const pos of ['1,2,3','1,2,4'])terminal.set('['+pos+']苯并三嗪','['+pos+']benzotriazine');
prefix.set('硼烷负离子杂','boranuida');
// Alternate Hantzsch–Widman spellings and retained roots printed
// alongside the second scheme (CCS 2017 pp. 52–54, 143).
add(terminal,'呋咱=furazan|噁唑烷=oxazolidine|噻唑啉=thiazoline|氮丙啶/丙啶=aziridine|氧氮杂环丙烯/氧氮杂环丙熳=oxazirene');
add(terminal,'1,4-二噁烷=1,4-dioxane|1,4-二氧杂环己二烯=1,4-dioxine|氮杂环辛四烯/氮杂辛环/吖辛因=azocine|磷杂庚环=phosphepine');
add(terminal,'1,2,5-噻二嗪=1,2,5-thiadiazine|1,5,2-二噻嗪=1,5,2-dithiazine|1,4-二氮杂环庚三烯=1,4-diazepine');
for(const position of [2,3,4])for(const [zh,en] of [['噻唑啉','thiazoline'],['噁唑啉','oxazoline'],['咪唑啉','imidazoline']])
  terminal.set(position+'-'+zh,position+'-'+en);
const lookupPrefix=indexBy(prefix),lookupFixed=indexBy(terminal,true);
// Saturated Hantzsch–Widman roots can drop 烷 before a suffix. The
// heteroatom order and all locants must reproduce the entire Chinese
// parent; a shorter carbon ring is not an acceptable substitute.
// Repeated rings use one ordered pair per single-bond junction. Primes
// identify the ring along the chain, independently of its local locants.
function assemblyRoot(s){
  if(!s.includes('联'))return null;
  const m=/(\d{1,2},\d{1,2}'(?::\d{1,2}'{1,8},\d{1,2}'{2,9}){0,8})-([三四五六七八九十]?)联(\([^()]{1,64}\)|(?:[\p{Script=Han}]{1,12}并\[[\da-z,':-]{3,24}\])?[\p{Script=Han}]{1,24})$/u.exec(s);
  if(!m)return null;
  const [,loc,mult,body]=m,grouped=body.startsWith('(');
  const inner=grouped?body.slice(1,-1):body;
  let root=inner==='苯'?'phenyl':terminal.get(inner);
  const fusion=/^([^\[\]]+并)(\[[\da-z,':-]+\])([^\[\]]+)$/.exec(inner);
  if(fusion&&!root){
    const a=fused(fusion[1]),b=terminal.get(fusion[3]);
    if(a?.[0]===fusion[1]&&b)root=a[1]+fusion[2]+b;
  }
  if(!root||!/(?:phenyl|naphthalene|anthracene|phenanthrene|fluorene|indole|indazole|imidazole|thiazole|oxazole|dioxole|dioxine|dioxane|oxolane|oxane|thiolane|thiane|pyrrole|pyridine|pyridazine|pyrimidine|pyrazine|thiophene|selenophene|tellurophene|furan|pyran|pyrazole|quinoline|piperidine|pyrrolidine|morpholine|piperazine|azepane|azetidine|aziridine|carbazole|cyclo[a-z]+ane)$/.test(root))return null;
  const n=mult?numbers.indexOf(mult):2,pairs=loc.split(':');
  if(pairs.length!==n-1)reject(s,'locants');
  let previous;
  for(let j=0;j<pairs.length;j++){
    const [a,b]=pairs[j].split(',');
    if(a===previous||a[0]==='0'||b[0]==='0'||
      a.replace(/\d/g,'').length!==j||b.replace(/\d/g,'').length!==j+1)reject(s,'locants');
    previous=b;
  }
  const multWord=['','','bi','ter','quater','quinque','sexi','septi','octi','novi','deci'][n];
  return [m[0],loc+'-'+multWord+(grouped?'('+root+')':root)];
}
function lookupRoot(s){
  const parenthesized=/(\[([^\[\]]+联[^\[\]]+)\])$/.exec(s);
  if(parenthesized){
    const assembly=assemblyRoot(parenthesized[2]);
    if(assembly&&assembly[0]===parenthesized[2])return [parenthesized[1],'['+assembly[1]+']'];
  }
  const fixed=lookupFixed(s),assembly=assemblyRoot(s);
  if(assembly&&(!fixed||assembly[0].length>fixed[0].length))return assembly;
  // A stored terminal such as furo[3,2-b]pyridine must not consume
  // the furo portion of the longer [1]benzofuro fusion.
  if(fixed&&s.slice(0,-fixed[0].length).endsWith('并')){
    const prefix=/(\[\d+\]苯并)$/.exec(s.slice(0,-fixed[0].length))?.[1];
    const part=fused(fixed[0]),whole=prefix&&fused(prefix+fixed[0]);
    if(part&&whole&&whole[0]===prefix+part[0]&&fixed[1].startsWith(part[1]+'['))
      return [prefix+fixed[0],whole[1]+fixed[1].slice(part[1].length)];
  }
  const multiple=/并\[[\da-z,':-]+\]([二三四])(呋喃|吡咯|噻吩|吡啶|吡喃|苝|吲哚|萘)$/.exec(s);
  if(multiple&&(!fixed||fixed[0]===multiple[2]))
    return [multiple[1]+multiple[2],nword[numbers.indexOf(multiple[1])]+terminal.get(multiple[2])];
  if(!s.includes('杂环'))return fixed;
  const big=/(\[(\d+(?:,\d+){0,13})\]|(\d+(?:,\d+){0,13})-)(苯并)?((?:[二三四五六]?[氧硫硒碲氮磷硅硼]){1,8})杂环([一二三四五六七八九十]{2,3})碳熳$/.exec(s);
  if(big){
    const n=c.indexOf(big[6]),sites=(big[2]||big[3]).split(',').map(Number);
    const els=[];
    for(const [,count,z] of big[5].matchAll(/([二三四五六]?)([氧硫硒碲氮磷硅硼])/g)){
      const el=({氧:'O',硫:'S',硒:'Se',碲:'Te',氮:'N',磷:'P',硅:'Si',硼:'B'})[z];
      for(let i=0;i<(count?numbers.indexOf(count):1);i++)els.push(el);
    }
    if(n<11||!chain[n]||sites.some(i=>i<1||i>n+(big[4]?4:0))||new Set(sites).size!==els.length||sites.length!==els.length||
       els.some(el=>els.filter(e=>e===el).length>6))reject(s,'locants');
    const pre=largeHeterocycle(els,n);
    if(!s.endsWith(pre.zh))reject(s);
    return [big[0],big[1]+(big[4]?(/^[aeiouy]/.test(pre.en)?'benz':'benzo'):'')+pre.en+'cyclo'+chain[n]+'ine'];
  }
  const m=/((?:[二三四五六七八九十]?[氧硫硒碲氮磷硅硼]){1,8})杂环([丙丁戊己庚辛壬癸])([烷熳]?)$/.exec(s);
  if(!m)return fixed;
  const hetero=[];
  for(const [,count,z] of m[1].matchAll(/([二三四五六七八九十]?)([氧硫硒碲氮磷硅硼])/g)){
    const el=({氧:'O',硫:'S',硒:'Se',碲:'Te',氮:'N',磷:'P',硅:'Si',硼:'B'})[z];
    for(let i=0;i<(count?numbers.indexOf(count):1);i++)hetero.push(el);
  }
  const n=c.indexOf(m[2]);
  const lm=/(\[(\d+(?:,\d+){0,9})\]|(\d+(?:,\d+){0,9})-)(苯并)?$/.exec(s.slice(0,m.index));
  const bracketed=!!lm?.[2],benzo=!!lm?.[4];
  const sites=(hetero.length>1||benzo)?(lm?.[2]||lm?.[3])?.split(',').map(Number):[1];
  if(!sites||sites.length!==hetero.length||new Set(sites).size!==sites.length||sites.some(i=>i<1||i>n))return fixed;
  const el=i=>hetero[sites.indexOf(i)]||'C';
  const atoms=Array.from({length:n},(_,i)=>i+1);
  const vec=heteroVec(el,atoms,new Map(atoms.map(i=>[i,i])));
  const choose=a=>m[3]==='熳'?a.m:a.s;
  let r=choose(monoHetero(n,vec,el));
  // Keep the retained name for output while accepting the complete
  // systematic alternative, including every heteroatom locant.
  if(m[3]&&(!r?.zh||!s.endsWith(r.zh)))r=choose(monoHetero(n,vec,el,true));
  const z=m[3]?r?.zh:r?.zs;
  if(z&&((bracketed||benzo)&&m[3]==='熳'||bracketed&&!benzo&&m[3]==='烷')&&z.replace(/^[\d,]+-/,'')===m[0]){
    const stem=r.en.replace(/^[\d,]+-/,'');
    const word=lm[0]+m[0],start=bracketed?'['+lm[2]+']':lm[3]+'-';
    if(!fixed||word.length>fixed[0].length)
      return [word,start+(benzo?/^[aeiouy]/.test(stem)?'benz':'benzo':'')+stem];
  }
  return z&&s.endsWith(z)&&(!fixed||z.length>fixed[0].length)?[z,r.en]:fixed;
}
const multiplier=indexBy(new Map(numbers.slice(2).map((z,i)=>[z,i+2])));
const chainLookup=indexBy(new Map(c.slice(1).map((z,i)=>[z,i+1])));

const pairs={'(':')','[':']','{':'}'};
function close(s,i=0){
  const stack=[];
  for(let j=i;j<s.length;j++){
    if(Object.hasOwn(pairs,s[j]))stack.push(pairs[s[j]]);
    if(')]}'.includes(s[j])) {
      if(stack.pop()!==s[j])return -1;
      if(!stack.length)return j;
    }
  }
  return -1;
}
function reject(rest,code='unread'){
  throw Object.assign(new Error(code),{invalidName:true,rest,code});
}
function sanity(s) {
  if(/(?:^|[(\[{-])(?:硫|硒|碲)代羧基/.test(s))reject(s,'locants');
  // 三甲硅基 is also used informally for trimethylsilyl. Without
  // a three-position list require 三(甲硅基) or 三甲基硅基.
  for(const m of s.matchAll(/三甲硅基/g)){
    if(!/(?:^|[^\d,])\d+,\d+,\d+-$/.test(s.slice(0,m.index)))reject(s,'ambiguous');
  }
  if(s.includes('二苯甲基') || s==='三氰基甲基铵')reject(s,'ambiguous');
  if(!s || s.length>512 || /[<>\\]|--|,,|[-,]$|^[,-]/.test(s))reject(s);
  // CCS 2017 §3.5.3.7 separates repeated higher-order fusion sites
  // with semicolons. Do not interpret arbitrary lists as a single name.
  if(s.includes(';')){
    const rest=s.replace(/([二三四])(?:吡啶|吡咯|呋喃|噻吩)并\[([\d,':;]{1,88})\]/g,(whole,count,sites)=>{
      const rows=sites.split(';');
      if(rows.length!==numbers.indexOf(count))reject(whole,'locants');
      const occupied=new Set();
      for(const [i,row] of rows.entries()){
        const m=/^([1-9]\d?)('{1,4}),([1-9]\d?)\2:([1-9]\d?),([1-9]\d?)$/.exec(row);
        if(!m || m[2].length!==i+1 || m[1]===m[3] || m[4]===m[5] ||
          occupied.has(m[4]) || occupied.has(m[5]))reject(whole,'locants');
        occupied.add(m[4]);occupied.add(m[5]);
      }
      return '';
    });
    if(rest.includes(';'))reject(s);
  }
  const stack=[];
  for(const ch of s){
    if(Object.hasOwn(pairs,ch))stack.push(pairs[ch]);
    else if(')]}'.includes(ch) && stack.pop()!==ch)reject(s);
    if(stack.length>12)reject(s,'limit');
  }
  if(stack.length)reject(s);
}
function wholeWord(s) {
  return s.replace(/(^|\)-|^(?:rac|rel)-)(顺|反)(?:式)?-?/g,(_,lead,word)=>lead+(word==='顺'?'cis-':'trans-'))
    .replace(/^(?:邻位|邻)-?/,'o-').replace(/^(?:间位|间)-?/,'m-').replace(/^(?:对位|对)-?/,'p-');
}
function splitPosition(s) {
  const m=locRE.exec(s);
  if(!m)return null;
  const raw=m[1],parts=raw.split(',');
  if(parts.length>30 || parts.some(k=>/^(?:0|\d{4})/.test(k)))reject(s);
  return [m[0],parts.length];
}
function yl(s) {
  const ringGroup=/^(.*?)\[([^\[\]]+联[^\[\]]+)\]-(\d+'{0,9})-基$/.exec(s);
  if(ringGroup){
    const a=assemblyRoot(ringGroup[2]);
    if(a&&a[0]===ringGroup[2])return branches(ringGroup[1])+'['+a[1].replace(/e$/,'')+']-'+ringGroup[3]+'-yl';
  }
  const assembly=/^(.*?)\[(1,1'-联苯|[12],[12]'-联萘|1,1':[234]',1''-三联苯|2,2'-联吡啶|[23],[23]'-联(?:噻吩|呋喃|硒吩|碲吩))\]-(\d+'{0,2})-基$/.exec(s);
  if(assembly){
    const [,pre,root,site]=assembly;
    if(!terminal.has(root))reject(s);
    return branches(pre)+'['+terminal.get(root).replace(/e$/,'')+']-'+site+'-yl';
  }
  // An added hydrogen belongs to the suffix / free-valence locant,
  // including on a charged heterocycle. Do not treat it as an isotope.
  const added=/^(.+?)(?:-(\d+[a-z]?)-正离子)?-(\d+[a-z]?'*)(\(\d+[a-z]?'*H\))?-(亚?基)$/.exec(s);
  if(added&&(added[2]||added[4])){
    const [,before,ion,where,h,ending]=added;
    const joined=!ion&&joinedSpiro(before);
    if(joined)return joined.replace(/e\]$/,']')+'-'+where+(h||'')+'-'+(ending==='基'?'yl':'ylidene');
    const ring=lookupRoot(before);
    if(ring){
      const [z,en]=ring;
      const stem=en.replace(/e$/,'');
      return branches(before.slice(0,-z.length))+stem+(ion?'-'+ion+'-ium':'')+
        '-'+where+(h||'')+'-'+(ending==='基'?'yl':'ylidene');
    }
  }
  const unsat=/^(.+-[\d,()]+-[一二三四五六七八九十]*(?:烯|炔))(?:-(\d+)-(亚?基)|(酰基|酰氨基|酰氧基))$/.exec(s);
  if(unsat){
    const root=positional(unsat[1]);
    if(!root)return null;
    return root.replace(/e$/,'')+(unsat[2]?'-'+unsat[2]+(unsat[3]==='亚基'?'-ylidene':'-yl'):
      ({酰基:'oyl',酰氨基:'amido',酰氧基:'oyloxy'})[unsat[4]]);
  }
  const y=/^([甲乙丙丁戊己庚辛壬癸]|[一二三四五六七八九十]+烷?)-(\d+)-亚基$/.exec(s);
  if(y){
    const n=c.indexOf(y[1].replace(/烷$/,''));
    if(n>0)return chain[n]+'an-'+y[2]+'-ylidene';
  }
  if(/-\d+[a-z]?'*-亚基$/.test(s)){
    const base=yl(s.slice(0,-2)+'基');
    return base&&base+'idene';
  }
  const m=/^(.*)-(\d+[a-z]?'*|[NOPSB]'*)-基$/.exec(s);
  if(!m)return null;
  const n=m[1],root=terminal.get(n);
  if(n.endsWith(']')){
    const spiro=joinedSpiro(n);
    if(spiro)return spiro.replace(/e\]$/,']')+'-'+m[2]+'-yl';
  }
  if(!root){
    const hit=lookupRoot(n);
    if(hit && /(?:e|furan|pyran)$/.test(hit[1]))
      return branches(n.slice(0,-hit[0].length))+hit[1].replace(/e$/,'')+'-'+m[2]+'-yl';
  }
  if(root && /(?:furan|pyran)$/.test(root))return root+'-'+m[2]+'-yl';
  if(root && /^[\w,'\-. \[\]():]+e$/.test(root))return root.slice(0,-1)+'-'+m[2]+'-yl';
  const poly=/^(.*(?:环|螺)\[[\d.^,]+\])([甲乙丙丁戊己庚辛壬癸]|[一二三四五六七八九十]+)(?:烷)?$/.exec(n);
  if(poly){
    const tail=chainLookup(poly[2]);
    if(tail&&tail[0]===poly[2])return branches(poly[1])+chain[tail[1]]+'an-'+m[2]+'-yl';
  }
  const ring=n.startsWith('环'),name=ring?n.slice(1):n,stem=chainLookup(name);
  if(stem && [stem[0],stem[0]+'烷'].includes(name))
    return (ring?'cyclo':'')+chain[stem[1]]+'an-'+m[2]+'-yl';
  return null;
}
// A locant supplied to a complex branch belongs to that branch, not
// to the last word in the enclosing parent.
function bridgePrefix(s){
  const pair=/^二螺\[(\d{1,2})\.(\d{1,2})\.(\d{1,2})(?:\^(\d{1,2}))?\.(\d{1,2})(?:\^(\d{1,2}))?\]/.exec(s);
  if(pair){
    const [,a,b,c,last,d,first]=pair.map(Number);
    if(a<2||c<2||b+d<1||a+b+c+d>148||pair[4]&&last!==a+b+2||pair[6]&&first!==a+1)reject(s,'locants');
    return [pair[0],'dispiro'+pair[0].slice(2)];
  }
  const m=/^([双二三四五六七八九十]环|螺)\[([0-9.,^]{3,96})\]/.exec(s);
  if(!m)return null;
  const [,word,sites]=m,n=word==='螺'?1:word==='双环'?2:numbers.indexOf(word[0]);
  const dims=sites.split('.'),k=n===1?2:3;
  if(dims.length!==n+1 || dims.slice(0,k).some(v=>!/^(?:0|[1-9]\d?)$/.test(v)))reject(s,'locants');
  let atoms=dims.slice(0,k).reduce((a,b)=>a+Number(b),n===1?1:2);
  for(let i=k;i<dims.length;i++){
    const link=/^(\d{1,2})\^([1-9]\d?),([1-9]\d?)$/.exec(dims[i]);
    if(!link||link[2]===link[3]||Math.max(+link[2],+link[3])>atoms)reject(s,'locants');
    atoms+=Number(link[1]);
  }
  if(atoms<3 || atoms>150)reject(s,'locants');
  return [m[0],(n===1?'spiro':n===2?'bicyclo':nword[n]+'cyclo')+'['+sites+']'];
}
function branches(raw) {
  let s=raw,out='';
  while(s){
    if(out && s.startsWith('-')){out+='-';s=s.slice(1);if(!s)break;}
    const isotope=/^\((?:(?:[0-9]+[a-z]?|[NOPSB])'{0,3}(?:,(?:[0-9]+[a-z]?|[NOPSB])'{0,3})*-\d{1,3}[A-Z][a-z]?\d*,?)+\)-?/.exec(s);
    if(isotope){out+=isotope[0];s=s.slice(isotope[0].length);continue;}
    const repeated=/^(双|三|四)\((\[[\d,]+\][\p{Script=Han}]+并)\)(\[[\da-z',:-]+\])/u.exec(s);
    if(repeated){
      const n=repeated[1]==='双'?2:numbers.indexOf(repeated[1]);
      const unit=fused(repeated[2]);
      if(!unit||unit[0]!==repeated[2]||repeated[3].split(':').length!==n)reject(s,'locants');
      out+=complex[n]+unit[1]+repeated[3];s=s.slice(repeated[0].length);continue;
    }
    const fusion=fused(s);
    if(fusion){
      s=s.slice(fusion[0].length);
      const joint=/^\[(?:[0-9a-z',:;-]{1,88})\]/.exec(s);
      if(!joint)reject(s);
      out+=fusion[1]+joint[0];s=s.slice(joint[0].length);continue;
    }
    // One numbered carbon can set both faces of a disubstituted ring.
    // Keep R*/S* and RS/SR on that anchor. A single star in an ordinary
    // list with no such relation is handled separately below.
    const oneGroup=/^\((?:\d+[a-z]?'*)?(?:RS|SR|[RS]\*)\)-/.exec(s);
    if(oneGroup){out+=oneGroup[0];s=s.slice(oneGroup[0].length);continue;}
    const faceGroup=/^\(([^()]+)\)-/.exec(s);
    if(faceGroup&&(/(?:^|-)(?:cis|trans)-$/.test(out)||/^(?:cis|trans)-/.test(s.slice(faceGroup[0].length)))&&
        faceGroup[1].split(',').every(t=>/^\d+[a-z]?'*(?:RS|SR|[RS]\*?|[EZ])$/.test(t))){
      out+=faceGroup[0];s=s.slice(faceGroup[0].length);continue;
    }
    const starred=/^\((?:\d+[a-z]?(?:[RS]\*?|[EZ]),)+\d+[a-z]?(?:[RS]\*?|[EZ])\)-/.exec(s);
    if(starred&&starred[0].includes('*')){
      if(out||starred[0].split('*').length<3)reject(s,'locants');
      out+=starred[0];s=s.slice(starred[0].length);continue;
    }
    const stereo=/^(?:(?:cis|trans|endo|exo|syn|anti|[omp]|rac|rel|[DL]|α|β|(?:\d+[a-z]?'*H,)*\d+[a-z]?'*H)-|\((?:\d+[a-z]?'{0,3})?(?:[RSrsEZ]|[HD]|[0-9]{1,3}[A-Z][a-z]?\d*)(?:,(?:\d+[a-z]?'{0,3})?[RSrsEZ])*\)-?|\((?:(?:\d+[a-z]?|[NOPSB])(?:,(?:\d+[a-z]?|[NOPSB]))*-)?\d{1,3}[A-Z][a-z]?\d*\)-?)/.exec(s);
    if(stereo){out+=stereo[0];s=s.slice(stereo[0].length);continue;}
    const lambda=/^(\d+[a-z]?)λ([46])-/.exec(s);
    if(lambda){
      const site=lambda[1],oxide=lambda[2]==='6'?site+','+site+'-二氧亚基-':site+'-氧亚基-';
      if(!raw.startsWith(oxide)&&!raw.slice(0,-s.length).includes('-'+oxide))reject(s,'locants');
      out+=lambda[0];s=s.slice(lambda[0].length);continue;
    }
    // Only simple ligands whose first character is not a chain length.
    // Example: 二十二氟癸烷. Do not reinterpret 二十二烷基 as a multiplier.
    const large=/^([二三四五六七八九]十[一二三四五六七八九]?)(氢|氟|氯|溴|碘)/.exec(s);
    if(large){
      const k=c.indexOf(large[1]);
      if(k<20)reject(s);
      out+=chain[k]+'a'+({氢:'hydro',氟:'fluoro',氯:'chloro',溴:'bromo',碘:'iodo'})[large[2]];
      s=s.slice(large[0].length);continue;
    }
    const bridge=bridgePrefix(s);
    if(bridge){out+=bridge[1];s=s.slice(bridge[0].length);continue;}
    const specific=lookupPrefix(s);
    if(specific && /^\d+-/.test(specific[0])) {
      out+=specific[1];s=s.slice(specific[0].length);continue;
    }
    const at=splitPosition(s);
    if(at){
      out+=at[0];s=s.slice(at[0].length);
      if(at[1]===1&&/^\(\d{1,3}[A-Z][a-z]?\d*\)/.test(s))continue;
    }
    const indiv=lookupPrefix(s);
    // A single bridge joins two sites, with no multiplying prefix.
    if(at&&indiv&&/^(?:[甲乙丙氧硫氨]|亚氨)桥$/.test(indiv[0])){
      if(at[1]!==2||new Set(at[0].slice(0,-1).split(',')).size!==2)reject(raw,'locants');
      out+=indiv[1];s=s.slice(indiv[0].length);continue;
    }
    let factor=1;
    if(!indiv || (at && at[1]>1)) {
      // CCS 2017 §1.3.2.2. A bracketed complex substituent may
      // be counted with 叁, 肆, etc. Keep the locant count check.
      const big=repeatedIons.indexOf(s[0]);
      const mul=multiplier(s)||(big===2||big>2&&/^.-?[([{]/.test(s)?[s[0],big]:null);
      if(mul && (!indiv || at?.[1]===mul[1])) {
        factor=mul[1];s=s.slice(mul[0].length);
        if(s[0]==='-')s=s.slice(1);
      }
    }
    if(at && at[1]!==factor && !(at[1]===1 && factor>1 && !/^\d/.test(at[0])))reject(raw,'locants');
    if(!s)reject(raw);
    // CCS §4.1.2. 化 in 二氢化, 四氢化, ... is optional.
    // Only normalize a counted prefix with its own checked locants.
    if(at&&factor>=2&&factor%2===0)s=s.replace(/^氢(?:化|\(化\))/,'氢');
    let word;
    if(Object.hasOwn(pairs,s[0])) {
      const k=close(s); if(k<2)reject(s);
      const inside=s.slice(1,k);
      const sub=prefix.get(inside) || radical(inside);
      word=s[0]+sub+s[k];s=s.slice(k+1);
      if(s.startsWith('氨基羰基')){word+='carbamoyl';s=s.slice(4);}
      else if(s.startsWith('氨基硫羰基')){word+='carbamothioyl';s=s.slice(5);}
      else if(s.startsWith('氨基磺酰基')){word+='sulfamoyl';s=s.slice(5);}
      else if(s.startsWith('氧基')){word+='oxy';s=s.slice(2);}
      else if(s.startsWith('氨基')){word+='amino';s=s.slice(2);}
      else if(/^[硫硒碲]基/.test(s)){
        word+=({硫:'sulfanyl',硒:'selanyl',碲:'tellanyl'})[s[0]];s=s.slice(2);
      }
      out+=(factor===1?'':complex[factor])+word;
    } else {
      const v=lookupPrefix(s);if(!v)reject(s);
      word=v[1];s=s.slice(v[0].length);
      if(factor>1 && (requiresBis(word)||/^(?:di|tri|tetra)|\d/.test(word)))
        out+=complex[factor]+'('+word+')';
      else out+=nword[factor]+word;
    }
  }
  return out;
}
function radical(s) {
  if(s.endsWith('丙氮-1-烯-1-基'))return branches(s.slice(0,-'丙氮-1-烯-1-基'.length))+'triaz-1-en-1-yl';
  if(s.endsWith('肼基硫羰基'))return branches(s.slice(0,-5))+'hydrazinecarbothioyl';
  if(s.endsWith(')肼亚基')&&s[0]==='('&&close(s)===s.length-4)return '('+radical(s.slice(1,-4))+')hydrazinylidene';
  if(s.startsWith('N-')&&s.endsWith('氨基硫羰基'))return branches(s.slice(2,-5))+'carbamothioyl';
  for(const [zh,en] of [['-λ4-硫烷亚基','-λ4-sulfanylidene'],['-λ4-硫烷基','-λ4-sulfanyl']])
    if(s.endsWith(zh))return branches(s.slice(0,-zh.length))+en;
  if(s.endsWith('二氧亚基-λ6-硫烷基'))
    return branches(s.slice(0,-'二氧亚基-λ6-硫烷基'.length))+'dioxo-λ6-sulfanyl';
  const acyl=/^(.+)-(\d+[a-z]?'*)-(甲酰基|甲酰氨基|甲酰氧基|磺酰基|磺酰氨基)$/.exec(s);
  if(acyl){
    const [,before,loc,end]=acyl;
    // Keep the locant on the cyclic parent of a carbonyl or sulfonyl
    // prefix. Never insert the external carbon into the parent ring.
    const unsat=/-(?:[二三四五六七八九十]*)(?:烯|炔)$/.test(before)&&positional(before);
    const ring=unsat?[before,unsat]:lookupRoot(before);
    if(ring)return branches(before.slice(0,-ring[0].length))+ring[1]+'-'+loc+'-'+
      ({甲酰基:'carbonyl',甲酰氨基:'carboxamido',甲酰氧基:'carbonyloxy',磺酰基:'sulfonyl',磺酰氨基:'sulfonamido'})[end];
  }
  const alkylene=/^(.+-\d+['a-z]*-基)(甲基|乙基)$/.exec(s);
  if(alkylene){
    const group=yl(alkylene[1]);
    if(group)return '('+group+')'+(alkylene[2]==='甲基'?'methyl':'ethyl');
  }
  const isotopeHydride=/^(\(\d{1,3}[A-Z][a-z]?\d*\))([甲乙丙丁戊己庚辛壬癸][硅锗锡铅]基)$/.exec(s);
  if(isotopeHydride)return isotopeHydride[1]+alkyl.get(isotopeHydride[2]);
  if(s==='甲硅氧基')return 'silyloxy';
  if(s.endsWith('硅基')&&alkyl.has(s))return alkyl.get(s);
  const sila=/^(.+)硅(氧?)基$/.exec(s);
  if(sila){
    const word=branches(sila[1])+'silyl';
    return sila[2]?'['+word+']oxy':word;
  }
  const linked=yl(s);
  if(linked)return linked;
  const m=/^(.*?)([0-9]+[a-z]?H-)?([^,()[\]{}]+?)-(\d+[a-z]?'*)-基$/.exec(s);
  if(m && terminal.has(m[3])){
    const t=yl(m[3]+'-'+m[4]+'-基');
    if(t)return branches(m[1])+(m[2]||'')+t;
  }
  return branches(s);
}
add(prefix,'三硫代磺酸基=trithiosulfo');
add(terminal,'三硫代氨基甲酸酐=thiuram monosulfide|四硫代氨基甲过酸酐=thiuram disulfide|磺胺酸=4-aminobenzene-1-sulfonic acid');
const endings={
  '甲脒正离子':['carboxamidinium','carboxamidinium'],'甲脒':['carboximidamide','carboximidamide'],
  ...Object.fromEntries(halideWords.map(([z,,e])=>['甲酰'+z,['carbonyl '+e,'carbonyl '+e]])),
  ...Object.fromEntries(halideWords.map(([z,,e])=>['磺酰'+z,['sulfonyl '+e,'sulfonyl '+e]])),
  '磺酰胺':['sulfonamide','sulfonamide'],'亚磺酰胺':['sulfinamide','sulfinamide'],
  '醇':['ol','ol'],'酚':['ol','ol'],'硫醇':['thiol','thiol'],'硫酚':['thiol','thiol'],
  '硒醇':['selenol','selenol'],'硒酚':['selenol','selenol'],
  '硫代甲酰胺':['carbothioamide','carbothioamide'],'甲硫醛':['carbothialdehyde','carbothialdehyde'],'甲硒醛':['carboselenaldehyde','carboselenaldehyde'],
  '甲碲醛':['carbotelluraldehyde','carbotelluraldehyde'],'硒酮':['selone','selone'],'碲酮':['tellone','tellone'],
  '碲酚':['tellurol','tellurol'],'碲醇':['tellurol','tellurol'],'硒醛':['selenal',null],'碲醛':['tellural',null],
  '酮':['one','one'],'醛':['al',null],'硫酮':['thione','thione'],'硫醛':['thial',null],
  '烯':['ene',null],'炔':['yne',null],'胺':['amine','amine'],'亚胺':['imine','imine'],
  '酸':['oic acid',null],'腈':['nitrile',null],'酰胺':['amide',null],
  '羧酸':['carboxylic acid','carboxylic acid'],'甲酸':['carboxylic acid','carboxylic acid'],
  '硒酸':['selenonic acid','selenonic acid'],'碲酸':['telluronic acid','telluronic acid'],
  '亚硒酸':['seleninic acid','seleninic acid'],'亚碲酸':['tellurinic acid','tellurinic acid'],
  '亚磺酸':['sulfinic acid','sulfinic acid'],'磺酸':['sulfonic acid','sulfonic acid'],'甲醛':['carbaldehyde','carbaldehyde'],
  '甲腈':['carbonitrile','carbonitrile'],'甲酰胺':['carboxamide','carboxamide'],
  '甲酰肼':['carbohydrazide','carbohydrazide'],'磺酰肼':['sulfonohydrazide','sulfonohydrazide'],
};
const stemTail=[...c.slice(1).map((s,i)=>[s,i+1])].sort((a,b)=>b[0].length-a[0].length);
const bondSite=positions+"(?:\\(\\d+[a-z]?\\))?";
const bondSites=bondSite+'(?:,'+bondSite+')*';
const addedH="[0-9]+[a-z]?'*H";
const sfx=new RegExp('-('+bondSites+'(?:\\('+addedH+'(?:,'+addedH+')*\\))?)-([一二三四五六七八九十]*)('+Object.keys(endings).join('|')+')$');
function positional(s) {
  let raw=s,stack=[];
  for(let part;(part=sfx.exec(raw));){
    const [all,loc,mult,end]=part;
    const n=loc.replace(/\([^()]*H\)$/,'').split(',').length;
    if(!/烯|炔/.test(end)&&/\(\d+[a-z]?\)/.test(loc))reject(s,'locants');
    if(!endings[end] || n>20 || mult!==(n===1?'':numbers[n]))reject(s,'locants');
    stack.unshift({end,loc,n});raw=raw.slice(0,-all.length);
  }
  if(!stack.length)return null;
  const ring=lookupRoot(raw);
  const joined=joinedSpiro(raw);
  const saturated=raw.endsWith('烷'),r=raw.replace(/[烷碳]$/,'');
  const stem=stemTail.find(([z])=>r.endsWith(z));
  const cyclic=!!stem && r.endsWith('环'+stem[0]);
  let name,remain,aromatic=false;
  if(joined){name=joined;remain='';aromatic=true;}
  else if(/-\d+[a-z]?-正离子$/.test(raw)){
    name=chargedParts(raw);if(!name)reject(raw);remain='';aromatic=true;
  }
  else if(ring && (!stem || ring[0].length>(stem[0].length+(saturated?1:0)+(cyclic?1:0)))) {
    name=ring[1];remain=raw.slice(0,-ring[0].length);aromatic=true;
  } else if(stem) {
    const u=stack[0];
    name=(cyclic?'cyclo':'')+chain[stem[1]]+(['烯','炔'].includes(u.end)?u.n>1?'a':'':'ane');
    remain=r.slice(0,-stem[0].length-(cyclic?1:0));
  } else return null;
  for(let i=0;i<stack.length;i++) {
    const {loc,n,end}=stack[i],word=endings[end][aromatic?1:0];
    if(!word || (i && !['烯','炔'].includes(stack[i-1].end)))reject(s);
    const count=!['烯','炔'].includes(end)&&/^[aeiou]/.test(word)?nword[n].replace(/a$/,''):nword[n];
    const suffix=count+word;
    if(/^[aeiouy]/i.test(suffix))name=name.replace(/e(\)?\]?)$/,'$1');
    name+='-'+loc+'-'+suffix;
  }
  return branches(remain)+name;
}
function joinedSpiro(s) {
  // CCS §3.7.2.1 (p. 106): the CAS form puts indicated H just
  // after the junction pair. The printed naphthalene example also
  // omits the square brackets around this single retained root.
  const cas=/^(\d+[a-z]?,\d+[a-z]?')\(((?:\d+[a-z]?'?H,)*\d+[a-z]?'?H)\)-螺二(?:\[(.+)\]|(萘))$/.exec(s);
  if(cas)s=cas[2]+'-'+cas[1]+'-螺二['+(cas[3]||cas[4])+']';
  const two=/^(.*?)(\d+,\d+')-螺二\[(.+)\]$/.exec(s);
  if(two)return branches(two[1])+two[2]+'-spirobi['+parent(two[3])+']';
  const marker=s.indexOf('螺[');
  if(marker<0 || !s.endsWith(']'))return null;
  const middle=s.slice(marker+2,-1);
  const m=/^(.+)-(\d+[a-z]?,\d+[a-z]?')-(.+)$/.exec(middle);
  if(!m)return null;
  const sub=part=>{
    const onRing=/^(环[丙丁戊己庚辛壬癸])\[(\d+(?:,\d+)*)\]([二三四]?烯)$/.exec(part);
    if(!onRing)return parent(part);
    return positional(onRing[1]+'-'+onRing[2]+'-'+onRing[3]).replace('-'+onRing[2]+'-','['+onRing[2]+']');
  };
  return branches(s.slice(0,marker))+'spiro['+parent(m[1])+'-'+m[2]+'-'+sub(m[3])+']';
}
// CCS 2017 §§6.5.5.1–6.5.5.4. In a lactone the first locant
// denotes the carbonyl carbon (default 1). A sultone needs both
// attachment positions, with the sulfur side given first.
function ringClosure(s){
  const m=/^(.+)-(?:(\d+),)?(\d+)-(内酯|内酰胺|内亚氨酸|磺内酯|亚磺内酯|磺内酰胺|碳内酯)$/.exec(s);
  if(!m)return null;
  const [,head,first,last,end]=m;
  const start=first||'1';
  if(start===last||start[0]==='0'||last[0]==='0')reject(s,'locants');
  const suffix=({内酯:'lactone',内酰胺:'lactam',内亚氨酸:'lactim',磺内酯:'sultone',亚磺内酯:'sultine',磺内酰胺:'sultam',碳内酯:'carbolactone'})[end];
  const chainHead=head.replace(/烷$/,''),stem=stemTail.find(([z])=>chainHead.endsWith(z));
  if(!end.startsWith('内')){
    if(!first)reject(s,'locants');
    const base=parent(stem?chainHead+'烷':head);
    return base+'-'+first+','+last+'-'+suffix;
  }
  if(!stem||start!=='1'||+last>stem[1]||+last<2)reject(s,'locants');
  return branches(chainHead.slice(0,-stem[0].length))+chain[stem[1]]+'ano-'+last+'-'+suffix;
}
// First scheme, CCS Table 3-4. Keep the locants of the
// replacement atoms separate from those of the double bonds.
function unsaturatedReplacement(s){
  const m=/(?:^|(?<=-))((?:\d{1,2}(?:,\d{1,2}){0,9}-[二三四五六七八九十]?[氧硫硒碲氮磷硅硼]杂-?){1,8})环([丙丁戊己庚辛壬癸])-(\d{1,2}(?:,\d{1,2}){0,9})-([二三四五六七八九十]?)烯$/.exec(s);
  if(!m)return null;
  const n=c.indexOf(m[2]),edges=m[3].split(',').map(Number),atoms=new Map();
  if(edges.length!==(m[4]?numbers.indexOf(m[4]):1)||edges.some(x=>x<1||x>n)||new Set(edges).size!==edges.length)
    reject(s,'locants');
  const groups=[];
  for(const [,sites,count,z] of m[1].matchAll(/([\d,]+)-([二三四五六七八九十]?)([氧硫硒碲氮磷硅硼])杂/g)){
    const ids=sites.split(',').map(Number);
    if(ids.length!==(count?numbers.indexOf(count):1))reject(s,'locants');
    for(const x of ids){
      if(x<1||x>n||atoms.has(x))reject(s,'locants');
      atoms.set(x,z);
    }
    const prefix=({氧:'oxa',硫:'thia',硒:'selena',碲:'tellura',氮:'aza',磷:'phospha',硅:'sila',硼:'bora'})[z];
    groups.push(sites+'-'+nword[ids.length]+prefix);
  }
  for(const [i,z] of atoms){
    const order=2+Number(edges.includes(i))+Number(edges.includes(i===1?n:i-1));
    if(order>({氧:2,硫:2,硒:2,碲:2,氮:3,磷:3,硅:4,硼:3})[z])reject(s,'locants');
  }
  return branches(s.slice(0,m.index))+groups.join('-')+'cyclo'+chain[n]+(edges.length>1?'a':'')+'-'+m[3]+'-'+nword[edges.length]+'ene';
}
function parent(s) {
  const replacement=unsaturatedReplacement(s);
  if(replacement)return replacement;
  if(terminal.has(s))return terminal.get(s);
  // §6.5.2. Match the complete suffix before 磺酸/硒酸. Check
  // the parent and the number of suffix sites by the ordinary rule.
  if(s.endsWith('酸')){
    const t=chalcogenEndings.find(x=>s.endsWith(x.zh));
    if(t){
      const stem=s.slice(0,-t.zh.length);
      if(!stem||/-[0-9,]+-[二三四五六七八九十]$/.test(stem))reject(s,'locants');
      const root=parent(stem+(t.high?'磺酸':'亚磺酸'));
      const tail=t.high?'sulfonic acid':'sulfinic acid';
      if(!root?.endsWith(tail))reject(s);
      return root.slice(0,-tail.length)+t.en;
    }
  }
  const closure=ringClosure(s);if(closure)return closure;
  const phosphorus=/^(.*?)硫代次膦-([OS])-酸$/.exec(s);
  if(phosphorus)return branches(phosphorus[1])+'phosphinothioic '+phosphorus[2]+'-acid';
  const silanamine=/^(.*?)硅\((\d{1,3}N)\)胺$/.exec(s);
  if(silanamine)return branches(silanamine[1])+'silan('+silanamine[2]+')amine';
  const thioPeroxol=/^(.+烷)-(\(\d{1,3}O\))?O-硫代过氧醇$/.exec(s);
  if(thioPeroxol)return parent(thioPeroxol[1])+'-'+(thioPeroxol[2]||'')+'SO-thioperoxol';
  // O-acyl hydroxylamine. Require the site on the acyl group.
  const acyl=/^O-(.+?酰)(-N(?:,N)?-.+?)?(\(\d{1,3}[NO](?:,\d{1,3}[NO])?\))?羟胺$/.exec(s);
  if(acyl&&prefix.has(acyl[1]+'基'))return 'O-'+prefix.get(acyl[1]+'基')+
    (acyl[2]?'-'+branches(acyl[2].slice(1)):'')+(acyl[3]||'')+'hydroxylamine';
  // Two independently named organyl groups in a functional class name.
  if(s.startsWith('二(')&&s.endsWith(')胺')&&close(s,1)===s.length-2)
    return 'bis'+esterGroup(s.slice(1,-1))+'amine';
  const ether=/^(.+?)(二?[硫硒碲]醚)$/.exec(s);
  if(ether){
    const org=ether[1],suffix=({硫醚:' sulfide',硒醚:' selenide',碲醚:' telluride',二硫醚:' disulfide',二硒醚:' diselenide',二碲醚:' ditelluride'})[ether[2]];
    const group=x=>alkyl.has(x)||Object.hasOwn(pairs,x[0])&&close(x)===x.length-1;
    if(org[0]==='二'&&group(org.slice(1)))return (Object.hasOwn(pairs,org[1])?'bis':'di')+esterGroup(org.slice(1))+suffix;
    const parts=[];
    for(let i=1;i<org.length;i++){
      const left=org.slice(0,i),right=org.slice(i);
      if(group(left)&&group(right))parts.push(esterGroup(left)+' '+esterGroup(right)+suffix);
    }
    if(parts.length!==1)reject(s,parts.length?'ambiguous':'unread');
    return parts[0];
  }
  const acid=/^(.+?)(硫|硒|碲)(硫)?代(甲)?-(O|S|Se|Te)-酸$/.exec(s);
  if(acid) {
    const [_,stem,x,b,carbo,hetero]=acid;
    const en=carbo?parent(stem):parent(stem.endsWith('烷')?stem:stem+'烷');
    if(!en)reject(s);
    return en+(carbo?'carbo':'')+({硫:'thio',硒:'seleno',碲:'telluro'})[x]+(b?'thio':'')+'ic '+hetero+'-acid';
  }
  const spiro=joinedSpiro(s);if(spiro)return spiro;
  const monoAcid=/^(环[甲乙丙丁戊己庚辛壬癸]烷)(亚?[硒碲磺]酸)$/.exec(s);
  if(monoAcid)return parent(monoAcid[1])+endings[monoAcid[2]][0];
  const conventional=/^(.*?)(\d+(?:,\d+)*)-(环?[甲乙丙丁戊己庚辛壬癸])烷?([二三四]?)(醇|酮|[烯炔](?:二?(?:酸|醛|腈|酰胺|酰肼))?|胺|硫醇)$/.exec(s);
  if(conventional) {
    const [_,pre,where,base,mult,end]=conventional;
    return parent(pre+base+'-'+where+'-'+mult+end);
  }
  const dipyridyl=/^\[?([234]),([234])'-联吡啶\]?-?(?:N,N'|1,1')-二氧化物$/.exec(s);
  if(dipyridyl&&s.startsWith('[')===s.includes(']'))
    return dipyridyl[1]+','+dipyridyl[2]+"'-bipyridine 1,1'-dioxide";
  const ringN=/^(.*?(?:吡啶|喹啉|吖啶|菲啶|哌啶|吡咯烷|吗啉|噁唑|噻唑|硒唑|哒嗪|嘧啶|吡嗪|三嗪|喹喔啉|喹唑啉|菲咯啉|吩嗪|萘啶|哌嗪))-?N-氧化物$/.exec(s);
  if(ringN)return parent(ringN[1])+' N-oxide';
  const substitutedN=/^(.*(?:吡嗪|哒嗪|嘧啶|三嗪|喹喔啉|喹唑啉|萘啶|吡啶|喹啉).+?)-?N-氧化物$/.exec(s);
  if(substitutedN)return parent(substitutedN[1])+' N-oxide';
  if(s.endsWith('腈氧化物'))return parent(s.slice(0,-3))+' oxide';
  if(s.endsWith('亚胺氧化物'))return parent(s.slice(0,-3))+' N-oxide';
  if(s.startsWith('S-')&&s.endsWith('异硫脲'))return 'S-'+esterGroup(s.slice(2,-3))+' carbamimidothioate';
  if(s.endsWith('胺负离子'))return branches(s.slice(0,-4))+'azanide';
  const peroxy=/^(.*?)过氧([甲乙丙丁戊己庚辛壬癸]-[\d,]+-[二三四]?(?:烯|炔))酸$/.exec(s);
  if(peroxy){
    const word=positional(peroxy[1]+peroxy[2]);if(!word)reject(s);
    return word+'peroxoic acid';
  }
  const oxide=/^(.+?)(\d+(?:,\d+)*)-([二三四]?)氧化物$/.exec(s);
  if(oxide){
    const n=oxide[2].split(',').length;
    if(n!==(oxide[3]?numbers.indexOf(oxide[3]):1))reject(s,'locants');
    // A retained material parent can include the numbered oxide.
    // Stripping it first may leave a non-standalone heterocycle
    // spelling, as in dithienophosphole 4-oxide.
    const complete=lookupRoot(s);
    if(complete&&complete[1].endsWith(' '+oxide[2]+'-'+nword[n]+'oxide'))
      return branches(s.slice(0,-complete[0].length))+complete[1];
    return parent(oxide[1].replace(/-$/,''))+' '+oxide[2]+'-'+nword[n]+'oxide';
  }
  if(s.endsWith('肟')&&/[酮醛]肟$/.test(s))return parent(s.slice(0,-1))+' oxime';
  if(s.endsWith('二酮二肟'))return parent(s.slice(0,-2))+' dioxime';
  const unsat=/^(.+)-([\d,]+)-[一二三四五六七八九十]*(?:烯|炔)(二?(?:酸|醛|腈|酰胺|酰肼))$/.exec(s);
  if(unsat){
    const suffix=unsat[3],word=positional(s.slice(0,-suffix.length));
    if(!word)reject(s);
    const end=({酸:'oic acid',醛:'al',腈:'nitrile',酰胺:'amide',二酸:'dioic acid',二醛:'dial',二腈:'dinitrile',二酰胺:'diamide',酰肼:'hydrazide',二酰肼:'dihydrazide'})[suffix];
    return (/^[aeiou]/.test(end)?word.replace(/e$/,''):word)+end;
  }
  const pos=positional(s);if(pos)return pos;
  const tail=lookupRoot(s);
  if(!tail)reject(s);
  const p=s.slice(0,-tail[0].length);
  return branches(p)+tail[1];
}
function anhydride(s){
  if(s==='乙丙酸酐')return 'acetic propionic anhydride';
  const sulfur=s.endsWith('酸硫代酸酐');
  let rest=s.slice(0,-(sulfur?4:1));
  if(rest.endsWith('酸酸'))rest=rest.slice(0,-1);
  const sides=rest.split(/(?<=酸)-?/).filter(Boolean);
  if(!(sides.length===1||sides.length===2))reject(s);
  const words=sides.map(z=>{
    if(!z.endsWith('酸'))reject(s);
    if(z==='苯硫代甲酸')return 'thiobenzoic';
    if(z==='硫代乙酸')return 'thioacetic';
    if(z.endsWith('硫代酸')||z.endsWith('硫代甲酸')){
      const acid=parent(z.replace(/硫代(甲)?酸$/,'$1酸'));
      if(/carboxylic acid$/.test(acid))return acid.replace(/carboxylic acid$/,'carbothioic');
      if(!/oic acid$/.test(acid)){
        if(/formic acid$/.test(acid))return acid.replace(/formic acid$/,'methanethioic');
        if(/acetic acid$/.test(acid))return acid.replace(/acetic acid$/,'ethanethioic');
        reject(s);
      }
      return acid.replace(/oic acid$/,'ethioic');
    }
    const word=parent(z);
    if(!word.endsWith(' acid'))reject(s);
    return word.slice(0,-5);
  });
  return words.join(' ')+(sulfur?' thioanhydride':' anhydride');
}
// R–B(OH)2 and B(OH)3 share the Chinese ending 硼酸. A literal
// substitution on "boric acid" would instead produce R–O–B(OH)2.
function boronic(base) {
  if(!base.endsWith('硼酸')||base==='硼酸'||base.endsWith('氟硼酸')||base.endsWith('次硼酸'))return null;
  let group=base.slice(0,-2);
  const wrapped=Object.hasOwn(pairs,group[0]) && close(group)===group.length-1;
  if(wrapped)group=group.slice(1,-1);
  const word=alkyl.get(group)||radical(group);
  if(!/(?:yl|benzyl)$/.test(word)||/(?:oxy|amino|sulfanyl)$/.test(word))reject(group);
  return (wrapped?'('+word+')':word)+'boronic acid';
}
// Acid and salt portions precede the alcohol-derived groups in
// Chinese. A single site count does not determine a polyacid ester:
// O1,O1 and O1,O3 correspond to different molecular graphs.
function esterGroup(body){
  if(alkyl.has(body))return alkyl.get(body);
  if(Object.hasOwn(pairs,body[0])&&close(body)===body.length-1)
    return '('+radical(body.slice(1,-1))+')';
  reject(body);
}
// CCS 2017 §6.5.4, p.230. O-ethyl and S-ethyl are connectivity
// instructions: the chalcogen on the other position is double-bonded.
// CCS 2017 §6.5.1.3.4 and pp.229–230. A pair such as 碲硒代
// consumes both oxygen sites of one acid. Never allow the first
// element of a pair to lengthen the parent hydride (乙碲烷).
const oxyReplacements={
  硫:['thio','O','S'],硒:['seleno','O','Se'],碲:['telluro','O','Te'],
  二硫:['dithio','S','S'],二硒:['diseleno','Se','Se'],二碲:['ditelluro','Te','Te'],
  硒硫:['selenothio','Se','S'],碲硫:['tellurothio','Te','S'],碲硒:['telluroseleno','Te','Se']
};
function acidStem(z,carbo){
  if(carbo){
    if(z.endsWith('-')){
      const word=parent(z+'甲酸');
      if(!word.endsWith('carboxylic acid'))reject(z);
      return word.slice(0,-'carboxylic acid'.length)+'carbo';
    }
    return parent(z)+'carbo';
  }
  if(/[烯炔]$/.test(z))return positional(z);
  const r=z.replace(/烷$/,''),stem=stemTail.find(([q])=>r.endsWith(q));
  if(!stem)reject(z);
  return branches(r.slice(0,-stem[0].length))+chain[stem[1]]+'ane';
}
function thioComponents(s) {
  if(/^硫代肉桂-[OS]-酸$/.test(s))return terminal.get(s);
  // CCS 2017 p. 223: 己二(二硫代)酸 has two acid carbon atoms.
  // The inside multiplier counts S on each acid, not groups on the parent.
  const repeated=/^(.+?)([二三四五六七八九十])\((二?)硫代(甲?)\)(?:-([SO])-)?酸$/.exec(s);
  if(repeated){
    const [,z,m,d,carbo,h]=repeated,n=numbers.indexOf(m);
    if(!!d===!!h || !carbo&&n!==2)reject(s,'locants');
    const suffix=d?'dithioic acid':'thioic '+h+'-acid';
    if(!carbo)return acidStem(z,false)+'bis('+suffix+')';
    const count=nword[n],tail=count+'carboxylic acid';
    if(!z.endsWith('-'))return acidStem(z,false)+count+'carbo'+suffix;
    const base=parent(z+m+'甲酸');
    if(!base.endsWith(tail))reject(s,'locants');
    return base.slice(0,-tail.length)+count+'carbo'+suffix;
  }
  if(/^.+?(?:硫|硒|碲|硒硫|碲硫|碲硒)代甲?酸$/.test(s) &&
      !/二[硫硒碲]代甲?酸$/.test(s) && !terminal.has(s))reject(s,'locants');
  const carb=/^(.*?)(二?)硫代氨基甲(?:-([OS])-酸|酸根离子)$/.exec(s);
  if(carb){
    if(carb[1]&&!/^N(?:,N)?-/.test(carb[1]))reject(s,'locants');
    if(carb[2]&&carb[3])reject(s,'locants');
    return branches(carb[1])+(carb[2]?'carbamodithio':'carbamothio')+(carb[3]?'ic '+carb[3]+'-acid':'ate');
  }
  const ester=/^([SO])-(.+?)([二三]?)硫代碳酸(根离子|钠|钾|锂)?$/.exec(s);
  if(ester){
    const [,letter,org,n,salt]=ester,side=letter==='S'?1:0;
    const count=!n?1:n==='二'?2:3,remaining=count-side;
    // For neutral acids with unlike terminal atoms the hydrogen
    // needs an explicit locant. An anion can delocalize its charge.
    if(remaining<0||remaining>2||!salt&&remaining===1)reject(s,'locants');
    const prefix=({钠:'sodium ',钾:'potassium ',锂:'lithium '})[salt]||'';
    return prefix+letter+'-'+esterGroup(org)+(salt?' ':' hydrogen ')+'carbono'+nword[count]+'thioate';
  }
  const acid=/^(.+?)(硒硫|碲硫|碲硒|二?[硫硒碲])代(甲?)(?:-(O|S|Se|Te)-酸|酸)$/.exec(s);
  if(acid){
    const [,z,repl,carbo,ht]=acid,[infix,a,b]=oxyReplacements[repl];
    if(a===b&&ht||ht&&ht!==a&&ht!==b)reject(s,'locants');
    if(!ht&&a!==b){
      if(repl.length>1)reject(s,'locants');
      return null;
    }
    return acidStem(z,carbo)+infix+'ic '+(ht?ht+'-':'')+'acid';
  }
  return null;
}
function chalcogenEster(components){
  if(!components)return null;
  const [,acid,org]=components;
  // A single chalcogen replacement on a carbamate needs the ester
  // attachment atom. R–S–C(=O)–N and R–O–C(=S)–N are isomers.
  if(acid.endsWith('硫代氨基甲酸')&&!acid.endsWith('二硫代氨基甲酸')){
    const tag=/^-(O|S)-(.+)$/.exec(org),head=acid.slice(0,-'硫代氨基甲酸'.length);
    if(!tag||head&&!/^N(?:,N)?-/.test(head))reject(acid,'locants');
    return tag[1]+'-'+esterGroup(tag[2])+' '+branches(head)+'carbamothioate';
  }
  const pair=/^(.+?)(硒硫|碲硫|碲硒)代(甲?)酸$/.exec(acid);
  if(pair){
    const tag=/^-(S|Se|Te)-(.+)$/.exec(org);
    const [,z,repl,carbo]=pair,[infix,a,b]=oxyReplacements[repl];
    if(!tag||![a,b].includes(tag[1]))reject(acid,'locants');
    return tag[1]+'-'+esterGroup(tag[2])+' '+acidStem(z,carbo)+infix+'ate';
  }
  const m=/^(.+?)(二?)([硫硒碲])代(甲?)酸$/.exec(acid);
  if(!m)return null;
  const [,head,both,x,carbo]=m;
  const tag=/^-(O|S|Se|Te)-(.+)$/.exec(org);
  const [atom,infix]=({硫:['S','thio'],硒:['Se','seleno'],碲:['Te','telluro']})[x];
  if(both?tag:!tag||!['O',atom].includes(tag[1]))reject(acid,'locants');
  let base;
  if(carbo){
    if(head.endsWith('-')){
      const word=parent(head+'甲酸');
      if(!word.endsWith('carboxylic acid'))reject(head);
      base=word.slice(0,-'carboxylic acid'.length)+'carbo';
    }else base=parent(head)+'carbo';
  }else if(/[烯炔]$/.test(head))base=positional(head);
  else {
    const r=head.replace(/烷$/,'');
    const stem=stemTail.find(([z])=>r.endsWith(z));
    if(stem)base=branches(r.slice(0,-stem[0].length))+chain[stem[1]]+'ane';
  }
  if(!base)reject(head);
  const alcohol=esterGroup(tag?tag[2]:org);
  return (tag?tag[1]+'-':'')+alcohol+' '+base+(both?'di':'')+infix+'ate';
}
// For P(V) triesters each sulfur must be either at a stated attachment
// or at the single terminal double bond. A P–N bond occupies one of the
// three sites. Reject incomplete assignments before passing them to OPSIN.
function replacedPhosphate(s) {
  const m=/^(.*?)(二?氨基替|[氟氯溴碘]替)?([二三]?硫代)?磷酸(氢)?(.*)$/.exec(s);
  if(!m||!m[2]&&!m[3])return null;
  const [,prefix,amides,thio,h,rest]=m;
  const halide=amides&&halideWords.find(([a])=>a===amides[0]);
  if(halide&&thio)return null;
  const amide=amides&&!halide?(amides.startsWith('二')?2:1):0;
  const sulfur=thio?(numbers.indexOf(thio[0])>0?numbers.indexOf(thio[0]):1):0;
  if(prefix&&(!amide||!/^(?:\([RS]\)-)?N'?(?:,N'?)*-/.test(prefix)))reject(prefix);
  const pre=prefix?branches(prefix):'';
  const stem=pre+(amide?'phosphor'+(amide===2?'odi':'')+'amid'+(thio?'o':''):'phosphoro')+
    (thio?nword[sulfur]+'thio':halide?halide[2].slice(0,-1):'');
  if(!rest&&!h&&!thio)return stem+'ic acid';
  if(rest==='根离子'&&!h&&!thio)return stem+'ate';
  if(!rest.endsWith('酯')||h&&thio)reject(s);
  const words=[];
  let tail=rest.slice(0,-1),used=amide+Number(!!halide)+Number(!!h),sulfurSites=0;
  while(tail){
    const sites=thio&&/^-(O|S)(,[OS]){0,2}-/.exec(tail);
    if(thio&&!sites)reject(tail,'locants');
    const labels=sites?sites[0].slice(1,-1).split(','):[];
    if(sites)tail=tail.slice(sites[0].length);
    const n=labels.length||(used===1&&tail.startsWith('二')&&!alkyl.has(tail)?2:1);
    if(n>1){
      if(!tail.startsWith(numbers[n]))reject(tail,'locants');
      tail=tail.slice(numbers[n].length);
    }
    let end;
    if(Object.hasOwn(pairs,tail[0]))end=close(tail,0)+1;
    else {
      end=thio?tail.search(/-[OS](?:,[OS]){0,2}-/):tail.search(/[([{]/);
      if(end<0)end=tail.length;
    }
    if(!end||used+n>3)reject(tail,'locants');
    const body=esterGroup(tail.slice(0,end));
    words.push((sites?labels.join(',')+'-':'')+(body.startsWith('(')?complex[n]:nword[n])+body);
    used+=n;sulfurSites+=labels.filter(x=>x==='S').length;
    tail=tail.slice(end);
  }
  if(!words.length||used!==3||sulfur<sulfurSites||sulfur>sulfurSites+1)reject(s,'locants');
  return words.join(' ')+(h?' hydrogen ':' ')+stem+'ate';
}
// A carbonate has two sites, a borate three. In short neutral mixed
// esters the two or three alkyl names can be written next to each
// other. Never split a recognized long alkyl group or fill a vacancy.
function simpleMixedEster(s) {
  const m=/^(碳酸|硼酸)([二三甲乙丙丁戊己庚辛壬癸苯基]{2,9})酯$/.exec(s);
  if(!m||alkyl.has(m[2]))return null;
  const sites=m[1]==='碳酸'?2:3;
  let z=m[2],total=0;
  const parts=[];
  while(z){
    const part=/^(二?)([甲乙丙丁戊己庚辛壬癸苯]基?)/.exec(z);
    if(!part||!alkyl.has(part[2]))return null;
    total+=part[1]?2:1;
    parts.push((part[1]?'di':'')+alkyl.get(part[2]));
    z=z.slice(part[0].length);
  }
  if(parts.length<2||total!==sites)return null;
  return parts.join(' ')+(sites===2?' carbonate':' borate');
}
function inorganicEster(s) {
  const mixed=simpleMixedEster(s);if(mixed)return {translation:mixed,source:'zh',charge:0};
  // All three ester bonds are P–S. A mixed O/S ester needs locants.
  const thio=/^三硫代亚磷酸三(.+)酯$/.exec(s);
  if(thio&&alkyl.has(thio[1]))return {translation:'tri'+alkyl.get(thio[1])+' phosphorotrithioite',source:'zh',charge:0};
  const m=/^([二三]?)(亚?磷酸|硼酸|硫酸|碳酸)([二三四]?氢)?(?:([二三四]?)(钠|钾|锂|铵|钙|镁))?(.+?)酯(根离子)?$/.exec(s);
  if(!m)return null;
  const [,multiple,head,hydrogen,count,metal,org,ion]=m;
  const centers=multiple?numbers.indexOf(multiple):1;
  const h=!hydrogen?0:hydrogen==='氢'?1:numbers.indexOf(hydrogen[0]);
  const acidic=['硫酸','碳酸'].includes(head)?2:centers+2;
  if(centers>1&&!head.endsWith('磷酸')||metal&&ion)reject(s);
  const words=[],used=new Map();
  let tail=org,total=0;
  const located=tail.startsWith('-O');
  // Two residues can be adjacent on a neutral sulfate or carbonate
  // (硫酸乙甲酯) or a partial triacid ester (硼酸钠乙甲酯). Do not split
  // a recognized group such as 苯甲 or 十六烷基. Check the remaining
  // protons, metal stoichiometry and charge independently below.
  const mixedPair = acidic===2 ? !ion&&!metal&&!h : ion||metal||h===1;
  // The formatter retains 基 on ethynyl. Accept the explicit group in
  // sulfates and carbonates, never a standalone hydrocarbon as a residue.
  const residue = word => acidic===2 && word==='乙炔基' ? prefix.get(word) : alkyl.get(word);
  if (centers===1 && mixedPair && !located &&
      !residue(org) && !multiplier(org) && !/[()\[\]{}]/.test(org)) {
    // 乙炔丙 can mean ethyl + propargyl or ethynyl + propyl.
    // A phenyl followed by an unsaturated C2 fragment may also be a
    // single group, e.g. styryl. Require a boundary instead of guessing.
    if (acidic===2 && /^(?:乙[烯炔]丙|苯乙[烯炔])基?$/.test(org))reject(s,'ambiguous');
    const splits=[];
    for(let i=1;i<org.length;i++){
      const a=residue(org.slice(0,i)), b=residue(org.slice(i));
      if(a&&b)splits.push([a,b]);
    }
    if(splits.length>1)reject(s,'ambiguous');
    if(splits.length){words.push(...splits[0]);tail='';total=2;}
  }
  while(tail){
    let loc='';
    if(located){
      const locs=/^-(O[135](?:,O[135]){0,4})-/.exec(tail);
      if(!locs||centers===1)reject(tail,'locants');
      loc=locs[1];tail=tail.slice(locs[0].length);
    }
    // A separator is valid outside an enclosed alcohol group only.
    const end=located?tail.search(/-O[135](?:,O[135]){0,4}-/):-1;
    let z=end<0?tail:tail.slice(0,end);
    tail=end<0?'':tail.slice(end);
    // Adjacent bracketed alcohol groups (e.g. glycerophosphocholine)
    // occupy separate sites on one acid. Keep nested brackets intact.
    if(!located&&centers===1){
      const first=z.search(/[\[({]/);
      if(first>=0&&(!first||numbers.includes(z.slice(0,first)))){
        const end=close(z,first);
        if(end<first+2)reject(s);
        tail=z.slice(end+1);z=z.slice(0,end+1);
      }else if(first>0&&residue(z.slice(0,first).replace(/^[二三]/,''))){
        tail=z.slice(first);z=z.slice(0,first);
      }
    }
    let n=1;
    if(!residue(z)){
      const mult=multiplier(z);
      if(mult){n=mult[1];z=z.slice(mult[0].length);}
    }
    total+=n;
    if(total>acidic)reject(s,'locants');
    if(located){
      const sites=loc.split(',');
      if(sites.length!==n)reject(s,'locants');
      for(const label of sites){
        const i=Number(label[1]),lim=i===1||i===2*centers-1?2:1;
        const usedHere=(used.get(i)||0)+1;
        if(i>2*centers-1||usedHere>lim)reject(s,'locants');
        used.set(i,usedHere);
      }
    } else if((centers===2&&n===2)||(centers===3&&n!==acidic))reject(s,'locants');
    let word=residue(z);
    if(!word&&Object.hasOwn(pairs,z[0])&&close(z)===z.length-1)
      word='('+radical(z.slice(1,-1))+')';
    if(!word)reject(z);
    words.push((loc?loc+'-':'')+(word.startsWith('(')?complex[n]:nword[n])+word);
  }
  const charge=acidic-total-h,ratio=count?numbers.indexOf(count):1;
  if(charge<0 || (centers>1 && h && charge))reject(s,'locants');
  if(ion?charge===0:metal?charge!==ratio*(['钙','镁'].includes(metal)?2:1):charge!==0)reject(s,'locants');
  const base=({磷酸:'phosphate',亚磷酸:'phosphite',硼酸:'borate',硫酸:'sulfate',碳酸:'carbonate'})[head];
  const cation=metal&&({钠:'sodium',钾:'potassium',锂:'lithium',铵:'ammonium',钙:'calcium',镁:'magnesium'})[metal];
  const translation=(cation?nword[ratio]+cation+' ':'')+words.join(' ')+(h?' '+nword[h]+'hydrogen ':' ')+nword[centers]+base;
  // An organic ligand may itself carry (multiple) explicit charges.
  // The slots on this acid were counted above independently of them.
  const otherIons=/根离子基|铵亚?基|正离子|负离子/.test(org);
  return {translation,source:'zh',...(!otherIons?{charge:ion?-charge:0}:{})};
}
function outerEster(s){
  if(!s.endsWith('酯'))return null;
  let boundary=-1;
  for(let i=0;i<s.length;i++){
    if(Object.hasOwn(pairs,s[i])){i=close(s,i);if(i<0)reject(s);}
    else if(s[i]==='酸')boundary=i;
  }
  return boundary>0&&boundary<s.length-2?[s,s.slice(0,boundary+1),s.slice(boundary+1,-1)]:null;
}
// §6.5.4.2. A locant on an esterifying group is an acid site,
// distinct from any locants nested in the organyl group. Only allow
// unlocated mixed pairs when the acid ends are interchangeable.
// Identical substituents at reflected sites preserve interchangeability
// of the two carboxyl groups. Do not extend that inference to a chain
// with an unpaired branch, an isotope or a stereochemical prefix.
function symmetricDiacid(acid,stem){
  if(!stem)return /^苯-1,[234]-二甲酸$/.test(acid);
  const [z,n]=stem;
  const tail=new RegExp(z+'烷?二酸$').exec(acid);
  if(!tail)return false;
  let left=acid.slice(0,tail.index).replace(/-$/,'');
  while(left){
    const m=/^(\d+(?:,\d+)*)-([二三四五六七八九十]?)(羟基|氨基|甲基|乙基|甲氧基|巯基|氟|氯|溴|碘|氰基|硝基|氧代|氧亚基)(?:-|$)/.exec(left);
    if(!m)return false;
    const sites=m[1].split(',').map(Number).sort((a,b)=>a-b);
    if(sites.length!==(m[2]?numbers.indexOf(m[2]):1)||
       !sites.every((v,i)=>v>1&&v<n&&v+sites[sites.length-1-i]===n+1))return false;
    left=left.slice(m[0].length);
  }
  return true;
}

function mixedCarboxylate(acid,tail,base){
  const numbered=/-(\d+(?:,\d+)+)(?:\(\d+[a-z]?H\))?-([二三四五六七八九十])(?:甲|羧)酸$/.exec(acid);
  const backbone=acid.endsWith('二酸')&&acid.slice(0,-2)
    .replace(/(?:-\d+(?:,\d+)*-[二三四五六七八九十]?[烯炔]){1,2}$/,'').replace(/[烷碳]$/,'');
  const stem=backbone&&stemTail.find(([z])=>backbone.endsWith(z));
  if(!numbered&&!stem)return null;
  const sites=numbered?numbered[1].split(','):['1',String(stem[1])];
  if(sites.length>10||numbered&&numbers[sites.length]!==numbered[2])reject(tail,'locants');
  const symmetric=sites.length===2&&symmetricDiacid(acid,stem);
  const partial=/^([单氢钠钾锂])(?:-([1-9]\d?)-)?(.+)$/.exec(tail);
  if(partial){
    const [,counter,loc,group]=partial;
    if(sites.length!==2||(!symmetric&&!loc)||loc&&!sites.includes(loc))reject(tail,'locants');
    const cation=({钠:'sodium ',钾:'potassium ',锂:'lithium '})[counter];
    return (cation||'')+(loc?loc+'-':'')+esterGroup(group)+(cation?' ':' hydrogen ')+base;
  }
  if(!tail.startsWith('-')){
    if(sites.length!==2||alkyl.has(tail)||multiplier(tail)&&!/^[一二三四五六七八九十]+烷基/.test(tail))return null;
    if(!symmetric)return null;
    const cut=Object.hasOwn(pairs,tail[0])?close(tail)+1:0;
    if(cut===tail.length)return null;
    const parts=[];
    for(let i=cut||1;i<tail.length;i++){
      if(cut&&i!==cut)break;
      const a=tail.slice(0,i),b=tail.slice(i);
      if(!cut&&!alkyl.has(a))continue;
      if(!alkyl.has(b)&&!(Object.hasOwn(pairs,b[0])&&close(b)===b.length-1))continue;
      parts.push(esterGroup(a)+' '+esterGroup(b));
    }
    if(parts.length>1)reject(tail,'ambiguous');
    return parts[0]?parts[0]+' '+base:null;
  }
  const remaining=[...sites],words=[];
  while(tail){
    const tag=/^-([1-9]\d?(?:,[1-9]\d?)*)-/.exec(tail);
    if(!tag)reject(tail,'locants');
    const loc=tag[1].split(',');
    for(const pos of loc){
      const i=remaining.indexOf(pos);
      if(i<0)reject(tail,'locants');
      remaining.splice(i,1);
    }
    tail=tail.slice(tag[0].length);
    const n=loc.length;
    if(n>1){
      if(!tail.startsWith(numbers[n]))reject(tail,'locants');
      tail=tail.slice(numbers[n].length);
    }
    let stop=Object.hasOwn(pairs,tail[0])?close(tail)+1:tail.indexOf('-');
    if(stop<0)stop=tail.length;
    if(!stop)reject(tail);
    const word=esterGroup(tail.slice(0,stop));
    words.push(tag[1]+'-'+(word.startsWith('(')?complex[n]:nword[n])+word);
    tail=tail.slice(stop);
  }
  if(remaining.length)reject(acid,'locants');
  return words.join(' ')+' '+base;
}
// Functional-class polyol esters: both the parent and the acid count
// are explicit. Never silently convert a partial ester to a full one.
function polyolEster(s){
  const wrap=/^(.*(?:醇|酚)[二三四五六七八])([([{])(.+酸)[)\]}]酯$/.exec(s);
  if(wrap&&close(s,wrap[1].length)===s.length-2)s=wrap[1]+wrap[3]+'酯';
  const group=/^(.+)-(\d+(?:,\d+){1,7})-([二三四五六七八])(?:醇|酚)([二三四五六七八])(.+酸)酯$/.exec(s);
  if(!group)return null;
  const [,body,sites,m,k,acid]=group;
  const n=sites.split(',').length;
  if(numbers[n]!==m||m!==k)reject(s,'locants');
  const alc=positional(body+'-'+sites+'-'+m+'醇'),suffix='-'+sites+'-'+nword[n].replace(/a$/,'')+'ol';
  if(!alc?.endsWith(suffix))reject(s);
  const a=parent(acid);
  if(!/ic acid$/.test(a)||/(?:di|tri|tetra)(?:carboxyl|o)ic acid$/.test(a)||
     /(?:二|三|四)(?:甲|羧)?酸$|(?:琥珀|草|马来|富马|酒石|苹果|柠檬|磷|硫|硼|碳)酸$/.test(acid))reject(s);
  const ester=a.replace(/ic acid$/,'ate');
  return alc.slice(0,-suffix.length)+'-'+sites+'-'+nword[n]+'yl '+
    (/^[a-z]+$/.test(ester)?nword[n]+ester:complex[n]+'('+ester+')');
}
// Thiocarbonates have two singly bound ligands. Their O/S labels
// plus the sulfur count determine whether the third site is C=O or C=S.
// Both O/S attachments must be assigned. The remaining chalcogen is
// terminal (=O or =S). The same site count applies to R–P and to C.
function twoSiteThioester(s){
  const m=/^(.*?)([二三]?)硫代([碳膦])酸(-.+)酯$/.exec(s);
  if(!m)return null;
  const [,org,mult,center,groups]=m;
  if(center==='碳'&&org)reject(org);
  const base=center==='碳'?'carbono':branches(org)+'phosphono';
  const count=mult?numbers.indexOf(mult):1,parts=[],sites=[];
  let tail=groups;
  while(tail){
    const label=/^-([OS](?:,[OS])?)-/.exec(tail);
    if(!label)reject(s,'locants');
    const loc=label[1].split(',');
    sites.push(...loc);
    if(sites.length>2)reject(s,'locants');
    tail=tail.slice(label[0].length);
    if(loc.length===2){
      if(!tail.startsWith('二'))reject(s,'locants');
      tail=tail.slice(1);
    }
    const end=Object.hasOwn(pairs,tail[0])?close(tail)+1:tail.indexOf('-');
    const word=esterGroup(end<0?tail:tail.slice(0,end));
    parts.push(label[1]+'-'+(word.startsWith('(')?complex[loc.length]:nword[loc.length])+word);
    tail=end<0?'':tail.slice(end);
  }
  if(sites.length!==2||![0,1].includes(count-sites.filter(el=>el==='S').length))reject(s,'locants');
  return parts.join(' ')+' '+base+nword[count]+'thioate';
}
// CCS §6.5, pp.221–223. The anionic forms have no acidic H
// locant. Keep the thio/dithio suffix separate from a multiplier on
// the complete anion, e.g. 二(乙二硫代酸)钙.
// The word 硼酸 can describe either an acid R–B(OH)2 or an
// anion with four ligands on B−. Keep all four ligands on boron.
// In particular, never turn a B–C bond into a B–O–C linkage by
// translating a substituted boronic acid as a boric acid ester.
// Parse separate, explicitly delimited ligands such as 氯(二氟)(甲基)
// or 二氟二(4-氟苯基). Never split a substituent like (三氟甲基).
// The returned name must also pass hasTetraB after structural parsing.
function countedBoronLigands(groups){
  let rest=groups,n=0,name='';
  while(rest&&n<4){
    let count='二三四'.indexOf(rest[0])+2;
    if(count>1)rest=rest.slice(1);
    let part;
    if(Object.hasOwn(pairs,rest[0])){
      const end=close(rest);
      if(end<2)return;
      part=rest.slice(1,end);
      rest=rest.slice(end+1);
      // A multiplier may sit either outside the brackets of a
      // compound ligand, or inside with a simple ligand.
      if(count===1&&/^[二三](?:[氟氯溴碘]|[甲乙丙丁戊己庚辛壬癸苯苄]基)$/.test(part)){
        count='二三'.indexOf(part[0])+2;
        part=part.slice(1);
      }
    }else{
      const simple=/^(?:[氟氯溴碘]|羟基|[甲乙丙丁戊己庚辛壬癸苯苄]基)/.exec(rest);
      if(!simple)return;
      part=simple[0];rest=rest.slice(part.length);
      if(rest&&!/^[二三]?[([{]/.test(rest))return;
    }
    const word=prefix.get(part)||alkyl.get(part)||radical(part);
    if(!word||!/(?:yl|oxy|^(?:fluoro|chloro|bromo|iodo))$/.test(word))return;
    n+=count;
    name+=['','','di','tri','tetra'][count]+'('+word+')';
  }
  return !rest&&n===4?name:null;
}

function tetracoordinateBoron(raw){
  const m=/^(.+)合硼(?:\((?:III|Ⅲ)\))?酸根离子$/i.exec(raw);
  let name;
  if(m){
    // Invert the explicit ligand groups used by the salt writer.
    // Bracket each group so that two ligands cannot become a branch.
    let n=0;
    name=m[1].split(/[·⋅]/).map(part=>{
      const count='一二三四'.indexOf(part[0])+1;
      const group=count?part.slice(1):part;
      const enclosed=Object.hasOwn(pairs,group[0])&&close(group)===group.length-1;
      const fragment=enclosed?group.slice(1,-1):group;
      const branch=prefix.get(fragment)||alkyl.get(fragment)||(enclosed?radical(fragment):null);
      if(!branch||!(/(?:yl|oxy)$/.test(branch)||/^(?:fluoro|chloro|bromo|iodo)$/.test(branch)))reject(part);
      n+=count||1;
      return ['','','di','tri','tetra'][count]+'('+branch+')';
    }).join('');
    if(n!==4)reject(raw,'locants');
  }else{
    const direct=/^(.+)硼酸根离子$/.exec(raw);
    if(!direct)return;
    const groups=direct[1];
    // 三氟(甲基) has three B–F bonds. (三氟甲基) has three
    // C–F bonds. Never promote the latter to a four-coordinate ion.
    if(/^四(?:[苯苄]$|[\p{Script=Han}]+基$|[([{])|^三(?:氟|氯|溴|碘|羟基)[([{]|(?:基|[苯苄]|[)\]}])(?:三[氟氯溴碘]|\(三[氟氯溴碘]\))$/u.test(groups))
      name=branches(groups);
    else if(/[([{]/.test(groups))name=countedBoronLigands(groups);
    if(!name)return;
  }
  return {translation:name+'boranuide',charge:-1,tetraB:true,source:'zh'};
}

function hasTetraB(smiles){
  try{
    const {atoms}=parseSmiles(smiles);
    return atoms.filter(a=>a.el==='B'&&a.charge===-1&&!a.h&&a.nbrs.length===4).length===1;
  }catch{return false;}
}
function ionicAcid(word){
  const thio=/^(.+?)(二?)硫代(甲?)酸$/.exec(word);
  if(!thio)return parent(word);
  const [,body,two,carbo]=thio;
  const root=parent(body+carbo+'酸');
  const suffix=(two?'di':'')+'thioic acid';
  if(carbo){
    if(root.endsWith('benzoic acid'))return root.replace(/benzoic acid$/,'benzenecarbo'+suffix);
    if(root.endsWith('carboxylic acid'))return root.replace(/carboxylic acid$/,'carbo'+suffix);
    reject(word);
  }
  if(root.endsWith('formic acid'))return root.replace(/formic acid$/,'methane'+suffix);
  if(root.endsWith('acetic acid'))return root.replace(/acetic acid$/,'ethane'+suffix);
  if(/(?:an|en|yn)oic acid$/.test(root))return root.replace(/oic acid$/,'e'+suffix);
  reject(word);
}
function acidProducts(s) {
  const thio=twoSiteThioester(s);if(thio)return thio;
  const replaced=thioComponents(s);if(replaced)return replaced;
  const diazene=/^乙氮烯二甲酸二([甲乙丙丁戊己庚辛壬癸])酯$/.exec(s);
  if(diazene)return 'di'+alkyl.get(diazene[1])+' diazene-1,2-dicarboxylate';
  // Match each acyl site to exactly one halide. Carbo suffixes put
  // the acid carbons outside the parent, including a repeated locant.
  const halides=/^(.+?)([二三四五六七八九十])([甲磺]?)酰([二三四五六七八九十])([氟氯溴碘])$/.exec(s);
  if(halides){
    const [,z,m,carbo,actual,x]=halides;
    if(m!==actual||!carbo&&m!=='二')reject(s,'locants');
    const count=nword[numbers.indexOf(m)],halide=halideWords.find(([k])=>k===x)[2];
    if(carbo==='磺'){
      if(!z.endsWith('-'))reject(s,'locants');
      const base=parent(z+m+'磺酸'),tail=count+'sulfonic acid';
      if(!base.endsWith(tail))reject(s,'locants');
      return base.slice(0,-tail.length)+count+'sulfonyl '+count+halide;
    }
    if(!carbo)return acidStem(z,false)+'dioyl di'+halide;
    if(!z.endsWith('-'))return acidStem(z,false)+count+'carbonyl '+count+halide;
    const base=parent(z+m+'甲酸'),tail=count+'carboxylic acid';
    if(!base.endsWith(tail))reject(s,'locants');
    return base.slice(0,-tail.length)+count+'carbonyl '+count+halide;
  }
  if(s.endsWith('二硫代酰胺'))return acidStem(s.slice(0,-5),false)+'dithioamide';
  const acyl=/^(.+-[\d,]+-[一二三四五六七八九十]*[烯炔])(酰[氟氯溴碘]|硫代酰肼|硫代酰胺)$/.exec(s);
  if(acyl){
    const base=positional(acyl[1]);if(!base)reject(s);
    const hal=halideWords.find(([k])=>k===acyl[2].slice(-1));
    return hal?base.slice(0,-1)+'oyl '+hal[2]:base+(acyl[2].endsWith('肼')?'thiohydrazide':'thioamide');
  }
  const halo=/^([氟氯溴碘])替碳酸(.+)酯$/.exec(s);
  if(halo)return esterGroup(halo[2])+' carbono'+halideWords.find(([k])=>k===halo[1])[2].slice(0,-1)+'ate';
  const oxalate=/^乙二酸(.+)酯根离子$/.exec(s);
  if(oxalate)return esterGroup(oxalate[1])+' oxalate';
  const phosphino=/^(.*?)硫代次膦酸-([OS])-(.+)酯$/.exec(s);
  if(phosphino)return phosphino[2]+'-'+esterGroup(phosphino[3])+' '+branches(phosphino[1])+'phosphinothioate';
  // The monoester retains one ionised oxygen. Neutral monoesters
  // require a stated hydrogen and are parsed separately.
  const ion=/^(.*?)膦酸(.+)酯根离子$/.exec(s);
  if(ion)return esterGroup(ion[2])+' '+branches(ion[1])+'phosphonate';
  // Preserve the numeric numbering of substituted phthalates (p.231).
  s=s.replace(/^((?:[3-6]-[氟氯溴碘]-)?)([邻间对])苯二甲酸(?=.+酯$)/,
    (_,x,mode)=>x.replace(/-$/,'')+'苯-1,'+({邻:2,间:3,对:4})[mode]+'-二甲酸');
  if(/酸[)\]}]?酯$/.test(s)){
    const p=polyolEster(s);
    if(p)return p;
  }
  const esterPair=/^(二碳酸|亚硫酸)(?:二(.+)|\(([^()]+)\)\(([^()]+)\))酯$/.exec(s);
  if(esterPair){
    const [,acid,both,a,b]=esterPair;
    const A=alkyl.get(both||a),B=alkyl.get(both||b);
    if(!A||!B)reject(s);
    return (both?(A==='tert-butyl'?'di-':'di')+A:A+' '+B)+(acid==='二碳酸'?' dicarbonate':' sulfite');
  }
  if(s.endsWith('酸酐'))return anhydride(s);
  if(s.endsWith('硼酸'))return boronic(s);
  const negative=/^(.+酸)(二?氢)?根离子$/.exec(s);
  if(negative){
    const acid=boronic(negative[1])||ionicAcid(negative[1]);
    if(!/(?:ic|ous) acid$/.test(acid))reject(s);
    return (negative[2]?(negative[2]==='氢'?'hydrogen ':'dihydrogen '):'')+
      acid.replace(/ic acid$/,'ate').replace(/ous acid$/,'ite');
  }
  const cyano=/^(异?(?:[硫硒碲])?氰酸)(.+)酯$/.exec(s);
  if(cyano){
    const en=({氰酸:'cyanate',异氰酸:'isocyanate',硫氰酸:'thiocyanate',异硫氰酸:'isothiocyanate',
      硒氰酸:'selenocyanate',异硒氰酸:'isoselenocyanate',碲氰酸:'tellurocyanate'})[cyano[1]];
    if(!en)reject(s);
    return esterGroup(cyano[2])+' '+en;
  }
  if(s.endsWith('异氰化物')) {
    const name=alkyl.get(s.slice(0,-4));
    if(!name)reject(s);
    return name+' isocyanide';
  }
  const imidate=/^(.+)亚氨(硫代)?(甲)?酸-([OS])-(.+)酯$/.exec(s);
  if(imidate){
    const [,before,thio,carbo,atom,body]=imidate;
    if((atom==='S')!==!!thio)reject(s);
    const group=alkyl.get(body)||(Object.hasOwn(pairs,body[0])&&close(body)===body.length-1&&radical(body.slice(1,-1)));
    if(!group)reject(s);
    let stem;
    if(carbo){
      const p=/^(.+?)(-\d+[a-z]?-)?$/.exec(before);
      if(!p)reject(s);
      stem=parent(p[1])+(p[2]||'')+'carbox';
    }else if(/-[\d,]+-[二三四五六七八九十]*(烯|炔)$/.test(before)){
      const n=positional(before);if(n)stem=n.replace(/e$/,'');
    }else{
      const z=before.replace(/[烷碳]$/,'');
      const chainEnd=stemTail.find(([a])=>z.endsWith(a));
      if(chainEnd)stem=branches(z.slice(0,-chainEnd[0].length))+chain[chainEnd[1]]+'an';
    }
    if(!stem)reject(s);
    return group+' '+stem+(thio?'imidothioate':'imidate');
  }
  const oxo=/^(.+酸)-?(\d+(?:,\d+)*)-([二三四]?)氧化物(.+)酯$/.exec(s);
  if(oxo){
    const n=oxo[2].split(',').length;
    if(n!==(oxo[3]?numbers.indexOf(oxo[3]):1))reject(s,'locants');
    const ester=acidProducts(oxo[1]+oxo[4]+'酯');
    if(!ester)reject(s);
    return ester+' '+oxo[2]+'-'+nword[n]+'oxide';
  }
  const m=outerEster(s);
  const chalcogen=chalcogenEster(m);if(chalcogen)return chalcogen;
  const salt=/^(.+酸)([氢二三四]?)(钠|钾|锂|钙|镁|铯|铷|铵)$/.exec(s);
  if(!m&&!salt)return null;
  const acid=boronic((m||salt)[1])||(salt?ionicAcid(salt[1]):parent(m[1]));
  if(!/(?:ic|ous) acid$/.test(acid))reject(s);
  const base=acid.replace(/ic acid$/,'ate').replace(/ous acid$/,'ite');
  let n=1,word,hydrogen=0;
  if(m){
    let tail=m[2];
    if(m[1].endsWith('膦酸')&&base.endsWith('phosphonate')&&!alkyl.has(tail)&&!multiplier(tail)){
      const pieces=[];
      for(let i=1;i<tail.length;i++){
        const a=alkyl.get(tail.slice(0,i)),b=alkyl.get(tail.slice(i));
        if(a&&b)pieces.push(a+' '+b+' '+base);
      }
      if(pieces.length>1)reject(tail,'ambiguous');
      if(pieces.length===1)return pieces[0];
    }
    const mixed=mixedCarboxylate(m[1],tail,base);
    if(mixed)return mixed;
    if(tail.startsWith('二氢')){hydrogen=2;tail=tail.slice(2);}
    else if(tail.startsWith('氢')){hydrogen=1;tail=tail.slice(1);}
    if(!alkyl.has(tail)){
      const multi=multiplier(tail);
      if(multi){n=multi[1];tail=tail.slice(multi[0].length);}
    }
    word=alkyl.get(tail);
    // The locants in 乙酸4-氟苯酯 belong to the phenyl group.
    // Keep this shorthand separate from a numbered polyacid ester.
    if(!word&&n===1&&!hydrogen&&!/二酸$|[二三四五六]甲酸$/.test(m[1])&&
        /^[2-6](?:,[2-6])*-[-\d,\p{Script=Han}]+(?:苯|苄|苯甲)基?$/u.test(tail))
      word='('+radical(tail)+')';
    if(!word&&n===1&&/^.{1,32}-\d+-基$/.test(tail)&&!/[()[\]{}]/.test(tail))
      word=yl(tail);
    if(!word && Object.hasOwn(pairs,tail[0]) && close(tail)===tail.length-1)
      word='('+radical(tail.slice(1,-1))+')';
  }else{
    hydrogen=Number(salt[2]==='氢');
    n=salt[2]&&!hydrogen?numbers.indexOf(salt[2]):1;
    word=({钠:'sodium',钾:'potassium',锂:'lithium',钙:'calcium',镁:'magnesium',铯:'caesium',铷:'rubidium',铵:'ammonium'})[salt[3]];
  }
  if(!word || n<1 || n>6)reject(s);
  if(hydrogen>1&&(!['borate','phosphate','phosphite','arsenate'].includes(base)||n!==1))reject(s,'locants');
  return (word.startsWith('(')?complex[n]:nword[n])+word+(hydrogen?' '+nword[hydrogen]+'hydrogen ':' ')+base;
}
const counterion={四苯基硼酸:'tetraphenylborate',氟化:'fluoride',氯化:'chloride',溴化:'bromide',碘化:'iodide',
  四氟硼酸:'tetrafluoroborate',六氟磷酸:'hexafluorophosphate',硝酸:'nitrate',氢氧化:'hydroxide'};
const positiveParents=new Map(hydrideCations.map(([,,en,z])=>[z,en]));
// A counterion and the locants of a cyclic cation have separate
// scopes. The separator is printed before an initial digit.
const cyclicCounterion=/^(二?)(氟化|氯化|溴化|碘化|四苯基硼酸|四氟硼酸|六氟磷酸|硝酸|氢氧化)-?/;
// The output for a quaternary ammonium ion lists substituents,
// including parenthesized multiplicative groups, before 铵. Parse
// them exactly as branches, not as the parent chain of an amine.
const ammoniumBranches=/^(氟化|氯化|溴化|碘化|四苯基硼酸|四氟硼酸|六氟磷酸|硝酸|氢氧化)?-?(.+基[\])}]*)铵(?:离子)?$/;
function linkedOnium(s){
  if(!s.endsWith('正离子)'))return;
  const m=/^(?:([二三]?)(氯化|氟化|溴化|碘化|四氟硼酸|六氟磷酸|硝酸|氢氧化|硫酸))?(.+叉基\)?)[二双](\(.+正离子\))$/.exec(s);
  if(!m)return;
  const [,count,salt,link,unit]=m,bridge=ionicBridges.find(([z])=>z===link);
  if(!bridge||close(unit)!==unit.length-1||salt&&(count||'')!==(salt==='硫酸'?'':'二'))reject(s,'locants');
  const leaf=unit.slice(1,-1),center=leaf.at(-4);
  if(!positiveParents.has(center))reject(s);
  const suffix=!salt?'':salt==='硫酸'?' sulfate':' di'+counterion[salt];
  return {translation:bridge[1]+'bis('+branches(leaf.slice(0,-4))+positiveParents.get(center)+')'+suffix,
    source:'zh',charge:salt?0:2};
}
function onium(s){
  const ammonium=ammoniumBranches.exec(s);
  if(ammonium){
    const [,salt,sub]=ammonium;
    return branches(sub)+'ammonium'+(salt?' '+counterion[salt]:'');
  }
  // CCS 2017 §6.7.2 (table 6-13) permits the full parent name.
  // In 甲磷烷正离子 the 甲 is part of the parent, not a methyl.
  const full=/^(氯化|氟化|溴化|碘化|四苯基硼酸|四氟硼酸|六氟磷酸|硝酸|氢氧化)?(.*?)(?:甲|\(甲\))([氮磷砷锑铋氧硫硒碲氟氯溴碘])(?:烷|\(烷\))正离子$/.exec(s);
  const match=full||/^(氯化|氟化|溴化|碘化|四苯基硼酸|四氟硼酸|六氟磷酸|硝酸|氢氧化)?(.*?)([氮磷砷锑铋氧硫硒碲氟氯溴碘])(?:正离子|鎓(?:离子)?)$/.exec(s);
  if(!match)return null;
  const [,salt,sub,centre]=match;
  if(centre==='氮'&&sub&&!full&&!/基[\])}]*$/.test(sub))return null;
  const parent=centre==='氮'?'ammonium':positiveParents.get(centre);
  return branches(sub)+parent+(salt?' '+counterion[salt]:'');
}
function deprotonated(s) {
  const m=/^(.+?)([双叁肆伍陆柒捌玖拾二三四五六七八九十]?)([硫硒碲]?[醇酚])(?:根离子|([二三四五六七八九十]?)(钠|钾|锂))$/.exec(s);
  if(!m)return null;
  const [,base,mult,end,count,metal]=m;
  const n=mult?Math.max(repeatedIons.indexOf(mult),numbers.indexOf(mult)):1;
  // CCS 2017 p.268 n.2: with no explicit counterion count, 二酚根
  // could be read as a monoanion. Require an unambiguous multiplier.
  if(n===2 && mult==='二' && !metal)reject(s,'ambiguous');
  if(metal && (count||'')!==(n===1?'':numbers[n]))reject(s,'locants');
  const salt=metal?nword[n]+({钠:'sodium',钾:'potassium',锂:'lithium'})[metal]+' ':'';
  if(n===1){
    const name=parent(base+end);
    if(!name.endsWith('ol'))reject(s);
    return salt+name+'ate';
  }
  const group=endings[end][0];
  if(base==='甲' && end.endsWith('醇') && n<=4)return salt+'methane'+complex[n]+'('+group+'ate)';
  const name=parent(base+numbers[n]+end),target=(group==='ol'?nword[n].replace(/a$/,''):nword[n])+group;
  if(!name.endsWith(target))reject(s);
  return salt+name.slice(0,-target.length)+complex[n]+'('+group+'ate)';
}
const ringYlium=yliumParents.map(([en,zh,,atoms,bonds])=>{
  const sites=atoms.split(' '),slots=sites.filter(x=>x.startsWith('C/1/')).map(x=>x.split('/')[3]);
  return {tail:normalize(zh),en:normalize(en),slots,cycles:1+bonds.split(' ').length-sites.length};
});
function ringYliumName(s){
  const salt=Object.keys(counterion).find(a=>s.startsWith(a));
  const benzo=/^([234])-[(\[{](.+基正离子)-(\d+)-基[)\]}]苯(甲|磺)酸根离子$/.exec(s);
  const olate=/^(.+基正离子)-(\d+(?:,\d+){0,2})-([双叁]?)(酚|醇)(?:根离子|(二?)(钠|钾|锂))$/.exec(s);
  if(salt&&(benzo||olate))reject(s,'locants');
  const ion=benzo?benzo[2]:olate?olate[1]:salt?s.slice(salt.length).replace(/^-/,''):s;
  for(const {tail,en,slots,cycles} of ringYlium)if(ion.endsWith(tail)){
    const sub=ion.slice(0,-tail.length);
    if(sub&&!sub.endsWith('-'))reject(s,'locants');
    const prefix=branches(sub.slice(0,-1));
    const core=prefix+(prefix&&/^\d/.test(en)?'-':'')+en;
    if(benzo){
      if(!slots.includes(benzo[3]))reject(s,'locants');
      return benzo[1]+'-('+core+'-'+benzo[3]+'-yl)'+(benzo[4]==='甲'?'benzoate':'benzenesulfonate');
    }
    if(!olate)return core+(salt?' '+counterion[salt]:'');
    const [, ,positions,mult,kind,count,metal]=olate,locs=positions.split(','),n=locs.length;
    if(n!==(mult?repeatedIons.indexOf(mult):1)||new Set(locs).size!==n||!locs.every(x=>slots.includes(x))||
       (kind==='酚')!==locs.every(x=>phenolicSite(cycles,+x)))reject(s,'locants');
    if(metal&&(n<2||count!==(n===3?'二':'')))reject(s,'locants');
    const head=metal?nword[n-1]+({钠:'sodium',钾:'potassium',锂:'lithium'})[metal]+' ':'';
    return head+core+'-'+positions+'-'+(n===1?'olate':complex[n]+'(olate)');
  }
  reject(s,'locants');
}
function chargedParts(s) {
  if(s.includes('λ4-')&&s.includes('基正离子'))return ringYliumName(s);
  const bridge=/^(氟化|氯化|溴化|碘化|四氟硼酸|六氟磷酸|硝酸|氢氧化)?-?(?:(.+)-)?1-氮正离子杂[双二]环\[(\d+)\.(\d+)\.(\d+)\](.+)烷$/.exec(s);
  if(bridge){
    const [,salt,sub,a,b,d,z]=bridge;
    const i=c.indexOf(z);
    if(i!==2+(+a)+(+b)+(+d)||+a<+b||+b<+d||+b===0)reject(s,'locants');
    return (sub?branches(sub)+'-':'')+'1-azoniabicyclo['+a+'.'+b+'.'+d+']'+chain[i]+'ane'+(salt?' '+counterion[salt]:'');
  }
  const nitrogen=/^(?:(二?)(氟化|氯化|溴化|碘化|四氟硼酸|六氟磷酸|硝酸|氢氧化)-?)?(.*?)(二氮烯|二氮烷|肼)(-2-正离子-1-负离子|-1-正离子-2-磺酸根离子|-1,2-双正离子|-1-正离子)$/.exec(s);
  if(nitrogen){
    const [,count,salt,sub,core,end]=nitrogen;
    if(salt&&end!==(count?'-1,2-双正离子':'-1-正离子'))reject(s,'locants');
    const base=core==='二氮烯'?'diazen':'diazan';
    const suffix={'-2-正离子-1-负离子':'-2-ium-1-ide','-1-正离子-2-磺酸根离子':'-1-ium-2-sulfonate',
      '-1,2-双正离子':'e-1,2-diium','-1-正离子':'-1-ium'}[end];
    return branches(sub)+base+suffix+(salt?' '+(count?'di':'')+counterion[salt]:'');
  }
  const hydrazine=/^(二?)(氯化|氟化|碘化|溴化)肼(双?)正离子$/.exec(s);
  if(hydrazine&&!!hydrazine[1]===!!hydrazine[3])
    return (hydrazine[1]?'hydrazinediium di':'hydrazinium ')+counterion[hydrazine[2]];
  const cyclic=/^(.+)-(\d+[a-z]?(?:,\d+[a-z]?)*?)-(双?)正离子$/.exec(s);
  if(cyclic){
    const [,head,where,mult]=cyclic,sites=where.split(',');
    if(sites.length!==(mult?2:1)||sites.includes('0')||new Set(sites).size!==sites.length)reject(s,'locants');
    const salt=cyclicCounterion.exec(head);
    const part=salt?head.slice(salt[0].length):head;
    if(salt&&!!salt[1]!==!!mult)reject(s,'locants');
    const ring=lookupRoot(part);
    if(ring||/环\[[\d.^,]+\].+[烯炔]$/.test(part)){
      const stem=parent(part);
      const ion=(mult?stem:stem.replace(/e$/,''))+'-'+where+'-'+(mult?'diium':'ium');
      return salt?ion+' '+(mult?'di':'')+counterion[salt[2]]:ion;
    }
  }
  if(s==='甲氧负离子')return 'methoxide';
  if(s==='乙氧负离子')return 'ethoxide';
  const boron=/^(.+)硼(?:烷|\(烷\))?负离子$/.exec(s);
  if(boron)return branches(boron[1])+'boranuide';
  const acyl=/^(.+酰)基?正离子$/.exec(s);
  if(acyl){
    const acid=parent(acyl[1].slice(0,-1)+'酸');
    if(!acid.endsWith('ic acid'))reject(s);
    return acid.replace(/carboxylic acid$/,'carbonylium').replace(/anoic acid$/,'an-1-oylium').replace(/ic acid$/,'ylium');
  }
  const multiple=/^(.+?)(?:-([\d,]+)-)?(亚基|叉基|爪基|二基|三基)(双|叁)(正|负)离子$/.exec(s);
  if(multiple){
    const [,base,locs,form,mult,sign]=multiple,n=mult==='双'?2:3;
    const ls=locs?locs.split(','):[];
    // CCS 2017 p. 266 gives both 二基 and 叉基 for distinct sites.
    if((form==='二基'||form==='三基')&&new Set(ls).size!==n)reject(s,'locants');
    if((form==='爪基'||form==='三基')!==(n===3)||(!ls.length&&(!base.endsWith('甲')||form==='叉基'))||
       ls.length&&(ls.length!==n||ls.some(l=>!l||l==='0')||n===2&&(new Set(ls).size===1)!==(form==='亚基')))reject(s,'locants');
    return parent(base.endsWith('甲')?base+'烷':base)+(ls.length?'-'+locs+'-':'')+
      (sign==='正'?complex[n]+'(ylium)':nword[n]+'ide');
  }
  const monovalent=/^(.+?)(?:-(\d+[a-z]?)-)?基(正|负)离子$/.exec(s);
  if(monovalent){
    const [,base,position,sign]=monovalent;
    if(/酰$/.test(base))reject(s);
    const stem=base==='苄'?'苯基甲烷':/[甲乙丙丁戊己庚辛壬癸]$/.test(base)?base+'烷':base;
    const h=parent(stem);
    if(h.includes(' ')||(!h.endsWith('e')&&!position))reject(s);
    // The unlocanted ordinary alkyl radical has its free valence
    // on C-1; benzyl must expand to avoid benzylium (an acyl name).
    const loc=position||'1';
    return h.replace(/e$/,'')+'-'+loc+'-'+(sign==='正'?'ylium':'ide');
  }
}
function inorganic(s){
  // CCS 2017 p. 185. Methaniminium and ethaniminium can omit
  // the C=N locant. Longer chains still need the numbered suffix.
  const ammonium=/^(?:([二三四五六七八九十]?)(氟化|氯化|溴化|碘化|四氟硼酸|六氟磷酸|硝酸|氢氧化))?-?(.+-(?:\d+[a-z]?,)*\d+[a-z]?-[二三四五六七八九十亚]?|.*[甲乙]烷亚|.+烷|.*[甲乙丙丁戊己庚辛壬癸苯])(\([23]H[1-4]?\))?铵$/.exec(s);
  if(ammonium){
    const [,count,salt,hydride,isotope]=ammonium;
    const base=parent(hydride+'胺');
    if(!/(?:amine|imine|aniline)$/.test(base))reject(s);
    const n=/-(\d+(?:,\d+)+)-[二三四五六七八九十]+$/.exec(hydride)?.[1].split(',').length||1;
    // A protonated ring N or guanidinium substituent contributes a
    // charge but no additional aminium suffix. Verify the final ion
    // stoichiometry independently in ionicBalance.
    const total=salt?(count?numbers.indexOf(count):1):n;
    if(salt&&total!==n&&!/(?:正离子|铵亚?基)/.test(hydride))reject(s,'locants');
    let charged=base.slice(0,-1)+'ium';
    if(n>1){
      const ending=nword[n].replace(/a$/,'')+'amine';
      if(!base.endsWith(ending))reject(s);
      charged=base.slice(0,-ending.length)+complex[n]+'(aminium)';
    }
    if(isotope){
      if(n>1||!charged.endsWith('aminium'))reject(s,'locants');
      charged=charged.slice(0,-7)+isotope+'aminium';
    }
    return charged+(salt?' '+nword[total]+counterion[salt]:'');
  }
  const ionic=chargedParts(s)||onium(s)||deprotonated(s);
  if(ionic)return ionic;
  const dz=/^(氯化|溴化|碘化|四氟硼酸|六氟磷酸|硝酸)?(.+?)(?:-(1|2)-)?重氮(盐|正离子)$/.exec(s);
  if(dz) {
    if(!!dz[1] !== (dz[4]==='盐'))reject(s);
    const base=parent(dz[1]?dz[2].replace(/^-(?=\d)/,''):dz[2]);
    if(dz[3]?!/naphthalene$/.test(base):!/(?:benzene|^(?:meth|eth|prop|but|pent|hex|hept|oct|non|dec)ane)$/.test(base))reject(s);
    const salt=counterion;
    return base+(dz[3]?'-'+dz[3]+'-':'')+'diazonium'+(dz[1]?' '+salt[dz[1]]:'');
  }
  const metal=/^(?:(氯|氟|溴|碘)化)?(.+基)(镁|锂|钠|钾)$/.exec(s);
  if(metal){
    if(!!metal[1] !== (metal[3]==='镁'))reject(s);
    const alk=alkyl.get(metal[2]);if(!alk)reject(s);
    return alk+({镁:'magnesium',锂:'lithium',钠:'sodium',钾:'potassium'})[metal[3]]+
      (metal[1]?' '+({氯:'chloride',氟:'fluoride',溴:'bromide',碘:'iodide'})[metal[1]]:'');
  }
  const m=/^(氯|氟|溴|碘)化(锂|钠|钾|镁|钙|银|铜|亚铜|铁|亚铁|锌|铵)$/.exec(s);
  if(!m)return null;
  const element=({锂:'lithium',钠:'sodium',钾:'potassium',镁:'magnesium',钙:'calcium',银:'silver',铜:'copper(II)',亚铜:'copper(I)',铁:'iron(III)',亚铁:'iron(II)',锌:'zinc',铵:'ammonium'})[m[2]];
  return element+' '+({氯:'chloride',氟:'fluoride',溴:'bromide',碘:'iodide'})[m[1]];
}
function materialParent(s){
  const hit=lookupFixed(s);
  if(hit&&/^(?:1-氧亚基-1λ6-硫杂环|2,8-二氧杂-5-氮正离子杂-1-硼负离子杂双环)/.test(hit[0]))
    return branches(s.slice(0,-hit[0].length))+hit[1];
  if(terminal.has(s)&&s.includes('磺酰亚胺酸'))return terminal.get(s);
  const cyclic=/^(.*?)1-(\(\d{1,3}O\))?氧亚基-1λ6-硫杂环([戊己])烷-1-(\(\d{1,3}N\))?亚胺$/.exec(s);
  if(cyclic) {
    const [,pre,oxygen,ring,nitrogen]=cyclic;
    const stem=ring==='戊'?'thiolan':'thian';
    return branches(pre)+'1-'+(oxygen||'')+'oxo-1λ6-'+stem+'-1-'+(nitrogen||'')+'imine';
  }
  const isotope=/^(.+)\((\d{1,3}N,\d{1,3}O)\)亚砜亚胺$/.exec(s);
  if(isotope)return branches(isotope[1])+'('+isotope[2]+')sulfoximide';
  return null;
}
function bisphosphonate(s){
  const m=/^P,P'-([([{].+[)\]}])二膦酸(?:四(.+)酯)?$/.exec(s);
  if(!m)return null;
  const [,join,ester]=m;
  if(close(join)!==join.length-1||!join.slice(1,-1).endsWith('甲叉基'))reject(s);
  const group=join[0]+branches(join.slice(1,-4))+'methylene'+join.at(-1);
  const link="P,P'-"+group+'bis(phosphon';
  if(!ester)return link+'ic acid)';
  const word=esterGroup(ester);
  return (word.startsWith('(')?'tetrakis':'tetra')+word+' '+link+'ate)';
}
// CCS 2017 pp. 213, 220: 1-甲基吡啶氯化盐 and the cation-first
// spelling identify the ring N as site 1. Retain the complete
// substituent list; a second ring nitrogen needs its own locant.
function pyridiniumSpelling(s){
  if(!s.includes('吡啶')||/[并联]|吡啶.*吡啶/.test(s))return s;
  return s.replace(/^(.*吡啶)([氟氯溴碘]化)盐$/,'$2$1-1-正离子')
    .replace(/吡啶(?:-1-)?(?:鎓|𬭩)(?:离子)?$|吡啶正离子$/u,'吡啶-1-正离子');
}
export function translateChinese(text) {
  const standalone=pyridiniumSpelling(normalize(text.replace(/((?:环|二螺)\[[\d.,⁰¹²³⁴⁵⁶⁷⁸⁹]+\])/g,
    br=>br.replace(/(\.\d+)(?=[⁰¹²³⁴⁵⁶⁷⁸⁹])/g,'$1^')))
    // CCS 2017 §4.1.3. The new double bond is C7=C8. The sterol
    // retains the 3β alcohol and the side-chain stereochemistry.
    .replace(/^(?:7,8-双脱氢|7-脱氢)(?:胆固醇|胆甾醇)$/,'胆甾-5,7-二烯-3β-醇')
    .replace(/(?:环丁砜|四氢噻吩-?1,1-二氧化物)$/,'硫杂环戊烷-1,1-二氧化物')
    .replace(/^氮杂环丙烯$/,'1H-氮杂环丙熳')
    .replace(/^([12]H-)氮杂环丙烯$/,'$1氮杂环丙熳')
    .replace(/^4H,5H-1,3-硫氮杂环戊熳$/,'4,5-二氢-1,3-噻唑')
    .replace(/1-硫杂-4-氮杂环庚熳$/,'1,4-硫氮杂环庚熳')
    .replace(/(1(?:λ\d+)?,2-)苯并噻嗪(?=$|-1(?:,1)?-(?:二)?氧化物$)/,'$1苯并硫氮杂环己熳')
    .replace(/1,3,2-(苯并)?二氧杂硼杂环([戊己])(?=[烷烯]-2-基)/g,'1,3,2-$1二氧硼杂环$2')
    .replace(/([ON])-([甲乙丙丁戊己庚辛壬癸十百一二三四五六七八九烷]+)酰(?=(?:-|\(|羟胺).*羟胺$|羟胺$)/g,'$1-$2酰基')
    .replace(/胺-?N-氧化物$/,'胺氧化物')
    // Keep the isotope with each repeated organyl group, including
    // the older short ester notation O,S-二(¹³C)甲酯.
    .replace(/([二三四])(\(\d{1,3}C\))([甲乙丙丁戊己庚辛壬癸]基)/g,'$1[$2$3]')
    .replace(/(-[OS],[OS]-二)(\(\d{1,3}C\))([甲乙丙丁])酯$/,'$1[$2$3基]酯')
    .replace(/铵(?:离子|\(离子\))$/,'铵'));
  const raw=singleRingHalide.get(standalone)||standalone;
  sanity(raw);
  const silanol=/^(.+)硅[双二]醇根离子$/.exec(raw);
  if(silanol)return {translation:branches(silanol[1])+'silanebis(olate)',charge:-2,source:'zh'};
  const partialB=/^(.+硼酸)(.+)酯根离子$/.exec(raw);
  if(partialB){
    const acid=boronic(partialB[1]);
    if(acid)return {translation:esterGroup(partialB[2])+' '+acid.replace(/ic acid$/,'ate'),charge:-1,source:'zh'};
  }
  if(raw.endsWith('酸根离子')&&raw.includes('硼')){
    const ion=tetracoordinateBoron(raw);
    if(ion)return ion;
  }
  // Table 6-13, note a: nitronium and nitrylium both denote NO2+.
  // Ammonium is NH4+, including the short Chinese form 铵(离子).
  const chain=/^(?:\(2([EZ])\)-)?戊氮-2-烯$/.exec(raw);
  if(chain)return {smiles:chain[1]?chain[1]==='E'?'N/N=N/NN':'N/N=N\\NN':'NN=NNN',source:'zh'};
  if(raw==='三磷氮-1,3-二烯')return {smiles:'P=NP=NP',source:'zh'};
  const linked=linkedOnium(raw);if(linked)return linked;
  if(raw==='铵')return {smiles:'[NH4+]',source:'zh'};
  const nitronium=/^(氟化|氯化|溴化|碘化|四氟硼酸|六氟磷酸|硝酸|氢氧化)?硝(?:基|酰基?)正离子$/.exec(raw);
  if(nitronium){
    if(!nitronium[1])return {smiles:'O=[N+]=O',source:'zh'};
    return {translation:'nitronium '+counterion[nitronium[1]],charge:0,source:'zh'};
  }
  if(/[λδ]/.test(raw)){
    // Here λ qualifies S at site 1 within the heteroatom locant list.
    // Parse the entire fused parent before attempting the smaller thiazine.
    if(/1λ\d+,2-苯并硫氮杂环己熳$/.test(raw)){
      const hit=/^(?:(.+)-)?(1,1-二氧亚基|1-氧亚基)-((?:3,4-二氢-)?2H-)1λ([46]),2-苯并硫氮杂环己熳$/.exec(raw);
      if(!hit||hit[1]?.includes('λ')||hit[2].includes('二')!==(hit[4]==='6'))reject(raw,'locants');
      const prefix=hit[1]?branches(hit[1])+'-':'';
      return {translation:prefix+(hit[4]==='6'?'1,1-dioxo-':'1-oxo-')+
        (hit[3]==='2H-'?'':'3,4-dihydro-')+'2H-1λ'+hit[4]+',2-benzothiazine',source:'zh'};
    }
    const smiles=bondingRing(raw,branches);
    if(smiles!==null)return smiles?{smiles,source:'zh'}:reject(raw,'locants');
    const m=/^(?:(.+)-)?λ(\d+)-([硫磷砷锑铋硒碲])烷$/.exec(raw);
    if(m){
      const el=Object.keys(hydrides).find(el=>hydrides[el][1]===m[3]+'烷');
      if(m[2].length!==1||!hydrideLambda(el,+m[2])||m[1]?.includes('λ'))reject(raw,'locants');
      return {translation:(m[1]?branches(m[1])+'-':'')+'λ'+m[2]+'-'+hydrides[el][0],source:'zh'};
    }
  }
  // These are whole reagent names. Treating 甲基肼 as a terminal
  // token would consume the second substituent in 1,1-二甲基肼.
  if(raw==='三甲胺')return {translation:'trimethylamine',source:'zh'};
  if(raw==='甲肼'||raw==='甲基肼')return {translation:'methylhydrazine',source:'zh'};
  const methoxyamine=/^(N-甲基|N,N-二甲基)?甲氧(?:基)?胺$/.exec(raw);
  if(methoxyamine){
    const n=methoxyamine[1];
    return {translation:(n==='N-甲基'?'N-methyl':n?'N,N-dimethyl':'')+'methoxyamine',source:'zh'};
  }
  if(drawn.has(raw))return {smiles:drawn.get(raw),source:'template'};
  if(raw.endsWith('膦-硼烷(1/1)'))return boraneAdduct(raw)||reject(raw);
  const reagent=reagentStructure(raw);
  if(reagent)return {smiles:reagent,source:'zh'};
  const lipid=lipidStructure(raw);
  if(lipid)return {smiles:lipid,source:'biochemical'};
  if(terminal.has(raw)&&/(氰酸|代亚硫酸|[氟氯溴碘]磺酸).+酯$|^(?:三硫代氨基甲酸酐|四硫代氨基甲过酸酐|磺胺酸)$/.test(raw))return {translation:terminal.get(raw),source:'zh'};
  if(raw.endsWith('胺氧化物')&&!terminal.has(raw)){
    const base=parent(raw.slice(0,-3));
    if(/(?:amine|aniline)$/.test(base))return {translation:base+' N-oxide',charge:0,source:'zh'};
  }
  // A carboxylate with two cationic sites is still a cation. In a
  // salt, the Chinese acid component omits the isolated-ion suffix.
  const inner=/^([二三四]?)(氟化|氯化|溴化|碘化)-?(.+酸)$/.exec(raw);
  if(inner&&/铵基/.test(inner[3])){
    const acid=acidProducts(inner[3]+'根离子');
    if(!acid?.endsWith('ate'))reject(raw,'locants');
    return {translation:acid+' '+nword[inner[1]?numbers.indexOf(inner[1]):1]+counterion[inner[2]],charge:0,source:'zh'};
  }
  const ester=raw.startsWith('二碳酸')?null:inorganicEster(raw);
  if(ester)return ester;
  const discrete=discreteStructure(raw);
  if(discrete)return {smiles:discrete,source:'inorganic'};
  const bio=simpleBiochemicalStructure(raw);
  if(bio)return {smiles:bio,source:'biochemical'};
  const s=terminal.has(raw)||/^[邻间对]苯二甲酸/.test(raw)?raw:wholeWord(raw);
  // Parse composite parent names before splitting off a shorter suffix.
  // A 1λ⁶ S=O,S=NH centre has two double bonds, not two oxo prefixes.
  const special=materialParent(s)||bisphosphonate(s);
  const name=special||inorganic(s)||replacedPhosphate(s)||translateMultiplicative(s,branches)||acidProducts(s)||parent(s);
  if(!name || name.length>1024 || /\p{Script=Han}/u.test(name))reject(s);
  return {translation:name,source:'zh'};
}
// OPSIN occasionally repairs invalid ratios by duplicating every ion,
// or emits a neutral metal. Do not accept either for an explicit salt.
function formalCharge(smiles){
  let q=0;
  for(const m of smiles.matchAll(/\[[^\]]*?([+-]+)(\d*)[^\]]*\]/g))
    q+=(m[1][0]==='+'?1:-1)*(Number(m[2])||m[1].length);
  return q;
}
function ionicBalance(s,smiles){
  // Incomplete diesters such as 丁二酸甲酯 can be repaired by OPSIN
  // into a monoanion. A neutral ester must not acquire a charge.
  if(s.endsWith('酯')&&!/(?:正离子|根离子|铵基|鏻基)/.test(s)&&formalCharge(smiles)!==0)return false;
  // Ordinary ring cations in this reader place the added proton or
  // substituent on a heteroatom. OPSIN can otherwise attach it to
  // carbon and write [CH2+] with a pentavalent carbon.
  if(/-\d+[a-z]?(?:,\d+[a-z]?)*-双?正离子/.test(s)&&
     (/\[(?:\d+)?[Cc][^\]]*\+/.test(smiles)||!/\[[^\]]*\+/.test(smiles)))return false;
  if(/-\d+[a-z]?(?:,\d+[a-z]?)*-双?正离子$/.test(s)){
    const salt=cyclicCounterion.exec(s);
    if(salt){
      const n=salt[1]?2:1,charges=smiles.split('.').map(formalCharge);
      return charges.length===n+1&&charges.includes(n)&&charges.filter(q=>q===-1).length===n;
    }
  }
  const ionicAcid=/^([二三四五六七八九十]?)(氟化|氯化|溴化|碘化)-?(.+酸)$/.exec(s);
  if(ionicAcid&&ionicAcid[3].includes('铵基')){
    const [,count,halide]=ionicAcid,n=count?numbers.indexOf(count):1;
    const ion=({氟化:'[F-]',氯化:'[Cl-]',溴化:'[Br-]',碘化:'[I-]'})[halide];
    const parts=smiles.split('.'),c=parts.find(x=>x!==ion);
    return parts.length===n+1&&parts.filter(x=>x===ion).length===n&&
      !!c&&formalCharge(c)===n&&c.includes('[O-]')&&c.includes('+');
  }
  const multisalt=/^([二三四五六七八九十])(氟化|氯化|溴化|碘化|四氟硼酸|六氟磷酸|硝酸|氢氧化)/.exec(s);
  if(!multisalt&&/^(氟化|氯化|溴化|碘化|四氟硼酸|六氟磷酸|硝酸|氢氧化).*铵$/.test(s)&&/正离子|铵亚?基/.test(s)){
    const charges=smiles.split('.').map(formalCharge);
    return charges.length===2&&charges.includes(1)&&charges.includes(-1);
  }
  if(multisalt&&/(?:铵|(?:肼|二氮烷)-1,2-双正离子)$/.test(s)){
    const n=numbers.indexOf(multisalt[1]),charges=smiles.split('.').map(formalCharge);
    return charges.length===n+1&&charges.includes(n)&&charges.filter(q=>q===-1).length===n;
  }
  // One arylsulfonate and one ammonium component. Nitro groups
  // inside either component do not change the counterion count.
  if(/苯(?:-1-)?磺酸.+铵$/.test(s)){
    const parts=smiles.split('.');
    return parts.length===2&&parts.some(x=>formalCharge(x)===-1&&x.includes('S')&&x.includes('[O-]'))&&
      parts.some(x=>formalCharge(x)===1&&/\[(?:\d+)?N(?:H[1-4]?)?\+\]/.test(x));
  }
  const ammonium=ammoniumBranches.exec(s);
  if(ammonium){
    const parts=smiles.split('.'),n=parts.filter(part=>formalCharge(part)===1&&/\[(?:\d+)?N(?:H[1-4]?)?\+\]/.test(part));
    if(n.length!==1||formalCharge(n[0])!==1)return false;
    return ammonium[1]?parts.length===2&&formalCharge(smiles)===0:parts.length===1;
  }
  const salt=/酸氢?([二三四]?)(钠|钾|锂|钙|镁|铯|铷|铵)$/.exec(s);
  if(salt){
    const metal={钠:'[Na+]',钾:'[K+]',锂:'[Li+]',钙:'[Ca+2]',镁:'[Mg+2]',铯:'[Cs+]',铷:'[Rb+]',铵:'[NH4+]'}[salt[2]];
    const parts=smiles.split('.'),anions=parts.filter(p=>p!==metal),n=parts.length-anions.length;
    if(!n||!anions.length||formalCharge(smiles)!==0||anions.some(p=>formalCharge(p)>=0))return false;
    if(salt[1]&&n!==numbers.indexOf(salt[1]))return false;
    const gcd=(a,b)=>b?gcd(b,a%b):a;
    return gcd(n,anions.length)===1;
  }
  if(/根离子$/.test(s)){
    // Zwitterions can be neutral overall. Require both charged sites
    // explicitly instead of neutralising a carboxylate or an ammonium.
    if(/铵亚?基|正离子/.test(s))return /\[[^\]]*\+/.test(smiles)&&/\[[^\]]*-/.test(smiles);
    return formalCharge(smiles)<0;
  }
  return true;
}
// Substitution can leave two carboxyl groups symmetry equivalent. Allow
// an unlocanted pair only if both exchanges give the same isomeric graph
// and naming that graph actually omits these locants.
async function equivalentDiester(text,parse){
  const m=/^(.+-(\d+),(\d+)-二[甲羧]酸)([\p{Script=Han}]{2,32})酯$/u.exec(normalize(text));
  if(!m||m[2]===m[3]||alkyl.has(m[4]))return null;
  const [,acid,left,right,tail]=m;
  const pairs=[];
  for(let i=1;i<tail.length;i++){
    const a=tail.slice(0,i),b=tail.slice(i);
    if(alkyl.has(a)&&alkyl.has(b)&&alkyl.get(a)!==alkyl.get(b))pairs.push([a,b]);
  }
  if(pairs.length!==1)return null;
  const [[a,b]]=pairs,forms=[];
  for(const [i,j] of [[left,right],[right,left]]){
    let name;
    try {name=acidProducts(acid+'-'+i+'-'+a+'-'+j+'-'+b+'酯');}
    catch(e){if(e.invalidName)return null;throw e;}
    if(!name)return null;
    const result=await parse(name);
    if(!result.smiles||result.ambiguous||!ionicBalance(text,result.smiles))return null;
    forms.push(result.smiles);
  }
  const {ensureStereo,hasNumberedName}=await import('./stereo-build.js');
  if(!await ensureStereo())return null;
  const {canonicalSmiles}=await import('./rdkit.js');
  const key=canonicalSmiles(forms[0]);
  if(!key||key!==canonicalSmiles(forms[1])||!await hasNumberedName(forms[0],text))return null;
  return {smiles:forms[0],chinese:true,ambiguous:false,source:'zh'};
}
export async function readChinese(text,parse) {
  let hit;
  try {hit=translateChinese(text);}
  catch(e){
    if(!e.invalidName)throw e;
    if(e.code==='unread'&&text.length<=512&&text.endsWith('酯')){
      const pair=await equivalentDiester(text,parse);
      if(pair)return pair;
    }
    if((e.code==='unread'||e.code==='locants')&&text.length<=512){
      try{
        const s=normalize(text);sanity(s);
        const english=functionalClass(s,{branches,parent,esterGroup,alkyl,c,chain,translate:translateChinese});
        if(english&&english.length<=1024&&!/\p{Script=Han}/u.test(english)){
          const result=await parse(english);
          if(result.smiles&&!result.ambiguous&&ionicBalance(s,result.smiles)){
            const {ensureStereo,hasNumberedName}=await import('./stereo-build.js');
            if(await ensureStereo()&&await hasNumberedName(result.smiles,text))
              return {smiles:result.smiles,chinese:true,source:'zh',translation:english,ambiguous:false};
          }
        }
      }catch(problem){if(!problem.invalidName)throw problem;}
    }
    return {smiles:'',chinese:true,code:e.code,rest:e.rest};
  }
  if(hit.adduct){
    const result=smiles=>({smiles,source:'zh',chinese:true,ambiguous:false});
    if(!hit.configuration)return result('[P+]'+hit.adduct);
    const {ensureStereo}=await import('./stereo-build.js');
    if(await ensureStereo()){
      const {stereoTags}=await import('./rdkit.js');
      for(const sign of ['@','@@']){
        const s='[P'+sign+'+]'+hit.adduct;
        if(stereoTags(s)?.atoms.some(([i,label])=>i===0&&label==='('+hit.configuration+')'))return result(s);
      }
    }
    return {smiles:'',chinese:true,code:'unread',rest:text};
  }
  if(hit.smiles)return {...hit,chinese:true,ambiguous:false};
  const result=await parse(hit.translation);
  if(!result.smiles || result.ambiguous || hit.tetraB&&!hasTetraB(result.smiles) || hit.charge!=null&&formalCharge(result.smiles)!==hit.charge || !ionicBalance(pyridiniumSpelling(normalize(text)),result.smiles)) return {smiles:'',chinese:true,translation:hit.translation,
    code:result.ambiguous?'ambiguous':result.code||'unread',rest:text,...(result.bonding?{bonding:true}:{})};
  return {...hit,smiles:result.smiles,chinese:true,ambiguous:false,
    ...(namedMetallocene(hit.translation)&&result.eta5?{eta5:true}:{})};
}

// Return an open valence, not a closed-shell molecule. The English
// parser constructs the radical atom and checks the pendant locants.
export function translateSpin(text){
  const word=normalize(text);
  sanity(word);
  if(word==='羟基自由基')return 'hydroxyl';
  if(word==='氢过氧基自由基')return 'hydroperoxyl';
  if(word==='氮烷基自由基')return 'azanyl';
  const silicon=/^([二三四五六七八九十甲乙丙丁戊己庚辛壬癸一]+)(硅|锗|锡|铅)烷-(\d+)-基自由基$/.exec(word);
  if(silicon){
    const [,head,el,loc]=silicon,n=Math.max(numbers.indexOf(head),c.indexOf(head));
    if(n<2||n>20||+loc<1||+loc>n)reject(word,'locants');
    return nword[n]+({硅:'silan',锗:'german',锡:'stannan',铅:'plumban'})[el]+'-'+loc+'-yl';
  }
  for(const [ending,en] of [['苄基自由基','benzyl'],['甲基自由基','methyl'],['氨基自由基','aminyl'],['苯氧自由基','phenoxyl'],
      ['苯硫基自由基','phenylsulfanyl'],['氧基自由基','oxidanyl'],['硫烷基自由基','sulfanyl'],['肼-1-基自由基','hydrazin-1-yl']]){
    if(!word.endsWith(ending))continue;
    const result=branches(word.slice(0,-ending.length))+en;
    if(!/\p{Script=Han}/u.test(result)&&result.length<1024)return result;
  }
  if(word.endsWith('基自由基')){
    const sub=word.slice(0,-3),stem=prefix.get(sub)||radical(sub);
    if(stem&&/yl$/.test(stem)&&!/\p{Script=Han}/u.test(stem))return stem;
  }
  return '';
}
