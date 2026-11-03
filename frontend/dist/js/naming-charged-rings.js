// Ionic skeletal replacement on finite numbered fused hydrocarbon parents.
// IUPAC P-72.4/P-73.4/P-74.1.1 (general, not PIN); CCS2017 pp.267,269-270.
// Match a graph skeleton, then derive prefixes from EACH actual atom. No
// complete-molecule lookup, tautomer normalization or implicit coordination.
import {FUSED,LOC,locStr,bk,matchTemplate,cmpArr,ringMultiplicity} from './naming-rings.js';
function indacene(){
 const labs=['1','2','3','3a','4','4a','5','6','7','7a','8','8a'];
 const atoms=labs.map(l=>({el:'C',lab:l,key:LOC(parseInt(l),l.endsWith('a')?1:0)}));
 const bonds=atoms.map((_,i)=>[i,(i+1)%atoms.length]);bonds.push([3,11],[5,9]);
 const nb=atoms.map(()=>[]);for(const[a,b]of bonds){nb[a].push(b);nb[b].push(a);}
 return {en:'s-indacene',zh:'s-二环戊熳并苯',atoms,bonds,nb};
}
const PARENTS=[...FUSED.filter(t=>['naphthalene','indene','fluorene'].includes(t.en)),indacene()];
const elements=['O','S','N','B'];
const words={O:['oxa','氧杂'],S:['thia','硫杂'],N:['aza','氮杂'],'N+':['azonia','氮正离子杂'],'B-':['boranuida','硼烷负离子杂']};
function prefix(at,atoms,key){
 const groups=[];
 for(const e of elements){
  const list=new Map();
  for(const a of atoms){if(at[a].el!==e)continue;const w=e+(at[a].charge===1?'+':at[a].charge===-1?'-':'');if(!words[w])return null;if(!list.has(w))list.set(w,[]);list.get(w).push(key.get(a));}
  const sorted=[...list].map(([w,ls])=>({w,ls:ls.sort((a,b)=>a-b)})).sort((a,b)=>cmpArr(a.ls,b.ls));
  for(const g of sorted){const m=ringMultiplicity(g.ls.length);groups.push({en:g.ls.map(locStr).join(',')+'-'+m.en+words[g.w][0],zh:g.ls.map(locStr).join(',')+'-'+m.zh+words[g.w][1]});}
 }
 return {en:groups.map(x=>x.en).join('-'),zh:groups.map(x=>x.zh).join('-')};
}
export function chargedFused(sys,ctx){
 const {at,el}=ctx,atoms=sys.atoms;
 const charged=atoms.filter(a=>at[a].charge);
 if(!charged.length||sys.nRings<2||sys.nRings>3)return null;
 if(atoms.some(a=>!['C','N','O','S','B'].includes(el(a))))return null;
 const rnb=new Map(atoms.map(a=>[a,at[a].nb.filter(x=>sys.set.has(x.to)&&ctx.ringBond.has(bk(a,x.to))).map(x=>x.to)]));
 if(atoms.some(a=>rnb.get(a).length>3||rnb.get(a).some(b=>ctx.ord(a,b)>2)))return null;
 if(charged.filter(a=>el(a)==='N').length>1||charged.filter(a=>el(a)==='B').length>1)return null;
 if(atoms.filter(a=>el(a)!=='C').length>4)return null;
 for(const a of atoms){
  const A=at[a],val=A.nb.reduce((n,x)=>n+x.o,A.h),deg=rnb.get(a).length;
  if(A.el==='B'&&!(A.charge===-1&&val===4&&deg===2&&A.nb.every(x=>x.o===1)&&A.nb.filter(x=>!sys.set.has(x.to)).every(x=>['F','C','O'].includes(el(x.to)))))return null;
  if(A.charge&&!(A.el==='B'&&A.charge===-1||A.el==='N'&&A.charge===1&&val===4&&deg===3&&!A.h))return null;
  if(['O','S'].includes(A.el)&&(A.charge||val!==2||deg!==2))return null;
 }
 const candidates=[];
 for(const T of PARENTS)for(const key of matchTemplate(T,atoms,rnb,()=> 'C')){
  const names=prefix(at,atoms,key);if(!names)continue;
  // Anions before cations for numbering (P-74.1.1); then all heteroatoms
  // and element order. Equivalent maps are kept for substituent ranking.
  const locs=pred=>atoms.filter(pred).map(a=>key.get(a)).sort((a,b)=>a-b);
  const rank=[locs(a=>at[a].charge===-1),locs(a=>at[a].charge===1),locs(a=>el(a)!=='C'),elements.flatMap(e=>locs(a=>el(a)===e))];
  candidates.push({T,key,names,rank});
 }
 if(!candidates.length)return null;
 const cmp=(a,b)=>{for(let i=0;i<a.rank.length;i++){const n=cmpArr(a.rank[i],b.rank[i]);if(n)return n;}return 0;};
 candidates.sort(cmp);const best=candidates[0],same=candidates.filter(x=>x.T.en===best.T.en&&cmp(x,best)===0);
 const join=(pre,base)=>pre+(base.startsWith('s-')?'-':'')+base;
 const base={en:join(best.names.en,best.T.en),zh:best.names.zh+(/^[a-z]/i.test(best.T.zh)?'-':'')+best.T.zh};
 const byKey=new Map([...best.key].map(([a,k])=>[k,a]));
 const T={...best.T,en:base.en,zh:base.zh,atoms:best.T.atoms.map(t=>({...t,el:el(byKey.get(t.key))}))};
 return {...sys,k:atoms.length,rnb,hetero:true,kind:'fused',style:'mancude',base,T,chargedReplacement:true,encodedCharges:new Set(charged),numberings:same.map(x=>({key:x.key,order:[...x.key.keys()].sort((a,b)=>x.key.get(a)-x.key.get(b))}))};
}
