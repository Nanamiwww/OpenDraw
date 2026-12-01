// Explicit donor -> metal bonds establish the coordination sphere. Each
// connected ligand is compared as a whole, including H, charge and donor sites.
import { chemicalPattern, matchesPattern } from './naming-graph-pattern.js';

const centres = {
  Ag: ['silver','银','argentate',{1:[2]}], Cu:['copper','铜','cuprate',{1:[2,4],2:[4,6]}],
  Zn: ['zinc','锌','zincate',{2:[4,6]}], Ni:['nickel','镍','nickelate',{2:[4,6]}],
  Co: ['cobalt','钴','cobaltate',{2:[6],3:[6]}], Pt:['platinum','铂','platinate',{2:[4]}],
  Pd: ['palladium','钯','palladate',{2:[4]}], Fe:['iron','铁','ferrate',{2:[6],3:[6]}],
  Cr: ['chromium','铬','chromate',{3:[6]}], Ru:['ruthenium','钌','ruthenate',{2:[6]}],
};
const prefixes = ['', '', 'di', 'tri', 'tetra', 'penta', 'hexa'];
const complexPrefixes = ['', '', 'bis', 'tris', 'tetrakis', 'pentakis', 'hexakis'];
const numerals = ['', '', '二', '三', '四', '五', '六'];
const roman = ['', 'I', 'II', 'III'];

// Label each ligating atom with map 1. The Chinese order separates inorganic
// anions, inorganic neutral ligands, then organic ligands, by donor element.
const ligands = [
  ['[NH3:1]','ammine','氨','1N'], ['[OH2:1]','aqua','水','1O'],
  ...[['F','fluorido','氟'],['Cl','chlorido','氯'],['Br','bromido','溴'],['I','iodido','碘']].map(
    ([el,en,zh])=>['['+el+'-:1]',en,zh,'0'+el]),
  ['[OH-:1]','hydroxido','羟基','0O'],
  ['CC#[N:1]','acetonitrile','乙腈','3N',true], ['CCC#[N:1]','propanenitrile','丙腈','3N',true],
  ['[n:1]1ccccc1','pyridine','吡啶','3N',true],
  ['[NH2:1]CC[NH2:1]','ethane-1,2-diamine','乙二胺','3N',true],
  ['[NH2:1]CCC[NH2:1]','propane-1,3-diamine','1,3-丙二胺','3N',true],
  ['[n:1]1ccccc1-c1cccc[n:1]1','2,2′-bipyridine','2,2′-联吡啶','3N',true],
  ['[n:1]1cccc2ccc3ccc[n:1]c3c12','1,10-phenanthroline','1,10-菲咯啉','3N',true],
  ['[O-:1]C(=O)C(=O)[O-:1]','oxalato','草酸根','2O',true],
  ['CC(=[O:1])C=C([O-:1])C','pentane-2,4-dionato','乙酰丙酮根','2O',true],
  ['[NH2:1]CC(=O)[O-:1]','glycinato','甘氨酸根','2N',true],
  ['CC(=O)[O-:1]','acetato-κO','乙酸根-κO','2O',true],
  ['CC(=[O:1])[O-:1]','acetato-κ²O,O′','乙酸根-κ²O,O′','2O',true],
  ['[N:1]#C[S-]','thiocyanato-κN','硫氰酸根-κN','0N',true],
  ['[N-:1]=C=S','thiocyanato-κN','硫氰酸根-κN','0N',true],
  ['N#C[S-:1]','thiocyanato-κS','硫氰酸根-κS','0S',true],
  ['[N-]=C=[S:1]','thiocyanato-κS','硫氰酸根-κS','0S',true],
  ['[O-][N:1]=O','nitrito-κN','亚硝酸根-κN','0N',true],
  ['[O-:1]N=O','nitrito-κO','亚硝酸根-κO','0O',true],
  ['[PH3:1]','phosphane','膦','1P',true],
  ['C[P:1](C)C','trimethylphosphane','三甲基膦','3P',true],
  ['c1ccccc1[P:1](c1ccccc1)c1ccccc1','triphenylphosphane','三苯基膦','3P',true],
].map(([s,en,zh,order,bracket])=>({pattern:chemicalPattern(s),en,zh,order,bracket}));

