// Small, explicit records. No log text, input commands, filenames or paths.
import {atomicNumber} from './elements.js';
import {tr} from './locale-core.js';
import {deckHeader,media} from './calculation-deck.js';
import {inputStateReview,checkedAnalysis,checkedAssignment,checkedLocal,dipoleFactor} from './calculation-evidence.js';
import {localEngine,spinEngine,valence} from './calculation-engine.js';

export {media,localEngine};
const invalid=()=>{throw Error(tr('计算记录无效，请检查电荷、自旋多重度和坐标。'));};
const integer=(x,l,h)=>Number.isSafeInteger(x)&&x>=l&&x<=h;
const numeric=(x,l)=>typeof x==='number'&&Math.abs(x)<l;

export function stateCheck(centres,charge,multiplicity){
  if(!Array.isArray(centres)||!integer(centres.length,1,320)||!integer(charge,-16,16)||
     !integer(multiplicity,1,21))invalid();
  let n=-charge;
  for(const point of centres){
    if(!Array.isArray(point)||point.length!==4||typeof point[0]!=='string'||!numeric(point[1],1e5)||
       !numeric(point[2],1e5)||!numeric(point[3],1e5))invalid();
    const z=atomicNumber(point[0]);
    if(!integer(z,1,118))invalid();
    n+=z;
  }
  if(n<1||n<multiplicity-1||(n-multiplicity+1)%2)invalid();
  return n;
}

export function calculationRecord(raw){
  const keys=['engine','geometry','charge','multiplicity','centres','frontiers','solvent','energy','dipole','digest','label','archivedFrom',
    'analysis','assignment','local'];
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!keys.includes(k)))invalid();
  const {engine,geometry,charge,multiplicity,centres,frontiers,solvent,energy,dipole,digest,label}=raw;
  const {archivedFrom}=raw;
  if(archivedFrom!==undefined&&(typeof archivedFrom!=='string'||!archivedFrom||
    archivedFrom.length>1200||/[\0-\x1f\x7f]/.test(archivedFrom)))invalid();
  const n=stateCheck(centres,charge,multiplicity),split=engine===spinEngine,local=engine===localEngine||split,xyz=engine==='XYZ';
  if(![localEngine,spinEngine,'Gaussian','ORCA','XYZ'].includes(engine)||
     !(local?['MMFF94s','UFF','GFN2-xTB','XYZ','SDF']:xyz?['XYZ']:['opt','final']).includes(geometry)||
     typeof digest!=='string'||digest!==''&&!/^[a-f0-9]{64}$/.test(digest)||
     typeof label!=='string'||label.length>96||/[\0-\x1f\x7f]/.test(label)||
     !Array.isArray(frontiers)||(xyz?frontiers.length:!integer(frontiers.length,1,2)))invalid();
  const values=frontiers.map(row=>{
    if(!Array.isArray(row)||row.length!==3||!integer(row[0],1,40000)||
       !numeric(row[1],1e6)||!numeric(row[2],1e6)||row[1]>row[2])invalid();
    return row.slice();
  });
  if(!xyz){
    const spatial=raw.analysis?.wave==='RO'||local&&!split&&raw.local?.unpaired>0;
    const a=values[0][0],b=values[1]?.[0]??(spatial?a-multiplicity+1:a);
    // Closed cores (pseudopotentials) can be absent from the level table.
    if(b<0||a-b!==multiplicity-1||n<a+b||(n-a-b)%2)invalid();
  }
  if(local){
    if(!media.includes(solvent)||digest||!numeric(energy,1e9)||!numeric(dipole,1e6)||dipole<0||
      values.length!==(split?2:1)||centres.some(([el])=>!Object.hasOwn(valence,el))||
      split&&(!raw.local?.beta||solvent!==''||raw.local.geometry!=='sp'||multiplicity<2))invalid();
  }else if(solvent!==undefined||energy!==undefined||dipole!==undefined)invalid();
  if(raw.analysis!==undefined&&(local||xyz)||raw.local!==undefined&&!local||
     local&&!['MMFF94s','UFF'].includes(geometry)&&!raw.local||
     local&&multiplicity!==1&&(!raw.local?.unpaired||!raw.local?.levels||!raw.local?.occupation))invalid();
  const checked={engine,geometry,charge,multiplicity,centres:centres.map(r=>r.slice()),frontiers:values,
    label,digest,...(archivedFrom?{archivedFrom}:{}),...(local?{solvent,energy,dipole}:{})};
  if(raw.analysis!==undefined)checked.analysis=checkedAnalysis(raw.analysis,checked);
  if(raw.local!==undefined)checked.local=checkedLocal(raw.local,checked);
  if(raw.assignment!==undefined)checked.assignment=checkedAssignment(raw.assignment,checked);
  return checked;
}

