// Discrete inorganic species. A charge / size index is only a prefilter.
// The final test includes the H on EACH atom, charge placement and every edge.
// Stock names apply to explicitly charged centres, never to a guessed bond.
import { chemicalPattern, matchesPattern } from './naming-graph-pattern.js';

const metals = new Map([
  ['Be','beryllium','铍',[2]], ['Sc','scandium','钪',[3]], ['Ti','titanium','钛',[3,4]],
  ['V','vanadium','钒',[2,3,4,5]], ['Cr','chromium','铬',[2,3]], ['Mn','manganese','锰',[2,3,4]],
  ['Fe','iron','铁',[2,3]], ['Co','cobalt','钴',[2,3]], ['Ni','nickel','镍',[2,3]],
  ['Cu','copper','铜',[1,2]], ['Ga','gallium','镓',[3]], ['In','indium','铟',[3]],
  ['Y','yttrium','钇',[3]], ['Zr','zirconium','锆',[4]], ['Hf','hafnium','铪',[4]],
  ['Ru','ruthenium','钌',[2,3,4]], ['Rh','rhodium','铑',[1,3]], ['Pd','palladium','钯',[2,4]],
  ['Cd','cadmium','镉',[2]], ['Sn','tin','锡',[2,4]], ['Pb','lead','铅',[2,4]],
  ['Ir','iridium','铱',[1,3,4]], ['Pt','platinum','铂',[2,4]], ['Au','gold','金',[1,3]],
  ['Hg','mercury','汞',[2]], ['Bi','bismuth','铋',[3,5]], ['Sb','antimony','锑',[3,5]],
  ['La','lanthanum','镧',[3]], ['Ce','cerium','铈',[3,4]], ['Pr','praseodymium','镨',[3,4]],
  ['Nd','neodymium','钕',[3]], ['Sm','samarium','钐',[2,3]], ['Eu','europium','铕',[2,3]],
  ['Gd','gadolinium','钆',[3]], ['Tb','terbium','铽',[3,4]], ['Dy','dysprosium','镝',[3]],
  ['Ho','holmium','钬',[3]], ['Er','erbium','铒',[3]], ['Tm','thulium','铥',[2,3]],
  ['Yb','ytterbium','镱',[2,3]], ['Lu','lutetium','镥',[3]],
].map(([symbol,en,zh,charges])=>[symbol,{en,zh,charges}]));
const roman = ['', 'I', 'II', 'III', 'IV', 'V'];

const index = new Map();
function add(smiles, en, zh, style = null) {
  const pattern = chemicalPattern(smiles);
  const charge = pattern.atoms.reduce((q,a)=>q+(a.charge||0),0);
  const key = pattern.atoms.length + '/' + charge;
  if (!index.has(key)) index.set(key, []);
  index.get(key).push({pattern, name:{en,zh,charge,style}});
}

