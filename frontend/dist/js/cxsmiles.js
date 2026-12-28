// Keep enhanced stereochemistry separate from plain SMILES. Coordinates,
// drawing wedges and arbitrary CX atom properties are not exported. The
// flags refer to canonical SMILES order, never to canvas or CTfile IDs.
import {tr} from './locale-core.js';
import {withMol} from './rdkit.js';
import {completeGraph,docToMolfile} from './io.js';
import {recordSolvate} from './solvate.js';
import {unreadableWedges,wedgeNote} from './stereo-export.js';

export function cxIdentity(m){
  const raw=m.get_cxsmiles();
  const [smi,info]=raw.split(' |');
  if(!info)return smi;
  if(!info.endsWith('|'))return null;
  const fields=info.slice(0,-1).replace(/^\([+\-0-9.,;eE]*\),?/,'').split(/,(?=[\w&^]+:)/);
  const kept=[];
  for(const part of fields){
    if(!part||/^w[DU]:\d+\.\d+(?:,\d+\.\d+)*$/.test(part))continue;
    if(!/^(?:(?:a|[&o]\d+|\^[1-7]):\d+(?:,\d+)*|C:\d+\.\d+(?:,\d+\.\d+)*)$/.test(part))return null;
    kept.push(part);
  }
  return smi+(kept.length?' |'+kept.join(',')+'|':'');
}

export function cxSmiles(doc,ids){
  const fail=()=>{throw new Error(tr('CXSMILES 无法保留此结构，请使用 V3000 或完整记录 SDF。'));};
  ids=[...ids];
  if(!ids.length||ids.some(i=>recordSolvate(doc.records.get(doc.atoms.get(i)?.rec))))fail();
  const {molblock,graph}=docToMolfile(doc,ids,{version:'V3000'});
  if(!completeGraph(graph))fail();
  if(unreadableWedges(graph,molblock)?.length)throw new Error(wedgeNote());
  const groups=new Map();
  for(let i=0;i<graph.atoms.length;i++){
    const g=graph.atoms[i].mdlRelative;
    if(g){
      if(!groups.has(g))groups.set(g,[]);
      groups.get(g).push(i);
    }
  }
  const signature=(kind,atoms)=>kind+':'+[...atoms].sort((a,b)=>a-b).join(',');
  const before=[...groups].map(([g,a])=>signature(g>0?'and':'or',a)).sort().join(';');
  const cx=withMol(molblock,m=>{
    const data=JSON.parse(m.get_json()).molecules[0];
    const after=(data.stereoGroups||[]).filter(g=>g.type!=='abs').map(g=>signature(g.type,g.atoms)).sort().join(';');
    if(before!==after)return null;
    return cxIdentity(m);
  },{removeHs:false});
  if(!cx||withMol(cx,cxIdentity,{removeHs:false})!==cx)fail();
  return cx;
}
