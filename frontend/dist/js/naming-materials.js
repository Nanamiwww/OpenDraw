// Numbered parent matching for material scaffolds and protected intermediates.
// Every bond leaving a numbered vertex must replace an actual parent H.
import { benzenoidSite } from './naming-aryl-sites.js';
import { yliumParents,yliumAnion,yliumEnd } from './naming-ylium.js';
import { bondingScaffolds,bondingArm } from './naming-bonding-r22.js';
import { materialScaffolds } from './naming-material-scaffolds.js';
import { optoelectronicScaffolds } from './naming-optoelectronic-scaffolds.js';
import { chromophores } from './naming-chromophores-r21.js';
import { spiroComponents } from './naming-spiro-parts-r22.js';
import { additionalScaffolds } from './naming-scaffolds-r22.js';
import { cyclicReagents } from './naming-heterocycles-r21.js';
import { extendedScaffolds } from './naming-materials-r20.js';
import { chemicalPattern, matchesPattern } from './naming-graph-pattern.js';
import { functionalArm, materialSuffix } from './naming-material-functions.js';

function prepare([en, zh, kind, atoms, bonds]) {
  const nodes = atoms.split(' ').map(s => {
    const [el, h, q, loc, pi = 0] = s.split('/');
    return { el, h: +h, q: +q, loc: loc === '-' ? null : loc.replaceAll("'",'′'), pi: +pi, bonds: [] };
  });
  for (const edge of bonds.split(' ')) {
    const [, a, op, b] = /^(\d+)([~=\-#])(\d+)$/.exec(edge);
    const order = { '~':0, '-':1, '=':2, '#':3 }[op];
    nodes[a].bonds.push({ id:+b, order });
    nodes[b].bonds.push({ id:+a, order });
  }
  const elementCounts = new Map();
  for (const {el} of nodes) elementCounts.set(el, (elementCounts.get(el) || 0) + 1);
  const cycles=bonds.split(' ').length+1-nodes.length;
  // Hydrogen replacements by pendant single bonds preserve the sum of H
  // and heavy-atom degree. The least frequent site is an inexpensive filter.
  const anchors=nodes.filter(n=>n.el!=='C' && n.el!=='O' && n.el!=='N')
    .map(n=>n.el+':'+(n.bonds.length+n.h));
  // Total degree, charge and number of pi bonds are invariant when
  // replacing a parent H by a single bond. Filter on multiplicity too.
  const demand = new Map();
  if (kind === 'optoelectronic'||kind==='bonding') for (const n of nodes) {
    n.key=siteKey(n.el,n.q,n.bonds.length+n.h,n.pi+n.bonds.reduce((v,b)=>v+Math.max(0,b.order-1),0));
    demand.set(n.key,(demand.get(n.key)||0)+1);
  }
  return { en, zh, kind, nodes, elementCounts, cycles, anchors, demand:[...demand] };
}
function siteKey(el,q,degree,excess) { return el+'/'+q+'/'+degree+'/'+excess; }
const parents = [...materialScaffolds, ...optoelectronicScaffolds, ...extendedScaffolds,...cyclicReagents,...chromophores,...additionalScaffolds,...bondingScaffolds].map(prepare).sort((a,b)=>b.nodes.length-a.nodes.length);
const num = v => +(/^\d+/.exec(v)?.[0] || 0);
const byLoc = (a,b) => num(a) - num(b) || (a < b ? -1 : a > b ? 1 : 0);
const compare = (as,bs) => {
  for (let i=0; i<Math.min(as.length,bs.length); i++) {
    const diff=byLoc(as[i],bs[i]);
    if (diff) return diff;
  }
  return as.length-bs.length;
};
const halo = {F:['fluoro','氟'],Cl:['chloro','氯'],Br:['bromo','溴'],I:['iodo','碘']};
const word = (en,zh) => ({en,zh,st:new Set(),zv:[]});
const prefixed = (prefix,base) => prefix ? prefix + (/^\d/.test(base) ? '-' : '') + base : base;

function match(t,G,accept,bySite) {
  const {at} = G;
  if (t.nodes.length > at.length) return;
  const choices = t.nodes.map(n => n.key ? bySite.get(n.key).filter(i=>{
    const extra=at[i].nb.length-n.bonds.length;
    return extra>=0 && (!extra || n.loc);
  }) : at.flatMap((a,i) => {
    if (a.el !== n.el && !(t.kind === 'thio' && n.el === 'O' && a.el === 'S')) return [];
    const extra = a.nb.length - n.bonds.length;
    return a.charge === n.q && !a.rad && extra >= 0 && (!extra || n.loc) && a.h + extra === n.h ? [i] : [];
  }));
  if (choices.some(c => !c.length)) return;
  const next = [], usedNodes = new Set();
  while (next.length < t.nodes.length) {
    const rank = n => [t.nodes[n].bonds.filter(b=>usedNodes.has(b.id)).length, -choices[n].length, t.nodes[n].bonds.length];
    const pick = t.nodes.map((_,i)=>i).filter(i=>!usedNodes.has(i)).sort((i,j)=>{
      const a=rank(i), b=rank(j); return b[0]-a[0] || b[1]-a[1] || b[2]-a[2];
    })[0];
    usedNodes.add(pick); next.push(pick);
  }
  const map=Array(t.nodes.length).fill(-1), occupied=new Set();
  let attempts=0, complete=true;
  function visit(depth) {
    if (depth === next.length) {
      for (const [i, n] of t.nodes.entries()) {
        const a=at[map[i]];
        if (n.bonds.filter(b=>!b.order && a.nb.find(x=>x.to===map[b.id])?.o===2).length !== n.pi) return;
        // No extra internal edge may masquerade as a substituent.
        if (a.nb.filter(b=>occupied.has(b.to)).length !== n.bonds.length) return;
      }
      accept([...map]); return;
    }
    const node=next[depth], n=t.nodes[node];
    const link=n.bonds.find(b=>map[b.id]>=0);
    const candidates=link ? at[map[link.id]].nb.map(x=>x.to).filter(id=>choices[node].includes(id)) : choices[node];
    for (const id of candidates) {
      if (++attempts>45000) { complete=false; return; }
      if (occupied.has(id) || !n.bonds.every(b=>{
        if (map[b.id]<0) return true;
        const order=at[id].nb.find(x=>x.to===map[b.id])?.o;
        return b.order ? b.order===order : order===1 || order===2;
      })) continue;
      map[node]=id; occupied.add(id); visit(depth+1); occupied.delete(id); map[node]=-1;
      if (!complete) return;
    }
  }
  visit(0);
  return complete;
}

// The bracketed boron has its third bond to the parent. The two oxygen
// neighbours, their substituents and the ring closure are all part of the arm.
const boronArms = [
  ['[B](O)O','borono','硼酸基',false],
  ['[B]1OCCO1','1,3,2-dioxaborolan-2-yl','1,3,2-二氧硼杂环戊烷-2-基',true],
  ['[B]1OCCCO1','1,3,2-dioxaborinan-2-yl','1,3,2-二氧硼杂环己烷-2-基',true],
  ['[B]1OC(C)(C)C(C)(C)O1','4,4,5,5-tetramethyl-1,3,2-dioxaborolan-2-yl','4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基',true],
  ['[B]1Oc2ccccc2O1','1,3,2-benzodioxaborol-2-yl','1,3,2-苯并二氧硼杂环戊烯-2-基',true],
  ['[B]1OCC(C)(C)CO1','5,5-dimethyl-1,3,2-dioxaborinan-2-yl','5,5-二甲基-1,3,2-二氧硼杂环己烷-2-基',true]
].map(([smiles,en,zh,compound])=>({pattern:chemicalPattern(smiles),nm:{...word(en,zh),compound}}));

function couplingArm(G,root,owner,ids,api) {
  const atom=G.at[root];
  if (atom.el==='B') {
    const found=boronArms.find(arm=>matchesPattern(G.at,ids,arm.pattern));
    // A matched cyclic boronate is a fully accounted ring substituent.
    // It need not displace the parent carbonitrile. The open B(OH)₂
    // acid is not such a ring and still requires the seniority check.
    return found ? {...found.nm,atoms:ids,functional:found.nm.compound} : null;
  }
  if (atom.h || atom.charge || atom.nb.length!==4) return null;
  const bonds=atom.nb.filter(b=>b.to!==owner);
  if (bonds.some(b=>b.o!==1 || G.at[b.to].el!=='C')) return null;
  const groups=bonds.map(b=>api.sub(G,b.to,root));
  if (!groups.every(g=>g.en===groups[0].en) || 1+groups.reduce((n,g)=>n+g.atoms.length,0)!==ids.length) return null;
  const grouped=api.mono(groups), tin=atom.el==='Sn';
  return {...word(grouped.en+(tin?'stannyl':'silyl'),grouped.zh && grouped.zh+(tin?'锡基':'硅基')),compound:true,
    st:new Set(groups.flatMap(g=>[...g.st])),zv:groups.flatMap(g=>g.zv||[]),atoms:ids};
}

const cyclicAmino=[
  ['[N:1]1CCC1','azetidin-1-yl','氮杂环丁烷-1-基'],
  ['[N:1]1CCCC1','pyrrolidin-1-yl','吡咯烷-1-基'],
  ['[N:1]1CCCCC1','piperidin-1-yl','哌啶-1-基'],
  ['[N:1]1CCOCC1','morpholin-4-yl','吗啉-4-基'],
  ['[N:1]1CCSCC1','thiomorpholin-4-yl','硫吗啉-4-基'],
  ['[N:1]1CCNCC1','piperazin-1-yl','哌嗪-1-基'],
  ['[N:1]1CCN(C)CC1','4-methylpiperazin-1-yl','4-甲基哌嗪-1-基'],
  ['[N:1]1CCCCCC1','azepan-1-yl','氮杂环庚烷-1-基']
].map(([s,en,zh])=>({pattern:chemicalPattern(s),en,zh}));
function heteroAmino(G,root,owner,ids,api) {
  const n=G.at[root];
  if (n.charge || n.h+n.nb.length!==3 || n.nb.some(b=>b.o!==1)) return null;
  const cyclic=cyclicAmino.find(r=>matchesPattern(G.at,ids,r.pattern,new Set([root])));
  if (cyclic) return {...word(cyclic.en,cyclic.zh),atoms:ids,compound:true};
  const bonds=n.nb.filter(b=>b.to!==owner);
  if (!bonds.length || bonds.some(b=>G.at[b.to].el!=='C')) return null;
  const groups=bonds.map(b=>api.sub(G,b.to,root));
  if (1+groups.reduce((n,g)=>n+g.atoms.length,0)!==ids.length) return null;
  const g=api.mono(groups,true);
  return {...word(g.en+'amino',g.zh && g.zh+'氨基'),compound:true,atoms:ids,
    st:new Set(groups.flatMap(g=>[...g.st])),zv:groups.flatMap(g=>g.zv||[])};
}

function externalArm(G, root, owner, api, optoelectronic, ids, ringHydride, ionic=false) {
  const a=G.at[root], h=halo[a.el];
  if (h && !a.h && !a.charge && !a.iso && !Object.keys(a.hiso||{}).length && a.nb.length===1)
    return {...word(...h),atoms:[root]};
  if (a.nb.length===1 && !a.charge && !a.rad && !a.iso && !Object.keys(a.hiso||{}).length) {
    if (a.el==='N' && a.h===2) return {...word('amino','氨基'),suffix:'amine',atoms:[root]};
    if (a.el==='O' && a.h===1) return {...word('hydroxy','羟基'),suffix:'ol',atoms:[root]};
  }
  if (optoelectronic && a.el==='O' && !a.h && !a.iso && !a.charge && a.nb.length===2) {
    const other=a.nb.find(b=>b.to!==owner);
    if (other.o!==1 || G.at[other.to].el!=='C') return null;
    const tail=G.at[other.to];
    if (tail.nb.some(b=>b.o===2 && G.at[b.to].el==='O')) {
      const acyl=api.sub(G,other.to,root,1,'oxy','acyl');
      return {...acyl,ester:{carbon:other.to,oxygen:root},atoms:[root,...acyl.atoms]};
    }
    const alkyl=api.sub(G,other.to,root);
    return {...api.alkoxy(alkyl),atoms:[root,...alkyl.atoms]};
  }
  if (optoelectronic && a.el==='N' && ['P','As','Sb','Si','Ge','Sn','B'].includes(G.at[owner].el))
    return heteroAmino(G,root,owner,ids,api);
  if (optoelectronic && ['B','Si','Sn'].includes(a.el)) return couplingArm(G,root,owner,ids,api);
  if (optoelectronic && (!ringHydride || !a.h) && a.el==='N' && !a.charge && G.at[owner].el==='C' &&
      !a.iso && !Object.keys(a.hiso||{}).length && a.nb.every(b=>b.o===1)) {
    const amine=heteroAmino(G,root,owner,ids,api);
    if (amine) return {...amine,functional:true};
  }
  if (optoelectronic) {
    const arm=functionalArm(G,root,owner,ids,api);
    // A ketone, imine or lactam template keeps its suffix only when
    // the added arm introduces no more senior characteristic group.
    if (arm && (ringHydride || ionic || !arm.suffix || arm.suffix==='thiol')) return arm;
  }
  if (!['C','N'].includes(a.el)) return null;
  const acyl=G.at[owner].el==='N' && a.nb.some(b=>b.o===2 && G.at[b.to].el==='O');
  return acyl ? api.sub(G,root,owner,1,'acyl','acyl') : api.sub(G,root,owner);
}

function describe(t,map,G,lang,api) {
  const covered=new Set(map), st=new Set(), items=[], stereo=[], isotopes=[];
  const optical=t.kind==='optoelectronic';
  const ringHydride=(t.en.endsWith('e') || t.en.endsWith(']')) && t.nodes.every(n=>n.bonds.length>=2);
  // A fused neighbour is not a pendant arm. Reject this embedding before
  // naming any substituent; a larger scaffold may match the whole system.
  const visited=new Set(map), arms=new Map();
  for (const id of map) for (const b of G.at[id].nb) {
    if (visited.has(b.to)) continue;
    let links=0;
    const stack=[b.to], ids=[b.to]; visited.add(b.to);
    while (stack.length) for (const x of G.at[stack.pop()].nb) {
      if (covered.has(x.to)) links++;
      else if (!visited.has(x.to)) { visited.add(x.to); stack.push(x.to); ids.push(x.to); }
    }
    if (links!==1) return null;
    arms.set(b.to,ids);
  }
  if (visited.size!==G.at.length) return null;
  // An unassigned double bond on the nine-membered perimeter has
  // no E/Z descriptor. Never discard a specified configuration.
  if (t.kind==='bonding'&&(G.cipA.size||G.cipB.size||
      G.at.some(a=>a.iso||Object.keys(a.hiso||{}).length||a.charge)))return null;
  if (t.kind==='bis') return describeBisSulfur(t,map,G,lang,api);
  for (const [k,id] of map.entries()) {
    const n=t.nodes[k], atom=G.at[id];
    // A single ketone or thione in this parent is unambiguous even though
    // its terminal atom has no locant. Do not move that exception to
    // unnumbered ligands on other parents (e.g. a phosphoryl group).
    if (optical && !n.loc && (atom.iso || Object.keys(atom.hiso||{}).length)) {
      const terminal = atom.iso && !atom.h && /-9-(one|thione)$/.test(t.en) &&
        ['O','S'].includes(atom.el) && t.elementCounts.get(atom.el) === 1;
      if (!terminal) return null;
    }
    if (!optical && Object.keys(atom.hiso||{}).length) return null;
    if (!optical && atom.iso) {
      if (!['N','O'].includes(atom.el) || !t.en.includes('1-imine') ||
          (atom.el==='N' && atom.iso!==15) || (atom.el==='O' && atom.iso!==18)) return null;
      isotopes.push(atom.el==='N' ? '¹⁵N' : '¹⁸O'); st.add('i'+id);
    }
    if (G.cipA.has(id)) {
      if (!n.loc || !['R','S'].includes(G.cipA.get(id))) return null;
      stereo.push([n.loc,G.cipA.get(id)]); st.add('a'+id);
    }
    if (t.kind==='thio' && n.el==='O') {
      items.push({nm:atom.el==='S' ? word('thioxo','硫亚基') : word('oxo','氧亚基'),loc:n.loc});
    }
    for (const b of atom.nb) {
      if (map.includes(b.to)) continue;
      if (!n.loc || b.o!==1) return null;
      const ids=arms.get(b.to);
      const nm=t.ylium&&ids.some(i=>G.at[i].charge)?yliumAnion(G,b.to,ids):
        externalArm(G,b.to,id,api,optical,ids,ringHydride || !!t.oxoSites,!!t.ylium);
      if (!nm || (t.kind==='bonding'&&!bondingArm(nm)) || nm.atoms.some(i=>covered.has(i))) return null;
      nm.atoms.forEach(i=>covered.add(i)); nm.st?.forEach(key=>st.add(key));
      items.push({nm,loc:n.loc,suffix:n.el==='C' ? nm.suffix : null,
        phenolic:nm.suffix==='ol' && benzenoidSite(G.at,id,new Set(map))});
    }
  }
  if (covered.size!==G.at.length) return null;
  let isotopeText='', isotopeLocants=[];
  if (optical && map.some(id=>G.at[id].iso || Object.keys(G.at[id].hiso||{}).length)) {
    const locants=t.nodes.map(n=>n.loc).filter(Boolean).sort(byLoc);
    const locOf=id=>{
      const loc=t.nodes[map.indexOf(id)].loc;
      return loc ? {s:loc,k:locants.indexOf(loc)} : null;
    };
    const label=api.isotope(G,map,locOf);
    if (!label || label.fail) return null;
    isotopeText=label.text;
    for (const id of label.atoms) st.add('i'+id);
    isotopeLocants=label.atoms.map(id=>locOf(id)?.s).filter(Boolean).sort(byLoc);
  }
  api.validate(G,st);
  let base=t[lang];
  let principal=[], ester=null, before='', after='', ending=null;
  // Only a ring hydride has a free suffix here. A carbonyl oxygen in
  // a functional parent such as selenoxanthenone is part of its template.
  const esters=items.filter(x=>x.nm.ester);
  // §5.2: a carbonitrile or acid is senior to an oxo group. The
  // lactam skeleton, indicated H and the actual carbonyl locant survive.
  const subordinateOxo=t.oxoSites && items.some(x=>x.suffix&&!['ol','thiol','amine'].includes(x.suffix));
  if(subordinateOxo){
    base=t.skeleton[lang];
    for(const {loc,oxygen,thio} of t.oxoSites) {
      const nm=thio?word('thioxo','硫亚基'):word('oxo','氧亚基');
      items.push({loc,nm:{...nm,atoms:[map[oxygen]],functional:true},inParent:true});
    }
  }
  if ((ringHydride||subordinateOxo) && (items.some(x=>x.suffix) || esters.length)) {
    // A more complex side chain may contain a senior characteristic group.
    // Do not decide its seniority from the generated fragment's spelling.
    const subordinate=i=>{
      const a=G.at[i];
      return a.el==='C' || halo[a.el] || (a.el==='O' && !a.h && !a.charge && a.nb.length===2 &&
        a.nb.every(b=>b.o===1 && G.at[b.to].el==='C'));
    };
    if (items.some(x=>!x.suffix && !x.nm.ester && !x.nm.functional && !x.nm.atoms.every(subordinate))) return null;
    if (esters.length>1) return null;
    if (/^\d+,\d+′/.test(t.en)) base='['+base+']'; // ring assembly followed by a suffix
    if (esters.length) {
      if (items.some(i=>i.nm.functional && i.suffix)) return null;
      principal=esters;
      const {carbon,oxygen}=esters[0].nm.ester;
      ester=api.sub(G,carbon,oxygen,1,'esterAcid','acyl');
      if (!ester[lang]) return null;
      if (lang==='en') base=base.replace(base.startsWith('[')?/e(?=\]$)|e$/:/e$/,'');
      base+='-'+principal[0].loc+'-'+(lang==='en'?'yl':'基');
    } else {
      const suffix=materialSuffix(items,base,lang,api,byLoc);
      if (!suffix) return null;
      ({base,main:principal,before,after}=suffix);
      if(!before&&!after)ending={locs:suffix.locs,word:suffix.end};
    }
  }
  let ionic=null;
  if(t.ylium){
    principal=items.filter(i=>i.nm.anion);
    if(principal.length){
      ionic=yliumEnd(t,principal,lang,api);
      if(!ionic)return null;
    }
  }
  const prefix=api.prefix(items.filter(x=>!principal.includes(x)),lang);
  if (isotopes.includes('¹⁸O')) base=base.replace(lang==='en'?'1-oxo':'1-氧亚基',lang==='en'?'1-(¹⁸O)oxo':'1-(¹⁸O)氧亚基');
  if (isotopes.includes('¹⁵N')) base=base.replace(lang==='en'?'1-imine':'1-亚胺',lang==='en'?'1-(¹⁵N)imine':'1-(¹⁵N)亚胺');
  const stereoText=stereo.length ? '('+stereo.sort((a,b)=>byLoc(a[0],b[0])).map(([loc,cip])=>loc==='S'?cip:loc+cip).join(',')+')-' : '';
  const organyl=stereoText+prefixed(prefix,isotopeText+base);
  const name=ionic ? ionic.wrap(organyl) : ester ? (lang==='en' ? organyl+' '+ester.en : ester.zh+api.enclose(organyl)+'酯') : before+organyl+after;
  const rank=[...principal.map(x=>x.loc).sort(byLoc),...items.map(x=>x.loc).sort(byLoc),...[...items].sort((a,b)=>api.alpha(a.nm,b.nm)||byLoc(a.loc,b.loc)).map(x=>x.loc),
    ...isotopeLocants,...(optical ? stereo.map(([loc])=>loc) : [])];
  const branches=items.filter(x=>!x.inParent);
  const parts={parent:map.map((id,i)=>[id,t.nodes[i].loc]),
    branches:branches.map(x=>({loc:x.loc,ids:x.nm.atoms,en:x.nm.en,zh:x.nm.zh}))};
  // The selected characteristic group may be printed after the parent
  // (e.g. cyano → carbonitrile). Keep its exact span and the winning arms.
  if(ending&&!ionic&&!ester&&principal.every(p=>branches.includes(p))){
    parts.ending={...ending,name,indices:principal.map(p=>branches.indexOf(p))};
  }
  return {name,rank,zv:new Set(items.flatMap(x=>x.nm.zv||[])),parts,anion:!!ionic};
}

function describeBisSulfur(t,map,G,lang,api) {
  if (G.at.length!==map.length) return null;
  const st=new Set(), arms=[];
  for (const id of map) {
    const a=G.at[id];
    if (Object.keys(a.hiso||{}).length) return null;
    if (a.el!=='S') continue;
    const d=G.cipA.get(id), nuc=[];
    if (d && !['R','S'].includes(d)) return null;
    if (d) st.add('a'+id);
    for (const b of a.nb) {
      const ligand=G.at[b.to];
      if (b.o!==2 || !ligand.iso) continue;
      if (ligand.el==='N' && ligand.iso===15) nuc.push('¹⁵N');
      else if (ligand.el==='O' && ligand.iso===18) nuc.push('¹⁸O');
      else return null;
      st.add('i'+b.to);
    }
    const isotope=nuc.length ? '('+nuc.sort().join(',')+')' : '';
    const label=(d ? '('+d+')-' : '')+(lang==='en'?'methyl':'甲基')+isotope+(lang==='en'?'sulfonimidoyl':'亚磺酰亚胺基');
    arms.push({label,marked:!!(d||isotope)});
  }
  api.validate(G,st);
  if (arms.every(a=>!a.marked)) return {name:t[lang],rank:[],zv:new Set()};
  arms.sort((a,b)=>Number(b.marked)-Number(a.marked)||byLoc(a.label,b.label));
  const length=t.en.match(/^1,(\d+)/)[1],chain=lang==='en'?t.en.split(')').at(-1):t.zh.split(')').at(-1);
  const group=a=>a.marked?'['+a.label+']':'('+a.label+')';
  const name=arms[0].label===arms[1].label ? '1,'+length+'-'+(lang==='en'?'bis':'双')+group(arms[0])+chain :
    '1-'+group(arms[0])+'-'+length+'-'+group(arms[1])+chain;
  return {name,rank:[],zv:new Set()};
}

// CCS 2017 §§3.7.2.1–2. Keep the ring numbering of each component.
// The junction must detach exactly two rings. Other connections, including
// a second path across the same junction, must be accounted for as well.
const pieces=spiroComponents.map(prepare);
function spiroSides(at,pivot) {
  const a=at[pivot];
  if (a.el!=='C'||a.h||a.charge||a.nb.length!==4||a.nb.some(e=>e.o!==1))return null;
  const sides=[],seen=new Set([pivot]);
  for (const e of a.nb) {
    if (seen.has(e.to)) continue;
    const todo=[e.to],ids=new Set([pivot]);
    seen.add(e.to);
    let degree=0;
    while (todo.length) {
      const i=todo.pop();
      ids.add(i);
      for (const b of at[i].nb) {
        if (b.to===pivot)degree++;
        if(!seen.has(b.to)){seen.add(b.to);todo.push(b.to);}
      }
    }
    if (degree!==2) return null;
    sides.push(ids);
  }
  return sides.length===2&&seen.size===at.length?sides:null;
}
const spiroSuffix=t=>t.en==='indolin-2-one'?'one':t.en==='indoline-2-thione'?'thione':'';
const componentKey=t=>spiroSuffix(t)?'indole':t.en.toLowerCase().replace(/[^a-z]/g,'');
function joinsAt(G,pivot,ids,bySite) {
  const filtered=new Map();
  for(const [k,v] of bySite)filtered.set(k,v.filter(i=>ids.has(i)));
  const list=[];
  for(const t of pieces) {
    if (t.nodes.length>ids.size||t.demand.some(([k,n])=>(filtered.get(k)?.length||0)<n))continue;
    const matches=[];
    if (!match(t,G,map=>{
      const j=map.indexOf(pivot);
      if (j<0||t.nodes[j].h!==2||!t.nodes[j].loc)return;
      // The only internal exits go to the opposite component at the pivot.
      const ring=new Set(map);
      const external=new Set();
      for (const id of map)for (const b of G.at[id].nb) {
        if (ring.has(b.to)||!ids.has(b.to))continue;
        if (external.has(b.to))return;
        let links=0;
        const todo=[b.to];external.add(b.to);
        while (todo.length)for(const x of G.at[todo.pop()].nb) {
          if (ring.has(x.to))links++;
          else if (!external.has(x.to)){external.add(x.to);todo.push(x.to);}
        }
        if(links!==1)return;
      }
      if (external.size+ring.size!==ids.size)return;
      matches.push({t,j,map,loc:t.nodes[j].loc});
    },filtered))continue;
    list.push(...matches);
  }
  return list;
}

function joinSpiro(a,b,G,api,lang) {
  if (a.t.cycles===1&&b.t.cycles===1) return null; // simple spiro[m.n]
  const same=a.t.en===b.t.en;
  const ak=componentKey(a.t),bk=componentKey(b.t);
  if (same ? byLoc(a.loc,b.loc)>0 : ak>bk)return null;
  const loc=a.loc+','+b.loc+'′';
  const sa=spiroSuffix(a.t),sb=spiroSuffix(b.t);
  // Different oxo/thioxo groups on the same two parent rings require
  // prefix/suffix ranking; never drop the second group.
  if (!same && ak===bk && (sa||sb||a.t.en.localeCompare(b.t.en,'en',{numeric:true})>0))return null;
  const indicated=[a,b].flatMap(({t},i)=>{
    const n=spiroSuffix(t)?'1':t.en==='acridine'?'10':'';
    return n?[n+(i?'′':'')]:[];
  }).sort(byLoc);
  const h=indicated.length?indicated.map(s=>s+'H').join(',')+'-':'';
  const base=(en,full=true)=>{
    const title=t=>en?(spiroSuffix(t)?'indole':t.en):t.zh;
    const roots=same ? h+loc+'-'+(en?'spirobi':'螺二')+'['+title(a.t)+']' :
      h+(en?'spiro':'螺')+'['+title(a.t)+'-'+loc+'-'+title(b.t)+']';
    if (!full||(!sa&&!sb))return roots;
    const suffix=sa||sb;
    const ketone=suffix==='one';
    const parent=en&&ketone&&!same?roots.replace(/e\]$/,']'):roots;
    return parent+'-'+(same?'2,2′':sa?'2':'2′')+'-'+(same?(en?'di':'二'):'')+
      (en?suffix:ketone?'酮':'硫酮');
  };
  const map=a.map.concat(b.map.filter((_,i)=>i!==b.j));
  // describe uses the core nodes for locants and actual bond orders on G.
  // No new bonds are created. The common carbon has just one isotope site.
  const nodes=a.t.nodes.concat(b.t.nodes.flatMap((n,i)=>i===b.j?[]:[{...n,loc:n.loc?n.loc+'′':null}]));
  const t={nodes,en:base(true),zh:base(false),kind:'optoelectronic',elementCounts:new Map()};
  if(sa||sb) {
    t.skeleton={en:base(true,false),zh:base(false,false)};
    t.oxoSites=[];
    if(sa)t.oxoSites.push({loc:'2',oxygen:a.t.nodes.findIndex(n=>!n.loc&&n.bonds.length===1),thio:sa==='thione'});
    if(sb)t.oxoSites.push({loc:'2′',oxygen:nodes.findIndex((n,i)=>i>=a.t.nodes.length&&!n.loc&&n.bonds.length===1),thio:sb==='thione'});
    if(t.oxoSites.some(v=>v.oxygen<0))return null;
  }
  const result=describe(t,map,G,lang,api);
  if(result)result.rank=[a.loc,b.loc,...result.rank];
  return result;
}
function compositeSpiro(G,lang,api,bySite) {
  let best=null;
  for (const pivot of G.at.keys()) {
    const sides=spiroSides(G.at,pivot);
    if(!sides || G.cipA.has(pivot))continue;
    const [left,right]=sides.map(ids=>joinsAt(G,pivot,ids,bySite));
    if(left.length*right.length>1024)return null;
    for(const i of left)for(const j of right) {
      for (const [a,b] of [[i,j],[j,i]]) {
        let result;
        try { result=joinSpiro(a,b,G,api,lang); }
        catch (err) { if (api.isRefusal(err))continue; throw err; }
        if(result&&(!best||compare(result.rank,best.rank)<0||
          (!compare(result.rank,best.rank)&&result.name<best.name)))best=result;
      }
    }
  }
  return best?{name:best.name,zv:best.zv,anion:false,P:'material',parts:best.parts}:null;
}