// Conventional discrete molecules and ions with distinct protonation sites.
for (const row of [
  ['O','water','水'], ['OO','hydrogen peroxide','过氧化氢'], ['N','ammonia','氨'],
  ['NN','hydrazine','肼'], ['NO','hydroxylamine','羟胺'], ['N#N','dinitrogen','氮气'],
  ['O=O','dioxygen','氧气'], ['O=[O+][O-]','ozone','臭氧'],
  ['[C-]#[O+]','carbon monoxide','一氧化碳'], ['O=C=O','carbon dioxide','二氧化碳'],
  ['S=C=S','carbon disulfide','二硫化碳'], ['O=C=S','carbonyl sulfide','羰基硫'],
  ['S','hydrogen sulfide','硫化氢'], ['O=S=O','sulfur dioxide','二氧化硫'],
  ['O=S(=O)=O','sulfur trioxide','三氧化硫'], ['O=[Se]=O','selenium dioxide','二氧化硒'],
  ['[SeH2]','hydrogen selenide','硒化氢'], ['[SiH4]','silane','硅烷'],
  ['[PH3]','phosphane','磷烷'], ['N#[N+][O-]','dinitrogen monoxide','一氧化二氮'],
  ['O=[N+]=[N-]','dinitrogen monoxide','一氧化二氮'],
  ['N#C','hydrogen cyanide','氰化氢'], ['N=C=O','isocyanic acid','异氰酸'],
  ['N#CO','cyanic acid','氰酸'], ['N#CS','thiocyanic acid','硫氰酸'],
  ['N=C=S','isothiocyanic acid','异硫氰酸'], ['NC(=O)O','carbamic acid','氨基甲酸'],
  ['OB(O)O','boric acid','硼酸'], ['O[Si](O)(O)O','orthosilicic acid','原硅酸'],
  ['O=C(O)O','carbonic acid','碳酸'], ['O=S(=O)(O)O','sulfuric acid','硫酸'],
  ['O=P(O)(O)O','phosphoric acid','磷酸'], ['O=[N+]([O-])O','nitric acid','硝酸'],
  ['O=P(O)(O)OP(=O)(O)O','diphosphoric acid','焦磷酸'],
  ['O=P(O)(O)OP(=O)(O)OP(=O)(O)O','triphosphoric acid','三聚磷酸'],
  ['O=S(=O)(O)OS(=O)(=O)O','disulfuric acid','焦硫酸'],
  ['O=S(=O)(O)OOS(=O)(=O)O','peroxydisulfuric acid','过二硫酸'],
  ['[OH3+]','hydronium','水合氢'], ['[NH3+]N','hydrazinium','肼鎓'],
  ['[NH3+]O','hydroxylammonium','羟铵'], ['[NH3+][NH3+]','hydrazinediium','肼二鎓'],
  ['[O-2]','oxide','氧','ide'], ['[O-][O-]','peroxide','过氧','ide'],
  ['[S-2]','sulfide','硫','ide'], ['[Se-2]','selenide','硒','ide'],
  ['[SH-]','hydrogensulfide','硫氢','ide'], ['[BH4-]','tetrahydridoborate','硼氢','ide'],
  ['[AlH4-]','tetrahydridoaluminate','铝氢','ide'], ['O[B-](O)(O)O','tetrahydroxidoborate','四羟基硼酸','ate'],
  ['[O-]C#N','cyanate','氰酸','ate'], ['[N-]=C=O','cyanate','氰酸','ate'],
  ['N#C[N-]C#N','dicyanamide','二氰胺','ate'], ['[Se-]C#N','selenocyanate','硒氰酸','ate'],
  ['[O-]S(=O)(=O)[S-]','thiosulfate','硫代硫酸','ate'],
  ['[O-]S(=O)(=O)OS(=O)(=O)[O-]','disulfate','焦硫酸','ate'],
  ['[O-]S(=O)(=O)OOS(=O)(=O)[O-]','peroxydisulfate','过二硫酸','ate'],
  ['[O-]S(=O)S(=O)[O-]','dithionite','连二亚硫酸','ate'],
  ['[O-]S(=O)(=O)S(=O)(=O)[O-]','dithionate','连二硫酸','ate'],
  ['[O-]P(=O)([O-])OP(=O)([O-])[O-]','diphosphate','焦磷酸','ate'],
  ['[O-]P(=O)([O-])OP(=O)([O-])OP(=O)([O-])[O-]','triphosphate','三聚磷酸','ate'],
  ['[O-][Mn](=O)(=O)=O','permanganate','高锰酸','ate'],
  ['[O-][Mn+3]([O-])([O-])[O-]','permanganate','高锰酸','ate'],
  ['[O-][Mn](=O)(=O)[O-]','manganate','锰酸','ate'],
  ['[O-][Cr](=O)(=O)[O-]','chromate','铬酸','ate'],
  ['[O-][Cr](=O)(=O)O[Cr](=O)(=O)[O-]','dichromate','重铬酸','ate'],
  ['[O-][Mo](=O)(=O)[O-]','molybdate','钼酸','ate'],
  ['[O-][W](=O)(=O)[O-]','tungstate','钨酸','ate'],
  ['[O-][V](=O)([O-])[O-]','orthovanadate','钒酸','ate'],
  ['F[Si-2](F)(F)(F)(F)F','hexafluorosilicate','六氟硅酸','ate'],
  ['F[Sb-](F)(F)(F)(F)F','hexafluoroantimonate','六氟锑酸','ate'],
  ['F[As-](F)(F)(F)(F)F','hexafluoroarsenate','六氟砷酸','ate'],
  ['O=C1O[B-]2(OC(=O)C(=O)O2)OC1=O','bis(oxalato)borate','双草酸硼酸','ate'],
  ['O=C1O[B-](F)(F)OC1=O','difluoro(oxalato)borate','二氟草酸硼酸','ate'],
]) add(...row);

