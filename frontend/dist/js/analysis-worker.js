// Process one complete group at a time so a long query can be interrupted.
// Neither filenames nor record properties are sent to this worker.
let RD, api, query, model;
globalThis.onmessage = async e=>{
  const {mode,text,block}=e.data;
  if (mode) {
    try {
      importScripts('../lib/RDKit_minimal.js');
      const [rdk,lib]=await Promise.all([import('./rdkit.js'),import('./analysis-rdkit.js')]);
      await rdk.loadRDKit(new URL('../lib/',globalThis.location.href).href);
      RD=rdk.rdkit(); api=lib;
      if (!RD) throw Error();
      if (mode!=='compare') query=api.makeQuery(RD,mode,text);
      else model=await (await import('./aqueous.js')).loadAqueous();
      postMessage({status:query || mode==='compare'?'ok':'query'});
    } catch { postMessage({status:'engine'}); }
    return;
  }
  try { postMessage({data:api.compute(RD,block,query,model)}); }
  catch { postMessage({data:null}); }
};
