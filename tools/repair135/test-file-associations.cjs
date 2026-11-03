// Real frontend in headless Edge. No native Office, registry writes or user files.
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict'), crypto = require('crypto');
const arg = (n, d) => process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d;
const source = path.resolve(arg('--source', path.join(__dirname, '../..'))), dist = path.join(source, 'frontend/dist');
const out = path.resolve(arg('--out', 'ui133-result.json')), shots = path.join(path.dirname(out), path.basename(out, '.json') + '-images');
if (fs.existsSync(out)) throw Error('Output exists');
const { chromium } = require(process.env.OPENDRAW_PLAYWRIGHT_PATH || 'playwright');
const hashFiles = () => Object.fromEntries(['css/app.css','index.html',...fs.readdirSync(path.join(dist,'js')).filter(n=>n.endsWith('.js')).map(n=>'js/'+n)].map(n=>[n,crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,n))).digest('hex')]));
const result = { scope: 'Headless actual frontend layout and real pointer/keyboard workflows; synthetic documents. Device scale is browser-only, not Windows DPI validation.', source, tests: [], errors: [], sourceBefore: hashFiles() };
let server, browser, context, page, origin;
async function fresh(viewport={width:1366,height:850}, density=1) {
  await context?.close(); context=await browser.newContext({viewport,deviceScaleFactor:density});
  await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>result.errors.push(e.message));
  await page.goto(origin);await page.waitForFunction(()=>window.__app?.ui?.insToggle);
  await page.evaluate(async()=>{await document.fonts.ready;__app.ui.closeModal();});
  await frame();
}
const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function scene(select=true) {
  await page.evaluate(async select=>{
    const {Doc}=await import('./js/model.js');const d=new Doc(), ids=[];
    for(let i=0;i<6;i++) ids.push(d.addAtom(Math.cos(i*Math.PI/3)*14.4,Math.sin(i*Math.PI/3)*14.4,{el:'C'}).id);
    for(let i=0;i<6;i++)d.addBond(ids[i],ids[(i+1)%6],{order:i%2?1:2});
    const a=d.addAtom(70,0,{el:'N'}), b=d.addAtom(84.4,0,{el:'O'});d.addBond(a.id,b.id,{order:1});
    __app.replaceDoc(d);if(select)ids.forEach(id=>__app.editor.sel.atoms.add(id));
    __app.editor.selectionChanged();__app.editor.fit();__app.ui.refresh();
  },select);await frame();
}
const button=n=>page.getByRole('button',{name:n,exact:true});
async function geometry(){return page.evaluate(()=>{const rect=id=>{const r=document.getElementById(id).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};return{panel:rect('inspectorFloat'),canvas:rect('canvasWrap'),status:rect('statusbar'),view:__app.editor.viewRectScreen(),pan:{...__app.editor.pan},zoom:__app.editor.zoom};});}
async function screenshot(name){fs.mkdirSync(shots,{recursive:true});await page.screenshot({path:path.join(shots,name+'.png')});}
async function test(name,fn){try{await fresh();const detail=await fn();result.tests.push({name,status:'pass',detail});console.log('PASS '+name);}catch(e){result.tests.push({name,status:'fail',error:e.stack});console.log('FAIL '+name+': '+e.message);await screenshot('FAIL-'+name).catch(()=>{});}fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out+'.progress.json',JSON.stringify(result,null,2));}
(async()=>{
  server=http.createServer((req,res)=>{const p=path.resolve(dist,decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html');if(!p.startsWith(dist+path.sep)){res.writeHead(403);res.end();return;}fs.readFile(p,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':({'.js':'text/javascript','.html':'text/html','.css':'text/css','.wasm':'application/wasm'})[path.extname(p)]||'application/octet-stream'});res.end(e?'missing':b);});});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});


  const setup=async()=>page.evaluate(async()=>{
    const extensions=['.chemdoc','.mol','.sdf','.sd','.smi','.smiles'];
    window.assoc={calls:[],scopes:[],settingScopes:[],opens:0,rows:extensions.map(Extension=>({Extension,Current:false,Executable:'C:/other.exe'}))};
    window.go={main:{App:{FileAssociationStatus:async()=>({Supported:true,CanRegisterMachine:true,Types:assoc.rows}),ConfigureFileAssociations:async (exts,allUsers)=>{assoc.calls.push(exts);assoc.scopes.push(allUsers);return {Supported:true,CanRegisterMachine:true,Types:assoc.rows}},OpenFileAssociationSettings:async allUsers=>{assoc.opens++;assoc.settingScopes.push(allUsers)}}}};
    __app.ui.desktop=true;__app.settings.fileAssociationsSeen=false;__app.ui._fileStartupScheduled=false;
  });
  const open=async()=>{await setup();await page.evaluate(()=>__app.ui.showFileAssociations());await page.getByText('选择后点击“设置默认应用”。',{exact:true}).waitFor();};
  await test('first-startup-once-and-opt-in',async()=>{
    await setup();await page.evaluate(()=>__app.ui.offerFileStartup());await page.getByRole('dialog').waitFor();
    assert.equal(await page.locator('.fileassoc input:checked').count(),1);assert.equal(await page.locator('.fileassoc input:checked').getAttribute('data-extensions'),'.chemdoc');
    assert.deepEqual(await page.evaluate(()=>({calls:assoc.calls,opens:assoc.opens})),{calls:[],opens:0});
    await button('暂不设置').click();await page.evaluate(()=>__app.ui.offerFileStartup());assert.equal(await page.getByRole('dialog').count(),0);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ss.settings')).fileAssociationsSeen),true);
  });
  await test('optional-types-registration-is-not-default-success',async()=>{
    await open();await page.locator('input[data-extensions=".mol"]').check();await page.locator('input[data-extensions=".sdf,.sd"]').check();await button('设置默认应用').click();
    await page.getByText('请在打开的页面选择 OpenDraw，返回后点击“重新检查”。',{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(()=>assoc.calls),[['.chemdoc','.mol','.sdf','.sd']]);assert.equal(await page.evaluate(()=>assoc.opens),1);
    assert.equal(await page.getByText('所选类型已默认用当前 OpenDraw 打开。',{exact:true}).count(),0);
    await page.evaluate(()=>assoc.rows.forEach(x=>x.Current=true));await button('重新检查').click();await page.getByText('所选类型已默认用当前 OpenDraw 打开。',{exact:true}).waitFor();
    await screenshot('file-associations-confirmed');
  });
  await test('already-current-skips-settings',async()=>{
    await open();await page.evaluate(()=>assoc.rows.forEach(x=>x.Current=true));await button('设置默认应用').click();await page.getByText('所选类型已默认用当前 OpenDraw 打开。',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>assoc.opens),0);
  });
  await test('machine-registration-is-explicit-opt-in',async()=>{
    await open();assert.equal(await page.locator('[data-all-users]').isChecked(),false);
    await button('设置默认应用').click();await page.waitForFunction(()=>assoc.opens===1);
    assert.deepEqual(await page.evaluate(()=>[assoc.scopes,assoc.settingScopes]),[[false],[false]]);
    await page.getByText('系统列表里找不到 OpenDraw？',{exact:true}).click();
    await page.locator('[data-all-users]').check();await button('设置默认应用').click();await page.waitForFunction(()=>assoc.opens===2);
    assert.deepEqual(await page.evaluate(()=>[assoc.scopes,assoc.settingScopes]),[[false,true],[false,true]]);
    assert.equal(await page.getByText('所选类型已默认用当前 OpenDraw 打开。',{exact:true}).count(),0);
  });
  await test('machine-registration-unavailable-without-elevation',async()=>{
    await open();await page.evaluate(()=>go.main.App.FileAssociationStatus=async()=>({Supported:true,CanRegisterMachine:false,Types:assoc.rows}));await button('重新检查').click();
    await page.getByText('系统列表里找不到 OpenDraw？',{exact:true}).click();assert.equal(await page.locator('[data-all-users]').isEnabled(),false);
    await page.getByText('需要时，可用管理员权限启动 OpenDraw，再勾选此项。',{exact:true}).waitFor();
  });
  await test('selection-change-recomputes-confirmed-summary',async()=>{
    await open();await page.evaluate(()=>assoc.rows[0].Current=true);await button('重新检查').click();
    await page.getByText('所选类型已默认用当前 OpenDraw 打开。',{exact:true}).waitFor();
    await page.locator('input[data-extensions=".mol"]').check();
    assert.equal(await page.getByText('所选类型已默认用当前 OpenDraw 打开。',{exact:true}).count(),0);
    await page.locator('input[data-extensions=".mol"]').uncheck();
    await page.getByText('所选类型已默认用当前 OpenDraw 打开。',{exact:true}).waitFor();
    await page.locator('input[data-extensions=".chemdoc"]').uncheck();
    assert.equal(await page.getByText('所选类型已默认用当前 OpenDraw 打开。',{exact:true}).count(),0);
  });
  await test('empty-selection-and-registration-failure',async()=>{
    await open();await page.locator('.fileassoc input:checked').uncheck();await button('设置默认应用').click();await page.getByText('请至少选择一种文件类型。',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>assoc.calls.length),0);
    await page.locator('input[data-extensions=".chemdoc"]').check();await page.evaluate(()=>go.main.App.ConfigureFileAssociations=async()=>{throw Error('Access denied')});await button('设置默认应用').click();await page.getByText('未完成：Access denied',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>assoc.opens),0);assert(await button('设置默认应用').isEnabled());
  });
  await test('late-registration-does-not-open-settings-or-close-new-dialog',async()=>{
    await open();await page.evaluate(()=>go.main.App.ConfigureFileAssociations=async exts=>{assoc.calls.push(exts);await new Promise(r=>window.completeRegistration=r);return {Supported:true,Types:assoc.rows}});await button('设置默认应用').click();await page.waitForFunction(()=>window.completeRegistration);
    await button('关闭').click();await page.evaluate(()=>{__app.ui.openModal('另一个窗口',document.createElement('div'),[{label:'保留'}]);});await page.evaluate(()=>completeRegistration());await frame();assert.equal(await page.evaluate(()=>assoc.opens),0);await page.getByRole('heading',{name:'另一个窗口'}).waitFor();
  });
  await test('startup-waits-for-existing-dialog',async()=>{
    await setup();await page.evaluate(()=>{__app.ui.openModal('正在编辑',document.createElement('div'),[{label:'完成编辑'}]);__app.ui.offerFileStartup()});await frame();await page.getByRole('heading',{name:'正在编辑'}).waitFor();assert.equal(await page.evaluate(()=>__app.settings.fileAssociationsSeen),false);
    await button('完成编辑').click();await page.getByRole('heading',{name:'默认打开方式',exact:true}).waitFor();
  });
  await test('embedded-and-unsupported-do-not-offer',async()=>{
    await setup();await page.evaluate(()=>{__app.embed={Active:true};__app.ui.offerFileStartup();__app.ui.showFileAssociations()});await frame();assert.equal(await page.getByRole('dialog').count(),0);assert.equal(await page.evaluate(()=>assoc.calls.length),0);
    await page.evaluate(()=>{__app.embed=null;go.main.App.FileAssociationStatus=async()=>({Supported:false,Types:[]});__app.ui.offerFileStartup()});await frame();assert.equal(await page.getByRole('dialog').count(),0);
  });
  await test('read-and-settings-errors-never-claim-success',async()=>{
    await open();await page.evaluate(()=>{assoc.rows[0].Current=true;assoc.rows[0].Error='无法确认';go.main.App.OpenFileAssociationSettings=async()=>{throw Error('系统页面无法打开')}});await button('设置默认应用').click();await page.getByText('未完成：系统页面无法打开',{exact:true}).waitFor();assert.equal(await page.getByText('所选类型已默认用当前 OpenDraw 打开。',{exact:true}).count(),0);
    await page.evaluate(()=>go.main.App.FileAssociationStatus=async()=>{throw Error('读取失败')});await button('重新检查').click();await page.getByText('无法检查：读取失败',{exact:true}).waitFor();
  });
})().catch(e=>result.fatal=e.stack).finally(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));result.sourceAfter=hashFiles();result.sourceUnchanged=JSON.stringify(result.sourceBefore)===JSON.stringify(result.sourceAfter);result.counts={pass:result.tests.filter(t=>t.status==='pass').length,fail:result.tests.filter(t=>t.status==='fail').length};fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({counts:result.counts,errors:result.errors,fatal:result.fatal,sourceUnchanged:result.sourceUnchanged}));process.exitCode=result.fatal||result.counts.fail||result.errors.length||!result.sourceUnchanged?1:0;});
