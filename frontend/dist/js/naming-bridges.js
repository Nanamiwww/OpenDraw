// IR-9.2.5. Symmetry is established on the drawn donor graph, not inferred
// from a total formula or a free-text μ declaration. Full ligand graphs
// distinguish a shared donor from two donors on opposite ends of a bridge.
import { chemicalPattern, matchesPattern } from './naming-graph-pattern.js';

export const catalystLigands=[
  ['[C-:1]#[O+]','carbonyl','羰基','1C'],
  ['[O-2:1]','oxido','氧','0O'],
  ['[S-2:1]','sulfido','硫','0S'],
  ['[P:1](C(C)(C)C)(C(C)(C)C)C(C)(C)C','tri-tert-butylphosphane','三叔丁基膦','3P',true],
  ['C[P:1](c1ccccc1)c1ccccc1','methyldiphenylphosphane','甲基二苯基膦','3P',true],
  ...[['C','methyl','甲基'],['OC','methoxy','甲氧基'],['F','fluoro','氟'],['Cl','chloro','氯'],
    ['C(F)(F)F','trifluoromethyl','三氟甲基']].flatMap(([sub,en,zh])=>
    [2,3,4].map(n=>{
      const aryl='c1'+'c'.repeat(n-1)+'('+sub+')'+'c'.repeat(6-n)+'1';
      return ['[P:1]('+aryl+')('+aryl+')'+aryl,'tris('+n+'-'+en+'phenyl)phosphane',
        '三('+n+'-'+zh+'苯基)膦','3P',true];
    }))
];

const rows=[
  ['[Cl-:1]','chlorido','氯'],['[Br-:1]','bromido','溴'],['[F-:1]','fluorido','氟'],['[I-:1]','iodido','碘'],
  ['[OH-:1]','hydroxido','羟基'],['[O-2:1]','oxido','氧'],['[S-2:1]','sulfido','硫'],['[NH2-:1]','amido','氨基'],
  ['[C-:1]#[O+]','carbonyl','羰基'],['C[O-:1]','methoxido','甲氧基'],['CC[O-:1]','ethoxido','乙氧基'],
  ['CC(C)[O-:1]','propan-2-olato','异丙氧基'],['CC(C)(C)[O-:1]','tert-butoxido','叔丁氧基'],
  ['c1ccccc1[O-:1]','phenolato','苯氧基'],['C[S-:1]','methanethiolato','甲硫基'],
  ['CC[S-:1]','ethanethiolato','乙硫基'],['c1ccccc1[S-:1]','benzenethiolato','苯硫基'],
  ['[n:1]1cc[n:1]cc1','pyrazine-κN:κN′','吡嗪-κN:κN′'],
  ['[n:1]1ccc(-c2cc[n:1]cc2)cc1','4,4′-bipyridine-κN:κN′','4,4′-联吡啶-κN:κN′'],
  ['[n:1]1ccc(CCc2cc[n:1]cc2)cc1','1,2-di(pyridin-4-yl)ethane-κN:κN′','1,2-二(吡啶-4-基)乙烷-κN:κN′'],
  ['[N:1]12CC[N:1](CC1)CC2','1,4-diazabicyclo[2.2.2]octane-κN:κN′','1,4-二氮杂双环[2.2.2]辛烷-κN:κN′'],
  ['[NH2:1]CC[NH2:1]','ethane-1,2-diamine-κN:κN′','乙二胺-κN:κN′'],
  ['[N-:1]=[N+]=[N-:1]','azido-κN:κN′','叠氮根-κN:κN′'],
  ['[O-:1]S(=O)(=O)[O-:1]','sulfato-κO:κO′','硫酸根-κO:κO′'],
  ['[O-:1]C(=O)[O-:1]','carbonato-κO:κO′','碳酸根-κO:κO′'],
  ['[O-:1]C(=O)C(=O)[O-:1]','oxalato-κO:κO′','草酸根-κO:κO′'],
  ...[['','formato','甲酸根'],['C','acetato','乙酸根'],['CC','propanoato','丙酸根'],['CCC','butanoato','丁酸根'],
    ['CC(C)','2-methylpropanoato','2-甲基丙酸根'],['CC(C)(C)','2,2-dimethylpropanoato','2,2-二甲基丙酸根'],
    ['FC(F)(F)','trifluoroacetato','三氟乙酸根'],['ClC','chloroacetato','氯乙酸根'],['c1ccccc1','benzoato','苯甲酸根'],
    ...[['C','methyl','甲基'],['CO','methoxy','甲氧基'],['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴']].map(
      ([s,e,z])=>[s+'c1ccc(cc1)','4-'+e+'benzoato','4-'+z+'苯甲酸根'])]
    .map(([s,e,z])=>[s+'C(=[O:1])[O-:1]',e+'-κO:κO′',z+'-κO:κO′']),
  ...['methane','ethane','propane','butane'].map((alkane,i)=>{
    const arm='[P:1](c1ccccc1)(c1ccccc1)',loc=i?'1,'+(i+1)+'-':'';
    return [arm+'C'.repeat(i+1)+arm,loc+'bis(diphenylphosphanyl)'+alkane+'-κP:κP′',
      loc+'双(二苯基膦基)'+'甲乙丙丁'[i]+'烷-κP:κP′'];
  })
];
const library=rows.map(([smiles,en,zh])=>{
  const pattern=chemicalPattern(smiles);
  return {smiles,en,zh,pattern,donors:pattern.atoms.filter(a=>a.map===1).length,
    charge:pattern.atoms.reduce((s,a)=>s+(a.charge||0),0)};
});

