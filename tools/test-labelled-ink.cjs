// Generate the optional independent renderer set with tools/ink-examples.py.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.OD_TEST_INK;
const cases=root?JSON.parse(fs.readFileSync(path.join(root,'cases.json'))).map(o=>({...o,
  image:fs.readFileSync(path.join(root,o.name)).toString('base64')})):[];
const supported=["CC(=O)Oc1ccccc1C(=O)O","NC(=O)c1ccc(Cl)cc1Br","COc1ccncc1","CC(=O)Nc1ccc(O)cc1","CCO","CC(=O)O","O=Cc1ccc(CO)cc1","c1ccncc1","c1cccnc1Cl","c1ccccc1Br","Fc1ccccc1","OC(=O)c1ccccc1","CNC","CCN(CC)CC","OCCO","CNS(C)(=O)=O","NCC(=O)O","CCCC(=O)NC","NCCc1ccc(O)c(O)c1","N#Cc1ccccc1","O=C1NC(=O)c2ccccc21","COc1ccc(OC)cc1","CC(=O)Oc1ccc(Cl)cc1","c1ccoc1","c1ccsc1","c1cc[nH]c1","Nc1ccccc1","CN1CCOCC1","COC(=O)c1ccccc1","OC(=O)CC(=O)O","NC(=O)c1ccncc1","Cc1c(C)nc(C)c(C)n1","CCC(C)C(=O)O","CC(C)Oc1ccccc1","COc1ccc(C=O)cc1","c1ccc2ncccc2c1","CCC(=O)OC","CC(=O)C","COCOC","O=C(Nc1ccccc1)Nc1ccccc1","B(O)(O)c1ccccc1","CS(=O)(=O)O","NC(=O)N","c1ccc(-c2ccccc2)nc1","CN1C(=O)C2=C(N=CN2C)N(C)C1=O","CC(C)CC1=CC=C(C=C1)C(C)C(=O)O","COc1cc(C#N)cc(Cl)c1","OC(=O)c1ccccc1O","O=C1c2ccccc2C(=O)c2ccccc21","c1ccccc1C=Cc1ccc(O)cc1"];
const negative=["C[C@H](O)C(=O)O","C[C@@H](O)C(=O)O","C[C@H](N)C(=O)O","C[C@@H](N)C(=O)O","C[C@H](F)c1ccccc1","C[C@@H](Cl)c1ccccc1","CC(=O)[O-]","[Na+].[O-]C(=O)C","[NH3+]CC(=O)[O-]","CC[N+](C)(C)C","[13CH3]C(=O)O","[18OH]c1ccccc1","CNC.CCO","NCC(=O)O.CC","CC(=O)Cl.CCO","N#C[C@H](C)O","CC[S-]","[H][C@@](N)(CC)C(=O)O","CC1=C([N+](=O)[O-])C=CC=C1","CCO[C@@H]1CCCO1"];
require('./browser-local.cjs')(async({p})=>{
 const result=await p.evaluate(async({cases,supported,negative})=>{
  const {traceStructure}=await import('./js/ink-labels.js');
  const {lineDoc}=await import('./js/image-import.js');
  const {makePng,exportScope}=await import('./js/exporter.js');
  const {withMol}=await import('./js/rdkit.js');
  const {chemicalIndex}=await import('./js/series-compare.js');
  const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
  const rows=[];
  async function check(source,name,smiles,reject,blob){
   const im=await createImageBitmap(blob);
   const w=c.width=im.width,h=c.height=im.height;
   ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(im,0,0);im.close();
   const record={source,name,smiles,reject};rows.push(record);
   const expected=withMol(smiles,m=>m.get_smiles('{"doIsomericSmiles":false}'));
   let graph;
   try{graph=traceStructure(w,h,ctx.getImageData(0,0,w,h).data);}
   catch(e){if(e.name!=='Error')throw e;record.error=e.message;return;}
   const d=lineDoc(graph);
   const actual=chemicalIndex(d,{atoms:[...d.atoms.keys()]})?.plain;
   if(!actual||actual!==expected||reject)record.mismatch=actual||'unreadable';
   else record.ok=true;
  }
  for(const entry of cases){
    const bytes=Uint8Array.from(atob(entry.image),v=>v.charCodeAt(0));
    await check('rdkit',entry.name,entry.smiles,entry.negative,new Blob([bytes],{type:entry.name.endsWith('png')?'image/png':'image/jpeg'}));
  }
  for(const [i,s] of [...supported,...negative].entries()){
    const d=new D();
    io.addMolToDoc(d,io.smilesToMol(s));
    for(const dpi of [180,300,450]){
      const r=await makePng(d,exportScope({doc:d},false),{dpi});
      await check('opendraw',i+'-'+dpi,s,i>=supported.length,new Blob([r.png],{type:'image/png'}));
    }
  }
  return rows;
 },{cases,supported,negative});
 if(process.env.OD_GUIDE_PROOF)fs.writeFileSync(path.join(process.env.OD_GUIDE_PROOF,'ink-progress.json'),JSON.stringify(result,null,2));
 for(const source of ['rdkit','opendraw']){
   const rows=result.filter(r=>r.source===source);
   if(!rows.length)continue;
   const good=rows.filter(r=>r.ok),neg=rows.filter(r=>r.reject),wrong=rows.filter(r=>r.mismatch);
   console.log(source,good.length,'exact of',rows.length-neg.length,'positive.',neg.length,'negative cases.',wrong.length,'false accepts.');
   console.log('Rejected',rows.filter(r=>!r.reject&&r.error).reduce((o,r)=>{o[r.error]=(o[r.error]||0)+1;return o;},{}));
   if(wrong.length)console.log(wrong.slice(0,4));
   if(source==='opendraw'){
     assert.equal(neg.length,60);assert.ok(good.length>=110);
     for(const s of ['CC(=O)Oc1ccccc1C(=O)O','NC(=O)c1ccc(Cl)cc1Br','NCC(=O)O','N#Cc1ccccc1','c1ccccc1Br'])
       assert.ok(good.some(r=>r.smiles===s),s);
   }else if(rows.length===420)assert.ok(good.length>=250);
 }
 assert.deepEqual(result.filter(r=>r.mismatch).slice(0,8),[]);
}).catch(e=>{console.error(e);process.exitCode=1});
