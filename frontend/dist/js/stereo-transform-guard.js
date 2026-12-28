// A layout transform can move just part of a tetrahedral centre or one
// end of an alkene. Swapping every selected wedge is only sufficient for
// a reflection of the whole local geometry. Check once at each end of
// the operation, never in the pointer-move loop.
import {tr} from './locale-core.js';
import {docToMolfile} from './io.js';
import {mappedDepictionIdentity} from './rdkit.js';
import {stereoSignature} from './stereo-signature.js';

function identity(doc,part){
  // Use the same front view, expanded labels and atom indices as the
  // chemistry export. The drawing signature separately covers labels,
  // relative groups and sites a reader cannot assign.
  const {molblock}=docToMolfile(doc,part.ids,{geometryInRecord:true,incidentBonds:part.bonds});
  return mappedDepictionIdentity(molblock);
}

export function captureStereoTransform(ed,{translation=false}={}){
  const doc=ed.doc,sel=ed.selectedAtomIds();
  // A translation of a complete structure cannot change its bonds.
  // Moving an individual atom on purpose is still a drawing operation.
  if(!sel.size||translation&&(sel.size<2||sel.size===doc.atoms.size))return null;
  try{
    const seen=new Set(),parts=[],checked=[];
    for(const id of sel){
      if(seen.has(id))continue;
      const ids=doc.fragmentOf(id),bonds=[];
      let sensitive=false,partial=false;
      for(const i of ids){
        seen.add(i);
        if(!sel.has(i))partial=true;
        for(const bid of doc.bondIdsOf(i)){
          const b=doc.bonds.get(bid);
          if(b.a!==i)continue;
          bonds.push(b);
          if(b.stereo==='wedge'||b.stereo==='hashw'||
            b.order===2&&b.stereo!=='either'&&doc.degree(b.a)>1&&doc.degree(b.b)>1)sensitive=true;
        }
      }
      if(!sensitive||translation&&!partial)continue;
      // Do not expand the neighbour pairs of an unbounded query centre.
      if(ids.some(i=>doc.degree(i)>16)){
        if(partial)return {doc,unverified:true};
        continue;
      }
      for(const b of bonds)checked.push(b);
      if(partial)parts.push({ids,bonds});
    }
    if(!checked.length)return null;
    // A whole component moves by a similarity with a known handedness.
    // Only cuts through components need a second molecular interpretation.
    const signature=stereoSignature(doc,checked);
    for(const part of parts){
      part.identity=identity(doc,part);
      if(!part.identity)return {doc,unverified:true};
    }
    return {doc,parts,checked,signature};
  }catch{return {doc,unverified:true};}
}

export function allowStereoTransform(ed,guard){
  if(!guard)return true;
  const doc=ed.doc;
  if(doc!==guard.doc)return false;
  let unknown=guard.unverified;
  if(!unknown){
    try{
      let same=stereoSignature(doc,guard.checked)===guard.signature;
      for(const part of guard.parts){
        const after=identity(doc,part);
        if(!after){unknown=true;break;}
        if(after!==part.identity)same=false;
      }
      if(!unknown&&same)return true;
    }catch{unknown=true;}
  }
  ed.preview=null;
  ed.history.cancel(true,true);
  ed.requestRender();
  ed.app.ui?.toast?.(unknown?tr('无法核对立体化学，未调整结构。'):tr('调整会造成重叠或改变立体化学，已恢复原位。'),'info');
  return false;
}
