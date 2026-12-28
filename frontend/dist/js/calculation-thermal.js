// ORCA 6.1, gas-phase QRRHO. This checks the program's printed accounting,
// not the quality of the geometry, the Hessian, or the electronic method.
// The short evidence record contains numbers and line references, no log text.
export const hartreeKcal=627.5094740631;
const cmPerHartree=219474.63136314; // NIST 2022, E_h / (hc), in cm^-1
const terms=new Map([
  ['electronic energy','electronic'],['zero point energy','zpe'],
  ['thermal vibrational correction','vib'],['thermal rotational correction','rot'],
  ['thermal translational correction','trans'],['total thermal energy','u'],
  ['total thermal correction','heat'],['non-thermal (zpe) correction','zpeAgain'],
  ['total correction','dU'],['thermal enthalpy correction','work'],['total enthalpy','h'],
  ['electronic entropy','elecTS'],['vibrational entropy','vibTS'],['rotational entropy','rotTS'],
  ['translational entropy','transTS'],['final entropy term','ts'],['total entropy correction','minusTS'],
  ['final gibbs free energy','g'],['g-e(el)','dG']
]);
const known=['electronic','zpe','u','dU','h','g','dG'];
const expected=['first','count','header','vibrations','vib','rot','trans','heat','zpeAgain','uAgain',
  'work','symmetry','elecTS','vibTS','rotTS','transTS','ts','selectedRot','hAgain','minusTS'];
const finite=x=>Number.isFinite(x)&&Math.abs(x)<1e6;
// Each term is printed to eight places in Eh. Allow half a last digit
// per operand, plus the binary rounding involved in adding large totals.
function sums(total,...values){
  const magnitude=values.reduce((s,x)=>s+Math.abs(x),Math.abs(total));
  return Math.abs(total-values.reduce((s,x)=>s+x,0))<=(values.length+1)*5e-9+4*Number.EPSILON*magnitude;
}
// Verify the symmetry number within the job. It need not be identical
// for two different conformers. Do not infer point groups from coordinates.
function rotationNumber(group,linear){
  if(linear)return group==='Dinfh'?2:group==='Cinfv'?1:0;
  if(group==='Ci'||group==='Cs')return 1;
  const m=group.match(/^([CD])([1-9]|1[012])([hvd]?)$/);
  if(!m||m[1]==='C'&&m[3]==='d'||m[1]==='D'&&(m[3]==='v'||m[2]==='1')||m[2]==='1'&&m[3])return 0;
  return Number(m[2])*(m[1]==='D'?2:1);
}

// Invoked on first import, on archive load, and again before subtraction.
// Deliberately leave legacy records without this proof readable.
export function checkedOrcaBalance(a,p,b){
  const t=a.thermal;
  if(!b||typeof b!=='object'||Array.isArray(b)||!known.every(key=>t[key]))return null;
  const c1=b.symmetry?.[1]==='C1',linear=p.projected===5;
  const keys=c1?[...expected,'note','factor']:expected;
  if(Object.keys(b).length!==keys.length||!keys.every(key=>Object.hasOwn(b,key)))return null;
  const out={},s=b.symmetry;
  let at=a.modes.at(-1)[0];
  const after=n=>{
    if(!Number.isSafeInteger(n)||n<=at||n>a.lastLine)return false;
    at=n;return true;
  };
  function pair(q){
    return Array.isArray(q)&&q.length===2&&after(q[0])&&finite(q[1]);
  }
  function take(key){
    if(!pair(b[key]))return false;
    out[key]=b[key].slice();return true;
  }
  if(!take('first')||b.first[1]!==p.projected||!take('count')||b.count[1]!==a.modes.length-p.projected||
     !take('header')||b.header[1]!==t.temperature[1]||!after(t.temperature[0])||!after(p.cutoff[0])||
     !Array.isArray(b.vibrations)||b.vibrations.length!==b.count[1])return null;
  out.vibrations=[];
  let nu=0,heat=0;
  for(const q of b.vibrations){
    if(!Array.isArray(q)||q.length!==3||!after(q[0])||!finite(q[1])||q[1]<p.cutoff[1]||
       q[1]!==a.modes[p.projected+out.vibrations.length][1]||!finite(q[2])||q[2]<0)return null;
    out.vibrations.push(q.slice());
    nu+=q[1];heat+=q[2];
  }
  if(!pair(t.electronic)||!pair(t.zpe)||!take('vib')||!take('rot')||!take('trans')||!pair(t.u)||
     !take('heat')||!take('zpeAgain')||!pair(t.dU)||!take('uAgain')||!take('work')||!pair(t.h))return null;
  if(c1&&(!take('note')||!take('factor')||b.note[1]!==1||b.factor[1]!==1))return null;
  if(!Array.isArray(s)||s.length!==3||!after(s[0])||typeof s[1]!=='string'||s[1].length>6||
     !Number.isInteger(s[2])||s[2]<1||s[2]>12||rotationNumber(s[1],linear)!==s[2])return null;
  out.symmetry=s.slice();
  if(!after(p.reference[0])||!take('elecTS')||!take('vibTS')||!take('rotTS')||!take('transTS')||
     !take('ts')||!take('selectedRot')||!take('hAgain')||!take('minusTS')||!pair(t.g)||!pair(t.dG))return null;
  const e=t.electronic[1],z=t.zpe[1],u=t.u[1],h=t.h[1],g=t.g[1],du=t.dU[1],n=b.count[1];
  // The two redundant mode columns print only .01 cm^-1 and .01 kcal/mol.
  // Their aggregate intervals are wider than those of the Hartree totals.
  if(Math.abs(z-nu/(2*cmPerHartree))>5e-9+n*.005/(2*cmPerHartree)+Math.abs(z)*1e-7||
     Math.abs(heat-b.vib[1]*hartreeKcal)>n*.005+5e-9*hartreeKcal+Math.abs(heat)*1e-6||
     Math.abs(e-a.energy)>5.01e-9+4*Number.EPSILON*Math.abs(e)||z<=0||b.work[1]<=0||
     b.zpeAgain[1]!==z||b.uAgain[1]!==u||b.hAgain[1]!==h||b.selectedRot[1]!==b.rotTS[1]||
     !sums(b.heat[1],b.vib[1],b.rot[1],b.trans[1])||!sums(du,z,b.heat[1])||!sums(u,e,du)||
     !sums(h,u,b.work[1])||!sums(b.ts[1],b.elecTS[1],b.vibTS[1],b.rotTS[1],b.transTS[1])||
     b.ts[1]!==-b.minusTS[1]||!sums(g,h,b.minusTS[1])||!sums(g,e,t.dG[1]))return null;
  return out;
}

