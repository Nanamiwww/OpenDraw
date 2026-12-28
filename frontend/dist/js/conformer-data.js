import { tr } from './locale-core.js';
import { isElement,symbolOf } from './elements.js';
import { withMol } from './rdkit.js';

export const sub=(p,q)=>p.map((x,i)=>x-q[i]);
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm=p=>{const n=Math.hypot(...p);return n>1e-9?p.map(k=>k/n):null;};
export function geometryValue(points) {
  const [a,b,c,d]=points;
  if(!a||!b)return '';
  if(!c)return Math.hypot(...sub(a,b)).toFixed(3)+' Å';
  const u=norm(sub(a,b)),v=norm(sub(c,b));
  if(!u||!v)return '—';
  if(!d)return (Math.acos(Math.max(-1,Math.min(1,dot(u,v))))*180/Math.PI).toFixed(1)+'°';
  const p=norm(cross(v,u)),q=norm(cross(v,sub(d,c)));
  return p&&q?(Math.atan2(dot(v,cross(p,q)),dot(p,q))*180/Math.PI).toFixed(1)+'°':'—';
}

export function conformerError(code){
  const msg={
    runtime:tr('未找到完整的三维组件。请将原版 OpenDraw-3D 文件夹放在程序旁。'),
    scope:tr('请选择一个含 2–160 个原子的常见有机分子。盐、自由基及金属配合物暂不支持。'),
    params:tr('此结构缺少适用的力场参数。'),
    stereo:tr('未能核实生成构象的立体信息，未采用结果。'),
    geometry:tr('未能生成可用构象，请检查成环与立体标记。'),
    optimize:tr('几何优化未收敛，未采用结果。'),
    busy:tr('已有三维计算在运行。'),
    timeout:tr('计算已超时或取消。'),
    engine:tr('三维计算未完成，请检查本机组件。'),
  };
  return Object.hasOwn(msg,code)?msg[code]:msg.engine;
}
export function checkedModel(data,expected=null){
  const fail=()=>{throw Error(conformerError('engine'));};
  if(!data||typeof data!=='object')fail();
  if(data.error)throw Error(conformerError(data.error));
  if(expected&&data.smiles!==expected)throw Error(conformerError('stereo'));
  const {atoms,bonds,conformers,unassigned}=data;
  if(!Array.isArray(atoms)||atoms.length<2||atoms.length>600||
    !Array.isArray(bonds)||bonds.length>1600||!Array.isArray(conformers)||!conformers.length||conformers.length>64||
    !Number.isSafeInteger(unassigned)||unassigned<0)fail();
  if(data.imported&&(unassigned||data.candidate)&&conformers.length!==1)throw Error(conformerError('stereo'));
  if(atoms.some(a=>!Array.isArray(a)||!isElement(a[0])||!Number.isInteger(a[1])||!Number.isInteger(a[2])))fail();
  if(bonds.some(b=>!Array.isArray(b)||!Number.isInteger(b[0])||!Number.isInteger(b[1])||!atoms[b[0]]||!atoms[b[1]]||
    b[0]===b[1]||![1,2,3].includes(b[2])))fail();
  for(const c of conformers){
    if(!Array.isArray(c?.xyz)||c.xyz.length!==atoms.length||c.xyz.some(p=>
      !Array.isArray(p)||p.length!==3||p.some(v=>!Number.isFinite(v)||Math.abs(v)>1e5)))fail();
    if(bonds.some(([i,j])=>Math.hypot(...sub(c.xyz[i],c.xyz[j]))<.1))fail();
    if(expected&&(!Number.isFinite(c.energy)||!unassigned&&(!c.block||!c.block.includes('M  END'))))fail();
  }
  return data;
}
export const hasNuclides=model=>!!model?.atoms.some(a=>a[1]);

const pair=(a,b)=>'b'+Math.min(a,b)+','+Math.max(a,b);

// RDKit's cw/ccw follows the sequence of incident bonds. Its cis/trans
// describes the two neighbours identified by stereoAtoms.
// Use the tagged sites, never a free choice of ligands or a CIP priority
// inferred from the order of atoms in an XYZ or log.
export function stereoSites(g,tags){
  const adj=g.atoms.map(()=>[]),ez=new Map(),tetra=new Set(),sites=[];
  for(const [a,b,label] of tags.CIP_bonds||[])if(/^\(?[EZ]\)?$/.test(label))ez.set(pair(a,b),null);
  for(const [i,label] of tags.CIP_atoms||[])if(/^\(?[RS]\)?$/i.test(label))tetra.add(i);
  for(const bond of g.bonds){
    const [a,b]=bond.atoms,key=pair(a,b);
    adj[a].push(b);adj[b].push(a);
    if(ez.has(key))ez.set(key,bond);
  }
  for(const [key,bond] of ez)sites.push({key,bond});
  for(const [i,{stereo}] of g.atoms.entries()){
    const sign=stereo==='ccw'?1:stereo==='cw'?-1:0;
    // If an assigned site lost its parity when H was made explicit, a
    // zero sign cannot pass the test even if reconstruction picks a side.
    if(sign||tetra.has(i))sites.push({key:'a'+i,centre:i,neighbours:adj[i],sign});
  }
  return sites;
}

