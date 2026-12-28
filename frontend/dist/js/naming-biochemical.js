// Optional retained names. Candidate structures are assembled from the named
// residues or the Fischer configuration, then checked against the complete
// isomeric structure from the drawing. A substructure hit alone never names it.
import { rdkit, canonicalSmiles as canonical, withMol } from './rdkit.js';
import { symbolOf } from './elements.js';
import { naturalName } from './naming-natural.js';
import { alkaloidName } from './naming-alkaloids.js';
import { terpeneName } from './naming-terpenes.js';
import { steroidName } from './naming-steroids.js';
import { lipidName } from './naming-lipids.js';
import { extendedSugar } from './naming-carbohydrates.js';
import { nucleosideName, nucleotideSaltName } from './naming-nucleosides.js';

const residues = [
  ['glycine', '甘氨酸', ''], ['alanine', '丙氨酸', 'C'],
  ['valine', '缬氨酸', 'C(C)C'], ['leucine', '亮氨酸', 'CC(C)C'],
  ['isoleucine', '异亮氨酸', '[C@@H](C)CC'], ['serine', '丝氨酸', 'CO'],
  ['threonine', '苏氨酸', '[C@H](O)C'], ['cysteine', '半胱氨酸', 'CS', 'cysteinyl'],
  ['methionine', '甲硫氨酸', 'CCSC'], ['phenylalanine', '苯丙氨酸', 'Cc1ccccc1'],
  ['tyrosine', '酪氨酸', 'Cc1ccc(O)cc1'], ['tryptophan', '色氨酸', 'Cc1c[nH]c2ccccc12', 'tryptophyl'],
  ['proline', '脯氨酸', 'CCC1'],
  ['asparagine', '门冬酰胺', 'CC(=O)N', 'asparaginyl'],
  ['glutamine', '谷氨酰胺', 'CCC(=O)N', 'glutaminyl'],
  ['lysine', '赖氨酸', 'CCCCN'], ['arginine', '精氨酸', 'CCCNC(=N)N'],
  ['histidine', '组氨酸', 'Cc1c[nH]cn1'], // 1H-imidazol-4-yl form (3AA table 1)
  ['aspartic acid', '门冬氨酸', 'CC(=O)O', 'aspartyl'],
  ['glutamic acid', '谷氨酸', 'CCC(=O)O', 'glutamyl'],
  ['ornithine','鸟氨酸','CCCN'], ['citrulline','瓜氨酸','CCCNC(=O)N'],
  ['homoserine','高丝氨酸','CCO'], ['homocysteine','高半胱氨酸','CCS','homocysteinyl'],
  ['selenocysteine','硒代半胱氨酸','C[SeH]','selenocysteinyl'],
  ['selenomethionine','硒代甲硫氨酸','CC[Se]C'],
  ['norvaline','正缬氨酸','CCC'], ['norleucine','正亮氨酸','CCCC'],
].map(([name, zh, side, yl]) => ({ name, zh, side, yl: yl || name.replace(/ine$/, 'yl') }));

// CCS 2017 table 8-1 and §8.5.3.3. The default L applies within a
// peptide, never to a free amino acid or an unassigned stereocentre.
// Keep the series for rare, allo- and side-chain modified residues.
const conventionalResidues=new Set(residues.slice(0,20).map(r=>r.name));
conventionalResidues.add('selenocysteine'); // table 8-1 continues on p. 413
const defaultL=(r,s)=>s==='L' && !r.modEn && conventionalResidues.has(r.name);
const sideGroups = [
  ['acetyl','乙酰','C(C)=O'], ['(tert-butoxycarbonyl)','(叔丁氧羰基)','C(=O)OC(C)(C)C'],
  ['(benzyloxycarbonyl)','(苄氧羰基)','C(=O)OCc1ccccc1'],
  ['[(9H-fluoren-9-yl)methoxycarbonyl]','[(9H-芴-9-基)甲氧羰基]','C(=O)OCC1c2ccccc2-c2ccccc21'],
];
for (const [en, zh, branch] of sideGroups) {
  residues.push({name:'lysine',zh:'赖氨酸',yl:'lysyl',side:'CCCCN'+branch, modEn:'N⁶-'+en,modZh:'N⁶-'+zh});
}
for (const [base,side] of [['serine','COP(=O)(O)O'],['threonine','[C@H](OP(=O)(O)O)C'],['tyrosine','Cc1ccc(OP(=O)(O)O)cc1']]) {
  residues.push({...residues.find(r=>r.name===base),side,modEn:'O-phospho',modZh:'O-磷酸'});
}
for (const [base,atom,stem] of [
  ['serine','O','CO*'],['threonine','O','[C@H](O*)C'],['tyrosine','O','Cc1ccc(O*)cc1'],
  ['cysteine','S','CS*'],
]) {
  for (const [en,zh,branch] of [
    ['methyl','甲基','C'],['ethyl','乙基','CC'],['benzyl','苄基','Cc2ccccc2'],
    ['tert-butyl','叔丁基','C(C)(C)C'],['acetyl','乙酰','C(=O)C'],
  ]) {
    residues.push({...residues.find(r=>r.name===base),side:stem.replace('*',branch),
      modEn:atom+'-'+en,modZh:atom+'-'+zh});
  }
}
for (const [side,modEn,modZh] of [
  ['CCCCNC','N⁶-methyl','N⁶-甲基'],['CCCCN(C)C','N⁶,N⁶-dimethyl','N⁶,N⁶-二甲基'],
  ['CCCCNCC','N⁶-ethyl','N⁶-乙基'],['CCCCNC=O','N⁶-formyl','N⁶-甲酰'],
]) residues.push({...residues.find(r=>r.name==='lysine'),side,modEn,modZh});
// Substitution sites belong to the residue. A protecting group on a side
// chain must not be rendered as a cap on the first amino nitrogen.
for (const [arm,en,zh] of [
  ['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘'],
  ['C','methyl','甲基'],['C#N','cyano','氰基'],['C(F)(F)F','(trifluoromethyl)','(三氟甲基)'],
  ['N','amino','氨基'],['[N+](=O)[O-]','nitro','硝基']
]) {
  for (const [p,ring] of [[2,'Cc1c(*)cccc1'],[3,'Cc1cc(*)ccc1'],[4,'Cc1ccc(*)cc1']])
    residues.push({...residues.find(r=>r.name==='phenylalanine'),side:ring.replace('*',arm),
      modEn:p+'-'+en,modZh:p+'-'+zh});
  if (!['F','Cl','Br','I'].includes(arm)) continue;
  for (const [loc,ring] of [['3','Cc1cc(*)c(O)cc1'],['3,5','Cc1cc(*)c(O)c(*)c1']])
    residues.push({...residues.find(r=>r.name==='tyrosine'),side:ring.replaceAll('*',arm),
      modEn:loc+'-'+(loc==='3'?'':'di')+en,modZh:loc+'-'+(loc==='3'?'':'二')+zh});
}
for (const [base,atom,stem] of [
  ['serine','O','CO*'],['threonine','O','[C@H](O*)C'],['tyrosine','O','Cc1ccc(O*)cc1'],['cysteine','S','CS*']
]) for (const [en,zh,arm] of [
  ['allyl','烯丙基','CC=C'],['(prop-2-yn-1-yl)','(丙-2-炔-1-基)','CC#C'],
  ['benzoyl','苯甲酰','C(=O)c2ccccc2'],['(4-methoxybenzyl)','(4-甲氧基苄基)','Cc2ccc(OC)cc2'],
  ['(4-methylbenzyl)','(4-甲基苄基)','Cc2ccc(C)cc2']
]) residues.push({...residues.find(r=>r.name===base),side:stem.replace('*',arm),
  modEn:atom+'-'+en,modZh:atom+'-'+zh});
