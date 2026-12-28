// Fatty acyl residues and stereospecific glycerol numbering (IUPAC Lip-2).
// Use the graph only to propose residues. Rebuild the entire stereochemical
// reference and require equality, including every charge and every E/Z bond.
import { canonicalSmiles } from './rdkit.js';

import { glycolipidHeads } from './naming-carbohydrates.js';
const residues=new Map();
for(const [n,e,z] of [
  [2,'acet','乙'],[3,'propan','丙'],[4,'butyr','丁'],[5,'valer','戊'],[6,'hexan','己'],
  [7,'heptan','庚'],[8,'octan','辛'],[9,'nonan','壬'],[10,'decan','癸'],[11,'undecan','十一烷'],
  [12,'laur','月桂'],[13,'tridecan','十三烷'],[14,'myrist','肉豆蔻'],[15,'pentadecan','十五烷'],
  [16,'palmit','棕榈'],[17,'heptadecan','十七烷'],[18,'stear','硬脂'],[19,'nonadecan','十九烷'],
  [20,'arachid','花生'],[21,'henicosan','二十一烷'],[22,'behen','山嵛'],[23,'tricosan','二十三烷'],
  [24,'lignocer','木蜡'],[26,'hexacosan','二十六烷'],[28,'octacosan','二十八烷'],[30,'triacontan','三十烷']
]) residues.set(n+':',{en:e+(n===2?'yl':'oyl'),zh:z+'酰',acid:e+(e.endsWith('an')?'oic acid':'ic acid'),cn:z+'酸'});
for (const [key,e,z,ac] of [
  ['14:9Z','myristole','肉豆蔻油'],['16:9Z','palmitole','棕榈油'],
  ['18:9Z','ole','油'],['18:9E','elaid','反油'],['18:11Z','cis-vaccen','顺式异油'],
  ['18:11E','trans-vaccen','反式异油'],['18:9Z,12Z','linole','亚油'],
  ['18:9Z,12Z,15Z','α-linolen','α-亚麻'],['18:6Z,9Z,12Z','γ-linolen','γ-亚麻'],
  ['18:6Z,9Z,12Z,15Z','stearidon','十八碳四烯','stearidonic acid'],
  ['20:8Z,11Z,14Z','dihomo-γ-linolen','二高-γ-亚麻'],
  ['20:5Z,8Z,11Z,14Z','arachidon','花生四烯'],
  ['20:5Z,8Z,11Z,14Z,17Z','eicosapentaen','二十碳五烯'],
  ['22:13Z','eruc','芥'],['22:4Z,7Z,10Z,13Z,16Z,19Z','docosahexaen','二十二碳六烯'],
  ['24:15Z','nervon','神经']
]) {
  // "二十碳五烯酸" alone gives neither positions nor geometry.
  // Follow the locant convention for polyenes on pp. 215–216.
  const stem=/碳[四五六]烯$/.test(z)?'('+key.split(':')[1]+')-'+z:z;
  residues.set(key,{en:e+'oyl',zh:stem+'酰',acid:ac||e+(/(?:penta|hexa)en$/.test(e)?'oic acid':'ic acid'),cn:stem+'酸'});
}

function graph(input) {
  const nodes=input.atoms.map((a,i)=>({id:i,el:a.el,nb:[]}));
  for (const {a,b,order} of input.bonds) {
    if (nodes[a].el==='H' || nodes[b].el==='H') continue;
    nodes[a].nb.push({to:nodes[b],order});
    nodes[b].nb.push({to:nodes[a],order});
  }
  return nodes;
}
function chain(root,input) {
  const seen=new Set(), unsaturated=[],body=[],bonds=[];
  let node=root,from=null;
  while (node) {
    if (node.el!=='C' || seen.has(node) || seen.size>=30) return null;
    seen.add(node);
    const edges=node.nb.filter(b=>!from ? b.to.el==='C' : b.to!==from);
    if (edges.length>1 || !from && edges.length!==1) return null;
    body.push(!from?'C(=O)':'C');
    if (!edges.length) break;
    const [{to,order}]=edges;
    const k=seen.size;
    if (order===2) {
      const descriptor=input.cip?.bonds?.find(([a,b])=>a===node.id&&b===to.id || b===node.id&&a===to.id)?.[2];
      const ez=(descriptor||'').replace(/[()]/g,'');
      if (!['E','Z'].includes(ez)) return null;
      unsaturated.push(k+ez);
      bonds[k-1]='/'; bonds[k]='='; bonds[k+1]=ez==='Z'?'\\':'/';
    } else if (order!==1) return null;
    from=node; node=to;
  }
  const r=residues.get(body.length+':'+unsaturated.join(','));
  if (!r) return null;
  const parts=body.flatMap((item,i)=>i?[bonds[i]||'',item]:[item]);
  return {...r,n:body.length,right:parts.join(''),left:parts.reverse().join('')};
}

