// Complete molecular groups, never a clipped selection. The calculation uses
// the composition on the page, including charge, D/T and other isotope labels.
import { summarize, siFormulaText } from './chem.js';
import { canvasStructures } from './structure-order.js';
import { recordUnit } from './composition-scope.js';
import { sourceRoles, matchesSourceRoles } from './reaction-source.js';

export const analysisGroups=canvasStructures;

// Use only on the compact formula from material(). Isotope masses and
// charge magnitudes are already superscripted. Leave export fields intact.
export const displayFormula=s=>(s||'—').replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]).replace(/\+$/,'⁺').replace(/−$/,'⁻');

export function chargeSuffix(z){
  return z ? ((Math.abs(z)===1?'':String(Math.abs(z)))+(z>0?'+':'−'))
    .replace(/[0-9]/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d]) : '';
}
export function compactFormula(c){
  return siFormulaText(c.counts,c.isoMass)+chargeSuffix(c.charge);
}

export function material(doc,entry) {
  const {group,atoms}=entry;
  const sum=summarize(doc,atoms), c=sum?.total, mass=sum?.masses?.mw;
  // Calculate in the complete integer unit drawn, including solvent.
  if (!c || c.unknown.length || c.isoMissing.length || sum.errors.length || !(mass>0) ||
      !Number.isFinite(mass) || !recordUnit(doc,group.frags)) return {};
  const counts={...c.counts};
  for (const {el,iso} of c.isoMass) {
    const k=iso+el;
    if (--counts[el]===0) delete counts[el];
    counts[k]=(counts[k]||0)+1;
  }
  if (c.charge) counts.charge=c.charge;
  return {counts,formula:compactFormula(c),mass,exact:sum.masses.exact,charge:c.charge||0,
    multi:group.frags.length>1,abbreviated:c.abbrevCount>0};
}

export function reactionArrow(doc,sel) {
  const list=sel.size?[...sel].map(id=>doc.arrows.get(id)):[...doc.arrows.values()];
  const arrows=list.filter(a=>a && (a.kind==='arrow' || a.kind==='equil') && !a.curv);
  return arrows.length===1 ? arrows[0] : null;
}

function directionDefined(arrow) {
  const length2=(arrow.x2-arrow.x1)**2+(arrow.y2-arrow.y1)**2;
  return Number.isFinite(length2)&&length2>1e-12;
}
export function roleAt(entry,arrow) {
  if (!arrow || !directionDefined(arrow)) return 'omit';
  const {x1,y1,x2,y2}=arrow, dx=x2-x1,dy=y2-y1;
  const proj=((entry.x-x1)*dx+(entry.y-y1)*dy)/(dx*dx+dy*dy);
  return proj<=0 ? 'in' : proj>=1 ? 'out' : 'omit';
}

// Use the same step boundaries in the worksheet and atom mapper. Projecting
// the entire page onto one arrow can balance one step against another.
export function reactionDefaults(doc,arrow,rows) {
  if(arrow&&!directionDefined(arrow))
    return {source:null,ambiguous:true,degenerate:true,role:()=>'omit'};
  const source=sourceRoles(doc,arrow,rows,roleAt);
  const ambiguous=!!arrow && !source && (!!arrow.rxn || (!reactionArrow(doc,new Set()) &&
    rows.reduce((n,row)=>n+row.atoms.length,0)===doc.atoms.size));
  return {source,ambiguous,role:r=>source?.roles.get(r)??(ambiguous?'omit':roleAt(r,arrow))};
}

// Reversing the arrow does not rewrite the imported map. Both the CDX
// writer and its pre-export comparison need the worksheet's confirmed
// direction. Never infer a reversal when only part of a step is present.
export function directedStep(doc,arrow,rxn,rows) {
  const {source}=reactionDefaults(doc,arrow,rows);
  if(!source)return null;
  const first=rxn[0][0][0];
  return rows.some(row=>row.atoms.includes(first)&&source.roles.get(row)==='out')
    ? [rxn[2],rxn[1],rxn[0]] : rxn;
}

// Do not flip the user's measured amounts just because the arrow moved.
// For hand drawings keep explicitly assigned roles on branches and across
// lines. Only flag a full reversal with both ends demonstrably in line.
export function worksheetConflict(doc,arrow,rows,source){
  if(!arrow)return false;
  if(arrow.rxn)return !matchesSourceRoles(source,rows);
  const dx=arrow.x2-arrow.x1,dy=arrow.y2-arrow.y1,len=Math.hypot(dx,dy);
  if(arrow.curv||!len)return false;
  let input=false,product=false;
  for(const row of rows){
    if(row.role!=='in'&&row.role!=='out')continue;
    const b=doc.atomBox(row.atoms??row.ids);
    if(!b)return false;
    const x=(b.x1+b.x2)/2,y=(b.y1+b.y2)/2;
    if(Math.abs(dx*(y-arrow.y1)-dy*(x-arrow.x1))>len*doc.style.bondLength*1.5)return false;
    const role=roleAt({x,y},arrow);
    if(role==='omit'||role===row.role)return false;
    if(row.role==='in')input=true;else product=true;
  }
  return input&&product;
}

export const MAX_COMPONENTS=64;
const MAX_COEFF=999999;
const abs=n=>n<0n?-n:n;
const gcd=(a,b)=>{a=abs(a);b=abs(b);while(b) [a,b]=[b,a%b];return a;};
const reduce=row=>{
  const g=row.reduce(gcd,0n);
  return g>1n ? row.map(n=>n/g) : row;
};

