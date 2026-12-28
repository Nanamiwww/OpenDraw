// One disposable worker per desk. Only drawing fragments are sent here.
let ready;
async function prepare(){
  importScripts('../lib/RDKit_minimal.js');
  const [rd,{Doc},data,{seriesProducts},{recordStates},aq]=await Promise.all([
    import('./rdkit.js'),import('./model.js'),import('./series-data.js'),import('./substituents.js'),
    import('./compound-records.js'),import('./aqueous.js')]);
  await rd.loadRDKit(new URL('../lib/',globalThis.location.href).href);
  if(!rd.rdkit())throw Error();
  return {Doc,data,seriesProducts,recordStates,model:await aq.loadAqueous()};
}
globalThis.onmessage=async({data:{file,table,id,keys}})=>{
  try{
    const {Doc,data,seriesProducts,recordStates,model}=await (ready??=prepare());
    const doc=Doc.fromJSON(file);
    if(table!=null){
      const products=seriesProducts(doc,[...doc.atoms.keys()],table);
      data.checkSeriesSize(products);
      postMessage({id,draft:data.deskDraft(products,model)});
    }else{
      const byKey=new Map(recordStates(doc).map(r=>[r.key,r]));
      const rows=keys.map(k=>byKey.get(k));
      data.checkSeriesSize(rows);
      const result=rows.map(r=>data.moleculeData(doc,r,model));
      postMessage({id,result});
    }
  }catch(e){postMessage({id,error:e?.message||'计算失败，请重试。'});}
};