// The kcal/mol column prints hundredths and the Eh column eight decimals.
function consistentUnits(e,kcal){
  if(kcal===undefined)return true;
  const value=Number(kcal);
  return finite(e)&&Number.isFinite(value)&&Math.abs(value-e*hartreeKcal)<=.005+5e-9*hartreeKcal+Math.abs(value)*1e-6;
}

// A number in the optional "sn=..." table is a hypothetical alternative.
// Compare only the row actually selected by the printed point group.
export function orcaBalance(lines,end,a,p,header){
  const b={header:[header,a.thermal.temperature[1]],vibrations:[]},seen=new Set();
  for(let i=a.modes.at(-1)[0];i<end;i++){
    const line=lines[i].trim(),n=i+1;
    if(!line)continue;
    if(line.length>1024)return null;
    let m;
    if(/^The first frequency considered\b/i.test(line)){
      m=line.match(/^The first frequency considered to be a vibration is\s+(\d+)$/i);
      if(!m||b.first)return null;
      b.first=[n,+m[1]];
    }else if(/^The total number of vibrations\b/i.test(line)){
      m=line.match(/^The total number of vibrations considered is\s+(\d+)$/i);
      if(!m||b.count)return null;
      b.count=[n,+m[1]];
    }else if(/^freq\.|\bE\(vib\)\s*\.{2,}/i.test(line)){
      m=line.match(/^freq\.\s+(\d+\.\d{2})\s+E\(vib\)\s+\.{2,}\s+(\d+\.\d{2})$/i);
      if(!m||b.vibrations.length>=a.modes.length)return null;
      b.vibrations.push([n,+m[1],+m[2]]);
    }else if(/^Note:\s*Only\b.*\bsymmetry\b/i.test(line)){
      if(b.note||!/^Note:\s*Only C1 symmetry has been detected\b/i.test(line))return null;
      b.note=[n,1];
    }else if(/\bsymmetry factor of\b/i.test(line)){
      m=line.match(/\bsymmetry factor of\s+(\d+(?:\.\d+)?)\s+is$/i);
      if(!m||b.factor)return null;
      b.factor=[n,+m[1]];
    }else if(/^Point Group\s*:|\bSymmetry Number\s*:/i.test(line)){
      m=line.match(/^Point Group:\s*([A-Za-z0-9]{1,6}),\s*Symmetry Number:\s*(\d+)$/i);
      if(!m||b.symmetry)return null;
      b.symmetry=[n,m[1],+m[2]];
    }else if(line.startsWith('|')&&b.symmetry){
      m=line.match(/^\|\s*(?:sn=\s*(\d+)|(Dinfh|Cinfv))\s*\|\s*S\(rot\)=\s*(.*)$/);
      if(m&&(p.projected===5?m[2]===b.symmetry[1]:+m[1]===b.symmetry[2])){
        // The selected row may repeat T*S(rot) in kcal/mol. Only compare
        // the two printed values when that column is present.
        const row=m[3].match(/^([+-]?\d+\.\d{8})\s+Eh(?:\s+([+-]?\d+\.\d{2})\s+kcal\/mol)?\s*\|$/);
        if(b.selectedRot||!row||!consistentUnits(+row[1],row[2]))return null;
        b.selectedRot=[n,+row[1]];
      }
    }else if(n>header){
      m=line.replace(/\s+/g,' ').match(/^([a-zA-Z()-]+(?: [a-zA-Z()-]+)*) (?:\.{2,} ?)?([+-]?\d+\.\d{8}) Eh(?: ([+-]?\d+\.\d{2}) kcal\/mol)?$/);
      const term=m&&terms.get(m[1].toLowerCase());
      if(!term){
        if(/\bEh\b/i.test(line)&&/^(?:electronic|zero point|thermal|total|non-thermal|vibrational|rotational|translational|final|G-E)/i.test(line))return null;
        continue;
      }
      const v=+m[2];
      if(!consistentUnits(v,m[3]))return null;
      let key=term;
      if((key==='u'||key==='h')&&seen.has(key))key+='Again';
      if(seen.has(key))return null;
      seen.add(key);
      if(known.includes(key)){
        if(a.thermal[key]?.[0]!==n||a.thermal[key][1]!==v)return null;
      }else b[key]=[n,v];
    }
  }
  if(!known.every(k=>seen.has(k)))return null;
  return checkedOrcaBalance(a,p,b);
}
