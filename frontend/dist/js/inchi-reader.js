// Used only by the isolated InChI worker. A Molfile reconstructed from an
// InChI has no coordinates and can lack stereobonds. Read the 0D stereo
// descriptors too, then let the normal SMILES pipeline generate a drawing.
import { structureFromInchi, molfileFromInchi, inchikeyFromInchi } from '../lib/inchi/inchi-js.min.js';
import {standardInchi,standardKey} from './inchi-identity.js';
import { parseMolfile } from './molfile.js';
import { writeSmiles } from './smiles.js';
import { isElement } from './elements.js';

function requireValid(ok) {
  if (!ok) throw new Error('Unverified InChI');
}

function stereochemistry({atoms,bonds}, units) {
  const centers=new Map(), directions=new Map(), links=new Map();
  const edge=(from,to,order)=>{
    const index=bonds.findIndex(b=>b.order===order && ((b.a===from && b.b===to) || (b.b===from && b.a===to)));
    requireValid(index>=0);
    return [index,bonds[index].a===from ? 1 : -1];
  };
  // Prefer the heavy ligand for an alkene when InChI introduced a
  // separate H. Directional bonds then survive H removal in conjugated chains.
  const ligand=(end,sub)=>{
    if (atoms[sub].el==='H' && !atoms[sub].iso) {
      const other=bonds.find(b=>b.order===1 && (b.a===end||b.b===end) && atoms[b.a===end?b.b:b.a].el!=='H');
      if (other) return [other.a===end?other.b:other.a,-1];
    }
    return [sub,1];
  };
  const link=(a,b,ratio)=>{
    if (!links.has(a)) links.set(a,[]);
    links.get(a).push([b,ratio]);
  };
  for (const {centralAtom,neighbors,type,parity} of units) {
    const value=parity&7;
    requireValid(neighbors.length===4 && [1,2].includes(value) && neighbors.every(i=>atoms[i]));
    if (type===2) {
      requireValid(atoms[centralAtom] && !centers.has(centralAtom));
      centers.set(centralAtom,{neighbors,value});
    } else if (type===1) {
      const [a,b,c,d]=neighbors;
      // Mobile-H descriptors may cover alternate Kekulé forms. Use the
      // current double bonds only. Full InChI equality is required afterwards.
      if (bonds.some(k=>k.order===1 && ((k.a===b&&k.b===c)||(k.a===c&&k.b===b)))) continue;
      edge(b,c,2);
      const [u,x]=ligand(b,a),[v,y]=ligand(c,d);
      const [left,l]=edge(u,b,1),[right,r]=edge(c,v,1);
      const ratio=l*r*x*y*(value===2 ? 1 : -1);
      link(left,right,ratio);link(right,left,ratio);
    } else requireValid(false);
  }
  // A single bond can serve two adjacent alkene descriptors. Assign the
  // direction once and require all connected constraints to agree.
  for (const k of links.keys()) {
    if (directions.has(k)) continue;
    directions.set(k,1);
    const todo=[k];
    while(todo.length) {
      const i=todo.pop();
      for (const [j,ratio] of links.get(i)) {
        const dir=ratio*directions.get(i);
        if (directions.has(j)) requireValid(directions.get(j)===dir);
        else {directions.set(j,dir);todo.push(j);}
      }
    }
  }
  return {
    direction(k,from) {
      if (!directions.has(k)) return '';
      return directions.get(k)*(bonds[k].a===from?1:-1)>0 ? '/' : '\\';
    },
    atom(id,order) {
      const center=centers.get(id);
      if (!center) return '';
      if (order.length===3 && center.neighbors[0]===id) order.unshift(id);
      const permutation=order.map(k=>center.neighbors.indexOf(k));
      requireValid(permutation.length===4 && !permutation.includes(-1) && new Set(permutation).size===4);
      let parity=center.value;
      for (let i=0;i<4;i++) for(let j=i+1;j<4;j++) if(permutation[i]>permutation[j]) parity=3-parity;
      return parity===1?'@':'@@';
    }
  };
}

export async function readInchi(input) {
  requireValid(typeof input==='string' && input.length<=32768 && standardInchi(input));
  const source=await structureFromInchi(input);
  requireValid([0,1].includes(source.returnCode) && source.atoms.length>0 && source.atoms.length<=999);
  let isotopes;
  if (source.atoms.some(a=>a.isotopicMass)) {
    // The C API sometimes uses a mass offset from an element-specific
    // reference. Its MOL writer resolves the reference without rounding.
    const result=await molfileFromInchi(input);
    requireValid([0,1].includes(result.returnCode));
    isotopes=parseMolfile(result.molfile.split('$$$$')[0],{smilesDepiction:true}).atoms;
    requireValid(isotopes.length===source.atoms.length);
  }
  const atoms=source.atoms.map((a,i)=>{
    requireValid(isElement(a.element) && a.implicitH.length===4 && a.implicitH.every(n=>Number.isInteger(n)&&n>=0&&n<=8));
    const iso=a.isotopicMass ? isotopes[i].iso : 0;
    if (a.isotopicMass) requireValid(iso && isotopes[i].el===a.element);
    return {el:a.element,h:a.implicitH[0],charge:a.charge,rad:a.radical,iso};
  });
  const bonds=[];
  source.atoms.forEach((a,i)=>{
    for (const {to,type} of a.bonds) {
      requireValid(atoms[to] && to!==i && [1,2,3].includes(type));
      if (i<to) bonds.push({a:i,b:to,order:type});
    }
    for (let mass=1;mass<=3;mass++) for (let j=0;j<a.implicitH[mass];j++) {
      bonds.push({a:i,b:atoms.length,order:1});
      atoms.push({el:'H',iso:mass,h:0});
    }
  });
  requireValid(atoms.length<=1024);
  const graph={atoms,bonds};
  return writeSmiles(graph,stereochemistry(graph,source.stereo));
}

export async function readInchiIdentity(input) {
  // A Key generator alone can accept chemically invalid text. Decode and
  // validate the structure first. The main thread will redraw it with RDKit.
  const smiles=await readInchi(input);
  const {returnCode,inchikey}=await inchikeyFromInchi(input);
  requireValid(returnCode===0&&standardKey(inchikey));
  return {smiles,key:inchikey};
}
