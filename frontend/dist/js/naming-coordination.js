// Explicit donor -> metal bonds establish the coordination sphere. Each
// connected ligand is compared as a whole, including H, charge and donor sites.
import { chemicalPattern, matchesPattern } from './naming-graph-pattern.js';
import { chelates } from './naming-chelates-r21.js';
import { cyclometalated } from './naming-cyclometal-r22.js';
import { bismuthHalide } from './naming-halometalates.js';
import { additionalLigands } from './naming-coordination-library.js';

import { catalystLigands, identifyBridges, bridgePairs, clusterWords, readCluster } from './naming-bridges.js';

const centres = {
  Mo:['molybdenum','钼','molybdate',{}], W:['tungsten','钨','tungstate',{}],
  Ag: ['silver','银','argentate',{1:[2]}], Cu:['copper','铜','cuprate',{1:[2,4],2:[4,6]}],
  Zn: ['zinc','锌','zincate',{2:[4,6]}], Ni:['nickel','镍','nickelate',{2:[4,6]}],
  Co: ['cobalt','钴','cobaltate',{2:[4,6],3:[6]}], Pt:['platinum','铂','platinate',{2:[4],4:[6]}],
  Pd: ['palladium','钯','palladate',{2:[4],4:[6]}], Fe:['iron','铁','ferrate',{2:[6],3:[6]}],
  Cr: ['chromium','铬','chromate',{2:[6],3:[6]}], Ru:['ruthenium','钌','ruthenate',{2:[6],3:[6]}],
  Mn:['manganese','锰','manganate',{2:[4,6],3:[6]}], Au:['gold','金','aurate',{1:[2],3:[4]}],
  Rh:['rhodium','铑','rhodate',{1:[4],3:[6]}], Ir:['iridium','铱','iridate',{1:[4],3:[6]}],
  Os:['osmium','锇','osmate',{2:[6],3:[6]}], Cd:['cadmium','镉','cadmate',{2:[4,6]}],
  Hg:['mercury','汞','mercurate',{2:[2,4]}], Sc:['scandium','钪','scandate',{3:[6,8]}],
  Ti:['titanium','钛','titanate',{4:[4,6]}], V:['vanadium','钒','vanadate',{3:[6]}],
  Zr:['zirconium','锆','zirconate',{4:[6,8]}], Hf:['hafnium','铪','hafnate',{4:[6,8]}],
  Y:['yttrium','钇','yttrate',{3:[6,8,9]}],
};
for (const [el,en,zh,anion] of [
  ['La','lanthanum','镧','lanthanate'],['Ce','cerium','铈','cerate'],
  ['Pr','praseodymium','镨','praseodymate'],['Nd','neodymium','钕','neodymate'],
  ['Sm','samarium','钐','samarate'],['Eu','europium','铕','europate'],
  ['Gd','gadolinium','钆','gadolinate'],['Tb','terbium','铽','terbate'],
  ['Dy','dysprosium','镝','dysprosate'],['Ho','holmium','钬','holmate'],
  ['Er','erbium','铒','erbate'],['Tm','thulium','铥','thulate'],
  ['Yb','ytterbium','镱','ytterbate'],['Lu','lutetium','镥','lutetate'],
]) centres[el]=[en,zh,anion,{3:[6,8,9],...(el==='Ce'?{4:[6,8]}:{})}];
const prefixes = ['', '', 'di', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona'];
const complexPrefixes = ['', '', 'bis', 'tris', 'tetrakis', 'pentakis', 'hexakis', 'heptakis', 'octakis', 'nonakis'];
const numerals = ['', '', '二', '三', '四', '五', '六', '七', '八', '九'];
const roman = ['0', 'I', 'II', 'III', 'IV'];

// Label each ligating atom with map 1. The Chinese order separates inorganic
// anions, inorganic neutral ligands, then organic ligands, by donor element.
const ligands = [
  ...additionalLigands,
  ...catalystLigands,
  ...cyclometalated,
  ...chelates,
  ['[NH3:1]','ammine','氨','1N'], ['[OH2:1]','aqua','水','1O'],
  ...[['F','fluorido','氟'],['Cl','chlorido','氯'],['Br','bromido','溴'],['I','iodido','碘']].map(
    ([el,en,zh])=>['['+el+'-:1]',en,zh,'0'+el]),
  ['[OH-:1]','hydroxido','羟基','0O'],
  ['CC#[N:1]','acetonitrile','乙腈','3N',true], ['CCC#[N:1]','propanenitrile','丙腈','3N',true],
  ['[n:1]1ccccc1','pyridine','吡啶','3N',true],
  ['[NH2:1]CC[NH2:1]','ethane-1,2-diamine','乙二胺','3N',true],
  ['[NH2:1]CCC[NH2:1]','propane-1,3-diamine','1,3-丙二胺','3N',true],
  ['[n:1]1ccccc1-c1cccc[n:1]1','2,2′-bipyridine','2,2′-联吡啶','3N',true],
  ['[n:1]1cccc2ccc3ccc[n:1]c3c12','1,10-phenanthroline','1,10-菲咯啉','3N',true],
  ['[O-:1]C(=O)C(=O)[O-:1]','oxalato','草酸根','2O',true],
  ['CC(=[O:1])C=C([O-:1])C','pentane-2,4-dionato','乙酰丙酮根','2O',true],
  ['[NH2:1]CC(=O)[O-:1]','glycinato','甘氨酸根','2N',true],
  ['CC(=O)[O-:1]','acetato-κO','乙酸根-κO','2O',true],
  ['CC(=[O:1])[O-:1]','acetato-κ²O,O′','乙酸根-κ²O,O′','2O',true],
  ['[N:1]#C[S-]','thiocyanato-κN','硫氰酸根-κN','0N',true],
  ['[N-:1]=C=S','thiocyanato-κN','硫氰酸根-κN','0N',true],
  ['N#C[S-:1]','thiocyanato-κS','硫氰酸根-κS','0S',true],
  ['[N-]=C=[S:1]','thiocyanato-κS','硫氰酸根-κS','0S',true],
  ['[O-][N:1]=O','nitrito-κN','亚硝酸根-κN','0N',true],
  ['[O-:1]N=O','nitrito-κO','亚硝酸根-κO','0O',true],
  ['[PH3:1]','phosphane','膦','1P',true],
  ['C[P:1](C)C','trimethylphosphane','三甲基膦','3P',true],
  ['c1ccccc1[P:1](c1ccccc1)c1ccccc1','triphenylphosphane','三苯基膦','3P',true],
  ['[C-:1]#N','cyanido','氰','0C'],
  ['[O-:1]C(=O)[O-]','carbonato-κO','碳酸根-κO','0O',true],
  ['[O-:1]C(=O)[O-:1]','carbonato-κ²O,O′','碳酸根-κ²O,O′','0O',true],
  ['[O-:1][N+](=O)[O-]','nitrato-κO','硝酸根-κO','0O',true],
  ['[O-:1][N+](=O)[O-:1]','nitrato-κ²O,O′','硝酸根-κ²O,O′','0O',true],
  ...['S(=O)(=O)','[S+](=O)([O-])','[S+2]([O-])([O-])'].flatMap(s => [
    ['[O-:1]'+s+'[O-]','sulfato-κO','硫酸根-κO','0O',true],
    ['[O-:1]'+s+'[O-:1]','sulfato-κ²O,O′','硫酸根-κ²O,O′','0O',true],
  ]),
  ['C[S:1](C)=O','dimethyl sulfoxide-κS','二甲基亚砜-κS','3S',true],
  ['C[S+:1](C)[O-]','dimethyl sulfoxide-κS','二甲基亚砜-κS','3S',true],
  ['CS(C)=[O:1]','dimethyl sulfoxide-κO','二甲基亚砜-κO','3O',true],
  ['C[S+](C)[O-:1]','dimethyl sulfoxide-κO','二甲基亚砜-κO','3O',true],
  ['[n:1]1c(C)cccc1','2-methylpyridine-κN','2-甲基吡啶-κN','3N',true],
  ['[n:1]1cc(C)ccc1','3-methylpyridine-κN','3-甲基吡啶-κN','3N',true],
  ['[n:1]1ccc(C)cc1','4-methylpyridine-κN','4-甲基吡啶-κN','3N',true],
  ['[n:1]1c(C)cccc1C','2,6-dimethylpyridine-κN','2,6-二甲基吡啶-κN','3N',true],
  ['[n:1]1cc(C)cc(C)c1','3,5-dimethylpyridine-κN','3,5-二甲基吡啶-κN','3N',true],
  ['[n:1]1c[nH]cc1','imidazole-κN³','咪唑-κN³','3N',true],
  ['[n:1]1ccccc1-c1cccc(-c2cccc[n:1]2)[n:1]1','2,2′:6′,2″-terpyridine-κ³N,N′,N″','2,2′:6′,2″-三联吡啶-κ³N,N′,N″','3N',true],
  ['[n:1]1ccccc1C(=O)[O-:1]','pyridine-2-carboxylato-κ²N,O','吡啶-2-羧酸根-κ²N,O','2N',true],
  ['[O-:1]C(=O)c1cccc(C(=O)[O-:1])[n:1]1','pyridine-2,6-dicarboxylato-κ³O,N,O′','吡啶-2,6-二羧酸根-κ³O,N,O′','2N',true],
  ['[NH2:1]CC[NH:1]CC[NH2:1]','diethylenetriamine-κ³N','二乙烯三胺-κ³N','3N',true],
  ['[NH2:1]CC[NH:1]CC[NH:1]CC[NH2:1]','triethylenetetramine-κ⁴N','三乙烯四胺-κ⁴N','3N',true],
  ['[N:1](CC[NH2:1])(CC[NH2:1])CC[NH2:1]','tris(2-aminoethyl)amine-κ⁴N','三(2-氨基乙基)胺-κ⁴N','3N',true],
  ['[NH:1]1CC[NH:1]CC[NH:1]CC[NH:1]CC1','1,4,7,10-tetraazacyclododecane-κ⁴N','1,4,7,10-四氮杂环十二烷-κ⁴N','3N',true],
  ['[NH:1]1CC[NH:1]CCC[NH:1]CC[NH:1]CCC1','1,4,8,11-tetraazacyclotetradecane-κ⁴N','1,4,8,11-四氮杂环十四烷-κ⁴N','3N',true],
  ['[NH:1](CC(=O)[O-:1])CC(=O)[O-:1]','iminodiacetato-κ³O,N,O′','亚氨基二乙酸根-κ³O,N,O′','2N',true],
  ['[N:1](CC(=O)[O-:1])(CC(=O)[O-:1])CC(=O)[O-:1]','nitrilotriacetato-κ⁴N,O,O′,O″','氨三乙酸根-κ⁴N,O,O′,O″','2N',true],
  ['[N:1](CC(=O)[O-:1])(CC(=O)[O-:1])CC[N:1](CC(=O)[O-:1])CC(=O)[O-:1]',
    '2,2′,2″,2‴-(ethane-1,2-diyldinitrilo-κ²N)tetraacetato-κ⁴O','乙二胺四乙酸根-κ⁶N,N′,O,O′,O″,O‴','2N',true],
].map(([s,en,zh,order,bracket,asymmetric])=>{
  const pattern=chemicalPattern(s), donors=pattern.atoms.filter(a=>a.map===1);
  return {pattern,smiles:s,en,zh,order,bracket,asymmetric:asymmetric ||
    (donors.length===2 && donors[0].el!==donors[1].el)};
});

// The index cannot establish identity. It bounds the number of full graph
// matches and explicitly distinguishes donor identity and denticity.
const ligandIndex=new Map();
const signature=(atoms,donor)=>atoms.map((a,i)=>a.el+(donor(a,i)?'*':'')).sort().join('/');
for (const ligand of ligands) {
  const key=signature(ligand.pattern.atoms,a=>a.map===1);
  if (!ligandIndex.has(key)) ligandIndex.set(key,[]);
  ligandIndex.get(key).push(ligand);
}

// Invert the same ligand words in either language. Do not ask a generic
// organic reader to guess the metal charge or the direction of a κ bond.
function ligandWord(g,lang) {
  return lang==='en' ? (g.bracket ? complexPrefixes[g.count]+encloseLigand(g.en) : prefixes[g.count]+g.en) :
    numerals[g.count]+(g.bracket&&(g.count>1||g.zh.includes('κ'))?encloseLigand(g.zh):g.zh);
}
const inverse=new Map();
function ligandWords(lang){
  if(inverse.has(lang))return inverse.get(lang);
  const dict=new Map();
  for(const g of ligands){
    const denticity=g.pattern.atoms.filter(a=>a.map===1).length;
    const charge=g.pattern.atoms.reduce((n,a)=>n+(a.charge||0),0);
    if(!denticity||g.pattern.atoms.some(a=>a.map===2))continue;
    for(let n=1;n*denticity<=9;n++){
      const key=ligandWord({...g,count:n},lang),h=dict.get(key);
      if(!dict.has(key))dict.set(key,{...g,denticity,charge,count:n});
      else if(h&&(h.en!==g.en||h.count!==n||h.charge!==charge||h.denticity!==denticity))dict.set(key,null);
    }
  }
  inverse.set(lang,dict);
  return dict;
}
function readLigands(words,lang) {
  if(!words)return [];
  const dict=ligandWords(lang);
  if(lang==='zh')return words.split('·').map(x=>dict.get(x));
  const paths=new Map([[0,[]]]);
  for(let i=0;i<words.length;i++){
    if(!paths.has(i))continue;
    for(const [word,g] of dict)if(g&&words.startsWith(word,i)){
      const end=i+word.length,path=paths.get(i);
      paths.set(end,!path||path.length>=9||paths.has(end)?null:path.concat(g));
    }
  }
  return paths.get(words.length);
}
const zeroCentres={Pd:[2,3,4],Pt:[2,3,4],Ni:[2,3,4],Fe:[5],Ru:[5],Os:[5],Cr:[6],Mo:[6],W:[6]};
function fits(el,ox,donors,multi){
  return ox===0?zeroCentres[el]?.includes(donors):
    centres[el][3][ox]?.includes(donors) || (multi&&el==='Cu'&&ox===2&&donors===5);
}
function zeroLigands(groups) {
  return groups.every(g=>g.en==='carbonyl'||(g.order==='3P'&&g.pattern.atoms.every(a=>!a.charge)));
}
function readShell(shell,lang){
  const m=/\((0|I|II|III|IV)\)$/.exec(shell);
  if(!m)return null;
  const ox=roman.indexOf(m[1]),part=shell.slice(0,-m[0].length);
  for(const [metal,[en,zh,anion]] of Object.entries(centres)) {
    const key=lang==='zh'?'合'+zh:part.endsWith(anion)?anion:en;
    if(!part.endsWith(key))continue;
    const groups=readLigands(part.slice(0,-key.length),lang);
    if(groups&&groups.length<=9&&!groups.some(x=>!x)&&new Set(groups.map(g=>g.en)).size===groups.length)
      return {metal,ox,groups,negative:key===anion};
  }
  return null;
}
export function explicitCoordinationName(name){
  // Some general name readers reinterpret e.g. an invalid metal carbonyl
  // as a set of C=M double bonds. Do not fall back after rejecting the
  // coordination count, metal state, donor marks or a bridging prefix.
  if(/μ[₃₄]?-/.test(name))return true;
  const s=name.replace(/\((?:0|I{1,3}|IV)\)(?:酸根离子|离子)?$/,'');
  if(s===name)return false;
  for(const [, [en,zh,anion]] of Object.entries(centres)){
    if(s.endsWith('合'+zh))return true;
    for(const key of [en,anion])if(s.endsWith(key)&&s.length>key.length){
      return /κ|carbonyl|ammine|chlorido|bromido|iodido|phosphane|aqua|hydroxido/i.test(s)||
        !!readLigands(s.slice(0,-key.length),'en');
    }
  }
  return false;
}
export function coordinationStructure(text){
  if(text.length>512)return null;
  const lang=text.includes('合')?'zh':'en',zh=lang==='zh';
  const [,shape,spin,main,end]=/^(?:(顺|反|面|经|cis|trans|fac|mer)-)?(?:([ΔΛ])-)?(.*?)(酸根离子|离子)?$/.exec(text.trim())||[];
  if(!main)return null;
  const cluster=main.includes('μ')?readCluster(main,lang):null;
  const {shell=main,n=1,shared=[]}=cluster||{};
  if((cluster&&(shape||spin))||(!cluster&&main.includes('μ')))return null;
  const spec=readShell(shell,lang);
  if(!spec)return null;
  const {metal,ox,groups,negative}=spec;
  if(cluster&&cluster.bare!==!groups.length)return null;
  if(ox===0&&(cluster||!zeroLigands(groups)))return null;
  const donors=groups.reduce((v,g)=>v+g.count*g.denticity,0)+shared.reduce((v,g)=>v+g.count*g.span,0)/n;
  const charge=n*groups.reduce((v,g)=>v+g.count*g.charge,ox)+shared.reduce((v,g)=>v+g.count*g.charge,0);
  const atoms=gs=>gs.reduce((v,g)=>v+g.count*g.pattern.atoms.length,0);
  if(!fits(metal,ox,donors,!!cluster)||n*(1+atoms(groups))+atoms(shared)>150||
     (zh?(end||'')!==(charge<0?'酸根离子':charge>0?'离子':''):!!end||negative!==(charge<0)))return null;
  const square=donors===4;
  const platinum=metal==='Pt'&&square&&groups.some(g=>g.en==='ammine'&&g.count===2)&&
    groups.some(g=>g.count===2&&['chlorido','fluorido','bromido','iodido'].includes(g.en));
  if(platinum&&!shape)return null;
  const geometry=[({顺:square?'square-cis':'oct-cis',反:square?'square-trans':'oct-trans',面:'fac',经:'mer',
    cis:square?'square-cis':'oct-cis',trans:square?'square-trans':'oct-trans',fac:'fac',mer:'mer'})[shape],
    ({Δ:'delta',Λ:'lambda'})[spin]].filter(Boolean).join('-');
  if(geometry&&(!ox||!geometryPrefix(geometry,metal,groups,donors,()=>null)))return null;
  let label=61;
  const labels=Array.from({length:n},()=>''),fragments=[];
  function attach(g,pair){
    if(/%[6-9]\d/.test(g.smiles))return false;
    let k=0;
    const s=g.smiles.replace(/:1\]/g,()=>{
      const ends=g.donors===2?[pair[k]]:pair;
      k++;
      return ']'+ends.map(i=>{
        const tag='%'+label++;
        labels[i]+=tag;
        return '->'+tag;
      }).join('');
    });
    fragments.push(s);
    return k===(g.donors||g.denticity);
  }
  for(const g of shared)for(const pair of bridgePairs(g,n))if(!attach(g,pair))return null;
  for(let i=0;i<n;i++)for(const g of groups)for(let j=0;j<g.count;j++)if(!attach(g,[i]))return null;
  if(label!==61+n*donors||labels.some(s=>s.length!==3*donors))return null;
  const centresSmiles=labels.map(s=>'['+metal+(ox?'+'+(ox>1?ox:''):'')+']'+s);
  const smiles=centresSmiles.concat(fragments).join('.');
  return {smiles,source:'coordination',chinese:zh,ambiguous:false,...(geometry?{geometry}:{})};
}