// Shared by edit preflight, archive output and the validating reader.
// Do not clone wavefunctions or frequency tables just to count them.
export function checkCalculationLimits(rows,limits){
  if(rows===undefined)return;
  if(!Array.isArray(rows)||!rows.length||rows.length>48)invalid();
  for(const record of rows){
    if(!record||!Array.isArray(record.centres)||!integer(record.centres.length,1,320))invalid();
    const balance=record.analysis?.protocol?.balance;
    if(balance&&!Array.isArray(balance.vibrations))invalid();
    limits.properties=(limits.properties??0)+(record.analysis?.modes?.length??0)+(record.analysis?.mass?.rows?.length??0)+
      (balance?Object.keys(balance).length+balance.vibrations.length*2:0)+(record.analysis?.scf?16:0)+
      (record.analysis?.transitions?.length??0)*4+(record.local?.occupation?.length??0)+(record.local?.levels?.length??0)+
      (record.local?.beta?.levels?.length??0)*2+(record.local?.initialXYZ?.length??0)*3+(record.local?.wbo?.length??0)*3+(record.local?.initialPoint?2:0);
    if(++limits.records>2048||(limits.centres+=record.centres.length)>60000||!integer(limits.properties,0,400000))invalid();
  }
}

export function readCalculations(rows,limits){
  if(rows===undefined)return;
  checkCalculationLimits(rows,limits);
  return rows.map(row=>{
    const record=calculationRecord(row);
    if((record.local?.unpaired||inputStateReview(record.analysis))&&!record.assignment?.declaredMultiplicity||record.analysis?.candidate)invalid();
    return record;
  });
}

export function xyzText(centres,candidate=false){
  return [String(centres.length),'OpenDraw | Angstrom'+(candidate?' | Unassigned candidate geometry':''),...positionLines(centres),''].join('\n');
}
function positionLines(centres){
  return centres.map(([el,...xyz])=>el.padEnd(3)+' '+xyz.map(x=>x.toFixed(8).padStart(14)).join(' '));
}

// No raw input line, label, comment or file path is interpolated in a deck.
export function exportDeck(centres,options){
  const header=deckHeader(options),{ext,charge,multiplicity,candidate}=options;
  stateCheck(centres,charge,multiplicity);
  if(centres.some(([el])=>atomicNumber(el)>36&&!['I','Te','Sn'].includes(el)))invalid();
  const xy=positionLines(centres).join('\n');
  const state=charge+' '+multiplicity;
  const title=candidate?'OpenDraw - Unassigned candidate geometry':'OpenDraw';
  if(ext==='gjf')return header+'\n\n'+title+'\n\n'+state+'\n'+xy+'\n\n';
  return (candidate?'# '+title+'\n':'')+header+'\n* xyz '+state+'\n'+xy+'\n*\n';
}

export function localCalculation({model,conf,result,full,local,initial,job}){
  // The currently plotted channel can be beta. Always archive the two
  // original bands in alpha/beta order, never a projected display object.
  const r=full??result;
  local??=r?.local??result?.local;
  const optimized=local?.geometry==='opt';
  if(!model?.conformers?.[conf]||model.imported||model.unassigned||model.atoms.some(a=>a[1])||!r||
    r.fractional||r.beta?.fractional||!!r.beta!==!!local?.beta||r.channel||
    r.unpaired!==undefined&&r.unpaired!==(local?.unpaired??0)||
    r.optimized!==undefined&&!!r.optimized!==optimized||local?.source&&local.source!==model.method)invalid();
  const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Array.isArray(x)?same(x,b[i]):x===b[i]);
  if(optimized){
    if(!same(r.xyz,model.conformers[conf].xyz))invalid();
    if(initial&&local.initialXYZ&&!same(local.initialXYZ,initial))invalid();
    if(initial&&!local.initialXYZ)local={...local,initialXYZ:initial};
  }
  if(job){
    if(job.charge!==model.atoms.reduce((s,a)=>s+a[2],0)||job.solvent!==r.solvent||
       (job.unpaired??0)!==(r.unpaired??0)||!!job.optimize!==optimized||!!job.spinPolarized!==!!r.beta||
       !same(job.atoms.map(a=>a.el),model.atoms.map(a=>a[0]))||
       !same(job.atoms.map(a=>a.xyz),optimized?local.initialXYZ:model.conformers[conf].xyz))invalid();
  }
  if(local){
    if((local.wbo||r.wbo)&&!same(local.wbo,r.wbo)||
       local.initialPoint?.energy!==r.initialPoint?.energy||local.initialPoint?.gap!==r.initialPoint?.gap)invalid();
    for(const [band,source] of [[local,r],[local.beta,r.beta]])if(band){
      if(band.occupation&&!same(band.occupation,source.occupation)||band.levels&&!same(band.levels,source.levels))invalid();
    }
    if(local.charges&&!same(local.charges,r.charges)||local.dipoleAU&&!same(local.dipoleAU,r.dipole)||
       local.engineDigest!==undefined&&local.engineDigest!==r.engineDigest||local.temperature!==undefined&&local.temperature!==r.temperature)invalid();
  }
  return calculationRecord({engine:r.engine,geometry:optimized?'GFN2-xTB':model.method,
    charge:model.atoms.reduce((s,a)=>s+a[2],0),multiplicity:(local?.unpaired??0)+1,
    centres:model.atoms.map(([el],i)=>[el,...model.conformers[conf].xyz[i]]),
    frontiers:(r.beta?[r,r.beta]:[r]).map(b=>[b.homo+1,b.levels[b.homo],b.levels[b.homo+1]]),
    solvent:r.solvent,energy:r.energy,dipole:Math.hypot(...r.dipole)*dipoleFactor,label:'',digest:'',
    ...(local!==undefined?{local}:{})});
}