function matrix(rows) {
  if (rows.length>MAX_COMPONENTS || rows.some(r=>!r.counts || !['in','out'].includes(r.role) ||
      Object.values(r.counts).some(x=>!Number.isSafeInteger(x) || Math.abs(x)>1000000))) return null;
  if (!rows.some(r=>r.role==='in') || !rows.some(r=>r.role==='out')) return null;
  const elements=[...new Set(rows.flatMap(r=>Object.keys(r.counts)))];
  return elements.map(key=>({key,line:rows.map(r=>BigInt(r.counts[key]||0)*(r.role==='in'?1n:-1n))}));
}

// Fraction-free elimination. Return an answer only for a one-dimensional
// nullspace spanned by a strictly positive, bounded integer vector.
export function balance(rows) {
  const n=rows.length, a=matrix(rows)?.map(e=>e.line);
  if (!a || a.length<n-1) return null;
  const pivots=[];
  for (let c=0;c<n;c++) {
    const k=pivots.length, p=a.findIndex((r,i)=>i>=k && r[c]!==0n);
    if (p<0) continue;
    [a[k],a[p]]=[a[p],a[k]];
    const ref=a[k];
    for (let i=0;i<a.length;i++) {
      if (i===k || !a[i][c]) continue;
      const factor=a[i][c];
      a[i]=reduce(a[i].map((x,j)=>x*ref[c]-ref[j]*factor));
    }
    pivots.push(c);
  }
  if (pivots.length!==n-1) return null;
  const free=rows.findIndex((_,i)=>!pivots.includes(i));
  const lcm=pivots.reduce((z,c,i)=>abs(z/gcd(z,a[i][c])*a[i][c]),1n);
  const v=Array(n).fill(lcm);
  pivots.forEach((c,i)=>{v[c]=-a[i][free]*(lcm/a[i][c]);});
  const out=reduce(v);
  return out.every(x=>x>0n && x<=BigInt(MAX_COEFF))?out.map(Number):null;
}

function decimal(s,zero=false) {
  const v=String(s??'').trim().replace(',','.');
  if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d{1,2})?$/i.test(v)) return null;
  const n=Number(v);
  return (n>0 || zero && n===0) && n<=1e12 ? n : null;
}

export function coefficient(text) {
  // A single group of three digits can denote either thousands
  // or a decimal fraction. Ask for an ungrouped integer instead.
  if(/^\s*[1-9]\d{0,2}[.,]\d{3}\s*$/.test(String(text)))return null;
  const n=decimal(text);
  return Number.isSafeInteger(n)&&n<=MAX_COEFF?n:null;
}

export function enteredAmount(row) {
  if (row.amount==null || String(row.amount).trim()==='') return null;
  const n=decimal(row.amount,row.role==='out');
  if (n==null) return NaN;
  if (row.unit==='mL') {
    const molarity=decimal(row.strength);
    return molarity==null?NaN:n*molarity; // 1 mol/L = 1 mmol/mL
  }
  if (row.unit==='mmol') return n;
  if (!['mg','g'].includes(row.unit) || !(row.mass>0)) return NaN;
  const purity=decimal(row.purity??100);
  return purity!=null && purity<=100 ? n*(row.unit==='g'?1000:1)/row.mass*purity/100 : NaN;
}

// Keep incomplete, invalid and unbalanced states distinct. A yield is
// meaningful only for a verified equation with all reactant amounts present.
export function evaluate(rows) {
  const active=rows.filter(r=>r.role!=='omit'), byRow=new Map();
  const answer={byRow,state:'sides'};
  if (!active.some(r=>r.role==='in') || !active.some(r=>r.role==='out')) return answer;
  const m=matrix(active);
  if (!m?.length || active.some(r=>!(r.mass>0) || !Number.isFinite(r.mass))) return {...answer,state:'unknown'};
  const coeff=active.map(r=>coefficient(r.coeff));
  if (coeff.includes(null)) return {...answer,state:'coeff'};
  const residual=m.map(({key,line})=>[key,Number(line.reduce((n,x,i)=>n+x*BigInt(coeff[i]),0n))]).filter(([,v])=>v);
  if (residual.length) return {...answer,state:'unbalanced',residual};
  let limit=Infinity, missing=false, invalid=false;
  for (let i=0;i<active.length;i++) {
    const r=active[i],mmol=enteredAmount(r),scale=mmol==null?null:mmol/coeff[i];
    byRow.set(r,{mmol,scale});
    if (mmol!=null && (!Number.isFinite(mmol)||r.role==='in'&&!(scale>0))) invalid=true;
    else if (r.role==='in') {
      if (mmol==null) missing=true;
      else limit=Math.min(limit,scale);
    }
  }
  if (invalid || missing) return {...answer,state:invalid?'number':'amount'};
  const limiting=[];
  for (const [i,r] of active.entries()) {
    const q=byRow.get(r);
    if (r.role==='in') {
      if (Math.abs(q.scale-limit)<=1e-10*limit) {limiting.push(r); q.limiting=true;}
    } else {
      q.theory=limit*coeff[i];
      q.mg=q.theory*r.mass;
      if (q.mmol!=null) q.yield=q.mmol/q.theory*100;
    }
  }
  // Report molar equivalents relative to the first limiting reagent (1 eq).
  const referenceRow=limiting[0],reference=byRow.get(referenceRow).mmol;
  for (const [r,q] of byRow) if (r.role==='in') {
    q.equiv=q.mmol/reference;
    // This ratio uses the balanced coefficients. It does not depend on
    // which of several co-limiting reactants appears first in the table.
    q.multiple=q.limiting?1:q.scale/limit;
    q.excessPercent=(q.multiple-1)*100;
  }
  return {...answer,state:'ok',limit,limiting,referenceRow,reference};
}
