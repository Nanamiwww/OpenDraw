// Component-by-component inversion of stoichiometric salts. Pick one
// retained Lewis form per ion. Counterion counts follow electroneutrality.
import { discreteSpecies, stockMetals, TETRABORATE_OH } from './naming-inorganic.js';
import { normalize } from './name-zh-vocabulary.js';
import { zhNum } from './naming-stems.js';
import { parseSmiles } from './smiles.js';
import { MAX_SOLVATE_COMPONENTS, SOLVATE_FIELD } from './solvate.js';

// Share exactly the oxidation states available to the name writer.
// Stock notation always identifies the ion in the discrete-salt
// representation. This path never handles a ligand or a metal–C bond.
const simpleHalides=[
  ['Li','lithium','锂',1],['Na','sodium','钠',1],['K','potassium','钾',1],
  ['Rb','rubidium','铷',1],['Cs','caesium','铯',1],['Mg','magnesium','镁',2],
  ['Ca','calcium','钙',2],['Sr','strontium','锶',2],['Ba','barium','钡',2],
  ['Zn','zinc','锌',2],['Ag','silver','银',1],['Al','aluminium','铝',3]
];
// Separate molecular entries, e.g. titanium tetrachloride, have
// their own connection tables. Their multiplier is not a Stock number.
const molecularHalides=new Map();
for(const {en,zh,smiles,charge} of discreteSpecies){
  if(!charge&&/(?:fluoride|chloride|bromide|iodide)$/.test(en)){
    molecularHalides.set(en.toLowerCase(),smiles);
    molecularHalides.set(zh,smiles);
  }
}
const halideMetals=new Map();
for(const [symbol,en,zh,charge] of [...simpleHalides,...stockMetals()]){
  for(const word of [en,zh]){
    if(!halideMetals.has(word))halideMetals.set(word,new Map());
    halideMetals.get(word).set(charge,symbol);
  }
}
const commonMetals=new Map([
  ['aluminum','aluminium'],['cesium','caesium'],['ferrous','iron(ii)'],['ferric','iron(iii)'],
  ['cuprous','copper(i)'],['cupric','copper(ii)'],['亚铁','铁(ii)'],['亚铜','铜(i)']
]);
const chargeRoman=['','i','ii','iii','iv','v'];
function stockSpelling(name){
  return name.trim().replace(/\s+/g,' ').replace(/[Ⅰ-Ⅹⅰ-ⅹ]/g,c=>c.normalize('NFKC')).toLowerCase()
    .replace(/\s*\(\s*([ivx]+|\d+\+|\+\d+)\s*\)/g,'($1)');
}
function metalPart(word){
  const match=/^([a-z]+|[\p{Script=Han}]{1,2})(?:\(([ivx]+|\d+\+|\+\d+)\))?$/u.exec(word);
  if(!match)return;
  const [root,valence]=(commonMetals.get(match[1])||match[1]).split('(');
  const states=halideMetals.get(root);
  if(!states)return;
  const implied=valence&&chargeRoman.indexOf(valence.slice(0,-1));
  const charge=match[2]?match[2].includes('+')?Number(match[2].replace('+','')):chargeRoman.indexOf(match[2]):implied;
  return {name:root,states,charge,conflict:charge!=null&&(!states.has(charge)||!!implied&&implied!==charge)};
}
const exact=new Map(), salts=new Map(), anions=new Map();
const multiplier=['','','二','三','四','五','六','七','八','九','十','十一','十二'];
const cations=[
 ['[Li+]','锂'],['[Na+]','钠'],['[K+]','钾'],['[Rb+]','铷'],['[Cs+]','铯'],
 ['[OH3+]','水合氢'],['[NH4+]','铵'],['[Ag+]','银'],['[Mg+2]','镁',2],['[Ca+2]','钙',2],['[Sr+2]','锶',2],
 ['[Ba+2]','钡',2],['[Zn+2]','锌',2],['[Al+3]','铝',3],['[Fe+2]','亚铁',2],
 ['[Fe+3]','铁',3],['[Cu+]','亚铜'],['[Cu+2]','铜',2],['[Mn+2]','锰(II)',2],
 ['[Co+2]','钴(II)',2],['[Ni+2]','镍(II)',2]
];
const common=[
 ['[F-]','氟',1,'ide'],['[Cl-]','氯',1,'ide'],['[Br-]','溴',1,'ide'],['[I-]','碘',1,'ide'],
 ['[OH-]','氢氧',1,'ide'],['[C-]#N','氰',1,'ide'],['[O-]C(=O)[O-]','碳酸',2],
 ['OC(=O)[O-]','碳酸氢',1],['O=S(=O)([O-])[O-]','硫酸',2],['O=S(=O)(O)[O-]','硫酸氢',1],
 ['O=S([O-])[O-]','亚硫酸',2],['OS(=O)[O-]','亚硫酸氢',1],['O=N[O-]','亚硝酸',1],
 ['[O-][N+](=O)[O-]','硝酸',1],['O=P([O-])([O-])[O-]','磷酸',3],
 ['O=P(O)([O-])[O-]','磷酸氢',2],['O=P(O)(O)[O-]','磷酸二氢',1],
 ['F[B-](F)(F)F','四氟硼酸',1],['F[P-](F)(F)(F)(F)F','六氟磷酸',1],
 ['[O-][Mn+3]([O-])([O-])[O-]','高锰酸',1],['[O-][V+]([O-])([O-])[O-]','钒酸',3],
];

