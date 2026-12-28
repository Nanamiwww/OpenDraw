// Explicit, portable replay file. Never put paths, molecule names, document
// text, input decks or raw SD blocks in this format. Hashes check integrity
// and record correspondence, not the identity of the author.
import {tr} from './locale-core.js';
import {checkedModel,dot,cross} from './conformer-data.js';
import {makeJob,provisionalGeometry,checkedOrbitals,computedData,channelData,orbitalOrigin} from './orbital-data.js';
import {canSampleDensity} from './orbital-sampling.js';
import {groupTolerance,distinctVectors} from './quantum-spatial.js';
import {gridShape} from './orbital-field.js';
import {parseCentres} from './quantum-analysis.js';

export const maxReplayBytes=6*1024*1024;
const encoding='OpenDraw-MO';
const units='xyz:angstrom; levels,gap:eV; energy:Eh; dipole:ea0; charges:e; ESP:a0,a0,a0,Eh/e; exponents:a0^-2; psi:a0^-3/2';
const convention='0-based; xTB Molden; s; p:x,y,z; d:xx,yy,zz,xy,xz,yz; normalized Cartesian';
const sampling='OpenDraw 2301; MO:0.28 a0; fine:0.17 a0; adaptive padding; ESP:xTB vdW; joint:8 a0';
const isDigest=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const fail=()=>{throw Error(tr('轨道文件不完整或校验失败。'));};
function shape(x,keys,optional=''){
  const need=keys.split(' '),allow=new Set([...need,...optional.split(' ').filter(Boolean)]);
  if(!x||typeof x!=='object'||Array.isArray(x)||need.some(k=>!Object.hasOwn(x,k))||Object.keys(x).some(k=>!allow.has(k)))fail();
}
// JSON.stringify turns -0 into 0. Negative zeros from rounded xTB output
// are valid JSON numbers and are retained in the independent replay file.
function encode(value,depth=0){
  if(depth>14)fail();
  if(typeof value==='number'){
    if(!Number.isFinite(value))fail();
    return Object.is(value,-0)?'-0':String(value);
  }
  if(Array.isArray(value))return '['+value.map(v=>encode(v,depth+1)).join(',')+']';
  if(value&&typeof value==='object')return '{'+Object.keys(value).map(k=>JSON.stringify(k)+':'+encode(value[k],depth+1)).join(',')+'}';
  return JSON.stringify(value);
}
async function hash(value,exact=false){
  if(!globalThis.crypto?.subtle)fail();
  const bytes=new TextEncoder().encode(exact?encode(value):JSON.stringify(value));
  if(bytes.length>maxReplayBytes)fail();
  return digestOf(bytes);
}
async function digestOf(bytes){
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
// Stable over document serialization and independent of labels, assignment,
// display choices, free-form comments and the order of object properties.
// Bind archived results to the ordered input and the numerical field
// data. Keep the view and the filename out, so a changed camera, orbitals
// or slice can be saved again against the same original calculation.
export function replayDigest(data){
  const {model,full:r}=data,origin=orbitalOrigin(data);
  const coefficients=b=>[b.start,b.homo,b.gap,b.core??null,b.mos];
  return hash([units,convention,model.atoms,model.bonds,model.sourceDigest||'',
    r.shells.map(s=>[s.atom,s.kind,s.terms]),coefficients(r),r.beta?coefficients(r.beta):null,r.esp??null,
    ...(origin?[[origin.kind,origin.conformer,origin.count,origin.unassigned]]:[])],true);
}
export function recordKey(r){
  const p=r.local;
  if(!p?.levels||!p?.occupation||!p?.engineDigest||!isDigest(p.replayDigest))fail();
  return hash([r.engine,p.engineDigest,p.temperature,p.source,p.geometry,r.charge,r.multiplicity,r.solvent,
    p.initialXYZ,r.centres,r.energy,p.dipoleAU,p.charges,p.levels,p.occupation,p.beta?.levels,p.beta?.occupation,
    p.initialPoint?.energy,p.initialPoint?.gap,p.wbo,p.replayDigest]);
}
async function keyOf(data){
  const {job,full:r,model,conf,local}=data;
  return recordKey({engine:r.engine,charge:job.charge,multiplicity:(job.unpaired||0)+1,solvent:job.solvent,
    energy:r.energy,local:{...local,replayDigest:await replayDigest(data)},centres:model.atoms.map(([el],i)=>[el,...model.conformers[conf].xyz[i]])});
}
const enums={
  level:['0.002','0.005','0.010','0.015','0.020','0.030','0.040','0.050','0.080'],
  opacity:['100','85','70','50','30'],palette:['default','red','violet'],picture:['pair','left','right'],
  pixel:['960','1440','2048','2560'],field:['mo','atoms','valence','spin','esp'],spin:['α','β'],
};
const checks=['hyd','paint','labels','dipole','transparent','caption','fine'];
export function viewControls(controls,saved){
  const values={};
  for(const k of Object.keys(enums)){
    if(saved)controls[k].value=saved[k];
    values[k]=controls[k].value;
  }
  for(const k of checks){
    if(saved)controls[k].checked=saved[k];
    values[k]=controls[k].checked;
  }
  return values;
}
export function replayView(controls,panels,spatial){
  if(spatial.invalidLine!=null)throw Error(tr('请在轨道剖面中输入两个不同的原子序号。'));
  const {axis=2,step=.28,slice=null,line=null}=spatial;
  return {...viewControls(controls),camera:panels[0].viewer.camera(),orbitals:panels.map(p=>Number(p.menu.value)),
    lock:panels[0].layer.lockedLimit??null,section:{axis,step,slice,line,tolerance:groupTolerance}};
}
function checkedView(v,full,model){
  const n=model.atoms.length;
  shape(v,[...Object.keys(enums),...checks,'camera','orbitals','lock','section'].join(' '));
  if(Object.keys(enums).some(k=>!enums[k].includes(v[k]))||checks.some(k=>typeof v[k]!=='boolean'))fail();
  if(!full.beta&&v.spin==='β'||v.field==='esp'&&!full.esp||v.field==='spin'&&!full.beta||
    ['valence','spin'].includes(v.field)&&!canSampleDensity(full))fail();
  const b=channelData(full,v.spin),o=v.orbitals;
  if(!Array.isArray(o)||o.length!==2||!o.every(Number.isInteger)||o[0]<b.start||o[0]>b.homo||
    o[1]<=b.homo||o[1]>=b.start+b.mos.length)fail();
  if(v.lock!==null&&(!Number.isFinite(v.lock)||v.lock<.000001||v.lock>1000))fail();
  shape(v.camera,'axes zoom');
  const {axes:a,zoom:z}=v.camera;
  if(!Number.isFinite(z)||z<.3||z>5||!Array.isArray(a)||a.length!==3||
    a.some(p=>!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||Math.abs(dot(p,p)-1)>1e-7)||
    Math.abs(dot(cross(a[0],a[1]),a[2])-1)>1e-7||
    a.some((p,i)=>a.slice(i+1).some(q=>Math.abs(dot(p,q))>1e-7)))fail();
  shape(v.section,'axis step slice line tolerance');
  const {axis,step,slice,line,tolerance}=v.section;
  if(tolerance!==groupTolerance||![0,1,2].includes(axis)||![.28,.2].includes(step)||
    slice!==null&&(!Number.isInteger(slice)||slice<0||slice>=gridShape(model,0,step,3000000,8).n[axis])||
    line!==null&&(typeof line!=='string'||line.length>12||parseCentres(line,n)?.length!==2))fail();
}
const band='levels occupation gap homo start mos';
function checkPayload(p,version){
  shape(p,'units convention sampling method atoms bonds initial charge sourceDigest full view recordSHA256'+(version===2?' origin':''));
  if(version===2){
    shape(p.origin,'kind conformer count unassigned');
    const {kind,conformer,count,unassigned}=p.origin;
    const generated=['MMFF94s','UFF'].includes(p.method);
    if(!Number.isSafeInteger(conformer)||!Number.isSafeInteger(count)||conformer<1||conformer>count||
      count>(generated?64:p.method==='SDF'?6:1)||kind!==(generated?'ETKDGv3':'coordinates')||
      unassigned!==(generated?0:null)||generated&&p.sourceDigest!=='')fail();
  }
  if(p.units!==units||p.convention!==convention||p.sampling!==sampling||!isDigest(p.recordSHA256)||
    !['XYZ','SDF','MMFF94s','UFF'].includes(p.method)||p.sourceDigest!==''&&!isDigest(p.sourceDigest))fail();
  const model=checkedModel({imported:true,method:p.method,atoms:p.atoms,bonds:p.bonds,unassigned:0,
    charge:p.charge,conformers:[{xyz:p.initial}],sourceDigest:p.sourceDigest});
  const seen=new Set();
  for(const a of p.atoms)if(a.length!==3||typeof a[0]!=='string'||a[1]<0||a[1]>400||Math.abs(a[2])>15)fail();
  for(const b of p.bonds){
    const id=Math.min(b[0],b[1])*600+Math.max(b[0],b[1]);
    if(b.length!==3||seen.has(id))fail();
    seen.add(id);
  }
  if(['MMFF94s','UFF'].includes(p.method)&&p.atoms.reduce((s,a)=>s+a[2],0)!==p.charge)fail();
  const r=p.full;
  shape(r,band+' engine engineDigest temperature solvent energy dipole charges shells',
    'unpaired optimized beta wbo esp xyz initialPoint core fractional');
  if(r.beta)shape(r.beta,band,'core fractional');
  if(Object.hasOwn(r,'beta')&&!r.beta||Object.hasOwn(r,'esp')&&!r.esp||Object.hasOwn(r,'xyz')&&!r.xyz||
    Object.hasOwn(r,'unpaired')&&!Number.isInteger(r.unpaired)||Object.hasOwn(r,'optimized')&&typeof r.optimized!=='boolean')fail();
  const job=makeJob(model,0,r.solvent,{charge:p.charge,confirmed:true,metalConfirmed:true,unpaired:r.unpaired??0,
    optimize:!!r.optimized,spinPolarized:!!r.beta,esp:!!r.esp});
  checkedOrbitals(r,job);
  for(const shell of r.shells)shape(shell,'atom kind terms');
  for(const b of r.beta?[r,r.beta]:[r]){
    if(!distinctVectors([...(b.core||[]),...b.mos]))fail();
    if(Object.hasOwn(b,'fractional')&&typeof b.fractional!=='boolean'||b.levels.some(x=>Math.abs(x)>1e5)||
      [...(b.core||[]),...b.mos].some(v=>v.some(x=>Math.abs(x)>1e5)))fail();
  }
  if(Math.abs(r.energy)>1e6||r.dipole.some(x=>Math.abs(x)>1e5)||r.charges.some(x=>Math.abs(x)>100)||
    r.esp?.some(row=>row.some(x=>Math.abs(x)>1e4)))fail();
  const data=computedData(model,0,r,job);
  // Provenance can inform the report, never the permission to recalculate.
  data.replayOrigin=version===2?p.origin:null;
  checkedView(p.view,r,data.model);
  return {model,data,view:p.view};
}
export async function writeReplay(data,view){
  const {full,model,initial,job}=data;
  if(provisionalGeometry(model)||!initial||!full||!job||!data.local)fail();
  const origin=orbitalOrigin(data),version=origin?2:1;
  const payload={units,convention,sampling,method:model.method,atoms:model.atoms,bonds:model.bonds,initial,charge:job.charge,
    sourceDigest:model.sourceDigest||'',full,view,recordSHA256:await keyOf(data),...(origin?{origin}:{})};
  const restored=checkPayload(payload,version);
  if(payload.recordSHA256!==await keyOf(restored.data)||
    JSON.stringify(job.atoms)!==JSON.stringify(restored.data.job.atoms)||
    !!job.optimize!==!!full.optimized||!!job.spinPolarized!==!!full.beta||!!job.esp!==!!full.esp||
    (job.unpaired??0)!==(full.unpaired??0)||job.solvent!==full.solvent)fail();
  const text=encode({format:encoding,version,sha256:await hash(payload,true),payload});
  if(new TextEncoder().encode(text).length>=maxReplayBytes)fail();
  return text+'\n';
}
export async function readReplay(input,record=null){
  try{
    // Track the complete selected file separately from the checksum of
    // its payload. An optional UTF-8 BOM and trailing newline are bytes too.
    const str=typeof input==='string';
    if(str?input.length>maxReplayBytes:!(input instanceof Blob)||input.size>maxReplayBytes)fail();
    const raw=str?new TextEncoder().encode(input):new Uint8Array(await input.arrayBuffer());
    if(raw.length>maxReplayBytes)fail();
    const text=new TextDecoder('utf-8',{fatal:true}).decode(raw);
    const file=JSON.parse(text);
    shape(file,'format version sha256 payload');
    if(file.format!==encoding||![1,2].includes(file.version)||!isDigest(file.sha256)||text.trim()!==encode(file)||
      file.sha256!==await hash(file.payload,true))fail();
    const restored=checkPayload(file.payload,file.version);
    if(file.payload.recordSHA256!==await keyOf(restored.data))fail();
    restored.data.replay={sha256:await digestOf(raw),payloadSHA256:file.sha256,recordSHA256:file.payload.recordSHA256};
    if(record&&(!isDigest(record.local?.replayDigest)||await recordKey(record)!==file.payload.recordSHA256))return null;
    return restored;
  }catch{fail();}
}