const gammaGlu={...residues.find(r=>r.name==='glutamic acid'), gamma:true};
residues.push(gammaGlu);
const allo = r => {
  if(!['isoleucine','threonine'].includes(r.name)||r.modEn) return null;
  return {...r, name:'allo'+r.name, zh:'别'+r.zh, yl:'allo'+r.yl,
    side:r.side.replace(/@@?/g,m=>m==='@'?'@@':'@')};
};

function residueSmiles(r, series) {
  if(r.body) return r.body;
  if(r.gamma) return 'N'+(series==='L'?'[C@H]':'[C@@H]')+'(C(=O)O)CCC(=O)';
  const n = r.name === 'proline' ? 'N1' : 'N';
  if (!r.side) return 'NCC(=O)';
  const side = series === 'D' ? r.side.replace(/@@?/g, m => m === '@' ? '@@' : '@') : r.side;
  return n + (series === 'L' ? '[C@@H]' : '[C@H]') + '(' + side + ')C(=O)';
}

// Only free, unmodified amino acids use this index. Keep peptides and
// modified termini in the full residue reader below (CCS 2017 §8.5).
let freeParents;
export function freeAminoParent(word) {
  if(!freeParents){
    freeParents=new Map();
    for(const unit of residues){
      if(unit.gamma||unit.modEn||unit.modZh)continue;
      for(const r of [unit,allo(unit)].filter(Boolean)){
        const forms={L:residueSmiles(r,'L')+'O',D:residueSmiles(r,'D')+'O'};
        freeParents.set(r.name,forms);
        freeParents.set(r.zh,forms);
      }
    }
  }
  const key=word.toLowerCase().replace(/^allo-/,'allo').replace(/^天冬/,'门冬')
    .replace(/^蛋氨酸$/,'甲硫氨酸').replace(/^硒半胱氨酸$/,'硒代半胱氨酸');
  return freeParents.get(key);
}

function orderedNeighbours(g) {
  const order=g.atoms.map(()=>[]);
  for(const {atoms:[a,b]} of g.bonds) { order[a].push(b); order[b].push(a); }
  return order;
}

const centreCache=new Map();
function matchesCentres(unit, series, mapping, atoms, neighbours) {
  const smiles=residueSmiles(unit,series);
  if(!centreCache.has(smiles)) {
    const mol=rdkit().get_mol(smiles);
    if(!mol) return false;
    try {
      const g=JSON.parse(mol.get_json()).molecules[0],order=orderedNeighbours(g);
      centreCache.set(smiles,g.atoms.flatMap((a,i)=>['cw','ccw'].includes(a.stereo)
        ? [{i,stereo:a.stereo,order:order[i]}] : []));
    } finally {mol.delete();}
  }
  // A centre's cw/ccw flag is relative to its original incident bond order.
  // Only compare after applying the source-to-target atom mapping.
  return centreCache.get(smiles).every(c=>{
    const id=mapping[c.i],stereo=atoms[id].stereo;
    if(!['cw','ccw'].includes(stereo)) return false;
    const actual=neighbours[id],positions=c.order.map(j=>actual.indexOf(mapping[j]));
    if(actual.length!==positions.length || positions.includes(-1)) return false;
    let odd=false;
    for(let i=0;i<positions.length;i++) for(let j=0;j<i;j++) if(positions[j]>positions[i]) odd=!odd;
    return (stereo!==c.stereo)===odd;
  });
}

function residueSequence(mol) {
  const cores = new Map();
  for (const r of residues.concat(otherUnits)) {
    const pattern = residueSmiles(r, 'L').replace(/\[C@@?H\]/g, 'C')+(r.gamma?'NCC=O':'');
    const query = rdkit().get_qmol(pattern);
    if (!query) return null;
    let matches;
    try { matches = JSON.parse(mol.get_substruct_matches(query)); } finally { query.delete(); }
    for (const hit of Array.isArray(matches) ? matches : []) {
      const atoms=r.gamma?hit.atoms.slice(0,-4):hit.atoms;
      const n = atoms[0], alpha = atoms[1], carbonyl = atoms.at(-2);
      const prior = cores.get(alpha);
      if (!prior || atoms.length > prior.count || (r.gamma && atoms.length===prior.count))
        cores.set(alpha, { r, n, carbonyl, count: atoms.length, atoms });
    }
  }
  const units = [...cores.values()];
  if (!units.length || units.length > 16) return null;
  const g=JSON.parse(mol.get_json()).molecules[0], bonds=g.bonds, neighbours=orderedNeighbours(g);
  for(const u of units) {
    u.choices=[];
    for(const r of [u.r,allo(u.r)].filter(Boolean)) for(const s of r.side?['L','D']:['']) {
      if(matchesCentres(r,s,u.atoms,g.atoms,neighbours)) u.choices.push({r,s});
    }
    if(!u.choices.length) return null;
  }
  const linked = (a, b) => bonds.some(({ atoms, bo }) => (bo || 1) === 1 && atoms.includes(a) && atoms.includes(b));
  const starts = units.filter(u => !units.some(v => linked(v.carbonyl, u.n)));
  const cyclic = !starts.length && units.length>=2 && units.length<=12 && units.every(u=>!u.r.gamma);
  if (!cyclic && (starts.length !== 1 || units.some(u=>u.r.body&&u.r.yl.includes('benzoyl')))) return null;
  const sequence = [cyclic ? units[0] : starts[0]];
  while (sequence.length < units.length) {
    const next = units.filter(v => !sequence.includes(v) && linked(sequence.at(-1).carbonyl, v.n));
    if (next.length !== 1) return null;
    sequence.push(next[0]);
  }
  if (cyclic) {
    if (!linked(sequence.at(-1).carbonyl,sequence[0].n)) return null;
    sequence.cyclic=true;
  }
  return sequence;
}

