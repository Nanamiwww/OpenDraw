// IUPAC Blue Book P-105/P-106 and CCS 2017 §8.6. Compare the canonical
// isomeric SMILES of the whole drawing, including the N-glycosidic bond.
import { canonicalSmiles } from './rdkit.js';

// N9 (purines) or N1 (pyrimidines) is the point of attachment.
// CCS 2017 §8.6 and IUPAC nucleotide conventions.
const bases = [
  ['n2cnc3c(N)ncnc32','adenosine','腺苷',10,5],
  ['n2cnc3c(=O)[nH]c(N)nc32','guanosine','鸟苷',10,5],
  ['n2ccc(N)nc2=O','cytidine','胞苷',9,3],
  ['n2ccc(=O)[nH]c2=O','uridine','尿苷',9,2],
  ['n2cnc3c(=O)[nH]cnc32','inosine','肌苷',10,4],
  ['n2cnc3c(=O)[nH]c(=O)[nH]c32','xanthosine','黄苷',10,4],
  ['n2cc(C)c(=O)[nH]c2=O','5-methyluridine','5-甲基尿苷',10,2],
  ['n2cc(C)c(N)nc2=O','5-methylcytidine','5-甲基胞苷',10,3],
  ['n2cc(CO)c(N)nc2=O','5-(hydroxymethyl)cytidine','5-(羟甲基)胞苷',10,3],
  ['n2cnc3c(NC)ncnc32','N⁶-methyladenosine','N⁶-甲基腺苷',11,5],
  ['n2cnc3c(N(C)C)ncnc32','N⁶,N⁶-dimethyladenosine','N⁶,N⁶-二甲基腺苷',12,5],
  ['n2cnc3c(=O)[nH]c(NC)nc32','N²-methylguanosine','N²-甲基鸟苷',11,5],
  ['n2cnc3c(=O)n(C)c(N)nc32','1-methylguanosine','1-甲基鸟苷',11,5],
  ['n2ccc(NC)nc2=O','N⁴-methylcytidine','N⁴-甲基胞苷',10,3],
];
for (const [el,en,zh] of [['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘']]) {
  bases.push(['n2cc('+el+')c(=O)[nH]c2=O','5-'+en+'uridine','5-'+zh+'尿苷',9,2,el],
    ['n2cc('+el+')c(N)nc2=O','5-'+en+'cytidine','5-'+zh+'胞苷',9,3,el]);
}
const sugars = [
  {sites:[2,3,5]},
  {sites:[3,5],en:'2′-deoxy',zh:'2′-脱氧',d2:true},
  {sites:[2,5],en:'3′-deoxy',zh:'3′-脱氧',d3:true},
  {sites:[5],en:'2′,3′-dideoxy',zh:'2′,3′-二脱氧',d2:true,d3:true},
  {sites:[3,5],en:'2′-O-methyl',zh:'2′-O-甲基',methyl:true},
  {sites:[3,5],en:'2′-deoxy-2′-fluoro',zh:'2′-脱氧-2′-氟',fluoro:true},
  {sites:[2,3],en:'5′-deoxy',zh:'5′-脱氧',d5:true},
  {sites:[2,3],en:'5′-O-methyl',zh:'5′-O-甲基',m5:true},
  {sites:[5],en:'2′,3′-O-isopropylidene',zh:'2′,3′-O-异丙亚基',acetonide:true},
  {sites:[3],en:'2′-deoxy-2′-fluoro-5′-O-methyl',zh:'2′-脱氧-2′-氟-5′-O-甲基',fluoro:true,m5:true},
];
const simple = new Set(['adenosine','guanosine','cytidine','uridine','inosine','xanthosine']);
const forms=[];
for (const [base,en,zh,C,N,halogen=''] of bases) {
  for (const sugar of simple.has(en)?sugars:sugars.slice(0,2)) {
    const thymidine=en==='5-methyluridine' && sugar.d2;
    const hyphen=sugar.en && !simple.has(en)?'-':'';
    const leadingHalo=sugar.d2 && ['Br','Cl'].includes(halogen);
    forms.push({base,sugar,N,C:C+(sugar.methyl || sugar.m5?1:sugar.acetonide?3:0),halogen:sugar.fluoro?'F':halogen,
      en:thymidine?'thymidine':leadingHalo?en.replace(/^(5-(?:bromo|chloro))/,'$1-2′-deoxy'):(sugar.en||'')+hyphen+en,
      zh:thymidine?'胸苷':leadingHalo?zh.replace(/^(5-[溴氯])/,'$1-2′-脱氧'):(sugar.zh||'')+hyphen+zh});
  }
}
// Distinct sites on the sugar and base (CCS 2017 §8.6, printed p. 424).
for (const [base,stem,zh,N] of [['n2cc(I)c(N)nc2=O','cytidine','胞苷',3],['n2cc(I)c(=O)[nH]c2=O','uridine','尿苷',2]]) {
  for (const m5 of [false,true]) {
    forms.push({base,sugar:{sites:m5?[3]:[3,5],fluoro:true,m5},C:m5?10:9,N,halogen:'F,I',
      en:'2′-deoxy-2′-fluoro-5-iodo'+(m5?'-5′-O-methyl':'')+stem,
      zh:'2′-脱氧-2′-氟-5-碘'+(m5?'-5′-O-甲基':'')+zh});
  }
}
const neutral = [null,['monophosphate','单磷酸'],
  ['(trihydrogen diphosphate)','(二磷酸三氢酯)'],['(tetrahydrogen triphosphate)','(三磷酸四氢酯)']];
