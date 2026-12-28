import {withMol} from './rdkit.js';
import {symbolOf} from './elements.js';
import {tr} from './locale-core.js';
import {inputStateReview} from './calculation-evidence.js';
import {stateCheck} from './calculation-data.js';
import {massNotice,oldMass} from './calculation-mass.js';
import {stereoSites,fitsStereo} from './conformer-data.js';

// RDKit periodic-table covalent radii, Å. A distance graph only screens
// connectivity. Bond orders, formal charges and the intended stereochemistry
// must come from the selected drawing, never from XYZ proximity.
const radii={H:.31,B:.84,C:.76,N:.71,O:.66,F:.57,Si:1.11,P:1.07,S:1.05,Cl:1.02,
  Ge:1.2,As:1.19,Se:1.2,Br:1.2,Sn:1.39,Te:1.38,I:1.39};
const mismatch=()=>{throw Error(tr('坐标与所选结构的元素、连接或构型不符。'));};
export function calculationTarget(index){
  if(!index||index.labels||index.uncertain||index.claims?.stereo||index.claims?.other||
     !index.smiles||index.smiles.includes('.'))return null;
  const expected=withMol(index.smiles,m=>({block:m.add_hs(),smiles:m.get_smiles(),tags:JSON.parse(m.get_stereo_tags())}));
  if(!expected?.block?.includes('V2000'))return null;
  // This RDKit build may leave the 2D placeholder for an H-H pair
  // non-finite. The imported 3D coordinates replace both placeholders.
  if(expected.smiles==='[H][H]'){
    const lines=expected.block.split('\n');
    for(const i of [4,5])lines[i]=(i-4).toFixed(4).padStart(10)+'    0.0000    0.0000'+lines[i].slice(30);
    expected.block=lines.join('\n');
  }
  const g=withMol(expected.block,m=>JSON.parse(m.get_json()),{removeHs:false});
  if(!g)return null;
  const mol=g.molecules[0],base=g.defaults;
  const atoms=mol.atoms.map(a=>[symbolOf(a.z??base.atom.z),a.isotope||0,a.chg||0]);
  const bonds=mol.bonds.map(b=>[...b.atoms,b.bo??base.bond.bo]);
  if(atoms.length<2||atoms.length>320||atoms.some(([el,iso])=>!radii[el]||iso)||
     bonds.length<atoms.length-1||bonds.some(b=>![1,2,3].includes(b[2])))return null;
  const charge=atoms.reduce((s,a)=>s+a[2],0);
  const centres=mol.atoms.map(a=>a.nRad??base.atom.nRad??0).filter(Boolean);
  if(Math.abs(charge)>16)return null;
  // A single pair of dots on one atom denotes a local triplet in the
  // drawing convention. Separate centres do not declare their coupling.
  // An ordinary drawing has a singlet *default*, not a measured spin.
  const multiplicity=!centres.length?1:centres.length===1&&centres[0]===1?2:
    centres.length===1&&centres[0]===2?3:null;
  return {...expected,atoms,bonds,charge,multiplicity,stereo:stereoSites(mol,expected.tags)};
}

export function needsStateReview(target,record){
  return !target||inputStateReview(record.analysis)||target.multiplicity==null||target.charge!==record.charge||
    target.multiplicity!==record.multiplicity;
}

