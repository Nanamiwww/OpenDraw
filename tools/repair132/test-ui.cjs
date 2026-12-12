// Actual product UI in headless Edge; diagnosis/clipboard/file bridges are
// controlled. Never starts Office, changes registration or uses the desktop.
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto'), assert = require('assert/strict');
const args = process.argv.slice(2), arg = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : args[i + 1]; };
const source = path.resolve(arg('--source', path.join(__dirname, '../..'))), dist = path.join(source, 'frontend/dist');
const output = path.resolve(arg('--out', 'ui132-results.json')), filter = arg('--filter', '');
if (fs.existsSync(output)) throw Error('Existing output protected: ' + output);
const { chromium } = require(process.env.OPENDRAW_PLAYWRIGHT_PATH || 'playwright');
const hashes = () => Object.fromEntries(fs.readdirSync(path.join(dist, 'js')).filter(n => n.endsWith('.js')).sort().map(n => [n, crypto.createHash('sha256').update(fs.readFileSync(path.join(dist, 'js', n))).digest('hex')]));
const R = { scope: 'Actual product headless Edge DOM. Synthetic bridge states and controllable async gates; no native EXE, Office, registry, real clipboard, user files, or Windows scaling test.', source, tests: [], pageErrors: [], sourceModulesBefore: hashes() };
let browser, context, page, server, origin;
async function fresh() {
  await context?.close(); context = await browser.newContext({ viewport: { width: 1024, height: 720 } });
  await context.route('**/*', r => r.request().url().startsWith(origin + '/') ? r.continue() : r.abort());
  await context.addInitScript(() => {
    window.go = { main: { App: { EmbedState: async () => ({ Active: false }), GetStartupFile: async () => null, OfficeDiagState: async () => ({}), SetDirty: () => {} } } };
  });
  page = await context.newPage(); page.setDefaultTimeout(3500); page.on('pageerror', e => R.pageErrors.push(e.message));
  await page.goto(origin); await page.waitForFunction(() => window.__app?.ui?.toolButtons?.length);
  await page.evaluate(() => {
    window.stateOf = (id, done = false) => ({ RunID: id, Running: !done, Done: done, Stopping: false, Stage: 'Word：等待双击测试结构', StageAt: Date.now() - 60000, Started: id, Dir: 'C:\\SyntheticDiag\\' + id, Result: done ? 'pass' : '', Items: done ? [{ Name: 'result-' + id, Status: 'pass' }] : [], Counts: { Pass: done ? 1 : 0 } });
    window.diag = { value: {}, calls: { state: 0, start: 0, stop: [], legacyStop: 0, copy: [], folders: [], legacyFolder: 0 }, gate: null };
    diag.state = async () => diag.value;
    const api = go.main.App;
    api.OfficeDiagState = () => { diag.calls.state++; return diag.state(); };
    api.OfficeDiagStart = () => { diag.calls.start++; return diag.start ? diag.start() : Promise.resolve(diag.value = stateOf('A')); };
    api.OfficeDiagStop = async () => { diag.calls.legacyStop++; if (diag.stopError) throw Error(diag.stopError); };
    api.OfficeDiagStopRun = async id => { diag.calls.stop.push(id); if (diag.stopError) throw Error(diag.stopError); if (diag.stop) return diag.stop(id); };
    api.OfficeDiagOpenFolder = async () => { diag.calls.legacyFolder++; };
    api.OfficeDiagOpenFolderRun = async id => { diag.calls.folders.push(id); if (id !== diag.value.RunID) throw Error('报告已切换，请重新打开诊断窗口'); };
    import('./js/backend.js').then(({ backend }) => { backend.copyText = async text => { diag.calls.copy.push(text); }; });
  });
}
async function show() { await page.evaluate(() => { __app.ui.showOfficeDiag(); }); await page.getByRole('dialog').waitFor(); }
const button = label => page.getByRole('button', { name: label, exact: true });
const details = () => page.evaluate(() => ({ body: __app.ui.modal?.dlg.textContent || '', calls: diag.calls, toasts: [...document.querySelectorAll('.toast')].map(x => x.textContent), buttons: [...(__app.ui.modal?.dlg.querySelectorAll('.dfoot button') || [])].map(b => ({ label: b.textContent, disabled: b.disabled })), focusedInside: !!__app.ui.modal?.dlg.contains(document.activeElement) }));
async function test(name, fn) {
  if (filter && !new RegExp(filter).test(name)) return;
  let timer, phase = 'setup';
  try { await fresh(); phase = 'assertion'; const detail = await Promise.race([fn(), new Promise((_, reject) => timer = setTimeout(() => reject(Error('test watchdog 15s')), 15000))]); R.tests.push({ name, status: 'pass', detail }); console.log('PASS ' + name); }
  catch (e) { const status = phase === 'setup' ? 'setup-error' : /watchdog/.test(e.message) ? 'timeout' : 'fail'; R.tests.push({ name, status, error: e.stack, observed: await details().catch(() => null) }); console.log(status.toUpperCase() + ' ' + name + ': ' + e.message); }
  finally { clearTimeout(timer); fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output + '.progress.json', JSON.stringify(R, null, 2)); }
}
(async () => {
  server = http.createServer((req, res) => {
    const p = path.resolve(dist, decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '') || 'index.html');
    if (!p.startsWith(dist + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(p, (e, b) => { res.writeHead(e ? 404 : 200, { 'Content-Type': ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.wasm': 'application/wasm' })[path.extname(p)] || 'application/octet-stream' }); res.end(e ? 'missing' : b); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.OPENDRAW_EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, chromiumSandbox: true });

  async function offer(st) {
    await page.evaluate(async st=>{
      __app.ui._oleStartupChecked=false;
      window.oleCalls={register:0,legacyRegister:0,check:0};window.oleState=st;
      go.main.App.OleStatus=async()=>oleState;
      go.main.App.OleRegister=async()=>{oleCalls.legacyRegister++;throw Error('Startup must not call the legacy all-users-capable method');};
      go.main.App.OleRegisterCurrentUser=async()=>{oleCalls.register++;if(window.registerError)throw Error(registerError);if(window.registerGate)await new Promise(r=>window.registerReply=r);oleState={...oleState,Current:true};return oleState;};
      go.main.App.OleCheck=async()=>{oleCalls.check++;return {State:oleState,Probes:[{Bits:64,OK:true,Current:true,Configured:true,Exe:'C:\\new\\OpenDraw.exe',Version:'1.0.32',Status:'pass'},{Bits:32,OK:true,Current:true,Inferred:true,Exe:'C:\\new\\OpenDraw.exe',Status:'inferred'}]};};
      await __app.ui.offerOleStartup();
    },st);
  }
  const state=(extra={})=>({Supported:true,Registered:true,Current:false,Path:'C:\\old\\OpenDraw.exe',Regs:[{Bits:64,Path:'C:\\old\\OpenDraw.exe',Machine:false},{Bits:32,Path:'C:\\old\\OpenDraw.exe',Machine:false}],...extra});
  for(const [id,st,text]of[['other',state(),'仍关联另一个版本'],['missing',state({Missing:true}),'程序已不存在'],['none',state({Registered:false,Path:''}),'尚未启用'],['views',state({Regs:[{Bits:64,Path:'A',Machine:false},{Bits:32,Path:'B',Machine:false}]}),'关联不一致']])await test('startup-'+id,async()=>{
    await offer(st);await button('改用当前版本').waitFor();const r=await details();assert.match(r.body,new RegExp(text));assert.equal(await page.evaluate(()=>oleCalls.register),0);assert.equal(await button('查看详情').count(),0);await page.getByRole('dialog').locator('details > summary').click();assert.equal(await page.getByRole('dialog').locator('details[open]').count(),1);await button('暂不修改').click();assert.equal(await page.getByRole('dialog').count(),0);await page.evaluate(()=>__app.ui.offerOleStartup());assert.equal(await page.getByRole('dialog').count(),0);return r;
  });
  await test('matching-startup-silent',async()=>{await offer(state({Current:true}));assert.equal(await page.getByRole('dialog').count(),0);assert.equal(await page.evaluate(()=>oleCalls.register),0);return await details();});
  await test('embedded-startup-silent',async()=>{await page.evaluate(()=>__app.embed={Active:true});await offer(state());assert.equal(await page.getByRole('dialog').count(),0);return await details();});
  await test('startup-enable-checks-actual',async()=>{await offer(state());await button('改用当前版本').click();await page.waitForFunction(()=>oleCalls.check===1);assert.equal(await page.evaluate(()=>oleCalls.register),1);assert.equal(await page.getByRole('dialog').count(),0);return {calls:await page.evaluate(()=>oleCalls),...await details()};});
  await test('startup-write-error-retains-dialog',async()=>{await page.evaluate(()=>window.registerError='无法更新当前用户的设置：synthetic failure');await offer(state());await button('改用当前版本').click();assert.equal(await page.getByRole('dialog').count(),1);assert.equal(await page.evaluate(()=>oleCalls.check),0);return await details();});
  await test('startup-machine-condition-still-current-user-only',async()=>{await offer(state({MachineToo:true}));assert.doesNotMatch((await details()).body,/所有用户|也会更新全电脑/);await button('改用当前版本').click();await page.waitForFunction(()=>oleCalls.check===1);const calls=await page.evaluate(()=>oleCalls);assert.equal(calls.register,1);assert.equal(calls.legacyRegister,0);return calls;});
  await test('startup-registry-read-error-is-visible',async()=>{await offer(state({Current:true,ReadError:'HKCU 32 位: Access is denied'}));assert.match((await details()).body,/无法读取双击编辑设置/);assert.equal(await button('改用当前版本').count(),0);assert.equal(await page.evaluate(()=>oleCalls.register),0);return await details();});
  for (const mode of ['exception','null']) await test('startup-bridge-'+mode+'-is-visible',async()=>{await page.evaluate(mode=>{__app.ui._oleStartupChecked=false;go.main.App.OleStatus=async()=>{if(mode==='exception')throw Error('synthetic bridge unavailable');return null;};__app.ui.offerOleStartup();},mode);await button('关闭').waitFor();assert.match((await details()).body,/无法读取双击编辑设置/);return await details();});
  await test('startup-waits-for-other-dialog',async()=>{await page.evaluate(()=>{__app.ui.openModal('Earlier dialog',document.createElement('div'),[{label:'OK'}]);});await offer(state());assert.match((await details()).body,/OK/);assert.equal(await button('改用当前版本').count(),0);await button('OK').click();await button('改用当前版本').waitFor();return await details();});
  await test('startup-rechecks-after-waiting',async()=>{await page.evaluate(()=>{__app.ui.openModal('Earlier dialog',document.createElement('div'),[{label:'OK'}]);});await offer(state());await page.evaluate(()=>oleState={...oleState,Current:true});await button('OK').click();await page.waitForTimeout(700);assert.equal(await page.getByRole('dialog').count(),0);return await details();});
  await test('slow-enable-keeps-later-dialog',async()=>{await page.evaluate(()=>window.registerGate=true);await offer(state());await button('改用当前版本').click();await page.waitForFunction(()=>!!window.registerReply);await page.evaluate(()=>{__app.ui.closeModal();__app.ui.openModal('Later dialog',document.createElement('div'),[{label:'Leave me open'}]);registerReply();});await page.waitForFunction(()=>oleCalls.check===1);assert.equal(await button('Leave me open').count(),1);return await details();});
  await test('menu-short-wording-and-empty-import',async()=>{const r=await page.evaluate(()=>({names:__app.ui.nameItems().map(x=>({label:x.label,title:x.title||''})),records:__app.ui.recordItems().map(x=>x.label)}));assert(r.names.every(x=>!x.title));assert(r.records.includes('清空名称和数据（保留结构）'));await page.evaluate(()=>__app.ui.showImportChecks());assert.match((await details()).body,/暂无待核对的导入信息/);return r;});
  await test('fluorescein-generation-save-reload-undo',async()=>{
    await page.waitForFunction(async()=> (await import('./js/rdkit.js')).rdkitReady());
    await page.evaluate(async()=>{const io=await import('./js/io.js');const {Doc}=await import('./js/model.js');const rd=await import('./js/rdkit.js');await rd.loadRDKit('lib/');const d=new Doc();io.addMolToDoc(d,io.smilesToMol('OC=1C=CC=2C3(C4=CC=C(C=C4OC2C1)O)OC(C1=C3C=CC=C1)=O'),{});__app.replaceDoc(d);for(const id of d.atoms.keys())__app.editor.sel.atoms.add(id);__app.editor.selectionChanged();await __app.generateNames('zh');});
    await page.waitForFunction(()=>[...__app.doc.texts.values()].some(t=>t.gen?.lang==='zh'));
    const r=await page.evaluate(async()=>{const {Doc}=await import('./js/model.js'),ID=await import('./js/identity.js');const names=[...__app.doc.texts.values()].filter(t=>t.gen),json=__app.doc.toJSON();const d=Doc.fromJSON(json);const loaded=[...d.texts.values()].filter(t=>t.gen);__app.history.undo();const undo=[...__app.doc.texts.values()].filter(t=>t.gen).length;__app.history.redo();return{names:names.map(t=>t.text),loaded:loaded.map(t=>({name:t.text,stale:ID.nameStale(d,t)})),undo,redo:[...__app.doc.texts.values()].filter(t=>t.gen).length};});
    assert.equal(r.undo,0);assert.equal(r.redo,1);assert(r.loaded.every(t=>t.stale===null));assert.match(r.names[0],/3′,6′-二羟基/);return r;
  });
})().catch(e => { R.fatal = e.stack; }).finally(async () => {
  await browser?.close(); if (server) await new Promise(r => server.close(r)); R.sourceModulesAfter = hashes(); R.sourceChanged = Object.keys(R.sourceModulesBefore).filter(n => R.sourceModulesBefore[n] !== R.sourceModulesAfter[n]);
  R.counts = Object.fromEntries(['pass', 'fail', 'setup-error', 'timeout'].map(s => [s, R.tests.filter(t => t.status === s).length]));
  fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output, JSON.stringify(R, null, 2), { flag: 'wx' }); console.log(JSON.stringify({ counts: R.counts, pageErrors: R.pageErrors, sourceChanged: R.sourceChanged, fatal: R.fatal }));
  process.exitCode = R.fatal || R.counts.fail || R.counts['setup-error'] || R.counts.timeout || R.pageErrors.length || R.sourceChanged.length ? 1 : 0;
});
