// Optional retained names. Candidate structures are assembled from the named
// residues or the Fischer configuration, then checked against the complete
// isomeric structure from the drawing. A substructure hit alone never names it.
import { rdkit, canonicalSmiles as canonical, withMol } from './rdkit.js';
import { symbolOf } from './elements.js';
import { extendedSugar } from './naming-carbohydrates.js';
import { nucleosideName } from './naming-nucleosides.js';

// The OH side in the Fischer projection, beginning just after the carbonyl.
// The L series has the opposite configuration at every centre.
const sugars = [
  ['gluc', '葡萄糖', 'RLRR'], ['galact', '半乳糖', 'RLLR'], ['mann', '甘露糖', 'LLRR'],
  ['rib', '核糖', 'RRR'], ['arabin', '阿拉伯糖', 'LRR'], ['xyl', '木糖', 'RLR'],
  ['fruct', '果糖', 'LRR', 2],
];

function sugarName(input, target) {
  const carbons = input.atoms.filter(a => a.el === 'C').length;
  const oxygens = input.atoms.filter(a => a.el === 'O').length;
  const alkyl = carbons - oxygens;
  if (input.atoms.some(a => !['C', 'O', 'H'].includes(a.el)) ||
      ![5, 6].includes(oxygens) || alkyl < 0 || alkyl > 2) return null;
  const open = input.bonds.some(b => b.order === 2);
  if (open && alkyl) return null;
  const tetra = clockwise => clockwise ? '[C@@H]' : '[C@H]';
  for (const [stem, chinese, fischer, carbonyl = 1] of sugars) {
    const first = carbonyl + 1;
    if (fischer.length + first !== oxygens) continue;
    for (const series of ['D', 'L']) {
      const left = i => (fischer[i - first] === 'L') !== (series === 'L');
      const hydroxylated = (start, end) => {
        let chain = '';
        for (let i = start; i <= end; i++) chain += tetra(left(i)) + '(O)';
        return chain;
      };
      if (open) {
        const keto = carbonyl === 2;
        if (canonical((keto ? 'OCC(=O)' : 'O=C') + hydroxylated(first, oxygens - 1) + 'CO') === target) {
          return { en: (keto ? 'keto-' : 'aldehydo-') + series + '-' + stem + 'ose', zh: series + '-' + chinese + (keto ? '（开链酮式）' : '（开链醛式）') };
        }
        continue;
      }
      for (const ringSize of [5, 6]) {
        const closure = carbonyl + ringSize - 2;
        // The chain closes to the ring oxygen. At the closing carbon, passing
        // the remaining carbon chain before O swaps its order versus Fischer.
        const tail = closure === oxygens ? 'CO1'
          : tetra(!left(closure)) + '(' + hydroxylated(closure + 1, oxygens - 1) + 'CO)O1';
        for (const anomer of ['α', 'β']) {
          const clockwise = (anomer === 'α') === (series === 'D');
          const alkylChain = 'C'.repeat(alkyl);
          const start = carbonyl === 1 ? alkylChain + 'O' + tetra(clockwise) + '1'
            : 'OC' + (clockwise ? '[C@@]' : '[C@]') + '1(O' + alkylChain + ')';
          const smiles = start + hydroxylated(first, closure - 1) + tail;
          if (canonical(smiles) !== target) continue;
          const prefix = anomer + '-' + series + '-';
          const ring = ringSize === 5 ? 'furan' : 'pyran';
          const en = ['', 'methyl ', 'ethyl '][alkyl] + prefix + stem + 'o' + ring + (alkyl ? 'oside' : 'ose');
          const zh = prefix + (ringSize === 5 ? '呋喃' : '吡喃') + chinese + ['', '甲苷', '乙苷'][alkyl];
          return { en, zh };
        }
      }
    }
  }
  return null;
}

// side is written outward from Cα. A marked side-chain centre in the listed
// SMILES is the common L form. Reversing both centres produces the D form.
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
].map(([name, zh, side, yl]) => ({ name, zh, side, yl: yl || name.replace(/ine$/, 'yl') }));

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
const gammaGlu={...residues.find(r=>r.name==='glutamic acid'), gamma:true};
residues.push(gammaGlu);
const allo = r => {
  if(!['isoleucine','threonine'].includes(r.name)||r.modEn) return null;
  return {...r, name:'allo'+r.name, zh:'别'+r.zh, yl:'allo'+r.yl,
    side:r.side.replace(/@@?/g,m=>m==='@'?'@@':'@')};
};