function geometryPrefix(value, metal, groups, donors, refuse) {
  if (!value) return ['',''];
  const shape = groups.map(g=>g.count).sort().join(',');
  const single = groups.every(g=>g.denticity===1);
  const square = donors===4 && ['Pt','Pd','Ni'].includes(metal) && single && shape==='2,2';
  const octa = donors===6 && single;
  const legacy=['cis','trans'].includes(value) && metal==='Pt' && square &&
    groups.some(g=>g.en==='ammine') && groups.some(g=>['fluorido','chlorido','bromido','iodido'].includes(g.en));
  if (legacy || (square && ['square-cis','square-trans'].includes(value)) ||
      (octa && shape==='2,4' && ['oct-cis','oct-trans'].includes(value))) {
    const tag=value.split('-').at(-1);
    return [tag+'-',tag==='cis'?'顺-':'反-'];
  }
  if ((value==='fac' || value==='mer') && octa && shape==='3,3')
    return [value+'-',value==='fac'?'面-':'经-'];
  if (['delta','lambda'].includes(value) && donors===6 && shape==='3' && groups[0].denticity===2) {
    const mark=value==='delta'?'Δ-':'Λ-';
    return [mark,mark];
  }
  refuse('几何声明与金属、配位数、齿数或配体计量不相符');
}

export function dativeComplex(graph, refuse) {
  const {at} = graph;
  if (!at.some(a=>a.nb.some(e=>e.o===9))) return null;
  const metals=at.map((a,i)=>Object.hasOwn(centres,a.el)?i:-1).filter(i=>i>=0);
  if(metals.length!==1) refuse('该配位结构暂支持一个可识别的金属中心');
  const m=metals[0], metal=at[m], [en,zh,anion,allowed]=centres[metal.el];
  const donors=new Set(metal.nb.map(e=>e.to));
  if(metal.h || !allowed[metal.charge]?.includes(donors.size) || metal.nb.some(e=>e.o!==9 || e.donates))
    refuse('需要显式从供体指向金属的配位键，以及相符的金属电荷和配位数');
  // RDKit encodes one metal-localised electron on importing these odd-d
  // ions. An additive composition name is independent of spin coupling.
  // Keep the original atom and its marker untouched in files and identities.
  const oddMetalElectron = metal.rad===1 && ({Cu:2,Co:2,Fe:3,Cr:3})[metal.el]===metal.charge;
  if(graph.units || graph.unknownStereo || at.some((a,i)=>a.iso || (a.rad && !(i===m && oddMetalElectron)) || Object.keys(a.hiso).length))
    refuse('暂不支持该配合物的原子立体、核素或自由基标记');
  const seen=new Set([m]), grouped=new Map();
  for(const start of donors) {
    if(seen.has(start)) continue;
    const ids=[start]; seen.add(start);
    for(let t=0;t<ids.length;t++) for(const e of at[ids[t]].nb) {
      if(e.to===m) continue;
      if(e.o===9) refuse('配体中有其他配位键');
      if(!seen.has(e.to)){seen.add(e.to);ids.push(e.to);}
    }
    const lig=ligands.find(l=>matchesPattern(at,ids,l.pattern,donors));
    if(!lig) refuse('配体的连接、齿数、给体、氢数或电荷不在当前支持范围');
    const group=grouped.get(lig.en);
    if(group) group.count++;
    else grouped.set(lig.en,{...lig,count:1,denticity:ids.filter(i=>donors.has(i)).length});
  }
  if(seen.size!==at.length) refuse('配位结构包含未连接到金属的原子');
  const groups=[...grouped.values()];
  // Keep the established explicit-geometry contract for cisplatin analogues.
  if(metal.el==='Pt' && !graph.squarePlanar && grouped.get('ammine')?.count===2 &&
      groups.some(g=>g.count===2 && ['chlorido','fluorido','bromido','iodido'].includes(g.en)))
    refuse('请在记录中明确填写 cis 或 trans');
  const [eng,zhg]=geometryPrefix(graph.squarePlanar,metal.el,groups,donors.size,refuse);
  const compare=(a,b)=>a<b?-1:a>b?1:0;
  const listEn=groups.sort((a,b)=>compare(a.en.replace(/^[\d,′-]+/,''),b.en.replace(/^[\d,′-]+/,''))).map(g=>
    g.bracket && (g.count>1 || g.en.includes('κ')) ? complexPrefixes[g.count]+'('+g.en+')' : prefixes[g.count]+g.en).join('');
  const listZh=groups.sort((a,b)=>compare(a.order,b.order)||compare(a.en,b.en)).map(g=>
    numerals[g.count]+(g.bracket && (g.count>1 || g.zh.includes('κ'))?'('+g.zh+')':g.zh)).join('·');
  const charge=at.reduce((s,a)=>s+a.charge,0), ox='('+roman[metal.charge]+')';
  return {en:eng+listEn+(charge<0?anion:en)+ox,zh:zhg+listZh+'合'+zh+ox+(charge<0?'酸':''),
    charge,inorganic:true,dativeComplex:true};
}
