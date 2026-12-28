import {validProperties,propertyRows} from './quantum-properties.js';
import {tr} from './locale-core.js';
import {checkedModel} from './conformer-data.js';
import {solventSymbol} from './calculation-deck.js';
import {exportDeck,media as solvation} from './calculation-data.js';
import {atomicNumber} from './elements.js';
import {orbitalValence as valence,coordinateMetals,hasMetal} from './orbital-elements.js';
export {solvation};
export {auEV,readEnergyLog} from './calculation-log.js';

import {engineDigest,spinEngine} from './calculation-engine.js';
export {engineDigest,spinEngine};
export const solventLabel=s=>s?'ALPB / '+solventSymbol(s):tr('气相');
export const gasInputLabel=type=>type+' ('+tr('气相')+')';
export function stateLabel(h,i,r=null){
  if(r?.fractional)return 'MO '+(i+1);
  if(r?.unpaired&&!r.beta&&!r.channel&&i<=h){
    const last=h-r.unpaired;
    if(i>last)return r.unpaired===1?'SOMO':'SOMO '+(i-last);
    return i===last?'HOMO (2e⁻)':'HOMO−'+(last-i)+' (2e⁻)';
  }
  return i===h?'HOMO':i===h+1?'LUMO':i<h?'HOMO−'+(h-i):'LUMO+'+(i-h-1);
}
export function frontierTitle(r){
  return (r.channel?r.channel+' ':'')+(r.fractional?'Δε':r.unpaired&&!r.beta&&!r.channel?'SOMO–LUMO':'HOMO–LUMO');
}
export function orbitalError(s){
  const a={
    xtb:tr('请将 OpenDraw-3D 和 OpenDraw-xTB 两个组件放在程序旁。'),
    scope:tr('请核对元素、几何、电荷和自旋多重度。'),
    scf:tr('自洽计算未收敛，请检查构型和电荷。'),
    optimize:tr('几何优化未收敛，未采用结果。'),
    solvent:tr('未能确认溶剂模型。'),
    occupation:tr('轨道占据数不明确，无法指认前线轨道。'),
    timeout:tr('计算已超时或取消。'),
    busy:tr('已有计算在运行。'),
    result:tr('能级与轨道数据不一致。'),
    surface:tr('无法生成等值面，请降低等值。'),
    log:tr('未找到可核对的轨道能级。'),
    output:tr('计算输出超过容量限制。'),
    resolution:tr('网格超出容量，请缩小体系或降低精度。'),
    potential:tr('静电势采样与计算输出不一致。'),
    density:tr('无法核实密度积分，未显示结果。'),
    field:tr('无法核实网格、基组或数据单位。'),
  };
  return Object.hasOwn(a,s)?a[s]:tr('计算未完成，请检查本机组件。');
}
export const electronCount=job=>job.atoms.reduce((n,a)=>n+(Object.hasOwn(valence,a.el)?valence[a.el]:NaN),-job.charge);
const point=p=>Array.isArray(p)&&p.length===3&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=200);
function geometry(xyz){
  for(let i=0;i<xyz.length;i++){
    const p=xyz[i];if(!point(p))return false;
    for(let j=0;j<i;j++){
      const q=xyz[j],d=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
      if(d<.45||d>90)return false;
    }
  }
  return true;
}
export function makeJob(model,conf,solvent,options={}){
  checkedModel(model);
  const c=model.conformers[conf];
  const charge=model.imported?options.charge:model.atoms.reduce((sum,a)=>sum+a[2],0);
  const {unpaired=0,optimize=false,spinPolarized=false,esp=false}=options;
  if(!c||model.imported&&!options.confirmed||!solvation.includes(solvent)||model.atoms.length>320||
    !Number.isSafeInteger(charge)||Math.abs(charge)>4||!Number.isInteger(unpaired)||unpaired<0||unpaired>6||
    ![optimize,spinPolarized,esp].every(v=>typeof v==='boolean')||!geometry(c.xyz)||
    (spinPolarized&&(!unpaired||optimize||solvent||esp))||(esp&&model.atoms.length>120))throw Error(orbitalError('scope'));
  if(hasMetal(model)&&(!model.imported||!options.metalConfirmed||spinPolarized||optimize||esp||solvent||
    model.atoms.filter(a=>Object.hasOwn(coordinateMetals,a[0])).length>1))throw Error(orbitalError('scope'));
  const j={...(model.imported?{coordinates:true}:{}),atoms:model.atoms.map(([el],i)=>({el,xyz:c.xyz[i].slice()})),charge,solvent,
    ...(unpaired?{unpaired}:{}),...(optimize?{optimize}:{}),...(spinPolarized?{spinPolarized}:{}),...(esp?{esp}:{})};
  const n=electronCount(j),dim=j.atoms.reduce((v,a)=>v+(a.el==='H'?1:atomicNumber(a.el)<=9?4:10),0);
  if(!Number.isSafeInteger(n)||n<Math.max(1,unpaired)||(n-unpaired)%2!==0||
     spinPolarized&&n===unpaired||dim>1000||(n+unpaired)/2>=dim)throw Error(orbitalError('scope'));
  return j;
}