const charged = [null,['monophosphate','单磷酸'],['diphosphate','二磷酸'],['triphosphate','三磷酸']];
const references = new Map();

function phosphateSites(sites,p,q) {
  if (!p) return q ? [] : [{pos:[],groups:{}}];
  const result=[];
  // Partial ionisation is unambiguous for a monoester with one P. For
  // polyphosphates accept the fully protonated acid or fully deprotonated ion.
  if (!q || q===p+1 || (p===1 && q===1)) {
    const chain=q ? 'P(=O)([O-])O'.repeat(p-1)+'P(=O)([O-])'+(q===1?'O':'[O-]') :
      'P(=O)(O)O'.repeat(p);
    for (const i of sites) result.push({pos:[i],groups:{[i]:chain},suffix:(q?charged:neutral)[p]});
  }
  for (const [a,b] of [[2,3],[3,5],[2,5]]) {
    if (!sites.includes(a) || !sites.includes(b)) continue;
    if (p===1 && q<=1 && !(a===2 && b===5)) {
      // One shared phosphorus. O4 and P4 are matching ring-closure labels.
      result.push({pos:[a,b],groups:{[a]:'P4(=O)'+(q?'[O-]':'O'),[b]:'4'},
        suffix:['cyclic phosphate','环磷酸']});
    }
    if (p===2 && (q===0 || q===4)) {
      const po=q?'P(=O)([O-])[O-]':'P(=O)(O)O';
      result.push({pos:[a,b],groups:{[a]:po,[b]:po},suffix:['bisphosphate','双磷酸']});
    }
  }
  return result;
}