// A bridge family spans every metal or the same number of copies spans each
// pair. E.g. μ₃-O and 6 acetates on Fe₃, μ₄-O and 6 acetates on Zn₄. Reject
// missing edges, asymmetric ends and unassigned locants in other clusters.
function covers(g,n) {
  if(g.span===n)return true;
  return g.span===2&&g.count%(n*(n-1)/2)===0;
}
export function bridgePairs(g,n) {
  const ids=Array.from({length:n},(_,i)=>i);
  if(g.span===n)return Array(g.count).fill(ids);
  const edges=ids.flatMap(i=>ids.slice(i+1).map(j=>[i,j]));
  return Array.from({length:g.count},(_,i)=>edges[i%edges.length]);
}
export function identifyBridges(at,metals,matchTerminal,refuse) {
  const n=metals.length,sites=new Set(metals),seen=new Set(metals);
  const termini=metals.map(()=>[]),bridges=new Map();
  for(let start=0;start<at.length;start++) {
    if(seen.has(start))continue;
    const ids=[start],donors=new Set(),ends=new Set();
    let links=0;
    seen.add(start);
    for(const i of ids)for(const e of at[i].nb) {
      if(sites.has(e.to)) {
        if(e.o!==9||!e.donates)refuse('配位键应从给体指向金属');
        donors.add(i);ends.add(metals.indexOf(e.to));links++;
      } else if(e.o===9)refuse('配体内部有未识别的配位键');
      else if(!seen.has(e.to)){ids.push(e.to);seen.add(e.to);}
    }
    if(!ends.size)refuse('配合物含未连接的组分');
    if(ends.size===1) {
      const ligand=matchTerminal(at,ids,donors);
      if(!ligand)refuse('未识别多核配合物的端基配体或给体位置');
      termini[[...ends][0]].push({...ligand,denticity:donors.size});
      continue;
    }
    const span=ends.size;
    if(links!==span || (span!==2&&span!==n) || (donors.size!==1&&span!==2))
      refuse('桥联端点或配位方式超出支持范围');
    const ligand=library.find(l=>l.donors===donors.size&&matchesPattern(at,ids,l.pattern,donors));
    if(!ligand)refuse('桥联配体、给体或电荷未识别');
    const key=span+'/'+ligand.en;
    if(!bridges.has(key))bridges.set(key,{...ligand,span,count:0,pairs:[],sites:[],via:[],nodes:[]});
    const g=bridges.get(key);
    g.sites.push(...donors);g.nodes.push(...ids);g.via.push(...[...ends].map(i=>metals[i]));
    g.count++;g.pairs.push([...ends].sort().join(','));
  }
  const signature=ls=>ls.map(l=>l.en).sort().join('|');
  if(!bridges.size||termini.some(ls=>signature(ls)!==signature(termini[0])))
    refuse('多核命名需要明确的桥联配体和等价金属配位环境');
  const shared=[...bridges.values()];
  for(const g of shared)if(!covers(g,n)||g.count>9||
    g.pairs.sort().join('|')!==bridgePairs(g,n).map(x=>x.join(',')).sort().join('|'))
    refuse('各金属之间的桥联数不相等');
  for(const g of shared)g.text={zh:word(g,'zh'),en:word(g,'en')};
  const groups=[];
  for(const ligand of termini[0]) {
    const same=groups.find(g=>g.en===ligand.en);
    if(same)same.count++;else groups.push({...ligand,count:1});
  }
  return {groups,shared};
}