function residueSmiles(r, series) {
  if(r.gamma) return 'N'+(series==='L'?'[C@H]':'[C@@H]')+'(C(=O)O)CCC(=O)';
  const n = r.name === 'proline' ? 'N1' : 'N';
  if (!r.side) return 'NCC(=O)';
  const side = series === 'D' ? r.side.replace(/@@?/g, m => m === '@' ? '@@' : '@') : r.side;
  return n + (series === 'L' ? '[C@@H]' : '[C@H]') + '(' + side + ')C(=O)';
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
  for (const r of residues) {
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
  if (!units.length || units.length > 6) return null;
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
  if (!starts.length && units.length===2 && units.every(u=>!u.r.gamma) &&
      linked(units[0].carbonyl,units[1].n) && linked(units[1].carbonyl,units[0].n)) {
    const pair=units.sort((a,b)=>a.r.name.localeCompare(b.r.name,'en'));
    pair.cyclic=true;
    return pair;
  }
  if (starts.length !== 1) return null;
  const sequence = [starts[0]];
  while (sequence.length < units.length) {
    const next = units.filter(v => !sequence.includes(v) && linked(sequence.at(-1).carbonyl, v.n));
    if (next.length !== 1) return null;
    sequence.push(next[0]);
  }
  return sequence;
}

const nTermini = [
  { smiles: '', count: 0, en: '', zh: '' },
  { smiles: 'CC(=O)', count: 3, en: 'acetyl', zh: '乙酰' },
  { smiles: 'CC(C)(C)OC(=O)', count: 7, en: '(tert-butoxycarbonyl)', zh: '(叔丁氧羰基)' },
  { smiles:'c1ccccc1COC(=O)', count:10,en:'(benzyloxycarbonyl)',zh:'(苄氧羰基)' },
  { smiles:'O=C(OCC1c2ccccc2-c2ccccc21)', count:17,en:'[(9H-fluoren-9-yl)methoxycarbonyl]',zh:'[(9H-芴-9-基)甲氧羰基]' },
];
const cTermini = [
  { smiles: 'O', count: 1 }, { smiles: 'N', count: 1 },
  { smiles: 'OC', count: 2, en: 'methyl', zh: '甲' },
  { smiles: 'OCC', count: 3, en: 'ethyl', zh: '乙' },
  { smiles:'OC(C)(C)C',count:5,en:'tert-butyl',zh:'叔丁' },
  { smiles:'OCc1ccccc1',count:8,en:'benzyl',zh:'苄' },
  { smiles:'NC',count:2,amide:true,en:'N¹-methyl',zh:'N¹-甲基' },
];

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
      chinese += (diacid ? '1-' : '') + cCap.zh + '酯';
    }
    const modEn=[r.modEn,last&&cCap.amide&&cCap.en].filter(Boolean).join('-');
    const modZh=[r.modZh,last&&cCap.amide&&cCap.zh].filter(Boolean).join('-');
    const join=(mod,word)=>mod?(i?'-':'')+mod+(s?'-':'')+stereo.replace(/^-/,'')+word:stereo+word;
    en+=join(modEn,english);
    zh+=join(modZh,chinese);
  }
  if (nCap.en) {
    const first = sequence[0].r;
    // For amino acids with an additional nitrogen identify the alpha amino
    // nitrogen by its substitution locant; e.g. N²-acetyl-L-lysine.
    const explicitN = /[Nn]/.test(first.side) || (sequence.length === 1 && (cCap.smiles === 'N'||cCap.amide));
    const nitrogen = explicitN ? (first.name === 'proline' ? 'N¹-' : 'N²-') : 'N-';
    const sep = series[0] || /^N[¹²³⁴⁵⁶⁷⁸⁹⁰]*-/.test(en) ? '-' : '';
    en = nitrogen + nCap.en + sep + en;
    zh = nitrogen + nCap.zh + sep + zh;
  }
  if (cCap.en&&!cCap.amide) en = (sequence.at(-1).r.name.endsWith('ic acid') ? '1-' : '') + cCap.en + ' ' + en;
  return { en, zh };
}

function peptideName(input, target, sulfurPositions=null, structure=target) {
  const charged = input.atoms.filter(a => a.charge);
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
        const rotations=[chosen,chosen.slice().reverse()].map(list=>{
          const prefix=(s,i)=>s?(i?'-':'')+s+'-':'';
          return {en:'cyclo('+list.map(({r,s},i)=>prefix(s,i)+r.yl).join('')+')',
            zh:'环('+list.map(({r,s},i)=>prefix(s,i)+(r.zh.endsWith('酸')?r.zh.slice(0,-1)+'酰':r.zh+'酰')).join('')+')'};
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

export function biochemicalName({ input, smiles, biochemicalSalt }) {
  if (!rdkit()) return {ok:false,reason:'化学引擎暂不可用，请在恢复后重试'};
  if (!smiles || !input?.atoms?.length || input.relativeConfiguration || input.unknownStereo ||
      input.atoms.some(a => a.iso || a.rad)) {
    return { ok: false, reason: '此专用名需要无核素标记且构型可核对的单一结构' };
  }
  const name = biochemicalSalt ? peptideSalt(smiles,biochemicalSalt) : nucleosideName(input, smiles)
    || (input.atoms.some(a => a.el === 'N') ? peptideName(input, smiles) : sugarName(input, smiles))
    || extendedSugar(input,smiles)
    || (input.atoms.filter(a=>a.el==='S').length>=2 && disulfideName(smiles));
  if (!rdkit()) return {ok:false,reason:'化学引擎暂不可用，请在恢复后重试'};
  return name ? { ok: true, ...name } : { ok: false, reason: '当前糖、氨基酸、短肽与核苷（酸）专用规则未覆盖所画结构、构型或电荷状态' };
}