// The two languages and the formula-unit writer must use the same graph.
// Resolve a complete anion before interpreting any multiplier: dichromate,
// disulfate and dihydrogen phosphate are names of individual anions.
const saltAnions=new Map();
function registerAnion(smiles,negative,en,zh){
  const unit={smiles,negative};
  for(const key of [en,zh]){
    if(key&&!saltAnions.has(key))saltAnions.set(key,unit);
  }
}
const basicAnions={
  氟:'fluoride',氯:'chloride',溴:'bromide',碘:'iodide',氢氧:'hydroxide',氰:'cyanide',
  碳酸:'carbonate',碳酸氢:'hydrogen carbonate',硫酸:'sulfate',硫酸氢:'hydrogen sulfate',
  亚硫酸:'sulfite',亚硫酸氢:'hydrogen sulfite',亚硝酸:'nitrite',硝酸:'nitrate',磷酸:'phosphate',
  磷酸氢:'hydrogen phosphate',磷酸二氢:'dihydrogen phosphate',四氟硼酸:'tetrafluoroborate',
  六氟磷酸:'hexafluorophosphate',高锰酸:'permanganate',钒酸:'orthovanadate'
};
for(const [smiles,zh,n,style] of common){
  registerAnion(smiles,n,basicAnions[zh],zh+(style==='ide'?'化':''));
}
for(const [smiles,n,en,zh] of [
  ['[O-][Cl+3]([O-])([O-])[O-]',1,'perchlorate','高氯酸'],
  ['[N-]=[N+]=[N-]',1,'azide','叠氮化'],['[S-]C#N',1,'thiocyanate','硫氰酸'],
  ['O=C[O-]',1,'formate','甲酸'],['CC(=O)[O-]',1,'acetate','乙酸'],
  ['CCC(=O)[O-]',1,'propionate','丙酸'],['CCCC(=O)[O-]',1,'butyrate','丁酸'],
  ['O=C([O-])c1ccccc1',1,'benzoate','苯甲酸'],['FC(F)(F)C(=O)[O-]',1,'trifluoroacetate','三氟乙酸'],
  ['[O-]C(=O)C(=O)[O-]',2,'oxalate','草酸']
])registerAnion(smiles,n,en,zh);
for(const {smiles,charge,style,en,zh} of discreteSpecies){
  if(charge<0&&style==='ate')registerAnion(smiles,-charge,en.toLowerCase(),stockSpelling(zh));
}
const ionAliases={
  'hydrogencarbonate':'hydrogen carbonate',bicarbonate:'hydrogen carbonate',
  hydrogensulfate:'hydrogen sulfate',bisulfate:'hydrogen sulfate',bisulfite:'hydrogen sulfite',
  hydrogensulfite:'hydrogen sulfite',hydrogenphosphate:'hydrogen phosphate',
  dihydrogenphosphate:'dihydrogen phosphate',methanoate:'formate',ethanoate:'acetate',
  propanoate:'propionate',butanoate:'butyrate',ethanedioate:'oxalate',tripolyphosphate:'triphosphate',pyrophosphate:'diphosphate',pyrosulfate:'disulfate',metabisulfite:'disulfite',乙二酸:'草酸',醋酸:'乙酸'
};
function getAnion(key){
  key=key.replace(/sulph/g,'sulf');
  return saltAnions.get(key)||saltAnions.get(ionAliases[key]);
}
const enCount=['','mono','di','tri','tetra','penta','hexa','hepta','octa','nona','deca','undeca','dodeca'];
const groupedCount=['','','bis','tris',...enCount.slice(4).map(x=>x+'kis')];
const cnCount=['',...Array.from({length:12},(_,i)=>zhNum(i+1))];
function multiplierPart(text,lookup,zh){
  const named=lookup(text);
  if(named)return {unit:named};
  for(const words of zh?[cnCount]:[enCount,groupedCount]){
    for(let n=words.length-1;n>=1;n--){
      const prefix=words[n];
      if(!prefix||!text.startsWith(prefix))continue;
      const rest=text.slice(prefix.length).replace(/^[ -]+/,'');
      const b=/^(?:\((.*)\)|\[(.*)\]|\{(.*)\})$/.exec(rest);
      const unit=lookup(b?b[1]||b[2]||b[3]||'':rest);
      if(unit)return {unit,n};
    }
  }
}
function saltTerms(text,zh){
  if(!zh){
    const i=text.indexOf(' ');
    if(i<1)return;
    const c=multiplierPart(text.slice(0,i),metalPart,false);
    if(!c)return;
    const a=multiplierPart(text.slice(i+1),getAnion,false);
    if(a)return {a,c};
  }else{
    const m=/[\p{Script=Han}]{1,7}(?:\([^)]+\))?$/u.exec(text);
    if(!m)return;
    // Chinese puts the anion first, followed by an optional cation
    // count. Do not split 亚铁 or mistake 氢 for a metal prefix.
    for(let i=Math.max(1,m.index);i<text.length;i++){
      const c=multiplierPart(text.slice(i),metalPart,true);
      if(!c)continue;
      const a=multiplierPart(text.slice(0,i),getAnion,true);
      if(a)return {a,c};
    }
  }
}


