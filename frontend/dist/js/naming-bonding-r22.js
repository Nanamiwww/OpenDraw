// CCS 2017 §2.1 and IUPAC De-1 / De-2. The same numbered perimeters
// drive graph recognition and name input. λ counts bonding number,
// δ counts double bonds incident on a particular skeletal atom.
// Only the marked aromatic edges can change Kekulé representation.
import {hydrideLambda,parseSmiles,valenceList} from './smiles.js';
import {hydrides} from './naming-hydrides-r22.js';

const plain=s=>s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))
  .replace(/[‐‑‒–—−﹣]/g,'-').toLowerCase();
// The external parser accepts many visual forms of λ, including
// lambda^n and spaced or unhyphenated versions. Never pass this key
// back as the name: doing so could move isotope or fusion locants.
const hydrideElements=new Map(Object.entries(hydrides).flatMap(([el,[en,zh]])=>[[en,el],[zh,el]]));
for(const [s,el] of [['sulphane','S'],['phosphine','P'],['arsine','As'],['stibine','Sb'],['bismuthine','Bi'],['ammonia','N'],['methane','C'],['甲烷','C']])
  hydrideElements.set(s,el);
// OPSIN's superScriptedNumber notation is also used by patent text.
// Only decode superscripts attached to λ or δ. A blanket NFKC rewrite
// of the actual input would flatten bridge or isotope descriptors.
export function bondingSpelling(name) {
  const marker=/(\.lambda\.|&lambda;|lambda|λ|δ)\s*(?:\^\d+(?:\^\^)?|\^?\((?:sup\s*)?\d+\)|\^?\[(?:sup\s*)?\d+\]|\^?\{(?:sup\s*)?\d+\}|~\d+~|\*\d+\*|<\d+>|[⁰¹²³⁴⁵⁶⁷⁸⁹\d]+)/giu;
  return name.replace(marker,(full,key)=>(key.toLowerCase()==='δ'?'δ':'λ')+plain(full).match(/\d+/)[0]);
}
// Normalize only the final marker/parent pair. Λ in octahedral
// coordination and the letters in the substituent remain untouched.
export function hydrideSpelling(name) {
  const m=/(?:λ|lambda)\s*([⁰¹²³⁴⁵⁶⁷⁸⁹\d])\s*[\p{Dash_Punctuation}−]?\s*(\p{L}+)\s*$/iu.exec(name);
  if(!m)return name;
  const parent=m[2].toLowerCase(),el=hydrideElements.get(parent);
  const n=plain(m[1]);
  if(!el||!hydrideLambda(el,+n))return name;
  const prefix=name.slice(0,m.index).trim().replace(/[\p{Dash_Punctuation}−]$/u,'').trim();
  if(/[\p{Dash_Punctuation}−]$/u.test(prefix)||(!prefix&&name.slice(0,m.index).trim()))return name;
  return (prefix?prefix+'-':'')+'λ'+n+'-'+parent;
}
export function lambdaConflict(name) {
  const key=name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]/gu,'').replaceAll('lambda','λ').replaceAll('λsup','λ');
  // A following oxide or counterion must not erase an illegal parent
  // specification, even if the parser rearranges charges and hydrogens.
  for(const [,digits,word] of key.matchAll(/λ(\d+)([a-z\p{Script=Han}]+)/gu)){
    for(const [stem,el] of hydrideElements)if(word.startsWith(stem)){
      if(digits.length!==1||!hydrideLambda(el,+digits))return true;
      break;
    }
  }
  return false;
}

// Also inspect the result, including alternate parent names, rings and
// salts. Count each bond once at each end, including any separate H.
// Charged second-period atoms still obey their charge-specific limits.
export function validBondingGraph(smiles,{upperBoundOnly=false}={}){
  let graph;
  try{graph=parseSmiles(smiles);}catch{return false;}
  const sums=graph.atoms.map(a=>a.h);
  for(const b of graph.bonds){sums[b.a]+=b.order;sums[b.b]+=b.order;}
  return graph.atoms.every(({el,charge},i)=>{
    if(upperBoundOnly){
      // An oxide suffix must not leave the parent's hydrogens on
      // an already fully substituted atom. Do not reject a radical
      // solely because its bonding number is below a normal valence.
      if(['B','C','N','O','F'].includes(el))return sums[i]<=Math.max(...(valenceList(el,charge)||[]));
      if(charge||!Object.hasOwn(hydrides,el))return true;
      const v=valenceList(el)||[hydrides[el][2]];
      return sums[i]<=Math.max(...v,hydrideLambda(el,6)?6:hydrideLambda(el,5)?5:0);
    }
    if(['B','C','N','O','F'].includes(el))return !!valenceList(el,charge)?.includes(sums[i]);
    if(charge)return true;
    if(!Object.hasOwn(hydrides,el))return true;
    return (valenceList(el)||[hydrides[el][2]]).includes(sums[i])||hydrideLambda(el,sums[i]);
  });
}

