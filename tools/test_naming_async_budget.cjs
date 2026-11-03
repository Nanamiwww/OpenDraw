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
 await context?.close();context=await browser.newContext({viewport:{width:1280,height:850}});
 await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await context.addInitScript(()=>{window.go={main:{App:{EmbedState:async()=>({Active:false}),GetStartupFile:async()=>null,OfficeDiagState:async()=>({}),SetDirty:()=>{}}}};});
 page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto(origin);await page.waitForFunction(()=>window.__app?.ui?.toolButtons?.length);
 await page.evaluate(async smiles=>{
  const r=await import('./js/rdkit.js');await r.loadRDKit('lib/');const {Doc}=await import('./js/model.js'),io=await import('./js/io.js');
  const d=new Doc();io.addMolToDoc(d,io.smilesToMol(smiles),{});__app.replaceDoc(d);__app.editor.selectAll();__app.editor.fit();__app.ui.refresh();
  window.mainRdCalls=[];window.mainDuringNamingRdCalls=0;const rd=r.rdkit(),real=rd.get_mol;rd.get_mol=function(...args){mainRdCalls.push(new Error().stack);if(__app._naming)mainDuringNamingRdCalls++;return real.apply(this,args);};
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
 for(const [smiles,expected]of[['CCO','ethanol'],['C/C=C/C','(2E)-but-2-ene'],['[Na+].[O-][15N+](=O)[O-]','sodium (¹⁵N)nitrate']])await test('real Worker preparation/name/source '+smiles,async()=>{
  await fresh(smiles);const t=Date.now();await start();await page.waitForFunction(()=>done);const r=await result();assert.equal(r.names.length,1);assert.equal(r.names[0].text,expected);assert(r.names[0].source.key&&r.names[0].source.topo&&r.names[0].source.geo&&r.names[0].source.smi);assert.equal(r.mainNamingRdCalls,0);assert.equal(r.mainDuringNamingRdCalls,0);assert(!r.naming&&!r.waiting);const stale=await page.evaluate(async()=>{const {nameStale}=await import('./js/identity.js');return nameStale(__app.doc,[...__app.doc.texts.values()].find(t=>t.gen));});assert(!stale);return{ms:Date.now()-t,stale,...r};
 });
 await test('cold Wasm preparation stays responsive and stop terminates it',async()=>{
  await fresh();const hold=await holdWasm();await start();await sleep(650);assert(hold.seen.length);const before=await result();assert(before.ticks>=15&&!before.done);assert.equal(before.mainDuringNamingRdCalls,0);await page.getByRole('button',{name:'停止',exact:true}).click();await page.waitForFunction(()=>done);const r=await result();assert.equal(r.status,'stopped');assert(!r.hasWorker&&!r.names.length&&!r.naming);assert.equal(r.mainNamingRdCalls,0);await hold.release();await sleep(250);const restored=await result();assert(restored.mainRdCalls>r.mainRdCalls);assert.equal(restored.mainDuringNamingRdCalls,0);return{before,cancelled:r,sidebarRestored:restored};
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
 await test('51 selection is rejected before Worker, 50 remains allowed',async()=>{
  await fresh();await page.evaluate(async()=>{const {Doc}=await import('./js/model.js'),d=new Doc();for(let i=0;i<51;i++)d.addAtom((i%10)*65,Math.floor(i/10)*65);__app.replaceDoc(d);__app.editor.selectAll();});await start();await page.waitForFunction(()=>done);const tooMany=await result();assert.equal(tooMany.status,'stopped');assert(!tooMany.hasWorker&&!tooMany.names.length);
  await page.evaluate(()=>{const ids=[...__app.doc.atoms.keys()];__app.doc.removeAtom(ids.at(-1));__app.editor.selectAll();done=false;});await start();await page.waitForFunction(()=>done,{timeout:20000});const allowed=await result();assert.equal(allowed.names.length,50);assert.equal(allowed.mainNamingRdCalls,0);return{tooMany,allowed};
 });
})().catch(e=>{report.fatal=e.stack;console.error(e);}).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));report.summary={pass:report.tests.filter(t=>t.status==='pass').length,fail:report.tests.filter(t=>t.status==='fail').length,errors:report.errors.length};if(out)fs.writeFileSync(path.join(out,'naming-async-results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({summary:report.summary,errors:report.errors,fatal:report.fatal}));process.exitCode=report.fatal||report.summary.fail||report.errors.length?1:0;});