// Some condensed ions have a name that starts with a multiplier.
// Never ask the general parser to repeat a disconnected orthosalt.
export function condensedSalt(name){
  const text=stockSpelling(name).replace(/₂/g,'2').replace(/⋅/g,'·');
  const zh=/\p{Script=Han}/u.test(text);
  const en=/^(?:(?:di)?sodium tetraborate|borax) (penta|deca)hydrate$/.exec(text);
  const cn=/^(?:([五十])水合四硼酸二?钠|四硼酸二?钠·?([五十])水合物|四硼酸二?钠·(5|10)h2o)$/.exec(text);
  if(en||cn||text==='硼砂'||text==='borax'){
    const penta=en?.[1]==='penta'||cn&&['五','5'].includes(cn[1]||cn[2]||cn[3]);
    const n=penta?3:8;
    return {smiles:'[Na+].[Na+].'+TETRABORATE_OH+'.O'.repeat(n),ambiguous:false,
      formulaField:[SOLVATE_FIELD,'water '+n],source:'formula',chinese:zh};
  }
  // In particular, a layered disilicate is not two orthosilicates.
  const many=/(?:^|[ (])(?:di|tri|tetra|penta|hexa|hepta|octa|nona|deca|poly)[ -]?(?:borate|silicate)\b/.test(text)||
    /^(?:[一二三四五六七八九十]+水合)?[二三四五六七八九十聚][硼硅]酸(?:[二三四五六]?[锂钠钾铷铯镁钙锶钡铝铵]|根|$)/.test(text);
  if(many)return {smiles:'',code:'condensed',rest:name,chinese:zh};
}

// Construct a single neutral formula unit directly. A general name parser
// may silently duplicate the metal or accept an unbalanced positive fragment.
// Keep explicit counts as constraints, even on a host followed by "hydrate".
export function simpleMetalSalt(name){
  const spelling=stockSpelling(name);
  const zh=/\p{Script=Han}/u.test(spelling);
  const ratio=/\s*\((\d{1,3})\s*[:：/]\s*(\d{1,3})\)$/.exec(spelling);
  const text=(ratio?spelling.slice(0,ratio.index):spelling).trim();
  const terms=saltTerms(text,zh);
  if(!terms)return;
  if(!ratio&&molecularHalides.has(text))
    return {smiles:molecularHalides.get(text),source:'inorganic',chinese:zh,ambiguous:false};
  return assembleSalt(name,terms,ratio,zh);
}


// Organic electrolytes name the positive and negative fragments in
// opposite orders in the two languages. Keep the cation intact, including
// its N locants, and run it through the usual valence and ambiguity checks.
const pairedIons=discreteSpecies.filter(x=>x.charge===-1&&
  /磺酰\)亚胺$|^(?:双草酸硼酸|二氟草酸硼酸|二氟磷酸)$/.test(x.zh));
