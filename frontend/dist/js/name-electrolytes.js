// Complete common names used for cyclic electrolyte solvents. "Ethylene"
// denotes a bridge in this context. It is not the vinyl group of an
// open-chain haloformate, nor a separate alkene next to a free acid.
const roots = {
  carbonate: ['1,3-dioxolan-2-one', '1,3-dioxol-2-one', '1,3-dioxan-2-one'],
  sulfate: ['1,3,2-dioxathiolane 2,2-dioxide', '1,3,2-dioxathiole 2,2-dioxide', '1,3,2-dioxathiane 2,2-dioxide'],
  sulfite: ['1,3,2-dioxathiolane 2-oxide', '1,3,2-dioxathiole 2-oxide', '1,3,2-dioxathiane 2-oxide'],
  thionocarbonate: ['1,3-dioxolane-2-thione']
};
const cores = new Map();
const bridgeNames = [
  ['ethylene','乙烯','亚乙','亚乙基','乙二','乙二醇','乙撑'],
  ['vinylene','亚乙烯','亚乙烯基','乙烯亚'],
  ['trimethylene','三亚甲','三亚甲基','1,3-丙二醇'],
  ['propylene','丙烯','亚丙','亚丙基','1,2-丙二醇']
];
for (const [acid,cn] of [['carbonate','碳酸'],['sulfate','硫酸'],['sulfite','亚硫酸'],['thionocarbonate','硫代碳酸']]) {
  for (const [i,[en,...zh]] of bridgeNames.entries()) {
    const root = roots[acid][i === 3 ? 0 : i];
    if (!root) continue;
    const spec = {root, bridge:i};
    cores.set(en+' '+acid, spec);
    // In Chinese 硫代 alone need not identify which oxygen was replaced.
    // Do not select a thione without an explicit assignment.
    if (acid==='thionocarbonate') continue;
    for (const word of zh) {
      cores.set(cn+word+'酯', spec);
      cores.set(word+cn+'酯', spec);
    }
  }
}
// Resolve longest suffixes first (亚硫酸 before 硫酸).
const suffixes = [...cores.keys()].sort((a,b)=>b.length-a.length);
const arms = new Map([
  ['甲基','methyl'],['乙基','ethyl'],['丙基','propyl'],['苯基','phenyl'],['乙烯基','ethenyl'],
  ['乙炔基','ethynyl'],['三氟甲基','(trifluoromethyl)'],
  ['vinyl','ethenyl'],['trifluoromethyl','(trifluoromethyl)']
]);
for (const name of arms.values()) arms.set(name,name);
const halo = ['fluoro','chloro','bromo','iodo'];
const shortForms = new Map([
  ['FEC','4-fluoro-1,3-dioxolan-2-one'], ['VEC','4-ethenyl-1,3-dioxolan-2-one']
]);
const paired = new Map([...shortForms, ['EC',roots.carbonate[0]], ['VC',roots.carbonate[1]],
  ['PC','4-methyl-1,3-dioxolan-2-one'], ['DTD',roots.sulfate[0]], ['ES',roots.sulfite[0]]]);

function substitution(prefix, unsaturated) {
  // A spelled-out locant is binding. A saturated CH2 has two sites
  // while the corresponding vinylene carbon has only one.
  const loc = /^([45](?:,[45]){0,3})-/.exec(prefix);
  const word = prefix.slice(loc?.[0].length||0).replace(/-$/,'').trim();
  const branch = arms.get(word);
  let n = 1, part = branch;
  if (!branch) {
    const cn = /^([单一二三四]?)([氟氯溴碘])(代?)$/.exec(word);
    const en = /^(mono|di|tri|tetra)?(fluoro|chloro|bromo|iodo)$/.exec(word);
    if (!cn && !en) return;
    // Without a locant or 代, 氟硫酸 can denote a bond from F to S.
    if (cn && !loc && !cn[3] && cn[1]!=='四') return;
    n = cn ? Math.max(1,'单一二三四'.indexOf(cn[1])) : ['','mono','di','tri','tetra'].indexOf(en[1]||'mono');
    part = ['','','di','tri','tetra'][n]+(cn ? halo['氟氯溴碘'.indexOf(cn[2])] : en[2]);
  }
  if (n === 2 && !loc && !unsaturated) return;
  const sites = loc ? loc[1].split(',') : ['','4','45','445','4455'][n].split('');
  const max = unsaturated ? 1 : 2;
  if (sites.length !== n || ['4','5'].some(k=>sites.filter(t=>k===t).length>max)) return;
  return sites.join(',')+'-'+part+'-';
}