// The reference patterns localize a terminal oxo anion's negative charge on
// a donor O when possible. Exchanging two otherwise identical terminal O
// labels in the matcher is equivalent to moving the drawn π bond and charge.
// Atom identities, metal bonds, proton positions and the input graph stay intact.
function localizedOxoDonors(at, metal, donors) {
  const labels = new Set(donors);
  for (const [i, centre] of at.entries()) {
    if (!['C','N','S'].includes(centre.el)) continue;
    const free = [], coordinated = [];
    for (const {to,o} of centre.nb) {
      const oxygen = at[to];
      if (oxygen.el !== 'O' || oxygen.h || oxygen.iso || oxygen.rad ||
          oxygen.nb.some(e => e.to !== i && e.to !== metal)) continue;
      if (o === 1 && oxygen.charge === -1 && !donors.has(to)) free.push(to);
      if (o === 2 && oxygen.charge === 0 && donors.has(to)) coordinated.push(to);
    }
    for (const donor of coordinated) {
      if (!free.length) break;
      labels.delete(donor);
      labels.add(free.pop());
    }
  }
  return labels;
}

function encloseLigand(name) {
  return name.includes('(') ? '[' + name + ']' : '(' + name + ')';
}

// RDKit can see two equivalent methyl groups as different if only one has a
// drawn H (e.g. O-bound dimethyl sulfoxide). Recheck unassigned centres on
// the same heavy-atom graph with ordinary singly bonded H counted locally.
// Use only an entirely empty recheck; descriptors from a renumbered graph
// must never be attached to the original atom IDs.
export function checkCoordinationHydrogenStereo(graph, stereo, readStereo) {
  if (!stereo?.atoms.length || stereo.bonds.length ||
      stereo.atoms.some(([,label]) => !['?','(?)'].includes(label)) ||
      !graph.bonds.some(b => b.order === 9) || !graph.atoms.some(a => a.el === 'H')) return stereo;
  const atoms = [], bonds = [], index = new Map(), folded = new Set();
  for (const [i,atom] of graph.atoms.entries()) {
    if (atom.el === 'H') {
      if (atom.h || atom.iso || atom.charge || atom.rad) return stereo;
    } else {
      index.set(i,atoms.length);
      atoms.push({...atom});
    }
  }
  for (const bond of graph.bonds) {
    if (bond.stereo) return stereo;
    const a=index.get(bond.a), b=index.get(bond.b);
    if (a!=null && b!=null) bonds.push({...bond,a,b});
    else {
      if ((a==null && b==null) || bond.order!==1) return stereo;
      const h=a==null ? bond.a : bond.b;
      if (folded.has(h)) return stereo;
      folded.add(h);
      atoms[a??b].h++;
    }
  }
  if (folded.size + atoms.length !== graph.atoms.length) return stereo;
  const checked=readStereo({atoms,bonds});
  return checked && !checked.atoms.length && !checked.bonds.length ? checked : stereo;
}