pairedIons.push(
  {en:'perchlorate',zh:'高氯酸',smiles:'[O-][Cl+3]([O-])([O-])[O-]'},
  {en:'trifluoromethanesulfonate',zh:'三氟甲磺酸',smiles:'[O-]S(=O)(=O)C(F)(F)F'}
);
export async function electrolytePair(name,read){
  const zh=/\p{Script=Han}/u.test(name);
  const text=name.trim().replace(/\s+/g,' ');
  for(const ion of pairedIons){
    let c;
    if(zh){
      if(text.startsWith(ion.zh)) c=text.slice(ion.zh.length).replace(/^-(?=[A-Z\d])/,'');
      else if(text.endsWith(ion.zh)) c=text.slice(0,-ion.zh.length);
      if(!c||!/(?:铵|鎓|正离子)$/.test(c))continue;
    }else{
      const suffix=' '+ion.en.toLowerCase();
      if(!text.toLowerCase().endsWith(suffix))continue;
      c=text.slice(0,-suffix.length);
      if(!/ium$/i.test(c))continue;
    }
    const unresolved={smiles:'',rest:name,chinese:zh,code:'salt'};
    const r=await read(c);
    if(!r?.smiles||r.ambiguous||r.formulaField||/[.*|:\s]/.test(r.smiles))return unresolved;
    try{
      const {atoms}=parseSmiles(r.smiles);
      const charged=atoms.filter(a=>a.charge);
      if(charged.length!==1||charged[0].charge!==1||!['N','P','S','As','Se','Te','I'].includes(charged[0].el))continue;
      return {smiles:r.smiles+'.'+ion.smiles,source:'inorganic',chinese:zh,ambiguous:false};
    }catch{return unresolved;}
  }
}

// Ammonium has one fixed positive charge. Numerals multiply the
// complete cation, never the H atoms in NH4+.
const saltCation=part=>part==='ammonium'||part==='铵'
    ?{name:part,states:new Map([[1,'NH4']])}:metalPart(part);

