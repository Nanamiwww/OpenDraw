// A private, disposable job. No input filenames, storage or network API.
globalThis.onmessage=async({data})=>{
  try{
    importScripts('../lib/RDKit_minimal.js');
    const [rd,{Doc},{designLibrary}]=await Promise.all([import('./rdkit.js'),import('./model.js'),import('./enumeration.js')]);
    await rd.loadRDKit(new URL('../lib/',globalThis.location.href).href);
    if(!rd.rdkit())throw Error();
    const doc=Doc.fromJSON(data.seed);
    const model=await (await import('./aqueous.js')).loadAqueous();
    const result=designLibrary(doc,[...doc.atoms.keys()],{...data.options,model},progress=>postMessage({progress}));
    postMessage({result});
  }catch(e){postMessage({error:e?.message||'无法核对生成的结构，请检查连接位置和价态。'});}
};