const nTermini = [
  { smiles: '', count: 0, en: '', zh: '' },
  { smiles: 'CC(=O)', count: 3, en: 'acetyl', zh: '乙酰' },
  { smiles:'C=CCOC(=O)',count:6,en:'(allyloxycarbonyl)',zh:'(烯丙氧羰基)' },
  { smiles:'C#CCOC(=O)',count:6,en:'[(prop-2-yn-1-yloxy)carbonyl]',zh:'[(丙-2-炔-1-基氧基)羰基]' },
  { smiles:'ClCC(=O)',count:4,en:'(chloroacetyl)',zh:'(氯乙酰)' },
  { smiles:'BrCC(=O)',count:4,en:'(bromoacetyl)',zh:'(溴乙酰)' },
  { smiles:'CS(=O)(=O)',count:4,en:'(methanesulfonyl)',zh:'(甲磺酰)' },
  { smiles:'Cc1ccc(cc1)S(=O)(=O)',count:10,en:'(4-methylbenzenesulfonyl)',zh:'(4-甲基苯磺酰)' },
  { smiles:'O=C', count:2, en:'formyl', zh:'甲酰' },
  { smiles:'CCC(=O)', count:4, en:'propanoyl', zh:'丙酰' },
  { smiles:'CCCC(=O)', count:5, en:'butanoyl', zh:'丁酰' },
  { smiles:'O=C(c1ccccc1)', count:8, en:'benzoyl', zh:'苯甲酰' },
  { smiles:'O=C(C(F)(F)F)', count:6, en:'(trifluoroacetyl)', zh:'(三氟乙酰)' },
  { smiles: 'CC(C)(C)OC(=O)', count: 7, en: '(tert-butoxycarbonyl)', zh: '(叔丁氧羰基)' },
  { smiles:'c1ccccc1COC(=O)', count:10,en:'(benzyloxycarbonyl)',zh:'(苄氧羰基)' },
  { smiles:'O=C(OCC1c2ccccc2-c2ccccc21)', count:17,en:'[(9H-fluoren-9-yl)methoxycarbonyl]',zh:'[(9H-芴-9-基)甲氧羰基]' },
];
const cTermini = [
  { smiles: 'O', count: 1 }, { smiles: 'N', count: 1 },
  { smiles: 'OC', count: 2, en: 'methyl', zh: '甲' },
  { smiles: 'OCC', count: 3, en: 'ethyl', zh: '乙' },
  { smiles:'OCCC', count:4, en:'propyl', zh:'丙' },
  { smiles:'OC(C)C', count:4, en:'propan-2-yl', zh:'异丙' },
  { smiles:'OCCCC', count:5, en:'butyl', zh:'丁' },
  { smiles:'Oc1ccccc1', count:7, en:'phenyl', zh:'苯' },
  { smiles:'OC(C)(C)C',count:5,en:'tert-butyl',zh:'叔丁' },
  { smiles:'OCc1ccccc1',count:8,en:'benzyl',zh:'苄' },
  { smiles:'OCC=C',count:4,en:'allyl',zh:'烯丙' },
  { smiles:'OCC#C',count:4,en:'prop-2-yn-1-yl',zh:'丙-2-炔-1-基' },
  { smiles:'OCc1ccc(OC)cc1',count:10,en:'4-methoxybenzyl',zh:'4-甲氧基苄' },
  { smiles:'NC',count:2,amide:true,en:'N¹-methyl',zh:'N¹-甲基' },
  { smiles:'NCC',count:3,amide:true,en:'N¹-ethyl',zh:'N¹-乙基' },
  { smiles:'N(C)C',count:3,amide:true,en:'N¹,N¹-dimethyl',zh:'N¹,N¹-二甲基' },
  { smiles:'NCc1ccccc1',count:8,amide:true,en:'N¹-benzyl',zh:'N¹-苄基' },
];

// CCS 2017 §8.5.1.2–3 and 3AA-3.2. A single modified amino acid
// retains the parent relationship of its centres. Build both complete
// graphs before interpreting D/L, R/S or enhanced stereochemistry.
// Peptides and multiply basic/acidic salts have separate readers.
const esterAlkyls=[...cTermini.filter(t=>t.en&&!t.amide),
  {en:'isopropyl',zh:'异丙',smiles:'OC(C)C'},{en:'isobutyl',zh:'异丁',smiles:'OCC(C)C'},
  {en:'pentyl',zh:'戊',smiles:'OCCCCC'},{en:'hexyl',zh:'己',smiles:'OCCCCCC'},
  {en:'cyclohexyl',zh:'环己',smiles:'OC1CCCCC1'}];
const monoSalts=[['lithium','锂','[Li+]'],['sodium','钠','[Na+]'],['potassium','钾','[K+]'],
  ['rubidium','铷','[Rb+]'],['caesium','铯','[Cs+]'],['cesium','铯','[Cs+]'],['ammonium','铵','[NH4+]']];
let derivativeEnds;
function derivativeLexicon(){
  if(derivativeEnds)return derivativeEnds;
  const entries=new Map();
  const add=(r,word,kind,tail='')=>entries.set(word,{r,word,kind,tail});
  for(const base of residues){
    if(base.gamma||base.modEn)continue;
    if(base.name.endsWith(' acid')){
      const pos=base.name==='aspartic acid'?4:5;
      const parent=base.name.replace(/ic acid$/,'ate');
      // A monoester needs the carboxyl locant. Printed short names
      // on CCS p. 414 imply the remaining acid; also accept explicit H.
      add(base,parent,'diacid');
      for(const i of [1,pos]){
        const side=i===pos;
        const acid=end=>side?{...base,side:base.side.slice(0,-1)+end}:base;
        for(const t of esterAlkyls)for(const affix of ['','基'])
          add(acid(t.smiles),base.zh+i+'-'+t.zh+affix+'酯','ester',side?'O':t.smiles);
        const amide=acid('N');
        for(const word of [base.zh+i+'-酰胺',base.name.replace(/ acid$/,' ')+i+'-amide',
            base.name+' '+i+'-amide',...(side?[]:[pos===4?'isoasparagine':'isoglutamine'])])
          add(amide,word,'monoamide',side?'O':'N');
      }
      continue;
    }
    for(const r of [base,allo(base)].filter(Boolean)){
      const stem=r.name.replace(/e$/,'');
      for(const word of [r.name,r.zh])add(r,word,'acid');
      for(const word of [stem+'amide',r.name+' amide',r.zh.replace(/酸$/,'')+'酰胺'])add(r,word,'amide');
      for(const word of [stem+'anilide',r.name+' anilide',r.zh.replace(/酸$/,'')+'酰苯胺'])add(r,word,'monoamide','Nc1ccccc1');
      for(const word of [r.name+' hydrazide',r.zh.replace(/酸$/,'')+'酰肼'])add(r,word,'monoamide','NN');
      for(const word of [stem+'ium',r.name+' cation',r.name+' monocation',r.zh+'正离子'])add(r,word,'cation');
      for(const word of [r.name+' zwitterion',r.zh+'两性离子'])add(r,word,'zwit');
      add(r,stem+'ate','ate');
      for(const word of [r.zh+'根',r.name+' anion'])add(r,word,'anion');
      for(const [name,sym,s]of monoSalts)for(const word of [r.zh+sym,r.name+' '+name+' salt',r.name+' '+name])add(r,word,'salt',s);
      for(const t of esterAlkyls)for(const word of [r.zh+t.zh+'酯',r.zh+t.zh+'基酯',r.name+' '+t.en+' ester'])
        add(r,word,'ester',t.smiles);
    }
  }
  // Longest suffix first, so leucine never consumes isoleucine.
  derivativeEnds=[...entries.values()].sort((a,b)=>b.word.length-a.word.length);
  return derivativeEnds;
}