// Rounding two positions to four V2000 decimals changes their difference
// vector by at most sqrt(3) * 0.0001 Å. Bound the resulting perturbation of
// each signed product. A zero projection or a tie cannot certify a side.
const length=p=>Math.hypot(...p);
export function fitsStereo({bond,centre,neighbours,sign},xyz,e=Math.sqrt(3)*1e-4){
  if(centre===undefined){
    if(bond?.stereoAtoms?.length!==2||!['cis','trans'].includes(bond.stereo))return false;
    const {atoms:[a,b],stereoAtoms:[i,j]}=bond;
    const axis=sub(xyz[b],xyz[a]),u=sub(xyz[i],xyz[a]),v=sub(xyz[j],xyz[b]);
    const p=cross(axis,u),q=cross(axis,v),n=length(axis);
    const dp=e*(n+length(u)+e),dq=e*(n+length(v)+e);
    return (bond.stereo==='cis'?1:-1)*dot(p,q)>dp*length(q)+dq*length(p)+dp*dq;
  }
  // A three-neighbour site has one signed volume. With four explicit
  // ligands the centre must be strictly inside all four oriented faces.
  if(neighbours.length!==3&&neighbours.length!==4)return false;
  const [a,b,c,d]=neighbours.map(i=>sub(xyz[i],xyz[centre]));
  function volume(u,v,w){
    const x=length(u),y=length(v),z=length(w);
    return sign*dot(cross(u,v),w)>e*(x*y+y*z+z*x+e*(x+y+z+e));
  }
  return volume(a,b,c)&&(!d||volume(b,a,d)&&volume(a,c,d)&&volume(c,b,d));
}

// A 3D reader can infer a definite configuration despite a source "either"
// flag, or omit the CIP entry entirely for a crossed double bond. Keep the
// original CTAB evidence as well as RDKit's unresolved assignments. Count a
// site once when both report it. Ordinary atoms without a CIP tag are fine.
function unresolvedStereo(block,g,tags){
  const sites=new Set(),atom=i=>sites.add('a'+i);
  const eitherEnds=new Set(),centres=new Set();
  for(const [i,label] of tags.CIP_atoms||[]){
    centres.add(i);
    if(label.includes('?'))atom(i);
  }
  for(const [a,b,label] of tags.CIP_bonds||[])if(label.includes('?'))sites.add(pair(a,b));
  for(const site of stereoSites(g,tags))if(!fitsStereo(site,g.conformers[0].coords))sites.add(site.key);
  for(const b of g.bonds){
    const key=pair(...b.atoms);
    if(b.stereo==='either')sites.add(key);
    if(b.bo===2&&sites.has(key))for(const i of b.atoms)eitherEnds.add(i);
  }
  // A wavy substituent bond can be how the file marks an adjacent
  // ambiguous E/Z bond. Don't invent a second site at that alkene end.
  const wavy=(i,j)=>{if(centres.has(i)||!eitherEnds.has(i)&&!eitherEnds.has(j))atom(i);};
  for(const group of g.stereoGroups||[])if(group.type!=='abs'){
    for(const i of group.atoms||[])atom(i);
    for(const i of group.bonds||[])sites.add(pair(...g.bonds[i].atoms));
  }
  // Read only the atom and bond tables, never titles or SD properties.
  // With removeHs:false their row order is the RDKit index order. V3000
  // record identifiers, on the other hand, need not be consecutive.
  const lines=block.split('\n');
  if(/V3000\s*$/i.test(lines[3])){
    let section='',a=0,b=0;
    const records=lines.slice(4).join('\n').replace(/-[ \t]*\nM  V30 /g,'').split('\n');
    for(const line of records){
      if(!line.startsWith('M  V30 '))continue;
      const row=line.slice(7);
      const boundary=/^\s*(BEGIN|END)\s+(\w+)/i.exec(row);
      if(boundary){section=boundary[1].toUpperCase()==='BEGIN'?boundary[2].toUpperCase():'';continue;}
      if(section==='ATOM'){
        // Atom CFG=2 is assigned parity. Only atom CFG=3 means either.
        if(/\sCFG\s*=\s*\+?0*3(?=\s|$)/i.test(row))atom(a);
        a++;
      }else if(section==='BOND'){
        if(/\sCFG\s*=\s*\+?0*2(?=\s|$)/i.test(row)){
          const [u,v]=g.bonds[b].atoms;
          if(g.bonds[b].bo===2)sites.add(pair(u,v));else wavy(u,v);
        }
        b++;
      }
    }
    if(a!==g.atoms.length||b!==g.bonds.length)throw Error(conformerError('stereo'));
  }else{
    for(let i=0;i<g.atoms.length;i++)if(Number(lines[4+i].slice(39,42))===3)atom(i);
    for(const [i,{atoms:[a,b]}] of g.bonds.entries()){
      const row=lines[4+g.atoms.length+i],order=Number(row.slice(6,9)),flag=Number(row.slice(9,12));
      if(order===1&&flag===4)wavy(a,b);
      if(order===2&&flag===3)sites.add(pair(a,b));
    }
  }
  return sites.size;
}