export function assignedCalculation(target,record,confirmed=false){
  if(record.massReview||oldMass(record)||record.geometryLine)throw Error(massNotice());
  if(!target||record.archivedFrom||record.analysis?.candidate)mismatch();
  matchCoordinates(target,record);
  const review=needsStateReview(target,record)||record.local?.unpaired>0;
  if(record.local?.unpaired>0&&!confirmed)throw Error(tr('请确认所选结构的电荷和指定的开壳层自旋态。'));
  if(review&&!confirmed)throw Error(target.multiplicity==null?
    tr('多个自由基中心的总自旋未定，请在化合物档案中核对电荷和多重度。'):
    tr('电荷或多重度不同，请在化合物档案中导入并核对。'));
  const source=record.engine==='XYZ'?'input':record.engine==='Gaussian'||record.engine==='ORCA'?'log':'engine';
  const assignment={source,canvasCharge:target.charge,canvasMultiplicity:target.multiplicity};
  if(review||source==='input'){
    assignment.declaredCharge=record.charge;
    assignment.declaredMultiplicity=record.multiplicity;
  }
  return {...record,assignment};
}
const neighbours=(atoms,bonds)=>{
  const labels=atoms.map(a=>a[0]),adj=atoms.map(()=>new Set());
  for(const [a,b] of bonds){adj[a].add(b);adj[b].add(a);}
  return {labels,adj};
};
function distanceGraph(centres){
  const edges=[];
  for(let i=0;i<centres.length;i++)for(let j=0;j<i;j++){
    const a=centres[i],b=centres[j],sum=radii[a[0]]+radii[b[0]];
    const d=Math.hypot(a[1]-b[1],a[2]-b[2],a[3]-b[3]);
    if(!sum||d<.63*sum)mismatch();
    if(d<1.2*sum+.04)edges.push([i,j]);
  }
  return neighbours(centres,edges);
}
function domains(first,second){
  let layers=[first.labels,second.labels];
  for(let step=0;step<7;step++){
    const ids=new Map();
    layers=[first,second].map(({adj},j)=>adj.map((set,i)=>{
      const sig=layers[j][i]+'|'+[...set].map(v=>layers[j][v]).sort().join(',');
      if(!ids.has(sig))ids.set(sig,ids.size);
      return ids.get(sig);
    }));
  }
  const [a,b]=layers;
  if([...a].sort().join()!==[...b].sort().join())mismatch();
  return a.map(id=>b.flatMap((z,i)=>id===z?[i]:[]));
}

function checkStereo(target,xyz){
  // A toolkit may break a 90° tie in favour of E. Require the mapped
  // source geometry to resolve every declared site before reconstruction.
  if(!target.stereo.every(site=>fitsStereo(site,xyz)))return false;
  const lines=target.block.split('\n');
  lines[1]=lines[1].replace('2D','3D');
  const origin=xyz[0],rounded=[];
  for(const [i,point] of xyz.entries()){
    const fields=point.map((v,k)=>(v-origin[k]).toFixed(4).padStart(10));
    if(fields.some(v=>v.length!==10))return false;
    if(target.stereo.length)rounded.push(fields.map(Number));
    // Remove the 2D atom parity and the drawing's wedge directions.
    const old=lines[i+4];
    lines[i+4]=fields.join('')+old.slice(30,39)+'  0'+old.slice(42);
  }
  // Recheck the actual translated V2000 values and still require the
  // independent RDKit isomeric identity below, with all wedges removed.
  if(!target.stereo.every(site=>fitsStereo(site,rounded,0)))return false;
  for(let j=0;j<target.bonds.length;j++){
    const i=4+xyz.length+j;
    lines[i]=lines[i].slice(0,9)+'  0'+lines[i].slice(12);
  }
  return withMol(lines.join('\n'),m=>m.get_smiles(),{removeHs:true})===target.smiles;
}

export function matchCoordinates(target,record){
  if(record.massReview)throw Error(massNotice());
  if(!target||target.atoms.length!==record.centres.length)mismatch();
  const {centres,charge,multiplicity}=record;
  stateCheck(centres,charge,multiplicity);
  const a=neighbours(target.atoms,target.bonds),b=distanceGraph(centres);
  const candidates=domains(a,b),match=Array(a.labels.length).fill(-1),used=new Set();
  let trials=0;
  function solve(){
    if(used.size===match.length){
      if(++trials>80)mismatch();
      return checkStereo(target,match.map(i=>centres[i].slice(1)));
    }
    let at=-1,best=-Infinity;
    for(let i=0;i<match.length;i++){
      if(match[i]>=0)continue;
      const chosen=[...a.adj[i]].filter(j=>match[j]>=0).length;
      const score=chosen*5000+(a.labels[i]==='H'?0:1000)-candidates[i].length;
      if(score>best){best=score;at=i;}
    }
    const adjacent=[...a.adj[at]];
    for(const i of candidates[at]){
      if(used.has(i)||adjacent.some(j=>match[j]>=0&&!b.adj[i].has(match[j])))continue;
      if(++steps>40000)mismatch();
      match[at]=i;used.add(i);
      if(solve())return true;
      used.delete(i);match[at]=-1;
      // Ordinary terminal hydrogens on the same atom are interchangeable.
      if(a.labels[at]==='H'&&adjacent.length===1&&match[adjacent[0]]>=0)break;
    }
    return false;
  }
  let steps=0;
  if(!solve())mismatch();
  const atoms=centres.map(([el])=>[el,0,0]);
  const bonds=target.bonds.map(([i,j,v])=>[match[i],match[j],v]);
  return {atoms,bonds,method:record.engine,imported:true,unassigned:0,
    conformers:[{xyz:centres.map(a=>a.slice(1))}]};
}
