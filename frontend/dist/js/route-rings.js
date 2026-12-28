// Vertical reference lines for *drawn* reaction schemes. This is a layout
// aid, independent of atom mapping, identifiers or a maximum common subgraph.
// We only translate the artwork. Never rotate, reflect or rescale a molecule.
const cache=new WeakMap();

// A pasted phenyl or naphthyl group may carry the other alternating
// pattern. Ignore that choice *in the registration key only*. Restrict
// this to neutral carbon networks built from edge-fused six-rings, with
// exactly one ring double bond per carbon and no exocyclic multiple bonds.
// This is deliberately independent of aromaticity/structure perception.
function hexagonPattern(doc,core,near){
  if(core.length<6||core.length%2)return false;
  for(const a of core){
    const ns=doc.neighbors(a.id),ring=near.get(a.id);
    if(a.el!=='C'||a.charge||a.lp||a.iso||a.mdlRelative||a.mdlChiral||
       ns.length>3||a.hc!=null&&a.hc!==3-ns.length)return false;
    let dbl=0;
    for(const {atom,bond} of ns){
      if(bond.stereo)return false;
      if(bond.order===2&&ring.has(atom.id))dbl++;
      else if(bond.order!==1)return false;
    }
    if(dbl!==1)return false;
  }
  if(core.length===6)return core.every(a=>near.get(a.id).size===2);

  // Walk at most six edges with degree at most three. Reject shorter
  // rings, bridges and isolated multiple-ring linkers. A polyhex with k
  // independent cycles should have k distinct elementary six-rings.
  const covered=new Set(),path=new Set();
  let edges=0,sixes=0;
  const key=(i,j)=>i<j?i+':'+j:j+':'+i;
  function visit(first,prev,current){
    path.add(current);
    for(const next of near.get(current)){
      if(next===prev||next<first)continue;
      if(next===first){
        if(path.size<6)return false;
        sixes++;
        let i=current;
        for(const j of path){covered.add(key(i,j));i=j;}
      }else if(path.size<6&&!path.has(next)&&!visit(first,current,next))return false;
    }
    path.delete(current);
    return true;
  }
  for(const {id} of core){
    edges+=near.get(id).size/2;
    if(!visit(id,null,id))return false;
  }
  return sixes===2*(edges-core.length+1)&&covered.size===edges;
}

function describe(doc,u,bl){
  const ids=u.atoms||u.ids;
  if(!ids||u.closed||u.words||ids.length<3||ids.length>512)return null;
  const keep=new Set(ids),atoms=[...keep].map(id=>doc.atoms.get(id));
  if(keep.size!==atoms.length||atoms.some(a=>!a||a.tilt||a.cdElements))return null;
  const near=new Map();
  for(const a of atoms){
    const ns=doc.neighbors(a.id);
    if(ns.length>12||ns.some(n=>!keep.has(n.atom.id)||n.bond.order>3))return null;
    near.set(a.id,new Set(ns.map(n=>n.atom.id)));
  }
  // Omit disconnected units such as salts, multi-structure groups and
  // charge-balancing ions. An arrow can still have several participants.
  const seen=new Set([atoms[0].id]);
  for(const i of seen)for(const id of near.get(i))seen.add(id);
  if(seen.size!==keep.size)return null;

  // Remove terminal branches to get the rings and their connecting paths.
  const trim=new Set(atoms.filter(a=>near.get(a.id).size<2).map(a=>a.id));
  for(const i of trim){
    keep.delete(i);
    for(const id of near.get(i)){
      const nb=near.get(id);nb.delete(i);
      if(nb.size<2)trim.add(id);
    }
  }
  const core=atoms.filter(a=>keep.has(a.id));
  if(core.length<3||core.length*3<atoms.filter(a=>a.el!=='H').length||
    core.some(a=>a.label||a.rad))return null;
  const middle=k=>(Math.min(...core.map(a=>a[k]))+Math.max(...core.map(a=>a[k])))/2;
  const x=middle('x'),y=middle('y'),box=u.core||u.box;
  // Keep the arrow within the middle region of the participant. A long
  // unsymmetrical substituent can otherwise make the direction ambiguous.
  if(!box||Math.abs(y-(box.y1+box.y2)/2)>Math.min(bl*1.6,(box.y2-box.y1)*.34))return null;
  const places=new Map();
  for(const a of core){
    // The coordinates are in document points. Tolerate MOL file rounding,
    // not different bond lengths, orientations, or stretched rings.
    places.set(a.id,[Math.round((a.x-x)*20),Math.round((a.y-y)*20)]);
  }
  if(new Set([...places.values()].map(x=>x.join(','))).size!==core.length)return null;
  const nodes=core.map(a=>[...places.get(a.id),a.el,a.iso||0,a.charge||0]).sort();
  const hex=hexagonPattern(doc,core,near),edges=[];
  for(const a of core)for(const j of near.get(a.id))if(a.id<j){
    const b=doc.bondBetween(a.id,j);
    edges.push([[places.get(a.id),places.get(j)].sort(),hex?'hex':b.order,b.stereo||'']);
  }
  return {u,y,key:JSON.stringify([nodes,edges.sort()])};
}

// Use only an unambiguous correspondence across a particular arrow.
// Ties are common in coupling schemes with several aromatic reagents.
export function sharedRingAxes(source){
  if(!source)return new Map();
  if(cache.has(source))return cache.get(source);
  const {doc,bl}=source,result=new Map(),known=new Map();
  const index=units=>{
    const map=new Map();
    for(const u of units||[]){
      if(!known.has(u))known.set(u,describe(doc,u,bl));
      const hit=known.get(u);
      if(hit)map.set(hit.key,map.has(hit.key)?null:hit);
    }
    return map;
  };
  const match=(a,b)=>{
    for(const [key,left] of a){
      const right=b.get(key);
      if(!left||!right)continue;
      result.set(left.u,left.y);
      result.set(right.u,right.y);
    }
  };
  if(source.rows)match(index(source.rows[0].items),index(source.rows[2].items));
  else if(source.nodes&&source.edges){
    const maps=source.nodes.map(node=>index(node.units));
    for(const edge of source.edges)if(maps[edge.from]&&maps[edge.to])match(maps[edge.from],maps[edge.to]);
  }
  cache.set(source,result);
  return result;
}
