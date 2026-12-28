// OLE-27-01: real App.paste completion crosses final embedded approval.
// Hidden local browser only. Clipboard/Office backends are intercepted.
// node tools/test_embedded_approval_paste.cjs --out <new-directory> [--baseline]
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict'),crypto=require('crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(process.env.OPENDRAW_TEST_ROOT||path.join(__dirname,'../frontend/dist'));
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/actual124-trialkyl.chemdoc'),'utf8'));
const outAt=process.argv.indexOf('--out'),out=outAt<0?null:path.resolve(process.argv[outAt+1]);
if(out)fs.mkdirSync(out,{recursive:true});
const baseline=process.argv.includes('--baseline');
const mainHash=()=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'js/main.js'))).digest('hex');
const R={scope:'B: local headless browser, real App.paste/pasteFragment/history/update/sync/close; native clipboard/Office intercepted, external network blocked. Extra fault-injection guards are labelled separately.',baseline,source:root,mainSha256Before:mainHash(),tests:[],errors:[]};
let server,browser,context,page,origin;
const plain=()=>{const d=JSON.parse(JSON.stringify(fixture));delete d.texts[0].gen;d.texts[0].text='用户手写说明';return d;};
async function fresh(data=plain()){
  await context?.close();context=await browser.newContext({locale:'zh-CN',viewport:{width:1346,height:854}});
  await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await context.addInitScript(data=>{window.go={main:{App:{EmbedState:async()=>({Active:true,Doc:JSON.stringify(data),Session:'isolated-129-object',HostApp:'PowerPoint',HostDoc:'background-test.pptx'}),EmbedReady:()=>{},GetStartupFile:async()=>null,OfficeDiagState:async()=>({}),SetDirty:()=>{}}}};},data);
  page=await context.newPage();page.on('pageerror',e=>R.errors.push(e.message));
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__app?.embed);
  await page.evaluate(async()=>{
    await(await import('./js/rdkit.js')).loadRDKit('lib/');
    const {backend}=await import('./js/backend.js'),{nameStale}=await import('./js/identity.js');
    window.outputs=[];window.timeline=[];window.operationDone=false;window.pasteDone=false;
    const write=kind=>(json,emf)=>{const d=JSON.parse(json);const old=d.texts.filter(t=>t.gen&&t.gen.ver===4);outputs.push({kind,json,bytes:emf.length,oldIds:old.map(t=>t.id),oldNames:old.map(t=>t.text)});timeline.push({at:'output',kind,stale:[...__app.doc.texts.values()].map(t=>nameStale(__app.doc,t)),modal:!!__app.ui.modal});};
    backend.embedUpdate=async(...p)=>write('update')(...p);backend.embedSync=async(...p)=>write('sync')(...p);
    backend.embedClose=async save=>outputs.push({kind:'close',save});backend.ackClose=()=>{};backend.embedDone=()=>{};
    __app.recQueue=Promise.resolve();
    window.beginPaste=()=>{const gate=new Promise(r=>window.releaseClipboard=r);backend.paste=()=>gate;window.pasteDone=false;const p=__app.paste();p.then(()=>{pasteDone=true;timeline.push({at:'paste-complete',stale:[...__app.doc.texts.values()].map(t=>nameStale(__app.doc,t))});});return p;};
    window.startOperation=kind=>{operationDone=false;const a=__app,p=kind==='update'?a.updateEmbedded():kind==='sync'?a.embedSync():a.closeEmbedded(true);Promise.resolve(p).then(r=>{window.operationResult=r;operationDone=true;});return p;};
  });
}
async function test(name,fn){try{const detail=await fn();R.tests.push({name,status:'pass',detail});console.log('PASS '+name);}catch(e){R.tests.push({name,status:'fail',error:e.stack});console.log('FAIL '+name+': '+e.message);if(out&&page)await page.screenshot({path:path.join(out,'failure-'+R.tests.length+'.png')}).catch(()=>{});}}
async function settledPaste(){
  // Preserve the clipboard microtask release order. The final verdict needs
  // both promises to settle, even on busy machines. A stall must still fail.
  await page.waitForFunction(()=>operationDone&&pasteDone,null,{timeout:5000});
  const r=await result();assert(r.done);assert(r.pasteDone);return r;
}
async function result(){return page.evaluate(()=>({done:operationDone,pasteDone,outputs,timeline,modal:document.querySelector('.dialog h2')?.textContent||null,locked:__app.ui.editLocked,closing:__app.embed.closing,texts:[...__app.doc.texts.values()].map(t=>({id:t.id,text:t.text,generated:!!t.gen})),dirty:__app.dirty}));}
function noUnapproved(r,ids=[]){for(const o of r.outputs.filter(x=>x.json)){assert(o.oldIds.every(id=>ids.includes(id)),'unapproved old automatic name sent');assert(JSON.parse(o.json).texts.some(t=>t.text==='用户手写说明'),'ordinary user text lost');}}
async function pasteNow(){await page.evaluate(async fixture=>{const {backend}=await import('./js/backend.js');backend.paste=async()=>({fragment:JSON.stringify(fixture)});await __app.paste();},fixture);}
(async()=>{
  server=http.createServer((req,res)=>{const p=path.resolve(root,decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html');if(!p.startsWith(root+path.sep)){res.writeHead(403);return res.end();}fs.readFile(p,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'})[path.extname(p)]||'application/octet-stream'});res.end(e?'missing':b);});});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.EDGE_EXE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,chromiumSandbox:true});
  for(let repeat=1;repeat<=5;repeat++)for(const [kind,depth,bad]of[['update',1,true],['close',0,true],['update',0,false],['close',1,false]])await test(`audit real paste ${kind} delay${depth} repeat${repeat}`,async()=>{
    await fresh();await page.evaluate(({kind,depth,fixture})=>{beginPaste();startOperation(kind);const release=()=>{timeline.push({at:'clipboard-resolve'});releaseClipboard({fragment:JSON.stringify(fixture)});};const later=n=>n?queueMicrotask(()=>later(n-1)):release();later(depth);},{kind,depth,fixture});
    const r=await settledPaste();
    if(baseline&&bad){assert.equal(r.outputs.filter(x=>x.kind==='update'&&x.oldIds.length===1).length,1);assert.equal(r.modal,null);if(kind==='close')assert(r.outputs.some(x=>x.kind==='close'&&x.save));}
    else{noUnapproved(r);if(bad){assert.equal(r.outputs.length,0);assert(!r.locked);assert(!r.closing);}if(!bad&&kind==='update')assert.equal(r.outputs.length,0);}
    if(out&&repeat===1)await page.screenshot({path:path.join(out,`${baseline?'baseline':'fixed'}-${kind}-delay${depth}.png`)});
    return{actualFrontendPaste:true,originalBadSchedule:bad,confirmedBad:baseline&&bad,...r};
  });
  if(baseline||process.argv.includes('--audit-only'))return;
  for(const kind of ['update','sync','close'])for(const depth of [0,1,2,3])await test(`real paste protected ${kind} delay${depth}`,async()=>{
    await fresh();await page.evaluate(({kind,depth,fixture})=>{beginPaste();startOperation(kind);const later=n=>n?queueMicrotask(()=>later(n-1)):releaseClipboard({fragment:JSON.stringify(fixture)});later(depth);},{kind,depth,fixture});const r=await settledPaste();noUnapproved(r);return r;
  });
  for(const kind of ['update','sync','close'])await test(`plain user text ${kind} still works`,async()=>{
    await fresh();await page.evaluate(kind=>{startOperation(kind);},kind);await page.waitForFunction(()=>operationDone);const r=await result();noUnapproved(r);if(kind==='close')assert(r.outputs.some(x=>x.kind==='close'&&x.save));else assert.equal(r.outputs.filter(x=>x.kind===kind).length,1);assert.equal(r.modal,null);return r;
  });
  for(const kind of ['update','close'])for(const allow of [false,true])await test(`real pasted old name ${kind} ${allow?'explicitly allowed':'cancelled'}`,async()=>{
    await fresh();await pasteNow();const ids=await page.evaluate(()=>[...__app.doc.texts.values()].filter(t=>t.gen).map(t=>t.id));await page.evaluate(kind=>{startOperation(kind);},kind);await page.getByRole('dialog').waitFor();assert.equal((await result()).outputs.length,0);
    await page.getByRole('button',{name:allow?(kind==='close'?'仍然关闭并更新':'仍然更新'):(kind==='close'?'返回编辑':'取消'),exact:true}).click();await page.waitForFunction(()=>operationDone);const r=await result();
    if(allow){noUnapproved(r,ids);assert(r.outputs.some(x=>x.kind==='update'&&x.oldIds.length===1));if(kind==='close')assert(r.outputs.some(x=>x.kind==='close'&&x.save));}else{assert.equal(r.outputs.length,0);assert(!r.locked);assert(r.texts.some(t=>t.generated));}return r;
  });
  for(const kind of ['update','close'])await test(`permitted old-name set excludes a second real paste during ${kind} question`,async()=>{
    await fresh();await pasteNow();const ids=await page.evaluate(()=>[...__app.doc.texts.values()].filter(t=>t.gen).map(t=>t.id));await page.evaluate(kind=>{beginPaste();startOperation(kind);},kind);await page.getByRole('dialog').waitFor();
    await page.evaluate(({kind,fixture})=>{releaseClipboard({fragment:JSON.stringify(fixture)});const label=kind==='close'?'仍然关闭并更新':'仍然更新';[...document.querySelectorAll('.dialog button')].find(x=>x.textContent===label).click();},{kind,fixture});await page.waitForFunction(()=>operationDone&&pasteDone);const r=await result();noUnapproved(r,ids);assert.equal(r.outputs.length,0);assert.equal(r.texts.filter(t=>t.generated).length,2);assert(!r.locked);return r;
  });
  for(const phase of ['before-lock','while-queued'])await test(`queued close real paste ${phase}`,async()=>{
    await fresh();await page.evaluate(async()=>{const{backend}=await import('./js/backend.js');const write=backend.embedUpdate;window.firstUpdateStarted=false;backend.embedUpdate=async(...args)=>{await write(...args);firstUpdateStarted=true;await new Promise(r=>window.releaseFirstUpdate=r);};window.firstUpdatePromise=__app.updateEmbedded();});await page.waitForFunction(()=>firstUpdateStarted);
    await page.evaluate(({phase,fixture})=>{beginPaste();startOperation('close');if(phase==='before-lock')releaseClipboard({fragment:JSON.stringify(fixture)});},{phase,fixture});
    if(phase==='while-queued'){await page.waitForFunction(()=>__app.ui.editLocked);await page.evaluate(fixture=>releaseClipboard({fragment:JSON.stringify(fixture)}),fixture);await page.waitForFunction(()=>pasteDone);}
    await page.evaluate(()=>releaseFirstUpdate());await page.waitForFunction(()=>operationDone&&pasteDone);const r=await result();noUnapproved(r);if(phase==='before-lock'){assert(!r.outputs.some(x=>x.kind==='close'));assert(!r.locked);assert(r.texts.some(t=>t.generated));}else{assert(r.outputs.some(x=>x.kind==='close'&&x.save));assert(!r.texts.some(t=>t.generated));}return r;
  });
  // Fault injection checks the receipt, without substituting the naming/approval
  // functions. The actual product-entry reproductions above do not mutate Doc.
  for(const change of ['document','version','selection','session','host','modal','name-text','name-provenance'])await test(`receipt unit guard ${change}`,async()=>{
    await fresh(fixture);const ok=await page.evaluate(change=>{const a=__app,state=a.embeddedWriteState(a.embed),approval=a.embeddedWriteApproval(state,a.embeddedOldNameSet(a.doc));if(!a.embeddedWriteApproved(approval))return'initial invalid';if(change==='document')a.replaceDoc(a.freshDoc());if(change==='version')a.doc.touch();if(change==='selection')a.editor.selectAll();if(change==='session')a.embed={...a.embed};if(change==='host')a.embed.hostDoc='different.pptx';if(change==='modal')a.ui.askSave('new modal');if(change==='name-text')[...a.doc.texts.values()][0].text+=' changed';if(change==='name-provenance')[...a.doc.texts.values()][0].gen.eng='different engine';return !a.embeddedWriteApproved(approval);},change);assert.equal(ok,true);return{faultInjection:true,rejected:true};
  });
  for(const kind of ['update','sync','close'])await test(`fault injection after ${kind} payload generation sends nothing`,async()=>{
    await fresh();await page.evaluate(kind=>{const a=__app,real=a.embedPayload.bind(a);a.embedPayload=()=>{const p=real();a.doc.addText(0,0,'payload-time edit');a.doc.touch();return p;};if(kind==='close'){a.editSeq++;a.setDirty(true);}startOperation(kind);},kind);await page.waitForFunction(()=>operationDone);const r=await result();assert.equal(r.outputs.length,0);assert(!r.locked);return{faultInjection:true,...r};
  });
  await test('fault injection during close lock cancels before queue/send',async()=>{
    await fresh();await page.evaluate(()=>{const a=__app,lock=a.ui.lockEditing.bind(a.ui);a.ui.lockEditing=msg=>{lock(msg);a.doc.touch();};startOperation('close');});await page.waitForFunction(()=>operationDone);const r=await result();assert.equal(r.outputs.length,0);assert(!r.locked);assert(!r.closing);return{faultInjection:true,...r};
  });
  await test('fault injection inside queued close cancels latest unapproved drawing',async()=>{
    await fresh();await page.evaluate(()=>{__app.embedOp=new Promise(r=>window.releaseQueue=r);startOperation('close');});await page.waitForFunction(()=>__app.ui.editLocked);await page.evaluate(()=>{__app.recordEdit(()=>__app.doc.addText(0,0,'late queued edit'));releaseQueue();});await page.waitForFunction(()=>operationDone);
    await page.waitForTimeout(620);
    const r=await result();assert.equal(r.outputs.length,0);assert(!r.locked);assert(!r.closing);assert(r.dirty);
    assert.equal(await page.evaluate(()=>__app.updateEmbedded()),true);
    const retry=await result();assert.deepEqual(retry.outputs.map(x=>x.kind),['update']);assert(!retry.dirty);
    return{faultInjection:true,...r};
  });
})().catch(e=>{R.fatal=e.stack;console.error(e);}).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));R.mainSha256After=mainHash();R.sourceUnchanged=R.mainSha256Before===R.mainSha256After;R.counts={pass:R.tests.filter(x=>x.status==='pass').length,fail:R.tests.filter(x=>x.status==='fail').length};if(out)fs.writeFileSync(path.join(out,baseline?'approval-paste-baseline.json':'approval-paste-results.json'),JSON.stringify(R,null,2));console.log(JSON.stringify({counts:R.counts,errors:R.errors,fatal:R.fatal,sourceUnchanged:R.sourceUnchanged}));process.exitCode=R.fatal||R.counts.fail||R.errors.length||!R.sourceUnchanged?1:0;});
