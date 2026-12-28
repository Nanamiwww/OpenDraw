// External results are optional additions to a record. Quantities are never
// filled with zero when absent. A source line is one-based in the original
// decoded log, not in a cropped job or in a generated export.
import {tr} from './locale-core.js';
import {media} from './calculation-deck.js';
import {valence,engineDigest,spinEngine} from './calculation-engine.js';
import {checkedMass} from './calculation-mass.js';
import {checkedOrcaBalance,hartreeKcal} from './calculation-thermal.js';
import {checkedScf} from './calculation-scf.js';

export {hartreeKcal};
export const dipoleFactor=2.54174647;
export const thermalNames={
  temperature:'Temperature (K)',pressure:'Pressure (atm)',electronic:'Electronic energy (Eh)',
  zpe:'Zero-point correction (Eh)',dU:'Correction to U incl. ZPE (Eh)',
  dH:'Correction to H incl. ZPE (Eh)',dG:'Correction to G incl. ZPE (Eh)',
  ezpe:'E + ZPE (Eh)',u:'U (Eh)',h:'H (Eh)',g:'G (Eh)'
};
export const methods=['HF','B3LYP','PBE0','M06-2X','wB97X-D','r2SCAN-3c','PBE','BLYP','CAM-B3LYP','B3PW91','BP86','TPSS','TPSSh','M06','M06-L','M06-HF','B97-D','wB97X','BHandHLYP'];
export const knownBasis=s=>typeof s==='string'&&s.length<=40&&
  /^(?:def2-(?:SVP|TZVP|TZVPP|QZVP|QZVPP|mTZVPP)D?|STO-[36]G|[36]-[1236]{2,3}\+{0,2}G(?:\*{1,2}|\([1-6dfghps,]{1,18}\))?|(?:aug-)?cc-pV[DTQ56]Z)$/i.test(s);
export const evidenceWarnings=['vibrations','thermo','temperature','dipole','transitions','entropy','basis','settings','state','input-state','output-state','multiple','scf-total'];
// This revision covers the evidence retained by the parser, not the product
// version. A saved settings.checked flag cannot substitute for the source log.
// Revision 2 adds the independent final-step ORCA total. Gaussian SCF
// records retain their own revision and do not require an ORCA printout.
export const reviewRevision=2;
export const currentReview=a=>a?.energyLineChecked===true&&a.reviewRevision===(a.energyKind==='SCF'?1:reviewRevision);
export const inputStateReview=a=>!!(a?.sourceReview?.state||a?.sourceReview?.outputState||
  a?.warnings?.includes('input-state')||a?.warnings?.includes('output-state'));
