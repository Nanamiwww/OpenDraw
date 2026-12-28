const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
module.exports=async function probe(fn,{width=1280,height=800,scale=1.25,locale='zh-CN',root=process.cwd(),init,secure=false}={}){
 const dist=path.join(root,'frontend/dist'),browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true});
 try{
 const context=await browser.newContext({locale,viewport:{width,height},deviceScaleFactor:scale}),url=(secure?'https':'http')+'://opendraw.test';
 const errors=[];
 await context.route('**/*',async r=>{const u=new URL(r.request().url());const f=path.resolve(dist,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(u.origin!==url||!f.startsWith(dist+path.sep))return r.abort();
 try{await r.fulfill({body:fs.readFileSync(f),contentType:({'.js':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.wasm':'application/wasm','.css':'text/css','.md':'text/plain;charset=utf-8','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream'})}catch{await r.abort()}});
 const p=await context.newPage();p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});p.setDefaultTimeout(5500);
 // Interception is enabled asynchronously. Keep one page-lifetime
 // subscriber from before navigation so the first Ctrl+O and successive
 // openings never race an in-flight enable/disable. Tests still await
 // and check each real chooser, its files, cancellation and final state.
 p.on('filechooser',()=>{});
 // A reload requests the same local module tree as first launch. Keep the
 // shorter action deadline for individual clicks, keys and assertions.
 p.setDefaultNavigationTimeout(30000);if(init)await init(p);
 // The tabs collection is created before localization finishes. The first
 // menu button is attached only after the language and editor are ready.
 const initialize=async()=>{
 await p.goto(url);await p.locator('#menubar button').first().waitFor({state:'attached'});
 await p.evaluate(async()=>{window.a=__app;window.D=(await import('./js/model.js')).Doc;window.io=await import('./js/io.js');window.be=(await import('./js/backend.js')).backend;const r=await import('./js/rdkit.js');await r.loadRDKit();await document.fonts.ready;});
 };
 await initialize();
 const frame=async()=>await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));

 // The editor and RDKit can be ready before desktop detection assigns
 // startupRecovery. Only storage tests and tests installing a mock bridge
 // need to wait for both the assignment and the initial read.
 const waitForStartupRecovery=async()=>{
   await p.waitForFunction(()=>!!a.startupRecovery);
   await p.evaluate(()=>a.startupRecovery);
 };
 // A browser download can already be on disk while the tab is waiting for
 // its recovery receipt. Ctrl+W is deliberately refused in that interval.
 // Never let the still-open document satisfy a subsequent reopen assertion.
 const closeSavedTab=async()=>{
   const id=await p.evaluate(()=>a.tabs.active.id);
   await p.waitForFunction(id=>a.tabs.active.id===id&&a.tabs.available()&&!a.tabs.active.pendingFileSave,id);
   assert.equal(await p.evaluate(()=>a.dirty),false,'Expected the active drawing to be saved');
   await p.keyboard.press('Control+w');
   await p.waitForFunction(id=>a.tabs.available()&&!a.tabs.items.some(t=>t.id===id),id);
   await frame();
 };
 await fn({p,context,frame,initialize,waitForStartupRecovery,closeSavedTab});assert.deepEqual(errors,[])
 }finally{await browser.close()}
};
// Playwright versions differ in how they treat a Promise that resolves
// to false in waitForFunction. Wait for the actual value every time.
module.exports.until = async function until(page, test, arg, timeout = 10000) {
 const end = Date.now() + timeout;
 do {
   if (await page.evaluate(test, arg)) return;
   await new Promise(done => setTimeout(done, 20));
 } while (Date.now() < end);
 throw new Error('Browser condition timed out: ' + String(test).slice(0, 180));
};