// Apply a descriptor once, to one whole amino-acid anion. Only then
// balance the salt. Repeating the parent before assigning D/L or R/S
// would turn stoichiometric copies into extra stereogenic sites.
export async function aminoMetalSalt(name,resolve){
  const zh=/\p{Script=Han}/u.test(name);
  const word=name.trim().replace(/\s+/g,' ');
  const ratio=/\s*\((\d{1,3})\s*[:：/]\s*(\d{1,3})\)$/.exec(word);
  const s=ratio?word.slice(0,ratio.index).trim():word;
  let label,part,acid=false;
  if(zh){
    const m=/^(.+酸(?:根(?:离子)?)?[)\]}]?)([\p{Script=Han}]{1,2}(?:\([^)]+\))?)$/u.exec(s);
    if(!m)return;
    [,part,label]=m;
  }else{
    const suffix=/^(.+?) (\S+) salt$/i.exec(s);
    const prefix=/^(\S+) salt of (.+)$/i.exec(s);
    if(suffix||prefix){
      label=suffix?suffix[2]:prefix[1];
      part=suffix?suffix[1]:prefix[2];
      acid=true;
    }else{
      const m=/^(\S+) (.+ate[)\]}]?)$/i.exec(s);
      if(!m)return;
      [,label,part]=m;
    }
  }
  const c=multiplierPart(stockSpelling(label),saltCation,zh);
  if(!c)return;
  const counted=/^(二|双|三|叁|四|肆|bis|tris|tetrakis|di|tri|tetra)[ -]*(?:\((.+)\)|\[(.+)\]|\{(.+)\})$/i.exec(part);
  const n=counted?({二:2,双:2,三:3,叁:3,四:4,肆:4,bis:2,tris:3,tetrakis:4,di:2,tri:3,tetra:4})[counted[1].toLowerCase()]:0;
  if(counted)part=counted[2]||counted[3]||counted[4];
  if(!n&&!ratio&&!acid&&!c.n&&c.unit.states.size===1&&c.unit.states.has(1))return;
  const one=await resolve(zh?part.replace(/根(?:离子)?$/,'')+'根':acid?part+' anion':part);
  if(one===undefined)return;
  const fail={smiles:'',rest:name,code:'salt',chinese:zh};
  if(!one?.smiles||one.ambiguous)return {...fail,code:'locants'};
  const [ion,group]=one.smiles.split(' ');
  if(ion.includes('.')||!ion.endsWith('C(=O)[O-]'))return fail;
  try{
    const {atoms}=parseSmiles(ion);
    if(atoms.reduce((q,a)=>q+a.charge,0)!==-1)return fail;
  }catch{return fail;}
  const result=assembleSalt(name,{a:{unit:{smiles:ion,negative:1,group},n},c},ratio,zh);
  return result.smiles?{...result,source:'biochemical'}:result;
}

// Resolve the WHOLE anion first. "Dichloroacetate" and
// "diphenylacetate" each describe a single anion. Only strip an
// outer multiplier when the complete word cannot describe one ion.
// Read the anion on its own so that the name parser cannot change
// its protonation or duplicate the metal to make the formula neutral.
export async function organicMetalSalt(name,parse){
  const zh=/\p{Script=Han}/u.test(name);
  const text=name.trim().replace(/\s+/g,' ')
    .replace(/\s*\(\s*([ivxIVXⅠ-Ⅹⅰ-ⅹ]+|\d+\+|\+\d+)\s*\)/g,'($1)');
  const ratio=/\s*\((\d{1,3})\s*[:：/]\s*(\d{1,3})\)$/.exec(text);
  const body=ratio?text.slice(0,ratio.index).trim():text;
  let c,rest;
  if(zh){
    const end=/\p{Script=Han}{1,7}(?:\([^)]+\))?$/u.exec(body);
    if(!end)return;
    for(let i=Math.max(1,end.index);i<body.length;i++){
      c=multiplierPart(stockSpelling(body.slice(i)),saltCation,true);
      if(c){rest=body.slice(0,i); break;}
    }
  }else{
    const i=body.indexOf(' ');
    if(i<1)return;
    c=multiplierPart(stockSpelling(body.slice(0,i)),saltCation,false);
    rest=body.slice(i+1);
  }
  if(!c||!rest||!(zh?/(?:酸(?:[二三四]?氢)?|硼氢化|硅[双二]?醇)[)\]}]?$/:/(?:ate|ite|boranuide|borohydride)[)\]}]?$/i).test(rest))return;
  const unit=async word=>{
    if(!word)return;
    const known=getAnion(word.toLowerCase());
    if(known)return known;
    // Keep R/S, E/Z and element locants in the original case.
    const hydride=zh?word.endsWith('硼氢化'):/borohydride$/i.test(word);
    const result=await parse(!zh?word:hydride?word.slice(0,-2)+'负离子':word+'根离子');
    if(!result?.smiles||result.ambiguous||result.geometry||result.eta5||result.axis||
       result.formulaField||result.smiles.length>1400)return;
    const [smiles,group,other]=result.smiles.split(' ');
    if(!smiles||other!==undefined||/[.*|:\s]/.test(smiles))return;
    if(group&&!/^\|[&o]1:\d+(?:,\d+)*\|$/.test(group))return;
    try{
      const g=parseSmiles(smiles);
      if(hydride&&!g.atoms.some(a=>a.el==='B'&&a.charge===-1&&a.h>0&&a.h+a.nbrs.length===4))return;
      const negative=-g.atoms.reduce((s,a)=>s+a.charge,0);
      if(!g.atoms.some(a=>a.el==='C')||negative<1||negative>8||g.atoms.length>150)return;
      return {smiles,negative,group};
    }catch{return;}
  };
  const one=await unit(rest);
  if(one)return assembleSalt(name,{a:{unit:one},c},ratio,zh);
  for(const words of zh?[cnCount]:[enCount,groupedCount]){
    for(let n=words.length-1;n>=1;n--){
      const prefix=words[n];
      if(!prefix||!rest.toLowerCase().startsWith(prefix))continue;
      const core=rest.slice(prefix.length).replace(/^[ -]+/,'');
      const b=/^(?:\((.*)\)|\[(.*)\]|\{(.*)\})$/.exec(core);
      if(words===groupedCount&&!b)continue;
      const part=await unit(b?b[1]||b[2]||b[3]||'':core);
      if(part)return assembleSalt(name,{a:{unit:part,n},c},ratio,zh);
    }
  }
}

