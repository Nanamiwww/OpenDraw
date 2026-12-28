// IUPAC RC-81.2.4 (aminoxyls) and Blue Book P-75 (radical ions).
// Each transformation keeps the drawn atoms and hydrogen counts. Formal
// electron addition/removal never represents protonation of either oxygen.
import { chemicalPattern, matchesPattern } from './naming-graph-pattern.js';
import { arylArms, arylCentreName } from './naming-aryl-radicals.js';

const namedStates = [
  ...[['ethane','乙烷'],['propane','丙烷'],['butane','丁烷'],['pentane','戊烷'],['hexane','己烷'],['heptane','庚烷'],['octane','辛烷']].map(
    ([en,zh],i)=>['[CH2:2]'+'C'.repeat(i)+'[CH2:2]',en+'-1,'+(i+2)+'-diyl',zh+'-1,'+(i+2)+'-二基']),
  ['C[n+]1ccc([C:2]2C=CN(C)C=C2)cc1','methyl viologen radical cation','甲基紫精自由基阳离子'],
  ['CC[n+]1ccc([C:2]2C=CN(CC)C=C2)cc1','ethyl viologen radical cation','乙基紫精自由基阳离子'],
  ['[C:2]1(SC=CS1)C2=[S+]C=CS2','tetrathiafulvalene radical cation','四硫富瓦烯自由基阳离子'],
  ['[C-](C#N)(C#N)c1ccc([C:2](C#N)C#N)cc1','7,7,8,8-tetracyanoquinodimethane radical anion','7,7,8,8-四氰基对苯醌二甲烷自由基阴离子'],
  ['[NH+:2]1c2ccccc2Sc2ccccc21','10H-phenothiazine radical cation','10H-吩噻嗪自由基阳离子'],
  ['C[N+:2]1c2ccccc2Sc2ccccc21','10-methyl-10H-phenothiazine radical cation','10-甲基-10H-吩噻嗪自由基阳离子'],
  ['[CH2:2]c1ccc([CH2:2])cc1','benzene-1,4-diylbis(methyl radical)','1,4-苯二基双(甲基自由基)'],
  ['[CH2:2]c1cccc([CH2:2])c1','benzene-1,3-diylbis(methyl radical)','1,3-苯二基双(甲基自由基)'],
].map(([s,en,zh])=>({pattern:chemicalPattern(s),smiles:s.replaceAll(':2]',']'),en,zh}));

const proxyl = [];
for(const [branch,en,zh] of [['','',''],['(O)','hydroxy','羟基'],['(N)','amino','氨基'],
  ['(OC)','methoxy','甲氧基'],['(F)','fluoro','氟'],['(Cl)','chloro','氯'],['(Br)','bromo','溴'],['(=O)','oxo','氧代']]) {
  for(const isotope of [false,true]) {
    const n=isotope?'[15N]':'N', label=isotope?'(1-¹⁵N)':'';
    const name=en==='oxo'?'2,2,5,5-tetramethyl-3-oxo':(en?'3-'+en+'-':'')+'2,2,5,5-tetramethyl';
    const nameZh=en==='oxo'?'2,2,5,5-四甲基-3-氧代':(zh?'3-'+zh+'-':'')+'2,2,5,5-四甲基';
    proxyl.push({smiles:'CC1(C)CC'+branch+'C(C)(C)'+n+'1[O]',pattern:chemicalPattern('CC1(C)CC'+branch+'C(C)(C)'+n+'1[O:2]'),
      en:name+label+'pyrrolidin-1-oxyl',zh:'('+nameZh+label+'吡咯烷-1-基)氧基自由基',chiral:!!branch&&en!=='oxo'});
  }
}
const tempoCore = {
  atoms: [['N',0],['C',0],['C',2],['C',2],['C',2],['C',0],['O',0],['C',3],['C',3],['C',3],['C',3]],
  bonds: [[0,1,1],[1,2,1],[2,3,1],[3,4,1],[4,5,1],[5,0,1],[0,6,1],[1,7,1],[1,8,1],[5,9,1],[5,10,1]],
};
const tempoRows = [
  ['', '', []], ['hydroxy','羟基',[['O',1,1]]], ['oxo','氧代',[['O',0,2]]],
  ['amino','氨基',[['N',2,1]]], ['methoxy','甲氧基',[['O',0,1],['C',3,1]]],
  ['ethoxy','乙氧基',[['O',0,1],['C',2,1],['C',3,1]]],
  ...[['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘']].map(
    ([el,en,zh]) => [en,zh,[[el,0,1]]]),
].map(([en,zh,chain]) => {
  const atoms = tempoCore.atoms.map(([el,h]) => [el,h,0]), bonds = [...tempoCore.bonds];
  let previous = 3;
  for (const [el,h,order] of chain) {
    if (previous === 3) atoms[3][1] -= order;
    bonds.push([previous,atoms.length,order]); previous = atoms.length; atoms.push([el,h,0]);
  }
  const methyl = '2,2,6,6-tetramethyl';
  const afterMethyl = en && en > 'methyl';
  const prefix = afterMethyl ? methyl + '-4-' + en : (en ? '4-' + en + '-' : '') + methyl;
  const methylZh = '2,2,6,6-四甲基';
  const prefixZh = afterMethyl ? methylZh + '-4-' + zh : (zh ? '4-' + zh + '-' : '') + methylZh;
  const branch=chain.length?'('+chain.map(([el,,order])=>(order===2?'=':'')+el).join('')+')':'';
  return { smiles:'CC1(C)CC'+branch+'CC(C)(C)N1[O]', graph:{atoms,bonds}, en:prefix + 'piperidin-1-oxyl', zh:'(' + prefixZh + '哌啶-1-基)氧基自由基' };
});