export function readCoordinateFile(text,{ensemble=false}={}){
  if(text.length>6*1024*1024)throw Error(tr('文件过大，请分批添加。'));
  const parts=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split(/^\$\$\$\$[ \t]*(?:\n|$)/m,66);
  const entries=parts.filter(s=>s.trim());
  if(!entries.length||entries.length>64||parts.length>=66)throw Error(tr('请提供含 1–64 条记录的三维 MOL 或 SDF 文件。'));
  if(ensemble&&entries.length>6)throw Error(tr('一次最多比较 6 个构象。'));
  let identity;
  return entries.map((raw,i)=>{
    const sections=raw.split(/^M  END[ \t]*$/m,3);
    const block=sections[0].trimEnd()+'\nM  END\n';
    const model=sections.length===2&&withMol(block,m=>{
      const json=JSON.parse(m.get_json()),base=json.defaults,o=json.molecules[0],c=o.conformers?.[0];
      if(c?.dim!==3||o.atoms.length>600||o.bonds.length>1600)return null;
      const atoms=o.atoms.map(a=>[symbolOf(a.z??base.atom.z),a.isotope||0,a.chg||0]);
      const bonds=o.bonds.map(b=>[...b.atoms,b.bo??base.bond.bo]);
      const missingHs=o.atoms.reduce((n,a)=>n+(a.impHs??base.atom.impHs??0),0);
      const unassigned=unresolvedStereo(block,o,JSON.parse(m.get_stereo_tags()));
      // Preserve order-specific tetrahedral and double-bond assignments as
      // well as RDKit's isomeric identity before collapsing data to XYZ.
      const stereo=ensemble&&entries.length>1?JSON.stringify([m.get_smiles(),
        o.atoms.map(a=>[a.stereo,a.nRad]),o.bonds.map(b=>[b.stereo,b.stereoAtoms])]):'';
      return {atoms,bonds,stereo,method:'MOL',name:String(o.name||'').slice(0,100),unassigned,missingHs,
        conformers:[{xyz:c.coords}],imported:true};
    },{removeHs:false});
    if(!model)throw Error(tr('第 {0} 条记录缺少可读取的三维坐标。',i+1));
    if(ensemble&&entries.length>1&&model.unassigned)
      throw Error(tr('第 {0} 条记录的立体构型未确定，请单独打开作为候选预览。',i+1));
    if(i===0)identity=model.stereo;
    else if(ensemble&&identity!==model.stereo)throw Error(tr('第 {0} 条记录的结构或立体构型不同，请分开计算。',i+1));
    delete model.stereo;
    return checkedModel(model);
  });
}
export function writeCoordinates(model,which,format){
  checkedModel(model);
  const c=model.conformers[which];
  if(!c||model.unassigned||model.candidate)throw Error(conformerError('stereo'));
  if(format==='sdf'){
    if(model.imported||!c.block)throw Error(conformerError('scope'));
    return [c.block.trimEnd(),'>  <OpenDraw_Method>','ETKDGv3 / '+model.method,
      '','>  <Energy_kcal_mol>',String(c.energy),'','$$$$',''].join('\n');
  }
  if(hasNuclides(model))throw Error(tr('XYZ 无法保留同位素标记。'));
  return [model.atoms.length,'OpenDraw | '+model.method+' | Angstrom'+(model.missingHs?' | Incomplete hydrogen coordinates':''),
    ...model.atoms.map(([el],i)=>el.padEnd(3)+' '+c.xyz[i].map(v=>v.toFixed(6).padStart(13)).join(' ')),''].join('\n');
}
