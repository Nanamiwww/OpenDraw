import { tr } from './locale-core.js';
import { Doc } from './model.js';
import { withMol } from './rdkit.js';
import { comparisonSmiles } from './comparison-smiles.js';
import { smilesToMol, identifiers, addMolToDoc, completeGraph } from './io.js';
import { analyze, composition, formulaText } from './chem.js';
import { cutSide } from './branch-edit.js';
import { spaceGrafts } from './graft-layout.js';
import { recordSolvate } from './solvate.js';
import { recordDeclaration } from './record-declarations.js';
import { recordPtGeometry } from './pt-geometry.js';
import { graphicAtoms } from './graphics.js';

export const fragments=Object.freeze({
  H:'', F:'F', Cl:'Cl', Br:'Br', I:'I', Me:'C', Et:'CC', nPr:'CCC', iPr:'C(C)C', tBu:'C(C)(C)C',
  CF3:'C(F)(F)F', OMe:'OC', OEt:'OCC', OCF3:'OC(F)(F)F', OH:'O', CN:'C#N', NO2:'[N+](=O)[O-]',
  NH2:'N', NMe2:'N(C)C', NPh2:'N(c1ccccc1)c1ccccc1', Ph:'c1ccccc1', Bn:'Cc1ccccc1',
  COOH:'C(=O)O', COOMe:'C(=O)OC', COOEt:'C(=O)OCC', CHO:'C=O', Ac:'C(=O)C', SO2Me:'S(=O)(=O)C',
  SMe:'SC', SH:'S', TMS:'[Si](C)(C)C', Boc:'C(=O)OC(C)(C)C', CCH:'C#C',
});
const fail=key=>{throw Error(tr(key));};
const marker=/^R(?:[1-9][0-9]{0,2})?$/;
const plain=b=>b.order===1&&!b.ends&&!b.stereo;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const canonical=(d,ids)=>{
  const result=identifiers(d,ids,{lite:true});
  return result?.rdkitOk&&completeGraph(result.graph)?result.smiles:'';
};

