// Hidden local browser integration: real Worker + bundled RDKit; actual
// generateNames/cancel/replaceDoc/undo. No native clipboard or Office.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'../frontend/dist'),out=process.argv[2]?path.resolve(process.argv[2]):null;
if(out)fs.mkdirSync(out,{recursive:true});
const report={scope:'B: local headless browser, real Worker/RDKit/application calls; all external requests blocked. No native EXE, desktop, clipboard or Office.',tests:[],errors:[]};
let server,browser,context,page,origin;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function fresh(smiles='CCO'){
 await context?.close();context=await browser.newContext({locale:'zh-CN',viewport:{width:1280,height:850}});
 await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await context.addInitScript(()=>{window.go={main:{App:{EmbedState:async()=>({Active:false}),GetStartupFile:async()=>null,OfficeDiagState:async()=>({}),SetDirty:()=>{}}}};});
 page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto(origin);await page.waitForFunction(()=>window.__app?.ui?.toolButtons?.length);
 await page.evaluate(async smiles=>{
  const r=await import('./js/rdkit.js');await r.loadRDKit('lib/');const {Doc}=await import('./js/model.js'),io=await import('./js/io.js');
  const d=new Doc();io.addMolToDoc(d,io.smilesToMol(smiles),{});__app.replaceDoc(d);__app.editor.selectAll();__app.editor.fit();__app.ui.refresh();
  window.mainRdCalls=[];window.mainDuringNamingRdCalls=0;const rd=r.rdkit();
  // Preserve Emscripten's overload table, which the dispatcher reads through get_mol.
  rd.get_mol=new Proxy(rd.get_mol,{apply(target,receiver,args){mainRdCalls.push(new Error().stack);if(__app._naming)mainDuringNamingRdCalls++;return Reflect.apply(target,receiver,args);}});
  window.done=false;window.status=null;window.ticks=0;window.tickTimer=setInterval(()=>ticks++,10);
 },smiles);
}
async function start(){await page.evaluate(()=>{window.originalDoc=__app.doc;window.namePromise=__app.generateNames('en').then(s=>{status=s;done=true;});});}
async function result(){return page.evaluate(()=>({status,done,ticks,mainRdCalls:mainRdCalls.length,mainDuringNamingRdCalls,mainNamingRdCalls:mainRdCalls.filter(s=>/namer\.js|namingInput|nameSrc|placeName/.test(s)).length,mainRdStacks:mainRdCalls.slice(0,2),names:[...__app.doc.texts.values()].filter(t=>t.gen).map(t=>({text:t.text,source:t.gen.src})),oldNames:[...originalDoc.texts.values()].filter(t=>t.gen).length,naming:!!__app._naming,waiting:__app.namer.waiting.size,hasWorker:!!__app.namer.worker,toast:[...document.querySelectorAll('#toasts .toast')].map(t=>t.textContent)}));}
async function holdWasm(){let release;const gate=new Promise(r=>release=r);const seen=[];const route=async r=>{seen.push(r.request().url());await gate;try{await r.continue();}catch{}};await context.route('**/RDKit_minimal.wasm',route);return{release:async()=>{release();await context.unroute('**/RDKit_minimal.wasm',route);},seen};}
async function test(name,fn){try{report.tests.push({name,...await fn(),status:'pass'});}catch(e){let partial;try{partial=await result();}catch{}report.tests.push({name,status:'fail',error:e.stack,partial});console.error('FAIL '+name+' '+e.message);}}
(async()=>{
 server=http.createServer((req,res)=>{const url=new URL(req.url,'http://local'),rel=decodeURIComponent(url.pathname).replace(/^\/+/,''),f=path.resolve(root,rel||'index.html');if(!f.startsWith(root+path.sep)&&f!==root){res.writeHead(403);res.end();return;}fs.readFile(f,(err,b)=>{if(err){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.wasm')?'application/wasm':f.endsWith('.css')?'text/css':'text/html');res.end(b);});});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-gpu','--no-first-run']});
 for(const [smiles,expected]of[['CCO','ethanol'],['C/C=C/C','(2E)-but-2-ene'],['[Na+].[O-][15N+](=O)[O-]','sodium (¹⁵N)nitrate'],['C[NH+]1CCc2ccccc2C1','2-methyl-1,2,3,4-tetrahydroisoquinolin-2-ium']])await test('real Worker preparation/name/source '+smiles,async()=>{
  await fresh(smiles);const t=Date.now();await start();await page.waitForFunction(()=>done);const r=await result();assert.equal(r.names.length,1);assert.equal(r.names[0].text,expected);assert(r.names[0].source.key&&r.names[0].source.topo&&r.names[0].source.geo&&r.names[0].source.smi);assert.equal(r.mainNamingRdCalls,0);assert.equal(r.mainDuringNamingRdCalls,0);assert(!r.naming&&!r.waiting);const stale=await page.evaluate(async()=>{const {nameStale}=await import('./js/identity.js');return nameStale(__app.doc,[...__app.doc.texts.values()].find(t=>t.gen));});assert(!stale);return{ms:Date.now()-t,stale,...r};
 });
 await test('biochemical menu shows and copies bilingual names without changing drawing names',async()=>{
  const examples = [
   ['NCC(=O)N[C@@H](C)C(=O)O', 'glycyl-L-alanine', '甘氨酰丙氨酸'],
   ['OC[C@H]1O[C@H](O)[C@H](O)[C@@H](O)[C@@H]1O', 'α-D-glucopyranose', 'α-D-吡喃葡萄糖'],
   ['NCC(=O)N[C@@H](C)C(=O)NCC(=O)N[C@@H](CO)C(=O)O', 'glycyl-L-alanylglycyl-L-serine', '甘氨酰丙氨酰甘氨酰丝氨酸'],
   ['OC[C@H]1O[C@@H](O)[C@H](NC(C)=O)[C@@H](O)[C@@H]1O', '2-acetamido-2-deoxy-β-D-glucopyranose', '2-乙酰氨基-2-脱氧-β-D-吡喃葡萄糖'],
   ['OC[C@H]1O[C@H](O[C@H]2[C@H](O)[C@@H](O)[C@H](O)O[C@@H]2CO)[C@H](O)[C@@H](O)[C@@H]1O', 'β-maltose', 'β-麦芽糖'],
   ['[Cl-].[NH3+]CC(=O)O', 'glycine hydrochloride', '甘氨酸盐酸盐'],
  ];
  for (const [smiles, en, zh] of examples) {
   await fresh(smiles);
   await page.evaluate(async () => {
    await __app.generateNames('en');
    __app.editor.selectAll();
    window.drawingBeforeSpecialName = JSON.stringify(__app.doc.toJSON());
    window.go.main.App.CopyToClipboard = async data => { window.copiedSpecialName = data.Text; };
   });
   await page.locator('#menubar').getByRole('button', {name:'结构', exact:true}).click();
   await page.getByRole('menuitem', {name:'更多命名方式'}).hover();
   await page.getByRole('menuitem', {name:'查看生化专用名…'}).click();
   const dialog = page.getByRole('dialog', {name:'生化专用名'});
   await dialog.getByText(zh, {exact:true}).waitFor();
   await dialog.getByText(en, {exact:true}).waitFor();
   await dialog.getByRole('button', {name:'复制英文名'}).click();
   const copied = await page.evaluate(() => ({
    text: window.copiedSpecialName,
    sameDrawing: JSON.stringify(__app.doc.toJSON()) === window.drawingBeforeSpecialName,
    hasSystematicName: [...__app.doc.texts.values()].some(t => t.gen && t.gen.lang === 'en'),
   }));
   assert.deepEqual(copied, {text:en, sameDrawing:true, hasSystematicName:true});
  }
  return {examples:examples.length};
 });
 await test('selecting the parent radical ion in a salt offers its bilingual name without replacing the salt name',async()=>{
  await fresh('[C]1(SC=CS1)C2=[S+]C=CS2.[Cl-]');
  await page.evaluate(async()=>{
   await __app.generateNames('en');
   const ed=__app.editor,d=__app.doc,fragment=d.fragments().find(f=>f.length>1);
   ed.clearSelection(false); for(const id of fragment) ed.sel.atoms.add(id);ed.selectionChanged();
   window.originalSaltDrawing=JSON.stringify(d.toJSON());
  });
  await page.locator('#menubar').getByRole('button',{name:'结构',exact:true}).click();
  await page.getByRole('menuitem',{name:'更多命名方式'}).hover();
  await page.getByRole('menuitem',{name:'查看离子名称…'}).click();
  const modal=page.getByRole('dialog',{name:'所选离子的名称'});
  await modal.getByText('tetrathiafulvalene radical cation',{exact:true}).waitFor();
  await modal.getByText('四硫富瓦烯自由基阳离子',{exact:true}).waitFor();
  await modal.getByRole('button',{name:'关闭',exact:true}).click();
  const state=await page.evaluate(async()=>{
   const d=__app.doc;
   const same=window.originalSaltDrawing===JSON.stringify(d.toJSON());
   const labels=[...d.texts.values()].filter(t=>t.gen).map(t=>t.text);
   __app.editor.selectAll(); await __app.showSelectedIonName();
   const refused=document.querySelector('#toasts').textContent.includes('完整选中一个');
   return {same,labels,refused};
  });
  assert.deepEqual(state,{same:true,labels:['tetrathiafulvalene radical cation—chloride (1/1)'],refused:true});
  return state;
 });
 await test('solvent picker reads the drawn solvent, writes a ratio and supports undo',async()=>{
  await fresh('CC.CN(C)C=O');
  await page.getByRole('tab',{name:'数据',exact:true}).click();
  await page.getByRole('button',{name:'填写结晶溶剂…'}).click();
  const dialog=page.getByRole('dialog',{name:'按所画结构填写结晶溶剂'});
  await dialog.getByRole('checkbox').check();
  assert.equal(await dialog.getByRole('spinbutton',{name:'主体份数'}).inputValue(),'1');
  await dialog.getByRole('button',{name:'写入比例'}).click();
  const props=()=>page.evaluate(()=>[...__app.doc.records.values()][0].props);
  assert.deepEqual(await props(),[['OPENDRAW_SOLVATE','dimethylformamide 1']]);
  await page.evaluate(()=>__app.generateNames('en'));
  const label=await page.evaluate(()=>[...__app.doc.texts.values()].find(t=>t.gen)?.text);
  assert.match(label,/ethane/i);assert.match(label,/formamide/i);
  await page.evaluate(()=>{__app.history.undo();__app.history.undo();});assert.deepEqual(await props(),[]);
  return {label};
 });
 await test('splitting a hydrate retains the geometry only on the complete metal component',async()=>{
  for(const s of ['N->[Pt+2](<-N)(<-[Cl-])<-[Cl-].O','O.N->[Pt+2](<-N)(<-[Cl-])<-[Cl-]']){
   await fresh(s);
   const state=await page.evaluate(()=>{
    const d=__app.doc,r=[...d.records.values()][0];r.props=[['OPENDRAW_PT_GEOMETRY','cis'],['OPENDRAW_SOLVATE','water 1'],['code','test']];d.touch();
    __app.splitRecords();
    const records=[...d.records.values()].map(rec=>({pt:d.recordAtoms(rec.id).some(i=>d.atoms.get(i).el==='Pt'),props:rec.props}));
    __app.history.undo();
    return {records,restored:[...__app.doc.records.values()][0].props};
   });
   assert.equal(state.records.length,2);
   assert.deepEqual(state.records.find(x=>x.pt).props,[['OPENDRAW_PT_GEOMETRY','cis'],['code','test']]);
   assert.deepEqual(state.records.find(x=>!x.pt).props,[['code','test']]);assert.equal(state.restored.length,3);
  }
  return {orders:2};
 });
 await test('a dot-SMILES lookup cannot replace a declared solvate identity',async()=>{
  await fresh('CCC.O');
  const result=await page.evaluate(async()=>{
   const {backend}=await import('./js/backend.js'),d=__app.doc;
   const rec=[...d.records.values()][0],calls=[];
   const saved=backend.fetchText;
   try {
    backend.fetchText=async url=>{calls.push(url);return JSON.stringify({PropertyTable:{Properties:[{CID:77,IUPACName:'synthetic control'}]}});};
    rec.props=[['OPENDRAW_SOLVATE','water 1']];d.touch();await __app.requeryRecord(rec.id);
    const protectedRecord={requests:calls.length,props:structuredClone(rec.props)};
    rec.props=[];d.touch();await __app.requeryRecord(rec.id);
    const controlCID=rec.props.find(([k])=>k==='PUBCHEM_COMPOUND_CID')?.[1];
    return {protectedRecord,controlRequests:calls.length,controlCID};
   }finally{backend.fetchText=saved;}
  });
  assert.deepEqual(result,{protectedRecord:{requests:0,props:[['OPENDRAW_SOLVATE','water 1']]},controlRequests:1,controlCID:'77'});
  return result;
 });
 await test('cold Wasm preparation stays responsive and stop terminates it',async()=>{
  await fresh();
  const hold=await holdWasm();
  let before,cancelled;
  try{
   await start();
   // Measure the UI while the worker is actually waiting on Wasm.
   // Creating a browser process and issuing the request are separate events.
   const limit=Date.now()+5000;
   while(!hold.seen.length&&Date.now()<limit)await sleep(20);
   assert(hold.seen.length,'worker did not request the Wasm file');
   const ticks=await page.evaluate(()=>window.ticks);
   await sleep(650);
   before=await result();
   assert(before.ticks-ticks>=15&&!before.done);
   assert.equal(before.mainDuringNamingRdCalls,0);
   await page.getByRole('button',{name:'停止',exact:true}).click();
   await page.waitForFunction(()=>done);
   cancelled=await result();
   assert.equal(cancelled.status,'stopped');
   assert(!cancelled.hasWorker&&!cancelled.names.length&&!cancelled.naming);
   assert.equal(cancelled.mainNamingRdCalls,0);
  }finally{await hold.release();}
  await page.waitForFunction(n=>window.mainRdCalls.length>n,cancelled.mainRdCalls,{timeout:5000});
  const restored=await result();
  assert(restored.mainRdCalls>cancelled.mainRdCalls);
  assert.equal(restored.mainDuringNamingRdCalls,0);
  return{before,cancelled,sidebarRestored:restored};
 });
 await test('timeout includes cold Wasm preparation; next operation can recover',async()=>{
  await fresh();const hold=await holdWasm();await page.evaluate(()=>__app.namer.timeout=120);await start();await page.waitForFunction(()=>done);const first=await result();assert(!first.names.length&&!first.hasWorker&&!first.waiting);assert(first.toast.some(s=>/超时/.test(s)));await hold.release();await page.evaluate(()=>{__app.namer.timeout=10000;done=false;});await start();await page.waitForFunction(()=>done);const second=await result();assert.equal(second.names[0]?.text,'ethanol');assert.equal(second.mainNamingRdCalls,0);return{first,second};
 });
 await test('worker script failure refuses without sync fallback and retry recovers',async()=>{
  await fresh();const route=r=>r.abort();await context.route('**/js/naming-worker.js',route);await start();await page.waitForFunction(()=>done);const first=await result();assert(!first.names.length&&!first.waiting);assert.equal(first.mainNamingRdCalls,0);await context.unroute('**/js/naming-worker.js',route);await page.evaluate(()=>done=false);await start();await page.waitForFunction(()=>done);const second=await result();assert.equal(second.names[0]?.text,'ethanol');assert.equal(second.mainNamingRdCalls,0);return{first,second};
 });
 await test('unavailable Worker is an explicit recoverable failure',async()=>{
  await fresh();await page.evaluate(()=>{window.Worker=undefined;});await start();await page.waitForFunction(()=>done);const r=await result();assert(!r.names.length&&!r.waiting&&!r.naming);assert.equal(r.mainNamingRdCalls,0);assert(r.toast.some(s=>/组件/.test(s)));return r;
 });
 for(const kind of ['replace-document','undo','edit-version'])await test('preparation stops on '+kind+' and never writes late names',async()=>{
  await fresh();if(kind==='undo')await page.evaluate(()=>__app.recordEdit(()=>__app.doc.addText(200,100,'undo fixture')));
  const hold=await holdWasm();await start();await sleep(100);await page.evaluate(async kind=>{if(kind==='replace-document'){const {Doc}=await import('./js/model.js');__app.replaceDoc(new Doc());}else if(kind==='undo')__app.history.undo();else __app.recordEdit(()=>__app.doc.addAtom(200,200));},kind);
  await page.waitForFunction(()=>done);const r=await result();assert.equal(r.status,'stopped');assert(!r.names.length&&!r.oldNames&&!r.hasWorker&&!r.waiting&&!r.naming);await hold.release();await sleep(150);assert.equal((await result()).names.length,0);return r;
 });
 await test('50 and 51 now both work, 300 is allowed, 301 stops before the Worker',async()=>{
  const samples=[];
  for(const count of [51,50,301,300]){
   await fresh();
   await page.evaluate(async n=>{
    const {Doc}=await import('./js/model.js'),d=new Doc();
    for(let i=0;i<n;i++)d.addAtom((i%10)*65,Math.floor(i/10)*65);
    __app.replaceDoc(d);__app.editor.selectAll();
   },count);
   await start();await page.waitForFunction(()=>done,null,{timeout:45000});
   const r=await result();
   if(count>300){
    assert.equal(r.status,'stopped');assert(!r.hasWorker&&!r.names.length);
   }else{
    assert.equal(r.names.length,count);assert.equal(r.mainNamingRdCalls,0);
   }
   samples.push({count,status:r.status,inserted:r.names.length,hasWorker:r.hasWorker});
  }
  return samples;
 });
})().catch(e=>{report.fatal=e.stack;console.error(e);}).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));report.summary={pass:report.tests.filter(t=>t.status==='pass').length,fail:report.tests.filter(t=>t.status==='fail').length,errors:report.errors.length};if(out)fs.writeFileSync(path.join(out,'naming-async-results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({summary:report.summary,errors:report.errors,fatal:report.fatal}));process.exitCode=report.fatal||report.summary.fail||report.errors.length?1:0;});
