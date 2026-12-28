// Real headless Edge DOM and product modules. File/clipboard/Office bridges
// are intercepted; this never touches user files, clipboard, registry or UI.
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict');
const argv = process.argv.slice(2), arg = (name, fallback) => { const i = argv.indexOf(name); return i < 0 ? fallback : argv[i + 1]; };
const source = path.resolve(arg('--source', path.join(__dirname, '../..'))), dist = path.join(source, 'frontend/dist');
const output = path.resolve(arg('--out', path.join(process.cwd(), 'frontend-transactions.json')));
const filter = arg('--filter', ''), filterRE = filter ? new RegExp(filter) : null;
if (fs.existsSync(output)) throw new Error('Existing output protected: ' + output);
let playwright; try { playwright = require(process.env.OPENDRAW_PLAYWRIGHT_PATH || 'playwright'); } catch {
  playwright = require('playwright');
}
const R = { scope: 'Real headless Edge/product DOM/App/editor. Intercepted file, clipboard and Office bridge; no native EXE/Office or desktop automation.', source, tests: [], pageErrors: [] };
function moduleHashes() { const crypto = require('crypto'); return Object.fromEntries(fs.readdirSync(path.join(dist, 'js')).filter(n => n.endsWith('.js')).sort().map(n => [n, crypto.createHash('sha256').update(fs.readFileSync(path.join(dist, 'js', n))).digest('hex')])); }
R.sourceModulesBefore = moduleHashes();
let browser, context, page, server, origin;
async function fresh({ cold = false } = {}) {
  await context?.close(); context = await browser.newContext({locale:'zh-CN', viewport: { width: 1346, height: 854 } });
  await context.route('**/*', r => cold && /RDKit_minimal\.(?:js|wasm)(?:[?#]|$)/.test(r.request().url()) ? r.abort() : r.request().url().startsWith(origin + '/') ? r.continue() : r.abort());
  await context.addInitScript(() => { window.go = { main: { App: { EmbedState: async () => ({ Active: false }), GetStartupFile: async () => null, OfficeDiagState: async () => ({}), SetDirty: () => {} } } }; });
  page = await context.newPage(); page.on('pageerror', e => R.pageErrors.push(e.message));
  await page.goto(origin); await page.waitForFunction(() => window.__app?.ui?.toolButtons?.length);
  await page.evaluate(async () => {
    const { backend } = await import('./js/backend.js'), { Doc } = await import('./js/model.js');
    window.backend = backend; window.Doc = Doc; window.outputs = []; window.asks = [];
    window.makeFile = (name, el) => { const d = new Doc(); d.addAtom(0, 0, { el }); d.addText(0, 30, 'document ' + name); return { Path: 'C:\\RepairFixtures\\' + name + '.chemdoc', Name: name + '.chemdoc', Text: JSON.stringify(d.toJSON()) }; };
    window.fileA = makeFile('A', 'C'); window.fileB = makeFile('B', 'O'); window.fileC = makeFile('C', 'N');
    backend.readFile = async p => p.includes('B.chemdoc') ? fileB : p.includes('C.chemdoc') ? fileC : fileA;
    backend.openFile = async () => fileB;
    backend.copyOle = async p => outputs.push({ kind: 'ole', doc: JSON.parse(p.doc) });
    backend.copy = async p => outputs.push({ kind: 'picture', fragment: JSON.parse(p.fragment) });
    backend.copyText = async text => outputs.push({ kind: 'text', text });
    backend.oleStatus = async () => ({ Supported: true, Registered: true, Current: true });
    backend.oleRegister = async () => true;
    backend.oleCheck = async () => ({ State: 'passed', Probes: [{ Current: true, OK: true, Bits: 64, Version: '1.0.29' }] });
    backend.saveFile = async p => { outputs.push({ kind: 'save', path: p.path, data: JSON.parse(p.data) }); return p.path || 'C:\\RepairFixtures\\saved.chemdoc'; };
    __app.ui.oleCopied = async () => {}; __app.ui.confirmOle = async () => {};
    __app.ui.askSave = async name => { asks.push(name); return 'cancel'; };
    __app.loadFileData(fileA); __app.editor.selectAll();
  });
}
async function test(id, name, fn, options) {
  if (filterRE && !filterRE.test(name)) { (R.filteredOut ||= []).push(name); return; }
  let timeout;
  let phase = 'setup';
  try { await fresh(options); phase = 'assertion'; const detail = await Promise.race([fn(), new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Test watchdog: 15 seconds')), 15000); })]); R.tests.push({ id, name, status: 'pass', detail }); console.log('PASS ' + id + ' ' + name); }
  catch (e) { const status = phase === 'setup' ? 'setup-error' : /watchdog/.test(e.message) ? 'timeout' : 'fail'; R.tests.push({ id, name, status, error: e.stack }); console.log(status.toUpperCase() + ' ' + id + ' ' + name + ': ' + e.message); }
  finally { clearTimeout(timeout); fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output + '.progress.json', JSON.stringify(R, null, 2)); }
}
async function state() { return page.evaluate(() => ({ filePath: __app.filePath, fileName: __app.fileName, dirty: __app.dirty, epoch: __app.docEpoch, atoms: [...__app.doc.atoms.values()], texts: [...__app.doc.texts.values()], outputs, asks, editing: !!__app.editor.editing })); }
async function typeCaption(value) { await page.evaluate(() => __app.editor.editText([...__app.doc.texts.keys()][0])); await page.locator('#canvasWrap textarea').fill(value); }

(async () => {
  server = http.createServer((req, res) => {
    const p = path.resolve(dist, decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '') || 'index.html');
    if (!p.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(p, (e, bytes) => { res.writeHead(e ? 404 : 200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[path.extname(p)] || 'application/octet-stream' }); res.end(e ? 'missing' : bytes); });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); origin = 'http://127.0.0.1:' + server.address().port;
  browser = await playwright.chromium.launch({ executablePath: process.env.OPENDRAW_EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, chromiumSandbox: true });

  for (const kind of ['caption','atom']) for (const chord of ['Control+s','Control+Shift+s']) await test('SAVE-29-01',kind+'-'+chord,async()=>{
    if(kind==='caption')await typeCaption('刚输入的文字 130');
    else{await page.evaluate(()=>__app.editor.editAtomLabel([...__app.doc.atoms.keys()][0]));await page.locator('#canvasWrap input').fill('N');}
    await page.keyboard.press(chord);await page.waitForFunction(()=>outputs.length===1);
    const r=await state();assert.equal(r.outputs[0].kind,'save');assert.equal(r.editing,false);assert.equal(r.dirty,false);
    if(kind==='caption')assert.equal(r.outputs[0].data.texts[0].text,'刚输入的文字 130');else assert.equal(r.outputs[0].data.atoms[0].el,'N');
    assert.equal(r.outputs[0].path,chord.includes('Shift')?'':'C:\\RepairFixtures\\A.chemdoc');
    return r;
  });
  for(const result of ['cancel','fail'])await test('SAVE-29-01','shortcut-save-'+result+'-preserves-committed-dirty-content',async()=>{
    await typeCaption('保留这段');await page.evaluate(result=>{backend.saveFile=async p=>{outputs.push({kind:'attempt',data:JSON.parse(p.data)});if(result==='fail')throw Error('test failure');return '';};},result);
    await page.keyboard.press('Control+s');await page.waitForFunction(()=>outputs.length===1);await page.waitForTimeout(50);
    const r=await state();assert.equal(r.texts[0].text,'保留这段');assert.equal(r.editing,false);assert.equal(r.dirty,true);assert.equal(r.filePath,'C:\\RepairFixtures\\A.chemdoc');return r;
  });
  await test('SAVE-29-01','composition-save-does-not-commit-half-entered-text',async()=>{
    await typeCaption('正在输入');await page.locator('#canvasWrap textarea').dispatchEvent('keydown',{key:'s',ctrlKey:true,isComposing:true,bubbles:true,cancelable:true});
    const r=await state();assert.equal(r.outputs.length,0);assert.equal(r.editing,true);assert.equal(r.texts[0].text,'document A');return r;
  });
  await test('SAVE-29-01','escape-cancels-caption-and-text-select-all-stays-local',async()=>{
    await typeCaption('CANCEL');await page.keyboard.press('Control+a');
    const selection=await page.locator('#canvasWrap textarea').evaluate(e=>[e.selectionStart,e.selectionEnd]);assert.deepEqual(selection,[0,6]);
    await page.keyboard.press('Escape');const r=await state();assert.equal(r.texts[0].text,'document A');assert.equal(r.outputs.length,0);assert.equal(r.editing,false);return r;
  });
  await test('SAVE-29-01','caption-enter-newline-control-enter-commits',async()=>{
    await typeCaption('line');await page.keyboard.press('End');await page.keyboard.press('Enter');await page.keyboard.insertText('two');await page.keyboard.press('Control+Enter');
    const r=await state();assert.equal(r.texts[0].text,'line\ntwo');assert.equal(r.editing,false);assert.equal(r.outputs.length,0);return r;
  });
  await test('SAVE-29-01','save-then-drawing-undo-restores-caption',async()=>{
    await typeCaption('SAVED');await page.keyboard.press('Control+s');await page.waitForFunction(()=>outputs.length===1);await page.keyboard.press('Control+z');
    const r=await state();assert.equal(r.texts[0].text,'document A');assert.equal(r.dirty,true);return r;
  });
  for(const n of [1,2,7,8,9,10])for(const operation of ['export','copy','ole'])await test('CHEM-29-02','old129-'+n+'-'+operation+'-stale-check',async()=>{
    const fixture=fs.readFileSync(path.join(__dirname,'fixtures','actual129-'+String(n).padStart(2,'0')+'.chemdoc'),'utf8');
    const r=await page.evaluate(async({fixture,operation})=>{
      const rd=await import('./js/rdkit.js');await rd.loadRDKit();
      __app.loadFileData({Name:'old129.chemdoc',Path:'C:\\RepairFixtures\\old129.chemdoc',Text:fixture});__app.editor.selectAll();
      const before=JSON.stringify(__app.doc.toJSON());__app.ui.askStaleNames=async(...args)=>{asks.push(args);return'cancel';};
      backend.saveFile=async p=>{outputs.push({kind:'export',data:p.data});return'C:\\RepairFixtures\\test.svg';};
      if(operation==='export')await __app.exportAs('svg');else if(operation==='copy')await __app.copy(false);else await __app.copyOle();
      return{asks,outputs,unchanged:JSON.stringify(__app.doc.toJSON())===before};
    },{fixture,operation});
    assert.equal(r.asks.length,n<=2?1:0);assert.equal(r.outputs.length,n<=2?0:1);assert.equal(r.unchanged,true);return r;
  });
  for(const operation of ['export','copy','ole'])await test('CHEM-29-02','old129-cold-failed-engine-'+operation+'-emits-nothing',async()=>{
    const fixture=fs.readFileSync(path.join(__dirname,'fixtures','actual129-01.chemdoc'),'utf8');
    const r=await page.evaluate(async({fixture,operation})=>{
      __app.loadFileData({Name:'old129.chemdoc',Path:'C:\\RepairFixtures\\old129.chemdoc',Text:fixture});__app.editor.selectAll();
      if(operation==='export')await __app.exportAs('svg');else if(operation==='copy')await __app.copy(false);else await __app.copyOle();return{outputs};
    },{fixture,operation});assert.equal(r.outputs.length,0);return r;
  },{cold:true});

})().catch(e => { R.fatal = e.stack; console.error(e); }).finally(async () => {
  await browser?.close(); if (server) await new Promise(r => server.close(r));
  R.sourceModulesAfter = moduleHashes(); R.sourceChanged = Object.keys(R.sourceModulesBefore).filter(k => R.sourceModulesAfter[k] !== R.sourceModulesBefore[k]);
  R.counts = Object.fromEntries(['pass', 'fail', 'setup-error', 'timeout'].map(status => [status, R.tests.filter(t => t.status === status).length]));
  R.counts.notRunFiltered = R.filteredOut?.length || 0;
  fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output, JSON.stringify(R, null, 2), { flag: 'wx' });
  console.log(JSON.stringify({ counts: R.counts, pageErrors: R.pageErrors, fatal: R.fatal, sourceChanged: R.sourceChanged })); process.exitCode = R.fatal || R.counts.fail || R.counts['setup-error'] || R.counts.timeout || R.pageErrors.length || R.sourceChanged.length ? 1 : 0;
});
function filePath(name) { return 'C:\\RepairFixtures\\' + name + '.chemdoc'; }
