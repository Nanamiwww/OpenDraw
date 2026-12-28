// Keep query parsing and file conversion isolated from the drawing engine.
globalThis.onmessage=async({data})=>{
  try{
    importScripts('../lib/RDKit_minimal.js');
    const [engine,api]=await Promise.all([import('./rdkit.js'),import('./mdl-query.js')]);
    await engine.loadRDKit(new URL('../lib/',globalThis.location.href).href);
    const rd=engine.rdkit();
    const value=data.read?api.queryRecords(rd,data.text):api.writeQueries(rd,data.queries);
    postMessage({value});
  }catch{postMessage({error:true});}
};