const total = a => a.h + a.nb.reduce((s,e) => s + e.o, 0);
const carbonyl = (at, i) => at[i].el === 'C' && at[i].nb.some(e => e.o === 2 && at[e.to].el === 'O');
function belongsToImide(at, c) {
  return at[c].nb.some(e => e.o === 1 && at[e.to].el === 'N' &&
    at[e.to].nb.some(f => f.to !== c && f.o === 1 && carbonyl(at, f.to)));
}
// A six-membered carbon ring, traversed in both directions, identifies the
// ortho/para carbonyl pair independently of atom numbering and Kekulé form.
function quinoneRings(at, start) {
  const found = [];
  function walk(path) {
    const node = at[path.at(-1)];
    if (path.length === 6) {
      if (node.nb.some(e => e.to === start)) found.push(path);
      return;
    }
    for (const e of node.nb) {
      if ([1,2].includes(e.o) && at[e.to].el === 'C' && !path.includes(e.to)) walk([...path,e.to]);
    }
  }
  walk([start]); return found;
}
function isQuinone(at, i) {
  return quinoneRings(at,i).some(r => [1,3,5].some(k => carbonyl(at,r[k]) &&
    r.every(j => total(at[j]) === 4 && at[j].nb.some(e => e.o === 2))));
}

// Relocate the electron only along a short alternating carbon path. Every
// accepted transfer is a sequence of bond-order shifts with identical sigma
// connectivity, H counts, total charge and radical count.
function shiftedGraphs(G, start, end, first, last) {
  const result=[];
  function walk(path, expected) {
    const i=path.at(-1);
    if(i===end) {
      if(path.length<2 || expected===last) return;
      const at=G.at.map(a=>({...a,nb:a.nb.map(e=>({...e}))}));
      for(let k=1;k<path.length;k++) {
        const a=path[k-1],b=path[k];
        for(const [x,y] of [[a,b],[b,a]]) {
          const e=at[x].nb.find(e=>e.to===y); e.o=3-e.o;
        }
      }
      result.push({...G,at});
      return;
    }
    if(path.length>=7) return;
    for(const e of G.at[i].nb) if(e.o===expected && G.at[e.to].el==='C' && !path.includes(e.to))
      walk([...path,e.to],3-expected);
  }
  walk([start],first);
  return result;
}

function phenoxylResonance(G,r,lang) {
  if(G.at[r].el!=='C') return null;
  const names=new Set();
  for(const [o,a] of G.at.entries()) {
    if(a.el!=='O' || a.h || a.nb.length!==1 || a.nb[0].o!==2) continue;
    const c=a.nb[0].to;
    for(const {at} of shiftedGraphs(G,c,r,1,1)) {
      at[r].rad=0; at[o].rad=1;at[o].nb[0].o=1;at[c].nb.find(e=>e.to===o).o=1;
      const name=arylCentreName(at,o,lang);
      if(name) names.add(name);
    }
  }
  return names.size===1?[...names][0]:null;
}