const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
export function checkedOrbitals(r,job){
  if(r?.error)throw Error(orbitalError(r.error));
  const fail=()=>{throw Error(orbitalError('result'));};
  if(!r||r.engine!==(job.spinPolarized?spinEngine:'GFN2-xTB 6.8.0')||
    r.engineDigest!==engineDigest||r.temperature!==300||!Number.isFinite(r.energy)||
    (r.unpaired??0)!==(job.unpaired??0)||!!r.beta!==!!job.spinPolarized||
    !!r.optimized!==!!job.optimize||!!r.esp!==!!job.esp||
    r.solvent!==job.solvent||!vector(r.dipole,3)||!vector(r.charges,job.atoms.length)||
    Math.abs(r.charges.reduce((s,x)=>s+x,0)-job.charge)>1e-4||
    !Array.isArray(r.shells)||!r.shells.length||r.shells.length>1000)fail();
  if(!validProperties(r,job.atoms.length,r.optimized&&!r.unpaired&&!r.fractional&&!r.beta,!r.beta))fail();
  if(r.optimized?(!Array.isArray(r.xyz)||r.xyz.length!==job.atoms.length||!geometry(r.xyz)):r.xyz!=null)fail();
  if(r.esp&&(!Array.isArray(r.esp)||!r.esp.length||r.esp.length>32000||r.esp.some(p=>!vector(p,4))))fail();
  let n=0,rank=0,atom=-1;
  for(const s of r.shells){
    if(!s||!Number.isInteger(s.atom)||s.atom<atom||s.atom>atom+1||!job.atoms[s.atom]||!['s','p','d'].includes(s.kind)||
      !Array.isArray(s.terms)||!s.terms.length||s.terms.length>12||s.terms.some(t=>!vector(t,2)||t[0]<=0||t[0]>1e5||Math.abs(t[1])>1e5))fail();
    atom=s.atom;n+={s:1,p:3,d:6}[s.kind];rank+={s:1,p:3,d:5}[s.kind];
  }
  if(atom!==job.atoms.length-1||n>1000)fail();
  const count=electronCount(job),u=job.unpaired||0;
  for(const [i,b] of (r.beta?[r,r.beta]:[r]).entries()){
    const electrons=r.beta?(count+(i?-u:u))/2:count,limit=r.beta?1:2;
    if(!Number.isInteger(electrons)||b.homo!==(count+(i?-u:u))/2-1||b.homo<0||b.homo+1>=rank||
      !Number.isInteger(b.start)||b.start<0||b.homo<b.start||!Number.isFinite(b.gap)||b.gap<0||
      !vector(b.levels,rank)||!vector(b.occupation,rank)||b.levels.some((x,k)=>k&&x<b.levels[k-1]-1e-5)||
      b.occupation.some((x,k)=>x< -1e-6||x>limit+1e-6||k&&x>b.occupation[k-1]+1e-5)||
      Math.abs(b.occupation.reduce((a,v)=>a+v,0)-electrons)>1e-4||
      !!b.fractional!==b.occupation.some(x=>Math.abs(x-Math.round(x))>1e-5)||
      !b.fractional&&b.occupation.some((x,k)=>Math.abs(x-(+(k<=b.homo)+ +(!r.beta&&k<=b.homo-u)))>1e-5)||
      Math.abs(b.levels[b.homo+1]-b.levels[b.homo]-b.gap)>.00011||
      !Array.isArray(b.mos)||b.mos.length>12||b.start+b.mos.length<=b.homo+1||b.start+b.mos.length>rank||
      b.core!==undefined&&(!Array.isArray(b.core)||b.core.length!==b.start||rank>128)||
      [...(b.core||[]),...b.mos].some(c=>!vector(c,n)||!c.some(x=>Math.abs(x)>1e-12)))fail();
  }
  return r;
}

