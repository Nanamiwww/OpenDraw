// Linear, separate or strictly nested structural repeating units (SRU). Membership follows
// atom identities. Crossing bonds and bracket positions are derived from
// the live graph. No recognition by the position of a decorative bracket.
import {tr} from './locale-core.js';

export const MAX_SRU=256;
export const validRepeatLabel=s=>typeof s==='string'&&/^(?:[A-Za-z][A-Za-z0-9_+-]{0,11}|[1-9]\d{0,5})$/.test(s);
export const validRepeatConnect=c=>['HT','HH','EU'].includes(c);
const invalid=()=>new Error(tr('重复单元的成员、标注或连接方式无效'));
// Membership is a forest. Only a strict, completely contained subunit
// can add another level. Crossing membership, duplicates and excessive
// depth are not representable as nested polymer brackets.
export function repeatTree(units){
  const owner=new Map(),nodes=units.map((unit,index)=>({unit,index,members:new Set(unit.atoms),
    valid:true,parent:null,depth:0,height:0,children:[],cross:[]}));
  const ordered=[...nodes].sort((a,b)=>b.members.size-a.members.size);
  for(const n of ordered){
    const parent=owner.get(n.unit.atoms[0]);
    if(!n.members.size||n.members.size!==n.unit.atoms.length)n.valid=false;
    if(parent){
      n.parent=parent;n.depth=parent.depth+1;
      parent.children.push(n);
      if(!parent.valid||n.members.size===parent.members.size||n.depth>=8)n.valid=parent.valid=false;
    }
    for(const i of n.members){
      const previous=owner.get(i);
      if(previous!==parent){
        n.valid=false;
        if(previous)previous.valid=false;
        if(parent)parent.valid=false;
      }
      owner.set(i,n);
    }
  }
  for(const n of ordered.reverse())if(n.parent)n.parent.height=Math.max(n.parent.height,n.height+1);
  return nodes;
}
export function readRepeatUnits(rows,atoms,map){
  if(rows==null)return [];
  if(!Array.isArray(rows)||rows.length>MAX_SRU)throw invalid();
  let total=0;
  const units=rows.map(r=>{
    if(!r||!Array.isArray(r.atoms)||!r.atoms.length||r.atoms.length>atoms.size||(total+=r.atoms.length)>8*atoms.size||
       !validRepeatLabel(r.label)||!validRepeatConnect(r.connect))throw invalid();
    const ids=r.atoms.map(i=>map?map.get(i):i);
    for(const i of ids)if(!Number.isSafeInteger(i)||!atoms.has(i))throw invalid();
    if(r.shape!==undefined&&!['square','round','curly'].includes(r.shape))throw invalid();
    if(r.sourceMode!==undefined&&!['alt','homo'].includes(r.sourceMode))throw invalid();
    if(r.multiple!==undefined&&(r.multiple!==true||!/^[1-9]\d{0,5}$/.test(r.label)||r.connect!=='EU'||r.sourceMode))throw invalid();
    return {atoms:ids,label:r.label,connect:r.connect,...(r.shape?{shape:r.shape}:{}),
      ...(r.sourceMode?{sourceMode:r.sourceMode}:{}),...(r.multiple?{multiple:true}:{})};
  });
  if(repeatTree(units).some(n=>!n.valid))throw invalid();
  return units;
}
// Removing or merging the last atom separating two shells leaves no
// distinct outer unit. Keep the inner label and never serialize duplicates.
export function afterAtomEdit(units,src,dst=null){
  const seen=new Set();
  const keep=new Set();
  for(const u of [...units].sort((a,b)=>a.atoms.length-b.atoms.length)){
    const ids=[...new Set(u.atoms.map(i=>i===src?dst:i).filter(i=>i!=null))];
    const key=[...ids].sort((a,b)=>a-b).join(',');
    if(!key||seen.has(key))continue;
    seen.add(key);u.atoms=ids;keep.add(u);
  }
  return units.filter(u=>keep.has(u));
}
export function withRepeats(doc,ids){
  const units=doc.repeatUnits;
  if(!units?.length)return false;
  const sel=ids instanceof Set?ids:new Set(ids);
  return units.some(u=>u.atoms.some(i=>sel.has(i)));
}
export function repeatSelection(doc,keep){
  const rows=[];
  for(const unit of doc.repeatUnits||[]){
    if(!unit.atoms.some(i=>keep.has(i)))continue;
    if(!unit.atoms.every(i=>keep.has(i))||unit.atoms.some(i=>doc.neighbors(i).some(n=>!keep.has(n.atom.id))))
      throw new Error(tr('请同时选中重复单元和两端的连接原子'));
    rows.push({...unit,atoms:[...unit.atoms]});
  }
  return rows;
}
export function inspectUnits(graph,units=graph.repeatUnits){
  if(!units?.length)return [];
  const nodes=repeatTree(units),adj=new Map();
  for(const [id,b] of graph.bonds.entries()){
    for(const [inside,outside] of [[b.a,b.b],[b.b,b.a]]){
      if(!adj.has(inside))adj.set(inside,[]);
      adj.get(inside).push({id,b,inside,outside});
    }
  }
  for(const n of nodes){
    for(const i of n.members){
      if(!graph.atoms.get?.(i)&&!(Array.isArray(graph.atoms)&&graph.atoms[i]))n.valid=false;
      for(const e of adj.get(i)||[])if(!n.members.has(e.outside))n.cross.push(e);
    }
    n.cross.sort((a,b)=>a.id-b.id);
    if(!n.valid||n.cross.length!==2||n.cross.some(x=>x.b.order!==1)){
      n.valid=false;continue;
    }
    const connected=new Set([n.unit.atoms[0]]);
    for(const i of connected)for(const {outside:j} of adj.get(i)||[])if(n.members.has(j))connected.add(j);
    n.valid=connected.size===n.members.size;
  }
  // Two neighbouring SRUs share the same bond. Give each end its own
  // bracket and align the extents across a horizontal row of blocks.
  const top=nodes.filter(n=>n.valid&&!n.parent&&!n.children.length);
  if(top.length>1){
    const owner=new Map();
    for(const n of top)for(const i of n.members)owner.set(i,n);
    const rows=new Map();
    for(const n of top){
      if(rows.has(n))continue;
      const seen=new Set([n]),chain=[];
      for(const q of seen){
        rows.set(q,seen);chain.push(...q.unit.atoms);
        for(const e of q.cross){
          const peer=owner.get(e.outside);
          if(!peer)continue;
          e.adjacent=peer.unit.atoms;seen.add(peer);
        }
      }
      if(seen.size>1)for(const q of seen)q.row=chain;
    }
  }
  return nodes;
}
// A nested unit requires an explicit matching SPL/PARENT relation. Do
// not reinterpret a copolymer or a partially overlapping set as one.
export function recoverRepeats(mol,groups){
  const all=[...groups.values()],candidates=all.filter(g=>g.type==='SRU');
  if(!candidates.length||candidates.length>MAX_SRU||candidates.reduce((s,g)=>s+g.atoms.length,0)>8*mol.atoms.length)return;
  const other=all.filter(g=>g.type!=='SRU'&&!(g.type==='DAT'&&g.retained)),outside=new Set(other.flatMap(g=>g.atoms));
  const parents=new Set(other.map(g=>groups.get(g.parent)).filter(Boolean));
  const info=inspectUnits(mol,candidates),affected=new Set();
  const top=n=>{while(n.parent)n=n.parent;return n;};
  for(const n of info){
    const {unit:g,cross,valid}=n;
    const label=g.label||'n',connect=g.connect||'EU';
    if(!valid||parents.has(g)||g.unsupported||g.atoms.some(i=>outside.has(i))||
       (g.parent==null?!!n.parent:!n.parent||groups.get(g.parent)!==n.parent.unit)||
       !validRepeatLabel(label)||!validRepeatConnect(connect)||g.bonds.length!==2||
       cross.some(x=>!g.bonds.includes(x.id)))affected.add(top(n));
  }
  for(const n of info){
    if(affected.has(top(n)))continue;
    const g=n.unit;
    (mol.repeatUnits??=[]).push({atoms:[...g.atoms],label:g.label||'n',connect:g.connect||'EU'});
    g.retained=true;
  }
}
export function graphRepeats(doc,set,atoms,map){
  if(!doc.repeatUnits?.length)return {};
  const rows=[];
  const expanded=new Map();
  // io.buildGraph emits the expansion of each label contiguously. Only
  // the leading atom carries the document ID.
  let owner;
  for(const [idx,a] of atoms.entries()){
    if(a.docId!=null)owner=a.docId;
    if(!expanded.has(owner))expanded.set(owner,[]);
    expanded.get(owner).push(idx);
  }
  let incomplete=false;
  for(const unit of doc.repeatUnits){
    if(!unit.atoms.some(i=>set.has(i)))continue;
    if(!unit.atoms.every(i=>map.has(i))){incomplete=true;continue;}
    const indices=unit.atoms.flatMap(i=>expanded.get(i)||[map.get(i)]);
    rows.push({...unit,atoms:indices});
  }
  return {...(rows.length?{repeatUnits:rows}:{}),...(incomplete?{partialRepeat:true}:{})};
}
// Anchor the sides on the crossing bonds. Prefer vertical bars for nearly
// horizontal backbones. For tilted or bent backbones use a shared local
// coordinate system. Both bars span the full thickness of the member set.
export function repeatBox({unit,cross,valid,height=0,parent,row},get,bl){
  if(!valid||!get(cross[0].outside)||!get(cross[1].outside))return;
  const mid=({inside,outside,adjacent})=>{
    const a=get(inside),b=get(outside);
    const labelled=p=>!!(p.el!=='C'||p.label||p.iso||p.charge);
    let levels=0;
    for(let p=parent;p&&p.members.has(inside)&&!p.members.has(outside);p=p.parent)levels++;
    let f=Math.max(.18,.5+.105*(Number(labelled(a))-Number(labelled(b)))-levels*.12);
    if(!parent&&!height){
      const width=Math.abs(b.x-a.x),sign=Math.sign(b.x-a.x);
      const reach=(ids,p,s)=>ids.reduce((extent,id)=>{
        const v=get(id);
        return Math.max(extent,s*(v.x-p.x)+(labelled(v) ? .8 : .49)*bl);
      },.49*bl);
      if(width>bl*1.6&&Math.abs(b.y-a.y)<width*.35){
        const need=reach(unit.atoms,a,sign);
        if(adjacent){
          const free=width-need-reach(adjacent,b,-sign);
          f=free>0?(need+.1*free)/width:.29;
        }else f=Math.max(f,Math.min(.77,need/width));
      }else if(adjacent)f=Math.max(.22,Math.min(.36,f-.21));
    }
    return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
  };
  let [l,r]=cross;
  const a=mid(l),b=mid(r);
  let dx=b.x-a.x,dy=b.y-a.y;
  if(dx<0||(!dx&&dy<0)){[l,r]=[r,l];dx=-dx;dy=-dy;}
  const len=Math.hypot(dx,dy);
  if(len<bl*.05)return;
  const t=Math.abs(dy)<dx*.28?0:Math.atan2(dy,dx),u=Math.cos(t),v=Math.sin(t);
  const x=p=>u*p.x+v*p.y,y=p=>-v*p.x+u*p.y;
  const p=x(mid(l)),q=x(mid(r));
  let lo=Math.min(y(a),y(b)),hi=Math.max(y(a),y(b));
  const aligned=row&&!t&&row.every(id=>Math.abs(get(id).y-a.y)<bl*6);
  for(const id of aligned?row:unit.atoms){
    const z=get(id);lo=Math.min(lo,y(z));hi=Math.max(hi,y(z));
  }
  const margin=(.62+.39*height)*bl;
  lo-=margin;hi+=margin;
  const pt=(i,j)=>({x:i*u-j*v,y:i*v+j*u});
  return {x:(a.x+b.x)*.5-v*((hi+lo-y(a)-y(b))*.5),
    y:(a.y+b.y)*.5+u*((hi+lo-y(a)-y(b))*.5),
    width:q-p,height:hi-lo,angle:t*180/Math.PI,
    bars:[[pt(p,lo),pt(p,hi),l],[pt(q,lo),pt(q,hi),r]]};
}