// A crossed line on the delocalized C=C of a beta-diketonato chelate
// is not an independent stereodescriptor. Determine this ONLY for naming.
// Keep the authored bond and its export intact. Reject other stereo marks;
// the whole chelate must still match a supported charge and donor pattern.
export function chelateResonanceOnly(graph) {
  const crossed=graph.bonds.filter(b=>b.stereo);
  if(!crossed.length || crossed.some(b=>b.order!==2 || b.stereo!=='either') ||
     !graph.bonds.some(b=>b.order===9))return false;
  const adj=graph.atoms.map(()=>[]);
  for(const b of graph.bonds) {
    adj[b.a].push([b.b,b.order]);
    if(b.order!==9)adj[b.b].push([b.a,b.order]);
  }
  const next=(i,o,el,charge=0)=>adj[i].filter(([j,v])=>v===o && graph.atoms[j].el===el &&
    (graph.atoms[j].charge||0)===charge).map(([j])=>j);
  const enolate=(a,b)=>graph.atoms[a].el==='C' && graph.atoms[b].el==='C' &&
    next(a,1,'O',-1).some(o=>adj[o].some(([m,v])=>v===9 &&
      next(b,1,'C').some(c=>c!==a && next(c,2,'O').some(k=>adj[k].some(([j,w])=>w===9&&j===m)))));
  return crossed.every(b=>enolate(b.a,b.b)||enolate(b.b,b.a));
}