const cn=['','','二','三','四','五','六','七','八','九'];
const short=['','','di','tri','tetra','penta','hexa','hepta','octa','nona'];
const long=['','','bis','tris','tetrakis','pentakis','hexakis','heptakis','octakis','nonakis'];
function word(g,lang){
  const {span,count}=g,mu='μ'+(span===2?'':'₀₁₂₃₄'[span])+'-',name=mu+g[lang];
  if(count===1)return name;
  if(!/κ|[()]/.test(g.en))return (lang==='zh'?cn:short)[count]+'-'+name;
  return (lang==='zh'?cn:long)[count]+(g.en.includes('(')?'['+name+']':'('+name+')');
}
export function clusterWords(shared,n,lang,shell,bare=false){
  const head=shared.slice().sort((a,b)=>a.en<b.en?-1:a.en>b.en?1:b.span-a.span).map(g=>word(g,lang)).join('-');
  if(bare)return head+(lang==='zh'?'合'+cn[n]+shell.slice(1):short[n]+shell);
  return head+(/[\])]$/.test(head)?'':'-')+(lang==='zh'?cn:long)[n]+'['+shell+']';
}

const inverse=new Map();
function bridgeWords(n,lang){
  if(!inverse.has(n+lang)) {
    const words=[];
    for(const l of library)for(const span of (n>2&&l.donors===1?[2,n]:[2]))for(let count=1;count<=9;count++){
      const g={...l,span,count};
      if(!covers(g,n)||span*count/n>9)continue;
      const w=word(g,lang);
      words.push([w,g]);
    }
    inverse.set(n+lang,words);
  }
  return inverse.get(n+lang);
}
export function readCluster(text,lang) {
  for(let n=2;n<=4;n++) {
    const bare=!text.endsWith(']');
    const open=bare?(lang==='zh'?'合'+cn[n]:short[n]):(lang==='zh'?cn:long)[n]+'[';
    for(let i=text.indexOf(open);i>=0;i=text.indexOf(open,i+open.length)){
    if(i<1)continue;
    const prefix=text.slice(0,i),shell=(bare&&lang==='zh'?'合':'')+text.slice(i+open.length,bare?undefined:-1);
    // A literal ligand word is matched before any separator is consumed.
    // Avoid parsing a positional hyphen, κ qualifier or inner bracket as
    // the end of the bridge block.
    const shared=[];
    let p=0;
    while(p<prefix.length&&shared.length<9){
      const matches=bridgeWords(n,lang).filter(([w])=>prefix.startsWith(w,p)&&
        (p+w.length===prefix.length||prefix[p+w.length]==='-'));
      if(!matches.length)break;
      const [w,g]=matches.reduce((a,b)=>a[0].length>b[0].length?a:b);
      shared.push(g);p+=w.length;if(prefix[p]==='-')p++;
    }
    if(shared.length&&new Set(shared.map(g=>g.span+'/'+g.en)).size===shared.length&&
        clusterWords(shared,n,lang,shell,bare)===text)return {shared,shell,n,bare};
    }
  }
  return null;
}