// The chiral string starts at sn-1 and explicitly branches to sn-3.
// The second glycerol (PG) and inositol (PI) also have fixed configurations.
const phospho=[
  ['P(=O)([O-])OCC[N+](C)(C)C','phosphocholine','磷酰胆碱'],
  // CCS p. 435 draws P–OH and NH2. ChEBI:73005 distinguishes the
  // zwitterion from ChEBI:73127 even though the net charges agree.
  ['P(=O)([O-])OCC[NH3+]','phosphoethanolamine zwitterion','磷酰氨基乙醇(两性离子)'],
  ['P(=O)(O)OCCN','phosphoethanolamine','磷酰氨基乙醇'],
  ['P(=O)([O-])OCC[NH2+]C','phospho-N-methylethanolamine','磷酰-N-甲基氨基乙醇'],
  ['P(=O)([O-])OCC[NH+](C)C','phospho-N,N-dimethylethanolamine','磷酰-N,N-二甲基氨基乙醇'],
  ['P(=O)(O)OC[C@H](N)C(=O)O','phospho-L-serine','磷酰-L-丝氨酸'],
  ['P(=O)([O-])OC[C@H]([NH3+])C(=O)[O-]','phospho-L-serine','磷酰-L-丝氨酸',1],
  ['P(=O)(O)OC[C@@H](O)CO','phospho-(1′-sn-glycerol)','磷酰-(1′-sn-甘油)'],
  ['P(=O)([O-])OC[C@@H](O)CO','phospho-(1′-sn-glycerol)','磷酰-(1′-sn-甘油)',1],
  ...['O','[O-]'].map((o,i)=>['P(=O)('+o+')O[C@@H]1[C@H](O)[C@H](O)[C@@H](O)[C@H](O)[C@H]1O',
    'phospho-1D-myo-inositol','磷酰-1D-myo-肌醇',i]),
  ['P(=O)(O)O','phosphate','磷酸'],
  ['P(=O)([O-])O','phosphate','磷酸',1],
  ['P(=O)([O-])[O-]','phosphate','磷酸',2]
];
const vacant={right:'',left:'',en:'',zh:'',n:0};
function acylArm(c,chains) {
  const oxygen=c.nb.find(b=>b.to.el==='O' && b.order===1)?.to;
  if (!oxygen) return null;
  const other=oxygen.nb.filter(b=>b.to!==c);
  if (!other.length) return vacant;
  if (other.length!==1 || other[0].order!==1) return null;
  const end=other[0].to;
  return end.el==='P'?{phosphate:true} : chains.get(end) || (end.el==='C' && end.nb.some(b=>b.to!==oxygen && b.to.el==='O')?{glycoside:true}:null);
}
function oilName(arms,sn,phospholipid=false) {
  const grouped=new Map();
  arms.forEach((a,i)=>{
    if (!a.en) return;
    if (!grouped.has(a.en)) grouped.set(a.en,{...a,locants:[]});
    grouped.get(a.en).locants.push(i+1);
  });
  const prefix=lang=>[...grouped.values()].map(a=>a.locants.join(',')+'-'+
    (lang==='en'?['','','di','tri']:['','','二','三'])[a.locants.length]+a[lang]).join('-');
  // CCS 2017 §§8.7.2–8.7.4. Specify O-acylation on the glycerol
  // scaffold. Retained fatty-acid stems are also used in §8.7.3.2.4.
  const zh=[...grouped.values()].map(a=>{
    const n=a.locants.length, locants=a.locants.join(',')+'-';
    if(phospholipid)return locants+(n===2?'二('+a.zh+'基)':a.zh+'基');
    return (n===3?'':locants)+['','','二-','三-'][n]+'O-'+a.zh+'基';
  }).join('-');
  return {en:prefix('en')+(sn?'-sn-':'')+'glycerol',zh:zh+(sn?'-sn-':'')+'甘油'};
}
function glycerol(nodes,chains,match) {
  for (const centre of nodes) {
    if (centre.el!=='C' || centre.nb.length!==3 || centre.nb.some(b=>b.order!==1)) continue;
    const ends=centre.nb.filter(b=>b.to.el==='C'&&b.to.nb.length===2).map(b=>b.to);
    if (ends.length!==2) continue;
    const b=acylArm(centre,chains);
    if (!b || b.phosphate || b.glycoside) continue;
    for(let i=0;i<2;i++) {
      const a=acylArm(ends[i],chains),c=acylArm(ends[1-i],chains);
      if (!a || !c || a.phosphate || a.glycoside) continue;
      const core=a.left+'OC[C@H](CO', end=')O'+b.right;
      if (c.glycoside) {
        if (!a.en && !b.en) continue;
        for(const {head,en,zh} of glycolipidHeads) if(match(core+head+end)) {
          const oil=oilName([a,b],true);
          return {en:'3-O-'+en+'-'+oil.en,zh:'3-O-'+zh+'-'+oil.zh};
        }
      } else if (c.phosphate) {
        if (!a.en && !b.en) continue;
        for (const [head,e,z,q=0] of phospho) {
          if (!match(core+head+end)) continue;
          const groups=oilName([a,b],true,true),charge=q?'('+q+'−)':'';
          return {en:groups.en.slice(0,-1)+'-3-'+e+charge,zh:groups.zh+'-3-'+z+charge};
        }
      } else if (a.en || b.en || c.en) {
        const same=a.en===c.en;
        if (match((same?core.replace('[C@H]','C'):core)+c.right+end))
          return oilName([a,b,c],!same);
      }
    }
  }
  return null;
}
function* conjugates(r) {
  const prefix=r.left;
  for(const [tail,en,zh] of [
    ['O',r.acid,r.cn],['[O-]',r.acid.replace(/ic acid$/,'ate'),r.cn+'根离子'],
    ['OC','methyl '+r.acid.replace(/ic acid$/,'ate'),r.cn+'甲酯'],
    ['OCC','ethyl '+r.acid.replace(/ic acid$/,'ate'),r.cn+'乙酯'],
    ['N',r.acid.replace(/ic acid$/,'amide'),r.zh+'胺'],
    ['NCCO','N-'+r.en+'ethanolamine','N-'+r.zh+'乙醇胺'],
    ['NCC(=O)O','N-'+r.en+'glycine','N-'+r.zh+'甘氨酸'],
    ['NCCS(=O)(=O)O','N-'+r.en+'taurine','N-'+r.zh+'牛磺酸'],
    ['O[C@H](CC(=O)[O-])C[N+](C)(C)C','O-'+r.en+'-L-carnitine','O-'+r.zh+'-L-肉碱'],
    ['O[C@@H](CC(=O)[O-])C[N+](C)(C)C','O-'+r.en+'-D-carnitine','O-'+r.zh+'-D-肉碱']
  ]) yield [prefix+tail,en,zh];
  for (const [stem,name,cn] of [['CCCCCCCCCCCCC/C=C/','sphingosine','鞘氨醇'],['CCCCCCCCCCCCCCC','sphinganine','鞘氨醇烷']]) {
    const base=stem+'[C@@H](O)[C@H](CO';
    yield [base+')N'+r.right,'N-'+r.en+name,'N-'+r.zh+'基'+cn];
    for(const {head,en,zh} of glycolipidHeads)
      yield [base+head+')N'+r.right,'N-'+r.en+'-1-O-'+en+name,'N-'+r.zh+'基-1-O-'+zh+cn];
    yield [base+'P(=O)([O-])OCC[N+](C)(C)C)N'+r.right,'N-'+r.en+name+'-1-phosphocholine','N-'+r.zh+'基'+cn+'-1-磷酰胆碱'];
  }
}
function conjugate(r,match){
  for(const [s,en,zh] of conjugates(r))if(match(s))return {en,zh};
  return null;
}
// Reverse the locanted semi-systematic form without enumerating a
// catalogue of lipids. Build the acyl side from its numbered double
// bonds and the glycerol from its *sn* labels, not input word order.
function acylChain(key,r){
  const [count,sites]=key.split(':'),n=Number(count);
  const bonds=[];
  for(const site of sites.split(',').filter(Boolean)){
    const k=parseInt(site,10);
    bonds[k-1]='/';bonds[k]='=';bonds[k+1]=site.endsWith('Z')?'\\':'/';
  }
  const parts=['C(=O)'];
  for(let i=1;i<n;i++)parts.push(bonds[i]||'','C');
  return {...r,n,right:parts.join(''),left:parts.reverse().join('')};
}