for (const [el, en, zh] of [['F','fluor','氟'],['Cl','chlor','氯'],['Br','brom','溴'],['I','iod','碘']]) {
  add(el,'hydrogen '+en+'ide',zh+'化氢');
  add(el+el,({F:'fluorine',Cl:'chlorine',Br:'bromine',I:'iodine'})[el],zh+(el==='F'||el==='Cl'?'气':''));
  if (el==='F') continue;
  for (const [i,[pre,post,anion,cn]] of [['hypo','ous','ite','次'],['','ous','ite','亚'],['','ic','ate',''],['per','ic','ate','高']].entries()) {
    const title = cn+zh+'酸';
    // Hypervalent and charge-separated depictions, including the form
    // produced by sanitisation. The negative oxygens must be terminal.
    for (let q=0;q<=i;q++) {
      const center = '['+el+(q?'+'+q:'')+']'+'(=O)'.repeat(i-q)+'([O-])'.repeat(q);
      add('O'+center,pre+en+post+' acid',title);
      if (el!=='Cl' || i!==3) add('[O-]'+center,pre+en+anion,title,'ate');
    }
  }
}

// Only equivalent terminal –OH sites are enumerated. P–H and other
// non-ionising hydrogens remain fixed in the centre's reference graph.
for (const [core,count,acid,en,zh] of [
  ['N(=O)',1,'nitrous','nitrite','亚硝酸'],
  ['S(=O)',2,'sulfurous','sulfite','亚硫酸'],
  ['[Se](=O)',2,'selenous','selenite','亚硒酸'],
  ['[Se](=O)(=O)',2,'selenic','selenate','硒酸'],
  ['[PH](=O)',2,'phosphonic','phosphonate','亚磷酸'],
  ['[PH2](=O)',1,'phosphinic','phosphinate','次磷酸'],
  ['NS(=O)(=O)',1,'sulfamic','sulfamate','氨基磺酸'],
  ['FS(=O)(=O)',1,'fluorosulfuric','fluorosulfate','氟硫酸'],
  ['ClS(=O)(=O)',1,'chlorosulfuric','chlorosulfate','氯磺酸'],
  ['FP(=O)',2,'fluorophosphoric','fluorophosphate','氟磷酸'],
  ['FP(=O)(F)',1,'difluorophosphoric','difluorophosphate','二氟磷酸'],
]) {
  for (let h=count;h>=0;h--) {
    const s = core+'(O)'.repeat(h)+'([O-])'.repeat(count-h);
    if (h===count) add(s,acid+' acid',zh);
    else add(s,(h?'hydrogen ':'')+en,zh+(h?'氢':''),'ate');
  }
}

export function unmodifiedInorganic(G) {
  return !G.unknownStereo && !G.squarePlanar && !G.cipA.size && !G.cipB.size &&
    G.at.every(a=>!a.iso && !a.rad && !Object.keys(a.hiso||{}).length && a.nb.every(e=>e.o!==9));
}

export function additionalSpecies(G, ions) {
  if (G.at.length > 14 || !unmodifiedInorganic(G)) return null;
  const a = G.at[0];
  if (ions && G.at.length===1 && !a.h && !a.nb.length && metals.has(a.el)) {
    const m = metals.get(a.el);
    if (!m.charges.includes(a.charge)) return null;
    const ox = '('+roman[a.charge]+')';
    return {charge:a.charge, en:m.en+ox, zh:m.zh+ox, stock:true, inorganic:true};
  }
  const charge = G.at.reduce((s,a)=>s+a.charge,0);
  if (!!charge!==ions) return null;
  const entries = index.get(G.at.length+'/'+charge);
  if (!entries) return null;
  const ids = G.at.map((_,i)=>i);
  const match = entries.find(t=>matchesPattern(G.at,ids,t.pattern));
  if (!match) return null;
  return {...match.name, inorganic:true, simpleIonName:match.name.en};
}

export function isolatedSpecies(G, lang, findIon) {
  if (G.at.length>14 || !unmodifiedInorganic(G)) return null;
  const charge = G.at.reduce((s,a)=>s+a.charge,0);
  const species = charge ? findIon(G) : additionalSpecies(G,false);
  if (!species || !species.inorganic) return null;
  let name = species[lang];
  if (charge && lang==='en') name += ' ion';
  if (charge && lang==='zh') {
    const root = species.style==='ate' || ['hydroxide','cyanide','azide','peroxide','hydrogensulfide','tetrahydridoborate','tetrahydridoaluminate'].includes(species.simpleIonName);
    name += root ? '根离子' : '离子';
  }
  return {name,P:'inorganic',zv:new Set()};
}
