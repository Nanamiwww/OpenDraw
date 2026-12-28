// Kept outside the editor. Closing the dialog or cancelling a costly query
// destroys this worker, along with the WASM heap and any untrusted pattern.
importScripts('../lib/RDKit_minimal.js');
const ready=initRDKitModule({locateFile:()=>new URL('../lib/RDKit_minimal.wasm',location.href).href});
const bits=Uint8Array.from({length:256},(_,n)=>n.toString(2).replace(/0/g,'').length);
const fp=m=>m.get_morgan_fp_as_uint8array('{"radius":2,"nBits":2048}');
function similarity(a,b){
  let intersection=0,union=0;
  for(let i=0;i<a.length;i++){
    intersection+=bits[a[i]&b[i]];
    union+=bits[a[i]|b[i]];
  }
  return union?intersection/union:0;
}
onmessage=async({data:{query,smiles,mode}})=>{
  let q;
  try{
    const R=await ready;
    if(query.length>512||!query||smiles.length>5000)throw Error();
    q=mode==='pattern'?R.get_qmol(query):R.get_mol(query);
    if(!q||!q.is_valid()||q.get_num_atoms()>200)throw Error();
    const compare=mode==='exact'?await import('./comparison-smiles.js'):null;
    const exact=compare&&compare.comparisonSmiles(q),probe=mode==='similar'&&fp(q);
    const result=[];
    let skipped=0;
    for(const [i,s] of smiles.entries()){
      // The index stores canonical keys. Only reparse legacy keys that
      // could contain a redundant directional H.
      if(compare&&!compare.explicitH(s)){if(exact===s)result.push([i,1]);continue;}
      let m;
      try{
        m=R.get_mol(s);
        if(!m){skipped++;continue;}
        if(compare){if(exact===compare.comparisonSmiles(m))result.push([i,1]);}
        else if(probe)result.push([i,similarity(probe,fp(m))]);
        else if(JSON.parse(m.get_substruct_match(q)).atoms?.length)result.push([i,1]);
      }catch{skipped++;}finally{m?.delete();}
    }
    if(probe)result.sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
    postMessage({result,skipped});
  }catch{postMessage({error:true});}
  finally{q?.delete();}
};