// Borate esters have B–O–C bonds only. A boronate ester also
// has a B–C bond. Count the whole anion before the counterions.
// For example, 双(硼酸二苯酯根)镁 contains two B atoms and four OPh groups.
export async function borateEsterSalt(name,parse){
  const zh=/\p{Script=Han}/u.test(name);
  // Only normalize the cation. Changing R/S to r/s can change
  // the meaning of the stereodescriptor in the ester group.
  const s=name.trim().replace(/\s+/g,' ')
    .replace(/\s*\(\s*([ivxIVXⅠ-Ⅹⅰ-ⅹ]+|\d+\+|\+\d+)\s*\)/g,'($1)');
  let ion,metal,copies,word;
  if(zh){
    const multiple=/^([一二三四五六双叁肆])(?:\((.*硼酸.+酯)根\)|\[(.*硼酸.+酯)根\]|\{(.*硼酸.+酯)根\})(.+)$/.exec(name);
    if(multiple){
      copies=({双:2,叁:3,肆:4})[multiple[1]]||cnCount.indexOf(multiple[1]);
      metal=multiple[5];
      word=multiple[2]||multiple[3]||multiple[4];
    }else{
      const single=/^(.*?硼酸氢?)([一二三四五六]?(?:亚[铁铜]|\p{Script=Han})(?:\((?:[ivxIVXⅠ-Ⅹⅰ-ⅹ]+|\d+\+|\+\d+)\))?)(.+酯)$/u.exec(name);
      if(!single)return;
      metal=single[2];word=single[1]+single[3];copies=1;
    }
    ion=word+'根离子';
  }else{
    const m=/^(\S+)\s+(.+ (?:borate|\S+boronate)[)\]}]?)$/i.exec(s);
    if(!m)return;
    metal=m[1];word=m[2];
    const group=/^(bis|tris|tetrakis|pentakis|hexakis|di|tri)(?:\((.+)\)|\[(.+)\]|\{(.+)\})$/.exec(word);
    if(group){
      copies=Math.max(enCount.indexOf(group[1]),groupedCount.indexOf(group[1]));
      word=group[2]||group[3]||group[4];
    }
    // A B(OR)(OR′)O− ion can contain two different organyl names.
    // The cation and a possible multiplier are outside both residues.
    if(!/^\S+ (?:(?:\S+ )?borate|\S+boronate)$/i.test(word))return;
    ion=word;
  }
  const c=multiplierPart(stockSpelling(metal),saltCation,zh);
  if(!c)return;
  const result=await parse(ion);
  if(!result.smiles||result.ambiguous||result.smiles.includes('.'))return;
  try{
    const {atoms}=parseSmiles(result.smiles);
    const carbonBound=zh?!word.startsWith('硼酸'):/boronate$/i.test(word);
    const centres=atoms.filter(x=>x.el==='B');
    if(centres.length!==1||centres[0].charge||centres[0].nbrs.length!==3||
       centres[0].nbrs.map(i=>atoms[i].el).sort().join('')!==(carbonBound?'COO':'OOO'))return;
    const esterCount=centres[0].nbrs.filter(i=>atoms[i].el==='O'&&atoms[i].nbrs.some(j=>atoms[j].el==='C')).length;
    if(!esterCount)return;
    if(!zh && !carbonBound && word.split(' ').length===3 && !/ hydrogen borate$/i.test(word) && esterCount!==2)return;
    const negative=-atoms.reduce((n,x)=>n+x.charge,0);
    if(negative<1||negative>2)return;
    return assembleSalt(name,{a:{unit:{smiles:result.smiles,negative},n:copies},c},null,zh);
  }catch{return;}
}