export function nameRadical(G, lang, { matchGraph, nameParent, refuse }) {
  const { at } = G;
  const radical = at.flatMap((a,i) => a.rad ? [i] : []);
  const result = name => ({name,zv:new Set()});
  const ids=at.map((_,i)=>i);
  if(G.unknownStereo || at.some(a=>Object.keys(a.hiso).length)) refuse('暂不支持该自由基的构型或氢同位素标记');
  if(!G.units && !G.cipA.size && !G.cipB.size) {
    const state=namedStates.find(t=>matchesPattern(at,ids,t.pattern));
    if(state) return result(state[lang]);
  }
  if (radical.length !== 1 || at[radical[0]].rad !== 1) refuse('暂限一个明确标出的单电子自由基中心');
  const r = radical[0], atom = at[r];
  const charges = at.flatMap((a,i) => a.charge ? [i] : []);
  if(!charges.length && atom.el==='O') {
    const ring=proxyl.find(t=>matchesPattern(at,ids,t.pattern));
    if(ring && (!G.units || (ring.chiral && G.units===1 && !G.cipB.size))) {
      const descriptors=[...G.cipA];
      if(descriptors.length && (descriptors.length!==1 || !/^[RS]$/.test(descriptors[0][1]) || at[descriptors[0][0]].h!==1))
        refuse('无法把该构型归属到吡咯烷环的3位');
      return result((descriptors.length?'(3'+descriptors[0][1]+')-':'')+ring[lang]);
    }
  }
  const nitrogenLabel = at.filter(a=>a.iso).length===1 && atom.el==='O' &&
    atom.nb.length===1 && at[atom.nb[0].to].el==='N' && at[atom.nb[0].to].iso===15;
  if (G.units || at.some(a=>a.iso) && !(nitrogenLabel && atom.el==='O' && !charges.length))
    refuse('暂不支持含该构型或核素标记的自由基命名');
  if (!charges.length && atom.el === 'O' && !atom.h && atom.nb.length === 1 &&
      atom.nb[0].o === 1 && at[atom.nb[0].to].el === 'N') {
    const entry = tempoRows.find(t => matchGraph(G,t.graph));
    if (entry) return result(nitrogenLabel ? entry[lang].replace(lang==='en'?'piperidin':'哌啶','(1-¹⁵N)$&') : entry[lang]);
  }
  if(nitrogenLabel) refuse('该含核素自由基暂未支持');
  if(!charges.length) {
    const name=arylCentreName(at,r,lang) || phenoxylResonance(G,r,lang);
    if(name) return result(name);
    const hydroxy=atom.nb.filter(e=>e.o===1 && at[e.to].el==='O' && at[e.to].h===1 && at[e.to].nb.length===1);
    const aryl=atom.nb.filter(e=>e.o===1 && at[e.to].el==='C');
    if(atom.el==='C' && !atom.h && hydroxy.length===1 && aryl.length===2) {
      const arms=arylArms(at,r,aryl.map(e=>e.to));
      if(arms?.seen.size===at.length-1 && arms.arms.every(a=>!a.en))
        return result(lang==='en'?'hydroxydiphenylmethyl radical':'羟基二苯基甲基自由基');
    }
  }
  if(charges.length===1 && charges[0]===r && atom.el==='N' && atom.charge===1 && !atom.h &&
      atom.nb.length===3 && atom.nb.every(e=>e.o===1)) {
    const arms=arylArms(at,r,atom.nb.map(e=>e.to));
    if(arms?.seen.size===at.length) {
      const neutral={...G,at:at.map((a,i)=>i===r?{...a,charge:0,rad:0}:a)};
      const name=nameParent(neutral,lang);
      return {name:name.name+(lang==='en'?' radical cation':'自由基阳离子'),zv:name.zv};
    }
  }
  if (charges.length !== 1 || at[charges[0]].charge !== -1) refuse('该自由基的电荷或连接方式暂未支持');
  const q = charges[0], oxygen = at[q];
  if (oxygen.el !== 'O' || oxygen.h || oxygen.nb.length !== 1 || oxygen.nb[0].o !== 1)
    refuse('该自由基阴离子的负电荷位置尚未覆盖。请核对电荷、自由基和键型');
  const c = oxygen.nb[0].to;
  if (at[c].el !== 'C') refuse('负氧须连接到可还原羰基的碳');
  const parent = { ...G, at:at.map(a => ({ ...a, rad:0, charge:0, nb:a.nb.map(e => ({ ...e })) })) };
  const change = (i,j,o) => {
    parent.at[i].nb.find(e => e.to === j).o = o;
    parent.at[j].nb.find(e => e.to === i).o = o;
  };
  change(q,c,2);
  if (r === c && total(at[c]) === 3) {
    const aryl=at[c].nb.filter(e=>e.to!==q && e.o===1 && at[e.to].el==='C');
    const ketone=aryl.length===2 && arylArms(at,c,aryl.map(e=>e.to))?.seen.size===at.length-1;
    if (!ketone && !belongsToImide(parent.at,c) && !isQuinone(parent.at,c)) refuse('该羰基自由基阴离子的母体暂未支持');
  } else if(atom.el==='C' && total(atom)===3) {
    // Move an explicitly ring-localised electron back to an imide/quinone
    // carbonyl. Only an unambiguous named closed-shell parent is accepted.
    const names=new Map();
    for(const graph of shiftedGraphs(parent,c,r,2,1)) {
      if(!belongsToImide(graph.at,c) && !isQuinone(graph.at,c)) continue;
      if(graph.at.some(a=>a.el==='C' && total(a)!==4)) continue;
      const n=nameParent(graph,lang); names.set(n.name,n);
    }
    if(names.size!==1) refuse('这个离域自由基的羰基母体无法唯一核对');
    const n=[...names.values()][0];
    return {name:n.name+(lang==='zh'?'自由基阴离子':' radical anion'),zv:n.zv};
  } else {
    if (atom.el !== 'O' || atom.h || atom.nb.length !== 1 || atom.nb[0].o !== 1) refuse('该自由基中心与羰基的关系暂未支持');
    const end = atom.nb[0].to;
    // In an aryl semiquinone a path beginning and ending in a double
    // bond shifts to single/double/single to restore both carbonyls.
    const paths = quinoneRings(at,c).map(ring => ring.slice(0,ring.indexOf(end)+1));
    const path = paths.find(p => [2,4,6].includes(p.length) && p.slice(1).every(
      (j,i) => at[p[i]].nb.find(e => e.to === j).o === (i % 2 ? 1 : 2)));
    if (!path) refuse('尚未支持这一醌自由基的键序或位次');
    for (let i=1;i<path.length;i++) change(path[i-1],path[i],i % 2 ? 1 : 2);
    change(r,end,2);
    if (!isQuinone(parent.at,c)) refuse('未识别出邻醌或对醌羰基对');
  }
  const neutral = nameParent(parent,lang);
  return { name:neutral.name + (lang === 'zh' ? '自由基阴离子' : ' radical anion'), zv:neutral.zv };
}