export const outputStateValues=r=>({
  charge:r.charge,multiplicity:r.multiplicity,electrons:2*r.frontiers[0][0]-r.multiplicity+1
});
const invalid=()=>{throw Error(tr('计算记录无效，请检查电荷、自旋多重度和坐标。'));};
const integer=(n,a,b)=>Number.isSafeInteger(n)&&a<=n&&n<=b;
const number=(n,max)=>Number.isFinite(n)&&Math.abs(n)<max;
const fields=(o,allowed)=>{
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k)||o[k]===undefined))invalid();
};
const vector=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(v=>number(v,max));
const optional=(o,key,allowed)=>{if(Object.hasOwn(o,key)&&!allowed.includes(o[key]))invalid();};
function settingsRecord(s){
  fields(s,['method','basis','dispersion','medium','solvent','version','routeLine','checked','statistical','response']);
  optional(s,'method',methods);
  optional(s,'dispersion',['default','D3(BJ)','D3','D4','intrinsic']);
  optional(s,'medium',['gas','SMD','CPCM','CPCM/COSMO','PCM','unknown']);
  optional(s,'solvent',media.slice(1));
  optional(s,'statistical',['RRHO','QRRHO']);
  if('version'in s&&(typeof s.version!=='string'||!/^\d{1,2}(?:\.\d{1,3}){0,3}(?: [A-Z]\.\d{1,3}|-f\.\d{1,3})?$/.test(s.version))||
     'basis'in s&&!knownBasis(s.basis)||'checked'in s&&s.checked!==true||
     s.solvent&&!['SMD','CPCM','PCM'].includes(s.medium))invalid();
  const out={...s};
  if('response'in s){
    fields(s.response,['type','states','line','statesLine']);
    if(!['TD','TDA'].includes(s.response.type)||!integer(s.response.states,1,9999)||s.checked)invalid();
    out.response={...s.response};
  }
  return out;
}
export function checkedAnalysis(o,record){
  fields(o,['job','firstLine','lastLine','energyLine','geometryLine','levelLine','stateLine','wave','energy',
    'energyKind','root','settings','somo','modes','thermal','dipoles','transitions','warnings','optLine','repeatLine','candidate',
    'mass','protocol','sourceReview','energyLineChecked','reviewRevision','scf']);
  if('reviewRevision'in o&&!integer(o.reviewRevision,1,record.engine==='Gaussian'?1:reviewRevision))invalid();
  if('energyLineChecked'in o&&o.energyLineChecked!==true)invalid();
  const {job,firstLine,lastLine,wave,energyKind,energy}=o;
  if(!integer(job,1,550000)||!integer(firstLine,1,550000)||!integer(lastLine,firstLine+1,550000)||
     !['U','RO','R'].includes(wave)||!number(energy,1e9)||
     !(record.engine==='Gaussian'?['SCF']:['final','excited']).includes(energyKind))invalid();
  const line=n=>integer(n,firstLine,lastLine);
  if(!line(o.energyLine)||!line(o.geometryLine)||!line(o.stateLine)||!line(o.levelLine)||
     'repeatLine'in o&&(!line(o.repeatLine)||o.repeatLine<=o.levelLine||o.repeatLine!==o.energyLine)||
     'optLine'in o&&(!integer(o.optLine,1,lastLine)||record.geometry!=='opt')||
     'root'in o&&(!integer(o.root,1,100000)||energyKind!=='excited')||
     (wave==='U')!==(record.frontiers.length===2)||wave==='R'&&record.multiplicity!==1||
     (wave==='RO')!==('somo'in o))invalid();
  const out={...o,settings:settingsRecord(o.settings)};
  const requiresScf=record.engine==='ORCA'&&o.reviewRevision===2&&!!out.settings.checked;
  if(requiresScf!==('scf'in o))invalid();
  if(requiresScf){
    out.scf=checkedScf(out,o.scf);
    if(!out.scf)invalid();
  }
  if('mass'in o)out.mass=checkedMass(o.mass,record,line);
  if('routeLine'in o.settings&&!line(o.settings.routeLine))invalid();
  const response=out.settings.response;
  if(response&&(!line(response.line)||!line(response.statesLine)||response.line>o.levelLine||response.statesLine>o.levelLine)||
    'candidate'in o&&o.candidate!==true)invalid();
  if(wave==='RO'){
    const n=record.multiplicity-1,[count,homo]=record.frontiers[0];
    if(!n||count<n||!vector(o.somo,n,1e6)||o.somo.at(-1)!==homo||
       o.somo.some((x,i)=>i&&x<o.somo[i-1]-.0001))invalid();
    out.somo=o.somo.slice();
  }
  if('warnings'in o){
    if(!Array.isArray(o.warnings)||!o.warnings.length||o.warnings.length>evidenceWarnings.length||
       new Set(o.warnings).size!==o.warnings.length||o.warnings.some(v=>!evidenceWarnings.includes(v)))invalid();
    if(o.warnings.includes('input-state')&&(record.engine!=='ORCA'||out.settings.checked||o.sourceReview?.state))invalid();
    if(o.warnings.includes('output-state')&&(record.engine!=='ORCA'||out.settings.checked||!o.reviewRevision))invalid();
    if(o.warnings.includes('scf-total')&&(record.engine!=='ORCA'||out.settings.checked||o.reviewRevision!==2))invalid();
    out.warnings=o.warnings.slice();
  }
  if('sourceReview'in o){
    // Store only the discrepant, positively identified values and their
    // source lines. Raw input decks and titles never belong to an archive.
    const v=o.sourceReview,s=out.settings;
    fields(v,['basis','state','outputState','settingsLines']);
    if(record.engine!=='ORCA'||s.checked||!Object.keys(v).length)invalid();
    out.sourceReview={};
    if('basis'in v){
      const p=v.basis;
      if(!Array.isArray(p)||p.length!==2||!line(p[0])||p[0]>=o.levelLine||!knownBasis(p[1])||
         !s.basis||!s.routeLine||p[1].toUpperCase()===s.basis.toUpperCase()||!out.warnings?.includes('basis'))invalid();
      out.sourceReview.basis=p.slice();
    }
    if('state'in v){
      const p=v.state;
      if(!Array.isArray(p)||p.length!==4||!line(p[0])||p[0]>=o.levelLine||!integer(p[1],-9999,9999)||
         !integer(p[2],1,9999)||!line(p[3])||p[3]>=o.levelLine||!out.warnings?.includes('state')||
         p[1]===record.charge&&p[2]===record.multiplicity)invalid();
      out.sourceReview.state=p.slice();
    }
    if('outputState'in v){
      const seen=new Set(),ref=outputStateValues(record);
      if(!o.reviewRevision||!out.warnings?.includes('state')||!Array.isArray(v.outputState)||
        !v.outputState.length||v.outputState.length>3)invalid();
      out.sourceReview.outputState=v.outputState.map(row=>{
        if(!Array.isArray(row)||row.length!==4)invalid();
        const [key,at,value,other]=row;
        if(typeof key!=='string'||!Object.hasOwn(ref,key)||seen.has(key)||!line(at)||!line(other)||
          at===other||at>=o.energyLine||(at>other&&at<=o.levelLine)||other>=o.levelLine||!integer(value,-99999999,99999999)||ref[key]===value||
          key==='multiplicity'&&other!==o.stateLine||key==='charge'&&v.state&&other!==v.state[3])invalid();
        seen.add(key);
        return row.slice();
      });
    }
    if('settingsLines'in v){
      const p=v.settingsLines;
      if(!o.reviewRevision||!out.warnings?.includes('settings')||!Array.isArray(p)||!p.length||p.length>8||
        p.some((n,i)=>!line(n)||n>=o.levelLine||i&&n<=p[i-1]))invalid();
      out.sourceReview.settingsLines=p.slice();
    }
  }
  if('modes'in o){
    if(!Array.isArray(o.modes)||!o.modes.length||o.modes.length>record.centres.length*3)invalid();
    out.modes=o.modes.map((p,i)=>{
      if(!Array.isArray(p)||p.length!==2||!line(p[0])||!number(p[1],1e7)||i&&p[0]<o.modes[i-1][0])invalid();
      return p.slice();
    });
  }
  if('thermal'in o){
    fields(o.thermal,Object.keys(thermalNames));
    if(!Object.keys(o.thermal).length)invalid();
    out.thermal={};
    for(const [key,v] of Object.entries(o.thermal)){
      if(!Array.isArray(v)||v.length!==2||!line(v[0])||!number(v[1],1e9)||
         ['temperature','pressure'].includes(key)&&v[1]<=0)invalid();
      out.thermal[key]=v.slice();
    }
  }
  if('protocol'in o)out.protocol=checkedProtocol({...record,analysis:out});
  if('dipoles'in o){
    if(!Array.isArray(o.dipoles)||!o.dipoles.length||o.dipoles.length>4)invalid();
    out.dipoles=o.dipoles.map(d=>{
      fields(d,['line','unit','vector','debye','density','origin']);
      if(!line(d.line)||d.unit!==(record.engine==='Gaussian'?'D':'au')||!vector(d.vector,3,1e6)||
         !number(d.debye,1e6)||d.debye<0||!['unassigned','SCF','excited'].includes(d.density)||
         Math.abs(Math.hypot(...d.vector)*(d.unit==='au'?dipoleFactor:1)-d.debye)>.002+1e-5*d.debye)invalid();
      optional(d,'origin',['COM','unknown']);
      return {...d,vector:d.vector.slice()};
    });
  }
  if('transitions'in o){
    if(!Array.isArray(o.transitions)||!o.transitions.length||o.transitions.length>256)invalid();
    const seen=new Set();
    out.transitions=o.transitions.map(p=>{
      if(!Array.isArray(p)||p.length!==7)invalid();
      const [at,state,spin,ev,nm,f,source]=p,key=spin+'/'+state;
      if(!line(at)||!integer(state,1,100000)||!['singlet','triplet','doublet','quartet','other'].includes(spin)||
         !number(ev,1e6)||ev<=0||nm!==null&&(!number(nm,1e8)||nm<=0||Math.abs(ev*nm-1239.841984)>.002*nm+.12*ev+.2)||
         f!==null&&(!number(f,1e5)||f<0)||(source===null?f!==null:!line(source)||f===null||source<at)||
         (record.engine==='Gaussian'?at<=o.energyLine||source!==null&&at!==source:at<=o.levelLine)||seen.has(key))invalid();
      seen.add(key);
      return p.slice();
    });
  }
  return out;
}

