// Natural abundances and isotope masses use the same local table as
// formula/mass calculations. Labelled atoms have unit probability.
import {ISOTOPES} from './isotopes.js';
import {ELECTRON_MASS,protonLoss} from './chem.js';

export const adducts=[
 ['[M + H]⁺',1,{H:1}],['[M + Na]⁺',1,{Na:1}],['[M + K]⁺',1,{K:1}],['[M + NH₄]⁺',1,{N:1,H:4}],
 ['[M − H]⁻',-1,{H:-1}],['[M + Cl]⁻',-1,{Cl:1}],['[M + HCOO]⁻',-1,{H:1,C:1,O:2}],
 ['[M + 2H]²⁺',2,{H:2}],['[M − 2H]²⁻',-2,{H:-2}],['[M + 3H]³⁺',3,{H:3}],
 ['[2M + H]⁺',1,{H:1},2],['[2M + Na]⁺',1,{Na:1},2],['[2M − H]⁻',-1,{H:-1},2],
 ['[M]⁺•',1,{}],['[M]⁻•',-1,{}],
];
export function ions(composition) {
  if (!composition?.counts) return [];
  const {charge,counts}=composition;
  const list=charge?[[composition.formula,charge,{}]]:adducts;
  const out=[];
  for(const [label,z,add,m=1] of list) {
    const atoms={};
    for(const [el,n] of Object.entries(counts)) if(el!=='charge')atoms[el]=m*n;
    if(add.H<0){
      const loss=protonLoss(atoms.H||0,atoms['1H']||0,-add.H);
      if(!loss)continue;
      if(loss.ordinary)atoms.H-=loss.ordinary;
      if(loss.protium)atoms['1H']-=loss.protium;
    }
    for(const [el,n] of Object.entries(add))if(el!=='H'||n>=0)atoms[el]=(atoms[el]||0)+n;
    if(!Object.values(atoms).some(n=>n>0) || Object.values(atoms).some(n=>n<0))continue;
    out.push({label,z,atoms});
  }
  return out;
}
function species(element){
  const key=element==='D'?'2H':element==='T'?'3H':element;
  const [,iso,el]=key.match(/^(\d*)([A-Z][a-z]?)$/)||[];
  const options=ISOTOPES[el];
  if(!options)return [];
  if(iso)return options[iso]?[{mass:options[iso].mass,p:1,code:0n}]:[];
  const entries=Object.entries(options).filter(([,v])=>v.abundance>0).sort((a,b)=>b[1].abundance-a[1].abundance);
  const sum=entries.reduce((s,[,e])=>s+e.abundance,0);
  // Each 12 bit counter can represent 0..2048 substitutions without
  // overflowing into the next isotope's field. Isobars remain distinct.
  return entries.map(([a,o],i)=>({mass:o.mass,p:o.abundance/sum,nuclide:a+el,code:i?1n<<BigInt((i-1)*12):0n}));
}
const MAX=2900,MIN=1e-14;
const one=[{mass:0,p:1,code:0n}];
const rank=(a,b)=>b.p-a.p||a.mass-b.mass;
// Within an element accumulate all permutations of the same composition.
function powerProduct(a,b,budget){
  const sums=new Map();
  for(const x of a)for(const y of b){
    const p=x.p*y.p;
    if(p<MIN)break;
    if(++budget.pairs>2000000)throw RangeError();
    const code=x.code+y.code,v=sums.get(code);
    if(!v)sums.set(code,{mass:x.mass+y.mass,p,code});
    else v.p+=p;
  }
  return [...sums.values()].sort(rank).slice(0,MAX);
}
export function isotopeText(nuclide,count=1){
  const label=nuclide.replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  return label+(count>1?String(count).replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]):'');
}
function forElement(options,n,budget){
  let sum=one,base=options;
  for(let count=n;count>0;count>>=1){
    if(count&1)sum=powerProduct(sum,base,budget);
    if(count>1)base=powerProduct(base,base,budget);
  }
  return sum.map(({mass,p,code})=>{
    const changes=[];
    for(let k=1;code;k++,code>>=12n){
      const count=Number(code&4095n);
      if(count)changes.push([options[k].mass,isotopeText(options[k].nuclide,count)]);
    }
    return {mass,p,changes:changes.sort((a,b)=>a[0]-b[0]).map(v=>v[1])};
  });
}
// Each row is ordered by decreasing probability. Keep a max heap of row
// heads, stopping after MAX distinct isotope combinations. Never rescale
// probabilities lost in the truncation.
function combine(a,b){
  const swap=a.length>b.length;
  if(swap)[a,b]=[b,a];
  const heap=[],out=[];
  for(const v of a){
    if(v.p*b[0].p<MIN)break;
    heap.push({v,j:0,p:v.p*b[0].p});
  }
  while(heap.length&&out.length<MAX){
    const node=heap[0],{v,j,p}=node,z=b[j];
    out.push({mass:v.mass+z.mass,p,changes:swap?z.changes.concat(v.changes):v.changes.concat(z.changes)});
    if(j+1<b.length&&v.p*b[j+1].p>=MIN){node.j++;node.p=v.p*b[node.j].p;}
    else{
      const end=heap.pop();
      if(!heap.length)break;
      heap[0]=end;
    }
    for(let i=0;;){
      let n=i*2+1;
      if(n>=heap.length)break;
      if(n+1<heap.length&&heap[n+1].p>heap[n].p)n++;
      if(heap[i].p>=heap[n].p)break;
      [heap[i],heap[n]]=[heap[n],heap[i]];i=n;
    }
  }
  return out;
}
export function fineStructure(ion){
  if(!ion?.z||!Number.isSafeInteger(ion.z)||Math.abs(ion.z)>32||!ion.atoms)return null;
  let total=[{mass:0,p:1,changes:[]}],nominal=0;
  const budget={pairs:0};
  try{
    for(const [el,n] of Object.entries(ion.atoms).sort(([a],[b])=>a<b?-1:a>b?1:0)){
      if(!Number.isInteger(n)||n<0||n>2048)return null;
      if(!n)continue;
      const base=species(el);if(!base.length)return null;
      nominal+=n*base[0].mass;
      const part=forElement(base,n,budget);
      if(!part.length)return null;
      total=combine(total,part);
      if(!total.length)return null;
    }
  }catch(e){if(e instanceof RangeError)return null;throw e;}
  const mz=m=>(m-ion.z*ELECTRON_MASS)/Math.abs(ion.z);
  const probability=total.reduce((s,r)=>s+r.p,0);
  if(!nominal||probability<.995||mz(nominal)<=0)return null;
  return {nominal:mz(nominal),probability,lines:total.map(e=>({x:mz(e.mass),p:e.p,assignment:e.changes.join(' ')||'M'}))};
}
export function envelope(fine,resolvingPower=60000,threshold=.1,individual=false){
  if(!fine||!(resolvingPower>=1000&&resolvingPower<=5000000)||!(threshold>=.01&&threshold<=100))return null;
  // Strongest-first centroid bins are an approximation at a chosen
  // resolving power. Individual mode never bins distinct compositions.
  const clusters=[];
  for(const line of fine.lines){
    const {x,p}=line;
    let target=null,dist=Infinity;
    if(!individual)for(const bin of clusters){
      const delta=Math.abs(x-bin.center);
      if(delta<dist&&delta<=bin.center/resolvingPower){target=bin;dist=delta;}
    }
    if(!target)clusters.push({center:x,x,p,lines:1,components:[line]});
    else{target.x+=(x-target.x)*p/(target.p+p);target.p+=p;target.lines++;target.components.push(line);}
  }
  const base=Math.max(...clusters.map(v=>v.p));
  const data=clusters.map(v=>({...v,y:100*v.p/base})).filter(v=>v.y>=threshold);
  if(data.length>512)return null;
  return {...fine,peaks:data.sort((a,b)=>a.x-b.x),shown:data.reduce((s,v)=>s+v.p,0)};
}