function assembleSalt(name,terms,ratio,zh){
  const fail=(code='salt')=>({smiles:'',code,rest:name,chinese:zh});
  const {a,c}=terms;
  const {name:root,states,charge,conflict}=c.unit;
  const {smiles:anion,negative}=a.unit;
  if(conflict)return fail();
  const options=[];
  for(const [q,symbol] of states){
    if(charge&&charge!==q)continue;
    const g=gcd(q,negative),cn=negative/g,an=q/g;
    if(c.n&&cn!==c.n||a.n&&an!==a.n)continue;
    if(ratio&&(Number(ratio[1])!==(zh?an:cn)||Number(ratio[2])!==(zh?cn:an)))continue;
    const ion='['+symbol+'+'+(q>1?q:'')+']';
    options.push({q,smiles:[...Array(cn).fill(ion),...Array(an).fill(anion)].join('.')});
  }
  if(!options.length)return fail();
  const fixed=zh&&root==='铁'?3:zh&&root==='铜'?2:0;
  const selected=options.length===1?options[0]:options.find(o=>o.q===fixed);
  if(!selected)return fail('locants');
  if(a.unit.group){
    // Group each copy of the named anion independently. A single
    // joined group would correlate the hands of distinct ions.
    const g=/^\|([&o])1:(\d+(?:,\d+)*)\|$/.exec(a.unit.group);
    if(!g)return fail();
    const sites=g[2].split(',').map(Number);
    const {atoms}=parseSmiles(anion);
    if(new Set(sites).size!==sites.length||sites.some(i=>i>=atoms.length))return fail();
    const list=selected.smiles.split('.');
    const first=list.indexOf(anion);
    if(first<=0||!list.slice(first).every(x=>x===anion))return fail();
    // All supported counterions are single atoms, including NH4+.
    const groups=list.slice(first).map((_,i)=>g[1]+(i+1)+':'+sites.map(x=>x+first+i*atoms.length).join(','));
    return {smiles:selected.smiles+' |'+groups.join(',')+'|',source:'groupedSalt',chinese:zh,ambiguous:false};
  }
  return {smiles:selected.smiles,source:'inorganic',chinese:zh,ambiguous:false};
}