function geometryPrefix(value, metal, groups, donors, refuse) {
  if (!value) return ['',''];
  const shape = groups.map(g=>g.count).sort().join(',');
  const single = groups.every(g=>g.denticity===1);
  const square = donors===4 && ['Pt','Pd','Ni'].includes(metal) && single && shape==='2,2';
  const octa = donors===6 && single;
  const legacy=['cis','trans'].includes(value) && metal==='Pt' && square &&
    groups.some(g=>g.en==='ammine') && groups.some(g=>['fluorido','chlorido','bromido','iodido'].includes(g.en));
  if (legacy || (square && ['square-cis','square-trans'].includes(value)) ||
      (octa && shape==='2,4' && ['oct-cis','oct-trans'].includes(value))) {
    const tag=value.split('-').at(-1);
    return [tag+'-',tag==='cis'?'顺-':'反-'];
  }
  const cnTris=donors===6&&shape==='3'&&groups[0].denticity===2&&groups[0].asymmetric;
  if(cnTris && /^(fac|mer)-(delta|lambda)$/.test(value)) {
    const [face,chiral]=value.split('-'), twist=chiral==='delta'?'Δ-':'Λ-';
    return [face+'-'+twist, (face==='fac'?'面-':'经-')+twist];
  }
  if ((value==='fac' || value==='mer') && ((octa && shape==='3,3')||cnTris))
    return [value+'-',value==='fac'?'面-':'经-'];
  if (['delta','lambda'].includes(value) && donors===6 && shape==='3' && groups[0].denticity===2) {
    const mark=value==='delta'?'Δ-':'Λ-';
    return [mark,mark];
  }
  refuse('几何声明与金属、配位数、齿数或配体计量不相符');
}

