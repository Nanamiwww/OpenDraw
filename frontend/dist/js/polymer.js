// A structural repeat is distinct from its decorative bracket. Materialize a
// new finite chain only for linear HT connectivity with two independent caps.
import {tr} from './locale-core.js';
import {Doc} from './model.js';
import {analyze,composition,masses} from './chem.js';
import {compactFormula,displayFormula} from './stoichiometry.js';
import {inspectUnits,validRepeatLabel,validRepeatConnect,MAX_SRU} from './repeat-units.js';

export function unitComposition(doc,atoms){
  const scope=new Set(atoms);
  if(doc.repeatUnits.some(u=>u.atoms.length===scope.size&&u.atoms.every(i=>scope.has(i)))&&
    doc.repeatUnits.some(u=>u.atoms.length<scope.size&&u.atoms.every(i=>scope.has(i))))return null;
  const c=composition(doc,atoms,{repeat:true});
  if(!atoms.length||c.unknown.length||c.isoMissing.length||atoms.some(i=>analyze(doc).info.get(i)?.err))return null;
  const m=masses(c);
  return {formula:displayFormula(compactFormula(c)),mass:m.mw,exact:m.exact};
}
export function defineUnit(doc,atoms,label,connect,old=null){
  if(!validRepeatLabel(label)||!validRepeatConnect(connect))
    throw Error(tr('标注可用字母或正整数，如 n、m、12'));
  const unit={atoms:[...atoms],label,connect};
  const keep=doc.repeatUnits.filter(u=>u!==old);
  if(keep.length>=MAX_SRU)throw Error(tr('重复单元数量超出上限'));
  const nodes=inspectUnits(doc,[...keep,unit]),info=nodes.at(-1);
  if(nodes.some(n=>!n.valid&&n.unit.atoms.some(i=>info.members.has(i))))throw Error(tr('重复单元须相互独立或完整嵌套'));
  if(!info.valid)throw Error(tr('请选择相连的单元原子，在两端各留一条单键'));
  return unit;
}
function cap(doc,start,blocked){
  const ids=new Set([start]);
  for(const i of ids)for(const {atom} of doc.neighbors(i))if(!blocked.has(atom.id))ids.add(atom.id);
  return ids;
}
export function expandRepeat(doc,unit,count,old=null){
  if(!Number.isInteger(count)||count<1||count>128)throw Error(tr('链长应为 1 至 128 的整数'));
  const [info]=inspectUnits(doc,[unit]);
  if(!info.valid||unit.connect!=='HT')throw Error(tr('仅可展开首尾相接的线性重复单元'));
  const [a,b]=info.cross;
  const left=cap(doc,a.outside,info.members),right=cap(doc,b.outside,info.members);
  const all=new Set([...left,...right,...unit.atoms]);
  if(left.has(b.outside)||doc.repeatUnits.some(u=>u!==old&&u.atoms.some(i=>all.has(i))))
    throw Error(tr('仅可展开两端独立、含一个重复单元的链'));
  if(left.size+right.size+count*unit.atoms.length>1200)throw Error(tr('请缩短链长，将原子数控制在 1200 以内'));
  if([a,b].some(x=>x.b.stereo||x.b.ends?.length)||
      [...all].some(i=>{const atom=doc.atoms.get(i);return atom.mdlRelative||atom.chk&&!doc.checks.get(atom.chk)?.done||atom.perspective;})||
      [...doc.bonds.values()].some(b=>all.has(b.a)&&(b.order===9||b.ends?.length||b.stereo==='either'||b.stereo==='wavy')))
    throw Error(tr('请检查跨界键、立体分组和导入标记'));
  const get=i=>doc.atoms.get(i);
  const diff=(x,y)=>({x:get(x).x-get(y).x,y:get(x).y-get(y).y});
  const v=diff(a.inside,a.outside),w=diff(b.outside,b.inside),d=diff(b.inside,a.inside);
  const scale=(Math.hypot(v.x,v.y)+Math.hypot(w.x,w.y))/2;
  const norm=Math.hypot(v.x+w.x,v.y+w.y);
  const dx=d.x+(v.x+w.x)*scale/(norm||1),dy=d.y+(v.y+w.y)*scale/(norm||1);
  if(count>1&&(norm<scale*.45||Math.hypot(dx,dy)<scale*.75||scale<.1))
    throw Error(tr('请先将两端的跨界键朝链外排列'));
  const out=new Doc();
  out.style={...doc.style};
  const clone=(ids,k)=>{
    const map=new Map();
    for(const i of ids){
      const x=get(i);
      const atom=out.addAtom(x.x+k*dx,x.y+k*dy,{el:x.el,charge:x.charge,iso:x.iso,rad:x.rad});
      for(const key of ['hc','color','label','nick','lp','mdlChiral'])if(x[key]!=null)atom[key]=structuredClone(x[key]);
      map.set(i,atom.id);
    }
    for(const i of ids)for(const {bond} of doc.neighbors(i))if(bond.a===i&&map.has(bond.b)){
      const {order,stereo,dbl,color}=bond;
      out.addBond(map.get(bond.a),map.get(bond.b),{order,stereo,dbl,...(color?{color}:{})});
    }
    return map;
  };
  let end=clone(left,0).get(a.outside);
  for(let k=0;k<count;k++){
    const map=clone(info.members,k);
    out.addBond(end,map.get(a.inside));
    end=map.get(b.inside);
  }
  out.addBond(end,clone(right,count-1).get(b.outside));
  if([...analyze(out).info.values()].some(r=>r.err))throw Error(tr('展开后存在价态异常，请核对端基'));
  // An odd number of bonds in a straight zigzag reverses the phase
  // between successive copies. Lay out this special case in one pass.
  const ends=[...out.atoms.keys()].filter(i=>out.degree(i)===1);
  if(ends.length===2&&[...out.atoms.keys()].every(i=>out.degree(i)<=2)&&
     [...out.bonds.values()].every(b=>b.order===1&&!b.stereo)){
    const step=out.style.bondLength;
    let i=ends[0],prev=-1,k=0;
    while(i!=null){
      const p=out.atoms.get(i);
      p.x=k*step*Math.sqrt(3)/2;p.y=k%2?-step/2:0;
      [prev,i]=[i,out.neighbors(i).find(n=>n.atom.id!==prev)?.atom.id];
      k++;
    }
    out.touch();
  }
  // A large branch directed along the chain can make adjacent copies
  // coincide. Never auto-merge overlapped atoms or hand back a hidden knot.
  const points=[...out.atoms.values()];
  for(const [i,p] of points.entries())for(let k=0;k<i;k++)
    if(Math.hypot(points[k].x-p.x,points[k].y-p.y)<Math.min(out.style.bondLength,scale)*.32)
      throw Error(tr('展开后原子重叠，请调整支链方向'));
  return out;
}
