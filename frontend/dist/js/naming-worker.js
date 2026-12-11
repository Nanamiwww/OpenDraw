// Classic worker for the unchanged bundled RDKit UMD loader. ES modules
// are imported dynamically here. The external timer can terminate startup,
// CIP preparation and naming alike.
let engineReady = null, prepareReady = null;
const engine = () => engineReady ||= import('./naming.js').catch(error => { engineReady = null; throw error; });
const preparation = () => prepareReady ||= (async () => {
  importScripts('../lib/RDKit_minimal.js');
  const [rdk,namer,model,identity] = await Promise.all([import('./rdkit.js'),import('./namer.js'),import('./model.js'),import('./identity.js')]);
  await rdk.loadRDKit(new URL('../lib/',globalThis.location.href).href);
  return {namer,model,identity};
})().catch(error => { prepareReady = null; throw error; });
globalThis.onmessage = async (e) => {
  const {id,input,lang,snapshot,group,prepare,biochemical} = e.data || {};
  let res;
  try {
    const {nameStructure, namePreparedStructure} = await engine();
    if (prepare) {
      const {namer,model,identity} = await preparation(),doc=model.Doc.fromJSON(snapshot);
      const prepared=namer.namingInputGroup(doc,group,{biochemical});
      if (!prepared.input) res={ok:false,reason:prepared.reason,retry:!!prepared.retry};
      else if (biochemical) {
        const { biochemicalName } = await import('./naming-biochemical.js');
        res=biochemicalName(prepared);
      } else {
        res=namePreparedStructure(prepared,lang);
        if (res.ok) res.source=identity.nameSrc(doc,group.frags.flat());
      }
    } else res=nameStructure(input,lang);
  } catch {
    res={ok:false,reason:'命名组件运行失败，请重试',retry:true,error:true};
  }
  globalThis.postMessage({id,res});
};