const cationRings=yliumParents.map(row=>({...prepare(row),ylium:true})).sort((a,b)=>b.cycles-a.cycles);
const macrocycles=parents.filter(t=>/(porphyrin|helicene|aphane|phenylene|naphthylene|aphene|acene|pyranthrene|ovalene)$/.test(t.en)||t.en.includes('benzo[b][1,4,7,10'));
const linkedCarbazoles=parents.filter(t=>t.en==='9,9′-bi(9H-carbazole)');
const imideAnhydride=parents.filter(t=>t.en.startsWith('2-oxa-7-azapyrene-'));
// Keep the established fusion components of phospholes and the names
// of fused sultones, sultines and sultams (CCS 2017 pp. 233–234).
const fusedOxides=parents.filter(t=>t.cycles>1&&/(?:phosphole|oxathiole|isothiazole) \d+(?:,\d+)?-(?:di)?oxide$/.test(t.en));
export function nameMaterialParent(G,lang,api,scope='all') {
  if (G.squarePlanar || G.at.some(a=>a.rad)) return null;
  const arrows=G.at.flatMap((a,i)=>a.nb.filter(b=>b.o===9 && b.donates).map(b=>[i,b.to]));
  let allowed=scope==='macrocycles'?macrocycles:scope==='fusedOxides'?fusedOxides:
    scope==='linkedCarbazoles'?linkedCarbazoles:scope==='imideAnhydride'?imideAnhydride:scope==='ylium'?cationRings:parents;
  if (arrows.length) {
    if (scope!=='all') return null;
    if (arrows.length!==1) return null;
    const [n,b]=arrows[0];
    if (G.at[n].el!=='N' || G.at[b].el!=='B' || G.at[n].charge || G.at[b].charge) return null;
    // Explicit donor N→B and the Lewis N⁺–B⁻ representation describe the
    // same four-coordinate boron in MIDA and boron dipyrromethene.
    // Limit the equivalence to complete matches of these exact parents.
    G={...G,at:G.at.map((a,i)=>(i!==n && i!==b)?a:{...a,charge:i===n?1:-1,
      nb:a.nb.map(edge=>edge.o===9?{to:edge.to,o:1}:edge)})};
    allowed=parents.filter(t=>t.kind==='mida' || t.en.endsWith('boranuida-s-indacene'));
  }
  const counts=new Map(), sites=new Set(), bySite=new Map();
  let cycles=1-G.at.length;
  for (const [i,{el,h,nb,charge}] of G.at.entries()) {
    const key=siteKey(el,charge,nb.length+h,nb.reduce((v,b)=>v+b.o-1,0));
    if (!bySite.has(key)) bySite.set(key,[]);
    bySite.get(key).push(i);
    counts.set(el,(counts.get(el)||0)+1);
    sites.add(el+':'+(nb.length+h)); cycles+=nb.length/2;
  }
  for (const t of allowed) {
    if (t.cycles>cycles || t.nodes.length>G.at.length || t.anchors.some(key=>!sites.has(key))) continue;
    // Thionation can replace a reference oxygen with sulfur in the imide family.
    if (t.kind!=='thio' && [...t.elementCounts].some(([el,n])=>(counts.get(el)||0)<n)) continue;
    if (t.demand.some(([key,n])=>(bySite.get(key)?.length||0)<n)) continue;
    let best=null;
    const complete=match(t,G,map=>{
      let result;
      try { result=describe(t,map,G,lang,api); }
      catch (err) { if (api.isRefusal(err)) return; throw err; }
      if (!result) return;
      if (!best || compare(result.rank,best.rank)<0 || (!compare(result.rank,best.rank)&&result.name<best.name)) best=result;
    },bySite);
    if (complete && best) return { name:best.name,zv:best.zv,anion:!!best.anion,P:'material',parts:best.parts };
  }
  return !arrows.length && scope==='all' && cycles>=3 ? compositeSpiro(G,lang,api,bySite) : null;
}