let lexicon;
function lipidWords(){
  if(lexicon)return lexicon;
  const simple=new Map(),arms=new Map(),heads=new Map();
  for(const [key,r] of residues){
    const side=acylChain(key,r);
    for(const [smiles,en,zh] of conjugates(side))simple.set(zh,smiles);
    // "1,2-二(棕榈酰基)" and "1,2-二-O-棕榈酰基" have different
    // contexts. Keep all three acyl slots explicit before assembling.
    arms.set(r.zh+'基',side);
  }
  for(const [head,,z,q=0] of phospho)heads.set(z+(q?'('+q+'−)':''),head);
  lexicon={simple,arms,heads};
  return lexicon;
}

export function lipidStructure(text){
  if(text.length>350||!/(?:甘油|酰|胆碱|酸|酸根离子|酯|肉碱|鞘氨醇)/.test(text))return null;
  const s=text.replaceAll("'","′").replace(/\(([12])-\)/g,'($1−)')
    .replace(/(?<![一二三四五六七八九十])十([二四六八])烷酰/g,(_,n)=>({二:'月桂',四:'肉豆蔻',六:'棕榈',八:'硬脂'})[n]+'酰')
    .replace('叁-O-','三-O-');
  const {simple,arms,heads}=lipidWords();
  if(simple.has(s))return simple.get(s);
  const frame=/^(.+?)(-sn-)?甘油(?:-3-(.+))?$/.exec(s);
  if(!frame)return null;
  let [,body,sn,head]=frame,cap=head&&heads.get(head);
  if(head&&!cap)return null;
  if(!head&&body.startsWith('3-O-')){
    for(const item of glycolipidHeads){
      const pre='3-O-'+item.zh+'-';
      if(body.startsWith(pre)){cap=item.head;body=body.slice(pre.length);break;}
    }
  }
  const slots=[vacant,vacant,vacant];
  while(body){
    const part=(head?/^([12](?:,[12])?)-(二\()?/:/^(?:([123](?:,[123])?)-)?(二-|三-)?O-/).exec(body);
    if(!part)return null;
    const loc=(part[1]||'1,2,3').split(',').map(Number);
    if(loc.length!==(part[2]?part[2][0]==='二'?2:3:1))return null;
    body=body.slice(part[0].length);
    const key=[...arms.keys()].find(z=>body.startsWith(z));
    if(!key)return null;
    body=body.slice(key.length);
    if(head&&part[2]){
      if(!body.startsWith(')'))return null;
      body=body.slice(1);
    }
    if(body){if(body[0]!=='-'||body.length<2)return null;body=body.slice(1);}
    for(const k of loc){
      if(slots[k-1]!==vacant||k===3&&cap)return null;
      slots[k-1]=arms.get(key);
    }
  }
  const [a,b,c]=slots;
  if(!!sn!==!!(cap||a!==c))return null;
  return a.left+'OC'+(sn?'[C@H]':'C')+'(CO'+(cap||c.right)+')O'+b.right;
}

export function lipidName(input,target) {
  const atoms=input.atoms.filter(a=>a.el!=='H');
  if (atoms.length>150 || atoms.some(a=>!['C','O','P','N','S'].includes(a.el)) || input.bonds.some(b=>b.order===9)) return null;
  const nodes=graph(input), chains=new Map();
  for (const c of nodes) {
    if (c.el!=='C' || c.nb.length!==3 || !c.nb.some(b=>b.order===2 && b.to.el==='O') ||
        !c.nb.some(b=>b.order===1 && ['O','N'].includes(b.to.el))) continue;
    const r=chain(c,input);
    if (r) chains.set(c,r);
  }
  if (!chains.size || chains.size>3) return null;
  const charge=atoms.reduce((n,a)=>n+a.charge,0);
  const match=s=>(s.match(/[CONSP]/g)||[]).length===atoms.length &&
    (s.match(/\+/g)||[]).length-(s.match(/-/g)||[]).length===charge && canonicalSmiles(s)===target;
  return glycerol(nodes,chains,match) || (chains.size===1 && conjugate([...chains.values()][0],match)) || null;
}
