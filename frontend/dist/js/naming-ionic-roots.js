// CCS 2017 §6.7.2, Table 6-13. Count includes hydrogens retained by
// the central atom. The last column is the traditional English
// name accepted on input. Nitrogen has its own amine / ammonium grammar.
import {chainStem,zhStem} from './naming-stems.js';
export const hydrideCations = [
  ['P',4,'phosphanium','磷','phosphonium'], ['As',4,'arsanium','砷','arsonium'],
  ['Sb',4,'stibanium','锑','stibonium'], ['Bi',4,'bismuthanium','铋','bismuthonium'],
  ['O',3,'oxidanium','氧','oxonium'], ['S',3,'sulfanium','硫','sulfonium'],
  ['Se',3,'selanium','硒','selenonium'], ['Te',3,'tellanium','碲','telluronium'],
  ['F',2,'fluoranium','氟','fluoronium'], ['Cl',2,'chloranium','氯','chloronium'],
  ['Br',2,'bromanium','溴','bromonium'], ['I',2,'iodanium','碘','iodonium']
];
// The forward salt name, hydrate confirmation and reverse reader
// count the same free N on an N–N or N–O single bond. Exclude
// N=N, N=O, N-acyl groups and already charged centres.
function adjacentNitrogenSites(at) {
  const single=(a,v)=>!a.charge&&!a.rad&&a.h+a.nb.length===v&&a.nb.every(e=>e.o===1);
  const alkylOrAryl=a=>a.el==='C'&&!a.nb.some(e=>e.o>1&&at[e.to].el!=='C');
  return at.filter((n,i)=>{
    if(n.el!=='N'||!single(n,3))return false;
    const other=n.nb.map(e=>at[e.to]).filter(a=>a.el!=='C'&&a.el!=='H');
    if(other.length!==1||!n.nb.every(e=>at[e.to]===other[0]||at[e.to].el==='H'||alkylOrAryl(at[e.to])))return false;
    const x=other[0];
    if(x.el==='N')return single(x,3)&&x.nb.every(e=>e.to===i||['C','H'].includes(at[e.to].el));
    return x.el==='O'&&single(x,2)&&x.nb.every(e=>e.to===i||at[e.to].el==='H'||alkylOrAryl(at[e.to]));
  }).length;
}
// A neutral HX component alone is not evidence of a hydrohalide. Support
// a conservative set of amine and imine sites, not a prediction of pKa or
// of the protonation site. Count an amidine/guanidine via its imine N only.
export function hydrohalideSites(at) {
  const hasPi = i => at[i].nb.some(e=>e.o===2);
  const inFiveRing = (i,j,n) => at[i].nb.some(a=>a.to!==n &&
    at[j].nb.some(b=>b.to!==n && at[a.to].nb.some(x=>x.to===b.to)));
  let count = adjacentNitrogenSites(at);
  for (const [i,a] of at.entries()) {
    if (a.el !== 'N' || a.charge || a.rad || !a.nb.length ||
        a.h + a.nb.reduce((s,e)=>s+e.o,0)!==3 || a.nb.some(e=>at[e.to].el!=='C')) continue;
    if (a.nb.some(e=>e.o===3)) continue; // nitriles
    // Exclude N-acyl groups, and amino N conjugated with C=N.
    if (a.nb.some(e=>e.o===1 && at[e.to].nb.some(b=>b.o>1 && at[b.to].el!=='C'))) continue;
    const imine = a.nb.find(e=>e.o===2);
    if (imine) {
      if (at[imine.to].nb.some(e=>e.to!==i && e.o>1)) continue;
    } else {
      // Pyrrole-like N (including N-alkyl pyrroles) contributes its lone
      // pair to the ring. Kekulé double bonds may extend into a fused ring.
      const pi = a.nb.map(e=>e.to).filter(hasPi);
      if (pi.some((j,k)=>pi.slice(k+1).some(l=>inFiveRing(j,l,i)))) continue;
    }
    count++;
  }
  return count;
}

export const repeatedIons='〇单双叁肆伍陆柒捌玖拾';

// CCS 2017 §§2.2.8, 6.7.2. A single alkylene connects two
// identical cationic parents. Both are part of one molecular ion.
export const ionicBridges=Array.from({length:20},(_,i)=>{
  const n=i+1;
  return n===1?['甲叉基','methylene']:n===2?['乙叉基','ethane-1,2-diyl']:
    ['('+zhStem(n)+(n>10?'烷':'')+'-1,'+n+'-叉基)',chainStem(n)+'ane-1,'+n+'-diyl'];
});