const rings=[];
export const bondingScaffolds=[];
function ring(en,zh,sites,edges,junction=null,aliases=[]) {
  // Element, attached hydrogens and site. Each edge starts at this
  // site and ends at the next one. 'd' / 's' are delocalized.
  const atoms=sites.split(' ').map(site=>{
    const [,el,h,loc]=/^([A-Z])([012]):(\d+[a-z]?)$/.exec(site);
    return {el,h:+h,loc,pi:0};
  });
  const bonds=[];
  function bond(i,j,op) {
    if(op==='d') { atoms[i].pi++;atoms[j].pi++; }
    bonds.push(i+(/[ds]/.test(op)?'~':op)+j);
  }
  for(let i=0;i<atoms.length;i++)bond(i,(i+1)%atoms.length,edges[i]);
  if(junction)bond(...junction);
  bondingScaffolds.push([en,zh,'bonding',
    atoms.map(n=>[n.el,n.h,0,n.loc,n.pi].join('/')).join(' '),bonds.join(' ')]);
  rings.push({atoms,edges,junction,words:[en,zh,...aliases].map(plain)});
}
for(const n of [2,3,4]){
  const sites=['S1:1','C1:2','C1:3','C1:4','C1:5','C1:6'];
  sites[n-1]='N0:'+n;
  ring('1λ⁴,'+n+'-thiazine','1λ⁴,'+n+'-噻嗪',sites.join(' '),'=-=-=-',null,
    ['1λ⁴,'+n+'-硫氮杂己(熳)环','1λ⁴,'+n+'-硫氮杂己熳环']);
}
ring('8δ²-benzo[9]annulene','8δ²-苯并[9]轮烯',
  'C1:1 C1:2 C1:3 C1:4 C0:4a C1:5 C1:6 C1:7 C0:8 C1:9 C1:10 C1:11 C0:11a',
  'dsds-=-==-=-s',[4,12,'d'],['8δ²-benzocyclononene']);
const fused='C1:1 S0:2 C1:3 C0:3a C1:4 S0:5 C1:6 C0:6a';
ring('2λ⁴δ²,5λ⁴δ²-thieno[3,4-c]thiophene','2λ⁴δ²,5λ⁴δ²-噻吩并[3,4-c]噻吩',
  fused,'==--==--',[3,7,'=']);
ring('2λ⁴δ²-thieno[3,4-c]thiophene','2λ⁴δ²-噻吩并[3,4-c]噻吩',
  fused,'==-dssd-',[3,7,'s']);
ring('5λ⁵δ²-phospholo[3,4-c]thiophene','5λ⁵δ²-磷杂环戊熳并[3,4-c]噻吩',
  fused.replace('S0:5','P1:5'),'ssd-==-d',[3,7,'s']);
ring('5H-3δ²-thiophene','5H-3δ²-噻吩','S0:1 C1:2 C0:3 C1:4 C2:5','-==--');

const arms={
  fluoro:'F',chloro:'Cl',bromo:'Br',iodo:'I',methyl:'C',ethyl:'CC',propyl:'CCC',butyl:'CCCC',
  pentyl:'CCCCC',hexyl:'CCCCCC',heptyl:'CCCCCCC',octyl:'CCCCCCCC',nonyl:'CCCCCCCCC',
  decyl:'CCCCCCCCCC',phenyl:'c3ccccc3'
};
export const bondingArm=nm=>Object.hasOwn(arms,nm.en);
const multiplicity=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca'];
function substitute(t,pre) {
  const groups=t.atoms.map(()=>[]);
  while(pre){
    const m=/^([1-9]\d?(?:,[1-9]\d?)*)-([a-z]+)-/.exec(pre);
    if(!m)return '';
    const locs=m[1].split(','),count=multiplicity[locs.length];
    if(count===undefined||!m[2].startsWith(count))return '';
    const key=m[2].slice(count.length);
    if(!Object.hasOwn(arms,key))return '';
    for(const loc of locs){
      const k=t.atoms.findIndex(a=>a.loc===loc);
      if(k<0||groups[k].length>=t.atoms[k].h)return '';
      groups[k].push(arms[key]);
    }
    pre=pre.slice(m[0].length);
  }
  const op=s=>s==='='||s==='d'?'=':'';
  return t.atoms.map(({el,h},i)=>{
    const nh=h-groups[i].length;
    const label=el!=='C'&&nh?'['+el+'H'+(nh>1?nh:'')+']':el;
    const j=t.junction;
    return (i?op(t.edges[i-1]):'')+label+(i?'':'1')+
      (j&&i===j[0]?'2':j&&i===j[1]?op(j[2])+'2':'')+
      groups[i].map(s=>'('+s+')').join('');
  }).join('')+op(t.edges.at(-1))+'1';
}

// null leaves unrelated λ terms (e.g. sulfoximines) to their own
// readers. An empty string is a definite site or hydrogen error.
export function bondingRing(word,translate=null){
  const name=plain(word);
  for(const t of rings)for(const base of t.words) {
    if(!name.endsWith(base))continue;
    let pre=name.slice(0,-base.length);
    if(pre){
      if(pre==='-'||!pre.endsWith('-')||pre.includes('--'))return '';
      if(translate)pre=translate(pre.slice(0,-1))+'-';
    }
    return substitute(t,pre);
  }
  return (name.includes('δ')||/λ\d+,\d+-/.test(name))&&/-(?:thiazine|噻嗪|硫氮杂己\(?熳\)?环|benzo\[9\]annulene|苯并\[9\]轮烯|benzocyclononene|(?:thieno\[3,4-c\])?thiophene|(?:噻吩并\[3,4-c\])?噻吩)$/.test(name)?'':null;
}