export function checkedAssignment(a,r){
  fields(a,['source','canvasCharge','canvasMultiplicity','declaredCharge','declaredMultiplicity']);
  const declared='declaredCharge'in a||'declaredMultiplicity'in a;
  if(a.source!==(r.engine==='XYZ'?'input':['Gaussian','ORCA'].includes(r.engine)?'log':'engine')||
     !integer(a.canvasCharge,-16,16)||a.canvasMultiplicity!==null&&!integer(a.canvasMultiplicity,1,3)||
     declared&&(a.declaredCharge!==r.charge||a.declaredMultiplicity!==r.multiplicity)||
     (r.local?.unpaired||inputStateReview(r.analysis))&&!declared||
     !declared&&(a.canvasCharge!==r.charge||a.canvasMultiplicity!==r.multiplicity||a.source==='input'))invalid();
  return {...a};
}

import {validProperties} from './quantum-properties.js';
export function checkedLocal(o,r){
  fields(o,['geometry','source','charges','dipoleAU','temperature','unpaired','occupation','levels','engineDigest','beta','initialXYZ','initialPoint','wbo','replayDigest']);
  if('replayDigest'in o&&(typeof o.replayDigest!=='string'||!/^[0-9a-f]{64}$/.test(o.replayDigest)||
    !['MMFF94s','UFF'].includes(o.source)||o.engineDigest!==engineDigest||o.temperature!==300||
    !o.levels||!o.occupation||!o.charges||!o.dipoleAU||!o.geometry||o.geometry==='opt'&&!o.initialXYZ))invalid();
  optional(o,'source',['MMFF94s','UFF','XYZ','SDF']);
  optional(o,'geometry',['sp','opt']);
  const out={...o},split=r.engine===spinEngine;
  if((o.geometry==='opt')!==(r.geometry==='GFN2-xTB')||
     'source'in o&&o.geometry!=='opt'&&o.source!==r.geometry||
     'engineDigest'in o&&o.engineDigest!==engineDigest||
     'temperature'in o&&o.temperature!==300||
     split!==('beta'in o)||split&&(!o.unpaired||!o.source||o.engineDigest!==engineDigest||o.temperature!==300)||
     'unpaired'in o&&(!integer(o.unpaired,0,6)||o.unpaired+1!==r.multiplicity))invalid();
  const pinned=!split&&o.engineDigest===engineDigest&&o.temperature===300;
  if(!validProperties(o,r.centres.length,pinned&&o.geometry==='opt'&&o.initialXYZ&&r.multiplicity===1,pinned))invalid();
  if(o.initialPoint)out.initialPoint={...o.initialPoint};
  if(o.wbo)out.wbo=o.wbo.map(row=>row.slice());
  if('initialXYZ'in o){
    if(o.geometry!=='opt'||!o.source||!Array.isArray(o.initialXYZ)||o.initialXYZ.length!==r.centres.length)invalid();
    out.initialXYZ=o.initialXYZ.map((p,i)=>{
      if(!vector(p,3,201)||p.some(v=>Math.abs(v)>200))invalid();
      for(let j=0;j<i;j++){
        const q=o.initialXYZ[j],d=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
        if(d<.45||d>90)invalid();
      }
      return p.slice();
    });
  }
  if('charges'in o){
    if(!vector(o.charges,r.centres.length,1e3)||Math.abs(o.charges.reduce((s,x)=>s+x,0)-r.charge)>.002)invalid();
    out.charges=o.charges.slice();
  }
  if('dipoleAU'in o){
    if(!vector(o.dipoleAU,3,1e6)||Math.abs(Math.hypot(...o.dipoleAU)*dipoleFactor-r.dipole)>1e-5)invalid();
    out.dipoleAU=o.dipoleAU.slice();
  }
  const unpaired=o.unpaired??0;
  const n=r.centres.reduce((sum,[el])=>sum+(Object.hasOwn(valence,el)?valence[el]:NaN),-r.charge);
  if(2*r.frontiers[0][0]-unpaired!==n||r.frontiers[0][0]<unpaired)invalid();
  const band=(src,dest,index)=>{
    const [k,h,l]=r.frontiers[index];
    if('levels'in src){
      const levels=src.levels;
      if(!Array.isArray(levels)||!integer(levels.length,k+1,1000)||!vector(levels,levels.length,1e6)||
        levels[k-1]!==h||levels[k]!==l||levels.some((v,i)=>i&&v<levels[i-1]-1e-5))invalid();
      dest.levels=levels.slice();
    }
    if('occupation'in src){
      const occ=src.occupation;
      if(!Array.isArray(occ)||!integer(occ.length,k+1,1000)||src.levels&&src.levels.length!==occ.length||
        occ.some((v,i)=>!number(v,3)||v<-.000001||v>(split?1:2)+.000001||
          Math.abs(v-(i<k?1:0)-(!split&&i<k-unpaired?1:0))>1e-5)||
        Math.abs(occ.reduce((s,x)=>s+x,0)-(split?k:n))>1e-4)invalid();
      dest.occupation=occ.slice();
    }
  };
  band(o,out,0);
  if(split){
    fields(o.beta,['levels','occupation']);
    out.beta={};
    band(o.beta,out.beta,1);
    if(!out.beta.levels||!out.beta.occupation||out.beta.levels.length!==out.levels.length||
       r.frontiers[1][0]!==r.frontiers[0][0]-unpaired)invalid();
  }
  return out;
}