export function channelData(r,spin='α'){
  if(!r.beta)return r;
  const band=spin==='β'?r.beta:r;
  return {...r,...band,core:band.core,fractional:!!band.fractional,channel:spin};
}
export function computedData(model,conf,r,job){
  const source=model.method,initial=model.conformers[conf].xyz;
  if(r.optimized){
    const conformers=model.conformers.slice();
    // Never retain the input MOL block or its force-field energy as an
    // identifier for the optimized coordinates.
    conformers[conf]={xyz:r.xyz};
    model={...model,conformers};
  }
  const local={geometry:r.optimized?'opt':'sp',source,charges:r.charges,
    dipoleAU:r.dipole,temperature:r.temperature,unpaired:r.unpaired||0,
    occupation:r.occupation,levels:r.levels,engineDigest:r.engineDigest,
    ...(r.beta?{beta:{levels:r.beta.levels,occupation:r.beta.occupation}}:{}),
    ...(r.optimized?{initialXYZ:initial}:{}),
    ...(r.initialPoint?{initialPoint:r.initialPoint}:{}),...(r.wbo?{wbo:r.wbo}:{})};
  return {model,conf,job,initial,local,full:r,result:channelData({...r,local})};
}
export const provisionalGeometry=model=>!!(model?.candidate||model?.unassigned);
// A replay contains one set of coordinates. Its array index describes
// storage, not the position of that conformer in the original ensemble.
export function orbitalOrigin({model,conf,replayOrigin}){
  if(replayOrigin!==undefined)return replayOrigin; // null for legacy files
  return {kind:model.imported?'coordinates':'ETKDGv3',conformer:conf+1,
    count:model.conformers.length,unassigned:model.imported?null:model.unassigned};
}
export function orbitalTable(data){
  const {model,conf,result:r,full,job,initial}=data;
  const origin=orbitalOrigin(data);
  if(provisionalGeometry(model))throw Error(orbitalError('scope'));
  const root=full||r,charge=job?.charge??model.atoms.reduce((s,a)=>s+a[2],0);
  const rows=[['Method',root.engine],...(hasMetal(model)?[['Scope','Experimental single-centre metal, user-supplied geometry and state']]:[]),['Geometry',origin?.kind==='ETKDGv3'?'ETKDGv3 / '+model.method:model.method],
    ['Optimization',root.optimized?'GFN2-xTB normal (converged; frequencies not checked)':'none'],
    ...(model.sourceDigest?[['Source SHA-256',model.sourceDigest]]:[]),
    ['Conformer',origin?.conformer??'Unknown'],['Charge',charge],['Multiplicity',(root.unpaired||0)+1],['Electronic temperature (K)',root.temperature],
    ['Solvent',root.solvent?'ALPB '+root.solvent:'gas'],['Unassigned stereocentres',origin?origin.unassigned??'Not assessed':'Unknown'],
    ['Total (Eh)',root.energy],['Dipole (D)',(Math.hypot(...root.dipole)*2.54174647).toFixed(6)],
    ['Dipole (a.u.)',...root.dipole],['Engine SHA-256',root.engineDigest]];
  for(const band of root.beta?[channelData(root),channelData(root,'β')]:[root]){
    rows.push([],['Spin',band.channel||'shared'],[frontierTitle(band)+' (eV)',band.gap],
      ['MO','Level','Occupation','Energy (eV)'],...band.levels.map((x,i)=>[i+1,stateLabel(band.homo,i,band),band.occupation[i],x]));
  }
  rows.push(...propertyRows(root,model.atoms,root.energy,root.gap));
  const xyz=model.conformers[conf].xyz;
  rows.push([],['Atom','Element','Isotope','Charge (e)','X (Å)','Y (Å)','Z (Å)',...(root.optimized&&initial?['Input X (Å)','Input Y (Å)','Input Z (Å)']:[])],
    ...model.atoms.map((a,i)=>[i+1,a[0],a[1]||'',root.charges[i],...xyz[i],...(root.optimized&&initial?initial[i]:[])]));
  if(root.esp){rows.push([],['ESP VdW','X (bohr)','Y (bohr)','Z (bohr)','V (a.u.)']);for(const p of root.esp)rows.push(['',...p]);}
  return '\uFEFF'+rows.map(row=>row.join('\t')).join('\r\n')+'\r\n';
}
export function quantumInput(model,conf,ext,settings={}){
  const c=checkedModel(model).conformers[conf];
  if(!c||provisionalGeometry(model)&&!settings.candidate||model.atoms.some(a=>a[1])||!['gjf','inp'].includes(ext))throw Error(orbitalError('scope'));
  const charge=model.atoms.reduce((sum,a)=>sum+a[2],0);
  return exportDeck(model.atoms.map(([el],i)=>[el,...c.xyz[i]]),{charge,multiplicity:1,...settings,ext});
}
