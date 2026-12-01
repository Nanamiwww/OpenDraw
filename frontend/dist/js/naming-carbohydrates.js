// Sugar-unit templates use Fischer stereochemistry. Every change is checked
// against the entire isolated isomeric molecule, including each ring centre.
import { rdkit } from './rdkit.js';

const parents = [
  ['gluc','葡萄糖','RLRR'], ['galact','半乳糖','RLLR'], ['mann','甘露糖','LLRR'],
  ['rib','核糖','RRR'], ['arabin','阿拉伯糖','LRR'], ['xyl','木糖','RLR'], ['fruct','果糖','LRR',2],
];
const tetra = clockwise => clockwise ? '[C@@H]' : '[C@H]';
const modifications = {
  amino:['N','amino','氨基'], acetamido:['NC(C)=O','acetamido','乙酰氨基'],
  methoxy:['OC','O-methyl','O-甲基'], phosphate:['OP(=O)(O)O','phosphate','磷酸酯'],
  deoxy:['','deoxy','脱氧'],
};
function canonical(s) {
  const mol = rdkit().get_mol(s);
  if (!mol) return null;
  try { return mol.get_smiles(); } finally { mol.delete(); }
}

function template(parent, series, ring, anomer, alkyl, type = '', pos = 0) {
  const [stem, chinese, fischer, carbonyl=1] = parent;
  const first = carbonyl+1, end = fischer.length+first;
  const left = i => (fischer[i-first] === 'L') !== (series === 'L');
  const group = i => i === pos && modifications[type] ? modifications[type][0] : 'O';
  const between = (a,b) => {
    let chain = '';
    for (let i=a; i<=b; i++) chain += group(i) ? tetra(left(i))+'('+group(i)+')' : 'C';
    return chain;
  };
  const last = type === 'uronic' ? 'C(=O)O' : 'C'+group(end);
  let smiles, name, zh, yl, zhYl;
  if (!ring) {
    const start = type === 'alditol' ? 'OC' : carbonyl === 2 ? 'OCC(=O)' : 'O=C';
    smiles = start + between(first,end-1) + last;
    name = (carbonyl === 2 ? 'keto-' : 'aldehydo-') + series+'-'+stem+'ose';
    zh = series+'-'+chinese+(carbonyl===2 ? '（开链酮式）' : '（开链醛式）');
    if (type === 'alditol') {
      const meso = ['rib','xyl','galact'].includes(stem);
      name = (meso ? '' : series+'-') + stem+'itol';
      zh = (meso ? '' : series+'-')+chinese+'醇';
    }
  } else {
    const closure = carbonyl+ring-2;
    const tail = closure===end ? 'CO1' : tetra(!left(closure))+'('+between(closure+1,end-1)+last+')O1';
    const clockwise = (anomer === 'α') === (series === 'D');
    const alkylChain='C'.repeat(alkyl);
    const centre = anomer ? tetra(clockwise) : 'C';
    const start = carbonyl===1 ? alkylChain+'O'+centre+'1'
      : 'OC'+(anomer ? (clockwise?'[C@@]':'[C@]') : 'C')+'1(O'+alkylChain+')';
    smiles = start+between(first,closure-1)+tail;
    const prefix=(anomer?anomer+'-':'')+series+'-';
    const base=stem+'o'+(ring===5?'furan':'pyran');
    name=['','methyl ','ethyl '][alkyl]+prefix+base+(alkyl?'oside':'ose');
    zh=prefix+(ring===5?'呋喃':'吡喃')+chinese+['','甲苷','乙苷'][alkyl];
    yl=prefix+base+'osyl';
    zhYl=prefix+(ring===5?'呋喃':'吡喃')+chinese+'基';
  }
  if (type==='uronic') {
    name=name.replace(/ose$/, 'uronic acid');
    zh=zh.replace(chinese,chinese+'醛酸');
  } else if (type==='phosphate') {
    name += ' '+pos+'-phosphate'; zh += '-'+pos+'-磷酸酯';
  } else if (modifications[type]) {
    const [,en,cn]=modifications[type];
    const loss=['amino','acetamido'].includes(type);
    name=pos+'-'+en+'-'+(loss ? pos+'-deoxy-' : '')+name;
    zh=pos+'-'+cn+'-'+(loss ? pos+'-脱氧-' : '')+zh;
  }
  return {smiles,en:name,zh,yl,zhYl,parent:stem,ring,series,anomer,alkyl,carbonyl};
}