// Collinear structures have one fewer rotational degree of freedom. Preserve
// all reported modes including the translational and rotational zeros. Only
// classify the ORCA projection when its explicit leading zeros are present.
export function vibrationSummary(r){
  const modes=r.analysis?.modes;
  if(!modes)return null;
  const xyz=r.centres,n=xyz.length;
  const v=xyz.map(p=>[p[1]-xyz[0][1],p[2]-xyz[0][2],p[3]-xyz[0][3]]);
  const axis=v.reduce((a,b)=>Math.hypot(...b)>Math.hypot(...a)?b:a);
  const length=Math.hypot(...axis);
  const linear=n>=2&&length>0&&v.every(([x,y,z])=>Math.hypot(y*axis[2]-z*axis[1],z*axis[0]-x*axis[2],x*axis[1]-y*axis[0])<=length*1e-5);
  const skip=n===1?3:linear?5:6;
  const projected=r.engine==='ORCA'&&modes.length===3*n&&modes.slice(0,skip).every(([,v])=>v===0)?skip:0;
  const vib=modes.slice(projected).map(p=>p[1]);
  const complete=vib.length===3*n-skip&&vib.length>0&&!r.analysis.warnings?.includes('vibrations');
  return {projected,complete,imaginary:vib.filter(v=>v<0).length,minimum:vib.length?Math.min(...vib):null};
}