function cyclic(name) {
  const alias = /\s*\((FEC|VEC|EC|VC|PC|ES|DTD)\)$/.exec(name);
  const whole = (alias ? name.slice(0,alias.index) : name)
    .replace(/^顺-/, 'cis-').replace(/^反-/, 'trans-');
  const stereo = /^(?:cis-|trans-|rac-(?:\([245]?[RS](?:,[245][RS]){0,2}\)-)?|\([245]?(?:RS|SR|[RS])(?:,[245][RS]){0,2}\)-)/.exec(whole)?.[0] || '';
  const lower = whole.slice(stereo.length).toLowerCase().replace(/\s+/g,' ').replace(/sulph(ate|ite)$/, 'sulf$1');
  const key = suffixes.find(k=>lower.endsWith(k));
  if (!key) return;
  const {root,bridge} = cores.get(key);
  // A substituted cyclic sulfite can have stereogenic S-2 as well
  // as C-4 and C-5. A carbonyl or sulfate centre cannot carry 2R/2S.
  if (stereo.includes('2') && !roots.sulfite.includes(root)) return null;
  const sites = stereo.match(/\d/g) || [];
  if (new Set(sites).size!==sites.length || /\([RS],/.test(stereo)) return null;
  const prefix = lower.slice(0,-key.length).trim();
  // Distinguish the acid-halide series (氟替碳酸, etc.) and
  // mixed acyclic diesters from derivatives of the cyclic parent.
  if (/^[氟氯溴碘]替$/.test(prefix) || /^(?:二|硫代|二硫代|三硫代)$/.test(prefix)) return;
  if (prefix && /(?:hydrate|水合|^poly|聚|[;；·])/.test(prefix)) return;
  let start = bridge===3 ? '4-methyl-' : '';
  if (prefix) {
    if (bridge>=2) return null;
    // Do not accidentally turn an acyclic 2-hydroxyethyl ester into
    // a cyclic ester, or accept a free group in a second component.
    const combo = /^([45])-([氟氯溴碘])代?-([45])-甲基$/.exec(prefix);
    if (combo && (bridge!==1 || combo[1]!==combo[3])) {
      start=combo[1]+'-'+halo['氟氯溴碘'.indexOf(combo[2])]+'-'+combo[3]+'-methyl-';
    } else {
      start = substitution(prefix,bridge===1);
      if (!start) return null;
    }
  }
  const expanded = stereo+start+root;
  return alias && paired.get(alias[1])!==expanded ? null : expanded;
}

// Expand only a complete formula. A coefficient in front of another
// element is not a lithium salt, and FSI and TFSI have different arms.
const negative = {
  PF6:'六氟磷酸', BF4:'四氟硼酸', ClO4:'高氯酸', PO2F2:'二氟磷酸',
  OTf:'三氟甲磺酸', FSI:'双(氟磺酰)亚胺', TFSI:'双(三氟甲磺酰)亚胺',
  BOB:'双草酸硼酸', DFOB:'二氟草酸硼酸'
};
const positive = {Li:'锂',Na:'钠',K:'钾',Rb:'铷',Cs:'铯',NH4:'铵'};
// Imidazolium shorthand describes a pair. Do not discard a trailing
// formula, guess a second counterion, or protonate a neutral imidazole.
const ionicKeys={emim:'乙',bmim:'丁',c2mim:'乙',c4mim:'丁'};
const partner=new Set(Object.values(negative));
function imidazolium(text) {
  const pair=/^\[(EMIM|BMIM|C[24]mim)\]\s*(?:\[(PF6|BF4|FSI|TFSI|NTf2|OTf|Cl|Br)\]|(PF6|BF4|FSI|TFSI|NTf2|OTf))$/i.exec(text);
  if (pair) {
    const code=(pair[2]||pair[3]).toUpperCase();
    const ion=({NTF2:negative.TFSI,OTF:negative.OTf,CL:'氯化',BR:'溴化'})[code]||negative[code];
    return ion+'-1-'+ionicKeys[pair[1].toLowerCase()]+'基-3-甲基-1H-咪唑-3-正离子';
  }
  const part=/(1-(?:[甲乙丙丁戊己庚辛]基)-3-[甲乙丙丁戊己庚辛]基)(?:-1H-)?咪唑(鎓|正离子)?/.exec(text);
  if (!part) return;
  const before=text.slice(0,part.index).replace(/-$/,'');
  const after=text.slice(part.index+part[0].length).replace(/盐$/,'');
  if (before && after) return;
  const word=before||after;
  if (!word && (!part[2] || part[0]!==text)) return;
  if (word && !partner.has(word)) return;
  if (before && text.endsWith('盐')) return;
  return (word?word+'-':'')+part[1]+'-1H-咪唑-3-正离子';
}

const openGroups=new Map([
  ['甲','methyl'],['乙','ethyl'],['丙','propyl'],['异丙','isopropyl'],['丁','butyl'],['叔丁','tert-butyl'],
  ['乙烯','vinyl'],['烯丙','allyl'],['苯','phenyl'],['苄','benzyl'],
  ...halo.map((x,i)=>['氟氯溴碘'[i]+'甲',x+'methyl'])
]);
const acyclic=new Map();
for (const [a,left] of openGroups) for (const [b,right] of openGroups) {
  const full=left+' '+right+' carbonate';
  acyclic.set(a+'基'+b+'基碳酸酯',full);
  acyclic.set('碳酸'+a+'基'+b+'基酯',full);
  if (a===b) acyclic.set('二'+a+'基碳酸酯',full);
  // 乙烯酯 / 丙烯酯 are also names for cyclic diesters. Require an
  // explicit 乙烯基 to attach a vinyl group to just one oxygen.
  if (b!=='乙烯') acyclic.set(a+'基碳酸'+b+'酯',full);
}
for (const [a,b] of [['甲乙','ethyl methyl'],['乙甲','ethyl methyl'],['二甲','dimethyl'],['二乙','diethyl']]) {
  const tag='('+({'甲乙':'EMC','乙甲':'EMC','二甲':'DMC','二乙':'DEC'})[a]+')';
  acyclic.set('碳酸'+a+'酯'+tag,b+' carbonate');
  acyclic.set(b+' carbonate'+tag,b+' carbonate');
}

const aliases = new Map([
  ['碳酸乙烯亚乙酯','4-ethenyl-1,3-dioxolan-2-one'], ['碳酸乙烯亚乙酯(vec)','4-ethenyl-1,3-dioxolan-2-one'],
  ['1,3-二氧戊环','1,3-dioxolane'], ['1,3-二氧五环','1,3-dioxolane'],
  ['1,3-二氧己环','1,3-dioxane'], ['1,4-二氧己环','1,4-dioxane'],
  ['1,3-丙烷磺酸内酯','1,2-oxathiolane 2,2-dioxide'], ['1,3-丙磺酸内酯','1,2-oxathiolane 2,2-dioxide'],
  ['1,3-propane sultone','1,2-oxathiolane 2,2-dioxide'],
  ['1,4-丁烷磺酸内酯','1,2-oxathiane 2,2-dioxide'], ['1,4-丁磺酸内酯','1,2-oxathiane 2,2-dioxide'],
  ['1,4-butane sultone','1,2-oxathiane 2,2-dioxide'],
  ['乙二醇二甲醚','1,2-dimethoxyethane'], ['二乙二醇二甲醚','diglyme'],
  ['三乙二醇二甲醚','triglyme'], ['四乙二醇二甲醚','tetraglyme']
]);
export function electrolyteName(input) {
  const text = input.trim().replace(/[‐‑‒–—−]/g,'-').replace(/(FSI\]?)⁻$/,'$1-');
  if (text==='双(氟磺酰)胺' || text==='二(氟磺酰)胺') return 'bis(fluorosulfonyl)amine';
  // 'Imide' alone is used for both the acid and its conjugate base.
  // Require an explicit ion, a counterion, or an unambiguous N-H form.
  if (/^bis\((?:fluoro|trifluorometh(?:ane|yl))sul(?:f|ph)onyl\)imide$/i.test(text)) return null;
  if (/^bis\(fluorosul(?:f|ph)onyl\)azanide$/i.test(text)) return 'bis(fluorosulfonyl)imide ion';
  const short = shortForms.get(text) || aliases.get(text.toLowerCase());
  if (short) return short;
  const formula = text.replace(/[₀-₉]/g, c=>String(c.charCodeAt(0)-0x2080));
  const imid=imidazolium(formula);
  if (imid) return imid;
  const mixed=acyclic.get(text.replace(/\s+\(/,'('));
  if (mixed) return mixed;
  const unit = /^(Li|Na|K|Rb|Cs|NH4)(PF6|BF4|ClO4|PO2F2|OTf|FSI|TFSI|BOB|DFOB)$/.exec(formula);
  if (unit) return negative[unit[2]]+positive[unit[1]];
  if (/^(?:T?FSI|\[T?FSI\])-$/.test(text)) return negative[text.replace(/[\[\]-]/g,'')]+'根离子';
  if (/^HT?FSI$/.test(text)) return text==='HFSI' ? 'bis(fluorosulfonyl)amine' : 'bis(trifluoromethanesulfonyl)amine';
  const methyl=/^(?:单?([氟氯溴碘])代碳酸二甲酯|(fluoro|chloro|bromo|iodo)dimethyl carbonate)$/i.exec(text);
  if (methyl) return (methyl[2]||halo['氟氯溴碘'.indexOf(methyl[1])])+'methyl methyl carbonate';
  if (/碳酸|硫酸|(?:carbonate|sul(?:f|ph)(?:ate|ite))(?:\s*\([A-Z]+\))?$/i.test(text)) {
    const term = cyclic(text);
    if (term !== undefined) return term;
  }
  return text
    .replace(/1,3-二氧(?:杂)?(?:戊环|五环)(?=-2-酮$)/,'1,3-二氧杂环戊')
    .replace(/1,3-二氧(?:杂)?(?:己环|六环)(?=-2-酮$)/,'1,3-二氧杂环己')
    .replace(/\b(difluoro|bis)oxalatoborate\b/gi,'$1(oxalato)borate')
    .replace(/(?:双|二)(?:\(氟磺酰基?\)|氟磺酰基?)亚胺/g,'双(氟磺酰)亚胺')
    .replace(/(?:双|二)(?:\(三氟甲[烷基]?磺酰基?\)|三氟甲[烷基]?磺酰基?)亚胺/g,'双(三氟甲磺酰)亚胺')
    .replace(/双\(三氟甲烷?\)磺酰亚胺/g,'双(三氟甲磺酰)亚胺')
    .replace(/双\((氟|三氟甲)磺酰\)亚胺([锂钠钾铷铯铵])盐$/,'双($1磺酰)亚胺$2')
    .replace(/\bbis\((?:trifluoromethane|trifluoromethyl)sul(?:f|ph)onyl\)imide(?= ion$|[)\]}]|$)/gi,
      (part,at)=>at||at+part.length<text.length?'bis(trifluoromethanesulfonyl)azanide':part)
    .replace(/\bbis\(fluorosul(?:f|ph)onyl\)azanide\b/gi,'bis(fluorosulfonyl)imide');
}