export function functionalAminoParent(word){
  let salt='',text=word.toLowerCase().replace(/allo-(?=threonin|isoleucin)/g,'allo')
    .replace(/蛋氨酸/g,'甲硫氨酸').replace(/硒半胱氨/g,'硒代半胱氨').replace(/天冬/g,'门冬')
    .replace(/(门冬氨酸|谷氨酸)\s+(?=[145]-)/g,'$1')
    .replace(/^(氯|溴|碘)化(.+正离子)$/,(_,a,b)=>b+' '+({氯:'chloride',溴:'bromide',碘:'iodide'}[a]))
    .replace(/ium\(1\+\)(?= |$)/,'ium')
    .replace(/\s+/g,' ').replace(/n(?:\^?2|²|α)-/g,'n²-').replace(/n\^?1(?=[,-])/g,'n¹');
  // A salt suffix has to match the entire final component. In
  // particular "nitrate" is not a licence to esterify a side-chain OH.
  text=text.replace(/,(?=(?:(?:mono|di)?hydro(?:chloride|bromide|iodide)|hcl|hbr|hi)$)/,' ')
    .replace(/ (\w+)ester(?=$|[ ,])/,' $1 ester')
    .replace(/(^|[ -])(?:n,([os])|([os]),n)-(?:di(acetyl|methyl|ethyl|benzyl)|二(乙酰基?|甲基|乙基|苄基))/,
      (_,sep,b,c,eng,zh)=>sep+'n-'+(eng||zh)+'-'+(b||c)+'-'+(eng||zh))
    .replace(/(^|[ -])n-propionyl/,'$1n-propanoyl')
    .replace(/(^|[ -])n-trifluoroacetyl/,'$1n-(trifluoroacetyl)')
    .replace(/(^|[ -])(?:\(tert-butyl\)|t-butyl)(?= )/,'$1tert-butyl')
    .replace(/(?:,? |[.·⋅])(?:hcl|hydrogen chloride)(?=$| \(1:1\)$)/,' hydrochloride')
    .replace(/(?:,? |[.·⋅])(?:hbr|hydrogen bromide)(?=$| \(1:1\)$)/,' hydrobromide')
    .replace(/(?:,? |[.·⋅])(?:hi|hydrogen iodide)(?=$| \(1:1\)$)/,' hydroiodide')
    .replace(/,?( (?:mono)?hydro(?:chloride|bromide|iodide))(?: \(1:1\))?$/,'$1');
  const acid=/( (?:mono|di)?hydro(chloride|bromide|iodide)|[单二]?(盐酸|氢溴酸|氢碘酸)盐)$/.exec(text);
  const twice=acid&&/^(?: di|二)/.test(acid[0]);
  if(acid){
    salt=/brom|溴/.test(acid[0])?'[Br-]':/iod|碘/.test(acid[0])?'[I-]':'[Cl-]';
    text=text.slice(0,acid.index);
  }
  const counter=/ (chloride|bromide|iodide|nitrate)$/.exec(text);
  if(counter&&!acid){
    salt={chloride:'[Cl-]',bromide:'[Br-]',iodide:'[I-]',nitrate:'[O-][N+](=O)[O-]'}[counter[1]];
    text=text.slice(0,counter.index);
  }
  const entry=derivativeLexicon().find(x=>text.endsWith(x.word));
  if(!entry)return;
  const {r,kind,tail}=entry;
  if(counter&&kind!=='cation'||acid&&['salt','anion','cation','zwit'].includes(kind))return null;
  let rest=text.slice(0,-entry.word.length)
    .replace(/([)\]}]),?(?=[(\[{][αβ\d])/g,'$1-');
  const parent=r.name.replace(/^allo/,'');
  const multi=parent==='isoleucine'||parent==='threonine';
  const prefix=[],caps=[],occupied=new Set();
  let end=kind==='ester'||kind==='monoamide'?tail:kind==='amide'?'N':kind==='anion'||kind==='salt'||kind==='zwit'?'[O-]':'O';
  let unit=r,cap='',amine='',dialkyl=false,amide='',metal=kind==='salt'?tail:'',matched=false;
  // Only consume complete terminal modifiers. Never discard an
  // unknown substituent, a peptide residue, a locant or a counterion.
  if(kind==='diacid'){
    const pos=r.name==='aspartic acid'?4:5;
    for(const t of esterAlkyls)for(const i of [1,pos]){
      const key=i+'-'+t.en+' ',site=i===1?'ester':'other';
      caps.push([key,site,t.smiles],[key+(i===1?pos:1)+'-hydrogen ',site,t.smiles]);
    }
  }
  if(kind==='ate'){
    for(const t of esterAlkyls){
      caps.push([t.en+' ','ester',t.smiles]);
      if(['propyl','butyl','pentyl','hexyl'].includes(t.en)&&/^n-(?:propyl|butyl|pentyl|hexyl) /.test(rest))
        caps.push(['n-'+t.en+' ','ester',t.smiles]);
    }
    for(const [a,,s]of monoSalts)caps.push([a+' ','metal',s]);
  }
  if(kind==='amide')for(const t of cTermini.filter(t=>t.amide))
    for(const key of [t.en,t.zh])caps.push([key.toLowerCase(),'amide',t.smiles]);
  const numbered=/[Nn]/.test(r.side)&&r.name!=='tryptophan'||kind==='amide'||kind==='monoamide';
  const sites=numbered?['n²-']:['n-','n²-'];
  if(r.name==='proline')sites.splice(0,sites.length,'n-','n¹-');
  for(const n of nTermini.slice(1))for(const loc of sites)
    for(const key of [n.en,n.zh,...(n.zh.endsWith('酰')?[n.zh+'基']:[])])
      caps.push([loc+key.toLowerCase(),'acyl',n.smiles]);
  if(!numbered)for(const [short,en]of [['boc','(tert-butoxycarbonyl)'],['cbz','(benzyloxycarbonyl)'],['fmoc','[(9H-fluoren-9-yl)methoxycarbonyl]']]){
    const n=nTermini.find(x=>x.en===en);
    for(const key of [short,'n-'+short,'n-'+en.slice(1,-1).toLowerCase()])caps.push([key,'acyl',n.smiles]);
  }
  for(const loc of sites)for(const t of esterAlkyls)
    for(const key of [t.en,t.zh+'基'])caps.push([loc+key,'alkyl',t.smiles.slice(1)]);
  if(!numbered&&r.name!=='proline')for(const t of esterAlkyls){
    if(!['methyl','ethyl','benzyl','propyl','butyl'].includes(t.en))continue;
    caps.push(['n,n-di'+t.en,'double',t.smiles.slice(1)],['n,n-二'+t.zh+'基','double',t.smiles.slice(1)]);
  }
  for(const other of residues){
    if(other.name!==parent||!other.modEn||!/^[OS]-/.test(other.modEn))continue;
    for(const key of [other.modEn,other.modZh,...(other.modZh.endsWith('酰')?[other.modZh+'基']:[])])
      caps.push([key.toLowerCase(),'side',other]);
  }
  caps.sort((a,b)=>b[0].length-a[0].length);
  while(rest){
    const hit=caps.find(([label])=>rest.startsWith(label));
    if(hit){
      const [label,type,data]=hit;
      if(type==='ester'||type==='metal'||type==='other'){
        if(kind==='diacid'){
          if(occupied.has(type)||label.includes('-hydrogen ')&&matched)return null;
          occupied.add(type);
          if(label.includes('-hydrogen '))occupied.add(type==='ester'?'other':'ester');
        }else if(matched)return null;
        matched=true;
        if(type==='ester')end=data;
        else if(type==='other')unit={...r,side:r.side.slice(0,-1)+data};
        else metal=data;
      }else if(type==='side'){
        if(unit!==r)return null;
        unit=!r.name.startsWith('allo')?data:{...data,side:data.side.replace(/@@?/g,m=>m==='@'?'@@':'@')};
      }else if(type==='amide'){
        if(amide)return null;
        amide=data;
      }else{
        if(dialkyl||(cap||amine)&&(r.name==='proline'||type==='double'))return null;
        if(type==='acyl'){
          if(cap)return null;
          cap=data;
        }else{
          if(amine)return null;
          amine=data;dialkyl=type==='double';
        }
      }
      rest=rest.slice(label.length).replace(/^[- ]/,'');
      continue;
    }
    const mark=/^(?:rac|abs|rel|d[,/-]?l|[dlξ]|[(\[{][\dαβrsldξ+\-*/, ±]+[)\]}]|(?:\d+|[αβ])?[rs]{1,2}(?:,(?:\d+|[αβ])?[rs]{1,2})*)(?:[ -]|$)/.exec(rest);
    if(!mark){
      // Retained two-centre parents in single derivatives cannot be
      // passed to a reader which inverts just the alpha carbon.
      if(multi&&!/(?:glyc|alan|val|leuc|tryptoph|prol|ser|threon|aspart|glutam|lys|phenylalan|methion|cystein|tyros|histid|argin|asparagin|glutamin|norval|ornith|selenomethion)yl|(?:氨|酰胺|胱|硫|赖|脯|丙)酰/i.test(rest)&&
          !/^\[\d+(?:h|c|n|o)/.test(rest))return null;
      return;
    }
    prefix.push(mark[0].replace(/[- ]$/,'').replace(/^d[,/-]l$/,'dl').replace(/^\(±\)$/,'rac'));
    rest=rest.slice(mark[0].length);
  }
  if(kind==='diacid'&&!matched)return;
  if(kind==='acid'&&!cap&&!amine&&unit===r&&!salt)return;
  if(kind==='ate'&&!matched||metal)end='[O-]';
  if(salt&&end==='[O-]'||metal&&salt)return null;
  const positive=!!salt||kind==='cation'||kind==='zwit';
  // CCS p. 414 shows lysinium chloride with two ammonium sites
  // and one carboxylate. With a second acid equivalent COOH remains.
  const basic=['lysine','arginine','ornithine','histidine'].includes(r.name);
  if(positive&&cap||twice&&!basic)return null;
  if(positive&&basic){
    if(amine||end!=='O'&&kind!=='zwit'&&!twice)return null;
    if(kind!=='zwit'){
      const side=r.name==='arginine'?r.side.replace('=N','=[NH2+]'):
        r.name==='histidine'?r.side.replace('n1','[nH+]1'):r.side.replace(/N$/,'[NH3+]');
      unit={...r,side};
      if(twice)salt+='.'+salt;
      else end='[O-]';
    }
  }
  const form=s=>{
    const hydrogen=3-Number(r.name==='proline')-Number(!!amine)-Number(dialkyl);
    const head=positive?(hydrogen===1?'[NH+]':'[NH'+hydrogen+'+]'):'N';
    const body=residueSmiles(unit,s).replace(/^N(1?)/,(_,ring)=>head+ring+
      (amine?('('+amine.replace(/1/g,'9')+')').repeat(dialkyl?2:1):''));
    return cap+body+(amide||end)+(metal||salt?'.'+(metal||salt):'');
  };
  return {stem:(prefix.length?prefix.join('-')+'-':'')+r.name,L:form('L'),D:form('D')};
}


// Symbols are case sensitive: "Sec" denotes a residue, "sec-" is
// also a common prefix in organic names. Match whole separated tokens.
const peptideSymbols = {
  Gly:'glycine', Ala:'alanine', Val:'valine', Leu:'leucine', Ile:'isoleucine',
  Ser:'serine', Thr:'threonine', Cys:'cysteine', Met:'methionine', Phe:'phenylalanine',
  Tyr:'tyrosine', Trp:'tryptophan', Pro:'proline', Asn:'asparagine', Gln:'glutamine',
  Lys:'lysine', Arg:'arginine', His:'histidine', Asp:'aspartic acid', Glu:'glutamic acid',
  Sec:'selenocysteine', aThr:'allothreonine', aIle:'alloisoleucine', Orn:'ornithine',
  Cit:'citrulline', Hse:'homoserine', Hcy:'homocysteine', 'βAla':'β-alanine',
  Nle:'norleucine', Nva:'norvaline',
};
const otherUnits=[
  {name:'β-alanine', zh:'β-丙氨酸', yl:'β-alanyl', side:'', body:'NCCC(=O)'},
  ...['o','m','p'].map((p,i)=>({
    name:p+'-aminomethylbenzoic acid', zh:p+'-氨甲基苯甲酸', yl:p+'-aminomethylbenzoyl',
    side:'', body:'NCc1'+['ccccc1','cccc(c1)','ccc(cc1)'][i]+'C(=O)',
  })),
];

// CCS §8.5.3.4 (p. 421) omits L on both ornithines of gramicidin S.
// Restrict that exception to the complete directed cycle. Rotating
// the starting point preserves it, reversing the sequence does not.
function gramicidin(units){
  if(units.length!==10)return false;
  const order=['leucine','phenylalanine','proline','valine','ornithine'];
  const start=units.findIndex(u=>u.r.name===order[0]);
  return start>=0&&units.every(({r,label},i)=>{
    const k=(i-start+10)%5;
    return r.name===order[k]&&(k===1?label==='d-':!label||label==='l-');
  });
}

const peptideBases=residues.filter(r=>!r.modEn&&!r.gamma)
  .flatMap(r=>[r,allo(r)].filter(Boolean)).concat(otherUnits);
const codeWords=Object.entries(peptideSymbols).map(([text,name])=>({text,code:true,r:peptideBases.find(r=>r.name===name)}));

// CCS §8.5.3.4, p. 422: the diagram and the Ala residue have a methyl
// at position 13. Without that substituent C-13 is CH2 and cannot have
// an R/S descriptor. Never silently add the missing carbon to a name.
function peptidophane(text){
  const m=/^2-\[\(7([RS])(?:,13([RS]))?\)-(13-甲基-|13-methyl-)?2,5,8,11,14-(?:五氧亚基-3,6,9,12,15-五氮杂-1\(1,3\)-苯杂环十六蕃-7-基\]乙酸|penta?oxo-3,6,9,12,15-pentaaza-1\(1,3\)-benzenacyclohexadecaphan-7-yl\]acetic acid)$/.exec(text);
  if(!m)return text;
  if(!!m[2]!==!!m[3])return null;
  const label=s=>s==='R'?'D-':'L-';
  return 'cyclo-('+label(m[1])+'Asp-Gly-'+(m[2]?label(m[2])+'Ala':'Gly')+'-m-aminomethylbenzoyl-Gly-)';
}

// Read a peptide in the direction of its amide bonds. A locant on a
// residue stays local, an initial rac-/rel- qualifies the whole graph.
// IUPAC P-103.3.4 ambo- is an AND group on that residue alone. No
// proportion or relationship with other independently named sites is implied.
let simpleResidues;
export async function peptideResidues(word,resolve){
  if(!simpleResidues){
    simpleResidues=[];
    for(const r of peptideBases){
      const acyl=r.zh.endsWith('酸')?r.zh.slice(0,-1)+'酰':r.zh+'酰';
      const stem=r.name.replace(/e$/,'');
      for(const text of [r.yl,acyl])simpleResidues.push({text,r,link:true});
      if(r.name==='aspartic acid')simpleResidues.push({text:'门冬酰',r,link:true});
      if(r.name.endsWith('ic acid')&&!r.body)
        for(const text of [r.yl,acyl])simpleResidues.push({text:'α-'+text,r,link:true});
      for(const text of [r.name,r.zh])simpleResidues.push({text,r,end:'O'});
      if(!r.name.endsWith(' acid'))for(const text of [stem+'amide',r.zh.replace(/酸$/,'')+'酰胺'])
        simpleResidues.push({text,r,end:'N'});
    }
    simpleResidues.sort((a,b)=>b.text.length-a.text.length);
  }
  let text=peptidophane(word);
  if(!text)return null;
  text=text.replace(/allo-(?=threon|isoleuc)/gi,'allo').replace(/天冬/g,'门冬');
  const global=/^(rac|rel|ent)-/i.exec(text);
  if(global)text=text.slice(4);
  const cycle=/^(?:cyclo|环)-?\((.+?)-?\)$/i.exec(text);
  if(cycle)text=cycle[1].replace(/^aspartyl-glycyl-alanyl-m-aminomethylbenzoy-glycyl$/i,
    'aspartyl-glycyl-alanyl-m-aminomethylbenzoyl-glycyl');
  const units=[];
  while(text&&units.length<16){
    const m=/^((?:(?:ambo|d[,/-]?l|d|l|ξ|rac|rel|abs|\([^()]{1,22}\)|\[[^\[\]]{1,22}\])[ -]){0,3})/i.exec(text);
    const label=m[1].toLowerCase();
    text=text.slice(label.length);
    const lower=text.toLowerCase();
    const piece=codeWords.find(x=>text===x.text||text.startsWith(x.text+'-'))||
      simpleResidues.find(x=>x.link?lower.startsWith(x.text)&&(cycle||text.length>x.text.length):!cycle&&lower===x.text);
    if(!piece)return;
    if(label==='d-l-'||label==='l-d-')return null;
    text=text.slice(piece.text.length);
    if(text){
      text=text.replace(/^[- ]/,'');
      if(!text)return null;
    }
    units.push({...piece,label});
  }
  if(text||units.length<2||cycle&&units.length>12)return units.some(u=>u.code)?null:undefined;
  if(!cycle&&units.at(-1).code)units.at(-1).end='O';
  if(!cycle&&!units.at(-1).end)return;
  const known=cycle&&gramicidin(units);
  let smiles='',centres=0;
  const groups=[];
  for(const {r,end,label}of units){
    if(r.body){
      if(label||!cycle&&r.yl.includes('benzoyl'))return null;
      smiles+=r.body+(end||'');
      continue;
    }
    const unspecified=!label&&r.side&&!conventionalResidues.has(r.name)&&!known;
    if(unspecified)return null;
    const series=label==='ambo-'?'DL-':label||(r.side?'L-':'');
    const hit=await resolve(series+r.name);
    if(!hit?.smiles)return null;
    const [s,g]=hit.smiles.split(' ');
    if(!s.endsWith('C(=O)O'))return null;
    const n=(s.match(/@@?/g)||[]).length;
    if(g)groups.push({group:g[1],index:centres,count:n});
    centres+=n;
    smiles+=s.slice(0,-1)+(end||'');
  }
  if(global){
    if(!centres||groups.length||units.some(u=>u.label==='ξ-'))return null;
    if(/^ent$/i.test(global[1]))smiles=smiles.replace(/@@?/g,x=>x==='@'?'@@':'@');
    else groups.push({group:/^rac/i.test(global[1])?'&':'o',index:0,count:centres});
  }
  if(cycle)smiles=smiles.replace(/^N/,'N%99')+'%99';
  return {smiles,groups};
}

function peptideWords(sequence, series, nCap, cCap) {
  let en = '', zh = '';
  for (const [i, { r }] of sequence.entries()) {
    const s = series[i], last = i === sequence.length - 1;
    const diacid = r.name.endsWith('ic acid');
    const stereo = (s ? (i ? '-' : '') + s + '-' : '') + (!last && diacid ? (r.gamma?'γ-':'α-') : '');
    let english = r.name, chinese = r.zh;
    if (!last) {
      english = r.yl;
      chinese = chinese.endsWith('酸') ? chinese.slice(0, -1) + '酰' : chinese + '酰';
    } else if (cCap.smiles === 'N' || cCap.amide) {
      english = diacid ? english.replace(/ acid$/, ' 1-amide') : english.replace(/e$/, '') + 'amide';
      chinese = diacid ? chinese + '1-酰胺' : chinese.replace(/酸$/, '') + '酰胺';
    } else if (cCap.en) {
      english = diacid ? english.replace(/ic acid$/, 'ate') : english.replace(/e$/, '') + 'ate';
      chinese += (diacid ? ' 1-' : '') + cCap.zh + '酯';
    }
    // A ring can already own locant 1 (notably the N of proline or
    // indole). For its exocyclic carboxamide use the unnumbered amide N
    // of P-66.1.1.3.1.1, distinct from a ring N¹ or the amino N².
    const ringResidue = ['proline','histidine','tryptophan','phenylalanine','tyrosine'].includes(r.name);
    const amidePrefix = word => last && cCap.amide && (ringResidue ? word.replaceAll('N¹','N') : word);
    const modEn=[r.modEn,amidePrefix(cCap.en)].filter(Boolean).join('-');
    const modZh=[r.modZh,amidePrefix(cCap.zh)].filter(Boolean).join('-');
    const join=(mod,word)=>mod?(i?'-':'')+mod+(s?'-':'')+stereo.replace(/^-/,'')+word:stereo+word;
    en+=join(modEn,english);
    if(sequence.length>1 && defaultL(r,s)) {
      const site=!last && diacid?(r.gamma?'γ-':'α-'):'';
      zh+=(i && (modZh||site)?'-':'')+(modZh||'')+site+chinese;
    } else zh+=join(modZh,chinese);
  }
  if (nCap.en) {
    const first = sequence[0].r;
    // For amino acids with an additional nitrogen identify the alpha amino
    // nitrogen by its substitution locant; e.g. N²-acetyl-L-lysine.
    const explicitN = /[Nn]/.test(first.side) || (sequence.length === 1 && (cCap.smiles === 'N'||cCap.amide));
    const nitrogen = explicitN ? (first.name === 'proline' ? 'N¹-' : 'N²-') : 'N-';
    const sep = series[0] || /^N[¹²³⁴⁵⁶⁷⁸⁹⁰]*-/.test(en) ? '-' : '';
    en = nitrogen + nCap.en + sep + en;
    const zhSep=sequence.length>1 && defaultL(first,series[0]) ? (/^(?:N[¹²³⁴⁵⁶⁷⁸⁹⁰]*|[αγ])-/.test(zh)?'-':'') : sep;
    zh = nitrogen + nCap.zh + zhSep + zh;
  }
  if (cCap.en && !cCap.amide) {
    // P-103.2.6 also allows the short amino acid ester name. State the
    // free hydrogen explicitly (P-65.6.3.3.5) so a neutral monoester
    // cannot be confused with the anion in a name-to-structure reader.
    const terminal = sequence.at(-1).r.name;
    const free = terminal === 'aspartic acid' ? 4 : terminal === 'glutamic acid' ? 5 : 0;
    en = (free ? `1-${cCap.en} ${free}-hydrogen` : cCap.en) + ' ' + en;
  }
  return { en, zh };
}

// Keep side-chain locants, the two termini and the backbone distinct.
// The same residue can own a side-chain N⁶ and an N² cap. Only implicit
// L in a peptide may be supplied; bare free amino acids keep unknown stereo.
const residueKey=s=>s.normalize('NFKC').replace(/\s/g,'');
let residueWords;
function peptideLexicon() {
  if(residueWords)return residueWords;
  const ends=new Map(),links=[],cycles=new Map();
  const add=(word,unit)=>{
    const key=residueKey(word);
    if(!ends.has(key))ends.set(key,[]);
    ends.get(key).push(unit);
  };
  for(const r of residues.flatMap(r=>[r,allo(r)].filter(Boolean))) {
    for(const s of r.side?['L','D']:['']){
      const smi=residueSmiles(r,s),pre=s?s+'-':'';
      const acyl=r.zh.endsWith('酸')?r.zh.slice(0,-1)+'酰':r.zh+'酰';
      const site=r.gamma?'γ-':r.name.endsWith('ic acid')?'α-':'';
      const mod=r.modZh?residueKey(r.modZh)+'-':'';
      for(const prefix of defaultL(r,s)?[pre,'']:[pre]){
        links.push({word:mod+prefix+site+acyl,r,s,smi});
        if(!r.gamma&&!r.modZh)cycles.set(prefix+acyl,smi);
      }
      if(r.gamma)continue;
      for(const c of cTermini){
        const word=peptideWords([{r}],[s],nTermini[0],c).zh;
        add(word,{r,s,smi,c});
        if(defaultL(r,s))add(word.replace(/(^|-)L-/,'$1'),{r,s,smi,c,implicit:true});
      }
    }
  }
  links.sort((a,b)=>b.word.length-a.word.length);
  return residueWords={ends,links,cycles};
}

function peptideChain(word,bridges=[],salt='') {
  const {ends,links}=peptideLexicon(),hits=new Set();
  const zwit=word.endsWith('两性离子');
  if(zwit)word=word.slice(0,-4);
  const caps=[{n:nTermini[0],tail:word}];
  const head=/^N([12]?)-/.exec(word);
  if(head&&!zwit){
    for(const n of nTermini.slice(1)){
      const prefix=head[0]+residueKey(n.zh);
      if(word.startsWith(prefix))caps.push({n,tail:word.slice(prefix.length).replace(/^-/,'')});
    }
  }
  function complete(seq,n){
    const first=seq[0].r,c=seq.at(-1).c;
    if(n.count){
      const specific=/[Nn]/.test(first.side)||(seq.length===1&&(c.smiles==='N'||c.amide));
      if(head[1]!== (specific ? (first.name==='proline'?'1':'2') : ''))return;
    }
    if(zwit&&(salt||c.smiles!=='O'))return;
    if(salt==='钠'&&(c.smiles!=='O'||seq.some(u=>u.r.name.endsWith('ic acid'))))return;
    if(salt==='盐酸盐'&&(n.count||seq.some(u=>/[Nn]/.test(u.r.side))))return;
    const body=seq.map(u=>u.smi);
    for(const p of bridges){
      if(seq[p-1]?.r.name!=='cysteine'||seq[p-1].r.modZh)return;
      body[p-1]=body[p-1].replace('CS)','CS%98)');
    }
    if(zwit||salt==='盐酸盐')body[0]=body[0].replace(/^N/,first.name==='proline'?'[NH2+]':'[NH3+]');
    const counter=salt==='钠'?'.[Na+]':salt==='盐酸盐'?'.[Cl-]':'';
    hits.add(n.smiles+body.join('')+(zwit||salt==='钠'?'[O-]':c.smiles)+counter);
  }
  let steps=0;
  function consume(tail,seq,n){
    if(++steps>96||seq.length>=16)return;
    for(const last of ends.get(tail)||[])if(seq.length||!last.implicit)complete([...seq,last],n);
    for(const u of links)if(tail.startsWith(u.word))
      consume(tail.slice(u.word.length).replace(/^-/,''),[...seq,u],n);
  }
  for(const {n,tail} of caps)consume(tail,[],n);
  return steps<=96&&hits.size===1?[...hits][0]:null;
}

export function peptideStructure(s) {
  if(!/(氨酸|酰|酪|脯)/.test(s))return null;
  const cycle=/^环-\((.+)-\)$/.exec(s);
  if(cycle){
    const {cycles}=peptideLexicon();
    const units=cycle[1].split(/(?<=酰)-/).map(w=>cycles.get(w));
    if(units.length<2||units.length>12||units.some(x=>!x))return null;
    return units.join('').replace(/^N/,'N%99')+'%99';
  }
  if(/^[LD]-胱氨酸$/.test(s)){
    const half=peptideChain(s[0]+'-半胱氨酸',[1]);
    return half+'.'+half;
  }
  const intra=/^(.+)\(([1-9]\d?)-([1-9]\d?)位二硫键\)$/.exec(s);
  if(intra)return +intra[2]!==+intra[3]?peptideChain(intra[1],[+intra[2],+intra[3]]):null;
  const inter=/^(.+)\/(.+)\(链间二硫键,([1-9]\d?)-([1-9]\d?)位\)$/.exec(s);
  if(inter){
    const a=peptideChain(inter[1],[+inter[3]]),b=peptideChain(inter[2],[+inter[4]]);
    return a&&b?a+'.'+b:null;
  }
  const salt=/(钠|盐酸盐)$/.exec(s);
  return salt?peptideChain(s.slice(0,salt.index),[],salt[1]):peptideChain(s);
}

function peptideName(input, target, sulfurPositions=null, structure=target) {
  // Paired N⁺–O⁻ in a nitro substituent is part of its exact reference.
  // Only the terminal ammonium/carboxylate pair indicates a zwitterion.
  const nitro=new Set();
  for (const b of input.bonds||[]) {
    if (b.order!==1) continue;
    const [n,o]=input.atoms[b.a].el==='N'?[b.a,b.b]:[b.b,b.a];
    if (input.atoms[n].el==='N' && input.atoms[n].charge===1 && input.atoms[o].el==='O' && input.atoms[o].charge===-1 &&
        input.bonds.some(x=>x.order===2 && (x.a===n || x.b===n) && input.atoms[x.a===n?x.b:x.a].el==='O')) {
      nitro.add(n); nitro.add(o);
    }
  }
  const charged = input.atoms.filter((a,i) => a.charge && !nitro.has(i));
  const zwitterion = charged.length > 0;
  if (zwitterion && (charged.length !== 2 || !charged.some(a => a.el === 'N' && a.charge === 1) ||
      !charged.some(a => a.el === 'O' && a.charge === -1))) return null;
  const sequence=withMol(target,mol=>{
    if (structure===target) return residueSequence(mol);
    // The scratch disulfide fragment uses the atom indices of its RDKit JSON.
    const fragment=rdkit().get_mol(structure);
    if (!fragment) return null;
    try { return residueSequence(fragment); } finally { fragment.delete(); }
  });
  if (!sequence) return null;
  const remaining = input.atoms.filter(a => a.el !== 'H').length - sequence.reduce((n, u) => n + u.count, 0);
  const series = [];
  const chosen=[];
  // Side chains use local closures 1 and 2 (including indole in Trp).
  const peptideClosure = '%99';
  function match(i, smiles, nCap, cCap) {
    if (i === sequence.length) {
      if(sequence.cyclic) {
        if(canonical(smiles+peptideClosure)!==target) return null;
        // Rotate only. Reversing a directed peptide cycle can name a
        // different sequence once the ring has three or more residues.
        const rotations=chosen.map((_,start)=>{
          const list=chosen.slice(start).concat(chosen.slice(0,start));
          const prefix=(s,i)=>s?(i?'-':'')+s+'-':'';
          const en=list.some(u=>u.r.body)
            ?'cyclo-('+list.map(({r,s})=>prefix(s,0)+r.yl).join('-')+'-)'
            :'cyclo('+list.map(({r,s},i)=>prefix(s,i)+r.yl).join('')+')';
          return {en,
            zh:'环-('+list.map(({r,s})=>((s && !defaultL(r,s))?s+'-':'')+(r.zh.endsWith('酸')?r.zh.slice(0,-1)+'酰':r.zh+'酰')).join('-')+'-)'};
        });
        return rotations.sort((a,b)=>a.en.localeCompare(b.en,'en'))[0];
      }
      if (canonical(smiles + (zwitterion ? '[O-]' : cCap.smiles)) !== target) return null;
      const result = peptideWords(chosen, series, nCap, cCap);
      if(sulfurPositions) {
        result.bridge=sequence.flatMap((u,k)=>u.r.name==='cysteine'&&u.atoms.some(a=>sulfurPositions.has(a))?[k+1]:[]);
      }
      if (zwitterion) {
        result.en += ' zwitterion';
        result.zh += '两性离子';
      }
      return result;
    }
    for(const {r,s:d} of sequence[i].choices) {
      series[i] = d;
      chosen[i]={r,s:d};
      let unit = residueSmiles(r, d);
      if(sequence.cyclic && !i) unit=unit.replace(/^N/,'N'+peptideClosure);
      if (i === 0 && zwitterion) unit = unit.replace(/^N/, r.name === 'proline' ? '[NH2+]' : '[NH3+]');
      const hit = match(i + 1, smiles + unit, nCap, cCap);
      if (hit) return hit;
    }
    return null;
  }
  if(sequence.cyclic) {
    if(remaining || charged.length || sulfurPositions || sequence.some(u=>u.r.modEn)) return null;
    return match(0,'',nTermini[0],cTermini[0]);
  }
  for (const n of nTermini) for (const c of cTermini) {
    if (zwitterion && (n.count || c.smiles !== 'O')) continue;
    if (n.count + c.count !== remaining) continue;
    const result = match(0, n.smiles, n, c);
    if (result) return result;
  }
  return null;
}

// After reducing a single explicitly drawn disulfide in a scratch graph,
// both sulfur sites must map back to named cysteine residues.
function disulfideName(target) {
  return withMol(target,mol=>{
    const json=JSON.parse(mol.get_json()),g=json.molecules[0];
    const bridges=g.bonds.filter(b=>(b.bo||1)===1&&b.atoms.every(i=>g.atoms[i].z===16));
    if(bridges.length!==1) return null;
    const sulfur=bridges[0].atoms;
    if(sulfur.some(i=>g.bonds.filter(b=>b.atoms.includes(i)).length!==2)) return null;
    g.bonds=g.bonds.filter(b=>b!==bridges[0]);
    for(const i of sulfur) g.atoms[i].impHs=1;
    delete g.extensions;
    const reduced=rdkit().get_mol(JSON.stringify(json));
    if(!reduced) return null;
    try {
      const frags=reduced.get_frags();
      try {
        const maps=JSON.parse(frags.mappings).fragsMolAtomMapping;
        const parts=[];
        for(let i=0;i<frags.molList.size();i++) {
          const f=frags.molList.at(i);
          try {
            // Canonical SMILES reorder atom indices. Reparse the exact graph
            // as JSON in peptideName and compare its canonical structure.
            const data=JSON.parse(f.get_json()),g2=data.molecules[0];
            const atoms=g2.atoms.map(a=>({el:symbolOf(a.z ?? data.defaults?.atom?.z ?? 6),charge:a.chg||0}));
            const local=new Set(sulfur.map(a=>maps[i].indexOf(a)).filter(j=>j>=0));
            const n=peptideName({atoms},f.get_smiles(),local,JSON.stringify(data));
            if(!n || n.bridge?.length!==local.size || !local.size) return null;
            parts.push(n);
          } finally {f.delete();}
        }
        if(parts.length===1 && parts[0].bridge.length===2) {
          const [a,b]=parts[0].bridge;
          return {en:parts[0].en+' ('+a+'–'+b+' disulfide)',zh:parts[0].zh+'（'+a+'–'+b+'位二硫键）'};
        }
        if(parts.length!==2) return null;
        parts.sort((a,b)=>a.en.localeCompare(b.en,'en')||a.bridge[0]-b.bridge[0]);
        const [a,b]=parts;
        if(a.en===b.en && ['L-cysteine','D-cysteine'].includes(a.en)) {
          const d=a.en[0];return {en:d+'-cystine',zh:d+'-胱氨酸'};
        }
        return {en:a.en+' / '+b.en+' (interchain disulfide, '+a.bridge[0]+'–'+b.bridge[0]+')',
          zh:a.zh+' / '+b.zh+'（链间二硫键，'+a.bridge[0]+'–'+b.bridge[0]+'位）'};
      } finally {frags.molList.delete();}
    } finally {reduced.delete();}
  });
}

function peptideSalt(smiles,salt) {
  return withMol(smiles,mol=>{
    const json=JSON.parse(mol.get_json()),g=json.molecules[0], charged=g.atoms.flatMap((a,i)=>a.chg?[i]:[]);
    if(charged.length!==1) return null;
    const index=charged[0],atom=g.atoms[index],sodium=salt==='sodium';
    if(sodium ? atom.z!==8||atom.chg!==-1||atom.impHs : atom.z!==7||atom.chg!==1||atom.impHs<2) return null;
    atom.chg=0; atom.impHs=(atom.impHs||0)+(sodium?1:-1);
    delete g.extensions;
    const neutral=rdkit().get_mol(JSON.stringify(json));
    if(!neutral) return null;
    try {
      const seq=residueSequence(neutral);
      if(!seq||seq.cyclic) return null;
      const final=seq.at(-1);
      if(sodium ? !g.bonds.some(b=>(b.bo||1)===1&&b.atoms.includes(index)&&b.atoms.includes(final.carbonyl))
          : seq[0].n!==index) return null;
      const data={atoms:g.atoms.map(a=>({el:symbolOf(a.z ?? json.defaults?.atom?.z ?? 6)}))};
      const result=peptideName(data,neutral.get_smiles());
      if(!result) return null;
      if(!sodium) return {en:result.en+' hydrochloride',zh:result.zh+'盐酸盐'};
      if(final.r.name.endsWith('ic acid')) return null;
      return {en:'sodium '+result.en.replace(/e$/,'')+'ate',zh:result.zh+'钠'};
    } finally {neutral.delete();}
  });
}

export function biochemicalName({ input, smiles, biochemicalSalt, nucleotideSalt }) {
  if (!rdkit()) return {ok:false,reason:'化学引擎暂不可用，请在恢复后重试'};
  if (nucleotideSalt) {
    const salt=nucleotideSaltName(input,smiles);
    return salt ? {ok:true,...salt} : {ok:false,reason:'无法确认核苷酸盐。请核对糖构型、磷酸位置和反离子配比'};
  }
  if (!smiles || !input?.atoms?.length || input.relativeConfiguration || input.unknownStereo ||
      input.atoms.some(a => a.iso || a.rad)) {
    return { ok: false, reason: '此专用名需要无核素标记且构型可核对的单一结构' };
  }
  const common=biochemicalSalt?null:naturalName(input,smiles);
  const longChain=input.atoms.filter(a=>a.el==='C').length>=8;
  const name = biochemicalSalt ? peptideSalt(smiles,biochemicalSalt) : steroidName(input,smiles)
    || (!smiles.includes('c') && terpeneName(input))
    || alkaloidName(input,smiles)
    || common
    || nucleosideName(input, smiles)
    || (longChain && lipidName(input,smiles))
    || (input.atoms.some(a => a.el === 'N') && peptideName(input, smiles))
    || (!longChain && lipidName(input,smiles))
    || extendedSugar(input,smiles)
    || (input.atoms.filter(a=>a.el==='S').length>=2 && disulfideName(smiles));
  if (!rdkit()) return {ok:false,reason:'化学引擎暂不可用，请在恢复后重试'};
  return name ? {ok:true,...name,...(common&&name!==common?{common}:{})} : { ok: false, reason: '生化专用名暂未覆盖该结构、构型或电荷状态' };
}