// A total free energy includes the corrections. Never add them a second
// time. A mismatch can indicate a correlated energy, a different geometry,
// or a temperature series. Such a log remains readable but not comparable.
// Direct reprints of the electronic energy carry independent evidence.
// A mismatch here invalidates both differences. An unrelated entropy or
// mode discrepancy alone need not invalidate an electronic comparison.
export function energyConflict(a,printed=a?.thermal?.electronic?.[1]){
  if(printed==null)return false;
  const precision=a.energyKind==='final'&&/^6\.1\./.test(a.settings?.version)?5.01e-9:2e-6;
  return Math.abs(printed-a.energy)>precision+4*Number.EPSILON*Math.abs(printed);
}
// Share provenance across the series desk and the quick orbital table.
// An uncertain state is distinct from a proven disagreement with the log.
export function levelReviews(a,canvasMismatch=false){
  const issues=[],source=a?.sourceReview,warn=a?.warnings;
  if(source?.basis)issues.push('basis-conflict');
  else if(warn?.includes('basis'))issues.push('basis-unverified');
  if(source?.state||source?.outputState||canvasMismatch)issues.push('state-conflict');
  else if(warn?.includes('state')||inputStateReview(a))issues.push('state-unverified');
  if(energyConflict(a))issues.push('energy-conflict');
  if(!issues.length&&warn?.includes('settings'))issues.push('settings-unverified');
  // Revision 1 did verify the level print. Missing independent SCF totals
  // constrain energy subtraction, not an otherwise sound spectrum.
  if(a&&!currentReview(a)&&!(a.reviewRevision===1&&a.energyLineChecked===true))issues.push('source-unverified');
  return issues;
}
export function thermalConsistent(a){
  const t=a.thermal;
  if(!t)return true;
  if(energyConflict(a))return false;
  return [['zpe','ezpe'],['dU','u'],['dH','h'],['dG','g']].every(([delta,total])=>
    !t[delta]||!t[total]||Math.abs(t[total][1]-a.energy-t[delta][1])<2.5e-6);
}
function checkedProtocol(r){
  const a=r.analysis,t=a.thermal,p=a.protocol,m=a.mass;
  fields(p,['scale','cutoff','reference','quasiLine','projected','balance']);
  if(r.engine!=='ORCA'||!m?.aligned||!m.total||!t?.temperature||!t.pressure||!t.g||
     !a.settings.checked||!integer(a.settings.routeLine,a.firstLine,a.geometryLine-1)||
     !/^6\.1\./.test(a.settings.version)||a.settings.statistical!=='QRRHO'||
     !integer(p.projected,5,6)||!integer(p.quasiLine,a.firstLine,a.lastLine)||
     ![p.scale,p.cutoff,p.reference].every(v=>Array.isArray(v)&&v.length===2&&
       integer(v[0],a.firstLine,a.lastLine)&&number(v[1],1e7)&&v[1]>0))invalid();
  const summary=vibrationSummary(r);
  if(!summary?.complete||p.projected!==summary.projected||
     !(a.geometryLine<m.rows[0][0]&&m.rows.at(-1)[0]<a.energyLine&&
       a.energyLine<p.scale[0]&&p.scale[0]<a.modes[0][0]&&a.modes.at(-1)[0]<t.temperature[0]&&
       t.temperature[0]<t.pressure[0]&&t.pressure[0]<m.total[0]&&m.total[0]<p.quasiLine&&
       p.quasiLine<p.cutoff[0]&&p.cutoff[0]<p.reference[0]&&p.reference[0]<t.g[0]))invalid();
  const out={...p,scale:p.scale.slice(),cutoff:p.cutoff.slice(),reference:p.reference.slice()};
  if('balance'in p){
    out.balance=checkedOrcaBalance(a,p,p.balance);
    if(!out.balance)invalid();
  }
  return out;
}
function comparisonKey(r){
  if(!r?.analysis?.mass||!currentReview(r.analysis)||r.massReview||r.archivedFrom||!r.assignment||!r.digest)return;
  const a=r.analysis,s=a.settings;
  try{checkedMass(a.mass,r,n=>integer(n,a.firstLine,a.lastLine));}catch{return;}
  if(r.engine==='ORCA'&&!checkedScf(a,a.scf))return;
  if(a.sourceReview||energyConflict(a)||!s.checked||s.response||a.candidate||!s.method||!s.basis||!s.version||!s.dispersion||s.dispersion==='D4'||!s.medium||s.medium==='unknown'||
     s.medium!=='gas'&&!s.solvent||a.energyKind==='excited'||a.transitions||a.warnings?.some(w=>
       ['settings','state','input-state','output-state','basis','multiple','transitions'].includes(w)))return;
  const core=r.centres.map(p=>p[0]).sort().join(',');
  const electrons=r.frontiers[0][0]*2-(r.multiplicity-1);
  return JSON.stringify([r.engine,s.version,a.energyKind,a.wave,r.charge,r.multiplicity,core,electrons,
    s.method,s.basis,s.dispersion,s.medium,s.solvent??'']);
}
// Keep the reason on the same decision path as the numerical gate. It is
// for the comparison UI only, never a new record property or an export.
export function comparisonDetails(r,reference){
  // Callers must independently match both geometries to the same target.
  const key=comparisonKey(r);
  if(!key||key!==comparisonKey(reference))return null;
  const delta=(a,b)=>(a-b)*hartreeKcal;
  const out={energy:delta(r.analysis.energy,reference.analysis.energy)};
  const freeKey=v=>{
    const a=v.analysis,s=a.settings,t=a.thermal,m=vibrationSummary(v);
    if(s.medium!=='gas')return {issue:'medium'};
    if(v.geometry!=='opt'||!a.optLine)return {issue:'optimization'};
    if(!m?.complete)return {issue:'modes'};
    if(m.imaginary||m.minimum<=0)return {issue:'nonpositive'};
    if(!t?.g||!t.dG||!t.h||!t.zpe||!thermalConsistent(a)||a.warnings?.includes('thermo'))return {issue:'thermal'};
    if(!t.temperature||!t.pressure||a.warnings?.includes('temperature'))return {issue:'conditions'};
    if(!s.statistical||a.warnings?.includes('entropy')||!a.protocol?.balance||!t.electronic)return {issue:'protocol'};
    let p;
    try{p=checkedProtocol(v);}catch{return {issue:'protocol'};}
    // Each mass is validated against its own centre before comparing the
    // multisets. Non-default or site-specific masses are never collapsed.
    const masses=a.mass.rows.map(([,m],i)=>[v.centres[i][0],m]).sort();
    return {
      environment:JSON.stringify([t.temperature[1],t.pressure[1]]),
      mass:JSON.stringify([a.mass.kind,masses,a.mass.total[1]]),
      model:JSON.stringify([s.statistical,p.scale[1],p.cutoff[1],p.reference[1],p.projected])
    };
  };
  const current=freeKey(r);
  if(current.issue)return {delta:out,issue:current.issue,side:'current'};
  const other=freeKey(reference);
  if(other.issue)return {delta:out,issue:other.issue,side:'reference'};
  for(const field of ['environment','mass','model'])
    if(current[field]!==other[field])return {delta:out,issue:field};
  out.gibbs=delta(r.analysis.thermal.g[1],reference.analysis.thermal.g[1]);
  return {delta:out};
}
export function relativeEnergies(r,reference){
  return comparisonDetails(r,reference)?.delta??null;
}
