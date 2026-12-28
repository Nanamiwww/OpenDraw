// Only accept data returned for this calculation. Source and archive use
// the same zero-based centre ordering. Exports are explicitly one-based.
export function validProperties(obj,count,canCompare,canReadOrders){
  if(Object.hasOwn(obj,'initialPoint')){
    const p=obj.initialPoint;
    if(!canCompare||!p||typeof p!=='object'||Array.isArray(p)||
      Object.keys(p).length!==2||!Number.isFinite(p.energy)||Math.abs(p.energy)>1e6||
      !Number.isFinite(p.gap)||p.gap<0||p.gap>1e5)return false;
  }
  if(Object.hasOwn(obj,'wbo')){
    if(!canReadOrders||!Array.isArray(obj.wbo)||!obj.wbo.length||obj.wbo.length>4096||obj.wbo.length>count*(count-1)/2)return false;
    const seen=new Set();
    for(const pair of obj.wbo){
      if(!Array.isArray(pair)||pair.length!==3)return false;
      const [i,j,x]=pair,key=i*count+j;
      if(!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<=i||j>=count||!Number.isFinite(x)||Math.abs(x)>20||seen.has(key))return false;
      seen.add(key);
    }
  }
  return true;
}
export function propertyRows(source,atoms,energy,gap){
  const out=[];
  if(source.initialPoint){
    const p=source.initialPoint;
    out.push([],['GFN2-xTB geometry','Total energy (Eh)','HOMO-LUMO gap (eV)'],
      ['Initial single point',p.energy,p.gap],['Converged final single point',energy,gap],
      ['Final minus initial',energy-p.energy,gap-p.gap]);
  }
  if(source.wbo)out.push([],['Atom i','Element i','Atom j','Element j','Wiberg bond order (xTB, reported pairs)'],
    ...source.wbo.map(([i,j,x])=>[i+1,atoms[i][0],j+1,atoms[j][0],x]));
  return out;
}
