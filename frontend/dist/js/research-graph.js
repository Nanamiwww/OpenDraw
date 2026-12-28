// A numbered view of a sanitised RDKit molecule. Retain the original MOL
// indices through hydrogen folding, and aromaticity instead of Kekulé choice.
import { docToMolfile } from './io.js';
import { rdkit, tooLarge } from './rdkit.js';
import { unreadableWedges } from './stereo-export.js';

export function moleculeGraph(mol) {
  const data=JSON.parse(mol.get_json()), raw=data.molecules[0], def=data.defaults;
  const ext=raw.extensions?.find(e=>e.name==='rdkitRepresentation')||{};
  const aromatic=new Set(ext.aromaticAtoms||[]), pi=new Set(ext.aromaticBonds||[]);
  const nodes=raw.atoms.map((atom,index)=>{
    const v={...def.atom,...atom};
    return {index,z:v.z,iso:v.isotope,q:v.chg,rad:v.nRad,h:v.impHs,hD:0,ar:+aromatic.has(index),
      stereo:v.stereo,cip:ext.cipCodes?.find(p=>p[0]===index)?.[1],rank:ext.cipRanks?.[index],
      rings:[],nb:[],all:[]};
  });
  const edges=raw.bonds.map((b,index)=>{
    const [u,v]=b.atoms,o=pi.has(index)?1.5:(b.bo??def.bond.bo);
    for (const [i,j] of [[u,v],[v,u]]) {
      const n=nodes[i],other=nodes[j];
      const edge={to:j,o,index};
      n.all.push(edge);
      if (other.z===1) {n.h++;if (other.iso>1) n.hD++;}
      else n.nb.push(edge);
    }
    return {u,v,o,index,stereo:b.stereo??'unspecified',stereoAtoms:b.stereoAtoms||[]};
  });
  const rings=ext.atomRings||[];
  rings.forEach((ring,i)=>ring.forEach(j=>nodes[j].rings.push(i)));
  for (const n of nodes) {
    n.minRing=n.rings.length?Math.min(...n.rings.map(i=>rings[i].length)):0;
    n.hyb=n.ar?4:n.nb.some(b=>b.o===3)||n.nb.filter(b=>b.o===2).length>1?1:n.nb.some(b=>b.o===2)?2:3;
  }
  if (!ext.cipRanks) symmetryRanks(nodes);
  return {nodes,edges,rings};
}

// RDKit leaves its atom ranks out where nothing can be a stereocentre. The
// same question, which atoms are alike, answered by their surroundings:
// classes are split until a further step outwards tells no more apart.
function symmetryRanks(nodes) {
  const classes=keys=>{const order=[...new Set(keys)].sort();return keys.map(k=>order.indexOf(k));};
  let rank=classes(nodes.map(n=>[n.z,n.iso,n.q,n.rad,n.h,n.ar,n.all.length].join())),count=new Set(rank).size;
  for (;;) {
    rank=classes(nodes.map((n,i)=>rank[i]+':'+n.all.map(b=>rank[b.to]+'/'+b.o).sort().join()));
    const next=new Set(rank).size;
    if (next===count) break;
    count=next;
  }
  nodes.forEach((n,i)=>{n.rank=rank[i];});
}

export function researchGraph(doc,ids,{geometryInRecord=false}={}) {
  const set=new Set(ids);
  if (!set.size || set.size>320) return null;
  let mol;
  try {
    const {graph,molblock}=docToMolfile(doc,set,{geometryInRecord,incidentBonds:doc.bondsWithin(set)});
    if (graph.warnings.length || graph.atoms.some(a=>a.cut || a.docId==null || a.unlocated || a.dummy) ||
        graph.bonds.some(b=>![1,2,3].includes(b.order)) || tooLarge(molblock)) return null;
    mol=rdkit()?.get_mol(molblock,JSON.stringify({removeHs:false}));
    if (!mol?.is_valid()) return null;
    const g=moleculeGraph(mol);
    g.nodes.forEach(n=>{n.id=graph.atoms[n.index]?.docId;});
    const lookup=new Map(graph.bonds.map(b=>[pair(b.a,b.b),b.docBond]));
    g.edges.forEach(b=>{b.id=lookup.get(pair(b.u,b.v));});
    g.block=molblock;
    // Retain the graph for mapping and RXN. A mapped text identifier
    // cannot reproduce contradictory wedges from the original drawing.
    if(unreadableWedges(graph,molblock)?.length)g.unreadableWedge=true;
    // Only for relative side tests in the 2D depiction. No geometric
    // feature is added to the learned environment model.
    g.plane=graph.atoms.map(a=>[a.x,a.y]);
    return g;
  } catch {return null;}
  finally {mol?.delete();}
}

export const pair=(a,b)=>a<b?a+'-'+b:b+'-'+a;