// The same curated whole structures in both directions. Return the
// valence-deficient SMILES atom, never the private pattern map number.
const stateNames=new Map();
for(const {smiles,en,zh} of [...namedStates,...proxyl,...tempoRows]){
  stateNames.set(en.toLowerCase(),smiles);
  stateNames.set(zh.toLowerCase(),smiles);
}
for(const {smiles,en,zh} of tempoRows){
  for(const name of [en.toLowerCase(),zh])
    stateNames.set(name.replace(/piperidin|哌啶/,'(1-¹⁵N)$&').toLowerCase(),smiles.replace('N1[O]','[15N]1[O]'));
}
export function spinStructure(text){
  // Short aminoxyl spelling in the lookup box. Resolve only complete
  // listed radicals and keep the systematic name on the canvas.
  const name=text.trim().replace(/\(1-15N\)/gi,'(1-¹⁵N)')
    .replace(/^((?:\(3[RS]\)-)?)(.+(?:哌啶|吡咯烷)-1)-氧自由基$/,'$1($2-基)氧基自由基');
  const plain=stateNames.get(name.toLowerCase());
  if(plain)return plain;
  const match=/^\(3([RS])\)-(.+)$/.exec(name);
  if(!match)return null;
  const entry=proxyl.find(t=>t.chiral&&(t.en.toLowerCase()===match[2].toLowerCase()||t.zh===match[2]));
  // At C3 the non-carbon substituent precedes C2, C4 and H in CIP
  // order for each of the listed derivatives, including 15N forms.
  return entry?.smiles.replace('CC(',match[1]==='R'?'C[C@@H](':'C[C@H](')||null;
}
