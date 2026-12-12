// Numbered parent matching for material scaffolds and protected intermediates.
// Every bond leaving a numbered vertex must replace an actual parent H.
import { materialScaffolds } from './naming-material-scaffolds.js';
import { optoelectronicScaffolds } from './naming-optoelectronic-scaffolds.js';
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
  return { en, zh, kind, nodes, elementCounts };
}
const parents = [...materialScaffolds, ...optoelectronicScaffolds, ...extendedScaffolds].map(prepare).sort((a,b)=>b.nodes.length-a.nodes.length);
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

function match(t,G,accept) {
  const {at} = G;
  if (t.nodes.length > at.length) return;
  const choices = t.nodes.map(n => at.flatMap((a,i) => {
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
  ['[B]1OCCO1','1,3,2-dioxaborolan-2-yl','1,3,2-二氧杂硼杂环戊烷-2-基',true],
  ['[B]1OCCCO1','1,3,2-dioxaborinan-2-yl','1,3,2-二氧杂硼杂环己烷-2-基',true],
  ['[B]1OC(C)(C)C(C)(C)O1','4,4,5,5-tetramethyl-1,3,2-dioxaborolan-2-yl','4,4,5,5-四甲基-1,3,2-二氧杂硼杂环戊烷-2-基',true],
  ['[B]1Oc2ccccc2O1','1,3,2-benzodioxaborol-2-yl','1,3,2-苯并二氧杂硼杂环戊烯-2-基',true],
  ['[B]1OCC(C)(C)CO1','5,5-dimethyl-1,3,2-dioxaborinan-2-yl','5,5-二甲基-1,3,2-二氧杂硼杂环己烷-2-基',true]
].map(([smiles,en,zh,compound])=>({pattern:chemicalPattern(smiles),nm:{...word(en,zh),compound}}));

function couplingArm(G,root,owner,ids,api) {
  const atom=G.at[root];
  if (atom.el==='B') {
    const found=boronArms.find(arm=>matchesPattern(G.at,ids,arm.pattern));
    return found ? {...found.nm,atoms:ids} : null;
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

function externalArm(G, root, owner, api, optoelectronic, ids, ringHydride) {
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
  if (optoelectronic && ['B','Si','Sn'].includes(a.el)) return couplingArm(G,root,owner,ids,api);
  if (optoelectronic && ringHydride) {
    const arm=functionalArm(G,root,owner,ids,api);
    if (arm) return arm;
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
  if (t.kind==='bis') return describeBisSulfur(t,map,G,lang,api);
  for (const [k,id] of map.entries()) {
    const n=t.nodes[k], atom=G.at[id];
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
      const nm=externalArm(G,b.to,id,api,optical,arms.get(b.to),ringHydride);
      if (!nm || nm.atoms.some(i=>covered.has(i))) return null;
      nm.atoms.forEach(i=>covered.add(i)); nm.st?.forEach(key=>st.add(key));
      items.push({nm,loc:n.loc,suffix:n.el==='C' ? nm.suffix : null});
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
  let principal=[], ester=null, before='', after='';
  // Only a ring hydride has a free suffix here. A carbonyl oxygen in
  // a functional parent such as selenoxanthenone is part of its template.
  const esters=items.filter(x=>x.nm.ester);
  if (ringHydride && (items.some(x=>x.suffix) || esters.length)) {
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
    }
  }
  const prefix=api.prefix(items.filter(x=>!principal.includes(x)),lang);
  if (isotopes.includes('¹⁸O')) base=base.replace(lang==='en'?'1-oxo':'1-氧亚基',lang==='en'?'1-(¹⁸O)oxo':'1-(¹⁸O)氧亚基');
  if (isotopes.includes('¹⁵N')) base=base.replace(lang==='en'?'1-imine':'1-亚胺',lang==='en'?'1-(¹⁵N)imine':'1-(¹⁵N)亚胺');
  const stereoText=stereo.length ? '('+stereo.sort((a,b)=>byLoc(a[0],b[0])).map(([loc,cip])=>loc==='S'?cip:loc+cip).join(',')+')-' : '';
  const organyl=stereoText+prefixed(prefix,isotopeText+base);
  const name=ester ? (lang==='en' ? organyl+' '+ester.en : ester.zh+api.enclose(organyl)+'酯') : before+organyl+after;
  const rank=[...principal.map(x=>x.loc).sort(byLoc),...items.map(x=>x.loc).sort(byLoc),...[...items].sort((a,b)=>api.alpha(a.nm,b.nm)||byLoc(a.loc,b.loc)).map(x=>x.loc),
    ...isotopeLocants,...(optical ? stereo.map(([loc])=>loc) : [])];
  return {name,rank,zv:new Set(items.flatMap(x=>x.nm.zv||[]))};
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

export function nameMaterialParent(G,lang,api) {
  if (G.squarePlanar || G.at.some(a=>a.rad)) return null;
  const arrows=G.at.flatMap((a,i)=>a.nb.filter(b=>b.o===9 && b.donates).map(b=>[i,b.to]));
  let allowed=parents;
  if (arrows.length) {
    if (arrows.length!==1) return null;
    const [n,b]=arrows[0];
    if (G.at[n].el!=='N' || G.at[b].el!=='B' || G.at[n].charge || G.at[b].charge) return null;
    // Explicit donor N→B and the Lewis N⁺–B⁻ representation describe the
    // same four-coordinate MIDA centre. Do not alter the drawing or reuse
    // this equivalence for other ligands, elements or charge states.
    G={...G,at:G.at.map((a,i)=>(i!==n && i!==b)?a:{...a,charge:i===n?1:-1,
      nb:a.nb.map(edge=>edge.o===9?{to:edge.to,o:1}:edge)})};
    allowed=parents.filter(t=>t.kind==='mida');
  }
  const counts=new Map();
  for (const {el} of G.at) counts.set(el,(counts.get(el)||0)+1);
  for (const t of allowed) {
    // Thionation can replace a reference oxygen with sulfur in the imide family.
    if (t.kind!=='thio' && [...t.elementCounts].some(([el,n])=>(counts.get(el)||0)<n)) continue;
    let best=null;
    const complete=match(t,G,map=>{
      let result;
      try { result=describe(t,map,G,lang,api); }
      catch (err) { if (api.isRefusal(err)) return; throw err; }
      if (!result) return;
      if (!best || compare(result.rank,best.rank)<0 || (!compare(result.rank,best.rank)&&result.name<best.name)) best=result;
    });
    if (complete && best) return { name:best.name,zv:best.zv,anion:false,P:'material' };
  }
  return null;
}

export function nameMainGroupReagent(G,lang,api,saltComponent) {
  const at=G.at;
  if (G.squarePlanar || at.some(a=>a.rad)) return null;
  const candidates=at.flatMap((a,i)=>['I','P'].includes(a.el) ? [i] : []);
  for (const centre of candidates) {
    const p=at[centre];
    if (p.h || p.iso || Object.keys(p.hiso||{}).length) continue;
    const arms=p.nb.filter(b=>b.o===1 && at[b.to].el==='C');
    let ligand=null, type=null;
    if (p.el==='I' && p.charge===1 && p.nb.length===2 && arms.length===2) {
      type='iodanium';
    } else if (p.el==='P' && p.nb.length===4) {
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
    if (organic.length!==(type==='iodanium'?2:3)) continue;
    const subs=organic.map(b=>api.sub(G,b.to,centre));
    if (type==='iodanium' && !subs.every(n=>n.en.endsWith('phenyl'))) continue;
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
    if (type==='iodanium') name=base+(lang==='en'?'iodanium':'碘鎓');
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