const seen=new Set(),gcd=(a,b)=>b?gcd(b,a%b):a;
function anion(s,zh,n,style='ate') {
  const word=normalize(zh),stem=word+(style==='ide'?'化':'');
  if(seen.has(stem))return;
  seen.add(stem);
  if(n>4)return;
  anions.set(stem,{smiles:s,n});
  if(style==='ide'&&/^[氟氯溴碘]$/.test(word))exact.set(word+'离子',s);
  if(style==='ate')exact.set(word+(zh==='三氰基甲基'?'负离子':'根离子'),s);
  if(word.endsWith('亚胺'))exact.set(word+'离子',s);
  for(const [sm,cn,q=1] of cations) {
    const div=gcd(n,q),a=q/div,b=n/div;
    const result=[...Array(a).fill(s),...Array(b).fill(sm)].join('.');
    const key=stem+multiplier[b]+cn;
    // This spelling also reads as a substituted organic cation. Require
    // the explicit salt qualifier. Never infer a covalent C–N bond here.
    if(key==='三氰基甲基铵'){salts.set(key+'盐',result);continue;}
    salts.set(key,result);
    // Calcium dichloride etc. Keep the anion multiplier only if the
    // actual charges give exactly this ratio. 二磷酸 is a separate ion.
    if(a>1&&style==='ide'&&/^[氟氯溴碘]$/.test(word))salts.set(multiplier[a]+key,result);
    if(b!==1 && !salts.has(stem+cn))salts.set(stem+cn,result);
  }
}
for(const row of common)anion(...row);
for(const {smiles,zh,charge,style} of discreteSpecies) {
  if(charge<0 && style!=='ion')anion(smiles,zh,-charge,style);
  else {
    const key=normalize(zh)+(charge&&!zh.endsWith('离子')?'离子':'');
    if(!exact.has(key))exact.set(key,smiles);
  }
}
// In 硫酸二(四乙基铵) the multiplier applies to whole cations.
export function counterAnion(stem) { return anions.get(normalize(stem)); }
// Prefix, suffix and dot notation describe the same water count.
// A table entry is already balanced. For other hosts, check the
// whole salt through the regular solvate reader.
const waterWords=Array.from({length:MAX_SOLVATE_COMPONENTS},(_,i)=>i?zhNum(i):'');
const waterPrefix=/^([一二三四五六七八九十]{1,3})水合(.+)$/;
const waterSuffix=/^(.+?)([一二三四五六七八九十]{1,3})水合物$/;
export function waterAlias(s){
  const prefix=waterPrefix.exec(s);
  const hydrate=(host,count)=>count&&waterWords.includes(count)&&!salts.has(metalState(normalize(host)))&&
    (/^(?:[氟氯溴碘]化|氢氧化)/.test(host)||host.includes('酸'))&&!/水合|[·⋅]/.test(host);
  if(prefix&&hydrate(prefix[2],prefix[1]))return prefix[2]+prefix[1]+'水合物';
  const dot=/^(.+)[·⋅]([1-9]\d?)?H[₂2]O$/.exec(s);
  if(dot){
    const count=waterWords[Number(dot[2]||1)];
    if(hydrate(dot[1],count))return dot[1]+count+'水合物';
  }
  return s.replace(/[·⋅](?=[一二三四五六七八九十]{1,3}水合物$)/,'');
}
// Table names, including retained templates, may bypass the
// solvate reader. Preserve the declared count in the record.
export function declaredWaters(text,smiles){
  const s=normalize(text);
  const dot=/[·⋅](\d{0,2})H2O$/.exec(s);
  const n=dot?Number(dot[1]||1):waterWords.indexOf(waterPrefix.exec(s)?.[1]||waterSuffix.exec(s)?.[2]);
  const parts=smiles.split('.');
  return n>=1&&parts.length<=MAX_SOLVATE_COMPONENTS&&parts.filter(x=>x==='O').length===n?n:0;
}
export function hydratedSalt(s){
  const suffix=waterSuffix.exec(normalize(s));
  if(!suffix||!salts.has(metalState(suffix[1])))return;
  return discreteStructure(suffix[2]+'水合'+suffix[1]);
}
function metalState(s){
  return s.replace(/(?<!亚)(铜|铁|钴|镍|锰)\((I{1,3}|[ⅠⅡⅢ])\)(?=$|[·⋅])/, (word,m,n)=>{
    const k=n.normalize('NFKC');
    if(m==='铁'&&k!=='I')return k==='II'?'亚铁':'铁';
    if(m==='铜'&&k!=='III')return k==='I'?'亚铜':'铜';
    return m+'('+k+')';
  });
}
export function discreteStructure(s) {
  s=metalState(s);
  if(exact.has(s))return exact.get(s);
  if(salts.has(s))return salts.get(s);
  const hydrate=waterPrefix.exec(s);
  const dot=/^(.+)[·⋅](\d{0,2})H2O$/.exec(s);
  if(hydrate || dot){
    const name=hydrate?hydrate[2]:dot[1],n=hydrate?waterWords.indexOf(hydrate[1]):Number(dot[2]||1);
    const salt=salts.get(name);
    if(salt&&n>=1&&n+salt.split('.').length<=MAX_SOLVATE_COMPONENTS)return salt+'.O'.repeat(n);
  }
  return null;
}
