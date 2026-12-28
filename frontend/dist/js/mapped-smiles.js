import {rdkit} from './rdkit.js';

// Add atom maps only to a private V2000 copy. Opening mapped MOL as an
// ordinary editable molecule would silently discard atom correspondences.
export function mappedMol(block,numbers) {
  const lines=block.split(/\r?\n/);
  if(!/V2000\s*$/.test(lines[3]))return null;
  const n=Number(lines[3].slice(0,3));
  for(const [i,number] of numbers){
    if(!Number.isInteger(i)||!Number.isInteger(number)||i<0||i>=n||number<1||number>999)return null;
    const s=lines[i+4].padEnd(69,' ');
    lines[i+4]=s.slice(0,60)+String(number).padStart(3,' ')+s.slice(63);
  }
  return lines.join('\n');
}

export function mappedSmiles(block,numbers,verify=true) {
  const tagged=mappedMol(block,numbers);
  if(!tagged)return null;
  const rd=rdkit();
  let m,unmapped,ref;
  try {
    // Compare the same atom sets. The SMILES reader would otherwise
    // fold an explicitly drawn H that the CTfile reader has retained.
    const options='{"removeHs":false}';
    m=rd.get_mol(tagged,options);
    if(!m?.is_valid())return null;
    const smiles=m.get_smiles();
    const labels=[...smiles.matchAll(/:(\d+)\]/g)].map(v=>Number(v[1])).sort((a,b)=>a-b);
    const required=[...numbers.values()].sort((a,b)=>a-b);
    if(labels.length!==required.length||labels.some((v,i)=>v!==required[i]))return null;
    if(verify){
      ref=rd.get_mol(block,options);unmapped=rd.get_mol(smiles.replace(/:\d+\]/g,']'),options);
      if(!ref?.is_valid()||!unmapped?.is_valid()||ref.get_smiles()!==unmapped.get_smiles())return null;
    }
    return smiles;
  } catch {return null;}
  finally{m?.delete();unmapped?.delete();ref?.delete();}
}

export function reactionSmiles(groups,left,right) {
  const sides=[];
  for(const [role,lookup] of [['in',left],['agent',new Map()],['out',right]]) {
    const parts=[];
    for(const r of groups.filter(r=>r.role===role)){
      if(!r.graph||r.graph.unreadableWedge)return null;
      const n=new Map();
      for(const a of r.graph.nodes)if(lookup.has(a.id))n.set(a.index,lookup.get(a.id));
      const s=mappedSmiles(r.graph.block,n);
      if(!s)return null;
      parts.push(s);
    }
    if(!parts.length&&role!=='agent')return null;
    sides.push(parts.join('.'));
  }
  return sides.join('>');
}