export function nameMainGroupReagent(G,lang,api,saltComponent) {
  const at=G.at;
  if (G.squarePlanar || at.some(a=>a.rad)) return null;
  const candidates=at.flatMap((a,i)=>a.el==='P' ? [i] : []);
  for (const centre of candidates) {
    const p=at[centre];
    if (p.h || p.iso || Object.keys(p.hiso||{}).length) continue;
    const arms=p.nb.filter(b=>b.o===1 && at[b.to].el==='C');
    let ligand=null, type=null;
    if (p.nb.length===4) {
      for (const b of p.nb) {
        const a=at[b.to];
        if (a.el==='B' && a.h===3 && a.nb.length===1 &&
            ((p.charge===1 && a.charge===-1 && b.o===1) || (!p.charge && !a.charge && b.o===9 && b.donates)))
          {type='borane';ligand=b;break;}
        if (a.el==='C' && ((p.charge===1 && a.charge===-1 && b.o===1) || (!p.charge && !a.charge && b.o===2)))
          {type='ylide';ligand=b;break;}
      }
    }
    if (!type || at.some((a,i)=>a.charge && i!==centre && i!==ligand?.to)) continue;
    const organic=arms.filter(b=>b!==ligand);
    if (organic.length!==3) continue;
    const subs=organic.map(b=>api.sub(G,b.to,centre));
    const covered=new Set([centre]);
    for (const sub of subs) {
      if (sub.atoms.some(i=>covered.has(i))) return null;
      sub.atoms.forEach(i=>covered.add(i));
    }
    const st=new Set(subs.flatMap(n=>[...(n.st||[])]));
    const grouped=api.mono(subs), base=grouped[lang];
    if (!base) return null;
    const descriptor=G.cipA.get(centre);
    if (descriptor && type==='borane' && ['R','S'].includes(descriptor)) st.add('a'+centre);
    let name;
    if (ligand) {
      const c=at[ligand.to];
      if (c.iso || Object.keys(c.hiso||{}).length) return null;
      covered.add(ligand.to);
      if (type==='borane') name=(descriptor?'('+descriptor+')-':'')+base+(lang==='en'?'phosphane–borane (1/1)':'膦–硼烷(1/1)');
      if (type==='ylide') {
        const others=c.nb.filter(b=>b.to!==centre);
        if (!others.length && c.h===2) name=lang==='en'?'methylidene'+base+'phosphorane':'甲亚基'+base+'磷烷';
        else if (others.length===1 && others[0].o===1 && c.h===1) {
          const car=at[others[0].to];
          if (car.el!=='C' || car.h || car.charge || car.iso || car.nb.length!==3) return null;
          const ox=car.nb.find(b=>b.o===2 && at[b.to].el==='O');
          const ester=car.nb.find(b=>b.o===1 && at[b.to].el==='O');
          if (!ox || !ester || [ox,ester].some(b=>at[b.to].iso || at[b.to].charge || at[b.to].h) ||
              at[ox.to].nb.length!==1 || at[ester.to].nb.length!==2) return null;
          const end=at[ester.to].nb.find(b=>b.to!==others[0].to);
          if (end.o!==1 || at[end.to].el!=='C') return null;
          const alk=api.sub(G,end.to,ester.to);
          if (lang==='zh' && !api.ester(alk)) return null;
          if (alk.atoms.some(i=>covered.has(i))) return null;
          [others[0].to,ox.to,ester.to,...alk.atoms].forEach(i=>covered.add(i));
          alk.st?.forEach(k=>st.add(k));
          name=lang==='en'?alk.en+' ('+base+'phosphoranylidene)acetate':'('+base+'磷烷亚基)乙酸'+api.ester(alk)+'酯';
        }
      }
    }
    if (!name || covered.size!==at.length) return null;
    api.validate(G,st);
    return {name,zv:new Set(subs.flatMap(n=>n.zv||[])),anion:false,P:type};
  }
  return null;
}