function referenceGroup({C,N,P,halogen,q}) {
  const key = [C,N,P,halogen,q].join('/');
  if (references.has(key)) return references.get(key);
  const group=new Map();
  for (const f of forms) {
    if (C!==f.C || N!==f.N || halogen!==f.halogen) continue;
    const {sugar:s}=f;
    for (const {pos,groups,suffix} of phosphateSites(s.sites,P,q)) {
      const head = s.d5?'':s.m5?'CO':!groups[5]?'O':groups[5]==='4'?'O4':'O('+groups[5]+')';
      const c2 = s.d2?'C':'[C@H]('+(s.acetonide?'O6':s.fluoro?'F':s.methyl?'OC':'O'+(groups[2]||''))+')';
      const c3 = s.d3?'C1':'[C@@H]1O'+(s.acetonide?'C6(C)C':groups[3]||'');
      const smi=canonicalSmiles(head+'C[C@H]1O[C@@H]('+f.base+')'+c2+c3);
      if (!smi || group.has(smi)) return null;
      const locs=pos.map(i=>i+'′').join(',');
      group.set(smi,pos.length ? {en:f.en+' '+locs+'-'+suffix[0],zh:f.zh+'-'+locs+'-'+suffix[1]} :
        {en:f.en,zh:f.zh});
    }
  }
  references.set(key,group);
  return group;
}

// Composition is only a cheap prefilter. Including oxygen count in the
// cache would multiply lookups but would not replace canonical equality.
export function nucleosideComposition(atoms) {
  if (!atoms || atoms.length<15) return null;
  const counts={C:0,N:0,O:0,P:0,H:0,q:0,halogen:''};
  for (const a of atoms) {
    if (a.iso || a.rad || Object.keys(a.hiso||{}).length) return null;
    if (a.charge) {
      if (a.el!=='O' || a.charge!==-1 || ++counts.q>4) return null;
    }
    if (['C','N','O','P','H'].includes(a.el)) counts[a.el]++;
    else if (['F','Cl','Br','I'].includes(a.el))
      counts.halogen=counts.halogen?[counts.halogen,a.el].sort().join(','):a.el;
    else return null;
  }
  return counts.O>=2 && counts.P<=3 && (!counts.q || counts.P) &&
    forms.some(f=>f.C===counts.C && f.N===counts.N && f.halogen===counts.halogen) ? counts : null;
}

const ions = new Map([['Na',['sodium','钠',1]],['K',['potassium','钾',1]],['Li',['lithium','锂',1]],
  ['Mg',['magnesium','镁',2]],['Ca',['calcium','钙',2]]]);

export function nucleotideSaltName(input,smiles) {
  const parts=input?.components;
  if (!parts || parts.length<2 || parts.length>5 || parts.some(p=>p.unknownStereo ||
      p.relativeConfiguration || p.squarePlanar || p.declaration || !p.atoms?.length)) return null;
  const hosts=parts.filter(p=>p.atoms.length>1);
  if (hosts.length!==1) return null;
  return nucleosideName(hosts[0],smiles,parts.filter(p=>p!==hosts[0]).map(p=>p.atoms[0]));
}

// The caller supplies isomeric SMILES perceived from this same drawing.
// A salt requires one complete record with identical, explicit counterions.
// Neutralise neither the parent nor its counterions to obtain a match.
export function nucleosideName(input,smiles,counterions=null) {
  if (!smiles || input?.relativeConfiguration || input?.unknownStereo || input?.squarePlanar) return null;
  const counts=nucleosideComposition(input?.atoms);
  if (!counts) return null;
  const name=referenceGroup(counts)?.get(smiles);
  if (!name) return null;
  const q=counts.q;
  if (counterions) {
    const n=counterions.length, symbol=counterions[0]?.el, ion=ions.get(symbol);
    if (!ion || n*ion[2]!==q || counterions.some(a=>a.el!==symbol || a.charge!==ion[2] ||
        a.h || a.iso || a.rad || Object.keys(a.hiso||{}).length)) return null;
    const hydrogen=counts.P===1 && q===1 && name.en.endsWith('monophosphate');
    const en=['','','di','tri','tetra'][n]+ion[0]+' '+name.en.replace(/monophosphate$/,hydrogen?'hydrogen monophosphate':'monophosphate');
    const zh=name.zh+(hydrogen?'氢':'')+['','','二','三','四'][n]+ion[1];
    return {en,zh};
  }
  if (!q) return name;
  const sign='('+q+'−)';
  return {en:name.en+sign,zh:name.zh+'根'+sign};
}
