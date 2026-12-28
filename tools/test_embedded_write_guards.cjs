// Background browser checks; all Office/clipboard calls are intercepted.
// PLAYWRIGHT_MODULE and EDGE_EXE may point to existing local installations.
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(process.env.OPENDRAW_TEST_ROOT||path.join(__dirname,'../frontend/dist'));
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/actual124-trialkyl.chemdoc'),'utf8'));
const out=process.env.EMBED_TEST_OUTPUT&&path.resolve(process.env.EMBED_TEST_OUTPUT);
if(out)fs.mkdirSync(out,{recursive:true});
const baseline=process.argv.includes('--baseline');
const R={scope:'B: isolated headless Edge; backend and clipboard intercepted, no native Office or desktop input.',baseline,tests:[],errors:[]};
let server,browser,context,page,origin,release;
async function fresh({cold=false,data=fixture}={}){
  if(context)await context.close();
  context=await browser.newContext({locale:'zh-CN',viewport:{width:1346,height:854}});
  await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  release=null;
  if(cold){const gate=new Promise(r=>release=r);await context.route('**/RDKit_minimal.wasm',async r=>{const how=await gate;if(how==='fail')await r.abort();else await r.continue();});}
  await context.addInitScript(data=>{window.go={main:{App:{EmbedState:async()=>({Active:true,Doc:JSON.stringify(data),Session:'isolated-129-object',HostApp:'PowerPoint',HostDoc:'background-test.pptx'}),EmbedReady:()=>{},GetStartupFile:async()=>null,OfficeDiagState:async()=>({}),SetDirty:()=>{}}}};},data);
  page=await context.newPage();page.on('pageerror',e=>R.errors.push(e.message));
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__app?.embed&&__app.doc.texts.size===1);
  if(!cold)await page.evaluate(async()=>{await(await import('./js/rdkit.js')).loadRDKit('lib/');});
  await page.evaluate(async()=>{
    const {backend}=await import('./js/backend.js');window.outputs=[];window.operationDone=false;window.operationResult=null;
    backend.embedUpdate=async(json,emf)=>outputs.push({kind:'update',json,bytes:emf.length});
    backend.embedSync=async(json,emf)=>outputs.push({kind:'sync',json,bytes:emf.length});
    backend.embedClose=async(save)=>outputs.push({kind:'close',save});backend.ackClose=()=>{};
    backend.embedDone=()=>{};__app.recQueue=Promise.resolve();
  });
}
async function test(name,fn){try{const detail=await fn();R.tests.push({name,status:'pass',detail});console.log('PASS '+name);}catch(e){R.tests.push({name,status:'fail',error:e.stack});console.log('FAIL '+name+': '+e.message);if(out&&page)await page.screenshot({path:path.join(out,'failure-'+R.tests.length+'.png')}).catch(()=>{});}}
async function start(operation='update'){await page.evaluate(operation=>{window.operationDone=false;window.operationResult=null;const p=operation==='sync'?__app.embedSync():operation==='close'?__app.closeEmbedded(true):__app.updateEmbedded();Promise.resolve(p).then(r=>{operationResult=r;operationDone=true;});},operation);}
async function finished(){await page.waitForFunction(()=>operationDone);}
async function ready(){release?.('ready');await require('./browser-local.cjs').until(page,async()=>{const r=await import('./js/rdkit.js');return r.rdkitReady();});}
const outputs=()=>page.evaluate(()=>window.outputs);
const title=()=>page.locator('.dialog h2').textContent();
const waitDialog=()=>page.locator('.dialog').waitFor();
const plain=()=>{const d=JSON.parse(JSON.stringify(fixture));delete d.texts[0].gen;return d;};
function rgb(s){return s.match(/[\d.]+/g).slice(0,3).map(Number);}
function luminance(c){return c.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);}
async function contrast(){
  const c=await page.evaluate(()=>{
    const t=document.querySelector('.modal-notices .toast'),m=t.querySelector('.toast-msg'),d=t.querySelector('.toast-detail');
    const buttons=[...t.querySelectorAll('button')].map(b=>{
      const style=getComputedStyle(b);
      return {fg:style.color,bg:style.backgroundColor,opacity:+style.opacity};
    });
    return {message:m.textContent,fg:getComputedStyle(m).color,bg:getComputedStyle(t).backgroundColor,
      detail:d?.textContent,dfg:d?getComputedStyle(d).color:null,opacity:d?+getComputedStyle(d).opacity:1,buttons};
  });
  const bg=rgb(c.bg),fg=rgb(c.fg);
  const ratio=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
  const blend=(a,b,k)=>a.map((x,i)=>x*k+b[i]*(1-k));
  c.ratio=ratio(fg,bg);
  if(c.dfg)c.detailRatio=ratio(blend(rgb(c.dfg),bg,c.opacity),bg);
  // Buttons on a pale notice can use dark ink. Account for a transparent
  // background and hover state when measuring each actual control.
  for (const b of c.buttons){
    const alpha=+(b.bg.match(/[\d.]+/g)[3]??1);
    const surface=blend(rgb(b.bg),bg,alpha*b.opacity);
    b.ratio=ratio(blend(rgb(b.fg),bg,b.opacity),surface);
  }
  return c;
}
(async()=>{
  server=http.createServer((req,res)=>{const p=path.resolve(root,decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html');if(!p.startsWith(root+path.sep)){res.writeHead(403);return res.end();}fs.readFile(p,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm'})[path.extname(p)]||'application/octet-stream'});res.end(e?'missing':b);});});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.EDGE_EXE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,chromiumSandbox:true});
  await test(baseline?'baseline: cold manual update emits unchecked old name':'cold manual update waits, asks, and cancel sends nothing',async()=>{
    await fresh({cold:true});await start();await page.waitForTimeout(150);
    const early=await outputs();if(baseline){assert.equal(early[0]?.kind,'update');assert(early[0].json.includes('N,N-二十二基'));release('ready');return{confirmedBadBehavior:true,early};}
    assert.deepEqual(early,[]);assert.equal(await page.evaluate(()=>operationDone),false);await ready();await waitDialog();assert.equal(await title(),'名称已过期');await page.getByRole('button',{name:'取消',exact:true}).click();await finished();assert.deepEqual(await outputs(),[]);return{waited:true,asked:true};
  });
  if(!baseline){
    for(const operation of ['update','sync'])await test('cold '+operation+' rejects failed chemical engine without output',async()=>{await fresh({cold:true});await start(operation);release('fail');await finished();assert.deepEqual(await outputs(),[]);return{noOutput:true};});
    for(const change of ['document','selection','version','session','modal'])await test('cold manual update cancelled by '+change,async()=>{await fresh({cold:true});await start();await page.evaluate(change=>{const a=__app;if(change==='document')a.replaceDoc(a.freshDoc());if(change==='selection')a.editor.selectAll();if(change==='version'){a.doc.addText(0,0,'later edit');a.doc.touch();}if(change==='session')a.embed={...a.embed,hostDoc:'other.pptx'};if(change==='modal'){window.newModal=a.ui.askSave('new question');window.modalOwner=a.ui.modal;}},change);await ready();await finished();assert.deepEqual(await outputs(),[]);if(change==='modal'){assert.equal(await title(),'保存更改？');assert.equal(await page.evaluate(()=>__app.ui.modal===modalOwner),true);}return{noOutput:true};});
    // Even a resolved async readiness check yields. Place another async
    // operation exactly between that check and the caller's continuation.
    for(const operation of ['update','close'])for(const change of ['document','selection','version','modal'])await test('ready '+operation+' cancelled by microtask '+change,async()=>{
      await fresh();
      await page.evaluate(({operation,change})=>{
        const a=__app;window.operationDone=false;window.operationResult=null;
        const mutate=()=>{if(change==='document')a.replaceDoc(a.freshDoc());if(change==='selection')a.editor.selectAll();if(change==='version'){a.doc.addText(0,0,'later edit');a.doc.touch();}if(change==='modal'){window.newModal=a.ui.askSave('new question');window.modalOwner=a.ui.modal;}};
        // update enters its serialized queue first; close checks immediately.
        if(operation==='close')queueMicrotask(mutate);
        const p=operation==='close'?a.closeEmbedded(true):a.updateEmbedded();
        if(operation==='update')queueMicrotask(mutate);
        Promise.resolve(p).then(r=>{operationResult=r;operationDone=true;});
      },{operation,change});
      await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>operationDone),true,'superseded action must finish without asking another question');assert.deepEqual(await outputs(),[]);
      if(change==='modal'){assert.equal(await title(),'保存更改？');assert.equal(await page.evaluate(()=>__app.ui.modal===modalOwner),true);}else assert.equal(await page.locator('.dialog').count(),0);
      return{noOutput:true,newerActionPreserved:true};
    });
    await test('idle RDKit refresh cannot revoke an unchanged explicit choice',async()=>{
      await fresh();
      await page.evaluate(async()=>{
        const {backfillSmiles}=await import('./js/identity.js');
        [...__app.doc.texts.values()][0].gen.src.rd='id2/2023.09.2';
        backfillSmiles(__app.doc);
      });
      await start();await waitDialog();
      await page.waitForFunction(()=>[...__app.doc.texts.values()][0].gen.src.rd!=='id2/2023.09.2');
      assert.deepEqual(await outputs(),[]);
      await page.getByRole('button',{name:'仍然更新',exact:true}).click();await finished();
      assert.equal((await outputs()).length,1);
    });
    await test('a changed name source during confirmation still cancels the write',async()=>{
      await fresh();await start();await waitDialog();
      // Simulate a changed source at the instant of confirmation, before any idle refresh.
      await page.getByRole('button',{name:'仍然更新',exact:true}).evaluate(el=>{
        [...__app.doc.texts.values()][0].gen.src.rd='id2/other';
        el.click();
      });
      await finished();
      assert.deepEqual(await outputs(),[]);
    });
    await test('ready old name requires explicit include before manual update',async()=>{await fresh();await start();await waitDialog();assert.deepEqual(await outputs(),[]);await page.getByRole('button',{name:'仍然更新',exact:true}).click();await finished();const o=await outputs();assert.equal(o.length,1);assert(o[0].json.includes('N,N-二十二基'));return{explicitChoice:true};});
    await test('regenerate stops manual update until user repeats it',async()=>{await fresh();await start();await waitDialog();await page.getByRole('button',{name:'重新生成',exact:true}).click();await finished();await page.waitForFunction(()=>!__app._naming);await page.waitForTimeout(620);assert.deepEqual(await outputs(),[]);assert.equal(await page.locator('.eb-note').innerText(),'核对后更新文档');assert.equal(await page.evaluate(()=>[...__app.doc.texts.values()][0].text),'N,N-二(十二烷基)十二烷-1-胺');await start();await finished();assert.equal((await outputs()).length,1);return{newName:true};});
    await test('automatic sync waits then refuses an expired name without a modal',async()=>{await fresh({cold:true});await start('sync');await page.waitForTimeout(80);assert.deepEqual(await outputs(),[]);await ready();await finished();assert.deepEqual(await outputs(),[]);assert.equal(await page.locator('.dialog').count(),0);return{noSilentSync:true};});
    for(const operation of ['update','sync'])await test('plain user text '+operation+' is not blocked by engine loading',async()=>{await fresh({cold:true,data:plain()});await start(operation);await finished();assert.equal((await outputs()).length,1);release('ready');return{userTextPreserved:true};});
    await test('a newer modal during stale question cancels manual update',async()=>{await fresh();await start();await waitDialog();await page.evaluate(()=>{window.newQuestion=__app.ui.askSave('replacement');window.modalOwner=__app.ui.modal;});await finished();assert.deepEqual(await outputs(),[]);assert.equal(await title(),'保存更改？');return{newQuestionPreserved:true};});
  }
  for(const kind of ['enable','disable','diagnostic','async'])await test((baseline?'baseline: ':'')+kind+' error title details and buttons have readable colors',async()=>{
    await fresh({data:plain()});
    if(kind==='enable'||kind==='disable'){
      await page.evaluate(async kind=>{const {backend}=await import('./js/backend.js');backend.oleStatus=async()=>({Supported:true,Registered:kind==='disable',Current:true,Regs:[]});backend.oleRegister=async()=>{throw Object.assign(new Error('Access is denied.'),{code:'office.register',scope:'user',unchanged:true})};backend.oleUnregister=async()=>{throw Object.assign(new Error('Access is denied.'),{code:'office.register',scope:'user',unchanged:true})};await __app.ui.showOleSettings();},kind);
      await page.getByRole('button',{name:kind==='enable'?'启用':'停用',exact:true}).click();
    }else if(kind==='diagnostic'){
      await page.evaluate(async()=>{const {backend}=await import('./js/backend.js');__app.ui.desktop=true;backend.officeDiagState=async()=>({});backend.officeDiagStart=async()=>{throw new Error('后台诊断失败')};await __app.ui.showOfficeDiag();});
      await page.getByRole('button',{name:'开始诊断',exact:true}).click();
      // Since 1.0.31 diagnostic failures stay in the persistent live status
      // line, not a toast. Verify the real visible failure and its contrast.
      if(!baseline){
        const status=page.locator('.diagdlg [role="status"]');await status.waitFor();assert.match(await status.innerText(),/无法开始诊断：后台诊断失败/);
        const c=await status.evaluate(e=>{const fg=getComputedStyle(e).color;let p=e,bg;while(p){bg=getComputedStyle(p).backgroundColor;if(!/rgba\([^)]*,\s*0\)/.test(bg)&&bg!=='transparent')break;p=p.parentElement;}const lum=s=>{const x=s.match(/[\d.]+/g).slice(0,3).map(v=>{v=+v/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*x[0]+.7152*x[1]+.0722*x[2]};const a=lum(fg),b=lum(bg);return{fg,bg,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});
        assert(c.ratio>=4.5,JSON.stringify(c));assert(await page.getByRole('button',{name:'开始诊断',exact:true}).isEnabled());if(out)await page.screenshot({path:path.join(out,'readable-'+kind+'.png')});return c;
      }
    }else{
      await page.evaluate(()=>{__app.ui.openModal('test action',document.createElement('div'),[{label:'执行',run:async()=>{throw new Error('后台写入失败')}}]);});await page.getByRole('button',{name:'执行',exact:true}).click();
    }
    await page.locator('.modal-notices .toast.err').waitFor();
    if(await page.getByRole('button',{name:'详情',exact:true}).count())await page.getByRole('button',{name:'详情',exact:true}).click();
    const c=await contrast();
    if(baseline){assert.equal(c.fg,c.bg);return{confirmedBadBehavior:true,...c};}
    assert(c.ratio>=4.5,JSON.stringify(c));if(c.dfg)assert(c.detailRatio>=4.5,JSON.stringify(c));assert(c.buttons.every(b=>b.ratio>=4.5),JSON.stringify(c));if(out)await page.screenshot({path:path.join(out,'readable-'+kind+'.png')});return c;
  });
})().catch(e=>{R.fatal=e.stack;console.error(e)}).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));R.counts={pass:R.tests.filter(x=>x.status==='pass').length,fail:R.tests.filter(x=>x.status==='fail').length};if(out)fs.writeFileSync(path.join(out,baseline?'embedded-baseline.json':'embedded-write-results.json'),JSON.stringify(R,null,2));console.log(JSON.stringify({counts:R.counts,errors:R.errors,fatal:R.fatal}));process.exitCode=R.fatal||R.counts.fail||R.errors.length?1:0;});
