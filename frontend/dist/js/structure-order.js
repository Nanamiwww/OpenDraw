import { namingGroups } from './namer.js';

// Canvas numbers are presentation only. Pair rows across views by the exact
// atom set, even for isomers, and keep whole disconnected records together.
export const structureKey = ids => [...ids].sort((a,b)=>a-b).join(',');

export function structureOrder(doc,groups){
  const entries = groups.map(group=>{
    const atoms=group.frags.flat(),b=doc.atomBox(atoms);
    return {group,atoms,key:structureKey(atoms),x:(b.x1+b.x2)/2,y:(b.y1+b.y2)/2};
  }).sort((a,b)=>a.y-b.y || a.x-b.x || a.key.localeCompare(b.key,'en'));
  const ordered=[],tolerance=1.25*doc.style.bondLength;
  for(let i=0;i<entries.length;){
    let end=i+1;
    while(end<entries.length && entries[end].y-entries[i].y<=tolerance)end++;
    const row=entries.slice(i,end).sort((a,b)=>a.x-b.x);
    for(const r of row)ordered.push({...r,ordinal:ordered.length+1});
    i=end;
  }
  return ordered;
}

export function canvasStructures(doc,ids=null){
  // Build numbers once for the entire drawing, then restrict to the scope.
  // A selected atom stands for the complete compound including counterions.
  const groups=namingGroups(doc,doc.atoms.keys());
  const rows=structureOrder(doc,groups);
  if(!ids)return rows;
  const chosen=new Set(ids);
  return rows.filter(r=>r.atoms.some(id=>chosen.has(id)));
}

// Counts include explicitly labeled isotopes and charge in their own slots.
export function formulaDifference(current,reference){
  if(!current || !reference)return '';
  const keys=[...new Set([...Object.keys(current),...Object.keys(reference)])];
  const rank=k=>k==='C'?0:k==='H'?1:k==='charge'?3:2;
  keys.sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b,'en'));
  const delta=k=>(current[k]||0)-(reference[k]||0);
  const terms=keys.filter(k=>k!=='charge'&&delta(k)).map(k=>{
    const d=delta(k),el=k.replace(/^(\d+)(.+)$/,'[$1$2]');
    return (d>0?'+':'−')+el+(Math.abs(d)>1?Math.abs(d):'');
  });
  if(delta('charge'))terms.push('Δq '+(delta('charge')>0?'+':'−')+Math.abs(delta('charge')));
  return terms.join(' ')||'0';
}