// Unit-area Gaussian broadening at constant resolving power. Sample
// component centres and their flanks, including subpixel peaks. The
// returned ordinate is a density, not an extra table of observed peaks.
export function isotopeProfile(peaks,R,lo,hi){
  if(!(R>=1000&&R<=5e6&&Number.isFinite(lo)&&Number.isFinite(hi)&&hi>lo))return [];
  const lines=[],xs=new Set([lo,hi]),norm=Math.sqrt(4*Math.LN2/Math.PI);
  for(const bin of peaks)for(const line of bin.components){
    const fwhm=line.x/R;
    if(!(fwhm>0&&line.p>0)||line.x+3*fwhm<lo||line.x-3*fwhm>hi)continue;
    lines.push({x:line.x,fwhm,height:norm*line.p/fwhm});
    const n=fwhm<(hi-lo)*.0002?2:12;
    for(let i=-3*n;i<=3*n;i++){
      const v=line.x+i/n*fwhm;
      if(v>lo&&v<hi)xs.add(v);
    }
  }
  // For extremely dense metal clusters cap redundant samples. Retain
  // the centre of the most abundant component in each subpixel bin.
  let x;
  if(xs.size>12000){
    const n=6000,keep=new Map();
    for(const l of lines)if(l.x>=lo&&l.x<=hi){
      const j=Math.floor(n*(l.x-lo)/(hi-lo));
      if(!(keep.get(j)?.height>=l.height))keep.set(j,l);
    }
    x=[...new Set([...Array.from({length:n+1},(_,i)=>lo+i*(hi-lo)/n),...[...keep.values()].map(l=>l.x)])];
  }else x=[...xs];
  x.sort((a,b)=>a-b);
  const y=new Float64Array(x.length);
  for(const {x:center,fwhm,height} of lines){
    let a=0,b=x.length;
    while(a<b){
      const i=(a+b)>>1;
      if(x[i]<center-3*fwhm)a=i+1;else b=i;
    }
    for(let i=a;i<x.length&&x[i]<=center+3*fwhm;i++){
      y[i]+=height*Math.exp(-4*Math.LN2*((x[i]-center)/fwhm)**2);
    }
  }
  return x.map((v,i)=>[v,y[i]]);
}