// Cache finite libraries per elemental composition; expensive RDKit molecules
// are released immediately and are never kept across an engine reload.
const libraries = new Map();
function library(type, ring, nCarbon) {
  const key=[type,ring,nCarbon].join('|');
  if (libraries.has(key)) return libraries.get(key);
  const map=new Map();
  for (const parent of parents) {
    const [stem,,fischer,carbonyl=1]=parent, end=fischer.length+carbonyl+1;
    if (nCarbon !== end || (ring && carbonyl+ring-2>end)) continue;
    if ((type==='uronic'||type==='alditol') && carbonyl!==1) continue;
    if (type==='alditol' && (ring || !['gluc','galact','mann','rib','xyl'].includes(stem))) continue;
    const closure = ring ? carbonyl+ring-2 : -1;
    if(type==='uronic' && closure===end) continue;
    const positions = modifications[type] ? Array.from({length:end-carbonyl},(_,j)=>carbonyl+j+1)
      .filter(p=>p!==closure) : [0];
    for(const series of ['D','L']) for(const anomer of (ring ? (type ? ['α','β'] : ['α','β','']) : ['']))
      for(const alkyl of (!type && ring ? [0,1,2] : [0])) for(const pos of positions) {
        if(!anomer && alkyl) continue;
        const entry=template(parent,series,ring,anomer,alkyl,type,pos);
        const s=canonical(entry.smiles);
        if(s && !map.has(s)) map.set(s,entry);
      }
  }
  libraries.set(key,map);
  return map;
}
const z = a => a.z ?? 6;
function topology(mol) {
  const g=JSON.parse(mol.get_json()).molecules[0];
  const adj=g.atoms.map(()=>[]);
  for(const {atoms:[a,b]} of g.bonds) { adj[a].push(b); adj[b].push(a); }
  const rings=g.extensions?.find(e=>e.name==='rdkitRepresentation')?.atomRings || [];
  return {g,adj,rings};
}
function connected(start, adj, accept) {
  const visited=new Set([start]);
  for (const i of visited) for(const j of adj[i]) if(!visited.has(j)&&accept(j)) visited.add(j);
  return visited;
}
// Remove inter-residue bridges only. Each residue regains its own OH at a
// cut. The original incident bond order is preserved for local tetrahedra.
function hydrolysed(g,atoms,hydroxyl) {
  const ids=[...atoms].sort((a,b)=>a-b), index=new Map(ids.map((x,i)=>[x,i]));
  const members=ids.map(id=>hydroxyl.has(id)?{z:8,impHs:1}:g.atoms[id]);
  const bonds=g.bonds.filter(b=>b.atoms.every(i=>index.has(i)))
    .map(b=>({...b,atoms:b.atoms.map(i=>index.get(i))}));
  const defaults={atom:{z:6,impHs:0,chg:0,nRad:0,isotope:0,stereo:'unspecified'},bond:{bo:1,stereo:'unspecified'}};
  return rdkit().get_mol(JSON.stringify({rdkitjson:{version:11},defaults,molecules:[{atoms:members,bonds}]}));
}
function classifyUnit(g, adj, ring, carbons, mol) {
  const ringO=ring.find(i=>z(g.atoms[i])===8);
  const anomeric=adj[ringO].filter(i=>adj[i].some(o=>o!==ringO&&z(g.atoms[o])===8));
  if(anomeric.length!==1) return null;
  const s=mol.get_smiles(),n=carbons.size;
  const entry=library('',ring.length,n).get(s);
  if(!entry) return null;
  const anom=anomeric[0];
  let a=anom;
  if(entry.carbonyl===2) a=adj[anom].find(i=>carbons.has(i)&&!ring.includes(i));
  const positions=new Map();
  while(a!=null) {
    positions.set(a,positions.size+1);
    const next=adj[a].filter(i=>carbons.has(i)&&!positions.has(i));
    if(next.length>1) return null;
    a=next[0];
  }
  return positions.size===n ? {...entry,positions,anom} : null;
}
function glycans(g,adj,rings) {
  if(rings.length<2 || rings.length>3 || rings.some(r=>![5,6].includes(r.length) ||
      r.filter(i=>z(g.atoms[i])===8).length!==1 || r.some(i=>![6,8].includes(z(g.atoms[i]))))) return null;
  const owners=new Map(),carbons=[];
  for(const [i,r] of rings.entries()) {
    const start=r.find(j=>z(g.atoms[j])===6);
    const set=connected(start,adj,j=>z(g.atoms[j])===6);
    if(set.size<5||set.size>6) return null;
    for(const j of set) { if(owners.has(j)) return null; owners.set(j,i); }
    carbons.push(set);
  }
  const links=new Map();
  for(const [i,atom] of g.atoms.entries()) {
    if(z(atom)!==8||adj[i].length!==2) continue;
    const [a,b]=adj[i],u=owners.get(a),v=owners.get(b);
    if(u!=null&&v!=null&&u!==v) links.set(i,{a,b,u,v});
  }
  if(links.size!==rings.length-1) return null;
  const units=[];
  for(const [i,r] of rings.entries()) {
    const kept=connected(r[0],adj,j=>!links.has(j));
    const hydroxyl=new Set();
    for(const [o,{u,v}] of links) if(u===i||v===i) {kept.add(o); hydroxyl.add(o);}
    const single=hydrolysed(g,kept,hydroxyl);
    if(!single) return null;
    let info;
    try {info=classifyUnit(g,adj,r,carbons[i],single);} finally {single.delete();}
    if(!info) return null;
    units.push(info);
  }
  const children=units.map(()=>[]), donors=new Set();
  for(const {a,b,u,v} of links.values()) {
    const da=units[u].anom===a,db=units[v].anom===b;
    if(!da&&!db || da&&!units[u].anomer || db&&!units[v].anomer) return null;
    if(da&&db) {
      if(units.length!==2) return null;
      if(units.every(x=>x.parent==='gluc'&&x.ring===6&&x.series==='D'&&x.anomer==='α')) return {en:'α,α-trehalose',zh:'α,α-海藻糖'};
      if(units.some(x=>x.parent==='gluc'&&x.ring===6&&x.series==='D'&&x.anomer==='α') &&
         units.some(x=>x.parent==='fruct'&&x.ring===5&&x.series==='D'&&x.anomer==='β')) return {en:'sucrose',zh:'蔗糖'};
      return null;
    }
    const [donor,acceptor,pos]= da ? [u,v,b] : [v,u,a];
    if(donors.has(donor)) return null;
    donors.add(donor);
    children[acceptor].push({donor,to:units[acceptor].positions.get(pos)});
  }
  const root=units.findIndex((_,i)=>!donors.has(i));
  if(root<0) return null;
  const chain=(i,lang,visited=new Set())=>{
    if(visited.has(i)) return null;
    visited.add(i);
    // Longest branch first, then lowest acceptor locant for equal lengths.
    const edges=children[i].slice().sort((a,b)=>children[b.donor].length-children[a.donor].length||a.to-b.to);
    const parts=edges.map(({donor,to})=>{
      const prefix=chain(donor,lang,visited);
      return prefix==null ? null : prefix+'-('+units[donor].carbonyl+'→'+to+')';
    });
    if(parts.includes(null)) return null;
    let name=lang==='en' ? (i===root?units[i].en.replace(/^(methyl|ethyl) /,''):units[i].yl) : (i===root?units[i].zh:units[i].zhYl);
    if(parts.length) name=parts[0]+'-'+parts.slice(1).map(p=>'['+p+']-').join('')+name;
    return name;
  };
  const r=units[root], d=children[root][0], u=units[d.donor];
  if(units.length===2 && r.series==='D' && u.series==='D' && r.parent==='gluc' &&
     r.ring===6 && u.ring===6 && !r.alkyl) {
    const common={ 'gluc-α-4':['maltose','麦芽糖'], 'gluc-β-4':['cellobiose','纤维二糖'],
      'gluc-α-6':['isomaltose','异麦芽糖'], 'galact-β-4':['lactose','乳糖'] };
    const word=common[[u.parent,u.anomer,d.to].join('-')];
    if(word) {const a=r.anomer?r.anomer+'-':''; return {en:a+word[0],zh:a+word[1]};}
  }
  const seen=new Set(), en=chain(root,'en',seen);
  return en&&seen.size===units.length?{en:['','methyl ','ethyl '][r.alkyl]+en,zh:chain(root,'zh')}:null;
}

export function extendedSugar(input,target) {
  if(!input.atoms.every(a=>['C','O','N','P','H'].includes(a.el)&&!a.charge)) return null;
  const nC=input.atoms.filter(a=>a.el==='C').length, nO=input.atoms.filter(a=>a.el==='O').length;
  if(nC<5||nC>20||nO<4) return null;
  const mol=rdkit().get_mol(target);
  if(!mol) return null;
  try {
    const {g,adj,rings}=topology(mol);
    if(rings.length>=2) return glycans(g,adj,rings);
    const ring=rings[0]?.length||0;
    if(ring && ![5,6].includes(ring)) return null;
    const types=input.atoms.some(a=>a.el==='P') ? ['phosphate'] :
      input.atoms.some(a=>a.el==='N') ? ['amino','acetamido'] : ['deoxy','methoxy','uronic','alditol'];
    for(const type of types) {
      const n=nC-(type==='methoxy'?1:type==='acetamido'?2:0);
      if(n<5||n>6) continue;
      const e=library(type,ring,n).get(target);
      if(e) return {en:e.en,zh:e.zh};
    }
    return null;
  } finally {mol.delete();}
}
