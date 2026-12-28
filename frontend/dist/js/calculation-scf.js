// Evidence for the final ORCA electronic energy. A converged SCF energy
// is not necessarily FINAL SINGLE POINT ENERGY. r2SCAN-3c adds D4 and
// gCP, each printed to nine decimal places. Never add these corrections
// to the reported final energy again, or borrow them from an earlier step.
const finite=x=>Number.isFinite(x)&&Math.abs(x)<1e9;
const pair=v=>Array.isArray(v)&&v.length===2&&finite(v[1]);
// Final 6.1.0 profiles observed in the pinned pentane outputs. These are
// comparison criteria for this print format, not general DFT defaults.
const scanPrint=[
  'Functional kind .... Exchange','Functional external parameters .... 6',
  'Parameter 0 _c1 = 6.670000e-01','Parameter 1 _c2 = 8.000000e-01','Parameter 2 _d = 1.240000e+00',
  'Parameter 3 _k1 = 6.500000e-02','Parameter 4 _eta = 1.000000e-03','Parameter 5 _dp2 = 3.610000e-01',
  'Functional kind .... Correlation','Functional external parameters .... 1','Parameter 0 _eta = 1.000000e-03'
];
export function checkedScf(a,p){
  if(!p||typeof p!=='object'||Array.isArray(p)||a.energyKind!=='final')return null;
  const s=a.settings,composite=s.method==='r2SCAN-3c',hybrid=s.method==='M06-2X';
  const keys=['basisLine','inputLine','settingsLine','convergedLine','headerLine','total','eV'];
  if(composite)keys.push('modelLine','compositeLine','d4','gcp');
  if(hybrid)keys.push('integrated');
  if(Object.keys(p).length!==keys.length||!keys.every(key=>Object.hasOwn(p,key))||
     !pair(p.total)||!finite(p.eV)||!finite(a.energy)||hybrid&&!pair(p.integrated)||
     composite&&(!pair(p.d4)||!pair(p.gcp)||s.dispersion!=='intrinsic'||s.basis?.toUpperCase()!=='DEF2-MTZVPP')||
     !composite&&s.dispersion!=='default')return null;
  const order=[p.basisLine,s.routeLine,p.inputLine,a.geometryLine,p.settingsLine,a.stateLine,p.convergedLine,
    ...(hybrid?[p.integrated[0]]:[]),p.headerLine,p.total[0],a.levelLine,
    ...(composite?[p.modelLine,p.compositeLine,p.d4[0],p.gcp[0]]:[]),a.energyLine];
  if(order.some((n,i)=>!Number.isSafeInteger(n)||n<a.firstLine||n>a.lastLine||i&&n<=order[i-1]))return null;
  const scf=p.total[1],sum=composite?scf+p.d4[1]+p.gcp[1]:scf;
  // ORCA 6.1 logs in the fixed corpus print the secondary eV column
  // using 27.2113834 and five decimals. This is a consistency check on
  // the source, not the conversion constant for other energy quantities.
  const rounding=8*Number.EPSILON*Math.max(1,Math.abs(scf),Math.abs(a.energy));
  if(Math.abs(scf*27.2113834-p.eV)>5.01e-6+30*rounding||
     hybrid&&Math.abs(scf-p.integrated[1])>5.01e-10+rounding||
     Math.abs(a.energy-sum)>(composite?1e-9:0)+5.1e-13+rounding)return null;
  return Object.fromEntries(keys.map(k=>[k,Array.isArray(p[k])?p[k].slice():p[k]]));
}

export function orcaScfEvidence(lines,c,a,basisLine,inputLine){
  const p={basisLine,inputLine};
  const composite=a.settings.method==='r2SCAN-3c';
  let parameters=0,abc=0,option=0;
  // Take exactly one copy of each declaration within the final geometry.
  // A missing, malformed, duplicated or out-of-order line makes the
  // printed total available for inspection only.
  for(let i=c.geomAt+1;i<c.energyAt;i++){
    const line=lines[i],n=i+1;
    if(composite&&p.settingsLine&&/^\s*(?:Functional (?:kind|external parameters)|Parameter\s+\d+)\b/i.test(line)){
      if(n>=a.stateLine||line.length>512||line.split(':',1)[0].trim().replace(/\s+/g,' ')!==scanPrint[parameters++])return null;
    }
    if(/^\s*SCF SETTINGS\b/i.test(line)){
      if(p.settingsLine||!/^\s*SCF SETTINGS\s*$/i.test(line))return null;
      p.settingsLine=n;
    }else if(/^\s*(?:\*+\s*)?SCF CONVERGED\b/i.test(line)){
      if(p.convergedLine||!/^\s*\*+\s*SCF CONVERGED AFTER\s+[1-9]\d{0,6}\s+CYCLES?\s*\*+\s*$/i.test(line))return null;
      p.convergedLine=n;
    }else if(/^\s*TOTAL SCF ENERGY\b/i.test(line)){
      if(p.headerLine||!/^\s*TOTAL SCF ENERGY\s*$/i.test(line))return null;
      p.headerLine=n;
    }else if(/^\s*Total Energy\s*:/i.test(line)){
      const m=line.match(/^\s*Total Energy\s*:\s*([+-]?\d{1,9}\.\d{12,16})\s+Eh\s+([+-]?\d{1,12}\.\d{5})\s+eV\s*$/);
      if(p.total||!m)return null;
      p.total=[n,+m[1]+0];p.eV=+m[2]+0;
    }else if(/^\s*Total energy after final integration\b/i.test(line)){
      const m=line.match(/^\s*Total energy after final integration\s*:\s*([+-]?\d{1,9}\.\d{9})\s+Eh\s*$/);
      if(p.integrated||!m)return null;
      p.integrated=[n,+m[1]+0];
    }else if(/^\s*DFTD\d+\b/i.test(line)){
      if(p.modelLine||!/^\s*DFTD4 V3\.4\.0\s*$/i.test(line))return null;
      p.modelLine=n;
    }else if(/^\s*The\s+\S+\s+composite method\b/i.test(line)){
      if(p.compositeLine||!/^\s*The R2SCAN3C composite method is recognized\.?\s*$/i.test(line))return null;
      p.compositeLine=n;
    }else if(/^\s*Using three-body term\b/i.test(line)){
      if(abc||!/^\s*Using three-body term ABC\s*$/i.test(line))return null;
      abc=n;
    }else if(/^\s*Active option DFTDOPT\b/i.test(line)){
      if(option||!/^\s*Active option DFTDOPT\s+\.{2,}\s+5\s*$/i.test(line))return null;
      option=n;
    }else if(/^\s*(?:Dispersion|gCP) correction\b/i.test(line)){
      const m=line.match(/^\s*(Dispersion|gCP) correction\s+([+-]?\d{1,9}\.\d{9})\s*$/i);
      if(!m)return null;
      const key=/^gcp$/i.test(m[1])?'gcp':'d4';
      if(p[key])return null;
      p[key]=[n,+m[2]+0];
    }
  }
  if(composite?(parameters!==scanPrint.length||!(p.compositeLine<abc&&abc<option&&option<p.d4?.[0])):abc||option)return null;
  return checkedScf(a,p);
}
