// Sugar-unit templates use Fischer stereochemistry. Every change is checked
// against the entire isolated isomeric molecule, including each ring centre.
import { rdkit, canonicalSmiles, withMol } from './rdkit.js';

// CCS 2017 §8.4.2.1, figures 8-1 and 8-2. The strings are OH
// positions in Fischer projections, not CIP descriptors.
const parents = [
  ['gluc','葡萄糖','RLRR'], ['galact','半乳糖','RLLR'], ['mann','甘露糖','LLRR'],
  ['rib','核糖','RRR'], ['arabin','阿拉伯糖','LRR'], ['xyl','木糖','RLR'], ['fruct','果糖','LRR',2],
  ['altr','阿卓糖','LRRR'], ['all','阿洛糖','RRRR'], ['gul','古洛糖','RRLR'],
  ['id','艾杜糖','LRLR'], ['tal','塔洛糖','LLLR'], ['lyx','来苏糖','LLR'],
  ['erythr','赤藓糖','RR'], ['thre','苏糖','LR'],
  ['erythrul','赤藓酮糖','R',2], ['ribul','核酮糖','RR',2], ['xylul','木酮糖','LR',2],
  ['psic','阿洛酮糖','RRR',2], ['sorb','山梨糖','RLR',2], ['tagat','塔格糖','LLR',2],
];
const tetra = clockwise => clockwise ? '[C@@H]' : '[C@H]';
const modifications = {
  amino:['N','amino','氨基'], acetamido:['NC(C)=O','acetamido','乙酰氨基'],
  methoxy:['OC','O-methyl','O-甲基'], phosphate:['OP(=O)(O)O','phosphate','磷酸酯'],
  deoxy:['','deoxy','脱氧'],
};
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
    const start = type === 'alditol' ? 'OC' : type==='aldonic' ? 'O=C(O)' : carbonyl === 2 ? 'OCC(=O)' : 'O=C';
    smiles = start + between(first,end-1) + last;
    name = (carbonyl === 2 ? 'keto-' : 'aldehydo-') + series+'-'+stem+'ose';
    zh = series+'-'+chinese+(carbonyl===2 ? '（开链酮式）' : '（开链醛式）');
    if (type === 'alditol') {
      const meso = ['rib','xyl','galact','erythr','all'].includes(stem);
      name = (meso ? '' : series+'-') + stem+'itol';
      zh = (meso ? 'meso-' : series+'-')+chinese+'醇';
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
  if (type==='aldonic') {
    name=series+'-'+stem+'onic acid'; zh=series+'-'+chinese+'酸';
  } else if (type==='uronic') {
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

// Sugar heads that can be linked through O to an acylglycerol or
// sphingoid. Verify the complete stereoisomer in naming-lipids.
export const glycolipidHeads=[];
for(const parent of parents.slice(0,3)) for(const a of ['α','β']) {
  const e=template(parent,'D',6,a,0);
  glycolipidHeads.push({head:e.smiles.slice(1),en:e.yl,zh:e.zhYl});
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
    if (['uronic','alditol','aldonic'].includes(type) && carbonyl!==1) continue;
    if (type==='aldonic' && ring) continue;
    if (type==='alditol' && (ring || !['gluc','galact','mann','rib','xyl','arabin','erythr','thre','id','all'].includes(stem))) continue;
    const closure = ring ? carbonyl+ring-2 : -1;
    if(type==='uronic' && closure===end) continue;
    const positions = modifications[type] ? Array.from({length:end-carbonyl},(_,j)=>carbonyl+j+1)
      .filter(p=>p!==closure) : [0];
    for(const series of ['D','L']) for(const anomer of (ring ? (type ? ['α','β'] : ['α','β','']) : ['']))
      for(const alkyl of (!type && ring ? [0,1,2] : [0])) for(const pos of positions) {
        if(!anomer && alkyl) continue;
        const entry=template(parent,series,ring,anomer,alkyl,type,pos);
        const s=canonicalSmiles(entry.smiles);
        if (!s) return null; // retry this library after RDKit recovers
        if (!map.has(s)) map.set(s,entry);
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
  const entry=library('',ring.length,n)?.get(s);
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
// Identify each substituent on its original oxygen. Hydrolysis creates
// temporary lookup fragments; every atom and every cut has to be accounted
// for. A cyclic acetal or a bridge to a second sugar cannot be a free arm.
// Hydroxy oxygen first. Removing that O gives the substituent in attachment order.
const oxyGroups=[
  ['OC','methyl','甲基','甲'],['OCC','ethyl','乙基','乙'],['OCCC','propyl','丙基','丙'],
  ['OC(C)C','propan-2-yl','异丙基','异丙'],['OCCCC','butyl','丁基','丁'],
  ['OCC=C','allyl','烯丙基','烯丙'],['OCC#C','prop-2-yn-1-yl','丙-2-炔-1-基','炔丙'],
  ['OCc1ccccc1','benzyl','苄基','苄'],['Oc1ccccc1','phenyl','苯基','苯'],
  ['Oc1ccc(OC)cc1','4-methoxyphenyl','4-甲氧基苯基','(4-甲氧基苯)'],
  ['Oc1ccc([N+](=O)[O-])cc1','4-nitrophenyl','4-硝基苯基','(4-硝基苯)'],
  ['OC(=O)C','acetyl','乙酰基'],['OC(=O)CC','propanoyl','丙酰基'],
  ['OC(=O)c1ccccc1','benzoyl','苯甲酰基'],['OC(c1ccccc1)(c1ccccc1)c1ccccc1','trityl','三苯甲基'],
  ['OCc1ccc(OC)cc1','4-methoxybenzyl','4-甲氧基苄基','(4-甲氧基苄)'],
  ['O[Si](C)(C)C(C)(C)C','tert-butyldimethylsilyl','叔丁基二甲基硅基'],
  ['O[Si](C)(C)C','trimethylsilyl','三甲基硅基'],
  ['OS(=O)(=O)c1ccc(C)cc1','tosyl','对甲苯磺酰基'],['OS(=O)(=O)C','mesyl','甲磺酰基'],
  ['OP(=O)(O)O','phosphate','磷酸'],
];
let oxyLibrary;
function derivatized(g,adj,ring) {
  if(![5,6].includes(ring.length) || ring.filter(i=>z(g.atoms[i])===8).length!==1 ||
      ring.some(i=>![6,8].includes(z(g.atoms[i]))))return null;
  const carbons=connected(ring.find(i=>z(g.atoms[i])===6),adj,j=>z(g.atoms[j])===6);
  if(carbons.size<4 || carbons.size>6)return null;
  const kept=new Set([...ring,...carbons]), cuts=new Map();
  for(const c of carbons) for(const o of adj[c]) {
    if(ring.includes(o)||carbons.has(o)) continue;
    if(z(g.atoms[o])!==8 || kept.has(o) || adj[o].length>2 || g.atoms[o].chg)return null;
    kept.add(o);
    if(adj[o].length===2)cuts.set(o,c);
  }
  if(!cuts.size)return null;
  const core=hydrolysed(g,kept,new Set(cuts.keys()));
  if(!core)return null;
  let unit;
  try {unit=classifyUnit(g,adj,ring,carbons,core);} finally {core.delete();}
  if(!unit || unit.alkyl)return null;
  if(!oxyLibrary) {
    const ref=new Map();
    for(const row of oxyGroups) {
      const smi=canonicalSmiles(row[0]);
      if(!smi || ref.has(smi))return null;
      ref.set(smi,row);
    }
    oxyLibrary=ref;
  }
  let glyco=null;
  const groups=new Map(), accounted=new Set(kept), phosphate=[];
  for(const [o,c] of cuts) {
    const seed=adj[o].find(j=>j!==c);
    if(kept.has(seed))return null;
    const part=connected(seed,adj,j=>j!==o);
    for(const id of part) {if(accounted.has(id))return null; accounted.add(id);}
    part.add(o);
    const alcohol=hydrolysed(g,part,new Set([o]));
    if(!alcohol)return null;
    let entry;
    try {entry=oxyLibrary.get(alcohol.get_smiles());} finally {alcohol.delete();}
    if(!entry)return null;
    const pos=unit.positions.get(c);
    if(!pos)return null;
    if(entry[1]==='phosphate')phosphate.push(pos);
    else if(c===unit.anom && entry[3]) {
      if(!unit.anomer)return null;
      glyco=entry;
    } else {
      if(!groups.has(entry))groups.set(entry,[]);
      groups.get(entry).push(pos);
    }
  }
  if(accounted.size!==g.atoms.length)return null;
  // Alkyl/aryl at the anomeric centre is a glycoside, acyl is O-acyl.
  // CCS 2017 §§8.4.4.8, 8.4.4.9.
  const order=([,en])=>en.replace(/^(?:[0-9]+-|tert-)/,'');
  const keys=[...groups.keys()].sort((a,b)=>order(a).localeCompare(order(b),'en'));
  const where=xs=>xs.slice().sort((a,b)=>a-b).join(',');
  const name=zh=>{
    const repeats=zh?['','','二','三','四','五','六']:['','','di','tri','tetra','penta','hexa'];
    const pre=keys.map(row=>{
      const loc=groups.get(row),word=row[zh?2:1];
      return where(loc)+'-'+(loc.length>1?repeats[loc.length]+'-':'')+'O-'+
        (/^[0-9]/.test(word)?'('+word+')':word)+'-';
    }).join('');
    const base=zh?unit.zh:unit.en;
    let out=pre+base;
    if(glyco)out=zh ? out+glyco[3]+'苷' : glyco[1]+' '+out.replace(/ose$/,'oside');
    if(phosphate.length)out+=(zh?'-':' ')+where(phosphate)+'-'+
      (zh?repeats[phosphate.length]+'磷酸酯':(['','','bis','tris','tetrakis','pentakis','hexakis'][phosphate.length]+'phosphate'));
    return out;
  };
  return {en:name(false),zh:name(true)};
}

function glycans(g,adj,rings) {
  // A cyclodextrin also has one macrocycle in the perceived ring set.
  // It must be completely accounted for by the glycosidic edges below.
  // Symmetric SSSR enumeration may list 2^n alternative paths around
  // one cycle. Use the cycle rank of the connected molecule.
  rings=rings.filter(r=>r.length<=12);
  const macro=g.bonds.length-g.atoms.length+1-rings.length;
  if(macro<0 || macro>1)return null;
  if(rings.length<2 || rings.length>10 || rings.some(r=>![5,6].includes(r.length) ||
      r.filter(i=>z(g.atoms[i])===8).length!==1 || r.some(i=>![6,8].includes(z(g.atoms[i]))))) return null;
  const owners=new Map(),carbons=[];
  for(const [i,r] of rings.entries()) {
    const start=r.find(j=>z(g.atoms[j])===6);
    const set=connected(start,adj,j=>z(g.atoms[j])===6);
    if(set.size<4||set.size>6) return null;
    for(const j of set) { if(owners.has(j)) return null; owners.set(j,i); }
    carbons.push(set);
  }
  const links=new Map();
  for(const [i,atom] of g.atoms.entries()) {
    if(z(atom)!==8||adj[i].length!==2) continue;
    const [a,b]=adj[i],u=owners.get(a),v=owners.get(b);
    if(u!=null&&v!=null&&u!==v) links.set(i,{a,b,u,v});
  }
  if(links.size!==rings.length-1+macro) return null;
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
  let doubleLink=null;
  for(const {a,b,u,v} of links.values()) {
    const da=units[u].anom===a,db=units[v].anom===b;
    if(!da&&!db || da&&!units[u].anomer || db&&!units[v].anomer) return null;
    if(da&&db) {
      if(doubleLink || macro || units[u].alkyl || units[v].alkyl)return null;
      if(units.length===2) {
        if(units.every(x=>x.parent==='gluc'&&x.ring===6&&x.series==='D'&&x.anomer==='α')) return {en:'α,α-trehalose',zh:'α,α-海藻糖'};
        if(units.some(x=>x.parent==='gluc'&&x.ring===6&&x.series==='D'&&x.anomer==='α') &&
           units.some(x=>x.parent==='fruct'&&x.ring===5&&x.series==='D'&&x.anomer==='β')) return {en:'sucrose',zh:'蔗糖'};
      }
      doubleLink=[u,v];
      continue;
    }
    const [donor,acceptor,pos]= da ? [u,v,b] : [v,u,a];
    if(donors.has(donor)) return null;
    donors.add(donor);
    children[acceptor].push({donor,to:units[acceptor].positions.get(pos)});
  }
  if(macro) {
    // CCS 2017 §8.4.5.2: a closed, unbranched alpha-1,4-D-glucan.
    const tag={6:'α',7:'β',8:'γ'}[units.length];
    if(!tag || !units.every(x=>x.parent==='gluc' && x.ring===6 && x.series==='D' &&
         x.anomer==='α' && !x.alkyl) || children.some(c=>c.length!==1 || c[0].to!==4))return null;
    const visited=new Set();
    let i=0;
    while(!visited.has(i)){visited.add(i);i=children[i][0].donor;}
    return i===0 && visited.size===units.length ? {en:tag+'-cyclodextrin',zh:tag+'-环糊精'} : null;
  }
  function depth(i,visited=new Set()) {
    if(visited.has(i))return 0;
    visited.add(i);
    return 1+Math.max(0,...children[i].map(e=>depth(e.donor,visited)));
  }
  // A non-reducing pair is named glycosyl-(n↔m)-glycoside. Prefer to
  // terminate on the less branched side. Break ties by a structural key.
  if(doubleLink) {
    const treeKey=i=>units[i].en+children[i].map(e=>e.to+treeKey(e.donor)).sort().join(';');
    const [donor,acceptor]=doubleLink.sort((a,b)=>depth(b)-depth(a)||treeKey(a).localeCompare(treeKey(b),'en'));
    if(donors.has(donor)||donors.has(acceptor))return null;
    donors.add(donor);
    children[acceptor].push({donor,to:units[acceptor].carbonyl,both:true});
  }
  const root=units.findIndex((_,i)=>!donors.has(i));
  if(root<0 || !children[root].length) return null;
  const chain=(i,lang,visited=new Set())=>{
    if(visited.has(i)) return null;
    visited.add(i);
    // Longest branch first, then lowest acceptor locant for equal lengths.
    const edges=children[i].slice().sort((a,b)=>depth(b.donor)-depth(a.donor)||a.to-b.to);
    const parts=edges.map(({donor,to,both})=>{
      const prefix=chain(donor,lang,visited);
      return prefix==null ? null : prefix+'-('+units[donor].carbonyl+(both?'↔':'→')+to+')';
    });
    if(parts.includes(null)) return null;
    let name=lang==='en' ? (i===root?units[i].en.replace(/^(methyl|ethyl) /,''):units[i].yl) : (i===root?units[i].zh:units[i].zhYl);
    if(doubleLink && i===root)name=lang==='en'?name.replace(/ose$/,'oside'):name+'苷';
    if(parts.length) name=parts[0]+'-'+parts.slice(1).map(p=>'['+p+']-').join('')+name;
    return name;
  };
  const r=units[root], d=children[root][0], u=units[d.donor];
  if(!doubleLink && units.length===2 && r.series==='D' && u.series==='D' && r.parent==='gluc' &&
     r.ring===6 && u.ring===6 && !r.alkyl) {
    const common={ 'gluc-α-4':['maltose','麦芽糖'], 'gluc-β-4':['cellobiose','纤维二糖'],
      'gluc-α-6':['isomaltose','异麦芽糖'], 'galact-β-4':['lactose','乳糖'],
      'gluc-β-6':['gentiobiose','龙胆二糖'], 'galact-α-6':['melibiose','蜜二糖'] };
    const word=common[[u.parent,u.anomer,d.to].join('-')];
    if(word) {const a=r.anomer?r.anomer+'-':''; return {en:a+word[0],zh:a+word[1]};}
  }
  const seen=new Set(), en=chain(root,'en',seen);
  return en&&seen.size===units.length?{en:['','methyl ','ethyl '][r.alkyl]+en,zh:chain(root,'zh')}:null;
}

// CCS 2017 §8.4.2.2. Read consecutive blocks from the carbonyl end
// of a fully defined Fischer chain, then cite them in the reverse order.
const fischerStems=new Map([
  ['R',['glycero','甘油']],['RR',['erythro','赤']],['LR',['threo','苏']],
  ['RRR',['ribo','核']],['LRR',['arabino','阿拉伯']],['RLR',['xylo','木']],['LLR',['lyxo','来苏']],
  ['RRRR',['allo','阿洛']],['LRRR',['altro','阿卓']],['RLRR',['gluco','葡萄']],['LLRR',['manno','甘露']],
  ['RRLR',['gulo','古洛']],['LRLR',['ido','艾杜']],['RLLR',['galacto','半乳']],['LLLR',['talo','塔洛']],
]);
function higherSugar(g,adj,n,target) {
  if(n<7||n>10||g.atoms.length!==n*2||g.atoms.some(a=>a.chg || ![6,8].includes(z(a))))return null;
  const centres=g.bonds.filter(b=>b.bo===2);
  if(centres.length!==1)return null;
  const carbon=i=>z(g.atoms[i])===6;
  const co=centres[0].atoms.find(carbon);
  if(co==null)return null;
  const cc=i=>adj[i].filter(carbon);
  const ketone=cc(co).length===2;
  const start=ketone?cc(co).find(i=>cc(i).length===1):co;
  if(start==null)return null;
  const ids=[];
  for(let p=start;p!=null;) {
    ids.push(p);
    const next=cc(p).filter(i=>!ids.includes(i));
    if(next.length>1)return null;
    p=next[0];
  }
  if(ids.length!==n)return null;
  let candidate=ketone?'OCC(=O)':'O=C',sides='';
  for(let i=ketone?2:1;i<n-1;i++) {
    const k=ids[i], order=adj[k], stereo=g.atoms[k].stereo;
    const o=order.find(j=>z(g.atoms[j])===8);
    if(o==null||order.length!==3||!['cw','ccw'].includes(stereo))return null;
    const left=(stereo==='cw')===(order[(order.indexOf(ids[i-1])+1)%3]===o);
    sides+=left?'L':'R';
    candidate+=tetra(left)+'(O)';
  }
  if(canonicalSmiles(candidate+'CO')!==target)return null;
  const prefixes=[];
  for(let i=0;i<sides.length;i+=4){
    const block=sides.slice(i,i+4),series=block.at(-1)==='R'?'D':'L';
    const name=fischerStems.get(series==='D'?block:block.replace(/[RL]/g,c=>c==='L'?'R':'L'));
    if(!name)return null;
    prefixes.unshift(name.map(x=>series+'-'+x+'-'));
  }
  const stem=['hept','oct','non','dec'][n-7],zh='庚辛壬癸'[n-7];
  return {en:prefixes.map(p=>p[0]).join('')+stem+(ketone?'-2-ulose':'ose'),
    zh:prefixes.map(p=>p[1]).join('')+zh+(ketone?'-2-酮糖':'糖')+(ketone?'（开链酮式）':'（开链醛式）')};
}

let sugarLookup;
function readHigherSugar(text) {
  const m=/^(?:([DL])-([\u4e00-\u9fff]+)-)?([DL])-([\u4e00-\u9fff]+)-([庚辛壬癸])(-2-酮)?糖\(开链([醛酮])式\)$/.exec(text);
  if(!m||!!m[6]!== (m[7]==='酮'))return null;
  const length=7+'庚辛壬癸'.indexOf(m[5])-(m[6]?3:2);
  let chain=m[6]?'OCC(=O)':'O=C';
  if(!!m[1]!== (length>4))return null;
  for(const i of length>4?[3,1]:[3]){
    const block=[...fischerStems].find(([key,n])=>n[1]===m[i+1]&&key.length===(i===3?4:length-4));
    if(!block)return null;
    for(const side of block[0])chain+=tetra((side==='L')!==(m[i]==='L'))+'(O)';
  }
  return chain+'CO';
}

// Anomeric oxygen first. In a ketose its C1 arm trades places with
// that oxygen relative to template(), so invert only that local parity.
function sugarRing(spec,arms,id=10,donor=false) {
  const {parent,series,anomer,ring}=spec;
  const [, ,sides,carbonyl=1]=parent;
  const closure=carbonyl+ring-2,end=sides.length+carbonyl+1;
  if(closure>end||[...arms.keys()].some(k=>k===closure||k<1||k>end))return null;
  if(donor&&(!anomer||arms.has(carbonyl)))return null;
  const start=donor?'':arms.has(carbonyl)?'O('+arms.get(carbonyl)+')':'O';
  const side=k=>'O'+(arms.get(k)||'');
  const left=k=>(sides[k-carbonyl-1]==='L')!==(series==='L');
  const cw=(anomer==='α')===(series==='D');
  const centre=carbonyl===1?(anomer?tetra(cw):'C'):(anomer?(cw?'[C@]':'[C@@]'):'C');
  let s=start+centre+'%'+id+(carbonyl===2?'(C'+side(1)+')':'');
  for(let k=carbonyl+1;k<closure;k++)s+=tetra(left(k))+'('+side(k)+')';
  if(closure===end)return s+'CO%'+id;
  let tail='';
  for(let k=closure+1;k<end;k++)tail+=tetra(left(k))+'('+side(k)+')';
  return s+tetra(!left(closure))+'('+tail+'C'+side(end)+')O%'+id;
}
function protectedSugar(text) {
  const arms=new Map();
  const put=(loc,mult,group)=>{
    const ids=loc.split(',').map(Number);
    if(!group||ids.length>6||' 一二三四五六'[ids.length]!== (mult||'一'))return false;
    for(const k of ids){
      if(arms.has(k))return false;
      arms.set(k,group[0].slice(1));
    }
    return true;
  };
  const ph=/-([1-6](?:,[1-6])*)-([二三四五六]?)磷酸酯$/.exec(text);
  if(ph){
    if(!put(ph[1],ph[2],oxyGroups.find(row=>row[1]==='phosphate')))return null;
    text=text.slice(0,ph.index);
  }
  for(;;){
    const part=/^([1-6](?:,[1-6])*)-(?:([二三四五六])-)?O-/.exec(text);
    if(!part)break;
    text=text.slice(part[0].length);
    const label=row=>(/^[0-9]/.test(row[2])?'('+row[2]+')':row[2])+'-';
    const row=oxyGroups.find(g=>g[1]!=='phosphate'&&text.startsWith(label(g)));
    if(!put(part[1],part[2],row))return null;
    text=text.slice(label(row).length);
  }
  const glyco=oxyGroups.find(row=>row[3]&&text.endsWith(row[3]+'苷'));
  if(glyco)text=text.slice(0,-glyco[3].length-1);
  const spec=ringWords.get(text);
  if(!spec||!spec.anomer)return null;
  if(glyco&&!put(String(spec.parent[3]||1),'',glyco))return null;
  return arms.size?sugarRing(spec,arms):null;
}

// Parse a tree from its reducing end. A second anomeric end (↔)
// consumes the root OH. A branch cannot reuse an occupied acceptor.
function readGlycan(text) {
  const word=/^([αβ]-)?(麦芽糖|纤维二糖|异麦芽糖|乳糖|龙胆二糖|蜜二糖)$/.exec(text);
  if(word){
    const [p,n]=({麦芽糖:['α-D-吡喃葡萄',4],纤维二糖:['β-D-吡喃葡萄',4],
      异麦芽糖:['α-D-吡喃葡萄',6],乳糖:['β-D-吡喃半乳',4],
      龙胆二糖:['β-D-吡喃葡萄',6],蜜二糖:['α-D-吡喃半乳',6]})[word[2]];
    text=p+'糖基-(1→'+n+')-'+(word[1]||'')+'D-吡喃葡萄糖';
  }
  if(text==='α,α-海藻糖')text='α-D-吡喃葡萄糖基-(1↔1)-α-D-吡喃葡萄糖苷';
  if(text==='蔗糖')text='α-D-吡喃葡萄糖基-(1↔2)-β-D-呋喃果糖苷';
  if(!/[→↔]/.test(text))return null;
  let count=0;
  function unit(s,donor=0) {
    if(++count>10)return null;
    const id=10+count;
    const m=/((?:[αβ]-)?[DL]-(?:吡喃|呋喃)[\u4e00-\u9fff]+?糖)(基|甲苷|乙苷|苷)?$/.exec(s);
    const spec=m&&ringWords.get(m[1]);
    if(!spec||!!donor!== (m[2]==='基'))return null;
    const c=spec.parent[3]||1;
    if(donor&&donor!==c)return null;
    const arms=new Map();
    if(['甲苷','乙苷'].includes(m[2])){
      if(!spec.anomer)return null;
      arms.set(c,m[2]==='甲苷'?'C':'CC');
    }
    s=s.slice(0,m.index);
    const edges=[];
    if(s){
      if(!s.endsWith('-'))return null;
      s=s.slice(0,-1);
      while(s.endsWith(']')){
        let k=s.length-1,lev=1;
        while(lev&&k>0){
          k--;
          if(s[k]===']')lev++;
          if(s[k]==='[')lev--;
        }
        if(!k||s[k-1]!=='-'||lev)return null;
        edges.push(s.slice(k+1,-1));
        s=s.slice(0,k-1);
      }
      edges.push(s);
    }
    let both=false;
    for(const part of edges){
      const link=/-\(([12])([↔→])([1-6])\)$/.exec(part);
      if(!link)return null;
      const to=+link[3];
      if((link[2]==='↔')!==(to===c)||arms.has(to))return null;
      if(to===c){
        if(donor || !spec.anomer)return null;
        both=true;
      }
      const next=unit(part.slice(0,link.index),+link[1]);
      if(!next)return null;
      arms.set(to,next);
    }
    if(both!== (m[2]==='苷'))return null;
    return sugarRing(spec,arms,id,!!donor);
  }
  return unit(text);
}
const ringWords=new Map();
export function sugarStructure(text) {
  if(!sugarLookup) {
    sugarLookup=new Map();
    for(const p of parents)for(const series of ['D','L'])for(const ring of [0,5,6]){
      const carbonyl=p[3]||1,end=p[2].length+carbonyl+1,closure=ring?carbonyl+ring-2:0;
      if(closure>end)continue;
      if(ring)for(const anomer of ['α','β','']){
        const {zh}=template(p,series,ring,anomer,0);
        ringWords.set(zh,{parent:p,series,ring,anomer});
      }
      for(const anomer of ring?['α','β']:['']) {
        const add=row=>sugarLookup.set(row.zh.replace(/（/g,'(').replace(/）/g,')'),row.smiles);
        for(const alkyl of ring?[0,1,2]:[0])add(template(p,series,ring,anomer,alkyl));
        for(let i=carbonyl+1;i<=end;i++)if(i!==closure)
          for(const type of Object.keys(modifications))add(template(p,series,ring,anomer,0,type,i));
        if(carbonyl===1 && closure!==end)add(template(p,series,ring,anomer,0,'uronic'));
        if(!ring && carbonyl===1 && !['erythr','thre'].includes(p[0]))add(template(p,series,ring,anomer,0,'aldonic'));
        if(!ring && carbonyl===1 && ['gluc','galact','mann','rib','xyl','arabin','erythr','thre','id','all'].includes(p[0]))
          add(template(p,series,ring,anomer,0,'alditol'));
      }
    }
    for(const [i,ch] of [...'αβγ'].entries()){
      let ring='';
      for(let j=6+i;j>0;j--)ring='O[C@H]'+j+'O[C@H](CO)[C@@H]'+(ring?'('+ring+')':'9')+'[C@H](O)[C@H]'+j+'O';
      sugarLookup.set(ch+'-环糊精',ring.replace(/^O/,'O9'));
    }
  }
  return sugarLookup.get(text)||readHigherSugar(text)||protectedSugar(text)||readGlycan(text);
}

export function extendedSugar(input,target) {
  if(!target || target.includes('.'))return null;
  if(!input.atoms.every(a=>['C','O','N','P','S','Si','H'].includes(a.el))) return null;
  if(input.atoms.some(a=>a.charge) && (input.atoms.reduce((s,a)=>s+a.charge,0)!==0 ||
    input.atoms.some(a=>a.charge && !((a.el==='N'&&a.charge===1)||(a.el==='O'&&a.charge===-1)))))return null;
  const nC=input.atoms.filter(a=>a.el==='C').length, nO=input.atoms.filter(a=>a.el==='O').length;
  if(nC<4||nC>60||nO<3) return null;
  return withMol(target,mol=>{
    const {g,adj,rings}=topology(mol);
    if(!rings.length && nC>=7 && nC===nO) return higherSugar(g,adj,nC,target);
    if(rings.length>=1 && nO>=4 && (nC>nO || g.atoms.some(a=>[14,15,16].includes(z(a))))) {
      for(const r of rings) {
        const deriv=derivatized(g,adj,r);
        if(deriv)return deriv;
      }
    }
    if(rings.length>=2) return glycans(g,adj,rings);
    const ring=rings[0]?.length||0;
    if(ring && ![5,6].includes(ring)) return null;
    if(nO>=4 && nO<=6 && (ring ? nC>=nO && nC<=nO+2 : nC===nO) &&
         g.atoms.every(a=>[6,8].includes(z(a)))) {
      const simple=library('',ring,nO)?.get(target);
      if(simple && (!ring || simple.anomer))return {en:simple.en,zh:simple.zh};
    }
    const types=input.atoms.some(a=>a.el==='P') ? ['phosphate'] :
      input.atoms.some(a=>a.el==='N') ? ['amino','acetamido'] : ['deoxy','methoxy','uronic','aldonic','alditol'];
    for(const type of types) {
      const n=nC-(type==='methoxy'?1:type==='acetamido'?2:0);
      if(n<4||n>6) continue;
      const e=library(type,ring,n)?.get(target);
      if(e) return {en:e.en,zh:e.zh};
    }
    return null;
  });
}