// Mark the single attachment with an isotope in a scratch graph. This
// distinguishes O-bound methoxy from C-bound hydroxymethyl and is never
// copied into a result. Stereo and disconnected fragments are rejected.
export function substituent(code){
  const name=String(code).trim();
  if(name==='H')return {name,hydrogen:true};
  const s=Object.hasOwn(fragments,name)?fragments[name]:name.startsWith('*')?name.slice(1):'';
  if(!s||s.length>96||/[\s.*@\\/:%]|^[=#+-]/.test(s))fail('请选择取代基，或输入以 * 开头的单连接 SMILES。');
  const mol=smilesToMol('[13CH3]'+s),doc=new Doc();
  if(!mol||mol.atoms.length>49||mol.atoms.length<2||mol.atoms[0].iso!==13||
     mol.atoms.slice(1).some(a=>a.label||a.rad||a.iso)||mol.bonds.some(b=>b.stereo||b.order>3))
    fail('仅支持具有一个普通单键连接点的取代基。');
  const ids=addMolToDoc(doc,mol,{record:false}).atoms;
  const anchor=doc.atoms.get(ids[0]),root=doc.atoms.get(ids[1]),bond=doc.bondBetween(anchor.id,root.id);
  if(!bond||!plain(bond)||doc.degree(anchor.id)!==1)fail('仅支持具有一个普通单键连接点的取代基。');
  const signature=canonical(doc,ids);
  if(!signature)fail('无法确定组成，请核对结构。');
  return {name,doc,ids:ids.slice(1),anchor,root,signature};
}

function matches(doc,site,pattern){
  if(site.atoms.length===1){
    const a=doc.atoms.get(site.start);
    if(marker.test(pattern.name))return a.label===pattern.name&&!a.nick;
    if(pattern.hydrogen)return a.el==='H'&&!a.label&&!a.iso&&!a.charge;
  }
  if(!pattern.signature||site.atoms.length>pattern.ids.length)return false;
  const root=doc.atoms.get(site.start);
  if(!root.label&&root.el!==pattern.root.el)return false;
  const cut=new Doc(),idx=new Map(),fixed=doc.atoms.get(site.pivot);
  cut.style=doc.style;
  const cap=cut.addAtom(fixed.x,fixed.y,{el:'C',iso:13});
  const kept=new Set(site.atoms);
  for(const id of kept){
    const a=doc.atoms.get(id);
    if(a.iso||a.rad||a.nick||a.tilt||a.mdlRelative||a.mdlChiral)return false;
    idx.set(id,cut.addAtom(a.x,a.y,{el:a.el,charge:a.charge,hc:a.hc,label:a.label}).id);
  }
  for(const id of kept)for(const e of doc.bondIdsOf(id)){
    const b=doc.bonds.get(e);
    if(b.a!==id||!kept.has(b.b))continue;
    if(b.order>3||b.stereo||b.ends)return false;
    cut.addBond(idx.get(b.a),idx.get(b.b),{order:b.order});
  }
  cut.addBond(cap.id,idx.get(site.start));
  try{return canonical(cut)===pattern.signature;}catch{return false;}
}

function permitted(doc,site){
  const set=new Set(site.atoms);
  for(const id of [site.pivot,...site.atoms]){
    const a=doc.atoms.get(id),record=doc.records.get(a.rec);
    if(a.tilt||a.grp||a.mdlRelative||a.chk&&!doc.checks.get(a.chk)?.done||
      recordSolvate(record)||recordDeclaration(record)||recordPtGeometry(record))return false;
  }
  for(const g of doc.graphics.values())if(graphicAtoms(g)?.some(id=>set.has(id)))return false;
  return true;
}
export function replacementSites(doc,entries,code){
  if(entries.reduce((n,r)=>n+r.atoms.length,0)>2000)fail('请缩小选区后重试。');
  const pattern=marker.test(code)?{name:code}:substituent(code),found=[];
  for(const entry of entries){
    if(entry.group.frags.length!==1)continue;
    const ids=new Set(entry.atoms);
    for(const id of ids){
      const root=doc.atoms.get(id);
      if(marker.test(code)&&root.label!==code || pattern.hydrogen&&root.el!=='H' ||
        pattern.root&&!root.label&&root.el!==pattern.root.el)continue;
      for(const {bond,atom} of doc.neighbors(id)){
        if(!plain(bond)||!ids.has(atom.id))continue;
        const site=cutSide(doc,bond,atom.id);
        if(site&&matches(doc,site,pattern)&&permitted(doc,site)){
          if(found.length>=96)fail('请缩小选区后重试。');
          found.push({...site,entry});
        }
      }
    }
  }
  return found;
}

function graft(doc,site,pattern){
  const anchor=doc.atoms.get(site.pivot),old=doc.atoms.get(site.start);
  if(!anchor||!old||!permitted(doc,site))fail('请核对连接位置、编组和结构声明。');
  const bl=doc.styleOf(old).bondLength;
  if(distance(anchor,old)<bl*.3)fail('请核对连接位置、编组和结构声明。');
  if(pattern.hydrogen){
    if(anchor.label||anchor.hc!=null||anchor.charge||!['C','N','O','S'].includes(anchor.el)||
       doc.neighbors(anchor.id).some(({bond})=>bond.stereo))fail('请核对连接位置、编组和结构声明。');
    for(const id of site.atoms)doc.removeAtom(id);
    return [];
  }
  const root=pattern.root,theta=Math.atan2(old.y-anchor.y,old.x-anchor.x)-Math.atan2(root.y-pattern.anchor.y,root.x-pattern.anchor.x);
  const scale=bl/distance(root,pattern.anchor),cs=Math.cos(theta)*scale,sn=Math.sin(theta)*scale;
  const index=new Map(),newIds=[];
  for(const id of site.atoms)if(id!==old.id)doc.removeAtom(id);
  for(const id of pattern.ids){
    const a=pattern.doc.atoms.get(id),x=a.x-root.x,y=a.y-root.y;
    const props={el:a.el,hc:a.hc??null,label:null,charge:a.charge||0,iso:0,rad:0};
    let q;
    if(id===root.id){
      q=old;
      for(const k of ['nick','cshow','lp','mdlChiral'])delete q[k];
      Object.assign(q,props);
    }else{
      q=doc.addAtom(old.x+x*cs-y*sn,old.y+x*sn+y*cs,props);
      for(const k of ['rec','sid','color'])if(old[k]!=null)q[k]=old[k];
    }
    index.set(id,q.id);newIds.push(q.id);
  }
  for(const b of pattern.doc.bonds.values())if(index.has(b.a)&&index.has(b.b)){
    const edge=doc.addBond(index.get(b.a),index.get(b.b),{order:b.order});
    if(old.sid)edge.sid=old.sid;
  }
  doc.touch();
  return newIds;
}

export function replaceSites(doc,sites,pattern,report={}){
  if(!sites.length)fail('请至少选择一个位置。');
  const targets=new Set();
  for(const site of sites)for(const id of site.atoms){
    if(targets.has(id))fail('所选位置相互重叠，请分别替换。');
    targets.add(id);
  }
  if(sites.some(site=>targets.has(site.pivot)))fail('所选位置相互重叠，请分别替换。');
  const joined=new Map();
  for(const site of sites){
    const current=cutSide(doc,doc.bonds.get(site.bond),site.pivot);
    if(!current||current.atoms.length!==site.atoms.length||current.atoms.some(id=>!site.atoms.includes(id)))
      fail('文档已变化，请重新打开');
    const ids=graft(doc,site,pattern||site.pattern);
    joined.set(site,ids);
  }
  const checked=new Set(),an=analyze(doc);
  for(const site of sites)if(!checked.has(site.pivot)){
    const ids=doc.fragmentOf(site.pivot);
    ids.forEach(id=>checked.add(id));
    if(ids.some(id=>an.info.get(id)?.err)||composition(doc,ids).unknown.length||!canonical(doc,ids))
      fail('无法核对生成的结构，请检查连接位置和价态。');
    if(!spaceGrafts(doc,ids,joined))report.crowded=true;
  }
  return joined;
}

export function rSites(doc,ids){
  const selected=new Set(ids);
  if(doc.repeatUnits?.some(u=>u.atoms.some(i=>selected.has(i))))fail('请先将重复单元展开为确定的链长');
  const sites=[];
  for(const id of ids){
    const a=doc.atoms.get(id);
    if(!marker.test(a.label)||a.nick)continue;
    const adjacent=doc.neighbors(id);
    if(adjacent.length!==1||!plain(adjacent[0].bond)||a.charge||a.iso||a.rad)fail('R 基须通过一根普通单键连接到母核。');
    const site=cutSide(doc,adjacent[0].bond,adjacent[0].atom.id);
    if(!site||!permitted(doc,site))fail('请核对连接位置、编组和结构声明。');
    sites.push({...site,label:a.label});
  }
  if(!sites.length||sites.length>12)fail('请在一个母核上用 R1、R2 等标出取代位置。');
  return sites;
}

export function seriesProducts(doc,ids,table){
  const fragment=doc.extract({atoms:ids,texts:[],arrows:[],graphics:[]});
  if(fragment.atoms.length>320||doc.fragments(ids).length!==1||fragment.checks.some(c=>!c.done))
    fail('请在一个母核上用 R1、R2 等标出取代位置。');
  const seed=Doc.fromJSON(fragment),sites=rSites(seed,ids);
  const cols=[...new Set(sites.map(s=>s.label))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  const lines=table.trim().split(/\r?\n/).filter(s=>s.trim()).map(l=>l.trim().split(/\s+/));
  if(lines.length&&cols.every((k,i)=>lines[0][i+1]===k))lines.shift();
  if(!lines.length||lines.length>64||lines.some(row=>row.length!==1+cols.length))
    fail('请输入 1–64 行，每行依次填写编号和各取代基。');
  const distinct=new Set(),cache=new Map(),outputs=[],seen=new Map();
  const marked=new Set(sites.flatMap(site=>site.atoms));
  const source={ids:[...ids],core:[...ids].filter(id=>!marked.has(id)),columns:cols};
  for(const [code,...values] of lines){
    if(!/^[\p{L}\p{N}][\p{L}\p{N}._′'()-]{0,31}$/u.test(code)||distinct.has(code))fail('化合物编号无效或重复。');
    distinct.add(code);
    const work=seed.clone();
    for(const a of work.atoms.values()){delete a.rec;delete a.grp;}
    work.records.clear();
    const plan=sites.map(site=>{
      const val=values[cols.indexOf(site.label)];
      if(!cache.has(val))cache.set(val,substituent(val));
      return {...site,pattern:cache.get(val)};
    });
    const layout={};
    replaceSites(work,plan,null,layout);
    const smiles=canonical(work);
    // Compare products as in chemicalIndex. Retain explicit H in the
    // drawing and in the attachment signature. Only the scratch key
    // removes redundant, unlabelled hydrogen atoms.
    const key=smiles&&withMol(smiles,comparisonSmiles,{removeHs:true});
    if(!key)fail('无法核对生成的结构，请检查连接位置和价态。');
    const duplicate=seen.get(key);
    if(!duplicate)seen.set(key,code);
    const atoms=[...work.atoms.keys()];
    const record=work.addRecord(code,[]);
    for(const a of work.atoms.values())a.rec=record.id;
    work.touch();
    outputs.push({doc:work,code,atoms,key,values,source,crowded:!!layout.crowded,formula:formulaText(composition(work,atoms)),duplicate,smiles});
  }
  return outputs;
}