function formatGroups(groups) {
  const compare=(a,b)=>a<b?-1:a>b?1:0;
  // Ignore leading numerical and element locants, including N,N- in DMF.
  // Keep a ligand's own multiplicative prefix (e.g. dimethyl), IR-9.2.
  const alpha=name=>name.replace(/^(?:[\d,′″‴:(-]|[HNOPS][⁰¹²³⁴⁵⁶⁷⁸⁹′″‴]*(?=[,-]))+/,'').toLowerCase();
  const listEn=groups.sort((a,b)=>compare(alpha(a.en),alpha(b.en))||compare(a.en,b.en)).map(g=>ligandWord(g,'en')).join('');
  const listZh=groups.sort((a,b)=>compare(a.order,b.order)||compare(a.en,b.en)).map(g=>ligandWord(g,'zh')).join('·');
  return {listEn,listZh};
}
function matchTerminal(at,ids,labels){
  const key=signature(ids.map(i=>at[i]),(_,j)=>labels.has(ids[j]));
  return ligandIndex.get(key)?.find(l=>matchesPattern(at,ids,l.pattern,labels));
}
function oddElectron(metal) {
  return metal.rad===1 && ({
    Cu:2,Co:2,Fe:3,Cr:3,Mn:2,Ru:3,Os:3,Ce:3,Nd:3,Sm:3,Gd:3,Dy:3,Er:3,Yb:3,
  })[metal.el]===metal.charge;
}
function describeCluster(graph,metals,refuse){
  const {at}=graph,n=metals.length,m=at[metals[0]];
  if(n>4||metals.some(i=>at[i].el!==m.el||at[i].charge!==m.charge)||!m.charge)
    refuse('当前支持有明确氧化态的同种等价双核、三核和四核配合物');
  // Resonance-localized carboxylates can make the four Zn atoms in
  // Zn4O(O2CR)6 appear to be unassigned stereocentres. Accept that
  // case only after the full equivalent bridge network has matched.
  const zinc=n===4&&m.el==='Zn'&&graph.metalCandidates?.every(i=>metals.includes(i));
  if(graph.squarePlanar||(graph.units&&!zinc)||graph.unknownStereo||
    at.some((a,i)=>a.iso||Object.keys(a.hiso).length||(a.rad&&!(metals.includes(i)&&oddElectron(a)))))
    refuse('多核配合物含尚不能完整表达的构型、核素或自由基标记');
  for(const i of metals) {
    const a=at[i];
    if(a.h||a.nb.some(e=>e.o!==9||e.donates||metals.includes(e.to))||!fits(a.el,a.charge,a.nb.length,true))
      refuse('请核对每个金属的电荷、配位数和配位键方向');
  }
  const {shared,groups}=identifyBridges(at,metals,matchTerminal,refuse);
  if(graph.units&&(!shared.some(g=>g.en==='oxido'&&g.span===4&&g.count===1)||
    !shared.some(g=>g.span===2&&g.count===6&&/ato-κO:κO′$/.test(g.en))||groups.length))
    refuse('配位中心的构型未指定');
  const [en,zh,anion]=centres[m.el],ox='('+roman[m.charge]+')',charge=at.reduce((s,a)=>s+a.charge,0);
  const {listEn,listZh}=formatGroups(groups);
  return {en:clusterWords(shared,n,'en',listEn+(charge<0?anion:en)+ox,!groups.length),
    zh:clusterWords(shared,n,'zh',listZh+'合'+zh+ox,!groups.length)+(charge<0?'酸':''),
    charge,bridged:true,inorganic:true,dativeComplex:true,shared,metals};
}

export function dativeComplex(graph, refuse) {
  const {at} = graph;
  if (!at.some(a=>a.nb.some(e=>e.o===9))) return null;
  const metals=at.map((a,i)=>Object.hasOwn(centres,a.el)?i:-1).filter(i=>i>=0);
  if(metals.length>1)return describeCluster(graph,metals,refuse);
  if(!metals.length){
    const complex=bismuthHalide(graph,refuse);
    if(complex)return complex;
    refuse('未找到支持的金属中心');
  }
  const m=metals[0], metal=at[m], [en,zh,anion]=centres[metal.el];
  const donors=new Set(metal.nb.map(e=>e.to));
  if(metal.h || !fits(metal.el,metal.charge,donors.size,false) || metal.nb.some(e=>e.o!==9 || e.donates))
    refuse('需要显式从给体指向金属的配位键，以及相符的金属电荷和配位数');
  // RDKit encodes one metal-localised electron on importing these odd-d
  // ions. An additive composition name is independent of spin coupling.
  // Keep the original atom and its marker untouched in files and identities.
  const oddMetalElectron=oddElectron(metal);
  // A single potential, unassigned tetrahedral centre returned for Pt(II)
  // or Pd(II) is not a carbon stereocentre. Allow a compositional name for
  // the two chelates only; no square-planar configuration is inferred.
  const planarCandidate=graph.units===1 && graph.soleUnassigned===m && metal.charge===2 &&
    ['Pt','Pd'].includes(metal.el) && donors.size===4;
  if((graph.units && !planarCandidate) || graph.unknownStereo || at.some((a,i)=>a.iso || (a.rad && !(i===m && oddMetalElectron)) || Object.keys(a.hiso).length))
    refuse('暂不支持该配合物的原子立体、核素或自由基标记');
  const matchDonors=localizedOxoDonors(at,m,donors);
  const seen=new Set([m]), grouped=new Map();
  for(const start of donors) {
    if(seen.has(start)) continue;
    const ids=[start]; seen.add(start);
    for(let t=0;t<ids.length;t++) for(const e of at[ids[t]].nb) {
      if(e.to===m) continue;
      if(e.o===9) refuse('配体中有其他配位键');
      if(!seen.has(e.to)){seen.add(e.to);ids.push(e.to);}
    }
    const lig=matchTerminal(at,ids,matchDonors);
    if(!lig) refuse('配体的连接、齿数、给体、氢数或电荷不在当前支持范围');
    const group=grouped.get(lig.en);
    if(group) group.count++;
    else grouped.set(lig.en,{...lig,count:1,denticity:ids.filter(i=>donors.has(i)).length});
  }
  if(seen.size!==at.length) refuse('配位结构包含未连接到金属的原子');
  const groups=[...grouped.values()];
  if(!metal.charge&&(graph.squarePlanar||!zeroLigands(groups)))
    refuse('零价金属配合物需要完整的羰基或中性膦类配体');
  if(planarCandidate && !groups.every(g=>g.denticity===2))
    refuse('暂不支持该配合物的原子立体、核素或自由基标记');
  // Keep the established explicit-geometry contract for cisplatin analogues.
  if(metal.el==='Pt' && donors.size===4 && !graph.squarePlanar && grouped.get('ammine')?.count===2 &&
      groups.some(g=>g.count===2 && ['chlorido','fluorido','bromido','iodido'].includes(g.en)))
    refuse('请在记录中明确填写 cis 或 trans');
  const [eng,zhg]=geometryPrefix(graph.squarePlanar,metal.el,groups,donors.size,refuse);
  const {listEn,listZh}=formatGroups(groups);
  const charge=at.reduce((s,a)=>s+a.charge,0), ox='('+roman[metal.charge]+')';
  return {en:eng+listEn+(charge<0?anion:en)+ox,zh:zhg+listZh+'合'+zh+ox+(charge<0?'酸':''),
    charge,inorganic:true,dativeComplex:true,cyanidometalate:charge<0 && groups.length===1 && groups[0].en==='cyanido'};
}
